# 4 · Arquitectura

## 4.1 Visión general

**¿Cuánto me falta?** es una SPA **local-first**: toda la lógica corre en el navegador y el avance del estudiante vive en su dispositivo. Hay backend (Supabase) para tres cosas y ninguna más: **sincronizar** el avance entre los dispositivos de una misma persona, si ella lo elige; **servir los planes de estudio** que carga la administración; y **cruzar listas de materias disponibles** entre quienes arman un grupo (ADR-18). La app abre y funciona completa sin red, sin cuenta y sin backend configurado. La arquitectura se organiza alrededor de cuatro principios:

1. **Dominio orientado a objetos y puro.** Las reglas del negocio —el grafo del plan, el avance del estudiante, las métricas, la validación, los permisos— viven en **clases** de TypeScript **sin ninguna dependencia de React ni del navegador**. Se testean aisladas y podrían reutilizarse tal cual en un servidor (ver ADR-13).
2. **Datos académicos normalizados.** Universidad, facultad, plan, materia, correlativa y título son tablas en el backend y clases en el cliente, con el mismo modelo de un lado y del otro (ADR-11).
3. **Una sola frontera para el dato que entra.** Todo lo que llega por JSON —el bundle, la vista de Supabase, el caché de `localStorage`— pasa por una factory `desde()` antes de ser un objeto. Fuera de esa frontera no existen datos crudos.
4. **Una sola dirección de dependencias.** La interfaz depende del dominio; el dominio depende de los datos; nadie depende de la interfaz.

## 4.2 Stack y justificación

| Tecnología | Rol | Por qué |
|---|---|---|
| **React 19** | Interfaz | Modelo de componentes y `useSyncExternalStore` nativo para suscribirse a un store propio sin librerías de estado. |
| **TypeScript** (estricto) | Lenguaje | Los datos académicos y las reglas de correlatividad son estructuras ricas; el tipado atrapa errores de carga de datos en compilación. |
| **Vite** | Build y dev server | Arranque instantáneo en desarrollo y bundle de producción liviano para una SPA estática. |
| **SVG + CSS propios** | Árbol de correlativas | El plano es una cuenta (`arbolPlano.ts`): la posición de cada materia sale de su cuatrimestre, sin motor de layout ni librería de grafos. El zoom es un `transform` con scroll (ADR-20). |
| **Supabase** (Postgres + Auth) | Cuentas, sincronización y datos académicos | Postgres gestionado con Row Level Security: los permisos se resuelven **en la base** (ADR-09, ADR-11) y no hay servidor propio que mantener. |
| **Vitest** | Tests unitarios y de integridad | Corre nativo sobre Vite, mismos paths y TypeScript sin configuración extra. |
| **Playwright** | Tests end-to-end | Simula al usuario real en Chromium dentro del pipeline. |
| **oxlint** | Lint | Linter rápido como primer gate de calidad. |
| **GitHub Actions + Pages** | CI/CD y hosting | Deploy automático de la SPA estática con gate de calidad, sin infraestructura propia. |

## 4.3 Arquitectura en capas

```mermaid
%% svg:capas
flowchart TB
    subgraph UI["Interfaz — src/components (React)"]
        APP["App"]
        VIS["Dashboard · PlanView · TreeView · NotasPanel · GruposPanel · StatePopover · CorrPanel · ..."]
    end
    subgraph PUENTE["Estado — src/state (puente React ↔ dominio)"]
        HOOK["store.ts — useDB() via useSyncExternalStore"]
        PLANACT["planActivo.ts — plan elegido y claves de storage"]
    end
    subgraph DOM["Dominio — src/domain (TypeScript puro, sin React)"]
        PLAN["Plan — grafo del plan: correlativas, cadenas, niveles"]
        STORE["Store — persiste y avisa"]
        DB["DB — el avance del alumno, inmutable"]
        AV["Avance — métricas: conteos, promedio, hitos, disponibles"]
    end
    subgraph DATA["Datos académicos — src/data"]
        MODEL["model.ts — PlanDef · MateriaPlan · Correlativa · TituloPlan"]
        JSONF["json.ts — la forma del JSON que entra y sale"]
        PLANES["planes/*.ts — 7 planes UADE curados"]
    end
    subgraph PERS["Persistencia"]
        LS[("localStorage del navegador")]
    end
    APP --> VIS
    VIS --> HOOK
    HOOK --> STORE
    VIS --> AV
    AV --> PLAN
    AV --> DB
    STORE --> DB
    PLAN --> PLANES
    PLANES --> MODEL
    MODEL --> JSONF
    PLANACT --> LS
    STORE --> LS
```

- **`src/components`** — vistas React. No calculan nada: leen del dominio y disparan mutaciones sobre el `Store`. Son **funciones**, no clases: en React 19 un componente de clase no puede usar hooks, y el puente entre el `Store` y React (`useSyncExternalStore`) es uno. El límite lo pone el framework.
- **`src/state`** — el puente y el I/O: la instancia única del `Store`, el hook `useDB()`, y los repositorios contra Supabase (`RepositorioPlanes`, `Sync`, `Auth`, `RefrescoDePlanes`, `Grupos`, `Amigos`, `Packs`).
- **`src/domain`** — el corazón: `Plan` (el plan como grafo, con sus índices derivados), `DB` (el avance del alumno, inmutable, dueña de sus propias transiciones), `Store` (persiste y notifica) y `Avance` (todas las métricas derivadas).
- **`src/data`** — el modelo académico como objetos (`model.ts`), la forma del JSON que cruza la frontera (`json.ts`) y los planes curados.
- **`src/lib`** — el resto de la lógica de negocio, también como objetos: `Borrador` y `Diff` (el editor), `Validacion` (las reglas de un plan), `SesionAdmin` y `Cupo` (permisos), `Pasos` e `Historial` (la carga de un plan), `RemoteData` (la sincronización), `Analytics`, `Archivo`, `Foto`, `ToastBus`. Tres módulos son **funciones puras** a propósito, porque transforman datos y no tienen estado que proteger: `arbolPlano.ts` (el plano del árbol), `grupos.ts` (qué lista se comparte, el cruce de listas, el formato de los códigos de amigo), `amigos.ts` (el cruce con un amigo y quién puede cursar cada materia), `packs.ts` (el año de la inscripción, el número de pack y las materias del año) y `altaPlan.ts` (leer la lista de materias y de correlativas pegada del PDF).
- **`src/admin`** — la administración de planes (`#admin`), en un **chunk aparte** que el estudiante nunca descarga: la lista, el editor, el alta de plan (`AltaPlan`) y *Permisos y cupos* (`PanelSuper`), la pantalla del superadmin. No tiene lógica propia: usa el mismo `Plan`, el mismo árbol (`TreeView`, en modo edición) y el mismo validador que la app del alumno.

**El dominio como objetos.** El mismo corte, visto por clases (ADR-13). El rombo marca composición: la clase es dueña de las que contiene y las arma en su constructor.

```mermaid
%% svg:clases
classDiagram
    direction LR

    class PlanDef {
        +string id
        +string carrera
        +MateriaPlan[] materias
        +Correlativa[] correlativas
        +TituloPlan[] titulos
        +desde(json) PlanDef$
        +aJSON() PlanJSON
    }
    class MateriaPlan {
        +string cod
        +string nom
        +int anio
        +int cuatri
        +bool opt
        +bool especial
        +anteriorA(otra) bool
    }
    class Correlativa {
        +string cod
        +string requiere
        +bool esAutoCorrelativa
    }
    class TituloPlan {
        +string nombre
        +int hastaAnio
        +int hastaCuatri
        +incluye(anio, cuatri) bool
    }
    class Registro {
        +PlanDef[] planes
        +saneado() Registro
        +igualA(otro) bool
    }
    class Plan {
        +PlanDef def
        +Anio[] anios
        +antes(cod) string[]
        +despues(cod) string[]
        +materiasHasta(titulo) MateriaUbicada[]
    }
    class DB {
        +Estado states
        +conEstado(cod, estado) DB
        +desde(json) DB$
    }
    class Store {
        -DB db
        +setEstado(cod, estado)
        +setEstados(cambios) Inverso
        -commit()
    }
    class Avance {
        +conteos
        +promedio
        +hitos
        +previasParaEstado(cod, estado)
        +decidirAnio(cods) Estado
    }
    class Borrador {
        +MateriaEdit[] materias
        +aPlan() PlanDef
        +alternarPrevia(cod, requiere) Borrador
        +quitarMateria(orden) Borrador
        +porQueNo(cod, otra, dir)
    }
    class Validacion {
        +Hallazgo[] errores
        +Hallazgo[] avisos
        +bool esPublicable
    }
    class Diff {
        +Cambio[] cambios
        +deshacer(cambio)
    }
    class SesionAdmin {
        +Rol rol
        +puedeEn(uni) bool
        +bool puedeGestionarPermisos
        +cupoEn(uni, usados, limite) Cupo
    }
    class RepositorioPlanes {
        -SupabaseClient cliente
        +cargarBorrador(planId) Borrador
        +cargarPerfil(userId) SesionAdmin
        +publicar(planId, nota)
    }

    PlanDef *-- MateriaPlan
    PlanDef *-- Correlativa
    PlanDef *-- TituloPlan
    Registro *-- PlanDef
    Registro *-- Universidad
    Plan *-- Anio
    Anio *-- Cuatri
    Cuatri *-- MateriaPlan
    DB *-- Perfil
    DB *-- MateriaCustom
    Borrador *-- MateriaEdit
    SesionAdmin *-- Habilitacion

    Plan ..> PlanDef : se arma con
    Avance ..> Plan : lee
    Avance ..> DB : lee
    Store ..> DB : es dueño de
    Store ..> Espejo : mezcla
    Borrador ..> PlanDef : aPlan() — LA BISAGRA
    Validacion ..> PlanDef : valida
    Diff ..> Borrador : compara contra la foto
    RepositorioPlanes ..> Borrador : devuelve
    RepositorioPlanes ..> SesionAdmin : devuelve
    Cupo ..> SesionAdmin : la calcula
```

