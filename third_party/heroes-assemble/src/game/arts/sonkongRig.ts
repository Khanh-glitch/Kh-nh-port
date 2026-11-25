import * as THREE from 'three';
import type { Player } from '../player';
import { JI } from '../rig';

/**
 * Sonkong · R — procedural VFX toolkit.
 * Everything is a custom banded (3–5 step) shader so it sits inside the 3D pixel-art look:
 * faceted derivative normals, quantised ramps, HDR cores that feed the existing bloom pass.
 */
export const NZ = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UPV = V3(0, 1, 0);

type Uni = Record<string, THREE.IUniform>;
type TimeFx = { timeU: THREE.IUniform };
export function sm(vs: string, fs: string, uniforms: Uni, o: { add?: boolean; side?: THREE.Side; depth?: boolean; transparent?: boolean } = {}) {
  const add = o.add ?? false;
  return new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: NZ + fs, uniforms, fog: false,
    transparent: o.transparent ?? add, depthWrite: o.depth ?? !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: o.side ?? THREE.DoubleSide,
  });
}
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);

// ================================================================== Như Ý Kim Cô Bổng
const SHAFT_VS = /* glsl */`
uniform float uLen, uRad; uniform vec3 uBend;
varying vec3 vL; varying vec3 vW; varying float vS;
void main(){
  float s = position.y + 0.5; vS = s;
  vec3 p = vec3(position.x*uRad, s*uLen, position.z*uRad); p.xz += uBend.xz*s*s;
  vL = vec3(position.x, s*uLen, position.z);
  vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
}`;
const SHAFT_FS = /* glsl */`
uniform float uLen, uRad, uHeat, uGlow, uT, uFlash;
varying vec3 vL; varying vec3 vW; varying float vS;
void main(){
  float ang = atan(vL.x, vL.z); float u = (ang/6.28318 + 0.5)*8.0; float face = floor(u);
  float Lr = vL.y/uRad, Er = (uLen - vL.y)/uRad;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lit = dot(N, normalize(vec3(-0.4,0.8,0.45)))*0.5+0.5;
  float lb = band(lit, 4.0);
  vec3 red = mix(vec3(0.30,0.02,0.03), vec3(0.88,0.13,0.07), lb);
  float sleeve = max(step(Lr, 2.6), step(Er, 2.6));
  float m = mod(Lr, 7.0);
  float inner = step(2.6, Lr) * step(2.6, Er);
  float ring = step(m, 1.15) * inner;
  float rim = (step(abs(m-1.15), 0.16) + step(m, 0.16)) * inner;
  float gold = max(sleeve, ring);
  float ribs = step(0.55, fract(Lr*1.4)) * 0.22;
  vec3 gcol = vec3(1.0,0.76,0.22) * (0.42 + 0.7*lb) * (1.0 - ribs*gold);
  vec2 cell = vec2(face, floor(Lr*0.9));
  vec2 cuv = vec2(fract(u), fract(Lr*0.9));
  float pick = step(0.3, h21(cell*3.7));
  vec2 g3 = floor(cuv*3.0);
  float bit = step(0.48, h21(cell*7.3 + g3));
  float mask = step(0.08, cuv.x)*step(cuv.x, 0.92)*step(0.08, cuv.y)*step(cuv.y, 0.92);
  float glyph = bit*mask*pick*(1.0-gold);
  float pulse = 0.5 + 0.5*sin(Lr*0.22 - uT*7.0);
  vec3 c = red;
  c = mix(c, gcol, gold);
  c = mix(c, vec3(0.1,0.0,0.0), rim*0.7);
  c += vec3(1.0,0.72,0.2) * glyph * (1.0 + uGlow*3.2*pulse);
  float fb = fbm(vec2(u*0.6, Lr*0.11 - uT*2.6));
  float hot = step(0.62 - uHeat*0.3, fb) * (1.0-gold*0.6);
  c += vec3(1.0,0.38,0.05) * hot * uHeat * 1.25;
  c += gold * vec3(1.0,0.6,0.1) * uGlow * 0.55;
  c += vec3(1.0,0.9,0.6) * uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;
const CAP_FS = /* glsl */`
uniform float uGlow, uT, uFlash; varying vec3 vL; varying vec3 vW; varying float vS;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.4,0.8,0.45)))*0.5+0.5, 4.0);
  vec3 c = vec3(1.0,0.78,0.24)*(0.4+0.8*lb) + vec3(1.0,0.5,0.1)*uGlow*0.5 + vec3(1.0,0.9,0.6)*uFlash;
  gl_FragColor = vec4(c,1.0);
}`;
const CAP_VS = `varying vec3 vL; varying vec3 vW; varying float vS; void main(){ vL=position; vS=0.0; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;

export const SHELL_VS = /* glsl */`
uniform float uLen, uRad, uT, uSpread; uniform vec3 uBend;
varying vec3 vN, vV, vW; varying float vS, vA;
void main(){
  float s = position.y + 0.5; vS = s; float ang = atan(position.x, position.z); vA = ang;
  float fl = 0.5 + 0.5*sin(s*uLen/uRad*0.35 - uT*9.0 + ang*3.0);
  float r = uRad*(1.22 + uSpread*(0.3+0.6*fl)*(0.35+0.65*s));
  vec3 p = vec3(position.x*r, s*uLen, position.z*r); p.xz += uBend.xz*s*s;
  vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix)*vec3(position.x,0.0,position.z)); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
export const SHELL_FS = /* glsl */`
uniform float uLen, uRad, uHeat, uT, uStream;
varying vec3 vN, vV, vW; varying float vS, vA;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.25);
  float fb = fbm(vec2(vA*1.6, vS*uLen/uRad*0.09 - uT*uStream));
  float v = band(f*0.95 + fb*0.75 - 0.28, 5.0) * uHeat;
  if (v < 0.12) discard;
  vec3 c = v < 0.34 ? vec3(0.9,0.1,0.03) : v < 0.6 ? vec3(1.0,0.42,0.05) : v < 0.85 ? vec3(1.0,0.74,0.2) : vec3(1.0,0.95,0.7);
  gl_FragColor = vec4(c*(0.42+v*0.95)*smoothstep(0.0,0.05,vS)*(1.0-smoothstep(0.93,1.0,vS)*0.8), 1.0);
}`;

export function shellMat(fx: TimeFx, uLen: number, uRad: number, spread = 0.7, stream = 3.5) {
  return sm(SHELL_VS, SHELL_FS, { uLen: { value: uLen }, uRad: { value: uRad }, uHeat: { value: 0 }, uSpread: { value: spread }, uStream: { value: stream }, uBend: { value: V3() }, uT: fx.timeU }, { add: true });
}
export const shellGeo = () => new THREE.CylinderGeometry(1, 1, 1, 18, 44, true);

export class KimCoBong {
  readonly group = new THREE.Group();
  readonly shaft: THREE.Mesh; readonly shell: THREE.Mesh;
  private shaftMat: THREE.ShaderMaterial; private shellM: THREE.ShaderMaterial;
  private capA: THREE.Group; private capB: THREE.Group; private capMat: THREE.ShaderMaterial;
  private rings: THREE.Mesh[] = [];
  private q = new THREE.Quaternion(); private qi = new THREE.Quaternion(); private bl = V3();
  len = 2.2; rad = 0.05;
  constructor(fx: TimeFx) {
    const u = (extra: Uni = {}) => ({ uLen: { value: 2 }, uRad: { value: 0.05 }, uHeat: { value: 0 }, uGlow: { value: 0 }, uFlash: { value: 0 }, uBend: { value: V3() }, uT: fx.timeU, ...extra });
    this.shaftMat = sm(SHAFT_VS, SHAFT_FS, u(), { depth: true, transparent: false });
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 36), this.shaftMat);
    this.shaft.frustumCulled = false;
    this.capMat = sm(CAP_VS, CAP_FS, { uGlow: { value: 0 }, uFlash: { value: 0 }, uT: fx.timeU }, { depth: true, transparent: false });
    const mk = () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.34, 1.34, 2.5, 8, 1), this.capMat));
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.55, 8, 1), this.capMat); lip.position.y = 1.5; g.add(lip);
      const lip2 = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.55, 8, 1), this.capMat); lip2.position.y = -1.5; g.add(lip2);
      g.traverse(o => { o.frustumCulled = false; });
      return g;
    };
    this.capA = mk(); this.capB = mk();
    this.shellM = shellMat(fx, 2, 0.05, 0.8, 3.4);
    this.shell = new THREE.Mesh(shellGeo(), this.shellM); this.shell.frustumCulled = false;
    const ringMat = new THREE.MeshBasicMaterial({ color: col(0xffc23a, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 6, 24), ringMat.clone()); r.rotation.x = Math.PI / 2; r.frustumCulled = false; r.visible = false; this.rings.push(r); this.group.add(r);
    }
    this.group.add(this.shaft, this.capA, this.capB, this.shell);
  }
  /** butt = world position of the base end, dir = unit axis, bendW = world-space tip displacement (inertia). */
  set(butt: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, heat: number, glow: number, flash: number, bendW: THREE.Vector3, ringT = -1) {
    this.len = len; this.rad = rad;
    this.group.position.copy(butt);
    this.q.setFromUnitVectors(UPV, dir); this.group.quaternion.copy(this.q);
    this.qi.copy(this.q).invert(); this.bl.copy(bendW).applyQuaternion(this.qi); this.bl.y = 0;
    for (const m of [this.shaftMat, this.shellM]) { m.uniforms.uLen.value = len; m.uniforms.uRad.value = rad; m.uniforms.uHeat.value = m === this.shaftMat ? heat : heat * 0.5; (m.uniforms.uBend.value as THREE.Vector3).copy(this.bl); }
    this.shaftMat.uniforms.uGlow.value = glow; this.shaftMat.uniforms.uFlash.value = flash;
    this.capMat.uniforms.uGlow.value = glow; this.capMat.uniforms.uFlash.value = flash;
    const r = rad;
    this.capA.scale.setScalar(r); this.capA.position.set(0, 1.25 * r, 0);
    this.capB.scale.setScalar(r); this.capB.position.set(this.bl.x, len - 1.25 * r, this.bl.z);
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]; const on = ringT >= 0;
      ring.visible = on; if (!on) continue;
      const f = (ringT * 1.1 + i / this.rings.length) % 1, y = f * len;
      ring.position.set(this.bl.x * f * f, y, this.bl.z * f * f); ring.scale.setScalar(r * (2.2 + f * 1.4));
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(Math.PI * f) * 0.9;
    }
  }
}

// ================================================================== côn ảnh — swept-surface flame trail
const TRAIL_VS = `attribute float aW; varying vec2 vUv; varying float vW; void main(){ vUv=uv; vW=aW; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const TRAIL_FS = /* glsl */`
uniform float uT, uSharp; uniform vec3 uC0, uC1, uC2; varying vec2 vUv; varying float vW;
void main(){
  float a = vUv.x; float e = vUv.y;
  float fl = fbm(vec2(a*7.0 - uT*1.4, e*3.5 + a*3.0));
  float heat = (1.0-a)*(0.2 + 0.8*pow(e, uSharp)) * vW;
  float v = band(heat*(0.55 + 0.95*fl), 5.0);
  if (v < 0.15) discard;
  vec3 c = v > 0.7 ? uC0 : v > 0.4 ? uC1 : uC2;
  gl_FragColor = vec4(c*(0.7 + 1.8*v), 1.0);
}`;
interface TS { a: THREE.Vector3; b: THREE.Vector3; t: number; w: number }
export class SweepTrail {
  readonly mesh: THREE.Mesh; private geo = new THREE.BufferGeometry(); private s: TS[] = []; private pos: Float32Array; private uv: Float32Array; private aw: Float32Array;
  constructor(fx: TimeFx, private max: number, public life: number, c0: number, c1: number, c2: number, sharp = 1.6) {
    this.pos = new Float32Array(max * 6); this.uv = new Float32Array(max * 4); this.aw = new Float32Array(max * 2);
    const idx: number[] = []; for (let i = 0; i < max - 1; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); this.geo.setAttribute('aW', new THREE.BufferAttribute(this.aw, 1)); this.geo.setIndex(idx);
    const m = sm(TRAIL_VS, TRAIL_FS, { uT: fx.timeU, uSharp: { value: sharp }, uC0: { value: col(c0) }, uC1: { value: col(c1) }, uC2: { value: col(c2) } }, { add: true });
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false;
  }
  push(a: THREE.Vector3, b: THREE.Vector3, t: number, w: number) {
    if (this.s.length >= this.max) this.s.shift();
    this.s.push({ a: a.clone(), b: b.clone(), t, w });
  }
  update(now: number) {
    while (this.s.length && (now - this.s[0].t) / this.life > 1) this.s.shift();
    const n = this.s.length;
    for (let i = 0; i < n; i++) {
      const p = this.s[i], age = Math.min(1, Math.max(0, (now - p.t) / this.life));
      this.pos.set([p.a.x, p.a.y, p.a.z, p.b.x, p.b.y, p.b.z], i * 6);
      this.uv.set([age, 0, age, 1], i * 4); this.aw[i * 2] = p.w; this.aw[i * 2 + 1] = p.w;
    }
    this.geo.setDrawRange(0, Math.max(0, n - 1) * 6);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.geo.attributes.uv as THREE.BufferAttribute).needsUpdate = true; (this.geo.attributes.aW as THREE.BufferAttribute).needsUpdate = true;
  }
  clear() { this.s.length = 0; }
}

