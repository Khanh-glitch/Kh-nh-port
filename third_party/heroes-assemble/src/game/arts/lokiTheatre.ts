import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ArtScene } from './director';
import type { Player } from '../player';
import { GLSL } from './norseVfx';
import { tubeGeo } from './lokiFx';
import { joint } from './blocking';

/**
 * LOKI · HẠ MÀN BI KỊCH — theatre props for the 3-act `R`.
 * Everything is real 3D geometry (flat-shaded, banded toon shading → stylised pixel-art look), merged per prop so a whole
 * stage costs ~25 draw calls. Materials are ShaderMaterials with their own light model: no extra scene lights are added,
 * so no program recompiles are triggered mid-cinematic.
 *
 *   floor     obsidian mirror chessboard with gold seams and Elder-Futhark runes (tile-wave reveal)
 *   sky       void: smoke-violet wisps + sparse stars (follows the camera)
 *   cross     Marionette Control Cross — Yggdrasil wood, forged gold, runic carving, emerald gem
 *   strings   14 marionette strings (instanced segments, travelling waves, cut/recoil)
 *   cage      12-face dodecahedron mirror cage (per-face pixel Loki reflections, rune bands, cracks, triangle-shard explosion)
 *   throne    Antlered Golden Throne with procedural branching antlers
 *   spear     Misteltein: twisted mistletoe shaft, leaves, berries, runic flame
 *   dagger    sleeve dagger
 *   masks     comedy/tragedy theatre masks orbiting the cage (instanced)
 *   lances    instanced light lances (volley) + 12 big face spears
 *   shards    instanced glass-shard physics (gravity, floor bounce, spin)
 *   fire      Niflheim fire sea: ground shader + instanced flame tongues
 */
type V3 = THREE.Vector3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp = THREE.MathUtils.clamp;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

export const PAL = { em: 0x2ef296, jade: 0x0b7a50, gold: 0xffd060, bronze: 0xb8860b, obs: 0x04080a, smoke: 0x6a3fb0, nif: 0x1fd0c0, nifDeep: 0x06222c, wood: 0x2c1a10, ivory: 0xe9e3cf };

