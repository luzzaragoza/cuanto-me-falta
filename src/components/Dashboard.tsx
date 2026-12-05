import type { DB } from '../types'
import { avanceDe } from '../domain/Avance'
import { plan } from '../domain/Plan'

interface Props {
  db: DB
  onOpenTree: () => void
}

const Flecha = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** Un árbol de juguete para la entrada del árbol: lo que necesita antes (naranja), la
 *  materia, y lo que habilita después (verde). Es un dibujo: dice "esto es el árbol"
 *  sin palabras, como el fondo de la bienvenida. */
const MiniArbol = () => (
  <svg className="nt-mini" viewBox="0 0 248 120" aria-hidden="true">
    <g className="mn-up" fill="none" strokeWidth="2">
      <path d="M58 30 C80 30 76 60 98 60" />
      <path d="M58 90 C80 90 76 60 98 60" />
    </g>
    <g className="mn-down" fill="none" strokeWidth="2">
      <path d="M150 60 C172 60 168 24 190 24" />
      <path d="M150 60 C172 60 168 96 190 96" />
    </g>
    <rect className="mn-n mn-u" x="6" y="18" width="52" height="24" rx="6" />
    <rect className="mn-n mn-u" x="6" y="78" width="52" height="24" rx="6" />
    <rect className="mn-n mn-c" x="98" y="46" width="52" height="28" rx="7" />
    <rect className="mn-n mn-d" x="190" y="12" width="52" height="24" rx="6" />
    <rect className="mn-n mn-d" x="190" y="84" width="52" height="24" rx="6" />
  </svg>
)

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios)

export function Dashboard({ db, onOpenTree }: Props) {
  const av = avanceDe(db)
  const a = av.conteos
  const mats = plan.materias()
  const disponibles = mats.filter((m) => av.disponible(m.cod)).length
  const faltan = a.total - a.aprobadas

  /** La clase de un casillero del mapa. "Disponible" no es un estado: es una
   *  pendiente que ya se puede cursar, y es la única que va resaltada. */
  const celda = (cod: string) => {
    const e = av.estado(cod)
    return e === 'pendiente' && av.disponible(cod) ? 'avail' : e
  }

  return (
    <section className="dash">
      <div className="hero">
        <div className="hero-top">
          <div className="hero-tx">
            {/* Primero lo que ya hiciste; lo que falta, debajo y más chico. */}
            {faltan === 0 ? (
              <>
                <h2 className="hero-tit">
                  Ya <span className="hero-n">no te falta nada</span>
                </h2>
                <p className="hero-sub">
                  Aprobaste {a.total === 1 ? 'la única materia' : `las ${a.total} materias`}.
                </p>
              </>
            ) : a.aprobadas === 0 ? (
              <>
                <h2 className="hero-tit">
                  Tu carrera: {a.total} {plural(a.total, 'materia', 'materias')}
                </h2>
                <p className="hero-sub">Marcá las que ya aprobaste y te decimos cuánto te falta.</p>
              </>
            ) : (
              <>
                <h2 className="hero-tit">
                  Llevás <span className="hero-n">{a.aprobadas}</span> de {a.total}{' '}
                  {plural(a.total, 'materia', 'materias')}
                </h2>
                <p className="hero-sub">
                  {plural(faltan, 'Te falta', 'Te faltan')} {faltan} para recibirte
                </p>
              </>
            )}
          </div>
          <div className="bignum">
            <span className="num">
              {a.pct}
              <small>%</small>
            </span>
            <span className="cap">de la carrera</span>
          </div>
        </div>

        {/* El mapa de la carrera: un casillero por materia, un bloque por año y una
            fila por cuatrimestre. Es un dibujo, no un control — los conteos de abajo
            y el plan dicen lo mismo en texto. */}
        <div
          className="mapa"
          role="img"
          aria-label={`Mapa de la carrera: ${a.aprobadas} aprobadas, ${a.final} pendientes de final, ${a.cursando} cursando y ${a.pendientes} pendientes, de ${a.total} materias.`}
        >
          {plan.anios.map((anio) => (
            <div className="mapa-anio" key={anio.year}>
              <span className="mapa-lbl">{anio.year}° año</span>
              <div className="mapa-filas">
                {anio.cuatris.map((q) => (
                  <div className="mapa-fila" key={q.n}>
                    {q.mats.map((m) => (
                      <i key={m.cod} className={celda(m.cod)} title={av.nombreDe(m.cod)} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="counts">
          <span className="c">
            <i className="d-ap" />
            <b>{a.aprobadas}</b> aprobadas
          </span>
          <span className="c">
            {/* Mitad llena: la cursada está, falta el final. La forma dice lo mismo
                que el color, que es lo que sostiene la distinción sin depender del matiz. */}
            <i className="d-fi" />
            <b>{a.final}</b> pend. de final
          </span>
          <span className="c">
            <i className="d-cu" />
            <b>{a.cursando}</b> cursando
          </span>
          <span className="c">
            <i className="d-pe" />
            <b>{a.pendientes}</b> pendientes
          </span>
          {disponibles > 0 && (
            <span className="c">
              <i className="d-av" />
              <b>{disponibles}</b> {plural(disponibles, 'disponible', 'disponibles')}
            </span>
          )}
        </div>
      </div>

      {/* El árbol es la vista más fuerte de la app: la entrada principal, en el medio.
          Notas y Amigos viven a los costados (ver Lateral). */}
      <button className="nt-arbol" type="button" onClick={onOpenTree}>
        <span className="nt-tx">
          <span className="nt-t">Árbol de correlativas</span>
          <span className="nt-d">
            {disponibles > 0
              ? `${disponibles} ${plural(disponibles, 'materia que podés', 'materias que podés')} cursar`
              : 'Qué necesitás y qué habilita cada una'}
          </span>
          <span className="nt-cta">
            Ver el árbol
            <Flecha />
          </span>
        </span>
        <MiniArbol />
      </button>
    </section>
  )
}
