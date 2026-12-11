import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeCatalog,FEATURED,opening,orderCatalog} from '../assets/immersive/src/recruiter-catalog.js';
const content=JSON.parse(readFileSync('assets/immersive/portfolio/cockpit_content.json','utf8'));
for(const mode of ['ux','product','editing']){
 const q=new URLSearchParams({for:mode}),list=makeCatalog(content,{},q);
 assert.deepEqual(list.slice(0,FEATURED[mode].length).map(w=>w.id),FEATURED[mode]);
 assert.equal(opening(list,q),FEATURED[mode][0]);
 assert.equal(new Set(list.map(w=>w.id)).size,list.length);
 for(const to of ['ux','product','editing'])assert.deepEqual(orderCatalog(list,to).slice(0,FEATURED[to].length).map(w=>w.id),FEATURED[to]);
 const tail=list.slice(FEATURED[mode].length);assert.equal(tail.at(-1).id,'bigbass-splash-ads','No-evidence project closes the catalogue instead of interrupting stronger work');
 const sections=tail.slice(0,-1).map(w=>w.type).filter((t,i,a)=>i===0||a[i-1]!==t);assert.equal(new Set(sections).size,sections.length,'A capability chapter is not revisited/shuffled later');
 const heroes=list.find(w=>w.id==='heroes-assemble'),trailer=list.find(w=>w.id==='heroes-assemble-cinematic');
 assert.equal(heroes.readme,'heroes');assert.equal(trailer.readme,undefined);assert.equal(trailer.type,'film-content');
 assert.notEqual(heroes.id,trailer.id);assert.equal(heroes.clip,'heroes-gameplay-v2.mp4');
 assert.equal(list.find(w=>w.id==='apex-chaos').matchReady,undefined,'no unverified direct-match claim');
}
const read=p=>readFileSync(p,'utf8');
const keys=read('assets/immersive/src/cabin-instruments.js');
assert.match(keys,/parser.associations.get/);assert.match(keys,/e.source!==parent\|\|e.origin!==location.origin/);
assert.match(keys,/Number.isFinite/);assert.doesNotMatch(keys,/CanvasTexture|fillText|setInterval/);
assert.match(read('assets/immersive/src/exhibition.js'),/if\(spatialRecruiter\)\{\s*window.dispatchEvent\(new Event\('orbita-cabin-tour-request'/);
const robot=read('source/src/scene/Robot.tsx');assert.doesNotMatch(robot,/CONSOLE_POS|btnMats|console-summon/);
const cinema=read('source/src/scene/Cinema.tsx');assert.match(cinema,/SEATS.filter\(seat=>!seated\|\|seat.id!==seatId\).map/);assert.doesNotMatch(cinema,/!seated && SEATS/);assert.match(cinema,/const h = Math.min\(3.64, 8.3 \/ aspect\)/);assert.doesNotMatch(cinema,/78.1%/);
assert.match(read('source/src/scene/Player.tsx'),/seatIdWas.current !== useSeat.getState\(\).seat/);
console.log('COCKPIT_AUDIENCES_PASS: exact 3 featured sequences, coherent capability chapters, separate cinematic dossier, authenticated numeric readiness, no pylon, cinema controls');
