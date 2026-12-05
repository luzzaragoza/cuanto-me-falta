// Hace el video "¿Vas a la UADE?": graba la app (con Amigos simulados), compone
// los cuadros, sintetiza el sonido y los une. Correr con:
//   node scripts/video-amigos/hacer.mjs
// Pasos sueltos, para no rehacer todo cuando se toca una sola cosa:
//   node scripts/video-amigos/hacer.mjs capturar componer sonido unir hoja
// Necesita ffmpeg y Python 3 con numpy. Deja el resultado en video/.
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { capturar } from './capturar.mjs'
import { componer } from './componer.mjs'
import { construirGuion } from './guion.mjs'
import { hoja } from './hoja.mjs'
import { AQUI, NOMBRE, SALIDA, TMP } from './rutas.mjs'

const pedidos = process.argv.slice(2)
const toca = (paso) => pedidos.length === 0 || pedidos.includes(paso)
const correr = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' })
mkdirSync(TMP, { recursive: true })

if (toca('capturar')) await capturar()
if (toca('componer')) await componer()
if (toca('sonido')) {
  writeFileSync(join(TMP, 'guion.json'), JSON.stringify(construirGuion(), null, 1))
  correr('python3', [join(AQUI, 'sonido.py'), join(TMP, 'guion.json'), join(TMP, 'sonido.wav'), join(TMP, 'efectos.wav')])
}
if (toca('unir')) {
  // Dos versiones: con la canción, y con solo los efectos (para ponerle una de TikTok).
  for (const [audio, sufijo] of [['sonido.wav', ''], ['efectos.wav', '-sin-musica']]) {
    const destino = join(SALIDA, `${NOMBRE}${sufijo}.mp4`)
    correr('ffmpeg', [
      '-loglevel', 'error', '-y',
      '-i', join(TMP, 'imagen.mp4'), '-i', join(TMP, audio),
      '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-movflags', '+faststart', '-shortest', destino,
    ])
    console.log(`✓ video → ${destino}`)
  }
}
if (toca('hoja')) await hoja()
