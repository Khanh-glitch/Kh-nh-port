// Actual published cockpit with the real background island, no replacement scene.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',e.stack)});await page.addInitScript(()=>{window.__orbitaProbe=true});
await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4185/')+'?hx9DiagnosticSpeed=30');
await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered||window.__orbitaSpaceFailure,null,{timeout:180000});assert.equal(await page.evaluate(()=>window.__orbitaSpaceFailure||null),null);
const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship);
await ship.waitForFunction(()=>!document.querySelector('.hx9-spatial-deck')?.hidden&&window.__orbitaKeyTour?.active,null,{timeout:120000});
await ship.evaluate(()=>{window.launches=0;window.addEventListener('orbita-hx9-enter',()=>window.launches++)});
await ship.waitForFunction(()=>window.__orbitaKeyTour.bounds.every(p=>Math.abs(p.x)<1&&Math.abs(p.y)<1),null,{timeout:60000});
let guide=await ship.evaluate(()=>window.__orbitaKeyTour);assert.equal(guide.step,0);assert.equal(guide.highlightCount,3);
await page.mouse.click(guide.body.x,guide.body.y);assert.equal(await ship.evaluate(()=>window.launches),0);
await page.screenshot({path:'.cache/drive-import/cockpit-guide.png',timeout:60000});
// Use a real key event through the parent before iframe focus. Tutorial learns the view action.
await page.locator('body').press('Digit1');
await ship.waitForFunction(()=>window.__orbitaKeyTour.focus===2&&window.__orbitaKeyTour.step===1,null,{timeout:60000});
try{await ship.waitForFunction(()=>window.__orbitaKeyTour.bounds.every(p=>Math.abs(p.x)<.99&&Math.abs(p.y)<.99),null,{timeout:240000});}catch(e){console.log('GUIDE_FAIL',JSON.stringify(await ship.evaluate(()=>({tour:window.__orbitaKeyTour,fit:window.__orbitaReadingFit,live:window.__orbitaReadingLive}))));await page.screenshot({path:'.cache/drive-import/guide-fail.png',timeout:60000});throw e}
await page.screenshot({path:'.cache/drive-import/cockpit-focused-guide.png',timeout:60000});
await ship.locator('.sd-select').selectOption('ripple');await ship.waitForFunction(()=>window.__orbitaKeyTour.step===2,null,{timeout:30000});
assert.equal(await ship.evaluate(()=>window.launches),0);await ship.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'})));assert.equal(await ship.evaluate(()=>window.__orbitaKeyTour.active),false);
// Restore center focus; screenshots wait for the actual projected surface fit.
await ship.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:0})));
await ship.waitForFunction(()=>document.querySelector('.hx9-spatial-deck')?.dataset.view==='0');
await ship.locator('.sd-select').selectOption('mua-ha-thu-18');await ship.locator('.sx-play-orb').waitFor({state:'visible',timeout:60000});
assert.equal(await ship.locator('.ed-view-switch,.ed-launch,.sd-nav-button').count(),0);
await ship.locator('.sx-play-orb').click();await ship.waitForFunction(()=>document.querySelector('.sx-music')?.dataset.playing==='true'&&document.querySelector('.sx-audio-bar .sx-time')?.textContent!=='0:00',null,{timeout:60000});
await page.screenshot({path:'.cache/drive-import/cockpit-music.png',timeout:60000});
await ship.locator('.sd-select').selectOption('eventflow');await ship.locator('.sx-bp-node').nth(2).click();assert.equal(await ship.locator('.sx-bp-node').nth(2).getAttribute('aria-pressed'),'true');
await ship.locator('.sd-select').selectOption('heroes-assemble');await ship.locator('.sd-play').click();await ship.waitForFunction(()=>{const v=document.querySelector('video.sd-player');return v?.videoWidth===1920&&!v.paused&&v.currentTime>.2},null,{timeout:60000});
// Escape returns from media, not a competing camera command.
await ship.locator('body').press('Escape');await ship.waitForFunction(()=>document.querySelector('.sd-stage')?.dataset.mode==='preview');assert.equal(await ship.locator('video.sd-player').count(),0);
await ship.locator('.ed-command.sd-pill-btn').click();assert.equal(await ship.locator('.ed-command.sd-pill-btn').innerText(),'EN');
await ship.locator('.sd-guide-btn').click();await ship.waitForFunction(()=>window.__orbitaKeyTour.active);assert.match(await ship.locator('.cabin-tour-controls').innerText(),/Next|Skip/);await ship.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'})));
await page.setViewportSize({width:390,height:844});await ship.waitForFunction(()=>getComputedStyle(document.querySelector('.sd-touch-dock')).display!=='none',null,{timeout:60000});
await page.screenshot({path:'.cache/drive-import/cockpit-mobile.png',timeout:60000});
assert.deepEqual(errors,[]);assert.equal(await ship.evaluate(()=>window.launches),0);console.log('DRIVE_OVERHAUL_JOURNEY_PASS: real cockpit boot, guide ownership/reactive progression/focused fit, original music and game playback, truthful workflow stage, media Escape, locale, narrow dock; no unintended island entry');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
