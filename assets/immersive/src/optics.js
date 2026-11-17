// Optical feedback for the physical displays. All sweeps are finite WAAPI
// transforms/opacity, updated in the existing projection frame, never a new RAF.
export function createOptics(surfaces,reduced){
 const layers=new Map(),running=new Map();let pending=null,hovered=null,disposed=false,wasPaused=false;
 for(const [index,{element}] of surfaces){
  const chrome=document.createElement('div');chrome.className='ex-optics';chrome.setAttribute('aria-hidden','true');
  for(const cls of ['ex-optic-sweep','ex-optic-reflection','ex-optic-route','ex-optic-corners']){const n=document.createElement('i');n.className=cls;chrome.append(n);}
  element.append(chrome);layers.set(index,{element,chrome,sweep:chrome.children[0],reflection:chrome.children[1],route:chrome.children[2]});
 }
 function animate(key,node,frames,options){running.get(key)?.cancel();if(disposed||reduced.matches)return;const a=node.animate(frames,options);running.set(key,a);}
 function pulse(index=null){
  if(disposed)return;
  // A single authored sequence: selection -> identity -> proof. Never loops.
  for(const [id,l] of layers){const delay=index===null?(id===0?0:id===2?90:180):id===index?0:140;
   animate('sweep'+id,l.sweep,[{transform:'translateY(-110%)',opacity:0},{opacity:.35,offset:.25},{transform:'translateY(800%)',opacity:0}],{duration:980,delay,easing:'cubic-bezier(.22,.7,.3,1)'});
   animate('route'+id,l.route,[{transform:'scaleX(0)',opacity:1},{transform:'scaleX(1)',opacity:1,offset:.6},{transform:'scaleX(1)',opacity:0}],{duration:800,delay,easing:'cubic-bezier(.16,1,.3,1)'});
  }
 }
 function queue(tile,x,y,w,h){if(disposed||reduced.matches)return;pending={tile,x:Math.max(-1,Math.min(1,x/w*2-1)),y:Math.max(-1,Math.min(1,y/h*2-1))};}
 function rest(tile){if(pending?.tile===tile)pending=null;if(hovered===tile)hovered=null;tile.style.removeProperty('--pointer-x');tile.style.removeProperty('--pointer-y');tile.classList.remove('ex-pointer-active');}
 function flush(paused){
  paused=paused||reduced.matches;
  if(paused!==wasPaused){for(const a of running.values())if(paused)a.pause();else if(a.playState==='paused')a.play();wasPaused=paused;}
  if(paused||!pending)return;const {tile,x,y}=pending;pending=null;if(!tile.isConnected)return;
  if(hovered&&hovered!==tile)rest(hovered);hovered=tile;tile.classList.add('ex-pointer-active');tile.style.setProperty('--pointer-x',x.toFixed(3));tile.style.setProperty('--pointer-y',y.toFixed(3));
 }
 function mount(){for(const l of layers.values())if(l.chrome.parentElement!==l.element)l.element.append(l.chrome);}
 function dispose(){disposed=true;pending=null;hovered=null;for(const a of running.values())a.cancel();for(const l of layers.values())l.chrome.remove();layers.clear();running.clear();}
 return {pulse,queue,rest,flush,mount,dispose};
}
