#!/usr/bin/env node
/**
 * The page boots.
 *
 * A black screen once came from this exact file: the local-vendor change made
 * `sources` read `vendorMap` before that `const` was initialised, so the loader
 * threw a ReferenceError before it built any importmap and the visitor was left
 * on the loading overlay forever. Nothing caught it — the vendor map was valid,
 * the files were all on disk, and every other test passed.
 *
 * So this test runs the real inline loader from `index.html` inside a VM with a
 * stub DOM, and asks only one question: does it reach the point of injecting an
 * importmap, and does that map carry the island entry and the local stack?
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const html = readFileSync('index.html', 'utf8')

// The loader is the largest inline classic script; the JSON blocks are typed.
const scripts = [...html.matchAll(/<script(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
assert.ok(scripts.length, 'index.html has no inline script')
const loader = scripts.reduce((a, b) => (a.length > b.length ? a : b))
assert.match(loader, /buildImportMap/, 'the extracted script is not the loader')

const moduleMapRaw = /<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)?.[1]
assert.ok(moduleMapRaw, 'no embedded module map')

const created = []
const element = (id = '') => {
  const el = {
    id,
    textContent: '',
    className: '',
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) { created.push(child); return child },
    remove() {},
    setAttribute(name, value) { el[name] = value },
    getAttribute: () => null,
    focus() {},
    querySelector: () => null,
  }
  return el
}

const byId = new Map()
byId.set('orbita-embedded-map', Object.assign(element('orbita-embedded-map'), { textContent: moduleMapRaw }))
const vendorRaw = /<script id="orbita-vendor-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)?.[1]
if (vendorRaw) byId.set('orbita-vendor-map', Object.assign(element('orbita-vendor-map'), { textContent: vendorRaw }))
for (const id of ['orbita-status', 'orbita-detail', 'orbita-loading', 'orbita-error', 'orbita-errbox', 'orbita-retry', 'orbita-copy', 'root']) {
  byId.set(id, element(id))
}

const head = element('head')
const sandbox = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  requestAnimationFrame: () => 0,
  location: { href: 'http://localhost/', replace() {}, search: '' },
  URL,
  URLSearchParams,
  JSON,
  Object,
  Error,
  Promise,
  document: {
    getElementById: (id) => byId.get(id) ?? null,
    createElement: (tag) => element(tag),
    head,
    body: element('body'),
    documentElement: element('html'),
    addEventListener() {},
    querySelector: () => null,
  },
  window: {
    addEventListener() {},
    location: { href: 'http://localhost/' },
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  },
  navigator: { userAgent: 'node' },
}
sandbox.globalThis = sandbox
sandbox.self = sandbox.window

let thrown = null
try {
  vm.runInNewContext(loader, sandbox, { filename: 'index.html:loader', timeout: 5000 })
} catch (error) {
  thrown = error
}
assert.equal(thrown, null, 'the loader throws before it can boot the page: ' + (thrown && thrown.message))

// It has to have injected an importmap that carries both halves of the graph.
const maps = created.filter((el) => el.type === 'importmap' || /importmap/i.test(String(el.type ?? '')))
assert.ok(maps.length, 'the loader never injected an importmap — the page would stay black')
const resolved = JSON.parse(maps[0].textContent).imports
assert.ok(resolved['orbita/App'], 'the importmap has no island entry')
assert.ok(resolved.react && resolved.three, 'the importmap has no framework packages')
if (vendorRaw) {
  assert.match(resolved.react, /^\.\/vendor\//, 'react still resolves off-origin although vendor/ exists')
  assert.match(resolved.three, /^\.\/vendor\//, 'three still resolves off-origin although vendor/ exists')
}

console.log('HX9_STANDALONE_BOOT_PASS')
