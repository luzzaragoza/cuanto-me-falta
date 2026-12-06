# Anexo B · Glosario

## Términos académicos

| Término | Definición |
|---|---|
| **Plan de estudios** | Conjunto ordenado de materias, correlatividades y títulos que define una carrera en una versión concreta (ej.: Plan 1621 de Ingeniería en Informática, UADE, vigente desde 2021). |
| **Facultad** | Unidad académica de una universidad que ofrece carreras (ej.: Ingeniería y Ciencias Exactas, Ciencias Económicas). Cada plan pertenece a una, y el selector de carrera agrupa por eso (tabla `facultad`). |
| **Materia** | Asignatura del plan, identificada por un código (ej. `3.4.069`), ubicada en un año y cuatrimestre. |
| **Cuatrimestre ("cuatri")** | Período lectivo de medio año académico. Cada año del plan tiene dos. |
| **Correlativa** | Materia que se exige antes de otra. "A es correlativa de B" significa que para cursar B hay que tener A (al menos cursada; para rendir el final de B, aprobada). |
| **Régimen de correlatividades** | El conjunto de todas las relaciones de correlatividad de un plan; forma un grafo dirigido acíclico. |
| **Cursada** | La instancia de cursar una materia. "Aprobar la cursada" habilita a rendir el final. |
| **Final** | Examen final de una materia. En la aplicación, el estado *pendiente de final* significa cursada aprobada, final pendiente. |
| **Promedio (sin aplazos)** | Promedio de las notas de finales aprobados. La aplicación lo calcula solo con las materias aprobadas que tienen nota cargada. |
| **Optativa** | Materia de libre elección. La oferta se publica cada año y no forma parte del plan, por eso en la aplicación son "slots" renombrables. |
| **Materia especial** | Materia que no se habilita por correlativas sino por otro requisito (año alcanzado o porcentaje de la carrera), como la Práctica Profesional o el Proyecto Final. |
| **Título intermedio** | Título que se obtiene al completar los primeros años de una carrera (ej.: *Analista en Informática* al aprobar todo hasta 3.º año). |
| **UADE** | Universidad Argentina de la Empresa. |

## Términos del producto

| Término | Definición |
|---|---|
| **Estado de una materia** | Situación del estudiante respecto de esa materia: `pendiente`, `cursando`, `pendiente de final` o `aprobada`. |
| **Disponible** | Materia pendiente que ya se puede cursar: todas sus correlativas directas están al menos en curso. |
| **Necesitás / Habilita** | Las dos direcciones del grafo desde una materia: sus prerrequisitos (naranja) y todo lo que destraba (verde). |
| **Árbol de correlativas** | El plan completo como línea de tiempo (una columna por cuatrimestre), donde cada materia resalta en el lugar toda su cadena: lo que necesita y lo que habilita. |
| **Hito** | Cada título del plan mostrado en el tablero, con la cantidad de materias que faltan para alcanzarlo. |
| **Backup** | Archivo JSON con todo el progreso local, exportable e importable por el usuario. |
| **Grupo** | Personas con cuenta que se arman **entre amigos**: quien está adentro invita a sus amigos y cada uno **acepta** (o no), para ver qué materias pueden cursar juntas. Cada una comparte solo su nombre, su carrera y su lista de disponibles. |
| **En común** | Materia que tienen disponible dos o más integrantes de un grupo: mismo código en la misma universidad. |
| **Amigo** | Otra cuenta con la que hay una amistad **aceptada** por las dos. Se ven el nombre, el mail, la carrera y la lista de disponibles; nunca las notas ni el resto del avance. |
| **Solicitud** (de amistad) | Pedido de amistad que espera respuesta. Quien la recibe ve el nombre y el mail de quien la mandó, y la acepta o la rechaza. |
| **Código personal** | Las 8 letras y números con que alguien te agrega como amigo (o el link `#amigo=…`). Sin él no hay forma de encontrarte. Se puede cambiar, y el viejo deja de andar. |
| **Pack** | En la inscripción de UADE, lo primero que se habilita: un número (por ejemplo `1478`) que agrupa las materias de un año académico, una carrera y un turno. En la app, cada uno carga a cuál se anota; sus amigos lo ven con su nombre y el resto de la carrera, solo el número. |
| **Número de clase** | En la inscripción, el número que identifica en cuál de las clases (comisiones) de una materia quedó cada uno. En la app es opcional, se carga al lado de cada materia en la que te inscribiste y solo lo ven tus amigos: si coincide con el de un amigo, dice «Misma clase». |
| **Borrador** (de un plan) | El plan tal como se está editando en la administración. Existe solo para quien lo edita: el estudiante nunca lo ve. |
| **Versión publicada** | La "foto" del plan que ven los estudiantes. Publicar guarda una versión nueva y numerada; volver atrás es apuntar a una anterior. |
| **Administrador de universidad** | Quien mantiene los planes de su universidad desde la administración. Puede crear, editar, publicar y eliminar, solo ahí adentro y hasta el cupo. |
| **Superadministrador** | Además de lo anterior en cualquier universidad, es el único que da de alta instituciones, habilita administradores y fija cupos. |
| **Alta de plan** | Los tres pasos para crear un plan nuevo —la carrera, las materias y las correlativas—, en los que la lista se puede pegar copiada del PDF de la facultad. |
| **Cupo de planes** | Cuántos planes puede tener cargados una universidad. Es de la universidad, no de la persona, y lo hace cumplir la base de datos. |