// ================================================================== Cân Đẩu Vân — instanced cloud
const CLOUD_VS = `varying vec3 vW; varying vec3 vV; varying float vSeed;
void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz; vV=normalize(cameraPosition-w.xyz); vSeed=fract(sin(float(gl_InstanceID)*12.9898)*43758.5453); gl_Position=projectionMatrix*viewMatrix*w; }`;
const CLOUD_FS = /* glsl */`
uniform float uT, uFire; varying vec3 vW; varying vec3 vV; varying float vSeed;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.3,0.85,0.4)))*0.5+0.5, 4.0);
  vec3 cream = vec3(1.0,0.94,0.78), mid = vec3(0.97,0.64,0.3), deep = vec3(0.5,0.16,0.09);
  vec3 c = lb > 0.8 ? cream : lb > 0.5 ? mix(cream, mid, 0.55) : lb > 0.2 ? mid : deep;
  float rim = pow(1.0 - abs(dot(N, vV)), 2.0);
  float fb = fbm(vW.xz*0.33 + vW.y*0.4 - uT*vec2(0.6,0.9) + vSeed*9.0);
  float fire = step(0.5, rim*0.9 + fb*0.6 - 0.08) * uFire;
  c = mix(c, vec3(1.0,0.5,0.1)*1.7, fire*0.85);
  c += vec3(1.0,0.55,0.12) * uFire * 0.1 * (1.0 - lb);
  gl_FragColor = vec4(c, 1.0);
}`;
export class CloudField {
  readonly mesh: THREE.InstancedMesh; private o = new THREE.Object3D(); private n: number;
  private tail: THREE.Vector3[] = []; private mat: THREE.ShaderMaterial;
  readonly PLAT = 10; readonly TAIL = 7; readonly VORT = 44;
  constructor(fx: TimeFx) {
    this.n = this.PLAT + this.TAIL + this.VORT;
    this.mat = sm(CLOUD_VS, CLOUD_FS, { uT: fx.timeU, uFire: { value: 0.3 } }, { depth: true, transparent: false, side: THREE.FrontSide });
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), this.mat, this.n); this.mesh.frustumCulled = false;
    for (let i = 0; i < this.TAIL; i++) this.tail.push(V3());
    for (let i = 0; i < this.n; i++) { this.o.scale.setScalar(0.0001); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); }
  }
  private put(i: number, p: THREE.Vector3, r: number, sq: number, rot: number) {
    this.o.position.copy(p); this.o.scale.set(Math.max(0.0001, r), Math.max(0.0001, r * sq), Math.max(0.0001, r)); this.o.rotation.set(0, rot, 0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
  }
  /** c: cloud centre, plat: platform bloom 0..1.2, vort: vortex strength 0..1, fire 0..1 */
  update(t: number, dt: number, c: THREE.Vector3, plat: number, vort: number, fire: number, vortCenter: THREE.Vector3) {
    this.mat.uniforms.uFire.value = fire;
    const p = V3();
    for (let i = 0; i < this.PLAT; i++) {
      const a = i * 2.399 + t * 0.35, rr = i === 0 ? 0 : 0.55 + (i % 3) * 0.32 + 0.12 * Math.sin(t * 2 + i);
      p.set(c.x + Math.cos(a) * rr * 1.35, c.y + Math.sin(t * 2.3 + i * 1.7) * 0.08 + (i % 2) * 0.1, c.z + Math.sin(a) * rr * 1.35);
      this.put(i, p, (i === 0 ? 1.25 : 0.78 + (i % 4) * 0.12) * plat, 0.58, a);
    }
    let lead = c;
    for (let j = 0; j < this.TAIL; j++) {
      const tp = this.tail[j], k = 1 - Math.exp(-dt * (9 - j * 0.9));
      if (tp.lengthSq() === 0) tp.copy(c);
      const want = V3(lead.x, lead.y - 0.1 - j * 0.04, lead.z); tp.lerp(want, k);
      p.set(tp.x + Math.sin(t * 3 + j) * 0.2, tp.y, tp.z + Math.cos(t * 2.6 + j) * 0.2);
      this.put(this.PLAT + j, p, (0.72 - j * 0.07) * plat, 0.6, j + t * 0.3);
      lead = tp;
    }
    for (let i = 0; i < this.VORT; i++) {
      const arm = i % 4, k = Math.floor(i / 4) / (this.VORT / 4 - 1);
      const rho = 3.4 + k * 14, ang = arm * Math.PI / 2 + k * 2.6 - t * (8.5 / (0.6 + rho * 0.2));
      const env = THREE.MathUtils.clamp(vort * 1.6 - k * 0.55, 0, 1);
      p.set(vortCenter.x + Math.cos(ang) * rho, vortCenter.y - 1.6 + Math.sin(k * 6 + arm) * 1.3 + (1 - k) * 1.4 + k * 1.2, vortCenter.z + Math.sin(ang) * rho);
      this.put(this.PLAT + this.TAIL + i, p, (1.1 + k * 1.7) * env, 0.5, ang);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ================================================================== kim quang xé gió — curved wind streaks
const STREAK_VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const STREAK_FS = `uniform float uA; varying vec2 vUv; void main(){ float e = 1.0-abs(vUv.y-0.5)*2.0; float h = 1.0 - vUv.x; float b = band(e*(0.35+0.65*h), 4.0); if(b<0.2) discard; vec3 c = mix(vec3(1.0,0.62,0.12), vec3(1.0,0.97,0.75), step(0.6,b)*h); gl_FragColor = vec4(c*(0.6+2.0*b)*uA, 1.0); }`;
export class Streaks {
  readonly mesh: THREE.Mesh; private geo = new THREE.BufferGeometry(); private pos: Float32Array; private NS = 18; private SEG = 14;
  constructor(_fx: TimeFx) {
    const NS = this.NS, SEG = this.SEG; this.pos = new Float32Array(NS * SEG * 6);
    const uv = new Float32Array(NS * SEG * 4), idx: number[] = [];
    for (let s = 0; s < NS; s++) for (let j = 0; j < SEG; j++) { const v = (s * SEG + j) * 2; uv.set([j / (SEG - 1), 0, j / (SEG - 1), 1], (s * SEG + j) * 4); if (j < SEG - 1) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    const m = sm(STREAK_VS, STREAK_FS, { uA: { value: 1 } }, { add: true });
    this.mesh = new THREE.Mesh(this.geo, m); this.mesh.frustumCulled = false;
  }
  /** centre = column axis base, amt 0..1 (how many streaks are live), reach = helix height */
  update(t: number, centre: THREE.Vector3, amt: number, reach: number, cam: THREE.Vector3) {
    const NS = this.NS, SEG = this.SEG, a = V3(), b = V3(), tan = V3(), side = V3(), to = V3();
    const P = (i: number, p: number, out: THREE.Vector3) => {
      const cyc = Math.floor((t + i * 0.137) / 0.9), rnd = (k: number) => { const x = Math.sin((i * 31.7 + cyc * 17.3 + k * 7.1)) * 43758.5453; return x - Math.floor(x); };
      const r0 = 2.2 + rnd(1) * 7.5, turns = 0.8 + rnd(2) * 1.2, ang = rnd(3) * 6.28 + p * turns * 6.28 * (i % 2 ? 1 : -1), y0 = -1 + rnd(4) * reach * 0.6;
      return out.set(centre.x + Math.cos(ang) * r0 * (1 - 0.45 * p), centre.y + y0 + p * (3 + rnd(5) * reach * 0.5), centre.z + Math.sin(ang) * r0 * (1 - 0.45 * p));
    };
    for (let i = 0; i < NS; i++) {
      const live = i / NS < amt, ph = ((t + i * 0.137) / 0.9) % 1, head = Math.min(1, ph * 1.25), env = live ? Math.sin(Math.PI * Math.min(1, ph)) : 0;
      for (let j = 0; j < SEG; j++) {
        const p = Math.max(0, head - j * 0.022); P(i, p, a); P(i, Math.max(0, p - 0.02), b);
        tan.copy(a).sub(b); if (tan.lengthSq() < 1e-8) tan.set(0, 1, 0);
        to.copy(cam).sub(a); side.crossVectors(tan, to).normalize().multiplyScalar(0.16 * env * (1 - j / SEG) * (0.6 + 0.4 * Math.min(1, j / 3)));
        const o = (i * SEG + j) * 6;
        this.pos[o] = a.x + side.x; this.pos[o + 1] = a.y + side.y; this.pos[o + 2] = a.z + side.z;
        this.pos[o + 3] = a.x - side.x; this.pos[o + 4] = a.y - side.y; this.pos[o + 5] = a.z - side.z;
      }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ================================================================== billboards: Hỏa Nhãn flare + Đại Thánh halo
const BB_VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }`;
export function eyeFlare(fx: TimeFx) {
  const m = sm(BB_VS, `uniform float uA; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)*2.0; float core=exp(-dot(p,p)*16.0); float st=exp(-abs(p.y)*30.0)*exp(-abs(p.x)*2.4); float cr=exp(-abs(p.x)*30.0)*exp(-abs(p.y)*3.2)*0.5; float v=core*1.7+st+cr; vec3 c=mix(vec3(1.0,0.32,0.04), vec3(1.0,0.95,0.55), clamp(core*1.4,0.0,1.0)); gl_FragColor=vec4(c*v*uA*1.6,1.0); }`, { uA: { value: 0 }, uT: fx.timeU }, { add: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.frustumCulled = false; mesh.visible = false; return mesh;
}
export function haloMesh(fx: TimeFx) {
  const m = sm(BB_VS, `uniform float uA, uT; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float an=atan(p.y,p.x);
    float r1=smoothstep(0.035,0.0,abs(r-0.56)); float r2=smoothstep(0.02,0.0,abs(r-0.74)); float r3=smoothstep(0.02,0.0,abs(r-0.31))*0.8;
    float rays=pow(abs(cos(an*8.0+uT*0.7)),14.0)*step(0.58,r)*step(r,0.97)*(1.0-smoothstep(0.58,0.97,r)*0.6);
    float tick=step(0.5,fract(an*16.0/6.28318+uT*0.12))*smoothstep(0.03,0.0,abs(r-0.65))*0.9;
    float soft=exp(-r*r*3.0)*0.35; float v=r1*1.4+r2+r3+rays*0.9+tick+soft; v*=step(r,1.0);
    vec3 c=mix(vec3(1.0,0.45,0.08), vec3(1.0,0.86,0.4), clamp(v*0.6,0.0,1.0)); gl_FragColor=vec4(c*v*uA,1.0); }`, { uA: { value: 0 }, uT: fx.timeU }, { add: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.frustumCulled = false; mesh.visible = false; return mesh;
}

// ================================================================== ground: lava fissures
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export interface CrackSet { glow: THREE.Mesh; scar: THREE.Mesh; points: THREE.Vector3[] }
export function buildCracks(fx: TimeFx, origin: THREE.Vector3, yaw: number, seed = 7, R = 32): CrackSet {
  const rnd = rng(seed), pos: number[] = [], uv: number[] = [], idx: number[] = [], pts: THREE.Vector3[] = [];
  const scarPos: number[] = [], scarUv: number[] = [];
  const br: [number, number, number, number, number][] = [];
  const walk = (a0: number, len: number, w0: number, depth: number) => {
    let a = a0, x = origin.x, z = origin.z; const steps = Math.floor(len / 2);
    const poly: [number, number, number][] = [[x, z, w0]];
    for (let i = 1; i <= steps; i++) {
      a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * 2.1; z += Math.sin(a) * 2.1;
      poly.push([x, z, w0 * Math.pow(1 - i / (steps + 1), 0.75) + 0.08]);
      if (depth === 0 && (i === 4 || i === 8) && rnd() < 0.85) br.push([x, z, a + (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.5), 6 + rnd() * 8, w0 * 0.5]);
    }
    const base = pos.length / 3;
    for (let i = 0; i < poly.length; i++) {
      const [px, pz, w] = poly[i], [nx, nz] = poly[Math.min(poly.length - 1, i + 1)], [qx, qz] = poly[Math.max(0, i - 1)];
      let tx = nx - qx, tz = nz - qz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const sx = -tz, sz = tx, d = Math.hypot(px - origin.x, pz - origin.z) / R;
      pos.push(px + sx * w, 0.1, pz + sz * w, px - sx * w, 0.1, pz - sz * w); uv.push(d, 0, d, 1);
      scarPos.push(px + sx * w * 2.1, 0.09, pz + sz * w * 2.1, px - sx * w * 2.1, 0.09, pz - sz * w * 2.1); scarUv.push(d, 0, d, 1);
      if (i > 0) { const b = base + (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      if (i % 3 === 1 && d > 0.08) pts.push(V3(px, 0, pz));
    }
  };
  const N = 11;
  for (let i = 0; i < N; i++) walk(yaw + (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.35, 15 + rnd() * 17, 1.05 + rnd() * 0.5, 0);
  for (const b of br) walk(b[2], b[3], b[4], 1);
  const mk = (p: number[], u: number[], fs: string, add: boolean, uniforms: Uni) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2));
    g.setIndex(idx);
    const m = sm(`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }`, fs, uniforms, { add, depth: false, transparent: true });
    m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me;
  };
  const glow = mk(pos, uv, `uniform float uProg, uFade, uT; varying vec2 vUv; void main(){
      float rev = step(vUv.x, uProg); float edgeSoft = smoothstep(uProg, uProg-0.05, vUv.x);
      float core = 1.0-abs(vUv.y-0.5)*2.0; float fb = fbm(vec2(vUv.x*34.0 - uT*1.1, vUv.y*3.0));
      float v = band(core*0.9 + fb*0.45 - 0.12 + (1.0-vUv.x)*0.25, 5.0);
      if (rev < 0.5 || v < 0.12) discard;
      vec3 c = v < 0.35 ? vec3(0.75,0.08,0.02) : v < 0.62 ? vec3(1.0,0.4,0.04) : v < 0.85 ? vec3(1.0,0.76,0.2) : vec3(1.0,0.97,0.75);
      float front = 1.0 + (1.0-edgeSoft)*2.0;
      gl_FragColor = vec4(c*(0.8+v*1.8)*uFade*front, 1.0); }`, true, { uProg: { value: 0 }, uFade: { value: 1 }, uT: fx.timeU });
  const scar = mk(scarPos, scarUv, `uniform float uProg, uFade; varying vec2 vUv; void main(){ if (vUv.x > uProg) discard; float c = 1.0-abs(vUv.y-0.5)*2.0; float a = smoothstep(0.0,0.45,c)*0.82*uFade; gl_FragColor = vec4(vec3(0.05,0.02,0.015), a); }`, false, { uProg: { value: 0 }, uFade: { value: 1 } });
  scar.renderOrder = 1; glow.renderOrder = 2;
  return { glow, scar, points: pts };
}

// ================================================================== two-bone IK for the two-handed staff grip
const _s = V3(), _t = V3(), _e = V3(), _d = V3(), _p = V3(), _qc = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const NEGY = V3(0, -1, 0);
export function holdWith(c: Player, side: 'R' | 'L', target: THREE.Vector3) {
  const rig = c.m.rig, j = rig.j, arm = side === 'R' ? j.armR : j.armL, el = side === 'R' ? j.elbowR : j.elbowL;
  arm.getWorldPosition(_s); j.chest.getWorldQuaternion(_qc);
  const L1 = 0.3, L2 = 0.35;
  _d.copy(target).sub(_s); let D = _d.length(); const maxD = (L1 + L2) * 0.995; if (D > maxD) D = maxD; D = Math.max(0.12, D);
  const dir = _d.clone().normalize(); _t.copy(_s).addScaledVector(dir, D);
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const lat = V3(1, 0, 0).applyQuaternion(_qc), back = V3(0, 0, -1).applyQuaternion(_qc);
  _p.copy(lat).multiplyScalar(side === 'R' ? -1 : 1).addScaledVector(UPV, -0.55).addScaledVector(back, 0.35);
  _p.addScaledVector(dir, -_p.dot(dir)); if (_p.lengthSq() < 1e-6) _p.set(0, -1, 0); _p.normalize();
  _e.copy(_s).addScaledVector(dir, a).addScaledVector(_p, h);
  _d.copy(_e).sub(_s).normalize(); _qa.setFromUnitVectors(NEGY, _d);
  _qi.copy(_qc).invert(); const armQ = _qi.clone().multiply(_qa);
  _d.copy(_t).sub(_e).normalize(); _qf.setFromUnitVectors(NEGY, _d);
  const elQ = _qa.clone().invert().multiply(_qf);
  arm.quaternion.copy(armQ); el.quaternion.copy(elQ);
  rig.tq[JI[side === 'R' ? 'armR' : 'armL']].copy(armQ); rig.tq[JI[side === 'R' ? 'elbowR' : 'elbowL']].copy(elQ);
  arm.updateMatrixWorld(true);
}
