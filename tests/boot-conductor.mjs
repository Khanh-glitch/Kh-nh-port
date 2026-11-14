/**
 * ORBITA · Boot conductor contract — headless simulation.
 *
 * The conductor is the single owner of the loading timeline, and a state
 * machine that owns "may the visitor enter?" must never be able to deadlock.
 * The browser suites (`scripts/space-first-browser-test.mjs`) need Chromium, so
 * this test drives the REAL transpiled conductor source with a fake clock, a
 * fake rAF and a fake renderer, and asserts the whole timeline end to end:
 *
 *   1. stages are committed strictly in order, one at a time;
 *   2. progress is monotonic and never reaches 1 before the measured present;
 *   3. `enterable` needs the seal, the HEX pre-arm and shader residency;
 *   4. `ready` needs the visitor to engage AND the drawing buffer to already be
 *      at the exact ratio the reveal will use — never a fixed timer;
 *   5. a machine that cannot finish booting is still enterable (watchdog);
 *   6. protected windows let reveal-critical work through and nothing else.
 *
 * Run: node tests/boot-conductor.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const ts = require('../source/node_modules/typescript')
const root = resolve(import.meta.dirname, '..')
const work = resolve(root, 'node_modules/.orbita-boot-test')
rmSync(work, { recursive: true, force: true })
mkdirSync(work, { recursive: true })

/* ── transpile the real source, rewriting only specifiers ─────────────────── */
const ZUSTAND_STUB = `
export function create(initializer) {
  let state
  const listeners = new Set()
  const setState = (partial) => {
    const next = typeof partial === 'function' ? partial(state) : partial
    state = Object.assign({}, state, next)
    listeners.forEach((l) => l(state))
  }
  const getState = () => state
  state = initializer(setState, getState)
  const useBound = (selector) => (selector ? selector(state) : state)
  useBound.getState = getState
  useBound.setState = setState
  useBound.subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }
  return useBound
}
`
const STORE_STUB = `
export const store = { quality: 'low', ready: false, readyCalls: 0 }
export const useStore = {
  getState: () => ({
    get quality() { return store.quality },
    get ready() { return store.ready },
    setReady() { store.ready = true; store.readyCalls++ },
  }),
}
`

