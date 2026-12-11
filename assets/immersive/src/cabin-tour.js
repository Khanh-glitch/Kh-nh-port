import * as THREE from 'three';
import {Text} from 'ship/spatialText';

// Contextual holographic annotation anchored beside the active physical key row.
// Learns from real visitor actions (reactive progression, zero forced timers),
// suppresses competing cockpit glare, and owns all pointer input on its glass.
export function createCabinTour(parent,keys,strip){
 const steps=[
  {
   actions:[2,0,3],
   accent:0x86f5d6,
   tag:['BƯỚC 01 · BA MÀN HÌNH','STEP 01 · THREE DISPLAYS'],
   title:['Chọn góc nhìn muốn đọc','Choose your view'],
   body:[
    '01 Con người · 02 Tác phẩm · 03 Hồ sơ sâu — chạm phím khoanh sáng hoặc nhấn 1–3.',
    '01 Creator · 02 Live work · 03 Deep dossier — tap an outlined key or press 1–3.'
   ],
   cue:['Thử chọn 01 / 02 / 03 hoặc bấm Tiếp','Try 01 / 02 / 03 or press Next'],
  },
  {
   actions:['previous','next'],
   accent:0x8fd9ff,
   tag:['BƯỚC 02 · PHỐI HỢP ĐỒNG BỘ','STEP 02 · LINKED TRIAD'],
   title:['Đổi tác phẩm, cả ba màn cùng kể','Switch work across all three'],
   body:[
    'Dùng phím ‹ / › khoanh sáng, vuốt ngang màn giữa hoặc phím ← / → để duyệt 26 dự án.',
    'Tap ‹ / ›, swipe the center stage, or use ← / → to move through all 26 works.'
   ],
   cue:['Thử đổi 1 dự án để đi tiếp','Step to another project to continue'],
  },
  {
   actions:['island'],
   accent:0xffd286,
   tag:['BƯỚC 03 · KHÔNG GIAN MỞ RỘNG','STEP 03 · OPTIONAL WORLD'],
   title:['Đảo triển lãm 3D khi muốn đi sâu','Enter the 3D exhibition island'],
   body:[
    'Toàn bộ hồ sơ tuyển dụng đã đủ ngay tại buồng lái. ĐẢO (phím J) là chuyến khám phá thêm.',
    'Your full portfolio stays right here in the cockpit. ISLAND (J) is an optional world.'
   ],
   cue:['Nhấn H hoặc nút ? bất cứ lúc nào để xem lại','Press H or ? anytime to reopen this guide'],
  },
 ];
 const root=new THREE.Group();root.name='cabin-context-guide';root.userData.hx9Dynamic=true;root.visible=false;parent.add(root);
 const geometries=[],materials=[],texts=[],buttons=[],highlights=[];
 const W=.44,H=.116;
 const material=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
  uniforms:{
   uAccent:{value:new THREE.Color(steps[0].accent)},
   uReveal:{value:0},
   uTime:{value:0},
  },
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform vec3 uAccent;uniform float uReveal;uniform float uTime;
   void main(){
    vec2 e=min(vUv,1.-vUv);
    float feather=smoothstep(0.,.048,e.x)*smoothstep(0.,.075,e.y);
    float cornerGlow=exp(-length((vUv-vec2(.04,.90))*vec2(1.9,1.15))*5.2);
    float topRim=smoothstep(.022,0.,1.-vUv.y)*smoothstep(0.,.14,vUv.x)*smoothstep(1.,.55,vUv.x);
    float breathe=.86+.14*sin(uTime*2.1);
    vec3 base=vec3(.011,.026,.040)+uAccent*(cornerGlow*.095*breathe+topRim*.24);
    gl_FragColor=vec4(base,feather*.94*uReveal);
   }`
 });
 materials.push(material);
 const face=new THREE.Mesh(new THREE.PlaneGeometry(W,H),material);face.userData.hx9Dynamic=true;face.renderOrder=20;geometries.push(face.geometry);root.add(face);
 const plane=(w,h,x,y,z,color,opacity=1,order=21)=>{
  const g=new THREE.PlaneGeometry(w,h),m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.userData.hx9Dynamic=true;o.userData.baseOpacity=opacity;o.renderOrder=order;root.add(o);geometries.push(g);materials.push(m);return o;
 };
 // Architectural leading spine + horizontal datum divider separating narrative and actions.
 const spine=plane(.0020,.082,-W/2+.019,.002,.0012,0x86f5d6,.92);
 const rule=plane(W-.042,.0009,0,-.019,.0012,0x9ac6d4,.26);
 // Three micro progress ticks at the upper right.
 const dots=[0,1,2].map(i=>plane(.016,.0024,W/2-.068+i*.022,.042,.0015,0x86f5d6,i===0?1:.24));
 const text=(copy,size,x,y,width,color=0xeef8fc,order=22)=>{
  const t=new Text();t.text=copy;t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;
  t.fontSize=size;t.maxWidth=width;t.anchorX='left';t.anchorY='top';t.lineHeight=1.24;t.color=color;
  t.position.set(x,y,.003);t.material.depthTest=true;t.material.depthWrite=false;t.material.toneMapped=false;
  t.userData.hx9Dynamic=true;t.userData.baseColor=color;t.renderOrder=order;root.add(t);texts.push(t);t.sync();return t;
 };
 const leftX=-W/2+.031,copyW=W-.056;
 const kicker=text('',.0066,leftX,.046,copyW-.09,0x86f5d6);
 const title=text('',.0138,leftX,.0345,copyW,0xf4fbff);
 const body=text('',.0092,leftX,.015,copyW,0xc2dae3);
 const cue=text('',.0068,leftX,-.0255,copyW*.56,0x8fb5c2);
 let active=false,started=false,dead=false,index=0,focus=0,view=null,reveal=0,lastTick=0,hoveredBtn=null;
 const english=()=>{try{return(new URLSearchParams(location.search).get('lang')||localStorage.getItem('menniverse.cockpit.locale'))==='en';}catch{return false;}};
 const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const nav=document.createElement('nav');nav.className='cabin-tour-controls';nav.setAttribute('aria-label','Cockpit guide');nav.style.cssText='position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);display:none';
 const live=document.createElement('span');live.setAttribute('aria-live','polite');nav.append(live);document.body.append(nav);
 const btnRecords=[];
 const button=(label,x,w,fn,primary=false)=>{
  const mesh=plane(w,.0235,x,-.0365,.002,primary?0x86f5d6:0xaad6e2,primary?.18:.05,21);
  const edge=plane(w,.0014,x,-.0476,.0022,primary?0x86f5d6:0x8fb8c7,primary?.9:.28,21);
  mesh.userData.tourAction=fn;buttons.push(mesh);
  const copy=text(label,.0086,x,-.0362,w-.008,primary?0xebfff9:0xbdd7e2,22);
  copy.anchorX='center';copy.anchorY='middle';copy.sync();
  const a=document.createElement('button');a.textContent=label;a.type='button';a.onclick=fn;nav.append(a);
  const rec={mesh,edge,copy,a,primary};btnRecords.push(rec);return rec;
 };
 const previous=button('‹',.032,.034,()=>show(index-1),false);
 const next=button('Tiếp ›',.101,.092,()=>show(index+1),true);
 const skip=button('Bỏ qua',.178,.054,()=>stop(true),false);

 // Fine aerospace corner brackets anchored flush over each physical keycap.
 for(const key of keys){
  key.geometry.computeBoundingBox();
  const b=key.geometry.boundingBox,w=(b.max.x-b.min.x)*1.54,h=(b.max.y-b.min.y)*1.96,z=b.max.z+.0015;
  const positions=[],x=w/2,y=h/2,l=Math.min(w,h)*.38;
  for(const sx of [-1,1])for(const sy of [-1,1])positions.push(sx*x,sy*y,z,sx*(x-l),sy*y,z,sx*x,sy*y,z,sx*x,sy*(y-l),z);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const m=new THREE.LineBasicMaterial({color:key.userData.hx9CabinAction==='island'?0xffd286:0x94ffe0,transparent:true,opacity:1,toneMapped:false});
  const line=new THREE.LineSegments(g,m);line.userData.hx9Dynamic=true;line.layers.set(1);line.visible=false;key.add(line);geometries.push(g);materials.push(m);
  highlights.push({key,line,mat:m,halfH:(b.max.y-b.min.y)*.98});
 }
 // Elbowed orthographic-feel leader rails tying the card's upper datum to each active keycap's bottom edge.
 const leaderGeometry=new THREE.BufferGeometry(),leaderMaterial=new THREE.LineBasicMaterial({color:0x92ffe0,transparent:true,opacity:.72,toneMapped:false});
 const leader=new THREE.LineSegments(leaderGeometry,leaderMaterial);leader.layers.set(1);leader.userData.hx9Dynamic=true;leader.renderOrder=19;root.add(leader);geometries.push(leaderGeometry);materials.push(leaderMaterial);
 const dispatch=()=>window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:active?steps[index].actions:[]}));

 function paintCopy(){
  const s=steps[index],e=english()?1:0;
  material.uniforms.uAccent.value.setHex(s.accent);
  spine.material.color.setHex(s.accent);
  leaderMaterial.color.setHex(s.accent);
  kicker.color=s.accent;
  kicker.text=s.tag[e];
  title.text=s.title[e];
  body.text=s.body[e];
  cue.text=s.cue[e];
  next.mesh.material.color.setHex(s.accent);
  next.edge.material.color.setHex(s.accent);
  next.copy.color=s.accent===0xffd286?0xfff6e5:0xecfff9;
  next.copy.text=index===2?(e?'Done ✓':'Xong ✓'):(e?'Next ›':'Tiếp ›');
  skip.copy.text=e?'Skip':'Bỏ qua';
  previous.mesh.visible=previous.edge.visible=previous.copy.visible=index>0;
  previous.a.disabled=index===0;
  next.a.textContent=next.copy.text;
  skip.a.textContent=skip.copy.text;
  dots.forEach((d,i)=>{d.material.color.setHex(i<=index?s.accent:0x6d93a1);d.userData.baseOpacity=i===index?1:i<index?.52:.2;});
  live.textContent=`${title.text}. ${body.text}`;
  for(const t of texts)t.sync();
 }

 function show(n){
  if(dead)return;
  if(n>=steps.length){stop(true);return;}
  const nextIndex=Math.max(0,n);
  if(nextIndex===2)window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'}));
  const fresh=!active;
  index=nextIndex;active=true;root.visible=true;nav.style.display='block';
  if(fresh)reveal=reduced()?1:.06;
  document.documentElement.dataset.cabinTour='context';
  paintCopy();
  dispatch();
  if(view)frame(...view);
 }

 function stop(remember=false){
  active=false;reveal=0;hoveredBtn=null;root.visible=false;nav.style.display='none';
  delete document.documentElement.dataset.cabinTour;
  for(const h of highlights)h.line.visible=false;
  window.__orbitaCabinGuideExtent=null;dispatch();
  if(window.__orbitaKeyTour)window.__orbitaKeyTour.active=false;
  if(remember)try{sessionStorage.setItem('menniverse-context-tour-v5','seen');}catch{}
 }

 const keydown=e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))return;
  if(e.code==='KeyH'){e.preventDefault();active?stop(true):show(0);}
  else if(active&&e.code==='Escape')stop(true);
  else if(active&&e.code==='KeyN'){e.preventDefault();show(index+1);}
  else if(active&&e.code==='KeyP'&&index>0){e.preventDefault();show(index-1);}
 };
 const request=()=>show(0);
 const mode=e=>{
  const nextFocus=[0,2,3].includes(e.detail)?e.detail:0;
  const changed=nextFocus!==focus;
  focus=nextFocus;
  // Learn-by-doing: actually choosing a display during Step 0 advances naturally to Step 1.
  if(active&&index===0&&changed&&[0,2,3].includes(e.detail))show(1);
 };
 const projectStep=()=>{
  // Actually browsing to another project during Step 1 advances naturally to Step 2.
  if(active&&index===1)show(2);
 };
 const localeChange=()=>{if(active)paintCopy();};
 window.addEventListener('keydown',keydown);
 window.addEventListener('orbita-cabin-tour-request',request);
 window.addEventListener('orbita-camera-mode',mode);
 window.addEventListener('orbita-project-step',projectStep);
 window.addEventListener('orbita-deck-browsed',projectStep);
 window.addEventListener('orbita-locale-change',localeChange);

 const ray=new THREE.Raycaster();ray.layers.set(1);
 const pointer=new THREE.Vector2(),anchor=new THREE.Vector3(),tmp=new THREE.Vector3(),eye=new THREE.Vector3(),targetCenter=new THREE.Vector3();
 function activeHit(event,camera,canvas){
  const r=canvas.getBoundingClientRect();
  pointer.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects([...buttons,face],false).find(item=>item.object.visible);
  return hit||null;
 }
 function click(event,camera,canvas){
  if(!active)return false;
  const hit=activeHit(event,camera,canvas);
  if(!hit)return false;
  // Consumes even empty glass so a click can NEVER leak to the island behind it.
  event.preventDefault();event.stopImmediatePropagation();
  hit.object.userData.tourAction?.();
  return true;
 }
 function hover(event,camera,canvas){
  if(!active)return null;
  const hit=activeHit(event,camera,canvas);
  hoveredBtn=hit?.object?.userData?.tourAction?hit.object:null;
  return hit?(hoveredBtn?'button':'surface'):null;
 }
 function frame(camera,w,h,complete){
  if(dead)return;
  view=[camera,w,h,complete];
  if(complete&&!started){
   started=true;let seen=false;
   try{seen=sessionStorage.getItem('menniverse-context-tour-v5')==='seen';}catch{}
   if(!seen)show(0);
  }
  if(!active)return;
  const now=performance.now();
  const dt=lastTick?Math.min(.05,Math.max(0,(now-lastTick)/1000)):.016;
  lastTick=now;
  const rm=reduced();
  reveal=rm?1:Math.min(1,reveal+(1-reveal)*(1-Math.exp(-11*dt)));
  material.uniforms.uReveal.value=reveal;
  material.uniforms.uTime.value=rm?0:now*.001;
  spine.material.opacity=spine.userData.baseOpacity*reveal;
  rule.material.opacity=rule.userData.baseOpacity*reveal;
  for(const d of dots)d.material.opacity=d.userData.baseOpacity*reveal;
  for(const rec of btnRecords){
   const over=hoveredBtn===rec.mesh;
   rec.mesh.material.opacity=(over?(rec.primary?.36:.17):(rec.primary?.16:.05))*reveal;
   rec.edge.material.opacity=(over?1:(rec.primary?.88:.26))*reveal;
   rec.copy.material.opacity=reveal;
  }
  kicker.material.opacity=title.material.opacity=body.material.opacity=cue.material.opacity=reveal;
  leaderMaterial.opacity=.68*reveal;

  root.traverse(o=>{o.matrixAutoUpdate=true;o.matrixWorldAutoUpdate=true;o.layers.set(1);});
  const row=focus===2?[keys[7],keys[8]]:focus===3?[keys[11],keys[12]]:[keys[2],keys[3]];
  anchor.set(0,0,0);let count=0;
  for(const k of row){if(!k)continue;k.updateWorldMatrix(true,false);anchor.add(k.getWorldPosition(tmp));count++;}
  if(count)anchor.multiplyScalar(1/count);
  parent.worldToLocal(anchor);
  // Floated directly beside/below the active physical key row, lifted slightly forward
  // on entry so cockpit bezel hardware never clips typography and screens stay clear.
  const lift=(1-reveal)*.008;
  root.position.copy(anchor);root.position.y-=.033+lift;root.position.z+=.185;
  root.scale.setScalar(.86+reveal*.04);
  camera.getWorldPosition(eye);root.lookAt(eye);root.updateMatrixWorld(true);

  const currentRow=focus===2?keys.slice(6,10):focus===3?keys.slice(10,14):keys.slice(0,6);
  const pulse=rm?1:1+.048*Math.sin(now*.0055);
  const visibleTargets=[];
  for(const hItem of highlights){
   hItem.line.matrixAutoUpdate=true;hItem.line.matrixWorldAutoUpdate=true;
   const on=currentRow.includes(hItem.key)&&steps[index].actions.includes(hItem.key.userData.hx9CabinAction);
   hItem.line.visible=on;
   if(on){
    hItem.line.scale.setScalar(pulse);
    hItem.mat.opacity=(.78+.22*(rm?1:.5+.5*Math.sin(now*.0055)))*reveal;
    hItem.key.geometry.boundingBox.getCenter(targetCenter);
    targetCenter.y-=hItem.halfH*pulse;
    targetCenter.z=hItem.key.geometry.boundingBox.max.z+.002;
    targetCenter.applyMatrix4(hItem.key.matrixWorld);
    root.worldToLocal(targetCenter);
    visibleTargets.push(targetCenter.clone());
   }
  }
  visibleTargets.sort((a,b)=>a.x-b.x);
  const points=[];
  const edgeY=H/2-.001;
  for(const p of visibleTargets){
   const originX=THREE.MathUtils.clamp(p.x,-W/2+.042,W/2-.042);
   const midY=edgeY+(p.y-edgeY)*.45;
   const midZ=p.z*.45;
   points.push(
    new THREE.Vector3(originX,edgeY,.002),new THREE.Vector3(originX,midY,midZ),
    new THREE.Vector3(originX,midY,midZ),new THREE.Vector3(p.x,midY,midZ),
    new THREE.Vector3(p.x,midY,midZ),new THREE.Vector3(p.x,p.y,p.z)
   );
  }
  leaderGeometry.setFromPoints(points);

  const corners=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(root.matrixWorld));
  window.__orbitaCabinGuideExtent=corners.map(v=>v.toArray());
  if(window.__orbitaProbe)window.__orbitaKeyTour={
   active,focus,step:index,total:3,worldSpace:true,
   bounds:corners.map(v=>{v.project(camera);return{x:v.x,y:v.y};}),
   buttons:buttons.map(b=>{const v=b.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};}),
   body:(()=>{const v=root.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};})(),
   actions:steps[index].actions,
   highlightCount:visibleTargets.length,
   projectDisplayUntouched:true,
  };
 }
 return{
  frame,click,hover,
  get active(){return active;},
  stop,
  dispose(){
   dead=true;stop();
   window.removeEventListener('keydown',keydown);
   window.removeEventListener('orbita-cabin-tour-request',request);
   window.removeEventListener('orbita-camera-mode',mode);
   window.removeEventListener('orbita-project-step',projectStep);
   window.removeEventListener('orbita-deck-browsed',projectStep);
   window.removeEventListener('orbita-locale-change',localeChange);
   nav.remove();parent.remove(root);
   for(const hItem of highlights)hItem.key.remove(hItem.line);
   for(const t of texts)t.dispose();
   for(const g of geometries)g.dispose();
   for(const m of materials)m.dispose();
  }
 };
}
