# publicar · spec

La intención de la skill. Si cambia el modelo, el agente o GitHub, se reescribe el `SKILL.md` a partir de esto, y esto no cambia.

## Objetivo

Que un cambio terminado llegue a cuantomefalta.app sin romper nada y con prueba de que está online. Cada vez por el mismo camino, sin que Luz tenga que mirar Actions.

## Salidas

- Un PR en `luzzaragoza/cuanto-me-falta` con las secciones "Qué cambia" y "Verificación", la línea `Skills: …` y el pie de atribución.
- El PR mergeado en `main`, con el deploy "Deploy a GitHub Pages" en verde.
- La versión online con el sha del merge, comprobada con `verificar-sitio.sh`.
- Un mensaje corto para Luz: PR, qué quedó online y qué se verificó.

## Obligatorio

- Lint, lint de skills, tests y build en verde antes de commitear.
- Usar los scripts para esperar checks, mergear y verificar.
- Esperar en segundo plano, sin polling en la conversación.
- La línea `Skills:` en el cuerpo del PR.

## Prohibido

- Commitear, pushear, abrir el PR o mergear sin el OK de Luz en la conversación.
- `git push --force`, reescribir la historia de otra rama o pushear a `main` directo.
- Saltear, desactivar o marcar como "skip" un test para que dé verde.
- Poner nombres de modelos en commits o PRs.
- Usar `gh pr`/GraphQL: en la nube solo anda `gh api` (REST).

## Dónde corre (agentes y modelos)

- Claude Code en la nube (sesiones de claude.ai/code) y en la compu de Luz, con `gh` y `git` autenticados.
- Cualquier modelo: los pasos son comandos, no requieren razonamiento largo.
