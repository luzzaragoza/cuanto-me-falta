import { useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import type { DB } from '../types'
import { MAX_NOMBRE_OPTATIVA } from '../types'
import { plan } from '../domain/Plan'
import { store } from '../state/store'
import { buscarOptativas, normalizar, type Optativa } from '../lib/optativas'

/**
 * El nombre de una optativa, elegido de la lista que publica UADE para tu carrera (5-dic:
 * "así pueden elegirlas y no hace falta cargarlas"). Es un buscador: la lista entera en
 * orden alfabético al tocar el campo, y se filtra mientras escribís (sin importar tildes;
 * también por código). Las que ya elegiste en otra optativa no se repiten.
 *
 * Si la tuya no está (una carrera sin lista, una que se sumó este año), lo que escribís
 * queda como nombre, como antes.
 */
export function OptativaPicker({ cod, db, onListo }: { cod: string; db: DB; onListo: () => void }) {
  const [texto, setTexto] = useState(() => db.optNames[cod] ?? '')
  // al tocar el campo se ve la lista entera; recién al escribir se filtra
  const [filtro, setFiltro] = useState<string | null>(null)
  const [activa, setActiva] = useState(-1)

  // la lista se baja aparte (ver data/optativas): mientras tanto, el campo anda igual
  const [todas, setTodas] = useState<Optativa[]>([])
  useEffect(() => {
    let vivo = true
    void import('../data/optativas').then((m) => {
      if (vivo) setTodas(m.optativasDe(plan.def.id))
    })
    return () => {
      vivo = false
    }
  }, [])
  const lista = useMemo(() => {
    const otras = new Set(
      Object.entries(db.optNames)
        .filter(([c]) => c !== cod)
        .map(([, n]) => normalizar(n)),
    )
    return todas.filter((o) => !otras.has(normalizar(o.nom)))
  }, [db.optNames, cod, todas])
  const abierta = filtro !== null && lista.length > 0
  const opciones = abierta ? buscarOptativas(lista, filtro) : []
  const elegida = normalizar(texto)

  const elegir = (o: Optativa) => {
    store.setOptName(cod, o.nom)
    setTexto(o.nom)
    setFiltro(null)
    setActiva(-1)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!abierta) return setFiltro('')
      const n = opciones.length
      if (!n) return
      setActiva((i) => (e.key === 'ArrowDown' ? (i + 1) % n : (i - 1 + n) % n))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (abierta && activa >= 0 && opciones[activa]) return elegir(opciones[activa])
      ;(e.target as HTMLInputElement).blur()
      onListo()
    } else if (e.key === 'Escape' && abierta) {
      // cierra la lista, no el menú
      e.stopPropagation()
      setFiltro(null)
      setActiva(-1)
    }
  }

  const pide = (o: Optativa) => {
    // la correlativa con su nombre: de tu plan, o de la misma lista; si no, el código
    const nombres = (o.pide ?? []).map(
      (c) => plan.materia(c)?.nom ?? todas.find((x) => x.cod === c)?.nom ?? c,
    )
    const partes = [nombres.length ? `Pide ${nombres.join(' y ')}` : '', o.req ? `Requisito: ${o.req}` : '']
    return partes.filter(Boolean).join(' · ')
  }

  return (
    <div className="sp-nota sp-rename sp-optpick">
      <label htmlFor="sp-opt-in">¿Cuál optativa es?</label>
      <input
        id="sp-opt-in"
        type="text"
        role="combobox"
        aria-expanded={abierta}
        aria-controls="sp-opt-lista"
        aria-autocomplete="list"
        aria-activedescendant={abierta && activa >= 0 ? `sp-opt-${activa}` : undefined}
        autoComplete="off"
        maxLength={MAX_NOMBRE_OPTATIVA}
        placeholder={lista.length ? 'Buscá tu optativa…' : 'Optativa…'}
        value={texto}
        onFocus={() => setFiltro('')}
        onBlur={() => {
          setFiltro(null)
          setActiva(-1)
        }}
        onChange={(e) => {
          setTexto(e.target.value)
          setFiltro(e.target.value)
          setActiva(-1)
          // si no está en la lista, lo que escribís queda como nombre
          store.setOptName(cod, e.target.value)
        }}
        onKeyDown={onKeyDown}
      />
      {abierta && (
        <ul className="sp-opt-lista" id="sp-opt-lista" role="listbox" aria-label="Optativas de tu carrera">
          {opciones.map((o, i) => {
            const det = pide(o)
            return (
              <li
                key={o.cod}
                id={`sp-opt-${i}`}
                role="option"
                aria-selected={i === activa}
                className={(i === activa ? 'activa' : '') + (normalizar(o.nom) === elegida ? ' elegida' : '')}
                // mousedown: que no se pierda el foco antes de elegir
                onMouseDown={(e) => {
                  e.preventDefault()
                  elegir(o)
                }}
                onMouseEnter={() => setActiva(i)}
              >
                <span className="sp-opt-nom">{o.nom}</span>
                <span className="sp-opt-cod">{o.cod}</span>
                {det && <small>{det}</small>}
              </li>
            )
          })}
          {!opciones.length && (
            <li className="sp-opt-nada" role="presentation">
              No está en la lista de tu carrera: queda con el nombre que escribiste.
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
