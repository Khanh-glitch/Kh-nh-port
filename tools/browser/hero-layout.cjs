// Check the three distinct hero regions, controls and navigation at each viewport.
const {chromium}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const width=Number(process.env.PORT_WIDTH||1039),heights={320:568,390:844,768:600,1039:566,1280:800,1559:849},height=heights[width]||800;
 const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-content').parentElement).display==='none',null,{timeout:45000});
 const art=await p.locator('.hero-art').boundingBox(),intro=await p.locator('.hero-intro').boundingBox(),mixer=await p.locator('.hero-mixer').boundingBox();
 assert(art.width>width*.5 && art.y+art.height<=intro.y+1,'art should occupy its own large region above the intro');
 if(width>=768){assert(art.x+art.width<=mixer.x && intro.x+intro.width<=mixer.x,'mixer must not overlap the art or introduction');assert(mixer.width>=width*.23&&mixer.width<=width*.36,'desktop mixer should occupy roughly 30% of the width');}
 assert.equal(await p.locator('nav[aria-label="Chuyển mục"]').getAttribute('data-floating'),'false');
 const positions=await p.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}};return {nav:r(document.querySelector('nav[aria-label="Chuyển mục"]')),action:r(document.querySelector('a[href="#heroes-preview"]'))}});
 assert(positions.nav.top>=positions.action.bottom,`navigation covers hero actions: ${JSON.stringify(positions)}`);
 assert(positions.action.bottom<=height,`game action outside first screen: ${JSON.stringify(positions)}`);
 await p.screenshot({path:`.cache/recruiter-audit/hero-new-nav-${width}.png`});
 if(width>=768){const fader=p.getByRole('slider',{name:'Fader Sóng'});assert.equal(await fader.inputValue(),'35');await fader.focus();await p.keyboard.press('ArrowUp');assert.notEqual(await fader.inputValue(),'35');}
 await p.getByRole('link',{name:'Xem gameplay ↗'}).click();await p.waitForFunction(()=>{const r=document.querySelector('#heroes-preview').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
 await p.waitForFunction(()=>document.querySelector('nav[aria-label="Chuyển mục"]').dataset.floating==='true');
 await p.getByRole('navigation',{name:'Chuyển mục'}).getByRole('button',{name:'Đến Âm nhạc'}).click();await p.waitForFunction(()=>{const r=document.querySelector('#music').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0},null,{timeout:15000});
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForFunction(()=>document.querySelector('nav[aria-label="Chuyển mục"]').dataset.floating==='false',null,{timeout:15000});
 assert.deepEqual(errors,[]);console.log('HERO_CHANNEL_NAV_PASS',width);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
