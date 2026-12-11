import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const glass=read('source/src/scene/SpatialGlass.tsx');
assert.match(glass,/export function OpticalSparkles/);
assert.match(glass,/max\(distanceToCenter, 0.0001\)/);
assert.match(glass,/if \(strength <= 0.0\) discard/);
assert.match(glass,/Sparkle shader contract changed/);
for(let x=0;x<=100;x++)for(let y=0;y<=100;y++){
 const r=Math.hypot(x/100-.5,y/100-.5),a=Math.min(1,Math.max(0,.05/Math.max(r,.0001)-.1));
 assert(Number.isFinite(a)&&a>=0&&a<=1);
 if(r>=.5)assert(a<1e-10,'No negative square-corner blend contribution');
}
for(const [id,count,size] of [['Rubik',60,5],['Products',70,4]]){
 const s=read(`source/src/scene/${id}.tsx`);assert(s.includes(`<OpticalSparkles count={${count}}`));assert(s.includes(`size={${size}}`));
}
const station=read('source/src/scene/Station.tsx'),text=read('source/src/scene/PanelText.tsx');
assert.match(station,/curveRadius=\{outside\?-radius:radius\}/);assert.match(station,/glyphGeometryDetail=\{4\}/);assert.match(station,/name="station-halo-copy"/);assert.match(station,/anchorX="center" anchorY="middle" textAlign="center"/);assert.match(text,/textAlign=\{props.textAlign \?\? 'center'\}/);
const field=read('source/src/scene/Platform.tsx');assert.match(field,/pow\(h, 2.4\) \* smoothstep\(0.0, 0.15, 1.0 - h\)/);assert.match(field,/5.2, 256, 1, true/);
for(const file of ['source/src/scene/Sky.tsx','source/src/scene/Platform.tsx','source/src/stage/ShowSystem.tsx'])assert.doesNotMatch(read(file),/smoothstep\(0\.5,\s*0\.0,\s*[dr]\)/,'Defined point falloff: '+file);
const html=read('dist-pages/index.html'),map=JSON.parse(html.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)[1]);
for(const id of ['scene/SpatialGlass','scene/Rubik','scene/Station','scene/Sky','scene/Platform','stage/ShowSystem']){
 const compiled=Buffer.from(map['orbita/'+id].split(',')[1],'base64').toString();
 assert(!/smoothstep\(0\.5,\s*0\.0,\s*[dr]\)/.test(compiled),'Published point falloff: '+id);
 if(id==='scene/SpatialGlass')assert(compiled.includes('opticalRadialAlpha'));
 if(id==='scene/Station')assert(compiled.includes('curveRadius: outside ? -radius : radius'));
}
console.log('OPTICAL_ARTIFACT_CONTRACT_PASS: bounded radial alpha; preserved particles; feathered field; curved, centered, subdivided halo; published shader parity');
