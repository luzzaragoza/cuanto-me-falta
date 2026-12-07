// Graba la app REAL, cuadro por cuadro, para el video "¿Vas a la UADE?".
//
// El recorrido muestra todo lo que resuelve la app, en el orden en que lo vive
// quien estudia: marcar lo aprobado, qué se puede cursar, el árbol de
// correlativas, qué amigos pueden cursar cada materia, una solicitud de amistad,
// un grupo y el promedio. Amigos y grupos vienen de una base simulada
// (simulado.mjs).
//
// La pantalla es la de un celular chico (390×667, como un iPhone SE): así el
// celular entra entero en la parte del video que TikTok no tapa, con su barra de
// abajo incluida. Los desplazamientos se graban de a un cuadro.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { simularBackend, ENV, YO } from './simulado.mjs'
import { hacerAvatares } from './avatares.mjs'
import { readFileSync } from 'node:fs'
import { CUADROS, PANTALLA, TIPEO, CLASE } from './guion.mjs'
import { ROOT, TMP, CHROMIUM } from './rutas.mjs'

const PORT = 5195
const OUT = join(TMP, 'app')
// Las notas de 1° año (se cargan después de aprobarlo, para el promedio).
const NOTAS = {
  '3.4.069': 8, '3.4.164': 9, '2.1.002': 7, '3.4.043': 8, '3.1.050': 6, '3.4.071': 9,
  '3.3.121': 8, '3.2.178': 7, '3.4.072': 7, '3.1.024': 8, '3.1.051': 7,
}

