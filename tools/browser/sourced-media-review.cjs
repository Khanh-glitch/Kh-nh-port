// Actual rebuilt cockpit, existing physical Screen 02 and photo reader.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.addInitScript(()=>{window.__orbitaProbe=true});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaHx9?.complete&&document.querySelector('.sd-select'),null,{timeout:120000});
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:0})));
 await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck')?.dataset.view==='0');
 await page.waitForFunction(()=>{const r=window.__orbitaReadingLive;return r&&r.position.reduce((a,x,i)=>a+(x-r.target[i])**2,0)<.000001},null,{timeout:60000});
 const out='docs/verification/cockpit-media/';fs.mkdirSync(out,{recursive:true});
 const rows=[];
 for(const id of ['get-downtown-2023','ban-giao-huong-xanh','mua-ha-thu-18','crowd-effect-experiment','war-remnants-documentary','thanh-am-cua-hoa-binh']){
  await page.locator('.sd-select').selectOption(id);
  await page.locator('.sd-stage').evaluate(async stage=>Promise.all([...stage.querySelectorAll('img')].map(i=>i.decode())));
  const image=await page.locator('.sd-stage img').first().evaluate(i=>({src:i.src,width:i.naturalWidth,height:i.naturalHeight,alt:i.alt}));assert(image.width>0);
  if(id==='get-downtown-2023'||id==='ban-giao-huong-xanh'){
   assert.match(await page.locator('.sx-photo-credit').innerText(),id==='get-downtown-2023'?/UEH/:/Hoàng Triều \/ NLĐ/);
   if(id==='ban-giao-huong-xanh')assert.match(image.alt,/không phải ảnh tiết mục/);
   if(id==='get-downtown-2023'){
    const open=await page.locator('.sx-photo-open').boundingBox(),switches=await page.locator('.sx-theatre-switch button').all();assert.equal(switches.length,2);
    for(const button of switches){const r=await button.boundingBox();assert(r.x+r.width<=open.x||r.y>=open.y+open.height,'Photo switcher cannot be hidden by View photo');}
    await switches[1].press('Enter');await page.locator('.sx-theatre-photo').evaluate(i=>i.decode());assert.match(await page.locator('.sx-theatre-photo').getAttribute('src'),/wide/);await switches[0].press('Enter');
   }
   await page.locator('.sx-photo-open').press('Enter');await page.locator('.sd-photo-original').evaluate(i=>i.decode());
   assert.equal(await page.locator('.sd-photo-original').getAttribute('src'),image.src);
   await page.screenshot({path:out+id+'-original.png',timeout:60000});
   await page.locator('.sd-photo-tools button').last().press('Escape');assert.equal(await page.locator('.sd-photo-view').count(),0);
  }
  await page.screenshot({path:out+id+'-screen.png',timeout:60000});rows.push({id,...image});
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'sourced-browser.json',JSON.stringify({scope:'Actual rebuilt standalone cockpit, original Screen02 and unchanged photo reader; local decode tests, not a production timing benchmark',rows,pageErrors:errors},null,2));console.log('SOURCED_MEDIA_REVIEW_PASS',JSON.stringify({projects:rows.length,originalPhotoReader:true,sourceCredits:true,errors}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
