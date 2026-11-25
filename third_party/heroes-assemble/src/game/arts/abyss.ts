import * as THREE from 'three';
import type { Game } from '../game';
import type { ArtVFX } from './vfx';
import { NOISE } from './vfx';

/**
 * ABYSS kit — the VFX vocabulary of Umi's R (HƯ KHÔNG NHÃN · Abyssal Judgment).
 *
 * Every primitive is a custom shader in the same 3D pixel-art language as ArtVFX (banded ramps, hard edges,
 * HDR hot edges for the bloom pass) but with one rule the old void effect broke: *forms are solid and black,
 * light lives only on their edges*. Layers (back → front):
 *   sky()      dark void dome with blood-red fracture lines — swallows the arena's light
 *   pool()     ground abyss that eats light under a fighter, thorn-edged, red/pink rim, can ignite (hot)
 *   eyes()     red slit-pupil eyes that open and blink in the dark, camera-facing
 *   tendril()  procedural sharp-tipped tentacle: black obsidian skin, red rim, pink pulse running to the tip
 *   blade()    faceted obsidian spear with glowing ridges (cage, crown of thorns, falling judgment)
 *   core()     absolute-black sphere with a hot rim (Mother Flame seed)
 *   column()   Mother Flame judgment: black-cored column with a flame mantle, spear head that lands
 *   voidBolt() black lightning with pink/red halo that tears space
 */
export const ABYSS = { void: 0x05000a, blood: 0xc4002c, royal: 0x6a22c8, pink: 0xff3a8c, hot: 0xffd6ea } as const;

const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp = THREE.MathUtils.clamp;
type V3 = THREE.Vector3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

const VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

const palette = () => ({ uRed: { value: col(ABYSS.blood, 1) }, uPink: { value: col(ABYSS.pink, 1) }, uPur: { value: col(ABYSS.royal, 1) } });

const PAL_DECL = 'uniform vec3 uRed; uniform vec3 uPink; uniform vec3 uPur;';
const FRAG_VARY = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;';

/** shared "obsidian + glowing edge" surface used by tendrils and cores */
const OBSIDIAN_FS = /* glsl */`${PAL_DECL} ${FRAG_VARY} uniform float uT; uniform float uHeat; uniform float uPulse;
void main(){
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = band(pow(f, 2.0), 4.0);
  float run = step(0.88, fract(vUv.y*uPulse - uT*1.7));
  float tip = smoothstep(0.80, 1.0, vUv.y);
  vec3 c = vec3(0.007, 0.0, 0.013);
  c += uPur * 0.55 * step(0.34, f) * step(f, 0.62);
  c = mix(c, uRed * 2.6, rim * 0.88);
  c += uPink * 3.4 * run * (0.35 + 0.65 * f);
  c = mix(c, uPink * 5.0, tip * (0.35 + 0.65 * f) * (0.6 + 0.4 * uHeat));
  c += uPink * 1.4 * uHeat * pow(f, 3.0);
  gl_FragColor = vec4(c, 1.0);
}`;

const POOL_FS = /* glsl */`${PAL_DECL} ${FRAG_VARY} uniform float uT; uniform float uA; uniform float uK; uniform float uHot;
void main(){
  vec2 q = floor(vUv * 56.0) / 56.0; vec2 p = q * 2.0 - 1.0;
  float r = length(p); float ang = atan(p.y, p.x);
  float th = pow(abs(sin(ang * 5.5 + fbm(vec2(ang * 1.6, 0.0)) * 2.2)), 2.6);
  float edge = 1.0 - 0.30 * th - 0.10 * fbm(vec2(ang * 3.0, 2.0));
  float R = edge * uK;
  if (r > R) discard;
  float d = r / max(R, 0.001);
  float sw = fbm(vec2(ang * 2.0 + d * 5.0 - uT * 0.9, d * 6.0));
  float vein = step(0.70, sw) * step(0.12, d);
  float rim = smoothstep(0.80, 0.97, d);
  vec3 c = vec3(0.006, 0.0, 0.012);
  c = mix(c, uPur * 0.7, vein * (1.0 - d) * 0.8);
  c = mix(c, uRed * 2.4, band(rim, 3.0) * 0.95);
  c = mix(c, uPink * 4.0, step(0.965, d));
  vec3 hot = mix(uRed * 3.0, uPink * 5.0, band(sw, 3.0)) * (1.0 - d * 0.55);
  c = mix(c, hot, uHot * (0.35 + 0.65 * band(sw + (1.0 - d) * 0.6, 4.0)));
  c += vec3(1.0, 0.7, 0.85) * uHot * uHot * (1.0 - d) * 1.2;
  gl_FragColor = vec4(c, 0.97 * uA);
}`;

