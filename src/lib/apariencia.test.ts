import { describe, it, expect, beforeEach } from 'vitest'
import { Apariencia, BARRA_CLARA, CLAVE_MODO, CLAVE_OSCURO, OSCUROS } from './apariencia'
import oscurosCss from '../styles/temas-oscuros.css?raw'
import html from '../../index.html?raw'

// localStorage de mentira, igual que en instalar.test.ts.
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

describe('Apariencia · qué se guarda en el aparato', () => {
  it('de entrada: Automático, y el oscuro es Café', () => {
    expect(Apariencia.leer()).toEqual({ modo: 'auto', oscuro: 'cafe' })
  })

  it('lee lo guardado', () => {
    localStorage.setItem(CLAVE_MODO, 'oscuro')
    localStorage.setItem(CLAVE_OSCURO, 'marino')
    expect(Apariencia.leer()).toEqual({ modo: 'oscuro', oscuro: 'marino' })
  })

  it('lo que no entiende vuelve a lo de por defecto, sin romper', () => {
    localStorage.setItem(CLAVE_MODO, 'violeta')
    localStorage.setItem(CLAVE_OSCURO, 'libreta')
    expect(Apariencia.leer()).toEqual({ modo: 'auto', oscuro: 'cafe' })
  })

  it('con el storage bloqueado (incógnito) usa lo de por defecto', () => {
    globalThis.localStorage = {
      getItem: () => {
        throw new Error('bloqueado')
      },
    } as unknown as Storage
    expect(Apariencia.leer()).toEqual({ modo: 'auto', oscuro: 'cafe' })
  })
})

describe('Apariencia · qué se ve', () => {
  it('Automático sigue al sistema', () => {
    const pref = { modo: 'auto', oscuro: 'grafito' } as const
    expect(Apariencia.resolver(pref, true)).toBe('grafito')
    expect(Apariencia.resolver(pref, false)).toBeNull()
  })

  it('Claro y Oscuro mandan sobre el sistema', () => {
    expect(Apariencia.resolver({ modo: 'claro', oscuro: 'cafe' }, true)).toBeNull()
    expect(Apariencia.resolver({ modo: 'oscuro', oscuro: 'marino' }, false)).toBe('marino')
  })

  it('la barra del celu toma el fondo del tema', () => {
    expect(Apariencia.colorBarra(null)).toBe(BARRA_CLARA)
    expect(Apariencia.colorBarra('cafe')).toBe('#171410')
  })
})

// El <head> de index.html decide el tema ANTES que este módulo (para que no haya
// destello). Si las dos copias se separan, la app abre con un tema y React la cambia a
// otro. Esto ata las dos: mismas claves, mismo oscuro por defecto, mismos colores.
describe('Apariencia · el script del <head> dice lo mismo', () => {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? ''

  it('lee las mismas claves', () => {
    expect(script).toContain(`'${CLAVE_MODO}'`)
    expect(script).toContain(`'${CLAVE_OSCURO}'`)
  })

  it('tiene los mismos oscuros, con el mismo color de barra, y Café por defecto', () => {
    for (const o of OSCUROS) expect(script).toContain(`${o.id}: '${o.fondo}'`)
    expect(script).toContain("oscuro = 'cafe'")
  })

  it('la barra de la clara es la del manifiesto del <head>', () => {
    expect(html).toContain(`<meta name="theme-color" content="${BARRA_CLARA}" />`)
  })

  it('cada oscuro existe en temas-oscuros.css, con ese fondo', () => {
    for (const o of OSCUROS) {
      const bloque = oscurosCss.slice(oscurosCss.indexOf(`[data-oscuro='${o.id}'] {`))
      expect(bloque.match(/--paper:\s*(#[0-9a-f]{6})/)?.[1]).toBe(o.fondo)
    }
  })

  it('la muestra de cada oscuro usa los colores de su tema', () => {
    for (const o of OSCUROS) {
      const bloque = oscurosCss.slice(oscurosCss.indexOf(`[data-oscuro='${o.id}'] {`))
      expect(bloque.match(/--card:\s*(#[0-9a-f]{6})/)?.[1]).toBe(o.tarjeta)
      expect(bloque.match(/--line-fuerte:\s*(#[0-9a-f]{6})/)?.[1]).toBe(o.borde)
    }
  })
})
