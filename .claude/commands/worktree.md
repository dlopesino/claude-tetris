---
description: Crea un git worktree aislado en .trees/[nombre] y ejecuta ahí las instrucciones dadas
argument-hint: <instrucciones/requerimiento a ejecutar en el worktree>
allowed-tools: Bash(git worktree:*), Bash(git branch:*), Bash(git status:*), Bash(mkdir:*), Bash(ls:*), Agent
---

Requerimiento del usuario: $ARGUMENTS

## Pasos

1. Elige un `[nombre]` corto en kebab-case (2-4 palabras, sin espacios ni acentos) que describa el requerimiento. Ej: `modo-pausa`, `fix-colision-pared`.
2. Verifica que `.trees/[nombre]` no exista (`git worktree list`). Si existe, añade sufijo `-2`, `-3`, etc.
3. Crea el worktree desde la rama actual, con rama nueva del mismo nombre:
   `git worktree add .trees/[nombre] -b [nombre]`
4. Confirma que `.trees/` está en `.gitignore`; si no, avísame (no lo modifiques sin pedirlo).
5. Ejecuta el requerimiento de forma independiente y aislada lanzando un subagente (Agent, `general-purpose`) con un prompt autocontenido que incluya:
   - Ruta absoluta del worktree: `<repo>/.trees/[nombre]`
   - El requerimiento completo (`$ARGUMENTS`)
   - Reglas: trabajar SOLO dentro de esa ruta (todas las rutas absolutas dentro del worktree, `cd` allí en cada Bash), NO tocar el árbol principal, seguir el `CLAUDE.md` del proyecto (strings en español, actualizar README si cambia comportamiento, etc.)
   - Al terminar: hacer commit en la rama `[nombre]` y reportar resumen de cambios.
6. Cuando termine, responde conciso: nombre del worktree, rama, ruta, resumen de cambios y cómo integrarlo (`git merge [nombre]`) o limpiarlo (`git worktree remove .trees/[nombre]`). No hagas merge ni push sin que lo pida.

Si `$ARGUMENTS` está vacío, pregunta qué se debe ejecutar antes de crear nada.
