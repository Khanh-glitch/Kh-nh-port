/**
 * ORBITA · Boot Conductor — the single owner of the loading timeline.
 *
 * WHY THIS EXISTS
 * ───────────────
 * Before this module the project had five independent "warm up while idle"
 * subsystems (landing GPU preflight, Colossus showcase prewarm, HEX shader
 * queue, HEX instance-buffer warm, HEX real-scene compile). Each had its own
 * private notion of a "healthy frame", none knew about the others, and none
 * owned the moment the visitor was allowed to enter. On top of that
 * `audio.loadPiano()` called `store.setReady()` with an empty sample list, so
 * the entry gate reported 100 % before the island Canvas had rendered anything.
 * Pressing the cockpit CTA therefore dropped the visitor straight into the
 * middle of island construction, at a drawing-buffer size the island had never
 * rendered, with every close-up shader still unlinked: the multi-second freeze
 * this redesign removes.
 *
 * WHAT IT DOES
 * ────────────
 *  1. One priority queue, one rAF pump, one per-frame millisecond budget. No
 *     subsystem can stack an unbounded burst on top of another one.
 *  2. Assembly stages: the island is committed one slice at a time and a commit
 *     must be confirmed by a real rendered frame before the next is unlocked.
 *  3. Honest progress: work completed / work known, monotonic, with the total
 *     reserved up front so the cockpit ring can never jump backwards.
 *  4. Real readiness: every required task finished, the HEX rewrite pre-armed,
 *     the scene's shader programs resident for the DEFAULT framebuffer, and the
 *     drawing buffer already stepped to the exact ratio the visitor will see —
 *     so the reveal frame is not a resize and not a first-use compile.
 *  5. Protected windows: while a hand-authored animation plays (warp jump,
 *     camera descent, HEX ignition/sweep) only reveal-critical work runs and
 *     the budget shrinks, so the animation never competes with the loader.
 *
 * Nothing here changes a shader, a mesh, a light, a texture or a quality
 * setting. It only decides WHEN work happens.
 */
import { create } from 'zustand'
import type * as THREE from 'three'
import { useStore } from '../store'
import { FINAL_STAGE, STAGE_PLAN, STAGE_WEIGHT_TOTAL } from './stages'

export type TaskPriority = 0 | 1 | 2

export interface BootTask {
  id: string
  /**
   * 0 — reveal-critical: still runs inside a protected window (the pre-reveal
   *     drawing-buffer step-up has to finish while the warp animation plays).
   * 1 — normal boot work: assembly, audio forge, GPU residency, HEX pre-arm.
   * 2 — opportunistic: never blocks readiness, dropped once the visitor plays.
   */
  priority?: TaskPriority
  /** Relative cost, used only for honest progress reporting. */
  weight?: number
  /** Required tasks gate the entry; optional ones never do. */
  required?: boolean
  /** The task is not eligible until this returns true. */
  when?: () => boolean
  /** Runs one slice. Return true when the task is finished. */
  run: () => boolean
}

export interface BootView {
  stage: number
  stageConfirmed: number
  progress: number
  ready: boolean
  engaged: boolean
  presenting: boolean
  /** Assembly sealed, programs resident, real frames presented: the cockpit CTA
   * may be pressed. The final drawing-buffer step-up happens during the warp. */
  enterable: boolean
  live: boolean
  status: string
  /** Concrete drawing-buffer ratio the Canvas must use right now, or null. */
  dprOverride: number | null
  set: (patch: Partial<BootView>) => void
}

export const useBoot = create<BootView>((set) => ({
  stage: 0,
  stageConfirmed: 0,
  progress: 0,
  ready: false,
  engaged: false,
  presenting: false,
  enterable: false,
  live: false,
  status: 'waiting-for-spacecraft',
  dprOverride: null,
  set: (patch) => set(patch),
}))

export interface BootRenderer {
  gl: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.Camera
  invalidate: (frames?: number) => void
}

interface QueuedTask extends BootTask {
  priority: TaskPriority
  weight: number
  required: boolean
  slices: number
  ms: number
  error: string
}

const IDLE_BUDGET_MS = 6
const SPRINT_BUDGET_MS = 9
const PROTECTED_BUDGET_MS = 2.5
const MAX_BOOT_MS = 20000

