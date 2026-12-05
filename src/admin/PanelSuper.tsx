// Permisos y cupos: lo único que hace el superadmin y nadie más. Todas las instituciones
// en una sola pantalla, cada una con quién la administra y cuántos planes puede tener.
//
// Habilitar a alguien en una institución es darle todo ahí adentro —crear, editar,
// publicar, eliminar— hasta el cupo (decisión de Luz, 12-ago; ver `supabase/010`). Lo
// que se reparte es el CUPO, porque es la cláusula del contrato con la facultad.
//
// Se habilita por MAIL: el mail vive en `auth.users`, que PostgREST no expone, así que
// las tres operaciones pasan por funciones `security definer` (migración 008). El
// navegador no puede listar ni buscar el padrón de cuentas.

import { useEffect, useRef, useState } from 'react'
import { repo, type AdminHabilitado, type UniversidadAdmin } from '../state/admin'
import { PlanNuevo, UniversidadNueva, type PlanAdmin } from '../lib/admin'
import { useConfirmar } from '../components/Confirmar'

const CUPO_INICIAL = 3

export function PanelSuper({
  universidades,
  planes,
  onCrearPlan,
  onCambio,
  onCerrar,
}: {
  universidades: UniversidadAdmin[]
  planes: PlanAdmin[]
  onCrearPlan: (uni: string) => void
  /** Cambió una universidad (cupo o alta): que la administración la vuelva a leer. */
  onCambio: () => void
  onCerrar: () => void
}) {
  /** Cuántos admins tiene cada una, para el resumen de arriba. */
  const [admins, setAdmins] = useState<Record<string, number>>({})
  const usados = (uni: string) => planes.filter((p) => p.universidad_id === uni).length
  const totalAdmins = Object.values(admins).reduce((a, n) => a + n, 0)
  const totalCupo = universidades.reduce((a, u) => a + u.limite_planes, 0)

  return (
    <div className="pc">
      <div className="pc-head">
        <button className="lnk" onClick={onCerrar}>
          ← Volver a los planes
        </button>
        <h2>Permisos y cupos</h2>
        <div className="pc-resumen">
          <span>
            <b>{universidades.length}</b> {universidades.length === 1 ? 'institución' : 'instituciones'}
          </span>
          <span>
            <b>{totalAdmins}</b> {totalAdmins === 1 ? 'admin' : 'admins'}
          </span>
          <span>
            <b>
              {planes.length}/{totalCupo}
            </b>{' '}
            planes del cupo
          </span>
        </div>
      </div>

      <AltaInstitucion existentes={universidades.map((u) => u.id)} onCreada={onCambio} />

      {universidades.map((u) => (
        <Institucion
          key={u.id}
          uni={u}
          usados={usados(u.id)}
          onAdmins={(n) => setAdmins((a) => (a[u.id] === n ? a : { ...a, [u.id]: n }))}
          onCambio={onCambio}
          onCrearPlan={() => onCrearPlan(u.id)}
        />
      ))}
    </div>
  )
}

