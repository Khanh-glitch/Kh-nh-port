import * as THREE from 'three';
import {file,localWork,projectStage,categories} from './recruiter-catalog.js';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js';
import {language,say,setLocale} from './deck-locale.js';
import {mountRadialProfile,mountEditorialReadme} from './editorial-instruments.js?v=1210-orbit4';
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

export function createSpatialDeck({catalog,getWork,choose,canvas,person,launch,focus}){
 const style=el('link');style.rel='stylesheet';style.href=new URL('./spatial-deck.css?v=1210-spatial1',import.meta.url).href;
 document.head.append(style);
 const editorial=el('link');editorial.rel='stylesheet';editorial.href=new URL('./editorial-instruments.css?v=1210-orbit4',import.meta.url).href;document.head.append(editorial);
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
 const radialState={mode:2};let radialControl=null,hovered=null,viewMode='dock',gateState={ready:false,progress:0,requested:false};
 const focusScreen=index=>focus(viewMode===index?(index===0?'all':0):index);
 const me=btn('01',()=>focusScreen(2),'ed-command'),centre=btn('02',()=>focusScreen(0),'ed-command'),read=btn('03',()=>focusScreen(3),'ed-command');
 const lang=btn('VI / EN',()=>setLocale(language()==='en'?'vi':'en'),'ed-command'),enter=btn('',()=>launch(),'ed-command ed-launch');
 const direct=btn('',()=>primaryAction(),'ed-command');
 const hints=el('span','ed-key-hint');hints.setAttribute('aria-hidden','true');
 foot.append(me,centre,read,lang,count,hints,direct,enter);main.append(head,stage,foot);
 for(const [i,p] of panels){p.addEventListener('pointerenter',()=>{hovered=i;});p.addEventListener('pointerleave',()=>{if(hovered===i)hovered=null;});}
 function key(event){
  if(!visible||dead||event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]')||event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,video,iframe,[contenteditable=true]'))return;
  const target=event.target?.closest?.('.hx9-spatial-panel'),at=typeof viewMode==='number'?viewMode:target?Number(target.dataset.screen):hovered,code=event.code;
  let handled=true;
  if(code==='Digit0')focus('all');
  else if(code==='Digit1')focusScreen(2);
  else if(code==='Digit2')focusScreen(0);
  else if(code==='Digit3')focusScreen(3);
  else if(code==='BracketLeft'||code==='BracketRight')relative(code==='BracketLeft'?-1:1);
  else if(code==='KeyL')setLocale(language()==='en'?'vi':'en');
  else if(at===2&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))radialControl?.rotate(code==='ArrowUp'||code==='ArrowDown'?'mode':'item',code==='ArrowUp'||code==='ArrowLeft'?-1:1);
  else if(at===3&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(code)){
   const scroll=right.querySelector('.ed-read-body');if(!scroll)return;
   scroll.scrollBy({top:{ArrowUp:-70,ArrowDown:70,PageUp:-scroll.clientHeight*.85,PageDown:scroll.clientHeight*.85,Home:-scroll.scrollHeight,End:scroll.scrollHeight}[code],behavior:'auto'});
  }
  else if(code==='ArrowLeft'||code==='ArrowRight')relative(code==='ArrowLeft'?-1:1);
  else if(code==='Space'&&at!==2&&at!==3&&stageMode!=='media'&&!event.target?.closest?.('button,a,[role="button"]'))primaryAction();
  else handled=false;
  if(handled){event.preventDefault();event.stopImmediatePropagation();}
 }
 window.addEventListener('keydown',key,true);
 let swipe=null,wheelX=0,wheelTime=0,lastChange=-Infinity;
 stage.addEventListener('pointerdown',e=>{
  if(stageMode!=='preview'||e.button!==0||e.target.closest?.('button,a,video,iframe'))return;
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{stage.setPointerCapture(e.pointerId);}catch{}
 });
 stage.addEventListener('pointermove',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>5){stage.dataset.gesturing='true';const scale=stage.clientWidth/Math.max(1,stage.getBoundingClientRect().width);stage.style.setProperty('--sd-drag-x',Math.max(-42,Math.min(42,dx*scale*.24))+'px');}
 });
 function endSwipe(e){
  if(!swipe||swipe.id!==e.pointerId)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y,threshold=Math.max(22,stage.getBoundingClientRect().width*.09);
  swipe=null;delete stage.dataset.gesturing;stage.style.removeProperty('--sd-drag-x');
  if(e.type==='pointerup'&&Math.abs(dx)>threshold&&Math.abs(dx)>Math.abs(dy)*1.35)relative(dx<0?1:-1);
 }
 for(const t of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(t,endSwipe);
 stage.addEventListener('wheel',e=>{
  if(stageMode!=='preview')return;const dx=e.shiftKey?e.deltaY:e.deltaX;
  if(!dx||!e.shiftKey&&Math.abs(dx)<=Math.abs(e.deltaY)*1.2)return;
  e.preventDefault();const now=performance.now();if(now-wheelTime>200)wheelX=0;wheelTime=now;
  wheelX+=dx*(e.deltaMode===1?16:e.deltaMode===2?120:1);
  if(Math.abs(wheelX)>=65&&now-lastChange>340){relative(Math.sign(wheelX));wheelX=0;lastChange=now;}
 },{passive:false});
 function paintGate(){
  enter.textContent=gateState.ready?say('Vào đảo ↗','Enter island ↗'):gateState.requested?say('Đang dựng ','Preparing ')+gateState.progress+'%':say('Khám phá đảo ↗','Explore island ↗');
  enter.disabled=gateState.requested&&!gateState.ready;
  enter.style.setProperty('--ed-progress',gateState.progress+'%');
 }
 function setGate(ready,progress,status){
  gateState={ready,progress:ready?100:Math.max(0,Math.min(99,Math.round(progress||0))),requested:ready||!['awaiting-request','rendering-space'].includes(status)};paintGate();
 }
 function changeView(mode){viewMode=mode;paintInstruments();}
 function paintInstruments(){
  me.textContent='01 '+say('Hồ sơ','Profile');me.title=say('Xem hồ sơ','View profile');
  centre.textContent=viewMode===0?'▦ '+say('Ba màn','All'):'⤢ '+say('Màn chính','Focus');
  read.textContent='03 README';lang.textContent=language()==='en'?'EN / VI':'VI / EN';
  hints.textContent=say('←→ DỰ ÁN · 0–3 MÀN','←→ WORK · 0–3 VIEW');
  for(const [b,index] of [[me,2],[centre,0],[read,3]])b.setAttribute('aria-pressed',String(viewMode===index));
  for(const b of root.querySelectorAll('[data-editorial-focus]'))b.textContent=viewMode===Number(b.dataset.editorialFocus)?'02 ↗':'⤢';
  if(work){const inline=work.clip||work.editing||work.kind==='play'&&safe(work.target);direct.hidden=stageMode==='preview'&&!!inline;direct.textContent=stageMode!=='preview'?say('← Tác phẩm','← Preview'):sourceOf(work)?say('Mở ↗','Open ↗'):say('Tư liệu','Details');}
  paintGate();
 }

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
  paintInstruments();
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
 function paintLeft(){radialControl=mountRadialProfile(left,work,person,focusScreen,radialState);}
 function paintRight(){mountEditorialReadme(right,work,focusScreen);}
 function infoBody(){
  const w=localWork(work),article=el('article','sd-article');article.append(heading(say('TÁC PHẨM','WORK')),el('h2',null,w.name));
  if(w.summary)article.append(el('p',null,w.summary));
  const links=el('div','sd-info-links'),seen=new Set();
  for(const l of [{url:w.showcase,label:say('README gốc','Original README')},{url:w.source,label:w.sourceLabel||say('Tư liệu gốc','Original source')},...(w.links||[])]){
   const u=safe(l.url);if(!u||seen.has(u))continue;seen.add(u);append(links,out(typeof l.label==='string'?l.label:say('Tư liệu','Reference'),u));
  }
  if(links.children.length)article.append(links);
  article.append(btn(say('Đọc tư liệu trên màn 03 →','Read documentation on screen 03 →'),()=>focusScreen(3),'ed-command'));stage.append(article);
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
  right.setAttribute('aria-label',say('Tài liệu README dự án','Project README'));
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
 return {render,project,setVisible,suspend,relative,changeView,setGate,dispose(){if(dead)return;setVisible(false);dead=true;revision++;window.removeEventListener('keydown',key,true);stopPlayer();root.remove();style.remove();editorial.remove();document.body.classList.remove('spatial-deck-live');}};
}
