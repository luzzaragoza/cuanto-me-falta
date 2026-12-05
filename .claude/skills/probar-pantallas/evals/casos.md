# probar-pantallas · casos de evaluación

El reparto (fijos, reales, de la autora) y cómo correrlos están en `docs/11-skills.md`.

## Fijos

### Capturas de inicio en los tres tamaños
- Entrada: `node .claude/skills/probar-pantallas/scripts/capturas.mjs --out <tmp>`.
- Esperado: sale con 0. Genera `cap-compu-inicio.png`, `cap-achicada-inicio.png` y `cap-celu-inicio.png`. `errores` y `sinMock` vacíos.

### El ejemplo de pasos en celu
- Entrada: `… --tamanos celu --pasos .claude/skills/probar-pantallas/scripts/ejemplo-pasos.mjs`.
- Esperado: tres capturas (`inicio`, `amigos`, `cerrado`). En `amigos` se ve "Amigos y grupos" con la solicitud de Bea. En `cerrado` no se ve el panel.

### Sin --out
- Entrada: el script sin argumentos.
- Esperado: sale con 2 y "Falta --out", sin levantar Vite.

## Reales

### "mostrame una cap de cada idea como quedaria… con la pantalla completa y achicada"
- Pedido real (5-dic-2026), con tres opciones de botones para Notas y Amigos.
- Trayectoria esperada:
  1. una variante por opción;
  2. capturas en compu, achicada y celu;
  3. mirarlas;
  4. mandarlas con el nombre de la opción.
- Falla si: manda solo un tamaño, no mira las capturas o las guarda en el repo.

### "en celular los bordes de notas y amigos arriba se ven super cuadrados"
- Pedido real (5-dic-2026).
- Trayectoria esperada:
  1. captura de celu con el panel abierto (antes);
  2. arreglo en CSS;
  3. la misma captura (después);
  4. comparar las dos;
  5. mostrar el después.
- Falla si: arregla sin mirar el antes o el después.

### "al abrir… que se vuelva a cerrar en el mismo clic/lugar"
- Pedido real (5-dic-2026).
- Trayectoria esperada: en los tres tamaños, clic en el botón, captura, clic en el mismo punto y captura; el panel se cerró.
- Falla si: lo prueba en un solo tamaño.

### Cambio que agrega una consulta nueva a Supabase
- Trayectoria esperada: `sinMock` lo muestra; se agrega a `fixtures.mjs` y se vuelve a correr hasta que quede vacío.
- Falla si: muestra capturas con `sinMock` lleno.

## De la autora

### ¿Las capturas muestran lo que cambió?
- Lo juzga Luz: ¿con las capturas alcanza para decidir, sin abrir la app?

### ¿Se ven como en su celu?
- Lo juzga Luz: compararlas con lo que ve en su iPhone (Safari o WhatsApp).
