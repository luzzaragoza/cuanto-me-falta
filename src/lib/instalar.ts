// Instalar la app (PWA). Lo que el navegador ofrece NO es lo mismo en todos lados,
// y la diferencia define lo que se le puede mostrar al usuario:
//
// - Chromium (Android, escritorio): dispara `beforeinstallprompt` cuando la app es
//   instalable. Ese evento se puede GUARDAR y disparar después — es la única forma
//   de tener un botón "Instalar" de verdad.
// - Safari en iOS: no existe ese evento ni forma de instalar por código. Lo único
//   que se puede hacer es CONTAR el gesto (compartir → Agregar a inicio).
// - El resto (Firefox, o ya instalada): no hay nada que ofrecer.
//
// El listener se cuelga al IMPORTAR este módulo, no dentro de un componente: el
// evento llega apenas carga la página, mucho antes de que se monte nada, y si no
// hay quien lo escuche en ese momento se pierde para siempre.

import { NavegadorApp } from './navegadorApp'

/**
 * Dónde queda anotado que ya no hay que ofrecer más. Solo se escribe cuando la
 * persona lo dice: "No mostrar más", o cuando ya la instaló.
 */
const CLAVE = 'cmf-instalar'
/**
 * Hasta cuándo no se vuelve a ofrecer después de un **"Ahora no"** (o de cerrarla
 * tocando afuera). Antes "ahora no" no escribía nada y volvía en la apertura
 * siguiente; el 5-dic le llegó a Luz que era muy molesto que pidiera instalar a
 * cada rato, y que "No mostrar más" no se encontraba. Sigue siendo un "después",
 * no un "no": vuelve, pero a los 10 días.
 */
const CLAVE_PAUSA = 'cmf-instalar-hasta'
/** Cuánto dura un "Ahora no". */
export const PAUSA_DIAS = 10
const DIA_MS = 24 * 60 * 60 * 1000
/**
 * La franja de iOS que esto reemplazó guardaba su descarte acá. Se sigue leyendo:
 * quien ya dijo que no a la misma propuesta no tiene por qué volver a decirlo. No se
 * escribe nunca más, así que la clave se muere sola con el tiempo.
 */
const CLAVE_VIEJA = 'cmf-aviso-ios'
/**
 * El día (fecha local, `AAAA-MM-DD`) en que este navegador abrió la app por primera
 * vez. La invitación nunca sale ese día: recién cuando la persona VUELVE otro día
 * (8-dic, a Luz le parecía que el aviso salía demasiado rápido: aparecía apenas se
 * terminaba el tutorial, a los dos minutos de conocer la app). Volver es la señal de
 * que le sirve; recién ahí tiene sentido pedirle un lugar en la pantalla de inicio.
 */
const CLAVE_DIA = 'cmf-instalar-desde'
/**
 * Lo que se anota para quien ya usaba la app antes de que existiera esta regla: ya
 * volvió muchas veces, así que no se le agrega una espera. Ordena antes que cualquier
 * fecha real, así que `esOtroDia` le contesta que sí.
 */
const DIA_VIEJO = '0000-00-00'

/** Fecha LOCAL (no UTC: a la noche en Argentina UTC ya es mañana). */
function fechaLocal(ahora: number): string {
  const d = new Date(ahora)
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/** El evento de Chromium. No está en los tipos estándar del DOM. */
interface PromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let guardado: PromptEvent | null = null

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // sin esto Chrome muestra su propia barra, y quedan dos invitaciones a la vez
    e.preventDefault()
    guardado = e as PromptEvent
  })
  // instalada por cualquier vía: el evento guardado ya no sirve
  window.addEventListener('appinstalled', () => {
    guardado = null
  })
}

