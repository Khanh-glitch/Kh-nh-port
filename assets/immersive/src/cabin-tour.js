import * as THREE from 'three';
import {Text} from 'ship/spatialText';

// A real instrument floating in the cabin. No frustum-sized sheets, screen
// masking, or camera-locked canvas. Architecture lighting supplies the focus.
export function createCabinTour(parent,keys,strip){
 const steps=[
  {actions:[2,0,3],target:strip,title:['BA MÀN HÌNH · MỘT HỒ SƠ','THREE DISPLAYS · ONE STORY'],body:['01 Cá nhân · 02 Tác phẩm · 03 Hồ sơ. Chạm phím để đổi góc nhìn; dự án luôn hoạt động.','01 Profile · 02 Work · 03 Dossier. Choose a physical key to focus a display; your project stays live.']},
  {actions:['previous','next'],target:strip,title:['DUYỆT DỰ ÁN · XEM TÁC PHẨM','BROWSE PROJECTS · EXPLORE WORK'],body:['‹ / › đổi dự án · chọn vai trò ở màn giữa để lọc. Phim phát bằng nút ▶ của trình phát.','‹ / › browse projects. The centre display selects an audience. For films, use the player’s own Play control.']},
  {actions:['island'],target:strip,title:['ĐẢO · CHUYẾN KHÁM PHÁ THÊM','THE ISLAND · KEEP EXPLORING'],body:['Thanh vàng là tiến độ tải thật. Đủ 100%, chọn ĐẢO để vào. Toàn bộ hồ sơ đã có ở cockpit.','The gold strip shows real loading progress. At 100%, choose ISLAND. The complete portfolio is already here.']},
 ];
 const root=new THREE.Group();root.name='cabin-floating-guide';root.userData.hx9Dynamic=true;root.visible=false;parent.add(root);
 const geometries=[],materials=[],texts=[],buttons=[];
 const box=(w,h,d,color,x=0,y=0,z=0,lit=false)=>{
  const geo=new THREE.BoxGeometry(w,h,d),mat=lit?new THREE.MeshBasicMaterial({color,toneMapped:false}):new THREE.MeshStandardMaterial({color,metalness:.65,roughness:.34,emissive:0x07121d,emissiveIntensity:.45});
  const mesh=new THREE.Mesh(geo,mat);mesh.position.set(x,y,z);root.add(mesh);geometries.push(geo);materials.push(mat);return mesh;
 };
 // Solid rear casing, raised trim, recessed luminous face: depth is visible
 // when the pilot moves. Text and controls all participate in scene depth.
 box(.62,.205,.019,0x223546,0,0,-.009);
 box(.606,.191,.008,0x87b5c7,0,0,.003);
 box(.594,.179,.008,0x091622,0,0,.009,true);
 box(.003,.15,.004,0x88f5d4,-.284,0,.015,true);
 const make=(copy,size,x,y,width,color=0xeefaff)=>{
  const t=new Text();t.text=copy;t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;t.fontSize=size;t.maxWidth=width;t.lineHeight=1.3;t.anchorX='left';t.anchorY='top';t.color=color;t.position.set(x,y,.017);t.material.depthTest=true;t.material.depthWrite=false;t.material.toneMapped=false;root.add(t);texts.push(t);t.sync();return t;
 };
 const counter=make('',.009,-.268,.075,.53,0x8bb2c6),heading=make('',.022,-.268,.054,.535,0x9cf5dd),body=make('',.019,-.268,.025,.534);
 const en=()=>{try{return(new URLSearchParams(location.search).get('lang')||localStorage.getItem('menniverse.cockpit.locale'))==='en';}catch{return false;}};
 let index=0,active=false,started=false,dead=false,view=null;
 const nav=document.createElement('nav');nav.className='cabin-tour-controls';nav.setAttribute('aria-label','Hướng dẫn cockpit / Cockpit guide');
 // Accessibility mirror only. The visible buttons are raycast 3D keys.
 nav.style.cssText='position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);display:none';
 const live=document.createElement('span');live.setAttribute('aria-live','polite');nav.append(live);
 const addButton=(copy,x,fn)=>{
  const cap=box(.14,.025,.007,0x214451,x,-.068,.019,true);cap.userData.tourAction=fn;buttons.push(cap);
  const label=make(copy,.013,x-.06,-.068,.13);label.position.z=.024;label.anchorY='middle';label.sync();
  const accessible=document.createElement('button');accessible.type='button';accessible.textContent=copy;accessible.onclick=fn;nav.append(accessible);return {label,accessible,cap};
 };
 const previous=addButton('←',-.19,()=>show(index-1)),next=addButton('Tiếp →',0,()=>show(index+1)),skip=addButton('Bỏ qua',.19,()=>stop(true));document.body.append(nav);
 const dispatch=()=>window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:active?steps[index].actions:[]}));
 function show(i){
  if(dead)return;if(i>=steps.length){stop(true);return;}index=Math.max(0,i);active=true;root.visible=true;nav.style.display='block';document.documentElement.dataset.cabinTour='instrument';
  const s=steps[index],english=en()?1:0;heading.text=s.title[english];body.text=s.body[english];counter.text=`MENNIVERSE / ${index+1} — ${steps.length}`;
  next.label.text=index===steps.length-1?(english?'Done ✓':'Xong ✓'):(english?'Next →':'Tiếp →');skip.label.text=english?'Skip':'Bỏ qua';previous.accessible.disabled=index===0;next.accessible.textContent=next.label.text;skip.accessible.textContent=skip.label.text;live.textContent=heading.text+'. '+body.text;
  for(const t of texts)t.sync();dispatch();if(view)frame(...view);
 }
 function stop(remember=false){active=false;root.visible=false;nav.style.display='none';delete document.documentElement.dataset.cabinTour;dispatch();if(window.__orbitaKeyTour)window.__orbitaKeyTour.active=false;if(remember)try{sessionStorage.setItem('menniverse-cabin-instrument-v4','seen');}catch{}}
 const keydown=e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))return;if(e.code==='KeyH')show(0);else if(active&&e.code==='Escape')stop(true);else if(active&&e.code==='KeyN'){e.preventDefault();show(index+1);}};
 const request=()=>show(0);window.addEventListener('keydown',keydown);window.addEventListener('orbita-cabin-tour-request',request);
 const position=new THREE.Vector3(),anchor=new THREE.Vector3(),localCamera=new THREE.Vector3();
 const ray=new THREE.Raycaster();ray.layers.set(1);const pointer=new THREE.Vector2();
 function click(event,camera,canvas){
  if(!active)return false;
  const rect=canvas.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(buttons,false)[0];if(!hit)return false;hit.object.userData.tourAction();return true;
 }
 function frame(camera,w,h,introComplete){
  if(dead)return;view=[camera,w,h,introComplete];
  if(introComplete&&!started){started=true;let seen=false;try{seen=sessionStorage.getItem('menniverse-cabin-instrument-v4')==='seen';}catch{}if(!seen)show(0);}
  if(!active)return;
  root.traverse(o=>{o.matrixAutoUpdate=true;o.matrixWorldAutoUpdate=true;o.layers.set(1);});
  const target=steps[index].target;if(!target)return;
  target.updateWorldMatrix(true,false);target.getWorldPosition(anchor);parent.worldToLocal(anchor);
  // Use cabin geometry as the anchor, never NDC. All three positions stay
  // above the glass/screens rather than replacing the project displays.
  position.copy(anchor);position.y+=.125;position.z-=.12;
  root.position.copy(position);root.scale.setScalar(.90);
  camera.getWorldPosition(localCamera);parent.worldToLocal(localCamera);
  // Look toward the pilot from this instrument, retaining real perspective.
  root.lookAt(parent.localToWorld(localCamera.clone()));root.updateMatrixWorld(true);
  if(window.__orbitaProbe){
   const bounds=[[-.31,-.103],[.31,.103]].map(([x,y])=>{const v=new THREE.Vector3(x,y,0).applyMatrix4(root.matrixWorld).project(camera);return{x:v.x,y:v.y};});
   window.__orbitaKeyTour={active,step:index,total:steps.length,worldSpace:true,bounds,buttons:buttons.map(b=>{const v=b.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};}),actions:steps[index].actions,projectDisplayUntouched:true};
  }
 }
 return {frame,click,get active(){return active;},stop,dispose(){dead=true;stop();window.removeEventListener('keydown',keydown);window.removeEventListener('orbita-cabin-tour-request',request);nav.remove();parent.remove(root);for(const t of texts)t.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
