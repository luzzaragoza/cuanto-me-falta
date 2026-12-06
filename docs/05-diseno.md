# 5 · Diseño visual y UX

## 5.1 Identidad

El nombre es la pregunta que todo estudiante se hace — **¿Cuánto me falta?** — y la aplicación entera está diseñada para responderla de un vistazo. La identidad visual se llama **Libreta** (noviembre de 2026): el plan de estudios como una libreta bien impresa. **Papel claro, tinta azul marino y un resaltador amarillo** — las tres cosas que cualquier estudiante tiene en la mochila. El tono de la interfaz es rioplatense e informal ("Marcá tus materias", "¿Cuánto me falta?"), porque le habla a estudiantes, de igual a igual; lo que la mantiene seria es la estructura: una grilla clara, jerarquía tipográfica y nada decorativo.

Tres decisiones ordenan todo lo demás:

1. **El amarillo es el resaltador, y no hace otra cosa.** Marca lo que importa *ahora*: cuánto llevás y lo que ya se puede cursar. Siempre es un fondo con tinta encima (en el titular, un trazo de resaltador debajo del número) —sobre el papel da 1,3:1, no se lee como texto ni como trazo—, y por eso el foco, los links y los botones son de tinta.
2. **La materia es un casillero.** La misma forma —un cuadrado con la esquina apenas redondeada— es la casilla de cada fila, la celda del mapa de la carrera, el glifo de la leyenda y el ícono de la app. Lo único redondo es el avatar, porque es una persona y no una materia.
3. **Los estados conservan su familia de color** (verde, naranja, violeta): quien ya usaba la aplicación no tuvo que aprender nada de nuevo.

Libreta reemplaza a *Organic* (septiembre de 2026: crema, terracota, una serif de fantasía hasta en los botones y todo en forma de píldora), que se leía como una plantilla genérica y no como una herramienta.

### En transición: vuelve la identidad original (diciembre de 2026)

Una respuesta de la encuesta pidió volver "a la UI anterior: la fuente, los colores, las formas". La decisión fue recuperar la identidad **de julio** —la primera— como identidad propia de la app, sin perder lo que se mejoró después. Se aplica como un **tema** (`data-tema="original"` en `<html>`, en `src/styles/tema-original.css`), que es también la base de un futuro selector de temas, y se extiende de a una pantalla:

- **Vuelve:** la serif **Fraunces** en los títulos y los números (el nombre, el avance, el "1°" dorado de cada año); el papel crema, la tinta marrón casi negra y el **dorado** como color de la marca en lugar del azul marino; lo disponible con borde punteado dorado y etiqueta en píldora; formas redondeadas (puntos en el mapa, glifo circular, leyenda en píldoras) y la barra de color a la izquierda de cada fila; los rótulos en versalitas espaciadas.
- **Se queda:** la estructura de hoy (el titular "Llevás X de N", el mapa por año, el árbol destacado, los botones de Notas y Amigos, el interruptor del año) y **los colores de estado** (cursando violeta, final naranja), que son los medidos en `paleta.test.ts` y los que la gente ya aprendió. Tampoco vuelve la "pared pastel": las aprobadas llevan un verde apenas visible para que lo que está pasando hoy siga saltando a la vista.
- **Alcance hoy:** toda la app: la parte del estudiante —inicio, Notas, Amigos y grupos, el árbol completo, la bienvenida, el tutorial, el perfil, el resumen en PDF y las páginas legales— y la administración. Los colores y las fuentes se redefinen sobre `:root`; el resto del archivo son las piezas que cambian de forma. Vos, sin foto, sos un círculo dorado; tus amigos sin foto, uno tostado con la inicial en tinta.
- **La administración también (5-dic):** el tema lo pone `Root`, arriba de las dos pantallas. Cabecera con la regla de tinta, la universidad y cada carrera en Fraunces, cada plan con la barra de su estado a la izquierda (verde publicado, dorado con cambios sin publicar, gris sin publicar), etiquetas en píldora y versalitas, «+ Plan nuevo» en dorado punteado, cada año del editor con su número dorado, y el cupo de planes en puntos dorados.
- **El logo no cambia:** el casillero amarillo con el ¿ azul marino es la personalidad de la app y queda así en cualquier tema. Tiene sus propios colores (`--logo-fondo`, `--logo-trazo`), que no dependen de la tinta ni del resaltador de la interfaz.
- **El resumen en PDF habla igual:** papel blanco (es para imprimir; el crema va en las tarjetas), el nombre y los números en Fraunces, el avance con la pasada de resaltador dorado, los títulos del plan en dorado (son el premio), cada año con su número dorado y «AÑO» en versalitas, círculos en la leyenda y, arriba a la derecha, el logo de verdad: el casillero con el ¿ y el nombre en tinta. Sigue entrando en una carilla (lo mide el e2e).

