import { Packs, usePacks } from '../state/packs'
import { useSession } from '../state/auth'

/**
 * Franja de julio: "Empezó el 2° cuatrimestre: ¿en qué materias te inscribiste?". En diciembre
 * solo se pregunta por el 1° (5-dic: "que pregunte solo este cuatri y que vuelva a
 * preguntar cuando empiece el próximo"); acá se vuelve a preguntar.
 *
 * Aparece si tenés pack en el año que corre, ya es julio o después, y en este
 * dispositivo no respondiste ni la cerraste (ver `Packs.segundoRespondido`). No bloquea
 * nada. "Elegir" abre Amigos → Inscripción con el editor del 2° ya abierto.
 */
export function SegundoCuatriAviso({ onElegir }: { onElegir: (ciclo: number) => void }) {
  const session = useSession()
  const { segundo } = usePacks()
  if (!session || !segundo) return null
  return (
    <div className="sync-aviso c2-aviso" role="region" aria-label="2° cuatrimestre">
      <span className="sa-tx">
        <b>Empezó el 2° cuatrimestre.</b> ¿En qué materias te inscribiste? Tus amigos van a ver con
        cuáles coinciden.
      </span>
      <div className="sa-acts">
        <button className="btn sa-btn" onClick={() => onElegir(segundo.ciclo)}>
          Elegir
        </button>
        <button
          className="sa-x"
          aria-label="No, gracias"
          title="No, gracias"
          onClick={() => Packs.segundoRespondido(segundo.ciclo)}
        >
          ✕
        </button>
      </div>
    </div>
  )
}
