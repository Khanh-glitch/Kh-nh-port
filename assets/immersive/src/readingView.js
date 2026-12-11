import * as THREE from 'three';
import {VIEW_CENTER_Y} from 'ship/lib/flight';

// Four reading destinations share the real camera: the pilot eye, the framed
// triad, one display, and a continuous "between two displays" pose.
//
// The between-pose exists because the centre and the right display are read
// together: a visitor who slides the pointer across the gap should not have to
// pick one. It is the same camera, an interpolated eye and a slightly wider
// lens; no second render, no clone, no screenshot.
export function createReadingView(camera,screens,dockPosition,dockLook){
 let mode='dock',pair=null,ready=false,warping=false,blend=0,dirty=true,lastW=0,lastH=0,lastShift=-1,lastFov=-1,projectionW=0,projectionH=0,settled=true;
 const center=new THREE.Vector3(),normal=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3(),relative=new THREE.Vector3();
 const eye=dockPosition.clone(),look=dockLook.clone(),currentEye=dockPosition.clone(),currentLook=dockLook.clone(),bounds=new THREE.Box3(),rotation=new THREE.Quaternion(),corners=[];
 const worldUp=new THREE.Vector3(0,1,0);
 let readFov=58,currentReadFov=58,guideSignature='';
 // The chip is built on first use, never at module load: the cockpit's first
 // paint must not pay for a control nobody has asked for.
 const showExitReady=on=>{try{showExit(on);}catch{}};
 const q=new URL(location.href).searchParams,spatial=q.get('legacy')!=='1'&&q.get('deck')!=='canvas';
 const announce=()=>{settled=false;if(!spatial)showExitReady(mode!=='dock');window.dispatchEvent(new CustomEvent('orbita-reading-state',{detail:mode!=='dock'}));window.dispatchEvent(new CustomEvent('orbita-camera-mode',{detail:mode}));};
 function setMode(next){if(!ready||warping||next===mode)return;mode=next;pair=null;dirty=true;announce();}
 // E is the only key that changes the view: cockpit ↔ three displays. A
 // visitor leaning into one display goes back to the cockpit, not through a
 // second stop he did not ask for. Moving the pointer off the glass is the way
 // back to the framed triad.
 function toggle(){setMode(spatial?(mode===0?'all':0):(mode==='dock'?'all':'dock'));}
 // Reading hides the cockpit's own furniture, so the only sign that keys still
 // work was the returned cursor. One labelled control, visible exactly while
 // reading is on, says what it does and does it.
 let chip=null;
 function exitChip(){
   if(chip)return chip;
   chip=document.createElement('button');
   chip.type='button';
   chip.className='ex-read-exit';
   chip.textContent='ĐÓNG ✕';
   chip.setAttribute('aria-label',document.documentElement.lang==='en'?'Close reading view and return to cockpit (Esc)':'Đóng màn hình đọc, quay lại buồng lái (Esc)');
   chip.style.cssText='position:fixed;top:18px;right:18px;z-index:60;display:none;align-items:center;gap:8px;min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid rgba(255,255,255,0.5);background:rgba(6,9,20,0.86);color:#fff;font:700 13px/1 "Be Vietnam Pro","Segoe UI",system-ui,sans-serif;letter-spacing:0.14em;cursor:pointer;backdrop-filter:blur(6px)';
   const hint=document.createElement('span');
   hint.textContent='ESC';
   hint.style.cssText='opacity:0.6;font-weight:600';
   chip.appendChild(hint);
   chip.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();setMode('dock');});
   document.body.appendChild(chip);
   return chip;
 }
 function showExit(on){
   const el=exitChip();
   el.style.display=on?'flex':'none';
 }
 const focus=e=>{
   const d=e.detail;
   if(!ready||warping)return;
   if(d&&typeof d==='object'&&d.pair){
     if(mode!=='pair'){mode='pair';announce();}
     pair={a:d.a,b:d.b,t:Math.min(1,Math.max(0,Number(d.t)||0))};dirty=true;return;
   }
   if([0,2,3].includes(d)){pair=null;setMode(d);}
   else if(d==='all'||d==='overview'){pair=null;setMode('all');}
   else if(d==='dock'){pair=null;setMode('dock');}
 };
 const key=e=>{
  // A project dialog consumes Escape before the untouched flight controls.
  if(document.querySelector('dialog[open]'))return;
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select')||!ready||warping)return;
  if(e.code==='KeyE'){e.preventDefault();toggle();}
  else if(e.code==='Escape'){if(document.documentElement.dataset.cabinTour||document.querySelector('.sd-stage[data-mode="media"],.sd-stage[data-mode="info"]'))return;e.preventDefault();setMode(spatial&&mode!=='dock'&&mode!=='all'?'all':'dock');}
 };
 const message=e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.type==='ORBITA_READING_TOGGLE')toggle();};
 window.addEventListener('keydown',key,true);window.addEventListener('message',message);
 window.addEventListener('orbita-reading-toggle',toggle);window.addEventListener('orbita-screen-focus-request',focus);
 // Pose for a set of displays: the eye back along the display normal, far
 // enough that every corner sits inside the padding. Returns fresh vectors so
 // two poses can be interpolated without sharing scratch memory.
 function quad(indices,w,h,single){
  const main=screens.find(s=>s.index===(single?indices[0]:0));if(!main)return null;
  bounds.makeEmpty();corners.length=0;
  for(const s of screens){
   if(single?s.index!==indices[0]:!indices.includes(s.index))continue;
   s.mesh.updateWorldMatrix(true,false);const g=s.mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;
   for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y]){const p=new THREE.Vector3(x,y,(b.min.z+b.max.z)/2).applyMatrix4(s.mesh.matrixWorld);corners.push(p);bounds.expandByPoint(p);}
  }
  if(corners.length!==indices.length*4)return null;
  if(document.documentElement.dataset.cabinTour)for(const point of window.__orbitaCabinGuideExtent||[]){const v=new THREE.Vector3().fromArray(point);corners.push(v);bounds.expandByPoint(v);}
  bounds.getCenter(center);main.mesh.getWorldQuaternion(rotation);normal.set(0,0,1).applyQuaternion(rotation).normalize();
  relative.copy(dockPosition).sub(center);if(normal.dot(relative)<0)normal.negate();
  right.crossVectors(worldUp,normal).normalize();up.crossVectors(normal,right).normalize();
  const fov=single?48:w/h<1?76:58;
  const tanY=Math.tan(THREE.MathUtils.degToRad(fov/2)),tanX=tanY*w/h,padding=single?.012:.025;
  let distance=single?.20:.32;
  const flat=center.clone();
  for(const p of corners){relative.copy(p).sub(center);const z=relative.dot(normal);distance=Math.max(distance,z+(Math.abs(relative.dot(right))+padding)/(tanX*.88),z+(Math.abs(relative.dot(up))+padding)/(tanY*.74));}
  // Validate the fitted composition through the real camera projection. The
  // guide faces the eye, not the slanted display normal; a basis-only estimate
  // can clip its enlarged corners during a focused side-display transition.
  const probe=new THREE.PerspectiveCamera(fov,w/h,.001,1000);
  probe.up.copy(camera.up);
  for(let attempt=0;attempt<48;attempt++){
   probe.position.copy(flat).addScaledVector(normal,distance);probe.lookAt(flat);probe.updateMatrixWorld(true);
   const fits=corners.every(p=>{const ndc=p.clone().project(probe);return ndc.z>-1&&ndc.z<1&&Math.abs(ndc.x)<=.88&&Math.abs(ndc.y)<=.86;});
   if(fits)break;
   distance*=1.075;
  }
  if(window.__orbitaProbe)window.__orbitaReadingFit={mode,cornerCount:corners.length,distance,eye:probe.position.toArray(),look:flat.toArray(),bounds:corners.map(p=>p.clone().project(probe).toArray())};
  return {eye:flat.clone().addScaledVector(normal,distance),look:flat,fov};
 }
 function fit(w,h){
  if(mode==='dock')return true;
  let pose=null;
  if(mode==='pair'&&pair){
   const a=quad([pair.a],w,h,true),b=quad([pair.b],w,h,true);
   if(a&&b){
    const t=pair.t;
    pose={eye:a.eye.clone().lerp(b.eye,t),look:a.look.clone().lerp(b.look,t),fov:THREE.MathUtils.lerp(a.fov,b.fov,t)+16*Math.sin(Math.PI*t)};
   }
  }else if(mode==='all')pose=quad([0,2,3],w,h,false);
  else if(typeof mode==='number')pose=quad([mode],w,h,true);
  if(!pose)return false;
  eye.copy(pose.eye);look.copy(pose.look);readFov=pose.fov;dirty=false;return true;
 }
 function update(f,dt,enabled,w,h){
  ready=enabled;warping=f.warp;
  const signature=(window.__orbitaCabinGuideExtent||[]).flat().map(n=>n.toFixed(3)).join();if(signature!==guideSignature){guideSignature=signature;dirty=true;}
  if(warping&&mode!=='dock'){mode='dock';pair=null;announce();}
  if(w!==lastW||h!==lastH){dirty=true;lastW=w;lastH=h;}
  if(mode!=='dock'&&dirty&&!fit(w,h)){mode='dock';pair=null;announce();}
  const reading=mode!=='dock'&&enabled,target=reading?1:0,step=1-Math.exp(-8*Math.min(dt,.05));
  blend=f.reduced?target:THREE.MathUtils.lerp(blend,target,step);if(Math.abs(blend-target)<.0005)blend=target;
  // Damp the actual pose, not a blend against a destination that may change.
  // Sliding between two displays therefore cannot teleport the camera.
  const eyeTarget=reading?eye:dockPosition,lookTarget=reading?look:dockLook;
  if(f.reduced||!enabled){currentEye.copy(eyeTarget);currentLook.copy(lookTarget);currentReadFov=readFov;}
  else{currentEye.lerp(eyeTarget,step);currentLook.lerp(lookTarget,step);currentReadFov=THREE.MathUtils.lerp(currentReadFov,readFov,step);}
  if(enabled&&blend>0){camera.position.copy(currentEye);camera.lookAt(currentLook);}
  if(!settled&&currentEye.distanceToSquared(eyeTarget)<.000009&&currentLook.distanceToSquared(lookTarget)<.000009&&Math.abs(currentReadFov-readFov)<.1){settled=true;window.dispatchEvent(new Event('orbita-camera-settled'));}
  if(window.__orbitaProbe)window.__orbitaReadingLive={mode,dt,blend,position:camera.position.toArray(),target:eyeTarget.toArray(),fov:camera.fov,currentReadFov,guideExtent:window.__orbitaCabinGuideExtent};
  return blend;
 }
 function projection(baseFov,w,h){
  const fov=THREE.MathUtils.lerp(baseFov,currentReadFov,blend),shift=(.5-VIEW_CENTER_Y)*h*(1-blend);
  if(Math.abs(fov-lastFov)>.001||Math.abs(shift-lastShift)>.001||projectionW!==w||projectionH!==h){camera.fov=fov;camera.aspect=w/(h+2*shift);camera.setViewOffset(w,h+2*shift,0,2*shift,w,h);lastFov=fov;lastShift=shift;projectionW=w;projectionH=h;}
 }
 function dispose(){window.removeEventListener('keydown',key,true);window.removeEventListener('message',message);window.removeEventListener('orbita-reading-toggle',toggle);window.removeEventListener('orbita-screen-focus-request',focus);if(chip){chip.remove();chip=null;}}
 return {update,projection,dispose};
}
