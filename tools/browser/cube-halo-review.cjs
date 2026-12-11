// Full delivered Experience: original island, sky, lights, composer and exhibits.
// Only camera/state are controlled; remote frames are blocked, not certified.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:1280,height:800}}),errors=[],shaderErrors=[];
 page.on('pageerror',e=>{errors.push(String(e));console.log('PAGEERROR',String(e))});page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/.test(m.text()))shaderErrors.push(m.text())});
 const html=fs.readFileSync('dist-pages/index.html','utf8'),map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
 const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route(/^https:\/\/(?!127\.0\.0\.1|localhost)/,r=>r.abort());
 await page.route('**/cube-halo-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#02070b}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx} from 'react/jsx-runtime';import {createRoot} from 'react-dom/client';import {_roots} from '@react-three/fiber';import * as THREE from 'three';import {Experience} from 'orbita/scene/Experience';import {useStore} from 'orbita/store';import {player} from 'orbita/world';
 useStore.setState({phase:'playing',paused:true,freeMouse:true,muted:true,quality:'high'});window.store=useStore;window.player=player;
 createRoot(document.getElementById('root')).render(jsx(Experience,{}));
 window.setup=()=>{const root=_roots.get(document.querySelector('canvas'));if(!root)return false;const s=root.store.getState();window.scene=s.scene;window.camera=s.camera;window.gl=s.gl;window.THREE=THREE;window.draw=()=>{s.advance(10000+performance.now()/1000,true);s.gl.getContext().finish()};if(s.scene.getObjectByName('capability-cube-exhibit')){s.setFrameloop('never');if(!window.cameraOverride){window.cameraOverride=true;s.internal.subscribe({current:()=>{if(window.qaPose){s.camera.position.set(...window.qaPose[0]);s.camera.lookAt(...window.qaPose[1]);s.camera.updateMatrixWorld()}}},0,root.store)}}window.pose=(p,t)=>{window.qaPose=[p,t];s.camera.position.set(...p);s.camera.lookAt(...t);s.camera.updateMatrixWorld();player.pos.set(...p);const d=new THREE.Vector3(...t).sub(player.pos).normalize();player.yaw=Math.atan2(-d.x,-d.z);player.pitch=Math.asin(d.y)};return !!scene.getObjectByName('capability-cube-exhibit')};
 </script>`}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4187/')+'cube-halo-review.html?shaderDebug=1');
 await page.waitForFunction(()=>window.setup?.(),null,{timeout:180000});
 const out='docs/verification/cube-halo/';fs.mkdirSync(out,{recursive:true});
 await page.evaluate(()=>window.pose([27,5.6,18],[27,7.2,9]));
 await page.waitForFunction(()=>window.__orbitaSkyBake?.status==='ready',null,{timeout:120000}).catch(async e=>{console.log('SKY',await page.evaluate(()=>window.__orbitaSkyBake));throw e});
 await page.waitForTimeout(1000);await page.evaluate(()=>{window.draw();window.draw()});
 const inspectRubik=()=>page.evaluate(()=>{
  const root=scene.getObjectByName('capability-cube-exhibit'),rects=[];
  root.traverse(o=>{if(!o.textRenderInfo)return;const b=o.textRenderInfo.blockBounds,points=[];
   for(const x of [b[0],b[2]])for(const y of [b[1],b[3]]){const p=o.localToWorld(new THREE.Vector3(x,y,0)).project(camera);points.push([(p.x+1)*640,(1-p.y)*400])}
   rects.push({text:o.text,left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1]))});
  });return rects;
 });
 const projected=[];
 const checkReadout=async()=>{const r=await inspectRubik(),title=r.find(t=>t.text==='CAPABILITY CUBE'),sub=r.find(t=>t.text==='EDUCATION · RESEARCH · PRACTICE'),status=r.filter(t=>t!==title&&t!==sub);assert(title&&sub&&status.length===4);assert(Math.max(title.bottom,sub.bottom)<Math.min(...status.map(t=>t.top)),'Title/subtitle cannot overlap status at reviewed camera');projected.push(r)};
 await checkReadout();
 const sparkles=await page.evaluate(()=>{const a=[];scene.traverse(o=>{if(o.isPoints&&o.material?.userData.opticalRadialAlpha)a.push({count:o.geometry.attributes.position.count,shader:o.material.fragmentShader.includes('if (strength <= 0.0) discard;')})});return a});
 assert(sparkles.some(s=>s.count===60&&s.shader),'Rubik keeps 60 corrected particles');assert(sparkles.some(s=>s.count===70&&s.shader),'Product Lab keeps 70 corrected particles');
 await page.screenshot({path:out+'rubik-integrated.png',timeout:120000});
 await page.evaluate(()=>window.pose([30,2,14],[27,7,9]));await page.evaluate(()=>{window.draw();window.draw()});await checkReadout();await page.screenshot({path:out+'rubik-close-up.png',timeout:120000});
 // Inspect actual synchronized text and the separate status anchor.
 const readout=await page.evaluate(()=>{const root=scene.getObjectByName('capability-cube-exhibit'),r=root.getObjectByName('cube-status-anchor');const texts=[];root.traverse(o=>{if(o.textRenderInfo){const b=o.textRenderInfo.blockBounds;texts.push({text:o.text,width:b[2]-b[0],height:b[3]-b[1],limit:o.userData.panelWidth})}});return {anchor:r.position.y,texts}});assert.equal(readout.anchor,10.05);
 await page.evaluate(()=>window.pose([0,3.7,12],[0,6.4,0]));await page.evaluate(()=>{window.draw();window.draw()});
 const inspectHalo=()=>page.evaluate(()=>{const a=[];scene.traverse(o=>{if(o.name==='station-halo-copy'){const t=o.children.find(c=>c.textRenderInfo);if(!t)return;const b=t.textRenderInfo.blockBounds,r=o.userData.radius;const maxX=Math.max(Math.abs(b[0]),Math.abs(b[2]));a.push({...o.userData,visible:o.visible,curve:t.curveRadius,detail:t.glyphGeometryDetail,width:b[2]-b[0],height:b[3]-b[1],center:[(b[0]+b[2])/2,(b[1]+b[3])/2],sag:r*(1-Math.cos(maxX/r))})}});return a});
 const outside=await inspectHalo();assert.equal(outside.length,16);for(const t of outside){assert.equal(t.visible,t.outside);assert(Math.abs(Math.abs(t.curve)-t.radius)<.0001);assert(t.width<=4.05*1.01&&t.height<=.56*1.01);assert(t.center.every(v=>Math.abs(v)<.0001));assert(t.detail>=4);assert(t.sag>.01,'Copy has genuine cylindrical displacement');}
 await page.screenshot({path:out+'station-outside.png',timeout:120000});
 await page.evaluate(()=>window.pose([0,3.7,1],[0,6.4,6]));await page.evaluate(()=>{window.draw();window.draw()});const inside=await inspectHalo();assert(inside.every(t=>t.visible!==t.outside));await page.screenshot({path:out+'station-inside.png',timeout:120000});
 const field=await page.evaluate(()=>{const m=scene.getObjectByName('island-perimeter-field');return {height:m.geometry.parameters.height,radialSegments:m.geometry.parameters.radialSegments,fade:m.material.fragmentShader.includes('smoothstep(0.0, 0.15, 1.0 - h)')}});assert(field.fade);assert.equal(field.height,5.2);assert.equal(field.radialSegments,256);
 assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
 const result={scope:'Full delivered high-quality Experience; controlled camera and manually advanced still frames to avoid SwiftShader GPU queue contention; original composer retained. Remote requests blocked; gameplay and real-time performance not tested',sparkles,readout,projected,outside,inside,field,errors,shaderErrors};fs.writeFileSync(out+'browser.json',JSON.stringify(result,null,2));console.log('CUBE_HALO_INTEGRATED_PASS',JSON.stringify({sparkles,field,haloCopies:outside.length,errors,shaderErrors}));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