## Términos técnicos

| Término | Definición |
|---|---|
| **SPA** (*single-page application*) | Aplicación web que carga una sola página y actualiza la interfaz sin recargar. |
| **PWA** (*progressive web app*) | Aplicación web instalable en el dispositivo, con ícono propio y funcionamiento offline mediante un service worker. |
| **Local-first** | Enfoque en el que los datos del usuario viven primero (y en este caso, únicamente) en su dispositivo. |
| **`localStorage`** | Almacenamiento clave-valor persistente del navegador, ámbito por sitio. |
| **Service worker** | Script del navegador que intercepta las peticiones de red y permite servir la aplicación sin conexión. |
| **Grafo dirigido acíclico (DAG)** | Estructura de nodos y flechas sin ciclos; es la forma matemática del régimen de correlatividades. |
| **BFS** (*breadth-first search*) | Recorrido de un grafo por niveles; la aplicación lo usa para calcular a cuántos "pasos" está cada materia de otra en la cadena. |
| **Reducción transitiva** | Sacar de un grafo las flechas que ya se deducen por otro camino. El árbol la usa para no dibujar correlativas redundantes. |
| **Store observable** | Objeto que mantiene estado y notifica a sus suscriptores en cada cambio; la interfaz se re-renderiza al recibir la notificación. |
| **Inmutabilidad** | Práctica de no modificar el estado existente sino crear una copia nueva con el cambio aplicado; permite detectar cambios comparando referencias. |
| **Design tokens** | Variables con los valores de diseño (colores, tipografías) definidas una sola vez y usadas en toda la interfaz. |
| **CI/CD** | Integración y despliegue continuos: cada cambio se verifica (tests) y publica automáticamente. |
| **Gate de calidad** | Regla del pipeline por la cual una versión no se publica si falla alguna verificación. |
| **Test end-to-end (e2e)** | Prueba automatizada que ejercita la aplicación completa en un navegador real, como lo haría un usuario. |
| **RLS** (*row level security*) | Reglas de la base de datos que deciden, fila por fila, qué puede leer o escribir cada usuario. Es un **límite de permisos, no un filtro**: si se espera una fila, hay que pedirla por su clave igual. |
| **Migración** | Script que cambia la forma de la base. Las que borran algo van en dos tiempos —**expandir** y **contraer**— para no romper el código que está en producción. |
| **`security definer`** | Función de la base que corre con los permisos de quien la creó y no de quien la llama. Se usa cuando hace falta una puerta controlada: publicar un plan, habilitar a un administrador o aceptar la invitación a un grupo que todavía no se puede leer. |
| **Vista** (de base de datos) | Consulta guardada que se usa como si fuera una tabla. `plan_publicado` entrega el plan que ve el estudiante; `plan_editable` responde si un plan tiene cambios sin publicar. |
