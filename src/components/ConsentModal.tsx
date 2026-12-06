import { Sync } from '../state/sync'
import { Amigos } from '../state/amigos'

const base = import.meta.env.BASE_URL

/**
 * Gate de consentimiento (una vez por cuenta, antes del primer sync).
 *
 * Rediseñado el 5-dic ("está horrible"): antes era un título y dos links sueltos, sin
 * decir qué pasaba al aceptar. Ahora dice en una frase QUÉ se guarda y para qué —lo
 * mismo que la Privacidad, sección "Si elegís entrar con tu cuenta"— y los links van
 * en la letra chica, junto a lo que se acepta.
 *
 * "No, salir de la cuenta" cierra sesión y la app sigue 100% local: nada se subió.
 */
export function ConsentModal() {
  return (
    <div className="modal show">
      <div className="sheet cs" role="dialog" aria-modal="true" aria-labelledby="cs-tit">
        <span className="cs-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4.75 4.75 0 0 1-.5 9.5H7z" />
            <path d="M9.5 13.2l1.8 1.8 3.4-3.6" />
          </svg>
        </span>
        <h2 id="cs-tit">Guardá tu avance en tu cuenta</h2>
        <p className="cs-tx">
          Tus materias, notas, optativas y tu nombre se guardan en tu cuenta para que te
          sigan en el celu y en la compu. Solo los ve tu cuenta.
        </p>

        <button className="btn cs-si" type="button" onClick={() => {
            Sync.aceptarConsentimiento()
            void Amigos.publicar()
          }}>
          Aceptar y sincronizar
        </button>
        <button className="lnk cs-no" type="button" onClick={() => Sync.rechazarConsentimiento()}>
          No, salir de la cuenta
        </button>

        <p className="cs-legal">
          Al aceptar, aceptás los{' '}
          <a href={`${base}terminos.html`} target="_blank" rel="noreferrer">
            Términos
          </a>{' '}
          y la{' '}
          <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
            Política de Privacidad
          </a>
          .
        </p>
      </div>
    </div>
  )
}
