// Integrated root regression, not the standalone cockpit frame: warm-up app
// HTML must load behind the ship without ever painting over its profile text.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1568,height:980}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{window.__orbitaProbe=true});
 await page.route(/^https:\/\/(mathpath\.mencan308\.workers\.dev|apex-chaos\.pages\.dev|ripple-five-xi\.vercel\.app|soul-of-hero\.vercel\.app|heroes-assemble\.onrender\.com)\//,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>html{background:#ff00e8;color:#00ff9b;font:bold 26px monospace}</style>QA PRELOAD PAINT PROBE — NOT LIVE GAMEPLAY'}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'?hx9DiagnosticSpeed=30',{waitUntil:'domcontentloaded',timeout:120000});
 const ship=page.locator('#orbita-early-frame').contentFrame();
 await ship.locator('.ed-creator').waitFor({timeout:180000});
 await page.waitForFunction(()=>document.querySelectorAll('[data-product-frame]').length===5,null,{timeout:240000});
 await ship.locator('.sd-screen-2 [data-editorial-focus]').click();
 await ship.locator('body').evaluate(()=>new Promise(resolve=>{const poll=()=>{const r=window.__orbitaReadingLive;if(r?.mode===2&&r.position.reduce((a,x,i)=>a+(x-r.target[i])**2,0)<.000001)resolve();else setTimeout(poll,100)};poll()}));
 const out='docs/verification/creator-focus/';fs.mkdirSync(out,{recursive:true});
 const state=await page.evaluate(()=>{const host=document.querySelector('[data-product-previews]'),s=getComputedStyle(host),r=host.getBoundingClientRect();return {host:{display:s.display,visibility:s.visibility,isolation:s.isolation,zIndex:s.zIndex,rect:[r.x,r.y,r.width,r.height]},frames:[...host.querySelectorAll('iframe')].map(f=>({id:f.dataset.productFrame,src:f.src})),earlyZ:getComputedStyle(document.querySelector('#orbita-early-entry')).zIndex}});
 await page.screenshot({path:out+(process.argv.includes('--diagnose')?'integrated-before-layer-fix.png':'integrated-profile-no-leak.png'),timeout:90000});
 if(process.argv.includes('--diagnose')){await page.evaluate(()=>document.querySelector('[data-product-previews]').style.display='none');await page.screenshot({path:out+'integrated-preview-hidden-diagnostic.png',timeout:90000});console.log('DIAGNOSIS',JSON.stringify(state));return;}
 assert.equal(state.host.display,'none','Warm apps must be mounted but not painted during cockpit mode');assert.equal(state.host.isolation,'isolate','Child Html z-index must be contained below cockpit');assert.equal(state.frames.length,5);
 const sessions=await page.locator('[data-product-frame]').evaluateAll(frames=>frames.map((f,i)=>(f.__qaSession='preloaded-'+i)));
 // Instrument only host visibility for a phase transition, keeping the real
 // root/scene mounted. Do not launch warp or certify external app gameplay.
 const result={result:'PASS_INTEGRATED_COCKPIT_OCCLUSION',...state,sessions,pageErrors:errors,remoteGameplayVerified:false};
 fs.writeFileSync(out+'preview-occlusion.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);console.log(JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
