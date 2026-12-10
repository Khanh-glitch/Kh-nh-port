import {canvasReadme,authorNotes} from './readme-reader.js';
import {labels,file,projectEvidence,projectStage} from './recruiter-catalog.js';
const ink='#f4f7f4', muted='#c0d5df', metal='#9cbdcc';
const mono='"JetBrains Mono Variable",monospace';
const display='"Bricolage Grotesque Variable","Segoe UI",sans-serif';
const editorial='"Fraunces Variable",Georgia,serif';
export function createDeckPainter(invalidate) {
 const imgs = new Map(), reader=canvasReadme(invalidate);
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
  const {c,w,h}=p,[role,decision,payoff]=authorNotes(work),tone=work.color;
  backing(c,w,h);
  const accent=c.createRadialGradient(119,140,12,126,146,425);
  accent.addColorStop(0,tone+'29');accent.addColorStop(1,tone+'00');
  rect(c,0,0,w,h,accent);
  const cx=96,cy=74,r=259,avatar=current('portrait.webp');
  // A true quarter-disc, not a framed card: one short compass arc leads into the signature line.
  c.save();c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+r,cy);c.arc(cx,cy,r,0,Math.PI/2);c.closePath();c.clip();
  if(avatar)crop(c,avatar,cx,cy,r,r,.44,.28);else rect(c,cx,cy,r,r,'#243f44');
  c.restore();
  c.save();c.lineWidth=9;c.lineCap='round';c.strokeStyle=tone+'b3';
  c.beginPath();c.arc(cx,cy,278,.075,1.18);c.stroke();
  const end=[cx+278*Math.cos(1.18),cy+278*Math.sin(1.18)];
  c.strokeStyle=tone+'66';c.lineWidth=4;c.beginPath();c.moveTo(...end);c.lineTo(end[0]+59,end[1]+46);c.lineTo(end[0]+153,end[1]+46);c.stroke();
  c.fillStyle=tone;c.beginPath();c.arc(end[0]+154,end[1]+46,8,0,Math.PI*2);c.fill();c.restore();
  kit(c,'01 / NHÀ SÁNG TẠO',403,103,tone,31,w-474);
  fill(c,'Lê Quốc Khánh',400,184,73,paper,display,800,w-480);
  const num=String(i+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
  kit(c,num,404,245,washed,34,w-480);
  const x=94,available=w-2*x;
  const roleLines=wrap(c,role.toUpperCase(),x,443,available,39,44,2,tone,display,755);
  if(decision){
   const y=449+roleLines;
   wrap(c,decision,x,y,available,70,75,2,paper,display,790);
  }
  if(payoff&&roleLines<70){wrap(c,payoff,x+10,688,available-10,39,42,2,washed,display,620);}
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
 const paint=(p,w,i,total)=>{if(p.index===2)jacket(p,w,i,total);else if(p.index===0)screening(p,w);else reader.paint(p,w);};
 return Object.assign(paint,{toggle,stop,pause,toggleSound,scrollRead:reader.scroll});
}
