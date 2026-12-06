// Datos de mentira y el falso Supabase para mirar la app con sesión iniciada, sin red
// ni cuenta real. Los nombres son inventados: es una demo, no el progreso de nadie.
//
// · fixtures(): la "base" en memoria (amigos, grupos, packs). Las RPC la modifican,
//   así que aceptar una solicitud o salir de un grupo se ve como en la app real.
// · montar(page, db, opciones): siembra localStorage (avance, sesión, avisos ya vistos)
//   e intercepta https://fake.supabase.co y las fotos de Google. Devuelve un `log` con
//   lo que la app mandó (útil para verificar que un botón llamó a la RPC correcta).
// · Si la app pide algo que no está acá, se imprime "[sin mock] MÉTODO /ruta": hay
//   que agregarlo, no ignorarlo.

export const YO = '11111111-1111-1111-1111-111111111111'
const mat = (c, n, u = 'uade') => ({ u, c, n })
const hace = (min) => new Date(Date.now() - min * 60000).toISOString()

export function fixtures() {
  return {
    codigo: null,
    lista: null,
    amistades: [
      { user_id: 'bea', estado: 'recibida', nombre: 'Bea Gómez', email: 'bea@ejemplo.com', foto: 'https://lh3.googleusercontent.com/a/bea', carreras: '', disponibles: [], actualizado_at: null },
      { user_id: 'ana', estado: 'amigo', nombre: 'Ana Pérez', email: 'ana@ejemplo.com', foto: 'https://lh3.googleusercontent.com/a/ana', carreras: 'Ingeniería en Informática', actualizado_at: hace(25),
        disponibles: [mat('3.4.071', 'Programación I'), mat('3.4.072', 'Arquitectura de Computadores'), mat('3.1.051', 'Álgebra'), mat('3.4.074', 'Programación II'), mat('3.4.208', 'Sistemas Operativos')] },
      { user_id: 'dani', estado: 'amigo', nombre: 'Dani Sosa', email: null, foto: 'https://lh3.googleusercontent.com/a/dani', carreras: 'Ingeniería en Informática', actualizado_at: hace(60),
        disponibles: [mat('3.4.071', 'Programación I'), mat('3.1.024', 'Matemática Discreta')],
        // ya la cursa (028): en el plan va con aro violeta, separada de quien puede inscribirse
        cursando: [mat('3.4.208', 'Paradigma Orientado a Objetos'), mat('3.4.074', 'Programación II')] },
      { user_id: 'fer', estado: 'amigo', nombre: 'Fernanda Ruiz', email: null, carreras: 'Lic. en Gestión de Tecnología de la Información', actualizado_at: hace(600),
        disponibles: [mat('1.2.001', 'Marketing')] },
      { user_id: 'caro', estado: 'enviada', nombre: 'Caro', email: null, carreras: '', disponibles: [], actualizado_at: null },
    ],
    packs: [],
    amigosPacks: [
      // el pack es anual (019): sin `periodo`. Ana cargó materias y el número de clase de
      // dos (027), para ver "Misma clase".
      { user_id: 'ana', plan_id: 'uade-ing-informatica', ciclo: 2027, anio: 3, pack: '1478',
        materias: ['3.4.210', '3.4.212', '3.1.049'], clases: { '3.4.210': '4521', '3.4.212': '4530' } },
      { user_id: 'bea', plan_id: 'uade-gestion-tecnologia', ciclo: 2027, anio: 2, pack: '1390', materias: [], clases: {} },
    ],
    conocidos: [{ anio: 3, pack: '1477' }, { anio: 3, pack: '1478' }, { anio: 2, pack: '1402' }],
    // la última foto es un intento de inyección: la app la tiene que descartar
    fotos: [{ user_id: 'ana', foto: 'https://lh3.googleusercontent.com/a/ana' }, { user_id: 'dani', foto: 'https://lh3.googleusercontent.com/a/dani' }, { user_id: 'eli', foto: 'javascript:alert(1)' }],
    // invitaciones a grupos que me llegaron: { grupo_id, nombre, de_nombre, personas }
    invitaciones: [],
    invitacionesEnviadas: [],
    grupos: [{ id: 'g1', nombre: 'Física I', codigo: 'KQ7M4RTX', creado_at: '2026-11-20T10:00:00Z' }],
    miembros: [
      { grupo_id: 'g1', user_id: YO, nombre: 'Sofi', carreras: '', disponibles: [], actualizado_at: hace(1), unido_at: '2026-11-20T10:00:00Z' },
      { grupo_id: 'g1', user_id: 'ana', nombre: 'Anita', carreras: 'Ingeniería en Informática', unido_at: '2026-11-21T10:00:00Z', actualizado_at: hace(25),
        disponibles: [mat('3.4.071', 'Programación I'), mat('3.4.072', 'Arquitectura de Computadores')] },
      { grupo_id: 'g1', user_id: 'dani', nombre: 'Dani', carreras: 'Ingeniería en Informática', unido_at: '2026-11-22T10:00:00Z', actualizado_at: hace(180),
        disponibles: [mat('3.4.071', 'Programación I'), mat('3.1.024', 'Matemática Discreta')] },
      { grupo_id: 'g1', user_id: 'fer', nombre: 'Fernanda Ruiz', carreras: 'Ingeniería en Informática', unido_at: '2026-11-22T10:00:00Z', actualizado_at: hace(180),
        disponibles: [mat('3.4.071', 'Programación I')] },
    ],
  }
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {ReturnType<typeof fixtures>} db
 * @param {{ sesion?: boolean, consentimiento: string }} op
 */
export async function montar(page, db, { sesion = true, consentimiento }) {
  const log = []
  await page.addInitScript(({ YO, sesion, consentimiento }) => {
    // 1° año aprobado, algo en final y algo cursando, con notas: hay de todo para ver
    const aprobadas = ['3.4.069', '3.4.164', '2.1.002', '3.4.043', '3.1.050', '3.4.071', '3.4.072', '3.1.051', '3.1.024', '3.4.070', '3.4.073']
    const states = Object.fromEntries(aprobadas.map((c) => [c, 'aprobada']))
    Object.assign(states, { '3.3.121': 'final', '3.2.178': 'final', '3.4.074': 'cursando' })
    if (!localStorage.getItem('plan-uade-v3'))
      localStorage.setItem('plan-uade-v3', JSON.stringify({
        states, notas: { '3.4.069': 8, '3.4.071': 9, '3.1.051': 7, '3.4.164': 10, '3.4.043': 8 }, optNames: {}, custom: [],
        profile: { name: 'Sofi', photo: '' },
      }))
    // solo si no hay: cambiar de carrera recarga la página, y pisarlo la volvería a Informática
    if (!localStorage.getItem('cmf-plan-activo')) localStorage.setItem('cmf-plan-activo', 'uade-ing-informatica')
    localStorage.setItem('cmf-tour-visto', '1')
    localStorage.setItem('cmf-instalar', 'nunca')
    localStorage.setItem('cmf-aviso-ios', '1')
    localStorage.setItem('cmf-consent', JSON.stringify({ version: consentimiento, fecha: '2026-12-03T00:00:00Z' }))
    if (sesion) {
      const exp = Math.floor(Date.now() / 1000) + 3600
      localStorage.setItem('sb-fake-auth-token', JSON.stringify({
        access_token: 'x.' + btoa(JSON.stringify({ sub: YO, exp })) + '.y', refresh_token: 'r', token_type: 'bearer',
        expires_in: 3600, expires_at: exp,
        user: { id: YO, aud: 'authenticated', role: 'authenticated', email: 'sofi@ejemplo.com', app_metadata: {}, user_metadata: {}, created_at: '2026-07-01T00:00:00Z' },
      }))
    }
  }, { YO, sesion, consentimiento })

  await page.route('https://lh3.googleusercontent.com/**', (route) => {
    const n = route.request().url().split('/').pop()
    const col = { ana: '#c2410c', bea: '#0f766e', dani: '#7c3aed' }[n] || '#555'
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${col}"/><circle cx="20" cy="15" r="7" fill="#fde7d4"/><ellipse cx="20" cy="36" rx="13" ry="10" fill="#fde7d4"/></svg>` })
  })
  await page.route('https://fake.supabase.co/**', async (route) => {
    const req = route.request()
    const u = new URL(req.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const p = u.pathname
    const body = () => JSON.parse(req.postData() || '{}')
    if (p.startsWith('/auth/')) return json({})
    if (p === '/rest/v1/progreso') return req.method() === 'GET' ? json([]) : route.fulfill({ status: 204 })
    if (p === '/rest/v1/plan_publicado' || p === '/rest/v1/universidad') return json([], 404)
    if (p === '/rest/v1/grupo') return json(db.grupos)
    if (p === '/rest/v1/grupo_miembro') return req.method() === 'GET' ? json(db.miembros) : route.fulfill({ status: 204 })
    if (p === '/rest/v1/rpc/mis_amigos') return json(db.amistades)
    if (p === '/rest/v1/amigo_codigo') return json(db.codigo ? [{ codigo: db.codigo }] : [])
    if (p === '/rest/v1/amigo_lista') {
      if (req.method() === 'GET') return json(db.lista ? [db.lista] : [])
      if (req.method() === 'PATCH') { const b = body(); log.push(['PATCH amigo_lista', b]); db.lista = { ...(db.lista || {}), ...b }; return route.fulfill({ status: 204 }) }
    }
    if (p === '/rest/v1/rpc/mi_codigo_amigo') { log.push(['mi_codigo', body()]); db.codigo = 'MK4PZ7QW'; db.lista = db.lista || { carreras: '', disponibles: [] }; return json(db.codigo) }
    if (p === '/rest/v1/rpc/renovar_codigo_amigo') { db.codigo = 'TN3XH8RV'; return json(db.codigo) }
    if (p === '/rest/v1/rpc/pedir_amistad') {
      const b = body(); log.push(['pedir', b])
      if (b.p_codigo !== 'HJ2KD9SB') return json({ message: 'No encontré a nadie con ese código. Revisá que esté bien escrito.' }, 400)
      db.amistades.push({ user_id: 'gabi', estado: 'enviada', nombre: 'Gabi', email: null, carreras: '', disponibles: [], actualizado_at: null })
      return json('enviada')
    }
    if (p === '/rest/v1/rpc/responder_amistad') {
      const b = body(); log.push(['responder', b])
      const a = db.amistades.find((x) => x.user_id === b.p_de)
      if (b.p_acepta) Object.assign(a, { estado: 'amigo', carreras: 'Lic. en Gestión de Tecnología de la Información', actualizado_at: hace(3), disponibles: [mat('3.4.072', 'Arquitectura de Computadores'), mat('1.2.001', 'Marketing')] })
      else db.amistades = db.amistades.filter((x) => x !== a)
      return json(null)
    }
    if (p === '/rest/v1/rpc/quitar_amistad') { const b = body(); log.push(['quitar', b]); db.amistades = db.amistades.filter((x) => x.user_id !== b.p_otro); return json(null) }
    if (p === '/rest/v1/rpc/fotos_de_mis_grupos') return json(db.fotos)
    if (p === '/rest/v1/rpc/mis_invitaciones_grupo') return json(db.invitaciones)
    if (p === '/rest/v1/grupo_invitacion') return json(db.invitacionesEnviadas)
    if (p === '/rest/v1/rpc/packs_de_mis_amigos') return json(db.amigosPacks)
    if (p === '/rest/v1/rpc/packs_conocidos') { log.push(['conocidos', body()]); return json(db.conocidos) }
    if (p === '/rest/v1/pack_eleccion') {
      if (req.method() === 'GET') {
        const r = db.packs.filter((x) => u.searchParams.get('ciclo') === 'eq.' + x.ciclo)
        return (req.headers()['accept'] || '').includes('vnd.pgrst.object') ? (r.length ? json(r[0]) : json({ message: 'no rows' }, 406)) : json(r)
      }
      if (req.method() === 'POST') { const b = body(); log.push(['upsert', b]); db.packs = [b]; if (!db.conocidos.some((c) => c.pack === b.pack)) db.conocidos.push({ anio: b.anio, pack: b.pack }); return route.fulfill({ status: 201 }) }
      if (req.method() === 'DELETE') { log.push(['delete', u.search]); db.packs = []; return route.fulfill({ status: 204 }) }
    }
    // se reporta una vez al final (capturas.mjs), no en cada pedido
    log.push(['sin mock', req.method(), p])
    return json({}, 404)
  })
  return log
}
