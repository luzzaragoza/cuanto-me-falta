// La hoja de revisión: un cuadro de cada momento, con las franjas donde TikTok
// pone su interfaz marcadas encima.
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { abrirComposicion } from './componer.mjs'
import { NOMBRE, SALIDA, OUT, CHROMIUM } from './rutas.mjs'

const ZONAS = { arriba: 12, abajo: 22, derecha: 12 } // guía aproximada, en %

export async function hoja() {
  const dir = join(OUT, 'hoja')
  mkdirSync(dir, { recursive: true })
  const { g, cuadro, cerrar } = await abrirComposicion()
  const celdas = []
  for (const [i, h] of g.hoja.entries()) {
    const archivo = join(dir, `${String(i).padStart(2, '0')}.png`)
    writeFileSync(archivo, await (await cuadro(h.t)).png())
    celdas.push({ ...h, src: pathToFileURL(archivo).href })
  }
  await cerrar()
  const mm = (t) => t.toFixed(1).replace('.', ',')
  const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..112,400..800&family=Fraunces:opsz,wght@9..144,600..900&display=block">
<style>
  body { margin: 0; padding: 48px 48px 40px; width: 2400px; background: #fff; color: #232019; font-family: Archivo, sans-serif; }
  h1 { margin: 0 0 6px; font-family: Fraunces, serif; font-size: 46px; font-weight: 800; }
  p { margin: 0 0 30px; font-size: 22px; color: #6b655b; }
  p i { display: inline-block; width: 22px; height: 22px; vertical-align: -4px; margin-right: 6px; background: rgba(217, 99, 15, 0.22); border: 2px dashed #d9630f; }
  .grilla { display: grid; grid-template-columns: repeat(6, 1fr); gap: 34px 24px; }
  figure { margin: 0; }
  .cuadro { position: relative; aspect-ratio: 9 / 16; border: 2px solid #e4dfd4; overflow: hidden; }
  .cuadro img { display: block; width: 100%; height: 100%; }
  .z { position: absolute; background: rgba(217, 99, 15, 0.16); border: 0 dashed #d9630f; }
  .z.ar { inset: 0 0 auto 0; height: ${ZONAS.arriba}%; border-bottom-width: 2px; }
  .z.ab { inset: auto 0 0 0; height: ${ZONAS.abajo}%; border-top-width: 2px; }
  .z.de { inset: ${ZONAS.arriba}% 0 ${ZONAS.abajo}% auto; width: ${ZONAS.derecha}%; border-left-width: 2px; }
  figcaption { margin-top: 12px; font-size: 21px; line-height: 1.35; }
  figcaption span { color: #6b655b; }
</style>
<h1>¿Vas a la UADE? · hoja de revisión</h1>
<p><i></i>Franjas donde TikTok pone su interfaz (guía aproximada: 12 % arriba, 22 % abajo, 12 % a la derecha). Ahí no tiene que caer ningún texto importante.</p>
<div class="grilla">
${celdas
  .map(
    (c) => `<figure>
  <div class="cuadro"><img src="${c.src}"><div class="z ar"></div><div class="z ab"></div><div class="z de"></div></div>
  <figcaption><b>${c.momento}</b> <span>· ${mm(c.t)} s${c.nota ? ' · ' + c.nota : ''}</span></figcaption>
</figure>`,
  )
  .join('\n')}
</div>`
  const pagina = join(dir, 'hoja.html')
  writeFileSync(pagina, html)
  const browser = await chromium.launch({ executablePath: existsSync(CHROMIUM) ? CHROMIUM : undefined })
  const page = await browser.newPage({ viewport: { width: 2496, height: 1200 } })
  await page.goto(pathToFileURL(pagina).href, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const destino = join(SALIDA, `${NOMBRE}-hoja.png`)
  await page.screenshot({ path: destino, fullPage: true })
  await browser.close()
  console.log(`✓ hoja de revisión → ${destino}`)
  return destino
}

if (import.meta.url === `file://${process.argv[1]}`) await hoja()
