// Lógica PURA de los packs de inscripción (sin Supabase, sin React). El orquestador
// vive en `state/packs.ts`; la base, en `supabase/016-packs-y-fotos.sql`.
//
// Un pack es lo primero que se habilita en la inscripción de UADE: un número (por
// ejemplo 1478) para una carrera, un año académico y un turno. Cada uno dice a cuál se
// anota en un ciclo y cuatrimestre; sus amigos lo ven con su nombre y el resto de la
// carrera, SOLO el número.

/** Un ciclo lectivo y su cuatrimestre. */
export interface Periodo {
  ciclo: number
  periodo: 1 | 2
}

/**
 * La inscripción que viene, según la fecha: de agosto a febrero se anota uno para el
 * 1° cuatrimestre (del año que empieza), y de marzo a julio para el 2°. Es solo
 * lo que se muestra primero: el selector deja elegir el otro.
 */
export function periodoDeInscripcion(hoy: Date): Periodo {
  const mes = hoy.getMonth() + 1
  const anio = hoy.getFullYear()
  if (mes >= 8) return { ciclo: anio + 1, periodo: 1 }
  if (mes <= 2) return { ciclo: anio, periodo: 1 }
  return { ciclo: anio, periodo: 2 }
}

export function siguientePeriodo(p: Periodo): Periodo {
  return p.periodo === 1 ? { ciclo: p.ciclo, periodo: 2 } : { ciclo: p.ciclo + 1, periodo: 1 }
}

export function mismoPeriodo(a: Periodo, b: Periodo): boolean {
  return a.ciclo === b.ciclo && a.periodo === b.periodo
}

/** Como el resto de la app: "2027 · 1° cuatrimestre". */
export function textoPeriodo(p: Periodo): string {
  return `${p.ciclo} · ${p.periodo}° cuatrimestre`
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

/** A qué pack se anota alguien (vos o un amigo) en un plan y un cuatrimestre. */
export class PackElegido {
  readonly userId: string
  readonly planId: string
  readonly periodo: Periodo
  readonly anio: number
  readonly pack: string

  constructor(userId: string, planId: string, periodo: Periodo, anio: number, pack: string) {
    this.userId = userId
    this.planId = planId
    this.periodo = periodo
    this.anio = anio
    this.pack = pack
  }

  /** Dato de red: entra por acá y no por un cast. Lo que no tiene forma, se descarta. */
  static desde(j: unknown): PackElegido | null {
    if (typeof j !== 'object' || j === null) return null
    const o = j as Record<string, unknown>
    const ciclo = Number(o.ciclo)
    const periodo = Number(o.periodo)
    const anio = Number(o.anio)
    if (typeof o.user_id !== 'string' || typeof o.plan_id !== 'string') return null
    if (!Number.isInteger(ciclo) || (periodo !== 1 && periodo !== 2)) return null
    if (!Number.isInteger(anio) || anio < 1) return null
    const pack = typeof o.pack === 'string' ? normalizarPack(o.pack) : null
    if (!pack) return null
    return new PackElegido(o.user_id, o.plan_id, { ciclo, periodo }, anio, pack)
  }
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
