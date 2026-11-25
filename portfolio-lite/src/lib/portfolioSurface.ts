/** HX-9 canvas port of the portfolio. This module owns no RAF or DOM overlay;
 * the cockpit supplies the real display canvas, input, visibility and timing. */
import {CH, TRACKS, CUES, EVENTS, SHOTS, VIDEOS, SELECTED_WORK, PROJECT_CHANNELS, PROJECT_ORDER, PROJECT_SOURCE_NOTES} from '../data';
import {engine, recordingPlayer} from './audio';
import {createHeroSurface} from './heroSurface';
import {createTextureViewport, type TextureSection} from './textureViewport';
import {createEventMapRenderer} from './eventMapRenderer';
import {createSpectrumRenderer} from './spectrumRenderer';

type Hit = {id:string; x:number; y:number; w:number; h:number; action?:()=>void; drag?:(x:number,y:number)=>void};
const ink='#0d0d0c', paper='#efe9dd', lime='#c8ff2e', orange='#ff5a1f', blue='#5b6bff', pink='#ff3d8b';
const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n));
const starts=[0, .36, .66];
const hrefs=['https://github.com/Khanh-glitch','https://apex-chaos.pages.dev/','https://www.tiktok.com/@quequaquao','https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12'];
const jacks=['Nếu Ngày Mai','Mùa Hạ Thứ 18','Biểu diễn','Một Chút Yêu Thương 3','GET DOWNTOWN','Bản Giao Hưởng Xanh','APEX CHAOS','Prompt To Play','Ragnarok','China Town','Que Quá Quao','Voice-over'];
const wires=[[0,9,lime,'Âm thanh và hình ảnh — hai cách kể chuyện.'],[2,6,blue,'Từ biểu diễn đến thiết kế trải nghiệm.'],[1,3,orange,'Nhịp điệu là một chất liệu chung.'],[4,10,pink,'Vận hành và truyền thông đều cần phối hợp.'],[7,5,paper,'Thiết kế và tổ chức cùng hướng đến trải nghiệm.'],[8,11,'#ffcf6b','Mỗi lĩnh vực là một cách thử nghiệm ý tưởng.']] as const;

