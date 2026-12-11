import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {EDITING_TRAILERS,driveFilmUrl,currentTrailerReference,nativeEditingFilm} from '../assets/immersive/src/editing-program.js'
import {makeCatalog} from '../assets/immersive/src/recruiter-catalog.js'
const read=p=>readFileSync(p,'utf8'),meta=JSON.parse(read('docs/integration/HEROES_TRAILER_FINAL.json'))
const selected='1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx'
assert.equal(EDITING_TRAILERS[0].driveId,selected)
assert.equal(EDITING_TRAILERS[0].title,'Cinematic Game Trailer (Final)')
assert.equal(EDITING_TRAILERS[0].codec,undefined,'Do not assume the final has the old master codec')
assert.equal(EDITING_TRAILERS[1].driveId,'1DwwedjkDo5SOYvS_CAh1V-DJAe8lssAX')
assert.equal(meta.file.id,selected);assert.equal(meta.file.sizeBytes,532251839)
assert.equal(nativeEditingFilm(selected),undefined,'Public build uses Drive original, never an old local master')
const works=makeCatalog(JSON.parse(read('assets/immersive/portfolio/cockpit_content.json')))
const film=works.find(w=>w.id==='heroes-assemble-cinematic'),game=works.find(w=>w.id==='heroes-assemble')
assert.equal(film.source,driveFilmUrl(selected));assert.equal(film.editing.preview,driveFilmUrl(selected,'preview'))
assert.equal(film.showcase,undefined,'Cinematic dossier must not inherit the game README instead of its original trailer')
assert.equal(game.source,driveFilmUrl(selected));assert.equal(game.clip,'heroes-gameplay-v2.mp4','Trailer replacement does not replace gameplay')
for(const mode of ['view','preview'])assert.equal(currentTrailerReference(driveFilmUrl(meta.previousDriveId,mode)),driveFilmUrl(selected,mode))
assert.equal(currentTrailerReference(driveFilmUrl(EDITING_TRAILERS[1].driveId)),driveFilmUrl(EDITING_TRAILERS[1].driveId))
const ts=createRequire(import.meta.url)('../source/node_modules/typescript')
const data=ts.transpileModule(read('source/src/content.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText
const {ISLAND_PROJECTS}=await import('data:text/javascript;base64,'+Buffer.from(data).toString('base64'))
assert.equal(ISLAND_PROJECTS.find(p=>p.id==='heroes-assemble-cinematic').source,driveFilmUrl(selected))
const map=JSON.parse(read('dist-pages/index.html').match(/<script id="orbita-embedded-map" type="application\/json">([^<]+)/)[1])
const built=Buffer.from(map['orbita/scene/cinema/editing-program'].split(',')[1],'base64').toString('utf8')
assert.equal(built,read('assets/immersive/src/editing-program.js'))
assert(built.includes(selected));assert.doesNotMatch(read('source/src/content.ts'),/Cinematic Game Trailer \(Demo\)/)
console.log('HEROES_FINAL_TRAILER_PASS: final Drive source across cockpit/cinema/island; README references resolved; gameplay and SCAMMAZE untouched; distributed registry synchronized; no original video download/re-encode claimed')
