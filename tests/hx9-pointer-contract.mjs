// Tự nghiệm thu phần "một cử chỉ, một kết quả": buồng lái trên laptop và con trỏ trên đảo.
//
// Không cần trình duyệt. Ba lớp kiểm:
//   A. Dựng readingView bằng three thật (chép ra .cache, chỉ đổi hai dòng import,
//      phần thân so từng byte với bản gốc) rồi chạy bậc thang góc nhìn.
//   B. Bảng phát sự kiện trong exhibition.js: rời màn phải về BA MÀN, chỉ có
//      một chỗ duy nhất xin về buồng lái và chỗ đó là cú chạm trên điện thoại.
//   C. Trên đảo: chỉ còn đúng một đường bật chuột tự do (video HEX), và mọi
//      đường khác phải dừng ở màn tạm dừng — tức là không bao giờ còn trạng thái
//      "con trỏ đi lại được nhưng không ngắm được".
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const read = (p) => readFileSync(resolve(root, p), 'utf8')

/* ── A. Bậc thang góc nhìn, chạy bằng three thật ─────────────────────────── */

const threeEntry = resolve(root, 'source/node_modules/three/build/three.module.js')
const viewCenter = /export const VIEW_CENTER_Y = ([0-9.]+)/.exec(read('source/immersive/src/lib/flight.ts'))
assert.ok(viewCenter, 'VIEW_CENTER_Y không đọc được từ nguồn')

mkdirSync(resolve(root, '.cache'), { recursive: true })
writeFileSync(resolve(root, '.cache/view-center.mjs'), `export const VIEW_CENTER_Y = ${viewCenter[1]}\n`)
const source = read('assets/immersive/src/readingView.js')
const patched = source
  .replace("from 'three'", `from '${pathToFileURL(threeEntry).href}'`)
  .replace("from 'ship/lib/flight'", `from '${pathToFileURL(resolve(root, '.cache/view-center.mjs')).href}'`)
assert.notEqual(patched, source, 'readingView.js không còn import three / ship/lib/flight')
const probe = resolve(root, '.cache/reading-view-probe.mjs')
writeFileSync(probe, patched)
// Bản chạy thử chỉ được khác bản gốc ở hai dòng import.
const strip = (s) => s.split('\n').filter((l) => !/^import .* from '/.test(l)).join('\n')
assert.equal(strip(patched), strip(source), 'bản chạy thử đã bị sửa nhiều hơn hai dòng import')

const THREE = await import(pathToFileURL(threeEntry).href)
const { createReadingView } = await import(pathToFileURL(probe).href)

globalThis.window ??= new EventTarget()
globalThis.location ??= { origin: 'http://localhost' }

const W = 1280
const H = 720
const BASE_FOV = 58
const camera = new THREE.PerspectiveCamera(BASE_FOV, W / H, 0.1, 500)
const screen = (index, x, w, h, yaw) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial())
  mesh.userData.hx9TriadIndex = index
  mesh.position.set(x, 1.25, -1.35)
  mesh.rotation.y = yaw
  mesh.updateMatrixWorld(true)
  return { index, mesh }
}
const screens = [
  screen(2, -1.25, 0.92, 0.68, 0.42),
  screen(0, 0, 1.35, 0.64, 0),
  screen(3, 1.25, 0.92, 0.68, -0.42),
]
const dockPosition = new THREE.Vector3(0, 1.15, 0)
const dockLook = new THREE.Vector3(0, 1.15, -3)
const view = createReadingView(camera, screens, dockPosition, dockLook)

// Chạy tới khi mắt đứng yên. `blend` = 0 nghĩa là readingView không cầm camera
// (ghế lái do phần bay của tàu điều khiển), 1 là đang ở góc nhìn đọc.
let blend = 0
const settle = (event) => {
  // 0 là một đích hợp lệ (màn giữa), nên không được lọc bằng dấu chân trị.
  if (event !== undefined && event !== null) window.dispatchEvent(new CustomEvent('orbita-screen-focus-request', { detail: event }))
  for (let i = 0; i < 240; i += 1) {
    blend = view.update({ warp: false, reduced: false }, 1 / 60, true, W, H)
    view.projection(BASE_FOV, W, H)
  }
  camera.updateMatrixWorld(true)
  return camera.position.clone()
}
const ndc = (mesh) => {
  const v = mesh.geometry.boundingBox
    ? new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position)
    : new THREE.Box3().setFromObject(mesh)
  const c = v.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).project(camera)
  return c
}
const near = (a, b, eps = 0.02) => a.distanceTo(b) <= eps

