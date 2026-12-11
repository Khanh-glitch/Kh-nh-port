import {currentTrailerReference} from './editing-program.js';
import {currentReadmeReference} from './readme-link-policy.js';
import {language,say} from './deck-locale.js';
import {file,localWork} from './recruiter-catalog.js';
const allowed=new Set('p hr h1 h2 h3 h4 h5 h6 a img picture source div b strong em i s del sub sup span pre code ul ol li dl dt dd blockquote details summary table thead tbody tr th td br kbd'.split(' '));
const markedPaths=/^\.\/reader-media\/[a-f0-9]{16}\.(?:webp|jpg|jpeg|png|svg|gif)$/;
const mediaURL=src=>(/^https:\/\/img\.shields\.io\/badge\//.test(src??'')?src:(markedPaths.test(src??'')||/^\.\/reader-media\/ragnarok-(?:loop|engine)-(?:en|vi)\.svg$/.test(src??''))?file('deck/'+src.slice(2)):null);
export const README_SNAPSHOT_REVISION='ae6831fc3a977e9f';
const docs=new Map();
export function documentFor(key,lang=language()){
 if(!/^(?:heroes|ripple|apex|ragnarok)$/.test(key??''))return Promise.resolve(null);
 const revision=key+'|'+lang;
 if(!docs.has(revision))docs.set(revision,fetch(file('deck/full-readme-'+key+(lang==='vi'?'-vi':'')+'.json')+'?v='+README_SNAPSHOT_REVISION).then(r=>r.ok?r.json():null).catch(()=>null));
 return docs.get(revision);
}
function safeHref(url){
 if(mediaURL(url))return mediaURL(url);
 if(typeof url!=='string'||!url)return null;
 if(/^#[\p{L}\p{N}_-]+$/u.test(url))return url;
 try{const u=new URL(currentReadmeReference(currentTrailerReference(url)));return ['https:','mailto:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function mountReadme(root,doc){
 const create=n=>{
  if(typeof n==='string')return document.createTextNode(n);
  if(!allowed.has(n.t))return document.createTextNode('');
  const href=n.t==='a'&&safeHref(n.href),tag=n.t==='a'&&!href?'span':n.t,node=document.createElement(tag);
  if(n.anchor)node.id='mrd-read-'+n.anchor;
  if(n.align)node.dataset.align=n.align;
  if(n.title)node.title=n.title;
  for(const dim of ['width','height'])if(/^(?:[1-9]\d{0,3}|100|[1-9]\d?)%?$/.test(n[dim]??''))node.style[dim]=n[dim].endsWith('%')?n[dim]:n[dim]+'px';
  if(n.t==='details')node.open=n.open===true;
  if(n.t==='code'&&/^[\w-]+$/.test(n.codeLanguage??''))node.dataset.language=n.codeLanguage;
  if(href){
   if(href[0]==='#'){node.href=href;node.addEventListener('click',e=>{e.preventDefault();root.querySelector('#'+CSS.escape('mrd-read-'+href.slice(1)))?.scrollIntoView({block:'start'});});}
   else {node.href=href;node.target='_blank';node.rel='noopener noreferrer';}
  }
  if(n.t==='img'){
   const src=mediaURL(n.src);if(!src)return document.createTextNode(n.alt??'');
   node.src=src;node.alt=n.alt??'';node.loading='lazy';node.decoding='async';if(n.badge)node.className='mrd-doc-badge';
  }
  if(n.t==='source'){const src=mediaURL(n.src);if(src&&n.media){node.srcset=src;node.media=n.media;}}
  for(const k of n.children??[])node.append(create(k));
  if(n.t==="pre"&&n.diagram){const src=mediaURL(n.diagram.src);if(src){const wrap=document.createDocumentFragment(),img=document.createElement("img");img.src=src;img.alt=n.diagram.alt??"";img.loading="eager";img.decoding="async";wrap.append(img,node);return wrap;}}
  return node;
 };
 for(const n of doc.tree)root.append(create(n));
}
const text=n=>typeof n==='string'?n:n?.t==='br'?'\n':(n?.children??[]).map(text).join('');
const clean=s=>s.replace(/[\t\r ]+/g,' ').trim();
const inline=new Set(['a','b','strong','em','i','s','del','sub','sup','span','code','kbd','br']);
const roles={
 'heroes-assemble':{vi:['Thiết kế chiến đấu','Dựng cinematic'],en:['Combat design','Cinematic production']},
 ripple:{vi:['Thiết kế tương tác','Vật lý & âm thanh'],en:['Interaction design','Physics & audio']},
 'apex-chaos':{vi:['Định hướng sáng tạo','Thiết kế trải nghiệm'],en:['Creative direction','Experience design']},
 'ragnarok-the-last-island':{vi:['Định hướng sáng tạo','Thiết kế hệ thống'],en:['Creative direction','Systems design']},
};
export function authorRoles(w,lang=language()){
 return (!w.editing?roles[w.id]?.[lang]:null)??String(localWork(w,lang).role||'').split('·').map(x=>x.trim()).filter(Boolean);
}
export function authorNotes(w){return [authorRoles(w).join(' · ')];}
export function canvasReadme(invalidate){
 let key=null,doc=null,offset=0,pending=false,model=null;
 const images=new Map();
 const use=work=>{
  const identity=work.id+"|"+language();
  if(key===identity)return;
  key=identity;doc=null;offset=0;model=null;pending=!!work.readme;
  const id=key;documentFor(work.readme).then(d=>{if(key!==id)return;doc=d;pending=false;model=null;invalidate();});
 };
 function image(n){
  if(!n?.src)return null;
  if(!images.has(n.src)){
   const src=mediaURL(n.src);if(!src)return null;
   const i=new Image();i.decoding='async';i.onload=()=>{if(i.naturalWidth&&!i.dataset.ready){i.dataset.ready='1';model=null;invalidate();}};i.src=src;images.set(n.src,i);
  }
  return images.get(n.src);
 }
 function layout(c,w){
  let y=18;const rows=[];
  const line=(s,x,wide,size=42,color='#d8e5e2',weight=520,face='"Segoe UI",sans-serif',pre=false)=>{
   const font=weight+' '+size+'px '+face;c.font=font;
   for(const paragraph of (pre?s.replaceAll('\t','    ').split('\n'):s.split(/\n/))){
    if(pre&&paragraph===''){y+=size*1.33;continue;}
    const ws=pre?paragraph.split(/(?<=\s)/):clean(paragraph).split(/\s+/);let buf='';
    const print=str=>{y+=size*1.28;rows.push({k:'text',s:str,x,y,font,color});};
    for(const word of ws){
     if(!word)continue;
     const joined=buf+(buf&&!pre?' ':'')+word;
     if(c.measureText(joined).width<=wide){buf=joined;continue;}
     if(buf)print(buf);buf='';
     for(const ch of word){if(buf&&c.measureText(buf+ch).width>wide){print(buf);buf='';}buf+=ch;}
    }
    if(buf)print(buf);
   }
  };
  const art=(n,x,ww)=>{
   const im=image(n),width=n.badge?Math.min(ww,310):ww;
   const ratio=im?.naturalWidth?im.naturalHeight/im.naturalWidth:n.badge?.15:.49;
   const height=Math.min(500,width*ratio),actual=ratio?Math.min(width,height/ratio):width;
   y+=12;rows.push({k:'image',im,x:x+(width-actual)/2,y,w:actual,h:height,alt:n.alt});y+=height+15;
  };
  function flow(nodes,x,ww){
   let buf='';
   const flush=()=>{if(clean(buf)){line(buf,x,ww);y+=15;}buf='';};
   for(const n of nodes??[]){
    if(typeof n==='string'){buf+=n.includes('\n')&&n.trim()===''?' ':n;continue;}
    if(inline.has(n.t)&&!n.children?.some(z=>z?.t==='img'||z?.t==='picture')){
     if(n.t==='a'&&n.href&&clean(text(n))&&!clean(buf)){line(clean(text(n)),x,ww,39,'#b6e9df',690);y+=10;}
     else buf+=text(n);
     continue;
    }
    flush();
    if(n.t==='img'){art(n,x,ww);continue;}
    if(n.t==='picture'){const candidates=n.children??[],fallback=candidates.find(k=>k?.t==='img'),still=candidates.find(k=>k?.t==='source'&&k.media==='(prefers-reduced-motion: reduce)');if(fallback)art(still&&matchMedia('(prefers-reduced-motion: reduce)').matches?{...fallback,src:still.src}:fallback,x,ww);continue;}
    if(n.t==='source')continue;
    if(n.t==='hr'){rows.push({k:'rule',x,y:y+15,w:ww});y+=42;continue;}
    if(/^h[1-6]$/.test(n.t)||n.t==='summary'){y+=20;line(clean(text(n)),x,ww,n.t==='h1'?65:n.t==='h2'?53:46,'#f5f5e9',740);y+=14;continue;}
    if(n.t==='pre'){if(n.diagram)art(n.diagram,x,ww);y+=8;line(text(n),x+18,ww-32,34,'#b9dfcc',560,'monospace',true);y+=18;continue;}
    if(n.t==='table'){
     const group=[];const collect=t=>{if(t?.t==='tr')group.push(t);else for(const z of t?.children??[])collect(z);};collect(n);
     for(const row of group){
      const cells=(row.children??[]).filter(k=>k?.t==='td'||k?.t==='th');
      if(!cells.length)continue;
      const top=y+8,each=ww/cells.length,ends=[];
      rows.push({k:'rule',x,y,w:ww});
      for(let i=0;i<cells.length;i++){y=top;flow(cells[i].children,x+i*each+10,each-22);ends.push(y);}
      y=Math.max(top,...ends)+17;
     }
     y+=10;continue;
    }
    if(n.t==='li'){line('•',x,28,34,'#b6e9df',650);y-=43.52;flow(n.children,x+42,ww-42);continue;}
    if(n.t==='source'||n.t==='br')continue;
    flow(n.children,n.t==='blockquote'?x+32:x,n.t==='blockquote'?ww-32:ww);
    if(n.t==='p')y+=13;
   }
   flush();
  }
  flow(doc?.tree,20,w-45);
  return {rows,total:y+30};
 }
 function paint(p,work){
  use(work);
  const {c,w,h}=p,x=57,y=105,viewW=w-114,viewH=h-202;
  const box=(a,b,d,e,col)=>{c.fillStyle=col;c.fillRect(a,b,d,e);};
  const hit=(id,a,b,d,e)=>p.regions.push({id,kind:'deck',data:id,x:a,y:b,w:d,h:e,cursor:'pointer'});
  box(0,0,w,h,'#0d1b21');box(x,y,viewW,viewH,'#111f27');
  c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle='#e6f0ea';c.font='800 46px "Segoe UI",sans-serif';c.fillText(work.readme?'README':say('Tư liệu','Documents'),x,69);
  c.font='650 33px "Segoe UI",sans-serif';c.fillStyle='#adcbc7';c.fillText(work.name,x+240,66,viewW-261);
  box(x,y-2,viewW,2,'#82b7ad');
  if(doc){
   if(!model||model.w!==viewW)model={...layout(c,viewW),w:viewW,viewH};
   model.viewH=viewH;const max=Math.max(0,model.total-viewH);offset=Math.min(offset,max);
   c.save();c.beginPath();c.rect(x,y,viewW-6,viewH);c.clip();c.translate(x,y-offset);
   for(const q of model.rows){
    if(q.y+(q.h??0)<offset-100||q.y>offset+viewH+100)continue;
    if(q.k==='text'){c.font=q.font;c.fillStyle=q.color;c.fillText(q.s,q.x,q.y);}
    else if(q.k==='rule')box(q.x,q.y,q.w,2,'#688e8c64');
    else if(q.im?.complete&&q.im.naturalWidth)c.drawImage(q.im,q.x,q.y,q.w,q.h);
    else {box(q.x,q.y,q.w,q.h,'#203640');c.fillStyle='#88b7b3';c.font='650 27px "Segoe UI",sans-serif';c.fillText(q.alt??'',q.x+13,q.y+38,q.w-26);}
   }
   c.restore();
   if(max){const rail=viewH-14,thumb=Math.max(24,rail*viewH/model.total);box(x+viewW-9,y+7,3,rail,'#456363');box(x+viewW-11,y+7+(rail-thumb)*offset/max,7,thumb,'#acd9c7');}
  }else{
   c.font='650 38px "Segoe UI",sans-serif';c.fillStyle='#b6d6d0';c.fillText(pending?say('Đang tải tài liệu…','Loading document…'):work.readme?say('Chưa tải được bản README local','Local README could not load'):say('Dự án chưa có README công khai','No public README for this project'),x+20,y+81,viewW-44);
   if(!work.readme){c.font='500 31px "Segoe UI",sans-serif';c.fillText(say('Xem hồ sơ và tư liệu công khai bên dưới.','Open the project dossier below.'),x+20,y+138,viewW-44);}
  }
  box(x,h-78,295,52,p.hot('read')?'#537878':'#233d45');c.fillStyle='#edf5ed';c.font='720 33px "Segoe UI",sans-serif';c.fillText(work.readme?say('Mở lớn ↗','Expand ↗'):say('Hồ sơ ↗','Dossier ↗'),x+18,h-42);hit('read',x,h-78,295,52);
  if(doc){for(const [a,k,t]of [[w-258,'read-up','↑'],[w-161,'read-down','↓']]){box(a,h-78,85,52,p.hot(k)?'#537878':'#213840');c.fillStyle='#edf5ed';c.fillText(t,a+31,h-42);hit(k,a,h-78,85,52);}c.font='650 27px monospace';c.fillText(say('CUỘN ĐỂ ĐỌC','SCROLL TO READ'),x+325,h-42);}
 }
 function scroll(delta){
  if(!model||!Number.isFinite(delta))return false;
  const max=Math.max(0,model.total-model.viewH);if(!max)return false;
  const o=Math.max(0,Math.min(max,offset+delta));if(o!==offset){offset=o;invalidate();}return true;
 }
 return {paint,scroll};
}