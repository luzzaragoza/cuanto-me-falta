// La cámara: el celular, siempre entero y en el mismo lugar.
//
// El celular entra completo entre la franja de los textos y la franja de abajo de
// TikTok, con su barra de Notas y Amigos a la vista. Para que no se vea fijo, sin
// abusar de los zooms (marean), componer.html le suma movimiento por plano:
//   · entra desde abajo con un rebote, y al final cae
//   · en cada corte se desliza apenas desde un costado (alternando) y queda un
//     poquito inclinado
//   · dentro de cada plano se acerca muy de a poco (3,5 % como mucho)

export const ESCALA = 1
export const ARRIBA = 392 // borde de arriba del celular, en el cuadro de 1920
export const ABAJO = 1490 // borde de abajo: justo antes de la franja de TikTok
export const CENTRO_X = 520 // un poco a la izquierda: a la derecha está la columna de TikTok

export const MOVIMIENTO = {
  giro: 1.2, //        grados de inclinación en cada plano (alterna el signo)
  desliza: 80, //      cuánto se corre desde el costado al entrar un plano (px)
  acercaPorSeg: 0.003, // cuánto se acerca por segundo dentro de un plano
  acercaMax: 0.035, //  y como mucho
}

export function construirCamara(g) {
  const k = (ABAJO - ARRIBA) / g.pantalla.height
  return {
    claves: [{ t: 0, k, tx: CENTRO_X - (g.pantalla.width / 2) * k, ty: ARRIBA, e: 'corte' }],
    planos: g.planos,
    salida: g.marcas.cierre,
    movimiento: MOVIMIENTO,
  }
}
