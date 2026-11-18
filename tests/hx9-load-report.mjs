import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Speed claims have to stop being a table about files.
 *
 * The repository's own audit says the island is usable in ten seconds; the
 * owner's machine says a minute. Both can be true — the audit weighs files, the
 * browser knows what it waited for. `ui/loadReport.ts` turns the browser's own
 * numbers into a short text the owner can open with Shift + L and screenshot.
 *
 * This walks the formatting, including the cases a real page produces: cached
 * requests with zero bytes on the wire, entries with no sizes, and a phase that
 * never happened.
 */
const require = createRequire(import.meta.url)
const esbuild = require('../source/node_modules/esbuild')
const dir = mkdtempSync(join(tmpdir(), 'hx9-load-'))
try {
  const out = join(dir, 'loadReport.mjs')
  await esbuild.build({
    entryPoints: ['source/src/ui/loadReport.ts'],
    outfile: out, bundle: true, format: 'esm',
  })
  const { kindOf, summariseResources, formatLoadReport } = await import('file://' + out)

  // ── kinds ────────────────────────────────────────────────────────────────
  assert.equal(kindOf('https://x/assets/immersive/model/seat.glb'), 'model')
  assert.equal(kindOf('https://x/assets/immersive/model/seat.glb.gz'), 'model')
  assert.equal(kindOf('/portfolio/films/mua-ha.mp4?x=1'), 'film')
  assert.equal(kindOf('https://esm.sh/three@0.187.0'), 'module')
  assert.equal(kindOf('/assets/poster.webp'), 'image')
  assert.equal(kindOf('/'), 'other')
  assert.equal(kindOf(''), 'other', 'địa chỉ rỗng không được làm vỡ bảng')
  assert.equal(kindOf(undefined), 'other', 'undefined không được làm vỡ bảng')

  // ── sorting, totals, and the cached case ─────────────────────────────────
  const entries = [
    { name: 'a/model.glb', transferSize: 1024 * 1024, decodedBodySize: 4 * 1024 * 1024, duration: 900 },
    { name: 'b/film.mp4', transferSize: 9 * 1024 * 1024, decodedBodySize: 9 * 1024 * 1024, duration: 4200 },
    { name: 'c/seat.glb', transferSize: 0, decodedBodySize: 3 * 1024 * 1024, duration: 2 },
    { name: 'd/missing sizes', transferSize: Number.NaN, decodedBodySize: undefined, duration: -5 },
  ]
  const sum = summariseResources(entries, 3)
  assert.equal(sum.rows.length, 3, 'chỉ giữ số dòng xin, phần còn lại chỉ tính tổng')
  assert.equal(sum.rows[0].name, 'b/film.mp4', 'dòng nặng nhất phải đứng đầu')
  assert.equal(sum.rows[1].name, 'a/model.glb')
  assert.equal(sum.cached, 1, 'một yêu cầu 0 byte là lấy từ bộ nhớ đệm, phải đếm riêng')
  assert.equal(sum.totalTransfer, 10 * 1024 * 1024, 'NaN và số âm không được làm sai tổng')
  assert.equal(sum.totalDecoded, 16 * 1024 * 1024, 'dung lượng sau giải nén cũng phải cộng đúng')
  assert.deepEqual(sum.byKind, { model: 1024 * 1024, film: 9 * 1024 * 1024, other: 0 },
    'phân loại phải cộng theo loại; mục rỗng không được sinh ra khoá thừa')
  assert.equal(summariseResources([]).rows.length, 0, 'trang chưa tải gì vẫn phải chạy được')
  assert.equal(summariseResources(null).totalTransfer, 0, 'null không được làm vỡ bảng')
  assert.equal(summariseResources(entries, 0).rows.length, 1, 'số dòng hỏng phải kẹp về mức tối thiểu')

  // ── the text a person reads ──────────────────────────────────────────────
  const text = formatLoadReport({
    at: 0,
    userAgent: 'test',
    connection: { effectiveType: '4g', downlink: 2.4, rtt: 220, saveData: false },
    resources: entries,
    phases: {
      'buồng lái vẽ khung đầu': 6100,
      'đảo vẽ khung đầu': 12800,
      'cổng vào báo sẵn sàng': 12900,
      'đảo chạy (playing)': 20400,
      'mốc không xảy ra': null,
    },
    notes: { 'hạng mục đã dựng': '8/8', 'bầu trời': null },
  })
  assert.match(text, /ĐẢO ORBITA · BÁO CÁO TẢI/)
  assert.match(text, /mạng: 4g · 2\.4 Mb\/s · 220 ms/, 'phải nói đường truyền thật của máy đang mở')
  assert.match(text, /đảo vẽ khung đầu\s+12\.8/, 'mốc thời gian phải quy ra giây')
  assert.match(text, /mốc không xảy ra\s+—/, 'mốc chưa xảy ra phải là dấu —, không phải số 0 giả')
  assert.match(text, /tổng: 10\.00 \/ 16\.00/)
  assert.match(text, /lấy từ bộ nhớ đệm: 1 yêu cầu/)
  assert.match(text, /NẶNG NHẤT[\s\S]*b\/film\.mp4/, 'phải liệt kê tệp nặng nhất')
  assert.match(text, /hạng mục đã dựng\s+8\/8/)
  assert.doesNotMatch(text, /undefined|NaN|null/, 'báo cáo không được lộ giá trị rác')
  const bare = formatLoadReport({ at: 0, userAgent: '', connection: null, resources: [], phases: {} })
  assert.match(bare, /trình duyệt không cho biết/, 'trình duyệt không cho biết mạng thì phải nói thế')
  assert.match(bare, /chưa ghi được mốc nào/)

  // ── it is reachable, and it costs the entry nothing ──────────────────────
  const overlay = readFileSync('source/src/ui/Overlay.tsx', 'utf8')
  assert.match(overlay, /<LoadReport \/>/, 'báo cáo phải được gắn vào màn hình')
  const panel = readFileSync('source/src/ui/LoadReport.tsx', 'utf8')
  assert.match(panel, /get\('loadreport'\) === '1'/, 'phải mở được bằng ?loadreport=1')
  assert.match(panel, /event\.code === 'KeyL' && event\.shiftKey/, 'phải mở được bằng Shift + L')
  assert.match(panel, /import \{ formatLoadReport, type ResourceRow \} from '\.\/loadReport'/,
    'phần định dạng phải là một mô-đun riêng, kiểm được mà không cần trình duyệt')
  assert.match(panel, /getEntriesByType\('resource'\)/, 'số liệu phải đến từ trình duyệt, không phải từ bảng tự tính')
  assert.match(panel, /navigator\.clipboard\?\.writeText/, 'phải chép được ra ngoài để gửi lại')
  // The store subscription records the phase the visitor actually reached.
  const store = readFileSync('source/src/store.ts', 'utf8')
  assert.match(store, /phase:/, 'store.ts phải còn khái niệm phase để báo cáo bám vào')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('HX9_LOAD_REPORT_PASS the browser measures the load, and the report says what it waited for')
