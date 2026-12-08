import { useEffect, useRef, useState } from 'react'
import { Instalar } from '../lib/instalar'
import { NavegadorApp } from '../lib/navegadorApp'
import { BotonAfuera, ComoAbrirAfuera } from './AbrirAfuera'
import { Analytics } from '../lib/analytics'
import { useExitAnimation } from '../hooks/useExitAnimation'
import { Logo } from './Logo'

// Ícono "compartir" de iOS (cuadrado con flecha para arriba), para que se reconozca
// QUÉ botón tocar en Safari.
const IconShare = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v13" />
    <path d="M8 7l4-4 4 4" />
    <path d="M8 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2" />
  </svg>
)

/**
 * La invitación a instalar. Sale sola cuando la persona VUELVE otro día (no en la
 * primera visita: ver `Instalar.esOtroDia`), o cuando la pide desde el menú ("Instalar
 * la app"). Volver es la señal de que la app le sirve, y recién ahí tiene sentido
 * pedirle un lugar en su pantalla de inicio — antes es pedir sin haber dado nada.
 *
 * Abierta desde el menú (`desdeMenu`) no tiene "Ahora no" ni "No mostrar más": nadie
 * le ofreció nada, la pidió ella. Cerrarla no anota ninguna respuesta.
 *
 * Reemplaza a la franja fija que vivía arriba de todo: esa aparecía en cada visita
 * hasta que la descartaras, y ocupaba lugar en la pantalla del 100% de la gente para
 * hablarle al pedazo que no la tenía instalada.
 *
 * Dice cosas distintas según lo que el navegador permita (ver `lib/instalar.ts`):
 * con `beforeinstallprompt` hay un botón que instala de verdad; en iOS solo se puede
 * explicar el gesto, así que el botón primario cierra y el texto cuenta los pasos.
 *
 * Dentro del navegador de una app (Instagram, TikTok…) no se puede instalar: ahí la
 * hoja dice cómo abrirla en Safari o Chrome, y su botón es el de `BotonAfuera`. Antes
 * le decía a un iPhone en Instagram que tocara Compartir → Agregar a inicio, que ahí
 * no existe.
 *
 * Tres salidas, y la diferencia entre dos de ellas importa: **"Ahora no" es un
 * después** (vuelve a aparecer a los 10 días: antes era en la apertura siguiente, y
 * molestaba) y "No mostrar más" es
 * un no (no vuelve nunca). Antes había una sola, y cerrarla —por lo que fuera, incluso
 * tocando afuera sin querer— valía como "no" definitivo: la invitación se gastaba en
 * el peor momento posible, que es cuando la persona todavía no la leyó.
 */
type Motivo = 'luego' | 'nunca' | 'cerrar'

export function InstalarSheet({
  onClose,
  desdeMenu = false,
}: {
  onClose: (motivo: Motivo) => void
  desdeMenu?: boolean
}) {
  const [conBoton] = useState(() => Instalar.conBoton())
  const [enApp] = useState(() => NavegadorApp.detectar())
  // El motivo se decide al tocar y se entrega al terminar la animación de salida.
  // Cerrar por afuera (clic en el fondo, Escape) es un "después": no es una respuesta.
  // Desde el menú, ni eso: la abrió ella, así que cerrarla no anota nada.
  const motivo = useRef<Motivo>(desdeMenu ? 'cerrar' : 'luego')
  const { closing, requestClose, onExitEnd } = useExitAnimation(() => onClose(motivo.current))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose])

  const cerrarCon = (m: Motivo) => {
    motivo.current = m
    requestClose()
  }

  const instalar = async () => {
    Analytics.evento('instalar_aceptado')
    // En iOS el botón no instala nada (no existe la API): lo que dice es "ya la
    // agregué". En los dos casos la respuesta es la misma — no volver a ofrecer.
    if (conBoton) await Instalar.pedir()
    cerrarCon('nunca')
  }

  return (
    <div
      className={'sheet-wrap' + (closing ? ' closing' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <div className="hoja" role="dialog" aria-label="Instalar la app" onAnimationEnd={onExitEnd}>
        <div className="hoja-in">
          <span className="hoja-logo">
            <Logo size={46} />
          </span>
          <div className="hoja-tx">
            <div className="hoja-tit">Tenela a mano</div>
            {enApp ? (
              <p>
                Desde {enApp.nombre} no se puede instalar. Para tenerla en el inicio, <ComoAbrirAfuera en={enApp} />.
              </p>
            ) : conBoton ? (
              <p>Abrila como una app. Funciona sin internet.</p>
            ) : (
              <p>
                Tocá <IconShare /> <b>Compartir</b> y elegí <b>Agregar a inicio</b>.
              </p>
            )}
          </div>
          <div className="hoja-acts">
            {desdeMenu ? (
              <button className="lnk" type="button" onClick={() => cerrarCon('cerrar')}>
                Cerrar
              </button>
            ) : (
              <>
                <button
                  className="lnk hoja-nunca"
                  type="button"
                  onClick={() => {
                    Analytics.evento('instalar_nunca')
                    cerrarCon('nunca')
                  }}
                >
                  No mostrar más
                </button>
                <button className="lnk" type="button" onClick={() => cerrarCon('luego')}>
                  Ahora no
                </button>
              </>
            )}
            {enApp ? (
              <BotonAfuera en={enApp} desde="instalar" className="btn" />
            ) : (
              <button className="btn" type="button" onClick={() => void instalar()}>
                {conBoton ? 'Instalar' : 'Listo'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
