# Contexto de negocio y decisiones (memoria del proyecto)

Lo que no se ve en el código y hay que saber para no equivocarse. Si algo de aquí contradice a Laura en una
conversación, manda lo que ella diga ahora y se actualiza este archivo.

## Quién es y cómo trabaja con Claude

- Laura Sanz, fundadora y directora de CANVAS, que gestiona **a distancia** desde Madrid (es Service Center
  Manager en Alfa Laval). Ingeniera de Diseño Industrial: analítica y práctica.
- Quiere que Claude sea su **mano derecha**: quitarle trabajo, pensar con ella y avisarla de lo que se le pasa.
- Cuando hay un fallo: **primero diagnosticar con datos reales** (consultas en solo lectura) y explicar la
  **causa raíz en lenguaje sencillo**, no solo el parche. Varias veces el «bug» era un dato ya correcto.
- Si un problema aparece en un sitio, **arreglarlo en todos los sitios** donde aparece.
- Cambio claro → hacerlo. **Cambio grande → preguntar antes** con pocas preguntas rápidas.
- Ser honesta con los límites (p. ej. no prometer notificaciones push sin infraestructura nueva).
- Si le das SQL para ejecutar: **una consulta por mensaje** (solo ejecuta la primera).
- Textos para alumnas, familias y profesoras: español, **tono amigable, informal y cercano**, nunca corporativo.
- Marca: lema «La casa del arte»; colores mostaza, azul claro y azul oscuro.

## El negocio

- Academia de pintura y dibujo en Juan Martínez Villergas 6 (Valladolid), local propio con 2 salas.
  Para todas las edades y niveles. Web: canvas-vall.com. Email de la academia: canvas.vall@gmail.com.
- Profesoras: Luz (aerografía), Sonia, Magaly, Patry, Inge (y Nuria en el pasado). Los nombres en la base de datos
  deben coincidir exactamente (hubo errores por profesoras mal escritas).
- Curso 2026-27: del 9 de septiembre al 30 de junio. Las clases de Luz, Patry e Inge empiezan en octubre
  (`groups.start_date`): ya causó varios bugs de fechas.
- Precios: matrícula 10 €; descuento 5 % si tiene 2 o más clases; plan trimestral −5 %; curso completo −7 %;
  taller de adultos 30 € por persona (algunos 35 €).
- Pago a profesoras: por horas (+ incentivo por alumnado) o reparto de ingresos (Aerografía, Manos Creativas,
  Arte Textil). Reparto en los talleres: `revenue_share_pct` (normalmente 0,75).

## Reglas de negocio decididas por Laura

- **Recuperaciones**: se pueden hacer en los 30 días siguientes a la falta, aunque sea otro mes. Un grupo solo se
  ofrece para recuperar si tiene al menos 2 inscritos (solo para recuperaciones, no para flexibles ni bonos).
  Laura cancela a mano cada semana las clases que no se darán y hay que avisar a quien tenía recuperación reservada.
- **Cuota flexible**: sin límite de antelación para reservar. Quien pide la baja puede seguir reservando hasta el
  último día del mes en curso; la baja es efectiva al mes siguiente.
- **Incentivo por hora de las profesoras**: se calcula con el alumnado que **asistió** a cada sesión (no con los
  inscritos actuales), igual para todas y todo el curso.
- **Faltas de familiares** (madre/hijo bajo una misma cuenta): liberan la plaza pero **no generan crédito de
  recuperación** (los créditos van ligados a cuentas). Tabla `family_session_cancellations`.
- **Cuota mensual con ajustes**: descuentos o recargos de un mes concreto en `fee_adjustments`; afectan a pagos,
  dashboard y pago de profesoras de reparto.
- **Baja de suscripción flexible**: las bajas antiguas de una clase fija se ignoran si ahora es flexible
  (`withdrawalIsCurrent`).
- Quien paga por otra persona sin clase propia (caso Charo/Mercedes): su cuota propia solo cuenta si tiene
  `group_id` o es flexible (`ownFeeOf`).
- **Ingresos**: el dashboard cuenta por **devengo** (a qué mes corresponde la cuota), no por caja. Ejemplo
  octubre: devengado 3.826,20 €; cobrado y validado en octubre 3.219,30 €. Laura citó 2.973 € y no pudimos
  explicar de dónde sale.