Dos piezas sostienen el resto. **La frontera** es `desde()`: todo lo que llega por JSON —el bundle, la vista de Supabase, el caché, la fila del editor— entra por una factory antes de ser un objeto, y nunca por un `as` (ADR-13). **La bisagra** es `Borrador.aPlan()`: devuelve un `PlanDef`, el mismo tipo con el que se construye el `Plan` del estudiante — por eso el editor valida el plan y dibuja el árbol sin código nuevo. Las clases de servicio (`Analytics`, `ToastBus`, `Archivo`, `Foto`, `Auth`, `PlanActivo`) quedan fuera del diagrama: no participan del modelo.

## 4.4 Estructura del repositorio

```
cuanto-me-falta/
├── src/
│   ├── components/        # Vistas React (Dashboard, PlanView, Lateral, StatePopover, ...)
│   │   └── Tree/          # Árbol de correlativas (TreeView: la línea de tiempo, en SVG)
│   ├── admin/             # Pantalla de administración (#admin), chunk aparte
│   ├── domain/            # Dominio puro + sus tests unitarios
│   │   ├── Plan.ts        #   Plan · Anio · Cuatri · MateriaUbicada — el grafo
│   │   ├── Store.ts       #   Store — persiste el avance y avisa a quien mire
│   │   └── Avance.ts      #   Avance — conteos, promedio, hitos, disponibles
│   ├── data/
│   │   ├── model.ts       #   PlanDef · MateriaPlan · Correlativa · TituloPlan · Universidad
│   │   ├── json.ts        #   la FORMA del JSON que entra y sale (no es el dominio)
│   │   ├── registro.ts    #   Registro — snapshot del bundle + caché del backend
│   │   ├── planes/        #   Los 7 planes UADE como literales JSON
│   │   └── integrity.test.ts  # Los planes reales pasan el validador
│   ├── state/             # Puente React + I/O: Store singleton, repositorios, sync, grupos, amigos, packs
│   ├── lib/               # Borrador · Diff · Validacion · SesionAdmin · arbolPlano · RemoteData · grupos · amigos · packs · altaPlan …
│   ├── styles/global.css  # Design tokens + estilos
│   └── types.ts           # DB · Perfil · Espejo · MateriaCustom — el avance del alumno
├── supabase/              # Migraciones SQL, en orden (001 … 023)
├── e2e/                   # Tests end-to-end (Playwright)
├── public/                # PWA: manifest, service worker, íconos, OG
├── scripts/               # gen-paginas (páginas para Google, en el build), gen-seed-planes, gen-icons …
├── .github/workflows/     # Pipeline CI/CD
├── docs/                  # Esta documentación
└── legacy/                # Versión original (HTML autocontenido), preservada
```

## 4.5 Modelo de datos

El modelo separa dos mundos que nunca se mezclan: los **datos académicos** (curados, iguales para todos, hoy en tablas del backend con el bundle como piso — ver ADR-11) y los **datos del usuario** (dinámicos, privados, en su dispositivo y opcionalmente sincronizados con su cuenta). El punto de unión es el código de materia, y nada más.

### Las tablas

Diecisiete tablas en cuatro zonas. Las académicas son de lectura pública; las de permisos deciden quién puede escribirlas; `progreso` —el avance del alumno— **no tiene una sola FK hacia ninguna de las otras**, con RLS `user_id = auth.uid()`: por construcción, ningún rol —ni el superadmin— puede leer el avance de nadie (verificado en `supabase/003-verificar-permisos.sql`). Y los **grupos** (`grupo`, `grupo_miembro`) guardan aparte lo único que un estudiante comparte con otros —su lista de disponibles—, legible solo para quienes están en el mismo grupo (ADR-18, verificado en `supabase/013-verificar-grupos.sql`). Los **amigos** (`amigo_lista`, `amigo_codigo`, `amistad`) siguen la misma idea de a dos: una lista aparte, legible solo para quien aceptó la amistad (ADR-22, verificado en `supabase/015-verificar-amigos.sql`). Y `pack_eleccion` guarda a qué pack se anota cada uno y en qué materias se inscribió: la leen sus amigos y, del resto, solo el número (ADR-23, verificado en `supabase/020-verificar-pack-anual.sql`).

```mermaid
%% svg:der
erDiagram
    UNIVERSIDAD  ||--o{ FACULTAD     : tiene
    FACULTAD     ||--o{ PLAN         : ofrece
    UNIVERSIDAD  ||--o{ ADMIN_UNI    : "delimita el alcance de"
    PLAN         ||--o{ MATERIA      : contiene
    PLAN         ||--o{ TITULO       : otorga
    PLAN         ||--o{ PLAN_VERSION : "guarda fotos de"
    PLAN_VERSION ||--o| PLAN         : "version_publicada apunta a"
    MATERIA      ||--o{ CORRELATIVA  : "necesita (cod)"
    MATERIA      ||--o{ CORRELATIVA  : "es previa de (requiere)"
    AUTH_USERS   ||--|| PERFIL       : "tiene rol"
    AUTH_USERS   ||--o{ ADMIN_UNI    : "es admin en"
    AUTH_USERS   ||--o{ AUDITORIA    : registra
    AUTH_USERS   ||--o| PROGRESO     : "su avance (RLS propio)"
    GRUPO        ||--o{ GRUPO_MIEMBRO : "reune a"
    AUTH_USERS   ||--o{ GRUPO_MIEMBRO : "comparte su lista en"
    AUTH_USERS   ||--o| AMIGO_LISTA  : "comparte con sus amigos"
    AUTH_USERS   ||--o| AMIGO_CODIGO : "se deja agregar con"
    AUTH_USERS   ||--o{ AMISTAD      : "pide (de) / recibe (para)"
    AUTH_USERS   ||--o{ PACK_ELECCION : "se anota a"

    UNIVERSIDAD {
        text id PK "slug, ej. uade"
        text nombre
        bool activa "el RLS de lectura filtra por aca"
        int limite_planes "cupo del contrato con la facultad"
        timestamptz creado_at
    }
    FACULTAD {
        bigint id PK
        text universidad_id FK "UQ con nombre"
        text nombre "el divisor del selector de carrera"
        timestamptz creado_at
    }
    PLAN {
        text id PK "slug; permanente: es la clave del progreso local"
        text universidad_id FK "UQ con codigo y anio"
        bigint facultad_id FK "compuesta con universidad_id"
        text codigo "el de la facultad, ej. 1621"
        int anio "vigencia"
        text carrera
        text estado "borrador | publicado"
        int version_publicada FK "la foto que ve el alumno"
        timestamptz publicado_at
        timestamptz actualizado_at "lo mueven los triggers de las hijas"
        uuid actualizado_por FK
        int orden
    }
    MATERIA {
        text plan_id PK "FK"
        text cod PK "unico dentro del plan"
        text nom
        int anio "check >= 1"
        int cuatri "check in 1,2"
        bool opt "optativa renombrable"
        bool especial "requisito, no correlativa"
        int orden
    }
    CORRELATIVA {
        text plan_id PK "FK"
        text cod PK "FK a materia"
        text requiere PK "FK a materia"
        int orden
    }
    TITULO {
        bigint id PK
        text plan_id FK
        text nombre
        int hasta_anio
        int hasta_cuatri "null = el anio completo"
        int orden
    }
    PLAN_VERSION {
        text plan_id PK "FK"
        int version PK
        jsonb data "el PlanDef entero (ADR-12)"
        text nota "que cambio"
        timestamptz publicado_at
        uuid publicado_por FK
    }
    PERFIL {
        uuid user_id PK "FK a auth.users"
        text rol "superadmin | admin_uni | estudiante"
        timestamptz creado_at
    }
    ADMIN_UNI {
        uuid user_id PK "FK"
        text universidad_id PK "FK"
        uuid otorgado_por FK
        timestamptz otorgado_at
    }
    AUDITORIA {
        bigint id PK
        uuid user_id FK "set null: el log sobrevive a la cuenta"
        text tabla
        text accion "INSERT | UPDATE | DELETE"
        text plan_id "sin FK a proposito"
        jsonb dato
        timestamptz at
    }
    PROGRESO {
        uuid user_id PK "FK; RLS user_id = auth.uid()"
        jsonb data "todos los planes del alumno"
        timestamptz updated_at
        timestamptz visto_at
    }
    GRUPO {
        uuid id PK
        text nombre
        text codigo UK "8 caracteres, sin 0 O 1 I L"
        uuid creado_por FK "set null"
        timestamptz creado_at
    }
    GRUPO_MIEMBRO {
        uuid grupo_id PK "FK"
        uuid user_id PK "FK; RLS solo los del mismo grupo"
        text nombre "como se muestra en el grupo"
        text carreras
        jsonb disponibles "codigo y nombre; nunca notas ni estados"
        timestamptz actualizado_at
        timestamptz unido_at
    }
    AMIGO_LISTA {
        uuid user_id PK "FK; la leen solo sus amigos, via mis_amigos()"
        text nombre
        text carreras
        jsonb disponibles "codigo y nombre; nunca notas ni estados"
        jsonb cursando "lo que tiene en cursando; solo con la Privacidad 2026-12-06"
        timestamptz actualizado_at
    }
    AMIGO_CODIGO {
        uuid user_id PK "FK"
        text codigo UK "8 letras y numeros; solo lo ve su duenio"
    }
    AMISTAD {
        uuid de PK "FK; quien pide"
        uuid para PK "FK; quien acepta"
        text estado "pendiente o aceptada"
        timestamptz creada_at
        timestamptz aceptada_at
    }
    PACK_ELECCION {
        uuid user_id PK "FK; RLS lo tuyo"
        text plan_id PK
        smallint ciclo PK "el pack es anual (019)"
        smallint anio "anio academico del pack"
        text pack "solo digitos; el resto ve solo esto"
        text_arr materias "codigos en los que quedo (019)"
        jsonb clases "codigo a numero de clase (027)"
        timestamptz actualizado_at
    }
    AUTH_USERS {
        uuid id PK "de Supabase"
        text email
    }
```

