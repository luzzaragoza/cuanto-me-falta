// Lógica PURA de los amigos (sin Supabase, sin React). El orquestador que habla con la
// base vive en `state/amigos.ts`; la base, en `supabase/014-amigos.sql`.
//
// Lo que ves de un amigo es lo mismo que de alguien de tu grupo (nombre, carrera y
// materias disponibles) más su mail y su foto de Google, y solo cuando la amistad está
// aceptada (o cuando te mandó una solicitud: nombre, mail y foto). Tu
// `progreso` no lo ve nadie.

import type { MateriaCompartida, Ubicacion } from './grupos'

export type EstadoAmistad = 'amigo' | 'recibida' | 'enviada'

/** Alguien con quien tenés una amistad, aceptada o pendiente, tal como lo devuelve `mis_amigos()`. */
export class Amigo {
  readonly userId: string
  readonly estado: EstadoAmistad
  readonly nombre: string
  /** solo si es amigo o te mandó una solicitud */
  readonly email: string | null
  /** la foto de Google, si la tiene (solo https) */
  readonly foto: string | null
  readonly carreras: string
  readonly disponibles: readonly MateriaCompartida[]
  readonly actualizadoAt: string
  /** Lo que está cursando (028). Vacío si no aceptó la Privacidad que lo comparte. */
  readonly cursando: readonly MateriaCompartida[]

  constructor(
    userId: string,
    estado: EstadoAmistad,
    nombre: string,
    email: string | null,
    foto: string | null,
    carreras: string,
    disponibles: MateriaCompartida[],
    actualizadoAt: string,
    cursando: MateriaCompartida[] = [],
  ) {
    this.userId = userId
    this.estado = estado
    this.nombre = nombre
    this.email = email
    this.foto = foto
    this.carreras = carreras
    this.disponibles = disponibles
    this.actualizadoAt = actualizadoAt
    this.cursando = cursando
  }

  /** Dato de red: entra por acá y no por un cast. Lo que no tiene forma, se descarta. */
  static desde(j: unknown): Amigo | null {
    if (typeof j !== 'object' || j === null) return null
    const o = j as Record<string, unknown>
    if (typeof o.user_id !== 'string' || typeof o.nombre !== 'string') return null
    if (o.estado !== 'amigo' && o.estado !== 'recibida' && o.estado !== 'enviada') return null
    const materias = (x: unknown): MateriaCompartida[] =>
      Array.isArray(x)
        ? x.filter(
            (d): d is MateriaCompartida =>
              typeof d === 'object' &&
              d !== null &&
              typeof (d as MateriaCompartida).u === 'string' &&
              typeof (d as MateriaCompartida).c === 'string' &&
              typeof (d as MateriaCompartida).n === 'string',
          )
        : []
    return new Amigo(
      o.user_id,
      o.estado,
      o.nombre,
      typeof o.email === 'string' && o.email ? o.email : null,
      fotoValida(o.foto),
      typeof o.carreras === 'string' ? o.carreras : '',
      materias(o.disponibles),
      typeof o.actualizado_at === 'string' ? o.actualizado_at : '',
      // solo de un amigo aceptado (la base ya lo filtra: acá, por las dudas)
      o.estado === 'amigo' ? materias(o.cursando) : [],
    )
  }
}

