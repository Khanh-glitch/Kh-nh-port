import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {VoiceGuide}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync('assets/audio/guide.js','utf8')).toString('base64'))
class Media extends EventTarget {src='';currentTime=0;plays=0;pauses=0;play(){this.plays++;return Promise.resolve()}pause(){this.pauses++}}
const saved=new Map(),storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}
let time=0;const media=new Media(),guide=new VoiceGuide({media,now:()=>time,storage,base:'/voice/'})
guide.proximity('cinema-seats',true);time=600;guide.tick();assert.equal(media.plays,0)
guide.proximity('cinema-seats',false);time=2000;guide.unlock();guide.tick();assert.equal(media.plays,0);assert.equal(guide.item('cinema-seats').done,false)
guide.proximity('cinema-seats',true);time=3200;guide.tick();assert.equal(media.plays,1)
media.currentTime=1.2;guide.proximity('cinema-seats',false);guide.tick();assert.equal(guide.item('cinema-seats').offset,1.2);assert.equal(saved.size,0)
for(let i=0;i<5;i++){guide.proximity('cinema-seats',true);time+=150;guide.tick();guide.proximity('cinema-seats',false)}assert.equal(media.plays,1,'Repeated short passes must not restart a clip')
guide.proximity('cinema-seats',true);time+=1200;guide.tick();assert.equal(media.plays,2);assert.equal(media.currentTime,1.2,'Resume the unfinished phrase')
media.dispatchEvent(new Event('ended'));assert.equal(guide.item('cinema-seats').done,true);assert.equal(saved.size,1)
guide.proximity('cinema-seats',false);guide.proximity('cinema-seats',true);time+=3000;guide.tick();assert.equal(media.plays,2,'Completed proximity cue is not repeated')
guide.request('signal-activated',{repeat:true});assert.equal(media.plays,3);media.dispatchEvent(new Event('ended'));guide.request('signal-activated',{repeat:true});assert.equal(media.plays,3);time+=13000;guide.request('signal-activated',{repeat:true});assert.equal(media.plays,4)
guide.setMuted(true);const count=media.plays;guide.tick();assert.equal(media.plays,count);guide.setMuted(false);assert.equal(media.plays,count+1)
guide.stop();time+=10000;guide.tick();assert.equal(media.plays,count+1)
const reload=new VoiceGuide({media:new Media(),now:()=>time,storage});assert.equal(reload.item('cinema-seats').done,true)
const failing=new Media();failing.play=()=>Promise.reject(Error('NotAllowedError'));const retry=new VoiceGuide({media:failing,now:()=>time,storage});retry.unlock();retry.request('welcome-aboard');await Promise.resolve();await Promise.resolve();assert.equal(retry.item('welcome-aboard').done,false)
console.log('VOICE_GUIDANCE_PASS: dwell, pass-by, resume, ended-only completion, one channel, session persistence, repeat cooldown, mute, retirement, blocked playback')
const toggleMedia=new Media(),toggle=new VoiceGuide({media:toggleMedia,now:()=>time,storage});toggle.unlock();assert.equal(toggle.toggle(),false);assert.equal(toggle.toggle(),true,'A second press cancels the off announcement');assert.equal(toggle.toggle(),false);toggleMedia.dispatchEvent(new Event('ended'));assert.equal(toggle.enabled,false);assert.equal(toggle.toggle(),true);assert.equal(toggle.toggle(),false,'Explicit off is never swallowed by the action cooldown');

// A genuine autoplay denial, not app-required consent, preserves entrance order.
time=0;let allow=false;const entranceMedia=new Media();entranceMedia.play=()=>{entranceMedia.plays++;return allow?Promise.resolve():Promise.reject(new DOMException('Playback requires activation','NotAllowedError'))};
const entrance=new VoiceGuide({media:entranceMedia,now:()=>time,storage:null,base:'/voice/'});
entrance.unlock();entrance.request('welcome-aboard',{priority:100,ttl:60000});
entrance.request('cockpit-controls',{priority:50,ttl:45000});entrance.request('island-ready',{priority:1,ttl:60000});
await Promise.resolve();await Promise.resolve();assert.equal(entranceMedia.plays,1,'Immediate playback must be attempted');assert.equal(entrance.blocked,true);
time=180000;entrance.tick();assert.equal(entranceMedia.plays,1,'Do not repeatedly hammer blocked autoplay');assert.equal(entrance.item('welcome-aboard').done,false);
allow=true;entrance.unlock();assert(entranceMedia.src.endsWith('/welcome-aboard.ogg'));
entranceMedia.dispatchEvent(new Event('ended'));assert(entranceMedia.src.endsWith('/cockpit-controls.ogg'));
console.log('VOICE_ENTRANCE_SEQUENCE_PASS: immediate attempt, real policy denial preserves welcome, recovery resumes welcome before controls');