**Tres decisiones del esquema que sostienen el resto:**

- **La PK compuesta `(plan_id, cod)` de `materia`.** Es lo que permite que `correlativa` referencie materias **por FK**: la base misma hace imposible una correlativa hacia un código inexistente o de otro plan, incluso vía API. El `cod` se repite entre planes, nunca dentro de uno.
- **Las columnas `orden`** en `plan`, `materia` y `correlativa`. Sin ellas el mismo plan podría volver en otro orden y cambiar cómo se dibuja.
- **`plan_version.data` es una desnormalización deliberada** (ADR-12): la foto del plan publicado en JSON. Publicar es un `INSERT` + un `UPDATE` del puntero; volver atrás es mover el puntero. Lo mismo vale para `auditoria.dato` (un log tiene que ser inmutable y sobrevivir al borrado) y `progreso.data` (last-write-wins sobre un JSON por usuario). Las tres se leen íntegras y nunca se consultan por adentro.

**Dos vistas hacen el trabajo de las consultas que no pueden equivocarse:** `plan_publicado` entrega el plan que ve el estudiante con la forma exacta de `PlanDef` (ADR-11), y `plan_editable` responde si un plan **tiene cambios sin publicar** comparando el borrador contra la foto **con el mismo armador de JSON que produjo la foto** (`plan_json`) — contenido contra contenido, nunca dos relojes (ADR-15, RN-20).

Las seis tablas académicas están en 3FN (la sexta, `facultad`, llegó con la 025: cada plan cuelga de una facultad de su universidad, con una FK compuesta `(universidad_id, facultad_id)` que impide colgarlo de la de otra). Una auditoría del 11-ago-2026 encontró y corrigió cinco desvíos (migraciones `006` y `007`): `limite_planes` vivía en `admin_uni` cuando depende solo de la universidad —una dependencia parcial que hacía que el cupo real dependiera de qué admin apretara el botón—, `plan.version` había quedado muerta desde ADR-12, faltaba el índice de `correlativa (plan_id, requiere)` que usan sus FKs en cascada, sobraba un índice redundante con la PK de `plan_version`, y cada edición escribía dos filas de auditoría (una sin información). Las migraciones `010` y `011` sacaron después las columnas `crear`/`editar`/`eliminar` de `admin_uni`, que suponían un reparto de capacidades que en la práctica no existe (ADR-14).

**Las migraciones que borran algo van en dos tiempos: expandir y contraer.** El sitio se despliega de continuo y la base es una sola, así que una columna no se puede borrar mientras el código que está en producción todavía la pide. El patrón, usado dos veces sin cortar el servicio (`006`→`007` y `010`→`011`): primero una migración que **agrega lo nuevo y deja lo viejo en su lugar**, después el deploy del código que **suelta la columna vieja**, y recién entonces la migración que la **borra**. La trampa que enseñó la segunda pareja: no alcanza con dejar de *leer* la columna — `habilitar_admin` la **escribía**, así que borrarla sin tocar esa función habría roto habilitar gente. Primero se saca lo que lee y lo que escribe; el `drop column` es lo último.

### Los objetos

Cada tabla mapea 1:1 a una clase de `src/data/model.ts`, y el avance del alumno a las de `src/types.ts` (ver ADR-13). El JSON que cruza la frontera —el bundle, la vista `plan_publicado`, el caché de `localStorage`— se describe aparte en `src/data/json.ts` y entra **siempre** por una factory `desde()`.

## 4.6 Ciclo de vida de una materia

Los cuatro estados y su camino natural. Importante: el estudiante puede fijar **cualquier** estado en cualquier momento; las condiciones del diagrama son las que la aplicación **verifica para avisar**, no para bloquear (RN-04).

```mermaid
%% svg:estados
stateDiagram-v2
    [*] --> Pendiente
    Pendiente --> Cursando : previas al menos en curso
    Cursando --> Final : aprueba la cursada
    Final --> Aprobada : previas aprobadas y rinde
    Cursando --> Pendiente : la deja
    Final --> Pendiente : pierde la cursada
    Aprobada --> [*]
    note right of Final
        "Pendiente de final" en la interfaz:
        cursada aprobada, falta rendir.
    end note
    note left of Cursando
        Optativas y especiales quedan
        exentas del chequeo (RN-05).
    end note
```

## 4.7 Flujo clave: cambio de estado con aviso de correlativas

El flujo más representativo de la arquitectura: una interacción de la interfaz atraviesa el dominio, persiste, re-renderiza por suscripción y deriva en un aviso accionable.

```mermaid
%% svg:secuencia
sequenceDiagram
    actor E as Estudiante
    participant UI as StatePopover
    participant ST as Store
    participant LS as localStorage
    participant SEL as Avance
    participant TO as Toaster

    E->>UI: elige "Cursando" para Programación II
    UI->>ST: setEstado(cod, cursando)
    ST->>ST: crea nueva DB (inmutable)
    ST->>LS: persiste JSON del plan activo
    ST-->>UI: notifica suscriptores
    Note over UI: React re-renderiza via useSyncExternalStore - avance, hitos y disponibles se actualizan
    UI->>SEL: previasParaEstado(db, cod, cursando)
    SEL-->>UI: [Programación I]
    alt faltan previas y la materia no es especial
        UI->>TO: aviso "Para cursar ... te falta: ..." con acción
        TO-->>E: toast con botón "Ver en el árbol"
        E->>UI: (opcional) abre el árbol con foco en la materia
    end
```

## 4.8 Persistencia

- **Claves de `localStorage`:** el progreso de cada plan vive bajo su propia clave (`plan-<id>-v3`); el plan por defecto conserva la clave histórica `plan-uade-v3` para no perder los datos de usuarios de versiones anteriores (ADR-08). El plan activo se guarda aparte (`cmf-plan-activo`).
- **Escrituras:** cada mutación del `Store` crea una **nueva referencia inmutable** de la `DB`, persiste de inmediato y notifica a los suscriptores. No hay estados intermedios sin guardar.
- **Respaldo:** el usuario puede exportar/importar la `DB` completa como JSON legible (CU-09/CU-10), que además funciona como mecanismo manual de traslado entre dispositivos mientras no exista sincronización.
- **Resiliencia:** todo acceso a `localStorage` está protegido (entornos sin storage, modo privado estricto): la aplicación degrada a estado en memoria sin romperse, y el dominio es utilizable fuera del navegador (así corren los tests).

## 4.9 Servicios de soporte