/**
 * Reserved task weights. Declared up front so the progress denominator is
 * stable from the first frame: a task registered later can never make the
 * cockpit ring jump backwards.
 */
const RESERVED: Record<string, number> = {
  'audio.forge': 3,
  'hex.arm': 10,
  'gpu.residency': 8,
  'pre-reveal.drawing-buffer': 4,
  'pre-reveal.present': 2,
}
const RESERVED_TOTAL = Object.values(RESERVED).reduce((sum, w) => sum + w, 0)
const WEIGHT_TOTAL = STAGE_WEIGHT_TOTAL + RESERVED_TOTAL

const queue: QueuedTask[] = []
const finished = new Map<string, { ms: number; slices: number; error: string }>()
const protections = new Set<string>()

let renderer: BootRenderer | null = null
let pumping = false
let rafId = 0
let startedAt = 0
let assemblyAllowed = false
let assemblyStartedAt = 0
let stageCursor = 0
let stageAwaiting = 0
let stageWeightDone = 0
let taskWeightDone = 0
let progress = 0
let engaged = false
let forcedFinish = false
let paintFrames = 0

const diagnostics = {
  assemblyAllowedAt: 0,
  assemblyStartedAt: 0,
  presentingAt: 0,
  readyAt: 0,
  engagedAt: 0,
  liveAt: 0,
  status: 'waiting-for-spacecraft',
  stage: 0,
  stageConfirmed: 0,
  stagesTotal: STAGE_PLAN.length,
  progress: 0,
  ready: false,
  forcedFinish: false,
  ticks: 0,
  skippedHidden: 0,
  skippedProtected: 0,
  longestSliceMs: 0,
  longestTickMs: 0,
  tasksQueued: 0,
  tasksDone: 0,
  taskErrors: [] as string[],
  renderer: '',
  residencySkipped: '',
}

function now() {
  return Math.round(performance.now() - startedAt)
}

function setStatus(status: string) {
  diagnostics.status = status
  useBoot.getState().set({ status })
}

function publishProgress() {
  const done = stageWeightDone + taskWeightDone
  // The last per-mille belongs to the measured present: a visitor must never
  // see 100 % from arithmetic alone.
  const next = Math.min(0.999, Math.max(0, done / WEIGHT_TOTAL))
  progress = Math.max(progress, next)
  diagnostics.progress = Math.round(progress * 1000) / 1000
  const view = useBoot.getState()
  if (Math.abs(view.progress - progress) > 0.003) view.set({ progress })
}

function completeTask(task: QueuedTask) {
  taskWeightDone += task.weight
  finished.set(task.id, {
    ms: Math.round(task.ms * 10) / 10,
    slices: task.slices,
    error: task.error,
  })
  diagnostics.tasksDone++
  if (task.error) diagnostics.taskErrors.push(`${task.id}: ${task.error}`)
  publishProgress()
}

/** Register boot work. Re-posting a queued or finished id is a no-op. */
export function post(task: BootTask) {
  if (finished.has(task.id) || queue.some((t) => t.id === task.id)) return
  const queued: QueuedTask = {
    priority: task.priority ?? 1,
    weight: RESERVED[task.id] ?? task.weight ?? 1,
    // After the watchdog fires, nothing may gate the entry any more: late work
    // still runs when there is budget, but it can never block the reveal.
    required: forcedFinish ? false : task.required ?? true,
    slices: 0,
    ms: 0,
    error: '',
    ...task,
    id: task.id,
  }
  queue.push(queued)
  diagnostics.tasksQueued++
  publishProgress()
}

export function cancel(id: string) {
  const index = queue.findIndex((t) => t.id === id)
  if (index >= 0) queue.splice(index, 1)
}

export function isFinished(id: string) {
  return finished.has(id)
}

/**
 * Protected window: a hand-authored animation is playing. Only reveal-critical
 * work runs and the budget shrinks so the animation owns the frame.
 */
export function protect(key: string) {
  protections.add(key)
}

export function release(key: string) {
  protections.delete(key)
}

export function isProtected() {
  return protections.size > 0
}

