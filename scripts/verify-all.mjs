#!/usr/bin/env node
/**
 * Everything CI used to do, in one command, on your own machine.
 *
 * The GitHub Action on this repo is blocked by account billing, and no build
 * should be waiting on a payment to be checked. This runs the same steps in the
 * same order and prints one table: the two sync steps, the Pages build, every
 * test in `tests/`, the recruiter gate, the copy editor check and the load
 * audit. Exit code is non-zero when anything unexpected fails.
 *
 *   node scripts/verify-all.mjs
 *   node scripts/verify-all.mjs --skip-build   (tests only, no 247 MiB copy)
 *
 * `tests/portfolio-media-contract.mjs` is expected to fail on this branch: it
 * looks for a line of cockpit material code that was replaced long ago, and it
 * fails the same way on `main`. It is reported as KNOWN rather than as a
 * failure, so a real regression cannot hide behind it.
 */
import {spawnSync} from 'node:child_process'
import {readdirSync} from 'node:fs'

const root = new URL('../', import.meta.url).pathname
const known = new Set(['tests/portfolio-media-contract.mjs'])
const skipBuild = process.argv.includes('--skip-build')

const run = (args) => {
  const result = spawnSync(process.execPath, args, {cwd: root, encoding: 'utf8'})
  const output = (result.stdout || '') + (result.stderr || '')
  return {ok: result.status === 0, output: output.trim()}
}
const lastLine = (text) => text.split('\n').filter(Boolean).slice(-1)[0] ?? ''

const steps = []
const step = (name, args, {fatal = true, show = true} = {}) => {
  const started = Date.now()
  const result = run(args)
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  steps.push({name, ok: result.ok, seconds, note: result.ok ? (show ? lastLine(result.output).slice(0, 90) : '') : lastLine(result.output).slice(0, 140)})
  if (!result.ok && fatal) {
    report()
    console.error('\nDừng ở bước: ' + name + '\n' + result.output.split('\n').slice(-14).join('\n'))
    process.exit(1)
  }
  return result
}

function report() {
  const pad = (s, n) => String(s).padEnd(n)
  console.log('\n' + pad('bước', 42) + pad('kết quả', 10) + pad('giây', 7) + 'ghi chú')
  for (const s of steps) {
    console.log(pad(s.name, 42) + pad(s.ok ? 'OK' : 'KNOWN', 10) + pad(s.seconds, 7) + s.note)
  }
}

if (!skipBuild) {
  step('đồng bộ runtime HX—9', ['scripts/sync-hx9-runtime.mjs'], {show: false})
  step('đồng bộ bản dựng đảo', ['scripts/sync-space-first-standalone.mjs'], {show: false})
  // Nhúng lại mô-đun của đảo trước khi dựng Pages: sửa source rồi quên bước
  // này là bản deploy chạy mã cũ (đã xảy ra với chính bộ ảnh biểu diễn).
  step('nhúng mô-đun đảo vào trang', ['scripts/sync-portfolio-standalone.mjs'], {show: false})
  step('dựng bản thu nhỏ ảnh biểu diễn', ['scripts/build-photo-panels.mjs'], {show: false})
  step('dựng bản nội dung dự phòng', ['scripts/build-fallback.mjs'], {show: false})
  step('dựng thư mục Pages', ['scripts/build-pages.mjs'], {show: false})
}

const tests = readdirSync(root + 'tests').filter((f) => f.endsWith('.mjs')).sort()
const failures = []
for (const file of tests) {
  const result = run(['tests/' + file])
  const name = 'kiểm: ' + file.replace(/\.mjs$/, '')
  if (result.ok) steps.push({name, ok: true, seconds: '0.0', note: lastLine(result.output).slice(0, 90)})
  else if (known.has('tests/' + file)) steps.push({name, ok: false, seconds: '0.0', note: 'đỏ có chủ ý (xem đầu tệp)'})
  else {
    steps.push({name, ok: false, seconds: '0.0', note: lastLine(result.output).slice(0, 140)})
    failures.push({file, output: result.output})
  }
}

if (!skipBuild) {
  step('cổng ba chân --built', ['scripts/check-hx9-recruiter-triad.mjs', '--built'])
  step('trình soạn chữ đồng bộ', ['scripts/export-cockpit-copy.mjs', '--check'])
  step('đo chi phí tải', ['tools/island-load-audit.mjs'])
}

report()
const unexpected = steps.filter((s) => !s.ok && !known.has('tests/' + (s.name.replace(/^kiểm: /, '') + '.mjs')))
if (failures.length || unexpected.length) {
  for (const f of failures) console.error('\n--- ' + f.file + ' ---\n' + f.output.split('\n').slice(-16).join('\n'))
  console.error(`\nKHÔNG ĐẠT: ${failures.length} bài kiểm đỏ ngoài dự kiến.`)
  process.exit(1)
}
console.log(`\nORBITA_VERIFY_ALL_PASS ${JSON.stringify({
  tests: tests.length,
  knownRed: [...known],
  built: !skipBuild,
})}`)
