import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Apariencia, MODOS, OSCUROS, type Modo } from '../lib/apariencia'
import { Analytics } from '../lib/analytics'
import { useExitAnimation } from '../hooks/useExitAnimation'

/** Ícono de cada modo: medio círculo (sigue al sistema), sol y luna. */
export const IcoModo = ({ modo }: { modo: Modo }) => (
  <span className="mi-ico" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {modo === 'auto' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5z" fill="currentColor" />
        </>
      )}
      {modo === 'claro' && (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </>
      )}
      {modo === 'oscuro' && <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />}
    </svg>
  </span>
)

/** Flechas en un grupo de opciones: mueven el foco y eligen, como un grupo de radios nativo. */
function conFlechas(e: KeyboardEvent<HTMLDivElement>) {
  const paso = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  if (!paso) return
  const botones = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
  const i = botones.indexOf(document.activeElement as HTMLButtonElement)
  const sig = botones[(i + paso + botones.length) % botones.length]
  e.preventDefault()
  sig.focus()
  sig.click()
}

/**
 * Apariencia (18-dic): una hoja propia, que se abre desde la fila "Apariencia" del menú.
 *
 * Reemplaza al selector que vivía adentro del menú (un control de tres + tres circulitos):
 * ahí no entraban los nombres y quedaban apretados. Acá cada modo es una fila con una
 * línea que lo explica, y cada oscuro una mini captura con sus colores de verdad.
 *
 * Elegir NO cierra la hoja: el cambio se ve en el momento, atrás (por eso el velo es
 * más liviano que el de otros modales), y se puede seguir probando. Se guarda en este
 * aparato (ver lib/apariencia).
 *
 * El nombre va SEPARADO de la muestra (gap con display:flex explícito): el anillo de la
 * elegida es un box-shadow, que se dibuja por fuera y no ocupa lugar. Pegado, tapaba
 * el nombre (18-dic). probar-pantallas lo controla con su chequeo de encimados.
 */
export function AparienciaHoja({ onClose }: { onClose: () => void }) {
  const pref = useSyncExternalStore(Apariencia.suscribir, Apariencia.getSnapshot)
  const { closing, requestClose, onExitEnd } = useExitAnimation(onClose)
  const hoja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // al abrir, el foco entra al modo elegido, para seguir con el teclado desde ahí
    hoja.current?.querySelector<HTMLButtonElement>('[role="radio"][aria-checked="true"]')?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose])

  return createPortal(
    <div
      className={'apa-velo' + (closing ? ' closing' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <div ref={hoja} className="apa-hoja" role="dialog" aria-modal="true" aria-labelledby="apa-tit" onAnimationEnd={onExitEnd}>
        <div className="apa-top">
          <h2 id="apa-tit">Apariencia</h2>
          <button type="button" className="apa-x" aria-label="Cerrar" onClick={requestClose}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="apa-modos" role="radiogroup" aria-label="Modo" onKeyDown={conFlechas}>
          {MODOS.map((m) => {
            const elegido = pref.modo === m.id
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={elegido}
                tabIndex={elegido ? 0 : -1}
                onClick={() => {
                  if (elegido) return
                  Analytics.evento('apariencia_modo', { modo: m.id })
                  Apariencia.elegir({ modo: m.id })
                }}
              >
                <IcoModo modo={m.id} />
                <span className="apa-modo-tx">
                  {m.nombre}
                  <small>{m.detalle}</small>
                </span>
                {elegido && (
                  <svg className="apa-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>

        <div className="apa-sub" id="apa-sub">
          Tema oscuro
          {pref.modo === 'claro' && <span> · se usa cuando está oscuro</span>}
        </div>
        <div className="apa-temas" role="radiogroup" aria-labelledby="apa-sub" onKeyDown={conFlechas}>
          {OSCUROS.map((o) => {
            const elegido = pref.oscuro === o.id
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={elegido}
                tabIndex={elegido ? 0 : -1}
                onClick={() => {
                  if (elegido) return
                  Analytics.evento('apariencia_oscuro', { oscuro: o.id })
                  Apariencia.elegir({ oscuro: o.id })
                }}
              >
                <span
                  className="apa-muestra"
                  aria-hidden="true"
                  style={{ '--m-fondo': o.fondo, '--m-tarjeta': o.tarjeta, '--m-borde': o.borde, '--m-acento': o.acento } as CSSProperties}
                >
                  <i className="apa-m-tarjeta">
                    <b />
                    <b />
                  </i>
                  <i className="apa-m-boton" />
                </span>
                <span className="apa-nombre">{o.nombre}</span>
              </button>
            )
          })}
        </div>

        <p className="apa-pie">Se guarda en este aparato.</p>
      </div>
    </div>,
    document.body,
  )
}
