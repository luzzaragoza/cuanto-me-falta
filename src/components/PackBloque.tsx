import { useMemo, useState, type FormEvent } from 'react'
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

const base = import.meta.env.BASE_URL

/**
 * "Inscripción": a qué pack te anotás, a cuál tus amigos, y los números que ya cargó tu
 * carrera. De los que no son tus amigos se ve SOLO el número: ni quién, ni cuántos.
 */
export function PackBloque({ amigos }: { amigos: readonly Amigo[] }) {
  const { periodo, mio, deAmigos, conocidos, cargando, error } = usePacks()
  const [editando, setEditando] = useState(false)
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
  const conAmigos = deAmigos.filter((p) => nombres.has(p.userId))

  const elegirDeLaLista = (anio: number, pack: string) => {
    setPrellenado({ anio, pack })
    setEditando(true)
  }

  return (
    <section className="gr-bloque pk">
      <h3 className="gr-bloque-t">Inscripción</h3>
      <div className="pk-cuando">
        <select
          className="pk-periodo"
          aria-label="Cuatrimestre"
          value={`${periodo.ciclo}-${periodo.periodo}`}
          onChange={(e) => {
            const p = opciones.find((o) => `${o.ciclo}-${o.periodo}` === e.target.value)
            if (p) {
              setEditando(false)
              void Packs.cambiarPeriodo(p)
            }
          }}
        >
          {opciones.map((o) => (
            <option key={`${o.ciclo}-${o.periodo}`} value={`${o.ciclo}-${o.periodo}`}>
              {textoPeriodo(o)}
            </option>
          ))}
        </select>
        {carrera && <small>{carrera}</small>}
      </div>

      {error && <p className="gr-error">{error}</p>}

      {mio && !editando ? (
        <div className="pk-mio">
          <span className="pk-mio-tx">
            <small>Tu pack</small>
            <b className="pk-num">{mio.pack}</b>
            <small>{textoAnio(mio.anio)}</small>
          </span>
          <span className="pk-mio-btns">
            <button className="lnk" type="button" onClick={() => setEditando(true)}>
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
              setEditando(false)
              setPrellenado(null)
            }}
            onCancelar={mio ? () => setEditando(false) : undefined}
          />
        )
      )}

      {conAmigos.length > 0 && (
        <>
          <small className="pk-sub">Tus amigos</small>
          <ul className="pk-amigos" aria-label="Tus amigos">
            {conAmigos.map((p) => {
              const a = nombres.get(p.userId) as Amigo
              const otraCarrera = p.planId !== PlanActivo.id()
              const juntos = !otraCarrera && mio?.pack === p.pack
              return (
                <li key={`${p.userId}-${p.planId}`} className={juntos ? 'juntos' : ''}>
                  <FotoPersona className="gr-ini" nombre={a.nombre} foto={a.foto} />
                  <span className="pk-amigo-tx">
                    <b>{a.nombre}</b>
                    <small>
                      {otraCarrera
                        ? (PLANES.find((x) => x.id === p.planId)?.carrera ?? 'otra carrera')
                        : textoAnio(p.anio)}
                    </small>
                  </span>
                  <span className="pk-num">{p.pack}</span>
                  {juntos && <span className="pk-juntos">con vos</span>}
                </li>
              )
            })}
          </ul>
        </>
      )}

      {conocidos.length > 0 && (
        <div className="pk-conocidos">
          <small className="pk-sub">Packs que ya cargaron de tu carrera</small>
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
      <p className="gr-aviso">
        Tus amigos ven a qué pack te anotás. El resto de tu carrera ve solo el número, sin tu nombre.{' '}
        <a href={`${base}privacidad.html`} target="_blank" rel="noreferrer">
          Privacidad
        </a>
      </p>
      {error && <p className="gr-error">{error}</p>}
      {onCancelar && (
        <button className="lnk" type="button" onClick={onCancelar}>
          Cancelar
        </button>
      )}
    </form>
  )
}
