// Whole-portfolio integration lab: real Triad CanvasTexture and UV input.
// Visual QA and the production cockpit integration must still be checked.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium:p}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await p.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await b.newPage({viewport:{width:768,height:365}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const html=fs.readFileSync('dist-pages/assets/immersive/index.html','utf8'),map=html.match(/<script type="importmap">([\s\S]*?)<\/script>/i)[1];
 const harness=`<!doctype html><base href="/assets/immersive/"><link rel="stylesheet" href="src/lite-fonts.css"><style>html,body{margin:0;background:#111}</style><script type="importmap">${map}</script><script type="module">
 import * as THREE from 'three';import {TriadSurfaces} from 'ship/exhibition';import {createPortfolioSurface} from './src/lite-portfolio.js';
 await Promise.all([document.fonts.load('800 100px "Bricolage Grotesque Variable"'),document.fonts.load('italic 48px "Fraunces Variable"'),document.fonts.load('400 11px "JetBrains Mono Variable"')]);
 const gl=new THREE.WebGLRenderer();gl.setSize(768,365);document.body.append(gl.domElement);const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1.536,1.536,.73,-.73,.1,10);camera.position.z=3;
 const triad=new TriadSurfaces(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(3.072,1.46),new THREE.MeshBasicMaterial());scene.add(mesh);triad.attachSurface(0,mesh);triad.enablePainting();const s=triad.surfaces.get(0),port=createPortfolioSurface(s.canvas,{reduced:true,invalidate:()=>{}});port.focus(true);port.setFocused(true);s.paint=()=>port.paint(performance.now());
 const paint=()=>{port.tick(performance.now());triad.mark(0);triad.flush();gl.render(scene,camera)};paint();const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),point=e=>{const r=gl.domElement.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(mouse,camera);return ray.intersectObject(mesh)[0]?.uv};
 for(const type of ['pointerdown','pointermove','pointerup'])gl.domElement.addEventListener(type,e=>{const p=point(e);if(p)port.pointer(type==='pointerdown'?'down':type==='pointermove'?'move':'up',p.x,p.y);else port.pointer('cancel',0,0);paint()});gl.domElement.addEventListener('wheel',e=>{if(point(e)){e.preventDefault();port.wheel(e.deltaY);paint()}},{passive:false});
 window.opened=[];window.open=(...args)=>{opened.push(args);return null};window.probe={triad,s,port,mesh,paint,go:id=>{port.go(id);paint()},wheel:v=>{port.wheel(v);paint()},dispose:()=>{port.dispose();triad.dispose();mesh.geometry.dispose();mesh.material.dispose();gl.dispose()}};
 </script>`;
 await page.route('**/assets/immersive/test-whole-portfolio.html',r=>r.fulfill({status:200,contentType:'text/html',body:harness}));await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/test-whole-portfolio.html');await page.waitForFunction(()=>window.probe?.port?.state,{timeout:30000});
 assert.equal(await page.evaluate(()=>probe.mesh.material.map===probe.s.texture&&probe.s.texture.isCanvasTexture),true);
 const screenshot=async id=>{await page.evaluate(id=>{probe.go(id)},id);await page.waitForTimeout(350);await page.evaluate(()=>probe.paint());let png=await page.evaluate(()=>probe.s.canvas.toDataURL());fs.writeFileSync(`.cache/browser/portfolio-${id}.png`,Buffer.from(png.split(',')[1],'base64'))};
 for(const id of ['hero','selected-work','manifesto','music','events','games','video','patchbay','contact'])await screenshot(id);
 // Regression: the original heading is a narrow Bricolage variable face, not
 // the browser's default-width face. Check its painted extent on the texture.
 await page.evaluate(()=>probe.go('music'));
 const heading=await page.evaluate(()=>{const c=probe.s.canvas,ctx=c.getContext('2d'),d=ctx.getImageData(0,120,c.width,270).data;let min=c.width,max=0,count=0;for(let y=0;y<270;y++)for(let x=0;x<c.width;x++){let i=(y*c.width+x)*4;if(d[i]>175&&d[i+1]>220&&d[i+2]<100){min=Math.min(min,x);max=Math.max(max,x);count++}}return {min,max,count}});
 assert(heading.min>=35&&heading.min<=50&&heading.max>=750&&heading.max<=820&&heading.count>30000,JSON.stringify(heading));
 const tops={hero:0,'selected-work':730,manifesto:3763,music:5088,events:6704,games:11844,video:13469,patchbay:16948,contact:17742};
 const seek=async (section,offset=0)=>{await page.evaluate(([s,o])=>{probe.go(s);if(o)probe.wheel(o);probe.paint()},[section,offset]);};
 const position=async(id,section)=>page.evaluate(([id,top])=>{const r=probe.port.regions().find(r=>r.id===id);if(!r)throw Error('region missing: '+id+' '+JSON.stringify(probe.port.state()));return {x:(r.x+r.w/2)/2,y:(r.y+r.h/2+top-probe.port.state().scroll)/2}},[id,tops[section]]);
 const click=async(id,section)=>{const p=await position(id,section);assert(p.y>0&&p.y<365,JSON.stringify({id,p}));await page.mouse.click(p.x,p.y)};
 await seek('selected-work');assert.equal((await page.evaluate(()=>probe.port.state())).projectId,'music');
 await click('project:mathpath','selected-work');assert.equal((await page.evaluate(()=>probe.port.state())).projectId,'mathpath');
 await click('project-detail','selected-work');assert.equal((await page.evaluate(()=>probe.port.state())).projectDetails,true);
 {const png=await page.evaluate(()=>probe.s.canvas.toDataURL());fs.writeFileSync('.cache/browser/portfolio-project-detail.png',Buffer.from(png.split(',')[1],'base64'))};await click('project-link','selected-work');assert.equal(await page.evaluate(()=>opened.at(-1)[0]),'https://mathpath.mencan308.workers.dev/');
 await click('project:event','selected-work');await click('project-detail','selected-work');{const png=await page.evaluate(()=>probe.s.canvas.toDataURL());fs.writeFileSync('.cache/browser/portfolio-project-event-detail.png',Buffer.from(png.split(',')[1],'base64'))};
 await click('project-channel:video','selected-work');assert.equal((await page.evaluate(()=>probe.port.state())).projectId,'que');
 await click('project-link','selected-work');assert((await page.evaluate(()=>opened.at(-1)[0])).includes('tiktok.com/@quequaquao'));
 await click('project-next','selected-work');assert.equal((await page.evaluate(()=>probe.port.state())).projectId,'china');
 // Swipe the visual through actual raycast UVs; a vertical drag still scrolls.
 await page.mouse.move(350,185);await page.mouse.down();await page.mouse.move(100,185,{steps:5});await page.mouse.up();assert.equal((await page.evaluate(()=>probe.port.state())).projectId,'music');
 const before=(await page.evaluate(()=>probe.port.state())).scroll;await page.mouse.move(200,250);await page.mouse.down();await page.mouse.move(200,165,{steps:5});await page.mouse.up();assert((await page.evaluate(()=>probe.port.state())).scroll>before);await page.mouse.wheel(0,280);assert.notEqual((await page.evaluate(()=>probe.port.state())).projectId,'music','wheel switches project while pinned');
 await seek('music',120);await click('music-link:0:0','music');assert.equal(await page.evaluate(()=>opened.at(-1)[0]),'https://open.spotify.com/track/2AkPSNohBGtrZMGeTtwV12');
 await click('music-link:0:1','music');assert.equal(await page.evaluate(()=>opened.at(-1)[0]),'https://www.youtube.com/watch?v=179btG24VE8');
 await click('music-link:1:0','music');assert.equal(await page.evaluate(()=>opened.at(-1)[0]),'https://www.facebook.com/reel/848691413758411');
 await seek('music',250);await click('disc','music');await page.waitForFunction(()=>probe.port.state().recording==='playing',null,{timeout:30000});assert.equal((await page.evaluate(()=>probe.port.state())).recordingPath,'portfolio/films/ngay-mai.mp4');await click('disc','music');await page.waitForFunction(()=>probe.port.state().recording==='paused',null,{timeout:5000});
 await seek('music',120);await click('track:1','music');assert.equal((await page.evaluate(()=>probe.port.state())).selected,1);assert.equal((await page.evaluate(()=>probe.port.state())).playing,false);
 await seek('music',650);await click('seek:16','music');await page.waitForFunction(()=>probe.port.state().recording==='playing' && probe.port.state().recordingTime>65,null,{timeout:30000});assert.equal((await page.evaluate(()=>probe.port.state())).recordingPath,'reality/mua-ha-thu-18.mp3');await click('music-play','music');await page.waitForFunction(()=>probe.port.state().recording==='paused',null,{timeout:5000});
 await seek('events',240);for(const [i,url] of [[0,'plo.vn'],[1,'youth.ueh.edu.vn'],[2,'nld.com.vn']]){await click('event-quick:'+i,'events');assert((await page.evaluate(()=>opened.at(-1)[0])).includes(url))}
 await click('event-extra:0','events');assert((await page.evaluate(()=>opened.at(-1)[0])).includes('sggp.org.vn'));
 await seek('events',1350);assert.equal(await page.evaluate(()=>probe.port.state().playing),false);assert((await page.evaluate(()=>probe.port.state().cue))>=1);
 await seek('events',3940);await click('event:0','events');assert((await page.evaluate(()=>opened.at(-1)[0])).includes('plo.vn'));
 await seek('games',800);await click('game-link:0','games');assert((await page.evaluate(()=>opened.at(-1)[0])).includes('apex-chaos.pages.dev'));
 await seek('games',300);await click('game','games');await page.waitForFunction(()=>probe.port.state().duelStatus==='play',null,{timeout:120000});await page.evaluate(()=>probe.paint());
 assert.equal((await page.evaluate(()=>probe.port.state())).duel.mode,'play');
 await click('duel-select:hero:1','games');await click('duel-select:hero:1','games');await click('duel-select:foe:1','games');await click('duel-select:level:1','games');assert.deepEqual((await page.evaluate(()=>probe.port.state())).duelDraft,{hero:'Captain War',foe:'Captain War',level:'Cao Thủ'});await click('duel-apply','games');assert.equal((await page.evaluate(()=>probe.port.state())).duel.hero,'Captain War');assert.equal((await page.evaluate(()=>probe.port.state())).duel.foe,'Captain War');
 await page.evaluate(()=>{probe.port.key('KeyJ',true);probe.paint()});assert((await page.evaluate(()=>probe.port.state())).duel.keys.includes('KeyJ'));await page.evaluate(()=>{probe.port.key('KeyJ',false);probe.paint()});assert(!(await page.evaluate(()=>probe.port.state())).duel.keys.includes('KeyJ'));
 await page.evaluate(()=>{probe.port.tick(performance.now()+16);probe.paint()});

 await seek('video',500);const split=await position('video-split','video');await page.mouse.move(split.x,split.y);await page.mouse.down();await page.mouse.move(split.x+100,split.y);await page.mouse.up();assert((await page.evaluate(()=>probe.port.state().videoSplit))>.6);
 const timeline=await position('timeline','video');await page.mouse.move(timeline.x,timeline.y);await page.mouse.down();await page.mouse.move(timeline.x+100,timeline.y);await page.mouse.up();assert((await page.evaluate(()=>probe.port.state().videoManual))>.6);
 await seek('contact',350);await click('social:0','contact');assert((await page.evaluate(()=>opened.at(-1)[0])).includes('github.com/Khanh-glitch'));
 // With motion enabled, partial vertical scroll must move the actual painted
 // image before the selected project changes; not a click-only swap.
 const continuous=await page.evaluate(async()=>{
  const {createPortfolioSurface}=await import('./src/lite-portfolio.js');const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=730;
  const s=createPortfolioSurface(canvas,{reduced:false,invalidate:()=>{}});s.focus(true);s.setFocused(true);await new Promise(r=>setTimeout(r,600));s.go('selected-work');let now=1000;for(let i=0;i<120;i++)s.tick(now+=16);s.paint(now);
  const context=canvas.getContext('2d'),before=context.getImageData(40,220,700,320).data;
  s.wheel(90);for(let i=0;i<120;i++)s.tick(now+=16);s.paint(now);const after=context.getImageData(40,220,700,320).data;
  let changed=0;for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2])>35)changed++;
  const state=s.state();s.dispose();return {changed,scroll:state.scroll,projectId:state.projectId};
 });assert(continuous.scroll>800&&continuous.scroll<850&&continuous.projectId==='music'&&continuous.changed>3000,JSON.stringify(continuous));
 assert.deepEqual(errors,[]);await page.evaluate(()=>probe.dispose());console.log('LITE_FULL_PORTFOLIO_TEXTURE_SMOKE_PASS');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
