---
name: verificar
description: Pasa todas las comprobaciones del proyecto (formato, tipos, tests unitarios, build y E2E) y resume el resultado. Úsala antes de dar un cambio por terminado.
---

# Comprobar el proyecto

Las mismas comprobaciones que la CI. Lanza en paralelo las cuatro primeras, que no dependen entre sí:

1. `npm.cmd run format:check`
2. `npm.cmd run typecheck`
3. `npm.cmd test -- --run`
4. `npm.cmd run build`
5. `npm.cmd run e2e` (demo en memoria, puerto 4310; no toca datos reales)

Si algo falla, enseña el error, arréglalo y repite solo esa parte. Al terminar, resume cada punto con su
resultado real. Si se tocó `src/domain/`, propón pasar `pagos-calc-reviewer`; si se tocaron consultas,
`supabase-rls-reviewer`.
