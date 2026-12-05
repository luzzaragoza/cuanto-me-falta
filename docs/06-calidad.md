# 6 · Calidad y despliegue

## 6.1 Estrategia

La aplicación maneja el dato más sensible de un estudiante — su avance real en la carrera — sobre un grafo académico cargado a mano. Los dos riesgos principales son: **romper las reglas de dominio** (métricas o correlativas mal calculadas) y **cargar mal los datos académicos** (una correlativa que apunta a una materia inexistente, un ciclo imposible de cursar). La estrategia ataca cada riesgo en su nivel:

| Nivel | Herramienta | Qué protege | Cantidad |
|---|---|---|---|
| Unitario | Vitest | Las reglas de dominio (`Plan`, `Store`, `DB`, `Avance`), el editor de planes (`Borrador`, `Diff`, `Pasos`, `Historial`), la **validación** (`Validacion`), la sincronización (`RemoteData`), el plano del árbol (`arbolPlano`), el **registro de datos académicos** (`Registro`), los **permisos** (`SesionAdmin`), el **repositorio** contra Supabase (`RepositorioPlanes`), los **grupos**, el **alta de plan** y la **paleta** | 403 tests |
| Integridad de datos | Vitest | Que los planes **reales** del repo pasen el validador sin errores | 10 tests |
| End-to-end | Playwright (Chromium) | Los flujos reales del usuario en el navegador, en escritorio y en teléfono | 25 escenarios |
| Estático | TypeScript estricto + oxlint | Tipos y errores de código antes de ejecutar | — |

En total, **438 tests automatizados** (413 de Vitest y 25 de Playwright) que corren en cada push. Ninguna versión se publica si alguno falla.

> El comando que chequea los tipos es **`tsc -b`**, no `tsc --noEmit`: el `tsconfig.json` raíz es *solution-style* (`"files": []` + referencias), así que `--noEmit` sale en cero **sin mirar una línea**. Es el que corre `npm run build`.

## 6.2 Tests unitarios (403)

Gracias a que el dominio es TypeScript puro y orientado a objetos (ADR-03 y ADR-13), se testea sin navegador y en milisegundos:

