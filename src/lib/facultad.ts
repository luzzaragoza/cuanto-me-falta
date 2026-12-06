// Elegir la facultad de un plan en la administración: una que ya existe o una nueva.
// Sin React: lo usan el alta y el editor (`admin/CampoFacultad.tsx`).

/** Lo mínimo de una facultad que hace falta acá (`FacultadAdmin` lo cumple). */
export interface FacultadElegible {
  id: number
  nombre: string
}

export type EleccionFacultad = { id: number } | { nueva: string } | null

export const NUEVA = '__nueva__'

/** El nombre tal como va a quedar, o `null` si todavía no se eligió nada válido. */
export function nombreElegido(e: EleccionFacultad, facultades: readonly FacultadElegible[]): string | null {
  if (e === null) return null
  if ('id' in e) return facultades.find((f) => f.id === e.id)?.nombre ?? null
  const n = e.nueva.trim()
  return n ? n : null
}

/**
 * Si lo que se escribió como "nueva" ya existe (sin mirar mayúsculas ni espacios), es
 * esa: así no quedan "Ciencias Económicas" y "ciencias economicas " como dos facultades.
 */
export function resolverEleccion(e: EleccionFacultad, facultades: readonly FacultadElegible[]): EleccionFacultad {
  if (e === null || 'id' in e) return e
  const clave = normalizar(e.nueva)
  const ya = facultades.find((f) => normalizar(f.nombre) === clave)
  return ya ? { id: ya.id } : e
}

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

