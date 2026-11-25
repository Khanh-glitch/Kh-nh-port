/** Canvas port of Hero.tsx and ChannelNav.tsx. Host owns focus, scheduling and
 * navigation; this renderer owns no DOM overlay, listener or animation loop. */
import { createHeroRenderer } from './heroRenderer';
import { CH } from '../data';

type Region = { id: string; x: number; y: number; w: number; h: number };
const ink = '#0d0d0c', paper = '#efe9dd';
const labels = ['Sóng', 'Lệch màu', 'Glitch', 'Bóng mờ'];
const clamp = (x: number) => Math.max(0, Math.min(1, x));

export function createHeroSurface(target: HTMLCanvasElement, onNavigate: (id: string) => void, showNav = true) {
  const context = target.getContext('2d');
  if (!context) throw new Error('Hero surface needs a 2D canvas');
  const ctx: CanvasRenderingContext2D = context;
  const layer = document.createElement('canvas');
  const hero = createHeroRenderer(layer);
  const faders = [0.35, 0.3, 0.12, 0.25];
  let w = 0, h = 0, lastPaint = 0, drag = -1, pressed = '', disposed = false;
  let regions: Region[] = [];
  function resize(width: number, height: number) {
    if (disposed || !width || !height) return;
    w = width; h = height;
    hero.resize(width, height, Math.min(1, Math.sqrt(500000 / (width * height))));
  }
  const font = (size: number, family = 'JetBrains Mono Variable', weight = 400, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "${family}"`;
  const text = (s: string, x: number, y: number, size: number, color = paper, family = 'JetBrains Mono Variable', weight = 400, align: CanvasTextAlign = 'left', italic = false) => {
    ctx.font = font(size, family, weight, italic); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
  };
  const hit = (x: number, y: number) => [...regions].reverse().find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  function paint(now: number, reduced: boolean, velocity = 0) {
    if (disposed || !w || !h) return;
    const delta = lastPaint ? Math.min(.1, Math.max(0, (now - lastPaint) / 1000)) : 1 / 60; lastPaint = now;
    hero.draw({faders, intro:{v:0,reveal:1}, velocity, reduced, sliceHeight:20, crop:true, fast:true, delta});
    ctx.save(); ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(layer, 0, 0, w, h);
    regions = [];
    // The positions and typography follow the desktop Hero.tsx at screen size.
    text('LÊ QUỐC KHÁNH', 24, 33, 11); text('●', 127, 33, 11, '#c8ff2e'); text('STUDIO', 139, 33, 11);
    text('GAME DESIGN · SẢN XUẤT SỰ KIỆN',24, 51, 11,'rgba(239,233,221,.75)');
    text('SEN VIỆT · NHÂN SỰ THEO DỰ ÁN',24, 69, 10,'rgba(239,233,221,.65)');
    text('●  ON AIR · SÀI GÒN',w/2+71,33,11,'rgba(239,233,221,.6)','JetBrains Mono Variable',400,'center');
    text(new Date(now).toLocaleTimeString('vi-VN',{hour12:false,timeZone:'Asia/Ho_Chi_Minh'}),w/2+71,51,11,paper,'JetBrains Mono Variable',400,'center');
    ctx.strokeStyle='rgba(239,233,221,.3)';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(w-131,24,107,34,17);ctx.stroke();
    text('LIÊN HỆ ↗',w-77,46,11,paper,'JetBrains Mono Variable',400,'center');
    regions.push({id:'contact',x:w-131,y:24,w:107,h:34});
    ctx.strokeStyle='rgba(239,233,221,.45)';ctx.beginPath();ctx.roundRect(w-505,24,152,34,17);ctx.stroke();text('CHƠI GAME ↗',w-429,46,11,paper,'JetBrains Mono Variable',700,'center');
    regions.push({id:'nav:game-preview',x:w-505,y:24,w:152,h:34});
    ctx.fillStyle='#c8ff2e';ctx.beginPath();ctx.roundRect(w-340,24,190,34,17);ctx.fill();text('DỰ ÁN TIÊU BIỂU ↗',w-245,46,11,ink,'JetBrains Mono Variable',700,'center');
    regions.push({id:'nav:selected-work',x:w-340,y:24,w:190,h:34});
    ctx.fillStyle='rgba(13,13,12,.92)';ctx.strokeStyle='rgba(239,233,221,.15)';ctx.beginPath();ctx.roundRect(16,h-220,440,204,12);ctx.fill();ctx.stroke();
    text('một người,',24,h-171,48,paper,'Fraunces Variable',400,'left',true);
    text('bốn tần số.',24,h-121,48,paper,'Fraunces Variable',400,'left',true);
    const lines=['Thiết kế game · Điều phối sân khấu.', 'Từ ý tưởng, con người và thử nghiệm', 'đến trải nghiệm thực tế.'];
    lines.forEach((line,i)=>text(line,24,h-82+i*23,18,'rgba(239,233,221,.8)','Bricolage Grotesque Variable'));
    const boxX=w-232,boxY=h-281,boxW=208,boxH=241;
    ctx.fillStyle='rgba(13,13,12,.78)';ctx.strokeStyle='rgba(239,233,221,.15)';ctx.beginPath();ctx.roundRect(boxX,boxY,boxW,boxH,12);ctx.fill();ctx.stroke();
    text('KÉO FADER ĐỂ PHỐI CHỮ ↓',w-24,boxY-10,9,'rgba(239,233,221,.5)','JetBrains Mono Variable',400,'right');
    CH.forEach((ch,i)=>{
      const cx=boxX+33+i*47, top=boxY+45, height=144, value=faders[i];
      text(String(Math.round(value*100)).padStart(2,'0'),cx,boxY+23,9,'rgba(239,233,221,.6)','JetBrains Mono Variable',400,'center');
      ctx.fillStyle='rgba(239,233,221,.15)';ctx.fillRect(cx-1,top,2,height);ctx.fillStyle=ch.color;ctx.fillRect(cx-1,top+height*(1-value),2,height*value);
      ctx.fillStyle='rgba(239,233,221,.3)';for(let j=0;j<9;j++)ctx.fillRect(cx-16,top+j*height/8,6,1);
      ctx.fillStyle=ch.color;ctx.strokeStyle=ink;ctx.beginPath();ctx.roundRect(cx-16,top+height*(1-value)-6,32,12,3);ctx.fill();ctx.stroke();ctx.fillStyle='rgba(13,13,12,.6)';ctx.fillRect(cx-8,top+height*(1-value),16,1);
      text(ch.no,cx,boxY+210,9,ch.color,'JetBrains Mono Variable',400,'center');
      text(labels[i].toUpperCase(),cx,boxY+225,8,'rgba(239,233,221,.4)','JetBrains Mono Variable',400,'center');
      regions.push({id:'fader:'+i,x:cx-20,y:top-8,w:40,h:height+16});
      regions.push({id:'nav:'+ch.id,x:cx-21,y:boxY+194,w:42,h:35});
    });
    // Fixed channel navigation in ChannelNav.tsx is part of the same screen.
    if(showNav) {
    const nx=w/2-200, ny=h-55;
    CH.forEach((ch,i)=>{const x=nx+i*104;text(`CH${ch.no} ${ch.vi.toUpperCase()}`,x,ny,10,'rgba(255,255,255,.5)');ctx.fillStyle='rgba(255,255,255,.3)';ctx.fillRect(x,ny+8,80,3);regions.push({id:'nav:'+ch.id,x:x-4,y:ny-14,w:92,h:32});});
    text('000%',w/2,h-27,9,'rgba(255,255,255,.6)','JetBrains Mono Variable',400,'center');
    }
    ctx.restore();
  }
  function pointer(x: number,y: number) {
    if (disposed || !w || !h) return null;
    hero.move(clamp(x / w),clamp(y / h));
    if (drag >= 0) {
      const r=regions.find(r=>r.id==='fader:'+drag);
      if(r) faders[drag]=1-clamp((y-(r.y+8))/(r.h-16));
    }
    return hit(x,y)?.id ?? null;
  }
  function down(x: number,y: number) {
    const region=hit(x,y); pressed = region?.id ?? ''; if (!region) return false;
    if(region.id.startsWith('fader:')){ drag=Number(region.id.slice(6)); pointer(x,y); return true; }
    return region.id.startsWith('nav:') || region.id==='contact';
  }
  function up(x: number,y: number) {
    if (drag>=0) {pointer(x,y);drag=-1;pressed='';return true;}
    const id=hit(x,y)?.id;
    if (!id || id !== pressed) {pressed='';return false;}
    pressed='';
    if(id?.startsWith('nav:')){onNavigate(id.slice(4));return true;}
    if(id==='contact'){onNavigate('contact');return true;}
    return false;
  }
  function cancel() { drag=-1; pressed=''; }
  function dispose() {if(disposed)return;disposed=true;hero.dispose();layer.width=0;layer.height=0;regions=[];drag=-1;pressed='';}
  return { resize,paint,pointer,down,up,cancel,dispose, faders, getRegions:()=>regions.map(r=>({...r})) };
}
