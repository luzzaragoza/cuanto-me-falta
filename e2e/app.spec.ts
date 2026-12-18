import { test, expect } from '@playwright/test'

// Códigos reales del Plan 1621 usados en los tests.
const FUNDAMENTOS = '3.4.069' // 1° año, sin previas
const PROG1 = '3.4.071' // necesita Fundamentos

// Cada test arranca con localStorage sembrado: un perfil (para saltar el modal
// de bienvenida) y estados vacíos, así los flujos son deterministas.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'plan-uade-v3',
      JSON.stringify({
        states: {},
        notas: {},
        optNames: {},
        custom: [],
        profile: { name: 'Test', photo: '' },
      }),
    )
    localStorage.setItem('cmf-tour-visto', '1') // sin tour en los tests salvo el dedicado
  })
  await page.goto('/')
})

test('la app carga y muestra el dashboard de avance', async ({ page }) => {
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('.bignum .num')).toContainText('0')
  // el total del plan vive en el titular del hero (sin nada aprobado, la carrera entera)
  await expect(page.locator('.hero-tit')).toHaveText('Tu carrera: 52 materias')

  // la versión vive al pie del menú de Opciones (fecha del commit + hash corto)
  await page.locator('.tool-btn').click()
  await expect(page.locator('.menu-ver')).toHaveText(/^v\d{4}\.\d{2}\.\d{2}(·[0-9a-f]{7})?$/)
})

test('marcar una materia como aprobada actualiza el avance', async ({ page }) => {
  await page.locator(`[id="mat-${FUNDAMENTOS}"]`).click()
  const pop = page.locator('.spop')
  await expect(pop).toBeVisible()
  await pop.locator('.sp-opt').filter({ hasText: 'Aprobada' }).click()

  await expect(page.locator('.counts')).toContainText('1 aprobadas')
  await expect(page.locator('.bignum .num')).toContainText('2') // 1/52 ≈ 2%
  // primero lo hecho; lo que falta, debajo
  await expect(page.locator('.hero-tit')).toHaveText('Llevás 1 de 52 materias')
  await expect(page.locator('.hero-sub')).toHaveText('Te faltan 51 para recibirte')
})

test('marcar una materia sin las previas dispara el toast de correlativas', async ({ page }) => {
  await page.locator(`[id="mat-${PROG1}"]`).click()
  await page.locator('.spop .sp-opt').filter({ hasText: 'Cursando' }).click()

  const toast = page.locator('.toaster .toast.warn')
  await expect(toast).toBeVisible()
  await expect(toast).toContainText('Fundamentos de Informática')
  await expect(toast.locator('.toast-act')).toContainText('Ver en el árbol')
})

test('una optativa se elige de la lista de la carrera, con buscador', async ({ page }) => {
  await page.locator('[id="mat-OPT1"]').click()
  const campo = page.getByRole('combobox', { name: '¿Cuál optativa es?' })
  await campo.click()
  // la lista entera de Ingeniería en Informática (plan 1621), en orden alfabético
  const opciones = page.getByRole('listbox', { name: 'Optativas de tu carrera' }).getByRole('option')
  await expect(opciones).toHaveCount(78)
  await expect(opciones.first()).toContainText('Agricultura de Precisión')
  // se busca sin tildes y se elige con el teclado
  await campo.fill('diseno ux')
  await expect(opciones).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(campo).toHaveValue('Diseño de Interfaces y UX')
  await page.keyboard.press('Escape')
  await expect(page.locator('[id="mat-OPT1"] .nom')).toHaveText('Diseño de Interfaces y UX')

  // en la otra optativa ya no se ofrece; y si no está en la lista, queda lo que escribiste
  await page.locator('[id="mat-OPT2"]').click()
  await campo.fill('interfaces')
  await expect(page.getByRole('listbox', { name: 'Optativas de tu carrera' })).toContainText('No está en la lista')
  await campo.fill('Robótica Avanzada')
  await page.keyboard.press('Enter')
  await expect(page.locator('[id="mat-OPT2"] .nom')).toHaveText('Robótica Avanzada')
})

test('el botón del toast abre el árbol de correlativas', async ({ page }) => {
  await page.locator(`[id="mat-${PROG1}"]`).click()
  await page.locator('.spop .sp-opt').filter({ hasText: 'Cursando' }).click()
  await page.locator('.toaster .toast.warn .toast-act').click()

  // el árbol abre con la materia fijada: su cadena queda resaltada y la barra la nombra
  await expect(page.locator('.treeview')).toBeVisible()
  await expect(page.locator('.tv-nodo.sel')).toHaveCount(1)
})

test('el árbol de correlativas se abre desde el dashboard y cierra con Escape', async ({ page }) => {
  await page.getByRole('button', { name: 'Árbol de correlativas' }).click()
  const arbol = page.locator('.treeview')
  await expect(arbol).toBeVisible()
  // la línea de tiempo dibuja las 52 tarjetas y las correlativas en reposo
  await expect(page.locator('.tv-nodo')).toHaveCount(52)
  expect(await page.locator('.tv-aristas .ta').count()).toBeGreaterThan(30)

  // click en una materia = fijar su cadena; Esc la suelta ANTES de cerrar.
  // Ojo: el resaltado visual también lo produce el HOVER (así lo pide el diseño), y
  // el mouse queda sobre la tarjeta después del click — lo que distingue "fijada"
  // es el botón Soltar, así que se afirma sobre él.
  await page.getByRole('button', { name: 'Programación II', exact: true }).click()
  await expect(page.locator('.tv-nodo.sel')).toHaveCount(1)
  await expect(page.locator('.tv-status')).toContainText('Programación II')
  await expect(page.locator('.tv-soltar')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.tv-soltar')).toHaveCount(0)
  await expect(arbol).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.locator('.treeview')).toHaveCount(0)
})

