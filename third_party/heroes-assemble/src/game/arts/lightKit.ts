import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';
import { P_STREAK, P_CUBE } from '../fx';

/**
 * LIGHT KIT — razor-edged photon VFX for Borsolino's Ultimate (BÁT XÍCH QUANG ẤN).
 *
 *  Every layer is an INSTANCED batch driven by one clock uniform, so a hundred lasers cost a single draw call:
 *   · beams  – camera-facing blades: white-hot hard core, lemon body, amber edge, banded halo, pointed tips,
 *              head races ahead at "light speed", width snaps thick on ignition then collapses to a knife.
 *   · stars  – eight-point anamorphic flares (4 long + 4 short razor spikes), optional prism dispersion.
 *   · domes  – gold hemispherical shells: banded fresnel rim, geodesic filaments, pixel-dissolve exit.
 *   · rings  – flat thermo-optical shock rings on the ground: hard front, banded heat trail, tick marks.
 *  Core intensity is HDR only inside the thin core, so the shared bloom pass lights the cores, not the screen.
 */
export const LK = { white: 0xfffbe8, lemon: 0xfff06a, gold: 0xffd23a, amber: 0xff8a1a };

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx+vec3(0.,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y); }
`;

// ------------------------------------------------------------------------------------------------ shaders
const BEAM_VS = /* glsl */`
attribute vec3 aA; attribute vec3 aB; attribute vec4 aP; attribute vec2 aG;
uniform float uNow;
varying vec2 vUv; varying vec4 vP; varying float vK; varying float vS; varying float vSeed;
void main(){
  float age = uNow - aP.y; float life = aP.z; vK = age/life; vP = aP; vSeed = aG.y;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 axis = aB - aA; float len = length(axis); vec3 ax = axis/max(len,1e-4);
  float head = clamp(age/max(aG.x,1e-3), 0.0, 1.0);
  head = 1.0 - pow(1.0-head, 2.0);
  bool bolt = aP.w > 2.5 && aP.w < 3.5;
  float tail = bolt ? clamp((age-aG.x)/max(life-aG.x,1e-3), 0.0, 1.0) : 0.0;
  float u = uv.x; float v = uv.y*2.0-1.0;
  float s = mix(tail, head, u);
  vec3 base = aA + axis*s;
  vec3 toCam = cameraPosition - base; vec3 side = cross(ax, normalize(toCam));
  float sl = length(side); side = sl > 1e-4 ? side/sl : vec3(0.,1.,0.);
  float k = age/life;
  float w = aP.x * (1.0 + 1.8*exp(-age*26.0)) * (1.0 - smoothstep(0.30, 1.0, k));
  float tip = 1.0 - 0.92*smoothstep(0.86, 1.0, u);
  float rear = bolt ? 0.08 + 0.92*smoothstep(0.0, 0.55, u) : 1.0 - 0.55*smoothstep(0.1, 0.0, u);
  w *= tip * rear;
  vec3 wp = base + side * v * w;
  vUv = vec2(u, v); vS = s*len;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const BEAM_FS = /* glsl */`
uniform float uNow; varying vec2 vUv; varying vec4 vP; varying float vK; varying float vS; varying float vSeed;
${NOISE}
void main(){
  float d = abs(vUv.y); float kind = vP.w;
  float core = 1.0 - smoothstep(0.09, 0.15, d);
  float mid  = 1.0 - smoothstep(0.27, 0.34, d);
  float edge = 1.0 - smoothstep(0.58, 0.66, d);
  float halo = step(d, 0.9) * 0.10;
  float flow = 0.80 + 0.20*step(0.5, fract(vS*0.6 - uNow*28.0 + vSeed*7.0));
  vec3 amber = vec3(1.0,0.50,0.07), lemon = vec3(1.0,0.92,0.30);
  vec3 c = amber*(edge*0.7 + halo) + lemon*mid*1.55*flow + vec3(1.0,0.98,0.9)*core*3.4;
  float gain = 1.0;
  if (kind > 0.5 && kind < 1.5) gain = 0.55;
  else if (kind > 1.5 && kind < 2.5) { c = amber*(edge*1.4+halo*1.4) + lemon*mid*1.1 + vec3(1.0,0.95,0.8)*core*1.6; gain = 0.75 + 0.25*sin(uNow*24.0 + vS*0.8); }
  else if (kind > 3.5) {
    vec3 sp = hsv2rgb(vec3(fract(vSeed + vUv.x*0.35), 0.55, 1.0));
    c = sp*(mid*1.5 + edge*0.5) + vec3(1.0)*core*1.8; gain = 0.9*(1.0 - vUv.x*0.5);
  }
  float a = max(max(c.r,c.g),c.b); if (a < 0.03) discard;
  gl_FragColor = vec4(c*gain*(1.0 - smoothstep(0.75,1.0,vK)), 1.0);
}`;

const STAR_VS = /* glsl */`
attribute vec4 aS; attribute vec4 aQ; uniform float uNow;
varying vec2 vUv; varying float vK; varying float vKind; varying float vRot;
void main(){
  float age = uNow - aQ.y; float k = age/aQ.z; vK = k; vKind = aS.w;
  if (age < 0.0 || k > 1.0) { gl_Position = vec4(2.,2.,2.,1.); return; }
  float pop = k < 0.16 ? mix(0.15, 1.15, k/0.16) : mix(1.15, 0.0, pow((k-0.16)/0.84, 0.7));
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = aS.xyz + (right*position.x + up*position.y) * 2.0 * aQ.x * pop;
  vRot = aQ.w + age*0.5; vUv = uv*2.0-1.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const STAR_FS = /* glsl */`
varying vec2 vUv; varying float vK; varying float vKind; varying float vRot;
${NOISE}
float spikes(vec2 p, float rot){
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    float a = rot + float(i)*0.785398; vec2 e = vec2(cos(a), sin(a));
    float al = abs(dot(p, e)); float ac = abs(dot(p, vec2(-e.y, e.x)));
    float L = (i % 2 == 0) ? 1.0 : 0.5;
    float t = clamp(1.0 - al/L, 0.0, 1.0);
    float w = 0.05*t*t + 0.004;
    s += (1.0 - smoothstep(w*0.7, w, ac)) * step(al, L) * (0.35 + 0.65*pow(t, 0.7));
  }
  return s;
}
void main(){
  vec2 p = vUv; float r = length(p); if (r > 1.0) discard;
  vec3 sp;
  if (vKind > 1.5) sp = vec3(spikes(p, vRot - 0.022), spikes(p, vRot), spikes(p, vRot + 0.022)); else sp = vec3(spikes(p, vRot));
  float disc = 1.0 - smoothstep(0.07, 0.10, r);
  float ring = (1.0 - smoothstep(0.007, 0.016, abs(r - 0.34))) * (1.0 - smoothstep(0.3, 0.75, vK));
  float ring2 = (1.0 - smoothstep(0.005, 0.012, abs(r - 0.62))) * 0.5 * (1.0 - smoothstep(0.2, 0.6, vK));
  float halo = band(1.0 - r*2.2, 3.0) * 0.10;
  vec3 gold = vec3(1.0,0.80,0.22), white = vec3(1.0,0.98,0.88), amber = vec3(1.0,0.52,0.10);
  vec3 c = sp*mix(gold, white, 0.55)*1.9 + white*disc*3.4 + amber*ring*1.4 + gold*ring2 + amber*halo;
  if (vKind > 0.5 && vKind < 1.5) c *= vec3(1.0, 0.96, 0.8);
  float m = max(max(c.r,c.g),c.b); if (m < 0.03) discard;
  gl_FragColor = vec4(c, 1.0);
}`;

const DOME_VS = /* glsl */`
attribute vec3 aC; attribute vec4 aR; uniform float uNow;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vK;
void main(){
  float age = uNow - aR.y; float k = age/aR.z; vK = k;
  if (age < 0.0 || k > 1.0) { gl_Position = vec4(2.,2.,2.,1.); return; }
  float g = 1.0 - pow(1.0 - clamp(age/(aR.z*0.32), 0.0, 1.0), 3.0);
  vec3 wp = aC + position * aR.x * g;
  vN = normalize(position); vV = normalize(cameraPosition - wp); vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const DOME_FS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vK;
${NOISE}
void main(){
  float f = pow(1.0 - abs(dot(vN, vV)), 1.5);
  float mer = abs(fract(vUv.x*24.0) - 0.5), par = abs(fract(vUv.y*5.0) - 0.5);
  float lines = max(step(0.465, mer), step(0.46, par));
  float alive = 1.0 - vK;
  float b = band(f*0.95 + lines*0.3 + alive*0.12, 4.0);
  vec3 white = vec3(1.0,0.97,0.85), lemon = vec3(1.0,0.88,0.30), amber = vec3(1.0,0.48,0.07);
  vec3 c = mix(amber, lemon, smoothstep(0.15, 0.7, alive));
  c = mix(c, white, smoothstep(0.78, 1.0, alive) * (1.0 - f));
  if (h21(floor(vUv*vec2(192.0,64.0))) < smoothstep(0.5, 1.0, vK)) discard;
  float I = b*(0.06 + f*1.25) + lines*0.55*alive*(0.4 + f);
  gl_FragColor = vec4(c * I * 0.85, 1.0);
}`;

const RING_VS = /* glsl */`
attribute vec3 aC; attribute vec4 aR; uniform float uNow;
varying vec2 vP; varying float vK; varying float vTh;
void main(){
  float age = uNow - aR.y; float k = age/aR.z; vK = k; vTh = aR.w;
  if (age < 0.0 || k > 1.0) { gl_Position = vec4(2.,2.,2.,1.); return; }
  vP = position.xy * 2.0;
  vec3 wp = aC + vec3(position.x*2.0*aR.x*1.06, 0.07, -position.y*2.0*aR.x*1.06);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const RING_FS = /* glsl */`
varying vec2 vP; varying float vK; varying float vTh;
${NOISE}
void main(){
  vec2 p = floor(vP*70.0)/70.0; float r = length(p); if (r > 1.0) discard;
  float front = 1.0 - pow(1.0 - clamp(vK*1.15, 0.0, 1.0), 2.6);
  float d = front - r;
  if (d < 0.0) discard;
  float edge = 1.0 - smoothstep(0.0, vTh, d);
  float trail = step(0.55, fract(d*16.0)) * (1.0 - smoothstep(0.0, 0.3, d)) * 0.22;
  float ang = atan(p.y, p.x); float tick = step(0.4, fract(ang*10.186)) * step(d, 0.14) * 0.6;
  vec3 white = vec3(1.0,0.97,0.85), lemon = vec3(1.0,0.86,0.28), amber = vec3(1.0,0.46,0.06);
  float life = 1.0 - smoothstep(0.55, 1.0, vK);
  vec3 c = white*edge*2.4 + lemon*(edge*0.8 + tick) + amber*trail*1.1;
  gl_FragColor = vec4(c*life, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ batching
type Spec = [string, number];
class Batch {
  readonly geo = new THREE.InstancedBufferGeometry();
  readonly mesh: THREE.Mesh;
  private i = 0; private dirty = false;
  private attrs = new Map<string, THREE.InstancedBufferAttribute>();
  constructor(base: THREE.BufferGeometry, readonly cap: number, spec: Spec[], mat: THREE.ShaderMaterial, order: number) {
    this.geo.index = base.index;
    for (const k of ['position', 'uv', 'normal']) if (base.attributes[k]) this.geo.setAttribute(k, base.attributes[k]);
    for (const [name, size] of spec) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * size), size); a.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(name, a); this.attrs.set(name, a);
    }
    // dead slots start far in the past with ~0 life
    for (const [name, a] of this.attrs) if (name === 'aP' || name === 'aQ' || name === 'aR') for (let n = 0; n < cap; n++) a.setXYZW(n, 0, -1000, 0.01, 0);
    this.geo.instanceCount = cap;
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  push(v: Record<string, number[]>) {
    const n = this.i; this.i = (this.i + 1) % this.cap;
    for (const [name, vals] of Object.entries(v)) {
      const a = this.attrs.get(name)!; const s = a.itemSize;
      for (let j = 0; j < s; j++) (a.array as Float32Array)[n * s + j] = vals[j] ?? 0;
    }
    this.dirty = true;
  }
  flush() { if (!this.dirty) return; for (const a of this.attrs.values()) a.needsUpdate = true; this.dirty = false; }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export interface Mirror { group: THREE.Group; base: THREE.Vector3; born: number; kick: number; size: number; seed: number }

export class LightKit {
  readonly root = new THREE.Group();
  readonly now = { value: 0 };
  readonly mirrors: Mirror[] = [];
  readonly ready: boolean;
  private beams!: Batch; private stars!: Batch; private domes!: Batch; private rings!: Batch;
  private ticks: Array<(now: number, dt: number) => void> = [];
  private strikeN = 0;
  constructor(readonly g: Game) {
    this.ready = !g.headless;
    if (!this.ready) return;
    const mk = (vs: string, fs: string, side: THREE.Side = THREE.DoubleSide) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uNow: this.now }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side, fog: false });
    const strip = new THREE.PlaneGeometry(1, 1, 14, 1), quad = new THREE.PlaneGeometry(1, 1, 1, 1);
    const hemi = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    this.beams = new Batch(strip, 420, [['aA', 3], ['aB', 3], ['aP', 4], ['aG', 2]], mk(BEAM_VS, BEAM_FS), 8);
    this.stars = new Batch(quad, 240, [['aS', 4], ['aQ', 4]], mk(STAR_VS, STAR_FS), 10);
    this.domes = new Batch(hemi, 40, [['aC', 3], ['aR', 4]], mk(DOME_VS, DOME_FS, THREE.FrontSide), 7);
    this.rings = new Batch(quad, 60, [['aC', 3], ['aR', 4]], mk(RING_VS, RING_FS), 6);
    this.root.add(this.rings.mesh, this.domes.mesh, this.beams.mesh, this.stars.mesh);
  }
  /** frame driver — registered with ArtVFX.track so it obeys hitstop and is cleaned on K.O./round reset */
  step(dt: number) {
    this.now.value += dt;
    for (const t of this.ticks) t(this.now.value, dt);
    if (!this.ready) return;
    this.beams.flush(); this.stars.flush(); this.domes.flush(); this.rings.flush();
  }

  // ------------------------------------------------------------------ primitives
  /** razor laser. kind 0 laser · 1 guide hairline · 2 scribed ground line · 3 photon bolt (tail chases head) · 4 prism ray */
  beam(a: THREE.Vector3, b: THREE.Vector3, o: { w?: number; life?: number; grow?: number; delay?: number; kind?: number; seed?: number } = {}) {
    if (!this.ready) return;
    this.beams.push({ aA: [a.x, a.y, a.z], aB: [b.x, b.y, b.z], aP: [o.w ?? 0.12, this.now.value + (o.delay ?? 0), o.life ?? 0.25, o.kind ?? 0], aG: [o.grow ?? 0.04, o.seed ?? Math.random()] });
  }
  /** eight-point flare. kind 0 gold · 1 lemon-white · 2 prism dispersion */
  star(p: THREE.Vector3, size: number, life = 0.3, o: { delay?: number; kind?: number; rot?: number } = {}) {
    if (!this.ready) return;
    this.stars.push({ aS: [p.x, p.y, p.z, o.kind ?? 0], aQ: [size, this.now.value + (o.delay ?? 0), life, o.rot ?? Math.PI / 8 + rnd(-0.1, 0.1)] });
  }
  dome(c: THREE.Vector3, r: number, life = 0.5, delay = 0) {
    if (!this.ready) return;
    this.domes.push({ aC: [c.x, c.y, c.z], aR: [r, this.now.value + delay, life, 0] });
  }
  ring(c: THREE.Vector3, r: number, life = 0.6, o: { delay?: number; thick?: number } = {}) {
    if (!this.ready) return;
    this.rings.push({ aC: [c.x, Math.max(0, c.y), c.z], aR: [r, this.now.value + (o.delay ?? 0), life, o.thick ?? 0.07] });
  }
  /** fan of spectral hairlines refracted out of a prism point */
  prism(p: THREE.Vector3, dir: THREE.Vector3, n = 5, len = 7, life = 0.4, delay = 0) {
    if (!this.ready) return;
    const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5;
      const d = dir.clone().addScaledVector(side, t * 0.55).normalize();
      this.beam(p, p.clone().addScaledVector(d, len), { w: 0.045, life, grow: 0.03, delay, kind: 4, seed: 0.02 + (i / n) * 0.7 });
    }
  }

  // ------------------------------------------------------------------ particles (engine glow pool)
  /** photon sparks thrown from a point: hard streaks, HDR only in the head */
  sparks(p: THREE.Vector3, n: number, o: { speed?: [number, number]; up?: number; grav?: number; life?: [number, number]; dir?: THREE.Vector3; spread?: number } = {}) {
    const pool = this.g.fx.glow; const sp = o.speed ?? [6, 16], lf = o.life ?? [0.25, 0.6];
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rnd(-1, 1), rnd(-0.2, 1) + (o.up ?? 0.4), rnd(-1, 1));
      if (o.dir) v.multiplyScalar(o.spread ?? 0.5).addScaledVector(o.dir, 1.2);
      v.normalize().multiplyScalar(rnd(sp[0], sp[1]));
      pool.spawn(p.x, p.y, p.z, v.x, v.y, v.z, rnd(lf[0], lf[1]), rnd(0.07, 0.13), [0xffffff, LK.lemon, LK.gold, LK.amber][i % 4], o.grav ?? 9, 1.6, { kind: P_STREAK, hdr: 2.6, heat: 0.8 });
    }
  }
  /** photons that leave `from` and ARRIVE at `to` after `life` (drag-integrated, so landing is exact) */
  photon(from: THREE.Vector3, to: THREE.Vector3, life: number, size = 0.1, cube = false) {
    const d = 3.2, k = d / (1 - Math.exp(-d * life));
    const v = to.clone().sub(from).multiplyScalar(k);
    const col = [0xffffff, LK.lemon, LK.gold][Math.floor(Math.random() * 3)];
    this.g.fx.glow.spawn(from.x, from.y, from.z, v.x, v.y, v.z, life, size, col, 0, d, cube ? { kind: P_CUBE, hdr: 2.4, heat: 0.7 } : { kind: P_STREAK, hdr: 2.8, heat: 0.8 });
  }
  /** world AABBs of a fighter's visible limb boxes — sampling them gives the live silhouette */
  bodyBoxes(p: Player) {
    const out: THREE.Box3[] = [];
    p.root.updateMatrixWorld(true);
    p.root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.visible && m.geometry) { const b = new THREE.Box3().setFromObject(m); if (isFinite(b.min.x)) out.push(b); } });
    return out;
  }

  // ------------------------------------------------------------------ composite beats
  /** a laser lands: razor line from the mirror + star, mini dome, ring, photon sparks, scorch, shake */
  strike(from: THREE.Vector3, to: THREE.Vector3, o: { w?: number; power?: number; delay?: number; shake?: number } = {}) {
    const g = this.g, pw = o.power ?? 1, n = ++this.strikeN;
    this.beam(from, to, { w: o.w ?? 0.075, life: 0.13 + 0.05 * pw, grow: 0.022, delay: o.delay });
    this.beam(from, to, { w: 0.018, life: 0.24, grow: 0.018, kind: 1, delay: o.delay });
    const at = to.clone().setY(Math.max(0, to.y));
    this.star(at.clone().setY(at.y + 0.25), 1.3 + pw * 0.9, 0.24 + 0.04 * pw, { delay: o.delay, kind: pw > 1.2 ? 2 : 0 });
    if (n % 3 === 0) this.dome(at, 1.1 + pw * 0.7, 0.32, o.delay ?? 0);
    if (n % 2 === 0) this.ring(at, 2.2 + pw * 1.4, 0.4, { delay: o.delay, thick: 0.05 });
    this.sparks(at.clone().setY(at.y + 0.2), 5 + Math.round(pw * 4), { speed: [5, 14], up: 0.9, grav: 12 });
    g.world.tint(at.x, at.z, 1.1 + pw * 0.4, 0x2a1706, 0.6, 0.035);
    if (n % 3 === 1) g.fx.scorch(at, 1 + pw * 0.4, 0xffa020);
    if (n % 3 === 0) g.fx.light(at.clone().setY(at.y + 1), LK.gold, 7 + pw * 3, 0.14, 8);
    g.shake(o.shake ?? 0.05);
  }

  // ------------------------------------------------------------------ floating mirrors
  mirror(at: THREE.Vector3, hub: THREE.Vector3, focus: THREE.Vector3, size: number, delay = 0) {
    const grp = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0xfff7d8, emissive: 0xffc23a, emissiveIntensity: 0.3, metalness: 0.6, roughness: 0.25, flatShading: true }));
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.07, 4, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, 0.35) }));
    frame.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.6) }));
    gem.scale.set(1, 1.7, 1); gem.position.y = 0.25;
    grp.add(slab, frame, gem);
    const nrm = hub.clone().sub(at).normalize().add(focus.clone().sub(at).normalize()).normalize();
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
    grp.position.copy(at); grp.scale.setScalar(0.0001); grp.visible = false;
    this.root.add(grp);
    const m: Mirror = { group: grp, base: at.clone(), born: this.now.value + delay, kick: -9, size, seed: Math.random() * 6 };
    this.mirrors.push(m);
    return m;
  }
  mirrorTick() {
    this.ticks.push((now) => {
      for (const m of this.mirrors) {
        const a = now - m.born; if (a < 0) { m.group.visible = false; continue; }
        m.group.visible = true;
        const e = Math.min(1, a / 0.28), back = 1 + 2.1 * Math.pow(e - 1, 3) + 1.1 * Math.pow(e - 1, 2);
        const kick = Math.max(0, 1 - (now - m.kick) / 0.18);
        m.group.scale.setScalar(Math.max(0.0001, m.size * back * (1 + kick * 0.22)));
        m.group.position.copy(m.base); m.group.position.y += Math.sin(now * 1.7 + m.seed) * 0.18;
        m.group.children[2].rotation.y = now * 1.8 + m.seed;
        (m.group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.emissiveIntensity = 0.3 + kick * 1.5;
      }
    });
  }
  /** mirrors shatter into photon motes */
  shatterMirrors() {
    for (const m of this.mirrors) {
      if (!m.group.visible) continue;
      this.star(m.group.position, 3.4, 0.4, { kind: 2 });
      this.sparks(m.group.position, 10, { speed: [3, 9], up: 0.2, grav: 3, life: [0.5, 1.0] });
      m.group.visible = false; m.born = 1e9;
    }
  }
}
