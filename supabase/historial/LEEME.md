# Historial de SQL ya ejecutado en la base de datos real

Son los scripts «Paso» que se prepararon en las conversaciones con Claude (chat) y que Laura ejecutó a mano
en Supabase → SQL Editor. **No hay que volver a ejecutarlos**: sirven de registro de qué se cambió y por qué.

- Paso80 (bajas de familiares) y Paso81 (bono taller para grupos) los ejecutó Claude con permiso expreso de
  Laura el 22 y el 24 de diciembre de 2026, y comprobó que funcionaban.
- Paso79 (ajustes de cuota mensual): la tabla `fee_adjustments` existe en la base de datos, así que está aplicado.
- Paso45 y Paso72–78: no se ha podido comprobar uno a uno; si algo falla en pagos, recuperaciones, borrados o
  justificantes de talleres, revisa primero que se ejecutaron.
- Faltan los Paso anteriores al 45: no están en este paquete. El esquema real manda: consúltalo con el
  conector de Supabase (solo lectura) antes de fiarte de estos archivos.
- Los cambios nuevos van en `supabase/migrations/` siguiendo la skill `/cambio-base-datos`.
