#!/usr/bin/env node
/**
 * Performance Gallery — quả cầu và không gian của nó.
 *
 * Chủ dự án gửi bản thiết kế không gian (SpatialStageCanvas) và nói rõ việc:
 * "đổi là đổi chỗ orb kìa, cái quả cầu có ảnh xung quanh á, giờ bỏ ảnh xung
 * quanh đi rồi bỏ vào không gian này" — giữ không gian và các chỗ đặt ảnh, còn
 * màu thì lấy theo các file stage. Ảnh thì không: chủ dự án sửa lại ngay khi
 * thấy hành lang — "ảnh thì ảnh perform của tôi diễn chứ, lấy ảnh main stage
 * làm gì" — nên gallery dùng bộ ảnh biểu diễn của chính anh, còn `show.photos`
 * (báo chí, khung hình video) ở lại với trang của từng show.
 *
 * Bài kiểm này giữ đúng ba điều đó ở mức đọc được bằng máy: ảnh vòng quanh đã
 * bỏ, hành lang dựng đúng hình của bản thiết kế, và màu/ảnh chảy từ `shows.ts`
 * chứ không phải danh sách viết cứng. Nó không nói được hành lang có đẹp không
 * — cái đó chỉ mở mắt ra mới biết.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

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

// ── 2. gallery là không gian riêng, không phải một góc của đảo ────────────
// "cái sai của bạn là vẫn để ảnh ở ngoài không gian đảo, nhưng yêu cầu của tôi
// là không gian riêng". Nên nó không còn được dựng bên trong quả cầu.
assert.doesNotMatch(orb, /<OrbSpace \/>/, 'Orb.tsx vẫn dựng gallery bên trong đảo')
const experience = readFileSync('source/src/scene/Experience.tsx', 'utf8')
assert.match(experience, /<OrbSpace \/>/, 'không có chỗ nào dựng gallery ở gốc cảnh')
assert.match(space, /export function OrbSpace\(\)/)
// Không neo vào exhibit của đảo: không còn toạ độ quả cầu, không còn xoay theo đảo.
assert.doesNotMatch(space, /EXHIBITS/, 'gallery vẫn neo vào toạ độ của đảo')
assert.doesNotMatch(space, /CORRIDOR_YAW/, 'gallery vẫn xoay theo hướng của đảo')
// Vào trong là cả cảnh khác bị ẩn đi, và trả lại khi ra.
assert.match(space, /for \(const child of scene\.children\)/, 'không ẩn cảnh của đảo khi vào gallery')
assert.match(space, /child\.visible = false/, 'cảnh của đảo vẫn hiện trong gallery')
assert.match(space, /entry\.object\.visible = entry\.visible/, 'không trả lại trạng thái hiện/ẩn khi ra')

// Hình của bản thiết kế: tấm nổi 4.35×2.75, cách nhau 6.5 → ở đây 3.15 cho vừa
// lối đi trên đảo; các tấm lệch nhau, có lớp khí quyển phía sau và bụi sáng.
const size = space.match(/const PANEL_W = ([\d.]+)/)
const gap = space.match(/const PANEL_GAP = ([\d.]+)/)
const count = space.match(/const MAX_PANELS = (\d+)/)
assert.ok(size && gap && count, 'thiếu kích thước tấm ảnh / khoảng cách / số tấm của hành lang')
// Gallery vuốt: tấm đủ lớn để choán khung khi đứng trước nó, không phải tấm
// nhỏ treo lệch hai bên như hành lang triển lãm cũ.
assert.ok(Number(size[1]) >= 6, `tấm ảnh chỉ rộng ${size[1]} — không choán khung`)
assert.ok(Number(space.match(/const PANEL_H = ([\d.]+)/)[1]) >= 4, 'tấm ảnh quá thấp để choán khung')
assert.match(space, /const x = 0/, 'tấm ảnh vẫn lệch trái/phải thay vì ở giữa khung')
assert.equal(Number(count[1]), 8, 'số chỗ đặt ảnh trong hành lang đã đổi')
assert.ok(space.includes('PANEL_FRAGMENT') && space.includes('BACKDROP_FRAGMENT'), 'mất shader của không gian')
assert.ok(space.includes('PointsMaterial'), 'mất lớp bụi sáng của không gian')

// Đây không còn là chỗ đi bộ trên đảo, nên giới hạn DISC_R của đảo không áp
// dụng; chỉ cần đừng dài tới mức vượt khỏi sương/skybox của chính nó.
const first = Number(space.match(/const FIRST_PANEL = ([\d.]+)/)[1])
const end = first + Number(count[1]) * Number(gap[1])
assert.ok(end < 80, `gallery dài ${end.toFixed(1)} đơn vị — quá xa, sương và skybox của chính nó không phủ tới`)

// ── 3. màu đọc từ chính tấm ảnh, không phải từ show ──────────────────────
// "mỗi ảnh là từng ảnh sự kiện rồi đổi màu theo ảnh luôn" — màu nhấn đi theo
// tấm ảnh đang ở trước mắt, nên không còn đọc look của show nữa.
assert.match(space, /accentFromTexture/, 'màu nhấn không đọc từ ảnh')
assert.match(space, /getImageData/, 'không lấy được màu từ ảnh (không vẽ ảnh ra canvas)')
assert.match(space, /accent\.lerp\(activeShot/, 'màu không chuyển theo tấm ảnh đang xem')
assert.doesNotMatch(space, /\.look\.(accent|colors)/, 'màu vẫn lấy từ look của show')
assert.doesNotMatch(space, /useShow\(/, 'hành lang vẫn nghe show đang chạy')
assert.match(space, /photoAllowed/, 'ảnh không được lọc theo MEDIA_POLICY của stage')
assert.doesNotMatch(space, /stage-0\d\.jpg|live_performance_NHP/, 'ảnh viết cứng trong hành lang — phải lấy từ shows.ts')
assert.match(space, /uHasTexture/, 'khung trống khi show chưa có ảnh được phép hiển thị')

// ── 3b. ảnh trong hành lang là ảnh biểu diễn của chủ portfolio ────────────
assert.match(space, /PERFORMANCE_PHOTOS/, 'gallery không lấy bộ ảnh biểu diễn của chủ portfolio')
const panelsBody = /export function panelsFor\(\)[^{]*\{([\s\S]*?)\n\}/.exec(space)
assert.ok(panelsBody, 'không đọc được panelsFor() trong hành lang')
assert.doesNotMatch(
  panelsBody[1],
  /photos/,
  'gallery vẫn lấy ảnh báo chí / khung hình video của show làm ảnh của gallery',
)

const perf = /export const PERFORMANCE_PHOTOS: Photo\[\] = \[([\s\S]*?)\n\]/.exec(shows)
assert.ok(perf, 'shows.ts không có PERFORMANCE_PHOTOS')
const shots = [
  ...perf[1].matchAll(
    /\{ url: '([^']+)'(?:, texture: '([^']+)')?, caption: '[^']*', credit: '[^']*', source: '([^']+)', clearance: '([^']+)' \}/g,
  ),
]
assert.equal(shots.length, 8, 'bộ ảnh biểu diễn không còn đúng tám tấm')
const onDisk = (url) => (url.startsWith('./portfolio/') ? 'source/public/' + url.slice(2) : url.slice(2))
let derivatives = 0
for (const [, url, texture, source, clearance] of shots) {
  assert.equal(clearance, 'owner', `${url}: không phải ảnh do chủ portfolio cung cấp`)
  assert.doesNotMatch(url, /ytimg|mediacdn|1cdn|youtube/, `${url}: vẫn là ảnh báo chí / sân khấu chính`)
  assert.match(source, /^drive\.google\.com\/file\/d\//, `${url}: mất liên kết tới tệp gốc trên Drive`)
  assert.ok(existsSync(onDisk(url)), `${url}: thiếu tệp ảnh (${onDisk(url)})`)
  if (!texture) continue
  derivatives += 1
  assert.ok(existsSync(onDisk(texture)), `${texture}: thiếu bản thu nhỏ cho tấm 3D`)
  assert.ok(
    statSync(onDisk(texture)).size < statSync(onDisk(url)).size,
    `${texture}: bản thu nhỏ không nhẹ hơn tệp gốc`,
  )
}
// Ảnh gốc vẫn là thứ được mở ra khi bấm; tấm 3D dùng bản nhẹ hơn ở những tấm nặng.
assert.ok(derivatives >= 5, 'không có bản thu nhỏ nào cho các tấm ảnh nặng')
assert.match(space, /photo\.texture \?\? photo\.url/, 'tấm 3D không dùng bản thu nhỏ khi có')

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

// Khung ôm tỉ lệ từng tấm: ảnh dọc khung cao, ảnh ngang khung rộng, không cắt.
assert.match(space, /const imageAspect = size\[0\] \/ size\[1\]/, 'khung không đọc tỉ lệ tấm ảnh')
assert.match(space, /const panelW = imageAspect/, 'không tính được bề ngang khung theo ảnh')
assert.match(space, /<planeGeometry args=\{\[panelW, panelH, 48, 32\]\} \/>/, 'tấm ảnh vẫn dùng khung cố định')
assert.match(space, /uPlaneSize\.value\.set\(panelW, panelH\)/, 'shader vẫn cắt ảnh theo khung cũ')

// Trong không gian không có chữ nào: chỉ ảnh, bấm thẳng vào ảnh.
assert.doesNotMatch(space, /from '\.\/Hit'/, 'tấm ảnh vẫn dùng vùng bấm có nhãn của đảo')
assert.doesNotMatch(space, /Tấm \$\{index \+ 1\}/, 'vẫn còn nhãn "Tấm n/8" trong không gian')
assert.match(space, /event\.stopPropagation\(\)[\s\S]{0,80}openExternal\(photo\.url\)/, 'bấm vào ảnh không mở được tệp gốc')

console.log('HX9_ORB_SPACE_PASS')
