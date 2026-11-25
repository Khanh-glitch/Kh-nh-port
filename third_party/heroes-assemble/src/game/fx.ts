import * as THREE from 'three';
import { NorseFX } from './vfx/norseFx';
import { NorseFX as NorseClassicFX } from './vfx/norseClassicFx';
import { arcBasis } from './rig';
import { CharVFX } from './charVfx';
import type { SlashFx, ProjKind } from './moves';
import type { PostFX } from './vfx/post';
import type { DuelLook } from './duelVisual';
import type { Weapon } from './hoalucModel';
import { hdr, rnd, NOISE, UV_VS, P_CUBE, P_STREAK, P_EMBER } from './vfx/primitives';
import { Remaster } from './vfx/remaster/remaster';
import { fxRandom, withFxRandom } from './vfx/fxRandom';
export { hdr, rnd, NOISE, UV_VS, P_CUBE, P_STREAK, P_EMBER } from './vfx/primitives';

// =====================================================================================
//  SANKEN VFX ENGINE v2 — HDR shader effects tuned for a 3D pixel-art renderer.
//  Everything writes HDR (>1) energy into the half-float target so the post bloom &
//  white-hot roll-off produce crisp, glowing, dithered pixel light.
// =====================================================================================

export interface FxTheme { id: string; core: number; main: number; accent: number; ink: number; spark: number; impact: number; electric: boolean; inky: boolean; void?: boolean; chakra?: boolean; psychic?: boolean; magma?: boolean; kinetic?: boolean; tech?: boolean; grade: number }
export const THEMES: Record<string, FxTheme> = {
  chienthan: { id: 'chienthan', core: 0xfff0d0, main: 0xff5a1a, accent: 0xffd060, ink: 0x1a0602, spark: 0xffc080, impact: 0xff7a30, electric: false, inky: false, grade: 0xffb070, kinetic: true },
  nuvuong: { id: 'nuvuong', core: 0xfff0f8, main: 0xff5fb0, accent: 0xffd86a, ink: 0x1a0616, spark: 0xffc8e4, impact: 0xff8cc8, electric: false, inky: false, grade: 0xffb0d8 },
  /** Kaito — Tam Kiếm Lưu: storm-blue lightning edge, gold sparks, crackling electricity */
  kaito: { id: 'kaito', core: 0xffffff, main: 0x58d8ff, accent: 0xffe066, ink: 0x0a1838, spark: 0xfff2b8, impact: 0x9fe8ff, electric: true, inky: false, grade: 0xb8e8ff },
  /** Mihawk — Yoru: black ink crescents rimmed with crimson light, ember-gold sparks */
  mihawk: { id: 'mihawk', core: 0xffe6ea, main: 0xff2448, accent: 0xffc030, ink: 0x0c0207, spark: 0xffb48a, impact: 0xff4060, electric: false, inky: true, grade: 0xffb0a0 },
  neutral: { id: 'neutral', core: 0xffffff, main: 0xffb060, accent: 0xffe0a0, ink: 0x1a0e08, spark: 0xffe0a0, impact: 0xffd090, electric: false, inky: false, grade: 0xffffff },
  hurt: { id: 'hurt', core: 0xffffff, main: 0xff4a4a, accent: 0xffa060, ink: 0x200404, spark: 0xffc0a0, impact: 0xff3030, electric: false, inky: false, grade: 0xffffff },
  transon: { id: 'transon', core: 0xfff8e6, main: 0x5fe6b4, accent: 0xffc24a, ink: 0x08221c, spark: 0xffe6a8, impact: 0xa8ffe0, electric: false, inky: false, grade: 0xd8ffee, kinetic: true },
  thienco: { id: 'thienco', core: 0xffffff, main: 0xb06cff, accent: 0x5ff2ff, ink: 0x120a2a, spark: 0xe8d4ff, impact: 0xd0a8ff, electric: false, inky: false, grade: 0xe0ccff, tech: true },
  imu: { id: 'imu', core: 0xfff0fa, main: 0xff3bb0, accent: 0xffe28a, ink: 0x05020a, spark: 0xffb0e0, impact: 0xff7ac8, electric: false, inky: true, grade: 0xffa0e0, void: true },
  naruto: { id: 'naruto', core: 0xffffff, main: 0xff8c1a, accent: 0x45d8ff, ink: 0x1c0d02, spark: 0xffe875, impact: 0xffb830, electric: true, inky: false, grade: 0xffe2a8 },
  huyenvan: { id: 'huyenvan', core: 0xffffff, main: 0xff62b8, accent: 0x8ffff0, ink: 0x1a0830, spark: 0xffd6f0, impact: 0xffb0e0, electric: false, inky: false, grade: 0xffd0ec, psychic: true },
  cuongnham: { id: 'cuongnham', core: 0xfff4c8, main: 0xff6a1a, accent: 0xffc23a, ink: 0x120804, spark: 0xffb060, impact: 0xff8a30, electric: false, inky: false, grade: 0xffa070, magma: true },
  bangvuc: { id: 'bangvuc', core: 0xf4fdff, main: 0x6fdcff, accent: 0xd8f6ff, ink: 0x041624, spark: 0xc8f4ff, impact: 0x9eeaff, electric: false, inky: false, grade: 0xbfe8ff },
  quangtoc: { id: 'quangtoc', core: 0xffffff, main: 0xffd23a, accent: 0xfff6c8, ink: 0x1c1400, spark: 0xffeb8a, impact: 0xffe066, electric: false, inky: false, grade: 0xfff0b8 },
  kagetsu: { id: 'kagetsu', core: 0xf4eaff, main: 0xb36bff, accent: 0xff7a3a, ink: 0x0b0516, spark: 0xe4c8ff, impact: 0xc58bff, electric: false, inky: true, grade: 0xd6b8ff },
  kagetsuBlood: { id: 'kagetsuBlood', core: 0xfff0f0, main: 0xff2f55, accent: 0xb36bff, ink: 0x160208, spark: 0xffb0c0, impact: 0xff5070, electric: false, inky: true, grade: 0xff9aa8 },
  bathien: { id: 'bathien', core: 0xffffff, main: 0x5f7cff, accent: 0xffb347, ink: 0x060a1e, spark: 0xcad4ff, impact: 0x8fa4ff, electric: false, inky: false, grade: 0xb8c4ff, kinetic: true },
  bathienCollapse: { id: 'bathienCollapse', core: 0xfff4dc, main: 0xffb347, accent: 0x5f7cff, ink: 0x120a02, spark: 0xffe0a8, impact: 0xffc877, electric: true, inky: false, grade: 0xffd9a8, kinetic: true },
  thietquyen: { id: 'thietquyen', core: 0xffffff, main: 0x6fb8ff, accent: 0xffffff, ink: 0x06101e, spark: 0xd8ecff, impact: 0xa8d4ff, electric: false, inky: false, grade: 0xd0e4ff, kinetic: true },
  thietquyenIron: { id: 'thietquyenIron', core: 0xffe8e8, main: 0xff2a2a, accent: 0x1a0606, ink: 0x0a0000, spark: 0xff9a8a, impact: 0xff4a3a, electric: true, inky: true, grade: 0xffb0a8, kinetic: true },
  kimquang: { id: 'kimquang', core: 0xfffbe8, main: 0xffc53a, accent: 0xfff2b0, ink: 0x1a1000, spark: 0xffe9a0, impact: 0xffd666, electric: false, inky: false, grade: 0xffe8b0, kinetic: true },
  kimquangAvatar: { id: 'kimquangAvatar', core: 0xffffff, main: 0xffd84a, accent: 0xff8a3a, ink: 0x201000, spark: 0xfff0c0, impact: 0xffe080, electric: true, inky: false, grade: 0xfff0c0, kinetic: true },
  vocuc: { id: 'vocuc', core: 0xffffff, main: 0x38e8ff, accent: 0xb85cff, ink: 0x040b1c, spark: 0xc8f8ff, impact: 0x7cf0ff, electric: true, inky: false, grade: 0xb8ebff, psychic: true },
  tramvuong: { id: 'tramvuong', core: 0xfff0e6, main: 0xff3b22, accent: 0xffa24a, ink: 0x0a0204, spark: 0xffc8a0, impact: 0xff6a4a, electric: false, inky: true, grade: 0xffa890, magma: true },
  sasuke: { id: 'sasuke', core: 0xf4f9ff, main: 0x45a8ff, accent: 0xb458ff, ink: 0x06020d, spark: 0x9be2ff, impact: 0x7bc8ff, electric: true, inky: false, grade: 0xaabaff },
  garou: { id: 'garou', core: 0xffffff, main: 0x2ce8ff, accent: 0x80ffdf, ink: 0x071822, spark: 0xc2ffff, impact: 0x6af2ff, electric: false, inky: false, grade: 0xb4f6ff },
  garouEvo: { id: 'garouEvo', core: 0xfff5dc, main: 0xff2e58, accent: 0x38ecff, ink: 0x100208, spark: 0xffca68, impact: 0xff4d6d, electric: true, inky: true, grade: 0xffb6a8 },
  linhhau: { id: 'linhhau', core: 0xffffff, main: 0xffcb3b, accent: 0x2ee6a8, ink: 0x201202, spark: 0xfff0a0, impact: 0xffe066, electric: true, inky: false, grade: 0xffe9a8 },
  hoaluc: { id: 'hoaluc', core: 0xfff4dc, main: 0xffb02e, accent: 0xff5a1a, ink: 0x0b0b0e, spark: 0xffd98a, impact: 0xffc25a, electric: false, inky: false, grade: 0xffd9a0, kinetic: true },
  thachhoc: { id: 'thachhoc', core: 0xf4fffb, main: 0x3fe0c0, accent: 0xffb35a, ink: 0x04201c, spark: 0xbafff0, impact: 0x7ff5dc, electric: true, inky: false, grade: 0xbdfff0, tech: true },
  quanvu: { id: 'quanvu', core: 0xeafff6, main: 0x2dffb0, accent: 0xffe08a, ink: 0x02140e, spark: 0xc8ffe8, impact: 0x6dffc8, electric: false, inky: true, grade: 0xb8ffe0, kinetic: true },
  missile: { id: 'missile', core: 0xfff4d6, main: 0xff6a2a, accent: 0xffd36a, ink: 0x1a0a05, spark: 0xffc890, impact: 0xff7a3a, electric: false, inky: false, grade: 0xffd8b0, kinetic: true },
  odin: { id: 'odin', core: 0xffffff, main: 0x5fd4ff, accent: 0xffd86b, ink: 0x0a1020, spark: 0xd8f4ff, impact: 0x7fe6ff, electric: false, inky: false, psychic: true, grade: 0xc8eeff },
  loki: { id: 'loki', core: 0xf0fff8, main: 0x2ef296, accent: 0xffd24a, ink: 0x051810, spark: 0xa8ffd8, impact: 0x58ffae, electric: false, inky: true, grade: 0xb8ffe0 },
  thor: { id: 'thor', core: 0xffffff, main: 0x38b6ff, accent: 0xffd860, ink: 0x041226, spark: 0xc8f4ff, impact: 0x70d6ff, electric: true, inky: false, kinetic: true, grade: 0xb8e8ff },
  shiva: { id: 'shiva', core: 0xfff0d0, main: 0xff6a1a, accent: 0xffd060, ink: 0x1a0602, spark: 0xffc080, impact: 0xff7a30, electric: false, inky: true, grade: 0xffa060, magma: true, kinetic: true },
  vishnu: { id: 'vishnu', core: 0xffffff, main: 0xffc43a, accent: 0x6aa0ff, ink: 0x0a1030, spark: 0xfff2b0, impact: 0xffe080, electric: false, inky: false, grade: 0xffe8a8, chakra: true, kinetic: true },
  brahma: { id: 'brahma', core: 0xfffbe8, main: 0xffc84a, accent: 0xf08cc0, ink: 0x1a1004, spark: 0xfff0b8, impact: 0xffd878, electric: false, inky: false, grade: 0xffeab0, psychic: true },
  thorRage: { id: 'thorRage', core: 0xffffff, main: 0x62dcff, accent: 0xffe878, ink: 0x030e22, spark: 0xfff6b8, impact: 0xa8f0ff, electric: true, inky: false, kinetic: true, grade: 0xd8f4ff },
  lokiIllusion: { id: 'lokiIllusion', core: 0xfffce0, main: 0x6affb0, accent: 0xffdf6a, ink: 0x051c10, spark: 0xd8ffe8, impact: 0x8effc0, electric: true, inky: true, void: true, grade: 0xc8ffe0 },
};

