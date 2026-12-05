// Escribe en `dist/` las páginas que encuentra Google: una por carrera, una por
// universidad y el `sitemap.xml`. Corre después de `vite build` (ver `npm run build`).
// Qué se escribe y por qué: `src/lib/paginasSeo.ts`.
//
// Carga los módulos con el propio pipeline de Vite (`ssrLoadModule`), como
// `gen-seed-planes.mjs`: resuelve TS sin dependencias nuevas.

import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createServer } from 'vite'

const DIST = 'dist'
if (!existsSync(DIST)) {
  console.error('gen-paginas: no hay dist/ (corré vite build antes)')
  process.exit(1)
}

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true } })
let planes, universidades, seo
try {
  const reg = await server.ssrLoadModule('/src/data/planes/index.ts')
  seo = await server.ssrLoadModule('/src/lib/paginasSeo.ts')
  planes = reg.PLANES_BUNDLE
  universidades = reg.UNIVERSIDADES_BUNDLE
} finally {
  await server.close()
}

const escribir = (ruta, html) => {
  const archivo = join(DIST, ruta, 'index.html')
  mkdirSync(dirname(archivo), { recursive: true })
  writeFileSync(archivo, html)
}

const rutas = []
for (const uni of universidades) {
  const suyas = planes.filter((p) => p.universidad === uni.id)
  if (!suyas.length) continue
  const u = seo.paginaUniversidad(uni, suyas)
  escribir(u.ruta, u.html)
  rutas.push(u.ruta)
  for (const plan of suyas) {
    const c = seo.paginaCarrera(plan, uni, suyas)
    escribir(c.ruta, c.html)
    rutas.push(c.ruta)
  }
}
writeFileSync(join(DIST, 'sitemap.xml'), seo.sitemap(rutas, new Date().toISOString().slice(0, 10)))
console.log(`gen-paginas: ${rutas.length} páginas + sitemap.xml`)
