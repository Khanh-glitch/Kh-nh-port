/**
 * Keep the ONE public Cloudflare root HTML byte-faithful outside the three
 * reviewed entry modules, and build the HX-9 cockpit single-file runtime into
 * assets/immersive/index.html.
 */
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,relative,resolve} from 'node:path'
const require=createRequire(import.meta.url)
const ts=require('../source/node_modules/typescript')
const root=resolve(import.meta.dirname,'..')
const sha=value=>createHash('sha256').update(value).digest('hex')
const script='<script id="orbita-embedded-map" type="application/json">'
const rootPath=resolve(root,'index.html')
const frozenPath=resolve(root,'tests/integration-original-modules.json')
let html=readFileSync(rootPath,'utf8')
const begin=html.indexOf(script),end=html.indexOf('</script>',begin+script.length)
assert(begin>=0&&end>begin,'Missing original production ESM map')
const original=JSON.parse(html.slice(begin+script.length,end))
const frozen=JSON.parse(readFileSync(frozenPath,'utf8'))
const sourceRoot=resolve(root,'source/src')
const rootModules=['App','ui/Overlay','scene/Experience']
const allowed=new Set(rootModules.map(x=>'orbita/'+x))
assert(original['orbita/main'],'Original entry module missing')
for(const [key,oldHash] of Object.entries(frozen)){
  if(!allowed.has(key))
    assert.equal(sha(original[key]??''),oldHash,
      'Unrelated production graphics module hash mismatch: '+key)
}
function compileFile(srcRoot,modulePath,prefix,map){
  const path=resolve(srcRoot,modulePath+'.tsx')
  const source=readFileSync(path,'utf8')
  const result=ts.transpileModule(source,{
    fileName:path,reportDiagnostics:true,
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,
      module:ts.ModuleKind.ESNext,removeComments:false},
  })
  const errors=(result.diagnostics??[]).filter(x=>x.category===ts.DiagnosticCategory.Error)
  assert.equal(errors.length,0,'TypeScript transpilation errors in '+path)
  const javascript=result.outputText.replace(
    /(\bfrom\s*['"])(\.{1,2}\/[^'"]+)(['"])/g,
    (_all,pre,spec,post)=>{
      const resolved=resolve(dirname(path),spec)
      const rel=relative(srcRoot,resolved).replace(/\\/g,'/')
        .replace(/\.(tsx?|jsx?)$/,'')
      assert(!rel.startsWith('..'),'Unapproved import '+spec)
      const id=prefix+rel
      assert(map[id],'Missing existing embedded module dependency '+id)
      return pre+id+post
    })
  assert(!/\bfrom\s*['"]\.{1,2}\//.test(javascript),
    'Unresolved relative import in '+path)
  return 'data:text/javascript;base64,'+
    Buffer.from(javascript,'utf8').toString('base64')
}
const mainMap={...original}
for(const path of rootModules){
  const key='orbita/'+path
  assert(original[key]?.startsWith('data:text/javascript;base64,'),
    'Missing source island module '+key)
  mainMap[key]=compileFile(sourceRoot,path,'orbita/',original)
  frozen[key]=sha(mainMap[key])
}
for(const [key,value] of Object.entries(original))
  if(!allowed.has(key))assert.equal(mainMap[key],value,'Unreviewed island changed: '+key)
assert.deepEqual(Object.keys(mainMap),Object.keys(original))
html=html.slice(0,begin+script.length)+JSON.stringify(mainMap)+html.slice(end)
const firstPaintStyle='<style id="orbita-first-paint-document">'+
  'html,body,#root{min-height:100%;background:#02040a!important}'+
  'body{margin:0}</style>'
if(!html.includes('id="orbita-first-paint-document"')){
  const m=html.match(/<head[^>]*>/i)
  assert(m,'Root HTML head is missing')
  html=html.replace(m[0],m[0]+firstPaintStyle)
}
const legacyBootStyle='<style id="orbita-no-legacy-loader">'+
  '#orbita-loading:not(.is-error){display:none!important}'+
  '#orbita-loading.is-error>.orbit,'+
  '#orbita-loading.is-error>b,'+
  '#orbita-loading.is-error>small{display:none!important}'+
  '</style>'
if(!html.includes('id="orbita-no-legacy-loader"')){
  const m=html.match(/<head[^>]*>/i)
  assert(m,'Original HTML head missing; cannot suppress old visual loader')
  html=html.replace(m[0],m[0]+legacyBootStyle)
}
const bootstrapAnchor='window.__orbitaImported = function () {'
const at=html.indexOf(bootstrapAnchor)
assert(at>=0,'Original CDN error/retry module bootstrap missing')
const tail=html.slice(at)
const legacyCheck="document.querySelector('#root canvas')) {"
const nextCheck="document.querySelector('[data-orbita-space-entry=\"true\"]')) {"
assert(tail.includes(legacyCheck)||tail.includes(nextCheck),
  'Unexpected legacy boot condition; refuse to replace startup blindly')
if(tail.includes(legacyCheck)){
  const newTail=tail.replace(legacyCheck,nextCheck)
  assert(newTail!==tail,'Failed to redirect legacy boot watchdog')
  html=html.slice(0,at)+newTail
}
assert(html.includes('id="orbita-no-legacy-loader"') &&
  html.includes(nextCheck),'Legacy spinner must remain hidden and bootstrap ship-aware')

// Build the HX-9 Triad + Three.js cockpit from source/immersive into assets/immersive/index.html
const viteCli=resolve(root,'source/immersive/node_modules/vite/bin/vite.js')
assert(existsSync(viteCli),'Missing Vite compiler in source/immersive/node_modules')
const buildRes=spawnSync(process.execPath,[viteCli,'build'],{
  cwd:resolve(root,'source/immersive'),
  encoding:'utf8',
  timeout:180000,
})
if(buildRes.error)throw buildRes.error
assert.equal(buildRes.status,0,'HX-9 cockpit Vite build failed:\n'+buildRes.stdout+'\n'+buildRes.stderr)
const builtShipPath=resolve(root,'source/immersive/dist/index.html')
assert(existsSync(builtShipPath),'Missing built HX-9 cockpit dist/index.html')
const ship=readFileSync(builtShipPath,'utf8')
assert(ship.includes('ORBITA_SPACE_FRAME_READY') && ship.includes('ORBITA_SPACE_WARP_COMPLETE'),
  'Built HX-9 cockpit is missing ORBITA entry/warp handshake')
for(const part of ['dashboard','controls','structure','shell','seat','glass']){
  assert(existsSync(resolve(root,'assets/immersive/model',part+'.glb')),
    'Missing HX-9 GLB model part: '+part+'.glb')
}

const shipPath=resolve(root,'assets/immersive/index.html')
if(!existsSync(shipPath)||ship!==readFileSync(shipPath,'utf8'))writeFileSync(shipPath,ship)
if(html!==readFileSync(rootPath,'utf8'))writeFileSync(rootPath,html)
const nextFrozen=JSON.stringify(frozen,null,2)+'\n'
if(nextFrozen!==readFileSync(frozenPath,'utf8'))writeFileSync(frozenPath,nextFrozen)
console.log('SPACE_FIRST_PUBLISHED_STANDALONE_OK '+JSON.stringify({
  islandModules:rootModules,
  unchangedIslandModules:Object.keys(original).length-rootModules.length,
  rootBytes:Buffer.byteLength(html),shipBytes:Buffer.byteLength(ship),
  bootTextRemovedFromReviewedOverlay:true,
  legacyRootSpinnerHiddenBeforeFirstPaint:true,
  legacyRootBootstrapWaitsForShipMount:true,
}))
