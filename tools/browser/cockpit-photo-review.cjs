// Actual published cockpit. One native activation opens original photographs
// on its existing projected screen, without changing project or camera owner.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.log('PAGE_ERROR',e.stack)});await page.addInitScript(()=>{window.__orbitaProbe=true});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'?project=live-performance&hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered||window.__orbitaSpaceFailure,null,{timeout:180000});assert.equal(await page.evaluate(()=>window.__orbitaSpaceFailure||null),null);
 const ship=page.frames().find(f=>f.url().includes('/assets/immersive/index.html'));assert(ship);
 await ship.waitForFunction(()=>!document.querySelector('.hx9-spatial-deck')?.hidden,null,{timeout:120000});
 await ship.locator('.sd-select').selectOption('live-performance');
 const before=await ship.locator('.sx-gallery-hero').getAttribute('src');
 await ship.locator('.sx-photo-open').press('Enter');
 await ship.locator('.sd-photo-view').waitFor({state:'visible'});assert.equal(await ship.locator('.sd-photo-original').getAttribute('src'),before);
 assert.equal(await ship.locator('.sd-select').inputValue(),'live-performance');
 await ship.locator('.sd-photo-tools button').nth(2).press('Enter');assert.equal(await ship.locator('.sd-photo-view').getAttribute('data-zoom'),'true');
 await ship.locator('.sd-photo-tools button').nth(1).press('Enter');assert.notEqual(await ship.locator('.sd-photo-original').getAttribute('src'),before);
 await page.screenshot({path:'docs/verification/project-reliability/cockpit-original-photo-reader.png',timeout:60000});
 const view=await ship.locator('.hx9-spatial-deck').getAttribute('data-view');
 await ship.locator('.sd-photo-tools button').last().press('Escape');assert.equal(await ship.locator('.sd-photo-view').count(),0);assert.equal(await ship.locator('.hx9-spatial-deck').getAttribute('data-view'),view);
 await ship.locator('.sd-select').selectOption('mot-chut-yeu-thuong-3');await ship.locator('.sx-photo-open').press('Enter');assert.equal(await ship.locator('.sd-photo-view').count(),1);
 await ship.locator('.sd-select').selectOption('motivational-voiceover');assert.equal(await ship.locator('.sd-photo-view').count(),0,'Project change disposes photo reader');
 await ship.locator('.sd-play').waitFor({state:'visible'});assert.equal(await ship.locator('.sd-select').inputValue(),'motivational-voiceover');
 await page.screenshot({path:'docs/verification/project-reliability/cockpit-voiceover-play.png',timeout:60000});
 assert.deepEqual(errors,[]);
 console.log('COCKPIT_PHOTO_REVIEW_PASS: one activation, original unchanged image URL, 1:1/next/Escape, camera ownership, theatre photo, dispose on browse, Drive voiceover Play available');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
