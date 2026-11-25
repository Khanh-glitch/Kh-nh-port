// Compare canvas work in the shipped fast hero against the original-quality path.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),ch=require('@sparticuz/chromium').default;
(async()=>{const b=await chromium.launch({executablePath:await ch.executablePath(),headless:true,args:[...ch.args,'--no-sandbox']});try{
const page=await b.newPage({viewport:{width:1280,height:800}});await page.goto((process.env.ORBITA_TEST_URL||'http://127.0.0.1:4182/')+'assets/immersive/lite/index.html');
const result=await page.evaluate(async()=>{
 await document.fonts.load('800 100px "Bricolage Grotesque Variable"');
 const {createHeroRenderer}=await import('/assets/immersive/src/lite-hero.js');
 const run=fast=>{const el=document.createElement('canvas');const ctx=el.getContext('2d');let calls=0;const original=ctx.drawImage.bind(ctx);ctx.drawImage=(...a)=>{calls++;return original(...a)};const hero=createHeroRenderer(el,()=>.5);hero.resize(1280,800,1);hero.draw({faders:[.35,.3,.12,.25],intro:{v:0,reveal:1},velocity:0,reduced:false,...(fast?{fast:true,crop:true,sliceHeight:20}:{})});const pixels=ctx.getImageData(0,0,el.width,el.height).data;let light=0;for(let i=0;i<pixels.length;i+=16)if(pixels[i]+pixels[i+1]+pixels[i+2]>300)light++;hero.dispose();return {calls,light}};
 return {classic:run(false),fast:run(true)};
});assert(result.fast.calls<result.classic.calls*.15,JSON.stringify(result));assert(result.fast.light>10000,JSON.stringify(result));console.log('LITE_HERO_RENDER_BUDGET_PASS',JSON.stringify(result));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
