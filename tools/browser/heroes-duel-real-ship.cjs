// Bounded real-ship smoke; SwiftShader is not proof of real hardware or OS tab switching.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:640,height:400}});const errors=[];let crashed=false;
  page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>crashed=true);
  await page.addInitScript(()=>{window.__orbitaProbe=true;let hidden=false;Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});window.__simulateTabVisibility=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'))}});
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'?hx9DiagnosticSpeed=30');
  await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered===true,null,{timeout:120000});
  const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship);
  await ship.waitForFunction(()=>window.__orbitaHx9?.complete===true && window.__orbitaProbeLiteState && window.__orbitaProbeLiteOnGlass===true,null,{timeout:120000});
  assert.equal(await ship.locator('.ex-lite, iframe[src*="/lite/"]').count(),0);assert.equal(ship.childFrames().some(f=>f.url().includes('/lite/')),false);
  assert.equal(await ship.evaluate(()=>__orbitaProbeLiteState.scroll),0);
  // Ask the actual camera to lean into HX-9 / 02; find the hit using the same
  // raycast as the live pointer, not an assumed position on the curved glass.
  await ship.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:0})));
  await ship.waitForFunction(()=>window.__orbitaProbeState?.mode===0,null,{timeout:30000});
  const frameBox=await (await ship.frameElement()).boundingBox();assert(frameBox);
  const aim=await ship.evaluate(()=>{const c=document.querySelector('canvas'),r=c.getBoundingClientRect();let best=null;for(let x=0;x<r.width;x+=8)for(let y=0;y<r.height;y+=8){const hit=window.__orbitaProbePick?.(r.left+x,r.top+y);if(hit?.index===0){const d=Math.hypot(hit.u-.5,hit.v-.5);if(!best||d<best.d)best={x:r.left+x,y:r.top+y,d}}}return best});assert(aim,'real glass must raycast');
  await page.mouse.move(frameBox.x+aim.x,frameBox.y+aim.y);await page.mouse.wheel(0,480);
  await ship.waitForFunction(()=>window.__orbitaProbeLiteState?.scroll>40,null,{timeout:45000});
  // Native keyboard mirror selects a project on the actual ship texture.
  const projectButton=ship.locator('[data-screen="0"] [data-lite-project="mathpath"]');await projectButton.focus();await page.keyboard.press('Enter');
  try { await ship.waitForFunction(()=>__orbitaProbeLiteState?.projectId==='mathpath'&&__orbitaProbeLiteState.scroll>600,null,{timeout:45000}); } catch(e) { console.log('PROJECT_DEBUG',JSON.stringify(await ship.evaluate(()=>({state:window.__orbitaProbeLiteState,active:document.activeElement?.outerHTML,mode:window.__orbitaProbeState?.mode})))); throw e; }
  const version=await ship.evaluate(()=>__orbitaProbeLiteTexture.version);await ship.waitForFunction(v=>__orbitaProbeLiteTexture.version>v,version,{timeout:45000});
  await page.screenshot({path:'.cache/recruiter-audit/ship-project-mirror.png',timeout:45000});
  await ship.evaluate(()=>{document.activeElement?.blur();window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:0}))});
  await ship.waitForFunction(()=>__orbitaProbeState?.mode===0,null,{timeout:30000});await page.waitForTimeout(700);
  await page.screenshot({path:'.cache/recruiter-audit/ship-project-real.png',timeout:45000});
  // Start the real 1v1 engine from the accessibility mirror on the real ship.
  const start=ship.locator('[data-screen="0"] [data-lite-game]');await start.focus();await page.keyboard.press('Enter');
  await ship.waitForFunction(()=>__orbitaProbeLiteState?.duelStatus==='play',null,{timeout:120000});
  await ship.evaluate(()=>document.activeElement?.blur());
  await page.mouse.move(320,200); await ship.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:0})));
  await ship.waitForFunction(()=>window.__orbitaHeroesDuelActive===true && __orbitaProbeLiteState.duel?.time>0,null,{timeout:120000});
  const before=await ship.evaluate(()=>({version:__orbitaProbeLiteTexture.version,game:__orbitaProbeLiteState.duel}));assert.equal(before.game.mode,'play');
  await page.keyboard.down('KeyJ');await ship.waitForFunction(()=>__orbitaProbeLiteState.duel?.keys?.includes('KeyJ'),null,{timeout:60000});await page.keyboard.up('KeyJ');await ship.waitForFunction(()=>!__orbitaProbeLiteState.duel?.keys?.includes('KeyJ'),null,{timeout:60000});
  await ship.waitForFunction(v=>__orbitaProbeLiteTexture.version>v,before.version,{timeout:60000});
  await page.screenshot({path:'.cache/recruiter-audit/ship-heroes-1v1.png',timeout:60000});
  // Leave the game and ensure it ceases input rather than competing with other screens.
  await ship.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:3})));
  await ship.waitForFunction(()=>window.__orbitaHeroesDuelActive===false,null,{timeout:30000});
  assert.equal(crashed,false);assert.deepEqual(errors,[]);
  console.log('REAL_SHIP_HEROES_DUEL_TEXTURE_KEYBOARD_LIFECYCLE_PASS',JSON.stringify({gate:await page.evaluate(()=>window.__orbitaEntryGate.status),scroll:await ship.evaluate(()=>__orbitaProbeLiteState.scroll)}));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
