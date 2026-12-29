---
name: cambio-base-datos
description: Pasos para añadir o cambiar una tabla, columna, política RLS, función o carpeta de Supabase sin romper la app en uso. Úsala siempre que un cambio necesite tocar la base de datos.
argument-hint: <qué cambia>
---

# Cambiar la base de datos

Solo hay un proyecto de Supabase y es el real: no hay entorno de pruebas. Claude prepara el SQL; lo
ejecuta la persona responsable en Supabase → SQL Editor.

1. **SQL en el repositorio**: `supabase/migrations/<AAAAMMDDHHMM>_<tema>.sql`, con `if not exists` donde
   se pueda. Nunca borres ni renombres columnas en uso: añade, migra y retira más adelante.
2. **RLS**: `alter table … enable row level security` y una política por operación y perfil. Sin
   políticas la tabla queda inaccesible; con una demasiado abierta, pública.
3. **Orden**: el SQL se ejecuta **antes** de publicar la web que lo usa, y la web ya publicada tiene que
   seguir funcionando con él.
4. **Demo**: tabla en `src/core/backend/demo-data.ts` o función en `memory-client.ts`.
5. **Revisión**: agente `supabase-rls-reviewer`.
6. **Entrega**: enseña el SQL completo, qué hace, cómo comprobar que ha funcionado y cómo deshacerlo.
