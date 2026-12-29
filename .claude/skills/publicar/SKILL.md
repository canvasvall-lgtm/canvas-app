---
name: publicar
description: Comprueba el proyecto y publica los cambios en la web de la academia.
disable-model-invocation: true
---

# Publicar

La web la usan alumnado y profesoras a diario. Sigue los pasos en orden y para en cuanto uno falle.

1. **Qué se publica**: `git status --short` y `git log origin/main..HEAD --oneline`. Resúmelo en
   lenguaje llano.
2. **Cambios de otras personas**: `git fetch` y `git log HEAD..origin/main --oneline`. Si alguien ha
   subido algo (por ejemplo, un `index.html` suelto), **para**: hay que incorporarlo antes.
3. **Comprobaciones**: `/verificar` y `npx.cmd wrangler deploy --dry-run`, que no publica nada.
4. **Base de datos**: si hay SQL nuevo en `supabase/migrations/`, confirma que ya se ha ejecutado.
5. **Publicar**: pide confirmación y sube la rama. Los cambios entran en `main` por pull request con la
   CI en verde, y Cloudflare publica `main` por su cuenta. No uses `wrangler deploy` a mano.
6. **Después**: pide a la persona que abra la web, entre con su cuenta y mire la pantalla cambiada.
   Para volver atrás enseguida: Cloudflare → canvas-app → Deployments → Rollback.
