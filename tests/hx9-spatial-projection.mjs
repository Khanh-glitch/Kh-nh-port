import assert from 'node:assert/strict';
import {matrixForQuad} from '../assets/immersive/src/spatial-projection.js';
import {readFileSync} from 'node:fs';
for(const q of [
 [{x:10,y:20},{x:610,y:20},{x:610,y:300},{x:10,y:300}],
 [{x:150,y:100},{x:620,y:140},{x:540,y:425},{x:80,y:380}],
 [{x:-35,y:50},{x:370,y:70},{x:340,y:240},{x:-60,y:290}],
 [{x:80,y:70},{x:290,y:30},{x:310,y:250},{x:50,y:180}]
]){
 const m=matrixForQuad(q,960,456);assert.ok(m);
 for(const [i,[x,y]] of [[0,[0,0]],[1,[960,0]],[2,[960,456]],[3,[0,456]]]){
  const z=m[3]*x+m[7]*y+m[15];
  assert.ok(Math.hypot((m[0]*x+m[4]*y+m[12])/z-q[i].x,(m[1]*x+m[5]*y+m[13])/z-q[i].y)<1e-6);
 }
}
assert.equal(matrixForQuad(Array(4).fill({x:0,y:0}),960,456),null);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ex=read('assets/immersive/src/exhibition.js');
assert.match(ex,/if \(spatialRecruiter && TRIAD_ORDER.includes\(index\)\)/);
assert.match(ex,/if \(!s.dirty \|\| s.dom\)/);
assert.match(ex,/function hover\(\) \{\s*if\(spatialRecruiter\)return/);
const deck=read('assets/immersive/src/spatial-deck.js');
assert.doesNotMatch(deck,/getContext\(['"]2d|CanvasTexture|requestAnimationFrame/);
assert.match(deck,/matrixForQuad\(q,w,h\)/);
assert.match(deck,/video\.playsInline=true/);
assert.match(read('assets/immersive/index.html'),/exhibition\.js\?deck=1210-spatial1/);
console.log('HX9_SPATIAL_PROJECTION_PASS: exact perspective corners, native controls, canvas-free recruiter triad, no hover camera');
