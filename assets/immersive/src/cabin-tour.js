import * as THREE from 'three';
import {Text} from 'ship/spatialText';

// The explanation is real scene text. Only the navigation controls use native
// buttons, for keyboard/touch access. No screenshot, canvas label or flat HUD.
export function createCabinTour(parent, keys, strip){
 const steps=[
  [1,'01 · CÁ NHÂN','Mở màn hình bên trái để xem thông tin, vai trò và quá trình làm việc.','01 · PROFILE','Focus the left display: background, roles and working process.'],
  [2,'02 · TÁC PHẨM','Mở màn hình giữa. Chọn vai trò, duyệt dự án và bấm phát để xem phim.','02 · WORK','Focus the centre display. Choose a role, browse projects and click to play.'],
  [3,'03 · HỒ SƠ DỰ ÁN','Mở màn hình bên phải: vai trò, đóng góp và tư liệu của dự án đang chọn.','03 · DOSSIER','Focus the right display: role, contributions and sources for this project.'],
  [0,'‹ · DỰ ÁN TRƯỚC','Chuyển về dự án trước trong danh sách của vai trò đang xem.','‹ · PREVIOUS PROJECT','Go to the previous project in the current audience list.'],
  [5,'› · DỰ ÁN TIẾP','Chuyển sang dự án tiếp theo. Không đổi vai trò đang chọn.','› · NEXT PROJECT','Go to the next project without changing the selected audience.'],
  [4,'ĐẢO · KHÁM PHÁ TỰ DO','Vào đảo khi đã sẵn sàng. Bạn có thể tiếp tục xem hồ sơ trong lúc đảo chuẩn bị.','ISLAND · EXPLORE','Enter the island when ready. Keep exploring the cockpit while it prepares.'],
  [6,'‹ · LÙI DỰ ÁN','Nút lùi ngay dưới màn cá nhân, cùng chức năng với nút lùi ở màn giữa.','‹ · PREVIOUS PROJECT','A nearby shortcut below the profile display: previous project.'],
  [7,'02 · VỀ TÁC PHẨM','Từ màn cá nhân, đưa góc nhìn trở lại màn tác phẩm ở giữa.','02 · BACK TO WORK','Return from the profile display to the central work display.'],
  [8,'03 · ĐỌC HỒ SƠ','Từ màn cá nhân, chuyển thẳng sang hồ sơ của dự án đang chọn.','03 · OPEN DOSSIER','Jump from the profile to the selected project dossier.'],
  [9,'› · TIẾP DỰ ÁN','Nút tiếp ngay dưới màn cá nhân. Dự án ở cả ba màn được đồng bộ.','› · NEXT PROJECT','Next-project shortcut below the profile. All three displays stay in sync.'],
  [10,'‹ · LÙI DỰ ÁN','Duyệt về dự án trước mà không cần trở về màn giữa.','‹ · PREVIOUS PROJECT','Browse the previous project directly from the dossier display.'],
  [11,'01 · VỀ CÁ NHÂN','Từ hồ sơ dự án, chuyển về màn thông tin cá nhân bên trái.','01 · BACK TO PROFILE','Return from the dossier to the profile display on the left.'],
  [12,'02 · VỀ TÁC PHẨM','Từ hồ sơ dự án, trở về màn tác phẩm để xem ảnh, phim hoặc bản chơi thử.','02 · BACK TO WORK','Return to the central display for images, films or playable work.'],
  [13,'› · TIẾP DỰ ÁN','Duyệt dự án kế tiếp ngay từ màn hồ sơ bên phải.','› · NEXT PROJECT','Browse the next project directly from the right-hand dossier.'],
  [-1,'TIẾN ĐỘ ĐẢO','Phần trăm là tiến độ tải thật. Đủ 100% thì nút ĐẢO mới đưa bạn vào khám phá.','ISLAND READINESS','This is real loading progress. At 100%, the ISLAND key can take you there.'],
 ];
 const root=new THREE.Group();root.name='cabin-key-tour';parent.add(root);root.visible=false;
 const mats=[],geometries=[],texts=[];
 const plane=(color,opacity,order)=>{const g=new THREE.PlaneGeometry(1,1),m=new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});const mesh=new THREE.Mesh(g,m);mesh.renderOrder=order;mesh.layers.set(1);root.add(mesh);mats.push(m);geometries.push(g);return mesh;};
 const shades=Array.from({length:4},()=>plane(0x000409,.82,2000));
 const card=plane(0x071522,1,2002),accent=plane(0x86edda,1,2003);
 const makeText=(color)=>{const t=new Text();t.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;t.color=color;t.anchorX='left';t.anchorY='top';t.material.depthTest=false;t.material.depthWrite=false;t.material.toneMapped=false;t.renderOrder=2004;t.layers.set(1);root.add(t);texts.push(t);return t;};
 const heading=makeText(0x93f5df),body=makeText(0xf3f8ff),counter=makeText(0x9eafbf);
 const lineGeo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]);
 const lineMat=new THREE.LineBasicMaterial({color:0x93f5df,depthTest:false,depthWrite:false,transparent:true,opacity:.9});
 const line=new THREE.Line(lineGeo,lineMat);line.layers.set(1);line.renderOrder=2001;root.add(line);mats.push(lineMat);geometries.push(lineGeo);
 const style=document.createElement('style');style.textContent='html[data-cabin-tour] .hx9-spatial-deck{visibility:hidden!important}html[data-cabin-tour] .hx9-spatial-deck,html[data-cabin-tour] .hx9-spatial-deck *{pointer-events:none!important}';document.head.append(style);
 const nav=document.createElement('nav');nav.className='cabin-tour-controls';nav.setAttribute('aria-label','Hướng dẫn các nút / Control tour');nav.setAttribute('role','dialog');nav.setAttribute('aria-modal','true');
 nav.style.cssText='position:fixed;z-index:2147483000;display:none;gap:8px;padding:9px;background:#071522;border:1px solid #7996a8;border-radius:8px;box-shadow:0 6px 24px #0008;font:14px "Be Vietnam Pro",sans-serif;pointer-events:auto;max-width:calc(100vw - 24px);box-sizing:border-box';
 const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.type='button';b.style.cssText='border:1px solid #6a8597;border-radius:5px;padding:9px 12px;background:#172d3c;color:#f5fbff;cursor:pointer;font:inherit;min-height:38px';b.onclick=fn;nav.append(b);return b;};
 const announcement=document.createElement('span');announcement.setAttribute('aria-live','polite');announcement.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';nav.append(announcement);
 const previous=button('←',()=>show(index-1)),next=button('Tiếp →',()=>show(index+1)),skip=button('Bỏ qua',()=>stop(true));
 previous.setAttribute('aria-label','Bước trước / Previous step');
 nav.addEventListener('keydown',e=>{if(e.code==='Tab'){const buttons=[previous,next,skip].filter(b=>!b.disabled),at=buttons.indexOf(document.activeElement);e.preventDefault();buttons[(at+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}e.stopPropagation();});
 nav.addEventListener('click',e=>e.stopPropagation());document.body.append(nav);
 let index=0,active=false,started=false,dead=false,view=null;
 const en=()=>{try{return (new URLSearchParams(location.search).get('lang')||localStorage.getItem('menniverse.cockpit.locale'))==='en';}catch{return false;}};
 const dispatch=()=>window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:active&&steps[index][0]>=0?[keys[steps[index][0]]?.userData.hx9CabinAction]:[]}));
 function show(i){
  if(i>=steps.length){stop(true);return;}index=Math.max(0,i);active=true;document.documentElement.dataset.cabinTour='active';root.visible=true;nav.style.display='flex';
  const s=steps[index],english=en();heading.text=s[english?3:1];body.text=s[english?4:2];counter.text=String(index+1).padStart(2,'0')+' / '+steps.length;
  previous.disabled=index===0;next.textContent=index===steps.length-1?(english?'Done ✓':'Xong ✓'):(english?'Next →':'Tiếp →');skip.textContent=english?'Skip':'Bỏ qua';
  announcement.textContent=heading.text+'. '+body.text;nav.dataset.step=String(index);for(const t of texts)t.sync();dispatch();if(view)frame(...view);
 }
 function stop(remember=false){active=false;if(window.__orbitaKeyTour)window.__orbitaKeyTour.active=false;delete document.documentElement.dataset.cabinTour;root.visible=false;nav.style.display='none';dispatch();if(remember)try{sessionStorage.setItem('menniverse-key-tour-v3','seen');}catch{}}
 const request=()=>show(0),keydown=e=>{if(e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))return;if(e.code==='KeyH'&&!e.repeat)show(0);if(active&&e.code==='Escape'){e.preventDefault();stop(true);}};
 window.addEventListener('orbita-cabin-tour-request',request);window.addEventListener('keydown',keydown);
 const min=new THREE.Vector2(),max=new THREE.Vector2(),box=new THREE.Box3();
 const corners=Array.from({length:8},()=>new THREE.Vector3());
 function frame(camera,w,h,introComplete){
  if(dead)return;view=[camera,w,h,introComplete];
  if(introComplete&&!started){started=true;let seen=false;try{seen=sessionStorage.getItem('menniverse-key-tour-v3')==='seen';}catch{}if(!seen)show(0);}
  if(!active)return;
  // The GLB preparation freezes original static transforms. Tour geometry
  // is dynamic and must opt back in after that one-time preparation.
  root.traverse(o=>{o.matrixAutoUpdate=true;o.matrixWorldAutoUpdate=true;});
  parent.updateWorldMatrix(true,false);camera.updateMatrixWorld();root.matrix.copy(parent.matrixWorld).invert().multiply(camera.matrixWorld);root.matrix.decompose(root.position,root.quaternion,root.scale);root.updateMatrixWorld(true);
  const depth=.12;camera.getViewBounds(depth,min,max);const sx=(max.x-min.x)/w,sy=(max.y-min.y)/h;
  const point=(x,y,z=depth)=>new THREE.Vector3(min.x+x*sx,max.y-y*sy,-z);
  const rect=(mesh,x,y,width,height,z=depth)=>{mesh.position.copy(point(x+width/2,y+height/2,z));mesh.scale.set(width*sx,height*sy,1);};
  const target=steps[index][0]<0?strip:keys[steps[index][0]];
  let left=w/2-14,right=w/2+14,top=h*.65-10,bottom=top+20;
  if(target?.geometry){
   target.geometry.computeBoundingBox();box.copy(target.geometry.boundingBox);target.updateWorldMatrix(true,false);
   let n=0;for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners[n++].set(x,y,z).applyMatrix4(target.matrixWorld).project(camera);
   left=Math.min(...corners.map(p=>(p.x+1)*w/2))-9;right=Math.max(...corners.map(p=>(p.x+1)*w/2))+9;
   top=Math.min(...corners.map(p=>(1-p.y)*h/2))-9;bottom=Math.max(...corners.map(p=>(1-p.y)*h/2))+9;
  }
  if(steps[index][0]<0)bottom+=26; // include the progress label below the strip
  left=THREE.MathUtils.clamp(left,0,w);right=THREE.MathUtils.clamp(right,left,w);top=THREE.MathUtils.clamp(top,0,h);bottom=THREE.MathUtils.clamp(bottom,top,h);
  rect(shades[0],0,0,w,top);rect(shades[1],0,bottom,w,h-bottom);rect(shades[2],0,top,left,bottom-top);rect(shades[3],right,top,w-right,bottom-top);
  // Callout follows this key, flips above/below it, and is clamped to viewport.
  const cw=Math.min(360,w-24),ch=Math.min(154,h*.36),cx=THREE.MathUtils.clamp((left+right-cw)/2,12,w-cw-12);
  const cy=top>ch+98?Math.max(12,top-ch-86):Math.min(h-ch-76,bottom+22);
  rect(card,cx,cy,cw,ch,.119);rect(accent,cx,cy,3,ch,.118);
  const place=(t,x,y,size,width)=>{t.position.copy(point(x,y,.117));t.fontSize=size*sy;t.maxWidth=width*sx;t.lineHeight=1.35;if(t.userData.tourSize!==size*sy){t.userData.tourSize=size*sy;t.sync();}};
  place(counter,cx+16,cy+12,11,cw-32);place(heading,cx+16,cy+33,15,cw-32);place(body,cx+16,cy+62,14,cw-32);
  const p1=point((left+right)/2,cy<top?top:bottom,.118),p2=point(THREE.MathUtils.clamp((left+right)/2,cx+12,cx+cw-12),cy<top?cy+ch:cy,.118);
  line.geometry.setFromPoints([p1,p2]);
  if(!nav.matches(':hover')&&!nav.contains(document.activeElement)){nav.style.left=Math.round(Math.max(12,Math.min(w-300,cx)))+'px';nav.style.top=Math.round(Math.min(h-62,cy+ch+7))+'px';}
  root.updateMatrixWorld(true);
  if(window.__orbitaProbe)window.__orbitaKeyTour={step:index,total:steps.length,key:steps[index][0],hole:{left,right,top,bottom},card:{x:cx,y:cy,width:cw,height:ch},active};
 }
 return {frame,get active(){return active;},stop,dispose(){dead=true;stop();window.removeEventListener('orbita-cabin-tour-request',request);window.removeEventListener('keydown',keydown);nav.remove();style.remove();parent.remove(root);for(const t of texts)t.dispose();for(const g of geometries)g.dispose();for(const m of mats)m.dispose();}};
}
