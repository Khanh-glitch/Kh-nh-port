// Browser interaction smoke for the actual user-provided app, without WebGL.
const assert=require('node:assert/strict');
const {chromium:playwright}=require('playwright-core');const chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1100,height:700}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/lite/index.html');
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.ld-bar').parentElement.parentElement).display==='none',{},{timeout:20000});
 const fonts=await page.evaluate(async()=>{ await document.fonts.load('800 16px "Bricolage Grotesque Variable"'); return [...document.fonts].some(f=>f.family==='Bricolage Grotesque Variable' && f.status==='loaded') });assert(fonts);
 await page.locator('#music').scrollIntoViewIfNeeded();
 await page.locator('#music ol button').first().click();
 await page.getByRole('button',{name:'Phát bản thu Nếu Ngày Mai'}).click();
 await page.waitForFunction(()=>document.querySelector('#music')?.textContent.includes('Đang phát bản thu gốc'),null,{timeout:30000});
 await page.locator('#events').scrollIntoViewIfNeeded();
 assert((await page.locator('#events').innerText()).includes('mô phỏng'));
 await page.locator('#games').scrollIntoViewIfNeeded();
 const video=page.locator('#games .heroes-film video');await video.evaluate(el=>el.play());
 await page.waitForFunction(()=>{const v=document.querySelector('#games .heroes-film video');return v.readyState>=2 && v.currentTime>.2},null,{timeout:30000});
 assert((await page.locator('#games .heroes-film').innerText()).includes('Demo cũ'));
 await video.evaluate(el=>el.pause());
 await page.locator('#video').scrollIntoViewIfNeeded();
 assert((await page.locator('#video').innerText()).includes('mô phỏng'));
 await page.locator('#video [data-cursor="Tua"]').click({position:{x:3,y:3},force:true});
 await page.waitForSelector('#video a[href="https://drive.google.com/file/d/1Q8fq-i-Of1jMqeuFCPNCpLhZTatq4j4h/view"]');
 assert.ok(await page.locator('a[href="https://apex-chaos.pages.dev/"]').count()>=2);
 assert.equal(await page.locator('img[src="./img/portrait.jpg"]').evaluate(el=>el.naturalWidth>0),true);
 assert.deepEqual(errors,[]);console.log('LITE_RECORDING_GAME_VIDEO_LINKS_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
