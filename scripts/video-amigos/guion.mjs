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
/** Cuánto se corre todo lo que viene después del arranque (la presentación y el
 *  selector de estado le suman tiempo al principio). */
const EXTRA_PRESENTACION = 1.2
const EXTRA_ARRANQUE = 2.4
export const DUR = T(22, 2) + EXTRA_PRESENTACION + EXTRA_ARRANQUE + 1.2 // el remate suma 1,2 s
const Tbase = T

/** La pantalla del celular que se graba: chica, para que entre entera en el video. */
export const PANTALLA = { width: 390, height: 667 }
/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja1: 24, baja2: 30, arbol: 60, otra: 45, form: 18, enviar: 18, grupo: 36 }
/** El nombre del grupo que se crea (se graba tipeándose, letra por letra). */
export const TIPEO = 'Los de 2°'

const r3 = (x) => Math.round(x * 1000) / 1000
const cuadro = (base, i) => `${base}-${String(i).padStart(3, '0')}`

export function construirGuion() {
  // T, corrida lo que haga falta: cada parte se escribe en su compás "de siempre"
  // y `corre` la empuja hacia adelante.
  let corre = 0
  const T = (c, tiempo = 0) => Math.round((Tbase(c, tiempo) + corre) * 1000) / 1000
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

  // ── 0 · El gancho: todo entra "saltando" (pop-up con rebote), cada cosa con su pop ──
  // Dos tiempos: la pregunta (el gancho) y, sola en la pantalla, la app.
  const gancho = {
    uno: { t: T(0, 0.25), texto: '¿Vas a la UADE?' },
    dos: {
      t: T(0, 1.75),
      texto: '¿Te perdés con el plan, las correlativas y con quién cursar?',
      // lo resaltado salta de a uno
      chips: [
        { texto: 'el plan', t: T(0, 2.5) },
        { texto: 'las correlativas', t: T(0, 3.1) },
        { texto: 'con quién cursar', t: T(0, 3.7) },
      ],
    },
    // la presentación: el gancho se va y entra la app, en grande (3,2 s)
    marca: { t: T(1, 0.75), texto: '¿Cuánto me falta?' },
    lema: { t: T(1, 2.25), texto: 'Todo tu plan de UADE, ', resalta: 'en una app' },
    // una fila de casilleros que se llena, como el mapa de la app
    puntos: { t: T(1, 3.25), cuantos: 12, cada: 0.075 },
  }
  sonido.push({ t: gancho.uno.t, tipo: 'golpe' }, { t: gancho.marca.t, tipo: 'marca' })
  sonido.push({ t: gancho.puntos.t, tipo: 'aprobar', cuantas: gancho.puntos.cuantos })
  for (const c of gancho.dos.chips) sonido.push({ t: c.t, tipo: 'pop' })

  // ── Acercamientos ──
  // Lo que se está haciendo lo cuenta la cámara: se acerca al lugar del toque,
  // muestra el resultado y vuelve. foco = un toque (por su id), una caja de la
  // captura (por su nombre) o un punto [x, y] de la pantalla del celular.
  // `seco`: termina en un corte (no se aleja, salta). Si uno empieza justo cuando
  // termina el anterior, la cámara pasa de uno al otro sin alejarse.
  const zooms = []
  const zoom = (t0, t1, foco, k, op = {}) => {
    zooms.push({ t0: r3(t0), t1: r3(t1), foco, k, ...op })
  }

  // ── 1 · El arranque, sin volver arriba: una materia con el selector de estado,
  // el año entero de un toque, y bajar a lo disponible ──
  corre = EXTRA_PRESENTACION
  const app = T(2)
  corte(app)
  toma(app, 'inicio')
  recorrido(T(2, 0.75), 'baja1')
  zoom(T(2, 2.25), T(3, 2), [190, 225], 1.6) //     la materia y su selector de estado
  toque(T(2, 3), 'materia')
  toma(T(2, 3) + 0.1, 'selector') // Pendiente · Cursando · Pendiente de final · Aprobada
  sonido.push({ t: T(2, 3) + 0.1, tipo: 'abre' })
  toque(T(3, 1), 'aprobada')
  toma(T(3, 1) + 0.1, 'materia-ok')
  zoom(T(3, 2), T(4, 0.75), [215, 150], 1.45) //   y el año entero, de un toque
  const aprobar = T(3, 3)
  toque(aprobar, 'aprobar')
  toma(aprobar + 0.1, 'anio1')
  sonido.push({ t: aprobar + 0.1, tipo: 'aprobar', cuantas: 10 })
  recorrido(T(4, 1), 'baja2')
  frase(T(4, 2), T(5, 2), 'Lo que ya podés cursar')

  // De acá en adelante, todo en sus compases de siempre, corrido.
  corre = EXTRA_PRESENTACION + EXTRA_ARRANQUE

  // ── 2 · El árbol de correlativas ──
  zoom(T(4, 1.25), T(5, 2) + 0.1, [205, 500], 1.6, { seco: true }) // qué necesita y qué habilita
  toque(T(4, 2), 'corr')
  toma(T(4, 2) + 0.1, 'corr')
  toque(T(5, 2), 'verArbol')
  const arbol = T(5, 2) + 0.1
  toma(arbol, cuadro('arbol', 0))
  corte(arbol)
  recorrido(T(5, 3), 'arbol') // la cadena de Cálculo I, de 2° a 4° año (a lo ancho)
  // la interacción: se toca otra materia y el árbol muestra su cadena
  zoom(T(6, 2), T(7, 0.5), 'otra', 1.45) //         se acerca a la materia que se toca
  toque(T(6, 3), 'otra')
  toma(T(6, 3) + 0.1, cuadro('otra', 0))
  recorrido(T(7, 0.5), 'otra')
  zoom(T(7, 3), T(8, 2), [195, 622], 1.55, { seco: true }) // su ficha: necesita 2

  // ── 3 · Amigos: los circulitos ──
  corte(T(8, 2))
  toma(T(8, 2), 'circulitos')
  frase(T(8, 2), T(10), 'Quién puede cursarla con vos')
  zoom(T(8, 3), T(9, 3.5), [255, 150], 1.8) //       los circulitos, y sus nombres
  toque(T(9), 'comp')
  toma(T(9) + 0.1, 'circulitos-tip') // tocando los circulitos, los nombres

  // ── 4 · Una solicitud de amistad, y la aceptás ──
  toque(T(10), 'amigos')
  toma(T(10) + 0.1, 'solicitud')
  sonido.push({ t: T(10) + 0.1, tipo: 'abre' })
  frase(T(10), T(12, 1.5), 'Agregate con tus compañeros')
  zoom(T(10, 0.5), T(12, 1.75), 'solicitud', 1.6) //  la solicitud, y después las tarjetas
  toque(T(11), 'aceptar')
  toma(T(11) + 0.1, 'aceptada')

  // ── 5 · Un grupo: lo creás, invitás, y ven qué pueden cursar todos ──
  toque(T(12, 2), 'grupos')
  toma(T(12, 2) + 0.1, 'grupos')
  toque(T(13), 'crear')
  toma(T(13) + 0.1, cuadro('tipeo', 0))
  zoom(T(13, 0.25), T(14, 0.5), [205, 150], 1.7) //   el nombre, tipeándose
  TIPEO.split('').forEach((_, i) => {
    const t = T(13, 1) + i * 0.12
    toma(t, cuadro('tipeo', i + 1))
    sonido.push({ t: r3(t), tipo: 'tecla' })
  })
  recorrido(T(13, 3), 'form')
  zoom(T(14, 0.5), T(15, 0.5), [210, 250], 1.4) //    a quién invitás
  ;[T(14, 1), T(14, 1.75), T(14, 2.5)].forEach((t, i) => {
    toque(t, `tilde${i + 1}`)
    toma(t + 0.08, `tilde-${i + 1}`)
  })
  recorrido(T(14, 3), 'enviar')
  toque(T(15, 0.25), 'enviar')
  toma(T(15, 0.25) + 0.1, 'creado') // "3 invitaciones pendientes"
  // Corte: aceptaron (en la app real, cada uno desde su pestaña Grupos).
  corte(T(15, 2))
  toma(T(15, 2), 'grupo')
  recorrido(T(16, 2), 'grupo')
  zoom(T(17, 1), T(18) - 0.1, [195, 170], 1.45) //     lo que pueden cursar todos

  // ── 6 · Notas ──
  // (Sin la pestaña Inscripción: "anotate con un toque" parecía inscribirte de
  // verdad, y eso se hace en el webcampus. El pack queda solo como un detalle en
  // las tarjetas de Amigos: va a cambiar.)
  toma(T(18), 'cerrado')
  sonido.push({ t: T(18) - 0.05, tipo: 'abre' })
  toque(T(18, 0.75), 'notas')
  toma(T(18, 0.75) + 0.1, 'notas')
  sonido.push({ t: T(18, 0.75) + 0.1, tipo: 'abre' })
  zoom(T(18, 1.5), T(19, 2), [195, 160], 1.75, { seco: true }) // el promedio
  const lupas = []

  // ── 7 · El final, en dos golpes ──
  // El remate: corte seco a negro, un instante de silencio, y la pregunta (el
  // nombre de la app) dada vuelta hacia quien mira.
  const C0 = T(19, 2)
  const remate = {
    t0: C0,
    uno: { t: r3(C0 + 0.55), texto: '¿Y a vos,' },
    dos: { t: r3(C0 + 1.15), texto: 'cuánto te falta?' },
  }
  sonido.push({ t: remate.uno.t, tipo: 'golpe' }, { t: remate.dos.t, tipo: 'marca' })
  // El cierre de venta: el negro se corre hacia arriba y aparece la placa.
  const V = r3(C0 + 2.9)
  const cierre = {
    t0: C0, //   desde acá no se ve más el celular
    venta: V, // desde acá, la placa
    marca: { t: V + 0.2, texto: '¿Cuánto me falta?' },
    url: { t: V + 0.75, texto: 'cuantomefalta.app' },
    boton: { t: V + 1.45, texto: 'Entrá gratis · sin descargar nada' },
    // (sin la lista de carreras: se van a ir sumando)
    pedido: { t: V + 2.5, texto: '¿No está tu carrera? Comentá cuál.' },
    chico: { t: V + 3.1, texto: 'Hecha por una estudiante de UADE · no es oficial de UADE' },
  }
  sonido.push({ t: V - 0.05, tipo: 'whoosh' }, { t: cierre.boton.t, tipo: 'pop' })

  // Los planos: dentro de cada uno el celular se acerca casi imperceptiblemente.
  // Ver camara.mjs.
  const planos = [app, arbol, T(8, 2), T(15, 2), T(18)]

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'Gancho', t: Tbase(1) },
    { momento: 'Presentación', t: Tbase(2, 1.5), nota: 'la app, en grande' },
    { momento: 'Aprobadas', t: Tbase(3, 2) + EXTRA_PRESENTACION, nota: 'el selector de estado' },
    { momento: 'Aprobadas', t: Tbase(4) + EXTRA_PRESENTACION, nota: 'el año entero' },
    { momento: 'Disponibles', t: Tbase(5) + EXTRA_PRESENTACION },
    { momento: 'Árbol', t: T(5), nota: 'qué necesita y qué habilita' },
    { momento: 'Árbol', t: T(6, 2), nota: 'la cadena de Cálculo I' },
    { momento: 'Árbol', t: T(8), nota: 'otra materia, su cadena' },
    { momento: 'Amigos', t: T(9, 2.5), nota: 'circulitos' },
    { momento: 'Compañeros', t: T(10, 2), nota: 'la solicitud' },
    { momento: 'Amigos', t: T(12), nota: 'tarjetas' },
    { momento: 'Grupo', t: T(13, 3.2), nota: 'el nombre' },
    { momento: 'Grupo', t: T(14, 2.9), nota: 'a quién invitás' },
    { momento: 'Grupo', t: T(17, 2), nota: 'qué pueden cursar todos' },
    { momento: 'Notas', t: T(19, 1) },
    { momento: 'Remate', t: C0 + 2.5 },
    { momento: 'Cierre', t: DUR - 1.2 },
  ]

  tomas.sort((a, b) => a.t - b.t)
  sonido.sort((a, b) => a.t - b.t)
  return {
    fps: FPS,
    dur: DUR,
    compas: COMPAS,
    pantalla: PANTALLA,
    marcas: { app, aprobar, arbol, cierre: cierre.t0 },
    planos,
    tomas,
    titulos,
    lupas,
    zooms,
    toques,
    gancho,
    remate,
    cierre,
    sonido,
    hoja,
  }
}
