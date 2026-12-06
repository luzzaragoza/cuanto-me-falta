// Agrupa las carreras por facultad para los selectores de carrera (6-dic: "el selector
// de carrera debería tener un divisor por facultad").
//
// La facultad es un dato del plan: tabla `facultad` en la base (025), que el admin elige
// al cargar el plan, y `facultad` en el JSON del plan (bundle, vista y caché). Acá solo
// se agrupa. Un plan sin facultad (un caché anterior a la 025) cae en "Otras carreras",
// al final.

export const OTRAS = 'Otras carreras'

export interface GrupoFacultad<P> {
  facultad: string
  planes: P[]
}

type ConFacultad = { universidad: string; facultad?: string | null }

/**
 * Agrupa los planes por facultad. Las facultades van en el orden en que aparece su
 * primera carrera (o sea, el orden del registro), y dentro de cada una se respeta ese
 * mismo orden. "Otras carreras" va siempre al final.
 *
 * La clave es universidad + facultad: dos universidades con una "Ciencias Económicas"
 * cada una son dos grupos, no uno.
 */
export function porFacultad<P extends ConFacultad>(planes: readonly P[]): GrupoFacultad<P>[] {
  const grupos = new Map<string, GrupoFacultad<P>>()
  const otras: P[] = []
  for (const p of planes) {
    const f = p.facultad?.trim()
    if (!f) {
      otras.push(p)
      continue
    }
    const clave = `${p.universidad}\u0000${f}`
    const g = grupos.get(clave)
    if (g) g.planes.push(p)
    else grupos.set(clave, { facultad: f, planes: [p] })
  }
  return otras.length ? [...grupos.values(), { facultad: OTRAS, planes: otras }] : [...grupos.values()]
}
