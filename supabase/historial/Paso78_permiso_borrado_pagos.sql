-- Paso 78: dirección puede borrar un registro de pago (y borrar un alumno por completo).
-- Sin esto, poner un mes en "Pendiente" desde el perfil del alumno falla con
-- "no se ha borrado nada: ... falta el permiso de borrado".
-- Es idempotente: se puede ejecutar más de una vez.

drop policy if exists "ceo_delete_payments" on public.payments;
create policy "ceo_delete_payments" on public.payments
  for delete using (public.my_role() = 'ceo');

-- El botón "Borrar de la aplicación por completo" del perfil del alumno también lo necesita
drop policy if exists "ceo_delete_profiles" on public.profiles;
create policy "ceo_delete_profiles" on public.profiles
  for delete using (public.my_role() = 'ceo');