- **`Plan` (15):** construcción del plan por año/cuatrimestre, correlativas directas (`antes`/`después`), cadenas recursivas completas (`chainUp`/`chainDown`), niveles BFS para el árbol, y títulos con corte por cuatrimestre (`hastaCuatri`: dónde cuelga el hito y qué materias exige vía `materiasHasta`).
- **`Store` (18):** mutaciones inmutables, persistencia y recuperación, valores por defecto, límites de nota (1–10, redondeo), nombres de optativas (recorte a 80 caracteres —entra el más largo de la lista de UADE—, vaciado), suscripciones, el **marcado en bloque** con su inverso exacto (RN-15: deshacer el interruptor de año devuelve cada materia a como estaba — las que no tenían marca quedan sin marca — y las notas no se tocan), y el **espejo de otras carreras** (RN-13: la materia compartida se ve con el avance heredado, la marca propia gana, y el espejo no se persiste ni se exporta).
- **`Avance` (28):** avance y porcentaje, promedio (solo aprobadas con nota; sin notas no rompe), previas faltantes por estado destino (la regla cursar vs. aprobar), disponibilidad, el **interruptor de año** (RN-15: aprueba mientras falte algo, deja en blanco cuando el año está completo, y las optativas nunca entran), hitos de título e iniciales del avatar.
- **`RemoteData` y la sincronización (37):** conteos de progreso (las materias custom también cuentan), la decisión de merge al iniciar sesión (subir / bajar / nada / conflicto — el perfil no cuenta como diferencia), la **base de última sincronización** (RN-12: un dispositivo ya sincronizado baja o sube solo según quién avanzó; la huella es canónica — el orden de inserción no inventa diferencias), la **fusión de a tres** cuando avanzaron los dos lados (`merge3`: cambios en materias distintas se combinan sin perder nada; un borrado no resucita; la pregunta queda solo para la misma materia tocada distinto en ambos lados), la marca de **cambios sin subir** (si el usuario edita o borra y refresca antes del push, lo local es más nuevo y no se pisa con un pull), snapshot y escritura local de todas las carreras (ida y vuelta sin pérdida) y el registro de consentimiento que viaja con los datos, con su **versión**: a quién se le muestra la franja de la Privacidad nueva y que gane siempre el aceptado último, al fusionar y al bajar (RN-24).
- **`DB`, `Perfil` y `Espejo` (7):** las materias compartidas entre carreras (RN-13): qué se hereda y qué no (optativas y otras universidades quedan afuera), entre varias carreras gana el estado más avanzado, y la nota acompaña al estado ganador. Incluye la **regresión del cast**: una `DB` que viene de `JSON.parse` hay que rehidratarla con la factory antes de espejarla — el `as DB` compilaba y reventaba recién en el navegador (ADR-13).
- **`Borrador` y `Diff` (46):** el editor (ADR-12). El borrador es inmutable y sostiene sus invariantes solo: quitar una materia se lleva sus correlativas **en los dos sentidos**, renombrar un código arrastra el grafo, mover una materia devuelve qué correlativas rompe *antes* de guardar, y las filas sin código todavía quedan afuera del plan publicable. `Diff` compara la foto publicada contra el borrador y redacta los cambios en castellano; su test más fuerte es el **round-trip**: deshacer todos los cambios deja el borrador idéntico a lo publicado.
- **`RepositorioPlanes` y `AdminHabilitado` (12):** qué CONSULTA se arma contra Supabase, con el cliente inyectado por constructor, y quién queda habilitado en una universidad. Incluye la regresión del bug de producción del 8-ago: el `user_id` se filtra explícitamente en las dos tablas, porque **el RLS es un límite de permisos, no un `WHERE`** — la política de `perfil` devuelve el padrón entero a un superadmin y `maybeSingle()` se rompía. Lo que la base responde es problema del RLS y se prueba aparte, en `supabase/003-verificar-permisos.sql` (§6.6).
- **El plano del árbol (30, `arbolPlano.test.ts`):** arma el plano REAL de cada plan (ADR-20) y verifica sus **invariantes**: cada materia tiene su tarjeta en la columna de su cuatrimestre, ninguna tarjeta pisa a otra y todas entran en el lienzo, cada columna queda centrada contra la más alta, las bandas de año cubren los años en orden, y **toda arista va hacia la derecha** (a un cuatrimestre posterior). Verifican además la **reducción transitiva** (RN-14): que sacar las correlativas deducibles no cambie lo que se alcanza desde ninguna materia y que no quede ninguna redundante. Corre sobre el registro completo: "el árbol quedó mal" es un build rojo, también para planes futuros.
- **`Validacion` (23):** el validador de planes de estudio (ADR-11), probado con planes **roto a propósito**: cada regla se ve fallar (cabecera incompleta, materia sin nombre o con cuatrimestre inválido, código repetido, correlativa a una materia inexistente, materia correlativa de sí misma, correlativa repetida, correlativa que no está en un cuatrimestre anterior, círculo de correlativas, optativa metida en el grafo, título hasta un año o cuatrimestre que el plan no tiene) y cada aviso se ve **no** bloquear la publicación (plan sin títulos, nombres repetidos, año salteado). Es la mitad que faltaba: hasta ahora los invariantes solo se ejercitaban contra datos que los cumplían, así que no había forma de saber si el chequeo medía algo.
- **`Registro` (20):** de dónde salen los planes al arrancar (ADR-11): sin caché manda el bundle; con caché válido manda el caché (y puede traer más planes que el bundle); un plan cacheado que no valida se descarta y, si no queda ninguno, se vuelve al bundle; un caché de versión vieja o ilegible se ignora; sin `localStorage` nada explota. Más la conversión del dato de red (`PlanDef.desde`: no inventa claves — `opt`/`especial` viajan solo cuando son `true` — y rechaza filas con tipos raros) y la comparación estable, que ignora el orden de las **claves** (el bundle TS y el JSON del backend las traen distinto) pero respeta el de los **arrays** (en un plan, el orden de las materias es dato: es cómo se dibuja).
- **`SesionAdmin`, `PlanAdmin`, `PlanNuevo` y `UniversidadNueva` (44):** las reglas de acceso a la administración de planes (ADR-12, ADR-14): quién entra a `#admin` (un `admin_uni` **sin** habilitaciones no entra: el rol solo no alcanza), qué puede en cada universidad —que es **una sola pregunta**, no un permiso por acción, y el superadmin puede en todas—, y el **cupo de planes** con su leyenda para la UI (cuántos quedan, el límite alcanzado, y que no quede en negativo si el superadmin baja el límite por debajo de lo ya cargado). Cubren además cómo se muestra un plan en la lista (qué versión ven los alumnos, si tiene cambios sin publicar) y el alta de un plan y de una universidad — el primer paso de una carga en una facultad ajena, que es el Gate C. Son las reglas que decide la **interfaz**: la que manda de verdad es la base, con sus políticas de RLS, y si las dos discrepan gana la base (RNF-12).
- **`Pasos` (12):** en qué parte de la carga está el plan: los **dos** pasos del editor, cada uno con su pestaña. Lo importante que fijan estos tests es lo que el paso 2 **no** hace: no inventa un porcentaje de avance sobre las correlativas, porque no existe un denominador — las materias de primer año no tienen previas y están bien así. Y que con todo hecho la franja se queda en el último paso: publicar no es un tercero.
- **`Historial` (8):** la pila de deshacer (Ctrl+Z) de una sesión de carga: LIFO, inmutable, con tope de 30 (cada entrada guarda un borrador entero) y vaciado al publicar.
- **Grupos (25, `grupos.test.ts`):** qué ve el grupo de cada una (RN-22): la lista que se comparte trae solo materias disponibles —sin optativas, que no son la misma materia de una persona a otra—, con universidad, código y nombre; nunca notas ni estados. Las otras carreras suman solo si marcaste algo ahí (mirarla no la vuelve tuya) y una materia que está en dos carreras va una sola vez. Cubren además el cruce de listas (a igual cantidad de personas, el orden del plan; una materia es la misma solo con el mismo código **en la misma universidad**), el año y cuatrimestre de cada materia en común tomado del plan propio —o de otro de la misma universidad si no está en el tuyo—, el código de invitación (se acepta como lo dicten: minúsculas, con guión o espacios; sin 0/O ni 1/I/L), que el dato de red se desconfía (`Miembro.desde`) y que una lista igual a la última no se vuelve a subir.
- **Amigos (15, `amigos.test.ts`):** lo que entra de la red (`Amigo.desde` descarta una fila sin forma o con un estado desconocido, y el mail vacío queda en nada), el cruce con un amigo partido en **juntos** y **además puede** en el orden del plan, las iniciales del plan (`companerosPorMateria`: sin vos, cada persona **una sola vez** aunque sea amiga y además esté en tres grupos), las letras de cada círculo, el link `#amigo=` y el mensaje de la invitación (dice que es para ser amigos en la app, lleva el link adentro, y pegado entero en «Tengo un código» igual da el código), y las fotos: solo una dirección `https` llega a un `<img>` (`fotoValida` descarta `javascript:`, `data:` y `http:`), y si alguien es amiga sin foto y está en un grupo con foto, se usa esa.
- **Packs (19, `packs.test.ts`):** el año de la inscripción que viene según la fecha (el pack es anual: desde agosto, el año siguiente), de qué cuatrimestre se pregunta «¿en qué materias te inscribiste?» (hasta junio del año lectivo el 1°; desde el 1 de julio, y en un año que ya pasó, el 2°), el número tal como lo dictan (espacios, ceros adelante) y lo que no es un número (`3T1621B`), el año sugerido (el de la mayoría de tus disponibles; empate, el menor), lo que entra de la red (`PackElegido.desde`, con sus materias: sin lista o con basura queda vacía y el pack no se pierde), las materias (solo códigos, sin repetir, hasta 30), con cuáles arranca la lista (las de ese año y ese cuatrimestre que te faltan, sin optativas; las anuales con el 1°), cuáles se marcan «cursando» (solo las de ese cuatrimestre que estaban pendientes: ni las del otro ni lo aprobado o de final), que guardar las de un cuatrimestre conserva las del otro, las que dos amigos tienen en común y los números de la carrera agrupados por año, sin repetidos.
- **Alta de plan (15, `altaPlan.test.ts`):** la lectura del texto pegado (ADR-19) con un listado armado como los PDF reales: los encabezados ordenan lo que viene abajo, el código va adelante o entre paréntesis (también los numéricos sueltos, como en UTN), las optativas se reconocen por el nombre, el ruido de la facultad se descarta, y una materia con "año" en el nombre no se confunde con un encabezado. De las correlativas: por código o por nombre sin importar mayúsculas ni acentos, varias formas de escribirlas, lo que no coincide queda aparte y **las imposibles no se cargan** (RN-23).
- **Instalar (7):** a quién se le vuelve a ofrecer instalar la app: "Ahora no" no escribe nada y "No mostrar más" es definitivo, sobrevive a recargar, respeta el descarte del aviso viejo de iOS y, con el almacenamiento bloqueado, no se ofrece (no habría cómo recordar la respuesta).
- **Paleta (12, `paleta.test.ts`):** lee los tokens reales de `global.css` y mide las dos reglas de §5.4: que los colores de estado se distingan entre sí (ΔE2000 con vista normal, protanopia y deuteranopia; la implementación se valida contra la tabla de referencia publicada) y que se lean con contraste WCAG sobre el papel, la tarjeta y sus propios fondos.
- **Optativas (5, `optativas.test.ts`):** la lista de UADE de cada carrera (Anexo I RD 89/25): hay una para cada plan con optativas y ninguna de un plan que no existe, las cantidades son las del PDF sin los nombres repetidos, cada una con código válido y nombre sin quedar en mayúsculas ni pasarse del largo, el orden alfabético castellano (la Á va con la A) y el buscador (sin tildes ni mayúsculas, por palabras o por código).
- **`Analytics` (5):** la decisión de la medición de retención (`decidirSesion`) para una app "de mirar", donde el valor es volver aunque no se edite nada: el día activo se cuenta una vez por jornada, y el `regreso` (volver otro día habiendo armado el plan) una sola vez en la vida — quien nunca marcó una materia no cuenta como regreso.

