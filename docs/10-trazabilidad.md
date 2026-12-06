# Anexo D · Matriz de trazabilidad

## D.1 Cómo leer las matrices

La trazabilidad conecta cada requerimiento con su historia de usuario, sus casos de uso, las reglas de negocio que aplica y **cómo se verifica**. Referencias:

- **RF / RNF / RN:** requerimientos y reglas de negocio (§2.3, §2.4, §2.5).
- **HU:** historias de usuario con criterios de aceptación (Anexo C).
- **CU:** casos de uso (§3).
- **Verificación:** *Unit `grupo`* = tests unitarios de dominio (§6.2) · *E2E n* = escenario n de la lista end-to-end (§6.4) · *Integridad* = tests de datos académicos (§6.3) · *Manual* = verificación exploratoria en cada versión.
- **—** indica «no aplica»; *(transversal)* indica funcionalidad presente en toda la pantalla, sin un caso de uso propio.

## D.2 Matriz principal: RF → HU → CU → RN → verificación

| RF | Requerimiento | HU | CU | RN | Verificación |
|---|---|---|---|---|---|
| RF-01 | Onboarding inicial | HU-01 | CU-01 | — | E2E 12 y 13 |
| RF-02 | Cambio de carrera | HU-02 | CU-02 | RN-11 | E2E 16 (parcial) · Manual |
| RF-03 | Plan por año y cuatrimestre | HU-01, HU-06 | CU-01 | — | Unit `Plan` · E2E 1 |
| RF-04 | Estados de materia | HU-03 | CU-03 | RN-01 | Unit `Store` · E2E 2 |
| RF-05 | Aviso de correlativas | HU-04 | CU-03 | RN-02 a RN-05 | Unit `Avance` · E2E 3 y 4 |
| RF-06 | Materias disponibles | HU-05 | CU-03 | RN-06 | Unit `Avance` |
| RF-07 | Carga de notas | HU-07 | CU-04 | RN-08 | Unit `Store` · E2E 11 |
| RF-08 | Cálculo de promedio | HU-07 | CU-04 | RN-07 | Unit `Avance` · E2E 10 y 11 |
| RF-09 | Panel de correlativas | HU-09 | CU-05 | — | Manual (base de datos del grafo: Unit `Plan`) |
| RF-10 | Árbol de correlativas (línea de tiempo con la cadena resaltada) | HU-10 | CU-06 | RN-14 | Unit `Plan` + `arbolPlano` (invariantes por plan) · E2E 4 a 9 y 15 |
| RF-11 | Tablero de avance e hitos | HU-06 | (transversal) | RN-07, RN-09 | Unit `Avance` · E2E 1 y 2 |
| RF-12 | Optativas elegidas de la lista de la carrera (o escritas a mano) | HU-08 | CU-07 | RN-10 | Unit `Store`, `optativas` · E2E |
| RF-13 | Perfil local | HU-15 | CU-08 | — | Unit `Avance` (iniciales) · Manual (foto) |
| RF-14 | Backup: exportar e importar | HU-11, HU-12 | CU-09, CU-10 | — | Manual |
| RF-15 | Resumen imprimible / PDF | HU-13 | CU-11 | — | Unit `paleta` (la hoja) · E2E 18 y 19 |
| RF-16 | Tutorial de primera visita | HU-01, HU-16 | CU-01, CU-12 | — | E2E 14 y 20 |
| RF-17 | Reinicio de datos | HU-14 | CU-13 | — | Manual |
| RF-18 | Instalación como PWA | HU-17 | CU-14 | — | Unit `Instalar` (a quién se le vuelve a ofrecer) · Manual |
| RF-19 | Login con Google + consentimiento | HU-18 | CU-15, CU-16 | RN-12 | Unit `sync` (consentimiento) · Manual (OAuth real) |
| RF-20 | Sincronización multi-dispositivo | HU-18, HU-19 | CU-15 | RN-12 | Unit `sync` (merge/conteos/ida-y-vuelta) · Manual (2 dispositivos + RLS con 2 cuentas) |
| RF-21 | Interruptor de año (aprobar / desmarcar todo el año) | HU-04 | CU-03 | RN-15 | Unit `Avance` (decidirAnio) + `Store` (setEstados e inverso) · E2E 21 |
| RF-22 | Aviso de versión nueva del plan | HU-20 | CU-25 | RN-18 | Unit `Registro` (comparación estable) · Manual |
| RF-33 | Cursar en grupo: materias disponibles en común | HU-26 | CU-26 | RN-06, RN-22 | Unit `grupos` (qué se comparte, el cruce, el código) · SQL `013` (18 chequeos) y `022` (26: solo se invita a amigos, el invitado acepta) · Manual (con varias cuentas) |
| RF-34 | Amigos: agregar con código, aceptar, comparar qué cursar | HU-27 | CU-27 | RN-06, RN-25 | Unit `amigos` (el cruce, las iniciales, el link) · SQL `015` (23 chequeos) · Manual (con varias cuentas) |
| RF-35 | Amigos en las materias del plan: quién la cursa (anillo violeta) y quién puede inscribirse | HU-28 | CU-27 | RN-22, RN-25 | Unit `amigos` (`companerosPorMateria`: sin vos, cada persona una vez, quien la cursa primero) · Unit `grupos` (`cursandoParaCompartir`) · Unit `sync` (`aceptoDesde`) · SQL `020` (chequeos 38 a 43) · Manual |
| RF-36 | Packs de inscripción (anuales) y las materias en las que te inscribiste: lo tuyo, lo de tus amigos y los números de la carrera | HU-29 | CU-28 | RN-26 | Unit `packs` (año, número, año sugerido, de qué cuatrimestre se pregunta, materias del pack, qué se marca cursando, juntar cuatrimestres, en común, número de clase, misma clase, agrupado) · SQL `020` (37 chequeos) · Manual |
| RF-37 | Foto de Google en solicitudes, amigos, grupos y plan | HU-30 | CU-27 | RN-27 | Unit `amigos` (`fotoValida`, la foto de cada compañero) · SQL `017` · Manual |

