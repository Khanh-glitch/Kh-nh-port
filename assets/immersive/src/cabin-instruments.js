import * as THREE from 'three';
import {Text} from 'ship/spatialText';

// Audited against dashboard.glb node associations (not anonymous traversal
// order): these are the existing orange key caps below each original screen.
export const CABIN_KEYS = [
 [20,'‹','previous'],[22,'01',2],[24,'02',0],[26,'03',3],[28,'ĐẢO','island'],[30,'›','next'],
 [125,'‹','previous'],[126,'02',0],[127,'03',3],[128,'›','next'],
 [161,'‹','previous'],[162,'01',2],[163,'02',0],[164,'›','next'],
];
export function installCabinInstruments(gltf){
 const keys=[],texts=[],byNode=new Map();
 gltf.scene.traverse(o=>{const index=gltf.parser.associations.get(o)?.nodes;if(index!==undefined)byNode.set(index,o);});
 const make=(parent,copy,size,x,y,z)=>{
  const t=new Text();t.text=copy;t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;
  t.fontSize=size;t.anchorX='center';t.anchorY='middle';t.color=0xf2faff;t.position.set(x,y,z);
  t.material.depthWrite=false;t.material.toneMapped=false;t.layers.set(1);t.sync();parent.add(t);texts.push(t);return t;
 };
 for(const [node,label,action] of CABIN_KEYS){
  const mesh=byNode.get(node);if(!mesh?.isMesh)continue;
  // Identity is retained by batchStaticPart's userData guard.
  mesh.userData.hx9CabinAction=action;keys.push(mesh);
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
  make(mesh,label,label==='ĐẢO'?.0050:.0070,0,0,b.max.z+.00035);
 }
 const strip=byNode.get(233);let progressText=null,fill=null;
 if(strip){
  progressText=make(strip,'ĐẢO KHÁM PHÁ  ·  0%',.0135,0,.010,.006);
  const mat=new THREE.MeshBasicMaterial({color:0xf7cb65,toneMapped:false});
  // Same original yellow bar. A luminous overlay reveals only measured
  // readiness; the underlying geometry and material are never replaced.
  fill=new THREE.Mesh(new THREE.BoxGeometry(.48,.0018,.0008),mat);fill.layers.set(1);fill.position.set(-.24,0,.0048);fill.geometry.translate(.24,0,0);fill.scale.x=0;strip.add(fill);
 }
 const receive=e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;
  const ready=e.data.ready===true,n=Number(e.data.progress),pct=ready?100:Math.max(0,Math.min(99,Number.isFinite(n)?Math.round(n):0));
  if(progressText){progressText.text=ready?'ĐẢO SẴN SÀNG  ·  100%':'ĐẢO ĐANG CHUẨN BỊ  ·  '+pct+'%';progressText.sync();}
  if(fill)fill.scale.x=pct/100;
 };
 window.addEventListener('message',receive);
 if(window.__orbitaCabinReadiness)receive({source:parent,origin:location.origin,data:window.__orbitaCabinReadiness});
 return {keys,activate(mesh){const action=mesh.userData.hx9CabinAction;
  if(action==='island')window.dispatchEvent(new Event('orbita-hx9-enter'));
  else if(typeof action==='number')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:action}));
  else window.dispatchEvent(new CustomEvent('orbita-project-step',{detail:action}));
 },dispose(){window.removeEventListener('message',receive);for(const t of texts)t.dispose();fill?.geometry.dispose();fill?.material.dispose();}};
}
