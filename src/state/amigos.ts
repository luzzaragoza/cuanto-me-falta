// Orquestador de los amigos: lee tus amistades, pide / acepta / quita, y mantiene al
// día la lista de disponibles que ven tus amigos. Mismo patrón que `state/grupos.ts`.
//
// Tu lista (`amigo_lista`) se sube solo si participás: si tenés código o alguna
// amistad. La fila la crea la base al sacar tu código o al mandar una solicitud
// (con tu nombre); acá solo se actualiza. Nunca mientras el sync espera una decisión.

import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import { Consentimiento, RemoteData } from '../lib/sync'
import { Amigo } from '../lib/amigos'
import {
  MAX_NOMBRE,
  cursandoParaCompartir,
  listaParaCompartir,
  mismaLista,
  type ListaCompartida,
  type MateriaCompartida,
} from '../lib/grupos'
import { PLANES } from '../data/planes'
import { PlanActivo } from './planActivo'
import { store } from './store'
import { Sync } from './sync'

export interface EstadoAmigos {
  /** `null` = todavía no se leyó nada (primera carga en curso o sin sesión) */
  amigos: Amigo[] | null
  /** tu código personal, si ya lo sacaste */
  codigo: string | null
  cargando: boolean
  error: string | null
}

let estado: EstadoAmigos = { amigos: null, codigo: null, cargando: false, error: null }
let userId: string | null = null
let participa = false
let ultimaSubida: ListaCompartida | null = null
let cursandoSubido: MateriaCompartida[] = []
let timer: ReturnType<typeof setTimeout> | null = null

const listeners = new Set<() => void>()
const set = (parcial: Partial<EstadoAmigos>): void => {
  estado = { ...estado, ...parcial }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Hook: tus amigos y solicitudes. */
export function useAmigos(): EstadoAmigos {
  return useSyncExternalStore(subscribe, () => estado, () => estado)
}

function miLista(): ListaCompartida {
  return listaParaCompartir(PLANES, RemoteData.local().planes, PlanActivo.id())
}

/**
 * Lo que estás cursando, para tus amigos (028). Vacío si no aceptaste la Privacidad que lo
 * dice: la política promete que un cambio se aplica a tu cuenta solo si lo aceptás.
 */
function miCursando(): MateriaCompartida[] {
  if (!Consentimiento.aceptoDesde(Consentimiento.DESDE_CURSANDO)) return []
  return cursandoParaCompartir(PLANES, RemoteData.local().planes, PlanActivo.id())
}

const mismaMaterias = (a: readonly MateriaCompartida[], b: readonly MateriaCompartida[]): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

function miNombre(): string {
  return (store.getSnapshot().profile?.name ?? '').trim().slice(0, MAX_NOMBRE)
}

/** Los errores de la base vienen en castellano (los `raise` de la 014); los de red, no. */
function mensaje(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? ''
  if (/fetch|network|Failed/i.test(m)) return 'No hay conexión. Probá de nuevo en un rato.'
  return m || 'Algo salió mal. Probá de nuevo.'
}

// ---- tu lista ----

async function publicar(forzar = false): Promise<void> {
  if (!supabase || !userId || !participa) return
  const s = Sync.estado()
  if (s === 'consentimiento' || s === 'conflicto') return
  const lista = miLista()
  const cursando = miCursando()
  if (!forzar && ultimaSubida && mismaLista(lista, ultimaSubida) && mismaMaterias(cursando, cursandoSubido)) return
  const nombre = miNombre()
  const { error } = await supabase
    .from('amigo_lista')
    .update({
      ...(nombre ? { nombre } : {}),
      carreras: lista.carreras,
      disponibles: lista.disponibles,
      cursando,
      actualizado_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
  if (error) {
    console.warn('[amigos] no pude subir la lista:', error.message)
    return
  }
  ultimaSubida = lista
  cursandoSubido = cursando
}

const DEBOUNCE_MS = 2000

function programarPublicar(): void {
  if (!userId || !participa) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void publicar()
  }, DEBOUNCE_MS)
}

// ---- leer ----

async function cargar(): Promise<void> {
  if (!supabase || !userId) return
  set({ cargando: true, error: null })
  const [a, c, l] = await Promise.all([
    supabase.rpc('mis_amigos'),
    supabase.from('amigo_codigo').select('codigo').eq('user_id', userId).maybeSingle(),
    supabase.from('amigo_lista').select('carreras, disponibles, cursando').eq('user_id', userId).maybeSingle(),
  ])
  if (a.error) {
    set({ cargando: false, error: mensaje(a.error) })
    return
  }
  const amigos = ((a.data ?? []) as unknown[]).map(Amigo.desde).filter((x): x is Amigo => x !== null)
  const codigo = typeof c.data?.codigo === 'string' ? c.data.codigo : null
  participa = codigo !== null || amigos.length > 0
  // lo que está arriba es el punto de partida: si es igual a lo tuyo, no se manda nada
  const arriba = l.data as { carreras?: unknown; disponibles?: unknown; cursando?: unknown } | null
  if (arriba && typeof arriba.carreras === 'string' && Array.isArray(arriba.disponibles)) {
    ultimaSubida = { carreras: arriba.carreras, disponibles: arriba.disponibles as ListaCompartida['disponibles'] }
    cursandoSubido = Array.isArray(arriba.cursando) ? (arriba.cursando as MateriaCompartida[]) : []
  }
  set({ amigos, codigo, cargando: false })
  await publicar()
}

// ---- acciones ----

/** Tu código (lo crea la primera vez). Con tu nombre: es lo que ve quien te agrega. */
async function miCodigo(nombre: string): Promise<{ codigo: string } | { error: string }> {
  if (!supabase || !userId) return { error: 'Tenés que entrar con tu cuenta.' }
  const { data, error } = await supabase.rpc('mi_codigo_amigo', {
    p_mi_nombre: nombre.trim().slice(0, MAX_NOMBRE),
  })
  if (error || typeof data !== 'string') return { error: mensaje(error) }
  participa = true
  set({ codigo: data })
  await publicar(true)
  return { codigo: data }
}

async function renovar(): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { data, error } = await supabase.rpc('renovar_codigo_amigo')
  if (error || typeof data !== 'string') return mensaje(error)
  set({ codigo: data })
  return null
}

