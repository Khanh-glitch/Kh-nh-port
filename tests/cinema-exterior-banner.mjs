import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import vm from 'node:vm'

const require = createRequire(new URL('../source/package.json', import.meta.url))
const installed = name => require(process.env.MENNIVERSE_TEST_NODE_MODULES ? join(process.env.MENNIVERSE_TEST_NODE_MODULES, name) : name)
const ts = installed('typescript')
const THREE = installed('three')
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const cinema = read('source/src/scene/Cinema.tsx')
const arch = read('source/src/scene/cinema/Architecture.tsx')
const file = 'source/src/scene/cinema/ExteriorBanner.tsx'
const text = read(file)
const vpath = './portfolio/films/splashbass-exterior.mp4'
const ppath = './portfolio/films/splashbass-exterior.jpg'

assert.match(cinema, /teaser=\{<CinemaExteriorBanner \/>\}/)
assert.match(arch, /s < 0 && i === 0 \? teaser :/)
assert.match(arch, />MINI CINEMA<\/Text>/)
assert.doesNotMatch(text, /PROJECT_FILMS|\.createBus\(|drive\.google\.com/)

const mp4 = readFileSync(new URL('../source/public/' + vpath, import.meta.url))
const jpg = readFileSync(new URL('../source/public/' + ppath, import.meta.url))
assert.ok(mp4.length < 5 * 1024 ** 2 && mp4.indexOf('moov') > 0 && mp4.indexOf('moov') < mp4.indexOf('mdat'))
assert.equal(jpg.readUInt16BE(), 0xffd8)
assert.ok(jpg.length < 150 * 1024)

const result = ts.transpileModule(text, {
  fileName: file,
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
})
assert.deepEqual(result.diagnostics?.filter(x => x.category === ts.DiagnosticCategory.Error), [])

function setup(initialReduced = false) {
  const video = Object.assign(new EventTarget(), {
    src: '', muted: false, defaultMuted: false, loop: false, playsInline: false, preload: '',
    paused: true, plays: 0, pauses: 0, loads: 0, readyState: 0, videoWidth: 0, videoHeight: 0,
    getAttribute(attr) { return this[attr] || null },
    removeAttribute(attr) { this[attr] = '' },
    play() { this.paused = false; this.plays++; return Promise.resolve() },
    pause() { this.paused = true; this.pauses++ },
    load() { this.loads++ },
  })
  const document = Object.assign(new EventTarget(), { hidden: false, createElement: type => {
    assert.equal(type, 'video')
    return video
  } })
  const motion = Object.assign(new EventTarget(), { matches: initialReduced })
  const window = Object.assign(new EventTarget(), { matchMedia() { return motion } })
  let image
  class Image {
    constructor() { image = this }
    naturalWidth = 540
    naturalHeight = 960
  }
  const cinemaNode = new THREE.Group()
  cinemaNode.position.set(32, 0, -27)
  cinemaNode.rotation.y = -0.86
  const anchor = new THREE.Group()
  anchor.position.set(-4.85, 2.3, 6.56)
  cinemaNode.add(anchor)
  const matte = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial())
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial())
  mesh.visible = matte.visible = false
  let phase = 'idle'
  let cleanup
  let frame
  const refs = [anchor, matte, mesh]
  const react = { useRef: initial => ({ current: refs.length ? refs.shift() : initial }), useEffect: effect => { cleanup = effect() } }
  // Model the component mount and media DOM transitions without a GPU or a
  // fake replaced implementation: actual Three projection math and component code run.
  const module = { exports: {} }
  const imports = {
    'react/jsx-runtime': { jsx() {}, jsxs() {} }, react, three: THREE,
    '@react-three/fiber': { useFrame(cb) { frame = cb } },
    '../../reality/state': { useReality: { getState: () => ({ phase }) } },
  }
  vm.runInNewContext(result.outputText, {
    exports: module.exports, module, require: spec => imports[spec],
    window, document, Image, HTMLMediaElement: { HAVE_CURRENT_DATA: 2 },
  })
  module.exports.CinemaExteriorBanner()
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 120)
  const point = (x, y, z) => anchor.localToWorld(new THREE.Vector3(x, y, z))
  const aim = (z, targetX = 0) => {
    camera.position.copy(point(0, 0, z))
    camera.lookAt(point(targetX, 0, 0))
    camera.updateMatrixWorld()
  }
  const clock = { elapsedTime: 0 }
  const tick = () => { clock.elapsedTime += 0.3; frame({ camera, clock }) }
  return { window, document, motion, video, mesh, matte, aim, tick,
    image: () => image, cleanup: () => cleanup(), phase: value => { phase = value } }
}

const a = setup()
assert.equal(a.video.src, '')
assert.equal(a.video.muted && a.video.defaultMuted && a.video.loop && a.video.playsInline, true)
a.aim(-9); a.tick()
assert.equal(a.video.src, '') // camera in the theater cannot start the outdoor panel
a.aim(29); a.tick()
assert.equal(a.video.src, '') // no distant load
a.aim(9, 25); a.tick()
assert.equal(a.video.src, '') // front but looking away
a.aim(9); a.tick()
assert.equal(a.video.src, vpath)
assert.equal(a.image().src, ppath)
assert.equal(a.video.plays, 1)
assert.equal(a.mesh.visible, false)
a.image().onload()
assert.equal(a.mesh.visible && a.matte.visible, true)
assert.equal(a.mesh.material.map.isVideoTexture, undefined) // still until first real frame
a.video.readyState = 2
a.video.videoWidth = 540
a.video.videoHeight = 960
a.video.dispatchEvent(new Event('loadeddata'))
assert.equal(a.mesh.material.map.isVideoTexture, true)
assert.equal(a.mesh.scale.x / a.mesh.scale.y, 9 / 16)
a.aim(9, 20); a.tick()
assert.equal(a.video.paused, true)
a.aim(9); a.tick()
assert.equal(a.video.plays, 2)
a.document.hidden = true
a.document.dispatchEvent(new Event('visibilitychange'))
assert.equal(a.video.paused, true)
a.document.hidden = false
a.tick()
assert.equal(a.video.plays, 3)
a.phase('sweep'); a.tick()
assert.equal(a.video.paused, true)
a.phase('idle'); a.aim(9); a.tick()
assert.equal(a.video.paused, false)
a.video.dispatchEvent(new Event('error'))
assert.equal(a.video.paused, true)
assert.equal(a.mesh.material.map.isVideoTexture, undefined)
a.tick()
assert.equal(a.video.plays, 4) // no repeated decode errors
a.cleanup()
assert.equal(a.video.src, '')
assert.equal(a.video.loads, 1)
assert.equal(a.mesh.visible || a.matte.visible, false)

const reduced = setup(true)
reduced.aim(8); reduced.tick()
assert.equal(reduced.image().src, ppath)
assert.equal(reduced.video.src, '') // reduced motion gets the same photo, never the autoplay stream
reduced.image().onload()
assert.equal(reduced.mesh.visible, true)
reduced.cleanup()
console.log('CINEMA_SPLASHBASS_EXTERIOR_PASS')