// 1. Buồng lái: readingView không được mó vào camera — ghế lái do phần bay của
// tàu lo, và mắt ở đây không được tự trôi.
const sentinel = new THREE.Vector3(1, 2, 3)
camera.position.copy(sentinel)
settle('dock')
assert.equal(blend, 0, 'buồng lái phải trả camera lại cho phần bay (blend = 0)')
assert.ok(near(camera.position, sentinel, 1e-6), `buồng lái không được đẩy mắt: ${camera.position.toArray()}`)
assert.equal(Math.round(camera.fov), BASE_FOV, 'buồng lái phải giữ góc nhìn gốc')
const dockEye = dockPosition.clone()

// 2. Ba màn: thấy cả ba, mắt lùi ra sau ghế.
const triadEye = settle('all')
assert.ok(triadEye.z > dockEye.z + 0.3, 'ba màn phải lùi mắt ra sau ghế lái')
for (const s of screens.filter((e) => e.index !== 0)) {
  const p = ndc(s.mesh)
  assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `màn ${s.index} nằm ngoài khung ở góc ba màn`)
}

// 3. Rê lên một màn: vào màn đó, góc nhìn hẹp lại, màn đó ở giữa khung.
const left = settle(2)
const right = settle(3)
const middle = settle(0)
assert.ok(left.x < middle.x - 0.3 && right.x > middle.x + 0.3, 'vào màn trái/phải phải lệch sang hai bên')
assert.equal(Math.round(camera.fov), 48, 'trong một màn phải hẹp góc nhìn')
const byIndex = (i) => screens.find((s) => s.index === i)
assert.ok(Math.abs(ndc(byIndex(0).mesh).x) < 0.25, 'màn giữa phải ở giữa khung khi đã vào')
assert.ok(left.distanceTo(byIndex(2).mesh.position) < dockEye.distanceTo(byIndex(2).mesh.position), 'vào màn phải lại gần hơn')

// 4. Khe giữa hai màn: mắt đứng lưng chừng, góc nhìn mở rộng, hai đầu là hai màn.
const half = settle({ pair: true, a: 0, b: 3, t: 0.5 })
assert.ok(half.x > middle.x + 0.05 && half.x < right.x - 0.05, `lưng chừng phải nằm giữa hai màn: ${half.x}`)
assert.ok(camera.fov > 48 + 8, `lưng chừng phải mở góc nhìn: ${camera.fov}`)
const atA = settle({ pair: true, a: 0, b: 3, t: 0 })
const fovAtA = camera.fov
settle({ pair: true, a: 0, b: 3, t: 1 })
assert.ok(atA.distanceTo(middle) < 0.05, 't = 0 phải trùng màn a')
assert.ok(camera.position.distanceTo(right) < 0.05, 't = 1 phải trùng màn b')
assert.ok(fovAtA > 48, 't = 0 vẫn phải mở góc nhìn một chút')

// 5. Rời màn → về BA MÀN, không phải về ghế lái. Đây là điều chỉnh của chủ dự án.
settle(2)
const back = settle('all')
assert.ok(near(back, triadEye, 0.05), `rời màn phải về ba màn, không về ghế lái: ${back.toArray()}`)
assert.equal(blend, 1, 'rời màn vẫn phải đang ở góc nhìn đọc, không rơi về ghế lái')

// 6. E đổi đúng hai trạng thái: buồng lái ↔ ba màn, không có nấc thứ ba.
const press = (code) => {
  const e = new Event('keydown')
  Object.defineProperty(e, 'code', { value: code })
  window.dispatchEvent(e)
}
settle('dock')
press('KeyE')
const afterE = settle()
assert.ok(near(afterE, triadEye, 0.05), 'E từ buồng lái phải mở ba màn')
press('KeyE')
settle()
assert.equal(blend, 0, 'E lần hai phải trả camera về phần bay')
press('Escape')
settle('all')
press('Escape')
settle()
assert.equal(blend, 0, 'Esc phải về buồng lái từ bất kỳ đâu')

/* ── B. Bảng phát sự kiện của buồng lái ──────────────────────────────────── */

const exhibition = read('assets/immersive/src/exhibition.js')
const liftOut = /function liftOut\(\)\s*\{([\s\S]*?)\n  \}/.exec(exhibition)
assert.ok(liftOut, 'exhibition.js không còn liftOut()')
assert.match(liftOut[1], /detail: 'all'/, 'rời màn phải xin về ba màn')
assert.doesNotMatch(liftOut[1], /detail: 'dock'/, 'rời màn không được xin về ghế lái')

