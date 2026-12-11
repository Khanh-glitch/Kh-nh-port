import * as THREE from 'three';
import {Text} from 'ship/spatialText';
import {createCabinTour} from './cabin-tour.js?v=1211-overhaul1';

// Audited against dashboard.glb node associations (not anonymous traversal
// order): these are the existing orange key caps below each original screen.
export const CABIN_KEYS = [
 [20,'‹','previous'],[22,'01',2],[24,'02',0],[26,'03',3],[28,'ĐẢO','island'],[30,'›','next'],
 [125,'‹','previous'],[126,'02',0],[127,'03',3],[128,'›','next'],
 [161,'‹','previous'],[162,'01',2],[163,'02',0],[164,'›','next'],
];

const KEY_TIPS={
 2:['01 · Hồ sơ & vai trò','01 · Profile & role'],
 0:['02 · Trình diễn tác phẩm','02 · Live showcase'],
 3:['03 · Tài liệu chi tiết','03 · Deep dossier'],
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
  t.fontSize=size;t.anchorX='center';t.anchorY='middle';t.color=0xf2faff;t.position.set(x,y,z);
  t.material.depthWrite=false;t.material.toneMapped=false;t.layers.set(1);t.userData.hx9Dynamic=true;t.sync();parent.add(t);texts.push(t);return t;
 };
 for(const [node,label,action] of CABIN_KEYS){
  const mesh=byNode.get(node);if(!mesh?.isMesh)continue;
  // Identity is retained by batchStaticPart's userData guard.
  mesh.userData.hx9CabinAction=action;keys.push(mesh);
  mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox;
  const color=action===2?0x7df3d2:action===0?0x82d8ff:action===3?0xd8b6ff:action==='island'?0xffd27d:0xe5f3fa;
  const width=b.max.x-b.min.x,height=b.max.y-b.min.y,z=b.max.z;
  const plate=(w,h,col,alpha,dz)=>{
   const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:alpha,depthWrite:false,toneMapped:false}));
   m.position.z=dz;m.layers.set(1);m.userData.hx9Dynamic=true;mesh.add(m);decorations.push(m);return m;
  };
  const halo=plate(width*1.36,height*1.66,color,.32,z+.0003);
  const face=plate(width*1.12,height*1.15,color,1,z+.0005);
  const text=make(mesh,label,label==='ĐẢO'?.0058:.0085,0,0,z+.0009);text.color=0x03121d;
  states.push({mesh,action,halo,face,text,baseZ:z,baseColor:color,color:new THREE.Color(color)});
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

 const strip=byNode.get(233);let progressText=null,fill=null;
 const paintReadiness=()=>{
  if(progressText){
   progressText.text=readiness.ready?(isEn()?'ĐẢO · READY · J':'ĐẢO · 100% · J'):'ĐẢO · '+readiness.pct+'%';
   progressText.color=readiness.ready?0x8ef5c8:0xdbeaf4;
   progressText.sync();
  }
  if(fill){
   fill.scale.x=readiness.pct/100;
   fill.material.color.setHex(readiness.ready?0x8ef5c8:0xf7cb65);
  }
 };
 if(strip){
  progressText=make(strip,'ĐẢO · 0%',.0115,0,-.022,.045);
  progressText.maxWidth=.36;progressText.textAlign='center';progressText.sync();
  const mat=new THREE.MeshBasicMaterial({color:0xf7cb65,toneMapped:false});
  // Same original yellow bar. A luminous overlay reveals only measured
  // readiness; the underlying geometry and material are never replaced.
  fill=new THREE.Mesh(new THREE.BoxGeometry(.48,.0020,.0008),mat);fill.layers.set(1);fill.position.set(-.24,0,.0048);fill.geometry.translate(.24,0,0);fill.scale.x=0;strip.add(fill);
 }
 const receive=e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;
  const ready=e.data.ready===true,n=Number(e.data.progress),pct=ready?100:Math.max(0,Math.min(99,Number.isFinite(n)?Math.round(n):0));
  if(readiness.ready===ready&&readiness.pct===pct)return;
  readiness={ready,pct};
  paintReadiness();
 };
 const cameraMode=e=>{focused=typeof e.detail==='number'?e.detail:null;};
 const guide=e=>{guided=Array.isArray(e.detail)?e.detail:[];};
 const onLocale=()=>{lastTipCopy='';paintReadiness();};
 window.addEventListener('orbita-camera-mode',cameraMode);
 window.addEventListener('orbita-cabin-guide-step',guide);
 window.addEventListener('orbita-locale-change',onLocale);
 window.addEventListener('message',receive);
 if(window.__orbitaCabinReadiness)receive({source:parent,origin:location.origin,data:window.__orbitaCabinReadiness});
 const tour=createCabinTour(gltf.scene,keys,strip);

 function tipLabelFor(action){
  const e=isEn()?1:0;
  if(action==='island'){
   return readiness.ready?(e?'ISLAND · Launch (J)':'ĐẢO · Khởi hành (J)'):(e?`ISLAND · Ready ${readiness.pct}%`:`ĐẢO · Chuẩn bị ${readiness.pct}%`);
  }
  return KEY_TIPS[action]?.[e]||'';
 }

 return {
  keys,
  frameTour:(camera,w,h,complete)=>{
   tour.frame(camera,w,h,complete);
   const showTip=complete&&!tour.active&&hovered;
   tipAlpha+=((showTip?1:0)-tipAlpha)*.24;
   tipGroup.visible=tipAlpha>.02&&Boolean(lastTipKey||hovered);
   if(hovered)lastTipKey=hovered;
   if(tipGroup.visible&&lastTipKey){
    const st=states.find(x=>x.mesh===lastTipKey);
    if(st){
     const copy=tipLabelFor(st.action);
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
   if(fill){fill.matrixAutoUpdate=true;fill.matrixWorldAutoUpdate=true;fill.updateMatrixWorld(true);}
   const touringNow=guided.length>0;
   for(const s of states){
    s.halo.matrixAutoUpdate=true;s.halo.matrixWorldAutoUpdate=true;
    s.face.matrixAutoUpdate=true;s.face.matrixWorldAutoUpdate=true;
    s.text.matrixAutoUpdate=true;s.text.matrixWorldAutoUpdate=true;
    const over=s.mesh===hovered,active=s.action===focused,help=guided.includes(s.action);
    const islandPulse=s.action==='island'&&readiness.ready&&!touringNow&&!reduced?.5+.5*Math.sin(time*.0028):0;
    const pulse=help&&!reduced?.5+.5*Math.sin(time*.006):1;
    const pressedAt=pressTimes.get(s.mesh)||0;
    const pressProgress=pressedAt?Math.max(0,1-(time-pressedAt)/180):0;
    const pressOffset=reduced?0:-pressProgress*.0012;
    s.face.position.z=s.baseZ+.0005+pressOffset;
    s.text.position.z=s.baseZ+.0009+pressOffset;
    // Selective visual salience: suppress unrelated key glow while guiding attention.
    const restHalo=touringNow?.08:(active?.78:s.action==='island'&&readiness.ready?.44+.24*islandPulse:.26);
    s.halo.material.opacity=over?1:help?.68+.32*pulse:restHalo;
    s.halo.scale.setScalar(over?1.2:help?1.02+.12*pulse:1+islandPulse*.04);
    s.face.material.color.copy(s.color);
    if(over||pressProgress>.35)s.face.material.color.lerp(white,over?.62:.48);
    else if(help)s.face.material.color.lerp(white,.18*pulse);
    else if(touringNow)s.face.material.color.multiplyScalar(.13);
    else s.face.material.color.multiplyScalar(active?.66:s.action==='island'&&readiness.ready?.44+.12*islandPulse:.22);
    s.text.color=over||help||pressProgress>.35?0x03121d:touringNow?0x7291a1:active?0xf7fcff:0xd8ebf5;
    s.halo.updateMatrixWorld(true);s.face.updateMatrixWorld(true);s.text.updateMatrixWorld(true);
   }
  },
  activate(mesh){
   const action=mesh.userData.hx9CabinAction;
   pressTimes.set(mesh,performance.now());
   if(action==='island')window.dispatchEvent(new Event('orbita-hx9-enter'));
   else if(typeof action==='number')window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:action}));
   else window.dispatchEvent(new CustomEvent('orbita-project-step',{detail:action}));
  },
  dispose(){
   tour.dispose();
   window.removeEventListener('message',receive);
   window.removeEventListener('orbita-camera-mode',cameraMode);
   window.removeEventListener('orbita-cabin-guide-step',guide);
   window.removeEventListener('orbita-locale-change',onLocale);
   gltf.scene.remove(tipGroup);tipBgGeo.dispose();tipBgMat.dispose();
   for(const m of decorations){m.geometry.dispose();m.material.dispose();}
   for(const t of texts)t.dispose();
   fill?.geometry.dispose();fill?.material.dispose();
  }
 };
}
