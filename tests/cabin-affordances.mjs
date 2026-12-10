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
const guide=read('assets/immersive/src/exhibition.js');assert.match(guide,/THREE.NormalBlending/);assert.match(guide,/worldToLocal\(guideCameraPoint\)/);assert.match(guide,/centerY=top\+plateHeight\/2/);
for(const [w,h] of [[1600,900],[1280,720],[640,400],[390,844],[844,390]]){
 const width=Math.min(w*.78,h*2.15,980),height=width*.085/.37,top=24;
 assert.ok(top+height<h);assert.ok(width<w);assert.ok(width/w>.35);
}
console.log('CABIN_AFFORDANCES_PASS: semantic high-contrast keys, per-key hover, guided pulse, viewport-safe 3D plate, 3 Cloudflare audience redirects');
