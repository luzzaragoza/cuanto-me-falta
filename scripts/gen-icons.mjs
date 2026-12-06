// Genera todos los assets de marca desde el SVG maestro del ícono (el "¿" en tinta
// sobre un casillero pintado con resaltador). Rasteriza con el chromium de Playwright
// y arma el favicon.ico a mano. Correr con: node scripts/gen-icons.mjs   (regenera
// todo en public/)
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'public')
mkdirSync(OUT, { recursive: true })

// Los colores del LOGO: los mismos que `--logo-fondo` y `--logo-trazo` de global.css,
// que no cambian con el tema (el casillero amarillo con el ¿ azul es la personalidad
// de la app). Si cambian allá, se actualizan acá y se vuelve a correr el script. La
// imagen de compartir no tiene colores propios: usa el CSS de la app (ver más abajo).
const TINTA = '#24388a'
const RESALTA = '#ffe45c'

// El "¿" NO es texto: es el contorno del glifo de Archivo ExtraBold, en unidades de
// la fuente (1000/em, línea de base en 0). Un <text> depende de que la fuente esté
// cargada, y en un favicon no lo está nunca. Es el mismo trazo que usa la app en
// `src/components/Logo.tsx`: si cambia allá, cambia acá.
const TRAZO =
  'M327 172Q275 172 232 163Q189 154 156 137Q123 120 100.5 96.5Q78 73 66.5 43.5Q55 14 55-20Q55-58 69-87Q83-116 105-137.5Q127-159 152-176Q177-193 199-208Q221-223 235-238Q249-253 249-272L249-293L414-293L414-250Q414-224 401.5-203.5Q389-183 370-166Q351-149 329-133.5Q307-118 287.5-102.5Q268-87 255.5-69Q243-51 243-28Q243-15 248.5-1.5Q254 12 265.5 22.5Q277 33 296 39.5Q315 46 343 46Q378 46 399.5 37Q421 28 432.5 14.5Q444 1 448.5-15.5Q453-32 453-46Q453-54 452.5-60.5Q452-67 451-73L617-73Q619-65 620-56Q621-47 621-36Q621 0 608 31.5Q595 63 570.5 88.5Q546 114 510.5 133Q475 152 429 162Q383 172 327 172M426-356L235-356L235-527L426-527Z'
// La caja del trazo: x 55…621, y −527…172 → 566×699, centro (338, −177,5).
// `signo(alto)` lo deja centrado en un lienzo de 100×100 con ese alto.
const signo = (alto, color = TINTA) => {
  const k = alto / 699
  const tx = (50 - 338 * k).toFixed(2)
  const ty = (50 + 177.5 * k).toFixed(2)
  return `<path d="${TRAZO}" transform="translate(${tx} ${ty}) scale(${k.toFixed(4)})" fill="${color}"/>`
}

// El casillero redondeado (transparente afuera).
const badge = (px) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100">` +
  `<rect x="4" y="4" width="92" height="92" rx="22" fill="${RESALTA}"/>${signo(58)}</svg>`

// A sangre completa (para apple-touch: iOS redondea solo).
const fullbleed = (px, alto = 58) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100">` +
  `<rect width="100" height="100" fill="${RESALTA}"/>${signo(alto)}</svg>`

// maskable: fondo a sangre + el signo dentro de la zona segura (~60% central).
const maskable = (px) => fullbleed(px, 44)

// OG image 1200×630 (el preview al compartir el link, por WhatsApp o donde sea).
// Muestra lo mismo que la app apenas se abre, con su CSS DE VERDAD: se cargan
// `global.css` y `tema-original.css` y se arma el mismo markup del tablero
// (`Dashboard.tsx`: .hero, .bignum, .mapa). Así la imagen no puede quedar de otra
// identidad que la app: si cambia el diseño, alcanza con volver a correr esto.
// El avance es de ejemplo — 5 años, dos filas por año, como Ing. en Informática.
const MAPA = [
  ['aaaaa', 'aaafaa'],
  ['aaaaf', 'aaaac'],
  ['ccdcda', 'ddddp'],
  ['ddppd', 'ppppdp'],
  ['pddpp', 'pddd'],
]
const celda = { a: 'aprobada', f: 'final', c: 'cursando', d: 'avail', p: 'pendiente' }
const TOTAL = MAPA.flat().join('').length
const APROBADAS = MAPA.flat().join('').split('a').length - 1
const PCT = Math.round((APROBADAS / TOTAL) * 100)
const cuenta = (c) => MAPA.flat().join('').split(c).length - 1
const CUENTAS = [
  ['d-ap', cuenta('a'), 'aprobadas'],
  ['d-fi', cuenta('f'), 'pend. de final'],
  ['d-cu', cuenta('c'), 'cursando'],
  ['d-pe', cuenta('p') + cuenta('d'), 'pendientes'],
  ['d-av', cuenta('d'), 'disponibles'],
]
const mapaHTML = MAPA.map(
  (anio, i) =>
    `<div class="mapa-anio"><span class="mapa-lbl">${i + 1}° año</span><div class="mapa-filas">` +
    anio.map((fila) => `<div class="mapa-fila">${[...fila].map((c) => `<i class="${celda[c]}"></i>`).join('')}</div>`).join('') +
    `</div></div>`,
).join('')

