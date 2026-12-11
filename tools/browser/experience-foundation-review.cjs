// Actual production cockpit, real physical key raycasts and authored radial.
// No fake canvas, no module-only/profile-only screenshot as acceptance.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{window.__voiceAttempts=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.src.includes('/voice/'))window.__voiceAttempts.push({src:this.src,activated:navigator.userActivation.hasBeenActive});return play.call(this)};window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v7','done')});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaOrientationReady===true,null,{timeout:150000});
 await page.waitForFunction(()=>document.querySelector('.ed-radial'));
 const out='docs/verification/experience-foundation/';fs.mkdirSync(out,{recursive:true});
 const initial=await page.evaluate(()=>({view:document.querySelector('.hx9-spatial-deck').dataset.view,radial:!!document.querySelector('.ed-radial'),voiceEnabled:document.querySelector('[data-voice-toggle]').getAttribute('aria-pressed'),voicePlayback:document.querySelector('[data-voice-toggle]').dataset.playback,voiceAttempts:window.__voiceAttempts,physicalKeys:window.__orbitaCabinKeys?.length,remoteFrames:[...document.querySelectorAll('iframe')].map(f=>f.src)}));

 assert(initial.radial);assert(initial.voiceAttempts.some(a=>a.src.endsWith('/welcome-aboard.ogg')),'Actual cockpit must attempt entrance voice before test sends keyboard/pointer input');
 assert.equal(initial.voiceEnabled,'true');
 // Navigation must preserve default-on voice; no mandatory opt-in label.
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('[data-voice-toggle]').getAttribute('aria-pressed'),'true');
 await page.locator('.co-launcher').click();
 await page.waitForFunction(()=>window.__orbitaCabinKeys?.length===14);
 initial.physicalKeys=await page.evaluate(()=>window.__orbitaCabinKeys.length);
 await page.locator('[data-guide="profile"]').click();
 await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck')?.dataset.view==='2');
 assert.equal(await page.locator('.co-orientation').isVisible(),true,'Guide-authored camera move must not dismiss the guide');
 await page.locator('.co-skip').click();
 // The focused profile must still be the original working rotor.
 const rotor=page.locator('.ed-radial');assert(await rotor.isVisible());
 await page.screenshot({path:out+'original-profile-focused.png',timeout:60000});
 // The real numbered keys toggle a focused display back to the triad.
 // Return to dock to get the actual moving geometry positions, then raycast.
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'})));
 await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='dock');
 await page.waitForFunction(()=>window.__orbitaReadingLive?.mode==='dock'&&window.__orbitaReadingLive.blend<.001,null,{timeout:90000});
 const key=await page.evaluate(()=>window.__orbitaCabinKeys.find(k=>k.action===2&&k.x>5&&k.x<innerWidth-5&&k.y>5&&k.y<innerHeight-5));
 console.log('KEY_DIAGNOSTIC',key,await page.evaluate(k=>({at:document.elementFromPoint(k.x,k.y)?.outerHTML.slice(0,350),view:document.querySelector('.hx9-spatial-deck').dataset.view,reading:window.__orbitaReadingLive}),key));
 await page.screenshot({path:out+'before-physical-click.png',timeout:60000});
 await page.mouse.click(key.x,key.y);
 console.log('CLICK_DIAGNOSTIC',await page.evaluate(()=>({activation:window.__orbitaCabinActivation,view:document.querySelector('.hx9-spatial-deck').dataset.view}))); 
 await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='2');
 await page.waitForFunction(()=>window.__orbitaReadingLive?.mode===2&&window.__orbitaReadingLive.blend>.999,null,{timeout:90000});
 // Test activation via the actual existing geometry path even if the close-up
 // camera clips its duplicate key; physical click at the key's updated pose.
 const focusedKey=await page.evaluate(()=>window.__orbitaReturnKeys.find(k=>k.x>5&&k.x<innerWidth-5&&k.y>5&&k.y<innerHeight-5));
 let physicalReturn=false;
 if(focusedKey){await page.mouse.click(focusedKey.x,focusedKey.y);await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='all');physicalReturn=true}
 await page.screenshot({path:out+'physical-return.png',timeout:60000});
 const result={scope:'Real cockpit, restored original radial, real guide-to-camera focus, default-on voice stays enabled during navigation, original key geometry click. Software-rendered CI is not device FPS evidence.',initial,physicalReturn,errors};
 fs.writeFileSync(out+'browser.json',JSON.stringify(result,null,2));
 assert.deepEqual(errors,[]);assert(physicalReturn,'Focused original physical key must remain reachable and return to triad');
 console.log('EXPERIENCE_FOUNDATION_BROWSER_PASS',JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