const SKY_FS = /* glsl */`${PAL_DECL} varying vec3 vW; uniform vec3 uC; uniform float uT; uniform float uA; uniform float uBurst;
vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
vec2 vor(vec2 x){ vec2 n=floor(x), f=fract(x); float d1=8.0,d2=8.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=hash2(n+g); o=0.5+0.5*sin(uT*0.35+6.2831*o); vec2 r=g+o-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;} else if(d<d2){d2=d;} }
  return vec2(sqrt(d1), sqrt(d2)); }
void main(){
  vec3 d = normalize(vW - uC); float h = clamp(d.y, 0.0, 1.0);
  vec2 uv = d.xz / (h + 0.30); float a0 = uT * 0.04; uv = mat2(cos(a0), -sin(a0), sin(a0), cos(a0)) * uv;
  vec2 vv = vor(uv * 1.5); float crack = 1.0 - smoothstep(0.0, 0.075, vv.y - vv.x);
  float n = fbm(uv * 0.9 + uT * 0.03);
  vec3 c = mix(vec3(0.005, 0.0, 0.012), uPur * 0.20, band(n, 4.0) * 0.8);
  c += uRed * 1.7 * crack * (0.35 + 0.65 * n);
  c += uPink * 3.2 * step(0.92, crack) * step(0.55, n);
  float hor = pow(1.0 - h, 5.0); c += uRed * 0.8 * hor + uPur * 0.45 * hor;
  c += (uPink * 1.1 + uRed) * uBurst * (0.25 + crack);
  float a = mix(0.58, 0.9, smoothstep(0.0, 0.45, h)) * uA;
  gl_FragColor = vec4(c, a);
}`;

const BLADE_FS = /* glsl */`${PAL_DECL} ${FRAG_VARY} uniform float uHeat;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  float l = band(clamp(dot(n, normalize(vec3(-0.4, 0.8, 0.45))) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  float f = 1.0 - abs(dot(n, normalize(vV)));
  float ed = min(fract(vUv.x * 4.0), 1.0 - fract(vUv.x * 4.0));
  float ridge = 1.0 - smoothstep(0.0, 0.07, ed);
  float tip = smoothstep(0.78, 1.0, vUv.y);
  float base = 1.0 - smoothstep(0.0, 0.22, vUv.y);
  vec3 c = vec3(0.006, 0.0, 0.012) + uPur * 0.30 * l;
  c = mix(c, uRed * 2.0, band(pow(f, 2.2), 3.0) * 0.75);
  c += uRed * 4.0 * ridge * (0.6 + 0.4 * vUv.y) + uPink * 4.5 * ridge * (0.3 + tip);
  c = mix(c, uPink * 5.0, tip * 0.55);
  c += (uRed * 1.5 + uPink) * base * (0.4 + uHeat) * 0.55;
  gl_FragColor = vec4(c, 1.0);
}`;

