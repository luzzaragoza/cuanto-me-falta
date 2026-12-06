import { describe, expect, it } from 'vitest'
import { nombreElegido, resolverEleccion } from './facultad'

const FS = [
  { id: 1, nombre: 'Ingeniería y Ciencias Exactas' },
  { id: 2, nombre: 'Ciencias Económicas' },
]

describe('elegir la facultad de un plan', () => {
  it('sin elegir, o una nueva en blanco, no vale', () => {
    expect(nombreElegido(null, FS)).toBeNull()
    expect(nombreElegido({ nueva: '   ' }, FS)).toBeNull()
  })
  it('una existente da su nombre; una nueva, lo escrito sin espacios de más', () => {
    expect(nombreElegido({ id: 2 }, FS)).toBe('Ciencias Económicas')
    expect(nombreElegido({ nueva: ' Derecho ' }, FS)).toBe('Derecho')
  })
  it('una "nueva" que ya existe (otras mayúsculas, sin tildes) es la que existe', () => {
    expect(resolverEleccion({ nueva: 'ciencias  economicas ' }, FS)).toEqual({ id: 2 })
  })
  it('una nueva de verdad sigue siendo nueva', () => {
    expect(resolverEleccion({ nueva: 'Derecho' }, FS)).toEqual({ nueva: 'Derecho' })
  })
})
