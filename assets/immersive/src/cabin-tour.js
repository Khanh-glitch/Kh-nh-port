import * as THREE from 'three';
import {Text} from 'ship/spatialText';

// Contextual holographic annotation, beside the physical action — not another
// monitor above the windshield. All input on its surface is owned here.
export function createCabinTour(parent,keys,strip){
 const steps=[
  {actions:[2,0,3],title:['Chọn góc nhìn','Choose a display'],body:['01 Cá nhân · 02 Tác phẩm · 03 Hồ sơ','01 Profile · 02 Work · 03 Dossier']},
  {actions:['previous','next'],title:['Khám phá tác phẩm','Explore the work'],body:['Chạm ‹ / › đang được khoanh sáng để đổi dự án.','Use the outlined ‹ / › keys to browse projects.']},
  {actions:['island'],title:['Một thế giới để khám phá','An optional world to explore'],body:['ĐẢO là chuyến đi thêm. Hồ sơ luôn có ở cockpit.','ISLAND is optional. Your portfolio stays here.']},
 ];
 const root=new THREE.Group();root.name='cabin-context-guide';root.userData.hx9Dynamic=true;root.visible=false;parent.add(root);
 const geometries=[],materials=[],texts=[],buttons=[],highlights=[];
 const W=.40,H=.097;
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 vUv;void main(){vec2 e=min(vUv,1.-vUv);float a=smoothstep(0.,.07,e.x)*smoothstep(0.,.10,e.y);gl_FragColor=vec4(.016,.038,.054,a*.94);}'
 });materials.push(material);
 const face=new THREE.Mesh(new THREE.PlaneGeometry(W,H),material);face.userData.hx9Dynamic=true;face.renderOrder=20;geometries.push(face.geometry);root.add(face);
 const plane=(w,h,x,y,z,color,opacity=1)=>{
  const g=new THREE.PlaneGeometry(w,h),m=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.userData.hx9Dynamic=true;o.renderOrder=21;root.add(o);geometries.push(g);materials.push(m);return o;
 };
 plane(.0015,.058,-.181,.006,.001,0x91f3d8,.85);
 const text=(copy,size,x,y,width,color=0xe8f8fc)=>{
  const t=new Text();t.text=copy;t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;t.fontSize=size;t.maxWidth=width;t.anchorX='left';t.anchorY='top';t.lineHeight=1.2;t.color=color;t.position.set(x,y,.003);t.material.depthTest=true;t.material.depthWrite=false;t.material.toneMapped=false;t.userData.hx9Dynamic=true;t.renderOrder=22;root.add(t);texts.push(t);t.sync();return t;
 };
 const title=text('',.015,-.168,.034,.335),body=text('',.0105,-.168,.011,.335,0xbad4dd);
 let active=false,started=false,dead=false,index=0,focus=0,view=null;
 const english=()=>{try{return(new URLSearchParams(location.search).get('lang')||localStorage.getItem('menniverse.cockpit.locale'))==='en';}catch{return false;}};
 const nav=document.createElement('nav');nav.className='cabin-tour-controls';nav.setAttribute('aria-label','Cockpit guide');nav.style.cssText='position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);display:none';
 const live=document.createElement('span');live.setAttribute('aria-live','polite');nav.append(live);document.body.append(nav);
 const button=(label,x,fn)=>{
  const mesh=plane(.105,.024,x,-.032,.002,0x91f3d8,.055);mesh.userData.tourAction=fn;buttons.push(mesh);
  const copy=text(label,.010,x-.048,-.025,.096,0x91f3d8);copy.anchorY='middle';copy.sync();
  const a=document.createElement('button');a.textContent=label;a.type='button';a.onclick=fn;nav.append(a);return{mesh,copy,a};
 };
 const previous=button('‹',-.128,()=>show(index-1)),next=button('Tiếp ›',0,()=>show(index+1)),skip=button('Bỏ qua',.128,()=>stop(true));
 // Fine corner brackets outline the exact existing keycaps, not their general
 // area. Only the primary row is annotated; duplicate controls stay quiet.
 for(const key of keys){
  key.geometry.computeBoundingBox();const b=key.geometry.boundingBox,w=(b.max.x-b.min.x)*1.5,h=(b.max.y-b.min.y)*1.9,z=b.max.z+.0013;
  const positions=[],x=w/2,y=h/2,l=Math.min(w,h)*.36;
  for(const sx of [-1,1])for(const sy of [-1,1])positions.push(sx*x,sy*y,z,sx*(x-l),sy*y,z,sx*x,sy*y,z,sx*x,sy*(y-l),z);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const m=new THREE.LineBasicMaterial({color:key.userData.hx9CabinAction==='island'?0xffd18e:0x9effe2,transparent:true,opacity:1,toneMapped:false});
  const line=new THREE.LineSegments(g,m);line.userData.hx9Dynamic=true;line.layers.set(1);line.visible=false;key.add(line);geometries.push(g);materials.push(m);highlights.push({key,line});
 }
 const leaderGeometry=new THREE.BufferGeometry(),leaderMaterial=new THREE.LineBasicMaterial({color:0x9affdf,transparent:true,opacity:.65,toneMapped:false});const leader=new THREE.LineSegments(leaderGeometry,leaderMaterial);leader.layers.set(1);leader.userData.hx9Dynamic=true;leader.renderOrder=19;root.add(leader);geometries.push(leaderGeometry);materials.push(leaderMaterial);
 const dispatch=()=>window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:active?steps[index].actions:[]}));
 function show(n){if(dead)return;if(n===2)window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'}));if(n>=steps.length){stop(true);return;}index=Math.max(0,n);active=true;root.visible=true;nav.style.display='block';document.documentElement.dataset.cabinTour='context';const e=english()?1:0;title.text=`0${index+1} / ${steps[index].title[e]}`;body.text=steps[index].body[e];next.copy.text=index===2?(e?'Done ✓':'Xong ✓'):(e?'Next ›':'Tiếp ›');skip.copy.text=e?'Skip':'Bỏ qua';previous.a.disabled=index===0;next.a.textContent=next.copy.text;skip.a.textContent=skip.copy.text;live.textContent=title.text+'. '+body.text;for(const t of texts)t.sync();dispatch();if(view)frame(...view);}
 function stop(remember=false){active=false;root.visible=false;nav.style.display='none';delete document.documentElement.dataset.cabinTour;for(const h of highlights)h.line.visible=false;window.__orbitaCabinGuideExtent=null;dispatch();if(window.__orbitaKeyTour)window.__orbitaKeyTour.active=false;if(remember)try{sessionStorage.setItem('menniverse-context-tour-v5','seen');}catch{}}
 const keydown=e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))return;if(e.code==='KeyH')show(0);else if(active&&e.code==='Escape')stop(true);else if(active&&e.code==='KeyN'){e.preventDefault();show(index+1);}};
 const request=()=>show(0),mode=e=>{if([0,2,3].includes(e.detail))focus=e.detail;else focus=0;};
 window.addEventListener('keydown',keydown);window.addEventListener('orbita-cabin-tour-request',request);window.addEventListener('orbita-camera-mode',mode);
 const ray=new THREE.Raycaster();ray.layers.set(1);const pointer=new THREE.Vector2(),anchor=new THREE.Vector3(),tmp=new THREE.Vector3(),eye=new THREE.Vector3();
 function click(event,camera,canvas){
  if(!active)return false;const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects([...buttons,face],false)[0];if(!hit)return false;
  // Consumes even empty glass. A click can NEVER reach the island behind it.
  event.preventDefault();event.stopImmediatePropagation();hit.object.userData.tourAction?.();return true;
 }
 function hover(event,camera,canvas){
  if(!active)return null;const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects([...buttons,face],false)[0];
  for(const b of buttons)b.material.opacity=hit?.object===b ? .22 : .055;
  return hit?(hit.object.userData.tourAction?'button':'surface'):null;
 }
 function frame(camera,w,h,complete){
  if(dead)return;view=[camera,w,h,complete];if(complete&&!started){started=true;let seen=false;try{seen=sessionStorage.getItem('menniverse-context-tour-v5')==='seen';}catch{}if(!seen)show(0);}if(!active)return;
  root.traverse(o=>{o.matrixAutoUpdate=true;o.matrixWorldAutoUpdate=true;o.layers.set(1);});
  const row=focus===2?[keys[7],keys[8]]:focus===3?[keys[11],keys[12]]:[keys[2],keys[3]];anchor.set(0,0,0);
  for(const k of row){k.updateWorldMatrix(true,false);anchor.add(k.getWorldPosition(tmp));}anchor.multiplyScalar(.5);parent.worldToLocal(anchor);
  // Suspended directly above the key row, lifted in front of the bezel so
  // cabin fixtures cannot cut through type. The three glass screens stay live.
  root.position.copy(anchor);root.position.y-=.030;root.position.z+=.18;root.scale.setScalar(.90);
  camera.getWorldPosition(eye);root.lookAt(eye);root.updateMatrixWorld(true);
  const currentRow=focus===2?keys.slice(6,10):focus===3?keys.slice(10,14):keys.slice(0,6);
  for(const h of highlights){h.line.matrixAutoUpdate=true;h.line.matrixWorldAutoUpdate=true;h.line.visible=currentRow.includes(h.key)&&steps[index].actions.includes(h.key.userData.hx9CabinAction);}
  const points=[];for(const h of highlights)if(h.line.visible){const p=h.key.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(h.key.matrixWorld);root.worldToLocal(p);points.push(new THREE.Vector3(0,H/2,.002),new THREE.Vector3(p.x,p.y,p.z));}leaderGeometry.setFromPoints(points);
  const corners=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(([x,y])=>new THREE.Vector3(x,y,0).applyMatrix4(root.matrixWorld));
  window.__orbitaCabinGuideExtent=corners.map(v=>v.toArray());
  if(window.__orbitaProbe)window.__orbitaKeyTour={active,focus,step:index,total:3,worldSpace:true,bounds:corners.map(v=>{v.project(camera);return{x:v.x,y:v.y};}),buttons:buttons.map(b=>{const v=b.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};}),body:(()=>{const v=root.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};})(),actions:steps[index].actions,highlightCount:highlights.filter(h=>h.line.visible).length,projectDisplayUntouched:true};
 }
 return{frame,click,hover,get active(){return active;},stop,dispose(){dead=true;stop();window.removeEventListener('keydown',keydown);window.removeEventListener('orbita-cabin-tour-request',request);window.removeEventListener('orbita-camera-mode',mode);nav.remove();parent.remove(root);for(const h of highlights)h.key.remove(h.line);for(const t of texts)t.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
