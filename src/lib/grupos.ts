// Lógica PURA de los grupos (sin Supabase, sin React): qué lista comparte cada una con
// su grupo, y cómo se cruzan las listas. El orquestador que habla con la base vive en
// `state/grupos.ts`; acá queda lo que se puede probar en node.
//
// La regla de privacidad que sostiene todo (ver `supabase/012-grupos.sql`): el grupo NO
// ve tu `progreso`. Ve una foto que arma tu app con `listaParaCompartir()` y que lleva
// solo códigos y nombres de materias disponibles. Ni notas, ni estados, ni el resto.

import { DB, Espejo } from '../types'
import type { PlanDef } from '../data/model'
import { Plan } from '../domain/Plan'
import { Avance } from '../domain/Avance'

/** Un link de invitación que llegó a la app: a un grupo o para agregarte de amigo. */
export interface Invitacion {
  tipo: 'grupo' | 'amigo'
  codigo: string
}

/** Una materia que alguien puede cursar. `u` va porque el código es único por universidad. */
export interface MateriaCompartida {
  /** universidad */
  u: string
  /** código de materia */
  c: string
  /** nombre (viaja para que se lea aunque la otra persona curse otra carrera) */
  n: string
}

/** Lo que una integrante le muestra al grupo. */
export interface ListaCompartida {
  carreras: string
  disponibles: MateriaCompartida[]
}

/** Mismo tope que el `check` de la base: si alguna vez se pasa, mejor recortar que fallar. */
const MAX_DISPONIBLES = 200
const MAX_CARRERAS = 200
export const MAX_NOMBRE = 40

const clave = (m: { u: string; c: string }): string => `${m.u}:${m.c}`

/**
 * Lo que tu app sube al grupo: las materias que tenés disponibles para cursar, en TODAS
 * tus carreras (la activa siempre; las otras si tienen algo marcado — abrir una carrera
 * para mirarla no la vuelve tuya).
 *
 * "Disponible" es exactamente lo mismo que pinta el resto de la app (`Avance.disponible`):
 * pendiente, con las previas al menos en curso. Y con el espejo de tus otras carreras
 * aplicado, así una materia aprobada en Ing. no aparece como disponible en Gestión.
 *
 * Quedan afuera las optativas: el casillero "Optativa 2" de una no es la misma materia
 * que el de otra, y cruzarlas diría que pueden cursar juntas algo que no.
 */
export function listaParaCompartir(
  planes: readonly PlanDef[],
  dbs: Readonly<Record<string, DB>>,
  activo: string,
): ListaCompartida {
  const mias = planes.filter((p) => p.id === activo || (dbs[p.id]?.marcadas ?? 0) > 0)
  return {
    carreras: mias.map((p) => p.carrera).join(' + ').slice(0, MAX_CARRERAS),
    disponibles: materiasDe(planes, dbs, mias, (av, cod) => av.disponible(cod)).slice(0, MAX_DISPONIBLES),
  }
}

export const MAX_CURSANDO = 100

/**
 * Lo que tu app les muestra a tus AMIGOS además de la lista (028): las materias que tenés
 * en «cursando», en las mismas carreras y con el mismo espejo que `listaParaCompartir`.
 * Sin optativas, por lo mismo. Los grupos no la ven.
 */
export function cursandoParaCompartir(
  planes: readonly PlanDef[],
  dbs: Readonly<Record<string, DB>>,
  activo: string,
): MateriaCompartida[] {
  const mias = planes.filter((p) => p.id === activo || (dbs[p.id]?.marcadas ?? 0) > 0)
  return materiasDe(planes, dbs, mias, (av, cod) => av.estado(cod) === 'cursando').slice(0, MAX_CURSANDO)
}

