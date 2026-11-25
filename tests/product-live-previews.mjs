import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Guard against reverting to identity cards for the public apps. The browser
// still needs network access and the remote servers must permit framing.
const source = readFileSync('source/src/scene/Products.tsx', 'utf8')
for (const url of [
  'https://mathpath.mencan308.workers.dev/',
  'https://menniverse.pages.dev/',
  'https://khanh-glitch.github.io/Soul-of-Hero/web/releases/SOH-GAMEPLAY-M1-M4.html',
  'https://apex-chaos.pages.dev/',
]) assert.ok(source.includes(url), `missing real app ${url}`)
assert.match(source, /const showWeb = phase === 'playing' && previewsEnabled && !!a\.live && \(!nestedPhone \|\| liveApp === i\)/)
assert.match(source, /dx \* dx \+ dz \* dz < 18 \* 18\) setPreviewsEnabled\(true\)/)
assert.match(source, /if \(app\.live\) \{\s*setPreviewsEnabled\(true\)/)
assert.match(source, /\{showWeb && frameUrl && \(/)
assert.match(source, /pointerEvents=\{liveApp === i \? 'auto' : 'none'\}/)
assert.match(source, /has\('orbita-phone'\)/)
assert.match(source, /\?orbita-phone=1/)
assert.match(source, /name:'EventFlow Pro'[\s\S]*?live: null/)
console.log('PRODUCT_LIVE_PREVIEWS_OK')
