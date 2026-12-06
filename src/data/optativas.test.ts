import { describe, expect, it } from 'vitest'
import { OPTATIVAS, optativasDe } from './optativas'
import { buscarOptativas } from '../lib/optativas'
import { PLANES_BUNDLE } from './planes'

describe('optativas de UADE', () => {
  it('hay lista para cada carrera de la app que tiene optativas', () => {
    for (const p of PLANES_BUNDLE) {
      if (p.materias.some((m) => m.opt)) expect(optativasDe(p.id).length, p.id).toBeGreaterThan(0)
    }
    // y no hay listas de planes que no existen
    for (const id of Object.keys(OPTATIVAS)) expect(PLANES_BUNDLE.some((p) => p.id === id), id).toBe(true)
  })
  it('las cantidades son las del PDF (sin los nombres repetidos)', () => {
    expect(optativasDe('uade-ing-informatica')).toHaveLength(78)
    expect(optativasDe('uade-lic-gestion-ti')).toHaveLength(67)
    expect(optativasDe('uade-tec-desarrollo-software')).toHaveLength(24)
    expect(optativasDe('uade-lic-ia-ciencia-datos')).toHaveLength(8)
    expect(optativasDe('uade-lic-administracion')).toHaveLength(82)
    expect(optativasDe('uade-lic-marketing')).toHaveLength(38)
    expect(optativasDe('uade-lic-comercio-internacional')).toHaveLength(39)
  })
  it('cada una tiene código y nombre, sin repetir nombres dentro de un plan', () => {
    for (const [id, lista] of Object.entries(OPTATIVAS)) {
      const nombres = lista.map((o) => o.nom.toLowerCase())
      expect(new Set(nombres).size, id).toBe(nombres.length)
      for (const o of lista) {
        expect(o.cod, id).toMatch(/^V?\d+\.\d+\.\d{3}$/)
        expect(o.nom.trim(), id).toBe(o.nom)
        expect(o.nom, id).not.toBe(o.nom.toUpperCase()) // no quedó en mayúsculas
        expect(o.nom.length, id).toBeLessThanOrEqual(80) // entra en el nombre de la optativa
      }
    }
  })
  it('van en orden alfabético castellano (la Á va con la A)', () => {
    const nombres = optativasDe('uade-tec-desarrollo-software').map((o) => o.nom)
    expect(nombres[0]).toBe('Álgebra')
    expect(nombres.indexOf('Elementos de Álgebra y Geometría')).toBeLessThan(nombres.indexOf('Experiencia Internacional de Aprendizaje'))
  })
  it('se buscan sin importar tildes ni mayúsculas, por palabras o por código', () => {
    const lista = optativasDe('uade-tec-desarrollo-software')
    expect(buscarOptativas(lista, 'algebra').map((o) => o.nom)).toEqual(['Álgebra', 'Elementos de Álgebra y Geometría'])
    expect(buscarOptativas(lista, 'MARKETING').map((o) => o.nom)).toEqual(['Marketing'])
    expect(buscarOptativas(lista, 'gestion personas').map((o) => o.cod)).toEqual(['3.4.131'])
    expect(buscarOptativas(lista, '3.4.214').map((o) => o.nom)).toEqual(['Ingeniería de Software'])
    expect(buscarOptativas(lista, '   ')).toHaveLength(lista.length)
    expect(buscarOptativas(lista, 'cocina')).toEqual([])
  })
})
