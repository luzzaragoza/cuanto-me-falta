// Los botones de Notas y Amigos (ver components/Lateral) se corren mientras bajás por
// el plan, para no tapar las materias, y vuelven cuando subís.

import { useEffect } from 'react'

/** Cuánto hay que bajar de corrido para que los botones se corran (px). */
const UMBRAL = 8

/**
 * Marca `<html data-bajando>` mientras se baja por la página y lo saca al subir (o cerca
 * de arriba). Con eso el CSS pliega los botones de las esquinas y esconde la barra del
 * teléfono: mientras leés el plan no tapan nada, y al volver para arriba aparecen.
 * Una sola vez, en App.
 */
export function useDockAlScrollear(): void {
  useEffect(() => {
    const raiz = document.documentElement
    let ultimo = window.scrollY
    let pendiente = false
    const mirar = () => {
      pendiente = false
      const y = window.scrollY
      const dy = y - ultimo
      if (y < 80) delete raiz.dataset.bajando
      else if (dy > UMBRAL) raiz.dataset.bajando = ''
      else if (dy < -UMBRAL) delete raiz.dataset.bajando
      else return
      ultimo = y
    }
    const alScrollear = () => {
      if (pendiente) return
      pendiente = true
      requestAnimationFrame(mirar)
    }
    window.addEventListener('scroll', alScrollear, { passive: true })
    return () => {
      window.removeEventListener('scroll', alScrollear)
      delete raiz.dataset.bajando
    }
  }, [])
}