**Administración de planes** (§2.3). El *actor* de estas filas es el administrador de universidad, salvo RF-31, que es exclusivo del superadministrador.

| RF | Requerimiento | HU | CU | RN | Verificación |
|---|---|---|---|---|---|
| RF-23 | Acceso a la administración por rol y habilitaciones | HU-21 | CU-17 | RN-16 | Unit `SesionAdmin` (los 5 estados de acceso) · E2E 22 · SQL `003` |
| RF-24 | Lista de planes con versión, cambios sin publicar y cupo | HU-21 | CU-17 | RN-17, RN-20 | Unit `PlanAdmin` + `Cupo` + `RepositorioPlanes` (la consulta) |
| RF-25 | Crear un plan pegando el listado (y una universidad, el superadmin) | HU-22 | CU-18 | RN-17, RN-23 | Unit `altaPlan` (lectura de materias y correlativas) + `PlanNuevo` + `UniversidadNueva` + `facultad` (elegir o reconocer una existente) · SQL (`025`: FK compuesta, RLS de `facultad`) · SQL (`limite_ok`) · Manual (navegador contra Supabase simulado) |
| RF-26 | Editar la estructura sobre la grilla | HU-22 | CU-19 | RN-19 | Unit `Borrador` (mover avisa qué rompe · quitar limpia los dos sentidos · renombrar arrastra el grafo) |
| RF-27 | Correlativas sobre el árbol | HU-23 | CU-20 | RN-05, RN-19 | Unit `Borrador` (elegibles en los dos sentidos, por qué no se puede conectar) |
| RF-28 | Títulos del plan | HU-22 | CU-21 | RN-09 | Unit `Borrador` · `Validacion` (título a un año inexistente = error) |
| RF-29 | Revisar antes de publicar (qué cambia + validación + deshacer) | HU-24 | CU-22 | RN-19, RN-20 | Unit `Diff` (round-trip: deshacer todo deja el borrador idéntico a lo publicado) + `Validacion` + `Historial` |
| RF-30 | Publicar como versión numerada y volver atrás | HU-24 | CU-22, CU-23 | RN-18 | SQL (`publicar_plan` / `revertir_plan`, con su validación estructural) · Manual |
| RF-31 | Permisos, cupos e instituciones | HU-25 | CU-24 | RN-16, RN-17 | Unit `AdminHabilitado` + `Cupo` + `UniversidadNueva` · SQL `003` (22 chequeos) · Manual (navegador contra Supabase simulado) |
| RF-32 | Tutorial de la administración | HU-21 | CU-17, CU-19 | — | Manual |

## D.3 Reglas de negocio: definición → implementación → verificación

