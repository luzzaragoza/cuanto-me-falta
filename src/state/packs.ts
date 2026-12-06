// Orquestador de los packs de inscripción: tu pack, el de tus amigos y los números que
// ya cargó tu carrera. Mismo patrón que `state/amigos.ts`. La base es la 016 + la 019 (el
// pack anual y las materias) + la 027 (el número de clase de cada materia): si todavía no
// se corrió, el bloque muestra el error y el resto del panel sigue andando.

import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import {
  PackElegido,
  agruparPorAnio,
  cicloDeInscripcion,
  cuatriDePregunta,
  normalizarClases,
  normalizarMaterias,
  type Clases,
  type PacksDelAnio,
} from '../lib/packs'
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
  /**
   * Tu pack del año que corre, si ya empezó su 2° cuatrimestre (julio) y en este
   * dispositivo todavía no dijiste en cuáles del 2° te inscribiste: para volver a preguntar.
   */
  segundo: PackElegido | null
}

let estado: EstadoPacks = {
  ciclo: cicloDeInscripcion(new Date()),
  mio: null,
  deAmigos: [],
  conocidos: [],
  cargando: false,
  error: null,
  segundo: null,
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
      .select('user_id, plan_id, ciclo, anio, pack, materias, clases')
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

// "Ya respondí por el 2° cuatrimestre de este año" (o no quiero que me pregunte): se
// guarda en el dispositivo, sin tocar la base.
const claveSegundo = (ciclo: number) => `cmf-pack-c2-${ciclo}`
function segundoRespondido(ciclo: number): boolean {
  try {
    return localStorage.getItem(claveSegundo(ciclo)) === '1'
  } catch {
    return false
  }
}

/** ¿Hay que volver a preguntar por el 2° cuatrimestre? Solo de julio en adelante. */
async function cargarSegundo(): Promise<void> {
  const hoy = new Date()
  const ciclo = hoy.getFullYear()
  if (!supabase || !userId || cuatriDePregunta(hoy, ciclo) !== 2 || segundoRespondido(ciclo)) {
    if (estado.segundo) set({ segundo: null })
    return
  }
  const { data, error } = await supabase
    .from('pack_eleccion')
    .select('user_id, plan_id, ciclo, anio, pack, materias, clases')
    .eq('user_id', userId)
    .eq('plan_id', PlanActivo.id())
    .eq('ciclo', ciclo)
    .maybeSingle()
  // un aviso que no llegó no es un error para mostrar: se pregunta la próxima vez
  set({ segundo: error || segundoRespondido(ciclo) ? null : PackElegido.desde(data) })
}

/** Guarda tu pack del ciclo que estás mirando, con sus materias y clases (la fila es una sola). */
async function guardar(
  anio: number,
  pack: string,
  materias: readonly string[],
  clases: Clases,
): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const cods = normalizarMaterias(materias)
  const { error } = await supabase.from('pack_eleccion').upsert(
    {
      user_id: userId,
      plan_id: PlanActivo.id(),
      ciclo: estado.ciclo,
      anio,
      pack,
      materias: cods,
      // la clase de una materia que sacaste se va con ella
      clases: normalizarClases(clases, cods),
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
      segundo: null,
    }
    listeners.forEach((l) => l())
    if (uid) {
      void cargar()
      void cargarSegundo()
    }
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
   * Guarda (o cambia) tu pack, las materias en las que te inscribiste y el número de clase
   * de las que lo tienen. Devuelve el error, o `null`. Cambiar solo el número del pack
   * conserva tus materias y clases: pasalas de nuevo.
   */
  static guardar(
    anio: number,
    pack: string,
    materias: readonly string[],
    clases: Clases,
  ): Promise<string | null> {
    return guardar(anio, pack, materias, clases)
  }

  static borrar(): Promise<string | null> {
    return borrar()
  }

  /**
   * Ya respondiste por el 2° cuatrimestre de ese año (o cerraste el aviso): no se vuelve
   * a preguntar en este dispositivo.
   */
  static segundoRespondido(ciclo: number): void {
    try {
      localStorage.setItem(claveSegundo(ciclo), '1')
    } catch {
      /* sin almacenamiento: el aviso vuelve la próxima vez, no es grave */
    }
    if (estado.segundo?.ciclo === ciclo) set({ segundo: null })
  }
}
