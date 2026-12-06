import { describe, expect, it } from 'vitest'
import { OTRAS, porFacultad } from './facultades'
import { PLANES_BUNDLE } from './planes'
import { PlanDef } from './model'

describe('facultades', () => {
  it('cada carrera del bundle tiene su facultad (ninguna cae en "Otras")', () => {
    for (const p of PLANES_BUNDLE) expect(p.facultad, p.id).toBeTruthy()
  })
  it('agrupa en el orden del registro, sin cambiar el orden dentro de cada facultad', () => {
    const g = porFacultad(PLANES_BUNDLE)
    expect(g.map((x) => x.facultad)).toEqual(['Ingeniería y Ciencias Exactas', 'Ciencias Económicas'])
    expect(g.flatMap((x) => x.planes.map((p) => p.id))).toEqual(PLANES_BUNDLE.map((p) => p.id))
  })
  it('un plan sin facultad va a "Otras carreras", al final', () => {
    const g = porFacultad([
      { id: 'a', universidad: 'uade' },
      { id: 'b', universidad: 'uade', facultad: 'Ciencias Económicas' },
      { id: 'c', universidad: 'uade', facultad: null },
    ])
    expect(g.map((x) => x.facultad)).toEqual(['Ciencias Económicas', OTRAS])
    expect(g[1].planes.map((p) => p.id)).toEqual(['a', 'c'])
  })
  it('la misma facultad en dos universidades son dos grupos', () => {
    const g = porFacultad([
      { universidad: 'uade', facultad: 'Ciencias Económicas' },
      { universidad: 'otra', facultad: 'Ciencias Económicas' },
    ])
    expect(g).toHaveLength(2)
  })
})

describe('facultad en el JSON del plan', () => {
  const base = { id: 'x', universidad: 'u', codigo: '1', anio: 2024, carrera: 'X', materias: [], correlativas: [], titulos: [] }
  it('viaja ida y vuelta', () => {
    expect(PlanDef.exigir({ ...base, facultad: 'Derecho' }).aJSON().facultad).toBe('Derecho')
  })
  it('null (vista sin facultad) o ausente (caché viejo) no rompen el plan ni aparecen en el JSON', () => {
    expect('facultad' in PlanDef.exigir({ ...base, facultad: null }).aJSON()).toBe(false)
    expect('facultad' in PlanDef.exigir(base).aJSON()).toBe(false)
  })
})
