// Keyboard and accessible-name regression against the built standalone 2D app.
const {chromium:pw}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await pw.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4181/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e&&getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});
 const buttons=page.locator('#music button[aria-label^="Phát từ đoạn"]');assert.equal(await buttons.count(),64);
 const first=buttons.first();await first.scrollIntoViewIfNeeded();await first.focus();assert.equal(await first.getAttribute('tabindex'),'0');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Phát từ đoạn 2 trên 64');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#music')?.textContent.includes('Đang phát bản thu gốc'),null,{timeout:30000});

 const fader=page.getByRole('slider',{name:'Fader Sóng'});await fader.focus();const prior=await fader.inputValue();await page.keyboard.press('ArrowUp');assert.notEqual(await fader.inputValue(),prior);
 const video=page.getByLabel('Video gameplay Heroes Assemble, không có âm thanh');await video.scrollIntoViewIfNeeded();await video.focus();await page.keyboard.press('Space');
 await page.waitForFunction(()=>{const v=document.querySelector('.heroes-film video');return v && !v.paused && v.currentTime>.2},null,{timeout:30000});
 await video.evaluate(el=>el.pause());

 assert.ok(await page.getByRole('heading',{level:1}).count());console.log('LITE_KEYBOARD_SEEK_AND_CONTROLS_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
