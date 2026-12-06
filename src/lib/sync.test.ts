import { describe, it, expect, beforeEach } from 'vitest'
import { DB, type DBJSON } from '../types'
import { PLAN_POR_DEFECTO } from '../data/planes'
import { PlanActivo } from '../state/planActivo'
import { Base, Consentimiento, MarcaSinSubir, RemoteData } from './sync'

// mismo localStorage en memoria que usa Store.test
function fakeLocalStorage(): Storage {
  const store = new Map<string, string>()
  return {
    getItem: (k) => (store.has(k) ? store.get(k)! : null),
    setItem: (k, v) => void store.set(k, String(v)),
    removeItem: (k) => void store.delete(k),
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() {
      return store.size
    },
  } as Storage
}

beforeEach(() => {
  globalThis.localStorage = fakeLocalStorage()
})

const db = (over: Partial<DBJSON> = {}): DB =>
  DB.desde({ states: {}, notas: {}, optNames: {}, custom: [], ...over })

const remote = (planes: Record<string, DB>, planActivo = PLAN_POR_DEFECTO): RemoteData =>
  new RemoteData(planActivo, planes)

describe('sync · conteos', () => {
  it('contarMarcadas suma estados no-pendientes y notas', () => {
    const d = db({
      states: { A: 'aprobada', B: 'cursando', C: 'pendiente' },
      notas: { A: 8 },
    })
    expect(d.marcadas).toBe(3) // A, B + la nota de A
  })

  it('hayProgreso ignora el perfil solo', () => {
    expect(remote({ x: db({ profile: { name: 'Luz', photo: '' } }) }).hayProgreso).toBe(false)
    expect(remote({ x: db({ states: { A: 'cursando' } }) }).hayProgreso).toBe(true)
  })

  it('totalMarcadas suma sobre todos los planes', () => {
    const r = remote({
      a: db({ states: { X: 'aprobada' } }),
      b: db({ states: { Y: 'cursando', Z: 'final' } }),
    })
    expect(r.totalMarcadas).toBe(3)
  })
})

describe('sync · decidirMerge', () => {
  const conProgreso = remote({ p: db({ states: { A: 'aprobada' } }) })
  const vacio = remote({ p: db() })

  it('cuenta vacía + local con progreso → push', () => {
    expect(RemoteData.decidir(null, conProgreso)).toBe('push')
    expect(RemoteData.decidir(vacio, conProgreso)).toBe('push')
  })

  it('cuenta con progreso + local vacío → pull', () => {
    expect(RemoteData.decidir(conProgreso, vacio)).toBe('pull')
  })

  it('mismo progreso en ambos → nada', () => {
    const igual = remote({ p: db({ states: { A: 'aprobada' } }) })
    expect(RemoteData.decidir(conProgreso, igual)).toBe('nada')
  })

  it('progreso distinto en ambos → conflicto (nunca pisar sin preguntar)', () => {
    const otro = remote({ p: db({ states: { A: 'cursando' } }) })
    expect(RemoteData.decidir(conProgreso, otro)).toBe('conflicto')
  })

  it('el perfil no cuenta como diferencia (la foto puede ser por-dispositivo)', () => {
    const conPerfil = remote({
      p: db({ states: { A: 'aprobada' }, profile: { name: 'Luz', photo: 'x' } }),
    })
    expect(RemoteData.decidir(conProgreso, conPerfil)).toBe('nada')
  })

  it('las materias custom cuentan como progreso y como diferencia', () => {
    const conCustom = remote({ p: db({ custom: [{ cod: 'CUST1', nom: 'Extra', y: 1, c: 1 }] }) })
    expect(conCustom.hayProgreso).toBe(true)
    // solo-custom local vs cuenta vacía → sube; distinto custom en ambos lados → pregunta
    expect(RemoteData.decidir(vacio, conCustom)).toBe('push')
    expect(RemoteData.decidir(conProgreso, conCustom)).toBe('conflicto')
  })
})

