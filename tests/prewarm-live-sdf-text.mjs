import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const deps = process.env.MENNIVERSE_TEST_NODE_MODULES
const load = name => require(deps ? resolve(deps, name) : '../source/node_modules/' + name)
const ts = load('typescript'), THREE = load('three'), { Text } = load('troika-three-text')
const source = readFileSync(new URL('../source/src/scene/prewarm-materials.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { cloneDrawableForPrewarm, isLiveSdfText, remapPlainDrawableMaterials } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))

// Three + Troika, not a shape stub: clone previously stored an outline/fill array
// as the Text's base material, then accessing it crashed during warm-up.
const plaque = new Text()
plaque.text = 'HEROES ASSEMBLE'
plaque.outlineWidth = 0.006
const world = new THREE.Group()
const prop = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
const submesh = new THREE.Mesh(new THREE.BoxGeometry(), [new THREE.MeshStandardMaterial(), new THREE.MeshBasicMaterial()])
world.add(plaque, prop, submesh)
assert.throws(() => plaque.clone(false).material, /addEventListener is not a function/)
assert.ok(isLiveSdfText(plaque))
assert.ok(!isLiveSdfText(prop))
assert.equal(cloneDrawableForPrewarm(plaque), undefined)
for (const mesh of [prop, submesh]) {
  const proxy = cloneDrawableForPrewarm(mesh)
  assert.ok(proxy && proxy !== mesh)
  assert.equal(proxy.geometry, mesh.geometry)
  if (Array.isArray(mesh.material)) assert.deepEqual(proxy.material, mesh.material)
  else assert.equal(proxy.material, mesh.material)
  assert.equal(mesh.parent, world)
  assert.equal(proxy.parent, null)
}
assert.equal(plaque.parent, world)
assert.ok(plaque.visible && plaque.text === 'HEROES ASSEMBLE')
assert.equal(plaque.material.length, 2)
assert.ok(plaque.material.every(material => material.isTroikaTextMaterial && typeof material.addEventListener === 'function'))

const oldLive = new Text()
oldLive.outlineWidth = 0.006
oldLive.material = oldLive.material.map(material => material)
assert.throws(() => oldLive.material, /addEventListener is not a function/)
let cloned = 0
const mapMaterial = material => { cloned++; return material.clone() }
const before = plaque.material
remapPlainDrawableMaterials(plaque, mapMaterial)
assert.equal(cloned, 0)
assert.deepEqual(plaque.material, before)
remapPlainDrawableMaterials(prop, mapMaterial)
remapPlainDrawableMaterials(submesh, mapMaterial)
assert.equal(cloned, 3)
assert.equal(submesh.material.length, 2)

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const standalone = read('../index.html')
const tag = '<script id="orbita-embedded-map" type="application/json">'
const open = standalone.indexOf(tag) + tag.length
const map = JSON.parse(standalone.slice(open, standalone.indexOf('</script>', open)))
const decode = name => Buffer.from(map['orbita/scene/' + name].split(',')[1], 'base64').toString('utf8')
assert.match(decode('ShowcaseWarmup'), /cloneDrawableForPrewarm\(object\)/)
assert.match(decode('ShowcaseWarmup'), /isLiveSdfText\(obj\)/)
assert.match(decode('Experience'), /if \(!isLiveSdfText\(node\) && mesh\.material\) \{/, 'Embedded entry shader discovery must exclude live text before reading material; current discovery also deduplicates shared geometry/material requests')
assert.match(decode('prewarm-materials'), /return isLiveSdfText\(node\) \? undefined : node\.clone\(false\)/)
const reality = Buffer.from(map['orbita/reality/RealityHost'].split(',')[1], 'base64').toString('utf8')
assert.equal(/remapPlainDrawableMaterials\(o, isolated\)/.test(reality), true, 'HEX isolation must not assign a render-pass array into live Troika Text')
console.log('PASS: actual outlined Text clone failure reproduced; separate text-safe shader warmup intact for ordinary single/multi-material meshes; live label/embedded browser parity preserved.')
