// Graba la app REAL, cuadro por cuadro, para el video "¿Vas a la UADE?".
//
// El recorrido muestra todo lo que resuelve la app, en el orden en que lo vive
// quien estudia: marcar lo aprobado y ver cuánto falta, qué se puede cursar, el
// árbol de correlativas, qué amigos pueden cursar cada materia y el promedio.
// Amigos viene de una base simulada (simulado.mjs).
//
// La pantalla es la de un celular chico (390×667, como un iPhone SE): así el
// celular entra entero en la parte del video que TikTok no tapa, con su barra de
// abajo incluida. Los desplazamientos se graban de a un cuadro.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { simularBackend, ENV, YO } from './simulado.mjs'
import { CUADROS, PANTALLA } from './guion.mjs'
import { ROOT, TMP, CHROMIUM } from './rutas.mjs'

const PORT = 5195
const OUT = join(TMP, 'app')
// Las notas de 1° año (se cargan después de aprobarlo, para el promedio).
const NOTAS = {
  '3.4.069': 8, '3.4.164': 9, '2.1.002': 7, '3.4.043': 8, '3.1.050': 6, '3.4.071': 9,
  '3.3.121': 8, '3.2.178': 7, '3.4.072': 7, '3.1.024': 8, '3.1.051': 7,
}

function sembrar(nombre) {
  localStorage.setItem('plan-uade-v3', JSON.stringify({ states: {}, notas: {}, optNames: {}, custom: [], profile: { name: nombre, photo: '' } }))
  localStorage.setItem('cmf-plan-activo', 'uade-ing-informatica')
  // los Términos ya aceptados (versión vigente): sin el modal de consentimiento
  localStorage.setItem('cmf-consent', JSON.stringify({ version: '2026-12-03', fecha: '2026-12-01T00:00:00Z' }))
  localStorage.setItem('cmf-privacidad-avisada', '2026-12-03')
  for (const k of ['cmf-tour-visto', 'cmf-aviso-sync', 'cmf-aviso-ios']) localStorage.setItem(k, '1')
}

