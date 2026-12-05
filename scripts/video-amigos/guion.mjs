// El guion del video "¿Vas a la UADE?" — la ÚNICA fuente de tiempos.
//
// Sin historia: el video vende. Un gancho ("¿Vas a la UADE? ¿Te perdés…?") y
// después la app, función por función, cada una con una frase que dice qué
// resuelve: cuánto te falta, qué podés cursar, el árbol de correlativas, qué
// amigos pueden cursar con vos, anotarte al mismo pack y tu promedio.
//
// Todo va sobre una grilla musical: 100 pulsos por minuto, cuatro tiempos por
// compás. Cada corte, toque y frase cae en un tiempo exacto.
//
// De acá salen: qué captura se ve (capturar.mjs + componer.mjs), qué textos hay
// en pantalla (componer.html) y qué suena (sonido.py, vía guion.json).

export const FPS = 30
export const COMPAS = 2.4 // segundos (cuatro tiempos de 0,6)
/** El instante en que empieza un compás (y, si se pide, uno de sus cuatro tiempos). */
export const T = (compas, tiempo = 0) => Math.round((compas * COMPAS + tiempo * (COMPAS / 4)) * 1000) / 1000
export const DUR = T(21)

/** La pantalla del celular que se graba: chica, para que entre entera en el video. */
export const PANTALLA = { width: 390, height: 667 }
/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja1: 30, sube: 30, baja2: 36, arbol: 66, insc: 24, materias: 30 }

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  const tomas = [] //   { t, img }
  const sonido = [] //  { t, tipo, ... }
  const titulos = [] // la frase de arriba: { t0, t1, texto }
  const toques = [] //  { t, id }  → la posición sale de la captura

  const toma = (t, img) => tomas.push({ t: r3(t), img })
  const toque = (t, id) => {
    toques.push({ t: r3(t), id })
    sonido.push({ t: r3(t), tipo: 'toque' })
  }
  const recorrido = (t, base) => {
    for (let i = 1; i <= CUADROS[base]; i++) toma(t + (i - 1) / FPS, cuadro(base, i))
    return r3(t + CUADROS[base] / FPS)
  }
  const corte = (t) => sonido.push({ t: r3(t - 0.1), tipo: 'whoosh' })
  const frase = (t0, t1, texto) => titulos.push({ t0, t1: t1 - 0.12, texto })

  // ── 0 · El gancho ──
  const gancho = {
    uno: { t: T(0, 0.25), texto: '¿Vas a la UADE?' },
    dos: { t: T(0, 2), texto: '¿Te perdés con el plan, las correlativas y los packs?' },
    marca: { t: T(1, 1.5), texto: '¿Cuánto me falta?' },
  }
  sonido.push({ t: gancho.uno.t, tipo: 'golpe' }, { t: gancho.dos.t, tipo: 'golpe' }, { t: gancho.marca.t, tipo: 'marca' })

  // ── 1 · Marcás lo que aprobaste ──
  const app = T(2)
  corte(app)
  toma(app, 'inicio')
  frase(T(2, 0.5), T(4), 'Marcá lo que aprobaste')
  recorrido(T(2, 2), 'baja1')
  const aprobar = T(3, 1)
  toque(aprobar, 'aprobar')
  toma(aprobar + 0.1, 'anio1')
  sonido.push({ t: aprobar + 0.1, tipo: 'aprobar', cuantas: 11 })

  // ── 2 · Y ves cuánto te falta ──
  recorrido(T(4), 'sube')
  toma(T(4, 2), 'hero')
  frase(T(4), T(5, 2), 'Y ves cuánto te falta')

  // ── 3 · Lo que ya podés cursar ──
  recorrido(T(5, 2), 'baja2')
  frase(T(5, 2), T(7), 'Lo que ya podés cursar')

  // ── 4 · El árbol de correlativas ──
  toque(T(7), 'corr')
  toma(T(7) + 0.1, 'corr')
  frase(T(7), T(8), 'Qué necesita y qué habilita')
  toque(T(8), 'verArbol')
  const arbol = T(8) + 0.1
  toma(arbol, cuadro('arbol', 0))
  corte(arbol)
  recorrido(T(8, 2), 'arbol')
  frase(T(8), T(10), 'Todo el árbol de correlativas')

  // ── 5 · Amigos ──
  corte(T(10))
  toma(T(10), 'circulitos')
  frase(T(10), T(11), 'Qué amigos pueden cursarla')
  toque(T(10, 3.5), 'amigos')
  toma(T(11), 'amigos')
  sonido.push({ t: T(11), tipo: 'abre' })
  frase(T(11), T(12), 'Materias en común y su pack')

  // ── 6 · Inscripción: el mismo pack que tus amigos ──
  toque(T(12), 'inscripcion')
  toma(T(12) + 0.1, 'insc')
  recorrido(T(12, 1), 'insc')
  frase(T(12), T(13), 'A qué pack va cada amigo')
  const mismo = T(12, 3.5)
  toque(mismo, 'mismo')
  toma(mismo + 0.1, 'anotado')
  sonido.push({ t: mismo + 0.1, tipo: 'acento' })
  frase(T(13), T(14), 'Anotate al mismo, con un toque')
  recorrido(T(14), 'materias')
  frase(T(14), T(15), 'Elegís en qué materias')
  const guardar = T(14, 2.5)
  toque(guardar, 'guardar')
  toma(guardar + 0.1, 'guardado')
  toma(T(15, 2), 'cerrado')
  frase(T(15), T(16, 2), 'Y tu plan se actualiza solo')

  // ── 7 · Notas ──
  toque(T(16, 2), 'notas')
  toma(T(16, 2) + 0.1, 'notas')
  sonido.push({ t: T(16, 2) + 0.1, tipo: 'abre' })
  frase(T(16, 2), T(18), 'Y tu promedio, al día')

  // ── 8 · El cierre ──
  const cierre = {
    t0: T(18),
    marca: { t: T(18, 0.25), texto: '¿Cuánto me falta?' },
    gratis: { t: T(18, 1.5), texto: 'Gratis. Para tu carrera de UADE.' },
    url: { t: T(18, 2.5), texto: 'cuantomefalta.app' },
    carreras: { t: T(19, 1.5), texto: ['Ing. en Informática · Desarrollo de Software', 'Gestión de TI · IA y Ciencia de Datos'] },
    pedido: { t: T(19, 3), texto: '¿No está tu carrera? Comentá cuál.' },
    chico: { t: T(20, 1), texto: 'Hecha por una estudiante de UADE · no es oficial de UADE' },
  }

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'Gancho', t: T(1, 1) },
    { momento: 'Gancho', t: T(1, 3.5) },
    { momento: 'Aprobadas', t: T(3, 3), nota: 'aprobar el año' },
    { momento: 'Cuánto falta', t: T(5) },
    { momento: 'Disponibles', t: T(6, 2) },
    { momento: 'Árbol', t: T(7, 3), nota: 'qué necesita y qué habilita' },
    { momento: 'Árbol', t: T(9, 3), nota: 'la cadena' },
    { momento: 'Amigos', t: T(10, 2.5), nota: 'circulitos' },
    { momento: 'Amigos', t: T(11, 2.5), nota: 'en común y pack' },
    { momento: 'Inscripción', t: T(13, 2), nota: 'mismo pack' },
    { momento: 'Inscripción', t: T(16), nota: 'plan actualizado' },
    { momento: 'Notas', t: T(17, 2) },
    { momento: 'Cierre', t: DUR - 1.2 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    pantalla: PANTALLA,
    marcas: { app, aprobar, arbol, mismo, guardar, cierre: cierre.t0 },
    tomas,
    titulos,
    toques,
    gancho,
    cierre,
    sonido,
    hoja,
  }
}