test('la barra del árbol no cambia de alto, y el clic en el fondo suelta la cadena', async ({
  page,
}) => {
  // 700 px de ancho a propósito: la barra tenía `min-height`, así que el contenido
  // decidía su alto. En una ventana angosta el renglón "primer año · 2° cuatrimestre"
  // envolvía y la barra pasaba de 62 a 98 px, EMPUJANDO el lienzo hacia abajo: pasar
  // el mouse por el plano hacía saltar el árbol entero. Se mide el alto de la barra y
  // el tope del lienzo, que es lo que se siente moverse.
  await page.setViewportSize({ width: 700, height: 800 })
  await page.getByRole('button', { name: 'Árbol de correlativas' }).click()
  await expect(page.locator('.treeview')).toBeVisible()
  // El árbol entra con un fundido Y una escala leve (0,985 → 1). Mientras dura, los
  // rectángulos que devuelve el navegador vienen escalados: 61,07 · 61,73 · 62. Se
  // espera a que la escala se vaya en vez de dormir un rato fijo — un test no puede
  // depender de ganarle a un reloj de la aplicación.
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.querySelector('.treeview')!).transform),
    )
    .toBe('none')

  const caja = async (sel: string) => (await page.locator(sel).boundingBox())!
  const enReposo = await caja('.tv-status')
  const topeReposo = (await caja('.tv-marco')).y

  const materia = page.getByRole('button', { name: 'Programación II', exact: true })
  await materia.hover()
  await expect(page.locator('.tv-status')).toContainText('Programación II')
  expect((await caja('.tv-status')).height).toBe(enReposo.height)
  expect((await caja('.tv-marco')).y).toBe(topeReposo)

  await materia.click()
  await expect(page.locator('.tv-soltar')).toBeVisible() // fijada: el caso más ancho
  expect((await caja('.tv-status')).height).toBe(enReposo.height)
  expect((await caja('.tv-marco')).y).toBe(topeReposo)

  // clic en el fondo del lienzo = soltar. El punto se busca preguntándole al
  // navegador cuál es: las tarjetas se mueven con el zoom y el scroll.
  const libre = await page.evaluate(() => {
    const l = document.querySelector('.tv-lienzo')!.getBoundingClientRect()
    for (let y = l.top + 20; y < l.bottom - 20; y += 8)
      for (let x = l.left + 20; x < l.right - 20; x += 8) {
        const el = document.elementFromPoint(x, y)
        if (el && !el.closest('[data-nodo]') && el.closest('.tv-lienzo')) return { x, y }
      }
    return null
  })
  expect(libre).not.toBeNull()
  await page.mouse.click(libre!.x, libre!.y)
  await expect(page.locator('.tv-soltar')).toHaveCount(0)
  await expect(page.locator('.tv-nodo.sel')).toHaveCount(0)
})

test('en el teléfono, elegir una materia no achica el lienzo del árbol', async ({ page }) => {
  // El pie del teléfono muestra la pista (68 px) o la ficha de la materia (117, y
  // 136 con el nombre más largo en dos renglones). Con el pie en el flujo, tocar una
  // materia le comía 50 px al lienzo: el árbol saltaba abajo del dedo, en el gesto
  // más común de la pantalla. Ahora el pie FLOTA y el lienzo no se entera.
  await page.setViewportSize({ width: 390, height: 780 })
  await page.getByRole('button', { name: 'Árbol de correlativas' }).click()
  await expect(page.locator('.treeview')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.querySelector('.treeview')!).transform),
    )
    .toBe('none')

  // El mouse quedó donde estaba el botón que abrió el árbol, y ahí abajo puede haber
  // una materia: en este navegador de escritorio eso es un hover, y el hover muestra la
  // ficha en lugar de la pista. Un teléfono no tiene hover; se saca el mouse de encima
  // para que el test mida lo que dice medir y no dónde cayó el botón en la pantalla.
  await page.mouse.move(2, 2)

  const alto = async () => (await page.locator('.tv-lienzo').boundingBox())!.height
  const enReposo = await alto()
  await expect(page.locator('.tv-hint-m')).toBeVisible()

  await page.locator('.tv-nodo').first().click()
  await expect(page.locator('.tv-ficha')).toBeVisible()
  expect(await alto()).toBe(enReposo)

  // y lo que la ficha tapa tiene que poder sacarse de abajo: sin aire al pie del
  // lienzo, la última fila del plan quedaría siempre debajo de la hoja.
  // Se acerca primero A PROPÓSITO: al zoom con el que abre, el plan entra entero en
  // la pantalla y el invariante se cumpliría solo, sin medir nada.
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Acercar' }).click()
  expect(
    await page.evaluate(() => {
      const l = document.querySelector('.tv-lienzo')!
      const plano = document.querySelector('.tv-escala')!.getBoundingClientRect().height
      return plano > l.clientHeight
    }),
  ).toBe(true) // el plan ya no entra: recién ahí la pregunta tiene sentido

  const alcanzable = await page.evaluate(() => {
    const l = document.querySelector('.tv-lienzo')!
    l.scrollTop = l.scrollHeight
    const pie = document.querySelector('.tv-pie')!.getBoundingClientRect()
    let masBaja = -Infinity
    document.querySelectorAll('.tv-nodo').forEach((n) => {
      masBaja = Math.max(masBaja, n.getBoundingClientRect().bottom)
    })
    return masBaja < pie.top
  })
  expect(alcanzable).toBe(true)
})

test('los chips de año saltan de año, y están también en PC', async ({ page }) => {
  await page.getByRole('button', { name: 'Árbol de correlativas' }).click()
  await expect(page.locator('.treeview')).toBeVisible()

  // nacieron en el teléfono; el lienzo es igual de largo en PC y sin ellos la única
  // manera de llegar a 5° año era arrastrar
  await expect(page.locator('.tv-chips .tv-chip')).toHaveCount(5)
  await expect(page.locator('.tv-chip.on')).toHaveText('1° año')

  // `exact` porque el dashboard de atrás tiene su interruptor "Aprobar todas las
  // materias de 4° año", que matchea igual por rol y nombre
  await page.getByRole('button', { name: '4° año', exact: true }).click()
  await expect(page.locator('.tv-chip.on')).toHaveText('4° año')
  // el salto es con desplazamiento suave: se espera al lienzo, no a un reloj
  await expect
    .poll(() => page.evaluate(() => document.querySelector('.tv-lienzo')!.scrollLeft))
    .toBeGreaterThan(500)
})

