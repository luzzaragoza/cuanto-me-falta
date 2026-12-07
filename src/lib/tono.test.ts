import { describe, expect, it } from 'vitest'
import { TONOS, tono } from './tono'

describe('tono', () => {
  it('es siempre el mismo para la misma clave', () => {
    expect(tono('Ana Pérez')).toBe(tono('Ana Pérez'))
  })
  it('reparte las claves entre todos los tonos', () => {
    const vistos = new Set(['Ana', 'Dani', 'Bea', 'Max', 'Sofi', 'Fer', 'Lu', 'Tomi', 'Juli', 'Cami'].map(tono))
    expect(vistos.size).toBeGreaterThanOrEqual(4)
    for (const t of vistos) expect(t).toMatch(new RegExp(`^tono-[0-${TONOS - 1}]$`))
  })
})