- **Listas de asistencia**: las profesoras pueden pasarlas hasta 30 días después (la base de datos no limita fechas).
- **Bonos regalo «Regala arte»** (decisiones de nov-dic 2026): se compran desde la app **sin registrarse**; solo
  **digitales** (Laura vive en otra ciudad); validez **12 meses**; pago por **transferencia con justificante** que
  ella valida; tras validar sale un email automático con enlace y descarga como imagen. El IBAN válido es el de la
  app (el del formulario de Navidad era otro). El canje automático (opción «Tengo un bono regalo» al apuntarse a un
  taller) marca el bono entero como usado: los de 55 €, 35 €, 120 € y los de grupos se canjean **a mano**.
- **Taller para grupos** (24-dic-2026): publicado = 30 €/persona (2–12); privado = 6–12 personas, 38 €/persona de
  6 a 7, 36 € de 8 a 9, 34 € de 10 a 12. El precio lo calcula la función `create_gift_voucher` en el servidor
  (tipos `grupo_publico_N` / `grupo_privado_N`). Razón: los talleres publicados reúnen de media unas 4 personas
  (~120 €), así que un privado de 6 (228 €) es casi el doble y con asistencia asegurada.

## Avisos para dirección (dashboard)

- Recuadro de bonos regalo por validar + email a canvas.vall@gmail.com cuando alguien compra uno.
- Recuadro de nuevas inscripciones a talleres, con «✓ Vistas» (marca en `app_settings.ceo_workshop_regs_seen`).
- «Movimientos del equipo» (pedidos, limpieza, efectivo anotado, notas, cancelaciones, sustituciones) con marca en
  `app_settings.ceo_activity_seen`.
- KPI «Listas pasadas por profesora» (% por profesora; la sustitución cuenta para quien sustituyó).
- Dashboard en paneles desplegables: Novedades, Alertas y bajas, KPIs operativos, Listas, Balance, Caja, Mensual.
- A las profesoras: banner y email cuando dirección cambia el código del cajetín de llaves.

## Base de datos

- Proyecto Supabase `olaqjyzlskgmzafahrhp` (eu-west-1). Solo existe la real. El conector del repo es de **solo
  lectura**: el SQL lo ejecuta Laura en el SQL Editor (o lo ejecuta Claude desde el chat con su permiso expreso).
- Funciones clave: `session_occupancy(p_from, p_to)` (plazas reales, incluye cancelaciones y reservas),
  `create_gift_voucher(...)`, `my_role()`, `my_teacher_name()`.
- Trampas: un `update`/`delete` sin permiso RLS devuelve 0 filas **sin error** (usar `sbUpdateChecked` /
  `sbDeleteChecked`); las consultas se cortan en 1000 filas (usar `sbAll`).
- `session_cancellations` tiene UNIQUE (student_id, group_id, session_date) y `student_id` NOT NULL: por eso las
  faltas de familiares viven en otra tabla.

## Pendiente (a fecha 31-dic-2026)

Esperando respuesta de Laura:

1. Ana Sofía: dice que sale «pendiente de 2 grupos», pero la base de datos solo muestra un grupo (miércoles 19:30,
   50 €, octubre y noviembre validados). Necesitamos captura o dónde lo ve.
2. Cómo calculó los 2.973 € de octubre; y si quiere una cifra «cobrado en el mes (caja)» junto al devengado.
3. Si quiere poder añadir a alguien un día suelto sin consumir crédito (clase de prueba).
4. Si quiere un listado para dirección de las listas pendientes de todas las profesoras (ya hay el KPI en %).
5. Si ejecutó los Paso74–78 (ver `supabase/historial/LEEME.md`).

Limpieza opcional de datos:

- Cuentas duplicadas vacías: la de Charo y la de Aarón (hay una cuenta propia vacía además de la de familia; busca por nombre en la base de datos).
- Unas 24 cuentas de alumnado sin clase ni pagos (inscripciones sin completar).

Por portar al código modular (el bono de grupos se hizo el 24-dic sobre el `index.html` antiguo):

- Ver `docs/PENDIENTE_bono_taller_grupos.md`.

Ideas de crecimiento sin abordar: lista de espera cuando una clase está completa; recordatorios de pago
automáticos por email; asistente de cierre de curso en junio; exportar horario a Google Calendar para profesoras;
decidir si publicar en la web a todas las profesoras.
