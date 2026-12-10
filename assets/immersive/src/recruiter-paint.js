import {labels,file,projectEvidence,projectStage} from './recruiter-catalog.js';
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
 function contain(c,img,x,y,w,h){
  const k=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*k,ih=img.naturalHeight*k;
  c.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
 }
 const paper='#f5f1e6', washed='#bfd0cf', milk='#dbeee6', midnight='#111e26';
 const serif='Georgia,serif';
 const kit=(c,text,x,y,color=washed,size=31,max=950)=>fill(c,text,x,y,size,color,mono,650,max);
 function backing(c,w,h){
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#152931');g.addColorStop(.53,midnight);g.addColorStop(1,'#09171e');
  rect(c,0,0,w,h,g);
 }
 function bottomScrim(c,x,y,w,h,start=.30,end='#0b161df5'){
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#08131b44');g.addColorStop(start,'#08131b00');g.addColorStop(.59,'#08131b16');g.addColorStop(1,end);
  rect(c,x,y,w,h,g);
 }
 function action(p,id,text,x,y,w,h,primary=false){
  const c=p.c,hot=p.hot(id),surface=hot?'#f1ffef':primary?milk:'#213841';
  rect(c,x,y,w,h,surface); rect(c,x,y,w,2,hot?'#ffffff':primary?'#f5fff2':'#668e96');
  fill(c,text,x+24,y+h*.68,h*.57,hot||primary?'#15292e':paper,display,740,w-48);
  p.regions.push({id,kind:'deck',data:id,x,y,w,h,cursor:'pointer'});
 }
 function jacket(p,work,i,total){
  const {c,w,h}=p;backing(c,w,h);
  // Keep owner/title in the safe middle of the original angled glass.
  const artY=186,captionY=h-43,m=78,x=m,wArt=w-2*m;
  const mine=current('portrait.webp');
  if(mine){rect(c,80,45,108,108,'#aac4bc');crop(c,mine,83,48,102,102,.5,.32);}
  fill(c,'Lê Quốc Khánh',216,99,63,paper,display,760,w-320);
  fill(c,'Thiết kế trải nghiệm · Sản xuất sáng tạo',216,144,37,washed,display,630,w-310);
  rect(c,m,178,w-2*m,2,'#a3c0bd59');
  const original=current(work.cover),visual=current(work.jacket??work.image);
  const full=work.cover?original:['apex-chaos','ragnarok-the-last-island'].includes(work.id)?visual:null;
  if(full){
   // Entire official artwork, including the original type, visible. No crop or extra title.
   const size={w:w-2*m,h:416};
   const grad=c.createLinearGradient(0,artY,0,625);
   grad.addColorStop(0,'#142b34');grad.addColorStop(1,'#102127');rect(c,x,artY,wArt,441,grad);
   contain(c,full,x,artY+20,size.w,size.h);rect(c,x,642,wArt,2,'#95bac042');
  }else if(visual){
   crop(c,visual,0,artY,w,h-artY-69,.50,.47);
   bottomScrim(c,0,artY,w,h-artY-69,.15,'#08171eef');
   let size=work.name.length>26?76:work.name.length>18?92:110,lines;
   const words=work.name.split(/\s+/);
   for(;;){
    c.font='700 '+size+'px '+serif; lines=[];
    for(const word of words){const last=lines.at(-1);if(last&&c.measureText(last+' '+word).width<=wArt)lines[lines.length-1]=last+' '+word;else lines.push(word);}
    if((lines.length<=2&&lines.every(t=>c.measureText(t).width<=wArt))||size<=40)break;
    size-=4;
   }
   const baseline=h-121,leading=size*1.04;
   lines.slice(0,2).forEach((line,row)=>fill(c,line,x,baseline-(Math.min(2,lines.length)-1-row)*leading,size,paper,serif,700,wArt));
  }else{
   kit(c,'DANH MỤC TRƯNG BÀY',x,artY+95,washed,29,wArt);
   fill(c,work.name,x,artY+254,106,paper,display,740,wArt);
   rect(c,x,artY+301,94,5,work.color);
  }
  const item=String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
  rect(c,0,h-71,w,71,'#0a161b');kit(c,item,x,captionY+14,work.color,32,196);
  fill(c,work.tagline||labels[work.type]||'',x+205,captionY+14,36,washed,display,650,wArt-205);
 }
 function screening(p,work){
  const {c,w,h}=p,stage=projectStage(work),film=active===work.id&&vid?.readyState>=2?vid:null,img=current(work.image);
  rect(c,0,0,w,h,'#060b0e');
  if(film){
   const screenH=h-82,k=Math.min(w/film.videoWidth,screenH/film.videoHeight),fw=film.videoWidth*k,fh=film.videoHeight*k;
   c.drawImage(film,(w-fw)/2,(screenH-fh)/2,fw,fh);
   rect(c,0,screenH,w,82,'#101c22');rect(c,0,screenH,w,2,'#a4bcb962');
   if(vid.duration>0&&Number.isFinite(vid.duration))rect(c,0,screenH,w*Math.min(1,vid.currentTime/vid.duration),3,work.color);
   action(p,'show',playing?'Tạm dừng Ⅱ':'Phát tiếp ▶',45,h-65,214,54,true);
   if(!work.silent)action(p,'sound',film.muted?'Bật âm':'Tắt âm',276,h-65,184,54);
   action(p,'expand','Xem lớn ↗',w-268,h-65,215,54);
   return;
  }
  if(img){crop(c,img,0,0,w,h,.5,work.id==='ripple'?.53:.47);bottomScrim(c,0,0,w,h,.25,'#071218f6');}
  else backing(c,w,h);
  rect(c,50,48,8,8,work.color);kit(c,stage.tag,80,61,paper,30,w-120);
  if(!img){fill(c,work.name,55,h*.53,117,paper,display,740,w-108);rect(c,56,h*.62,104,4,work.color);}
  const heading=work.id==='ripple'&&work.kind==='play'?'Thả vật, thử gợn sóng':stage.heading;
  fill(c,heading,53,h-(stage.action?127:79),60,paper,display,740,w-105);
  if(stage.action)action(p,'show',stage.action,53,h-98,work.matchReady?617:416,67,true);
 }
 function ledger(p,work){
  const {c,w,h}=p,m=71,ww=w-2*m,e=projectEvidence(work);
  backing(c,w,h);
  rect(c,0,0,12,h,'#6b9faa');kit(c,'03 / HỒ SƠ TÁC PHẨM',m,71,washed,30,ww);
  fill(c,'Phần việc',m,180,99,paper,display,770,ww);
  wrap(c,work.role||work.tagline||'',m,246,ww,46,56,2,washed,display,640);
  rect(c,m,340,ww,2,'#94b8bb6c');
  kit(c,'MỘT QUYẾT ĐỊNH THIẾT KẾ',m,400,work.color,31,ww);
  if(e)wrap(c,e,m,475,ww,51,57,3,paper,display,590);
  rect(c,m,h-144,ww,2,'#91bbbe46');
  action(p,'read',work.readme?'Đọc README ↗':'Mở hồ sơ ↗',m,h-112,431,74);
 }
 const paint=(p,w,i,total)=>{if(p.index===2)jacket(p,w,i,total);else if(p.index===0)screening(p,w);else ledger(p,w);};
 return Object.assign(paint,{toggle,stop,pause,toggleSound});
}
