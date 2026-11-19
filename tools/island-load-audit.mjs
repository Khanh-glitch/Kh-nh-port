#!/usr/bin/env node
/**
 * What the island actually has to download, and how long that takes.
 *
 * The owner's report was "about two minutes on strong wifi". Guessing at that
 * is useless, so this script adds up the same-origin bytes the entry path
 * really asks for — the document, the cockpit document, the six cockpit models
 * and the island media that is deferred — and turns them into seconds at four
 * line speeds. It fails when a budget is broken or when the compressed
 * sidecars stop being used, which is the failure that caused the two minutes.
 *
 *   node scripts/build-pages.mjs && node tools/island-load-audit.mjs
 */
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {resolve, dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const path = (p) => resolve(root, p)
const MiB = 1048576
const fmt = (bytes) => (bytes / MiB).toFixed(2)
const MODEL_NAMES = ['seat', 'dashboard', 'controls', 'structure', 'shell', 'glass']
/** The three parts the cockpit needs before it can show its assembly. */
const FIRST_TRIAD = ['seat', 'dashboard', 'controls']

const deployed = path('dist-pages')
if (!existsSync(deployed)) {
  throw new Error('No dist-pages build; run node scripts/build-pages.mjs first — the audit reads the deployed copy, not a guess.')
}

const gzipped = (file) => gzipSync(readFileSync(file), {level: 9})
const bytes = (file) => statSync(file).size

const rows = []
const add = (label, raw, wire, note = '') => rows.push({label, raw, wire, note})

// ── the island document ────────────────────────────────────────────────────
const islandRaw = bytes(path('dist-pages/index.html'))
const islandWire = gzipped(path('dist-pages/index.html')).length
add('đảo · index.html (mô-đun nhúng bên trong)', islandRaw, islandWire, 'một tệp, luôn revalidate')

// ── the cockpit document and its six models ────────────────────────────────
const shipFile = path('dist-pages/assets/immersive/index.html')
const shipHtml = readFileSync(shipFile, 'utf8')
const meta = /<meta name="orbita-glb-gzip" content="([^"]*)">/.exec(shipHtml)
// The cockpit modules travel base64-encoded inside that document, so the
// reader has to be looked for in the decoded source, not in the raw text.
const shipModuleSource = (() => {
  const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(shipHtml)
  if (!map) return ''
  const imports = JSON.parse(map[1]).imports
  return Object.values(imports)
    .filter((value) => typeof value === 'string' && value.startsWith('data:text/javascript;base64,'))
    .map((value) => Buffer.from(value.split(',')[1], 'base64').toString('utf8'))
    .join('\n')
})()
const sidecarNames = (meta?.[1] || '').split(',').map((x) => x.trim()).filter(Boolean)
add('buồng lái · index.html', bytes(shipFile), gzipped(shipFile).length, 'khung máy + mô-đun nhúng')

let modelRaw = 0
let modelWire = 0
let triadWire = 0
for (const name of MODEL_NAMES) {
  const rawPath = path(`dist-pages/assets/immersive/model/${name}.glb`)
  if (!existsSync(rawPath)) throw new Error('Thiếu mô hình ' + name)
  const gzPath = rawPath + '.gz'
  const raw = bytes(rawPath)
  const shipped = existsSync(gzPath) ? bytes(gzPath) : raw
  const usingGzip = sidecarNames.includes(name) && existsSync(gzPath)
  modelRaw += raw
  modelWire += usingGzip ? shipped : raw
  if (FIRST_TRIAD.includes(name)) triadWire += usingGzip ? shipped : raw
  add(`  ${name}.glb`, raw, usingGzip ? shipped : raw, usingGzip ? 'gzip (sidecar)' : '⚠ RAW — sidecar không có')
}

// ── the 3D stack, now served from this origin ──────────────────────────────
// This used to come from esm.sh on every cold load and was simply left out of
// the sum. Local files are still bytes on the entry path, so they count.
const vendorDir = path('dist-pages/vendor')
let vendorRaw = 0
let vendorWire = 0
let vendorFiles = 0
if (existsSync(vendorDir)) {
  for (const entry of readdirSync(vendorDir, {withFileTypes: true})) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue
    const file = resolve(vendorDir, entry.name)
    vendorRaw += bytes(file)
    vendorWire += gzipped(file).length
    vendorFiles += 1
  }
}
add(`thư viện 3D · vendor/ (${vendorFiles} tệp)`, vendorRaw, vendorWire, 'tải từ cùng máy chủ, không qua CDN')

