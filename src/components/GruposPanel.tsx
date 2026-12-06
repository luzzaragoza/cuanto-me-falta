import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useSession, Auth } from '../state/auth'
import { Grupos, useGrupos, type Grupo, type InvitacionGrupo } from '../state/grupos'
import { Amigos, useAmigos } from '../state/amigos'
import { compararConAmigo, linkDeAmistad, mensajeDeAmistad, type Amigo, type FilaAmigo } from '../lib/amigos'
import type { MateriaCompartida } from '../lib/grupos'
import { Packs, nombreDeMateria, usePacks } from '../state/packs'
import { cursanJuntos, materiasEnComun, mismaClase, type PackElegido } from '../lib/packs'
import { FotoPersona } from './FotoPersona'
import { PackBloque } from './PackBloque'
import { useDB } from '../state/store'
import {
  MAX_NOMBRE,
  enComun,
  formatoCodigo,
  haceCuanto,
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
  | { tipo: 'grupo'; id: string }
  | { tipo: 'sumarAlGrupo'; id: string }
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
  /** La columna fija de la compu (ver Lateral): se achica, no se cierra. */
  fijo?: boolean
  /** Abrir en Inscripción, directo en "¿en qué materias te inscribiste?" de ese ciclo (el aviso de julio). */
  materiasDe?: number
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

type Pestana = 'amigos' | 'grupos' | 'inscripcion'
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: 'amigos', texto: 'Amigos' },
  { id: 'grupos', texto: 'Grupos' },
  { id: 'inscripcion', texto: 'Inscripción' },
]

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
        ? 'Si te acepta, se ven el nombre, el mail, la foto de Google, la carrera, las materias disponibles y las que están cursando. Nada más.'
        : 'El grupo ve tu perfil y tus materias disponibles.'}{' '}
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
  fijo = false,
  materiasDe,
}: Props) {
  const session = useSession()
  const { grupos, fotos, invitaciones, invitados, cargando, error } = useGrupos()
  const amigos = useAmigos()
  const { closing, requestClose, onExitEnd } = useExitAnimation(onClose)
  const { pedir, dialogo } = useConfirmar()
  const [vista, setVista] = useState<Vista>(() =>
    invitacion?.tipo === 'amigo'
      ? { tipo: 'agregarAmigo' }
      : vueltaInicial
        ? { tipo: vueltaInicial.tipo, id: vueltaInicial.id }
        : { tipo: 'inicio' },
  )

  // La pestaña del inicio. Al volver de un grupo se vuelve a Grupos; de un amigo, a Amigos.
  const [pestana, setPestana] = useState<Pestana>(() =>
    invitacion?.tipo === 'grupo' || vueltaInicial?.tipo === 'grupo'
      ? 'grupos'
      : materiasDe !== undefined && !invitacion && !vueltaInicial
        ? 'inscripcion'
        : 'amigos',
  )
  const recibidas = (amigos.amigos ?? []).filter((a) => a.estado === 'recibida').length
  const misAmigos = useMemo(
    () => (amigos.amigos ?? []).filter((a) => a.estado === 'amigo'),
    [amigos.amigos],
  )
  // Un link viejo de grupo (#grupo=…): desde el 5-dic a un grupo se entra invitado por
  // un amigo. Se avisa una vez, en la pestaña Grupos, y el link se descarta.
  const [linkViejo] = useState(() => invitacion?.tipo === 'grupo')
  useEffect(() => {
    if (invitacion?.tipo === 'grupo' && session) onInvitacionUsada()
  }, [invitacion, session, onInvitacionUsada])

  // Hacia qué lado entra el contenido al cambiar de pestaña (null = sin animación: al
  // abrir el panel o al volver de un detalle, que ya entra con su propio movimiento).
  const [haciaTab, setHaciaTab] = useState<'der' | 'izq' | null>(null)
  const cambiarPestana = (p: Pestana) => {
    if (p === pestana) return
    const i = (x: Pestana) => PESTANAS.findIndex((o) => o.id === x)
    setHaciaTab(i(p) > i(pestana) ? 'der' : 'izq')
    setPestana(p)
    // el aviso de julio abre el editor una sola vez: al volver a Inscripción, ya no
    setMateriasAbrir(undefined)
  }
  const [materiasAbrir, setMateriasAbrir] = useState(materiasDe)
  useEffect(() => {
    if (vista.tipo !== 'inicio') setMateriasAbrir(undefined)
  }, [vista.tipo])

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
      if (e.key === 'Escape' && !fijo) requestClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [requestClose, fijo])

  // si el grupo abierto deja de existir (saliste), se vuelve al inicio
  const abierto =
    vista.tipo === 'grupo' || vista.tipo === 'sumarAlGrupo'
      ? grupos?.find((g) => g.id === vista.id)
      : undefined
  useEffect(() => {
    if ((vista.tipo === 'grupo' || vista.tipo === 'sumarAlGrupo') && grupos && !abierto)
      setVista({ tipo: 'inicio' })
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

  const volver =
    vista.tipo === 'sumarAlGrupo'
      ? () => setVista({ tipo: 'grupo', id: vista.id })
      : vista.tipo !== 'inicio'
      ? () => {
          const deGrupos = vista.tipo === 'grupo' || vista.tipo === 'crear'
          setHaciaTab(null)
          setPestana(deGrupos ? 'grupos' : 'amigos')
          setVista({ tipo: 'inicio' })
        }
      : null

  let titulo = 'Amigos y grupos'
  let bajada = ''
  if (vista.tipo === 'crear') {
    titulo = 'Crear un grupo'
  } else if (vista.tipo === 'sumarAlGrupo') {
    titulo = 'Invitar amigos'
    bajada = abierto?.nombre ?? ''
  } else if (vista.tipo === 'invitarAmigo') {
    titulo = 'Invitar a un amigo'
  } else if (vista.tipo === 'agregarAmigo') {
    titulo = 'Agregar un amigo'
  } else if (amigo) {
    titulo = amigo.nombre
    bajada = amigo.email ?? ''
  } else if (abierto) {
    titulo = abierto.nombre
    const ultima = abierto.miembros
      .filter((m) => m.userId !== session?.user.id && m.actualizadoAt)
      .map((m) => m.actualizadoAt)
      .sort()
      .pop()
    bajada = [
      `${abierto.miembros.length} ${plural(abierto.miembros.length, 'persona', 'personas')}`,
      ultima && `actualizado ${haceCuanto(ultima)}`,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  // Lo que se ve ahora en el cuerpo: cuando cambia, entra de nuevo y arranca desde arriba.
  const claveVista = !session
    ? 'sin-cuenta'
    : amigo
      ? `amigo-${amigo.userId}`
      : abierto && vista.tipo === 'grupo'
        ? `grupo-${abierto.id}`
        : vista.tipo === 'grupo' || vista.tipo === 'amigo'
          ? 'inicio'
          : vista.tipo
  // La primera vista entra con el drawer; desde que cambia por primera vez, cada una
  // entra con su propio movimiento.
  const [claveInicial] = useState(claveVista)
  const [cambio, setCambio] = useState(false)
  useEffect(() => {
    if (claveVista !== claveInicial) setCambio(true)
  }, [claveVista, claveInicial])
  const animar = cambio || claveVista !== claveInicial
  const cuerpo = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    cuerpo.current?.scrollTo({ top: 0 })
  }, [claveVista, pestana])

  const panel = (
      <aside className={'drawer gr' + (fijo ? ' fijo' : '')} onAnimationEnd={onExitEnd} aria-label="Amigos y grupos">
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
          {/* en la compu cierra el pie de la columna (el botón de Lateral, fundido) */}
          {!fijo && (
            <button className="tv-close" type="button" onClick={requestClose} aria-label="Cerrar">
              ×
            </button>
          )}
        </div>

        <div className="drawer-body" ref={cuerpo}>
          <div
            key={claveVista}
            className={'gr-vista' + (animar ? (claveVista === 'inicio' ? ' atras' : ' adelante') : '')}
          >
          {!session ? (
            <SinCuenta invitacion={invitacion} />
          ) : vista.tipo === 'crear' ? (
            <FormCrear amigos={misAmigos} fotos={fotos} onListo={(id) => setVista({ tipo: 'grupo', id })} />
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
          ) : vista.tipo === 'sumarAlGrupo' && abierto ? (
            <SumarAlGrupo
              grupo={abierto}
              amigos={misAmigos}
              invitados={invitados.get(abierto.id)}
              onAgregarAmigos={() => setVista({ tipo: 'invitarAmigo' })}
            />
          ) : abierto ? (
            <DetalleGrupo
              grupo={abierto}
              yo={session.user.id}
              mails={mails}
              fotos={fotos}
              invitados={invitados.get(abierto.id)?.size ?? 0}
              onInvitar={() => setVista({ tipo: 'sumarAlGrupo', id: abierto.id })}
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
              <div
                className="gr-tabs"
                role="tablist"
                aria-label="Amigos y grupos"
                style={{ '--i': PESTANAS.findIndex((o) => o.id === pestana) } as CSSProperties}
              >
                {PESTANAS.map((p) => {
                  const n = p.id === 'grupos' ? (grupos?.length ?? 0) : 0
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="tab"
                      aria-selected={pestana === p.id}
                      className={'gr-tab' + (pestana === p.id ? ' on' : '')}
                      onClick={() => cambiarPestana(p.id)}
                    >
                      {p.texto}
                      {p.id === 'amigos' && recibidas > 0 && (
                        <span className="gr-tab-n aviso" aria-label={`${recibidas} solicitudes`}>
                          {recibidas}
                        </span>
                      )}
                      {p.id === 'grupos' && invitaciones.length > 0 ? (
                        <span
                          className="gr-tab-n aviso"
                          aria-label={`${invitaciones.length} ${plural(invitaciones.length, 'invitación', 'invitaciones')}`}
                        >
                          {invitaciones.length}
                        </span>
                      ) : (
                        p.id === 'grupos' && n > 0 && <span className="gr-tab-n">{n}</span>
                      )}
                    </button>
                  )
                })}
              </div>
              <div key={pestana} role="tabpanel" className={'gr-panel' + (haciaTab ? ' ' + haciaTab : '')}>
              {pestana === 'amigos' ? (
                <InicioAmigos
                  amigos={amigos.amigos}
                  error={amigos.error}
                  onAbrir={(id) => setVista({ tipo: 'amigo', id })}
                  onInvitar={() => setVista({ tipo: 'invitarAmigo' })}
                  onAgregar={() => setVista({ tipo: 'agregarAmigo' })}
                />
              ) : pestana === 'grupos' ? (
                <Inicio
                  grupos={grupos}
                  invitaciones={invitaciones}
                  fotos={fotos}
                  cargando={cargando}
                  error={error}
                  yo={session.user.id}
                  hayAmigos={misAmigos.length > 0}
                  linkViejo={linkViejo}
                  onAbrir={(id) => setVista({ tipo: 'grupo', id })}
                  onCrear={() => setVista({ tipo: 'crear' })}
                  onAgregarAmigos={() => setVista({ tipo: 'invitarAmigo' })}
                />
              ) : (
                <PackBloque amigos={amigos.amigos ?? []} abrirMaterias={materiasAbrir} />
              )}
              </div>
            </>
          )}
          </div>
        </div>
      </aside>
  )

  if (fijo)
    return (
      <>
        {panel}
        {dialogo}
      </>
    )
  return (
    <div
      className={`drawer-wrap${closing ? ' closing' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose()
      }}
    >
      {panel}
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

/** Las caras de un grupo, una encima de la otra (hasta 4, y "+N" si hay más). */
function Caras({
  personas,
  fotos,
  max = 4,
  tam = '',
}: {
  personas: readonly { userId: string; nombre: string }[]
  fotos: ReadonlyMap<string, string>
  max?: number
  /** 'chica' para las filas de materias; 'grande' para la portada del grupo */
  tam?: '' | 'chica' | 'grande'
}) {
  const vistas = personas.slice(0, max)
  const resto = personas.length - vistas.length
  return (
    <span className={'gr-caras' + (tam ? ' ' + tam : '')} aria-hidden="true">
      {vistas.map((m) => (
        <FotoPersona key={m.userId} className="gr-ini gr-cara" nombre={m.nombre} foto={fotos.get(m.userId)} una />
      ))}
      {resto > 0 && <span className="gr-ini gr-cara gr-cara-mas">+{resto}</span>}
    </span>
  )
}

/** "vos, Anita, Dani y 2 más" */
function quienesTexto(miembros: readonly { userId: string; nombre: string }[], yo: string): string {
  const nombres = [
    ...miembros.filter((m) => m.userId === yo).map(() => 'vos'),
    ...miembros.filter((m) => m.userId !== yo).map((m) => m.nombre),
  ]
  if (nombres.length <= 3) return nombres.join(', ').replace(/, ([^,]*)$/, ' y $1')
  return `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} más`
}

const IcoGrupo = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
    <circle cx="17" cy="9" r="2.6" />
    <path d="M16 14.2c2.8.3 5 2.7 5 5.8" />
  </svg>
)

const IcoSumar = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="10" cy="8" r="3.4" />
    <path d="M3.5 20c0-3.6 2.9-6.5 6.5-6.5 1.6 0 3 .6 4.1 1.5" />
    <path d="M18.5 13v7M15 16.5h7" />
  </svg>
)

/** La invitación a hacer algo: un ícono, una frase, y los dos caminos. */
function Llamado({
  ico,
  titulo,
  texto,
  primario,
  secundario,
}: {
  ico: ReactNode
  titulo: string
  texto: string
  primario: { texto: string; onClick: () => void }
  secundario?: { texto: string; onClick: () => void }
}) {
  return (
    <div className="gr-llamado">
      <span className="gr-llamado-ico">{ico}</span>
      <div className="gr-llamado-tx">
        <b>{titulo}</b>
        <p>{texto}</p>
      </div>
      <div className="gr-acciones">
        <button className="btn" type="button" onClick={primario.onClick}>
          {primario.texto}
        </button>
        {secundario && (
          <button className="btn ghost" type="button" onClick={secundario.onClick}>
            {secundario.texto}
          </button>
        )}
      </div>
    </div>
  )
}

function Inicio(props: {
  grupos: Grupo[] | null
  invitaciones: InvitacionGrupo[]
  fotos: ReadonlyMap<string, string>
  cargando: boolean
  error: string | null
  yo: string
  hayAmigos: boolean
  /** llegó por un link de grupo de antes: se explica cómo se entra ahora */
  linkViejo: boolean
  onAbrir: (id: string) => void
  onCrear: () => void
  onAgregarAmigos: () => void
}) {
  const { grupos, invitaciones, fotos, cargando, error, yo } = props
  return (
    <section className="gr-bloque">
      {props.linkViejo && (
        <p className="gr-aviso">
          Los grupos ahora se arman entre amigos: agregá como amigo a alguien del grupo y
          pedile que te invite.
        </p>
      )}
      {error && <p className="gr-error">{error}</p>}
      {grupos === null && cargando && <p className="gr-cargando">Buscando tus grupos…</p>}

      {invitaciones.length > 0 && (
        <div className="gr-sec">
          <h3>Te invitaron</h3>
          <ul className="gr-lista">
            {invitaciones.map((inv) => (
              <li key={inv.grupoId}>
                <TarjetaInvitacion inv={inv} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {grupos && grupos.length > 0 && (
        <ul className="gr-lista">
          {grupos.map((g, i) => {
            const juntas = enComun(g.miembros, yo, ubicar).filter((f) => f.conmigo).length
            return (
              <li key={g.id} className="gr-entra" style={{ '--n': i } as CSSProperties}>
                <button
                  type="button"
                  className={'gr-gcard' + (juntas ? ' juntos' : '')}
                  onClick={() => props.onAbrir(g.id)}
                >
                  <span className="gr-gcard-arriba">
                    <Caras personas={g.miembros} fotos={fotos} />
                    <span className="gr-gcard-flecha" aria-hidden="true">
                      →
                    </span>
                  </span>
                  <b className="gr-gcard-nom">{g.nombre}</b>
                  <small className="gr-gcard-quienes">{quienesTexto(g.miembros, yo)}</small>
                  {g.miembros.length < 2 ? (
                    <span className="am-chip nada">Esperando que se sume alguien</span>
                  ) : juntas ? (
                    <span className="am-chip juntos">
                      <b>{juntas}</b> {plural(juntas, 'materia', 'materias')} para cursar con alguien
                    </span>
                  ) : (
                    <span className="am-chip nada">Nada para cursar con vos por ahora</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {props.hayAmigos ? (
        <Llamado
          ico={<IcoGrupo />}
          titulo={grupos && grupos.length > 0 ? 'Otro grupo' : 'Armá un grupo de cursada'}
          texto="Invitá a tus amigos y vean qué materias pueden cursar juntos."
          primario={{ texto: 'Crear un grupo', onClick: props.onCrear }}
        />
      ) : (
        <Llamado
          ico={<IcoGrupo />}
          titulo="Los grupos se arman entre amigos"
          texto="Primero agregá a tus amigos con tu link; después los invitás a un grupo."
          primario={{ texto: 'Agregar amigos', onClick: props.onAgregarAmigos }}
        />
      )}
    </section>
  )
}

/** Una invitación que te llegó: con quién, cuántos son, y aceptar o no. */
function TarjetaInvitacion({ inv }: { inv: InvitacionGrupo }) {
  const [miNombre, setMiNombre] = useMiNombre()
  // si tu perfil no tiene nombre, se pide acá: en el grupo te ven con ese nombre
  const [pedirNombre] = useState(() => !miNombre)
  const [enviando, setEnviando] = useState<null | 'si' | 'no'>(null)
  const [error, setError] = useState<string | null>(null)

  const responder = async (acepta: boolean) => {
    if (acepta && !miNombre.trim()) return setError('Poné tu nombre para el grupo.')
    setEnviando(acepta ? 'si' : 'no')
    setError(null)
    const r = await Grupos.responder(inv.grupoId, acepta, miNombre)
    setEnviando(null)
    if (!r.ok) return setError(r.error)
    Analytics.evento(acepta ? 'grupo_invitacion_aceptada' : 'grupo_invitacion_rechazada')
    if (acepta) toast.show(`Te sumaste a “${inv.nombre}”.`)
  }

  return (
    <div className="gr-invitacion">
      <span className="gr-llamado-ico">
        <IcoGrupo />
      </span>
      <div className="gr-invitacion-tx">
        <b>{inv.nombre}</b>
        <small>
          {[inv.de && `${inv.de} te invitó`, `${inv.personas} ${plural(inv.personas, 'persona', 'personas')}`]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </div>
      {pedirNombre && (
        <input
          className="gr-input"
          type="text"
          aria-label="Tu nombre en el grupo"
          placeholder="Tu nombre en el grupo"
          maxLength={MAX_NOMBRE}
          value={miNombre}
          onChange={(e) => setMiNombre(e.target.value)}
        />
      )}
      <p className="gr-invitacion-nota">
        Si aceptás, el grupo ve tu perfil y tus materias disponibles.
      </p>
      {error && <p className="gr-error">{error}</p>}
      <div className="gr-acciones">
        <button className="btn" type="button" disabled={!!enviando} onClick={() => void responder(true)}>
          {enviando === 'si' ? 'Sumándote…' : 'Aceptar'}
        </button>
        <button
          className="btn ghost"
          type="button"
          disabled={!!enviando}
          onClick={() => void responder(false)}
        >
          Rechazar
        </button>
      </div>
    </div>
  )
}

// ── Formularios ────────────────────────────────────────────────────────────

/** Tu nombre en el grupo: arranca con el del perfil, pero podés ponerte otro. */
function useMiNombre(): [string, (v: string) => void] {
  const db = useDB()
  return useState(() => (db.profile?.name ?? '').trim().slice(0, MAX_NOMBRE))
}

/**
 * Tus amigos, para tildar a quién invitar. Los que ya están en el grupo no se pueden
 * tildar; los que ya invitaste dicen "invitado" (y se puede cancelar desde afuera).
 */
function ElegirAmigos({
  amigos,
  fotos,
  elegidos,
  onCambiar,
  adentro,
  invitados,
  onCancelar,
}: {
  amigos: readonly Amigo[]
  fotos: ReadonlyMap<string, string>
  elegidos: ReadonlySet<string>
  onCambiar: (id: string) => void
  adentro?: ReadonlySet<string>
  invitados?: ReadonlySet<string>
  onCancelar?: (id: string) => void
}) {
  if (amigos.length === 0)
    return <p className="gr-vacio-chico">Todavía no tenés amigos para invitar.</p>
  return (
    <ul className="gr-elegir" aria-label="Tus amigos">
      {amigos.map((a) => {
        const esta = adentro?.has(a.userId)
        const invitado = invitados?.has(a.userId)
        const on = elegidos.has(a.userId)
        return (
          <li key={a.userId}>
            <label className={'gr-elegir-fila' + (on ? ' on' : '') + (esta || invitado ? ' fijo' : '')}>
              <input
                type="checkbox"
                checked={on || !!esta || !!invitado}
                disabled={esta || invitado}
                onChange={() => onCambiar(a.userId)}
              />
              <FotoPersona className="gr-ini" nombre={a.nombre} foto={a.foto ?? fotos.get(a.userId)} />
              <span className="gr-persona-tx">
                <b>{a.nombre}</b>
                <small>{a.carreras}</small>
              </span>
              {esta ? (
                <span className="gr-elegir-estado">en el grupo</span>
              ) : invitado ? (
                <span className="gr-elegir-estado">
                  pendiente
                  {onCancelar && (
                    <button
                      type="button"
                      className="lnk"
                      onClick={(e) => {
                        e.preventDefault()
                        onCancelar(a.userId)
                      }}
                    >
                      Cancelar
                    </button>
                  )}
                </span>
              ) : null}
            </label>
          </li>
        )
      })}
    </ul>
  )
}

/** Tilda y destilda, sin repetir. */
function useElegidos(): [ReadonlySet<string>, (id: string) => void, () => void] {
  const [elegidos, setElegidos] = useState<ReadonlySet<string>>(new Set())
  const cambiar = (id: string) =>
    setElegidos((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  return [elegidos, cambiar, () => setElegidos(new Set())]
}

/** Invita a varios de una; devuelve el primer error, si hubo. */
async function invitarVarios(grupoId: string, ids: Iterable<string>): Promise<string | null> {
  let primero: string | null = null
  for (const id of ids) {
    const err = await Grupos.invitar(grupoId, id)
    if (err && !primero) primero = err
    if (!err) Analytics.evento('grupo_amigo_invitado')
  }
  return primero
}

function FormCrear({
  amigos,
  fotos,
  onListo,
}: {
  amigos: readonly Amigo[]
  fotos: ReadonlyMap<string, string>
  onListo: (id: string) => void
}) {
  const [nombre, setNombre] = useState('')
  const [miNombre, setMiNombre] = useMiNombre()
  const [elegidos, cambiar] = useElegidos()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ok = nombre.trim().length > 0 && miNombre.trim().length > 0

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!ok || enviando) return
    setEnviando(true)
    setError(null)
    const r = await Grupos.crear(nombre, miNombre)
    if (!r.ok) {
      setEnviando(false)
      return setError(r.error)
    }
    Analytics.evento('grupo_creado')
    const err = await invitarVarios(r.grupoId, elegidos)
    setEnviando(false)
    if (err) toast.show(err, 'warn')
    else if (elegidos.size)
      toast.show(
        elegidos.size === 1 ? 'Le mandaste la invitación.' : `Les mandaste la invitación a ${elegidos.size}.`,
      )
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
        placeholder="Nombre"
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
      <span className="flabel">A quién invitás</span>
      <ElegirAmigos amigos={amigos} fotos={fotos} elegidos={elegidos} onCambiar={cambiar} />
      <p className="gr-nota">Cada uno acepta la invitación desde su pestaña Grupos.</p>
      <QueSeComparte />
      {error && <p className="gr-error">{error}</p>}
      <button className="btn gr-submit" type="submit" disabled={!ok || enviando}>
        {enviando
          ? 'Creando…'
          : elegidos.size
            ? `Crear e invitar a ${elegidos.size}`
            : 'Crear grupo'}
      </button>
    </form>
  )
}

// ── El grupo ───────────────────────────────────────────────────────────────

/** Quiénes pueden cursar una materia: sus caras y, si no son todos, sus nombres. */
function Personas({
  fila,
  yo,
  fotos,
  conNombres,
}: {
  fila: FilaComun
  yo: string
  fotos: ReadonlyMap<string, string>
  conNombres: boolean
}) {
  // vos primero: es lo que se busca en la fila
  const quienes = [...fila.quienes].sort((a, b) => Number(b.userId === yo) - Number(a.userId === yo))
  return (
    <span className="gr-quienes">
      <Caras personas={quienes} fotos={fotos} max={5} tam="chica" />
      <span className="gr-quienes-tx">{conNombres ? quienesTexto(quienes, yo) : 'todo el grupo'}</span>
    </span>
  )
}

function Seccion({
  titulo,
  ayuda,
  tipo,
  filas,
  yo,
  fotos,
  conNombres,
  onVerArbol,
}: {
  titulo: string
  /** una línea que dice qué es la lista */
  ayuda: string
  /** cómo se marca la sección: 'todos' y 'conmigo' son tuyas; 'otras', no */
  tipo: 'todos' | 'conmigo' | 'otras'
  filas: FilaComun[]
  yo: string
  fotos: ReadonlyMap<string, string>
  conNombres: boolean
  onVerArbol?: (cod: string) => void
}) {
  if (!filas.length) return null
  return (
    <section className={'gr-sec ' + tipo}>
      <h3>
        <span className="gr-sec-marca" aria-hidden="true" />
        {titulo} <span className="gr-sec-n">{filas.length}</span>
      </h3>
      <p className="gr-sec-ayuda">{ayuda}</p>
      <ul className="gr-mats">
        {filas.map((f, i) => (
          <li
            key={f.clave}
            className={'gr-mat gr-entra' + (f.conmigo ? ' conmigo' : '')}
            style={{ '--n': i } as CSSProperties}
          >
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
            <Personas fila={f} yo={yo} fotos={fotos} conNombres={conNombres} />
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
  invitados,
  onInvitar,
  onSalir,
  onVerArbol,
}: {
  grupo: Grupo
  yo: string
  /** cuántas invitaciones tuyas a este grupo siguen sin respuesta */
  invitados: number
  onInvitar: () => void
  /** el mail de quienes además son tus amigos (a los demás no se les ve) */
  mails: ReadonlyMap<string, string>
  /** la foto de Google de cada integrante, si la tiene */
  fotos: ReadonlyMap<string, string>
  onSalir: () => void
  onVerArbol?: (cod: string) => void
}) {
  const filas = useMemo(() => enComun(grupo.miembros, yo, ubicar), [grupo.miembros, yo])
  const n = grupo.miembros.length
  const todas = n >= 2 ? filas.filter((f) => f.quienes.length === n) : []
  const conmigo = filas.filter((f) => f.conmigo && f.quienes.length < n)
  const otras = filas.filter((f) => !f.conmigo && f.quienes.length < n)
  const conmigoN = filas.filter((f) => f.conmigo).length

  return (
    <>
      <div className={'gr-portada' + (conmigoN > 0 ? ' juntos' : '')}>
        <span className="am-banda" aria-hidden="true" />
        <Caras personas={grupo.miembros} fotos={fotos} max={6} tam="grande" />
        {n >= 2 &&
          (conmigoN > 0 ? (
            <p className="gr-portada-n">
              <b>{conmigoN}</b> {plural(conmigoN, 'materia que podés', 'materias que podés')} cursar con
              alguien del grupo
            </p>
          ) : (
            <p className="gr-portada-n">Por ahora no hay materias que puedas cursar con alguien del grupo.</p>
          ))}
        <div className="gr-invita">
          <div className="gr-invita-tx">
            <small>Sumá gente</small>
            <span>
              {invitados > 0
                ? `${invitados} ${plural(invitados, 'invitación pendiente', 'invitaciones pendientes')}`
                : 'Invitá a tus amigos al grupo'}
            </span>
          </div>
          <button className="btn" type="button" onClick={onInvitar}>
            Invitar amigos
          </button>
        </div>
      </div>

      {n < 2 ? (
        <div className="gr-vacio">
          <p>Todavía no se sumó nadie. Cuando tus amigos acepten la invitación, acá ven qué pueden cursar juntos.</p>
        </div>
      ) : filas.length === 0 ? (
        <div className="gr-vacio">
          <p>No tienen materias en común por ahora.</p>
        </div>
      ) : (
        <>
          <Seccion
            titulo="Todo el grupo"
            ayuda="La pueden cursar todos, vos también."
            tipo="todos"
            filas={todas}
            yo={yo}
            fotos={fotos}
            conNombres={false}
            onVerArbol={onVerArbol}
          />
          <Seccion
            titulo="Vos con alguien del grupo"
            ayuda="La tenés disponible vos y al menos otra persona."
            tipo="conmigo"
            filas={conmigo}
            yo={yo}
            fotos={fotos}
            conNombres
            onVerArbol={onVerArbol}
          />
          <Seccion
            titulo="Otros del grupo, sin vos"
            ayuda="La pueden cursar otros; vos no la tenés disponible."
            tipo="otras"
            filas={otras}
            yo={yo}
            fotos={fotos}
            conNombres
            onVerArbol={onVerArbol}
          />
        </>
      )}

      <section className="gr-sec">
        <h3>Quiénes están</h3>
        <ul className="gr-personas gr-gente">
          {grupo.miembros.map((m) => (
            <li key={m.userId}>
              <FotoPersona className="gr-ini gr-gente-foto" nombre={m.nombre} foto={fotos.get(m.userId)} />
              <span className="gr-persona-tx">
                <b>
                  {m.nombre}
                  {m.userId === yo && <span className="gr-vos">vos</span>}
                </b>
                {mails.get(m.userId) && <small className="gr-mail">{mails.get(m.userId)}</small>}
                <small>
                  {[
                    m.carreras,
                    `${m.disponibles.length} ${plural(m.disponibles.length, 'materia disponible', 'materias disponibles')}`,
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

/** Invitar amigos a un grupo en el que ya estás. */
function SumarAlGrupo({
  grupo,
  amigos,
  invitados,
  onAgregarAmigos,
}: {
  grupo: Grupo
  amigos: readonly Amigo[]
  invitados?: ReadonlySet<string>
  onAgregarAmigos: () => void
}) {
  const { fotos } = useGrupos()
  const [elegidos, cambiar, limpiar] = useElegidos()
  const [enviando, setEnviando] = useState(false)
  const adentro = useMemo(() => new Set(grupo.miembros.map((m) => m.userId)), [grupo.miembros])

  const invitar = async () => {
    if (!elegidos.size || enviando) return
    setEnviando(true)
    const n = elegidos.size
    const err = await invitarVarios(grupo.id, elegidos)
    setEnviando(false)
    limpiar()
    toast.show(err ?? (n === 1 ? 'Le mandaste la invitación.' : `Les mandaste la invitación a ${n}.`), err ? 'warn' : undefined)
  }
  const cancelar = (id: string) => {
    void Grupos.cancelarInvitacion(grupo.id, id).then((err) => {
      if (err) toast.show(err, 'warn')
    })
  }

  return (
    <div className="gr-form">
      <p className="gr-nota">
        Solo podés invitar a tus amigos. Cada uno acepta (o no) desde su pestaña Grupos, y
        hasta que acepte el grupo no ve nada suyo.
      </p>
      <ElegirAmigos
        amigos={amigos}
        fotos={fotos}
        elegidos={elegidos}
        onCambiar={cambiar}
        adentro={adentro}
        invitados={invitados}
        onCancelar={cancelar}
      />
      <button className="btn gr-submit" type="button" disabled={!elegidos.size || enviando} onClick={() => void invitar()}>
        {enviando ? 'Invitando…' : elegidos.size ? `Invitar a ${elegidos.size}` : 'Elegí a quién invitar'}
      </button>
      <button className="lnk" type="button" onClick={onAgregarAmigos}>
        ¿Falta alguien? Agregalo como amigo
      </button>
    </div>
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
  const miCursa = useMiCursando()
  const packs = usePacks()
  const recibidas = (amigos ?? []).filter((a) => a.estado === 'recibida')
  // primero con quien cursás ahora, después con quien podés cursar, y el resto por nombre
  const aceptados = useMemo(() => {
    const con = (amigos ?? [])
      .filter((a) => a.estado === 'amigo')
      .map((a) => ({ a, ...conAmigo(mias, miCursa, a) }))
    return con.sort(
      (x, y) =>
        y.cursan.length - x.cursan.length ||
        y.pueden.length - x.pueden.length ||
        x.a.nombre.localeCompare(y.a.nombre, 'es'),
    )
  }, [amigos, mias, miCursa])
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
      {error && <p className="gr-error">{error}</p>}

      {recibidas.length > 0 && (
        <>
          <h3 className="gr-sub">Te quieren agregar</h3>
          <ul className="gr-lista">
            {recibidas.map((a) => (
              <li key={a.userId} className="am-solicitud">
                <FotoPersona className="gr-ini am-sol-foto" nombre={a.nombre} foto={a.foto} />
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
        </>
      )}

      {aceptados.length > 0 && (
        <>
          <h3 className="gr-sub">
            Tus amigos <span className="gr-sec-n">{aceptados.length}</span>
          </h3>
          <ul className="am-grid">
            {aceptados.map(({ a, cursan, pueden }, i) => {
              const suPack = packs.deAmigos.find((p) => p.userId === a.userId)
              const tono = cursan.length ? ' cursa' : pueden.length ? ' juntos' : ''
              return (
                <li key={a.userId} className="gr-entra" style={{ '--n': i } as CSSProperties}>
                  <button type="button" className={'am-tile' + tono} onClick={() => props.onAbrir(a.userId)}>
                    <span className="am-banda" aria-hidden="true" />
                    <FotoPersona className="gr-ini am-tile-foto" nombre={a.nombre} foto={a.foto} />
                    <b className="am-tile-nom">{a.nombre}</b>
                    <small className="am-tile-carrera">{a.carreras || 'Sin carrera cargada'}</small>
                    <span className="am-tile-pie">
                      {cursan.length > 0 && (
                        <span className="am-chip cursa">
                          <small>Cursan juntos</small>
                          {cualesONumero(cursan)}
                        </span>
                      )}
                      {pueden.length > 0 && (
                        <span className="am-chip juntos">
                          <b>{pueden.length}</b> para cursar juntos
                        </span>
                      )}
                      {!cursan.length && !pueden.length && (
                        <span className="am-chip nada">Nada en común</span>
                      )}
                      {suPack && <span className="am-tile-pack">Pack {suPack.pack}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {enviadas.length > 0 && (
        <>
          <h3 className="gr-sub">Esperando respuesta</h3>
          <ul className="am-enviadas">
            {enviadas.map((a) => (
              <li key={a.userId}>
                <FotoPersona className="gr-ini am-env-foto" nombre={a.nombre} foto={a.foto} />
                <span className="am-env-nom">{a.nombre}</span>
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
        </>
      )}

      <Llamado
        ico={<IcoSumar />}
        titulo={aceptados.length ? 'Sumá más amigos' : 'Sumá a tus amigos'}
        texto="Pasales tu link. Cuando acepten, ven qué materias pueden cursar juntos."
        primario={{ texto: 'Invitar a un amigo', onClick: props.onInvitar }}
        secundario={{ texto: 'Tengo un código', onClick: props.onAgregar }}
      />
    </section>
  )
}

/** Lo que tus amigos ven de vos ahora; se rearma cuando marcás algo. */
function useMiLista() {
  const db = useDB()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `db` es la señal de que cambió tu avance
  return useMemo(() => Amigos.miLista().disponibles, [db])
}

/** Lo que estás cursando vos, para cruzarlo con lo que cursan tus amigos. */
function useMiCursando() {
  const db = useDB()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `db` es la señal de que cambió tu avance
  return useMemo(() => Amigos.loQueCurso(), [db])
}

/**
 * Lo que tenés con un amigo, dicho en dos números que se entienden solos: las materias
 * que cursan juntos AHORA (los dos en «cursando») y las que pueden cursar juntos (las
 * dos disponibles). "En común" a secas no decía en qué (6-dic: "es medio confuso").
 */
function conAmigo(
  mias: readonly MateriaCompartida[],
  miCursa: readonly MateriaCompartida[],
  a: Amigo,
): { cursan: FilaAmigo[]; suCursa: FilaAmigo[]; pueden: FilaAmigo[] } {
  const c = compararConAmigo(miCursa, a.cursando, ubicar)
  return { cursan: c.comunes, suCursa: c.soloSuyas, pueden: compararConAmigo(mias, a.disponibles, ubicar).comunes }
}

/** "Programación II" si es una; "2 materias" si son más. */
const cualesONumero = (f: readonly FilaAmigo[]): string =>
  f.length === 1 ? f[0].nombre : `${f.length} materias`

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
          Tus amigos ven tu nombre, tu mail, tu foto de Google, tu carrera, tus materias
          disponibles y las que estás cursando. Nada más.{' '}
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

  const mensaje = mensajeDeAmistad(linkDeAmistad(codigo, location.origin + base))
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje)
      toast.show('Invitación copiada. Pegala en WhatsApp.')
      Analytics.evento('amigo_link_copiado')
    } catch {
      toast.show(`No pude copiarlo. Tu código es ${formatoCodigo(codigo)}.`, 'warn')
    }
  }
  const compartir = async () => {
    try {
      await navigator.share({ title: '¿Cuánto me falta?', text: mensaje })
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
            Copiar invitación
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

/**
 * En qué materias se inscribió un amigo este año, con su número de clase si lo cargó; las
 * que cursan juntos, primero y marcadas ("misma clase" si además coincide el número).
 */
function SusMaterias({ pack, mio }: { pack: PackElegido; mio: PackElegido | null }) {
  const mismoPlan = mio !== null && mio.planId === pack.planId
  // juntas = misma comisión (mismo pack o misma clase); la misma materia en otra comisión
  // no es "con vos" (6-dic: Max, en otro pack, salía "con vos")
  const juntas = mio ? cursanJuntos(pack, mio) : []
  const tambien = mismoPlan ? materiasEnComun(pack.materias, mio.materias).filter((c) => !juntas.includes(c)) : []
  const mismas = mismoPlan ? mismaClase(pack, mio) : []
  const orden = [...juntas, ...pack.materias.filter((c) => !juntas.includes(c))]
  return (
    <section className="gr-sec">
      <h3>
        Se inscribió en estas materias en {pack.ciclo} <span className="gr-sec-n">{pack.materias.length}</span>
      </h3>
      <ul className="gr-mats">
        {orden.map((c) => (
          <li key={c} className={'gr-mat' + (juntas.includes(c) ? ' conmigo' : '')}>
            <span className="gr-mat-fila">
              <span className="gr-mat-tx">
                <span className="gr-mat-nom">{nombreDeMateria(pack.planId, c)}</span>
                <span className="gr-mat-meta">
                  {mismas.includes(c) ? (
                    <span className="gr-vos">misma clase</span>
                  ) : juntas.includes(c) ? (
                    <span className="gr-vos">con vos</span>
                  ) : (
                    tambien.includes(c) && <span className="gr-mat-otra">vos, en otra comisión</span>
                  )}
                  {pack.clase(c) && (
                    <span className="gr-mat-clase">
                      clase <span>{pack.clase(c)}</span>
                    </span>
                  )}
                  <code className="gr-mat-cod">{c}</code>
                </span>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SeccionAmigo({
  titulo,
  ayuda,
  filas,
  tono = '',
  onVerArbol,
}: {
  titulo: string
  /** una línea que dice qué es la lista, para que no haya que adivinarlo */
  ayuda?: string
  filas: FilaAmigo[]
  /** 'cursa' = las cursan juntos ahora (violeta); 'juntos' = las pueden cursar (dorado) */
  tono?: '' | 'cursa' | 'juntos'
  onVerArbol?: (cod: string) => void
}) {
  if (!filas.length) return null
  return (
    <section className={'gr-sec' + (tono ? ' ' + tono : '')}>
      <h3>
        {tono && <span className="gr-sec-marca" aria-hidden="true" />}
        {titulo} <span className="gr-sec-n">{filas.length}</span>
      </h3>
      {ayuda && <p className="gr-sec-ayuda">{ayuda}</p>}
      <ul className="gr-mats">
        {filas.map((f) => (
          <li
            key={f.clave}
            className={'gr-mat' + (tono === 'juntos' ? ' conmigo' : tono === 'cursa' ? ' cursa' : '')}
          >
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
  const miCursa = useMiCursando()
  const packs = usePacks()
  const { cursan, suCursa, pueden } = useMemo(() => conAmigo(mias, miCursa, amigo), [mias, miCursa, amigo])
  const meta = [
    amigo.carreras,
    amigo.actualizadoAt && `actualizado ${haceCuanto(amigo.actualizadoAt)}`,
  ].filter(Boolean)
  const suPack = packs.deAmigos.find((p) => p.userId === amigo.userId)

  return (
    <>
      <div className={'am-hero' + (cursan.length ? ' cursa' : pueden.length ? ' juntos' : '')}>
        <span className="am-banda" aria-hidden="true" />
        <FotoPersona className="gr-ini am-hero-foto" nombre={amigo.nombre} foto={amigo.foto} />
        {meta.length > 0 && <p className="am-meta">{meta.join(' · ')}</p>}
      </div>
      <div className="am-stats">
        {cursan.length > 0 && (
          <div className="am-stat cursa">
            <b>{cursan.length}</b>
            <span>cursando juntos ahora</span>
          </div>
        )}
        {/* un 0 grande al lado de lo que sí cursan juntos solo resta */}
        {(pueden.length > 0 || cursan.length === 0) && (
          <div className={'am-stat' + (pueden.length ? ' resalta' : '')}>
            <b>{pueden.length}</b>
            <span>para cursar juntos</span>
          </div>
        )}
        {suPack && (
          <div className="am-stat pack" title={`Su pack de ${suPack.ciclo}`}>
            <b>{suPack.pack}</b>
            <span>su pack · {suPack.ciclo}</span>
          </div>
        )}
      </div>
      <SeccionAmigo
        titulo="Cursan juntos ahora"
        ayuda="Las tienen los dos en «cursando»."
        filas={cursan}
        tono="cursa"
        onVerArbol={onVerArbol}
      />
      {/* Solo lo que pueden COMPARTIR (5-dic): lo que él puede cursar y vos no, no te
          sirve para anotarte con nadie y llenaba el detalle de materias ajenas. */}
      {pueden.length === 0 ? (
        !cursan.length && (
          <div className="gr-vacio">
            <p>Por ahora no tienen materias para cursar juntos.</p>
          </div>
        )
      ) : (
        <SeccionAmigo
          titulo="Pueden cursar juntos"
          ayuda="Las tienen disponibles los dos: se pueden anotar juntos."
          filas={pueden}
          tono="juntos"
          onVerArbol={onVerArbol}
        />
      )}
      {suPack && suPack.materias.length > 0 && <SusMaterias pack={suPack} mio={packs.mio} />}
      <SeccionAmigo titulo="También está cursando" filas={suCursa} onVerArbol={onVerArbol} />
      <button className="lnk gr-salir" type="button" onClick={onQuitar}>
        Quitar de amigos
      </button>
    </>
  )
}
