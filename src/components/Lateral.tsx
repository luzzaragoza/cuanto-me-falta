import type { ReactNode } from 'react'

// Los dos laterales de la app: Notas a la izquierda, Amigos y grupos a la derecha, y el
// plan en el medio (5-dic: "que quede fijo… y que se pueda achicar para que el foco sean
// las materias").
//
// · En la compu (`fijo`) cada uno es una COLUMNA de la página. Abierto muestra el panel
//   entero; achicado, la columna desaparece y queda un BOTÓN flotante en la esquina de
//   abajo de su lado, con el ícono en tinta, el nombre y un dato (el promedio, las
//   solicitudes). Arrancan achicados (5-dic: "mucha info de repente") y lo que elegiste
//   se recuerda (ver App).
// · Con la ventana achicada y en el teléfono no hay lugar para columnas: los dos botones
//   forman UNA barra abajo al centro, y cada uno abre su panel desde su lado.
// · El botón NO se va al abrir: queda en el mismo lugar con una cruz, y el mismo toque
//   cierra. Así sirve para dar un vistazo rápido (abrir, mirar, cerrar sin buscar dónde).
//
// El diseño (5-dic) es la mezcla que eligió Luz: las esquinas en la compu, la barra
// cuando se achica, y nada que moleste — en el teléfono, al bajar por el plan la barra
// se esconde y vuelve al subir (ver state/dock). Animación, la justa.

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
  /** El mismo botón cierra: queda en su lugar con el panel abierto (5-dic: "que se
   *  vuelva a cerrar en el mismo clic/lugar, para dar un vistazo rápido"). */
  onCerrar: () => void
  children?: ReactNode
}

export function Lateral({ lado, titulo, icono, aviso = 0, dato, abierto, fijo, onAbrir, onCerrar, children }: Props) {
  const boton = (cls: string) => (
    <button
      type="button"
      className={cls + (abierto ? ' on' : '')}
      onClick={abierto ? onCerrar : onAbrir}
      aria-label={
        abierto
          ? `Cerrar ${titulo}`
          : aviso > 0
            ? `Abrir ${titulo} (${aviso} sin responder)`
            : `Abrir ${titulo}`
      }
      aria-expanded={abierto}
      title={abierto ? `Cerrar ${titulo}` : titulo}
    >
      <span className="lat-ico" aria-hidden="true">
        {abierto ? <CerrarIco /> : icono}
      </span>
      <span className="lat-tx">{titulo}</span>
      {/* abierto o no, mismo contenido: el botón no cambia de tamaño y el segundo clic
          cae en el mismo lugar que el primero */}
      {fijo && dato && <span className="lat-dato">{dato}</span>}
      {aviso > 0 && <span className="lat-aviso">{aviso}</span>}
    </button>
  )

  if (fijo)
    return (
      <div className={`lat lat-${lado}${abierto ? ' abierto' : ''}`}>
        {abierto && children}
        {boton('lat-barra')}
      </div>
    )
  return (
    <>
      {abierto && children}
      {boton(`lat-tab lat-tab-${lado}`)}
    </>
  )
}

/** Cerrar: una cruz, en el mismo círculo donde estaba el ícono. */
const CerrarIco = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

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