/** Una foto de perfil se muestra solo si es https: nada de `javascript:` ni `data:`. */
export function fotoValida(x: unknown): string | null {
  return typeof x === 'string' && /^https:\/\/[^\s"'<>]+$/.test(x) ? x : null
}

/** Alguien que puede cursar una materia con vos, o que ya la está cursando. */
export interface Companero {
  userId: string
  nombre: string
  foto?: string | null
  /** true: ya la está cursando · false/ausente: la tiene disponible (puede inscribirse) */
  cursa?: boolean
}

/** Lo mínimo para cruzar listas: sirve tanto para un `Amigo` como para un `Miembro` de grupo. */
interface ConLista {
  userId: string
  nombre: string
  foto?: string | null
  disponibles: readonly MateriaCompartida[]
  /** lo que está cursando (solo amigos que aceptaron compartirlo) */
  cursando?: readonly MateriaCompartida[]
}

/**
 * Por cada materia (`universidad:código`), quiénes de tus amigos y tus grupos la tienen
 * disponible (pueden inscribirse) o ya la están cursando (`cursa`). Sin vos, y cada
 * persona una sola vez aunque esté en tres grupos y además sea tu amiga: manda el primer
 * nombre que aparece (pasá los amigos primero). Primero quienes la cursan.
 */
export function companerosPorMateria(
  personas: readonly ConLista[],
  yo: string | null,
): Map<string, Companero[]> {
  const porMateria = new Map<string, Companero[]>()
  const vistos = new Set<string>()
  // la foto, de donde aparezca primero (como amiga capaz no la tiene y en el grupo sí)
  const fotos = new Map<string, string>()
  for (const p of personas) if (p.foto && !fotos.has(p.userId)) fotos.set(p.userId, p.foto)
  for (const p of personas) {
    if (p.userId === yo || vistos.has(p.userId)) continue
    vistos.add(p.userId)
    const suyas = new Set<string>()
    const sumar = (d: MateriaCompartida, cursa: boolean): void => {
      const k = `${d.u}:${d.c}`
      // una persona, una vez por materia (si viniera en las dos listas, manda "la cursa")
      if (suyas.has(k)) return
      suyas.add(k)
      const lista = porMateria.get(k) ?? []
      lista.push({ userId: p.userId, nombre: p.nombre, foto: fotos.get(p.userId) ?? null, cursa })
      porMateria.set(k, lista)
    }
    for (const d of p.cursando ?? []) sumar(d, true)
    for (const d of p.disponibles) sumar(d, false)
  }
  for (const lista of porMateria.values()) {
    lista.sort((a, b) => Number(!!b.cursa) - Number(!!a.cursa) || a.nombre.localeCompare(b.nombre, 'es'))
  }
  return porMateria
}

/** "Ana Pérez" → "AP" · "bea" → "B". Para los circulitos de la lista. */
export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean)
  if (!partes.length) return '?'
  const dos = partes.length > 1 ? [partes[0], partes[partes.length - 1]] : [partes[0]]
  return dos.map((p) => [...p][0].toUpperCase()).join('')
}

/** Una materia de la comparación con un amigo. */
export interface FilaAmigo {
  clave: string
  cod: string
  nombre: string
  ubicacion?: Ubicacion
}

/**
 * Lo que puede cursar un amigo, partido en dos: lo que podés también vos (para
 * anotarse juntos) y el resto. Ordenado como se lee el plan: año, cuatrimestre, nombre.
 */
export function compararConAmigo(
  mias: readonly MateriaCompartida[],
  suyas: readonly MateriaCompartida[],
  ubicar?: (u: string, cod: string) => Ubicacion | undefined,
): { comunes: FilaAmigo[]; soloSuyas: FilaAmigo[] } {
  const mio = new Set(mias.map((m) => `${m.u}:${m.c}`))
  const filas = suyas.map((d) => ({
    clave: `${d.u}:${d.c}`,
    cod: d.c,
    nombre: d.n,
    ubicacion: ubicar?.(d.u, d.c),
  }))
  const pos = (f: FilaAmigo) => (f.ubicacion ? f.ubicacion.anio * 10 + f.ubicacion.cuatri : Number.MAX_SAFE_INTEGER)
  filas.sort((a, b) => pos(a) - pos(b) || a.nombre.localeCompare(b.nombre, 'es'))
  return {
    comunes: filas.filter((f) => mio.has(f.clave)),
    soloSuyas: filas.filter((f) => !mio.has(f.clave)),
  }
}

/** El link para que te agreguen. Abre la app con el panel listo para mandarte la solicitud. */
export function linkDeAmistad(codigo: string, base: string): string {
  return `${base.replace(/#.*$/, '')}#amigo=${codigo}`
}

/**
 * Lo que se manda por WhatsApp (o se copia): que se entienda que es una invitación a
 * ser amigos en la app, y el link adentro del texto. Va todo junto y no en `url` aparte
 * porque hay apps que, si reciben las dos cosas, se quedan con una sola.
 */
export function mensajeDeAmistad(link: string): string {
  return `¡Sumame como amigo en ¿Cuánto me falta? y vemos qué materias podemos cursar juntos! Entrá acá: ${link}`
}
