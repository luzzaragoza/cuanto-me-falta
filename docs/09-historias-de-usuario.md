# Anexo C · Historias de usuario y criterios de aceptación

## C.1 Formato y convenciones

Las historias siguen el formato **"Como / quiero / para"** y cada una define sus **criterios de aceptación** en estilo *Gherkin* en español (**Dado / cuando / entonces**), de modo que puedan verificarse de forma objetiva. Se buscó que cumplan INVEST: independientes, negociables, valiosas, estimables, pequeñas y testeables.

Estas historias son la **vista ágil del mismo alcance** definido en los requerimientos funcionales (§2.3): no agregan ni quitan funcionalidad, la expresan desde el valor para el estudiante. Cada historia referencia sus RF, CU y RN; la correspondencia completa —incluida su verificación por tests— está en la **matriz de trazabilidad (Anexo D)**.

## C.2 Épicas

| Épica | Objetivo | Historias |
|---|---|---|
| E1 · Empezar a usar la app | Entrar y quedar operativo en segundos, sin registro | HU-01, HU-02 |
| E2 · Registrar mi avance | Reflejar la situación real de cada materia y ver las métricas | HU-03 a HU-08 |
| E3 · Entender las correlatividades | Consultar el grafo de la carrera en dos niveles de detalle | HU-09, HU-10 |
| E4 · Mis datos, míos | Respaldar, restaurar, exportar y borrar el progreso propio | HU-11 a HU-14 |
| E5 · Una app cómoda | Perfil, ayuda e instalación como app | HU-15 a HU-17 |
| E6 · Mi avance en todos lados | Cuenta opcional y sincronización entre dispositivos | HU-18, HU-19 |
| E7 · Planes que se mantienen | Que el plan se corrija sin que el estudiante pierda nada | HU-20 |
| E8 · Cargar y mantener un plan | Que una universidad mantenga sus propios planes, sin código ni deploy | HU-21 a HU-25 |
| E9 · Cursar con amigos | Saber qué materias se pueden cursar juntas, sin mostrar el avance propio | HU-26 a HU-30 |

Las épicas **E7 y E8** tienen otro protagonista: no el estudiante, sino quien mantiene los datos académicos (§2.2). Se incorporaron cuando la carga de planes dejó de ser código y pasó a ser una pantalla.

## C.3 Épica E1 · Empezar a usar la app

### HU-01 · Ingresar por primera vez

> **Como** estudiante nuevo, **quiero** indicar mi nombre y mi carrera la primera vez que entro, **para** empezar a usar la aplicación de inmediato y sin registrarme.

**Prioridad:** Alta · **Refs:** RF-01, RF-03, RF-16 · CU-01

**Criterios de aceptación**

1. **Dado** que no existe progreso guardado en el dispositivo, **cuando** abro la aplicación, **entonces** veo la pantalla de bienvenida que pide mi nombre y ofrece las carreras disponibles.
2. **Dado** que completo la bienvenida, **cuando** ingreso, **entonces** veo el plan completo organizado por año y cuatrimestre, con todas las materias en «Pendiente» y sin haber creado ninguna cuenta.
3. **Dado** que no cambio la carrera propuesta, **cuando** confirmo, **entonces** se usa el plan por defecto (Ingeniería en Informática).
4. **Dado** que es mi primera visita, **cuando** entro, **entonces** el tutorial se ejecuta una única vez y no vuelve a aparecer por sí solo en visitas posteriores.
5. **Dado** que ya usé la aplicación con mi cuenta en otro dispositivo, **cuando** abro la bienvenida y toco «Entrar con Google» (lo primero que ofrece), **entonces** entro directo con mi carrera y mis materias, sin volver a elegir la carrera.

### HU-02 · Cambiar de carrera

> **Como** estudiante, **quiero** cambiar de carrera cuando lo necesite, **para** llevar el seguimiento de otro plan sin perder lo que ya cargué.

**Prioridad:** Alta · **Refs:** RF-02 · CU-02 · RN-11

**Criterios de aceptación**

1. **Dado** que estoy usando un plan, **cuando** elijo otra carrera en el selector, **entonces** la aplicación pasa a ese plan con su propio progreso.
2. **Dado** que el plan destino ya tenía progreso guardado, **cuando** cambio, **entonces** ese progreso se muestra intacto: nada se pisa ni se mezcla.
3. **Dado** que el plan destino todavía no tenía perfil, **cuando** cambio, **entonces** mi nombre y mi foto se copian para no tener que cargarlos de nuevo.
4. **Dado** que vuelvo al plan anterior, **cuando** lo selecciono, **entonces** encuentro mi progreso exactamente como estaba.

## C.4 Épica E2 · Registrar mi avance

### HU-03 · Marcar el estado de mis materias

