/**
 * ORBITA handoff timeline — the state machine, recorded from inside the ship.
 *
 * Polling the iframe from the parent is expensive and, on a software renderer,
 * each round trip can span the entire transition. This probe installs a
 * MutationObserver on the cockpit's own `.app[data-jump]` attribute, so every
 * state change is timestamped by the page that performs it, then reads the
 * record back at the end.
 *
 * Usage: node handoff-probe.mjs --out=name.json [--speed=N] [--wait=MS]
 */
import {writeFileSync, mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {launch} from './chromium.mjs'

const arg = k => process.argv.find(a => a.startsWith('--' + k + '='))?.split('=')[1]
const out = resolve(import.meta.dirname, 'evidence', arg('out') || 'handoff.json')
const SPEED = Number(arg('speed') || 40)
const W = Number(arg('w') || 480)
const H = Number(arg('h') || 300)
const WAIT = Number(arg('wait') || 300000)
const BASE = process.env.BASE || 'http://127.0.0.1:4173/'
mkdirSync(resolve(import.meta.dirname, 'evidence'), {recursive: true})
const log = (...a) => console.log('[handoff]', ...a)

const browser = await launch({width: W, height: H})
const page = await browser.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e).slice(0, 160)))

// Parent-side gate sampling, cheap and bounded.
await page.evaluateOnNewDocument(() => {
  window.__hg = []
  const t = setInterval(() => {
    const g = window.__orbitaEntryGate
    if (!g) return
    const row = {t: Math.round(performance.now()), r: g.status, ready: g.ready, clear: g.clearToFly,
      island: g.islandReady, frames: g.islandFrames}
    const prev = window.__hg[window.__hg.length - 1]
    if (!prev || prev.r !== row.r || prev.ready !== row.ready || prev.island !== row.island)
      window.__hg.push(row)
    if (window.__hg.length > 200) window.__hg.shift()
  }, 100)
  window.__hgStop = () => clearInterval(t)
})

await page.goto(BASE + '?hx9DiagnosticSpeed=' + SPEED, {waitUntil: 'domcontentloaded', timeout: 240000})
await page.waitForSelector('iframe[title*="cockpit"]', {timeout: 180000})
// Record the cockpit's own state machine from inside. The observer has to be
// installed by the cockpit itself, once React has rendered `.app`; capturing a
// contentFrame before navigation completes yields an empty document.
await page.waitForFunction(() => {
  const d = document.querySelector('iframe[title*="cockpit"]')?.contentDocument
  const app = d?.querySelector('.app')
  if (!app) return false
  if (!app.__instrumented) {
    app.__instrumented = true
    const w = d.defaultView
    w.__jr = []
    const push = () => w.__jr.push({t: Math.round(w.performance.now()), j: app.dataset.jump,
      ready: app.dataset.islandReady, painted: app.dataset.spacePainted})
    push()
    new w.MutationObserver(push).observe(app, {attributes: true,
      attributeFilter: ['data-jump', 'data-island-ready', 'data-space-painted']})
  }
  return true
}, {timeout: 300000, polling: 100})
const frame = await (await page.$('iframe[title*="cockpit"]')).contentFrame()

await page.waitForFunction(
  () => !!document.querySelector('iframe[title*="cockpit"]')?.contentDocument?.querySelector('.hx9-enter'),
  {timeout: 600000, polling: 250})
const pressAt = await page.evaluate(() => {
  const d = document.querySelector('iframe[title*="cockpit"]').contentDocument
  const before = performance.now()
  d.querySelector('.hx9-enter').click()
  return Math.round(before)
})
log('pressed at', pressAt)

// Wait for the reveal, then read the record back.
const started = Date.now()
await page.waitForFunction(() => window.__orbitaEntryGate?.ready === true,
  {timeout: WAIT, polling: 200}).catch(() => log('gate never became ready'))
// Give the ship's own flash beat a moment to be painted and recorded; reading
// immediately after the gate flips samples the state machine mid-transition.
await new Promise(r => setTimeout(r, 2500))
const revealedAt = await page.evaluate(() => Math.round(performance.now()))
log('reveal at', revealedAt, 'elapsed', Date.now() - started, 'ms')

const ship = await frame.evaluate(() => window.__jr).catch(() => null)
const gate = await page.evaluate(() => { window.__hgStop?.(); return window.__hg })
writeFileSync(out, JSON.stringify({speed: SPEED, pressAt, revealedAt, shipChanges: ship, gate, errors: errors.slice(0, 8)}, null, 2))

if (ship) {
  log('ship state machine:')
  for (const s of ship) log('  ', s.t, s.j, 'islandReady=' + s.ready)
  const first = ship.find(s => s.j !== 'idle')
  const flash = ship.find(s => s.j === 'flash')
  if (first && flash) log('  idle→' + first.j, 'at', first.t, '; flash at', flash.t,
    '; crossing held', flash.t - first.t, 'ms')
}
log('gate transitions:')
for (const g of (gate || [])) log('  ', g.t, g.r, 'ready=' + g.ready, 'island=' + g.island)
log('wrote', out)
await browser.close()
