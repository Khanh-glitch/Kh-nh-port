// Fault injection verifies the *real entry shell* surfaces the actual reason
// and Retry replaces the iframe. Not a WebGL/hardware failure reproduction.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));let attempts=0;
 await page.route('**/assets/immersive/index.html*',route=>{attempts++;return route.fulfill({contentType:'text/html',body:`<!doctype html><script>parent.postMessage({type:'ORBITA_SPACE_RENDERER_FAILED',reason:${JSON.stringify(attempts===1?'module-load: Failed to fetch runtime module':'webgl-context-lost')}},location.origin)</script>`})});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4185/')+'?for=ux&lang=vi');
 const detail=page.locator('[data-cockpit-failure-detail]');await detail.waitFor({state:'visible',timeout:60000});await detail.locator('summary').click();assert.match(await detail.innerText(),/module-load: Failed to fetch runtime module/);
 await page.getByRole('button',{name:'THỬ LẠI BẢN 3D',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-cockpit-failure-detail]')?.textContent.includes('webgl-context-lost'),null,{timeout:30000});assert.equal(attempts,2);assert.deepEqual(errors,[]);
 console.log('COCKPIT_STARTUP_ERROR_PASS: authenticated reason visible; Retry replaces failed frame (fault injection, not hardware verification)');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
