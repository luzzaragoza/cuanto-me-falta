#!/usr/bin/env node
// Linter de skills: el "olor a código" de una skill, convertido en chequeos que pasan o
// fallan (idea del artículo de Uber Engineering sobre skills, dic-2026; ver
// docs/11-skills.md). Corre en CI sobre .claude/skills y sirve para cualquier carpeta
// de skills (también las de la cuenta de claude.ai):
//
//   node scripts/lint-skills.mjs                 # revisa .claude/skills
//   node scripts/lint-skills.mjs <carpeta>...    # una skill o una carpeta con skills
//
// ERRORES (hacen fallar):
//   · encabezado con name (kebab-case, igual que la carpeta) y description;
//   · la description dice CUÁNDO usarla (es lo único que el agente ve siempre);
//   · el cuerpo tiene menos de 500 líneas;
//   · hay pasos numerados;
//   · hay una sección "Si algo falla" con una TABLA de fallas y arreglos, y ningún
//     arreglo es solo "probá de nuevo";
//   · existe spec.md (objetivo, salidas, obligatorio, prohibido, dónde corre);
//   · existe evals/casos.md con casos fijos, reales y de la autora;
//   · todo archivo de references/, scripts/, assets/ o evals/ que se nombra, existe.
//     (también con la ruta completa .claude/skills/<skill>/scripts/…, la de los comandos);
// AVISOS (no hacen fallar):
//   · el cuerpo pesa más de ~5.000 tokens (≈ 20.000 caracteres);
//   · falta metadata.version (sin versión no se puede medir antes/después).
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, basename, resolve } from 'node:path'

const MAX_LINEAS = 500
const MAX_CHARS = 20000
const SPEC = ['objetivo', 'salidas', 'obligatorio', 'prohibido', 'dónde corre']
const EVALS = ['fijos', 'reales', 'de la autora']

/** Encabezado YAML mínimo: claves de primer nivel y un nivel de anidado (metadata). */
export function leerEncabezado(texto) {
  const m = texto.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return { datos: null, cuerpo: texto }
  const datos = {}
  let padre = null
  for (const linea of m[1].split(/\r?\n/)) {
    const hijo = linea.match(/^\s{2,}([\w-]+):\s*(.*)$/)
    if (hijo && padre) {
      datos[padre] = { ...(typeof datos[padre] === 'object' ? datos[padre] : {}), [hijo[1]]: valor(hijo[2]) }
      continue
    }
    const kv = linea.match(/^([\w-]+):\s*(.*)$/)
    if (!kv) continue
    padre = kv[2] === '' ? kv[1] : null
    datos[kv[1]] = kv[2] === '' ? {} : valor(kv[2])
  }
  return { datos, cuerpo: texto.slice(m[0].length) }
}

function valor(v) {
  v = v.trim()
  if (v.startsWith('"') && v.endsWith('"')) {
    try {
      return JSON.parse(v)
    } catch {
      return v.slice(1, -1)
    }
  }
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'")
  return v
}