type ResultadoPedir = { ok: true; como: 'enviada' | 'aceptada' | 'ya' } | { ok: false; error: string }

async function pedir(codigo: string, nombre: string): Promise<ResultadoPedir> {
  if (!supabase || !userId) return { ok: false, error: 'Tenés que entrar con tu cuenta.' }
  const { data, error } = await supabase.rpc('pedir_amistad', {
    p_codigo: codigo,
    p_mi_nombre: nombre.trim().slice(0, MAX_NOMBRE),
  })
  if (error) return { ok: false, error: mensaje(error) }
  participa = true
  await publicar(true)
  await cargar()
  const como = data === 'aceptada' || data === 'ya' ? data : 'enviada'
  return { ok: true, como }
}

async function responder(de: string, acepta: boolean): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { error } = await supabase.rpc('responder_amistad', { p_de: de, p_acepta: acepta })
  if (error) return mensaje(error)
  await cargar()
  return null
}

async function quitar(otro: string): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { error } = await supabase.rpc('quitar_amistad', { p_otro: otro })
  if (error) return mensaje(error)
  await cargar()
  return null
}

// ---- init (llamar una vez, en main.tsx) ----

function iniciar(): void {
  if (!supabase) return
  supabase.auth.onAuthStateChange((_evento, session) => {
    const uid = session?.user.id ?? null
    if (uid === userId) return
    userId = uid
    participa = false
    ultimaSubida = null
    cursandoSubido = []
    estado = { amigos: null, codigo: null, cargando: false, error: null }
    listeners.forEach((l) => l())
    if (uid) void cargar()
  })
  store.subscribe(programarPublicar)

  const flush = (): void => {
    if (!timer) return
    clearTimeout(timer)
    timer = null
    void publicar()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
  window.addEventListener('pagehide', flush)
}

/** Tus amigos: agregarse con un código y ver qué puede cursar cada uno. */
export class Amigos {
  static iniciar(): void {
    iniciar()
  }

  static cargar(): Promise<void> {
    return cargar()
  }

  /** Lo que ven tus amigos de vos ahora (para comparar con la lista de cada uno). */
  /**
   * Volver a subir tu lista ya (por ejemplo, recién aceptada la Privacidad que suma lo que
   * estás cursando): sin esperar a que cambie el plan.
   */
  static publicar(): Promise<void> {
    return publicar()
  }

  static miLista(): ListaCompartida {
    return miLista()
  }

  /**
   * Lo que estás cursando, para mostrártelo a VOS al lado de lo de tus amigos ("cursan
   * juntos"). No pasa por el consentimiento porque no sale del dispositivo: lo que se
   * sube es `miCursando()`.
   */
  static loQueCurso(): MateriaCompartida[] {
    return cursandoParaCompartir(PLANES, RemoteData.local().planes, PlanActivo.id())
  }

  static miCodigo(nombre: string): Promise<{ codigo: string } | { error: string }> {
    return miCodigo(nombre)
  }

  /** Cambia tu código: el link viejo deja de andar. Devuelve el error, o `null`. */
  static renovar(): Promise<string | null> {
    return renovar()
  }

  static pedir(codigo: string, nombre: string): Promise<ResultadoPedir> {
    return pedir(codigo, nombre)
  }

  static responder(de: string, acepta: boolean): Promise<string | null> {
    return responder(de, acepta)
  }

  /** Quita la amistad, cancela la solicitud que mandaste o rechaza la que te mandaron. */
  static quitar(otro: string): Promise<string | null> {
    return quitar(otro)
  }
}
