// The build inserts the file list and a digest of all assets and this template.
const scope = self.registration.scope
const prefix = 'desyatka:' + scope + ':'
const version = prefix + '__VERSION__'
const assets = __ASSETS__.map(path => new URL(path, scope).href)

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))))
})

// Let the previous version finish serving its tabs before deleting its assets.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== version).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  url.search = ''
  const key = url.href === scope ? new URL('index.html', scope).href : url.href
  if (!assets.includes(key)) return
  event.respondWith((async () => {
    const cache = await caches.open(version)
    const response = await cache.match(key)
    if (response) return response
    const fresh = await fetch(request)
    if (fresh.ok) await cache.put(key, fresh.clone())
    return fresh
  })())
})
