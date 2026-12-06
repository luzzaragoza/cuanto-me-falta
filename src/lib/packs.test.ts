import { describe, expect, it } from 'vitest'
import {
  MAX_CARACTERES_CLASE,
  MAX_MATERIAS,
  PackElegido,
  cursanJuntos,
  mismaClase,
  normalizarClase,
  normalizarClases,
  agruparPorAnio,
  anioSugerido,
  cicloDeInscripcion,
  ciclosParaElegir,
  materiasDelPack,
  juntarCuatris,
  cuatriDePregunta,
  materiasEnComun,
  normalizarMaterias,
  normalizarPack,
  paraMarcarCursando,
  textoAnio,
} from './packs'

describe('cicloDeInscripcion', () => {
  it('desde agosto se piensa en el año que viene', () => {
    expect(cicloDeInscripcion(new Date(2026, 11, 3))).toBe(2027)
    expect(cicloDeInscripcion(new Date(2026, 7, 1))).toBe(2027)
  })
  it('hasta julio, en el que corre', () => {
    expect(cicloDeInscripcion(new Date(2027, 1, 20))).toBe(2027)
    expect(cicloDeInscripcion(new Date(2027, 6, 31))).toBe(2027)
  })
  it('se puede mirar el que corre y el que viene', () => {
    expect(ciclosParaElegir(new Date(2026, 11, 3))).toEqual([2026, 2027])
  })
  it('el año académico se lee como el resto de la app', () => {
    expect(textoAnio(3)).toBe('3° año')
  })
})

describe('cuatriDePregunta', () => {
  it('hasta junio del ciclo se pregunta por el 1°', () => {
    expect(cuatriDePregunta(new Date(2026, 11, 5), 2027)).toBe(1)
    expect(cuatriDePregunta(new Date(2027, 5, 30), 2027)).toBe(1)
  })
  it('desde el 1 de julio, por el 2°', () => {
    expect(cuatriDePregunta(new Date(2027, 6, 1), 2027)).toBe(2)
    expect(cuatriDePregunta(new Date(2027, 11, 20), 2027)).toBe(2)
  })
  it('un ciclo que ya pasó, por el 2°', () => {
    expect(cuatriDePregunta(new Date(2027, 1, 1), 2026)).toBe(2)
  })
})

describe('normalizarPack', () => {
  it('acepta el número como lo dictan', () => {
    expect(normalizarPack(' 1478 ')).toBe('1478')
    expect(normalizarPack('14 78')).toBe('1478')
    expect(normalizarPack('01478')).toBe('1478')
  })
  it('lo que no es un número de pack, no', () => {
    expect(normalizarPack('')).toBeNull()
    expect(normalizarPack('3T1621B')).toBeNull()
    expect(normalizarPack('123456789')).toBeNull()
  })
})

describe('anioSugerido', () => {
  it('el año que más se repite entre tus disponibles; empate, el menor', () => {
    expect(anioSugerido([3, 3, 2, 4])).toBe(3)
    expect(anioSugerido([4, 2, 2, 4])).toBe(2)
    expect(anioSugerido([])).toBe(1)
  })
})

describe('PackElegido.desde', () => {
  const fila = {
    user_id: 'u1',
    plan_id: 'uade-ing-informatica',
    ciclo: 2027,
    anio: 3,
    pack: '1478',
    materias: ['3.4.071', '3.1.051'],
  }
  it('arma el pack de una fila de la base, con sus materias', () => {
    const p = PackElegido.desde(fila)
    expect(p?.pack).toBe('1478')
    expect(p?.ciclo).toBe(2027)
    expect(p?.materias).toEqual(['3.4.071', '3.1.051'])
  })
  it('sin materias (o con basura) queda la lista vacía, no se descarta el pack', () => {
    expect(PackElegido.desde({ ...fila, materias: undefined })?.materias).toEqual([])
    expect(PackElegido.desde({ ...fila, materias: 'x' })?.materias).toEqual([])
  })
  it('descarta lo que no tiene forma', () => {
    expect(PackElegido.desde(null)).toBeNull()
    expect(PackElegido.desde({ ...fila, pack: 'B' })).toBeNull()
    expect(PackElegido.desde({ ...fila, ciclo: 'x' })).toBeNull()
    expect(PackElegido.desde({ ...fila, user_id: 7 })).toBeNull()
  })
})

