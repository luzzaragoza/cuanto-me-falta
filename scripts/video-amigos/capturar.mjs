// Graba la app REAL, cuadro por cuadro, con Amigos simulados (ver simulado.mjs).
//
// El recorrido es el de quien se inscribe con sus amigos: el plan con los
// circulitos de quién puede cursar cada materia, el panel de Amigos, la ficha de
// una amiga, la pestaña Inscripción, "Anotarme al mismo", las materias y Guardar.
// Los desplazamientos (bajar por el plan, por la ficha, por las materias) se graban
// de a un cuadro: se mueve el scroll un poquito y se saca una foto.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { simularBackend, ENV, YO } from './simulado.mjs'
import { CUADROS } from './guion.mjs'
import { ROOT, TMP, CHROMIUM } from './rutas.mjs'

const PORT = 5195
const OUT = join(TMP, 'app')

// Juli terminó 1° año: todo aprobado salvo Química, que quedó para final.
const PRIMERO = ['3.4.069', '3.4.164', '2.1.002', '3.4.043', '3.1.050', '3.4.071', '3.3.121', '3.4.072', '3.1.024', '3.1.051']
const NOTAS = [8, 9, 7, 8, 6, 9, 8, 7, 8, 7]

function sembrar([aprobadas, notas, nombre]) {
  const states = Object.fromEntries(aprobadas.map((c) => [c, 'aprobada']))
  states['3.2.178'] = 'final'
  localStorage.setItem(
    'plan-uade-v3',
    JSON.stringify({ states, notas: Object.fromEntries(aprobadas.map((c, i) => [c, notas[i]])), optNames: {}, custom: [], profile: { name: nombre, photo: '' } }),
  )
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.error('app:', e.message))
  await page.addInitScript(sembrar, [PRIMERO, NOTAS, YO.nombre])
  await simularBackend(page)
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await page.locator('.hero').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)

  const toques = {}
  const cajas = {}
  const textos = {} // lo que dice la app en cada toma, para comprobarlo
  const quieto = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const foto = async (nombre) => {
    await quieto()
    await page.screenshot({ path: join(OUT, `${nombre}.png`), animations: 'disabled' })
  }
  const caja = async (loc) => {
    const b = await loc.boundingBox()
    return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }
  }
  const centro = async (loc) => {
    const b = await caja(loc)
    return { x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2) }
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
  const cuerpo = page.locator('.drawer-body')
  const scrollCuerpo = (top) => cuerpo.evaluate((c, y) => c.scrollTo({ top: y, behavior: 'instant' }), top)
  const sinToasts = async () => {
    await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()))
    await page.waitForTimeout(450)
  }

  // ── 1. El inicio, y bajar hasta 2° año: los circulitos de amigos ──
  await foto('inicio')
  const segundo = page.locator('#plan .year').nth(1)
  const y1 = await segundo.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 18)
  await recorrer('baja', (p) => page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y1 * p))
  const fila = page.locator('[id="mat-3.4.074"]') // Programación II
  cajas.prog2 = await caja(fila)
  cajas.circulitos = await caja(fila.locator('.comp'))
  // Un poco para arriba: vuelve la barra de abajo, la de Notas y Amigos.
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y1 - 40)
  await page.waitForTimeout(700)
  await foto('plan-barra')
  const tab = page.locator('.lat-tab-der')
  toques.amigos = await centro(tab)

  // ── 2. Amigos: las tarjetas con lo que tienen en común y su pack ──
  await tab.click({ force: true })
  await page.locator('.am-grid').waitFor()
  await page.waitForTimeout(1100)
  await foto('amigos')
  const tarjetas = page.locator('.am-grid > li')
  cajas.tarjetas = await caja(page.locator('.am-grid'))
  textos.amigos = await tarjetas.allInnerTexts()
  toques.sofi = await centro(tarjetas.first())

  // ── 3. La ficha de Sofi: cuántas pueden cursar juntas y su pack ──
  await tarjetas.first().click({ force: true })
  await page.locator('.am-hero').waitFor()
  await page.waitForTimeout(900)
  await foto('sofi')
  cajas.sofiStats = await caja(page.locator('.am-stats'))
  textos.sofi = await page.locator('.am-stats').innerText()
  const juntos = page.locator('.drawer-body h3, .drawer-body .gr-sub, .drawer-body *', { hasText: /^Pueden cursar juntos/i }).last()
  const yJuntos = await juntos.evaluate((el) => {
    const c = document.querySelector('.drawer-body')
    return el.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 12
  })
  await recorrer('sofi', (p) => scrollCuerpo(yJuntos * p))

  // ── 4. Inscripción: los packs de los amigos y "Anotarme al mismo" ──
  await page.locator('.drawer button[aria-label="Volver"]').first().click({ force: true })
  await page.waitForTimeout(700)
  const pestana = page.locator('.drawer button', { hasText: 'Inscripción' }).first()
  toques.inscripcion = await centro(pestana)
  await foto('amigos-2')
  await pestana.click({ force: true })
  await page.locator('.pk-amigos').waitFor()
  await page.waitForTimeout(900)
  await foto('insc')
  const yPacks = await page.locator('.pk-amigos').evaluate((el) => {
    const c = document.querySelector('.drawer-body')
    return el.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 70
  })
  await recorrer('insc', (p) => scrollCuerpo(yPacks * p))
  const mismo = page.locator('.pk-mismo').first() // el de Sofi
  cajas.packs = await caja(page.locator('.pk-amigos'))
  toques.mismo = await centro(mismo)
  await mismo.click({ force: true })
  await page.locator('.pk-mio-tx').waitFor()
  await page.waitForTimeout(1000)
  await scrollCuerpo(0)
  await page.waitForTimeout(300)
  await foto('anotado')
  cajas.miPack = await caja(page.locator('.pk-mio-tx').locator('..'))
  textos.anotado = await page.locator('.pk-num').first().innerText()

  // ── 5. Las materias: bajar hasta "Guardar" y guardar ──
  await sinToasts()
  const guardar = page.locator('.drawer button', { hasText: /^Guardar/ }).last()
  // hasta que el botón quede a media pantalla: el video no hace zoom, y más abajo lo tapa TikTok
  const yGuardar = await guardar.evaluate((el) => {
    const c = document.querySelector('.drawer-body')
    const b = el.getBoundingClientRect()
    return Math.min(c.scrollHeight - c.clientHeight, c.scrollTop + b.top + b.height / 2 - 500)
  })
  await recorrer('materias', (p) => scrollCuerpo(yGuardar * p))
  toques.guardar = await centro(guardar)
  textos.guardar = await guardar.innerText()
  await guardar.click({ force: true })
  await page.waitForTimeout(1200)
  await scrollCuerpo(0)
  await page.waitForTimeout(400)
  await foto('guardado')
  textos.toasts = await page.locator('.toast').allInnerTexts().catch(() => [])

  // ── 6. Los packs de los amigos, ahora: con vos en cuántas materias ──
  await sinToasts()
  const yPacks2 = await page.locator('.pk-amigos').evaluate((el) => {
    const c = document.querySelector('.drawer-body')
    return el.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 70
  })
  await scrollCuerpo(yPacks2)
  await page.waitForTimeout(400)
  await foto('mismo')
  cajas.packs2 = await caja(page.locator('.pk-amigos'))
  textos.mismo = await page.locator('.pk-amigos > li').allInnerTexts()

  // ── 7. El plan: las cinco materias, cursando ──
  await page.locator('.drawer button[aria-label="Cerrar"]').first().click({ force: true })
  await page.waitForTimeout(900)
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y1)
  await page.waitForTimeout(700)
  await foto('plan-cursando')
  textos.cursando = await page.locator('#plan .year').nth(1).locator('.mat.cursando').count()

  await browser.close()
  await server.close()
  writeFileSync(join(TMP, 'capturas.json'), JSON.stringify({ toques, cajas, textos }, null, 1))
  console.log('✓ app grabada:', JSON.stringify(textos).slice(0, 600))
  return { toques, cajas, textos }
}

if (import.meta.url === `file://${process.argv[1]}`) await capturar()
