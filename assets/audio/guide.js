// One spoken channel per browsing context. Only `ended` earns completion.
// Imported by the ship and the island; no speech synthesis or generated voice.
export class VoiceGuide {
 constructor({media,now=()=>performance.now(),storage,base='./'}={}){
  if(storage===undefined)try{storage=globalThis.sessionStorage}catch{storage=null}
  this.media=media||new Audio();this.now=now;this.storage=storage;this.base=base;
  this.items=new Map();this.current=null;this.unlocked=false;this.muted=false;this.enabled=true;this.suspended=false;this.playing=false;this.blocked=false;this.onStateChange=()=>{};this.attempt=0;this.offAfter=false;
  this.media.preload='auto';this.media.volume=.84;
  this.media.addEventListener('ended',()=>this.finish());
  this.media.addEventListener('error',()=>{const i=this.current;if(i){i.retry=this.now()+15000;this.pause();this.current=null;}});
 }
 item(id){if(!this.items.has(id)){let done=false;try{done=this.storage?.getItem('menniverse.voice.v1.'+id)==='done'}catch{}this.items.set(id,{id,done,offset:0,inside:false,since:0,priority:0,expires:0,retry:0,last:-Infinity});}return this.items.get(id)}
 unlock(){if(!this.unlocked){const t=this.now();for(const i of this.items.values())if(i.expires>0)i.expires=t+(i.ttl||15000)}this.unlocked=true;this.blocked=false;if(this.current)this.current.retry=0;this.tick()}
 request(id,{priority=1,ttl=15000,repeat=false}={}){const i=this.item(id),t=this.now();if((i.done&&!repeat)||t-i.last<12000)return;if(repeat)i.done=false;i.repeat=repeat;i.priority=priority;i.ttl=ttl;i.expires=this.unlocked?t+ttl:Infinity;if(!this.unlocked&&id==='welcome-aboard'){this.media.src=this.base+id+'.ogg';this.media.load?.()}this.tick()}
 proximity(id,inside){const i=this.item(id),t=this.now();if(inside&&!i.inside)i.since=t;i.inside=inside;if(!inside&&this.current===i)this.pause();}
 eligible(i){const t=this.now();return !i.done&&t>=i.retry&&(i.inside?t-i.since>=1100:i.expires>t)}
 pause(){++this.attempt;if(this.current&&Number.isFinite(this.media.currentTime))this.current.offset=this.media.currentTime;this.media.pause();this.playing=false}
 finish(){const i=this.current;if(!i)return;i.last=this.now();i.offset=0;i.expires=0;i.done=!i.repeat;if(i.done)try{this.storage?.setItem('menniverse.voice.v1.'+i.id,'done')}catch{}this.current=null;this.playing=false;if(this.offAfter){this.offAfter=false;this.enabled=false;}this.tick()}
 setMuted(value){this.muted=!!value;if(value)this.pause();else this.tick()}
 setSuspended(value){if(this.suspended===!!value)return;this.suspended=!!value;if(value)this.pause();else this.tick()}
 stop(){this.suspended=true;this.pause();this.items.forEach(i=>{i.expires=0;i.inside=false})}
 toggle(){
  if(this.offAfter){this.offAfter=false;this.pause();this.current=null;this.item('guidance-off').expires=0;this.enabled=true;return true}
  if(this.enabled){this.pause();this.current=null;this.items.forEach(i=>i.expires=0);this.offAfter=true;this.item('guidance-off').last=-Infinity;this.request('guidance-off',{priority:100,repeat:true});}
  else{this.enabled=true;this.offAfter=false;this.tick()}
  return this.enabled&&!this.offAfter
 }
 tick(){
  if(!this.unlocked||this.muted||!this.enabled||this.suspended)return;
  if(this.current&&!this.eligible(this.current)){this.pause();this.current=null;}
  if(this.playing)return;
  const next=this.current||[...this.items.values()].filter(i=>this.eligible(i)).sort((a,b)=>b.priority-a.priority||a.since-b.since)[0];if(!next)return;
  const changed=this.current!==next;this.current=next;
  if(changed||!this.media.src.endsWith('/'+next.id+'.ogg')){this.media.src=this.base+next.id+'.ogg';this.media.currentTime=next.offset;}
  else if(Math.abs(this.media.currentTime-next.offset)>.2)this.media.currentTime=next.offset;
  this.playing=true;const attempt=++this.attempt;
  Promise.resolve(this.media.play()).then(()=>{if(attempt===this.attempt){this.blocked=false;this.onStateChange()}},error=>{
   if(attempt!==this.attempt)return;this.playing=false;
   if(error?.name==='NotAllowedError'||/NotAllowedError/.test(error?.message||'')){
    // Real browser policy refusal, not a product-required consent step. Keep
    // the exact entrance cue; do not burn its TTL while playback is forbidden.
    this.blocked=true;this.unlocked=false;next.retry=0;next.expires=Infinity;
   }else next.retry=this.now()+1500;
   this.onStateChange();
  });
 }
}
let singleton;
export function getVoiceGuide(){
 if(singleton)return singleton;
 const base=new URL('./voice/',import.meta.url).href;
 const guide=singleton=new VoiceGuide({base});
 try{guide.enabled=localStorage.getItem('menniverse.voice.enabled')!=='off'}catch{}
 // Voice is ON and attempts playback from the first real cockpit moment.
 // A gesture is only a recovery path AFTER an actual browser policy denial.
 const recover=event=>{if(!guide.blocked||!guide.enabled||guide.offAfter||event.target?.closest?.('[data-voice-toggle]'))return;guide.unlock()};
 window.addEventListener('pointerdown',recover,true);window.addEventListener('keydown',recover,true);
 guide.unlock();
 document.addEventListener('visibilitychange',()=>guide.setSuspended(document.hidden));
 window.addEventListener('pagehide',()=>guide.stop());
 setInterval(()=>guide.tick(),75);
 const button=document.createElement('button');button.type='button';button.setAttribute('aria-label','Voice guidance');button.setAttribute('aria-pressed',String(guide.enabled));button.title='Voice guidance · on / off';button.dataset.voiceToggle='true';
 button.style.cssText='position:fixed;right:max(16px,env(safe-area-inset-right));top:max(68px,calc(env(safe-area-inset-top) + 52px));z-index:71;width:44px;height:36px;border:1px solid #8fdde855;border-radius:18px;background:#07131edb;color:#bce9f0;cursor:pointer;backdrop-filter:blur(12px);font:600 13px system-ui';
 const paint=()=>{const on=guide.enabled&&!guide.offAfter;button.dataset.playback=guide.blocked?'browser-blocked':guide.playing?'playing':'ready';button.title=guide.blocked?'Voice ON · browser blocked automatic sound; resumes on permitted interaction':'Voice guidance · on / off';button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label','Voice guidance: '+(on?'on':'off'));button.innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>${on?'<path d="M16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>':'<path d="m16 9 6 6m0-6-6 6"/>'}</svg>`;};
 button.onclick=()=>{const on=guide.toggle();if(on)guide.unlock();try{localStorage.setItem('menniverse.voice.enabled',on?'on':'off')}catch{}paint();};guide.onStateChange=paint;paint();document.body.append(button);
 window.addEventListener('storage',e=>{if(e.key==='menniverse.voice.enabled'){guide.enabled=e.newValue!=='off';guide.offAfter=false;if(!guide.enabled)guide.pause();paint();}});
 const credits=document.createElement('a');credits.href=new URL('./CREDITS.md',import.meta.url).href;credits.target='_blank';credits.rel='noopener';credits.textContent='i';credits.title='Audio sources & licenses';credits.setAttribute('aria-label','Audio sources and licenses');credits.style.cssText='position:fixed;top:max(76px,calc(env(safe-area-inset-top) + 60px));right:max(67px,calc(env(safe-area-inset-right) + 51px));z-index:71;color:#9bbcc9;font:italic 12px Georgia,serif;text-decoration:none;width:16px;height:16px;text-align:center;border:1px solid #9bbcc955;border-radius:50%';document.body.append(credits);
 return guide;
}
