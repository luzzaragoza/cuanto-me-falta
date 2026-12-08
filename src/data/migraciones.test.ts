import { describe, expect, it } from 'vitest'

/**
 * Guardia del registro de migraciones (`supabase/029`).
 *
 * Desde la 030, cada migración tiene que anotarse sola en `interno.migracion` con su
 * propio número y nombre, y antes del `commit`: así, si el archivo falla, no queda
 * anotado. Los scripts `verificar-*` son pruebas, no cambian el esquema, y no se anotan.
 */
const archivos = import.meta.glob('../../supabase/[0-9][0-9][0-9]-*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const PRIMERA_CON_REGISTRO = 29

const migraciones = Object.entries(archivos)
  .map(([ruta, sql]) => {
    const m = /\/(\d{3})-(.+)\.sql$/.exec(ruta)
    if (!m) throw new Error(`Nombre raro: ${ruta}`)
    return { numero: m[1], nombre: m[2], sql }
  })
  .sort((a, b) => a.numero.localeCompare(b.numero))

describe('migraciones de supabase/', () => {
  it('los números no se repiten ni saltean', () => {
    const numeros = migraciones.map((m) => Number(m.numero))
    expect(numeros).toEqual(numeros.map((_, i) => i + 1))
  })

  const nuevas = migraciones.filter(
    (m) => Number(m.numero) >= PRIMERA_CON_REGISTRO && !m.nombre.startsWith('verificar'),
  )

  it.each(nuevas.map((m) => [`${m.numero}-${m.nombre}`, m] as const))(
    '%s se anota en interno.migracion antes del commit',
    (_, m) => {
      const insert = new RegExp(
        String.raw`insert into interno\.migracion \(numero, nombre\) values \('${m.numero}', '${m.nombre}'\)`,
      )
      const donde = m.sql.search(insert)
      expect(donde, `falta la línea de registro con '${m.numero}', '${m.nombre}'`).toBeGreaterThan(-1)
      const commit = m.sql.lastIndexOf('\ncommit;')
      expect(commit, 'la migración tiene que ir en una transacción (begin … commit)').toBeGreaterThan(-1)
      expect(donde, 'el registro va ANTES del commit').toBeLessThan(commit)
    },
  )
})
