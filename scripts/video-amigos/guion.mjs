// El guion del video "¿Vas a la UADE?" — la ÚNICA fuente de tiempos.
//
// Sin historia: el video vende. Un gancho ("¿Vas a la UADE? ¿Te perdés…?") y
// después la app, función por función, cada una con una frase que dice qué
// resuelve: cuánto te falta, qué podés cursar, el árbol de correlativas, qué
// amigos pueden cursar con vos y tu promedio.
//
// Todo va sobre una grilla de 100 pulsos por minuto, cuatro tiempos por compás:
// cada corte, toque y frase cae en un tiempo exacto. El video lleva solo efectos
// de sonido; la canción se le agrega en TikTok.
//
// De acá salen: qué captura se ve (capturar.mjs + componer.mjs), qué textos hay
// en pantalla (componer.html) y qué suena (sonido.py, vía guion.json).

export const FPS = 30
export const COMPAS = 2.4 // segundos (cuatro tiempos de 0,6)
/** El instante en que empieza un compás (y, si se pide, uno de sus cuatro tiempos). */
export const T = (compas, tiempo = 0) => Math.round((compas * COMPAS + tiempo * (COMPAS / 4)) * 1000) / 1000
export const DUR = 72 // segundos

/** La pantalla del celular que se graba: chica, para que entre entera en el video. */
export const PANTALLA = { width: 390, height: 667 }
/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja1: 24, baja2: 30, arbol: 60, otra: 45, form: 18, enviar: 18, grupo: 36, insc: 24, clase: 24, guardarpack: 18 }
/** El nombre del grupo que se crea (se graba tipeándose, letra por letra). */
export const TIPEO = 'Los de 2°'
/** El número de clase que se carga en Programación II (el mismo que Sofi). */
export const CLASE = '4521'

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  // La línea de tiempo va en segundos. Las reglas, después de varias vueltas:
  //   · cada cosa con tiempo para entenderse (el arranque, sobre todo)
  //   · la cámara se acerca solo para enfocar algo, y se mueve suave (0,8 s)
  //   · nunca deja el celular corrido a un costado: va siempre centrado a lo
  //     ancho, y de alto no deja papel vacío arriba ni abajo (componer.html)
  const tomas = [] //   { t, img }
  const sonido = [] //  { t, tipo, ... }
  const titulos = [] // la frase de abajo: { t0, t1, texto }
  const toques = [] //  { t, id }  → la posición sale de la captura
  const encuadres = [] // { t, foco, k, seco?, en?, dur? }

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
  /** La cámara: desde t, va a mostrar `foco` (un punto de la pantalla del celular,
   *  un toque o una caja) con el acercamiento k. Sin k: el plano normal. */
  const NORMAL = 1.2
  const enfocar = (t, foco = [195, 300], k = NORMAL, op = {}) => encuadres.push({ t: r3(t), foco, k, ...op })

  // ── 0 · El gancho, con tiempo para leerlo ──
  const gancho = {
    uno: { t: 0.3, texto: '¿Vas a la UADE?' },
    dos: {
      t: 1.3,
      texto: '¿Te perdés con el plan, las correlativas y con quién cursar?',
      chips: [
        { texto: 'el plan', t: 2.0 },
        { texto: 'las correlativas', t: 2.6 },
        { texto: 'con quién cursar', t: 3.2 },
      ],
    },
    // la presentación: el logo, el nombre, y la línea con su resaltador y los
    // casilleros llenándose AL MISMO TIEMPO
    marca: { t: 4.6, texto: '¿Cuánto me falta?' },
    lema: { t: 5.9, texto: 'Todo tu plan de UADE, ', resalta: 'en una app' },
    puntos: { t: 6.2, cuantos: 12, cada: 0.8 / 12 },
  }
  sonido.push({ t: gancho.uno.t, tipo: 'golpe' }, { t: gancho.marca.t, tipo: 'marca' })
  sonido.push({ t: gancho.puntos.t, tipo: 'aprobar', cuantas: gancho.puntos.cuantos })
  for (const c of gancho.dos.chips) sonido.push({ t: c.t, tipo: 'pop' })

  // ── 1 · Tu plan: una materia con el selector, el año entero, y lo que podés cursar ──
  const app = 8.2
  corte(app)
  toma(app, 'inicio')
  enfocar(app, undefined, NORMAL, { seco: true })
  recorrido(9.2, 'baja1')
  enfocar(10.2, [195, 190], 1.5) //   un solo encuadre para el selector y "Aprobar todo el año"
  toque(11.4, 'materia')
  toma(11.5, 'selector') // Pendiente · Cursando · Pendiente de final · Aprobada
  sonido.push({ t: 11.5, tipo: 'abre' })
  toque(12.4, 'aprobada')
  toma(12.5, 'materia-ok')
  toque(13.3, 'aprobar')
  toma(13.4, 'anio1')
  sonido.push({ t: 13.4, tipo: 'aprobar', cuantas: 10 })
  enfocar(14.2)
  recorrido(15.0, 'baja2')
  frase(16.0, 17.8, 'Lo que ya podés cursar')

  // ── 2 · El árbol de correlativas ──
  enfocar(17.6, [195, 520], 1.45) //  qué necesita y qué habilita
  toque(18.7, 'corr')
  toma(18.8, 'corr')
  toque(20.2, 'verArbol')
  const arbol = 20.3
  toma(arbol, cuadro('arbol', 0))
  corte(arbol)
  enfocar(arbol, undefined, NORMAL, { seco: true })
  recorrido(20.9, 'arbol') //          la cadena de Cálculo I, de 2° a 4° año
  enfocar(23.2, 'otra', 1.4) //        la materia que se toca
  toque(24.3, 'otra')
  toma(24.4, cuadro('otra', 0))
  recorrido(24.8, 'otra') //           y su cadena
  enfocar(26.4)

  // ── 3 · Amigos en el plan: te anotás en Programación II, y Sofi ya la cursa ──
  const c3 = 28.0
  corte(c3)
  toma(c3, 'circulitos')
  enfocar(c3, undefined, NORMAL, { seco: true })
  frase(c3, 32.4, 'Quién puede cursarla con vos')
  enfocar(28.6, [195, 150], 1.55)
  toque(29.8, 'prog')
  toma(29.9, 'prog-selector')
  toque(30.8, 'cursando')
  toma(30.9, 'prog-cursando')
  toque(31.7, 'comp')
  toma(31.8, 'circulitos-tip') //      La cursa: Sofi · Puede inscribirse: Mati
  enfocar(33.0)

  // ── 4 · Una solicitud de amistad, y las tarjetas ──
  toque(34.1, 'amigos')
  toma(34.2, 'solicitud')
  sonido.push({ t: 34.2, tipo: 'abre' })
  frase(34.2, 36.3, 'Agregate con tus compañeros')
  enfocar(34.5, 'solicitud', 1.5)
  toque(36.2, 'aceptar')
  toma(36.3, 'aceptada')
  enfocar(36.6, [195, 300], 1.4) //    Cursan juntos · Programación II

  // ── 5 · Un grupo: lo creás, invitás, y ven qué pueden cursar todos ──
  enfocar(39.0)
  toque(40.1, 'grupos')
  toma(40.2, 'grupos')
  toque(41.0, 'crear')
  toma(41.1, cuadro('tipeo', 0))
  enfocar(41.2, [195, 150], 1.55) //   el nombre, tipeándose
  TIPEO.split('').forEach((_, i) => {
    const t = 42.2 + i * 0.12
    toma(t, cuadro('tipeo', i + 1))
    sonido.push({ t: r3(t), tipo: 'tecla' })
  })
  enfocar(43.5, [195, 260], 1.4) //    a quién invitás
  recorrido(43.5, 'form')
  ;[44.7, 45.4, 46.1].forEach((t, i) => {
    toque(t, `tilde${i + 1}`)
    toma(t + 0.08, `tilde-${i + 1}`)
  })
  enfocar(46.5, [195, 480], 1.4)
  recorrido(46.6, 'enviar')
  toque(47.6, 'enviar')
  toma(47.7, 'creado') // "3 invitaciones pendientes"
  // Corte: aceptaron (en la app real, cada uno desde su pestaña Grupos).
  const c5 = 48.9
  corte(c5)
  toma(c5, 'grupo')
  enfocar(c5, undefined, NORMAL, { seco: true })
  recorrido(49.5, 'grupo')
  enfocar(50.8, [195, 170], 1.4) //    lo que pueden cursar todos

  // ── 6 · Inscripción: tu pack y tu número de clase ──
  const c6 = 53.0
  corte(c6)
  toma(c6, 'volver')
  enfocar(c6, undefined, NORMAL, { seco: true })
  toque(53.6, 'inscripcion')
  toma(53.7, 'insc')
  frase(53.7, 57.0, 'Anotá tu pack y tu clase')
  recorrido(54.3, 'insc')
  enfocar(55.2, 'mismo', 1.4) //       el pack de Sofi
  toque(56.3, 'mismo')
  toma(56.4, 'anotado') //             Tu pack · 1478
  enfocar(57.0, [195, 325], 1.5) //    el número de clase
  recorrido(57.0, 'clase')
  toque(58.1, 'clase')
  toma(58.2, cuadro('tclase', 0))
  CLASE.split('').forEach((_, i) => {
    const t = 58.4 + i * 0.15
    toma(t, cuadro('tclase', i + 1))
    sonido.push({ t: r3(t), tipo: 'tecla' })
  })
  enfocar(59.3, [195, 420], 1.4)
  recorrido(59.3, 'guardarpack')
  toque(60.2, 'guardar')
  toma(60.4, 'misma') //               Misma clase en Programación II
  enfocar(60.4, [195, 250], 1.45)

  // ── 7 · Notas ──
  enfocar(62.6)
  toma(63.0, 'cerrado')
  sonido.push({ t: 62.95, tipo: 'abre' })
  toque(63.6, 'notas')
  toma(63.7, 'notas')
  sonido.push({ t: 63.7, tipo: 'abre' })
  enfocar(64.0, [195, 160], 1.5) //    el promedio

  // ── 8 · El final: sin cortar. El celular se achica hacia arriba mostrando
  // cuánto te falta, y abajo aparece la pregunta, dada vuelta hacia quien mira ──
  const C0 = 66.0
  toma(C0, 'hero') // "Llevás 11 de 52 · Te faltan 41 para recibirte"
  enfocar(C0, [195, 333], 0.6, { en: [520, 565], dur: 0.75 })
  const cierre = {
    t0: C0,
    titulo: { t: r3(C0 + 0.45), lineas: ['¿Cuánto te falta a vos?'], resalta: 'a vos?' },
    url: { t: r3(C0 + 1.25), texto: 'cuantomefalta.app' },
    boton: { t: r3(C0 + 1.85), texto: 'Entrá gratis · sin descargar nada' },
    // (sin la lista de carreras: se van a ir sumando)
    pedido: { t: r3(C0 + 2.7), texto: '¿No está tu carrera? Comentá cuál.' },
    chico: { t: r3(C0 + 3.2), texto: 'Hecha por una estudiante de UADE · no es oficial de UADE' },
  }
  sonido.push({ t: C0 - 0.05, tipo: 'whoosh' }, { t: cierre.titulo.t, tipo: 'marca' }, { t: cierre.boton.t, tipo: 'pop' })

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'Gancho', t: 3.9 },
    { momento: 'Presentación', t: 7.6, nota: 'la app, en grande' },
    { momento: 'Plan', t: 12.0, nota: 'el selector de estado' },
    { momento: 'Plan', t: 13.9, nota: 'el año entero' },
    { momento: 'Plan', t: 17.0, nota: 'lo que podés cursar' },
    { momento: 'Árbol', t: 19.6, nota: 'qué necesita y qué habilita' },
    { momento: 'Árbol', t: 23.0, nota: 'la cadena de Cálculo I' },
    { momento: 'Árbol', t: 27.4, nota: 'otra materia, su cadena' },
    { momento: 'Amigos', t: 30.5, nota: 'te anotás: Cursando' },
    { momento: 'Amigos', t: 32.6, nota: 'La cursa · Puede inscribirse' },
    { momento: 'Compañeros', t: 35.6, nota: 'la solicitud' },
    { momento: 'Amigos', t: 38.4, nota: 'Cursan juntos' },
    { momento: 'Grupo', t: 43.4, nota: 'el nombre' },
    { momento: 'Grupo', t: 46.4, nota: 'a quién invitás' },
    { momento: 'Grupo', t: 52.4, nota: 'qué pueden cursar todos' },
    { momento: 'Inscripción', t: 56.1, nota: 'el pack de tus amigos' },
    { momento: 'Inscripción', t: 59.1, nota: 'tu número de clase' },
    { momento: 'Inscripción', t: 62.0, nota: 'misma clase' },
    { momento: 'Notas', t: 65.4 },
    { momento: 'Final', t: DUR - 0.5 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    pantalla: PANTALLA,
    marcas: { app, cierre: C0 },
    planos: [app, arbol, c3, c5, c6],
    tomas,
    titulos,
    lupas: [],
    encuadres,
    toques,
    gancho,
    cierre,
    sonido,
    hoja,
  }
}
