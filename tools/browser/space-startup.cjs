// Optional browser regression: serve dist-pages first, then install playwright-core
// and @sparticuz/chromium (or expose them via NODE_PATH). No mocked gate logic.
const {chromium:playwright} = require('playwright-core');
const chromium = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict');
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 async function open(){
  const page=await browser.newPage();
  await page.route('**/assets/immersive/index.html*',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>test cockpit</title>'}));
  await page.clock.install();
  await page.goto(process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.locator('iframe[title="Buồng lái HX—9"]').waitFor({timeout:30000});
  await page.waitForTimeout(500);
  return page;
 }
 const send=(p,data)=>p.locator('iframe[title="Buồng lái HX—9"]').contentFrame().locator('body').evaluate((_,data)=>parent.postMessage(data,location.origin),data);

 let p=await open();
 // Messages from another window, even same-origin, must not trigger recovery.
 await p.evaluate(() => window.postMessage({type:'ORBITA_SPACE_RENDERER_FAILED',reason:'spoof'}, location.origin));
 await p.clock.runFor(200);
 assert.equal(await p.getByText('Buồng lái 3D gặp lỗi khi khởi động.').count(), 0);
 await send(p,{type:'ORBITA_SPACE_RENDERER_FAILED',reason:'webgl-test'});
 await p.getByText('Buồng lái 3D gặp lỗi khi khởi động.').waitFor();
 assert.equal(await p.evaluate(()=>window.__orbitaSpaceFailure),'webgl-test');
 await p.getByRole('button',{name:'THỬ LẠI BẢN 3D'}).click();
 await p.getByText('Buồng lái 3D gặp lỗi khi khởi động.').waitFor({state:'hidden'});
 await send(p,{type:'ORBITA_SPACE_RENDERER_FAILED',reason:'webgl-again'});
 await p.getByText('Buồng lái 3D gặp lỗi khi khởi động.').waitFor();
 await p.getByRole('button',{name:'XEM HỒ SƠ CƠ BẢN'}).click();
 assert.equal(await p.locator('#orbita-fallback').isVisible(),true);
 assert.ok((await p.locator('#orbita-fallback').innerText()).length>200);
 assert.equal(await p.locator('iframe[title="Buồng lái HX—9"]').count(),0,'basic view must release the ship frame');
 assert.equal(await p.locator('canvas').count(),0,'basic view must release the island canvas');
 console.log('FAILURE_RETRY_BASIC_PASS');
 const first = p; p=await open();
 await send(p,{type:'ORBITA_SPACE_FRAME_PROGRESS',renderedFrames:10,loadedParts:3,assemblyTime:0.3});
 // In a background tab neither the startup stall timer nor the island timeout
 // should count the time away. Headless Chromium visibility is simulated here.
 await p.evaluate(()=>{
   let hidden=false
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
   Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'})
   window.__testVisibility=value=>{hidden=value;document.dispatchEvent(new Event('visibilitychange'))}
   window.__testVisibility(true)
 });
 await p.clock.fastForward(120000);
 assert.equal(await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).count(),0);
 await p.evaluate(()=>window.__testVisibility(false));
 await p.clock.runFor(200);
 assert.equal(await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).count(),0,'returning from background must not trigger a false stall');
 await p.clock.fastForward(20000);
 await send(p,{type:'ORBITA_SPACE_FRAME_PROGRESS',renderedFrames:11,loadedParts:4,assemblyTime:0.5});
 await p.clock.fastForward(11000);
 assert.equal(await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).count(),0,'real progress must not produce a warning at 30s');
 await p.getByRole('button',{name:'TÙY CHỌN TẢI'}).waitFor();
 let gate=await p.evaluate(()=>window.__orbitaEntryGate);
 assert.equal(gate.status,'rendering-space'); assert.equal(gate.shipRendered,false); assert.notEqual(gate.progress,100);
 assert.equal(await p.evaluate(()=>window.__orbitaIslandFirstPaint), undefined);
 await p.clock.fastForward(20000);
 await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).waitFor();
 assert.equal(await p.getByText('Chưa nhận được khung hình gần đây.', {exact:false}).count(), 1);
 assert.equal(await p.getByText('Đã chuẩn bị 4/6 phần', {exact:false}).count(), 1);
 await send(p,{type:'ORBITA_SPACE_FRAME_PROGRESS',renderedFrames:12,loadedParts:5,assemblyTime:0.8});
 await p.clock.runFor(200);
 assert.equal(await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).count(),0,'advancing assembly clears an automatic stall notice');
 await p.getByRole('button',{name:'TÙY CHỌN TẢI'}).click();
 assert.equal(await p.getByText('Vừa nhận được khung hình mới.', {exact:false}).count(), 1);
 assert.equal(await p.getByText('Đã chuẩn bị 5/6 phần', {exact:false}).count(), 1);
 await p.getByRole('button',{name:'TIẾP TỤC CHỜ'}).click();
 assert.equal(await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).count(),0);
 // A later completed assembly must clear the advisory and unlock the island mount.
 await send(p,{type:'ORBITA_SPACE_FRAME_READY'});
 await p.clock.runFor(500);
 await p.getByText('Buồng lái đang chuẩn bị.',{exact:false}).waitFor({state:'hidden'});
 gate=await p.evaluate(()=>window.__orbitaEntryGate);
 assert.equal(gate.shipRendered,true);assert.equal(gate.status,'awaiting-request');assert.notEqual(gate.progress,100);assert.equal(gate.ready,false);
 assert.equal(await p.locator('canvas').count(),0,'an idle cockpit must not mount the island');
 await send(p,{type:'ORBITA_SPACE_PREPARE'});
 await p.clock.runFor(500);
 gate=await p.evaluate(()=>window.__orbitaEntryGate);
 assert.equal(gate.status,'rendering-island');assert.equal(gate.ready,false,'preparation must not fake readiness');
 console.log('SLOW_AND_LATE_READY_PASS',JSON.stringify(gate));
 // A dead iframe can fail without iframe.onerror, even after it reported ready.
 // Recent rendered frames suppress recovery; a missing heartbeat only offers
 // options, and a later genuine frame dismisses the warning.
 await send(p,{type:'ORBITA_SPACE_FRAME_PROGRESS',renderedFrames:20,loadedParts:6,assemblyTime:16.5});
 // postMessage is asynchronous; do not advance the fake clock before the
 // real handler has observed the frame we are using as the heartbeat.
 await p.waitForFunction(()=>window.__orbitaSpaceProgress?.renderedFrames===20,null,{polling:100});
 await p.clock.fastForward(44000);
 assert.equal(await p.getByText('Chưa nhận được khung hình từ buồng lái.').count(),0);
 await p.clock.fastForward(2000);
 await p.getByText('Chưa nhận được khung hình từ buồng lái.').waitFor();
 await send(p,{type:'ORBITA_SPACE_FRAME_PROGRESS',renderedFrames:21,loadedParts:6,assemblyTime:16.5});
 await p.clock.runFor(200);
 assert.equal(await p.getByText('Chưa nhận được khung hình từ buồng lái.').count(),0);
 await p.clock.fastForward(46000);
 await p.getByText('Chưa nhận được khung hình từ buồng lái.').waitFor();
 // The mocked clock pauses requestAnimationFrame, which Playwright's normal
 // click stability check needs; dispatch a real DOM click for this clock test.
 await p.getByRole('button',{name:'THỬ LẠI BẢN 3D'}).evaluate(el=>el.click());
 await p.clock.runFor(200);
 assert.equal(await p.getByText('Chưa nhận được khung hình từ buồng lái.').count(),0);
 console.log('POST_READY_HEARTBEAT_RECOVERY_PASS');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