export const UP = new THREE.Vector3(0, 1, 0);
export const ZV = new THREE.Vector3(0, 0, 1);
export const ADD = (color: number, opacity = 1, k = 1.6) => new THREE.MeshBasicMaterial({ color: hdr(color, k), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
export function randSphere(out: THREE.Vector3) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); return out.set(Math.cos(a) * s, u, Math.sin(a) * s); }

// ---------------------------------------------------------------- GLSL
const SLASH_FS = `
uniform vec3 uCol; uniform vec3 uCore; uniform vec3 uAcc; uniform float uReveal; uniform float uFade; uniform float uSeed; uniform float uTime; uniform float uPow; uniform float uInk; uniform float uStage; uniform float uVeil;
varying vec2 vUv;
${NOISE}
void main(){
  float s = vUv.x, v = vUv.y;
  float lead = uReveal - s;
  if (lead < 0.) discard;
  float tail = exp(-lead * 1.7);
  float n = vnoise(vec2(s*16. - uTime*5. + uSeed, v*3.));
  float n2 = vnoise(vec2(s*46. + uSeed*3., v*7. - uTime*3.));
  float dv = n*0.55 + (1. - s)*0.35 + v*0.25;
  float alive = step(uFade, dv);
  float burn = (1. - smoothstep(0., 0.09, dv - uFade)) * alive * step(0.001, uFade);
  if (uInk > 0.5) {
    float a = (0.3 + 0.7*pow(1. - v, 0.8)) * tail * alive * (0.7 + 0.3*n);
    if (a < 0.03) discard;
    gl_FragColor = vec4(uCol, min(1., a*0.9) * (1. - uStage*uVeil));
    return;
  }
  float edge = pow(1. - v, 8.);
  float head = 1. - smoothstep(0., 0.14, lead);
  float body = pow(1. - v, 1.7) * (0.45 + 0.55*n);
  float streak = smoothstep(0.62, 0.92, n2) * (1. - v);
  vec3 c = uCore * (edge*(2.6 + head*3.)) + uCol * (body*1.5 + streak*1.4 + head*0.8*(1.-v)) + uAcc * burn * 3.;
  c *= tail * alive * uPow * (1. - uStage*uVeil);
  gl_FragColor = vec4(c, 1.);
}`;

const RING_FS = `
uniform vec3 uCol; uniform float uA; uniform float uSeed; uniform float uTime; uniform float uStage; uniform float uVeil; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = vUv - .5; float d = length(q)*2.; float a = atan(q.y, q.x);
  float rim = smoothstep(0.84, 0.97, d) * (1. - smoothstep(0.97, 1.0, d));
  float inner = smoothstep(0.5, 1.0, d);
  float n = vnoise(vec2(a*5. + uSeed, uTime*4. + uSeed));
  vec3 c = uCol * (inner*inner*0.7*(0.45 + 0.9*n) + rim*2.4);
  gl_FragColor = vec4(c*uA*(1. - uStage*uVeil), 1.); }`;

const STAR_FS = `
uniform vec3 uCol; uniform vec3 uCore; uniform float uA; uniform float uSpikes; uniform float uRot; uniform float uStage; uniform float uVeil; varying vec2 vUv;
void main(){ vec2 q = (vUv - .5)*2.; float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x) + uRot;
  float sp = pow(abs(cos(a*uSpikes*.5)), 26.);
  float sp2 = pow(abs(sin(a*uSpikes*.5)), 90.);
  float fall = 1. - r;
  float spike = sp * pow(fall, 1.3) + sp2 * pow(max(0., 1. - r*1.7), 1.5) * 0.7;
  float core = pow(max(0., 1. - r*2.8), 2.);
  float halo = pow(fall, 3.)*0.3;
  vec3 c = uCore*(core*5. + spike*2.2) + uCol*(halo*2. + spike*1.4);
  gl_FragColor = vec4(c*uA*(1. - uStage*uVeil), 1.); }`;

const INK_FS = `
uniform vec3 uCol; uniform float uA; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = (vUv-.5)*2.; float r = length(q); float a = atan(q.y,q.x);
  float edge = 0.5 + 0.45*vnoise(vec2(a*2.6 + uSeed, uSeed));
  float hole = (1. - uA) * edge * 1.02;
  float alpha = step(r, edge) * step(hole, r) * 0.92;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uCol, alpha); }`;

const PILLAR_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; uniform float uSeed; uniform float uClarity; uniform float uStage; uniform float uVeil; varying vec2 vUv;
${NOISE}
void main(){ float n = vnoise(vec2(vUv.x*10. + uSeed, vUv.y*4. - uTime*6.)); float n2 = vnoise(vec2(vUv.x*24. + uSeed, vUv.y*10. - uTime*13.));
  float vfade = smoothstep(0., 0.06, vUv.y) * (1. - smoothstep(0.45, 1., vUv.y));
  float st = smoothstep(0.5, 0.85, n2);
  vec3 c = uCol*(0.4 + n*1.3) + vec3(1.)*st*1.8;
  gl_FragColor = vec4(c*vfade*uA*(1. - .66*uClarity)*(1. - uStage*uVeil), 1.); }`;

const TRAIL_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; uniform float uInk; varying vec2 vUv;
${NOISE}
void main(){ float age = vUv.x; float v = vUv.y;
  float fade = pow(max(0., 1. - age), 1.7);
  float n = vnoise(vec2(age*14. - uTime*10., v*4.));
  if (uInk > 0.5) { float a = fade * smoothstep(0.0, 0.75, v) * 0.6 * uA * (0.6 + 0.4*n); if (a < 0.03) discard; gl_FragColor = vec4(uCol, a); return; }
  float tip = pow(v, 6.) * (1. - smoothstep(0.35, 0.9, age));
  float body = smoothstep(0.0, 0.7, v) * (0.45 + 0.55*n);
  vec3 c = vec3(1.)*tip*3.2 + uCol*(body*1.5 + v*v*0.9);
  gl_FragColor = vec4(c*fade*uA, 1.); }`;

const POOL_VS = `attribute vec4 aCol; varying vec4 vCol; void main(){ vCol = aCol; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`;
const POOL_FS = `varying vec4 vCol; void main(){ if (vCol.a <= 0.) discard; gl_FragColor = vec4(vCol.rgb * vCol.a, 1.); }`;

// ---------------------------------------------------------------- particle pool
export interface SpawnOpts { kind?: number; hdr?: number; heat?: number }