test('en el teléfono el árbol abre lleno, no en vista de mapa', async ({ page }) => {
  // Abría con un 0,62 clavado: tarjetas de 129 px, chico y lejos. La regla ahora es
  // que el ancho lo llene el cuatrimestre COMPLETO y que del siguiente se vea la
  // mitad — entero se lee, el que asoma dice que la carrera sigue a la derecha.
  // Se afirma esa regla y no el número: con el 0,62 viejo entraban los dos enteros.
  await page.setViewportSize({ width: 390, height: 780 })
  await page.getByRole('button', { name: 'Árbol de correlativas' }).click()
  await expect(page.locator('.treeview')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.querySelector('.treeview')!).transform),
    )
    .toBe('none')

  const encuadre = await page.evaluate(() => {
    const borde = document.querySelector('.tv-lienzo')!.getBoundingClientRect().right
    const cuatris = [...document.querySelectorAll('.tv-cuatri-kick')].map((k) =>
      k.getBoundingClientRect(),
    )
    return {
      primeroEntero: cuatris[0].right < borde,
      segundoAsoma: cuatris[1].left < borde,
      segundoCortado: cuatris[1].right > borde,
    }
  })
  expect(encuadre).toEqual({ primeroEntero: true, segundoAsoma: true, segundoCortado: true })
  // y las tarjetas conservan el nombre: por debajo del umbral serían teselas de color
  await expect(page.locator('.tv-plano.mapa')).toHaveCount(0)
})

test('Notas es una columna a la izquierda que se abre, se achica y se recuerda', async ({ page }) => {
  // en la compu arranca achicada: una lengüeta a la izquierda que la abre al costado del plan
  const panel = page.locator('.lat-izq .drawer')
  await expect(panel).toHaveCount(0)
  await page.getByRole('button', { name: 'Abrir Notas' }).click()
  await expect(panel.getByRole('heading', { name: 'Notas' })).toBeVisible()
  await expect(panel.locator('.np-num')).toHaveText('—') // sin notas aún

  // se achica a una barra (Escape no la cierra: no tapa nada)
  await page.keyboard.press('Escape')
  await expect(panel).toBeVisible()
  // se cierra desde el pie de la columna: el botón de abajo, fundido con ella
  await page.getByRole('button', { name: 'Cerrar Notas' }).click()
  await expect(panel).toHaveCount(0)

  // abierta sigue abierta al volver
  await page.getByRole('button', { name: 'Abrir Notas' }).click()
  await page.reload()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('.lat-izq .drawer')).toBeVisible()
})

test.describe('en el teléfono', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('Notas es una pestaña a la izquierda que abre un panel desde ese lado', async ({ page }) => {
    await expect(page.locator('.lat-izq')).toHaveCount(0) // sin columnas
    await page.locator('.lat-tab-izq').click()
    const panel = page.locator('.drawer-wrap.izq .drawer')
    await expect(panel.getByRole('heading', { name: 'Notas' })).toBeVisible()
    // entra desde la izquierda y deja ver una franja del plan a la derecha
    await expect.poll(async () => (await panel.boundingBox())!.x).toBe(0)
    expect((await panel.boundingBox())!.width).toBeLessThan(390)

    await page.keyboard.press('Escape')
    await expect(page.locator('.drawer-wrap')).toHaveCount(0)
    await expect(page.locator('.lat-tab-izq')).toBeVisible()
  })
})

test('cargar una nota en Notas actualiza el promedio', async ({ page }) => {
  // 1) aprobar Fundamentos (sin previas → sin toast)
  await page.locator(`[id="mat-${FUNDAMENTOS}"]`).click()
  await page.locator('.spop .sp-opt').filter({ hasText: 'Aprobada' }).click()

  // 2) en Notas (la columna de la izquierda) cargarle un 8. La nota no se escribe en
  // un campo numérico: se toca la pastilla de la fila y se elige del teclado de 1 a 10.
  await page.getByRole('button', { name: 'Abrir Notas' }).click()
  const fila = page.locator('.nota-row').filter({ hasText: 'Fundamentos de Informática' })
  await fila.locator('.nr-pill').click()
  await fila.locator('.nr-tecla').filter({ hasText: /^8$/ }).click()

  // 3) el promedio refleja el 8, y la pastilla de la fila lo muestra
  await expect(page.locator('.drawer-prom .np-num')).toHaveText('8,00')
  await expect(fila.locator('.nr-pill')).toHaveText('8')

  // 4) elegir una nota cierra el teclado (una materia a la vez)
  await expect(fila.locator('.nr-pad')).toHaveCount(0)

  // 5) y "quitar la nota" la borra: el promedio vuelve a no existir
  await fila.locator('.nr-pill').click()
  await fila.locator('.nr-quitar').click()
  await expect(page.locator('.drawer-prom .np-num')).toHaveText('—')
})

