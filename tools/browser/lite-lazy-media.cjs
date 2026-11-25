// Ensure cockpit's portfolio artwork does not compete with first-frame model loading.
const {chromium}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--no-sandbox']});try{
 const page=await browser.newPage(),requests=[],errors=[];page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('pageerror',e=>errors.push(String(e)));
 const html=`<!doctype html><base href="/assets/immersive/"><canvas width="1536" height="730"></canvas><script type="module">import {createPortfolioSurface} from './src/lite-portfolio.js';const port=createPortfolioSurface(document.querySelector('canvas'),{reduced:true,invalidate:()=>{}});port.focus(true);port.setFocused(true);port.paint(performance.now());window.port=port;</script>`;
 await page.route('**/assets/immersive/test-lazy.html',r=>r.fulfill({status:200,contentType:'text/html',body:html}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/test-lazy.html');await page.waitForFunction(()=>window.port);
 assert.equal(requests.filter(r=>r.includes('/portfolio/')&&r.endsWith('.webp')).length,0,'no project images required on hero');
 await page.evaluate(()=>{port.go('selected-work');port.paint(performance.now())});
 await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/portfolio/neu-ngay-mai.webp')));
 assert.deepEqual(errors,[]);console.log('COCKPIT_MEDIA_LOAD_ON_DEMAND_PASS',JSON.stringify(requests.filter(r=>r.endsWith('.webp'))));
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
