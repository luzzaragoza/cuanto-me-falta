import { useRef, type ReactNode } from 'react'

// Los dos laterales de la app: Notas a la izquierda, Amigos y grupos a la derecha, y el
// plan en el medio (5-dic: "que quede fijo… y que se pueda achicar para que el foco sean
// las materias").
//
// · En la compu (`fijo`) cada uno es una COLUMNA de la página: abierto muestra el panel
//   entero; achicado queda una LENGÜETA flotante arriba, con el ícono en tinta, el nombre,
//   un dato (el promedio, las solicitudes) y una flecha hacia el plan. Arrancan achicados
//   (5-dic: "mucha info de repente") y lo que elegiste se recuerda (ver App).
// · En el teléfono no hay lugar para columnas: queda una PESTAÑA pegada al borde (Notas a
//   la izquierda, Amigos a la derecha) que se toca o se arrastra hacia el centro, y el
//   panel entra deslizándose desde ese mismo lado.
//
// El panel (children) lo pone quien llama, ya en el modo que corresponde.

/** Cuánto hay que arrastrar la pestaña hacia el centro para que abra (px). */
const ARRASTRE = 24

interface Props {
  lado: 'izq' | 'der'
  titulo: string
  icono: ReactNode
  /** Algo que espera respuesta (solicitudes de amistad): un número en la pestaña. */
  aviso?: number
  /** Un dato para adelantar en la barra de la compu (el promedio, en Notas). */
  dato?: string
  abierto: boolean
  fijo: boolean
  onAbrir: () => void
  children?: ReactNode
}

export function Lateral({ lado, titulo, icono, aviso = 0, dato, abierto, fijo, onAbrir, children }: Props) {
  const desde = useRef<number | null>(null)

  const pestana = (cls: string) => (
    <button
      type="button"
      className={cls}
      onClick={onAbrir}
      aria-label={aviso > 0 ? `Abrir ${titulo} (${aviso} sin responder)` : `Abrir ${titulo}`}
      aria-expanded={false}
      title={titulo}
      onTouchStart={(e) => {
        desde.current = e.touches[0].clientX
      }}
      onTouchMove={(e) => {
        if (desde.current == null) return
        const dx = e.touches[0].clientX - desde.current
        if ((lado === 'izq' ? dx : -dx) > ARRASTRE) {
          desde.current = null
          onAbrir()
        }
      }}
      onTouchEnd={() => {
        desde.current = null
      }}
    >
      <span className="lat-ico" aria-hidden="true">
        {icono}
      </span>
      <span className="lat-tx">{titulo}</span>
      {fijo && dato && <span className="lat-dato">{dato}</span>}
      {aviso > 0 && <span className="lat-aviso">{aviso}</span>}
      {fijo && (
        <span className="lat-abrir" aria-hidden="true">
          <AchicarIco lado={lado === 'izq' ? 'der' : 'izq'} />
        </span>
      )}
    </button>
  )

  if (fijo)
    return (
      <div className={`lat lat-${lado}${abierto ? ' abierto' : ''}`}>
        {abierto ? children : pestana('lat-barra')}
      </div>
    )
  return (
    <>
      {!abierto && pestana(`lat-tab lat-tab-${lado}`)}
      {abierto && children}
    </>
  )
}

/** El ícono de Notas (una hoja con renglones). */
export const NotasIco = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M9 8h6M9 12h6M9 16h3" />
  </svg>
)

/** El ícono de Amigos y grupos (dos personas). */
export const AmigosIco = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c0-3.3 2.7-5.6 6-5.6s6 2.3 6 5.6" />
    <circle cx="17" cy="9" r="2.6" />
    <path d="M16.4 14.5c2.7.2 4.6 2.3 4.6 5" />
  </svg>
)

/** Achicar un lateral: una flecha hacia su borde. */
export const AchicarIco = ({ lado }: { lado: 'izq' | 'der' }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {lado === 'izq' ? <path d="M15 6l-6 6 6 6" /> : <path d="M9 6l6 6-6 6" />}
  </svg>
)
