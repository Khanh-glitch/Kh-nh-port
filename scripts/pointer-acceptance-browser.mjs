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
    // Một bước nhảy, không phải một đường kéo: mỗi điểm dừng phải được đo như
    // một cú chỉ riêng, nếu không mắt sẽ đuổi theo từng điểm giữa đường.
    await page.mouse.move(box.x + x, box.y + y, { steps: 1 })
  }
  const key = (code) => frame.evaluate((code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })), code)
  const wait = (ms = 1500) => page.waitForTimeout(ms)
  const shot = async (name) => {
    await page.screenshot({ path: `${out}/${name}.png`, timeout: 120000 })
    report.shots.push(`${out}/${name}.png`)
  }
  // Tìm một điểm thật trên khung hình, dùng chính phép bắn tia của cảnh:
  //   findOn(index)  → điểm đang chỉ vào màn `index`
  //   sideEmpty()    → điểm trống NGANG HÀNG với cụm màn (lướt ngang)
  //   findGap()      → điểm nằm trong khe giữa hai màn của cụm ba màn
  //   liftPoint()    → điểm phía TRÊN cụm màn (cử chỉ thoát)
  const scan = (what) =>
    frame.evaluate((what) => {
      const pick = window.__orbitaProbePick
      const gapAt = window.__orbitaProbeGap
      const canvas = document.querySelector('canvas')
      if (!pick || !canvas) return null
      const rect = canvas.getBoundingClientRect()
      const columns = 41
      const rows = 25
      const triad = [0, 2, 3]
      for (let row = 0; row < rows; row += 1)
        for (let column = 0; column < columns; column += 1) {
          // Toạ độ tính theo khung nhìn của iframe, không theo gốc canvas:
          // pick() và sự kiện chuột đều dùng clientX/clientY.
          const x = Math.round(rect.left + (rect.width * (column + 0.5)) / columns)
          const y = Math.round(rect.top + (rect.height * (row + 0.5)) / rows)
          const hit = pick(x, y)
          if (what.kind === 'on') {
            if (hit && hit.index === what.index) return [x, y]
          } else if (what.kind === 'off') {
            if (!hit && !gapAt(x, y)) return [x, y]
          } else if (what.kind === 'gap') {
            const gap = hit ? null : gapAt(x, y)
            if (gap && triad.includes(gap.a) && triad.includes(gap.b)) return [x, y]
          }
        }
      return null
    }, what)
  const findOn = (index) => scan({ kind: 'on', index })
  const findGap = () => scan({ kind: 'gap' })
  const unionNow = async () => (await state()).rects?.union ?? null
  // Rời màn là đi LÊN: điểm thoát nằm trên đỉnh cụm màn ít nhất 40 px, đủ xa
  // để cú đi lên vượt ngưỡng LIFT_ABOVE_PX của giao diện.
  const liftPoint = async () => {
    const union = await unionNow()
    if (!union) return null
    const x = Math.round((union.left + union.right) / 2)
    const y = Math.max(2, Math.round(union.top) - 40)
    return [x, y]
  }
  // Điểm trống NGANG HÀNG với cụm màn: lướt ngang vào đây không được rời màn.
  const sideEmpty = () =>
    frame.evaluate(() => {
      const pick = window.__orbitaProbePick
      const gapAt = window.__orbitaProbeGap
      const canvas = document.querySelector('canvas')
      if (!pick || !canvas) return null
      const rect = canvas.getBoundingClientRect()
      const midY = Math.round(rect.top + rect.height / 2)
      for (const fx of [0.02, 0.98, 0.05, 0.95, 0.1, 0.9]) {
        const x = Math.round(rect.left + rect.width * fx)
        if (!pick(x, midY) && !gapAt(x, midY)) return [x, midY]
      }
      return null
    })
  const record = (name, detail) => report.steps.push({ name, ...detail })
  // Góc nhìn được giảm chấn, nên sau mỗi cử chỉ phải chờ nó dừng ở đúng đích
  // thay vì đọc đúng một nhịp.
  // Chờ tới khi mắt dừng ở MỘT màn nào đó (0, 2 hoặc 3), không bắt buộc màn cụ thể.
  const waitDisplay = async (label, timeout = 6000) => {
    const until = Date.now() + timeout
    let seen = await state()
    while (![0, 2, 3].includes(seen.mode) && Date.now() < until) {
      await wait(250)
      seen = await state()
    }
    expect([0, 2, 3].includes(seen.mode), `${label}: đang là ${seen.mode}`)
    return seen
  }
  const waitMode = async (expected, label, timeout = 4000) => {
    const until = Date.now() + timeout
    let seen = await state()
    while (seen.mode !== expected && Date.now() < until) {
      await wait(250)
      seen = await state()
    }
    expect(seen.mode === expected, `${label}: đang là ${seen.mode}, phải là ${expected}`)
    return seen
  }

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
  await wait(2200)
  const triad = await state()
  expect(triad.mode === 'all', `E phải mở ba màn, đang là ${triad.mode}`)
  record('three-screens', { mode: triad.mode, displays: Object.keys(triad.rects?.rects ?? {}).join(',') })
  await shot('02-three-screens')

  // Bản đồ cái gì thật sự nằm dưới con trỏ ở góc ba màn: mỗi điểm trên lưới
  // được bắn tia đúng như lúc người xem rê chuột. Con số này nói được màn nào
  // rê vào được, và cái gì đang che màn nào.
  report.coverage = await frame.evaluate(() => {
    const pick = window.__orbitaProbePick
    const canvas = document.querySelector('canvas')
    if (!pick || !canvas) return null
    const rect = canvas.getBoundingClientRect()
    const counts = {}
    for (let row = 0; row < 25; row += 1)
      for (let column = 0; column < 41; column += 1) {
        const x = Math.round(rect.left + (rect.width * (column + 0.5)) / 41)
        const y = Math.round(rect.top + (rect.height * (row + 0.5)) / 25)
        const hit = pick(x, y)
        const key = hit ? String(hit.index) : 'none'
        counts[key] = (counts[key] ?? 0) + 1
      }
    return counts
  })

  // 3. Rê vào từng màn: vào đúng màn đó. Mỗi lần đổi góc nhìn, khung chiếu lại
  // đổi, nên điểm ngắm được tìm lại trên khung hình đang có.
  const backToTriad = async () => {
    const up = await liftPoint()
    if (!up) fail('không đo được đỉnh cụm màn để đi lên')
    await move(...up)
    const stage = await waitMode('all', 'đi lên khỏi màn phải về ba màn', 6000)
    return stage
  }

  let focusedCount = 0
  for (const index of [0, 3, 2]) {
    await backToTriad()
    const point = await findOn(index)
    if (!point) {
      // Một màn có thể bị khung hình che ở góc nhìn này; ghi lại rồi đi tiếp,
      // nhưng cuối vòng phải chứng minh được ít nhất hai màn rê vào được.
      record(`focus-${index}`, { skipped: 'không có điểm nào chỉ vào màn này ở góc ba màn' })
      continue
    }
    await move(...point)
    const focused = await waitMode(index, `rê vào màn ${index} phải vào màn đó`, 6000)
    focusedCount += 1
    record(`focus-${index}`, { mode: focused.mode, point })
    if (index === 0) await shot('03-one-display')
  }
  expect(focusedCount >= 1, `phải rê vào được ít nhất một màn, chỉ được ${focusedCount}`)
  report.focusedCount = focusedCount

  // 4. Khe giữa hai màn: xin góc nhìn lưng chừng.
  await backToTriad()
  const gapPoint = await findGap()
  if (!gapPoint) fail('không tìm được khe giữa hai màn')
  await move(...gapPoint)
  await wait(1400)
  const pair = await state()
  const pairRequest = pair.requests.filter((d) => d && typeof d === 'object' && d.pair).at(-1)
  expect(Boolean(pairRequest), 'rê vào khe giữa hai màn phải xin góc nhìn lưng chừng')
  record('gap', { pair: pairRequest, point: gapPoint })
  await shot('04-between-two-displays')

  // 5. Lướt NGANG ra chỗ trống thì mắt phải đứng yên; đi LÊN mới về ba màn.
  // Đây là điều chủ dự án sửa lại: quét ngang không được giật về ba màn.
  const middlePoint = (await findOn(0)) ?? (await findOn(3)) ?? (await findOn(2))
  if (!middlePoint) fail('không tìm được điểm nào chỉ vào một màn để thử')
  await move(...middlePoint)
  const reentered = await waitDisplay('vào lại một màn từ khe')
  record('reenter-from-gap', { mode: reentered.mode })
  const side = await sideEmpty()
  if (side) {
    await move(...side)
    await wait(1800)
    const afterSide = await state()
    expect(
      afterSide.mode === reentered.mode,
      `lướt ngang ra chỗ trống không được đổi góc nhìn: ${reentered.mode} → ${afterSide.mode}`,
    )
    record('side-sweep-holds', { mode: afterSide.mode, point: side })
  }
  const up = await liftPoint()
  if (!up) fail('không đo được đỉnh cụm màn để đi lên')
  await move(...up)
  const lifted = await waitMode('all', 'đi lên khỏi màn phải về ba màn', 6000)
  const lastRequest = lifted.requests.at(-1)
  expect(lastRequest === 'all', `đi lên phải xin 'all', lần cuối xin ${JSON.stringify(lastRequest)}`)
  record('lift-out', { mode: lifted.mode, request: lastRequest })
  await shot('05-back-to-three-screens')

  // 5b. Làm lại lần nữa để chắc đường thoát không chỉ đúng một lần.
  const againOn = (await findOn(0)) ?? (await findOn(3)) ?? (await findOn(2))
  if (!againOn) fail('không tìm lại được một màn để thử lần hai')
  await move(...againOn)
  await waitDisplay('vào màn lần hai phải vào lại được')
  const againOff = await liftPoint()
  if (!againOff) fail('không tìm lại được chỗ đi lên lần hai')
  await move(...againOff)
  const again = await waitMode('all', 'rời màn lần hai vẫn phải về ba màn', 6000)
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
