import * as THREE from 'three';
import {portfolio,media,social,statuses} from 'ship/portfolioData';

const works=new Map(portfolio.works.map(w=>[w.id,w]));
const palette={'live-production':'#604d77','film-content':'#94452f','games-interactive':'#8a633e','digital-products':'#286153','music-performance':'#556b5f','research-experiments':'#576378'};
const homeRects=[{x:650,y:0,w:380,h:380},{x:0,y:0,w:640,h:640},{x:1040,y:0,w:380,h:380},{x:650,y:390,w:250,h:250},{x:910,y:390,w:250,h:250},{x:1170,y:390,w:250,h:250},{x:0,y:650,w:380,h:380}];
const words={'live-production':['Sân khấu.','Stage.'],'film-content':['Thước phim.','Story.'],'music-performance':['Âm sắc.','Resonance.'],'games-interactive':['Chơi.','Play.'],'digital-products':['Kiến tạo.','Build.'],'research-experiments':['Khám phá.','Discover.']};
const titleLines={'que-qua-quao':'Que Quá\nQuao','mot-chut-yeu-thuong-3':'Một Chút\nYêu Thương 3','neu-ngay-mai':'Nếu\nNgày Mai','china-town':'CHINA\nTOWN',mathpath:'MathPath','apex-chaos':'APEX\nCHAOS'};
const svgPaths={
 linkedin:'M5 8v13M5 4v.1M10 21V8h4v2c2-4 7-2 7 2v9M14 12v9',
 facebook:'M15 22V12h4l1-4h-5V6c0-2 1-2 5-2V1h-4c-4 0-6 2-6 6v1H6v4h4v10',
 instagram:'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5ZM17 7h.01M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 tiktok:'M14 3v12a5 5 0 1 1-5-5M14 3c0 4 3 6 7 6',
 github:'M9 21v-4c-4 1-6-1-6-4M15 21v-4c4-1 5-3 5-6 0-2-1-3-2-4l.1-4-4 2a10 10 0 0 0-4 0L6 3v4c-1 1-2 2-2 4 0 3 2 5 5 6',
 discord:'M8 4 4 5 1 18l5 3 2-3M16 4l4 1 3 13-5 3-2-3M5 8c4-3 10-3 14 0M6 17c4 2 8 2 12 0M8 12v2M16 12v2',
};
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;}
function button(text,action,cls=''){const n=el('button',cls,text);n.type='button';n.addEventListener('click',action);return n;}
function link(item){const n=el('a','ex-link',item.label+' ↗');n.href=item.url;n.target='_blank';n.rel='noopener noreferrer';return n;}