/** The cockpit has painted its own first frame; island assembly may begin. */
export function allowAssembly() {
  if (assemblyAllowed) return
  assemblyAllowed = true
  diagnostics.assemblyAllowedAt = now()
  setStatus('assembling')
}

export function registerRenderer(next: BootRenderer | null) {
  renderer = next
}

/**
 * One more real presented frame from the island's own frame loop — never from a
 * timer, and never from a synthetic percentage.
 */
export function markPresenting() {
  paintFrames++
  const view = useBoot.getState()
  if (!view.presenting && paintFrames >= 2) {
    view.set({ presenting: true })
    diagnostics.presentingAt = now()
  }
}

/** Re-publish the derived "the CTA may be pressed" verdict. */
function publishEnterable() {
  const view = useBoot.getState()
  // The watchdog path seals the plan itself and drops the loader tasks, so it
  // must not then wait for tasks that were deliberately cancelled.
  const enterable = forcedFinish
    ? view.presenting
    : view.presenting &&
      assemblySealed() &&
      isFinished('gpu.residency') &&
      isFinished('hex.arm')
  if (enterable !== view.enterable) {
    view.set({ enterable })
    if (enterable && !view.ready) setStatus('enterable')
  }
}

export function confirmStage(at: number) {
  if (stageAwaiting !== at) return
  stageAwaiting = 0
  const def = STAGE_PLAN.find((s) => s.at === at)
  stageWeightDone += def?.weight ?? 0
  diagnostics.stageConfirmed = at
  useBoot.getState().set({ stageConfirmed: at })
  publishProgress()
  // Unlock the next slice straight away: the confirmation arrives in the frame
  // that presents this one, so waiting for another pump tick would only add a
  // frame of latency per stage without adding any safety.
  if (pumping && assemblyAllowed && stageCursor < STAGE_PLAN.length) advanceStage()
}

function advanceStage(): boolean {
  if (stageAwaiting) return false
  const next = STAGE_PLAN[stageCursor]
  if (!next) return true
  stageCursor++
  stageAwaiting = next.at
  diagnostics.stage = next.at
  useBoot.getState().set({ stage: next.at })
  // SEAL mounts no content of its own. It is the marker that says the whole
  // island now exists, which is what the HEX pre-arm, the shader residency pass
  // and the world scans wait for. The previous stage's confirmation already
  // proved a real presented frame, so seal it in the same tick.
  if (next.at === FINAL_STAGE) confirmStage(next.at)
  return false
}

/** Everything except the reveal-critical tail. */
function pendingRequired() {
  if (stageAwaiting !== 0 || stageCursor < STAGE_PLAN.length) return true
  return queue.some((t) => t.required && t.priority !== 0)
}

/** Assembly complete: every stage committed and confirmed by a real frame. */
export function assemblySealed() {
  return stageCursor >= STAGE_PLAN.length && stageAwaiting === 0
}

/** The exact drawing-buffer ratio the visitor will see once the island is live. */
export function targetDpr() {
  const dpr = useStore.getState().quality === 'high' ? [1, 1.6] : 1
  if (typeof window === 'undefined') return Array.isArray(dpr) ? dpr[1] : dpr
  const ratio = window.devicePixelRatio || 1
  return Array.isArray(dpr) ? Math.min(Math.max(dpr[0], ratio), dpr[1]) : dpr
}

/** Intermediate steps, so the reveal is never a single large realloc. */
const DPR_STEPS = [0.5, 0.75]

/**
 * Presented-frame barrier. A pump slice is synchronous, so the frames it asks
 * for can only be counted on a LATER slice: the marker records where the wait
 * started and the caller returns false until enough real frames have passed.
 */
function presentedFramesSince(marker: { at: number }, frames: number) {
  if (marker.at < 0) {
    marker.at = paintFrames
    return false
  }
  return paintFrames - marker.at >= frames
}

/**
 * Reveal-critical tail. The visitor's first island frame must not be a
 * framebuffer reallocation, so the hidden island walks its drawing buffer up to
 * the exact ratio it will be seen at and presents real frames at every step.
 */
