const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--no-sandbox']});try{
const reduced=process.argv[2]==='reduce',page=await b.newPage({viewport:{width:390,height:844},reducedMotion:reduced?'reduce':'no-preference'}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e&&getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});await page.waitForFunction(()=>document.querySelector('.hero-canvas').width>300,null,{timeout:10000});
await page.getByRole('link',{name:'Xem dự án tiêu biểu ↗'}).click();await page.waitForFunction(()=>{const r=document.querySelector('#selected-work').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
await page.getByRole('slider',{name:'Fader Sóng'}).focus();await page.keyboard.press('ArrowUp');assert.deepEqual(errors,[]);console.log('LITE_STARTUP_HERO_AND_CONTROLS_PASS',reduced?'reduced':'normal');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
