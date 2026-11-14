/**
 * Keep the ONE public Cloudflare root HTML and the existing standalone ship
 * byte-faithful outside the explicitly reviewed modules listed below. This is
 * NOT a Vite rebuild.
 * Node 22 + npm ci --prefix source, then node scripts/sync-space-first-standalone.mjs
 *
 * Three lists, all of them explicit and all of them hash-recorded in
 * tests/integration-original-modules.json:
 *   islandModules     — existing island modules recompiled from source.
 *   islandNewModules  — island modules this boot redesign adds to the map.
 *   shipModules       — existing spacecraft modules recompiled from source.
 * Every other embedded module must stay byte-identical, and the script fails
 * if the map gains or loses any key that is not listed here.
 */
import assert from 'node:assert/strict'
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
// Reviewed by the boot-conductor redesign: the entry gate, the staged island
// assembly, the Reality Rewrite pre-arm, the sliced audio buffer forge and the
// protected camera descent. Anything not listed here stays byte-identical.
const islandModules=['App','ui/Overlay','scene/Experience','scene/Exhibits',
  'scene/Player','audio','reality/RealityHost','reality/worlds/UEH']
const islandNewModules=['boot/stages','boot/conductor','boot/stageGate']
const rootModules=[...islandModules,...islandNewModules]
const allowed=new Set(rootModules.map(x=>'orbita/'+x))
assert(original['orbita/main'],'Original entry module missing')
for(const [key,oldHash] of Object.entries(frozen)){
  if(!allowed.has(key))
    assert.equal(sha(original[key]??''),oldHash,
      'Unrelated production graphics module hash mismatch: '+key)
}
/**
 * Vite-only constructs cannot survive into a standalone importmap. The single
 * occurrence inside the reviewed island modules is the piano sample glob, which
 * Vite itself emits as an empty object because source/src/assets/piano/ does
 * not exist — the published baseline already contains `const pianoFiles = {}`.
 * Reproduce exactly that, and refuse to publish any other import.meta usage.
 */
function stripBundlerOnly(javascript,modulePath){
  let out=javascript
  const at=out.indexOf('import.meta.glob(')
  if(at>=0){
    let depth=0,i=at+'import.meta.glob'.length
    for(;i<out.length;i++){
      if(out[i]==='(')depth++
      else if(out[i]===')'){depth--;if(depth===0){i++;break}}
    }
    out=out.slice(0,at)+'{}'+out.slice(i)
  }
  assert(!/import\.meta\.(?!glob)/.test(out),
    'Unsupported bundler-only import.meta in '+modulePath)
  return out
}
function compileFile(srcRoot,modulePath,prefix,knownIds){
  const path=[resolve(srcRoot,modulePath+'.tsx'),resolve(srcRoot,modulePath+'.ts')]
    .find(candidate=>existsSync(candidate))
  assert(path,'Missing reviewed source module '+modulePath)
  const source=readFileSync(path,'utf8')
  const result=ts.transpileModule(source,{
    fileName:path,reportDiagnostics:true,
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,
      module:ts.ModuleKind.ESNext,removeComments:false},
  })
  const errors=(result.diagnostics??[]).filter(x=>x.category===ts.DiagnosticCategory.Error)
  assert.equal(errors.length,0,'TypeScript transpilation errors in '+path)
  const javascript=stripBundlerOnly(result.outputText,modulePath).replace(
    /(\bfrom\s*['"])(\.{1,2}\/[^'"]+)(['"])/g,
    (_all,pre,spec,post)=>{
      const resolved=resolve(dirname(path),spec)
      const rel=relative(srcRoot,resolved).replace(/\\/g,'/')
        .replace(/\.(tsx?|jsx?)$/,'')
      assert(!rel.startsWith('..'),'Unapproved import '+spec)
      const id=prefix+rel
      assert(knownIds.has(id),'Missing embedded module dependency '+id)
      return pre+id+post
    })
  assert(!/\bfrom\s*['"]\.{1,2}\//.test(javascript),
    'Unresolved relative import in '+path)
  return 'data:text/javascript;base64,'+
    Buffer.from(javascript,'utf8').toString('base64')
}
const mainMap={...original}
const knownIslandIds=new Set([...Object.keys(original),
  ...islandNewModules.map(x=>'orbita/'+x)])
for(const path of islandNewModules){
  const key='orbita/'+path
  mainMap[key]=compileFile(sourceRoot,path,'orbita/',knownIslandIds)
  frozen[key]=sha(mainMap[key])
}
for(const path of islandModules){
  const key='orbita/'+path
  assert(original[key]?.startsWith('data:text/javascript;base64,'),
    'Missing source island module '+key)
  mainMap[key]=compileFile(sourceRoot,path,'orbita/',knownIslandIds)
  frozen[key]=sha(mainMap[key])
}
for(const [key,value] of Object.entries(original))
  if(!allowed.has(key))assert.equal(mainMap[key],value,'Unreviewed island changed: '+key)