## 6.3 Tests de integridad de datos académicos (10)

Los planes se cargan a mano; estos tests convierten cada error de carga en un build rojo. Las **reglas** viven en `src/lib/validarPlan.ts` (ADR-11) porque las comparten tres lugares: el CI, el editor de planes (un plan con errores no se puede publicar) y el arranque de la app (un plan que llega del backend roto se descarta antes de dibujarse). Que cada regla salte cuando corresponde se prueba en `validarPlan.test.ts` con planes roto a propósito; acá se verifica lo otro: que **los planes reales del repo estén limpios**.

Dos verificaciones cubren el registro completo (los ids de plan son únicos; el plan por defecto existe) y, para cada uno de los cuatro planes (2 × 4 = 8):

1. **`validarPlan` no reporta ningún error** — cubre de una las trece reglas: sin códigos duplicados, sin materias vacías o con cuatrimestre inválido, cada correlativa apunta a materias que existen, ninguna es correlativa de sí misma, sin correlativas duplicadas, **sin ciclos** (un ciclo haría la carrera imposible de cursar), **toda correlativa a un cuatrimestre anterior** (invariante del árbol: una fila por cuatrimestre → toda flecha fluye hacia abajo), ninguna optativa en el grafo (RN-05), y títulos que apuntan a años y cuatrimestres existentes. Cuando falla, el mensaje dice qué regla y en qué materias.
2. **Ningún aviso inesperado** — los avisos no bloquean, pero uno nuevo (fuera de "nombres repetidos", "sin títulos" y "año salteado") significa que un dato cambió y hay que decidir si está bien.

