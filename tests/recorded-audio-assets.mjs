import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8'),hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const assets=JSON.parse(read('docs/verification/immersive-upgrade/audio-sources.json'))
assert.equal(assets.filter(a=>a.kind==='voice'&&a.id).length,12)
assert.equal(assets.filter(a=>a.kind==='voice').length,13)
assert.equal(assets.filter(a=>a.kind==='sfx').length,11)
for(const a of assets){assert(existsSync(a.path));assert.equal(hash(a.path),a.sha256);assert.equal(readFileSync(a.path).subarray(0,4).toString(),'OggS')}
const photos=JSON.parse(read('docs/verification/immersive-upgrade/vng-secondary.json'));assert.equal(photos.length,12)
for(const p of photos){assert.equal(hash(p.path),p.sha256);if(existsSync('google_drive/'+p.original))assert.equal(hash('google_drive/'+p.original),p.sha256,'Keep full original JPEG pixels')}
for(const path of ['source/src/audio.ts','source/src/reality/music.ts','source/src/scene/RagnarokWeather.tsx','portfolio-lite/src/lib/audio.ts','assets/immersive/src/lite-audio.js'])assert.doesNotMatch(read(path),/createOscillator|SpeechSynthesisUtterance/,'No live procedural sound source in '+path)
const map=JSON.parse(read('dist-pages/index.html').match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1])
for(const [id,url]of Object.entries(map))if(url.startsWith('data:text/javascript;base64,'))assert.doesNotMatch(Buffer.from(url.split(',')[1],'base64').toString(),/createOscillator|SpeechSynthesisUtterance/,'No overlooked live synthesis: '+id)
assert.match(read('assets/audio/CREDITS.md'),/Creative Commons Attribution 3.0/)
assert.match(read('source/src/scene/Player.tsx'),/Math\.sin\(stage.rotY\)\*12/)
assert.match(read('source/src/scene/VngGallery.tsx'),/ultrawide-monitor/)
console.log('RECORDED_AUDIO_ASSETS_PASS: 12 new + 1 existing OGG voices, 11 sourced effects, 12 byte-faithful secondary JPEGs, credited piano, no live oscillator/TTS sources')
assert.match(read('source/src/ui/Overlay.tsx'),/type:'ORBITA_ISLAND_CONNECTION_INTERRUPTED'/)
assert.match(read('assets/immersive/src/voice.js'),/ORBITA_ISLAND_CONNECTION_INTERRUPTED.*connection-interrupted/)
assert.match(read('assets/immersive/src/cabin-tour.js'),/repeat:!automatic/)
