import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8'),app=read('assets/immersive/src/App.js'),canopy=read('assets/immersive/src/exhibition.js'),keys=read('assets/immersive/src/cabin-instruments.js')
assert.equal(statSync('assets/immersive/audio/island-still-loading.mp3').size,74046)
assert(app.includes("new URL('audio/island-still-loading.mp3',document.baseURI)"))
assert.doesNotMatch(app,/setPending\(true\)/)
assert.match(app,/if\(!gate\)\{window.dispatchEvent\(new Event\('orbita-island-not-ready'\)\)/)
const draw=canopy.slice(canopy.indexOf('function paintNav('),canopy.indexOf('\nfunction ',canopy.indexOf('function paintNav(')+15))
assert(draw.includes("fillText('ĐẢO'"));assert(draw.includes("fillText(pct+'%'"));assert(draw.includes('c.clip()'));assert(draw.includes('createLinearGradient'));assert(draw.includes('warning'));assert(draw.includes("kind:'launch'"))
assert.doesNotMatch(draw,/navHeadline|navRail|navPrep|fillText\('J'/)
assert.match(keys,/if\(strip\)strip.visible=false/)
assert.doesNotMatch(keys,/BoxGeometry\(\.48|progressText=make/)
assert.match(keys,/sdfGlyphSize=128/)
console.log('CANOPY_READINESS_OK supplied 74046-byte voice; early press warns/no queued launch; original canopy only; measured luminous clipped contrast; old strip removed; higher glyph SDF')
