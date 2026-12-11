import assert from 'node:assert/strict'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const require=createRequire(import.meta.url),ts=require('../source/node_modules/typescript'),THREE=require('../source/node_modules/three')
const load=async text=>{
 const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace("from 'three'",'from '+JSON.stringify(pathToFileURL(process.cwd()+'/source/node_modules/three/build/three.module.js').href))
 return (await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))).InteractionPicker
}
const path='source/src/scene/interactionPicking.ts'
const Current=await load(readFileSync(path,'utf8'))
const Baseline=await load(execFileSync('git',['show','cb96dff:'+path],{encoding:'utf8'}))
const scene=new THREE.Scene(),group=new THREE.Group();scene.add(group)
const material=new THREE.MeshBasicMaterial(),geometry=new THREE.BoxGeometry(1,1,1),data=new Map(),targets=[]
function target(id,x,z,click=true,priority=0){const mesh=new THREE.Mesh(geometry,material);mesh.visible=false;mesh.position.set(x,0,z);group.add(mesh);targets.push(mesh);data.set(mesh,{id,label:id,maxDist:20,priority,...(click?{onClick(){}}:{panel:'about'})});return mesh}
const near=target('near',0,-4),far=target('far',0,-8,true,100),panel=target('panel',0,-2,false)
const wall=new THREE.Mesh(geometry,material);wall.position.set(0,0,-3);scene.add(wall)
const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,70)
const pick=(Type,exact=true)=>new Type().pick(ray,scene,targets,o=>data.get(o),()=>true,exact)?.it.id??null
scene.updateMatrixWorld(true)
assert.equal(pick(Current),pick(Baseline));assert.equal(pick(Current),'panel')
wall.visible=false;assert.equal(pick(Current),'near')
near.position.x=3;assert.equal(pick(Current),'far');assert.equal(pick(Current),pick(Baseline))
group.position.x=10;assert.equal(pick(Current),null);assert.equal(pick(Current),pick(Baseline))
group.position.x=0;near.position.x=0
// No world refresh is needed for the shared ancestor between each target.
let updates=0;const original=group.updateWorldMatrix;group.updateWorldMatrix=function(...args){updates++;return original.apply(this,args)}
new Current().pick(ray,scene,targets,o=>data.get(o),()=>true,false)
assert.equal(updates,1)
const sharedAncestorUpdates=updates
// Blockers beyond the finite action segment must never pay triangle-ray costs.
const beyond=new THREE.Mesh(geometry,material);beyond.position.z=-100;scene.add(beyond);scene.updateMatrixWorld(true)
let triangles=0;const realRaycast=beyond.raycast;beyond.raycast=function(...args){triangles++;return realRaycast.apply(this,args)}
new Current().pick(ray,scene,targets,o=>data.get(o),()=>true,false);assert.equal(triangles,0)
assert.equal(ray.far,70)
// Deterministic equivalence over moving targets, blockers, filters and rays.
let seed=912;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
for(let i=0;i<400;i++){
 group.position.set(rand()*6-3,rand()*2-1,rand()*4-2);near.position.x=rand()*4-2;wall.visible=rand()>.5;wall.position.x=rand()*2-1
 ray.ray.direction.set(rand()*.4-.2,rand()*.2-.1,-1).normalize()
 assert.equal(pick(Current),pick(Baseline),'same action for moving scene '+i)
}
// CPU-only stress diagnostic, NOT an island GPU/FPS claim.
for(let i=0;i<6000;i++){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(i%100,10,-i/100);scene.add(mesh)}
scene.updateMatrixWorld(true);ray.ray.direction.set(0,1,0);wall.visible=false
const bench=Type=>{const picker=new Type(),times=[];for(let run=0;run<40;run++){const start=performance.now();picker.pick(ray,scene,targets,o=>data.get(o),()=>true,false,run*501);times.push(performance.now()-start)}times.sort((a,b)=>a-b);return {medianMs:times[20],p95Ms:times[38]}}
const baseline=bench(Baseline),current=bench(Current)
let scans=0;const traverse=scene.traverseVisible;scene.traverseVisible=function(...args){scans++;return traverse.apply(this,args)}
new Current().pick(ray,scene,targets,o=>data.get(o),()=>true,false,99999);assert.equal(scans,0)
mkdirSync('docs/verification/final-performance',{recursive:true})
writeFileSync('docs/verification/final-performance/picking.json',JSON.stringify({scope:'CPU synthetic 6000 blockers / no candidate, not whole-island FPS',cases:400,sharedAncestorUpdates,emptyPicksSceneTraversals:scans,baseline,current},null,2)+'\n')
console.log('INTERACTION_PERFORMANCE_PASS',JSON.stringify({baseline,current}))