> **Como** estudiante, **quiero** marcar cada materia como pendiente, cursando, pendiente de final o aprobada, **para** que la aplicación refleje mi situación académica real.

**Prioridad:** Alta · **Refs:** RF-04 · CU-03 · RN-01

**Criterios de aceptación**

1. **Dado** el selector de estado de una materia, **cuando** lo abro, **entonces** veo las cuatro opciones, cada una con el glifo y el color con que se ve en el resto de la aplicación.
2. **Dado** que elijo un estado, **cuando** confirmo, **entonces** el cambio se guarda de inmediato en mi dispositivo: cerrar la pestaña no lo pierde.
3. **Dado** un cambio de estado, **cuando** se aplica, **entonces** el porcentaje de avance, los conteos por estado, el avance por año y los hitos de título se actualizan sin recargar la página.
4. **Dado** que cierro el selector sin elegir, **cuando** vuelvo al plan, **entonces** nada cambió.

### HU-04 · Recibir un aviso si no cumplo correlativas

> **Como** estudiante, **quiero** que la aplicación me avise cuando marco una materia sin cumplir sus correlativas, **para** detectar errores de carga o de planificación sin que me bloquee.

**Prioridad:** Alta · **Refs:** RF-05 · CU-03 · RN-02, RN-03, RN-04, RN-05

**Criterios de aceptación**

1. **Dado** una materia común cuyas previas no están al menos en curso, **cuando** la marco como «Cursando» o «Pendiente de final», **entonces** veo un aviso con el detalle exacto de lo que falta (por ejemplo, «Para cursar Programación II te falta: Programación I»).
2. **Dado** una materia cuyas previas no están aprobadas, **cuando** la marco como «Aprobada», **entonces** el aviso aplica la regla de aprobación (previas aprobadas) y lo indica con ese verbo.
3. **Dado** el aviso en pantalla, **cuando** toco «Ver en el árbol», **entonces** se abre el árbol con foco en esa materia.
4. **Dado** el aviso, **cuando** se muestra, **entonces** mi cambio de estado **se mantiene**: la aplicación informa pero no bloquea.
5. **Dado** que la materia es optativa o especial, **cuando** cambio su estado, **entonces** no se muestra ningún aviso.

### HU-05 · Saber qué puedo cursar

> **Como** estudiante, **quiero** ver qué materias tengo disponibles para cursar, **para** planificar el próximo cuatrimestre en segundos.

**Prioridad:** Alta · **Refs:** RF-06 · RN-06

**Criterios de aceptación**

1. **Dado** una materia pendiente cuyas previas están todas al menos en curso, **cuando** miro el plan, **entonces** aparece señalada como disponible.
2. **Dado** una materia sin correlativas, **cuando** empiezo la carrera, **entonces** figura como disponible desde el inicio.
3. **Dado** una materia especial o personalizada, **cuando** consulto las disponibles, **entonces** no se incluye, porque su habilitación no depende de correlativas.
4. **Dado** que cambio el estado de una previa, **cuando** se guarda, **entonces** la disponibilidad se recalcula al instante.

### HU-06 · Ver cuánto me falta

> **Como** estudiante, **quiero** un tablero con mi porcentaje de avance y los hitos de título, **para** responder «¿cuánto me falta?» de un solo vistazo.

**Prioridad:** Alta · **Refs:** RF-11 · RN-07, RN-09

**Criterios de aceptación**

1. **Dado** mi progreso cargado, **cuando** abro la aplicación, **entonces** veo el porcentaje de avance y los conteos por estado actualizados.
2. **Dado** los títulos del plan, **cuando** miro los hitos, **entonces** cada uno indica cuántas materias me faltan aprobar hasta su corte (año o, si el hito cae a mitad de año, cuatrimestre; por ejemplo, Analista: hasta 3.º).
3. **Dado** que apruebo una materia, **cuando** se guarda el cambio, **entonces** el porcentaje y los hitos lo reflejan de inmediato.
4. **Dado** el avance por año, **cuando** lo consulto, **entonces** veo cuántas materias de cada año están aprobadas.

### HU-07 · Registrar mis notas y conocer mi promedio

> **Como** estudiante, **quiero** cargar la nota de mis finales, **para** conocer mi promedio sin llevar planillas aparte.

**Prioridad:** Media · **Refs:** RF-07, RF-08 · CU-04 · RN-07, RN-08

**Criterios de aceptación**

