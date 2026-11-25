import * as THREE from 'three';
import { hand } from './blocking';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, ease, easeIn, easeOut } from './kit';
import type { Pose } from '../rig';

/* =====================================================================================
 * TATZUMAKI — TÂM VỰC · THIÊN THẠCH  ·  "Telekinesis Cataclysm"
 *
 * One authored rig (`Cataclysm`) owns every layer of this Ultimate Art and is registered as a
 * single timed FX object, so round resets, K.O. and director aborts dispose all of it at once.
 *
 *   L1  emerald aura around Tatzumaki (flame sheath + counter-rotating spiral sleeve)
 *   L2  ground pressure vortex (log-spiral arms + contracting ripples) and gyroscope rings
 *   L3  three nested tornado funnels with sharp spiral wave bands
 *   L4  26 angular boulders torn out of the ground: mass-weighted orbit, shudder, crush
 *   L5  gathered rubble → faceted meteor (cracked, lit from inside, heated earth around cracks)
 *   L6  screen-space refraction: swirl on the victim, gravity pinch on the meteor, heat haze
 *   L7  seismic finale: rigid-body chunks with bounce/friction, shock rings, dust, gravel
 *
 * Trigger, damage budget (100), duration (6.4 s) and the single `finish()` are unchanged.
 * ===================================================================================== */

const EM = 0x89efc5, JADE = 0x19c98a, HOT = 0xff8e3a, DEEP = 0x0a2a1c;
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
/** soft window: rises across a0→a1, falls across b0→b1 */
const win = (t: number, a0: number, a1: number, b0: number, b1: number) => sstep(a0, a1, t) * (1 - sstep(b0, b1, t));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ poses (hands + head tilt)
type V3 = [number, number, number];
const T = (p: Pose, head: V3, extra: Pose = {}): Pose => ({ ...p, ...extra, head });
const POSE = {
  gather: T(P.castOne, [-0.12, 0.12, 0.34]),                 // one hand lifts, head cocked: bored contempt
  tear: T(P.cast, [-0.3, 0, -0.28]),                          // both palms up, wrenching the ground free
  wringA: T(P.castOne, [-0.1, -0.2, 0.3], { spine: [0.1, 0.5, 0] }),
  wringB: T(P.palm, [0.05, 0.2, -0.3]),                       // palm shoves the vortex round
  crush: T(P.slashDown, [0.2, 0, 0.18]),                      // fists close: the cage collapses
  sky: T(P.cast, [-0.5, 0, 0.16]),                            // chin up, arms reaching for the sky
  drop: T(P.slashDown, [0.12, 0, 0.3]),                       // hand chops down: meteor released
  smirk: T(P.cross, [-0.28, 0.25, 0.34]),                     // arms folded, looking down her nose
};

// ------------------------------------------------------------------ GLSL
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<3;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;

