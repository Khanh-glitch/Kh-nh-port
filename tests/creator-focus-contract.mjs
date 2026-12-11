import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8')
const person=JSON.parse(read('assets/immersive/portfolio/cockpit_content.json')).person
assert.equal(person.gpa.value,'3.79')
const profile=read('assets/immersive/src/editorial-instruments.js'),deck=read('assets/immersive/src/spatial-deck.js'),view=read('assets/immersive/src/readingView.js'),scene=read('assets/immersive/src/SpaceScene.js'),hud=read('source/src/ui/Overlay.tsx')
assert.match(profile,/mountRadialProfile/);assert.match(profile,/ed-radial/);assert.doesNotMatch(profile,/mountCreatorProfile/)
assert.match(profile,/person\?\.education/);assert.match(profile,/mencan308@gmail\.com/);
assert.match(deck,/focus\(viewMode===index\?'all':index\)/)
assert.doesNotMatch(deck,/sd-cockpit-back/);assert.match(read('assets/immersive/src/cabin-instruments.js'),/key.name='cabin-return-'/)
assert.match(view,/setMode\('dock'\)/)
assert.match(view,/mode==='dock'\?'all':mode==='all'\?'dock':'all'/)
assert.match(scene,/readingView.update\(f,assemblyDt,introCompleted/)
assert.match(hud,/function AimReticle/)
assert.match(hud,/const now=performance.now\(\)/)
const reticleGate=hud.slice(hud.indexOf('{(active || Boolean(panel))'),hud.indexOf('{/* Clear, quiet indicator'))
assert.doesNotMatch(reticleGate,/liveApp/)
assert.match(reticleGate,/AimReticle/)
assert.doesNotMatch(hud.slice(hud.indexOf('const active ='),hud.indexOf('const active =')+130),/liveApp/)
const products=read('source/src/scene/Products.tsx')
assert.match(products,/portal=\{previewPortal\}/)
assert.match(products,/isolation:isolate;z-index:0;display:none/)
assert.match(products,/style.display=phase==='playing'\?'block':'none'/)
assert.match(products,/useLayoutEffect\(\(\)=>/)
assert.match(products,/gl.domElement.parentNode\?\.appendChild\(host\)/)
assert.match(products,/return\(\)=>host.remove\(\)/)
assert.doesNotMatch(products,/deck-heroes-duel\.mp4|ripple-menden|document.exitPointerLock/)
console.log('CREATOR_FOCUS_CONTRACT_PASS original authored rotor, real bezel return, explicit camera hierarchy, elapsed-time motion, selected-app idle reticle, one on-demand app portal')

const authoredRotor=profile.slice(profile.indexOf('export function mountRadialProfile('),profile.indexOf('export function mountEditorialReadme('));
assert.equal(createHash('sha256').update(authoredRotor).digest('hex'),'b995843d47eece8f6abc9abf8026e295ac9acf84f1fecd46ca794afc10aeecab','Original Screen 01 component is immutable; do not replace its layout again');