function postRevealTasks() {
  post({
    id: 'gpu.residency',
    priority: 1,
    required: true,
    // After the pre-arm: the Reality Rewrite sets `needsUpdate` on every
    // patched material, so linking before it would link the wrong variants.
    when: () => assemblySealed() && isFinished('hex.arm'),
    run: () => residencySlice(),
  })

  const ladderMark = { at: -1 }
  let dprStep = 0
  post({
    id: 'pre-reveal.drawing-buffer',
    priority: 0,
    weight: RESERVED['pre-reveal.drawing-buffer'],
    required: true,
    when: () => (engaged || forcedFinish) && !pendingRequired(),
    run: () => {
      const r = renderer
      if (!r) return false
      const view = useBoot.getState()
      const target = targetDpr()
      const ladder = [...DPR_STEPS.filter((step) => step < target - 0.001), target]
      if (dprStep >= ladder.length) return true
      const wanted = ladder[dprStep]
      if (view.dprOverride !== wanted) {
        // One reallocation per step, then two presented frames at that size
        // before the next one: the composer's target chain, the shadow map and
        // the drawing buffer all settle while the cockpit still covers us.
        view.set({ dprOverride: wanted })
        ladderMark.at = -1
        r.invalidate(2)
        return false
      }
      r.invalidate(2)
      if (!presentedFramesSince(ladderMark, 2)) return false
      dprStep++
      return dprStep >= ladder.length
    },
  })

  const presentMark = { at: -1 }
  post({
    id: 'pre-reveal.present',
    priority: 0,
    weight: RESERVED['pre-reveal.present'],
    required: true,
    when: () => (engaged || forcedFinish) && !pendingRequired(),
    run: () => {
      const r = renderer
      if (!r) return false
      const ctx = r.gl.getContext()
      if (ctx.isContextLost()) return false
      if (Math.abs((useBoot.getState().dprOverride ?? 0) - targetDpr()) > 0.001) return false
      r.invalidate(2)
      if (!presentedFramesSince(presentMark, 2)) return false
      const view = useBoot.getState()
      if (!view.ready) {
        view.set({ ready: true, presenting: true, progress: 1 })
        progress = 1
        diagnostics.progress = 1
        diagnostics.ready = true
        diagnostics.readyAt = now()
        setStatus('ready')
        // Every existing consumer of the legacy island store now reads a
        // measured value instead of the old "piano list is empty" shortcut.
        useStore.getState().setReady()
      }
      return true
    },
  })
}

/* ── GPU residency ───────────────────────────────────────────────────────── */

/**
 * Link every program the visitor's first island frame will need, one object per
 * slice, against the DEFAULT framebuffer.
 *
 * three.js derives a program's output colour space from the render target bound
 * at compile time (`getUnlitUniformColorSpace` / `outputColorSpace` in
 * WebGLPrograms): a private WebGLRenderTarget links Linear-output variants that
 * never match the on-screen sRGB programs. That is exactly why the earlier
 * private-target prewarm experiments prelinked 32 extra variants and still
 * stalled 4.1-4.8 s on Metal. Compiling with nothing bound produces the real
 * variants, and `compile()` is CPU/driver-side only — it never rasterizes.
 */
let residencyList: THREE.Object3D[] = []
let residencyIndex = 0
let residencyStarted = false
let residencyPending = 0
let residencySlices = 0
const RESIDENCY_MAX_SLICES = 900

/**
 * One representative object per program identity. `gl.compile()` walks the
 * object it is given, so 2 000 scene objects would mean 2 000 promises and
 * timers for roughly 120 distinct programs; instancing is the one object-level
 * flag that changes the program, so it is part of the identity. Invisible
 * branches are included on purpose: the UEH campus is `visible = false` until
 * the Reality Rewrite reveals it, and its programs are the ones that used to be
 * linked on the first song.
 */
function collectResidencyTargets(scene: THREE.Object3D) {
  const list: THREE.Object3D[] = []
  const seen = new Set<string>()
  scene.traverse((o) => {
    const any = o as THREE.Object3D & {
      isMesh?: boolean
      isPoints?: boolean
      isLine?: boolean
      isSprite?: boolean
      isInstancedMesh?: boolean
      material?: THREE.Material | THREE.Material[]
    }
    if (!(any.isMesh || any.isPoints || any.isLine || any.isSprite)) return
    if (!any.material) return
    const materials = Array.isArray(any.material) ? any.material : [any.material]
    const key =
      (any.isInstancedMesh ? 'i|' : 'p|') +
      materials.map((m) => (m ? m.uuid : 'none')).join(',')
    if (seen.has(key)) return
    seen.add(key)
    list.push(o)
  })
  return list
}

