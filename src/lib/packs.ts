// Lógica PURA de los packs de inscripción (sin Supabase, sin React). El orquestador
// vive en `state/packs.ts`; la base, en `supabase/016-packs-y-fotos.sql` y la 019.
//
// Un pack es lo primero que se habilita en la inscripción de UADE: un número (por
// ejemplo 1478) para una carrera, un año académico y un turno. Es ANUAL: se elige una
// vez por ciclo lectivo. Como todos se bajan de alguna materia del pack y se anotan a
// mano en otras, cada uno dice también en qué materias quedó. Sus amigos ven las dos
// cosas con su nombre; el resto de la carrera, SOLO el número del pack.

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

/** A qué pack se anota alguien (vos o un amigo) en un plan y un ciclo, y en qué materias quedó. */
export class PackElegido {
  readonly userId: string
  readonly planId: string
  readonly ciclo: number
  readonly anio: number
  readonly pack: string
  /** Códigos de materias del mismo plan. Vacío = todavía no dijo en cuáles quedó. */
  readonly materias: readonly string[]

  constructor(
    userId: string,
    planId: string,
    ciclo: number,
    anio: number,
    pack: string,
    materias: readonly string[] = [],
  ) {
    this.userId = userId
    this.planId = planId
    this.ciclo = ciclo
    this.anio = anio
    this.pack = pack
    this.materias = materias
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
    return new PackElegido(o.user_id, o.plan_id, ciclo, anio, pack, normalizarMaterias(o.materias))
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
 * Con qué materias arranca la lista al elegir un pack: las de ese año del plan que
 * todavía no aprobaste (ni tenés para final). Las optativas no: no sabemos cuál.
 */
export function materiasDelPack(
  materias: readonly MateriaDelPack[],
  anio: number,
  estado: (cod: string) => string,
): string[] {
  return materias
    .filter((m) => m.anio === anio && !m.opt)
    .filter((m) => estado(m.cod) === 'pendiente' || estado(m.cod) === 'cursando')
    .map((m) => m.cod)
}

/**
 * Las que se marcan "cursando" al guardar, si dejás tildada la opción: las del 1°
 * cuatrimestre (y las anuales) de tu lista que están pendientes. El pack se elige a
 * principio de año, así que las del 2° todavía no las estás cursando; y lo que ya
 * aprobaste o tenés para final no se pisa.
 */
export function paraMarcarCursando(
  cods: readonly string[],
  materia: (cod: string) => MateriaDelPack | undefined,
  estado: (cod: string) => string,
): string[] {
  return cods.filter((c) => {
    const m = materia(c)
    return m !== undefined && m.cuatri !== 2 && estado(c) === 'pendiente'
  })
}

/** Las materias que dos listas tienen en común, en el orden de la primera. */
export function materiasEnComun(a: readonly string[], b: readonly string[]): string[] {
  const otras = new Set(b)
  return a.filter((c) => otras.has(c))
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
