// Proof of the reusable hero effect on a real Three.js CanvasTexture. This is
// intentionally a lab harness, not the unfinished production portfolio port.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium:playwright}=require('playwright-core'), chromium=require('@sparticuz/chromium').default;
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:900,height:500}}), errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8');
  const importmap=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
  const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><style>html,body{margin:0;background:#111}</style><script type="importmap">${importmap}</script><script type="module">
    import * as THREE from 'three'; import {createHeroRenderer} from './src/lite-hero.js';
    await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
    const gl=new THREE.WebGLRenderer({antialias:true});gl.setSize(900,500);document.body.append(gl.domElement);
    const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1.7,1.7,.944,-.944,.1,10);camera.position.z=3;
    const screen=document.createElement('canvas');const hero=createHeroRenderer(screen,()=>.99);hero.resize(1536,730,1);
    const texture=new THREE.CanvasTexture(screen);texture.colorSpace=THREE.SRGBColorSpace;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3,3*730/1536),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));scene.add(mesh);
    const faders=[.35,.3,0,.25], frame={faders,intro:{v:0,reveal:1},velocity:0,reduced:false};
    const draw=()=>{hero.draw(frame);texture.needsUpdate=true;gl.render(scene,camera)};
    for(let i=0;i<5;i++)draw();
    const ray=new THREE.Raycaster(), mouse=new THREE.Vector2();let lastUV=null;
    gl.domElement.addEventListener('pointermove',event=>{const box=gl.domElement.getBoundingClientRect();mouse.set((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);ray.setFromCamera(mouse,camera);const hit=ray.intersectObject(mesh)[0];if(hit?.uv){lastUV=[hit.uv.x,hit.uv.y];hero.move(hit.uv.x,1-hit.uv.y);draw()}});
    window.probe={screen,texture,mesh,hero,draw,faders,getUV:()=>lastUV,dispose:()=>{hero.dispose();texture.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
  </script>`;
  await page.route('**/assets/immersive/lite-texture-probe.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));
  await page.goto('http://127.0.0.1:4173/assets/immersive/lite-texture-probe.html');
  await page.waitForFunction(()=>window.probe?.texture?.isCanvasTexture,{timeout:30000});
  const before=await page.evaluate(()=>{const {screen,mesh,texture}=window.probe; const a=screen.getContext('2d').getImageData(0,0,screen.width,screen.height).data;let bright=0,sum=0;for(let i=0;i<a.length;i+=16){if(a[i]+a[i+1]+a[i+2]>140)bright++;sum=(sum+a[i]*3+a[i+1]*5+a[i+2]*7)>>>0;}return {bright,sum,texture:mesh.material.map===texture,version:texture.version}});
  assert(before.bright>1000 && before.texture,'real lettering must reach the mesh CanvasTexture');
  assert.equal(await page.locator('iframe,.ex-lite').count(),0,'no projected web page in the scene');
  await page.mouse.move(550,250);
  const after=await page.evaluate(()=>{const {screen,texture,faders,draw,getUV}=window.probe;faders[0]=.9;faders[1]=.8;draw();const a=screen.getContext('2d').getImageData(0,0,screen.width,screen.height).data;let sum=0;for(let i=0;i<a.length;i+=16)sum=(sum+a[i]*3+a[i+1]*5+a[i+2]*7)>>>0;return {uv:getUV(),sum,version:texture.version}});
  assert(after.uv && after.uv[0]>.5 && after.uv[0]<1,'pointer must map through the 3D plane UV');
  assert.notEqual(after.sum,before.sum,'pointer/fader input must affect the actual texture');
  assert(after.version>before.version); assert.deepEqual(errors,[]);
  await page.screenshot({path:'.cache/browser/lite-texture-hero.png'});
  await page.evaluate(()=>window.probe.dispose());
  console.log('LITE_HERO_SHARED_RENDERER_REAL_TEXTURE_UV_PROBE_PASS',JSON.stringify({before,after}));
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