test('la bienvenida de primera visita pide el nombre y entra a la app', async ({ page }) => {
  // quitar el perfil sembrado (corre después del seed del beforeEach) → primera visita
  await page.addInitScript(() => {
    const raw = localStorage.getItem('plan-uade-v3')
    if (raw) {
      const d = JSON.parse(raw)
      delete d.profile
      localStorage.setItem('plan-uade-v3', JSON.stringify(d))
    }
  })
  await page.reload()

  const welcome = page.locator('.welcome')
  await expect(welcome).toBeVisible()
  await expect(welcome.getByRole('heading')).toContainText('Cuánto me falta')

  // El overlay tiene su PROPIO lock horizontal: es `position: fixed` con scroll propio,
  // así que el del documento no lo alcanza y en iPhone se arrastraba a los costados.
  // Si alguien saca estas tres líneas del CSS, esto se pone rojo.
  const lock = await welcome.evaluate((el) => {
    const cs = getComputedStyle(el)
    return { x: cs.overflowX, over: cs.overscrollBehaviorX, touch: cs.touchAction }
  })
  expect(lock).toEqual({ x: 'hidden', over: 'none', touch: 'pan-y pinch-zoom' })
  // y sin desborde real: el eje X no tiene a dónde ir
  expect(await welcome.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

  // Tres pasos: marca → carrera → nombre. Las pastillas de arriba dicen en cuál va.
  await expect(welcome.locator('.w-paso.on')).toHaveCount(1)
  await welcome.getByRole('button', { name: 'Empezar' }).click()

  // la carrera elegida despliega de qué tamaño es el plan
  await expect(welcome.locator('.w-plan.sel')).toContainText('52 materias')
  await welcome.getByRole('button', { name: 'Seguir' }).click()

  await page.getByPlaceholder('Tu nombre').fill('Luz')
  // el botón saluda con el nombre que se acaba de escribir
  await expect(welcome.getByRole('button', { name: 'Empezá, Luz' })).toBeVisible()
  await page.getByRole('button', { name: /Empezá/ }).click()

  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect(page.locator('.head h1')).toHaveText('Luz')
})

// La bienvenida es la puerta de la gente nueva y hasta el 7-dic no medía nada. En dev
// cada evento sale por `console.debug('[track]', nombre, datos)`: se escucha eso. No
// supone backend: sin credenciales (CI) el paso 1 es solo "Empezar", sin la opción de
// cuenta, así que acá se afirma lo que vale en los dos casos.
test('la bienvenida deja rastro: la vista una vez por dispositivo, y con qué carrera entra', async ({
  page,
}) => {
  const eventos: [string, Record<string, unknown>][] = []
  page.on('console', async (msg) => {
    if (msg.type() !== 'debug' || !msg.text().startsWith('[track]')) return
    const [, nombre, datos] = await Promise.all(msg.args().map((a) => a.jsonValue()))
    eventos.push([nombre as string, datos as Record<string, unknown>])
  })
  const sinPerfil = () => {
    const raw = localStorage.getItem('plan-uade-v3')
    if (raw) {
      const d = JSON.parse(raw)
      delete d.profile
      localStorage.setItem('plan-uade-v3', JSON.stringify(d))
    }
  }
  await page.addInitScript(sinPerfil)
  await page.reload()

  const welcome = page.locator('.welcome')
  await welcome.getByRole('button', { name: 'Empezar' }).click()
  await welcome.getByRole('button', { name: 'Seguir' }).click()
  await page.getByRole('button', { name: /Empezá/ }).click()
  await expect(welcome).toHaveCount(0)

  await expect.poll(() => eventos.map(([n]) => n)).toContain('bienvenida_lista')
  expect(eventos.filter(([n]) => n === 'bienvenida_vista')).toHaveLength(1)
  expect(eventos.find(([n]) => n === 'bienvenida_lista')![1]).toEqual({
    plan: 'uade-ing-informatica',
    cuenta: 'sin',
  })

  // Vuelve a ver la bienvenida en el MISMO dispositivo (como al volver de Google): no es
  // otra persona, así que la vista no se cuenta de nuevo.
  // Se recorre entera de nuevo: `lista` sale DESPUÉS de donde saldría la vista, así que
  // esperarla garantiza que la ausencia no es un mensaje que todavía no llegó.
  eventos.length = 0
  await page.reload()
  await welcome.getByRole('button', { name: 'Empezar' }).click()
  await welcome.getByRole('button', { name: 'Seguir' }).click()
  await page.getByRole('button', { name: /Empezá/ }).click()
  await expect.poll(() => eventos.map(([n]) => n)).toContain('bienvenida_lista')
  expect(eventos.filter(([n]) => n === 'bienvenida_vista')).toHaveLength(0)
})

test('?no-medir deja este navegador fuera de las métricas, y ?medir lo vuelve a sumar', async ({
  page,
}) => {
  await page.goto('/?no-medir')
  // el parámetro no queda en la barra (ni en la pageview, ni en el historial)
  await expect(page).toHaveURL(/\/$/)
  // la marca es la del propio Umami: con ella, su script también se calla
  expect(await page.evaluate(() => localStorage.getItem('umami.disabled'))).toBe('1')
  // y se ve: es la forma de comprobarlo en el celu, que no tiene consola
  await page.locator('.tool-btn').click()
  await expect(page.locator('.menu-ver')).toContainText('sin medir')

  await page.goto('/?medir')
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => localStorage.getItem('umami.disabled'))).toBeNull()
  await page.locator('.tool-btn').click()
  await expect(page.locator('.menu-ver')).not.toContainText('sin medir')
})

// En un teléfono REAL: un iPhone con las barras de Safari deja 664px de alto, no los 844
// de la pantalla. Ahí la bienvenida escondía "Seguir" debajo del pliegue, aplastaba el
// campo del nombre a 20px, y el teclado se abría solo — con el "OK" del teclado entrando
// a la app sin que se viera nunca la opción de Google.
test.describe('en el teléfono', () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

  test('la bienvenida entra en la pantalla y el teclado no saltea Google', async ({ page }) => {
    await page.addInitScript(() => {
      const raw = localStorage.getItem('plan-uade-v3')
      if (raw) {
        const d = JSON.parse(raw)
        delete d.profile
        localStorage.setItem('plan-uade-v3', JSON.stringify(d))
      }
    })
    await page.reload()
    const welcome = page.locator('.welcome')
    const alto = page.viewportSize()!.height
    // en un navegador de verdad no hay aviso de "abrila en Safari"
    await expect(welcome.locator('.w-tag')).toBeVisible()
    await expect(welcome.getByRole('note')).toHaveCount(0)

    // el botón principal de cada paso se ve sin scrollear
    const botonAdentro = async () => {
      const b = await welcome.locator('.btn.w-go').boundingBox()
      expect(b!.y + b!.height).toBeLessThanOrEqual(alto)
    }
    await botonAdentro()
    await welcome.getByRole('button', { name: 'Empezar', exact: true }).click()
    await botonAdentro()
    await welcome.getByRole('button', { name: 'Seguir', exact: true }).click()
    await botonAdentro()

    // paso 3: el campo mide lo que tiene que medir, y no abre el teclado solo
    const campo = page.getByPlaceholder('Tu nombre')
    expect((await campo.boundingBox())!.height).toBe(48)
    await expect(campo).not.toBeFocused()

    // el "OK" del teclado cierra el teclado; no entra a la app
    await campo.fill('Luz')
    await campo.press('Enter')
    await expect(campo).not.toBeFocused()
    await expect(welcome.getByRole('button', { name: 'Empezá, Luz' })).toBeInViewport()
    // Google solo existe con backend configurado (`authHabilitado`). CI corre SIN
    // credenciales de Supabase, así que ahí el bloque no se dibuja: se chequea cuando está.
    const google = welcome.locator('.w-google')
    if ((await google.count()) > 0) await expect(google).toBeInViewport()
  })

  test('el naipe del tour va de borde a borde, en el mismo lugar en cada paso', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('cmf-tour-visto'))
    await page.reload()
    const ancho = page.viewportSize()!.width
    const card = page.locator('.tour-card')
    // antes medía 304 fijos y se alineaba al elemento: saltaba de costado en cada paso
    for (let n = 0; n < 5; n++) {
      await expect(card).toBeVisible()
      const b = (await card.boundingBox())!
      expect(Math.round(b.x)).toBe(12)
      expect(Math.round(b.x + b.width)).toBe(ancho - 12)
      await page.locator('.tour-next').click()
    }
  })
})

