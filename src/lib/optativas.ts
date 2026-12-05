// Buscar y ordenar optativas (lógica pura). El catálogo de UADE vive en
// `data/optativas.ts` y se carga aparte.

export interface Optativa {
  cod: string
  nom: string
  /** correlativas, como las lista UADE (códigos) */
  pide?: readonly string[]
  /** prerrequisito ("30 materias") */
  req?: string
}

const orden = new Intl.Collator('es', { sensitivity: 'base' })

/** En orden alfabético castellano: "Álgebra" va con la A. */
export function ordenAlfabetico(lista: readonly Optativa[]): Optativa[] {
  return [...lista].sort((a, b) => orden.compare(a.nom, b.nom))
}

/** Para buscar sin importar mayúsculas ni tildes: "algebra" encuentra "Álgebra". */
export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Las que coinciden con lo que escribiste (cada palabra, en cualquier parte del nombre o el código). */
export function buscarOptativas(lista: readonly Optativa[], texto: string): Optativa[] {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean)
  if (!palabras.length) return [...lista]
  return lista.filter((o) => {
    const donde = normalizar(o.nom) + ' ' + o.cod.toLowerCase()
    return palabras.every((p) => donde.includes(p))
  })
}
