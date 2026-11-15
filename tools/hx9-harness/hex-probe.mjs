/**
 * ORBITA first-HEX activation cost — the cheap, OOM-safe probe.
 *
 * `hex-measure.mjs` records everything and therefore holds two full WebGL
 * scenes plus unbounded frame arrays in a 3 GB sandbox; it was repeatedly
 * OOM-killed. This probe answers the one question that matters for Problem 2,
 * at a small viewport, with every array capped:
 *
 *   when the visitor activates their first song, how long is the main thread
 *   blocked, which task is it, and does it happen again on the second song?
 *
 * Usage: node hex-probe.mjs --out=name.json [--speed=N] [--w=560] [--h=360]
 */
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {launch} from './chromium.mjs'

const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1]
const out = resolve(import.meta.dirname, 'evidence', arg('out') || 'hex-probe.json')
const SPEED = Number(arg('speed') || 12)
const W = Number(arg('w') || 560)
const H = Number(arg('h') || 360)
const BASE = process.env.BASE || 'http://127.0.0.1:4173/'
mkdirSync(resolve(import.meta.dirname, 'evidence'), {recursive: true})

const log = (...a) => console.log('[probe]', ...a)
const r1 = n => Math.round(n * 10) / 10
const CAP = 4000

const browser = await launch({width: W, height: H})
const page = await browser.newPage()

await page.evaluateOnNewDocument(() => {
  const p = {gaps: [], tasks: [], marks: []}
  window.__hp = p
  const cap = a => { if (a.length > 4000) a.splice(0, a.length - 4000) }
  window.__hpMark = (n, x) => { p.marks.push({n, t: Math.round(performance.now()), ...x}); cap(p.marks) }
  let last = performance.now()
  let primed = false
  const tick = now => {
    // Two frames are needed before the first delta is meaningful.
    if (primed) { p.gaps.push(Math.round(now - last)); cap(p.gaps) }
    primed = true
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        p.tasks.push({t: Math.round(e.startTime), d: Math.round(e.duration)})
        cap(p.tasks)
      }
    }).observe({entryTypes: ['longtask']})
  } catch {}
  // Attribute the big tasks: which audio/GL entry point ran inside them.
  const AC = window.AudioContext
  if (AC) {
    const Ctor = function (...a) {
      const ctx = new AC(...a)
      window.__hpMark('audioContext.created', {state: ctx.state})
      for (const fn of ['decodeAudioData', 'createMediaElementSource', 'createConvolver', 'createAnalyser', 'createBufferSource']) {
        const o = ctx[fn].bind(ctx)
        ctx[fn] = (...args) => {
          const t0 = performance.now()
          const res = o(...args)
          const ms = performance.now() - t0
          if (ms > 4) window.__hpMark('audio.' + fn, {ms: Math.round(ms)})
          return res
        }
      }
      window.__ctx = ctx
      return ctx
    }
    Ctor.prototype = AC.prototype
    window.AudioContext = Ctor
  }
  const P = HTMLMediaElement.prototype
  for (const fn of ['play', 'load']) {
    const orig = P[fn]
    P[fn] = function (...a) {
      window.__hpMark('media.' + fn, {src: (this.currentSrc || this.src || '').split('/').pop().slice(0, 40), ready: this.readyState})
      return orig.apply(this, a)
    }
  }
  const gcs = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const c = gcs.call(this, type, ...rest)
    if (c && /webgl/.test(type) && !c.__p) {
      c.__p = true
      const ca = c.compileAsync?.bind(c)
      if (ca) c.compileAsync = (...a) => { window.__hpMark('gl.compileAsync'); return ca(...a) }
      const cp = c.createProgram
      let n = 0
      c.createProgram = function () { if (n++ < 400) window.__hpMark('gl.createProgram'); return cp.call(this) }
    }
    return c
  }
})

const errors = []
page.on('console', m => { if (m.type() === 'error' && !/DevTools|Download the React/.test(m.text())) errors.push(m.text().slice(0, 180)) })
page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 180)))
page.on('crash', () => errors.push('renderer crashed'))

const res = {speed: SPEED, viewport: [W, H]}
const snap = async label => {
  const s = await page.evaluate(() => {
    const p = window.__hp || {gaps: [], tasks: [], marks: []}
    const gaps = p.gaps.splice(0), tasks = p.tasks.splice(0), marks = p.marks.splice(0)
    return {gaps, tasks, marks}
  })
  const g = [...s.gaps].sort((a, b) => a - b)
  const q = f => g.length ? g[Math.min(g.length - 1, Math.floor(g.length * f))] : null
  res[label] = {
    frames: g.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: g[g.length - 1] ?? null,
    over100: g.filter(x => x > 100).length, over300: g.filter(x => x > 300).length,
    over1000: g.filter(x => x > 1000).length,
    longTasks: s.tasks.slice(-40),
    maxTask: s.tasks.reduce((a, b) => (b.d > (a?.d ?? 0) ? b : a), null),
    marks: s.marks.slice(-80),
  }
  log(label, JSON.stringify({n: res[label].frames, p50: res[label].p50, p95: res[label].p95,
    max: res[label].max, over1000: res[label].over1000, maxTask: res[label].maxTask}))
}

