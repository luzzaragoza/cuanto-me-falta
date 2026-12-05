// Lógica PURA del alta de un plan: leer la lista de materias y la de correlativas tal
// como se copian de un PDF o de la web de la facultad. Sin React ni Supabase: la
// pantalla vive en `admin/AltaPlan.tsx` y el guardado en `state/admin.ts`.
//
// Leer texto pegado nunca es exacto, así que todo devuelve también lo que NO entendió
// (líneas ignoradas, nombres sin coincidencia, correlativas imposibles): la pantalla lo
// muestra al lado, línea por línea, antes de guardar nada.

import { MateriaPlan } from '../data/model'

/** Una materia como se leyó del texto. `cod` puede venir vacío. */
export interface MateriaLeida {
  cod: string
  nom: string
  anio: number
  cuatri: number
  opt: boolean
}

export interface LecturaMaterias {
  items: MateriaLeida[]
  /** Líneas que no parecen materias (encabezados de la facultad, "Página 2 de 4"…). */
  ignoradas: string[]
  /** No apareció ningún "2° año" ni "1° cuatrimestre": todo quedó en 1° año · 1° c. */
  sinEncabezados: boolean
}

const NUMS: Record<string, number> = {
  primer: 1,
  uno: 1,
  segund: 2,
  dos: 2,
  tercer: 3,
  tres: 3,
  cuart: 4,
  cuatro: 4,
  quint: 5,
  cinco: 5,
  sext: 6,
  seis: 6,
  septim: 7,
  siete: 7,
}

/** minúsculas y sin acentos, para comparar nombres como los escribe cada uno */
export const normalizar = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const RE_ANIO = /(\d+|primer\w*|segund\w*|tercer\w*|cuart\w*|quint\w*|sext\w*|s[eé]ptim\w*)\s*(?:°|º|ro|do|er|to|mo)?\s*a[nñ]o\b/i
const RE_CUATRI = /(\d+|primer\w*|segund\w*)\s*(?:°|º|ro|do|er)?\s*cuatri/i
const RE_RUIDO = /^(universidad|facultad|plan de estudios|carga horaria|total|p[aá]gina|nota:|resoluci[oó]n|c[oó]digo\b|materia\b|asignatura\b)/i
/** "3.4.069 Nombre", "1104 - Nombre", "PPS06 Nombre" */
const RE_COD_ADELANTE = /^([0-9]{1,3}(?:[.-][0-9]{1,3}){1,3}|[0-9]{3,6}|[A-Z]{2,6}[ -]?[0-9]{1,4})\s*[-–—:.)]*\s+(.{3,})$/
/** "Nombre (3.1.051)" */
const RE_COD_ATRAS = /^(.{3,}?)\s*[([]\s*([0-9A-Z][0-9A-Z.-]{2,})\s*[)\]]\s*$/

function numeroDe(t: string): number | null {
  const n = normalizar(t)
  if (/^\d+$/.test(n)) return Number(n)
  for (const [k, v] of Object.entries(NUMS)) if (n.startsWith(k)) return v
  return null
}

const letras = (l: string): number => l.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ]/g, '').length

/**
 * Lee la lista de materias. Las líneas tipo «2° año · 1° cuatrimestre» (o «SEGUNDO AÑO»,
 * o «2do cuatrimestre» sueltas) ordenan lo que viene abajo; cada una de las demás es una
 * materia, con su código adelante o entre paréntesis al final si lo trae.
 */
export function leerMaterias(texto: string): LecturaMaterias {
  const items: MateriaLeida[] = []
  const ignoradas: string[] = []
  let anio = 1
  let cuatri = 1
  let vioEncabezado = false

  for (const crudo of texto.split(/\r?\n/)) {
    const l = crudo.trim()
    if (!l) continue
    const conCodigo = RE_COD_ADELANTE.exec(l)
    const mA = RE_ANIO.exec(l)
    const mC = RE_CUATRI.exec(l)
    if (!conCodigo && (mA || mC) && letras(l) <= 30) {
      const a = mA ? numeroDe(mA[1]) : null
      const c = mC ? numeroDe(mC[1]) : null
      if (a) {
        anio = a
        cuatri = 1
      }
      if (c) cuatri = Math.min(Math.max(c, 1), 2)
      vioEncabezado = true
      continue
    }
    if (letras(l) < 3 || RE_RUIDO.test(l)) {
      ignoradas.push(l)
      continue
    }
    let cod = ''
    let nom = l
    if (conCodigo) {
      cod = conCodigo[1]
      nom = conCodigo[2]
    } else {
      const atras = RE_COD_ATRAS.exec(l)
      if (atras) {
        nom = atras[1]
        cod = atras[2]
      }
    }
    nom = nom.replace(/\s{2,}/g, ' ').replace(/[.\s]+$/, '').trim()
    items.push({ cod: cod.trim(), nom, anio, cuatri, opt: /^optativ/i.test(nom) })
  }
  return { items, ignoradas, sinEncabezados: !vioEncabezado && items.length > 0 }
}

