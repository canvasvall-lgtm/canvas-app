# CANVAS (canvas-app)

App de la academia de dibujo y pintura CANVAS: React 18 + TypeScript + Vite, Supabase (datos, acceso y
ficheros) y EmailJS (avisos). Tres perfiles: alumnado, profesoras y dirección. El [README](README.md)
describe funciones, arquitectura y despliegue; léelo antes de cambios grandes.

**La usan personas reales a diario, con pagos y datos de menores, y solo existe la base de datos real.**
Desarrolla y prueba siempre en la demo (`npm start`).

## Idioma y estilo

- Todo lo visible (textos, comentarios, commits, documentación) va en **español**. Los identificadores
  de código, en inglés.
- Mensajes de commit: una línea descriptiva en español, sin prefijos tipo `feat:` (p. ej. «Pagos: aviso
  de los meses anteriores sin pagar»).
- Prettier (`printWidth` 100, comillas simples). Un hook formatea lo que se edita; la CI lo comprueba.

## Arquitectura (resumen)

- `src/domain/`: lógica pura sin React ni Supabase. Los cálculos van aquí, con su `.spec.ts`, nunca en
  los componentes.
- `src/core/`: `supabase.ts` y `emailjs.ts` (clientes), `backend/` (real | memoria para demo y E2E),
  `data/` (consultas compartidas), `services/` (emails, bonos regalo).
- `src/features/<perfil>/`: pantallas, un componente por fichero. `comun/` = las comparten varios perfiles.
- `src/shared/`: componentes genéricos. `src/app/App.tsx`: sesión, ajustes y elección de perfil.
- Estilos globales en `src/styles.css`, más estilos en línea heredados.

## Comandos

En PowerShell `npx`/`npm` pueden fallar por la política de ejecución: usa `npx.cmd` / `npm.cmd`.

```bash
npm start                     # demo en memoria: <perfil>@demo.canvas / canvas-demo
npm test -- --run             # unitarios (Vitest); añade una ruta para acotar
npm run e2e                   # Playwright sobre la demo (puerto 4310)
npm run typecheck
npm run build
npm run format
```

`npm run start:real` abre la app contra los datos reales: solo si la persona lo pide.

## Reglas que no se deben olvidar

- **Escrituras en Supabase**: comprueba siempre `error`. Un `update` o `delete` sin permiso **no da
  error**: usa `sbUpdateChecked` / `sbDeleteChecked`. Las consultas devuelven 1000 filas como máximo: usa
  `sbAll` en las tablas que crecen.
- **Base de datos**: cualquier cambio de tabla o permiso sigue `/cambio-base-datos`. La demo no simula
  las políticas RLS: que funcione en la demo no demuestra que la real lo permita.
- **Demo**: una tabla nueva se añade a `core/backend/demo-data.ts`; una función, a `memory-client.ts`.
- **Fechas**: `todayISO`, `toLocalISO` y `addDaysISO` de `domain/dates.ts`. Nunca
  `toISOString().slice(0, 10)`, que cambia de día por la noche.
- **Ajustes** (`domain/settings.ts`): se leen importándolos y solo cambian con `applyStoredSettings` y
  `applyEditedSettings`. No los copies a otra constante: se quedaría con el valor antiguo.
- **CSP** (`public/_headers`): un servicio externo nuevo necesita su dominio en la política.
- **Publicación**: Cloudflare Workers (`wrangler.jsonc`) publica lo que llega a `main`. Se sirve `dist/`, nunca
  la raíz del repositorio.
- **Tipos**: `domain/` y `core/` van en estricto, salvo los heredados listados en `tsconfig.strict.json`.
  Al tocar uno de ellos, intenta tiparlo y sacarlo de la lista.

## Contexto de negocio

Reglas decididas por Laura, datos y pendientes que no se ven en el código: @docs/CONTEXTO_NEGOCIO.md
