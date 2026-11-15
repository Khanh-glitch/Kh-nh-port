/**
 * ORBITA lifecycle measurement.
 *
 * Runs the real published build (offline CDN stand-in) and records, per
 * browsing-context window (top page and the HX-9 iframe — same process, same
 * main thread, which is the whole point):
 *   · every animation frame and its interval
 *   · every long task (with Long Animation Frame attribution when available)
 *   · every ORBITA_SPACE_* message and the gate state at that instant
 *   · every resource fetch/decode window
 * Then it clicks the cockpit's own enter control and records the same thing
 * through the warp and the island handoff, plus screenshots.
 *
 * Usage: node measure.mjs --out=name.json [--speed=N] [--w=1280] [--h=720]
 */
import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {launch} from './chromium.mjs'

const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1]
const out = resolve(import.meta.dirname, 'evidence', arg('out') || 'measure.json')
const SPEED = Number(arg('speed') || 1)
const W = Number(arg('w') || 900)
const H = Number(arg('h') || 560)
const BASE = process.env.BASE || 'http://127.0.0.1:4173/'
mkdirSync(resolve(import.meta.dirname, 'evidence/shots'), {recursive:true})

const log = (...a) => console.log('[measure]', ...a)
const r1 = n => Math.round(n * 10) / 10

const browser = await launch({width: W, height: H})
const page = await browser.newPage()

await page.evaluateOnNewDocument(() => {
  const p = {
    t0: performance.now(), marks: [], frames: [], longTasks: [], loaf: [],
    events: [], resources: [],
  }
  const W2 = window
  W2.__probe = p
  const mark = (name, extra) => p.marks.push({name, t: Math.round(performance.now()), ...extra})
  W2.__mark = mark

  let last = performance.now()
  const tick = now => { p.frames.push(now - last); last = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)

  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) p.longTasks.push({t: Math.round(e.startTime), d: Math.round(e.duration)})
    }).observe({entryTypes: ['longtask']})
  } catch {}

  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) p.loaf.push({
        t: Math.round(e.startTime), d: Math.round(e.duration),
        renderStart: Math.round(e.renderStart), styleLayout: Math.round(e.styleAndLayoutStart),
        blocking: Math.round(e.blockingDuration), scripts: e.scripts?.length ?? 0,
      })
    }).observe({entryTypes: ['long-animation-frame']})
  } catch {}

  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) p.resources.push({
        name: e.name.split('/').pop().slice(0, 40),
        s: Math.round(e.startTime), e: Math.round(e.responseEnd),
        kb: Math.round((e.transferSize || e.encodedBodySize || 0) / 1024),
      })
    }).observe({type: 'resource', buffered: true})
  } catch {}

  // timestamp the protocol in both directions
  const orig = Window.prototype.postMessage
  Window.prototype.postMessage = function (msg, ...rest) {
    if (msg && typeof msg === 'object' && typeof msg.type === 'string' && msg.type.startsWith('ORBITA_SPACE_'))
      mark('send:' + msg.type, {ready: msg.ready})
    return orig.call(this, msg, ...rest)
  }
  W2.addEventListener('message', e => {
    if (e.data && typeof e.data === 'object' && typeof e.data.type === 'string' && e.data.type.startsWith('ORBITA_SPACE_'))
      mark('recv:' + e.data.type, {ready: e.data.ready})
  }, true)
})

const consoleErrors = []
page.on('console', m => { if (m.type() === 'error' && !/DevTools|Download the React/.test(m.text())) consoleErrors.push(m.text().slice(0, 240)) })
page.on('pageerror', e => consoleErrors.push('pageerror ' + String(e).slice(0, 240)))

const url = SPEED > 1 ? BASE + '?hx9DiagnosticSpeed=' + SPEED : BASE
log('goto', url, W + 'x' + H)
const t0 = Date.now()
await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 180000})
const res = {url, viewport: [W, H], domContentLoadedMs: Date.now() - t0}

const shipFrame = async () => (await page.$('iframe[title*="cockpit"]'))?.contentFrame()
await page.waitForSelector('iframe[title*="cockpit"]', {timeout: 120000})
res.iframeAt = r1(await page.evaluate(() => performance.now()))

// The "enter" control appears exactly when the fabrication cinematic finished,
// i.e. all six cockpit assemblies decoded and presented.
const readyWait = Date.now()
await page.waitForFunction(() => {
  const d = document.querySelector('iframe[title*="cockpit"]')?.contentDocument
  return !!d?.querySelector('.hx9-enter')
}, {timeout: 300000, polling: 200})
res.cockpitControlAt = r1(await page.evaluate(() => performance.now()))
res.cockpitControlWallMs = Date.now() - readyWait
log('cockpit control at', res.cockpitControlAt, 'ms')