![Pantalla principal](captura-app.png)

## 5.2 Tipografías

| Fuente | Rol | Uso |
|---|---|---|
| **Archivo** (sans, variable) | Toda la interfaz | Texto, botones y formularios en su ancho normal; títulos y números grandes en negrita y un 8 % más ancha |
| **Chivo Mono** (mono) | Datos técnicos | Códigos de materia (ej. `3.4.069`), versión de la app |

Las dos son de **Omnibus-Type**, una fundidora argentina, y se cargan desde Google Fonts con `display=swap` para no bloquear el renderizado. Que sea **una sola familia** es deliberado: la voz de los títulos no es otra fuente sino la misma, más pesada y más ancha (`--display-ancho`). Los botones usan siempre la tipografía de texto: un botón dice qué hace, no hace de título.

El signo **¿** del ícono no es texto: es el contorno real del glifo de Archivo ExtraBold convertido a trazo (`src/components/Logo.tsx`), para que el logo sea idéntico en la app, en el favicon y en el ícono instalado, donde no hay ninguna fuente cargada.

## 5.3 Design tokens

Todo el sistema vive como variables CSS al principio de `src/styles/global.css`, la única fuente de verdad: colores, tipografías, radios y sombras, con **cero colores literales** en el cuerpo del archivo (ADR-16). Ningún componente —tampoco los que dibujan el árbol o el logo desde TypeScript— escribe un color a mano; la única excepción es el logo de Google, que es una marca ajena.

**Base**

| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#f6f5f1` | Fondo general; también `theme-color` de la PWA |
| `--card` | `#ffffff` | Tarjetas, filas y superficies |
| `--ink` | `#151b33` | Texto principal (15,6:1 sobre el papel) |
| `--soft` | `#5b6173` | Texto secundario (5,7:1) |
| `--line` | `#e3e1da` | Líneas y bordes suaves |
| `--tinta` | `#24388a` | **Color de marca**: botones primarios, foco, links, lo elegido (10,5:1 sobre blanco) |
| `--resalta` | `#ffe45c` | **El resaltador**: solo como fondo, con `--ink` encima (13,4:1) |

**Estados y relaciones** — cada concepto tiene una terna `color / fondo / texto` para usarse en glifos, fondos y tipografía con contraste correcto:

| Concepto | Terna | Valores | Texto sobre su fondo |
|---|---|---|---|
| Aprobada | `--ap` / `--ap-bg` / `--ap-tx` | `#1d8a57` / `#e7f4ed` / `#0f5236` | 8,1:1 |
| Cursando | `--cu` / `--cu-bg` / `--cu-tx` | `#7c4dc9` / `#f2ecfb` / `#43247e` | 10,1:1 |
| Pendiente de final | `--fi` / `--fi-bg` / `--fi-tx` | `#d9630f` / `#fdeedf` / `#6f3007` | 8,8:1 |
| Necesitás (prerrequisito) | `--lk` / `--lk-bg` / `--lk-tx` | `#d9630f` / `#fde6d2` / `#8a3d0a` | 6,3:1 |
| Habilita (dependiente) | `--hb` / `--hb-bg` / `--hb-tx` | `#1d8a57` / `#dcf0e4` / `#14613f` | 6,3:1 |

**Forma**

| Token | Valor | Uso |
|---|---|---|
| `--r-xs` | 4px | Celdas del mapa, etiquetas |
| `--r-sm` | 6px | Chips, casilleros de nota |
| `--r-md` | 10px | Botones, campos, filas de materia |
| `--r-lg` | 14px | Tarjetas, menús, modales |
| `--sombra-1` / `--sombra-pop` | — | Dos sombras cortas: lo que apenas se despega del papel y lo que flota (menús, hojas) |

No hay píldoras: `999px` queda solo para lo que es una barra o un riel.

