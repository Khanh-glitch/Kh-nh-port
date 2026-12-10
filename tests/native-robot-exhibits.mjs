import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
const read = name => readFileSync(new URL(name, root), 'utf8')
const p = 'source/public/assets/immersive/exhibits/'
const assets = [
  ['heroes-khan.glb', 'HEROES ASSEMBLE | Khan', '10370e559b62dc3fe9df1ebca7656aa21be7db8fdfcc2e782a241fed2f11655f'],
  ['ripple-duck.glb', 'RIPPLE | Rubber Duck', '02901882e3c5fd5e96bdc2de893a4a8be65a17bb03cb16277315802f12fdb298'],
]
for (const [name, marker, hash] of assets) {
  const b = readFileSync(new URL(p + name, root))
  assert.equal(createHash('sha256').update(b).digest('hex'), hash)
  assert.equal(b.toString('ascii', 0, 4), 'glTF')
  assert.equal(b.readUInt32LE(8), b.length)
  const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
  assert.ok(json.nodes.some(n => n.name === marker), name)
  assert.ok(json.meshes.length > 0)
  assert.ok(json.buffers.every(x => !x.uri))
  assert.ok(!json.animations && !json.images && !json.skins)
}
const robot = read('source/src/scene/Robot.tsx')
const view = read('source/src/scene/NativeGameShowcase.tsx')
const warm = read('source/src/scene/ShowcaseWarmup.tsx')
assert.match(robot, /<ApexShowcase/)
assert.match(robot, /<RagnarokShowcase/)
for (const kind of ['heroes', 'ripple']) {
  assert.ok(robot.includes('kind="' + kind + '"'))
  assert.ok(warm.includes(kind + '-showcase-root'))
  assert.ok(robot.includes('summon_' + kind))
}
assert.match(robot, /ensurePlinth\(heroesProgress\.current/)
assert.match(robot, /ensurePlinth\(rippleProgress\.current/)
assert.match(robot, /heroesProgress\.current = rippleProgress\.current = 0/)
assert.match(view, /createMaterializeUniforms/)
assert.match(view, /<Hit id=\{kind \+ '-showpiece'\}/)
assert.match(view, /new THREE\.RingGeometry\(0\.88, 1, 64\)/)
assert.match(view, /new GLTFLoader\(\)\.loadAsync\(url\)\.catch/);
assert.match(view, /loadedModels\.delete\(url\)/);
assert.doesNotMatch(view, /import\s*\{[^}]*\bComponent\b[^}]*\}\s*from ["']react["']/);
assert.match(read('index.html'), /three\/examples\/jsm\/loaders\/GLTFLoader\.js/)
console.log('PASS: exact two native GLB subsets, standalone loader mapping and additive Colossus source contracts (not visual QA)')
