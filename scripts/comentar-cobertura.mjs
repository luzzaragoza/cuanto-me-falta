#!/usr/bin/env node
// Cobertura de tests en el pull request: lee lo que midió Vitest (`npm run test:coverage`,
// que deja coverage/coverage-summary.json) y lo publica como UN comentario en el PR, que
// se actualiza en cada push en vez de apilar comentarios nuevos.
//
//   node scripts/comentar-cobertura.mjs coverage/coverage-summary.json [<resumen de main>]
//
// Por qué un script propio y no una action del Marketplace: para comentar, el CI necesita
// permiso de escritura en los PR, y el repo es público. Preferimos que ese permiso lo use
// código que está a la vista acá, y no una action de terceros (dic-2026).
//
// Qué muestra:
//   · Lógica (.ts): el número que importa, el de los tests unitarios.
//   · Pantallas (.tsx): dan ~0 % porque las prueban los E2E (Playwright), que no se miden.
//   · Total de src/, y la diferencia contra main si se le pasa el resumen de main.
//   · Una tabla con los archivos de src/ que cambió el PR.
//
// En GitHub Actions además escribe el resumen del job (pestaña Summary del check). Fuera
// de Actions solo imprime el comentario, para verlo antes de subir.
// Si no puede comentar (por ejemplo en los PR de Dependabot, que corren con permisos de
// solo lectura) avisa con un warning y NO hace fallar el CI: la cobertura informa, no frena.
import { readFileSync, appendFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/** Marca invisible para reconocer nuestro comentario y editarlo en el próximo push. */
export const MARCA = '<!-- cobertura-cmf -->'
const MAX_FILAS = 15

/**
 * Líneas cubiertas por archivo, con rutas relativas a la raíz del repo. La raíz es la
 * carpeta que contiene coverage/, así sirve igual para la copia de main (otra carpeta).
 */
export function leerResumen(ruta) {
  const raiz = resolve(dirname(ruta), '..')
  const crudo = JSON.parse(readFileSync(ruta, 'utf8'))
  const archivos = {}
  for (const [archivo, datos] of Object.entries(crudo)) {
    if (archivo === 'total') continue
    archivos[relative(raiz, archivo)] = { cubiertas: datos.lines.covered, total: datos.lines.total }
  }
  return archivos
}

const esPantalla = (archivo) => archivo.endsWith('.tsx')

/** Suma por grupo: lógica (.ts), pantallas (.tsx) y todo. */
export function agrupar(archivos) {
  const g = { logica: { cubiertas: 0, total: 0 }, pantallas: { cubiertas: 0, total: 0 }, todo: { cubiertas: 0, total: 0 } }
  for (const [archivo, l] of Object.entries(archivos)) {
    for (const k of [esPantalla(archivo) ? 'pantallas' : 'logica', 'todo']) {
      g[k].cubiertas += l.cubiertas
      g[k].total += l.total
    }
  }
  return g
}

export const porcentaje = (l) => (l && l.total ? (100 * l.cubiertas) / l.total : null)

const numero = (n) => n.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const pct = (p) => (p === null ? '—' : `${numero(p)} %`)

/** "▲ +0,4" / "▼ −1,2" / "= igual", en puntos porcentuales. */
export function diferencia(ahora, antes) {
  if (ahora === null || antes === null) return '—'
  const d = ahora - antes
  if (Math.abs(d) < 0.05) return '= igual'
  return d > 0 ? `▲ +${numero(d)}` : `▼ −${numero(-d)}`
}

/** El texto del comentario (Markdown). `main` y `cambiados` son opcionales. */
export function armarComentario({ rama, main = null, cambiados = [], sha = '' }) {
  const g = agrupar(rama)
  const gm = main ? agrupar(main) : null
  const fila = (nombre, k, negrita = false) => {
    const p = porcentaje(g[k])
    const valor = `${pct(p)} (${g[k].cubiertas}/${g[k].total})`
    const celdas = [nombre, negrita ? `**${valor}**` : valor]
    if (gm) celdas.push(diferencia(p, porcentaje(gm[k])))
    return `| ${celdas.join(' | ')} |`
  }
  const lineas = [
    MARCA,
    '### 🧪 Cobertura de tests',
    '',
    gm ? '| | Líneas cubiertas | vs `main` |' : '| | Líneas cubiertas |',
    gm ? '|---|---:|---:|' : '|---|---:|',
    fila('**Lógica** (`.ts`)', 'logica', true),
    fila('Pantallas (`.tsx`)', 'pantallas'),
    fila('Total `src/`', 'todo'),
  ]
  if (!gm) lineas.push('', '_Sin comparación contra `main`: no se pudo medir esta vez._')

  const medidos = cambiados.filter((a) => rama[a])
  if (medidos.length) {
    lineas.push('', `<details><summary>Archivos de <code>src/</code> que cambió este PR (${medidos.length})</summary>`, '')
    lineas.push(gm ? '| Archivo | Líneas cubiertas | vs `main` |' : '| Archivo | Líneas cubiertas |')
    lineas.push(gm ? '|---|---:|---:|' : '|---|---:|')
    for (const a of medidos.slice(0, MAX_FILAS)) {
      const p = porcentaje(rama[a])
      const valor = esPantalla(a) && p === 0 ? '— (E2E)' : pct(p)
      const celdas = [`\`${a}\``, valor]
      if (gm) celdas.push(main[a] ? diferencia(p, porcentaje(main[a])) : 'nuevo')
      lineas.push(`| ${celdas.join(' | ')} |`)
    }
    if (medidos.length > MAX_FILAS) lineas.push('', `…y ${medidos.length - MAX_FILAS} más.`)
    lineas.push('', '</details>')
  }

  lineas.push(
    '',
    '<sub>Mide Vitest línea por línea (`npm run test:coverage`). Las pantallas (`.tsx`) las prueban ' +
      'los tests E2E con Playwright, que no entran en esta medición.' +
      (sha ? ` Commit ${sha.slice(0, 7)}.` : '') +
      '</sub>',
  )
  return lineas.join('\n') + '\n'
}

const gh = (args, input) => execFileSync('gh', args, { input, encoding: 'utf8' })

/** El PR abierto de la rama de este push, o null si todavía no hay. */
function prDeLaRama() {
  const { GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: dueña, GITHUB_REF_NAME: rama } = process.env
  const prs = JSON.parse(gh(['api', `repos/${repo}/pulls?state=open&head=${dueña}:${rama}`]))
  return prs[0] ?? null
}

function archivosDelPr(numero) {
  const repo = process.env.GITHUB_REPOSITORY
  const archivos = JSON.parse(gh(['api', `repos/${repo}/pulls/${numero}/files?per_page=100`]))
  return archivos.filter((a) => a.status !== 'removed').map((a) => a.filename)
}

/** Crea el comentario o, si ya hay uno nuestro, lo edita. */
function publicar(numero, texto) {
  const repo = process.env.GITHUB_REPOSITORY
  const comentarios = JSON.parse(gh(['api', `repos/${repo}/issues/${numero}/comments?per_page=100`]))
  const previo = comentarios.find((c) => c.user?.login === 'github-actions[bot]' && c.body?.includes(MARCA))
  const cuerpo = JSON.stringify({ body: texto })
  if (previo) gh(['api', '-X', 'PATCH', `repos/${repo}/issues/comments/${previo.id}`, '--input', '-'], cuerpo)
  else gh(['api', '-X', 'POST', `repos/${repo}/issues/${numero}/comments`, '--input', '-'], cuerpo)
  return previo ? 'editado' : 'creado'
}

function principal([rutaRama, rutaMain]) {
  if (!rutaRama) {
    console.error('Uso: node scripts/comentar-cobertura.mjs coverage/coverage-summary.json [<resumen de main>]')
    process.exit(2)
  }
  const rama = leerResumen(rutaRama)
  let main = null
  if (rutaMain) {
    try {
      main = leerResumen(rutaMain)
    } catch {
      console.log(`No está el resumen de main (${rutaMain}): va sin comparación.`)
    }
  }

  if (!process.env.GITHUB_ACTIONS) {
    process.stdout.write(armarComentario({ rama, main }))
    return
  }

  let pr = null
  let cambiados = []
  try {
    pr = prDeLaRama()
    if (pr) cambiados = archivosDelPr(pr.number)
  } catch (e) {
    console.log(`::warning::No se pudo consultar el PR: ${e.message}`)
  }
  const texto = armarComentario({ rama, main, cambiados, sha: process.env.GITHUB_SHA })
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto)

  if (!pr) {
    console.log('Esta rama todavía no tiene un PR abierto: el comentario sale en el primer push después de abrirlo.')
    return
  }
  try {
    console.log(`Comentario ${publicar(pr.number, texto)} en el PR #${pr.number}.`)
  } catch (e) {
    console.log(`::warning::No se pudo comentar en el PR #${pr.number} (¿permisos de solo lectura?): ${e.message}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal(process.argv.slice(2))
