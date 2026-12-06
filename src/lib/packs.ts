// Lógica PURA de los packs de inscripción (sin Supabase, sin React). El orquestador
// vive en `state/packs.ts`; la base, en `supabase/016-packs-y-fotos.sql` y la 019.
//
// Un pack es lo primero que se habilita en la inscripción de UADE: un número (por
// ejemplo 1478) para una carrera, un año académico y un turno. Es ANUAL: se elige una
// vez por ciclo lectivo. Como todos se bajan de alguna materia del pack y se anotan a
// mano en otras, cada uno dice también en qué materias se inscribió y, si quiere, en qué
// CLASE de cada una (el número de clase dice en cuál de las comisiones de esa materia
// quedó: 027). Sus amigos ven todo con su nombre; el resto de la carrera, SOLO el número
// del pack.

/**
 * El ciclo lectivo de la inscripción que viene, según la fecha: de agosto en adelante
 * ya se piensa en el año que viene; antes, en el que corre. Es solo lo que se muestra
 * primero: el selector deja elegir el otro.
 */
export function cicloDeInscripcion(hoy: Date): number {
  const anio = hoy.getFullYear()
  return hoy.getMonth() + 1 >= 8 ? anio + 1 : anio
}

/** Los dos ciclos que se pueden mirar: el que corre y el que viene. */
export function ciclosParaElegir(hoy: Date): [number, number] {
  const anio = hoy.getFullYear()
  return [anio, anio + 1]
}

/** "3° año", como `textoUbicacion`. */
export function textoAnio(n: number): string {
  return `${n}° año`
}

export const MAX_DIGITOS_PACK = 8

/** " 01478 " → "1478". Lo que no es un número de pack (letras, vacío, muy largo) → null. */
export function normalizarPack(texto: string): string | null {
  const t = texto.replace(/\s+/g, '')
  if (!/^\d+$/.test(t)) return null
  const sinCeros = t.replace(/^0+(?=\d)/, '')
  return sinCeros.length <= MAX_DIGITOS_PACK ? sinCeros : null
}

/** El año académico que más se repite entre tus materias disponibles (empate: el menor). */
export function anioSugerido(anios: readonly number[]): number {
  if (!anios.length) return 1
  const veces = new Map<number, number>()
  for (const a of anios) veces.set(a, (veces.get(a) ?? 0) + 1)
  return [...veces].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0]
}

export const MAX_MATERIAS = 30
const COD_MATERIA = /^[A-Za-z0-9._-]{1,20}$/

/** Lo que llega de la red o de un formulario → códigos válidos, sin repetir, hasta 30. */
export function normalizarMaterias(cods: unknown): string[] {
  if (!Array.isArray(cods)) return []
  const out: string[] = []
  for (const c of cods) {
    if (typeof c === 'string' && COD_MATERIA.test(c) && !out.includes(c)) out.push(c)
    if (out.length === MAX_MATERIAS) break
  }
  return out
}

export const MAX_CARACTERES_CLASE = 12

// y no `Object.hasOwn`: iOS 15.0-15.3 no lo tiene
const tiene = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)

/**
 * " 1234 " → "1234"; "a-12" → "A-12". No sabemos todavía si en UADE es siempre un número,
 * así que entran letras, dígitos, `.` y `-` (como en la base, `clases_validas`). Lo que no
 * tiene esa forma, o está vacío → null.
 */
export function normalizarClase(texto: string): string | null {
  const t = texto.replace(/\s+/g, '').toUpperCase()
  return /^[A-Z0-9.-]+$/.test(t) && t.length <= MAX_CARACTERES_CLASE ? t : null
}

/** Código de materia → número de clase. Solo las materias que tienen uno. */
export type Clases = Readonly<Record<string, string>>

/**
 * Lo que llega de la red o de un formulario → las clases de ESAS materias, con forma
 * válida. La clase de una materia que ya no está en la lista se va con ella.
 */
