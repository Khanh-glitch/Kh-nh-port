// Keyboard and accessible-name regression against the built standalone 2D app.
const {chromium:pw}=require('playwright-core'),chrome=require('@sparticuz/chromium').default,assert=require('node:assert/strict');
(async()=>{const b=await pw.launch({executablePath:await chrome.executablePath(),headless:true,args:[...chrome.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4181/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e&&getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});
 const buttons=page.locator('#music button[aria-label^="Phát từ đoạn"]');assert.equal(await buttons.count(),64);
 const first=buttons.first();await first.scrollIntoViewIfNeeded();await first.focus();assert.equal(await first.getAttribute('tabindex'),'0');await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Phát từ đoạn 2 trên 64');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#music')?.textContent.includes('Đang phát bản thu gốc'),null,{timeout:30000});

 const fader=page.getByRole('slider',{name:'Fader Sóng'});await fader.focus();const prior=await fader.inputValue();await page.keyboard.press('ArrowUp');assert.notEqual(await fader.inputValue(),prior);
 const game=page.getByRole('button',{name:/Bắt đầu trận →/});await game.scrollIntoViewIfNeeded();await game.focus();await page.keyboard.press('Space');await page.getByRole('group',{name:'Chọn trận đấu mới'}).waitFor({timeout:60000});assert.equal(await page.getByLabel('Đấu sĩ').inputValue(),'kaito');await page.getByLabel('Đấu sĩ').selectOption('transon');await page.getByLabel('Đối thủ').selectOption('thienco');await page.getByLabel('Độ khó').selectOption('2');await page.getByRole('button',{name:/Bắt đầu trận mới/}).click();await page.waitForFunction(()=>document.querySelector('.heroes-duel-hud')?.textContent.includes('Captain War')&&document.querySelector('.heroes-duel-hud')?.textContent.includes('Ironotic'),null,{timeout:30000});
 assert.ok(await page.getByRole('heading',{level:1}).count());console.log('LITE_KEYBOARD_SEEK_AND_CONTROLS_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
