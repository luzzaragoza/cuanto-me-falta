// El navegador que traen adentro las apps (Instagram, Facebook, TikTok…). Quien toca
// el link de un posteo no cae en Safari ni en Chrome: cae en una ventana de la app, que
// para esta app tiene tres problemas.
//
// - **No se puede instalar.** No hay "Agregar a inicio" ni `beforeinstallprompt`.
// - **Lo que se guarda queda adentro de esa app.** Su almacenamiento es otro que el de
//   Safari: quien empieza sin cuenta y mañana abre la app desde Safari, o la instala,
//   no encuentra nada de lo que marcó.
// - **Entrar con Google puede fallar.** Google rechaza algunas de estas ventanas. El
//   7-dic, con los posteos de Luz en Instagram, entraron 2 de 4 desde ahí, y uno que
//   falló entró por Safari un minuto después.
//
// Ninguna deja abrir Safari por código. En Android sí hay una vía: un link `intent://`
// que la app le pasa al sistema, y el sistema abre Chrome.

/** Las apps que se reconocen. Es el valor que viaja en las métricas. */
export type AppConNavegador = 'instagram' | 'threads' | 'messenger' | 'facebook' | 'tiktok' | 'linkedin'

export interface EnApp {
  app: AppConNavegador
  /** Cómo se llama en pantalla. */
  nombre: string
  /** Android tiene botón para abrir Chrome; en iPhone solo se puede explicar el menú. */
  android: boolean
}

// El orden importa: Messenger también dice `FBAN` y tiene que ganarle a Facebook.
// Cada marca es la que la app agrega a su user agent; un navegador de verdad no trae
// ninguna (Chrome en iPhone dice `CriOS`, que no está acá).
const APPS: { app: AppConNavegador; nombre: string; marca: RegExp }[] = [
  { app: 'instagram', nombre: 'Instagram', marca: /\bInstagram\b/ },
  { app: 'threads', nombre: 'Threads', marca: /\bBarcelona\b/ },
  { app: 'messenger', nombre: 'Messenger', marca: /MessengerForiOS|Orca-Android|\bMessenger\b/ },
  { app: 'facebook', nombre: 'Facebook', marca: /\bFBAN\/|\bFBAV\/|\bFB_IAB\/|\bFBIOS\b/ },
  { app: 'tiktok', nombre: 'TikTok', marca: /BytedanceWebview|musical_ly|\bTikTok\b/ },
  { app: 'linkedin', nombre: 'LinkedIn', marca: /\bLinkedInApp\b/ },
]

export class NavegadorApp {
  /** ¿Esta página corre dentro de una app? Con qué app, y si es Android. */
  static detectar(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): EnApp | null {
    const hallada = APPS.find((a) => a.marca.test(ua))
    if (!hallada) return null
    return { app: hallada.app, nombre: hallada.nombre, android: /\bAndroid\b/.test(ua) }
  }

  /**
   * El link que abre esta página en Chrome desde una app de Android. La app ve un
   * `intent://`, no lo puede abrir ella, y se lo pasa al sistema.
   *
   * El `#` de la página se pierde: en este formato, lo que va después del `#` son los
   * datos del intent. Hoy ningún link que llega por un posteo usa el `#`; las
   * invitaciones sí, pero esas ya se leyeron y se guardaron al cargar.
   */
  static enChrome(url: string): string {
    const u = new URL(url)
    const esquema = u.protocol.replace(':', '')
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${esquema};package=com.android.chrome;end`
  }

  /** La dirección que se copia para pegar en Safari: la de ahora, sin el `#`. */
  static link(): string {
    return location.origin + location.pathname + location.search
  }

  /**
   * Copia el link. Algunas de estas ventanas no traen el portapapeles moderno, así que
   * si falla se prueba el viejo (`execCommand`). Devuelve si pudo.
   */
  static async copiar(texto: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(texto)
      return true
    } catch {
      /* sin permiso o sin la API: se prueba la vía vieja */
    }
    try {
      const campo = document.createElement('textarea')
      campo.value = texto
      campo.setAttribute('readonly', '')
      campo.style.position = 'fixed'
      campo.style.opacity = '0'
      document.body.appendChild(campo)
      campo.select()
      const ok = document.execCommand('copy')
      campo.remove()
      return ok
    } catch {
      return false
    }
  }
}
