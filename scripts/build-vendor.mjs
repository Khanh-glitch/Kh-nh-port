#!/usr/bin/env node
/**
 * Vendor the third-party packages into the standalone page.
 *
 * The deployed page resolves react, three, drei, postprocessing, zustand, clsx
 * and tailwind-merge from esm.sh — three mirrors deep, with 12 s and 30 s
 * watchdogs, because a blocked host used to strand the visitor. That is what
 * "web load lâu quá" was: sixteen round trips to a foreign CDN before a single
 * pixel of the island, and on a network that cannot reach esm.sh, a page that
 * never starts.
 *
 * This script bundles exactly the specifiers the importmap asks for, from the
 * same versions in `source/package.json`, and writes:
 *
 *   vendor/<name>.js                     one file per specifier
 *   <script id="orbita-vendor-map">      the importmap for those files
 *
 * ## Why some entries are facades
 *
 * React 19 ships CommonJS only. Handing `react` straight to esbuild as an entry
 * produced a file that exports **one default and no names** (`export default
 * require_react()`), because the package's entry does a conditional
 * `module.exports = require('./cjs/react.' + env + '.js')` that no bundler can
 * read statically. The island does `import { useState } from 'react'`, so the
 * browser refused the module — "does not provide an export named 'useState'" —
 * and the page painted nothing. Same for react-dom and the JSX runtime.
 *
 * For those packages the entry is now a generated facade that re-exports every
 * name the embedded modules actually import. The names are read from the module
 * map in `index.html`, so the facade matches its consumers instead of guessing.
 * If a module starts importing a React export that is not listed, the vendored
 * file will not provide it and `tests/vendor-exports.mjs` fails.
 *
 *   node scripts/build-vendor.mjs
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(resolve(root, 'source/package.json'))
const esbuild = require('esbuild')

/** specifier → file name. The order is the importmap's; keep it stable. */
const ENTRIES = {
  react: 'react',
  'react/jsx-runtime': 'react-jsx-runtime',
  'react-dom': 'react-dom',
  'react-dom/client': 'react-dom-client',
  three: 'three',
  'three/examples/jsm/utils/BufferGeometryUtils.js': 'three-buffer-geometry-utils',
  'three/examples/jsm/geometries/RoundedBoxGeometry.js': 'three-rounded-box',
  'three/examples/jsm/loaders/SVGLoader.js': 'three-svg-loader',
  'three/examples/jsm/loaders/GLTFLoader.js': 'three-gltf-loader',
  'three/examples/jsm/exporters/GLTFExporter.js': 'three-gltf-exporter',
  '@react-three/fiber': 'fiber',
  '@react-three/drei': 'drei',
  '@react-three/postprocessing': 'r3f-postprocessing',
  postprocessing: 'postprocessing',
  zustand: 'zustand',
  clsx: 'clsx',
  'tailwind-merge': 'tailwind-merge',
}

/** Packages that publish CommonJS only, so their entry must be a facade. */
const CJS_ONLY = new Set(['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'])

const htmlPath = resolve(root, 'index.html')
const html = readFileSync(htmlPath, 'utf8')
const mapTag = '<script id="orbita-embedded-map" type="application/json">'
const mapBegin = html.indexOf(mapTag)
if (mapBegin < 0) throw new Error('root page has no embedded module map')
const mapEnd = html.indexOf('</script>', mapBegin + mapTag.length)
const moduleMap = JSON.parse(html.slice(mapBegin + mapTag.length, mapEnd))

const shipHtmlPath = resolve(root, 'assets/immersive/index.html')
const shipHtml = readFileSync(shipHtmlPath, 'utf8')
const shipMapMatch = /<script type="importmap">([\s\S]*?)<\/script>/i.exec(shipHtml)
if (!shipMapMatch) throw new Error('HX-9 cockpit page has no importmap')
const shipImports = JSON.parse(shipMapMatch[1]).imports ?? {}

/**
 * Every name the embedded modules import from a bare specifier, per specifier.
 * `default`, `*` and named imports are told apart because a namespace import
 * needs no facade entry of its own.
 */
