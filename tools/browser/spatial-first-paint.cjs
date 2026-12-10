// Serve dist-pages, then NODE_PATH=<QA deps>/node_modules node this-file.
// Uses real DOM, stylesheets and homographies; deliberately delays both CSS files.
const {chromium:playwright}=require('playwright-core');
const chromium=require('@sparticuz/chromium').default;
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await playwright.launch({executablePath:process.env.CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args,'--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url=process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/';
  const ship=readFileSync('assets/immersive/index.html','utf8');
  const imports=JSON.parse(ship.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  // Ship-relative vendor paths need the ship document as their base.
  let release;const css=new Promise(resolve=>{release=resolve});
  for(const file of ['spatial-deck.css','editorial-instruments.css'])await page.route('**/'+file+'*',async route=>{await css;await route.continue()});
  await page.route('**/spatial-first-paint-fixture.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><base href="/assets/immersive/"><script type="importmap">'+JSON.stringify({imports})+'</script><canvas style="width:1280px;height:720px"></canvas>'}));
  await page.goto(new URL('spatial-first-paint-fixture.html',url).href);
  await page.evaluate(async()=>{
   const THREE=await import('three');
   const {portfolio}=await import('ship/portfolioData');
   const {createSpatialDeck}=await import('/assets/immersive/src/spatial-deck.js');
   const camera=new THREE.PerspectiveCamera(60,1280/720,.1,100);camera.position.z=5;camera.updateMatrixWorld();
   const mesh=new THREE.Mesh(new THREE.PlaneGeometry(3,2),new THREE.MeshBasicMaterial());mesh.updateMatrixWorld();
   const surfaces=new Map([0,2,3].map(i=>[i,{mesh}]));
   window.deck=createSpatialDeck({catalog:[],getWork:()=>null,choose:()=>{},canvas:document.querySelector('canvas'),person:portfolio.person,launch:()=>{},focus:()=>{}});
   window.project=()=>window.deck.project(camera,surfaces,1280,720);
   window.deck.setVisible(true);window.project();
  });
  const root=page.locator('.hx9-spatial-deck');
  assert.equal(await root.isVisible(),false,'No flat profile while instrument CSS is pending');
  await page.waitForTimeout(300);
  assert.equal(await root.isVisible(),false);
  release();
  await page.waitForFunction(()=>[...document.querySelectorAll('link[rel=stylesheet]')].filter(l=>/spatial-deck|editorial-instruments/.test(l.href)).every(l=>l.sheet));
  await page.waitForTimeout(50);await page.evaluate(()=>window.project());
  assert.equal(await root.isVisible(),true,'Actual physical-glass content becomes available after projection');
  const panels=await page.locator('.hx9-spatial-panel').evaluateAll(nodes=>nodes.map(n=>({hidden:n.hidden,position:getComputedStyle(n).position,transform:n.style.transform})));
  assert.ok(panels.every(n=>!n.hidden&&n.position==='absolute'&&n.transform.startsWith('matrix3d(')));
  await page.evaluate(()=>window.deck.dispose());
  assert.equal(await root.count(),0);assert.deepEqual(errors,[]);
  console.log('SPATIAL_FIRST_PAINT_PASS: delayed CSS never exposes a flat profile; all three original glass projections work');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
