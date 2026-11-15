/**
 * ORBITA first-HEX measurement.
 *
 * Boots the real published build, completes the HX-9 flight, then fires the
 * visitor's first "Mùa Hạ Thứ 18" sheet activation and records the whole
 * first-use cost: network, media element, WebAudio graph, shader programs,
 * long tasks, frame gaps and the reality state machine.
 *
 * Usage: node hex-measure.mjs --out=name.json [--speed=N]
 */
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {launch} from './chromium.mjs'

const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1]
const out = resolve(import.meta.dirname, 'evidence', arg('out') || 'hex.json')
const SPEED = Number(arg('speed') || 12)
const TRACK = arg('track') || 'mua-ha'
const BASE = process.env.BASE || 'http://127.0.0.1:4173/'
const SHOTS = resolve(import.meta.dirname, 'evidence/shots')
mkdirSync(SHOTS, {recursive:true})

const log = (...a) => console.log('[hex]', ...a)
const r1 = n => Math.round(n * 10) / 10

const browser = await launch({width: 900, height: 560})
const page = await browser.newPage()

await page.evaluateOnNewDocument(() => {
  const p = {frames: [], longTasks: [], loaf: [], res: [], marks: [], media: [], gl: []}
  window.__p = p
  const mark = (n, x) => p.marks.push({n, t: Math.round(performance.now()), ...x})
  window.__mark = mark
  let last = performance.now()
  const tick = now => { p.frames.push(now - last); last = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) p.longTasks.push({t: Math.round(e.startTime), d: Math.round(e.duration)}) }).observe({entryTypes: ['longtask']}) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) p.loaf.push({t: Math.round(e.startTime), d: Math.round(e.duration), blocking: Math.round(e.blockingDuration), scripts: e.scripts?.length ?? 0}) }).observe({entryTypes: ['long-animation-frame']}) } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) p.res.push({n: e.name.split('/').pop().slice(0, 36), s: Math.round(e.startTime), e: Math.round(e.responseEnd), kb: Math.round((e.transferSize || e.encodedBodySize || 0) / 1024)}) }).observe({type: 'resource', buffered: true}) } catch {}

  // Media + WebAudio attribution: what does the first activation really pay?
  const P = HTMLMediaElement.prototype
  for (const fn of ['play', 'load']) {
    const orig = P[fn]
    P[fn] = function (...a) {
      const el = this
      mark('media.' + fn, {src: (el.currentSrc || el.src || '').split('/').pop().slice(0, 40), ready: el.readyState})
      const ev = ['loadedmetadata', 'canplay', 'playing', 'error', 'stalled', 'waiting']
      if (!el.__probed) {
        el.__probed = true
        for (const name of ev) el.addEventListener(name, () => mark('media.' + name, {src: (el.currentSrc || '').split('/').pop().slice(0, 40)}), {once: true})
      }
      return orig.apply(this, a)
    }
  }
  const AC = window.AudioContext
  if (AC) {
    const Orig = AC
    const Ctor = function (...a) {
      const ctx = new Orig(...a)
      mark('audioContext.created', {state: ctx.state})
      ctx.addEventListener?.('statechange', () => mark('audioContext.' + ctx.state))
      for (const fn of ['decodeAudioData', 'createMediaElementSource', 'createConvolver', 'createAnalyser']) {
        const o = ctx[fn].bind(ctx)
        ctx[fn] = (...args) => {
          const t0 = performance.now()
          mark('ctx.' + fn + '.begin')
          const res = o(...args)
          mark('ctx.' + fn + '.end', {ms: Math.round(performance.now() - t0)})
          return res
        }
      }
      window.__ctx = ctx
      return ctx
    }
    Ctor.prototype = Orig.prototype
    window.AudioContext = Ctor
  }
  // GPU program creation on whatever canvas the island ends up with.
  const gcs = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const c = gcs.call(this, type, ...rest)
    if (c && /webgl/.test(type) && !c.__patched) {
      c.__patched = true
      const cp = c.createProgram
      c.createProgram = function () {
        mark('gl.createProgram')
        return cp.call(this)
      }
      const us = c.useProgram
      c.useProgram = function (p) {
        this.__uses = (this.__uses || 0) + 1
        return us.call(this, p)
      }
    }
    return c
  }
})

