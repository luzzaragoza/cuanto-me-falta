import { describe, expect, it } from 'vitest'
import {
  PackElegido,
  agruparPorAnio,
  anioSugerido,
  normalizarPack,
  periodoDeInscripcion,
  siguientePeriodo,
  textoAnio,
  textoPeriodo,
} from './packs'

describe('periodoDeInscripcion', () => {
  it('en diciembre se anota uno para el 1° cuatrimestre del año que viene', () => {
    expect(periodoDeInscripcion(new Date(2026, 11, 3))).toEqual({
      ciclo: 2027,
      periodo: 1,
    })
  })
  it('en febrero, todavía para el 1° cuatrimestre de ese año', () => {
    expect(periodoDeInscripcion(new Date(2027, 1, 20))).toEqual({
      ciclo: 2027,
      periodo: 1,
    })
  })
  it('de marzo a julio, para el 2°', () => {
    expect(periodoDeInscripcion(new Date(2027, 2, 1))).toEqual({
      ciclo: 2027,
      periodo: 2,
    })
    expect(periodoDeInscripcion(new Date(2027, 6, 31))).toEqual({
      ciclo: 2027,
      periodo: 2,
    })
  })
  it('el siguiente del 2° es el 1° del año que viene', () => {
    expect(siguientePeriodo({ ciclo: 2027, periodo: 1 })).toEqual({
      ciclo: 2027,
      periodo: 2,
    })
    expect(siguientePeriodo({ ciclo: 2027, periodo: 2 })).toEqual({
      ciclo: 2028,
      periodo: 1,
    })
  })
  it('se lee como el resto de la app', () => {
    expect(textoPeriodo({ ciclo: 2027, periodo: 1 })).toBe('2027 · 1° cuatrimestre')
    expect(textoPeriodo({ ciclo: 2027, periodo: 2 })).toBe('2027 · 2° cuatrimestre')
    expect(textoAnio(3)).toBe('3° año')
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
    periodo: 1,
    anio: 3,
    pack: '1478',
  }
  it('arma el pack de una fila de la base', () => {
    const p = PackElegido.desde(fila)
    expect(p?.pack).toBe('1478')
    expect(p?.periodo).toEqual({ ciclo: 2027, periodo: 1 })
  })
  it('descarta lo que no tiene forma', () => {
    expect(PackElegido.desde(null)).toBeNull()
    expect(PackElegido.desde({ ...fila, pack: 'B' })).toBeNull()
    expect(PackElegido.desde({ ...fila, periodo: 3 })).toBeNull()
    expect(PackElegido.desde({ ...fila, user_id: 7 })).toBeNull()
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
