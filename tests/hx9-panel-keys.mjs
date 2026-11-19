import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * "Bấm E thì con trỏ quay lại và không thấy đường đóng bảng."
 *
 * Two things were wrong. `E` opened a dossier and then did nothing while one was
 * open, so the key that got the visitor in could not get him out; and the only
 * visible exit was a 24-pixel `ESC ✕` in the corner, which is not a way out.
 *
 * The rule is now a function of two keys and four facts, and this walks all of
 * it — then checks that the handler uses the function rather than a copy of it,
 * and that a labelled way out exists on both sides of the entry (the island's
 * card and the cockpit's reading view).
 */
const require = createRequire(import.meta.url)
const esbuild = require('../source/node_modules/esbuild')
const dir = mkdtempSync(join(tmpdir(), 'hx9-panels-'))
try {
  const out = join(dir, 'panelKeys.mjs')
  await esbuild.build({
    entryPoints: ['source/src/ui/panelKeys.ts'],
    outfile: out, bundle: true, format: 'esm',
  })
  const { panelKeyAction } = await import('file://' + out)

  const st = (over = {}) => ({ panel: null, paused: false, seated: false, typed: false, ...over })

  // ── the key that opens is the key that closes ─────────────────────────────
  assert.equal(panelKeyAction('KeyE', st()), 'open', 'E khi chưa có bảng thì mở')
  assert.equal(panelKeyAction('KeyE', st({ panel: 'station' })), 'close', 'E khi đang mở bảng phải đóng nó lại')
  assert.equal(panelKeyAction('Escape', st({ panel: 'station' })), 'close', 'Esc phải đóng bảng đang mở')
  assert.equal(panelKeyAction('Escape', st()), 'none', 'Esc khi không có bảng thì không làm gì (để trình duyệt thả khoá chuột)')

  // ── states where the key must do nothing at all ───────────────────────────
  assert.equal(panelKeyAction('KeyE', st({ typed: true })), 'none', 'đang gõ chữ thì không được cướp phím E')
  assert.equal(panelKeyAction('Escape', st({ panel: 'x', typed: true })), 'none', 'đang gõ chữ trong bảng cũng không')
  assert.equal(panelKeyAction('KeyE', st({ paused: true })), 'none', 'màn tạm dừng đã có phím riêng của nó')
  assert.equal(panelKeyAction('KeyE', st({ seated: true })), 'none', 'đang ngồi trong rạp bấm E để đứng dậy, không mở hồ sơ')
  assert.equal(panelKeyAction('Escape', st({ seated: true })), 'none',
    'Esc khi đang ngồi là "đứng dậy", việc đó phải do chỗ khác xử lý trước, ở đây không được cướp')
  for (const code of ['KeyQ', 'KeyI', 'Enter', 'Space', 'Digit1', 'EscapeX', '']) {
    assert.equal(panelKeyAction(code, st()), 'none', `phím ${code} không được mở hồ sơ`)
  }

  // ── the island routes both keys through the rule ──────────────────────────
  const player = readFileSync('source/src/scene/Player.tsx', 'utf8')
  assert.match(player, /import \{ panelKeyAction \} from '\.\.\/ui\/panelKeys'/,
    'Player.tsx phải dùng luật chung cho phím E và Esc')
  assert.match(player, /if \(e\.code === 'KeyE' \|\| e\.code === 'Escape'\) \{/,
    'hai phím phải đi chung một nhánh, nếu không chúng lại lệch nhau')
  assert.match(player, /panelKeyAction\(e\.code, \{/, 'nhánh đó phải hỏi luật')
  assert.match(player, /if \(action === 'close'\) \{\s*\n\s*e\.preventDefault\(\)\s*\n\s*closePanel\(false\)\s*\n\s*return/,
    'đóng bảng phải là hành động đầu tiên, trước mọi thứ khác')
  assert.match(player, /if \(e\.code === 'KeyE' && useSeat\.getState\(\)\.seated\) \{[\s\S]{0,120}?seatStand\(\)/,
    'bấm E khi đang ngồi trong rạp phải đứng dậy thay vì mở nhầm bảng')
  assert.doesNotMatch(player, /if \(e\.code === 'KeyE' && !s\.panel && !s\.paused\)/,
    'điều kiện cũ (E chỉ có tác dụng khi chưa có bảng) không được quay lại')

  // ── a way out you can see ─────────────────────────────────────────────────
  const overlay = readFileSync('source/src/ui/Overlay.tsx', 'utf8')
  assert.match(overlay, /aria-label="Đóng hồ sơ \(Esc hoặc E\)"/, 'nút đóng phải nói rõ nó làm gì')
  assert.match(overlay, /ĐÓNG <span aria-hidden="true">✕<\/span>/, 'nút đóng phải có chữ ĐÓNG, không chỉ một dấu ✕')
  assert.match(overlay, /minHeight: 44/, 'nút đóng phải đủ lớn để bấm bằng ngón tay')
  assert.match(overlay, /ESC hoặc E/, 'phải nhắc cả hai phím ngay dưới nút')
  const closeButton = /aria-label="Đóng hồ sơ \(Esc hoặc E\)"[\s\S]{0,900}?fontSize: 13/.exec(overlay)
  assert.ok(closeButton, 'nút đóng không được nhỏ như nhãn phụ (11px) như trước')

  // ── the cockpit's reading view has the same way out ───────────────────────
  const reading = readFileSync('assets/immersive/src/readingView.js', 'utf8')
  assert.match(reading, /chip\.textContent='ĐÓNG ✕'/, 'buồng lái phải có nút đóng nhìn thấy được khi đang đọc màn')
  assert.match(reading, /showExitReady\(mode!=='dock'\)/, 'nút đó chỉ hiện khi đang đọc, và phải hiện đúng lúc')
  assert.match(reading, /chip\.addEventListener\('click',[\s\S]{0,120}?setMode\('dock'\)/,
    'bấm nút đóng phải quay về buồng lái thật')
  assert.match(reading, /if\(e\.code==='Escape'\)\{e\.preventDefault\(\);setMode\('dock'\);\}/,
    'Esc trong buồng lái vẫn phải đưa về buồng lái')
  assert.match(reading, /if\(chip\)\{chip\.remove\(\);chip=null;\}/, 'nút phải được dọn cùng màn đọc')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('HX9_PANEL_KEYS_PASS E opens and E closes, on both sides, with a labelled way out')