const dockRequests = [...exhibition.matchAll(/detail: 'dock'/g)]
assert.equal(dockRequests.length, 1, `chỉ được có một chỗ xin về buồng lái, đang có ${dockRequests.length}`)
const onClickBody = /const onClick = event => \{([\s\S]*?)\n  \};/.exec(exhibition)
assert.ok(onClickBody, 'exhibition.js không còn onClick')
assert.match(onClickBody[1], /detail: 'dock'/, 'chỗ xin về buồng lái phải là cú chạm trên điện thoại')

for (const handler of ['hover', 'onPointerLeave']) {
  const body = new RegExp(`(?:function |const )${handler}[^{]*\\{([\\s\\S]*?)\\n  (?:\\}|;|\\n)`).exec(exhibition)
  assert.ok(body, `exhibition.js không còn ${handler}`)
  // Chỉ được gọi liftOut, không được tự phát 'dock'.
  assert.doesNotMatch(body[1], /orbita-screen-focus-request[\s\S]*detail: 'dock'/, `${handler} tự phát về buồng lái`)
}

// Mở màn bằng E không được đọc vị trí con trỏ đang nằm yên thành một cú rê.
const projectBody = /function project\(camera, width, height\) \{([\s\S]*?)\n  \}/.exec(exhibition)
assert.ok(projectBody, 'exhibition.js không còn project(camera)')
assert.match(projectBody[1], /if \(pointer\.armed\) hover\(\)/, 'project() phải chỉ hover khi con trỏ đã thực sự cử động')
const onCameraModeBody = /const onCameraMode = event => \{([\s\S]*?)\n  \};/.exec(exhibition)
assert.ok(onCameraModeBody, 'exhibition.js không còn onCameraMode')
assert.match(onCameraModeBody[1], /pointer\.armed = false/, 'đổi góc nhìn phải hạ cờ hover của con trỏ')
const onPointerMoveBody = /const onPointerMove = event => \{([\s\S]*?)\};;?/.exec(exhibition)
assert.ok(onPointerMoveBody, 'exhibition.js không còn onPointerMove')
assert.match(onPointerMoveBody[1], /pointer\.armed = true/, 'rê chuột phải dựng cờ hover')

// Ra khỏi màn là một cử chỉ đi LÊN, không phải lướt ngang: quét ngang qua
// buồng lái không được phép giật mắt về ba màn giữa đường.
// The rule moved into its own module so it can be executed in a test; this
// static contract still checks that the cockpit delegates to it instead of
// keeping a second copy of the condition. Behaviour: tests/hx9-exit-rules.mjs.
const exitRules = readFileSync('assets/immersive/src/exitRules.js', 'utf8')
const liftRule = /export const LIFT_ABOVE_PX = (\d+)/.exec(exitRules)
assert.ok(liftRule, 'exitRules.js mất ngưỡng rời màn')
const liftPx = Number(liftRule[1])
assert.match(exhibition, /import \{ exitByLift \} from 'ship\/exitRules'/,
  'exhibition.js phải dùng luật rời màn ở mô-đun dùng chung')
