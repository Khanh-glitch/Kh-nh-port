// Browser playback plus a deploy-output privacy regression.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
const base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4177/',p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'}),errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push(r.url()));
await p.goto(base+'assets/immersive/lite/index.html');await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-content').parentElement).display==='none',null,{timeout:45000});
await p.getByRole('link',{name:'Xem gameplay ↗'}).click();const v=p.locator('.heroes-film video');await v.scrollIntoViewIfNeeded();await v.evaluate(el=>el.play());await p.waitForFunction(()=>{const v=document.querySelector('.heroes-film video');return v.readyState>=2 && v.currentTime>.3},null,{timeout:30000});
const details=await v.evaluate(v=>({time:v.currentTime,duration:v.duration,currentSrc:v.currentSrc,paused:v.paused,width:v.videoWidth,height:v.videoHeight}));assert(details.duration>53&&details.duration<55&&details.width===768&&details.height===432,JSON.stringify(details));await p.locator('.heroes-film').screenshot({path:'.cache/recruiter-audit/heroes-video-2d.png'});await v.evaluate(v=>v.pause());
assert.equal((await p.request.get(base+'assets/immersive/games/heroes-duel.js')).status(),404);assert.equal((await p.request.get(base+'third_party/heroes-assemble/portfolio-duel.ts')).status(),404);
assert(!requests.some(x=>x.includes('heroes-duel.js')));assert.deepEqual(errors,[]);console.log('HEROES_VIDEO_2D_PRIVACY_PASS',JSON.stringify(details));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
