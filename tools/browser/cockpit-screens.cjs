// Optional real-WebGL smoke: the other original screens, selection and launch.
// Serve dist-pages first; expose playwright-core and @sparticuz/chromium via NODE_PATH.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {chromium: playwright} = require('playwright-core')
const chromium = require('@sparticuz/chromium').default
const base = process.env.ORBITA_TEST_URL || 'http://127.0.0.1:4173/'
;(async () => {
  const browser = await playwright.launch({executablePath: await chromium.executablePath(), headless:true, args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']})
  const page = await browser.newPage({viewport:{width:1500,height:900}})
  const errors=[]
  page.on('pageerror', e=>errors.push(String(e)))
  const source=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8')
  const map=source.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1]
  const harness=`<!doctype html><base href="/assets/immersive/"><style>html,body{margin:0;background:#111}canvas{display:block}</style><script type="importmap">${map}</script><script type="module">
    import * as THREE from 'three';import {createExhibition,TriadSurfaces} from 'ship/exhibition';
    const r=new THREE.WebGLRenderer({antialias:true});r.setSize(1500,900);document.body.append(r.domElement);
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-.8,.8,.48,-.48,.01,10);camera.position.set(0,0,3);camera.lookAt(0,0,0);camera.layers.enable(1);scene.add(camera);
    const display=createExhibition(r),meshes={};const anchor=new THREE.Group();scene.add(anchor);display.setHologramAnchor(anchor);window.guideAnchor=anchor;const coords=[[2,-.54,.16,.208,.154],[0,0,.16,.476,.226],[3,.54,.16,.208,.154],[5,0,-.19,.24,.105],[1,-.4,-.19,.044,.044],[6,.4,-.19,.152,.114]];
    for(const [id,x,y,w,h] of coords){const mesh=new THREE.Mesh(id===1?new THREE.CircleGeometry(w/2,24):new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:'white'}));mesh.position.set(x,y,0);mesh.layers.set(1);scene.add(mesh);display.attach({index:id,mesh,base:new THREE.Color('white')});meshes[id]=mesh;}
    display.prepare();const loop=t=>{display.update(t,true,false,false);display.project(camera,1500,900,true,false);r.render(scene,camera);requestAnimationFrame(loop)};requestAnimationFrame(loop);
    window.display=display;window.meshes=meshes;window.opened=[];window.open=(...a)=>{window.opened.push(a);return null};window.launches=0;window.addEventListener('orbita-hx9-enter',()=>window.launches++);
    window.mode=value=>window.dispatchEvent(new CustomEvent('orbita-camera-mode',{detail:value}));
    window.clickUV=(id,u,v)=>{const m=meshes[id],b=m.geometry.boundingBox??(m.geometry.computeBoundingBox(),m.geometry.boundingBox);const p=new THREE.Vector3(b.min.x+(b.max.x-b.min.x)*u,b.min.y+(b.max.y-b.min.y)*v,0).applyMatrix4(m.matrixWorld).project(camera);r.domElement.dispatchEvent(new MouseEvent('click',{bubbles:true,button:0,clientX:(p.x+1)*750,clientY:(1-p.y)*450}));};
    window.region=(id,work,kind)=>{const t=new TriadSurfaces(),m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial());t.attachSurface(id,m);t.enablePainting();t.state.selected=work;t.state.prev=work;t.state.transition=1;t.flush();const s=t.surfaces.get(id),a=s.regions.find(r=>r.kind===kind);const out=a&&{u:(a.x+a.w/2)/s.w,v:1-(a.y+a.h/2)/s.h,data:a.data};t.dispose();return out};
  </script>`
  await page.route('**/assets/immersive/test-harness.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}))
  await page.route('**/test-parent.html',r=>r.fulfill({status:200,contentType:'text/html',body:'<style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe src="/assets/immersive/test-harness.html"></iframe>'}))
  await page.goto(new URL('test-parent.html',base).href)
  const frame=page.frames().find(f=>f.url().includes('test-harness'))
  assert(frame)
  await frame.waitForFunction(()=>window.meshes && Object.values(window.meshes).every(m=>m.material.map?.isCanvasTexture),null,{timeout:30000})
  await frame.waitForTimeout(1500)
  await frame.evaluate(()=>window.mode('all'))
  await frame.waitForFunction(()=>window.guideAnchor.getObjectByName('hx9-spatial-instruction')?.visible)
  assert.equal(await frame.evaluate(()=>window.guideAnchor.getObjectByName('hx9-spatial-instruction').parent===window.guideAnchor),true)
  assert.equal(await frame.evaluate(()=>!!window.meshes[0].getObjectByName('hx9-spatial-instruction')),false)
  await frame.evaluate(()=>window.mode(0))
  assert.equal(await frame.evaluate(()=>window.guideAnchor.getObjectByName('hx9-spatial-instruction').visible),false,'hologram must disappear on close-up')
  await frame.evaluate(()=>window.mode('all'))
  assert.equal(await frame.evaluate(()=>window.guideAnchor.getObjectByName('hx9-spatial-instruction').visible),true)
  // The side dossier retains keyboard selection and UV links after the centre
  // changes to the 2D portfolio. An old fading link must not open.
  const oldLink=await frame.evaluate(()=>window.region(3,'mot-chut-yeu-thuong-3','link'))
  assert(oldLink)
  await frame.evaluate(link=>{window.mode('all');window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit4'}));window.mode(3);window.clickUV(3,link.u,link.v);window.mode('all')},oldLink)
  await frame.waitForFunction(()=>document.querySelector('[data-screen="3"] .ex-evidence-title')?.textContent?.toLowerCase().includes('mathpath'))
  assert.equal(await frame.evaluate(()=>window.opened.length),0,'a crossfading old link cannot open')
  await frame.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'})))
  await frame.waitForFunction(()=>document.querySelector('[data-screen="2"] h2')?.textContent==='MEN LEE')
  await frame.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'})))
  await frame.waitForTimeout(2500)
  const link=await frame.evaluate(()=>window.region(3,'mathpath','link'))
  assert.equal(link.data,'https://mathpath.mencan308.workers.dev/')
  await frame.evaluate(()=>window.mode(3))
  await frame.waitForFunction(link=>{if(window.opened.length) return true; window.clickUV(3,link.u,link.v); return window.opened.length>0},link,{timeout:45000})
  assert.equal(await frame.evaluate(()=>window.opened[0][0]),link.data)
  await frame.evaluate(()=>{window.mode('all');window.display.setIslandGate(false,45);window.clickUV(5,.5,.5)})
  assert.equal(await frame.evaluate(()=>window.launches),0)
  await frame.evaluate(()=>window.display.setIslandGate(true,100))
  await frame.waitForTimeout(500)
  await frame.evaluate(()=>window.clickUV(5,.5,.5))
  assert.equal(await frame.evaluate(()=>window.launches),1)
  assert.deepEqual(errors,[])
  console.log('OTHER_COCKPIT_SCREENS_INTERACTION_PASS')
  await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