function AltaInstitucion({ existentes, onCreada }: { existentes: string[]; onCreada: () => void }) {
  const [abierta, setAbierta] = useState(false)
  const [nombre, setNombre] = useState('')
  const [sigla, setSigla] = useState('')
  const [creando, setCreando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const nueva = new UniversidadNueva(nombre, CUPO_INICIAL, PlanNuevo.slug(sigla) || undefined)
  const problemas = nueva.problemas(existentes)
  const lista = nombre.trim() !== '' && sigla.trim() !== '' && problemas.length === 0

  const cerrar = () => {
    setAbierta(false)
    setNombre('')
    setSigla('')
    setError(null)
  }

  const crear = async (): Promise<void> => {
    setCreando(true)
    setError(null)
    try {
      await repo.crearUniversidad({ id: nueva.id, nombre: nombre.trim(), limite_planes: CUPO_INICIAL })
      cerrar()
      onCreada()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setCreando(false)
    }
  }

  if (!abierta) {
    return (
      <button className="pc-alta-btn" type="button" onClick={() => setAbierta(true)}>
        + Dar de alta una institución
      </button>
    )
  }
  return (
    <form
      className="pc-card pc-alta"
      onSubmit={(e) => {
        e.preventDefault()
        if (lista && !creando) void crear()
      }}
    >
      <span className="pc-sigla" aria-hidden="true">
        {sigla.trim().toUpperCase() || '?'}
      </span>
      <label className="cp-campo pc-alta-nom">
        <span className="cp-lbl">Nombre</span>
        <input className="cp-in" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Universidad Tecnológica Nacional" autoFocus />
      </label>
      <label className="cp-campo pc-alta-sigla">
        <span className="cp-lbl">Sigla</span>
        <input className="cp-in" value={sigla} onChange={(e) => setSigla(e.target.value.toUpperCase().slice(0, 8))} placeholder="UTN" />
      </label>
      <div className="pc-alta-acc">
        <button className="lnk" type="button" onClick={cerrar}>
          Cancelar
        </button>
        <button className="btn" type="submit" disabled={!lista || creando}>
          {creando ? 'Creando…' : `Crear con cupo de ${CUPO_INICIAL}`}
        </button>
      </div>
      {sigla.trim() && problemas.length > 0 && <p className="pc-error">{problemas[0]}</p>}
      {error && <p className="pc-error">{error}</p>}
    </form>
  )
}

function Institucion({
  uni,
  usados,
  onAdmins,
  onCambio,
  onCrearPlan,
}: {
  uni: UniversidadAdmin
  usados: number
  onAdmins: (n: number) => void
  onCambio: () => void
  onCrearPlan: () => void
}) {
  const [admins, setAdmins] = useState<AdminHabilitado[] | null>(null)
  const [email, setEmail] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** El cupo se muestra al instante y se guarda atrás; si falla, vuelve. */
  const [cupo, setCupo] = useState(uni.limite_planes)
  const { pedir, dialogo } = useConfirmar()

  useEffect(() => setCupo(uni.limite_planes), [uni.limite_planes])

  // El padre pasa un `onAdmins` nuevo en cada render: si fuera dependencia del efecto,
  // la lista se volvería a pedir sin parar. Se lee siempre la última por ref.
  const onAdminsRef = useRef(onAdmins)
  useEffect(() => {
    onAdminsRef.current = onAdmins
  })

  const recargar = (): void => {
    repo
      .cargarAdmins(uni.id)
      .then((a) => {
        setAdmins(a)
        onAdminsRef.current(a.length)
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }
  useEffect(recargar, [uni.id])

  const fallo = (e: unknown) => setError(e instanceof Error ? e.message : String(e))

  const habilitar = async (): Promise<void> => {
    setGuardando(true)
    setError(null)
    try {
      await repo.habilitarAdmin({ email, uni: uni.id })
      setEmail('')
      recargar()
    } catch (e) {
      fallo(e)
    } finally {
      setGuardando(false)
    }
  }

  const quitar = (a: AdminHabilitado): void =>
    pedir({
      titulo: '¿Sacarle los permisos?',
      texto: `${a.email} deja de poder editar los planes de ${uni.nombre}.`,
      confirmar: 'Sacar los permisos',
      peligro: true,
      onSi: () => {
        setError(null)
        void repo.revocarAdmin(a.email, uni.id).then(recargar).catch(fallo)
      },
    })

  const minimo = Math.max(1, usados)
  const cambiarCupo = (n: number): void => {
    if (n < minimo || n === cupo) return
    const antes = cupo
    setCupo(n)
    setError(null)
    repo
      .guardarLimite(uni.id, n)
      .then(onCambio)
      .catch((e: unknown) => {
        setCupo(antes)
        fallo(e)
      })
  }

  const libres = cupo - usados
  const sigla = uni.id.toUpperCase().slice(0, 6)

  return (
    <section className="pc-card pc-uni" aria-label={uni.nombre}>
      {dialogo}
      <div className="pc-uni-izq">
        <div className="pc-uni-head">
          <span className="pc-sigla" aria-hidden="true">
            {sigla}
          </span>
          <div className="pc-uni-tx">
            <h3>{uni.nombre}</h3>
            <span className="pc-meta">
              {admins === null ? '…' : admins.length === 0 ? 'sin admins' : admins.length === 1 ? '1 admin' : `${admins.length} admins`}
            </span>
          </div>
        </div>

        {admins && admins.length > 0 && (
          <ul className="pc-admins">
            {admins.map((a) => (
              <li key={a.user_id}>
                <span className="pc-cara" aria-hidden="true">
                  {a.email[0]?.toUpperCase()}
                </span>
                <span className="pc-admin-tx">
                  <b>{a.email}</b>
                  <small>{a.resumen}</small>
                </span>
                <button className="lnk pc-quitar" type="button" onClick={() => quitar(a)}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}

        <form
          className="pc-agregar"
          onSubmit={(e) => {
            e.preventDefault()
            if (email.includes('@') && !guardando) void habilitar()
          }}
        >
          <input
            className="cp-in"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="mail con el que entra a Google"
            aria-label={`Agregar admin a ${uni.nombre}`}
          />
          <button className="btn ghost" type="submit" disabled={!email.includes('@') || guardando}>
            {guardando ? 'Agregando…' : '+ Agregar admin'}
          </button>
        </form>
        {error && <p className="pc-error">{error}</p>}
      </div>

      <div className="pc-cupo">
        <span className="cp-lbl">cupo de planes</span>
        <div className="pc-cupo-num">
          <b>{usados}</b> de {cupo}
        </div>
        <div className="pc-slots" aria-hidden="true">
          {Array.from({ length: cupo }, (_, i) => (
            <i key={i} className={i < usados ? 'lleno' : undefined} />
          ))}
        </div>
        <div className="pc-stepper">
          <button type="button" aria-label="Bajar el cupo" disabled={cupo <= minimo} onClick={() => cambiarCupo(cupo - 1)}>
            −
          </button>
          <button type="button" aria-label="Subir el cupo" onClick={() => cambiarCupo(cupo + 1)}>
            +
          </button>
        </div>
        <button className="lnk pc-plan" type="button" disabled={libres <= 0} onClick={onCrearPlan}>
          {libres <= 0 ? 'Sin lugar' : '+ Cargar un plan'}
        </button>
      </div>
    </section>
  )
}
