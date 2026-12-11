// Actual published Cinema component, original architecture/materials and native
// media. Component-scoped review, not a claim about full-island FPS/autoplay.
const {chromium}=require('playwright'),pkg=require('@sparticuz/chromium'),ch=pkg.default||pkg;
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const out='docs/verification/cinema-left-previews/';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:await ch.executablePath(),args:ch.args.filter(a=>a!=='--disable-web-security'&&!a.includes('autoplay-policy'))});
 const page=await browser.newPage({viewport:{width:900,height:650}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',r=>{if(r.url().includes('ripple-no-splashing-exterior'))requests.push(r.url())});
 const html=fs.readFileSync('dist-pages/index.html','utf8');
 const map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
 const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 await page.route('**/cinema-left-review.html*',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{margin:0;width:100%;height:100%;background:#040a11}</style><div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script><script type="module">
 import {jsx,jsxs} from 'react/jsx-runtime';import {Suspense,useEffect} from 'react';import {createRoot} from 'react-dom/client';import {Canvas,useThree} from '@react-three/fiber';
 import {Cinema,PROJECT_FILMS} from 'orbita/scene/Cinema';import {EXHIBITS} from 'orbita/layout';import {useStore} from 'orbita/store';
 useStore.setState({phase:'playing',muted:true});
 const e=EXHIBITS.cinema,c=Math.cos(e.rotY),s=Math.sin(e.rotY),p=(x,y,z)=>[e.x+x*c+z*s,y,e.z-x*s+z*c];
 function Probe(){const {scene,camera}=useThree();useEffect(()=>{
  window.scene=scene;window.films=PROJECT_FILMS.map(f=>f.label);
  window.pose=(from,to)=>{camera.position.set(...p(...from));camera.lookAt(...p(...to));camera.updateMatrixWorld()};
  window.media=()=>{const m=scene.getObjectByName('cinema-ripple-exterior'),v=m?.material.map?.image;return {visible:m?.visible,width:v?.videoWidth||v?.naturalWidth,height:v?.videoHeight||v?.naturalHeight,time:v?.currentTime,paused:v?.paused,muted:v?.muted,loop:v?.loop,src:v?.currentSrc}};
  window.copy=()=>{const a=[];scene.traverse(o=>{if(o.name==='cinema-intro-copy'&&o.textRenderInfo){const b=o.textRenderInfo.blockBounds;a.push({text:o.text,width:b[2]-b[0],height:b[3]-b[1],limitW:o.userData.panelWidth,limitH:o.userData.panelHeight})}});return a};
  window.pose([-3.65,2.3,45],[-3.65,2.3,6.5]);window.ready=true;
 },[]);return null}
 createRoot(document.getElementById('root')).render(jsx(Canvas,{camera:{position:p(-3.65,2.3,45),fov:40,near:.05,far:150},children:jsxs(Suspense,{fallback:null,children:[jsx('ambientLight',{intensity:1.8}),jsx('directionalLight',{position:p(-3,8,12),intensity:3}),jsx(Cinema,{}),jsx(Probe,{})]})}));
 </script>`}));
 const base=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4192/';
 try{
  await page.goto(base+'cinema-left-review.html',{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.ready,null,{timeout:90000});
  await page.waitForTimeout(500);assert.equal(requests.length,0,'off-range poster and clip stay lazy');
  await page.evaluate(()=>window.pose([-3.65,2.4,10.3],[-3.65,2.3,6.5]));
  await page.waitForFunction(()=>window.media()?.time>.5,null,{timeout:90000});
  await page.waitForFunction(()=>window.copy().length===13&&window.copy().every(t=>t.width<=t.limitW*1.01&&t.height<=t.limitH*1.01),null,{timeout:60000});
  const playback=await page.evaluate(()=>window.media());assert.equal(playback.width,1080);assert.equal(playback.height,1920);assert.equal(playback.muted,true);assert.equal(playback.loop,true);
  const vietnamese=await page.evaluate(()=>window.copy());assert(vietnamese.some(t=>t.text.includes('8 PHIM')));
  await page.screenshot({path:out+'left-triplet-vi.png',timeout:60000});
  await page.evaluate(()=>window.pose([-2.45,2.3,8.65],[-2.45,2.3,6.5]));
  await page.waitForTimeout(600);await page.screenshot({path:out+'programme-vi.png',timeout:60000});
  await page.evaluate(()=>window.pose([-3.65,2.3,45],[-3.65,2.3,6.5]));
  await page.waitForFunction(()=>window.media().paused===true,null,{timeout:10000});
  const paused=await page.evaluate(()=>window.media().time);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.media().time),paused,'away video pauses');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>window.pose([-3.65,2.4,10.3],[-3.65,2.3,6.5]));
  await page.waitForFunction(()=>window.media().width===540,null,{timeout:10000});
  await page.screenshot({path:out+'reduced-motion-poster.png',timeout:60000});
  await page.goto(base+'cinema-left-review.html?lang=en',{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.ready,null,{timeout:90000});
  await page.evaluate(()=>window.pose([-2.45,2.3,8.65],[-2.45,2.3,6.5]));
  await page.waitForFunction(()=>window.copy().length===13&&window.copy().every(t=>t.width<=t.limitW*1.01&&t.height<=t.limitH*1.01),null,{timeout:60000});
  const english=await page.evaluate(()=>window.copy());assert(english.some(t=>t.text.includes('8 FILMS')));
  await page.screenshot({path:out+'programme-en.png',timeout:60000});
  assert.deepEqual(errors,[]);
  const report={scope:'Actual published Cinema component/architecture with local native media; component-scoped software GPU, not full-world FPS',playback,requests,vietnamese,english,awayPaused:true,reducedMotionPoster:true,errors};
  fs.writeFileSync(out+'browser.json',JSON.stringify(report,null,2)+'\n');console.log('CINEMA_LEFT_PREVIEWS_PASS',JSON.stringify(report));
 }catch(error){
  fs.writeFileSync('.cache/cinema-left/failure.json',JSON.stringify({error:String(error),errors,copy:await page.evaluate(()=>window.copy?.()).catch(()=>null),media:await page.evaluate(()=>window.media?.()).catch(()=>null)},null,2));
  await page.screenshot({path:'.cache/cinema-left/failure.png',timeout:30000}).catch(()=>{});throw error;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
