import { describe, it, expect, beforeEach } from 'vitest'
import { Instalar } from './instalar'

// localStorage de mentira, igual que en `domain/Store.test.ts`: `Instalar` lo lee del
// scope global. Lo que se prueba acá es SOLO la memoria de la oferta — lo otro que
// hace el módulo (`beforeinstallprompt`, `matchMedia`) es del navegador y no existe
// en node; su comportamiento se verifica manejando la app.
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

describe('Instalar · a quién se le vuelve a ofrecer', () => {
  it('de entrada no hay nada rechazado', () => {
    expect(Instalar.rechazado()).toBe(false)
  })

  it('"No mostrar más" es definitivo', () => {
    Instalar.noOfrecerMas()
    expect(Instalar.rechazado()).toBe(true)
  })

  // Cerrar la hoja sin decir que no NO la gasta para siempre, pero tampoco vuelve
  // en la apertura siguiente (5-dic: "es muy molesto que te pida instalar a cada rato").
  it('"Ahora no" la pausa 10 días, y después vuelve', () => {
    const hoy = Date.UTC(2026, 11, 5, 12)
    const dia = 24 * 60 * 60 * 1000
    Instalar.posponer(hoy)
    expect(Instalar.rechazado(hoy + dia)).toBe(true)
    expect(Instalar.rechazado(hoy + 9.9 * dia)).toBe(true)
    expect(Instalar.rechazado(hoy + 10 * dia + 1)).toBe(false)
    expect(localStorage.getItem('cmf-instalar')).toBeNull()
  })

  it('una pausa ilegible no bloquea para siempre', () => {
    localStorage.setItem('cmf-instalar-hasta', 'basura')
    expect(Instalar.rechazado()).toBe(false)
  })

  it('sobrevive a recargar (vive en el storage, no en memoria)', () => {
    Instalar.noOfrecerMas()
    const guardado = localStorage.getItem('cmf-instalar')
    globalThis.localStorage = fakeLocalStorage()
    localStorage.setItem('cmf-instalar', guardado!)
    expect(Instalar.rechazado()).toBe(true)
  })

  // Quien descartó la franja de iOS que esto reemplazó ya dijo que no a lo mismo.
  it('respeta el descarte de la franja vieja de iOS', () => {
    localStorage.setItem('cmf-aviso-ios', '1')
    expect(Instalar.rechazado()).toBe(true)
  })

  it('no escribe en la clave vieja: se muere sola', () => {
    Instalar.noOfrecerMas()
    expect(localStorage.getItem('cmf-aviso-ios')).toBeNull()
  })

  it('con el storage bloqueado no se ofrece (no se puede recordar la respuesta)', () => {
    globalThis.localStorage = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    } as unknown as Storage
    expect(Instalar.rechazado()).toBe(true)
    expect(() => Instalar.noOfrecerMas()).not.toThrow()
  })
})

// 8-dic: el aviso salía apenas terminaba el tutorial, a los dos minutos de conocer la
// app. Ahora espera a que la persona vuelva OTRO día (otra fecha, no 24 horas).
describe('Instalar · solo cuando vuelve otro día', () => {
  // mediodía y casi medianoche, hora local: la fecha es la del calendario de la persona
  const lunes = new Date(2026, 11, 7, 12).getTime()
  const lunesNoche = new Date(2026, 11, 7, 23, 50).getTime()
  const martesTemprano = new Date(2026, 11, 8, 0, 10).getTime()

  it('la primera visita no cuenta como otro día', () => {
    Instalar.registrarVisita(false, lunes)
    expect(Instalar.esOtroDia(lunes)).toBe(false)
    expect(Instalar.esOtroDia(lunesNoche)).toBe(false)
  })

  it('al día siguiente sí, aunque no hayan pasado 24 horas', () => {
    Instalar.registrarVisita(false, lunesNoche)
    expect(Instalar.esOtroDia(martesTemprano)).toBe(true)
  })

  it('las visitas siguientes no corren el primer día', () => {
    Instalar.registrarVisita(false, lunes)
    Instalar.registrarVisita(false, martesTemprano)
    expect(Instalar.esOtroDia(martesTemprano)).toBe(true)
  })

  // quien ya usaba la app antes de esta regla ya volvió muchas veces: no espera más
  it('quien ya conocía la app (vio el tutorial) no tiene que esperar', () => {
    Instalar.registrarVisita(true, lunes)
    expect(Instalar.esOtroDia(lunes)).toBe(true)
  })

  it('sin día anotado no se ofrece', () => {
    expect(Instalar.esOtroDia(lunes)).toBe(false)
  })

  it('con el storage bloqueado no rompe ni se ofrece', () => {
    globalThis.localStorage = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    } as unknown as Storage
    expect(() => Instalar.registrarVisita(false, lunes)).not.toThrow()
    expect(Instalar.esOtroDia(lunes)).toBe(false)
  })
})
