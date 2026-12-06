# probar-pantallas · spec

## Objetivo

Que ningún cambio visual se dé por bueno sin haberlo visto en los tres tamaños de la app (compu, ventana achicada, celu), con datos realistas y sin depender de una cuenta, la red o un servidor que quedó prendido.

## Salidas

- Un PNG por estado y por tamaño, en el scratchpad (nunca en el repo).
- Un JSON con los archivos, los errores de JavaScript de la página y los pedidos sin mock.
- Para Luz: las capturas enviadas, con una línea de qué se ve en cada una.

## Obligatorio

- Levantar Vite desde el script (y cerrarlo al terminar).
- Mirar todas las capturas antes de decir que algo anda.
- Mantener `fixtures.mjs` al día cuando la app pide algo nuevo (`sinMock` vacío).
- Datos de mentira con nombres inventados.

## Prohibido

- Datos reales de usuarios, la base de producción o claves de Supabase.
- Guardar capturas dentro del repo, salvo las del README (eso es `scripts/gen-capturas.mjs`).
- Decir "se ve bien" sin haber mirado las imágenes.
- Reinstalar Playwright en la nube.

## Dónde corre (agentes y modelos)

- Claude Code en la nube (Chromium en `/opt/pw-browsers`) y en la compu de Luz (Chromium de Playwright).
- Mirar las capturas necesita un modelo que lea imágenes.
