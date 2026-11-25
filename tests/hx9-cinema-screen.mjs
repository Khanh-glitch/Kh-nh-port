import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * The cinema must show something.
 *
 * The owner's words: "rạp phim không hiện gì". The projector was painted only
 * when no film was chosen and the visitor happened to be facing the room; a
 * chosen nine-megabyte teaser that had not decoded yet, an embedded film, or a
 * visitor who walked in from the side all left a black rectangle.
 *
 * `screenPlan` decides who owns the screen. This walks every state, and then
 * checks the room is actually wired to it.
 */
const require = createRequire(import.meta.url)
const esbuild = require('../source/node_modules/esbuild')
const dir = mkdtempSync(join(tmpdir(), 'hx9-screen-'))
try {
  const out = join(dir, 'screenPlan.mjs')
  await esbuild.build({
    entryPoints: ['source/src/scene/cinema/screenPlan.ts'],
    outfile: out, bundle: true, format: 'esm',
  })
  const { screenPlan, paintsScreen, SCREEN_INTERVAL } = await import('file://' + out)

  const base = {
    realityPhase: 'idle',
    filmIndex: null,
    filmSrc: false,
    filmReady: false,
    seated: false,
    chooser: false,
    facing: true,
    near: true,
    sincePaint: Infinity,
  }
  const plan = (over) => screenPlan({ ...base, ...over })

  // ── the projector is never blank ───────────────────────────────────────────
  // Every combination of facts must name a mode that either paints the canvas
  // or is owned by a video/iframe that has real pixels.
  const flags = [false, true]
  let states = 0
  for (const seated of flags) for (const chooser of flags) for (const facing of flags)
    for (const filmSlot of ['none', 'src', 'embed']) for (const ready of flags) {
      const decided = plan({
        seated, chooser, facing, filmReady: ready,
        filmIndex: filmSlot === 'none' ? null : 0,
        filmSrc: filmSlot === 'src',
      })
      states++
      const ok = decided.mode === 'film' || decided.mode === 'embed' || paintsScreen(decided.mode)
      assert.ok(ok, `trạng thái không có màn hình nào: ${JSON.stringify({ seated, chooser, facing, filmSlot, ready })}`)
      if (decided.mode === 'film') assert.ok(filmSlot === 'src' && ready,
        'màn hình chỉ được thuộc về phim khi phim đó đã có khung hình đầu')
      if (decided.mode === 'embed') assert.equal(filmSlot, 'embed', 'iframe chỉ nhận màn hình khi phim là bản nhúng')
    }
  assert.equal(states, 48, 'phải đi hết 48 tổ hợp')

  // ── the specific bug: a film that has not decoded yet ──────────────────────
  const waiting = plan({ filmIndex: 0, filmSrc: true, filmReady: false })
  assert.equal(waiting.mode, 'reel', 'phim chưa có khung hình thì cuộn phim nền vẫn phải chạy')
  const playing = plan({ filmIndex: 0, filmSrc: true, filmReady: true })
  assert.equal(playing.mode, 'film', 'phim có khung hình rồi thì nhường màn hình cho nó')
  assert.equal(playing.redraw, false, 'khi phim đang chiếu thì không vẽ đè canvas')

  // ── standing anywhere in the room still gets a list ───────────────────────
  const lobby = plan({ facing: false, near: true })
  assert.equal(lobby.mode, 'lobby', 'không quay vào phòng vẫn phải thấy danh sách, không phải màn đen')
  assert.equal(lobby.redraw, true, 'lần vẽ đầu tiên phải xảy ra ngay (sincePaint = ∞)')
  assert.equal(plan({ facing: false, near: true, sincePaint: 0 }).redraw, false, 'không vẽ lại liên tục khi vừa vẽ xong')
  assert.equal(plan({ facing: false, near: true, sincePaint: SCREEN_INTERVAL.lobby }).redraw, true, 'đến nhịp thì phải vẽ lại')
  // Far away, the picture cannot be read from anywhere the visitor can stand:
  // keep the last frame instead of painting a list six times a second.
  const far = plan({ facing: false, near: false })
  assert.equal(far.mode, 'frozen', 'ở xa thì không vẽ gì')
  assert.equal(far.redraw, false)
  assert.equal(plan({ facing: false, near: false, filmIndex: 0, filmSrc: true, filmReady: true }).mode, 'film',
    'phim đang chiếu thì vẫn là phim, kể cả khi đứng xa')
  assert.ok(SCREEN_INTERVAL.lobby > SCREEN_INTERVAL.reel, 'danh sách tĩnh phải rẻ hơn cuộn phim nền')

  // ── the chooser follows the crosshair ─────────────────────────────────────
  const chooser = plan({ seated: true, chooser: true, filmIndex: null })
  assert.equal(chooser.mode, 'chooser', 'đang ngồi chọn phim thì màn hình là bảng chọn')
  assert.equal(chooser.redraw, true)
  assert.equal(plan({ seated: true, chooser: true, sincePaint: 1 / 60 }).redraw, false,
    'giữa hai khung hình 60 Hz không được vẽ lại bảng chọn')
  assert.equal(plan({ seated: true, chooser: true, sincePaint: -1 }).redraw, true,
    'số đo hỏng vẫn phải vẽ, không được để màn hình trống')

  // ── HEX owns the world ────────────────────────────────────────────────────
  const frozen = plan({ realityPhase: 'sweep', filmIndex: 0, filmSrc: true, filmReady: true })
  assert.equal(frozen.mode, 'frozen')
  assert.equal(frozen.redraw, false, 'khi HEX chạy thì rạp không được vẽ gì')
  assert.equal(paintsScreen('film'), false)
  assert.equal(paintsScreen('embed'), false)
  assert.equal(paintsScreen('frozen'), false)

  // ── the room is wired to the rule ─────────────────────────────────────────
  const cinema = readFileSync('source/src/scene/Cinema.tsx', 'utf8')
  assert.match(cinema, /import \{ screenPlan \} from '\.\/cinema\/screenPlan'/,
    'Cinema.tsx phải hỏi screenPlan ai sở hữu màn hình')
  assert.match(cinema, /const plan = screenPlan\(\{/, 'phải có đúng một chỗ quyết định mỗi khung hình')
  assert.doesNotMatch(cinema, /else if \(projectFilm === null && isFacing\(/,
    'điều kiện cũ (chỉ vẽ khi đang quay vào phòng) không được quay lại')
  // The lobby must be reachable and must be the shape actually drawn: a branch
  // that can never run, or a list with the wrong words, both count as nothing.
  assert.match(cinema, /facing: isFacing\(state\.camera, ex\.x, ex\.z\)/,
    'trạng thái "đang quay vào phòng" phải được đo thật, không được thay bằng true')
  assert.match(cinema, /near: Math\.hypot\(state\.camera\.position\.x - ex\.x, state\.camera\.position\.z - ex\.z\) < CINEMA_READABLE_RANGE/,
    'phải đo khoảng cách thật, nếu không thì màn hình bị vẽ cả khi đứng tận đầu đảo')
  // The list is now built from spatial meshes and selectable text instead of
  // painted onto the film canvas. It must retain the same six films and guide.
  assert.match(cinema, /projectFilm === null && inside && <group/,
    'khi chưa có phim, bảng chọn 3D phải ở trong phòng')
  assert.match(cinema, /SÁU PHIM ĐANG CHIẾU/)
  assert.match(cinema, /CHẠM VÀO MỘT GHẾ ĐỂ NGỒI/)
  assert.match(cinema, /PROJECT_FILMS\.map\(\(filmEntry, i\)/)
  assert.match(cinema, /tileRect\(i, PROJECT_FILMS.length\)/,
    'thẻ 3D và raycast chọn phim phải dùng cùng tọa độ')
  assert.match(cinema, /aimRow.current !== row/)
  assert.match(cinema, /export const useFilmFrame = create<\{ ready: boolean \}>/,
    'phải có nơi ghi lại "phim đã có khung hình đầu chưa"')
  assert.match(cinema, /video\.addEventListener\('loadeddata', frame\)/,
    'khung hình đầu của phim phải được báo về')
  assert.match(cinema, /media\.video\.muted = true[\s\S]{0,200}toast\('Phim đang chạy không tiếng/,
    'nếu trình duyệt chặn tiếng thì phim vẫn phải chạy (im lặng) chứ không để màn hình đen')
  assert.match(cinema, /if \(audio\.ctx\.state === 'suspended'\) void audio\.ctx\.resume\(\)\s*\n\s*unmute\(\)/,
    'cử chỉ đầu tiên phải bật lại tiếng cho phim đang chạy im lặng')

  // ── the picker can carry the lobby's own words ────────────────────────────
  const picker = readFileSync('source/src/scene/cinema/pickList.ts', 'utf8')
  assert.match(picker, /headline\?: string/, 'drawPickList phải nhận được tiêu đề khác')
  assert.match(picker, /footer\?: string/, 'drawPickList phải nhận được dòng chân khác')
  assert.match(picker, /ctx\.fillText\(headline, 76, 102\)/, 'tiêu đề phải thật sự được vẽ')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('HX9_CINEMA_SCREEN_PASS the projector is never blank, in 48 states checked without a GPU')