1. **Dado** el panel de Notas, **cuando** lo abro, **entonces** veo únicamente mis materias aprobadas, agrupadas por año.
2. **Dado** un campo de nota, **cuando** ingreso un valor, **entonces** se guarda como número entero entre 1 y 10, y los valores fuera de rango se ajustan al límite más cercano.
3. **Dado** que hay al menos una nota cargada, **cuando** miro el promedio, **entonces** está calculado solo con las materias aprobadas que tienen nota, y se actualiza al instante.
4. **Dado** que estoy en la compu, **cuando** abro la app, **entonces** Notas es un botón abajo a la izquierda con mi promedio, la abro al costado del plan, la vuelvo a achicar y la app recuerda cómo la dejé; en el teléfono es la mitad izquierda de la barra de abajo y abre el panel desde ese lado.
4. **Dado** que vacío un campo de nota, **cuando** confirmo, **entonces** esa nota se elimina y el promedio se recalcula sin ella.
5. **Dado** que no cargué ninguna nota, **cuando** abro el panel, **entonces** no se muestra un valor de promedio y la aplicación no falla.

### HU-08 · Ponerles nombre a mis optativas

> **Como** estudiante, **quiero** renombrar las materias optativas con la materia que realmente elegí, **para** que mi plan refleje mi cursada verdadera.

**Prioridad:** Media · **Refs:** RF-12 · CU-07 · RN-10

**Criterios de aceptación**

1. **Dado** una materia optativa, **cuando** toco el campo del nombre, **entonces** veo la lista de optativas de mi carrera en orden alfabético, la puedo filtrar escribiendo (sin importar tildes) y al elegir una queda ese nombre.
1b. **Dado** que mi optativa no está en la lista, **cuando** escribo el nombre, **entonces** acepta hasta 80 caracteres y queda guardado.
1c. **Dado** que ya elegí una optativa en otro slot, **cuando** abro la lista, **entonces** esa no aparece de nuevo.
2. **Dado** un nombre personalizado, **cuando** navego la aplicación, **entonces** ese nombre aparece en el listado, los avisos, el árbol y el resumen.
3. **Dado** que dejo el campo vacío, **cuando** confirmo, **entonces** se restaura el nombre genérico del plan.

## C.5 Épica E3 · Entender las correlatividades

### HU-09 · Consultar las correlativas de una materia

> **Como** estudiante, **quiero** ver qué necesita y qué habilita cada materia, **para** entender su lugar en la carrera sin leer el plan completo.

**Prioridad:** Alta · **Refs:** RF-09 · CU-05

**Criterios de aceptación**

1. **Dado** una materia, **cuando** abro su panel de correlativas, **entonces** veo dos grupos con código de color: «Necesitás» (naranja) y «Habilita» (verde), con sus materias directas.
2. **Dado** un panel abierto, **cuando** abro el de otra materia, **entonces** ambos permanecen abiertos en simultáneo para poder comparar.
3. **Dado** una materia sin correlativas, **cuando** abro su panel, **entonces** se indica que no requiere ni habilita otras materias.

### HU-10 · Explorar el árbol de correlativas

> **Como** estudiante, **quiero** un mapa interactivo de toda la carrera, **para** ver de una vez la cadena completa que arrastra cada materia.

**Prioridad:** Alta · **Refs:** RF-10 · CU-06

**Criterios de aceptación**

1. **Dado** el árbol, **cuando** lo abro desde el tablero, **entonces** veo todas las materias en una columna por cuatrimestre, agrupadas por año, y las correlativas como curvas hacia la derecha.
2. **Dado** una materia, **cuando** paso por ella o la toco, **entonces** se resalta en el lugar su cadena completa: todo lo que necesita antes («necesitás», naranja) y todo lo que habilita después (verde), y el resto se apaga.
3. **Dado** el aviso de correlativas (HU-04), **cuando** toco su botón, **entonces** el árbol se abre ya enfocado en esa materia.
4. **Dado** el árbol abierto, **cuando** presiono `Escape` o el botón de cierre, **entonces** vuelvo al plan.
5. **Dado** una cadena fijada, **cuando** hago clic en el fondo, **entonces** se suelta y vuelvo a ver el plan entero sin resaltar.

## C.6 Épica E4 · Mis datos, míos

### HU-11 · Exportar un backup

> **Como** estudiante, **quiero** descargar un respaldo de todo mi progreso, **para** no depender del navegador donde lo cargué.

**Prioridad:** Alta · **Refs:** RF-14 · CU-09

**Criterios de aceptación**

1. **Dado** el menú Opciones, **cuando** elijo «Exportar backup (.json)», **entonces** se descarga un archivo JSON con todo el progreso del plan activo: estados, notas, nombres de optativas y perfil.
2. **Dado** el archivo exportado, **cuando** lo abro, **entonces** es legible y su nombre deriva de mi perfil (por ejemplo, `plan-uade-luz.json`).

### HU-12 · Restaurar desde un backup

> **Como** estudiante, **quiero** importar un respaldo previo, **para** recuperar mi progreso o llevarlo a otro dispositivo.

**Prioridad:** Alta · **Refs:** RF-14 · CU-10

**Criterios de aceptación**

