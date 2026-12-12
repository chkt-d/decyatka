import { createHash } from 'node:crypto'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFile, readFile, readdir, writeFile } from 'node:fs/promises'

const root = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('./worker.js', import.meta.url), 'utf8')
await copyFile(new URL('../node_modules/@fontsource-variable/nunito/LICENSE', import.meta.url),
  new URL('Nunito-OFL.txt', root))
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => relative(fileURLToPath(root), join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort()

const hash = createHash('sha256').update(template)
for (const path of files) hash.update(path).update(await readFile(new URL(path, root)))
const worker = template.replace('__VERSION__', hash.digest('hex').slice(0, 16))
  .replace('__ASSETS__', JSON.stringify(files))
await writeFile(new URL('sw.js', root), worker)
console.log('Offline cache: ' + files.length + ' files')
