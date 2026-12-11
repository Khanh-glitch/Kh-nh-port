// Verify the delivered real cockpit routes its trailer Play to the new Drive
// master. This checks the iframe source, NOT remote playback or permissions.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(r.url().includes('drive.google.com/file/d/'))requests.push(r.url())});
 await page.addInitScript(()=>{window.__orbitaProbe=true});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'assets/immersive/index.html?for=cinematic&project=heroes-assemble-cinematic&hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaHx9?.complete,null,{timeout:120000});
 if(await page.locator('.hx9-spatial-deck').isHidden())await page.keyboard.press('KeyE');
 await page.locator('.sd-select').selectOption('heroes-assemble-cinematic');
 await page.locator('.sd-play').press('Enter');
 const frame=page.locator('iframe.sd-player');await frame.waitFor({state:'attached',timeout:30000});
 const src=await frame.getAttribute('src');assert.equal(src,'https://drive.google.com/file/d/1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx/preview');
 assert.equal(await page.locator('.sd-select').inputValue(),'heroes-assemble-cinematic');
 const original=await page.locator('.sd-media-ext').getAttribute('href');assert.equal(original,'https://drive.google.com/file/d/1UkDh5z0odHn56SxOVeIFSeN4emRhJ8Vx/view');
 assert.deepEqual(errors,[]);
 fs.mkdirSync('docs/verification/heroes-final-trailer',{recursive:true});
 const result={result:'PASS_SOURCE_ROUTING_ONLY',src,original,requests,pageErrors:errors,remotePlaybackVerified:false};
 fs.writeFileSync('docs/verification/heroes-final-trailer/browser-routing.json',JSON.stringify(result,null,2));console.log('HEROES_FINAL_BROWSER_PASS',JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