const errors = []
page.on('console', m => { if (m.type() === 'error' && !/DevTools|Download the React/.test(m.text())) errors.push(m.text().slice(0, 200)) })
page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 200)))

log('boot')
await page.goto(BASE + '?hx9DiagnosticSpeed=' + SPEED, {waitUntil: 'domcontentloaded', timeout: 180000})
await page.waitForSelector('iframe[title*="cockpit"]', {timeout: 120000})
await page.waitForFunction(() => !!document.querySelector('iframe[title*="cockpit"]')?.contentDocument?.querySelector('.hx9-enter'), {timeout: 300000, polling: 200})
const res = {speed: SPEED, track: TRACK}
res.cockpitReadyAt = r1(await page.evaluate(() => performance.now()))
await page.evaluate(() => document.querySelector('iframe[title*="cockpit"]').contentDocument.querySelector('.hx9-enter').click())
await page.waitForFunction(() => window.__orbitaEntryGate?.ready === true, {timeout: 300000, polling: 200})
res.islandReadyAt = r1(await page.evaluate(() => performance.now()))
log('island ready at', res.islandReadyAt)

// give the landing its own settle before the first exhibit interaction
await new Promise(r => setTimeout(r, 4000))
res.hexPrep = await page.evaluate(() => window.__orbitaHexShaderPrep || null)
res.hexPrepStatus = res.hexPrep?.status

const stats = f => {
  if (!f?.length) return null
  const s = [...f].sort((a, b) => a - b)
  const q = p => r1(s[Math.min(s.length - 1, Math.floor(s.length * p))])
  return {n: s.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: r1(s[s.length - 1]),
    over100: s.filter(x => x > 100).length, over300: s.filter(x => x > 300).length}
}

// snapshot frame health immediately before first activation
res.preFrames = await page.evaluate(() => ({frames: window.__p.frames.splice(0), lt: window.__p.longTasks.splice(0), loaf: window.__p.loaf.splice(0)}))
res.preFrames = {stats: stats(res.preFrames.frames), longTasks: res.preFrames.lt, loaf: res.preFrames.loaf}
await page.screenshot({path: resolve(SHOTS, '10-hex-before.png')})

log('first HEX activation')
const clicked = await page.evaluate(t => {
  window.__mark('user:hex-activate')
  window.__orbitaReality.requestReality(t)
  return Math.round(performance.now())
}, TRACK)
res.activateAt = clicked

// watch the state machine until it reaches 'active'
const phases = []
let last = null
const deadline = Date.now() + 180000
while (Date.now() < deadline) {
  const s = await page.evaluate(() => {
    const st = window.__orbitaReality.useReality.getState()
    return {t: Math.round(performance.now()), phase: st.phase, track: st.track,
      ignite: Math.round((window.__orbitaReality.rt.ignite) * 100) / 100,
      rain: Math.round(window.__orbitaReality.rt.rain * 100) / 100}
  })
  if (s.phase !== last) { phases.push(s); log('phase', s.phase, 'at', s.t, 'ignite', s.ignite); last = s.phase }
  if (s.phase === 'active') break
  // A software-rasterised island can spend seconds inside one frame; the CDP
  // evaluate must not be counted as a failure in that case.
  await new Promise(r => setTimeout(r, 250))
}
res.phases = phases
await page.screenshot({path: resolve(SHOTS, '11-hex-active.png')})
await new Promise(r => setTimeout(r, 3000))
await page.screenshot({path: resolve(SHOTS, '12-hex-steady.png')})

res.post = await page.evaluate(() => {
  const p = window.__p
  return {frames: p.frames, longTasks: p.longTasks, loaf: p.loaf, res: p.res, marks: p.marks}
})
res.postStats = stats(res.post.frames)
res.audio = await page.evaluate(() => {
  const ctx = window.__ctx
  return ctx ? {state: ctx.state, sampleRate: ctx.sampleRate, baseLatency: ctx.baseLatency,
    currentTime: Math.round(ctx.currentTime * 100) / 100} : null
})
res.consoleErrors = errors.slice(0, 20)
delete res.post.frames
writeFileSync(out, JSON.stringify(res, null, 2))
log('wrote', out, 'frames', JSON.stringify(res.postStats))
await browser.close()
