import {file,localWork,categories} from './recruiter-catalog.js?v=orientation6';
import {documentFor,mountReadme,authorRoles} from './readme-reader.js?v=readme-ae6831fc3a977e9f';
import {language,say} from './deck-locale.js';
import {signedAngleDelta,detent,wheelPixels} from './spatial-projection.js';

const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const button=(cls,txt,action)=>{const n=el('button',cls,txt);n.type='button';n.addEventListener('click',action);return n;};
const svg=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const wrap=(v,n)=>n?(v%n+n)%n:0;
const loc=x=>typeof x==='string'?x:x?.[language()]??x?.vi??'';
const sourceLink=(title,url,cls='ed-link')=>{try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)return null;const a=el('a',cls,title+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}};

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
  ['Operations','Đăng bài, phản hồi và giữ nhịp nội dung.','Publishing, replies and release cadence.']],
 'mot-chut-yeu-thuong-3':[
  ['Readiness','Kiểm soát thứ tự và độ sẵn sàng của nghệ sĩ tại cánh gà.','Track artist readiness and running order backstage.'],
  ['Cue calling','Báo cue khớp kỹ thuật và stage manager qua bộ đàm.','Call live cues to tech and stage management over comms.'],
  ['Staging','Đảm bảo vị trí ra vào đúng như đã tổng duyệt.','Keep stage marks and entrances true to rehearsal.']],
};

const ISLAND_BRIDGES={
 'mua-ha-thu-18':['Cây Đàn · không gian mưa UEH','Piano · UEH rain memory space'],
 'neu-ngay-mai':['Cây Đàn · không gian hoa phượng UEH','Piano · UEH flamboyant scene'],
 'live-performance':['Performance Gallery · toàn bộ 28 ảnh','Performance Gallery · full 28 frames'],
 'mot-chut-yeu-thuong-3':['Main Stage · gọi lại sân khấu tại FOH','Main Stage · recall show from FOH'],
 'ban-giao-huong-xanh':['Main Stage · khu SHOWTIME sân khấu','Main Stage · SHOWTIME stage area'],
 'get-downtown-2023':['Main Stage · lưu trữ live concert','Main Stage · live concert archive'],
 'prompt-to-play-vnggames':['VNG Gallery · bộ ảnh game jam','VNG Gallery · full jam gallery'],
 'mathpath':['Product Lab · mở web app trên kính 3D','Product Lab · live on 3D glass'],
 'eventflow':['Product Lab · thẻ quy trình tương tác','Product Lab · workflow display'],
};

const STATUS_LABELS={
 'published_music':['Đã phát hành','Released'],
 'published_platform_reel':['Bản thu đã chia sẻ','Published reel'],
 'completed_event':['Đêm diễn đã diễn ra','Completed show'],
 'photo_documented':['Lưu trữ bằng ảnh thật','Photo archive'],
 'active_channel':['Kênh đang vận hành','Active channel'],
 'active_rebuild':['Đang hoàn thiện quy trình','Active iteration'],
 'contest_entry':['Dự thi 24 giờ · VNGGames','24h jam entry · VNGGames'],
 'thesis_working_draft':['Khóa luận đang triển khai','Thesis in progress'],
};

export function workflowItems(w,lang){
 if(!w)return [];
 const authored=!w.editing&&workflows[w.id];
 if(authored)return authored.map(([label,vi,en])=>({label,body:lang==='en'?en:vi}));
 const points=(w.points??[]).filter(Boolean);
 return points.map((body,i)=>({label:String(i+1).padStart(2,'0'),body}));
}
const nodeText=n=>typeof n==='string'?n:n?.t==='img'?n.alt||'':(n?.children??[]).map(nodeText).join('');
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
function panelHead(label,_focus,_screenIndex){
 const h=el('header','ed-side-head');h.append(el('span','ed-kicker',label));
 return h;
}

/** Screen 01 — Creator identity, direct copyable contact, verified channels,
 *  and synchronized per-project role / workflow rotor. */