// El teléfono ACOSTADO mide 844 de ancho: por ancho le tocaba el cromo de PC, que apila
// cabecera, chips, barra y pie, y al árbol le quedaban 66 de 340px.
test.describe('con el teléfono acostado', () => {
  test.use({ viewport: { width: 844, height: 340 }, hasTouch: true, isMobile: true })

  test('el árbol se queda con casi toda la pantalla', async ({ page }) => {
    await page.locator('.nt-arbol').click()
    const lienzo = page.locator('.tv-lienzo')
    await expect(lienzo).toBeVisible()
    const alto = page.viewportSize()!.height
    expect((await lienzo.boundingBox())!.height).toBeGreaterThanOrEqual(alto * 0.75)
    // el zoom flotante no se sube encima del botón de referencias
    const zoom = (await page.locator('.tv-zoom').boundingBox())!
    const info = (await page.locator('.tv-ley-btn').boundingBox())!
    expect(zoom.y).toBeGreaterThanOrEqual(info.y + info.height)
  })
})

// Quien toca el link de un posteo cae en el navegador de la app (7-dic, los posteos de
// Instagram): ahí no se puede instalar y lo que marque sin cuenta queda adentro de esa
// app. La bienvenida y la hoja de instalar le dicen cómo salir a Safari o a Chrome.
const UA_INSTAGRAM_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone14,5; iOS 18_1; es_AR; es; scale=3.00; 1170x2532; 657321254)'
const UA_INSTAGRAM_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 Instagram 357.0.0.25.101 Android (34/14; 450dpi; 1080x2340; samsung; SM-A546E; a54x; s5e8835; es_US; 657321260)'

test.describe('desde el navegador de Instagram en un iPhone', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
    userAgent: UA_INSTAGRAM_IPHONE,
  })

  test('la bienvenida dice cómo abrirla en Safari, sin tapar cómo entrar', async ({ page, context }) => {
    const eventos: [string, Record<string, unknown>][] = []
    page.on('console', async (msg) => {
      if (msg.type() !== 'debug' || !msg.text().startsWith('[track]')) return
      const [, nombre, datos] = await Promise.all(msg.args().map((a) => a.jsonValue()))
      eventos.push([nombre as string, datos as Record<string, unknown>])
    })
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.addInitScript(() => {
      const raw = localStorage.getItem('plan-uade-v3')
      if (raw) {
        const d = JSON.parse(raw)
        delete d.profile
        localStorage.setItem('plan-uade-v3', JSON.stringify(d))
      }
    })
    await page.reload()

    const welcome = page.locator('.welcome')
    const nota = welcome.getByRole('note')
    await expect(nota).toContainText('Estás en el navegador de Instagram')
    await expect(nota).toContainText('abrila en Safari')
    // Los botones para entrar se ven enteros y ninguno tapa al otro. Con la lista de
    // funciones, a 664 de alto el naipe scrolleaba, los dos botones quedaban pegados
    // al pie y "Empezar sin cuenta" tapaba a Google. Sin backend (CI) hay uno solo.
    for (const boton of await welcome.locator('.btn.w-go').all()) {
      await expect(boton).toBeInViewport({ ratio: 1 })
      const encima = await boton.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const arriba = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        return arriba !== null && el.contains(arriba)
      })
      expect(encima, `nada tapa a "${await boton.innerText()}"`).toBe(true)
    }

    // la vista dice de qué app viene, y el botón del aviso copia el link para Safari
    await expect
      .poll(() => eventos.find(([n]) => n === 'bienvenida_vista')?.[1])
      .toEqual({ invitado: false, app: 'instagram' })
    await nota.getByRole('button', { name: 'Copiar el link' }).click()
    await expect(nota.getByRole('button')).toHaveText('Copiado: pegalo en Safari')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await page.evaluate(() => location.origin + '/'),
    )
    await expect
      .poll(() => eventos.find(([n]) => n === 'abrir_afuera')?.[1])
      .toEqual({ app: 'instagram', desde: 'bienvenida', como: 'copiar' })
  })
})

test.describe('desde el navegador de Instagram en Android', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
    userAgent: UA_INSTAGRAM_ANDROID,
  })

  // Antes, en Android adentro de Instagram no había nada que ofrecer (no llega
  // `beforeinstallprompt`), y en iPhone la hoja decía "Compartir → Agregar a inicio",
  // que ahí no existe. Ahora la hoja ofrece salir, con un link que abre Chrome.
  test('la hoja de instalar ofrece abrirla en Chrome', async ({ page }) => {
    const hoja = page.getByRole('dialog', { name: 'Instalar la app' })
    await expect(hoja).toContainText('Desde Instagram no se puede instalar', { timeout: 10_000 })
    await expect(hoja.getByRole('link', { name: 'Abrir en Chrome' })).toHaveAttribute(
      'href',
      /^intent:\/\/localhost:\d+\/#Intent;scheme=http;package=com\.android\.chrome;end$/,
    )
  })

  // La puerta fija: aunque haya dicho "No mostrar más", desde el menú la puede pedir.
  // Abierta así no ofrece "Ahora no" ni "No mostrar más": la pidió ella.
  test('"Instalar la app" del menú abre la hoja aunque haya dicho que no', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('cmf-instalar', 'nunca'))
    await page.reload()
    await page.getByRole('button', { name: 'Opciones' }).click()
    await page.getByRole('menuitem', { name: 'Instalar la app' }).click()
    const hoja = page.getByRole('dialog', { name: 'Instalar la app' })
    await expect(hoja).toContainText('Desde Instagram no se puede instalar')
    await expect(hoja.getByRole('button', { name: 'No mostrar más' })).toHaveCount(0)
    await hoja.getByRole('button', { name: 'Cerrar' }).click()
    await expect(hoja).toHaveCount(0)
    // cerrarla no anotó ninguna respuesta nueva
    expect(await page.evaluate(() => localStorage.getItem('cmf-instalar-hasta'))).toBeNull()
  })
})