/** Una materia lista para guardar: con código seguro y una posición estable. */
export interface MateriaAlta {
  cod: string
  nom: string
  anio: number
  cuatri: number
  opt: boolean
  orden: number
}

export interface MateriasListas {
  materias: MateriaAlta[]
  /** cuántas no traían código y se les puso uno (M01, M02…) */
  sinCodigo: number
  /** códigos que aparecían dos veces: se carga la primera */
  repetidas: string[]
}

/**
 * Deja las materias listas para la base, donde el código es la identidad (parte de la
 * PK, lo que referencian las correlativas y lo que ancla el avance de cada alumno):
 * a las que no traen se les asigna uno libre, como hace el editor, y un código repetido
 * entra una sola vez.
 */
export function prepararMaterias(items: readonly MateriaLeida[]): MateriasListas {
  const usados = new Set(items.map((m) => m.cod).filter(Boolean))
  const vistos = new Set<string>()
  const repetidas: string[] = []
  let libre = 1
  let sinCodigo = 0
  const siguienteLibre = (): string => {
    let cod = ''
    do cod = `M${String(libre++).padStart(2, '0')}`
    while (usados.has(cod))
    usados.add(cod)
    return cod
  }

  const materias: MateriaAlta[] = []
  for (const m of items) {
    let cod = m.cod
    if (!cod) {
      cod = siguienteLibre()
      sinCodigo++
    } else if (vistos.has(cod)) {
      repetidas.push(cod)
      continue
    }
    vistos.add(cod)
    materias.push({ cod, nom: m.nom, anio: m.anio, cuatri: m.cuatri, opt: m.opt, orden: materias.length })
  }
  return { materias, sinCodigo, repetidas }
}

/** Cuántos años ocupa la lista (para la duración que se ve en la grilla). */
export function aniosDe(items: readonly { anio: number }[]): number {
  return items.reduce((a, m) => Math.max(a, m.anio), 0)
}

// ── Correlativas ────────────────────────────────────────────────────────────

export interface ParCorrelativa {
  cod: string
  requiere: string
}

export interface LecturaCorrelativas {
  pares: ParCorrelativa[]
  /** nombres o códigos que no coinciden con ninguna materia cargada */
  sinCoincidencia: string[]
  /** la previa cae en el mismo cuatrimestre o después, o es una optativa */
  imposibles: ParCorrelativa[]
}

/**
 * Lee una correlativa por línea: «materia: previa, previa». Cada lado puede ser el código
 * o el nombre. También entiende «materia ← previa», «materia requiere previa» y listas
 * separadas por coma, punto y coma, barra o «y».
 *
 * Las que no se pueden cursar (la previa va en el mismo cuatrimestre o después, o es una
 * optativa, que se habilita por oferta y no por correlativas) se separan: el editor no
 * deja cargarlas, y acá tampoco.
 */
export function leerCorrelativas(texto: string, materias: readonly MateriaAlta[]): LecturaCorrelativas {
  const porCod = new Map<string, MateriaAlta>()
  const porNom = new Map<string, MateriaAlta>()
  for (const m of materias) {
    porCod.set(normalizar(m.cod), m)
    if (!porNom.has(normalizar(m.nom))) porNom.set(normalizar(m.nom), m)
  }
  const buscar = (t: string): MateriaAlta | undefined =>
    porCod.get(normalizar(t)) ?? porNom.get(normalizar(t))

  const pares: ParCorrelativa[] = []
  const imposibles: ParCorrelativa[] = []
  const sinCoincidencia: string[] = []
  const ya = new Set<string>()

  for (const crudo of texto.split(/\r?\n/)) {
    const l = crudo.trim()
    if (!l) continue
    const partes = l.split(/\s*(?::|←|<-|→|=>|\brequiere\b|\bnecesita\b|\bprevias?\b)\s*/i)
    if (partes.length < 2) {
      sinCoincidencia.push(l)
      continue
    }
    const a = buscar(partes[0])
    if (!a) {
      sinCoincidencia.push(partes[0])
      continue
    }
    for (const tok of partes.slice(1).join(' ').split(/\s*(?:,|;|\/|\by\b)\s*/i)) {
      if (!tok.trim()) continue
      const b = buscar(tok)
      if (!b) {
        sinCoincidencia.push(tok.trim())
        continue
      }
      const par = { cod: a.cod, requiere: b.cod }
      const k = `${par.cod}<${par.requiere}`
      if (ya.has(k)) continue
      ya.add(k)
      const posible =
        a.cod !== b.cod &&
        !b.opt &&
        MateriaPlan.indiceDe(b.anio, b.cuatri) < MateriaPlan.indiceDe(a.anio, a.cuatri)
      ;(posible ? pares : imposibles).push(par)
    }
  }
  return { pares, sinCoincidencia, imposibles }
}