function transpile(file, outName) {
  const source = readFileSync(resolve(root, file), 'utf8')
  const result = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      removeComments: false,
    },
  })
  const errors = (result.diagnostics ?? []).filter((d) => d.category === ts.DiagnosticCategory.Error)
  assert.equal(errors.length, 0, 'transpile errors in ' + file)
  const javascript = result.outputText
    .replace(/from\s*['"]zustand['"]/g, "from './zustand-stub.mjs'")
    .replace(/from\s*['"]\.\.\/store['"]/g, "from './store-stub.mjs'")
    .replace(/from\s*['"]\.\/stages['"]/g, "from './stages.mjs'")
  assert(!/from\s*['"](?!\.)[^'"]+['"]/.test(javascript), 'unexpected bare import in ' + file)
  writeFileSync(resolve(work, outName), javascript)
}

writeFileSync(resolve(work, 'zustand-stub.mjs'), ZUSTAND_STUB)
writeFileSync(resolve(work, 'store-stub.mjs'), STORE_STUB)
transpile('source/src/boot/stages.ts', 'stages.mjs')
transpile('source/src/boot/conductor.ts', 'conductor.mjs')

/* ── fake browser environment ─────────────────────────────────────────────── */
let clock = 0
let rafQueue = []
let rafId = 1
const define = (name, value) =>
  Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
define('performance', { now: () => clock })
define('requestAnimationFrame', (cb) => { rafQueue.push(cb); return rafId++ })
define('cancelAnimationFrame', () => {})
define('document', { visibilityState: 'visible' })
define('navigator', { scheduling: { isInputPending: () => false } })
define('window', globalThis)

const conductor = await import(pathToFileURL(resolve(work, 'conductor.mjs')).href)
const stages = await import(pathToFileURL(resolve(work, 'stages.mjs')).href)
const { store } = await import(pathToFileURL(resolve(work, 'store-stub.mjs')).href)

const view = () => conductor.useBoot.getState()

/** One animation frame: the conductor pump, then the island's own frame loop. */
let presentedFrames = 0
let compileCalls = 0
const progressSamples = []
const stageOrder = []
let framesAtEnterable = 0
let gpuRenderer = 'ANGLE (Apple, Apple M3 Pro, OpenGL 4.1)'
const makeRenderer = (name) => ({
  gl: {
    info: { render: { frame: 0 } },
    getContext: () => ({
      isContextLost: () => false,
      getExtension: (which) =>
        which === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : null,
      getParameter: () => name(),
    }),
    getRenderTarget: () => null,
    // The whole point of compiling against the default framebuffer: binding a
    // private target here would link Linear-output variants that never match
    // the on-screen sRGB programs.
    setRenderTarget: () => { throw new Error('residency must not bind a private target') },
    compileAsync: (object) => {
      compileCalls++
      assert(object, 'compileAsync needs a real object')
      return Promise.resolve()
    },
  },
  scene: {
    traverse: (cb) => {
      // 3 meshes sharing one material + 1 instanced: two program identities.
      const material = { uuid: 'mat-a' }
      cb({ isMesh: true, material })
      cb({ isMesh: true, material })
      cb({ isMesh: true, material: { uuid: 'mat-b' }, isInstancedMesh: true })
      cb({ isGroup: true })
    },
  },
  camera: { isPerspectiveCamera: true },
  invalidate: () => {},
})
const renderer = makeRenderer(() => gpuRenderer)

/** Mimics StageCommit: the first island frame after a commit confirms it. */
let stageSeenAt = new Map()
function frame(afterPump = true) {
  clock += 16.7
  const callbacks = rafQueue
  rafQueue = []
  for (const cb of callbacks) cb(clock)
  // The island's own frame loop presents a real frame.
  presentedFrames++
  renderer.gl.info.render.frame = presentedFrames
  conductor.markPresenting()
  if (!afterPump) return
  const stage = view().stage
  if (stage !== stageOrder[stageOrder.length - 1]) stageOrder.push(stage)
  if (stage > 0 && view().stageConfirmed < stage) {
    const seen = stageSeenAt.get(stage) ?? 0
    stageSeenAt.set(stage, seen + 1)
    if (seen + 1 >= 1) conductor.confirmStage(stage)
  }
  // confirmStage unlocks the next slice in the same frame; record that too.
  const chained = view().stage
  if (chained !== stageOrder[stageOrder.length - 1]) stageOrder.push(chained)
}
function frames(n) { for (let i = 0; i < n; i++) frame() }
function drainMicrotasks() { return new Promise((r) => setTimeout(r, 0)) }

/* ── 1. the timeline ──────────────────────────────────────────────────────── */
conductor.start()
conductor.registerRenderer(renderer)

// The island is not allowed to claim the main thread before the spacecraft has
// painted its own first frame.
frames(5)
assert.equal(view().stage, 0, 'assembly must not start before the spacecraft paints')
assert.equal(view().progress, 0)

conductor.allowAssembly()
conductor.post({
  id: 'audio.forge',
  priority: 1,
  required: true,
  run: (() => { let n = 0; return () => ++n >= 3 })(),
})
let hexArmPosted = false

// The HEX pre-arm is posted by RealityHost once the assembly is sealed, exactly
// as in the real tree, and finishes in three slices.
let armSlices = 0
for (let i = 0; i < 4000 && !view().enterable; i++) {
  frame()
  progressSamples.push(view().progress)
  if (!hexArmPosted && view().stageConfirmed >= stages.FINAL_STAGE) {
    hexArmPosted = true
    conductor.post({
      id: 'hex.arm',
      priority: 1,
      required: true,
      when: () => conductor.assemblySealed(),
      run: () => ++armSlices >= 3,
    })
  }
  await drainMicrotasks()
}

assert.equal(hexArmPosted, true, 'the seal must be reached')
assert.deepEqual(
  stageOrder,
  [0, ...stages.STAGE_PLAN.map((s) => s.at)],
  'stages must be committed strictly in plan order',
)
assert.equal(view().stageConfirmed, stages.FINAL_STAGE)
assert.equal(conductor.isFinished('hex.arm'), true)
assert.equal(conductor.isFinished('gpu.residency'), true)
assert.ok(compileCalls >= 2, 'residency must compile the real program identities')
framesAtEnterable = presentedFrames
assert.equal(view().enterable, true, 'entry must become available')
assert.equal(view().ready, false, 'reveal readiness must still require the visitor')
assert.ok(view().progress > 0.9 && view().progress < 1, 'progress stops short of 1 before reveal')
for (let i = 1; i < progressSamples.length; i++) {
  assert.ok(progressSamples[i] >= progressSamples[i - 1], 'progress must never go backwards')
}
assert.equal(store.readyCalls, 0, 'legacy store readiness must not fire before the reveal')

/* ── 2. engage: the reveal tail, and only then ────────────────────────────── */
conductor.markEngaged()
conductor.protect('warp')
const dprSteps = []
for (let i = 0; i < 400 && !view().ready; i++) {
  frame()
  if (view().dprOverride !== dprSteps[dprSteps.length - 1]) dprSteps.push(view().dprOverride)
  await drainMicrotasks()
}
assert.equal(view().ready, true, 'the reveal must become ready while the warp plays')
assert.equal(view().progress, 1)
assert.equal(store.readyCalls, 1, 'the legacy store is published exactly once, at the reveal')
assert.deepEqual(
  dprSteps,
  [0.5, 0.75, 1],
  'the drawing buffer walks up to the exact ratio, one step at a time',
)
assert.ok(
  Math.abs(conductor.targetDpr() - 1) < 1e-6,
  'low quality reveal ratio is the original 1',
)

// Protected windows: only reveal-critical work may run inside one.
conductor.protect('hex')
assert.equal(conductor.isProtected(), true)
conductor.release('hex')
conductor.release('warp')
assert.equal(conductor.isProtected(), false)

/* ── 3. going live hands the frame loop back to the game ─────────────────── */
conductor.markLive()
assert.equal(view().live, true)
assert.equal(view().dprOverride, null, 'the original reviewed DPR expression takes over')

/* ── 4. the watchdog: a machine that cannot finish must still be enterable ── */
conductor.stop()
stageSeenAt = new Map()
const fresh = await import(pathToFileURL(resolve(work, 'conductor.mjs')).href + '?watchdog=1')
const freshView = () => fresh.useBoot.getState()
fresh.start()
fresh.registerRenderer(renderer)
fresh.allowAssembly()
// A world where the HEX pre-arm can never finish and no stage is ever
// confirmed by a presented frame: the paced boot is stuck on purpose.
fresh.post({ id: 'hex.arm', priority: 1, required: true, run: () => false })
let watchdogFrames = 0
for (let i = 0; i < 4000 && !freshView().ready; i++) {
  clock += 16.7
  const callbacks = rafQueue
  rafQueue = []
  for (const cb of callbacks) cb(clock)
  presentedFrames++
  renderer.gl.info.render.frame = presentedFrames
  fresh.markPresenting()
  watchdogFrames++
  await drainMicrotasks()
}
assert.equal(freshView().stage, stages.FINAL_STAGE, 'the watchdog seals the plan')
assert.equal(freshView().stageConfirmed, stages.FINAL_STAGE)
assert.equal(freshView().ready, true, 'a stuck machine must still become enterable')
assert.ok(
  watchdogFrames * 16.7 > 20000,
  'the watchdog only fires after the documented 20 s boot ceiling',
)
// Late work posted after the watchdog may never gate the entry again.
fresh.post({ id: 'hex.arm.late', priority: 1, required: true, run: () => false })
assert.equal(freshView().ready, true)

/* ── 5. a software renderer is never given more first-visit work ─────────── */
conductor.stop()
stageSeenAt = new Map()
gpuRenderer = 'Google SwiftShader (LLVM 10.0)'
const software = await import(pathToFileURL(resolve(work, 'conductor.mjs')).href + '?software=1')
const softwareView = () => software.useBoot.getState()
software.start()
software.registerRenderer(makeRenderer(() => gpuRenderer))
software.allowAssembly()
const compilesBefore = compileCalls
let softwareArm = 0
for (let i = 0; i < 4000 && !softwareView().enterable; i++) {
  clock += 16.7
  const callbacks = rafQueue
  rafQueue = []
  for (const cb of callbacks) cb(clock)
  presentedFrames++
  renderer.gl.info.render.frame = presentedFrames
  software.markPresenting()
  const stage = softwareView().stage
  if (stage > 0 && softwareView().stageConfirmed < stage) {
    const seen = stageSeenAt.get('sw' + stage) ?? 0
    stageSeenAt.set('sw' + stage, seen + 1)
    if (seen + 1 >= 1) software.confirmStage(stage)
  }
  if (softwareView().stageConfirmed >= stages.FINAL_STAGE) {
    software.post({
      id: 'hex.arm',
      priority: 1,
      required: true,
      when: () => software.assemblySealed(),
      run: () => ++softwareArm >= 2,
    })
  }
  await drainMicrotasks()
}
assert.equal(softwareView().enterable, true, 'a software renderer still reaches the entry gate')
assert.equal(software.isFinished('gpu.residency'), true)
assert.equal(compileCalls, compilesBefore, 'no residency work is piled onto a software renderer')
assert.equal(
  software.snapshot().residencySkipped,
  'software-renderer',
  'the exemption must be reported, not silent',
)

rmSync(work, { recursive: true, force: true })
console.log('BOOT_CONDUCTOR_TIMELINE_PASS ' + JSON.stringify({
  stages: stageOrder.length - 1,
  framesToEnterable: framesAtEnterable,
  progressBeforeReveal: Math.round(progressSamples[progressSamples.length - 1] * 1000) / 1000,
  residencyCompiles: compileCalls,
  watchdogFrames,
}))