**Derivados** — el resto son familias: neutros de superficie (`--sunk`, `--line-fuerte`, `--card-hover`), la familia de la tinta (`--tinta-tx`, `--tinta-fuerte` y sus tres tintes), el **rojo de peligro** (el único de la aplicación), el ámbar de los avisos de la administración, los avisos flotantes y los tintes de cada sentido de correlativa. Tres detalles que conviene no volver a mezclar:

- **`--card` y `--sobre-color` no son el mismo blanco**, aunque hoy tengan el mismo valor: una es una **superficie** y la otra es **tinta sobre un fondo saturado**. El día que la superficie se oscurezca, la tinta no la sigue.
- **Los `--*-rgb`** (`--tinta-rgb`, `--ink-rgb`, …) existen porque `rgba()` no acepta un `var()` de color.
- **La hoja del PDF tiene su propia paleta de papel** (`--px-*`), declarada dentro de `#print-summary` para que no se filtre a la pantalla.

## 5.4 El color como lenguaje

La decisión de diseño central: **el color codifica significado de manera consistente en toda la aplicación**. Verde siempre es aprobada; violeta, cursando; naranja, pendiente de final. En las correlativas, naranja es lo que una materia *necesita* antes y verde lo que *habilita* después. El mismo código rige en el listado del plan, en el mapa de la carrera, en los paneles de correlativas, en el árbol, en el editor de la administración y en el resumen imprimible — una vez aprendido, se lee sin leyenda.

![Árbol de correlativas: naranja = necesitás, verde = habilita](captura-arbol.png)

**Dos reglas que hereda cualquier paleta futura**, y que `src/styles/paleta.test.ts` mide leyendo los tokens reales (ΔE2000 con vista normal, protanopia y deuteranopia, y contraste WCAG):

- **Ningún estado se distingue por el color solo.** Siempre lo acompaña una forma: casilla vacía (pendiente), punto (cursando), mitad llena (final), tilde (aprobada). Los glifos se dibujan —un trazo SVG y formas de CSS—, no son caracteres: "✓" y "•" no están en la tipografía y cada sistema los resolvía con una fuente distinta.
- **Un color, un trabajo.** Violeta es *cursando* y no aparece como acento de nada más; el rojo está reservado para lo destructivo; el amarillo es solo el resaltador.

**Qué se pinta y qué no.** La fila de una materia no se tiñe entera por estado, salvo cuando la materia está "viva" (cursando o con el final pendiente). Lo aprobado queda en blanco con su tilde y lo que todavía no se puede cursar se apaga un paso: en el plan de alguien avanzado, lo que salta a la vista es lo de este cuatrimestre y no una pared de verde.

## 5.5 La administración

La administración usa el mismo lenguaje visual, y esa continuidad es una decisión, no una economía: quien carga un plan ve **la grilla del estudiante, editable**, y marca las correlativas **sobre el mismo árbol** que después va a ver el alumno, con los mismos naranja y verde.

- **Se escribe sobre la fila, sin formularios.** Código, nombre, año y cuatrimestre se editan en la grilla; `Tab` pasa a la siguiente. Menos clics es literalmente el criterio de aceptación: cargar una carrera de ~40 materias en menos de dos horas.
- **Elegir la dirección antes de tocar.** Para conectar una correlativa se elige la materia y el sentido (*necesita* / *habilita*), y entonces la aplicación **ilumina lo conectable y apaga el resto**. Reusa el lenguaje de color que el usuario ya aprendió y hace imposible dibujar una flecha inválida.
- **El alta se pega, no se tipea.** Un plan nuevo se crea en tres pasos —la carrera, las materias, las correlativas— y en el de las materias se pega la lista del PDF tal como sale: al costado aparece en el momento la grilla con lo que la aplicación entendió, y lo que descartó queda a mano para revisarlo. Ver el resultado mientras se pega es lo que hace innecesario explicar el formato.
- **Una franja de dos pasos** —*cargá las materias · marcá qué necesita cada una*— dice dónde se está y qué falta. Publicar no es un tercer paso sino un botón aparte, porque no es una etapa por la que se avanza sino lo que se hace al terminar. El paso 2 **no muestra un porcentaje**: no existe un denominador honesto, porque las materias de primer año no tienen previas y están bien así.
- **El panel de cambios dice y la grilla muestra.** Antes de publicar se ve la lista de qué va a cambiar para los alumnos, redactada en castellano, con un signo por tipo y deshacer por cambio.
- **Los diálogos son propios, no del navegador.** Un `confirm()` nativo no puede mostrar **la lista** de qué se rompe ni pintar de rojo lo destructivo; los ocho que había se reemplazaron por confirmaciones con la estética de la app.
- **La acción va en el pie del panel.** El botón que grita *apretame* tiene que ser el que publica: cuando "Listo" era el primario y "Publicar" estaba a mitad del cuerpo, la posición de más peso visual no hacía nada.
- **Los mensajes hablan en nombres, no en códigos.** "Programación I (3.4.071) pide Fundamentos (3.4.069)": el nombre para leer, el código para encontrarla en la grilla.
- **Permisos y cupos: una tarjeta por institución.** A la izquierda quién la administra; a la derecha el cupo, que es lo que se negocia con la facultad: el número grande, un casillero por lugar (lleno o punteado) y − / + al lado. Se lee de un vistazo cuánto lugar queda sin hacer la cuenta.