export function normalizarClases(j: unknown, materias: readonly string[]): Record<string, string> {
  if (typeof j !== 'object' || j === null || Array.isArray(j)) return {}
  const o = j as Record<string, unknown>
  const out: [string, string][] = []
  for (const c of materias) {
    if (!tiene(o, c)) continue
    const v = o[c]
    const clase = typeof v === 'string' ? normalizarClase(v) : null
    if (clase) out.push([c, clase])
  }
  // fromEntries y no `out[c] = …`: una clave como `__proto__` queda como dato
  return Object.fromEntries(out)
}

/** A qué pack se anota alguien (vos o un amigo) en un plan y un ciclo, y en qué materias se inscribió. */
export class PackElegido {
  readonly userId: string
  readonly planId: string
  readonly ciclo: number
  readonly anio: number
  readonly pack: string
  /** Códigos de materias del mismo plan. Vacío = todavía no dijo en cuáles se inscribió. */
  readonly materias: readonly string[]
  /** El número de clase de las materias que lo tienen cargado (solo de `materias`). */
  readonly clases: Clases

  constructor(
    userId: string,
    planId: string,
    ciclo: number,
    anio: number,
    pack: string,
    materias: readonly string[] = [],
    clases: Clases = {},
  ) {
    this.userId = userId
    this.planId = planId
    this.ciclo = ciclo
    this.anio = anio
    this.pack = pack
    this.materias = materias
    this.clases = normalizarClases(clases, materias)
  }

  /** El número de clase de una materia, si lo cargó. */
  clase(cod: string): string | undefined {
    return tiene(this.clases, cod) ? this.clases[cod] : undefined
  }

  /** Dato de red: entra por acá y no por un cast. Lo que no tiene forma, se descarta. */
  static desde(j: unknown): PackElegido | null {
    if (typeof j !== 'object' || j === null) return null
    const o = j as Record<string, unknown>
    const ciclo = Number(o.ciclo)
    const anio = Number(o.anio)
    if (typeof o.user_id !== 'string' || typeof o.plan_id !== 'string') return null
    if (!Number.isInteger(ciclo)) return null
    if (!Number.isInteger(anio) || anio < 1) return null
    const pack = typeof o.pack === 'string' ? normalizarPack(o.pack) : null
    if (!pack) return null
    const materias = normalizarMaterias(o.materias)
    return new PackElegido(o.user_id, o.plan_id, ciclo, anio, pack, materias, normalizarClases(o.clases, materias))
  }
}

/** Lo mínimo de una materia del plan que necesita esta lógica. */
export interface MateriaDelPack {
  cod: string
  anio: number
  /** 1 o 2; una anual (0) arranca con el 1° */
  cuatri: number
  opt?: boolean
}

/**
 * De qué cuatrimestre se pregunta "¿en qué materias te inscribiste?" (5-dic: "que pregunte
 * solo este cuatri y que vuelva a preguntar cuando empiece el próximo"). Hasta junio del
 * ciclo, por el 1°; desde el 1 de julio (y si el ciclo ya pasó), por el 2°.
 */
export function cuatriDePregunta(hoy: Date, ciclo: number): 1 | 2 {
  const anio = hoy.getFullYear()
  return anio > ciclo || (anio === ciclo && hoy.getMonth() + 1 >= 7) ? 2 : 1
}

/** En qué cuatrimestre se elige una materia: las anuales (0) se eligen con las del 1°. */
export function cuatriDe(m: MateriaDelPack | undefined): 1 | 2 {
  return m?.cuatri === 2 ? 2 : 1
}

/**
 * Con qué materias arranca la lista al elegir un pack: las de ese año y ese cuatrimestre
 * del plan que todavía no aprobaste (ni tenés para final). Las optativas no: no sabemos cuál.
 */
export function materiasDelPack(
  materias: readonly MateriaDelPack[],
  anio: number,
  cuatri: 1 | 2,
  estado: (cod: string) => string,
): string[] {
  return materias
    .filter((m) => m.anio === anio && !m.opt && cuatriDe(m) === cuatri)
    .filter((m) => estado(m.cod) === 'pendiente' || estado(m.cod) === 'cursando')
    .map((m) => m.cod)
}

