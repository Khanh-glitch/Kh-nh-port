#!/usr/bin/env node
/**
 * The deployed page must not need a CDN to start.
 *
 * "web load lâu quá" was sixteen packages fetched from esm.sh on every cold
 * load, with a 12 s watchdog before a mirror and 30 s before giving up. The
 * stack now ships in `vendor/`, built by `scripts/build-vendor.mjs`, and the
 * loader tries it first. This test holds that shape: the map exists, every file
 * it names is on disk, no vendored file reaches back out to the network, and
 * the local source is still first in the fallback chain.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'

const html = readFileSync('index.html', 'utf8')

const block = /<script id="orbita-vendor-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)
assert.ok(block, 'index.html has no orbita-vendor-map — the page is back on the CDN')

const map = JSON.parse(block[1])
const REQUIRED = ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing', 'zustand']
for (const spec of REQUIRED) {
  assert.ok(map[spec], `vendor map is missing ${spec}`)
  assert.match(map[spec], /^\.\/vendor\/[\w.-]+\.js$/, `${spec} does not point into vendor/`)
  const file = map[spec].replace('./', '')
  assert.ok(existsSync(file), `${file} is missing — the importmap points at nothing`)
  assert.ok(statSync(file).size > 0, `${file} is empty`)
}

// A vendored file that imports a bare specifier would go back to the CDN and
// reintroduce the delay it was built to remove.
for (const name of readdirSync('vendor')) {
  if (!name.endsWith('.js')) continue
  const code = readFileSync('vendor/' + name, 'utf8')
  assert.doesNotMatch(code, /https?:\/\/esm\.sh|https?:\/\/esm\.run|https?:\/\/cdn\.esm\.sh/, `vendor/${name} still reaches esm.sh`)
  // Anchored at a statement boundary: prose such as "imported from 'zustand'"
  // inside an error message is not an import.
  const bare = [...code.matchAll(/(?:^|[;}])\s*(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']/g)]
    .map((m) => m[1])
    .filter((spec) => !spec.startsWith('.') && !spec.startsWith('/') && !spec.startsWith('data:'))
  assert.deepEqual(bare, [], `vendor/${name} imports bare specs: ${bare.join(', ')}`)
}

// The local source is tried first; the mirrors stay as the fallback they were.
const sources = /const sources = \[(.*?)\]/.exec(html)
assert.ok(sources, 'loader has no source list')
assert.match(sources[1], /"prefix":"__local__"/, 'the local source is not in the chain')
assert.ok(sources[1].indexOf('__local__') < sources[1].indexOf('esm.sh'), 'the CDN is still tried before the local files')
assert.match(html, /base === '__local__' && vendorMap/, 'buildImportMap does not serve the local map')

// Every bare specifier the island's own modules import must be covered by the
// local map, or the page silently falls back to the CDN for that one package.
const moduleBlock = /<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)
assert.ok(moduleBlock, 'the island module map is gone')
const modules = JSON.parse(moduleBlock[1])
const wanted = new Set()
for (const [id, value] of Object.entries(modules)) {
  if (!id.startsWith('orbita/')) continue
  if (!value.startsWith('data:text/javascript;base64,')) continue
  const code = Buffer.from(value.split(',')[1], 'base64').toString('utf8')
  for (const m of code.matchAll(/(?:^|[;}])\s*(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']/g)) {
    const spec = m[1]
    if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('data:')) continue
    if (spec.startsWith('orbita/')) continue
    wanted.add(spec)
  }
}
assert.ok(wanted.size >= 8, 'the sweep found almost no imports — it is not reading the modules')
const uncovered = [...wanted].filter((spec) => !map[spec])
assert.deepEqual(uncovered, [], `the island imports these from the CDN: ${uncovered.join(', ')}`)

// And the first-paint HX-9 cockpit must also resolve its third-party packages
// from local vendor/, never from esm.sh.
const shipHtml = readFileSync('assets/immersive/index.html', 'utf8')
const shipMapMatch = /<script type="importmap">([\s\S]*?)<\/script>/i.exec(shipHtml)
assert.ok(shipMapMatch, 'assets/immersive/index.html has no importmap')
const shipImports = JSON.parse(shipMapMatch[1]).imports
const shipWanted = new Set()
for (const [id, value] of Object.entries(shipImports)) {
  if (!id.startsWith('ship/')) {
    assert.doesNotMatch(value, /https?:\/\/esm\.sh|https?:\/\/esm\.run|https?:\/\/cdn\.esm\.sh/, `HX-9 import ${id} still reaches esm.sh`)
    assert.match(value, /^\.\.\/\.\.\/vendor\/[\w.-]+\.js$/, `HX-9 import ${id} does not point into ../../vendor/`)
    const file = value.replace('../../', '')
    assert.ok(existsSync(file), `${file} is missing for HX-9 import ${id}`)
    assert.ok(statSync(file).size > 0, `${file} is empty`)
    continue
  }
  if (!value.startsWith('data:text/javascript;base64,')) continue
  const code = Buffer.from(value.split(',')[1], 'base64').toString('utf8')
  for (const m of code.matchAll(/(?:^|[;}])\s*(?:import|export)\s[^'"`;]*?from\s*["']([^"']+)["']/g)) {
    const spec = m[1]
    if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('data:')) continue
    if (spec.startsWith('ship/')) continue
    shipWanted.add(spec)
  }
}
for (const spec of shipWanted) {
  assert.ok(shipImports[spec], `HX-9 imports ${spec} without an importmap entry`)
  assert.match(shipImports[spec], /^\.\.\/\.\.\/vendor\/[\w.-]+\.js$/, `HX-9 import ${spec} is not vendored`)
}

// And the page still publishes it.
assert.match(readFileSync('scripts/build-pages.mjs', 'utf8'), /join\(root, 'vendor'\)/, 'build-pages does not deploy vendor/')

console.log('HX9_STANDALONE_VENDOR_PASS')
