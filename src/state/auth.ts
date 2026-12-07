// Sesión de Supabase como store observable, mismo patrón que `useDB()`:
// un valor + listeners + `useSyncExternalStore`. La UI llama `useSession()` y se
// re-renderiza cuando cambia el login. Si no hay backend (`supabase === null`),
// la sesión es siempre `null` y las acciones son no-op.

import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { Analytics } from '../lib/analytics'

let session: Session | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/**
 * Las cuentas de la administración (superadmin y admin de universidad) no cuentan en
 * las métricas del alumno: son las que prueban en producción. Se pregunta UNA vez por
 * cuenta y dispositivo, y la marca queda en el navegador aunque después se entre con
 * otra cuenta. Es lo que saca de las métricas a la app instalada, que no tiene barra
 * para escribirle `?no-medir`.
 *
 * El rol se pide por su clave (`user_id`), no se deja que lo recorte la política: al
 * superadmin el RLS le devuelve el padrón entero (ver `state/admin.ts`).
 */
const ROL_VISTO_KEY = 'cmf-rol-visto'
let revisandoRol: string | null = null
async function apagarMedicionSiAdmin(uid: string): Promise<void> {
  if (!supabase || Analytics.apagada() || revisandoRol === uid) return
  try {
    if (localStorage.getItem(ROL_VISTO_KEY) === uid) return
  } catch {
    return
  }
  revisandoRol = uid
  try {
    const { data, error } = await supabase.from('perfil').select('rol').eq('user_id', uid).maybeSingle()
    if (error) return // se vuelve a preguntar en la próxima carga
    localStorage.setItem(ROL_VISTO_KEY, uid)
    const rol = (data as { rol?: string } | null)?.rol
    if (rol === 'superadmin' || rol === 'admin_uni') Analytics.apagar()
  } catch {
    /* la analítica nunca rompe nada */
  } finally {
    revisandoRol = null
  }
}

/**
 * Tras el redirect de OAuth quedan credenciales en la URL (`?code=` con PKCE,
 * `#access_token=` en el flujo viejo, `?error=` si canceló). Para cuando llega
 * cualquier evento de auth el cliente ya las consumió → se sacan de la barra:
 * no van al historial ni a las métricas (analytics espera esta limpieza antes
 * de inyectar su script al aterrizar de un redirect).
 */
function limpiarUrlAuth(): void {
  const resto = location.search + location.hash
  if (!/[?&#](code|access_token|error|error_description)=/.test(resto)) return
  // El hash se CONSERVA si no es basura de OAuth: es la ruta de la app
  // (`#admin`), así que volver de Google tiene que dejarte donde estabas.
  const hash = /(access_token|error)=/.test(location.hash) ? '' : location.hash
  history.replaceState(history.state, '', location.pathname + hash)
}

if (supabase) {
  // sesión inicial (si el usuario ya estaba logueado) + cambios (login/logout,
  // y el canje del code cuando Google redirige de vuelta a la app)
  supabase.auth.getSession().then(({ data }) => {
    session = data.session
    emit()
    if (session) void apagarMedicionSiAdmin(session.user.id)
  })
  supabase.auth.onAuthStateChange((_evento, nueva) => {
    limpiarUrlAuth()
    session = nueva
    emit()
    // fuera del callback: Supabase pide no llamar al cliente mientras procesa el evento
    if (nueva) setTimeout(() => void apagarMedicionSiAdmin(nueva.user.id), 0)
  })
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function getSnapshot(): Session | null {
  return session
}

/** Hook: la sesión actual (o `null` si no hay login / no hay backend). */
export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null)
}

/**
 * Dispara el flujo OAuth de Google. Vuelve a la misma URL de origen, conservando la
 * ruta de la app (el hash): si entrás desde `#admin`, volvés a `#admin`.
 */
async function entrar(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.hash },
  })
}

/** Cierra la sesión. Los datos locales quedan intactos. */
async function cerrarSesion(): Promise<void> {
  if (!supabase) return
  await supabase.auth.signOut()
}

/**
 * La sesión del usuario contra Supabase.
 *
 * `useSession` queda como función suelta y no como método: es un HOOK de React, y React
 * exige que los hooks se llamen desde el cuerpo de un componente y se llamen `use*`.
 * Ese límite lo pone el framework, no el diseño.
 */
export class Auth {
  /** Abre el login de Google (PKCE), conservando el hash actual al volver. */
  static entrarConGoogle(): Promise<void> {
    return entrar()
  }

  /**
   * Cierra la sesión. Deja el avance en localStorage a propósito: sirve de caché
   * offline y volver a entrar lo reconcilia por merge.
   */
  static salir(): Promise<void> {
    return cerrarSesion()
  }
}