/**
 * Las que se marcan "cursando" al guardar, si dejás tildada la opción: las de ese
 * cuatrimestre de tu lista que están pendientes. Lo que ya aprobaste o tenés para final
 * no se pisa.
 */
export function paraMarcarCursando(
  cods: readonly string[],
  cuatri: 1 | 2,
  materia: (cod: string) => MateriaDelPack | undefined,
  estado: (cod: string) => string,
): string[] {
  return cods.filter((c) => {
    const m = materia(c)
    return m !== undefined && cuatriDe(m) === cuatri && estado(c) === 'pendiente'
  })
}

/**
 * Al guardar las de un cuatrimestre, las del otro se conservan: la fila del pack es una
 * sola para el año. Primero las del 1°, después las del 2°.
 */
export function juntarCuatris(
  guardadas: readonly string[],
  cuatri: 1 | 2,
  elegidas: readonly string[],
  materia: (cod: string) => MateriaDelPack | undefined,
): string[] {
  const otras = guardadas.filter((c) => cuatriDe(materia(c)) !== cuatri && !elegidas.includes(c))
  return cuatri === 1 ? [...elegidas, ...otras] : [...otras, ...elegidas]
}

/** Las materias que dos listas tienen en común, en el orden de la primera. */
export function materiasEnComun(a: readonly string[], b: readonly string[]): string[] {
  const otras = new Set(b)
  return a.filter((c) => otras.has(c))
}

/**
 * Las materias en las que dos están en la MISMA clase: las que tienen los dos, con el
 * mismo número cargado. En el orden de la primera.
 */
export function mismaClase(a: PackElegido, b: PackElegido): string[] {
  return materiasEnComun(a.materias, b.materias).filter((c) => {
    const x = a.clase(c)
    return x !== undefined && x === b.clase(c)
  })
}

/**
 * Las materias que dos van a cursar JUNTOS: no alcanza con anotarse en la misma materia,
 * porque el pack decide la comisión (6-dic: "me dice que Max está conmigo en otras
 * materias pero no es así, él se inscribió a otro pack diferente"). Cuentan:
 *   · las que tienen los dos con el mismo número de clase (es la comisión, sea cual sea
 *     el pack);
 *   · si alguno no cargó la clase, las del MISMO pack.
 * Con números de clase distintos, no, aunque sea el mismo pack. Solo del mismo plan y del
 * mismo año lectivo. En el orden de la primera.
 */
export function cursanJuntos(a: PackElegido, b: PackElegido): string[] {
  if (a.planId !== b.planId || a.ciclo !== b.ciclo) return []
  return materiasEnComun(a.materias, b.materias).filter((c) => {
    const x = a.clase(c)
    const y = b.clase(c)
    if (x !== undefined && y !== undefined) return x === y
    return a.pack === b.pack
  })
}

/** Los números que cargó la carrera, por año académico. Sin nombres ni cantidades. */
export interface PacksDelAnio {
  anio: number
  packs: string[]
}

export function agruparPorAnio(filas: readonly unknown[]): PacksDelAnio[] {
  const porAnio = new Map<number, Set<string>>()
  for (const f of filas) {
    if (typeof f !== 'object' || f === null) continue
    const o = f as Record<string, unknown>
    const anio = Number(o.anio)
    const pack = typeof o.pack === 'string' ? normalizarPack(o.pack) : null
    if (!Number.isInteger(anio) || anio < 1 || !pack) continue
    porAnio.set(anio, (porAnio.get(anio) ?? new Set()).add(pack))
  }
  return [...porAnio]
    .sort((a, b) => a[0] - b[0])
    .map(([anio, packs]) => ({
      anio,
      packs: [...packs].sort((a, b) => Number(a) - Number(b)),
    }))
}
