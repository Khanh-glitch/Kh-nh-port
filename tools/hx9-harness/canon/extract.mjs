/**
 * Extract the DEPLOYED HX-9 source modules out of the published standalone
 * cockpit HTML.
 *
 * Why this exists: the published `assets/immersive/index.html` carries a newer
 * HX-9 (assembly cinematic, real cockpit screens, steer/dock camera) than the
 * human-readable `source/immersive/src` tree. The publish script compiles that
 * older tree and would therefore ship the *previous* cockpit over the current
 * one. That is how two earlier performance rounds replaced HX-9 instead of
 * optimising it.
 *
 * The deployed bytes are the canonical source. This script materialises them as
 * text so they can be read, diffed and edited — and `repack.mjs` puts them back
 * byte-faithfully after a compile.
 *
 * Usage: node canon/extract.mjs [--out=dir]
 */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, resolve} from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')
const SHIP = resolve(ROOT, 'assets/immersive/index.html')
const out = resolve(process.argv.find(a => a.startsWith('--out='))?.slice(6) ||
  resolve(import.meta.dirname, 'ship'))

const html = readFileSync(SHIP, 'utf8')
const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1]).imports

const written = []
for (const [key, value] of Object.entries(map)) {
  if (!key.startsWith('ship/') || !value.startsWith('data:')) continue
  const mod = key.slice('ship/'.length)
  const js = Buffer.from(value.split(',')[1], 'base64').toString('utf8')
  const file = resolve(out, mod + '.js')
  mkdirSync(dirname(file), {recursive: true})
  writeFileSync(file, js)
  written.push({mod, bytes: js.length})
}
writeFileSync(resolve(out, 'index.json'), JSON.stringify({source: 'assets/immersive/index.html', modules: written}, null, 2) + '\n')
console.log('extracted', written.length, 'modules ->', out)
for (const w of written) console.log(' ', w.mod.padEnd(26), w.bytes)
