import { describe, it, expect } from 'vitest'
import { Amigo, compararConAmigo, companerosPorMateria, fotoValida, iniciales, linkDeAmistad, mensajeDeAmistad } from './amigos'
import { normalizarCodigo, type MateriaCompartida } from './grupos'

const mat = (c: string, u = 'uade'): MateriaCompartida => ({ u, c, n: `Materia ${c}` })

describe('Amigo.desde · el dato de red se desconfía', () => {
  it('arma el amigo y descarta las materias sin forma', () => {
    const a = Amigo.desde({
      user_id: 'u1',
      estado: 'amigo',
      nombre: 'Ana',
      email: 'ana@mail.com',
      carreras: 'Ing.',
      disponibles: [mat('A'), { c: 'sin-universidad' }, 'basura'],
      actualizado_at: '2026-12-03T10:00:00Z',
    })
    expect(a?.disponibles).toEqual([mat('A')])
    expect(a?.email).toBe('ana@mail.com')
  })
  it('lo que está cursando entra igual que la lista, y solo de un amigo aceptado', () => {
    const amiga = Amigo.desde({ user_id: 'u1', estado: 'amigo', nombre: 'Ana', cursando: [mat('A'), 'basura'] })
    expect(amiga?.cursando).toEqual([mat('A')])
    const sinColumna = Amigo.desde({ user_id: 'u1', estado: 'amigo', nombre: 'Ana' })
    expect(sinColumna?.cursando).toEqual([])
    const recibida = Amigo.desde({ user_id: 'u1', estado: 'recibida', nombre: 'Ana', cursando: [mat('A')] })
    expect(recibida?.cursando).toEqual([])
  })
  it('una solicitud enviada llega sin mail ni lista', () => {
    const a = Amigo.desde({ user_id: 'u1', estado: 'enviada', nombre: 'Ana', email: null, disponibles: [] })
    expect(a?.email).toBeNull()
    expect(a?.disponibles).toEqual([])
  })
  it('sin estado conocido, sin user_id o sin nombre no es un amigo', () => {
    expect(Amigo.desde({ user_id: 'u1', estado: 'bloqueado', nombre: 'Ana' })).toBeNull()
    expect(Amigo.desde({ estado: 'amigo', nombre: 'Ana' })).toBeNull()
    expect(Amigo.desde(null)).toBeNull()
  })
})

describe('companerosPorMateria · quién puede cursar cada materia con vos', () => {
  const ana = { userId: 'ana', nombre: 'Ana', disponibles: [mat('A'), mat('B')] }
  const bea = { userId: 'bea', nombre: 'Bea', disponibles: [mat('A')] }
  const yo = { userId: 'yo', nombre: 'Luz', disponibles: [mat('A'), mat('B')] }

  it('junta a amigos y grupos por materia, sin vos', () => {
    const m = companerosPorMateria([bea, ana, yo], 'yo')
    expect(m.get('uade:A')?.map((c) => c.nombre)).toEqual(['Ana', 'Bea'])
    expect(m.get('uade:B')?.map((c) => c.nombre)).toEqual(['Ana'])
  })

  it('alguien que es amiga y está en dos grupos cuenta una sola vez, con el primer nombre', () => {
    const anaEnGrupo = { userId: 'ana', nombre: 'Anita', foto: 'https://f/ana', disponibles: [mat('A')] }
    const m = companerosPorMateria([ana, anaEnGrupo, anaEnGrupo], 'yo')
    // el nombre, el de amiga; la foto, la del grupo (como amiga no tenía)
    expect(m.get('uade:A')).toEqual([{ userId: 'ana', nombre: 'Ana', foto: 'https://f/ana', cursa: false }])
  })

  it('quien ya la está cursando va marcado y primero; quien la tiene disponible, después', () => {
    const cami = { userId: 'cami', nombre: 'Cami', disponibles: [mat('B')], cursando: [mat('A')] }
    const m = companerosPorMateria([bea, ana, cami], 'yo')
    expect(m.get('uade:A')?.map((c) => [c.nombre, c.cursa])).toEqual([
      ['Cami', true],
      ['Ana', false],
      ['Bea', false],
    ])
    expect(m.get('uade:B')?.map((c) => [c.nombre, c.cursa])).toEqual([
      ['Ana', false],
      ['Cami', false],
    ])
  })

  it('si una materia viniera en las dos listas de la misma persona, cuenta una vez, como cursando', () => {
    const rara = { userId: 'r', nombre: 'R', disponibles: [mat('A')], cursando: [mat('A')] }
    expect(companerosPorMateria([rara], 'yo').get('uade:A')).toEqual([{ userId: 'r', nombre: 'R', foto: null, cursa: true }])
  })

  it('el mismo código en otra universidad es otra materia', () => {
    const otra = { userId: 'ota', nombre: 'Ota', disponibles: [mat('A', 'otra-uni')] }
    expect(companerosPorMateria([otra], 'yo').get('uade:A')).toBeUndefined()
  })
})

