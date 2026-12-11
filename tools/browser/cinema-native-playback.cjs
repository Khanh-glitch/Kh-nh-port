// Exercises the delivered LocalCinemaFilm component with original-quality
// local MP4s, real React/R3F, real MSE and a real Chromium media decoder.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const html=readFileSync('dist-pages/index.html','utf8');
 const map=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);
 const imports={...map('orbita-vendor-map'),...map('orbita-embedded-map')};
 const browser=await playwright.launch({executablePath:process.env.CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:400,height:240}});const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE_ERROR',String(e).slice(0,500))});page.on('requestfailed',r=>console.error('REQUEST_FAILED',r.url().slice(0,180)));
  await page.route('**/cinema-media-qa.html',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><style>html,body,#root{width:100%;height:100%;margin:0}</style>
  <div id="root"></div><script type="importmap">${JSON.stringify({imports})}</script>
  <script>const create=document.createElement.bind(document);window.mediaElements=[];document.createElement=function(tag,...args){const el=create(tag,...args);if(tag==='video')window.mediaElements.push(el);return el}</script>
  <script type="module">
   import {jsx} from 'react/jsx-runtime';import {useEffect} from 'react';import {createRoot} from 'react-dom/client';import {Canvas} from '@react-three/fiber';
   import {LocalCinemaFilm,PROJECT_FILMS,seatSit,seatStand,seatWorld,useSeat} from 'orbita/scene/Cinema';
   window.seatQA=()=>{const positions=[];for(let i=0;i<12;i++){seatSit(i);const s=useSeat.getState(),p=seatWorld();positions.push({id:s.seat,seated:s.seated,position:[p.x,p.y,p.z]});}seatStand();return {positions,standing:!useSeat.getState().seated}};
   const root=createRoot(document.getElementById('root'));window.failures=[];
   const onFail=why=>window.failures.push(why),onNext=()=>{};function Probe({index}){useEffect(()=>{window.committed=index},[index]);return jsx(LocalCinemaFilm,{index,onFail,onNext})}
   window.selectFilm=index=>{window.selection=index;root.render(jsx(Canvas,{camera:{position:[0,2.95,10]},children:jsx(Probe,{index})}))};
   window.selectFilm(2);window.qaReady=true;
  </script>`}));
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'cinema-media-qa.html');
  await page.waitForFunction(()=>window.qaReady,{},{timeout:30000});
  const seats=await page.evaluate(()=>window.seatQA());assert.equal(seats.standing,true);assert.deepEqual(seats.positions.map(s=>s.id),Array.from({length:12},(_,i)=>i));assert.equal(new Set(seats.positions.map(s=>s.position.join(','))).size,12);console.log('CINEMA_SEAT_SWITCH_PASS: all 12 occupied positions can change directly, then stand');
  for(let index=2;index<8;index++){
   await page.evaluate(i=>window.selectFilm(i),index);
   await page.waitForFunction(i=>window.committed===i && window.mediaElements.some(v=>!v.paused&&v.videoWidth>0&&v.currentTime>.05),index,{timeout:30000});
   const before=await page.evaluate(()=>{const v=window.mediaElements.find(v=>!v.paused);return {time:v.currentTime,src:v.currentSrc,width:v.videoWidth,height:v.videoHeight,index:window.selection}});
   // The explicit screen action is resume/unmute, not a next-channel command.
   await page.evaluate(()=>window.dispatchEvent(new Event('orbita-cinema-resume')));
   await page.waitForTimeout(120);
   const after=await page.evaluate(()=>({index:window.selection,count:window.mediaElements.filter(v=>!v.paused).length}));
   assert.equal(after.index,index);assert.equal(after.count,1,'Only the selected clip may decode/play');
   console.log('NATIVE_CLIP_AUTOPLAY',JSON.stringify(before));
  }
  await page.evaluate(()=>window.selectFilm(null));
  await page.waitForFunction(()=>window.mediaElements.every(v=>v.paused&&!v.getAttribute('src')),{},{timeout:10000});
  assert.deepEqual(await page.evaluate(()=>window.failures),[]);assert.deepEqual(errors,[]);
  console.log('CINEMA_NATIVE_PLAYBACK_PASS: all six original native clips autoplay, resume keeps selection, one active decoder, complete cleanup');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
