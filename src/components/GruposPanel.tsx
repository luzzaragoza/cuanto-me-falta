import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSession, Auth } from '../state/auth'
import { Grupos, useGrupos, type Grupo } from '../state/grupos'
import { useDB } from '../state/store'
import {
  MAX_NOMBRE,
  enComun,
  formatoCodigo,
  haceCuanto,
  linkDeInvitacion,
  normalizarCodigo,
  textoUbicacion,
  ubicador,
  type FilaComun,
} from '../lib/grupos'
import { PLANES } from '../data/planes'
import { PlanActivo } from '../state/planActivo'
import { plan as miPlan } from '../domain/Plan'
import { useExitAnimation } from '../hooks/useExitAnimation'
import { useConfirmar } from './Confirmar'
import { GoogleG } from './AccountBox'
import { toast } from '../lib/toast'
import { Analytics } from '../lib/analytics'

const base = import.meta.env.BASE_URL

/** Cada cuánto se relee el grupo mientras el panel está abierto (y la pestaña visible). */
const REFRESCO_MS = 30_000

type Vista =
  | { tipo: 'inicio' }
  | { tipo: 'crear' }
  | { tipo: 'unirse' }
  | { tipo: 'grupo'; id: string }

interface Props {
  /** Código que llegó por un link de invitación (`#grupo=…`), si hay. */
  invitacion: string | null
  onInvitacionUsada: () => void
  onClose: () => void
  /** Abre el panel directo en este grupo (al volver del árbol). */
  grupoInicial?: string | null
  /** Ver una materia en el árbol. El árbol dibuja TU plan: solo se ofrece para las que están en él. */
  onVerArbol?: (cod: string, grupoId: string) => void
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

/** Año y cuatrimestre de cada materia, mirados desde tu plan (ver `ubicador`). */
const ubicar = ubicador(PLANES, PlanActivo.id())

/** ¿Se puede mostrar en el árbol? Tiene que estar en tu plan activo (misma universidad). */
const enMiPlan = (f: FilaComun): boolean =>
  f.clave === `${miPlan.def.universidad}:${f.cod}` && miPlan.materia(f.cod) !== undefined

const ArbolIco = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="5" rx="1.2" />
    <rect x="3" y="16" width="6" height="5" rx="1.2" />
    <rect x="15" y="16" width="6" height="5" rx="1.2" />
    <path d="M12 8v3M6 16v-2.5h12V16" />
  </svg>
)

/** Lo que se comparte, dicho igual en los dos formularios. Es el consentimiento. */
function QueSeComparte() {
  return (
    <p className="gr-aviso">
      Las otras personas del grupo van a ver <b>tu nombre, tu carrera y las materias que
      tenés disponibles para cursar</b>. No ven tus notas ni el resto de tu avance. Si salís
      del grupo, tu lista se borra. Más detalle en la{' '}
      <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
        Política de Privacidad
      </a>
      .
    </p>
  )
}

