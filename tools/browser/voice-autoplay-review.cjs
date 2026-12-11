// Real HTMLAudioElement, exact delivered guide module and imported OGG.
// Policy is explicit in each run: neither policy is claimed to be universal.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const results=[];for(const [name,policy] of [['allowed','no-user-gesture-required'],['restricted','document-user-activation-required']]){
 const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args.filter(a=>!a.startsWith('--disable-web-security')&&!a.startsWith('--autoplay-policy')),'--autoplay-policy='+policy]});
 try{const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.route('**/voice-autoplay-review.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><body><p>Entrance policy review</p><script type="module">
 window.attempts=[];const play=HTMLMediaElement.prototype.play;
 HTMLMediaElement.prototype.play=function(){const record={src:this.src,activated:navigator.userActivation.hasBeenActive};attempts.push(record);return play.call(this).then(v=>{record.result='playing';return v},e=>{record.result=e.name;throw e})};
 import {getVoiceGuide} from './assets/audio/guide.js';window.guide=getVoiceGuide();guide.request('welcome-aboard',{priority:100,ttl:60000});guide.request('cockpit-controls',{priority:50,ttl:45000});
 </script></body>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'voice-autoplay-review.html');
 await p.waitForFunction(()=>window.attempts?.[0]?.result);
 const initial=await p.evaluate(()=>({attempts:structuredClone(attempts),enabled:guide.enabled,blocked:guide.blocked,current:guide.current?.id,toggle:document.querySelector('[data-voice-toggle]').getAttribute('aria-label')}));
 assert.equal(initial.enabled,true);assert.equal(initial.attempts[0].activated,false);assert(initial.attempts[0].src.endsWith('/welcome-aboard.ogg'));assert(!initial.toggle.includes('enable'));
 if(name==='allowed'){assert.equal(initial.attempts[0].result,'playing');await p.waitForFunction(()=>guide.media.currentTime>.1)}
 else {assert.equal(initial.attempts[0].result,'NotAllowedError');assert(initial.blocked);await p.keyboard.press('Shift');await p.waitForFunction(()=>attempts.some(a=>a.result==='playing'));assert.equal(await p.evaluate(()=>guide.current.id),'welcome-aboard')}
 const final=await p.evaluate(()=>({attempts:structuredClone(attempts),blocked:guide.blocked,enabled:guide.enabled,current:guide.current?.id,time:guide.media.currentTime}));
 assert.deepEqual(errors,[]);results.push({name,policy,initial,final,errors});
 }finally{await b.close()}
 }fs.writeFileSync('docs/verification/product-activation/voice-autoplay.json',JSON.stringify({scope:'Real browser audio under explicit permissive and restrictive policies; no input before initial play attempt. Restricted recovery uses ordinary Shift, not voice opt-in. Not a guarantee that arbitrary visitors can autoplay.',results},null,2));console.log('VOICE_AUTOPLAY_POLICY_PASS');
})().catch(e=>{console.error(e);process.exit(1)});
