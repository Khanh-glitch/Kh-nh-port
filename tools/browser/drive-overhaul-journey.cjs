// Actual published cockpit with the real background island, no replacement scene.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',e.stack)});await page.addInitScript(()=>{window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v5','done')});
await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4185/')+'?hx9DiagnosticSpeed=30');
await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered||window.__orbitaSpaceFailure,null,{timeout:180000});assert.equal(await page.evaluate(()=>window.__orbitaSpaceFailure||null),null);
const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship);
await ship.waitForFunction(()=>!document.querySelector('.hx9-spatial-deck')?.hidden,null,{timeout:120000});
assert.equal(await ship.evaluate(()=>document.documentElement.dataset.cabinTour||null),null);
await ship.evaluate(()=>{window.launches=0;window.addEventListener('orbita-hx9-enter',()=>window.launches++)});
await ship.locator('.sd-guide-btn').click();
await ship.waitForFunction(()=>window.__orbitaKeyTour?.active&&!!document.querySelector('.co-orientation:not([hidden])'));
assert.equal(await ship.locator('.co-key-legend:visible').count(),5);
assert.equal(await ship.locator('.cabin-tour-controls').count(),0);
await ship.locator('.co-skip').click();
assert.equal(await ship.evaluate(()=>window.__orbitaKeyTour.active),false);
assert.equal(await ship.evaluate(()=>window.launches),0);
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
await ship.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'all'})));await ship.waitForTimeout(1000);await ship.locator('.sd-guide-btn').click();await ship.waitForFunction(()=>window.__orbitaKeyTour.active);assert.match(await ship.locator('#co-body').innerText(),/Use the highlighted controls/);await ship.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'})));
await page.setViewportSize({width:390,height:844});await ship.waitForFunction(()=>getComputedStyle(document.querySelector('.sd-touch-dock')).display!=='none',null,{timeout:60000});
await page.screenshot({path:'.cache/drive-import/cockpit-mobile.png',timeout:60000});
assert.deepEqual(errors,[]);assert.equal(await ship.evaluate(()=>window.launches),0);console.log('DRIVE_OVERHAUL_JOURNEY_PASS: real cockpit boot, optional in-instrument demonstration/close ownership, original music and game playback, truthful workflow stage, media Escape, locale, narrow dock; no unintended island entry');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
