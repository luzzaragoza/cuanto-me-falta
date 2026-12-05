# Skills: cómo se construyen, se usan, se miden y se mejoran

Una **skill** es una carpeta con un `SKILL.md` que le enseña a un agente (Claude Code) a hacer bien un trabajo concreto de este repo, siempre igual. Esta forma de trabajar está tomada del artículo de Uber Engineering *How Uber Evals 1 Million Agent Skill Invocations a Month* (dic-2026) y adaptada a un proyecto de una persona: cinco etapas en ciclo, donde lo que se aprende usándolas vuelve como arreglos revisados.

```mermaid
flowchart LR
  B[1 · Construir] --> R[2 · Usar] --> M[3 · Medir] --> E[4 · Evaluar] --> I[5 · Mejorar]
  I -- "lo que pasó de verdad → arreglos revisados" --> B
```

## Las skills del repo

| Skill | Para qué | Cuándo |
|---|---|---|
| [`publicar`](../.claude/skills/publicar/SKILL.md) | Llevar un cambio a cuantomefalta.app y comprobar que está online | "mergeá", "subilo", "mergea to2" |
| [`probar-pantallas`](../.claude/skills/probar-pantallas/SKILL.md) | Capturas en compu, ventana achicada y celu, con datos de mentira | Todo cambio visual, "mostrame cómo queda" |
| [`papercut`](../.claude/skills/papercut/SKILL.md) | Anotar un tropiezo con la forma de trabajar para arreglarlo de raíz | Cuando un agente se encuentra esquivando algo |

Las skills de estudio de Luz (apuntes, tutorías) viven en su cuenta de claude.ai, no acá, y siguen el mismo ciclo. La skill `taller-skills` de la cuenta guía cada etapa en cualquiera de las dos.

## 1 · Construir

Cada skill es una carpeta en `.claude/skills/<nombre>/`:

```
publicar/
  SKILL.md        el encabezado (name, description, metadata.version) y los pasos
  spec.md         la intención: objetivo, salidas, obligatorio, prohibido, dónde corre
  scripts/        lo que nunca cambia, como código (el agente lo corre, no lo razona)
  references/     detalle que se lee solo cuando un paso lo pide
  evals/casos.md  casos fijos, reales y de la autora
```

El agente la carga en tres tiempos, así tener muchas skills no cuesta casi nada:

| Parte | Cuándo se carga | Tamaño guía |
|---|---|---|
| `name` + `description` | Siempre: con esto decide si la usa | ~100 tokens |
| El cuerpo de `SKILL.md` | Cuando la usa | < 500 líneas, ~5.000 tokens |
| `scripts/`, `references/` | Solo en el paso que los necesita | sin límite |

Se empieza por el **spec**: los modelos cambian rápido y la intención no. Si un modelo nuevo lee distinto las instrucciones, se reescribe el `SKILL.md` desde el spec.

Las reglas que hacen buena una skill son chequeos que pasan o fallan: `npm run lint:skills` ([`scripts/lint-skills.mjs`](../scripts/lint-skills.mjs)) corre en CI en cada PR. Pide:

- la `description` dice **cuándo** usarla;
- **pasos numerados**, cada uno con un objetivo y cómo verificarlo;
- una tabla **"Si algo falla"** con arreglos concretos ("probá de nuevo" no cuenta);
- `spec.md` y `evals/casos.md`;
- que exista todo archivo que se nombra.

Avisa (sin hacer fallar) si el cuerpo pasa de ~5.000 tokens o si falta la versión.

**Código antes que modelo:** lo que siempre se hace igual (esperar checks, mergear, levantar el servidor de prueba, verificar el sitio) va en un script. Es más barato, más rápido y más confiable que dejar que el modelo lea cada respuesta.

## 2 · Usar

Claude Code carga solo las skills de `.claude/skills/` en cualquier sesión de este repo, en la nube o en la compu, porque están commiteadas. El resto de `.claude/` (la configuración local) sigue fuera del repo. No hace falta nombrarlas: la `description` hace que el agente las elija. También se pueden pedir con `/publicar`.

## 3 · Medir

`node scripts/medir-skills.mjs` ([código](../scripts/medir-skills.mjs)) junta:

- **usos por versión**, de la línea `Skills: publicar@1, probar-pantallas@1` que la skill `publicar` pone en cada PR;
- **cuánto tarda un PR** desde que se abre hasta el merge (para comparar versiones de `publicar`);
- **papercuts por skill y estado**, de [`docs/skills/papercuts.md`](skills/papercuts.md).

No se guarda el texto de las conversaciones ni contenido de archivos: solo qué skill, qué versión y cómo terminó.

## 4 · Evaluar

Cada skill tiene `evals/casos.md` con tres tipos de casos (el reparto de Uber es 5/80/15):

- **Fijos** (pocos): entrada fija y salida esperada, sin depender del modelo. Por ejemplo, correr un script contra un commit conocido.
- **Reales** (la mayoría): pedidos reales de Luz, con la **trayectoria** esperada. Lo que se juzga es si el agente usó los pasos y herramientas correctos en el orden correcto, no solo el resultado. Cada caso dice cuándo cuenta como falla.
- **De la autora**: los juzga Luz (¿el mensaje alcanza? ¿las capturas sirven para decidir?).

Cómo correr una evaluación:

1. Pedile a un agente "evaluá la skill X" (skill `taller-skills`). Corre cada caso real en un subagente con la skill y anota la trayectoria contra la esperada.
2. **Con y sin** (ablación): los mismos pedidos se corren una vez con la skill y otra sin. Un juez que no sabe cuál es cuál elige la mejor respuesta. Si la skill no gana, sobra o hay que achicarla: con modelos mejores, más palabras a veces empeoran el resultado.
3. El resultado queda en `docs/skills/evals/<skill>-<fecha>.md` y se commitea con el cambio que motivó.

Un caso que pasa siempre no es necesariamente bueno: Uber encontró más útiles los que pasan entre 70% y 90% de las veces, porque los que pasan siempre suelen no detectar cambios.

## 5 · Mejorar

Las mejoras salen de tres lugares:

1. **Papercuts**: los agentes anotan sus tropiezos con la skill `papercut` en [`docs/skills/papercuts.md`](skills/papercuts.md). Cada uno dice qué se intentó, qué pasó, qué lo arreglaría y cómo se esquivó.
2. **Lo que Luz corrige**: si tuvo que corregir algo que una skill hizo ("eso no", "te dije que…"), ese pedido se vuelve un caso real en sus evals.
3. **La medición**: una skill que no se usa, que tarda cada vez más o que junta papercuts.

El arreglo sigue siempre el mismo camino:

1. agruparlo;
2. encontrar la causa;
3. cambiar la skill y subirle `metadata.version`;
4. correr `npm run lint:skills` y sus evals;
5. Luz lo aprueba;
6. se publica (skill `publicar`);
7. el papercut queda **arreglado (#PR)**.

En la versión siguiente, la medición muestra si mejoró.

Una skill también puede **retirarse**: si la evaluación con y sin muestra que el modelo ya lo hace igual de bien solo, se borra y queda anotado por qué.