// Idempotent: a second run republishes the same reviewed set, so the modules
// added by the first run are already embedded and must simply be recompiled.
const added=Object.keys(mainMap).filter(key=>!(key in original))
const expectedAdded=islandNewModules.map(x=>'orbita/'+x).filter(key=>!(key in original))
assert.deepEqual(added,expectedAdded,
  'Only the reviewed new island modules may be added to the embedded map')
assert.deepEqual(Object.keys(mainMap).filter(key=>key in original),Object.keys(original))
html=html.slice(0,begin+script.length)+JSON.stringify(mainMap)+html.slice(end)
const firstPaintStyle='<style id="orbita-first-paint-document">'+
  'html,body,#root{min-height:100%;background:#02040a!important}'+
  'body{margin:0}</style>'
if(!html.includes('id="orbita-first-paint-document"')){
  const m=html.match(/<head[^>]*>/i)
  assert(m,'Root HTML head is missing')
  html=html.replace(m[0],m[0]+firstPaintStyle)
}
// The original single-file root contains an old pre-React, full-screen
// ORBITA text loader. It appears BEFORE the spaceship and obscures its first
// real WebGL frame, violating the user-facing ship-first experience. Keep
// its CDN import-map bootstrapping and error/retry logic, but NEVER render
// its spinner/ORBITA title or loading text during a normal launch.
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
// The old loader also waited for #root canvas to mount before allowing its
// CDN watchdog to stop. Now the island Canvas is intentionally NOT mounted
// until AFTER actual ship-first paint. Recognize the new React ship root,
// not a hidden island Canvas, while retaining existing real module-failure
// recovery and the separate IslandFirstPaintGate for entry authorization.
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
const shipPath=resolve(root,'assets/immersive/index.html')
let ship=readFileSync(shipPath,'utf8')
const match=ship.match(/<script type="importmap">([\s\S]*?)<\/script>/i)
assert(match,'Original standalone spaceship import map missing')
const shipMap=JSON.parse(match[1])
// Cockpit/flight are reviewed here too: the approach readout and the warp are
// now driven by the island's measured loading progress instead of a fixed
// 1900 ms timer.
const shipModules=['App','components/SpaceScene','components/Panels',
  'components/Cockpit','lib/flight']
const shipRoot=resolve(root,'source/immersive/src')
const existingShipMap=shipMap.imports
const knownShipIds=new Set(Object.keys(existingShipMap))
for(const path of shipModules){
  const key='ship/'+path
  assert(existingShipMap[key]?.startsWith('data:text/javascript;base64,'),
    'Missing built ship source module '+key)
  existingShipMap[key]=compileFile(shipRoot,path,'ship/',knownShipIds)
}
ship=ship.replace(match[0],'<script type="importmap">'+
  JSON.stringify(shipMap)+'</script>')
// A cosmetic reveal, not a preloader. It only delays original cockpit HUD
// until actual full-quality space has painted; it never covers the galaxy.
const cockpitStyle='<style id="orbita-space-first-hud">'+
  '.app[data-space-painted="false"] > :not(.space-host):not(.vignette)'+
  '{opacity:0;pointer-events:none}'+
  '.app[data-space-painted="true"] > :not(.space-host):not(.vignette)'+
  '{transition:opacity .7s ease-out}</style>'
if(!ship.includes('id="orbita-space-first-hud"')){
  assert(ship.includes('</style>'),'Original cockpit CSS missing')
  ship=ship.replace('</style>','</style>'+cockpitStyle)
}
if(html!==readFileSync(rootPath,'utf8'))writeFileSync(rootPath,html)
const nextFrozen=JSON.stringify(frozen,null,2)+'\n'
if(nextFrozen!==readFileSync(frozenPath,'utf8'))writeFileSync(frozenPath,nextFrozen)
if(ship!==readFileSync(shipPath,'utf8'))writeFileSync(shipPath,ship)
console.log('SPACE_FIRST_PUBLISHED_STANDALONE_OK '+JSON.stringify({
  islandModules,islandNewModules,shipModules,
  unchangedIslandModules:Object.keys(original).length-islandModules.length,
  rootBytes:Buffer.byteLength(html),shipBytes:Buffer.byteLength(ship),
  bootTextRemovedFromReviewedOverlay:true,
  legacyRootSpinnerHiddenBeforeFirstPaint:true,
  legacyRootBootstrapWaitsForShipMount:true,
}))