const CSS_APP = ['global.css', 'tema-original.css']
  .map((f) => readFileSync(join(ROOT, 'src/styles', f), 'utf8'))
  .join('\n')

const ogHTML = `<!doctype html><html lang="es" data-tema="original"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..112,400..800&family=Fraunces:opsz,wght@9..144,600..900&family=Chivo+Mono:wght@400;500&display=block">
<style>${CSS_APP}</style>
<style>
  html,body{width:1200px;height:630px;overflow:hidden}
  body{background:var(--paper);padding:0 76px;display:flex;flex-direction:column;justify-content:center;gap:26px}
  .og-top{display:flex;align-items:center;gap:16px}
  .og-top svg{display:block}
  .og-marca{font-family:var(--display);font-weight:800;font-size:34px;letter-spacing:-0.02em;color:var(--ink)}
  /* el tablero a 860 px de ancho (como en la compu) y agrandado hasta los 1048 */
  .og-dash{width:860px;zoom:1.2186}
  .og-dash .hero{margin:0}
</style></head><body>
  <div class="og-top">
    ${badge(60)}
    <span class="og-marca">¿Cuánto me falta?</span>
  </div>
  <div class="og-dash"><section class="dash"><div class="hero">
    <div class="hero-top">
      <div class="hero-tx">
        <h2 class="hero-tit">Llevás <span class="hero-n">${APROBADAS}</span> de ${TOTAL} materias</h2>
        <p class="hero-sub">Marcá tus materias, mirá las correlativas y sabé cuánto te falta para recibirte.</p>
      </div>
      <div class="bignum"><span class="num">${PCT}<small>%</small></span><span class="cap">de la carrera</span></div>
    </div>
    <div class="mapa">${mapaHTML}</div>
    <div class="counts">${CUENTAS.map(([d, n, t]) => `<span class="c"><i class="${d}"></i><b>${n}</b> ${t}</span>`).join('')}</div>
  </div></section></div>
</body></html>`

// ── armado del favicon.ico (contenedor ICO alrededor de PNGs) ──
function packIco(images) {
  const count = images.length
  const dir = Buffer.alloc(6 + count * 16)
  dir.writeUInt16LE(0, 0)
  dir.writeUInt16LE(1, 2)
  dir.writeUInt16LE(count, 4)
  let offset = 6 + count * 16
  const bodies = []
  images.forEach((img, i) => {
    const e = 6 + i * 16
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, e)
    dir.writeUInt8(img.size >= 256 ? 0 : img.size, e + 1)
    dir.writeUInt8(0, e + 2)
    dir.writeUInt8(0, e + 3)
    dir.writeUInt16LE(1, e + 4)
    dir.writeUInt16LE(32, e + 6)
    dir.writeUInt32LE(img.data.length, e + 8)
    dir.writeUInt32LE(offset, e + 12)
    offset += img.data.length
    bodies.push(img.data)
  })
  return Buffer.concat([dir, ...bodies])
}

async function shotSVG(page, svg, px, transparent = true) {
  await page.setViewportSize({ width: px, height: px })
  await page.setContent(
    `<!doctype html><html><head><style>*{margin:0;padding:0}html,body{background:transparent}</style></head><body>${svg}</body></html>`,
    { waitUntil: 'load' },
  )
  return page.locator('svg').screenshot({ omitBackground: transparent })
}

const run = async () => {
  // CHROMIUM_PATH: para máquinas donde el navegador ya viene instalado en otro lado
  // y no coincide con la versión que fija @playwright/test (contenedores, CI propio).
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const page = await browser.newPage({ deviceScaleFactor: 1 })

  // favicon.svg (vectorial, lo escribimos tal cual)
  writeFileSync(join(OUT, 'favicon.svg'), badge(32))

  // favicon.ico (16 + 32)
  const p16 = await shotSVG(page, badge(16), 16)
  const p32 = await shotSVG(page, badge(32), 32)
  writeFileSync(join(OUT, 'favicon.ico'), packIco([{ size: 16, data: p16 }, { size: 32, data: p32 }]))

  // PWA "any" (badge transparente)
  writeFileSync(join(OUT, 'icon-192.png'), await shotSVG(page, badge(192), 192))
  writeFileSync(join(OUT, 'icon-512.png'), await shotSVG(page, badge(512), 512))

  // PWA maskable (fondo a sangre)
  writeFileSync(join(OUT, 'icon-maskable-192.png'), await shotSVG(page, maskable(192), 192, false))
  writeFileSync(join(OUT, 'icon-maskable-512.png'), await shotSVG(page, maskable(512), 512, false))

  // apple-touch (a sangre, iOS redondea)
  writeFileSync(join(OUT, 'apple-touch-icon.png'), await shotSVG(page, fullbleed(180), 180, false))

  // OG 1200×630
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.setContent(ogHTML, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready) // Fraunces y Archivo cargadas antes de la foto
  await page.screenshot({ path: join(OUT, 'og.png'), clip: { x: 0, y: 0, width: 1200, height: 630 } })

  await browser.close()
  console.log('✓ Assets generados en public/')
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
