// Deterministic CPU work/correctness test, not an FPS benchmark. Execute the
// actual miniature source with hook adapters; all geometry/matrices are Three.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url),THREE=require('../source/node_modules/three'),ts=require('../source/node_modules/typescript');
const scene=new THREE.Scene(),source=new THREE.Group();source.name='menniverse-island-source';scene.add(source);
const geo=new THREE.BoxGeometry(),mat=new THREE.MeshStandardMaterial(),originals=[];
for(let i=0;i<24;i++){const branch=new THREE.Group();branch.position.set(i,0,i%5);source.add(branch);for(let j=0;j<3;j++){const pivot=new THREE.Group();branch.add(pivot);for(let k=0;k<18;k++){const mesh=new THREE.Mesh(geo,mat);mesh.name=`source-${i}-${j}-${k}`;mesh.position.set(k,j,k%2);pivot.add(mesh);originals.push(mesh)}}}
let callback;
globalThis.location={search:'?stationQA=1'};globalThis.window={};
globalThis.__mini={THREE,DISC_R:55,EXHIBITS:{station:{x:0,z:0}},useEffect:fn=>fn(),useMemo:fn=>fn(),useRef:x=>({current:x}),useThree:fn=>fn({scene}),useFrame:fn=>{callback=fn},jsx:(_type,props)=>props};
let code=ts.transpileModule(readFileSync('source/src/scene/IslandMiniature.tsx','utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
code=code.replace(/^import .*;\n/gm,'');code='const {THREE,DISC_R,EXHIBITS,useEffect,useMemo,useRef,useThree,useFrame,jsx:_jsx}=globalThis.__mini;\n'+code;
const {IslandMiniature}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const root=IslandMiniature().object;source.add(root);const camera=new THREE.PerspectiveCamera();camera.position.set(0,4,8);const frame=t=>callback({camera,clock:{elapsedTime:t}});
let calls=0;const update=THREE.Object3D.prototype.updateWorldMatrix;THREE.Object3D.prototype.updateWorldMatrix=function(...args){calls++;return update.apply(this,args)};
try{
 frame(0);const copies=new Map(root.children.map(c=>[c.name.slice(5),c]));assert.equal(copies.size,originals.length);
 const verify=()=>{const inv=source.matrixWorld.clone().invert();for(const o of originals){const c=copies.get(o.name);assert.equal(c.geometry,o.geometry);assert.equal(c.material,o.material);const expected=inv.clone().multiply(o.matrixWorld);assert(c.matrix.elements.every((n,i)=>Math.abs(n-expected.elements[i])<1e-10));let visible=true;for(let p=o;p&&p!==source;p=p.parent)visible&&=p.visible;assert.equal(c.visible,visible)}};
 calls=0;frame(.1);const optimizedCalls=calls;verify();
 calls=0;source.updateWorldMatrix(true,true);const legacyCalls=calls;
 assert(optimizedCalls<legacyCalls*.65,'Must remove mirror-leaf and repeated ancestor updates');
 // Reparent during a solver turn BETWEEN scans; parent order must not be stale.
 const moved=originals[0],pivot=new THREE.Group();pivot.position.set(3,7,4);source.children[3].add(pivot);pivot.attach(moved);pivot.rotation.z=.7;source.children[2].visible=false;frame(.2);verify();
 assert.equal(root.children.length,originals.length,'No visual leaf removed');
 const report={scope:'Synthetic 1296-leaf scene, actual IslandMiniature implementation; CPU matrix-call count, NOT FPS',leaves:originals.length,optimizedCalls,legacyCalls,reductionPercent:Math.round(100*(1-optimizedCalls/legacyCalls)),sharedGeometry:true,sharedMaterials:true,transformAndVisibilityParity:true,dynamicReparentBetweenScans:true};
 mkdirSync('docs/verification/orientation',{recursive:true});writeFileSync('docs/verification/orientation/redundancy-budget.json',JSON.stringify(report,null,2));console.log('ISLAND_REDUNDANCY_BUDGET_PASS',JSON.stringify(report));
}finally{THREE.Object3D.prototype.updateWorldMatrix=update;delete globalThis.__mini}
