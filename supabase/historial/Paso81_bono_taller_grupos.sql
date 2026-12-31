-- Paso 81: bono regalo "Taller para grupos" (publicado o privado)
-- Precios (calculados en el servidor, no se pueden manipular desde el navegador):
--   publicado: 30 € x persona (2 a 12)
--   privado:   6-7 personas 38 €/p · 8-9: 36 €/p · 10-12: 34 €/p (mínimo 6, máximo 12)
create or replace function public.create_gift_voucher(
  p_buyer_name text, p_buyer_email text, p_buyer_phone text, p_recipient_name text,
  p_message text, p_type text, p_amount numeric, p_receipt_path text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_code text;
  v_alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_try int := 0;
  v_amount numeric;
  v_grp text[];
  v_n int;
begin
  if coalesce(trim(p_buyer_name),'') = '' then raise exception 'Indica tu nombre'; end if;
  if coalesce(trim(p_buyer_email),'') = '' or p_buyer_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Indica un email válido';
  end if;
  if coalesce(trim(p_recipient_name),'') = '' then raise exception 'Indica para quién es el regalo'; end if;
  v_grp := regexp_match(p_type, '^grupo_(publico|privado)_(\d+)$');
  if v_grp is null and p_type not in ('taller','taller_dos','dia_peques','cinco_clases','libre') then
    raise exception 'Tipo de bono no válido';
  end if;
  if v_grp is not null then
    v_n := v_grp[2]::int;
    if v_grp[1] = 'privado' then
      if v_n < 6 or v_n > 12 then raise exception 'El taller privado es de 6 a 12 personas'; end if;
      v_amount := v_n * (case when v_n <= 7 then 38 when v_n <= 9 then 36 else 34 end);
    else
      if v_n < 2 or v_n > 12 then raise exception 'El taller en grupo es de 2 a 12 personas'; end if;
      v_amount := v_n * 30;
    end if;
  else
    v_amount := case p_type
      when 'taller' then 30 when 'taller_dos' then 55
      when 'dia_peques' then 35 when 'cinco_clases' then 120
      else p_amount end;
  end if;
  if v_amount is null or v_amount < 20 or v_amount > 500 then raise exception 'Importe no válido'; end if;
  if p_receipt_path is not null and p_receipt_path not like 'vouchers/%' then
    raise exception 'Justificante no válido';
  end if;
  loop
    v_code := 'CANVAS-' || (
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      from generate_series(1, 6));
    exit when not exists (select 1 from public.gift_vouchers g where g.code = v_code);
    v_try := v_try + 1;
    if v_try > 10 then raise exception 'No se pudo generar el código'; end if;
  end loop;
  insert into public.gift_vouchers
    (code, buyer_name, buyer_contact, buyer_email, amount, paid, redeemed,
     recipient_name, message, voucher_type, receipt_path, source)
  values
    (v_code, left(trim(p_buyer_name),120), left(coalesce(p_buyer_phone,''),40), left(trim(p_buyer_email),160),
     v_amount, false, false, left(trim(p_recipient_name),120), left(coalesce(p_message,''),300),
     p_type, p_receipt_path, 'app');
  return v_code;
end $function$;
