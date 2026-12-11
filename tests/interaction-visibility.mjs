import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import * as THREE from '../source/node_modules/three/build/three.module.js'
const require=createRequire(import.meta.url),ts=require('../source/node_modules/typescript')
const source=readFileSync('source/src/scene/interactionPicking.ts','utf8')
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace("from 'three'",`from '${pathToFileURL(resolve('source/node_modules/three/build/three.module.js')).href}'`)
const {InteractionPicker}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
function fixture(){const scene=new THREE.Scene(),targets=[],meta=new Map(),picker=new InteractionPicker(),ray=new THREE.Raycaster(new THREE.Vector3(0,0,5),new THREE.Vector3(0,0,-1),0,70)
 const hit=(id,z,options={})=>{const o=new THREE.Mesh(new THREE.BoxGeometry(1,1,.04),new THREE.MeshBasicMaterial());o.position.z=z;o.visible=false;scene.add(o);targets.push(o);meta.set(o,{id,label:id,maxDist:70,onClick:()=>{},...options});return o}
 const wall=(z,opacity=1)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(2,2,.1),new THREE.MeshBasicMaterial({transparent:opacity<1,opacity}));o.position.z=z;scene.add(o);return o}
 return {scene,targets,hit,wall,pick:()=>picker.pick(ray,scene,targets,o=>meta.get(o),()=>true,true),ray}}
{
 const f=fixture();f.hit('near-control',2);f.hit('far-high-priority',-2,{priority:10000});assert.equal(f.pick().it.id,'near-control','A far priority may not beat a near control')
}
{
 const f=fixture();f.hit('hidden-behind-wall',-1,{priority:10000});f.wall(0);assert.equal(f.pick(),null,'A real opaque wall blocks activation')
}
{
 const f=fixture();f.hit('behind-glass',-1);f.wall(0,.2);assert.equal(f.pick().it.id,'behind-glass','Transparent glass does not become an invented solid wall')
}
{
 const f=fixture();f.hit('broad-dossier',3,{panel:'stage',onClick:undefined});f.hit('actual-button',0);assert.equal(f.pick().it.id,'actual-button','Invisible broad affordance does not swallow a visible button')
 f.wall(1);assert.equal(f.pick().it.id,'broad-dossier','The same button cannot bypass a real solid barrier')
}
{
 const f=fixture();const target=f.hit('hidden-parent',0);const parent=new THREE.Group();parent.visible=false;f.scene.add(parent);parent.add(target);assert.equal(f.pick(),null)
}
{
 const f=fixture();f.hit('surface',0);f.hit('same-surface-action',.01,{priority:2});assert.equal(f.pick().it.id,'same-surface-action');assert.equal(f.ray.far,70,'Occlusion query does not corrupt the next ray')
}
console.log('INTERACTION_VISIBILITY_PASS: opaque barriers, real distance, coplanar tie-break, transparent glass, hidden ancestors and broad-volume fallback')
