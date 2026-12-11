// The production embed has data-URL modules; resolve this shared browser module
// against the page, never against import.meta.url or a deployment-root slash.
type Guide = {
 request:(id:string,options?:{priority?:number;ttl?:number;repeat?:boolean})=>void
 proximity:(id:string,inside:boolean)=>void
 setMuted:(value:boolean)=>void
 setSuspended:(value:boolean)=>void
 unlock:()=>void
}
let guide:Guide|null=null
const pending:Array<(guide:Guide)=>void>=[]
const url=new URL('./assets/audio/guide.js',document.baseURI).href
void import(/* @vite-ignore */ url).then(module=>{
 guide=module.getVoiceGuide();guide!.setSuspended(true)
 pending.splice(0).forEach(fn=>fn(guide!))
}).catch(error=>console.warn('Voice guidance unavailable',error))
export const voice={
 request(id:string,options?:{priority?:number;ttl?:number;repeat?:boolean}){if(guide)guide.request(id,options);else pending.push(g=>g.request(id,options))},
 setMuted(value:boolean){if(guide)guide.setMuted(value);else pending.push(g=>g.setMuted(value))},
 start(){const start=(g:Guide)=>{g.setSuspended(false);g.unlock();g.request('welcome-island',{priority:10,ttl:20000})};if(guide)start(guide);else pending.push(start)},
 proximity(id:string,inside:boolean){guide?.proximity(id,inside)},
 suspend(value:boolean){guide?.setSuspended(value)},
}
