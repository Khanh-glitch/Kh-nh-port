import {language,say,localeControls} from './deck-locale.js';
import {documentFor,mountReadme} from './readme-reader.js';
import {file,categories,localWork} from './recruiter-catalog.js';
const el=(t,k,v)=>{const e=document.createElement(t);if(k)e.className=k;if(v!==undefined)e.textContent=v;return e;};
const button=(title,handler,cls='mrd-button')=>{const e=el('button',cls,title);e.type='button';e.addEventListener('click',handler);return e;};
const safe=(s)=>{try{const u=new URL(s,location.href);return u.protocol==='https:'||u.origin===location.origin?u.href:null;}catch{return null;}};
function link(title,url,cls='mrd-button'){
 const a=el('a',cls,title+' ↗');a.href=safe(url)??'#';a.target='_blank';a.rel='noopener noreferrer';return a;
}
export function poster(w,{eager=false,art=null}={}) {
 const a=el('div','mrd-poster');a.style.setProperty('--tone',w.color);
 const initial=w.name.split(/\s+/).map(x=>x.match(/\p{L}/u)?.[0]??'').filter(Boolean).slice(0,3).join('').toUpperCase();
 a.append(el('span',null,initial));
 if(art||w.image){const i=el('img');i.alt='';i.loading=eager?'eager':'lazy';i.decoding='async';i.dataset.pending="1";i.onload=()=>{delete i.dataset.pending;};i.onerror=()=>i.remove();i.src=file(art||w.image);if(i.complete&&i.naturalWidth)delete i.dataset.pending;a.append(i);}
 return a;
}
function blocks(root,w,blocks){
 for(const item of blocks) {
  if(item.k==='h'){const node=el('h3',null,item.t);node.id=item.id??'';root.append(node);}
  if(item.k==='p'){root.append(el('p',null,item.t));}
  if(item.k==='img'&&safe(item.src)){const i=el('img','mrd-doc-image');i.src=safe(item.src);i.alt=item.t??'';i.loading='lazy';root.append(i);}
  if(item.k==='list'){const list=el('ul');for(const s of item.items)list.append(el('li',null,s));root.append(list);}
  if(item.k==='link'&&safe(item.src)){root.append(link(item.t,item.src,'mrd-doc-link'));}
  if(item.k==='code'){const pre=el('pre');pre.append(el('code',null,item.t));root.append(pre);}
  if(item.k==='table') {
   const viewport=el('div','mrd-table-wrap'), table=el('table'), head=el('thead'), body=el('tbody'), th=el('tr');
   for(const t of item.head??[])th.append(el('th',null,t));
   head.append(th);for(const ts of item.rows??[]){const tr=el('tr');for(const v of ts)tr.append(el('td',null,v));body.append(tr);}
   table.append(head,body);viewport.append(table);root.append(viewport);
  }
 }
}
export function createDeckUI(catalog, getWork, choose, launch, beforeOverlay=()=>{}, navigation=null) {
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./recruiter-deck.css',import.meta.url);document.head.append(stylesheet);
 const dock=el('nav','mrd-dock');dock.hidden=true;dock.setAttribute('aria-label',say('Điều khiển trưng bày','Cockpit controls'));
 const byId=id=>catalog.find(w=>w.id===id);
 const kicker=el('span','mrd-kicker',say('HX‑9 / ĐANG XEM','HX‑9 / VIEWING'));
 const name=el('strong','mrd-current');name.setAttribute('aria-live','polite');
 const all=button(say('Đổi dự án','Change project'),()=>open('archive'),'mrd-button mrd-project-fallback');all.setAttribute('aria-haspopup','dialog');
 const quick=button(say('Mở tác phẩm','Open project'),()=>open('show'),'mrd-open');
 const langs=localeControls();
 const explore=button(say('Khám phá đảo','Explore island'),launch,'mrd-launch');
 let viewMode='dock';
 const focus=navigation?button(say('Màn chính','Main screen'),navigation.focus,'mrd-button mrd-focus'):null;
 const viewLabel=()=>{if(focus){focus.textContent=viewMode===0?say('Ba màn','Three screens'):say('Màn chính','Main screen');focus.setAttribute('aria-label',focus.textContent);}};
 dock.append(kicker,name,all,quick);if(focus)dock.append(focus);dock.append(langs.row,explore);
 document.body.append(dock);
 const panel=el('dialog','mrd-dialog');panel.id='mrd-catalogue-dialog';panel.setAttribute('aria-labelledby','mrd-dialog-title');document.body.append(panel);
 all.setAttribute('aria-controls',panel.id);
 const bezel=el('div','mrd-bezel-layer');bezel.hidden=true;
 const bezelSwitches=new Map();
 for(const [index,loc] of [[2,'trái'],[0,'giữa'],[3,'phải']]) {
  const key=button('',()=>open('archive',key),'mrd-bezel-switch');key.dataset.bezelScreen=String(index);key.hidden=true;
  key.setAttribute('aria-label','Đổi dự án · màn '+loc);key.setAttribute('aria-haspopup','dialog');key.setAttribute('aria-controls',panel.id);
  key.append(el('span','mrd-bezel-cap'),el('span','mrd-bezel-engraving',say('Đổi dự án','Change project')));
  bezelSwitches.set(index,key);bezel.append(key);
 }
 document.body.append(bezel);
 const assetModal=el('dialog','mrd-dialog mrd-image-dialog');assetModal.setAttribute('aria-label',say('Ảnh phóng to','Enlarged image'));document.body.append(assetModal);
 let zoomFocus=null;
 assetModal.addEventListener('click',e=>{if(e.target===assetModal)assetModal.close();});
 assetModal.addEventListener('close',()=>{if(assetModal.open)return;assetModal.replaceChildren();if(zoomFocus?.isConnected)zoomFocus.focus({preventScroll:true});zoomFocus=null;});
 for(const t of ['keydown','keyup'])assetModal.addEventListener(t,e=>e.stopPropagation());
 let revision=0,prevFocus=null,scope='all',find='',timer=0;
 const overlayState=open=>{if(parent!==window)parent.postMessage({type:'MENNIVERSE_DECK_MODAL',open},location.origin);};
 function update(){const w=getWork();name.textContent=w?.name??'';dock.style.setProperty('--tone',w?.color??'#9fdbbc');langs.update();viewLabel();
  dock.setAttribute('aria-label',say('Điều khiển trưng bày','Cockpit controls'));all.textContent=say('Đổi dự án','Change project');quick.textContent=say('Mở tác phẩm','Open project');explore.textContent=say('Khám phá đảo','Explore island');kicker.textContent=say('HX‑9 / ĐANG XEM','HX‑9 / VIEWING');
  for(const [i,key]of bezelSwitches){key.setAttribute('aria-label',say('Đổi dự án · màn '+({2:'trái',0:'giữa',3:'phải'}[i]),'Change project · '+({2:'left',0:'centre',3:'right'}[i])+' display'));key.querySelector('.mrd-bezel-engraving').textContent=say('Đổi dự án','Change project');}
 }
 // Release video buffers/audio or a running game before clearing its panel.
 function stopPanelMedia(){
  for(const v of panel.querySelectorAll('video.mrd-video')){v.pause();v.removeAttribute('src');v.load();v.remove();}
  for(const f of panel.querySelectorAll('iframe.mrd-player'))f.remove();
 }
 function close(){if(panel.open){stopPanelMedia();panel.close();}}
 panel.addEventListener('cancel',event=>{event.preventDefault();close();});
 panel.addEventListener('click',e=>{if(e.target===panel)close();});
 // Native close is dispatched asynchronously; a newly reopened catalogue owns its contents.
 panel.addEventListener('close',()=>{if(panel.open)return;stopPanelMedia();revision++;clearTimeout(timer);panel.replaceChildren();panel.dataset.mode='';overlayState(false);(prevFocus instanceof HTMLElement&&prevFocus.isConnected?prevFocus:document.querySelector(".mrd-quick-nav button")??all).focus({preventScroll:true});});
 for(const typ of ['keydown','keyup'])panel.addEventListener(typ,e=>e.stopPropagation());
 function open(mode,opener=null){
  const w=localWork(getWork());if(!w)return;
  if(!panel.open)prevFocus=opener??document.activeElement;
  beforeOverlay();stopPanelMedia();
  if(mode==='archive'){scope='all';find='';}
  revision++;const now=revision;clearTimeout(timer);
  panel.replaceChildren();panel.dataset.mode=mode;panel.style.setProperty('--tone',w.color);
  const top=el('header','mrd-dialog-head');const heading=el('div');
  heading.append(el('p','mrd-kicker',mode==='archive'?say('MENNIVERSE / DANH MỤC','MENNIVERSE / PROJECTS'):mode==='read'?say('HỒ SƠ TÁC PHẨM','PROJECT DOSSIER'):say('MÀN HÌNH TRÌNH CHIẾU','MEDIA DISPLAY')));
  const title=el('h2',null,mode==='archive'?say('Tất cả dự án','All projects'):w.name);title.id='mrd-dialog-title';heading.append(title);
  const quit=button(say('Đóng ×','Close ×'),close);quit.autofocus=mode!=='archive';top.append(heading,quit);panel.append(top);
  if(mode==='archive')buildArchive();else if(mode==='read')buildRead(w,now);else buildMedia(w);
  if(!panel.open){panel.showModal();overlayState(true);}
  panel.querySelector(mode==='archive'&&!matchMedia('(pointer:coarse)').matches?'input':'.mrd-dialog-head button')?.focus({preventScroll:true});
 }
 function buildArchive(){
  const tools=el('div','mrd-archive-tools');const search=el('input','mrd-search');search.type='search';search.placeholder=say('Tìm tên hoặc phần việc…','Find project or role…');search.setAttribute('aria-label',say('Tìm dự án','Find project'));search.value=find;
  const filters=el('div','mrd-filters');const summary=el('p','mrd-count');summary.setAttribute('aria-live','polite');const list=el('div','mrd-cards');
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d');
  function render(){
   const query=normalize(find.trim());const results=catalog.filter(v=>(scope==='all'||scope===v.type)&&(!query||normalize(v.name+' '+localWork(v).tagline+' '+localWork(v).role).includes(query)));
   summary.textContent=results.length+' / '+catalog.length +say(' dự án',' projects');list.replaceChildren();
   for(const [position,w] of results.entries()){
    const art=w.cover||w.jacket||null;
    const card=button('',()=>{choose(w.id);close();},'mrd-card');card.style.setProperty('--tone',w.color);
    card.dataset.work=w.id; if(w.cover)card.classList.add('mrd-card-original');
    if(w.id===getWork()?.id)card.setAttribute('aria-current','true');
    card.append(poster(w,{art,eager:Boolean(art)||position<6}),el('span','mrd-kicker',categories()[w.type]??say('Tác phẩm','Project')),el('strong',null,w.name));list.append(card);
   }
   if(!results.length)list.append(el('p','mrd-empty',say('Không tìm thấy dự án. Thử tên khác hoặc bỏ bộ lọc.','No results. Try a different search or filter.')));
  }
  search.addEventListener('input',()=>{find=search.value;render();});
  for(const [id,name] of [['all',say('Tất cả','All')],...Object.entries(categories())]){
    if(id!=='all'&&!catalog.some(w=>w.type===id))continue;
    const b=button(name,()=>{scope=id;for(const x of filters.children)x.setAttribute('aria-pressed',String(x.dataset.filter===id));render();},'mrd-filter');
    b.dataset.filter=id;b.setAttribute('aria-pressed',String(scope===id));filters.append(b);
  }
  tools.append(search,filters);panel.append(tools,summary,list);render();
 }
 function buildRead(w,token){
  const article=el('article','mrd-read');const intro=el('div','mrd-read-intro');
  intro.append(el('p','mrd-kicker',categories()[w.type]+' / '+w.year),el('h3',null,w.hook||w.name),el('p',null,w.summary));
  if(w.role){intro.append(el('h4',null,say('Phần việc của Khánh','Khánh’s role')),el('p',null,w.role));}
  if(w.points?.length){const ul=el('ul');for(const p of w.points)ul.append(el('li',null,p));intro.append(ul);}
  if(w.outcome)intro.append(el('p','mrd-outcome',w.outcome));
  article.append(intro);
  const sources=[...(w.links??[])];if(w.source&&!sources.some(x=>x.url===w.source))sources.unshift({url:w.source,label:w.sourceLabel??say('Mở tư liệu','Open reference')});
  if(w.showcase&&!sources.some(x=>x.url===w.showcase))sources.unshift({url:w.showcase,label:say('README gốc','Original README')});
  if(sources.length){const row=el('div','mrd-actions');for(const s of sources)if(safe(s.url))row.append(link(s.label,s.url));article.append(row);}
  panel.append(article);
  if(!w.readme)return;
  intro.remove();
  const read=el('div','mrd-document');read.append(el('p','mrd-kicker',say('Đang mở README…','Loading README…')));article.append(read);
  documentFor(w.readme).then(doc=>{
   if(token!==revision||!panel.open)return;
   read.replaceChildren();
   if(doc){mountReadme(read,doc);read.append(link(say('README gốc','Original README'),doc.source,'mrd-doc-link'));}
   else read.append(el('p',null,say('Tài liệu local chưa tải được.','Local README could not load.')));
  });
 }
 function buildTrailer(w){
  const stage=el('div','mrd-editing-stage');
  const row=el('div','mrd-actions');
  row.append(link(say('Mở bản gốc','Open original'),w.source),
    button((w.editing.slot==='01'?'02':'01')+' / '+w.editing.otherName,()=>{choose(w.editing.other);open('show');}));
  const player=()=>{
   const frame=el('iframe','mrd-player mrd-editing-player');
   frame.title=w.name+' — '+w.hook;frame.allow='fullscreen';frame.referrerPolicy='strict-origin-when-cross-origin';
   frame.src=w.editing.preview;stage.replaceChildren(frame);
  };
  if(w.clip){
   const v=el('video','mrd-video mrd-editing-player');
   v.playsInline=true;v.controls=true;v.preload='metadata';v.poster=file(w.image);v.src=file(w.clip);
   const fallback=()=>{
    if(v.parentElement!==stage)return;
    v.pause();v.remove();v.removeAttribute('src');v.load();player();
   };
   v.addEventListener('error',fallback,{once:true});
   v.addEventListener('loadedmetadata',()=>{if(!v.videoWidth)fallback();},{once:true});
   // HEVC may otherwise report successful audio-only playback with a black picture.
   if(!v.canPlayType('video/mp4; codecs="'+w.editing.codec+'"'))player();
   else stage.append(v);
   // This call is still part of the visitor's trusted button press. Should a
   // browser block it, native controls remain available; never unmute later.
   if(v.parentElement===stage)void v.play().catch(()=>{});
  }else player();
  panel.append(stage,row);
 }
 function buildMedia(w){
  if(w.editing){buildTrailer(w);return;}
  if(w.kind==='play'&&/^https:\/\//.test(w.target??'')){
    const frame=el('iframe','mrd-player');frame.title=say('Chơi thử ','Play ')+w.name;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-pointer-lock');frame.allow='fullscreen; gamepad';frame.referrerPolicy='strict-origin';
    frame.src=w.target;panel.append(frame);
    const row=el('div','mrd-actions');row.append(el('p',null,w.matchReady?say('Nhấn Start trong game để vào trận Newbot vs Hunter.','Press Start in the game to begin Newbot vs Hunter.'):say('Chạm trong game để bắt đầu. Nếu game không tải trong khung, mở bản chơi riêng.','Interact with the game to begin. If it does not load, open the standalone demo.')),link(say('Mở game ở tab mới','Open game in a new tab'),w.target));panel.append(row);
  }else if(w.clip){
    const v=el('video','mrd-video');v.src=file(w.clip);v.playsInline=true;v.controls=true;v.defaultMuted=true;v.muted=true;v.preload='metadata';
    if(w.image)v.poster=file(w.image);panel.append(v);void v.play().catch(()=>{});
  }else {
    const stage=el('div','mrd-media-still');stage.append(poster(w),el('p',null,w.summary||w.tagline));
    if(w.source&&safe(w.source))stage.append(link(w.sourceLabel??say('Mở tác phẩm','Open project'),w.source));panel.append(stage);
  }
 }
 function displaySwitches(points){
  let count=0;
  for(const [index,key] of bezelSwitches){
   const p=points?.get(index);
   if(key.hidden===!!p)key.hidden=!p;
   if(!p)continue;
   count++;
   const transform='translate3d('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px,0) rotate('+p.angle.toFixed(2)+'deg)';
   if(key.style.transform!==transform)key.style.transform=transform;
   key.classList.toggle('mrd-bezel-flip',p.flip);
  }
  if(bezel.hidden===!!count)bezel.hidden=!count;
  if(all.hidden===!count)all.hidden=!!count;
 }
 return {open,update,displaySwitches,setView:mode=>{viewMode=mode;viewLabel();},visible:on=>{if(dock.hidden===on)dock.hidden=!on;if(!on)displaySwitches(null);},dispose:()=>{clearTimeout(timer);close();overlayState(false);panel.remove();assetModal.remove();dock.remove();bezel.remove();stylesheet.remove();}};
}
