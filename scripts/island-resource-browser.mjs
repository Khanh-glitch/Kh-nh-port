import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const {chromium}=require('../source/node_modules/playwright')
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
const evidence={navigation:[],crashed:false,errors:[],samples:[]}
const dir='browser-evidence/island-handoff'
mkdirSync(dir,{recursive:true})
page.on('crash',()=>{evidence.crashed=true})
page.on('pageerror',e=>evidence.errors.push(String(e).slice(0,300)))
page.on('framenavigated',frame=>{if(frame===page.mainFrame())evidence.navigation.push(frame.url())})
await page.addInitScript(()=>{
  window.__handoffAudit={flatFlash:false,contextLoss:0}
  document.addEventListener('webglcontextlost',()=>window.__handoffAudit.contextLoss++,true)
  setInterval(()=>{const el=document.getElementById('orbita-fallback');if(el&&getComputedStyle(el).display!=='none')window.__handoffAudit.flatFlash=true},100)
})
try {
  const url='http://127.0.0.1:4173/?hx9DiagnosticSpeed=6'
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  await page.waitForFunction(()=>document.getElementById('orbita-early-entry')?.dataset.painted==='true',{},{timeout:180000})
  await page.waitForFunction(()=>document.getElementById('orbita-early-frame')?.contentWindow?.__orbitaHx9?.complete===true,{},{timeout:240000})
  await page.waitForFunction(()=>window.__orbitaEntryGate?.islandReady===false&&['preparing-visible-quality','confirming-visible-quality'].includes(window.__orbitaIslandFirstPaint?.status)&&window.__orbitaEntryGate?.ready===true,{},{timeout:480000})
  evidence.before=await page.evaluate(()=>({gate:window.__orbitaEntryGate,paint:window.__orbitaIslandFirstPaint,heap:performance.memory?.usedJSHeapSize??null,audit:window.__handoffAudit}))
  await page.screenshot({path:dir+'/cockpit.png',timeout:60000})
  await page.keyboard.press('j')
  await page.waitForFunction(()=>window.__orbitaIslandFirstPaint?.status==='ready'&&window.__orbitaShipGpuReleased===true&&!document.getElementById('orbita-early-frame'),{},{timeout:240000})
  await page.waitForFunction(()=>!document.querySelector('[data-orbita-space-entry="true"]'),{},{timeout:30000})
  assert.equal(page.url(),url,'Warp must keep the document')
  await page.screenshot({path:dir+'/island.png',timeout:60000})
  const duration=Number(process.env.ISLAND_SOAK_MS||120000)
  const start=Date.now()
  while(Date.now()-start<duration){
    evidence.samples.push(await page.evaluate(()=>({at:performance.now(),heap:performance.memory?.usedJSHeapSize??null,audit:window.__handoffAudit,paint:window.__orbitaIslandFirstPaint,shipReleased:window.__orbitaShipGpuReleased})))
    await page.waitForTimeout(5000)
  }
  assert.equal(evidence.crashed,false)
  assert.equal(evidence.navigation.length,1,'Unexpected main document navigation')
  assert.ok(evidence.samples.every(s=>!s.audit.flatFlash&&s.audit.contextLoss===0&&s.shipReleased))
  assert.equal(evidence.before.audit.flatFlash,false)
  console.log('browser handoff and soak completed')
} catch(error){evidence.failure=String(error);throw error}
finally{writeFileSync(dir+'/result.json',JSON.stringify(evidence,null,2));await browser.close()}