const hoverBody = /function hover\(\) \{([\s\S]*?)\n  \}/.exec(exhibition)
assert.ok(hoverBody, 'exhibition.js không còn hover()')
assert.match(hoverBody[1], /pointer\.anchorY = pointer\.y/, 'hover phải ghi lại chỗ vừa chạm màn')
assert.match(
  hoverBody[1],
  /if \(unionRect && exitByLift\(pointer\.y, unionRect\.top, pointer\.anchorY\)\)/,
  'rời màn phải đo đủ ba số: vị trí hiện tại, mép trên của màn, chỗ vừa chạm màn',
)
assert.ok(liftPx >= 16, `ngưỡng đi lên ${liftPx}px quá nhỏ để phân biệt với lướt ngang`)
// Bàn tay ảo: có phần tử, có CSS, và không bao giờ ăn mất cú bấm của người xem.
assert.match(exhibition, /className = 'ex-hand'/, 'exhibition.js không còn bàn tay ảo')
assert.match(exhibition, /handDock/, 'bàn tay ảo phải có câu cho buồng lái')
assert.match(exhibition, /handReading/, 'bàn tay ảo phải có câu cho lúc đọc')
assert.match(read('assets/immersive/src/cockpit.css'), /\n\.ex-hand \{/, 'cockpit.css thiếu .ex-hand')
const handCss = /\.ex-hand \{([\s\S]*?)\}/.exec(read('assets/immersive/src/cockpit.css'))[1]
assert.doesNotMatch(handCss, /pointer-events:auto/, 'bàn tay ảo không được chặn con trỏ')
assert.match(handCss, /clip-path:inset\(50%\)/, 'DOM chỉ là thông báo trợ năng')
assert.match(exhibition, /hx9-spatial-instruction/, 'hướng dẫn hiển thị là vật thể 3D')
assert.match(exhibition, /handAnchor\.add\(group\)/, 'hologram neo vào buồng lái, không gắn vào màn hình')
assert.doesNotMatch(exhibition, /mesh\.add\(group\)/, 'hướng dẫn không che màn hình dự án')
assert.match(exhibition, /new SpatialText\(\)/, 'chữ hướng dẫn là mesh không phải canvas')
assert.match(exhibition, /THREE\.AdditiveBlending/, 'hologram dùng ánh sáng trong suốt')
assert.match(exhibition, /mode === 'dock' \|\| mode === 'all'/, 'ẩn hướng dẫn khi phóng gần một màn hình')

/* ── C. Trên đảo: con trỏ ────────────────────────────────────────────────── */

const island = ['App.tsx', 'ui/Overlay.tsx', 'scene/Experience.tsx', 'scene/Player.tsx', 'scene/Cinema.tsx', 'scene/Station.tsx']
const files = Object.fromEntries(island.map((f) => [f, read(`source/src/${f}`)]))
const setFreeTrue = []
for (const [file, src] of Object.entries(files))
  for (const m of src.matchAll(/\.setFree\(true\)/g)) setFreeTrue.push(file)

assert.deepEqual(setFreeTrue, ['scene/Experience.tsx'], `chỉ video HEX được bật chuột tự do, đang có: ${setFreeTrue}`)
assert.match(files['scene/Experience.tsx'], /setFree\(false\)/, 'video HEX phải trả lại điều khiển tầm nhìn')
assert.match(files['scene/Experience.tsx'], /requestLock\(\)/, 'sau video HEX phải xin khoá chuột lại')
assert.doesNotMatch(files['scene/Cinema.tsx'], /setFree\(true\)/, 'rạp phim không được thả con trỏ')

// Mọi đường "không khoá được chuột" phải dừng ở màn tạm dừng.
const lockLater = /function checkLockLater\(\) \{[\s\S]*?\n\}/.exec(files['scene/Player.tsx'])
assert.ok(lockLater, 'Player.tsx không còn checkLockLater')
assert.match(lockLater[0], /setPaused\(true\)/, 'không khoá được chuột phải hiện màn tạm dừng')
assert.doesNotMatch(lockLater[0], /setFree\(/, 'không khoá được chuột không được thả con trỏ')

// Bấm để tiếp tục là một cái bấm trên cả màn hình, không phải hai lần.
assert.match(files['ui/Overlay.tsx'], /onClick=\{resumeGame\}/, 'màn tạm dừng phải bấm một lần là vào lại')
assert.match(files['scene/Player.tsx'], /setPaused\(false\)/, 'vào lại phải bỏ tạm dừng')

// Sản phẩm dựng phải chứa đúng phần vừa sửa (bản đã đồng bộ, không phải bản cũ).
const shipPage = read('assets/immersive/index.html')
const imports = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(shipPage)[1]).imports
const decode = (key) => Buffer.from(imports[key].slice(imports[key].indexOf(',') + 1), 'base64').toString('utf8')
assert.equal(decode('ship/exhibition'), exhibition, 'trang tàu chưa đồng bộ exhibition.js')
assert.equal(decode('ship/readingView'), source, 'trang tàu chưa đồng bộ readingView.js')

const islandPage = read('index.html')
// Trang đảo cất từng mô-đun dưới dạng base64 và dựng importmap lúc chạy, nên
// phải giải các khối base64 ra rồi mới tìm được dấu hiệu của phần vừa sửa.
const decodedIsland = [...islandPage.matchAll(/[A-Za-z0-9+/]{400,}={0,2}/g)]
  .map((m) => {
    try {
      return Buffer.from(m[0] + '='.repeat((4 - (m[0].length % 4)) % 4), 'base64').toString('utf8')
    } catch {
      return ''
    }
  })
  .filter((t) => t.length > 0)
assert.ok(decodedIsland.length > 0, 'trang đảo không có khối mô-đun nào')
for (const marker of ['orbita-seat-pick', 'orbita-hex-video-interact', 'Đã ngồi vào ghế']) {
  assert.ok(
    decodedIsland.some((t) => t.includes(marker)) || islandPage.includes(marker),
    `bản dựng trên đảo thiếu ${marker} — chạy lại sync-space-first-standalone`,
  )
}

console.log('HX9_POINTER_CONTRACT_PASS dock/triad/lean/pair/lift-out + island cursor')
