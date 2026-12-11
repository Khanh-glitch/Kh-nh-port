import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const html=read('index.html')
const tag='<script id="orbita-embedded-map" type="application/json">'
const a=html.indexOf(tag),b=html.indexOf('</script>',a+tag.length)
assert.ok(a>=0&&b>a,'Original integrated ORBITA standalone import map exists')
const map=JSON.parse(html.slice(a+tag.length,b))
assert.ok(Object.keys(map).length>=56,'Standalone retains full exhibit import map')
for(const p of ['reality/RealityHost','reality/Front']){
 const id='orbita/'+p
 assert.ok(map[id]?.startsWith('data:text/javascript;base64,'),id+' embedded')
 const js=Buffer.from(map[id].split(',')[1],'base64').toString('utf8')
 assert.ok(js.length>2000,id+' non-placeholder code')
 if(p.endsWith('RealityHost')){
  assert.match(js,/__rwPatchMode/,'Conservative scan-gated UEH source mesh path embedded')
  assert.doesNotMatch(js,/new THREE\.WebGLRenderTarget\(96,\s*96/,
    'Failed private GPU prewarm must not allocate 96px framebuffer in production')
 }
}
// Native A/B must execute the changed Cinema in the real standalone HTML,
// not an old pre-embedded Cinema while only recompiling HEX source modules.
const cinemaSource=read('source/src/scene/Cinema.tsx')
const cinemaEmbedded=map['orbita/scene/Cinema']
assert.ok(cinemaEmbedded?.startsWith('data:text/javascript;base64,'),
  'Full Cinema module remains part of the standalone')
const cinemaJs=Buffer.from(cinemaEmbedded.split(',')[1],'base64').toString('utf8')
for(const flag of ['hexCinemaCpuCanvas','skipReadback']){
 assert.ok(cinemaSource.includes(flag),'Cinema source includes test option '+flag)
 assert.ok(cinemaJs.includes(flag),'Published standalone actually embeds Cinema '+flag)
}
assert.match(cinemaSource,/drawPickList\(ctx, \{/, 'The actual programme owns the native projector')
assert.doesNotMatch(cinemaSource,/import \{ film \}/,'Owner removed generated demo reels')
assert.match(cinemaSource,/const SW = 1024/,'Projector resolution unchanged')
assert.match(cinemaSource,/const SH = 450/,'Projector resolution unchanged')
assert.match(cinemaSource,/new THREE.VideoTexture\(video\)/,'Real source video keeps its native texture')
assert.match(cinemaSource,/tiny\.getImageData\(0, 0, 4, 2\)/,
 'Original Cinema light sample is still present near the exhibit')
const source=read('source/src/reality/RealityHost.tsx')
assert.match(source,/<UEHWorld\s+onPrepared=\{\(\) => setWorldReady\(true\)\}\s*\/>/,'Entire source 3D environment preserved')
assert.match(source,/<HexLattice\s*\/>/,'Source hexagonal prism mesh preserved')
assert.match(source,/<StaffWall\s*\/>/,'Source five-line wall preserved')
assert.match(source,/<Ignition\s*\/>/,'Ignition VFX preserved')
assert.match(source,/<Sheets\s*\/>/,'Musical sheet triggers preserved')
assert.match(source,/__orbitaHexCullStats/,'Real HEX scan culling remains observable')
// HEX_VERTEX_GATE_INVARIANTS: optional original-geometry raster suppression.
// No original vegetation is removed or reordered. This runs against the
// exact standalone artifact visitors load, not only the editable source.
const vegetation=read('source/src/reality/foliage.tsx')
const vegetationEmbedded=map['orbita/reality/foliage']
assert.ok(vegetationEmbedded?.startsWith('data:text/javascript;base64,'),
  'Actual standalone must contain current foliage source')
const vegetationJS=Buffer.from(vegetationEmbedded.split(',')[1],'base64').toString('utf8')
for (const expected of [
 'hexVertexGate','attachConservativeHexGate','aRWStart',
 'greenLeaves.length','blossomClusters.length',
 'const N = low ? 2200 : 4200',
 'setMatrixAt','setColorAt',
]){
 assert.ok(vegetation.includes(expected),'Source foliage retains '+expected)
 if(expected!=='const N = low ? 2200 : 4200')
   assert.ok(vegetationJS.includes(expected),'Published foliage retains '+expected)
}
assert.doesNotMatch(vegetation,/\.count\s*=\s*spatialVisibleCount/,
 'Do not reorder, delete or change source vegetation instance counts')
const mask=read('source/src/reality/mask.ts')
for(const scalar of ['uRWGrowLen','uRWGlow','uRWWind']){
 assert.ok(mask.includes(scalar),'HEX preserves material-specific '+scalar+' as a shared GLSL uniform')
}
assert.match(mask,/Number\(gl\.toFixed\(1\)\)/,'Original 0.1-unit growth precision preserved')
assert.match(mask,/Number\(glow\.toFixed\(2\)\)/,'Original 0.01-unit glow precision preserved')
assert.match(mask,/Number\(wind\.toFixed\(3\)\)/,'Original 0.001-unit wind precision preserved')
assert.match(mask,/rw-uniform-v2/,'Cache key tracks GLSL structure, not numeric settings')
assert.match(mask,/m\.userData\.__rwPatchMode = mode/,'Material mode is semantically recorded, not guessed from program key')
assert.match(source,/draw\.material\.userData\.__rwPatchMode === 'new'/,'GPU culling accepts new shared-program material keys')
assert.doesNotMatch(source,/customProgramCacheKey\(\)\.includes\(/,'GPU culling must not depend on shader key spelling')
assert.match(mask,/const originalKey = prevKey \? prevKey\.call\(m\) : ''/,'Prior user shader cache key retained')
const maskJs=Buffer.from(map['orbita/reality/mask'].split(',')[1],'base64').toString('utf8')
assert.match(maskJs,/rw-uniform-v2/,'Production HTML uses new shared material programs')
assert.match(maskJs,/uRWGrowLen/,'Production HTML preserves material-specific uniforms')
const kit=read('source/src/reality/kit.tsx')
assert.match(kit,/rwFarSky: true/,'Original UEH far-field shader mesh explicitly tagged')
assert.match(source,/rt\.front >= 140/,'Far sky draw resumes before the original rwX visibility threshold at 150')
assert.match(kit,/this\.tex = this\.demoTexture/,'Procedural memory texture is reused')
assert.match(kit,/this\.demoTexture\.needsUpdate = true/,'Same canvas texture is updated for each track')
assert.match(kit,/const generation = \+\+this\.useGeneration/,'Concurrent media requests cannot overwrite new track')
assert.doesNotMatch(kit,/reel\.use\(id\)\.then\(/,'A second track owner must not race RealityHost')
const kitJs=Buffer.from(map['orbita/reality/kit'].split(',')[1],'base64').toString('utf8')
assert.match(kitJs,/demoTexture/,'Standalone actually includes stable reel texture')
assert.doesNotMatch(source,/hexRadialInstances|hexRadialOn/,'Rejected radial reorder cannot reappear in a release')
assert.doesNotMatch(source,/hexAttrWarm|hexAttrEnabled|__orbitaHexAttributeWarm/,
 'Rejected private GPU preupload must not add idle stalls to production')
assert.doesNotMatch(source,/hexNativePbrWarm|hexNativePbrEnabled|__orbitaHexNativePbrWarm/,
 'Rejected native PBR preview must not add 159-385ms idle frame stalls')
const front=read('source/src/reality/Front.tsx')
assert.match(front,/const WALL_H = 120/,'Original wall height unchanged')
assert.match(front,/new THREE\.CylinderGeometry\(1, 1, 1, 160, 24, true\)/,'Original wall mesh resolution retained')
assert.match(front,/const R = low \? 104 : 118/,'Original HEX cell radius high/low unchanged')
const world=read('source/src/reality/worlds/UEH.tsx')
assert.match(world,/export function UEHWorld\(/,'Original UEH world still complete')
for(const component of ['SkyDome','Underside','CourtyardGround','CampusB','CampusA',
  'SmartLibrary','CampusStage','StudentCorner','CampusGate','UEHFoliage',
  'SummerRain','FlamboyantWind','Drift','MemoryFrames']){
  assert.match(world.slice(world.indexOf('export function UEHWorld')),new RegExp('<'+component+'(?:\\s|/|>)'),component+' must not be removed to make entry cheaper')
}
assert.match(world,/<Drift mode="rise" count=\{140\}/,'Original atmospheric particle count retained')
assert.match(world,/if\(parts>=15\)\{ready.current\?\.\(\)/,'Cannot acknowledge readiness before every original world section mounts')
const experience=read('source/src/scene/Experience.tsx')
assert.match(experience,/shadow-mapSize=\{\[2048,\s*2048\]\}/,'Real 2048-px shadow unchanged')
assert.match(experience,/<Bloom intensity=\{low \? 0\.9 : 1\.25\}/,'Original Bloom retained')
assert.match(experience,/<ToneMapping mode=\{ToneMappingMode\.ACES_FILMIC\}/,'Original tonemapping retained')
console.log('HEX_VISUAL_AND_STANDALONE_INVARIANTS PASS: 3D models/shaders/postprocessing/render resolution unchanged')
