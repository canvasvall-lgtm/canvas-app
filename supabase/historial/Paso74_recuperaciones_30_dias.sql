-- Paso 74: las recuperaciones se pueden hacer durante los 30 días siguientes a la falta
-- (antes: solo 1 recuperación por mes de la clase). Es idempotente: se puede ejecutar más de una vez.

-- 1) Reparte las recuperaciones entre los créditos (primero los que antes caducan)
create or replace function public.recovery_match_count(cr_from date[], cr_until date[], dates date[])
returns int language plpgsql immutable as $$
declare
  n int := coalesce(array_length(cr_from, 1), 0);
  used boolean[];
  d date; i int; best int; matched int := 0;
begin
  if n = 0 then return 0; end if;
  used := array_fill(false, array[n]);
  for d in select x from unnest(dates) as x order by x loop
    best := 0;
    for i in 1..n loop
      if not used[i] and d >= cr_from[i] and d <= cr_until[i] then
        if best = 0 or cr_until[i] < cr_until[best] then best := i; end if;
      end if;
    end loop;
    if best > 0 then used[best] := true; matched := matched + 1; end if;
  end loop;
  return matched;
end; $$;

-- 2) ¿Le queda a ese alumno un crédito válido para recuperar en p_date?
create or replace function public.recovery_credit_available(p_student uuid, p_date date)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  cr_from date[] := '{}';
  cr_until date[] := '{}';
  rec_dates date[];
  r record; k int; first_day date;
begin
  -- 1 crédito por cada mes con faltas: vale desde el día 1 de ese mes hasta 30 días después de la primera falta del mes
  for r in
    select date_trunc('month', session_date)::date as m, min(session_date) as first_abs
    from session_cancellations where student_id = p_student group by 1
  loop
    cr_from := array_append(cr_from, r.m);
    cr_until := array_append(cr_until, (r.first_abs + 30)::date);
  end loop;

  -- créditos manuales de dirección: valen en su mes y 30 días más tras acabar el mes
  for r in select year, month, amount from manual_recovery_credits where student_id = p_student loop
    first_day := make_date(r.year, r.month, 1);
    for k in 1..greatest(0, coalesce(r.amount, 0)) loop
      cr_from := array_append(cr_from, first_day);
      cr_until := array_append(cr_until, ((first_day + interval '1 month')::date - 1 + 30)::date);
    end loop;
  end loop;

  if coalesce(array_length(cr_from, 1), 0) = 0 then return false; end if;

  rec_dates := array(
    select session_date from session_bookings
    where student_id = p_student and booking_type = 'recovery' and cancelled_at is null
  );

  return public.recovery_match_count(cr_from, cr_until, array_append(rec_dates, p_date))
       > public.recovery_match_count(cr_from, cr_until, rec_dates);
end; $$;

revoke all on function public.recovery_credit_available(uuid, date) from public, anon;
grant execute on function public.recovery_credit_available(uuid, date) to authenticated;

-- 3) Misma función de siempre, cambiando solo el bloque de recuperaciones
create or replace function public.enforce_booking_rules()
returns trigger language plpgsql security definer as $function$
declare g_time time; g_count int; g_cap int; session_ts timestamptz; recov_used int;
declare cancels_this_date int; bookings_this_date int; available int;
declare flex_used_this_month int; pass record;
begin
  select time_start, current_count, max_capacity into g_time, g_count, g_cap from groups where id = new.group_id;
  session_ts := (new.session_date::timestamp + g_time) at time zone 'Europe/Madrid';
  if session_ts - now() < interval '3 hours' then
    raise exception 'El plazo para inscribirte en este hueco ya se ha cerrado (hasta 3 horas antes de la clase).';
  end if;

  select count(*) into cancels_this_date from session_cancellations
    where group_id = new.group_id and session_date = new.session_date;
  select count(*) into bookings_this_date from session_bookings
    where group_id = new.group_id and session_date = new.session_date and cancelled_at is null;

  available := coalesce(g_cap,8) - coalesce(g_count,0) + cancels_this_date - bookings_this_date;
  if available <= 0 then
    raise exception 'Esa sesión ya está completa.';
  end if;

  if new.booking_type = 'recovery' then
    if not public.recovery_credit_available(new.student_id, new.session_date) then
      raise exception 'No tienes crédito de recuperación válido para esa fecha (cada falta da 30 días para recuperar).';
    end if;
  end if;

  if new.booking_type = 'flex' then
    select count(*) into flex_used_this_month from session_bookings
      where student_id = new.student_id and booking_type='flex' and cancelled_at is null
      and date_trunc('month', session_date) = date_trunc('month', new.session_date);
    if flex_used_this_month >= 4 then
      raise exception 'Ya has usado tus 4 clases flexibles de este mes.';
    end if;
  end if;

  if new.booking_type = 'bono' then
    select * into pass from flex_passes where id = new.flex_pass_id and student_id = new.student_id;
    if pass is null then
      raise exception 'Bono no encontrado.';
    end if;
    if pass.sessions_used >= pass.total_sessions then
      raise exception 'Ya has agotado las sesiones de este bono.';
    end if;
    if pass.valid_until < new.session_date then
      raise exception 'Este bono ya ha caducado.';
    end if;
    update flex_passes set sessions_used = sessions_used + 1 where id = pass.id;
  end if;

  return new;
end; $function$;
