import * as THREE from 'three';
import {Text} from 'ship/spatialText';
import {createCabinTour} from './cabin-tour.js?v=orientation6';

// Audited against dashboard.glb node associations (not anonymous traversal
// order): these are the existing orange key caps below each original screen.
export const CABIN_KEYS = [
 // Preserve the complete authored controls, including cross-screen shortcuts.
 [20,'‹','previous'],[22,'01',2],[24,'02',0],[26,'03',3],[28,'ĐẢO','island'],[30,'›','next'],
 [125,'‹','previous'],[126,'02',0],[127,'03',3],[128,'›','next'],
 [161,'‹','previous'],[162,'01',2],[163,'02',0],[164,'›','next'],
];

const KEY_TIPS={
 2:['Xem gần hồ sơ · 1','Focus profile · 1'],
 0:['Xem gần tác phẩm · 2','Focus work · 2'],
 3:['Xem gần chi tiết · 3','Focus details · 3'],
 previous:['‹ · Tác phẩm trước','‹ · Previous work'],
 next:['› · Tác phẩm tiếp','› · Next work'],
};

const isEn=()=>{try{return(new URLSearchParams(location.search).get('lang')||localStorage.getItem('menniverse.cockpit.locale'))==='en';}catch{return false;}};

export function installCabinInstruments(gltf){
 const white=new THREE.Color(0xffffff);
 const keys=[],texts=[],byNode=new Map(),decorations=[],states=[];
 let hovered=null,focused=null,guided=[],readiness={ready:false,pct:0};
 const pressTimes=new WeakMap();
 gltf.scene.traverse(o=>{const index=gltf.parser.associations.get(o)?.nodes;if(index!==undefined)byNode.set(index,o);});
 const make=(parent,copy,size,x,y,z)=>{
  const t=new Text();t.text=copy;t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;
  t.sdfGlyphSize=128;t.fontSize=size;t.anchorX='center';t.anchorY='middle';t.color=0xf2faff;t.position.set(x,y,z);
  t.material.depthWrite=false;t.material.toneMapped=false;t.layers.set(1);t.userData.hx9Dynamic=true;t.sync();parent.add(t);texts.push(t);return t;
 };
 for(const [node,label,action] of CABIN_KEYS){
  const mesh=byNode.get(node);if(!mesh?.isMesh)continue;
  // Identity is retained by batchStaticPart's userData guard.
  mesh.userData.hx9CabinAction=action;mesh.userData.hx9ForScreen=node<100?0:node<150?2:3;keys.push(mesh);
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
  const color=action===2?0x7df3d2:action===0?0x82d8ff:action===3?0xd8b6ff:action==='island'?0xffd27d:0xe5f3fa;
  const width=b.max.x-b.min.x,height=b.max.y-b.min.y,z=b.max.z;
  const plate=(w,h,col,alpha,dz)=>{
   const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:alpha,depthWrite:false,toneMapped:false}));
   m.position.z=dz;m.layers.set(1);m.userData.hx9Dynamic=true;mesh.add(m);decorations.push(m);return m;
  };
  const halo=plate(width*1.36,height*1.66,color,.32,z+.0003);
  const face=plate(width*1.12,height*1.15,color,1,z+.0005);
  const text=make(mesh,label,label==='ĐẢO'?.0070:.0102,0,0,z+.0009);text.color=0x03121d;
  states.push({mesh,action,halo,face,text,baseZ:z,baseColor:color,color:new THREE.Color(color)});
 }

 // Return keys are physical bezel-mounted siblings, not CSS controls stuck
 // on content. Existing fourteen controls and all their actions are retained.
 const returns=[];
 for(const [node,screen] of [[20,0],[125,2],[161,3]]){
  const original=byNode.get(node);if(!original?.isMesh)continue;
  const b=original.geometry.boundingBox,height=b.max.y-b.min.y;
  const key=new THREE.Mesh(original.geometry.clone(),new THREE.MeshBasicMaterial({color:0xb5e3e8,toneMapped:false}));
  key.name='cabin-return-'+screen;key.position.set(0,-height*2.2,.001);key.layers.set(1);key.visible=false;
  key.userData.hx9Dynamic=true;key.userData.hx9CabinAction='all';key.userData.hx9ForScreen=screen;
  original.add(key);returns.push(key);decorations.push(key);
  const label=make(key,'BA MÀN',.0056,0,0,b.max.z+.001);label.color=0x03121d;
 }

 // Lightweight diegetic hover readout anchored right beneath the hovered physical key.
 // Hidden automatically while the contextual tour is open to avoid competing labels.
 const tipGroup=new THREE.Group();tipGroup.name='cabin-key-tip';tipGroup.userData.hx9Dynamic=true;tipGroup.visible=false;gltf.scene.add(tipGroup);
 const tipBgMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
  uniforms:{uAccent:{value:new THREE.Color(0x82d8ff)},uAlpha:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vUv;uniform vec3 uAccent;uniform float uAlpha;void main(){vec2 e=min(vUv,1.-vUv);float f=smoothstep(0.,.09,e.x)*smoothstep(0.,.18,e.y);float rim=smoothstep(.09,0.,1.-vUv.y)*smoothstep(0.,.2,e.x)*smoothstep(1.,.8,e.x);gl_FragColor=vec4(vec3(.012,.028,.044)+uAccent*rim*.45,f*.90*uAlpha);}'
 });
 const tipBgGeo=new THREE.PlaneGeometry(.152,.024);
 const tipBg=new THREE.Mesh(tipBgGeo,tipBgMat);tipBg.layers.set(1);tipBg.userData.hx9Dynamic=true;tipBg.renderOrder=24;tipGroup.add(tipBg);
 const tipText=make(tipGroup,'',.0076,0,-.0004,.0012);tipText.renderOrder=25;tipText.maxWidth=.142;tipText.textAlign='center';
 const tipPos=new THREE.Vector3(),tipEye=new THREE.Vector3();
 let tipAlpha=0,lastTipKey=null,lastTipCopy='';

 // Readiness belongs exclusively to the original canopy display (screen 5).
 // Hide the old yellow strip and do not add a second floating readout.
 const strip=byNode.get(233);
 const stripWasVisible=strip?.visible;
 if(strip)strip.visible=false;
 const paintReadiness=()=>{};
 const receive=e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;
  const ready=e.data.ready===true,n=Number(e.data.progress),pct=ready?100:Math.max(0,Math.min(99,Number.isFinite(n)?Math.round(n):0));
  if(readiness.ready===ready&&readiness.pct===pct)return;
  readiness={ready,pct};
  paintReadiness();
 };
 const cameraMode=e=>{focused=typeof e.detail==='number'?e.detail:null;for(const key of returns)key.visible=key.userData.hx9ForScreen===focused;for(const st of states){const original=CABIN_KEYS.find(k=>k[2]===st.action)?.[1]||'';st.text.text=original;st.text.sync();}};
  const onLocale=()=>{lastTipCopy='';paintReadiness();};
 const guide=e=>{guided=Array.isArray(e.detail)?e.detail:[]};
 window.addEventListener('orbita-cabin-guide-step',guide);
 window.addEventListener('orbita-camera-mode',cameraMode);
 window.addEventListener('orbita-locale-change',onLocale);
 window.addEventListener('message',receive);
 if(window.__orbitaCabinReadiness)receive({source:parent,origin:location.origin,data:window.__orbitaCabinReadiness});
 const tour=createCabinTour(gltf.scene,keys,strip);

 function tipLabelFor(action){
  const e=isEn()?1:0;
  if(action==='all')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'all'}));
   else if(action==='island'){
   return readiness.ready?(e?'ISLAND · Launch (J)':'ĐẢO · Khởi hành (J)'):(e?`ISLAND · Ready ${readiness.pct}%`:`ĐẢO · Chuẩn bị ${readiness.pct}%`);
  }
  return KEY_TIPS[action]?.[e]||'';
 }

 return {
  keys,
  get targets(){return [...keys,...returns.filter(k=>k.visible)]},
  frameTour:(camera,w,h,complete)=>{
   tour.frame(camera,w,h,complete);
   if(window.__orbitaProbe){window.__orbitaCabinKeyFrame=performance.now();window.__orbitaCabinKeys=keys.map(mesh=>{const p=mesh.getWorldPosition(new THREE.Vector3()).project(camera);return {action:mesh.userData.hx9CabinAction,x:(p.x+1)*w/2,y:(1-p.y)*h/2}});}

   if(window.__orbitaProbe)window.__orbitaReturnKeys=returns.filter(k=>k.visible).map(k=>{const p=k.getWorldPosition(new THREE.Vector3()).project(camera);return {x:(p.x+1)*w/2,y:(1-p.y)*h/2}});
   const showTip=complete&&!tour.active&&hovered;
   tipAlpha+=((showTip?1:0)-tipAlpha)*.24;
   tipGroup.visible=tipAlpha>.02&&Boolean(lastTipKey||hovered);
   if(hovered)lastTipKey=hovered;
   if(tipGroup.visible&&lastTipKey){
    const st=states.find(x=>x.mesh===lastTipKey);
    if(st){
     const copy=focused===st.action?(isEn()?'Back to all three displays':'Trở lại ba màn hình'):tipLabelFor(st.action);
     if(copy!==lastTipCopy){lastTipCopy=copy;tipText.text=copy;tipText.sync();tipBgMat.uniforms.uAccent.value.setHex(st.baseColor);}
     lastTipKey.updateWorldMatrix(true,false);
     lastTipKey.getWorldPosition(tipPos);
     gltf.scene.worldToLocal(tipPos);
     tipGroup.position.set(tipPos.x,tipPos.y-.024,tipPos.z+.062);
     camera.getWorldPosition(tipEye);
     tipGroup.lookAt(tipEye);
     tipGroup.traverse(o=>{o.matrixAutoUpdate=true;o.matrixWorldAutoUpdate=true;});
     tipGroup.updateMatrixWorld(true);
     tipBgMat.uniforms.uAlpha.value=tipAlpha;
     tipText.material.opacity=tipAlpha;
    }
   }
  },
  tourClick:(event,camera,canvas)=>tour.click(event,camera,canvas),
  tourHover:(event,camera,canvas)=>tour.hover(event,camera,canvas),
  get touring(){return tour.active;},
  hover(mesh){hovered=mesh;},
  update(time,reduced=false){
   const touringNow=tour.active;
   for(const s of states){
    s.halo.matrixAutoUpdate=true;s.halo.matrixWorldAutoUpdate=true;
    s.face.matrixAutoUpdate=true;s.face.matrixWorldAutoUpdate=true;
    s.text.matrixAutoUpdate=true;s.text.matrixWorldAutoUpdate=true;
    const hoveredAction=hovered?.userData.hx9CabinAction;
    const over=s.mesh===hovered,linked=typeof hoveredAction==='number'&&s.action===hoveredAction,active=s.action===focused,help=guided.includes(s.action)||linked;
    const islandPulse=s.action==='island'&&readiness.ready&&!touringNow&&!reduced?.5+.5*Math.sin(time*.0028):0;
    const pulse=help&&!reduced?.5+.5*Math.sin(time*.006):1;
    const pressedAt=pressTimes.get(s.mesh)||0;
    const pressProgress=pressedAt?Math.max(0,1-(time-pressedAt)/180):0;
    const pressOffset=reduced?0:-pressProgress*.0012;
    s.face.position.z=s.baseZ+.0005+pressOffset;
    s.text.position.z=s.baseZ+.0009+pressOffset;
    // Selective visual salience: suppress unrelated key glow while guiding attention.
    const restHalo=touringNow?.1:(active?.78:s.action==='island'&&readiness.ready?.44+.24*islandPulse:.26);
    s.halo.material.opacity=over?1:help?.68+.32*pulse:restHalo;
    s.halo.scale.setScalar(over?1.2:help?1.02+.12*pulse:1+islandPulse*.04);
    s.face.material.color.copy(s.color);
    if(over||pressProgress>.35)s.face.material.color.lerp(white,over?.62:.48);
    else if(help)s.face.material.color.lerp(white,.18*pulse);
    else if(touringNow)s.face.material.color.multiplyScalar(.35);
    else s.face.material.color.multiplyScalar(active?.78:s.action==='island'&&readiness.ready?.64+.12*islandPulse:.52);
    s.text.color=touringNow&&!help?0xb3c7d2:0x03121d;
    s.halo.updateMatrixWorld(true);s.face.updateMatrixWorld(true);s.text.updateMatrixWorld(true);
   }
  },
  activate(mesh){
   const action=mesh.userData.hx9CabinAction;
   if(window.__orbitaProbe)window.__orbitaCabinActivation=action;
   pressTimes.set(mesh,performance.now());
   if(action==='all')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'all'}));
   else if(action==='island')window.dispatchEvent(new Event('orbita-hx9-enter'));
   else if(typeof action==='number')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:action}));
   else window.dispatchEvent(new CustomEvent('orbita-project-step',{detail:action}));
  },
  dispose(){
   tour.dispose();
   window.removeEventListener('message',receive);
   window.removeEventListener('orbita-cabin-guide-step',guide);
   window.removeEventListener('orbita-camera-mode',cameraMode);
   window.removeEventListener('orbita-locale-change',onLocale);
   gltf.scene.remove(tipGroup);tipBgGeo.dispose();tipBgMat.dispose();
   for(const m of decorations){m.geometry.dispose();m.material.dispose();}
   for(const t of texts)t.dispose();
   if(strip)strip.visible=stripWasVisible;
  }
 };
}
