-- Paso 72: permite a las profesoras ver SOLO si cada alumno/a ha pagado el mes (sin importes ni justificantes)
create or replace function public.teacher_payment_status(p_year int, p_month int)
returns table(student_id uuid, status text)
language sql
stable
security definer
set search_path = public
as $$
  select pay.student_id, pay.status
  from public.payments pay
  where public.my_role() in ('teacher', 'ceo')
    and pay.year = p_year
    and pay.month = p_month;
$$;

revoke all on function public.teacher_payment_status(int, int) from public, anon;
grant execute on function public.teacher_payment_status(int, int) to authenticated;
