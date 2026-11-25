// Integration laboratory: feed hero/viewport pixels into TriadSurfaces' actual
// screen-0 CanvasTexture, while screens 2 and 3 keep their existing painters.
// Section 2 is a temporary test fixture, not the unfinished portfolio port.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1200,height:500}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><style>html,body{margin:0;background:#111}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {TriadSurfaces} from 'ship/exhibition';import {createHeroSurface} from './src/lite-hero-surface.js';import {createTextureViewport} from './src/lite-viewport.js';
 await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
 const gl=new THREE.WebGLRenderer();gl.setSize(1200,500);document.body.append(gl.domElement);const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-3,3,1.25,-1.25,.1,10);camera.position.z=3;
 const triad=new TriadSurfaces(),meshes={};for(const [id,x,w,h] of [[2,-2.25,1.3,1],[0,0,2.85,1.354],[3,2.25,1.3,1]]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:0xffffff}));mesh.position.x=x;scene.add(mesh);triad.attachSurface(id,mesh);meshes[id]=mesh;}
 triad.enablePainting();triad.flush();const s=triad.surfaces.get(0),heroCanvas=document.createElement('canvas');heroCanvas.width=s.w;heroCanvas.height=s.h;
 let view;const hero=createHeroSurface(heroCanvas,id=>view.go(id));hero.resize(s.w,s.h);
 view=createTextureViewport(s.canvas,[{id:'hero',height:s.h,paint(ctx){hero.paint(Date.now(),true);ctx.drawImage(heroCanvas,0,0)},pointer(type,x,y){if(type==='down')return hero.down(x,y);if(type==='move')return hero.pointer(x,y);if(type==='up')return hero.up(x,y);hero.cancel()}},{id:'music',height:s.h,paint(ctx){ctx.fillStyle='#c8ff2e';ctx.fillRect(0,0,s.w,s.h)}}],true);
 s.paint=()=>view.paint();const paint=()=>{triad.mark(0);triad.flush();gl.render(scene,camera)};paint();
 const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),point=e=>{const r=gl.domElement.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(mouse,camera);const hit=ray.intersectObject(meshes[0])[0];return hit?.uv?{x:hit.uv.x*s.w,y:(1-hit.uv.y)*s.h}:null};
 for(const type of ['pointerdown','pointermove','pointerup'])gl.domElement.addEventListener(type,e=>{const p=point(e);if(!p){view.cancel();return}if(type==='pointerdown')view.down(p.x,p.y);else if(type==='pointermove')view.move(p.x,p.y);else view.up(p.x,p.y);paint()});
 gl.domElement.addEventListener('wheel',e=>{if(point(e)){e.preventDefault();view.wheel(e.deltaY);paint()}},{passive:false});
 window.probe={triad,s,view,hero,meshes,paint,project:(x,y)=>{const v=new THREE.Vector3((x/s.w-.5)*2.85,(.5-y/s.h)*1.354,0).project(camera);return {x:(v.x+1)*600,y:(1-v.y)*250}},dispose:()=>{view.dispose();hero.dispose();triad.dispose();for(const m of Object.values(meshes)){m.geometry.dispose();m.material.dispose()}gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/test-triad-viewport.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto('http://127.0.0.1:4173/assets/immersive/test-triad-viewport.html');await page.waitForFunction(()=>window.probe?.s?.texture?.isCanvasTexture,{timeout:30000});
 const info=await page.evaluate(()=>({actual:probe.meshes[0].material.map===probe.s.texture,other2:probe.meshes[2].material.map===probe.triad.surfaces.get(2).texture,other3:probe.meshes[3].material.map===probe.triad.surfaces.get(3).texture,original:probe.triad.surfaces.get(2).regions.length>0&&probe.triad.surfaces.get(3).regions.length>0}));assert(Object.values(info).every(Boolean));
 const positions=await page.evaluate(()=>{const r=probe.hero.getRegions().find(x=>x.id==='fader:2');return [probe.project(r.x+r.w/2,r.y+r.h-10),probe.project(r.x+r.w/2,r.y+10)]});await page.mouse.move(positions[0].x,positions[0].y);await page.mouse.down();await page.mouse.move(positions[1].x,positions[1].y);await page.mouse.up();assert((await page.evaluate(()=>probe.hero.faders[2]))>.95);
 const center=await page.evaluate(()=>probe.project(400,350));await page.mouse.move(center.x,center.y);await page.mouse.wheel(0,250);assert.equal(await page.evaluate(()=>probe.view.getState().scroll),250);
 assert.equal(await page.locator('iframe,.ex-lite').count(),0);assert.deepEqual(errors,[]);await page.evaluate(()=>probe.dispose());console.log('LITE_TRIAD_ACTUAL_TEXTURE_UV_AND_OTHER_SCREENS_LAB_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
