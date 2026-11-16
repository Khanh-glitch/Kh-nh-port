import * as THREE from 'three';
import {VIEW_CENTER_Y} from 'ship/lib/flight';

// Frame the actual three GLB surfaces, including their inward-facing wings.
// Fit happens on entry/resize only, never by guessing a fixed camera position.
export function createReadingView(camera,screens,dockPosition,dockLook){
 let requested=false,ready=false,warping=false,blend=0,dirty=true,lastW=0,lastH=0,lastShift=-1,lastFov=-1,projectionW=0,projectionH=0;
 const center=new THREE.Vector3(),normal=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),point=new THREE.Vector3(),relative=new THREE.Vector3();
 const eye=new THREE.Vector3(),look=new THREE.Vector3(),bounds=new THREE.Box3(),rotation=new THREE.Quaternion(),corners=[];
 let readFov=58;
 const announce=()=>window.dispatchEvent(new CustomEvent('orbita-reading-state',{detail:requested}));
 function toggle(){if(!ready||warping)return;requested=!requested;dirty=true;announce();}
 const key=e=>{if(e.code!=='KeyE'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select'))return;if(!ready||warping)return;e.preventDefault();toggle();};
 const message=e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='ORBITA_READING_TOGGLE')toggle();};
 window.addEventListener('keydown',key,true);
 window.addEventListener('message',message);
 window.addEventListener('orbita-reading-toggle',toggle);
 function fit(w,h){
  const main=screens.find(s=>s.index===0);if(!main)return false;
  bounds.makeEmpty();corners.length=0;
  for(const s of screens){if(![0,2,3].includes(s.index))continue;s.mesh.updateWorldMatrix(true,false);const g=s.mesh.geometry;g.computeBoundingBox();const b=g.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y]){const p=new THREE.Vector3(x,y,(b.min.z+b.max.z)/2).applyMatrix4(s.mesh.matrixWorld);corners.push(p);bounds.expandByPoint(p);}}
  if(corners.length!==12)return false;
  bounds.getCenter(center);main.mesh.getWorldQuaternion(rotation);normal.set(0,0,1).applyQuaternion(rotation).normalize();
  relative.copy(dockPosition).sub(center);if(normal.dot(relative)<0)normal.negate();
  right.crossVectors(new THREE.Vector3(0,1,0),normal).normalize();up.crossVectors(normal,right).normalize();
  readFov=w/h<1?76:58;
  const tanY=Math.tan(THREE.MathUtils.degToRad(readFov/2)),tanX=tanY*w/h;
  let distance=.32;
  for(const p of corners){relative.copy(p).sub(center);const z=relative.dot(normal);distance=Math.max(distance,z+(Math.abs(relative.dot(right))+.025)/(tanX*.90),z+(Math.abs(relative.dot(up))+.035)/(tanY*.72));}
  eye.copy(center).addScaledVector(normal,distance);look.copy(center);dirty=false;return true;
 }
 function update(f,dt,enabled,w,h){
  ready=enabled;warping=f.warp;
  if(warping&&requested){requested=false;announce();}
  if(w!==lastW||h!==lastH){dirty=true;lastW=w;lastH=h;}
  if(requested&&dirty&&!fit(w,h)){requested=false;announce();}
  const target=requested&&enabled?1:0;
  blend=f.reduced?target:THREE.MathUtils.damp(blend,target,7.5,Math.min(dt,.05));if(Math.abs(blend-target)<.0005)blend=target;
  if(enabled&&blend>0){camera.position.lerpVectors(dockPosition,eye,blend);point.lerpVectors(dockLook,look,blend);camera.lookAt(point);}
  return blend;
 }
 function projection(baseFov,w,h){
  const fov=THREE.MathUtils.lerp(baseFov,readFov,blend),shift=(.5-VIEW_CENTER_Y)*h*(1-blend);
  if(Math.abs(fov-lastFov)>.001||Math.abs(shift-lastShift)>.001||projectionW!==w||projectionH!==h){camera.fov=fov;camera.aspect=w/(h+2*shift);camera.setViewOffset(w,h+2*shift,0,2*shift,w,h);lastFov=fov;lastShift=shift;projectionW=w;projectionH=h;}
 }
 function dispose(){window.removeEventListener('keydown',key,true);window.removeEventListener('message',message);window.removeEventListener('orbita-reading-toggle',toggle);}
 return {update,projection,dispose};
}
