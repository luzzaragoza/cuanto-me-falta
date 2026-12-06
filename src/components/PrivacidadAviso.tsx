import { useState } from 'react'
import { Consentimiento } from '../lib/sync'
import { useSession } from '../state/auth'
import { Sync, useSyncEstado } from '../state/sync'
import { Amigos } from '../state/amigos'

const base = import.meta.env.BASE_URL

/**
 * Franja de "actualizamos la Privacidad", una sola vez por versión y por dispositivo.
 *
 * No bloquea nada: quien tiene cuenta sigue sincronizando igual. El texto solo avisa y
 * lleva a la política: qué cambió se lee ahí (decisión de Luz, 5-dic). Aceptar suma su
 * cuenta a lo que agrega la versión nueva; cerrarla (✕) es un "no" y la deja afuera. A quien entra
 * por primera vez no le aparece: ya le pide la versión vigente el modal de consentimiento.
 */
export function PrivacidadAviso() {
  const session = useSession()
  const estado = useSyncEstado()
  const [cerrada, setCerrada] = useState(false)

  const sincronizando = estado === 'listo' || estado === 'guardando' || estado === 'error'
  if (
    !session ||
    !sincronizando ||
    cerrada ||
    !Consentimiento.pideActualizar(Consentimiento.leer(), Consentimiento.avisada())
  ) {
    return null
  }

  const aceptar = () => {
    Sync.actualizarConsentimiento()
    // la versión nueva suma lo que estás cursando a lo que ven tus amigos
    void Amigos.publicar()
    setCerrada(true)
  }
  const cerrar = () => {
    Consentimiento.marcarAvisada()
    setCerrada(true)
  }

  return (
    <div className="sync-aviso priv-aviso" role="region" aria-label="Privacidad">
      <span className="sa-tx">
        Actualizamos la Política de Privacidad.{' '}
        <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
          Leela acá
        </a>
        .
      </span>
      <div className="sa-acts">
        <button className="btn sa-btn" onClick={aceptar}>
          Acepto
        </button>
        <button className="sa-x" aria-label="No, gracias" title="No, gracias" onClick={cerrar}>
          ✕
        </button>
      </div>
    </div>
  )
}
