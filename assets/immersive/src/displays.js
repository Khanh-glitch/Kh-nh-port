import * as THREE from 'three';
import {createExhibition} from 'ship/exhibition';

// The portfolio is native HTML on the physical screen planes. Only the canopy
// journey instrument uses a small, dirty-only canvas; no animated gallery maps.
export function createDisplays(renderer){
 const exhibition=createExhibition(),displays=new Map(),retired=new Set();
 const journey={progress:0,ready:false,stage:'Đang mở không gian'};
 let disposed=false,lastUpdate=0,shown=-1,shownStage='';
 const receive=e=>{if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='ORBITA_SPACE_READY')return;const p=Number(e.data.progress);if(!Number.isFinite(p))return;journey.ready=e.data.ready===true;journey.progress=journey.ready?100:Math.min(99,Math.max(journey.progress,Math.max(0,p)));journey.stage=typeof e.data.stage==='string'?e.data.stage:journey.stage;};
 window.addEventListener('message',receive);
 function text(c,value,x,y,size,color='#fff8eb',weight=500){c.fillStyle=color;c.font=`${weight} ${size}px "Segoe UI",sans-serif`;c.fillText(value,x,y);}
 function paint(d){
  const {c,canvas,index}=d,w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.fillStyle=index===2?'#e9e4d8':'#101916';c.fillRect(0,0,w,h);
  if(index===5){
   text(c,'ĐẢO ORBITA',38,64,37,'#d3e7b8',750);
   const km=(12*(1-journey.progress/100)).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
   text(c,km,28,239,178,'#fff8eb',750);text(c,'km',610,233,52,'#d5dfd9');text(c,`${Math.floor(journey.progress)}%`,824,223,67,'#d3e7b8',650);
   text(c,journey.ready?'SẴN SÀNG ĐÓN BẠN':journey.stage.toUpperCase(),38,320,31);
   c.fillStyle='#34433c';c.fillRect(38,354,948,12);c.fillStyle='#d3e7b8';c.fillRect(38,354,948*journey.progress/100,12);
   text(c,'KHOẢNG CÁCH HÀNH TRÌNH',38,410,22,'#bdcbc3');
  }else if(index===1){text(c,'K',62,182,174,'#e9e4d8',750);}
  else if(index===6){text(c,'ORBITA',32,78,50,'#e9e4d8',650);for(const [i,s] of ['XEM.','NGHE.','CHƠI.'].entries())text(c,s,32,185+i*104,66,'#d3e7b8',600);}
  else{ // Quiet boot plates during assembly, then the exact same surfaces go live.
   const labels=index===0?['LÊ QUỐC KHÁNH','Creative Producer · Interactive Creator']:index===2?['IDENTITY','LÊ QUỐC KHÁNH']:['EXPLORE','Sáu lĩnh vực · 19 tác phẩm'];
   text(c,labels[0],30,110,index===0?57:40,index===2?'#1c2923':'#e9e4d8',650);text(c,labels[1],30,175,index===0?25:22,index===2?'#42534b':'#c7d0c5');
  }
  d.texture.needsUpdate=true;
 }
 function attach(screen){
  if(screen.index===4||displays.has(screen.index))return false;
  const index=screen.index,canvas=document.createElement('canvas'),[w,h]=index===5?[1024,448]:index===1?[256,256]:index===0?[768,365]:[512,index===6?512:379];canvas.width=w;canvas.height=h;
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=true;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  const old=screen.mesh.material.map;if(old)retired.add(old);
  const d={index,canvas,c:canvas.getContext('2d'),texture};displays.set(index,d);screen.mesh.material.map=texture;screen.mesh.material.toneMapped=false;screen.base.setRGB(1,1,1);
  if(index===5){screen.mesh.material.opacity=1;screen.mesh.material.depthWrite=false;}
  screen.mesh.material.needsUpdate=true;paint(d);exhibition.attach(screen);return true;
 }
 function update(now){if(disposed||now-lastUpdate<200)return;lastUpdate=now;const d=displays.get(5);if(d&&(shown!==Math.floor(journey.progress)||shownStage!==journey.stage)){paint(d);shown=Math.floor(journey.progress);shownStage=journey.stage;}}
 function dispose(){disposed=true;window.removeEventListener('message',receive);exhibition.dispose();for(const t of retired)t.dispose();retired.clear();}
 return {prepare:exhibition.prepare,attach,update,project:exhibition.project,park:exhibition.park,dispose};
}
