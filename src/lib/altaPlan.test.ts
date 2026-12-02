import { describe, it, expect } from 'vitest'
import { aniosDe, leerCorrelativas, leerMaterias, prepararMaterias } from './altaPlan'

const PLAN = `Universidad Argentina de la Empresa · Ingeniería en Informática · Plan 1621

PRIMER AÑO — 1° cuatrimestre
3.4.069 Fundamentos de Informática
3.1.050 Elementos de Álgebra y Geometría

1° año — 2° cuatrimestre
3.4.071 Programación I
Álgebra (3.1.051)

Página 2 de 4

2° año · 1° cuatrimestre
3.4.074 - Programación II
Optativa I

Segundo cuatrimestre
PPS06 Práctica Profesional Supervisada

Carga horaria total: 3.840 hs`

describe('leerMaterias · la lista copiada del PDF', () => {
  const l = leerMaterias(PLAN)

  it('los encabezados ordenan lo que viene abajo', () => {
    expect(l.items.map((m) => [m.cod, m.anio, m.cuatri])).toEqual([
      ['3.4.069', 1, 1],
      ['3.1.050', 1, 1],
      ['3.4.071', 1, 2],
      ['3.1.051', 1, 2],
      ['3.4.074', 2, 1],
      ['', 2, 1],
      ['PPS06', 2, 2],
    ])
    expect(l.sinEncabezados).toBe(false)
  })

  it('separa código y nombre, con el código adelante o entre paréntesis', () => {
    expect(l.items[3]).toMatchObject({ cod: '3.1.051', nom: 'Álgebra' })
    expect(l.items[4]).toMatchObject({ cod: '3.4.074', nom: 'Programación II' })
  })

  it('reconoce las optativas por el nombre', () => {
    expect(l.items.filter((m) => m.opt).map((m) => m.nom)).toEqual(['Optativa I'])
  })

  it('ignora el ruido de la facultad', () => {
    expect(l.ignoradas).toEqual([
      'Universidad Argentina de la Empresa · Ingeniería en Informática · Plan 1621',
      'Página 2 de 4',
      'Carga horaria total: 3.840 hs',
    ])
  })

  it('códigos numéricos sueltos (UTN) también', () => {
    expect(leerMaterias('1104 Análisis Matemático I').items[0]).toMatchObject({
      cod: '1104',
      nom: 'Análisis Matemático I',
    })
  })

  it('sin encabezados todo queda en 1° año · 1° cuatrimestre, y lo avisa', () => {
    const s = leerMaterias('3.4.069 Fundamentos\n3.4.071 Programación I')
    expect(s.sinEncabezados).toBe(true)
    expect(s.items.every((m) => m.anio === 1 && m.cuatri === 1)).toBe(true)
  })

  it('una materia con "año" en el nombre y código no es un encabezado', () => {
    const s = leerMaterias('2° año\n3.9.001 Seminario de Primer Año')
    expect(s.items).toEqual([{ cod: '3.9.001', nom: 'Seminario de Primer Año', anio: 2, cuatri: 1, opt: false }])
  })
})

describe('prepararMaterias · lo que la base acepta', () => {
  it('a las que no traen código les pone uno libre', () => {
    const r = prepararMaterias([
      { cod: 'M01', nom: 'A', anio: 1, cuatri: 1, opt: false },
      { cod: '', nom: 'Optativa I', anio: 1, cuatri: 2, opt: true },
    ])
    expect(r.materias.map((m) => m.cod)).toEqual(['M01', 'M02'])
    expect(r.sinCodigo).toBe(1)
  })

  it('un código repetido entra una sola vez', () => {
    const r = prepararMaterias([
      { cod: 'X', nom: 'A', anio: 1, cuatri: 1, opt: false },
      { cod: 'X', nom: 'B', anio: 1, cuatri: 2, opt: false },
    ])
    expect(r.materias.map((m) => m.nom)).toEqual(['A'])
    expect(r.repetidas).toEqual(['X'])
  })

  it('el orden es estable y único en todo el plan', () => {
    const r = prepararMaterias(leerMaterias(PLAN).items)
    expect(r.materias.map((m) => m.orden)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(aniosDe(r.materias)).toBe(2)
  })
})

describe('leerCorrelativas · una por línea', () => {
  const { materias } = prepararMaterias(leerMaterias(PLAN).items)

  it('por código o por nombre, sin importar mayúsculas ni acentos', () => {
    const r = leerCorrelativas('3.4.071: 3.4.069\nprogramacion ii: Programación I, algebra', materias)
    expect(r.pares).toEqual([
      { cod: '3.4.071', requiere: '3.4.069' },
      { cod: '3.4.074', requiere: '3.4.071' },
      { cod: '3.4.074', requiere: '3.1.051' },
    ])
    expect(r.sinCoincidencia).toEqual([])
  })

  it('entiende otras formas de escribirlo', () => {
    const r = leerCorrelativas('3.4.074 requiere 3.4.071 y 3.1.050\n3.4.071 ← 3.4.069', materias)
    expect(r.pares).toHaveLength(3)
  })

  it('separa lo que no coincide con ninguna materia', () => {
    const r = leerCorrelativas('3.4.071: Física I\nCálculo II: Cálculo I\nsin dos puntos', materias)
    expect(r.sinCoincidencia).toEqual(['Física I', 'Cálculo II', 'sin dos puntos'])
  })

  it('no carga las imposibles: previa en el mismo cuatrimestre o después, u optativa', () => {
    const r = leerCorrelativas('3.4.069: 3.4.071\n3.1.051: 3.4.071\nPPS06: Optativa I', materias)
    expect(r.pares).toEqual([])
    expect(r.imposibles).toHaveLength(3)
  })

  it('una correlativa repetida va una vez', () => {
    expect(leerCorrelativas('3.4.071: 3.4.069\n3.4.071: 3.4.069', materias).pares).toHaveLength(1)
  })
})
