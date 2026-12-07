// Hace el video "¿Vas a la UADE?": graba la app (con Amigos simulados), compone
// los cuadros, sintetiza los efectos de sonido y los une. Correr con:
//   node scripts/video-amigos/hacer.mjs
// Pasos sueltos, para no rehacer todo cuando se toca una sola cosa:
//   node scripts/video-amigos/hacer.mjs capturar componer sonido unir hoja
// La versión corta: VIDEO=corta node scripts/video-amigos/hacer.mjs componer sonido unir hoja
// (usa las mismas capturas de la app que la larga).
// Necesita ffmpeg y Python 3 con numpy. Deja el resultado en video/.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { capturar } from './capturar.mjs'
import { componer } from './componer.mjs'
import { construirGuion } from './guion.mjs'
import { hoja } from './hoja.mjs'
import { AQUI, NOMBRE, SALIDA, OUT } from './rutas.mjs'

const pedidos = process.argv.slice(2)
const toca = (paso) => pedidos.length === 0 || pedidos.includes(paso)
const correr = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' })
mkdirSync(OUT, { recursive: true })

if (toca('capturar')) await capturar()
if (toca('componer')) await componer()
if (toca('sonido')) {
  writeFileSync(join(OUT, 'guion.json'), JSON.stringify(construirGuion(), null, 1))
  correr('python3', [join(AQUI, 'sonido.py'), join(OUT, 'guion.json'), join(OUT, 'sonido.wav')])
}
if (toca('unir')) {
  // Solo efectos de sonido: la canción se le agrega en TikTok.
  const destino = join(SALIDA, `${NOMBRE}.mp4`)
  correr('ffmpeg', [
    '-loglevel', 'error', '-y',
    '-i', join(OUT, 'imagen.mp4'), '-i', join(OUT, 'sonido.wav'),
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', '-shortest', destino,
  ])
  console.log(`✓ video → ${destino}`)
}
if (toca('hoja')) await hoja()