Agregar una carrera nueva es agregar datos — y estos tests la validan automáticamente sin escribir un test más: el archivo recorre el registro completo de planes.

## 6.4 Tests end-to-end (25)

Playwright ejercita la aplicación real en Chromium, como un usuario. Los escenarios marcados *(teléfono)* emulan una pantalla de celular:

1. La app carga y muestra el tablero de avance.
2. Marcar una materia como aprobada actualiza el avance.
3. Marcar una materia sin las previas dispara el aviso de correlativas.
4. El botón del aviso abre el árbol de correlativas.
5. El árbol se abre desde el tablero y se cierra con `Escape`.
6. La barra del árbol no cambia de alto al pasar sobre las materias, y un clic en el fondo suelta la cadena.
7. *(teléfono)* Elegir una materia en el árbol no achica el lienzo: la ficha flota y la última fila se puede sacar de abajo.
8. Los chips de año saltan de año, también en la compu.
9. *(teléfono)* El árbol abre lleno, no en vista de mapa.
10. Notas es una columna a la izquierda: arranca achicada en una lengüeta, se abre, muestra el promedio, se achica y queda como la dejaste al volver.
11. Cargar una nota actualiza el promedio.
12. La bienvenida de primera visita pide el nombre y entra a la app.
13. *(teléfono)* La bienvenida entra en la pantalla y el "OK" del teclado no saltea la opción de Google.
14. *(teléfono)* El naipe del tutorial va de borde a borde y queda en el mismo lugar en cada paso.
15. *(teléfono acostado)* El árbol se queda con casi toda la pantalla.
16. Elegir otra carrera en la bienvenida carga ese plan.
17. Una materia aprobada en una carrera figura aprobada en la otra que la comparte (y sin duplicar datos).
18. El resumen en PDF usa la carrera del plan activo (no una fija).
19. La hoja del PDF sale en **una sola carilla**, con cualquier avance: se genera el PDF de verdad y se cuentan las páginas, sin márgenes (Chrome) y con los márgenes que pone Safari de iPhone.
20. El tutorial corre en la primera visita y no vuelve a aparecer.
21. El interruptor de año aprueba el año entero y se puede deshacer (RN-15).
22. **La administración vive en `#admin`**, en su propio chunk, y no deja entrar sin permiso: se monta su pantalla (no la del alumno), no se ve la lista de planes, y el botón vuelve a la app.
23. **Un plan bajado del backend reemplaza al del bundle** (ADR-11): con un plan en el caché, la app entera se dibuja con ese plan; y si ese mismo caché queda roto (una correlativa a una materia que no existe), se descarta y vuelve el plan del bundle.
24. *(teléfono)* Notas es una pestaña en el borde izquierdo: abre un panel que entra desde ese lado, deja ver una franja del plan y se cierra con `Escape`.
25. **Una optativa se elige de la lista de la carrera** (RF-12): la lista entera en orden alfabético, el buscador sin tildes, elegir con flechas y Enter; en la otra optativa la ya elegida no se ofrece, y lo que no está en la lista queda escrito a mano.

