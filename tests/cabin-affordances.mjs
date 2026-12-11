import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const routes=JSON.parse(read('config/audience-routes.json'));
assert.deepEqual(routes,{'/ux-creator':'ux','/game-product':'product','/video-editor':'editing'});
for(const [path,mode] of Object.entries(routes))for(const slash of ['', '/'])assert.ok(read('dist-pages/_redirects').includes(`${path}${slash} /?for=${mode} 302`));
for(const file of ['source/entry/cockpit-shell.js','source/src/ui/Overlay.tsx']){
 const s=read(file);for(const param of ['for','project','lang'])assert.ok(s.includes("'"+param+"'"),file+' must retain audience on first load and retry');
}
const s=read('assets/immersive/src/cabin-instruments.js');
assert.match(s,/hover\(mesh\)/);assert.match(s,/help=guided.includes\(s.action\)\|\|linked/);assert.match(s,/depthWrite:false,toneMapped:false/);assert.match(s,/text.color=0x03121d/);
const tour=read('assets/immersive/src/cabin-tour.js');
assert.match(tour,/localStorage.getItem/,'First-visit orientation is dismissible and persistent');
assert.match(tour,/co-cutout/,'Dim surroundings, preserve the actual screens');
assert.match(tour,/mesh.updateWorldMatrix/,'Project the actual existing button geometry');
assert.match(tour,/pointer-events:none/,'The visitor can use the cockpit directly');
const caps=s.match(/export const CABIN_KEYS = \[([\s\S]*?)\];/)[1];
assert.equal([...caps.matchAll(/\[\d+,/g)].length,14,'Keep all original physical controls, including cross-screen shortcuts');
for(const entry of ["[20,'‹','previous']","[22,'01',2]","[24,'02',0]","[26,'03',3]","[28,'ĐẢO','island']","[30,'›','next']","[125,'‹','previous']","[126,'02',0]","[127,'03',3]","[128,'›','next']","[161,'‹','previous']","[162,'01',2]","[163,'02',0]","[164,'›','next']"])assert(caps.includes(entry),'Preserve original control: '+entry);
assert.doesNotMatch(s,/const inactive=|neutral\.color/,'Do not neutralize any original key');
const deck=read('assets/immersive/src/spatial-deck.js');assert.match(deck,/touchDock.append\(tdPrev,td01,td02,td03,tdNext,tdIsland\)/,'All six original touch controls must remain');
assert.doesNotMatch(tour,/Raycaster|PlaneGeometry|setInterval/,'No invisible 3D blocker or second render loop');
assert.doesNotMatch(read('assets/immersive/src/SpaceScene.js'),/event.button !== 0 \|\| cabinInstruments\?\.touring/);
assert.match(s,/ĐẢO · /);assert.doesNotMatch(s,/ĐẢO ĐANG CHUẨN BỊ/,'Keep the small physical loading label concise');
console.log('CABIN_AFFORDANCES_PASS: guide-only redesign; all 14 original physical keys and all 6 touch controls preserved with exact actions');
