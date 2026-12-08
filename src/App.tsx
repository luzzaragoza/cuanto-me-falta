import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Perfil } from './types'
import { store, useDB } from './state/store'
import { useSession } from './state/auth'
import { Foto } from './lib/image'
import { plan } from './domain/Plan'
import { PLANES, nombreUniversidad } from './data/planes'
import { PlanActivo } from './state/planActivo'
import { Avatar } from './components/Avatar'
import { CarreraSelect } from './components/CarreraSelect'
import { Dashboard } from './components/Dashboard'
import { NotasPanel } from './components/NotasPanel'
import { Lateral, NotasIco, AmigosIco } from './components/Lateral'
import { useDockAlScrollear } from './state/dock'
import { useMedia } from './hooks/useMedia'
import { useAmigos } from './state/amigos'
import { avanceDe } from './domain/Avance'
import { normalizarCodigo, type Invitacion } from './lib/grupos'
import { authHabilitado } from './lib/supabase'
import { OptionsMenu } from './components/OptionsMenu'
import { PlanView } from './components/PlanView'
import { PrintSummary } from './components/PrintSummary'
import { ProfileModal } from './components/ProfileModal'
import { InstalarSheet } from './components/InstalarSheet'
import { StatePopover } from './components/StatePopover'
import { SyncAviso } from './components/SyncAviso'
import { PrivacidadAviso } from './components/PrivacidadAviso'
import { SegundoCuatriAviso } from './components/SegundoCuatriAviso'
import { SyncConflicto } from './components/SyncConflicto'
import { ConsentModal } from './components/ConsentModal'
import { Sync, useSyncEstado } from './state/sync'
import { Toaster } from './components/Toaster'
import { Welcome } from './components/Welcome'
import { Tour } from './components/Tour'
import { PASOS_ALUMNO } from './components/tourPasos'


// El árbol vive en un chunk aparte. Con el rediseño (2-sep) dejó de ser pesado
// —murieron elkjs y React Flow, ~506 KB gz— pero el split se queda: no hace falta
// para abrir la app, y el precalentado en idle (abajo) mantiene la primera
// apertura instantánea y el chunk cacheado por el service worker para offline.
const TreeView = lazy(() =>
  import('./components/Tree/TreeView').then((m) => ({ default: m.TreeView })),
)
import type { Vuelta } from './components/GruposPanel'
// Los grupos también: se abren de vez en cuando y la mayoría de las visitas no los toca.
const GruposPanel = lazy(() =>
  import('./components/GruposPanel').then((m) => ({ default: m.GruposPanel })),
)
import { Analytics } from './lib/analytics'
import { Instalar } from './lib/instalar'

/** Sin cuentas, el botón de Amigos y grupos no está: ese paso ni se cuenta. */
const pasosTour = PASOS_ALUMNO.filter((p) => authHabilitado || !p.conCuenta)

const TOUR_KEY = 'cmf-tour-visto'
// Cuánto espera la invitación a instalar cuando la app abre de nuevo. No es estética:
// `beforeinstallprompt` llega DESPUÉS de la carga, así que preguntar antes daría
// siempre que no. Y de paso deja que la pantalla se termine de armar.
const INSTALAR_MS = 3500
const flag = (k: string) => {
  try {
    return !!localStorage.getItem(k)
  } catch {
    // modo incógnito con storage bloqueado: se asume visto, para no repetir avisos
    return true
  }
}
const tourVisto = () => flag(TOUR_KEY)

// Los laterales (ver Lateral): desde este ancho son columnas fijas a los costados del
// plan; por debajo, pestañas en los bordes. Con los dos abiertos el plan queda en ~620px,
// lo justo para leer las materias (pasan a una columna, ver `.cuatris`).
const MQ_LATERALES = '(min-width: 1180px)'
// Arrancan achicados —abiertos de entrada era mucha información de golpe (5-dic)— y lo
// que elegiste se recuerda (solo en la compu: en el teléfono arrancan cerrados). La
// clave es nueva: la de la primera versión los guardaba abiertos por defecto.
const LATERALES_KEY = 'cmf-laterales-2'
interface Laterales {
  notas: boolean
  amigos: boolean
}
function leerLaterales(): Laterales {
  try {
    const o = JSON.parse(localStorage.getItem(LATERALES_KEY) ?? '{}') as Partial<Laterales>
    return { notas: o.notas === true, amigos: o.amigos === true }
  } catch {
    return { notas: false, amigos: false }
  }
}
function guardarLateral(cual: keyof Laterales, abierto: boolean): void {
  try {
    localStorage.setItem(LATERALES_KEY, JSON.stringify({ ...leerLaterales(), [cual]: abierto }))
  } catch {
    /* sin storage: vale para esta visita */
  }
}

