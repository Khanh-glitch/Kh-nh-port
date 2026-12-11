import assert from 'node:assert/strict';
import {matrixForQuad,pointOnGlass,signedAngleDelta,detent,wheelPixels} from '../assets/immersive/src/spatial-projection.js';
import {readmeSections,workflowItems,orbitPoint,orbitSlots} from '../assets/immersive/src/editorial-instruments.js';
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
assert.match(read('assets/immersive/index.html'),/exhibition\.js\?deck=1210-[a-z0-9]+/);
console.log('HX9_SPATIAL_PROJECTION_PASS: exact perspective corners, native controls, canvas-free recruiter triad, no hover camera');

for(const key of ['heroes','ripple','apex','ragnarok'])for(const suffix of ['','-vi']){
 const doc=JSON.parse(read('assets/immersive/portfolio/deck/full-readme-'+key+suffix+'.json'));
 const chapters=readmeSections(doc);
 assert.ok(chapters.length>1,key+suffix+' missing chapters');
 assert.ok(chapters.some(c=>c.media.length),key+suffix+' missing authentic illustrations');
 assert.ok(chapters.every(c=>c.nodes.length));
}
for(const a of [0,8,45,82,90]){
 const p=orbitPoint(222,a);assert.ok(p.x>=72&&p.x<=294.000001&&p.y>=72&&p.y<=294.000001);
}
assert.equal(workflowItems({id:'ripple'},'en').length,3);
assert.equal(workflowItems({id:'unknown',points:['one']},'vi')[0].body,'one');
assert.match(ex,/recruiter && !spatialRecruiter \? createDeckUI/);
const root=read('index.html');
assert.match(root,/\.quick-entry\{position:fixed;left:16px;top:16px;z-index:110;display:none/);
const rootMap=JSON.parse(root.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const compiled=k=>Buffer.from(rootMap['orbita/'+k].split(',')[1],'base64').toString('utf8');
assert.match(compiled('ui/Overlay'),/active && \(indexOpen \|\| touch\)/);
assert.match(compiled('scene/Player'),/KeyU' && !e\.repeat/);
assert.match(compiled('scene/Products'),/liveApp === i && !!a.live/);
assert.doesNotMatch(compiled('ui/LiveApp'),/position:\s*['"]fixed/);
console.log('HX9_EDITORIAL_INSTRUMENTS_PASS: orbit bounds, real README sections in both locales, workflow, no normal 2D overlay, on-demand island chrome');

assert.deepEqual(orbitSlots(1,0),[45]);
assert.deepEqual(orbitSlots(2,0),[25,65]);assert.deepEqual(orbitSlots(2,1),[25,65]);
for(let n=3;n<=20;n++)for(let i=0;i<n;i++){const slots=orbitSlots(n,i);assert.equal(slots[i],45);assert.deepEqual(slots.filter(x=>x!==null).sort((a,b)=>a-b),[10,45,80]);}
const instruments=read('assets/immersive/src/editorial-instruments.js');
assert.match(instruments,/mountReadme\(article,doc\)/);assert.doesNotMatch(instruments,/function index\(\)|function open\(i\)/);
assert.match(deck,/addEventListener\('keydown',key,true\)/);assert.match(deck,/removeEventListener\('keydown',key,true\)/);
console.log('HX9_ORBIT_IV_PASS: symmetric short arcs, complete README, contextual keyboard lifecycle');

for(const q of [[{x:0,y:0},{x:600,y:25},{x:510,y:470},{x:40,y:400}],[{x:300,y:130},{x:510,y:240},{x:540,y:550},{x:180,y:480}],[{x:-150,y:50},{x:780,y:20},{x:690,y:390},{x:10,y:450}]]){
 const m=matrixForQuad(q,672,497);
 for(let x=0;x<=672;x+=24)for(let y=0;y<=497;y+=17){const z=m[3]*x+m[7]*y+m[15],p=pointOnGlass(m,(m[0]*x+m[4]*y+m[12])/z,(m[1]*x+m[5]*y+m[13])/z);assert.ok(Math.hypot(p.x-x,p.y-y)<1e-6);}
}
assert.equal(signedAngleDelta(2,358),4);assert.equal(signedAngleDelta(358,2),-4);
assert.deepEqual(detent(83,27),{step:3,rest:2});assert.deepEqual(detent(-83,27),{step:-3,rest:-2});
assert.equal(wheelPixels({deltaMode:1,deltaX:0,deltaY:3}),48);
assert.match(deck,/pointOnGlass\(m,e.clientX,e.clientY\)/);
console.log('HX9_ORBIT_V_PASS: inverse perspective, detents, wheel normalization');
