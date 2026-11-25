// Real ship: use actual pointer/raycast, not an injected focus command.
const {chromium}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:640,height:400}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.addInitScript(()=>window.__orbitaProbe=true);
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'?hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered===true,null,{timeout:150000});
 const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship);await ship.waitForFunction(()=>window.__orbitaHx9?.complete===true && window.__orbitaProbeLiteOnGlass,null,{timeout:150000});
 assert.equal(await page.locator('.quick-entry').getAttribute('href'),'assets/immersive/lite/index.html');
 const guide=await ship.locator('.ex-hand').textContent();assert(guide.includes('NHẤN E'),guide);
 await page.screenshot({path:'.cache/recruiter-audit/cockpit-entry-guide.png',timeout:60000});
 const frameBox=await(await ship.frameElement()).boundingBox();await page.mouse.move(frameBox.x+frameBox.width/2,frameBox.y+frameBox.height/2);await ship.waitForFunction(()=>typeof window.__orbitaProbePick==='function',null,{timeout:60000});
 const aim=await ship.evaluate(()=>{const r=document.querySelector('canvas').getBoundingClientRect();let best=null;for(let x=0;x<r.width;x+=6)for(let y=0;y<r.height;y+=6){let hit=window.__orbitaProbePick?.(r.left+x,r.top+y);if(hit?.index===0){let d=Math.hypot(hit.u-.5,hit.v-.5);if(!best||d<best.d)best={x:r.left+x,y:r.top+y,d}}}return best});assert(aim,'middle screen must be reachable from cockpit');
 await page.mouse.click(frameBox.x+aim.x,frameBox.y+aim.y);await ship.waitForFunction(()=>__orbitaProbeState?.mode===0,null,{timeout:60000});
 const p=await ship.evaluate(()=>{const r=document.querySelector('canvas').getBoundingClientRect();for(let x=20;x<r.width;x+=15)for(let y=20;y<r.height;y+=15){const hit=window.__orbitaProbePick?.(r.left+x,r.top+y);if(hit?.index===0)return {x:r.left+x,y:r.top+y}}});assert(p);await page.mouse.move(frameBox.x+p.x,frameBox.y+p.y);await page.mouse.wheel(0,480);await ship.waitForFunction(()=>__orbitaProbeLiteState.scroll>40,null,{timeout:60000});
 assert.deepEqual(errors,[]);console.log('COCKPIT_FIRST_CLICK_AND_SCROLL_PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