export function mountRadialProfile(panel,work,person,focus,state,localPoint){
 const w=localWork(work),lang=language(),h=panelHead(say('01 / NGƯỜI SÁNG TẠO','01 / CREATOR'),focus,2);
 const modes=[
  {key:'me',short:say('TÔI','ME'),title:say('Hồ sơ cá nhân','Creator profile'),items:[
   {label:say('Học vấn','Education'),body:loc(person?.education)}]},
  {key:'role',short:say('VAI TRÒ','ROLE'),title:say('Vai trò trong tác phẩm','Role on this work'),items:authorRoles(w,lang).map(label=>({label,body:w.role||w.summary||''}))},
  {key:'flow',short:say('QUY TRÌNH','FLOW'),title:say('Quy trình tham gia','Production flow'),items:workflowItems(w,lang)}
 ];
 for(const m of modes)if(!m.items.length)m.items=[{label:w.name,body:w.role||w.summary||say('Xem tư liệu bên phải','See references on screen 03')}];
 let mode=wrap(state.mode??0,3),active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length),phase=0,phaseRing=null;
 const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const top=el('div','ed-profile-top'),radial=el('div','ed-radial'),drawing=svg('svg',{viewBox:'0 0 320 320','aria-hidden':'true'});
 const grip=el('span','ed-grip-indicator');grip.setAttribute('aria-hidden','true');
 radial.tabIndex=0;radial.setAttribute('role','group');radial.setAttribute('aria-label',say('Vòng hồ sơ: lên xuống đổi nhóm, trái phải đổi mục','Profile dial: up/down group, left/right item'));
 for(const [r,cls] of [[96,'inner'],[158,'outer'],[222,'guide']]){
  drawing.append(svg('path',{d:arc(r,0,90),class:'ed-track ed-'+cls}));
 }
 for(let a=0;a<=90;a+=3){
  const p=orbitPoint(a%15===0?215:220,a),q=orbitPoint(a%15===0?232:226,a);
  drawing.append(svg('path',{d:'M '+p.x+' '+p.y+' L '+q.x+' '+q.y,class:'ed-tick'+(a%15===0?' ed-major-tick':'')}));
 }
 for(const r of [111,180])drawing.append(svg('path',{d:arc(r,2,88),class:'ed-bevel-rail'}));
 const modeMark=svg('path',{d:arc(96,38,52),class:'ed-active-arc'});
 const itemMark=svg('path',{d:arc(158,38,52),class:'ed-active-arc'});
 drawing.append(modeMark,itemMark);
 // Wide transparent strokes accept drag/wheel without cluttering the dial.
 for(const [r,kind] of [[96,'mode'],[158,'item']]){
  drawing.append(svg('path',{d:arc(r,1,89),class:'ed-drag-track','data-ring':kind}));
 }
 const avatar=button('ed-avatar','',()=>{mode=0;active=0;update();});
 const photo=el('img');photo.src=file('portrait.webp');photo.alt='Lê Quốc Khánh';photo.draggable=false;avatar.append(photo);
 avatar.setAttribute('aria-label',say('Xem thông tin cá nhân','View creator profile'));
 const inner=el('div','ed-nodes ed-inner-nodes'),outer=el('div','ed-nodes ed-outer-nodes');
 radial.append(drawing,avatar,inner,outer,grip);

 const text=el('div','ed-profile-detail'),name=el('h2',null,'Lê Quốc Khánh'),alias=el('p','ed-alias','MEN LEE');
 const general=el('p','ed-general',loc(person?.role));
 const rule=el('div','ed-detail-rule');
 const eyebrow=el('p','ed-kicker'),itemTitle=el('h3'),body=el('p','ed-detail-copy');

 // Direct copyable email row for fast recruiter contact.
 const contactRow=el('div','ed-contact-row');
 const email='mencan308@gmail.com';
 const contact=el('a','ed-link',email);contact.href='mailto:'+email;
 const copyBtn=button('ed-copy',say('Chép','Copy'),()=>{
  navigator.clipboard?.writeText?.(email).then(()=>{
   copyBtn.textContent=say('✓ Đã chép','✓ Copied');
   copyBtn.dataset.copied='true';
   window.setTimeout(()=>{if(copyBtn.isConnected){copyBtn.textContent=say('Chép','Copy');delete copyBtn.dataset.copied;}},1800);
  }).catch(()=>{copyBtn.textContent=say('Chọn email','Select');});
 });
 copyBtn.setAttribute('aria-label',say('Sao chép địa chỉ email','Copy email address'));
 contactRow.append(contact,copyBtn);

 // Compact verified social channel pills sourced exclusively from portfolio person data.
 const channelList=(person?.channels||person?.links||[]).filter(c=>typeof c?.url==='string'&&/^https:\/\//.test(c.url)).slice(0,4);
 const channels=el('div','ed-channels');
 for(const ch of channelList){
  const label=typeof ch.label==='string'?ch.label:loc(ch.label)||ch.name||'';
  if(!label)continue;
  const a=sourceLink(label,ch.url,'ed-channel');
  if(a)channels.append(a);
 }

 // All personal facts stay visible together; only role/workflow use item paging.
 const facts=el('dl','ed-profile-facts');
 const education=(loc(person?.education)||'').split(' · ');
 for(const [label,value] of [
  [say('Trường','University'),education[0]||'UEH'],
  [say('Ngành','Major'),education[1]||say('Quản trị dịch vụ sự kiện & giải trí','Event & Entertainment Services Management')],
  ['GPA',person?.gpa?.value||''],
  [say('Tình trạng','Status'),education[2]||say('Đã tốt nghiệp','Graduated')]
 ]){if(!value)continue;const row=el('div','ed-profile-fact');row.append(el('dt',null,label),el('dd',null,value));facts.append(row);}
 const counter=el('div','ed-step-control'),prev=button('ed-small','‹',()=>rotate('item',-1)),next=button('ed-small','›',()=>rotate('item',1)),number=el('span','ed-counter');
 prev.setAttribute('aria-label',say('Mục trước','Previous item'));next.setAttribute('aria-label',say('Mục tiếp','Next item'));
 counter.append(prev,number,next);
 const live=el('span','ed-sr-only');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
 text.append(name,alias,general,rule,eyebrow,itemTitle,body,facts,contactRow);
 if(channels.children.length)text.append(channels);
 text.append(counter,live);
 top.append(radial,text);

 // Synchronized lower ribbon immediately shows the creator's exact workflow inside Screen 02's active work.
 const bottom=el('div','ed-flow-strip'),label=el('div','ed-flow-label'),strip=el('div','ed-flow-items');
 bottom.append(label,strip);
 const footer=el('footer','ed-profile-foot');
 footer.append(
  el('span',null,say('XOAY VÒNG · ↑↓ NHÓM · ←→ MỤC','SPIN DIAL · ↑↓ GROUP · ←→ ITEM')),
  el('span',null,w.role?authorRoles(w,lang)[0]||w.year||'':w.year||'')
 );
 panel.replaceChildren(h,top,bottom,footer);

 function rotate(which,step){
  if(which==='mode'){mode=wrap(mode+step,3);active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length);}
  else active=wrap(active+step,modes[mode].items.length);
  update();
 }
 function setPosition(n,r,a){
  const last=Number(n.dataset.angle);
  if(Number.isFinite(last)&&Math.abs(last-a)>58&&!reduced()){
   n.dataset.wrap='true';n.getAnimations?.().forEach(x=>x.cancel());
   const anim=n.animate?.([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
   if(anim)anim.onfinish=()=>delete n.dataset.wrap;else delete n.dataset.wrap;
  }
  n.dataset.angle=String(a);n.style.left='72px';n.style.top='72px';
  n.style.transform='translate(-50%,-50%) rotate('+a+'deg) translateX('+r+'px) rotate('+(-a)+'deg)';
 }
 const innerButtons=modes.map((m,i)=>{
  const b=button('ed-orbit-mode',m.short,()=>{mode=i;active=wrap(state.items?.[modes[mode].key]??0,modes[mode].items.length);update();});
  inner.append(b);return b;
 });
 let outerButtons=[];
 function rebuildOuter(){
  outer.replaceChildren();
  outerButtons=modes[mode].items.map((item,i)=>{
   const b=button('ed-orbit-item',String(i+1).padStart(2,'0'),()=>{active=i;update();});
   b.setAttribute('aria-label',item.label);b.title=item.label;outer.append(b);return b;
  });
 }
 let previousMode=-1;
 const workflowButtons=modes[2].items.map((v,i)=>{
  const b=button('ed-flow-item','',()=>{mode=2;active=i;update();});
  b.append(el('span','ed-flow-num',String(i+1).padStart(2,'0')),el('strong',null,/^\d+$/.test(v.label)?v.body:v.label));
  b.title=v.body;strip.append(b);return b;
 });
 label.textContent=say('VAI TRÒ TRONG','ACTIVE WORK')+' · '+w.name;
 function paintRotor(){
  innerButtons.forEach((b,i)=>{
   const offset=wrap(i-mode+1,3)-1,a=45+offset*35+(phaseRing==='mode'?phase*.65:0);
   setPosition(b,98,Math.max(3,Math.min(87,a)));b.setAttribute('aria-pressed',String(i===mode));
  });
  const n=modes[mode].items.length,slots=orbitSlots(n,active),shift=phaseRing==='item'?phase*(n<=2?.32:.65):0;
  outerButtons.forEach((b,i)=>{
   const a=slots[i];b.hidden=a===null;
   if(a!==null)setPosition(b,158,Math.max(3,Math.min(87,a+shift)));
   b.setAttribute('aria-pressed',String(i===active));
  });
  const a=Math.max(9,Math.min(81,(slots[active]??45)+shift));
  itemMark.setAttribute('d',arc(158,a-9,a+9));
  const ma=45+(phaseRing==='mode'?phase*.65:0);
  modeMark.setAttribute('d',arc(96,ma-7,ma+7));
  grip.style.setProperty('--ed-grip-angle',(phaseRing==='mode'?ma:a)+'deg');
  grip.dataset.ring=phaseRing||'item';
 }
 function update(){
  const m=modes[mode],item=m.items[active];state.mode=mode;state.items??={};state.items[m.key]=active;
  if(previousMode!==mode){rebuildOuter();previousMode=mode;}
  paintRotor();
  const n=m.items.length,changed=eyebrow.textContent!==m.title+' / '+(active+1);
  const personal=m.key==='me';
  text.dataset.mode=m.key;
  facts.hidden=!personal;
  eyebrow.hidden=itemTitle.hidden=body.hidden=counter.hidden=personal;
  outer.hidden=personal;
  itemMark.style.visibility=personal?'hidden':'';
  eyebrow.textContent=personal?m.title:m.title+' / '+(active+1);
  itemTitle.textContent=item.label;
  body.textContent=item.body;
  contactRow.hidden=false;
  channels.hidden=mode!==0;
  live.textContent=m.title+' — '+item.label;
  if(changed&&!reduced()){
   itemTitle.getAnimations?.().forEach(a=>a.cancel());body.getAnimations?.().forEach(a=>a.cancel());
   itemTitle.animate?.([{opacity:.22,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.16,1,.3,1)'});
   body.animate?.([{opacity:.22,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'cubic-bezier(.16,1,.3,1)'});
  }
  number.textContent=String(active+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
  prev.disabled=next.disabled=n<2;
  workflowButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===2&&i===active)));
 }
 function coords(e){
  const p=localPoint?.(radial,e);
  if(p)return [p.x-72,p.y-72];
  const r=radial.getBoundingClientRect();
  return [(e.clientX-r.left)*320/Math.max(1,r.width)-72,(e.clientY-r.top)*320/Math.max(1,r.height)-72];
 }
 function hitRing(e){
  const t=e.target;
  return t.closest?.('[data-ring]')?.getAttribute('data-ring')||(t.closest?.('.ed-orbit-mode')?'mode':t.closest?.('.ed-orbit-item')?'item':Math.hypot(...coords(e))<127?'mode':'item');
 }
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
 strip.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){e.preventDefault();strip.scrollLeft+=wheelPixels(e,strip.clientWidth);}},{passive:false});
 update();
 return {rotate};
}

