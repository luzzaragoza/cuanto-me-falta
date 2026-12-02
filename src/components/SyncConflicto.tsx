import { Sync, type Conflicto } from '../state/sync'

/**
 * Modal de conflicto del sync: la nube y la memoria local tienen progreso
 * distinto y la app no puede decidir sola sin perder datos. Aparece solo la
 * primera vez que la cuenta se usa en un dispositivo que ya tenía avance, o si
 * los dos lados avanzaron a la vez (lo cotidiano se resuelve solo con la base
 * de última sincronización). No se puede cerrar sin elegir — mientras tanto no
 * se sube nada.
 */
const marcadas = (n: number) => (n === 1 ? '1 materia marcada' : `${n} materias marcadas`)

export function SyncConflicto({ conflicto }: { conflicto: Conflicto }) {
  return (
    <div className="modal show">
      <div className="sheet">
        <h2>Hay dos avances distintos</h2>
        <p className="m-desc">Elegí con cuál seguir. El otro se reemplaza.</p>

        <div className="conf-opts">
          <button className="conf-opt" onClick={() => Sync.resolverConflicto('nube')}>
            <b>El de tu cuenta</b>
            <small>{marcadas(conflicto.marcadasCuenta)}</small>
          </button>
          <button className="conf-opt" onClick={() => Sync.resolverConflicto('local')}>
            <b>El de este dispositivo</b>
            <small>{marcadas(conflicto.marcadasLocal)}</small>
          </button>
        </div>
      </div>
    </div>
  )
}
