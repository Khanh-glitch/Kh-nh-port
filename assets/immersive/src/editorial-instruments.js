import {file,localWork} from './recruiter-catalog.js?v=1210-audience1';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js';
import {language,say} from './deck-locale.js';
import {signedAngleDelta,detent,wheelPixels} from './spatial-projection.js?v=1210-audience1';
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
export function orbitSlots(count,active){
 const n=Math.max(0,Math.trunc(count));if(!n)return [];
 if(n===1)return [45];if(n===2)return [25,65];
 return Array.from({length:n},(_,i)=>{let d=wrap(i-wrap(active,n),n);if(d>Math.floor(n/2))d-=n;return Math.abs(d)<=1?45+d*35:null;});
}
const arc=(r,a,b)=>{const p=orbitPoint(r,a),q=orbitPoint(r,b);return 'M '+p.x+' '+p.y+' A '+r+' '+r+' 0 0 1 '+q.x+' '+q.y;};
function panelHead(label,focus,index){
 const h=el('header','ed-side-head');h.append(el('span','ed-kicker',label));
 const k=button('ed-focus','⤢',()=>focus(index));k.setAttribute('aria-label',say('Phóng màn hình','Focus display'));k.dataset.editorialFocus=String(index);h.append(k);return h;
}
export function mountRadialProfile(panel,work,person,focus,state,localPoint){
 const w=localWork(work),lang=language(),h=panelHead(say('01 / NGƯỜI SÁNG TẠO','01 / CREATOR'),focus,2);
 const modes=[
  {key:'me',short:say('TÔI','ME'),title:say('Thông tin cá nhân','Profile'),items:[
   {label:'UEH',body:loc(person?.education)||say('Đã tốt nghiệp','Graduate')},
   {label:'Sen Việt',body:loc(person?.experience)||loc(person?.intro)},
   {label:say('Liên hệ','Contact'),body:loc(person?.location),contact:true}]},
  {key:'role',short:say('VAI TRÒ','ROLE'),title:say('Vai trò trong dự án','Project role'),items:authorRoles(w,lang).map(label=>({label,body:w.role||w.summary||''}))},
  {key:'flow',short:say('QUY TRÌNH','FLOW'),title:say('Quá trình thực hiện','Project workflow'),items:workflowItems(w,lang)}
 ];
 for(const m of modes)if(!m.items.length)m.items=[{label:w.name,body:w.role||w.summary||say('Xem tư liệu bên phải','See references on the right')}];
 let mode=wrap(state.mode??2,3),active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length),phase=0,phaseRing=null;
 const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const top=el('div','ed-profile-top'),radial=el('div','ed-radial'),drawing=svg('svg',{viewBox:'0 0 320 320','aria-hidden':'true'});
 const ringElements=[];
 const grip=el('span','ed-grip-indicator');grip.setAttribute('aria-hidden','true');
 radial.tabIndex=0;radial.setAttribute('role','group');radial.setAttribute('aria-label',say('Vòng hồ sơ: lên xuống đổi nhóm, trái phải đổi mục','Profile dial: up/down group, left/right item'));
 for(const [r,cls] of [[96,'inner'],[158,'outer'],[222,'guide']]){
  drawing.append(svg('path',{d:arc(r,0,90),class:'ed-track ed-'+cls}));
 }
 for(let a=0;a<=90;a+=3){const p=orbitPoint(a%15===0?216:220,a),q=orbitPoint(a%15===0?232:226,a);drawing.append(svg('path',{d:'M '+p.x+' '+p.y+' L '+q.x+' '+q.y,class:'ed-tick'+(a%15===0?' ed-major-tick':'')}));}
 for(const r of [111,180])drawing.append(svg('path',{d:arc(r,2,88),class:'ed-bevel-rail'}));
 const modeMark=svg('path',{d:arc(96,38,52),class:'ed-active-arc'});
 const itemMark=svg('path',{d:arc(158,38,52),class:'ed-active-arc'});
 drawing.append(modeMark,itemMark);
 // Wide transparent strokes accept drag/wheel without placing controls over the scene.
 for(const [r,kind] of [[96,'mode'],[158,'item']]){
  const track=svg('path',{d:arc(r,1,89),class:'ed-drag-track','data-ring':kind});
  drawing.append(track);ringElements.push([track,kind]);
 }
 const avatar=button('ed-avatar','',()=>{mode=0;active=0;update();});
 const photo=el('img');photo.src=file('portrait.webp');photo.alt='Lê Quốc Khánh';photo.draggable=false;avatar.append(photo);
 avatar.setAttribute('aria-label',say('Xem thông tin cá nhân','View creator profile'));
 const inner=el('div','ed-nodes ed-inner-nodes'),outer=el('div','ed-nodes ed-outer-nodes');
 radial.append(drawing,avatar,inner,outer,grip);
 const text=el('div','ed-profile-detail'),name=el('h2',null,'Lê Quốc Khánh'),alias=el('p','ed-alias','MEN LEE'),eyebrow=el('p','ed-kicker'),itemTitle=el('h3'),body=el('p','ed-detail-copy'),contact=el('a','ed-link','mencan308@gmail.com');contact.href='mailto:mencan308@gmail.com';
 const counter=el('div','ed-step-control'),prev=button('ed-small','‹',()=>rotate('item',-1)),next=button('ed-small','›',()=>rotate('item',1)),number=el('span','ed-counter');
 prev.setAttribute('aria-label',say('Mục trước','Previous item'));next.setAttribute('aria-label',say('Mục tiếp','Next item'));counter.append(prev,number,next);
 const general=el('p','ed-general',loc(person?.role));const rule=el('div','ed-detail-rule');const live=el('span','ed-sr-only');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
 text.append(name,alias,general,rule,eyebrow,itemTitle,body,contact,counter,live);top.append(radial,text);
 const bottom=el('div','ed-flow-strip'),label=el('div','ed-flow-label'),strip=el('div','ed-flow-items');bottom.append(label,strip);
 const footer=el('footer','ed-profile-foot');footer.append(el('span',null,say('KÉO / CUỘN · ↑↓ NHÓM · ←→ MỤC','DRAG / SCROLL · ↑↓ GROUP · ←→ ITEM')),el('span',null,w.year||''));
 panel.replaceChildren(h,top,bottom,footer);
 function rotate(which,step){if(which==='mode'){mode=wrap(mode+step,3);active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length);}else active=wrap(active+step,modes[mode].items.length);update();}
 function setPosition(n,r,a){
  const last=Number(n.dataset.angle);if(Number.isFinite(last)&&Math.abs(last-a)>58&&!reduced()){n.dataset.wrap='true';n.getAnimations?.().forEach(x=>x.cancel());const anim=n.animate?.([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});if(anim)anim.onfinish=()=>delete n.dataset.wrap;else delete n.dataset.wrap;}
  n.dataset.angle=String(a);n.style.left='72px';n.style.top='72px';
  n.style.transform='translate(-50%,-50%) rotate('+a+'deg) translateX('+r+'px) rotate('+(-a)+'deg)';
 }
 // Three visible angular slots; cycling rotates the actual labelled nodes
 // through those slots. Only the centre selection expands into detail.
 const innerButtons=modes.map((m,i)=>{const b=button('ed-orbit-mode',m.short,()=>{mode=i;active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length);update();});inner.append(b);return b;});
 let outerButtons=[];
 function rebuildOuter(){
  outer.replaceChildren();outerButtons=modes[mode].items.map((item,i)=>{const b=button('ed-orbit-item',String(i+1).padStart(2,'0'),()=>{active=i;update();});b.setAttribute('aria-label',item.label);b.title=item.label;outer.append(b);return b;});
 }
 let previousMode=-1;
 const workflowButtons=modes[2].items.map((v,i)=>{
  const b=button('ed-flow-item','',()=>{mode=2;active=i;update();});
  b.append(el('span','ed-flow-num',String(i+1).padStart(2,'0')),el('strong',null,/^\d+$/.test(v.label)?v.body:v.label));b.title=v.body;strip.append(b);return b;
 });
 label.textContent=say('QUÁ TRÌNH','WORKFLOW')+' / '+w.name;
 function paintRotor(){
  innerButtons.forEach((b,i)=>{const offset=wrap(i-mode+1,3)-1,a=45+offset*35+(phaseRing==='mode'?phase*.65:0);setPosition(b,98,Math.max(3,Math.min(87,a)));b.setAttribute('aria-pressed',String(i===mode));});
  const n=modes[mode].items.length,slots=orbitSlots(n,active),shift=phaseRing==='item'?phase*(n<=2?.32:.65):0;
  outerButtons.forEach((b,i)=>{const a=slots[i];b.hidden=a===null;if(a!==null)setPosition(b,158,Math.max(3,Math.min(87,a+shift)));b.setAttribute('aria-pressed',String(i===active));});
  const a=Math.max(9,Math.min(81,(slots[active]??45)+shift));itemMark.setAttribute('d',arc(158,a-9,a+9));
  const ma=45+(phaseRing==='mode'?phase*.65:0);modeMark.setAttribute('d',arc(96,ma-7,ma+7));
  grip.style.setProperty('--ed-grip-angle',(phaseRing==='mode'?ma:a)+'deg');grip.dataset.ring=phaseRing||'item';
 }
 function update(){
  const m=modes[mode],item=m.items[active];state.mode=mode;state.items??={};state.items[m.key]=active;
  if(previousMode!==mode){rebuildOuter();previousMode=mode;}paintRotor();
  const n=m.items.length,changed=eyebrow.textContent!==m.title+' / '+(active+1);
  eyebrow.textContent=m.title+' / '+(active+1);itemTitle.textContent=item.label;body.textContent=item.body;contact.hidden=false;
  live.textContent=m.title+' — '+item.label;
  if(changed&&!reduced()){
   itemTitle.getAnimations?.().forEach(a=>a.cancel());body.getAnimations?.().forEach(a=>a.cancel());
   itemTitle.animate?.([{opacity:.25,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:280,easing:'cubic-bezier(.16,1,.3,1)'});
   body.animate?.([{opacity:.25,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:350,easing:'cubic-bezier(.16,1,.3,1)'});
  }
  number.textContent=String(active+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');prev.disabled=next.disabled=n<2;
  workflowButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===2&&i===active)));
 }
 // Exact local coordinates and a fractional rotor follow the hand.
 function coords(e){const p=localPoint?.(radial,e);if(p)return [p.x-72,p.y-72];const r=radial.getBoundingClientRect();return [(e.clientX-r.left)*320/Math.max(1,r.width)-72,(e.clientY-r.top)*320/Math.max(1,r.height)-72];}
 function hitRing(e){const t=e.target;return t.closest?.('[data-ring]')?.getAttribute('data-ring')||(t.closest?.('.ed-orbit-mode')?'mode':t.closest?.('.ed-orbit-item')?'item':Math.hypot(...coords(e))<127?'mode':'item');}
 function angle(e){const [x,y]=coords(e);return Math.atan2(y,x)*180/Math.PI;}
 let drag=null,wheel=0,lastWheel=-Infinity,lastKind=null,lastStep=-Infinity,suppressUntil=0;
 function settle(){delete radial.dataset.dragging;phase=0;phaseRing=null;paintRotor();}
 radial.addEventListener('wheel',e=>{
  if(e.ctrlKey)return;e.preventDefault();e.stopPropagation();const kind=hitRing(e),now=performance.now();
  if(kind!==lastKind||now-lastWheel>190)wheel=0;lastKind=kind;lastWheel=now;wheel+=wheelPixels(e,radial.clientHeight);
  if(Math.abs(wheel)>=32&&now-lastStep>95){lastStep=now;rotate(kind,Math.sign(wheel));wheel=0;}
 },{passive:false});
 radial.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest?.('.ed-avatar')||drag)return;
  const p=coords(e);drag={id:e.pointerId,kind:hitRing(e),last:angle(e),delta:0,moved:false,x:p[0],y:p[1]};
  try{e.target.setPointerCapture(e.pointerId);}catch{}
 });
 radial.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const p=coords(e),a=angle(e),d=signedAngleDelta(a,drag.last);drag.last=a;
  if(!drag.moved&&Math.hypot(p[0]-drag.x,p[1]-drag.y)<6)return;
  if(!drag.moved){drag.moved=true;radial.dataset.dragging='true';try{radial.setPointerCapture(e.pointerId);}catch{}}
  drag.delta+=d;const snap=detent(drag.delta,27);drag.delta=snap.rest;
  phase=drag.delta;phaseRing=drag.kind;
  if(snap.step)rotate(drag.kind,-snap.step);else paintRotor();
 });
 function release(e){
  if(!drag||drag.id!==e.pointerId||e.type==='lostpointercapture'&&e.target!==radial&&drag.moved)return;
  const d=drag;drag=null;
  if(d.moved){suppressUntil=performance.now()+300;if(e.type==='pointerup'&&Math.abs(d.delta)>13)rotate(d.kind,-Math.sign(d.delta));}
  settle();
 }
 for(const t of ['pointerup','pointercancel','lostpointercapture'])radial.addEventListener(t,release);
 radial.addEventListener('click',e=>{if(e.detail&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 strip.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){e.preventDefault();strip.scrollLeft+=wheelPixels(e,strip.clientWidth);}}, {passive:false});
 update();
 return {rotate};
}
export function mountEditorialReadme(panel,work,focus){
 const w=localWork(work),h=panelHead(w.readme?'03 / README':say('03 / TƯ LIỆU','03 / REFERENCES'),focus,3),body=el('div','ed-read-body'),foot=el('footer','ed-read-foot');
 const readerStatus=el('span','ed-reader-status',say('CUỘN ĐỂ ĐỌC','SCROLL TO READ'));foot.append(readerStatus);body.tabIndex=0;body.setAttribute('aria-label',say('Đọc tài liệu liên tục','Continuous document reader'));
 const source=sourceLink(w.readme?say('README gốc','Original README'):say('Tư liệu gốc','Original source'),w.showcase||w.source||w.target);if(source)foot.append(source);
 panel.replaceChildren(h,body,foot);
 const live=()=>body.isConnected;
 function references(){
  if(!live())return;body.replaceChildren();
  const art=w.cover||w.jacket||w.image;if(art){const im=el('img','ed-ref-image');im.src=file(art);im.alt=w.name;im.loading='lazy';body.append(im);}
  body.append(el('div','ed-kicker',say('HỒ SƠ SÁNG TẠO','CREATIVE DOSSIER')),el('h3',null,w.name));
  if(w.hook||w.tagline)body.append(el('p','ed-ref-lead',w.hook||w.tagline));
  if(w.summary)body.append(el('p','ed-ref-copy',w.summary));
  if(w.role){body.append(el('h4',null,say('Vai trò của tôi','My contribution')),el('p','ed-ref-copy',w.role));}
  const steps=workflowItems(w,language());
  if(steps.length){body.append(el('h4',null,say('Từ ý tưởng đến thực hiện','From intent to delivery')));const flow=el('ol','ed-dossier-flow');for(const [i,step] of steps.entries()){const li=el('li');li.append(el('span','ed-kicker',String(i+1).padStart(2,'0')+' / '+step.label),el('p','ed-ref-copy',step.body));flow.append(li);}body.append(flow);}
  if(w.outcome)body.append(el('h4',null,say('Kết quả','Outcome')));
  if(w.outcome)body.append(el('p','ed-ref-result',w.outcome));
  for(const section of w.dossier?.sections??[]){
   const block=el('section','ed-dossier-section');if(section.title)block.append(el('h4',null,section.title));
   if(section.body)block.append(el('p','ed-ref-copy',section.body));
   if(section.image){const figure=el('figure');const image=el('img','ed-ref-image');image.src=file(section.image);image.alt=section.caption||section.title||w.name;image.loading='lazy';figure.append(image);if(section.caption)figure.append(el('figcaption',null,section.caption));block.append(figure);}body.append(block);
  }
  const links=el('div','ed-refs'),seen=new Set();
  for(const l of [...(w.links??[]),{url:w.source,label:w.sourceLabel},{url:w.target,label:say('Trải nghiệm dự án','Experience the project')}]){if(!l.url||seen.has(l.url))continue;seen.add(l.url);const a=sourceLink(loc(l.label)||say('Tư liệu','Reference'),l.url);if(a)links.append(a);}body.append(links);
 }
 if(!w.readme){references();return;}
 body.append(el('p','ed-kicker',say('Đang tải hồ sơ…','Loading dossier…')));
 body.tabIndex=0;body.setAttribute('aria-label',say('Đọc README liên tục','Continuous README reader'));
 documentFor(w.readme,language()).then(doc=>{
  if(!live())return;if(!Array.isArray(doc?.tree)||!doc.tree.length){references();return;}
  body.replaceChildren();body.scrollTop=0;
  const article=el('article','sd-document ed-document ed-continuous-readme');mountReadme(article,doc);body.append(article);
  for(const table of article.querySelectorAll('table')){
   const figures=table.querySelectorAll('img:not(.mrd-doc-badge)').length,maxCells=Math.max(0,...Array.from(table.rows,row=>row.cells.length));
   if(figures&&maxCells<=2)table.classList.add('ed-illustrated-table');
   else{const frame=el('div','ed-table-scroll');table.before(frame);frame.append(table);frame.tabIndex=0;frame.setAttribute('aria-label',say('Bảng dữ liệu','Data table'));}
  }
  for(const image of article.querySelectorAll('img'))image.decoding='async';
  const first=article.querySelector('img:not(.mrd-doc-badge)');if(first){first.loading='eager';first.fetchPriority='high';}
  let last=-1;
  const progress=()=>{const max=body.scrollHeight-body.clientHeight,p=max>0?Math.round(Math.max(0,Math.min(1,body.scrollTop/max))*100):100;if(last===p)return;last=p;h.style.setProperty('--ed-read-progress',p+'%');readerStatus.textContent=p+'% · '+say('ĐỌC TÀI LIỆU','READING');};
  body.addEventListener('scroll',progress,{passive:true});article.addEventListener('load',progress,true);article.addEventListener('toggle',progress,true);progress();
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)article.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'ease-out'});
 }).catch(()=>references());
}
