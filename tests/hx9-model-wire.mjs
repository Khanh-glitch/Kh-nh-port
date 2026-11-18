import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, readFileSync} from 'node:fs'
import {gunzipSync, gzipSync} from 'node:zlib'

// The two minutes were not the island's own artwork: the deployed cockpit was
// downloading 51.49 MiB of raw GLB because nothing ever read the gzip sidecars
// the deploy build had been writing next to them. This test locks both ends of
// that contract, so the sidecars cannot quietly become decoration again.
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex')
const NAMES = ['seat', 'dashboard', 'controls', 'structure', 'shell', 'glass']

// ── the reader ─────────────────────────────────────────────────────────────
const scene = readFileSync('assets/immersive/src/SpaceScene.js', 'utf8')
assert.match(scene, /document\.querySelector\('meta\[name="orbita-glb-gzip"\]'\)/,
  'cockpit must read the sidecar list from the deploy meta tag')
assert.match(scene, /'\.glb' \+ \(gzipped \? '\.gz' : ''\)/,
  'cockpit must prefer the sidecar and fall back to the raw GLB')
assert.match(scene, /new DecompressionStream\('gzip'\)/, 'cockpit must inflate the sidecar')
assert.match(scene, /if \(!gzipped \|\| !response\.body\) return response\.arrayBuffer\(\)/,
  'a host without sidecars or DecompressionStream must still work')

// ── the shipped copy ───────────────────────────────────────────────────────
const shipHtml = readFileSync('assets/immersive/index.html', 'utf8')
const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(shipHtml)
assert.ok(map, 'cockpit import map missing')
const imports = JSON.parse(map[1]).imports
const embeddedScene = Buffer.from(imports['ship/components/SpaceScene'].split(',')[1], 'base64').toString('utf8')
assert.ok(embeddedScene.includes("new DecompressionStream('gzip')"),
  'the published cockpit still embeds the old reader: run scripts/sync-hx9-runtime.mjs')

// ── the writer ─────────────────────────────────────────────────────────────
const build = readFileSync('scripts/build-pages.mjs', 'utf8')
assert.match(build, /<meta name="orbita-glb-gzip" content="/,
  'deploy build must name the sidecars in the same meta the cockpit reads')
assert.match(build, /createGzip\(\{level:9\}\)/, 'sidecars must be real gzip')
assert.match(build, /\/assets\/immersive\/model\/\*\.glb\.gz\\n  Content-Type: application\/gzip/,
  'sidecars must be served as gzip, not sniffed')

// ── losslessness ───────────────────────────────────────────────────────────
// A sidecar that does not inflate back to the identical GLB would silently
// corrupt a model, so compare bytes whenever a deploy build is on disk.
if (existsSync('dist-pages/assets/immersive/model/seat.glb.gz')) {
  let raw = 0
  let wire = 0
  for (const name of NAMES) {
    const plain = readFileSync(`assets/immersive/model/${name}.glb`)
    const zipped = readFileSync(`dist-pages/assets/immersive/model/${name}.glb.gz`)
    assert.equal(sha(gunzipSync(zipped)), sha(plain), name + ' sidecar is not byte-identical')
    raw += plain.length
    wire += zipped.length
  }
  assert.ok(wire / raw < 0.3, 'sidecars must cut the model wire by at least 70%')
} else {
  const plain = readFileSync('assets/immersive/model/glass.glb')
  assert.equal(sha(gunzipSync(gzipSync(plain, {level: 9}))), sha(plain), 'gzip round-trip')
}
console.log('HX9_MODEL_WIRE_PASS')
