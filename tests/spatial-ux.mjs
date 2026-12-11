import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const experience = readFileSync('source/src/scene/Experience.tsx', 'utf8')
const player = readFileSync('source/src/scene/Player.tsx', 'utf8')
const overlay = readFileSync('source/src/ui/Overlay.tsx', 'utf8')
const products = readFileSync('source/src/scene/Products.tsx', 'utf8')
const panel = readFileSync('source/src/scene/EditorialDossier.tsx','utf8')
assert.match(panel, /<PanelText font=\{SPATIAL_FONT\}/)
assert.doesNotMatch(panel, /<SpatialGlass/, 'Native dossier type has priority over duplicate glass')
assert.match(panel, /panel.items.slice\(page\*3,page\*3\+3\).map/)
assert.match(panel, /openExternal\(item\.url!\)/)
assert.match(overlay, /href=\{item\.url\}/)
assert.match(overlay, /Bản đọc/)
assert.match(panel, /closePanel\(true\)/)
assert.doesNotMatch(panel, /drawPanel\(/)
assert.doesNotMatch(experience,/SpatialHint|SpatialWelcome|variant="welcome"/,'No floating island entry/hover instructions');
assert.match(player, /found\.hit\.point\.toArray\(\)/)
assert.match(player, /s\.liveApp == null/)
assert.match(player, /closest\('input,textarea,select,button,a\[href\]'\)/, 'scene keyboard controls do not steal focused accessible controls')
assert.match(products,/setLiveApp\(i\)/);assert.doesNotMatch(products,/document.exitPointerLock\(\)/,'App selection preserves world lock')
assert.match(overlay, /aria-live="polite"/)
assert.match(overlay, /Đóng hồ sơ/)
console.log('SPATIAL_UX_OK: anchored dossiers, no floating island instructions, preserved recovery')

for (const path of ['Label.tsx', 'Products.tsx', 'Robot.tsx', 'Rubik.tsx', 'FohStation.tsx']) {
  const scene = readFileSync(`source/src/scene/${path}`, 'utf8')
  assert.doesNotMatch(scene, /fillText\(/, `${path}: user-facing text must not be painted onto a canvas`)
  assert.match(scene, /SPATIAL_FONT/, `${path}: use the local Vietnamese spatial font`)
}
const station = readFileSync('source/src/scene/Station.tsx', 'utf8')
assert.doesNotMatch(station, /fillText\(/, 'tower directions and kiosks use spatial text')
const cinema = readFileSync('source/src/scene/Cinema.tsx', 'utf8')
assert.match(cinema, /drawPickList\(ctx,/, 'programme is projected onto the actual cinema screen'); assert.match(cinema,/aimOnPicture\(/,'screen picking still shares the physical picture coordinates')
assert.ok(readFileSync('assets/immersive/fonts/BeVietnamPro-Regular.ttf').equals(readFileSync('source/public/assets/immersive/fonts/BeVietnamPro-Regular.ttf')), 'preview and public builds use the same font')
