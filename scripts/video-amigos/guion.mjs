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
export const DUR = T(22, 2)

/** La pantalla del celular que se graba: chica, para que entre entera en el video. */
export const PANTALLA = { width: 390, height: 667 }
/** Cuántos cuadros dura cada desplazamiento de pantalla (se graba uno por cuadro). */
export const CUADROS = { baja1: 24, baja2: 30, arbol: 96, form: 18, enviar: 18, grupo: 36 }
/** El nombre del grupo que se crea (se graba tipeándose, letra por letra). */
export const TIPEO = 'Los de 2°'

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
    // la presentación: el gancho se va y entra la app, en grande
    marca: { t: T(1, 0.75), texto: '¿Cuánto me falta?' },
    lema: { t: T(1, 1.75), texto: 'Todo tu plan de UADE, en una app' },
  }
  sonido.push({ t: gancho.uno.t, tipo: 'golpe' }, { t: gancho.marca.t, tipo: 'marca' })
  for (const c of gancho.dos.chips) sonido.push({ t: c.t, tipo: 'pop' })

  // ── 1 · El arranque, rápido y sin volver arriba: aprobar 1° año y bajar a lo disponible ──
  const app = T(2)
  corte(app)
  toma(app, 'inicio')
  frase(T(2, 0.25), T(3, 1.5), 'Marcá lo que aprobaste')
  recorrido(T(2, 1), 'baja1')
  const aprobar = T(2, 3)
  toque(aprobar, 'aprobar')
  toma(aprobar + 0.1, 'anio1')
  sonido.push({ t: aprobar + 0.1, tipo: 'aprobar', cuantas: 11 })
  recorrido(T(3, 1), 'baja2')
  frase(T(3, 1.5), T(4, 2), 'Lo que ya podés cursar')

  // ── 2 · El árbol de correlativas ──
  toque(T(4, 2), 'corr')
  toma(T(4, 2) + 0.1, 'corr')
  frase(T(4, 2), T(5, 2), 'Qué necesita y qué habilita')
  toque(T(5, 2), 'verArbol')
  const arbol = T(5, 2) + 0.1
  toma(arbol, cuadro('arbol', 0))
  corte(arbol)
  recorrido(T(6, 1), 'arbol') // 3,2 s de recorrido, y una pausa al final
  frase(T(5, 2), T(8, 2), 'Todo el árbol de correlativas')

  // ── 3 · Amigos: los circulitos, con lupa ──
  const lupas = [] // { t0, t1, img, caja, y }: un detalle ampliado que salta encima
  const lupa = (t0, t1, img, caja, y) => {
    lupas.push({ t0, t1, img, caja, y })
    sonido.push({ t: t0, tipo: 'pop' })
  }
  corte(T(8, 2))
  toma(T(8, 2), 'circulitos')
  frase(T(8, 2), T(10), 'Qué amigos pueden cursarla')
  toque(T(9), 'comp')
  toma(T(9) + 0.1, 'circulitos-tip') // tocando los circulitos, los nombres
  lupa(T(9, 0.75), T(10) - 0.15, 'circulitos-tip', 'circulitos', 1010)

  // ── 4 · Una solicitud de amistad, y la aceptás ──
  toque(T(10), 'amigos')
  toma(T(10) + 0.1, 'solicitud')
  sonido.push({ t: T(10) + 0.1, tipo: 'abre' })
  frase(T(10), T(11), 'Te llegan solicitudes de amistad')
  lupa(T(10, 0.75), T(10, 3.4), 'solicitud', 'solicitud', 1020)
  toque(T(11), 'aceptar')
  toma(T(11) + 0.1, 'aceptada')
  frase(T(11), T(12, 2), 'Cuántas materias comparten')
  lupa(T(11, 1), T(12, 1.6), 'aceptada', 'tarjetas', 1040)

  // ── 5 · Un grupo: lo creás, invitás, y ven qué pueden cursar todos ──
  toque(T(12, 2), 'grupos')
  toma(T(12, 2) + 0.1, 'grupos')
  frase(T(12, 2), T(14, 1), 'Armá un grupo de cursada')
  toque(T(13), 'crear')
  toma(T(13) + 0.1, cuadro('tipeo', 0))
  TIPEO.split('').forEach((_, i) => {
    const t = T(13, 1) + i * 0.12
    toma(t, cuadro('tipeo', i + 1))
    sonido.push({ t: r3(t), tipo: 'tecla' })
  })
  recorrido(T(13, 3), 'form')
  frase(T(14, 1), T(15, 2), 'Invitá a tus amigos')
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
  frase(T(15, 2), T(18), 'Y ven qué pueden cursar todos')
  recorrido(T(16, 2), 'grupo')

  // ── 6 · Notas ──
  // (Sin la pestaña Inscripción: "anotate con un toque" parecía inscribirte de
  // verdad, y eso se hace en el webcampus. El pack queda solo como un detalle en
  // las tarjetas de Amigos: va a cambiar.)
  toma(T(18), 'cerrado')
  sonido.push({ t: T(18) - 0.05, tipo: 'abre' })
  toque(T(18, 0.75), 'notas')
  toma(T(18, 0.75) + 0.1, 'notas')
  sonido.push({ t: T(18, 0.75) + 0.1, tipo: 'abre' })
  frase(T(18, 0.75), T(19, 2), 'Y tu promedio, al día')

  // ── 7 · El cierre ──
  const C0 = T(19, 2)
  const cierre = {
    t0: C0,
    marca: { t: C0 + 0.15, texto: '¿Cuánto me falta?' },
    gratis: { t: C0 + 0.9, texto: 'Gratis. Para tu carrera de UADE.' },
    url: { t: C0 + 1.5, texto: 'cuantomefalta.app' },
    // (sin la lista de carreras: se van a ir sumando)
    pedido: { t: C0 + 3.0, texto: '¿No está tu carrera? Comentá cuál.' },
    chico: { t: C0 + 3.9, texto: 'Hecha por una estudiante de UADE · no es oficial de UADE' },
  }
  corte(C0)

  // Los planos: dentro de cada uno el celular se acerca casi imperceptiblemente.
  // Ver camara.mjs.
  const planos = [app, arbol, T(8, 2), T(15, 2), T(18)]

  // Un cuadro por momento para la hoja de revisión.
  const hoja = [
    { momento: 'Gancho', t: T(1, 3.5) },
    { momento: 'Aprobadas', t: T(3, 0.5), nota: 'aprobar el año' },
    { momento: 'Disponibles', t: T(4, 1) },
    { momento: 'Árbol', t: T(5), nota: 'qué necesita y qué habilita' },
    { momento: 'Árbol', t: T(8), nota: 'la cadena' },
    { momento: 'Amigos', t: T(9, 2.5), nota: 'circulitos, con lupa' },
    { momento: 'Solicitud', t: T(10, 2), nota: 'con lupa' },
    { momento: 'Amigos', t: T(12), nota: 'tarjetas, con lupa' },
    { momento: 'Grupo', t: T(13, 3.2), nota: 'el nombre' },
    { momento: 'Grupo', t: T(14, 2.9), nota: 'a quién invitás' },
    { momento: 'Grupo', t: T(15, 1.5), nota: 'invitaciones' },
    { momento: 'Grupo', t: T(17, 2), nota: 'qué pueden cursar todos' },
    { momento: 'Notas', t: T(19, 1) },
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
    toques,
    gancho,
    cierre,
    sonido,
    hoja,
  }
}
