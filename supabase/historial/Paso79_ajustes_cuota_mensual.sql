-- Paso 79: ajustes de cuota de un mes concreto (por alumno/a o para todo un grupo)
--  · Por alumno/a: "este mes paga X€ en total" (ej. 80€ en vez de 90€ por faltar a una sesión)
--  · Por grupo: "este mes se cobra el N% de la cuota" (ej. Aerografía en diciembre al 50%)
-- Es seguro ejecutarlo varias veces.
create table if not exists public.fee_adjustments (
  id bigint generated always as identity primary key,
  student_id uuid references public.profiles(id) on delete cascade,
  group_id bigint references public.groups(id) on delete cascade,
  year int not null,
  month int not null check (month between 1 and 12),
  amount numeric,   -- solo para ajustes de alumno/a: importe total de ese mes
  percent numeric,  -- solo para ajustes de grupo: % de la cuota normal (50 = la mitad)
  reason text,
  created_at timestamptz default now(),
  check ((student_id is not null and group_id is null and amount is not null)
      or (group_id is not null and student_id is null and percent is not null))
);
create unique index if not exists fee_adj_student_month on public.fee_adjustments (student_id, year, month) where student_id is not null;
create unique index if not exists fee_adj_group_month on public.fee_adjustments (group_id, year, month) where group_id is not null;
alter table public.fee_adjustments enable row level security;
drop policy if exists fee_adj_select on public.fee_adjustments;
create policy fee_adj_select on public.fee_adjustments for select to authenticated
  using (public.my_role() = 'ceo' or student_id is null or student_id = auth.uid());
drop policy if exists fee_adj_ceo_write on public.fee_adjustments;
create policy fee_adj_ceo_write on public.fee_adjustments for all to authenticated
  using (public.my_role() = 'ceo') with check (public.my_role() = 'ceo');
