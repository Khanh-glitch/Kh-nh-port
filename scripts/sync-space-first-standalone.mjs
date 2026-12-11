/**
 * Keep the ONE public Cloudflare root HTML and the existing standalone ship
 * byte-faithful outside five reviewed modules. This is NOT a Vite rebuild.
 * Node 22 + npm ci --prefix source, then node scripts/sync-space-first-standalone.mjs
 */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,relative,resolve} from 'node:path'
const require=createRequire(import.meta.url)
const ts=require('../source/node_modules/typescript')
await import('./sync-project-catalog.mjs')
const root=resolve(import.meta.dirname,'..')
const sha=value=>createHash('sha256').update(value).digest('hex')
const script='<script id="orbita-embedded-map" type="application/json">'
const rootPath=resolve(root,'index.html')
const frozenPath=resolve(root,'tests/integration-original-modules.json')
let html=readFileSync(rootPath,'utf8')
const shellTag='<script id="orbita-early-entry-runtime">'
const shellStart=html.indexOf(shellTag),shellEnd=html.indexOf('</script>',shellStart)
assert(shellStart>=0&&shellEnd>shellStart,'Early cockpit shell missing')
html=html.slice(0,shellStart+shellTag.length)+'\n'+readFileSync(resolve(root,'source/entry/cockpit-shell.js'),'utf8')+html.slice(shellEnd)
const begin=html.indexOf(script),end=html.indexOf('</script>',begin+script.length)
assert(begin>=0&&end>begin,'Missing original production ESM map')
const original=JSON.parse(html.slice(begin+script.length,end))
delete original['orbita/scene/VngMainPlayer']
const frozen=JSON.parse(readFileSync(frozenPath,'utf8'))
delete frozen['orbita/scene/VngMainPlayer']
const sourceRoot=resolve(root,'source/src')
// Reviewed modules: the entry, the 2D overlay, the panel painter and the panel
// copy. Everything else — every graphics/production module — stays byte-frozen.
// `reality/tracks` and `reality/kit` joined the reviewed set on the owner's
// instruction: the two songs already ship as local MP4s, and the HEX screens
// were the only place that still showed a stand-in instead of that footage.
// `scene/Player` and `scene/Cinema` joined on the owner's instruction: the
// cinema needed a sit-in-seat flow, and the camera that walks the island is the
// only thing that can hold an eye still in a seat.
// The island's landmark names were mixed: the middle of the island called
// itself "Central Information Station" in the index and "ORBITA Atlas" on the
// sign above it, the mast read "Signal Beacon" while every road to it led to
// the contact channels, and the piano and the cube carried two names each.
// One name per structure now lives in `layout`, and the sign that stands over
// each structure is the same string: `scene/Station`, `scene/Beacon`,
// `scene/Platform` (the floor ring) and `scene/Products` (the product card)
// are in the reviewed set for that text change only — no geometry, material,
// placement, light or motion was touched.
// The cinema now keeps its numbers in their own modules instead of inside one
// 1000-line component: the seating bank the room paints (`seatLayout`), the
// seats the visitor can take (`seats`), the ambient reel (`ambientFilm`) and the
// list painted on the picture (`pickList`). They are part of the reviewed set,
// and the last four of them are new modules that the embed map gains.
// `scene/cinema/screenPlan` decides which of the cinema's six screens is on
// the projector, `ui/panelKeys` decides what E and Esc do to a dossier, and
// `ui/loadReport` + `ui/LoadReport` are the report the owner opens with
// Shift + L. All four are new, and all four are pure enough to be checked
// without a browser.
// Optical artifact review: ShowSystem motes now use defined radial falloff;
// Sky/Platform and the shared glass helpers retain their original geometry.
const addedModules=['scene/playableCover','scene/localFrameInput','scene/interactionPicking','voice','scene/SpatialGlass','scene/EditorialDossier','scene/StationConsoles','scene/PanelText','scene/IslandMiniature','scene/cinema/seatLayout','scene/cinema/ambientFilm','scene/cinema/seats','scene/cinema/pickList','scene/cinema/screenPlan','ui/panelKeys','ui/loadReport','ui/LoadReport','ui/LiveApp']
const rootModules=['reality/RealityHost','scene/SocialDrops','scene/playableCover','scene/localFrameInput','scene/interactionPicking','world','scene/FohStation','voice','scene/cinema/ExteriorBanner','audio','reality/music','scene/RagnarokWeather','stage/showState','scene/SpatialGlass','scene/EditorialDossier','scene/StationConsoles','scene/PanelText','scene/IslandMiniature','scene/cinema/seatLayout','scene/cinema/ambientFilm','scene/cinema/seats','scene/cinema/pickList','scene/cinema/Architecture','scene/cinema/screenPlan','ui/panelKeys','ui/loadReport','ui/LoadReport','ui/LiveApp','App','ui/Overlay','stage/ShowSystem','scene/Sky','scene/Experience','content','reality/tracks','reality/kit','scene/Player','scene/Cinema','layout','scene/Station','scene/Label','scene/Rubik','scene/VngGallery','scene/Robot','scene/ApexShowcase','scene/RagnarokShowcase','scene/Beacon','scene/Platform','scene/Products','scene/Exhibits','scene/ShowcaseWarmup']
const allowed=new Set(rootModules.map(x=>'orbita/'+x))
const added=new Set(addedModules.map(x=>'orbita/'+x))
assert(original['orbita/main'],'Original entry module missing')
for(const [key,oldHash] of Object.entries(frozen)){
  if(!allowed.has(key))
    assert.equal(sha(original[key]??''),oldHash,
      'Unrelated production graphics module hash mismatch: '+key)
}
function compileFile(srcRoot,modulePath,prefix,map){
  const tsxPath=resolve(srcRoot,modulePath+'.tsx'), tsPath=resolve(srcRoot,modulePath+'.ts')
  const path=existsSync(tsxPath)?tsxPath:tsPath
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
  // A module that was added in an earlier run is simply already in the map:
  // the step stays idempotent.
  if(!added.has(key))assert(original[key]?.startsWith('data:text/javascript;base64,'),
    'Missing source island module '+key)
  mainMap[key]=compileFile(sourceRoot,path,'orbita/',mainMap)
  frozen[key]=sha(mainMap[key])
}
for(const key of added)assert(mainMap[key],'Added module was not compiled: '+key)
for(const [key,value] of Object.entries(original))
  if(!allowed.has(key))assert.equal(mainMap[key],value,'Unreviewed island changed: '+key)
