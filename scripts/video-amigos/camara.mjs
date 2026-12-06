// La cámara: el celular, siempre entero y en el mismo lugar.
//
// El celular entra completo entre la franja de los textos y la franja de abajo de
// TikTok, con su barra de Notas y Amigos a la vista, y debajo la frase (donde se
// leen los subtítulos: el ojo no tiene que ir y venir de arriba a abajo).

export const ESCALA = 1
export const ARRIBA = 250 // borde de arriba del celular (justo debajo de la franja de TikTok)
export const ABAJO = 1335 // borde de abajo: debajo va la frase, como un subtítulo
export const CENTRO_X = 520 // un poco a la izquierda: a la derecha está la columna de TikTok

export const MOVIMIENTO = {
  // Sin giros ni deslizamientos: lo único que se mueve solo es un acercamiento
  // casi imperceptible dentro de cada plano. El resto del movimiento es el de la
  // app (scroll, toques), las lupas y las frases.
  acercaPorSeg: 0.002,
  acercaMax: 0.025,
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
