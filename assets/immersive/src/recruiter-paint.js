import {labels,file} from './recruiter-catalog.js';
const ink='#f3f0e9', muted='#bfd0d4';
const mono='"JetBrains Mono Variable",monospace';
const display='"Bricolage Grotesque Variable","Segoe UI",sans-serif';
const editorial='"Fraunces Variable",Georgia,serif';
export function createDeckPainter(invalidate) {
 const imgs = new Map();
 let vid=null,active=null,frameTicket=null,frameType=null,playing=false;
 function cancel(){if(!vid||frameTicket==null)return;if(frameType==="video")vid.cancelVideoFrameCallback?.(frameTicket);else cancelAnimationFrame(frameTicket);frameTicket=null;}
 function stop(){if(vid){cancel();vid.pause();vid.removeAttribute("src");vid.load();}vid=null;active=null;playing=false;invalidate();}
 function drawFrames(){if(!vid||!playing||frameTicket!==null)return;
  const video=vid;
  const painted=()=>{if(vid!==video)return;frameTicket=null;if(!playing)return;invalidate();drawFrames();};
  frameType=typeof vid.requestVideoFrameCallback==="function"?"video":"raf";
  frameTicket=frameType==="video"?vid.requestVideoFrameCallback(painted):requestAnimationFrame(painted);
 }
 async function toggle(w,fail){
  if(!w.clip)return fail?.();
  if(active!==w.id){stop();active=w.id;vid=document.createElement("video");vid.src=file(w.clip);vid.preload="metadata";vid.muted=true;vid.playsInline=true;vid.addEventListener("ended",()=>{playing=false;cancel();invalidate();});}
  if(playing){vid.pause();playing=false;cancel();invalidate();return;}
  const v=vid;
  try {await v.play();if(vid!==v)return;playing=true;invalidate();drawFrames();}
  catch{if(vid===v){stop();fail?.();}}
 }
 function pause(){if(vid&&playing){vid.pause();playing=false;cancel();invalidate();}}
 function toggleSound(){if(vid){vid.muted=!vid.muted;invalidate();}}
 function current(n) {
  if(!n)return null;
  if(!imgs.has(n)){const img=new Image();img.decoding='async';img.onload=invalidate;img.src=file(n);imgs.set(n,img);}
  const im=imgs.get(n);return im.naturalWidth?im:null;
 }
 function fill(c,s,x,y,maxPx,color=ink,face=display,weight=720,maxWidth=Infinity) {
  let px=maxPx;c.fillStyle=color;c.textBaseline='alphabetic';c.textAlign='left';
  for(;px>10;px--){c.font=weight+' '+px+'px '+face;if(c.measureText(s).width<=maxWidth)break;}
  c.fillText(s,x,y);return px;
 }
 function wrap(c,s,x,y,maxWidth,px,lh,max=3,color=muted,face=display,weight=520) {
  c.font=weight+' '+px+'px '+face;c.fillStyle=color;c.textAlign='left';
  const words=s.split(/\s+/).filter(Boolean),lines=[];let line='';
  while(words.length){const v=words.shift();if(line&&c.measureText(line+' '+v).width>maxWidth){lines.push(line);line=v;}else line+=(line?' ':'')+v;}if(line)lines.push(line);
  for(let i=0;i<Math.min(max,lines.length);i++){let v=lines[i];if(i===max-1&&lines.length>max){while(c.measureText(v+'…').width>maxWidth&&v.length)v=v.slice(0,-1);v=v.trimEnd()+'…';}c.fillText(v,x,y+i*lh,maxWidth);}
  return Math.min(max,lines.length)*lh;
 }
 function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
 function crop(c,img,x,y,w,h,ax=.5,ay=.5) {
  const k=Math.max(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*k,ih=img.naturalHeight*k;
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(img,x-(iw-w)*ax,y-(ih-h)*ay,iw,ih);c.restore();
 }
 function cta(p,id,label,x,y,w,h,color){
  const c=p.c,hot=p.hot(id);rect(c,x,y,w,h,hot?color:'#101e26');c.strokeStyle=color;c.lineWidth=2;c.strokeRect(x,y,w,h);
  fill(c,label,x+17,y+h*.65,25,hot?'#07111a':ink,display,700,w-34);
  p.regions.push({id,kind:'deck',data:id,x,y,w,h,cursor:'pointer'});
 }
 function base(c,w,h,tone){
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#0e202a');g.addColorStop(1,'#071118');rect(c,0,0,w,h,g);
  const a=c.createRadialGradient(w*.75,h*.34,0,w*.75,h*.34,w*.43);a.addColorStop(0,tone+'38');a.addColorStop(1,tone+'00');rect(c,0,0,w,h,a);
 }
 function motif(c,work,x,y,w,h) {
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle=work.color+'71';c.lineWidth=2;
  if(work.id==='ripple'){
   c.translate(x+w*.44,y+h*.60);c.scale(1,.38);
   for(let i=1;i<=12;i++){c.beginPath();c.ellipse(0,0,22+i*29,13+i*25,0,0,Math.PI*2);c.stroke();}
  }else{
   for(let i=0;i<15;i++){c.beginPath();c.moveTo(x+w*.18+i*44,y+h);c.lineTo(x+w*.67+i*44,y);c.stroke();}
  }
  c.restore();
 }
 const kicker=(c,s,x,y,color)=>fill(c,s,x,y,23,color,mono,650,850);
 function paintLeft(p,work,i,total) {
  const {c,w,h}=p,A=work.color; base(c,w,h,A);
  const face=current('portrait.webp');
  if(face)crop(c,face,45,43,106,106,.5,.35);
  kicker(c,'MENNIVERSE / HX–9',169,72,A);fill(c,'Lê Quốc Khánh',169,111,48,ink,display,750,w-210);
  fill(c,'THIẾT KẾ TRẢI NGHIỆM · SẢN XUẤT SÁNG TẠO',169,145,22,muted,mono,650,w-217);
  rect(c,45,178,w-90,1,A+'52');
  const image=current(work.image),ay=work.id==='ripple'?.54:.42;
  if(image)crop(c,image,45,206,w-90,472,.5,ay);
  const s=c.createLinearGradient(0,206,0,676);s.addColorStop(0,'#0510181c');s.addColorStop(.37,'#06121976');s.addColorStop(.72,'#071119f0');s.addColorStop(1,'#071119');rect(c,45,206,w-90,472,s);
  motif(c,work,45,206,w-90,472);
  kicker(c,String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'    '+(labels[work.type]??'TÁC PHẨM').toUpperCase(),66,254,A);
  const fs=work.name.length>24?83:work.name.length>12?112:145;
  const rh=wrap(c,work.name,68,426,w-142,fs,fs*.94,2,ink,work.id==='ripple'?editorial:display,740);
  wrap(c,work.tagline||work.hook||'',72,Math.min(615,439+rh),w-150,30,38,2,ink,editorial,520);
  rect(c,45,h-51,w-90,1,A+'55');kicker(c,'BÌA TÁC PHẨM',45,h-21,A);
 }
 function paintMiddle(p,work) {
  const {c,w,h}=p,A=work.color;base(c,w,h,A);
  const film=active===work.id&&vid?.readyState>=2?vid:null;
  const img=current(work.image);
  if(film){const frameH=h-88,k=Math.min(w/film.videoWidth,frameH/film.videoHeight);const vw=film.videoWidth*k,vh=film.videoHeight*k;rect(c,0,0,w,h,"#06090d");c.drawImage(film,(w-vw)/2,(frameH-vh)/2,vw,vh);}
  else if(img)crop(c,img,0,0,w,h,.5,work.id==="ripple"?.53:.47);else motif(c,work,0,0,w,h);
  if(film){cta(p,"show",playing?"Tạm dừng II":"Phát tiếp ▶",42,h-67,200,52,A);if(!work.silent)cta(p,"sound",film.muted?"Bật âm":"Tắt âm",254,h-67,158,52,A);cta(p,"expand","Phóng to ↗",w-248,h-67,208,52,A);return;}
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#040a139c');g.addColorStop(.33,'#040a1300');g.addColorStop(.62,'#040a1328');g.addColorStop(1,'#040a13fa');rect(c,0,0,w,h,g);
  rect(c,44,46,11,11,A);
  kicker(c,work.kind==='play'?'CHƠI THỬ / GAMEPLAY TRỰC TIẾP':work.clip?'VIDEO GAMEPLAY':'TRÌNH CHIẾU TÁC PHẨM',69,58,ink);
  if(!img)fill(c,work.name,47,331,114,ink,editorial,650,w-90);
  const label=work.id==='apex-chaos'&&work.matchReady?'START · NEWBOT VS HUNTER':work.kind==='play'?'Chơi thử ngay  →':work.clip?'Xem video gameplay  ▶':'Xem tác phẩm  →';
  wrap(c,work.id==='apex-chaos'&&work.matchReady?'Newbot đối đầu Hunter':work.hook||work.tagline||work.name,46,h-134,w-96,45,55,1,ink,display,680);
  cta(p,'show',label,46,h-97,400,61,A);
 }
 function paintRight(p,work) {
  const {c,w,h}=p,A=work.color;base(c,w,h,A);
  kicker(c,'HỒ SƠ / PROJECT DOSSIER',47,77,A);rect(c,47,107,w-94,1,A+'50');
  wrap(c,work.name,47,179,w-94,66,72,2,ink,display,740);
  const headingY=work.name.length>27?328:264;kicker(c,'PHẦN VIỆC CỦA KHÁNH',47,headingY,A);
  const used=wrap(c,work.role||work.tagline||'',47,headingY+52,w-94,38,46,2,ink,display,650);
  const b=headingY+used+71;
  rect(c,47,b-12,3,Math.max(0,Math.min(157,h-156-b)),A);
  wrap(c,work.points?.[0]||work.summary||work.hook||work.name,68,b,w-115,33,42,4,muted);
  cta(p,'read',work.readme?'Đọc README  →':'Mở hồ sơ  →',47,h-101,370,59,A);
 }
 const paint=(p,w,i,total)=>{if(p.index===2)paintLeft(p,w,i,total);else if(p.index===0)paintMiddle(p,w);else paintRight(p,w);};
 return Object.assign(paint,{toggle,stop,pause,toggleSound});
}