| RN | Regla (resumen) | Dónde se implementa | Cómo se verifica |
|---|---|---|---|
| RN-01 | Cuatro estados por materia | Tipo `Estado` (`types.ts`) · `Store` | Unit `Store` |
| RN-02 | Para cursar: previas al menos en curso | `Avance.previasParaEstado` | Unit `Avance` · E2E 3 |
| RN-03 | Para aprobar: previas aprobadas | `Avance.previasParaEstado` | Unit `Avance` |
| RN-04 | El aviso informa, no bloquea | `StatePopover` + toast con acción | E2E 3 y 4 |
| RN-05 | Optativas y especiales exentas del chequeo | `isSpecial`/`isOpt` (`Plan`) · `StatePopover` | Unit `Avance` · Integridad (optativas sin correlativas) |
| RN-06 | Definición de «disponible» | `Avance.disponible` | Unit `Avance` |
| RN-07 | Promedio solo con aprobadas con nota | `Avance.promedio` | Unit `Avance` · E2E 11 |
| RN-08 | Nota entera entre 1 y 10 | `Store.setNota` (ajuste al rango) | Unit `Store` |
| RN-09 | Títulos como hitos por año (con corte opcional por cuatrimestre) | `Avance.hitos` + `Plan.materiasHasta` (`hastaAnio`/`hastaCuatri`) | Unit `Avance` y `Plan` · Integridad (títulos → años/cuatrimestres válidos) |
| RN-10 | Optativa de la lista (sin repetir) o escrita, hasta 80 caracteres | `Store.setOptName`, `OptativaPicker` | Unit `Store`, `optativas` · E2E |
| RN-11 | Progreso independiente por plan | Claves de storage por plan (`src/state`) | Unit `Store` (persistencia) · Manual |
| RN-12 | Server solo con cuenta + consentimiento; dispositivo sincronizado no re-pregunta (base de última sincronización); conflicto real lo decide el usuario; cambios sin subir prevalecen | `lib/sync` (decidirMerge, base/huella, consentimiento, marca dirty) · `state/sync` (gate) · `ConsentModal`/`SyncConflicto` | Unit `sync` · Manual |
| RN-14 | Las correlativas van siempre hacia la derecha y no se dibujan las que se deducen de otras | `lib/arbolPlano` (`planoDe`, `reducirTransitivamente`) · `components/Tree/TreeView` | Unit `arbolPlano`: toda arista hacia la derecha + la reducción conserva el alcance + ninguna redundante, por cada plan |
| RN-15 | El interruptor de año pisa estados, excluye optativas, no toca notas y siempre se puede deshacer | `domain/Avance` (decidirAnio) · `domain/Plan` (codsDelAnio) · `domain/Store` (setEstados → inverso) · `components/PlanView` | Unit `Avance` + `Store` · E2E 21 (marcar → deshacer) |
| RN-13 | Materias compartidas entre carreras (misma universidad): vista derivada, la marca propia prevalece, optativas afuera | `Espejo` (`types.ts`) · `domain/Store` (vista con espejo) · `state/store` (espejo del plan activo) | Unit `Espejo` + `Store` · E2E 17 |
| RN-16 | Tres roles y nada en el medio; estar habilitado en una universidad es una sola pregunta, no un permiso por acción | `SesionAdmin.puedeEn` / `puedeGestionarPermisos` (`lib/admin`) · `supabase/010` y `011` (ADR-14) | Unit `SesionAdmin` · SQL `003` (un admin con el id de otra universidad) |
| RN-17 | El cupo de planes es de la universidad, no del admin; se hace cumplir en la política de inserción | `Cupo` (`lib/admin`, la leyenda para la UI) · `limite_ok()` y la policy de INSERT · `supabase/006` y `007` | Unit `Cupo` (incluido el límite bajado por debajo de lo cargado) · SQL |
| RN-18 | Las filas son el borrador; el alumno ve la foto publicada; volver atrás mueve el puntero | `publicar_plan()` / `revertir_plan()` · vista `plan_publicado` · `plan_version` (ADR-12) | SQL (validación estructural al publicar) · Manual · E2E 23 (el plan que llega del backend) |
| RN-19 | Los errores de validación bloquean la publicación; los avisos no | `Validacion.esPublicable` (`lib/validarPlan`) · el chequeo en `publicar_plan` · el descarte del arranque | Unit `Validacion` (23, con planes roto a propósito) · Integridad (10) |
| RN-20 | «Cambios sin publicar» se decide comparando contenido contra contenido, nunca dos relojes | Vista `plan_editable` con `plan_json` (`supabase/009`) · `PlanAdmin.tieneCambios` (ADR-15) | Unit `PlanAdmin` (regresión con la fila exacta que mentía) |
| RN-21 | Ningún rol puede leer el avance de un estudiante | `progreso` sin FK a las tablas académicas, RLS `user_id = auth.uid()` | SQL `003`: el chequeo que sostiene la promesa del producto (ni el superadmin lo ve) · SQL `013`: estar en el mismo grupo tampoco lo abre |
| RN-22 | Un grupo ve una lista aparte, nunca el avance; salir la borra | `listaParaCompartir` / `enComun` (`lib/grupos`) · `state/grupos` · `grupo_miembro` con RLS `es_miembro` y permiso de escritura por columna (`supabase/012`, ADR-18) · `grupo_invitacion` y `invitar_a_grupo` / `responder_invitacion_grupo` (`supabase/021`) | Unit `grupos` (sin notas ni estados, sin optativas) · SQL `013` (18 chequeos) y `022` (26) |
| RN-23 | El alta no carga correlativas imposibles ni repite códigos | `leerCorrelativas` / `prepararMaterias` (`lib/altaPlan`, ADR-19) | Unit `altaPlan` |
| RN-24 | Estadísticas para universidades: agregadas, opcionales, mínimo 5 | `Consentimiento` con versión (`lib/sync`) · `PrivacidadAviso` · Política de Privacidad (ADR-21); las vistas agregadas aún no existen | Unit `sync` (franja, versión aceptada último) · Manual |
| RN-25 | La amistad es de a dos, se acepta, y solo con código o link | `amigo_lista`, `amigo_codigo`, `amistad` con RLS y `mis_amigos()` que filtra por estado (`supabase/014`, ADR-22) · `state/amigos` | SQL `015` (23 chequeos: nadie lee la lista de otro desde la tabla, la solicitud pendiente no muestra materias, al quitar se deja de ver, `progreso` sigue cerrado) · Unit `amigos` |
| RN-26 | Del pack de otro, solo el número | `pack_eleccion` con RLS de "lo tuyo", `packs_conocidos()` (año y número, `distinct`) y `packs_de_mis_amigos()` (`supabase/016`, `019` y `027`, ADR-23) | SQL `020` (caro no lee la fila de ana, dos personas en el mismo pack son un número, la función devuelve dos columnas y ninguna es `materias` ni `clases`, una solicitud pendiente no muestra nada, uno por año, solo códigos y hasta 30, la amiga ve la clase y el resto no, la forma del número de clase) |
| RN-27 | La foto se lee, solo https, y en grupos solo con la Privacidad nueva | `mis_amigos()` y `fotos_de_mis_grupos()` (`supabase/014` y `016`) · `fotoValida` · `FotoPersona` | SQL `017` (una foto `javascript:` no sale; la de quien aceptó una versión anterior, tampoco) · Unit `amigos` |

