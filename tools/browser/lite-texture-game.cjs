// Lab regression: the original game renderer and input on a real CanvasTexture.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:playwright}=require('playwright-core'), chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8');const map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><style>body{margin:0;background:#111}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three'; import {createGameRenderer} from './src/lite-game.js';
 const gl=new THREE.WebGLRenderer({antialias:true});gl.setSize(900,500);document.body.append(gl.domElement);
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.7,1.7,.944,-.944,.1,10);camera.position.z=3;
 const screen=document.createElement('canvas');let state=null,sounds=0,held=false,dev=false;
 const game=createGameRenderer(screen,s=>state=s,()=>sounds++);
 const tex=new THREE.CanvasTexture(screen);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestFilter;
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3,3*180/320),new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));scene.add(mesh);
 const params={gravity:.16,lift:.34,speed:1.2},draw=()=>{game.step({held,dev,params});tex.needsUpdate=true;gl.render(scene,camera)};
 const ray=new THREE.Raycaster(),p=new THREE.Vector2();const hit=e=>{const b=gl.domElement.getBoundingClientRect();p.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(p,camera);return ray.intersectObject(mesh)[0]};
 gl.domElement.addEventListener('pointerdown',e=>{if(hit(e)){if(game.getState().state!=='play')game.start();held=true;draw()}});
 gl.domElement.addEventListener('pointerup',()=>{held=false;draw()});
 draw();window.probe={game,screen,tex,mesh,draw,setDev:v=>dev=v,getState:()=>state,getHeld:()=>held,getSounds:()=>sounds,dispose:()=>{tex.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/lite-game-probe.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));
 await page.goto('http://127.0.0.1:4173/assets/immersive/lite-game-probe.html');await page.waitForFunction(()=>window.probe?.tex?.isCanvasTexture,{timeout:30000});
 assert.equal(await page.evaluate(()=>window.probe.mesh.material.map===window.probe.tex),true);
 await page.mouse.move(450,250);await page.mouse.down();
 assert.equal(await page.evaluate(()=>window.probe.getState().state),'play');assert.equal(await page.evaluate(()=>window.probe.getHeld()),true);
 assert.equal(await page.evaluate(()=>window.probe.getSounds()>0),true);
 const before=await page.evaluate(()=>{const c=window.probe.screen;return c.getContext('2d').getImageData(0,0,c.width,c.height).data.reduce((a,b)=>a+b,0)});
 await page.evaluate(()=>{window.probe.setDev(true);for(let i=0;i<12;i++)window.probe.draw()});await page.mouse.up();
 const after=await page.evaluate(()=>{const c=window.probe.screen;return {sum:c.getContext('2d').getImageData(0,0,c.width,c.height).data.reduce((a,b)=>a+b,0),held:window.probe.getHeld()}});
 assert.notEqual(after.sum,before);assert.equal(after.held,false);assert.equal(await page.locator('iframe,.ex-lite').count(),0);assert.deepEqual(errors,[]);
 await page.evaluate(()=>window.probe.dispose());console.log('LITE_GAME_SHARED_RENDERER_TEXTURE_INPUT_PASS');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
