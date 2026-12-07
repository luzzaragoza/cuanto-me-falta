// Un color por persona y por grupo (7-dic: "todo es el mismo color"). Sale del nombre o
// del id, así que es siempre el mismo en todas las pantallas y en todos los teléfonos.
// Son tonos suaves que no se confunden con los de los estados (verde aprobada, violeta
// cursando, naranja final): rosa, celeste, menta, durazno, lavanda y dorado.

export const TONOS = 6

/** `tono-0` … `tono-5`, estable para la misma clave. */
export function tono(clave: string): string {
  let h = 0
  for (const c of clave) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return `tono-${h % TONOS}`
}