/** Screen 03 — Deep critical dossier / full bilingual README with sticky chapter bar,
 *  avoiding superficial duplication of Screen 01's rotor or Screen 02's poster stage. */
export function mountEditorialReadme(panel,work,focus,ctx={}){
 const w=localWork(work),lang=language();
 const h=panelHead(w.readme?'03 / README':say('03 / HỒ SƠ SÂU','03 / DEEP DOSSIER'),focus,3);
 const body=el('div','ed-read-body'),foot=el('footer','ed-read-foot');
 const readerStatus=el('span','ed-reader-status ed-sr-only');body.title=say('Cuộn để đọc toàn bộ hồ sơ','Scroll for the full dossier');
 foot.append(readerStatus);
 body.tabIndex=0;body.setAttribute('aria-label',say('Đọc hồ sơ chi tiết','Continuous dossier reader'));
 const source=sourceLink(w.readme?say('README gốc','Original README'):say('Tư liệu gốc','Original source'),w.showcase||w.source||w.target);
 if(source)foot.append(source);
 panel.replaceChildren(h,body,foot);
 const live=()=>body.isConnected;

 function bindScrollProgress(labelText){
  let last=-1;
  const updateProgress=()=>{
   const max=body.scrollHeight-body.clientHeight;
   const p=max>0?Math.round(Math.max(0,Math.min(1,body.scrollTop/max))*100):100;
   if(last===p)return;last=p;
   h.style.setProperty('--ed-read-progress',p+'%');
   readerStatus.textContent=max>20?`${p}% · ${labelText}`:say('ĐÃ ĐỦ TRANG','COMPLETE');
  };
  body.addEventListener('scroll',updateProgress,{passive:true});
  body.addEventListener('load',updateProgress,true);
  body.addEventListener('toggle',updateProgress,true);
  updateProgress();
 }

 function references(){
  if(!live())return;
  body.replaceChildren();body.scrollTop=0;
  const article=el('div','ed-dossier-sheet');

  // Provenance strip (discipline + verified status/year — never re-stamping the big Screen 02 image).
  const meta=el('div','ed-provenance');
  const catName=categories(lang)[w.type]||w.type;
  meta.append(el('span','ed-kicker',catName+(w.year?' · '+w.year:'')));
  const stPair=STATUS_LABELS[w.status];
  if(stPair)meta.append(el('span','ed-status-tag',say(stPair[0],stPair[1])));
  article.append(meta);

  if(w.tagline||w.hook){
   article.append(el('p','ed-ref-lead',w.summary?w.tagline||w.hook:w.hook||w.tagline));
  }
  if(w.summary){
   const block=el('section','ed-dossier-block');
   block.append(el('h4',null,say('Bối cảnh & chủ đích','Context & intent')),el('p','ed-ref-copy',w.summary));
   article.append(block);
  }
  if(w.role){
   const block=el('section','ed-dossier-block');
   block.append(el('h4',null,say('Phạm vi đảm nhiệm','Scope & responsibility')));
   const chips=el('div','ed-role-tags');
   for(const r of authorRoles(w,lang))chips.append(el('span','ed-role-tag',r));
   block.append(chips);
   article.append(block);
  }
  const points=(w.points??[]).filter(Boolean);
  if(points.length){
   const block=el('section','ed-dossier-block');
   block.append(el('h4',null,say('Đóng góp cụ thể','Concrete contributions')));
   const flow=el('ol','ed-dossier-flow');
   for(const [i,pt] of points.entries()){
    const li=el('li');
    li.append(el('span','ed-kicker',String(i+1).padStart(2,'0')),el('p','ed-ref-copy',pt));
    flow.append(li);
   }
   block.append(flow);
   article.append(block);
  }
  if(w.outcome){
   const callout=el('aside','ed-outcome-band');
   callout.append(el('span','ed-kicker',say('Kết quả ghi nhận','Recorded outcome')),el('p','ed-ref-result',w.outcome));
   article.append(callout);
  }
  for(const section of w.dossier?.sections??[]){
   const block=el('section','ed-dossier-section');
   if(section.title)block.append(el('h4',null,section.title));
   if(section.body)block.append(el('p','ed-ref-copy',section.body));
   if(section.image){
    const figure=el('figure');
    const image=el('img','ed-ref-image');image.src=file(section.image);image.alt=section.caption||section.title||w.name;image.loading='lazy';
    if(ctx.onPhoto){const open=button('ed-photo-open',say('⤢ Xem ảnh gốc','⤢ View original photo'),()=>ctx.onPhoto([{src:image.src,alt:image.alt}],0));figure.append(open);}
    figure.append(image);if(section.caption)figure.append(el('figcaption',null,section.caption));
    block.append(figure);
   }
   article.append(block);
  }

  // Verified external links styled as refined editorial rows.
  const links=el('div','ed-ref-rows'),seen=new Set();
  for(const l of [...(w.links??[]),{url:w.source,label:w.sourceLabel},{url:w.target,label:say('Trải nghiệm dự án','Open live project')}]){
   if(!l.url||seen.has(l.url))continue;seen.add(l.url);
   const a=sourceLink(loc(l.label)||say('Tư liệu gốc','Original reference'),l.url,'ed-ref-row');
   if(a)links.append(a);
  }
  if(links.children.length){
   const block=el('section','ed-dossier-block');
   block.append(el('h4',null,say('Liên kết & tư liệu','Links & references')),links);
   article.append(block);
  }

  // Spatial continuity cue noting deeper physical exhibit on the 3D Island.
  const bridge=ISLAND_BRIDGES[w.id];
  if(bridge){
   const note=el('div','ed-island-bridge');
   note.append(
    el('span','ed-kicker',say('◈ MỞ RỘNG TRÊN ĐẢO 3D','◈ ON THE 3D ISLAND')),
    el('p',null,say(bridge[0],bridge[1]))
   );
   article.append(note);
  }

  // Sibling works in the same discipline for organic lateral discovery.
  if(Array.isArray(ctx.catalog)&&typeof ctx.choose==='function'){
   const siblings=ctx.catalog.filter(item=>item.type===w.type&&item.id!==w.id).slice(0,3);
   if(siblings.length){
    const block=el('section','ed-dossier-block ed-related');
    block.append(el('h4',null,say('Cùng lĩnh vực','More in this discipline')));
    const list=el('div','ed-related-list');
    for(const sib of siblings){
     const b=button('ed-related-btn','',()=>ctx.choose(sib.id));
     b.append(el('span',null,sib.name),el('i',null,'→'));
     list.append(b);
    }
    block.append(list);
    article.append(block);
   }
  }

  body.append(article);
  bindScrollProgress(say('HỒ SƠ','DOSSIER'));
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
   article.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
  }
 }

 if(!w.readme){references();return;}
 body.append(el('p','ed-kicker ed-loading-note',say('Đang tải tài liệu gốc…','Loading full dossier…')));
 body.setAttribute('aria-label',say('Đọc README liên tục','Continuous README reader'));
 documentFor(w.readme,lang).then(doc=>{
  if(!live())return;
  if(!Array.isArray(doc?.tree)||!doc.tree.length){references();return;}
  body.replaceChildren();body.scrollTop=0;
  if(doc.language==='vi'&&doc.sourceLanguage==='en'){const note=el('p','ed-source-language',say('Bản dịch tiếng Việt · README đồng bộ từ GitHub','Vietnamese translation · README synced from GitHub'));body.append(note);}

  // Compact sticky horizontal chapter jump strip for fast recruiter skimming.
  const chapters=readmeSections(doc,say('Tổng quan','Overview')).filter(c=>c.title&&c.title.length<44).slice(0,8);
  const article=el('article','sd-document ed-document ed-continuous-readme');
  mountReadme(article,doc);

  if(chapters.length>1){
   const toc=el('nav','ed-toc');toc.setAttribute('aria-label',say('Mục lục tài liệu','Document chapters'));
   chapters.forEach((ch,i)=>{
    const cleanTitle=ch.title.replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\s·•\-—]+/u,'').trim()||ch.title;
    const chip=button('ed-toc-chip',cleanTitle,()=>{
     const target=i===0?article:article.querySelector('#'+CSS.escape('mrd-read-'+ch.anchor));
     if(target)target.scrollIntoView({block:'start',behavior:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    });
    toc.append(chip);
   });
   body.append(toc);
  }
  body.append(article);

  for(const table of article.querySelectorAll('table')){
   const figures=table.querySelectorAll('img:not(.mrd-doc-badge)').length;
   const maxCells=Math.max(0,...Array.from(table.rows,row=>row.cells.length));
   if(figures&&maxCells<=2)table.classList.add('ed-illustrated-table');
   else{
    const frame=el('div','ed-table-scroll');table.before(frame);frame.append(table);
    frame.tabIndex=0;frame.setAttribute('aria-label',say('Bảng dữ liệu','Data table'));
   }
  }
  for(const image of article.querySelectorAll('img'))image.decoding='async';
  const first=article.querySelector('img:not(.mrd-doc-badge)');
  if(first){first.loading='eager';first.fetchPriority='high';}
  bindScrollProgress(say('ĐỌC TÀI LIỆU','READING'));
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
   article.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'ease-out'});
  }
 }).catch(()=>references());
}