let residencySkipped = ''

function residencySlice() {
  const r = renderer
  if (!r) return false
  if (!residencyStarted) {
    residencyStarted = true
    // Preserved from the original first-landing preflight: an already
    // overloaded software renderer must not have more first-visit work piled
    // onto it. It stays fully functional — its programs are linked by the real
    // reveal frames exactly as they were before this redesign.
    const ctx = r.gl.getContext()
    const dbg = ctx.getExtension('WEBGL_debug_renderer_info')
    const name = String(
      ctx.getParameter(dbg?.UNMASKED_RENDERER_WEBGL ?? ctx.RENDERER) ?? '',
    )
    diagnostics.renderer = name
    if (/SwiftShader|Software|llvmpipe/i.test(name)) {
      residencySkipped = 'software-renderer'
      diagnostics.residencySkipped = residencySkipped
      return true
    }
    residencyList = collectResidencyTargets(r.scene)
  }
  residencySlices++
  if (residencyIndex >= residencyList.length || residencySlices > RESIDENCY_MAX_SLICES) {
    // Let the driver finish the last links before declaring residency. Anything
    // still outstanding is linked by the two presented reveal frames instead,
    // so a machine that never settles still reaches the entry gate.
    return residencyPending === 0 || residencySlices > RESIDENCY_MAX_SLICES
  }
  const gl = r.gl
  const bound = gl.getRenderTarget()
  if (bound) gl.setRenderTarget(null)
  const began = performance.now()
  try {
    while (
      residencyIndex < residencyList.length &&
      performance.now() - began < IDLE_BUDGET_MS * 0.8
    ) {
      const object = residencyList[residencyIndex++]
      if (!object) continue
      residencyPending++
      void gl
        .compileAsync(object, r.camera, r.scene)
        .catch(() => undefined)
        .finally(() => {
          residencyPending--
        })
    }
  } finally {
    if (bound) gl.setRenderTarget(bound)
  }
  return false
}

/* ── pump ────────────────────────────────────────────────────────────────── */

