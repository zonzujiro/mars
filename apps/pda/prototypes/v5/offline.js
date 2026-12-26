self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((cache) => cache.addAll(files))
      .then(() => self.skipWaiting())
  )
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('mars-v5-') && k !== key).map((k) => caches.delete(k)))
      )
      .then(() => clients.claim())
  )
self.onfetch = (e) => {
  const u = new URL(e.request.url)
  if (u.origin !== location.origin || e.request.method !== 'GET' || !files.includes(u.pathname)) return
  e.respondWith(fetch(e.request).catch(async () => (await caches.open(key)).match(u.pathname)))
}
