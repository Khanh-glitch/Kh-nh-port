import * as THREE from 'three';
import {file,localWork,projectStage,categories,orderCatalog} from './recruiter-catalog.js?v=1210-tour3';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js';
import {language,say,setLocale} from './deck-locale.js';
import {mountRadialProfile,mountEditorialReadme} from './editorial-instruments.js?v=1210-tour3';
import {matrixForQuad,pointOnGlass,wheelPixels} from './spatial-projection.js?v=1210-tour3';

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
 // Dynamic CSS used to arrive AFTER setVisible/project had exposed the DOM,
 // briefly turning the native glass into an unstyled, flat profile page.
 let stylesReady=false;
 const style=el('link');style.rel='stylesheet';style.href=new URL('./spatial-deck.css?v=1210-tour3',import.meta.url).href;
 const editorial=el('link');editorial.rel='stylesheet';editorial.href=new URL('./editorial-instruments.css?v=1210-tour3',import.meta.url).href;
 const loaded=link=>new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;});
 Promise.all([loaded(style),loaded(editorial)]).then(()=>{stylesReady=true;},()=>{
  if(!dead)window.parent.postMessage({type:'ORBITA_SPACE_RENDERER_FAILED',reason:'instrument-styles'},location.origin);
 });
 document.head.append(style,editorial);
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
 let audience=catalog[0]?.id==='ripple'?'product':catalog[0]?.id==='heroes-assemble-cinematic'?'editing':'ux';
 const audienceSelect=el('select','sd-audience');audienceSelect.setAttribute('aria-label','Audience / Góc nhìn');
 for(const [value,label] of [['ux','UX Creator'],['product','Game Product'],['editing','Video Editor']]){const option=el('option',null,label);option.value=value;audienceSelect.append(option);}audienceSelect.value=audience;
 audienceSelect.addEventListener('change',()=>{audience=audienceSelect.value;catalog.splice(0,catalog.length,...orderCatalog(catalog,audience));fillSelector();choose(catalog[0].id);});title.prepend(audienceSelect);
 const nav=el('div','sd-nav');let direction=0;const projectIndex=el('span','sd-index-number');
 const relative=d=>{const at=catalog.findIndex(w=>w.id===getWork()?.id);if(catalog.length){direction=Math.sign(d);choose(catalog[(Math.max(at,0)+d+catalog.length)%catalog.length].id);}};
 const prev=btn('‹',()=>relative(-1),'sd-nav-button'),next=btn('›',()=>relative(1),'sd-nav-button');
 const select=el('select','sd-select');
 select.addEventListener('change',()=>choose(select.value));
 const chooser=el('label','sd-catalogue-picker'),chooserLabel=el('span','sd-catalogue-label');chooser.append(projectIndex,chooserLabel,select);nav.append(prev,chooser,next);head.append(title,nav);
 const stage=el('div','sd-stage');stage.tabIndex=0;stage.setAttribute('aria-label','Project preview');
 const foot=el('footer','sd-foot'),count=el('span','sd-count');
 const primary=btn('',primaryAction,'sd-button sd-primary'),details=btn('',()=>setStage(stageMode==='info'?'preview':'info'));
 const original=el('a','sd-button sd-source');original.target='_blank';original.rel='noopener noreferrer';
 const radialState={mode:0,items:{}};let lastRadialWork=null;let radialControl=null,hovered=null,viewMode='dock',gateState={ready:false,progress:0,requested:false};
 const focusScreen=index=>focus(viewMode===index?(index===0?'all':0):index);
 const me=btn('01',()=>focusScreen(2),'ed-command'),centre=btn('02',()=>focusScreen(0),'ed-command'),read=btn('03',()=>focusScreen(3),'ed-command');
 const lang=btn('VI / EN',()=>setLocale(language()==='en'?'vi':'en'),'ed-command'),enter=btn('',()=>launch(),'ed-command ed-launch');
 const direct=btn('',()=>primaryAction(),'ed-command');
 const hints=el('span','ed-key-hint');hints.setAttribute('aria-hidden','true');
 const instruments=el('div','ed-view-switch'),sequence=el('div','sd-sequence'),ticks=catalog.map((w,i)=>{const tick=el('i');tick.dataset.index=String(i);sequence.append(tick);return tick;});sequence.setAttribute('aria-hidden','true');instruments.append(me,centre,read);foot.append(instruments,lang,count,hints,direct,enter);main.append(head,stage,sequence,foot);
 for(const [i,p] of panels){p.addEventListener('pointerenter',()=>{hovered=i;paintHint();});p.addEventListener('pointerleave',()=>{if(hovered===i)hovered=null;paintHint();});}
 function key(event){
  if(root.inert||document.documentElement.hasAttribute('data-cabin-tour'))return;
  if(!visible||dead||event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]')||event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,video,iframe,[contenteditable=true]'))return;
  const target=event.target?.closest?.('.hx9-spatial-panel'),at=typeof viewMode==='number'?viewMode:target?Number(target.dataset.screen):hovered,code=event.code;
  let handled=true;
  if(code==='Digit0')focus('all');
  else if(code==='Digit1')focus(2);
  else if(code==='Digit2')focus(0);
  else if(code==='Digit3')focus(3);
  else if(code==='BracketLeft'||code==='BracketRight')relative(code==='BracketLeft'?-1:1);
  else if(code==='KeyL')setLocale(language()==='en'?'vi':'en');
  else if(at===2&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))radialControl?.rotate(code==='ArrowUp'||code==='ArrowDown'?'mode':'item',code==='ArrowUp'||code==='ArrowLeft'?-1:1);
  else if(at===3&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(code)){
   const scroll=right.querySelector('.ed-read-body');if(!scroll)return;
   scroll.scrollBy({top:{ArrowUp:-70,ArrowDown:70,PageUp:-scroll.clientHeight*.85,PageDown:scroll.clientHeight*.85,Home:-scroll.scrollHeight,End:scroll.scrollHeight}[code],behavior:'auto'});
  }
  else if(code==='ArrowLeft'||code==='ArrowRight')relative(code==='ArrowLeft'?-1:1);
  else if(code==='KeyV'&&at!==2&&at!==3)primaryAction();
  else if(code==='Backspace'&&stageMode!=='preview')setStage('preview');
  else if(code==='Space'&&at!==2&&at!==3&&stageMode==='preview'&&!event.target?.closest?.('button,a,[role="button"]'))primaryAction();
  else handled=false;
  if(handled){event.preventDefault();event.stopImmediatePropagation();}
 }
 window.addEventListener('keydown',key,true);
 let swipe=null,wheelX=0,wheelTime=0,lastChange=-Infinity;
 function localPoint(element,e){
  const panel=element.closest('.hx9-spatial-panel'),m=projectionMatrices.get(Number(panel?.dataset.screen));
  const point=pointOnGlass(m,e.clientX,e.clientY);if(!point)return null;
  let n=element;while(n&&n!==panel){point.x-=n.offsetLeft;point.y-=n.offsetTop;n=n.offsetParent;}return n===panel?point:null;
 }
 function stagePoint(e){return localPoint(stage,e)||{x:e.clientX,y:e.clientY};}
 stage.addEventListener('pointerdown',e=>{
  if(stageMode!=='preview'||e.button!==0||e.target.closest?.('button,a,video,iframe')||swipe)return;
  const p=stagePoint(e);swipe={id:e.pointerId,x:p.x,y:p.y,lastX:p.x,lastTime:performance.now(),velocity:0};try{stage.setPointerCapture(e.pointerId);}catch{}
 });
 stage.addEventListener('pointermove',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;const p=stagePoint(e),dx=p.x-swipe.x,dy=p.y-swipe.y,now=performance.now();
  swipe.velocity=.55*swipe.velocity+.45*(p.x-swipe.lastX)/Math.max(8,now-swipe.lastTime);swipe.lastX=p.x;swipe.lastTime=now;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>7){stage.dataset.gesturing='true';stage.style.setProperty('--sd-drag-x',Math.max(-145,Math.min(145,dx*.32))+'px');stage.style.setProperty('--sd-drag-glow',Math.min(1,Math.abs(dx)/180));}
 });
 function endSwipe(e){
  if(!swipe||swipe.id!==e.pointerId)return;const p=stagePoint(e),dx=p.x-swipe.x,dy=p.y-swipe.y,threshold=stage.clientWidth*.085,speed=performance.now()-swipe.lastTime<100?swipe.velocity:0;
  swipe=null;delete stage.dataset.gesturing;stage.style.removeProperty('--sd-drag-x');stage.style.removeProperty('--sd-drag-glow');
  if(e.type==='pointerup'&&Math.abs(dx)>Math.abs(dy)*1.25&&(Math.abs(dx)>threshold||Math.abs(dx)>22&&Math.abs(speed)>.5))relative(dx<0?1:-1);
 }
 for(const t of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(t,endSwipe);
 // Deliberate horizontal swipes on side-panel headers only; scrolling the
 // dossier and rotating the profile remain completely independent.
 let sideSwipe=null;
 for(const p of [left,right]){
  p.addEventListener('pointerdown',e=>{if(e.button!==0||!e.target.closest('.ed-side-head')||e.target.closest('button,a'))return;sideSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};p.setPointerCapture(e.pointerId);});
  p.addEventListener('pointerup',e=>{if(!sideSwipe||sideSwipe.id!==e.pointerId)return;const dx=e.clientX-sideSwipe.x,dy=e.clientY-sideSwipe.y;sideSwipe=null;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)relative(dx<0?1:-1);});
  p.addEventListener('pointercancel',()=>{sideSwipe=null;});
 }
 const physical=e=>{if(visible&&!root.inert&&['previous','next'].includes(e.detail))relative(e.detail==='previous'?-1:1);};
 window.addEventListener('orbita-project-step',physical);
 stage.addEventListener('wheel',e=>{
  if(stageMode!=='preview'||e.ctrlKey)return;e.preventDefault();const now=performance.now();if(now-wheelTime>180)wheelX=0;wheelTime=now;wheelX+=wheelPixels(e,stage.clientHeight);
  if(Math.abs(wheelX)>=70&&now-lastChange>360){relative(Math.sign(wheelX));wheelX=0;lastChange=now;}
 },{passive:false});
 function paintHint(){const at=typeof viewMode==='number'?viewMode:hovered;hints.textContent=at===2?say('↑↓ NHÓM · ←→ MỤC','↑↓ GROUP · ←→ ITEM'):at===3?say('CUỘN / PGUP PGDN','SCROLL / PGUP PGDN'):stageMode==='preview'?say('VUỐT / CUỘN · SPACE','SWIPE / SCROLL · SPACE'):say('V / BACKSPACE · TRỞ VỀ','V / BACKSPACE · BACK');}
 function paintGate(){
  enter.textContent=gateState.ready?say('Vào đảo ↗','Enter island ↗'):gateState.requested?say('Đảo ','Island ')+gateState.progress+'% ↗':say('Khám phá đảo ↗','Explore island ↗');
  enter.disabled=false;enter.title=gateState.ready?'':say('Nhấn một lần để vào khi sẵn sàng','Press once to enter when ready');
  enter.style.setProperty('--ed-progress',gateState.progress+'%');
 }
 function setGate(ready,progress,status){
  gateState={ready,progress:ready?100:Math.max(0,Math.min(99,Math.round(progress||0))),requested:ready||!['awaiting-request','rendering-space'].includes(status)};paintGate();
 }
 function changeView(mode){viewMode=mode;paintInstruments();}
 function paintInstruments(){
  me.textContent='01';centre.textContent='02';read.textContent='03';lang.textContent=language()==='en'?'EN':'VI';me.title=say('Hồ sơ · 1','Profile · 1');centre.title=say('Màn chính · 2','Project · 2');read.title='README · 3';lang.title=say('Đổi ngôn ngữ · L','Switch language · L');for(const b of [me,centre,read,lang])b.setAttribute('aria-label',b.title);paintHint();
  for(const [b,index] of [[me,2],[centre,0],[read,3]])b.setAttribute('aria-pressed',String(viewMode===index));
  for(const b of root.querySelectorAll('[data-editorial-focus]'))b.textContent=viewMode===Number(b.dataset.editorialFocus)?'02 ↗':'⤢';
  if(work){const inline=work.clip||work.embed||work.editing||work.kind==='play'&&safe(work.target);direct.hidden=stageMode==='preview'&&!!inline;direct.textContent=stageMode!=='preview'?say('← Tác phẩm','← Preview'):sourceOf(work)?say('Mở ↗','Open ↗'):say('Tư liệu','Details');}
  paintGate();
 }

 let work=null,locale='',stageMode='preview',player=null,revision=0,visible=false,compact=null,dead=false;
 let readmeOpen=false,notice='';
 const dimensions=new Map(),geometryCache=new WeakMap(),lastTransforms=new Map(),projectionMatrices=new Map();
 const v=new THREE.Vector3(),eye=new THREE.Vector3();
 function setSizes(isCompact){
  if(compact===isCompact)return;
  compact=isCompact;root.classList.toggle('sd-compact',compact);
  for(const [i,p] of panels){
   const wh=i===0?(compact?[672,319]:[1008,479]):[672,497];
   dimensions.set(i,wh);p.style.width=wh[0]+'px';p.style.height=wh[1]+'px';
  }
  lastTransforms.clear();projectionMatrices.clear();
 }
 function stopPlayer(){
  stage.querySelector('.sd-drive-play-hint')?.remove();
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
  if(work.clip||work.embed||work.editing||work.kind==='play'&&safe(work.target)){setStage('media');return;}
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
  projectIndex.textContent=String(i).padStart(2,'0');chooserLabel.textContent=say('DỰ ÁN','WORKS');count.textContent=String(i).padStart(2,'0')+' / '+catalog.length;ticks.forEach((t,j)=>{t.dataset.active=String(j===i-1);t.dataset.past=String(j<i-1);});
  primary.textContent=stageMode==='media'||stageMode==='info'?say('← Tổng quan','← Overview'):
   work.editing?say('▶ Click to play · Phát phim','▶ Click to play'):work.kind==='play'?say('▶ Chơi thử','▶ Play demo'):work.clip?say('▶ Click to play · Phát video','▶ Click to play'):sourceOf(work)?say('Mở tư liệu ↗','Open original ↗'):say('Xem hồ sơ','View dossier');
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
  for(const [i,item] of catalog.entries()){
   const category=i<(audience==='editing'?5:4)?say('Tuyển chọn','Featured'):say('Khám phá tiếp','Explore further');
   if(!groups.has(category)){const g=el('optgroup');g.label=category;groups.set(category,g);select.append(g);}
   const option=el('option',null,item.name);option.value=item.id;groups.get(category).append(option);
  }
 }
 function paintLeft(){if(lastRadialWork!==work.id){delete radialState.items.role;delete radialState.items.flow;lastRadialWork=work.id;}radialControl=mountRadialProfile(left,work,person,focusScreen,radialState,localPoint);}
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
  f.allow='autoplay; fullscreen; gamepad';f.setAttribute('allowfullscreen','');
  if(work.kind==='play')f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  f.src=url;player=f;stage.append(f);
  if(url.includes('drive.google.com')){const hint=el('div','sd-drive-play-hint',say('CLICK TO PLAY · Bấm ▶ trong trình phát Drive','CLICK TO PLAY · Press ▶ in the Drive player'));hint.style.cssText='position:absolute;top:8px;left:8px;max-width:75%;padding:8px 12px;color:#f1fff8;background:#071522eb;font:600 13px "Be Vietnam Pro",sans-serif;pointer-events:none;z-index:2';stage.append(hint);}
 }
 function mediaBody(){
  if(work.kind==='play'){frame(work.target,work.name);return;}
  if(work.embed&&!work.clip){frame(work.embed,work.name);return;}
  if(work.editing&&!work.clip){frame(work.editing.preview,work.name);return;}
  if(!work.clip){failed(say('Không có video tại chỗ.','No inline video available.'));return;}
  const current=work,video=el('video','sd-player');
  const backup=()=>{if(player!==video)return;
   if(current.editing){stopPlayer();stage.replaceChildren();frame(current.editing.preview,current.name);}
   else failed(say('Video chưa phát được. Hãy dùng liên kết gốc hoặc thử lại.','Video could not play. Use the original link or try again.'));
  };
  video.controls=true;video.playsInline=true;video.preload='auto';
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
  stage.replaceChildren();stage.dataset.mode=stageMode;stage.setAttribute('aria-label',say('Trải nghiệm dự án','Project experience'));
  if(stageMode==='info'){infoBody();return;}
  if(stageMode==='media'){mediaBody();return;}
  const w=localWork(work),s=projectStage(w);
  const preview=el('div','sd-preview'),visual=el('div','sd-visual'),words=el('div','sd-preview-copy');
  const picture=img(w.image||w.cover||w.jacket,'sd-preview-image',w.name);
  if(picture)visual.append(picture);else visual.append(el('span','sd-wordmark',w.name));
  words.append(heading(s.tag),el('h3',null,s.heading||w.name));
  if(w.tagline&&w.tagline!==s.heading)words.append(el('p',null,w.tagline));
  if(notice){const n=el('p','sd-notice',notice);n.setAttribute('role','status');words.append(n);}
  if(w.clip||w.embed||w.editing||w.kind==='play'&&safe(w.target)){
   const go=btn(w.kind==='play'?say('▶ Chơi thử','▶ Play demo'):say('▶ Click to play','▶ Click to play'),()=>setStage('media'),'sd-play');
   visual.append(go);
  }
  preview.append(visual,words);stage.append(preview);if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){const x=direction*32;visual.animate?.([{opacity:.2,transform:'translateX('+x+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:360,easing:'cubic-bezier(.16,1,.3,1)'});words.animate?.([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:340,delay:30,easing:'ease-out'});}direction=0;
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
 function setVisible(on,interactive=on){
  root.inert=!interactive;
  if(dead||on===visible)return;
  visible=on;if(!on)root.hidden=true;if(!on){hovered=null;swipe=null;delete stage.dataset.gesturing;stage.style.removeProperty('--sd-drag-x');stage.style.removeProperty('--sd-drag-glow');}
  document.body.classList.toggle('spatial-deck-live',on);
  if(!on)suspend();
 }
 function project(camera,surfaces,width,height){
  if(!visible||dead||!canvas||!stylesReady)return;
  const clip=canvas.getBoundingClientRect(),vw=clip.width,vh=clip.height;
  if(!vw||!vh)return;
  setSizes(vw<760||vw/vh<1.05);
  for(const [i,p] of panels){
   const mesh=surfaces.get(i)?.mesh;
   let shown=!!mesh;for(let n=mesh;n;n=n.parent)if(!n.visible){shown=false;break;}
   const c=mesh?.material?.color,power=c?Math.max(c.r,c.g,c.b):1;
   if(!shown||(root.inert&&power<.12)){p.hidden=true;continue;}
   p.style.opacity=root.inert?String(Math.min(1,power*1.6)):'';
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
   if(!matrix){p.hidden=true;projectionMatrices.delete(i);continue;}
   projectionMatrices.set(i,matrix);
   const transform='matrix3d('+matrix.map(n=>Number(n.toFixed(9))).join(',')+')';
   if(lastTransforms.get(i)!==transform){p.style.transform=transform;lastTransforms.set(i,transform);}
   if(p.hidden)p.hidden=false;
  }
  // Reveal atomically only after CSS and physical-glass transforms exist.
  root.hidden=false;
 }
 setSizes(false);render();
 return {render,project,setVisible,suspend,relative,changeView,setGate,dispose(){if(dead)return;setVisible(false);dead=true;revision++;window.removeEventListener('keydown',key,true);window.removeEventListener('orbita-project-step',physical);stopPlayer();root.remove();style.remove();editorial.remove();document.body.classList.remove('spatial-deck-live');}};
}
