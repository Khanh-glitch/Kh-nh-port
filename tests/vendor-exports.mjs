#!/usr/bin/env node
/**
 * Every specifier the page imports actually offers the names it asks for.
 *
 * This is the test that was missing when the site went black. The vendored
 * React shipped as `export default require_react()` — one default, no names —
 * because React 19 is CommonJS only and its entry picks a file at runtime. The
 * files were present, non-empty, and pointed at by a valid import map, so a
 * "does the map exist / do the files exist" test was perfectly happy. The
 * browser was not: it refused the module with "does not provide an export named
 * 'useState'", the island never instantiated, and the page painted nothing.
 *
 * So this test links the real module graph without running it. `vm`'s module
 * linker enforces the same rule the browser does — a named import that the
 * target does not export is a link error — and linking needs no DOM, no WebGL
 * and no network, which is why it can run here where a browser cannot.
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import vm from 'node:vm'

const self = fileURLToPath(import.meta.url)
if (typeof vm.SourceTextModule !== 'function') {
  const run = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', self], {
    stdio: 'inherit',
  })
  process.exit(run.status ?? 1)
}

const root = resolve(dirname(self), '..')
const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const jsonBlock = (id) => {
  const tag = `<script id="${id}" type="application/json">`
  const begin = html.indexOf(tag)
  if (begin < 0) throw new Error(`index.html has no ${id}`)
  const end = html.indexOf('</script>', begin + tag.length)
  return JSON.parse(html.slice(begin + tag.length, end))
}

const moduleMap = jsonBlock('orbita-embedded-map')
const vendorMap = jsonBlock('orbita-vendor-map')

const vendorFile = (specifier) => {
  const path = vendorMap[specifier]
  if (!path) return null
  return resolve(root, path.replace(/^\.\//, ''))
}

const resolveId = (specifier, from) => {
  if (from && from.endsWith('.js') && specifier.startsWith('.')) {
    return resolve(dirname(from), specifier)
  }
  if (specifier.startsWith('.')) {
    // embedded module: orbita/scene/Orb + ./orbSpace → orbita/scene/orbSpace
    const parts = from.split('/')
    parts.pop()
    for (const piece of specifier.split('/')) {
      if (piece === '.' || piece === '') continue
      if (piece === '..') parts.pop()
      else parts.push(piece)
    }
    const id = parts.join('/')
    return moduleMap[id] ? id : null
  }
  if (moduleMap[specifier]) return specifier
  return vendorFile(specifier)
}

const cache = new Map()
const load = (id) => {
  if (cache.has(id)) return cache.get(id)
  const source = moduleMap[id]
    ? Buffer.from(moduleMap[id].split(',')[1] ?? '', 'base64').toString('utf8')
    : readFileSync(id, 'utf8')
  const mod = new vm.SourceTextModule(source, { identifier: id })
  cache.set(id, mod)
  return mod
}

const linker = (specifier, referencing) => {
  const id = resolveId(specifier, referencing.identifier)
  if (!id) {
    throw new Error(`cannot resolve "${specifier}" imported by ${referencing.identifier}`)
  }
  return load(id)
}

const entry = load('orbita/main')
try {
  await entry.link(linker)
} catch (error) {
  console.error('HX9_VENDOR_EXPORTS_FAIL')
  console.error(String(error && error.message ? error.message : error))
  process.exit(1)
}

// A link only proves the graph is consistent; make the specific black-screen
// case loud in the output so a regression is obvious at a glance.
const reactEntry = load(vendorFile('react'))
const provided = Object.keys(reactEntry.namespace ?? {})
if (vendorMap.react && !provided.includes('useState')) {
  console.error('HX9_VENDOR_EXPORTS_FAIL')
  console.error('vendor react exports no named bindings: ' + provided.join(', '))
  process.exit(1)
}

console.log(`HX9_VENDOR_EXPORTS_PASS (${cache.size} modules linked)`)