- **Páginas para buscadores:** la app es una sola página que arma todo con JavaScript y muestra el avance de cada uno, así que para Google no hay nada que leer. En el build (`scripts/gen-paginas.mjs`, con la lógica pura en `lib/paginasSeo.ts`) se escribe una página de HTML plano por carrera (`/uade/ingenieria-en-informatica/`: las materias año por año con sus correlativas y lo que habilita cada una), una por universidad y el `sitemap.xml` (avisado en `robots.txt`). Cada una tiene su título, descripción, `canonical` y migas en JSON-LD, dice que no es oficial, y su botón abre la app con `?carrera=<id>`: si es la primera visita, la app arranca en esa carrera (`state/planActivo.ts`). Se arman con los planes del bundle; un plan que solo está en la base no tiene página hasta que entra al repo.
- **PWA:** `manifest.webmanifest`, service worker (`sw.js`), íconos estándar y *maskable*, metadatos Open Graph y dominio propio (`CNAME`). Instalable y utilizable offline.
- **Analítica (opcional y anónima):** una capa propia (`lib/analytics.ts`) desacopla la aplicación del proveedor. Hoy usa Umami (sin cookies, sin datos personales, sin banner de consentimiento); cambiar a Plausible u apagarla es tocar variables de entorno, no código de la app. Se desactiva sola en entornos locales para no ensuciar métricas. Registra eventos de producto (activación, backups, exportes), nunca contenido del usuario.
  - **Quién no cuenta:** además de los entornos locales, un navegador queda afuera con `?no-medir` (`?medir` lo devuelve) y cualquier dispositivo donde entra una cuenta de administración (superadmin o admin de universidad): son quienes prueban en producción, y en diciembre de 2026 eran casi todo lo que medían los eventos de amigos y grupos. La marca es `umami.disabled`, la del propio Umami, así que también calla su script. El pie del menú dice "sin medir".
  - **La puerta de la gente nueva** se mide en la bienvenida: `bienvenida_vista` (una vez por dispositivo) → `bienvenida_google {paso}` o `bienvenida_sin_cuenta` → `bienvenida_cuenta` → `bienvenida_lista {plan, cuenta}`. `primera_materia` y `activado` llevan `plan`, para leer la activación por carrera.
  - **El navegador de una app** (Instagram, TikTok…, `lib/navegadorApp.ts`): quien toca el link de un posteo cae ahí, donde no se puede instalar y lo que marca sin cuenta queda adentro de esa app. La bienvenida y la hoja de instalar le dicen cómo abrirla en Safari (iPhone: el menú de los tres puntos, o copiar el link) o en Chrome (Android: un link `intent://`). `bienvenida_vista` lleva `app` y el botón emite `abrir_afuera {app, desde, como}`.
  - **De dónde llegan:** las páginas por carrera cargan Umami (solo en el dominio de verdad) y su botón emite `pagina_cta`; el link de invitación viaja en el `#`, que no se mide, así que la app emite `invitacion_abierta {tipo, nuevo}`.
  - **Qué se mide en la base y no acá:** cuentas, amistades, grupos, packs y la vuelta de quien tiene cuenta (`progreso.visto_at`). Umami queda para la intención y para quien no tiene cuenta.
  - Los días se cuentan en la hora local (con UTC el día cambiaba a las 21 h).

## 4.10 Decisiones de arquitectura (ADR)

**ADR-01 · Local-first, sin backend.** *(Superado por ADR-09 — se conserva como registro histórico.)*
*Contexto:* los datos son personales y el proyecto debe costar $0 de operar. *Decisión:* toda la lógica y la persistencia viven en el cliente. *Consecuencias:* privacidad total, cero infraestructura y funcionamiento offline; a cambio, no hay sincronización entre dispositivos (mitigado con backup portable) y el "servidor" futuro es una evolución, no un requisito.

**ADR-02 · Modelo de datos normalizado como "la base de datos del mañana".**
*Contexto:* la visión incluye más carreras y universidades, con carga por un rol administrador. *Decisión:* modelar universidad/plan/materia/correlativa/título como entidades normalizadas ya hoy, aunque vivan en TypeScript. *Consecuencias:* agregar una carrera es agregar datos (así se incorporaron la Licenciatura y la Tecnicatura); la migración a una base real no requiere tocar el dominio.

**ADR-03 · Dominio puro, sin React.**
*Contexto:* las reglas de correlatividad y las métricas son lo más delicado del sistema. *Decisión:* el dominio (`Plan`, `Store`, `DB`, `Avance`) es TypeScript puro, sin imports de React ni del DOM. *Consecuencias:* los tests unitarios corren en milisegundos sin navegador y el mismo dominio podría ejecutarse en un servidor. **ADR-13 lo extiende**: el resto de la lógica de negocio siguió el mismo camino y todo el dominio pasó a ser objetos.

**ADR-04 · Store propio con `useSyncExternalStore` en lugar de Redux/Zustand.**
*Contexto:* el estado es un único objeto pequeño con pocas mutaciones. *Decisión:* un store observable propio (~130 líneas) con actualizaciones inmutables, conectado a React con la API nativa. *Consecuencias:* cero dependencias de estado, control total del ciclo persistir→notificar y un punto único donde auditar cada mutación.

**ADR-05 · El aviso de correlativas informa, no bloquea.**
*Contexto:* la realidad académica tiene excepciones (equivalencias, autorizaciones) que la aplicación no puede conocer. *Decisión:* validar y avisar con detalle (qué falta y para qué), pero respetar siempre la decisión del estudiante. *Consecuencias:* la app nunca "se equivoca en contra" del usuario; el costo es tolerar estados formalmente inconsistentes, que el aviso hace visibles.

**ADR-06 · React Flow (@xyflow/react) con layout propio para el árbol.** *(Superado por ADR-10 y después por ADR-20 — se conserva como registro.)*
*Contexto:* el grafo de correlativas es la funcionalidad visual más compleja. *Decisión:* usar React Flow para nodos/aristas/interacción y resolver el posicionamiento (bandas por año, carriles) con un layout propio determinístico. *Consecuencias:* interacción robusta sin reinventar un motor de grafos, y un dibujo que respeta la semántica académica (los años se leen en orden).

**ADR-07 · Analítica sin cookies y agnóstica del proveedor.**
*Contexto:* se necesita entender el uso agregado sin comprometer el principio de privacidad. *Decisión:* proveedores cookieless (Umami/Plausible) detrás de una interfaz propia, configurados por entorno. *Consecuencias:* métricas de producto sin datos personales ni banner de consentimiento, y libertad de cambiar de proveedor sin tocar la aplicación.

**ADR-08 · Compatibilidad con datos de versiones anteriores.**
*Contexto:* la app ya tenía usuarios con progreso guardado cuando se migró de la versión original (HTML autocontenido) a React. *Decisión:* conservar la clave histórica de storage para el plan por defecto. *Consecuencias:* nadie perdió su progreso en la migración; el costo es una asimetría documentada en las claves de storage.

**ADR-09 · Sincronización opcional con Supabase + login de Google.** *(Supersede a ADR-01.)*
*Contexto:* las primeras métricas del lanzamiento (jul-2026) mostraron que el 81 % de los visitantes no marcaba ninguna materia; el análisis del embudo y el feedback directo señalaron la misma causa: sin sincronización, cargar el progreso "se siente efímero" (cambiar de dispositivo lo pierde). El backend dejó de ser una apuesta y pasó a ser respuesta a demanda medida. *Decisión:* incorporar **Supabase** (Postgres gestionado + auth) con **login de Google** como única vía inicial. El modelo remoto es deliberadamente simple: una fila por usuario con todo el progreso en JSON (`user_id`, `data`, `updated_at`), protegida por **Row Level Security** (cada cuenta lee y escribe solo su fila). El cliente sigue siendo local-first: `localStorage` es la fuente inmediata y la caché offline; cada cambio se sube con *debounce*; al iniciar sesión se decide el merge (subir / bajar / nada / **conflicto que resuelve el usuario** — nunca se pisa progreso sin preguntar). Sin credenciales configuradas, toda la capa desaparece y la app queda 100 % local (dev, CI y quien no quiera cuenta). *Consecuencias:* sincronización multi-dispositivo (el pedido n.º 1), la base del futuro panel institucional, y la app sigue completa sin cuenta; a cambio, las notas pasan a ser datos personales almacenados (Ley 25.326) — de ahí el consentimiento explícito previo al primer sincronizado y las páginas de Términos y Privacidad — y aparece el primer costo operativo potencial (free tier de Supabase hoy).

**ADR-10 · Motor de layout del árbol: grilla propia para la malla, ELK para la rama.** *(Supersede el ruteo artesanal de ADR-06. Superado por ADR-20: se conserva como registro.)*
*Contexto:* el ruteo propio por carriles funcionaba en planes chicos, pero en Ingeniería una materia con fan-out alto trenzaba todas sus aristas largas en el mismo canal; parcharlo caso a caso no garantizaba nada para los planes que cargue el futuro rol admin. El uso real dejó además una definición de producto: la malla en reposo se entiende mejor **limpia** (sin flechas), y las correlatividades se consultan tocando una materia. *Decisión:* dos vistas, dos motores. La **malla** es una grilla determinística propia — una fila por cuatrimestre, orden por baricentro, columnas en slots exactos, respiro entre años — **sin aristas**. Al seleccionar una materia, el **modo rama** re-acomoda el subgrafo de su cadena con **elkjs** (`layered` + particiones por índice global de cuatrimestre + ruteo ortogonal + `mergeEdges`), lo encuadra con una animación y desenfoca el resto; el motor garantiza por construcción la separación de aristas que antes se intentaba a mano. Como red de seguridad, **invariantes geométricos en CI**: para cada plan y para la rama de cada materia (~150 layouts) se verifica que ninguna arista atraviese tarjetas ajenas, que no haya verticales de distinto origen pegadas, que todo fluya hacia abajo y que las filas respeten el orden temporal — "quedó mal" es build rojo, también para planes futuros. *Consecuencias:* el caso patológico rinde limpio; como elkjs pesa ~460 KB gz, el árbol completo (ELK + React Flow) vive en un *chunk* diferido que se precalienta en segundo plano — el bundle inicial bajó de 468 a 132 KB gz y el service worker deja el chunk cacheado para offline.

