// Un backend de mentira para grabar Amigos y grupos sin cuentas reales.
//
// Amigos, grupos y packs viven en Supabase y necesitan una sesión de Google. Para
// el video se simula todo en el navegador de la grabación:
//   · una sesión sembrada en localStorage (el token no lo valida nadie: nunca sale)
//   · TODAS las llamadas al proyecto de Supabase se interceptan y se contestan acá,
//     con amigos inventados. Ninguna llega al servidor real.
// La "base" tiene estado: si en la grabación se acepta una solicitud o se toca
// "Anotarme al mismo", lo que se lee después ya lo incluye.
//
// Las personas son inventadas, y su foto de perfil es un animal (avatares.mjs):
// no se usa la cara de nadie. Las fotos se sirven acá mismo, desde FOTOS.

export const SUPABASE = 'https://fbrlgqwejleriephhovd.supabase.co'
/** De dónde "vienen" las fotos de perfil (no existe: la simulación las sirve). */
export const FOTOS = 'https://fotos.simuladas.test'
const foto = (quien) => `${FOTOS}/${quien}.png`
/** Para que la app arranque con la cuenta habilitada (el dev server no lee .env.production). */
export const ENV = { VITE_SUPABASE_URL: SUPABASE, VITE_SUPABASE_ANON_KEY: 'sb_publishable_simulada' }

const PLAN = 'uade-ing-informatica'
const GESTION = 'uade-lic-gestion-ti'
const CICLO = 2027 // la inscripción que viene (de agosto en adelante ya se piensa en el año siguiente)

/** Materias de 2° año, como las comparte la app: universidad, código y nombre. */
const M = {
  prog2: { u: 'uade', c: '3.4.074', n: 'Programación II' },
  si2: { u: 'uade', c: '3.4.207', n: 'Sistemas de Información II' },
  so: { u: 'uade', c: '3.4.075', n: 'Sistemas Operativos' },
  fis1: { u: 'uade', c: '3.1.052', n: 'Física I' },
  calc1: { u: 'uade', c: '3.1.053', n: 'Cálculo I' },
  poo: { u: 'uade', c: '3.4.208', n: 'Paradigma Orientado a Objetos' },
  tele: { u: 'uade', c: '3.4.078', n: 'Fundamentos de Telecomunicaciones' },
  datos1: { u: 'uade', c: '3.4.209', n: 'Ingeniería de Datos I' },
}

/** La persona que graba (y a quien se le ve la app). */
export const YO = { id: 'u-juli', nombre: 'Juli', email: 'juli@ejemplo.com' }

/** Los amigos. `estado` es como lo devuelve `mis_amigos`. */
function amigosIniciales() {
  return [
    {
      user_id: 'u-sofi', estado: 'amigo', nombre: 'Sofi', email: 'sofi@ejemplo.com', foto: foto('sofi'),
      carreras: 'Ingeniería en Informática',
      // Sofi ya cursa Programación II y Cálculo I: en el plan aparece con el aro violeta ("La cursa")
      disponibles: [M.si2, M.fis1, M.poo, M.datos1],
      cursando: [M.prog2, M.calc1],
      actualizado_at: haceMinutos(12),
    },
    {
      user_id: 'u-mati', estado: 'amigo', nombre: 'Mati', email: 'mati@ejemplo.com', foto: foto('mati'),
      carreras: 'Ingeniería en Informática',
      disponibles: [M.prog2, M.calc1, M.poo, M.tele],
      actualizado_at: haceMinutos(40),
    },
    {
      user_id: 'u-cami', estado: 'amigo', nombre: 'Cami', email: 'cami@ejemplo.com', foto: foto('cami'),
      carreras: 'Lic. en Gestión de Tecnología de la Información',
      disponibles: [M.si2, M.so, M.poo, M.datos1],
      actualizado_at: haceMinutos(95),
    },
  ]
}
/** Quien te manda una solicitud: está desde el principio, esperando que la aceptes. */
const NICO = {
  user_id: 'u-nico', estado: 'recibida', nombre: 'Nico', email: 'nico@ejemplo.com', foto: foto('nico'),
  carreras: 'Ingeniería en Informática',
  disponibles: [M.prog2, M.si2, M.fis1, M.poo],
  actualizado_at: haceMinutos(1),
}

