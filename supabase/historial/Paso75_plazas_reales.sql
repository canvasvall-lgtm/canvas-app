-- Paso 75: plazas reales al recuperar/reservar.
-- Un alumno no puede leer las reservas y faltas de los demás, así que su móvil calculaba mal
-- los huecos libres. Esta función da al alumno los totales reales por clase y día
-- (los mismos que usa la base de datos al reservar), sin enseñar nombres ni datos de nadie.
-- Es idempotente: se puede ejecutar más de una vez.

create or replace function public.session_occupancy(p_from date, p_to date)
returns table(group_id int, session_date date, cancels int, bookings int)
language sql stable security definer set search_path = public as $$
  select x.group_id::int, x.session_date::date, sum(x.c)::int, sum(x.b)::int
  from (
    select group_id, session_date, 1 as c, 0 as b
      from session_cancellations
      where session_date between p_from and p_to
    union all
    select group_id, session_date, 0, 1
      from session_bookings
      where cancelled_at is null and session_date between p_from and p_to
  ) x
  group by x.group_id, x.session_date;
$$;

revoke all on function public.session_occupancy(date, date) from public, anon;
grant execute on function public.session_occupancy(date, date) to authenticated;