describe('sync · cambios sin subir (dirty)', () => {
  const conProgreso = remote({ p: db({ states: { A: 'aprobada' } }) })
  const vacio = remote({ p: db() })

  it('la marca va y viene por localStorage', () => {
    expect(MarcaSinSubir.de()).toBeNull()
    MarcaSinSubir.poner('user-1')
    expect(MarcaSinSubir.de()).toBe('user-1')
    MarcaSinSubir.limpiar()
    expect(MarcaSinSubir.de()).toBeNull()
  })

  it('con cambios sin subir, un borrado local NO se resucita con pull: gana lo local', () => {
    // el caso "Reiniciar todo + F5 antes del push": local vacío pero más nuevo
    expect(RemoteData.decidir(conProgreso, vacio, true)).toBe('push')
    expect(RemoteData.decidir(conProgreso, vacio, false)).toBe('pull')
  })

  it('con cambios sin subir e igual progreso, flushea lo pendiente (push)', () => {
    // ej.: cambió solo el perfil y refrescó antes del debounce
    const igual = remote({ p: db({ states: { A: 'aprobada' } }) })
    expect(RemoteData.decidir(conProgreso, igual, true)).toBe('push')
    expect(RemoteData.decidir(conProgreso, igual, false)).toBe('nada')
  })

  it('el conflicto sigue preguntando aunque haya cambios sin subir', () => {
    const otro = remote({ p: db({ states: { A: 'cursando' } }) })
    expect(RemoteData.decidir(conProgreso, otro, true)).toBe('conflicto')
  })
})

describe('sync · base de última sincronización (no preguntar en cada dispositivo)', () => {
  const comun = remote({ p: db({ states: { A: 'aprobada' } }) })
  const avanceNube = remote({ p: db({ states: { A: 'aprobada', B: 'cursando' } }) })
  const avanceLocal = remote({ p: db({ states: { A: 'aprobada' }, notas: { A: 9 } }) })

  it('la base va y viene por localStorage, y es por cuenta', () => {
    expect(Base.leer('user-1')).toBeNull()
    Base.guardar('user-1', comun)
    expect(Base.leer('user-1')?.huella).toBe(comun.huella)
    expect(Base.leer('user-2')).toBeNull() // la base de otra cuenta no vale
  })

  it('guardarBase guarda la data completa y leerBase la devuelve (habilita merge3)', () => {
    Base.guardar('user-1', comun)
    expect(Base.leer('user-1')?.data?.planes.p.states.A).toBe('aprobada')
  })

  it('solo la nube avanzó desde la última sincronización → pull, sin preguntar', () => {
    expect(RemoteData.decidir(avanceNube, comun, false, comun.huella)).toBe('pull')
  })

  it('solo lo local avanzó (p.ej. offline) → push, sin preguntar', () => {
    expect(RemoteData.decidir(comun, avanceLocal, false, comun.huella)).toBe('push')
  })

  it('avanzaron los dos a la vez → sigue preguntando (algo se puede perder)', () => {
    expect(RemoteData.decidir(avanceNube, avanceLocal, false, comun.huella)).toBe('conflicto')
  })

  it('sin base (1ª vez de la cuenta en este dispositivo) → pregunta, como siempre', () => {
    expect(RemoteData.decidir(avanceNube, avanceLocal, false, null)).toBe('conflicto')
  })

  it('la huella es canónica: el orden de inserción no inventa diferencias', () => {
    const unOrden = remote({ p: db({ states: { A: 'aprobada', B: 'cursando' } }) })
    const otroOrden = remote({ p: db({ states: { B: 'cursando', A: 'aprobada' } }) })
    expect(unOrden.huella).toBe(otroOrden.huella)
    expect(RemoteData.decidir(unOrden, otroOrden)).toBe('nada')
  })

  it('un pendiente explícito o un plan presente-pero-vacío no cuentan en la huella', () => {
    const conRuido = remote({ p: db({ states: { A: 'aprobada', Z: 'pendiente' } }), q: db() })
    expect(conRuido.huella).toBe(comun.huella)
  })
})