/** Faceted, flat-lit stone. Cracks are ridged 3D noise: emerald core, white-hot centre, heated-earth halo. */
const ROCK_VS = `varying vec3 vL; varying vec3 vW;
void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const ROCK_FS = NOISE + `
uniform vec3 uBase; uniform vec3 uEm; uniform vec3 uHot; uniform float uGlow; uniform float uSeed; uniform float uT; uniform float uCrack;
varying vec3 vL; varying vec3 vW;
void main(){
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 vd = normalize(cameraPosition - vW); if (dot(n, vd) < 0.0) n = -n;
  vec3 L = normalize(vec3(0.45, 0.85, 0.3));
  float lit = floor((dot(n, L)*0.5+0.5)*4.0)/3.0;
  vec3 p = vL*uCrack + uSeed*13.0;
  float strata = sin(vL.y*6.0 + uSeed*20.0 + fbm3(p*0.7)*4.0)*0.5+0.5;
  vec3 base = uBase * mix(0.72, 1.12, step(0.55, strata)) * mix(0.82, 1.12, vn3(p*3.0));
  float r = 1.0 - abs(fbm3(p)*2.0 - 1.0);
  float crack = smoothstep(0.958, 0.978, r);
  float halo  = smoothstep(0.915, 0.958, r) * (1.0 - crack);
  float pulse = 0.75 + 0.25*sin(uT*5.0 + uSeed*30.0 + vL.y*3.0);
  float g = clamp(uGlow, 0.0, 1.0);
  vec3 col = base * (0.4 + 0.8*lit) * mix(0.7, 1.0, n.y*0.5+0.5);
  col += uHot * halo * uGlow * 0.85;
  col = mix(col, uEm*(1.3 + 1.5*pulse), crack*g);
  col = mix(col, vec3(1.0), crack*smoothstep(0.982, 0.994, r)*g*0.7);
  float rim = pow(1.0 - max(dot(n, vd), 0.0), 3.0);
  col += uEm * rim * uGlow * 0.5;
  gl_FragColor = vec4(col, 1.0);
}`;

const WAVE_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
/** spiral wave bands (mode 0) or rising flame tongues (mode 1) on a lathe surface; banded, hard-edged, HDR core only. */
const WAVE_FS = NOISE + `
uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; uniform float uArms; uniform float uTwist; uniform float uSpeed; uniform float uMode; uniform float uDir;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  float f = abs(dot(vN, vV));
  vec2 q = vec2(floor(vUv.x*112.0)/112.0, floor(vUv.y*72.0)/72.0);
  float h = q.y;
  float n = fbm(vec2(q.x*9.0*uDir + uT*0.35, h*5.0 - uT*(uMode > 0.5 ? 2.2 : 0.7)));
  float s;
  if (uMode < 0.5) {
    float ph = fract(q.x*uArms*uDir + h*uTwist - uT*uSpeed + n*0.35);
    s = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.10, 0.30, ph));
    s *= 0.55 + 0.9*n;
  } else {
    float tongues = 0.5 + 0.5*sin(q.x*38.0 + n*5.0 + uT*2.0*uDir);
    s = smoothstep(0.52, 0.78, n*(1.2 - h) + 0.3*tongues);
  }
  float env = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.78, 1.0, h));
  float b = band(s*env, 4.0);
  if (b < 0.01) discard;
  vec3 c = mix(uC2, uC, b);
  c = mix(c, vec3(1.0), step(0.99, b)*0.55);
  gl_FragColor = vec4(c*(0.45 + 1.9*b)*uA*(0.4 + 0.6*(1.0 - f*0.6)), 1.0);
}`;

const DISC_FS = NOISE + `
uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5; float r = length(p)*2.0; if (r > 1.0 || r < 0.06) discard;
  float a = atan(p.y, p.x);
  float n = fbm(vec2(a*2.0, r*6.0 - uT));
  float arm = fract(a*3.0/6.2831853 + log(r + 0.08)*2.2 - uT*0.55);
  float spiral = smoothstep(0.0, 0.05, arm) * (1.0 - smoothstep(0.09, 0.22, arm));
  float ripple = smoothstep(0.88, 0.97, sin(r*34.0 + uT*5.5)) * 0.8;
  float s = (spiral*0.9 + ripple*(0.4 + 0.6*n)) * smoothstep(0.06, 0.25, r) * (1.0 - smoothstep(0.8, 1.0, r));
  float b = band(s, 4.0); if (b < 0.01) discard;
  vec3 c = mix(uC2, uC, b);
  gl_FragColor = vec4(c*(0.5 + 1.8*b)*uA, 1.0);
}`;

const FIELD_FS = NOISE + `
uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  float f = pow(1.0 - abs(dot(vN, vV)), 2.0);
  float ph = fract(vUv.x*7.0 + vUv.y*5.0 - uT*0.9 + fbm(vUv*vec2(10.0,6.0) + uT*0.3)*0.4);
  float spiral = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.12, 0.3, ph));
  float b = band(f*0.9 + spiral*0.6*(0.4 + f), 4.0); if (b < 0.5) discard;
  gl_FragColor = vec4(mix(uC2, uC, b)*(0.3 + 1.3*b)*uA, 1.0);
}`;

function shader(fs: string, vs: string, uniforms: Record<string, THREE.IUniform>, side: THREE.Side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uA: { value: 0 }, uT: { value: 0 }, ...uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side, fog: false });
}

// ------------------------------------------------------------------ procedural geometry
const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** angular stone: icosphere with per-direction radial jitter, non-uniform stretch and planar cuts → hard facets. */
function craggy(detail: number, jag: number, stretch: V3, seed: number, cuts = 2) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const planes = Array.from({ length: cuts }, (_, i) => new THREE.Vector3(hash3(seed, i, 1) - 0.5, hash3(seed, i, 2) - 0.5, hash3(seed, i, 3) - 0.5).normalize());
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    const qx = Math.round(d.x * 400), qy = Math.round(d.y * 400), qz = Math.round(d.z * 400);
    let k = 1 + jag * (hash3(qx + seed, qy, qz) - 0.5) * 2;
    for (const n of planes) { const dp = d.dot(n); if (dp > 0.5) k *= 1 - (dp - 0.5) * 0.9; }
    pos.setXYZ(i, d.x * k * stretch[0], d.y * k * stretch[1], d.z * k * stretch[2]);
  }
  geo.computeVertexNormals();
  return geo;
}
function funnel(H: number, r0: number, r1: number, power: number, steps = 24) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) { const u = i / steps; pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(u, power), H * u)); }
  return new THREE.LatheGeometry(pts, 72);
}

interface Rock { m: THREE.Mesh; mat: THREE.ShaderMaterial; i: number; a0: number; d0: number; size: number; rOrb: number; h: number; tear: number; crush: number; spin: THREE.Vector3; from: THREE.Vector3 | null; gone: boolean; dir: number; w0: number }
interface Rubble { m: THREE.Mesh; mat: THREE.ShaderMaterial; start: number; dur: number; from: THREE.Vector3; ctl: THREE.Vector3; spin: THREE.Vector3; size: number; gone: boolean }
interface Chunk { m: THREE.Mesh; mat: THREE.ShaderMaterial; v: THREE.Vector3; w: THREE.Vector3; size: number; rest: boolean; born: number }
interface Wave { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }

const ROCK_COLORS = [0x8a7458, 0x6e5a44, 0x9a8466, 0x5c4c3c, 0x7d6a58];

class Cataclysm {
  readonly root = new THREE.Group();
  private geos: THREE.BufferGeometry[];
  private rocks: Rock[] = []; private rubble: Rubble[] = []; private chunks: Chunk[] = [];
  private meteor: THREE.Mesh; private meteorMat: THREE.ShaderMaterial; private field: Wave; private column: Wave;
  private funnels: Wave[] = []; private auras: Wave[] = []; private disc: Wave; private rings: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; tilt: number; spin: number }[] = [];
  private impacted = false; private lastDust = 0; private lastTrail = 0; private lastGravel = 0;
  private vc = new THREE.Vector3();
  readonly meteorPos = new THREE.Vector3();

  constructor(private s: ArtScene) {
    const o = s.origin;
    this.geos = [craggy(1, 0.42, [1.25, 0.8, 1], 1), craggy(1, 0.38, [1, 0.7, 1.35], 2), craggy(1, 0.46, [1.1, 1.1, 0.8], 3), craggy(0, 0.35, [1.3, 0.75, 1], 4), craggy(1, 0.4, [0.85, 1.25, 0.9], 5)];
    const N = 26;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2 + rnd(-0.12, 0.12), d0 = rnd(7.5, 13.5), size = i % 7 === 0 ? rnd(1.7, 2.3) : rnd(0.7, 1.5);
      const mat = this.rockMat(ROCK_COLORS[i % ROCK_COLORS.length], i * 0.173 + 0.1, 1.3);
      const m = new THREE.Mesh(this.geos[i % this.geos.length], mat); m.scale.setScalar(size); m.castShadow = true; m.visible = false;
      m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
      this.rocks.push({ m, mat, i, a0, d0, size, rOrb: 4.3 + (i % 5) * 0.55 + size * 0.45, h: rnd(-1.8, 3.2), tear: 0.95 + (i / N) * 0.8 + rnd(0, 0.05), crush: 2.7 + i * 0.011, spin: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(2.6 / (0.6 + size)), from: null, gone: false, dir: 1, w0: 2.1 - size * 0.3 });
      this.root.add(m);
    }
    for (let i = 0; i < 22; i++) {
      const a = rnd(0, 6.28), d = rnd(9, 16), size = rnd(0.35, 0.85);
      const mat = this.rockMat(ROCK_COLORS[i % 5], i * 0.31 + 0.5, 1.6, 1);
      const m = new THREE.Mesh(this.geos[(i + 2) % this.geos.length], mat); m.scale.setScalar(size); m.visible = false;
      const from = new THREE.Vector3(o.x + Math.cos(a) * d, 0.4, o.z + Math.sin(a) * d);
      this.rubble.push({ m, mat, start: 2.85 + i * 0.032, dur: rnd(0.6, 0.9), from, ctl: new THREE.Vector3(o.x + Math.cos(a + 0.9) * d * 0.5, rnd(8, 16), o.z + Math.sin(a + 0.9) * d * 0.5), spin: new THREE.Vector3(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)), size, gone: false });
      this.root.add(m);
    }
    // the meteor: a big faceted, cracked mass; its field shell carries the telekinetic spiral
    this.meteorMat = this.rockMat(0x7a6448, 7.7, 2.3, 0);
    this.meteor = new THREE.Mesh(craggy(2, 0.3, [1.15, 0.92, 1], 11, 3), this.meteorMat); this.meteor.castShadow = true; this.meteor.visible = false; this.root.add(this.meteor);
    const fmat = shader(FIELD_FS, WAVE_VS, { uC: { value: col(EM, 1.4) }, uC2: { value: col(DEEP, 1) } });
    const fm = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), fmat); fm.visible = false; this.root.add(fm); this.field = { mesh: fm, mat: fmat };
    this.column = this.wave(funnel(30, 2.2, 7.5, 1.3), 0, 6, 9, 1, 3.4, EM, JADE);
    // L3 tornado funnels
    this.funnels = [
      this.wave(funnel(20, 1.8, 10.2, 1.6), 0, 5, 6, 1, 2.6, EM, JADE),
      this.wave(funnel(15, 1.3, 7.0, 1.5), 0, 7, -8, -1, 3.4, 0xd8fff0, EM),
      this.wave(funnel(11, 0.9, 4.6, 1.4), 0, 3, 5, 1, 4.6, 0xffffff, JADE),
    ];
    this.funnels.forEach(f => f.mesh.position.set(o.x, 0.05, o.z));
    // L1 aura: flame sheath + spiral sleeve around the caster
    this.auras = [
      this.wave(funnel(3.4, 0.62, 0.78, 1.0, 12), 1, 0, 0, 1, 2.0, EM, JADE),
      this.wave(funnel(3.0, 0.5, 0.95, 1.4, 12), 0, 4, 7, -1, 5.0, 0xffffff, EM),
    ];
    // L2 ground vortex + gyroscope rings
    const dmat = shader(DISC_FS, WAVE_VS, { uC: { value: col(EM, 1.5) }, uC2: { value: col(JADE, 0.5) } });
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dmat); dm.rotation.x = -Math.PI / 2; dm.position.set(o.x, 0.09, o.z); dm.visible = false; this.root.add(dm); this.disc = { mesh: dm, mat: dmat };
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: col(i === 1 ? 0xffffff : EM, 2.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022 + i * 0.006, 6, 72), mat); m.visible = false; this.root.add(m);
      this.rings.push({ m, mat, tilt: i * 1.05 + 0.3, spin: (i % 2 ? -1 : 1) * (1.4 + i * 0.4) });
    }
    // L7 chunk pool (rigid bodies, spawned at impact)
    for (let i = 0; i < 38; i++) {
      const size = i < 4 ? rnd(0.95, 1.5) : rnd(0.28, 0.75);
      const mat = this.rockMat(ROCK_COLORS[i % 5], i * 0.7 + 0.3, 1.4, 1);
      const m = new THREE.Mesh(this.geos[i % this.geos.length], mat); m.scale.setScalar(size); m.castShadow = true; m.visible = false;
      this.chunks.push({ m, mat, v: new THREE.Vector3(), w: new THREE.Vector3(), size, rest: false, born: 0 });
      this.root.add(m);
    }
  }

  private rockMat(base: number, seed: number, crack: number, glow = 0) {
    return new THREE.ShaderMaterial({ vertexShader: ROCK_VS, fragmentShader: ROCK_FS, fog: false, uniforms: { uBase: { value: col(base) }, uEm: { value: col(EM) }, uHot: { value: col(HOT) }, uGlow: { value: glow }, uSeed: { value: seed }, uT: { value: 0 }, uCrack: { value: crack } } });
  }
  private wave(geo: THREE.BufferGeometry, mode: number, arms: number, twist: number, dir: number, speed: number, c1: number, c2: number): Wave {
    const mat = shader(WAVE_FS, WAVE_VS, { uC: { value: col(c1, 1.5) }, uC2: { value: col(c2, 0.55) }, uArms: { value: arms }, uTwist: { value: twist }, uSpeed: { value: speed }, uMode: { value: mode }, uDir: { value: dir } });
    const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.frustumCulled = false; this.root.add(mesh);
    return { mesh, mat };
  }

  private meteorAt(t: number) {
    const o = this.s.origin, fall = easeIn(clamp01((t - 3.7) / 0.75));
    return this.meteorPos.set(o.x, lerp(21 + Math.sin(t * 3) * 0.25, 1.9, fall), o.z);
  }

  update(dt: number) {
    const s = this.s, t = s.t, o = s.origin, c = s.c, v = s.v, fx = s.g.fx, T0 = fx.timeU.value as number;
    const vy = v.pos.y;
    this.vc.set(v.pos.x, vy + 1.1, v.pos.z);
    const setT = (m: THREE.ShaderMaterial) => { m.uniforms.uT.value = T0; };

    // ---- L1 aura
    const aura = win(t, 0.05, 0.6, 4.9, 5.9) * (1 + 0.45 * win(t, 2.9, 3.2, 4.0, 4.5));
    this.auras.forEach((a, i) => {
      a.mesh.visible = aura > 0.02; a.mesh.position.set(c.pos.x, c.pos.y + (i ? 0.1 : 0), c.pos.z);
      a.mesh.rotation.y = c.root.rotation.y; a.mesh.scale.set(1 + aura * 0.16, 1 + aura * 0.28, 1 + aura * 0.16);
      a.mat.uniforms.uA.value = Math.min(0.8, aura * 0.6); setT(a.mat);
    });
    // ---- L2 ground pressure vortex + gyro rings (contract around the victim)
    const dA = win(t, 0.15, 1.0, 2.85, 3.15), dI = this.impacted ? 1 - sstep(4.45, 5.4, t) : 0;
    const dr = this.impacted ? lerp(3, 24, easeOut(clamp01((t - 4.45) / 0.9))) : lerp(13, 8.5, ease(clamp01(t / 2.8)));
    this.disc.mesh.visible = dA > 0.02 || dI > 0.02;
    this.disc.mesh.scale.setScalar(dr); this.disc.mat.uniforms.uA.value = Math.max(dA, dI) * 1.1; setT(this.disc.mat);
    const gy = win(t, 1.9, 2.15, 2.8, 2.95), gr = lerp(6.8, 1.8, easeIn(clamp01((t - 1.9) / 0.95)));
    this.rings.forEach((r, i) => {
      r.m.visible = gy > 0.02; r.m.position.copy(this.vc); r.m.scale.setScalar(gr * (1 - i * 0.12));
      r.m.rotation.set(r.tilt, t * r.spin, i * 0.6); r.mat.opacity = gy;
    });
    // ---- L3 tornado funnels: spin up with the tearing, collapse on the crush
    const tor = win(t, 1.0, 1.7, 2.8, 3.1), collapse = 1 - 0.6 * sstep(2.7, 3.1, t);
    this.funnels.forEach((f, i) => {
      f.mesh.visible = tor > 0.02; f.mesh.scale.set(collapse, 1 + 0.1 * Math.sin(t * 4 + i), collapse);
      f.mesh.rotation.y = t * (0.6 + i * 0.25) * (i === 1 ? -1 : 1); f.mat.uniforms.uA.value = tor * (0.75 - i * 0.12); setT(f.mat);
    });
    // ---- L4 boulders
    for (const r of this.rocks) {
      const tt = t - r.tear; setT(r.mat);
      if (r.gone || tt < 0) { r.m.visible = false; continue; }
      r.m.visible = true;
      const u = clamp01(tt / 0.75), rise = ease(u);
      if (t < r.crush) {
        const ang = r.a0 + r.dir * (r.w0 * tt + 0.5 * 3.0 * Math.pow(Math.max(0, t - 1.6), 2));
        const rad = lerp(r.d0, r.rOrb, rise) * (1 - 0.3 * ease(clamp01((t - 2.0) / 0.7)));
        const y = lerp(-r.size * 0.4, vy + r.h, rise) + Math.sin(ang * 1.3 + r.i) * 0.7 * u;
        const jit = (1 - u) * 0.2;
        r.m.position.set(o.x + Math.cos(ang) * rad + (Math.random() - 0.5) * jit, Math.max(-0.3, y), o.z + Math.sin(ang) * rad + (Math.random() - 0.5) * jit);
        r.mat.uniforms.uGlow.value = clamp01(tt / 0.9) * 0.95 + 0.12 * Math.sin(t * 9 + r.i);
        const k = dt * (u < 1 ? 0.5 : 1);
        r.m.rotation.x += r.spin.x * k; r.m.rotation.y += r.spin.y * k; r.m.rotation.z += r.spin.z * k;
      } else {
        if (!r.from) r.from = r.m.position.clone();
        const cu = clamp01((t - r.crush) / 0.28);
        r.m.position.lerpVectors(r.from, this.vc, easeIn(cu));
        r.m.scale.setScalar(r.size * (1 - 0.35 * cu)); r.mat.uniforms.uGlow.value = 1.1;
        r.m.rotation.x += r.spin.x * dt * 2; r.m.rotation.y += r.spin.y * dt * 2;
        if (cu >= 1) { r.gone = true; r.m.visible = false; this.burst(r); }
      }
    }
    // ---- L5 rubble gathers, the meteor forms
    for (const q of this.rubble) {
      setT(q.mat);
      const u = (t - q.start) / q.dur;
      if (u < 0 || q.gone) { q.m.visible = false; continue; }
      if (u >= 1) { q.gone = true; q.m.visible = false; continue; }
      q.m.visible = true;
      const e = easeIn(u) * 0.6 + u * 0.4, mp = this.meteorAt(t), a = 1 - e;
      q.m.position.set(a * a * q.from.x + 2 * a * e * q.ctl.x + e * e * mp.x, a * a * q.from.y + 2 * a * e * q.ctl.y + e * e * mp.y, a * a * q.from.z + 2 * a * e * q.ctl.z + e * e * mp.z);
      q.m.rotation.x += q.spin.x * dt; q.m.rotation.y += q.spin.y * dt; q.m.scale.setScalar(q.size * (1 - 0.5 * u));
    }
    const mAlive = t >= 3.0 && t < 4.45;
    this.meteor.visible = mAlive; this.field.mesh.visible = mAlive; this.column.mesh.visible = mAlive && t > 3.8;
    if (mAlive) {
      const mp = this.meteorAt(t), form = easeOut(clamp01((t - 3.0) / 0.75)), R = 5.4 * lerp(0.2, 1, form);
      this.meteor.position.copy(mp); this.meteor.scale.setScalar(R);
      this.meteor.rotation.y += dt * 0.35; this.meteor.rotation.x += dt * 0.18;
      this.meteorMat.uniforms.uGlow.value = 0.35 + 0.8 * form + 0.15 * Math.sin(t * 14); setT(this.meteorMat);
      this.field.mesh.position.copy(mp); this.field.mesh.scale.setScalar(R * 1.22); this.field.mat.uniforms.uA.value = 0.35 + 0.3 * form; setT(this.field.mat);
      this.column.mesh.position.copy(mp); this.column.mesh.position.y += R * 0.4; this.column.mat.uniforms.uA.value = sstep(3.8, 4.15, t) * 0.6; setT(this.column.mat);
      // gravity pinch tracks the falling mass; its lens narrows the arena around it
      s.g.post.warpKey('tz-met', mp, 2, 10 + R, 0.55 + 0.4 * form, 0.15);
    }
    // ---- L6 refraction on the victim + heat shimmer around Tatzumaki
    const swirl = win(t, 0.3, 1.1, 3.0, 3.4) * (0.45 + 0.45 * sstep(1.9, 2.8, t));
    if (swirl > 0.02) s.g.post.warpKey('tz-vic', this.vc, 0, 6.5, swirl, 0.15);
    if (aura > 0.1) s.g.post.warpKey('tz-c', c.pos.clone().setY(c.pos.y + 1.4), 1, 3.4, 0.55 * Math.min(1, aura), 0.15);
    // ---- ambient emitters (only while time advances)
    if (dt > 0 && t > 1.0 && t < 2.9 && t - this.lastDust > 0.22) {
      this.lastDust = t;
      s.vfx.particles({ at: o.clone().setY(0.3), n: 120, spread: 'ring', radius: rnd(5, 9), speed: 3.5, life: 1.1, swirl: 2.4, gravity: -3, size: 0.24, colors: [0xd8c8a8, EM], drag: 1.1 });
    }
    if (dt > 0 && t > 1.1 && t < 2.8 && t - this.lastTrail > 0.1) {
      this.lastTrail = t;
      const r = this.rocks[Math.floor(Math.random() * this.rocks.length)];
      if (r.m.visible && !r.gone) s.vfx.particles({ at: r.m.position.clone(), n: 14, spread: 'sphere', speed: 2, life: 0.5, size: 0.14, colors: [0xffffff, EM], drag: 2 });
    }
    if (dt > 0 && this.impacted && t < 5.9 && t - this.lastGravel > 0.22) {
      this.lastGravel = t;
      s.vfx.particles({ at: o.clone().add(V(rnd(-6, 6), 11, rnd(-6, 6))), n: 60, spread: 'sphere', radius: 6, speed: 2, gravity: 22, life: 1.0, size: 0.2, colors: [0xcdbba0, 0x6e5a44], drag: 0.4 });
    }
    // ---- L7 rigid-body chunks
    if (!this.impacted && t >= 4.45) this.impact();
    if (this.impacted) this.stepChunks(dt, t, T0);
    // sky darkens while the meteor is called, never beyond a gentle pressure
    const sky = win(t, 2.95, 3.4, 4.4, 4.7); if (sky > 0.01) s.g.darkA = Math.max(s.g.darkA, 0.32 * sky);
  }

  private burst(r: Rock) {
    const s = this.s, at = r.m.position.clone();
    if (r.i % 2 === 0) s.vfx.shards(at, 6, ROCK_COLORS[r.i % 5], 8, 1.3, { kind: 'tetra', size: 0.9 });
    if (r.i % 3 === 0) { s.vfx.particles({ at, n: 36, spread: 'sphere', speed: 9, life: 0.5, size: 0.14, colors: [0xffffff, EM], drag: 2.5 }); s.hit(0.02, { sfx: 'light', power: 0.5 }); }
    if (r.i % 5 === 0) s.g.shake(0.12);
  }

  private impact() {
    this.impacted = true;
    const s = this.s, o = s.origin, born = s.t;
    for (const k of this.chunks) {
      const a = rnd(0, Math.PI * 2), sp = rnd(5, 17) / Math.sqrt(0.6 + k.size * 0.5);
      k.m.visible = true; k.born = born; k.rest = false;
      k.m.position.set(o.x + Math.cos(a) * rnd(0.3, 2.8), rnd(0.6, 2.8), o.z + Math.sin(a) * rnd(0.3, 2.8));
      k.v.set(Math.cos(a) * sp, rnd(7, 19) / (0.7 + k.size * 0.4), Math.sin(a) * sp);
      k.w.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(9 / (0.5 + k.size));
      k.m.scale.setScalar(k.size);
    }
  }

  private stepChunks(dt: number, t: number, T0: number) {
    for (const k of this.chunks) {
      if (!k.m.visible) continue;
      k.mat.uniforms.uT.value = T0;
      const age = t - k.born, p = k.m.position;
      // cooling: heated stone dims from white-green to dull ember over ~2.4 s
      k.mat.uniforms.uGlow.value = Math.max(0.12, 1.15 - age * 0.42);
      const fade = 1 - sstep(5.75, 6.3, t); k.m.scale.setScalar(Math.max(0.001, k.size * fade)); if (fade <= 0.01) k.m.visible = false;
      if (dt <= 0) continue;
      if (!k.rest) {
        k.v.y -= 26 * dt; p.addScaledVector(k.v, dt);
        k.m.rotation.x += k.w.x * dt; k.m.rotation.y += k.w.y * dt; k.m.rotation.z += k.w.z * dt;
        const floor = k.size * 0.5;
        if (p.y < floor) {
          p.y = floor;
          if (Math.abs(k.v.y) > 3.2) {
            k.v.y *= -0.32; k.v.x *= 0.62; k.v.z *= 0.62; k.w.multiplyScalar(0.55);
            if (k.size > 0.9) { this.s.g.shake(0.14); this.s.vfx.particles({ at: p.clone().setY(0.3), n: 26, spread: 'disc', speed: 6, life: 0.8, size: 0.32, colors: [0xcdbba0, 0x7a6448], drag: 2, gravity: 1 }); }
          } else { k.v.y = 0; k.rest = true; }
        }
      } else { k.v.x *= Math.pow(0.02, dt); k.v.z *= Math.pow(0.02, dt); p.x += k.v.x * dt; p.z += k.v.z * dt; k.w.multiplyScalar(Math.pow(0.05, dt)); k.m.rotation.y += k.w.y * dt; }
    }
  }
}

// ------------------------------------------------------------------ the Art
export const huyenvanCataclysm: ArtDef = {
  id: 'huyenvan', name: 'TÂM VỰC · THIÊN THẠCH', vi: 'Vạn lực quy về một điểm — thiên tai giáng thế', style: 'space',
  trigger: { kind: 'field', range: 10, radius: 10, time: 0.55 }, dmg: 100, dur: 6.4, col: [EM, 0xffffff, DEEP],
  motif: { notes: [0, 5, 9, 14], base: 440, type: 'sine' },
  script(s) {
    const { c, v, col: cl } = s, g = s.g;
    const O = () => s.origin;
    const mid = () => c.pos.clone().lerp(O(), 0.5);
    const shot = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend: number) => s.cam({ pos, look, fov, blend });
    const cat = () => s.vars.cat as Cataclysm;

    // ---- rig + opening: one hand lifts, the head tilts, the foe leaves the ground
    s.at(0, () => {
      s.vars.cat = new Cataclysm(s);
      s.vfx.solid(() => cat().root, 0x7a6448, cl[0], 6.6, (_o, _a, dt) => cat().update(dt), 0.1);
      s.pose(v, P.float); s.pose(c, POSE.gather);
      s.vfx.glyph(s.vpos(1.5), 2.4, cl[0], 'wave', 5.5, { vertical: true, face: s.fwd.clone().negate(), follow: () => s.vpos(1.2) });
      s.vfx.glyph(c.pos.clone().setY(0.08), 3.2, cl[0], 'rune', 2.4);
      s.sfx.voidHum(2.4); s.sfx.riser(0.9, 90, 700, 'sine', 0.12);
      s.grade(0x0c3a2a, 0.22); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.12);
      shot(() => c.pos.clone().addScaledVector(s.fwd, -2.8).addScaledVector(s.right, 1.5).setY(0.55 + c.pos.y * 0.4), () => mid().setY(2.4 + v.pos.y * 0.4), 54, 0.12);
    });
    s.span(0, 1, u => { v.pos.y = easeOut(u) * 4.2; c.pos.y = easeOut(u) * 1.4; });
    s.every(0.1, 0.9, 0.16, () => s.vfx.particles({ at: c.pos.clone().setY(c.pos.y + 0.2), n: 16, spread: 'up', speed: 3, life: 0.9, size: 0.12, colors: [0xffffff, cl[0]], drag: 1.2 }));
    // front low-angle on her face: the arrogant tilt
    s.at(.5, () => shot(() => c.pos.clone().addScaledVector(s.fwd, 3.3).addScaledVector(s.right, 1.1).setY(0.5), () => c.pos.clone().setY(c.pos.y + 2.5), 38, 0.18));

    // ---- tear: wrench the stage out of the ground
    s.at(0.92, () => {
      s.pose(c, POSE.tear); s.pose(v, P.float);
      s.sfx.rumble(2.2, 0.45); s.sfx.stone();
      shot(() => { const a = Math.atan2(s.fwd.x, s.fwd.z) + 2.4 + (s.t - 0.92) * 0.34; return V(O().x + Math.sin(a) * 17, 1.3 + (s.t - 0.92) * 0.5, O().z + Math.cos(a) * 17); }, () => O().clone().setY(4.6), 58, 0.5);
    });
    s.every(0.95, 1.8, 0.075, i => {
      const a = (i * 2.399) % (Math.PI * 2), d = rnd(7.5, 13), p = O().clone().add(V(Math.cos(a) * d, 0, Math.sin(a) * d));
      if (i % 3 === 0) { g.world.deform(p.x, p.z, 1.8, 0.7, 2.6, 'dent'); g.world.tint(p.x, p.z, 1.5, 0x1b2a1c, 0.8, 0.01); }
      g.fx.dustPuff(p, 5, 0xb8a890, 1.2);
      if (i % 4 === 0) { s.sfx.stone(); g.shake(0.1); }
    });
    // ---- wring: palms drive the vortex, space twists
    s.at(2.0, () => {
      s.sfx.riser(0.85, 120, 1500, 'sawtooth', 0.1); s.sfx.whoosh(0.8, 1800, 0.3);
      // Inward spiral matches the wring without orbiting all the way across the duel axis.
      shot(() => { const a = Math.atan2(s.fwd.x, s.fwd.z) + 1.0 - (s.t - 2.0) * 0.9; return V(O().x + Math.sin(a) * 8.5, v.pos.y * 0.5 + 0.8, O().z + Math.cos(a) * 8.5); }, () => s.vpos(0.6), 48, 0.35);
    });
    s.every(2.0, 2.85, 0.28, i => { s.pose(c, i % 2 ? POSE.wringB : POSE.wringA); g.fx.chargeIn(s.vpos(1), cl[0], 3, 3.2); });
    s.span(2.0, 2.85, () => { v.root.rotation.y += 0.22; });
    s.at(2.4, () => s.vfx.shock(s.vpos(1), 6, cl[0], 0.6, { r0: 1 }));
    // ---- crush: the orbit collapses onto the foe
    s.at(2.7, () => { s.pose(c, POSE.crush); s.pose(v, P.hurt); s.sfx.crack(); });
    s.at(2.9, () => {
      s.stop(0.09); s.flash(0.4); s.sfx.boom(0.8); s.hit(0.17, { sfx: 'huge', power: 1.2 });
      s.vfx.shock(s.vpos(1), 7, cl[0], 0.45); s.vfx.shock(s.vpos(1), 10, cl[1], 0.35);
      s.vfx.shards(s.vpos(1), 40, 0x8a7458, 12, 1.8, { kind: 'tetra', size: 1.5 });
      s.vfx.shards(s.vpos(1), 24, 0x9bffd5, 14, 1.4, { kind: 'crystal', size: 1.2, emissive: 0x39ffb0 });
      g.post.shockAt(s.vpos(1), 1.1, 1.2, 0.6);
    });

    // ---- sky: arms reach up, a meteor is assembled from the stage itself
    s.at(3.0, () => {
      s.pose(c, POSE.sky); s.pose(v, P.float);
      s.sfx.riser(1.4, 70, 1300, 'sawtooth', 0.12); s.sfx.voidHum(1.6); s.sfx.rumble(1.6, 0.4);
      s.vfx.glyph(c.pos.clone().setY(0.1), 4.2, cl[0], 'star', 1.6);
      shot(() => c.pos.clone().addScaledVector(s.fwd, -4.2).addScaledVector(s.right, 2.0).setY(0.5), () => O().clone().setY(14.5), 68, 0.35);
    });
    s.span(3.0, 3.9, u => { c.pos.y = lerp(1.4, 2.4, ease(u)); });
    s.span(3.0, 4.2, u => { v.pos.y = 4.2 + Math.sin(u * 40) * 0.18 * u; v.root.rotation.y += 0.12; });
    s.at(3.55, () => s.vfx.shock(O().clone().setY(21), 9, cl[0], 0.7));
    s.every(3.0, 3.9, 0.3, () => g.shake(0.1));
    // ---- release: the hand falls, matter drags the foe down with it
    s.at(3.75, () => { s.pose(c, POSE.drop); s.sfx.whoosh(0.7, 900, 0.45); s.sfx.riser(0.7, 200, 60, 'sawtooth', 0.14); });
    s.span(3.8, 4.4, u => { v.pos.y = lerp(4.2, 0, easeIn(u)); });
    s.at(3.88, () => shot(() => O().clone().addScaledVector(s.right, 12).addScaledVector(s.fwd, -3).setY(0.45), () => cat().meteorPos.clone().lerp(O().clone().setY(2), 0.15), 52, 0.1));
    s.at(4.2, () => { s.slow(0.35, 0.45); s.vfx.shock(O().clone().setY(0.1), 12, cl[0], 0.5, { ground: true }); });

    // ---- cataclysm: the seismic impact at the exact contact point
    s.at(4.45, () => {
      const o = O();
      s.stop(0.14); s.flash(0.75); g.shake(1.1); g.post.impactFrame(0.07, cl[0]); s.sfx.boom(1.8); s.sfx.crack(); s.sfx.rumble(2.4, 0.6); s.sfx.gong(58);
      s.vfx.crater(o, 8.5, 0x0a2418);
      g.world.tint(o.x, o.z, 9, 0x10382a, 1, 0.02);
      s.vfx.shock(o.clone().setY(0.1), 24, cl[0], 0.95, { ground: true });
      s.vfx.shock(o.clone().setY(0.12), 18, cl[1], 0.7, { ground: true, delay: 0.08 });
      s.vfx.shock(o.clone().setY(0.14), 32, 0x19c98a, 1.2, { ground: true, delay: 0.2 });
      s.vfx.shock(o.clone().setY(1.5), 12, cl[0], 0.5);
      g.post.shockAt(o.clone().setY(1), 1.7, 1.15, 0.95);
      g.fx.light(o.clone().setY(3), cl[0], 34, 0.55, 22);
      s.vfx.particles({ at: o.clone().setY(0.4), n: 900, spread: 'disc', speed: 21, life: 2.0, drag: 1.2, gravity: 1.5, size: 0.5, colors: [0xcdbba0, 0x6e5a44] });
      s.vfx.particles({ at: o.clone().setY(0.4), n: 700, spread: 'cone', dir: V(0, 1, 0), cone: 0.5, speed: 17, life: 2.4, drag: 0.9, gravity: 5, size: 0.46, colors: [0xe8dcc0, 0x8a7458] });
      s.vfx.particles({ at: o.clone().setY(1), n: 520, spread: 'sphere', speed: 25, life: 1.1, drag: 1.8, gravity: 10, size: 0.12, colors: [0xffffff, cl[0]] });
      s.vfx.shards(o.clone().setY(1), 50, 0x7a6448, 15, 2.2, { kind: 'box', size: 1.7, up: 1.3 });
      s.finish({ kb: 5, up: 4 });
      shot(() => O().clone().addScaledVector(s.right, 19).addScaledVector(s.fwd, -6).setY(3.2), () => O().clone().setY(2.6), 54, 0.04);
    });
    // aftershocks ripple outward through the floor
    s.every(4.5, 5.3, 0.14, i => { const o = O(), r = 3 + i * 2.6; g.world.deform(o.x, o.z, r, 0.55, 1.1, 'ring'); if (i % 2 === 0) g.shake(0.35 * (1 - i / 7)); });
    s.every(4.5, 5.0, 0.2, () => g.fx.dustPuff(O().clone().add(V(rnd(-5, 5), 0, rnd(-5, 5))), 6, 0xb8a890, 1.6));
    s.at(4.9, () => { s.pose(c, POSE.smirk); shot(() => O().clone().addScaledVector(s.right, 26).addScaledVector(s.fwd, -10).setY(7 + (s.t - 4.9) * 2.2), () => O().clone().setY(2.2), 58, 0.5); });
    s.span(4.9, 5.5, u => { c.pos.y = lerp(2.4, 0, easeIn(u)); });
    s.at(5.45, () => {
      s.sfx.shimmer(1.2, 1500);
      shot(() => c.pos.clone().addScaledVector(s.fwd, 3.6).addScaledVector(s.right, 2.4).setY(0.7), () => c.pos.clone().setY(c.pos.y + 2.3), 40, 0.5);
    });
  },
};
