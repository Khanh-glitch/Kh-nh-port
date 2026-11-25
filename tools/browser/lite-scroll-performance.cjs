// Synthetic wheel-input timing. Headless results are environment-specific.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--no-sandbox']});try{
 const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'});const errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html');await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-content').parentElement).display==='none',null,{timeout:45000});await p.waitForTimeout(3000);
 for(const [name,selector] of [['hero','.lite-hero'],['selected-work','#selected-work'],['music','#music']]){
  await p.locator(selector).evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY));await p.waitForTimeout(1000);
  const start=await p.evaluate(()=>scrollY);await p.evaluate(()=>{window.__frames=[];window.__prev=0;window.__measuring=true;function frame(t){if(!window.__measuring)return;if(window.__prev)window.__frames.push(t-window.__prev);window.__prev=t;requestAnimationFrame(frame)}requestAnimationFrame(frame)});
  await p.mouse.move(1100,400);for(let i=0;i<10;i++){await p.mouse.wheel(0,90);await p.waitForTimeout(80)}await p.waitForTimeout(1300);
  const result=await p.evaluate(()=>{window.__measuring=false;const v=window.__frames.sort((a,b)=>a-b);return {end:scrollY,samples:v.length,p50:+v[Math.floor(v.length*.5)].toFixed(1),p95:+v[Math.floor(v.length*.95)].toFixed(1),over50:v.filter(x=>x>50).length}});assert.ok(result.end>start+200,JSON.stringify({name,start,...result}));console.log('SCROLL_PROFILE',name,JSON.stringify({start,...result}));
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
