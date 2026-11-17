import * as THREE from 'three';
import {portfolio} from 'ship/portfolioData';
import {createExhibition} from 'ship/exhibition';

// Startup information is painted onto the existing physical GLB display
// surfaces. Geometry, materials, camera, lighting and flight remain untouched.
export function createDisplays(renderer){
 const exhibition=createExhibition(),displays=new Map(),retired=new Set();
 const journey={progress:0,ready:false,stage:'Đang mở không gian'};
 let disposed=false,lastUpdate=0,shown=-1,shownStage='',shownComplete=false;
 const byId=new Map(portfolio.works.map(w=>[w.id,w]));
 const sectionById=new Map(portfolio.sections.map(s=>[s.id,s]));
 const accents=['#f1a96c','#9ad5e7','#b9a4f3','#a4d5bd','#e7c27f','#e7a2b5'];

 const receive=e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;
  const p=Number(e.data.progress);if(!Number.isFinite(p))return;
  journey.ready=e.data.ready===true;
  journey.progress=journey.ready?100:Math.min(99,Math.max(journey.progress,Math.max(0,p)));
  journey.stage=typeof e.data.stage==='string'?e.data.stage:journey.stage;
 };
 window.addEventListener('message',receive);

 function text(c,value,x,y,size,color='#edf3f6',weight=500,align='left'){
  c.fillStyle=color;c.font=`${weight} ${size}px Manrope,"Segoe UI",sans-serif`;
  c.textAlign=align;c.textBaseline='alphabetic';c.fillText(String(value??''),x,y);
 }
 function fit(c,value,x,y,maxWidth,size,color='#edf3f6',weight=500,align='left'){
  let px=size;c.font=`${weight} ${px}px Manrope,"Segoe UI",sans-serif`;
  while(px>8&&c.measureText(String(value??'')).width>maxWidth){px-=1;c.font=`${weight} ${px}px Manrope,"Segoe UI",sans-serif`;}
  text(c,value,x,y,px,color,weight,align);
 }
 function wrap(c,value,x,y,maxWidth,size,lineHeight,color='#bdcbd4',weight=500,maxLines=2){
  c.font=`${weight} ${size}px Manrope,"Segoe UI",sans-serif`;
  const words=String(value??'').split(/\s+/);let line='',row=0;
  for(const word of words){
   const next=line?line+' '+word:word;
   if(line&&c.measureText(next).width>maxWidth){
    text(c,line,x,y+row*lineHeight,size,color,weight);row++;line=word;
    if(row>=maxLines)return;
   }else line=next;
  }
  if(line&&row<maxLines)text(c,line,x,y+row*lineHeight,size,color,weight);
 }
 function header(c,w,h,code,title,sub,titleSize=24){
  c.clearRect(0,0,w,h);
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#142533');g.addColorStop(.58,'#0b1722');g.addColorStop(1,'#080f18');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.strokeStyle='rgba(167,195,211,.22)';c.lineWidth=1;c.strokeRect(9,9,w-18,h-18);
  c.strokeStyle='rgba(159,187,204,.045)';
  for(let x=24;x<w;x+=32){c.beginPath();c.moveTo(x,12);c.lineTo(x,h-12);c.stroke();}
  for(let y=20;y<h;y+=32){c.beginPath();c.moveTo(12,y);c.lineTo(w-12,y);c.stroke();}
  c.fillStyle='#ffb477';c.fillRect(24,20,36,2);
  text(c,code,24,39,10,'#eab17f',800);
  fit(c,title,24,74,w-48,titleSize,'#f3f6f8',800);
  fit(c,sub,24,96,w-48,10,'#9db3c1',650);
  c.fillStyle='rgba(255,180,119,.72)';c.fillRect(24,108,w-48,1.5);
 }
 function card(c,x,y,w,h,accent){
  c.fillStyle='rgba(20,37,51,.92)';c.fillRect(x,y,w,h);
  c.strokeStyle='rgba(137,166,184,.34)';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w-1,h-1);
  c.fillStyle=accent;c.fillRect(x,y,3,h);
 }
 function identity(c,w,h){
  const p=portfolio.person;
  header(c,w,h,'HX—9 / DISPLAY 01','HỒ SƠ CÁ NHÂN','PILOT PROFILE · VERIFIED PORTFOLIO',23);
  fit(c,p.name,24,151,w-48,31,'#f6f4ed',850);
  fit(c,p.role.vi,24,178,w-48,14,'#efb37e',700);
  wrap(c,p.lead.vi,24,214,w-48,14,20,'#c9d6de',550,2);
  c.strokeStyle='rgba(155,181,197,.34)';c.beginPath();c.moveTo(24,246);c.lineTo(w-24,246);c.stroke();
  portfolio.sections.slice(0,6).forEach((s,i)=>{
   const x=24+(i%2)*232,y=259+Math.floor(i/2)*29;
   card(c,x,y,220,23,accents[i%accents.length]);
   fit(c,s.label.vi,x+10,y+16,174,11,'#dce7ed',700);
   text(c,String(s.work_ids.length).padStart(2,'0'),x+204,y+16,10,'#ffbd85',800,'right');
  });
  const edu=typeof p.education==='string'?p.education:(p.education?.vi??'');
  fit(c,edu,24,h-16,w-48,9,'#91a7b6',550);
 }
 function gallery(c,w,h){
  header(c,w,h,'HX—9 / DISPLAY 02','TÁC PHẨM TIÊU BIỂU','06 DỰ ÁN ĐƯỢC CHỌN · 19 HỒ SƠ',25);
  const featured=portfolio.home_order.map(id=>byId.get(id)).filter(Boolean);
  const gap=10,left=24,top=124,cardW=(w-left*2-gap*2)/3,cardH=103;
  featured.forEach((work,i)=>{
   const x=left+(i%3)*(cardW+gap),y=top+Math.floor(i/3)*(cardH+10);
   const section=sectionById.get(work.section),accent=accents[portfolio.sections.findIndex(s=>s.id===work.section)%accents.length]??accents[i%accents.length];
   card(c,x,y,cardW,cardH,accent);
   fit(c,section?.label?.vi?.toUpperCase()??'SELECTED WORK',x+12,y+20,cardW-24,9,accent,800);
   fit(c,work.title.vi,x+12,y+49,cardW-24,15,'#f4f6f8',800);
   fit(c,work.role.vi,x+12,y+72,cardW-24,10,'#b8c8d2',600);
   text(c,String(i+1).padStart(2,'0'),x+cardW-12,y+92,9,'#78909f',700,'right');
  });
  text(c,'XEM · NGHE · CHƠI · SỬ DỤNG',24,h-15,9,'#ffbd85',800);
 }
 function proof(c,w,h){
  header(c,w,h,'HX—9 / DISPLAY 03','LĨNH VỰC & BẰNG CHỨNG','06 LĨNH VỰC · 19 HỒ SƠ',22);
  portfolio.sections.slice(0,6).forEach((s,i)=>{
   const x=24+(i%2)*232,y=128+Math.floor(i/2)*65;
   const accent=accents[i%accents.length];card(c,x,y,220,55,accent);
   text(c,String(i+1).padStart(2,'0'),x+12,y+20,10,accent,800);
   fit(c,s.label.vi,x+38,y+22,168,12,'#edf3f6',750);
   text(c,`${s.work_ids.length} HỒ SƠ`,x+38,y+41,9,'#9fb4c1',600);
  });
  fit(c,'VAI TRÒ · KẾT QUẢ · NGUỒN ĐỐI CHIẾU',24,h-15,w-48,9,'#ffbd85',800);
 }
 function navigation(c,w,h){
  const complete=window.__orbitaHx9?.complete===true;
  const ready=journey.ready&&complete;
  const progress=ready?100:Math.min(96,journey.progress);
  header(c,w,h,'HX—9 / NAVIGATION','ĐIỂM ĐẾN · ORBITA','FLIGHT CONTROL · CANOPY DISPLAY',28);
  text(c,ready?'SẴN SÀNG KHỞI HÀNH':complete?'ĐANG CHỜ ĐIỂM ĐẾN':'ĐANG HOÀN TẤT BUỒNG LÁI',34,184,30,ready?'#f7f5ed':'#d7e1e7',850);
  wrap(c,ready?'Chạm màn hình hoặc nhấn Enter để khởi hành.':complete?journey.stage:'Đang hoàn tất trình tự lắp ráp HX—9.',34,226,620,17,25,'#b9c9d3',600,2);
  text(c,ready?'CHẠM ĐỂ KHỞI HÀNH · ENTER':complete?'ĐANG ĐỒNG BỘ ĐIỂM ĐẾN':'ĐANG ĐỒNG BỘ HỆ THỐNG',34,318,19,'#ffb477',850);
  c.fillStyle='#263a49';c.fillRect(34,354,w-68,12);
  c.fillStyle='#ffad69';c.fillRect(34,354,(w-68)*progress/100,12);
  c.strokeStyle='rgba(255,188,132,.4)';c.strokeRect(34,354,w-68,12);
  c.beginPath();c.arc(w-128,224,76,-Math.PI/2,Math.PI*1.5);c.strokeStyle='#263b4a';c.lineWidth=10;c.stroke();
  c.beginPath();c.arc(w-128,224,76,-Math.PI/2,-Math.PI/2+Math.PI*2*progress/100);c.strokeStyle='#ffb477';c.lineWidth=10;c.stroke();
  text(c,ready?'READY':complete?'SYNC':'ASSEMBLY',w-128,230,ready?15:11,'#f3f6f8',850,'center');
  text(c,'HX—9',w-128,252,9,'#9db2bf',700,'center');
 }
 function paint(d){
  const {c,canvas,index}=d,w=canvas.width,h=canvas.height;
  if(index===0)gallery(c,w,h);
  else if(index===2)identity(c,w,h);
  else if(index===3)proof(c,w,h);
  else if(index===5)navigation(c,w,h);
  else{
   c.clearRect(0,0,w,h);c.fillStyle='#0b1722';c.fillRect(0,0,w,h);
   if(index===1)text(c,'K',62,182,174,'#e9e4d8',750);
   else if(index===6){text(c,'ORBITA',32,78,50,'#e9e4d8',650);for(const [i,s] of ['XEM.','NGHE.','CHƠI.'].entries())text(c,s,32,185+i*104,66,'#ff9f4a',600);}
  }
  d.texture.needsUpdate=true;
 }
 function attach(screen){
  if(screen.index===4||displays.has(screen.index))return false;
  const index=screen.index,canvas=document.createElement('canvas'),[w,h]=index===5?[1024,448]:index===1?[256,256]:index===0?[768,365]:[512,index===6?512:379];
  canvas.width=w;canvas.height=h;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=true;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  const old=screen.mesh.material.map;if(old)retired.add(old);
  const d={index,canvas,c:canvas.getContext('2d'),texture};displays.set(index,d);
  screen.mesh.material.map=texture;screen.mesh.material.toneMapped=false;screen.base.setRGB(1,1,1);
  if(index===5){screen.mesh.material.opacity=1;screen.mesh.material.depthWrite=false;}
  screen.mesh.material.needsUpdate=true;paint(d);exhibition.attach(screen);return true;
 }
 function update(now){
  if(disposed||now-lastUpdate<200)return;lastUpdate=now;
  const d=displays.get(5),complete=window.__orbitaHx9?.complete===true;
  if(d&&(shown!==Math.floor(journey.progress)||shownStage!==journey.stage||shownComplete!==complete)){
   paint(d);shown=Math.floor(journey.progress);shownStage=journey.stage;shownComplete=complete;
  }
 }
 function dispose(){disposed=true;window.removeEventListener('message',receive);exhibition.dispose();for(const t of retired)t.dispose();retired.clear();}
 return {prepare:exhibition.prepare,attach,update,project:exhibition.project,park:exhibition.park,dispose};
}
