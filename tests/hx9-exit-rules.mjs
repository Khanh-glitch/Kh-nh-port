import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {LIFT_ABOVE_PX, exitByLift, overGlass} from '../assets/immersive/src/exitRules.js'

// The exit gesture, judged as a function instead of by moving a mouse.
//
// The browser acceptance script exists and will run wherever a browser runs;
// this file is the part that can run anywhere, including here where no browser
// can be installed. It sweeps the real cases the owner reported and fails if the
// rule ever loosens back into "any movement near the top counts".

const TOP = 200 // top edge of the three displays, in client pixels
const INSIDE = TOP + 120 // a point on the glass, well below the top edge

// ── the shape of the rule ──────────────────────────────────────────────────
assert.ok(LIFT_ABOVE_PX >= 16, `ngưỡng đi lên ${LIFT_ABOVE_PX}px quá nhỏ để phân biệt với lướt ngang`)

// ── on the glass: never an exit, wherever the pointer goes ─────────────────
for (let y = TOP; y <= INSIDE + 200; y += 7) {
  assert.equal(exitByLift(y, TOP, INSIDE), false, `đang ở trên màn (y=${y}) không được rời màn`)
  assert.equal(overGlass(y, TOP), true, `y=${y} vẫn nằm trong dải trên màn`)
}

// ── the reported bug: a sideways sweep at the very top must hold ───────────
// The pointer slides across the glass at one height and never climbs; the
// anchor is that same height on every sample. This is the sweep that used to
// snap the eye back mid-gesture.
const sweepY = TOP - LIFT_ABOVE_PX - 6
for (let x = 0; x <= 1400; x += 20) {
  const anchor = sweepY // touching the glass at this height, moving sideways
  assert.equal(exitByLift(sweepY, TOP, anchor), false,
    `lướt ngang ở y=${sweepY} (x=${x}) không được rời màn`)
}

// ── the gesture the owner asked for: lifting out does exit ─────────────────
assert.equal(exitByLift(TOP - LIFT_ABOVE_PX - 1, TOP, TOP + 60), true, 'đi lên khỏi màn thì phải rời màn')
assert.equal(exitByLift(TOP - 200, TOP, TOP + 60), true, 'lên cao hẳn thì càng phải rời màn')

// The threshold is real: one pixel short of either clause is not an exit.
assert.equal(exitByLift(TOP - LIFT_ABOVE_PX + 1, TOP, TOP + 60), false, 'chưa lên đủ cao so với mép màn')
assert.equal(exitByLift(TOP - LIFT_ABOVE_PX - 1, TOP, TOP - LIFT_ABOVE_PX + 4), false,
  'ở trên màn nhưng mới nhích lên vài pixel so với chỗ vừa chạm thì chưa tính')
assert.equal(exitByLift(TOP - 5, TOP, TOP + LIFT_ABOVE_PX), false, 'đi lên đủ nhưng vẫn còn ngang tầm màn')
assert.equal(exitByLift(TOP - LIFT_ABOVE_PX - 1, TOP, TOP - LIFT_ABOVE_PX - 1), false,
  'đã ở trên màn sẵn từ trước thì không tính là vừa đi lên')

// ── rubbish input must not exit ───────────────────────────────────────────
for (const bad of [NaN, Infinity, -Infinity, undefined, null]) {
  assert.equal(exitByLift(bad, TOP, INSIDE), false, 'toạ độ không hợp lệ không được rời màn')
  assert.equal(exitByLift(TOP - 100, bad, INSIDE), false, 'mép màn không hợp lệ không được rời màn')
}

// ── the source actually uses this rule, and the shipped copy carries it ────
const exhibition = readFileSync('assets/immersive/src/exhibition.js', 'utf8')
assert.match(exhibition, /import \{ exitByLift \} from 'ship\/exitRules'/,
  'exhibition.js phải dùng luật rời màn ở mô-đun dùng chung')
assert.match(exhibition, /if \(unionRect && exitByLift\(pointer\.y, unionRect\.top, pointer\.anchorY\)\)/,
  'cử chỉ rời màn phải đo đúng ba số: vị trí hiện tại, mép trên của màn, chỗ vừa chạm')
assert.doesNotMatch(exhibition, /pointer\.y < unionRect\.top - LIFT_ABOVE_PX/,
  'điều kiện cũ không được quay lại trong exhibition.js')

const ship = readFileSync('assets/immersive/index.html', 'utf8')
const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(ship)
assert.ok(map, 'bản dựng buồng lái mất import map')
const imports = JSON.parse(map[1]).imports
const embedded = imports['ship/exitRules']
assert.ok(embedded?.startsWith('data:text/javascript;base64,'), 'bản dựng chưa nhúng ship/exitRules')
const rules = Buffer.from(embedded.split(',')[1], 'base64').toString('utf8')
assert.ok(rules.includes('export function exitByLift'), 'bản dựng nhúng một luật rời màn khác với nguồn')
assert.ok(Buffer.from(imports['ship/exhibition'].split(',')[1], 'base64').toString('utf8')
  .includes("from 'ship/exitRules'"), 'bản dựng chưa nối exhibition với luật rời màn')

console.log('HX9_EXIT_RULES_PASS lift-out is upward-only, checked as a function')