Cubren de punta a punta los flujos principales: primer ingreso y elección de carrera (CU-01), estados y aviso de correlativas (CU-03), notas y promedio (CU-04), árbol de correlativas (CU-06), materias compartidas entre carreras (RN-13), resumen en PDF (CU-11), tutorial (CU-12), marcado por año (RN-15), el origen de los datos académicos (ADR-11) y el acceso a la administración (ADR-12). Lo que necesita una sesión de Google —sincronizar, los grupos, editar un plan— no corre acá (§6.6).

## 6.5 Pipeline de CI/CD

Cada push a `main` dispara el pipeline en GitHub Actions. El **gate de calidad** es estricto: si el lint, los tests unitarios o los end-to-end fallan, no se construye ni se publica nada.

```mermaid
%% svg:pipeline
flowchart LR
    P["push a main"] --> L["lint · oxlint"]
    L --> U["unit + integridad · vitest · 413"]
    U --> E["end-to-end · Playwright · 25"]
    E --> B["build · tsc + Vite"]
    B --> D["deploy · GitHub Pages"]
    L -. falla .-> X["❌ no se publica"]
    U -. falla .-> X
    E -. falla .-> X
```

Detalles del pipeline (`.github/workflows/deploy.yml`):

- Node 20 con caché de dependencias (`npm ci` reproducible).
- Playwright instala Chromium dentro del runner para los e2e.
- El build corre `tsc -b` (chequeo completo de tipos) antes de Vite.
- El artefacto `dist/` se publica en GitHub Pages mediante el flujo oficial de Actions, con concurrencia controlada (un deploy a la vez).

**El mismo gate corre en las ramas** (`.github/workflows/ci.yml`): en cualquier rama que no sea `main` y en los *pull requests*, con los mismos pasos pero **sin desplegar**. Antes, el gate solo existía en el push a `main`, así que trabajar en una rama era trabajar sin red — y como cada push a `main` publica en producción, el trabajo con idas y vueltas (un rediseño, por ejemplo) necesita una rama que igual esté vigilada.

## 6.6 Verificaciones que no viven en CI

Tres cosas importantes no se pueden automatizar en el pipeline, y conviene tenerlas escritas antes que suponerlas cubiertas:

