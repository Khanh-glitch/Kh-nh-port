// Pixel and interpolated stats parity with the original event simulation.
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('../../portfolio-lite/node_modules/typescript');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500}});
 const source=fs.readFileSync('tests/fixtures/lite-original-event-reference.ts','utf8');const ref=ts.transpileModule(source,{fileName:'reference.ts',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 await page.route('**/assets/immersive/reference-event.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:ref}));await page.goto('http://127.0.0.1:4173/assets/immersive/lite/index.html');
 const result=await page.evaluate(async()=>{
  await document.fonts.load('400 10px "JetBrains Mono Variable"');
  const {makeOriginalEventReference}=await import('/assets/immersive/reference-event.js'),{createEventMapRenderer}=await import('/assets/immersive/src/lite-event-map.js'),{CUES}=await import('/assets/immersive/src/lite-data.js');
  const rng=()=>{let n=789;return ()=>((n=(n*16807)%2147483647)/2147483647)},ra=rng(),rb=rng(),native=Math.random;
  const ca=document.createElement('canvas'),cb=document.createElement('canvas');Math.random=ra;const a=makeOriginalEventReference(ca,CUES);Math.random=rb;const b=createEventMapRenderer(cb,CUES);
  a.resize(600,400,1);b.resize(600,400,1);let diffs=0,max=0,statsEqual=true;
  for(let i=0;i<12;i++){let p=i/11;Math.random=ra;const sa=a.draw(p);Math.random=rb;const sb=b.draw(p);statsEqual&&=JSON.stringify(sa)===JSON.stringify(sb);
   const x=ca.getContext('2d').getImageData(0,0,600,400).data,y=cb.getContext('2d').getImageData(0,0,600,400).data;
   for(let j=0;j<x.length;j++){const d=Math.abs(x[j]-y[j]);if(d){diffs++;max=Math.max(max,d)}}}
  Math.random=native;return {diffs,max,statsEqual};
 });assert.deepEqual(result,{diffs:0,max:0,statsEqual:true});console.log('LITE_EVENT_ORIGINAL_SOURCE_PIXEL_AND_STATS_PARITY_PASS',JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
