import { useEffect, useRef, useState } from 'react'
import { type Companero } from '../lib/amigos'
import { FotoPersona } from './FotoPersona'

const MAX_VISIBLES = 3

/**
 * Los circulitos con la foto (o la inicial) de quienes pueden cursar la materia con vos. Al pasar
 * el mouse (o con el foco, o tocándolos en el celu) se ven los nombres completos.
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
  const nombres = personas.map((p) => p.nombre)

  return (
    <button
      ref={ref}
      type="button"
      className={'comp' + (abierto ? ' on' : '')}
      aria-label={`También pueden cursarla: ${nombres.join(', ')}`}
      onClick={(e) => {
        e.stopPropagation()
        setAbierto((v) => !v)
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {/* una letra por persona: dos no entran en el círculo sin pisarse con el de al lado */}
      {visibles.map((p) => (
        <FotoPersona key={p.userId} className="comp-i" nombre={p.nombre} foto={p.foto} una />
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
        {nombres.map((n, i) => (
          <span key={i}>{n}</span>
        ))}
      </span>
    </button>
  )
}
