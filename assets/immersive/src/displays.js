import {createExhibition} from 'ship/exhibition';

// The HX-9 cockpit presents the owner's portfolio on its own physical display
// surfaces: the original painted screens with a chained CRT/MFD glass pass. The
// original GLB geometry, materials, camera, lighting and flight code stay
// untouched — this module only adapts the SpaceScene display contract.
export function createDisplays(renderer){
 const exhibition=createExhibition(renderer);
 // The island reports its real first paint; the canopy display turns that into
 // the launch prompt on screen 05 (the only screen that starts the jump).
 const receive=event=>{
  if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='ORBITA_SPACE_READY')return;
  window.__orbitaCabinReadiness=event.data;
  const progress=Number(event.data.progress);
  exhibition.setIslandGate(event.data.ready===true,Number.isFinite(progress)?progress:0,event.data.status);
 };
 window.addEventListener('message',receive);
 return {
  prepare:()=>exhibition.prepare(),
  attach:screen=>exhibition.attach(screen),
  setHologramAnchor:anchor=>exhibition.setHologramAnchor(anchor),
  update:(now,introCompleted,warp,reduced)=>exhibition.update(now,introCompleted,warp,reduced),
  frameGuide:(camera,w,h)=>exhibition.frameGuide(camera,w,h),
  project:(camera,w,h,introCompleted,warp)=>exhibition.project(camera,w,h,introCompleted,warp),
  park:()=>exhibition.park(),
  dispose:()=>{window.removeEventListener('message',receive);exhibition.dispose();},
 };
}
