// El guion del video "¿Vas a la UADE?" — la ÚNICA fuente de tiempos.
//
// El formato: preguntas. "¿Vas a la UADE? Seguro te preguntaste esto:" y después
// las preguntas que se hace cualquiera que cursa, cada una en grande, y la app
// que la contesta. La última es "¿Y cuánto me falta?": el nombre de la app. El
// logo no aparece hasta ahí — es el remate.
//
// Todo va sobre una grilla musical: 100 pulsos por minuto, cuatro tiempos por
// compás. Cada pregunta ocupa un compás (la música se corta) y la respuesta
// entra con el beat.
//
// De acá salen: qué captura se ve (capturar.mjs + componer.mjs), qué textos hay
// en pantalla (componer.html) y qué suena (sonido.py, vía guion.json).

export const FPS = 30
export const COMPAS = 2.4 // segundos (cuatro tiempos de 0,6)
/** El instante en que empieza un compás (y, si se pide, uno de sus cuatro tiempos). */
export const T = (compas, tiempo = 0) => Math.round((compas * COMPAS + tiempo * (COMPAS / 4)) * 1000) / 1000
export const DUR = T(19)

/** La pantalla del celular que se graba: chica, para que entre entera en el video. */
export const PANTALLA = { width: 390, height: 667 }
/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja1: 30, baja2: 36, arbol: 66, sube: 45 }

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  const tomas = [] //     { t, img }
  const sonido = [] //    { t, tipo, ... }  (los efectos; la música sale de las marcas)
  const preguntas = [] // la pregunta, en grande: { t0, t1, texto }
  const titulos = [] //   la respuesta, en la franja de arriba: { t0, t1, texto }
  const toques = [] //    { t, id }  → la posición sale de la captura

  const toma = (t, img) => tomas.push({ t: r3(t), img })
  const toque = (t, id) => {
    toques.push({ t: r3(t), id })
    sonido.push({ t: r3(t), tipo: 'toque' })
  }
  const recorrido = (t, base) => {
    for (let i = 1; i <= CUADROS[base]; i++) toma(t + (i - 1) / FPS, cuadro(base, i))
    return r3(t + CUADROS[base] / FPS)
  }
  const frase = (t0, t1, texto) => titulos.push({ t0: r3(t0), t1: r3(t1 - 0.12), texto })
  /** Una pregunta ocupa el compás `c` entero; la respuesta arranca en el siguiente. */
  const pregunta = (c, texto) => {
    preguntas.push({ t0: T(c), t1: T(c + 1), texto })
    sonido.push({ t: T(c), tipo: 'pregunta' }, { t: T(c + 1) - 0.1, tipo: 'whoosh' })
  }

  // ── El gancho ──
  const gancho = {
    uno: { t: T(0, 0.25), texto: '¿Vas a la UADE?' },
    dos: { t: T(1), texto: 'Seguro te preguntaste esto:' },
  }
  const finGancho = T(2)

  // ── 1 · ¿Qué puedo cursar? ──
  pregunta(2, '¿Qué puedo cursar el cuatri que viene?')
  toma(T(3), 'inicio')
  frase(T(3, 0.25), T(4, 2.5), 'Marcás lo que aprobaste')
  recorrido(T(3, 1), 'baja1')
  toque(T(4), 'aprobar')
  toma(T(4) + 0.1, 'anio1')
  sonido.push({ t: T(4) + 0.1, tipo: 'aprobar', cuantas: 11 })
  recorrido(T(4, 2.5), 'baja2')
  frase(T(5, 0.5), T(6), 'Lo dorado, ya lo podés cursar')

  // ── 2 · ¿Qué pasa si dejo Cálculo I? ──
  pregunta(6, '¿Qué pasa si dejo Cálculo I para después?')
  toma(T(7), cuadro('baja2', CUADROS.baja2))
  toque(T(7, 1.5), 'corr')
  toma(T(7, 1.5) + 0.1, 'corr')
  frase(T(7, 2), T(8, 1.75), 'Mirá lo que habilita')
  toque(T(8, 1.75), 'verArbol')
  toma(T(8, 1.75) + 0.1, cuadro('arbol', 0))
  sonido.push({ t: T(8, 1.75), tipo: 'whoosh' })
  recorrido(T(8, 3), 'arbol')
  frase(T(8, 2), T(10), 'Si la dejás, se traba todo esto')

  // ── 3 · ¿Con quién la curso? ──
  pregunta(10, '¿Con quién de mis amigos la curso?')
  toma(T(11), 'circulitos')
  frase(T(11, 0.25), T(12), 'Quién puede cursarla con vos')
  toque(T(11, 3.5), 'amigos')
  toma(T(12), 'amigos')
  sonido.push({ t: T(12), tipo: 'whoosh' })
  frase(T(12, 0.25), T(13), 'Cuántas materias comparten')

  // ── 4 · ¿Y cuánto me falta? El nombre de la app ──
  pregunta(13, '¿Y cuánto me falta?')
  recorrido(T(14), 'sube')
  toma(T(14, 2.5), 'hero')
  frase(T(14, 2.5), T(16), '41. Y sabés cuáles.')

  // ── El remate: la pregunta era la app ──
  const cierre = {
    t0: T(16),
    marca: { t: T(16, 0.25), texto: '¿Cuánto me falta?' },
    url: { t: T(16, 2), texto: 'cuantomefalta.app' },
    chico: { t: T(17, 1), texto: 'Gratis · hecha por una estudiante de UADE · no es oficial de UADE' },
  }
  sonido.push({ t: cierre.t0 - 0.1, tipo: 'whoosh' })

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'Gancho', t: T(1, 3) },
    { momento: 'Pregunta 1', t: T(2, 3) },
    { momento: 'Respuesta 1', t: T(4, 1.5), nota: 'aprobar 1° año' },
    { momento: 'Respuesta 1', t: T(5, 3), nota: 'lo disponible' },
    { momento: 'Pregunta 2', t: T(6, 3) },
    { momento: 'Respuesta 2', t: T(8), nota: 'qué habilita' },
    { momento: 'Respuesta 2', t: T(9, 3.5), nota: 'el árbol' },
    { momento: 'Pregunta 3', t: T(10, 3) },
    { momento: 'Respuesta 3', t: T(11, 2.5), nota: 'circulitos' },
    { momento: 'Respuesta 3', t: T(12, 3), nota: 'Amigos' },
    { momento: 'Pregunta 4', t: T(13, 3) },
    { momento: 'Respuesta 4', t: T(15, 2), nota: 'cuánto falta' },
    { momento: 'Remate', t: DUR - 1.2 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    pantalla: PANTALLA,
    marcas: { finGancho, cierre: cierre.t0 },
    tomas,
    preguntas,
    titulos,
    toques,
    gancho,
    cierre,
    sonido,
    hoja,
  }
}
