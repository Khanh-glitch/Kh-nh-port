// Pixel and state parity against the original ZIP's playable pixel prototype.
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('../../portfolio-lite/node_modules/typescript');
const {chromium:playwright}=require('playwright-core'),chromium=require('@sparticuz/chromium').default;
(async()=>{const browser=await playwright.launch({executablePath:await chromium.executablePath(),headless:true,args:[...chromium.args,'--enable-unsafe-swiftshader','--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:900,height:500}});
 const source=fs.readFileSync('tests/fixtures/lite-original-game-reference.ts','utf8');const ref=ts.transpileModule(source,{fileName:'reference.ts',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 await page.route('**/assets/immersive/reference-game.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:ref}));
 await page.goto('http://127.0.0.1:4173/assets/immersive/lite/index.html');
 const result=await page.evaluate(async()=>{
  const {makeOriginalGameReference}=await import('/assets/immersive/reference-game.js'),{createGameRenderer}=await import('/assets/immersive/src/lite-game.js');
  const rng=()=>{let n=123456;return ()=>((n=(n*16807)%2147483647)/2147483647)},ra=rng(),rb=rng(),native=Math.random;
  const ca=document.createElement('canvas'),cb=document.createElement('canvas');let sa=[],sb=[],aa=[],ab=[];
  Math.random=ra;const a=makeOriginalGameReference(ca,s=>sa.push(s),(f,v)=>aa.push([f,v]));
  Math.random=rb;const b=createGameRenderer(cb,s=>sb.push(s),(f,v)=>ab.push([f,v]),(x,y)=>{cb.style.transform=x||y?`translate(${x}px,${y}px)`:''});
  let diffs=0,max=0;
  for(let i=0;i<120;i++){
   a.input.current=i%20<9;a.devRef.current=i>20;a.params.gravity=i>70?.2:.16;
   if(i===0||i===60){Math.random=ra;a.start();Math.random=rb;b.start()}
   Math.random=ra;a.step();Math.random=rb;b.step({held:a.input.current,dev:a.devRef.current,params:a.params});
   const x=ca.getContext('2d').getImageData(0,0,320,180).data,y=cb.getContext('2d').getImageData(0,0,320,180).data;
   for(let j=0;j<x.length;j++){const d=Math.abs(x[j]-y[j]);if(d){diffs++;max=Math.max(max,d)}}
  }
  Math.random=native;return {diffs,max,statesEqual:JSON.stringify(sa)===JSON.stringify(sb),soundsEqual:JSON.stringify(aa)===JSON.stringify(ab),states:sa.length};
 });
 assert.equal(result.diffs,0);assert.equal(result.max,0);assert(result.statesEqual&&result.soundsEqual&&result.states>0);console.log('LITE_GAME_ORIGINAL_SOURCE_PIXEL_AND_STATE_PARITY_PASS',JSON.stringify(result));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
