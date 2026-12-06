// Service worker mínimo: deja la app "instalable" y con un offline básico.
// Estrategia deliberada:
//   - Navegación (HTML): RED PRIMERO, PERO CON PACIENCIA LIMITADA. Si la red contesta
//     en menos de ESPERA_MS, abre la versión de la red (la última publicada); si no,
//     abre la copia guardada y la de la red, cuando llegue, queda para la próxima.
//     Antes era red primero a secas: con la app entera ya guardada en el teléfono,
//     cada apertura esperaba igual a que la red devolviera el HTML, y con señal floja
//     eso era todo lo que tardaba en abrir (6-dic: "tarda mucho en abrirse en el celu";
//     medido: con el HTML demorado 3 s, el tablero aparecía a los 3,4 s cada vez).
//   - Assets hasheados de Vite: CACHE PRIMERO → carga instantánea y offline.
//
// El nombre del caché se sube cuando cambia algo que NO lleva hash en el nombre: los
// íconos, el favicon y la imagen de compartir se sirven "caché primero", así que con el
// mismo nombre un dispositivo que ya los tiene no los vuelve a pedir nunca. v2 = el
// ícono nuevo (16-nov). v3 (6-dic) = el manifest con el nombre sin signos (Windows
// borra el "?" del acceso directo y quedaba "¿Cuánto me falta") y la imagen de
// compartir con la identidad original. Al activarse, el worker borra el caché viejo.
const CACHE = 'cmf-v3'

/** Cuánto se le espera a la red antes de abrir lo guardado. Con buena señal el HTML
 *  llega en 100–400 ms, así que lo normal sigue siendo abrir la versión más nueva. */
const ESPERA_MS = 1000

// Al instalarse ya guarda la página: si no, la primera apertura con señal floja
// todavía no tendría nada guardado que mostrar y esperaría a la red igual.
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.add('./'))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  if (new URL(req.url).origin !== self.location.origin) return

  // HTML: la red si contesta a tiempo; si no, lo guardado (y la red queda para la próxima).
  if (req.mode === 'navigate') {
    const deRed = fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy))
      }
      return res
    })
    // que la descarga termine (y se guarde) aunque se haya abierto lo guardado
    e.waitUntil(deRed.catch(() => {}))
    const guardado = () => caches.match(req).then((r) => r || caches.match('./'))
    const tarde = new Promise((ok) => setTimeout(ok, ESPERA_MS)).then(guardado)
    e.respondWith(
      Promise.race([deRed, tarde.then((r) => r || deRed)])
        // sin red: lo guardado; y si no hay nada guardado, el error de la red
        .catch(() => guardado().then((r) => r || deRed)),
    )
    return
  }

  // Assets: cache primero, red de respaldo (y guarda para la próxima).
  e.respondWith(
    caches.match(req).then(
      (cached) =>
        cached ||
        fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        }),
    ),
  )
})
