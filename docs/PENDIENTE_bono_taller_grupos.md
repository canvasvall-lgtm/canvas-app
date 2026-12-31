# Pendiente: bono regalo «Taller para grupos» en el código modular

**Estado**: la base de datos ya está lista (Paso81 ejecutado el 24-dic-2026: `create_gift_voucher` acepta los tipos
`grupo_publico_N` y `grupo_privado_N` y calcula el precio). Falta la parte de la app, que se hizo sobre el
`index.html` antiguo y no llegó a la versión modular. Hasta que se porte, la opción no aparece y nada se rompe.

## Qué hay que hacer

1. `src/domain/gift-vouchers.ts` (con test):
   - Añadir a `GIFT_TYPES`: `{ id: 'grupo', label: 'Taller para grupos 👯‍♀️', price: 'grupo', desc: 'Familias, despedidas,
amigas, equipos… 30 € por persona en un taller publicado, o taller privado solo para vosotros' }` (antes de «libre»).
   - Constantes `GROUP_PUBLIC_PRICE = 30`, `GROUP_PRIVATE_MIN = 6`, `GROUP_MAX = 12`.
   - `groupPrivatePerPerson(n)`: n ≤ 7 → 38; n ≤ 9 → 36; si no → 34.
   - `groupGiftPrice(mode: 'publico' | 'privado', n)`: privado válido de 6 a 12 → n × tarifa; publicado válido de 2 a 12
     → n × 30; fuera de rango → `null`.
   - `groupTypeId(mode, n)` → `grupo_${mode}_${n}`.
   - `giftTypeLabel(id)`: si coincide con `^grupo_(publico|privado)_(\d+)$` →
     «Taller para grupos · N personas (privado)» o «(taller publicado)».
2. `src/features/publico/GiftPurchaseView.tsx`: al elegir «Taller para grupos» mostrar
   - dos botones de modalidad con la explicación:
     - «🗓️ En un taller publicado · 30 € por persona»: te apuntas a un taller del calendario, pueden venir más personas
       (cada extra paga 30 €), compartís sala con otras personas, sin mínimo.
     - «🔒 Taller privado · desde 34 € por persona»: la sala es solo para el grupo, día y hora acordados, de 6 a 12
       personas; 6–7: 38 €, 8–9: 36 €, 10–12: 34 €; cada persona extra se suma al mismo precio.
   - un desplegable de número de personas (publicado 2–12; privado 6–12, y al cambiar a privado sube a 6 si estaba debajo);
   - un total («Total: 228 € (6 × 38 €)») y avisos: «Tras el pago te escribimos por WhatsApp para cerrar día y taller»,
     «Si queréis más de 12 personas, escríbenos por WhatsApp».
   - Enviar a `create_gift_voucher` `p_type = groupTypeId(...)` y `p_amount` = el total calculado. El precio **vale
     lo que calcule el servidor**; el del navegador es solo informativo.
   - El email a dirección debe incluir `giftTypeLabel(tipo)` y el importe.
3. Demo: `core/backend/memory-client.ts` (función `create_gift_voucher` en memoria) debe aceptar los tipos de grupo y
   calcular el mismo precio. Añadir un test en `memory-client.spec.ts` y uno E2E si encaja.
4. Comprobar `GiftVoucherCard`/imagen del bono con la etiqueta larga («Taller para grupos · 10 personas (privado)»).

## No tocar

- No hay que volver a ejecutar el SQL (`supabase/historial/Paso81_bono_taller_grupos.sql` es solo registro).
- El canje de estos bonos es manual (WhatsApp y marcarlo como usado en «Editar»).
