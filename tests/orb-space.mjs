#!/usr/bin/env node
/**
 * Performance Gallery — quả cầu và không gian của nó.
 *
 * Chủ dự án gửi bản thiết kế không gian (SpatialStageCanvas) và nói rõ việc:
 * "đổi là đổi chỗ orb kìa, cái quả cầu có ảnh xung quanh á, giờ bỏ ảnh xung
 * quanh đi rồi bỏ vào không gian này" — giữ không gian và các chỗ đặt ảnh, còn
 * màu và ảnh thì lấy theo các file stage.
 *
 * Bài kiểm này giữ đúng ba điều đó ở mức đọc được bằng máy: ảnh vòng quanh đã
 * bỏ, hành lang dựng đúng hình của bản thiết kế, và màu/ảnh chảy từ `shows.ts`
 * chứ không phải danh sách viết cứng. Nó không nói được hành lang có đẹp không
 * — cái đó chỉ mở mắt ra mới biết.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const orbPath = 'source/src/scene/Orb.tsx'
const spacePath = 'source/src/scene/orbSpace.tsx'
const showsPath = 'source/src/stage/shows.ts'
const orb = readFileSync(orbPath, 'utf8')
const space = readFileSync(spacePath, 'utf8')
const shows = readFileSync(showsPath, 'utf8')

// ── 1. ảnh vòng quanh quả cầu đã bỏ ───────────────────────────────────────
for (const gone of ['PERFORMANCE_PHOTOS', 'PerformancePhotoFrame']) {
  assert.ok(!orb.includes(gone), `${orbPath} vẫn còn ${gone} — ảnh vòng quanh quả cầu chưa bỏ`)
}
assert.doesNotMatch(
  orb,
  /perform_map|photos\.map\(/,
  'ảnh vẫn được rải vòng quanh quả cầu',
)
// Quả cầu vẫn phải tồn tại và vẫn là chỗ bấm được: bỏ ảnh không được bỏ vật thể.
assert.match(orb, /export function Orb\(\)/)
assert.match(orb, /<sphereGeometry args=\{\[ORB_R/, 'lõi quả cầu đã biến mất')
assert.match(orb, /id="orb"/, 'quả cầu không còn vùng bấm')

// ── 2. quả cầu đứng trong hành lang không gian ────────────────────────────
assert.match(orb, /<OrbSpace \/>/, 'Orb.tsx không dựng không gian của gallery')
assert.match(space, /export function OrbSpace\(\)/)

// Hình của bản thiết kế: tấm nổi 4.35×2.75, cách nhau 6.5 → ở đây 3.15 cho vừa
// lối đi trên đảo; các tấm lệch nhau, có lớp khí quyển phía sau và bụi sáng.
const size = space.match(/const PANEL_W = ([\d.]+)/)
const gap = space.match(/const PANEL_GAP = ([\d.]+)/)
const count = space.match(/const MAX_PANELS = (\d+)/)
assert.ok(size && gap && count, 'thiếu kích thước tấm ảnh / khoảng cách / số tấm của hành lang')
assert.equal(Number(size[1]), 4.35, 'bề ngang tấm ảnh lệch khỏi bản thiết kế (4.35)')
assert.equal(Number(size[2] ?? 0), 0)
assert.match(space, /const PANEL_H = 2\.75/, 'chiều cao tấm ảnh lệch khỏi bản thiết kế (2.75)')
assert.equal(Number(count[1]), 8, 'số chỗ đặt ảnh trong hành lang đã đổi')
assert.ok(space.includes('PANEL_FRAGMENT') && space.includes('BACKDROP_FRAGMENT'), 'mất shader của không gian')
assert.ok(space.includes('PointsMaterial'), 'mất lớp bụi sáng của không gian')

// Hành lang dài bao nhiêu cũng phải còn trong tầm đi bộ của đảo (DISC_R = 60).
const first = Number(space.match(/const FIRST_PANEL = ([\d.]+)/)[1])
const end = first + Number(count[1]) * Number(gap[1])
assert.ok(end < 40, `hành lang dài ${end.toFixed(1)} đơn vị — vượt khỏi đảo, khách không đi tới được`)

// ── 3. màu và ảnh lấy theo file stage ─────────────────────────────────────
assert.match(space, /\.look\.accent/, 'màu nhấn không lấy từ look của show')
assert.match(space, /\.look\.colors/, 'màu nền không lấy từ look.colors của show')
assert.match(space, /photoAllowed/, 'ảnh không được lọc theo MEDIA_POLICY của stage')
assert.doesNotMatch(space, /stage-0\d\.jpg|live_performance_NHP/, 'ảnh viết cứng trong hành lang — phải lấy từ shows.ts')
assert.match(space, /uHasTexture/, 'khung trống khi show chưa có ảnh được phép hiển thị')

// Mỗi show trong shows.ts phải đủ màu để hành lang đổi theo: 4 màu + accent.
const looks = [...shows.matchAll(/look: \{([^}]*)\}/g)].map((m) => m[1])
assert.equal(looks.length, 3, 'shows.ts không còn đúng ba show')
for (const [i, look] of looks.entries()) {
  const colors = look.match(/colors: \[([^\]]*)\]/)
  assert.ok(colors, `show ${i + 1}: không có look.colors`)
  assert.equal(colors[1].split(',').filter((c) => /#[0-9a-f]{3,8}/i.test(c)).length, 4, `show ${i + 1}: thiếu màu`)
  const accent = look.match(/accent: '([^']+)'/)
  assert.ok(accent && accent[1].startsWith('#'), `show ${i + 1}: không có accent`)
}

// Hành lang đọc được show đang chạy, không phải show đầu tiên cố định.
assert.match(space, /useShow\(/, 'hành lang không nghe show đang chạy')

console.log('HX9_ORB_SPACE_PASS')
