// Compose the in-progress hero with a temporary second section solely to test
// viewport scroll and UV input. The placeholder is not production content.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:768,height:365}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><style>html,body{margin:0;background:#111}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {createHeroSurface} from './src/lite-hero-surface.js';import {createTextureViewport} from './src/lite-viewport.js';
 await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
 const gl=new THREE.WebGLRenderer();gl.setSize(768,365);document.body.append(gl.domElement);const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.536,1.536,.73,-.73,.1,10);camera.position.z=3;
 const screen=document.createElement('canvas');screen.width=1536;screen.height=730;const heroCanvas=document.createElement('canvas');heroCanvas.width=1536;heroCanvas.height=730;
 let view;const hero=createHeroSurface(heroCanvas,id=>view.go(id));hero.resize(1536,730);
 const sections=[{id:'hero',height:730,paint(ctx){hero.paint(Date.now(),true);ctx.drawImage(heroCanvas,0,0)},pointer(type,x,y){if(type==='down')return hero.down(x,y);if(type==='move')return hero.pointer(x,y);if(type==='up')return hero.up(x,y);hero.cancel()}},{id:'music',height:730,paint(ctx){ctx.fillStyle='#c8ff2e';ctx.fillRect(0,0,1536,730)},pointer(){}}];
 view=createTextureViewport(screen,sections,true);const texture=new THREE.CanvasTexture(screen);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.072,1.46),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));scene.add(mesh);
 const paint=()=>{view.paint();texture.needsUpdate=true;gl.render(scene,camera)};paint();
 const ray=new THREE.Raycaster(),p=new THREE.Vector2(),point=e=>{const r=gl.domElement.getBoundingClientRect();p.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(p,camera);const hit=ray.intersectObject(mesh)[0];return hit?.uv?{x:hit.uv.x*1536,y:(1-hit.uv.y)*730}:null};
 gl.domElement.addEventListener('pointerdown',e=>{const p=point(e);if(p)view.down(p.x,p.y)});gl.domElement.addEventListener('pointermove',e=>{const p=point(e);if(p){view.move(p.x,p.y);paint()}});gl.domElement.addEventListener('pointerup',e=>{const p=point(e);if(p){view.up(p.x,p.y);paint()}else view.cancel()});
 gl.domElement.addEventListener('wheel',e=>{if(point(e)){e.preventDefault();view.wheel(e.deltaY);paint()}},{passive:false});
 window.probe={view,hero,texture,mesh,paint,dispose:()=>{view.dispose();hero.dispose();texture.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/test-viewport.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto('http://127.0.0.1:4173/assets/immersive/test-viewport.html');await page.waitForFunction(()=>window.probe?.mesh?.material?.map?.isCanvasTexture,{timeout:30000});
 await page.mouse.move(200,180);await page.mouse.wheel(0,300);assert.equal(await page.evaluate(()=>probe.view.getState().scroll),300);
 await page.mouse.wheel(0,-300);assert.equal(await page.evaluate(()=>probe.view.getState().scroll),0);
 const fader=await page.evaluate(()=>probe.hero.getRegions().find(r=>r.id==='fader:1'));await page.mouse.move((fader.x+fader.w/2)/2,(fader.y+fader.h-10)/2);await page.mouse.down();await page.mouse.move((fader.x+fader.w/2)/2,(fader.y+10)/2);await page.mouse.up();assert((await page.evaluate(()=>probe.hero.faders[1]))>.95);assert.equal(await page.evaluate(()=>probe.view.getState().scroll),0);
 const nav=await page.evaluate(()=>probe.hero.getRegions().find(r=>r.id==='nav:music'));await page.mouse.click((nav.x+nav.w/2)/2,(nav.y+nav.h/2)/2);assert.equal(await page.evaluate(()=>probe.view.getState().scroll),730);
 assert.equal(await page.locator('iframe,.ex-lite').count(),0);assert.deepEqual(errors,[]);await page.evaluate(()=>probe.dispose());console.log('LITE_TEXTURE_VIEWPORT_UV_WHEEL_FADER_NAV_LAB_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
