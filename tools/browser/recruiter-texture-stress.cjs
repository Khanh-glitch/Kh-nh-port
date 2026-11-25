// Reproducible synthetic endurance test of the real Triad CanvasTexture adapter.
// This is not a substitute for physical GPU, OS tab-switch or human UX testing.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{
 const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox','--js-flags=--expose-gc']});
 try{
  const page=await browser.newPage({viewport:{width:768,height:365}}),errors=[];let crashed=false;
  page.on('pageerror',e=>errors.push(String(e)));page.on('crash',()=>crashed=true);
  const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
  const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><script type="importmap">${map}</script><script type="module">
    import * as THREE from 'three';import {TriadSurfaces} from 'ship/exhibition';import {createPortfolioSurface} from './src/lite-portfolio.js';
    await Promise.all([document.fonts.load('800 100px "Bricolage Grotesque Variable"'),document.fonts.load('italic 48px "Fraunces Variable"'),document.fonts.load('400 11px "JetBrains Mono Variable"')]);
    const gl=new THREE.WebGLRenderer();gl.setSize(768,365);document.body.append(gl.domElement);const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.536,1.536,.73,-.73,.1,10);camera.position.z=3;
    const triad=new TriadSurfaces(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.072,1.46),new THREE.MeshBasicMaterial());scene.add(mesh);triad.attachSurface(0,mesh);triad.enablePainting();const surface=triad.surfaces.get(0);let port;
    window.make=()=>{port=createPortfolioSurface(surface.canvas,{reduced:true,invalidate:()=>{}});port.focus(true);port.setFocused(true);surface.paint=()=>port.paint(performance.now())};
    window.paint=()=>{port.tick(performance.now());triad.mark(0);triad.flush();gl.render(scene,camera)};
    window.seek=(id,n=0)=>{port.go(id);if(n)port.wheel(n);paint()};
    window.clickRegion=(id)=>{const r=port.regions().find(x=>x.id===id);if(!r)throw Error('missing region '+id);const s=port.state();let sectionTop=0;for(const [name,height] of [['hero',730],['selected-work',3033],['manifesto',1231],['band:CH01 · Âm nhạc · Bản thu',94],['music',1616],['events',5046],['band:CH03 · Trò chơi · Insert coin',94],['games',1531],['band:CH04 · Video · 24 khung hình / giây',94],['video',3479],['patchbay',794],['contact',1348]]){if(name===r.owner)break;sectionTop+=height}const x=r.x+r.w/2,y=r.y+r.h/2+sectionTop-s.scroll;if(y<0||y>=730)throw Error('offscreen '+id+' y='+y);const u=x/1536,v=1-y/730;port.pointer('down',u,v);port.pointer('up',u,v);const after=port.state();paint();return after};
    window.urls=[];window.open=(url)=>{urls.push(url);return null};window.make();paint();window.api={state:()=>port.state(),pause:()=>port.focus(false),resume:()=>{port.focus(true);port.setFocused(true)},dispose:()=>port.dispose(),sameTexture:()=>mesh.material.map===surface.texture&&surface.texture.isCanvasTexture,finish:()=>{port.dispose();triad.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
  </script>`;
  await page.route('**/assets/immersive/test-recruiter-stress.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/test-recruiter-stress.html');await page.waitForFunction(()=>window.api,{timeout:30000});
  assert.equal(await page.evaluate(()=>api.sameTexture()),true);
  const started=Date.now();
  const result=await page.evaluate(()=>{
   const durations=[],expected=['https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12','https://www.youtube.com/watch?v=179btG24VE8','https://www.facebook.com/reel/848691413758411','https://plo.vn/mot-chut-yeu-thuong-lan-3-thap-sang-niem-tin-cho-nan-nhan-tai-nan-giao-thong-post890553.html'];
   for(let i=0;i<100;i++){
    const t=performance.now();seek('music',120);clickRegion('music-link:0:0');clickRegion('music-link:0:1');clickRegion('music-link:1:0');clickRegion('track:1');
    if(api.state().selected!==1||api.state().playing)throw Error('music selection or unexpected simulated sound');
    seek('events',240);clickRegion('event-quick:0');seek('games',450);const gameAfterInput=clickRegion('game');if(!['loading','play'].includes(gameAfterInput.duelStatus))throw Error('game input failed at iteration '+i+' with state '+JSON.stringify(gameAfterInput.duelStatus));
    seek('video',500);seek('patchbay',200);seek('contact',350);seek('hero');api.pause();api.resume();
    const actual=urls.splice(0);if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('wrong targets: '+JSON.stringify(actual));durations.push(performance.now()-t);
   }
   api.dispose();for(let i=0;i<20;i++){make();seek('music',650);seek('hero');api.dispose()}
   durations.sort((a,b)=>a-b);return {journeys:100,linkActivations:400,gameInteractions:100,pauseResumePairs:100,recreations:20,medianJourneyMs:Math.round(durations[49]),p95JourneyMs:Math.round(durations[94]),maxJourneyMs:Math.round(durations[99]),webgl:glInfo()};
   function glInfo(){const c=document.querySelector('canvas'),g=c.getContext('webgl2')||c.getContext('webgl');const ext=g?.getExtension('WEBGL_debug_renderer_info');return ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable'}
  });
  assert.equal(crashed,false);assert.deepEqual(errors,[]);await page.evaluate(()=>api.finish());
  console.log('RECRUITER_TEXTURE_STRESS_PASS',JSON.stringify({...result,wallSeconds:Math.round((Date.now()-started)/1000)}));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
