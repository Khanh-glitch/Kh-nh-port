#!/usr/bin/env node
/**
 * The static fallback says the same things as the island.
 *
 * The fallback is generated from `source/src/content.ts` (scripts/build-fallback.mjs),
 * so it can go stale the moment somebody edits the copy and forgets to rebuild.
 * A stale fallback is worse than no fallback: it is a second, quietly different
 * CV. This compares the two.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(resolve(root, 'source/package.json'))
const ts = require('typescript')

const html = readFileSync(resolve(root, 'index.html'), 'utf8')
const section = /<section id="orbita-fallback"[\s\S]*?<\/section>/.exec(html)?.[0]
assert.ok(section, 'index.html has no fallback section — run node scripts/build-fallback.mjs')

const sourcePath = resolve(root, 'source/src/content.ts')
const js = ts.transpileModule(readFileSync(sourcePath, 'utf8'), {
  fileName: sourcePath,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const { STUDIO, PANELS } = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
)

const unescaped = section
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
const text = unescaped.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const missing = []
const expect = (needle, why) => {
  if (!unescaped.includes(needle) && !text.includes(needle)) missing.push(`${why}: ${needle}`)
}

expect(STUDIO.name, 'tên')
expect(STUDIO.email, 'email')
expect(STUDIO.phone, 'điện thoại')
expect(STUDIO.city, 'nơi ở')

for (const panel of Object.values(PANELS)) {
  if (panel.id === 'about') continue
  expect(panel.title, 'hồ sơ')
  for (const item of panel.items) {
    if (item.url) expect(item.url, 'liên kết')
  }
}

assert.deepEqual(missing, [], 'the fallback is out of date with source/src/content.ts:\n  ' + missing.join('\n  '))
console.log(`HX9_FALLBACK_CONTENT_PASS (${Object.keys(PANELS).length - 1} hồ sơ)`)