// Second and later runs already carry the added modules inside `original`, so
// compare the key sets rather than their positions.
assert.deepEqual([...Object.keys(mainMap)].sort(),
  [...new Set([...Object.keys(original),...addedModules.map(x=>'orbita/'+x)])].sort())
html=html.slice(0,begin+script.length)+JSON.stringify(mainMap)+html.slice(end)
// CSP forbids string-valued event attributes; retain the accessible retry via
// a real event listener. Re-run safely if the fallback is regenerated.
html=html.replace(' onclick="location.reload()"','')
const retryBinding="document.querySelectorAll('.of-retry').forEach(button=>button.addEventListener('click',()=>location.reload()));"
if(!html.includes(retryBinding))html=html.replace('window.__orbitaImported = function () {',retryBinding+'\n  window.__orbitaImported = function () {')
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
  '#orbita-loading.is-error>b{display:none!important}'+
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
const nextCheck="document.querySelector('[data-orbita-space-entry=\"true\"],[data-orbita-island-entry=\"true\"]')) {"
const oldShipCheck="document.querySelector('[data-orbita-space-entry=\"true\"]')) {"
assert(tail.includes(legacyCheck)||tail.includes(nextCheck)||tail.includes(oldShipCheck),
  'Unexpected legacy boot condition; refuse to replace startup blindly')
if(tail.includes(legacyCheck)||tail.includes(oldShipCheck)){
  const newTail=tail.replace(legacyCheck,nextCheck).replace(oldShipCheck,nextCheck)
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
const shipModules=['App','components/SpaceScene','components/Panels']
const shipRoot=resolve(root,'source/immersive/src')
const existingShipMap=shipMap.imports
// The cockpit was re-authored in assets/immersive/src and is published by
// scripts/sync-hx9-runtime.mjs, so its modules no longer descend from the
// legacy React ship. Only rebuild that legacy ship when it is still embedded;
// otherwise verify the authored runtime instead of silently regenerating it.
const legacyShip=Boolean(existingShipMap['ship/components/Cockpit'])
const authoredShipModules=['ship/displays','ship/exhibition','ship/content','ship/portfolioData','ship/readingView','ship/exitRules']
if(legacyShip){
  for(const path of shipModules){
    const key='ship/'+path
    assert(existingShipMap[key]?.startsWith('data:text/javascript;base64,'),
      'Missing built ship source module '+key)
    existingShipMap[key]=compileFile(shipRoot,path,'ship/',shipMap.imports)
  }
  ship=ship.replace(match[0],'<script type="importmap">'+
    JSON.stringify(shipMap)+'</script>')
}else{
  // The authored deck uses two local ESM files. Keep the other modules
  // embedded, and validate the exact shipped path rather than any URL.
  const authoredFiles={
    'ship/exhibition':'./src/exhibition.js',
    'ship/content':'./src/cockpit-public-content.js',
  }
  for(const key of authoredShipModules){
    const spec=existingShipMap[key]
    const local=authoredFiles[key]
    const actualLocal=local && (spec===local || (key==='ship/exhibition' && spec?.match(/^\.\/src\/exhibition\.js\?deck=\d+(?:-[a-z0-9]+)?$/)))
    assert(spec?.startsWith('data:text/javascript;base64,') ||
      (actualLocal && existsSync(resolve(dirname(shipPath),local))),
      'Authored cockpit module missing '+key)
  }
  assert(existingShipMap['ship/hx9']==='./hx9.js',
    'Authored cockpit fabrication module must stay a real file beside the HTML')
}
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
  islandModules:rootModules,shipModules,
  unchangedIslandModules:Object.keys(original).length-rootModules.length,
  rootBytes:Buffer.byteLength(html),shipBytes:Buffer.byteLength(ship),
  bootTextRemovedFromReviewedOverlay:true,
  legacyRootSpinnerHiddenBeforeFirstPaint:true,
  legacyRootBootstrapWaitsForShipMount:true,
}))
