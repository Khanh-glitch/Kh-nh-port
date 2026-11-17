import * as THREE from 'three';
import {VIEW_CENTER_Y} from 'ship/lib/flight';

// Four reading destinations share the real camera: overview + each display.
// No camera clone, screenshot enlargement, model movement or secondary RAF.
export function createReadingView(camera,screens,dockPosition,dockLook){
 let mode='dock',ready=false,warping=false,blend=0,dirty=true,lastW=0,lastH=0,lastShift=-1,lastFov=-1,projectionW=0,projectionH=0,settled=true;
 const center=new THREE.Vector3(),normal=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),relative=new THREE.Vector3();
 const eye=dockPosition.clone(),look=dockLook.clone(),currentEye=dockPosition.clone(),currentLook=dockLook.clone(),bounds=new THREE.Box3(),rotation=new THREE.Quaternion(),corners=[];
 const worldUp=new THREE.Vector3(0,1,0);
 let readFov=58,currentReadFov=58;
 const announce=()=>{settled=false;window.dispatchEvent(new CustomEvent('orbita-reading-state',{detail:mode!=='dock'}));window.dispatchEvent(new CustomEvent('orbita-camera-mode',{detail:mode}));};
 function setMode(next){if(!ready||warping||next===mode)return;mode=next;dirty=true;announce();}
 function toggle(){setMode(mode==='dock'?'all':mode==='all'?'dock':'all');}
 // Cursor-driven focus requests: a screen index leans the eye into that
 // display, 'overview' frames the triad and 'dock' returns to the pilot eye.
 const focus=e=>{const d=e.detail;if([0,2,3].includes(d))setMode(d);
  else if(d==='all'||d==='overview')setMode('all');else if(d==='dock')setMode('dock');};
 const key=e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select')||!ready||warping)return;
  if(e.code==='KeyE'){e.preventDefault();toggle();}
  else if(e.code==='Escape'&&typeof mode==='number'){e.preventDefault();setMode('all');}
 };
 const message=e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='ORBITA_READING_TOGGLE')toggle();};
 window.addEventListener('keydown',key,true);window.addEventListener('message',message);
 window.addEventListener('orbita-reading-toggle',toggle);window.addEventListener('orbita-screen-focus-request',focus);
 function fit(w,h){
  const single=typeof mode==='number',main=screens.find(s=>s.index===(single?mode:0));if(!main)return false;
  bounds.makeEmpty();corners.length=0;
  for(const s of screens){
   if(single?s.index!==mode:![0,2,3].includes(s.index))continue;
   s.mesh.updateWorldMatrix(true,false);const g=s.mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y]){const p=new THREE.Vector3(x,y,(b.min.z+b.max.z)/2).applyMatrix4(s.mesh.matrixWorld);corners.push(p);bounds.expandByPoint(p);}
  }
  if(corners.length!==(single?4:12))return false;
  bounds.getCenter(center);main.mesh.getWorldQuaternion(rotation);normal.set(0,0,1).applyQuaternion(rotation).normalize();
  relative.copy(dockPosition).sub(center);if(normal.dot(relative)<0)normal.negate();
  right.crossVectors(worldUp,normal).normalize();up.crossVectors(normal,right).normalize();
  readFov=single?48:w/h<1?76:58;
  const tanY=Math.tan(THREE.MathUtils.degToRad(readFov/2)),tanX=tanY*w/h,padding=single?.012:.025;
  let distance=single?.20:.32;
  for(const p of corners){relative.copy(p).sub(center);const z=relative.dot(normal);distance=Math.max(distance,z+(Math.abs(relative.dot(right))+padding)/(tanX*.88),z+(Math.abs(relative.dot(up))+padding)/(tanY*.74));}
  eye.copy(center).addScaledVector(normal,distance);look.copy(center);dirty=false;return true;
 }
 function update(f,dt,enabled,w,h){
  ready=enabled;warping=f.warp;
  if(warping&&mode!=='dock'){mode='dock';announce();}
  if(w!==lastW||h!==lastH){dirty=true;lastW=w;lastH=h;}
  if(mode!=='dock'&&dirty&&!fit(w,h)){mode='dock';announce();}
  const reading=mode!=='dock'&&enabled,target=reading?1:0,step=1-Math.exp(-8*Math.min(dt,.05));
  blend=f.reduced?target:THREE.MathUtils.lerp(blend,target,step);if(Math.abs(blend-target)<.0005)blend=target;
  // Damp the actual pose, not a blend against a destination that may change.
  // Clicking another screen mid-flight therefore cannot teleport the camera.
  const eyeTarget=reading?eye:dockPosition,lookTarget=reading?look:dockLook;
  if(f.reduced||!enabled){currentEye.copy(eyeTarget);currentLook.copy(lookTarget);currentReadFov=readFov;}
  else{currentEye.lerp(eyeTarget,step);currentLook.lerp(lookTarget,step);currentReadFov=THREE.MathUtils.lerp(currentReadFov,readFov,step);}
  if(enabled&&blend>0){camera.position.copy(currentEye);camera.lookAt(currentLook);}
  if(!settled&&currentEye.distanceToSquared(eyeTarget)<.000009&&currentLook.distanceToSquared(lookTarget)<.000009&&Math.abs(currentReadFov-readFov)<.1){settled=true;window.dispatchEvent(new Event('orbita-camera-settled'));}
  return blend;
 }
 function projection(baseFov,w,h){
  const fov=THREE.MathUtils.lerp(baseFov,currentReadFov,blend),shift=(.5-VIEW_CENTER_Y)*h*(1-blend);
  if(Math.abs(fov-lastFov)>.001||Math.abs(shift-lastShift)>.001||projectionW!==w||projectionH!==h){camera.fov=fov;camera.aspect=w/(h+2*shift);camera.setViewOffset(w,h+2*shift,0,2*shift,w,h);lastFov=fov;lastShift=shift;projectionW=w;projectionH=h;}
 }
 function dispose(){window.removeEventListener('keydown',key,true);window.removeEventListener('message',message);window.removeEventListener('orbita-reading-toggle',toggle);window.removeEventListener('orbita-screen-focus-request',focus);}
 return {update,projection,dispose};
}