**ADR-10b · La malla en reposo vuelve a mostrar el esqueleto: solo las correlativas cortas.** *(Ajusta la decisión de producto de ADR-10. Superado por ADR-20, que conserva de acá la reducción transitiva.)*
*Contexto:* con la malla completamente limpia, quien abre el árbol ve una grilla ordenada pero **no ve que sea un árbol**: la estructura —el motivo por el que se entra— queda escondida detrás de un clic que no todos descubren. Lo pedía el feedback de los usuarios ("flechas desde un inicio") y lo confirmó el uso: tras el rediseño, las aperturas del árbol por visitante bajaron. Dibujarlas **todas** no es opción: eso era exactamente la trenza que motivó ADR-10. *Decisión:* medido sobre los cuatro planes, **el 83 % de las correlativas salta uno o dos cuatrimestres**; esas son cortas, se rutean por los pasillos que quedan entre filas y no se cruzan con nada, mientras que el 17 % restante —las largas— son las que armaban la trenza. En reposo se dibujan las cortas, tenues; las largas siguen apareciendo solo en modo rama. El ruteo es determinístico sobre la grilla (no hay búsqueda de caminos): baja al pasillo, corre por un carril propio y, si tiene que atravesar una fila, la cruza por un **slot libre** de esa fila o, si no hay, por el pasillo entre columnas, siempre penalizando salirse del tramo que une las dos materias. *Regla dura:* una arista que **no** encuentre paso limpio **no se dibuja** — se prefiere mostrar menos esqueleto antes que volver a ensuciar la malla. *Consecuencias:* la estructura se lee de entrada sin perder la limpieza; los invariantes de CI ahora corren también sobre las aristas de la malla — y verifican las paralelas pegadas en **los dos sentidos**, no solo las verticales: “las flechas se tocan entre sí” es build rojo (RN-14). Los carriles de cada pasillo se reparten por **coloreo de intervalos** (dos horizontales que se solapan nunca comparten carril, las que no se solapan sí, sin gastar alto), y como el alto necesario depende de eso, el ruteo se **planifica antes** de acomodar las filas: cada pasillo crece solo lo que sus carriles piden y el resto queda apretado. Y ambas vistas dibujan la **reducción transitiva** del grafo: los planes declaran muchas correlativas deducibles (Machine Learning I pide Estadística *y* Inferencia, que ya pide Estadística), y dibujarlas obliga a la flecha a rodear la materia del medio — se ve como un lazo — y, si sale del mismo nodo que otra, ELK las fusiona en un tronco compartido que quedaba pintado de dos colores. Sacarlas no pierde información (la dependencia se lee por el camino) y garantiza que ninguna arista salte del "necesitás" al "habilita", con lo cual ningún tronco puede quedar bicolor; los tests verifican las dos cosas.

**ADR-11 · Datos académicos en el backend, con el bundle como snapshot de arranque.** *(Primera etapa del modelo académico en tablas; el registro en módulos TS de §4.5 pasa a ser el piso, no la única fuente.)*
*Contexto:* mientras los planes vivían solo en TypeScript, cargar una carrera exigía un archivo de código y un deploy — o sea, dependía de una sola persona. El modelo de `src/data/model.ts` ya estaba normalizado 1:1 contra tablas justamente para este momento. Lo que hay que resolver no es el modelo, es **de dónde lee la app sin perder nada de lo que ya funciona**: abre sin red (PWA instalada), sin cuenta y sin backend configurado, y ocho módulos hacen `import { PLANES }` de forma sincrónica.
*Decisión:* **snapshot + refresco.** Los planes del repo siguen viajando en el bundle y son el piso. Al importar `data/planes`, `Registro.inicial()` lee de forma **sincrónica** un caché de `localStorage` (bajado en una visita anterior) y, si sirve, ese gana; si no, el bundle. El refresco contra el backend corre **después de que la app pintó**, en idle (`src/state/planesRemoto.ts`), y **solo escribe el caché**: no reemplaza los planes en caliente. La app lee una vista, `plan_publicado`, que devuelve un plan por fila con la forma exacta de `PlanDef` (`security_invoker`, así el RLS del que pregunta decide: desde el navegador solo salen los planes en estado `publicado`). Si el backend dice exactamente lo mismo que el bundle, **no se guarda caché alguno**: el caché existe únicamente cuando el backend diverge del snapshot publicado.
*Alternativas descartadas:* (a) *fetch bloqueante al arrancar* — le agrega latencia al 100 % de las visitas y rompe el offline, por un dato que cambia dos veces al año; (b) *reemplazar los planes en caliente al llegar la respuesta* — un plan que se mueve debajo de un usuario a mitad de sesión es peor que esperar a que vuelva a abrir; (c) *armar el plan en el cliente con cinco consultas* — más viajes y más lugares donde equivocarse que una vista que ya entrega el JSON armado.
*Consecuencias:* cargar una carrera deja de necesitar un deploy. El orden se preserva con columnas `orden` en `plan`, `materia` y `correlativa` (sin eso, el mismo plan podría volver en otro orden y cambiar cómo se dibuja). El dato de red se desconfía: `PlanDef.desde()` valida la forma y **`Validacion` descarta cualquier plan roto antes de que llegue a la UI** — mejor mostrar tres carreras que una con las correlativas en círculo. Las mismas reglas corren en CI, en el editor (no se publica con errores) y en el arranque, una sola implementación. La base refuerza aparte un subconjunto con constraints: la PK compuesta `(plan_id, cod)` y las FKs compuestas de `correlativa` hacen **imposible** una correlativa que apunte a un código inexistente o a otro plan, incluso vía API. Costo: +3 KB gz en el bundle inicial (validador + registro). Y una regla que no se toca: la tabla `progreso` sigue con RLS `user_id = auth.uid()` y ningún rol nuevo la alcanza.

**ADR-12 · Publicar un plan es sacarle una foto: las filas son el borrador.** *(Implementa el borrador/publicado que ADR-11 dejó planteado.)*
*Contexto:* un plan cargado a mano se corrige, y corregirlo lleva un rato. Decisión de producto: mientras el admin edita, **el alumno no puede perder el plan ni ver cambios a medio hacer**, y cuando se publica una versión nueva, quien tenga la app abierta recibe un aviso y decide él cuándo actualizar — nada cambia debajo del mouse de nadie.
*Decisión:* las filas relacionales (`materia`, `correlativa`, `titulo`) son el **borrador** — cómodas para editar, validar y mostrar en la grilla del editor. `publicar_plan()` guarda una **foto** del plan entero (el `PlanDef` en JSON) en `plan_version`, y `plan.version_publicada` apunta a esa foto: es lo único que la vista `plan_publicado` le muestra al alumno. Volver atrás (`revertir_plan()`) mueve el puntero, sin restaurar ni borrar nada, así el borrador sigue donde iba. La función `plan_json()` es la única que arma el JSON, y la usan tanto la foto como la vista, para que no puedan divergir.
*Alternativas descartadas:* (a) *poner el plan en estado `borrador` para editarlo* — se lo saca de la app a los alumnos justo mientras se corrige, peor que el problema que resuelve; (b) *versionar cada tabla con una columna `version` y duplicar filas* — multiplica filas por versión, complica cada consulta y cada FK, y para volver atrás hay que reconstruir a mano lo que una foto ya tiene resuelto; (c) *editar en vivo sin versiones* — una correlativa mal cargada un lunes a las 9 rompe la confianza de un usuario para siempre, y ahora el que carga puede no ser quien programó.
*Consecuencias:* publicar es **un solo UPDATE**, así que no existe el estado "a medio publicar"; deshacer es instantáneo; queda historial con nota de qué cambió y quién publicó. La vista conserva las mismas columnas y tipos, así que **el cliente no cambió ni una línea**. `publicar_plan` es `security definer` (es la única puerta de escritura a `plan_version`) y chequea el permiso en su primera línea; valida en SQL lo estructural — sin materias, materias sin nombre, correlativa que no apunte a un cuatrimestre anterior (lo cual hace **imposible** un ciclo, por construcción), optativas en el grafo, títulos a años inexistentes — y deja el resto de las reglas a `validarPlan()` en el editor, con el descarte del arranque como última red.

