// Orquestador de los packs de inscripción: tu pack, el de tus amigos y los números que
// ya cargó tu carrera. Mismo patrón que `state/amigos.ts`. La base es la 016: si todavía
// no se corrió, el bloque muestra el error y el resto del panel sigue andando.

import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import {
  PackElegido,
  agruparPorAnio,
  mismoPeriodo,
  periodoDeInscripcion,
  type PacksDelAnio,
  type Periodo,
} from '../lib/packs'
import { PlanActivo } from './planActivo'

export interface EstadoPacks {
  periodo: Periodo
  /** tu pack en el plan activo y el período elegido (`null` = no cargaste ninguno) */
  mio: PackElegido | null
  /** el de tus amigos aceptados en ese período (de cualquier carrera) */
  deAmigos: PackElegido[]
  /** los números que cargó tu carrera en ese período: SOLO números */
  conocidos: PacksDelAnio[]
  cargando: boolean
  error: string | null
}

let estado: EstadoPacks = {
  periodo: periodoDeInscripcion(new Date()),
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

function mensaje(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? ''
  if (/fetch|network|Failed/i.test(m)) return 'No hay conexión. Probá de nuevo en un rato.'
  return m || 'Algo salió mal. Probá de nuevo.'
}

async function cargar(): Promise<void> {
  if (!supabase || !userId) return
  const plan = PlanActivo.id()
  const p = estado.periodo
  set({ cargando: true, error: null })
  const [mio, amigos, conocidos] = await Promise.all([
    supabase
      .from('pack_eleccion')
      .select('user_id, plan_id, ciclo, periodo, anio, pack')
      .eq('user_id', userId)
      .eq('plan_id', plan)
      .eq('ciclo', p.ciclo)
      .eq('periodo', p.periodo)
      .maybeSingle(),
    supabase.rpc('packs_de_mis_amigos'),
    supabase.rpc('packs_conocidos', {
      p_plan: plan,
      p_ciclo: p.ciclo,
      p_periodo: p.periodo,
    }),
  ])
  // si mientras tanto cambiaste de período, esta respuesta ya no corresponde
  if (!mismoPeriodo(p, estado.periodo)) return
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
      .filter((x): x is PackElegido => x !== null && mismoPeriodo(x.periodo, p)),
    conocidos: agruparPorAnio((conocidos.data ?? []) as unknown[]),
  })
}

async function elegir(anio: number, pack: string): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const p = estado.periodo
  const { error } = await supabase.from('pack_eleccion').upsert(
    {
      user_id: userId,
      plan_id: PlanActivo.id(),
      ciclo: p.ciclo,
      periodo: p.periodo,
      anio,
      pack,
      actualizado_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,plan_id,ciclo,periodo' },
  )
  if (error) return mensaje(error)
  await cargar()
  return null
}

async function borrar(): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const p = estado.periodo
  const { error } = await supabase
    .from('pack_eleccion')
    .delete()
    .eq('user_id', userId)
    .eq('plan_id', PlanActivo.id())
    .eq('ciclo', p.ciclo)
    .eq('periodo', p.periodo)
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

  /** Mirar otro cuatrimestre (el de la inscripción que viene, o el siguiente). */
  static cambiarPeriodo(p: Periodo): Promise<void> {
    if (mismoPeriodo(p, estado.periodo)) return Promise.resolve()
    set({ periodo: p, mio: null, deAmigos: [], conocidos: [] })
    return cargar()
  }

  /** Guarda (o cambia) tu pack. Devuelve el error, o `null`. */
  static elegir(anio: number, pack: string): Promise<string | null> {
    return elegir(anio, pack)
  }

  static borrar(): Promise<string | null> {
    return borrar()
  }
}
