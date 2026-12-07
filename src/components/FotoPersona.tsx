import { useState } from 'react'
import { fotoValida, iniciales } from '../lib/amigos'
import { tono } from '../lib/tono'

/**
 * Una persona en un círculo: su foto de Google si la tiene, y si no (o si no carga), sus
 * iniciales. `una` deja una sola letra, para los círculos chicos del plan.
 */
export function FotoPersona({
  nombre,
  foto,
  className,
  una = false,
}: {
  nombre: string
  foto?: string | null
  className: string
  una?: boolean
}) {
  const [rota, setRota] = useState<string | null>(null)
  const src = fotoValida(foto)
  const conFoto = src !== null && rota !== src
  const letras = iniciales(nombre)
  return (
    <span className={`${className} ${tono(nombre)}` + (conFoto ? ' con-foto' : '')} aria-hidden="true">
      {conFoto ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          // Google no sirve la foto si va con el Referer de otro sitio
          referrerPolicy="no-referrer"
          onError={() => setRota(src)}
        />
      ) : una ? (
        letras[0]
      ) : (
        letras
      )}
    </span>
  )
}
