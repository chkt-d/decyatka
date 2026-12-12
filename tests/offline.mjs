import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'

const dist = new URL('../dist/', import.meta.url)
const scope = 'https://example.test/games/desyatka/'
const url = path => new URL(path, scope).href

test('built service worker serves a Pages subdirectory with no network', async () => {
  const handlers = {}
  const previous = 'desyatka:' + scope + ':old'
  const other = 'desyatka:https://example.test/other/:old'
  const names = new Set([previous, other])
  const cached = new Map()
  const cache = {
    async addAll(requests) {
      for (const request of requests) {
        assert.ok(request.url.startsWith(scope))
        const data = await readFile(new URL(request.url.slice(scope.length), dist))
        cached.set(request.url, data)
      }
    },
    async match(key) { return cached.get(key) },
  }
  const caches = {
    async open(name) { names.add(name); return cache },
    async delete(name) { names.delete(name) },
    async keys() { return [...names] },
  }
  const self = {
    registration: { scope },
    clients: { claim() {} },
    addEventListener(name, fn) { handlers[name] = fn },
  }
  const worker = await readFile(new URL('sw.js', dist), 'utf8')
  runInNewContext(worker, {
    self, caches, URL, Request,
    fetch() { throw new Error('unexpected network request') },
  })
  let pending
  for (const name of ['install', 'activate']) {
    handlers[name]({ waitUntil(task) { pending = task } })
    await pending
  }
  assert.ok(names.has(other))
  assert.ok(!names.has(previous))
  async function offline(path) {
    let reply
    handlers.fetch({ request: new Request(url(path)), respondWith(task) { reply = task } })
    assert.ok(reply, path)
    return (await reply).toString()
  }
  const home = await offline('./?source=home')
  assert.equal(home, await offline('index.html'))
  assert.match(home, /Десятка/)
  for (const file of await readdir(dist, { recursive: true })) {
    if (file !== 'sw.js' && file !== 'assets') assert.ok((await offline(file.replaceAll('\\', '/'))).length)
  }
  for (const match of home.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const body = await offline(match[1])
    if (match[1].endsWith('.css')) {
      for (const asset of body.matchAll(/url\(["']?([^)"']+)/g)) {
        await offline(new URL(asset[1], url(match[1])).href)
      }
    }
  }
  const manifest = JSON.parse(await offline('manifest.webmanifest'))
  assert.equal(url(manifest.scope), scope)
  assert.equal(await offline(manifest.start_url), home)
  for (const icon of manifest.icons) await offline(icon.src)
})