## D.4 Requerimientos no funcionales: mecanismo → verificación

| RNF | Requerimiento (resumen) | Mecanismo | Verificación |
|---|---|---|---|
| RNF-01 | Datos en el dispositivo; server solo con cuenta y consentimiento | Local-first (ADR-01) + sync opcional con RLS y gate de consentimiento (ADR-09) | Diseño · Revisión de código · Manual (RLS con 2 cuentas) |
| RNF-02 | Analítica anónima y sin cookies | `lib/analytics` cookieless, configurada por entorno (ADR-07) | Revisión · Manual |
| RNF-03 | Funcionamiento offline | Service worker + manifest (PWA) | Manual |
| RNF-04 | Carga rápida y uso fluido | SPA estática (Vite), sin servidor | Manual |
| RNF-05 | Interfaz responsive, uso móvil | CSS mobile-first, encabezado compacto | Manual |
| RNF-06 | Integridad de datos académicos | `integrity.test.ts` sobre el registro completo | Automatizada (10 tests, §6.3) |
| RNF-07 | Escrituras inmutables persistidas al instante | `Store` inmutable + persistencia inmediata | Unit `Store` |
| RNF-08 | Mantenibilidad | TypeScript estricto · dominio puro (ADR-03) | `tsc -b` en CI · Unit |
| RNF-09 | Gate de calidad en CI/CD | `deploy.yml` en `main` (lint → unit → e2e → build → deploy) y `ci.yml` con el mismo gate en ramas y PRs, sin desplegar | Automatizada (pipeline) |
| RNF-10 | Transparencia (proyecto independiente) | Aviso visible en la interfaz | Manual |
| RNF-11 | Auditoría de las escrituras académicas | Tabla `auditoria` + trigger `auditar()`; `user_id` con `set null` para que el registro sobreviva a la cuenta | SQL · Revisión de código |
| RNF-12 | Los permisos se resuelven en la base, no en el cliente ni en el token | Funciones `security definer` (`mi_rol`, `permiso_uni`, `limite_ok`, `puede_editar_plan`) + políticas RLS; el cliente solo anticipa (ADR-11 pto. 5) | SQL `003` (17 chequeos) · Unit `SesionAdmin` (lo que decide la interfaz) |

