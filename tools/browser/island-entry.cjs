// npm deps: playwright-core and @sparticuz/chromium (or CHROMIUM_PATH).
// Run against a built Pages preview; no reduced-asset or reduced-quality flags.
// ORBITA_TEST_URL=http://127.0.0.1:4182/ NODE_PATH=... node tools/browser/island-entry.cjs
// ENTRY_PROTOCOL_FIXTURE=1 isolates parent/island lifecycle from cockpit GPU cost.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
(async()=>{
 const browser=await playwright.launch({executablePath:process.env.CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 const watchdog=setTimeout(()=>{console.error('ENTRY_TIMEOUT');browser.close().finally(()=>process.exit(1));},Number(process.env.ENTRY_TIMEOUT_MS||600000));
 try{
  const page=await browser.newPage({viewport:{width:400,height:240}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>errors.push('renderer-crash'));
  if(process.env.ENTRY_PROTOCOL_FIXTURE)await page.route('**/assets/immersive/index.html*',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><body style="background:#02040a;color:white">Cockpit protocol fixture<script>
   const send=type=>parent.postMessage({type},location.origin);
   send('ORBITA_SPACE_FRAME_READY');
   addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==location.origin)return;
    if(e.data.type==='ORBITA_HX9_ENTER'){
     send('ORBITA_SPACE_ENGAGE');setTimeout(()=>send('ORBITA_SPACE_WARP_COMPLETE'),100);
    }
    // Deliberately delay cleanup: revealing the prepared island must NOT wait.
    if(e.data.type==='ORBITA_SPACE_RETIRE')setTimeout(()=>send('ORBITA_SPACE_RELEASED'),2000);
   });
   setInterval(()=>send('ORBITA_SPACE_FRAME_PROGRESS'),1500);
  </script>`}));
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'?hx9DiagnosticSpeed=30',{waitUntil:'domcontentloaded'});
  const documentId=await page.evaluate(()=>window.__entryTestDocument=Math.random());
  // No click, pointer event, keyboard event or synthetic ready state is sent.
  await page.waitForFunction(()=>!!window.__orbitaRendererInfo,{},{timeout:180000});
  const canvas=await page.locator('#root canvas').elementHandle();
  assert.ok(canvas,'An island Canvas must be allocated automatically behind the cockpit');
  assert.equal(await page.locator('#orbita-early-entry').isVisible(),true);
  // Readiness is published in useFrame; React's scheduler-cleanup effect runs
  // just afterwards. Observe both instead of racing the effect in this test.
  await page.waitForFunction(()=>window.__orbitaEntryGate?.ready && window.__orbitaHiddenRenderBudget?.status==='suspended',{},{timeout:480000});
  const prepared=await page.evaluate(()=>({gate:window.__orbitaEntryGate,paint:window.__orbitaIslandFirstPaint,render:window.__orbitaRendererInfo(),budget:window.__orbitaHiddenRenderBudget,shaders:window.__orbitaEntryShaders}));
  assert.equal(prepared.paint.status,'ready');assert.equal(prepared.gate.progress,100);
  assert.equal(prepared.render.contextLost,false);assert.equal(prepared.budget.status,'suspended');
  if(process.env.ENTRY_REPORT_PATH){const fs=require('node:fs'),path=require('node:path');fs.mkdirSync(path.dirname(process.env.ENTRY_REPORT_PATH),{recursive:true});fs.writeFileSync(process.env.ENTRY_REPORT_PATH,JSON.stringify(prepared,null,2));}
  console.log('PREPARED_WITHOUT_CLICK',JSON.stringify(prepared));
  await page.keyboard.press('j');
  await page.waitForFunction(()=>document.getElementById('orbita-early-entry')?.hidden===true,{},{timeout:30000});
  assert.equal(await canvas.evaluate(n=>n.isConnected),true,'Handoff must reuse the very same Canvas');
  assert.equal(await page.evaluate(()=>window.__entryTestDocument),documentId,'No navigation/reload on entry');
  assert.equal(await page.locator('#orbita-fallback').isVisible(),false);
  assert.equal(await page.locator('text=Đang hoàn tất tiếp đất…').count(),0);
  await page.waitForFunction(()=>!document.getElementById('orbita-early-entry'),{},{timeout:30000});
  assert.equal(await canvas.evaluate(n=>n.isConnected),true,'Ship retirement cannot remount the island');
  assert.equal((await page.evaluate(()=>window.__orbitaRendererInfo())).contextLost,false);
  assert.deepEqual(errors,[]);
  console.log('ISLAND_ENTRY_BROWSER_PASS: automatic full-DPR preparation, same-document same-Canvas reveal before retirement, no flat fallback');
 }finally{clearTimeout(watchdog);await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
