// La cámara: el celular, siempre en el mismo lugar.
//
// Sin zooms ni paneos (marean): el celular queda fijo, un poco más grande que el
// tamaño natural, con su borde de arriba debajo de la franja de los textos. Lo que
// se mueve es la app (cuando se desplaza la pantalla) y las tomas, que cambian
// por corte. La grabación ya deja lo importante en la parte de arriba de la
// pantalla, que es lo que queda fuera de la franja de abajo de TikTok.

export const ESCALA = 682 / 390
export const ZOOM = 1.05
export const ARRIBA = 450 // dónde empieza el celular en el cuadro de 1920
export const CENTRO_X = 520 // un poco a la izquierda: a la derecha está la columna de TikTok

export function construirCamara() {
  const s = ESCALA * ZOOM
  return { claves: [{ t: 0, k: ZOOM, tx: CENTRO_X - 195 * s, ty: ARRIBA, e: 'corte' }] }
}
