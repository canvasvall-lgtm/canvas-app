---
name: nueva-pantalla
description: Lista de comprobación para añadir una pantalla o una tabla nueva a la app (dominio, datos, demo, interfaz, navegación y tests). Úsala al crear una sección como Materiales o Limpieza.
argument-hint: <nombre de la pantalla> [descripción]
---

# Añadir una pantalla o una tabla nueva

Toma como referencia la pantalla más parecida ya hecha y copia su forma. Recorre la lista entera; al
final indica qué puntos se tocaron y cuáles no aplicaban.

## Datos

1. **Lógica pura** en `src/domain/<tema>.ts` con su `<tema>.spec.ts`, en TypeScript estricto. Nada de
   React ni de Supabase aquí.
2. **Tabla o columna nueva**: sigue `/cambio-base-datos`.
3. **Lectura y escritura**: `sb` de `core/supabase`. Lo compartido va en `core/data/`. Usa `sbAll` si la
   tabla puede pasar de 1000 filas y `sbUpdateChecked` / `sbDeleteChecked` para cambios y borrados.
   Comprueba siempre `error` y avisa a la persona.
4. **Datos de demo** en `core/backend/demo-data.ts`: ejemplos realistas y ficticios.

## Interfaz

5. Componente en `src/features/<perfil>/`, un fichero por componente. Lo que usan varios perfiles va en
   `features/comun`; lo genérico, en `shared`.
6. **Navegación**: menú de `StudentApp`, `TeacherApp` o `CEOApp`.
7. Estilos: variables y clases de `src/styles.css`. Comprueba a 360 px de ancho: casi todo se usa en móvil.
8. Botones que guardan: bloqueados mientras guardan, para no enviar dos veces.

## Tests y documentación

9. Caso en `e2e/<perfil>.spec.ts` y la pestaña en `e2e/fixtures/tabs.ts`.
10. README si cambia lo que hace la app.
11. Termina con `/verificar`.
