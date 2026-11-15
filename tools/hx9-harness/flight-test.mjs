/**
 * Deterministic proof of the warp-ramp fix, without a browser.
 *
 * `lib/flight` is a pure simulation: it is driven by a step function and a
 * frame loop. The browser harness can only observe it at whatever frame rate
 * SwiftShader manages, which conflates "the ship is slow" with "the renderer is
 * slow". This test drives the SAME shipped module at a fixed frame rate and
 * reports how long the commitment takes in wall-clock seconds.
 *
 * Usage: node flight-test.mjs
 */
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import vm from 'node:vm'

const SRC = resolve(import.meta.dirname, 'canon/ship/lib/flight.js')
const source = readFileSync(SRC, 'utf8')

/** Evaluate the module with a tiny React/window shim and no frame loop. */
function load() {
  const listeners = []
  let now = 0
  const sandbox = {
    Math, Object, Array, Number, Error, Promise, Set, Map, console,
    performance: {now: () => now},
    requestAnimationFrame: fn => listeners.push(fn),
    cancelAnimationFrame: () => {},
    window: {
      matchMedia: () => ({matches: false, addEventListener: () => {}}),
      addEventListener: () => {},
      innerWidth: 1280,
      innerHeight: 720,
    },
    HTMLElement: class {},
  }
  sandbox.globalThis = sandbox
  // React is only used by the hook export, which this test never calls.
  // Strip imports and the `export` keyword so the module body can run in a
  // plain script context; the symbols are read back through __out.
  const code = source
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
  const module = {exports: {}}
  vm.createContext(sandbox)
  vm.runInContext(code + '\n;globalThis.__out = {flight, step: (dt) => step(dt)};', sandbox,
    {filename: SRC})
  return sandbox.__out
}

/**
 * Drive the loop exactly the way the shipped `loop()` does, at `fps`, and
 * return when `speed >= 9` (the crossing threshold App waits for).
 */
function timeToCrossing(fps, {clampRamp}) {
  const {flight, step} = load()
  // `clampRamp` cannot be modelled by feeding the step function: the old code
  // path no longer exists. Model it by freezing the wall-clock contribution,
  // which is exactly what integrating only the capped dt did.
  if (clampRamp) {
    Object.defineProperty(flight, 'elapsedStep', {get: () => 0.05, set: () => {}})
    Object.defineProperty(flight, 'rawStep', {get: () => 0.05, set: () => {}})
  }
  const frameMs = 1000 / fps
  let elapsed = 0
  flight.warp = true
  for (let i = 0; i < 100000; i++) {
    const raw = frameMs / 1000
    // The shipped loop always sets the wall-clock step; `clampRamp` then models
    // the OLD ramp, which ignored it and integrated the frame-capped dt only.
    flight.elapsedStep = Math.min(raw, 0.5)
    flight.rawStep = Math.min(raw, 30)
    step(Math.min(raw, 0.05))
    elapsed += frameMs / 1000
    // The shipped App crosses on whichever commitment lands first: a full
    // acceleration ramp (rampBoost shortens it) or the wall-clock limit. The
    // test mirrors that predicate rather than inventing its own.
    if (flight.speed >= 9 || flight.warpElapsed >= flight.rampSeconds) return elapsed
  }
  return Infinity
}

const fmt = s => (s === Infinity ? 'never' : s.toFixed(s < 10 ? 2 : 1) + ' s')

console.log('time from pressing "BƯỚC VÀO ORBITA" to the crossing threshold\n')
console.log('renderer           old (frame-capped dt)   new (wall clock)')
for (const [label, fps] of [
  ['60 fps (desktop)', 60],
  ['30 fps', 30],
  ['10 fps (weak GPU)', 10],
  ['2 fps', 2],
  ['0.13 fps (8 s/frame)', 0.125],
]) {
  const before = timeToCrossing(fps, {clampRamp: true})
  const after = timeToCrossing(fps, {clampRamp: false})
  console.log(label.padEnd(20), fmt(before).padStart(14), fmt(after).padStart(22))
}

// The invariant is NOT an absolute duration: a renderer that needs eight
// seconds to present one frame cannot show a crossing sooner than one frame.
// The invariant is that the commitment stops depending on how MANY frames the
// renderer manages — it costs at most one frame beyond the ramp constant at
// any frame rate, instead of growing without bound as the machine slows.
const frameMs = 8000
const slow = timeToCrossing(1000 / frameMs, {clampRamp: true})
const fast = timeToCrossing(1000 / frameMs, {clampRamp: false})
const bound = frameMs / 1000 + 0.001
const failures = []
if (!(fast < bound)) failures.push(`crossing took ${fmt(fast)}, expected under ${bound}s at 8s/frame`)
// And it must not depend on frame count: doubling the frame time must not
// double the number of frames required.
const f2 = timeToCrossing(1000 / 2000, {clampRamp: false})
if (!(f2 <= 2.2 + 2.001)) failures.push('crossing still accumulates frames at 2 s/frame: ' + fmt(f2))
if (failures.length) {
  for (const f of failures) console.error('\nFAIL: ' + f)
  process.exit(1)
}
console.log(`\nOK: at 8 s per frame the crossing costs ${fmt(fast)} (one frame) instead of ${fmt(slow)}.`)
console.log('    The ramp constant is 2.2 s of real time, plus at most one frame of')
console.log('    observation delay on any renderer.')