describe('iniciales', () => {
  it('primera y última palabra; una sola si hay una', () => {
    expect(iniciales('Ana María Pérez')).toBe('AP')
    expect(iniciales('  bea ')).toBe('B')
    expect(iniciales('')).toBe('?')
    expect(iniciales('Ñandú')).toBe('Ñ')
  })
})

describe('compararConAmigo · lo que pueden cursar juntos y lo que puede él', () => {
  const ubicar = (_u: string, c: string) => ({ A: { anio: 2, cuatri: 1 }, B: { anio: 1, cuatri: 2 } })[c]
  it('parte en comunes y solo suyas, ordenadas como el plan', () => {
    const r = compararConAmigo([mat('A'), mat('Z')], [mat('A'), mat('B'), mat('C')], ubicar)
    expect(r.comunes.map((f) => f.cod)).toEqual(['A'])
    expect(r.soloSuyas.map((f) => f.cod)).toEqual(['B', 'C']) // C sin ubicación va al final
  })
})

describe('el link y el código de amigo', () => {
  it('el link no arrastra el hash de donde estabas', () => {
    expect(linkDeAmistad('ABCD2345', 'https://cuantomefalta.app/#admin')).toBe(
      'https://cuantomefalta.app/#amigo=ABCD2345',
    )
  })
  it('el código se lee también del link de amigo', () => {
    expect(normalizarCodigo('https://cuantomefalta.app/#amigo=abcd-2345')).toBe('ABCD2345')
  })
})

describe('fotoValida · solo una foto de verdad entra a un <img>', () => {
  it('acepta la de Google (https)', () => {
    expect(fotoValida('https://lh3.googleusercontent.com/a/abc=s96-c')).toBe(
      'https://lh3.googleusercontent.com/a/abc=s96-c',
    )
  })
  it('descarta todo lo demás', () => {
    for (const x of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', 'http://x.com/a.png', '', null, 3, 'https://x.com/a b']) {
      expect(fotoValida(x)).toBeNull()
    }
  })
  it('Amigo.desde trae la foto, y una mala queda en nada', () => {
    const base = { user_id: 'u1', estado: 'amigo', nombre: 'Ana' }
    expect(Amigo.desde({ ...base, foto: 'https://lh3.googleusercontent.com/a/x' })?.foto).toBe(
      'https://lh3.googleusercontent.com/a/x',
    )
    expect(Amigo.desde({ ...base, foto: 'javascript:alert(1)' })?.foto).toBeNull()
  })
  it('los compañeros de cada materia llevan su foto', () => {
    const m = companerosPorMateria([{ userId: 'a', nombre: 'Ana', foto: 'https://f/a', disponibles: [mat('A')] }], 'yo')
    expect(m.get('uade:A')).toEqual([{ userId: 'a', nombre: 'Ana', foto: 'https://f/a', cursa: false }])
  })
})

describe('mensajeDeAmistad', () => {
  it('dice que es una invitación a ser amigos en la app y lleva el link adentro', () => {
    const link = 'https://cuantomefalta.app/#amigo=ABCD2345'
    const m = mensajeDeAmistad(link)
    expect(m).toContain('amigo')
    expect(m).toContain('¿Cuánto me falta?')
    expect(m.endsWith(link)).toBe(true)
    // si lo pegan entero en "Tengo un código", igual se entiende
    expect(normalizarCodigo(m)).toBe('ABCD2345')
  })
})
