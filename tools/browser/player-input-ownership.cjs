// Delivered Player module, real canvas/Pointer Events/Pointer Lock.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route('**/input-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%}button{position:fixed;top:0;left:0;z-index:2}</style><div id="root"></div><button id="lock">Resume look</button><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx} from 'react/jsx-runtime';import {useEffect} from 'react';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Player,requestLock,openPanel,closePanel} from 'orbita/scene/Player';import {useStore} from 'orbita/store';import {player} from 'orbita/world';
 window.store=useStore;window.player=player;window.openPanel=openPanel;window.closePanel=closePanel;useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true,touch:false});document.getElementById('lock').onclick=()=>{useStore.getState().setFree(false);requestLock()};createRoot(document.getElementById('root')).render(jsx(Canvas,{children:jsx(Player,{})}));window.ready=true;
 </script>`}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4184/')+'input-review.html#skip');await page.waitForFunction(()=>window.ready);await page.waitForTimeout(700);
 const yaw=()=>page.evaluate(()=>window.player.yaw),initial=await yaw();
 await page.mouse.move(300,250);await page.mouse.down();await page.mouse.move(350,250);await page.mouse.up();assert.notEqual(await yaw(),initial,'free-cursor drag still looks');
 // Changing owner while a drag is in progress cancels it rather than leaving a stale grab.
 await page.mouse.down();await page.evaluate(()=>window.store.getState().setLiveApp(0));const appYaw=await yaw();await page.mouse.move(400,250);await page.evaluate(()=>window.store.getState().setLiveApp(null));await page.mouse.move(450,250);assert.equal(await yaw(),appYaw);await page.mouse.up();
 await page.locator('#lock').click();await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');await page.evaluate(()=>{window.moves=[];document.addEventListener('mousemove',e=>window.moves.push({yaw:window.player.yaw,x:e.movementX,y:e.movementY,locked:!!document.pointerLockElement,state:window.store.getState().paused}))});const lockedYaw=await yaw();await page.mouse.move(370,280);await page.mouse.move(420,320,{steps:3});assert(await page.evaluate(y=>window.moves.some(m=>m.yaw!==y),lockedYaw),'locked deltas reach look handler (headless warp pairs may cancel their sum)');
 await page.evaluate(()=>window.openPanel('about'));assert(await page.evaluate(()=>document.pointerLockElement?.tagName==='CANVAS'),'scene dossier must retain pointer lock');
 await page.evaluate(()=>{window.moves=[]});const beforePanelLook=await yaw();await page.mouse.move(470,340,{steps:3});assert(await page.evaluate(y=>window.moves.some(m=>m.yaw!==y),beforePanelLook),'normal look works with dossier open');
 // Hold W continuously across scene-dossier open/close: no ownership reset or blocked walk.
 await page.keyboard.down('w');const walkBefore=await page.evaluate(()=>window.player.pos.toArray());await page.waitForTimeout(350);const walkDuring=await page.evaluate(()=>window.player.pos.toArray());assert.notDeepEqual(walkDuring,walkBefore,'walking remains enabled with dossier open');
 await page.evaluate(()=>window.closePanel(true));await page.waitForTimeout(350);const walkAfter=await page.evaluate(()=>window.player.pos.toArray());await page.keyboard.up('w');assert.notDeepEqual(walkAfter,walkDuring,'held key remains continuous when dossier closes');
 await page.evaluate(()=>window.openPanel('about'));
 await page.evaluate(()=>window.closePanel(true));assert(await page.evaluate(()=>document.pointerLockElement?.tagName==='CANVAS'),'closing dossier keeps the original owner');
 await page.evaluate(()=>{document.exitPointerLock();window.store.getState().openPanel(null)});await page.waitForTimeout(100);
 await page.locator('#lock').click();await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS'&&!window.store.getState().paused);assert.deepEqual(errors,[]);
 console.log('PLAYER_INPUT_OWNERSHIP_PASS: free drag, live-app cancellation, scene dossier keeps lock and normal look, real pointer-lock look and reacquisition');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