## 5.6 Decisiones de interfaz

- **La interfaz se explica sola; el texto no la duplica.** Si una pantalla necesita una bajada para entenderse, el problema está en la pantalla. En diciembre de 2026 se sacaron las bajadas, las descripciones de cada recuadro del tablero, las explicaciones de cada opción del selector de estado y los textos de ayuda que repetían lo que ya decían el glifo, el color o la posición. Quedan las palabras que nombran (un botón dice qué hace) y las que avisan algo que no se ve (qué se rompe, qué se comparte). El selector de estado, por ejemplo, ofrece las cuatro opciones con su glifo y su color: el mismo código que el estudiante ya lee en toda la app.
- **Las carreras, por facultad.** Desde que hay carreras de más de una facultad (6-dic-2026), el selector de carrera del encabezado y la elección de carrera de la bienvenida las agrupan: arriba de cada grupo va el nombre de la facultad en versalitas chicas, y una línea lo separa del anterior. Con una sola facultad no aparece ningún divisor. La facultad es un dato del plan (tabla `facultad`, migración 025): quien carga un plan en la administración la elige de las de su universidad o escribe una nueva, y la puede cambiar desde el editor sin publicar. Los grupos siguen el orden de las carreras; un plan sin facultad (un caché de antes) cae en «Otras carreras», al final.
- **Avisos que proponen el paso siguiente.** El aviso de correlativas no es un error: dice exactamente qué falta y ofrece un botón para ver el árbol con foco en esa materia. Informar + accionar en el mismo gesto.
- **Paneles de correlativas múltiples.** Se pueden abrir varios a la vez para comparar materias — la consulta real nunca es de a una.
- **El tablero responde la pregunta del título, en positivo.** Primero lo hecho: «Llevás 11 de 52 materias», con el número subrayado con el resaltador, y el porcentaje grande al lado. Lo que falta va abajo y más chico («Te faltan 41 para recibirte»). Hasta diciembre de 2026 el titular era «Te faltan 41 materias»: respondía la pregunta, pero un número grande en contra espanta, sobre todo en primer año. Sin nada aprobado dice cuántas materias tiene la carrera e invita a marcarlas.
- **El árbol en el medio, Notas y Amigos a los costados.** Desde diciembre de 2026 el tablero tiene una sola entrada: la del árbol, la única pieza de color lleno de la pantalla (tinta con un degradé que se aclara hacia la esquina y el arbolito de la bienvenida en chico: naranja lo de antes, verde lo de después), y «Ver el árbol» (sin el conteo de materias que podés cursar: ya está en el chip «disponibles» del tablero, 5-dic). Notas vive a la **izquierda** y Amigos y grupos a la **derecha**: en la compu (desde 1180 px) son columnas fijas que acompañan el scroll del plan, y arrancan **achicadas** —abiertas de entrada era mucha información de golpe—. Achicada, la columna desaparece y queda un **botón flotante en la esquina de abajo de su lado** (Notas a la izquierda, Amigos a la derecha), con el ícono en un círculo de tinta, el nombre y un dato para adelantar (el promedio en Notas, las solicitudes en Amigos). Se abren y se achican con la flecha de arriba, y la app recuerda cómo las dejaste. Con la ventana achicada y en el teléfono los dos botones forman **una sola barra abajo al centro** —Notas en la mitad izquierda, Amigos en la derecha, clara como los botones— y el panel entra deslizándose desde el lado de su botón, dejando ver una franja del plan. Fue la mezcla que eligió Luz entre las opciones (5-dic): las esquinas en la compu, la barra cuando se achica, y nada que moleste.
- **El mismo botón abre y cierra.** Con el panel abierto, en la compu el botón **se funde con la columna**: pasa a ser su pie, del mismo color, con una cruz y "Cerrar", sin repetir el nombre ni el dato que ya están arriba (y sin otro botón de cerrar arriba). Tocando en el mismo lugar se cierra: sirve para dar un vistazo rápido sin buscar dónde se cierra (en el teléfono la barra queda arriba del panel, y tocar la otra mitad cambia de panel). Los paneles del teléfono tienen las esquinas de adentro redondeadas: son una hoja que entra desde su lado.
- **Animación, la justa** (5-dic: "too much animación, que sea más simple"). Los botones aparecen con un fundido corto, se levantan apenas al pasar el mouse, y en el teléfono la barra se esconde al **bajar** por el plan y vuelve al subir (`state/dock.ts` marca `<html data-bajando>`); con el árbol o un aviso abierto también se va. Con «reducir movimiento» no se anima nada. Con las dos columnas abiertas el plan pasa a una sola columna por cuatrimestre: lo decide el ancho del plan, no el de la pantalla.
- **Las materias tienen cuerpo.** Cada fila es una ficha apoyada sobre el papel: un degradé apenas más oscuro hacia abajo y una sombra corta que crece y la levanta un pixel al pasar por encima. Es el mismo lenguaje del hero, en chico.
- **El mapa de la carrera en lugar de un gráfico genérico.** Debajo de la respuesta, un casillero por materia, agrupados por año y con una fila por cuatrimestre. Una dona decía "37 %" y nada más; el mapa dice lo mismo y además *dónde* está ese avance, qué se está cursando y qué ya se podría cursar (lo amarillo). Es el plan entero en 60 px de alto.
- **Onboarding guiado que termina en acción.** Tour de coach marks en la primera visita, repetible a demanda desde Opciones; nunca vuelve a interrumpir solo. El paso de cierre no explica: invita a marcar la primera materia y abre ahí mismo el selector de estado — el tutorial desemboca en la acción que arranca el uso (activación), no en una despedida. Recorre las materias, las correlativas, el árbol, las notas, **Amigos y grupos** y Opciones; el paso de Amigos y grupos existe solo cuando la app tiene cuentas habilitadas, y si no, tampoco se cuenta en el «1 / N».
- **Dos tutoriales cortos, no uno largo.** La administración reusa el mismo recorrido de coach marks del estudiante, pero partido en dos —la lista (3 pasos) y el editor (4)— cada uno con su marca de visto y en el momento en que hace falta. El del editor explica **solo lo que la franja de pasos no dice**: que se escribe inline, que las correlativas se marcan sobre el árbol y dónde se revisa antes de publicar. Un tutorial en contexto es lo que permite que el manual sea corto.
- **Amigos y grupos: las personas tienen cara.** El panel se parte en tres pestañas (Amigos, Grupos, Inscripción) en lugar de una lista larga. Cada amigo es una tarjeta con la foto grande; cada grupo, las caras de su gente una encima de la otra; y en cada materia compartida, la carita de quién la puede cursar. El amarillo marca solo lo que se puede cursar juntos («N en común»), y el pack propio es una entrada con el número grande. Debajo van tus materias del año en violeta —el color de «cursando», porque eso son— y, en la tarjeta de cada amigo, «Con vos en N materias». Elegirlas es una lista de casilleros (la misma forma de la materia en todo el sistema), tildados en tinta; la opción de marcarlas cursando va en violeta. Sin amigos o sin grupos no hay un texto gris: hay una invitación con los dos caminos (invitar, o «tengo un código»); sin amigos, la de Grupos lleva a agregarlos, porque los grupos se arman entre amigos.
- **Lo que ya existe aparece donde escribís.** La lista del campo del pack se abre pegada al campo apenas lo tocás —los números de ese año que ya cargó tu carrera, los de tus amigos con su nombre— y se filtra mientras escribís; elegir uno lo escribe. Hasta diciembre de 2026 eran botoncitos en una sección aparte, al fondo del panel.
  Lo mismo con las optativas: el campo del nombre abre la lista de optativas de tu carrera (la de UADE, en orden alfabético, con el código y la correlativa que pide), con buscador porque son muchas (hasta 78 en Informática). Antes había que escribir el nombre de memoria. La lista se baja aparte, recién al abrir una optativa, para no engordar la carga inicial.
