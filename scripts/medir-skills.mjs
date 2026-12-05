#!/usr/bin/env node
// MEDIR: cuánto se usa cada skill del repo y cómo le va (etapa 3 del ciclo, ver
// docs/11-skills.md). Uber lo mide con hooks en cada agente; acá alcanza con lo que
// ya queda escrito:
//   · la línea "Skills: publicar@1, probar-pantallas@1" de cada PR (la pone `publicar`);
//   · docs/skills/papercuts.md (los tropiezos, por skill y estado).
// De los PRs salen los usos por versión, la última vez y cuánto tardó cada PR desde que
// se abrió hasta el merge (para comparar versiones de `publicar`).
//
//   node scripts/medir-skills.mjs            # tabla en markdown
//   node scripts/medir-skills.mjs --json     # lo mismo en JSON
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'

const REPO = process.env.REPO || 'luzzaragoza/cuanto-me-falta'

function prs() {
  const out = []
  for (let page = 1; page < 50; page++) {
    const r = JSON.parse(
      execFileSync('gh', ['api', `repos/${REPO}/pulls?state=closed&per_page=100&page=${page}`], { encoding: 'utf8', maxBuffer: 64 << 20 }),
    )
    out.push(...r.filter((p) => p.merged_at))
    if (r.length < 100) break
  }
  return out
}

export function skillsDelCuerpo(body) {
  const m = (body || '').match(/^Skills:\s*(.+)$/m)
  if (!m) return []
  return m[1]
    .split(',')
    .map((s) => s.trim().replace(/[`*]/g, ''))
    .filter(Boolean)
    .map((s) => {
      const [nombre, version = '?'] = s.split('@')
      return { nombre, version }
    })
}

export function papercuts(texto) {
  const out = []
  for (const m of texto.matchAll(/^### (PC-\d+) · ([^·]+?) · (.+)$/gm)) {
    const resto = texto.slice(m.index)
    const estado = resto.match(/^- Estado:\s*(\w+)/m)?.[1]?.toLowerCase() || '?'
    out.push({ id: m[1], skill: m[2].trim().split('@')[0], titulo: m[3].trim(), estado })
  }
  return out
}

const horas = (a, b) => (new Date(b) - new Date(a)) / 36e5

const lista = prs()
const usos = new Map()
for (const pr of lista) {
  for (const { nombre, version } of skillsDelCuerpo(pr.body)) {
    const k = `${nombre}@${version}`
    const u = usos.get(k) || { skill: nombre, version, usos: 0, ultima: null, horasHastaMerge: [] }
    u.usos++
    if (!u.ultima || pr.merged_at > u.ultima) u.ultima = pr.merged_at
    u.horasHastaMerge.push(horas(pr.created_at, pr.merged_at))
    usos.set(k, u)
  }
}
const pcs = existsSync('docs/skills/papercuts.md') ? papercuts(readFileSync('docs/skills/papercuts.md', 'utf8')) : []
const porSkill = {}
for (const p of pcs) {
  porSkill[p.skill] ??= { abiertos: 0, arreglados: 0, otros: 0 }
  porSkill[p.skill][p.estado === 'abierto' ? 'abiertos' : p.estado === 'arreglado' ? 'arreglados' : 'otros']++
}
const filas = [...usos.values()]
  .map((u) => ({
    ...u,
    medianaHoras: u.horasHastaMerge.sort((a, b) => a - b)[Math.floor(u.horasHastaMerge.length / 2)],
  }))
  .sort((a, b) => a.skill.localeCompare(b.skill) || a.version.localeCompare(b.version))

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ prsMergeados: lista.length, conSkills: lista.filter((p) => skillsDelCuerpo(p.body).length).length, usos: filas, papercuts: porSkill }, null, 2))
} else {
  const conSkills = lista.filter((p) => skillsDelCuerpo(p.body).length).length
  console.log(`# Medición de skills · ${new Date().toISOString().slice(0, 10)}\n`)
  console.log(`PRs mergeados: ${lista.length} · con línea "Skills:": ${conSkills}\n`)
  console.log('| Skill | Versión | Usos | Última vez | Mediana abrir→merge |')
  console.log('|---|---|---|---|---|')
  for (const f of filas)
    console.log(`| ${f.skill} | ${f.version} | ${f.usos} | ${f.ultima.slice(0, 10)} | ${f.medianaHoras.toFixed(1)} h |`)
  if (!filas.length) console.log('| (todavía ninguna) | | | | |')
  console.log('\n| Papercuts de | Abiertos | Arreglados | Otros |')
  console.log('|---|---|---|---|')
  for (const [s, c] of Object.entries(porSkill)) console.log(`| ${s} | ${c.abiertos} | ${c.arreglados} | ${c.otros} |`)
}
