import {language,say} from './deck-locale.js';
import {canvasReadme,authorRoles} from './readme-reader.js';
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
 function jacket(p,work){
  const {c,w,h}=p, tone=work.color;
  backing(c,w,h);
  const ox=76,oy=63,r=596,faceX=254,faceY=269,faceR=174;
  const q=c.createLinearGradient(ox,oy,ox+r*.83,oy+r);q.addColorStop(0,'#243f46');q.addColorStop(.7,'#1b333c');q.addColorStop(1,'#152830');
  c.beginPath();c.moveTo(ox,oy);c.lineTo(ox+r,oy);c.arc(ox,oy,r,0,Math.PI*.5);c.closePath();c.fillStyle=q;c.fill();
  c.strokeStyle='#85a4a4';c.lineWidth=3;c.beginPath();c.arc(ox,oy,r,0,Math.PI*.5);c.stroke();
  const person=current('portrait.webp');
  c.save();c.beginPath();c.arc(faceX,faceY,faceR,0,2*Math.PI);c.clip();
  if(person)crop(c,person,faceX-faceR,faceY-faceR,faceR*2,faceR*2,.5,.32);
  else rect(c,faceX-faceR,faceY-faceR,faceR*2,faceR*2,'#365059');
  c.restore();c.strokeStyle='#b8d3ca';c.lineWidth=4;c.beginPath();c.arc(faceX,faceY,faceR+1,0,2*Math.PI);c.stroke();
  kit(c,say('CÁ NHÂN','CREATOR'),448,113,'#a9c9c4',37,205);
  fill(c,'Lê Quốc',445,185,77,paper,display,760,204);
  fill(c,'Khánh',445,252,83,paper,display,780,194);
  fill(c,say('Thiết kế trải nghiệm','Experience design'),114,504,54,paper,display,690,372);
  fill(c,say('Sản xuất sáng tạo','Creative production'),114,571,49,washed,display,620,285);
  // Only the project-role band travels on the outer arc; the profile is pixel-identical between selections.
  const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,p.appear??1);
  const shift=(1-t)*(.20);
  c.save();c.strokeStyle=tone;c.lineWidth=9;c.lineCap='round';c.beginPath();c.arc(ox,oy,r+16,.238+shift,.64+shift);c.stroke();
  const theta=.64+shift,px=ox+(r+16)*Math.cos(theta),py=oy+(r+16)*Math.sin(theta);
  c.fillStyle=tone;c.beginPath();c.arc(px,py,9,0,Math.PI*2);c.fill();c.restore();
  const x=594, span=w-x-60, region=authorRoles(work);
  kit(c,say('VAI TRÒ DỰ ÁN','PROJECT ROLE'),x,485,tone,37,span);
  for(const [n,info] of region.slice(0,3).entries()){
   const y=553+n*57;fill(c,info,x,y,55,paper,display,760,span);
  }
 }
 function screening(p,work){
  const {c,w,h}=p,stage=projectStage(work),film=active===work.id&&vid?.readyState>=2?vid:null,img=current(work.image);
  rect(c,0,0,w,h,'#060b0e');
  if(film){
   const screenH=h-82,k=Math.min(w/film.videoWidth,screenH/film.videoHeight),fw=film.videoWidth*k,fh=film.videoHeight*k;
   c.drawImage(film,(w-fw)/2,(screenH-fh)/2,fw,fh);
   rect(c,0,screenH,w,82,'#101c22');rect(c,0,screenH,w,2,'#a4bcb962');
   if(vid.duration>0&&Number.isFinite(vid.duration))rect(c,0,screenH,w*Math.min(1,vid.currentTime/vid.duration),3,work.color);
   action(p,'show',playing?say('Tạm dừng Ⅱ','Pause Ⅱ'):say('Phát tiếp ▶','Resume ▶'),45,h-65,214,54,true);
   if(!work.silent)action(p,'sound',film.muted?say('Bật âm','Unmute'):say('Tắt âm','Mute'),276,h-65,184,54);
   action(p,'expand',say('Xem lớn ↗','Expand ↗'),w-268,h-65,215,54);
   return;
  }
  if(img){crop(c,img,0,0,w,h,.5,work.id==='ripple'?.53:.47);bottomScrim(c,0,0,w,h,.25,'#071218f6');}
  else backing(c,w,h);
  rect(c,50,48,8,8,work.color);kit(c,stage.tag,80,61,paper,30,w-120);
  if(!img){fill(c,work.name,55,h*.53,117,paper,display,740,w-108);rect(c,56,h*.62,104,4,work.color);}
  const heading=work.id==='ripple'&&work.kind==='play'?say('Thả vật, thử gợn sóng','Drop a toy. Make a wave.'):stage.heading;
  fill(c,heading,53,h-(stage.action?127:79),60,paper,display,740,w-105);
  if(stage.action)action(p,'show',stage.action,53,h-98,work.matchReady?617:416,67,true);
  if(work.editing)action(p,'editing-alt',(work.editing.slot==='01'?'02':'01')+' / '+work.editing.otherName,492,h-98,w-545,67);
 }
 const paint=(p,w,i,total)=>{if(p.index===2)jacket(p,w,i,total);else if(p.index===0)screening(p,w);else reader.paint(p,w);};
 return Object.assign(paint,{toggle,stop,pause,toggleSound,scrollRead:reader.scroll});
}