- **Se pregunta lo que ya sabés.** «¿En qué materias te inscribiste?» pregunta solo por el cuatrimestre que corre —el título lo dice en un chip, «1° cuatrimestre»— porque en diciembre nadie sabe todavía en cuáles del 2° va a quedar. En julio se vuelve a preguntar por el 2°: una franja en el inicio, del mismo estilo que el aviso de sincronización (no bloquea, se cierra con ✕), y la misma invitación dentro de Inscripción. **Elegir** lleva directo al editor del 2°, sin pasar por las pestañas.
- **El movimiento dice hacia dónde vas.** En Amigos y grupos, la pestaña elegida se desliza hasta la nueva y el contenido entra desde ese lado; entrar a un amigo, un grupo o un formulario viene desde la derecha, y volver, desde la izquierda. Las tarjetas llegan una detrás de otra y se hunden un poco al tocarlas. Todo dura menos de un tercio de segundo y anima solo `transform` y `opacity`, para que no se trabe en un celular lento.
- **Lo vivo lleva una franja.** En la lista del plan, las materias que estás cursando o con el final pendiente llevan, además de su fondo suave, una franja de su color a la izquierda; en un grupo, lo mismo marca las que podés cursar vos (con el resaltador). Lo aprobado y lo pendiente quedan en blanco.
- **Dos radios para todo.** Las tarjetas grandes (el hero, la entrada del árbol, la portada de un grupo) usan `--r-lg`; las filas y las tarjetas chicas, `--r-md`. Las sombras son dos: `--sombra-1` para apoyar y `--sombra-2` para lo que tiene que pesar.
- **El aviso de sincronizar dice qué pasa.** Antes de la primera sincronización, una sola columna: un ícono, «Guardá tu avance en tu cuenta», qué se guarda y para qué en una frase (lo mismo que dice la Privacidad), el sí grande, el no callado («No, salir de la cuenta») y los Términos y la Privacidad en la letra chica, junto a lo que se acepta. Hasta diciembre de 2026 era un título y dos links sueltos.
- **Lo destructivo, separado y confirmado.** Reiniciar el progreso está aparte en el menú y pide confirmación; el rojo aparece en el botón de *esa* confirmación, no en el ítem del menú — el rojo queda para cuando algo está por perderse o salió mal.
- **Resumen pensado para papel.** La vista de impresión no es la pantalla "como salga": es un documento propio, diseñado con `@media print`, con identidad, métricas y materias por estado.

