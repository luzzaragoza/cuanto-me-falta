import { useState } from 'react'
import { NavegadorApp, type EnApp } from '../lib/navegadorApp'
import { Analytics } from '../lib/analytics'

/**
 * Cómo salir del navegador de una app (Instagram, Facebook, TikTok…), dicho para el
 * teléfono que la tiene en la mano. Ver `lib/navegadorApp.ts` para el por qué.
 *
 * En iPhone ninguna app deja abrir Safari por código: lo único es explicar su menú de
 * los tres puntos. En Android hay botón (ver `BotonAfuera`), así que alcanza con decir
 * a dónde.
 */
export function ComoAbrirAfuera({ en }: { en: EnApp }) {
  if (en.android) return <>abrila en Chrome</>
  return (
    <>
      abrila en Safari: tocá <b className="afuera-puntos">⋯</b> arriba a la derecha y elegí abrir en el
      navegador
    </>
  )
}

/**
 * La acción que acompaña a la explicación. En Android abre Chrome de verdad (un link
 * `intent://`). En iPhone copia el link, para quien no encuentra el menú: lo pega en
 * Safari. Mide los dos con `abrir_afuera {app, desde, como}`.
 */
export function BotonAfuera({
  en,
  desde,
  className,
}: {
  en: EnApp
  desde: 'bienvenida' | 'instalar'
  className: string
}) {
  const [copiado, setCopiado] = useState<boolean | null>(null)
  const medir = (como: 'chrome' | 'copiar') => Analytics.evento('abrir_afuera', { app: en.app, desde, como })

  if (en.android) {
    return (
      <a className={className} href={NavegadorApp.enChrome(location.href)} onClick={() => medir('chrome')}>
        Abrir en Chrome
      </a>
    )
  }
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        medir('copiar')
        setCopiado(await NavegadorApp.copiar(NavegadorApp.link()))
      }}
    >
      {copiado === null
        ? 'Copiar el link'
        : copiado
          ? 'Copiado: pegalo en Safari'
          : // sin portapapeles: lo que queda es escribirlo, y es corto
            `Escribí ${location.host} en Safari`}
    </button>
  )
}