// La invitación llega como `#grupo=ABCD2345` (a un grupo) o `#amigo=ABCD2345` (para
// agregar a alguien). Se guarda en sessionStorage y se saca de la barra: tiene que
// sobrevivir al viaje a Google y vuelta (quien recibe el link casi nunca tiene sesión),
// pero no quedar en el historial ni en las métricas.
const INVITACION_KEY = 'cmf-invitacion'
const LINK_INVITACION = /^#\/?(grupo|amigo)=([^&]+)/i
function tomarInvitacion(): Invitacion | null {
  const m = LINK_INVITACION.exec(location.hash)
  if (m) {
    history.replaceState(history.state, '', location.pathname + location.search)
    const codigo = normalizarCodigo(decodeURIComponent(m[2]))
    if (codigo) {
      const inv: Invitacion = { tipo: m[1].toLowerCase() === 'amigo' ? 'amigo' : 'grupo', codigo }
      try {
        sessionStorage.setItem(INVITACION_KEY, JSON.stringify(inv))
      } catch {
        /* sin storage: la invitación vale solo para esta carga */
      }
      return inv
    }
  }
  try {
    const raw = sessionStorage.getItem(INVITACION_KEY)
    if (!raw) return null
    // las de antes eran solo el código (siempre de grupo)
    if (!raw.startsWith('{')) return { tipo: 'grupo', codigo: raw }
    const o = JSON.parse(raw) as Partial<Invitacion>
    return (o.tipo === 'grupo' || o.tipo === 'amigo') && typeof o.codigo === 'string'
      ? { tipo: o.tipo, codigo: o.codigo }
      : null
  } catch {
    return null
  }
}
function soltarInvitacion(): void {
  try {
    sessionStorage.removeItem(INVITACION_KEY)
  } catch {
    /* noop */
  }
}

interface PopState {
  cod: string
  anchor: HTMLElement
}

type Modal = 'closed' | 'welcome' | 'edit'

