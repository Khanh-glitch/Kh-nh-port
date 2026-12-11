// Fixture tests browser input ownership, never remote game correctness.
const{chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--no-sandbox','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage({viewport:{width:1000,height:700}}),errors=[];p.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]),imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await p.route('https://heroes-assemble.onrender.com/**',r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#203544;height:100vh;display:grid;place-items:center"><button style="padding:40px;font-size:40px" onclick="this.textContent=\'INPUT RECEIVED\'">TEST INPUT</button></body>'}));
 await p.route('**/product-input-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{width:100%;height:100%;margin:0}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';import {Products} from 'orbita/scene/Products';import {Player} from 'orbita/scene/Player';import {useStore} from 'orbita/store';import {getTargets,getInteractive,player} from 'orbita/world';import * as THREE from 'three';
 window.store=useStore;useStore.setState({phase:'playing',paused:false,freeMouse:true,muted:true});
 window.aim=()=>{const o=getTargets().find(o=>getInteractive(o)?.id==='product-0');if(!o)return false;o.updateWorldMatrix(true,false);const c=o.getWorldPosition(new THREE.Vector3()),n=new THREE.Vector3(0,0,1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));player.pos.copy(c).addScaledVector(n,4);const d=c.sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y);return true};
 createRoot(document.getElementById('root')).render(jsx(Canvas,{children:jsxs('group',{children:[jsx('ambientLight',{intensity:2}),jsx(Player,{}),jsx(Products,{})]})}));
 </script>`}));
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'product-input-review.html#skip');
 await p.waitForFunction(()=>window.aim?.(),null,{timeout:60000});
 assert.equal(await p.locator('iframe').count(),0,'No game loads before selection');
 await p.waitForFunction(()=>store.getState().hover?.label?.includes('Heroes'),null,{timeout:30000});
 await p.keyboard.press('e');await p.waitForSelector('[data-product-frame="0"]',{state:'attached'});assert.equal(await p.locator('iframe').count(),1);
 await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('[data-phone-owner="interactive"]'));
 assert.equal(await p.locator('iframe').evaluate(f=>f.inert),false);
 await p.frameLocator('[data-product-frame="0"]').getByRole('button',{name:'TEST INPUT'}).click({timeout:30000});
 assert.equal(await p.frameLocator('[data-product-frame="0"]').getByRole('button').textContent(),'INPUT RECEIVED');
 await p.getByRole('button',{name:'THẢ · Trở lại đảo'}).click();
 await p.waitForFunction(()=>store.getState().liveApp===null&&!document.querySelector('iframe'));
 const result={scope:'Real Player + Products, real cross-origin fixture (NOT a real-game certification). Native E selects; second E grants browser input; transformed iframe receives real pointer click; visible release returns and frees remote document.',initialRemoteFrames:0,maxRemoteFrames:1,fixturePointerReceived:true,remoteFramesAfterRelease:0,errors};fs.writeFileSync('docs/verification/experience-foundation/product-input.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);console.log('PRODUCT_INPUT_FOUNDATION_PASS',JSON.stringify(result));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
