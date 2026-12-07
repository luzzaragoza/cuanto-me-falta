// Dónde vive cada cosa del video "¿Vas a la UADE?".
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const AQUI = dirname(fileURLToPath(import.meta.url))
export const ROOT = join(AQUI, '..', '..')
/** Lo que se entrega: el MP4 y la hoja de revisión. */
export const SALIDA = join(ROOT, 'video')
/** Qué versión se arma: la larga (por defecto) o la corta (VIDEO=corta). */
export const VERSION = process.env.VIDEO === 'corta' ? 'corta' : 'larga'
export const NOMBRE = VERSION === 'corta' ? 'vas-a-la-uade-corto' : 'vas-a-la-uade'
/** Intermedios (capturas, cuadros, audio). No se versionan. */
export const TMP = join(SALIDA, 'tmp-amigos')
/** Lo que depende de la versión (cuadros, audio, hoja); las capturas de la app son las mismas. */
export const OUT = VERSION === 'corta' ? join(TMP, 'corta') : TMP
/** Chromium preinstalado del entorno; si no está, Playwright usa el suyo. */
export const CHROMIUM = process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium'