const COLUMN_VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uLen; uniform float uLand;
void main(){ vUv=uv; vec3 p=position; float dist=uv.y*uLen; float rf=mix(0.05+0.95*smoothstep(0.0,7.0,dist),1.0,uLand); p.xz*=rf;
  vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const COLUMN_FS = /* glsl */`${PAL_DECL} ${FRAG_VARY} uniform float uT; uniform float uMode; uniform float uLen; uniform float uLand; uniform float uA;
void main(){
  float f = abs(dot(normalize(vN), normalize(vV)));
  vec2 dr = normalize(vN.xz + vec2(1e-4)); float yy = floor(vW.y * 2.5) / 2.5;
  float n = 0.62 * fbm(vec2(dr.x * 3.0 + dr.y * 2.0, yy * 0.30 + uT * 7.0)) + 0.38 * fbm(vec2(dr.y * 3.0 - dr.x, yy * 0.22 - uT * 4.5));
  float dist = vUv.y * uLen;
  if (uMode < 0.5) {
    float e = n - (0.64 - f * 0.66);
    if (e < 0.0) discard;
    vec3 c = vec3(0.006, 0.0, 0.012);
    c += uPur * 0.9 * step(0.82, fract(yy * 0.28 - uT * 5.0 + n * 2.0)) * f;
    c = mix(c, uRed * 2.8, 1.0 - smoothstep(0.05, 0.28, e));
    c = mix(c, uPink * 5.5, 1.0 - smoothstep(0.0, 0.06, e));
    c += uPink * 3.5 * (1.0 - smoothstep(0.0, 5.0, dist)) * (1.0 - uLand);
    gl_FragColor = vec4(c, 1.0);
  } else {
    float e = n - (0.28 + 0.46 * f);
    if (e < 0.0) discard;
    float b = band(smoothstep(0.0, 0.3, e), 3.0);
    vec3 c = mix(uRed * 2.0, uPink * 4.2, b) * (0.45 + 0.8 * (1.0 - f)) * uA;
    gl_FragColor = vec4(c, 1.0);
  }
}`;

const EYE_VS = /* glsl */`attribute vec2 aQ; attribute vec4 aS; uniform float uE; uniform float uFade; varying vec2 vQ; varying float vOpen;
void main(){
  float t = uE - aS.z; float open = smoothstep(0.0, aS.w, t);
  float ph = fract(uE * (0.16 + 0.16 * fract(aS.x * 7.3)) + aS.x * 9.0);
  float blink = 1.0 - smoothstep(0.0, 0.035, abs(ph - 0.5));
  vOpen = open * (1.0 - blink * 0.95) * uFade; vQ = aQ;
  vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xy += aQ * aS.y * (0.55 + 0.45 * open);
  gl_Position = projectionMatrix * mv;
}`;
const EYE_FS = /* glsl */`${PAL_DECL} varying vec2 vQ; varying float vOpen; uniform float uE;
void main(){
  if (vOpen < 0.01) discard;
  vec2 q = floor(vQ * 11.0 + 0.5) / 11.0;
  float lid = vOpen * 0.52 * pow(max(0.0, 1.0 - q.x * q.x), 0.85);
  float halo = exp(-dot(vQ * vec2(0.85, 1.7), vQ * vec2(0.85, 1.7)) * 3.2) * 0.30 * vOpen;
  if (abs(q.y) > lid) { if (halo < 0.02) discard; gl_FragColor = vec4(uRed * 2.4 * halo, 1.0); return; }
  float ir = length(vec2(q.x * 1.25, q.y * 1.6));
  float iris = 1.0 - smoothstep(0.46, 0.54, ir);
  float ring = (1.0 - smoothstep(0.40, 0.46, ir)) * smoothstep(0.30, 0.36, ir);
  float slit = 1.0 - step(0.10 * (1.0 - abs(q.y) * 1.1) + 0.02, abs(q.x));
  float lidEdge = 1.0 - smoothstep(0.0, 0.07, lid - abs(q.y));
  vec3 c = vec3(0.03, 0.0, 0.05);
  c = mix(c, uRed * 1.8, iris);
  c += uPink * 2.2 * ring;
  c = mix(c, vec3(0.0), slit * step(ir, 0.52));
  c += uPink * 1.9 * lidEdge;
  gl_FragColor = vec4(c * vOpen + uRed * halo, 1.0);
}`;

export interface WritheOpts { bend?: number; freq?: number; speed?: number; seed?: number; curl?: V3; aim?: () => V3; aimK?: () => number }
/** Centreline generator for a living tentacle: slow wave, sway that grows toward the tip, optional curl and aim at a target. */
export function writhe(root: V3 | (() => V3), dir: V3, len: number, o: WritheOpts = {}) {
  const d = dir.clone().normalize();
  const a = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
  const b = new THREE.Vector3().crossVectors(d, a);
  const out = new THREE.Vector3(), tmp = new THREE.Vector3();
  const bend = o.bend ?? 1, f = o.freq ?? 1.1, sp = o.speed ?? 2, sd = o.seed ?? 0;
  return (s: number, t: number) => {
    const r = typeof root === 'function' ? root() : root;
    out.copy(r).addScaledVector(d, len * s);
    const w = bend * len * 0.11 * Math.pow(s, 1.3);
    out.addScaledVector(a, Math.sin(s * f * 6.283 + t * sp + sd) * w).addScaledVector(b, Math.cos(s * f * 4.2 + t * sp * 0.8 + sd * 1.7) * w);
    if (o.curl) out.addScaledVector(o.curl, s * s * len * 0.6);
    const k = o.aimK ? o.aimK() : 0;
    if (k > 0 && o.aim) { tmp.copy(r).lerp(o.aim(), s); out.lerp(tmp, k * Math.pow(s, 0.6)); }
    return out;
  };
}

export class AbyssFX {
  private bladeGeo: THREE.BufferGeometry | null = null;
  constructor(private vfx: ArtVFX, private g: Game) {}
  dispose() { this.bladeGeo?.dispose(); this.bladeGeo = null; }
  private get tU() { return this.g.fx.timeU; }
  private sm(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, o: { blend?: THREE.Blending; transparent?: boolean; side?: THREE.Side; depthWrite?: boolean } = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: NOISE + fs, uniforms: { uT: this.tU, ...palette(), ...uniforms },
      transparent: o.transparent ?? false, blending: o.blend ?? THREE.NormalBlending, side: o.side ?? THREE.DoubleSide, depthWrite: o.depthWrite ?? !o.transparent, fog: false,
    });
  }

  /** the dark dome: dims the arena's own sky and fills it with blood-red fracture lines */
  sky(at: V3, r: number, life: number, o: { burst?: () => number } = {}) {
    const m = this.sm(VS, SKY_FS, { uC: { value: at.clone() }, uA: { value: 0 }, uBurst: { value: 0 } }, { transparent: true, side: THREE.BackSide });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), m);
    mesh.position.copy(at); mesh.renderOrder = -10; mesh.frustumCulled = false;
    this.vfx.attach(mesh, life, (k) => { const t = (1 - k) * life; m.uniforms.uA.value = clamp(t / 0.9, 0, 1) * clamp(k * life / 0.9, 0, 1); m.uniforms.uBurst.value = o.burst ? o.burst() : 0; });
    return mesh;
  }

  /** ground abyss. hot(a) ignites it (0..1) so the same disc becomes the vaporised epicentre. */
  pool(at: V3, r: number, life: number, o: { grow?: number; hot?: (a: number) => number } = {}) {
    const m = this.sm(VS, POOL_FS, { uA: { value: 0 }, uK: { value: 0 }, uHot: { value: 0 } }, { transparent: true });
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, 0.1, at.z); mesh.scale.setScalar(r); mesh.renderOrder = -5;
    const grow = o.grow ?? 0.8;
    this.vfx.attach(mesh, life, (k) => {
      const t = (1 - k) * life, u = m.uniforms;
      u.uK.value = easeOut(clamp(t / grow, 0, 1)); u.uA.value = clamp(k * life / 0.8, 0, 1); u.uHot.value = o.hot ? o.hot(1 - k) : 0;
    });
    return mesh;
  }

  /** camera-facing red slit-pupil eyes. list items open after `delay` over `open` seconds, then blink on their own. */
  eyes(list: { pos: V3; size: number; delay: number; open?: number }[], life: number) {
    const n = list.length, pos = new Float32Array(n * 12), q = new Float32Array(n * 8), s = new Float32Array(n * 16), idx: number[] = [];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    list.forEach((e, i) => {
      const seed = Math.random();
      for (let j = 0; j < 4; j++) {
        pos.set([e.pos.x, e.pos.y, e.pos.z], (i * 4 + j) * 3); q.set(corners[j], (i * 4 + j) * 2);
        s.set([seed, e.size, e.delay, e.open ?? 0.5], (i * 4 + j) * 4);
      }
      const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(q, 2)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 4)); geo.setIndex(idx);
    const m = this.sm(EYE_VS, EYE_FS, { uE: { value: 0 }, uFade: { value: 1 } }, { transparent: true, blend: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 4;
    this.vfx.attach(mesh, life, (k) => { m.uniforms.uE.value = (1 - k) * life; m.uniforms.uFade.value = clamp(k * life / 0.45, 0, 1); });
    return mesh;
  }

  private obsidian(extra: Record<string, THREE.IUniform> = {}) {
    return this.sm(VS, OBSIDIAN_FS, { uHeat: { value: 0 }, uPulse: { value: 6 }, ...extra });
  }

  /**
   * Procedural tentacle: tapered 6-sided tube re-skinned every frame along path(s, t). It grows tip-first
   * (grow), carries a muscular swell down its length, ends in a needle point and retracts during the last 0.4 s.
   */
  tendril(o: { path: (s: number, t: number) => V3; radius: number; life: number; segs?: number; grow?: (t: number) => number; heat?: number }) {
    const N = o.segs ?? 24, M = 6, W = M + 1;
    const P = Array.from({ length: N }, () => new THREE.Vector3());
    const pos = new Float32Array(N * W * 3), nor = new Float32Array(N * W * 3), uv = new Float32Array(N * W * 2), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < W; j++) {
      uv[(i * W + j) * 2] = j / M; uv[(i * W + j) * 2 + 1] = i / (N - 1);
      if (i < N - 1 && j < M) { const a = i * W + j, b = a + W; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = this.obsidian({ uHeat: { value: o.heat ?? 0.3 } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), R = new THREE.Vector3();
    this.vfx.attach(mesh, o.life, (k) => {
      const t = (1 - k) * o.life, gr = o.grow ? o.grow(t) : clamp(t / 0.7, 0, 1), ret = clamp(k * o.life / 0.4, 0, 1), L = clamp(gr, 0, 1) * ret;
      mesh.visible = L > 0.01;
      for (let i = 0; i < N; i++) { P[i].copy(o.path(Math.min(1, (i / (N - 1)) * L), t)); if (P[i].y < 0.02) P[i].y = 0.02; }
      for (let i = 0; i < N; i++) {
        T.copy(P[Math.min(N - 1, i + 1)]).sub(P[Math.max(0, i - 1)]); if (T.lengthSq() < 1e-8) T.set(0, 1, 0); T.normalize();
        A.crossVectors(T, Math.abs(T.y) > 0.92 ? R.set(1, 0, 0) : R.set(0, 1, 0)).normalize(); B.crossVectors(T, A);
        const u = i / (N - 1), r = o.radius * Math.pow(1 - u, 0.8) * (1 + 0.18 * Math.sin(u * 16 - t * 5)) * (0.45 + 0.55 * gr) * Math.sqrt(ret);
        for (let j = 0; j < W; j++) {
          const ang = (j / M) * Math.PI * 2, cx = Math.cos(ang), sy = Math.sin(ang), o3 = (i * W + j) * 3;
          const nx = A.x * cx + B.x * sy, ny = A.y * cx + B.y * sy, nz = A.z * cx + B.z * sy;
          pos[o3] = P[i].x + nx * r; pos[o3 + 1] = P[i].y + ny * r; pos[o3 + 2] = P[i].z + nz * r; nor[o3] = nx; nor[o3 + 1] = ny; nor[o3 + 2] = nz;
        }
      }
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; (geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    });
    return mesh;
  }

  /** faceted obsidian spear. Geometry origin is the base; it points along dir and `grow` scales its length. */
  blade(o: { base: V3 | (() => V3); dir: V3 | (() => V3); len: number; width: number; life: number; grow?: (t: number) => number; heat?: number }) {
    if (!this.bladeGeo) { this.bladeGeo = new THREE.ConeGeometry(0.5, 1, 4, 1, false); this.bladeGeo.translate(0, 0.5, 0); }
    const m = this.sm(VS, BLADE_FS, { uHeat: { value: o.heat ?? 0.2 } });
    const mesh = new THREE.Mesh(this.bladeGeo, m); mesh.frustumCulled = false;
    const up = V(0, 1, 0), d = V();
    this.vfx.attach(mesh, o.life, (k) => {
      const t = (1 - k) * o.life, gr = (o.grow ? o.grow(t) : clamp(t / 0.2, 0, 1)) * clamp(k * o.life / 0.35, 0, 1);
      mesh.visible = gr > 0.01;
      mesh.position.copy(typeof o.base === 'function' ? o.base() : o.base);
      d.copy(typeof o.dir === 'function' ? o.dir() : o.dir).normalize(); mesh.quaternion.setFromUnitVectors(up, d);
      mesh.scale.set(o.width * (0.6 + 0.4 * gr), Math.max(0.01, o.len * gr), o.width * (0.6 + 0.4 * gr));
    }, 0, true);
    return mesh;
  }

  /** absolute-black sphere with a hot rim — the Mother Flame seed */
  core(at: V3 | (() => V3), r: number, life: number, o: { grow?: number } = {}) {
    const m = this.obsidian({ uHeat: { value: 1 }, uPulse: { value: 3 } });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), m); mesh.frustumCulled = false;
    const grow = o.grow ?? 0.6;
    this.vfx.attach(mesh, life, (k) => {
      const t = (1 - k) * life; mesh.position.copy(typeof at === 'function' ? at() : at);
      mesh.scale.setScalar(Math.max(0.01, r * easeOut(clamp(t / grow, 0, 1)) * clamp(k * life / 0.25, 0, 1) * (1 + Math.sin(t * 40) * 0.03)));
      mesh.rotation.y += 0.04; mesh.rotation.x += 0.02;
    });
    return mesh;
  }

  /**
   * Mother Flame / Abyssal Judgment. A column hangs from `top`; head(t) is the world height of its needle tip,
   * width(t) scales the radius. Black core (solid) + larger additive flame mantle.
   */
  column(at: V3, o: { top: number; radius: number; life: number; head: (t: number) => number; width: (t: number) => number }) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); geo.translate(0, 0.5, 0);
    const lenU = { value: 1 }, landU = { value: 0 };
    const mk = (mode: number) => new THREE.ShaderMaterial({
      vertexShader: COLUMN_VS, fragmentShader: NOISE + COLUMN_FS, fog: false, side: THREE.DoubleSide,
      transparent: mode === 1, depthWrite: mode === 0, blending: mode === 1 ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uT: this.tU, ...palette(), uMode: { value: mode }, uLen: lenU, uLand: landU, uA: { value: 1 } },
    });
    const core = new THREE.Mesh(geo, mk(0)), shell = new THREE.Mesh(geo, mk(1));
    shell.renderOrder = 6; core.frustumCulled = shell.frustumCulled = false;
    const grp = new THREE.Group(); grp.add(core, shell); grp.position.set(at.x, 0, at.z);
    this.vfx.attach(grp, o.life, (k) => {
      const t = (1 - k) * o.life, head = o.head(t), len = Math.max(0.01, o.top - head), w = o.radius * Math.max(0.05, o.width(t));
      core.position.y = shell.position.y = head; core.scale.set(w, len, w); shell.scale.set(w * 1.5, len, w * 1.5);
      lenU.value = len; landU.value = clamp(1 - head / 3, 0, 1);
      (shell.material as THREE.ShaderMaterial).uniforms.uA.value = clamp(k * o.life / 0.5, 0, 1);
    }, 0, true);
    return grp;
  }

  /** black lightning with a pink/red halo; torn jagged path, flickers out. */
  voidBolt(a: V3, b: V3, life = 0.22, width = 0.12, jag = 1.0) {
    const dist = a.distanceTo(b), n = clamp(Math.round(5 + dist * 0.9), 6, 22), pts: V3[] = [];
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i > 0 && i < n) p.add(V((Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag, (Math.random() - 0.5) * jag));
      pts.push(p);
    }
    const fx = this.g.fx;
    const glow = new THREE.MeshBasicMaterial({ color: col(ABYSS.blood, 3.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 });
    const mid = new THREE.MeshBasicMaterial({ color: col(ABYSS.pink, 3.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 });
    const core = new THREE.MeshBasicMaterial({ color: ABYSS.void, transparent: true, depthWrite: false });
    const grp = new THREE.Group(), parts: [THREE.BufferGeometry, THREE.Material, number][] = [[fx.ribbon(pts, width * 4.2), glow, 5], [fx.ribbon(pts, width * 2.0), mid, 6], [fx.ribbon(pts, width * 0.95), core, 7]];
    for (const [geo, mat, ro] of parts) { const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = ro; mesh.frustumCulled = false; grp.add(mesh); }
    this.vfx.attach(grp, life, (k) => { const on = Math.random() > 0.2 || k > 0.7; grp.visible = on; glow.opacity = 0.8 * k; });
    return grp;
  }
}
