-- Paso 80: poder dar de baja UN DÍA a un familiar (ej. Nora) que viene con un titular (ej. Susana)
-- Ejecuta todo junto en el SQL Editor de Supabase.

create table if not exists public.family_session_cancellations (
  id bigint generated always as identity primary key,
  family_member_id bigint not null references public.family_members(id) on delete cascade,
  group_id bigint not null references public.groups(id) on delete cascade,
  session_date date not null,
  created_at timestamptz default now(),
  unique (family_member_id, group_id, session_date)
);

alter table public.family_session_cancellations enable row level security;

-- Ver: dirección, profesoras, y el titular de la familia (los huecos libres los calcula la función de abajo para todo el mundo)
drop policy if exists fam_cancel_select on public.family_session_cancellations;
create policy fam_cancel_select on public.family_session_cancellations for select using (
  my_role() in ('ceo','teacher')
  or exists (select 1 from public.family_members f where f.id = family_member_id and f.parent_id = auth.uid())
);

-- Crear / borrar: dirección, el titular de la familia, y la profesora de ese grupo
drop policy if exists fam_cancel_insert on public.family_session_cancellations;
create policy fam_cancel_insert on public.family_session_cancellations for insert with check (
  my_role() = 'ceo'
  or exists (select 1 from public.family_members f where f.id = family_member_id and f.parent_id = auth.uid())
  or (my_role() = 'teacher' and exists (select 1 from public.groups g where g.id = group_id and g.teacher = my_teacher_name()))
);

drop policy if exists fam_cancel_delete on public.family_session_cancellations;
create policy fam_cancel_delete on public.family_session_cancellations for delete using (
  my_role() = 'ceo'
  or exists (select 1 from public.family_members f where f.id = family_member_id and f.parent_id = auth.uid())
  or (my_role() = 'teacher' and exists (select 1 from public.groups g where g.id = group_id and g.teacher = my_teacher_name()))
);

-- Que el hueco de ese familiar cuente como libre en la ocupación de la clase
create or replace function public.session_occupancy(p_from date, p_to date)
returns table(group_id integer, session_date date, cancels integer, bookings integer)
language sql stable security definer set search_path to 'public' as $$
  select x.group_id::int, x.session_date::date, sum(x.c)::int, sum(x.b)::int
  from (
    select group_id, session_date, 1 as c, 0 as b
      from session_cancellations
      where session_date between p_from and p_to
    union all
    select group_id, session_date, 1, 0
      from family_session_cancellations
      where session_date between p_from and p_to
    union all
    select group_id, session_date, 0, 1
      from session_bookings
      where cancelled_at is null and session_date between p_from and p_to
  ) x
  group by x.group_id, x.session_date;
$$;
