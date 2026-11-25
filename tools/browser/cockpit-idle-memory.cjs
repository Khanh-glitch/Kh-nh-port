// Optional real-WebGL regression for the idle cockpit. This measures Chromium
// RSS in the single-process SwiftShader test harness, not actual GPU VRAM.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const rss=()=>execFileSync('ps',['-C','chromium','-o','rss='],{encoding:'utf8'}).trim().split(/\s+/).map(Number).reduce((a,b)=>a+b,0)/1024;
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});let crashed=false;const errors=[];
  page.on('crash',()=>{crashed=true});page.on('pageerror',error=>errors.push(String(error)));
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'?hx9DiagnosticSpeed=30');
  await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered===true,null,{timeout:220000});
  const first=rss();
  await page.waitForTimeout(25000);
  const state=await page.evaluate(()=>({gate:window.__orbitaEntryGate,canvas:document.querySelectorAll('#root canvas').length,frame:document.querySelector('iframe[title="Buồng lái HX—9"]')?.contentWindow?.__orbitaHx9}));
  assert.equal(state.gate.status,'awaiting-request');assert.equal(state.gate.ready,false);assert.equal(state.canvas,0);assert.equal(state.frame?.complete,true);assert.equal(crashed,false);assert.deepEqual(errors,[]);
  console.log('IDLE_COCKPIT_NO_ISLAND_PASS',JSON.stringify({rssAtReadyMiB:Math.round(first),rssAfter25sMiB:Math.round(rss()),state}));
 } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exit(1)});
