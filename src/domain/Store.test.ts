import { describe, it, expect, beforeEach } from 'vitest'
import { Store } from './Store'
import { Espejo, Perfil } from '../types'

// localStorage de mentira, en memoria: deja probar la persistencia sin navegador.
// El Store lee `localStorage` del scope global, así que lo inyectamos ahí.
function fakeLocalStorage(): Storage {
  const store = new Map<string, string>()
  return {
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    setItem: (k, v) => void store.set(k, String(v)),
    removeItem: (k) => void store.delete(k),
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() {
      return store.size
    },
  } as Storage
}

beforeEach(() => {
  globalThis.localStorage = fakeLocalStorage()
})

describe('Store · estados y notas', () => {
  it('arranca con todo en pendiente', () => {
    const s = new Store('k')
    expect(s.estado('X')).toBe('pendiente')
    expect(s.nota('X')).toBeUndefined()
  })

  it('setEstado guarda y lee el estado', () => {
    const s = new Store('k')
    s.setEstado('X', 'cursando')
    expect(s.estado('X')).toBe('cursando')
  })

  it('setEstados marca varias de una sola vez', () => {
    const s = new Store('k')
    s.setEstados({ A: 'aprobada', B: 'aprobada' })
    expect(s.estado('A')).toBe('aprobada')
    expect(s.estado('B')).toBe('aprobada')
  })

  it('setEstados devuelve el inverso exacto: deshacer restituye el estado previo', () => {
    const s = new Store('k')
    s.setEstado('A', 'cursando') // A ya venía marcada
    const inverso = s.setEstados({ A: 'aprobada', B: 'aprobada' })
    expect(s.estado('A')).toBe('aprobada')

    s.setEstados(inverso) // deshacer
    expect(s.estado('A')).toBe('cursando') // vuelve a lo que era
    expect(s.estado('B')).toBe('pendiente') // B no estaba: queda SIN marca
    expect(JSON.parse(localStorage.getItem('k')!).states).not.toHaveProperty('B')
  })

  it('setEstados no toca las notas', () => {
    const s = new Store('k')
    s.setNota('A', 8)
    s.setEstados({ A: 'pendiente' })
    expect(s.nota('A')).toBe(8)
  })

  it('setNota acota la nota al rango 1–10 y redondea', () => {
    const s = new Store('k')
    s.setNota('X', 7.6)
    expect(s.nota('X')).toBe(8)
    s.setNota('X', 12)
    expect(s.nota('X')).toBe(10)
    s.setNota('X', 0)
    expect(s.nota('X')).toBe(1)
  })

  it('setNota con null o NaN borra la nota', () => {
    const s = new Store('k')
    s.setNota('X', 9)
    s.setNota('X', null)
    expect(s.nota('X')).toBeUndefined()
  })

  it('setOptName recorta espacios y borra si queda vacío', () => {
    const s = new Store('k')
    s.setOptName('OPT1', '  Machine Learning  ')
    expect(s.optName('OPT1')).toBe('Machine Learning')
    s.setOptName('OPT1', '   ')
    expect(s.optName('OPT1')).toBeUndefined()
    // entra el nombre más largo de la lista de UADE (67); más de 80, se recorta
    s.setOptName('OPT1', 'Herramientas Informáticas para la Gestión Hospitalaria y Sanatorial')
    expect(s.optName('OPT1')).toHaveLength(67)
    s.setOptName('OPT1', 'x'.repeat(100))
    expect(s.optName('OPT1')).toHaveLength(80)
  })
})

describe('Store · reset e inmutabilidad', () => {
  it('reset limpia estados y notas pero conserva el perfil', () => {
    const s = new Store('k')
    s.setPerfil(new Perfil('Luz', ''))
    s.setEstado('X', 'aprobada')
    s.setNota('X', 9)
    s.reset()
    expect(s.estado('X')).toBe('pendiente')
    expect(s.nota('X')).toBeUndefined()
    expect(s.getSnapshot().profile).toEqual({ name: 'Luz', photo: '' })
  })

  it('cada mutación crea una nueva referencia de db (para React)', () => {
    const s = new Store('k')
    const antes = s.getSnapshot()
    s.setEstado('X', 'cursando')
    expect(s.getSnapshot()).not.toBe(antes)
  })
})

describe('Store · persistencia', () => {
  it('los datos sobreviven al recrear el Store con la misma clave', () => {
    const s1 = new Store('mi-clave')
    s1.setEstado('X', 'aprobada')
    s1.setNota('X', 8)
    const s2 = new Store('mi-clave')
    expect(s2.estado('X')).toBe('aprobada')
    expect(s2.nota('X')).toBe(8)
  })

  it('claves distintas no comparten datos', () => {
    const s1 = new Store('clave-a')
    s1.setEstado('X', 'aprobada')
    const s2 = new Store('clave-b')
    expect(s2.estado('X')).toBe('pendiente')
  })
})

describe('Store · suscripción (observable)', () => {
  it('notifica a los listeners en cada mutación y deja de hacerlo al desuscribir', () => {
    const s = new Store('k')
    let llamadas = 0
    const unsub = s.subscribe(() => {
      llamadas++
    })
    s.setEstado('X', 'aprobada')
    expect(llamadas).toBe(1)
    unsub()
    s.setEstado('Y', 'aprobada')
    expect(llamadas).toBe(1)
  })
})

describe('Store · espejo de otras carreras', () => {
  const espejo = new Espejo({ COMP: 'aprobada' }, { COMP: 9 })

  it('la materia compartida se ve con el estado y la nota de la otra carrera', () => {
    const s = new Store('k', espejo)
    expect(s.estado('COMP')).toBe('aprobada')
    expect(s.nota('COMP')).toBe(9)
    expect(s.getSnapshot().states.COMP).toBe('aprobada')
  })

  it('una marca explícita de este plan le gana al espejo (incluso pendiente)', () => {
    const s = new Store('k', espejo)
    s.setEstado('COMP', 'pendiente')
    expect(s.estado('COMP')).toBe('pendiente')
    expect(s.getSnapshot().states.COMP).toBe('pendiente')
  })

  it('el espejo no se persiste ni se exporta (es vista, no datos del plan)', () => {
    const s = new Store('k', espejo)
    s.setEstado('PROPIA', 'cursando') // fuerza un persist
    const guardado = JSON.parse(localStorage.getItem('k')!)
    expect(guardado.states.COMP).toBeUndefined()
    expect(JSON.parse(s.exportar()).states.COMP).toBeUndefined()
    // y un Store nuevo SIN espejo (otra sesión, sin otras carreras) no lo ve
    expect(new Store('k').estado('COMP')).toBe('pendiente')
  })
})

describe('Store · export / import', () => {
  it('exportar produce un JSON que importar entiende (round-trip)', () => {
    const s1 = new Store('k1')
    s1.setEstado('X', 'cursando')
    s1.setNota('X', 7)
    s1.setOptName('OPT1', 'Robótica')
    const json = s1.exportar()

    const s2 = new Store('k2')
    expect(s2.importar(json)).toBe(true)
    expect(s2.estado('X')).toBe('cursando')
    expect(s2.nota('X')).toBe(7)
    expect(s2.optName('OPT1')).toBe('Robótica')
  })

  it('importar rechaza JSON inválido o sin estructura esperada', () => {
    const s = new Store('k')
    expect(s.importar('esto no es json')).toBe(false)
    expect(s.importar('{}')).toBe(false)
    expect(s.importar('{"states":{}}')).toBe(true)
  })
})
