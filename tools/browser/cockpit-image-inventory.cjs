// Audit actual Screen 02 image elements for all authored catalog entries.
// Local server timing is diagnostic only, not a production/mobile benchmark.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],failedRequests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&/\.(?:webp|png|jpg)(?:\?|$)/.test(r.url()))failedRequests.push({url:r.url(),status:r.status()})});
 await page.addInitScript(()=>{window.__orbitaProbe=true});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 await page.waitForFunction(()=>window.__orbitaHx9?.complete&&document.querySelector('.sd-select')?.options.length===26,null,{timeout:120000});
 const catalog=await page.locator('.sd-select option').evaluateAll(options=>options.map(o=>({id:o.value,label:o.textContent})));
 const rows=[];
 for(const item of catalog){
  await page.locator('.sd-select').selectOption(item.id);
  const view=await page.locator('.sd-stage').evaluate(async stage=>{
   const start=performance.now(),imgs=[...stage.querySelectorAll('img')];
   await Promise.all(imgs.map(i=>Promise.race([i.decode().catch(()=>{}),new Promise(resolve=>setTimeout(resolve,5000))])));
   return {stage:stage.firstElementChild?.className,waitMs:Math.round(performance.now()-start),images:imgs.map(i=>({src:i.currentSrc||i.src,width:i.naturalWidth,height:i.naturalHeight,complete:i.complete,connected:i.isConnected,loaded:i.complete&&i.naturalWidth>0})),videoSources:[...stage.querySelectorAll('video')].map(v=>v.currentSrc||v.src)};
  });
  rows.push({...item,...view});
 }
 const result={scope:'Actual built standalone cockpit Screen02; loopback server; NOT a production network benchmark',projects:rows.length,withImage:rows.filter(r=>r.images.length).length,withoutImage:rows.filter(r=>!r.images.length).map(r=>({id:r.id,label:r.label,stage:r.stage,videoSources:r.videoSources})),imageFailures:rows.flatMap(r=>r.images.filter(i=>!i.loaded).map(i=>({project:r.id,...i}))),failedRequests,pageErrors:errors,rows};
 fs.mkdirSync('docs/verification/cockpit-media',{recursive:true});fs.writeFileSync('docs/verification/cockpit-media/image-inventory.json',JSON.stringify(result,null,2));
 assert.equal(result.projects,26);assert.deepEqual(result.imageFailures,[]);assert.deepEqual(failedRequests,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({projects:result.projects,withImage:result.withImage,withoutImage:result.withoutImage.map(r=>r.id),imageFailures:result.imageFailures,failedRequests,pageErrors:errors}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
