import { useMemo } from 'react'
import { companerosPorMateria, type Companero } from '../lib/amigos'
import { useAmigos } from './amigos'
import { useGrupos } from './grupos'
import { useSession } from './auth'

/**
 * Quiénes de tus AMIGOS tienen disponible cada materia (`universidad:código`).
 * Vacío sin sesión o sin nadie: la lista del plan queda como siempre.
 *
 * Solo amigos aceptados (5-dic): a un grupo se entra invitado por un amigo, así que
 * los circulitos tampoco muestran a alguien que todavía no te aceptó, aunque esté en
 * un grupo tuyo de antes de esa regla. El grupo sigue mostrando a todos sus miembros.
 * Las fotos de los grupos se usan igual: como amiga capaz no tiene y en el grupo sí.
 */
export function useCompaneros(): Map<string, Companero[]> {
  const session = useSession()
  const { amigos } = useAmigos()
  const { fotos } = useGrupos()
  const yo = session?.user.id ?? null
  return useMemo(
    () =>
      companerosPorMateria(
        (amigos ?? [])
          .filter((a) => a.estado === 'amigo')
          .map((a) => ({ ...a, foto: a.foto ?? fotos.get(a.userId) ?? null })),
        yo,
      ),
    [amigos, fotos, yo],
  )
}
