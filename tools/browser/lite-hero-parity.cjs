// Pixel-for-pixel comparison against the extracted original ZIP hero effect.
const fs=require('node:fs'),assert=require('node:assert/strict');
const ts=require('../../portfolio-lite/node_modules/typescript');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500},deviceScaleFactor:1});
 const source=fs.readFileSync('tests/fixtures/lite-original-hero-reference.ts','utf8');
 const ref=ts.transpileModule(source,{fileName:'reference.ts',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 await page.route('**/assets/immersive/reference-hero.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:ref}));
 await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4173/')+'assets/immersive/lite/index.html');
 const diff=await page.evaluate(async()=>{
   await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
   const {makeOriginalHeroReference}=await import('/assets/immersive/reference-hero.js');
   const {createHeroRenderer}=await import('/assets/immersive/src/lite-hero.js');
   const c1=document.createElement('canvas'),c2=document.createElement('canvas');
   Object.assign(c1.style,{position:'absolute',left:'-10000px',top:'0px',width:'900px',height:'500px'});document.body.append(c1);
   const rng=()=>{let n=314159;return ()=>((n=(n*16807)%2147483647)/2147483647)};
   const a=makeOriginalHeroReference(c1,rng()),b=createHeroRenderer(c2,rng());a.build();b.resize(900,500,1);
   let differences=0,max=0;
   for(let i=0;i<24;i++){
     const x=.2+i/35,y=.3+i/70;a.move(x,y);b.move(x,y);
     a.faders[0]=i/30;a.faders[1]=.3+i/100;a.intro.v=i<5?.2:0;a.scrollState.velocity=i<10?12:0;
     a.draw();b.draw({faders:a.faders,intro:a.intro,velocity:a.scrollState.velocity,reduced:false});
     const x1=c1.getContext('2d').getImageData(0,0,900,500).data,x2=c2.getContext('2d').getImageData(0,0,900,500).data;
     for(let j=0;j<x1.length;j++){const d=Math.abs(x1[j]-x2[j]);if(d){differences++;max=Math.max(max,d)}}
   }
   b.dispose();c1.remove();return {differences,max};
 });
 assert.deepEqual(diff,{differences:0,max:0});console.log('LITE_HERO_ORIGINAL_SOURCE_PIXEL_PARITY_PASS',JSON.stringify(diff));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
