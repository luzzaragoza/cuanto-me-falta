import type { PlanDef, Universidad } from '../data/model'

// Las páginas que encuentra Google.
//
// La app es una sola página que arma todo con JavaScript y muestra TU avance: para un
// buscador no hay nada que leer. Lo que la gente busca («uade materias», «correlativas
// ingeniería informática uade», «plan de estudios uade») sí lo tenemos: el plan de cada
// carrera, año por año, con sus correlativas. Así que en el build se escribe una página
// de HTML plano por carrera, más una por universidad y el `sitemap.xml`
// (`scripts/gen-paginas.mjs`). Sin JavaScript, rápidas, y con un botón que abre la app
// con esa carrera ya elegida (`?carrera=`, ver `state/planActivo.ts`).
//
// Lo que NO hacen: decir que son de la universidad. Cada página aclara que no es oficial
// y que el plan está cargado a mano. Se arma con los planes del BUNDLE (los del repo):
// un plan que solo existe en la base no tiene página hasta que entra al repo.
//
// Todo lo de acá es puro (texto entra, texto sale) para poder testearlo.

export const ORIGEN = 'https://cuantomefalta.app'

/** «Ingeniería en Informática» → «ingenieria-en-informatica». */
export function slug(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * El nombre como se busca: el plan dice «Lic. en …», la gente escribe «licenciatura».
 */
export function nombreLargo(carrera: string): string {
  return carrera.replace(/^Lic\.\s*/i, 'Licenciatura ').replace(/^Tec\.\s*/i, 'Tecnicatura ')
}

/** La dirección de la página de una carrera, con la barra final (GitHub Pages sirve `index.html`). */
export function rutaCarrera(plan: Pick<PlanDef, 'universidad' | 'carrera'>): string {
  return `/${slug(plan.universidad)}/${slug(nombreLargo(plan.carrera))}/`
}

export function rutaUniversidad(uni: Pick<Universidad, 'id'>): string {
  return `/${slug(uni.id)}/`
}

/** Escapa para meter texto en HTML (contenido y atributos). */
export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** JSON dentro de `<script>`: sin `</script>` posible. */
function jsonLd(o: unknown): string {
  return JSON.stringify(o).replace(/</g, '\\u003c')
}

const ESTILO = `
:root{--paper:#f5f3ee;--card:#fff;--ink:#232019;--soft:#6b655b;--line:#e4dfd4;--tinta:#2f2a22;--oro:#c39200;--oro-tx:#8a6800;--oro-bg:#fdf8ea;--oro-line:#e2cd8f;--resalta:#f1d27a;--display:Fraunces,Georgia,serif}
*{box-sizing:border-box;margin:0}
body{background:var(--paper);color:var(--ink);font:15px/1.6 Archivo,system-ui,sans-serif;padding:28px 16px 64px}
main{max-width:860px;margin:0 auto}
a{color:var(--tinta)}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:26px}
.marca{display:flex;align-items:center;gap:10px;font-family:var(--display);font-weight:900;font-size:18px;color:var(--ink);text-decoration:none}
.marca img{width:34px;height:34px}
.migas{font-size:13px;color:var(--soft)}
.migas a{color:var(--soft)}
header.cab{border-bottom:2px solid var(--ink);padding-bottom:16px;margin-bottom:22px}
.kicker{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--soft)}
h1{font-family:var(--display);font-weight:900;font-size:clamp(28px,6vw,42px);line-height:1.05;letter-spacing:-.02em;margin:6px 0 8px}
.bajada{color:var(--soft);max-width:640px}
.cta{display:inline-block;margin-top:16px;padding:11px 20px;border-radius:999px;background:var(--tinta);color:#fff;font-weight:700;text-decoration:none}
.cta:hover{background:#1d1a15}
.datos{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.datos span{padding:5px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:13px;font-weight:600}
.titulos{margin:0 0 26px;padding:16px 18px;border-radius:18px;background:var(--oro-bg);box-shadow:inset 0 0 0 1px var(--oro-line)}
.titulos h2{font-size:11px;font-family:inherit;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--oro-tx);margin-bottom:6px}
.titulos li{font-family:var(--display);font-weight:800;font-size:17px;list-style:none}
.titulos li small{font-family:Archivo,system-ui,sans-serif;font-weight:600;font-size:13px;color:var(--soft)}
.titulos ul{padding:0}
section.anio{margin-top:30px}
section.anio>h2{display:flex;align-items:baseline;gap:8px;border-bottom:1.5px solid var(--ink);padding-bottom:6px;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
section.anio>h2 b{font-family:var(--display);font-weight:900;font-size:32px;line-height:.9;letter-spacing:-.02em;color:var(--oro)}
h3{margin:16px 0 8px;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--soft)}
ul.mats{list-style:none;padding:0;display:grid;gap:8px}
ul.mats li{padding:10px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);box-shadow:inset 3px 0 0 var(--line)}
.m-cab{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.m-nom{font-weight:700}
.m-cod{font:12px 'Chivo Mono',ui-monospace,monospace;color:var(--soft);white-space:nowrap}
.m-req{font-size:13px;color:var(--soft);margin-top:2px}
.otras{margin-top:40px;padding-top:18px;border-top:1px solid var(--line)}
.otras h2{font-family:var(--display);font-weight:800;font-size:19px;margin-bottom:8px}
.otras ul{padding-left:20px}
.otras li{margin:4px 0}
.aviso{margin-top:36px;font-size:12.5px;color:var(--soft)}
@media (max-width:560px){.migas{display:none}}
`

/**
 * El script de Umami para estas páginas: la dirección del script y el id del sitio (los
 * mismos de la app, salen de `.env.production` en `gen-paginas.mjs`). Sin él no se miden.
 */
export interface MedicionSeo {
  src: string
  sitio: string
}

/**
 * Hasta el 7-dic estas páginas no cargaban Umami, y el `?carrera=` de su botón se borra
 * antes de la pageview de la app: lo que llegaba desde Google era invisible de punta a
 * punta. Ahora se ve la visita a cada página y el clic en su botón (`pagina_cta`, por el
 * atributo `data-umami-event` del enlace). `data-domains`: solo cuenta en el dominio de
 * verdad, nunca en una vista previa local. `umami.disabled` (`?no-medir`) también vale acá.
 */
function scriptMedicion(m: MedicionSeo): string {
  return `<script defer src="${esc(m.src)}" data-website-id="${esc(m.sitio)}" data-domains="${new URL(ORIGEN).hostname}"></script>`
}

function documento(o: {
  titulo: string
  descripcion: string
  ruta: string
  cuerpo: string
  ld: unknown
  medicion?: MedicionSeo
}): string {
  const url = ORIGEN + o.ruta
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(o.titulo)}</title>
<meta name="description" content="${esc(o.descripcion)}" />
<link rel="canonical" href="${esc(url)}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:title" content="${esc(o.titulo)}" />
<meta property="og:description" content="${esc(o.descripcion)}" />
<meta property="og:image" content="${ORIGEN}/og.png" />
<meta property="og:locale" content="es_AR" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="theme-color" content="#f5f3ee" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..112,400..800&family=Fraunces:opsz,wght@9..144,600..900&family=Chivo+Mono:wght@400&display=swap" rel="stylesheet" />
<style>${ESTILO}</style>
<script type="application/ld+json">${jsonLd(o.ld)}</script>
${o.medicion ? `${scriptMedicion(o.medicion)}\n` : ''}</head>
<body>
<main>
${o.cuerpo}
</main>
</body>
</html>
`
}

function migas(items: { nombre: string; ruta: string }[]): unknown {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.nombre,
      item: ORIGEN + it.ruta,
    })),
  }
}

const MARCA = `<a class="marca" href="/"><img src="/favicon.svg" alt="" width="34" height="34" />¿Cuánto me falta?</a>`

function aviso(uni: string): string {
  return `<p class="aviso">Página no oficial: ¿Cuánto me falta? no está afiliada a ${esc(uni)}. El plan está cargado a mano a partir del plan de estudios publicado y puede tener errores; ante cualquier duda, lo que vale es lo que diga la universidad.</p>`
}

/** «1°», «2°»… */
const ord = (n: number) => `${n}°`

/** La página de una carrera: el plan entero, año por año, con las correlativas. */
export function paginaCarrera(
  plan: PlanDef,
  uni: Universidad,
  otras: readonly PlanDef[],
  medicion?: MedicionSeo,
): { ruta: string; html: string } {
  const ruta = rutaCarrera(plan)
  const carrera = nombreLargo(plan.carrera)
  const nombres = new Map(plan.materias.map((m) => [m.cod, m.nom]))
  const requiere = new Map<string, string[]>()
  const habilita = new Map<string, string[]>()
  for (const c of plan.correlativas) {
    requiere.set(c.cod, [...(requiere.get(c.cod) ?? []), c.requiere])
    habilita.set(c.requiere, [...(habilita.get(c.requiere) ?? []), c.cod])
  }
  const lista = (cods: string[] | undefined) =>
    (cods ?? []).map((c) => esc(nombres.get(c) ?? c)).join(', ')

  const anios = [...new Set(plan.materias.map((m) => m.anio))].sort((a, b) => a - b)
  const obligatorias = plan.materias.filter((m) => !m.opt).length
  const optativas = plan.materias.length - obligatorias

  const bloques = anios
    .map((anio) => {
      const delAnio = plan.materias.filter((m) => m.anio === anio)
      const cuatris = [...new Set(delAnio.map((m) => m.cuatri))].sort((a, b) => a - b)
      const porCuatri = cuatris
        .map((q) => {
          const items = delAnio
            .filter((m) => m.cuatri === q)
            .map((m) => {
              const req = requiere.get(m.cod)
              const hab = habilita.get(m.cod)
              const lineas: string[] = []
              if (m.opt) lineas.push('Optativa: la elegís vos entre las que ofrece la carrera.')
              else if (m.especial) lineas.push('Se habilita por un requisito especial (años o porcentaje de la carrera aprobados).')
              else if (req?.length) lineas.push(`Correlativas: ${lista(req)}.`)
              else lineas.push('Sin correlativas.')
              if (hab?.length) lineas.push(`Habilita: ${lista(hab)}.`)
              return `<li><div class="m-cab"><span class="m-nom">${esc(m.nom)}</span>${m.opt ? '' : `<span class="m-cod">${esc(m.cod)}</span>`}</div>${lineas.map((l) => `<div class="m-req">${l}</div>`).join('')}</li>`
            })
            .join('\n')
          return `<h3>${ord(q)} cuatrimestre</h3>\n<ul class="mats">\n${items}\n</ul>`
        })
        .join('\n')
      return `<section class="anio"><h2><b>${ord(anio)}</b> año</h2>\n${porCuatri}\n</section>`
    })
    .join('\n')

  const titulos = plan.titulos.length
    ? `<div class="titulos"><h2>Títulos</h2><ul>${plan.titulos
        .map((t) => `<li>${esc(t.nombre)} <small>· al completar ${ord(t.hastaAnio)} año${t.hastaCuatri ? ` (${ord(t.hastaCuatri)} cuatrimestre)` : ''}</small></li>`)
        .join('')}</ul></div>`
    : ''

  const hermanas = otras.filter((p) => p.id !== plan.id && p.universidad === plan.universidad)
  const otrasHtml = hermanas.length
    ? `<nav class="otras"><h2>Otras carreras de ${esc(uni.nombre)}</h2><ul>${hermanas
        .map((p) => `<li><a href="${rutaCarrera(p)}">Materias de ${esc(nombreLargo(p.carrera))}</a></li>`)
        .join('')}</ul></nav>`
    : ''

  const titulo = `Materias de ${carrera} en ${uni.nombre} · Plan ${plan.codigo} y correlativas`
  const descripcion = `Plan de estudios de ${carrera} de ${uni.nombre} (plan ${plan.codigo}): las ${obligatorias} materias año por año y cuatrimestre por cuatrimestre, con sus correlativas${plan.titulos.length > 1 ? ' y los títulos intermedios' : ''}. Marcá las que aprobaste y calculá cuánto te falta para recibirte.`

  const cuerpo = `<div class="top">${MARCA}<nav class="migas"><a href="${rutaUniversidad(uni)}">${esc(uni.nombre)}</a> › ${esc(carrera)}</nav></div>
<header class="cab">
<div class="kicker">${esc(uni.nombre)} · plan de estudios</div>
<h1>Materias de ${esc(carrera)}</h1>
<p class="bajada">Todas las materias del plan ${esc(plan.codigo)} (${plan.anio}) de ${esc(carrera)} en ${esc(uni.nombre)}, ordenadas por año y cuatrimestre, con las correlativas de cada una: qué necesitás aprobar antes y qué te habilita.</p>
<div class="datos"><span>${obligatorias} materias</span>${optativas ? `<span>${optativas} optativa${optativas > 1 ? 's' : ''}</span>` : ''}<span>${anios.length} años</span><span>Plan ${esc(plan.codigo)}</span></div>
<a class="cta" href="/?carrera=${encodeURIComponent(plan.id)}" data-umami-event="pagina_cta" data-umami-event-pagina="carrera" data-umami-event-plan="${esc(plan.id)}">Marcá tus materias y mirá cuánto te falta →</a>
</header>
${titulos}
${bloques}
${otrasHtml}
${aviso(uni.nombre)}`

  return {
    ruta,
    html: documento({
      titulo,
      descripcion,
      ruta,
      cuerpo,
      ld: migas([
        { nombre: uni.nombre, ruta: rutaUniversidad(uni) },
        { nombre: carrera, ruta },
      ]),
      medicion,
    }),
  }
}

/** La página de una universidad: sus carreras. */
export function paginaUniversidad(
  uni: Universidad,
  planes: readonly PlanDef[],
  medicion?: MedicionSeo,
): { ruta: string; html: string } {
  const ruta = rutaUniversidad(uni)
  const suyas = planes.filter((p) => p.universidad === uni.id)
  const titulo = `Carreras de ${uni.nombre}: materias, correlativas y planes de estudio`
  const descripcion = `Los planes de estudio de ${suyas.map((p) => nombreLargo(p.carrera)).join(', ')} en ${uni.nombre}: materias por año y correlativas. Seguí tu avance y calculá cuánto te falta para recibirte.`
  const cuerpo = `<div class="top">${MARCA}</div>
<header class="cab">
<div class="kicker">${esc(uni.nombre)}</div>
<h1>Materias y correlativas de ${esc(uni.nombre)}</h1>
<p class="bajada">Elegí tu carrera para ver el plan de estudios completo, año por año, con las correlativas de cada materia.</p>
</header>
<ul class="mats">
${suyas
  .map(
    (p) =>
      `<li><div class="m-cab"><a class="m-nom" href="${rutaCarrera(p)}">${esc(nombreLargo(p.carrera))}</a><span class="m-cod">Plan ${esc(p.codigo)}</span></div><div class="m-req">${p.materias.filter((m) => !m.opt).length} materias · ${esc(p.titulos.map((t) => t.nombre).join(' · '))}</div></li>`,
  )
  .join('\n')}
</ul>
<a class="cta" href="/" data-umami-event="pagina_cta" data-umami-event-pagina="universidad">Abrir ¿Cuánto me falta? →</a>
${aviso(uni.nombre)}`
  return {
    ruta,
    html: documento({
      titulo,
      descripcion,
      ruta,
      cuerpo,
      ld: migas([{ nombre: uni.nombre, ruta }]),
      medicion,
    }),
  }
}

/** El `sitemap.xml`: la portada y cada página de arriba. */
export function sitemap(rutas: readonly string[], fecha: string): string {
  const urls = ['/', ...rutas]
    .map((r) => `  <url><loc>${esc(ORIGEN + r)}</loc><lastmod>${fecha}</lastmod></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
}