1. **Dado** un backup válido, **cuando** lo importo desde Opciones, **entonces** el progreso del plan activo se reemplaza por el del archivo y toda la interfaz se actualiza.
2. **Dado** un archivo inválido, **cuando** intento importarlo, **entonces** veo un mensaje de error («No pude leer el archivo…») y mi progreso actual queda intacto.

### HU-13 · Exportar mi resumen en PDF

> **Como** estudiante, **quiero** generar una hoja prolija con mi avance, **para** guardarla o compartirla fuera de la aplicación.

**Prioridad:** Media · **Refs:** RF-15 · CU-11

**Criterios de aceptación**

1. **Dado** el menú Opciones, **cuando** elijo «Exportar resumen (PDF)», **entonces** se abre el diálogo de impresión sobre una vista preparada para papel, con mi identidad, la carrera, las métricas de avance y las materias agrupadas por estado.
2. **Dado** que cambié de carrera, **cuando** exporto el resumen, **entonces** corresponde al plan activo y no a uno fijo.

### HU-14 · Empezar de cero

> **Como** estudiante, **quiero** poder borrar todo mi progreso, **para** reiniciar el seguimiento cuando lo decida.

**Prioridad:** Media · **Refs:** RF-17 · CU-13

**Criterios de aceptación**

1. **Dado** el menú Opciones, **cuando** elijo «Reiniciar todo», **entonces** se me pide una confirmación explícita antes de borrar nada.
2. **Dado** que confirmo, **cuando** se ejecuta, **entonces** se borran los estados y las notas del plan activo —mi perfil se conserva— y la aplicación vuelve a su estado inicial.
3. **Dado** que cancelo, **cuando** se cierra la confirmación, **entonces** no se borra nada.

## C.7 Épica E5 · Una app cómoda

### HU-15 · Tener mi perfil

> **Como** estudiante, **quiero** poner mi nombre y una foto, **para** que la aplicación se sienta mía sin exponer mis datos.

**Prioridad:** Baja · **Refs:** RF-13 · CU-08

**Criterios de aceptación**

1. **Dado** el avatar del encabezado, **cuando** lo toco, **entonces** puedo cambiar mi nombre y cargar una foto, que se procesa y guarda solo en mi dispositivo.
2. **Dado** que no cargué foto, **cuando** se muestra el avatar, **entonces** aparecen las iniciales de mi nombre (hasta dos).

### HU-16 · Repetir el tutorial

> **Como** estudiante, **quiero** volver a ver el recorrido guiado cuando lo necesite, **para** repasar dónde está cada función sin que me interrumpa solo.

**Prioridad:** Media · **Refs:** RF-16 · CU-12

**Criterios de aceptación**

1. **Dado** el menú Opciones, **cuando** elijo «Ver el tutorial», **entonces** el recorrido guiado vuelve a ejecutarse sobre la pantalla principal.
2. **Dado** que lo termino o lo cierro, **cuando** sigo usando la aplicación, **entonces** no vuelve a aparecer por sí solo.

### HU-17 · Instalarla y usarla sin conexión

> **Como** estudiante, **quiero** instalar la aplicación en mi teléfono y usarla sin señal, **para** consultar mi avance en cualquier momento, también en la facultad.

**Prioridad:** Media · **Refs:** RF-18, RNF-03 · CU-14

**Criterios de aceptación**

1. **Dado** un navegador compatible, **cuando** uso «Agregar a pantalla de inicio», **entonces** la aplicación queda instalada con su ícono y se abre a pantalla completa, como una app nativa.
2. **Dado** que ya la cargué al menos una vez, **cuando** pierdo la conexión, **entonces** puedo seguir consultando y marcando mi progreso.

## C.8 Épica E6 · Mi avance en todos lados

### HU-18 · Entrar con mi cuenta y sincronizar

> **Como** estudiante que usa la app en el celular y en la compu, **quiero** entrar con mi cuenta de Google, **para** que mi avance me siga a todos mis dispositivos sin cargarlo dos veces.

**Prioridad:** Alta · **Refs:** RF-19, RF-20 · CU-15 · RN-12

**Criterios de aceptación**

1. **Dado** que toco «Entrar con Google» (en la bienvenida, en mi perfil o en el aviso), **cuando** autorizo, **entonces** vuelvo a la aplicación con la sesión iniciada, y mi nombre y foto pueden tomarse de mi cuenta.
2. **Dado** que es la primera vez que sincronizo con esa cuenta, **cuando** vuelvo logueada, **entonces** debo **aceptar de forma explícita** los Términos y la Política de Privacidad antes de que se suba nada; si no acepto, la sesión se cierra y todo sigue local.
3. **Dado** que mi cuenta ya tiene avance y este dispositivo está vacío, **cuando** entro, **entonces** mi avance aparece solo.
4. **Dado** que tengo la sesión iniciada, **cuando** cambio un estado o una nota, **entonces** el cambio se sube automáticamente (todas mis carreras) y veo el estado de la sincronización en mi perfil.
5. **Dado** que no tengo conexión, **cuando** uso la app, **entonces** todo sigue funcionando local y se reintenta con el próximo cambio.
6. **Dado** que no quiero cuenta, **cuando** uso la aplicación, **entonces** funciona completa y mis datos no salen del dispositivo.

