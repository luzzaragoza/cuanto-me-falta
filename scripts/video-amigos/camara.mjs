// La cámara: cómo se encuadra el celular en cada instante.
//
// Un plano es { k, tx, ty }: k es el zoom (1 = el celular entero) y (tx, ty) dónde
// cae la esquina de arriba a la izquierda del celular en el cuadro de 1080×1920.
// `plano(k, punto, destino)` se piensa al revés: "con este zoom, quiero que ESTE
// punto de la pantalla del celular caiga ACÁ en el cuadro".
//
// Nada de rebotes ni sacudones: la cámara se acerca a lo que importa y acompaña.

export const ESCALA = 682 / 390

const plano = (k, [px, py], [fx, fy]) => ({ k, tx: fx - px * ESCALA * k, ty: fy - py * ESCALA * k })
const centro = (c) => [c.x + c.w / 2, c.y + c.h / 2]

export function construirCamara(g, cajas) {
  const { T } = g
  const X = 490 // centro horizontal de la zona que TikTok deja libre
  const ver = (k, punto, y = 860) => plano(k, punto, [X, y])

  const claves = []
  const a = (t, p, e = 'suave') => claves.push({ t, ...p, e })

  // 1 · El plan: arranca cerca del titular, baja hasta 2° año y se acerca a los circulitos.
  a(T(4), ver(1.32, [195, 300], 900), 'corte')
  a(g.marcas.baja, ver(1.25, [195, 360], 900), 'lineal')
  a(T(5), ver(1.25, [195, 360], 900), 'lineal')
  a(T(5, 1.2), ver(1.52, [200, centro(cajas.prog2)[1] + 120], 900))
  a(T(5, 2.9), ver(1.57, [200, centro(cajas.prog2)[1] + 120], 900), 'lineal')
  // La barra de abajo, para tocar Amigos: el celular sube para que no la tape TikTok.
  a(T(5, 3), ver(1.05, [195, 640], 1300), 'corte')
  a(T(6) - 0.01, ver(1.08, [195, 640], 1300), 'lineal')

  // 2 · Amigos: las tarjetas.
  a(T(6), ver(1.25, [210, 360], 900), 'corte')
  a(T(6, 1.5), ver(1.3, centro(cajas.tarjetas), 970))
  a(T(8) - 0.01, ver(1.34, centro(cajas.tarjetas), 970), 'lineal')

  // 3 · Sofi: los dos números, y después bajar a lo que pueden cursar juntos.
  a(T(8), ver(1.3, [210, 300], 860), 'corte')
  a(T(8, 1.2), ver(1.75, centro(cajas.sofiStats), 760))
  a(T(9) - 0.05, ver(1.8, centro(cajas.sofiStats), 760), 'lineal')
  a(T(9, 1), ver(1.35, [210, 420], 900))
  a(T(10) - 0.01, ver(1.38, [210, 420], 900), 'lineal')

  // 4 · Inscripción.
  a(T(10), ver(1.3, [210, 200], 760), 'corte')
  a(T(10, 2), ver(1.3, [210, 380], 900), 'lineal')
  a(T(11), ver(1.45, centro(cajas.packs), 880))
  a(T(11, 3) + 0.09, ver(1.5, centro(cajas.packs), 880), 'lineal')
  // Anotado: tu pack, grande.
  a(T(11, 3) + 0.1, ver(1.4, centro(cajas.miPack), 760), 'corte')
  a(T(12, 1), ver(1.75, centro(cajas.miPack), 760))
  a(T(13) - 0.01, ver(1.8, centro(cajas.miPack), 760), 'lineal')
  // Las materias, bajando hasta Guardar.
  a(T(13), ver(1.3, [210, 420], 900), 'corte')
  a(g.marcas.guardar + 0.09, ver(1.34, [210, 480], 900), 'lineal')
  a(g.marcas.guardar + 0.1, ver(1.3, [210, 400], 860), 'corte')
  a(T(14) - 0.01, ver(1.32, [210, 400], 860), 'lineal')
  // Mismo pack.
  a(T(14), ver(1.3, centro(cajas.packs2), 900), 'corte')
  a(T(14, 1.2), ver(1.5, [210, cajas.packs2.y + 150], 900))
  a(T(15) - 0.01, ver(1.55, [210, cajas.packs2.y + 150], 900), 'lineal')

  claves.forEach((c, i) => {
    if (i && c.t < claves[i - 1].t) throw new Error(`Cámara desordenada en t = ${c.t} (viene de ${claves[i - 1].t})`)
  })
  return { claves }
}
