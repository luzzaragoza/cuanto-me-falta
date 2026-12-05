// El guion del video "Anótense juntos" — la ÚNICA fuente de tiempos.
//
// La historia: inscripciones. El grupo de la facu es un caos ("¿a qué pack se
// anotan?", "¿qué podemos cursar juntos?"). Juli abre la app: en el plan ve qué
// amigos pueden cursar cada materia, en Amigos cuántas tienen en común y a qué
// pack van, y en Inscripción se anota al mismo pack que Sofi con un toque. Vuelve
// al grupo con la respuesta.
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
export const DUR = T(24)

/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja: 45, sofi: 36, insc: 30, materias: 36 }

/** Quiénes hablan, y el color de su inicial. */
export const PERSONAS = {
  juli: { nombre: 'Juli' },
  mati: { nombre: 'Mati', color: '#e9e0cc' },
  sofi: { nombre: 'Sofi', color: '#f6ebc9' },
  cami: { nombre: 'Cami', color: '#e7f4ed' },
  nico: { nombre: 'Nico', color: '#f2ecfb' },
}

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  const tomas = [] //   { t, img }
  const sonido = [] //  { t, tipo, ... }
  const chats = [] //   { t0, t1, titulo, mensajes: [{ t, quien, texto }] }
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
  /** Un chat: la lista de mensajes, cada uno con su compás y tiempo. */
  const chat = (t0, t1, titulo, subtitulo, mensajes) => {
    // el quinto dato, si está: cuántos segundos se lo ve escribiendo antes
    const ms = mensajes.map(([c, tiempo, quien, texto, tipea = 0]) => ({ t: T(c, tiempo), quien, texto, tipea }))
    chats.push({ t0, t1, titulo, subtitulo, mensajes: ms })
    for (const m of ms) sonido.push({ t: m.t, tipo: m.quien === 'juli' ? 'pop_yo' : 'pop', quien: m.quien })
    return ms
  }

  // Los mensajes van de a uno cada tres tiempos (1,8 s): da para leerlos.
  // ── 0 · El grupo, en inscripciones. Todos preguntan, nadie sabe. ──
  const app = T(5)
  chat(0, app - 0.05, 'Los de 1°', 'Inscripciones 2027', [
    [0, 1, 'mati', '¿A qué pack se anotan?'],
    [1, 0, 'sofi', 'Yo al 1478. Creo.'],
    [1, 3, 'nico', '¿Qué materias tiene el 1478?'],
    [2, 2, 'mati', '¿Qué podemos cursar juntos?'],
    [3, 1, 'cami', 'Me perdí'],
    [4, 0, 'mati', '¿Y Juli?'],
    [4, 1.75, 'juli', 'Pará, me fijo.', 1.0],
  ])
  // En "¿Y Juli?" se corta la música: hasta la app, solo el silencio y el redoble.
  sonido.push({ t: T(4), tipo: 'freno' })

  // ── 1 · En el plan: quién puede cursar cada materia con vos ──
  corte(app)
  toma(app, 'inicio')
  const baja = T(5, 1)
  recorrido(baja, 'baja')
  frase(T(5, 2.5), T(7), 'Quién puede cursarla con vos')

  // ── 2 · Amigos: cuántas tienen en común y a qué pack van ──
  corte(T(7))
  toma(T(7), 'amigos')
  sonido.push({ t: T(7), tipo: 'abre' })
  frase(T(7, 0.5), T(9), 'Materias en común y su pack')
  toque(T(8, 3.5), 'sofi')

  // ── 3 · La ficha de Sofi ──
  toma(T(9), 'sofi')
  frase(T(9, 0.5), T(11), 'Todo lo que pueden cursar juntos')
  recorrido(T(10), 'sofi')

  // ── 4 · Inscripción: a qué pack van, y anotarse al mismo ──
  toma(T(11), 'amigos-2')
  toque(T(11, 1), 'inscripcion')
  toma(T(11, 1.1), 'insc')
  recorrido(T(11, 2), 'insc')
  frase(T(11, 3), T(13), 'Sofi y Mati van al 1478')
  const mismo = T(12, 3)
  toque(mismo, 'mismo')
  toma(mismo + 0.1, 'anotado')
  sonido.push({ t: mismo + 0.1, tipo: 'acento' })
  frase(T(13), T(14), 'Te anotás con un toque')
  recorrido(T(14), 'materias')
  frase(T(14), T(15), 'Elegís en qué materias')
  const guardar = T(14, 3)
  toque(guardar, 'guardar')
  toma(guardar + 0.1, 'guardado')
  toma(T(15), 'mismo')
  frase(T(15), T(17), 'Mismo pack, mismas materias')

  // ── 5 · De vuelta en el grupo, con la respuesta ──
  const vuelta = T(17)
  corte(vuelta)
  chat(vuelta, T(21) - 0.05, 'Los de 1°', 'Inscripciones 2027', [
    [17, 0.5, 'juli', 'Me anoté al 1478.'],
    [18, 0, 'sofi', '¡Somos tres!'],
    [18, 3, 'mati', 'Programación II juntos'],
    [19, 2, 'nico', '¿Cómo supiste?'],
    [20, 1, 'juli', 'Te paso el link.', 0.9],
  ])

  // ── 6 · El cierre ──
  corte(T(21))
  const cierre = {
    t0: T(21),
    frase: { t: T(21, 0.5), texto: 'Anótense juntos.' },
    url: { t: T(21, 2), texto: 'cuantomefalta.app' },
    link: { t: T(22), texto: 'Pasale el link a tu grupo.' },
    chico: { t: T(22, 2), texto: 'Gratis · Amigos se usa con tu cuenta de Google · solo te ven los amigos que aceptás · no es oficial de UADE' },
  }

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'El grupo', t: T(2, 3.5) },
    { momento: 'El grupo', t: T(4, 3.8), nota: '«¿Y Juli?»' },
    { momento: 'En tu plan', t: T(6, 2), nota: 'los circulitos de amigos' },
    { momento: 'Amigos', t: T(8, 2), nota: 'en común y pack' },
    { momento: 'Amigos', t: T(10, 3.8), nota: 'la ficha de Sofi' },
    { momento: 'Inscripción', t: T(12, 2), nota: 'los packs de los amigos' },
    { momento: 'Inscripción', t: T(13, 2), nota: 'anotarse al mismo' },
    { momento: 'Inscripción', t: T(14, 2.5), nota: 'las materias' },
    { momento: 'Inscripción', t: T(16), nota: 'mismo pack' },
    { momento: 'El grupo', t: T(20, 3.5) },
    { momento: 'Cierre', t: DUR - 1.2 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    marcas: { app, baja, mismo, guardar, vuelta, cierre: cierre.t0 },
    tomas,
    chats,
    titulos,
    toques,
    cierre,
    personas: PERSONAS,
    sonido,
    hoja,
  }
}
