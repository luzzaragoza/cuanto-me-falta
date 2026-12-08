import { useEffect, useRef, useState } from 'react'
import { Perfil } from '../types'
import { store } from '../state/store'
import { PlanActivo } from '../state/planActivo'
import { authHabilitado } from '../lib/supabase'
import { Foto } from '../lib/image'
import { useSession } from '../state/auth'
import { PLANES, nombreUniversidad } from '../data/planes'
import { porFacultad } from '../data/facultades'
import { GoogleG } from './AccountBox'
import { ArbolFondo } from './ArbolFondo'
import { Logo } from './Logo'
import { Auth } from '../state/auth'
import { useSyncEstado } from '../state/sync'
import { RemoteData } from '../lib/sync'
import { Analytics } from '../lib/analytics'
import { NavegadorApp } from '../lib/navegadorApp'
import { BotonAfuera, ComoAbrirAfuera } from './AbrirAfuera'

const EstadosIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M8 12l3 3 5-6" />
  </svg>
)
const CorrIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="3" width="6" height="5" rx="1.6" />
    <rect x="3" y="16" width="6" height="5" rx="1.6" />
    <rect x="15" y="16" width="6" height="5" rx="1.6" />
    <path d="M12 8v3M6 16v-2.5h12V16" />
  </svg>
)
const AvanceIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20h16" />
    <path d="M7 20v-6M12 20V8M17 20v-9" />
  </svg>
)
const Check = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6 9 17l-5-5" />
  </svg>
)

const FEATURES = [
  { Icon: EstadosIcon, t: 'Marcá cada materia' },
  { Icon: CorrIcon, t: 'Mirá las correlativas' },
  { Icon: AvanceIcon, t: 'Seguí tu avance' },
]

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

/**
 * Pantalla táctil: el teclado es VIRTUAL y ocupa media pantalla. Ahí el paso del nombre
 * no enfoca solo el campo (abrirlo tapaba la opción de Google, que queda abajo) y el
 * Enter del teclado cierra el teclado en vez de entrar — si no, "OK" te mandaba a la
 * app sin haber visto nunca la oferta de sincronizar.
 */
const tactil = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

/**
 * Bienvenida de primera visita, en TRES pasos:
 *   1. Marca + qué hace la app → "Entrar con Google" o "Empezar sin cuenta".
 *   2. Elegir carrera. Cada plan es una tarjeta, y la elegida despliega de qué
 *      tamaño es (materias · años · títulos): eso contesta "¿es la mía?" sin
 *      obligar a entrar para verlo.
 *   3. El nombre → "Empezá". Debajo, y como opción secundaria, entrar con Google.
 *
 * El orden (5-dic): la cuenta se ofrece en el PRIMER paso. Quien ya usó la app en
 * otro dispositivo entraba, elegía de nuevo la carrera y escribía el nombre, y recién
 * al final encontraba "Entrar con Google" — con lo que lo elegido se pisaba igual con
 * lo de su cuenta. Ahora entra, la app busca su progreso y, si lo tiene, lo baja y
 * listo: no ve ni la carrera ni el nombre. Si la cuenta es nueva, sigue a la carrera
 * con el nombre de Google ya puesto. "Empezar sin cuenta" queda al lado, igual de
 * cerca: la app sigue funcionando entera sin registrarse.
 *
 * Quien llega por un link de AMISTAD (`invitado`) ve primero eso: que lo invitaron y
 * que para sumarse hace falta la cuenta. Antes veía la bienvenida de siempre, sin una
 * palabra de la invitación, y si entraba sin cuenta recién se enteraba al final, en el
 * panel de Amigos. Con la cuenta, la invitación sobrevive el viaje a Google (está en
 * sessionStorage) y el panel se abre solo con la solicitud lista para mandar.
 *
 * El embudo que mide (7-dic: hasta acá no medía nada, y el orden cambió el 5-dic):
 *   `bienvenida_vista` (1 por dispositivo = la gente nueva de verdad)
 *   → `bienvenida_google {paso}` o `bienvenida_sin_cuenta`
 *   → `bienvenida_cuenta` (volvió de Google con sesión, 1 por dispositivo)
 *   → `bienvenida_lista {plan, cuenta: nueva | existente | sin}`.
 * Quien vuelve con una cuenta que ya tenía avance en la nube no llega a `lista`: la
 * sincronización baja su avance y recarga. Ese caso es `cuenta` menos las `lista` con
 * cuenta, y del otro lado lo confirma `auth.users` en la base.
 *
 * Quien llega desde el navegador de una app (el link de un posteo de Instagram) ve
 * arriba cómo abrirla en Safari o Chrome (7-dic, ver `lib/navegadorApp.ts`): desde ahí
 * no se puede instalar y lo que marque sin cuenta queda adentro de esa app. No es un
 * paso más: Google y "sin cuenta" siguen ahí, para quien prefiere quedarse. La vista
 * lleva `app`, y el botón del aviso mide `abrir_afuera`. Con una invitación el aviso
 * no sale: la invitación se leyó al cargar y no viajaría a Safari.
 */