export async function capturar() {
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })
  Object.assign(process.env, ENV)
  const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: PORT, strictPort: true } })
  await server.listen()
  const browser = await chromium.launch({ executablePath: existsSync(CHROMIUM) ? CHROMIUM : undefined })
  const ctx = await browser.newContext({ viewport: PANTALLA, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error('app:', e.message))
  await page.addInitScript(sembrar, YO.nombre)
  await simularBackend(page)
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await page.locator('.hero').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)

  const toques = {}
  const cajas = {} // de dónde sale cada lupa (en píxeles del celular)
  const textos = {} // lo que dice la app en cada toma, para comprobarlo
  const quieto = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const foto = async (nombre) => {
    await quieto()
    await page.screenshot({ path: join(OUT, `${nombre}.png`), animations: 'disabled' })
  }
  /** La caja que envuelve a varias (cada una, un boundingBox). */
  const union = (bs) => {
    const x = Math.min(...bs.map((b) => b.x))
    const y = Math.min(...bs.map((b) => b.y))
    const w = Math.max(...bs.map((b) => b.x + b.width)) - x
    const h = Math.max(...bs.map((b) => b.y + b.height)) - y
    return { x: +x.toFixed(1), y: +y.toFixed(1), w: +w.toFixed(1), h: +h.toFixed(1) }
  }
  const centro = async (loc) => {
    const b = await loc.boundingBox()
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }
  }
  const pad = (i) => String(i).padStart(3, '0')
  const suave = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
  /** Graba un desplazamiento: `mover(p)` lleva el scroll al punto p (0 → 1) del camino. */
  const recorrer = async (base, mover) => {
    for (let i = 1; i <= CUADROS[base]; i++) {
      await mover(suave(i / CUADROS[base]))
      await foto(`${base}-${pad(i)}`)
    }
  }
  const scrollY = () => page.evaluate(() => window.scrollY)
  const ventana = (y) => page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y)
  const bajarVentana = async (base, hasta) => {
    const desde = await scrollY()
    await recorrer(base, (p) => ventana(desde + (hasta - desde) * p))
  }
  const topDe = (loc, margen) => loc.evaluate((el, m) => el.getBoundingClientRect().top + window.scrollY - m, margen)
  const sinToasts = async () => {
    await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()))
    await page.waitForTimeout(450)
  }
  const titular = () => page.locator('.hero-tit, .hero h2').first().innerText().then((s) => s.replace(/\s+/g, ' ').trim())

  // ── 1. El plan vacío, y "Aprobar todo el año" en 1° ──
  textos.inicio = await titular()
  await foto('inicio')
  const primero = page.locator('#plan .year').nth(0)
  await bajarVentana('baja1', await topDe(primero, 10))
  const boton = primero.locator('.ybtn')
  toques.aprobar = await centro(boton)
  await boton.click()
  await page.waitForTimeout(800)
  await foto('anio1')
  // las notas de lo aprobado, para el promedio del final
  await page.evaluate(async (notas) => {
    const { store } = await import('/src/state/store.ts')
    for (const [c, n] of Object.entries(notas)) store.setNota(c, n)
  }, NOTAS)
  await sinToasts()

  // ── 2. Arriba: cuánto falta ──
  await bajarVentana('sube', 0)
  await page.waitForTimeout(600)
  textos.hero = await titular()
  await foto('hero')

  // ── 3. 2° año: lo que ya se puede cursar (y los circulitos de amigos) ──
  const segundo = page.locator('#plan .year').nth(1)
  const y2 = await topDe(segundo, 10)
  await bajarVentana('baja2', y2)
  textos.disponibles = await segundo.locator('.mat.avail').count()

  // ── 4. El árbol: las correlativas de Cálculo I ──
  const calc = page.locator('[id="mat-3.1.053"]')
  const corr = calc.locator('.corr-btn')
  toques.corr = await centro(corr)
  await corr.click()
  await page.locator('.corr').waitFor()
  await page.waitForTimeout(500)
  await foto('corr')
  textos.corr = await page.locator('.corr').innerText()
  const ver = page.locator('.corr-tree')
  toques.verArbol = await centro(ver)
  await ver.click()
  await page.locator('.tv-nodo.sel').waitFor()
  await page.waitForTimeout(1300)
  // La cadena de Cálculo I: lo que destraba, de 2° a 4° año.
  const cadena = ['Cálculo I', 'Cálculo II', 'Probabilidad y Estadística', 'Modelado y Simulación', 'Estadística Avanzada', 'Ciencia de Datos', 'Evaluación de Proyectos Informáticos', 'Inteligencia Artificial']
  const nodo = (nom) => page.locator('.tv-nodo', { hasText: new RegExp(`^${nom}$`) }).first()
  const lienzo = page.locator('.tv-lienzo')
  const cajasCadena = async () => Promise.all(cadena.map(async (n) => (await nodo(n).boundingBox()) ?? null))
  // Un paso más lejos (79 % → 66 %, con el botón de la app): entra más cadena.
  await page.getByRole('button', { name: 'Alejar' }).click()
  await page.waitForTimeout(700)
  {
    // Cálculo I contra el borde izquierdo, y la cadena a media altura de lo que
    // deja libre la ficha de abajo.
    const cs = (await cajasCadena()).filter(Boolean)
    const l = await lienzo.boundingBox()
    const ficha = await page.locator('.tv-ficha, .tv-pie').first().boundingBox()
    const libre = (ficha ? ficha.y : l.y + l.height) - l.y
    const medio = (Math.min(...cs.map((c) => c.y)) + Math.max(...cs.map((c) => c.y + c.height))) / 2
    const dx = cs[0].x - (l.x + 16)
    await lienzo.evaluate((el, [x, y]) => el.scrollBy({ left: x, top: y, behavior: 'instant' }), [dx, medio - (l.y + libre / 2)])
    await page.waitForTimeout(250)
  }
  await foto('arbol-000')
  textos.ficha = await page.locator('.tv-ficha').innerText().catch(() => '')
  {
    const cs = (await cajasCadena()).filter(Boolean)
    const l = await lienzo.boundingBox()
    const derecha = Math.max(...cs.map((c) => c.x + c.width))
    const desde = await lienzo.evaluate((el) => el.scrollLeft)
    const hasta = desde + derecha - (l.x + l.width) + 24
    await recorrer('arbol', (p) => lienzo.evaluate((el, x) => el.scrollTo({ left: x, behavior: 'instant' }), desde + (hasta - desde) * p))
  }
  await page.locator('.tv-volver').click()
  await page.locator('.treeview').waitFor({ state: 'detached' })
  await corr.click() // se cierra el panel de correlativas
  await page.locator('.corr').waitFor({ state: 'detached' })

  // ── 5. Amigos: los circulitos en el plan, y el panel ──
  await ventana(y2 + 60)
  await page.waitForTimeout(300)
  await ventana(y2) // un poco para arriba: vuelve la barra de Notas y Amigos
  await page.waitForTimeout(800)
  await foto('circulitos')
  // Tocando los circulitos se ven los nombres.
  const prog2 = page.locator('[id="mat-3.4.074"]')
  const comp = prog2.locator('.comp')
  toques.comp = await centro(comp)
  await comp.click()
  await page.waitForTimeout(500)
  await foto('circulitos-tip')
  const tip = await prog2.locator('.comp-tip').boundingBox()
  const fila1 = await prog2.boundingBox()
  const fila2 = await page.locator('[id="mat-3.4.207"]').boundingBox()
  cajas.circulitos = union([fila1, fila2, ...(tip ? [tip] : [])])
  textos.tip = await prog2.locator('.comp-tip').innerText()
  const tab = page.locator('.lat-tab-der')
  toques.amigos = await centro(tab)
  await tab.click({ force: true })
  await page.locator('.am-grid').waitFor()
  await page.waitForTimeout(1100)
  await foto('amigos')
  textos.amigos = await page.locator('.am-grid > li').allInnerTexts()
  {
    // Las dos primeras tarjetas, hasta el "en común" (el pack queda afuera de la lupa).
    const tarjetas = page.locator('.am-grid > li')
    const t1 = await tarjetas.nth(0).boundingBox()
    const t2 = await tarjetas.nth(1).boundingBox()
    const pill = await tarjetas.nth(0).locator('.gr-pill').boundingBox()
    const caja = union([t1, t2])
    caja.h = +(pill.y + pill.height + 3 - caja.y).toFixed(1) // justo debajo: el chip del pack queda afuera
    cajas.tarjetas = caja
  }
  // La ficha de Sofi: lo que pueden cursar juntos.
  const sofi = page.locator('.am-grid > li').first()
  toques.sofi = await centro(sofi)
  await sofi.locator('button').click({ force: true })
  await page.locator('.am-hero').waitFor()
  await page.waitForTimeout(900)
  await foto('sofi')
  textos.sofi = await page.locator('.am-stats').innerText()
  {
    const cuerpo = page.locator('.drawer-body')
    const juntos = page.locator('.drawer-body h3, .drawer-body .gr-sub', { hasText: /cursar juntos/i }).first()
    const hasta = await juntos.evaluate((el) => {
      const c = document.querySelector('.drawer-body')
      return Math.min(c.scrollHeight - c.clientHeight, c.scrollTop + el.getBoundingClientRect().top - c.getBoundingClientRect().top - 10)
    })
    await recorrer('sofi', (p) => cuerpo.evaluate((c, y) => c.scrollTo({ top: y, behavior: 'instant' }), hasta * p))
    textos.juntos = await page.locator('.drawer-body').innerText().then((t) => t.match(/Pueden cursar juntos[^\n]*\n?\d*/i)?.[0] ?? '')
  }

  // ── 6. Las notas ──
  await page.locator('.drawer button[aria-label="Cerrar"]').first().click({ force: true })
  await page.waitForTimeout(1000)
  await foto('cerrado')
  const tabNotas = page.locator('.lat-tab-izq')
  toques.notas = await centro(tabNotas)
  await tabNotas.click({ force: true })
  await page.locator('.drawer-prom').waitFor()
  await page.waitForTimeout(1000)
  await foto('notas')
  textos.promedio = (await page.locator('.np-num').innerText()).trim()

  await browser.close()
  await server.close()
  writeFileSync(join(TMP, 'capturas.json'), JSON.stringify({ toques, cajas, textos }, null, 1))
  console.log('✓ app grabada:', JSON.stringify(textos).replace(/\\n/g, ' ').slice(0, 900))
  return { toques, textos }
}

if (import.meta.url === `file://${process.argv[1]}`) await capturar()