export function createPortfolioSurface(canvas:HTMLCanvasElement, opts:{reduced:boolean; invalidate:()=>void}) {
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Portfolio canvas unavailable');
 const w=canvas.width,h=canvas.height;let projectId:string='apex', projectDetails=false;let projectGesture:{x:number;y:number;lastY:number}|null=null;let disposed=false, active=false, hasFocus=false, frameTime=0, last=0, selected=0, step=-1, cue=0, videoManual:number|null=null, videoSplit=.5, cable=0, copied=false, drag:Hit|null=null, pressed:Hit|null=null;
 const hits:Record<string,number>={kick:0,snare:0,hat:0,bass:0};const bins=new Uint8Array(256);
 // Load project media only as its canvas section is painted. Avoid competing
 // with the cockpit's model requests during the first visit.
 const images=new Map<string,HTMLImageElement>();
 function getImage(n:string){let im=images.get(n);if(!im){im=new Image();im.decoding='async';im.onload=()=>{if(!disposed)opts.invalidate()};images.set(n,im);im.src=new URL((n.endsWith('.webp')?'../portfolio/':'../lite/img/')+n,import.meta.url).href}return im}

 const grain=new Image();grain.onload=()=>{if(!disposed)opts.invalidate()};
 grain.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`);
 const layer=document.createElement('canvas');layer.width=w;layer.height=h;
 const mapCanvas=document.createElement('canvas'), spectrumCanvas=document.createElement('canvas'), clipCanvas=document.createElement('canvas');clipCanvas.width=w-80;clipCanvas.height=480;
 const hero=createHeroSurface(layer,id=>id==='game-preview'?view.go('games',500):view.go(id),false);hero.resize(w,h);
 type Duel={roster:{id:string;name:string}[];levels:string[];configure:(hero:string,foe:string,level:number)=>boolean;canvas:HTMLCanvasElement;step:(dt:number)=>void;input:(code:string,down:boolean)=>void;clear:()=>void;restart:()=>void;state:()=>{mode:string;phase:string;timer:number;round:number;wins:number[];hero:string;heroHP:number;heroMax:number;foe:string;foeHP:number;foeMax:number};sound:(on:boolean)=>void;dispose:()=>void};
 let duel:Duel|null=null, duelStatus:'ready'|'loading'|'play'|'error'='ready',duelGeneration=0,gameInView=false,duelSound=false,duelHero=0,duelFoe=1,duelLevel=1;
 async function startDuel(){if(duelStatus==='loading')return;if(duel){duel.restart();opts.invalidate();return}recordingPlayer.pause();if(engine.playing)engine.stop();duelStatus='loading';opts.invalidate();const generation=++duelGeneration;try{const href=new URL('../games/heroes-duel.js',import.meta.url).href;const module=await import(/* @vite-ignore */ href);const instance:Duel=module.createHeroesDuel();if(disposed||generation!==duelGeneration){instance.dispose();return}duel=instance;duelStatus='play';opts.invalidate()}catch(error){console.error('Heroes Assemble:',error);duelStatus='error';opts.invalidate()}}
 function chooseDuel(kind:'hero'|'foe'|'level',step:number){if(!duel)return;const count=kind==='level'?duel.levels.length:duel.roster.length;if(kind==='hero')duelHero=(duelHero+step+count)%count;else if(kind==='foe')duelFoe=(duelFoe+step+count)%count;else duelLevel=(duelLevel+step+count)%count;opts.invalidate()}
 function applyDuel(){if(duel)duel.configure(duel.roster[duelHero].id,duel.roster[duelFoe].id,duelLevel);opts.invalidate()}
 function clearDuel(){duel?.clear();duel?.sound(false);duelSound=false;(window as Window & {__orbitaHeroesDuelActive?:boolean}).__orbitaHeroesDuelActive=false}

 const eventMap=createEventMapRenderer(mapCanvas,CUES);eventMap.resize(650,620,1);
 const spectrum=createSpectrumRenderer(spectrumCanvas);spectrum.resize(560,1);
 const unstep=engine.on((s,hs)=>{step=s;for(const k in hs)if(hs[k])hits[k]=1;opts.invalidate()});
 const unstate=engine.onState(()=>opts.invalidate());const unrecord=recordingPlayer.onState(()=>opts.invalidate());const unprogress=recordingPlayer.onProgress(()=>opts.invalidate());engine.load(TRACKS[0].song);
 type OwnedHit=Hit & {owner:string}; let owned:OwnedHit[]=[]; let owner='';
 function rect(c:CanvasRenderingContext2D,x:number,y:number,width:number,height:number,color:string,r=0,stroke?:string){c.fillStyle=color;c.beginPath();c.roundRect(x,y,width,height,r);c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke()}}
 function t(c:CanvasRenderingContext2D,s:string,x:number,y:number,size:number,color=paper,face='Bricolage Grotesque Variable',weight=400,align:CanvasTextAlign='left',italic=false){c.save();c.fillStyle=color;c.font=`${italic?'italic ':''}${weight} ${size}px "${face}"`;c.fontStretch=face==='Bricolage Grotesque Variable'&&weight>=800?'condensed':'normal';c.textAlign=align;c.textBaseline='alphabetic';c.fillText(s,x,y);c.restore()}
 function mono(c:CanvasRenderingContext2D,s:string,x:number,y:number,size=11,color='rgba(239,233,221,.6)',align:CanvasTextAlign='left'){t(c,s.toUpperCase(),x,y,size,color,'JetBrains Mono Variable',400,align)}
 function wrap(c:CanvasRenderingContext2D,s:string,x:number,y:number,max:number,size:number,line:number,color=paper,face='Bricolage Grotesque Variable',weight=400){c.font=`${weight} ${size}px "${face}"`;let text='';let yy=y;for(const word of s.split(/\s+/)){const n=text?text+' '+word:word;if(text&&c.measureText(n).width>max){t(c,text,x,yy,size,color,face,weight);yy+=line;text=word}else text=n}if(text)t(c,text,x,yy,size,color,face,weight);return yy}
 function line(c:CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,color:string,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
 function add(id:string,x:number,y:number,width:number,height:number,action?:()=>void,move?:(x:number,y:number)=>void){owned.push({owner,id,x,y,w:width,h:height,action,drag:move})}
 function image(c:CanvasRenderingContext2D,n:string,x:number,y:number,width:number,height:number){const im=getImage(n);if(!im?.complete||!im.naturalWidth){rect(c,x,y,width,height,'#252521');return}const scale=Math.max(width/im.naturalWidth,height/im.naturalHeight),sw=width/scale,sh=height/scale;c.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,x,y,width,height)}
 function open(url:string){if(url){if(engine.playing)engine.stop();recordingPlayer.pause();window.open(url,'_blank','noopener,noreferrer')}}
 function sectionHead(c:CanvasRenderingContext2D,no:string,title:string,en:string,color:string,note:string,dark=false){
  const fg=dark?ink:color, size=w*.15;
  c.fillStyle=dark?ink:color;c.beginPath();c.arc(46,103,6,0,Math.PI*2);c.fill();
  mono(c,`CH${no} · ${en}`,68,107,11,dark?'rgba(13,13,12,.7)':'rgba(239,233,221,.6)');
  // Assigning the font shorthand resets fontStretch in Canvas.
  c.save();c.font=`800 ${size}px "Bricolage Grotesque Variable"`;c.fontStretch='condensed';c.letterSpacing=`${-size*.05}px`;c.fillStyle=fg;c.textBaseline='alphabetic';c.fillText(title.toUpperCase(),40,340);c.restore();
  wrap(c,note,40,420,850,22,29,dark?'rgba(13,13,12,.85)':'rgba(239,233,221,.85)');
 }
 function band(text:string,bg:string,fg:string):TextureSection{return{id:'band:'+text,height:94,paint(c){rect(c,0,0,w,94,bg);t(c,(text+'  ✦  ').repeat(4),-((frameTime*35)%430),65,60,fg,'Bricolage Grotesque Variable',800)}}}
 const heroSection:TextureSection={id:'hero',height:h,paint(c){hero.paint(Date.now(),opts.reduced);c.drawImage(layer,0,0)},pointer(type,x,y){if(type==='down')return hero.down(x,y);if(type==='move'){hero.pointer(x,y);return}if(type==='up')return hero.up(x,y);hero.cancel()}};
 const projectStep=Math.round(h*.45), projectTravel=projectStep*(PROJECT_ORDER.length-1);
 function chooseProject(id:string){const index=PROJECT_ORDER.indexOf(id);if(index>=0){projectId=id;projectDetails=false;view.go('selected-work',index*projectStep,true);opts.invalidate()}}
 function changeProject(direction:number){const index=PROJECT_ORDER.indexOf(projectId);chooseProject(PROJECT_ORDER[(index+direction+PROJECT_ORDER.length)%PROJECT_ORDER.length])}
 const selectedWork:TextureSection={id:'selected-work',height:h+projectTravel,paint(c,localTop){
  const slide=Math.max(0,Math.min(PROJECT_ORDER.length-1,Math.round(localTop/projectStep)));
  if(projectId!==PROJECT_ORDER[slide]){projectId=PROJECT_ORDER[slide];projectDetails=false}
  c.save();c.translate(0,localTop);
  // The same visual grammar as the original music/video sections: section heading,
  // black monitor, paper type, channel colours, outlined pills and track selector.
  const channel=PROJECT_CHANNELS.find(ch=>(ch.ids as readonly string[]).includes(projectId))!;
  const work=SELECTED_WORK.find(item=>item.id===projectId)!;
  const ordered=PROJECT_ORDER.indexOf(work.id),cw=210,selectedInk=channel.id==='games'?paper:ink,titleColor=channel.id==='games'?paper:channel.color;
  rect(c,0,0,w,h,ink);mono(c,'●  LQK · SELECTED WORK',40,35,14,lime);
  t(c,'DỰ ÁN',40,107,82,lime,'Bricolage Grotesque Variable',800);
  mono(c,'CUỘN ↓ · '+String(ordered+1).padStart(2,'0')+' / 08',w-40,105,13,paper,'right');
  PROJECT_CHANNELS.forEach((ch,i)=>{const x=40+i*(cw+8),y=125,active=channel.id===ch.id;rect(c,x,y,cw,42,active?ch.color:ink,21,active?ch.color:'rgba(239,233,221,.35)');mono(c,'CH'+ch.number,x+14,y+26,12,active?(ch.id==='games'?paper:ink):paper);t(c,ch.title,x+63,y+28,17,active?(ch.id==='games'?paper:ink):paper,'Bricolage Grotesque Variable',700);add('project-channel:'+ch.id,x,y,cw,42,()=>chooseProject(ch.ids[0]))});
  const x=40,y=190,left=Math.round((w-120)*.53),dx=x+left+40,right=w-40-dx,stageH=h-325;
  mono(c,'●  CH'+channel.number+' · '+work.category,x,y+15,12,'rgba(239,233,221,.7)');mono(c,String(ordered+1).padStart(2,'0')+' / 08',x+left,y+15,12,'rgba(239,233,221,.7)','right');
  const ix=x,iy=y+30,iw=left,ih=stageH-30;rect(c,ix,iy,iw,ih,'#1a1a18',12,'rgba(239,233,221,.15)');
  // Paint neighbouring frames at their fractional scroll positions so a
  // vertical drag actually moves the imagery horizontally, not just swaps it.
  const rawProgress=Math.max(0,Math.min(PROJECT_ORDER.length-1,localTop/projectStep)), projectProgress=opts.reduced?Math.round(rawProgress):rawProgress;
  c.save();c.beginPath();c.roundRect(ix,iy,iw,ih,12);c.clip();
  for(const index of [Math.floor(projectProgress),Math.ceil(projectProgress)]){
   if(index<0||index>=PROJECT_ORDER.length||(index===Math.ceil(projectProgress)&&index===Math.floor(projectProgress)&&projectProgress!==index))continue;
   const item=SELECTED_WORK.find(entry=>entry.id===PROJECT_ORDER[index])!, sx=ix+(index-projectProgress)*iw;
   rect(c,sx,iy,iw,ih,'#1a1a18');
   if(item.image){const im=getImage(item.image);if(im?.complete&&im.naturalWidth){const scale=Math.min(iw/im.naturalWidth,ih/im.naturalHeight),dw=im.naturalWidth*scale,dh=im.naturalHeight*scale;c.drawImage(im,sx+(iw-dw)/2,iy+(ih-dh)/2,dw,dh)}}
   else {mono(c,'Ý TƯỞNG / QUY TRÌNH SỰ KIỆN',sx+24,iy+38,14,paper);t(c,'BRIEF',sx+24,iy+110,60,blue,'Bricolage Grotesque Variable',800);t(c,'→ BOQ',sx+24,iy+175,60,blue,'Bricolage Grotesque Variable',800);t(c,'→ BÁO GIÁ',sx+24,iy+240,60,blue,'Bricolage Grotesque Variable',800);mono(c,'CHƯA CÓ SẢN PHẨM CÔNG KHAI',sx+24,iy+ih-20,12,paper)}
   if(Number.isInteger(projectProgress))break;
  }
  c.restore();rect(c,ix,iy+ih+4,iw,3,'rgba(239,233,221,.2)');rect(c,ix,iy+ih+4,iw*rawProgress/(PROJECT_ORDER.length-1),3,titleColor);
  mono(c,work.category,dx,y+15,12,'rgba(239,233,221,.7)');mono(c,String(ordered+1).padStart(2,'0')+' / 08',w-40,y+15,12,'rgba(239,233,221,.7)','right');
  const titleEnd=wrap(c,work.title.toUpperCase(),dx,y+70,right,52,54,titleColor,'Bricolage Grotesque Variable',800);let ty=Math.max(y+90,titleEnd+20);
  rect(c,dx,ty-5,48,3,channel.color);ty+=18;
  if(projectDetails){mono(c,'PHẦN VIỆC',dx,ty,12,'rgba(239,233,221,.65)');ty=wrap(c,work.detail,dx,ty+25,right,20,25,paper);if(PROJECT_SOURCE_NOTES[work.id])ty=wrap(c,PROJECT_SOURCE_NOTES[work.id],dx,ty+30,right,15,20,'rgba(239,233,221,.7)')}
  else {mono(c,'VAI TRÒ',dx,ty,12,'rgba(239,233,221,.65)');ty=wrap(c,work.role,dx,ty+25,right,20,25,paper,'Bricolage Grotesque Variable',700)+28;mono(c,'ĐIỂM ĐÁNG CHÚ Ý',dx,ty,12,'rgba(239,233,221,.65)');ty=wrap(c,work.result,dx,ty+25,right,20,25,paper)}
  const by=Math.min(y+stageH-46,ty+24);rect(c,dx,by,155,42,ink,21,'rgba(239,233,221,.4)');t(c,projectDetails?'← Tổng quan':'Chi tiết +',dx+77,by+27,16,paper,'Bricolage Grotesque Variable',700,'center');add('project-detail',dx,by,155,42,()=>{projectDetails=!projectDetails;opts.invalidate()});
  if(work.url){const btnW=Math.min(right-172,310);rect(c,dx+165,by,btnW,42,ink,21,'rgba(239,233,221,.4)');t(c,work.label+' ↗',dx+165+btnW/2,by+27,16,paper,'Bricolage Grotesque Variable',700,'center');add('project-link',dx+165,by,btnW,42,()=>open(work.url))}else t(c,'Chưa có link công khai',dx+165,by+27,16,'rgba(239,233,221,.7)');
  const fy=h-112,arrow=52,gap=5,frameW=(w-80-2*arrow-2*gap-7*gap)/8;rect(c,40,fy,arrow,52,ink,26,'rgba(239,233,221,.4)');t(c,'←',40+arrow/2,fy+35,26,paper,'Bricolage Grotesque Variable',700,'center');add('project-prev',40,fy,arrow,52,()=>changeProject(-1));
  PROJECT_ORDER.forEach((id,i)=>{const item=SELECTED_WORK.find(project=>project.id===id)!,fx=40+arrow+gap+i*(frameW+gap),active=id===projectId;rect(c,fx,fy,frameW,52,active?channel.color:ink);mono(c,String(i+1).padStart(2,'0'),fx+6,fy+32,10,active?selectedInk:'rgba(239,233,221,.65)');const label=id==='event'?'YÊU THƯƠNG 3':item.title.toUpperCase();c.save();c.font='800 18px "Bricolage Grotesque Variable"';c.fontStretch='condensed';const labelSize=Math.min(18,18*(frameW-32)/c.measureText(label).width);c.restore();t(c,label,fx+27,fy+34,labelSize,active?selectedInk:paper,'Bricolage Grotesque Variable',800);add('project:'+id,fx,fy,frameW,52,()=>chooseProject(id))});
  rect(c,w-40-arrow,fy,arrow,52,ink,26,'rgba(239,233,221,.4)');t(c,'→',w-40-arrow/2,fy+35,26,paper,'Bricolage Grotesque Variable',700,'center');add('project-next',w-40-arrow,fy,arrow,52,()=>changeProject(1));
  mono(c,'CUỘN DỌC ĐỂ CHUYỂN DỰ ÁN · HOẶC VUỐT NGANG',w/2,h-20,12,'rgba(239,233,221,.7)','center');
  c.restore();for(const region of owned)if(region.owner==='selected-work')region.y+=localTop;
 },pointer(type,x,y){
  const screenY=y-Math.max(0,Math.min(projectTravel,view.getState().scroll-h));
  if(type==='cancel'){projectGesture=null;return handle('selected-work',type,x,y)}
  if(type==='down'){if(getHit('selected-work',x,y))return handle('selected-work',type,x,y);if(x>=40&&x<w*.53&&screenY>=190&&screenY<h-135){projectGesture={x,y:screenY,lastY:screenY};return true}return false}
  if(projectGesture){if(type==='move'){const dx=x-projectGesture.x,dy=screenY-projectGesture.y;if(Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)*1.4){view.wheel(projectGesture.lastY-screenY);opts.invalidate()}projectGesture.lastY=screenY;return true}if(type==='up'){const dx=x-projectGesture.x,dy=screenY-projectGesture.y;projectGesture=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)changeProject(dx<0?1:-1);return true}}
  return handle('selected-work',type,x,y);
 }};
 const manifesto:TextureSection={id:'manifesto',height:1231,paint(c){
  rect(c,0,0,w,1231,ink);mono(c,'—  CH00 · Tuyên ngôn',40,206);
  const tokens:[string,string][]=[['Tôi làm việc với','text'],['','wave'],['âm thanh, với','text'],['','crowd'],['đám đông, với','text'],['','sprite'],['luật chơi và với','text'],['','film'],['thời gian.','text'],['Bốn chất liệu —','serif'],['một kỹ năng duy nhất: sắp xếp khoảnh khắc sao cho người ta nhớ.','text']];
  let x=40,y=310;const size=86,limit=1220;
  for(const [value,kind] of tokens){
   if(kind==='text'||kind==='serif'){
    for(const word of value.split(' ')){const face=kind==='serif'?'Fraunces Variable':'Bricolage Grotesque Variable';c.font=`${kind==='serif'?'italic 400':'600'} ${size}px "${face}"`;const tw=c.measureText(word+' ').width;if(x+tw>limit){x=40;y+=84}t(c,word,x,y,size,kind==='serif'?lime:paper,face,kind==='serif'?400:600,'left',kind==='serif');x+=tw}
   } else {
    const ww=kind==='film'?size*2.6:size*2.2,hh=size*.8;if(x+ww>limit){x=40;y+=84}const yy=y-size*.7;const color=kind==='wave'?lime:kind==='crowd'?orange:kind==='sprite'?blue:pink;rect(c,x,yy,ww,hh,color,hh/2);
    c.save();c.beginPath();c.roundRect(x,yy,ww,hh,hh/2);c.clip();
    if(kind==='wave')for(let i=0;i<11;i++){const bh=hh*(.15+.6*(.5+.5*Math.sin(frameTime*5+i*.7)));rect(c,x+12+i*(ww-24)/11,yy+hh/2-bh/2,3,bh,ink,1)}
    if(kind==='crowd')for(let i=0;i<26;i++){const xx=x+ww*((i*37)%92+3)/100,dy=opts.reduced?0:Math.sin(frameTime*6+i)*3;rect(c,xx,yy+hh*((i*53)%70+12)/100+dy,5,5,ink,3)}
    if(kind==='sprite'){const px='..XXXX...XXXXXX.XX.XX.XXXXXXXXX.XXXXXX..XXXX....X..X....X..X..';const scale=hh*.55/8;for(let i=0;i<px.length;i++)if(px[i]==='X')rect(c,x+ww/2-4*scale+(i%8)*scale,yy+hh*.2+Math.floor(i/8)*scale,scale,scale,paper)}
    if(kind==='film'){const iw=hh*1.1;for(let i=0;i<4;i++)image(c,'shot-'+(i%3+1)+'.jpg',x+i*iw-(opts.reduced?0:(frameTime*15)%(iw*3)),yy+hh*.18,iw-3,hh*.64)}
    c.restore();x+=ww+12;
   }
  }
  c.save();c.translate(w-300,180);c.rotate(.04);c.filter='grayscale(1) contrast(1.25)';image(c,'portrait.jpg',0,0,260,350);c.filter='none';c.globalCompositeOperation='multiply';rect(c,0,0,260,350,lime);c.restore();mono(c,'FIG.00',w-300,550,9);mono(c,'LÊ QUỐC KHÁNH',w-40,550,9,'rgba(239,233,221,.5)','right');
  line(c,40,940,w-40,940,'rgba(239,233,221,.15)');CH.forEach((ch,i)=>{t(c,ch.no,40+i*(w-80)/4,1020,72,paper,'Bricolage Grotesque Variable',700);mono(c,ch.vi,40+i*(w-80)/4,1047,11)})
 }};
 const music:TextureSection={id:'music',height:1616,visibility(v){if(!v){if(engine.playing)engine.stop();recordingPlayer.pause()}},paint(c,local){rect(c,0,0,w,1616,ink);sectionHead(c,'01','Âm nhạc','Sound / Music',lime,'Chạm đĩa để nghe bản thu gốc. Chọn một ô bên dưới để tua bài.');const tr=TRACKS[selected];
  if(local+h>520&&local<1080){if(engine.analyser&&engine.playing)engine.analyser.getByteFrequencyData(bins);else bins.fill(0);spectrum.draw(frameTime*1000,tr,engine.playing||recordingPlayer.playing,bins,hits);c.drawImage(spectrumCanvas,112,520,560,560);}
  const cx=392,cy=800,R=202;
  c.save();c.shadowColor='rgba(0,0,0,.8)';c.shadowBlur=45;c.shadowOffsetY=20;c.fillStyle='#111';c.beginPath();c.arc(cx,cy,R,0,Math.PI*2);c.fill();c.restore();
  c.strokeStyle='#191919';c.lineWidth=1.5;for(let r=3;r<R;r+=3){c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke()}
  c.save();c.beginPath();c.arc(cx,cy,R,0,Math.PI*2);c.clip();const shine=c.createConicGradient(Math.PI/6,cx,cy);shine.addColorStop(0,'rgba(255,255,255,0)');shine.addColorStop(.10,'rgba(255,255,255,0)');shine.addColorStop(.14,'rgba(255,255,255,.12)');shine.addColorStop(.20,'rgba(255,255,255,0)');shine.addColorStop(.60,'rgba(255,255,255,0)');shine.addColorStop(.64,'rgba(255,255,255,.08)');shine.addColorStop(.70,'rgba(255,255,255,0)');shine.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=shine;c.fillRect(cx-R,cy-R,R*2,R*2);c.restore();c.fillStyle=tr.hue;c.beginPath();c.arc(cx,cy,68,0,Math.PI*2);c.fill();mono(c,'LQK-0'+(selected+1)+' · SIDE A',cx,cy-21,8,'rgba(13,13,12,.7)','center');t(c,tr.title.toUpperCase(),cx,cy+2,22,ink,'Bricolage Grotesque Variable',800,'center');mono(c,tr.recording?'BẢN THU GỐC':'HÌNH ẢNH',cx,cy+21,8,ink,'center');rect(c,cx-4,cy-4,8,8,ink,4);
  // The original sleeve has a fine metal tonearm above the record.
  c.save();c.translate(654,544);c.rotate((recordingPlayer.playing?24:6)*Math.PI/180);rect(c,-3,0,6,291,'rgba(239,233,221,.8)',3);c.fillStyle=ink;c.strokeStyle=paper;c.lineWidth=2;c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.fill();c.stroke();rect(c,-8,280,16,24,paper,2);c.restore();
  mono(c,!tr.recording?'○ MỤC NÀY LÀ TUYỂN TẬP HÌNH ẢNH':recordingPlayer.status==='error'?'KHÔNG PHÁT ĐƯỢC · THỬ LẠI HOẶC MỞ LIÊN KẾT GỐC':recordingPlayer.playing?'● ĐANG PHÁT BẢN THU GỐC':'○ CHẠM ĐĨA ĐỂ NGHE BẢN THU GỐC',112,1076,10);add('disc',190,598,404,404,()=>{if(!tr.recording)return;if(recordingPlayer.playing)recordingPlayer.pause();else recordingPlayer.play(tr.recording)});
  const rx=792,rw=w-832;TRACKS.forEach((song,i)=>{
   const y=568+i*110,chosen=i===selected;if(chosen)rect(c,rx,y,rw,108,song.hue);line(c,rx,y+109,rx+rw,y+109,'rgba(239,233,221,.18)');
   t(c,song.title.toUpperCase(),rx+20,y+68,48,chosen?ink:paper,'Bricolage Grotesque Variable',800);
   add('track:'+i,rx,y,rw,108,()=>{if(selected!==i){recordingPlayer.dispose();if(engine.playing)engine.stop()}selected=i;engine.load(TRACKS[i].song)});
   const links=song.links??[];links.forEach((link,j)=>{const bw=137,bx=rx+rw-(links.length-j)*148,by=y+34;rect(c,bx,by,bw,46,chosen?ink:'rgba(239,233,221,.12)',23);t(c,link.label+' ↗',bx+bw/2,by+29,16,chosen?song.hue:paper,'Bricolage Grotesque Variable',700,'center');add(`music-link:${i}:${j}`,bx,by,bw,46,()=>open(link.url))});
  });
  wrap(c,tr.story,rx,935,rw,24,31,paper,'Fraunces Variable');
  t(c,'Vai trò: '+tr.role,rx,1035,20,'rgba(239,233,221,.8)');

  const duration=recordingPlayer.duration,time=recordingPlayer.time,position=duration?Math.min(63,Math.floor(time/duration*64)):-1;
  const clock=(seconds:number)=>`${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;
  rect(c,40,1162,w-80,322,'#1a1a18',16,'rgba(239,233,221,.15)');t(c,'BẢN THU · '+tr.title.toUpperCase(),64,1197,20,'rgba(239,233,221,.85)');
  mono(c,duration?`${clock(time)} / ${clock(duration)} · CHỌN Ô ĐỂ TUA`:'CHỌN Ô ĐỂ NGHE TỪ ĐOẠN ĐÓ',w-260,1197,12,paper,'right');
  rect(c,w-210,1174,145,36,tr.recording?lime:'rgba(239,233,221,.15)',18);t(c,recordingPlayer.playing?'■ DỪNG':'▶ PHÁT',w-137,1198,15,ink,'Bricolage Grotesque Variable',700,'center');
  if(tr.recording)add('music-play',w-210,1174,145,36,()=>{if(recordingPlayer.playing)recordingPlayer.pause();else recordingPlayer.play(tr.recording!)});
  for(let row=0;row<4;row++){const y=1232+row*50;mono(c,`${String(row*16+1).padStart(2,'0')}–${String((row+1)*16).padStart(2,'0')}`,64,y+26,10);const cell=(w-210)/16;for(let col=0;col<16;col++){const n=row*16+col,x=130+col*cell;rect(c,x,y,cell-6,42,n===position?paper:n<position?tr.hue:col%4===0?'rgba(239,233,221,.14)':'rgba(239,233,221,.07)',4);if(tr.recording)add(`seek:${n}`,x,y,cell-6,42,()=>recordingPlayer.seek(tr.recording!,n/64));}}

 }};
 const events:TextureSection={id:'events',height:5046,paint(c,local){rect(c,0,0,w,5046,orange);sectionHead(c,'02','Sự kiện','Live / Backstage',orange,'Những chương trình đã tham gia. Bên dưới là mô phỏng vận hành sự kiện.',true);
  // Real work and its sources come before the optional simulated cue map.
  EVENTS.forEach((ev,i)=>{const gap=18,cw=(w-80-gap*2)/3,x=40+i*(cw+gap),y=505;rect(c,x,y,cw,220,ink,12);wrap(c,ev.name.toUpperCase(),x+22,y+51,cw-44,32,37,paper,'Bricolage Grotesque Variable',800);wrap(c,ev.meta,x+22,y+132,cw-44,18,24,'rgba(239,233,221,.8)');t(c,'ĐỌC VỀ CHƯƠNG TRÌNH ↗',x+22,y+195,17,orange,'Bricolage Grotesque Variable',700);add('event-quick:'+i,x,y,cw,220,()=>open(ev.url));if(ev.secondUrl){t(c,'SGGP ↗',x+cw-22,y+195,17,orange,'Bricolage Grotesque Variable',700,'right');add('event-extra:'+i,x+cw-116,y+163,106,48,()=>open(ev.secondUrl!))}});
  const pin=clamp(local,820,3078),progress=clamp((local-820)/2258);cue=0;CUES.forEach((cu,i)=>{if(progress>=cu.t-.02)cue=i});const cu=CUES[cue];
  rect(c,0,pin,w,h,orange);rect(c,24,pin+24,690,h-48,ink,12);const stats=local+h>pin&&local<pin+h?eventMap.draw(progress):null;if(stats)c.drawImage(mapCanvas,35,pin+35,668,h-70);rect(c,48,pin+48,345,34,orange,5);t(c,'MÔ PHỎNG · KHÔNG PHẢI SỰ KIỆN THẬT',58,pin+71,15,ink,'Bricolage Grotesque Variable',700);if(stats){rect(c,40,pin+h-76,285,45,'rgba(13,13,12,.9)',4);mono(c,'GIỜ            KHÁCH           dB',50,pin+h-58,9);mono(c,`${stats.clock}        ${stats.people}          ${stats.db}`,50,pin+h-39,15,paper)}
  t(c,cu.time,w-50,pin+170,170,'rgba(13,13,12,.10)','Bricolage Grotesque Variable',800,'right');const xx=750,yy=pin+235;rect(c,xx,yy,380,280,ink,12,ink);mono(c,`CUE ${String(cue+1).padStart(2,'0')}                 ● ĐANG DIỄN`,xx+22,yy+36,10,orange);t(c,cu.time,xx+22,yy+120,72,orange,'Bricolage Grotesque Variable',800);t(c,cu.title,xx+22,yy+170,32,orange,'Bricolage Grotesque Variable',700);wrap(c,cu.body,xx+22,yy+203,330,18,25,paper);const next=CUES[Math.min(cue+1,CUES.length-1)];rect(c,xx+404,yy,320,280,'rgba(0,0,0,0)',12,ink);mono(c,'CUE '+String(Math.min(cue+2,CUES.length)).padStart(2,'0'),xx+426,yy+36,10,ink);t(c,next.time,xx+426,yy+120,65,ink,'Bricolage Grotesque Variable',800);t(c,next.title,xx+426,yy+170,30,ink,'Bricolage Grotesque Variable',700);rect(c,xx,yy+312,w-xx-60,4,'rgba(13,13,12,.2)',2);rect(c,xx,yy+312,(w-xx-60)*progress,4,ink,2);
  const base=3850;
  if(local+h>base-230){const mask=clipCanvas.getContext('2d')!;mask.clearRect(0,0,clipCanvas.width,clipCanvas.height);t(mask,'HẬU',0,210,240,ink,'Bricolage Grotesque Variable',800);t(mask,'TRƯỜNG.',0,405,240,ink,'Bricolage Grotesque Variable',800);mask.globalCompositeOperation='source-in';image(mask,'event.jpg',0,0,clipCanvas.width,clipCanvas.height);mask.globalCompositeOperation='source-over';c.drawImage(clipCanvas,40,base-210)}
  t(c,'Phía sau sân khấu là những người phối hợp để',40,base+280,36,ink,'Fraunces Variable',400,'left',true);t(c,'từng khoảnh khắc diễn ra đúng nhịp.',40,base+325,36,ink,'Fraunces Variable',400,'left',true);
  EVENTS.forEach((ev,i)=>{const y=base+390+i*110;line(c,40,y,w-40,y,ink,2);t(c,ev.name.toUpperCase()+' ↗',40,y+70,56,ink,'Bricolage Grotesque Variable',800);mono(c,ev.meta+' · '+ev.year,w-40,y+70,11,ink,'right');add('event:'+i,40,y,w-80,100,()=>open(ev.url))});
 }};
 const games:TextureSection={id:'games',height:1531,visibility(v){if(!v){gameInView=false;clearDuel()}},paint(c,local){rect(c,0,0,w,1531,blue);sectionHead(c,'03','Trò chơi','Play / Game design',paper,'Heroes Assemble: bản xem trước 1v1 từ demo trước · game đang phát triển.');
  const x=40,y=530,gw=930,gh=523;gameInView=local<y+gh+90&&local+h>y;
  rect(c,x+12,y+12,gw+32,gh+110,ink,22);rect(c,x,y,gw+32,gh+110,ink,22);
  mono(c,'● HEROES ASSEMBLE · 1V1 VỚI AI',x+16,y+27,11);mono(c,'BẢN XEM TRƯỚC · ĐANG PHÁT TRIỂN',x+gw+15,y+27,10,'rgba(239,233,221,.6)','right');
  const sx=x+16,sy=y+42;rect(c,sx,sy,gw,gh,'#121019',8);
  if(duel){c.save();c.imageSmoothingEnabled=false;c.drawImage(duel.canvas,sx,sy,gw,gh);c.restore();const d=duel.state();
   mono(c,d.hero.toUpperCase(),sx+15,sy+28,14,paper);mono(c,d.foe.toUpperCase(),sx+gw-15,sy+28,14,paper,'right');
   rect(c,sx+15,sy+38,315,12,'#19151e',2);rect(c,sx+15,sy+38,315*clamp(d.heroHP/d.heroMax),12,lime,2);rect(c,sx+gw-330,sy+38,315,12,'#19151e',2);rect(c,sx+gw-15-315*clamp(d.foeHP/d.foeMax),sy+38,315*clamp(d.foeHP/d.foeMax),12,orange,2);
   t(c,String(d.timer),sx+gw/2,sy+42,30,paper,'Bricolage Grotesque Variable',800,'center');mono(c,'HIỆP '+d.round,sx+gw/2,sy+62,10,paper,'center');
   if(d.mode==='duelEnd'){rect(c,sx+gw/2-170,sy+gh/2-50,340,100,'rgba(13,13,12,.9)',12);t(c,'KẾT THÚC TRẬN',sx+gw/2,sy+gh/2-5,30,paper,'Bricolage Grotesque Variable',800,'center');t(c,'CHƠI LẠI ↻',sx+gw/2,sy+gh/2+28,18,lime,'Bricolage Grotesque Variable',700,'center');add('game',sx+gw/2-170,sy+gh/2-50,340,100,()=>{void startDuel()})}
  } else {t(c,'HEROES ASSEMBLE',sx+gw/2,sy+gh/2-55,66,paper,'Bricolage Grotesque Variable',800,'center');mono(c,'BẢN XEM TRƯỚC · 1V1 VỚI AI',sx+gw/2,sy+gh/2-15,13,paper,'center');rect(c,sx+gw/2-130,sy+gh/2+20,260,56,lime,28);t(c,duelStatus==='loading'?'ĐANG TẢI…':duelStatus==='error'?'THỬ LẠI':'BẮT ĐẦU TRẬN →',sx+gw/2,sy+gh/2+56,20,ink,'Bricolage Grotesque Variable',700,'center');add('game',sx,sy,gw,gh,()=>{void startDuel()})}
  mono(c,'W A S D DI CHUYỂN · J ĐÁNH · K KỸ NĂNG · SHIFT NÉ · SPACE NHẢY · F / R TUYỆT KỸ',x+16,y+gh+79,11,paper);
  const rx=1035;mono(c,'CHỌN TRẬN 1V1',rx,y+18,11);
  const rows:[string,string,'hero'|'foe'|'level'][]=[['ĐẤU SĨ',duel?.roster[duelHero]?.name??'Zoru','hero'],['ĐỐI THỦ',duel?.roster[duelFoe]?.name??'Leehawk','foe'],['ĐỘ KHÓ',duel?.levels[duelLevel]??'Kiếm Sĩ','level']];
  rows.forEach(([label,value,kind],i)=>{const by=y+32+i*42;mono(c,label,rx,by+24,11,paper);rect(c,rx+100,by,44,36,ink,8,'rgba(239,233,221,.3)');t(c,'‹',rx+122,by+26,24,paper,'Bricolage Grotesque Variable',700,'center');t(c,value,rx+250,by+24,16,paper,'Bricolage Grotesque Variable',700,'center');rect(c,rx+360,by,44,36,ink,8,'rgba(239,233,221,.3)');t(c,'›',rx+382,by+26,24,paper,'Bricolage Grotesque Variable',700,'center');if(duel){add('duel-select:'+kind+':-1',rx+100,by,44,36,()=>chooseDuel(kind,-1));add('duel-select:'+kind+':1',rx+360,by,44,36,()=>chooseDuel(kind,1))}});
  rect(c,rx,y+166,404,39,lime,20);t(c,'BẮT ĐẦU TRẬN MỚI ↻',rx+202,y+192,15,ink,'Bricolage Grotesque Variable',700,'center');if(duel)add('duel-apply',rx,y+166,404,39,applyDuel);
  mono(c,'WASD / J / K / SHIFT / SPACE / F / R',rx,y+229,10,paper);
  const buttons=[['KeyW','↑'],['KeyA','←'],['KeyS','↓'],['KeyD','→'],['KeyJ','ĐÁNH'],['KeyK','KỸ NĂNG'],['ShiftLeft','NÉ'],['Space','NHẢY'],['KeyF','ŌGI'],['KeyR','TUYỆT KỸ']];
  buttons.forEach(([code,label],i)=>{const bx=rx+(i%2)*205,by=y+240+Math.floor(i/2)*43;rect(c,bx,by,195,38,ink,8,'rgba(239,233,221,.3)');t(c,label,bx+97,by+26,15,paper,'Bricolage Grotesque Variable',700,'center');if(duel)add('duel-key:'+code,bx,by,195,38)});
  rect(c,rx,y+470,200,44,ink,22,'rgba(239,233,221,.3)');mono(c,duelSound?'ÂM THANH: BẬT':'ÂM THANH: TẮT',rx+100,y+498,11,paper,'center');add('duel-sound',rx,y+470,200,44,()=>{if(!duel)return;duelSound=!duelSound;if(duelSound){recordingPlayer.pause();if(engine.playing)engine.stop()}duel?.sound(duelSound)});
  mono(c,'KHÁNH LÊN Ý TƯỞNG · CHIA HỆ THỐNG · THIẾT KẾ VÀ CHƠI THỬ',40,1155,12,paper);
  mono(c,'AI HỖ TRỢ TẠO SẢN PHẨM · ĐÂY KHÔNG PHẢI TOÀN BỘ GAME',40,1178,12,paper);
  [['APEX CHAOS','Game 2D · playable demo','Đấu trường 2D trên trình duyệt: đấu sĩ, vũ khí, nhiều đấu trường và cách chơi.','https://apex-chaos.pages.dev/'],['PROMPT TO PLAY','VNGGames · bài dự thi nhóm','Dự án nhóm CoravaMaris: thiết kế màn chơi, xử lý âm thanh và trình bày nguyên mẫu puzzle-RPG trong 24 giờ.','https://drive.google.com/drive/folders/1QckgPv5lkzGzJa_-qmg2vfUOUdAVaPMy']].forEach(([title,kind,desc,url],i)=>{const x2=40+i*(w-60)/2,y2=1200,ww=(w-100)/2;rect(c,x2+8,y2+8,ww,240,ink,16);rect(c,x2,y2,ww,240,paper,16,ink);rect(c,x2+20,y2+20,160,160,ink,8);const maps=[['..#..@.','.##..#.','...*...','#..#.##','.@...*.','..##...','*...#.@'].join(''),['@>>>>v.','v<<<<<.','>>>>>>v','.v<<<<<','.>>>>>v','#v<<<<<','#>>>>>*'].join('')];const cells=maps[i];for(let q=0;q<49;q++){const ch=cells[q],cx=x2+27+(q%7)*21,cy=y2+27+Math.floor(q/7)*21,col=ch==='#'?ink:ch==='@'?orange:ch==='*'?lime:ch==='.'?'rgba(239,233,221,.12)':blue;rect(c,cx,cy,17,17,col,2);if(ch==='>'||ch==='<'||ch==='v')t(c,ch==='>'?'→':ch==='<'?'←':'↓',cx+8.5,cy+12,8,paper,'JetBrains Mono Variable',400,'center')}mono(c,kind+' · SƠ ĐỒ MINH HỌA',x2+200,y2+39,10,'rgba(13,13,12,.6)');t(c,title,x2+200,y2+90,46,ink,'Bricolage Grotesque Variable',800);wrap(c,desc,x2+200,y2+125,ww-225,18,23,'rgba(13,13,12,.85)');add('game-link:'+i,x2,y2,ww,240,()=>open(url))});
 }};
 const video:TextureSection={id:'video',height:3479,paint(c,local){rect(c,0,0,w,3479,ink);sectionHead(c,'04','Video','Cut / Editing & color',pink,'Tua timeline mô phỏng, so sánh màu và mở video gốc qua liên kết dự án.');const pin=clamp(local,560,2640),p=videoManual??clamp((local-560)/2080);let clip=0;starts.forEach((v,i)=>{if(p>=v)clip=i});const shot=SHOTS[clip],v=VIDEOS[clip];
  rect(c,0,pin,w,h,'#121211');mono(c,'● REC · LQK_REEL · DEMO TIMELINE',20,pin+25,10);mono(c,'SEQUENCE 01 · 24 FPS · 2.39:1',w-20,pin+25,10,'rgba(239,233,221,.5)','right');const mx=20,my=pin+42,mw=1000,mh=410;rect(c,mx,my,mw,mh,'#000',8);c.save();c.beginPath();c.rect(mx,my+37,mw,mh-74);c.clip();const clipLocal=clamp((p-starts[clip])/shot.len),scale=1.06+clipLocal*.12,shift=(clip%2?-1:1)*clipLocal*.03*mw,dx=mx-(mw*scale-mw)/2+shift,dy=my+37-((mh-74)*scale-(mh-74))/2;c.globalAlpha=clip>0&&clipLocal<.08?clipLocal/.08:1;c.filter='contrast(1.08) saturate(1.15)';image(c,'shot-'+(clip+1)+'.jpg',dx,dy,mw*scale,(mh-74)*scale);c.save();c.beginPath();c.rect(mx,my+37,mw*videoSplit,mh-74);c.clip();c.filter='saturate(.28) contrast(.62) brightness(1.18) sepia(.15)';image(c,'shot-'+(clip+1)+'.jpg',dx,dy,mw*scale,(mh-74)*scale);c.restore();c.restore();line(c,mx+mw*videoSplit,my+37,mx+mw*videoSplit,my+mh-37,paper,2);rect(c,mx+mw*videoSplit-18,my+mh/2-12,36,24,paper,12);mono(c,'◂ ▸',mx+mw*videoSplit,my+mh/2+4,10,ink,'center');mono(c,'LOG',mx+12,my+60,9,paper);mono(c,'GRADED · REC.709',mx+mw-12,my+60,9,pink,'right');mono(c,shot.project,mx+12,my+20,10);mono(c,shot.label,mx+12,my+mh-10,10);const f=Math.floor(p*60*24),ss=Math.floor(f/24);const time=`00:${String(Math.floor(ss/60)).padStart(2,'0')}:${String(ss%60).padStart(2,'0')}:${String(f%24).padStart(2,'0')}`;mono(c,time,mx+mw-12,my+mh-10,18,pink,'right');add('video-split',mx+mw*videoSplit-26,my+37,52,mh-74,undefined,x=>{videoSplit=clamp((x-mx)/mw,.02,.98)});
  const ix=1040,iw=w-1060;rect(c,ix,my,iw,mh,ink,8,'rgba(239,233,221,.12)');mono(c,`CLIP ${clip+1}/3 · ${v.kind}`,ix+20,my+35,10);t(c,v.name.toUpperCase(),ix+20,my+95,55,pink,'Bricolage Grotesque Variable',800);wrap(c,v.note,ix+20,my+135,iw-40,19,26,'rgba(239,233,221,.85)');mono(c,'EDL · DANH SÁCH CẮT',ix+20,my+245,10);SHOTS.forEach((s,i)=>{line(c,ix+20,my+255+i*28,ix+iw-20,my+255+i*28,'rgba(239,233,221,.1)');mono(c,`00${i+1} ${clip===i?'▶':' '} ${s.label}`,ix+20,my+273+i*28,10,clip===i?pink:'rgba(239,233,221,.5)')});if(v.url){rect(c,ix+20,my+mh-58,iw-40,44,pink,22);t(c,'XEM DỰ ÁN GỐC ↗',ix+iw/2,my+mh-29,17,ink,'Bricolage Grotesque Variable',700,'center');add('video-link',ix+20,my+mh-58,iw-40,44,()=>open(v.url))}
  const tx=48,ty=pin+480,tw=w-88;rect(c,20,pin+468,w-40,190,ink,8,'rgba(239,233,221,.1)');for(let i=0;i<=12;i++){mono(c,i%2===0?`00:${String(i*5).padStart(2,'0')}`:'',tx+i*tw/12,ty+12,8)}mono(c,'V2',tx-4,ty+39,9,undefined,'right');mono(c,'V1',tx-4,ty+75,9,undefined,'right');mono(c,'A1',tx-4,ty+120,9,undefined,'right');mono(c,'A2',tx-4,ty+155,9,undefined,'right');SHOTS.forEach((s,i)=>{const x=tx+starts[i]*tw,sw=s.len*tw;rect(c,x,ty+45,sw-3,42,s.color,3);for(let j=0;j<6;j++){c.save();c.globalAlpha=.7;image(c,'shot-'+(i+1)+'.jpg',x+j*sw/6,ty+47,sw/6,38);c.restore()}mono(c,s.project,x+5,ty+59,8,paper)});rect(c,tx,ty+92,tw,40,'rgba(200,255,46,.15)',2);c.strokeStyle=lime;c.lineWidth=1;c.beginPath();let seed=7;for(let i=0;i<=400;i++){seed=(seed*9301+49297)%233280;const env=.35+.65*Math.abs(Math.sin(i/26))*(i%16<2?1:.7),amp=(seed/233280)*46*env*40/100,x=tx+i*tw/400;if(i===0)c.moveTo(x,ty+112-amp);else c.lineTo(x,ty+112-amp);c.lineTo(x+tw*.12/100,ty+112+amp)}c.stroke();rect(c,tx+tw*.04,ty+21,tw*.12,18,'rgba(239,233,221,.8)',2);rect(c,tx+tw*.4,ty+21,tw*.1,18,'rgba(239,233,221,.8)',2);rect(c,tx+tw*.72,ty+21,tw*.14,18,'rgba(239,233,221,.8)',2);for(let i=0;i<8;i++)rect(c,tx+(i*.12)*tw,ty+140,tw*.035,18,'rgba(91,107,255,.7)',2);line(c,tx+p*tw,ty,tx+p*tw,ty+160,pink,2);add('timeline',tx,ty,tw,165,undefined,x=>{videoManual=clamp((x-tx)/tw,0,.999)});
 }};
 const patch:TextureSection={id:'patchbay',height:794,paint(c){rect(c,0,0,w,794,paper);mono(c,'PATCHBAY · KẾT NỐI ĐỒ HỌA MINH HỌA',40,150,11,'rgba(13,13,12,.6)');t(c,'MỌI KÊNH',40,245,86,ink,'Bricolage Grotesque Variable',800);t(c,'đều',40,330,80,ink,'Fraunces Variable',400,'left',true);t(c,'NỐI',190,330,86,ink,'Bricolage Grotesque Variable',800);t(c,'VỚI NHAU.',40,405,86,ink,'Bricolage Grotesque Variable',800);const a=wires[cable];line(c,40,460,40,555,a[2]===paper?ink:a[2],4);mono(c,jacks[a[0]]+' ⟶ '+jacks[a[1]],57,477,10,'rgba(13,13,12,.5)');wrap(c,a[3],57,510,390,18,25,ink);
  const px=520,py=128,pw=w-560,ph=520;rect(c,px,py,pw,ph,ink,16);const sx=pw/1000,sy=ph/520;c.save();c.translate(px,py);c.scale(sx,sy);CH.forEach((ch,i)=>{rect(c,40+i*260,30,140,460,'#1a1a18',10,'#2a2a27');mono(c,'CH'+ch.no+' '+ch.vi,110+i*260,60,13,ch.color,'center')});const pos=(i:number)=>({x:110+Math.floor(i/3)*260,y:120+(i%3)*130});jacks.forEach((name,i)=>{const p=pos(i),lit=a[0]===i||a[1]===i;c.fillStyle=ink;c.strokeStyle=lit?CH[Math.floor(i/3)].color:'#3a3a36';c.lineWidth=3;c.beginPath();c.arc(p.x,p.y,18,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#000';c.beginPath();c.arc(p.x,p.y,7,0,Math.PI*2);c.fill();t(c,name,p.x,p.y+40,11,lit?paper:'#8a857c','JetBrains Mono Variable',400,'center')});wires.forEach((wire,i)=>{const A=pos(wire[0]),B=pos(wire[1]),mx=(A.x+B.x)/2,my=Math.max(A.y,B.y)+90+Math.abs(A.x-B.x)*.12,dx=patchMouse.x-mx,dy=patchMouse.y-my,pull=Math.max(0,1-Math.hypot(dx,dy)/260),cx=mx+dx*pull*.5+Math.sin(frameTime*1.3+i)*6,cy=my+dy*pull*.5+Math.cos(frameTime*1.1+i*2)*5;c.strokeStyle=wire[2];c.globalAlpha=cable===i?1:.55;c.lineWidth=cable===i?9:6;c.lineCap='round';c.beginPath();c.moveTo(A.x,A.y);c.quadraticCurveTo(cx,cy,B.x,B.y);c.stroke();c.globalAlpha=1;add('cable:'+i,px+(Math.min(A.x,B.x)-5)*sx,py+(Math.min(A.y,B.y)-12+i*7)*sy,Math.max(55,Math.abs(A.x-B.x))*sx,38*sy,()=>{cable=i})});c.restore();mono(c,'RÊ CHUỘT LÊN DÂY ĐỂ ĐỌC TÍN HIỆU',px+pw,py+ph+24,10,'rgba(13,13,12,.5)','right');
 }};
 const contact:TextureSection={id:'contact',height:1348,paint(c){rect(c,0,0,w,1348,ink);mono(c,'— KẾT SÓNG · LIÊN HỆ',40,145,11);t(c,'HÃY TẠO',40,340,190,paper,'Bricolage Grotesque Variable',800);t(c,'TIẾNG ỒN',w-40,500,190,paper,'Bricolage Grotesque Variable',800,'right');t(c,'CÙNG NHAU',40,660,190,paper,'Bricolage Grotesque Variable',800);mono(c,copied?'✓ ĐÃ SAO CHÉP VÀO BỘ NHỚ TẠM':'BẤM ĐỂ SAO CHÉP EMAIL',40,740,11);t(c,'mencan308@gmail.com',40,805,60,paper,'Fraunces Variable',400,'left',true);add('email',40,710,700,110,()=>{void navigator.clipboard?.writeText('mencan308@gmail.com').then(()=>{copied=true;opts.invalidate()}).catch(()=>{});engine.blip(880,.04)});['GITHUB','APEX CHAOS','TIKTOK','SPOTIFY'].forEach((name,i)=>{const x=950+(i%2)*250,y=750+Math.floor(i/2)*60;mono(c,name+'  ↗',x,y,11);line(c,x,y+10,x+220,y+10,'rgba(239,233,221,.15)');add('social:'+i,x,y-25,220,45,()=>open(hrefs[i]))});line(c,40,960,w-40,960,'rgba(239,233,221,.15)');t(c,'LÊ QUỐC KHÁNH',40,1005,24,paper,'Bricolage Grotesque Variable',700);wrap(c,'Âm nhạc, sự kiện, trò chơi và video. Cảm ơn bạn đã ghé thăm.',40,1045,600,22,30,'rgba(239,233,221,.75)');line(c,40,1200,w-40,1200,'rgba(239,233,221,.15)');t(c,'ÂM NHẠC ✦ SỰ KIỆN ✦ TRÒ CHƠI ✦ VIDEO ✦',40-(frameTime*20)%300,1270,70,'rgba(239,233,221,.15)','Bricolage Grotesque Variable',800)}};
 const raw:TextureSection[]=[heroSection,selectedWork,manifesto,band('CH01 · Âm nhạc · Bản thu',lime,ink),music,events,band('CH03 · Trò chơi · Insert coin',ink,blue),games,band('CH04 · Video · 24 khung hình / giây',pink,ink),video,patch,contact];
 let navPressed=-1, patchMouse={x:500,y:300};
 // Regions are local to their section even when two sections share a viewport.
 const sections=raw.map(section=>({...section,paint(c:CanvasRenderingContext2D,top:number,height:number){owner=section.id;section.paint(c,top,height)},pointer:section.pointer??((type:'move'|'down'|'up'|'cancel',x:number,y:number)=>handle(section.id,type,x,y)),visibility:(v:boolean)=>section.visibility?.(v)}));
 const view=createTextureViewport(canvas,sections,opts.reduced);
 function getHit(id:string,x:number,y:number){return [...owned].reverse().find(r=>r.owner===id&&x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)}
 function handle(id:string,type:'move'|'down'|'up'|'cancel',x:number,y:number){
  if(type==='cancel'){pressed=null;drag=null;duel?.clear();return false}
  if(type==='down'){pressed=getHit(id,x,y)??null;drag=pressed?.drag?pressed:null;if(pressed?.id.startsWith('duel-key:'))duel?.input(pressed.id.slice(9),true);if(drag)drag.drag?.(x,y);return !!pressed}
  if(type==='move'){if(drag)drag.drag?.(x,y);else {
    if(id==='patchbay') {
      const sx=(w-560)/1000,sy=1;patchMouse={x:(x-520)/sx,y:(y-128)/sy};let nearest=-1,best=14;
      const pos=(i:number)=>({x:110+Math.floor(i/3)*260,y:120+(i%3)*130});
      wires.forEach((wire,i)=>{const A=pos(wire[0]),B=pos(wire[1]),mx=(A.x+B.x)/2,my=Math.max(A.y,B.y)+90+Math.abs(A.x-B.x)*.12,dx=patchMouse.x-mx,dy=patchMouse.y-my,pull=Math.max(0,1-Math.hypot(dx,dy)/260),cx=mx+dx*pull*.5+Math.sin(frameTime*1.3+i)*6,cy=my+dy*pull*.5+Math.cos(frameTime*1.1+i*2)*5;for(let j=0;j<=32;j++){const p=j/32,q=1-p,xx=q*q*A.x+2*q*p*cx+p*p*B.x,yy=q*q*A.y+2*q*p*cy+p*p*B.y,d=Math.hypot(patchMouse.x-xx,patchMouse.y-yy);if(d<best){nearest=i;best=d}}});if(nearest>=0)cable=nearest;
    }
    else {const r=getHit(id,x,y);if(r?.id.startsWith('cable:'))cable=Number(r.id.slice(6))}
   }return !!drag}
  if(type==='up'){if(pressed?.id.startsWith('duel-key:'))duel?.input(pressed.id.slice(9),false);const r=getHit(id,x,y);if(!drag&&pressed&&r?.id===pressed.id)pressed.action?.();drag=null;pressed=null;return !!r}
  return false;
 }
 // Replace the shared hit accumulator's push operation without altering any
 // section geometry; each paint rebuilds a fresh, screen-local hit map.
 function paint(now:number) {
  if(disposed)return;
  frameTime=now/1000;owned=[];
  // Regions are collected as each section paints; associate them immediately.
  view.paint();
  // Original fixed film grain composited directly into the screen texture.
  if(grain.complete&&grain.naturalWidth){const nc=canvas.getContext('2d')!,pattern=nc.createPattern(grain,'repeat');if(pattern){nc.save();nc.globalAlpha=.09;nc.fillStyle=pattern;nc.fillRect(0,0,w,h);nc.restore()}}
  {const nc=canvas.getContext('2d')!,onHero=view.getState().scroll<h*.5,x=onHero?w/2-300:w-630,y=onHero?h-56:42;nc.save();if(!onHero)rect(nc,x-16,13,615,45,'rgba(13,13,12,.88)',22);nc.globalCompositeOperation=onHero?'difference':'source-over';CH.forEach((ch,i)=>{const xx=x+i*150;t(nc,ch.vi.toUpperCase(),xx,y,14,'rgba(255,255,255,.9)','Bricolage Grotesque Variable',700);if(onHero)rect(nc,xx,y+9,125,3,'rgba(255,255,255,.4)')});nc.restore()}

 }
 function onPointer(type:'move'|'down'|'up'|'cancel',u:number,v:number){
  if(disposed)return false;
  const x=clamp(u)*w,y=clamp(1-v)*h;
  const navAt=()=>{const onHero=view.getState().scroll<h*.5, left=onHero?w/2-304:w-634;if(onHero?(y<h-70||y>h-25):(y<13||y>58))return -1;const i=Math.floor((x-left)/150);return i>=0&&i<4?i:-1};
  if(type==='cancel'){navPressed=-1;view.cancel();return false}
  if(type==='down'){const n=navAt();if(n>=0){navPressed=n;return true}return view.down(x,y)}
  if(type==='move'){if(navPressed<0)view.move(x,y);return false}
  if(navPressed>=0){const n=navPressed;navPressed=-1;if(navAt()===n)view.go(CH[n].id);return true}
  view.up(x,y);return false;
 }
 function wheel(delta:number){if(disposed)return;videoManual=null;view.wheel(delta)}
 function tick(now:number){if(disposed||!active){last=now;return false}const dt=last?Math.min(.05,Math.max(0,(now-last)/1000)):1/60;last=now;const scrolling=view.tick(dt),playing=!!(duel&&gameInView&&hasFocus);(window as Window & {__orbitaHeroesDuelActive?:boolean}).__orbitaHeroesDuelActive=playing;if(playing)duel!.step(dt);return scrolling||playing}
 function key(code:string,down:boolean){if(disposed||!active)return false;const codes=['KeyW','KeyA','KeyS','KeyD','KeyJ','KeyK','ShiftLeft','Space','KeyF','KeyR'];if(duel&&gameInView&&hasFocus&&codes.includes(code)){duel.input(code,down);return true}if(!down)return false;if(code==='ArrowDown'||code==='PageDown'){wheel(h*(code==='PageDown'?.8:.16));return true}if(code==='ArrowUp'||code==='PageUp'){wheel(-h*(code==='PageUp'?.8:.16));return true}if(code==='Home'){view.go('hero');return true}if(code==='End'){view.go('contact');return true}return false}
 function pause(){navPressed=-1;view.cancel();clearDuel();recordingPlayer.pause();if(engine.playing)engine.stop();if(engine.ctx){const context=engine.ctx;engine.ctx=null;void context.close().catch(()=>{})}}
 function focus(on:boolean){active=on;if(!on)pause();last=0}
 function setFocused(on:boolean){hasFocus=on;if(!on)pause()}
 function fontsReady(){if(!disposed)hero.resize(w,h)}
 function dispose(){if(disposed)return;focus(false);disposed=true;unstep();unstate();unrecord();unprogress();recordingPlayer.dispose();grain.onload=null;view.dispose();hero.dispose();for(const im of images.values())im.onload=null;images.clear();duelGeneration++;duel?.dispose();duel=null;for(const c of [layer,mapCanvas,spectrumCanvas,clipCanvas]){c.width=0;c.height=0}if(engine.ctx){const context=engine.ctx;engine.ctx=null;void context.close().catch(()=>{})}}
 function command(name:string,value?:string|number|boolean){
  if(disposed)return;
  if(name==='project' && PROJECT_ORDER.includes(String(value))){chooseProject(String(value))}
  if(name==='project-detail'){projectDetails=!projectDetails;view.go('selected-work',PROJECT_ORDER.indexOf(projectId)*projectStep,true)}
  if(name==='fader'){const [index,amount]=String(value).split(':').map(Number);if(index>=0&&index<4&&Number.isFinite(amount))hero.faders[index]=clamp(amount)}
  if(name==='track'){const i=Number(value);if(i>=0&&i<TRACKS.length){recordingPlayer.dispose();selected=i;engine.load(TRACKS[i].song);const src=TRACKS[i].recording;if(src)recordingPlayer.play(src)}}
  if(name==='toggle-audio'){const src=TRACKS[selected].recording;if(src){if(recordingPlayer.playing)recordingPlayer.pause();else recordingPlayer.play(src)}}
  if(name==='seek'){const src=TRACKS[selected].recording;const n=Number(value);if(src&&Number.isFinite(n))recordingPlayer.seek(src,clamp(n/64,0,.999))}
  if(name==='game-start'){view.go('games',500,true);void startDuel()}
  if(name==='game-key'){const [code,down]=String(value).split(':');duel?.input(code,down==='1')}
  if(name==='game-clear')duel?.clear();
  if(name==='game-select'){const [kind,step]=String(value).split(':');if(['hero','foe','level'].includes(kind))chooseDuel(kind as 'hero'|'foe'|'level',Number(step)||1)}
  if(name==='game-apply')applyDuel();
  if(name==='game-sound'&&duel){duelSound=!duelSound;if(duelSound){recordingPlayer.pause();if(engine.playing)engine.stop()}duel?.sound(duelSound)}
  if(name==='video-split'&&Number.isFinite(Number(value)))videoSplit=clamp(Number(value),.02,.98);
  if(name==='video-time'&&Number.isFinite(Number(value)))videoManual=clamp(Number(value),0,.999);
  opts.invalidate();
 }
 // Keep these references local and inspectable in the opt-in browser probe.
 return {paint,tick,wheel,pointer:onPointer,key,focus,setFocused,pause,fontsReady,command,dispose,go:(id:string)=>view.go(id),state:()=>({ ...view.getState(),projectId,projectDetails,selected,step,duelStatus,duel:duel?.state()??null,duelDraft:duel?{hero:duel.roster[duelHero].name,foe:duel.roster[duelFoe].name,level:duel.levels[duelLevel]}:null,cue,videoManual,videoSplit,cable,playing:engine.playing,recording:recordingPlayer.status,recordingPath:recordingPlayer.path,recordingTime:recordingPlayer.time,recordingDuration:recordingPlayer.duration,faders:[...hero.faders],pattern:TRACKS[selected].song.pattern}),regions:()=>owned.map(({id,x,y,w,h,owner})=>({id,x,y,w,h,owner}))};
}
