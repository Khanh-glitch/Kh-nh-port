// Delivered DOM instruments + original dashboard GLB, no mocked media decoder.
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
const {readFileSync}=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const resolverRequests=[];
 const page=await b.newPage({viewport:{width:1600,height:900}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',r=>{if(r.url().includes('unicode-font-resolver'))resolverRequests.push(r.url())});
 const base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/';
 const {imports}=JSON.parse(readFileSync('dist-pages/assets/immersive/index.html','utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
 await page.route('https://drive.google.com/**',r=>r.fulfill({contentType:'text/html',body:'<button>Provider Play fixture</button>'}));
 await page.route('**/audience-qa.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><base href="/assets/immersive/"><style>html,body{margin:0;background:#02070b}canvas{width:100vw;height:100vh}</style><script type="importmap">${JSON.stringify({imports})}</script><canvas></canvas>`}));
 await page.goto(base+'audience-qa.html');
 await page.evaluate(async()=>{
  const THREE=await import('three'),{default:content}=await import('ship/content'),{makeCatalog}=await import('/assets/immersive/src/recruiter-catalog.js');
  const {createSpatialDeck}=await import('/assets/immersive/src/spatial-deck.js');
  const catalog=makeCatalog(content);let selected=catalog[0];
  const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,100);camera.position.z=8;camera.updateMatrixWorld();
  const surfaces=new Map([[2,-3.65,3.1,2.3],[0,0,4,1.9],[3,3.65,3.1,2.3]].map(([i,x,w,h])=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial());mesh.position.x=x;mesh.updateMatrixWorld();return [i,{mesh}]}));
  window.deck=createSpatialDeck({catalog,getWork:()=>selected,choose:id=>{selected=catalog.find(w=>w.id===id);window.deck.render()},canvas:document.querySelector('canvas'),person:content.person,launch:()=>{},focus:()=>{}});
  window.deck.setVisible(true);window.catalog=catalog;window.choose=id=>{selected=catalog.find(w=>w.id===id);window.deck.render()};window.current=()=>selected.id;
  const tick=()=>{window.deck.project(camera,surfaces,innerWidth,innerHeight);window.tick=requestAnimationFrame(tick)};tick();
 });
 await page.waitForFunction(()=>!document.querySelector('.hx9-spatial-deck').hidden);
 assert.equal(await page.evaluate(()=>window.current()),'que-qua-quao');
 assert.match(await page.locator('.sd-screen-2').innerText(),/UEH/);
 for(const [mode,ids] of [['product',['ripple','heroes-assemble','ragnarok-the-last-island','apex-chaos']],['editing',['heroes-assemble-cinematic','scammaze-cinematic','veinora-interior-film','bigbass-splash-ads','thanh-am-cua-hoa-binh']],['ux',['que-qua-quao','ripple','heroes-assemble-cinematic','mot-chut-yeu-thuong-3']]]){
  await page.locator('.sd-audience').selectOption(mode);
  assert.deepEqual(await page.evaluate(n=>window.catalog.slice(0,n).map(w=>w.id),ids.length),ids);
  assert.equal(await page.evaluate(()=>window.current()),ids[0]);
 }
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('orbita-project-step',{detail:'next'})));
 assert.equal(await page.evaluate(()=>window.current()),'ripple');
 await page.evaluate(()=>window.choose('heroes-assemble'));
 await page.locator('.sd-play').click();
 await page.waitForFunction(()=>{const v=document.querySelector('.sd-player');return v?.tagName==='VIDEO'&&!v.paused&&v.videoWidth>0&&v.currentTime>.5},null,{timeout:30000});
 await page.waitForTimeout(4000);
 const media=await page.locator('video').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,time:v.currentTime,src:v.currentSrc,quality:v.getVideoPlaybackQuality?.().toJSON?.()||{total:v.getVideoPlaybackQuality?.().totalVideoFrames,dropped:v.getVideoPlaybackQuality?.().droppedVideoFrames}}));
 assert.match(media.src,/deck-heroes-duel.mp4/);assert.ok(media.time>2);console.log('HEROES_ORIGINAL_PLAYBACK',JSON.stringify(media));
 await page.evaluate(()=>window.choose('veinora-interior-film'));
 assert.equal(await page.locator('iframe.sd-player').count(),0,'selecting a film stays on its preview until explicit Play');
 await page.locator('.sd-play').click();
 await page.waitForFunction(()=>document.querySelector('iframe.sd-player')?.src.includes('drive.google.com'));
 await page.frameLocator('iframe.sd-player').getByRole('button',{name:'Provider Play fixture'}).click();
 await page.evaluate(()=>window.deck.setVisible(false));assert.equal(await page.locator('iframe.sd-player').count(),0,'hiding cockpit removes provider instead of remounting it');
 await page.evaluate(()=>{window.deck.setVisible(true);window.deck.render()});assert.equal(await page.locator('iframe.sd-player').count(),0);await page.locator('.sd-play').click();await page.waitForFunction(()=>document.querySelector('iframe.sd-player'));
 await page.evaluate(()=>window.choose('que-qua-quao'));assert.equal(await page.locator('video,iframe').count(),0);
 await page.waitForTimeout(500);await page.screenshot({path:'.cache/cockpit-audiences.png'});
 // Load and inspect actual GLTF associations. Installing instruments must not
 // replace any original geometry/material or lose a key to static batching.
 const instruments=await page.evaluate(async()=>{
  const {GLTFLoader}=await import('ship/hx9'),{installCabinInstruments}=await import('ship/cabinInstruments');
  const {Text}=await import('ship/spatialText');const symbol=new Text();symbol.font=new URL('fonts/MenniSpatial-Regular.ttf',document.baseURI).href;symbol.text='Thiết kế trải nghiệm ← → ↗ ▶';await new Promise(resolve=>symbol.sync(resolve));symbol.dispose();
  const gltf=await new GLTFLoader().loadAsync('/assets/immersive/model/dashboard.glb');
  const control=installCabinInstruments(gltf),actions=control.keys.map(k=>k.userData.hx9CabinAction);
  control.update(0,true);const key=control.keys[0],halo=key.children.find(o=>o.isMesh&&!o.text),before=halo.material.opacity;
  control.hover(key);control.update(0,true);if(!(halo.material.opacity>before))throw Error('Individual key must brighten on hover');control.hover(null);
  const at=action=>control.keys.find(k=>k.userData.hx9CabinAction===action).children.find(o=>o.isMesh&&!o.text);
  window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:[2]}));control.update(0,true);
  if(!(at(2).material.opacity>at(0).material.opacity))throw Error('Guide must highlight the explained keys only');
  window.dispatchEvent(new CustomEvent('orbita-cabin-guide-step',{detail:[]}));
  let progress;gltf.scene.traverse(o=>{if(typeof o.text==='string'&&o.text.includes('0%'))progress=o});
  window.postMessage({type:'ORBITA_SPACE_READY',progress:47,ready:false,status:'warming'},location.origin);
  await new Promise(r=>setTimeout(r,50));const copy=progress?.text;
  const selected=window.current();control.activate(control.keys[0]);const after=window.current();
  control.dispose();return {actions,copy,selected,after};
 });
 console.log('INSTRUMENTS',JSON.stringify(instruments));assert.equal(instruments.actions.length,14);assert.match(instruments.copy,/47%/);assert.notEqual(instruments.selected,instruments.after);
 assert.deepEqual(resolverRequests,[],'All tested Vietnamese and symbol glyphs must stay local');assert.deepEqual(errors,[]);console.log('COCKPIT_AUDIENCES_BROWSER_PASS',JSON.stringify(instruments));
 await page.evaluate(()=>{cancelAnimationFrame(window.tick);window.deck.dispose()});
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
