// Optional real WebGL regression. The test simulates Page Visibility because
// headless Chromium keeps all Playwright tabs 'visible' even on bringToFront.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 const page=await browser.newPage({viewport:{width:480,height:300}});
 const errors=[];let crashed=false;const skyIssues=[];
 page.on('crash',()=>{crashed=true});page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{
   let hidden=false;
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
   Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});
   window.__simulateTabVisibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
 });
 await page.goto((process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4174/')+'?hx9DiagnosticSpeed=30&tabVisibilityProbe=1',{waitUntil:'domcontentloaded'});
 const frame=page.locator('iframe[title="Buồng lái HX—9"]').contentFrame();
 await frame.locator('canvas').waitFor({timeout:120000});
 const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship,'ship frame must be present');
 await ship.evaluate(()=>{
   let hidden=true;
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
   Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});
   window.__simulateTabVisibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))};
   document.dispatchEvent(new Event('visibilitychange'));
 });
 await page.evaluate(()=>window.__simulateTabVisibility(true));
 await page.waitForTimeout(2000);
 const hidden=await ship.evaluate(()=>({hidden:document.hidden,vis:document.visibilityState,url:location.href,state:window.__orbitaHx9,stages:window.__orbitaShipStages}));
 await page.waitForTimeout(3000);
 const hiddenLater=await ship.evaluate(()=>({hidden:document.hidden,vis:document.visibilityState,url:location.href,state:window.__orbitaHx9,stages:window.__orbitaShipStages}));
 console.log('VISIBILITY_SNAPSHOT',JSON.stringify(hidden),JSON.stringify(hiddenLater));
 assert.equal(hiddenLater.state?.time,hidden.state?.time,'ship cinematic advanced in background');
 assert.equal(hiddenLater.stages?.parts,hidden.stages?.parts,'ship continued preparing while hidden');
 await page.evaluate(()=>window.__simulateTabVisibility(false));
 await ship.evaluate(()=>window.__simulateTabVisibility(false));
 await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered,null,{timeout:220000});
 console.log('SHIP_PAUSES_AND_RESUMES');
 await page.waitForTimeout(3000);
 const idle=await page.evaluate(()=>({gate:window.__orbitaEntryGate,canvas:document.querySelectorAll('#root canvas').length}));
 assert.equal(idle.gate.status,'awaiting-request');
 assert.equal(idle.gate.ready,false);
 assert.equal(idle.canvas,0,'do not allocate the island while the visitor is reading the cockpit');
 await page.keyboard.press('j');
 await page.waitForFunction(()=>window.__orbitaEntryGate?.status==='rendering-island',null,{timeout:60000});
 console.log('ISLAND_ON_EXPLICIT_REQUEST_PASS');
 await page.waitForFunction(()=>window.__orbitaTabVisibility?.frames>1,null,{timeout:240000});
 const pre=await page.evaluate(()=>({...window.__orbitaTabVisibility}));
 await page.evaluate(()=>window.__simulateTabVisibility(true));
 await ship.evaluate(()=>window.__simulateTabVisibility(true));
 await page.waitForTimeout(1500);
 const stopped=await page.evaluate(()=>({p:{...window.__orbitaTabVisibility},hidden:document.hidden,sky:window.__orbitaSkyBake?.done,shader:window.__orbitaEntryShaders?.preparedObjects}));
 await page.waitForTimeout(3000);
 const stoppedLater=await page.evaluate(()=>({p:{...window.__orbitaTabVisibility},hidden:document.hidden,sky:window.__orbitaSkyBake?.done,shader:window.__orbitaEntryShaders?.preparedObjects}));
 console.log('ISLAND_HIDDEN_SNAPSHOTS',JSON.stringify({stopped,stoppedLater}));
 assert.equal(stopped.p.state,'hidden');
 assert.equal(stoppedLater.p.frames,stopped.p.frames,'island continued rendering while hidden');
 if(stoppedLater.sky!==stopped.sky)skyIssues.push({before:stopped.sky,after:stoppedLater.sky,hidden:stoppedLater.hidden});
 // One asynchronous shader batch may finish in the background, but no next
 // batch may be submitted until visible again.
 assert.ok((stoppedLater.shader??0)-(stopped.shader??0)<=24,'shader batches continued while hidden');
 await page.evaluate(()=>window.__simulateTabVisibility(false));
 await ship.evaluate(()=>window.__simulateTabVisibility(false));
 await page.waitForFunction(n=>window.__orbitaTabVisibility?.state==='active' && window.__orbitaTabVisibility.frames>n,stoppedLater.p.frames,{timeout:120000});
 const after=await page.evaluate(()=>({...window.__orbitaTabVisibility}));
 assert.ok(after.elapsed>=pre.elapsed && Math.abs(after.resumedAtElapsed-stoppedLater.p.elapsed)<0.01,'island clock jumped over hidden period');
 assert.equal(crashed,false);assert.deepEqual(errors,[]);
 console.log('ISLAND_PREPARATION_PAUSES_AND_RESUMES',JSON.stringify({before:pre,stopped:stopped.p,after}));
 // Only enter once the real island has rendered its readiness frames.
 await page.waitForFunction(()=>window.__orbitaEntryGate?.ready===true,null,{timeout:360000,polling:2000});
 await page.getByRole('button',{name:'VÀO ĐẢO NGAY'}).evaluate(button=>button.click());
 await page.waitForFunction(()=>window.__orbitaTabVisibility?.mode==='always',null,{timeout:120000});
 for(let i=0;i<3;i++){
   await page.evaluate(()=>window.__simulateTabVisibility(true));
   await page.waitForTimeout(1800);
   const stopped=await page.evaluate(()=>({...window.__orbitaTabVisibility}));
   await page.waitForTimeout(1800);
   const later=await page.evaluate(()=>({...window.__orbitaTabVisibility}));
   assert.equal(later.state,'hidden');assert.equal(later.frames,stopped.frames,'playing island rendered in background');
   await page.evaluate(()=>window.__simulateTabVisibility(false));
   await page.waitForFunction(n=>window.__orbitaTabVisibility?.state==='active' && window.__orbitaTabVisibility.frames>n,later.frames,{timeout:120000});
 }
 assert.equal(crashed,false);assert.deepEqual(errors,[]);
 console.log('PLAYING_ISLAND_THREE_TAB_SWITCHES_PASS');
 await browser.close();
 assert.deepEqual(skyIssues,[],'sky bake continued during simulated hidden state');
})().catch(e=>{console.error(e);process.exit(1)});