// ------------------------------------------------------------------ shader plumbing
const HEAD = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vM; uniform float uT;\n';
const VS = /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL; varying vec3 vC; varying float vM; attribute float aM;
void main(){ vUv=uv; vL=position; vM=aM;
  #ifdef USE_COLOR
    vC=color;
  #else
    vC=vec3(1.0);
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC*=instanceColor;
  #endif
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
    m=modelMatrix*instanceMatrix;
  #endif
  vec4 w=m*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(m)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VS_SKY = 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

function sm(s: ArtScene, fs: string, u: Record<string, unknown>, o: { vs?: string; head?: string; transparent?: boolean; depthWrite?: boolean; blending?: THREE.Blending; side?: THREE.Side; vertexColors?: boolean } = {}) {
  const uniforms: Record<string, THREE.IUniform> = { uT: s.g.fx.timeU };
  for (const k in u) uniforms[k] = { value: u[k] };
  return new THREE.ShaderMaterial({
    vertexShader: o.vs ?? VS, fragmentShader: (o.head ?? HEAD) + GLSL + fs, uniforms,
    transparent: o.transparent ?? false, depthWrite: o.depthWrite ?? !o.transparent, blending: o.blending ?? THREE.NormalBlending,
    side: o.side ?? THREE.DoubleSide, fog: false, vertexColors: o.vertexColors ?? false, forceSinglePass: true,
  });
}

const TOON_FS = /* glsl */ `uniform float uA, uGlow, uDim; uniform vec3 uEm, uTint;
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=normalize(vV);
  vec3 L=normalize(vec3(.3,.95,.2)); float d=dot(n,L)*.5+.5; d=mix(d, d*.7+.3*smoothstep(-.2,.6,n.y), .5);
  float b=band(d,4.0);
  vec3 alb=vC*uTint; vec3 c=alb*(.16+.95*b);
  float fres=pow(1.-abs(dot(n,V)),2.2); float m=vM;
  if(m>.5&&m<1.5){ float sp=pow(max(0.,dot(reflect(-L,n),V)),16.); c=alb*(.22+.95*b)+vec3(1.,.9,.55)*step(.5,sp)*.85+vec3(.12,.1,.03)*fres; }
  else if(m>1.5&&m<2.5){ float pu=.75+.25*sin(uT*3.+vW.x*.7+vW.y*.5); c=alb*(.25+.5*b)+uEm*pu*1.35+vec3(1.)*step(.82,fres)*.45; }
  else if(m>2.5&&m<3.5){ c=alb*1.55*(.65+.35*b); }
  else if(m>3.5){ vec2 q=vUv*vec2(9.,3.); float rn=step(.88,fract(q.x+floor(q.y)*.31))*step(.4,h21(floor(q)))*step(.18,fract(q.y)); c=alb*(.16+.85*b)+uEm*rn*(1.+.5*sin(uT*4.+q.x))*.85; }
  c+=uEm*fres*uGlow*.55+uEm*uGlow*.12;
  gl_FragColor=vec4(c*uDim,uA);
}`;
function toon(s: ArtScene, o: { tint?: number; em?: number; glow?: number; vertexColors?: boolean } = {}) {
  return sm(s, TOON_FS, { uA: 1, uGlow: o.glow ?? 0, uDim: 1, uEm: col(o.em ?? PAL.em, 1.5), uTint: col(o.tint ?? 0xffffff) }, { vertexColors: o.vertexColors ?? true });
}

// ------------------------------------------------------------------ merged-prop builder
const dummy = new THREE.Object3D();
class Parts {
  private list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, kind = 0, pos: number[] = [0, 0, 0], rot: number[] = [0, 0, 0], scl: number[] = [1, 1, 1]) {
    const x = g.index ? g.toNonIndexed() : g.clone();
    dummy.position.set(pos[0], pos[1], pos[2]); dummy.rotation.set(rot[0], rot[1], rot[2]); dummy.scale.set(scl[0], scl[1], scl[2]); dummy.quaternion.setFromEuler(dummy.rotation); dummy.updateMatrix();
    x.applyMatrix4(dummy.matrix); x.computeVertexNormals();
    const n = x.attributes.position.count, c = new THREE.Color(color), ca = new Float32Array(n * 3), ma = new Float32Array(n).fill(kind);
    for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
    x.setAttribute('color', new THREE.BufferAttribute(ca, 3)); x.setAttribute('aM', new THREE.BufferAttribute(ma, 1));
    for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color', 'aM'].includes(k)) x.deleteAttribute(k);
    if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.list.push(x); return this;
  }
  build() { const g = mergeGeometries(this.list, false)!; this.list.forEach(x => x.dispose()); return g; }
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (r0: number, r1: number, h: number, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
const sph = (r: number, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
const tor = (r: number, t: number, a = 6, b = 14, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);

// ------------------------------------------------------------------ the pixel Loki reflection atlas (4 expressions)
function drawLokiAtlas(): THREE.Texture {
  // The online authority has no DOM and never renders textures.
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const S = 64, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  const poly = (pts: number[][], fill: string) => { x.fillStyle = fill; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
  for (let v = 0; v < 4; v++) {
    x.save(); x.translate(v * S, 0);
    poly([[12, 18], [52, 18], [58, 62], [6, 62]], '#070d10'); poly([[10, 30], [16, 62], [8, 62]], '#12301f'); poly([[54, 30], [48, 62], [56, 62]], '#12301f');
    poly([[10, 62], [18, 52], [46, 52], [54, 62]], '#0e5a3a'); poly([[22, 52], [32, 58], [42, 52], [42, 55], [32, 61], [22, 55]], '#ffd060');
    poly([[20, 22], [44, 22], [47, 32], [43, 42], [36, 49], [28, 49], [21, 42], [17, 32]], '#e6efe4');
    poly([[34, 24], [44, 22], [47, 32], [43, 42], [36, 49], [34, 49]], '#b3c6ba');
    poly([[18, 19], [46, 19], [47, 24], [17, 24]], '#ffd060'); poly([[17, 23], [47, 23], [47, 25], [17, 25]], '#b8860b');
    poly([[19, 21], [14, 14], [11, 7], [7, 1], [12, 2], [16, 6], [20, 12], [24, 19]], '#ffd060'); poly([[45, 21], [50, 14], [53, 7], [57, 1], [52, 2], [48, 6], [44, 12], [40, 19]], '#ffd060');
    poly([[11, 7], [8, 2], [10, 2], [13, 7]], '#fff0b0'); poly([[53, 7], [56, 2], [54, 2], [51, 7]], '#fff0b0');
    x.fillStyle = '#070d10'; x.fillRect(22, 26, 8, 2); x.fillRect(34, 26, 8, 2); x.fillRect(29, 27, 2, 1); x.fillRect(33, 27, 2, 1);
    if (v === 3) { x.fillStyle = '#10341f'; x.fillRect(23, 31, 6, 2); x.fillRect(35, 31, 6, 2); x.fillRect(24, 30, 4, 1); x.fillRect(36, 30, 4, 1); }
    else { poly([[23, 30], [29, 31], [29, 33], [23, 32]], '#2ef296'); poly([[41, 30], [35, 31], [35, 33], [41, 32]], '#2ef296'); x.fillStyle = '#ffffff'; x.fillRect(26, 31, 1, 1); x.fillRect(38, 31, 1, 1); }
    x.fillStyle = '#9fb3a6'; x.fillRect(31, 33, 2, 6);
    if (v === 1 || v === 3) { poly([[24, 40], [40, 40], [38, 46], [32, 48], [26, 46]], '#1a0608'); x.fillStyle = '#f6fff6'; x.fillRect(26, 40, 12, 2); x.fillRect(28, 42, 8, 1); poly([[28, 45], [36, 45], [32, 47]], '#7a1d28'); }
    else { poly([[23, 41], [32, 44], [41, 41], [41, 43], [32, 46], [23, 43]], '#1a0608'); x.fillStyle = '#f6fff6'; x.fillRect(26, 42, 12, 1); x.fillRect(24, 40, 2, 1); x.fillRect(38, 40, 2, 1); }
    if (v === 2) { poly([[56, 62], [58, 8], [60, 8], [62, 62]], '#5a3a18'); poly([[55, 12], [59, 0], [63, 12], [59, 16]], '#ffd060'); poly([[58, 3], [60, 3], [60, 12], [58, 12]], '#2ef296'); }
    x.restore();
  }
  const im = x.getImageData(0, 0, S * 4, S);
  for (let i = 3; i < im.data.length; i += 4) im.data[i] = im.data[i] > 100 ? 255 : 0;
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ prop geometry
function buildCross() {
  const p = new Parts(), W = PAL.wood, G = PAL.gold;
  p.add(box(9.6, .5, .7), W, 4); p.add(box(.7, .5, 6.8), W, 4);
  for (const x of [-3.7, -1.3, 1.3, 3.7]) p.add(box(.3, .62, .84), G, 1, [x, 0, 0]);
  for (const z of [-2.5, -.9, 1.1, 2.7]) p.add(box(.84, .62, .3), G, 1, [0, 0, z]);
  for (const x of [-4.95, 4.95]) { p.add(new THREE.OctahedronGeometry(.62), G, 1, [x, 0, 0], [0, 0, 0], [1.4, .8, .8]); p.add(sph(.2), PAL.em, 2, [x * 1.07, 0, 0]); }
  for (const z of [-3.55, 3.55]) { p.add(new THREE.OctahedronGeometry(.6), G, 1, [0, 0, z], [0, 0, 0], [.8, .8, 1.4]); p.add(sph(.2), PAL.em, 2, [0, 0, z * 1.07]); }
  p.add(new THREE.DodecahedronGeometry(1.0), G, 1, [0, .1, 0]); p.add(new THREE.OctahedronGeometry(.55), PAL.em, 2, [0, .95, 0], [0, 0, 0], [.8, 1.4, .8]);
  p.add(cyl(.26, .32, 3.6, 7), W, 4, [0, 2.7, 0]);
  for (const y of [1.5, 2.6, 3.9]) p.add(cyl(.42, .42, .22, 8), G, 1, [0, y, 0]);
  p.add(new THREE.IcosahedronGeometry(.55, 0), G, 1, [0, 4.7, 0]);
  // Yggdrasil boughs curling off the boss
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
    const pts = [V(c * .9, .4, s * .9), V(c * 1.8, 1.0, s * 1.8), V(c * 2.7, 1.1, s * 2.7), V(c * 3.3, 1.9, s * 3.3), V(c * 3.4, 2.7, s * 3.4)];
    p.add(tubeGeo(pts, u => .13 * (1 - u * .7) + .02, 5, 14), PAL.wood, 4);
    for (let i = 0; i < 3; i++) p.add(new THREE.OctahedronGeometry(.17), PAL.em, 2, [c * (1.6 + i * .8), .9 + i * .55, s * (1.6 + i * .8)], [i, i * 2, 0], [1, 1.6, 1]);
  }
  for (const [x, z] of [[0, 2.6], [-1.6, 1.2], [1.6, 1.2], [-3.3, .4], [3.3, .4], [-4.6, 0], [4.6, 0], [0, -.6], [-1.5, -2.4], [1.5, -2.4], [-1.6, -3.1], [1.6, -3.1], [-4.0, 0], [4.0, 0]]) p.add(tor(.17, .045, 5, 10), G, 1, [x, -.32, z], [Math.PI / 2, 0, 0]);
  return p.build();
}
/** local-space attachment points under the cross, order == STRING_JOINTS */
export const CROSS_ANCHORS: V3[] = [V(0, -.34, 2.6), V(-1.6, -.34, 1.2), V(1.6, -.34, 1.2), V(-3.3, -.34, .4), V(3.3, -.34, .4), V(-4.6, -.34, 0), V(4.6, -.34, 0), V(0, -.34, -.6), V(-1.5, -.34, -2.4), V(1.5, -.34, -2.4), V(-1.6, -.34, -3.1), V(1.6, -.34, -3.1), V(-4.0, -.34, 0), V(4.0, -.34, 0)];
export const STRING_JOINTS = ['head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'hips', 'kneeL', 'kneeR', 'footL', 'footR', 'handL', 'handR'] as const;

function buildThrone() {
  const p = new Parts(), G = PAL.gold, B = PAL.bronze, K = 0x0d1413;
  p.add(cyl(2.3, 2.7, .35, 10), B, 1, [0, .1, 0]); p.add(cyl(1.9, 2.2, .3, 10), G, 1, [0, .42, 0]);
  p.add(box(2.4, .42, 2.0), K, 0, [0, 1.1, 0]); p.add(box(2.6, .14, 2.2), G, 1, [0, .86, 0]); p.add(box(2.6, .1, 2.2), G, 1, [0, 1.34, 0]);
  for (const x of [-1, 1]) for (const z of [-.8, .8]) p.add(cyl(.17, .26, .9, 6), G, 1, [x * 1.1, .72, z * .85]);
  p.add(box(2.7, 4.2, .34), K, 0, [0, 3.4, -.95]); p.add(box(2.95, .26, .5), G, 1, [0, 5.55, -.95]); p.add(box(2.95, .26, .5), G, 1, [0, 1.35, -.95]);
  for (const x of [-1.45, 1.45]) p.add(box(.26, 4.4, .5), G, 1, [x, 3.45, -.95]);
  p.add(new THREE.OctahedronGeometry(.62), PAL.em, 2, [0, 4.1, -.74], [0, 0, 0], [.9, 1.5, .6]);
  p.add(tor(.82, .08, 5, 14), G, 1, [0, 4.1, -.78]);
  for (const x of [-1.45, 1.45]) { p.add(box(.3, .24, 1.8), G, 1, [x, 1.95, .05]); p.add(sph(.28, 7, 5), G, 1, [x, 1.95, .98]); p.add(cyl(.12, .18, 1.0, 6), G, 1, [x, 1.45, .5]); }
  // antler rack: main beam + tines, both sides
  for (const sd of [-1, 1]) {
    const beam = [V(sd * 1.0, 5.5, -.95), V(sd * 1.9, 6.4, -1.05), V(sd * 2.9, 7.7, -1.0), V(sd * 3.3, 9.2, -.8), V(sd * 3.0, 10.6, -.4), V(sd * 2.4, 11.7, -.1)];
    const cr = new THREE.CatmullRomCurve3(beam);
    p.add(tubeGeo(beam, u => .3 * (1 - u * .78) + .04, 6, 22), G, 1);
    for (const [u, len, tilt] of [[.18, 1.5, .9], [.38, 2.1, .6], [.56, 2.3, .4], [.74, 1.9, .25], [.9, 1.2, .1]] as number[][]) {
      const a = cr.getPointAt(u), tang = cr.getTangentAt(u);
      const out = V(sd * .8, .35, .5 + tilt * .6).normalize();
      const d2 = out.clone().addScaledVector(tang, .6).normalize();
      const tp = [a.clone(), a.clone().addScaledVector(d2, len * .5).add(V(sd * .2, .4, .25)), a.clone().addScaledVector(d2, len).add(V(sd * .3, len * .55, .35)), a.clone().addScaledVector(d2, len * 1.12).add(V(sd * .35, len * .9, .4))];
      p.add(tubeGeo(tp, k => .17 * (1 - k * .82) + .025, 5, 12), G, 1);
    }
    p.add(new THREE.OctahedronGeometry(.3), PAL.em, 2, [sd * 2.4, 11.9, -.1], [0, 0, 0], [.8, 1.8, .8]);
  }
  return p.build();
}
function buildSpear() {
  const p = new Parts(), W = PAL.wood, L = 0x1f8a52;
  const shaft = [V(0, 0, -1.7), V(.06, .05, -.5), V(-.05, -.03, .7), V(0, 0, 1.9)];
  p.add(tubeGeo(shaft, () => .075, 6, 20), W, 3);
  for (let i = 0; i < 9; i++) {
    const z = -1.5 + i * .38, a = i * 2.1;
    for (const sd of [-1, 1]) p.add(new THREE.OctahedronGeometry(.13), L, 0, [Math.cos(a) * .15 * sd, Math.sin(a) * .15 * sd, z], [a, i, 0], [.5, 2.0, .6]);
    if (i % 2 === 0) p.add(sph(.065, 5, 4), 0xf4fff0, 3, [Math.cos(a + 1) * .13, Math.sin(a + 1) * .13, z + .1]);
  }
  p.add(new THREE.OctahedronGeometry(.34), PAL.gold, 1, [0, 0, 2.35], [Math.PI / 2, 0, 0], [.6, 2.2, .35]);
  p.add(cyl(.12, .12, .1, 7), PAL.gold, 1, [0, 0, 1.92], [Math.PI / 2, 0, 0]);
  p.add(new THREE.OctahedronGeometry(.1), PAL.em, 2, [0, 0, 1.78]);
  p.add(cyl(.1, .1, .12, 6), PAL.gold, 1, [0, 0, -1.78], [Math.PI / 2, 0, 0]);
  return p.build();
}
function buildDagger() {
  const p = new Parts();
  p.add(new THREE.OctahedronGeometry(.5), 0xcfe8da, 1, [0, 0, .68], [Math.PI / 2, 0, 0], [.2, 1.5, .08]);
  p.add(box(.4, .07, .1), PAL.gold, 1, [0, 0, -.05]); p.add(cyl(.045, .05, .34, 6), 0x0d1413, 0, [0, 0, -.25], [Math.PI / 2, 0, 0]);
  p.add(sph(.065, 5, 4), PAL.em, 2, [0, 0, -.45]);
  return p.build();
}
function buildMasks() {
  const mk = (smile: boolean) => {
    const p = new Parts();
    p.add(sph(.8, 10, 8), PAL.ivory, 0, [0, 0, 0], [0, 0, 0], [.85, 1.05, .42]);
    for (const x of [-1, 1]) {
      p.add(sph(.17, 6, 5), 0x05080a, 0, [x * .3, .2, .3], [0, 0, x * (smile ? -.35 : .35)], [1.3, .55, .5]); p.add(sph(.065, 5, 4), PAL.em, 2, [x * .3, .2, .34]);
      p.add(box(.4, .06, .06), PAL.gold, 1, [x * .3, .43, .33], [0, 0, x * (smile ? .25 : -.4)]);
    }
    p.add(tor(.32, .06, 5, 10, Math.PI), 0x1a0608, 0, [0, smile ? -.02 : -.26, .34], [0, 0, smile ? Math.PI : 0]);
    p.add(tor(.78, .055, 5, 18), PAL.gold, 1, [0, 0, .02], [0, 0, 0], [.88, 1.07, 1]);
    for (const x of [-1, 1]) p.add(new THREE.ConeGeometry(.12, .7, 5), PAL.gold, 1, [x * .5, .95, .02], [0, 0, -x * .6]);
    p.add(new THREE.OctahedronGeometry(.1), PAL.em, 2, [0, .62, .34], [0, 0, 0], [.8, 1.4, .8]);
    return p.build();
  };
  return [mk(true), mk(false)];
}

// ------------------------------------------------------------------ dodecahedron cage geometry
interface CageFace { c: V3; n: V3; e1: V3; e2: V3; rc: number; verts: V3[] }
function buildCageGeometry(R: number) {
  const base = new THREE.DodecahedronGeometry(R, 0), pos = base.attributes.position;
  const faces: { n: V3; verts: V3[] }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = V().fromBufferAttribute(pos, i), b = V().fromBufferAttribute(pos, i + 1), c = V().fromBufferAttribute(pos, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    let f = faces.find(x => x.n.dot(n) > .99); if (!f) { f = { n, verts: [] }; faces.push(f); }
    for (const v of [a, b, c]) if (!f.verts.some(w => w.distanceToSquared(v) < 1e-4)) f.verts.push(v);
  }
  const q = new THREE.Quaternion().setFromUnitVectors(faces[0].n, V(0, -1, 0));
  const out: CageFace[] = [];
  const P: number[] = [], N: number[] = [], U: number[] = [], F: number[] = [], T: number[] = [], TC: number[] = [], B: number[] = [];
  faces.forEach((f, fi) => {
    const verts = f.verts.map(v => v.clone().applyQuaternion(q));
    const c = verts.reduce((a, v) => a.add(v), V()).multiplyScalar(1 / verts.length), n = c.clone().normalize();
    const e1 = verts[0].clone().sub(c).normalize(), e2 = n.clone().cross(e1), rc = verts[0].distanceTo(c);
    const ang = (v: V3) => Math.atan2(v.clone().sub(c).dot(e2), v.clone().sub(c).dot(e1));
    verts.sort((a, b) => ang(a) - ang(b));
    const loc = (v: V3) => [v.clone().sub(c).dot(e1) / rc, v.clone().sub(c).dot(e2) / rc];
    out.push({ c, n, e1, e2, rc, verts });
    for (let j = 0; j < 5; j++) {
      const a = verts[j], b = verts[(j + 1) % 5], tc = c.clone().add(a).add(b).multiplyScalar(1 / 3);
      ([[c, [1, 0, 0]], [a, [0, 1, 0]], [b, [0, 0, 1]]] as [V3, number[]][]).forEach(([vv, bary]) => {
        P.push(vv.x, vv.y, vv.z); N.push(n.x, n.y, n.z); const l = loc(vv); U.push(l[0], l[1]); F.push(fi); T.push(fi * 5 + j); TC.push(tc.x, tc.y, tc.z); B.push(...bary);
      });
    }
  });
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aLoc', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aFace', new THREE.Float32BufferAttribute(F, 1));
  g.setAttribute('aTri', new THREE.Float32BufferAttribute(T, 1)); g.setAttribute('aTc', new THREE.Float32BufferAttribute(TC, 3)); g.setAttribute('aBar', new THREE.Float32BufferAttribute(B, 3));
  return { geo: g, faces: out };
}

const CAGE_VS = /* glsl */ `attribute vec2 aLoc; attribute float aFace; attribute float aTri; attribute vec3 aTc; attribute vec3 aBar; uniform float uExp;
varying vec2 vLoc; varying float vFace; varying vec3 vBar; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vH;
vec3 rotA(vec3 v, vec3 ax, float a){ return v*cos(a)+cross(ax,v)*sin(a)+ax*dot(ax,v)*(1.0-cos(a)); }
void main(){ vLoc=aLoc; vFace=aFace; vBar=aBar; float h=fract(sin(aTri*91.7)*437.58); vH=h;
  vec3 p=position; vec3 nr=normal;
  if(uExp>0.0){ vec3 dir=normalize(aTc); vec3 ax=normalize(cross(dir,vec3(h-.5,.7,.3-h))+vec3(.001)); float ang=uExp*(h-.5)*7.0; p=aTc+rotA(p-aTc,ax,ang); nr=rotA(nr,ax,ang); p+=dir*uExp*(8.0+h*30.0); p.y-=uExp*uExp*5.0*h; }
  vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*nr); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const CAGE_HEAD = 'varying vec2 vLoc; varying float vFace; varying vec3 vBar; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vH; uniform float uT;\n';
const CAGE_FS = /* glsl */ `uniform vec4 uF[12]; uniform sampler2D uTex; uniform float uCrack, uExp, uGlass, uBoom;
float pent(vec2 p){ float d=-1.0; for(int k=0;k<5;k++){ float a=0.6283185+float(k)*1.2566371; d=max(d,dot(p,vec2(cos(a),sin(a)))-0.809017); } return d; }
void main(){
  int fi=int(vFace+.5); vec4 F=uF[fi]; vec2 p=vLoc; bool fr=gl_FrontFacing; if(!fr) p.x=-p.x;
  float bn=h21(floor(p*7.)+float(fi)*3.1); if(bn>F.x*1.3) discard;
  float d=pent(p); float ins=-d;
  vec3 n=normalize(vN); float fres=pow(1.-abs(dot(n,normalize(vV))),2.0);
  float streak=step(.86,fract(p.x*1.5+p.y*.8-uT*.09+float(fi)*.37));
  vec3 c=mix(vec3(.008,.04,.035), vec3(.05,.34,.22), fres*1.3+streak*.4); float a=.2+.32*fres+streak*.2;
  float bd=1.-smoothstep(.0,.075,ins); vec3 gold=vec3(1.,.74,.25);
  c=mix(c,gold*(1.05+F.y*.5),bd); a=mix(a,.97,bd);
  float rr=length(p), ang=atan(p.y,p.x);
  float rb=step(.5,rr)*step(rr,.62);
  float cell=floor(ang/6.2832*22.+22.), u=fract(ang/6.2832*22.), v=(rr-.5)/.12;
  float rune=step(abs(u-.5),.12)*step(.1,v)*step(v,.9);
  if(h21(vec2(cell,float(fi)))>.45) rune+=step(abs((u-.5)-(v-.5)*.9),.1)*step(.2,v)*step(v,.8);
  rune=clamp(rune,0.,1.)*rb;
  vec3 rc=mix(vec3(.2,1.,.62),vec3(1.,.82,.3),clamp(F.y*1.2,0.,1.));
  c+=rc*rune*(.35+1.9*F.y); a=max(a,rune*(.55+.4*F.y));
  float rg=step(.485,rr)*step(rr,.5)+step(.62,rr)*step(rr,.635); c=mix(c,gold,rg*.9); a=max(a,rg*.9);
  float pulse=step(.82,fract(rr*2.4+uT*(1.+3.*F.y)))*step(rr,.46)*F.y; c+=rc*pulse*.8; a=max(a,pulse*.7);
  if(F.z>.001){ float k=clamp(F.z,.02,1.); vec2 q=p/(.84*k)+.5;
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&rr<.48){ vec4 t=texture2D(uTex,vec2((q.x+mod(float(fi),4.))/4.,q.y)); if(t.a>.5){ c=t.rgb*(.85+.5*F.y); a=.98; } } }
  if(uCrack>0.){ vec2 g=p*3.2, gi=floor(g), gf=fract(g); float d1=9.,d2=9.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); vec2 rp=o+vec2(h21(gi+o+float(fi)),h21(gi+o+float(fi)+9.1)); float dd=length(rp-gf); if(dd<d1){ d2=d1; d1=dd; } else if(dd<d2) d2=dd; }
    float ln=1.-smoothstep(.0,.045,d2-d1); ln*=step(h21(floor(p*3.2)+float(fi)),uCrack); c=mix(c,vec3(.85,1.,.92)*1.6,ln); a=max(a,ln*.95); }
  float eb=min(min(vBar.x,vBar.y),vBar.z); float eg=(1.-step(.05,eb))*uExp; c=mix(c,gold*2.0,eg); a=max(a,eg);
  c+=vec3(.7,1.,.75)*F.w*(.5+fres); a=max(a,F.w*.7);
  c+=vec3(1.,.85,.5)*uBoom*(.4+fres); a=max(a,uBoom*.6);
  a*=uGlass*(1.-smoothstep(.65,1.,uExp)*.6);
  gl_FragColor=vec4(c,a);
}`;

// ------------------------------------------------------------------ flame (cone) material used by spear / Niflheim tongues
const FLAME_FS = /* glsl */ `uniform vec3 uC0, uC1, uC2; uniform float uSeed, uSpeed, uA;
void main(){
  float h=vUv.y; float ang=atan(vL.z,vL.x);
  float n=fbm(vec2(ang*1.3+uSeed+vW.x*.4, h*3.2-uT*uSpeed+vW.z*.3));
  float sh=1.2-h*1.15-n*.75+.22*sin(uT*9.+vW.x*3.);
  if(sh<.0||h>uA) discard;
  float b=band(sh*1.7,4.);
  vec3 c = b<.2? uC2 : b<.5? mix(uC2,uC1,.6) : b<.8? uC1 : uC0;
  gl_FragColor=vec4(c,1.);
}`;
const FIRE_GROUND_FS = /* glsl */ `uniform vec3 uCen; uniform float uFront, uA, uInner;
void main(){
  vec2 p=vW.xz-uCen.xz; float r=length(p); if(r>uFront||uA<.01) discard;
  float edge=uFront-r; float ang=atan(p.y,p.x);
  float n=fbm(vec2(ang*7.+r*.6, r*.9-uT*1.5))*.8+fbm(vec2(ang*16., r*1.8-uT*3.))*.35;
  float life=n+smoothstep(0.,6.,edge)*.5-.38-smoothstep(uFront*.55,uFront,r)*.4*(1.-uA)-uInner*smoothstep(0.,uFront,r);
  life*=uA; if(life<.0) discard;
  float b=band(life*1.15,4.);
  vec3 c= b<.2? vec3(.004,.012,.025) : b<.5? vec3(.015,.12,.16) : b<.8? vec3(.05,.5,.36) : vec3(.3,.85,.65);
  float fl=1.-smoothstep(0.,.8,edge); c=mix(c,vec3(.5,1.,.85),fl*.5);
  gl_FragColor=vec4(c,1.);
}`;

// ------------------------------------------------------------------ the theatre
export interface Theatre {
  root: THREE.Group;
  cage: { group: THREE.Group; faces: CageFace[]; u: Record<string, THREE.IUniform>; F: THREE.Vector4[]; frame: THREE.Mesh; R: number; ri: number; C: V3; facePoint(i: number, a?: number, b?: number): V3; faceNormal(i: number): V3 };
  cross: THREE.Group; throne: THREE.Group; spear: THREE.Group; dagger: THREE.Group; spearFlame: THREE.Mesh;
  floorU: Record<string, THREE.IUniform>; skyU: Record<string, THREE.IUniform>; spots: { pos: V3; k: number; mesh: THREE.Mesh }[];
  strings: { head: number[]; tail: number[]; cut: number[]; tension: number; amp: number; sag: number; flash: number; update(t: number, target: THREE.Object3D, victim: Player): void; count: number };
  masks: { show: number; update(t: number): void };
  faceSpears: { out: number; charge: number; thrust: number; update(): void };
  launchLances(n: number, target: () => V3, o?: { dur?: number; spread?: number; delay?: number; len?: number }): void;
  burstShards(n: number): void;
  fire: { front: number; alpha: number; inner: number; tongues: number; update(dt: number): void };
  update(t: number, dt: number): void;
  /** Compile every shader program once (children are hidden until their beat), so no hitch lands mid-cinematic. */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void;
  dispose(): void;
}

export function createTheatre(s: ArtScene, O: V3, q = 1): Theatre {
  const root = new THREE.Group(); root.name = 'loki-theatre';
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const R = 11.5, ri = R * 0.7947, C = O.clone().setY(ri + 0.04);

  // ---- floor
  const floorU: Record<string, THREE.IUniform> = {};
  {
    const spotArr = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
    const m = own(sm(s, `uniform vec3 uCen; uniform float uReveal, uRad, uGold; uniform vec4 uSp[3];
      void main(){
        vec2 p=vW.xz-uCen.xz; float r=length(p); float front=uReveal*uRad*1.15; if(r>front) discard;
        float cell=2.8; vec2 g=p/cell, id=floor(g), f=fract(g); float chk=mod(id.x+id.y,2.);
        float ed=min(min(f.x,1.-f.x),min(f.y,1.-f.y))*cell; float tIn=clamp((front-r)/5.,0.,1.);
        vec3 base= chk<.5? vec3(.004,.006,.009) : vec3(.03,.085,.075);
        vec3 V=normalize(vV); float fr=pow(1.-V.y,3.);
        base+=vec3(.02,.07,.055)*fr*1.6+step(.84,fract(vW.x*.5+vW.z*.3+sin(uT*.15)*.4))*.035;
        float seam=1.-smoothstep(.02,.075,ed); base=mix(base,vec3(1.,.72,.25)*(.8+uGold*.3),seam*.9*tIn);
        vec2 qq=f*vec2(5.,7.), qi=floor(qq), qf=fract(qq); float h0=h21(id*1.7+3.1); float rn=0.;
        if(qi.x==2.) rn=1.; else if(h21(qi+id*13.7)>.72 && abs(qi.x-2.)<1.5) rn=1.;
        rn*=step(.14,qf.x)*step(qf.x,.86)*step(.14,qf.y)*step(qf.y,.86)*step(.38,h0);
        vec3 rc= chk<.5? vec3(1.,.78,.28) : vec3(.18,1.,.62); float pu=.55+.45*sin(uT*2.+r*.5-h0*6.);
        base+=rc*rn*pu*.95*tIn;
        for(int i=0;i<3;i++){ float d=length(vW.xz-uSp[i].xz); float pool=(1.-smoothstep(2.6,6.2,d))*uSp[i].w; float ring=step(6.,d)*step(d,6.18)*uSp[i].w;
          base+=vec3(.32,.5,.3)*pool*.5+(chk<.5? vec3(.22,.2,.08):vec3(.05,.1,.07))*pool+vec3(1.,.8,.4)*ring*.6; }
        float wf=1.-smoothstep(0.,1.3,front-r); base+=vec3(.5,1.,.7)*wf*1.3*(1.-step(1.,uReveal));
        base*=1.-smoothstep(uRad*.5,uRad,r);
        gl_FragColor=vec4(base,1.); }`,
      { uCen: O.clone(), uReveal: 0, uRad: 36, uGold: 0, uSp: spotArr }));
    Object.assign(floorU, m.uniforms);
    const mesh = new THREE.Mesh(own(new THREE.CircleGeometry(40, 64)), m); mesh.rotation.x = -Math.PI / 2; mesh.position.set(O.x, 0.025, O.z); mesh.renderOrder = -5; mesh.frustumCulled = false; root.add(mesh);
  }
  // ---- void sky
  const skyU: Record<string, THREE.IUniform> = {};
  {
    const m = own(sm(s, `varying vec3 vD; uniform float uA, uWarm;
      void main(){ vec3 d=normalize(vD); float y=d.y; float u=atan(d.z,d.x);
        vec3 c=mix(vec3(.012,.006,.022), vec3(.0,.008,.012), smoothstep(-.3,.7,y));
        float n=fbm(vec2(u*2.2+uT*.02, y*5.))*fbm(vec2(u*5.+9.-uT*.03, y*9.)); float sm=smoothstep(.12,.4,n)*(1.-smoothstep(.2,.9,abs(y+.1)*1.3));
        c+=mix(vec3(.12,.05,.28), vec3(.03,.2,.14), step(.5,fbm(vec2(u*3.,y*3.+2.))))*band(sm*1.2,3.)*.9;
        vec2 sp=vec2(u*90., y*140.); float h=h21(floor(sp)); c+=vec3(.8,1.,.9)*step(.992,h)*(.5+.5*sin(uT*2.+h*50.));
        c+=vec3(.5,.3,.05)*uWarm*pow(max(0.,1.-abs(y+.05)*3.),2.)*.4;
        gl_FragColor=vec4(c,uA); }`, { uA: 0, uWarm: 0 }, { vs: VS_SKY, head: 'uniform float uT;\n', side: THREE.BackSide, transparent: true, depthWrite: false }));
    Object.assign(skyU, m.uniforms);
    const dome = new THREE.Mesh(own(new THREE.SphereGeometry(300, 32, 16)), m); dome.renderOrder = -9; dome.frustumCulled = false; dome.name = 'loki-sky'; root.add(dome);
    dome.onBeforeRender = (_r, _s, cam) => { dome.position.copy(cam.position); };
  }
  // ---- spotlight cones
  const spots: Theatre['spots'] = [];
  {
    const spotFS = `uniform float uI; uniform vec3 uCol;
      void main(){ float v=vUv.y; float fr=pow(abs(dot(normalize(vN),normalize(vV))),1.5); float dust=fbm(vec2(vUv.x*8.+uT*.1, v*5.-uT*.4));
        float dc=length(cameraPosition-vW); float a=band((.2+.8*v)*fr*(.55+.8*dust)*uI,4.)*.3*smoothstep(1.,.78,v)*smoothstep(4.,16.,dc); if(a<.02) discard; gl_FragColor=vec4(uCol*a,1.); }`;
    const coneGeo = own(new THREE.ConeGeometry(1, 1, 20, 1, true));
    for (let i = 0; i < 3; i++) {
      const m = own(sm(s, spotFS, { uI: 0, uCol: col(i === 1 ? 0x9affc8 : 0xfff0c0, 1) }, { transparent: true, blending: THREE.AdditiveBlending }));
      const mesh = new THREE.Mesh(coneGeo, m); mesh.frustumCulled = false; mesh.visible = false; root.add(mesh);
      spots.push({ pos: new THREE.Vector3(), k: 0, mesh });
    }
  }
  // ---- cross / throne / spear / dagger / masks
  const crossMat = own(toon(s, { glow: .2 })), crossGeo = own(buildCross());
  const cross = new THREE.Group(); cross.add(new THREE.Mesh(crossGeo, crossMat)); cross.visible = false; cross.rotation.order = 'YXZ'; root.add(cross);
  const throne = new THREE.Group(); const thMat = own(toon(s, { glow: .15 })); throne.add(new THREE.Mesh(own(buildThrone()), thMat)); throne.visible = false; root.add(throne);
  const ringMat = own(toon(s, { glow: .6 }));
  for (let i = 0; i < 2; i++) {
    const rr = 2.9 + i * .9;
    const r = new THREE.Mesh(own(new Parts().add(tor(rr, .09, 5, 28), PAL.gold, 3).add(new THREE.OctahedronGeometry(.28), PAL.em, 2, [rr, 0, 0]).add(new THREE.OctahedronGeometry(.28), PAL.em, 2, [-rr, 0, 0]).build()), ringMat);
    r.rotation.x = Math.PI / 2; r.position.y = -.5 - i * .35; r.name = 'ring' + i; throne.add(r);
  }
  const spear = new THREE.Group(); const spMat = own(toon(s, { glow: .4 })); spear.add(new THREE.Mesh(own(buildSpear()), spMat)); spear.visible = false; root.add(spear);
  const flameGeo = own(new THREE.ConeGeometry(.5, 1, 9, 1, true)); flameGeo.translate(0, .5, 0);
  const mkFlame = (c0: number, c1: number, c2: number, speed = 2.2) => own(sm(s, FLAME_FS, { uC0: col(c0, 1.15), uC1: col(c1, .85), uC2: col(c2, .8), uSeed: Math.random() * 9, uSpeed: speed, uA: 1 }));
  const spearFlame = new THREE.Mesh(flameGeo, mkFlame(0xfff6c8, PAL.gold, PAL.em, 3)); spearFlame.rotation.x = Math.PI / 2; spearFlame.position.z = 2.45; spearFlame.scale.set(.75, 1.9, .75); spear.add(spearFlame);
  const sf2 = new THREE.Mesh(flameGeo, mkFlame(0xe6fff2, PAL.em, PAL.jade, 3.4)); sf2.rotation.x = Math.PI / 2; sf2.position.z = 2.25; sf2.scale.set(.55, 1.3, .55); spear.add(sf2);
  const dagger = new THREE.Group(); dagger.add(new THREE.Mesh(own(buildDagger()), own(toon(s, { glow: .5 })))); dagger.visible = false;
  const [mComedy, mTragedy] = buildMasks(); own(mComedy); own(mTragedy);
  const maskMat = own(toon(s, { glow: .3 }));
  const nMask = Math.round(30 * q), maskA = new THREE.InstancedMesh(mComedy, maskMat, Math.ceil(nMask / 2)), maskB = new THREE.InstancedMesh(mTragedy, maskMat, Math.floor(nMask / 2));
  maskA.frustumCulled = maskB.frustumCulled = false; maskA.visible = maskB.visible = false; root.add(maskA, maskB);
  const maskSeed = Array.from({ length: nMask }, (_, i) => ({ ring: i % 3, a0: (i / nMask) * Math.PI * 2 * 3 + rnd(0, .6), sp: (i % 2 ? 1 : -1) * rnd(.12, .22), h: rnd(-6, 14), sc: rnd(1.3, 2.1), ph: rnd(0, 6) }));
  const masks = {
    show: 0,
    update: (t: number) => {
      const on = masks.show > .01; maskA.visible = maskB.visible = on; if (!on) return;
      let ia = 0, ib = 0;
      maskSeed.forEach((m, i) => {
        const rad = 15.5 + m.ring * 2.8, a = m.a0 + t * m.sp, y = C.y + m.h + Math.sin(t * 1.3 + m.ph) * .8;
        dummy.position.set(C.x + Math.cos(a) * rad, y, C.z + Math.sin(a) * rad); dummy.up.set(0, 1, 0); dummy.lookAt(C.x, C.y + m.h * .3, C.z); dummy.rotateY(Math.PI);
        dummy.rotateZ(Math.sin(t * 1.7 + m.ph) * .18); dummy.scale.setScalar(m.sc * easeOut(masks.show * 1.6 - (i / nMask) * .6)); dummy.updateMatrix();
        if (i % 2 === 0) maskA.setMatrixAt(ia++, dummy.matrix); else maskB.setMatrixAt(ib++, dummy.matrix);
      });
      maskA.instanceMatrix.needsUpdate = maskB.instanceMatrix.needsUpdate = true;
    },
  };
  // ---- cage
  const { geo: cageGeo, faces } = buildCageGeometry(R); own(cageGeo);
  const atlas = own(drawLokiAtlas());
  const Fv = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0));
  const cageMat = own(sm(s, CAGE_FS, { uF: Fv, uTex: atlas, uCrack: 0, uExp: 0, uGlass: 1, uBoom: 0 }, { vs: CAGE_VS, head: CAGE_HEAD, transparent: true }));
  const cageMesh = new THREE.Mesh(cageGeo, cageMat); cageMesh.frustumCulled = false; cageMesh.renderOrder = 4;
  const cageGroup = new THREE.Group(); cageGroup.position.copy(C); cageGroup.add(cageMesh); cageGroup.visible = false; root.add(cageGroup);
  // gold frame along the 30 edges + 20 emerald nodes
  const frameParts = new Parts(); const seen = new Set<string>(), nodes: V3[] = [];
  const key = (v: V3) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
  const up0 = V(0, 1, 0);
  faces.forEach(f => f.verts.forEach((a, j) => {
    const b = f.verts[(j + 1) % 5], k = [key(a), key(b)].sort().join('|');
    if (!seen.has(k)) {
      seen.add(k); const mid = a.clone().add(b).multiplyScalar(.5), len = a.distanceTo(b);
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up0, b.clone().sub(a).normalize()));
      frameParts.add(cyl(.17, .17, len, 6), PAL.gold, 1, mid.toArray(), [e.x, e.y, e.z]);
    }
    if (!nodes.some(n => n.distanceToSquared(a) < 1e-3)) nodes.push(a.clone());
  }));
  nodes.forEach(n => frameParts.add(new THREE.OctahedronGeometry(.62), PAL.em, 2, n.toArray(), [0, 0, 0], [1, 1.3, 1]));
  const frame = new THREE.Mesh(own(frameParts.build()), own(toon(s, { glow: .5 }))); frame.frustumCulled = false; cageGroup.add(frame);
  const cage: Theatre['cage'] = {
    group: cageGroup, faces, u: cageMat.uniforms, F: Fv, frame, R, ri, C,
    facePoint: (i, a = 0, b = 0) => { const f = faces[i % 12]; cageGroup.updateMatrixWorld(true); return cageGroup.localToWorld(f.c.clone().addScaledVector(f.e1, a * f.rc).addScaledVector(f.e2, b * f.rc)); },
    faceNormal: (i) => faces[i % 12].n.clone().applyQuaternion(cageGroup.quaternion),
  };

  // ---- strings (instanced cylinder segments)
  const NS = CROSS_ANCHORS.length, SEG = 12;
  const strGeo = own(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true));
  const strMat = own(sm(s, `uniform vec3 uC, uG; uniform float uFlash;
    void main(){ float pu=step(.86,fract(length(vW)*.37-uT*2.4)); vec3 c=mix(uC*.7,uC*1.6,pu)+uG*pu*.9+vec3(1.)*uFlash*.7+uC*pow(1.-abs(dot(normalize(vN),normalize(vV))),2.)*.5; gl_FragColor=vec4(c,1.); }`,
    { uC: col(PAL.em, 1.15), uG: col(0xe6fff0, 1), uFlash: 0 }));
  const strMesh = new THREE.InstancedMesh(strGeo, strMat, NS * SEG); strMesh.frustumCulled = false; strMesh.visible = false; root.add(strMesh);
  const knotMesh = new THREE.InstancedMesh(own(new THREE.OctahedronGeometry(.12)), own(sm(s, 'void main(){ gl_FragColor=vec4(vec3(1.,.95,.7)*1.4,1.); }', {})), NS); knotMesh.frustumCulled = false; knotMesh.visible = false; root.add(knotMesh);
  const strings: Theatre['strings'] = {
    count: NS, head: Array(NS).fill(0), tail: Array(NS).fill(0), cut: Array(NS).fill(0), tension: 0, amp: 1, sag: 2, flash: 0,
    update(t, target, victim) {
      const any = strings.head.some(h => h > 0.001); strMesh.visible = knotMesh.visible = any; if (!any) return;
      target.updateMatrixWorld(true); strMat.uniforms.uFlash.value = strings.flash;
      const A = V(), J = V(), pt = Array.from({ length: SEG + 1 }, () => V()), a = V(), b = V(), dir = V(), qd = new THREE.Quaternion(), up = V(0, 1, 0), mid = V(), fall = V();
      for (let i = 0; i < NS; i++) {
        A.copy(CROSS_ANCHORS[i]); target.localToWorld(A);
        J.copy(joint(victim, STRING_JOINTS[i])); if (i >= 12) J.x += i === 12 ? -.12 : .12;
        const cut = easeOut(strings.cut[i]);
        if (cut > 0) { fall.copy(A).add(V(Math.sin(i * 2.1) * 2.4, -Math.abs(A.y - J.y) * .3 - 1, Math.cos(i * 1.7) * 2.4)); J.lerp(fall, cut); }
        const len = A.distanceTo(J), slack = (1 - strings.tension) * strings.sag + cut * 2.5 + (len > 14 ? 1.6 : 0);
        const hd = strings.head[i], tl = strings.tail[i];
        for (let k = 0; k <= SEG; k++) {
          const u = k / SEG; pt[k].lerpVectors(A, J, u);
          const sg = Math.sin(u * Math.PI);
          pt[k].y -= sg * slack * .5;
          const w = Math.sin(u * 9 - t * 7 + i * 1.9) * (.07 + .22 * (1 - strings.tension) + cut * .45) * sg * strings.amp * Math.min(1, len / 6);
          pt[k].x += w * Math.cos(i * 2.4); pt[k].z += w * Math.sin(i * 2.4);
        }
        for (let k = 0; k < SEG; k++) {
          const u0 = k / SEG, u1 = (k + 1) / SEG, vis = clamp((hd - u0) / (u1 - u0), 0, 1) * (u1 > tl ? 1 : 0), idx = i * SEG + k;
          a.copy(pt[k]); b.copy(pt[k + 1]); if (vis < 1 && vis > 0) b.lerpVectors(a, b, vis);
          dir.copy(b).sub(a); const l = dir.length(); mid.copy(a).add(b).multiplyScalar(.5);
          if (vis <= 0 || l < 1e-4) { dummy.scale.setScalar(0); dummy.position.copy(mid); dummy.updateMatrix(); strMesh.setMatrixAt(idx, dummy.matrix); continue; }
          qd.setFromUnitVectors(up, dir.multiplyScalar(1 / l)); dummy.position.copy(mid); dummy.quaternion.copy(qd);
          const r = (.032 + strings.tension * .018 + strings.flash * .02) * (1 - cut * cut) * (i >= 12 ? .8 : 1) * clamp(s.g.camera.position.distanceTo(mid) / 9, .3, 1); dummy.scale.set(r, l * 1.04, r); dummy.updateMatrix(); strMesh.setMatrixAt(idx, dummy.matrix);
        }
        dummy.position.copy(J); dummy.quaternion.identity(); dummy.scale.setScalar(hd >= 1 && cut < .3 ? 1 : 0); dummy.updateMatrix(); knotMesh.setMatrixAt(i, dummy.matrix);
      }
      strMesh.instanceMatrix.needsUpdate = knotMesh.instanceMatrix.needsUpdate = true;
    },
  };

  // ---- lances
  const lanceGeo = own(new Parts().add(cyl(.045, .045, 3.0, 5), 0xffffff, 0, [0, -1.5, 0]).add(new THREE.ConeGeometry(.15, .8, 5), 0xffffff, 0, [0, .4, 0]).build());
  const lanceMat = own(sm(s, `void main(){ float h=clamp(vL.y*.5+.8,0.,1.); vec3 c=mix(vC*.55, vec3(1.,.97,.85)*1.5, smoothstep(.55,1.,h)); gl_FragColor=vec4(c,1.); }`, {}, { vertexColors: true }));
  const NL = Math.round(260 * q); const lances = new THREE.InstancedMesh(lanceGeo, lanceMat, NL); lances.frustumCulled = false; lances.visible = false; root.add(lances);
  for (let i = 0; i < NL; i++) lances.setColorAt(i, new THREE.Color(i % 3 ? PAL.em : PAL.gold).multiplyScalar(1.15));
  const LS = Array.from({ length: NL }, () => ({ a: V(), b: V(), t0: 9e9, d: .3, len: 1, live: false }));
  let lanceI = 0;
  const launchLances: Theatre['launchLances'] = (n, target, o = {}) => {
    const T0 = s.t + (o.delay ?? 0);
    for (let k = 0; k < n; k++) {
      const L = LS[lanceI++ % NL], f = Math.floor(Math.random() * 12), ang = rnd(0, 6.28), rr = Math.sqrt(Math.random()) * .75;
      L.a.copy(cage.facePoint(f, Math.cos(ang) * rr, Math.sin(ang) * rr)).addScaledVector(cage.faceNormal(f), .6);
      const tg = target(); L.b.copy(tg).add(V(rnd(-1, 1), rnd(-1.2, 1.2), rnd(-1, 1)).multiplyScalar(o.spread ?? 1)); L.t0 = T0 + (k / n) * (o.dur ?? .45); L.d = rnd(.2, .34); L.len = o.len ?? rnd(.9, 1.5); L.live = true;
    }
    lances.visible = true;
  };
  const updLances = (t: number) => {
    let any = false; const dir = V(), qd = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < NL; i++) {
      const L = LS[i]; const u = (t - L.t0) / L.d;
      if (!L.live || u < 0 || u > 1.15) { if (L.live && u > 1.15) L.live = false; dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); dummy.updateMatrix(); lances.setMatrixAt(i, dummy.matrix); continue; }
      any = true; const e = u * u * (1.6 - .6 * u);
      dummy.position.lerpVectors(L.a, L.b, clamp(e, 0, 1)); dir.copy(L.b).sub(L.a).normalize(); qd.setFromUnitVectors(up, dir); dummy.quaternion.copy(qd);
      const fade = u > 1 ? 1 - (u - 1) / .15 : 1; dummy.scale.set(1, L.len * Math.max(0, fade), 1); dummy.updateMatrix(); lances.setMatrixAt(i, dummy.matrix);
    }
    lances.instanceMatrix.needsUpdate = true; if (!any) lances.visible = false;
  };
  // 12 big Misteltein spears riding inside each face
  const bigGeo = own(new Parts().add(cyl(.12, .12, 6.5, 6), 0xffffff, 0, [0, -3.25, 0]).add(new THREE.ConeGeometry(.5, 2.0, 6), 0xffffff, 0, [0, 1.0, 0]).add(cyl(.34, .34, .3, 6), 0xffffff, 0, [0, -.4, 0]).build());
  const bigMat = own(sm(s, `uniform float uHot; void main(){ float h=clamp(vL.y*.25+.6,0.,1.); vec3 c=mix(vec3(.05,.35,.2), vec3(1.,.82,.3), step(.5,h))*(.7+uHot); c=mix(c, vec3(1.,1.,.9)*1.8, smoothstep(.82,1.,h)); c+=vec3(.2,1.,.6)*step(.8,fract(vL.y*1.5-uT*2.))*uHot*.8; gl_FragColor=vec4(c,1.); }`, { uHot: 0 }, { vertexColors: true }));
  const big = new THREE.InstancedMesh(bigGeo, bigMat, 12); big.frustumCulled = false; big.visible = false; root.add(big);
  const faceSpears = {
    out: 0, charge: 0, thrust: 0,
    update: () => {
      big.visible = faceSpears.out > .01; if (!big.visible) return; bigMat.uniforms.uHot.value = faceSpears.charge * 1.2;
      const up = V(0, 1, 0), qd = new THREE.Quaternion(), dir = V();
      for (let i = 0; i < 12; i++) {
        const fp = cage.facePoint(i), n = cage.faceNormal(i);
        const draw = easeOut(clamp(faceSpears.out * 1.4 - i * .05, 0, 1)), pull = faceSpears.charge * 2.8, th = faceSpears.thrust * 12;
        dummy.position.copy(fp).addScaledVector(n, -2.3 + pull - th + (1 - draw) * 4);
        dir.copy(n).negate(); qd.setFromUnitVectors(up, dir); dummy.quaternion.copy(qd);
        dummy.scale.set(1, Math.max(.001, draw), 1); dummy.updateMatrix(); big.setMatrixAt(i, dummy.matrix);
      }
      big.instanceMatrix.needsUpdate = true;
    },
  };

  // ---- shards
  const NSH = Math.round(900 * q);
  const shGeo = own(new THREE.ConeGeometry(.5, 1, 3, 1)); shGeo.translate(0, .5, 0);
  const shMat = own(sm(s, `void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float d=band(dot(n,normalize(vec3(.4,.8,.3)))*.5+.5,3.); float f=pow(1.-abs(dot(n,normalize(vV))),2.); vec3 c=vC*(.35+.9*d)+vC*f*1.1; gl_FragColor=vec4(c,1.); }`, {}, { vertexColors: true }));
  const sh = new THREE.InstancedMesh(shGeo, shMat, NSH); sh.frustumCulled = false; sh.visible = false; root.add(sh);
  const SP = { p: new Float32Array(NSH * 3), v: new Float32Array(NSH * 3), r: new Float32Array(NSH * 3), w: new Float32Array(NSH * 3), sz: new Float32Array(NSH * 3), life: new Float32Array(NSH) };
  const palette = [PAL.em, PAL.em, PAL.gold, 0xd8fff0, 0x1f6b52, 0x0b1f1a].map(c => new THREE.Color(c)); for (let i = 0; i < NSH; i++) sh.setColorAt(i, palette[i % palette.length]);
  const burstShards: Theatre['burstShards'] = (n) => {
    sh.visible = true;
    for (let i = 0; i < Math.min(n, NSH); i++) {
      const f = Math.floor(Math.random() * 12), ang = rnd(0, 6.28), rr = Math.sqrt(Math.random()) * .8;
      const p = cage.facePoint(f, Math.cos(ang) * rr, Math.sin(ang) * rr), dir = p.clone().sub(C).normalize(); const sp = rnd(5, 26);
      SP.p.set([p.x, p.y, p.z], i * 3); SP.v.set([dir.x * sp + rnd(-3, 3), dir.y * sp + rnd(0, 6), dir.z * sp + rnd(-3, 3)], i * 3);
      SP.r.set([rnd(0, 6), rnd(0, 6), rnd(0, 6)], i * 3); SP.w.set([rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)], i * 3);
      const bg = Math.random() < .12 ? 2.2 : 1; SP.sz.set([rnd(.25, .6) * bg, rnd(.5, 1.6) * bg, rnd(.06, .16)], i * 3); SP.life[i] = rnd(2.8, 4.6);
    }
  };
  const updShards = (dt: number) => {
    if (!sh.visible || dt <= 0) return; let any = false;
    for (let i = 0; i < NSH; i++) {
      const o = i * 3; if (SP.life[i] <= 0) { if (SP.life[i] > -1) { dummy.scale.setScalar(0); dummy.updateMatrix(); sh.setMatrixAt(i, dummy.matrix); SP.life[i] = -2; } continue; }
      any = true; SP.life[i] -= dt; SP.v[o + 1] -= 11 * dt; const drag = Math.exp(-.35 * dt);
      for (let a = 0; a < 3; a++) { SP.v[o + a] *= drag; SP.p[o + a] += SP.v[o + a] * dt; SP.r[o + a] += SP.w[o + a] * dt; }
      if (SP.p[o + 1] < .08) { SP.p[o + 1] = .08; SP.v[o + 1] *= -.3; SP.v[o] *= .6; SP.v[o + 2] *= .6; SP.w[o] *= .5; SP.w[o + 1] *= .5; SP.w[o + 2] *= .5; }
      const f = Math.min(1, SP.life[i] / .6); dummy.position.set(SP.p[o], SP.p[o + 1], SP.p[o + 2]); dummy.rotation.set(SP.r[o], SP.r[o + 1], SP.r[o + 2]); dummy.quaternion.setFromEuler(dummy.rotation); dummy.scale.set(SP.sz[o] * f, SP.sz[o + 1] * f, SP.sz[o + 2] * f); dummy.updateMatrix(); sh.setMatrixAt(i, dummy.matrix);
    }
    sh.instanceMatrix.needsUpdate = true; if (!any) sh.visible = false;
  };

  // ---- Niflheim fire sea
  const fgMat = own(sm(s, FIRE_GROUND_FS, { uCen: O.clone(), uFront: 0, uA: 0, uInner: 0 }));
  const fgMesh = new THREE.Mesh(own(new THREE.CircleGeometry(30, 56)), fgMat); fgMesh.rotation.x = -Math.PI / 2; fgMesh.position.set(O.x, .06, O.z); fgMesh.frustumCulled = false; fgMesh.visible = false; root.add(fgMesh);
  const NT = Math.round(64 * q), tMat = mkFlame(0x7dffd0, PAL.em, PAL.nifDeep, 2.6);
  const tongue = new THREE.InstancedMesh(flameGeo, tMat, NT); tongue.frustumCulled = false; tongue.visible = false; root.add(tongue);
  const TS = Array.from({ length: NT }, () => { const a = rnd(0, 6.28), r = 7 + Math.sqrt(Math.random()) * 14; return { x: O.x + Math.cos(a) * r, z: O.z + Math.sin(a) * r, r, h: rnd(2.2, 6.5), w: rnd(1.1, 2.2), ph: rnd(0, 6) }; });
  const fire = {
    front: 0, alpha: 0, inner: 0, tongues: 0,
    update: (_dt: number) => {
      const on = fire.alpha > .01; fgMesh.visible = on; tongue.visible = on && fire.tongues > .01; if (!on) return;
      fgMat.uniforms.uFront.value = fire.front; fgMat.uniforms.uA.value = fire.alpha; fgMat.uniforms.uInner.value = fire.inner;
      if (tongue.visible) {
        const t = s.g.fx.timeU.value as number;
        TS.forEach((f, i) => { const g = clamp((fire.front - f.r) / 4, 0, 1) * fire.tongues * (.75 + .25 * Math.sin(t * 6 + f.ph)); dummy.position.set(f.x, .05, f.z); dummy.rotation.set(0, f.ph, 0); dummy.quaternion.setFromEuler(dummy.rotation); dummy.scale.set(f.w * g + .001, f.h * g + .001, f.w * g + .001); dummy.updateMatrix(); tongue.setMatrixAt(i, dummy.matrix); });
        tongue.instanceMatrix.needsUpdate = true;
      }
    },
  };

  // ---- per-frame
  const update = (t: number, dt: number) => {
    for (const sp of spots) {
      sp.mesh.visible = sp.k > .01; if (!sp.mesh.visible) continue;
      const rad = 4.6 + (1 - sp.k) * 3; sp.mesh.position.set(sp.pos.x, 15 + sp.pos.y, sp.pos.z); sp.mesh.scale.set(rad, 30, rad);
      (sp.mesh.material as THREE.ShaderMaterial).uniforms.uI.value = sp.k;
    }
    spots.forEach((sp, i) => floorU.uSp.value[i].set(sp.pos.x, 0, sp.pos.z, sp.k));
    throne.getObjectByName('ring0')!.rotation.z = t * .6; throne.getObjectByName('ring1')!.rotation.z = -t * .45;
    masks.update(t); faceSpears.update(); updLances(t); updShards(dt); fire.update(dt);
    cageGroup.rotation.y = Math.sin(t * .2) * .03;
  };
  return {
    root, cage, cross, throne, spear, dagger, spearFlame, floorU, skyU, spots, strings, masks, faceSpears, launchLances, burstShards, fire, update,
    warm(renderer, camera) {
      const saved: [THREE.Object3D, boolean][] = []; root.traverse(o => { saved.push([o, o.visible]); o.visible = true; });
      try { renderer.compile(root, camera); } catch { /* shaders still compile lazily */ }
      saved.forEach(([o, v]) => { o.visible = v; });
    },
    dispose() { disposables.forEach(d => { try { d.dispose(); } catch { /* already gone */ } }); dagger.parent?.remove(dagger); spear.parent?.remove(spear); },
  };
}
