// Production exhibition adapter, exercised through real mesh UVs and input.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1500,height:900}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const source=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=source.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/cockpit.css"><style>html,body{margin:0;background:#111}canvas{display:block}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {createExhibition} from 'ship/exhibition';window.__orbitaProbe=true;
 const r=new THREE.WebGLRenderer({antialias:true});r.setSize(1500,900);document.body.append(r.domElement);const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-.8,.8,.48,-.48,.01,10);camera.position.set(0,0,3);camera.layers.enable(1);scene.add(camera);
 const display=createExhibition(r),meshes={},anchor=new THREE.Group();scene.add(anchor);display.setHologramAnchor(anchor);
 for(const [id,x,y,w,h] of [[2,-.54,.16,.208,.154],[0,0,.16,.476,.226],[3,.54,.16,.208,.154],[5,0,-.19,.24,.105]]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:'white'}));mesh.position.set(x,y,0);mesh.layers.set(1);scene.add(mesh);display.attach({index:id,mesh,base:new THREE.Color('white')});meshes[id]=mesh}
 display.prepare();const loop=t=>{display.update(t,true,false,false);display.project(camera,1500,900,true,false);r.render(scene,camera);requestAnimationFrame(loop)};requestAnimationFrame(loop);
 window.display=display;window.meshes=meshes;window.mode=x=>window.dispatchEvent(new CustomEvent('orbita-camera-mode',{detail:x}));window.addEventListener('orbita-screen-focus-request',e=>{if(['dock','all',0,2,3].includes(e.detail))window.mode(e.detail)});
 window.pixel=(x,y)=>{const m=meshes[0],p=new THREE.Vector3((x/1536-.5)*.476,(.5-y/730)*.226,0).applyMatrix4(m.matrixWorld).project(camera);return {x:(p.x+1)*750,y:(1-p.y)*450}};
 window.opened=[];window.open=(...a)=>{opened.push(a);return null};
 </script>`;
 await page.route('**/assets/immersive/test-production-lite.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/test-production-lite.html');
 await page.waitForFunction(()=>window.__orbitaProbeLiteState&&window.__orbitaProbeLiteTexture?.version>0,{timeout:30000});
 assert.equal(await page.evaluate(()=>meshes[0].material.map===window.__orbitaProbeLiteTexture&&meshes[0].material.map.isCanvasTexture),true);
 assert.equal(await page.evaluate(()=>__orbitaProbeLiteState.scroll),0);assert.equal(await page.locator('.ex-lite,iframe[src*="/lite/"]').count(),0);
 await page.evaluate(()=>mode(0));
 const pos=async(x,y)=>page.evaluate(([x,y])=>pixel(x,y),[x,y]);
 // Hero CTA and the accessible mirror both navigate the actual screen texture.
 const featured=await pos(1290,41);await page.mouse.click(featured.x,featured.y);await page.waitForFunction(()=>__orbitaProbeLiteState.scroll>600&&__orbitaProbeLiteState.scroll<1100,null,{timeout:30000});
 await page.waitForFunction(()=>__orbitaProbeLiteRegions?.some(r=>r.id==='project:mathpath'),null,{timeout:30000});
 const uvProject=await page.evaluate(()=>{const r=__orbitaProbeLiteRegions.find(r=>r.id==='project:mathpath');return {x:r.x+r.w/2,y:r.y+r.h/2+730-__orbitaProbeLiteState.scroll}});const projectPoint=await pos(uvProject.x,uvProject.y);await page.mouse.click(projectPoint.x,projectPoint.y);await page.waitForFunction(()=>__orbitaProbeLiteState.projectId==='mathpath',null,{timeout:30000});
 const mirror=page.locator('[data-screen="0"]');assert.equal(await mirror.locator('[data-lite-project]').count(),8);await mirror.locator('[data-lite-project="china"]').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>__orbitaProbeLiteState.projectId==='china',null,{timeout:30000});await mirror.locator('[data-lite-project-detail]').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>__orbitaProbeLiteState.projectDetails===true,null,{timeout:30000});assert.equal(await mirror.locator('[data-lite-nav="selected-work"]').count(),1);assert.equal(await mirror.locator('a[href="https://mathpath.mencan308.workers.dev/"]').count(),1);await mirror.locator('[data-lite-nav="hero"]').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>__orbitaProbeLiteState.scroll<20,null,{timeout:30000});
 let a=await pos(1337,630),c=await pos(1337,505);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(c.x,c.y,{steps:4});await page.mouse.up();
 await page.waitForFunction(()=>__orbitaProbeLiteState.faders[0]>.9,null,{timeout:10000});
 const nav=await pos(574,675);await page.mouse.click(nav.x,nav.y);
 await page.waitForFunction(()=>__orbitaProbeLiteState.scroll>5000,null,{timeout:30000});
 const music=await pos(1000,570);await page.mouse.move(music.x,music.y);await page.mouse.wheel(0,300);await page.waitForFunction(()=>__orbitaProbeLiteState.scroll>5300,null,{timeout:30000});
 // A native, keyboard-reachable mirror navigates the same texture, not an overlay.
 assert.equal(await mirror.getAttribute('aria-label'),'HX—9 / 02 · Portfolio 2D');await mirror.locator('[data-lite-nav="games"]').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>__orbitaProbeLiteState.scroll>8500,null,{timeout:30000});
 await mirror.locator('[data-lite-track="0"]').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>__orbitaProbeLiteState.recording==='playing',null,{timeout:30000});
 const slider=mirror.locator('[data-lite-seek]');await slider.focus();await page.keyboard.press('End');await page.waitForFunction(()=>__orbitaProbeLiteState.recordingTime>__orbitaProbeLiteState.recordingDuration*63/64,null,{timeout:30000});await page.waitForFunction(()=>document.querySelector('[data-lite-seek]').value==='63',null,{timeout:10000});assert.match(await slider.getAttribute('aria-valuetext'),/trên/);
 await mirror.locator('[data-lite-audio]').click();await page.waitForFunction(()=>__orbitaProbeLiteState.recording==='paused',null,{timeout:10000});await slider.focus();await page.keyboard.press('Home');await page.waitForFunction(()=>__orbitaProbeLiteState.recording==='playing'&&__orbitaProbeLiteState.recordingTime<5,null,{timeout:30000});
 await page.evaluate(()=>mode(3));await page.waitForFunction(()=>!['playing','loading'].includes(__orbitaProbeLiteState.recording),null,{timeout:15000});
 await page.evaluate(()=>display.park());await page.waitForTimeout(200);const version=await page.evaluate(()=>__orbitaProbeLiteTexture.version);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>__orbitaProbeLiteTexture.version),version);
 await page.evaluate(()=>display.dispose());assert.equal(await page.locator('[data-hx9-displays]').count(),0);assert.deepEqual(errors,[]);console.log('HX9_LITE_ACTUAL_TEXTURE_DEFAULT_UV_INPUT_A11Y_DISPOSE_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
