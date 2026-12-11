import * as THREE from 'three';
import {Text} from 'ship/spatialText';
import {createCabinTour} from './cabin-tour.js?v=1211-context3';

// Audited against dashboard.glb node associations (not anonymous traversal
// order): these are the existing orange key caps below each original screen.
export const CABIN_KEYS = [
 [20,'‹','previous'],[22,'01',2],[24,'02',0],[26,'03',3],[28,'ĐẢO','island'],[30,'›','next'],
 [125,'‹','previous'],[126,'02',0],[127,'03',3],[128,'›','next'],
 [161,'‹','previous'],[162,'01',2],[163,'02',0],[164,'›','next'],
];
export function installCabinInstruments(gltf){
 const white=new THREE.Color(0xffffff);
 const keys=[],texts=[],byNode=new Map(),decorations=[],states=[];
 let hovered=null,focused=null,guided=[];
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
  const color=action===2?0x78f3d3:action===0?0x79d6ff:action===3?0xd7b3ff:action==='island'?0xffd279:0xe5f3fa;
  const width=b.max.x-b.min.x,height=b.max.y-b.min.y,z=b.max.z;
  const plate=(w,h,col,alpha,dz)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:alpha,depthWrite:false,toneMapped:false}));m.position.z=dz;m.layers.set(1);m.userData.hx9Dynamic=true;mesh.add(m);decorations.push(m);return m;};
  const halo=plate(width*1.32,height*1.6,color,.4,z+.0003);
  const face=plate(width*1.1,height*1.13,color,1,z+.0005);
  const text=make(mesh,label,label==='ĐẢO'?.0058:.0085,0,0,z+.0008);text.color=0x03121d;
  states.push({mesh,action,halo,face,text,color:new THREE.Color(color)});
 }
 const strip=byNode.get(233);let progressText=null,fill=null;
 if(strip){
  progressText=make(strip,'ĐẢO · 0%',.012,0,-.022,.045);
  progressText.maxWidth=.35;progressText.textAlign='center';progressText.sync();
  const mat=new THREE.MeshBasicMaterial({color:0xf7cb65,toneMapped:false});
  // Same original yellow bar. A luminous overlay reveals only measured
  // readiness; the underlying geometry and material are never replaced.
  fill=new THREE.Mesh(new THREE.BoxGeometry(.48,.0018,.0008),mat);fill.layers.set(1);fill.position.set(-.24,0,.0048);fill.geometry.translate(.24,0,0);fill.scale.x=0;strip.add(fill);
 }
 const receive=e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;
  const ready=e.data.ready===true,n=Number(e.data.progress),pct=ready?100:Math.max(0,Math.min(99,Number.isFinite(n)?Math.round(n):0));
  if(progressText){progressText.text='ĐẢO · '+pct+'%';progressText.color=ready?0x91f1c5:0xf2faff;progressText.sync();}
  if(fill)fill.scale.x=pct/100;
 };
 const cameraMode=e=>{focused=typeof e.detail==='number'?e.detail:null;};
 const guide=e=>{guided=Array.isArray(e.detail)?e.detail:[];};
 window.addEventListener('orbita-camera-mode',cameraMode);
 window.addEventListener('orbita-cabin-guide-step',guide);
 window.addEventListener('message',receive);
 if(window.__orbitaCabinReadiness)receive({source:parent,origin:location.origin,data:window.__orbitaCabinReadiness});
 const tour=createCabinTour(gltf.scene,keys,strip);
 return {keys,frameTour:(camera,w,h,complete)=>tour.frame(camera,w,h,complete),tourClick:(event,camera,canvas)=>tour.click(event,camera,canvas),tourHover:(event,camera,canvas)=>tour.hover(event,camera,canvas),get touring(){return tour.active;},hover(mesh){hovered=mesh;},update(time,reduced=false){
  if(fill){fill.matrixAutoUpdate=true;fill.matrixWorldAutoUpdate=true;fill.updateMatrixWorld(true);}
  for(const s of states){s.halo.matrixAutoUpdate=true;s.halo.matrixWorldAutoUpdate=true;const over=s.mesh===hovered,active=s.action===focused,help=guided.includes(s.action);
   const pulse=help && !reduced ? .5+.5*Math.sin(time*.006) : 1;
   s.halo.material.opacity=over?1:help?.65+.35*pulse:active?.85:.4;
   s.halo.scale.setScalar(over?1.18:help?1+.12*pulse:1);
   s.face.material.color.copy(s.color);if(over)s.face.material.color.lerp(white,.65);
   else if(!help)s.face.material.color.multiplyScalar(active?.55:.22);
   s.text.color=over||help?0x03121d:0xd9eaf4;s.halo.updateMatrixWorld(true);
  }
 },activate(mesh){const action=mesh.userData.hx9CabinAction;
  if(action==='island')window.dispatchEvent(new Event('orbita-hx9-enter'));
  else if(typeof action==='number')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:action}));
  else window.dispatchEvent(new CustomEvent('orbita-project-step',{detail:action}));
 },dispose(){tour.dispose();window.removeEventListener('message',receive);window.removeEventListener('orbita-camera-mode',cameraMode);window.removeEventListener('orbita-cabin-guide-step',guide);for(const m of decorations){m.geometry.dispose();m.material.dispose();}for(const t of texts)t.dispose();fill?.geometry.dispose();fill?.material.dispose();}};
}