// Project native HTML into the original screen UV corners using the actual
// off-axis camera. No new geometry, camera pose, CSS perspective approximation,
// per-hover texture uploads, or separate portfolio page.
export function createExhibition(){
 const root=el('div','hx9-exhibition');root.hidden=true;document.body.append(root);
 const panels=new Map(),tiles=new Map(),images=new Map(),pendingImages=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let disposed=false,active=false,charging=false,lang='vi',filter='home',focus=null,pinned=false,visible=[...portfolio.home_order];
 let hoverTimer=0,lastMoveX=-1,lastMoveY=-1,hoverKey=null,prepared=false,loadPromise=null,flashing=false,identityLang=null,identityContribution=null;
 const reveals=new Map();
 const tx=v=>typeof v==='string'?v:v?.[lang]??'';
 const say=(vi,en)=>lang==='vi'?vi:en;
 const section=id=>portfolio.sections.find(s=>s.id===id);
 const accent=id=>media[id]?.color??palette[works.get(id)?.section]??'#476457';
 const left=el('section','ex-panel ex-identity'),center=el('section','ex-panel ex-center'),right=el('section','ex-panel ex-proof');
 left.setAttribute('aria-label','Identity · Lê Quốc Khánh');center.setAttribute('aria-label','Living Bento Gallery');right.setAttribute('aria-label','Explore & Proof');root.append(left,center,right);
 const surfaces=new Map([[2,{element:left,w:1024,h:758}],[0,{element:center,w:1536,h:730}],[3,{element:right,w:1024,h:758}]]);
 const galleryHead=el('header','ex-gallery-head'),galleryTitle=el('span'),galleryHint=el('span');
 const reset=button('↶',()=>resetFocus(),'ex-reset');reset.title='Escape · Trở về gallery';reset.setAttribute('aria-label','Trở về gallery');
 const language=button('EN',()=>{lang=lang==='vi'?'en':'vi';renderAll();},'ex-language');
 galleryHead.append(galleryTitle,galleryHint,reset,language);
 const viewport=el('div','ex-gallery-viewport'),board=el('div','ex-board');board.setAttribute('role','list');viewport.append(board);
 const caption=el('footer','ex-gallery-caption');center.append(galleryHead,viewport,caption);
 const readingHint=button('E · TIẾN GẦN TRIỂN LÃM',()=>window.dispatchEvent(new Event('orbita-reading-toggle')),'ex-reading-hint');center.append(readingHint);
 const readingState=e=>{root.dataset.reading=String(e.detail);readingHint.textContent=e.detail?say('E · TRỞ VỀ GHẾ LÁI','E · RETURN TO FLIGHT'):say('E · TIẾN GẦN TRIỂN LÃM','E · LEAN INTO THE EXHIBITION');};
 window.addEventListener('orbita-reading-state',readingState);
 const stop=e=>e.stopPropagation();
 // Events inside a screen don't also steer/boost the ship. Flight controls
 // outside the displays remain completely unchanged.
 for(const type of ['pointermove','pointerdown','pointerup','click','wheel'])root.addEventListener(type,stop);
 root.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation();});
 const onEscape=e=>{if(e.key==='Escape'&&active&&!charging){e.preventDefault();resetFocus();}};
 window.addEventListener('keydown',onEscape);
 const onCommand=e=>{if(!active||charging)return;if(e.detail==='next'){const i=visible.indexOf(focus);select(visible[(i+1)%visible.length],true);}else if(e.detail==='reset')resetFocus();else if(e.detail==='language'){lang=lang==='vi'?'en':'vi';renderAll();}};
 window.addEventListener('orbita-exhibition-command',onCommand);
 const onFlight=e=>{flashing=e.detail==='flash';if(flashing)park();};
 window.addEventListener('orbita-exhibition-flight',onFlight);
 function reveal(node,key,delay=0){
  reveals.get(key)?.cancel();if(reduced.matches||charging)return;
  const animation=node.animate([{opacity:.15,transform:'translateY(20px)'},{opacity:1,transform:'none'}],{duration:560,delay,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
  reveals.set(key,animation);
 }
 function theme(){const w=works.get(focus);root.dataset.focused=String(!!w);root.dataset.discipline=w?.section??'';root.style.setProperty('--ex-accent',w?accent(w.id):'#bc9871');root.style.setProperty('--ex-art',w&&images.get(w.id)?`url("${new URL(media[w.id].src,document.baseURI).href}")`:'none');}

 function imageFor(id,cls){
  const spec=media[id];if(!spec)return null;
  const img=el('img',cls);img.alt=id==='portrait'?portfolio.person.name:tx(works.get(id)?.title);img.decoding='async';img.draggable=false;img.style.objectPosition=spec.position??'50% 50%';
  const url=new URL(spec.src,document.baseURI).href;
  if(images.get(id))img.src=url;else if(images.has(id)){img.hidden=true;}else pendingImages.push({id,img,url});
  img.addEventListener('error',()=>{img.hidden=true;img.parentElement?.classList.add('ex-media-unavailable');});return img;
 }
 async function load(id){
  if(disposed||images.has(id)||!media[id])return;
  const image=new Image();image.decoding='async';image.fetchPriority='low';image.src=new URL(media[id].src,document.baseURI).href;
  try{await image.decode();if(disposed)return;images.set(id,image);}catch{if(disposed)return;images.set(id,null);}
  for(let i=pendingImages.length-1;i>=0;i--){const p=pendingImages[i];if(p.id===id){if(images.get(id))p.img.src=p.url;else{p.img.hidden=true;p.img.parentElement?.classList.add('ex-media-unavailable');}pendingImages.splice(i,1);}}
 }
 function prepare(){
  if(loadPromise)return loadPromise;
  // Hidden screens otherwise defer font loading until docking. Warm local
  // Vietnamese glyphs now, without adding fonts to the ship readiness gate.
  if(document.fonts)void Promise.all([
   document.fonts.load('500 32px "Cormorant Garamond"','Lê Quốc Khánh — Đặng Thùy'),
   document.fonts.load('600 24px Manrope','Lê Quốc Khánh — Đặng Thùy'),
  ]).catch(()=>{});
  // At most two image decodes, then a paint opportunity. Never gate assembly.
  const ids=['portrait',...portfolio.home_order];
  loadPromise=(async()=>{for(let i=0;i<ids.length&&!disposed;i+=2){await Promise.all(ids.slice(i,i+2).map(load));await new Promise(r=>setTimeout(r,32));}prepared=true;for(const id of visible)void load(id);})();return loadPromise;
 }
 function renderIdentity(){
  if(identityLang!==lang){
   const top=el('div','ex-person'),portrait=el('figure','ex-portrait');portrait.append(imageFor('portrait',''),el('figcaption','',say('CHÂN DUNG / LÊ QUỐC KHÁNH','PORTRAIT / LÊ QUỐC KHÁNH')));
   const name=el('div','ex-name'),heading=el('h1');heading.setAttribute('aria-label',portfolio.person.name);heading.append(el('span','ex-given','LÊ QUỐC'),el('span','ex-surname','Khánh'));
   name.append(el('span','ex-kicker','ORBITA / THE CREATOR'),heading,el('p','ex-profession',tx(portfolio.person.role)));top.append(portrait,name,el('span','ex-person-mark','K.'));
   const lead=el('p','ex-lead',tx(portfolio.person.lead));identityContribution=el('div','ex-contribution');identityContribution.setAttribute('aria-live','polite');
   left.replaceChildren(top,lead,identityContribution,el('footer','ex-education',portfolio.person.education));identityLang=lang;
  }
  const contribution=identityContribution;contribution.replaceChildren();
  const w=works.get(focus);contribution.append(el('span','ex-kicker',w?'MY CONTRIBUTION':say('THỰC HÀNH ĐA LĨNH VỰC','MULTIDISCIPLINARY PRACTICE')));
  if(w){contribution.append(el('h2','',tx(w.title)),el('p','ex-role',tx(w.role)));const list=el('ul');for(const item of w.contributions??[])list.append(el('li','',tx(item)));contribution.append(list);}
  else{contribution.append(el('p','ex-intro',tx(portfolio.person.intro)));const areas=el('div','ex-capabilities');for(const s of portfolio.sections)areas.append(el('span','',tx(s.label)));contribution.append(areas);}
  if(focus)reveal(contribution,'identity',60);
 }
 function renderProof(){
  const head=el('header','ex-explore-title');head.append(el('span','ex-kicker','EXPLORE & PROOF'),button(say('Tuyển chọn ↗','Selected ↗'),()=>setFilter('home'),'ex-home'));
  const filters=el('nav','ex-filters');filters.setAttribute('aria-label',say('Sáu lĩnh vực','Six disciplines'));
  for(const [i,s] of portfolio.sections.entries()){const b=button('',()=>setFilter(s.id));b.append(el('span','ex-field-number',String(i+1).padStart(2,'0')),el('span','',tx(s.label)),el('span','ex-field-arrow','↗'));b.setAttribute('aria-pressed',String(filter===s.id));filters.append(b);}
  const proof=el('div','ex-evidence');proof.setAttribute('aria-live','polite');const w=works.get(focus);
  if(w){
   const word=words[w.section];proof.append(el('span','ex-proof-word',word?.[lang==='vi'?0:1]??''));
   proof.append(el('span','ex-kicker',tx(section(w.section)?.label)),el('h2','',tx(w.title)));const status=statuses[w.status];proof.append(el('p','ex-status',status?.[lang==='vi'?0:1]??w.status));
   proof.append(el('p','ex-outcome',tx(w.outcome?.text)||tx(w.tagline)));
   const links=el('div','ex-proof-links');for(const l of w.links??[])links.append(link(l));proof.append(links);
   if(!w.links?.length)proof.append(el('p','ex-note',say('Chưa có liên kết công khai trong hồ sơ.','No public link in the source record.')));
   if(media[w.id])proof.append(el('p','ex-credit',media[w.id].credit));
  }else{
   proof.append(el('span','ex-kicker',say('XEM · NGHE · CHƠI · KHÁM PHÁ','WATCH · LISTEN · PLAY · EXPLORE')),el('h2','ex-proof-intro',say('Một ý tưởng.\nNhiều thế giới.','One idea.\nMany worlds.')));
   proof.append(el('p','ex-outcome',filter==='home'?say('19 tác phẩm. Sáu lĩnh vực. Khám phá một tác phẩm để xem phần tôi đóng góp và nguồn gốc của nó.','19 works. Six disciplines. Explore a work to discover my contribution and its original source.'):tx(section(filter)?.intro)));
  }
  const socials=el('nav','ex-socials');socials.setAttribute('aria-label','Social profiles');
  for(const id of ['linkedin','facebook','instagram','tiktok','github','discord']){
   const url=social[id],n=el(url?'a':'span','ex-social'+(url?'':' ex-unverified')),label=id[0].toUpperCase()+id.slice(1);
   if(url){n.href=url;n.target='_blank';n.rel='noopener noreferrer';}else{n.setAttribute('aria-disabled','true');n.tabIndex=0;}
   n.title=label+(url?'':say(' · Chưa xác thực liên kết',' · Link not verified'));n.setAttribute('aria-label',n.title);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',svgPaths[id]);svg.append(path);n.append(svg,el('span','ex-social-label',label));socials.append(n);
  }
  right.replaceChildren(head,filters,proof,socials);if(focus)reveal(proof,'proof',120);
 }
 function makeTile(id,i){
  const w=works.get(id),article=el('article','ex-tile');article.style.setProperty('--work-color',accent(id));article.dataset.id=id;article.dataset.discipline=w.section;article.setAttribute('role','listitem');
  const hit=button('',()=>select(id,focus===id?!pinned:true),'ex-tile-hit');hit.setAttribute('aria-label',tx(w.title));hit.setAttribute('aria-expanded','false');
  const visual=el('div','ex-tile-visual'),img=imageFor(id,'ex-work-image');if(img)visual.append(img);
  else{visual.classList.add('ex-editorial');visual.append(el('span','ex-editorial-word',tx(w.title)),el('span','ex-editorial-note',say('ẤN BẢN CHỮ · CHƯA CÓ ẢNH','TYPOGRAPHIC EDITION · NO PHOTO')));}
  const label=el('div','ex-tile-label');label.append(el('span','ex-tile-category',tx(section(w.section)?.label)),el('h2','',titleLines[id]??tx(w.title)),el('span','ex-tile-arrow','↗'));
  const folio=el('span','ex-tile-folio',String(portfolio.works.indexOf(w)+1).padStart(2,'0'));folio.setAttribute('aria-hidden','true');hit.append(visual,label,folio);
  const detail=el('div','ex-tile-detail');detail.hidden=true;
  detail.append(el('span','ex-kicker',tx(section(w.section)?.label)),el('h2','',tx(w.title)),el('p','ex-headline',tx(w.headline)),el('p','ex-story',tx(w.summary)),el('p','ex-inline-role',tx(w.role)));
  const more=el('details','ex-more');more.append(el('summary','',say('Câu chuyện & đóng góp','Story & contribution')),el('p','',tx(w.detail)));for(const c of w.contributions??[])more.append(el('p','',tx(c)));if(w.outcome)more.append(el('p','',tx(w.outcome.text)));detail.append(more);
  const actions=el('div','ex-detail-actions');if(w.links?.[0])actions.append(link(w.links[0]));actions.append(button(say('Ghim tác phẩm','Pin work'),()=>select(id,!pinned),'ex-pin'));detail.append(actions);article.append(hit,detail);board.append(article);
  article.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch'||pinned||focus===id||charging)return;
   // A tile reflowing under a stationary pointer cannot cause a hover cascade.
   if(Math.abs(e.clientX-lastMoveX)+Math.abs(e.clientY-lastMoveY)<2)return;lastMoveX=e.clientX;lastMoveY=e.clientY;
   if(hoverKey===id)return;clearTimeout(hoverTimer);hoverKey=id;hoverTimer=setTimeout(()=>{hoverKey=null;select(id,false);},65);
  });
  article.addEventListener('pointerleave',()=>{if(hoverKey===id){clearTimeout(hoverTimer);hoverKey=null;}});
  hit.addEventListener('focus',()=>{if(!pinned&&hit.matches(':focus-visible'))select(id,false);});
  return {id,article,hit,detail,rect:homeRects[i],animation:null};
 }
 function layout(animate=true){
  const chosen=focus&&tiles.get(focus);let rail=0;const rightAligned=(homeRects[visible.indexOf(focus)]?.x??0)>710;
  for(const [i,id] of visible.entries()){
   const t=tiles.get(id);let r;
   if(!chosen)r=visible.length===2?{x:i*780,y:0,w:640,h:640}:visible.length===3?[{x:0,y:0,w:640,h:640},{x:650,y:0,w:500,h:500},{x:1170,y:390,w:250,h:250}][i]:homeRects[i];
   else if(id===focus)r={x:rightAligned?390:0,y:0,w:1030,h:640};
   else{const j=rail++,base=rightAligned?0:1040;r=visible.length>6?{x:base+j%2*195,y:20+Math.floor(j/2)*195,w:185,h:185}:j===0?{x:base+65,y:0,w:250,h:250}:{x:base+(j-1)%2*195,y:260+Math.floor((j-1)/2)*195,w:185,h:185};}
   let previous=t.rect;
   if(t.animation?.playState==='running'&&t.fromRect){
    const progress=t.animation.effect.getComputedTiming().progress??1;
    previous=Object.fromEntries(['x','y','w','h'].map(k=>[k,t.fromRect[k]+(t.rect[k]-t.fromRect[k])*progress]));
   }
   t.animation?.cancel();t.animation=null;
   Object.assign(t.article.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',zIndex:id===focus?'2':'1'});
   const selected=id===focus;t.article.classList.toggle('ex-expanded',selected);t.article.classList.toggle('ex-small',!selected&&r.w<=250);t.article.classList.toggle('ex-large',!selected&&r.w>=500);t.detail.hidden=!selected;t.hit.setAttribute('aria-expanded',String(selected));t.hit.setAttribute('aria-pressed',String(selected&&pinned));
   t.article.querySelector('.ex-pin').textContent=selected&&pinned?say('Đã ghim · Esc để trở về','Pinned · Esc to return'):say('Ghim tác phẩm','Pin work');
   // One layout commit per selection; compositor-only transform animation.
   if(animate&&!reduced.matches&&previous)t.animation=t.article.animate([{transform:`translate(${previous.x-r.x}px,${previous.y-r.y}px) scale(${previous.w/r.w},${previous.h/r.h})`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
   t.fromRect=previous;
   t.rect=r;
  }
  board.style.height=visible.length>6&&!focus?'1030px':'640px';if(focus)viewport.scrollTop=0;
  galleryHint.textContent=focus?(pinned?say('ĐÃ GHIM · ESC ĐỂ TRỞ VỀ','PINNED · ESC TO RETURN'):say('CLICK ĐỂ GHIM · ESC ĐỂ TRỞ VỀ','CLICK TO PIN · ESC TO RETURN')):say('HOVER ĐỂ KHÁM PHÁ · CLICK ĐỂ GHIM','HOVER TO EXPLORE · CLICK TO PIN');
  caption.textContent=focus?tx(works.get(focus).tagline):visible.length>6?say('Cuộn trong gallery để khám phá đủ 7 tác phẩm ↓','Scroll inside the gallery to explore all 7 works ↓'):say('Một thế giới sáng tạo, nhiều cách chạm tới khán giả.','One creative practice, many ways to reach an audience.');
 }
 function select(id,pin){if(disposed||charging||!visible.includes(id))return;clearTimeout(hoverTimer);hoverKey=null;if(focus===id&&pinned===pin)return;const changed=focus!==id;focus=id;pinned=pin;theme();if(changed){renderIdentity();renderProof();}layout();if(changed)reveal(tiles.get(id).detail,'story',160);announce();}
 function resetFocus(){clearTimeout(hoverTimer);hoverKey=null;focus=null;pinned=false;theme();renderIdentity();renderProof();layout();announce();}
 function setFilter(id){filter=id;focus=null;pinned=false;visible=id==='home'?[...portfolio.home_order]:[...section(id).work_ids];viewport.scrollTop=0;renderAll();if(prepared)for(const id of visible)void load(id);}
 function announce(){window.dispatchEvent(new CustomEvent('orbita-exhibition-selection',{detail:{title:focus?tx(works.get(focus).title):'',pinned}}));}
 function renderAll(){clearTimeout(hoverTimer);hoverKey=null;for(const t of tiles.values())t.animation?.cancel();tiles.clear();for(let i=pendingImages.length-1;i>=0;i--)if(!left.contains(pendingImages[i].img))pendingImages.splice(i,1);board.replaceChildren();theme();root.lang=lang;language.textContent=lang==='vi'?'EN':'VI';language.setAttribute('aria-label',lang==='vi'?'Switch to English':'Chuyển sang tiếng Việt');galleryTitle.textContent=filter==='home'?say('TUYỂN TẬP / 06','SELECTED / 06'):tx(section(filter)?.label).toUpperCase();visible.forEach((id,i)=>tiles.set(id,makeTile(id,i)));renderIdentity();renderProof();layout(false);}
 renderAll();

 function attach(screen){
  const surface=surfaces.get(screen.index);if(!surface||panels.has(screen.index))return false;
  const g=screen.mesh.geometry,uv=g.attributes.uv,pos=g.attributes.position;if(!uv||!pos)return false;
  const corners=[[0,1],[1,1],[1,0],[0,0]].map(([u,v])=>{let best=0,d=Infinity;for(let i=0;i<uv.count;i++){const q=(uv.getX(i)-u)**2+(uv.getY(i)-v)**2;if(q<d){d=q;best=i;}}return new THREE.Vector3().fromBufferAttribute(pos,best);});
  panels.set(screen.index,{...surface,mesh:screen.mesh,corners,projected:corners.map(()=>new THREE.Vector3())});return true;
 }
 function project(camera,width,height,enabled,warp){
  if(disposed)return;active=enabled;charging=warp;const show=enabled&&!flashing&&!document.hidden;if(root.hidden===show)root.hidden=!show;const inert=!show||warp;if(root.inert!==inert)root.inert=inert;
  // Only docked screens receive HTML: fabrication keeps its original WebGL
  // occlusion. After docking, use exact UV projection including camera shake.
  for(const p of panels.values()){
   if(!show)continue;for(let i=0;i<4;i++){const v=p.projected[i];v.copy(p.corners[i]).applyMatrix4(p.mesh.matrixWorld).project(camera);v.x=(v.x+1)*width/2;v.y=(1-v.y)*height/2;}
   const [a,b,c,d]=p.projected;
   if(p.projected.some(v=>v.z>=1||v.z<=-1)||((b.x-a.x)*(d.y-a.y)-(b.y-a.y)*(d.x-a.x))<=0){p.element.style.visibility='hidden';continue;}
   const dx1=b.x-c.x,dx2=d.x-c.x,dy1=b.y-c.y,dy2=d.y-c.y,dx3=a.x-b.x+c.x-d.x,dy3=a.y-b.y+c.y-d.y,den=dx1*dy2-dx2*dy1;
   if(Math.abs(den)<1e-8){p.element.style.visibility='hidden';continue;}
   const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den,ax=(b.x-a.x+g*b.x)/p.w,ay=(b.y-a.y+g*b.y)/p.w,bx=(d.x-a.x+h*d.x)/p.h,by=(d.y-a.y+h*d.y)/p.h;
   p.element.style.visibility='visible';p.element.style.transform=`matrix3d(${ax},${ay},0,${g/p.w},${bx},${by},0,${h/p.h},0,0,1,0,${a.x},${a.y},0,1)`;
  }
 }
 function park(){root.hidden=true;root.inert=true;}
 function dispose(){disposed=true;clearTimeout(hoverTimer);for(const a of reveals.values())a.cancel();for(const t of tiles.values())t.animation?.cancel();window.removeEventListener('keydown',onEscape);window.removeEventListener('orbita-exhibition-command',onCommand);window.removeEventListener('orbita-exhibition-flight',onFlight);window.removeEventListener('orbita-reading-state',readingState);root.remove();images.clear();pendingImages.length=0;panels.clear();}
 return {attach,prepare,project,park,dispose};
}
