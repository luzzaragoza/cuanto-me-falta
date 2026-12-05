---
name: papercut
description: "Anota un papercut: un tropiezo con una skill, un script, una instrucción o una herramienta de este repo (un flag que no existe, un comando que da 0 con error, un paso que falta, una doc equivocada, algo que hubo que reintentar más de dos veces). Usala siempre que te encuentres esquivando algo en vez de hacer el trabajo, sin esperar a que te lo pidan, y cuando Luz diga \"anotalo\" o \"que no vuelva a pasar\"."
metadata:
  version: "1"
---

# Anotar un papercut

Si un agente está peleando con algo que debería andar, ese tropiezo se anota en `docs/skills/papercuts.md` para que alguien lo arregle de raíz. Uber lo hace con todas sus skills: en tres meses los agentes anotaron miles y se arreglaron cientos. Anotarlo también ayuda a la sesión actual: si pasaste dos intentos peleando, frená y fijate si ya hay un papercut con la forma de esquivarlo.

No es para errores de la app (eso es un bug y se arregla en el código). Es para fricción en **cómo se trabaja**: skills, scripts, docs, CI, permisos y herramientas.

## Pasos

1. **Buscar si ya está.** Leé `docs/skills/papercuts.md` y buscá la skill o el síntoma. Si ya hay uno abierto, sumá la fecha de hoy en una línea "También: …" con lo nuevo que viste y pasá al paso 4. Verificá: no quedan dos papercuts del mismo problema.
2. **Escribirlo** al final del archivo, con el número siguiente al último (`PC-NNN`) y este formato exacto:
   ```markdown
   ### PC-NNN · <skill>@<versión> · <título corto: el síntoma, no la causa>
   - Fecha: AAAA-MM-DD
   - Estado: abierto
   - Qué intenté: <el comando o el paso, textual>
   - Qué esperaba: <qué tendría que haber pasado>
   - Qué pasó: <el error textual, corto>
   - Qué lo arreglaría: <el cambio concreto en la skill, el script o la doc>
   - Cómo lo esquivé: <lo que funcionó, para el próximo que lo cruce>
   ```
   Sin skill para eso, poné `sin skill`: también es una señal (puede hacer falta una skill nueva). Verificá: los siete campos están completos, sin datos personales ni claves.
3. **Si el arreglo es chico y está en tu tarea**, arreglalo ahora. Poné "Estado: arreglado (este PR)" y, si es de una skill, subile `metadata.version`. Si no, queda "abierto". Verificá: `npm run lint:skills` pasa.
4. **Seguir con el trabajo** y mencionarlo en una línea en el mensaje final ("Anoté el PC-007: …"). El archivo se sube con el commit del trabajo (skill `publicar`), no en un commit aparte.

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| No existe `docs/skills/papercuts.md` | Crealo con el encabezado de la versión en `main` (`git show origin/main:docs/skills/papercuts.md`). Si tampoco está ahí, poné un título y una línea de qué es. |
| No sabés de qué skill es | Poné la skill que estabas usando cuando pasó. Si no usabas ninguna, `sin skill`. |
| Es un bug de la app, no de cómo se trabaja | No es un papercut: arreglalo en `src/` o contáselo a Luz. |
| Dos números iguales porque otra rama también agregó uno | Al mergear, renumerá el tuyo al siguiente libre. |
| Lo que pasó tiene datos personales o una clave | Describilo sin el dato ("una clave de Supabase quedó en un log") y avisale a Luz aparte. |