test('elegir otra carrera en la bienvenida carga ese plan', async ({ page }) => {
  await page.addInitScript(() => {
    const raw = localStorage.getItem('plan-uade-v3')
    if (raw) {
      const d = JSON.parse(raw)
      delete d.profile
      localStorage.setItem('plan-uade-v3', JSON.stringify(d))
    }
  })
  await page.reload()
  await expect(page.locator('.welcome')).toBeVisible()
  await page.locator('.welcome').getByRole('button', { name: 'Empezar' }).click()

  // la carrera se elige de una lista de tarjetas (antes era un desplegable)
  await page.locator('.welcome .w-plan').filter({ hasText: 'Gestión de Tecnología' }).click()
  await expect(page.locator('.welcome .w-plan.sel')).toContainText('Gestión de Tecnología')
  await page.locator('.welcome').getByRole('button', { name: 'Seguir' }).click()

  await page.getByPlaceholder('Tu nombre').fill('Test')
  await page.getByRole('button', { name: /Empezá/ }).click()

  // recargó en el plan nuevo: subtítulo con la carrera Lic + una materia propia de ese plan
  await expect(page.locator('.head .sub')).toContainText('Gestión de Tecnología')
  await expect(page.locator('#plan')).toContainText('Testing de Aplicaciones')
})

test('una materia aprobada en una carrera figura aprobada en la otra (compartida)', async ({ page }) => {
  // 3.4.164 Sistemas de Información I existe en Ing. Informática y en Lic. Gestión TI.
  // La aprobamos en Informática y abrimos la app en Gestión TI. Va en un init
  // script (no un evaluate) porque el seed del beforeEach corre en CADA
  // navegación y pisaría la marca; este corre después, en orden de registro.
  await page.addInitScript(() => {
    const d = JSON.parse(localStorage.getItem('plan-uade-v3')!)
    d.states['3.4.164'] = 'aprobada'
    localStorage.setItem('plan-uade-v3', JSON.stringify(d))
    localStorage.setItem('cmf-plan-activo', 'uade-lic-gestion-ti')
    localStorage.setItem(
      'plan-uade-lic-gestion-ti-v3',
      JSON.stringify({ states: {}, notas: {}, optNames: {}, custom: [], profile: { name: 'Test', photo: '' } }),
    )
  })
  await page.reload()

  await expect(page.locator('.head .sub')).toContainText('Gestión de Tecnología')
  await expect(page.locator('.counts')).toContainText('1 aprobadas')
  // y la clave de Gestión TI sigue sin marcas propias: el avance heredado no se duplica
  const guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('plan-uade-lic-gestion-ti-v3')!),
  )
  expect(guardado.states['3.4.164']).toBeUndefined()
})

test('el resumen PDF usa la carrera del plan activo (no hardcodeada)', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('cmf-plan-activo', 'uade-lic-gestion-ti')
    localStorage.setItem(
      'plan-uade-lic-gestion-ti-v3',
      JSON.stringify({ states: {}, notas: {}, optNames: {}, custom: [], profile: { name: 'Test', photo: '' } }),
    )
  })
  await page.reload()
  const resumen = page.locator('#print-summary')
  await expect(resumen).toContainText('Gestión de Tecnología')
  await expect(resumen).not.toContainText('Ingeniería en Informática')
})

test('la hoja del export entra en UNA carilla, con cualquier avance y cualquier margen', async ({
  page,
}) => {
  // La hoja es un documento, no una pantalla. Si alguien toca el padding, la tipografía
  // o un bloque y se va de medida, el PDF sale a dos carillas — y eso no se nota mirando
  // la app, porque la hoja vive en @media print. Así que se IMPRIME de verdad y se cuentan
  // las páginas. Dos veces: como Chrome (respeta `@page { margin: 0 }`: la hoja es el A4
  // entero) y como Safari de iPhone, que pone sus propios márgenes. La hoja fija de
  // 794×1123 salía bien en Chrome y en el celu se cortaba a la derecha y se partía en dos.
  const hoja = page.locator('#print-summary')
  const paginas = async (margen: string | null): Promise<number> => {
    const estilo = margen
      ? await page.addStyleTag({ content: `@page { margin: ${margen} !important; }` })
      : null
    const pdf = await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true })
    await estilo?.evaluate((e) => e.remove())
    return (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  }
  const medir = async () => ({
    chrome: await paginas(null),
    safari: await paginas('14mm'),
    desborde: await hoja.evaluate((e) => e.scrollWidth - e.clientWidth),
  })

  // ── 1. Plan vacío (alguien que recién entra) ──
  await page.emulateMedia({ media: 'print' })
  let m = await medir()
  expect(m).toEqual({ chrome: 1, safari: 1, desborde: 0 })

  // ── 2. Con TODO el plan en curso: el caso que más estira las listas ──
  // Los códigos se leen del DOM y se re-siembran con `addInitScript`, que corre DESPUÉS
  // del `beforeEach` (los init scripts se ejecutan en orden de registro). Con `evaluate`
  // + `reload` no alcanza: la recarga vuelve a correr el seed del beforeEach y borra las
  // marcas — y el test seguiría en verde midiendo una hoja vacía.
  const cods = await page.evaluate(() =>
    [...document.querySelectorAll('[id^="mat-"]')].map((e) => e.id.slice(4)),
  )
  expect(cods.length).toBeGreaterThan(40)
  await page.addInitScript((cods: string[]) => {
    const raw = JSON.parse(localStorage.getItem('plan-uade-v3') ?? '{}')
    raw.states = Object.fromEntries(cods.map((c) => [c, 'cursando']))
    localStorage.setItem('plan-uade-v3', JSON.stringify(raw))
  }, cods)
  await page.reload()
  await page.emulateMedia({ media: 'print' })

  m = await medir()
  expect(m).toEqual({ chrome: 1, safari: 1, desborde: 0 })

  // La lista está POBLADA de verdad (si no, lo de arriba mediría una hoja vacía).
  await expect(hoja.locator('.ps-lista').first()).toContainText('Cursando ahora')

  // Y que el CSS de la hoja EFECTIVAMENTE se aplique, no solo que esté escrito.
  // El prefijo `ps-` lo usan dos cosas distintas en global.css —la hoja y el panel del
  // superadmin— y `.ps-lista` estaba en las dos: ganaba la del panel (viene después en el
  // archivo) y las tarjetas salían con `padding: 0`, con el texto pegado al borde. Un
  // selector que no matchea no falla, no tipa mal y no rompe ningún test: hay que MEDIRLO.
  expect(
    await hoja.locator('.ps-lista').first().evaluate((e) => getComputedStyle(e).padding),
  ).toBe('18px')
})