### HU-19 · Decidir yo ante un conflicto

> **Como** estudiante que cargó avance en dos lados, **quiero** que la app me pregunte cuál conservar, **para** no perder mi progreso por una sincronización automática.

**Prioridad:** Alta · **Refs:** RF-20 · CU-15 · RN-12

**Criterios de aceptación**

1. **Dado** que mi cuenta y este dispositivo tienen progreso distinto, **cuando** inicio sesión, **entonces** veo las dos opciones con la cantidad de materias con carga de cada lado.
2. **Dado** el conflicto en pantalla, **cuando** todavía no elegí, **entonces** no se sube ni se baja nada.
3. **Dado** que elijo una opción, **cuando** confirmo, **entonces** ese avance queda tanto en la cuenta como en el dispositivo, y el otro se reemplaza.

## C.9 Épica E7 · Planes que se mantienen

### HU-20 · Enterarme cuando corrigen mi plan

> **Como** estudiante con la app abierta, **quiero** que me avisen si corrigieron el plan de mi carrera, **para** estar mirando información al día sin que nada me cambie por sorpresa mientras la estoy usando.

**Prioridad:** Alta · **Refs:** RF-22 · CU-25 · RN-18

**Criterios de aceptación**

1. **Dado** que se publicó una versión nueva del plan de **mi** carrera, **cuando** la aplicación lo detecta en segundo plano, **entonces** me avisa y me deja actualizar **cuando yo quiera**.
2. **Dado** que estoy en medio de algo, **cuando** aparece el aviso, **entonces** el plan **no** cambia hasta que yo lo acepto.
3. **Dado** que lo que cambió es el plan de **otra** carrera, **cuando** la aplicación lo detecta, **entonces** no me interrumpe.
4. **Dado** que actualizo, **cuando** vuelve a dibujarse el plan, **entonces** **mi avance sigue intacto**: lo que tenía marcado se conserva materia por materia.
5. **Dado** que no tengo conexión, **cuando** abro la aplicación, **entonces** sigo viendo la última versión que bajé, completa.

## C.10 Épica E8 · Cargar y mantener un plan

> El actor de estas historias es la persona que mantiene los datos académicos de una universidad —una coordinadora de carrera, por ejemplo—, no el estudiante. HU-25 es exclusiva del superadministrador.

### HU-21 · Entrar a administrar mis planes

> **Como** responsable académica de mi universidad, **quiero** entrar a una pantalla que me muestre solo mis planes y en qué estado están, **para** saber de un vistazo qué falta publicar.

**Prioridad:** Alta · **Refs:** RF-23, RF-24, RF-32 · CU-17 · RN-16

**Criterios de aceptación**

1. **Dado** que tengo permiso en mi universidad, **cuando** entro a la administración, **entonces** veo **solo** los planes que administro, agrupados por universidad.
2. **Dado** un plan de la lista, **cuando** lo miro, **entonces** veo su **identificador**, **qué versión están viendo los alumnos** y si tiene **cambios sin publicar**.
3. **Dado** que mi universidad tiene un cupo, **cuando** miro la lista, **entonces** dice cuántos planes tengo, cuántos permite y cuántos puedo crear todavía.
4. **Dado** que tengo el rol pero **ninguna** habilitación, **cuando** entro, **entonces** la aplicación me dice que no administro ninguna universidad, en vez de mostrarme una pantalla vacía.
5. **Dado** que es mi primera vez, **cuando** entro, **entonces** un recorrido corto me explica la pantalla, y no vuelve a aparecer solo.

### HU-22 · Cargar una carrera sin escribir código

> **Como** responsable académica, **quiero** cargar las materias de una carrera pegando la lista del PDF de la facultad y corregirlas escribiendo directamente sobre la grilla, **para** tener el plan completo en un par de horas y sin depender de un programador.

**Prioridad:** Alta · **Refs:** RF-25, RF-26, RF-28 · CU-18, CU-19, CU-21 · RN-17, RN-19, RN-23

**Criterios de aceptación**

