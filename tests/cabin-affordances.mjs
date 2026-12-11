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
assert.match(s,/hover\(mesh\)/);assert.match(s,/guided.includes\(s.action\)/);assert.match(s,/depthWrite:false,toneMapped:false/);assert.match(s,/text.color=0x03121d/);
const tour=read('assets/immersive/src/cabin-tour.js');
assert.match(tour,/Bỏ qua/);assert.equal((tour.split('const root=')[0].match(/actions:\[/g)||[]).length,3);
assert.match(tour,/sessionStorage.setItem\('menniverse-context-tour-v5'/);
assert.match(tour,/new THREE.LineSegments/);assert.match(tour,/material.depthTest=true/);
assert.match(tour,/ray.intersectObjects\(\[...buttons,face\],false\)/);
assert.doesNotMatch(tour,/depthTest:false|const shades=|root.hidden|inert=true/);
assert.doesNotMatch(read('assets/immersive/src/SpaceScene.js'),/event.button !== 0 \|\| cabinInstruments\?\.touring/);
assert.match(tour,/event.stopImmediatePropagation/);
assert.match(read('assets/immersive/src/prepareModel.js'),/p.userData.hx9Dynamic/);
assert.doesNotMatch(tour,/setTimeout/,'Visitors control the pace, not an automatic timer');
assert.match(s,/ĐẢO · /);assert.doesNotMatch(s,/ĐẢO ĐANG CHUẨN BỊ/,'Keep the small physical loading label concise');
console.log('CABIN_AFFORDANCES_PASS: 3-group world instrument without screen blocking, skip/replay, compact readiness and 3 audience routes');