/** Las materias (no optativas) de tus carreras que cumplen `cumple`, sin repetir. */
function materiasDe(
  planes: readonly PlanDef[],
  dbs: Readonly<Record<string, DB>>,
  mias: readonly PlanDef[],
  cumple: (av: Avance, cod: string) => boolean,
): MateriaCompartida[] {
  const vistas = new Map<string, MateriaCompartida>()
  for (const def of mias) {
    const otros = planes
      .filter((p) => p.id !== def.id && dbs[p.id])
      .map((p) => ({ plan: p, db: dbs[p.id] }))
    const vista = (dbs[def.id] ?? DB.vacia()).bajo(Espejo.deOtrasCarreras(def, otros))
    const plan = new Plan(def)
    const av = new Avance(plan, vista)
    for (const m of plan.materias()) {
      if (m.materia.opt || !cumple(av, m.cod)) continue
      const item = { u: def.universidad, c: m.cod, n: m.nom }
      if (!vistas.has(clave(item))) vistas.set(clave(item), item)
    }
  }
  return [...vistas.values()]
}

/** ¿Dicen lo mismo dos listas? (para no subir una foto idéntica a la que ya está) */
export function mismaLista(a: ListaCompartida, b: ListaCompartida): boolean {
  if (a.carreras !== b.carreras || a.disponibles.length !== b.disponibles.length) return false
  const ka = a.disponibles.map(clave).sort()
  const kb = b.disponibles.map(clave).sort()
  return ka.every((k, i) => k === kb[i])
}

// ── Lo que llega de la base ─────────────────────────────────────────────────

/** Una integrante del grupo, tal como la ven las demás. */
export class Miembro {
  readonly userId: string
  readonly nombre: string
  readonly carreras: string
  readonly disponibles: readonly MateriaCompartida[]
  readonly actualizadoAt: string

  constructor(
    userId: string,
    nombre: string,
    carreras: string,
    disponibles: MateriaCompartida[],
    actualizadoAt: string,
  ) {
    this.userId = userId
    this.nombre = nombre
    this.carreras = carreras
    this.disponibles = disponibles
    this.actualizadoAt = actualizadoAt
  }

  /** Dato de red: entra por acá y no por un cast. Lo que no tiene forma, se descarta. */
  static desde(j: unknown): Miembro | null {
    if (typeof j !== 'object' || j === null) return null
    const o = j as Record<string, unknown>
    if (typeof o.user_id !== 'string' || typeof o.nombre !== 'string') return null
    const disponibles = Array.isArray(o.disponibles)
      ? o.disponibles.filter(
          (d): d is MateriaCompartida =>
            typeof d === 'object' &&
            d !== null &&
            typeof (d as MateriaCompartida).u === 'string' &&
            typeof (d as MateriaCompartida).c === 'string' &&
            typeof (d as MateriaCompartida).n === 'string',
        )
      : []
    return new Miembro(
      o.user_id,
      o.nombre,
      typeof o.carreras === 'string' ? o.carreras : '',
      disponibles,
      typeof o.actualizado_at === 'string' ? o.actualizado_at : '',
    )
  }

  get lista(): ListaCompartida {
    return { carreras: this.carreras, disponibles: [...this.disponibles] }
  }
}

/** Dónde cae una materia en la grilla: año y cuatrimestre (1-based, como los muestra la UI). */
export interface Ubicacion {
  anio: number
  cuatri: number
}

/**
 * Busca año y cuatrimestre de una materia en los planes que la app ya tiene cargados.
 * No viaja por el grupo: lo pone cada una desde SU lado, así que si la misma materia
 * cae en años distintos según la carrera (Arquitectura de Computadores es 1° año 2° c.
 * en Ingeniería y 1° año 1° c. en Gestión), ves dónde cae en TU plan. Si no está en
 * tu plan, la del primero de la misma universidad que la tenga.
 */
export function ubicador(
  planes: readonly PlanDef[],
  activo: string,
): (u: string, cod: string) => Ubicacion | undefined {
  const orden = [...planes].sort((a, b) => Number(b.id === activo) - Number(a.id === activo))
  const cache = new Map<string, Ubicacion | undefined>()
  return (u, cod) => {
    const k = `${u}:${cod}`
    if (!cache.has(k)) {
      const m = orden
        .filter((p) => p.universidad === u)
        .map((p) => p.materias.find((x) => x.cod === cod))
        .find((x) => x !== undefined)
      cache.set(k, m ? { anio: m.anio, cuatri: m.cuatri } : undefined)
    }
    return cache.get(k)
  }
}

