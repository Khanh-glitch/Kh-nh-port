// Actual built cockpit, actual selected owner clip; no response interception.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],requests=[],out='docs/verification/heroes-gameplay-v2/';fs.mkdirSync(out,{recursive:true});page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/heroes-gameplay|deck-heroes-duel|heroes-1v1-preview/.test(r.url()))requests.push(r.url())});
 await page.addInitScript(()=>{window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v7','done')});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'assets/immersive/index.html?project=heroes-assemble&hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaHx9?.complete,null,{timeout:150000});
 if(await page.locator('.hx9-spatial-deck').isHidden())await page.keyboard.press('KeyE');
 await page.locator('.sd-select').selectOption('heroes-assemble');
 await page.locator('.sd-play').press('Enter');
 const v=page.locator('video.sd-player');await v.waitFor({state:'attached',timeout:30000});await page.waitForFunction(()=>{const v=document.querySelector('video.sd-player');return v&&v.currentTime>1},null,{timeout:30000});
 const state=await v.evaluate(v=>({src:v.currentSrc,time:v.currentTime,duration:v.duration,width:v.videoWidth,height:v.videoHeight,muted:v.muted,paused:v.paused,readyState:v.readyState,error:v.error?.code||null}));
 assert(state.src.endsWith('/heroes-gameplay-v2.mp4'));assert.equal(state.width,1920);assert.equal(state.muted,false);assert.equal(state.paused,false);assert.equal(state.error,null);assert(!requests.some(u=>/deck-heroes-duel|heroes-1v1-preview/.test(u)));
 // User seek in the real player must resume decoded frames from later in clip.
 await v.evaluate(v=>v.currentTime=52);await page.waitForFunction(()=>document.querySelector('video.sd-player').currentTime>53,null,{timeout:30000});
 await page.locator('.sd-select').selectOption('mathpath');assert.equal(await page.locator('video.sd-player').count(),0);assert.equal(await v.count(),0);
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'routing.json',JSON.stringify({scope:'Actual built 3D cockpit, native Play keyboard activation, real 1080p media startup/seek, cleanup on project change. Not a concurrent 3D FPS benchmark.',state,seekPast53:true,cleanup:true,requests,errors},null,2));console.log('HEROES_GAMEPLAY_ROUTING_PASS',JSON.stringify(state));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