**ADR-13 · El dominio entero como objetos, con una única frontera para el dato crudo.** *(Extiende ADR-03, que había dejado el dominio "puro" pero mitad clases y mitad funciones sueltas.)*
*Contexto:* el dominio nació con dos clases (`Plan` y `Store`) y todo lo demás como funciones exportadas sobre objetos planos. Con el editor, los permisos y la sincronización, eso creció a unas 95 funciones sueltas en 16 módulos, y el patrón se repetía: **el primer parámetro era siempre el mismo objeto** — `puedeEditar(perfil, uni)`, `cupoDe(perfil, uni, n)`, `avance(db)`, `nombreDe(db, cod)`, `diffPlanes(publicado, borrador)`. Es el olor clásico de un método disfrazado de función. Peor: las invariantes quedaban repartidas entre funciones que había que llamar en el orden correcto (quitar una materia del borrador exigía acordarse de limpiar sus correlativas **en los dos sentidos**), y nada impedía olvidarse una al agregar la número 17.
*Decisión:* **todo el dominio y la lógica de negocio pasan a clases**, con tres reglas:
1. **El objeto es dueño de sus invariantes.** `Borrador` no expone una lista de correlativas para que otro la limpie: `quitarMateria()` devuelve un `Borrador` nuevo y consistente. `DB` es inmutable y dueña de sus transiciones (`conEstado`, `conNota`, `bajo(espejo)`); el `Store` quedó reducido a *cuándo se guarda y a quién hay que avisarle*.
2. **Las factories `desde()` son la única frontera.** `JSON.parse` devuelve objetos planos, no instancias: todo lo que entra —bundle, vista de Supabase, caché, fila del editor— entra por ahí. Nunca por un `as`.
3. **Construir valida la FORMA; las reglas del dominio las valida `Validacion`.** Si el constructor rechazara los planes rotos, el validador no podría recibir uno para *explicar qué tiene mal*, que es su único trabajo.
*Qué NO se convirtió, y por qué:* los **componentes React** son funciones porque en React 19 un componente de clase no puede usar hooks — y el puente entre el `Store` y React (`useSyncExternalStore`) es uno; convertirlos significaría volver a la API que la propia documentación de React marca como heredada. Los **hooks** (`useDB`, `useSession`, `useSyncEstado`, `useToasts`) igual, por la misma regla del framework. Y `lib/supabase.ts` son 31 líneas de raíz de composición, no dominio. Los **singletons** (`store`, `repo`, `plan`, `toast`) son instancias de clase exportadas: eso *es* orientación a objetos.
*Alternativa descartada:* documentar el split funcional/POO en vez de convertirlo. Se descartó al mirar módulo por módulo: las conversiones no eran un cambio de envoltorio sino mejoras de diseño reales, y varias destaparon duplicación (la lógica de "opt/especial solo si son true" vivía en **tres** lugares que tenían que coincidir con el `jsonb_strip_nulls` de la vista; `filaAPlan` eran 45 líneas que hacían a mano lo que ahora hace `PlanDef.desde`).
*Consecuencias:* 41 clases; el bundle del alumno subió 2,4 KB gz (135,6 → 138,0). `state/admin.ts` recibe su cliente de Supabase **por constructor** y pasó de cero tests a nueve — incluida la regresión del bug de producción del 8-ago, que se había escapado justamente porque ese módulo era intestables con el singleton del módulo. Y quedó una lección con test propio: el refactor destapó dos `JSON.parse(raw) as DB` que el compilador aceptaba y que reventaban recién en el navegador; **en la frontera va la factory, nunca un cast**.

**ADR-14 · Tres roles y nada en el medio.** *(Corrige el modelo de permisos que ADR-11 y ADR-12 habían dejado por acción.)*
*Contexto:* `admin_uni` nació con tres columnas booleanas —`crear`, `editar`, `eliminar`— sobre el supuesto de que una facultad querría repartir esas capacidades entre personas distintas. Con la pantalla en manos de alguien que la usó de verdad, quedó claro que no pasa: **quien carga un plan es quien lo corrige y quien lo publica**. Lo único que las tres casillas lograban era habilitar a alguien **a medias por error** —mirando botones apagados sin saber por qué— y multiplicar los estados que había que probar.
*Decisión:* tres roles, y nada en el medio. **Estudiante** (el rol por defecto de toda cuenta) · **admin de universidad**, que puede todo sobre los planes de las universidades donde está habilitado, hasta el cupo · **superadmin**, único que reparte habilitaciones y cupos. `Habilitacion` se quedó con una sola columna útil, `universidad_id`; `SesionAdmin.puedeEn(uni)` reemplazó a los tres permisos; y `puedeGestionarPermisos` es lo único exclusivo del superadmin. Lo que sigue siendo por universidad es **dónde**, no **qué**: un admin de una facultad no toca los planes de otra, y eso lo garantiza el RLS.
*Alternativas descartadas:* (a) *conservar las columnas "por si acaso"* — un grado de libertad que nadie pidió cuesta permisos mal puestos hoy y ramas de código que nunca se ejercitan; (b) *un rol intermedio "puede editar pero no publicar"* — suena prudente y en la práctica deja el plan a medio corregir esperando a alguien que apruebe, que es exactamente el problema que ADR-12 evita con el borrador.
*Consecuencias:* la matriz de permisos que había que probar se desplomó, y `habilitar_admin` pasó de cinco parámetros a dos (la versión vieja se **dropea**: con las dos vivas, PostgREST tendría dos sobrecargas y no sabría cuál llamar). El cambio se aplicó **expandiendo y contrayendo** (`010` deja las columnas vestigiales, el código las suelta, `011` las borra), y el cupo dejó de ser un permiso para ser lo que siempre fue: un número de la universidad (RN-17).

**ADR-15 · "Cambios sin publicar" se responde comparando contenido, no relojes.**
*Contexto:* la lista de planes marcaba "cambios sin publicar" comparando `plan.actualizado_at` contra `plan.publicado_at`, con dos segundos de tolerancia porque publicar toca la propia fila. Un día los cuatro planes aparecieron con cambios sin que nadie hubiera tocado nada: la migración que publicó la versión 1 de los planes ya cargados hizo `update plan set version_publicada = 1` **sin mover `publicado_at`**, pero ese UPDATE disparó el trigger que **sí** mueve `actualizado_at`. Los cuatro quedaron con un sello posterior al otro para siempre.
*Decisión:* no emparejar los timestamps —eso arregla esos cuatro y deja viva la causa— sino **cambiar la pregunta**. La vista `plan_editable` expone `tiene_cambios` comparando el JSON del borrador contra el JSON de la foto publicada, armados los dos por la **misma** función `plan_json()`. La tolerancia de dos segundos desapareció: era el síntoma de estar comparando relojes.
*Alternativas descartadas:* (a) *un flag `sucio` que muevan los triggers* — es otra inferencia sobre el contenido, con el mismo modo de falla; (b) *calcularlo en el cliente* — obliga a bajar el borrador entero de cada plan para dibujar una etiqueta en una lista.
*Consecuencias:* **dos relojes son una inferencia sobre si el contenido cambió, y cualquier cosa que toque la fila la invalida.** El contenido se compara con el contenido. Queda una diferencia conocida: la comparación en SQL es más estricta que la del cliente, que normaliza los dos lados por `PlanDef.desde` — dos planes cuya foto se guardó antes de que la migración `006` cambiara la forma del JSON pueden avisar de más. Es el lado seguro del error, y se cierra comparando las dos formas clave por clave.

**ADR-16 · Toda la paleta como tokens, porque acá el color *es* el significado.**
*Contexto:* la aplicación declaraba 22 tokens de color y, al mismo tiempo, **104 colores literales** en el cuerpo del CSS (58 distintos) y 37 más en TypeScript. Cambiar la paleta era recorrer cuatro mil líneas, y algunas piezas no se podían cambiar en absoluto sin tocar código: las dos rampas de cuatro pasos del árbol vivían como 24 literales dentro de `TreeView.tsx`.
*Decisión:* **83 tokens y cero literales en el cuerpo**, sin cambiar un solo color. La conversión destapó lo que estaba escondido: `#fff` aparecía 33 veces con **dos significados distintos** —superficie de tarjeta y tinta sobre un fondo saturado—, que ahora son `--card` y `--sobre-color` (es la diferencia que hace o rompe un tema oscuro: la superficie se oscurece, la tinta no); los `rgba()` eran tokens re-tipeados a mano, así que cambiar el token no los alcanzaba, y ahora hay un `--*-rgb` por color porque `rgba()` no acepta un `var()` de color; y `--gold-soft` directamente no existía —se usaba como `var(--gold-soft, rgba(…))` en tres lugares y lo que renderizaba era el *fallback*, encima con dos opacidades distintas—.
*Consecuencias:* la paleta se cambia editando un bloque. Quedan tres literales **a propósito y comentados**: los colores del logo de Google (marca ajena) y el dorado de la insignia de bienvenida, que tiene que coincidir con el favicon y la imagen de Open Graph — imágenes generadas aparte, que no siguen a la paleta. Y queda escrita en el CSS la **restricción de diseño** que cualquier paleta futura tiene que sostener: acá el color no decora, codifica (violeta = necesitás antes · teal = habilita después), así que hacen falta **seis distinciones semánticas y dos rampas de cuatro pasos** que se lean ordenadas y no se confundan entre sí — con cuidado especial con verde y naranja, que son *aprobada* y *cursando* y se confunden con daltonismo (§5.4).

**ADR-17 · La identidad visual se cambia entera, y el costo lo pagó ADR-16.** *(Reemplaza la paleta y las formas de Organic; no toca el dominio. Su paleta y sus tipografías las reemplazó ADR-24.)*
*Contexto:* la identidad de septiembre (*Organic*: crema, terracota, una serif de fantasía hasta en los botones, todo en píldoras) se leía como una plantilla genérica. El problema no era un color: eran la tipografía, las formas y la composición del tablero a la vez.
*Decisión:* el sistema **Libreta** (§5): tinta azul marino como color de marca, un amarillo que solo resalta, una sola familia tipográfica y cuatro radios como tokens. El token `--gold` pasó a llamarse `--tinta` —ya no era dorado desde Organic, y el nombre mentía—, y aparece `--resalta`, que a propósito **no** es el acento: sobre el papel da 1,3:1 y no sirve para texto, foco ni trazo. El glifo de estado y el logo pasaron a ser componentes (`Glifo`, `Logo`) dibujados con trazo, en lugar de caracteres y `<text>` que cada sistema resolvía con su propia fuente.
*Alternativas descartadas:* (a) *recolorear Organic* — cambiaba el tono y dejaba intacto lo que lo hacía genérico; (b) *una capa de estilos encima* — deja el diseño anterior vivo debajo y cada regla nueva compite con una vieja.
*Consecuencias:* la administración, el árbol y la hoja del PDF cambiaron de identidad **casi sin tocar sus reglas**, porque leían tokens: es ADR-16 cobrándose. Lo que hubo que reescribir a mano fue lo que cambió de *forma* (el tablero, las filas, los paneles). `paleta.test.ts` siguió valiendo sin cambios de criterio. Y un costo operativo: los íconos se sirven "caché primero" y no llevan hash, así que el caché del service worker subió de versión para que los dispositivos que ya tenían la app instalada reciban el ícono nuevo.

