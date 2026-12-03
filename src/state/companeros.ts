import { useMemo } from 'react'
import { companerosPorMateria, type Companero } from '../lib/amigos'
import { useAmigos } from './amigos'
import { useGrupos } from './grupos'
import { useSession } from './auth'

/**
 * Quiénes de tus amigos y tus grupos tienen disponible cada materia (`universidad:código`).
 * Vacío sin sesión o sin nadie: la lista del plan queda como siempre.
 */
export function useCompaneros(): Map<string, Companero[]> {
  const session = useSession()
  const { amigos } = useAmigos()
  const { grupos, fotos } = useGrupos()
  const yo = session?.user.id ?? null
  return useMemo(
    () =>
      companerosPorMateria(
        [
          // los amigos primero: su nombre manda si además está en un grupo
          ...(amigos ?? []).filter((a) => a.estado === 'amigo'),
          ...(grupos ?? []).flatMap((g) =>
            g.miembros.map((m) => ({
              userId: m.userId,
              nombre: m.nombre,
              foto: fotos.get(m.userId) ?? null,
              disponibles: m.disponibles,
            })),
          ),
        ],
        yo,
      ),
    [amigos, grupos, fotos, yo],
  )
}
