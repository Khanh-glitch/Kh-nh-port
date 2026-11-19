#!/usr/bin/env node
/**
 * Quả cầu là cửa.
 *
 * Cách chủ dự án muốn nó chạy: "ấn E là tôi sẽ vào không gian giống như drive
 * tôi gửi á, chứ k có xem bên ngoài, vuốt tới để đi lên và E là sẽ đi lùi ra ra
 * mượt mà". Ba điều, kiểm được từng điều:
 *
 *   1. Không có cửa sổ nhìn từ ngoài — hành lang không được dựng khi còn đứng
 *      trên đảo (`if (mode === 'out') return null` trước khi dựng bất cứ tấm nào).
 *   2. Vào rồi thì cuộn/vuốt là đi: có listener bánh xe và chạm, cộng bàn phím
 *      cho ai quen; vị trí kẹp trong [0, 1].
 *   3. `E` lần nữa là lùi ra, bằng một chuyển động có thời gian, không cắt cảnh.
 *
 * Luật phím là hàm thuần trong `scene/orbVisit.ts`, nên đi hết ma trận được ở
 * đây — như `tests/hx9-panel-keys.mjs` làm với bảng hồ sơ.
 */
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const esbuild = require('../source/node_modules/esbuild')
const dir = mkdtempSync(join(tmpdir(), 'hx9-orbvisit-'))
let rule
try {
  const out = join(dir, 'orbVisit.mjs')
  await esbuild.build({
    entryPoints: ['source/src/scene/orbVisit.ts'],
    outfile: out,
    bundle: true,
    format: 'esm',
  })
  rule = await import('file://' + out)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

const { orbKeyAction, clampProgress } = rule
const st = (over = {}) => ({ near: false, mode: 'out', panel: null, typed: false, ...over })

// ── 1. E ở quả cầu là vào ──────────────────────────────────────────────────
assert.equal(orbKeyAction('KeyE', st({ near: true })), 'enter', 'đứng gần quả cầu, bấm E phải vào')
assert.equal(orbKeyAction('KeyE', st({ near: false })), 'none', 'đứng xa mà bấm E thì không vào')
assert.equal(orbKeyAction('KeyE', st({ near: true, panel: 'orb' })), 'none', 'đang mở hồ sơ thì E thuộc về hồ sơ')
assert.equal(orbKeyAction('KeyE', st({ near: true, typed: true })), 'none', 'đang gõ chữ thì không cướp phím')

// ── 2. trong hành lang, E và Esc đều là ra ─────────────────────────────────
assert.equal(orbKeyAction('KeyE', st({ mode: 'in' })), 'leave', 'trong hành lang, E phải lùi ra')
assert.equal(orbKeyAction('Escape', st({ mode: 'in' })), 'leave', 'trong hành lang, Esc cũng là ra')
assert.equal(orbKeyAction('KeyE', st({ mode: 'leaving' })), 'leave', 'đang lùi ra thì không vào lại')
assert.equal(orbKeyAction('KeyE', st({ mode: 'in', panel: 'orb' })), 'leave', 'trong hành lang thì bảng hồ sơ không giữ phím')
assert.equal(orbKeyAction('Escape', st({ near: true })), 'none', 'ngoài đảo, Esc không được tự mở cửa')

// ── 3. vị trí đi trong hành lang ───────────────────────────────────────────
assert.equal(clampProgress(-1), 0, 'không đi lùi ra khỏi cửa')
assert.equal(clampProgress(2), 1, 'không đi quá cuối hành lang')
assert.equal(clampProgress(0.42), 0.42)

// ── 4. nối dây: component phải dùng đúng những thứ trên ────────────────────
const space = readFileSync('source/src/scene/orbSpace.tsx', 'utf8')
const player = readFileSync('source/src/scene/Player.tsx', 'utf8')
const orb = readFileSync('source/src/scene/Orb.tsx', 'utf8')
const overlay = readFileSync('source/src/ui/Overlay.tsx', 'utf8')

// không nhìn từ ngoài: chưa vào thì không dựng gì
const gate = space.indexOf("if (mode === 'out') return null")
assert.ok(gate > 0, 'hành lang vẫn dựng khi đứng ngoài — nhìn thấy từ ngoài')
assert.ok(
  gate < space.indexOf('<group ref={root}'),
  'bước chặn phải nằm trước khi dựng nhóm của hành lang',
)

// cuộn / vuốt để đi
assert.match(space, /addEventListener\('wheel'/, 'không có cuộn để đi')
assert.match(space, /addEventListener\('touchmove'/, 'không có vuốt để đi trên điện thoại')
// Camera đi theo độ sâu của chính gallery (focalZ), không còn dịch theo hệ toạ
// độ của đảo — gallery đứng ở gốc của nó.
assert.match(space, /const focalZ = -r\.depth/, 'camera không đặt theo độ sâu của gallery')

// đi vào / lùi ra đều có thời gian, không cắt cảnh
assert.match(space, /const SUCK_SECONDS/, 'vào không có cú bị hút vào quả cầu')
assert.match(space, /const ENTER_SECONDS/, 'vào không có chuyển động')
assert.match(space, /const LEAVE_SECONDS/, 'ra không có chuyển động')
assert.match(space, /finishLeave\(\)/, 'hết chuyển động ra mà không trả lại cho người đi bộ')
// Bị hút: camera lao từ chỗ đang đứng vào đúng quả cầu, đảo vẫn còn hiện.
assert.match(space, /export function OrbSpace\(\{ entry \}/, 'không nhận vị trí quả cầu để hút vào')
assert.match(space, /camera\.position\.lerpVectors\(r\.islandP, r\.look, ease\)/, 'không lao vào quả cầu')
assert.match(space, /camera\.fov = r\.baseFov \+ 26 \* ease/, 'cú hút không mở ống kính')

// Player nhường camera và đi qua luật phím
assert.match(player, /useOrbVisit\.getState\(\)\.mode !== 'out'/, 'Player vẫn lái camera khi đang ở trong hành lang')
assert.match(player, /orbKeyAction\(/, 'Player tự quyết định phím thay vì dùng luật ở orbVisit')

// quả cầu là cửa: bấm vào cũng vào được (điện thoại không có phím E)
assert.doesNotMatch(orb, /id="orb"[^>]*panel="orb"/, 'quả cầu vẫn mở hồ sơ thay vì mở cửa')
assert.match(orb, /useOrbVisit\.getState\(\)\.enter\(\)/, 'bấm vào quả cầu không vào không gian')

// Trong không gian chỉ có ảnh: không thêm chữ nào lên trên.
assert.doesNotMatch(overlay, /PERFORMANCE GALLERY · TẤM/, 'vẫn còn dòng chữ "TẤM n/8" trong không gian')
// Overlay có chữ hướng dẫn ở chỗ khác (màn mở đầu), nên chỉ soi đúng khối của
// gallery: không còn Kbd, không còn câu hướng dẫn nào trong đó.
const visitBlock = overlay.slice(overlay.indexOf('visit !== \'out\''), overlay.indexOf('The world itself carries'))
assert.ok(visitBlock.length > 0, 'không tìm thấy khối HUD của gallery')
assert.doesNotMatch(visitBlock, /Kbd/, 'khối của gallery vẫn còn chữ phím')
assert.match(visitBlock, /aria-label="Ra khỏi không gian"/, 'không còn nút thoát cho điện thoại')
// Điện thoại không có phím E, nên vẫn phải có một nút thoát — chỉ là biểu tượng.
assert.match(overlay, /useOrbVisit\.getState\(\)\.leave\(\)/, 'không có nút ra cho điện thoại')

console.log('HX9_ORB_VISIT_PASS')
