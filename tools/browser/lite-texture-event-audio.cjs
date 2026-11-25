// Original event map, data and sequencer on a real texture; no screen overlay.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><style>body{margin:0;background:#111}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {createEventMapRenderer} from './src/lite-event-map.js';import {CUES,TRACKS} from './src/lite-data.js';import {engine} from './src/lite-audio.js';
 const gl=new THREE.WebGLRenderer({antialias:true});gl.setSize(900,500);document.body.append(gl.domElement);
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.7,1.7,.944,-.944,.1,10);camera.position.z=3;
 const screen=document.createElement('canvas'),map=createEventMapRenderer(screen,CUES);map.resize(900,500,1);
 const texture=new THREE.CanvasTexture(screen);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3,3*500/900),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));scene.add(mesh);
 const draw=p=>{const stats=map.draw(p);texture.needsUpdate=true;gl.render(scene,camera);return stats};draw(0);
 gl.domElement.addEventListener('click',()=>{engine.load(TRACKS[0].song);engine.play()});
 window.probe={screen,texture,mesh,draw,engine,dispose:()=>{engine.stop();engine.ctx?.close();texture.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/lite-event-probe.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto('http://127.0.0.1:4173/assets/immersive/lite-event-probe.html');
 await page.waitForFunction(()=>window.probe?.texture?.isCanvasTexture,{timeout:30000});
 assert.equal(await page.evaluate(()=>window.probe.mesh.material.map===window.probe.texture),true);
 const a=await page.evaluate(()=>window.probe.draw(0)),b=await page.evaluate(()=>window.probe.draw(.38));
 assert.equal(a.clock,'15:30');assert.equal(b.clock,'20:00');assert.equal(b.people,'6.000');
 await page.locator('canvas').click({position:{x:100,y:100}});
 assert.equal(await page.evaluate(()=>window.probe.engine.playing),true);
 await page.evaluate(()=>window.probe.engine.stop());assert.equal(await page.evaluate(()=>window.probe.engine.playing),false);
 assert.equal(await page.locator('iframe,.ex-lite').count(),0);assert.deepEqual(errors,[]);await page.evaluate(()=>window.probe.dispose());
 console.log('LITE_EVENT_MAP_AND_ORIGINAL_SEQUENCER_TEXTURE_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