1. **Dado** la lista de materias copiada del PDF, **cuando** la pego al crear el plan, **entonces** veo en el momento cada materia en su año y cuatrimestre, cuántas son, y aparte lo que la aplicación descartó; y si pego las correlativas, veo cuáles se van a cargar y cuáles no —las que no coinciden con ninguna materia y las imposibles—.
2. **Dado** un plan nuevo, **cuando** escribo sobre una fila, **entonces** cargo código, nombre, año y cuatrimestre sin abrir ningún formulario, y con `Tab` paso a la siguiente.
3. **Dado** que mi universidad no numera sus materias, **cuando** dejo el código vacío, **entonces** la aplicación le asigna uno y me deja seguir.
4. **Dado** que prefiero escribir todas las materias y **después** acomodarlas, **cuando** mando una a un año que todavía no existe, **entonces** puedo hacerlo, y el hueco aparece como **aviso** al revisar, no como error.
5. **Dado** que muevo o borro una materia, **cuando** confirmo, **entonces** la aplicación me dice **antes** qué correlativas rompe y qué materias la tenían como previa, nombrándolas por nombre y código.
6. **Dado** que estoy cargando hace una hora, **cuando** se me cierra la pestaña, **entonces** no pierdo nada: el borrador se guarda solo.
7. **Dado** que la universidad llegó a su cupo de planes, **cuando** intento crear otro, **entonces** no puedo, y la pantalla dice por qué.
8. **Dado** que elegí conectar las correlativas después, **cuando** se crea el plan, **entonces** el editor abre en la pestaña de correlativas mostrando las materias que todavía no tienen previas.
9. **Dado** que cargo una carrera, **cuando** completo el primer paso, **entonces** tengo que elegir su facultad (o escribir una nueva) y no puedo seguir sin ella; después la puedo cambiar desde el editor y los alumnos la ven agrupada ahí sin que haya que publicar.

### HU-23 · Marcar las correlativas sin equivocarme

> **Como** responsable académica, **quiero** marcar las correlativas tocando el árbol, **para** ver la carrera como la va a ver el alumno y no poder cargar una dependencia imposible.

**Prioridad:** Alta · **Refs:** RF-27 · CU-20 · RN-05, RN-19

**Criterios de aceptación**

1. **Dado** que elegí una materia y una dirección (*necesita* / *habilita*), **cuando** miro el árbol, **entonces** las materias que puedo conectar se **iluminan** y el resto se **apaga**.
2. **Dado** que toco una materia iluminada, **cuando** la toco, **entonces** la correlativa queda conectada o desconectada y se guarda sola, sin sacarme de donde estoy.
3. **Dado** que una materia está apagada, **cuando** quiero saber por qué, **entonces** la aplicación me lo dice: está en el mismo cuatrimestre, está después, o es optativa.
4. **Dado** que quiero saber qué me falta, **cuando** miro el resumen, **entonces** veo cuántas previas tiene cada materia y puedo filtrar las que todavía no cargué.
5. **Dado** cualquier conjunto de correlativas cargado desde esta pantalla, **cuando** se valida el plan, **entonces** **no puede haber un ciclo**: solo se ofrecen materias de cuatrimestres anteriores.

### HU-24 · Ver qué va a cambiar antes de publicar

> **Como** responsable académica, **quiero** ver exactamente qué van a ver distinto los alumnos antes de publicar, **para** no romperle la carrera a nadie con una corrección apurada.

**Prioridad:** Alta · **Refs:** RF-29, RF-30 · CU-22, CU-23 · RN-18, RN-19, RN-20

**Criterios de aceptación**

1. **Dado** que tengo cambios en el borrador, **cuando** abro «Revisar y publicar», **entonces** veo la lista de **qué va a cambiar**, redactada en castellano y comparada contra lo que hoy ven los alumnos.
2. **Dado** un cambio de la lista, **cuando** me arrepiento, **entonces** puedo deshacerlo **solo a él**, o descartarlos todos y volver a lo publicado.
3. **Dado** que el plan tiene **errores** de validación, **cuando** intento publicar, **entonces** no puedo, y la lista me dice cuáles son y en qué materias.
4. **Dado** que el plan tiene **avisos** (un año salteado, un plan sin títulos), **cuando** publico, **entonces** puedo hacerlo igual: el aviso informa, no bloquea.
5. **Dado** que publico, **cuando** confirmo, **entonces** queda una **versión numerada** con mis observaciones y vuelvo a la lista, donde veo que quedó.
6. **Dado** que publiqué algo mal, **cuando** vuelvo a una versión anterior desde el historial, **entonces** los alumnos vuelven a verla de inmediato y **mi borrador queda donde estaba**.
7. **Dado** que no toqué nada, **cuando** miro la lista de planes, **entonces** **no** dice que tengo cambios sin publicar.

### HU-25 · Dar acceso a otra persona

> **Como** superadministradora, **quiero** dar de alta una institución, habilitar a alguien en ella y fijarle un cupo de planes, **para** que la facultad mantenga sus carreras sola sin que yo tenga que tocar nada.

