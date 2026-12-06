// Cargar un plan nuevo, en tres pasos: la carrera, las materias y las correlativas.
//
// Las materias y las correlativas se PEGAN tal como vienen del PDF o de la web de la
// facultad (o se escriben a mano): `lib/altaPlan.ts` las lee y la columna de la derecha
// muestra lo que entendió antes de guardar nada. Recién al final se crea todo junto.
//
// El `id` del plan se sugiere y se puede editar SOLO acá: es la clave con la que cada
// alumno guarda su avance (`plan-<id>-v3`), así que cambiarlo después dejaría huérfano
// el progreso de todos (la migración 005 no lo cascadea a propósito).

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PlanNuevo, UniversidadNueva, type SesionAdmin } from '../lib/admin'
import {
  aniosDe,
  leerCorrelativas,
  leerMaterias,
  prepararMaterias,
  type MateriaLeida,
} from '../lib/altaPlan'
import { repo, type FacultadAdmin, type UniversidadAdmin } from '../state/admin'
import { CampoFacultad } from './CampoFacultad'
import { nombreElegido, resolverEleccion, type EleccionFacultad } from '../lib/facultad'

const ANIO_ACTUAL = new Date().getFullYear()
const DURACIONES = [3, 4, 5, 6]

type Paso = 1 | 2 | 3
type Modo = 'pegar' | 'mano'
type Ruta = 'pegar' | 'editor'
export type AbrirEn = 'estructura' | 'correlativas'

const EJEMPLO_MATERIAS = `1° año · 1° cuatrimestre
3.4.069 Fundamentos de Informática
3.1.050 Elementos de Álgebra y Geometría

1° año · 2° cuatrimestre
3.4.071 Programación I
…`

const EJEMPLO_CORRELATIVAS = `3.4.071: 3.4.069
Cálculo II: Cálculo I
Programación III: Programación II, Matemática Discreta`

/** "2° año · 1° c." para una casilla de la grilla (0-based: año a año, dos cuatris). */
const casilla = (i: number) => ({ anio: Math.floor(i / 2) + 1, cuatri: (i % 2) + 1 })
const indiceDe = (m: { anio: number; cuatri: number }) => (m.anio - 1) * 2 + (m.cuatri - 1)

