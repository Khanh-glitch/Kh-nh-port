// Exact imported RIPPLE build; actual raycast and real game DOM, no remote fixture.
const{chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args.filter(a=>a!=='--disable-web-security'),'--no-sandbox','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage({viewport:{width:1000,height:700}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await p.route('**/product-input-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{width:100%;height:100%;margin:0}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Products} from 'orbita/scene/Products';import {Player} from 'orbita/scene/Player';import {useStore} from 'orbita/store';import {getTargets,getInteractive,player} from 'orbita/world';import * as THREE from 'three';
 window.store=useStore;useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true});
 window.aimUV=(u,v)=>{const o=getTargets().find(o=>getInteractive(o)?.id==='product-2');o.updateWorldMatrix(true,false);const point=o.localToWorld(new THREE.Vector3((u-.5)*1.42,(.5-v)*2.92,0));const d=point.sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y)};
 window.aim=()=>{const o=getTargets().find(o=>getInteractive(o)?.id==='product-2');if(!o)return false;o.updateWorldMatrix(true,false);const c=o.getWorldPosition(new THREE.Vector3()),n=new THREE.Vector3(0,0,1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));player.pos.copy(c).addScaledVector(n,4);const d=c.sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y);return true};
 createRoot(document.getElementById('root')).render(jsx(Canvas,{children:jsxs('group',{children:[jsx('ambientLight',{intensity:2}),jsx(Player,{}),jsx(Products,{})]})}));
 </script>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'product-input-review.html#skip');
 await p.waitForFunction(()=>window.aim?.(),null,{timeout:60000});
 assert.equal(await p.locator('iframe').count(),0,'No game loads before selection');

 await p.waitForFunction(()=>store.getState().hover?.label?.includes('RIPPLE'),null,{timeout:30000});
 await p.screenshot({path:'docs/verification/product-activation/ripple-play-cover.png'});
 await p.keyboard.press('e');await p.waitForSelector('[data-product-frame="2"]',{state:'attached'});
 const frame=await (await p.locator('[data-product-frame="2"]').elementHandle()).contentFrame();
 await frame.waitForFunction(()=>document.body&&document.body.innerText.length>40,null,{timeout:60000});

 await frame.waitForFunction(()=>!document.body?.innerText.includes('Ready to ripple'));
 await p.waitForTimeout(1200);
 const before=await frame.locator('body').innerText();
 const uv=await frame.getByRole('button',{name:/^Play/}).evaluate(button=>{const r=button.getBoundingClientRect();return [(r.x+r.width/2)/innerWidth,(r.y+r.height/2)/innerHeight]});
 await p.evaluate(()=>{store.getState().setFree(false);window.addEventListener('keydown',function lock(e){if(e.code!=='KeyL')return;window.removeEventListener('keydown',lock);document.querySelector('canvas').requestPointerLock()})});
 await p.keyboard.press('l');await p.waitForFunction(()=>!!document.pointerLockElement);
 await p.evaluate(([u,v])=>aimUV(u,v),uv);
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.keyboard.press('e');
 await frame.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).some(b=>/^Play/.test(b.innerText)),null,{timeout:15000});
 await p.waitForTimeout(1000);
 const dive=frame.getByRole('button',{name:/Dive in/});
 const diveUV=await dive.evaluate(button=>{const r=button.getBoundingClientRect();return [(r.x+r.width/2)/innerWidth,(r.y+r.height/2)/innerHeight]});
 await p.evaluate(([u,v])=>aimUV(u,v),diveUV);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.keyboard.press('e');
 await frame.waitForSelector('.play-hud');
 await frame.evaluate(()=>{window.received=[];document.addEventListener('pointerdown',e=>window.received.push({target:e.target.tagName,x:e.clientX,y:e.clientY}),true)});
 for(const [u,v] of [[.5,.5],[.4,.5],[.6,.5],[.5,.6],[.5,.4],[.5,.5]]){
  await p.evaluate(([u,v])=>aimUV(u,v),[u,v]);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.keyboard.press('e');await p.waitForTimeout(350);
 }
 const gameplay={events:await frame.evaluate(()=>window.received),score:await frame.locator('.score-num').innerText()};
 console.log('GAMEPLAY',gameplay);assert(gameplay.events.some(e=>e.target==='CANVAS'),'Ray input must reach the original gameplay canvas');
 const after=await frame.locator('body').innerText();console.log('RIPPLE_AFTER_CROSSHAIR_PLAY',after);
 const result={scope:'Exact byte-faithful owner RIPPLE dist build, not a fixture or recreated UI. Actual locked Player ray + E opens Play, starts Dive in, delivers pointer events to original gameplay canvas. No game-completion/physics/drag certification.',source:'assets/apps/ripple/index.html',before,after,gameplay,pointerLocked:await p.evaluate(()=>!!document.pointerLockElement),freeMouse:await p.evaluate(()=>store.getState().freeMouse),errors};
 assert(result.pointerLocked);assert.equal(result.freeMouse,false);assert.notEqual(before,after);assert.deepEqual(errors,[]);
 await p.screenshot({path:'docs/verification/product-activation/ripple-crosshair-played.png'});
 fs.writeFileSync('docs/verification/product-activation/ripple-crosshair.json',JSON.stringify(result,null,2));console.log('RIPPLE_REAL_CROSSHAIR_PASS');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
