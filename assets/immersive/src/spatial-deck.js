import * as THREE from 'three';
import {file,localWork,projectStage,categories,orderCatalog,currentAudience} from './recruiter-catalog.js?v=orientation6';
import {language,say,setLocale} from './deck-locale.js';
import {mountRadialProfile,mountEditorialReadme} from './editorial-instruments.js?v=readme-ae6831fc3a977e9f';
import {matrixForQuad,pointOnGlass,wheelPixels} from './spatial-projection.js?v=1211-overhaul1';
import {mountStagePreview} from './stage-experiences.js?v=orientation6';

// The live WebGL camera projects the original physical glass, not a second
// camera, 2D canvas, captured screenshot, or independent scene.
const indexes=[2,0,3];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const btn=(text,fn,cls='sd-button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const safe=url=>{try{const u=new URL(url,location.href);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
const out=(label,url)=>{const u=safe(url);if(!u)return null;const a=el('a','sd-link',label+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;};
function append(parent,...nodes){for(const n of nodes)if(n)parent.append(n);return parent;}
function heading(text){return el('div','sd-eyebrow',text);}

export function createSpatialDeck({catalog,getWork,choose,canvas,person,launch,focus}){
 // Dynamic CSS used to arrive AFTER setVisible/project had exposed the DOM,
 // briefly turning the native glass into an unstyled, flat profile page.
 let stylesReady=false;
 const style=el('link');style.rel='stylesheet';style.href=new URL('./spatial-deck.css?v=orientation6',import.meta.url).href;
 const editorial=el('link');editorial.rel='stylesheet';editorial.href=new URL('./editorial-instruments.css?v=readme-ae6831fc3a977e9f',import.meta.url).href;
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

 // Clicking an unfocused side panel's header or inert background brings it gently forward.
 for(const i of [2,3]){
  const p=panels.get(i);
  p.addEventListener('click',e=>{
   if(viewMode===i)return;
   if(e.target.closest?.('button,a,select,input,summary,details'))return;
   focus(i);
  });
 }

 // Center screen header: calm, unobstructed title + lens dropdown on left;
 // compact catalogue index, VI/EN switch, discoverable ? guide replay, and contextual back button on right.
 // Previous / Next stepping lives on the physical dashboard keys, horizontal swipe, wheel, arrow keys, and the sequence bar below.
 const head=el('header','sd-head'),title=el('div','sd-title'),metaRow=el('div','sd-meta-row'),name=el('h2'),kind=heading('');
 let audience=currentAudience();
 const audienceSelect=el('select','sd-audience');audienceSelect.setAttribute('aria-label','Audience / Góc nhìn');
 for(const [value,label] of [['ux','UX Creator'],['product','Game Product'],['editing','Video Editor']]){
  const option=el('option',null,label);option.value=value;audienceSelect.append(option);
 }
 audienceSelect.value=audience;
 audienceSelect.addEventListener('change',()=>{
  audience=audienceSelect.value;
  catalog.splice(0,catalog.length,...orderCatalog(catalog,audience));
  fillSelector();
  rebuildTicks();
  choose(catalog[0].id);
 });
 metaRow.append(audienceSelect,kind);
 title.append(metaRow,name);

 const nav=el('div','sd-nav');
 let direction=0;
 const projectIndex=el('span','sd-index-number'),projectTotal=el('span','sd-index-total','/ '+String(catalog.length).padStart(2,'0'));
 const relative=d=>{
  const at=catalog.findIndex(w=>w.id===getWork()?.id);
  if(catalog.length){
   direction=Math.sign(d);
   choose(catalog[(Math.max(at,0)+d+catalog.length)%catalog.length].id);
   window.dispatchEvent(new Event('orbita-deck-browsed'));
  }
 };
 const select=el('select','sd-select');
 select.addEventListener('change',()=>{
  direction=0;choose(select.value);
  window.dispatchEvent(new Event('orbita-deck-browsed'));
 });
 const chooser=el('label','sd-catalogue-picker'),chooserLabel=el('span','sd-catalogue-label');
 chooser.append(projectIndex,projectTotal,chooserLabel,select);
 const lang=btn('VI',()=>setLocale(language()==='en'?'vi':'en'),'ed-command sd-pill-btn');
 const guideBtn=btn('H · ?',()=>window.dispatchEvent(new Event('orbita-cabin-tour-request')),'ed-command sd-guide-btn');
 guideBtn.title=say('Sơ đồ buồng lái · H','Cockpit map · H');guideBtn.setAttribute('aria-label',guideBtn.title);
 const direct=btn('',()=>primaryAction(),'ed-command sd-context-btn');
 nav.append(chooser,lang,guideBtn,direct);
 head.append(title,nav);

 const stage=el('div','sd-stage');stage.tabIndex=0;stage.setAttribute('aria-label','Project preview');

 // Interactive 26-work sequence rail along the bottom edge of Screen 02.
 const sequence=el('div','sd-sequence');sequence.setAttribute('role','navigation');
 const seqTip=el('span','sd-seq-tip');seqTip.hidden=true;
 let ticks=[];
 function rebuildTicks(){
  sequence.replaceChildren(seqTip);
  ticks=catalog.map((w,i)=>{
   const tick=el('button','sd-tick');tick.type='button';tick.dataset.index=String(i);
   tick.setAttribute('aria-label',`${String(i+1).padStart(2,'0')} · ${w.name}`);
   tick.style.setProperty('--tick-tone',w.color||'#a5d9c2');
   tick.append(el('i'));
   tick.addEventListener('click',()=>{
    const cur=catalog.findIndex(x=>x.id===getWork()?.id);
    direction=Math.sign(i-cur);
    choose(w.id);
    window.dispatchEvent(new Event('orbita-deck-browsed'));
   });
   tick.addEventListener('pointerenter',()=>{
    seqTip.textContent=`${String(i+1).padStart(2,'0')} · ${w.name}`;
    const pct=(i+.5)/Math.max(1,catalog.length)*100;
    seqTip.style.left=`clamp(84px, ${pct.toFixed(2)}%, calc(100% - 84px))`;
    seqTip.hidden=false;
   });
   sequence.append(tick);
   return tick;
  });
 }
 sequence.addEventListener('pointerleave',()=>{seqTip.hidden=true;});
 rebuildTicks();
 main.append(head,stage,sequence);

 // Coarse-pointer / narrow-viewport assistive strip (strictly hidden on desktop via CSS).
 const touchDock=el('nav','sd-touch-dock');touchDock.setAttribute('aria-label','Cockpit quick navigation');
 const tdPrev=btn('‹',()=>relative(-1),'sd-td-btn');
 const td01=btn('01',()=>focus(2),'sd-td-btn');td01.dataset.td='2';
 const td02=btn('02',()=>focus(0),'sd-td-btn');td02.dataset.td='0';
 const td03=btn('03',()=>focus(3),'sd-td-btn');td03.dataset.td='3';
 const tdNext=btn('›',()=>relative(1),'sd-td-btn');
 const tdIsland=btn('ĐẢO',()=>launch(),'sd-td-btn sd-td-island');
 for(const t of ['pointerdown','click'])touchDock.addEventListener(t,e=>e.stopPropagation());
 touchDock.append(tdPrev,td01,td02,td03,tdNext,tdIsland);
 root.append(touchDock);

 const radialState={mode:0,items:{}};
 let lastRadialWork=null,radialControl=null,hovered=null,viewMode='dock',gateState={ready:false,progress:0,requested:false};
 let stageCleanup=()=>{},customClip=null;
 const focusScreen=index=>focus(viewMode===index?'all':index);

 for(const [i,p] of panels){
  p.addEventListener('pointerenter',()=>{hovered=i;paintHint();});
  p.addEventListener('pointerleave',()=>{if(hovered===i)hovered=null;paintHint();});
 }

 function key(event){
  if(root.inert)return;
  if(!visible||dead||event.defaultPrevented||event.repeat||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]')||event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,video,iframe,[contenteditable=true]'))return;
  if(photoLayer){
   if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();closePhoto();}
   return;
  }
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
   scroll.scrollBy({top:{ArrowUp:-72,ArrowDown:72,PageUp:-scroll.clientHeight*.85,PageDown:scroll.clientHeight*.85,Home:-scroll.scrollHeight,End:scroll.scrollHeight}[code],behavior:'auto'});
  }
  else if(code==='ArrowLeft'||code==='ArrowRight')relative(code==='ArrowLeft'?-1:1);
  else if(code==='KeyV'&&at!==2&&at!==3)primaryAction();
  else if((code==='Backspace'||code==='Escape')&&stageMode!=='preview'){customClip=null;setStage('preview');}
  else if(code==='Space'&&at!==2&&at!==3&&stageMode==='preview'&&!event.target?.closest?.('button,a,[role="button"],[role="slider"]'))primaryAction();
  else handled=false;
  if(handled){event.preventDefault();event.stopImmediatePropagation();}
 }
 window.addEventListener('keydown',key,true);

 // Accept forwarded cockpit keys sent by the parent shell before the iframe receives focus.
 const parentKeyMessage=e=>{
  if(e.source!==parent||e.origin!==location.origin||!visible||root.inert||dead)return;
  const d=e.data;
  if(d?.type==='ORBITA_COCKPIT_CMD'){
   if(d.cmd==='focus')focus(d.value);
   else if(d.cmd==='step')relative(d.value);
   else if(d.cmd==='tour')window.dispatchEvent(new Event('orbita-cabin-tour-request'));
   else if(d.cmd==='locale')setLocale(language()==='en'?'vi':'en');
  }
 };
 window.addEventListener('message',parentKeyMessage);

 let swipe=null,wheelX=0,wheelTime=0,lastChange=-Infinity;
 function localPoint(element,e){
  const panel=element.closest('.hx9-spatial-panel'),m=projectionMatrices.get(Number(panel?.dataset.screen));
  const point=pointOnGlass(m,e.clientX,e.clientY);if(!point)return null;
  let n=element;while(n&&n!==panel){point.x-=n.offsetLeft;point.y-=n.offsetTop;n=n.offsetParent;}return n===panel?point:null;
 }
 function stagePoint(e){return localPoint(stage,e)||{x:e.clientX,y:e.clientY};}
 stage.addEventListener('pointerdown',e=>{
  if(photoLayer||stageMode!=='preview'||e.button!==0||e.target.closest?.('button,a,video,iframe,[role="slider"],[role="tab"],.sx-thumb-rail')||swipe)return;
  const p=stagePoint(e);swipe={id:e.pointerId,x:p.x,y:p.y,lastX:p.x,lastTime:performance.now(),velocity:0};try{stage.setPointerCapture(e.pointerId);}catch{}
 });
 stage.addEventListener('pointermove',e=>{
  if(!swipe||swipe.id!==e.pointerId)return;const p=stagePoint(e),dx=p.x-swipe.x,dy=p.y-swipe.y,now=performance.now();
  swipe.velocity=.55*swipe.velocity+.45*(p.x-swipe.lastX)/Math.max(8,now-swipe.lastTime);swipe.lastX=p.x;swipe.lastTime=now;
  if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>7){
   stage.dataset.gesturing='true';
   stage.style.setProperty('--sd-drag-x',Math.max(-145,Math.min(145,dx*.32))+'px');
   stage.style.setProperty('--sd-drag-glow',Math.min(1,Math.abs(dx)/180));
  }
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
  p.addEventListener('pointerdown',e=>{if(e.button!==0||!e.target.closest('.ed-side-head')||e.target.closest('button,a'))return;sideSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};try{p.setPointerCapture(e.pointerId);}catch{}});
  p.addEventListener('pointerup',e=>{if(!sideSwipe||sideSwipe.id!==e.pointerId)return;const dx=e.clientX-sideSwipe.x,dy=e.clientY-sideSwipe.y;sideSwipe=null;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)relative(dx<0?1:-1);});
  p.addEventListener('pointercancel',()=>{sideSwipe=null;});
 }
 const physical=e=>{if(visible&&!root.inert&&['previous','next'].includes(e.detail))relative(e.detail==='previous'?-1:1);};
 window.addEventListener('orbita-project-step',physical);
 stage.addEventListener('wheel',e=>{
  if(stageMode!=='preview'||e.ctrlKey||e.target.closest?.('.sx-thumb-rail'))return;
  e.preventDefault();const now=performance.now();if(now-wheelTime>180)wheelX=0;wheelTime=now;wheelX+=wheelPixels(e,stage.clientHeight);
  if(Math.abs(wheelX)>=70&&now-lastChange>360){relative(Math.sign(wheelX));wheelX=0;lastChange=now;}
 },{passive:false});
 function paintHint(){
  stage.setAttribute('aria-description',say('← → hoặc vuốt ngang đổi dự án · Space mở · 1 / 2 / 3 đổi màn · H hướng dẫn','← → or swipe to browse · Space open · 1 / 2 / 3 focus display · H guide'));
 }

 function paintGate(){
  root.dataset.islandReady=String(gateState.ready);
  root.dataset.islandProgress=String(gateState.progress);
  tdIsland.textContent=gateState.ready?say('ĐẢO ↗','ISLAND ↗'):`${say('ĐẢO','ISL')} ${gateState.progress}%`;
 }
 function setGate(ready,progress,status){
  gateState={ready,progress:ready?100:Math.max(0,Math.min(99,Math.round(progress||0))),requested:ready||!['awaiting-request','rendering-space'].includes(status)};
  paintGate();
 }
 function changeView(mode){
  viewMode=mode;root.dataset.view=String(mode);
  for(const [i,p] of panels)p.dataset.focused=String(mode===i);
  for(const b of touchDock.querySelectorAll('[data-td]'))b.setAttribute('aria-pressed',String(mode===Number(b.dataset.td)));
  paintInstruments();
 }
 function paintInstruments(){
  [td01,td02,td03].forEach((b,i)=>b.setAttribute('aria-label',[say('Hồ sơ','Profile'),say('Tác phẩm','Work'),say('Chi tiết','Details')][i]));
  tdPrev.setAttribute('aria-label',say('Tác phẩm trước','Previous work'));tdNext.setAttribute('aria-label',say('Tác phẩm tiếp','Next work'));

  lang.textContent=language()==='en'?'EN':'VI';
  lang.title=say('Đổi ngôn ngữ · L','Switch language · L');
  lang.setAttribute('aria-label',lang.title);
  guideBtn.title=say('Sơ đồ buồng lái · H','Cockpit map · H');
  guideBtn.disabled=stageMode!=='preview'||Boolean(photoLayer);
  guideBtn.setAttribute('aria-label',guideBtn.title);
  sequence.setAttribute('aria-label',say('Dải chọn nhanh 26 tác phẩm','Quick sequence across all works'));
  paintHint();
  for(const b of root.querySelectorAll('[data-editorial-focus]')){b.hidden=true;const close=viewMode===Number(b.dataset.editorialFocus);b.textContent=close?say('← Ba màn hình','← All displays'):say('Đọc gần ↗','Read closer ↗');b.setAttribute('aria-label',b.textContent);b.title=close?say('Lùi về ba màn hình · Esc','Back to all displays · Esc'):say('Xem gần màn này · 1 / 2 / 3','Focus this display · 1 / 2 / 3');b.setAttribute('aria-pressed',String(close));}

  if(work){
   direct.hidden=stageMode==='preview';
   direct.textContent=say('← Tác phẩm','← Back');
  }
  paintGate();
 }

 let photoLayer=null,photoReturn=null;
 let work=null,locale='',stageMode='preview',player=null,revision=0,visible=false,compact=null,dead=false;
 let notice='';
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
 function closePhoto(restore=true){
  if(!photoLayer)return;
  photoLayer.remove();photoLayer=null;delete stage.dataset.photo;
  if(restore&&photoReturn?.isConnected)photoReturn.focus({preventScroll:true});
  photoReturn=null;
 }
 function openPhoto(frames,start=0){
  if(!frames?.length)return;
  closePhoto(false);photoReturn=document.activeElement;
  const view=el('section','sd-photo-view'),image=el('img','sd-photo-original'),bar=el('div','sd-photo-tools'),count=el('span');
  view.setAttribute('role','region');view.setAttribute('aria-label',say('Xem ảnh gốc','Original photograph'));
  image.draggable=false;let at=start,zoom=false;
  const paint=()=>{at=(at+frames.length)%frames.length;image.src=frames[at].src;image.alt=frames[at].alt||work.name;count.textContent=`${at+1} / ${frames.length}`;};
  const previous=btn('‹',()=>{at--;paint();}),next=btn('›',()=>{at++;paint();});
  previous.setAttribute('aria-label',say('Ảnh trước','Previous photo'));next.setAttribute('aria-label',say('Ảnh tiếp','Next photo'));
  const magnify=btn('1:1',()=>{zoom=!zoom;view.dataset.zoom=String(zoom);magnify.setAttribute('aria-pressed',String(zoom));});magnify.setAttribute('aria-label',say('Ảnh đúng kích thước pixel','Native pixel size'));magnify.setAttribute('aria-pressed','false');
  const close=btn(say('Đóng ảnh · Esc','Close photo · Esc'),()=>closePhoto());
  previous.disabled=next.disabled=frames.length<2;
  bar.append(previous,count,next,magnify,close);view.append(image,bar);stage.append(view);photoLayer=view;stage.dataset.photo='true';paint();close.focus({preventScroll:true});
  view.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();closePhoto();}});
 }
 function clearStageContent(){
  closePhoto(false);
  try{stageCleanup();}catch{}
  stageCleanup=()=>{};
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
  if(mode===stageMode&&mode==='media'&&!customClip)return;
  revision++;clearStageContent();stopPlayer();stageMode=mode;notice='';
  paintStage();paintControls();
 }
 function playCustomClip(src,label){
  if(dead||!work)return;
  customClip={src,label};
  revision++;clearStageContent();stopPlayer();stageMode='media';notice='';
  paintStage();paintControls();
 }
 function primaryAction(){
  if(!work)return;
  if(stageMode==='media'||stageMode==='info'){customClip=null;setStage('preview');return;}
  if(work.id==='mua-ha-thu-18'||work.id==='neu-ngay-mai'){stage.querySelector('.sx-play-orb')?.click();return;}
  if(work.clip||work.embed||work.editing||work.kind==='play'&&safe(work.target)){setStage('media');return;}
  if(sourceOf(work)){window.open(sourceOf(work),'_blank','noopener,noreferrer');return;}
  setStage('info');
 }
 function paintControls(){
  if(!work)return;
  const s=projectStage(work);
  kind.textContent=(categories()[work.type]||s.tag)+(work.year?' · '+work.year:'');
  name.textContent=work.name;
  select.setAttribute('aria-label',say('Chọn dự án','Choose project'));
  select.value=work.id;
  const i=catalog.findIndex(w=>w.id===work.id)+1;
  projectIndex.textContent=String(i).padStart(2,'0');
  projectTotal.textContent='/'+String(catalog.length).padStart(2,'0');
  chooserLabel.textContent=say('MỤC','ALL');
  ticks.forEach((t,j)=>{t.dataset.active=String(j===i-1);t.dataset.past=String(j<i-1);});
  for(const p of panels.values())p.style.setProperty('--sd-tone',work.color||'#a5d9c2');
  paintInstruments();
 }
 function fillSelector(){
  select.replaceChildren();
  const groups=new Map();
  for(const [i,item] of catalog.entries()){
   const category=i<(audience==='editing'?5:4)?say('Mở đầu · Tuyển chọn','Opening · Selected works'):(categories()[item.type]||say('Khám phá tiếp','Explore further'));
   if(!groups.has(category)){const g=el('optgroup');g.label=category;groups.set(category,g);select.append(g);}
   const option=el('option',null,`${String(i+1).padStart(2,'0')} · ${item.name}`);option.value=item.id;groups.get(category).append(option);
  }
 }
 const selectFromRelated=id=>{
  const cur=catalog.findIndex(x=>x.id===work?.id),nextIdx=catalog.findIndex(x=>x.id===id);
  direction=nextIdx>=0?Math.sign(nextIdx-cur):1;
  choose(id);
 };
 function paintLeft(){
  if(lastRadialWork!==work.id){delete radialState.items.role;delete radialState.items.flow;lastRadialWork=work.id;}
  radialControl=mountRadialProfile(left,work,person,focusScreen,radialState,localPoint);
 }
 function paintRight(){mountEditorialReadme(right,work,focusScreen,{catalog,choose:selectFromRelated,onPhoto:openPhoto});}

 function infoBody(){
  const w=localWork(work),article=el('article','sd-article');
  article.append(heading(say('TÁC PHẨM','WORK')),el('h2',null,w.name));
  if(w.summary)article.append(el('p',null,w.summary));
  const links=el('div','sd-info-links'),seen=new Set();
  for(const l of [{url:w.showcase,label:say('README gốc','Original README')},{url:w.source,label:w.sourceLabel||say('Tư liệu gốc','Original source')},...(w.links||[])]){
   const u=safe(l.url);if(!u||seen.has(u))continue;seen.add(u);append(links,out(typeof l.label==='string'?l.label:say('Tư liệu','Reference'),u));
  }
  if(links.children.length)article.append(links);
  article.append(btn(say('Đọc tư liệu sâu trên màn 03 →','Read deep dossier on screen 03 →'),()=>focusScreen(3),'ed-command'));
  stage.append(article);
 }
 function failed(message){
  if(dead)return;
  revision++;customClip=null;clearStageContent();stopPlayer();stageMode='preview';notice=message;
  paintStage();paintControls();
 }
 function mediaHeader(label,extUrl,isInteractiveGame=false){
  const bar=el('div','sd-media-bar');
  const modePill=el('span','sd-media-owner',isInteractiveGame?say('● ĐANG ĐIỀU KHIỂN GAME · ESC / ← ĐỂ THOÁT','● GAME INPUT ACTIVE · ESC / ← TO EXIT'):label);
  const actions=el('div','sd-media-actions');
  if(extUrl){
   const a=el('a','sd-media-ext',say('Mở tab mới ↗','Open in tab ↗'));
   a.href=extUrl;a.target='_blank';a.rel='noopener noreferrer';
   actions.append(a);
  }
  actions.append(btn(say('← Quay lại','← Exit'),()=>{customClip=null;setStage('preview');},'sd-media-exit'));
  bar.append(modePill,actions);
  return bar;
 }
 function frame(url,label){
  const cleanUrl=safe(url);
  if(!cleanUrl){failed(say('Không có bản xem công khai.','No public preview available.'));return;}
  const shell=el('div','sd-media-shell');
  const loader=el('div','sd-media-loading');
  loader.append(el('span','sd-spinner'),el('p',null,say('Đang tải nội dung nhúng… Nếu trình duyệt hạn chế khung nhúng, mở trực tiếp bằng nút phía trên.','Loading embedded view… If the host restricts framing, open it directly above.')));
  const f=el('iframe','sd-player');
  f.title=label;f.referrerPolicy='strict-origin-when-cross-origin';
  f.allow='autoplay; fullscreen; gamepad';f.setAttribute('allowfullscreen','');
  if(work.kind==='play')f.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-pointer-lock');
  f.addEventListener('load',()=>loader.remove(),{once:true});
  f.addEventListener('error',()=>failed(say('Không tải được khung nhúng. Hãy mở liên kết gốc.','Embedded frame failed to load. Open the original link instead.')),{once:true});
  f.src=cleanUrl;player=f;
  shell.append(mediaHeader(label,sourceOf(work)||cleanUrl,work.kind==='play'),loader,f);
  stage.append(shell);
 }
 function mountVideo(src,label,poster,silent=false,onFail){
  const shell=el('div','sd-media-shell');
  const video=el('video','sd-player');
  video.controls=true;video.playsInline=true;video.preload='auto';
  video.muted=silent===true;video.defaultMuted=silent===true;
  if(poster)video.poster=poster;
  video.addEventListener('error',onFail,{once:true});
  video.addEventListener('loadedmetadata',()=>{if(!video.videoWidth)onFail();},{once:true});
  video.src=src;player=video;
  shell.append(mediaHeader(label,sourceOf(work),false),video);
  stage.append(shell);
  void video.play().catch(()=>{});
 }
 function mediaBody(){
  if(customClip){
   const clip=customClip;
   mountVideo(clip.src,clip.label,work.image?file(work.image):null,false,()=>failed(say('Không tải được clip cục bộ.','Local preview clip could not play.')));
   return;
  }
  if(work.kind==='play'){frame(work.target,work.name);return;}
  if(work.embed&&!work.clip){frame(work.embed,work.name);return;}
  if(work.editing&&!work.clip){frame(work.editing.preview,work.name);return;}
  if(!work.clip){failed(say('Không có video tại chỗ.','No inline video available.'));return;}
  const current=work;
  const backup=()=>{
   if(stageMode!=='media')return;
   if(current.editing){stopPlayer();stage.replaceChildren();frame(current.editing.preview,current.name);}
   else failed(say('Video chưa phát được. Hãy dùng liên kết gốc hoặc thử lại.','Video could not play. Use the original link or try again.'));
  };
  if(current.editing?.codec){
   const probe=document.createElement('video');
   if(!probe.canPlayType('video/mp4; codecs="'+current.editing.codec+'"')){frame(current.editing.preview,current.name);return;}
  }
  mountVideo(file(current.clip),current.name,current.image?file(current.image):null,current.silent===true,backup);
 }
 function paintStage(){
  if(!work)return;
  clearStageContent();
  stage.replaceChildren();
  stage.dataset.mode=stageMode;
  stage.setAttribute('aria-label',say('Trải nghiệm dự án','Project experience'));
  if(stageMode==='info'){infoBody();return;}
  if(stageMode==='media'){mediaBody();return;}
  stageCleanup=mountStagePreview({
   container:stage,
   work,
   direction,
   onPlay:()=>{customClip=null;setStage('media');},
   onPlayClip:(src,label)=>playCustomClip(src,label),
   onPhoto:openPhoto,
   notice,
  });
  direction=0;
 }
 function render(){
  if(dead)return;
  const nextWork=getWork()||catalog[0];if(!nextWork)return;
  const nextLocale=language(),changed=work?.id!==nextWork.id,translated=locale!==nextLocale;
  if(!changed&&!translated)return;
  if(changed){revision++;customClip=null;clearStageContent();stopPlayer();stageMode='preview';notice='';}
  if(translated){locale=nextLocale;fillSelector();if(!changed&&stageMode!=='media'){revision++;}}
  work=nextWork;root.lang=locale;
  left.setAttribute('aria-label',say('Màn 01: hồ sơ người sáng tạo','Screen 01: creator profile'));
  main.setAttribute('aria-label',say('Màn 02: trình diễn tác phẩm','Screen 02: live showcase'));
  right.setAttribute('aria-label',say('Màn 03: hồ sơ & tài liệu chi tiết','Screen 03: deep dossier'));
  paintLeft();paintRight();paintControls();
  if(changed||stageMode!=='media')paintStage();
 }
 function suspend(){
  clearStageContent();
  if(player?.tagName==='VIDEO')player.pause();
  else if(player?.tagName==='IFRAME'){revision++;customClip=null;stopPlayer();stageMode='preview';stage.replaceChildren();}
 }
 function setVisible(on,interactive=on){
  root.inert=!interactive;
  if(dead||on===visible)return;
  visible=on;if(!on)root.hidden=true;
  if(!on){window.dispatchEvent(new CustomEvent('orbita-cabin-demo-command',{detail:'interrupt'}));hovered=null;swipe=null;delete stage.dataset.gesturing;stage.style.removeProperty('--sd-drag-x');stage.style.removeProperty('--sd-drag-glow');}
  document.body.classList.toggle('spatial-deck-live',on);
  if(!on)suspend();
  else if(work&&!stage.children.length){paintStage();paintControls();}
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
   for(const pt of corners){
    v.fromArray(pt).applyMatrix4(mesh.matrixWorld);
    if(eye.copy(v).applyMatrix4(camera.matrixWorldInverse).z>=-.05){valid=false;break;}
    v.project(camera);
    if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.z<-1||v.z>1){valid=false;break;}
    q.push({x:clip.left+(v.x+1)*vw*.5,y:clip.top+(1-v.y)*vh*.5});
   }
   if(!valid){p.hidden=true;continue;}
   const x0=Math.min(...q.map(pt=>pt.x)),x1=Math.max(...q.map(pt=>pt.x)),y0=Math.min(...q.map(pt=>pt.y)),y1=Math.max(...q.map(pt=>pt.y));
   const pw=x1-x0,ph=y1-y0;
   // The front face must have positive signed area and a visible usable part.
   const area=q.reduce((s,a,j)=>{const b=q[(j+1)%4];return s+a.x*b.y-b.x*a.y;},0);
   const ix=Math.max(0,Math.min(x1,clip.right)-Math.max(x0,clip.left));
   const iy=Math.max(0,Math.min(y1,clip.bottom)-Math.max(y0,clip.top));
   if(area<=0||pw<75||ph<35||ix*iy<.18*pw*ph){p.hidden=true;continue;}
   const [w,h]=dimensions.get(i),matrix=matrixForQuad(q,w,h);
   if(!matrix){p.hidden=true;projectionMatrices.delete(i);continue;}
   p.__orbitaGlassQuad=q; // Share the exact live corners with the spatial legend.
   projectionMatrices.set(i,matrix);
   const transform='matrix3d('+matrix.map(n=>Number(n.toFixed(9))).join(',')+')';
   if(lastTransforms.get(i)!==transform){p.style.transform=transform;lastTransforms.set(i,transform);}
   if(p.hidden)p.hidden=false;
  }
  // Reveal atomically only after CSS and physical-glass transforms exist.
  root.hidden=false;
 }
 setSizes(false);render();
 return {
  render,project,setVisible,suspend,relative,changeView,setGate,
  dispose(){
   if(dead)return;
   setVisible(false);dead=true;revision++;
   window.removeEventListener('keydown',key,true);
   window.removeEventListener('message',parentKeyMessage);
   window.removeEventListener('orbita-project-step',physical);
   clearStageContent();stopPlayer();
   root.remove();style.remove();editorial.remove();
   document.body.classList.remove('spatial-deck-live');
  }
 };
}
