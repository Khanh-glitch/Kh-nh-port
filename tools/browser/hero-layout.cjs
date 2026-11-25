// Preserve the original full-screen effect; the navigation must never cover hero actions.
const {chromium}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const width=Number(process.env.PORT_WIDTH||1039),heights={320:568,390:844,768:600,1039:566,1280:800,1559:849},height=heights[width]||800;
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-content').parentElement).display==='none',null,{timeout:45000});
 const box=await p.locator('.hero-canvas').boundingBox();assert(box.width>=width*.98,'hero canvas must span the screen');
 assert.equal(await p.locator('nav[aria-label="Chuyển mục"]').getAttribute('data-floating'),'false');
 const positions=await p.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}};return {nav:r(document.querySelector('nav[aria-label="Chuyển mục"]')),action:r(document.querySelector('a[href="#heroes-preview"]'))}});
 assert(positions.nav.top>=height-1,`navigation enters first screen: ${JSON.stringify(positions)}`);
 assert(positions.action.bottom<=height,`game action outside first screen: ${JSON.stringify(positions)}`);
 await p.screenshot({path:`.cache/recruiter-audit/hero-new-nav-${width}.png`});
 if(width>=768){const fader=p.getByRole('slider',{name:'Fader Sóng'});assert.equal(await fader.inputValue(),'35');await fader.focus();await p.keyboard.press('ArrowUp');assert.notEqual(await fader.inputValue(),'35');}
 await p.getByRole('link',{name:'Chơi game ↗'}).click();await p.waitForFunction(()=>{const r=document.querySelector('#heroes-preview').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
 await p.waitForFunction(()=>document.querySelector('nav[aria-label="Chuyển mục"]').dataset.floating==='true');
 await p.getByRole('navigation',{name:'Chuyển mục'}).getByRole('button',{name:'Đến Âm nhạc'}).click();await p.waitForFunction(()=>{const r=document.querySelector('#music').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForFunction(()=>document.querySelector('nav[aria-label="Chuyển mục"]').dataset.floating==='false',null,{timeout:15000});
 assert.deepEqual(errors,[]);console.log('HERO_CHANNEL_NAV_PASS',width);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
