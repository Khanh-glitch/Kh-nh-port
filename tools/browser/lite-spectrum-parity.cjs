// Compare exact original visualizer pixels, animation state, and hit decay.
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('../../portfolio-lite/node_modules/typescript');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500}});
 const source=fs.readFileSync('tests/fixtures/lite-original-spectrum-reference.ts','utf8');const ref=ts.transpileModule(source,{fileName:'reference.ts',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 await page.route('**/assets/immersive/reference-spectrum.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:ref}));await page.goto('http://127.0.0.1:4173/assets/immersive/lite/index.html');
 const result=await page.evaluate(async()=>{
  const {makeOriginalSpectrumReference}=await import('/assets/immersive/reference-spectrum.js'),{createSpectrumRenderer}=await import('/assets/immersive/src/lite-spectrum.js'),{TRACKS}=await import('/assets/immersive/src/lite-data.js');
  const ca=document.createElement('canvas'),cb=document.createElement('canvas'),a=makeOriginalSpectrumReference(ca),b=createSpectrumRenderer(cb);a.resize(320,1);b.resize(320,1);
  const ha={kick:1,snare:1,hat:1,bass:1},hb={...ha},data=Uint8Array.from({length:256},(_,i)=>i);let diffs=0,state=true;
  for(let i=0;i<16;i++){const x=a.draw(i*50,TRACKS[i%2],i>5,data,ha),y=b.draw(i*50,TRACKS[i%2],i>5,data,hb);state&&=x===y&&JSON.stringify(ha)===JSON.stringify(hb);
   const pa=ca.getContext('2d').getImageData(0,0,320,320).data,pb=cb.getContext('2d').getImageData(0,0,320,320).data;for(let j=0;j<pa.length;j++)if(pa[j]!==pb[j])diffs++;
  }return {diffs,state};
 });assert.deepEqual(result,{diffs:0,state:true});console.log('LITE_SPECTRUM_ORIGINAL_SOURCE_PIXEL_AND_STATE_PARITY_PASS',JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
