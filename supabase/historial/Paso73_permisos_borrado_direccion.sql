-- Paso 73: permite a dirección (role = 'ceo') borrar clases extra, familiares inscritos y bonos
-- Es seguro ejecutarlo varias veces: solo crea cada permiso si todavía no existe.
do $$
declare t text;
begin
  foreach t in array array['family_members', 'student_groups', 'flex_passes']
  loop
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = t and policyname = 'ceo_delete_' || t
    ) then
      execute format(
        'create policy %I on public.%I for delete to authenticated using (public.my_role() = ''ceo'')',
        'ceo_delete_' || t, t
      );
    end if;
  end loop;
end $$;