export function AltaPlan({
  sesion,
  universidades,
  uniInicial,
  idsExistentes,
  onCancelar,
  onCreado,
}: {
  sesion: SesionAdmin
  universidades: UniversidadAdmin[]
  uniInicial: string
  idsExistentes: string[]
  onCancelar: () => void
  onCreado: (planId: string, uni: string, abrirEn: AbrirEn) => void
}) {
  const disponibles = sesion.esSuper
    ? universidades
    : universidades.filter((u) => sesion.universidades.includes(u.id))

  const [paso, setPaso] = useState<Paso>(1)

  // ── 1 · la carrera ──
  const [uni, setUni] = useState(uniInicial)
  const [carrera, setCarrera] = useState('')
  const [codigo, setCodigo] = useState('')
  const [anio, setAnio] = useState(String(ANIO_ACTUAL))
  const [duracion, setDuracion] = useState(5)
  const [idPropio, setIdPropio] = useState<string | null>(null)
  const [uniNueva, setUniNueva] = useState(false)
  const [uniNombre, setUniNombre] = useState('')
  const [uniLimite, setUniLimite] = useState('5')
  const [uniIdPropio, setUniIdPropio] = useState<string | null>(null)
  const [todasFacultades, setTodasFacultades] = useState<FacultadAdmin[]>([])
  const [facultad, setFacultad] = useState<EleccionFacultad>(null)

  useEffect(() => {
    let vivo = true
    // Si no cargan, el alta igual anda: se escribe la facultad a mano.
    repo.cargarFacultades().then((fs) => vivo && setTodasFacultades(fs), () => {})
    return () => {
      vivo = false
    }
  }, [])

  const nueva = new UniversidadNueva(uniNombre, Number(uniLimite), uniIdPropio ?? undefined)
  const problemasUni = uniNueva ? nueva.problemas(universidades.map((u) => u.id)) : []
  const uniDestino = uniNueva ? nueva.id : uni
  const facultades = uniNueva ? [] : todasFacultades.filter((f) => f.universidad === uni)
  const nombreFacultad = nombreElegido(facultad, facultades)
  const plan = new PlanNuevo({ universidad: uniDestino, carrera, codigo, anio: Number(anio) })
  const idSugerido = plan.idSugerido(idsExistentes)
  const id = (idPropio ?? idSugerido).trim()
  const problemas = [
    ...problemasUni,
    ...plan.problemas(ANIO_ACTUAL),
    ...(nombreFacultad ? [] : ['Elegí la facultad de la carrera (o escribí una nueva).']),
    ...PlanNuevo.problemasDeId(id, idsExistentes),
  ]

  // ── 2 · las materias ──
  const [modo, setModo] = useState<Modo>('pegar')
  const [pegado, setPegado] = useState('')
  const [mano, setMano] = useState<MateriaLeida[]>([])
  const [slot, setSlot] = useState(0)
  const [mNom, setMNom] = useState('')
  const [mCod, setMCod] = useState('')
  const nomRef = useRef<HTMLInputElement>(null)

  const lectura = useMemo(() => leerMaterias(pegado), [pegado])
  const leidas = modo === 'pegar' ? lectura.items : mano
  const listas = useMemo(() => prepararMaterias(leidas), [leidas])
  const anios = Math.max(duracion, aniosDe(leidas))

  // ── 3 · las correlativas ──
  const [ruta, setRuta] = useState<Ruta | null>(null)
  const [corrTexto, setCorrTexto] = useState('')
  const corr = useMemo(() => leerCorrelativas(corrTexto, listas.materias), [corrTexto, listas.materias])
  const nombreDe = (cod: string) => listas.materias.find((m) => m.cod === cod)?.nom ?? cod

  // ── guardar ──
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** Si el plan ya se creó y falló lo que venía después, no se vuelve a crear. */
  const [creado, setCreado] = useState(false)

  const puede = paso === 1 ? problemas.length === 0 : paso === 2 ? listas.materias.length > 0 : ruta !== null
  const abrirEn: AbrirEn = ruta === 'editor' ? 'correlativas' : 'estructura'

  const crear = async (): Promise<void> => {
    if (creado) return onCreado(id, uniDestino, abrirEn)
    setCreando(true)
    setError(null)
    let planCreado = false
    try {
      if (uniNueva) {
        await repo.crearUniversidad({ id: nueva.id, nombre: nueva.nombre.trim(), limite_planes: nueva.limitePlanes })
      }
      const fac = resolverEleccion(facultad, facultades)
      if (fac === null) throw new Error('Falta la facultad.')
      const facultadId = 'id' in fac ? fac.id : await repo.crearFacultad(uniDestino, fac.nueva.trim())
      await repo.crearPlan({
        id,
        universidad: uniDestino,
        codigo: codigo.trim(),
        anio: Number(anio),
        carrera: carrera.trim(),
        facultad: facultadId,
      })
      planCreado = true
      await repo.crearMaterias(id, listas.materias)
      if (ruta === 'pegar') await repo.crearCorrelativas(id, corr.pares)
      onCreado(id, uniDestino, abrirEn)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setCreado(planCreado)
      setCreando(false)
    }
  }

  const seguir = (): void => {
    if (!puede) return
    if (paso === 3) void crear()
    else setPaso((paso + 1) as Paso)
  }

  const aMano = (): void => {
    const base = mano.length === 0 ? lectura.items : mano
    setMano(base)
    setModo('mano')
    setSlot(base.length ? indiceDe(base[base.length - 1]) : 0)
    window.setTimeout(() => nomRef.current?.focus(), 30)
  }

  const agregar = (): void => {
    const nom = mNom.trim()
    if (!nom) return
    const { anio: a, cuatri: c } = casilla(slot)
    setMano([...mano, { cod: mCod.trim(), nom, anio: a, cuatri: c, opt: /^optativ/i.test(nom) }])
    setMNom('')
    setMCod('')
    nomRef.current?.focus()
  }

  const cta =
    paso === 1
      ? 'Seguir'
      : paso === 2
        ? 'Seguir'
        : creado
          ? 'Abrir el editor'
          : creando
            ? 'Creando…'
            : 'Crear el plan'

  return (
    <div className="adm-card alta">
      <div className="alta-head">
        <h2>Cargar un plan</h2>
        <ol className="alta-pasos">
          {(['La carrera', 'Las materias', 'Las correlativas'] as const).map((t, i) => {
            const n = (i + 1) as Paso
            const hecho = n < paso
            return (
              <li key={t} className={n === paso ? 'on' : hecho ? 'hecho' : undefined}>
                <button type="button" disabled={!hecho || creando} onClick={() => setPaso(n)}>
                  <span className="alta-n">{hecho ? '✓' : n}</span>
                  {t}
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {paso === 1 && (
        <div className="alta-cols">
          <div className="alta-form">
            <Campo lbl="Universidad">
              {uniNueva ? (
                <div className="cp-uni-nueva">
                  <input
                    className="cp-in"
                    value={uniNombre}
                    onChange={(e) => setUniNombre(e.target.value)}
                    placeholder="Nombre completo"
                    aria-label="Nombre de la universidad nueva"
                    autoFocus
                  />
                  <div className="cp-sub">
                    <Campo lbl="Identificador">
                      <input
                        className="cp-in cp-in-mono"
                        value={uniIdPropio ?? nueva.idSugerido}
                        onChange={(e) => setUniIdPropio(e.target.value)}
                        aria-label="Identificador de la universidad"
                      />
                    </Campo>
                    <Campo lbl="Cupo de planes">
                      <input
                        className="cp-in cp-in-num"
                        type="number"
                        min={1}
                        value={uniLimite}
                        onChange={(e) => setUniLimite(e.target.value)}
                        aria-label="Cupo de planes"
                      />
                    </Campo>
                  </div>
                  <button className="lnk" type="button" onClick={() => { setUniNueva(false); setFacultad(null) }}>
                    ← Elegir una que ya existe
                  </button>
                </div>
              ) : (
                <div className="cp-uni-elegir">
                  <select
                    className="cp-in"
                    value={uni}
                    onChange={(e) => {
                      setUni(e.target.value)
                      // las facultades son de cada universidad: la elegida no sirve en otra
                      setFacultad(null)
                    }}
                    aria-label="Universidad"
                  >
                    {disponibles.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombre}
                      </option>
                    ))}
                  </select>
                  {sesion.esSuper && (
                    <button className="lnk" type="button" onClick={() => { setUniNueva(true); setFacultad(null) }}>
                      + Universidad nueva
                    </button>
                  )}
                </div>
              )}
            </Campo>

            <Campo lbl="Facultad">
              <CampoFacultad facultades={facultades} valor={facultad} onCambiar={setFacultad} autoFocusNueva />
            </Campo>

            <Campo lbl="Carrera">
              <input
                className="cp-in"
                value={carrera}
                onChange={(e) => setCarrera(e.target.value)}
                placeholder="Ingeniería en Informática"
                aria-label="Nombre de la carrera"
                autoFocus={!uniNueva}
              />
            </Campo>

            <div className="cp-fila">
              <Campo lbl="Código del plan">
                <input
                  className="cp-in"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="1621"
                  aria-label="Código del plan"
                />
              </Campo>
              <Campo lbl="Año de vigencia">
                <input
                  className="cp-in cp-in-num"
                  type="number"
                  value={anio}
                  onChange={(e) => setAnio(e.target.value)}
                  aria-label="Año de vigencia del plan"
                />
              </Campo>
            </div>

            <Campo lbl="Duración">
              <div className="alta-seg" role="radiogroup" aria-label="Duración">
                {DURACIONES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={duracion === d}
                    className={duracion === d ? 'on' : undefined}
                    onClick={() => setDuracion(d)}
                  >
                    {d} años
                  </button>
                ))}
              </div>
            </Campo>

            <label className="cp-id">
              <span className="cp-lbl">Identificador permanente</span>
              <input
                className="cp-in cp-in-mono"
                value={idPropio ?? idSugerido}
                onChange={(e) => setIdPropio(e.target.value)}
                aria-label="Identificador permanente del plan"
              />
              <span className="cp-ayuda">
                No se puede cambiar después.
                {idPropio !== null && idPropio !== idSugerido && (
                  <>
                    {' '}
                    <button className="lnk" type="button" onClick={() => setIdPropio(null)}>
                      Volver al sugerido
                    </button>
                  </>
                )}
              </span>
            </label>
          </div>

          <aside className="alta-panel" aria-label="Cómo va a quedar">
            <div className="alta-panel-fac">{nombreFacultad ?? 'Facultad'}</div>
            <div className="alta-panel-tit">{carrera.trim() || 'Tu carrera'}</div>
            <Grilla anios={anios} />
          </aside>
        </div>
      )}

      {paso === 2 && (
        <div className="alta-cols">
          <div className="alta-form">
            <div className="alta-seg" role="tablist" aria-label="Cómo cargar las materias">
              <button type="button" role="tab" aria-selected={modo === 'pegar'} className={modo === 'pegar' ? 'on' : undefined} onClick={() => setModo('pegar')}>
                Pegar la lista
              </button>
              <button type="button" role="tab" aria-selected={modo === 'mano'} className={modo === 'mano' ? 'on' : undefined} onClick={aMano}>
                Escribirlas a mano
              </button>
            </div>

            {modo === 'pegar' ? (
              <textarea
                className="cp-in alta-texto"
                value={pegado}
                onChange={(e) => setPegado(e.target.value)}
                placeholder={EJEMPLO_MATERIAS}
                aria-label="Lista de materias"
                spellCheck={false}
                autoFocus
              />
            ) : (
              <div className="alta-mano">
                <div className="alta-slot">
                  <button type="button" className="alta-flecha" aria-label="Cuatrimestre anterior" disabled={slot === 0} onClick={() => setSlot(slot - 1)}>
                    ←
                  </button>
                  <b>
                    {casilla(slot).anio}° año · {casilla(slot).cuatri}° cuatrimestre
                  </b>
                  <button type="button" className="alta-flecha" aria-label="Cuatrimestre siguiente" disabled={casilla(slot).anio > anios} onClick={() => setSlot(slot + 1)}>
                    →
                  </button>
                </div>
                <ul className="alta-lista">
                  {mano.map((m, i) =>
                    indiceDe(m) === slot ? (
                      <li key={i}>
                        <span>{m.nom}</span>
                        <code>{m.cod || '—'}</code>
                        <button type="button" className="alta-x" aria-label={`Quitar ${m.nom}`} onClick={() => setMano(mano.filter((_, j) => j !== i))}>
                          ×
                        </button>
                      </li>
                    ) : null,
                  )}
                </ul>
                <form
                  className="alta-agregar"
                  onSubmit={(e) => {
                    e.preventDefault()
                    agregar()
                  }}
                >
                  <input ref={nomRef} className="cp-in" value={mNom} onChange={(e) => setMNom(e.target.value)} placeholder="Nombre" aria-label="Nombre de la materia" />
                  <input className="cp-in cp-in-mono alta-cod" value={mCod} onChange={(e) => setMCod(e.target.value)} placeholder="Código" aria-label="Código de la materia" />
                  <button className="btn ghost" type="submit" disabled={!mNom.trim()}>
                    Agregar
                  </button>
                </form>
              </div>
            )}
          </div>

          <aside className="alta-panel" aria-label="Lo que entendimos" aria-live="polite">
            <div className="alta-panel-tit">
              <span className="alta-num">{listas.materias.length}</span>{' '}
              {listas.materias.length === 1 ? 'materia' : 'materias'}
            </div>
            <Avisos
              items={[
                modo === 'pegar' && lectura.sinEncabezados && 'Sin años ni cuatrimestres: todo queda en 1° año · 1° cuatri.',
                listas.sinCodigo > 0 && `${listas.sinCodigo} sin código: se les asigna uno.`,
                listas.repetidas.length > 0 && `Código repetido: ${listas.repetidas.join(', ')}. Entra una vez.`,
              ]}
            />
            <Grilla anios={anios} materias={listas.materias} />
            {modo === 'pegar' && lectura.ignoradas.length > 0 && (
              <details className="alta-ignoradas">
                <summary>
                  {lectura.ignoradas.length} {lectura.ignoradas.length === 1 ? 'línea ignorada' : 'líneas ignoradas'}
                </summary>
                <ul>
                  {lectura.ignoradas.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </details>
            )}
          </aside>
        </div>
      )}

      {paso === 3 && (
        <div className="alta-cols">
          <div className="alta-form">
            <div className="alta-rutas" role="radiogroup" aria-label="Cómo cargar las correlativas">
              <Opcion on={ruta === 'pegar'} onClick={() => setRuta('pegar')} titulo="Pegar el listado" sub="materia: previa, previa" />
              <Opcion on={ruta === 'editor'} onClick={() => setRuta('editor')} titulo="Conectarlas en el editor" sub="de a una, eligiendo de una lista" />
            </div>
            {ruta === 'pegar' && (
              <textarea
                className="cp-in alta-texto"
                value={corrTexto}
                onChange={(e) => setCorrTexto(e.target.value)}
                placeholder={EJEMPLO_CORRELATIVAS}
                aria-label="Listado de correlativas"
                spellCheck={false}
                autoFocus
              />
            )}
          </div>

          {ruta === 'pegar' && (
            <aside className="alta-panel" aria-label="Lo que entendimos" aria-live="polite">
              <div className="alta-panel-tit">
                <span className="alta-num">{corr.pares.length}</span>{' '}
                {corr.pares.length === 1 ? 'correlativa' : 'correlativas'}
              </div>
              {corr.sinCoincidencia.length > 0 && (
                <div className="alta-grupo mal">
                  <div className="cp-lbl">No coinciden con ninguna materia</div>
                  <div className="alta-chips">
                    {corr.sinCoincidencia.slice(0, 12).map((t, i) => (
                      <span key={i}>{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {corr.imposibles.length > 0 && (
                <div className="alta-grupo mal">
                  <div className="cp-lbl">La previa va después: no se cargan</div>
                  <ul className="alta-pares">
                    {corr.imposibles.map((p, i) => (
                      <li key={i}>
                        {nombreDe(p.cod)} <span>←</span> {nombreDe(p.requiere)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {corr.pares.length > 0 && (
                <ul className="alta-pares">
                  {corr.pares.map((p, i) => (
                    <li key={i}>
                      {nombreDe(p.cod)} <span>←</span> {nombreDe(p.requiere)}
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          )}
        </div>
      )}

      {error && (
        <div className="adm-error">
          <div>
            <strong>{creado ? 'El plan se creó, pero falló lo demás.' : 'No pude crearlo.'}</strong> {error}
          </div>
        </div>
      )}

      <div className="alta-pie">
        {paso === 1 ? (
          <button className="lnk" type="button" onClick={onCancelar} disabled={creando}>
            Cancelar
          </button>
        ) : (
          <button className="lnk" type="button" onClick={() => setPaso((paso - 1) as Paso)} disabled={creando || creado}>
            ← Atrás
          </button>
        )}
        {paso === 1 && problemas.length > 0 && (carrera || codigo) && (
          <span className="alta-falta">{problemas[0]}</span>
        )}
        <button className="btn" type="button" onClick={seguir} disabled={!puede || creando}>
          {cta}
        </button>
      </div>
    </div>
  )
}

function Campo({ lbl, children }: { lbl: string; children: ReactNode }) {
  return (
    <div className="cp-campo">
      <span className="cp-lbl">{lbl}</span>
      {children}
    </div>
  )
}

function Avisos({ items }: { items: Array<string | false> }) {
  const hay = items.filter((x): x is string => Boolean(x))
  if (hay.length === 0) return null
  return (
    <ul className="alta-avisos">
      {hay.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  )
}

function Opcion(props: { on: boolean; onClick: () => void; titulo: string; sub: string }) {
  return (
    <button type="button" role="radio" aria-checked={props.on} className={'alta-ruta' + (props.on ? ' on' : '')} onClick={props.onClick}>
      <span className="alta-dot" aria-hidden="true" />
      <span>
        <b>{props.titulo}</b>
        <small>{props.sub}</small>
      </span>
    </button>
  )
}

/**
 * La grilla del plan: un bloque por año, una columna por cuatrimestre. Sin materias
 * muestra casilleros vacíos (paso 1: "así va a quedar"); con materias, cada una en
 * su lugar, que es la forma de ver de un vistazo si el texto se leyó bien.
 */
function Grilla({ anios, materias }: { anios: number; materias?: ReadonlyArray<{ cod: string; nom: string; anio: number; cuatri: number }> }) {
  return (
    <div className="alta-grilla">
      {Array.from({ length: anios }, (_, a) => (
        <div className="alta-anio" key={a}>
          <div className="alta-anio-tit">{a + 1}° año</div>
          <div className="alta-cuatris">
            {[1, 2].map((c) => {
              const aca = materias?.filter((m) => m.anio === a + 1 && m.cuatri === c)
              return (
                <div className="alta-cuatri" key={c}>
                  <div className="alta-cuatri-tit">{c}° cuatri</div>
                  {aca === undefined ? (
                    <>
                      <i />
                      <i />
                      <i />
                    </>
                  ) : (
                    aca.map((m) => (
                      <div className="alta-mat" key={m.cod} title={m.cod}>
                        {m.nom}
                      </div>
                    ))
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
