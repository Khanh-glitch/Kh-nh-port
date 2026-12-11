// Full delivered Experience: original island, sky, lights, composer and exhibits.
// Only camera/state are controlled; remote frames are blocked, not certified.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1000,height:650}}),errors=[],shaderErrors=[];
 page.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',String(e))});page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))shaderErrors.push(m.text())});
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
 const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route(/^https:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
 await page.route('**/immersive-upgrade-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#02070b}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {audio} from 'orbita/audio';window.audio=audio;import {jsx} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {_roots} from '@react-three/fiber';import * as THREE from 'three';import {Experience} from 'orbita/scene/Experience';import {useStore} from 'orbita/store';import {player} from 'orbita/world';
 useStore.setState({phase:'playing',paused:true,freeMouse:true,muted:true,quality:'high'});window.store=useStore;window.player=player;
 createRoot(document.getElementById('root')).render(jsx(Experience,{}));
 window.setup=()=>{const root=_roots.get(document.querySelector('canvas'));if(!root)return false;const s=root.store.getState();window.scene=s.scene;window.camera=s.camera;window.gl=s.gl;window.THREE=THREE;window.draw=()=>{s.advance(10000+performance.now()/1000,true);s.gl.getContext().finish()};if(s.scene.getObjectByName('capability-cube-exhibit')){s.setFrameloop('never');if(!window.cameraOverride){window.cameraOverride=true;s.internal.subscribe({current:()=>{if(window.qaPose){s.camera.position.set(...window.qaPose[0]);s.camera.lookAt(...window.qaPose[1]);s.camera.updateMatrixWorld()}}},0,root.store)}}window.pose=(p,t)=>{window.qaPose=[p,t];s.camera.position.set(...p);s.camera.lookAt(...t);s.camera.updateMatrixWorld();player.pos.set(...p);const d=new THREE.Vector3(...t).sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y)};return !!scene.getObjectByName('capability-cube-exhibit')};
 </script>`}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'immersive-upgrade-review.html?shaderDebug=1');
 await page.waitForFunction(()=>window.setup?.(),null,{timeout:180000});
 const out='docs/verification/immersive-upgrade/';fs.mkdirSync(out,{recursive:true});
 const media=JSON.parse(fs.readFileSync(out+'audio-sources.json','utf8'));
 const decoded=await page.evaluate(async paths=>{
   await audio.start();const ctx=audio.ctx,results=[];
   for(const path of paths){const response=await fetch(path);if(!response.ok)throw Error('Audio '+response.status+': '+path);const buffer=await ctx.decodeAudioData(await response.arrayBuffer());let peak=0;const data=buffer.getChannelData(0);for(let i=0;i<data.length;i+=97)peak=Math.max(peak,Math.abs(data[i]));if(peak<.0001)throw Error('Silent audio '+path);results.push({path,seconds:buffer.duration,channels:buffer.numberOfChannels,peak})}
   return results;
 },media.map(m=>m.path));
 assert.equal(decoded.filter(m=>m.path.includes('/voice/')).length,13);
 const piano=await page.evaluate(()=>({ready:audio.pianoReady,notes:audio.samples.map(s=>s.midi),oscillators:typeof audio.ctx.createOscillator}));assert(piano.ready);assert.equal(piano.notes.length,10);
 const pose=await page.evaluate(()=>{
   let monitor;scene.traverse(o=>{if(o.isMesh&&o.userData.itemId==='ultrawide-monitor'&&o.geometry.type==='PlaneGeometry')monitor=o});if(!monitor)throw Error('Original small VNG display missing');
   const center=monitor.getWorldPosition(new THREE.Vector3()),normal=new THREE.Vector3(0,0,1).applyQuaternion(monitor.getWorldQuaternion(new THREE.Quaternion()));
   const eye=center.clone().addScaledVector(normal,4.3);eye.y+=.3;window.pose(eye.toArray(),center.toArray());window.monitor=monitor;window.draw();return {eye:eye.toArray(),center:center.toArray(),item:monitor.userData.itemId};
 });
 await page.waitForFunction(()=>{window.draw();return monitor.material.map?.image?.width===1808},null,{timeout:60000});
 await page.screenshot({path:out+'vng-secondary.png',timeout:120000});
 const screen=await page.evaluate(()=>({item:monitor.userData.itemId,width:monitor.material.map.image.width,height:monitor.material.map.image.height,colorSpace:monitor.material.map.colorSpace}));
 const images=JSON.parse(fs.readFileSync(out+'vng-secondary.json','utf8'));
 const dimensions=await page.evaluate(async paths=>{const results=[];for(const path of paths){const image=new Image();image.src=path;await image.decode();results.push({path,width:image.naturalWidth,height:image.naturalHeight})}return results},images.map(i=>i.path));assert.equal(dimensions.length,12);assert(dimensions.every(i=>Math.max(i.width,i.height)>2000));
 assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
 const result={scope:'Original full high-quality island Experience, original composer and materials; controlled camera and manually advanced frames for review. No real-time performance or remote-app certification.',decoded,piano,pose,screen,dimensions,errors,shaderErrors};fs.writeFileSync(out+'browser.json',JSON.stringify(result,null,2));console.log('IMMERSIVE_UPGRADE_PASS',JSON.stringify({audio:decoded.length,pianoNotes:piano.notes.length,secondaryImages:dimensions.length,screen,errors,shaderErrors}));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
