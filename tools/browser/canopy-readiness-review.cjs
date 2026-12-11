// Real cockpit runtime; deliberately controlled readiness messages are TEST ONLY.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],audio=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.url().includes('island-still-loading.mp3'))audio.push({url:r.url(),status:r.status()})});
 await page.addInitScript(()=>{
  window.__orbitaProbe=true;window.__qaWarnings=0;window.__qaControlReadiness=true;
  window.addEventListener('message',e=>{if(e.data?.type==='ORBITA_SPACE_READY'&&window.__qaControlReadiness)Object.defineProperty(e,'data',{value:{...e.data,ready:false,progress:37}})},true);
  window.addEventListener('orbita-island-not-ready',()=>window.__qaWarnings++);
 });
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 const ship=page.mainFrame();
 await ship.waitForFunction(()=>window.__orbitaHx9?.complete&&window.__orbitaProbeCanopy,null,{timeout:120000});
 await ship.waitForFunction(()=>document.querySelector('.hx9-app')?.dataset.islandReady==='false');
 await ship.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{source:parent,origin:location.origin,data:{type:'ORBITA_SPACE_READY',ready:false,progress:37,status:'loading'}})));
 await ship.waitForFunction(()=>window.__orbitaProbeCanopyProgress===37);
 await ship.waitForTimeout(150);
 fs.mkdirSync('docs/verification/crosshair-preview',{recursive:true});const out='docs/verification/crosshair-preview/';
 const img=await ship.evaluate(()=>window.__orbitaProbeCanopy.toDataURL());fs.writeFileSync(out+'canopy-controlled-37.png',Buffer.from(img.split(',')[1],'base64'));
 await ship.evaluate(()=>document.activeElement?.blur());await ship.locator('canvas').first().press('KeyJ');
 await ship.waitForFunction(()=>window.__qaWarnings>0);
 await ship.waitForTimeout(150);
 const warn=await ship.evaluate(()=>window.__orbitaProbeCanopy.toDataURL());fs.writeFileSync(out+'canopy-controlled-warning.png',Buffer.from(warn.split(',')[1],'base64'));
 await ship.waitForTimeout(1500);
 assert.equal(await ship.locator('.hx9-app').getAttribute('data-jump'),'idle','Early press never queues departure');
 assert(audio.some(r=>r.status===200||r.status===206),'Supplied voice is fetched locally');
 const calibration=await ship.evaluate(()=>{const c=window.__orbitaProbeCanopy,x=c.getContext('2d');return {size:[c.width,c.height],left:[...x.getImageData(10,10,1,1).data],right:[...x.getImageData(c.width-10,10,1,1).data]}});assert(calibration.left[0]>calibration.right[0],'Measured progress light appears left of readiness edge');
 await page.screenshot({path:out+'cockpit-controlled-readiness.png',timeout:60000});
 console.log('CANOPY_READINESS_PASS',JSON.stringify({calibration,audio,errors}));assert.deepEqual(errors,[]);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
