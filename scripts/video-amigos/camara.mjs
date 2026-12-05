// La cámara: el celular, siempre entero y en el mismo lugar.
//
// Sin zooms ni paneos (marean). El celular entra completo entre la franja de los
// textos y la franja de abajo de TikTok, con su barra de Notas y Amigos a la
// vista. Lo que se mueve es la app (cuando se desplaza la pantalla) y las tomas,
// que cambian por corte.

export const ESCALA = 1
export const ARRIBA = 392 // borde de arriba del celular, en el cuadro de 1920
export const ABAJO = 1490 // borde de abajo: justo antes de la franja de TikTok
export const CENTRO_X = 520 // un poco a la izquierda: a la derecha está la columna de TikTok

export function construirCamara(g) {
  const k = (ABAJO - ARRIBA) / g.pantalla.height
  return { claves: [{ t: 0, k, tx: CENTRO_X - (g.pantalla.width / 2) * k, ty: ARRIBA, e: 'corte' }] }
}
