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
 * same versions in `source/package.json`, keeps every shared dependency external
 * so there is still one React and one three, and writes:
 *
 *   vendor/<name>.js                     one file per specifier
 *   <script id="orbita-vendor-map">      the importmap for those files
 *
 * esm.sh stays in the loader as a fallback; the local source simply goes first.
 *
 *   node scripts/build-vendor.mjs
 */
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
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

/**
 * One esbuild graph with code splitting: shared dependencies (React inside
 * react-dom, three inside drei) end up in one chunk each, so the page gets one
 * React and one three — the property esm.sh's `?external=` was protecting.
 */
const outDir = resolve(root, 'vendor')
rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })

const result = await esbuild.build({
  entryPoints: Object.fromEntries(
    Object.entries(ENTRIES).map(([specifier, name]) => [name, specifier]),
  ),
  absWorkingDir: resolve(root, 'source'),
  bundle: true,
  splitting: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  outdir: outDir,
  entryNames: '[name]',
  chunkNames: 'chunk-[hash]',
  write: false,
  logLevel: 'silent',
})

const imports = {}
let total = 0
for (const file of result.outputFiles) {
  const name = file.path.slice(outDir.length + 1)
  writeFileSync(resolve(outDir, name), file.contents)
  total += file.contents.length
}
for (const [specifier, name] of Object.entries(ENTRIES)) {
  imports[specifier] = './vendor/' + name + '.js'
  console.log(`${(statSync(resolve(outDir, name + '.js')).size / 1024).toFixed(0).padStart(6)} kB  ${specifier}`)
}

// No `three/` prefix entry: every subpath the app imports is listed above, and a
// prefix pointing at a directory would 404 instead of falling back to esm.sh.

// Write the map into the page next to the module map it belongs with.
const htmlPath = resolve(root, 'index.html')
const html = readFileSync(htmlPath, 'utf8')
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

console.log(`\nHX9_VENDOR_WRITTEN: ${Object.keys(imports).length - 1} files, ${(total / 1048576).toFixed(2)} MiB → vendor/`)
void statSync
