import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const {chromium}=require('../source/node_modules/playwright')
mkdirSync('browser-evidence/entry',{recursive:true})
const browser=await chromium.launch({headless:true,args:[
  '--enable-webgl','--use-gl=angle','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
]})
const results={jsErrors:[],failedRequests:[],events:[],route:'real-first-space-then-island'}
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  page.setDefaultTimeout(100000)
  page.on('pageerror',e=>results.jsErrors.push(String(e)))
  page.on('requestfailed',req=>{
    if(req.url().includes('immersive')||req.url().includes('esm.sh'))
      results.failedRequests.push(req.url().slice(0,160))
  })
  await page.addInitScript(()=>{
    const seen={firstSpaceMessageAt:0,firstIslandCanvasAt:0,islandBeforeSpace:false}
    Object.defineProperty(window,'__orbitaEntryFirstPaintAudit',{
      value:seen,writable:false,
    })
    window.addEventListener('message',e=>{
      if(e.data?.type==='ORBITA_SPACE_FRAME_READY' && !seen.firstSpaceMessageAt)
        seen.firstSpaceMessageAt=performance.now()
    })
    const observe=()=>{
      const check=()=>{
        if(seen.firstIslandCanvasAt||!document.querySelector('#root canvas'))return
        seen.firstIslandCanvasAt=performance.now()
        seen.islandBeforeSpace=!seen.firstSpaceMessageAt
      }
      const mo=new MutationObserver(check)
      mo.observe(document.documentElement,{childList:true,subtree:true})
      check()
    }
    if(document.readyState==='loading')
      document.addEventListener('DOMContentLoaded',observe,{once:true})
    else observe()
  })
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded',timeout:120000})
  // The legacy ORBITA loader must NEVER paint. It is still allowed as a
  // hidden DOM node to retain real module-error recovery and CDN retry.
  const legacyBoot=await page.evaluate(()=>{
    const node=document.getElementById('orbita-loading')
    return {
      exists:!!node,
      display:node?getComputedStyle(node).display:'missing',
      hasError:!!node?.classList.contains('is-error'),
      visible:!!node&&getComputedStyle(node).display!=='none',
    }
  })
  results.legacyBoot=legacyBoot
  if(legacyBoot.visible||legacyBoot.hasError)
    throw Error('Old ORBITA text loader or error obscures first cosmic paint: '+
      JSON.stringify(legacyBoot))
  // A module-based standalone import map is parsed after DOMContentLoaded.
  // DOMContentLoaded is NOT evidence that React has mounted. First wait for
  // the exact real spaceship-first root, not a synthetic progress timer.
  const mounted=await page.waitForSelector(
    '[data-orbita-space-entry="true"]',{timeout:90000})
  if(!mounted)throw Error('Public page did not mount spaceship-first entry')
  const entryCount=await page.locator('[data-orbita-space-entry="true"]').count()
  if(entryCount!==1)throw Error('Multiple or missing spaceship-first entries')
  const spaceship=await page.waitForFunction(()=>{
    const g=window.__orbitaEntryGate
    return g?.shipRendered===true || g?.status==='ship-failed'
  },null,{timeout:85000,polling:400}).then(v=>v.jsonValue())
  if(spaceship===false)throw Error('Ship intro did not resolve')
  const probe=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    firstPaint:window.__orbitaEntryFirstPaintAudit,
    island:window.__orbitaIslandFirstPaint??null,
  }))
  if(probe.gate?.status==='ship-failed'){
    results.first=probe
    throw Error('Real spaceship first frame failed; no false-ready or bypass allowed')
  }
  results.first=probe
  await page.screenshot({path:'browser-evidence/entry/01-real-spaceship-first.png',timeout:120000})
  if(probe.firstPaint.islandBeforeSpace||
      !probe.firstPaint.firstSpaceMessageAt)
    throw Error('Full island map appeared before real ship first frame')
  // Measured island readiness, not a timer and not a synthetic percentage:
  // every boot stage committed AND confirmed by a real presented frame, the
  // Reality Rewrite pre-armed, the shader programs resident for the DEFAULT
  // framebuffer, real frames on screen. The final per-cent is deliberately not
  // part of this verdict — it is the pre-reveal drawing-buffer step-up, which
  // runs during the warp so the flash can never precede it.
  await page.waitForFunction(()=>{
    const g=window.__orbitaEntryGate
    return g?.enterable===true||g?.ready===true
  },null,{timeout:175000,polling:350})
  const gate=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    island:window.__orbitaIslandFirstPaint,
    boot:window.__orbitaBoot??null,
    firstPaint:window.__orbitaEntryFirstPaintAudit,
  }))
  results.ready=gate
  if(!gate.gate?.shipRendered||!gate.gate?.islandBuilt||
      gate.boot?.stageConfirmed!==gate.boot?.stagesTotal||
      !(gate.gate.progress>=85&&gate.gate.progress<=100)||
      gate.firstPaint.islandBeforeSpace)
    throw Error('Entry is a fake timer instead of confirmed dual-scene readiness: '+
      JSON.stringify({gate:gate.gate,boot:gate.boot}).slice(0,1500))
  const shipFrame=page.frameLocator('iframe[title*="spaceship cockpit"]')
  const enter=shipFrame.locator('.energy-gate button.btn-primary')
  await enter.waitFor({state:'visible',timeout:45000})
  if(await enter.isDisabled())throw Error('Authentic ready gate never enabled spacecraft entry')
  await page.screenshot({path:'browser-evidence/entry/02-loaded-and-actually-enterable.png',timeout:120000})
  await enter.click({timeout:45000})
  // The warp now closes the distance in step with the remaining measured
  // loading, and the flash fires only when the island reports that its reveal
  // frame is fully resident at the exact drawing-buffer ratio the visitor will
  // see. This is the handshake that replaced the old fixed 1900 ms lead.
  await page.waitForFunction(()=>{
    const g=window.__orbitaEntryGate
    return g?.ready===true&&g?.progress===100
  },null,{timeout:120000,polling:250})
  results.reveal=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    island:window.__orbitaIslandFirstPaint,
    boot:window.__orbitaBoot??null,
  }))
  if(results.reveal.island?.status!=='ready'||
      results.reveal.gate?.islandReady!==true)
    throw Error('Island never confirmed its own reveal frame: '+
      JSON.stringify(results.reveal).slice(0,1200))
  await page.waitForFunction(async()=>{
    const {useStore}=await import('orbita/store')
    return useStore.getState().phase==='playing'
  },null,{timeout:40000,polling:300})
  // Store phase changes before React unmounts the spaceship iframe. A
  // screenshot taken immediately here would falsely certify an island that
  // is not yet visibly presented. Await the ACTUAL DOM handoff and one
  // compositor paint, then capture the authentic island.
  await page.waitForSelector('[data-orbita-space-entry="true"]',{
    state:'detached',timeout:60000,
  })
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('#root canvas')
    if(!canvas)return false
    const rect=canvas.getBoundingClientRect()
    return rect.width>200 && rect.height>200 &&
      getComputedStyle(canvas).display!=='none'
  },null,{timeout:30000,polling:300})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(
    ()=>requestAnimationFrame(resolve))))
  results.entered=true
  results.visibleIsland=await page.evaluate(()=>({
    shipIframeCount:document.querySelectorAll('iframe[title*="spaceship cockpit"]').length,
    rootCanvasCount:document.querySelectorAll('#root canvas').length,
    phase:'playing',
  }))
  if(results.visibleIsland.shipIframeCount!==0 ||
      results.visibleIsland.rootCanvasCount<1)
    throw Error('Ship did not visually hand off to authentic island')
  await page.screenshot({path:'browser-evidence/entry/03-original-island-after-ship-warp.png',timeout:120000})
  console.log('SPACE_FIRST_REAL_LOADER_PASS '+JSON.stringify(results))
  if(results.jsErrors.length)process.exitCode=2
}catch(error){
  results.error=String(error)
  console.error('SPACE_FIRST_REAL_LOADER_FAILED '+JSON.stringify(results).slice(0,9000))
  process.exitCode=3
}finally{
  writeFileSync('browser-evidence/entry/first-paint-test.json',JSON.stringify(results,null,2))
  await browser.close()
}