**Prioridad:** Alta · **Refs:** RF-31 · CU-24 · RN-16, RN-17

**Criterios de aceptación**

1. **Dado** que alguien ya tiene cuenta en la aplicación, **cuando** la habilito en una universidad, **entonces** puede entrar a administrar **esa** universidad y ninguna otra.
2. **Dado** que habilito a alguien, **cuando** entra, **entonces** puede **todo** sobre los planes de esa universidad —crear, editar, publicar y eliminar—: no existe habilitar a medias.
3. **Dado** que revoco un acceso, **cuando** la persona intenta editar, **entonces** ya no puede, **sin esperar a que cierre sesión**.
4. **Dado** que fijo el cupo de una universidad, **cuando** sus administradores crean planes, **entonces** el límite es el mismo para todos, sin importar quién lo cree.
5. **Dado** que soy administradora de universidad y no superadministradora, **cuando** entro, **entonces** **no veo** esta pantalla ni ninguna forma de repartir permisos.
6. **Dado** cualquier rol, incluido el mío, **cuando** busco el avance de un estudiante, **entonces** **no existe** ninguna consulta que me lo muestre.
7. **Dado** una institución nueva, **cuando** la doy de alta con su nombre y su sigla, **entonces** aparece con un cupo de 3; y si la sigla ya está en uso, no me deja crearla.
8. **Dado** una institución con lugar en su cupo, **cuando** toco «+ Cargar un plan», **entonces** empiezo el alta de un plan con esa institución ya elegida.

## C.11 Épica E9 · Cursar con amigos

### HU-26 · Ver qué podemos cursar juntas

> **Como** estudiante que se anota con sus amigas, **quiero** ver qué materias tenemos disponibles en común, **para** elegir juntas qué cursar sin mostrarle a nadie mis notas ni mi avance.

**Prioridad:** Media · **Refs:** RF-33 · CU-26 · RN-06, RN-21, RN-22

**Criterios de aceptación**

1. **Dado** que tengo amigos, **cuando** creo un grupo, **entonces** elijo a cuáles invito, y desde el grupo puedo invitar a otros amigos más tarde.
2. **Dado** que un amigo me invitó a un grupo, **cuando** abro la pestaña Grupos, **entonces** veo el grupo, quién me invitó y cuántas son, y entro solo si toco **Aceptar**; hasta entonces el grupo no ve nada mío.
3. **Dado** que estoy en un grupo, **cuando** lo abro, **entonces** veo las materias que tienen disponibles dos o más personas: primero las de todo el grupo, después las que puedo yo con alguien más (con quiénes), y al final las del resto.
4. **Dado** una materia en común, **cuando** la miro, **entonces** dice de qué año y cuatrimestre es en **mi** plan, aunque en la carrera de otra persona caiga en otro lado.
5. **Dado** una materia en común que está en mi plan, **cuando** toco el árbol, **entonces** se abre enfocado en ella, y al volver sigo en el grupo.
6. **Dado** que marco una materia como aprobada, **cuando** las demás abren el grupo, **entonces** mi lista ya está actualizada, sin que yo haga nada.
7. **Dado** que estoy en un grupo, **cuando** alguien del grupo mira lo que comparto, **entonces** ve mi nombre, mi carrera y mi lista de disponibles, y **nada más**: ni notas, ni estados, ni el resto de mi avance.
8. **Dado** que salgo del grupo, **cuando** confirmo, **entonces** mi lista se borra de ahí.

### HU-27 · Agregar a mis amigas y ver qué pueden cursar

> **Como** estudiante, **quiero** agregar a mis amigas con un código y ver qué materias pueden cursar ellas, **para** ponernos de acuerdo en qué anotarnos, sin que la app se vuelva pública.

**Prioridad:** Media · **Refs:** RF-34 · CU-27 · RN-21, RN-25

**Criterios de aceptación**

1. **Dado** que tengo la sesión iniciada, **cuando** toco «Invitar a un amigo» y pongo mi nombre, **entonces** veo mi código personal y un link para mandar.
2. **Dado** el link de una amiga, **cuando** lo abro, **entonces** caigo en «Agregar un amigo» con el código ya puesto.
3. **Dado** que mandé una solicitud, **cuando** mi amiga abre la app, **entonces** ve mi nombre y mi mail y puede aceptarla o rechazarla; hasta que acepte, no ve mis materias.
4. **Dado** que me aceptó, **cuando** la toco, **entonces** veo su mail, su carrera y las materias que **podemos cursar juntas**, cada una en el año y cuatrimestre de **mi** plan.
5. **Dado** que alguien no es mi amiga, **cuando** usa la app, **entonces** no hay forma de encontrarme: sin mi código, no existo para ella.
6. **Dado** que quito a una amiga, **cuando** confirmo, **entonces** ninguna de las dos ve más nada de la otra.
7. **Dado** que cambio mi código, **cuando** alguien abre el link viejo, **entonces** no le encuentra a nadie; mis amigas de antes siguen.

