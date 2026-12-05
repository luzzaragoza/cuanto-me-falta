// El guion del video "Anótense juntos" — la ÚNICA fuente de tiempos.
//
// La historia: inscripciones. El grupo de la facu es un caos ("¿a qué pack se
// anotan?", "¿qué podemos cursar juntos?"). Juli abre la app: en el plan ve qué
// amigos pueden cursar cada materia, en Amigos cuántas tienen en común y a qué
// pack van, y en Inscripción se anota al mismo pack que Sofi con un toque. Vuelve
// al grupo con la respuesta. Y la abuela, como siempre, anota.
//
// Todo va sobre una grilla musical: 100 pulsos por minuto, cuatro tiempos por
// compás. Cada mensaje, corte y toque cae en un tiempo o en una fracción exacta.
//
// De acá salen: qué captura se ve (capturar.mjs + componer.mjs), qué mensajes y
// textos hay en pantalla (componer.html) y qué suena (sonido.py, vía guion.json).

export const FPS = 30
export const COMPAS = 2.4 // segundos (cuatro tiempos de 0,6)
/** El instante en que empieza un compás (y, si se pide, uno de sus cuatro tiempos). */
export const T = (compas, tiempo = 0) => Math.round((compas * COMPAS + tiempo * (COMPAS / 4)) * 1000) / 1000
export const DUR = T(22)

/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja: 45, sofi: 36, insc: 30, materias: 36 }

