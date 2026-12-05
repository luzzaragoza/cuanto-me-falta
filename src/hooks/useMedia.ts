import { useEffect, useState } from 'react'

/** ¿Se cumple esta media query? Se actualiza si cambia (girar el teléfono, achicar la ventana). */
export function useMedia(query: string): boolean {
  const [si, setSi] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const cambio = () => setSi(mq.matches)
    cambio()
    mq.addEventListener('change', cambio)
    return () => mq.removeEventListener('change', cambio)
  }, [query])
  return si
}
