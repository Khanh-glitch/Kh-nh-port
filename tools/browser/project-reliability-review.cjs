// Delivered native components. QA fixtures exercise focus/state only; they
// are visibly labelled and do not certify external live-page availability.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const {readFileSync,mkdirSync}=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:1120,height:800}}),errors=[];page.on('pageerror',e=>{errors.push(String(e));console.log('PAGE_ERROR',e.stack)});
 const html=readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 const realNetwork=process.argv.includes('--real-network');const network=[];
 page.on('requestfailed',r=>{if(/mathpath|apex-chaos|menniverse\.pages|soul-of-hero/.test(r.url()))network.push({url:r.url(),error:r.failure()?.errorText})});
 if(!realNetwork)await page.route(/^https:\/\/(mathpath\.mencan308\.workers\.dev|apex-chaos\.pages\.dev|menniverse\.pages\.dev|soul-of-hero\.vercel\.app)\//,r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>body{margin:0;background:#183d52;color:white;font:18px system-ui;padding:20px}input,button{font:18px system-ui;width:85%;padding:10px;margin:12px 0}</style><p>QA INPUT FIXTURE</p><p>NOT THE LIVE APPLICATION</p><label>Focus check<input aria-label="QA text" /></label><button onclick="this.textContent='Clicked'">QA button</button><p id="tick"></p><script>window.token=Math.random();setInterval(()=>document.querySelector('#tick').textContent='Live tick '+Date.now(),200)</script>`}));
 await page.route('**/reliability-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#06121b}</style><div id="root"></div><button id="qa-lock" style="position:fixed;left:12px;top:12px;z-index:1000">QA · world pointer lock</button><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {Suspense,useEffect} from 'react';import {createRoot} from 'react-dom/client';import {Canvas,useThree} from '@react-three/fiber';import * as THREE from 'three';
 import {Products,APPS} from 'orbita/scene/Products';import {Player,openPanel,closePanel,enableLockedLook} from 'orbita/scene/Player';import {Station} from 'orbita/scene/Station';import {EditorialDossier} from 'orbita/scene/EditorialDossier';import {LiveApp} from 'orbita/ui/LiveApp';import {PanelView} from 'orbita/ui/Overlay';import {useStore} from 'orbita/store';import {player,getTargets,getInteractive} from 'orbita/world';import {ISLAND_PROJECTS,PANELS} from 'orbita/content';
 useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true,touch:false});player.pos.set(22,4,44);player.yaw=0;player.pitch=0;
 function Probe(){const {scene,camera}=useThree();useEffect(()=>{document.getElementById('qa-lock').onclick=enableLockedLook;window.store=useStore;window.player=player;window.scene=scene;window.camera=camera;window.apps=APPS;window.projects=ISLAND_PROJECTS;window.panels=PANELS;window.openPanel=openPanel;window.closePanel=closePanel;window.pose=(p,t)=>{player.pos.set(...p);const d=new THREE.Vector3(...t).sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y)};window.phoneScale=id=>scene.getObjectByName('product-phone-'+id).getWorldScale(new THREE.Vector3()).x;window.front=id=>{const o=scene.getObjectByName('product-phone-'+id),q=o.getWorldQuaternion(new THREE.Quaternion()),v=o.getWorldPosition(new THREE.Vector3());return new THREE.Vector3(0,0,1).applyQuaternion(q).dot(camera.position.clone().sub(v).normalize())};window.aimTarget=id=>{const o=getTargets().find(o=>getInteractive(o)?.id===id);window.pose(player.pos.toArray(),o.getWorldPosition(new THREE.Vector3()).toArray())};window.targetPoint=id=>{const o=getTargets().find(o=>getInteractive(o)?.id===id);if(!o)throw Error('Missing target '+id);const p=o.getWorldPosition(new THREE.Vector3()).project(camera);return {x:(p.x+1)*560,y:(1-p.y)*400}};window.action=id=>{const o=getTargets().find(o=>getInteractive(o)?.id===id);if(!o)throw Error('Missing target '+id);getInteractive(o)?.onClick?.({object:o})};window.ready=true},[]);return null}
 createRoot(document.getElementById('root')).render(jsxs('div',{style:{width:'100%',height:'100%'},children:[jsx(Canvas,{camera:{position:[22,4,44],fov:55,near:.05,far:300},children:jsxs(Suspense,{fallback:null,children:[jsx('ambientLight',{intensity:1.8}),jsx('directionalLight',{position:[8,20,10],intensity:3}),jsxs('group',{name:'menniverse-island-source',children:[jsx(Station,{}),jsx(Products,{})]}),jsx(Player,{}),jsx(EditorialDossier,{}),jsx(Probe,{})]})}),jsx(LiveApp,{}),jsx(PanelView,{})]}));
 </script>`}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'reliability-review.html#skip');
 await page.waitForFunction(()=>window.ready&&window.scene.getObjectByName('station-halo-screen'),null,{timeout:120000});
 mkdirSync('docs/verification/phone-preview-redo',{recursive:true});
 if(!realNetwork)await page.evaluate(()=>{const legend=document.createElement('aside');legend.textContent='QA fixtures — focus/geometry test only, not external app content';legend.style='position:fixed;bottom:0;left:0;color:white;background:#600;padding:8px;z-index:9999;font:14px system-ui';document.body.append(legend)});
 // No click or fabricated ready flag: use the real Player landing state and
 // physical proximity. All four public-page URLs mount while liveApp is null.
 await page.waitForFunction(()=>document.querySelectorAll('[data-product-frame]').length===4,null,{timeout:60000});
 assert.equal(await page.evaluate(()=>window.store.getState().liveApp),null);
 assert.equal(await page.evaluate(()=>window.apps.some(a=>a.live?.includes('github.com'))),false);
 assert.equal(await page.locator('[data-phone-owner="preview"][inert]').count(),4);
 const sources=await page.locator('[data-product-frame]').evaluateAll(fs=>fs.map(f=>f.src));console.log('AUTO_PREVIEW_SOURCES',JSON.stringify(sources));
 await page.waitForFunction(()=>{let el=document.querySelector('[data-product-frame="1"]');while(el){if(el.style.transform.startsWith('translate(')&&el.style.transform.includes('matrix3d('))return true;el=el.parentElement}return false},null,{timeout:30000});
 const scale=await page.locator('[data-product-frame="1"]').evaluate(frame=>{let el=frame.parentElement;while(el&&!(el.style.transform.startsWith('translate(')&&el.style.transform.includes('matrix3d(')))el=el.parentElement;if(!el)throw Error('CSS3D matrix missing');const m=new DOMMatrixReadOnly(el.style.transform.replace(/^translate\([^)]*\)\s*/,''));return Math.hypot(m.m11,m.m12,m.m13)*360});
 const phoneScale=await page.evaluate(()=>window.phoneScale(1));
 console.log('CSS3D_PHYSICAL_WIDTH',scale);
 assert(Math.abs(scale/(phoneScale*1.42)-1)<.01,'Live CSS3D page fills the 1.42m glass at the current world scale');
 // MathPath comes around automatically on the original idle carousel.
 await page.waitForFunction(()=>window.front(1)>.99,null,{timeout:30000});
 await page.screenshot({path:'docs/verification/phone-preview-redo/'+(realNetwork?'real-network-attempt.png':'automatic-preview-QA-fixtures.png'),timeout:60000});
 if(realNetwork){console.log('REAL_NETWORK_RESULT',JSON.stringify(network));require('node:fs').writeFileSync('docs/verification/phone-preview-redo/network-attempt.json',JSON.stringify({sources,failed:network,scope:'Unmocked external URL attempts from this sandbox. No provider availability PASS is claimed.'},null,2));return}
 const frame=page.frames().find(f=>f.url().startsWith('https://mathpath.mencan308.workers.dev/'));assert(frame);
 await frame.getByLabel('QA text').waitFor({state:'attached'});const token=await frame.evaluate(()=>window.token);
 const beforePreview=await page.evaluate(()=>({yaw:window.player.yaw,pos:window.player.pos.toArray()}));
 await frame.getByLabel('QA text').evaluate(el=>el.focus());
 await page.waitForFunction(()=>document.activeElement?.dataset.productFrame!=='1',null,{timeout:5000});
 assert.notEqual(await page.evaluate(()=>document.activeElement?.dataset.productFrame),'1','Passive preview focus is returned to the world');
 const clickTarget=async id=>{const p=await page.evaluate(id=>window.targetPoint(id),id);await page.mouse.click(p.x,p.y)};
 await clickTarget('product-1');
 await page.waitForFunction(()=>window.store.getState().liveApp===1&&!window.store.getState().paused);
 assert.equal(await page.locator('[data-phone-owner="app"] iframe').getAttribute('data-product-frame'),'1');
 assert.equal(await page.locator('[data-phone-owner="preview"][inert]').count(),3);
 assert.equal(await frame.evaluate(()=>window.token),token,'Glass click never reloads the already-live page');
 await frame.getByLabel('QA text').focus();await page.keyboard.type('wasd');
 assert.equal(await frame.getByLabel('QA text').inputValue(),'wasd');
 const passive=page.frames().find(f=>f.url().startsWith('https://apex-chaos.pages.dev/'));await passive.getByLabel('QA text').evaluate(el=>el.focus());
 await page.waitForFunction(()=>document.activeElement?.dataset.productFrame==='1',null,{timeout:5000}).catch(async e=>{console.log('FOCUS_DEBUG',await page.evaluate(()=>({tag:document.activeElement?.tagName,active:document.activeElement?.outerHTML?.slice(0,500),owner:window.store.getState().liveApp,frames:[...document.querySelectorAll('[data-product-frame]')].map(f=>({i:f.dataset.productFrame,inert:f.inert,visibility:getComputedStyle(f).visibility,parentInert:f.parentElement.inert}))})));throw e});
 assert.equal(await page.evaluate(()=>window.store.getState().liveApp),1,'A second passive iframe cannot steal the selected app owner');
 assert.deepEqual(await page.evaluate(()=>window.player.pos.toArray()),beforePreview.pos,'Typing in app must not move the player');
 assert.equal(await page.evaluate(()=>window.player.yaw),beforePreview.yaw);
 await page.locator('.phone-recovery button').click();
 await page.waitForFunction(()=>window.store.getState().liveApp===null&&!window.store.getState().paused);
 assert.equal(await page.locator('[data-product-frame]').count(),4,'Closing RETURNS to live previews, never unmounts into cards');
 assert.equal(await frame.evaluate(()=>window.token),token);
 assert.equal(await page.locator('[data-phone-owner="preview"][inert]').count(),4);
 assert.notEqual(await page.evaluate(()=>document.activeElement?.tagName),'IFRAME');
 const before=await page.evaluate(()=>window.player.pos.toArray());await page.keyboard.down('w');await page.waitForFunction(before=>window.player.pos.toArray().some((v,i)=>v!==before[i]),before,{timeout:15000});await page.keyboard.up('w');
 const yaw=await page.evaluate(()=>window.player.yaw);await page.mouse.move(950,600);await page.mouse.down();await page.mouse.move(1010,600,{steps:4});await page.mouse.up();assert.notEqual(await page.evaluate(()=>window.player.yaw),yaw,'Drag-look works after close');
 await page.screenshot({path:'docs/verification/phone-preview-redo/returned-to-live-preview-QA-fixtures.png',timeout:60000});
 console.log('PHONE_LIVE_PREVIEW_PASS: automatic live DOM before click, inert passive preview, real glass click, same frame state across input/close, typing owns keys, walk and look restored. External content substituted ONLY by labelled QA fixtures.');
 // Locked-look entry/exit uses a real user gesture on a clearly labelled QA
 // transport control, then the real glass hit under the crosshair.
 await page.evaluate(()=>window.aimTarget('product-1'));
 await page.locator('#qa-lock').click();
 await page.waitForFunction(()=>document.pointerLockElement?.tagName==='CANVAS');
 await page.waitForFunction(()=>window.store.getState().hover?.label.startsWith('MathPath'),null,{timeout:10000});
 await page.mouse.down();await page.mouse.up();
 await page.waitForFunction(()=>window.store.getState().liveApp===1&&!document.pointerLockElement&&!window.store.getState().paused);
 await frame.getByLabel('QA text').focus();
 await page.locator('.phone-recovery button').click();
 await page.waitForFunction(()=>window.store.getState().liveApp===null&&!window.store.getState().paused&&(document.pointerLockElement?.tagName==='CANVAS'||window.store.getState().freeMouse),null,{timeout:10000});
 assert.equal(await frame.evaluate(()=>window.token),token);
 console.log('PHONE_LOCK_RECOVERY_PASS: real locked-look glass entry, exit from focused cross-origin frame, lock reacquired or working free fallback; no preview reload');
 // Native project dossier: same role/contributions as the cockpit catalog.
 await page.evaluate(()=>{if(document.pointerLockElement)document.exitPointerLock();window.store.getState().setFree(true);window.store.getState().setPaused(false);window.pose([22,4,44],[22,4,31])});await page.waitForTimeout(1000);await page.evaluate(()=>{window.openPanel('products');window.dispatchEvent(new CustomEvent('orbita-project-dossier',{detail:'mathpath'}))});
 await page.waitForFunction(()=>{let found=false;window.scene.traverse(o=>{if(o.text==='MathPath')found=true});return found});
 assert.equal(await page.evaluate(()=>window.store.getState().panel),'products');
 await page.waitForFunction(()=>[...document.querySelectorAll('[data-product-frame]')].every(f=>getComputedStyle(f).visibility==='hidden'),null,{timeout:10000});
 await page.waitForFunction(()=>{let n=0;window.scene.traverse(o=>{if(o.name==='station-panel-copy'&&o.textRenderInfo)n++});return n>6},null,{timeout:60000});await page.waitForTimeout(1000);
 await page.screenshot({path:'docs/verification/project-reliability/native-project-dossier.png',timeout:60000});
 // Opt-in HTML reader must expose precisely the same selected project.
 const reader=page.getByRole('button',{name:'Mở bản đọc hồ sơ có thể dùng bàn phím'});await reader.focus();
 await page.getByRole('heading',{name:'MathPath',exact:true}).waitFor();
 await page.getByRole('button',{name:'← Danh mục',exact:true}).click();
 await page.getByRole('button',{name:'MathPath →',exact:true}).click();
 await page.getByRole('heading',{name:'MathPath',exact:true}).waitFor();
 await page.getByRole('button',{name:'ẨN BẢN ĐỌC',exact:true}).click();
 await page.evaluate(()=>window.closePanel(true));
 // Integrated screen is physically back between the original two station rings.
 await page.evaluate(()=>window.pose([0,7,14],[0,6.4,0]));await page.waitForTimeout(1500);
 await page.screenshot({path:'docs/verification/project-reliability/station-halo.png',timeout:60000});
 assert.equal(await page.evaluate(()=>{let bad=0;window.scene.traverse(o=>{if(o.name==='station-panel-copy'&&o.material?.depthWrite)bad++});return bad}),0,'Native panel text never writes empty glyph quads into depth');
 assert.deepEqual(errors,[]);
 console.log('PROJECT_RELIABILITY_BROWSER_PASS: corrected live previews plus canonical dossier and restored halo; no provider rendering certification');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
