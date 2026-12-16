/* MyFinance PWA shell cache.
 * Only same-origin static assets are cached. Supabase requests are cross-origin
 * and always stay on the network, so private financial data is never written to
 * the service-worker caches.
 */
const CACHE = 'myfinance-shell-v7'
const CORE = [
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Never cache Supabase REST/Auth/Storage API traffic. When this PWA is hosted
  // on the Supabase project domain, those endpoints share the origin with us.
  const scopePath = new URL(self.registration.scope).pathname
  if (!url.pathname.startsWith(scopePath)) return

  if (request.mode === 'navigate') {
    // Cache-first: an installed PWA must open even when the host is offline.
    // The service-worker update check (and cache version bump) handles shell
    // upgrades when a new build is available.
    event.respondWith(
      caches.match('./index.html').then((cached) => {
        if (cached) return cached
        return fetch(request)
          .then((response) => {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {})
            return response
          })
          .catch(() => caches.match('./'))
      })
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
        }
        return response
      })
    }),
  )
})