const DIRECT = process.argv.includes('--direct')
log('boot', W + 'x' + H, DIRECT ? '(island only)' : '(full journey)')
await page.goto(BASE + '?hx9DiagnosticSpeed=' + SPEED, {waitUntil: 'domcontentloaded', timeout: 240000})
if (DIRECT) {
  // Not supported: mounting the island without the cockpit requires a
  // production hook that would ship. Both real contexts are kept instead, and
  // the probe simply measures from the moment the cockpit is released (its
  // iframe unmounts on `phase === 'playing'`), which is when the island owns
  // the only remaining WebGL context.
  res.note = 'direct mode unsupported; measuring after cockpit release'
  res.cockpitReadyAt = null
  await new Promise(r => setTimeout(r, 100))
  await snap('assembly')
} else {
  const stage = await page.waitForSelector('iframe[title*="cockpit"]', {timeout: 180000}).catch(() => null)
  if (!stage) { res.fatal = 'no cockpit iframe'; writeFileSync(out, JSON.stringify(res, null, 2)); await browser.close(); process.exit(1) }
  await page.waitForFunction(
    () => !!document.querySelector('iframe[title*="cockpit"]')?.contentDocument?.querySelector('.hx9-enter'),
    {timeout: 600000, polling: 250})
  res.cockpitReadyAt = r1(await page.evaluate(() => performance.now()))
  await snap('assembly')

  log('engage')
  await page.evaluate(() => document.querySelector('iframe[title*="cockpit"]').contentDocument.querySelector('.hx9-enter').click())
  await page.waitForFunction(() => window.__orbitaEntryGate?.ready === true, {timeout: 600000, polling: 250})
  res.islandReadyAt = r1(await page.evaluate(() => performance.now()))
  log('island ready', res.islandReadyAt)
  await snap('flight')
}

// The cockpit iframe unmounts when the island becomes the game. Waiting for
// that keeps only ONE WebGL context alive, which both matches production after
// the transition and stops this 3 GB box from OOM-killing the renderer.
await page.waitForFunction(
  () => !document.querySelector('iframe[title*="cockpit"]'),
  {timeout: 120000, polling: 250}).catch(() => {})
res.cockpitReleasedAt = r1(await page.evaluate(() => performance.now()))
log('cockpit released', res.cockpitReleasedAt)

// Let the landing settle. This is the window the warm queue is supposed to use.
await new Promise(r => setTimeout(r, 4000))
res.hexPrepBefore = await page.evaluate(() => window.__orbitaHexShaderPrep || null)
log('warm queue at landing', JSON.stringify({
  status: res.hexPrepBefore?.status,
  compiled: res.hexPrepBefore?.compiledShaders, of: res.hexPrepBefore?.totalShaders,
  textures: res.hexPrepBefore?.uploadedTextures, programs: res.hexPrepBefore?.programCount}))
await snap('idle')

const activate = async (track, label) => {
  log('activate', track)
  await page.evaluate(t => { window.__hpMark('user:' + t); window.__orbitaReality.requestReality(t) }, track)
  await page.waitForFunction(() => {
    const st = window.__orbitaReality?.useReality?.getState?.()
    return st?.phase === 'active'
  }, {timeout: 300000, polling: 200}).catch(() => {})
  res[label + 'ActiveAt'] = r1(await page.evaluate(() => performance.now()))
  await new Promise(r => setTimeout(r, 2500))
  await snap(label)
  res[label + 'Prep'] = await page.evaluate(() => window.__orbitaHexShaderPrep || null)
}

await activate('mua-ha', 'hex1')
// Retract, then summon again: the second activation must cost nothing.
await page.evaluate(() => window.__orbitaReality.dismissReality())
await page.waitForFunction(() => window.__orbitaReality?.useReality?.getState?.().phase === 'idle', {timeout: 300000, polling: 250}).catch(() => {})
await new Promise(r => setTimeout(r, 1500))
await activate('mua-ha', 'hex2')

res.consoleErrors = errors.slice(0, 12)
writeFileSync(out, JSON.stringify(res, null, 2))
log('wrote', out)
await browser.close()
