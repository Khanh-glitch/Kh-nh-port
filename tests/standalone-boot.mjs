#!/usr/bin/env node
/**
 * The page boots — and when it cannot, the reader still gets the portfolio.
 *
 * Two failures taught this test what to ask. First a ReferenceError: `sources`
 * read `vendorMap` before that `const` existed, the boot script died, and the
 * visitor got a black page (tests/standalone-vendor.mjs was happy — the map was
 * perfectly valid). Then a broken vendor export threw during module
 * instantiation and the visitor got a full-screen "Không thể khởi động 3D"
 * instead of a portfolio.
 *
 * So this runs the real inline loader from `index.html` inside a VM with a stub
 * DOM and asks three things:
 *
 *   1. does it reach the point of injecting an importmap with the island entry
 *      and the local 3D stack;
 *   2. does the static fallback content exist in the HTML at all (it must work
 *      with JavaScript off);
 *   3. when the boot fails, does the reader keep that content, or does the page
 *      get taken over by an error screen?
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')

// ── the copy a visitor sees without any 3D, or without any JavaScript ──────
const fallback = /<section id="orbita-fallback"[\s\S]*?<\/section>/.exec(html)
assert.ok(fallback, 'index.html has no static fallback section: a failed boot would show nothing')
assert.match(fallback[0], /LÊ QUỐC KHÁNH/, 'the fallback does not name the person')
assert.match(fallback[0], /mencan308@gmail\.com/, 'the fallback has no address to write to')
assert.ok(
  (fallback[0].match(/<article class="of-card">/g) ?? []).length >= 6,
  'the fallback carries fewer than six bodies of work',
)

// ── the loader, executed ───────────────────────────────────────────────────
const scripts = [...html.matchAll(/<script(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
assert.ok(scripts.length, 'index.html has no inline script')
const loader = scripts.reduce((a, b) => (a.length > b.length ? a : b))
assert.match(loader, /buildImportMap/, 'the extracted script is not the loader')

const moduleMapRaw = /<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)?.[1]
assert.ok(moduleMapRaw, 'no embedded module map')
const vendorRaw = /<script id="orbita-vendor-map" type="application\/json">([\s\S]*?)<\/script>/.exec(html)?.[1]

// reset per boot: the sandbox is built twice below (normal path, broken path)
let created = []
const element = (id = '') => {
  const classes = new Set()
  const el = {
    id,
    hidden: false,
    textContent: '',
    className: '',
    type: '',
    style: {},
    dataset: {},
    parentNode: null,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
      toggle: (c) => (classes.has(c) ? classes.delete(c) : classes.add(c)),
    },
    hasClass: (c) => classes.has(c),
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) { created.push(child); child.parentNode = el; return child },
    removeChild(child) { child.parentNode = null; return child },
    remove() {},
    setAttribute(name, value) { el[name] = value },
    getAttribute: () => null,
    focus() {},
    querySelector: () => null,
  }
  return el
}

const boot = () => {
created = []
const reloads = []
const timers = []
const byId = new Map()
byId.set('orbita-embedded-map', Object.assign(element('orbita-embedded-map'), { textContent: moduleMapRaw }))
if (vendorRaw) byId.set('orbita-vendor-map', Object.assign(element('orbita-vendor-map'), { textContent: vendorRaw }))
for (const id of [
  'orbita-status', 'orbita-detail', 'orbita-loading', 'orbita-error', 'orbita-errbox',
  'orbita-retry', 'orbita-copy', 'root', 'orbita-fallback', 'orbita-fallback-note',
  'orbita-fallback-error', 'orbita-fallback-copy', 'orbita-fallback-retry',
]) {
  byId.set(id, element(id))
}
byId.set('root', Object.assign(element('root'), { querySelector: () => null }))
// The markup ships the note hidden; the stub has to start from that state or
// the "still hidden until something fails" assertion proves nothing.
assert.match(html, /<div id="orbita-fallback-note" hidden>/, 'the failure note is not hidden in the markup')
byId.set('orbita-fallback-note', Object.assign(element('orbita-fallback-note'), { hidden: true }))

const body = element('body')
const sandbox = {
  // The failure path logs loudly on purpose; the test drives it deliberately.
  console: { log: console.log, warn: () => {}, error: () => {} },
  // Queued, not dropped: the loader's fallback hop lives in a setTimeout, and a
  // stub that swallowed it would make the "does not hop to a CDN" test vacuous.
  setTimeout: (fn) => timers.push(fn),
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  requestAnimationFrame: () => 0,
  location: { href: 'http://localhost/', replace: (u) => reloads.push(u), reload: () => reloads.push('reload'), search: '' },
  performance: { now: () => 0 },
  URL,
  URLSearchParams,
  JSON,
  Object,
  Error,
  Promise,
  document: {
    getElementById: (id) => byId.get(id) ?? null,
    createElement: (tag) => element(tag),
    head: element('head'),
    body,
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
const flush = () => { const queued = timers.splice(0); for (const fn of queued) fn() }
return { sandbox, byId, created, body, reloads, timers, flush, thrown }
}

const first = boot()
assert.equal(first.thrown, null, 'the loader throws before it can boot the page: ' + (first.thrown && first.thrown.message))
const { sandbox, byId, body, reloads } = first

// It has to have injected an importmap that carries both halves of the graph.
const maps = created.filter((el) => el.type === 'importmap')
assert.ok(maps.length, 'the loader never injected an importmap — the page would stay black')
const resolved = JSON.parse(maps[0].textContent).imports
assert.ok(resolved['orbita/App'], 'the importmap has no island entry')
assert.ok(resolved.react && resolved.three, 'the importmap has no framework packages')
if (vendorRaw) {
  assert.match(resolved.react, /^\.\/vendor\//, 'react still resolves off-origin although vendor/ exists')
  assert.match(resolved.three, /^\.\/vendor\//, 'three still resolves off-origin although vendor/ exists')
}

// ── nothing of the fallback is on the loading path ─────────────────────────
assert.match(
  html,
  /#orbita-fallback\{display:none;/,
  'the fallback is shown by default — a normal load would flash the CV',
)
assert.match(
  html,
  /body\.orbita-basic-portfolio #orbita-fallback\{display:block\}/,
  'Explicit recovery must still be able to reveal the accessible portfolio',
)
assert.equal(byId.get('orbita-fallback-note').hidden, true, 'the failure note is visible before anything failed')

// ── a failed boot keeps the portfolio ──────────────────────────────────────
sandbox.window.__orbitaFailed(new Error('boom while importing'))
assert.equal(body.hasClass('orbita-boot-failed'), true, 'a failed boot never revealed the content')
const note = byId.get('orbita-fallback-note')
assert.equal(note.hidden, false, 'a failed 3D boot never told the reader anything')
assert.match(byId.get('orbita-fallback-error').textContent, /boom while importing/, 'the failure note has no detail')
assert.equal(
  byId.get('orbita-loading').hasClass('is-error'),
  false,
  'the failure took the whole screen instead of leaving the portfolio in front of the reader',
)

// ── a completed boot hands the screen to the canvas ────────────────────────
sandbox.window.__orbitaReady()
assert.equal(body.hasClass('orbita-ready'), true, 'a finished boot never hid the fallback content')
assert.equal(note.hidden, true, 'a finished boot left the failure note on screen')

// ── a broken local deploy does not reload into a foreign CDN ───────────────
// Live, this used to mean four sources × 12–30 s of dark screen before the
// reader saw anything at all.
const second = boot()
assert.equal(second.thrown, null, 'the loader throws on a second boot')
second.sandbox.window.__orbitaImportFailed(new Error('Failed to fetch dynamically imported module: ./vendor/react-x.js'))
second.flush()
assert.equal(second.reloads.length, 0, 'a local vendor failure still hops to a CDN: ' + second.reloads.join(', '))
assert.equal(second.body.hasClass('orbita-boot-failed'), true, 'a local vendor failure shows nothing at all')
assert.equal(second.byId.get('orbita-fallback-note').hidden, false, 'a local vendor failure never reached the reader')

console.log('HX9_STANDALONE_BOOT_PASS')