export const Instalar = {
  /** iPhone/iPad (el iPad moderno se reporta como Mac con touch). */
  esIOS(): boolean {
    return (
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    )
  },

  /**
   * ¿Dijo que no quiere que se le ofrezca más? Con el storage bloqueado (incógnito)
   * se contesta que sí: no se puede recordar la respuesta, así que ofrecer sería
   * preguntar lo mismo en cada carga.
   */
  rechazado(ahora: number = Date.now()): boolean {
    try {
      if (localStorage.getItem(CLAVE) === 'nunca' || localStorage.getItem(CLAVE_VIEJA)) return true
      const hasta = Number(localStorage.getItem(CLAVE_PAUSA))
      return Number.isFinite(hasta) && hasta > ahora
    } catch {
      return true
    }
  },

  /** "Ahora no": no se vuelve a ofrecer por `PAUSA_DIAS` días. */
  posponer(ahora: number = Date.now()): void {
    try {
      localStorage.setItem(CLAVE_PAUSA, String(ahora + PAUSA_DIAS * DIA_MS))
    } catch {
      /* incógnito con storage bloqueado: ahí ya no se ofrece (ver `rechazado`) */
    }
  },

  /** "No mostrar más", o ya la instaló. Es la única forma de que deje de aparecer. */
  noOfrecerMas(): void {
    try {
      localStorage.setItem(CLAVE, 'nunca')
    } catch {
      /* incógnito con storage bloqueado: se pierde, y se vuelve a ofrecer */
    }
  },

  /**
   * Anota el primer día, si todavía no está. Se llama en cada carga; solo escribe la
   * primera vez. `yaConocia` es para quien ya usaba la app antes de esta regla (ya vio
   * el tutorial): a esa persona no se le hace esperar un día más.
   */
  registrarVisita(yaConocia: boolean, ahora: number = Date.now()): void {
    try {
      if (localStorage.getItem(CLAVE_DIA)) return
      localStorage.setItem(CLAVE_DIA, yaConocia ? DIA_VIEJO : fechaLocal(ahora))
    } catch {
      /* storage bloqueado: ahí ya no se ofrece (ver `rechazado`) */
    }
  },

  /**
   * ¿Volvió otro día? Otra FECHA del calendario, no 24 horas: quien entra a la noche
   * y vuelve a la mañana ya volvió. Sin día anotado se contesta que no (lo normal es
   * que `registrarVisita` ya haya corrido; si no corrió, mejor no ofrecer que ofrecer
   * de más).
   */
  esOtroDia(ahora: number = Date.now()): boolean {
    try {
      const desde = localStorage.getItem(CLAVE_DIA)
      return desde !== null && desde < fechaLocal(ahora)
    } catch {
      return false
    }
  },

  /**
   * ¿Corresponde ofrecerlo SOLO, sin que lo pida? Lo que el navegador permite, lo que
   * ella dijo, y que no sea el primer día. Desde el menú no se pregunta esto: ahí lo
   * pidió ella (ver `sePuede`).
   */
  ofrecer(): boolean {
    return !this.rechazado() && this.esOtroDia() && this.sePuede()
  },

  /** ¿Ya corre instalada (agregada a inicio)? Ahí no hay nada que ofrecer. */
  instalada(): boolean {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true
    )
  },

  /** ¿Hay un botón "Instalar" de verdad, o solo se puede explicar el gesto? */
  conBoton(): boolean {
    return guardado !== null
  },

  /**
   * ¿Tiene sentido ofrecer instalar? Sí cuando el navegador nos dio el evento, o
   * cuando es iOS en el navegador (ahí se explica el gesto a mano). Y dentro del
   * navegador de una app (Instagram, TikTok…): ahí no se puede instalar, pero se
   * ofrece salir a Safari o Chrome, que es el paso que falta para poder hacerlo.
   */
  sePuede(): boolean {
    if (this.instalada()) return false
    return guardado !== null || this.esIOS() || NavegadorApp.detectar() !== null
  },

  /** Dispara el diálogo del navegador. Devuelve si el usuario aceptó. */
  async pedir(): Promise<boolean> {
    if (!guardado) return false
    const e = guardado
    guardado = null // el evento se consume: no se puede volver a disparar
    await e.prompt()
    const { outcome } = await e.userChoice
    return outcome === 'accepted'
  },
}
