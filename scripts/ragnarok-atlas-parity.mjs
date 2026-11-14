// Compare the actual standalone sprite modules pixel-for-pixel. Run after
// build-pages + prepare-offline-browser-qa, with a local server on port 4173.
// The baseline must be an actual standalone index.html, not the working file.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('../source/node_modules/playwright')
const baseline=process.env.ORBITA_BASELINE_HTML
if(!baseline)throw Error('Set ORBITA_BASELINE_HTML to a baseline standalone index.html')
function spriteModule(path){
 const html=readFileSync(path,'utf8')
 const match=html.match(/<script id="orbita-embedded-map" type="application\/json">([\s\S]*?)<\/script>/)
 assert.ok(match,'standalone import map missing')
 return JSON.parse(match[1])['orbita/scene/ragnarokSprites']
}
const modules=[spriteModule(baseline),spriteModule('index.html')]
assert.ok(modules.every(v=>v?.startsWith('data:text/javascript;base64,')))
const software=process.env.ORBITA_SWIFTSHADER==='1'
const browser=await chromium.launch({headless:true,executablePath:process.env.ORBITA_CHROMIUM || undefined,args:software
 ? ['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 : ['--enable-webgl','--ignore-gpu-blocklist']})
const page=await browser.newPage()
try{
 await page.route('**/ragnarok-atlas-qa',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/__qa/three.js"}}</script>'}))
 await page.goto('http://127.0.0.1:4173/ragnarok-atlas-qa')
 const result=await page.evaluate(async modules=>{
  const out=[]
  for(const uri of modules){
   const start=performance.now()
   const {getRagnarokAtlas}=await import(uri)
   const atlas=getRagnarokAtlas()
   const buildMs=performance.now()-start
   const hashes=[]
   for(const tex of [atlas.texture,atlas.grassTex,atlas.cliffTex]){
    const canvas=tex.image, pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    const hash=await crypto.subtle.digest('SHA-256',pixels)
    hashes.push({width:canvas.width,height:canvas.height,hash:Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')})
   }
   out.push({buildMs,hashes,uvs:atlas.uvs})
  }
  return out
 },modules)
 assert.deepEqual(result[1].hashes,result[0].hashes,'sprite atlas, grass and cliff pixels changed')
 assert.deepEqual(result[1].uvs,result[0].uvs,'sprite UVs changed')
 console.log('RAGNAROK_ATLAS_PIXEL_PARITY_PASS '+JSON.stringify(result.map(({buildMs,hashes})=>({buildMs,hashes}))))
}finally{await browser.close()}
