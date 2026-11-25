// Full hero surface lab. Input is sent through raycast UVs to a real texture.
// This harness does not imply that the whole portfolio is mounted in HX-9.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1536,height:730}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><style>html,body{margin:0;background:#111}canvas{display:block}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {createHeroSurface} from './src/lite-hero-surface.js';
 await Promise.all([document.fonts.load('800 100px "Bricolage Grotesque Variable"'),document.fonts.load('italic 48px "Fraunces Variable"'),document.fonts.load('400 11px "JetBrains Mono Variable"')]);
 const gl=new THREE.WebGLRenderer({antialias:true});gl.setSize(1536,730);document.body.append(gl.domElement);
 const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.536,1.536,.73,-.73,.1,10);camera.position.z=3;
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=730;const nav=[];const hero=createHeroSurface(canvas,id=>nav.push(id));hero.resize(1536,730);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.072,1.46),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));scene.add(mesh);
 const paint=()=>{hero.paint(Date.now(),false);texture.needsUpdate=true;gl.render(scene,camera)};for(let i=0;i<3;i++)paint();
 const ray=new THREE.Raycaster(),m=new THREE.Vector2();const point=e=>{const rect=gl.domElement.getBoundingClientRect();m.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);ray.setFromCamera(m,camera);const hit=ray.intersectObject(mesh)[0];return hit?.uv?{x:hit.uv.x*1536,y:(1-hit.uv.y)*730}:null};
 gl.domElement.addEventListener('pointerdown',e=>{const p=point(e);if(p)hero.down(p.x,p.y)});gl.domElement.addEventListener('pointermove',e=>{const p=point(e);if(p){hero.pointer(p.x,p.y);paint()}});gl.domElement.addEventListener('pointerup',e=>{const p=point(e);if(p){hero.up(p.x,p.y);paint()}else hero.cancel()});
 window.probe={hero,canvas,texture,mesh,nav,paint,dispose:()=>{hero.dispose();texture.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/test-hero-surface.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/test-hero-surface.html');await page.waitForFunction(()=>window.probe?.mesh?.material?.map?.isCanvasTexture,{timeout:30000});
 const region=await page.evaluate(()=>window.probe.hero.getRegions().find(x=>x.id==='fader:0'));assert(region);
 await page.mouse.move(region.x+region.w/2,region.y+region.h-10);await page.mouse.down();await page.mouse.move(region.x+region.w/2,region.y+10);await page.mouse.up();
 assert((await page.evaluate(()=>window.probe.hero.faders[0]))>.95);
 const nav=await page.evaluate(()=>window.probe.hero.getRegions().find(x=>x.id==='nav:music'));await page.mouse.click(nav.x+nav.w/2,nav.y+nav.h/2);assert.deepEqual(await page.evaluate(()=>window.probe.nav),['music']);
 const contact=await page.evaluate(()=>window.probe.hero.getRegions().find(x=>x.id==='contact'));await page.mouse.click(contact.x+contact.w/2,contact.y+contact.h/2);assert.deepEqual(await page.evaluate(()=>window.probe.nav),['music','contact']);
 assert.equal(await page.locator('iframe,.ex-lite').count(),0);assert.deepEqual(errors,[]);await page.screenshot({path:'.cache/browser/lite-hero-surface.png',timeout:15000});await page.evaluate(()=>window.probe.dispose());console.log('LITE_HERO_SURFACE_TEXTURE_UV_FADERS_NAV_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
