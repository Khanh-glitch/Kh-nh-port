import {createRequire} from 'node:module'
import {mkdirSync,writeFileSync} from 'node:fs'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '../source/node_modules/playwright')
mkdirSync('browser-evidence/entry',{recursive:true})
const browser=await chromium.launch({headless:true,args:[
  '--enable-webgl','--use-gl=angle','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
]})
const results={jsErrors:[],failedRequests:[],modelRequests:[],modelResponses:[],consoleErrors:[],events:[],route:'real-first-space-three-displays-desktop-portrait'}
let page=null,shipFrame=null,mobilePage=null
const shipProbe=()=>{
    const seen={firstSpaceMessageAt:0,firstIslandCanvasAt:0,islandBeforeSpace:false}
    Object.defineProperty(window,'__orbitaEntryFirstPaintAudit',{
      value:seen,writable:false,
    })
    window.__orbitaShipDiagnostics={progress:[],failed:[],messages:[]}
    window.addEventListener('orbita-hx9-progress',e=>window.__orbitaShipDiagnostics.progress.push(String(e.detail||'')))
    window.addEventListener('ORBITA_SPACE_LOCAL_FAILED',()=>window.__orbitaShipDiagnostics.failed.push('ORBITA_SPACE_LOCAL_FAILED'))
    window.addEventListener('message',e=>{
      if(e.data?.type==='ORBITA_SPACE_FRAME_READY' && !seen.firstSpaceMessageAt)
        seen.firstSpaceMessageAt=performance.now()
      if(e.data?.type==='ORBITA_SPACE_RENDERER_FAILED')window.__orbitaShipDiagnostics.failed.push(e.data.reason||'renderer-failed')
      if(e.data?.type?.startsWith('ORBITA_SPACE_'))window.__orbitaShipDiagnostics.messages.push(e.data.type)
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
  }
try{
  page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  page.setDefaultTimeout(100000)
  page.on('pageerror',e=>results.jsErrors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')results.consoleErrors.push(m.text().slice(0,300))})
  page.on('request',r=>{if(/\/model\/(seat|dashboard|controls|structure|shell|glass)\.glb/.test(r.url()))results.modelRequests.push(r.url())})
  page.on('response',r=>{if(/\/model\/(seat|dashboard|controls|structure|shell|glass)\.glb/.test(r.url()))results.modelResponses.push({url:r.url(),status:r.status()})})
  page.on('requestfailed',req=>{
    if(req.url().includes('immersive')||req.url().includes('esm.sh'))
      results.failedRequests.push(req.url().slice(0,160))
  })
  await page.addInitScript(shipProbe)
  await page.goto('http://127.0.0.1:4173/?hx9DiagnosticSpeed=6',{waitUntil:'domcontentloaded',timeout:120000})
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
  await page.waitForSelector('iframe[src*="assets/immersive/index.html"]',{timeout:90000})
  shipFrame=page.frameLocator('iframe[src*="assets/immersive/index.html"]')
  await shipFrame.locator('.space-host canvas').waitFor({state:'visible',timeout:45000})
  const earlyUI=await shipFrame.locator('body').evaluate(body=>({
    status:body.querySelectorAll('.hx9-status').length,
    actions:body.querySelectorAll('.hx9-actions').length,
    enterButtons:body.querySelectorAll('.hx9-enter').length
  }))
  results.earlyUI=earlyUI
  if(earlyUI.status||earlyUI.actions||earlyUI.enterButtons)
    throw Error('React text overlay covers the ship during assembly: '+JSON.stringify(earlyUI))
  await page.screenshot({path:'browser-evidence/entry/00-assembly-no-react-overlay.png',timeout:120000})
  let spaceship
  try{
    spaceship=await page.waitForFunction(()=>{
      const g=window.__orbitaEntryGate
      return g?.shipRendered===true || g?.status==='ship-failed'
    },null,{timeout:315000,polling:400}).then(v=>v.jsonValue())
  }catch(error){
    results.shipDiagnostic=await shipFrame.locator('body').evaluate(body=>({
      progress:window.__orbitaShipDiagnostics?.progress||[],
      failed:window.__orbitaShipDiagnostics?.failed||[],
      messages:window.__orbitaShipDiagnostics?.messages||[],
      hx9:window.__orbitaHx9||null,
      batches:Object.keys(window.__orbitaHx9Batches||{}),
      fallback:document.querySelector('.space-host')?.dataset.fallback||null,
      canvas:[...body.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height})),
      readyState:document.readyState
    }))
    results.gate=await page.evaluate(()=>window.__orbitaEntryGate||null)
    await page.screenshot({path:'browser-evidence/entry/01-ship-timeout-diagnostic.png',timeout:120000})
    throw error
  }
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
  await shipFrame.locator('.ex-panel').first().waitFor({state:'visible',timeout:90000})
  const displayAudit=await shipFrame.locator('.ex-panel').evaluateAll(nodes=>nodes.map(node=>({
    label:node.getAttribute('aria-label'),
    text:node.innerText,
    visible:node.getBoundingClientRect().width>0&&getComputedStyle(node).visibility!=='hidden'
  })))
  results.screens=displayAudit
  if(displayAudit.length!==3||displayAudit.some(x=>!x.visible)||
    !displayAudit[0].text.toLocaleUpperCase().includes('LÊ QUỐC KHÁNH')||
    !displayAudit[1].text.toLocaleLowerCase().includes('heroes assemble')||
    !/readme/i.test(displayAudit[2].label||''))
    throw Error('The three physical recruiter displays did not present real portfolio content: '+JSON.stringify(displayAudit))
  const shipBody=await shipFrame.locator('body').innerText()
  if(/Hành trình đang hình thành|Đang chuẩn bị ghế phi công|BƯỚC VÀO ORBITA/.test(shipBody))
    throw Error('A blocking React loader or duplicate entry CTA remains visible')
  await page.screenshot({path:'browser-evidence/entry/01-real-spaceship-first.png',timeout:120000})
  if(!probe.gate?.shipRendered||probe.firstPaint.islandBeforeSpace||
      !probe.firstPaint.firstSpaceMessageAt)
    throw Error('The three-screen audit did not follow a real ship first frame')
  results.shipReady=probe.gate
  // Evidence for the inside-the-cockpit camera and the preparation pipeline:
  // the ship frame records a compact trail while the assembly is filmed.
  const shipFrameObj=page.frames().find(x=>x.url().includes('/assets/immersive/index.html'))
  if(shipFrameObj){
    results.cockpitTrail=await shipFrameObj.evaluate(()=>window.__orbitaCockpitTrail??null).catch(()=>null)
    results.cockpitView=await shipFrameObj.evaluate(()=>window.__orbitaCockpitView??null).catch(()=>null)
    results.shipStages=await shipFrameObj.evaluate(()=>window.__orbitaShipStages??null).catch(()=>null)
  }
  await page.screenshot({path:'browser-evidence/entry/02-loaded-three-physical-displays.png',timeout:120000})

  // Portrait acceptance: the same three real screens must remain readable
  // inside the original cockpit; no mobile-only React loader is permitted.
  // The desktop page is closed first: a phone does not hold two live copies of
  // a 52 MB cockpit, and keeping both starves the software renderer so that the
  // second navigation fails for reasons that have nothing to do with portrait.
  await page.close()
  page=null
  mobilePage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
  mobilePage.on('pageerror',e=>results.jsErrors.push('mobile: '+String(e)))
  mobilePage.on('console',m=>{if(m.type()==='error')results.consoleErrors.push('mobile: '+m.text().slice(0,300))})
  await mobilePage.addInitScript(shipProbe)
  await mobilePage.goto('http://127.0.0.1:4173/?hx9DiagnosticSpeed=6',{waitUntil:'domcontentloaded',timeout:90000})
  await mobilePage.waitForSelector('[data-orbita-space-entry="true"]',{timeout:90000})
  await mobilePage.waitForSelector('iframe[src*="assets/immersive/index.html"]',{timeout:90000})
  const mobileShip=mobilePage.frameLocator('iframe[src*="assets/immersive/index.html"]')
  await mobileShip.locator('.space-host canvas').waitFor({state:'visible',timeout:45000})
  const mobileEarly=await mobileShip.locator('body').evaluate(body=>({
    status:body.querySelectorAll('.hx9-status').length,
    actions:body.querySelectorAll('.hx9-actions').length,
    buttons:body.querySelectorAll('.hx9-enter').length
  }))
  if(mobileEarly.status||mobileEarly.actions||mobileEarly.buttons)
    throw Error('Portrait ship has a blocking React overlay: '+JSON.stringify(mobileEarly))
  await mobilePage.screenshot({path:'browser-evidence/entry/04-mobile-assembly-no-react-overlay.png',timeout:120000})
  results.mobileEarly=mobileEarly
  // Portrait boot used to stall without any evidence at all: capture the same
  // ship diagnostics the desktop phase reports, then fail with the real reason.
  const capturePortrait=async()=>{
    results.mobileGate=await mobilePage.evaluate(()=>({
      gate:window.__orbitaEntryGate??null,
      firstPaint:window.__orbitaEntryFirstPaintAudit??null,
      island:window.__orbitaIslandFirstPaint??null,
      iframes:document.querySelectorAll('iframe[src*="assets/immersive/index.html"]').length,
    })).catch(e=>({probeError:String(e)}))
    const ship=mobilePage.frames().find(x=>x.url().includes('/assets/immersive/index.html'))
    if(ship)results.mobileShipDiagnostic=await ship.evaluate(()=>({
      hx:window.__orbitaHx9??null,
      painted:window.__orbitaSpacePainted===true,
      localFailed:document.querySelector('.space-host')?.dataset.fallback||null,
      batches:Object.keys(window.__orbitaHx9Batches??{}),
      diagnostics:window.__orbitaShipDiagnostics??null,
      canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height,visible:c.getBoundingClientRect().width>0})),
      body:document.body.innerText.slice(0,700),
    })).catch(e=>({probeError:String(e)}))
    await mobilePage.screenshot({path:'browser-evidence/entry/06-mobile-ship-timeout.png',timeout:120000}).catch(()=>{})
  }
  try{
    await mobilePage.waitForFunction(()=>{
      const g=window.__orbitaEntryGate
      return g?.shipRendered===true || g?.status==='ship-failed'
    },null,{timeout:315000,polling:400})
  }catch(error){
    await capturePortrait()
    throw error
  }
  const portraitGate=await mobilePage.evaluate(()=>window.__orbitaEntryGate?.status||null)
  if(portraitGate==='ship-failed'){
    await capturePortrait()
    throw Error('Portrait ship reported a real renderer failure: '+
      JSON.stringify(results.mobileShipDiagnostic?.diagnostics?.failed||[]))
  }
  await mobileShip.locator('.ex-panel').first().waitFor({state:'visible',timeout:150000})
  const mobileScreens=await mobileShip.locator('.ex-panel').evaluateAll(nodes=>nodes.map(node=>({
    label:node.getAttribute('aria-label'),
    text:node.innerText,
    visible:node.getBoundingClientRect().width>0&&getComputedStyle(node).visibility!=='hidden'
  })))
  results.mobileScreens=mobileScreens
  if(mobileScreens.length!==3||mobileScreens.some(x=>!x.visible)||
    !mobileScreens[0].text.toLocaleUpperCase().includes('LÊ QUỐC KHÁNH')||
    !mobileScreens[1].text.toLocaleLowerCase().includes('heroes assemble')||
    !/readme/i.test(mobileScreens[2].label||''))
    throw Error('Portrait recruiter displays failed: '+JSON.stringify(mobileScreens))
  await mobilePage.screenshot({path:'browser-evidence/entry/05-mobile-three-physical-displays.png',timeout:120000})
  await mobilePage.close()
  console.log('SPACE_FIRST_REAL_LOADER_PASS '+JSON.stringify(results))
  if(results.jsErrors.length)process.exitCode=2
}catch(error){
  results.error=String(error)
  if(page){
    try{results.parentDiagnostic=await page.evaluate(()=>({
      gate:window.__orbitaEntryGate??null,
      firstPaint:window.__orbitaEntryFirstPaintAudit??null,
      island:window.__orbitaIslandFirstPaint??null,
      entryCount:document.querySelectorAll('[data-orbita-space-entry="true"]').length,
      shipFrames:document.querySelectorAll('iframe[src*="assets/immersive/index.html"]').length,
    }))}catch(e){results.parentDiagnosticError=String(e)}
    try{
      const f=page.frames().find(x=>x.url().includes('/assets/immersive/index.html'))
      if(f)results.shipDiagnostic=await f.evaluate(()=>({
        hx:window.__orbitaHx9??null,
        painted:window.__orbitaSpacePainted===true,
        localFailed:!!document.querySelector('.space-host')?.dataset.fallback,
        batches:Object.keys(window.__orbitaHx9Batches??{}),
        canvas:[...document.querySelectorAll('canvas')].map(c=>({width:c.width,height:c.height,visible:c.getBoundingClientRect().width>0})),
        body:document.body.innerText.slice(0,900),
      }))
    }catch(e){results.shipDiagnosticError=String(e)}
  }
  console.error('SPACE_FIRST_REAL_LOADER_FAILED '+JSON.stringify(results).slice(0,12000))
  process.exitCode=3
}finally{
  writeFileSync('browser-evidence/entry/first-paint-test.json',JSON.stringify(results,null,2))
  await browser.close()
}
