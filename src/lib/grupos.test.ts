import { describe, it, expect } from 'vitest'
import { DB, type Estado } from '../types'
import { PlanDef } from '../data/model'
import {
  Miembro,
  enComun,
  formatoCodigo,
  haceCuanto,
  cursandoParaCompartir,
  listaParaCompartir,
  mismaLista,
  normalizarCodigo,
  textoUbicacion,
  ubicador,
  type MateriaCompartida,
} from './grupos'

// Un plan de juguete: [cod, ¿optativa?], y correlativas [cod, requiere].
function plan(
  id: string,
  mats: Array<[string, boolean?]>,
  correlativas: Array<[string, string]> = [],
  universidad = 'uade',
): PlanDef {
  return PlanDef.exigir({
    id,
    universidad,
    codigo: '0000',
    anio: 2025,
    carrera: `Carrera ${id}`,
    materias: mats.map(([cod, opt]) => ({ cod, nom: `Materia ${cod}`, anio: 1, cuatri: 1, opt })),
    correlativas: correlativas.map(([cod, requiere]) => ({ cod, requiere })),
    titulos: [],
  })
}
const db = (states: Record<string, Estado> = {}) => new DB(states, {})
const cods = (l: { disponibles: MateriaCompartida[] }) => l.disponibles.map((d) => d.c).sort()

describe('cursandoParaCompartir · lo que ven tus amigos que estás cursando', () => {
  const ing = plan('ing', [['A'], ['B'], ['C'], ['OPT', true]], [['B', 'A'], ['C', 'B']])
  it('solo lo que está en «cursando», sin optativas', () => {
    const l = cursandoParaCompartir([ing], { ing: db({ A: 'aprobada', B: 'cursando', OPT: 'cursando' }) }, 'ing')
    expect(l.map((d) => d.c)).toEqual(['B'])
  })
  it('nada cursando, lista vacía', () => {
    expect(cursandoParaCompartir([ing], { ing: db({ A: 'aprobada' }) }, 'ing')).toEqual([])
  })
})

describe('listaParaCompartir · qué ve el grupo de vos', () => {
  // A sin previas · B necesita A · C necesita B · OPT optativa
  const ing = plan('ing', [['A'], ['B'], ['C'], ['OPT', true]], [['B', 'A'], ['C', 'B']])

  it('comparte lo mismo que la app llama "disponible": pendiente y con las previas en curso', () => {
    const l = listaParaCompartir([ing], { ing: db({ A: 'cursando' }) }, 'ing')
    expect(cods(l)).toEqual(['B']) // A ya está cursando; C necesita B
  })

  it('deja afuera las optativas: "Optativa 2" de una no es la misma materia que la de otra', () => {
    const l = listaParaCompartir([ing], { ing: db() }, 'ing')
    expect(cods(l)).not.toContain('OPT')
  })

  it('no lleva notas ni estados: solo universidad, código y nombre', () => {
    const l = listaParaCompartir([ing], { ing: db({ A: 'aprobada' }) }, 'ing')
    expect(l.disponibles).toEqual([{ u: 'uade', c: 'B', n: 'Materia B' }])
    expect(l.carreras).toBe('Carrera ing')
  })

  it('la carrera activa cuenta aunque todavía no tenga nada guardado', () => {
    const l = listaParaCompartir([ing], {}, 'ing')
    expect(cods(l)).toEqual(['A'])
  })

  it('suma tus otras carreras SOLO si marcaste algo ahí (mirarla no la vuelve tuya)', () => {
    const gestion = plan('ges', [['A'], ['G']])
    const mirada = listaParaCompartir([ing, gestion], { ing: db(), ges: db() }, 'ing')
    expect(cods(mirada)).toEqual(['A'])
    const cursada = listaParaCompartir([ing, gestion], { ing: db(), ges: db({ G: 'cursando' }) }, 'ing')
    expect(cods(cursada)).toEqual(['A']) // G ya la cursa, A sigue disponible en las dos
    expect(cursada.carreras).toBe('Carrera ing + Carrera ges')
  })

  it('una materia compartida aprobada en otra carrera no aparece como disponible', () => {
    const gestion = plan('ges', [['A'], ['G']])
    const l = listaParaCompartir([ing, gestion], { ing: db(), ges: db({ A: 'aprobada' }) }, 'ing')
    // A aprobada (en Gestión) habilita B en Ing.; en Gestión queda G
    expect(cods(l)).toEqual(['B', 'G'])
  })

  it('una materia que está en dos de tus carreras va una sola vez', () => {
    const gestion = plan('ges', [['A'], ['G']])
    const l = listaParaCompartir([ing, gestion], { ing: db(), ges: db({ G: 'aprobada' }) }, 'ing')
    expect(l.disponibles.filter((d) => d.c === 'A')).toHaveLength(1)
  })
})