/** "1° año · 2° cuatri" */
export function textoUbicacion(x: Ubicacion): string {
  return `${x.anio}° año · ${x.cuatri}° cuatri`
}

/** Una materia que pueden cursar al menos dos personas del grupo. */
export interface FilaComun {
  clave: string
  cod: string
  nombre: string
  /** año y cuatrimestre en tu plan (o en otro de la misma universidad); `undefined` si no figura */
  ubicacion?: Ubicacion
  /** quiénes la tienen disponible, con vos primero si estás */
  quienes: Miembro[]
  /** ¿estás vos? */
  conmigo: boolean
}

/**
 * El cruce: cada materia que tienen disponible DOS o más personas, con quiénes son.
 * Orden: las que pueden más personas primero; a igual cantidad, las que te incluyen;
 * después por año y cuatrimestre (como se lee el plan), y al final alfabético. Una
 * materia que puede una sola no es "en común" y no aparece.
 */
export function enComun(
  miembros: readonly Miembro[],
  yo: string | null,
  ubicar?: (u: string, cod: string) => Ubicacion | undefined,
): FilaComun[] {
  const filas = new Map<string, FilaComun>()
  for (const m of miembros) {
    for (const d of m.disponibles) {
      const k = clave(d)
      const fila = filas.get(k) ?? {
        clave: k,
        cod: d.c,
        nombre: d.n,
        ubicacion: ubicar?.(d.u, d.c),
        quienes: [],
        conmigo: false,
      }
      if (fila.quienes.some((q) => q.userId === m.userId)) continue
      if (m.userId === yo) {
        fila.quienes.unshift(m)
        fila.conmigo = true
      } else {
        fila.quienes.push(m)
      }
      filas.set(k, fila)
    }
  }
  return [...filas.values()]
    .filter((f) => f.quienes.length >= 2)
    .sort(
      (a, b) =>
        b.quienes.length - a.quienes.length ||
        Number(b.conmigo) - Number(a.conmigo) ||
        posicion(a.ubicacion) - posicion(b.ubicacion) ||
        a.nombre.localeCompare(b.nombre, 'es'),
    )
}

/** Para ordenar: lo que no se sabe dónde cae va al final. */
function posicion(x: Ubicacion | undefined): number {
  return x ? x.anio * 10 + x.cuatri : Number.MAX_SAFE_INTEGER
}

// ── El código de invitación ─────────────────────────────────────────────────

/** El alfabeto de la base: sin 0/O ni 1/I/L, para que se pueda dictar. */
const CODIGO_OK = /^[A-HJKMNP-Z2-9]{8}$/

/**
 * Lee un código como lo pegue o lo dicte la gente: con guión, en minúsculas, con
 * espacios, o el link entero de invitación (de un grupo o de un amigo: el formato es
 * el mismo). Devuelve los 8 caracteres o `null`.
 */
export function normalizarCodigo(texto: string): string | null {
  const desdeLink = /(?:grupo|amigo)=([^&\s]+)/i.exec(texto)
  const crudo = (desdeLink ? desdeLink[1] : texto).toUpperCase().replace(/[^A-Z0-9]/g, '')
  return CODIGO_OK.test(crudo) ? crudo : null
}

/** "ABCD2345" → "ABCD-2345": de a cuatro se lee y se dicta mejor. */
export function formatoCodigo(codigo: string): string {
  return codigo.length === 8 ? `${codigo.slice(0, 4)}-${codigo.slice(4)}` : codigo
}

/** "hace 5 min", "hace 3 días": cuán fresca es la lista de cada una. */
export function haceCuanto(iso: string, ahora: number = Date.now()): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const min = Math.max(0, Math.round((ahora - t) / 60_000))
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'hace 1 día' : `hace ${d} días`
}
