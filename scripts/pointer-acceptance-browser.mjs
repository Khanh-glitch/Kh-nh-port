// Nghiệm thu bằng trình duyệt thật: bậc thang một cử chỉ một kết quả trong buồng lái.
//
// Chạy sau khi đã dựng dist-pages và phục vụ nó ở 127.0.0.1:4173 (xem workflow
// pointer-acceptance.yml). Cần Playwright + Chromium thật vì đây là WebGL.
//
// Điều được chứng minh, theo đúng thứ tự người xem trải qua:
//   1. buồng lái: con trỏ ẩn, camera ở ghế lái;
//   2. E: mở ba màn, thấy cả ba khung;
//   3. rê vào từng màn: vào đúng màn đó;
//   4. rê vào khe giữa hai màn: xin góc nhìn lưng chừng;
//   5. rời màn: về BA MÀN, không rơi về ghế lái;
//   6. Esc: về buồng lái.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '../source/node_modules/playwright')
const base = process.env.ORBITA_BASE || 'http://127.0.0.1:4173'
const out = 'pointer-evidence'
mkdirSync(out, { recursive: true })

const started = Date.now()
const report = { steps: [], errors: [], requests: [], modes: [], shots: [], timings: [] }
const mark = (name) => report.timings.push({ name, at: Math.round((Date.now() - started) / 1000) })
const fail = (message) => {
  report.failure = message
  throw new Error(message)
}
const expect = (ok, message) => {
  if (!ok) fail(message)
}

const browser = await chromium.launch({
  headless: true,
  args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 })
page.on('pageerror', (error) => report.errors.push(String(error)))

