// La apariencia: clara u oscura, y cuál de los tres oscuros (15-dic, decidido con Luz).
//
// Dos preguntas separadas, porque así "Automático" sigue sirviendo:
//   · el MODO: Automático (sigue al celu o a la compu), Claro u Oscuro;
//   · el OSCURO: Café de noche, Grafito y oro o Marino. Es el que se usa cuando toca
//     oscuro, sea por el sistema o a mano.
//
// Se guarda en ESTE aparato (localStorage) y no en la cuenta, a propósito: la misma
// persona quiere el celu en oscuro y la compu en clara, y si viajara con la
// sincronización un aparato le pisaría el tema al otro.
//
// ⚠️ El script del <head> de index.html repite esta misma decisión ANTES de que cargue
// React (si no, la app abre clara y medio segundo después se pone oscura: un destello
// blanco en la cara a la noche). Las claves, los nombres y los colores de la barra
// tienen que coincidir con los de acá: lo controla `apariencia.test.ts`.

export type Modo = 'auto' | 'claro' | 'oscuro'
export type Oscuro = 'cafe' | 'grafito' | 'marino'
/** Lo que termina en pantalla: un oscuro, o `null` para la clara. */
export type Resuelto = Oscuro | null

export interface Preferencia {
  modo: Modo
  oscuro: Oscuro
}

export const CLAVE_MODO = 'cmf-modo'
export const CLAVE_OSCURO = 'cmf-oscuro'

export const MODOS: { id: Modo; nombre: string; detalle: string }[] = [
  { id: 'auto', nombre: 'Automático', detalle: 'Como tu celu o compu' },
  { id: 'claro', nombre: 'Claro', detalle: 'Siempre de día' },
  { id: 'oscuro', nombre: 'Oscuro', detalle: 'Siempre de noche' },
]

/**
 * Los tres oscuros. `fondo` es también el color de la barra del celu (theme-color).
 * `acento`, `tarjeta` y `borde` dibujan la mini captura de cada tema en el selector
 * de Apariencia, que tiene que verse con SUS colores aunque la app esté en otro tema.
 * Salen de temas-oscuros.css: apariencia.test.ts comprueba que `fondo`, `tarjeta` y
 * `borde` sean su --paper, --card y --line-fuerte.
 */
export const OSCUROS: { id: Oscuro; nombre: string; fondo: string; acento: string; tarjeta: string; borde: string }[] = [
  { id: 'cafe', nombre: 'Café', fondo: '#171410', acento: '#efe6d2', tarjeta: '#221e18', borde: '#4a4237' },
  { id: 'grafito', nombre: 'Grafito', fondo: '#121212', acento: '#e3b53c', tarjeta: '#1d1d1d', borde: '#474747' },
  { id: 'marino', nombre: 'Marino', fondo: '#0f1322', acento: '#ffe45c', tarjeta: '#182038', borde: '#3e4770' },
]

/** La barra del celu en la clara: el papel del tema original. */
export const BARRA_CLARA = '#f5f3ee'

const POR_DEFECTO: Preferencia = { modo: 'auto', oscuro: 'cafe' }
const esModo = (x: unknown): x is Modo => MODOS.some((m) => m.id === x)
const esOscuro = (x: unknown): x is Oscuro => OSCUROS.some((o) => o.id === x)

const CONSULTA = '(prefers-color-scheme: dark)'

/** ¿El sistema está en oscuro? Fuera del navegador (tests), no. */
function sistemaOscuro(): boolean {
  return typeof matchMedia === 'function' && matchMedia(CONSULTA).matches
}

let actual: Preferencia | null = null
const oyentes = new Set<() => void>()

export const Apariencia = {
  /** Lo guardado en este aparato. Lo que falte o no se entienda, por defecto. */
  leer(): Preferencia {
    try {
      const modo = localStorage.getItem(CLAVE_MODO)
      const oscuro = localStorage.getItem(CLAVE_OSCURO)
      return {
        modo: esModo(modo) ? modo : POR_DEFECTO.modo,
        oscuro: esOscuro(oscuro) ? oscuro : POR_DEFECTO.oscuro,
      }
    } catch {
      return { ...POR_DEFECTO } // storage bloqueado (incógnito): la de siempre
    }
  },

  /** Qué se ve, dada la preferencia y el sistema. */
  resolver(pref: Preferencia, sistemaEnOscuro: boolean): Resuelto {
    if (pref.modo === 'claro') return null
    if (pref.modo === 'oscuro' || sistemaEnOscuro) return pref.oscuro
    return null
  },

  /** El color de la barra del celu (PWA) para lo que se ve. */
  colorBarra(r: Resuelto): string {
    return OSCUROS.find((o) => o.id === r)?.fondo ?? BARRA_CLARA
  },

  /** Pone el tema en <html> y la barra del celu del mismo color. */
  aplicar(r: Resuelto): void {
    const raiz = document.documentElement
    if (r) raiz.dataset.oscuro = r
    else delete raiz.dataset.oscuro
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', Apariencia.colorBarra(r))
  },

  /** La preferencia vigente (mismo objeto hasta que cambie: sirve a useSyncExternalStore). */
  getSnapshot(): Preferencia {
    return (actual ??= Apariencia.leer())
  },

  suscribir(fn: () => void): () => void {
    oyentes.add(fn)
    return () => oyentes.delete(fn)
  },

  /** Cambia el modo o el oscuro, lo guarda en este aparato y lo aplica. */
  elegir(cambio: Partial<Preferencia>): void {
    const nueva = { ...Apariencia.getSnapshot(), ...cambio }
    try {
      localStorage.setItem(CLAVE_MODO, nueva.modo)
      localStorage.setItem(CLAVE_OSCURO, nueva.oscuro)
    } catch {
      /* incógnito con storage bloqueado: vale hasta que se cierre la pestaña */
    }
    actual = nueva
    Apariencia.aplicar(Apariencia.resolver(nueva, sistemaOscuro()))
    oyentes.forEach((f) => f())
  },

  /**
   * Una vez, al arrancar. Aplica lo guardado (el <head> ya lo hizo; esto lo deja en
   * sintonía) y escucha dos cosas: que el sistema cambie de claro a oscuro (el celu
   * que pasa a oscuro solo a la noche) y que otra pestaña cambie la elección.
   */
  iniciar(): void {
    const reaplicar = () => Apariencia.aplicar(Apariencia.resolver(Apariencia.getSnapshot(), sistemaOscuro()))
    reaplicar()
    if (typeof matchMedia === 'function') matchMedia(CONSULTA).addEventListener('change', reaplicar)
    window.addEventListener('storage', (e) => {
      if (e.key !== CLAVE_MODO && e.key !== CLAVE_OSCURO) return
      actual = Apariencia.leer()
      reaplicar()
      oyentes.forEach((f) => f())
    })
  },
}