test('el tutorial (coach marks) corre en la primera visita y no vuelve', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.removeItem('cmf-tour-visto')
    const raw = localStorage.getItem('plan-uade-v3')
    if (raw) {
      const d = JSON.parse(raw)
      delete d.profile
      localStorage.setItem('plan-uade-v3', JSON.stringify(d))
    }
  })
  await page.reload()

  // bienvenida → entrar (marca → carrera → nombre)
  await page.locator('.welcome').getByRole('button', { name: 'Empezar' }).click()
  await page.locator('.welcome').getByRole('button', { name: 'Seguir' }).click()
  await page.getByPlaceholder('Tu nombre').fill('Luz')
  await page.getByRole('button', { name: /Empezá/ }).click()

  // aparece el tour, arranca en 1/6
  const tour = page.locator('.tour')
  await expect(tour).toBeVisible()
  await expect(tour).toContainText('1 / 6')

  // recorrerlo hasta el paso de cierre (con acción)
  for (let s = 0; s < 5; s++) await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(tour).toContainText('6 / 6')

  // en el cierre la materia resaltada se toca DIRECTO (el overlay deja pasar el
  // clic): se abre su selector de estado y el tour se despide solo
  await page.locator('#plan .mat').first().click()
  await expect(page.locator('.tour')).toHaveCount(0)
  await expect(page.locator('.spop')).toBeVisible()

  // quedó marcado como visto → no vuelve
  expect(await page.evaluate(() => localStorage.getItem('cmf-tour-visto'))).toBe('1')

  // y la invitación a instalar NO sale en la primera visita (8-dic: salía apenas se
  // marcaba la primera materia). Espera a que vuelva otro día.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(4500) // más que los 3,5 s del aviso al abrir
  await expect(page.getByRole('dialog', { name: 'Instalar la app' })).toHaveCount(0)
})

test('el interruptor de año aprueba el año entero y se puede deshacer', async ({ page }) => {
  // ⏱ RELOJ CONGELADO, y no es capricho: este test fallaba ~1 de cada 3 corridas de
  // la suite completa y pasaba siempre aislado. La causa no era el producto sino una
  // CARRERA CONTRA UN RELOJ DE PARED — el aviso con acción se auto-descarta a los 6 s
  // (`ToastBus.show`), y entre el clic que lo crea y el clic en "Deshacer" hay tres
  // esperas. Con la suite en paralelo (fullyParallel + N workers) esas esperas se
  // comen los 6 s, el toast se desmonta y el clic falla. Con el reloj falso los
  // timeouts de la app no avanzan solos: el test mide lo que dice medir y no cuánto
  // estaba cargada la máquina. Va antes de navegar, que es lo que pide la API.
  await page.clock.install()
  await page.goto('/')

  const btn = page.locator('.year').first().locator('.ybtn')
  await expect(btn).toHaveText('Aprobar todo el año')

  await btn.click()

  // el año quedó aprobado: el avance subió y el botón cambió de sentido
  await expect(page.locator('.counts')).not.toContainText('0 aprobadas')
  await expect(btn).toHaveText('Desmarcar el año')

  // El aviso ofrece deshacer, y deshacer devuelve TODO a como estaba.
  //
  // Ojo con el locator: se filtra POR SU TEXTO, no `.toast` a secas. En una máquina
  // con credenciales de Supabase en `.env.local` (o sea, en local y no en CI) el
  // refresco de planes puede levantar el aviso "hay una versión nueva de tu plan"
  // encima de este, y entonces `.toast` matchea dos elementos y el modo estricto de
  // Playwright falla. El test no tiene por qué asumir que hay un solo aviso en
  // pantalla: tiene que apuntar al SUYO.
  const toast = page.locator('.toast').filter({ hasText: '1° año' })
  await expect(toast).toContainText('1° año')
  await toast.locator('.toast-act').click()

  await expect(page.locator('.counts')).toContainText('0 aprobadas')
  await expect(btn).toHaveText('Aprobar todo el año')
})

test('la administración vive en #admin, en su propio chunk, y no deja entrar sin permiso', async ({
  page,
}) => {
  await page.goto('/#admin')

  // se montó la pantalla de administración, no la del alumno
  await expect(page.locator('.adm-head')).toContainText('Administración')
  await expect(page.locator('.hero')).toHaveCount(0)
  await expect(page.locator('.adm-planes')).toHaveCount(0) // sin sesión no hay lista

  // Sin sesión no se entra. Cuál de los dos carteles aparece depende de si el entorno
  // tiene credenciales de Supabase (local sí, CI no), así que se acepta cualquiera:
  // lo que importa es que NO se vea la lista de planes.
  await expect(page.locator('.adm-vacio h2')).toHaveText(
    /Entrá con tu cuenta de administración|Sin backend configurado/,
  )

  // y se vuelve a la app del alumno
  await page.getByRole('button', { name: /Volver a la app/ }).click()
  await expect(page.locator('.hero')).toBeVisible()
  await expect(page.locator('.adm-head')).toHaveCount(0)
})

