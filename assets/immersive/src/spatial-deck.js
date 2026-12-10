import * as THREE from 'three';
import {file,localWork,projectStage,categories} from './recruiter-catalog.js';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js';
import {language,say} from './deck-locale.js';
import {matrixForQuad} from './spatial-projection.js?v=1210-spatial1';

// The live WebGL camera projects the original physical glass, not a second
// camera, 2D canvas, captured screenshot, or independent scene.
const indexes=[2,0,3];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(text,fn,cls='sd-button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const safe=url=>{try{const u=new URL(url,location.href);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
const out=(label,url)=>{const u=safe(url);if(!u)return null;const a=el('a','sd-link',label+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;};
function img(name,cls,alt=''){
 if(!name)return null;
 const n=el('img',cls);n.alt=alt;n.decoding='async';n.draggable=false;n.addEventListener('error',()=>n.remove(),{once:true});n.src=file(name);return n;
}
function append(parent,...nodes){for(const n of nodes)if(n)parent.append(n);return parent;}
function heading(text){return el('div','sd-eyebrow',text);}

export function createSpatialDeck({catalog,getWork,choose,canvas}){
 const style=el('link');style.rel='stylesheet';style.href=new URL('./spatial-deck.css?v=1210-spatial1',import.meta.url).href;
 document.head.append(style);
 const root=el('div','hx9-spatial-deck');root.hidden=true;root.setAttribute('aria-label','MENNIVERSE');
 const panels=new Map();
 for(const i of indexes){
  const p=el('section','hx9-spatial-panel sd-screen-'+i);
  p.dataset.screen=String(i);p.hidden=true;
  p.setAttribute('aria-label',i===0?'Project display':i===2?'Creator profile':'Project contributions');
  root.append(p);panels.set(i,p);
  // No flight steering, synthetic UV clicks or scroll-to-camera changes while
  // interacting with real native controls. Default scroll/touch is retained.
  for(const t of ['pointerdown','pointermove','pointerup','pointercancel','click','wheel','touchstart','touchmove','touchend'])p.addEventListener(t,e=>e.stopPropagation());
 }
 document.body.append(root);
 const left=panels.get(2),main=panels.get(0),right=panels.get(3);
 const head=el('header','sd-head'),title=el('div','sd-title'),name=el('h2'),kind=heading('');
 title.append(kind,name);
 const nav=el('div','sd-nav');
 const relative=d=>{const at=catalog.findIndex(w=>w.id===getWork()?.id);if(catalog.length)choose(catalog[(Math.max(at,0)+d+catalog.length)%catalog.length].id);};
 const prev=btn('‹',()=>relative(-1),'sd-nav-button'),next=btn('›',()=>relative(1),'sd-nav-button');
 const select=el('select','sd-select');
 select.addEventListener('change',()=>choose(select.value));
 nav.append(prev,select,next);head.append(title,nav);
 const stage=el('div','sd-stage');
 const foot=el('footer','sd-foot'),count=el('span','sd-count');
 const primary=btn('',primaryAction,'sd-button sd-primary'),details=btn('',()=>setStage(stageMode==='info'?'preview':'info'));
 const original=el('a','sd-button sd-source');original.target='_blank';original.rel='noopener noreferrer';
 foot.append(count,primary,details,original);main.append(head,stage,foot);
 let work=null,locale='',stageMode='preview',player=null,revision=0,visible=false,compact=null,dead=false;
 let readmeOpen=false,notice='';
 const dimensions=new Map(),geometryCache=new WeakMap(),lastTransforms=new Map();
 const v=new THREE.Vector3(),eye=new THREE.Vector3();
 function setSizes(isCompact){
  if(compact===isCompact)return;
  compact=isCompact;root.classList.toggle('sd-compact',compact);
  for(const [i,p] of panels){
   const wh=i===0?(compact?[672,319]:[1008,479]):[672,497];
   dimensions.set(i,wh);p.style.width=wh[0]+'px';p.style.height=wh[1]+'px';
  }
  lastTransforms.clear();
 }
 function stopPlayer(){
  if(!player)return;
  if(player.tagName==='VIDEO'){player.pause();player.removeAttribute('src');player.load();}
  else if(player.tagName==='IFRAME')player.removeAttribute('src');
  player.remove();player=null;
 }
 function sourceOf(w){return safe(w?.source)||safe(w?.target)||safe(w?.showcase);}
 function setStage(mode){
  if(dead||!work)return;
  if(mode===stageMode&&mode==='media')return;
  revision++;stopPlayer();stageMode=mode;readmeOpen=false;notice='';
  paintStage();paintControls();
 }
 function primaryAction(){
  if(!work)return;
  if(stageMode==='media'||stageMode==='info'){setStage('preview');return;}
  if(work.clip||work.editing||work.kind==='play'&&safe(work.target)){setStage('media');return;}
  if(sourceOf(work)){window.open(sourceOf(work),'_blank','noopener,noreferrer');return;}
  setStage('info');
 }
 function paintControls(){
  if(!work)return;
  const s=projectStage(work);
  kind.textContent=categories()[work.type]||s.tag;name.textContent=work.name;
  prev.setAttribute('aria-label',say('Dự án trước','Previous project'));
  next.setAttribute('aria-label',say('Dự án tiếp theo','Next project'));
  select.setAttribute('aria-label',say('Chọn dự án','Choose project'));
  select.value=work.id;
  const i=catalog.findIndex(w=>w.id===work.id)+1;
  count.textContent='02 / '+String(i).padStart(2,'0')+' · '+catalog.length;
  primary.textContent=stageMode==='media'||stageMode==='info'?say('← Tổng quan','← Overview'):
   work.editing?say('▶ Xem trailer','▶ Watch trailer'):work.kind==='play'?say('▶ Chơi thử','▶ Play demo'):work.clip?say('▶ Xem video','▶ Watch video'):sourceOf(work)?say('Mở tư liệu ↗','Open original ↗'):say('Xem hồ sơ','View dossier');
  primary.hidden=stageMode==='preview'&&!work.clip&&!work.editing&&!sourceOf(work)&&!work.image;
  details.textContent=stageMode==='info'?say('Đóng hồ sơ','Close dossier'):say('Hồ sơ','Dossier');
  details.setAttribute('aria-pressed',String(stageMode==='info'));
  const src=sourceOf(work);
  original.hidden=!src;
  if(src){original.href=src;original.textContent=work.kind==='play'?say('Mở game ↗','Open game ↗'):say('Bản gốc ↗','Original ↗');}
  else original.removeAttribute('href');
  for(const p of panels.values())p.style.setProperty('--sd-tone',work.color||'#a5d9c2');
 }
 function fillSelector(){
  select.replaceChildren();
  const groups=new Map();
  for(const item of catalog){
   const category=categories()[item.type]||say('Khác','Other');
   if(!groups.has(category)){const g=el('optgroup');g.label=category;groups.set(category,g);select.append(g);}
   const option=el('option',null,item.name);option.value=item.id;groups.get(category).append(option);
  }
 }
 function paintLeft(){
  const w=localWork(work),profile=el('div','sd-profile');
  const photo=img('portrait.webp','sd-portrait','Lê Quốc Khánh');
  const copy=el('div','sd-profile-copy');
  copy.append(heading(say('01 / NGƯỜI SÁNG TẠO','01 / CREATOR')),el('h2',null,'Lê Quốc Khánh'),
   el('p',null,say('Thiết kế trải nghiệm · Sản xuất sáng tạo','Experience design · Creative production')));
  append(profile,photo,copy);
  const project=el('div','sd-left-work');
  const cover=img(w.cover||w.jacket||w.image,'sd-cover',w.name);
  const notes=el('div','sd-left-copy');notes.append(heading(say('VAI TRÒ TRONG DỰ ÁN','PROJECT ROLE')));
  for(const role of authorRoles(w).slice(0,3))notes.append(el('p','sd-role',role));
  append(project,cover,notes);
  const contact=el('a','sd-contact','mencan308@gmail.com');contact.href='mailto:mencan308@gmail.com';
  left.replaceChildren(profile,project,contact);
 }
 function paintRight(){
  const w=localWork(work);
  const section=el('div','sd-right-scroll');
  section.append(heading(say('03 / ĐÓNG GÓP','03 / CONTRIBUTIONS')),el('h2',null,w.name));
  if(w.summary)section.append(el('p','sd-summary',w.summary));
  if(w.points?.length){
   const list=el('ul','sd-evidence');
   for(const line of w.points.slice(0,3))list.append(el('li',null,line));
   section.append(list);
  }else if(w.role)section.append(el('p','sd-role',w.role));
  if(w.outcome)section.append(el('p','sd-outcome',w.outcome));
  const actions=el('div','sd-right-actions');
  actions.append(btn(say('Hồ sơ trên màn 02 →','Dossier on screen 02 →'),()=>setStage('info'),'sd-button sd-primary'));
  append(actions,out(say('Tư liệu gốc','Original reference'),sourceOf(w)));
  right.replaceChildren(section,actions);
 }
 function infoBody(){
  const w=localWork(work),article=el('article','sd-article');
  article.append(heading(say('HỒ SƠ DỰ ÁN','PROJECT DOSSIER')),el('h2',null,w.name));
  if(w.role)article.append(el('p','sd-role',w.role));
  if(w.summary)article.append(el('p',null,w.summary));
  if(w.points?.length){const list=el('ul','sd-evidence');for(const p of w.points)list.append(el('li',null,p));article.append(list);}
  if(w.outcome)article.append(el('p','sd-outcome',w.outcome));
  const links=el('div','sd-info-links'),used=new Set();
  for(const l of [{url:w.showcase,label:say('README gốc','Original README')},{url:w.source,label:w.sourceLabel||say('Tư liệu gốc','Original source')},...(w.links||[])]){
   const url=safe(l.url);if(!url||used.has(url))continue;used.add(url);
   append(links,out(typeof l.label==='string'?l.label:say('Tư liệu','Reference'),url));
  }
  if(links.children.length)article.append(links);
  if(w.readme){
   const box=el('div','sd-document'),load=btn(say('Đọc README đầy đủ ↓','Read full README ↓'),()=>{
    if(readmeOpen)return;
    readmeOpen=true;load.disabled=true;load.textContent=say('Đang mở tài liệu…','Loading document…');
    const token=revision;
    documentFor(w.readme,language()).then(doc=>{
     if(dead||token!==revision||!box.isConnected)return;
     load.remove();
     if(doc&&Array.isArray(doc.tree))mountReadme(box,doc);
     else box.append(el('p',null,say('Không tải được bản đọc tại chỗ. Dùng liên kết gốc phía trên.','The inline document could not load. Use the original link above.')));
    }).catch(()=>{if(token===revision&&box.isConnected){load.disabled=false;readmeOpen=false;load.textContent=say('Thử lại','Try again');}});
   });
   article.append(load,box);
  }
  stage.append(article);
 }
 function failed(message){
  if(dead)return;
  revision++;stopPlayer();stageMode='preview';notice=message;
  paintStage();paintControls();
 }
 function frame(url,label){
  if(!safe(url)){failed(say('Không có bản xem công khai.','No public preview available.'));return;}
  const f=el('iframe','sd-player');
  f.title=label;f.referrerPolicy='strict-origin-when-cross-origin';
  f.allow='fullscreen; gamepad';
  if(work.kind==='play')f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  f.src=url;player=f;stage.append(f);
 }
 function mediaBody(){
  if(work.kind==='play'){frame(work.target,work.name);return;}
  if(work.editing&&!work.clip){frame(work.editing.preview,work.name);return;}
  if(!work.clip){failed(say('Không có video tại chỗ.','No inline video available.'));return;}
  const current=work,video=el('video','sd-player');
  const backup=()=>{if(player!==video)return;
   if(current.editing){stopPlayer();stage.replaceChildren();frame(current.editing.preview,current.name);}
   else failed(say('Video chưa phát được. Hãy dùng liên kết gốc hoặc thử lại.','Video could not play. Use the original link or try again.'));
  };
  video.controls=true;video.playsInline=true;video.preload='metadata';
  video.muted=current.silent===true;video.defaultMuted=current.silent===true;
  if(current.image)video.poster=file(current.image);
  if(current.editing?.codec&&!video.canPlayType('video/mp4; codecs="'+current.editing.codec+'"')){frame(current.editing.preview,current.name);return;}
  video.addEventListener('error',backup,{once:true});
  video.addEventListener('loadedmetadata',()=>{if(!video.videoWidth)backup();},{once:true});
  video.src=file(current.clip);player=video;stage.append(video);
  // A trusted click starts playback. Native controls remain if blocked.
  void video.play().catch(()=>{});
 }
 function paintStage(){
  if(!work)return;
  stage.replaceChildren();stage.dataset.mode=stageMode;
  if(stageMode==='info'){infoBody();return;}
  if(stageMode==='media'){mediaBody();return;}
  const w=localWork(work),s=projectStage(w);
  const preview=el('div','sd-preview'),visual=el('div','sd-visual'),words=el('div','sd-preview-copy');
  const picture=img(w.image||w.cover||w.jacket,'sd-preview-image',w.name);
  if(picture)visual.append(picture);else visual.append(el('span','sd-wordmark',w.name));
  words.append(heading(s.tag),el('h3',null,s.heading||w.name));
  if(w.tagline&&w.tagline!==s.heading)words.append(el('p',null,w.tagline));
  if(notice){const n=el('p','sd-notice',notice);n.setAttribute('role','status');words.append(n);}
  if(w.clip||w.editing||w.kind==='play'&&safe(w.target)){
   const go=btn(w.kind==='play'?say('▶ Chơi thử','▶ Play demo'):say('▶ Phát','▶ Play'),()=>setStage('media'),'sd-play');
   visual.append(go);
  }
  preview.append(visual,words);stage.append(preview);
 }
 function render(){
  if(dead)return;
  const nextWork=getWork()||catalog[0];if(!nextWork)return;
  const nextLocale=language(),changed=work?.id!==nextWork.id,translated=locale!==nextLocale;
  if(!changed&&!translated)return;
  if(changed){revision++;stopPlayer();stageMode='preview';readmeOpen=false;notice='';}
  if(translated){locale=nextLocale;fillSelector();if(!changed&&stageMode!=='media'){revision++;readmeOpen=false;}}
  work=nextWork;root.lang=locale;
  left.setAttribute('aria-label',say('Hồ sơ cá nhân','Creator profile'));
  main.setAttribute('aria-label',say('Màn 02: tác phẩm','Screen 02: project'));
  right.setAttribute('aria-label',say('Đóng góp dự án','Project contributions'));
  paintLeft();paintRight();paintControls();
  if(changed||stageMode!=='media')paintStage();
 }
 function suspend(){
  if(player?.tagName==='VIDEO')player.pause();
  else if(player?.tagName==='IFRAME')setStage('preview');
 }
 function setVisible(on){
  if(dead||on===visible)return;
  visible=on;root.hidden=!on;
  document.body.classList.toggle('spatial-deck-live',on);
  if(!on)suspend();
 }
 function project(camera,surfaces,width,height){
  if(!visible||dead||!canvas)return;
  const clip=canvas.getBoundingClientRect(),vw=clip.width,vh=clip.height;
  if(!vw||!vh)return;
  setSizes(vw<760||vw/vh<1.05);
  for(const [i,p] of panels){
   const mesh=surfaces.get(i)?.mesh;
   if(!mesh?.visible){p.hidden=true;continue;}
   let corners=geometryCache.get(mesh);
   if(!corners){
    const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox,z=(b.min.z+b.max.z)/2;
    corners=[[b.min.x,b.max.y,z],[b.max.x,b.max.y,z],[b.max.x,b.min.y,z],[b.min.x,b.min.y,z]];
    geometryCache.set(mesh,corners);
   }
   const q=[];let valid=true;
   for(const c of corners){
    v.fromArray(c).applyMatrix4(mesh.matrixWorld);
    if(eye.copy(v).applyMatrix4(camera.matrixWorldInverse).z>=-.05){valid=false;break;}
    v.project(camera);
    if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.z< -1||v.z>1){valid=false;break;}
    q.push({x:clip.left+(v.x+1)*vw*.5,y:clip.top+(1-v.y)*vh*.5});
   }
   if(!valid){p.hidden=true;continue;}
   const x0=Math.min(...q.map(v=>v.x)),x1=Math.max(...q.map(v=>v.x)),y0=Math.min(...q.map(v=>v.y)),y1=Math.max(...q.map(v=>v.y));
   const pw=x1-x0,ph=y1-y0;
   // The front face must have positive signed area and a visible usable part.
   const area=q.reduce((s,a,j)=>{const b=q[(j+1)%4];return s+a.x*b.y-b.x*a.y;},0);
   const ix=Math.max(0,Math.min(x1,clip.right)-Math.max(x0,clip.left));
   const iy=Math.max(0,Math.min(y1,clip.bottom)-Math.max(y0,clip.top));
   if(area<=0||pw<75||ph<35||ix*iy<.18*pw*ph){p.hidden=true;continue;}
   const [w,h]=dimensions.get(i),matrix=matrixForQuad(q,w,h);
   if(!matrix){p.hidden=true;continue;}
   const transform='matrix3d('+matrix.map(n=>Number(n.toFixed(9))).join(',')+')';
   if(lastTransforms.get(i)!==transform){p.style.transform=transform;lastTransforms.set(i,transform);}
   if(p.hidden)p.hidden=false;
  }
 }
 setSizes(false);render();
 return {render,project,setVisible,suspend,relative,dispose(){if(dead)return;setVisible(false);dead=true;revision++;stopPlayer();root.remove();style.remove();document.body.classList.remove('spatial-deck-live');}};
}
