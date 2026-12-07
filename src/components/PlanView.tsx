import { Fragment, useState } from 'react'
import type { DB } from '../types'
import { plan } from '../domain/Plan'
import { PlanActivo } from '../state/planActivo'
import { avanceDe } from '../domain/Avance'
import { store } from '../state/store'
import { toast } from '../lib/toast'
import { Analytics } from '../lib/analytics'
import { MateriaRow } from './MateriaRow'
import { CorrPanel } from './CorrPanel'
import { useCompaneros } from '../state/companeros'

interface Props {
  db: DB
  openCod: string | null
  onOpen: (cod: string, anchor: HTMLElement) => void
  onVerArbol: (cod: string) => void
}

const rowId = (cod: string) => `mat-${cod}`

const IcoCheck = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
)
const IcoDeshacer = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9h10a5 5 0 0 1 0 10H9" />
    <path d="M7.5 5 3.5 9l4 4" />
  </svg>
)

/** Banda de hito: el título que se obtiene al completar las materias que tiene arriba.
 *  Va al pie del año (o del cuatrimestre, si el hito cae a mitad de año), no en el
 *  encabezado: pedido de los usuarios del soft-launch.
 *
 *  `obtenido` cambia la banda de "meta que viene" a "logro conseguido": es la única
 *  parte del plan que celebra algo, y hasta ahora se veía igual estuviera o no.
 *
 *  La banda pendiente NO lleva leyenda (Luz, 8-sep: "se entiende por el color", y es
 *  cierto: cambian el fondo, el borde, el birrete y la tinta). "al completar todo lo
 *  anterior" además era una instrucción, repetida en cada hito del plan. La palabra
 *  del logro sí se queda: es una sola, y es lo único que separa los dos estados sin
 *  depender del color — que es la regla que el resto de la app ya respeta. */
function TituloHito({ nombre, obtenido }: { nombre: string; obtenido: boolean }) {
  return (
    <div className={'titulo-hito' + (obtenido ? ' ok' : '')}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3 1 8l11 5 9-4.09V15h2V8z" />
        <path d="M5 11.18V15c0 1.66 3.13 3 7 3s7-1.34 7-3v-3.82l-7 3.18z" />
      </svg>
      <span className="th-k">Título:</span>
      <span className="th-n">{nombre}</span>
      {obtenido && <span className="th-e">obtenido</span>}
    </div>
  )
}

export function PlanView({ db, openCod, onOpen, onVerArbol }: Props) {
  const companeros = useCompaneros()
  const [corr, setCorr] = useState<Set<string>>(new Set())
  const [flash, setFlash] = useState<string | null>(null)

  const toggleCorr = (cod: string) =>
    setCorr((prev) => {
      const next = new Set(prev)
      if (next.has(cod)) next.delete(cod)
      else next.add(cod)
      return next
    })

  /** Interruptor de año: aprueba el año entero, o lo deja en blanco si ya lo
   *  estaba. Un solo commit (una escritura, un push) y siempre con "Deshacer",
   *  porque pisa lo que hubiera marcado. */
  const toggleAnio = (year: number) => {
    const cods = plan.codsDelAnio(year)
    const destino = avanceDe(db).decidirAnio(cods)
    const inverso = store.setEstados(Object.fromEntries(cods.map((c) => [c, destino])))
    const av = avanceDe(store.getSnapshot()).conteos
    Analytics.activacion(av.aprobadas + av.final + av.cursando, PlanActivo.id()) // suele ser LA activación
    Analytics.evento('anio_marcado')
    toast.show(
      destino === 'aprobada'
        ? `${year}° año: ${cods.length} materias aprobadas.`
        : `${year}° año: ${cods.length} materias sin marcar.`,
      'info',
      { label: 'Deshacer', run: () => store.setEstados(inverso) },
    )
  }

  // navegar a una materia desde un chip: scroll + una pasada de resaltador
  const goTo = (cod: string) => {
    document.getElementById(rowId(cod))?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlash(cod)
    window.setTimeout(() => setFlash((f) => (f === cod ? null : f)), 1100)
  }

  const av0 = avanceDe(db)
  // Avance por año, para el resumen y la barrita del encabezado.
  const porAnio = new Map(av0.porAnio.map((a) => [a.year, a]))
  // Hitos por nombre de título: la banda necesita saber si ya está obtenido.
  const hitoDe = new Map(av0.hitos.map((h) => [h.titulo, h]))

  return (
    <div id="plan">
      {plan.anios.map((anio) => {
        const completo = av0.decidirAnio(plan.codsDelAnio(anio.year)) === 'pendiente'
        const av = porAnio.get(anio.year)
        const ancho = (n = 0) => ({ width: av && av.total ? `${(n / av.total) * 100}%` : '0%' })
        return (
        <section className="year" key={anio.year}>
          <div className="yhead">
            <div className="ytx">
              <h2 className="ytit">
                <span className="ytit-n">{anio.year}°</span> año
              </h2>
              <span className="yres">{av ? `${av.aprobadas} de ${av.total} aprobadas` : ''}</span>
            </div>
            {/* Los mismos tres tramos que el mapa de arriba y que la barra del PDF:
                así el año que estás cursando se ve desde su encabezado. */}
            <span
              className="ybar"
              role="img"
              aria-label={
                av
                  ? `${av.aprobadas} aprobadas, ${av.final} pendientes de final y ${av.cursando} cursando, de ${av.total}`
                  : ''
              }
            >
              <i className="ap" style={ancho(av?.aprobadas)} />
              <i className="fi" style={ancho(av?.final)} />
              <i className="cu" style={ancho(av?.cursando)} />
            </span>
            <button
              className={'ybtn' + (completo ? ' undo' : '')}
              type="button"
              onClick={() => toggleAnio(anio.year)}
              aria-label={`${completo ? 'Desmarcar' : 'Aprobar'} todas las materias de ${anio.year}° año`}
            >
              {completo ? <IcoDeshacer /> : <IcoCheck />}
              <span>{completo ? 'Desmarcar el año' : 'Aprobar todo el año'}</span>
            </button>
          </div>
          <div className="cuatris">
            {anio.cuatris.map((q) => (
              <div className="cuati" key={q.n}>
                <h3>{q.n}° cuatrimestre</h3>
                {q.mats.map((m) => (
                  <Fragment key={m.cod}>
                    <MateriaRow
                      id={rowId(m.cod)}
                      cod={m.cod}
                      nom={av0.nombreDe(m.cod)}
                      estado={db.states[m.cod] ?? 'pendiente'}
                      disponible={av0.disponible(m.cod)}
                      companeros={companeros.get(`${plan.def.universidad}:${m.cod}`)}
                      abierto={openCod === m.cod}
                      flash={flash === m.cod}
                      corrAbierto={corr.has(m.cod)}
                      onOpen={(anchor) => onOpen(m.cod, anchor)}
                      onToggleCorr={() => toggleCorr(m.cod)}
                    />
                    {corr.has(m.cod) && (
                      <CorrPanel cod={m.cod} db={db} onGoTo={goTo} onVerArbol={onVerArbol} />
                    )}
                  </Fragment>
                ))}
                {q.titulo && (
                  <TituloHito nombre={q.titulo} obtenido={hitoDe.get(q.titulo)?.ok ?? false} />
                )}
              </div>
            ))}
          </div>
          {anio.titulo && (
            <TituloHito nombre={anio.titulo} obtenido={hitoDe.get(anio.titulo)?.ok ?? false} />
          )}
        </section>
        )
      })}
    </div>
  )
}