function pump() {
  rafId = requestAnimationFrame(pump)
  diagnostics.ticks++

  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
    diagnostics.skippedHidden++
    return
  }
  if (!assemblyAllowed) {
    // The cockpit is still painting its own first frame. Do nothing at all: the
    // shared main thread belongs to the spacecraft.
    return
  }
  if (!assemblyStartedAt) {
    assemblyStartedAt = performance.now()
    diagnostics.assemblyStartedAt = now()
  }
  if (!forcedFinish && performance.now() - assemblyStartedAt > MAX_BOOT_MS) {
    // A machine that cannot finish the paced boot must still be enterable.
    // Drop every remaining loader task, seal the plan so the rest of the island
    // commits in one block (exactly the original pre-redesign behaviour) and let
    // the reveal tail run at once. Nothing is left waiting on a task that will
    // never finish.
    forcedFinish = true
    diagnostics.forcedFinish = true
    for (const task of [...queue]) if (task.priority !== 0) cancel(task.id)
    stageCursor = STAGE_PLAN.length
    stageAwaiting = FINAL_STAGE
    stageWeightDone = STAGE_WEIGHT_TOTAL
    diagnostics.stage = FINAL_STAGE
    useBoot.getState().set({ stage: FINAL_STAGE, stageConfirmed: FINAL_STAGE })
    confirmStage(FINAL_STAGE)
    publishProgress()
    setStatus('forced-finish')
  }

  const protectedNow = protections.size > 0
  const readyNow = useBoot.getState().ready
  // While the visitor is already waiting on the warp, the reveal path must keep
  // moving even inside a protected window.
  const sprint = engaged && !readyNow
  const inputPending =
    (navigator as Navigator & { scheduling?: { isInputPending?: () => boolean } }).scheduling
      ?.isInputPending?.() ?? false

  let budget = protectedNow ? PROTECTED_BUDGET_MS : engaged ? SPRINT_BUDGET_MS : IDLE_BUDGET_MS
  if (sprint) budget = SPRINT_BUDGET_MS
  if (inputPending && !sprint) budget = protectedNow ? 0 : 1.5
  if (forcedFinish && !protectedNow) budget = Math.max(budget, SPRINT_BUDGET_MS)
  if (budget <= 0) {
    diagnostics.skippedProtected++
    return
  }

  const began = performance.now()
  for (let i = 0; i < queue.length; i++) {
    if (performance.now() - began >= budget) break
    const task = queue[i]
    if (!task) continue
    if (protectedNow && task.priority !== 0 && !sprint) {
      diagnostics.skippedProtected++
      continue
    }
    if (task.when && !task.when()) continue
    const sliceStart = performance.now()
    task.slices++
    let done = false
    try {
      done = task.run() === true
    } catch (error) {
      task.error = String(error)
      done = true
      console.warn('[ORBITA boot] task failed, continuing:', task.id, error)
    }
    const sliceMs = performance.now() - sliceStart
    task.ms += sliceMs
    if (sliceMs > diagnostics.longestSliceMs) diagnostics.longestSliceMs = sliceMs
    if (done) {
      queue.splice(i, 1)
      i--
      completeTask(task)
      publishEnterable()
    }
  }

  // Assembly is a React commit, driven from the same pump so it inherits the
  // exact same budget discipline as every other loader task.
  if (stageAwaiting === 0 && stageCursor < STAGE_PLAN.length) advanceStage()
  publishEnterable()

  diagnostics.longestTickMs = Math.max(diagnostics.longestTickMs, performance.now() - began)
}

export function start() {
  if (pumping) return
  pumping = true
  startedAt = performance.now()
  postRevealTasks()
  publishProgress()
  rafId = requestAnimationFrame(pump)
}

export function stop() {
  if (!pumping) return
  pumping = false
  cancelAnimationFrame(rafId)
}

/**
 * The reveal tail is allowed to run. Normally the cockpit CTA does this; the
 * island-only recovery path (the spacecraft failed to load, so there is no warp
 * to synchronize with) requests it directly, and the watchdog requests it when
 * a machine cannot finish the paced boot.
 */
export function requestReveal() {
  markEngaged()
}

/** The visitor pressed the cockpit CTA: finish the remaining work at speed. */
export function markEngaged() {
  if (engaged) return
  engaged = true
  diagnostics.engagedAt = now()
  useBoot.getState().set({ engaged: true })
  if (!useBoot.getState().ready) setStatus('warp-sprinting')
}

/** The island is on screen: hand the frame loop back to the game. */
export function markLive() {
  const view = useBoot.getState()
  if (view.live) return
  diagnostics.liveAt = now()
  // dprOverride is released, not the verdict: the Canvas falls back to the
  // original reviewed expression, whose value for 'playing' is exactly the
  // ratio the ladder already reached, so no reallocation happens at the switch.
  view.set({ live: true, dprOverride: null })
  setStatus('live')
  for (const task of [...queue]) if (task.priority === 2) cancel(task.id)
}

export function snapshot() {
  return {
    ...diagnostics,
    queued: queue.map((t) => ({
      id: t.id,
      priority: t.priority,
      slices: t.slices,
      ms: Math.round(t.ms),
    })),
    finished: Object.fromEntries(finished.entries()),
    protections: [...protections.keys()],
    assemblyAllowed,
    engaged,
    targetDpr: targetDpr(),
    residencyTargets: residencyList.length,
    residencyDone: residencyIndex,
    residencySkipped,
    budget: protections.size ? PROTECTED_BUDGET_MS : engaged ? SPRINT_BUDGET_MS : IDLE_BUDGET_MS,
  }
}

if (typeof window !== 'undefined') {
  ;(window as unknown as { __orbitaBoot?: unknown }).__orbitaBoot = diagnostics
  ;(window as unknown as { __orbitaBootSnapshot?: () => unknown }).__orbitaBootSnapshot = snapshot
}