/** Las secciones de un markdown: título (en minúscula) → texto hasta el próximo título de igual o mayor nivel. */
function secciones(md) {
  const out = []
  const lineas = md.split(/\r?\n/)
  lineas.forEach((l, i) => {
    const h = l.match(/^(#{1,6})\s+(.*)$/)
    if (!h) return
    const nivel = h[1].length
    let fin = lineas.length
    for (let j = i + 1; j < lineas.length; j++) {
      const k = lineas[j].match(/^(#{1,6})\s/)
      if (k && k[1].length <= nivel) {
        fin = j
        break
      }
    }
    out.push({ titulo: h[2].trim().toLowerCase(), nivel, texto: lineas.slice(i + 1, fin).join('\n') })
  })
  return out
}

const sinCodigo = (md) => md.replace(/```[\s\S]*?```/g, '')

export function revisarSkill(dir) {
  const errores = []
  const avisos = []
  const archivo = join(dir, 'SKILL.md')
  const texto = readFileSync(archivo, 'utf8')
  const { datos, cuerpo } = leerEncabezado(texto)
  const carpeta = basename(resolve(dir))

  // 1. Encabezado
  if (!datos) errores.push('Falta el encabezado (--- name / description ---).')
  else {
    if (!datos.name) errores.push('El encabezado no tiene name.')
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(datos.name)) errores.push(`name "${datos.name}" no es kebab-case.`)
    else if (datos.name !== carpeta) errores.push(`name "${datos.name}" no coincide con la carpeta "${carpeta}".`)
    const d = typeof datos.description === 'string' ? datos.description : ''
    if (!d) errores.push('El encabezado no tiene description.')
    else {
      if (d.length > 1024) errores.push(`description tiene ${d.length} caracteres (máximo 1024).`)
      if (!/(us[aá]l[ao]|use when|use this|cuando|siempre que)/i.test(d))
        errores.push('description no dice cuándo usarla ("Usala cuando…", "siempre que…").')
    }
    if (!datos.metadata?.version) avisos.push('Falta metadata.version: sin versión no se puede comparar antes y después.')
  }

  // 2. Tamaño del cuerpo
  const lineas = cuerpo.split(/\r?\n/).length
  if (lineas > MAX_LINEAS) errores.push(`El cuerpo tiene ${lineas} líneas (máximo ${MAX_LINEAS}): pasá detalle a references/.`)
  if (cuerpo.length > MAX_CHARS)
    avisos.push(
      `El cuerpo pesa ${cuerpo.length} caracteres (~${Math.round(cuerpo.length / 4)} tokens; la guía es ~5.000): ` +
        'lo que no se usa en todos los pedidos va a references/ y se lee cuando hace falta.',
    )

  // 3. Pasos numerados
  const plano = sinCodigo(cuerpo)
  if (!/^\s*1\.\s+\S/m.test(plano) || !/^\s*2\.\s+\S/m.test(plano))
    errores.push('No hay pasos numerados (1., 2., …): cada paso con un objetivo y cómo verificarlo.')

  // 4. Si algo falla: tabla de fallas y arreglos
  const falla = secciones(cuerpo).find((s) => /si algo falla|errores y arreglos/.test(s.titulo))
  if (!falla) errores.push('Falta la sección "## Si algo falla" (tabla: qué pasa → qué hacer).')
  else {
    const filas = falla.texto.split('\n').filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l))
    if (filas.length < 3) errores.push('"Si algo falla" necesita una tabla con al menos dos fallas y su arreglo.')
    for (const f of filas.slice(1)) {
      const celdas = f.split('|').map((c) => c.trim()).filter(Boolean)
      const arreglo = (celdas[celdas.length - 1] || '').toLowerCase().replace(/[.!¡]/g, '').trim()
      if (/^(prob[aá] de nuevo|intent[aá] de nuevo|reintentar|volver a intentar|try again|retry)$/.test(arreglo))
        errores.push(`El arreglo de "${celdas[0]}" es solo "${arreglo}": decí qué cambiar.`)
    }
  }

  // 5. spec.md
  const spec = join(dir, 'spec.md')
  if (!existsSync(spec)) errores.push('Falta spec.md (la intención de la skill, que sobrevive a cambios de modelo).')
  else {
    const t = secciones(readFileSync(spec, 'utf8')).map((s) => s.titulo)
    for (const s of SPEC) if (!t.some((x) => x.startsWith(s))) errores.push(`spec.md no tiene la sección "${s}".`)
  }

  // 6. evals/casos.md
  const ev = join(dir, 'evals', 'casos.md')
  if (!existsSync(ev)) errores.push('Falta evals/casos.md (casos fijos, reales y de la autora).')
  else {
    const ss = secciones(readFileSync(ev, 'utf8'))
    for (const nombre of EVALS) {
      const s = ss.find((x) => x.nivel === 2 && x.titulo.startsWith(nombre))
      if (!s) errores.push(`evals/casos.md no tiene la sección "## ${nombre[0].toUpperCase() + nombre.slice(1)}".`)
      else if (!/^###\s+\S/m.test(s.texto)) errores.push(`evals/casos.md: "${nombre}" no tiene ningún caso (### …).`)
    }
  }

  // 7. Archivos nombrados que no existen
  const nombrados = new Set()
  for (const m of cuerpo.matchAll(/(?<![\w/.-])((?:references|scripts|assets|evals)\/[\w.\-/]+)/g)) {
    const p = m[1].replace(/[.,;:)]+$/, '')
    if (/[<*]/.test(p) || p.endsWith('/')) continue
    nombrados.add(p)
  }
  for (const p of nombrados) if (!existsSync(join(dir, p))) errores.push(`Nombra ${p}, que no existe en la skill.`)
  // Rutas completas desde la raíz del repo (.claude/skills/<skill>/scripts/…): son las que
  // se escriben en los comandos, para que nadie las confunda con scripts/ de la app.
  // Se resuelven en la carpeta de skills de esta skill, así sirve también fuera del repo.
  const completas = new Set()
  for (const m of cuerpo.matchAll(/\.claude\/skills\/([\w-]+)\/((?:references|scripts|assets|evals)\/[\w.\-/]+)/g)) {
    const resto = m[2].replace(/[.,;:)]+$/, '')
    if (/[<*]/.test(resto) || resto.endsWith('/')) continue
    completas.add(`${m[1]}/${resto}`)
  }
  for (const p of completas)
    if (!existsSync(join(dir, '..', p))) errores.push(`Nombra .claude/skills/${p}, que no existe.`)

  return { nombre: datos?.name || carpeta, errores, avisos, lineas, chars: cuerpo.length }
}

/** Todas las carpetas con SKILL.md debajo de las rutas dadas (sin bajar a node_modules). */
export function buscarSkills(rutas) {
  const out = []
  const ver = (d, prof) => {
    if (!existsSync(d) || !statSync(d).isDirectory()) return
    if (existsSync(join(d, 'SKILL.md'))) return out.push(d)
    if (prof > 2) return
    for (const e of readdirSync(d)) if (!e.startsWith('.') && e !== 'node_modules') ver(join(d, e), prof + 1)
  }
  rutas.forEach((r) => ver(r, 0))
  return out
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('lint-skills.mjs')) {
  const rutas = process.argv.slice(2)
  const skills = buscarSkills(rutas.length ? rutas : ['.claude/skills'])
  if (!skills.length) {
    console.error('No encontré ninguna skill (carpetas con SKILL.md).')
    process.exit(1)
  }
  let mal = 0
  for (const dir of skills) {
    const r = revisarSkill(dir)
    const ok = r.errores.length === 0
    if (!ok) mal++
    console.log(`${ok ? '✔' : '✖'} ${r.nombre}  (${r.lineas} líneas, ~${Math.round(r.chars / 4)} tokens)`)
    r.errores.forEach((e) => console.log(`    ✖ ${e}`))
    r.avisos.forEach((a) => console.log(`    ⚠ ${a}`))
  }
  console.log(`\n${skills.length - mal}/${skills.length} skills pasan.`)
  process.exit(mal ? 1 : 0)
}
