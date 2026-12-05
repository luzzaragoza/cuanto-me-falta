// Orquestador de los packs de inscripción: tu pack, el de tus amigos y los números que
// ya cargó tu carrera. Mismo patrón que `state/amigos.ts`. La base es la 016 + la 019 (el
// pack anual y las materias): si todavía no se corrió, el bloque muestra el error y el
// resto del panel sigue andando.

import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import { PackElegido, agruparPorAnio, cicloDeInscripcion, normalizarMaterias, type PacksDelAnio } from '../lib/packs'
import { PlanActivo } from './planActivo'
import { PLANES } from '../data/planes'
import { plan as miPlan } from '../domain/Plan'
import { store } from './store'

export interface EstadoPacks {
  /** el ciclo lectivo que se está mirando (el pack es anual) */
  ciclo: number
  /** tu pack en el plan activo y ese ciclo (`null` = no cargaste ninguno) */
  mio: PackElegido | null
  /** el de tus amigos aceptados en ese ciclo (de cualquier carrera) */
  deAmigos: PackElegido[]
  /** los números que cargó tu carrera en ese ciclo: SOLO números */
  conocidos: PacksDelAnio[]
  cargando: boolean
  error: string | null
}

let estado: EstadoPacks = {
  ciclo: cicloDeInscripcion(new Date()),
  mio: null,
  deAmigos: [],
  conocidos: [],
  cargando: false,
  error: null,
}
let userId: string | null = null

const listeners = new Set<() => void>()
const set = (parcial: Partial<EstadoPacks>): void => {
  estado = { ...estado, ...parcial }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function usePacks(): EstadoPacks {
  return useSyncExternalStore(
    subscribe,
    () => estado,
    () => estado,
  )
}

/** El nombre de una materia de cualquier plan (el de un amigo puede ser de otra carrera). */
export function nombreDeMateria(planId: string, cod: string): string {
  if (planId === PlanActivo.id()) return store.getSnapshot().optName(cod) ?? miPlan.nombre(cod)
  return PLANES.find((p) => p.id === planId)?.materias.find((m) => m.cod === cod)?.nom ?? cod
}

function mensaje(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? ''
  if (/fetch|network|Failed/i.test(m)) return 'No hay conexión. Probá de nuevo en un rato.'
  return m || 'Algo salió mal. Probá de nuevo.'
}

async function cargar(): Promise<void> {
  if (!supabase || !userId) return
  const plan = PlanActivo.id()
  const ciclo = estado.ciclo
  set({ cargando: true, error: null })
  const [mio, amigos, conocidos] = await Promise.all([
    supabase
      .from('pack_eleccion')
      .select('user_id, plan_id, ciclo, anio, pack, materias')
      .eq('user_id', userId)
      .eq('plan_id', plan)
      .eq('ciclo', ciclo)
      .maybeSingle(),
    supabase.rpc('packs_de_mis_amigos'),
    supabase.rpc('packs_conocidos', { p_plan: plan, p_ciclo: ciclo }),
  ])
  // si mientras tanto cambiaste de año, esta respuesta ya no corresponde
  if (ciclo !== estado.ciclo) return
  const error = mio.error ?? amigos.error ?? conocidos.error
  if (error) {
    set({ cargando: false, error: mensaje(error) })
    return
  }
  set({
    cargando: false,
    mio: PackElegido.desde(mio.data),
    deAmigos: ((amigos.data ?? []) as unknown[])
      .map(PackElegido.desde)
      .filter((x): x is PackElegido => x !== null && x.ciclo === ciclo),
    conocidos: agruparPorAnio((conocidos.data ?? []) as unknown[]),
  })
}

/** Guarda tu pack del ciclo que estás mirando, con sus materias (la fila es una sola). */
async function guardar(anio: number, pack: string, materias: readonly string[]): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { error } = await supabase.from('pack_eleccion').upsert(
    {
      user_id: userId,
      plan_id: PlanActivo.id(),
      ciclo: estado.ciclo,
      anio,
      pack,
      materias: normalizarMaterias(materias),
      actualizado_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,plan_id,ciclo' },
  )
  if (error) return mensaje(error)
  await cargar()
  return null
}

async function borrar(): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { error } = await supabase
    .from('pack_eleccion')
    .delete()
    .eq('user_id', userId)
    .eq('plan_id', PlanActivo.id())
    .eq('ciclo', estado.ciclo)
  if (error) return mensaje(error)
  await cargar()
  return null
}

function iniciar(): void {
  if (!supabase) return
  supabase.auth.onAuthStateChange((_evento, session) => {
    const uid = session?.user.id ?? null
    if (uid === userId) return
    userId = uid
    estado = {
      ...estado,
      mio: null,
      deAmigos: [],
      conocidos: [],
      cargando: false,
      error: null,
    }
    listeners.forEach((l) => l())
    if (uid) void cargar()
  })
}

/** Los packs de inscripción: a cuál te anotás, a cuál tus amigos, y qué números hay. */
export class Packs {
  static iniciar(): void {
    iniciar()
  }

  static cargar(): Promise<void> {
    return cargar()
  }

  /** Mirar otro año (el que corre o el que viene). */
  static cambiarCiclo(ciclo: number): Promise<void> {
    if (ciclo === estado.ciclo) return Promise.resolve()
    set({ ciclo, mio: null, deAmigos: [], conocidos: [] })
    return cargar()
  }

  /**
   * Guarda (o cambia) tu pack y las materias en las que quedaste. Devuelve el error, o
   * `null`. Cambiar solo el número conserva tus materias: pasalas de nuevo.
   */
  static guardar(anio: number, pack: string, materias: readonly string[]): Promise<string | null> {
    return guardar(anio, pack, materias)
  }

  static borrar(): Promise<string | null> {
    return borrar()
  }
}
