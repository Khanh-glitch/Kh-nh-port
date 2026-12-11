// Real WebGL mask pixels + real film posters, using the reviewed source files.
// Requires playwright-core, @sparticuz/chromium, and source npm dependencies.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const esbuild=require('../../source/node_modules/esbuild');
const assert=require('node:assert/strict');
(async()=>{
 const js=await esbuild.build({stdin:{contents:`
 import * as THREE from 'three';
 import {patchOld,patchNew,RW} from './src/reality/mask';
 import {drawPickList,tileRect,pickTileAt,PICK_W,PICK_H} from './src/scene/cinema/pickList';
 const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(128,64);
 const target=new THREE.WebGLRenderTarget(128,64);
 const camera=new THREE.OrthographicCamera(-64,64,32,-32,.1,400);camera.position.set(64,32,200);camera.lookAt(64,32,0);
 const scene=new THREE.Scene();scene.background=new THREE.Color('black');
 const old=new THREE.MeshBasicMaterial({color:0xffffff});patchOld(old);
 const fresh=new THREE.MeshBasicMaterial({color:0xffffff});patchNew(fresh,{grow:false,glow:0,haze:false,ao:false});
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(128,64),old);mesh.position.set(64,32,0);scene.add(mesh);
 const pixels=new Uint8Array(128*64*4);
 RW.uRWc.value.set(0,0,0);RW.uRW.value.z=1;
 function coverage(material,front){mesh.material=material;RW.uRW.value.x=front;renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,128,64,pixels);let count=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>30)count++;return count}
 const fronts=[0,40,80,140,330];
 window.maskSamples={fronts,old:fronts.map(f=>coverage(old,f)),fresh:fronts.map(f=>coverage(fresh,f))};
 renderer.dispose();target.dispose();mesh.geometry.dispose();old.dispose();fresh.dispose();
 const labels=['HEROES ASSEMBLE','SCAMMAZE','THE FOOT BETRAYS YOU','UNHEARD · MUSIC DISCOVERY','CORAVAMARIS · PROJECT FILM','CHINA TOWN · TRAVEL FILM','THANH ÂM CỦA HÒA BÌNH','CROWD EFFECT EXPERIMENT'];
 const urls=['/assets/immersive/portfolio/editing-heroes-cover.webp','/assets/immersive/portfolio/editing-scammaze-cover.webp',...Array.from({length:6},(_,i)=>'/portfolio/films/thumbs/film-'+i+'.jpg')];
 const thumbs=await Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error(url));image.src=url})));
 const canvas=document.querySelector('canvas');canvas.width=PICK_W;canvas.height=PICK_H;
 drawPickList(canvas.getContext('2d'),{t:0,aimRow:2,rows:labels,thumbs,headline:'CHỌN PHIM',footer:'NGẮM THẺ VÀ BẤM · PHÍM 1–8 · E / ESC ĐỨNG DẬY'});
 window.tileHits=labels.map((_,i)=>{const r=tileRect(i,8);return pickTileAt((r.x+r.w/2)/PICK_W,(r.y+r.h/2)/PICK_H,8)});
 window.qaReady=true;
 `,resolveDir:require('node:path').resolve('source'),sourcefile:'qa.ts'},bundle:true,write:false,format:'esm',platform:'browser'});
 const browser=await playwright.launch({executablePath:process.env.CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:530}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/hex-cinema-qa.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0;background:#03070d;display:grid;place-items:center;min-height:100vh"><canvas style="width:1024px;height:450px;box-shadow:0 18px 60px #000"></canvas><script type="module" src="/hex-cinema-qa.js"></script>'}));
  await page.route('**/hex-cinema-qa.js',route=>route.fulfill({contentType:'text/javascript',body:js.outputFiles[0].text}));
  await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'hex-cinema-qa.html');
  await page.waitForFunction(()=>window.qaReady,{},{timeout:60000});
  const data=await page.evaluate(()=>({mask:window.maskSamples,hits:window.tileHits}));
  assert.deepEqual(data.hits,[0,1,2,3,4,5,6,7]);
  assert.ok(data.mask.old[0]>8000,'At front zero the old island must still be visible');
  assert.equal(data.mask.old.at(-1),0);assert.equal(data.mask.fresh[0],0);assert.ok(data.mask.fresh.at(-1)>8000);
  for(let i=1;i<5;i++){assert.ok(data.mask.old[i]<data.mask.old[i-1]);assert.ok(data.mask.fresh[i]>data.mask.fresh[i-1])}
  assert.deepEqual(errors,[]);
  await page.screenshot({path:process.env.QA_SCREENSHOT||'.cache/cinema-programme.png'});
  console.log('HEX_CINEMA_GPU_PASS',JSON.stringify(data));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
