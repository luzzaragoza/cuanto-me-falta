import { describe, it, expect } from 'vitest'
import { Analytics } from './analytics'

// Retención de una app "para entrar a mirar": el valor es VOLVER, no editar.
// `decidirSesion` es pura (fecha + flags → qué eventos disparar y qué persistir).
describe('decidirSesion — medir la vuelta-a-mirar', () => {
  it('1ª vez de todas: cuenta el día, fija primer-día, no es regreso', () => {
    const d = Analytics.decidirSesion('2026-07-21', {
      primerDia: null,
      ultimoDia: null,
      yaRegreso: false,
      activada: false,
    })
    expect(d.diaActivo).toBe(true)
    expect(d.nuevoPrimerDia).toBe('2026-07-21')
    expect(d.nuevoUltimoDia).toBe('2026-07-21')
    expect(d.regreso).toBe(false)
  })

  it('2ª apertura el MISMO día: no cuenta de nuevo ni toca nada', () => {
    const d = Analytics.decidirSesion('2026-07-21', {
      primerDia: '2026-07-21',
      ultimoDia: '2026-07-21',
      yaRegreso: false,
      activada: true,
    })
    expect(d.diaActivo).toBe(false)
    expect(d.regreso).toBe(false)
    expect(d.nuevoUltimoDia).toBe(null)
    expect(d.nuevoPrimerDia).toBe(null)
  })

  it('vuelve OTRO día habiendo armado su plan: dispara regreso', () => {
    const d = Analytics.decidirSesion('2026-07-22', {
      primerDia: '2026-07-21',
      ultimoDia: '2026-07-21',
      yaRegreso: false,
      activada: true,
    })
    expect(d.diaActivo).toBe(true)
    expect(d.regreso).toBe(true)
    expect(d.marcarRegreso).toBe(true)
  })

  it('vuelve otro día pero NUNCA marcó nada: cuenta el día, no es regreso', () => {
    const d = Analytics.decidirSesion('2026-07-22', {
      primerDia: '2026-07-21',
      ultimoDia: '2026-07-21',
      yaRegreso: false,
      activada: false,
    })
    expect(d.diaActivo).toBe(true)
    expect(d.regreso).toBe(false)
  })

  it('el día es el de ACÁ: a las 22 h de Argentina todavía es hoy, no mañana', () => {
    // Antes salía de `toISOString()` (UTC) y el día cambiaba a las 21 h: quien entraba
    // a las 20:50 y volvía a las 21:10 contaba como `regreso`. La zona se fija acá para
    // que el test diga lo mismo en esta PC y en CI (que corre en UTC).
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process!.env
    const antes = env.TZ
    env.TZ = 'America/Argentina/Buenos_Aires'
    try {
      const noche = new Date('2026-12-08T01:30:00Z') // 7-dic, 22:30 en Argentina
      expect(noche.toISOString().slice(0, 10)).toBe('2026-12-08') // lo que medía antes
      expect(Analytics.fechaLocal(noche)).toBe('2026-12-07')
    } finally {
      if (antes === undefined) delete env.TZ
      else env.TZ = antes
    }
  })

  it('ya había regresado antes: cuenta el día pero NO repite regreso', () => {
    const d = Analytics.decidirSesion('2026-07-25', {
      primerDia: '2026-07-21',
      ultimoDia: '2026-07-23',
      yaRegreso: true,
      activada: true,
    })
    expect(d.diaActivo).toBe(true)
    expect(d.regreso).toBe(false)
  })
})
