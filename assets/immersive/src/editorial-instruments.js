import {file,localWork} from './recruiter-catalog.js';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js';
import {language,say} from './deck-locale.js';
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const button=(cls,txt,action)=>{const n=el('button',cls,txt);n.type='button';n.addEventListener('click',action);return n;};
const svg=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const loc=x=>typeof x==='string'?x:x?.[language()]??x?.vi??'';
const wrap=(v,n)=>n?(v%n+n)%n:0;
const sourceLink=(title,url)=>{try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return null;const a=el('a','ed-link',title+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}};
const workflows={
 'heroes-assemble':[
 ['Combat design','Chuỗi đòn riêng; xác nhận trúng trước tuyệt kỹ.','Fighter-specific chains; hit-confirmed signature arts.'],
 ['Direction','Góc máy, hiệu ứng và cinematic gắn với trận đấu.','Camera, effects and cinematics follow the fight.'],
 ['Validation','Chơi thử, chỉnh nhịp đòn và độ rõ hiệu ứng.','Playtest timing, framing and effect readability.']],
 ripple:[
 ['Interaction','Giữ – căn – thả; vật rơi từ đúng điểm đã thấy.','Hold, aim and release from the indicated position.'],
 ['System design','Sóng, hợp nhất, dụng cụ và thử thách Stillwater.','Waves, merges, tools and Stillwater challenges.'],
 ['Game feel','Phản hồi vật lý, chuyển động nước và âm thanh nhiều lớp.','Physics feedback, water motion and layered sound.']],
 'apex-chaos':[
 ['Direction','Thiết kế 5 đấu trường và 3 chế độ chơi.','Five arenas and three modes.'],
 ['Iteration','Viết yêu cầu, kiểm thử và tinh chỉnh vòng lặp chiến đấu.','Requirements, testing and combat-loop tuning.'],
 ['Delivery','Duy trì và cập nhật bản chơi trên web.','Maintain and ship browser builds.']],
 'ragnarok-the-last-island':[
 ['World & systems','Sinh tồn, khám phá và hệ thống xây dựng.','Survival, exploration and building systems.'],
 ['Loop design','Chu kỳ 14 ngày, lưu trạng thái và thời gian offline.','14-day run, persistence and offline time.'],
 ['QA & showcase','Kiểm thử trong game; ảnh hệ thống, hồ sơ kiến trúc.','In-game QA, system captures and architecture documentation.']],
 'que-qua-quao':[
 ['Pre-production','Chọn đề, viết kịch bản và lịch đăng.','Topics, scripts and publishing schedule.'],
 ['Production','Dựng, thu âm và xử lý giọng.','Editing, voice recording and mixing.'],
 ['Operations','Đăng bài, phản hồi và giữ nhịp nội dung.','Publishing, replies and release cadence.']]
};
export function workflowItems(w,lang){
 if(!w)return [];
 const authored=!w.editing&&workflows[w.id];
 if(authored)return authored.map(([label,vi,en])=>({label,body:lang==='en'?en:vi}));
 const points=(w.points??[]).filter(Boolean);
 return points.map((body,i)=>({label:String(i+1).padStart(2,'0'),body}));
}
const nodeText=n=>typeof n==='string'?n:(n?.children??[]).map(nodeText).join('');
function mediaIn(nodes){const a=[];const walk=n=>{if(!n||typeof n==='string')return;if(n.t==='img'&&!n.badge&&n.src)a.push(n);if(n.t==='pre'&&n.diagram?.src)a.push({t:'img',...n.diagram});(n.children??[]).forEach(walk);};nodes.forEach(walk);return a;}
export function readmeSections(doc,intro='Overview'){
 if(!Array.isArray(doc?.tree))return [];
 const a=[{title:intro,anchor:'overview',nodes:[]}];
 for(const n of doc.tree){if(n&&typeof n!=='string'&&['h1','h2'].includes(n.t)&&nodeText(n).trim()){a.push({title:nodeText(n).trim(),anchor:n.anchor||'chapter-'+a.length,nodes:[n]});}else a[a.length-1].nodes.push(n);}
 return a.filter(c=>c.nodes.some(n=>typeof n!=='string')).map(c=>({...c,media:mediaIn(c.nodes)}));
}
// Local glass coordinates. Visible quarter is 310 x 310 of 672 x 497.
// Inner and outer rotors cycle independently; no canvas or screen-space HUD.
export function orbitPoint(r,angle){const t=angle*Math.PI/180;return {x:72+r*Math.cos(t),y:72+r*Math.sin(t)};}
const arc=(r,a,b)=>{const p=orbitPoint(r,a),q=orbitPoint(r,b);return 'M '+p.x+' '+p.y+' A '+r+' '+r+' 0 0 1 '+q.x+' '+q.y;};
function panelHead(label,focus,index){
 const h=el('header','ed-side-head');h.append(el('span','ed-kicker',label));
 const k=button('ed-focus','⤢',()=>focus(index));k.setAttribute('aria-label',say('Phóng màn hình','Focus display'));k.dataset.editorialFocus=String(index);h.append(k);return h;
}
export function mountRadialProfile(panel,work,person,focus,state){
 const w=localWork(work),lang=language(),h=panelHead(say('01 / NGƯỜI SÁNG TẠO','01 / CREATOR'),focus,2);
 const modes=[
  {key:'me',short:say('TÔI','ME'),title:say('Thông tin cá nhân','Profile'),items:[
   {label:'MEN LEE',body:loc(person?.role)||say('Thiết kế trải nghiệm · Sản xuất sáng tạo','Experience design · Creative production')},
   {label:'UEH',body:loc(person?.education)||say('Đã tốt nghiệp','Graduate')},
   {label:say('Kinh nghiệm','Experience'),body:loc(person?.experience)||loc(person?.intro)},
   {label:say('Liên hệ','Contact'),body:loc(person?.location),contact:true}]},
  {key:'role',short:say('VAI TRÒ','ROLE'),title:say('Vai trò trong dự án','Project role'),items:authorRoles(w,lang).map(label=>({label,body:w.role||w.summary||''}))},
  {key:'flow',short:say('QUY TRÌNH','FLOW'),title:say('Quá trình thực hiện','Project workflow'),items:workflowItems(w,lang)}
 ];
 for(const m of modes)if(!m.items.length)m.items=[{label:w.name,body:w.role||w.summary||say('Xem tư liệu bên phải','See references on the right')}];
 let mode=wrap(state.mode??2,3),active=0;
 const top=el('div','ed-profile-top'),radial=el('div','ed-radial'),drawing=svg('svg',{viewBox:'0 0 320 320','aria-hidden':'true'});
 const ringElements=[];
 for(const [r,cls] of [[96,'inner'],[158,'outer'],[222,'guide']]){
  drawing.append(svg('path',{d:arc(r,0,90),class:'ed-track ed-'+cls}));
 }
 for(let a=0;a<=90;a+=5){const p=orbitPoint(218,a),q=orbitPoint(a%15===0?230:225,a);drawing.append(svg('path',{d:'M '+p.x+' '+p.y+' L '+q.x+' '+q.y,class:'ed-tick'}));}
 // Wide transparent strokes accept drag/wheel without placing controls over the scene.
 for(const [r,kind] of [[96,'mode'],[158,'item']]){
  const track=svg('path',{d:arc(r,1,89),class:'ed-drag-track','data-ring':kind});
  drawing.append(track);ringElements.push([track,kind]);
 }
 const avatar=button('ed-avatar','',()=>{mode=0;active=0;update();});
 const photo=el('img');photo.src=file('portrait.webp');photo.alt='Lê Quốc Khánh';photo.draggable=false;avatar.append(photo);
 avatar.setAttribute('aria-label',say('Xem thông tin cá nhân','View creator profile'));
 const inner=el('div','ed-nodes ed-inner-nodes'),outer=el('div','ed-nodes ed-outer-nodes');
 radial.append(drawing,avatar,inner,outer);
 const text=el('div','ed-profile-detail'),name=el('h2',null,'Lê Quốc Khánh'),alias=el('p','ed-alias','MEN LEE'),eyebrow=el('p','ed-kicker'),itemTitle=el('h3'),body=el('p','ed-detail-copy'),contact=el('a','ed-link','mencan308@gmail.com');contact.href='mailto:mencan308@gmail.com';
 const counter=el('div','ed-step-control'),prev=button('ed-small','‹',()=>rotate('item',-1)),next=button('ed-small','›',()=>rotate('item',1)),number=el('span','ed-counter');
 prev.setAttribute('aria-label',say('Mục trước','Previous item'));next.setAttribute('aria-label',say('Mục tiếp','Next item'));counter.append(prev,number,next);
 const general=el('p','ed-general',loc(person?.role));general.style.fontSize='15px';general.style.lineHeight='1.2';general.style.color='#b3c8c5';
 text.append(name,alias,general,eyebrow,itemTitle,body,contact,counter);top.append(radial,text);
 const bottom=el('div','ed-flow-strip'),label=el('div','ed-flow-label'),strip=el('div','ed-flow-items');bottom.append(label,strip);
 const footer=el('footer','ed-profile-foot');footer.append(el('span',null,say('KÉO / CUỘN ĐỂ XOAY','DRAG / SCROLL TO ROTATE')),el('span',null,w.year||''));
 panel.replaceChildren(h,top,bottom,footer);
 function rotate(which,step){if(which==='mode'){mode=wrap(mode+step,3);active=0;}else active=wrap(active+step,modes[mode].items.length);update();}
 function setPosition(n,r,a){const p=orbitPoint(r,a);n.style.left=p.x+'px';n.style.top=p.y+'px';}
 // Three visible angular slots; cycling rotates the actual labelled nodes
 // through those slots. Only the centre selection expands into detail.
 const innerButtons=modes.map((m,i)=>{const b=button('ed-orbit-mode',m.short,()=>{mode=i;active=0;update();});inner.append(b);return b;});
 let outerButtons=[];
 function rebuildOuter(){
  outer.replaceChildren();outerButtons=modes[mode].items.map((item,i)=>{const b=button('ed-orbit-item',String(i+1).padStart(2,'0'),()=>{active=i;update();});b.setAttribute('aria-label',item.label);b.title=item.label;outer.append(b);return b;});
 }
 let previousMode=-1;
 function update(){
  const m=modes[mode],item=m.items[active];state.mode=mode;
  if(previousMode!==mode){rebuildOuter();previousMode=mode;}
  innerButtons.forEach((b,i)=>{const offset=wrap(i-mode+1,3)-1;setPosition(b,98,45+offset*37);b.setAttribute('aria-pressed',String(i===mode));});
  const n=m.items.length;
  outerButtons.forEach((b,i)=>{let offset=wrap(i-active,n);if(offset>Math.floor(n/2))offset-=n;if(n===2&&offset===1)offset=1;const on=Math.abs(offset)<=1;b.hidden=!on;setPosition(b,158,45+offset*35);b.setAttribute('aria-pressed',String(i===active));});
  eyebrow.textContent=m.title+' / '+(active+1);itemTitle.textContent=item.label;body.textContent=item.body;contact.hidden=false;
  number.textContent=String(active+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');prev.disabled=next.disabled=n<2;
  label.textContent=say('QUÁ TRÌNH','WORKFLOW')+' / '+w.name;strip.replaceChildren();
  modes[2].items.forEach((v,i)=>{const b=button('ed-flow-item','',()=>{mode=2;active=i;update();});b.append(el('span','ed-flow-num',String(i+1).padStart(2,'0')),el('strong',null,/^\d+$/.test(v.label)?v.body:v.label));b.title=v.body;b.setAttribute('aria-pressed',String(mode===2&&i===active));strip.append(b);});
 }
 for(const [track,kind] of ringElements){
  let drag=null;
  let lastWheel=-Infinity;
  track.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const now=performance.now();if(now-lastWheel<110)return;lastWheel=now;const step=Math.sign(e.deltaY||e.deltaX);if(step)rotate(kind,step);},{passive:false});
  track.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{track.setPointerCapture(e.pointerId);}catch{}});
  track.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const delta=(e.clientY-drag.y)-(e.clientX-drag.x);if(Math.abs(delta)>18){rotate(kind,Math.sign(delta));drag.x=e.clientX;drag.y=e.clientY;}});
  for(const t of ['pointerup','pointercancel','lostpointercapture'])track.addEventListener(t,()=>{drag=null;});
 }
 update();
}
export function mountEditorialReadme(panel,work,focus){
 const w=localWork(work),h=panelHead(w.readme?'03 / README':say('03 / TƯ LIỆU','03 / REFERENCES'),focus,3),body=el('div','ed-read-body'),foot=el('footer','ed-read-foot');
 const source=sourceLink(w.readme?say('README gốc','Original README'):say('Tư liệu gốc','Original source'),w.showcase||w.source||w.target);if(source)foot.append(source);
 panel.replaceChildren(h,body,foot);
 const live=()=>body.isConnected;
 function references(){
  if(!live())return;body.replaceChildren();
  const art=w.cover||w.jacket||w.image;if(art){const im=el('img','ed-ref-image');im.src=file(art);im.alt=w.name;im.loading='lazy';body.append(im);}
  body.append(el('h3',null,w.name));if(w.summary)body.append(el('p','ed-ref-copy',w.summary));
  if(w.outcome)body.append(el('p','ed-ref-result',w.outcome));
  const links=el('div','ed-refs'),seen=new Set();
  for(const l of w.links??[]){if(seen.has(l.url))continue;seen.add(l.url);const a=sourceLink(loc(l.label)||say('Tư liệu','Reference'),l.url);if(a)links.append(a);}body.append(links);
 }
 if(!w.readme){references();return;}
 body.append(el('p','ed-kicker',say('Đang tải hồ sơ…','Loading dossier…')));
 documentFor(w.readme,language()).then(doc=>{
  if(!live())return;const chapters=readmeSections(doc,say('Tổng quan','Overview'));if(!chapters.length){references();return;}
  function index(){
   if(!live())return;body.replaceChildren();body.scrollTop=0;
   const title=el('div','ed-index-heading');title.append(el('h3',null,w.name),el('span','ed-kicker',chapters.length+' '+say('MỤC','CHAPTERS')));body.append(title);
   const grid=el('div','ed-chapters');
   chapters.forEach((c,i)=>{
    const b=button('ed-chapter','',()=>open(i));b.setAttribute('aria-label',say('Đọc ','Read ')+c.title);
    const art=el('div','ed-chapter-art');if(c.media.length)mountReadme(art,{tree:[c.media[0]]});else art.append(el('span','ed-chapter-num',String(i+1).padStart(2,'0')),el('span','ed-chapter-glyph','≡'));
    const caption=el('span','ed-chapter-caption');caption.append(el('strong',null,c.title),el('span',null,'↗'));
    b.append(art,caption);grid.append(b);
   });
   body.append(grid);
  }
  function open(i){
   const c=chapters[i];if(!c||!live())return;body.replaceChildren();body.scrollTop=0;
   const nav=el('nav','ed-reader-nav'),back=button('ed-small',say('← Mục lục','← Index'),index),prev=button('ed-small','‹',()=>open(i-1)),next=button('ed-small','›',()=>open(i+1));prev.disabled=i===0;next.disabled=i===chapters.length-1;
   nav.append(back,prev,el('span','ed-kicker',(i+1)+' / '+chapters.length),next);
   const article=el('article','sd-document ed-document');mountReadme(article,{tree:c.nodes});
   article.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(!a)return;const to=chapters.findIndex(x=>x.anchor===a.getAttribute('href').slice(1));if(to>=0&&to!==i){e.preventDefault();open(to);}});
   body.append(nav,article);
  }
  index();
 }).catch(()=>references());
}
