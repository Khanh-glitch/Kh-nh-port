// The pages carry their own typefaces now, so nothing at runtime can tell us a
// face is missing — the browser silently falls back and the text quietly stops
// matching the design. This gate reads the two published pages and checks that
// every family they actually ask for is one of the faces embedded in them.
//
//   node tests/inline-fonts-contract.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const FIRST_FAMILY = /^\s*(['"])([^'"]+)\1/

function familiesIn(css) {
  const families = new Set()
  for (const m of css.matchAll(/@font-face\s*\{[^}]*font-family:\s*'?"?([^'";]+)/g)) {
    families.add(m[1].trim())
  }
  return families
}

/** Families named first in a `font-family` / `font:` shorthand — the fallbacks
 *  after them are the system stack, which is expected to be absent. */
function requestedFamilies(text) {
  const wanted = new Set()
  for (const m of text.matchAll(/--font-[a-z]+:\s*([^;}]+)/g)) {
    const first = FIRST_FAMILY.exec(m[1])
    if (first) wanted.add(first[2].trim())
  }
  for (const m of text.matchAll(/font-family:\s*([^;}]+)/g)) {
    const first = FIRST_FAMILY.exec(m[1])
    if (first) wanted.add(first[2].trim())
  }
  // Canvas text: `ctx.font = '700 21px "Some Face", sans-serif'`. Only a real
  // family name counts — a template literal's `${FONT}` is not one, and a
  // loose pattern happily matched across two of them.
  for (const m of text.matchAll(/\d+px\s+(['"])([A-Za-z][A-Za-z0-9 _-]{0,30})\1/g)) {
    wanted.add(m[2].trim())
  }
  return wanted
}

function islandSources(html) {
  const tag = '<script id="orbita-embedded-map" type="application/json">'
  const start = html.indexOf(tag)
  if (start < 0) return ''
  const end = html.indexOf('</script>', start + tag.length)
  const map = JSON.parse(html.slice(start + tag.length, end))
  let text = ''
  for (const value of Object.values(map)) {
    if (typeof value !== 'string' || !value.includes('base64,')) continue
    text += Buffer.from(value.slice(value.indexOf(',') + 1), 'base64').toString('utf8') + '\n'
  }
  return text
}

const pages = [
  { name: 'index.html', file: 'index.html', canvasSource: true },
  { name: 'assets/immersive/index.html', file: 'assets/immersive/index.html', canvasSource: false },
]

for (const page of pages) {
  const html = readFileSync(page.file, 'utf8')
  const embedded = familiesIn(html)
  assert.ok(embedded.size > 0, `${page.name} embeds no @font-face`)
  const wanted = requestedFamilies(html)
  if (page.canvasSource) for (const family of requestedFamilies(islandSources(html))) wanted.add(family)
  // System stacks and CSS-wide keywords are not faces to embed.
  const system = /^(ui-|system-ui$|sans-serif$|serif$|monospace$|inherit$|initial$|unset$|var\()/i
  const missing = [...wanted].filter((family) => !system.test(family) && !embedded.has(family))
  assert.deepEqual(missing, [], `${page.name} asks for families it does not carry: ${missing.join(', ')}`)
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/, `${page.name} still fetches a font`)
  console.log(`INLINE_FONTS_OK: ${page.name} · ${embedded.size} families · ${wanted.size} requested · none missing`)
}
console.log('INLINE_FONTS_CONTRACT_PASS')