describe('sync · merge3 (avanzaron los dos: fusionar sin perder nada)', () => {
  const base = remote({ p: db({ states: { A: 'aprobada' }, notas: { A: 8 } }) })

  it('cambios en materias distintas se fusionan: cada lado aporta lo suyo', () => {
    const local = remote({ p: db({ states: { A: 'aprobada', B: 'cursando' }, notas: { A: 8 } }) })
    const nube = remote({ p: db({ states: { A: 'aprobada', C: 'final' }, notas: { A: 8, C: 7 } }) })
    const f = base.fusionar(local, nube)!
    expect(f.planes.p.states).toEqual({ A: 'aprobada', B: 'cursando', C: 'final' })
    expect(f.planes.p.notas).toEqual({ A: 8, C: 7 })
  })

  it('la misma materia tocada distinto en los dos lados → null (conflicto real)', () => {
    const local = remote({ p: db({ states: { A: 'cursando' } }) })
    const nube = remote({ p: db({ states: { A: 'final' } }) })
    expect(base.fusionar(local, nube)).toBeNull()
  })

  it('la misma materia tocada IGUAL en los dos lados no es conflicto', () => {
    const cambio = { states: { A: 'aprobada' as const, B: 'cursando' as const }, notas: { A: 8 } }
    expect(base.fusionar(remote({ p: db(cambio) }), remote({ p: db(cambio) }))!.planes.p.states.B).toBe('cursando')
  })

  it('borrar en un lado y no tocar en el otro queda borrado (nada resucita)', () => {
    const local = remote({ p: db({ notas: { A: 8 } }) }) // desmarcó A acá
    const nube = remote({ p: db({ states: { A: 'aprobada' }, notas: { A: 8, B: 9 } }) }) // y allá sumó una nota
    const f = base.fusionar(local, nube)!
    expect(f.planes.p.states.A).toBeUndefined()
    expect(f.planes.p.notas).toEqual({ A: 8, B: 9 })
  })

  it('una materia custom agregada en cada lado: quedan las dos', () => {
    const aBase = { states: { A: 'aprobada' as const }, notas: { A: 8 } }
    const local = remote({ p: db({ ...aBase, custom: [{ cod: 'X1', nom: 'Extra local', y: 1, c: 1 }] }) })
    const nube = remote({ p: db({ ...aBase, custom: [{ cod: 'X2', nom: 'Extra nube', y: 2, c: 1 }] }) })
    const f = base.fusionar(local, nube)!
    expect(f.planes.p.custom.map((m) => m.cod).sort()).toEqual(['X1', 'X2'])
  })

  it('un plan que solo existe de un lado viaja entero a la fusión', () => {
    const local = remote({ p: base.planes.p, q: db({ states: { Q1: 'cursando' } }) })
    const nube = remote({ p: db({ states: { A: 'aprobada' }, notas: { A: 8, Z: 10 } }) })
    const f = base.fusionar(local, nube)!
    expect(f.planes.q.states.Q1).toBe('cursando')
    expect(f.planes.p.notas.Z).toBe(10)
  })
})

describe('sync · snapshot y escritura local', () => {
  it('snapshotLocal levanta el progreso de todos los planes guardados', () => {
    localStorage.setItem(PlanActivo.claveDe(PLAN_POR_DEFECTO), JSON.stringify(db({ states: { A: 'aprobada' } })))
    localStorage.setItem('plan-uade-lic-gestion-ti-v3', JSON.stringify(db({ notas: { B: 9 } })))

    const snap = RemoteData.local()
    expect(snap.planes[PLAN_POR_DEFECTO].states.A).toBe('aprobada')
    expect(snap.planes['uade-lic-gestion-ti'].notas.B).toBe(9)
    expect(snap.planActivo).toBe(PLAN_POR_DEFECTO)
  })

  it('escribirLocal persiste todos los planes y el plan activo', () => {
    const r = remote(
      { 'uade-lic-gestion-ti': db({ states: { X: 'final' } }) },
      'uade-lic-gestion-ti',
    )
    r.escribirLocal()
    const guardado = JSON.parse(localStorage.getItem('plan-uade-lic-gestion-ti-v3')!)
    expect(guardado.states.X).toBe('final')
    expect(localStorage.getItem('cmf-plan-activo')).toBe('uade-lic-gestion-ti')
  })

  it('escribirLocal conserva el perfil local si el remoto no trae uno', () => {
    localStorage.setItem(
      PlanActivo.claveDe(PLAN_POR_DEFECTO),
      JSON.stringify(db({ profile: { name: 'Luz', photo: 'foto' } }).aJSON()),
    )
    remote({ [PLAN_POR_DEFECTO]: db({ states: { A: 'aprobada' } }) }).escribirLocal()
    const guardado = JSON.parse(localStorage.getItem(PlanActivo.claveDe(PLAN_POR_DEFECTO))!)
    expect(guardado.states.A).toBe('aprobada')
    expect(guardado.profile.name).toBe('Luz') // no se perdió
  })

  it('el consentimiento se guarda, entra al snapshot y viaja con escribirLocal', () => {
    expect(Consentimiento.leer()).toBeNull()
    expect(RemoteData.local().consentimiento).toBeUndefined()

    const c = Consentimiento.aceptar()
    expect(c.version).toBe(Consentimiento.VERSION)
    expect(Consentimiento.leer()?.version).toBe(Consentimiento.VERSION)
    expect(RemoteData.local().consentimiento?.version).toBe(Consentimiento.VERSION)

    // otro dispositivo: baja la data remota y adopta el consentimiento que viene en ella
    const snap = RemoteData.local()
    globalThis.localStorage = fakeLocalStorage() // "dispositivo nuevo"
    expect(Consentimiento.leer()).toBeNull()
    snap.escribirLocal()
    expect(Consentimiento.leer()?.version).toBe(Consentimiento.VERSION)
  })

  it('ida y vuelta: snapshot → escribir → mismo snapshot', () => {
    localStorage.setItem(
      PlanActivo.claveDe(PLAN_POR_DEFECTO),
      JSON.stringify(db({ states: { A: 'aprobada', B: 'cursando' }, notas: { A: 10 } })),
    )
    const snap = RemoteData.local()
    localStorage.clear()
    snap.escribirLocal()
    expect(RemoteData.decidir(snap, RemoteData.local())).toBe('nada')
  })
})