function requiredNames(modules) {
  const need = new Map()
  const add = (spec, kind, name) => {
    if (!need.has(spec)) need.set(spec, { named: new Set(), default: false, namespace: false })
    const entry = need.get(spec)
    if (kind === 'default') entry.default = true
    else if (kind === 'namespace') entry.namespace = true
    else entry.named.add(name)
  }
  const clause = (text, spec) => {
    // The brace group is the named list; what is left outside it is either a
    // default binding or a `* as NS` namespace binding.
    const braces = /\{([^}]*)\}/.exec(text)
    for (const part of text.replace(/\{[^}]*\}/, ' ').split(',')) {
      const bit = part.trim()
      if (!bit) continue
      if (bit.startsWith('*')) add(spec, 'namespace')
      else if (/^[\w$]+$/.test(bit)) add(spec, 'default')
    }
    if (braces) {
      for (const part of braces[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].trim()
        if (name) add(spec, 'named', name)
      }
    }
  }
  for (const base64 of Object.values(modules)) {
    if (typeof base64 !== 'string' || !base64.startsWith('data:text/javascript;base64,')) continue
    const source = Buffer.from(base64.split(',')[1] ?? '', 'base64').toString('utf8')
    for (const m of source.matchAll(/\bimport\s+([^;'"]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
      if (!m[2].startsWith(('.', 'data:', 'http'))) clause(m[1], m[2])
    }
    for (const m of source.matchAll(/\bexport\s+([^;'"]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
      if (!m[2].startsWith(('.', 'data:', 'http'))) clause(m[1], m[2])
    }
    for (const m of source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]/g)) {
      if (!m[1].startsWith(('.', 'data:', 'http'))) add(m[1], 'namespace')
    }
  }
  return need
}

const need = requiredNames({ ...moduleMap, ...shipImports })

// Facade sources, written to a scratch directory that is deleted afterwards.
const scratch = resolve(root, 'source/.vendor-facade')
rmSync(scratch, { recursive: true, force: true })
mkdirSync(scratch, { recursive: true })

const entryPoints = {}
for (const [specifier, name] of Object.entries(ENTRIES)) {
  if (!CJS_ONLY.has(specifier)) {
    entryPoints[name] = specifier
    continue
  }
  const wanted = need.get(specifier) ?? { named: new Set(), default: true, namespace: false }
  const names = [...wanted.named].sort()
  const lines = [`import * as NS from ${JSON.stringify(specifier)}`]
  if (wanted.default) lines.push('export default NS.default ?? NS')
  for (const n of names) {
    if (n === 'default') lines.push('export default NS.default ?? NS')
    else lines.push(`export const ${n} = NS.${n}`)
  }
  if (!lines.some((l) => l.startsWith('export'))) lines.push('export default NS.default ?? NS')
  const file = resolve(scratch, name + '.js')
  writeFileSync(file, lines.join('\n') + '\n')
  entryPoints[name] = file
}

const outDir = resolve(root, 'vendor')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

/**
 * One esbuild graph with code splitting: shared dependencies (React inside
 * react-dom, three inside drei) end up in one chunk each, so the page gets one
 * React and one three — the property esm.sh's `?external=` was protecting.
 */
const result = await esbuild.build({
  entryPoints,
  absWorkingDir: resolve(root, 'source'),
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  outdir: outDir,
  // Content-hashed entry names. The same URL used to survive a rebuild, so a
  // browser holding the old file kept the old export list while the page moved
  // on — that is how a fixed React kept reporting "no export named 'jsx'".
  entryNames: '[name]-[hash]',
  chunkNames: 'chunk-[hash]',
  write: false,
  logLevel: 'silent',
})

let total = 0
for (const file of result.outputFiles) {
  const name = file.path.slice(outDir.length + 1)
  writeFileSync(resolve(outDir, name), file.contents)
  total += file.contents.length
}
rmSync(scratch, { recursive: true, force: true })

/** Export names a built ESM file offers, read from the file itself. */
function exportsOf(file) {
  const source = readFileSync(file, 'utf8')
  const names = new Set()
  for (const m of source.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const bit = part.trim()
      if (!bit) continue
      const as = /\bas\s+([\w$]+)$/.exec(bit)
      names.add(as ? as[1] : bit)
    }
  }
  for (const m of source.matchAll(/\bexport\s+(?:const|let|var|function|class)\s+([\w$]+)/g)) names.add(m[1])
  if (/\bexport\s+default\b/.test(source)) names.add('default')
  return names
}

const written = readdirSync(outDir)
const fileFor = (name) => {
  const hit = written.find((f) => new RegExp('^' + name + '-[A-Z0-9]+\\.js$').test(f))
  if (!hit) throw new Error('vendor entry was not written: ' + name)
  return hit
}

const imports = {}
const missing = []
for (const [specifier, name] of Object.entries(ENTRIES)) {
  const file = resolve(outDir, fileFor(name))
  imports[specifier] = './vendor/' + fileFor(name)
  const offered = exportsOf(file)
  const wanted = need.get(specifier)
  if (wanted) {
    for (const n of wanted.named) if (!offered.has(n)) missing.push(`${specifier}: ${n}`)
    if (wanted.default && !offered.has('default')) missing.push(`${specifier}: default`)
  }
  console.log(`${(statSync(file).size / 1024).toFixed(0).padStart(6)} kB  ${specifier}`)
}
const chunkCount = readdirSync(outDir).filter((f) => f.startsWith('chunk-')).length
if (missing.length) {
  throw new Error(
    `vendor entries do not export what the page imports:\n  ${missing.join('\n  ')}`,
  )
}

// No `three/` prefix entry: every subpath the app imports is listed above, and a
// prefix pointing at a directory would 404 instead of falling back to esm.sh.

// Write the map into the page next to the module map it belongs with.
const tag = '<script id="orbita-vendor-map" type="application/json">'
const block = tag + JSON.stringify(imports) + '</script>'
const existing = html.indexOf(tag)
if (existing >= 0) {
  const end = html.indexOf('</script>', existing + tag.length)
  if (end < 0) throw new Error('orbita-vendor-map block is not closed')
  writeFileSync(htmlPath, html.slice(0, existing) + block + html.slice(end + '</script>'.length))
} else {
  const anchor = '<script id="orbita-embedded-map"'
  const at = html.indexOf(anchor)
  if (at < 0) throw new Error('root page has no embedded module map to sit beside')
  writeFileSync(htmlPath, html.slice(0, at) + block + '\n' + html.slice(at))
}

console.log(
  `\nHX9_VENDOR_WRITTEN: ${Object.keys(imports).length} specifiers, ${Object.keys(imports).length + chunkCount} files, ${(total / 1048576).toFixed(2)} MiB → vendor/`,
)
