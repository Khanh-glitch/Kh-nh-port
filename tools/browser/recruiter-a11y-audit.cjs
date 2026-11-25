// Recruiter-focused standalone and basic-view checks. axe is an automated
// signal, not a WCAG conformance assessment or a screen-reader test.
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
const axe=require.resolve('axe-core/axe.min.js');
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
try{
 for(const cfg of [{name:'2d-desktop',width:1440,height:900},{name:'2d-mobile',width:390,height:844}].filter(c=>!process.argv[2]||process.argv[2]===c.name)){
  const page=await browser.newPage({viewport:{width:cfg.width,height:cfg.height},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const start=Date.now();await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e && getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});
  const loaded=Date.now()-start;await page.addScriptTag({path:axe});
  const data=await page.evaluate(async()=>{
   const results=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
   const sections=['music','events','games','video'].map(id=>{const el=document.getElementById(id);return {id,heading:el?.querySelector('h2')?.innerText,links:[...el.querySelectorAll('a[href]')].map(a=>({text:a.innerText.trim(),href:a.href}))}});
   return {title:document.title,lang:document.documentElement.lang,dimensions:{viewport:innerWidth,document:document.documentElement.scrollWidth},images:[...document.images].map(i=>({src:i.getAttribute('src'),alt:i.getAttribute('alt'),loaded:i.complete&&i.naturalWidth>0})),headings:[...document.querySelectorAll('h1,h2')].map(e=>e.innerText),sections,violations:results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,examples:v.nodes.map(n=>n.target)})),incomplete:results.incomplete.map(v=>v.id)};
  });
  await page.screenshot({path:'.cache/recruiter-audit/'+cfg.name+'.png',fullPage:false});console.log('A11Y_AUDIT',JSON.stringify({name:cfg.name,loadedMs:loaded,errors,...data}));await page.close();
 }
 if(!process.argv[2]||process.argv[2]==='basic-mobile'){
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.route('**/assets/immersive/index.html*',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>test cockpit</title>'}));
 await page.goto(process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});const frame=page.locator('iframe[title="Buồng lái HX—9"]').contentFrame();await frame.locator('body').waitFor({state:'attached'});await frame.locator('body').evaluate(()=>parent.postMessage({type:'ORBITA_SPACE_RENDERER_FAILED',reason:'audit-simulated'},location.origin));await page.getByRole('button',{name:'XEM HỒ SƠ CƠ BẢN'}).click();await page.addScriptTag({path:axe});
 const basic=await page.evaluate(async()=>{const r=await axe.run(document.querySelector('#orbita-fallback'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});const el=document.querySelector('#orbita-fallback');return {visible:getComputedStyle(el).display!=='none',focus:document.activeElement?.id,textLength:el.innerText.length,anchors:el.querySelectorAll('a[href]').length,horizontalOverflow:document.documentElement.scrollWidth>innerWidth,violations:r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length,examples:v.nodes.map(n=>n.target)})),incomplete:r.incomplete.map(v=>v.id)}});
 await page.screenshot({path:'.cache/recruiter-audit/basic-mobile.png'});console.log('BASIC_VIEW_SIMULATED_FAILURE_AUDIT',JSON.stringify(basic));await page.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