### HU-28 · Ver en mi plan quién puede cursar cada materia conmigo

> **Como** estudiante, **quiero** ver en mi propio plan quiénes de mis amigas y mis grupos pueden cursar cada materia, **para** decidir sin tener que entrar a cada una.

**Prioridad:** Media · **Refs:** RF-35 · CU-27 · RN-22, RN-25

**Criterios de aceptación**

1. **Dado** una materia disponible que también puede cursar una amiga o alguien de mis grupos, **cuando** miro el plan, **entonces** veo un círculo con su inicial al lado de la materia.
2. **Dado** que hay más de tres personas, **cuando** miro el plan, **entonces** veo tres círculos y un «+N».
3. **Dado** los círculos, **cuando** paso el mouse (o los toco en el celu), **entonces** veo los nombres completos.
4. **Dado** alguien que es mi amiga y además está en mi grupo, **cuando** miro el plan, **entonces** aparece una sola vez.
5. **Dado** una amiga que ya está cursando una materia (y aceptó la Privacidad del 6 de diciembre), **cuando** miro esa materia en mi plan, **entonces** su círculo tiene un anillo violeta, va primero, y al tocarlo aparece bajo «La cursa», separada de quienes «Pueden inscribirse».

### HU-29 · Anotarnos al mismo pack

> **Como** estudiante, **quiero** decir a qué pack me anoto y ver a cuál se anotan mis amigas, **para** inscribirnos juntas sin preguntar una por una.

**Prioridad:** Media · **Refs:** RF-36 · CU-28 · RN-21, RN-26

**Criterios de aceptación**

1. **Dado** que se abre la inscripción, **cuando** abro «Amigos y grupos», **entonces** veo el año que viene y a qué pack se anota cada amiga.
2. **Dado** que alguien de mi carrera ya cargó su pack, **cuando** toco el campo del número, **entonces** se abre una lista con los números de ese año —que se filtra mientras escribo—, sin el nombre de quien lo cargó ni cuántas personas lo eligieron (salvo mis amigos, que dicen quién).
3. **Dado** un número de la lista, **cuando** lo elijo (con el dedo, o con las flechas y Enter), **entonces** queda escrito en el campo, listo para guardar.
4. **Dado** que guardo el mismo pack que una amiga, **cuando** miro el bloque, **entonces** dice «con vos» al lado de ella.
5. **Dado** que alguien no es mi amiga, **cuando** mira los packs, **entonces** no puede saber cuál es el mío ni en qué materias me inscribí.
6. **Dado** que elegí mi pack, **cuando** destildo las materias del pack a las que no me anoté y sumo las que agregué a mano, **entonces** mis amigas ven en cuáles me inscribí y en cuántas coincidimos.
7. **Dado** que dejo tildado «Marcar como cursando las del 1° cuatrimestre», **cuando** guardo, **entonces** esas materias quedan «cursando» en mi plan (las del 2° no, y lo aprobado no se pisa), y puedo deshacerlo.
8. **Dado** que todavía no empezó el 2° cuatrimestre, **cuando** elijo en qué materias me inscribí, **entonces** me pregunta solo por las del 1° (y las anuales).
9. **Dado** que tengo pack este año y ya es julio, **cuando** abro la app, **entonces** me pregunta en cuáles del 2° me inscribí, con un botón que me lleva directo a elegirlas; al guardar, lo del 1° queda como estaba, y si cierro el aviso no vuelve en ese dispositivo.
10. **Dado** que cargué el número de clase de una materia y una amiga cargó el mismo, **cuando** miro su tarjeta, **entonces** dice «Misma clase en» esa materia; alguien que no es mi amiga no ve mis clases.

### HU-30 · Reconocer a cada persona por su foto

> **Como** estudiante, **quiero** ver la foto de Google de mis amigas y de la gente de mis grupos, **para** saber quién es quién sin leer cada nombre.

**Prioridad:** Baja · **Refs:** RF-37 · CU-27 · RN-27

**Criterios de aceptación**

1. **Dado** una solicitud de amistad, **cuando** la miro, **entonces** veo la foto de quien me la mandó.
2. **Dado** mis amigas y mis grupos, **cuando** los miro (y en los círculos del plan), **entonces** cada persona aparece con su foto.
3. **Dado** alguien sin foto, o cuya foto no carga, **cuando** lo miro, **entonces** veo sus iniciales.
4. **Dado** alguien que se sumó a un grupo antes y no aceptó la Privacidad nueva, **cuando** lo miro en el grupo, **entonces** veo sus iniciales, no su foto.
