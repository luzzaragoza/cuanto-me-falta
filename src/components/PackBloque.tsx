import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { Packs, nombreDeMateria, usePacks } from '../state/packs'
import { Amigos } from '../state/amigos'
import type { Amigo } from '../lib/amigos'
import {
  MAX_CARACTERES_CLASE,
  MAX_DIGITOS_PACK,
  MAX_MATERIAS,
  anioSugerido,
  ciclosParaElegir,
  cuatriDe,
  cuatriDePregunta,
  juntarCuatris,
  materiasDelPack,
  cursanJuntos,
  materiasEnComun,
  mismaClase,
  normalizarClase,
  normalizarPack,
  paraMarcarCursando,
  textoAnio,
  type PackElegido,
  type PacksDelAnio,
} from '../lib/packs'
import { PLANES } from '../data/planes'
import { PlanActivo } from '../state/planActivo'
import { plan as miPlan } from '../domain/Plan'
import { store, useDB } from '../state/store'
import { FotoPersona } from './FotoPersona'
import { toast } from '../lib/toast'
import { Analytics } from '../lib/analytics'

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

/**
 * "Inscripción": a qué pack te anotás este año, en qué materias te inscribiste (todos se bajan
 * de alguna y se anotan a mano en otras) y en qué clase de cada una, lo mismo de tus amigos,
 * y los números que ya cargó tu carrera. De los que no son tus amigos se ve SOLO el número
 * del pack: ni quién, ni cuántos, ni materias, ni clases.
 */