describe('mismaLista · para no subir dos veces lo mismo', () => {
  const a = { u: 'uade', c: 'A', n: 'A' }
  const b = { u: 'uade', c: 'B', n: 'B' }
  it('el orden no importa', () => {
    expect(mismaLista({ carreras: 'x', disponibles: [a, b] }, { carreras: 'x', disponibles: [b, a] })).toBe(true)
  })
  it('una materia de más, o otra carrera, sí', () => {
    expect(mismaLista({ carreras: 'x', disponibles: [a] }, { carreras: 'x', disponibles: [a, b] })).toBe(false)
    expect(mismaLista({ carreras: 'x', disponibles: [a] }, { carreras: 'y', disponibles: [a] })).toBe(false)
  })
})

describe('Miembro.desde · el dato de red se desconfía', () => {
  it('arma la integrante y descarta las materias sin forma', () => {
    const m = Miembro.desde({
      user_id: 'u1',
      nombre: 'Luz',
      carreras: 'Ing.',
      disponibles: [{ u: 'uade', c: 'A', n: 'A' }, { c: 'sin-universidad' }, 'basura', null],
      actualizado_at: '2026-12-01T10:00:00Z',
    })
    expect(m?.disponibles).toEqual([{ u: 'uade', c: 'A', n: 'A' }])
    expect(m?.nombre).toBe('Luz')
  })
  it('sin user_id o sin nombre no es una integrante', () => {
    expect(Miembro.desde({ nombre: 'Luz' })).toBeNull()
    expect(Miembro.desde(null)).toBeNull()
  })
})

describe('enComun · el cruce de listas', () => {
  const mat = (c: string, u = 'uade'): MateriaCompartida => ({ u, c, n: `Materia ${c}` })
  const yo = new Miembro('yo', 'Luz', '', [mat('A'), mat('B'), mat('C')], '')
  const ana = new Miembro('ana', 'Ana', '', [mat('A'), mat('B'), mat('D')], '')
  const bea = new Miembro('bea', 'Bea', '', [mat('A'), mat('D')], '')

  it('lo que pueden más personas va primero, y dice quiénes', () => {
    const f = enComun([yo, ana, bea], 'yo')
    expect(f.map((x) => [x.cod, x.quienes.map((q) => q.userId)])).toEqual([
      ['A', ['yo', 'ana', 'bea']],
      ['B', ['yo', 'ana']], // a igual cantidad, primero las que te incluyen
      ['D', ['ana', 'bea']],
    ])
  })

  it('una materia que puede una sola persona no es "en común"', () => {
    expect(enComun([yo, ana, bea], 'yo').map((x) => x.cod)).not.toContain('C')
  })

  it('marca si estás vos, y te pone primera en la lista de quiénes', () => {
    const f = enComun([ana, yo], 'yo')
    expect(f[0].conmigo).toBe(true)
    expect(f[0].quienes[0].userId).toBe('yo')
    expect(enComun([ana, bea], 'yo').every((x) => !x.conmigo)).toBe(true)
  })

  it('el mismo código en otra universidad es otra materia', () => {
    const otra = new Miembro('otra', 'Ota', '', [mat('A', 'otra-uni')], '')
    expect(enComun([yo, otra], 'yo')).toEqual([])
  })
})

