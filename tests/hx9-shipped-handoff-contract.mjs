// Check the code actually shipped in both standalone import maps, not the
// older source/immersive App.tsx. This is a protocol regression test, not a
// runtime, image-parity or performance test.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')
const shipHtml = read('assets/immersive/index.html')
const shipMatch = shipHtml.match(/<script type="importmap">([\s\S]*?)<\/script>/)
assert.ok(shipMatch, 'ship import map exists')
const shipMap = JSON.parse(shipMatch[1]).imports
function decode(uri) {
  assert.ok(uri?.startsWith('data:text/javascript;base64,'), 'embedded module exists')
  return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64').toString('utf8')
}
const ship = decode(shipMap['ship/App'])
assert.equal(ship, read('assets/immersive/src/App.js'), 'deployed ship App matches source')
assert.equal(decode(shipMap['ship/components/SpaceScene']), read('assets/immersive/src/SpaceScene.js'), 'deployed HX-9 scene matches source')
const engage = ship.match(/const engage=useCallback\(\(\)=>\{([\s\S]*?)\},\[cockpitReady,jump\]\)/)?.[1]
assert.ok(engage, 'ship engage handler exists')
assert.match(engage, /!cockpitReady\|\|jump!=='idle'/)
assert.doesNotMatch(engage, /!gate|gate\.ready/, 'starting flight must not wait for the island')
assert.match(engage, /ORBITA_SPACE_ENGAGE/)
assert.match(ship, /jump === 'charging' && gate && spooled/, 'flash waits for real gate and acceleration')
assert.match(ship, /jump !== 'flash' \|\| !gate/, 'completion requires gate')

const rootHtml = read('index.html')
const rootMatch = rootHtml.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)
assert.ok(rootMatch, 'root embedded module map exists')
const rootMap = JSON.parse(rootMatch[1])
const overlay = decode(rootMap['orbita/ui/Overlay'])
assert.match(overlay, /data\?\.type === 'ORBITA_SPACE_ENGAGE'[\s\S]*?onSpacePresented\(\)/, 'engage requests island')
assert.match(overlay, /data\?\.type === 'ORBITA_SPACE_WARP_COMPLETE'[\s\S]*?entry\.current\.ready[\s\S]*?startGame\(\)/, 'handoff requires island gate')
assert.match(overlay, /hexWarmupRequiredForEntry: false/)
assert.match(overlay, /gpuPreparationIsNonBlocking: null/, 'unmeasured GPU preparation must not be reported as non-blocking')
const experience = decode(rootMap['orbita/scene/Experience'])
assert.match(experience, /__orbitaIslandFirstPaint/)
assert.match(experience, /gl\.info\.render\.frame/)
console.log('HX9_SHIPPED_HANDOFF_CONTRACT_PASS (static only; no runtime or smoothness claim)')
