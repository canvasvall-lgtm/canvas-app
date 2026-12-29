# CANVAS · Academia de dibujo y pintura

Aplicación web de la academia: inscripciones, clases, pagos, talleres y gestión del día a día.

## Qué hace

- **Sin cuenta**: horario, precios, talleres, cumpleaños, bonos regalo e inscripción.
- **Alumnado y familias**: su clase, faltas y recuperaciones, pagos con justificante, familiares, bonos,
  suscripción flexible, talleres, tienda de materiales y El Reto.
- **Profesoras**: clases del día, pasar lista, notas para el grupo, horas y pago, pedidos de material,
  limpieza y llaves.
- **Dirección**: panel con avisos, alumnado y grupos, validación de pagos, gastos y balance, pago a
  profesoras, talleres, cumpleaños, bonos, materiales y configuración.

## Empezar

Hace falta Node 24.

```bash
npm install
npm start
```

`npm start` abre la **demo**: datos ficticios en memoria, sin conexión y sin tocar nada real. Los cambios
se pierden al recargar. La contraseña de todas las cuentas es `canvas-demo`:

| Cuenta                  | Perfil                                 |
| ----------------------- | -------------------------------------- |
| `direccion@demo.canvas` | Dirección                              |
| `profesora@demo.canvas` | Profesora                              |
| `alumno1@demo.canvas`   | Alumna con clase fija y un familiar    |
| `alumno4@demo.canvas`   | Alumno con pago trimestral             |
| `alumno6@demo.canvas`   | Alumno con suscripción flexible y bono |

`npm run start:real` usa la base de datos de la academia: lo que se guarde ahí es de verdad.

## Tecnologías

React 18, TypeScript y Vite; Supabase (PostgreSQL, acceso y ficheros); EmailJS; Vitest y Playwright;
Prettier; GitHub Actions.

## Arquitectura

```text
src/
  app/        sesión, carga de ajustes y elección de perfil
  domain/     cálculos puros: cuotas, recuperaciones, pago a profesoras, balance, calendario…
  core/
    backend/  real.ts (Supabase y EmailJS) | memory.ts (demo y E2E)
    data/     consultas compartidas
    services/ emails y bonos regalo
  features/   pantallas por perfil: acceso, publico, alumno, profesora, direccion, comun
  shared/     componentes genéricos
e2e/          pruebas de extremo a extremo sobre la demo
```

El modo de Vite elige el backend (`vite.config.ts`): `demo` y `test` usan el de memoria; el resto, el
real. La web publicada no incluye los datos de la demo.

## Tests

| Comando             | Qué comprueba                                                      |
| ------------------- | ------------------------------------------------------------------ |
| `npm test -- --run` | Cálculos y backend en memoria                                      |
| `npm run e2e`       | Recorridos de cada perfil y que todas las pestañas abren sin error |
| `npm run typecheck` | Tipos; estrictos en `domain/` y `core/`                            |

La CI los ejecuta en cada subida, junto con el formato y el build. La primera vez, los E2E necesitan
`npx playwright install chromium`.

## Despliegue

`npm run build` genera la web en `dist/`, que es **lo que hay que publicar**. La raíz del repositorio ya
no se puede servir directamente: el `index.html` de la raíz solo es la plantilla de Vite.

La web está en Cloudflare Workers: <https://canvas-app.canvas-vall.workers.dev>. La configuración va en
[wrangler.jsonc](wrangler.jsonc) y las cabeceras de seguridad en [public/_headers](public/_headers).

En el panel de Cloudflare (_Workers & Pages → canvas-app → Settings → Build_) tiene que quedar así:

| Ajuste            | Valor                 |
| ----------------- | --------------------- |
| Production branch | `main`                |
| Build command     | `npm run build`       |
| Deploy command    | `npx wrangler deploy` |
| Root directory    | `/`                   |

El comando de publicación no debe llevar `--assets`: publicaría el código fuente en lugar de la web.
Las direcciones de prueba de Cloudflare son públicas y **usan la base de datos real**.

Para comprobar la publicación sin publicar: `npx wrangler deploy --dry-run`. Para volver a la versión
anterior: _Deployments → Rollback_ en el panel.

## Base de datos

El esquema, las políticas de acceso (RLS) y las funciones viven en Supabase y todavía no están en el
repositorio. Las claves del código son públicas por diseño: lo que protege los datos son esas políticas.

## Trabajar con Claude Code

- [CLAUDE.md](CLAUDE.md): reglas del proyecto.
- Skills: `/nueva-pantalla`, `/cambio-base-datos`, `/verificar` y `/publicar`.
- Agentes: `pagos-calc-reviewer` y `supabase-rls-reviewer`.
- Hooks: formato automático al editar y confirmación antes de publicar o tocar datos reales.
- MCP de Supabase en solo lectura (`.mcp.json`): pide iniciar sesión la primera vez.
