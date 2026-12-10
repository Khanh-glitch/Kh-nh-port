const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
(async()=>{const browser=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--no-sandbox']});try{
 const page=await browser.newPage(),base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4183/';
 await page.route('**/assets/immersive/index.html*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>Entry protocol fixture</body>'}));
 for(const [path,mode] of Object.entries(require('../../config/audience-routes.json'))){
  for(const slash of ['', '/']){const response=await page.request.get(base+path.slice(1)+slash,{maxRedirects:0});assert.equal(response.status(),302);assert.equal(response.headers().location,'/?for='+mode);}
  const request=page.waitForRequest(r=>r.url().includes('/assets/immersive/index.html'));
  await page.goto(base+path.slice(1)+'?lang=en');
  assert.equal(new URL(page.url()).searchParams.get('for'),mode);
  const ship=new URL((await request).url());assert.equal(ship.searchParams.get('for'),mode);assert.equal(ship.searchParams.get('lang'),'en');
  console.log('AUDIENCE_ENTRANCE',path,mode);
 }
 console.log('AUDIENCE_LINKS_BROWSER_PASS: production-equivalent redirects, trailing slash, language and first cockpit request');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
