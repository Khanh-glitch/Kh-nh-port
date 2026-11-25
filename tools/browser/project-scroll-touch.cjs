// Native touch scroll through the pinned project sequence, with real page scroll.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'no-preference'});
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>{const e=document.querySelector('.ld-content');return e&&getComputedStyle(e.parentElement).display==='none'},null,{timeout:45000});
 await page.getByRole('link',{name:'Xem dự án tiêu biểu ↗'}).click();await page.waitForTimeout(2300);
 const section=page.locator('#selected-work'),list=section.getByRole('group',{name:'Chọn dự án'});await list.getByRole('button',{name:'Nếu Ngày Mai'}).click();await page.waitForTimeout(250);
 // A partial scroll keeps the current project image aligned with its title;
 // the separate progress indicator still tracks continuous scrolling.
 const picture=await section.locator('.project-screen-picture').boundingBox();await page.mouse.move(picture.x+picture.width/2,picture.y+picture.height/2);await page.mouse.wheel(0,110);await page.waitForTimeout(700);
 const partial=await section.evaluate(el=>({progress:Number(el.style.getPropertyValue('--project-progress')),transform:getComputedStyle(el.querySelector('.project-screen-track')).transform,width:el.querySelector('.project-screen-picture').clientWidth}));
 assert(Number.isInteger(partial.progress),JSON.stringify(partial));const tx=Number(partial.transform.match(/matrix\([^,]+,[^,]+,[^,]+,[^,]+,\s*([^,]+)/)?.[1]);assert(Math.abs(tx + partial.progress * partial.width)<2,JSON.stringify(partial));
 await list.getByRole('button',{name:'Nếu Ngày Mai'}).click();await page.waitForTimeout(200);
 const client=await page.context().newCDPSession(page), x=195;
 const swipe=async (from,to)=>{await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});for(let i=1;i<=8;i++){await page.waitForTimeout(35);await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:from+(to-from)*i/8}]})}await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(700)};
 const before=await page.evaluate(()=>scrollY);await swipe(650,400);
 assert.ok((await page.evaluate(()=>scrollY))>before+100,'vertical touch must scroll');assert.notEqual(await section.locator('h3').textContent(),'Nếu Ngày Mai','touch advances the project');assert.ok(Math.abs((await section.boundingBox()).y)<6,'project screen stays pinned');
 const progress=await section.evaluate(el=>Number(el.style.getPropertyValue('--project-progress')));assert(progress>0 && progress<7,`progress ${progress}`);
 await swipe(400,650);assert.ok((await page.evaluate(()=>scrollY)) < before+300,'reverse touch travels back');
 // Direct selection also synchronizes scroll progress; after the final item a
 // normal upward finger gesture moves to the next section without trapping.
 await list.getByRole('button',{name:'China Town'}).click();await page.waitForTimeout(300);await swipe(650,300);
 assert.ok((await section.boundingBox()).y < -100,'touch exits after the final project');
 console.log('PROJECT_NATIVE_VERTICAL_TOUCH_PROGRESS_AND_EXIT_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