test('un plan bajado del backend (caché) reemplaza al del bundle', async ({ page }) => {
  // ADR-11: la app arranca con lo que haya en el caché de planes, y solo cae al bundle
  // si no hay o si está roto. Acá se siembra un caché con UN plan inventado (que no
  // existe en el repo) y se verifica que la app entera se dibuja con ESE plan.
  await page.addInitScript(() => {
    localStorage.setItem(
      'cmf-planes-cache',
      JSON.stringify({
        v: 1,
        at: new Date().toISOString(),
        universidades: [{ id: 'uade', nombre: 'UADE' }],
        planes: [
          {
            id: 'uade-ing-informatica', // mismo id: es el plan activo sembrado en beforeEach
            universidad: 'uade',
            codigo: '9999',
            anio: 2026,
            carrera: 'Carrera Del Backend',
            materias: [
              { cod: 'Z.1', nom: 'Materia Del Backend', anio: 1, cuatri: 1 },
              { cod: 'Z.2', nom: 'Otra Del Backend', anio: 1, cuatri: 2 },
            ],
            correlativas: [{ cod: 'Z.2', requiere: 'Z.1' }],
            titulos: [{ nombre: 'Título Del Backend', hastaAnio: 1 }],
          },
        ],
      }),
    )
  })
  await page.reload()

  await expect(page.locator('.head .sub')).toContainText('Carrera Del Backend')
  await expect(page.locator('.hero-tit')).toHaveText('Tu carrera: 2 materias') // no las 52 del bundle
  await expect(page.locator('#plan')).toContainText('Materia Del Backend')

  // y un caché ROTO (correlativa a una materia que no existe) se descarta: vuelve el bundle
  await page.addInitScript(() => {
    const raw = localStorage.getItem('cmf-planes-cache')!
    const c = JSON.parse(raw)
    c.planes[0].correlativas = [{ cod: 'Z.2', requiere: 'NO_EXISTE' }]
    localStorage.setItem('cmf-planes-cache', JSON.stringify(c))
  })
  await page.reload()

  // el total del plan vive en el titular del hero
  await expect(page.locator('.hero-tit')).toHaveText('Tu carrera: 52 materias')
  await expect(page.locator('#plan')).toContainText('Fundamentos de Informática')
})

test('el link de una página de carrera (?carrera=) abre la app en esa carrera, solo la primera vez', async ({
  page,
}) => {
  // primera vez: sin carrera guardada → queda la del link, y el parámetro se va de la barra
  await page.evaluate(() => localStorage.removeItem('cmf-plan-activo'))
  await page.goto('/?carrera=uade-tec-desarrollo-software')
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('cmf-plan-activo')))
    .toBe('uade-tec-desarrollo-software')
  expect(new URL(page.url()).search).toBe('')

  // ya tiene carrera: el link no se la cambia
  await page.goto('/?carrera=uade-ing-informatica')
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('cmf-plan-activo')))
    .toBe('uade-tec-desarrollo-software')

  // un id que no existe no rompe nada
  await page.evaluate(() => localStorage.removeItem('cmf-plan-activo'))
  await page.goto('/?carrera=no-existe')
  expect(await page.evaluate(() => localStorage.getItem('cmf-plan-activo'))).toBeNull()
})

test('Apariencia: el tema se elige en su hoja, se guarda en el aparato y abre sin destello', async ({
  page,
}) => {
  const raiz = page.locator('html')
  const hoja = page.getByRole('dialog', { name: 'Apariencia' })
  const abrir = async () => {
    await page.getByRole('button', { name: 'Opciones' }).click()
    await page.getByRole('menuitem', { name: /Apariencia/ }).click()
    await expect(hoja).toBeVisible()
  }
  // Playwright abre en claro: Automático → la clara
  await expect(raiz).not.toHaveAttribute('data-oscuro')

  // la fila del menú dice lo elegido; abrirla cierra el menú y abre la hoja
  await page.getByRole('button', { name: 'Opciones' }).click()
  await expect(page.getByRole('menuitem', { name: /Apariencia/ })).toContainText('Automático')
  await page.getByRole('menuitem', { name: /Apariencia/ }).click()
  await expect(page.locator('.menu')).toBeHidden()
  await expect(hoja.getByRole('radio', { name: /Automático/ })).toBeFocused()

  await hoja.getByRole('radio', { name: /Oscuro/ }).click()
  await expect(raiz).toHaveAttribute('data-oscuro', 'cafe') // Café es el de por defecto
  await hoja.getByRole('radio', { name: 'Marino' }).click()
  await expect(raiz).toHaveAttribute('data-oscuro', 'marino')
  // elegir no cierra la hoja (el cambio se ve atrás) y la barra del celu acompaña
  await expect(hoja).toBeVisible()
  await expect(hoja.getByRole('radio', { name: 'Marino' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0f1322')
  // con el teclado: las flechas eligen dentro del grupo, Escape cierra y el foco vuelve al ☰
  await page.keyboard.press('ArrowLeft')
  await expect(raiz).toHaveAttribute('data-oscuro', 'grafito')
  await page.keyboard.press('Escape')
  await expect(hoja).toBeHidden()
  await expect(page.getByRole('button', { name: 'Opciones' })).toBeFocused()

  // al volver a abrir, el <head> ya lo pone ANTES de que cargue React
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      ;(window as unknown as { temprano: string }).temprano = document.documentElement.dataset.oscuro ?? ''
    })
  })
  await page.reload()
  expect(await page.evaluate(() => (window as unknown as { temprano: string }).temprano)).toBe('grafito')

  // Claro manda aunque el sistema esté en oscuro
  await page.emulateMedia({ colorScheme: 'dark' })
  await abrir()
  await hoja.getByRole('radio', { name: /Claro/ }).click()
  await expect(raiz).not.toHaveAttribute('data-oscuro')
  await expect(hoja).toContainText('se usa cuando está oscuro')
  // y Automático sigue al sistema
  await hoja.getByRole('radio', { name: /Automático/ }).click()
  await expect(raiz).toHaveAttribute('data-oscuro', 'grafito')
  // tocar afuera cierra
  await page.mouse.click(5, 5)
  await expect(hoja).toBeHidden()
})
