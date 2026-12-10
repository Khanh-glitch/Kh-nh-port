import {file,labels} from './recruiter-catalog.js';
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
export function createDeckUI(catalog, getWork, choose, launch, beforeOverlay=()=>{}) {
 const stylesheet=el('link');stylesheet.rel='stylesheet';stylesheet.href=new URL('./recruiter-deck.css',import.meta.url);document.head.append(stylesheet);
 const dock=el('nav','mrd-dock');dock.hidden=true;dock.setAttribute('aria-label','Điều khiển trưng bày');
 const byId=id=>catalog.find(w=>w.id===id);
 const name=el('strong','mrd-current');name.setAttribute('aria-live','polite');
 const all=button('Đổi dự án',()=>open('archive'),'mrd-button mrd-project-fallback');all.setAttribute('aria-haspopup','dialog');
 const quick=button('Mở tác phẩm',()=>open('show'),'mrd-open');
 const explore=button('Khám phá đảo',launch,'mrd-launch');
 dock.append(el('span','mrd-kicker','HX‑9 / ĐANG XEM'),name,all,quick,explore);
 document.body.append(dock);
 const panel=el('dialog','mrd-dialog');panel.id='mrd-catalogue-dialog';panel.setAttribute('aria-labelledby','mrd-dialog-title');document.body.append(panel);
 all.setAttribute('aria-controls',panel.id);
 const bezel=el('div','mrd-bezel-layer');bezel.hidden=true;
 const bezelSwitches=new Map();
 for(const [index,loc] of [[2,'trái'],[0,'giữa'],[3,'phải']]) {
  const key=button('',()=>open('archive',key),'mrd-bezel-switch');key.dataset.bezelScreen=String(index);key.hidden=true;
  key.setAttribute('aria-label','Đổi dự án · màn '+loc);key.setAttribute('aria-haspopup','dialog');key.setAttribute('aria-controls',panel.id);
  key.append(el('span','mrd-bezel-cap'),el('span','mrd-bezel-engraving','Đổi dự án'));
  bezelSwitches.set(index,key);bezel.append(key);
 }
 document.body.append(bezel);
 const assetModal=el('dialog','mrd-dialog mrd-image-dialog');assetModal.setAttribute('aria-label','Ảnh phóng to');document.body.append(assetModal);
 let zoomFocus=null;
 assetModal.addEventListener('click',e=>{if(e.target===assetModal)assetModal.close();});
 assetModal.addEventListener('close',()=>{if(assetModal.open)return;assetModal.replaceChildren();if(zoomFocus?.isConnected)zoomFocus.focus({preventScroll:true});zoomFocus=null;});
 for(const t of ['keydown','keyup'])assetModal.addEventListener(t,e=>e.stopPropagation());
 let revision=0,prevFocus=null,scope='all',find='',timer=0;
 const overlayState=open=>{if(parent!==window)parent.postMessage({type:'MENNIVERSE_DECK_MODAL',open},location.origin);};
 function update(){const w=getWork();name.textContent=w?.name??'';dock.style.setProperty('--tone',w?.color??'#9fdbbc');}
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
  const w=getWork();if(!w)return;
  if(!panel.open)prevFocus=opener??document.activeElement;
  beforeOverlay();stopPanelMedia();
  if(mode==='archive'){scope='all';find='';}
  revision++;const now=revision;clearTimeout(timer);
  panel.replaceChildren();panel.dataset.mode=mode;panel.style.setProperty('--tone',w.color);
  const top=el('header','mrd-dialog-head');const heading=el('div');
  heading.append(el('p','mrd-kicker',mode==='archive'?'MENNIVERSE / DANH MỤC':mode==='read'?'HỒ SƠ TÁC PHẨM':'MÀN HÌNH TRÌNH CHIẾU'));
  const title=el('h2',null,mode==='archive'?'Tất cả dự án':w.name);title.id='mrd-dialog-title';heading.append(title);
  const quit=button('Đóng ×',close);quit.autofocus=mode!=='archive';top.append(heading,quit);panel.append(top);
  if(mode==='archive')buildArchive();else if(mode==='read')buildRead(w,now);else buildMedia(w);
  if(!panel.open){panel.showModal();overlayState(true);}
  panel.querySelector(mode==='archive'&&!matchMedia('(pointer:coarse)').matches?'input':'.mrd-dialog-head button')?.focus({preventScroll:true});
 }
 function buildArchive(){
  const tools=el('div','mrd-archive-tools');const search=el('input','mrd-search');search.type='search';search.placeholder='Tìm tên hoặc phần việc…';search.setAttribute('aria-label','Tìm dự án');search.value=find;
  const filters=el('div','mrd-filters');const summary=el('p','mrd-count');summary.setAttribute('aria-live','polite');const list=el('div','mrd-cards');
  const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/g,'d');
  function render(){
   const query=normalize(find.trim());const results=catalog.filter(v=>(scope==='all'||scope===v.type)&&(!query||normalize(v.name+' '+v.tagline+' '+v.role).includes(query)));
   summary.textContent=results.length+' / '+catalog.length+' dự án';list.replaceChildren();
   for(const [position,w] of results.entries()){
    const art=w.cover||w.jacket||null;
    const card=button('',()=>{choose(w.id);close();},'mrd-card');card.style.setProperty('--tone',w.color);
    card.dataset.work=w.id; if(w.cover)card.classList.add('mrd-card-original');
    if(w.id===getWork()?.id)card.setAttribute('aria-current','true');
    card.append(poster(w,{art,eager:Boolean(art)||position<6}),el('span','mrd-kicker',labels[w.type]??'Tác phẩm'),el('strong',null,w.name));list.append(card);
   }
   if(!results.length)list.append(el('p','mrd-empty','Không tìm thấy dự án. Thử tên khác hoặc bỏ bộ lọc.'));
  }
  search.addEventListener('input',()=>{find=search.value;render();});
  for(const [id,name] of [['all','Tất cả'],...Object.entries(labels)]){
    if(id!=='all'&&!catalog.some(w=>w.type===id))continue;
    const b=button(name,()=>{scope=id;for(const x of filters.children)x.setAttribute('aria-pressed',String(x.dataset.filter===id));render();},'mrd-filter');
    b.dataset.filter=id;b.setAttribute('aria-pressed',String(scope===id));filters.append(b);
  }
  tools.append(search,filters);panel.append(tools,summary,list);render();
 }
 function buildRead(w,token){
  const article=el('article','mrd-read');const intro=el('div','mrd-read-intro');
  intro.append(el('p','mrd-kicker',labels[w.type]+' / '+w.year),el('h3',null,w.hook||w.name),el('p',null,w.summary));
  if(w.role){intro.append(el('h4',null,'Phần việc của Khánh'),el('p',null,w.role));}
  if(w.points?.length){const ul=el('ul');for(const p of w.points)ul.append(el('li',null,p));intro.append(ul);}
  if(w.outcome)intro.append(el('p','mrd-outcome',w.outcome));
  article.append(intro);
  const sources=[...(w.links??[])];if(w.source&&!sources.some(x=>x.url===w.source))sources.unshift({url:w.source,label:w.sourceLabel??'Mở tư liệu'});
  if(w.showcase&&!sources.some(x=>x.url===w.showcase))sources.unshift({url:w.showcase,label:'README gốc'});
  if(sources.length){const row=el('div','mrd-actions');for(const s of sources)if(safe(s.url))row.append(link(s.label,s.url));article.append(row);}
  panel.append(article);
  if(!w.readme)return;
  const read=el('div','mrd-document');read.append(el('p','mrd-kicker','Đang mở README…'));article.append(read);
  fetch(file('deck/readme-'+w.readme+'.json')).then(r=>{if(!r.ok)throw Error('readme');return r.json();}).then(data=>{
   if(token!==revision||!panel.open)return;
   read.replaceChildren();const header=el('header','mrd-read-head');header.append(el('p','mrd-kicker',data.label??'PROJECT README'));
   const toc=el('div','mrd-filters');
   for(const b of data.blocks.filter(b=>b.k==='h').slice(0,14)){toc.append(button(b.t,()=>{const list=[...read.querySelectorAll('h3')];list.find(h=>h.id===b.id)?.scrollIntoView({block:'start'});},'mrd-filter'));}
   header.append(toc);read.append(header);blocks(read,w,data.blocks);
   for(const im of read.querySelectorAll('.mrd-doc-image')){const wrap=button('' ,()=>{
     zoomFocus=wrap;const out=im.cloneNode();out.loading='eager';out.className='mrd-image-full';
     assetModal.replaceChildren(button('Đóng ảnh ×',()=>assetModal.close()),out);assetModal.showModal();
   },'mrd-image-zoom');wrap.setAttribute('aria-label','Phóng to: '+(im.alt||w.name));im.replaceWith(wrap);wrap.append(im);}
  }).catch(()=>{if(token===revision)read.replaceChildren(el('p',null,'README chưa tải được. Phần tóm tắt và liên kết gốc vẫn ở trên.'));});
 }
 function buildMedia(w){
  if(w.kind==='play'&&/^https:\/\//.test(w.target??'')){
    const frame=el('iframe','mrd-player');frame.title='Chơi thử '+w.name;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms allow-pointer-lock');frame.allow='fullscreen; gamepad';frame.referrerPolicy='strict-origin';
    frame.src=w.target;panel.append(frame);
    const row=el('div','mrd-actions');row.append(el('p',null,w.matchReady?'Nhấn Start trong game để vào trận Newbot vs Hunter.':'Chạm trong game để bắt đầu. Nếu game không tải trong khung, mở bản chơi riêng.'),link('Mở game ở tab mới',w.target));panel.append(row);
  }else if(w.clip){
    const v=el('video','mrd-video');v.src=file(w.clip);v.playsInline=true;v.controls=true;v.defaultMuted=true;v.muted=true;v.preload='metadata';
    if(w.image)v.poster=file(w.image);panel.append(v);void v.play().catch(()=>{});
  }else {
    const stage=el('div','mrd-media-still');stage.append(poster(w),el('p',null,w.summary||w.tagline));
    if(w.source&&safe(w.source))stage.append(link(w.sourceLabel??'Mở tác phẩm',w.source));panel.append(stage);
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
 return {open,update,displaySwitches,visible:on=>{if(dock.hidden===on)dock.hidden=!on;if(!on)displaySwitches(null);},dispose:()=>{clearTimeout(timer);close();overlayState(false);panel.remove();assetModal.remove();dock.remove();bezel.remove();stylesheet.remove();}};
}