export class Pool {
  mesh: THREE.InstancedMesh;
  activeSlots=new Set<number>();
  i = 0; additive: boolean;
  private overlayIndex = 0;
  p: Float32Array; v: Float32Array; r: Float32Array; col: Float32Array;
  life: Float32Array; max: Float32Array; size: Float32Array; grav: Float32Array; drag: Float32Array; heat: Float32Array; hk: Float32Array; kind: Float32Array; seed: Float32Array;
  aCol: THREE.InstancedBufferAttribute | null = null;
  m = new THREE.Matrix4(); q = new THREE.Quaternion(); e = new THREE.Euler(); s = new THREE.Vector3(); pv = new THREE.Vector3(); dv = new THREE.Vector3(); c = new THREE.Color();
  zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(scene: THREE.Object3D, readonly n: number, additive: boolean, private overlay?: { slots: number; emitting: () => boolean }) {
    this.additive = additive;
    // Independent legacy/Remaster ring buffers with one instanced draw.
    const capacity = n + (overlay?.slots ?? 0);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    let mat: THREE.Material;
    if (additive) {
      this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      this.aCol.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aCol', this.aCol);
      mat = new THREE.ShaderMaterial({ vertexShader: POOL_VS, fragmentShader: POOL_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    } else mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const f = () => new Float32Array(capacity);
    this.p = new Float32Array(capacity * 3); this.v = new Float32Array(capacity * 3); this.r = new Float32Array(capacity * 3); this.col = new Float32Array(capacity * 3);
    this.life = f(); this.max = f(); this.size = f(); this.grav = f(); this.drag = f(); this.heat = f(); this.hk = f(); this.kind = f(); this.seed = f();
    for (let k = 0; k < n; k++) { this.mesh.setMatrixAt(k, this.zero); if (!additive) this.mesh.setColorAt(k, this.c.set(0xffffff)); }
    this.mesh.count=0;this.mesh.visible=false;scene.add(this.mesh);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, grav = 0, drag = 0, o?: SpawnOpts) {
    if (!this.n) return;
    let k: number;
    if (this.overlay?.emitting()) {
      k = this.n + this.overlayIndex; this.overlayIndex = (this.overlayIndex + 1) % this.overlay.slots;
    } else {
      k = this.i; this.i = (this.i + 1) % this.n;
    }
    this.activeSlots.add(k);
    const j = k * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z;
    this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.r[j] = Math.random() * 6; this.r[j + 1] = Math.random() * 6; this.r[j + 2] = Math.random() * 6;
    this.life[k] = life; this.max[k] = life; this.size[k] = size; this.grav[k] = grav; this.drag[k] = drag;
    this.kind[k] = o?.kind ?? P_CUBE; this.hk[k] = o?.hdr ?? 1.7; this.heat[k] = o?.heat ?? 0.55; this.seed[k] = Math.random() * 100;
    this.c.set(color);
    this.col[j] = this.c.r; this.col[j + 1] = this.c.g; this.col[j + 2] = this.c.b;

  }
  clear() {
    this.activeSlots.clear(); this.i = this.overlayIndex = 0;
    this.mesh.count = 0; this.mesh.visible = false;
  }
  clearRemaster(t: number) {
    if (!this.overlay) return;
    let changed = false;
    for (const k of this.activeSlots) if (k >= this.n) { this.activeSlots.delete(k); changed = true; }
    this.overlayIndex = 0;
    if (changed) this.update(0, t);
  }
  /** radial impulse from an explosion */
  blast(x: number, y: number, z: number, R: number, power: number) {
    for (const k of this.activeSlots) {
      const j = k * 3;
      const dx = this.p[j] - x, dy = this.p[j + 1] - y, dz = this.p[j + 2] - z;
      const d = Math.hypot(dx, dy, dz);
      if (d > R || d < 0.01) continue;
      const f = power * (1 - d / R) / d;
      this.v[j] += dx * f; this.v[j + 1] += dy * f * 0.5 + power * 0.2 * (1 - d / R); this.v[j + 2] += dz * f;
    }
  }
  update(dt: number, t: number) {
    const a = this.aCol;let draw=0;
    for (const k of this.activeSlots) {
      this.life[k] -= dt;
      const j = k * 3;
      if (this.life[k] <= 0) { this.activeSlots.delete(k);continue; }
      const kind = this.kind[k];
      const dr = Math.max(0, 1 - this.drag[k] * dt);
      if (kind === P_EMBER) { const sd = this.seed[k]; this.v[j] += Math.sin(t * 5 + sd) * dt * 4; this.v[j + 2] += Math.cos(t * 4.3 + sd) * dt * 4; }
      this.v[j] *= dr; this.v[j + 1] = this.v[j + 1] * dr - this.grav[k] * dt; this.v[j + 2] *= dr;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      if (this.p[j + 1] < 0.03 && this.grav[k] > 0) { this.p[j + 1] = 0.03; this.v[j + 1] *= -0.35; this.v[j] *= 0.7; this.v[j + 2] *= 0.7; }
      const frac = this.life[k] / this.max[k];
      this.pv.set(this.p[j], this.p[j + 1], this.p[j + 2]);
      if (kind === P_STREAK) {
        this.dv.set(this.v[j], this.v[j + 1], this.v[j + 2]);
        const sp = this.dv.length();
        if (sp > 0.01) this.q.setFromUnitVectors(ZV, this.dv.multiplyScalar(1 / sp));
        const w = this.size[k] * 0.38 * Math.min(1, frac * 2 + 0.2);
        this.s.set(w, w, this.size[k] * (1.2 + sp * 0.075) * Math.min(1, frac * 1.5 + 0.15));
      } else {
        this.r[j] += dt * 8; this.r[j + 1] += dt * 6;
        const sc = this.size[k] * Math.min(1, frac * 1.6);
        this.e.set(this.r[j], this.r[j + 1], this.r[j + 2]);
        this.q.setFromEuler(this.e);
        this.s.set(sc, sc, sc);
      }
      this.m.compose(this.pv, this.q, this.s);
      this.mesh.setMatrixAt(draw, this.m);
      if(!a)this.mesh.setColorAt(draw,this.c.setRGB(this.col[j],this.col[j+1],this.col[j+2]));
      if (a) {
        const hot = Math.pow(frac, 2) * this.heat[k];
        let I = this.hk[k] * (0.25 + 0.75 * frac);
        if (kind === P_EMBER) I *= 0.65 + 0.35 * Math.sin(t * 28 + this.seed[k] * 7);
        a.setXYZW(draw, (this.col[j] + (1 - this.col[j]) * hot) * I, (this.col[j + 1] + (1 - this.col[j + 1]) * hot) * I, (this.col[j + 2] + (1 - this.col[j + 2]) * hot) * I, 1);
      }
      draw++;
    }
    this.mesh.count=draw;this.mesh.visible=draw>0;
    if(draw){this.mesh.instanceMatrix.clearUpdateRanges();this.mesh.instanceMatrix.addUpdateRange(0,draw*16);this.mesh.instanceMatrix.needsUpdate=true;
      if(a){a.clearUpdateRanges();a.addUpdateRange(0,draw*4);a.needsUpdate=true;}
      else if(this.mesh.instanceColor){this.mesh.instanceColor.clearUpdateRanges();this.mesh.instanceColor.addUpdateRange(0,draw*3);this.mesh.instanceColor.needsUpdate=true;}}

  }
}

// ---------------------------------------------------------------- sword trail (Catmull-Rom smoothed ribbon)
const sharedTime = { value: 0 };
function cr(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}
export class Trail {
  n = 14; sub = 3; m: number;
  mesh: THREE.Mesh; ink: THREE.Mesh | null = null;
  pos: Float32Array;
  base: THREE.Vector3[] = [];
  tip: THREE.Vector3[] = [];
  color: THREE.Color;
  mat: THREE.ShaderMaterial; inkMat: THREE.ShaderMaterial | null = null;
  alpha = 0;
  private bb = new THREE.Vector3();
  private sb: THREE.Vector3[] = []; private st: THREE.Vector3[] = [];
  constructor(scene: THREE.Scene, color: number, ink = false, inkCol = 0x0c0207) {
    this.color = new THREE.Color(color);
    this.m = (this.n - 1) * this.sub + 1;
    for (let i = 0; i < this.n; i++) { this.base.push(new THREE.Vector3()); this.tip.push(new THREE.Vector3()); }
    for (let i = 0; i < this.m; i++) { this.sb.push(new THREE.Vector3()); this.st.push(new THREE.Vector3()); }
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.m * 2 * 3);
    const uv = new Float32Array(this.m * 2 * 2);
    for (let i = 0; i < this.m; i++) { const a = i / (this.m - 1); uv.set([a, 0, a, 1], i * 4); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx: number[] = [];
    for (let i = 0; i < this.m - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: TRAIL_FS, uniforms: { uCol: { value: this.color.clone() }, uA: { value: 0 }, uTime: sharedTime, uInk: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    if (ink) {
      this.inkMat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: TRAIL_FS, uniforms: { uCol: { value: new THREE.Color(inkCol) }, uA: { value: 0 }, uTime: sharedTime, uInk: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      this.ink = new THREE.Mesh(g, this.inkMat);
      this.ink.frustumCulled = false;
      this.ink.renderOrder = 2;
      scene.add(this.ink);
    }
  }
  reset(b: THREE.Vector3, t: THREE.Vector3) { for (let i = 0; i < this.n; i++) { this.base[i].copy(b); this.tip[i].copy(t); } }
  push(b: THREE.Vector3, t: THREE.Vector3, active: boolean) {
    for (let i = this.n - 1; i > 0; i--) { this.base[i].copy(this.base[i - 1]); this.tip[i].copy(this.tip[i - 1]); }
    if (active) { this.base[0].copy(b); this.tip[0].copy(t); }
    else { this.base[0].copy(this.base[1]); this.tip[0].copy(this.tip[1]); for (let i = 1; i < this.n; i++) { this.base[i].lerp(this.base[0], 0.35); this.tip[i].lerp(this.tip[0], 0.35); } }
    this.alpha += ((active ? 1 : 0) - this.alpha) * (active ? 0.6 : 0.25);
    // smooth the sampled arc with Catmull-Rom so fast swings render as clean crescents
    const n = this.n, S = this.sub;
    let o = 0;
    for (let i = 0; i < n - 1; i++) {
      const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(n - 1, i + 2);
      for (let s = 0; s < S; s++) {
        const tt = s / S;
        const B = this.base, T = this.tip;
        this.sb[o].set(cr(B[i0].x, B[i].x, B[i2].x, B[i3].x, tt), cr(B[i0].y, B[i].y, B[i2].y, B[i3].y, tt), cr(B[i0].z, B[i].z, B[i2].z, B[i3].z, tt));
        this.st[o].set(cr(T[i0].x, T[i].x, T[i2].x, T[i3].x, tt), cr(T[i0].y, T[i].y, T[i2].y, T[i3].y, tt), cr(T[i0].z, T[i].z, T[i2].z, T[i3].z, tt));
        o++;
      }
    }
    this.sb[o].copy(this.base[n - 1]); this.st[o].copy(this.tip[n - 1]);
    for (let i = 0; i < this.m; i++) {
      const bb = this.bb.copy(this.sb[i]).lerp(this.st[i], this.ink ? 0.25 : 0.35);
      const tp = this.st[i];
      this.pos[i * 6] = bb.x; this.pos[i * 6 + 1] = bb.y; this.pos[i * 6 + 2] = bb.z;
      this.pos[i * 6 + 3] = tp.x; this.pos[i * 6 + 4] = tp.y; this.pos[i * 6 + 5] = tp.z;
    }
    this.mat.uniforms.uA.value = this.alpha;
    if (this.inkMat) this.inkMat.uniforms.uA.value = this.alpha;
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
  dispose(scene: THREE.Scene) {
    scene.remove(this.mesh);
    if (this.ink) scene.remove(this.ink);
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.inkMat?.dispose();
  }
}

export type StageVeil = readonly [material: THREE.Material, reduction: number];
interface Timed { veil?: readonly StageVeil[]; obj: THREE.Object3D; life: number; max: number; delay: number; upd?: (k: number, dt: number) => void; dispose?: boolean; bill?: boolean; remaster?: boolean }
interface FxLight { l: THREE.PointLight; peak: number; life: number; max: number; stageVeil: number; remaster?: boolean }

function streakTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 32;
  const x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 26; i++) {
    x.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.75})`;
    const y = Math.floor(Math.random() * 32);
    x.fillRect(Math.floor(Math.random() * 32), y, 6 + Math.floor(Math.random() * 14), 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** procedural pixel rune circle (sigils, ticks, hexagram) */
function runeTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, S, S);
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.imageSmoothingEnabled = false;
  const C = S / 2;
  const circ = (r: number, w: number) => { x.lineWidth = w; x.beginPath(); x.arc(C, C, r, 0, Math.PI * 2); x.stroke(); };
  circ(62, 2); circ(55, 1); circ(40, 2); circ(22, 1);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; const r0 = i % 4 ? 56 : 52; x.lineWidth = 1; x.beginPath(); x.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0); x.lineTo(C + Math.cos(a) * 61, C + Math.sin(a) * 61); x.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    const px = C + Math.cos(a) * 47.5, py = C + Math.sin(a) * 47.5;
    x.save(); x.translate(px, py); x.rotate(a + Math.PI / 2);
    for (let k = 0; k < 4; k++) if (Math.random() < 0.7) x.fillRect(-4 + Math.floor(Math.random() * 6), -4 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 3), 1 + Math.floor(Math.random() * 3));
    x.fillRect(-1, -5, 2, 10);
    x.restore();
  }
  x.lineWidth = 1.5;
  for (let t = 0; t < 2; t++) { x.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3) * Math.PI * 2 + t * Math.PI + Math.PI / 2; const px = C + Math.cos(a) * 40, py = C + Math.sin(a) * 40; if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  return tex;
}

export type WorldCutFx = { group: THREE.Group; ribbons: readonly THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] };

export class FX {
  private norseFx?: NorseFX;
  private norseClassicFx?: NorseClassicFX;
  get norseClassic() { return this.norseClassicFx ??= new NorseClassicFX(this, this.headless); }
  disposeTextures() { this.rm?.dispose(); this.streak.dispose(); this.rune.dispose(); this.norseClassicFx?.runeTex.dispose(); }
  get norse() { return this.norseFx ??= new NorseFX(this, this.headless); }
  scene: THREE.Scene;
  camera: THREE.Camera | null = null;
  post: PostFX | null = null;
  focus = new THREE.Vector3();
  ambientOn = true;
  glow: Pool; dust: Pool; motes: Pool;
  items: Timed[] = [];
  lights: FxLight[] = [];
  streak: THREE.Texture;
  rune: THREE.Texture;
  ringGeo = new THREE.RingGeometry(0.5, 1, 64, 1);
  planeGeo = new THREE.PlaneGeometry(1, 1);
  shared = new Set<THREE.BufferGeometry>();
  timeU = sharedTime;
  /** Shared exposure for generic energy columns. Only set by the view. */
  pillarClarity = { value: 0 };
  /** Extra exposure control for tagged Ultimate props; zero outside a take. */
  stageClarity = { value: 0 };
  private readonly noVeil = { value: 0 };
  private t = 0;
  private _v = new THREE.Vector3(); private _v2 = new THREE.Vector3(); private _q = new THREE.Quaternion();

  cvfx: CharVFX;
  readonly rm?: Remaster;
  private emittingRemaster = false;
  private readonly remasterRandom = fxRandom(0xe468a0bd);
  constructor(scene: THREE.Scene, private readonly headless = false) {
    this.scene = scene;
    this.streak = headless ? new THREE.Texture() : streakTexture();
    this.rune = headless ? new THREE.Texture() : runeTexture();
    this.cvfx = new CharVFX(this, headless);
    const overlay = (slots: number) => headless ? undefined : { slots, emitting: () => this.emittingRemaster };
    this.glow = new Pool(scene, headless ? 0 : 1600, true, overlay(1600));
    this.dust = new Pool(scene, headless ? 0 : 700, false, overlay(700));
    this.motes = new Pool(scene, headless ? 0 : 260, true);
    this.shared.add(this.ringGeo); this.shared.add(this.planeGeo);
    this.ambientOn = !headless;
    if (headless) return;
    this.rm = new Remaster(this);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 10, 2);
      l.position.set(0, -50, 0);
      scene.add(l);
      this.lights.push({ l, peak: 0, life: 0, max: 1, stageVeil: 0 });
    }
  }
  /** Opt in to replicating a specific visual. Offline FX are already in the scene. */
  duelVisual(_obj: THREE.Object3D, _look: DuelLook, _detail?: () => number) { /* authority hook */ }
  duelMuzzle(_at: THREE.Vector3, _dir: THREE.Vector3, _weapon: Weapon, _col: number) { /* authority hook */ }
  duelLaunch(_at: THREE.Vector3) { /* authority hook */ }

  /** Inherited emitters share the scene but only own their particles, timed
   * objects and post cues. No gameplay callback runs inside this scope. */
  emitRemaster<T>(emit: () => T): T {
    if (this.emittingRemaster) return emit();
    this.emittingRemaster = true;
    try { return withFxRandom(this.remasterRandom, () => this.post ? this.post.emitRemaster(emit) : emit()); }
    finally { this.emittingRemaster = false; }
  }

  /** Material accent on actual Dung Nham Cầu contacts, including misses. */
  magmaOrb(pos: THREE.Vector3, velocity: THREE.Vector3, size: number) { this.rm?.magmaOrb(pos, velocity, size); }

  private relayPanelOwner: number | undefined;
  /** Draw routing only: effects remain complete in their owner's live panel
   * and all return in the shared arena shot. Never changes emission/detail. */
  withRelayPanel<T>(owner: THREE.Object3D, fn: () => T): T {
    const previous = this.relayPanelOwner; this.relayPanelOwner = owner.id;
    try { return fn(); } finally { this.relayPanelOwner = previous; }
  }

  addTimed(obj: THREE.Object3D, life: number, upd?: (k: number, dt: number) => void, delay = 0, bill = false, veil?: readonly StageVeil[]) {
    if (this.relayPanelOwner !== undefined) obj.userData.relayPanelOwner = this.relayPanelOwner;
    this.scene.add(obj);
    if (delay > 0) obj.visible = false;
    if (bill && this.camera) obj.quaternion.copy(this.camera.quaternion);
    const item: Timed = { obj, life, max: life, upd, dispose: true, delay, bill, veil, remaster: this.emittingRemaster };
    this.items.push(item);
    upd?.(1, 0);
    return item;
  }
  expireTimed(obj: THREE.Object3D) {
    const item = this.items.find(it => it.obj === obj);
    if (!item) return;
    item.delay = item.life = 0;
    obj.visible = false;
  }
  mkMat(fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending) {
    return new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: fs, uniforms: { uTime: this.timeU, uStage: this.stageClarity, uVeil: this.noVeil, ...uniforms }, transparent: true, blending, depthWrite: false, side: THREE.DoubleSide });
  }

  // ================================================================ dynamic light
  light(pos: THREE.Vector3, col: number, peak: number, life = 0.25, dist = 10, stageVeil = 0) {
    let best: FxLight | undefined, bv = Infinity;
    for (const L of this.lights) {
      // Reuse the existing light budget. An accent must not evict an
      // authored light, while the base move may reclaim an accent's slot.
      if (this.emittingRemaster && !L.remaster && L.life > 0) continue;
      const v = L.life <= 0 ? -2 : L.remaster && !this.emittingRemaster ? -1 : L.peak * (L.life / L.max);
      if (v < bv) { bv = v; best = L; }
    }
    if (!best) return;
    best.l.position.copy(pos); best.l.color.set(col); best.l.distance = dist;
    best.peak = peak; best.life = life; best.max = life; best.stageVeil = stageVeil; best.l.intensity = peak; best.remaster = this.emittingRemaster;
  }

  // ================================================================ slashes
  private crescent(u: THREE.Vector3, v: THREE.Vector3, r: number, W: number, a0: number, a1: number, segs: number, prof: (s: number) => number, off = 0) {
    const posA: number[] = [], uvA: number[] = [], idx: number[] = [];
    const d = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const th = a0 + (a1 - a0) * s;
      const w = W * prof(s);
      d.copy(u).multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
      posA.push(d.x * r - off * u.x, d.y * r - off * u.y, d.z * r - off * u.z);
      posA.push(d.x * (r - w) - off * u.x, d.y * (r - w) - off * u.y, d.z * (r - w) - off * u.z);
      uvA.push(s, 0, s, 1);
      if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
    g.setIndex(idx);
    return g;
  }

  /** crescent slash arc aligned to swing plane. power 0..1.2 scales size, brightness and embellishments */
  slash(pos: THREE.Vector3, yaw: number, f: SlashFx, y = 1.3, scale = 1, o: { power?: number; theme?: FxTheme; delay?: number; stageVeil?: number } = {}) {
    const th = o.theme ?? THEMES.kaito;
    const P = o.power ?? 0.55;
    if (f.thrust) return this.thrust(pos, yaw, (f.r ?? 1.8) * scale, f.col ?? th.main, y, P, th);
    const [u, v] = arcBasis(f.roll, f.yaw || 0, f.pitch ?? 0.1);
    const segs = 32;
    const r = (f.r ?? 1.65) * scale;
    const W = 0.45 * (f.w ?? 1) * scale * (0.85 + P * 0.35);
    const a0 = (f.a0 * Math.PI) / 180, a1 = (f.a1 * Math.PI) / 180;
    const prof = (s: number) => Math.pow(s, 1.3) * Math.min(1, (1 - s) * 7 + 0.15);
    const col = new THREE.Color(f.col ?? th.main);
    const grp = new THREE.Group();
    const g = this.crescent(u, v, r, W, a0, a1, segs, prof);
    const seed = Math.random() * 50;
    const veil = { uStage: this.stageClarity, uVeil: { value: o.stageVeil ?? 0 } };
    const mat = this.mkMat(SLASH_FS, { ...veil, uCol: { value: col }, uCore: { value: new THREE.Color(th.core) }, uAcc: { value: new THREE.Color(th.accent) }, uReveal: { value: 0 }, uFade: { value: 0 }, uSeed: { value: seed }, uPow: { value: 0.8 + P * 0.7 }, uInk: { value: 0 } });
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 4;
    grp.add(mesh);
    const mats = [mat];
    if (th.inky) {
      const gi = this.crescent(u, v, r + 0.07, W * 1.4, a0, a1, segs, prof);
      const im = this.mkMat(SLASH_FS, { ...veil, uCol: { value: new THREE.Color(th.ink) }, uCore: { value: new THREE.Color(0) }, uAcc: { value: new THREE.Color(0) }, uReveal: { value: 0 }, uFade: { value: 0 }, uSeed: { value: seed }, uPow: { value: 1 }, uInk: { value: 1 } }, THREE.NormalBlending);
      const ink = new THREE.Mesh(gi, im);
      ink.renderOrder = 1;
      grp.add(ink);
      mats.push(im);
    }
    grp.position.set(pos.x, pos.y + y, pos.z);
    grp.rotation.y = yaw;
    const life = 0.24 + P * 0.14, revealT = 0.07 + (1 - P) * 0.02;
    this.addTimed(grp, life, (k) => {
      const age = (1 - k) * life;
      const x = Math.min(1, age / revealT);
      const rv = (1 - (1 - x) * (1 - x)) * 1.15;
      const fade = Math.max(0, (age - life * 0.35) / (life * 0.65)) * 1.05;
      for (const m of mats) { m.uniforms.uReveal.value = rv; m.uniforms.uFade.value = fade; }
      const s = 1 + (1 - k) * 0.12;
      grp.scale.set(s, s, s);
    }, o.delay ?? 0);
    if (o.delay) return;
    // ---- world-space embellishments along the arc ----
    const origin = this._v2.set(pos.x, pos.y + y, pos.z).clone();
    const q = this._q.setFromAxisAngle(UP, yaw).clone();
    const dirSign = Math.sign(a1 - a0) || 1;
    const arcPt = (s: number, out: THREE.Vector3, tan?: THREE.Vector3) => {
      const t = a0 + (a1 - a0) * s;
      out.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      if (tan) tan.copy(u).multiplyScalar(-Math.sin(t)).addScaledVector(v, Math.cos(t)).multiplyScalar(dirSign).applyQuaternion(q);
      return out.multiplyScalar(r).applyQuaternion(q).add(origin);
    };
    const p = new THREE.Vector3(), tn = new THREE.Vector3();
    const ns = Math.round(3 + P * 12);
    for (let i = 0; i < ns; i++) {
      arcPt(0.45 + Math.random() * 0.55, p, tn);
      const sp = 5 + P * 9 * Math.random();
      this.glow.spawn(p.x, p.y, p.z, tn.x * sp + rnd(-1, 1), tn.y * sp + rnd(0, 2), tn.z * sp + rnd(-1, 1), rnd(0.12, 0.28), rnd(0.05, 0.09), i % 3 ? col.getHex() : th.spark, 6, 4, { kind: P_STREAK, hdr: 2.4, heat: 0.8 });
    }
    if (th.electric && P >= 0.6) {
      for (let b = 0; b < (P >= 0.9 ? 2 : 1); b++) {
        const s0 = 0.3 + Math.random() * 0.4;
        this.bolt(arcPt(s0, new THREE.Vector3()), arcPt(Math.min(1, s0 + 0.3), new THREE.Vector3()), th.main, 0.12, 0.25, 0.035, false);
      }
    }
    if (th.inky && P >= 0.5) {
      for (let i = 0; i < 4 + P * 6; i++) {
        arcPt(0.5 + Math.random() * 0.5, p, tn);
        this.dust.spawn(p.x, p.y, p.z, tn.x * 6 + rnd(-1, 1), tn.y * 6 + rnd(0, 3), tn.z * 6 + rnd(-1, 1), rnd(0.35, 0.6), rnd(0.05, 0.1), Math.random() < 0.5 ? 0x14040a : 0x5a0a1a, 14, 2);
      }
    }
    this.rm?.swing(th, P, col.getHex(), arcPt, o.stageVeil ?? 0);
    if (P >= 0.9) this.slash(pos, yaw, { ...f, r: (f.r ?? 1.65) * 1.2, w: (f.w ?? 1) * 0.55 }, y, scale, { power: 0.42, theme: th, delay: 0.05, stageVeil: o.stageVeil });
  }

  /** spear of light for thrusts */
  thrust(pos: THREE.Vector3, yaw: number, len: number, col: number, y = 1.3, P = 0.6, th: FxTheme = THEMES.kaito) {
    const grp = new THREE.Group();
    const core = ADD(th.core, 1, 3.2), halo = ADD(col, 0.6, 2.2);
    const octa = new THREE.OctahedronGeometry(1, 0);
    const mc = new THREE.Mesh(octa, core), mh = new THREE.Mesh(octa, halo);
    mc.scale.set(0.1, 0.1, len); mh.scale.set(0.3, 0.3, len * 1.05);
    mc.position.z = mh.position.z = 0.6 + len * 0.5;
    grp.add(mh, mc);
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 2; i++) {
      const rm = this.mkMat(RING_FS, { uCol: { value: hdr(i ? col : th.core, 1) }, uA: { value: 1 }, uSeed: { value: Math.random() * 9 } });
      const ring = new THREE.Mesh(this.ringGeo, rm);
      ring.position.z = 0.6 + len * (i ? 0.55 : 1);
      grp.add(ring); rings.push(ring);
    }
    grp.position.set(pos.x, pos.y + y, pos.z);
    grp.rotation.y = yaw;
    this.addTimed(grp, 0.24, (k) => {
      core.opacity = k; halo.opacity = 0.6 * k;
      rings.forEach((rg, i) => { (rg.material as THREE.ShaderMaterial).uniforms.uA.value = k; rg.scale.setScalar(0.3 + (1 - k) * (1.3 - i * 0.4)); });
      mc.scale.x = mc.scale.y = 0.1 * k + 0.015; mh.scale.x = mh.scale.y = 0.3 * k + 0.03;
    });
    const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const tip = new THREE.Vector3(pos.x, pos.y + y, pos.z).addScaledVector(fw, 0.6 + len);
    for (let i = 0; i < 8 + P * 12; i++) {
      const sp = rnd(8, 16);
      this.glow.spawn(tip.x, tip.y, tip.z, fw.x * sp + rnd(-2, 2), rnd(-1.5, 2.5), fw.z * sp + rnd(-2, 2), rnd(0.1, 0.22), rnd(0.05, 0.08), i % 2 ? col : th.spark, 4, 5, { kind: P_STREAK, hdr: 2.6, heat: 0.9 });
    }
    this.star(tip, col, 0.8 + P, 0.1, 4, th.core);
    if (P >= 0.7) this.post?.shockAt(tip, 0.45, 0.6, 0.35);
  }

  // ================================================================ primitives
  ring(pos: THREE.Vector3, r: number, col = 0xffffff, life = 0.45, y = 0.08, vertical = false, stageVeil = 0) {
    const mat = this.mkMat(RING_FS, { uStage: this.stageClarity, uVeil: { value: stageVeil }, uCol: { value: hdr(col, 1) }, uA: { value: 1 }, uSeed: { value: Math.random() * 9 } });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pos.x, pos.y + y, pos.z);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 4;
    this.addTimed(mesh, life, (k) => {
      const s = r * (1 - k * k) + 0.2;
      mesh.scale.set(s, s, s);
      mat.uniforms.uA.value = Math.pow(k, 1.2);
    }, 0, vertical);
    if (!vertical && r >= 3 && pos.y + y < 0.6) {
      const n = Math.min(26, 8 + Math.round(r * 2));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.3, s = r * rnd(1.6, 2.4);
        this.dust.spawn(pos.x + Math.cos(a) * 0.4, 0.12, pos.z + Math.sin(a) * 0.4, Math.cos(a) * s, rnd(0.5, 1.6), Math.sin(a) * s, rnd(0.35, 0.6), rnd(0.12, 0.22), 0xcbb89a, 2, 3.2);
      }
    }
  }

  /** camera-facing star flare. spikes=2 makes an anime "cut line" */
  star(pos: THREE.Vector3, col: number, size: number, life = 0.14, spikes = 4, core = 0xffffff, rot = Math.random() * Math.PI, stageVeil = 0) {
    const mat = this.mkMat(STAR_FS, { uStage: this.stageClarity, uVeil: { value: stageVeil }, uCol: { value: hdr(col, 1) }, uCore: { value: new THREE.Color(core) }, uA: { value: 1 }, uSpikes: { value: spikes }, uRot: { value: rot } });
    const mesh = new THREE.Mesh(this.planeGeo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 6;
    this.addTimed(mesh, life, (k) => {
      const age = 1 - k;
      const sc = size * (age < 0.22 ? 0.35 + (age / 0.22) * 0.65 : 1 + (age - 0.22) * 0.35);
      mesh.scale.set(sc, sc, 1);
      mat.uniforms.uA.value = Math.pow(k, 0.7);
      mat.uniforms.uRot.value = rot + age * 0.25;
    }, 0, true);
  }

  screenAngle(pos: THREE.Vector3, dir: THREE.Vector3) {
    if (!this.camera) return Math.random() * Math.PI;
    const a = this._v.copy(pos).project(this.camera), ax = a.x, ay = a.y;
    const b = this._v.copy(pos).add(dir).project(this.camera);
    return Math.atan2(b.y - ay, b.x - ax);
  }

  inkBurst(pos: THREE.Vector3, size: number, col = 0x0c0207, life = 0.32) {
    const mat = this.mkMat(INK_FS, { uCol: { value: new THREE.Color(col) }, uA: { value: 1 }, uSeed: { value: Math.random() * 40 } }, THREE.NormalBlending);
    const mesh = new THREE.Mesh(this.planeGeo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 1;
    this.addTimed(mesh, life, (k) => {
      const age = 1 - k;
      const sc = size * (0.3 + (1 - Math.pow(1 - age, 3)) * 0.9);
      mesh.scale.set(sc, sc, 1);
      mat.uniforms.uA.value = Math.min(1, k * 1.25);
    }, 0, true);
  }

  // ================================================================ impacts
  /** the core hit-reaction effect. dir = push direction, power 0.2..1.4 */
  impact(pos: THREE.Vector3, dir: THREE.Vector3, power: number, theme: FxTheme = THEMES.kaito, stageVeil = 0, contact = 0) {
    const P = THREE.MathUtils.clamp(power, 0.2, 1.4), th = theme;
    const d = dir.clone().setY(0);
    if (d.lengthSq() < 1e-4) d.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    d.normalize(); d.y = 0.18; d.normalize();
    this.star(pos, th.main, 0.8 + P * 1.7, 0.09 + P * 0.08, th.inky ? 6 : 4, th.core, undefined, stageVeil);
    this.star(pos, th.accent, 1.6 + P * 2.4, 0.1 + P * 0.05, 2, th.core, this.screenAngle(pos, d) + Math.PI / 2 + rnd(-0.5, 0.5), stageVeil);
    const n = Math.round(6 + P * 24);
    const sv = this._v2;
    for (let i = 0; i < n; i++) {
      const s = rnd(6, 11 + P * 9);
      randSphere(sv).multiplyScalar(0.6).add(d).normalize();
      this.glow.spawn(pos.x, pos.y, pos.z, sv.x * s, sv.y * s + 1.5, sv.z * s, rnd(0.12, 0.3), rnd(0.05, 0.1), i % 3 ? th.spark : th.main, 14, 3, { kind: P_STREAK, hdr: 2.5, heat: 0.85 });
    }
    for (let i = 0; i < 2 + P * 5; i++) { randSphere(sv); this.glow.spawn(pos.x, pos.y, pos.z, sv.x * 4 - d.x * 3, Math.abs(sv.y) * 4, sv.z * 4 - d.z * 3, rnd(0.1, 0.2), 0.06, th.core, 10, 3, { kind: P_STREAK, hdr: 2 }); }
    if (P >= 0.5) for (let i = 0; i < 3 + P * 6; i++) { randSphere(sv).add(d).normalize(); const s = rnd(3, 7); this.glow.spawn(pos.x, pos.y, pos.z, sv.x * s, sv.y * s + 3, sv.z * s, rnd(0.4, 0.7), rnd(0.07, 0.12), th.accent, 16, 1.2, { hdr: 2, heat: 0.4 }); }
    if (P >= 0.45) this.ring(pos, 1.1 + P * 1.6, th.main, 0.16 + P * 0.1, 0, true, stageVeil);
    if (P >= 0.85) this.ring(pos, 2.2 + P * 2, th.core, 0.22 + P * 0.1, 0, true, stageVeil);
    this.light(pos, th.main, 4 + P * 18, 0.1 + P * 0.16, 6 + P * 6, stageVeil);
    if (th.electric && P >= 0.5) for (let i = 0; i < (P >= 0.9 ? 3 : 2); i++) this.bolt(pos, pos.clone().add(randSphere(new THREE.Vector3()).multiplyScalar(rnd(1, 1.8 + P))), th.main, 0.1, 0.4, 0.03, false);
    if (th.inky && P >= 0.5) {
      this.inkBurst(pos, 1.2 + P * 1.6, th.ink, 0.22 + P * 0.12);
      for (let i = 0; i < 4 + P * 8; i++) { randSphere(sv).add(d).normalize(); const s = rnd(4, 9); this.dust.spawn(pos.x, pos.y, pos.z, sv.x * s, sv.y * s + 2, sv.z * s, rnd(0.4, 0.8), rnd(0.05, 0.11), Math.random() < 0.6 ? 0x14040a : 0x7a0c22, 18, 1.5); }
    }

    if (th.void) {
      // IMPLOSION: matter is dragged *into* the wound — motes fall inward, black voxels pop, a vertical rift slit flickers open
      const n2 = Math.round(8 + P * 16);
      for (let i = 0; i < n2; i++) {
        randSphere(sv); const R = rnd(1.0, 1.8 + P), s = R / rnd(0.12, 0.2);
        this.glow.spawn(pos.x + sv.x * R, pos.y + sv.y * R, pos.z + sv.z * R, -sv.x * s, -sv.y * s, -sv.z * s, rnd(0.12, 0.2), rnd(0.05, 0.09), i % 2 ? th.main : th.accent, 0, 0, { kind: P_STREAK, hdr: 2.6, heat: 0.4 });
      }
      for (let i = 0; i < 4 + P * 8; i++) { randSphere(sv); const s = rnd(2, 5); this.dust.spawn(pos.x, pos.y, pos.z, sv.x * s, sv.y * s + 1, sv.z * s, rnd(0.5, 0.9), rnd(0.07, 0.15), 0x05020a, 6, 1.6); }
      this.star(pos, th.main, 1.4 + P * 2.2, 0.16 + P * 0.1, 2, th.accent, Math.PI / 2 + rnd(-0.12, 0.12));
      if (P >= 0.5) this.ring(pos, 1.6 + P * 1.4, th.main, 0.3, 0, true);
    }
    if (th.chakra) {
      // spiral shear: sparks leave the hit on a rotating spiral, plus a vertical spinning star
      const turns = 10 + Math.round(P * 14);
      for (let i = 0; i < turns; i++) {
        const a = (i / turns) * Math.PI * 4, s = 3 + (i / turns) * (5 + P * 6);
        this.glow.spawn(pos.x, pos.y, pos.z, Math.cos(a) * s * 0.8 + d.x * 4, 1.5 + Math.sin(a * 0.5) * 2, Math.sin(a) * s * 0.8 + d.z * 4, rnd(0.25, 0.45), rnd(0.05, 0.09), i % 2 ? th.main : th.accent, 6, 2.4, { kind: P_STREAK, hdr: 2.6, heat: 0.7 });
      }
      this.star(pos, th.accent, 1.2 + P * 2, 0.16, 8, th.core, Math.random() * 3, stageVeil);
      if (P >= 0.5) this.ring(pos, 1.2 + P * 1.8, th.accent, 0.24, 0, true, stageVeil);
    }

    if (th.psychic && P >= 0.4) {
      // force without flash: a flat ripple disc, chips of stone flung off, and a brief pinch of the surrounding space
      this.ring(pos, 1.0 + P * 1.8, th.accent, 0.22 + P * 0.1, 0, false);
      for (let i = 0; i < 3 + P * 6; i++) { randSphere(sv); this.dust.spawn(pos.x, pos.y, pos.z, sv.x * 4 + d.x * 3, Math.abs(sv.y) * 4 + 1.5, sv.z * 4 + d.z * 3, rnd(0.5, 0.9), rnd(0.07, 0.13), i % 2 ? 0x8a7590 : 0x4d4257, 16, 1.0); }
      this.post?.warpKey('hit' + Math.floor(Math.random() * 99), pos, 2, 1.1 + P, 0.6 * P, 0.16);
      if (P >= 0.7) this.pressureLines(pos, d, 8, th.accent, 0.6 + P * 0.5);
    }
    if (th.magma && P >= 0.35) {
      // molten splash: droplets on ballistic arcs, a roiling smoke column and an orange heat flash
      for (let i = 0; i < 4 + P * 10; i++) { randSphere(sv).add(d).normalize(); const s = rnd(3, 8); this.glow.spawn(pos.x, pos.y, pos.z, sv.x * s, Math.abs(sv.y) * s + 2.5, sv.z * s, rnd(0.5, 1.0), rnd(0.07, 0.14), i % 3 ? th.main : th.accent, 14, 0.5, { kind: P_EMBER, hdr: 2.4, heat: 0.7 }); }
      for (let i = 0; i < 2 + P * 4; i++) this.dust.spawn(pos.x + rnd(-0.3, 0.3), pos.y, pos.z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(1.2, 2.8), rnd(-1, 1), rnd(0.8, 1.4), rnd(0.18, 0.3), i % 2 ? 0x2a2224 : 0x4a3a34, -0.5, 1.0);
      if (pos.y < 2.6 && P >= 0.7) this.scorch(new THREE.Vector3(pos.x, 0, pos.z), 0.8 + P, th.main);
    }

    if (th.kinetic && P >= 0.45) {
      // concussive pressure: a flat horizontal shock disc + radial pressure lines + heavy ground dust
      this.pressureLines(pos, d, 6 + Math.round(P * 8), th.main, 0.5 + P * 0.9);
      this.ring(pos, 1.4 + P * 2.2, th.accent, 0.2 + P * 0.1, 0, false);
      if (P >= 0.7 && pos.y < 2.8) { this.dustPuff(new THREE.Vector3(pos.x, 0, pos.z), Math.round(6 + P * 8), 0xd8c8a8, 1.4 + P); this.crack(new THREE.Vector3(pos.x, 0, pos.z), 0.8 + P * 1.2, th.accent); }
    }
    if (th.tech && P >= 0.45) {
      // plasma scatter: hot violet embers that drift & flicker, plus a scorch glyph on the ground
      for (let i = 0; i < 4 + P * 8; i++) { randSphere(sv); this.glow.spawn(pos.x, pos.y, pos.z, sv.x * 3 + d.x * 2, Math.abs(sv.y) * 3 + 1, sv.z * 3 + d.z * 2, rnd(0.4, 0.8), rnd(0.05, 0.09), i % 2 ? th.main : th.accent, 3, 1.5, { kind: P_EMBER, hdr: 2.4, heat: 0.5 }); }
      this.bolt(pos, pos.clone().add(randSphere(new THREE.Vector3()).multiplyScalar(0.8 + P)), th.accent, 0.08, 0.3, 0.025, false);
      if (P >= 0.75 && pos.y < 2.8) this.scorch(new THREE.Vector3(pos.x, 0, pos.z), 0.7 + P, th.main);
    }
    if (P >= 0.8 && pos.y < 2.6) this.dustPuff(new THREE.Vector3(pos.x, 0, pos.z), Math.round(4 + P * 6), 0xcbb89a, 1 + P * 0.5);
    const post = this.post;
    if (post) {
      post.bloomBoost = Math.max(post.bloomBoost, P * 0.35);
      if (P >= 0.55) post.shockAt(pos, 0.3 + P * 0.55, 0.55 + P * 0.5, 0.32 + P * 0.2);
      if (P >= 0.7) post.punch(0.35 + P * 0.6, P >= 0.9 ? 0.5 + P * 0.5 : 0, pos, this.camera ?? undefined);
      if (P >= 1.05) post.impactFrame(0.06, th.impact);
    }
    this.rm?.hit(pos, dir, power, th, stageVeil, contact);
  }

  sparks(pos: THREE.Vector3, n: number, col = 0xffffff, speed = 9, size = 0.08) {
    const sv = this._v2;
    for (let i = 0; i < n; i++) {
      randSphere(sv); sv.y = Math.abs(sv.y) * 0.8 - 0.1;
      const s = speed * rnd(0.4, 1.2);
      this.glow.spawn(pos.x, pos.y, pos.z, sv.x * s, sv.y * s + 2, sv.z * s, rnd(0.18, 0.45), size * rnd(0.6, 1.4), col, 12, 3, { kind: P_STREAK, hdr: 2.3, heat: 0.8 });
    }
  }
  dustPuff(pos: THREE.Vector3, n = 6, col = 0xcbb89a, spread = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (1 + Math.random() * 2.5) * spread;
      this.dust.spawn(pos.x + Math.cos(a) * 0.2, 0.1, pos.z + Math.sin(a) * 0.2, Math.cos(a) * s, 0.8 + Math.random() * 1.5, Math.sin(a) * s, 0.4 + Math.random() * 0.45, 0.12 + Math.random() * 0.14, col, 2, 2.5);
    }
  }
  debris(pos: THREE.Vector3, n = 10, col = 0x6b5a48) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 5;
      this.dust.spawn(pos.x, 0.15, pos.z, Math.cos(a) * s, 4 + Math.random() * 6, Math.sin(a) * s, 0.8 + Math.random() * 0.6, 0.1 + Math.random() * 0.15, i % 4 ? col : 0x8a7a64, 22, 0.5);
    }
    for (let i = 0; i < n * 0.4; i++) { const a = Math.random() * Math.PI * 2; this.glow.spawn(pos.x, 0.1, pos.z, Math.cos(a) * 5, rnd(2, 6), Math.sin(a) * 5, rnd(0.2, 0.4), 0.06, 0xffc080, 10, 2, { kind: P_STREAK, hdr: 2 }); }
  }
  /** enemy defeat: voxel shatter + soul wisps + flash */
  burst(pos: THREE.Vector3, colors: number[], n = 30) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 2 + Math.random() * 5;
      this.dust.spawn(pos.x + (Math.random() - 0.5) * 0.5, pos.y + Math.random() * 1.6, pos.z + (Math.random() - 0.5) * 0.5, Math.cos(a) * s, 2 + Math.random() * 6, Math.sin(a) * s, 0.9 + Math.random() * 0.8, 0.09 + Math.random() * 0.12, colors[i % colors.length], 16, 0.6);
    }
    const c = pos.clone().setY(pos.y + 1);
    this.sparks(c, 18, 0xffffff, 9);
    this.star(c, 0xffe9a0, 2.6, 0.18, 8);
    this.ring(c, 2.5, 0xffe9a0, 0.3, 0, true);
    for (let i = 0; i < n * 0.6; i++) this.glow.spawn(pos.x + rnd(-0.5, 0.5), pos.y + rnd(0.2, 1.8), pos.z + rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(2, 4.5), rnd(-0.6, 0.6), rnd(0.8, 1.5), rnd(0.05, 0.1), i % 2 ? 0x9fe8ff : 0xfff0c0, -1, 1, { kind: P_EMBER, hdr: 2.2, heat: 0.3 });
    this.light(c, 0xffd8a0, 30, 0.3, 10);
  }
  aura(pos: THREE.Vector3, col: number, n = 2, h = 1.8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.45;
      this.glow.spawn(pos.x + Math.cos(a) * r, pos.y + Math.random() * h, pos.z + Math.sin(a) * r, 0, 2 + Math.random() * 2.5, 0, 0.4 + Math.random() * 0.35, 0.05 + Math.random() * 0.08, col, -1, 1, { kind: Math.random() < 0.5 ? P_EMBER : P_STREAK, hdr: 2.1, heat: 0.4 });
    }
  }
  /** energy converging into the body while charging */
  chargeIn(pos: THREE.Vector3, col: number, n = 2, R = 2.6) {
    const c = this._v.set(pos.x, pos.y + 1.1, pos.z).clone();
    const sv = this._v2;
    for (let i = 0; i < n; i++) {
      randSphere(sv); sv.y = Math.abs(sv.y) * 0.7;
      const rr = R * rnd(0.7, 1.1), life = rnd(0.22, 0.36);
      const px = c.x + sv.x * rr, py = c.y + sv.y * rr, pz = c.z + sv.z * rr;
      this.glow.spawn(px, py, pz, -sv.x * rr / life, -sv.y * rr / life, -sv.z * rr / life, life, rnd(0.05, 0.09), col, 0, 0, { kind: P_STREAK, hdr: 2.4, heat: 0.2 });
    }
  }

  tornado(getPos: () => THREE.Vector3, life: number) {
    const grp = new THREE.Group();
    const layers: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const tex = this.streak.clone();
      tex.needsUpdate = true;
      tex.repeat.set(2 + i, 1);
      const m = new THREE.MeshBasicMaterial({ map: tex, color: hdr(i === 1 ? 0x9fe8ff : 0xffffff, 1.7), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.4 + i * 0.6, 0.5 + i * 0.25, 3.6 + i * 1.2, 14, 1, true), m);
      mesh.position.y = 1.8 + i * 0.6;
      grp.add(mesh);
      layers.push(mesh);
    }
    this.addTimed(grp, life, (k, dt) => {
      const p = getPos();
      grp.position.set(p.x, 0, p.z);
      const fadeIn = Math.min(1, (1 - k) * life * 6);
      const fadeOut = Math.min(1, k * 5);
      layers.forEach((l, i) => {
        l.rotation.y += dt * (14 - i * 3) * (i % 2 ? -1 : 1);
        const mm = l.material as THREE.MeshBasicMaterial;
        mm.opacity = fadeIn * fadeOut * (0.85 - i * 0.2);
        mm.map!.offset.y += dt * 0.6;
      });
      if (dt > 0 && Math.random() < 0.9) {
        const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 2;
        this.dust.spawn(p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r, -Math.sin(a) * 8, 4 + Math.random() * 5, Math.cos(a) * 8, 0.6, 0.1, 0x9ba88a, 1, 1);
        const b = Math.random() * Math.PI * 2, rb = 1 + Math.random() * 1.6;
        this.glow.spawn(p.x + Math.cos(b) * rb, rnd(0.3, 4), p.z + Math.sin(b) * rb, -Math.sin(b) * 10, rnd(2, 5), Math.cos(b) * 10, 0.3, 0.06, 0x9fe8ff, 0, 1, { kind: P_STREAK, hdr: 2 });
      }
    });
  }

  ghost(root: THREE.Object3D, col = 0x5fd8ff, life = 0.3, opacity = 0.55) {
    const g = root.clone(true);
    const m = new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 1.4), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    const target = hdr(col, 1.25);
    const kill: THREE.Object3D[] = [];
    g.traverse((o) => {
      if (o.userData.noGhost) kill.push(o);
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { mesh.material = m; mesh.castShadow = false; }
    });
    kill.forEach((k) => k.parent?.remove(k));
    root.updateMatrixWorld(true);
    g.position.setFromMatrixPosition(root.matrixWorld);
    g.quaternion.setFromRotationMatrix(root.matrixWorld);
    this.scene.add(g);
    this.items.push({ obj: g, life, max: life, delay: 0, dispose: false, remaster: this.emittingRemaster, upd: (k) => { m.opacity = opacity * k * k; m.color.lerp(target, 0.35); } });
  }

  ribbon(pts: THREE.Vector3[], w: number) {
    const cam = this.camera?.position ?? new THREE.Vector3(0, 50, 0);
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const t = new THREE.Vector3(), vd = new THREE.Vector3(), sd = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      t.copy(b).sub(a).normalize();
      vd.copy(cam).sub(pts[i]).normalize();
      sd.crossVectors(t, vd).normalize().multiplyScalar(w * (i === 0 || i === pts.length - 1 ? 0.4 : 1));
      pos.push(pts[i].x + sd.x, pts[i].y + sd.y, pts[i].z + sd.z, pts[i].x - sd.x, pts[i].y - sd.y, pts[i].z - sd.z);
      const s = i / (pts.length - 1);
      uv.push(s, 0, s, 1);
      if (i < pts.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  /** forked lightning ribbon (camera-facing) */
  bolt(a: THREE.Vector3, b: THREE.Vector3, col = 0x9fe8ff, life = 0.18, jag = 0.5, width = 0.06, branches = true, stageVeil = 0) {
    const dist = a.distanceTo(b);
    const n = Math.max(4, Math.min(18, Math.round(4 + dist * 0.9)));
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
      pts.push(p);
    }
    const grp = new THREE.Group();
    const core = ADD(0xffffff, 1, 3.2), glowM = ADD(col, 0.6, 1.9);
    grp.add(new THREE.Mesh(this.ribbon(pts, width * 4), glowM));
    grp.add(new THREE.Mesh(this.ribbon(pts, width), core));
    if (branches && dist > 2) {
      for (let k = 0; k < 2; k++) {
        const s = pts[1 + Math.floor(Math.random() * (n - 2))];
        const end = s.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 0.2), rnd(-1, 1)).multiplyScalar(dist * 0.25));
        const bp: THREE.Vector3[] = [];
        for (let i = 0; i <= 4; i++) { const p = s.clone().lerp(end, i / 4); if (i > 0 && i < 4) p.add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(-0.5, 0.5)).multiplyScalar(jag * 0.6)); bp.push(p); }
        grp.add(new THREE.Mesh(this.ribbon(bp, width * 0.6), core));
        grp.add(new THREE.Mesh(this.ribbon(bp, width * 2.2), glowM));
      }
    }
    grp.children.forEach((c) => { c.renderOrder = 5; c.frustumCulled = false; });
    this.addTimed(grp, life, (k) => {
      const on = Math.random() > 0.22 || k > 0.75;
      core.opacity = on ? Math.min(1, k * 1.6) : 0.15;
      glowM.opacity = on ? 0.6 * k : 0.1;
    }, 0, false, stageVeil ? [[core, stageVeil * .83], [glowM, stageVeil]] : undefined);
  }
  lightning(pos: THREE.Vector3, h = 14, col = 0x9fe8ff, stageVeil = 0) {
    const top = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, h, (Math.random() - 0.5) * 3));
    for (let i = 0; i < 3; i++) this.bolt(top, pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)), i ? col : 0xffffff, 0.26, 1.4, i ? 0.06 : 0.1, i === 0, stageVeil);
    this.ring(pos, 3, col, 0.4);
    this.star(pos.clone().setY(pos.y + 0.3), col, 3, 0.16, 6);
    this.sparks(pos.clone().setY(pos.y + 0.2), 14, col, 9);
    this.crack(pos, 1.6, col);
    this.light(pos.clone().setY(pos.y + 2), col, 40, 0.3, 16);
  }

  /** branching ground fracture: molten glow that cools into a dark scar */
  crack(pos: THREE.Vector3, size = 2.5, col = 0xff7a2a) {
    const P: number[] = [], idx: number[] = [];
    const quad = (x0: number, z0: number, x1: number, z1: number, w: number) => {
      const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, px = (-dz / l) * w * 0.5, pz = (dx / l) * w * 0.5;
      const b = P.length / 3;
      P.push(x0 + px, 0, z0 + pz, x0 - px, 0, z0 - pz, x1 + px, 0, z1 + pz, x1 - px, 0, z1 - pz);
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    };
    const rays = 6 + Math.floor(Math.random() * 3);
    for (let i = 0; i < rays; i++) {
      let a = (i / rays) * Math.PI * 2 + Math.random() * 0.5;
      const L = size * rnd(0.5, 1.1);
      let x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15;
      const segs = 3;
      for (let s = 0; s < segs; s++) {
        a += rnd(-0.5, 0.5);
        const l = L / segs;
        const nx = x + Math.cos(a) * l, nz = z + Math.sin(a) * l;
        const w = 0.16 * (1 - s / segs) + 0.04;
        quad(x, z, nx, nz, w);
        if (s === 1 && Math.random() < 0.55) { const b = a + (Math.random() < 0.5 ? 0.8 : -0.8); quad(nx, nz, nx + Math.cos(b) * l * 0.7, nz + Math.sin(b) * l * 0.7, w * 0.6); }
        x = nx; z = nz;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(idx);
    const dark = new THREE.MeshBasicMaterial({ color: 0x140c08, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    const glowM = ADD(col, 1, 2.6);
    const grp = new THREE.Group();
    const md = new THREE.Mesh(g, dark), mg = new THREE.Mesh(g, glowM);
    md.position.y = 0.025; mg.position.y = 0.032; mg.scale.setScalar(0.96);
    grp.add(md, mg);
    grp.position.set(pos.x, 0, pos.z);
    grp.rotation.y = Math.random() * 6;
    this.addTimed(grp, 2.8, (k) => {
      dark.opacity = Math.min(0.85, k * 2);
      glowM.opacity = Math.pow(Math.max(0, (k - 0.6) / 0.4), 2);
    });
    for (let i = 0; i < 4 + size * 2; i++) { const a = Math.random() * 6.28, r = Math.random() * size; this.glow.spawn(pos.x + Math.cos(a) * r, 0.1, pos.z + Math.sin(a) * r, 0, rnd(1, 3), 0, rnd(0.5, 1), rnd(0.04, 0.07), col, -0.5, 1, { kind: P_EMBER, hdr: 2.2 }); }
  }

  /** vertical pillar of energy */
  pillar(pos: THREE.Vector3, col: number, life = 0.8, r = 1.2, h = 14, stageVeil = 0) {
    const grp = new THREE.Group();
    const veil = { uClarity: this.pillarClarity, uStage: this.stageClarity, uVeil: { value: stageVeil } };
    const m1 = this.mkMat(PILLAR_FS, { ...veil, uCol: { value: hdr(col, 1.2) }, uA: { value: 0 }, uSeed: { value: Math.random() * 9 } });
    const m2 = this.mkMat(PILLAR_FS, { ...veil, uCol: { value: hdr(0xffffff, 1.5) }, uA: { value: 0 }, uSeed: { value: Math.random() * 9 } });
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h, 22, 1, true), m1);
    const c2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.3, h, 12, 1, true), m2);
    c1.position.y = c2.position.y = h / 2;
    grp.add(c1, c2);
    grp.position.set(pos.x, pos.y, pos.z);
    this.addTimed(grp, life, (k, dt) => {
      const age = 1 - k;
      const a = Math.min(1, age * life * 10) * Math.min(1, k * 4);
      m1.uniforms.uA.value = a; m2.uniforms.uA.value = a;
      const s = age < 0.12 ? 1.8 - age / 0.12 * 0.8 : 1 - Math.max(0, (age - 0.7) / 0.3) * 0.7;
      c1.scale.set(s, 1, s); c2.scale.set(s, 1, s);
      c1.rotation.y += dt * 3; c2.rotation.y -= dt * 5;
    });
  }

  /** rotating ground sigil */
  runeCircle(getPos: () => THREE.Vector3, life: number, col: number, r = 3) {
    const grp = new THREE.Group();
    const mk = (s: number, k: number) => {
      const m = new THREE.MeshBasicMaterial({ map: this.rune, color: hdr(col, k), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(this.planeGeo, m);
      mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(s);
      grp.add(mesh);
      return mesh;
    };
    const outer = mk(r * 2, 1.8), inner = mk(r * 1.15, 2.2);
    this.addTimed(grp, life, (k, dt) => {
      const p = getPos();
      grp.position.set(p.x, 0.05, p.z);
      const age = (1 - k) * life;
      const a = Math.min(1, age * 5) * Math.min(1, k * life * 4);
      (outer.material as THREE.MeshBasicMaterial).opacity = a;
      (inner.material as THREE.MeshBasicMaterial).opacity = a * 0.9;
      outer.rotation.z += dt * 0.9; inner.rotation.z -= dt * 1.8;
      const sc = Math.min(1, 0.3 + age * 3);
      grp.scale.set(sc, 1, sc);
    });
  }

  // ================================================================ composite moments
  perfectDodge(pos: THREE.Vector3, th: FxTheme = THEMES.kaito) {
    const c = pos.clone().setY(pos.y + 1.1);
    this.ring(pos, 4, th.main, 0.55, 0.12);
    this.ring(c, 3, th.core, 0.4, 0, true);
    this.star(c, th.main, 2.4, 0.18, 4);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; this.glow.spawn(c.x, c.y + rnd(-0.6, 0.6), c.z, Math.cos(a) * 7, 0, Math.sin(a) * 7, 0.35, 0.05, i % 2 ? th.main : th.core, 0, 3, { kind: P_STREAK, hdr: 2 }); }
    this.light(c, th.main, 18, 0.35, 9);
    this.post?.shockAt(c, 0.8, 1.5, 0.65);
    this.post?.punch(0.7);
  }
  clash(mid: THREE.Vector3, a: FxTheme, b: FxTheme) {
    this.star(mid, 0xffe9a0, 4.2, 0.22, 8);
    this.star(mid, a.main, 6, 0.16, 2, 0xffffff, 0.5);
    this.star(mid, b.main, 6, 0.16, 2, 0xffffff, -0.6);
    this.sparks(mid, 30, a.spark, 15); this.sparks(mid, 30, b.spark, 15); this.sparks(mid, 16, 0xffffff, 10, 0.1);
    this.ring(mid, 4.5, 0xffffff, 0.35, 0, true); this.ring(mid, 7, 0xffe066, 0.45, 0, true);
    this.ring(new THREE.Vector3(mid.x, 0, mid.z), 6, 0xffe066, 0.5);
    this.light(mid, 0xffe9a0, 45, 0.35, 16);
    if (a.electric || b.electric) for (let i = 0; i < 3; i++) this.bolt(mid, mid.clone().add(randSphere(new THREE.Vector3()).multiplyScalar(2.5)), 0x9fe8ff, 0.14, 0.5, 0.04, false);
    if (a.inky || b.inky) this.inkBurst(mid, 3.6, 0x0c0207, 0.3);
    const p = this.post;
    if (p) { p.shockAt(mid, 1.2, 1.6, 0.6); p.punch(1.2, 1.1, mid, this.camera ?? undefined); p.impactFrame(0.08, 0xffe9a0); p.bloomBoost = 0.6; }
  }
  /** lingering path of a blink / dash */
  dashLine(from: THREE.Vector3, to: THREE.Vector3, th: FxTheme = THEMES.kaito, y = 1.1) {
    const a = from.clone().setY(from.y + y), b = to.clone().setY(to.y + y);
    const d = b.clone().sub(a); const L = d.length();
    if (L < 0.5) return;
    d.divideScalar(L);
    const grp = new THREE.Group();
    const core = ADD(th.core, 1, 2.6), glowM = ADD(th.main, 0.5, 1.8);
    const pts = [a, a.clone().lerp(b, 0.5), b];
    grp.add(new THREE.Mesh(this.ribbon(pts, 0.25), glowM), new THREE.Mesh(this.ribbon(pts, 0.05), core));
    grp.children.forEach((c) => { c.renderOrder = 5; c.frustumCulled = false; });
    this.addTimed(grp, 0.3, (k) => { core.opacity = k * k; glowM.opacity = 0.5 * k; });
    for (let i = 0; i < Math.min(30, L * 3); i++) {
      const p = a.clone().lerp(b, Math.random());
      this.glow.spawn(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.8, 0.6), p.z + rnd(-0.3, 0.3), d.x * rnd(4, 9), rnd(-0.5, 0.5), d.z * rnd(4, 9), rnd(0.15, 0.3), rnd(0.04, 0.07), i % 2 ? th.main : th.core, 0, 4, { kind: P_STREAK, hdr: 2 });
    }
    if (th.electric) this.bolt(a, b, th.main, 0.16, 0.45, 0.04, false);
    if (th.inky) for (let i = 0; i < Math.min(18, L * 2); i++) { const p = a.clone().lerp(b, Math.random()); this.dust.spawn(p.x, p.y + rnd(-0.6, 0.4), p.z, rnd(-0.5, 0.5), rnd(0.5, 1.5), rnd(-0.5, 0.5), rnd(0.3, 0.55), rnd(0.12, 0.2), Math.random() < 0.7 ? 0x14040a : 0x5a0a1a, -0.5, 2); }
    this.dustPuff(from, 4, 0xcbb89a, 0.8);
  }
  windBurst(pos: THREE.Vector3, col = 0x9fe8ff) {
    this.ring(pos, 1.6, col, 0.3, 0.1);
    this.ring(pos.clone().setY(pos.y + 0.2), 1.4, 0xffffff, 0.25, 0, true);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; this.glow.spawn(pos.x, pos.y + 0.2, pos.z, Math.cos(a) * 6, -3, Math.sin(a) * 6, 0.25, 0.05, col, 0, 3, { kind: P_STREAK, hdr: 1.8 }); }
  }
  landing(pos: THREE.Vector3, power = 0.5) {
    this.dustPuff(pos, Math.round(6 + power * 8), 0xcbb89a, 1 + power);
    if (power > 0.6) this.ring(pos, 2 + power * 2, 0xfff0d0, 0.3);
  }

  /** Mihawk's world-cutting slash: a luminous wall of crimson light wrapped in black Yoru haze */
  worldCut(pos: THREE.Vector3, yaw: number, len = 44, col = 0xff2a4a, stageVeil: boolean | number = false): WorldCutFx | void {
    const grp = new THREE.Group();
    const core = ADD(0xffffff, 1, 4), halo = ADD(col, 0.6, 2.2), outer = ADD(col, 0.25, 1.4);
    const ink = new THREE.MeshBasicMaterial({ color: 0x0c0207, transparent: true, opacity: 0.6, depthWrite: false });
    const mi = new THREE.Mesh(new THREE.BoxGeometry(2.4, 16, len), ink);
    const mo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 16, len), outer);
    const mh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 15, len), halo);
    const mc = new THREE.Mesh(new THREE.BoxGeometry(0.16, 15, len), core);
    mi.renderOrder = 1; mo.renderOrder = 3; mh.renderOrder = 4; mc.renderOrder = 5;
    mi.position.y = mo.position.y = 7.5; mc.position.y = mh.position.y = 7;
    grp.add(mi, mo, mh, mc);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.0, len), new THREE.MeshBasicMaterial({ color: 0x0b0508, transparent: true, opacity: 0.9, depthWrite: false }));
    sc.rotation.x = -Math.PI / 2; sc.position.y = 0.03; grp.add(sc);
    const fis = new THREE.Mesh(new THREE.PlaneGeometry(0.35, len), ADD(col, 1, 3));
    fis.rotation.x = -Math.PI / 2; fis.position.y = 0.04; grp.add(fis);
    grp.position.set(pos.x, 0, pos.z);
    grp.rotation.y = yaw;
    const fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    this.addTimed(grp, 1.6, (k, dt) => {
      const age = (1 - k) * 1.6;
      const th = age < 0.1 ? age / 0.1 : Math.max(0, 1 - (age - 0.1) / 0.65);
      mc.scale.x = 0.2 + th * 0.9; mh.scale.x = 0.3 + th * 1.8; mo.scale.x = 0.5 + th * 1.5; mi.scale.x = 0.6 + th * 1.2;
      core.opacity = Math.min(1, th * 1.5); halo.opacity = th * 0.6; outer.opacity = th * 0.3; ink.opacity = th * 0.55;
      (sc.material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, k * 1.4);
      (fis.material as THREE.MeshBasicMaterial).opacity = Math.pow(k, 2.5);
      if (dt > 0) for (let i = 0; i < 3; i++) {
        const s = (Math.random() - 0.5) * len * 0.9;
        this.glow.spawn(pos.x + fw.x * s + rnd(-0.4, 0.4), 0.15, pos.z + fw.z * s + rnd(-0.4, 0.4), rnd(-0.6, 0.6), rnd(2, 5), rnd(-0.6, 0.6), rnd(0.6, 1.2), rnd(0.05, 0.09), Math.random() < 0.7 ? col : 0xffc030, -0.5, 1, { kind: P_EMBER, hdr: 2.3 * k + 0.3 });
      }
    }, 0, false, typeof stageVeil === 'number' ? [[core, stageVeil], [halo, stageVeil], [outer, stageVeil], [ink, stageVeil]]
      : stageVeil ? [[core, .55], [halo, .75], [outer, .81], [ink, .49]] : undefined);
    for (let i = 0; i < 70; i++) {
      const s = (Math.random() - 0.5) * len * 0.9;
      const px = pos.x + fw.x * s, pz = pos.z + fw.z * s;
      this.glow.spawn(px, 0.2, pz, (Math.random() - 0.5) * 3, 6 + Math.random() * 12, (Math.random() - 0.5) * 3, 0.6 + Math.random() * 0.6, 0.14, i % 3 ? col : 0xffffff, -6, 1, { kind: P_STREAK, hdr: 2.6 });
      if (i % 2) this.dust.spawn(px, 0.2, pz, rnd(-4, 4), rnd(4, 11), rnd(-4, 4), rnd(0.9, 1.5), rnd(0.12, 0.26), i % 4 ? 0x2a1a18 : 0x4a3a30, 22, 0.4);
    }
    for (let i = -1; i <= 1; i++) {
      const p = new THREE.Vector3(pos.x + fw.x * len * 0.3 * i, 2.5, pos.z + fw.z * len * 0.3 * i);
      this.light(p, col, 60, 0.9, 22, stageVeil === true ? .90 : stageVeil || 0);
      this.post?.shockAt(p, 1.1, 1.8, 0.8);
    }
    this.post?.punch(1.4, 1.2, pos.clone().setY(pos.y+2), this.camera ?? undefined);
    this.post?.impactFrame(0.1, 0xff4060);
    this.blast(pos, 24, 14);
    if (stageVeil) return { group: grp, ribbons: [mi, mo, mh, mc] };
  }

  /** big projectile crescent visual (animated shader) */
  pressureLines(pos: THREE.Vector3, dir: THREE.Vector3, n = 10, col = 0xffffff, len = 1.2) {
    const grp = new THREE.Group();
    const mat = ADD(col, 1, 2.4);
    const core = ADD(0xffffff, 1, 3);
    const rays: { m: THREE.Mesh; a: number; l: number; off: number }[] = [];
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const bias = Math.atan2(dir.x, dir.z);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2);
      const l = len * rnd(0.5, 1.2) * (1 + 0.6 * Math.max(0, Math.cos(a - bias)));
      const m = new THREE.Mesh(geo, i % 3 ? mat : core);
      grp.add(m);
      rays.push({ m, a, l, off: rnd(0.2, 0.5) });
    }
    grp.position.copy(pos);
    this.addTimed(grp, 0.16, (k) => {
      const age = 1 - k;
      for (const r of rays) {
        const reach = r.off + r.l * Math.min(1, age * 2.5);
        const start = r.off + r.l * Math.max(0, age * 2.5 - 1) * 1.2;
        const L = Math.max(0.01, reach - start);
        r.m.position.set(Math.cos(r.a) * (start + L / 2), Math.sin(r.a) * (start + L / 2), 0);
        r.m.rotation.z = r.a;
        r.m.scale.set(L, 0.045 * k + 0.01, 0.045 * k + 0.01);
      }
      mat.opacity = k; core.opacity = k;
    }, 0, true);
  }

  scorch(pos: THREE.Vector3, size = 1.2, col = 0xb06cff) {
    const grp = new THREE.Group();
    const dark = new THREE.MeshBasicMaterial({ color: 0x0c0814, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    const glowM = ADD(col, 1, 2.2);
    const d = new THREE.Mesh(this.ringGeo, dark), gl = new THREE.Mesh(this.ringGeo, glowM);
    const spot = new THREE.Mesh(this.planeGeo, new THREE.MeshBasicMaterial({ color: 0x0c0814, transparent: true, opacity: 0.75, depthWrite: false }));
    d.rotation.x = gl.rotation.x = spot.rotation.x = -Math.PI / 2;
    d.position.y = 0.028; gl.position.y = 0.034; spot.position.y = 0.026;
    d.scale.setScalar(size); gl.scale.setScalar(size * 0.92); spot.scale.setScalar(size * 0.7);
    grp.add(spot, d, gl);
    grp.position.set(pos.x, 0, pos.z);
    this.addTimed(grp, 2.4, (k) => {
      dark.opacity = Math.min(0.8, k * 2.5); (spot.material as THREE.MeshBasicMaterial).opacity = Math.min(0.75, k * 2.5);
      glowM.opacity = Math.pow(Math.max(0, (k - 0.55) / 0.45), 1.6);
      const s = 1 + (1 - k) * 0.08; gl.scale.setScalar(size * 0.92 * s);
    });
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = Math.random() * size * 0.5; this.glow.spawn(pos.x + Math.cos(a) * r, 0.1, pos.z + Math.sin(a) * r, 0, rnd(0.8, 2), 0, rnd(0.5, 0.9), rnd(0.04, 0.06), col, -0.3, 1, { kind: P_EMBER, hdr: 2 }); }
  }

  sphereBurst(pos: THREE.Vector3, r: number, col: number, life = 0.3, k0 = 2.0, stageVeil = 0) {
    const mat = ADD(col, 0.8, k0);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat);
    m.position.copy(pos);
    m.renderOrder = 4;
    this.addTimed(m, life, (k) => { const s = r * (1 - k * k) + 0.1; m.scale.setScalar(s); mat.opacity = 0.8 * Math.pow(k, 1.4); },
      0, false, stageVeil ? [[mat, stageVeil]] : undefined);
  }

  smoke(pos: THREE.Vector3, n = 4, col = 0x6a6a78, up = 1.5, spread = 0.4) {
    for (let i = 0; i < n; i++) this.dust.spawn(pos.x + rnd(-spread, spread), pos.y + rnd(-spread, spread) * 0.5, pos.z + rnd(-spread, spread), rnd(-0.6, 0.6), up * rnd(0.6, 1.3), rnd(-0.6, 0.6), rnd(0.5, 0.9), rnd(0.1, 0.2), col, -0.3, 1.2);
  }

  projMesh(kind: ProjKind) {
    const custom = this.cvfx.buildProjMesh(kind);
    if (custom) return custom;
    const grp = new THREE.Group();
    const hawk = kind === 'hawk' || kind === 'hawkBig';
    const [u, v] = arcBasis(kind === 'giant' || kind === 'hawkBig' ? Math.PI / 2 : kind === 'hawk' ? 1.25 : 0.05, 0, 0);
    const r = kind === 'hawkBig' ? 3.9 : kind === 'hawk' ? 2.7 : kind === 'giant' ? 2.6 : kind === 'swallow' ? 0.9 : 1.6;
    const col = new THREE.Color(kind === 'swallow' ? 0x7fe6ff : hawk ? 0xff2448 : 0x9fe8ff);
    const prof = (s: number) => Math.sin(Math.PI * s);
    const W = r * (hawk ? 0.2 : 0.32);
    const g = this.crescent(u, v, r, W, -80 * Math.PI / 180, 80 * Math.PI / 180, 24, prof, r * 0.7);
    const seed = Math.random() * 40;
    const mat = this.mkMat(SLASH_FS, { uCol: { value: col }, uCore: { value: new THREE.Color(hawk ? 0xffe6ea : 0xffffff) }, uAcc: { value: new THREE.Color(hawk ? 0xffc030 : 0xffe066) }, uReveal: { value: 1.3 }, uFade: { value: 0 }, uSeed: { value: seed }, uPow: { value: 1.35 }, uInk: { value: 0 } });
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = 4;
    grp.add(m);
    if (hawk) {
      const gi = this.crescent(u, v, r + 0.12, W * 1.5, -84 * Math.PI / 180, 84 * Math.PI / 180, 24, prof, r * 0.7);
      const im = this.mkMat(SLASH_FS, { uCol: { value: new THREE.Color(0x0c0207) }, uCore: { value: new THREE.Color(0) }, uAcc: { value: new THREE.Color(0) }, uReveal: { value: 1.3 }, uFade: { value: 0 }, uSeed: { value: seed }, uPow: { value: 1 }, uInk: { value: 1 } }, THREE.NormalBlending);
      const ink = new THREE.Mesh(gi, im);
      ink.renderOrder = 1;
      grp.add(ink);
    }
    this.scene.add(grp);
    return grp;
  }
  /** projectile trail emission (called per frame by the game) */
  projTrail(pos: THREE.Vector3, dir: THREE.Vector3, kind: string, big: boolean, mesh?: THREE.Object3D, dt = 0.016) {
    if (mesh && this.cvfx.emitProjTrail(mesh, pos, dir, kind, dt)) return;
    const hk = kind === 'hawk' || kind === 'hawkBig';
    const col = hk ? (Math.random() < 0.5 ? 0xff2448 : 0xffc0a0) : (Math.random() < 0.5 ? 0x7fe6ff : 0xffffff);
    const y = pos.y + (big ? rnd(0, 3.5) : rnd(-0.4, 0.4));
    const lat = rnd(-1, 1) * (big ? 0.6 : 1.4);
    this.glow.spawn(pos.x - dir.z * lat, y, pos.z + dir.x * lat, -dir.x * rnd(3, 8), rnd(-0.5, 1), -dir.z * rnd(3, 8), rnd(0.2, 0.35), big ? 0.12 : 0.07, col, 0, 2, { kind: P_STREAK, hdr: 2.2 });
    if (hk && Math.random() < 0.5) this.dust.spawn(pos.x - dir.z * lat, y, pos.z + dir.x * lat, rnd(-0.5, 0.5), rnd(0.3, 1.2), rnd(-0.5, 0.5), rnd(0.3, 0.5), rnd(0.08, 0.16), 0x14040a, -0.5, 2);
  }
  /** projectile dissipation when it expires or is cut */
  dissipate(pos: THREE.Vector3, kind: string) {
    if (this.cvfx.dissipateProj(pos, kind)) return;
    const hk = kind === 'hawk' || kind === 'hawkBig';
    const col = hk ? 0xff2448 : 0x7fe6ff;
    this.sparks(pos, 14, col, 8);
    this.star(pos, col, 2, 0.14, hk ? 6 : 4);
    if (hk) this.inkBurst(pos, 2, 0x0c0207, 0.25);
  }

  /** explosion pushes ambient motes */
  blast(pos: THREE.Vector3, R: number, power: number) {
    this.motes.blast(pos.x, pos.y + 1, pos.z, R, power);
    this.glow.blast(pos.x, pos.y + 1, pos.z, R * 0.5, power * 0.3);
  }

  removeObj(o: THREE.Object3D, disposeGeometry = true) {
    o.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
    o.traverse((c) => {
      if (c instanceof THREE.InstancedMesh) c.dispose();
      if (c instanceof THREE.Sprite) { materials.add(c.material); return; }
      const m = c as THREE.Mesh;
      if (!m.isMesh && !(c as THREE.Line).isLine && !(c as THREE.Points).isPoints) return;
      if (disposeGeometry && !this.shared.has(m.geometry)) geometries.add(m.geometry);
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materials.add(mat);
    });
    geometries.forEach(geo => geo.dispose());
    materials.forEach(mat => mat.dispose());
  }
  clearRemaster() {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (!item.remaster) continue;
      this.removeObj(item.obj, item.dispose !== false); this.items.splice(i, 1);
    }
    this.glow.clearRemaster(this.t); this.dust.clearRemaster(this.t);
    for (const light of this.lights) if (light.remaster) { light.life = 0; light.l.intensity = 0; light.remaster = false; }
    this.post?.clearRemaster();
  }
  clearTransient() {
    this.rm?.reset();
    for (const item of this.items) this.removeObj(item.obj, item.dispose !== false);
    this.items.length = 0;
    for (const pool of [this.glow, this.dust, this.motes]) pool.clear();
    for (const light of this.lights) { light.life = 0; light.l.intensity = 0; light.remaster = false; }
    this.post?.clearRemaster();
  }

  // ================================================================ ambient world motion
  private ambient(dt: number) {
    if (!this.ambientOn || dt <= 0) return;
    const f = this.focus;
    const rate = 32 * dt;
    const cnt = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 14;
      const warm = Math.random();
      this.motes.spawn(f.x + Math.cos(a) * r, rnd(0.2, 5.5), f.z + Math.sin(a) * r, rnd(-0.3, 0.5), rnd(-0.05, 0.25), rnd(-0.3, 0.3), rnd(3, 6), rnd(0.03, 0.055), warm < 0.55 ? 0xffd9a0 : warm < 0.85 ? 0xffb070 : 0xbfe8ff, 0, 0.3, { kind: P_EMBER, hdr: 1.25, heat: 0.15 });
    }
    if (Math.random() < dt * 3.5) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 12;
      const sp = rnd(10, 16);
      this.motes.spawn(f.x + Math.cos(a) * r - 6, rnd(0.25, 3), f.z + Math.sin(a) * r - 2, sp, 0, sp * 0.3, rnd(0.5, 0.9), rnd(0.06, 0.1), 0xffffff, 0, 0, { kind: P_STREAK, hdr: 0.5, heat: 0 });
    }
  }

  update(dt: number) {
    this.t += dt;
    this.timeU.value = this.t;
    this.rm?.update(dt);
    this.ambient(dt);
    this.glow.update(dt, this.t);
    this.dust.update(dt, this.t);
    this.motes.update(dt, this.t);
    for (const L of this.lights) {
      if (L.life <= 0) { L.l.intensity = 0; continue; }
      L.life -= dt;
      const k = Math.max(0, L.life / L.max);
      L.l.intensity = L.peak * k * k;
    }
    const camQ = this.camera?.quaternion;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.delay > 0) { it.delay -= dt; if (it.delay <= 0) it.obj.visible = true; else continue; }
      it.life -= dt;
      if (it.life <= 0) {
        this.removeObj(it.obj, it.dispose !== false);
        this.items.splice(i, 1);
        continue;
      }
      if (it.bill && camQ) it.obj.quaternion.copy(camQ);
      if (it.upd) {
        const { upd, life, max } = it;
        if (it.remaster) this.emitRemaster(() => upd(life / max, dt));
        else upd(life / max, dt);
      }
    }
  }
}
