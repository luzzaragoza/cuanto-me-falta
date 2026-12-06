// Las fotos de perfil de los amigos inventados: animales, como los que pone la
// gente de perfil. No hay fotos de nadie: cada una es un emoji de animal (Noto
// Color Emoji, la fuente del sistema) sobre un fondo de color, hecha acá.
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { CHROMIUM } from './rutas.mjs'

/** Quién es qué animal, y su fondo. */
export const AVATARES = {
  juli: { animal: '🐼', fondo: ['#ffd9c2', '#f7b48f'] },
  sofi: { animal: '🐱', fondo: ['#e4d6fb', '#bfa3ee'] },
  mati: { animal: '🐶', fondo: ['#cfe4ff', '#93bdf0'] },
  cami: { animal: '🦊', fondo: ['#d4f0dd', '#9ed4ae'] },
  nico: { animal: '🐸', fondo: ['#fff1b8', '#f3d96a'] },
}

/** Genera un PNG cuadrado por persona en `dir` y devuelve sus rutas. */
export async function hacerAvatares(dir) {
  mkdirSync(dir, { recursive: true })
  const browser = await chromium.launch({ executablePath: existsSync(CHROMIUM) ? CHROMIUM : undefined })
  const page = await browser.newPage({ viewport: { width: 256, height: 256 } })
  const rutas = {}
  for (const [quien, a] of Object.entries(AVATARES)) {
    await page.setContent(`<html><body style="margin:0;width:256px;height:256px;display:grid;place-items:center;
      background:radial-gradient(circle at 30% 25%, ${a.fondo[0]}, ${a.fondo[1]})">
      <span style="font:170px/1 'Noto Color Emoji';transform:translateY(8px)">${a.animal}</span></body></html>`)
    await page.evaluate(() => document.fonts.ready)
    rutas[quien] = join(dir, `${quien}.png`)
    await page.screenshot({ path: rutas[quien] })
  }
  await browser.close()
  return rutas
}