export function App() {
  const db = useDB()
  const session = useSession()
  const syncEstado = useSyncEstado()
  const conflicto = syncEstado === 'conflicto' ? Sync.conflicto() : null

  // Usuario existente que inicia sesión (desde el perfil o el aviso): si su perfil
  // local no tiene foto, adoptamos la de Google (y el nombre, si tampoco tenía).
  // Un intento por sesión — si falla el fetch no se reintenta en cada render.
  const fotoIntentada = useRef<string | null>(null)
  useEffect(() => {
    const meta = session?.user.user_metadata as
      | { full_name?: string; name?: string; avatar_url?: string }
      | undefined
    const perfil = db.profile
    if (!session || !perfil || perfil.photo || !meta?.avatar_url) return
    if (fotoIntentada.current === session.user.id) return
    fotoIntentada.current = session.user.id
    void Foto.desdeUrl(meta.avatar_url).then((photo) => {
      if (!photo) return
      const name = perfil.name || (meta.full_name || meta.name || '').trim()
      store.setPerfil(new Perfil(name, photo))
    })
  }, [session, db.profile])

  const [pop, setPop] = useState<PopState | null>(null)
  const [tree, setTree] = useState<{ focus: string | null } | null>(null)

  // precalentar el chunk del árbol cuando la app ya quedó tranquila
  useEffect(() => {
    const t = setTimeout(() => void import('./components/Tree/TreeView'), 2500)
    return () => clearTimeout(t)
  }, [])
  // `ancho`: los laterales son columnas fijas. Si no, `notas`/`grupos` son paneles que
  // tapan el plan (y cuentan como "algo abierto" para el tutorial y los avisos).
  const ancho = useMedia(MQ_LATERALES)
  // los botones de Notas y Amigos se corren al bajar por el plan (ver Lateral)
  useDockAlScrollear()
  const [notas, setNotas] = useState(() => ancho && leerLaterales().notas)
  const [grupos, setGrupos] = useState(() => ancho && authHabilitado && leerLaterales().amigos)
  useEffect(() => {
    // al cruzar el ancho: en columnas vuelve lo que habías elegido; en pestañas, cerrado
    const l = leerLaterales()
    setNotas(ancho && l.notas)
    setGrupos(ancho && authHabilitado && l.amigos)
  }, [ancho])
  const notasTapa = notas && !ancho
  const gruposTapa = grupos && !ancho
  const solicitudes = (useAmigos().amigos ?? []).filter((a) => a.estado === 'recibida').length
  const promedio = avanceDe(db).promedio.valor
  // Grupo o amigo al que se vuelve al cerrar el árbol, si se abrió desde una materia en común.
  const [vuelta, setVuelta] = useState<Vuelta | null>(null)
  const [invitacion, setInvitacion] = useState<Invitacion | null>(() =>
    authHabilitado ? tomarInvitacion() : null,
  )
  const [modal, setModal] = useState<Modal>(() => (db.profile === undefined ? 'welcome' : 'closed'))
  const [tourSeen, setTourSeen] = useState(tourVisto)
  const [instalarSheet, setInstalarSheet] = useState(false)
  // "Ofrecer instalar en cuanto se libere la pantalla". El tutorial puede terminar
  // DEJANDO algo abierto (el paso final abre el selector de estado de la primera
  // materia), y ahí la hoja se superponía con el selector: dos cosas pidiendo
  // atención sobre la misma acción.
  const [instalarPendiente, setInstalarPendiente] = useState(false)
  const [hojaDesdeMenu, setHojaDesdeMenu] = useState(false)
  const nombre = db.profile?.name?.trim() || 'Mi plan de carrera'

  // el tour corre una sola vez, ya con un perfil y sin modales abiertos
  // (tampoco mientras el sync espera una decisión: consentimiento o conflicto)
  const showTour =
    modal === 'closed' &&
    db.profile !== undefined &&
    !tourSeen &&
    syncEstado !== 'consentimiento' &&
    syncEstado !== 'conflicto' &&
    !gruposTapa &&
    !notasTapa &&
    !invitacion
  const closeTour = () => {
    try {
      localStorage.setItem(TOUR_KEY, '1')
    } catch {
      /* modo incógnito, etc. */
    }
    setTourSeen(true)
    // Acá antes se ofrecía instalar: era la primera visita, a los dos minutos de
    // conocer la app, y salía demasiado rápido (8-dic). Ahora la invitación espera a
    // que la persona vuelva otro día (ver `Instalar.esOtroDia`).
  }
  const cerrarInstalar = (motivo: 'luego' | 'nunca' | 'cerrar') => {
    if (motivo === 'nunca') Instalar.noOfrecerMas()
    else if (motivo === 'luego') Instalar.posponer()
    // 'cerrar': la abrió ella desde el menú, cerrarla no es una respuesta
    setInstalarSheet(false)
    setHojaDesdeMenu(false)
  }
  // "Instalar la app" del menú. Con el botón de verdad (Chromium) va directo al
  // diálogo del navegador: la hoja sería un paso de más para algo que ya pidió. Donde
  // solo se puede explicar el gesto (iOS, navegador de Instagram…) abre la hoja.
  const instalarDesdeMenu = () => {
    Analytics.evento('instalar_menu')
    if (Instalar.conBoton()) {
      void Instalar.pedir().then((ok) => ok && Instalar.noOfrecerMas())
      return
    }
    setHojaDesdeMenu(true)
    setInstalarSheet(true)
  }

  // Al abrir la app, la invitación llega sola solo si la persona volvió OTRO día que
  // el primero (y no dijo "no mostrar más", ni "ahora no" hace menos de 10 días).
  // Nunca en la primera visita: ni mientras corre el tutorial ni al terminarlo.
  useEffect(() => {
    Instalar.registrarVisita(tourSeen)
    if (!tourSeen) return
    const t = setTimeout(() => {
      if (Instalar.ofrecer()) setInstalarPendiente(true)
    }, INSTALAR_MS)
    return () => clearTimeout(t)
    // una sola vez por carga: si se ofreció y la pospuso, la próxima vez es la
    // próxima APERTURA, no diez segundos después
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // La hoja de instalar espera su turno: aparece cuando no queda nada abierto
  // encima. Así, si el tutorial terminó abriendo el selector de la primera materia,
  // la invitación llega DESPUÉS de marcarla — que además es mejor momento.
  useEffect(() => {
    if (!instalarPendiente) return
    if (pop || notasTapa || gruposTapa || tree || modal !== 'closed') return
    setInstalarPendiente(false)
    setInstalarSheet(true)
  }, [instalarPendiente, pop, notasTapa, gruposTapa, tree, modal])

  // Un link de invitación pegado con la app ya abierta (misma pestaña) también vale.
  useEffect(() => {
    if (!authHabilitado) return
    const alCambiar = () => {
      if (LINK_INVITACION.test(location.hash)) setInvitacion(tomarInvitacion())
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  // Una invitación que llega con la columna de Amigos ya abierta (compu) tiene que
  // mostrarse: el panel se vuelve a armar desde cero, ya en el formulario de la invitación.
  const [clavePanel, setClavePanel] = useState(0)
  const codigoInvitacion = invitacion?.codigo
  useEffect(() => {
    if (codigoInvitacion) setClavePanel((k) => k + 1)
  }, [codigoInvitacion])

  // Con una invitación pendiente, el panel se abre solo apenas no quede nada adelante
  // (a quien entra por primera vez le toca antes la bienvenida: elegir su carrera).
  useEffect(() => {
    if (!invitacion || grupos || modal !== 'closed' || db.profile === undefined) return
    if (syncEstado === 'consentimiento' || syncEstado === 'conflicto') return
    // El link viaja en el `#`, que Umami no guarda, y WhatsApp no manda referrer: sin
    // este evento una invitación se ve como una entrada directa. `nuevo` = el
    // dispositivo llegó hoy por primera vez, o sea que la invitación TRAJO a alguien.
    // (Era `grupo_invitacion_abierta`, pero desde el 5-dic casi todas son de amistad.)
    Analytics.evento('invitacion_abierta', { tipo: invitacion.tipo, nuevo: Analytics.esPrimerDia() })
    setGrupos(true)
  }, [invitacion, grupos, modal, db.profile, syncEstado])

  // segundo toque sobre la misma materia → cierra (toggle)
  const togglePop = (cod: string, anchor: HTMLElement) =>
    setPop((prev) => (prev?.cod === cod ? null : { cod, anchor }))

  // aperturas instrumentadas (un solo choke point para el tracking)
  const openTree = (focus: string | null) => {
    Analytics.evento('arbol_abierto')
    setTree({ focus })
  }
  const openNotas = () => {
    Analytics.evento('notas_abierto')
    // en el teléfono, un panel por vez: tocar Notas con Amigos abierto cambia de panel
    if (!ancho && grupos) cerrarGrupos()
    setNotas(true)
    if (ancho) guardarLateral('notas', true)
  }
  const cerrarNotas = () => {
    setNotas(false)
    if (ancho) guardarLateral('notas', false)
  }
  const cerrarGrupos = () => {
    setGrupos(false)
    setVuelta(null)
    setMateriasDe(undefined)
    if (ancho) guardarLateral('amigos', false)
    // cerrar sin sumarse también la descarta: si no, se reabriría sola
    usarInvitacion()
  }
  const openGrupos = () => {
    Analytics.evento('grupos_abierto')
    if (!ancho && notas) cerrarNotas()
    setGrupos(true)
    if (ancho) guardarLateral('amigos', true)
  }
  // El aviso de julio: abre Amigos → Inscripción, directo en las materias del 2°. El
  // panel se vuelve a armar para que arranque ahí aunque ya estuviera abierto.
  const [materiasDe, setMateriasDe] = useState<number | undefined>(undefined)
  const elegirSegundo = (ciclo: number) => {
    setMateriasDe(ciclo)
    setClavePanel((k) => k + 1)
    openGrupos()
  }
  const usarInvitacion = () => {
    soltarInvitacion()
    setInvitacion(null)
  }
  // Desde el grupo al árbol: el árbol va DEBAJO del drawer (z-index), así que el panel
  // se cierra y, al cerrar el árbol, se reabre en el mismo grupo. La columna fija de la
  // compu queda donde está: el árbol la tapa y al cerrarlo sigue en el mismo lugar.
  const verEnArbolDesdeGrupo = (cod: string, desde: Vuelta) => {
    Analytics.evento(desde.tipo === 'amigo' ? 'amigo_arbol' : 'grupo_arbol')
    usarInvitacion()
    if (!ancho) {
      setGrupos(false)
      setVuelta(desde)
    }
    setTree({ focus: cod })
  }
  const cerrarArbol = () => {
    setTree(null)
    if (vuelta) setGrupos(true)
  }

  // Cierre del tour con acción: el recién llegado hace su primera marca ahí mismo.
  // `directo` = tocó la materia resaltada (su propio clic abre el selector); sin
  // `directo` vino por el botón de la tarjeta → abrimos el selector sobre la 1ª
  // materia del plan (1° año, sin correlativas). `primera_materia` se dispara solo
  // al elegir estado; `tour_marcar` mide cuántos aceptan el empujón.
  const marcarPrimera = (directo = false) => {
    Analytics.evento('tour_marcar')
    closeTour()
    if (directo) return
    const el = document.querySelector<HTMLElement>('#plan .mat')
    if (el) setPop({ cod: el.id.replace(/^mat-/, ''), anchor: el })
  }

  return (
    <>
      <div className={'cols' + (ancho ? ' con-laterales' : '')}>
      <Lateral
        lado="izq"
        titulo="Notas"
        icono={<NotasIco />}
        dato={promedio == null ? undefined : promedio.toFixed(2).replace('.', ',')}
        abierto={notas}
        fijo={ancho}
        onAbrir={openNotas}
        onCerrar={cerrarNotas}
      >
        <NotasPanel fijo={ancho} onClose={cerrarNotas} />
      </Lateral>

      <div className="wrap">
        <header className="head">
          <div className="who">
            <Avatar perfil={db.profile} onClick={() => setModal('edit')} />
            <div className="who-tx">
              <h1>{nombre}</h1>
              <div className="sub">
                {PLANES.length > 1 ? (
                  <CarreraSelect
                    variant="inline"
                    value={PlanActivo.id()}
                    onChange={(id) => PlanActivo.cambiarA(id, db.profile)}
                  />
                ) : (
                  <>
                    {plan.carrera} · {nombreUniversidad(plan.def.universidad)} · plan{' '}
                    {plan.def.codigo}
                  </>
                )}
              </div>
            </div>
          </div>
          <OptionsMenu onVerTutorial={() => setTourSeen(false)} onInstalar={instalarDesdeMenu} />
        </header>

        {modal === 'closed' && <SyncAviso />}
        {modal === 'closed' && <PrivacidadAviso />}
        {modal === 'closed' && authHabilitado && <SegundoCuatriAviso onElegir={elegirSegundo} />}


        <Dashboard db={db} onOpenTree={() => openTree(null)} />
        <PlanView
          db={db}
          openCod={pop?.cod ?? null}
          onOpen={togglePop}
          onVerArbol={(cod) => openTree(cod)}
        />


        {pop && (
          <StatePopover
            key={pop.cod}
            cod={pop.cod}
            anchor={pop.anchor}
            db={db}
            onClose={() => setPop(null)}
            onVerArbol={(cod) => openTree(cod)}
          />
        )}

        {tree && (
          <Suspense fallback={<div className="tv-cargando" aria-label="Abriendo el árbol…" />}>
            <TreeView
              focus={tree.focus}
              onClose={cerrarArbol}
              volverA={vuelta ? (vuelta.tipo === 'amigo' ? 'Tu amigo' : 'Tu grupo') : undefined}
            />
          </Suspense>
        )}

        {showTour && <Tour pasos={pasosTour} onClose={closeTour} onMark={marcarPrimera} />}

        {instalarSheet && <InstalarSheet onClose={cerrarInstalar} desdeMenu={hojaDesdeMenu} />}

        {modal === 'welcome' && (
          <Welcome onClose={() => setModal('closed')} invitado={invitacion?.tipo === 'amigo'} />
        )}

        {syncEstado === 'consentimiento' && <ConsentModal />}

        {conflicto && <SyncConflicto conflicto={conflicto} />}

        {modal === 'edit' && (
          <ProfileModal welcome={false} perfil={db.profile} onClose={() => setModal('closed')} />
        )}
      </div>

      {authHabilitado && (
        <Lateral
          lado="der"
          titulo="Amigos"
          icono={<AmigosIco />}
          aviso={solicitudes}
          abierto={grupos}
          fijo={ancho}
          onAbrir={openGrupos}
          onCerrar={cerrarGrupos}
        >
          <Suspense fallback={ancho ? <aside className="drawer gr fijo" aria-busy="true" /> : null}>
            <GruposPanel
              key={clavePanel}
              fijo={ancho}
              invitacion={invitacion}
              onInvitacionUsada={usarInvitacion}
              vueltaInicial={vuelta}
              materiasDe={materiasDe}
              onVerArbol={verEnArbolDesdeGrupo}
              onClose={cerrarGrupos}
            />
          </Suspense>
        </Lateral>
      )}
      </div>

      <PrintSummary />
      <Toaster />
    </>
  )
}