## D.5 Resumen de cobertura y brechas

**Cobertura de los 37 RF:**

- **21 con verificación automatizada** (unitaria y/o end-to-end): RF-01, RF-03 a RF-08, RF-10, RF-11, RF-12, RF-15, RF-16, RF-21 y, en la administración, RF-23 a RF-29 y RF-31.
- **8 con cobertura parcial:** RF-02 (el e2e cubre la elección de carrera en la bienvenida, no el cambio posterior), RF-13 (las iniciales del avatar tienen test; la carga de foto es manual), RF-19/RF-20 (la lógica de merge y consentimiento tiene tests unitarios; el flujo OAuth real y el sync entre dispositivos se verifican manualmente — el e2e no puede loguearse en Google), RF-22 (la comparación estable tiene tests; el aviso en pantalla es manual), RF-30 (la validación estructural al publicar corre en SQL, fuera del pipeline), RF-18 (a quién se le ofrece instalar tiene tests; la instalación en sí es manual) y RF-33 (las reglas de qué se comparte y el cruce tienen tests, y el RLS su script; el flujo con varias cuentas reales es manual).
- **4 con verificación manual:** RF-09, RF-14, RF-17 y RF-32.
- **RF-34 a RF-37** (amigos, iniciales y fotos en el plan, packs): la lógica pura tiene tests unitarios y las reglas de la base, 23 chequeos en SQL; las pantallas se probaron en el navegador contra un Supabase simulado, y el ida y vuelta con dos cuentas reales es manual.

**Cobertura de las 27 RN:** 21 verificadas de forma automatizada en el pipeline (RN-22 además en SQL; de RN-24, la parte que existe hoy: la versión del consentimiento y la franja); RN-11 combina test de persistencia con verificación manual del cambio de plan, y **RN-18, RN-21, RN-25, RN-26 y RN-27 se verifican en SQL** (`supabase/003-verificar-permisos.sql`, `013-verificar-grupos.sql`, `015-verificar-amigos.sql`, `020-verificar-pack-anual.sql` y `022-verificar-grupos-entre-amigos.sql`), fuera de CI (§6.6).

**El límite estructural, dicho de frente:** todo lo que depende de una **sesión real** —el flujo de OAuth, las políticas de RLS respondiendo a un usuario concreto, el I/O de la administración con datos verdaderos— no puede correr en el pipeline, porque CI no tiene con qué loguearse. La mitigación es doble: en el cliente se testea **qué consulta se arma** (con el cliente de Supabase inyectado por constructor), y del lado de la base se corren los scripts de verificación (17 chequeos de permisos, 18 de grupos, 26 de grupos entre amigos, 23 de amigos y 24 de packs y fotos). Lo que queda afuera de las dos redes se verifica a mano, y así está marcado en la matriz.

**Brechas conocidas y próximos tests candidatos** (mejoras honestas, no defectos):

1. **RF-09:** un e2e que abra el panel de una materia y verifique los grupos «Necesitás» y «Habilita».
2. **RF-14:** un e2e de ida y vuelta del backup (exportar → reiniciar → importar → verificar estado).
3. **RF-02:** un e2e del cambio de carrera posterior al onboarding, verificando que el progreso de cada plan se conserva (RN-11).
4. **RF-25 a RF-31:** un e2e del camino completo de la administración (crear un plan pegando el listado → conectar una correlativa → publicar, y habilitar a alguien en *Permisos y cupos*), con las respuestas del backend interceptadas. Hoy cada pieza tiene tests unitarios y el recorrido se prueba en el navegador contra un Supabase simulado, pero ese script no vive en el repo ni corre en CI.
5. **RF-33 y RF-34:** el mismo enfoque para los grupos y los amigos (crear e invitar, aceptar la invitación, mandar solicitud con el link, aceptar, ver lo común, salir o quitar), con dos sesiones simuladas. El script ya existe (fuera del repo); falta sumarlo a CI.
6. **Estabilidad:** los otros dos escenarios que interactúan con un aviso flotante (E2E 3 y 4) pertenecen a la misma familia que el que se corrigió congelando el reloj (§6.6): tocan el aviso enseguida, así que su ventana es chica, pero si alguno empieza a fallar de forma intermitente, la causa es esa y no otra.

> La matriz se mantiene junto con el código: al agregar un requerimiento o un test, se agrega su fila o su referencia aquí.