describe('normalizarMaterias', () => {
  it('solo códigos, sin repetir, hasta el máximo', () => {
    expect(normalizarMaterias(['3.4.071', '3.4.071', '<b>', 7, '', '3.1.051'])).toEqual([
      '3.4.071',
      '3.1.051',
    ])
    const muchas = Array.from({ length: 40 }, (_, i) => `m${i}`)
    expect(normalizarMaterias(muchas)).toHaveLength(MAX_MATERIAS)
    expect(normalizarMaterias(null)).toEqual([])
  })
})

describe('las materias del pack', () => {
  const plan = [
    { cod: 'a1', anio: 3, cuatri: 1 },
    { cod: 'a2', anio: 3, cuatri: 2 },
    { cod: 'a3', anio: 3, cuatri: 1 },
    { cod: 'a4', anio: 3, cuatri: 1 },
    { cod: 'opt', anio: 3, cuatri: 2, opt: true },
    { cod: 'anual', anio: 3, cuatri: 0 },
    { cod: 'b1', anio: 2, cuatri: 1 },
  ]
  const estados: Record<string, string> = { a3: 'aprobada', a4: 'final', b1: 'pendiente' }
  const estado = (c: string) => estados[c] ?? 'pendiente'
  const materia = (c: string) => plan.find((m) => m.cod === c)

  it('arrancan siendo las de ese año y ese cuatrimestre que te faltan, sin optativas', () => {
    // la anual se elige con las del 1°
    expect(materiasDelPack(plan, 3, 1, estado)).toEqual(['a1', 'anual'])
    expect(materiasDelPack(plan, 3, 2, estado)).toEqual(['a2'])
  })
  it('se marcan cursando solo las de ese cuatrimestre que están pendientes', () => {
    // b1 es de otro año pero te anotaste a mano: también es del 1°
    expect(paraMarcarCursando(['a1', 'a2', 'a3', 'a4', 'anual', 'b1', 'x'], 1, materia, estado)).toEqual([
      'a1',
      'anual',
      'b1',
    ])
    expect(paraMarcarCursando(['a1', 'a2', 'a3', 'anual'], 2, materia, estado)).toEqual(['a2'])
  })
  it('guardar las de un cuatrimestre conserva las del otro', () => {
    // ya tenías a1 (1°) y a2 (2°); en julio cambiás las del 2°
    expect(juntarCuatris(['a1', 'a2'], 2, [], materia)).toEqual(['a1'])
    expect(juntarCuatris(['a1', 'a2'], 1, ['anual'], materia)).toEqual(['anual', 'a2'])
    // una que no está en el plan se trata como del 1°
    expect(juntarCuatris(['x', 'a2'], 2, ['a2'], materia)).toEqual(['x', 'a2'])
  })
  it('en común, en el orden de la primera lista', () => {
    expect(materiasEnComun(['a2', 'a1', 'b1'], ['b1', 'a1'])).toEqual(['a1', 'b1'])
  })
})

describe('agruparPorAnio', () => {
  it('por año, ordenados como números, sin repetidos ni basura', () => {
    expect(
      agruparPorAnio([
        { anio: 3, pack: '1478' },
        { anio: 3, pack: '1477' },
        { anio: 2, pack: '980' },
        { anio: 3, pack: '1478' },
        { anio: 'x', pack: '1' },
        { anio: 2, pack: 'B' },
      ]),
    ).toEqual([
      { anio: 2, packs: ['980'] },
      { anio: 3, packs: ['1477', '1478'] },
    ])
  })
})

