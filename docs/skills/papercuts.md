# Papercuts

Los tropiezos que los agentes encontraron trabajando en este repo: un script que falla, una instrucción equivocada, un paso que falta, algo que obligó a reintentar más de dos veces. Los anota la skill `papercut` y se arreglan con la skill `taller-skills` (ver `docs/11-skills.md`).

Cada uno tiene un número (PC-NNN, el siguiente al último), la skill y su versión (o "sin skill" si todavía no hay una para eso), y un estado: **abierto**, **arreglado (#PR)** o **descartado (por qué)**. Los arreglados no se borran: son la historia de por qué cada skill es como es.

---

### PC-001 · sin skill · El servidor de prueba se muere entre sesiones
- Fecha: 2026-12-05
- Estado: arreglado (PR de las skills) → `probar-pantallas` levanta su propio Vite y lo cierra.
- Qué intenté: sacar capturas con el Vite de prueba en el puerto 5199, prendido en segundo plano.
- Qué esperaba: que siguiera prendido.
- Qué pasó: "connection refused" dos veces; el proceso en segundo plano se cortó por tiempo.
- Qué lo arreglaría: que el script de capturas levante y cierre su propio servidor.
- Cómo lo esquivé: lo volví a prender a mano cada vez.

### PC-002 · probar-pantallas@1 · Faltaban mocks de invitaciones a grupos
- Fecha: 2026-12-05
- Estado: arreglado (PR de las skills)
- Qué intenté: la primera corrida de `capturas.mjs`.
- Qué esperaba: `sinMock` vacío.
- Qué pasó: `POST /rest/v1/rpc/mis_invitaciones_grupo` y `GET /rest/v1/grupo_invitacion` sin mock, decenas de veces (la app reintenta).
- Qué lo arreglaría: agregarlos a `fixtures.mjs` con una lista vacía.
- Cómo lo esquivé: no hizo falta; se arregló en el momento.

### PC-003 · sin skill · El Stop hook pide commitear sin el OK de Luz
- Fecha: 2026-12-05
- Estado: arreglado (PR de las skills) → regla explícita en `publicar` y caso real en sus evals.
- Qué intenté: terminar un turno con cambios sin commitear, esperando el OK de Luz.
- Qué esperaba: poder terminar.
- Qué pasó: el hook pidió "commit and push" cada vez.
- Qué lo arreglaría: que la skill deje claro que el OK es solo de Luz en la conversación.
- Cómo lo esquivé: le dije a Luz qué quedaba sin subir y le pregunté.

### PC-004 · sin skill · `gh pr` no anda en la nube
- Fecha: 2026-12-05
- Estado: arreglado (PR de las skills) → `publicar` usa solo `gh api` (REST).
- Qué intenté: abrir y mergear PRs.
- Qué esperaba: que `gh pr create` y `gh pr merge` anduvieran.
- Qué pasó: en las sesiones de la nube solo está permitido `gh api` (REST).
- Qué lo arreglaría: comandos REST fijos en la skill y en sus scripts.
- Cómo lo esquivé: `gh api repos/…/pulls` y `PUT …/merge` a mano.

### PC-005 · probar-pantallas@1 · No se pueden cambiar los datos de mentira para un caso
- Fecha: 2026-12-05
- Estado: arreglado (PR de las skills) → opción `--datos <archivo>` en `capturas.mjs`, versión 2.
- Qué intenté: capturar la tarjeta "Te invitaron" a un grupo.
- Qué esperaba: poder decirle al script "con una invitación pendiente".
- Qué pasó: las fixtures estaban fijas (sin invitaciones); habría que editar `fixtures.mjs` para un solo caso.
- Qué lo arreglaría: un módulo opcional que reciba `db` y lo modifique antes de abrir la app.
- Cómo lo esquivé: no hizo falta; se agregó en el momento.

### PC-006 · probar-pantallas@2 · Cambiar de carrera vuelve siempre a Informática
- Fecha: 2026-12-06
- Estado: arreglado (PR de las carreras de Económicas) → `fixtures.mjs` siembra la carrera solo si no hay una elegida.
- Qué intenté: capturar las carreras nuevas eligiéndolas en el selector.
- Qué esperaba: ver el plan de la carrera elegida.
- Qué pasó: elegir carrera recarga la página, y el script de arranque de las fixtures volvía a guardar `uade-ing-informatica` en cada carga.
- Qué lo arreglaría: sembrar `cmf-plan-activo` solo cuando no existe, como ya se hacía con el avance.
- Cómo lo esquivé: no hizo falta; se arregló en el momento.

### PC-007 · publicar@1 · En la PC de Luz no hay `gh` ni arranca `npm run lint`
- Fecha: 2026-12-07
- Estado: arreglado (PR de los eventos) → fila nueva en "Si algo falla" de `publicar`.
- Qué intenté: los pasos 2 y 5 de `publicar` en la compu de Luz (Windows), no en la nube.
- Qué esperaba: `npm run lint` y `gh api …/pulls` andando.
- Qué pasó: `gh: command not found` (no está instalado) y oxlint lo bloquea el Control de aplicaciones de Windows. La skill solo contempla la nube.
- Qué lo arreglaría: que la skill diga qué hacer en la PC local: el lint lo corre CI al pushear la rama, y el PR se abre con un link de compare prellenado o con el botón de la app. O instalar `gh` en esa PC (decisión de Luz).
- Cómo lo esquivé: push de la rama (CI corre en toda rama que no sea `main`) y el PR por `compare/main...<rama>?expand=1&title=…&body=…`.
- También 2026-12-07: Luz decidió instalar `gh` en esa PC (winget, `GitHub.cli`) y entró con `gh auth login --web`. Ojo: en `cmd` el `&` de PowerShell da "no se esperaba en este momento". El lint sigue bloqueado.

### PC-008 · publicar@2 · "Los scripts de publicar no existen"
- Fecha: 2026-12-08
- Estado: arreglado (PR de este cambio) → `publicar` versión 3: rutas completas en los comandos, el linter las valida y `verificar-sitio.sh` tiene plan B con `gh api`.
- Qué intenté: los pasos 6 a 8 de `publicar` (merge del PR #30).
- Qué esperaba: correr `scripts/esperar-checks.sh`, `scripts/mergear.sh` y `scripts/verificar-sitio.sh` tal cual.
- Qué pasó: desde la raíz del repo, `scripts/` es la carpeta de la app y ahí no están: viven en `.claude/skills/publicar/scripts/`. Un agente los hizo a mano; otro (PR #38) los encontró. Además, en la nube `verificar-sitio.sh` no puede abrir cuantomefalta.app (el proxy da 403).
- Qué lo arreglaría: escribir la ruta desde la raíz en cada comando (como ya hacía `probar-pantallas`), que el linter controle esas rutas, y verificar con el deployment de `github-pages` cuando el sitio no se puede abrir.
- Cómo lo esquivé: `gh api` a mano para los checks, el merge y el estado del deploy.
