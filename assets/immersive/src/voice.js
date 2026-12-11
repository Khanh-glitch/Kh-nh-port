import {getVoiceGuide} from '../../audio/guide.js';
export const voice=getVoiceGuide();
for(const id of ['welcome-aboard','cockpit-controls']){const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=new URL('../../audio/voice/'+id+'.ogg',import.meta.url).href;document.head.append(link);}
window.addEventListener('orbita-cabin-tour-request',()=>voice.request('cockpit-controls',{repeat:true}));
window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent)return;if(e.data?.type==='ORBITA_ISLAND_CONNECTION_INTERRUPTED')voice.request('connection-interrupted',{priority:30,repeat:true});if(e.data?.type==='ORBITA_SPACE_RETIRE')voice.stop()});