/** Quiénes hablan, y el color de su inicial. */
export const PERSONAS = {
  juli: { nombre: 'Juli' },
  mati: { nombre: 'Mati', color: '#e9e0cc' },
  sofi: { nombre: 'Sofi', color: '#f6ebc9' },
  cami: { nombre: 'Cami', color: '#e7f4ed' },
  nico: { nombre: 'Nico', color: '#f2ecfb' },
  abu: { nombre: 'Abu', color: '#fdeedf' },
}

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  const tomas = [] //   { t, img }
  const sonido = [] //  { t, tipo, ... }
  const chats = [] //   { t0, t1, titulo, mensajes: [{ t, quien, texto }] }
  const fichas = [] //  la ficha de arriba: { t0, t1, texto }
  const titulos = [] // la frase resaltada: { t0, t1, texto }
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
  /** Un chat: la lista de mensajes, cada uno con su compás y tiempo. */
  const chat = (t0, t1, titulo, mensajes) => {
    // el quinto dato, si está: cuántos segundos se lo ve escribiendo antes
    const ms = mensajes.map(([c, tiempo, quien, texto, tipea = 0]) => ({ t: T(c, tiempo), quien, texto, tipea }))
    chats.push({ t0, t1, titulo, mensajes: ms })
    for (const m of ms) sonido.push({ t: m.t, tipo: m.quien === 'juli' ? 'pop_yo' : 'pop', quien: m.quien })
    return ms
  }

  // ── 0 · El grupo, en inscripciones. Todos preguntan, nadie sabe. ──
  fichas.push({ t0: 0, t1: T(4) - 0.05, texto: 'Inscripciones 2027' })
  chat(0, T(4) - 0.05, 'Los de 1°', [
    [0, 1, 'mati', '¿A qué pack se anotan?'],
    [0, 3, 'sofi', 'Yo al 1478. Creo.'],
    [1, 1, 'cami', '¿Ese es de mi carrera?'],
    [1, 2.5, 'nico', '¿Qué materias tiene el 1478?'],
    [1, 3.5, 'mati', '¿Qué podemos cursar juntos?'],
    [2, 0.5, 'sofi', 'Ni idea. Pasen capturas'],
    [2, 1.25, 'nico', '¿Física quién la puede cursar?'],
    [2, 2, 'cami', 'Me perdí'],
    [2, 3, 'mati', '¿Y Juli?'],
    [3, 1.5, 'juli', 'Pará, me fijo.', 1.4],
  ])
  // Antes de "¿Y Juli?" se corta todo: un instante de silencio.
  sonido.push({ t: T(2, 3), tipo: 'freno' })

  // ── 1 · En el plan: quién puede cursar cada materia con vos ──
  corte(T(4))
  fichas.push({ t0: T(4), t1: T(6) - 0.05, texto: 'En tu plan' })
  toma(T(4), 'inicio')
  const baja = T(4, 1)
  recorrido(baja, 'baja')
  titulos.push({ t0: T(5), t1: T(6) - 0.1, texto: 'Quién puede cursarla con vos.' })
  toma(T(5, 3), 'plan-barra')
  toque(T(5, 3.6), 'amigos')

  // ── 2 · Amigos: cuántas tienen en común y a qué pack van ──
  fichas.push({ t0: T(6), t1: T(10) - 0.05, texto: 'Amigos' })
  toma(T(6), 'amigos')
  sonido.push({ t: T(6), tipo: 'abre' })
  titulos.push({ t0: T(6, 1), t1: T(8) - 0.1, texto: 'Cuántas tienen en común. Y su pack.' })
  toque(T(7, 3.5), 'sofi')

  // ── 3 · La ficha de Sofi ──
  toma(T(8), 'sofi')
  titulos.push({ t0: T(8, 0.5), t1: T(10) - 0.1, texto: 'Todo lo que pueden cursar juntos.' })
  recorrido(T(9), 'sofi')

  // ── 4 · Inscripción: a qué pack van, y anotarse al mismo ──
  fichas.push({ t0: T(10), t1: T(15) - 0.05, texto: 'Inscripción' })
  toma(T(10), 'amigos-2')
  toque(T(10, 1), 'inscripcion')
  toma(T(10, 1.1), 'insc')
  recorrido(T(10, 2), 'insc')
  titulos.push({ t0: T(11), t1: T(12) - 0.1, texto: 'Sofi y Mati van al 1478.' })
  const mismo = T(11, 3)
  toque(mismo, 'mismo')
  toma(mismo + 0.1, 'anotado')
  sonido.push({ t: mismo + 0.1, tipo: 'acento' })
  titulos.push({ t0: T(12), t1: T(13) - 0.1, texto: 'Anotarte al mismo: un toque.' })
  recorrido(T(13), 'materias')
  titulos.push({ t0: T(13), t1: T(14) - 0.1, texto: 'Elegís en qué materias.' })
  const guardar = T(13, 2.5)
  toque(guardar, 'guardar')
  toma(guardar + 0.1, 'guardado')
  toma(T(14), 'mismo')
  titulos.push({ t0: T(14), t1: T(15) - 0.1, texto: 'Mismo pack. Mismas materias.' })

  // ── 5 · De vuelta en el grupo, con la respuesta ──
  corte(T(15))
  fichas.push({ t0: T(15), t1: T(17) - 0.05, texto: 'Inscripciones 2027' })
  chat(T(15), T(17) - 0.05, 'Los de 1°', [
    [15, 0.5, 'juli', 'Me anoté al 1478.'],
    [15, 2, 'sofi', '¡Somos tres!'],
    [15, 3.25, 'mati', 'Programación II juntos'],
    [16, 0.5, 'nico', '¿Cómo supiste?'],
    [16, 2, 'juli', 'Te paso el link.', 0.6],
  ])

  // ── 6 · Y la abuela, que anota ──
  corte(T(17))
  chat(T(17), T(19) - 0.05, 'Abu', [
    [17, 0.5, 'abu', '¿Y con quién cursás este año?'],
    [17, 2.5, 'juli', 'Con Sofi y Mati. Mismo pack.'],
    [18, 0.5, 'abu', 'Anotado.', 0.9],
  ])
  sonido.push({ t: T(18, 0.9), tipo: 'lapiz' })

  // ── 7 · El cierre ──
  corte(T(19))
  const cierre = {
    t0: T(19),
    frase: { t: T(19, 0.5), texto: 'Anótense juntos.' },
    url: { t: T(19, 2), texto: 'cuantomefalta.app' },
    link: { t: T(20), texto: 'Pasale el link a tu grupo.' },
    chico: { t: T(20, 2), texto: 'Gratis · Amigos se usa con tu cuenta de Google · solo te ven los amigos que aceptás · no es oficial de UADE' },
  }

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'El grupo', t: T(3, 3) },
    { momento: 'En tu plan', t: T(5, 2), nota: 'los circulitos de amigos' },
    { momento: 'Amigos', t: T(7, 2), nota: 'en común y pack' },
    { momento: 'Amigos', t: T(9, 3.8), nota: 'la ficha de Sofi' },
    { momento: 'Inscripción', t: T(11, 2), nota: 'los packs de los amigos' },
    { momento: 'Inscripción', t: T(12, 2), nota: 'anotarse al mismo' },
    { momento: 'Inscripción', t: T(13, 2), nota: 'las materias' },
    { momento: 'Inscripción', t: T(14, 2), nota: 'con vos en 4 materias' },
    { momento: 'El grupo', t: T(16, 3.5) },
    { momento: 'Abu', t: T(18, 3) },
    { momento: 'Cierre', t: DUR - 1.2 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    marcas: { baja, mismo, guardar, cierre: cierre.t0 },
    tomas,
    chats,
    fichas,
    titulos,
    toques,
    cierre,
    personas: PERSONAS,
    sonido,
    hoja,
  }
}
