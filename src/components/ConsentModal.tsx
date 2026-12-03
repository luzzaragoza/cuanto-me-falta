import { Sync } from '../state/sync'

const base = import.meta.env.BASE_URL

/**
 * Gate de consentimiento (una vez por cuenta, antes del primer sync): explica
 * qué se guarda en el servidor y pide aceptar los Términos y la Privacidad.
 * "Salir de la cuenta" cierra sesión y la app sigue 100% local — nada se subió.
 */
export function ConsentModal() {
  return (
    <div className="modal show">
      <div className="sheet">
        <h2>Antes de sincronizar</h2>
        <p className="m-desc">
          Guardamos en tu cuenta tus materias, notas y perfil. Solo vos podés verlos. Con las
          cuentas armamos estadísticas anónimas para universidades, sin nombres ni notas.{' '}
          <a href={`${base}terminos.html`} target="_blank" rel="noreferrer">
            Términos
          </a>{' '}
          y la{' '}
          <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
            Política de Privacidad
          </a>
          .
        </p>

        <div className="m-actions">
          <button className="lnk" onClick={() => Sync.rechazarConsentimiento()}>
            Salir de la cuenta
          </button>
          <button className="btn" onClick={() => Sync.aceptarConsentimiento()}>
            Acepto y sincronizo
          </button>
        </div>
      </div>
    </div>
  )
}
