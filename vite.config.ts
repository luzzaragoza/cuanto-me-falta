/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'

/**
 * Versión visible en la app: fecha del último commit + su hash corto (calendario, no
 * semver — esto se despliega de continuo y lo que importa es "¿tengo la última?",
 * sobre todo con la PWA, que puede quedar cacheada). Se resuelve en tiempo de build y
 * viaja como constante; si no hay git (tarball, sandbox), cae a la fecha de hoy.
 */
function versionApp(): string {
  const git = (cmd: string): string => {
    try {
      return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      return ''
    }
  }
  const sha = git('git rev-parse --short=7 HEAD') || (process.env.GITHUB_SHA ?? '').slice(0, 7)
  const fecha =
    git('git log -1 --format=%cd --date=format:%Y.%m.%d') ||
    new Date().toISOString().slice(0, 10).replace(/-/g, '.')
  return sha ? `${fecha}·${sha}` : fecha
}

/** Origen (`https://host`) de una URL del `.env`, o `null` si está vacía o no es URL. */
function origen(url: string | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

/**
 * Content-Security-Policy: la lista de a dónde puede ir a buscar cosas la página. Si un
 * XSS lograra meter un script, el navegador no lo deja cargar desde otro dominio ni
 * mandar datos a un servidor que no esté acá.
 *
 * Va como `<meta>` porque GitHub Pages no deja poner headers. Con `<meta>` NO funcionan
 * `frame-ancestors` (clickjacking) ni `report-uri`: para eso haría falta un proxy
 * (Cloudflare) que agregue el header.
 *
 * Se agrega SOLO en el build (`apply: 'build'`): en `npm run dev` Vite y el plugin de
 * React meten un `<script>` inline (HMR / react-refresh) que la CSP bloquearía, y se
 * romperían el dev local y los E2E, que corren contra el dev server.
 *
 * Los dominios salen del `.env` del build, así cambiar de proyecto de Supabase o de
 * proveedor de analytics no deja la CSP desactualizada. Si agregás un servicio externo
 * nuevo (imágenes, fuentes, una API), sumalo acá o el navegador lo va a bloquear.
 * Tally no figura a propósito: se abre en otra pestaña con `window.open`, y eso no lo
 * controla la CSP de esta página.
 */
function csp(env: Record<string, string>): Plugin {
  const supabase = origen(env.VITE_SUPABASE_URL)
  const proveedor = env.VITE_ANALYTICS_PROVIDER
  const scriptAnalytics =
    proveedor === 'umami'
      ? origen(env.VITE_UMAMI_SRC)
      : proveedor === 'plausible'
        ? origen(env.VITE_PLAUSIBLE_SRC)
        : null
  // Umami Cloud sirve el script desde cloud.umami.is pero manda los eventos a
  // gateway.umami.is (verificado en el script.js de cloud el 7-dic-2026). Umami
  // self-hosted y Plausible mandan los eventos al mismo origen del script.
  const envioAnalytics =
    scriptAnalytics === 'https://cloud.umami.is' ? 'https://gateway.umami.is' : scriptAnalytics

  const lista = (...xs: (string | null)[]) => xs.filter(Boolean).join(' ')
  // Los <script> inline del index.html (hoy, el que pone el tema oscuro antes de que
  // cargue React) se habilitan por su hash: si alguien cambia una coma del script, el
  // hash cambia solo en el próximo build. Nada de 'unsafe-inline'.
  const hashes = (html: string) =>
    [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
  const politica = (html: string) => [
    "default-src 'self'",
    `script-src ${lista("'self'", ...hashes(html), scriptAnalytics)}`,
    `connect-src ${lista("'self'", supabase, envioAnalytics)}`,
    // data:/blob: → fotos de perfil recortadas con canvas; lh3 → avatares de Google.
    "img-src 'self' data: blob: https://lh3.googleusercontent.com",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ')

  return {
    name: 'csp',
    apply: 'build',
    // `post`: el hash se calcula sobre el HTML final, el que va a leer el navegador.
    transformIndexHtml: {
      order: 'post',
      handler: (html) => [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: politica(html) },
          injectTo: 'head-prepend',
        },
      ],
    },
  }
}

// Dominio propio: cuantomefalta.app (Cloudflare DNS → GitHub Pages).
// El sitio sirve desde la raíz, así que base es '/' (antes era '/cuanto-me-falta/').
// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: '/',
  plugins: [react(), csp(loadEnv(mode, process.cwd(), 'VITE_'))],
  define: { __APP_VERSION__: JSON.stringify(versionApp()) },
  // El dominio (Plan/selectors/datos) es puro → corre en Node, sin DOM.
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Vitest vacía todo import de CSS (aun con `?raw`): sin esto, la guardia de la paleta
    // leería un string vacío. Solo las hojas que mide `styles/paleta.test.ts`.
    css: { include: [/global\.css/, /temas-oscuros\.css/] },
    // Cobertura (`npm run test:coverage`): qué líneas de src/ ejecutan los tests unitarios.
    // La usa ci.yml para el comentario del PR (scripts/comentar-cobertura.mjs). Las
    // pantallas (.tsx) entran pero dan ~0 %: las prueban los E2E, que no se miden acá.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.ts', 'src/**/*.d.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
}))