## 5.7 Responsive y accesibilidad

- Diseño mobile-first: el uso típico es en el teléfono, entre clases. En pantallas angostas el encabezado se compacta (los botones conservan solo el ícono) para priorizar el nombre y la carrera.
- Contenedor de lectura acotado (`max-width: 980px`) para líneas cómodas en escritorio.
- Menús con roles ARIA (`role="menuitem"`), cierre con `Escape` en superficies modales (árbol) y foco visible con un anillo de tinta, uno solo para toda la aplicación.
- Con **reducir movimiento** activado en el sistema (`prefers-reduced-motion`), no se anima nada: los paneles, el tour y Amigos y grupos aparecen sin moverse.
- Las ternas de color de estado incluyen una variante de texto oscurecida (`-tx`) para asegurar contraste sobre los fondos suaves.

## 5.8 Extensión de la identidad

La identidad no termina en la pantalla principal. Siguen el mismo sistema, y salen de los mismos valores: el **ícono** de la app, el favicon y la **imagen de compartir** (`scripts/gen-icons.mjs`, que repite la paleta de `global.css` y hay que volver a correr si cambia), las páginas de **Privacidad** y **Términos**, y el **resumen en PDF**.

Queda **pendiente fuera del repositorio**: el formulario de feedback (Tally) se había personalizado con la paleta anterior y hay que pasarlo a `--paper`, `--ink` y `--tinta` desde su panel.
