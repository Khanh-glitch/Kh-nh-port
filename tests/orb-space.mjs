#!/usr/bin/env node
/**
 * Performance Gallery — quả cầu và không gian bên trong nó.
 *
 * "cái sai của bạn là vẫn để ảnh ở ngoài không gian đảo, nhưng yêu cầu của tôi
 *  là không gian riêng" — nên gallery không còn là một góc của đảo: nó dựng ở
 * gốc cảnh, và khi vào thì cả cảnh của đảo bị ẩn đi.
 *
 * "bạn có thật sự dùng folder tôi gửi không, nó có rất nhiều lớp texture không
 *  gian và chất liệu ảnh... thứ duy nhất bạn cần bỏ là chỉnh màu ảnh và lật
 *  gương" — nên bài kiểm này soi đúng hai việc: các lớp của bản gốc
 * (`SpatialStageCanvas.tsx`, `shaders.ts`, `CursorTrail.ts`) còn nguyên, và
 * hai thứ bị bỏ thì đã bỏ thật.
 *
 * Nó không nói được không gian có đẹp không — cái đó chỉ mở mắt ra mới biết.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'

const orbPath = 'source/src/scene/Orb.tsx'
const spacePath = 'source/src/scene/orbSpace.tsx'
const trailPath = 'source/src/scene/cursorTrail.ts'
const experiencePath = 'source/src/scene/Experience.tsx'
const showsPath = 'source/src/stage/shows.ts'
const orb = readFileSync(orbPath, 'utf8')
const space = readFileSync(spacePath, 'utf8')
const trail = readFileSync(trailPath, 'utf8')
const experience = readFileSync(experiencePath, 'utf8')
const shows = readFileSync(showsPath, 'utf8')

// ── 1. ảnh vòng quanh quả cầu đã bỏ ──────────────────────────────────────
for (const gone of ['PERFORMANCE_PHOTOS', 'PerformancePhotoFrame']) {
  assert.ok(!orb.includes(gone), `${orbPath} vẫn còn ${gone} — ảnh vòng quanh quả cầu chưa bỏ`)
}
assert.doesNotMatch(orb, /perform_map|photos\.map\(/, 'ảnh vẫn được rải vòng quanh quả cầu')
assert.match(orb, /export function Orb\(\)/)
assert.match(orb, /<sphereGeometry args=\{\[ORB_R/, 'lõi quả cầu đã biến mất')
assert.match(orb, /id="orb"/, 'quả cầu không còn vùng bấm')

// ── 2. không gian riêng, không phải một góc của đảo ──────────────────────
assert.doesNotMatch(orb, /<OrbSpace/, 'Orb.tsx vẫn dựng gallery bên trong đảo')
assert.match(experience, /<OrbSpace entry=\{\[EXHIBITS\.orb\.x, [\d.]+, EXHIBITS\.orb\.z\]\} \/>/,
  'không có chỗ nào dựng gallery ở gốc cảnh, kèm vị trí quả cầu để hút vào')
assert.match(space, /export function OrbSpace\(\{ entry \}/, 'gallery không nhận vị trí quả cầu')
assert.doesNotMatch(space, /EXHIBITS/, 'gallery vẫn neo vào toạ độ của đảo')
assert.doesNotMatch(space, /CORRIDOR_YAW/, 'gallery vẫn xoay theo hướng của đảo')
assert.match(space, /for \(const child of scene\.children\)/, 'không ẩn cảnh của đảo khi vào gallery')
assert.match(space, /child\.visible = false/, 'cảnh của đảo vẫn hiện trong gallery')
assert.match(space, /item\.object\.visible = item\.visible/, 'không trả lại trạng thái hiện/ẩn khi ra')

// ── 3. bị hút vào quả cầu, rồi mới vào không gian ────────────────────────
// "thiếu chuyển bằng hành động hút vào orb" — camera lao từ chỗ đang đứng
// vào đúng quả cầu trong lúc đảo còn hiện, rồi mới đổi sang không gian.
assert.match(space, /camera\.position\.lerpVectors\(r\.islandP, r\.look, ease\)/, 'không lao vào quả cầu')
assert.match(space, /camera\.fov = r\.baseFov \+ 26 \* ease/, 'cú hút không mở ống kính')
assert.match(space, /if \(p >= 1\) \{\s*\n\s*setArrived\(true\)/, 'hết cú hút mà không vào không gian')
// Chỉ ẩn đảo khi đã chui vào; trước đó phải còn thấy quả cầu.
assert.match(space, /\}, \[arrived, scene\]\)/, 'việc ẩn đảo không gắn với lúc đã vào trong')
assert.match(space, /if \(!arrived\) return/, 'ẩn đảo ngay từ đầu, không còn thấy quả cầu')

// ── 4. các lớp của bản gốc ───────────────────────────────────────────────
const size = space.match(/const PLANE_W = ([\d.]+)/)
const height = space.match(/const PLANE_H = ([\d.]+)/)
const gap = space.match(/const GAP = ([\d.]+)/)
const offset = space.match(/const CAMERA_OFFSET_Z = ([\d.]+)/)
assert.ok(size && height && gap && offset, 'thiếu số đo của bản gốc')
assert.equal(Number(size[1]), 4.35, 'bề ngang tấm lệch khỏi bản gốc (4.35)')
assert.equal(Number(height[1]), 2.75, 'chiều cao tấm lệch khỏi bản gốc (2.75)')
assert.equal(Number(gap[1]), 6.5, 'khoảng cách giữa hai tấm lệch khỏi bản gốc (6.5)')
assert.equal(Number(offset[1]), 4.65, 'khoảng đứng của camera lệch khỏi bản gốc (4.65)')
assert.match(space, /const FOV = 46\b/, 'ống kính lệch khỏi bản gốc (46°)')

// Nền khí quyển: hai đám sáng, quầng chân trời, vignette, hạt phim.
for (const [needle, why] of [
  ['ATMOSPHERE_FRAGMENT', 'mất shader nền khí quyển'],
  ['blob1Center', 'mất đám sáng thứ nhất của nền'],
  ['horizon', 'mất quầng chân trời'],
  ['vig', 'mất vignette'],
  ['grain', 'mất hạt phim'],
  ['uVelocityIntensity', 'nền không sáng lên khi lao tới'],
]) {
  assert.ok(space.includes(needle), why)
}

// Tấm ảnh: gợn nước, xung kích, quang sai, lưới LED, viền phát sáng.
for (const [needle, why] of [
  ['MONOLITH_VERTEX', 'mất shader của tấm ảnh'],
  ['float ripple', 'mất gợn nước dưới con trỏ'],
  ['shockwave', 'mất vòng xung kích khi bấm'],
  ['aberration', 'mất quang sai RGB'],
  ['ledGrid', 'mất lưới LED khi chạm'],
  ['borderX', 'mất viền kiến trúc phát sáng'],
  ['getCoverUv', 'mất cover-fit của ảnh'],
]) {
  assert.ok(space.includes(needle), why)
}

// Khung laser, bụi sương, dải sáng theo con trỏ.
assert.match(space, /new THREE\.EdgesGeometry/, 'mất khung laser của từng tấm')
assert.match(space, /lineBasicMaterial/, 'khung laser không phải đường phát sáng')
assert.match(space, /<pointsMaterial/, 'mất lớp bụi sương')
assert.match(space, /count=\{650\}/, 'bụi sương không còn đúng 650 hạt như bản gốc')
assert.match(space, /AdditiveBlending/, 'bụi sương không cộng sáng')
assert.match(space, /new CursorTrail\(\)/, 'mất dải sáng đi theo con trỏ')
assert.match(trail, /CatmullRomCurve3/, 'dải sáng không còn vẽ theo quỹ đạo cong')
assert.match(trail, /maxPoints = 44/, 'dải sáng không còn đúng 44 điểm như bản gốc')

// ── 5. hai thứ đã bỏ: chỉnh màu ảnh và lật gương ─────────────────────────
assert.doesNotMatch(space, /vec3\(luma\)/, 'ảnh vẫn bị làm nhạt màu theo khoảng cách')
assert.doesNotMatch(space, /THREE\.DoubleSide/, 'tấm vẫn có hai mặt — nhìn từ sau là ảnh soi gương')
assert.match(space, /side=\{THREE\.FrontSide\}/, 'tấm không chốt một mặt')
assert.doesNotMatch(space, /uv\.x = 1\.0 - uv\.x/, 'ảnh vẫn bị lật ngang')
assert.doesNotMatch(space, /repeat\.x = -1|scale\.set\(-/, 'ảnh vẫn bị lật bằng scale âm')

// ── 6. màu đọc từ chính tấm ảnh, không phải từ show ──────────────────────
assert.match(space, /function accentFromTexture/, 'màu nhấn không đọc từ ảnh')
assert.match(space, /getImageData/, 'không lấy được màu từ ảnh (không vẽ ảnh ra canvas)')
assert.match(space, /function moodFrom/, 'màu không suy ra ba lớp nền từ tấm ảnh')
assert.match(space, /uBackgroundColor\.value\.copy\(a\.background\)\.lerp\(b\.background, blend\)/,
  'nền không chuyển màu theo tấm đang xem')
assert.doesNotMatch(space, /\.look\.(accent|colors)/, 'màu vẫn lấy từ look của show')
assert.doesNotMatch(space, /useShow\(/, 'gallery vẫn nghe show đang chạy')

// ── 7. ảnh của gallery: ảnh biểu diễn của chủ portfolio, đủ tám tấm ───────
assert.match(space, /PERFORMANCE_PHOTOS/, 'gallery không lấy bộ ảnh biểu diễn của chủ portfolio')
assert.match(space, /photoAllowed/, 'ảnh không được lọc theo MEDIA_POLICY của stage')
const panelsBody = /export function panelsFor\(\)[^{]*\{([\s\S]*?)\n\}/.exec(space)
assert.ok(panelsBody, 'không đọc được panelsFor()')
assert.doesNotMatch(panelsBody[1], /photos/, 'gallery vẫn lấy ảnh báo chí / khung hình video của show')

const perf = /export const PERFORMANCE_PHOTOS: Photo\[\] = \[([\s\S]*?)\n\]/.exec(shows)
assert.ok(perf, 'shows.ts không có PERFORMANCE_PHOTOS')
const shots = [
  ...perf[1].matchAll(
    /\{ url: '([^']+)'(?:, texture: '([^']+)')?, caption: '[^']*', credit: '[^']*', source: '([^']+)', clearance: '([^']+)' \}/g,
  ),
]
assert.equal(shots.length, 28, 'bộ ảnh biểu diễn không còn đúng hai mươi tám tấm')
const onDisk = (url) => (url.startsWith('./portfolio/') ? 'source/public/' + url.slice(2) : url.slice(2))
let derivatives = 0
let expectedDerivatives = 0
for (const [, url, texture, source, clearance] of shots) {
  assert.equal(clearance, 'owner', `${url}: không phải ảnh do chủ portfolio cung cấp`)
  assert.doesNotMatch(url, /ytimg|mediacdn|1cdn|youtube/, `${url}: vẫn là ảnh báo chí / sân khấu chính`)
  assert.match(source, /^drive\.google\.com\/file\/d\//, `${url}: mất liên kết tới tệp gốc trên Drive`)
  // "thiếu ảnh": mỗi tấm phải có tệp thật trong kho, không trỏ vào chỗ trống.
  assert.ok(existsSync(onDisk(url)), `${url}: thiếu tệp ảnh (${onDisk(url)})`)
  const origSize = statSync(onDisk(url)).size
  assert.ok(origSize > 40_000, `${url}: tệp ảnh nghi rỗng`)
  if (origSize > 300 * 1024) expectedDerivatives += 1
  if (!texture) continue
  derivatives += 1
  assert.ok(existsSync(onDisk(texture)), `${texture}: thiếu bản thu nhỏ cho tấm 3D`)
  assert.ok(
    statSync(onDisk(texture)).size < origSize,
    `${texture}: bản thu nhỏ không nhẹ hơn tệp gốc`,
  )
}
assert.ok(derivatives >= expectedDerivatives, 'có tấm ảnh lớn chưa có bản thu nhỏ để dựng trong không gian')
assert.match(space, /photo\.texture \?\? photo\.url/, 'tấm 3D không dùng bản thu nhỏ khi có')
assert.equal(Number(/export const STOPS = (\d+)/.exec(readFileSync('source/src/scene/orbVisit.ts', 'utf8'))[1]), 28,
  'số điểm dừng không khớp số tấm ảnh')

// ── 8. không có chữ trong không gian: chỉ ảnh, bấm thẳng vào ảnh ─────────
assert.doesNotMatch(space, /from '\.\/Hit'/, 'tấm ảnh vẫn dùng vùng bấm có nhãn của đảo')
assert.doesNotMatch(space, /Tấm \$\{index \+ 1\}/, 'vẫn còn nhãn "Tấm n/8" trong không gian')
assert.match(space, /event\.stopPropagation\(\)[\s\S]{0,220}openExternal\(panel\.photo\.url\)/,
  'bấm vào ảnh không mở được tệp gốc')
assert.doesNotMatch(space, /uHasTexture[^\n]*\n[^\n]*vec3 color = vec3\(0\.0\)/, 'không xử lý khung chưa có ảnh')
assert.match(space, /if \(uHasTexture < 0\.5\)/, 'khung chưa có ảnh không còn lối hiển thị riêng')

console.log('HX9_ORB_SPACE_PASS')
