import * as THREE from 'three';
import {voice} from './voice.js';
import {say} from './deck-locale.js';
import {quadBounds,guideRoute,quadCornersPath} from './cabin-guide-anchors.js';

// One compact legend for the EXISTING controls. All fourteen keys remain.
// The existing ship frame supplies projection; no additional render loop.
const SEEN='menniverse.orientation.v7',NS='http://www.w3.org/2000/svg';
const groups=[
 {id:'profile',cap:'01',names:['Hồ sơ','Profile'],actions:[2],tone:'#7df3d2'},
 {id:'work',cap:'02',names:['Tác phẩm','Work'],actions:[0],tone:'#82d8ff'},
 {id:'details',cap:'03',names:['Chi tiết','Details'],actions:[3],tone:'#d8b6ff'},
 {id:'browse',cap:'‹ ›',names:['Đổi tác phẩm','Browse works'],actions:['previous','next'],tone:'#e5f3fa'},
 {id:'island',cap:'ĐẢO',names:['Khởi hành','Explore'],actions:['island'],tone:'#ffd27d'},
];
export function createCabinTour(scene,keys=[]){
 let active=false,ready=false,dead=false,leaving=false,autoChecked=false,startedAt=0,lastLayout='',selected=null,refresh=()=>{},returnFocus=null;
 const point=new THREE.Vector3(),nodes=[];
 const host=document.createElement('div');host.className='co-orientation';host.hidden=true;
 host.innerHTML=`<svg class="co-shade" aria-hidden="true"><defs><mask id="co-cutout"><rect width="100%" height="100%" fill="white"/><g class="co-holes"/></mask></defs><rect width="100%" height="100%" fill="#010912" fill-opacity=".62" mask="url(#co-cutout)"/><g class="co-links"/><g class="co-rims"/></svg><section class="co-card" role="region"><svg class="co-seal" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="25"/><circle cx="28" cy="28" r="19" stroke-dasharray="2 5"/><path d="M28 9v7m0 24v7M9 28h7m24 0h7M20 35l8-17 8 17-8-5z"/><circle class="co-core" cx="28" cy="28" r="3"/></svg><div class="co-guide-copy"><p id="co-body"></p><div class="co-legend"></div></div><button class="co-skip" type="button"></button></section>`;
 const launcher=document.createElement('button');launcher.type='button';launcher.className='co-launcher';launcher.hidden=true;launcher.onclick=()=>request();
 const style=document.createElement('style');style.textContent=`
 .co-launcher[hidden],.co-orientation[hidden]{display:none!important}.co-orientation{position:fixed;inset:0;z-index:120;pointer-events:none;font-family:Manrope,system-ui,sans-serif;color:#eafaff}
 .co-launcher{position:fixed;top:max(16px,env(safe-area-inset-top));right:max(16px,env(safe-area-inset-right));z-index:70;min-height:44px;padding:10px 15px;border:1px solid #8fdde86b;border-radius:6px;background:#081a24ed;color:#d8f5fb;font:600 13px/1.3 Manrope,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 20px #0005}
 .co-shade{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
 .co-card{position:absolute;box-sizing:border-box;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;align-items:center;gap:16px;width:max-content;max-width:calc(100vw - 24px);padding:12px 12px 12px 16px;border:1px solid #8fdde85c;border-radius:8px;background:#081a24f5;box-shadow:0 8px 32px #0005;pointer-events:auto}
 .co-guide-copy{min-width:0}.co-card p{margin:0 0 6px;font-size:12px;line-height:1.4;color:#b7d0d9}.co-legend{display:grid;grid-template-columns:repeat(5,max-content);gap:6px}
 .co-orientation button{cursor:pointer;font:600 13px/1.3 Manrope,system-ui,sans-serif;min-height:44px;touch-action:manipulation}.co-orientation button:focus-visible,.co-launcher:focus-visible{outline:2px solid white;outline-offset:3px}
 .co-key-legend{display:flex;align-items:center;gap:7px;padding:6px 9px;border:1px solid transparent;border-radius:4px;background:none;color:#d3e8ec;white-space:nowrap}.co-key-legend kbd{font:700 12px/1.2 monospace;color:var(--tone);border:1px solid color-mix(in srgb,var(--tone) 50%,transparent);background:color-mix(in srgb,var(--tone) 8%,transparent);border-radius:3px;padding:5px;min-width:20px;text-align:center}
 .co-key-legend:hover,.co-key-legend[aria-pressed=true]{border-color:var(--tone);background:#142f3b}.co-skip{flex:none;border:1px solid #8fdde84d;padding:9px 12px;background:#142b36;color:#d3f3fa;border-radius:4px}.co-rims rect{fill:none;stroke-width:1.5;filter:drop-shadow(0 0 4px #79dfffa0)}
 @media(max-width:900px){.co-legend{grid-template-columns:repeat(3,max-content)}.co-key-legend{padding:3px 7px}}
 @media(max-width:760px),(pointer:coarse) and (max-width:1024px){.co-card{bottom:max(86px,calc(env(safe-area-inset-bottom) + 74px));gap:8px;padding:10px;align-items:flex-start;width:min(400px,calc(100vw - 24px))}.co-card p{font-size:11px}.co-legend{display:flex;flex-wrap:wrap;gap:2px}.co-key-legend{box-sizing:border-box;flex:1 0 calc(50% - 4px)}.co-key-legend:nth-child(-n+3){flex-basis:calc(33.333% - 4px)}.co-key-legend{font-size:11px;gap:4px;padding:2px 4px}.co-key-legend kbd{font-size:11px;padding:4px;min-width:16px}.co-skip{position:absolute;right:8px;top:4px;border:0;background:none;font-size:11px!important;min-height:30px!important;padding:4px}.co-card p{padding-right:44px;margin-bottom:7px}}
 @media(max-height:640px) and (min-width:761px){.co-card{top:16px;bottom:auto}}
 @media(prefers-reduced-motion:no-preference){.co-orientation{animation:co-in .22s ease-out}@keyframes co-in{from{opacity:0}to{opacity:1}}}

 /* Flight-deck glass: visual controls first, copy second. No opaque text board. */
 .co-launcher{border-radius:22px;background:linear-gradient(135deg,#182d3be8,#07111be8);border-color:#a9e5f047;box-shadow:inset 0 1px 0 #e4faff1c,0 5px 24px #0006;backdrop-filter:blur(16px)}
 .co-card{gap:14px;padding:14px 16px;background:radial-gradient(ellipse at 15% 0,#183f4b99,transparent 65%),linear-gradient(140deg,#0a1723f2,#080c17ed);border-color:#b2e9f03d;border-radius:18px;box-shadow:inset 0 1px 0 #e7faff1a,0 20px 70px #0009,0 0 50px #4fd8f00b;backdrop-filter:blur(22px) saturate(1.3)}
 .co-card::before,.co-card::after{content:'';position:absolute;pointer-events:none;height:1px;left:32px;right:32px;top:0;background:linear-gradient(90deg,transparent,#c0f5ff99,transparent)}
 .co-card::after{top:auto;bottom:0;opacity:.3;left:22%;right:22%}
 .co-seal{width:50px;height:50px;flex:none;fill:none;stroke:#a2dfe5;stroke-width:1;opacity:.8}.co-core{fill:#b7efff;stroke:none}
 .co-card p{letter-spacing:.025em;color:#b4cad1;margin-bottom:9px}.co-legend{gap:5px}
 .co-key-legend{position:relative;display:grid;grid-template-columns:26px auto;grid-template-rows:23px 18px;column-gap:9px;row-gap:0;padding:7px 10px;border-radius:9px;border:1px solid #b8e8ff12;background:linear-gradient(145deg,#d4f4ff07,#d4f4ff00);transition:border-color .18s,background .18s,transform .18s}
 .co-key-legend>svg{grid-row:1/3;width:25px;height:25px;align-self:center;fill:none;stroke:var(--tone);stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--tone) 25%,transparent))}
 .co-key-legend kbd{grid-column:2;grid-row:1;justify-self:start;padding:0;border:0;background:none;min-width:0;font-size:11px;letter-spacing:.12em}
 .co-key-legend .co-name{grid-column:2;grid-row:2;font-size:11px;letter-spacing:.015em;color:#baceD9}
 .co-key-legend:hover,.co-key-legend[aria-pressed=true]{background:linear-gradient(125deg,color-mix(in srgb,var(--tone) 13%,#07111b),#09131f);border-color:color-mix(in srgb,var(--tone) 55%,transparent);box-shadow:inset 0 0 16px color-mix(in srgb,var(--tone) 5%,transparent),0 0 16px color-mix(in srgb,var(--tone) 6%,transparent)}
 .co-key-legend[aria-pressed=true]::after{content:'';position:absolute;bottom:0;left:30%;right:30%;height:2px;background:var(--tone);box-shadow:0 0 12px var(--tone)}
 .co-skip{border-radius:20px;background:#c4f1ff09;border-color:#c4f1ff30;font-size:12px!important}.co-skip:hover{background:#c4f1ff19}
 .co-rims .co-corners{fill:none;stroke-width:1.3;filter:drop-shadow(0 0 4px #79dfffa0)}.co-rims .co-pip{stroke-width:1;fill:#09121d;filter:drop-shadow(0 0 5px currentColor)}
 .co-links path{fill:none;stroke-width:1;stroke-dasharray:3 5;opacity:.48}.co-links circle{stroke:none}
 @media(min-width:761px) and (min-height:481px){.co-card{bottom:max(25px,env(safe-area-inset-bottom))}}
 @media(max-width:900px){.co-seal{width:38px;height:38px}.co-card{gap:10px}.co-key-legend{padding:5px 7px}}
 @media(max-width:760px),(pointer:coarse) and (max-width:1024px){.co-seal{display:none}.co-card{padding:12px;border-radius:15px}.co-key-legend{display:grid;grid-template-columns:23px auto;grid-template-rows:20px 17px;padding:4px 5px;column-gap:5px;flex:1 0 calc(50% - 4px)}.co-key-legend:nth-child(-n+3){flex-basis:calc(33.333% - 4px)}.co-key-legend>svg{width:21px;height:21px}.co-key-legend .co-name{font-size:10px}.co-card p{font-size:10px}.co-skip{border-radius:0;background:none!important}.co-key-legend kbd{font-size:10px}}
 @media(max-height:640px) and (min-width:761px){.co-card{top:16px;bottom:auto}}
 @media(prefers-reduced-motion:no-preference){.co-seal{animation:co-calibrate 1s ease-out both}.co-key-legend{animation:co-key-in .5s both}.co-key-legend:nth-child(2){animation-delay:.06s}.co-key-legend:nth-child(3){animation-delay:.12s}.co-key-legend:nth-child(4){animation-delay:.18s}.co-key-legend:nth-child(5){animation-delay:.24s}.co-pip{animation:co-signal 1.4s ease-out 2}@keyframes co-calibrate{from{opacity:0;transform:rotate(-70deg) scale(.8)}to{opacity:.8;transform:none}}@keyframes co-key-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes co-signal{0%{stroke-width:1;opacity:1}60%{stroke-width:3;opacity:.4}100%{stroke-width:1;opacity:1}}}
 `;
 document.head.append(style);document.body.append(host,launcher);
 const $=s=>host.querySelector(s),buttons=[];
 const icons={profile:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21v-3c0-3 3-5 8-5s8 2 8 5v3M8 21h8',work:'M3 7h18v13H3zM8 7V4h8v3M3 12l9 3 9-3M10 14v3h4v-3',details:'M6 2h9l4 4v16H6zM14 2v5h5M9 11h7m-7 4h7m-7 4h4',browse:'M8 5l-6 7 6 7m8-14 6 7-6 7M10 12h4',island:'M12 2 4 21l8-5 8 5zM12 16V8'};
 const links=document.createElementNS(NS,'g');$('.co-links').append(links);
 const chosenActions=()=>selected?groups.find(g=>g.id===selected).actions:groups.flatMap(g=>g.actions);
 function select(id){selected=id;lastLayout='';emit();refresh();}
 function focusStep(id){
  select(id);
  const target={profile:2,work:0,details:3,browse:0,island:'dock'}[id];
  window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:target}));
 }

 for(const group of groups){
  const button=document.createElement('button');button.type='button';button.className='co-key-legend';button.dataset.guide=group.id;button.style.setProperty('--tone',group.tone);
  // Legend controls locate matching REAL keys; they never replace or activate them.
  button.onpointerenter=()=>select(group.id);button.onpointerleave=()=>{} ;
  button.onfocus=()=>select(group.id);button.onblur=()=>{};button.onclick=()=>focusStep(group.id);
  $('.co-legend').append(button);buttons.push(button);
 }
 function paint(){
  launcher.textContent=say('?  Hướng dẫn','?  Guide');launcher.title=say('Mở lại hướng dẫn · H','Replay guide · H');
  $('.co-card').setAttribute('aria-label',say('Hướng dẫn các nút','Button guide'));$('#co-body').textContent=say('Chọn một bước để nhìn gần màn thật. Nút BA MÀN trên khung máy giúp trở lại toàn cảnh.','Choose a step to focus the real display. Use the physical BA MÀN key on the bezel to return.');
  groups.forEach((g,i)=>{const name=say(...g.names),cap=document.createElement('kbd');cap.textContent=g.cap==='ĐẢO'?say('ĐẢO','ISLAND'):g.cap;const icon=document.createElementNS(NS,'svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const path=document.createElementNS(NS,'path');path.setAttribute('d',icons[g.id]);icon.append(path);const label=document.createElement('span');label.className='co-name';label.textContent=' '+name;buttons[i].replaceChildren(icon,cap,label);buttons[i].title=say('Tìm nút: ','Locate control: ')+name;buttons[i].setAttribute('aria-label',buttons[i].textContent);});
  $('.co-skip').textContent=say('Đã rõ','Got it');$('.co-skip').title=say('Đóng hướng dẫn · Esc','Dismiss guide · Esc');lastLayout='';refresh();
 }
 function emit(){
  launcher.setAttribute('aria-expanded',String(active));buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(active&&groups[i].id===selected)));
  window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:active?chosenActions():[]}));
  if(window.__orbitaProbe)window.__orbitaKeyTour={active,total:1,group:selected,worldSpace:true,automatic:true,nonModal:true,actualButtons:true};
 }
 function seen(){try{return localStorage.getItem(SEEN)==='done'}catch{return false}}
 function stop(restore=true){if(!active)return;active=false;host.hidden=true;try{localStorage.setItem(SEEN,'done')}catch{}emit();if(restore&&host.contains(document.activeElement)&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true});}
 function request(automatic=false){
  if(dead||!ready||leaving)return;if(active){stop();return;}
  if(document.querySelector('.sd-stage[data-mode="media"],.sd-stage[data-mode="info"],.sx-music[data-playing="true"],.sd-photo-view'))return;
  const view=document.querySelector('.hx9-spatial-deck')?.dataset.view;
  if(view!=='dock'&&view!=='all'&&!matchMedia('(max-width:760px),(pointer:coarse) and (max-width:1024px)').matches){if(automatic)return;window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'}));}
  voice.request('cockpit-controls',{priority:50,ttl:45000,repeat:!automatic});
  returnFocus=document.activeElement;selected=null;active=true;host.hidden=false;paint();emit();
 }
 $('.co-skip').onclick=()=>stop();
 const pointer=e=>{if(active&&e.target?.closest?.('.hx9-spatial-panel,.sd-touch-dock'))stop(false)};
 const key=e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target?.closest?.('input,textarea,select,iframe,video,[contenteditable=true]'))return;
  if(e.code==='KeyH'){e.preventDefault();e.stopImmediatePropagation();request();return;}
  if(active&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop();return;}
  if(active&&!host.contains(e.target)&&e.code!=='Tab'&&!e.code.startsWith('Shift'))stop(false);
 };
 const replay=()=>request(),interrupt=e=>{if(e?.type==='orbita-hx9-enter'){leaving=true;launcher.hidden=true;}stop(false)};
 window.addEventListener('pointerdown',pointer,true);window.addEventListener('keydown',key,true);window.addEventListener('orbita-cabin-tour-request',replay);window.addEventListener('orbita-hx9-enter',interrupt);window.addEventListener('orbita-locale-change',paint);
 function frame(camera,w,h,complete){
  refresh=()=>frame(camera,w,h,complete);
  const deck=document.querySelector('.hx9-spatial-deck');ready=Boolean(complete&&deck&&!deck.hidden&&!deck.inert);launcher.hidden=!ready||leaving;launcher.disabled=Boolean(document.querySelector('.sd-stage[data-mode="media"],.sd-stage[data-mode="info"],.sd-photo-view,.sx-music[data-playing="true"]'));if(window.__orbitaProbe)window.__orbitaOrientationReady=ready;
  if(ready&&!autoChecked&&!document.hidden){if(!startedAt)startedAt=performance.now();if(performance.now()-startedAt>650){autoChecked=true;if(!seen())request(true)}}
  if(!active||document.hidden)return;
  const rects=[],actions=chosenActions(),mobile=matchMedia('(max-width:760px),(pointer:coarse) and (max-width:1024px)').matches;
  if(mobile){
   const dockActions=['previous',2,0,3,'next','island'];
   document.querySelectorAll('.sd-touch-dock .sd-td-btn').forEach((button,i)=>{const r=button.getBoundingClientRect(),action=dockActions[i];if(r.width&&actions.includes(action))rects.push({x:r.x-2,y:r.y-2,w:r.width+4,h:r.height+4,action})});
  }else for(const mesh of keys){
   const action=mesh.userData.hx9CabinAction;if(!actions.includes(action))continue;
   const b=mesh.geometry.boundingBox;if(!b)continue;mesh.updateWorldMatrix(true,false);
   const quad=[];let valid=true;
   // Ordered corners, not the axis-aligned bounds of a perspective surface.
   for(const [x,y] of [[b.min.x,b.max.y],[b.max.x,b.max.y],[b.max.x,b.min.y],[b.min.x,b.min.y]]){
    point.set(x,y,b.max.z+.001).applyMatrix4(mesh.matrixWorld).project(camera);
    if(point.z<-1||point.z>1||!Number.isFinite(point.x)||!Number.isFinite(point.y)){valid=false;break;}
    quad.push({x:(point.x+1)*w/2,y:(1-point.y)*h/2});
   }
   if(!valid)continue;
   const bounds=quadBounds(quad);
   if(bounds.x+bounds.w>0&&bounds.x<w&&bounds.y+bounds.h>0&&bounds.y<h)rects.push({...bounds,quad,kind:'key',screen:mesh.userData.hx9ForScreen,action});
  }
  const screenIndex={profile:2,work:0,details:3,browse:0}[selected];
  if(screenIndex!==undefined){
   const panel=document.querySelector('.hx9-spatial-panel[data-screen="'+screenIndex+'"]');
   const quad=panel?.__orbitaGlassQuad;
   if(panel&&!panel.hidden&&quad?.length===4)rects.push({...quadBounds(quad),quad,kind:'screen',screen:screenIndex,action:groups.find(g=>g.id===selected).actions[0]});
  }
  // Include the live card/button position too: responsive layout and locale
  // changes must invalidate routing even when a stationary camera does not.
  const card=$('.co-card').getBoundingClientRect(),button=selected?buttons[groups.findIndex(g=>g.id===selected)].getBoundingClientRect():null;
  const layout=JSON.stringify([rects,w,h,card.x,card.y,card.width,card.height,button?.x,button?.y,button?.width]);if(layout===lastLayout)return;lastLayout=layout;
  while(nodes.length<rects.length){
   const hole=document.createElementNS(NS,'polygon'),rim=document.createElementNS(NS,'path'),pip=document.createElementNS(NS,'circle');
   hole.setAttribute('fill','black');hole.setAttribute('rx','5');rim.classList.add('co-corners');pip.classList.add('co-pip');
   $('.co-holes').append(hole);$('.co-rims').append(rim,pip);nodes.push([hole,rim,pip]);
  }
  nodes.forEach(([hole,rim,pip],i)=>{
   const r=rects[i];for(const n of [hole,rim,pip])n.style.display=r?'':'none';if(!r)return;
   const tone=groups.find(g=>g.actions.includes(r.action)).tone;
   const quad=r.quad||[{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h}];
   hole.setAttribute('points',quad.map(p=>`${p.x},${p.y}`).join(' '));
   rim.setAttribute('d',quadCornersPath(quad));rim.setAttribute('stroke',tone);
   const top={x:(quad[0].x+quad[1].x)/2,y:(quad[0].y+quad[1].y)/2};
   pip.setAttribute('cx',String(top.x));pip.setAttribute('cy',String(top.y));pip.setAttribute('r','2');pip.setAttribute('stroke',tone);
  });
  // Preserve every original matching control, including the side-console
  // shortcuts. Only attachment geometry changes, not guide destinations.
  links.replaceChildren();const routes=[];
  if(selected&&!mobile){
   const index=groups.findIndex(g=>g.id===selected),destinations=rects;
   for(const r of destinations){
    const route=guideRoute(card,button,r.quad),path=document.createElementNS(NS,'path');
    path.setAttribute('d',route.path);path.setAttribute('stroke',groups[index].tone);links.append(path);
    routes.push({...route,kind:r.kind,screen:r.screen,action:r.action});
   }
  }
  if(window.__orbitaProbe)window.__orbitaOrientationRoutes=routes;
  if(window.__orbitaProbe){window.__orbitaOrientationRects=rects;window.__orbitaOrientationViewport={w,h};}
 }
 paint();
 return {frame,click(){return false},hover(){return null},get active(){return active},stop,
 dispose(){stop(false);dead=true;host.remove();launcher.remove();style.remove();window.removeEventListener('pointerdown',pointer,true);window.removeEventListener('keydown',key,true);window.removeEventListener('orbita-cabin-tour-request',replay);window.removeEventListener('orbita-hx9-enter',interrupt);window.removeEventListener('orbita-locale-change',paint)}};
}
