// Orquestador de los grupos: lee los grupos de la cuenta, crea / une / saca, y mantiene
// al día la lista de disponibles que cada una comparte. Mismo patrón observable que
// `state/sync.ts` (valor + listeners + useSyncExternalStore).
//
// Cuándo se sube tu lista al grupo (y solo si estás en alguno):
// - al entrar con la cuenta, si la del grupo quedó vieja (marcaste en otro dispositivo,
//   o bajaste el avance de la nube);
// - cada vez que cambiás algo, con debounce, igual que el sync;
// - al abrir el panel, por las dudas.
// Nunca mientras el sync espera una decisión (consentimiento o conflicto): lo local
// puede estar por ser reemplazado, y no corresponde mostrarle al grupo algo que capaz
// en un segundo deja de ser cierto.
//
// La lista se arma desde localStorage (todas las carreras), no desde la vista del
// Store: el Store solo conoce la carrera activa. El Store persiste ANTES de avisar,
// así que cuando llega el aviso lo guardado ya es lo nuevo.

import { useSyncExternalStore } from 'react'
import { supabase } from '../lib/supabase'
import { RemoteData } from '../lib/sync'
import { fotoValida } from '../lib/amigos'
import {
  MAX_NOMBRE,
  Miembro,
  listaParaCompartir,
  mismaLista,
  type ListaCompartida,
} from '../lib/grupos'
import { PLANES } from '../data/planes'
import { PlanActivo } from './planActivo'
import { store } from './store'
import { Sync } from './sync'

export interface Grupo {
  id: string
  nombre: string
  codigo: string
  miembros: Miembro[]
}

export interface EstadoGrupos {
  /** `null` = todavía no se leyó nada (primera carga en curso o sin sesión) */
  grupos: Grupo[] | null
  /** la foto de Google de quienes están en tus grupos (016); vacío si no hay o falla */
  fotos: ReadonlyMap<string, string>
  cargando: boolean
  error: string | null
}

const SIN_FOTOS: ReadonlyMap<string, string> = new Map()
let estado: EstadoGrupos = { grupos: null, fotos: SIN_FOTOS, cargando: false, error: null }
let userId: string | null = null
/** ¿Está en algún grupo? Se sabe al entrar; decide si vale la pena subir algo. */
let enAlgunGrupo = false
/** Lo último que se subió (o que ya estaba arriba): evita subir dos veces lo mismo. */
let ultimaSubida: ListaCompartida | null = null
let timer: ReturnType<typeof setTimeout> | null = null

