import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSession, Auth } from '../state/auth'
import { Grupos, useGrupos, type Grupo } from '../state/grupos'
import { Amigos, useAmigos } from '../state/amigos'
import { compararConAmigo, linkDeAmistad, type Amigo, type FilaAmigo } from '../lib/amigos'
import { Packs, usePacks } from '../state/packs'
import { textoPeriodo } from '../lib/packs'
import { FotoPersona } from './FotoPersona'
import { PackBloque } from './PackBloque'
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
  type Invitacion,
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
  | { tipo: 'invitarAmigo' }
  | { tipo: 'agregarAmigo' }
  | { tipo: 'amigo'; id: string }

/** Adónde vuelve el panel al cerrar el árbol. */
export interface Vuelta {
  tipo: 'grupo' | 'amigo'
  id: string
}

interface Props {
  /** Código que llegó por un link (`#grupo=…` o `#amigo=…`), si hay. */
  invitacion: Invitacion | null
  onInvitacionUsada: () => void
  onClose: () => void
  /** Abre el panel directo en este grupo o amigo (al volver del árbol). */
  vueltaInicial?: Vuelta | null
  /** Ver una materia en el árbol. El árbol dibuja TU plan: solo se ofrece para las que están en él. */
  onVerArbol?: (cod: string, vuelta: Vuelta) => void
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

/** Año y cuatrimestre de cada materia, mirados desde tu plan (ver `ubicador`). */
const ubicar = ubicador(PLANES, PlanActivo.id())

/** ¿Se puede mostrar en el árbol? Tiene que estar en tu plan activo (misma universidad). */
const enMiPlan = (f: { clave: string; cod: string }): boolean =>
  f.clave === `${miPlan.def.universidad}:${f.cod}` && miPlan.materia(f.cod) !== undefined

const ArbolIco = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="5" rx="1.2" />
    <rect x="3" y="16" width="6" height="5" rx="1.2" />
    <rect x="15" y="16" width="6" height="5" rx="1.2" />
    <path d="M12 8v3M6 16v-2.5h12V16" />
  </svg>
)

/** Lo que se comparte, dicho igual en cada formulario. Es el consentimiento. */
function QueSeComparte({ amigos = false }: { amigos?: boolean }) {
  return (
    <p className="gr-aviso">
      {amigos
        ? 'Si te acepta, se ven el nombre, el mail, la foto de Google, la carrera y las materias disponibles. Nada más.'
        : 'El grupo ve tu nombre, tu foto de Google, tu carrera y tus materias disponibles. Nada más.'}{' '}
      <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
        Privacidad
      </a>
    </p>
  )
}

