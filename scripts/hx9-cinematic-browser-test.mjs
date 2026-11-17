import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_MODULE || '../source/node_modules/playwright')
mkdirSync('hx9-evidence',{recursive:true})
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const data={errors:[],phases:[],failed:[]}
const page=await browser.newPage({viewport:{width:1100,height:720},deviceScaleFactor:1})
page.on('pageerror',e=>data.errors.push(String(e)))
page.on('requestfailed',r=>{if(r.url().includes('/model/'))data.failed.push(r.url()+':'+r.failure()?.errorText)})
await page.addInitScript(()=>{
  window.__hx9Frames=[];let last=0
  function frame(now){if(last)window.__hx9Frames.push(now-last);last=now;requestAnimationFrame(frame)}
  requestAnimationFrame(frame)
  if(window===window.top){window.__hx9Order={ship:0,island:0};window.addEventListener('message',e=>{if(e.data?.type==='ORBITA_SPACE_FRAME_READY'&&!window.__hx9Order.ship)window.__hx9Order.ship=performance.now()});new MutationObserver(()=>{if(!window.__hx9Order.island&&document.querySelector('#root canvas'))window.__hx9Order.island=performance.now()}).observe(document,{subtree:true,childList:true})}
})
try{
 await page.goto('http://127.0.0.1:4173/?hx9DiagnosticSpeed=6',{waitUntil:'domcontentloaded',timeout:120000})
 await page.waitForSelector('iframe[title*="spaceship cockpit"]',{timeout:90000})
 const frame=await (await page.$('iframe[title*="spaceship cockpit"]')).contentFrame()
 await frame.evaluate(()=>{window.__hx9Frames=[];let last=0;function loop(t){if(last)window.__hx9Frames.push(t-last);last=t;requestAnimationFrame(loop)}requestAnimationFrame(loop)})
 await frame.waitForFunction(()=>window.__orbitaHx9?.loaded>=1&&!window.__orbitaHx9?.complete,null,{timeout:180000})
 const early=await frame.evaluate(()=>({status:document.querySelectorAll('.hx9-status').length,actions:document.querySelectorAll('.hx9-actions').length,buttons:document.querySelectorAll('.hx9-enter').length,loaded:window.__orbitaHx9?.loaded}))
 data.early=early
 if(early.status||early.actions||early.buttons)throw Error('React HUD obscures assembly '+JSON.stringify(early))
 await page.screenshot({path:'hx9-evidence/assembly-without-screen-space-copy.png',timeout:120000})
 // The model and fabrication pipeline is intentionally frozen. Wait for all
 // six original parts to finish preparing before measuring the cinematic.
 await frame.waitForFunction(()=>window.__orbitaHx9?.loaded===6&&!window.__orbitaHx9?.complete,null,{timeout:315000})
 for(const [name,time] of [['seat',1.2],['dashboard',2.1],['controls',3.2],['structure',4.4],['shell',5.6],['glass',6.7],['pilot',16.3]]){
  await frame.waitForFunction(t=>window.__orbitaHx9?.time>=t,time,{timeout:90000})
  const stats=await frame.evaluate(()=>({hx:window.__orbitaHx9,frames:window.__hx9Frames.length,maxGap:Math.round(Math.max(0,...window.__hx9Frames))}))
  data.phases.push({name,...stats})
  // Screenshot readback can itself fence the GPU for seconds; keep the
  // no-stall measurement free from capture operations during the sequence.
 }
 data.gaps=await frame.evaluate(()=>{const a=window.__hx9Frames.slice().sort((x,y)=>x-y);return {max:Math.max(...a),p95:a[Math.floor(a.length*.95)],frames:a.length}})
 await page.screenshot({path:'hx9-evidence/pilot.png',timeout:120000})
 await frame.waitForFunction(()=>document.querySelectorAll('.ex-panel').length===3&&[...document.querySelectorAll('.ex-panel')].every(x=>x.getBoundingClientRect().width>0),null,{timeout:90000})
 data.screens=await frame.evaluate(()=>[...document.querySelectorAll('.ex-panel')].map(x=>({label:x.getAttribute('aria-label'),text:x.innerText})))
 if(!data.screens[0]?.text.includes('LÊ QUỐC KHÁNH')||!data.screens[1]?.text.includes('Que Quá Quao')||!data.screens[2]?.text.includes('KHÁM PHÁ'))throw Error('Recruiter triad did not render real portfolio evidence')
 await page.waitForFunction(()=>window.__orbitaEntryGate?.ready===true,null,{timeout:480000})
 await frame.waitForFunction(()=>window.__orbitaHx9?.complete===true,null,{timeout:120000})
 await frame.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true})))
 data.gate=await page.evaluate(()=>({gate:window.__orbitaEntryGate,order:window.__hx9Order}))
 if(!data.gate.order.ship||data.gate.order.island<data.gate.order.ship)throw Error('Orbita mounted before completed cinematic')
 await page.waitForSelector('[data-orbita-space-entry="true"]',{state:'detached',timeout:120000})
 await page.waitForFunction(()=>{
  const canvas=document.querySelector('#root canvas')
  if(!canvas)return false
  const rect=canvas.getBoundingClientRect()
  return rect.width>200&&rect.height>200&&getComputedStyle(canvas).display!=='none'
 },null,{timeout:30000})
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 data.entered=true
 data.visibleIsland=await page.evaluate(()=>({
  shipIframeCount:document.querySelectorAll('iframe[title*="spaceship cockpit"]').length,
  rootCanvasCount:document.querySelectorAll('#root canvas').length,
  phase:'playing',
 }))
 if(data.visibleIsland.shipIframeCount!==0||data.visibleIsland.rootCanvasCount<1)
  throw Error('Ship did not visually hand off to the authentic island')
 await page.screenshot({path:'hx9-evidence/island-after-ship-warp.png',timeout:120000})
 if(data.errors.length||data.failed.length)throw Error('Browser error or model request failed')
 console.log('HX9_CINEMATIC_PASS '+JSON.stringify(data))
}catch(e){try{const f=page.frames().find(f=>f.url().includes('immersive'));data.diagnostic=f?await f.evaluate(()=>({hx:window.__orbitaHx9,painted:window.__orbitaSpacePainted,text:document.body.innerText,frames:window.__hx9Frames?.length})):null}catch{}data.error=String(e);console.error('HX9_CINEMATIC_FAILED '+JSON.stringify(data));process.exitCode=1}finally{writeFileSync('hx9-evidence/result.json',JSON.stringify(data,null,2));await browser.close()}