describe('sync · versión nueva de la Privacidad (franja, sin cortar el sync)', () => {
  const vieja = new Consentimiento('2026-07', '2026-07-12T10:00:00.000Z')
  const nueva = new Consentimiento(Consentimiento.VERSION, '2026-12-03T10:00:00.000Z')

  it('la franja va solo a quien aceptó una versión anterior y todavía no la vio', () => {
    expect(Consentimiento.pideActualizar(vieja, null)).toBe(true)
    expect(Consentimiento.pideActualizar(nueva, null)).toBe(false) // ya está al día
    expect(Consentimiento.pideActualizar(null, null)).toBe(false) // a quien entra por 1ª vez se la pide el modal
    expect(Consentimiento.pideActualizar(vieja, Consentimiento.VERSION)).toBe(false) // ya la vio (aceptó o no)
  })

  it('aceptoDesde: esa versión o una posterior (las viejas son "2026-07")', () => {
    expect(Consentimiento.aceptoDesde(Consentimiento.DESDE_CURSANDO, nueva)).toBe(true)
    expect(Consentimiento.aceptoDesde(Consentimiento.DESDE_CURSANDO, vieja)).toBe(false)
    expect(Consentimiento.aceptoDesde('2026-12-06', new Consentimiento('2026-12-03', 'x'))).toBe(false)
    expect(Consentimiento.aceptoDesde('2026-12-03', new Consentimiento('2026-12-06', 'x'))).toBe(true)
    expect(Consentimiento.aceptoDesde('2026-12-06', null)).toBe(false)
  })

  it('marcarAvisada recuerda la versión en este dispositivo', () => {
    expect(Consentimiento.avisada()).toBeNull()
    Consentimiento.marcarAvisada()
    expect(Consentimiento.avisada()).toBe(Consentimiento.VERSION)
  })

  it('de dos registros vale el que se aceptó último', () => {
    expect(Consentimiento.masNuevo(vieja, nueva)).toBe(nueva)
    expect(Consentimiento.masNuevo(nueva, vieja)).toBe(nueva)
    expect(Consentimiento.masNuevo(undefined, vieja)).toBe(vieja)
    expect(Consentimiento.masNuevo(undefined, undefined)).toBeUndefined()
  })

  it('al fusionar, la nube con la versión vieja no pisa la nueva aceptada acá', () => {
    const base = remote({ p: db({ states: { A: 'aprobada' } }) })
    const local = new RemoteData(PLAN_POR_DEFECTO, { p: db({ states: { A: 'aprobada', B: 'cursando' } }) }, nueva)
    const nube = new RemoteData(PLAN_POR_DEFECTO, { p: db({ states: { A: 'aprobada', C: 'final' } }) }, vieja)
    expect(base.fusionar(local, nube)!.consentimiento).toBe(nueva)
  })

  it('bajar datos con la versión vieja no pisa la nueva guardada en este dispositivo', () => {
    nueva.guardar()
    new RemoteData(PLAN_POR_DEFECTO, {}, vieja).escribirLocal()
    expect(Consentimiento.leer()?.version).toBe(Consentimiento.VERSION)
  })
})