/** Drawer de "Amigos y grupos": tus amigos, tus grupos, y lo que pueden cursar juntos. */
export function GruposPanel({
  invitacion,
  onInvitacionUsada,
  onClose,
  vueltaInicial,
  onVerArbol,
}: Props) {
  const session = useSession()
  const { grupos, fotos, cargando, error } = useGrupos()
  const amigos = useAmigos()
  const { closing, requestClose, onExitEnd } = useExitAnimation(onClose)
  const { pedir, dialogo } = useConfirmar()
  const [vista, setVista] = useState<Vista>(() =>
    invitacion
      ? { tipo: invitacion.tipo === 'amigo' ? 'agregarAmigo' : 'unirse' }
      : vueltaInicial
        ? { tipo: vueltaInicial.tipo, id: vueltaInicial.id }
        : { tipo: 'inicio' },
  )

  // al abrir y cada tanto: las listas de las demás cambian cuando ellas marcan algo
  useEffect(() => {
    if (!session) return
    void Grupos.cargar()
    void Amigos.cargar()
    void Packs.cargar()
    const t = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void Grupos.cargar()
      void Amigos.cargar()
      void Packs.cargar()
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
  // ídem con un amigo: si lo quitaste (o te quitó), se vuelve al inicio
  const amigo =
    vista.tipo === 'amigo'
      ? amigos.amigos?.find((a) => a.userId === vista.id && a.estado === 'amigo')
      : undefined
  useEffect(() => {
    if (vista.tipo === 'amigo' && amigos.amigos && !amigo) setVista({ tipo: 'inicio' })
  }, [vista, amigos.amigos, amigo])

  /** El mail de tus amigos aceptados, para mostrarlo también en los grupos. */
  const mails = useMemo(
    () =>
      new Map(
        (amigos.amigos ?? [])
          .filter((a) => a.estado === 'amigo' && a.email)
          .map((a) => [a.userId, a.email as string]),
      ),
    [amigos.amigos],
  )

  const volver = vista.tipo !== 'inicio' ? () => setVista({ tipo: 'inicio' }) : null

  let titulo = 'Amigos y grupos'
  let bajada = ''
  if (vista.tipo === 'crear') {
    titulo = 'Crear un grupo'
  } else if (vista.tipo === 'unirse') {
    titulo = 'Sumarme a un grupo'
  } else if (vista.tipo === 'invitarAmigo') {
    titulo = 'Invitar a un amigo'
  } else if (vista.tipo === 'agregarAmigo') {
    titulo = 'Agregar un amigo'
  } else if (amigo) {
    titulo = amigo.nombre
    bajada = amigo.email ?? ''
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
      <aside className="drawer gr" onAnimationEnd={onExitEnd} aria-label="Amigos y grupos">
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
            {bajada && <p className="m-desc">{bajada}</p>}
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
          ) : vista.tipo === 'invitarAmigo' ? (
            <InvitarAmigo codigo={amigos.codigo} pedir={pedir} />
          ) : vista.tipo === 'agregarAmigo' ? (
            <FormAgregarAmigo
              invitacion={invitacion?.tipo === 'amigo' ? invitacion.codigo : null}
              onListo={() => {
                onInvitacionUsada()
                setVista({ tipo: 'inicio' })
              }}
            />
          ) : amigo ? (
            <DetalleAmigo
              amigo={amigo}
              onVerArbol={onVerArbol && ((cod) => onVerArbol(cod, { tipo: 'amigo', id: amigo.userId }))}
              onQuitar={() =>
                pedir({
                  titulo: `¿Quitar a ${amigo.nombre} de tus amigos?`,
                  texto: 'Dejan de verse las listas y el mail.',
                  confirmar: 'Quitar',
                  peligro: true,
                  onSi: () => {
                    void Amigos.quitar(amigo.userId).then((err) => {
                      if (err) toast.show(err, 'warn')
                    })
                  },
                })
              }
            />
          ) : vista.tipo === 'unirse' ? (
            <FormUnirse
              invitacion={invitacion?.tipo === 'grupo' ? invitacion.codigo : null}
              onListo={(id) => {
                onInvitacionUsada()
                setVista({ tipo: 'grupo', id })
              }}
            />
          ) : abierto ? (
            <DetalleGrupo
              grupo={abierto}
              yo={session.user.id}
              mails={mails}
              fotos={fotos}
              onVerArbol={onVerArbol && ((cod) => onVerArbol(cod, { tipo: 'grupo', id: abierto.id }))}
              onSalir={() =>
                pedir({
                  titulo: `¿Salir de “${abierto.nombre}”?`,
                  texto: 'Tu lista se borra del grupo.',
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
            <>
              <InicioAmigos
                amigos={amigos.amigos}
                error={amigos.error}
                onAbrir={(id) => setVista({ tipo: 'amigo', id })}
                onInvitar={() => setVista({ tipo: 'invitarAmigo' })}
                onAgregar={() => setVista({ tipo: 'agregarAmigo' })}
              />
              <PackBloque amigos={amigos.amigos ?? []} />
              <Inicio
                grupos={grupos}
                cargando={cargando}
                error={error}
                yo={session.user.id}
                onAbrir={(id) => setVista({ tipo: 'grupo', id })}
                onCrear={() => setVista({ tipo: 'crear' })}
                onUnirse={() => setVista({ tipo: 'unirse' })}
              />
            </>
          )}
        </div>
      </aside>
      {dialogo}
    </div>
  )
}

// ── Sin cuenta ─────────────────────────────────────────────────────────────

function SinCuenta({ invitacion }: { invitacion: Invitacion | null }) {
  const [yendo, setYendo] = useState(false)
  return (
    <div className="gr-vacio">
      <p>
        {invitacion?.tipo === 'amigo'
          ? 'Te pasaron un código de amigo. Entrá para agregarlo.'
          : invitacion
            ? 'Te invitaron a un grupo. Entrá para sumarte.'
            : 'Entrá con tu cuenta para sumar amigos y armar grupos.'}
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
    <section className="gr-bloque">
      <h3 className="gr-bloque-t">Grupos</h3>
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
          <p>Todavía no estás en ningún grupo.</p>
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
    </section>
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
        Tu nombre en el grupo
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
        {enviando ? 'Creando…' : 'Crear grupo'}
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
        Tu nombre en el grupo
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
        {enviando ? 'Sumándote…' : 'Sumarme'}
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
  mails,
  fotos,
  onSalir,
  onVerArbol,
}: {
  grupo: Grupo
  yo: string
  /** el mail de quienes además son tus amigos (a los demás no se les ve) */
  mails: ReadonlyMap<string, string>
  /** la foto de Google de cada integrante, si la tiene */
  fotos: ReadonlyMap<string, string>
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
      toast.show('Link copiado')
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
          <small>Código</small>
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
          <p>Todavía no se sumó nadie.</p>
        </div>
      ) : filas.length === 0 ? (
        <div className="gr-vacio">
          <p>No tienen materias en común por ahora.</p>
        </div>
      ) : (
        <>
          <Seccion
            titulo="Todo el grupo"
            filas={todas}
            yo={yo}
            conNombres={false}
            onVerArbol={onVerArbol}
          />
          <Seccion titulo="Vos y alguien más" filas={conmigo} yo={yo} conNombres onVerArbol={onVerArbol} />
          <Seccion
            titulo="Entre otras personas"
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
              <FotoPersona className="gr-ini" nombre={m.nombre} foto={fotos.get(m.userId)} una />
              <span className="gr-persona-tx">
                <b>{m.userId === yo ? `${m.nombre} (vos)` : m.nombre}</b>
                {mails.get(m.userId) && <small className="gr-mail">{mails.get(m.userId)}</small>}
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

// ── Amigos ─────────────────────────────────────────────────────────────────

function InicioAmigos(props: {
  amigos: Amigo[] | null
  error: string | null
  onAbrir: (id: string) => void
  onInvitar: () => void
  onAgregar: () => void
}) {
  const { amigos, error } = props
  const [ocupado, setOcupado] = useState<string | null>(null)
  const mias = useMiLista()
  const recibidas = (amigos ?? []).filter((a) => a.estado === 'recibida')
  const aceptados = (amigos ?? []).filter((a) => a.estado === 'amigo')
  const enviadas = (amigos ?? []).filter((a) => a.estado === 'enviada')

  const responder = (a: Amigo, acepta: boolean) => {
    setOcupado(a.userId)
    void Amigos.responder(a.userId, acepta).then((err) => {
      setOcupado(null)
      if (err) toast.show(err, 'warn')
      else if (acepta) Analytics.evento('amigo_aceptado')
    })
  }
  const cancelar = (a: Amigo) => {
    setOcupado(a.userId)
    void Amigos.quitar(a.userId).then((err) => {
      setOcupado(null)
      if (err) toast.show(err, 'warn')
    })
  }

  return (
    <section className="gr-bloque">
      <h3 className="gr-bloque-t">Amigos</h3>
      {error && <p className="gr-error">{error}</p>}

      {recibidas.length > 0 && (
        <ul className="gr-lista">
          {recibidas.map((a) => (
            <li key={a.userId} className="am-solicitud">
              <FotoPersona className="gr-ini" nombre={a.nombre} foto={a.foto} />
              <span className="gr-persona-tx">
                <b>{a.nombre}</b>
                {a.email && <small className="gr-mail">{a.email}</small>}
              </span>
              <span className="am-sol-btns">
                <button
                  className="btn"
                  type="button"
                  disabled={ocupado === a.userId}
                  onClick={() => responder(a, true)}
                >
                  Aceptar
                </button>
                <button
                  className="lnk"
                  type="button"
                  disabled={ocupado === a.userId}
                  onClick={() => responder(a, false)}
                >
                  Rechazar
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {aceptados.length > 0 && (
        <ul className="gr-lista">
          {aceptados.map((a) => {
            const juntos = compararConAmigo(mias, a.disponibles).comunes.length
            return (
              <li key={a.userId}>
                <button type="button" className="gr-card" onClick={() => props.onAbrir(a.userId)}>
                  <FotoPersona className="gr-ini" nombre={a.nombre} foto={a.foto} />
                  <span className="gr-card-tx">
                    <b>{a.nombre}</b>
                    <small>{[a.email, a.carreras].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className={'gr-card-n' + (juntos ? '' : ' cero')}>
                    <b>{juntos}</b>
                    en común
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {enviadas.length > 0 && (
        <ul className="am-enviadas">
          {enviadas.map((a) => (
            <li key={a.userId}>
              <span>
                <b>{a.nombre}</b> · esperando
              </span>
              <button
                className="lnk"
                type="button"
                disabled={ocupado === a.userId}
                onClick={() => cancelar(a)}
              >
                Cancelar
              </button>
            </li>
          ))}
        </ul>
      )}

      {amigos && amigos.length === 0 && (
        <div className="gr-vacio">
          <p>Todavía no agregaste a nadie.</p>
        </div>
      )}

      <div className="gr-acciones">
        <button className="btn" type="button" onClick={props.onInvitar}>
          Invitar a un amigo
        </button>
        <button className="btn ghost" type="button" onClick={props.onAgregar}>
          Tengo un código
        </button>
      </div>
    </section>
  )
}

/** Lo que tus amigos ven de vos ahora; se rearma cuando marcás algo. */
function useMiLista() {
  const db = useDB()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `db` es la señal de que cambió tu avance
  return useMemo(() => Amigos.miLista().disponibles, [db])
}

function InvitarAmigo({
  codigo,
  pedir,
}: {
  codigo: string | null
  pedir: ReturnType<typeof useConfirmar>['pedir']
}) {
  const [miNombre, setMiNombre] = useMiNombre()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!codigo) {
    const ok = miNombre.trim().length > 0
    const sacar = async (e: FormEvent) => {
      e.preventDefault()
      if (!ok || enviando) return
      setEnviando(true)
      setError(null)
      const r = await Amigos.miCodigo(miNombre)
      setEnviando(false)
      if ('error' in r) setError(r.error)
      else Analytics.evento('amigo_codigo')
    }
    return (
      <form className="gr-form" onSubmit={sacar}>
        <label className="flabel" htmlFor="am-yo">
          Tu nombre
        </label>
        <input
          id="am-yo"
          className="gr-input"
          type="text"
          placeholder="Tu nombre"
          maxLength={MAX_NOMBRE}
          value={miNombre}
          onChange={(e) => setMiNombre(e.target.value)}
          autoFocus
        />
        <p className="gr-aviso">
          Tus amigos ven tu nombre, tu mail, tu foto de Google, tu carrera y tus materias
          disponibles. Nada más.{' '}
          <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
            Privacidad
          </a>
        </p>
        {error && <p className="gr-error">{error}</p>}
        <button className="btn gr-submit" type="submit" disabled={!ok || enviando}>
          {enviando ? 'Un segundo…' : 'Ver mi código'}
        </button>
      </form>
    )
  }

  const link = linkDeAmistad(codigo, location.origin + base)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.show('Link copiado')
      Analytics.evento('amigo_link_copiado')
    } catch {
      toast.show(`No pude copiarlo. Tu código es ${formatoCodigo(codigo)}.`, 'warn')
    }
  }
  const compartir = async () => {
    try {
      await navigator.share({
        title: '¿Cuánto me falta?',
        text: 'Agregame para ver qué materias podemos cursar juntos:',
        url: link,
      })
      Analytics.evento('amigo_link_compartido')
    } catch {
      /* canceló el menú de compartir: no es un error */
    }
  }
  const puedeCompartir = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <>
      <div className="gr-invita">
        <div className="gr-invita-tx">
          <small>Tu código</small>
          <code>{formatoCodigo(codigo)}</code>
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
      <p className="gr-aviso">
        Te llega una solicitud y la aceptás vos. Recién ahí se ven el nombre, el mail, la
        foto, la carrera y las materias disponibles.
      </p>
      <button
        className="lnk gr-salir"
        type="button"
        onClick={() =>
          pedir({
            titulo: '¿Cambiar tu código?',
            texto: 'El link que ya mandaste deja de andar. Tus amigos siguen siendo tus amigos.',
            confirmar: 'Cambiar código',
            onSi: () => {
              void Amigos.renovar().then((err) => {
                if (err) toast.show(err, 'warn')
                else toast.show('Código nuevo')
              })
            },
          })
        }
      >
        Cambiar mi código
      </button>
    </>
  )
}

function FormAgregarAmigo({
  invitacion,
  onListo,
}: {
  invitacion: string | null
  onListo: () => void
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
    const r = await Amigos.pedir(normal, miNombre)
    setEnviando(false)
    if (!r.ok) return setError(r.error)
    Analytics.evento('amigo_pedido')
    toast.show(
      r.como === 'enviada'
        ? 'Solicitud enviada'
        : r.como === 'aceptada'
          ? 'Ahora son amigos'
          : 'Ya eran amigos',
    )
    onListo()
  }

  return (
    <form className="gr-form" onSubmit={enviar}>
      <label className="flabel" htmlFor="am-codigo">
        Código de tu amigo
      </label>
      <input
        id="am-codigo"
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
      <label className="flabel" htmlFor="am-yo">
        Tu nombre
      </label>
      <input
        id="am-yo"
        className="gr-input"
        type="text"
        placeholder="Tu nombre"
        maxLength={MAX_NOMBRE}
        value={miNombre}
        onChange={(e) => setMiNombre(e.target.value)}
        autoFocus={!!invitacion && !miNombre}
      />
      <QueSeComparte amigos />
      {error && <p className="gr-error">{error}</p>}
      <button className="btn gr-submit" type="submit" disabled={!ok || enviando}>
        {enviando ? 'Enviando…' : 'Mandar solicitud'}
      </button>
    </form>
  )
}

function SeccionAmigo({
  titulo,
  filas,
  resaltar,
  onVerArbol,
}: {
  titulo: string
  filas: FilaAmigo[]
  resaltar: boolean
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
          <li key={f.clave} className={'gr-mat' + (resaltar ? ' conmigo' : '')}>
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
          </li>
        ))}
      </ul>
    </section>
  )
}

function DetalleAmigo({
  amigo,
  onQuitar,
  onVerArbol,
}: {
  amigo: Amigo
  onQuitar: () => void
  onVerArbol?: (cod: string) => void
}) {
  const mias = useMiLista()
  const packs = usePacks()
  const { comunes, soloSuyas } = useMemo(
    () => compararConAmigo(mias, amigo.disponibles, ubicar),
    [mias, amigo.disponibles],
  )
  const meta = [
    amigo.carreras,
    amigo.actualizadoAt && `actualizado ${haceCuanto(amigo.actualizadoAt)}`,
  ].filter(Boolean)
  const suPack = packs.deAmigos.find((p) => p.userId === amigo.userId)

  return (
    <>
      <div className="am-cabeza">
        <FotoPersona className="gr-ini am-foto" nombre={amigo.nombre} foto={amigo.foto} />
        {meta.length > 0 && <p className="am-meta">{meta.join(' · ')}</p>}
      </div>
      {suPack && (
        <p className="am-pack">
          Se anota al pack <b className="pk-num">{suPack.pack}</b>
          <small>{textoPeriodo(suPack.periodo)}</small>
        </p>
      )}
      {amigo.disponibles.length === 0 ? (
        <div className="gr-vacio">
          <p>No tiene materias disponibles por ahora.</p>
        </div>
      ) : (
        <>
          <SeccionAmigo titulo="Pueden cursar juntos" filas={comunes} resaltar onVerArbol={onVerArbol} />
          <SeccionAmigo
            titulo={`Además puede cursar`}
            filas={soloSuyas}
            resaltar={false}
            onVerArbol={onVerArbol}
          />
        </>
      )}
      <button className="lnk gr-salir" type="button" onClick={onQuitar}>
        Quitar de amigos
      </button>
    </>
  )
}
