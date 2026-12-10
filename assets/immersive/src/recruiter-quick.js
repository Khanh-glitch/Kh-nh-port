import {makeCatalog,opening,labels,file,projectEvidence,projectStage} from './recruiter-catalog.js';
import {createDeckUI,poster} from './recruiter-ui.js';
const content=await fetch(file('cockpit_content.json')).then(r=>r.json());
const list=makeCatalog(content,{apexDuel:false});let work=list.find(x=>x.id===opening(list))??list[0];
const root=document.getElementById('quick');
const e=(name,cl,v)=>{const r=document.createElement(name);if(cl)r.className=cl;if(v!=null)r.textContent=v;return r;};
const btn=(v,cb,cl='mrd-button')=>{const r=e('button',cl,v);r.type='button';r.addEventListener('click',cb);return r;};
const switchProject=()=>{const b=btn('Đổi dự án · '+list.length,()=>deck.open('archive'),'mrd-button mrd-quick-project');b.setAttribute('aria-haspopup','dialog');return b;};
function choose(id){
 const x=list.find(x=>x.id===id);if(!x)return;
 work=x;const url=new URL(location.href);url.searchParams.set('project',x.id);history.replaceState(null,'',url);draw();deck.update();window.scrollTo({top:0,behavior:'instant'});
}
const cockpitURL=()=>{const u=new URL('../../../',location.href);u.searchParams.set('project',work.id);const role=new URL(location.href).searchParams.get('for');if(role)u.searchParams.set('for',role);return u.href;};
const deck=createDeckUI(list,()=>work,choose,()=>location.assign(cockpitURL()));
function draw(){
 root.replaceChildren();root.style.setProperty('--tone',work.color);
 const top=e('header','mrd-quick-nav');top.append(e('span','mrd-kicker','MENNIVERSE — TÁC PHẨM'));const nav=e('div');
 nav.append(switchProject(),btn('Vào cockpit 3D →',()=>location.assign(cockpitURL())));top.append(nav);
 const grid=e('div','mrd-quick-grid');
 const l=e('section','mrd-quick-left');const id=e('div','mrd-q-id');const image=e('img');image.src=file('portrait.webp');image.alt='Lê Quốc Khánh';
 const label=e('div');label.append(e('strong',null,'Lê Quốc Khánh'),e('p','mrd-kicker','Thiết kế trải nghiệm · Sản xuất sáng tạo'));id.append(image,label);
 l.append(id,e('p','mrd-kicker',String(list.indexOf(work)+1).padStart(2,'0')+' / '+labels[work.type]));
 l.append(e('h1',work.cover?'mrd-quick-sr':null,work.name));
 if(work.cover){const art=e('img','mrd-q-cover');art.src=file(work.cover);art.alt='Bìa '+work.name+' từ README chính thức';l.append(art);}
 l.append(e('p','mrd-q-tag',work.tagline));
 const mid=e('section','mrd-quick-center');const stage=projectStage(work);
 if(stage.action)mid.append(poster(work,{eager:true}));else mid.classList.add('mrd-quick-text-only');
 const caption=e('div','mrd-q-caption');caption.append(e('p','mrd-kicker','02 / '+stage.tag),e('h2',null,stage.heading));
 if(stage.action)caption.append(btn(stage.action,()=>deck.open('show'),'mrd-button mrd-quick-primary'));
 mid.append(caption);
 const right=e('section','mrd-quick-right');right.append(e('p','mrd-kicker','03 / Phần việc của Khánh'),e('h2',null,work.role||work.name),e('p',null,projectEvidence(work)),btn(work.readme?'Đọc README →':'Đọc hồ sơ →',()=>deck.open('read')));
 grid.append(l,mid,right);root.append(top,grid);
 const row=e('footer','mrd-quick-foot');for(const cat of list.slice(0,4)){const b=btn(cat.name,()=>choose(cat.id));if(cat.id===work.id)b.setAttribute('aria-current','true');row.append(b);}row.append(btn('Duyệt tất cả',()=>deck.open('archive')));root.append(row);
}
draw();deck.update();
