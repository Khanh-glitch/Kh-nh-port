import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('../source/node_modules/playwright')
mkdirSync('hx9-warp-evidence',{recursive:true})
// Native Metal remains the default used by CI. Local offline QA may supply a
// Chromium executable and opt into SwiftShader; those timings are not native GPU evidence.
const software=process.env.ORBITA_SWIFTSHADER==='1'
const browser=await chromium.launch({headless:true,executablePath:process.env.ORBITA_CHROMIUM || undefined,args:software
 ? ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 : ['--enable-webgl','--ignore-gpu-blocklist','--use-angle=metal']})
const page=await browser.newPage({viewport:{width:800,height:600},deviceScaleFactor:1})
const cdp=process.env.ORBITA_CPU_PROFILE==='1' ? await page.context().newCDPSession(page) : null
const report={errors:[],events:[],shipFrames:[]}
let incrementalProgress=null,renderProgress=null,paintProgress=null,shipProgress=null,gateProgress=null
page.on('console',message=>{
 const text=message.text()
 if(text.startsWith('[HX9-INCREMENTAL] ')){try{incrementalProgress=JSON.parse(text.slice(18))}catch{}}
 if(text.startsWith('[HX9-RENDER] ')){try{renderProgress=JSON.parse(text.slice(13))}catch{}}
 if(text.startsWith('[HX9-PAINT] ')){try{paintProgress=JSON.parse(text.slice(12))}catch{}}
 if(text.startsWith('[HX9-SHIP] ')){try{shipProgress=JSON.parse(text.slice(11));report.shipFrames.push(shipProgress)}catch{}}
 if(text.startsWith('[HX9-GATE] ')){try{gateProgress=JSON.parse(text.slice(11))}catch{}}
})
page.on('pageerror',e=>report.errors.push(String(e)))
await page.addInitScript(()=>{
 if(window!==window.top)return
 // Capture *where* the browser blocks rather than attributing a frame gap to
 // the GPU solely from rAF timing. Instrumentation exists only in this test.
 window.__warpProfile={calls:{},longTasks:[],animationFrames:[]}
 for(const ctor of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
   if(!ctor)continue
   for(const name of Object.getOwnPropertyNames(ctor.prototype)){
     if(name==='constructor')continue
     const original=Object.getOwnPropertyDescriptor(ctor.prototype,name)?.value
     if(typeof original!=='function'||!Object.hasOwn(ctor.prototype,name))continue
     ctor.prototype[name]=function(...args){
       const started=performance.now()
       try{return original.apply(this,args)}finally{
         const duration=performance.now()-started
         const calls=window.__warpProfile.calls
         const record=calls[name] ||= {count:0,totalMs:0,maxMs:0,slow:[]}
         record.count++;record.totalMs+=duration;record.maxMs=Math.max(record.maxMs,duration)
         if(duration>=100&&record.slow.length<12)record.slow.push({at:Math.round(performance.timeOrigin+started),ms:Math.round(duration)})
       }
     }
   }
 }
 try{new PerformanceObserver(list=>{for(const e of list.getEntries())
   window.__warpProfile.longTasks.push({at:Math.round(performance.timeOrigin+e.startTime),ms:Math.round(e.duration)})
 }).observe({type:'longtask',buffered:true})}catch{}
 try{new PerformanceObserver(list=>{for(const e of list.getEntries()){
   window.__warpProfile.animationFrames.push({at:Math.round(performance.timeOrigin+e.startTime),
     ms:Math.round(e.duration),blockingMs:Math.round(e.blockingDuration),
     scripts:Array.from(e.scripts??[],s=>({ms:Math.round(s.duration),source:s.sourceURL?.slice(-160),function:s.sourceFunctionName,invoker:s.invokerType})).sort((a,b)=>b.ms-a.ms).slice(0,5)})
 }}).observe({type:'long-animation-frame',buffered:true})}catch{}
 window.__warpAudit={events:[],gaps:[]};let last=0
 function frame(t){if(last)window.__warpAudit.gaps.push({at:performance.timeOrigin+t,dt:t-last});last=t;requestAnimationFrame(frame)}requestAnimationFrame(frame)
 window.addEventListener('message',e=>{
   if(e.data?.type==='HX9_TEST_AUDIT')window.__warpAudit.events.push(e.data.event)
   if(['ORBITA_SPACE_FRAME_READY','ORBITA_SPACE_ENGAGE','ORBITA_SPACE_WARP_COMPLETE'].includes(e.data?.type))window.__warpAudit.events.push({type:e.data.type,at:performance.timeOrigin+performance.now(),ready:window.__orbitaEntryGate?.ready===true})
 })
})
try{
 await page.goto(process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4173/?hx9DiagnosticSpeed=25',{waitUntil:'domcontentloaded',timeout:120000})
 await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered===true,null,{timeout:240000})
 const frame=page.frames().find(f=>f.url().includes('immersive/index.html'))
 if(!frame)throw Error('Spaceship frame missing')
 await frame.evaluate(async()=>{
   const flight=(await import('ship/lib/flight')).flight, node=document.querySelector('.hx9-app')
   let active=false,last=0,lastWall=0,frames=0,maxGap=0,first=0
   function tick(t){if(active){const now=performance.now(),wallGap=lastWall?now-lastWall:0;lastWall=now;const gap=last?t-last:0;if(last)maxGap=Math.max(maxGap,gap,wallGap);else first=t;last=t;frames++;if(frames<=10||frames%20===0)console.info('[HX9-SHIP]',JSON.stringify({frames,gapMs:Math.round(gap),wallGapMs:Math.round(wallGap),maxGap:Math.round(maxGap),speed:flight.speed,jump:node.dataset.jump,ready:node.dataset.islandReady,at:performance.timeOrigin+now}))}requestAnimationFrame(tick)}
   requestAnimationFrame(tick)
   new MutationObserver(()=>{
     const state=node.dataset.jump
     if(state==='charging'&&!active){active=true;last=0;lastWall=0;frames=0;maxGap=0}
     parent.postMessage({type:'HX9_TEST_AUDIT',event:{type:state,at:performance.timeOrigin+performance.now(),ready:node.dataset.islandReady==='true',speed:flight.speed,canvas:!!document.querySelector('canvas'),shipFrameCount:frames,shipMaxGapMs:Math.round(maxGap),shipDurationMs:Math.round(last-first)}},location.origin)
   }).observe(node,{attributes:true,attributeFilter:['data-jump']})
 })
 if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start')}
 await page.frameLocator('iframe[title*="spaceship cockpit"]').locator('.hx9-enter').click({timeout:90000})
 await page.waitForSelector('[data-orbita-space-entry="true"]',{state:'detached',timeout:120000})
 await page.waitForTimeout(1200)
 const result=await page.evaluate(()=>({audit:window.__warpAudit,paint:window.__orbitaIslandFirstPaint,gate:window.__orbitaEntryGate,incremental:window.__orbitaIslandIncremental,profile:window.__warpProfile}))
 report.events=result.audit.events;report.paint=result.paint;report.gate=result.gate;report.incremental=result.incremental;report.profile=result.profile
 const begin=report.events.find(e=>e.type==='ORBITA_SPACE_ENGAGE'), charging=report.events.find(e=>e.type==='charging'),flash=report.events.find(e=>e.type==='flash'),end=report.events.find(e=>e.type==='ORBITA_SPACE_WARP_COMPLETE')
 if(!begin||!charging||!charging.canvas||!flash||!flash.ready||!end||!end.ready)throw Error('Warp ordering or real gate failed')
 if(flash.speed<9)throw Error('Flash started before visible warp acceleration')
 const gaps=result.audit.gaps.filter(x=>x.at>=begin.at&&x.at<=end.at+1000).map(x=>x.dt).sort((a,b)=>a-b)
 report.timing={chargeMs:Math.round(flash.at-begin.at),flashMs:Math.round(end.at-flash.at),maxGapMs:Math.round(gaps.at(-1)??0),p95Ms:Math.round(gaps[Math.floor(gaps.length*.95)]??0),frames:gaps.length,warpSpeedAtFlash:flash.speed,shipMaxGapMs:flash.shipMaxGapMs,shipFrameCount:flash.shipFrameCount,shipDurationMs:flash.shipDurationMs}
 if(report.errors.length)throw Error('Browser page errors')
 // A structurally correct handoff is not a performance pass if it visibly freezes.
 if(report.timing.shipMaxGapMs>250 || report.timing.shipFrameCount<10)throw Error('Spaceship frame gap exceeded 250ms or insufficient frames')
 if(report.timing.flashMs>900)throw Error('Flash to island exceeded 900ms')
 console.log('HX9_WARP_PASS '+JSON.stringify(report))
}catch(e){
 report.error=String(e)
 report.stoppedAt=Date.now()
 report.lastIncrementalProgress=incrementalProgress
 report.lastRenderProgress=renderProgress
 report.lastPaintProgress=paintProgress
 report.lastShipProgress=shipProgress
 report.lastGateProgress=gateProgress
 try{report.diagnostic=await Promise.race([page.evaluate(()=>({gate:window.__orbitaEntryGate,paint:window.__orbitaIslandFirstPaint,events:window.__warpAudit?.events,incremental:window.__orbitaIslandIncremental,profile:window.__warpProfile})),new Promise((_,reject)=>setTimeout(()=>reject(Error('diagnostic timed out')),5000))])}catch{}
 const profile=report.profile??report.diagnostic?.profile
 const summary={error:report.error,timing:report.timing,events:report.events,cpu:report.cpu,
   calls:profile?.calls,longTasks:profile?.longTasks?.sort((a,b)=>b.ms-a.ms).slice(0,15),animationFrames:profile?.animationFrames?.sort((a,b)=>b.ms-a.ms).slice(0,5)}
 console.error('HX9_WARP_FAIL '+JSON.stringify(summary));process.exitCode=1
}finally{
 if(cdp)try{const result=await Promise.race([cdp.send('Profiler.stop'),new Promise((_,reject)=>setTimeout(()=>reject(Error('CPU profiler stop timed out')),5000))]);writeFileSync('hx9-warp-evidence/cpu-profile.json',JSON.stringify(result.profile))}catch(e){report.cpuProfileError=String(e)}
 writeFileSync('hx9-warp-evidence/result.json',JSON.stringify(report,null,2));await Promise.race([browser.close(),new Promise(resolve=>setTimeout(resolve,5000))])
}