// ── what the island deliberately does not load at entry ────────────────────
const dirBytes = (dir) => {
  let sum = 0
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const p = resolve(dir, entry.name)
    sum += entry.isDirectory() ? dirBytes(p) : statSync(p).size
  }
  return sum
}
const deferred = [
  ['ảnh sân khấu (7 tấm)', path('dist-pages/portfolio/performance')],
  ['phim trong rạp (6 phim)', path('dist-pages/portfolio/films')],
]
let deferredBytes = 0
for (const [label, dir] of deferred) {
  if (!existsSync(dir)) continue
  const sum = dirBytes(dir)
  deferredBytes += sum
  add(`  ${label} — chỉ tải khi lại gần`, sum, sum, 'không nằm trên đường vào')
}

// ── the report ─────────────────────────────────────────────────────────────
const entryWire = islandWire + (bytes(shipFile) && gzipped(shipFile).length) + modelWire + vendorWire
const triadTotal = islandWire + gzipped(shipFile).length + triadWire + vendorWire

console.log('ORBITA · chi phí tải thật (cùng máy chủ, MiB)\n')
const pad = (s, n) => String(s).padEnd(n)
console.log(pad('hạng mục', 46) + pad('gốc', 9) + pad('trên dây', 10) + 'ghi chú')
for (const row of rows) {
  console.log(pad(row.label, 46) + pad(fmt(row.raw), 9) + pad(fmt(row.wire), 10) + row.note)
}
console.log('')
console.log(pad('TỔNG vào đảo (mọi thứ cần cho khung hình đầu)', 46) + pad(fmt(islandRaw + bytes(shipFile) + modelRaw), 9) + pad(fmt(entryWire), 10))
console.log(pad('  trong đó: đủ để buồng lái dựng xong 3 chi tiết đầu', 46) + ''.padEnd(9) + pad(fmt(triadTotal + vendorWire), 10))
console.log(pad('HOÃN (không nằm trên đường vào)', 46) + pad(fmt(deferredBytes), 9) + pad('0.00', 10))
console.log('')
const speeds = [4, 10, 25, 50]
console.log('Thời gian ở các mức đường truyền (giây, chưa tính độ trễ CDN thư viện):')
for (const mbps of speeds) {
  const mibPerSecond = (mbps * 1e6) / 8 / MiB
  const seconds = (mb) => (mb / MiB / mibPerSecond).toFixed(1)
  console.log(`  ${String(mbps).padStart(2)} Mbps → đảo dùng được sau ${seconds(entryWire)} s (3 chi tiết đầu: ${seconds(triadTotal)} s)`)
}

// ── budgets ────────────────────────────────────────────────────────────────
const problems = []
if (sidecarNames.length !== MODEL_NAMES.length)
  problems.push(`Chỉ ${sidecarNames.length}/${MODEL_NAMES.length} mô hình có sidecar gzip: ${sidecarNames.join(',') || 'không có'}`)
if (modelWire > modelRaw * 0.25)
  problems.push(`Mô hình trên dây ${fmt(modelWire)} MiB > 25% của ${fmt(modelRaw)} MiB — sidecar không được dùng?`)
if (!shipModuleSource.includes('DecompressionStream'))
  problems.push('Bản dựng buồng lái không có DecompressionStream: sidecar gzip sẽ không bao giờ được đọc.')
const at10 = entryWire / MiB / ((10 * 1e6) / 8 / MiB)
if (at10 > 20) problems.push(`Ở 10 Mbps đường vào cần ${at10.toFixed(1)} s > 20 s.`)
if (problems.length) {
  console.error('\nKHÔNG ĐẠT:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log('\nORBITA_LOAD_AUDIT_OK ' + JSON.stringify({
  entryMb: Number(fmt(entryWire)),
  vendorMb: Number(fmt(vendorWire)),
  rawMb: Number(fmt(islandRaw + bytes(shipFile) + modelRaw)),
  wireRatio: Number((entryWire / (islandRaw + bytes(shipFile) + modelRaw)).toFixed(3)),
  deferredMb: Number(fmt(deferredBytes)),
  secondsAt10Mbps: Number(at10.toFixed(1)),
}))
