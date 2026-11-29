import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The cockpit build is a 16.5s film with no exit. A visitor who already saw it,
// or who came for the content rather than the assembly, should not have to sit
// through it twice. Skip exists — but it must stay a fast-forward, never a
// teleport, or the seat can arrive half built.
const scene = readFileSync('assets/immersive/src/SpaceScene.js', 'utf8')
const overlay = readFileSync('source/src/ui/Overlay.tsx', 'utf8')
const html = readFileSync('index.html', 'utf8')

// ── the clock is scaled, not jumped ───────────────────────────────────────
assert.match(scene, /cinematicTime \+ assemblyDt \* diagnosticSpeed \* skipSpeed/,
  'skip no longer scales the assembly clock')
const cueGate = scene.indexOf('!parts.has(cue.name) && next > cue.start')
const multiply = scene.indexOf('* skipSpeed')
assert.ok(cueGate > 0, 'the cue gate that stops a half-built cockpit is gone')
assert.ok(cueGate > multiply,
  'the cue gate must run after the fast-forward, or skip can outrun an unloaded part')

// ── it cannot be driven from another page ─────────────────────────────────
const listener = scene.slice(scene.indexOf('function skipMessage'), scene.indexOf('function skipMessage') + 300)
assert.match(listener, /window\.parent/, 'skip accepts a message from any window')
assert.match(listener, /location\.origin/, 'skip accepts a message from any origin')

// ── it does not outlive the scene ────────────────────────────────────────
const release = scene.slice(scene.indexOf('const release ='), scene.indexOf('const release =') + 1200)
assert.match(release, /removeEventListener\('message',\s*skipMessage\)/,
  'the skip listener leaks when the ship is released')

// ── the button exists, is reachable, and says what it does ───────────────
assert.match(overlay, /BỎ QUA ĐOẠN MỞ ĐẦU/, 'the skip control lost its label')
assert.match(overlay, /ORBITA_SPACE_SKIP/, 'the skip control no longer posts the command')
assert.match(overlay, /aria-label="Bỏ qua đoạn dựng buồng lái và vào phần nội dung"/,
  'the skip control has no accessible name')
// It appears with the intro, not after it: before this, the 16.5s had no exit.
assert.match(overlay, /\{!retiring && !failure && !skipRequested && \(/,
  'the skip control must be visible for the whole build')
// And it is gone once the reader has used it, so it cannot be pressed into an
// empty scene.
assert.match(overlay, /\{skipRequested && !failure && \(/,
  'skip must hand over to a status line rather than stay pressable')

// ── reduced motion arrives faster instead of waiting it out ─────────────
assert.match(scene, /prefers-reduced-motion: reduce/, 'skip ignores the reduced-motion preference')
assert.match(scene, /skipSpeed = 6/, 'reduced motion no longer starts the build faster')

// ── the deploy carries all of it ─────────────────────────────────────────
assert.ok(html.includes('orbita-embedded-map'), 'index.html lost its embedded module map')
const tag = '<script id="orbita-embedded-map" type="application/json">'
const a = html.indexOf(tag) + tag.length, b = html.indexOf('</script>', a)
const map = JSON.parse(html.slice(a, b))
const js = Buffer.from(map['orbita/ui/Overlay'].split(',').slice(1).join(','), 'base64').toString()
assert.ok(js.includes('ORBITA_SPACE_SKIP'), 'the shipped Overlay module has no skip command')
assert.ok(js.includes('skipRequested'), 'the shipped Overlay module is stale')

console.log('HX9_INTRO_SKIP_FAST_FORWARD_PASS')