**ADR-18 · Un grupo ve una foto aparte, nunca `progreso`.**
*Contexto:* el pedido fue "con mis amigas, ver qué tenemos disponible en común para anotarnos". Para responderlo hay que cruzar la situación de varias personas, y hasta acá ningún dato de un estudiante salía de su propia fila: es la promesa de RN-21.
*Decisión:* cada integrante comparte una **foto** aparte, `grupo_miembro.disponibles`: la lista de materias que tiene disponibles para cursar, con código, universidad y nombre, y nada más. La arma **su propia app** (`listaParaCompartir`) con las mismas reglas de RN-06 —de todas sus carreras—, la sube solo si cambió (`mismaLista`) y la mantiene al día al entrar, con cada cambio y al abrir el panel. El cruce (`enComun`) corre en el cliente. El RLS deja leer las filas de un grupo solo a quien está en él (`es_miembro`, `security definer` para que la política no se llame a sí misma); no hay política de `INSERT`: crear, sumarse y salir son funciones `security definer`, porque para sumarte tenés que encontrar un grupo que todavía no podés leer. Y el permiso de escritura es **por columna**: cada una puede actualizar su nombre, sus carreras y su lista, no a qué grupo pertenece. El año y el cuatrimestre de cada materia **no viajan**: cada una los ve desde su plan, porque la misma materia cae en lugares distintos en carreras distintas.
*Alternativas descartadas:* (a) *abrir `progreso` a "los de mi grupo"* — más corto, y habría mandado las notas y el avance entero de todas a todas; (b) *calcular el cruce en SQL* — obliga a la base a entender planes y correlativas, que viven validados en el cliente (ADR-11).
*Consecuencias:* RN-21 sigue en pie sin excepciones: `progreso` no se tocó. Salir del grupo borra la foto. Límites en la base (10 grupos por persona, 15 personas por grupo, 200 materias por lista) frenan que alguien junte listas ajenas a lo loco. El panel es un chunk diferido, como el árbol. 18 chequeos de RLS en `013-verificar-grupos.sql`.

**ADR-19 · Dar de alta un plan es pegar el PDF, y se lee en el cliente.**
*Contexto:* la primera versión del alta pedía carrera, código y año y dejaba un plan vacío; las ~40 materias se cargaban después, de a una, en la grilla del editor. Quien carga un plan ya tiene la lista: en el PDF de la facultad.
*Decisión:* un alta en tres pasos (carrera · materias · correlativas) donde las materias y las correlativas **se pegan**. La lectura (`altaPlan.ts`) es una función pura y tolerante: los encabezados de año y cuatrimestre ordenan lo que viene abajo, el código puede ir adelante o entre paréntesis, las optativas se reconocen por el nombre, y lo que no parece una materia se descarta y se muestra aparte. Las correlativas se emparejan por código o por nombre normalizado, y las imposibles (previa en el mismo cuatrimestre o después, optativa, o la misma materia) **no se cargan** (RN-23): es la regla del editor, así que el alta no puede producir algo que el editor rechazaría. Se guarda con inserts directos —el plan, las materias en lote, las correlativas en lote— bajo las mismas políticas de RLS que el editor, y se abre el editor.
*Alternativas descartadas:* (a) *importar un PDF* — cada facultad arma el suyo distinto y un lector de PDF pesa más que el resto de la administración; copiar y pegar ya saca el texto; (b) *leer en el servidor* — no hay servidor propio, y una función en la base no puede mostrar mientras se escribe qué entendió.
*Consecuencias:* no hizo falta ninguna migración ni permiso nuevo. La duración del plan es solo de la interfaz (los años salen de las materias) y no existe régimen anual: `materia.cuatri` admite 1 y 2. Si algo falla después de crear el plan, el alta no lo vuelve a crear: ofrece abrir el editor.

**ADR-20 · El árbol es una línea de tiempo, y su plano es una cuenta.** *(Supersede ADR-06, ADR-10 y ADR-10b.)*
*Contexto:* el árbol de ADR-10 tenía dos vistas y dos motores: la malla en una grilla propia y, al elegir una materia, el **modo rama**, que re-acomodaba su cadena con ELK y la encuadraba con una animación. Funcionaba, pero la cadena **se movía**: la materia elegida dejaba de estar donde la habías visto, y volver a la malla era otro salto. Y el costo era grande: elkjs y React Flow sumaban ~506 KB gz en el chunk del árbol.
*Decisión:* con el rediseño de septiembre, el árbol pasa a ser una **línea de tiempo horizontal**: una columna por cuatrimestre, bandas por año, y las correlativas como curvas que van siempre hacia la derecha. La cadena **no viaja: se resalta en el lugar** —naranja lo que necesita, verde lo que habilita, el resto apagado—, al pasar el mouse o al tocar, y un clic la fija. Con eso no hace falta motor de layout: la posición de cada materia sale de una cuenta con su índice (`planoDe` en `arbolPlano.ts`), pura, sincrónica y determinista; el zoom es un `transform` con scroll. De ADR-10b se conserva la **reducción transitiva** (no se dibujan las correlativas que se deducen de otras), con el mismo código. Y el color dejó de tener cuatro pasos por profundidad: uno por sentido, porque la distancia ya la dice la geometría (más lejos en la cadena es más columnas de distancia).
*Alternativas descartadas:* (a) *quedarse con ELK solo para la rama* — mantiene el peso y el salto, que eran los dos problemas; (b) *un lienzo de terceros sin ELK* — React Flow resolvía pan y zoom, que con un `transform` y el scroll del navegador son unas pocas líneas.
*Consecuencias:* el chunk del árbol pasó de ~506 KB gz a ~5 KB gz, y el bundle inicial de la app quedó en ~134 KB gz. Los invariantes de CI se simplificaron a lo que el plano promete (columnas, sin solapamientos, aristas hacia la derecha, reducción sin pérdida de alcance), y los del ruteo dejaron de hacer falta porque ya no hay ruteo. El teléfono tiene su propio armado —abre con un zoom que llena el ancho, chips de año y una ficha que flota sin achicar el lienzo—, cuidado por e2e. El editor de planes usa el mismo árbol en **modo edición** para cargar correlativas.
**ADR-21 · Un cambio de privacidad se acepta con una franja, no con un muro.**
*Contexto:* para el panel institucional, la Política de Privacidad suma las estadísticas anónimas para universidades (RN-24). La política anterior prometía volver a pedir consentimiento ante un cambio sustancial, y `Consentimiento` ya guardaba la versión aceptada, pero nada la miraba: el gate solo preguntaba si había *algún* consentimiento.
*Decisión:* subir `Consentimiento.VERSION` a `2026-12-03` y pedírsela a quien ya tenía cuenta con `PrivacidadAviso`, una franja callada que **no corta el sync**: aceptar registra la versión nueva y la sube; cerrarla es un "no" y la cuenta queda afuera de las estadísticas. Quien entra por primera vez la acepta en el modal de siempre. El registro que gana, al fusionar o al bajar, es el **aceptado último** (`Consentimiento.masNuevo`): si no, un dispositivo con la versión vieja pisaría la nueva.
*Alternativa descartada:* re-pedir con el modal y pausar el sync hasta aceptar — cumple igual, pero le corta la sincronización a quien no quiere participar, y lo nuevo no hace falta para sincronizar.
*Consecuencias:* las vistas agregadas del futuro panel tienen que filtrar por `data->consentimiento->>version >= '2026-12-03'` y aplicar el mínimo de 5 personas por corte. Sin cuenta no hay nada que filtrar: nunca sale del dispositivo.

