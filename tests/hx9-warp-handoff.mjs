import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const app=readFileSync('assets/immersive/src/App.js','utf8')
const html=readFileSync('assets/immersive/index.html','utf8')
const exp=readFileSync('source/src/scene/Experience.tsx','utf8')
const overlay=readFileSync('source/src/ui/Overlay.tsx','utf8')
// Spacing is not the contract; the gate is. The ship is hand-formatted and
// has moved between spaced and unspaced forms without changing behaviour.
const spaced = s => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*'))
assert.match(app, spaced("jump === 'charging' && gate && spooled"), 'the jump waits for the real gate')
assert.match(app, spaced('flight.reduced || flight.speed >= 9'), 'reduced motion reaches flash without waiting for speed')
assert(app.includes('cancelAnimationFrame(frame)'))
assert(app.includes('flight.reduced?250:1900'))
assert(app.includes('flight.reduced?20:520'))
assert.match(html,/:not\(\.space-host\):not\(\.vignette\):not\(\.flash\)/)
// The island draws on demand while the intro is up and returns to a free
// running loop afterwards; the exact ternary has been simplified since.
assert.match(exp,/frameloop=\{phase === 'intro' \? 'demand' : 'always'\}/)
assert.match(exp,/gl\.info\.render\.frame/)
assert.match(exp,/onReady\(\)/)
assert.match(overlay,/onWarpReveal\?\.\(\)/)
assert.match(overlay,/orbita-handoff-fade 400ms/)
console.log('HX9_REAL_GATE_WARP_CONTRACT_PASS')
