// Serve a cached shell during a network outage. Wallets and rounds always use the network.
const CACHE = 'eat-arcade-shell-v1'
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const response = await fetch('/', { cache: 'reload' })
      if (!response.ok) throw new Error('Shell unavailable')
      await cache.put('/', response.clone())
      const html = await response.text()
      const bundle = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1])
      await cache.addAll([
        ...new Set([
          ...bundle,
          '/icon.svg',
          '/manifest.webmanifest',
          '/art/highland-flight-hero.webp',
          '/art/covers/crash.webp',
          '/fonts/dm-sans.woff2',
          '/fonts/barlow-condensed-800-italic.woff2',
        ]),
      ])
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('eat-arcade-shell-') && key !== CACHE) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url)
  if (
    request.method !== 'GET' ||
    url.origin !== location.origin ||
    /^\/(api|ws)(\/|$)/.test(url.pathname)
  )
    return
  if (request.mode === 'navigate') {
    const entry = url.pathname.startsWith('/cover-art') ? '/cover-art/' : '/'
    if (url.pathname !== '/' && url.pathname !== '/index.html' && entry !== '/cover-art/') return
    event.respondWith(
      (async () => {
        try {
          const r = await fetch(request)
          if (r.ok) {
            const c = await caches.open(CACHE)
            await c.put(entry, r.clone())
          }
          return r
        } catch {
          return (await caches.match(entry)) || Response.error()
        }
      })(),
    )
    return
  }
  if (!/^\/(assets|art|fonts)\//.test(url.pathname)) return
  event.respondWith(
    (async () => {
      const hit = await caches.match(request)
      if (hit) return hit
      const response = await fetch(request)
      if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
      return response
    })(),
  )
})