/** Los packs de los amigos para el ciclo que viene. */
function packsIniciales() {
  // Sofi y Mati van al 1478; Sofi cargó su clase de Programación II (4521): cuando
  // Juli cargue la misma, su tarjeta dice "Misma clase en Programación II".
  return [
    { user_id: 'u-sofi', plan_id: PLAN, ciclo: CICLO, anio: 2, pack: '1478', materias: [M.prog2.c, M.si2.c, M.fis1.c, M.calc1.c, M.poo.c], clases: { [M.prog2.c]: '4521', [M.calc1.c]: '4533' } },
    { user_id: 'u-mati', plan_id: PLAN, ciclo: CICLO, anio: 2, pack: '1478', materias: [M.prog2.c, M.calc1.c, M.poo.c], clases: { [M.prog2.c]: '4522' } },
    { user_id: 'u-cami', plan_id: GESTION, ciclo: CICLO, anio: 2, pack: '2210', materias: [M.si2.c, M.so.c, M.poo.c], clases: {} },
  ]
}
/** Los números que cargó gente de tu carrera (sin nombres): llenan la lista del campo Pack. */
const CONOCIDOS = [
  { anio: 1, pack: '1401' }, { anio: 1, pack: '1412' },
  { anio: 2, pack: '1478' }, { anio: 2, pack: '1502' }, { anio: 2, pack: '1530' },
  { anio: 3, pack: '1611' },
]