export function PackBloque({
  amigos,
  abrirMaterias,
}: {
  amigos: readonly Amigo[]
  /** Abrir directo "¿en qué materias te inscribiste?" de ese ciclo (el aviso de julio). */
  abrirMaterias?: number
}) {
  const { ciclo, mio, deAmigos, conocidos, cargando, error, segundo } = usePacks()
  const [editando, setEditando] = useState(false)
  const [eligiendoMaterias, setEligiendoMaterias] = useState(abrirMaterias !== undefined)
  useEffect(() => {
    if (abrirMaterias !== undefined) void Packs.cambiarCiclo(abrirMaterias)
  }, [abrirMaterias])
  // recién guardado: el ticket entra con un golpe de sello (no al abrir la pestaña)
  const [recien, setRecien] = useState(false)

  const ciclos = useMemo(() => ciclosParaElegir(new Date()), [])
  const nombres = useMemo(
    () => new Map(amigos.filter((a) => a.estado === 'amigo').map((a) => [a.userId, a])),
    [amigos],
  )
  const carrera = PLANES.find((p) => p.id === PlanActivo.id())?.carrera ?? ''
  // los de tu carrera primero, por año; los de otra carrera al final
  const conAmigos = deAmigos
    .filter((p) => nombres.has(p.userId))
    .sort(
      (x, y) =>
        Number(x.planId !== PlanActivo.id()) - Number(y.planId !== PlanActivo.id()) ||
        x.anio - y.anio ||
        x.pack.localeCompare(y.pack),
    )
  const [anotando, setAnotando] = useState<string | null>(null)
  // Quiénes de tus amigos están en cada pack de tu carrera (`año:pack` → nombres), para
  // la lista del campo: "1478 · Ana".
  const amigosEn = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const p of deAmigos) {
      const a = nombres.get(p.userId)
      if (!a || p.planId !== PlanActivo.id()) continue
      const k = `${p.anio}:${p.pack}`
      m.set(k, [...(m.get(k) ?? []), a.nombre.split(' ')[0]])
    }
    return m
  }, [deAmigos, nombres])

  /** Recién elegido el pack, y todavía sin materias: que diga en cuáles se inscribió. */
  const packListo = (sinMaterias: boolean) => {
    setEditando(false)
    setRecien(true)
    if (sinMaterias) setEligiendoMaterias(true)
  }

  /**
   * "Guardar como mi pack": un toque y queda guardado, sin pasar por el formulario. Solo lo
   * guarda en la app (6-dic: "Anotarme al mismo" sonaba a que te inscribía en la facultad).
   */
  const usarSuPack = async (anio: number, pack: string) => {
    if (anotando) return
    setAnotando(pack)
    // del mismo año, tus materias y clases siguen; de otro, son de otro año
    const mismoAnio = mio !== null && mio.anio === anio
    const materias = mismoAnio ? mio.materias : []
    const err = await Packs.guardar(anio, pack, materias, mismoAnio ? mio.clases : {})
    setAnotando(null)
    if (err) return toast.show(err, 'warn')
    Analytics.evento('pack_elegido')
    toast.show(`Guardaste el ${pack} como tu pack`)
    packListo(materias.length === 0)
  }

  return (
    <section className="gr-bloque pk">
      <div className="pk-seg" role="radiogroup" aria-label="Año lectivo">
        {ciclos.map((c, i) => {
          const on = c === ciclo
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              className={'pk-seg-op' + (on ? ' on' : '')}
              onClick={() => {
                if (on) return
                setEditando(false)
                setEligiendoMaterias(false)
                void Packs.cambiarCiclo(c)
              }}
            >
              <b>{c}</b>
              <small>{i === 0 ? 'este año' : 'el que viene'}</small>
            </button>
          )
        })}
      </div>
      {carrera && <p className="pk-carrera">{carrera} · el pack es anual</p>}

      {error && <p className="gr-error">{error}</p>}

      {mio && !editando ? (
        <>
          <div className={'pk-mio' + (recien ? ' recien' : '')}>
            <span className="pk-mio-tx">
              <small>Tu pack · {textoAnio(mio.anio)}</small>
              <b className="pk-num">{mio.pack}</b>
            </span>
            <span className="pk-mio-btns">
              <button
                className="lnk"
                type="button"
                onClick={() => {
                  setRecien(false)
                  setEligiendoMaterias(false)
                  setEditando(true)
                }}
              >
                Cambiar
              </button>
              <button
                className="lnk"
                type="button"
                onClick={() =>
                  void Packs.borrar().then((err) => {
                    if (err) toast.show(err, 'warn')
                    else setEligiendoMaterias(false)
                  })
                }
              >
                Borrar
              </button>
            </span>
          </div>
          {eligiendoMaterias ? (
            <EditorMaterias
              key={`${ciclo}-${mio.pack}`}
              mio={mio}
              ciclo={ciclo}
              onListo={() => setEligiendoMaterias(false)}
              onCancelar={() => setEligiendoMaterias(false)}
            />
          ) : (
            <MisMaterias
              mio={mio}
              ciclo={ciclo}
              preguntarSegundo={segundo?.ciclo === ciclo && segundo.planId === mio.planId}
              onEditar={() => setEligiendoMaterias(true)}
            />
          )}
        </>
      ) : (
        !error && (
          <FormPack
            key={`${ciclo}-${mio?.pack ?? ''}`}
            ciclo={ciclo}
            inicial={mio ? { anio: mio.anio, pack: mio.pack } : null}
            mio={mio}
            conocidos={conocidos}
            amigosEn={amigosEn}
            onListo={packListo}
            onCancelar={mio ? () => setEditando(false) : undefined}
          />
        )
      )}

      {conAmigos.length > 0 && (
        <>
          <h3 className="gr-sub">Packs de tus amigos</h3>
          <ul className="pk-amigos" aria-label="Packs de tus amigos">
            {conAmigos.map((p, i) => {
              const a = nombres.get(p.userId) as Amigo
              const otraCarrera = p.planId !== PlanActivo.id()
              const juntos = !otraCarrera && mio?.pack === p.pack
              // "con vos" es cursar JUNTOS (mismo pack o misma clase), no solo la misma materia
              const comunes = !otraCarrera && mio ? cursanJuntos(p, mio) : []
              const mismaMateria = !otraCarrera && mio ? materiasEnComun(p.materias, mio.materias) : []
              const mismas = !otraCarrera && mio ? mismaClase(p, mio) : []
              return (
                <li
                  key={`${p.userId}-${p.planId}`}
                  className={'pk-amigo gr-entra' + (juntos ? ' juntos' : '')}
                  style={{ '--n': i } as CSSProperties}
                >
                  <span className="pk-amigo-arriba">
                    <b className="pk-num">{p.pack}</b>
                    <small>
                      {otraCarrera
                        ? (PLANES.find((x) => x.id === p.planId)?.carrera ?? 'otra carrera')
                        : textoAnio(p.anio)}
                    </small>
                  </span>
                  <span className="pk-amigo-quien">
                    <FotoPersona className="gr-ini pk-amigo-foto" nombre={a.nombre} foto={a.foto} />
                    <span>{a.nombre}</span>
                  </span>
                  {p.materias.length > 0 && (
                    <p className="pk-amigo-mats">
                      {comunes.length > 0 ? (
                        <>
                          <b>
                            Con vos en {comunes.length} {plural(comunes.length, 'materia', 'materias')}
                          </b>
                          <span>
                            {comunes
                              .slice(0, 3)
                              .map((c) => nombreDeMateria(p.planId, c))
                              .join(' · ')}
                            {comunes.length > 3 && ` y ${comunes.length - 3} más`}
                          </span>
                          {mismas.length > 0 && (
                            <span className="pk-misma">
                              Misma clase en{' '}
                              {mismas
                                .slice(0, 2)
                                .map((c) => nombreDeMateria(p.planId, c))
                                .join(' y ')}
                              {mismas.length > 2 && ` y ${mismas.length - 2} más`}
                            </span>
                          )}
                        </>
                      ) : (
                        <span>
                          Se inscribió en {p.materias.length} {plural(p.materias.length, 'materia', 'materias')}
                          {mismaMateria.length > 0 &&
                            (mismaMateria.length === p.materias.length
                              ? mismaMateria.length === 1
                                ? ', la misma que vos pero en otra comisión'
                                : ', las mismas que vos pero en otra comisión'
                              : `; ${mismaMateria.length} también ${plural(mismaMateria.length, 'la tenés', 'las tenés')} vos, en otra comisión`)}
                        </span>
                      )}
                    </p>
                  )}
                  {juntos ? (
                    <span className="pk-juntos">Mismo pack</span>
                  ) : (
                    !otraCarrera && (
                      <button
                        type="button"
                        className="pk-mismo"
                        disabled={anotando !== null}
                        onClick={() => void usarSuPack(p.anio, p.pack)}
                      >
                        {anotando === p.pack ? 'Guardando…' : 'Guardar como mi pack'}
                      </button>
                    )
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {cargando && !mio && !conocidos.length && !error && <p className="gr-cargando">Buscando packs…</p>}
    </section>
  )
}

/** Tus materias del año, por cuatrimestre; o la invitación a cargarlas. */
function MisMaterias({
  mio,
  ciclo,
  preguntarSegundo,
  onEditar,
}: {
  mio: PackElegido
  ciclo: number
  /** empezó el 2° cuatrimestre y todavía no dijiste en cuáles te inscribiste */
  preguntarSegundo: boolean
  onEditar: () => void
}) {
  useDB() // los nombres de las optativas pueden cambiar
  if (!mio.materias.length) {
    return (
      <div className="pk-vacias">
        <p>
          <b>¿En qué materias te inscribiste?</b>
          Casi nadie cursa el pack entero: contales a tus amigos en cuáles te inscribiste y van a ver
          con cuáles coinciden.
        </p>
        <button className="btn" type="button" onClick={onEditar}>
          Elegir mis materias
        </button>
      </div>
    )
  }
  const grupos = [
    { titulo: '1° cuatrimestre', cods: mio.materias.filter((c) => (miPlan.materia(c)?.cuatri ?? 1) !== 2) },
    { titulo: '2° cuatrimestre', cods: mio.materias.filter((c) => miPlan.materia(c)?.cuatri === 2) },
  ].filter((g) => g.cods.length)
  return (
    <div className="pk-mias">
      {preguntarSegundo && (
        <div className="pk-segundo">
          <p>
            <b>Empezó el 2° cuatrimestre</b>
            ¿En qué materias te inscribiste? Tus amigos van a ver con cuáles coinciden.
          </p>
          <button className="btn" type="button" onClick={onEditar}>
            Elegir las del 2°
          </button>
        </div>
      )}
      <div className="pk-mias-head">
        <h3 className="gr-sub">
          Tus materias de {ciclo} <span className="gr-sec-n">{mio.materias.length}</span>
        </h3>
        <button className="lnk" type="button" onClick={onEditar}>
          Editar
        </button>
      </div>
      {grupos.map((g) => (
        <div key={g.titulo} className="pk-mias-cuatri">
          <small>{g.titulo}</small>
          <ul>
            {g.cods.map((c) => {
              const clase = mio.clase(c)
              return (
                <li key={c}>
                  {nombreDeMateria(mio.planId, c)}
                  {clase && (
                    <span className="pk-clase-tx">
                      clase <span>{clase}</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

/**
 * Elegir en qué materias te inscribiste, de UN cuatrimestre: el que corre (ver
 * `cuatriDePregunta`). Hasta junio se pregunta por el 1°; en julio se vuelve a preguntar
 * por el 2° (5-dic). Arranca con las del año del pack que te faltan de ese cuatrimestre,
 * destildás las que dejaste y sumás las que agregaste a mano; las del otro cuatrimestre
 * se conservan como estaban. Opcional: marcarlas "cursando" en tu plan.
 */
function EditorMaterias({
  mio,
  ciclo,
  onListo,
  onCancelar,
}: {
  mio: PackElegido
  ciclo: number
  onListo: () => void
  onCancelar: () => void
}) {
  const db = useDB()
  const estado = (c: string) => db.estado(c)
  const nombre = (c: string) => db.optName(c) ?? miPlan.nombre(c)
  const materia = (c: string) => miPlan.materia(c)
  const [cuatri] = useState(() => cuatriDePregunta(new Date(), ciclo))
  const deEste = (c: string) => cuatriDe(materia(c)) === cuatri
  const yaEstaban = mio.materias.filter(deEste)
  const [elegidas, setElegidas] = useState<string[]>(() =>
    yaEstaban.length ? [...yaEstaban] : materiasDelPack(miPlan.def.materias, mio.anio, cuatri, estado),
  )
  // lo que escribiste en el número de clase de cada materia (las del otro cuatrimestre
  // vienen tal cual estaban)
  const [clases, setClases] = useState<Record<string, string>>(() => ({ ...mio.clases }))
  const claseMal = (c: string) => (clases[c] ?? '').trim() !== '' && normalizarClase(clases[c]) === null
  const [marcar, setMarcar] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // las del año del pack de este cuatrimestre (sin las que ya aprobaste, salvo que estén
  // en tu lista), y debajo las que sumaste a mano
  const delPack = miPlan.def.materias
    .filter((m) => m.anio === mio.anio && !m.opt && cuatriDe(m) === cuatri)
    .filter((m) => estado(m.cod) !== 'aprobada' || elegidas.includes(m.cod))
    .map((m) => m.cod)
  const aMano = elegidas.filter((c) => !delPack.includes(c))
  const paraAgregar = miPlan.def.materias.filter(
    (m) =>
      cuatriDe(m) === cuatri &&
      !elegidas.includes(m.cod) &&
      !delPack.includes(m.cod) &&
      estado(m.cod) !== 'aprobada',
  )
  const aniosParaAgregar = [...new Set(paraAgregar.map((m) => m.anio))].sort((a, b) => a - b)
  const aMarcar = paraMarcarCursando(elegidas, cuatri, materia, estado)
  const todas = juntarCuatris(mio.materias, cuatri, elegidas, materia)
  const lleno = todas.length >= MAX_MATERIAS

  const alternar = (c: string) =>
    setElegidas((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : lleno ? xs : [...xs, c]))

  const guardar = async () => {
    if (guardando) return
    if (elegidas.some(claseMal)) {
      return setError('Revisá el número de clase: va con letras y números, como figura en la inscripción.')
    }
    setGuardando(true)
    setError(null)
    const limpias = Object.fromEntries(
      todas.flatMap((c) => {
        const n = normalizarClase(clases[c] ?? '')
        return n ? [[c, n]] : []
      }),
    )
    const err = await Packs.guardar(mio.anio, mio.pack, todas, limpias)
    setGuardando(false)
    if (err) return setError(err)
    Analytics.evento('pack_materias')
    if (cuatri === 2) Packs.segundoRespondido(ciclo)
    const marcadas = marcar ? aMarcar : []
    if (marcadas.length) {
      const inverso = store.setEstados(Object.fromEntries(marcadas.map((c) => [c, 'cursando' as const])))
      toast.show(
        `Guardé tus materias y marqué ${marcadas.length} como cursando`,
        'info',
        { label: 'Deshacer', run: () => store.setEstados(inverso) },
      )
    } else {
      toast.show('Guardé tus materias')
    }
    onListo()
  }

  const fila = (c: string) => {
    const on = elegidas.includes(c)
    const m = miPlan.materia(c)
    const e = estado(c)
    // el cuatrimestre ya lo dice el título: acá, solo lo que se sale de lo esperado
    const detalle = [
      m?.cuatri === 0 && 'anual',
      m && m.anio !== mio.anio && textoAnio(m.anio),
      e === 'cursando' && 'ya la cursás',
      e === 'final' && 'la tenés para final',
    ]
      .filter(Boolean)
      .join(' · ')
    return (
      <li key={c} className="pk-fila">
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          className={'pk-check' + (on ? ' on' : '')}
          disabled={!on && lleno}
          onClick={() => alternar(c)}
        >
          <span className="pk-casilla" aria-hidden="true">
            {on && (
              <svg viewBox="0 0 16 16" width="12" height="12">
                <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <span className="pk-check-tx">
            <span>{nombre(c)}</span>
            {detalle && <small>{detalle}</small>}
          </span>
        </button>
        {on && (
          <input
            className={'gr-input pk-clase' + (claseMal(c) ? ' mal' : '')}
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="N° de clase"
            maxLength={MAX_CARACTERES_CLASE + 4}
            aria-label={`Número de clase de ${nombre(c)}`}
            aria-invalid={claseMal(c)}
            value={clases[c] ?? ''}
            onChange={(e) => {
              const v = e.target.value
              setClases((xs) => ({ ...xs, [c]: v }))
            }}
          />
        )}
      </li>
    )
  }

  return (
    <div className="pk-editor" role="group" aria-label={`Tus materias de ${ciclo}`}>
      <h3 className="gr-sub">
        ¿En qué materias te inscribiste? <span className="pk-cuatri">{cuatri}° cuatrimestre</span>
      </h3>
      <p className="pk-editor-ayuda">
        Destildá las del pack a las que no te anotaste y sumá las que agregaste a mano. Si sabés
        el número de clase de cada una, cargalo: con eso ven si están en la misma clase.
        {cuatri === 1 && ' Las del 2° cuatrimestre te las preguntamos en julio, cuando empiece.'}
      </p>

      {delPack.length > 0 && <small className="pk-editor-sec">Del pack · {textoAnio(mio.anio)}</small>}
      {delPack.length > 0 && <ul className="pk-checks">{delPack.map(fila)}</ul>}

      {aMano.length > 0 && (
        <>
          <small className="pk-editor-sec">Las que sumaste</small>
          <ul className="pk-checks">
            {aMano.map(fila)}
          </ul>
        </>
      )}

      {paraAgregar.length > 0 && (
        <label className="pk-agregar">
          <span className="flabel">Sumar otra materia</span>
          <select
            className="gr-input"
            value=""
            disabled={lleno}
            onChange={(e) => {
              const c = e.target.value
              if (c) setElegidas((xs) => (xs.includes(c) || xs.length >= MAX_MATERIAS ? xs : [...xs, c]))
            }}
          >
            <option value="">Elegí una…</option>
            {aniosParaAgregar.map((a) => (
              <optgroup key={a} label={textoAnio(a)}>
                {paraAgregar
                  .filter((m) => m.anio === a)
                  .map((m) => (
                    <option key={m.cod} value={m.cod}>
                      {nombre(m.cod)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      {aMarcar.length > 0 && (
        <button
          type="button"
          role="checkbox"
          aria-checked={marcar}
          className={'pk-check pk-marcar' + (marcar ? ' on' : '')}
          onClick={() => setMarcar((v) => !v)}
        >
          <span className="pk-casilla" aria-hidden="true">
            {marcar && (
              <svg viewBox="0 0 16 16" width="12" height="12">
                <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <span className="pk-check-tx">
            <span>Marcar como cursando las del {cuatri}° cuatrimestre</span>
            <small>
              {aMarcar.length} {plural(aMarcar.length, 'materia', 'materias')} en tu plan
            </small>
          </span>
        </button>
      )}

      <p className="gr-aviso">Tus amigos van a ver tu pack, en qué materias te inscribiste y en qué clase.</p>
      {error && <p className="gr-error">{error}</p>}
      <div className="pk-editor-btns">
        <button className="lnk" type="button" onClick={onCancelar}>
          Cancelar
        </button>
        <button className="btn" type="button" disabled={guardando} onClick={() => void guardar()}>
          {guardando ? 'Guardando…' : elegidas.length ? `Guardar ${elegidas.length}` : 'Guardar sin materias'}
        </button>
      </div>
    </div>
  )
}

function FormPack({
  ciclo,
  inicial,
  mio,
  conocidos,
  amigosEn,
  onListo,
  onCancelar,
}: {
  ciclo: number
  inicial: { anio: number; pack: string } | null
  mio: PackElegido | null
  /** Los packs que ya cargó alguien de tu carrera este año (solo año y número). */
  conocidos: readonly PacksDelAnio[]
  /** `año:pack` → los nombres de tus amigos que están ahí. */
  amigosEn: ReadonlyMap<string, string[]>
  onListo: (sinMaterias: boolean) => void
  onCancelar?: () => void
}) {
  // los años del plan activo, y de entrada el de la mayoría de tus materias disponibles
  const anios = miPlan.anios.map((a) => a.year)
  const [anio, setAnio] = useState(
    () =>
      inicial?.anio ??
      anioSugerido(
        Amigos.miLista()
          .disponibles.filter((d) => d.u === miPlan.def.universidad)
          .map((d) => miPlan.materia(d.c)?.anio)
          .filter((n): n is number => n !== undefined),
      ),
  )
  const [texto, setTexto] = useState(inicial?.pack ?? '')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pack = normalizarPack(texto)

  // La lista del campo (5-dic: "que al escribirlo ya te tire lo que existe, no abajo").
  // Los packs de ESE año que contienen lo que escribiste —primero los que empiezan
  // así—; los de tus amigos dicen quién. Elegir uno lo escribe; Guardar sigue siendo tuyo.
  const [abierta, setAbierta] = useState(false)
  const [activa, setActiva] = useState(-1)
  const busca = texto.replace(/\D/g, '')
  const opciones = (conocidos.find((g) => g.anio === anio)?.packs ?? [])
    .filter((n) => n.includes(busca))
    .sort((a, b) => Number(!a.startsWith(busca)) - Number(!b.startsWith(busca)) || a.localeCompare(b))
  const mostrar = abierta && opciones.length > 0 && !(opciones.length === 1 && opciones[0] === pack)
  const elegir = (n: string) => {
    setTexto(n)
    setAbierta(false)
    setActiva(-1)
  }
  const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!mostrar) {
      if (e.key === 'ArrowDown') setAbierta(true)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const paso = e.key === 'ArrowDown' ? 1 : -1
      setActiva((i) => (i + paso + opciones.length) % opciones.length)
    } else if (e.key === 'Enter' && activa >= 0) {
      e.preventDefault()
      elegir(opciones[activa])
    } else if (e.key === 'Escape') {
      // cierra la lista, no el panel
      e.stopPropagation()
      setAbierta(false)
    }
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!pack) return setError('El pack es un número, como 1478.')
    if (enviando) return
    setEnviando(true)
    setError(null)
    // cambiar el número no borra tus materias ni sus clases; cambiar de año sí (son de otro año)
    const mismoAnio = mio !== null && mio.anio === anio
    const materias = mismoAnio ? mio.materias : []
    const err = await Packs.guardar(anio, pack, materias, mismoAnio ? mio.clases : {})
    setEnviando(false)
    if (err) return setError(err)
    Analytics.evento('pack_elegido')
    toast.show(`Guardaste el ${pack} como tu pack`)
    onListo(materias.length === 0)
  }

  return (
    <form className="pk-form" onSubmit={enviar} aria-label={`Tu pack de ${ciclo}`}>
      <div className="pk-campos">
        <label className="pk-campo">
          <span className="flabel">Año</span>
          <select className="gr-input" value={anio} onChange={(e) => setAnio(Number(e.target.value))}>
            {anios.map((n) => (
              <option key={n} value={n}>
                {textoAnio(n)}
              </option>
            ))}
          </select>
        </label>
        <label className="pk-campo pk-campo-num">
          <span className="flabel">Pack</span>
          <input
            className="gr-input"
            type="text"
            inputMode="numeric"
            placeholder="1478"
            maxLength={MAX_DIGITOS_PACK + 2}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={mostrar}
            aria-controls="pk-sug"
            aria-activedescendant={mostrar && activa >= 0 ? `pk-sug-${opciones[activa]}` : undefined}
            value={texto}
            onFocus={() => setAbierta(true)}
            onBlur={() => setAbierta(false)}
            onKeyDown={teclas}
            onChange={(e) => {
              setTexto(e.target.value)
              setAbierta(true)
              setActiva(-1)
            }}
          />
          {mostrar && (
            <ul className="pk-sug" id="pk-sug" role="listbox" aria-label={`Packs de ${textoAnio(anio)}`}>
              <li className="pk-sug-tit" role="presentation">
                Ya cargados · {textoAnio(anio)}
              </li>
              {opciones.map((n, i) => {
                const quienes = amigosEn.get(`${anio}:${n}`) ?? []
                return (
                  <li
                    key={n}
                    id={`pk-sug-${n}`}
                    role="option"
                    aria-selected={i === activa}
                    className={'pk-sug-op' + (i === activa ? ' activa' : '')}
                    // mousedown y no click: si no, el blur del campo cierra la lista antes
                    onMouseDown={(e) => {
                      e.preventDefault()
                      elegir(n)
                    }}
                    onMouseEnter={() => setActiva(i)}
                  >
                    <b>{n}</b>
                    {mio?.pack === n && mio.anio === anio ? (
                      <span className="pk-sug-mio">tu pack</span>
                    ) : (
                      quienes.length > 0 && <span className="pk-sug-quien">{quienes.join(', ')}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </label>
        <button className="btn" type="submit" disabled={!pack || enviando}>
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <p className="gr-aviso">Tus amigos van a poder ver a qué pack te anotás.</p>
      {error && <p className="gr-error">{error}</p>}
      {onCancelar && (
        <button className="lnk" type="button" onClick={onCancelar}>
          Cancelar
        </button>
      )}
    </form>
  )
}
