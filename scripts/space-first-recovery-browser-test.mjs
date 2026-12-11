import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const {chromium}=require('../source/node_modules/playwright')
const evidence='browser-evidence/entry-recovery'
mkdirSync(evidence,{recursive:true})
const browser=await chromium.launch({headless:true,args:[
  '--enable-webgl','--use-gl=angle','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--ignore-gpu-blocklist'
]})
const report={viewport:'mobile-390x844',motion:'reduced-motion visitor',
  failureInjected:'critical HX-9 seat, both .glb and .glb.gz paths until Retry',
  falseReadyNeverAllowed:true,checks:[],jsErrors:[],blockedModels:[],retryTransport:[]}
const seatModel=/\/assets\/immersive\/model\/seat\.glb(?:\.gz)?(?:\?.*)?$/
const isSeat=url=>seatModel.test(url)
try{
  const page=await browser.newPage({viewport:{width:390,height:844},
    deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(85000)
  page.on('pageerror',e=>report.jsErrors.push(String(e)))
  await page.addInitScript(()=>{
    if(window!==top)return
    window.__orbitaShipDiagnostics={failed:[],messages:[],firstShipFrameAt:0,firstIslandCanvasAt:0}
    const observe=()=>{
      const check=()=>{
        if(!window.__orbitaShipDiagnostics.firstIslandCanvasAt&&document.querySelector('#root canvas'))
          window.__orbitaShipDiagnostics.firstIslandCanvasAt=performance.now()
      }
      new MutationObserver(check).observe(document.documentElement,{childList:true,subtree:true})
      check()
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observe,{once:true})
    else observe()
    window.addEventListener('message',e=>{
      if(e.origin!==location.origin || e.source!==document.querySelector('iframe[src*="assets/immersive/index.html"]')?.contentWindow)return
      if(['ORBITA_SPACE_FIRST_FRAME','ORBITA_SPACE_FRAME_READY'].includes(e.data?.type)&&!window.__orbitaShipDiagnostics.firstShipFrameAt)
        window.__orbitaShipDiagnostics.firstShipFrameAt=performance.now()
      if(e.data?.type==='ORBITA_SPACE_RENDERER_FAILED')
        window.__orbitaShipDiagnostics.failed.push(e.data.reason||'renderer-failed')
      if(e.data?.type?.startsWith('ORBITA_SPACE_'))
        window.__orbitaShipDiagnostics.messages.push(e.data.type)
    })
  })
  const signals=()=>page.evaluate(()=>window.__orbitaShipDiagnostics?.messages??[])
  page.on('requestfailed',q=>{
    if(isSeat(q.url()))(report.failedRequests??=[]).push(q.url())
  })
  let blockModels=true
  page.on('response',r=>{
    if(!blockModels&&isSeat(r.url())&&r.ok())
      report.retryTransport.push({url:r.url(),status:r.status(),wire:/\.glb\.gz(?:\?|$)/.test(r.url())?'gzip':'raw'})
  })
  // In Pages, modern Chromium requests the .gz sidecar, not the original
  // .glb. The raw variant is selected on hosts/browsers without sidecars.
  // Intercept both choices; a raw-only route never exercised the network
  // failure on the deployed build. Only a necessary model, not CSS/JS or
  // the iframe itself, is made unavailable.
  await page.route(seatModel,async route=>{
    if(blockModels){
      report.blockedModels.push(route.request().url())
      await route.abort('failed')
    }else await route.continue()
  })
  const frameSelector='iframe[src*="assets/immersive/index.html"]'
  await page.goto('http://127.0.0.1:4173/?hx9DiagnosticSpeed=6',
    {waitUntil:'domcontentloaded',timeout:120000})
  await page.waitForSelector('[data-orbita-space-entry="true"]',{timeout:70000})
  const initial=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    legacy:document.getElementById('orbita-loading')
      ?getComputedStyle(document.getElementById('orbita-loading')).display:'removed',
  }))
  if(initial.legacy!=='none'&&initial.legacy!=='removed')
    throw Error('Legacy loading text appears during a cockpit fault')
  if(initial.gate?.ready)throw Error('False ready before any spaceship render')
  report.checks.push('no-legacy-spinner-or-false-ready')

  const failed=await page.waitForFunction(()=>window.__orbitaEntryGate?.status==='ship-failed',
    null,{timeout:70000,polling:350}).then(()=>true,()=>false)
  if(!failed){
    report.debug=await page.evaluate(()=>({
      gate:window.__orbitaEntryGate??null,
      diagnostics:window.__orbitaShipDiagnostics??null,
      rootText:document.body?.innerText.slice(0,900),
    })).catch(e=>({probeError:String(e)}))
    await page.screenshot({path:evidence+'/mobile-failed-first-request.png',timeout:25000}).catch(()=>{})
    throw Error('No explicit recoverable ship state after blocking the actual seat transport')
  }
  if(!report.blockedModels.length||!report.failedRequests?.length)
    throw Error('Ship failure was not tied to the injected required model request')
  report.checks.push('ship-loading-error-is-explicit')

  const retry=page.getByRole('button',{name:'THỬ LẠI BẢN 3D',exact:true})
  const islandFallback=page.getByRole('button',{name:/^(?:THỬ VÀO ĐẢO 3D|VÀO ĐẢO 3D|ĐANG DỰNG ĐẢO)$/})
  await retry.waitFor({state:'visible',timeout:7000})
  await islandFallback.waitFor({state:'visible',timeout:7000})
  const fallbackInfo=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    island:window.__orbitaIslandFirstPaint??null,
    canvas:document.querySelectorAll('#root canvas').length
  }))
  const fallbackLabel=(await islandFallback.textContent()).trim()
  if(fallbackInfo.gate?.ready||fallbackInfo.gate?.islandReady||
    fallbackInfo.island?.status==='ready'||fallbackInfo.canvas)
    throw Error('Failed cockpit prepared/unlocked the island before a user requested it')
  if(fallbackLabel!=='THỬ VÀO ĐẢO 3D')
    throw Error('Failed cockpit should offer an on-demand island, not an already unlocked entry')
  report.checks.push('recovery-ui-shows-before-any-optional-island-gpu-work')
  blockModels=false
  await retry.tap()
  try{
    await page.waitForFunction(()=>window.__orbitaEntryGate?.shipRendered===true,
      null,{timeout:230000,polling:350})
    const ship=page.frames().find(frame=>frame.url().includes('/assets/immersive/index.html'))
    if(!ship)throw Error('Recovered cockpit iframe is missing')
    await ship.waitForFunction(()=>window.__orbitaHx9?.complete===true,
      null,{timeout:40000,polling:300})
  }catch(error){
    report.retryDebug=await page.evaluate(()=>window.__orbitaEntryGate??null).catch(e=>({probeError:String(e)}))
    const ship=page.frames().find(frame=>frame.url().includes('/assets/immersive/index.html'))
    if(ship)report.retryShipDebug=await ship.evaluate(()=>({
      hx:window.__orbitaHx9??null,batches:Object.keys(window.__orbitaHx9Batches??{}),
      canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height})),
    })).catch(e=>({probeError:String(e)}))
    await page.screenshot({path:evidence+'/mobile-retry-timeout.png',timeout:12000}).catch(()=>{})
    throw error
  }
  if(!report.retryTransport.length)throw Error('Retry painted without a successful real seat model transfer')
  report.checks.push('mobile-ship-retry-renders-original-galaxy')

  // Successful retry follows the normal automatic background preparation
  // contract (already present on main): never demand an obsolete Explore tap
  // to mount the island, and never permit an unsolicited warp.
  if((await signals()).includes('ORBITA_SPACE_ENGAGE'))
    throw Error('Retry launched the ship without visitor input')
  await page.screenshot({path:evidence+'/mobile-recovered-cockpit.png',timeout:24000})
  await page.waitForFunction(()=>{
    const g=window.__orbitaEntryGate,paint=window.__orbitaIslandFirstPaint
    return g?.ready===true&&g.islandReady===true&&paint?.status==='ready'&&
      paint.frames>1&&paint.width>250
  },null,{timeout:270000,polling:350})
  report.retryReadiness=await page.evaluate(()=>({
    gate:window.__orbitaEntryGate,
    island:window.__orbitaIslandFirstPaint,
    diagnostics:window.__orbitaShipDiagnostics,
    canvasCount:document.querySelectorAll('#root canvas').length,
  }))
  const {firstShipFrameAt,firstIslandCanvasAt}=report.retryReadiness.diagnostics
  if(!firstShipFrameAt||!firstIslandCanvasAt||firstIslandCanvasAt<firstShipFrameAt)
    throw Error('Retry mounted the island before a genuine cockpit frame')
  if(report.retryReadiness.canvasCount!==1||(await signals()).includes('ORBITA_SPACE_ENGAGE'))
    throw Error('Background recovery duplicated the island or warped without visitor input')
  report.checks.push('retry-automatically-prepares-one-island-after-genuine-ship-frame')
  report.checks.push('recovered-island-physical-paint-required-before-warp')
  const explore=page.frameLocator(frameSelector).locator('.sd-touch-dock .sd-td-island')
  await explore.tap()
  await page.waitForFunction(()=>window.__orbitaShipDiagnostics?.messages?.includes('ORBITA_SPACE_ENGAGE'),
    null,{timeout:35000,polling:350})
  // Reduced motion is a real visitor preference, not a fake speed/ready flag.
  // It makes the mobile transition deterministic on a software CI renderer.
  await page.waitForSelector(frameSelector,{state:'detached',timeout:130000})
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('#root canvas')
    return !!canvas&&canvas.getBoundingClientRect().width>250
  },null,{timeout:90000,polling:400})
  report.checks.push('visitor-touch-launches-real-warp-and-island-visible')
  if(report.jsErrors.length)throw Error('Browser errors: '+report.jsErrors.join(';'))
  console.log('SPACE_FIRST_ERROR_RECOVERY_PASS '+JSON.stringify(report))
}catch(error){
  report.error=String(error)
  console.error('SPACE_FIRST_ERROR_RECOVERY_FAILED '+JSON.stringify(report))
  process.exitCode=2
}finally{
  writeFileSync(evidence+'/recovery.json',JSON.stringify(report,null,2))
  await browser.close()
}