describe('número de clase', () => {
  it('se limpia como el pack, pero sin sacar ceros: puede tener letras', () => {
    expect(normalizarClase(' 1234 ')).toBe('1234')
    expect(normalizarClase('0123')).toBe('0123')
    expect(normalizarClase('a-12')).toBe('A-12')
    expect(normalizarClase('12 34')).toBe('1234')
  })
  it('lo que no tiene forma de número de clase no entra', () => {
    expect(normalizarClase('')).toBeNull()
    expect(normalizarClase('   ')).toBeNull()
    expect(normalizarClase('<script>')).toBeNull()
    expect(normalizarClase('clase 1/2')).toBeNull()
    expect(normalizarClase('1'.repeat(MAX_CARACTERES_CLASE + 1))).toBeNull()
  })
  it('de la red: solo las materias de la lista, y con forma válida', () => {
    expect(normalizarClases({ a: '12', b: ' 7 ', c: '99', d: 'x y z!' }, ['a', 'b', 'd'])).toEqual({ a: '12', b: '7' })
    expect(normalizarClases(['12'], ['0'])).toEqual({})
    expect(normalizarClases(null, ['a'])).toEqual({})
    expect(normalizarClases({ a: 12 }, ['a'])).toEqual({})
  })
  it('una clave "__proto__" queda como dato, no toca el prototipo', () => {
    const r = normalizarClases(JSON.parse('{"__proto__": "1"}'), ['__proto__'])
    expect(Object.getPrototypeOf(r)).toBe(Object.prototype)
    expect(Object.keys(r)).toEqual(['__proto__'])
  })
  it('PackElegido lee las clases y suelta las de materias que no están', () => {
    const p = PackElegido.desde({
      user_id: 'u',
      plan_id: 'p',
      ciclo: 2027,
      anio: 1,
      pack: '1478',
      materias: ['m1', 'm2'],
      clases: { m1: '1234', m3: '5' },
    })
    expect(p?.clases).toEqual({ m1: '1234' })
    expect(p?.clase('m1')).toBe('1234')
    expect(p?.clase('m2')).toBeUndefined()
    expect(p?.clase('toString')).toBeUndefined()
  })
  it('sin la columna (antes de la 027), sin clases', () => {
    const p = PackElegido.desde({ user_id: 'u', plan_id: 'p', ciclo: 2027, anio: 1, pack: '1', materias: ['m1'] })
    expect(p?.clases).toEqual({})
  })
  it('misma clase: en las dos listas y con el mismo número', () => {
    const yo = new PackElegido('a', 'p', 2027, 1, '1', ['m1', 'm2', 'm3', 'm4'], { m1: '10', m2: '20', m4: '40' })
    const ella = new PackElegido('b', 'p', 2027, 1, '1', ['m4', 'm2', 'm1', 'm3'], { m1: '10', m2: '21', m3: '30' })
    expect(mismaClase(yo, ella)).toEqual(['m1'])
    expect(mismaClase(yo, new PackElegido('c', 'p', 2027, 1, '1', ['m1']))).toEqual([])
  })
  it('cursan juntos: otro pack con las mismas materias NO es juntos', () => {
    const yo = new PackElegido('a', 'p', 2027, 3, '1477', ['m1', 'm2'])
    const max = new PackElegido('b', 'p', 2027, 3, '1478', ['m1', 'm2'])
    expect(cursanJuntos(yo, max)).toEqual([])
    expect(cursanJuntos(yo, new PackElegido('c', 'p', 2027, 3, '1477', ['m2', 'm1']))).toEqual(['m1', 'm2'])
  })
  it('cursan juntos: la clase manda sobre el pack', () => {
    const yo = new PackElegido('a', 'p', 2027, 3, '1477', ['m1', 'm2', 'm3'], { m1: '10', m2: '20' })
    // otro pack pero la misma clase en m1: juntos ahí; en m3 sin clase y otro pack: no
    const ella = new PackElegido('b', 'p', 2027, 3, '1478', ['m1', 'm2', 'm3'], { m1: '10', m2: '21' })
    expect(cursanJuntos(yo, ella)).toEqual(['m1'])
    // mismo pack pero clases distintas en m2: ahí no; m3 sin clase, mismo pack: sí
    const leo = new PackElegido('c', 'p', 2027, 3, '1477', ['m1', 'm2', 'm3'], { m2: '21' })
    expect(cursanJuntos(yo, leo)).toEqual(['m1', 'm3'])
  })
  it('cursan juntos: solo del mismo plan y del mismo año lectivo', () => {
    const yo = new PackElegido('a', 'p', 2027, 3, '1477', ['m1'])
    expect(cursanJuntos(yo, new PackElegido('b', 'otro', 2027, 3, '1477', ['m1']))).toEqual([])
    expect(cursanJuntos(yo, new PackElegido('b', 'p', 2026, 3, '1477', ['m1']))).toEqual([])
  })
})
