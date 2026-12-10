import {authorNotes,documentFor,mountReadme} from './readme-reader.js';

import {makeCatalog,opening,labels,file,projectEvidence,projectStage} from './recruiter-catalog.js';
import {createDeckUI,poster} from './recruiter-ui.js';
const content=await fetch(file('cockpit_content.json')).then(r=>r.json());
const list=makeCatalog(content,{apexDuel:false});
let work=list.find(x=>x.id===opening(list))??list[0];
const root=document.getElementById('quick');
document.body.classList.add('editorial-review');
const e=(name,cl,value)=>{const n=document.createElement(name);if(cl)n.className=cl;if(value!=null)n.textContent=value;return n;};
const btn=(value,fn,cl='mrd-button')=>{const n=e('button',cl,value);n.type='button';n.addEventListener('click',fn);return n;};
function choose(id){
 const next=list.find(x=>x.id===id);if(!next)return;
 work=next;
 const u=new URL(location.href);u.searchParams.set('project',next.id);history.replaceState(null,'',u);
 draw();deck.update();window.scrollTo({top:0,behavior:'instant'});
}
const cockpitURL=()=>{
 const u=new URL('../../../',location.href);u.searchParams.set('project',work.id);
 const role=new URL(location.href).searchParams.get('for');if(role)u.searchParams.set('for',role);return u.href;
};
const deck=createDeckUI(list,()=>work,choose,()=>location.assign(cockpitURL()));
function masthead(){
 const h=e('header','mrd-quick-nav');
 const who=e('div','mrt-owner');
 const face=e('img');face.src=file('portrait.webp');face.alt='';
 const text=e('div');text.append(e('strong',null,'Lê Quốc Khánh'),e('span',null,'Thiết kế trải nghiệm · Sản xuất sáng tạo'));
 who.append(face,text);
 const mark=e('p','mrt-brand','MENNIVERSE');mark.append(e('span',null,'HỒ SƠ TÁC PHẨM'));
 const nav=e('div','mrt-nav-controls');
 const picker=btn('Đổi dự án · '+list.length,()=>deck.open('archive'),'mrd-button mrd-quick-project');
 picker.setAttribute('aria-haspopup','dialog');picker.setAttribute('aria-controls','mrd-catalogue-dialog');
 const ship=e('a','mrt-flight-link','Vào cockpit 3D ↗');ship.href=cockpitURL();
 nav.append(picker,ship);h.append(who,mark,nav);return h;
}
function left(){
 const l=e('section','mrd-quick-left'), [role,decision,payoff]=authorNotes(work);
 l.append(e('p','mrt-chapter','01 / PHẦN VIỆC'));
 const name=e('h1','mrt-project-title',work.name);name.dataset.wideWord=String(Math.max(...work.name.split(/\s+/).map(s=>s.length))>8);l.append(name);
 l.append(e('p','mrt-role',role),e('p','mrt-brief',decision));if(payoff)l.append(e('p','mrt-role',payoff));
 return l;
}
function stage(){
 const m=e('section','mrd-quick-center'),s=projectStage(work);
 const top=e('div','mrt-channel');
 top.append(e('span','mrt-chapter','02 / '+s.tag),e('span','mrt-channel-id','MÀN TRÌNH CHIẾU'));
 m.append(top);
 if(s.action)m.append(poster(work,{eager:true}));else m.classList.add('mrt-no-play');
 const foot=e('div','mrt-watch'),caption=e('div');
 caption.append(e('h2',null,s.heading));foot.append(caption);
 if(s.action)foot.append(btn(s.action,()=>deck.open('show'),'mrd-button mrd-quick-primary'));
 m.append(foot);
 return m;
}
function dossier(){
 const r=e('section','mrd-quick-right'),panel=e('div','mrt-doc-inline mrd-document');
 r.append(e('p','mrt-chapter',work.readme?'03 / README':'03 / TƯ LIỆU'),panel,btn(work.readme?'Mở lớn ↗':'Mở hồ sơ ↗',()=>deck.open('read'),'mrd-button mrt-read'));
 if(work.readme){const selected=work.id;documentFor(work.readme).then(d=>{if(d&&work.id===selected)mountReadme(panel,d);});}
 else panel.append(e('p',null,'Dự án chưa có README công khai'));
 return r;
}
function draw(){
 root.replaceChildren();root.classList.add('mrt-spread');root.style.setProperty('--tone',work.color);
 const panels=e('div','mrt-work');panels.dataset.type=work.type;panels.dataset.project=work.id;
 panels.append(left(),stage(),dossier());
 const f=e('footer','mrt-footer');
 const mobileFlight=e('a','mrt-flight-link mrt-flight-footer','Vào cockpit 3D ↗');mobileFlight.href=cockpitURL();
 f.append(e('span',null,'BẢN ĐỒ TÁC PHẨM / '+list.length),btn('Xem tất cả dự án ↗',()=>deck.open('archive'),'mrd-button mrt-read'),mobileFlight);
 root.append(masthead(),panels,f);
}
draw();deck.update();
