// La facultad de un plan: una de las que ya tiene la universidad, o una nueva.
//
// Es obligatoria (025): el selector de carrera de los alumnos agrupa por esto. Lo usa el
// alta (se crea todo junto al final) y el editor (se guarda al toque: no se publica, ver
// `repo.cambiarFacultad`).

import { useEffect, useState } from 'react'
import { repo, type FacultadAdmin } from '../state/admin'
import { NUEVA, resolverEleccion, type EleccionFacultad } from '../lib/facultad'


export function CampoFacultad({
  facultades,
  valor,
  onCambiar,
  disabled,
  autoFocusNueva,
}: {
  /** Solo las de la universidad del plan. */
  facultades: readonly FacultadAdmin[]
  valor: EleccionFacultad
  onCambiar: (e: EleccionFacultad) => void
  disabled?: boolean
  autoFocusNueva?: boolean
}) {
  // Sin facultades cargadas (universidad nueva) no hay nada que elegir: va directo el
  // campo de texto.
  const escribiendo = facultades.length === 0 || (valor !== null && 'nueva' in valor)
  const sel = valor === null ? '' : 'id' in valor ? String(valor.id) : NUEVA

  return (
    <div className="cp-fac">
      {facultades.length > 0 && (
        <select
          className="cp-in"
          value={sel}
          disabled={disabled}
          aria-label="Facultad"
          onChange={(e) => {
            const v = e.target.value
            if (v === NUEVA) onCambiar({ nueva: '' })
            else if (v === '') onCambiar(null)
            else onCambiar({ id: Number(v) })
          }}
        >
          <option value="" disabled>
            Elegí la facultad
          </option>
          {facultades.map((f) => (
            <option key={f.id} value={f.id}>
              {f.nombre}
            </option>
          ))}
          <option value={NUEVA}>+ Otra facultad…</option>
        </select>
      )}
      {escribiendo && (
        <input
          className="cp-in"
          value={valor !== null && 'nueva' in valor ? valor.nueva : ''}
          disabled={disabled}
          onChange={(e) => onCambiar({ nueva: e.target.value })}
          placeholder="Ciencias Económicas"
          aria-label="Nombre de la facultad nueva"
          autoFocus={autoFocusNueva && facultades.length > 0}
        />
      )}
    </div>
  )
}

/**
 * La facultad en la barra del editor. Elegir una que ya existe se guarda al toque; una
 * nueva pide confirmar el nombre (si no, se crearía una por cada tecla).
 */
export function FacultadEnEditor({
  planId,
  universidad,
  puedeEditar,
  onError,
}: {
  planId: string
  universidad: string
  puedeEditar: boolean
  onError: (msg: string) => void
}) {
  const [facultades, setFacultades] = useState<FacultadAdmin[]>([])
  const [actual, setActual] = useState<number | null>(null)
  const [eleccion, setEleccion] = useState<EleccionFacultad>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    let vivo = true
    Promise.all([repo.cargarFacultades(), repo.facultadDelPlan(planId)])
      .then(([fs, id]) => {
        if (!vivo) return
        setFacultades(fs.filter((f) => f.universidad === universidad))
        setActual(id)
        setEleccion(id === null ? null : { id })
      })
      .catch((e: unknown) => vivo && onError(e instanceof Error ? e.message : String(e)))
    return () => {
      vivo = false
    }
  }, [planId, universidad, onError])

  const guardar = async (e: EleccionFacultad): Promise<void> => {
    const fac = resolverEleccion(e, facultades)
    if (fac === null || ('nueva' in fac && !fac.nueva.trim())) return
    setGuardando(true)
    try {
      const id = 'id' in fac ? fac.id : await repo.crearFacultad(universidad, fac.nueva.trim())
      if (id !== actual) await repo.cambiarFacultad(planId, id)
      if ('nueva' in fac) setFacultades((await repo.cargarFacultades()).filter((f) => f.universidad === universidad))
      setActual(id)
      setEleccion({ id })
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err))
      setEleccion(actual === null ? null : { id: actual })
    } finally {
      setGuardando(false)
    }
  }

  const nombre = facultades.find((f) => f.id === actual)?.nombre
  if (!puedeEditar) return nombre ? <span className="ed-fac-tx">{nombre}</span> : null

  const escribiendo = eleccion !== null && 'nueva' in eleccion
  return (
    <span className="ed-fac">
      <CampoFacultad
        facultades={facultades}
        valor={eleccion}
        disabled={guardando}
        autoFocusNueva
        onCambiar={(e) => {
          setEleccion(e)
          if (e !== null && 'id' in e) void guardar(e)
        }}
      />
      {escribiendo && (
        <span className="ed-fac-acc">
          <button
            type="button"
            className="btn ed-fac-btn"
            disabled={guardando || !eleccion.nueva.trim()}
            onClick={() => void guardar(eleccion)}
          >
            {guardando ? 'Guardando…' : 'Crear y usar'}
          </button>
          <button
            type="button"
            className="lnk"
            disabled={guardando}
            onClick={() => setEleccion(actual === null ? null : { id: actual })}
          >
            Cancelar
          </button>
        </span>
      )}
    </span>
  )
}