describe('el código de invitación', () => {
  it('se lee como lo dicten: minúsculas, con guión, con espacios', () => {
    expect(normalizarCodigo('abcd-2345')).toBe('ABCD2345')
    expect(normalizarCodigo('  ABCD 2345 ')).toBe('ABCD2345')
  })
  it('también del link entero', () => {
    expect(normalizarCodigo('https://cuantomefalta.app/#grupo=ABCD2345')).toBe('ABCD2345')
  })
  it('rechaza lo que la base nunca genera (largo, 0/O/1/I/L)', () => {
    expect(normalizarCodigo('ABC2345')).toBeNull()
    expect(normalizarCodigo('ABCD0345')).toBeNull()
    expect(normalizarCodigo('ABCDI345')).toBeNull()
    expect(normalizarCodigo('')).toBeNull()
  })
  it('se muestra de a cuatro', () => {
    expect(formatoCodigo('ABCD2345')).toBe('ABCD-2345')
  })
})

describe('haceCuanto', () => {
  const ahora = Date.parse('2026-12-02T12:00:00Z')
  it('dice cuán fresca está la lista', () => {
    expect(haceCuanto('2026-12-02T11:59:50Z', ahora)).toBe('recién')
    expect(haceCuanto('2026-12-02T11:55:00Z', ahora)).toBe('hace 5 min')
    expect(haceCuanto('2026-12-02T09:00:00Z', ahora)).toBe('hace 3 h')
    expect(haceCuanto('2026-12-01T12:00:00Z', ahora)).toBe('hace 1 día')
    expect(haceCuanto('2026-11-29T12:00:00Z', ahora)).toBe('hace 3 días')
    expect(haceCuanto('cualquier cosa', ahora)).toBe('')
  })
})

describe('año y cuatrimestre de cada materia en común', () => {
  const conGrilla = (id: string, mats: Array<[string, number, number]>, universidad = 'uade') =>
    PlanDef.exigir({
      id,
      universidad,
      codigo: '0000',
      anio: 2025,
      carrera: id,
      materias: mats.map(([cod, anio, cuatri]) => ({ cod, nom: cod, anio, cuatri })),
      correlativas: [],
      titulos: [],
    })
  const ing = conGrilla('ing', [['ARQ', 1, 2], ['SO', 2, 1]])
  const ges = conGrilla('ges', [['ARQ', 1, 1], ['MKT', 1, 1]])

  it('si la materia cae distinto según la carrera, manda la ubicación en TU plan', () => {
    expect(ubicador([ges, ing], 'ing')('uade', 'ARQ')).toEqual({ anio: 1, cuatri: 2 })
    expect(ubicador([ges, ing], 'ges')('uade', 'ARQ')).toEqual({ anio: 1, cuatri: 1 })
  })

  it('si no está en tu plan, la toma de otro de la misma universidad; si no, no inventa', () => {
    const u = ubicador([ing, ges, conGrilla('otra', [['X', 3, 2]], 'otra-uni')], 'ing')
    expect(u('uade', 'MKT')).toEqual({ anio: 1, cuatri: 1 })
    expect(u('uade', 'X')).toBeUndefined()
    expect(u('otra-uni', 'X')).toEqual({ anio: 3, cuatri: 2 })
  })

  it('se muestra como en la app', () => {
    expect(textoUbicacion({ anio: 2, cuatri: 1 })).toBe('2° año · 1° cuatri')
  })

  it('a igual cantidad de personas, ordena como se lee el plan: año, después cuatrimestre', () => {
    const m = (c: string): MateriaCompartida => ({ u: 'uade', c, n: c })
    const yo = new Miembro('yo', 'Luz', '', [m('SO'), m('ARQ'), m('MKT')], '')
    const ana = new Miembro('ana', 'Ana', '', [m('SO'), m('ARQ'), m('MKT')], '')
    const f = enComun([yo, ana], 'yo', ubicador([ing, ges], 'ing'))
    expect(f.map((x) => x.cod)).toEqual(['MKT', 'ARQ', 'SO'])
    expect(f[1].ubicacion).toEqual({ anio: 1, cuatri: 2 })
  })
})
