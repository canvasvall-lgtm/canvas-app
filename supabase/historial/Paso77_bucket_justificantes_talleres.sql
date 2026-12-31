-- Paso 77: carpeta de almacenamiento para los justificantes de los talleres.
-- Arregla el error "Bucket not found" al inscribirse en un taller con transferencia.
-- Es idempotente: se puede ejecutar más de una vez.

-- 1) La carpeta (privada: los justificantes no son públicos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('workshop_receipts', 'workshop_receipts', false, 10485760,
        array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;

-- 2) Permisos: cualquiera que se inscribe (con o sin cuenta) puede subir su justificante...
drop policy if exists "workshop_receipts_subir" on storage.objects;
create policy "workshop_receipts_subir" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'workshop_receipts');

-- ...pero solo dirección puede verlos y borrarlos
drop policy if exists "workshop_receipts_ver_direccion" on storage.objects;
create policy "workshop_receipts_ver_direccion" on storage.objects
  for select to authenticated
  using (bucket_id = 'workshop_receipts' and public.my_role() = 'ceo');

drop policy if exists "workshop_receipts_borrar_direccion" on storage.objects;
create policy "workshop_receipts_borrar_direccion" on storage.objects
  for delete to authenticated
  using (bucket_id = 'workshop_receipts' and public.my_role() = 'ceo');

-- 3) Para comprobar: lista todas las carpetas que existen
select id, public from storage.buckets order by id;
