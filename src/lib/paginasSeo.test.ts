import { describe, it, expect } from 'vitest'
import { PLANES_BUNDLE, UNIVERSIDADES_BUNDLE } from '../data/planes'
import { PlanDef, Universidad } from '../data/model'
import {
  esc,
  nombreLargo,
  paginaCarrera,
  paginaUniversidad,
  rutaCarrera,
  sitemap,
  slug,
} from './paginasSeo'

const uade = UNIVERSIDADES_BUNDLE[0]
const info = PLANES_BUNDLE.find((p) => p.id === 'uade-ing-informatica')!

describe('las páginas para Google', () => {
  it('la dirección es la de la búsqueda: sin tildes, con la palabra entera', () => {
    expect(slug('Ingeniería en Informática')).toBe('ingenieria-en-informatica')
    expect(nombreLargo('Lic. en Gestión de Tecnología')).toBe('Licenciatura en Gestión de Tecnología')
    expect(rutaCarrera(info)).toBe('/uade/ingenieria-en-informatica/')
  })

  it('cada carrera tiene su dirección, sin choques', () => {
    const rutas = PLANES_BUNDLE.map(rutaCarrera)
    expect(new Set(rutas).size).toBe(rutas.length)
  })

  it('la página de una carrera tiene cada materia obligatoria, con su código y sus correlativas', () => {
    const { html } = paginaCarrera(info, uade, PLANES_BUNDLE)
    for (const m of info.materias.filter((x) => !x.opt)) {
      expect(html).toContain(esc(m.nom))
      expect(html).toContain(m.cod)
    }
    // Programación II necesita Programación I (correlativa real del plan 1621)
    expect(html).toMatch(/Programación II<\/span>.*?Correlativas: [^<]*Programación I/s)
  })

  it('dice en el título lo que se busca, y que no es oficial', () => {
    const { html } = paginaCarrera(info, uade, PLANES_BUNDLE)
    expect(html).toContain('<title>Materias de Ingeniería en Informática en UADE')
    expect(html).toContain('Página no oficial')
    expect(html).toContain('<link rel="canonical" href="https://cuantomefalta.app/uade/ingenieria-en-informatica/"')
  })

  it('el botón abre la app con esa carrera elegida', () => {
    const { html } = paginaCarrera(info, uade, PLANES_BUNDLE)
    expect(html).toContain('href="/?carrera=uade-ing-informatica"')
  })

  it('con Umami se mide la visita y el clic en el botón, solo en el dominio de verdad', () => {
    const umami = { src: 'https://cloud.umami.is/script.js', sitio: 'id-del-sitio' }
    const carrera = paginaCarrera(info, uade, PLANES_BUNDLE, umami).html
    expect(carrera).toContain(
      '<script defer src="https://cloud.umami.is/script.js" data-website-id="id-del-sitio" data-domains="cuantomefalta.app"></script>',
    )
    // el clic en el botón es la conversión: Umami lo manda antes de navegar
    expect(carrera).toMatch(
      /<a class="cta" href="\/\?carrera=uade-ing-informatica" data-umami-event="pagina_cta" data-umami-event-pagina="carrera" data-umami-event-plan="uade-ing-informatica">/,
    )
    const uni = paginaUniversidad(uade, PLANES_BUNDLE, umami).html
    expect(uni).toContain('data-website-id="id-del-sitio"')
    expect(uni).toContain('data-umami-event="pagina_cta" data-umami-event-pagina="universidad"')
    // sin proveedor (dev, CI): ni un script de afuera
    expect(paginaCarrera(info, uade, PLANES_BUNDLE).html).not.toContain('data-website-id')
  })

  it('enlaza a las otras carreras de la misma universidad, no a sí misma', () => {
    const { html } = paginaCarrera(info, uade, PLANES_BUNDLE)
    const otras = PLANES_BUNDLE.filter((p) => p.id !== info.id)
    for (const p of otras) expect(html).toContain(`href="${rutaCarrera(p)}"`)
    expect(html).not.toContain(`<a href="${rutaCarrera(info)}"`)
  })

  it('un nombre con HTML no rompe la página (ni el JSON-LD)', () => {
    const raro = PlanDef.exigir({
      id: 'x',
      universidad: 'u',
      codigo: '1',
      anio: 2020,
      carrera: 'Carrera <script>alert(1)</script>',
      titulos: [],
      materias: [{ cod: 'A', nom: '"Materia" & <b>', anio: 1, cuatri: 1 }],
      correlativas: [],
    })
    const u = new Universidad('u', 'Uni </script>')
    const { html } = paginaCarrera(raro, u, [raro])
    expect(html).not.toContain('<script>alert')
    expect(html).not.toContain('Uni </script>')
    expect(html).toContain('&quot;Materia&quot; &amp; &lt;b&gt;')
    const pu = paginaUniversidad(u, [raro]).html
    expect(pu).not.toContain('<script>alert')
  })

  it('el sitemap lista la portada y cada página, con direcciones absolutas', () => {
    const xml = sitemap(['/uade/', '/uade/ingenieria-en-informatica/'], '2026-12-05')
    expect(xml).toContain('<loc>https://cuantomefalta.app/</loc>')
    expect(xml).toContain('<loc>https://cuantomefalta.app/uade/ingenieria-en-informatica/</loc>')
    expect(xml.match(/<url>/g)).toHaveLength(3)
  })
})