export function Welcome({ onClose, invitado = false }: { onClose: () => void; invitado?: boolean }) {
  const session = useSession()
  const [paso, setPaso] = useState<1 | 2 | 3>(1)
  const [name, setName] = useState('')
  const [planId, setPlanId] = useState(PlanActivo.id())
  const [entrando, setEntrando] = useState(false)
  const [enApp] = useState(() => (invitado ? null : NavegadorApp.detectar()))

  const sync = useSyncEstado()
  const metaGoogle = session?.user.user_metadata as
    | { full_name?: string; name?: string; avatar_url?: string }
    | undefined
  const nombreGoogle = (metaGoogle?.full_name || metaGoogle?.name || '').trim()

  // se monta de nuevo al volver de Google: `unaVez` hace que cuente una sola vez
  useEffect(() => {
    Analytics.unaVez('bienvenida_vista', enApp ? { invitado, app: enApp.app } : { invitado })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (session) Analytics.unaVez('bienvenida_cuenta')
  }, [session])
  // el Escape de abajo se registra una sola vez: lee la sesión de acá, no de su cierre
  const conSesion = useRef(false)
  conSesion.current = session !== null

  const entrarConGoogle = (desdePaso: 1 | 3) => {
    // el script de Umami manda con `keepalive`: el evento llega aunque la página se vaya
    Analytics.evento('bienvenida_google', { paso: desdePaso })
    void Auth.entrarConGoogle()
  }

  const contada = useRef(false) // el Enter del campo puede llegar dos veces antes del render
  const start = async (conNombre: boolean, cuentaExistente = false) => {
    if (!contada.current) {
      contada.current = true
      Analytics.evento('bienvenida_lista', {
        plan: planId,
        cuenta: session ? (cuentaExistente ? 'existente' : 'nueva') : 'sin',
      })
    }
    setEntrando(true)
    const perfil = session
      ? new Perfil(
          nombreGoogle,
          metaGoogle?.avatar_url ? await Foto.desdeUrl(metaGoogle.avatar_url) : '',
        )
      : new Perfil(conNombre ? name.trim() : '', '')
    if (planId === PlanActivo.id()) {
      store.setPerfil(perfil)
      onClose()
    } else {
      // eligió otra carrera: recargamos en ese plan con este perfil
      PlanActivo.cambiarA(planId, perfil, true)
    }
  }

  // Volvió de Google con la cuenta: primero se busca su progreso. Si lo tenía, la
  // sincronización lo baja y recarga (esta pantalla ni llega a verse de nuevo); si
  // ya estaba acá (la cuenta no tenía nombre guardado), se entra directo; si la
  // cuenta es nueva, se sigue a elegir la carrera.
  const resuelto = useRef(false)
  const buscando = session !== null && !resuelto.current && (sync === 'off' || sync === 'consentimiento')
  useEffect(() => {
    if (!session || resuelto.current) return
    if (sync === 'off' || sync === 'consentimiento' || sync === 'conflicto') return
    resuelto.current = true
    if (RemoteData.local().hayProgreso) void start(true, true)
    else setPaso(2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, sync])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Escape sale de la bienvenida: se marca el perfil como visto (vacío) para
      // no volver a preguntar en cada visita.
      if (e.key === 'Escape') {
        Analytics.evento('bienvenida_lista', {
          plan: PlanActivo.id(),
          cuenta: conSesion.current ? 'nueva' : 'sin',
          escape: true,
        })
        store.setPerfil(new Perfil('', ''))
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const nombreCorto = name.trim().split(/\s+/)[0]

  return (
    <div className="welcome">
      {/* El escenario: el diseño está compuesto en 1200×700 con el naipe a 58px de
          SU borde, no del borde de la ventana. Metiendo los dos adentro de una caja
          de ese tamaño, la relación entre el árbol y el naipe se mantiene igual en
          cualquier pantalla; lo que sobra queda como papel a los costados. */}
      <div className="w-escena">
        <ArbolFondo />
        <div className="welcome-card">
        <div className="w-pasos" role="progressbar" aria-valuenow={paso} aria-valuemin={1} aria-valuemax={3}>
          {([1, 2, 3] as const).map((n) => (
            <span key={n} className={'w-paso' + (n === paso ? ' on' : n < paso ? ' hecho' : '')} />
          ))}
        </div>

        {buscando && (
          <div className="w-buscando" role="status">
            <span className="w-logo">
              <Logo size={52} />
            </span>
            <h1 className="w-tit">¡Hola{nombreGoogle ? `, ${nombreGoogle.split(/\s+/)[0]}` : ''}!</h1>
            <p className="w-tag">Buscando tu progreso…</p>
          </div>
        )}

        {!buscando && paso === 1 && (
          <>
            {invitado && authHabilitado && !session && (
              <p className="w-invitado" role="status">
                <b>Te invitaron a ser amigos</b>
                Entrá con Google para mandarle la solicitud y ver qué materias pueden cursar juntos.
              </p>
            )}
            {enApp && (
              <div className="w-afuera" role="note">
                <b>Estás en el navegador de {enApp.nombre}</b>
                <span>
                  Para instalarla, <ComoAbrirAfuera en={enApp} />.
                  {authHabilitado && ` Sin cuenta, lo que marques acá queda solo en ${enApp.nombre}.`}
                </span>
                <BotonAfuera en={enApp} desde="bienvenida" className="btn ghost w-afuera-btn" />
              </div>
            )}
            <span className="w-logo">
              <Logo size={52} />
            </span>
            <h1 className="w-brand">¿Cuánto me falta?</h1>
            <p className="w-tag">El avance de tu carrera, de un vistazo.</p>

            {/* invitado, la lista de qué hace la app se va: en el celu empujaba el botón
                de Google fuera de la pantalla, y ese botón es a lo que vino. Con el aviso
                de la app pasa lo mismo (medido a 390×664: Google quedaba tapado por
                "Empezar sin cuenta", los dos pegados al pie), y quien viene de un posteo
                ya sabe qué hace la app. */}
            {!(invitado && authHabilitado && !session) && !enApp && <div className="w-features">
              {FEATURES.map(({ Icon, t }) => (
                <div className="w-feat" key={t}>
                  <span className="w-feat-ic">
                    <Icon />
                  </span>
                  <span className="w-feat-tx">
                    <b>{t}</b>
                  </span>
                </div>
              ))}
            </div>}

            {authHabilitado && !session ? (
              <>
                <button className="btn w-go gbtn w-cuenta" onClick={() => entrarConGoogle(1)}>
                  <GoogleG />
                  Entrar con Google
                </button>
                <p className="w-priv">
                  {invitado
                    ? 'Para tener amigos hace falta la cuenta. Si ya la usaste, seguís donde lo dejaste.'
                    : 'Si ya la usaste, seguís donde lo dejaste: tu carrera y tus materias.'}
                </p>
                <button
                  className="btn ghost w-go w-sin"
                  onClick={() => {
                    Analytics.evento('bienvenida_sin_cuenta')
                    setPaso(2)
                  }}
                >
                  {invitado ? 'Ahora no, empezar sin cuenta' : 'Empezar sin cuenta'}
                </button>
                <p className="acct-hint w-legal">
                  Al entrar aceptás los{' '}
                  <a href="/terminos.html" target="_blank" rel="noopener noreferrer">
                    Términos
                  </a>{' '}
                  y la{' '}
                  <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">
                    Privacidad
                  </a>
                  .
                </p>
              </>
            ) : (
              <button className="btn w-go" onClick={() => setPaso(2)}>
                Empezar
              </button>
            )}
          </>
        )}

        {!buscando && paso === 2 && (
          <>
            <h1 className="w-tit">¿Qué estás estudiando?</h1>

            <div className="w-planes">
              {porFacultad(PLANES).map((g, _i, grupos) => (
                <div key={g.facultad} className="w-fac" role="group" aria-label={g.facultad}>
                  {grupos.length > 1 && (
                    <div className="w-fac-tit" aria-hidden="true">
                      {g.facultad}
                    </div>
                  )}
                  {g.planes.map((p) => {
                    const sel = p.id === planId
                    const anios = Math.max(...p.materias.map((m) => m.anio))
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={'w-plan' + (sel ? ' sel' : '')}
                        aria-pressed={sel}
                        onClick={() => setPlanId(p.id)}
                      >
                        <span className="w-plan-dot">{sel && <Check />}</span>
                        <span className="w-plan-tx">
                          <span className="w-plan-nom">{p.carrera}</span>
                          <span className="w-plan-meta">
                            {nombreUniversidad(p.universidad)} · Plan {p.codigo} — {p.anio}
                          </span>
                          {/* El tamaño del plan solo cuando está elegida: en todas a la
                              vez sería ruido, y acá contesta "¿es esta?" antes de entrar. */}
                          {sel && (
                            <span className="w-plan-chips">
                              <span className="w-chip">{plural(p.materias.length, 'materia', 'materias')}</span>
                              <span className="w-chip">{plural(anios, 'año', 'años')}</span>
                              <span className="w-chip">{plural(p.titulos.length, 'título', 'títulos')}</span>
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>

            {session ? (
              // con la cuenta, el nombre ya viene de Google: no hace falta el paso 3
              <button className="btn w-go" disabled={entrando} onClick={() => void start(true)}>
                {entrando ? 'Entrando…' : 'Empezá'}
              </button>
            ) : (
              <button className="btn w-go" onClick={() => setPaso(3)}>
                Seguir
              </button>
            )}
            {!session && (
              <button className="lnk w-back" onClick={() => setPaso(1)}>
                ← Volver
              </button>
            )}
          </>
        )}

        {!buscando && paso === 3 && (
          <>
            <h1 className="w-tit">¿Cómo te llamás?</h1>

            {session ? (
              <div className="w-hola">
                {metaGoogle?.avatar_url && (
                  <img className="acct-pic" src={metaGoogle.avatar_url} alt="" referrerPolicy="no-referrer" />
                )}
                <span>
                  ¡Hola, <b>{nombreGoogle || session.user.email}</b>!
                </span>
              </div>
            ) : (
              <input
                id="w-name"
                className="w-name"
                type="text"
                placeholder="Tu nombre"
                maxLength={40}
                value={name}
                autoFocus={!tactil()}
                enterKeyHint={tactil() ? 'done' : 'go'}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    if (tactil()) e.currentTarget.blur()
                    else void start(true)
                  }
                }}
              />
            )}

            <button className="btn w-go" disabled={entrando} onClick={() => void start(true)}>
              {entrando ? 'Entrando…' : nombreCorto && !session ? `Empezá, ${nombreCorto}` : 'Empezá'}
            </button>

            {authHabilitado && !session && (
              <>
                <div className="w-o">
                  <span />
                  <em>o</em>
                  <span />
                </div>
                <div className="w-google">
                  <button className="btn ghost gbtn" onClick={() => entrarConGoogle(3)}>
                    <GoogleG />
                    Entrar con Google y sincronizar
                  </button>
                  <p className="acct-hint">
                    Al entrar aceptás los{' '}
                    <a href="/terminos.html" target="_blank" rel="noopener noreferrer">
                      Términos
                    </a>{' '}
                    y la{' '}
                    <a href="/privacidad.html" target="_blank" rel="noopener noreferrer">
                      Privacidad
                    </a>
                    .
                  </p>
                </div>
              </>
            )}

            <div className="w-pie">
              <button className="lnk w-back" onClick={() => setPaso(2)}>
                ← Volver
              </button>
              {!session && (
                <button className="lnk w-skip" disabled={entrando} onClick={() => void start(false)}>
                  Entrar sin nombre
                </button>
              )}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  )
}
