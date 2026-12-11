// Actual shipped cockpit and live projected glass, not a recreated SVG fixture.
const {chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default,fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security')});try{
 const p=await b.newPage({viewport:{width:1568,height:890}}),errors=[],out='docs/verification/guide-anchors/';fs.mkdirSync(out,{recursive:true});p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{window.__orbitaProbe=true;localStorage.setItem('menniverse.orientation.v7','done')});
 await p.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4189/')+'assets/immersive/index.html?hx9DiagnosticSpeed=30');
 await p.waitForFunction(()=>window.__orbitaOrientationReady===true,null,{timeout:150000});
 await p.locator('.co-launcher').click();await p.waitForFunction(()=>window.__orbitaReadingLive?.mode==='dock'&&window.__orbitaReadingLive.blend<.001,null,{timeout:90000});
 await p.waitForFunction(()=>window.__orbitaOrientationRects?.filter(r=>r.kind==='key').length===14);
 const samples=[];
 const sample=async(label)=>{
  const s=await p.evaluate(label=>{
   const rects=window.__orbitaOrientationRects,routes=window.__orbitaOrientationRoutes;
   const screen=rects.find(r=>r.kind==='screen'),panel=screen&&document.querySelector('.hx9-spatial-panel[data-screen="'+screen.screen+'"]');
   const card=document.querySelector('.co-card').getBoundingClientRect();
   return {label,group:window.__orbitaKeyTour.group,rects,routes,liveQuad:panel?.__orbitaGlassQuad,card:{left:card.left,top:card.top,right:card.right,bottom:card.bottom},viewport:window.__orbitaOrientationViewport};
  },label);
  const distance=(point,quad)=>Math.min(...quad.map((a,i)=>{const b=quad[(i+1)%4],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy)}));
  for(const r of s.routes){const dest=s.rects.find(d=>d.kind===r.kind&&d.action===r.action&&d.screen===r.screen);assert(dest);assert(distance(r.target,dest.quad)<.01,'Route endpoint must lie on projected destination edge');const c=s.card;assert(Math.min(Math.abs(r.source.x-c.left),Math.abs(r.source.x-c.right),Math.abs(r.source.y-c.top),Math.abs(r.source.y-c.bottom))<.01,'Route starts on the live card boundary');}
  if(s.liveQuad){const rect=s.rects.find(r=>r.kind==='screen');s.glassError=Math.max(...s.liveQuad.map((q,i)=>Math.hypot(q.x-rect.quad[i].x,q.y-rect.quad[i].y)));assert(s.glassError<.01,'Guide uses the very same frame/corners as physical glass');}
  samples.push(s);return s;
 };
 for(const [id,screen,action,count,screens]of [['profile',2,2,2,[0,3]],['work',0,0,3,[0,2,3]],['details',3,3,2,[0,2]]]){
  await p.locator(`[data-guide="${id}"]`).hover();
  await p.waitForFunction(({id,count})=>window.__orbitaKeyTour.group===id&&window.__orbitaOrientationRoutes?.length===count+1,{id,count});
  const s=await sample(id+'-dock');assert(s.routes.some(r=>r.kind==='screen'&&r.screen===screen));
  assert.deepEqual(s.rects.filter(r=>r.kind==='key').map(r=>r.screen).sort((a,b)=>a-b),screens,'Preserve every original side-console shortcut');
  assert.equal(s.routes.filter(r=>r.kind==='key'&&r.action===action).length,count,'Every matching physical button keeps its wire');
  if(id==='profile')await p.screenshot({path:out+'profile-dock.png',timeout:60000});
 }
 // Real guide click initiates the actual reading-camera transition. Compare
 // multiple intermediate frames against physical glass, not just its end pose.
 await p.locator('[data-guide="profile"]').click();
 await p.waitForFunction(()=>window.__orbitaReadingLive?.mode===2&&window.__orbitaReadingLive.blend>.05);
 for(let i=0;i<5;i++){await sample('profile-moving-'+i);await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))}
 await p.waitForFunction(()=>window.__orbitaReadingLive?.mode===2&&window.__orbitaReadingLive.blend>.999,null,{timeout:90000});
 await sample('profile-focused');await p.screenshot({path:out+'profile-focused.png',timeout:60000});
 assert.equal(await p.locator('.co-orientation:not([hidden])').count(),1);
 // Short desktop naturally places the legend at the top: source must switch
 // to its lower edge, rather than drawing from its old hard-coded upper edge.
 await p.setViewportSize({width:1366,height:620});
 await p.locator('[data-guide="island"]').click();
 await p.waitForFunction(()=>window.__orbitaOrientationViewport?.h===620&&window.__orbitaReadingLive?.mode==='dock'&&window.__orbitaReadingLive.blend<.001,null,{timeout:90000});
 for(const id of ['profile','browse','island']){
  await p.locator(`[data-guide="${id}"]`).hover();await p.waitForFunction(id=>window.__orbitaKeyTour.group===id,id);
  const s=await sample(id+'-top-card');assert.equal(s.routes.length,id==='browse'?7:id==='profile'?3:1);assert(s.routes.every(r=>Math.abs(r.source.y-s.card.bottom)<.01),'Card above cockpit must route from its bottom edge');
  if(id==='profile')await p.screenshot({path:out+'profile-top-card.png',timeout:60000});
 }
 // Touch continues using the actual existing six-button dock, no routed wires.
 await p.setViewportSize({width:390,height:844});await p.locator('[data-guide="profile"]').click();
 await p.waitForFunction(()=>window.__orbitaOrientationViewport?.w===390&&window.__orbitaKeyTour.group==='profile'&&window.__orbitaOrientationRoutes?.length===0);
 const mobile=await sample('mobile-profile');assert.equal(await p.locator('.sd-touch-dock button').count(),6);assert.equal(mobile.rects.filter(r=>r.kind!=='screen').length,1);
 await p.screenshot({path:out+'mobile-profile.png',timeout:60000});
 assert.equal(await p.evaluate(()=>window.__orbitaCabinKeys.length),14);assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'browser.json',JSON.stringify({scope:'Actual cockpit; selected original glass and ALL original matching physical shortcuts, including both side consoles. Live-frame edge equality, camera transition, top/bottom card, touch dock; not a whole-portfolio acceptance test.',samples,originalPhysicalKeys:14,originalTouchKeys:6,errors},null,2));console.log('CABIN_GUIDE_ANCHORS_BROWSER_PASS',samples.length,'samples');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
