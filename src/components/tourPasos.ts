// El guion del tutorial: qué se resalta y qué dice.
//
// Vive aparte del componente porque el fast refresh de React deja de funcionar en un
// archivo que exporta componentes Y constantes — y porque los pasos son parte de cada
// pantalla, no del mecanismo que los muestra.

export interface Step {
  /** Selector del elemento real a resaltar. Si no existe, el paso se saltea. */
  sel: string
  titulo: string
  texto: string
  /** Paso de cierre: el botón primario invita a ACTUAR, no a avanzar. */
  cta?: boolean
  /** Texto del botón en el paso de cierre. */
  ctaTexto?: string
  /**
   * Qué se puede tocar directo en el paso de cierre. El overlay deja pasar los clics,
   * así que si el spotlight invita a tocar algo, tocarlo tiene que funcionar.
   */
  ctaSel?: string
  /** Solo si se puede entrar con cuenta (sin Supabase el botón no existe). */
  conCuenta?: boolean
}

/** Los pasos del alumno. Viven acá porque son parte de la app, no del componente. */
export const PASOS_ALUMNO: Step[] = [
  {
    sel: '#plan .mat',
    titulo: 'Marcá tus materias',
    texto: 'Tocá una materia para marcar cómo la llevás.',
  },
  {
    sel: '#plan .corr-btn',
    titulo: 'Correlativas',
    texto: 'Qué necesitás antes y qué habilita después.',
  },
  {
    sel: '.nt-arbol',
    titulo: 'Árbol de correlativas',
    texto: 'Tocá una materia para ver su cadena.',
  },
  {
    // en la compu, la cabecera de la columna de la izquierda (o su ícono si está
    // achicada: la columna entera mide toda la pantalla); en el teléfono, su pestaña
    sel: '.lat-izq .drawer-head, .lat-izq .lat-ico, .lat-tab-izq',
    titulo: 'Notas',
    texto: 'A la izquierda: cargá tus notas y mirá tu promedio.',
  },
  {
    sel: '.lat-der .drawer-head, .lat-der .lat-ico, .lat-tab-der',
    titulo: 'Amigos y grupos',
    texto: 'A la derecha: sumá amigos, armá un grupo y mirá qué materias pueden cursar juntos.',
    conCuenta: true,
  },
  {
    sel: '.head .actions',
    titulo: 'Opciones',
    texto: 'PDF, backup y más.',
  },
  {
    sel: '#plan .mat',
    titulo: '¡Ahora probá vos!',
    texto: 'Tocala y marcá cómo la llevás.',
    cta: true,
    ctaTexto: 'Marcar una materia',
    ctaSel: '.mat',
  },
]
