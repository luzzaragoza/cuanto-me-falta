import { useMemo, useState, type CSSProperties, type FormEvent } from 'react'
import { Packs, usePacks } from '../state/packs'
import { Amigos } from '../state/amigos'
import type { Amigo } from '../lib/amigos'
import {
  MAX_DIGITOS_PACK,
  anioSugerido,
  normalizarPack,
  periodoDeInscripcion,
  siguientePeriodo,
  textoAnio,
  textoPeriodo,
  type Periodo,
} from '../lib/packs'
import { PLANES } from '../data/planes'
import { PlanActivo } from '../state/planActivo'
import { plan as miPlan } from '../domain/Plan'
import { FotoPersona } from './FotoPersona'
import { toast } from '../lib/toast'
import { Analytics } from '../lib/analytics'

/**
 * "Inscripción": a qué pack te anotás, a cuál tus amigos, y los números que ya cargó tu
 * carrera. De los que no son tus amigos se ve SOLO el número: ni quién, ni cuántos.
 */
export function PackBloque({ amigos }: { amigos: readonly Amigo[] }) {
  const { periodo, mio, deAmigos, conocidos, cargando, error } = usePacks()
  const [editando, setEditando] = useState(false)
  // recién guardado: el ticket entra con un golpe de sello (no al abrir la pestaña)
  const [recien, setRecien] = useState(false)
  const [prellenado, setPrellenado] = useState<{
    anio: number
    pack: string
  } | null>(null)

  const opciones = useMemo(() => {
    const hoy = periodoDeInscripcion(new Date())
    return [hoy, siguientePeriodo(hoy)]
  }, [])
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

  /** "Anotarme al mismo": un toque y queda guardado, sin pasar por el formulario. */
  const anotarme = async (anio: number, pack: string) => {
    if (anotando) return
    setAnotando(pack)
    const err = await Packs.elegir(anio, pack)
    setAnotando(null)
    if (err) return toast.show(err, 'warn')
    Analytics.evento('pack_elegido')
    toast.show(`Te anotás al pack ${pack}`)
    setPrellenado(null)
    setEditando(false)
    setRecien(true)
  }

  const elegirDeLaLista = (anio: number, pack: string) => {
    setPrellenado({ anio, pack })
    setEditando(true)
  }

  return (
    <section className="gr-bloque pk">
      <div className="pk-seg" role="radiogroup" aria-label="Cuatrimestre">
        {opciones.map((o) => {
          const on = o.ciclo === periodo.ciclo && o.periodo === periodo.periodo
          return (
            <button
              key={`${o.ciclo}-${o.periodo}`}
              type="button"
              role="radio"
              aria-checked={on}
              className={'pk-seg-op' + (on ? ' on' : '')}
              onClick={() => {
                if (on) return
                setEditando(false)
                void Packs.cambiarPeriodo(o)
              }}
            >
              <b>{o.periodo}° cuatrimestre</b>
              <small>{o.ciclo}</small>
            </button>
          )
        })}
      </div>
      {carrera && <p className="pk-carrera">{carrera}</p>}

      {error && <p className="gr-error">{error}</p>}

      {mio && !editando ? (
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
                })
              }
            >
              Borrar
            </button>
          </span>
        </div>
      ) : (
        !error && (
          <FormPack
            key={`${periodo.ciclo}-${periodo.periodo}-${prellenado?.pack ?? mio?.pack ?? ''}`}
            periodo={periodo}
            inicial={prellenado ?? (mio ? { anio: mio.anio, pack: mio.pack } : null)}
            onListo={() => {
              setRecien(true)
              setEditando(false)
              setPrellenado(null)
            }}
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
                  {juntos ? (
                    <span className="pk-juntos">Con vos</span>
                  ) : (
                    !otraCarrera && (
                      <button
                        type="button"
                        className="pk-mismo"
                        disabled={anotando !== null}
                        onClick={() => void anotarme(p.anio, p.pack)}
                      >
                        {anotando === p.pack ? 'Anotando…' : 'Anotarme al mismo'}
                      </button>
                    )
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {conocidos.length > 0 && (
        <div className="pk-conocidos">
          <h3 className="gr-sub">Packs que ya cargaron de tu carrera</h3>
          {conocidos.map((g) => (
            <div key={g.anio} className="pk-anio">
              <span>{textoAnio(g.anio)}</span>
              <span className="pk-chips">
                {g.packs.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={'pk-chip' + (mio?.pack === n ? ' mio' : '')}
                    title={mio?.pack === n ? 'Tu pack' : `Anotarme al ${n}`}
                    disabled={mio?.pack === n && !editando}
                    onClick={() => elegirDeLaLista(g.anio, n)}
                  >
                    {n}
                  </button>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}

      {cargando && !mio && !conocidos.length && !error && <p className="gr-cargando">Buscando packs…</p>}
    </section>
  )
}

function FormPack({
  periodo,
  inicial,
  onListo,
  onCancelar,
}: {
  periodo: Periodo
  inicial: { anio: number; pack: string } | null
  onListo: () => void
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

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!pack) return setError('El pack es un número, como 1478.')
    if (enviando) return
    setEnviando(true)
    setError(null)
    const err = await Packs.elegir(anio, pack)
    setEnviando(false)
    if (err) return setError(err)
    Analytics.evento('pack_elegido')
    toast.show(`Te anotás al pack ${pack}`)
    onListo()
  }

  return (
    <form className="pk-form" onSubmit={enviar} aria-label={`Tu pack para ${textoPeriodo(periodo)}`}>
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
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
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