const snap = async () => {
  const f = await shipFrame()
  const [top, ship] = await Promise.all([
    page.evaluate(() => ({
      gate: window.__orbitaEntryGate || null,
      island: window.__orbitaIslandFirstPaint || null,
      probe: window.__probe ? {
        marks: window.__probe.marks, frames: window.__probe.frames,
        longTasks: window.__probe.longTasks, loaf: window.__probe.loaf.slice(-40),
        resources: window.__probe.resources,
      } : null,
    })),
    f?.evaluate(() => ({
      jump: document.querySelector('.app')?.dataset.jump,
      painted: document.querySelector('.app')?.dataset.spacePainted,
      hx9: window.__orbitaHx9 || null,
      probe: window.__probe ? {
        marks: window.__probe.marks, frames: window.__probe.frames,
        longTasks: window.__probe.longTasks, loaf: window.__probe.loaf.slice(-40),
      } : null,
    })) ?? null,
  ])
  return {top, ship}
}
const stats = frames => {
  if (!frames?.length) return null
  const s = [...frames].sort((a, b) => a - b)
  const q = p => r1(s[Math.min(s.length - 1, Math.floor(s.length * p))])
  return {n: s.length, p50: q(0.5), p95: q(0.95), max: r1(s[s.length - 1]),
    over100: s.filter(x => x > 100).length, over300: s.filter(x => x > 300).length}
}

const phase = async label => {
  const {top, ship} = await snap()
  const out2 = {
    label,
    topGate: top.gate, island: top.island,
    shipJump: ship?.jump, shipHx9: ship?.hx9,
    topFrames: stats(top.probe?.frames), shipFrames: stats(ship?.probe?.frames),
    topLongTasks: (top.probe?.longTasks || []).length,
    shipLongTasks: (ship?.probe?.longTasks || []).length,
    topLoaf: top.probe?.loaf || [], shipLoaf: ship?.probe?.loaf || [],
    marks: [...(top.probe?.marks || []), ...(ship?.probe?.marks || [])].sort((a, b) => a.t - b.t),
  }
  return out2
}

const shot = async n => page.screenshot({path: resolve(import.meta.dirname, 'evidence/shots', n + '.png')})

res.settle = await phase('cockpit-ready')
await new Promise(r => setTimeout(r, 2500))
res.beforeEngage = await phase('pre-engage-idle')
await shot('01-cockpit')

// ---- engage ---------------------------------------------------------------
log('clicking the cockpit enter control')
const clickTime = await page.evaluate(() => Math.round(performance.now()))
await page.evaluate(() => {
  const d = document.querySelector('iframe[title*="cockpit"]').contentDocument
  window.__mark('user:click')
  d.querySelector('.hx9-enter').click()
})
res.clickAt = clickTime
// First observable response: the ship's own data-jump attribute changing.
try {
  await Promise.race([
    page.waitForFunction(() => {
      const d = document.querySelector('iframe[title*="cockpit"]')?.contentDocument
      return d?.querySelector('.app')?.dataset.jump !== 'idle'
    }, {timeout: 60000, polling: 16}),
    new Promise((_, rej) => setTimeout(() => rej(new Error('no jump change')), 60000)),
  ])
  res.firstResponseMs = Date.now() - t0
} catch (e) { res.firstResponseError = String(e).message }
res.afterClickAck = await page.evaluate(() => Math.round(performance.now()))
res.clickToAck = r1(res.afterClickAck - clickTime)
log('click -> ack', res.clickToAck, 'ms')

await shot('02-warp-start')
await new Promise(r => setTimeout(r, 900))
await shot('03-warp-accelerating')

// Track the warp until the island actually appears behind/at the handoff.
const timeline = []
const tEnd = Date.now() + 240000
let lastJump = null
while (Date.now() < tEnd) {
  const s = await page.evaluate(() => {
    const d = document.querySelector('iframe[title*="cockpit"]')?.contentDocument
    return {
      t: Math.round(performance.now()),
      jump: d?.querySelector('.app')?.dataset.jump ?? null,
      flash: !!document.querySelector('.orbita-handoff-flash'),
      gate: window.__orbitaEntryGate?.status ?? null,
      islandReady: window.__orbitaEntryGate?.islandReady ?? null,
      islandPaint: window.__orbitaIslandFirstPaint?.status ?? null,
      gateReady: window.__orbitaEntryGate?.ready ?? null,
      islandCanvas: !!document.querySelector('#root canvas'),
      hud: !!document.querySelector('[data-orbita-hud]'),
    }
  }).catch(() => null)
  if (s) {
    timeline.push(s)
    if (s.jump !== lastJump) { log('jump', s.jump, 'at', s.t); lastJump = s.jump }
    if (s.jump === 'flash' || s.flash) await shot('04-flash').catch(() => {})
    if (s.islandPaint === 'ready' && s.gateReady) break
  }
  await new Promise(r => setTimeout(r, 100))
}
res.warpTimeline = timeline
await new Promise(r => setTimeout(r, 1500))
await shot('05-island')
res.afterHandoff = await phase('after-handoff')
res.islandCanvas = await page.evaluate(() => !!document.querySelector('#root canvas'))
res.consoleErrors = consoleErrors.slice(0, 40)
writeFileSync(out, JSON.stringify(res, null, 2))
log('wrote', out)
await browser.close()
