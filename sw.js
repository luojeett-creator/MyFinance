/* MyFinance PWA shell cache.
 * Only same-origin static assets are cached. Supabase requests are cross-origin
 * and always stay on the network, so private financial data is never written to
 * the service-worker caches.
 */
const CACHE = 'myfinance-shell-v16'
const CACHE_PREFIX = 'myfinance-shell-'
const CORE = [
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/apps/alipay.png',
  './icons/apps/wechat.png',
  './icons/apps/icbc.png',
  './icons/apps/abc.png',
  './guide/ios-share-shortcut.webp',
  './guide/ios-automation-entry.webp',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const previousShellCaches = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
    await Promise.all(previousShellCaches.map((key) => caches.delete(key)))
    await self.clients.claim()
    if (previousShellCaches.length === 0) return
    // The old v8 shell has no "controllerchange" listener. Navigate open
    // windows once after replacing an older shell so a long-lived installed
    // PWA cannot stay stuck on the previous page and assets.
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    await Promise.all(windowClients.map((client) => {
      if (!client.url.startsWith(self.registration.scope)) return Promise.resolve()
      return client.navigate(client.url).catch(() => undefined)
    }))
  })())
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

// Web Push ----------------------------------------------------------------
// Notifications are sent by the Supabase notification-worker after it has
// processed a queued bank/payment notification. This handler runs even when
// the PWA window is closed.

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    if (event.data) payload = event.data.json()
  } catch {
    payload = { title: 'MyFinance', body: event.data ? event.data.text() : '有新的通知' }
  }
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'MyFinance'
  const body = typeof payload.body === 'string' ? payload.body : '有新的财务通知'
  const url = typeof payload.url === 'string' ? payload.url : './#/home'
  const options = {
    body,
    icon: new URL('icons/icon-192.png', self.registration.scope).href,
    badge: new URL('icons/icon-192.png', self.registration.scope).href,
    data: {
      url,
      ...(payload.data && typeof payload.data === 'object' ? payload.data : {}),
    },
  }
  if (typeof payload.tag === 'string' && payload.tag) {
    options.tag = payload.tag
    options.renotify = true
  }
  if (payload.data && payload.data.kind === 'bank_income') {
    // Keep the bank-income confirmation visible until the user acts on it on
    // browsers that support requireInteraction (iOS may ignore this hint).
    options.requireInteraction = true
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(
    (event.notification.data && event.notification.data.url) || './#/home',
    self.registration.scope,
  ).href
  event.waitUntil((async () => {
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const matching = windowClients.find((client) => client.url.startsWith(self.registration.scope))
    if (matching) {
      if (matching.url !== target && typeof matching.navigate === 'function') {
        try {
          await matching.navigate(target)
        } catch {
          // Navigating an existing PWA can fail if it is being destroyed; focus
          // the existing window rather than opening a second copy.
        }
      }
      await matching.focus()
      return
    }
    await self.clients.openWindow(target)
  })())
})