function sembrar([nombre, foto]) {
  localStorage.setItem('plan-uade-v3', JSON.stringify({ states: {}, notas: {}, optNames: {}, custom: [], profile: { name: nombre, photo: foto } }))
  localStorage.setItem('cmf-plan-activo', 'uade-ing-informatica')
  // los Términos ya aceptados (versión vigente): sin el modal de consentimiento
  localStorage.setItem('cmf-consent', JSON.stringify({ version: '2026-12-06', fecha: '2026-12-01T00:00:00Z' }))
  localStorage.setItem('cmf-privacidad-avisada', '2026-12-06')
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
  // las fotos de perfil: animales; la propia (el panda) va en el perfil como data URL
  const fotos = await hacerAvatares(join(TMP, 'avatares'))
  const miFoto = `data:image/png;base64,${readFileSync(fotos.juli).toString('base64')}`
  await page.addInitScript(sembrar, [YO.nombre, miFoto])
  const base = await simularBackend(page, { fotos })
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
  // Una materia: se toca, se abre el selector de estado y se elige "Aprobada".
  const fila = page.locator('[id="mat-3.4.069"]') // Fundamentos de Informática
  toques.materia = await centro(fila)
  await fila.click()
  await page.locator('.spop').waitFor()
  await page.waitForTimeout(450)
  await foto('selector')
  const opAprobada = page.locator('.spop .sp-opt', { hasText: 'Aprobada' })
  toques.aprobada = await centro(opAprobada)
  await opAprobada.click()
  await page.locator('.spop').waitFor({ state: 'detached' })
  await page.waitForTimeout(450)
  await foto('materia-ok')
  // Y el año entero, de un toque.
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
  // Otra materia: se toca Ciencia de Datos y el árbol se corre a mostrar su cadena.
  const otra = nodo('Ciencia de Datos')
  toques.otra = await centro(otra)
  await otra.click()
  await page.waitForTimeout(700)
  await foto('otra-000')
  textos.otra = await page.locator('.tv-ficha').innerText().catch(() => '')
  {
    const previas = (await Promise.all(['Ingeniería de Datos II', 'Probabilidad y Estadística'].map((n) => nodo(n).boundingBox()))).filter(Boolean)
    const l = await lienzo.boundingBox()
    const minX = Math.min(...previas.map((b) => b.x))
    const desde = await lienzo.evaluate((el) => el.scrollLeft)
    const hasta = Math.max(0, desde - (l.x + 16 - minX))
    await recorrer('otra', (p) => lienzo.evaluate((el, x) => el.scrollTo({ left: x, behavior: 'instant' }), desde + (hasta - desde) * p))
  }
  await page.locator('.tv-volver').click()
  await page.locator('.treeview').waitFor({ state: 'detached' })
  await corr.click() // se cierra el panel de correlativas
  await page.locator('.corr').waitFor({ state: 'detached' })

  // ── 5. Amigos: los circulitos en el plan (y los nombres) ──
  await ventana(y2 + 60)
  await page.waitForTimeout(300)
  await ventana(y2) // un poco para arriba: vuelve la barra de Notas y Amigos
  await page.waitForTimeout(800)
  await foto('circulitos')
  const prog2 = page.locator('[id="mat-3.4.074"]')
  // Te anotás en Programación II: el selector de estado, "Cursando".
  toques.prog = await centro(prog2.locator('.info'))
  await prog2.locator('.info').click()
  await page.locator('.spop').waitFor()
  await page.waitForTimeout(450)
  await foto('prog-selector')
  const opCursando = page.locator('.spop .sp-opt', { hasText: /^Cursando/ })
  toques.cursando = await centro(opCursando)
  await opCursando.click()
  await page.locator('.spop').waitFor({ state: 'detached' })
  await page.waitForTimeout(500)
  await foto('prog-cursando')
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

  // ── 6. Una solicitud de amistad: Nico. Se acepta. ──
  const tab = page.locator('.lat-tab-der')
  toques.amigos = await centro(tab)
  textos.insignia = await tab.innerText()
  await tab.click({ force: true })
  await page.locator('.am-solicitud').waitFor()
  await page.waitForTimeout(1100)
  await foto('solicitud')
  cajas.solicitud = union([await page.locator('.am-solicitud').boundingBox()])
  textos.solicitud = await page.locator('.am-solicitud').innerText()
  const aceptar = page.locator('.am-solicitud button', { hasText: 'Aceptar' })
  toques.aceptar = await centro(aceptar)
  await aceptar.click()
  await page.locator('.am-solicitud').waitFor({ state: 'detached' })
  await page.waitForTimeout(900)
  await foto('aceptada')
  textos.amigos = await page.locator('.am-grid > li').allInnerTexts()
  const cuerpo = page.locator('.drawer-body')
  const scrollCuerpo = (y) => cuerpo.evaluate((c, top) => c.scrollTo({ top, behavior: 'instant' }), y)
  /** Hasta dónde scrollear el panel para que `loc` quede a `y` píxeles del borde de arriba del panel. */
  const scrollPara = (loc, y) =>
    loc.evaluate((el, yy) => {
      const c = document.querySelector('.drawer-body')
      return Math.max(0, Math.min(c.scrollHeight - c.clientHeight, c.scrollTop + el.getBoundingClientRect().top - c.getBoundingClientRect().top - yy))
    }, y)
  // ── 7. Un grupo: se crea, se invita a Sofi, Mati y Nico, y aceptan ──
  const pestGrupos = page.locator('.drawer button', { hasText: /^Grupos/ }).first()
  toques.grupos = await centro(pestGrupos)
  await pestGrupos.click({ force: true })
  await page.waitForTimeout(800)
  await foto('grupos')
  const crear = page.locator('.drawer button', { hasText: 'Crear un grupo' }).first()
  toques.crear = await centro(crear)
  await crear.click({ force: true })
  await page.locator('#gr-nombre').waitFor()
  await page.waitForTimeout(600)
  await foto('tipeo-000')
  const nombreGrupo = TIPEO
  for (let i = 1; i <= nombreGrupo.length; i++) {
    await page.locator('#gr-nombre').pressSequentially(nombreGrupo[i - 1])
    await foto(`tipeo-${pad(i)}`)
  }
  if (!(await page.locator('#gr-yo').inputValue()).trim()) await page.locator('#gr-yo').fill(YO.nombre)
  // bajar hasta la lista de amigos y tildar a Sofi, Mati y Nico
  const lista = page.locator('.gr-elegir')
  const yLista = await scrollPara(lista, 60)
  const desdeF = await cuerpo.evaluate((c) => c.scrollTop)
  await recorrer('form', (p) => scrollCuerpo(desdeF + (yLista - desdeF) * p))
  for (const [i, nombre] of ['Sofi', 'Mati', 'Nico'].entries()) {
    const fila = page.locator('.gr-elegir li', { hasText: nombre }).locator('label')
    toques[`tilde${i + 1}`] = await centro(fila)
    await fila.click()
    await page.waitForTimeout(250)
    await foto(`tilde-${i + 1}`)
  }
  cajas.elegir = union([await lista.boundingBox()])
  const enviar = page.locator('.gr-submit')
  const yEnviar = await scrollPara(enviar, 330)
  const desdeE = await cuerpo.evaluate((c) => c.scrollTop)
  await recorrer('enviar', (p) => scrollCuerpo(desdeE + (yEnviar - desdeE) * p))
  toques.enviar = await centro(enviar)
  textos.enviar = await enviar.innerText()
  await enviar.click()
  await page.locator('.gr-portada').waitFor()
  await page.waitForTimeout(1000)
  await foto('creado')
  textos.creado = await page.locator('.gr-portada').innerText()
  // …y aceptan (en la app real, cada uno desde su pestaña Grupos)
  await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()))
  base.aceptanInvitaciones()
  await page.evaluate(async () => (await import('/src/state/grupos.ts')).Grupos.cargar())
  await page.locator('.gr-portada-n').waitFor()
  await page.waitForTimeout(900)
  await foto('grupo')
  textos.grupo = (await page.locator('.drawer-body').innerText()).replace(/\s+/g, ' ').slice(0, 300)
  {
    const sec = page.locator('.gr-sec.todos').first()
    const hasta = await scrollPara(sec, 10)
    await recorrer('grupo', (p) => scrollCuerpo(hasta * p))
  }

  // ── 8. Inscripción: tu pack y tu número de clase ──
  await page.locator('.drawer button[aria-label="Volver"]').first().click({ force: true })
  await page.waitForTimeout(700)
  const pestInsc = page.locator('.drawer button', { hasText: /^Inscripción/ }).first()
  toques.inscripcion = await centro(pestInsc)
  await foto('volver')
  await pestInsc.click({ force: true })
  await page.locator('.pk-amigos').waitFor()
  await page.waitForTimeout(900)
  await foto('insc')
  {
    const hasta = await scrollPara(page.locator('.pk-amigos'), 110)
    await recorrer('insc', (p) => scrollCuerpo(hasta * p))
  }
  const guardarComo = page.locator('.pk-amigos button', { hasText: /Guardar como mi pack/ }).first() // el de Sofi
  toques.mismo = await centro(guardarComo)
  await guardarComo.click({ force: true })
  await page.locator('.pk-mio-tx').waitFor()
  await page.waitForTimeout(900)
  await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()))
  await scrollCuerpo(0)
  await page.waitForTimeout(400)
  await foto('anotado')
  textos.anotado = (await page.locator('.pk-mio-tx').innerText()).replace(/\s+/g, ' ')
  // el número de clase de Programación II
  const clase = page.locator('input[aria-label="Número de clase de Programación II"]')
  {
    const hasta = await scrollPara(clase, 230)
    await recorrer('clase', (p) => scrollCuerpo(hasta * p))
  }
  toques.clase = await centro(clase)
  await clase.click()
  await page.waitForTimeout(300)
  await foto('tclase-000')
  for (const [i, ch] of [...CLASE].entries()) {
    await clase.pressSequentially(ch)
    await foto(`tclase-${pad(i + 1)}`)
  }
  const guardarPack = page.locator('.drawer button', { hasText: /^Guardar/ }).last()
  {
    const desde = await cuerpo.evaluate((c) => c.scrollTop)
    const hasta = await scrollPara(guardarPack, 380)
    await recorrer('guardarpack', (p) => scrollCuerpo(desde + (hasta - desde) * p))
  }
  toques.guardar = await centro(guardarPack)
  await guardarPack.click({ force: true })
  await page.waitForTimeout(1200)
  await page.evaluate(() => document.querySelectorAll('.toast-x').forEach((b) => b.click()))
  await page.waitForTimeout(400)
  {
    const hasta = await scrollPara(page.locator('.pk-amigos'), 110)
    await scrollCuerpo(hasta)
  }
  await page.waitForTimeout(500)
  await foto('misma')
  textos.misma = (await page.locator('.pk-amigos').innerText()).replace(/\s+/g, ' ').slice(0, 300)

  // ── 8. Las notas ──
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

  // ── 9. El inicio, para el cierre: cuánto te falta ──
  await page.locator('.drawer button[aria-label="Cerrar"]').first().click({ force: true })
  await page.waitForTimeout(800)
  await ventana(0)
  await page.waitForTimeout(900)
  textos.hero = (await page.locator('.hero').innerText()).replace(/\s+/g, ' ').slice(0, 120)
  await foto('hero')

  await browser.close()
  await server.close()
  writeFileSync(join(TMP, 'capturas.json'), JSON.stringify({ toques, cajas, textos }, null, 1))
  console.log('✓ app grabada:', JSON.stringify(textos).replace(/\\n/g, ' ').slice(0, 900))
  return { toques, textos }
}

if (import.meta.url === `file://${process.argv[1]}`) await capturar()
