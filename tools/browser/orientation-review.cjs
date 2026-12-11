const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v4','done');window.__qaFailures=[];window.addEventListener('message',e=>{if(e.data?.type==='ORBITA_SPACE_RENDERER_FAILED')window.__qaFailures.push(e.data)});window.__qaLaunches=0;window.addEventListener('orbita-hx9-enter',()=>window.__qaLaunches++)});
 const url=(process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30',out='docs/verification/orientation/';fs.mkdirSync(out,{recursive:true});
 const open=async()=>{await page.locator('.co-launcher').click();await page.locator('.co-orientation:not([hidden])').waitFor();};
 const waitRects=async n=>page.waitForFunction(n=>window.__orbitaOrientationRects?.length===n,n);
 const cardBounds=async(width,height)=>{const r=await page.locator('.co-card').boundingBox();assert(r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1);const overflow=await page.locator('.co-card').evaluate(n=>n.scrollWidth>n.clientWidth+1);assert(!overflow,'Legend must not overflow');return r;};
 await page.goto(url);await page.locator('.co-orientation:not([hidden])').waitFor({timeout:120000});await waitRects(14);
 assert.equal(await page.locator('.sd-view-hint,.cd-band,.sx-island-whisper,.co-next,.co-back,.co-progress,.co-label,[aria-modal="true"]').count(),0);
 assert.match(await page.locator('.co-launcher').innerText(),/Hướng dẫn/);assert.equal(await page.locator('#co-body').innerText(),'Bấm nút sáng để sử dụng.');
 const legend=await page.locator('.co-key-legend').allTextContents();assert.deepEqual(legend,['01 Hồ sơ','02 Tác phẩm','03 Chi tiết','‹ › Đổi tác phẩm','ĐẢO Khởi hành']);
 const keyPositions=await page.evaluate(()=>window.__orbitaCabinKeys);assert.equal(keyPositions.length,14);assert.deepEqual(keyPositions.map(k=>k.action),['previous',2,0,3,'island','next','previous',0,3,'next','previous',2,0,'next']);
 const allRects=await page.evaluate(()=>window.__orbitaOrientationRects),desktopCard=await cardBounds(1440,900);
 for(const k of keyPositions)assert(allRects.some(r=>r.action===k.action&&k.x>=r.x-5&&k.x<=r.x+r.w+5&&k.y>=r.y-5&&k.y<=r.y+r.h+5),'Every real key has its own cutout, including side-console duplicates');
 for(const r of allRects)assert(!(desktopCard.x<r.x+r.w&&desktopCard.x+desktopCard.width>r.x&&desktopCard.y<r.y+r.h&&desktopCard.y+desktopCard.height>r.y),'Legend must not cover the controls');
 await page.screenshot({path:out+'desktop-buttons.png',timeout:60000});
 const groups=[];
 for(const [id,count,actions]of [['profile',2,[2]],['work',3,[0]],['details',2,[3]],['browse',6,['previous','next']],['island',1,['island']]]){
  await page.locator(`[data-guide="${id}"]`).click();await page.waitForFunction(id=>window.__orbitaKeyTour.group===id,id);await waitRects(count);const rects=await page.evaluate(()=>window.__orbitaOrientationRects);assert(rects.every(r=>actions.includes(r.action)));groups.push({id,count,actions});
 }
 assert.equal(await page.evaluate(()=>window.__qaLaunches),0,'Locating the island button never launches it');await page.locator('.co-skip').click();
 // Real physical keys still own the action. No guide click blocker or fake replacements.
 const physicalActions=[];
 for(const id of [2,0,3]){
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-screen-focus-request',{detail:'dock'})));await page.waitForFunction(()=>window.__orbitaReadingLive?.mode==='dock'&&window.__orbitaReadingLive.blend===0);
  const requested=await page.evaluate(()=>performance.now());await open();await page.waitForFunction(t=>window.__orbitaCabinKeyFrame>t,requested);
  const p=await page.evaluate(i=>window.__orbitaCabinKeys.find(k=>k.action===i),id);assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.tagName,p),'CANVAS');await page.mouse.click(p.x,p.y);
  await page.waitForFunction(i=>document.querySelector('.hx9-spatial-deck').dataset.view===String(i),id);assert.equal(await page.evaluate(()=>window.__orbitaCabinActivation),id);assert.equal(await page.locator('.co-orientation:not([hidden])').count(),0);physicalActions.push(id);
 }
 await open();await page.waitForFunction(()=>document.querySelector('.hx9-spatial-deck').dataset.view==='dock');await page.waitForFunction(()=>window.__orbitaReadingLive.blend===0);await page.mouse.click(12,100);assert.equal(await page.locator('.co-orientation:not([hidden])').count(),1);await page.keyboard.press('Escape');
 await page.reload();await page.waitForFunction(()=>window.__orbitaOrientationReady,null,{timeout:120000});await page.waitForTimeout(800);assert.equal(await page.locator('.co-orientation:not([hidden])').count(),0);await open();
 const responsive=[];
 for(const [width,height]of [[1024,600],[900,500],[390,844],[320,568],[844,390]]){
  await page.setViewportSize({width,height});await page.waitForFunction(({width,height})=>window.__orbitaOrientationViewport?.w===width&&window.__orbitaOrientationViewport?.h===height,{width,height});const card=await cardBounds(width,height);const rects=await page.evaluate(()=>window.__orbitaOrientationRects);for(const r of rects)assert(!(card.x<r.x+r.w&&card.x+card.width>r.x&&card.y<r.y+r.h&&card.y+card.height>r.y),'Guide must not cover the real controls at '+width+'x'+height);responsive.push({width,height,card});
  if(width===390){await waitRects(6);assert.equal(await page.locator('.sd-touch-dock button').count(),6);const dock=await page.locator('.sd-touch-dock').boundingBox();assert(card.y+card.height<dock.y);await page.screenshot({path:out+'mobile-buttons.png',timeout:60000});}
 }
 await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>window.__orbitaOrientationViewport.w===390);const mobileGroups=[];
 for(const [id,count]of [['profile',1],['work',1],['details',1],['browse',2],['island',1]]){await page.locator(`[data-guide="${id}"]`).click();await waitRects(count);mobileGroups.push({id,count});}
 const selected=await page.locator('.sd-select').inputValue();await page.locator('.sd-touch-dock .sd-td-btn').nth(4).click();await page.waitForFunction(old=>document.querySelector('.sd-select').value!==old,selected);await page.locator('.sd-touch-dock .sd-td-btn').first().click();await page.waitForFunction(old=>document.querySelector('.sd-select').value===old,selected);
 assert.deepEqual(await page.evaluate(()=>window.__qaFailures),[]);assert.equal(await page.evaluate(()=>window.__qaLaunches),0);await context.close();
 const narrow=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),phone=await narrow.newPage();await phone.addInitScript(()=>window.__orbitaProbe=true);await phone.goto(url);await phone.locator('.co-orientation:not([hidden])').waitFor({timeout:120000});await phone.waitForFunction(()=>window.__orbitaOrientationRects?.length===6);await phone.locator('.co-legend').evaluate(async n=>{await Promise.all(n.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{})))});await phone.screenshot({path:out+'mobile-buttons.png',timeout:60000});await phone.locator('.co-skip').click();assert.equal(await phone.evaluate(()=>localStorage.getItem('menniverse.orientation.v6')),'done');await narrow.close();
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'browser.json',JSON.stringify({result:'PASS_REAL_BUTTON_GUIDE',legend,all14PhysicalKeysPreserved:true,all6TouchControlsPreserved:true,allRects,keyPositions,desktopCard,groups,mobileGroups,physicalActions,responsive,visibleHelpLauncher:true,oldSeenStateMigrated:true,replayFromCloseup:true,persistentDismissal:true,mobilePreviousNextRoundTrip:true,freshTouchFirstVisit:true,launches:0,errors},null,2));console.log('ORIENTATION_REVIEW_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
