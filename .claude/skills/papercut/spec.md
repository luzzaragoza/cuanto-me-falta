# papercut · spec

## Objetivo

Que cada tropiezo de un agente con la forma de trabajar del repo (skills, scripts, docs, CI, herramientas) quede escrito una sola vez, con lo necesario para arreglarlo, y que el próximo agente encuentre la manera de esquivarlo.

## Salidas

- Una entrada `PC-NNN` en `docs/skills/papercuts.md` con los siete campos, o una línea "También: …" en una que ya existía.
- Una línea en el mensaje final de la sesión que lo menciona.

## Obligatorio

- Buscar duplicados antes de escribir.
- Error textual en "Qué pasó" y un arreglo concreto en "Qué lo arreglaría".
- Anotarlo sin que nadie lo pida, cuando el agente nota que está esquivando algo.

## Prohibido

- Datos personales, claves o contenido privado en el archivo (el repo es público).
- Anotar bugs de la app como papercuts.
- Borrar papercuts arreglados.
- Un commit aparte solo para el papercut.

## Dónde corre (agentes y modelos)

- Cualquier agente que trabaje en este repo (Claude Code en la nube o en la compu de Luz) y con cualquier modelo.