try {
  await page.goto(`${base}/?hx9DiagnosticSpeed=6`, { waitUntil: 'domcontentloaded', timeout: 180000 })
  mark('loaded')
  // Máy chủ CI lạnh và 52 MB mô hình đi qua một tiến trình python duy nhất:
  // chờ rộng tay, đừng biến sự chậm của máy thành lỗi của giao diện.
  // Buồng lái là một iframe riêng (thẻ iframe trong Overlay, tiêu đề
  // "Buồng lái HX—9") để cảnh dựng tàu không dùng chung ngữ cảnh WebGL với đảo.
  const shipSelector = 'iframe[title*="Buồng lái"]'
  await page.waitForSelector(shipSelector, { timeout: 300000 })
  mark('iframe')
  const ship = await page.$(shipSelector)
  const frame = await ship.contentFrame()
  await frame.waitForFunction(() => window.__orbitaHx9?.complete === true, null, { timeout: 600000 })
  mark('cinematic-complete')

  // Ghi lại trạng thái thật của khung tàu trước khi chạm vào bất cứ thứ gì: nếu
  // một bước sau hỏng, báo cáo vẫn nói được đang đứng ở đâu.
  report.diagnostic = await frame.evaluate(() => ({
    hx9: window.__orbitaHx9 ? { ...window.__orbitaHx9 } : null,
    canvas: Boolean(document.querySelector('canvas')),
    cursor: document.querySelector('canvas')?.style.cursor ?? '',
    panels: document.querySelectorAll('.ex-panel').length,
    hasProbe: typeof window.__orbitaProbe,
  }))
  await frame.evaluate(() => {
    window.__orbitaProbe = true
    window.__probe = { modes: [], requests: [] }
    window.addEventListener('orbita-camera-mode', (event) => {
      window.__probe.modes.push(event.detail)
      window.parent?.postMessage({ type: 'POINTER_MODE', detail: event.detail }, '*')
    })
    window.addEventListener('orbita-screen-focus-request', (event) => {
      window.__probe.requests.push(event.detail)
    })
  })

  const state = () =>
    frame.evaluate(() => ({
      probe: window.__orbitaProbeState ?? null,
      mode: window.__probe.modes.at(-1) ?? 'dock',
      modes: window.__probe.modes.slice(),
      requests: window.__probe.requests.slice(),
      cursor: document.querySelector('canvas')?.style.cursor ?? '',
      rects: window.__orbitaDisplayRects ?? null,
    }))

  // Chuột thật đi qua đúng thẻ iframe đang phủ kín màn hình: trình duyệt tự
  // tìm phần tử dưới con trỏ, nên đây là phép thử thẳng vào hit-test của cảnh
  // chứ không phải một sự kiện tự chế.
  const box = await ship.boundingBox()
  const move = async (x, y) => {
    await page.mouse.move(box.x + x, box.y + y, { steps: 3 })
  }
  const key = (code) => frame.evaluate((code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })), code)
  const wait = (ms = 1500) => page.waitForTimeout(ms)
  const shot = async (name) => {
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 })
    report.shots.push(`${out}/${name}.png`)
  }
  const centre = (rect) => [Math.round((rect.left + rect.right) / 2), Math.round((rect.top + rect.bottom) / 2)]
  // Một điểm chắc chắn nằm ngoài mọi màn và ngoài khe giữa hai màn. Khe chỉ
  // tính khi con trỏ cùng hàng dọc với cụm màn, nên đi ra dưới hoặc lên trên
  // cụm là ra khỏi màn — hai đường thoát mà giao diện thật sự có.
  let union = null
  const emptySpot = () => {
    const width = box.width
    const height = box.height
    if (!union) return [20, 20]
    const below = Math.round(union.bottom) + 16
    if (below < height - 4) return [Math.max(8, Math.round(union.left / 2)), below]
    const above = Math.round(union.top) - 16
    if (above > 4) return [Math.round((union.left + union.right) / 2), above]
    return [Math.max(4, Math.round(union.left) - 16), Math.round((union.top + union.bottom) / 2)]
  }
  const record = (name, detail) => report.steps.push({ name, ...detail })

  // 1. Buồng lái: con trỏ ẩn hẳn, chưa mở màn nào.
  await move(550, 360)
  await wait(800)
  const dock = await state()
  const dockCursor = dock.probe?.cursor ?? dock.cursor
  expect(dock.mode === 'dock', `mở đầu phải ở buồng lái, đang là ${dock.mode}`)
  expect(dockCursor === 'none', `con trỏ phải ẩn ở buồng lái, đang là "${dockCursor}" (thấy: ${JSON.stringify(dock.probe)})`)
  record('cockpit', { mode: dock.mode, cursor: dockCursor, probe: dock.probe })
  await shot('01-cockpit')

  // 2. E: mở ba màn.
  await key('KeyE')
  await wait(2000)
  // measure() chỉ chạy khi có cử động hoặc khi đổi góc nhìn; hỏi lại vài lần
  // cho tới khi ba khung xuất hiện thay vì đọc đúng một nhịp.
  const hasTriad = (live) => Boolean(live) && [0, 2, 3].every((index) => live[index])
  for (let i = 0; i < 20; i += 1) {
    const seen = await state()
    if (hasTriad(seen.rects?.rects)) break
    // Khuấy con trỏ ở chỗ trống, không ở giữa màn: ở giữa thì chính phép đo
    // sẽ làm mắt lao vào màn giữa và bài kiểm tự phá kết quả của nó.
    union = seen.rects?.union ?? null
    await move(...emptySpot())
    await wait(400)
  }
  const triad = await state()
  const rects = triad.rects?.rects ?? {}
  union = triad.rects?.union ?? null
  expect(triad.mode === 'all', `E phải mở ba màn, đang là ${triad.mode}`)
  expect(hasTriad(rects), `cả ba màn 0, 2, 3 phải đo được, đang thấy ${Object.keys(rects).join(',')}`)
  record('three-screens', { mode: triad.mode, rects: Object.keys(rects) })
  await shot('02-three-screens')

  // Mỗi lần đổi góc nhìn, khung chiếu của ba màn lại đổi theo, nên bài kiểm
  // luôn quay về ba màn, đo lại khung, rồi mới rê vào đúng khung vừa đo.
  const backToTriad = async () => {
    await move(...emptySpot())
    await wait(1800)
    const stage = await state()
    union = stage.rects?.union ?? union
    return { stage, live: stage.rects?.rects ?? {} }
  }

  // 3. Rê vào từng màn: vào đúng màn đó.
  for (const index of [0, 2, 3]) {
    const { stage, live } = await backToTriad()
    expect(stage.mode === 'all', `trước khi rê vào màn ${index} phải đang ở ba màn, đang là ${stage.mode}`)
    if (!live[index]) fail(`không đo được khung màn ${index}`)
    await move(...centre(live[index]))
    await wait(2000)
    const focused = await state()
    expect(focused.mode === index, `rê vào màn ${index} phải vào màn đó, đang là ${focused.mode}`)
    record(`focus-${index}`, { mode: focused.mode })
    if (index === 0) await shot('03-one-display')
  }

  // 4. Khe giữa hai màn: xin góc nhìn lưng chừng.
  const { live: fresh } = await backToTriad()
  const ordered = [2, 0, 3].filter((i) => fresh[i]).map((i) => [i, fresh[i]])
  const [leftIndex, leftRect] = ordered[0]
  const [, middleRect] = ordered[1]
  const gapX = Math.round((leftRect.right + middleRect.left) / 2)
  const gapTop = Math.max(leftRect.top, middleRect.top)
  const gapBottom = Math.min(leftRect.bottom, middleRect.bottom)
  expect(gapBottom > gapTop, 'hai màn bên không cùng hàng dọc, không có khe để thử')
  await move(gapX, Math.round((gapTop + gapBottom) / 2))
  await wait(1200)
  const pair = await state()
  const pairRequest = pair.requests.filter((d) => d && typeof d === 'object' && d.pair).at(-1)
  expect(Boolean(pairRequest), 'rê vào khe giữa hai màn phải xin góc nhìn lưng chừng')
  expect(pairRequest.a === leftIndex || pairRequest.b === leftIndex, `khe phải nằm giữa màn ${leftIndex} và màn kề`)
  record('gap', { pair: pairRequest })
  await shot('04-between-two-displays')

  // 5. Rời màn: về BA MÀN, không rơi về ghế lái. Đây là điều chủ dự án sửa lại.
  await move(...centre(fresh[0]))
  await wait(2000)
  expect((await state()).mode === 0, 'vào màn giữa từ khe phải vào lại được')
  await move(...emptySpot())
  await wait(2200)
  const lifted = await state()
  expect(lifted.mode === 'all', `rời màn phải về ba màn, đang là ${lifted.mode}`)
  const lastRequest = lifted.requests.at(-1)
  expect(lastRequest === 'all', `rời màn phải xin 'all', lần cuối xin ${JSON.stringify(lastRequest)}`)
  record('lift-out', { mode: lifted.mode, request: lastRequest })
  await shot('05-back-to-three-screens')

  // 5b. Làm lại lần nữa để chắc đường thoát không chỉ đúng một lần.
  await move(...centre(fresh[0]))
  await wait(2000)
  await move(...emptySpot())
  await wait(2200)
  const again = await state()
  expect(again.mode === 'all', `rời màn lần hai vẫn phải về ba màn, đang là ${again.mode}`)
  record('lift-out-again', { mode: again.mode })

  // 6. Esc: về buồng lái, con trỏ vẫn ẩn.
  await key('Escape')
  await wait(2000)
  const back = await state()
  expect(back.mode === 'dock', `Esc phải về buồng lái, đang là ${back.mode}`)
  const backCursor = back.probe?.cursor ?? back.cursor
  expect(backCursor === 'none', `buồng lái phải ẩn con trỏ, đang là "${backCursor}"`)
  record('escape', { mode: back.mode })
  await shot('06-cockpit-again')

  expect(report.errors.length === 0, `lỗi trang: ${report.errors.join(' | ')}`)
  report.ok = true
  console.log(`POINTER_ACCEPTANCE_PASS ${JSON.stringify(report)}`)
} catch (error) {
  report.error = String(error)
  try {
    report.iframes = await page.evaluate(() => [...document.querySelectorAll('iframe')].map((f) => f.title || f.src))
  } catch {
    report.iframes = null
  }
  console.error(`POINTER_ACCEPTANCE_FAILED ${JSON.stringify(report)}`)
  process.exitCode = 1
} finally {
  writeFileSync(`${out}/result.json`, JSON.stringify(report, null, 2))
  await browser.close()
}