const listeners = new Set<() => void>()
const set = (parcial: Partial<EstadoGrupos>): void => {
  estado = { ...estado, ...parcial }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Hook: los grupos de la cuenta, para el panel. */
export function useGrupos(): EstadoGrupos {
  return useSyncExternalStore(subscribe, () => estado, () => estado)
}

// ---- tu lista ----

function miLista(): ListaCompartida {
  const local = RemoteData.local()
  return listaParaCompartir(PLANES, local.planes, PlanActivo.id())
}

function miNombre(): string {
  return (store.getSnapshot().profile?.name ?? '').trim().slice(0, MAX_NOMBRE)
}

/** Los errores de la base vienen en castellano (los `raise` de la 012); los de red, no. */
function mensaje(e: { message?: string } | null | undefined): string {
  const m = e?.message ?? ''
  if (/fetch|network|Failed/i.test(m)) return 'No hay conexión. Probá de nuevo en un rato.'
  return m || 'Algo salió mal. Probá de nuevo.'
}

/** Sube tu lista a TODOS tus grupos de una (un solo UPDATE: la política filtra tus filas). */
async function publicar(forzar = false): Promise<void> {
  if (!supabase || !userId || !enAlgunGrupo) return
  const s = Sync.estado()
  if (s === 'consentimiento' || s === 'conflicto') return
  const lista = miLista()
  if (!forzar && ultimaSubida && mismaLista(lista, ultimaSubida)) return
  const nombre = miNombre()
  const { error } = await supabase
    .from('grupo_miembro')
    .update({
      ...(nombre ? { nombre } : {}),
      carreras: lista.carreras,
      disponibles: lista.disponibles,
      actualizado_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
  if (error) {
    console.warn('[grupos] no pude subir la lista:', error.message)
    return
  }
  ultimaSubida = lista
}

const DEBOUNCE_MS = 2000

function programarPublicar(): void {
  if (!userId || !enAlgunGrupo) return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    void publicar()
  }, DEBOUNCE_MS)
}

// ---- leer ----

const COLUMNAS_MIEMBRO = 'grupo_id, user_id, nombre, carreras, disponibles, actualizado_at'

/** Las integrantes de TODOS tus grupos, agrupadas (RLS: solo filas de grupos tuyos). */
async function leerMiembros(): Promise<Map<string, Miembro[]> | { error: string }> {
  if (!supabase) return { error: 'Sin conexión con la cuenta.' }
  const { data, error } = await supabase
    .from('grupo_miembro')
    .select(COLUMNAS_MIEMBRO)
    .order('unido_at')
  if (error) return { error: mensaje(error) }
  const porGrupo = new Map<string, Miembro[]>()
  for (const fila of data ?? []) {
    const miembro = Miembro.desde(fila)
    const gid = (fila as { grupo_id?: unknown }).grupo_id
    if (!miembro || typeof gid !== 'string') continue
    porGrupo.set(gid, [...(porGrupo.get(gid) ?? []), miembro])
  }
  return porGrupo
}

async function cargar(): Promise<void> {
  if (!supabase || !userId) return
  set({ cargando: true, error: null })
  const [g, porGrupo, f] = await Promise.all([
    supabase.from('grupo').select('id, nombre, codigo').order('creado_at'),
    leerMiembros(),
    supabase.rpc('fotos_de_mis_grupos'),
  ])
  // las fotos son un extra: si fallan (o falta la 016), el grupo se ve igual, con iniciales
  const fotos = new Map<string, string>()
  for (const x of (f.data ?? []) as { user_id?: unknown; foto?: unknown }[]) {
    const foto = fotoValida(x.foto)
    if (typeof x.user_id === 'string' && foto) fotos.set(x.user_id, foto)
  }
  if (g.error || !(porGrupo instanceof Map)) {
    set({ cargando: false, error: g.error ? mensaje(g.error) : (porGrupo as { error: string }).error })
    return
  }
  const grupos: Grupo[] = (g.data ?? []).map((x) => ({
    id: String(x.id),
    nombre: String(x.nombre),
    codigo: String(x.codigo),
    miembros: porGrupo.get(String(x.id)) ?? [],
  }))
  enAlgunGrupo = grupos.length > 0

  // Lo que el grupo ve de vos, ¿es lo que tenés? Si no (marcaste en otro lado, o
  // bajaste la nube), se sube ya. `ultimaSubida` toma lo que está arriba como punto
  // de partida: si es igual, no hay nada que mandar.
  const mia = grupos.flatMap((x) => x.miembros).find((x) => x.userId === userId)
  if (mia) ultimaSubida = mia.lista
  set({ grupos, fotos, cargando: false })
  if (!enAlgunGrupo) return
  const antes = ultimaSubida
  await publicar()
  if (ultimaSubida === antes) return
  // subió algo nuevo: se relee para que el panel te muestre al día
  const otra = await leerMiembros()
  if (otra instanceof Map && estado.grupos) {
    set({ grupos: estado.grupos.map((x) => ({ ...x, miembros: otra.get(x.id) ?? x.miembros })) })
  }
}

// ---- crear / unirse / salir ----

type Resultado = { ok: true; grupoId: string } | { ok: false; error: string }

async function crear(nombre: string, miNombreElegido: string): Promise<Resultado> {
  if (!supabase || !userId) return { ok: false, error: 'Tenés que entrar con tu cuenta.' }
  const { data, error } = await supabase.rpc('crear_grupo', {
    p_nombre: nombre.trim().slice(0, MAX_NOMBRE),
    p_mi_nombre: miNombreElegido.trim().slice(0, MAX_NOMBRE),
  })
  if (error) return { ok: false, error: mensaje(error) }
  const fila = (Array.isArray(data) ? data[0] : data) as { id?: string } | null
  if (!fila?.id) return { ok: false, error: 'Algo salió mal. Probá de nuevo.' }
  await alEntrarAUnGrupo()
  return { ok: true, grupoId: fila.id }
}

async function unirse(codigo: string, miNombreElegido: string): Promise<Resultado> {
  if (!supabase || !userId) return { ok: false, error: 'Tenés que entrar con tu cuenta.' }
  const { data, error } = await supabase.rpc('unirse_grupo', {
    p_codigo: codigo,
    p_mi_nombre: miNombreElegido.trim().slice(0, MAX_NOMBRE),
  })
  if (error) return { ok: false, error: mensaje(error) }
  await alEntrarAUnGrupo()
  return { ok: true, grupoId: String(data) }
}

/** Recién creado o recién unida: tu fila está vacía, se llena YA y se relee todo. */
async function alEntrarAUnGrupo(): Promise<void> {
  enAlgunGrupo = true
  await publicar(true)
  await cargar()
}

async function salir(grupoId: string): Promise<string | null> {
  if (!supabase || !userId) return 'Tenés que entrar con tu cuenta.'
  const { error } = await supabase.rpc('salir_grupo', { p_grupo: grupoId })
  if (error) return mensaje(error)
  await cargar()
  return null
}

// ---- init (llamar una vez, en main.tsx) ----

function iniciar(): void {
  if (!supabase) return
  supabase.auth.onAuthStateChange((_evento, session) => {
    const uid = session?.user.id ?? null
    if (uid === userId) return // TOKEN_REFRESHED y compañía: nada cambió
    userId = uid
    enAlgunGrupo = false
    ultimaSubida = null
    estado = { grupos: null, fotos: SIN_FOTOS, cargando: false, error: null }
    listeners.forEach((l) => l())
    if (uid) void cargar()
  })
  store.subscribe(programarPublicar)

  // Igual que el sync: en el celu nadie espera el debounce antes de cambiar de app.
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

/**
 * Los grupos de cursada: con quién comparto mi lista de disponibles, y qué tenemos en
 * común. `useGrupos` queda como función porque es un hook de React (ver `Auth`).
 */
export class Grupos {
  static iniciar(): void {
    iniciar()
  }

  /** Relee los grupos (y sube tu lista si quedó vieja). */
  static cargar(): Promise<void> {
    return cargar()
  }

  static crear(nombre: string, miNombre: string): Promise<Resultado> {
    return crear(nombre, miNombre)
  }

  static unirse(codigo: string, miNombre: string): Promise<Resultado> {
    return unirse(codigo, miNombre)
  }

  /** Sale del grupo. Devuelve el error para mostrar, o `null` si salió bien. */
  static salir(grupoId: string): Promise<string | null> {
    return salir(grupoId)
  }
}
