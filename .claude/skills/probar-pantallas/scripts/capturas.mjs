#!/usr/bin/env node
// Capturas de la app REAL en los tres tamaños que importan, con sesión y amigos de
// mentira. Levanta su propio Vite (y lo cierra), así no depende de un servidor que
// quedó colgado en segundo plano.
//
//   node .claude/skills/probar-pantallas/scripts/capturas.mjs --out <carpeta> [opciones]
//
//   --out <carpeta>     dónde guardar los PNG (fuera del repo: el scratchpad)
//   --tamanos a,b,c     compu (1440×900), achicada (1000×800), celu (iPhone 13).
//                       Por defecto, los tres.
//   --ruta /x           ruta a abrir (por defecto "/")
//   --sin-sesion        sin cuenta (bienvenida, invitaciones)
//   --pasos <archivo>   módulo que exporta `default async (page, { tamano, log, captura })`:
//                       hace clics y llama a `captura('nombre')` para sacar fotos de
//                       cada estado. Sin --pasos se saca una sola foto: "inicio".
//   --datos <archivo>   módulo que exporta `default (db) => void` para cambiar los datos de
//                       mentira antes de abrir la app (una invitación, cero amigos…).
//                       Ver fixtures.mjs para la forma de cada cosa.
//   --completa          captura de la página entera (ojo: el plan mide 5 años)
//   --nombre <prefijo>  prefijo de los archivos (por defecto "cap")
//   --tema <t>          claro, cafe, grafito, marino o todos: el tema de este aparato
//                       (como si lo hubieran elegido en ☰ → Apariencia). Con --tema el
//                       nombre del archivo lleva el tema: cap-cafe-celu-inicio.png.
//                       Sin --tema, lo de por defecto (Automático, que acá es claro).
//   --ua <texto>        otro user agent (p. ej. el del navegador de Instagram, que la
//                       app reconoce y le muestra otra cosa)
//
// Al final imprime un JSON con los archivos, los errores de la página y lo que la app
// pidió sin mock. Sale con 1 si hubo errores de JavaScript en la página.
import { chromium, devices } from '@playwright/test'
import { createServer } from 'vite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fixtures, montar } from './fixtures.mjs'
import { buscarEncimados } from './encimados.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..')
const TAMANOS = {
  compu: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  achicada: { viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 },
  celu: { ...devices['iPhone 13'] },
}

const args = process.argv.slice(2)
const op = (n, def) => {
  const i = args.indexOf(n)
  return i >= 0 ? args[i + 1] : def
}
const OUT = op('--out')
if (!OUT) {
  console.error('Falta --out <carpeta> (usá el scratchpad, no el repo).')
  process.exit(2)
}
const tamanos = op('--tamanos', 'compu,achicada,celu').split(',').map((s) => s.trim())
for (const t of tamanos) {
  if (!TAMANOS[t]) {
    console.error(`Tamaño desconocido: ${t} (los que hay: ${Object.keys(TAMANOS).join(', ')})`)
    process.exit(2)
  }
}
const ruta = op('--ruta', '/')
const nombre = op('--nombre', 'cap')
const sesion = !args.includes('--sin-sesion')
const completa = args.includes('--completa')
const pasosArg = op('--pasos')
const datosArg = op('--datos')
const ua = op('--ua')
const TEMAS = ['claro', 'cafe', 'grafito', 'marino']
const temaArg = op('--tema')
if (temaArg && temaArg !== 'todos' && !TEMAS.includes(temaArg)) {
  console.error(`Tema desconocido: ${temaArg} (los que hay: ${TEMAS.join(', ')}, todos)`)
  process.exit(2)
}
const temas = !temaArg ? [null] : temaArg === 'todos' ? TEMAS : [temaArg]

// La versión de la Privacidad sale del código: si se sube, las capturas no se tapan
// con el aviso de "aceptá la nueva política".
const consentimiento = readFileSync(join(ROOT, 'src/lib/sync.ts'), 'utf8').match(/static readonly VERSION = '([^']+)'/)?.[1]
if (!consentimiento) console.error('⚠ No encontré Consentimiento.VERSION en src/lib/sync.ts: puede aparecer el aviso de privacidad.')

const pasos = pasosArg ? (await import(pathToFileURL(resolve(pasosArg)).href)).default : null
const datos = datosArg ? (await import(pathToFileURL(resolve(datosArg)).href)).default : null
mkdirSync(OUT, { recursive: true })

process.env.VITE_SUPABASE_URL = 'https://fake.supabase.co'
process.env.VITE_SUPABASE_ANON_KEY = 'fake'
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 5199, strictPort: false } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')

// En la nube el Chromium está en /opt/pw-browsers; en otra compu, el de Playwright.
const exe = process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await chromium.launch({ executablePath: exe })

const resultado = { archivos: [], errores: [], sinMock: [], encimados: [] }
try {
  for (const tema of temas)
  for (const tamano of tamanos) {
    const ctx = await browser.newContext({ ...TAMANOS[tamano], ...(ua ? { userAgent: ua } : {}) })
    const page = await ctx.newPage()
    const donde = tema ? `${tema} ${tamano}` : tamano
    page.on('pageerror', (e) => resultado.errores.push(`[${donde}] ${e.message}`))
    page.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) resultado.errores.push(`[${donde}] console: ${m.text()}`)
    })
    const db = fixtures()
    if (datos) datos(db)
    const log = await montar(page, db, { sesion, consentimiento })
    // el tema va al localStorage ANTES de abrir, como lo encontraría el <head>
    if (tema)
      await page.addInitScript((t) => {
        localStorage.setItem('cmf-modo', t === 'claro' ? 'claro' : 'oscuro')
        if (t !== 'claro') localStorage.setItem('cmf-oscuro', t)
      }, tema)
    await page.goto(base + ruta)
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(800) // animaciones de entrada
    const captura = async (que) => {
      const f = join(OUT, `${nombre}-${tema ? `${tema}-` : ''}${tamano}-${que}.png`)
      await page.screenshot({ path: f, fullPage: completa })
      resultado.archivos.push(f)
      for (const e of await buscarEncimados(page))
        resultado.encimados.push(`[${donde} ${que}] "${e.texto}" choca con ${e.choca} (${e.px} px)`)
    }
    if (pasos) await pasos(page, { tamano, log, captura })
    else await captura('inicio')
    for (const l of log) if (l[0] === 'sin mock') resultado.sinMock.push(`${l[1]} ${l[2]}`)
    await ctx.close()
  }
} finally {
  await browser.close()
  await server.close()
}
resultado.sinMock = [...new Set(resultado.sinMock)]
console.log(JSON.stringify(resultado, null, 2))
process.exit(resultado.errores.length ? 1 : 0)