/** Drawer de "Cursar en grupo": tus grupos, crear, unirse, y lo que tienen en común. */
export function GruposPanel({
  invitacion,
  onInvitacionUsada,
  onClose,
  grupoInicial,
  onVerArbol,
}: Props) {
  const session = useSession()
  const { grupos, cargando, error } = useGrupos()
  const { closing, requestClose, onExitEnd } = useExitAnimation(onClose)
  const { pedir, dialogo } = useConfirmar()
  const [vista, setVista] = useState<Vista>(() =>
    invitacion
      ? { tipo: 'unirse' }
      : grupoInicial
        ? { tipo: 'grupo', id: grupoInicial }
        : { tipo: 'inicio' },
  )

  // al abrir y cada tanto: las listas de las demás cambian cuando ellas marcan algo
  useEffect(() => {
    if (!session) return
    void Grupos.cargar()
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void Grupos.cargar()
    }, REFRESCO_MS)
    return () => window.clearInterval(t)
  }, [session])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose])

  // si el grupo abierto deja de existir (saliste), se vuelve al inicio
  const abierto = vista.tipo === 'grupo' ? grupos?.find((g) => g.id === vista.id) : undefined
  useEffect(() => {
    if (vista.tipo === 'grupo' && grupos && !abierto) setVista({ tipo: 'inicio' })
  }, [vista, grupos, abierto])

  const volver = vista.tipo !== 'inicio' ? () => setVista({ tipo: 'inicio' }) : null

  let titulo = 'Cursar en grupo'
  let bajada = 'Armá un grupo y mirá qué materias pueden cursar en común.'
  if (vista.tipo === 'crear') {
    titulo = 'Crear un grupo'
    bajada = 'Después te damos un link para que se sume el resto.'
  } else if (vista.tipo === 'unirse') {
    titulo = 'Sumarme a un grupo'
    bajada = 'Con el código o el link que te pasaron.'
  } else if (abierto) {
    titulo = abierto.nombre
    bajada = `${abierto.miembros.length} ${plural(abierto.miembros.length, 'persona', 'personas')}`
  }

  return (
    <div
      className={`drawer-wrap${closing ? ' closing' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      <aside className="drawer gr" onAnimationEnd={onExitEnd} aria-label="Cursar en grupo">
        <div className="drawer-head">
          {volver && (
            <button className="gr-volver" type="button" onClick={volver} aria-label="Volver">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            </button>
          )}
          <div>
            <h2>{titulo}</h2>
            <p className="m-desc">{bajada}</p>
          </div>
          <button className="tv-close" type="button" onClick={requestClose} aria-label="Cerrar">
            ×
          </button>
        </div>

        <div className="drawer-body">
          {!session ? (
            <SinCuenta invitacion={invitacion} />
          ) : vista.tipo === 'crear' ? (
            <FormCrear onListo={(id) => setVista({ tipo: 'grupo', id })} />
          ) : vista.tipo === 'unirse' ? (
            <FormUnirse
              invitacion={invitacion}
              onListo={(id) => {
                onInvitacionUsada()
                setVista({ tipo: 'grupo', id })
              }}
            />
          ) : abierto ? (
            <DetalleGrupo
              grupo={abierto}
              yo={session.user.id}
              onVerArbol={onVerArbol && ((cod) => onVerArbol(cod, abierto.id))}
              onSalir={() =>
                pedir({
                  titulo: `¿Salir de “${abierto.nombre}”?`,
                  texto:
                    'Tu lista de materias se borra del grupo y dejás de ver la del resto. ' +
                    'Podés volver a sumarte con el mismo link.',
                  confirmar: 'Salir del grupo',
                  peligro: true,
                  onSi: () => {
                    void Grupos.salir(abierto.id).then((err) => {
                      if (err) toast.show(err, 'warn')
                      else toast.show('Saliste del grupo.')
                    })
                  },
                })
              }
            />
          ) : (
            <Inicio
              grupos={grupos}
              cargando={cargando}
              error={error}
              yo={session.user.id}
              onAbrir={(id) => setVista({ tipo: 'grupo', id })}
              onCrear={() => setVista({ tipo: 'crear' })}
              onUnirse={() => setVista({ tipo: 'unirse' })}
            />
          )}
        </div>
      </aside>
      {dialogo}
    </div>
  )
}

// ── Sin cuenta ─────────────────────────────────────────────────────────────

function SinCuenta({ invitacion }: { invitacion: string | null }) {
  const [yendo, setYendo] = useState(false)
  return (
    <div className="gr-vacio">
      <p>
        {invitacion
          ? 'Te invitaron a un grupo. Para sumarte, entrá con tu cuenta de Google: así tu lista se mantiene al día sola cuando marcás materias, y la del resto también.'
          : 'Para armar un grupo hace falta entrar con tu cuenta de Google: así la lista de cada persona se mantiene al día sola cuando marca materias.'}
      </p>
      <button
        className="btn gbtn"
        disabled={yendo}
        onClick={() => {
          setYendo(true)
          void Auth.entrarConGoogle()
        }}
      >
        <GoogleG />
        {yendo ? 'Abriendo Google…' : 'Entrar con Google'}
      </button>
    </div>
  )
}

// ── Inicio: tus grupos ─────────────────────────────────────────────────────

function Inicio(props: {
  grupos: Grupo[] | null
  cargando: boolean
  error: string | null
  yo: string
  onAbrir: (id: string) => void
  onCrear: () => void
  onUnirse: () => void
}) {
  const { grupos, cargando, error, yo } = props
  return (
    <>
      {error && <p className="gr-error">{error}</p>}
      {grupos === null && cargando && <p className="gr-cargando">Buscando tus grupos…</p>}

      {grupos && grupos.length > 0 && (
        <ul className="gr-lista">
          {grupos.map((g) => {
            const juntas = enComun(g.miembros, yo, ubicar).filter((f) => f.conmigo).length
            return (
              <li key={g.id}>
                <button type="button" className="gr-card" onClick={() => props.onAbrir(g.id)}>
                  <span className="gr-card-tx">
                    <b>{g.nombre}</b>
                    <small>
                      {g.miembros.map((m) => (m.userId === yo ? 'vos' : m.nombre)).join(', ')}
                    </small>
                  </span>
                  <span className={'gr-card-n' + (juntas ? '' : ' cero')}>
                    <b>{juntas}</b>
                    en común
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {grupos && grupos.length === 0 && (
        <div className="gr-vacio">
          <p>
            Todavía no estás en ningún grupo. Creá uno y pasá el link, o sumate con el código
            que te mandaron.
          </p>
        </div>
      )}

      <div className="gr-acciones">
        <button className="btn" type="button" onClick={props.onCrear}>
          Crear un grupo
        </button>
        <button className="btn ghost" type="button" onClick={props.onUnirse}>
          Tengo un código
        </button>
      </div>
    </>
  )
}

// ── Formularios ────────────────────────────────────────────────────────────

/** Tu nombre en el grupo: arranca con el del perfil, pero podés ponerte otro. */
function useMiNombre(): [string, (v: string) => void] {
  const db = useDB()
  return useState(() => (db.profile?.name ?? '').trim().slice(0, MAX_NOMBRE))
}

function FormCrear({ onListo }: { onListo: (id: string) => void }) {
  const [nombre, setNombre] = useState('')
  const [miNombre, setMiNombre] = useMiNombre()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ok = nombre.trim().length > 0 && miNombre.trim().length > 0

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!ok || enviando) return
    setEnviando(true)
    setError(null)
    const r = await Grupos.crear(nombre, miNombre)
    setEnviando(false)
    if (!r.ok) return setError(r.error)
    Analytics.evento('grupo_creado')
    onListo(r.grupoId)
  }

  return (
    <form className="gr-form" onSubmit={enviar}>
      <label className="flabel" htmlFor="gr-nombre">
        Nombre del grupo
      </label>
      <input
        id="gr-nombre"
        className="gr-input"
        type="text"
        placeholder="Las de Sistemas"
        maxLength={MAX_NOMBRE}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        autoFocus
      />
      <label className="flabel" htmlFor="gr-yo">
        Cómo te van a ver
      </label>
      <input
        id="gr-yo"
        className="gr-input"
        type="text"
        placeholder="Tu nombre"
        maxLength={MAX_NOMBRE}
        value={miNombre}
        onChange={(e) => setMiNombre(e.target.value)}
      />
      <QueSeComparte />
      {error && <p className="gr-error">{error}</p>}
      <button className="btn gr-submit" type="submit" disabled={!ok || enviando}>
        {enviando ? 'Creando…' : 'Crear y compartir mi lista'}
      </button>
    </form>
  )
}

function FormUnirse({
  invitacion,
  onListo,
}: {
  invitacion: string | null
  onListo: (id: string) => void
}) {
  const [codigo, setCodigo] = useState(() => (invitacion ? formatoCodigo(invitacion) : ''))
  const [miNombre, setMiNombre] = useMiNombre()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const normal = normalizarCodigo(codigo)
  const ok = normal !== null && miNombre.trim().length > 0

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!normal) return setError('El código tiene 8 letras y números, como ABCD-2345.')
    if (!ok || enviando) return
    setEnviando(true)
    setError(null)
    const r = await Grupos.unirse(normal, miNombre)
    setEnviando(false)
    if (!r.ok) return setError(r.error)
    Analytics.evento('grupo_unido')
    onListo(r.grupoId)
  }

  return (
    <form className="gr-form" onSubmit={enviar}>
      <label className="flabel" htmlFor="gr-codigo">
        Código del grupo
      </label>
      <input
        id="gr-codigo"
        className="gr-input gr-codigo"
        type="text"
        placeholder="ABCD-2345"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        autoFocus={!invitacion}
      />
      <label className="flabel" htmlFor="gr-yo">
        Cómo te van a ver
      </label>
      <input
        id="gr-yo"
        className="gr-input"
        type="text"
        placeholder="Tu nombre"
        maxLength={MAX_NOMBRE}
        value={miNombre}
        onChange={(e) => setMiNombre(e.target.value)}
        autoFocus={!!invitacion && !miNombre}
      />
      <QueSeComparte />
      {error && <p className="gr-error">{error}</p>}
      <button className="btn gr-submit" type="submit" disabled={!ok || enviando}>
        {enviando ? 'Sumándote…' : 'Sumarme y compartir mi lista'}
      </button>
    </form>
  )
}

// ── El grupo ───────────────────────────────────────────────────────────────

function Personas({ fila, yo }: { fila: FilaComun; yo: string }) {
  return (
    <span className="gr-quienes">
      {fila.quienes.map((m) => (
        <span key={m.userId} className={'gr-chip' + (m.userId === yo ? ' yo' : '')}>
          {m.userId === yo ? 'vos' : m.nombre}
        </span>
      ))}
    </span>
  )
}

function Seccion({
  titulo,
  filas,
  yo,
  conNombres,
  onVerArbol,
}: {
  titulo: string
  filas: FilaComun[]
  yo: string
  conNombres: boolean
  onVerArbol?: (cod: string) => void
}) {
  if (!filas.length) return null
  return (
    <section className="gr-sec">
      <h3>
        {titulo} <span className="gr-sec-n">{filas.length}</span>
      </h3>
      <ul className="gr-mats">
        {filas.map((f) => (
          <li key={f.clave} className={'gr-mat' + (f.conmigo ? ' conmigo' : '')}>
            <span className="gr-mat-fila">
              <span className="gr-mat-tx">
                <span className="gr-mat-nom">{f.nombre}</span>
                <span className="gr-mat-meta">
                  {f.ubicacion && <span className="gr-mat-ubic">{textoUbicacion(f.ubicacion)}</span>}
                  <code className="gr-mat-cod">{f.cod}</code>
                </span>
              </span>
              {onVerArbol && enMiPlan(f) && (
                <button
                  className="gr-arbol"
                  type="button"
                  title="Ver en el árbol"
                  aria-label={`Ver ${f.nombre} en el árbol de correlativas`}
                  onClick={() => onVerArbol(f.cod)}
                >
                  <ArbolIco />
                </button>
              )}
            </span>
            {conNombres && <Personas fila={f} yo={yo} />}
          </li>
        ))}
      </ul>
    </section>
  )
}

function DetalleGrupo({
  grupo,
  yo,
  onSalir,
  onVerArbol,
}: {
  grupo: Grupo
  yo: string
  onSalir: () => void
  onVerArbol?: (cod: string) => void
}) {
  const filas = useMemo(() => enComun(grupo.miembros, yo, ubicar), [grupo.miembros, yo])
  const n = grupo.miembros.length
  const link = linkDeInvitacion(grupo.codigo, location.origin + base)
  const todas = n >= 2 ? filas.filter((f) => f.quienes.length === n) : []
  const conmigo = filas.filter((f) => f.conmigo && f.quienes.length < n)
  const otras = filas.filter((f) => !f.conmigo && f.quienes.length < n)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.show('Link copiado. Pasáselo a quien quieras sumar.')
      Analytics.evento('grupo_link_copiado')
    } catch {
      toast.show(`No pude copiarlo. El código es ${formatoCodigo(grupo.codigo)}.`, 'warn')
    }
  }
  const compartir = async () => {
    try {
      await navigator.share({
        title: '¿Cuánto me falta?',
        text: `Sumate a “${grupo.nombre}” para ver qué materias podemos cursar en común:`,
        url: link,
      })
      Analytics.evento('grupo_link_compartido')
    } catch {
      /* canceló el menú de compartir: no es un error */
    }
  }
  const puedeCompartir = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <>
      <div className="gr-invita">
        <div className="gr-invita-tx">
          <small>Código para sumarse</small>
          <code>{formatoCodigo(grupo.codigo)}</code>
        </div>
        <div className="gr-invita-btns">
          {puedeCompartir && (
            <button className="btn" type="button" onClick={() => void compartir()}>
              Invitar
            </button>
          )}
          <button
            className={'btn' + (puedeCompartir ? ' ghost' : '')}
            type="button"
            onClick={() => void copiar()}
          >
            Copiar link
          </button>
        </div>
      </div>

      {n < 2 ? (
        <div className="gr-vacio">
          <p>
            Por ahora no hay nadie más en el grupo. Mandá el link: apenas se sume alguien, acá
            aparecen las materias que pueden cursar en común.
          </p>
        </div>
      ) : filas.length === 0 ? (
        <div className="gr-vacio">
          <p>
            Por ahora no tienen ninguna materia disponible en común. Cuando alguien avance, la
            lista se actualiza sola.
          </p>
        </div>
      ) : (
        <>
          <Seccion
            titulo="Todo el grupo puede cursarlas"
            filas={todas}
            yo={yo}
            conNombres={false}
            onVerArbol={onVerArbol}
          />
          <Seccion titulo="Vos y alguien más" filas={conmigo} yo={yo} conNombres onVerArbol={onVerArbol} />
          <Seccion
            titulo="Entre otras personas del grupo"
            filas={otras}
            yo={yo}
            conNombres
            onVerArbol={onVerArbol}
          />
        </>
      )}

      <section className="gr-sec">
        <h3>Quiénes están</h3>
        <ul className="gr-personas">
          {grupo.miembros.map((m) => (
            <li key={m.userId}>
              <span className="gr-ini" aria-hidden="true">
                {(m.nombre.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span className="gr-persona-tx">
                <b>{m.userId === yo ? `${m.nombre} (vos)` : m.nombre}</b>
                <small>
                  {[
                    m.carreras,
                    `${m.disponibles.length} ${plural(m.disponibles.length, 'disponible', 'disponibles')}`,
                    m.actualizadoAt && `actualizado ${haceCuanto(m.actualizadoAt)}`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <button className="lnk gr-salir" type="button" onClick={onSalir}>
        Salir del grupo
      </button>
    </>
  )
}