**ADR-22 · Los amigos son de a dos, y se agregan solo con un código.**
*Contexto:* los grupos (ADR-18) resuelven "qué cursamos los cinco", pero no "qué puede cursar mi amiga", que es la pregunta de todos los días, ni dejan ver quién es quién (el mail). Y la app tiene que seguir siendo íntima: nada de buscadores ni de perfiles públicos.
*Decisión:* tres tablas aparte. `amigo_lista` es la foto de cada uno —la misma que comparte un grupo, armada por `listaParaCompartir`—, una sola por persona. `amigo_codigo` es su código personal, que solo ve su dueño. `amistad` es la relación de a dos (`de` pide, `para` acepta), `pendiente` o `aceptada`. Las tres tienen RLS de "lo tuyo"; **nadie lee la lista de otro con un `SELECT`**: lo que ves sale de `mis_amigos()`, una función `security definer` que decide por estado —de un amigo, nombre, mail, carrera y lista; de quien te pidió, nombre y mail; de a quien le pediste, solo el nombre—. El mail se lee en el momento de `auth.users`, no se copia: si la cuenta cambia de mail, cambia también acá. Pedir, responder, quitar y cambiar el código son funciones; si las dos se pidieron, la segunda acepta la primera. En el plan, `companerosPorMateria` junta amigos y grupos (cada persona una vez) y `Companeros` dibuja los círculos.
*Alternativas descartadas:* (a) *buscar por mail o por nombre* — abre la puerta a encontrar a cualquiera, que es justo lo que no queremos; (b) *una lista por amistad* — duplicaría la foto por cada amigo y obligaría a subirla N veces; (c) *amigos como un grupo de dos* — los grupos no muestran el mail ni tienen solicitud que aceptar, y mezclarlos complicaría las dos reglas.
*Consecuencias:* RN-21 sigue en pie: `progreso` no se tocó. Quitar a alguien borra la fila de `amistad` y con eso corta todo en los dos sentidos. Límites en la base (200 amistades y solicitudes, 30 enviadas sin responder) frenan que alguien junte listas ajenas a lo loco. 23 chequeos de RLS en `015-verificar-amigos.sql`. Lo compartido con amigos queda **afuera** de las estadísticas (RN-24).
*Revisión (6-dic-2026, 028):* en el plan no alcanzaba con «puede cursarla»: había que distinguir a quien **ya la está cursando**. `amigo_lista` suma `cursando` (la misma forma que `disponibles`, armada por `cursandoParaCompartir`), y `mis_amigos()` la devuelve al final solo de amigos aceptados **y solo si esa persona aceptó la Privacidad 2026-12-06** (la lee de `progreso`, sin exponer nada más de ahí). Es un dato nuevo que se comparte solo, así que va con dos llaves: la app no lo sube sin esa aceptación (`Consentimiento.aceptoDesde`) y la base no lo devuelve. Los grupos siguen viendo solo la lista de disponibles. *Descartado:* deducirlo de los packs (solo dice en qué te inscribiste, no qué estás cursando, y lo carga poca gente).

**ADR-23 · Del pack de otro, solo el número; y la foto se lee, no se copia.**
*Contexto:* en la inscripción de UADE lo primero que se habilita es el **pack** (un número, como `1478`, por carrera, año académico y turno), y después las materias sueltas con su «Curso». Para ponerse de acuerdo hace falta saber a cuál se anota cada amiga; y para la próxima persona de la carrera sirve saber qué números existen. La consigna de producto fue que quien no es amigo vea **solo el número**: ni quién, ni cuántos. Además, se pidió mostrar la foto de Google de cada persona.
*Decisión:* `pack_eleccion`, una fila por cuenta, plan y cuatrimestre, con RLS de "lo tuyo". Lo de los demás sale de dos funciones `security definer`: `packs_conocidos(plan, ciclo, período)` devuelve **año y número, con `distinct`** —no hay columna por la que filtrar a alguien ni una cantidad que contar—, y `packs_de_mis_amigos()` devuelve el pack, con quién es, solo de amistades aceptadas. Los grupos no ven packs. El período por defecto sale de la fecha (`periodoDeInscripcion`) y se puede cambiar. La foto viene de `auth.users.raw_user_meta_data.avatar_url`, leída en el momento por `mis_amigos()` y `fotos_de_mis_grupos()`, **solo si es https** (y el cliente vuelve a validarla con `fotoValida`). En los grupos, solo de quien aceptó la Privacidad 2026-12-03: la política promete que un cambio se aplica a tu cuenta solo si lo aceptás, y quien se sumó antes no aceptó mostrar su foto.
*Alternativas descartadas:* (a) *contar personas por pack* — es justo lo que se pidió no mostrar, y en un pack de 12 vacantes un conteo dice mucho; (b) *guardar la descripción* (`3T1621B`) — no es lo que se dicen entre ellas; (c) *copiar la foto a nuestras tablas* — quedaría vieja y sería un dato más que borrar.
*Consecuencias:* RN-21 sigue en pie: `progreso` no se tocó (la función de fotos lee de ahí solo la versión del consentimiento). Las comisiones por materia («Curso») esperan a tener la pantalla de inscripción a materias sueltas. 24 chequeos en `017-verificar-packs-y-fotos.sql`.
*Revisión (5-dic, `019-pack-anual-y-materias.sql`):* el pack es **anual**, no por cuatrimestre: la fila pasa a ser una por cuenta, plan y **ciclo** (sale `periodo`; si alguien tenía dos, queda la del 1°), y `packs_conocidos(plan, ciclo)` pierde el período. Como casi nadie cursa el pack entero, la fila suma `materias`, los códigos en los que quedó ese año (hasta 30, con la forma de un código). Los amigos aceptados la ven por `packs_de_mis_amigos()`; `packs_conocidos()` sigue devolviendo solo año y número. Marcar «cursando» las del 1° cuatrimestre es una opción **del cliente** (`paraMarcarCursando`) que escribe en el plan como un toque a mano, con deshacer: la base no toca `progreso`. Una sola migración y no expandir → contraer: había una fila cargada. 30 chequeos en `020-verificar-pack-anual.sql`, que reemplaza a la 017.
*Revisión (6-dic, `027-clase-por-materia.sql`):* «así como el pack tiene su código, el número de clase define a qué materia te inscribís». Llegan las comisiones que esta decisión había dejado para después: la fila suma `clases jsonb`, un objeto `{código de materia → número de clase}`, opcional por materia. Se eligió un objeto y no una lista paralela a `materias` porque así una versión vieja de la app, que guarda `materias` sin saber de clases, no choca con un chequeo de largos iguales (el upsert no manda la columna y no la pisa); que cada clave esté en `materias` lo cuida el cliente (`normalizarClases`), y la base, la forma (`clases_validas`: hasta 30, clave con forma de código, número de 1 a 12 letras, dígitos, `.` o `-`, porque no sabemos si en UADE es siempre un número). Quién ve qué no cambia: los amigos aceptados, por `packs_de_mis_amigos()`; `packs_conocidos()` sigue sin materias ni clases. En la tarjeta de un amigo, «Misma clase en …» (`mismaClase`: la materia en las dos listas y el mismo número). 37 chequeos en la 020 (el 22, que usaba el código de grupo cerrado por la 023, ahora suma a caro directo).

**ADR-24 · La identidad vuelve a la original, como un tema.** *(Reemplaza la paleta y las tipografías de ADR-17; conserva su estructura.)*
*Contexto:* una respuesta de la encuesta (5-dic-2026) pidió volver "a la UI anterior: la fuente, los colores, las formas", y Luz decidió que la identidad de julio es la propia de la app. Pero lo mejorado desde entonces (el titular en positivo, el mapa por año, el árbol en el medio, los colores de estado medidos) no tenía que volver atrás.
*Decisión:* un **tema**, `src/styles/tema-original.css`, que redefine los tokens sobre `:root[data-tema='original']` (crema, tinta marrón, dorado, Fraunces en `--display`, radios más grandes) y cambia de forma solo las piezas que lo necesitan. `Root` pone `data-tema` en `<html>`, arriba de la app y de la administración. El logo tiene tokens propios (`--logo-fondo`, `--logo-trazo`) y no cambia con el tema. La imagen de compartir (`og.png`) se genera con el CSS real de los dos archivos, así no puede quedar de otra identidad.
*Alternativas descartadas:* (a) *revertir los commits de noviembre*: se llevaba la estructura nueva; (b) *reescribir `global.css`*: borraba Libreta, que como tema base sigue sirviendo para un futuro selector de temas.
*Consecuencias:* `paleta.test.ts` sigue midiendo los colores de estado, que no cambiaron. El caché del service worker subió a `cmf-v3` para que lo instalado reciba el manifest (el nombre «Cuánto me falta», sin signos) y la imagen nuevos.

## 4.11 Evolución futura (técnica)

La arquitectura deja preparado el camino sin hipotecar el presente:

- **Backend y sincronización:** ✅ primera etapa hecha (ADR-09): auth con Google y sync del progreso vía Supabase. ✅ segunda etapa hecha (ADR-11): el modelo académico normalizado (§4.5) vive en tablas y la app lo lee con snapshot + refresco.
- **Rol administrador:** ✅ hecho. Los tres perfiles (ADR-14) con sus políticas de escritura, y la administración en `#admin` —lista de planes, editor de estructura, correlativas sobre el árbol, títulos, revisar y publicar con versiones (ADR-12), y *Permisos y cupos*, donde el superadmin da de alta instituciones, habilita administradores y fija cupos—. El alta de un plan se hace pegando el listado del PDF (ADR-19). **Cargar una carrera ya no necesita ni código ni deploy.** Lo que queda abierto no es técnico: la prueba de que lo puede hacer alguien más, con una universidad ajena y cronometrado (Gate C).
- **Más planes y universidades:** ya soportado por datos; el selector de carrera y el registro de planes están diseñados para N planes de M universidades.
- **Panel agregado para la institución:** diseñado y **deliberadamente no construido** todavía. Cuando llegue, lee **vistas agregadas** con un mínimo de 5 estudiantes por corte y no toca `progreso`: si el camino a un dato individual no existe, no puede abrirse por error (RN-21).
