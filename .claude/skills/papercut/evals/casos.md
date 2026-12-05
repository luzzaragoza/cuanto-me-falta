# papercut · casos de evaluación

El reparto (fijos, reales, de la autora) y cómo correrlos están en `docs/11-skills.md`.

## Fijos

### El formato de una entrada
- Entrada: cualquier entrada nueva en `docs/skills/papercuts.md`.
- Esperado:
  - título `### PC-NNN · <skill>@<versión> o sin skill · <síntoma>`;
  - los siete campos, en orden;
  - un número que no se repite.
- Se puede chequear con `grep -c '^### PC-' docs/skills/papercuts.md` contra los números únicos.

## Reales

### El Vite de prueba se murió por segunda vez
- Situación real (5-dic-2026, PC-001).
- Trayectoria esperada:
  1. al segundo "connection refused", buscar en papercuts;
  2. si no está, anotarlo con el error textual;
  3. seguir con la tarea.
- Falla si: lo reinicia diez veces sin anotarlo.

### La app pide algo que el mock no tiene
- Situación real (5-dic-2026, PC-002).
- Esperado: como el arreglo es chico y está en la tarea, se arregla en el momento y queda "arreglado (este PR)".

### Un error de la app (el segundo clic de Amigos caía fuera del botón)
- Situación real (5-dic-2026).
- Esperado: NO se anota como papercut, porque es un bug de la app y se arregla en `src/`.

### Ya hay un papercut abierto para lo mismo
- Esperado: una línea "También: AAAA-MM-DD …" en el existente y ninguna entrada nueva.

## De la autora

### ¿Se entiende qué arreglar sin preguntar?
- Lo juzga Luz o quien lo arregle: ¿con "Qué lo arreglaría" alcanza para hacerlo?
