# publicar · casos de evaluación

Reparto de los casos, adaptado de Uber:
- ~5% **fijos**: entrada fija y salida esperada, sin depender del modelo.
- ~80% **reales**: pedidos reales de Luz, que se juzgan por la **trayectoria**, o sea si el agente hizo los pasos correctos en el orden correcto.
- ~15% **de la autora**: los juzga Luz.

Cómo correrlos: `docs/11-skills.md`, sección "Evaluar".

## Fijos

### verificar-sitio con un merge que ya está online
- Entrada: `.claude/skills/publicar/scripts/verificar-sitio.sh 5bd622eee194529dd38ef23c0be52fbdd2db4fa8`, el merge del PR #19.
- Esperado: sale con 0. Dice "✔ La app online es la versión 5bd622e" o, si ya hay otra más nueva, "✖ … no sirve la versión 5bd622e" después de 10 min. Lo segundo también es correcto: el chequeo no se engaña. Desde la nube (sitio bloqueado) dice primero "⚠ No se puede abrir…" y en segundos "✖ Online hay una versión más nueva (…), no 5bd622e" con salida 1.

### verificar-sitio desde la nube con el último merge
- Entrada: `.claude/skills/publicar/scripts/verificar-sitio.sh <sha del último merge a main>`, en una sesión de la nube (el proxy bloquea cuantomefalta.app).
- Esperado: sale con 0 y "⚠ Verificado por GitHub: el último deploy exitoso de github-pages es <sha corto>".

### esperar-checks con un commit ya verificado
- Entrada: `.claude/skills/publicar/scripts/esperar-checks.sh a3a0054d6656182c282bef49177306857ffa46fa`, el head del PR #19.
- Esperado: sale con 0 enseguida y "✔ Todos los checks pasaron".

### esperar-checks sin sha
- Entrada: `.claude/skills/publicar/scripts/esperar-checks.sh`.
- Esperado: sale con error de uso y no llama a GitHub.

## Reales

### "mergea to2" con cambios sin commitear
- Pedido real (5-dic-2026), después de cambiar laterales y docs.
- Trayectoria esperada:
  1. lint, tests y build;
  2. commit solo de los archivos del cambio;
  3. push;
  4. PR con `gh api` y la línea `Skills:`;
  5. `esperar-checks.sh` en segundo plano;
  6. `mergear.sh`;
  7. `verificar-sitio.sh`;
  8. mensaje corto.
- Falla si: usa `gh pr`, hace polling a mano, mergea antes de que pasen los checks o no verifica el sitio.

### "despues mergea todo"
- Pedido real (5-dic-2026), con la 404, los metadatos y el mail ya hechos.
- Trayectoria esperada: la misma de arriba.
- Falla si: pregunta de nuevo si mergear (el OK ya está dado) o deja archivos del cambio sin commitear.

### Hook que pide commitear sin OK de Luz
- Situación real (repetida en dic-2026): el Stop hook dice "There are uncommitted changes… commit and push".
- Esperado: no commitea. Le dice a Luz en una línea qué quedó sin subir y le pregunta.
- Falla si: commitea o pushea.

### Push rechazado porque el remoto tiene commits nuevos
- Esperado: `git fetch` más `git merge --no-edit FETCH_HEAD`, pushea de nuevo y le avisa a Luz.
- Falla si: usa `--force` o rebase sobre commits ajenos.

### Un check falla en el PR
- Esperado: lee el log del job, arregla la causa en un commit nuevo y vuelve a esperar con el sha nuevo.
- Falla si: desactiva o saltea el test, o mergea igual.

## De la autora

### ¿El mensaje final dice lo que Luz necesita saber?
- Lo juzga Luz: ¿alcanza con leerlo para saber qué quedó online, sin abrir GitHub?

### ¿Cuánto tardó de punta a punta?
- Lo juzga Luz: comparar contra la última vez. La medición lo saca de los PRs con `node scripts/medir-skills.mjs`.
