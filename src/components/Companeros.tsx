import { useEffect, useRef, useState } from 'react'
import { type Companero } from '../lib/amigos'
import { FotoPersona } from './FotoPersona'

const MAX_VISIBLES = 3

/**
 * Los circulitos con la foto (o la inicial) de tus amigos en esa materia. Dos cosas distintas
 * (6-dic: "hay que hacer una diferencia entre quien ya está cursando y quien puede
 * inscribirse"): quien YA LA CURSA lleva un aro violeta —el color de «cursando» en toda la
 * app— y va primero; quien la tiene disponible, el círculo de siempre. Al pasar el mouse (o
 * con el foco, o tocándolos en el celu) se ven los nombres, separados en esos dos grupos.
 */
export function Companeros({ personas }: { personas: readonly Companero[] }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)

  // en el celu se abre tocando: se cierra tocando cualquier otro lado
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  if (!personas.length) return null
  const visibles = personas.slice(0, MAX_VISIBLES)
  const resto = personas.length - visibles.length
  const cursan = personas.filter((p) => p.cursa).map((p) => p.nombre)
  const pueden = personas.filter((p) => !p.cursa).map((p) => p.nombre)
  const etiqueta = [
    cursan.length > 0 && `${cursan.length === 1 ? 'La cursa' : 'La cursan'}: ${cursan.join(', ')}`,
    pueden.length > 0 && `${pueden.length === 1 ? 'Puede inscribirse' : 'Pueden inscribirse'}: ${pueden.join(', ')}`,
  ]
    .filter(Boolean)
    .join('. ')

  return (
    <button
      ref={ref}
      type="button"
      className={'comp' + (abierto ? ' on' : '')}
      aria-label={etiqueta}
      onClick={(e) => {
        e.stopPropagation()
        setAbierto((v) => !v)
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {/* una letra por persona: dos no entran en el círculo sin pisarse con el de al lado */}
      {visibles.map((p) => (
        <FotoPersona key={p.userId} className={'comp-i' + (p.cursa ? ' cursa' : '')} nombre={p.nombre} foto={p.foto} una />
      ))}
      {resto > 0 && (
        <span className="comp-i comp-mas" aria-hidden="true">
          +{resto}
        </span>
      )}
      {/* en el celu entra uno solo: el resto, en número */}
      {personas.length > 1 && (
        <span className="comp-i comp-mas comp-mas-m" aria-hidden="true">
          +{personas.length - 1}
        </span>
      )}
      <span className="comp-tip" role="tooltip">
        {cursan.length > 0 && (
          <>
            <small className="comp-tip-tit cursa">{cursan.length === 1 ? 'La cursa' : 'La cursan'}</small>
            {cursan.map((n, i) => (
              <span key={`c${i}`}>{n}</span>
            ))}
          </>
        )}
        {pueden.length > 0 && (
          <>
            <small className="comp-tip-tit">{pueden.length === 1 ? 'Puede inscribirse' : 'Pueden inscribirse'}</small>
            {pueden.map((n, i) => (
              <span key={`p${i}`}>{n}</span>
            ))}
          </>
        )}
      </span>
    </button>
  )
}
