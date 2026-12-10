import {labels,file} from './recruiter-catalog.js';
const ink='#f4f7f4', muted='#c0d5df', metal='#9cbdcc';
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
  const c=p.c,hot=p.hot(id);
  const bevel=c.createLinearGradient(0,y,0,y+h);bevel.addColorStop(0,hot?color:'#345066');bevel.addColorStop(.14,hot?'#b1d9e7':'#273e4f');bevel.addColorStop(1,hot?'#528499':'#0a1621');
  rect(c,x,y,w,h,bevel);rect(c,x+2,y+2,w-4,2,'#c6eaff65');rect(c,x+2,y+h-3,w-4,2,'#040911c9');
  rect(c,x+10,y+12,3,h-24,hot?'#0e2735':color);
  fill(c,label,x+28,y+h*.66,29,hot?'#07111a':ink,display,720,w-46);
  p.regions.push({id,kind:'deck',data:id,x,y,w,h,cursor:'pointer'});
 }
 function base(c,w,h,tone){
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#132734');g.addColorStop(.46,'#0b1822');g.addColorStop(1,'#050d15');rect(c,0,0,w,h,g);
  const a=c.createRadialGradient(w*.78,h*.04,0,w*.78,h*.04,w*.72);a.addColorStop(0,tone+'35');a.addColorStop(1,tone+'00');rect(c,0,0,w,h,a);
  for(let y=64;y<h;y+=44)rect(c,0,y,w,1,'#a5dafa13');
 }
 function frame(c,w,h,tone){
  const n=18,l=38,t=3;rect(c,n,n,l,t,tone+'b4');rect(c,n,n,t,l,tone+'b4');
  rect(c,w-n-l,n,l,t,tone+'b4');rect(c,w-n-t,n,t,l,tone+'b4');
  rect(c,n,h-n-t,l,t,tone+'7e');rect(c,n,h-n-l,t,l,tone+'7e');
  rect(c,w-n-l,h-n-t,l,t,tone+'7e');rect(c,w-n-t,h-n-l,t,l,tone+'7e');
 }
 function contain(c,img,x,y,w,h){
  const k=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*k,ih=img.naturalHeight*k;
  rect(c,x,y,w,h,'#050c13');c.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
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
  const {c,w,h}=p,A=work.color; base(c,w,h,A);frame(c,w,h,A);
  const face=current('portrait.webp');
  rect(c,44,42,111,111,'#8ec6df4a');if(face)crop(c,face,47,45,105,105,.5,.35);
  kicker(c,'MENNIVERSE / HX‑9',172,72,A);fill(c,'Lê Quốc Khánh',172,114,48,ink,display,750,w-213);
  fill(c,'THIẾT KẾ TRẢI NGHIỆM · SẢN XUẤT SÁNG TẠO',172,148,24,muted,mono,650,w-215);
  rect(c,45,180,w-90,2,A+'53');
  kicker(c,String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'   '+(labels[work.type]??'Tác phẩm').toUpperCase(),48,215,A);
  const cover=current(work.cover);
  if(work.cover){
   if(cover)contain(c,cover,45,239,w-90,429);
   else fill(c,work.name,63,454,138,ink,editorial,740,w-126);
   rect(c,45,667,w-90,2,A+'54');
   fill(c,work.tagline||'',47,h-32,30,muted,display,600,w-94);
   return;
  }
  const image=current(work.image);
  if(image)crop(c,image,45,239,w-90,430,.5,.42);
  else motif(c,work,45,239,w-90,430);
  const veil=c.createLinearGradient(0,239,0,669);veil.addColorStop(0,'#07141f05');veil.addColorStop(.33,'#07141f38');veil.addColorStop(.72,'#07131de8');veil.addColorStop(1,'#07131d');rect(c,45,239,w-90,430,veil);
  const fs=work.name.length>24?77:work.name.length>12?100:138;
  const line=wrap(c,work.name,66,433,w-139,fs,fs*.96,2,ink,editorial,740);
  wrap(c,work.tagline||work.hook||'',69,Math.min(621,435+line),w-150,30,38,2,muted,display,600);
  rect(c,45,669,w-90,2,A+'54');
  kicker(c,'01 / BÌA TÁC PHẨM',45,h-31,metal);
 }
 function paintMiddle(p,work) {
  const {c,w,h}=p,A=work.color;base(c,w,h,A);
  const film=active===work.id&&vid?.readyState>=2?vid:null;
  const img=current(work.image);
  if(film){const frameH=h-88,k=Math.min(w/film.videoWidth,frameH/film.videoHeight);const vw=film.videoWidth*k,vh=film.videoHeight*k;rect(c,0,0,w,h,"#06090d");c.drawImage(film,(w-vw)/2,(frameH-vh)/2,vw,vh);}
  else if(img)crop(c,img,0,0,w,h,.5,work.id==="ripple"?.53:.47);else motif(c,work,0,0,w,h);
  if(film){cta(p,"show",playing?"Tạm dừng II":"Phát tiếp ▶",42,h-67,200,52,A);if(!work.silent)cta(p,"sound",film.muted?"Bật âm":"Tắt âm",254,h-67,158,52,A);cta(p,"expand","Phóng to ↗",w-248,h-67,208,52,A);frame(c,w,h,A);return;}
  const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#040a139c');g.addColorStop(.33,'#040a1300');g.addColorStop(.62,'#040a1328');g.addColorStop(1,'#040a13fa');rect(c,0,0,w,h,g);
  frame(c,w,h,A);
  rect(c,44,45,10,10,A);
  kicker(c,work.kind==='play'?'02 / CHƠI THỬ':work.clip?'02 / VIDEO GAMEPLAY':'02 / TRÌNH CHIẾU',68,57,ink);
  if(!img)fill(c,work.name,47,331,114,ink,editorial,650,w-90);
  const label=work.id==='apex-chaos'&&work.matchReady?'START · NEWBOT VS HUNTER':work.kind==='play'?'Chơi thử ngay  →':work.clip?'Xem video gameplay  ▶':'Xem tác phẩm  →';
  wrap(c,work.id==='apex-chaos'&&work.matchReady?'Newbot đối đầu Hunter':work.hook||work.tagline||work.name,46,h-134,w-96,45,55,1,ink,display,680);
  cta(p,'show',label,46,h-97,400,61,A);
 }
 function paintRight(p,work) {
  const {c,w,h}=p,A=work.color;base(c,w,h,A);frame(c,w,h,A);
  kicker(c,'03 / HỒ SƠ TÁC PHẨM',47,81,A);rect(c,47,112,w-94,2,A+'50');
  fill(c,'Phần việc của Khánh',47,198,65,ink,display,750,w-94);
  const used=wrap(c,work.role||work.tagline||'',48,253,w-94,39,48,3,muted,display,630);
  const b=253+used+38;const evidence=work.points?.[0]||work.outcome||work.summary||work.hook||'';
  rect(c,47,b-24,3,108,A+'ba');
  if(evidence)wrap(c,evidence,67,b,w-111,36,46,4,ink,display,570);
  cta(p,'read',work.readme?'Đọc README ↗':'Mở hồ sơ ↗',47,h-107,370,66,A);
 }
 const paint=(p,w,i,total)=>{if(p.index===2)paintLeft(p,w,i,total);else if(p.index===0)paintMiddle(p,w);else paintRight(p,w);};
 return Object.assign(paint,{toggle,stop,pause,toggleSound});
}
