import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {test} from 'node:test'
const html=readFileSync('index.html','utf8')
const spaceship=readFileSync('assets/immersive/index.html','utf8')
const tag='<script id="orbita-embedded-map" type="application/json">'
const start=html.indexOf(tag),end=html.indexOf('</script>',start+tag.length)
assert(start>=0&&end>start,'Actual Cloudflare HTML module map missing')
const original=JSON.parse(html.slice(start+tag.length,end))
const frozen=JSON.parse(readFileSync('tests/integration-original-modules.json','utf8'))
function get(map,key){
  const entry=map[key]
  assert.match(entry,/^data:text\/javascript;base64,/,
    'Deployed source module missing: '+key)
  return Buffer.from(entry.slice(entry.indexOf(',')+1),'base64').toString('utf8')
}
test('first ship paints before island is even mounted',()=>{
  const app=get(original,'orbita/App')
  const overlay=get(original,'orbita/ui/Overlay')
  const shipApp=readFileSync('source/immersive/src/App.tsx','utf8')
  const shipCockpit=readFileSync('source/immersive/src/cockpit/Cockpit.ts','utf8')
  assert.match(app,/spacePresented/)
  assert.match(app,/onSpacePresented/)
  assert.match(app,/spacePresented &&/)
  assert.ok(app.indexOf('<Overlay')<app.indexOf('<Experience')||
    app.indexOf('jsx(Overlay')<app.indexOf('jsx(Experience'),
    'Overlay must be the initial renderer before island Canvas')
  assert.match(overlay,/ORBITA_SPACE_FRAME_READY/)
  assert.match(spaceship,/ORBITA_SPACE_FRAME_READY/)
  assert.match(shipCockpit,/renderer\.render\(scene, camera\)/)
  assert.match(shipApp,/data-space-painted/)
  assert.match(html,/id="orbita-first-paint-document"/)
  for(const part of ['dashboard','controls','structure','shell','seat','glass']){
    assert.ok(existsSync(`assets/immersive/model/${part}.glb`),`Missing HX-9 GLB part ${part}.glb`)
  }
})
test('the only 100% progress gate is real island-ready AND ship first paint',()=>{
  const overlay=get(original,'orbita/ui/Overlay')
  const island=get(original,'orbita/scene/Experience')
  for(const word of ['loadingIsMeasured','shipRendered','islandReady',
    'ORBITA_SPACE_READY','entry.current.ready']){
    assert.ok(overlay.includes(word),'Missing real gate '+word)
  }
  assert.doesNotMatch(overlay,/assetsReadyAt|since\s*>=\s*1100/,
    'Synthetic time-based percentage accidentally survives')
  assert.doesNotMatch(spaceship,/NẠP NĂNG LƯỢNG/,
    'Fake percent remains in actual cockpit')
  assert.match(island,/IslandFirstPaintGate/)
  assert.match(island,/gl\.info\.render\.frame/)
  assert.match(island,/setReady/)
  const originalOverlay=readFileSync('source/src/ui/Overlay.tsx','utf8')
  assert.match(originalOverlay,/THỬ TẢI LẠI PHI THUYỀN/)
  assert.match(originalOverlay,/TẢI LẠI TRẢI NGHIỆM/)
  assert.match(originalOverlay,/TẢI ĐẢO DỰ PHÒNG/)
  assert.match(originalOverlay,/setFallbackRequested/)
  assert.match(originalOverlay,/requestAnimationFrame\(onSpaceUnavailable\)/)
  assert.match(overlay,/onSpaceUnavailable/)
})
test('legacy root ORBITA word loader is never visible before React or ship loads',()=>{
  assert.match(html,/id="orbita-no-legacy-loader"/)
  assert.match(html,/#orbita-loading:not\(\.is-error\)\{display:none!important\}/)
  assert.match(html,/id="orbita-loading"/,
    'Retain a real CDN failure/retry surface rather than hiding broken imports')
  assert.match(html,/window\.__orbitaImported = function/)
  assert.ok(html.includes(`document.querySelector('[data-orbita-space-entry="true"]')`),
    'Boot watchdog must acknowledge the actual React ship entry, not a deferred island canvas')
  assert.match(html,/window\.__orbitaFailed = fail/,
    'Keep genuine module loading failure and backup CDN entry path')
})
test('all unrelated original shaders, artworks, gameplay modules stay identical',()=>{
  for(const [key,hash] of Object.entries(frozen)){
    assert.equal(createHash('sha256').update(original[key]??'').digest('hex'),hash,
      'Graphics module unexpectedly changed '+key)
  }
  assert.ok(html.length>500000,'Full integrated 3D environment missing')
})
console.log('SPACE_FIRST_REAL_RENDER_AND_STANDALONE_NO_FAKE_LOADING_PASS')
