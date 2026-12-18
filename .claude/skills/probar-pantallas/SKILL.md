---
name: probar-pantallas
description: "Mira la app ¿Cuánto me falta? de verdad, con sesión iniciada y amigos de mentira, en compu (1440), ventana achicada (1000) y celu (iPhone 13): saca capturas de cada estado, hace clics y junta los errores de JavaScript. Usala siempre que un cambio toque la interfaz, cuando Luz pida capturas, \"mostrame cómo queda\" u opciones de diseño, o antes de decir que algo visual anda."
metadata:
  version: "5"
---

# Probar en pantallas

La app tiene tres formas: compu, ventana achicada y celu, y lo que anda en una se puede romper en otra. Esta skill la levanta con un Supabase falso (sesión, amigos, grupos, packs) y saca capturas en los tres tamaños con un solo comando. No necesita cuenta, red ni un servidor prendido aparte.

## Pasos

1. **Decidir qué mirar.** Cada estado que cambió es una captura: el panel abierto, el botón con el aviso, el modal. Si hay que hacer clics, copiá `scripts/ejemplo-pasos.mjs` al scratchpad y escribí los clics. Buscá los elementos por rol y nombre (`getByRole('button', { name: … })`), no por clase. Llamá a `captura('nombre')` en cada estado. Si el estado necesita otros datos (una invitación, cero amigos), escribí un archivo para `--datos` que cambie `db` (la forma de cada cosa está en `scripts/fixtures.mjs`). Verificá: hay una captura por estado que cambió.
2. **Sacar las capturas.**
   ```bash
   node .claude/skills/probar-pantallas/scripts/capturas.mjs --out <scratchpad>/capturas [--pasos <archivo>] [--tamanos compu,celu] [--datos <archivo>] [--sin-sesion] [--ruta /x] [--ua <user agent>] [--tema claro|cafe|grafito|marino|todos]
   ```
   La app tiene cuatro temas (la clara y tres oscuros, desde el 15-dic): si el cambio toca colores, fondos, bordes o sombras, sacalas con `--tema todos` (los archivos llevan el tema en el nombre: `cap-cafe-celu-inicio.png`). Sin `--tema` sale la clara.
   Tarda unos 10 segundos por tema. Después de cada captura, `scripts/encimados.mjs` mide con el navegador si algún texto se pisa con otro texto, con una caja que está encima o con un anillo (`box-shadow` u `outline`, que se dibujan por fuera y no ocupan lugar). Verificá: sale con 0 y el JSON final tiene `"errores": []`, `"sinMock": []` y `"encimados": []`.
3. **Mirarlas todas** con la herramienta de ver imágenes, no solo una. Una captura entera se achica al verla: lo que cambiaste miralo además recortado y ampliado (`locator('.x').screenshot()` en los pasos, o un recorte con PIL). Nunca des algo por arreglado porque el código dice el valor nuevo: mirá la captura de después. Buscá en cada tamaño:
   - textos cortados o encimados;
   - scroll horizontal;
   - botones tapados por la barra de abajo;
   - esquinas cuadradas donde van redondeadas;
   - que se vea la identidad original (Fraunces, crema, tinta);
   - en los oscuros: nada que quede blanco o crema de golpe (un color escrito a mano en vez de un token), sombras que parezcan halos claros, y texto oscuro sobre fondo oscuro.

   Verificá: podés decir qué viste en cada tamaño.
4. **Si algo se ve mal, arreglarlo y volver al paso 2** con el mismo `--pasos`, para comparar.
5. **Mostrárselas a Luz** cuando el cambio es visual o pidió opciones: mandá las capturas con `SendUserFile` (a `deviceScaleFactor` 2 si son para ella; el script ya lo hace en celu). Si son opciones, una captura por opción y por tamaño, con el nombre de la opción. Verificá: el mensaje dice qué se ve en cada una.

Antes de arrancar, mirá en `docs/skills/papercuts.md` si hay papercuts abiertos de `probar-pantallas`.

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| `"sinMock"` no está vacío | La app pidió algo que el Supabase falso no conoce. Agregalo en `scripts/fixtures.mjs`, junto a los parecidos, con datos de mentira, y volvé a correr. No lo ignores: la pantalla sale con datos faltantes. |
| `"encimados"` no está vacío | Cada línea dice qué texto, con qué choca y cuántos px. Mirá esa zona ampliada y arreglalo. Excepción conocida: en el árbol del celu, el control de zoom flota sobre el lienzo que se mueve y puede tapar una materia atenuada (`div.tv-zoom.vertical`, 2 px): es a propósito. |
| `"errores"` tiene un error de JavaScript | Es un error de la app (o del mock, si devuelve una forma distinta a la de Supabase). Leé el mensaje, buscá dónde se rompe en `src/` y arreglalo antes de seguir. |
| Aparece el aviso de privacidad tapando todo | Cambió el lugar de `Consentimiento.VERSION` en `src/lib/sync.ts`. Actualizá la expresión regular de `capturas.mjs`. |
| `getByRole(...)` no encuentra el botón (timeout) | Mirá la captura `inicio` de ese tamaño: el botón puede no existir ahí (en compu son esquinas, en celu una barra). Ajustá el paso por `tamano`. |
| Chromium no arranca ("Executable doesn't exist") | En la nube ya está en `/opt/pw-browsers/chromium`. En otra compu, `npx playwright install chromium` o `CHROMIUM_PATH=<ruta>`. No reinstales Playwright en la nube. |
| El puerto 5199 está ocupado | El script toma el siguiente libre solo. Si igual falla, cerrá el Vite viejo (`pkill -f "vite --port 5199"`). |
| La captura sale en blanco o a medio cargar | Sumá un `await page.waitForTimeout(…)` o esperá un elemento (`await page.getByText('…').waitFor()`) en tus pasos antes de `captura()`. |
