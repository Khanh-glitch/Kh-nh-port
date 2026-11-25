import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';

/**
 * COMBO FX — the shader kit behind "LIÊN HỢP · ĐẠI PHÁO QUANG HỌC" (Zenku × Ironotic).
 *
 * Technical-art rules shared with ArtVFX so the combo sits in the same 3D pixel-art world:
 *  - every surface is a custom ShaderMaterial; UVs / world positions are quantised to a pixel grid,
 *  - ramps are banded (3–5 steps) and the hottest band is HDR (>1.0) so the bloom pass only blooms the core,
 *  - everything is registered through FX.addTimed, so hit-stop, slow-mo and round resets apply for free,
 *  - one instance per ArtVFX; `release()` (called by the director when the art ends) expires every object.
 *  - Light mode (post.cinematic === false) drops layers, veins and particle density, never the readability.
 */
const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);
const C = (c: number) => new THREE.Color(c);
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeOutBack = (u: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const step = (edge: number, x: number) => (x < edge ? 0 : 1);

export const COMBO = {
  cyan: 0x35e8ff, deep: 0x062f40, green: 0x5cff8a, chem: 0x3fe0c0, white: 0xeafffb,
  gold: 0xfbc168, copper: 0xd98a3a, molten: 0xff8a30, ink: 0xc9ffe9,
} as const;

/** Handwritten + hologram strings. Index i of one list matches index i of the other. */
export const FORMULAS: readonly { hand: string; holo: string }[] = [
  { hand: '2H₂ + O₂ → 2H₂O', holo: 'H2 + O2 :: REACT' },
  { hand: 'E = mc²', holo: 'E = mc^2 :: ARC' },
  { hand: 'ΔG = ΔH − TΔS', holo: 'dG = dH - T*dS' },
  { hand: '∇×B = μ₀J + μ₀ε₀∂E/∂t', holo: 'curl(B) = u0*J + ...' },
  { hand: 'Fe₂O₃ + 2Al → Al₂O₃ + 2Fe', holo: 'THERMITE :: 2450K' },
  { hand: 'F = q(E + v×B)', holo: 'F = q(E + vxB)' },
  { hand: 'σ = ne²τ / m', holo: 'SIGMA :: MIST.COND' },
  { hand: 'iħ ∂Ψ/∂t = ĤΨ', holo: 'PSI(x,t) :: SYNC' },
];

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
const VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vY;
void main(){ vUv=uv; vY=position.y; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VARY = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vY;';

// ------------------------------------------------------------------ fragment programs
const FOG_FS = /* glsl */`${VARY}
uniform vec3 uC; uniform vec3 uC2; uniform vec3 uHot; uniform vec3 uCen;
uniform float uA, uT, uE, uH, uBase, uSeed, uVein, uGround, uR;
void main(){
  float f = abs(dot(vN, vV));
  vec3 w = floor(vW*3.5)/3.5;
  float hy = clamp((vW.y-uBase)/uH, 0.0, 1.0);
  vec2 dp = w.xz - uCen.xz;
  float ang = atan(dp.y, dp.x);
  float body, prof;
  if (uGround > 0.5) {
    body = fbm(w.xz*0.7 + vec2(uT*0.35, -uT*0.2) + uSeed) + 0.25;
    prof = 1.0 - smoothstep(0.45, 1.0, length(dp)/uR);
  } else {
    body = fbm(vec2(ang*2.2 + uSeed*7.0, hy*2.4 - uT*0.6)*1.3) + 0.4*fbm(w.xz*0.45 + vec2(uT*0.22, -uT*0.16) + uSeed);
    prof = smoothstep(0.0, 0.1, hy) * (1.0 - smoothstep(0.5, 1.0, hy));
  }
  float camFade = smoothstep(1.5, 7.0, length(cameraPosition - vW));
  float b = band(body*prof*(0.5+0.5*f)*1.2, 5.0);
  if (b < 0.01) discard;
  vec3 base = mix(uC2, uC, b);
  base = mix(base, uHot, clamp(uE,0.0,1.0)*0.5*(0.35+0.65*b));
  float rd = 1.0 - abs(fbm(vec2(w.x*0.8+w.z*0.6, w.y*1.3) + uT*1.5 + uSeed)*2.0 - 1.0);
  float vein = uVein * step(0.955 - uE*0.03, rd) * (0.35 + 0.65*step(0.5, fract(uT*7.0 + w.y*2.0 + uSeed*3.0)));
  vec3 col = base*(0.35 + 1.5*b) + vein*vec3(0.75,1.0,1.0)*3.4;
  gl_FragColor = vec4(col*uA*camFade*0.6, 1.0);
}`;

const CRYSTAL_FS = /* glsl */`${VARY}
uniform vec3 uC; uniform vec3 uC2; uniform vec3 uHot; uniform float uE, uT, uSeed, uA;
void main(){
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
  float l = dot(fn, normalize(vec3(0.35,0.8,0.45)))*0.5 + 0.5;
  float fr = pow(1.0 - abs(dot(fn, vV)), 2.0);
  float pulse = 0.5 + 0.5*sin(uT*3.0 + uSeed*20.0 + vY*3.0);
  float b = band(l*0.55 + fr*0.55 + pulse*0.2, 4.0);
  vec3 c = mix(uC2, uC, b);
  c = mix(c, uHot, clamp(uE,0.0,1.0)*(0.45 + 0.4*b));
  c += vec3(1.0)*smoothstep(0.82, 1.0, vY/2.0)*(0.45 + 0.4*pulse);
  gl_FragColor = vec4(c*(0.75 + 1.5*b), 0.93*uA);
}`;

const LASER_FS = /* glsl */`${VARY}
uniform vec3 uC; uniform vec3 uC2; uniform float uLen, uProg, uA, uT, uSeed;
void main(){
  if (vUv.y > uProg) discard;
  float f = abs(dot(vN, vV));
  float core = smoothstep(0.78, 0.96, f);
  float halo = pow(f, 1.6);
  float q = floor(vUv.y*uLen*5.0)/(uLen*5.0);
  float pulse = step(0.72, fract(q*uLen*0.35 - uT*2.2 + uSeed));
  float b = band(halo*0.6 + core*0.5 + pulse*0.28, 4.0);
  float head = smoothstep(uProg - 0.05, uProg, vUv.y) * step(uProg, 0.999);
  vec3 c = mix(uC2, uC, b)*(0.5 + 2.0*b) + vec3(1.0)*(core*1.5 + head*2.5);
  gl_FragColor = vec4(c*uA*(0.4 + 0.6*halo), 1.0);
}`;

const BEAM_FS = /* glsl */`${VARY}
uniform vec3 uC; uniform vec3 uC2; uniform float uS, uLen, uGrow, uA, uT;
void main(){
  if (vUv.y > uGrow) discard;
  float f = abs(dot(vN, vV));
  vec2 q = vec2(floor(vUv.x*24.0)/24.0, floor(vUv.y*uLen*3.0)/(uLen*3.0));
  float v;
  if (uS < 0.5) { v = pow(f, 1.4)*0.7 + fbm(vec2(q.x*9.0, q.y*uLen*0.5 - uT*14.0))*0.6; }
  else if (uS < 1.5) {
    float hx = fract(q.x*2.0 + q.y*uLen*0.22 - uT*3.5);
    v = step(0.5, hx)*(0.55 + 0.45*f) + 0.18*fbm(q*vec2(6.0, uLen*0.4) - uT*6.0);
    if (v < 0.1) discard;
  }
  else if (uS < 2.5) {
    float n = fbm(vec2(q.x*6.0, q.y*uLen*0.35 - uT*8.0));
    v = (1.0 - f)*0.9*(0.55 + 0.7*n);
    if (v < 0.16) discard;
  }
  else { v = 0.55 + 0.5*pow(f, 0.7); }
  float b = band(v, 4.0);
  float head = smoothstep(uGrow - 0.06, uGrow, vUv.y) * step(uGrow, 0.999);
  vec3 c = mix(uC2, uC, b)*(0.55 + 2.2*b) + vec3(1.0)*head*3.0;
  gl_FragColor = vec4(c*uA, 1.0);
}`;

const SHEET_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tInk; uniform sampler2D tHolo; uniform vec3 uCI; uniform vec3 uCH; uniform vec3 uCA; uniform vec2 uRes;
uniform float uWrite, uMorph, uA, uT, uSeed, uLayer;
void main(){
  vec2 q = (floor(vUv*uRes) + 0.5)/uRes;
  vec4 ink = texture2D(tInk, q);
  float jit = (h21(floor(q*uRes*0.5) + uSeed) - 0.5)*0.045;
  float wr = step(q.x + jit, uWrite);
  float pen = (1.0 - smoothstep(0.0, 0.035, abs(q.x - uWrite))) * step(uWrite, 0.995) * step(0.001, uWrite) * ink.a;
  float inkA = ink.a*wr;
  vec3 inkC = uCI*(1.1 + pen*3.2);
  float s = uMorph*1.4 - 0.2;
  float th = q.y*0.75 + (vn(q*vec2(24.0, 10.0) + uSeed) - 0.5)*0.35;
  float m = smoothstep(th - 0.04, th + 0.04, s);
  float edge = (1.0 - smoothstep(0.0, 0.09, abs(s - th))) * step(0.001, uMorph) * (1.0 - step(0.999, uMorph));
  float gl0 = step(0.9, h21(vec2(floor(q.y*uRes.y*0.35), floor(uT*12.0) + uSeed))) * 0.35;
  float gx = gl0 * 0.035 * (h21(vec2(floor(uT*20.0), floor(q.y*30.0))) - 0.5) * 2.0 * step(0.001, uMorph);
  float hr = texture2D(tHolo, vec2(q.x + gx + 0.005, q.y)).a;
  float hg = texture2D(tHolo, vec2(q.x + gx, q.y)).a;
  float hb = texture2D(tHolo, vec2(q.x + gx - 0.005, q.y)).a;
  float scan = 0.68 + 0.32*step(0.5, fract(vUv.y*uRes.y*0.5 - uT*3.0));
  float flick = 0.86 + 0.14*step(0.4, h21(vec2(floor(uT*24.0), uSeed)));
  vec3 holo = vec3(uCH.r*hr*0.85, uCH.g*hg, uCH.b*hb)*1.9;
  holo = mix(holo, uCA*hg*2.2, step(0.8, q.y));
  float plate = step(0.025, q.x)*step(q.x, 0.975)*step(0.04, q.y)*step(q.y, 0.96);
  vec3 fill = uCH*0.05*plate*(0.6 + 0.4*scan);
  vec3 col = mix(inkC*inkA, holo*scan*flick + fill, m) + edge*vec3(0.8, 1.0, 1.0)*1.9;
  float vis = mix(inkA, max(max(hg, hb), 0.14*plate), m) + edge;
  if (vis < 0.03) discard;
  gl_FragColor = vec4(col*uA*uLayer, 1.0);
}`;

const PRISM_FS = /* glsl */`${VARY}
uniform float uT, uA, uE;
void main(){
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
  float fr = pow(1.0 - abs(dot(fn, vV)), 1.5);
  float hue = fract(dot(fn, vec3(1.0, 0.5, 0.3))*0.8 + vV.x*0.6 + uT*0.25);
  vec3 spec = hue < 0.34 ? vec3(0.21, 0.91, 1.0) : hue < 0.67 ? vec3(0.36, 1.0, 0.54) : vec3(0.92, 1.0, 0.98);
  float b = band(fr*0.8 + 0.2 + uE*0.35, 4.0);
  gl_FragColor = vec4(spec*(0.4 + 2.0*b*(0.6 + uE)), (0.34 + 0.4*fr)*uA);
}`;

const FLARE_FS = /* glsl */`varying vec2 vUv;
uniform vec3 uC; uniform vec3 uC2; uniform float uA, uPix, uK;
float ln(float a, float w, float len, float b){ return (1.0 - smoothstep(0.0, w, abs(a))) * (1.0 - smoothstep(0.0, len, abs(b))); }
void main(){
  vec2 p = (vUv - 0.5)*2.0; p = floor(p*uPix + 0.5)/uPix;
  float r = length(p);
  float core = 1.0 - smoothstep(0.0, 0.2, r);
  float cr = ln(p.y, 0.04, 1.0, p.x) + ln(p.x, 0.04, 1.0, p.y);
  vec2 d = vec2(p.x + p.y, p.x - p.y)*0.7071;
  float dg = (ln(d.y, 0.03, 0.7, d.x) + ln(d.x, 0.03, 0.7, d.y))*0.6;
  float ring = 1.0 - smoothstep(0.0, 0.05, abs(r - 0.5*uK));
  float v = core*1.5 + cr + dg + ring*0.45;
  float b = band(v, 5.0);
  if (b < 0.01) discard;
  vec3 c = mix(uC2, uC, b)*(0.6 + 2.4*b) + vec3(1.0)*core*2.0;
  gl_FragColor = vec4(c*uA, 1.0);
}`;

const PLASMA_FS = /* glsl */`${VARY}
uniform vec3 uC; uniform vec3 uC2; uniform vec3 uHot; uniform float uP, uA, uT;
void main(){
  float f = abs(dot(vN, vV));
  vec3 w = floor(vW*4.0)/4.0;
  float n = fbm(w.xz*0.8 + w.y*0.6 + uT*2.0);
  float v = 0.35 + n*0.6 + (1.0 - f)*0.35 - uP*0.55;
  if (n < uP*1.05 - f*0.22) discard;
  float b = band(v, 5.0);
  vec3 c = b > 0.8 ? uHot : b > 0.55 ? uC : b > 0.3 ? mix(uC, uC2, 0.5) : uC2;
  gl_FragColor = vec4(c*(0.7 + 2.4*b)*uA, 1.0);
}`;

const MELT_FS = /* glsl */`${VARY}
uniform float uMelt, uDis, uBase, uH, uT; uniform vec3 uDir;
void main(){
  vec3 w = floor(vW*6.0)/6.0;
  float n = fbm(w.xz*2.5 + w.y*1.7 - vec2(0.0, uT*0.6));
  float h = clamp((vW.y - uBase)/uH, 0.0, 1.0);
  float t = n*0.5 + (1.0 - h)*0.5;
  float lim = uDis*1.12 - 0.06;
  if (t < lim) discard;
  float face = clamp(dot(vN, -uDir)*0.5 + 0.5, 0.0, 1.0);
  float heat = band(uMelt*(0.45 + 0.55*face)*(0.7 + 0.55*n) + 0.05, 6.0);
  vec3 c = mix(vec3(0.05, 0.04, 0.05), vec3(1.0, 0.33, 0.05), smoothstep(0.12, 0.5, heat));
  c = mix(c, vec3(1.0, 0.85, 0.4), smoothstep(0.5, 0.78, heat));
  c = mix(c, vec3(0.7, 1.0, 1.0)*2.0, smoothstep(0.8, 1.0, heat));
  float eg = 1.0 - smoothstep(0.0, 0.1, t - lim);
  c += eg*mix(vec3(0.36, 1.0, 0.54), vec3(0.21, 0.91, 1.0), n)*3.2*step(0.001, uDis);
  c *= 0.55 + 0.9*(0.4 + 0.6*clamp(dot(vN, normalize(vec3(0.3, 0.8, 0.5)))*0.5 + 0.5, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

// ------------------------------------------------------------------ handles
export interface Handle { obj: THREE.Object3D; st: Record<string, number> }

export class ComboFX {
  private readonly objects = new Set<THREE.Object3D>();
  private readonly tex = new Map<string, THREE.Texture>();
  constructor(private g: Game) {}
  get lite() { return !this.g.post.cinematic; }
  private get fx() { return this.g.fx; }

  release() {
    for (const o of this.objects) this.fx.expireTimed(o);
    this.objects.clear();
    for (const t of this.tex.values()) t.dispose();
    this.tex.clear();
  }

  /** `upd(p, dt)` gets progress p ∈ [0,1] (0 = just spawned). */
  private timed(obj: THREE.Object3D, life: number, upd: (p: number, dt: number) => void, delay = 0, bill = false) {
    this.objects.add(obj);
    this.fx.addTimed(obj, life, (k, dt) => upd(1 - k, dt), delay, bill);
  }
  private mat(fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending, side: THREE.Side = THREE.DoubleSide) {
    return new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: NOISE + fs, transparent: true, depthWrite: false, blending, side, fog: false,
      uniforms: { uA: { value: 1 }, uT: this.fx.timeU, ...uniforms },
    });
  }
  private align(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const d = new V3().subVectors(b, a), len = d.length();
    if (len < 1e-4) { mesh.scale.setScalar(0); return; }
    d.divideScalar(len);
    mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(UP, d); mesh.scale.set(r, len, r);
  }

  // ================================================================== ACT I
  /** Conductive super-mist: layered noise cylinders + ground haze with crawling veins. `st.e` (0..1) turns it white-hot. */
  fog(at: THREE.Vector3, R: number, H: number, life: number): Handle {
    const grp = new THREE.Group(); grp.position.copy(at);
    const layers = this.lite ? 1 : 2, mats: THREE.ShaderMaterial[] = [];
    const base = (seed: number, ground: number) => this.mat(FOG_FS, {
      uC: { value: hdr(COMBO.chem, 1.0) }, uC2: { value: C(0x053a3a) }, uHot: { value: hdr(COMBO.white, 1.1) }, uCen: { value: at.clone() },
      uE: { value: 0 }, uH: { value: H }, uBase: { value: at.y }, uSeed: { value: seed }, uVein: { value: this.lite ? 0 : 1 }, uGround: { value: ground }, uR: { value: R },
    });
    for (let i = 0; i < layers; i++) {
      const geo = new THREE.CylinderGeometry(1, 1.08, 1, 36, 1, true); geo.translate(0, 0.5, 0);
      const m = base(i * 0.37 + 0.11, 0); mats.push(m);
      const mesh = new THREE.Mesh(geo, m); mesh.scale.set(R * (1 - i * 0.28), H * (1 - i * 0.08), R * (1 - i * 0.28)); mesh.frustumCulled = false; grp.add(mesh);
    }
    const gm = base(0.77, 1); mats.push(gm);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 36), gm); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; disc.scale.setScalar(R * 1.12); disc.frustumCulled = false; grp.add(disc);
    const st = { e: 0, grow: 0 };
    this.timed(grp, life, (p) => {
      const t = p * life, a = clamp01(t / 0.55) * clamp01((life - t) / 0.7);
      const g = easeOut(clamp01(t / 0.7)); st.grow = g;
      grp.rotation.y = t * 0.18;
      grp.scale.set(0.35 + 0.65 * g, 0.2 + 0.8 * g, 0.35 + 0.65 * g);
      for (const m of mats) { m.uniforms.uA.value = a; m.uniforms.uE.value = st.e; }
    });
    return { obj: grp, st };
  }

  /** Chemical crystallisation ring: elongated bipyramids that grow from the floor with staggered overshoot. */
  crystals(at: THREE.Vector3, R: number, n: number, life: number, tall = 1): Handle {
    const grp = new THREE.Group(); grp.position.copy(at);
    const geo = new THREE.OctahedronGeometry(1, 0); geo.translate(0, 1, 0);
    const mats: THREE.ShaderMaterial[] = [], list: { m: THREE.Mesh; w: number; h: number; t0: number }[] = [];
    const count = this.lite ? Math.ceil(n * 0.6) : n;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25, r = R * (0.8 + Math.random() * 0.35);
      const big = i % 4 === 0;
      const m = this.mat(CRYSTAL_FS, { uC: { value: hdr(i % 3 ? COMBO.green : COMBO.cyan, 1.0) }, uC2: { value: C(0x06403a) }, uHot: { value: hdr(COMBO.white, 1.2) }, uE: { value: 0 }, uSeed: { value: Math.random() } }, THREE.NormalBlending);
      m.depthWrite = true; mats.push(m);
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
      const radial = new V3(Math.cos(a), 0, Math.sin(a)), tilt = 0.18 + Math.random() * 0.35;
      mesh.position.set(radial.x * r, 0, radial.z * r);
      mesh.quaternion.setFromUnitVectors(UP, radial.clone().multiplyScalar(Math.sin(tilt)).addScaledVector(UP, Math.cos(tilt)).normalize());
      const w = (big ? 0.55 : 0.28) * (0.8 + Math.random() * 0.5), h = (big ? 2.2 : 1.1) * tall * (0.8 + Math.random() * 0.5);
      mesh.scale.setScalar(0.001); grp.add(mesh); list.push({ m: mesh, w, h, t0: 0.15 + (i / count) * 0.7 + Math.random() * 0.1 });
    }
    const st = { e: 0 };
    this.timed(grp, life, (p) => {
      const t = p * life, out = clamp01((life - t) / 0.35);
      for (const c of list) { const u = clamp01((t - c.t0) / 0.38), g = u <= 0 ? 0.001 : Math.max(0.001, easeOutBack(u) * out); c.m.scale.set(c.w * g, c.h * 0.5 * g, c.w * g); }
      for (const m of mats) { m.uniforms.uE.value = st.e; m.uniforms.uA.value = out; }
    });
    return { obj: grp, st };
  }

  /** Zenku's reagent flask flying on a path; removed on landing. */
  vial(path: (u: number) => THREE.Vector3, dur: number, color: number, delay = 0) {
    const grp = new THREE.Group();
    const glass = new THREE.MeshStandardMaterial({ color: 0xbff8ff, emissive: 0x2a8c9a, emissiveIntensity: 0.7, flatShading: true, transparent: true, opacity: 0.78, roughness: 0.2 });
    const liquid = new THREE.MeshBasicMaterial({ color: hdr(color, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const cork = new THREE.MeshStandardMaterial({ color: 0xd98a3a, emissive: 0x5a2a0a, emissiveIntensity: 0.6, flatShading: true });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), glass), neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.24, 6), glass);
    neck.position.y = 0.26; const liq = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), liquid), stop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.11), cork); stop.position.y = 0.4;
    grp.add(body, neck, liq, stop);
    this.timed(grp, dur, (p) => { grp.position.copy(path(p)); grp.rotation.set(p * 18, p * 7, p * 11); }, delay);
    return grp;
  }

  /** Ironotic's recon drone: dark alloy body, spinning ghost rotors, cyan eye + emitter. `upd` places it. */
  drone(life: number, upd: (g: THREE.Group, p: number, dt: number) => void, delay = 0) {
    const grp = new THREE.Group();
    const alloy = new THREE.MeshStandardMaterial({ color: 0x1d2c38, emissive: 0x0b2c3a, emissiveIntensity: 0.8, flatShading: true, roughness: 0.4, metalness: 0.4 });
    const eye = new THREE.MeshBasicMaterial({ color: hdr(COMBO.cyan, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const gold = new THREE.MeshStandardMaterial({ color: 0xfbc168, emissive: 0x6a3a0a, emissiveIntensity: 0.7, flatShading: true });
    const rotorM = new THREE.MeshBasicMaterial({ color: hdr(COMBO.cyan, 1.3), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.62), alloy), cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), gold);
    cap.position.y = 0.14; const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), eye); lens.position.y = -0.14;
    grp.add(hull, cap, lens);
    const rotors: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4, arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.07), alloy);
      arm.position.set(Math.cos(a) * 0.4, 0.04, Math.sin(a) * 0.4); arm.rotation.y = -a; grp.add(arm);
      const rot = new THREE.Mesh(new THREE.CircleGeometry(0.34, 6), rotorM); rot.rotation.x = -Math.PI / 2; rot.position.set(Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72); grp.add(rot); rotors.push(rot);
    }
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6, 1, true), new THREE.MeshBasicMaterial({ color: hdr(COMBO.cyan, 1.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.y = -0.5; cone.rotation.x = Math.PI; grp.add(cone);
    this.timed(grp, life, (p, dt) => { for (let i = 0; i < 4; i++) rotors[i].rotation.z += (i % 2 ? 1 : -1) * 38 * dt; upd(grp, p, dt); }, delay);
    return grp;
  }

  /** A laser edge between two live points; reveals from A toward B. */
  laser(pa: () => THREE.Vector3, pb: () => THREE.Vector3, r: number, life: number, o: { c1?: number; c2?: number; reveal?: number; delay?: number; seed?: number } = {}) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); geo.translate(0, 0.5, 0);
    const seed = o.seed ?? Math.random() * 9;
    const m = this.mat(LASER_FS, { uC: { value: hdr(o.c1 ?? COMBO.cyan, 1.8) }, uC2: { value: C(o.c2 ?? COMBO.deep) }, uLen: { value: 1 }, uProg: { value: 0 }, uSeed: { value: seed } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const reveal = o.reveal ?? 0.35;
    this.timed(mesh, life, (p) => {
      const t = p * life, A = pa(), B = pb(), w = r * (0.85 + 0.15 * Math.sin(t * 40 + seed));
      this.align(mesh, A, B, w); m.uniforms.uLen.value = A.distanceTo(B);
      m.uniforms.uProg.value = clamp01(t / reveal); m.uniforms.uA.value = clamp01((life - t) / 0.4);
    }, o.delay ?? 0);
    return mesh;
  }

  /** Hexagonal scan ring sweeping a cage; trailing ghosts give the hologram sweep. */
  scanRing(at: THREE.Vector3, R: number, y0: number, y1: number, life: number, color: number, sweeps = 2) {
    const grp = new THREE.Group(); grp.position.copy(at);
    const geo = new THREE.RingGeometry(0.93, 1, 6, 1); const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(color, 2.4 - i * 0.5), transparent: true, opacity: 1 - i * 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.scale.setScalar(R); rings.push(m); grp.add(m);
    }
    this.timed(grp, life, (p) => {
      const u = (p * sweeps) % 1, tri = u < 0.5 ? u * 2 : 2 - u * 2, env = clamp01(p * 6) * clamp01((1 - p) * 6), dirn = u < 0.5 ? 1 : -1;
      rings.forEach((m, i) => { m.position.y = y0 + (y1 - y0) * tri - dirn * i * 0.2; (m.material as THREE.MeshBasicMaterial).opacity = (1 - i * 0.24) * env; });
    });
    return grp;
  }

  // ================================================================== ACT II
  private texFor(key: string, make: () => HTMLCanvasElement) {
    let t = this.tex.get(key);
    if (!t) {
      if (this.g.headless || typeof document === 'undefined') t = new THREE.Texture();
      else { t = new THREE.CanvasTexture(make()); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
      this.tex.set(key, t);
    }
    return t;
  }

  private drawInk(text: string, seed: number): HTMLCanvasElement {
    const W = 512, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
    const rnd = (() => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
    const family = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS","Marker Felt",cursive';
    let size = 50; x.font = `700 ${size}px ${family}`;
    const w0 = x.measureText(text).width; if (w0 > W - 70) { size = Math.floor(size * (W - 70) / w0); x.font = `700 ${size}px ${family}`; }
    const total = x.measureText(text).width; let px = (W - total) / 2; const base = 98;
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = 'rgba(90,230,200,0.85)'; x.lineWidth = 2.4;
    for (let k = 0; k < 2; k++) { x.beginPath(); x.moveTo(14 + rnd() * 5, 22 + rnd() * 5); x.lineTo(W - 14 - rnd() * 5, 20 + rnd() * 5); x.lineTo(W - 16 - rnd() * 5, H - 22 - rnd() * 5); x.lineTo(16 + rnd() * 5, H - 20 - rnd() * 5); x.closePath(); x.stroke(); }
    x.fillStyle = 'rgb(201,255,233)'; x.textBaseline = 'alphabetic';
    for (const ch of text) {
      const mw = x.measureText(ch).width; x.save(); x.translate(px + mw / 2, base + (rnd() - 0.5) * 8); x.rotate((rnd() - 0.5) * 0.16);
      x.fillText(ch, -mw / 2, 0); x.fillText(ch, -mw / 2 + 0.8, 0.6); x.restore(); px += mw * 1.02;
    }
    x.strokeStyle = 'rgb(255,192,99)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(40, base + 18); x.bezierCurveTo(W * 0.3, base + 26 + rnd() * 6, W * 0.6, base + 10 - rnd() * 6, W - 46, base + 20); x.stroke();
    x.beginPath(); x.moveTo(W - 70, 44); x.lineTo(W - 38, 44); x.lineTo(W - 48, 36); x.moveTo(W - 38, 44); x.lineTo(W - 48, 52); x.stroke();
    return c;
  }

  private drawHolo(text: string, seed: number): HTMLCanvasElement {
    const W = 512, H = 160, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
    const rnd = (() => { let s = seed * 7919 + 1013; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
    x.strokeStyle = 'rgba(255,255,255,0.9)'; x.fillStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 3;
    const br = (ax: number, ay: number, sx: number, sy: number) => { x.beginPath(); x.moveTo(ax, ay + sy * 22); x.lineTo(ax, ay); x.lineTo(ax + sx * 30, ay); x.stroke(); };
    br(10, 10, 1, 1); br(W - 10, 10, -1, 1); br(10, H - 10, 1, -1); br(W - 10, H - 10, -1, -1);
    x.lineWidth = 1; x.globalAlpha = 0.5; x.beginPath(); x.moveTo(50, 12); x.lineTo(W - 50, 12); x.moveTo(50, H - 12); x.lineTo(W - 50, H - 12); x.stroke(); x.globalAlpha = 1;
    // top band (canvas y < 32) is recoloured amber by the shader
    x.font = '700 15px "Courier New",monospace'; x.fillText(`IRONOTIC//SYNC-${((seed * 977) % 4096 | 0).toString(16).toUpperCase().padStart(3, '0')}`, 22, 27);
    x.fillRect(W - 120, 20, 70, 5); x.fillRect(W - 120, 28, 44, 3);
    let size = 44; x.font = `800 ${size}px "Courier New",monospace`;
    const w0 = x.measureText(text).width; if (w0 > W - 90) { size = Math.floor(size * (W - 90) / w0); x.font = `800 ${size}px "Courier New",monospace`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, 84); x.textAlign = 'left';
    x.font = '600 11px "Courier New",monospace'; x.globalAlpha = 0.6;
    let row = ''; for (let i = 0; i < 38; i++) row += '0123456789ABCDEF'[(rnd() * 16) | 0]; x.fillText(row, 24, H - 22);
    x.globalAlpha = 0.9; x.strokeRect(W - 150, H - 30, 120, 10); x.fillRect(W - 148, H - 28, 116 * (0.55 + rnd() * 0.42), 6);
    for (let i = 0; i < 9; i++) { x.globalAlpha = 0.55; x.fillRect(16, 44 + i * 8, i % 3 ? 5 : 10, 2); x.fillRect(W - 21 - (i % 3 ? 0 : 5), 44 + i * 8, i % 3 ? 5 : 10, 2); }
    return c;
  }

  /**
   * One formula sheet = a stack of three planes (parallax depth) sharing the handwriting→hologram shader.
   * `upd(group, p, dt, st)`: place the group and drive st.write (0..1 pen), st.morph (0..1 rewrite), st.a (alpha).
   */
  sheet(idx: number, width: number, life: number, upd: (g: THREE.Group, p: number, dt: number, st: { write: number; morph: number; a: number }) => void, delay = 0): THREE.Group {
    const f = FORMULAS[idx % FORMULAS.length];
    const ink = this.texFor(`ink${idx}`, () => this.drawInk(f.hand, idx + 1)), holo = this.texFor(`holo${idx}`, () => this.drawHolo(f.holo, idx + 3));
    const grp = new THREE.Group(), mats: THREE.ShaderMaterial[] = [], layers = this.lite ? 1 : 3;
    const geo = new THREE.PlaneGeometry(width, width * 160 / 512);
    for (let i = 0; i < layers; i++) {
      const m = new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: NOISE + SHEET_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: {
          tInk: { value: ink }, tHolo: { value: holo }, uCI: { value: hdr(COMBO.ink, 1.0) }, uCH: { value: hdr(COMBO.cyan, 1.0) }, uCA: { value: hdr(COMBO.gold, 1.0) },
          uRes: { value: new THREE.Vector2(128, 40) }, uWrite: { value: 0 }, uMorph: { value: 0 }, uA: { value: 1 }, uT: this.fx.timeU, uSeed: { value: idx * 1.7 + 0.3 }, uLayer: { value: i === 0 ? 1 : i === 1 ? 0.22 : 0.1 },
        },
      });
      mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.position.z = -i * 0.09; mesh.frustumCulled = false; grp.add(mesh);
    }
    const st = { write: 0, morph: 0, a: 1 };
    this.timed(grp, life, (p, dt) => {
      upd(grp, p, dt, st);
      for (const m of mats) { m.uniforms.uWrite.value = st.write; m.uniforms.uMorph.value = st.morph; m.uniforms.uA.value = st.a; }
    }, delay);
    return grp;
  }

  /** "ĐỒNG BỘ 10.000.000.000%" pixel counter. Drive with `st.v` (0..1). */
  counter(life: number, upd: (g: THREE.Mesh, p: number, st: { v: number; a: number }) => void): THREE.Mesh | null {
    if (this.g.headless || typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 64;
    const x = cv.getContext('2d')!; const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    const m = new THREE.MeshBasicMaterial({ map: tex, color: hdr(COMBO.white, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.72), m); mesh.frustumCulled = false;
    const st = { v: 0, a: 1 }; let last = -1;
    const draw = (v: number) => {
      const n = Math.floor(10_000_000_000 * v), s = n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '%';
      x.clearRect(0, 0, 320, 64); x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(2, 2, 316, 60);
      x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2; x.strokeRect(2, 2, 316, 60);
      x.fillStyle = 'rgba(255,200,110,1)'; x.font = '700 11px "Courier New",monospace'; x.fillText('ĐỒNG BỘ TRÍ TUỆ · ZENKU ⇄ IRONOTIC', 10, 16);
      x.fillStyle = '#fff'; x.font = '800 27px "Courier New",monospace'; x.textAlign = 'right'; x.fillText(s, 306, 50); x.textAlign = 'left';
      x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillRect(10, 54, 160 * v, 4); tex.needsUpdate = true;
    };
    draw(0);
    this.timed(mesh, life, (p) => {
      upd(mesh, p, st); const q = Math.round(st.v * 120) / 120;
      if (q !== last) { last = q; draw(q); }
      m.opacity = st.a;
    });
    return mesh;
  }

  /** Zenku's prism amplifier: glass triangular prism + copper coils that snap in; `st.e` charges it. */
  prism(life: number, upd: (g: THREE.Group, p: number, dt: number) => void): Handle {
    const grp = new THREE.Group();
    const pm = this.mat(PRISM_FS, { uE: { value: 0 } }, THREE.NormalBlending);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 3, 1), pm); grp.add(glass);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: hdr(COMBO.cyan, 3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); grp.add(edges);
    const copper = new THREE.MeshStandardMaterial({ color: COMBO.copper, emissive: 0x7a3a10, emissiveIntensity: 0.9, flatShading: true, metalness: 0.5, roughness: 0.4 });
    const coils: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.045, 5, 18), copper); c.rotation.x = Math.PI / 2; c.position.y = -0.55 + i * 0.55; coils.push(c); grp.add(c); }
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 6, s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), copper); s.position.set(Math.cos(a) * 0.66, 0, Math.sin(a) * 0.66); grp.add(s); }
    const st = { e: 0 };
    this.timed(grp, life, (p, dt) => {
      const t = p * life, g = Math.max(0.001, easeOutBack(clamp01(t / 0.45)));
      glass.scale.setScalar(g); edges.scale.copy(glass.scale);
      coils.forEach((c, i) => { const u = easeOut(clamp01((t - i * 0.07) / 0.4)); c.scale.setScalar(Math.max(0.001, 0.5 + 0.5 * u)); c.position.y = (-0.55 + i * 0.55) * u; });
      glass.rotation.y = edges.rotation.y = t * (1.2 + st.e * 6); coils.forEach((c, i) => { c.rotation.z = t * (i % 2 ? 3 : -3) * (1 + st.e * 2); });
      pm.uniforms.uE.value = st.e; (edges.material as THREE.LineBasicMaterial).color.copy(hdr(COMBO.cyan, 3 + st.e * 3));
      upd(grp, p, dt);
    });
    return { obj: grp, st };
  }

  /** Arc-reactor schematic: counter-rotating torus gyros + hex bezel facing the beam. `st.e` 0..1 energy. */
  reactor(at: () => THREE.Vector3, face: THREE.Vector3, life: number): Handle {
    const grp = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [];
    const mk = (geo: THREE.BufferGeometry, col: number) => { const m = new THREE.MeshBasicMaterial({ color: hdr(col, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); mats.push(m); const mesh = new THREE.Mesh(geo, m); grp.add(mesh); return mesh; };
    const g1 = mk(new THREE.TorusGeometry(0.55, 0.022, 4, 28), COMBO.cyan), g2 = mk(new THREE.TorusGeometry(0.72, 0.018, 4, 28), COMBO.gold), g3 = mk(new THREE.TorusGeometry(0.9, 0.016, 4, 28), COMBO.green);
    const hex = mk(new THREE.RingGeometry(1.0, 1.07, 6, 1), COMBO.white);
    const core = mk(new THREE.IcosahedronGeometry(0.2, 0), COMBO.white);
    const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), face.clone().normalize());
    const st = { e: 0 };
    this.timed(grp, life, (p) => {
      const t = p * life, e = st.e, spin = 1 + e * 5, env = clamp01(t / 0.25) * clamp01((life - t) / 0.3);
      grp.position.copy(at()); grp.quaternion.copy(q);
      g1.rotation.set(t * 2.2 * spin, t * 1.1 * spin, 0); g2.rotation.set(-t * 1.6 * spin, 0.8 + t * spin, 0.3); g3.rotation.set(0.5 + t * spin, -t * 1.9 * spin, t * 0.6);
      hex.rotation.z = t * 0.8 * spin; hex.scale.setScalar((0.55 + 0.6 * e) * (1 + 0.05 * Math.sin(t * 24)));
      core.scale.setScalar(0.6 + 1.6 * e + 0.2 * Math.sin(t * 30)); core.rotation.set(t * 4, t * 3, 0);
      grp.scale.setScalar(0.55 + 0.6 * e);
      for (const m of mats) m.opacity = env * (0.35 + 0.3 * e);
    });
    return { obj: grp, st };
  }

  /** Billboarded pixel lens flare: core + cross + diagonal streaks + shock ring. */
  flare(at: THREE.Vector3 | (() => THREE.Vector3), size: number, life: number, c1: number = COMBO.cyan, c2: number = COMBO.deep, delay = 0) {
    const get = typeof at === 'function' ? at : () => at;
    const m = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: NOISE + FLARE_FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC: { value: hdr(c1, 1.7) }, uC2: { value: C(c2) }, uA: { value: 1 }, uPix: { value: 34 }, uK: { value: 0 } },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; mesh.renderOrder = 20;
    this.timed(mesh, life, (p) => {
      mesh.position.copy(get()); const s = size * (0.35 + 0.65 * easeOut(clamp01(p * 3.2)));
      mesh.scale.setScalar(s); m.uniforms.uA.value = (1 - p) * (1 - p) * 1.1; m.uniforms.uK.value = easeOut(p) * 1.8;
    }, delay, true);
    return mesh;
  }

  // ================================================================== ACT III
  /**
   * Unibeam → prism → optical cannon. Layers: white core, cyan plasma, neon-green helix, fresnel halo, plus a
   * train of hexagonal resonator rings. `taper` < 1 starts the beam narrow at the prism and flares to full width.
   */
  cannon(from: THREE.Vector3, to: THREE.Vector3, r: number, life: number, o: { taper?: number; delay?: number; grow?: number } = {}): THREE.Group {
    const grp = new THREE.Group(); grp.position.copy(from);
    const len = from.distanceTo(to), taper = o.taper ?? 1, grow = o.grow ?? 0.16;
    grp.quaternion.setFromUnitVectors(UP, new V3().subVectors(to, from).normalize());
    const spec: { k: number; s: number; c1: number; c2: number; hot?: number }[] = [
      { k: 0.3, s: 3, c1: COMBO.white, c2: COMBO.cyan, hot: 2.2 },
      { k: 0.74, s: 0, c1: COMBO.cyan, c2: COMBO.deep, hot: 1.3 },
      { k: 1.0, s: 1, c1: COMBO.green, c2: 0x063a22, hot: 1.3 },
      { k: 1.45, s: 2, c1: COMBO.cyan, c2: 0x0b5a52, hot: 1.0 },
    ];
    const layers = this.lite ? spec.slice(0, 3) : spec, mats: THREE.ShaderMaterial[] = [], metas: { m: THREE.Mesh; k: number }[] = [];
    for (const L of layers) {
      const geo = new THREE.CylinderGeometry(1, taper, 1, 20, 1, true); geo.translate(0, 0.5, 0);
      const m = this.mat(BEAM_FS, { uC: { value: hdr(L.c1, L.hot ?? 1.7) }, uC2: { value: C(L.c2) }, uS: { value: L.s }, uLen: { value: len }, uGrow: { value: 0 } });
      mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.scale.set(r * L.k, len, r * L.k); grp.add(mesh); metas.push({ m: mesh, k: L.k });
    }
    const rings: { m: THREE.Mesh; i: number }[] = [], nR = this.lite ? 4 : 8, ringGeo = new THREE.TorusGeometry(1, 0.05, 3, 6);
    for (let i = 0; i < nR; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: hdr(i % 2 ? COMBO.green : COMBO.white, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = Math.PI / 2; m.frustumCulled = false; rings.push({ m, i }); grp.add(m);
    }
    this.timed(grp, life, (p) => {
      const t = p * life, g = clamp01(t / grow), end = clamp01((life - t) / 0.55), w = Math.max(0.001, (0.82 + 0.18 * end) * end * (1 + 0.05 * Math.sin(t * 60)));
      for (let i = 0; i < metas.length; i++) { mats[i].uniforms.uGrow.value = g; mats[i].uniforms.uA.value = clamp01(end * 1.3); const k = metas[i].k; metas[i].m.scale.set(r * k * w, len, r * k * w); }
      for (const ring of rings) {
        const u = (t * 0.85 + ring.i / nR) % 1, y = u * len * g, rad = (taper + (1 - taper) * u) * r * 1.75 * w;
        ring.m.position.set(0, y, 0); ring.m.scale.setScalar(Math.max(0.001, rad)); ring.m.rotation.z = t * 2 + ring.i;
        (ring.m.material as THREE.MeshBasicMaterial).opacity = (1 - u * 0.8) * end * step(u, g);
      }
    }, o.delay ?? 0);
    return grp;
  }

  /** Spectral braid: thin cyan/green/white beams that start on a small helix around the prism and converge on the focus. */
  braid(from: () => THREE.Vector3, focus: () => THREE.Vector3, n: number, life: number, delay = 0) {
    const count = this.lite ? Math.ceil(n / 2) : n, tmpA: THREE.Vector3[] = [], tmpB: THREE.Vector3[] = [];
    const cols = [COMBO.cyan, COMBO.green, COMBO.white];
    for (let i = 0; i < count; i++) {
      tmpA.push(new V3()); tmpB.push(new V3());
      this.laser(() => {
        const f = from(), tg = focus(), d = tg.clone().sub(f).normalize(), u = new V3().crossVectors(d, UP).normalize(), v = new V3().crossVectors(u, d);
        const ph = i / count * Math.PI * 2 + this.fx.timeU.value * 3;
        return tmpA[i].copy(f).addScaledVector(u, Math.cos(ph) * 0.55).addScaledVector(v, Math.sin(ph) * 0.55);
      }, () => {
        const f = from(), tg = focus(), d = tg.clone().sub(f), L = d.length(); d.normalize();
        return tmpB[i].copy(tg).addScaledVector(d, Math.max(8, L)).addScaledVector(new V3().crossVectors(d, UP).normalize(), Math.sin(i * 2.1 + this.fx.timeU.value * 2) * 1.3);
      }, 0.075, life, { c1: cols[i % 3], c2: COMBO.deep, reveal: 0.25, delay, seed: i * 1.3 });
    }
  }

  /** Hexagonal shock ring (ground or facing a normal). */
  hexRing(at: THREE.Vector3, r1: number, color: number, life: number, o: { normal?: THREE.Vector3; delay?: number; thick?: number } = {}) {
    const geo = new THREE.RingGeometry(1 - (o.thick ?? 0.12), 1, 6, 1);
    const m = new THREE.MeshBasicMaterial({ color: hdr(color, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at); mesh.frustumCulled = false;
    if (o.normal) mesh.quaternion.setFromUnitVectors(new V3(0, 0, 1), o.normal.clone().normalize()); else { mesh.rotation.x = -Math.PI / 2; mesh.position.y = Math.max(0.07, at.y); }
    this.timed(mesh, life, (p) => { const s = Math.max(0.01, r1 * easeOut(p)); mesh.scale.setScalar(s); m.opacity = Math.pow(1 - p, 1.3); mesh.rotateZ(0.012); }, o.delay ?? 0);
    return mesh;
  }

  /** Eroding plasma sphere: white-hot → cyan → neon green → teal, dissolving in pixel cells. */
  plasmaSphere(at: THREE.Vector3, r1: number, life: number, delay = 0) {
    const m = this.mat(PLASMA_FS, { uC: { value: hdr(COMBO.cyan, 1.4) }, uC2: { value: C(0x0a6a5a) }, uHot: { value: hdr(COMBO.white, 1.6) }, uP: { value: 0 } });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); mesh.position.copy(at); mesh.frustumCulled = false;
    const green = this.mat(PLASMA_FS, { uC: { value: hdr(COMBO.green, 1.4) }, uC2: { value: C(0x0a5a30) }, uHot: { value: hdr(COMBO.white, 1.4) }, uP: { value: 0 } });
    const mesh2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), green); mesh2.position.copy(at); mesh2.frustumCulled = false;
    this.timed(mesh, life, (p) => { const s = Math.max(0.01, r1 * (0.25 + 0.75 * easeOut(clamp01(p * 2.4)))); mesh.scale.setScalar(s); m.uniforms.uP.value = clamp01((p - 0.15) / 0.85); }, delay);
    this.timed(mesh2, life * 0.8, (p) => { const s = Math.max(0.01, r1 * 1.35 * (0.2 + 0.8 * easeOut(clamp01(p * 2)))); mesh2.scale.setScalar(s); green.uniforms.uP.value = clamp01(0.2 + p * 0.8); }, delay);
    return mesh;
  }

  /** Vertical plasma column (explosion pillar). */
  column(at: THREE.Vector3, r: number, h: number, life: number, delay = 0) {
    const geo = new THREE.CylinderGeometry(1, 1.4, 1, 16, 1, true); geo.translate(0, 0.5, 0);
    const m = this.mat(BEAM_FS, { uC: { value: hdr(COMBO.cyan, 1.8) }, uC2: { value: C(COMBO.deep) }, uS: { value: 0 }, uLen: { value: h }, uGrow: { value: 1 } });
    const g2 = this.mat(BEAM_FS, { uC: { value: hdr(COMBO.green, 1.6) }, uC2: { value: C(0x053a22) }, uS: { value: 1 }, uLen: { value: h }, uGrow: { value: 1 } });
    const a = new THREE.Mesh(geo, m), b = new THREE.Mesh(geo, g2); a.position.copy(at); b.position.copy(at); a.frustumCulled = b.frustumCulled = false;
    this.timed(a, life, (p) => { const w = r * (0.4 + 0.9 * p) * (1 - p * 0.3); a.scale.set(w, h * easeOut(clamp01(p * 4)), w); m.uniforms.uA.value = 1 - p * p; }, delay);
    this.timed(b, life, (p) => { const w = r * 1.5 * (0.4 + 0.9 * p); b.scale.set(w, h * easeOut(clamp01(p * 3.4)), w); g2.uniforms.uA.value = (1 - p) * 0.9; }, delay);
  }

  /**
   * Melts and disintegrates the victim. The real fighter is hidden by the caller; this draws a live-synced clone
   * (same pose every frame) with the melt shader. Drive st.melt / st.dis (0..1).
   */
  melt(v: Player, dir: THREE.Vector3, life: number): Handle {
    v.root.updateMatrixWorld(true);
    const clone = v.root.clone(true), bs = v.root.scale.clone();
    const kill: THREE.Object3D[] = [], pairs: [THREE.Object3D, THREE.Object3D][] = [];
    const walk = (a: THREE.Object3D, b: THREE.Object3D) => { pairs.push([a, b]); for (let i = 0; i < a.children.length && i < b.children.length; i++) walk(a.children[i], b.children[i]); };
    walk(v.root, clone);
    const m = this.mat(MELT_FS, { uMelt: { value: 0 }, uDis: { value: 0 }, uBase: { value: v.pos.y }, uH: { value: 2.3 }, uDir: { value: dir.clone().normalize() } }, THREE.NormalBlending);
    m.transparent = false; m.depthWrite = true; m.side = THREE.FrontSide;
    clone.traverse(c => {
      if (c.userData.noGhost) kill.push(c);
      const mesh = c as THREE.Mesh; if (mesh.isMesh || (c as THREE.Line).isLine) { (mesh as THREE.Mesh).material = m; mesh.castShadow = false; }
    });
    kill.forEach(c => c.parent?.remove(c));
    const st = { melt: 0, dis: 0 };
    this.timed(clone, life, () => {
      for (const [a, b] of pairs) { if (a === v.root) continue; b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); b.visible = a.visible; }
      clone.position.copy(v.root.position); clone.quaternion.copy(v.root.quaternion);
      const s = st.melt; clone.scale.set(bs.x * (1 + 0.2 * s), bs.y * (1 - 0.34 * s * s), bs.z * (1 + 0.2 * s));
      m.uniforms.uMelt.value = st.melt; m.uniforms.uDis.value = st.dis; m.uniforms.uBase.value = v.pos.y;
    });
    return { obj: clone, st };
  }
}

const cache = new WeakMap<object, ComboFX>();
/** One ComboFX per ArtVFX (and thus per Game). Released with the art. */
export function comboFx(g: Game, key: object, onRelease: (fn: () => void) => void): ComboFX {
  let c = cache.get(key);
  if (!c) { c = new ComboFX(g); cache.set(key, c); const inst = c; onRelease(() => inst.release()); }
  return c;
}