function haceMinutos(n) {
  return new Date(Date.now() - n * 60000).toISOString()
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

/** La sesión de Google, como la guarda supabase-js. El token es de juguete. */
function sesion() {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24 * 365
  const user = {
    id: YO.id, aud: 'authenticated', role: 'authenticated', email: YO.email,
    app_metadata: { provider: 'google' }, user_metadata: { full_name: YO.nombre },
    created_at: '2026-03-01T00:00:00Z',
  }
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: YO.id, exp, role: 'authenticated', aud: 'authenticated', email: YO.email })}.simulada`
  return { access_token: token, token_type: 'bearer', expires_in: 3600 * 24 * 365, expires_at: exp, refresh_token: 'simulada', user }
}

/**
 * Prepara la página: siembra la sesión y contesta Supabase con la base de mentira.
 * Devuelve la base, para poder cambiarla durante la grabación (`base.aceptanInvitaciones()`).
 */
export async function simularBackend(page, { log = false, fotos = {} } = {}) {
  await page.route(`${FOTOS}/**`, (r) => {
    const quien = new URL(r.request().url()).pathname.replace(/^\//, '').replace(/\.png$/, '')
    return fotos[quien] ? r.fulfill({ path: fotos[quien], contentType: 'image/png' }) : r.fulfill({ status: 404 })
  })
  const base = {
    amigos: [...amigosIniciales(), { ...NICO }], // Nico te mandó una solicitud
    packs: packsIniciales(),
    miPack: null, // lo que guarda Juli en pack_eleccion
    codigo: 'JULI4821',
    grupos: [], //       { id, nombre }
    miembros: [], //     { grupo_id, user_id, nombre, carreras, disponibles, actualizado_at }
    invitaciones: [], // { grupo_id, de, para }
    /** Los invitados a los grupos aceptan (en la app real, cada uno desde su pestaña Grupos). */
    aceptanInvitaciones() {
      for (const inv of this.invitaciones) {
        const a = this.amigos.find((x) => x.user_id === inv.para)
        if (!a) continue
        this.miembros.push({ grupo_id: inv.grupo_id, user_id: a.user_id, nombre: a.nombre, carreras: a.carreras, disponibles: a.disponibles, actualizado_at: haceMinutos(2) })
      }
      this.invitaciones = []
    },
  }
  const s = sesion()
  await page.addInitScript(([clave, valor]) => localStorage.setItem(clave, valor), [
    'sb-fbrlgqwejleriephhovd-auth-token',
    JSON.stringify(s),
  ])

  await page.route(`${SUPABASE}/**`, async (ruta) => {
    const req = ruta.request()
    const url = new URL(req.url())
    const p = url.pathname
    const metodo = req.method()
    const cuerpo = (() => {
      try {
        return req.postDataJSON()
      } catch {
        return null
      }
    })()
    const json = (j, status = 200) => ruta.fulfill({ status, json: j })
    if (log) console.log('  supabase:', metodo, p, cuerpo ? JSON.stringify(cuerpo).slice(0, 120) : '')

    if (p === '/auth/v1/user') return json(s.user)
    if (p.startsWith('/auth/')) return json({})

    // ── amigos ──
    if (p === '/rest/v1/rpc/mis_amigos') return json(base.amigos)
    if (p === '/rest/v1/amigo_codigo') return json([{ codigo: base.codigo }])
    if (p === '/rest/v1/rpc/mi_codigo_amigo') return json(base.codigo)
    if (p === '/rest/v1/rpc/responder_amistad') {
      const a = base.amigos.find((x) => x.user_id === cuerpo?.p_de)
      if (a) {
        if (cuerpo.p_acepta) a.estado = 'amigo'
        else base.amigos = base.amigos.filter((x) => x !== a)
      }
      return json(null)
    }
    // ── packs ──
    if (p === '/rest/v1/rpc/packs_de_mis_amigos') {
      const amigos = new Set(base.amigos.filter((a) => a.estado === 'amigo').map((a) => a.user_id))
      return json(base.packs.filter((x) => amigos.has(x.user_id)))
    }
    if (p === '/rest/v1/rpc/packs_conocidos') return json(CONOCIDOS)
    if (p === '/rest/v1/pack_eleccion') {
      if (metodo === 'GET') return json(base.miPack ? [base.miPack] : [])
      if (metodo === 'POST' || metodo === 'PATCH') {
        const fila = Array.isArray(cuerpo) ? cuerpo[0] : cuerpo
        base.miPack = { ...(base.miPack ?? {}), ...fila, user_id: YO.id }
        return json(base.miPack ? [base.miPack] : [], 201)
      }
      if (metodo === 'DELETE') {
        base.miPack = null
        return json([])
      }
    }
    // ── grupos ──
    if (p === '/rest/v1/rpc/crear_grupo') {
      const id = `g-${base.grupos.length + 1}`
      base.grupos.push({ id, nombre: cuerpo?.p_nombre ?? 'Grupo' })
      base.miembros.push({ grupo_id: id, user_id: YO.id, nombre: cuerpo?.p_mi_nombre || YO.nombre, carreras: '', disponibles: [], actualizado_at: new Date().toISOString() })
      return json([{ id }])
    }
    if (p === '/rest/v1/rpc/invitar_a_grupo') {
      base.invitaciones.push({ grupo_id: cuerpo?.p_grupo, de: YO.id, para: cuerpo?.p_amigo })
      return json(null)
    }
    if (p === '/rest/v1/grupo') return json(base.grupos)
    if (p === '/rest/v1/grupo_miembro') {
      if (metodo === 'PATCH') {
        // la app sube tu lista de disponibles: se guarda en tus filas
        for (const m of base.miembros) if (m.user_id === YO.id) Object.assign(m, cuerpo)
        return ruta.fulfill({ status: 204, body: '' })
      }
      return json(base.miembros)
    }
    if (p === '/rest/v1/grupo_invitacion') return json(base.invitaciones.map((x) => ({ grupo_id: x.grupo_id, para: x.para })))
    if (p === '/rest/v1/rpc/fotos_de_mis_grupos') {
      const fotos = base.amigos.filter((a) => a.foto).map((a) => ({ user_id: a.user_id, foto: a.foto }))
      return json([...fotos, { user_id: YO.id, foto: foto('juli') }])
    }
    if (p === '/rest/v1/rpc/mis_invitaciones_grupo') return json([])
    // ── el resto: progreso, planes publicados… vacío y sin errores ──
    if (metodo === 'POST' || metodo === 'PATCH') return json([], 201)
    return json([])
  })
  return base
}
