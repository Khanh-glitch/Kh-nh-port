// Verify the shipped recruiter route separately from the GPU-heavy 3D entry.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const assert=require('node:assert/strict');
const axe=require.resolve('axe-core/axe.min.js');
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--no-sandbox']});
 try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:700}].filter(v=>!process.argv[2] || String(v.width)===process.argv[2])){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));
  const res=await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4181/')+'quick/',{waitUntil:'networkidle'});assert.equal(res.status(),200);
  await page.addScriptTag({path:axe});
  const d=await page.evaluate(async()=>{const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return {overflow:document.documentElement.scrollWidth>innerWidth, images:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src),links:[...document.querySelectorAll('a[href]')].length,violations:a.violations.map(v=>({id:v.id,nodes:v.nodes.length,examples:v.nodes.slice(0,2).map(n=>n.target)})),incomplete:a.incomplete.map(v=>v.id)}});
  assert.equal(d.overflow,false);assert.deepEqual(d.images,[]);assert.deepEqual(errors,[]);assert.deepEqual(d.violations,[]);assert.ok(!requests.some(u=>u.includes('/assets/immersive/index.html')));
  await page.screenshot({path:`.cache/recruiter-audit/quick-${viewport.width}-hero.png`});
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.className),'skip');
  await page.getByRole('link',{name:'Xem dự án tiêu biểu'}).click();assert.equal(new URL(page.url()).hash,'#du-an');
  await page.screenshot({path:`.cache/recruiter-audit/quick-${viewport.width}.png`});
  console.log('QUICK_BROWSER_PASS',JSON.stringify({viewport,requests:requests.length,...d}));await page.close();
 }
 if(process.argv[2] && process.argv[2] !== 'entry') return;
 const page=await browser.newPage();await page.route('**/assets/immersive/index.html*',r=>r.abort());await page.goto(process.env.ORBITA_TEST_URL||'http://127.0.0.1:4181/',{waitUntil:'domcontentloaded'});const entry=page.locator('a.quick-entry');assert.ok(await entry.isVisible());assert.equal(await entry.getAttribute('href'),'assets/immersive/lite/index.html');await page.evaluate(()=>document.body.classList.add('orbita-boot-failed'));assert.ok(await entry.isVisible(),'2D entry must remain visible after root boot failure');await entry.click();await page.waitForURL('**/assets/immersive/lite/index.html');await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e&&getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});assert.ok(await page.locator('#music').count());assert.ok(await page.locator('#games').count());assert.ok(await page.getByRole('heading',{level:1}).count());console.log('FULL_2D_ACCESS_WITH_FAILED_3D_PASS');await page.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
