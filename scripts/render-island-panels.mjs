#!/usr/bin/env node
/**
 * Renders the twelve island panels with the SAME painter the browser uses, then
 * says whether each card actually fits and writes a PNG to look at.
 *
 * Why this exists: the panel card is a fixed 1024×1280 canvas. Copy that grows
 * past it is silently cut off — no error, no scrollbar, just a missing row. This
 * script turns that into a number you can check before publishing.
 *
 *   npm i --no-save @napi-rs/canvas   # one optional tool, not a site dependency
 *   node scripts/render-island-panels.mjs
 *
 * PNGs land in .cache/panels/ (git-ignored). Exit code 1 means a card clips.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const require = createRequire(import.meta.url)

const ts = require(resolve(root, 'source/node_modules/typescript'))
let createCanvas
try {
  ({ createCanvas } = await import('@napi-rs/canvas'))
} catch {
  for (const base of [process.cwd(), root]) {
    try {
      ({ createCanvas } = require(resolve(base, 'node_modules/@napi-rs/canvas')))
      break
    } catch { /* try the next location */ }
  }
}
if (!createCanvas) {
  console.error('missing @napi-rs/canvas — run: npm i --no-save @napi-rs/canvas')
  process.exit(2)
}

const FONT = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif'
const CLOSING_HINT = 'ESC để đóng · hoặc nhìn ra ngoài tấm bảng'
const PANEL_W = 1024
const PANEL_H = 1280

// The painter is taken from the shipped module, not copied: a re-implementation
// would drift the moment someone edits the layout.
const source = readFileSync(resolve(root, 'source/src/scene/Experience.tsx'), 'utf8')
function block(marker) {
  const at = source.indexOf(marker)
  if (at < 0) throw new Error('missing ' + marker)
  let depth = 0
  let i = source.indexOf('{', at)
  for (; i < source.length; i += 1) {
    if (source[i] === '{') depth += 1
    else if (source[i] === '}') { depth -= 1; if (!depth) break }
  }
  return source.slice(at, i + 1)
}
const code = ts.transpileModule(
  block('function wrap(') + '\n' + block('function drawPanel(') + '\n' + block('function cardHeightFor('),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } },
).outputText
// cardHeightFor arrives with the painter, so this check and the live panel can
// never disagree about how tall a card is.
const { drawPanel, cardHeightFor } = new Function('FONT', 'PANEL_H', code + '\nreturn {drawPanel, cardHeightFor}')(FONT, PANEL_H)

const contentTs = readFileSync(resolve(root, 'source/src/content.ts'), 'utf8')
const contentJs = ts.transpileModule(contentTs, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const { PANELS } = await import('data:text/javascript;base64,' + Buffer.from(contentJs, 'utf8').toString('base64'))

// A panel without an accent leaves fillStyle on whatever ran last; a panel
// without items is an empty card. Both are silent at runtime, so check here.
const REQUIRED = ['id', 'kicker', 'title', 'subtitle', 'accent']
const out = resolve(root, '.cache/panels')
mkdirSync(out, { recursive: true })
let clipped = 0
let broken = 0
for (const [id, panel] of Object.entries(PANELS)) {
  const missing = REQUIRED.filter((k) => !panel[k])
  if (missing.length) { broken += 1; console.log(`BROKEN   ${id.padEnd(9)} missing ${missing.join(', ')}`) }
  // Measure first, at full height, then draw the card at the height the app
  // will actually give it.
  const probe = createCanvas(PANEL_W, PANEL_H)
  const bottom = drawPanel(probe.getContext('2d'), panel, PANEL_W, PANEL_H)
  const height = cardHeightFor(panel.id, bottom)
  const canvas = createCanvas(PANEL_W, height)
  const ctx = canvas.getContext('2d')
  const drawn = []
  let lowest = 0
  const fillText = ctx.fillText.bind(ctx)
  ctx.fillText = (text, x, y) => {
    drawn.push(String(text))
    // the closing hint is painted last, so it must not be what decides the fit
    if (String(text) !== CLOSING_HINT) {
      const size = Number((/(\d+)px/.exec(ctx.font) ?? [0, 0])[1]) || 0
      lowest = Math.max(lowest, y + size * 0.25)
    }
    return fillText(text, x, y)
  }
  drawPanel(ctx, panel, PANEL_W, height)
  writeFileSync(resolve(out, id + '.png'), canvas.toBuffer('image/png'))
  const hintFits = drawn.includes(CLOSING_HINT)
  const fits = lowest <= height - 54
  if (!fits) clipped += 1
  const note = !fits ? 'CLIPPED' : hintFits ? 'ok' : 'ok · no room for the closing hint'
  console.log(`${note.padEnd(34)} ${id.padEnd(9)} items=${String(panel.items.length).padEnd(2)} height=${String(height).padEnd(5)} lowest=${Math.round(lowest)}px`)
}
if (clipped || broken) {
  console.error(`\n${clipped} card(s) clip, ${broken} card(s) incomplete. Shorten the copy or the item list.`)
  process.exit(1)
}
console.log(`\nPANELS_FIT: ${Object.keys(PANELS).length} cards within ${PANEL_W}×${PANEL_H} → .cache/panels/`)
