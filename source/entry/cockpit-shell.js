// Runs before React: show the ship first, then start background island preparation.
(()=>{
 const shell=document.getElementById('orbita-early-entry'),frame=document.getElementById('orbita-early-frame'),q=new URLSearchParams(location.search);
 if(q.get('world')==='island'){shell.remove();window.__orbitaShipGpuReleased=true;return;}
 const ship=new URLSearchParams();
 for(const k of ['hx9DiagnosticSpeed','shaderDebug','entryAsyncCompile','for','project','lang','deck','legacy'])if(q.has(k))ship.set(k,q.get(k));
 const src='assets/immersive/index.html'+(ship.size?'?'+ship:'');
 const events=new Map(),order=['ORBITA_SPACE_FRAME_PROGRESS','ORBITA_SPACE_FRAME_HEALTH','ORBITA_SPACE_FRAME_READY','ORBITA_SPACE_RENDERER_FAILED'];
 let started=false,ready=false,timer=0,boot=null;
 function start(){if(started||!boot)return;started=true;clearTimeout(timer);boot();}
 function receive(e){
   if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
   const type=e.data?.type;if(order.includes(type))events.set(type,e);
   // A heartbeat may arrive while the initial GPU commands are still pending.
   if(type==='ORBITA_SPACE_FIRST_FRAME'||type==='ORBITA_SPACE_FRAME_READY'||(type==='ORBITA_SPACE_FRAME_PROGRESS'&&e.data.presented===true))shell.dataset.painted='true';
   // Never claim island readiness here. React owns measured destination progress.
   if(type==='ORBITA_SPACE_FRAME_READY'){ready=true;start();}
   if(type==='ORBITA_SPACE_RENDERER_FAILED')start();
 }
 function keys(e){
   if(!ready||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||!['KeyJ','KeyE'].includes(e.code))return;
   if(e.target?.closest?.('input,textarea,select,button,a,[contenteditable=true]'))return;
   e.preventDefault();e.stopImmediatePropagation();
   frame.contentWindow?.postMessage({type:e.code==='KeyJ'?'ORBITA_HX9_ENTER':'ORBITA_READING_TOGGLE'},location.origin);
 }
 window.addEventListener('message',receive);window.addEventListener('keydown',keys,true);
 window.__orbitaEarlyShip={frame,replay:fn=>{for(const type of order){const e=events.get(type);if(e)fn(e);}},
   startRoot:fn=>{boot=fn;if(ready||events.has('ORBITA_SPACE_RENDERER_FAILED'))start();else timer=setTimeout(start,45000);},
   reset:()=>{events.clear();ready=false;delete shell.dataset.painted;shell.hidden=false;frame.src=src;},
   hide:()=>{shell.hidden=true;window.removeEventListener('keydown',keys,true);},
   remove:()=>{clearTimeout(timer);window.removeEventListener('message',receive);window.removeEventListener('keydown',keys,true);shell.remove();delete window.__orbitaEarlyShip;}
 };
 frame.src=src;
})();