- **Las políticas de acceso (RLS).** `supabase/003-verificar-permisos.sql` es el equivalente a "tests de seguridad con tres sesiones", pero sin OAuth: se hace pasar por cada usuario con `set_config('request.jwt.claims', …)` sobre cuentas reales y corre **17 chequeos** dentro de un *savepoint* que se deshace antes de devolver los resultados. El más importante es el aburrido —un administrador pasando a mano el id de otra universidad— y el que sostiene la promesa del producto: **ni el superadministrador ve el progreso de un alumno**. Corre en el editor SQL de Supabase, no en GitHub Actions: es el precio de probar RLS de verdad. Devuelve una **tabla** con el resultado de cada chequeo, no mensajes de consola — una verificación que no se ve no verifica nada. Los grupos tienen su propio script con la misma técnica, `supabase/013-verificar-grupos.sql`: **18 chequeos** con tres cuentas, entre ellos que nadie de afuera lea la lista de un grupo, que nadie cambie la fila de otra integrante ni se mude de grupo, y que `progreso` siga cerrado también para las del mismo grupo. Y los amigos, `supabase/015-verificar-amigos.sql`: **23 chequeos**, entre ellos que nadie lea la lista de otro desde la tabla —ni siquiera un amigo: solo por `mis_amigos()`—, que con una solicitud pendiente quien la mandó vea solo el nombre y quien la recibe, el nombre y el mail, que nadie se haga amigo con un `INSERT` directo ni acepte una solicitud que no es para él, que al quitar a alguien se deje de verlo y que `progreso` siga cerrado también entre amigos. Los packs y las fotos, `supabase/020-verificar-pack-anual.sql` (reemplaza a la `017` desde que el pack es anual): **30 chequeos**, entre ellos que nadie lea ni toque el pack de otro, que el resto de la carrera vea solo año y número —dos personas en el mismo pack son **un** número, y ninguna columna trae materias—, que una solicitud pendiente no muestre el pack, las materias ni la foto, que haya un pack por año, que en la lista de materias entren solo códigos y hasta 30, que una «foto» `javascript:` no salga y que la foto de quien aceptó una Privacidad anterior no se muestre en el grupo.
- **Lo que necesita una sesión real.** El flujo de OAuth y todo el I/O que depende de una sesión iniciada (la lista de planes con datos reales, el sync entre dos dispositivos, los grupos y los amigos con varias cuentas) se verifican a mano. Las pantallas de la administración y de los grupos se prueban además en el navegador contra un Supabase simulado (respuestas interceptadas con Playwright), en escritorio y en teléfono, antes de cada entrega. Es un límite conocido: el bug de producción del 8-ago se escapó exactamente por ahí, y la respuesta fue mover a tests todo lo que sí se puede probar sin sesión — qué consulta se arma — inyectando el cliente por constructor.
- **Los cambios que tienen que verse igual.** Para un refactor puramente visual (la paleta a tokens, ADR-16: 141 reemplazos que **no debían cambiar un píxel**) se montó un arnés temporal de capturas con Playwright: cinco pantallas antes, las mismas cinco después. Cuatro salieron idénticas y el arnés **encontró un error real** —un token escrito y nunca definido, que dejó las aristas del esqueleto sin color, 1043 píxeles de diferencia—. Se borra cuando termina el refactor: es un instrumento de medición, no una suite.

**El tiempo, que es la fuente de flakiness más común.** Un test que falla a veces enseña a ignorar los rojos, que es peor que no tenerlo — así que cuando uno aparece, la pregunta no es "¿le subimos el timeout?" sino **contra qué está corriendo una carrera**. El caso que dio el proyecto: el e2e del interruptor de año fallaba una de cada tres corridas de la suite completa y pasaba siempre aislado. Esa firma —falla en grupo, pasa solo— es la de una carrera, no la de una rotura. La causa era que el aviso con acción **se auto-descarta a los 6 segundos**, y entre el clic que lo crea y el clic en "Deshacer" el test hace tres esperas que, con la suite en paralelo, se comen ese presupuesto. Se resolvió **congelando el reloj del navegador** (`page.clock`) en vez de tocar el producto: los `setTimeout` de la aplicación dejan de avanzar solos y el test mide lo que dice medir, no cuánto estaba cargada la máquina. La regla general: **un test nunca debe depender de que algo ocurra antes de que un temporizador de la aplicación lo borre.**

## 6.7 Publicación

- **Hosting:** GitHub Pages (sitio estático, sin servidores propios).
- **Dominio propio:** [cuantomefalta.app](https://cuantomefalta.app), configurado vía `CNAME`.
- **PWA:** manifest, service worker e íconos publicados junto a la app; los usuarios instalados reciben las versiones nuevas al recargar.
- **Entornos:** la analítica se activa solo por variables de entorno de producción y se desactiva sola en `localhost`, así el desarrollo no ensucia métricas (§4.9).
