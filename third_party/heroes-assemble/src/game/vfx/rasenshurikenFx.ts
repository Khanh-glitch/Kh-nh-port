import * as THREE from 'three';
import type { FX } from '../fx';

/* =====================================================================================
 *  RASENSHURIKEN TOOLKIT — Noruta's 3v3 Ultimate Art ("Đa Ảnh · Tinh Hoàn Xoáy").
 *
 *  Every layer has one job and its own material so the picture stays readable:
 *   1. Compressed core      — dense, near-opaque lattice of three interlocking chakra
 *                             streamline families (two counter-rotating helices + one
 *                             meridional ribbon family). White-hot at the viewer-facing
 *                             centre, deep blue at the limb. NORMAL blending → crisp lines.
 *   2. Braid shell          — second lattice rotating the other way so the streams weave.
 *   3. Pressure aura        — thin fresnel skin; the only soft layer.
 *   4. Four wind blades     — PROCEDURAL ROTATIONAL MESH: swept, twisted, lens-section
 *                             aerofoils (not flat planes), edge-lit, with gold tip chakra.
 *   5. Air-cut smear        — per-blade trailing wedge with razor streaks (the white slash).
 *   6. Storm dome / tiers   — nested counter-rotating shells, three tiers of horizontal
 *                             blade rings, a lathe-turned funnel, and GPU air streaks.
 *  Colours are banded (3–5 steps) for the stylised 3D pixel-art look and HDR is kept low
 *  (hot lines ≈ 2.0) so the bloom pass never washes the spiral veins out.
 * ===================================================================================== */

export const PAL = {
  deep: 0x0b4dff, cyan: 0x39c8ff, ice: 0xbdf6ff, white: 0xffffff,
  gold: 0xffa11a, ember: 0xff6410, yellow: 0xffe27a,
} as const;
const col = (hex: number, k = 1) => new THREE.Color(hex).multiplyScalar(k);

const NOISE = /* glsl */`
float rsH(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float rsN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(rsH(i),rsH(i+vec2(1,0)),f.x), mix(rsH(i+vec2(0,1)),rsH(i+vec2(1,1)),f.x), f.y); }
float rsF(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*rsN(p); p=p*2.03+7.1; a*=.5; } return s; }
`;
const VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vP = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix*viewMatrix*w; }
`;

type Uni = Record<string, THREE.IUniform>;
const shader = (fx: FX, fs: string, u: Uni, blending: THREE.Blending, vs = VS) => new THREE.ShaderMaterial({
  vertexShader: vs, fragmentShader: 'uniform float uT;\n' + NOISE + fs, uniforms: { uT: fx.timeU, ...u },
  transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, fog: false,
});

// ------------------------------------------------------------------------------------
//  Procedural aerofoil blade
// ------------------------------------------------------------------------------------
export interface BladeShape { r0?: number; r1?: number; chord?: number; sweep?: number; twist?: number; thick?: number; nu?: number; nv?: number }
/**
 * A scythe-like wind blade lying in the XY plane, growing along +X from r0 to r1 (≈ unit length).
 * The leading edge faces +Y (counter-clockwise spin about +Z). The blade sweeps backwards,
 * narrows to a needle tip, has a lens cross-section (thickness) and a spanwise pitch twist.
 */
export function windBladeGeometry(o: BladeShape = {}) {
  const r0 = o.r0 ?? 0.2, r1 = o.r1 ?? 1, chord = o.chord ?? 0.44, sweep = o.sweep ?? 0.36, twist = o.twist ?? 0.55, thick = o.thick ?? 0.04;
  const nu = o.nu ?? 30, nv = o.nv ?? 8;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, r = r0 + (r1 - r0) * u;
      const w = chord * (0.28 + 0.72 * Math.sin(Math.PI * Math.min(1, u * 0.82 + 0.04))) * Math.pow(Math.max(0, 1 - u), 0.42);
      const yc = -sweep * u * u - 0.05 * Math.sin(u * 7);
      const phi = twist * (u - 0.2);
      for (let j = 0; j <= nv; j++) {
        const v = j / nv;
        const y = yc + w * (0.3 - v);
        const z = (side ? -1 : 1) * thick * Math.pow(Math.sin(Math.PI * v), 0.8) * (1 - 0.45 * u) * (0.6 + w * 2);
        pos.push(r, y * Math.cos(phi) - z * Math.sin(phi), y * Math.sin(phi) + z * Math.cos(phi));
        uv.push(u, v);
      }
    }
  }
  const row = nv + 1, block = (nu + 1) * row;
  for (let side = 0; side < 2; side++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = side * block + i * row + j, b = a + 1, c = a + row, d = c + 1;
    if (side) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
/** Local position of the needle tip of {@link windBladeGeometry} (for ribbon anchors). */
export const bladeTip = (sweep = 0.36) => new THREE.Vector3(1, -sweep, 0);

const BLADE_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform vec3 uGold; uniform float uGoldAmt; uniform float uA; uniform float uFlow;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){
  float u = vUv.x, v = vUv.y;
  float f = abs(dot(normalize(vN), normalize(vV)));
  float lead = smoothstep(0.17, 0.0, v);                    // white-hot cutting edge
  float trail = smoothstep(0.62, 1.0, v);                   // dissolves into the air behind it
  float st = sin(v*52.0 + rsN(vec2(u*8.0 - uT*uFlow, v*5.0))*6.0 - u*12.0);
  float streak = smoothstep(0.6, 0.96, st) * (1.0 - v);     // razor streaks flowing to the tip
  float bands = floor((0.28 + 0.72*(1.0 - v*0.9))*4.0)/4.0; // 4-step toon ramp
  vec3 c = mix(uCol*0.5, uCol, bands) + uHot*(lead*1.9 + streak*0.85);
  c += uGold*uGoldAmt*smoothstep(0.35, 0.9, u)*(1.0 - lead*0.6)*1.45;   // Kurama chakra on the tips
  float a = (1.0 - trail*0.92) * smoothstep(0.0, 0.035, v) * uA;
  a *= 0.78 + 0.22*f;
  if (a < 0.05) discard;
  gl_FragColor = vec4(c*(0.72 + 0.28*f), clamp(a, 0.0, 1.0));
}`;

export function bladeMaterial(fx: FX, o: { col?: number; hot?: number; gold?: number; goldAmt?: number; alpha?: number } = {}) {
  return shader(fx, BLADE_FS, {
    uCol: { value: col(o.col ?? PAL.cyan, 1.25) }, uHot: { value: col(o.hot ?? PAL.white, 1.1) },
    uGold: { value: col(o.gold ?? PAL.gold, 1.2) }, uGoldAmt: { value: o.goldAmt ?? 0.4 },
    uA: { value: o.alpha ?? 1 }, uFlow: { value: 9 },
  }, THREE.NormalBlending);
}

// ------------------------------------------------------------------------------------
//  Lattice sphere (core / braid shell / aura)
// ------------------------------------------------------------------------------------
const LATTICE_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform vec3 uGold; uniform float uGoldAmt; uniform float uSpin; uniform float uAlpha; uniform float uDense; uniform float uFreq;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
float ridge(float x, float w){ return smoothstep(1.0 - w, 1.0, x); }
void main(){
  vec3 p = normalize(vP);
  float t = uT*uSpin;
  float lon = atan(p.z, p.x), lat = asin(clamp(p.y, -1.0, 1.0));
  float a = sin(lon*uFreq + lat*8.0 - t*17.0);              // helix family A
  float b = sin(lon*uFreq - lat*8.0 + t*13.0);              // helix family B (counter-wound)
  vec3 q = vec3(p.y, p.z, p.x);                             // meridional ribbons about another axis
  float c = sin(atan(q.z, q.x)*5.0 + asin(clamp(q.y,-1.0,1.0))*7.0 - t*9.0);
  float la = ridge(a, 0.11), lb = ridge(b, 0.11), lc = ridge(c, 0.13);
  float lines = max(max(la, lb), lc*0.85);
  float nodes = clamp(la*lb + lb*lc + la*lc, 0.0, 1.0);     // bright knots where streams cross
  vec3 N = normalize(vN), V = normalize(vV);
  float ndv = abs(dot(N, V));
  float f = 1.0 - ndv;
  float centre = pow(ndv, 2.4);                              // viewer-facing middle is white-hot
  float body = floor(clamp(0.22 + 0.7*pow(f, 1.5) + 0.3*lines, 0.0, 1.0)*4.0)/4.0;
  vec3 base = mix(uCol*0.55, uCol, body);
  vec3 cc = mix(base, uHot*1.05, centre*uDense) + uHot*(lines*1.35 + nodes*1.9) + uGold*uGoldAmt*lc*0.8;
  float al = clamp(uAlpha*(0.42 + 0.58*f) + (lines + nodes)*0.55*uAlpha + centre*uDense*0.55, 0.0, 1.0);
  gl_FragColor = vec4(cc, al);
}`;
function latticeMaterial(fx: FX, o: { col: number; hot: number; spin: number; alpha: number; dense: number; gold?: number; freq?: number; additive?: boolean }) {
  return shader(fx, LATTICE_FS, {
    uCol: { value: col(o.col, 1.3) }, uHot: { value: col(o.hot, 1.15) }, uGold: { value: col(PAL.gold, 1.2) },
    uGoldAmt: { value: o.gold ?? 0 }, uSpin: { value: o.spin }, uAlpha: { value: o.alpha }, uDense: { value: o.dense }, uFreq: { value: o.freq ?? 6 },
  }, o.additive ? THREE.AdditiveBlending : THREE.NormalBlending);
}

const DISC_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform float uA; uniform float uMode; uniform float uArms; uniform float uR0; uniform float uR1;
varying vec3 vP;
void main(){
  float r = length(vP.xy), ang = atan(vP.y, vP.x);
  float seg = 6.2831853/uArms;
  if (uMode < 0.5) {                                         // air-cut smear behind each blade
    float g = mod(-ang + 0.05, seg)/seg;
    g = floor(g*9.0)/9.0;
    float fade = smoothstep(0.78, 0.0, g);
    float rad = smoothstep(uR0, uR0 + 0.2, r) * smoothstep(uR1, uR1*0.62, r);
    float lines = smoothstep(0.62, 0.95, fract(r*34.0 + ang*2.6));
    float a = fade*fade*rad*(0.3 + 0.7*lines)*uA;
    gl_FragColor = vec4(mix(uCol, uHot, fade*fade*0.85)*1.25*a, a);
  } else {                                                   // dashed orbit ring
    float d = step(0.5, fract(ang/seg));
    float edge = smoothstep(uR0 - 0.01, uR0 + 0.01, r)*smoothstep(uR1 + 0.01, uR1 - 0.01, r);
    float a = d*edge*uA;
    gl_FragColor = vec4(uHot*1.1*a, a);
  }
}`;
const discMaterial = (fx: FX, o: { col: number; hot: number; mode: number; arms: number; r0: number; r1: number }) =>
  shader(fx, DISC_FS, { uCol: { value: col(o.col, 1.1) }, uHot: { value: col(o.hot, 1) }, uA: { value: 1 }, uMode: { value: o.mode }, uArms: { value: o.arms }, uR0: { value: o.r0 }, uR1: { value: o.r1 } }, THREE.AdditiveBlending);

const HALO_FS = /* glsl */`
uniform vec3 uCol; uniform float uA; varying vec2 vUv;
void main(){ vec2 q = vUv*2.0 - 1.0; float r = length(q); if (r > 1.0) discard;
  float g = exp(-r*r*5.0); float rim = smoothstep(0.55, 0.0, abs(r - 0.62))*0.35;
  float b = floor((g + rim)*4.0)/4.0;
  gl_FragColor = vec4(uCol*b*uA, b*uA); }`;

// ------------------------------------------------------------------------------------
//  Rasenshuriken (hand-held / flying / detonating)
// ------------------------------------------------------------------------------------
export interface Rasen {
  root: THREE.Group;
  tips: THREE.Object3D[];
  /** core radius in metres */ core: number;
  /** blade length in metres */ blades: number;
  /** spin in rad/s */ spin: number;
  /** 0..1 master opacity */ alpha: number;
  /** pressure-aura scale multiplier */ aura: number;
  orient(dir: THREE.Vector3): void;
  update(dt: number): void;
}
export function createRasenshuriken(fx: FX, o: { gold?: number } = {}): Rasen {
  const gold = o.gold ?? 0.45;
  const root = new THREE.Group();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader(fx, HALO_FS, { uCol: { value: col(PAL.cyan, 0.9) }, uA: { value: 0.5 } }, THREE.AdditiveBlending));
  halo.renderOrder = 4;
  const sph = new THREE.SphereGeometry(1, 48, 28);
  const innerMat = latticeMaterial(fx, { col: PAL.deep, hot: PAL.white, spin: 1, alpha: 0.95, dense: 1, gold: 0.15, freq: 6 });
  const braidMat = latticeMaterial(fx, { col: PAL.cyan, hot: PAL.ice, spin: -0.8, alpha: 0.55, dense: 0.25, gold, freq: 7, additive: true });
  const auraMat = latticeMaterial(fx, { col: PAL.cyan, hot: PAL.ice, spin: 0.5, alpha: 0.32, dense: 0, gold: gold * 0.8, freq: 4, additive: true });
  const inner = new THREE.Mesh(sph, innerMat), braid = new THREE.Mesh(sph, braidMat), aura = new THREE.Mesh(sph, auraMat);
  inner.renderOrder = 5; braid.renderOrder = 6; aura.renderOrder = 7;
  inner.rotation.set(0.4, 0, 0.3); braid.rotation.set(-0.3, 1, 0.6);

  const axis = new THREE.Group(), spin = new THREE.Group();
  axis.add(spin);
  const geo = windBladeGeometry();
  const bMat = bladeMaterial(fx, { goldAmt: gold });
  const tips: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(geo, bMat); b.rotation.z = i * Math.PI / 2; b.renderOrder = 8; spin.add(b);
    const tip = new THREE.Object3D(); tip.position.copy(bladeTip()); b.add(tip); tips.push(tip);
  }
  const smearMat = discMaterial(fx, { col: PAL.cyan, hot: PAL.white, mode: 0, arms: 4, r0: 0.2, r1: 1 });
  const smear = new THREE.Mesh(new THREE.RingGeometry(0.18, 1.02, 96, 1), smearMat);
  smear.renderOrder = 3; spin.add(smear);
  const ringMat = discMaterial(fx, { col: PAL.gold, hot: PAL.yellow, mode: 1, arms: 24, r0: 0.58, r1: 0.6 });
  const ringBMat = discMaterial(fx, { col: PAL.cyan, hot: PAL.ice, mode: 1, arms: 36, r0: 0.98, r1: 1 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.57, 0.61, 96, 1), ringMat);
  const ringB = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.01, 120, 1), ringBMat);
  ring.renderOrder = ringB.renderOrder = 9;
  axis.add(ring, ringB);
  root.add(halo, inner, braid, aura, axis);

  const Z = new THREE.Vector3(0, 0, 1);
  const haloMat = halo.material as THREE.ShaderMaterial;
  const me: Rasen = {
    root, tips, core: 1, blades: 3.4, spin: 12, alpha: 1, aura: 1,
    orient(dir) { axis.quaternion.setFromUnitVectors(Z, dir.clone().normalize()); },
    update(dt) {
      spin.rotation.z += me.spin * dt;
      ring.rotation.z -= me.spin * 0.45 * dt; ringB.rotation.z += me.spin * 0.2 * dt;
      const c = me.core, A = me.alpha;
      inner.scale.setScalar(Math.max(0.001, c * 0.62)); braid.scale.setScalar(Math.max(0.001, c * 0.86)); aura.scale.setScalar(Math.max(0.001, c * 1.12 * me.aura));
      axis.scale.setScalar(Math.max(0.001, me.blades));
      bMat.uniforms.uA.value = A; innerMat.uniforms.uAlpha.value = 0.95 * A; braidMat.uniforms.uAlpha.value = 0.55 * A; auraMat.uniforms.uAlpha.value = 0.32 * A;
      smearMat.uniforms.uA.value = A * Math.min(1, me.spin / 18);
      ringMat.uniforms.uA.value = A * 0.9; ringBMat.uniforms.uA.value = A * 0.8;
      halo.scale.setScalar(Math.max(0.001, c * 2.4 + me.blades * 0.12)); haloMat.uniforms.uA.value = 0.5 * A;
      if (fx.camera) halo.quaternion.copy(fx.camera.quaternion);
    },
  };
  return me;
}

// ------------------------------------------------------------------------------------
//  Storm dome: nested counter-rotating blade-spiral shells
// ------------------------------------------------------------------------------------
const DOME_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform vec3 uGold; uniform float uGoldAmt; uniform float uA; uniform float uDir; uniform float uRate; uniform float uFreq; uniform float uErode;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 p = normalize(vP);
  float lon = atan(p.z, p.x), h = clamp(p.y, 0.0, 1.0);
  float warp = rsF(vec2(lon*1.5, h*3.0 - uT*0.9))*1.8;
  float s1 = sin(lon*uFreq + h*7.0*uDir - uT*uRate*uDir + warp);
  float cut = smoothstep(0.9, 0.985, s1);                    // razor-thin white blade cuts
  float body = smoothstep(0.3, 0.85, s1)*(0.35 + 0.65*(1.0 - h));
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
  float n = rsF(vec2(lon*3.0 + uT*0.6, h*4.0 - uT*1.1));
  float vis = smoothstep(uErode - 0.06, uErode + 0.06, n + (1.0 - h)*0.18);
  float b = floor(clamp(body*0.75 + f*0.55 + cut, 0.0, 1.0)*4.0)/4.0;
  vec3 c = uCol*b + uHot*cut*1.9 + uGold*uGoldAmt*f*0.9*(0.4 + h);
  float a = (b*0.5 + cut*0.9)*vis*uA;
  gl_FragColor = vec4(c*a, a);
}`;
export interface Dome { root: THREE.Group; update(age: number, life: number, dt: number): void }
export function createStormDome(fx: FX, o: { radius: number; gold?: number }): Dome {
  const root = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 56, 22, 0, Math.PI * 2, 0, Math.PI / 2);
  const layers = [
    { k: 0.5, c: PAL.ice, g: 0.0, dir: 1, rate: 30, freq: 9, a: 0.55, grow: 0.34 },
    { k: 0.78, c: PAL.cyan, g: 0.35, dir: -1, rate: 22, freq: 7, a: 0.5, grow: 0.46 },
    { k: 1.0, c: 0x1c9fd6, g: 0.9 * (o.gold ?? 0.6), dir: 1, rate: 15, freq: 5, a: 0.45, grow: 0.62 },
  ].map(l => {
    const m = shader(fx, DOME_FS, { uCol: { value: col(l.c, 1.25) }, uHot: { value: col(PAL.white, 1.1) }, uGold: { value: col(PAL.gold, 1.15) }, uGoldAmt: { value: l.g }, uA: { value: 0 }, uDir: { value: l.dir }, uRate: { value: l.rate }, uFreq: { value: l.freq }, uErode: { value: 0 } }, THREE.AdditiveBlending);
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 6; root.add(mesh);
    return { ...l, m, mesh, yaw: Math.random() * 6 };
  });
  return {
    root,
    update(age, life, dt) {
      const k = age / life;
      for (const l of layers) {
        const e = 1 - Math.pow(1 - Math.min(1, age / l.grow), 3);
        const r = o.radius * l.k * (0.12 + 0.88 * e) * (1 + Math.max(0, age - l.grow) * 0.05);
        l.mesh.scale.setScalar(Math.max(0.01, r));
        l.yaw += l.dir * dt * l.rate * 0.35 * Math.max(0.15, 1 - k);
        l.mesh.rotation.y = l.yaw;
        const env = Math.min(1, age / 0.05) * (1 - THREE.MathUtils.smoothstep(k, 0.55, 1));
        // One hard rim on ignition, then expose the shapes inside the storm.
        l.m.uniforms.uA.value = l.a * env * (0.73 - 0.43 * THREE.MathUtils.smoothstep(age, .21, 1.02));
        l.m.uniforms.uErode.value = THREE.MathUtils.smoothstep(k, 0.35, 1) * 0.85;
      }
    },
  };
}

// ------------------------------------------------------------------------------------
//  Tiered blade storm: horizontal rings of aerofoil blades
// ------------------------------------------------------------------------------------
export interface Tier { y: number; count: number; reach: number; tilt: number; rate: number; lift: number; delay: number }
export interface BladeStorm { root: THREE.Group; update(age: number, life: number, dt: number): void }
export function createBladeStorm(fx: FX, tiers: Tier[], gold = 0.6): BladeStorm {
  const root = new THREE.Group();
  const geo = windBladeGeometry({ r0: 0.14, chord: 0.36, sweep: 0.46, twist: 0.7, thick: 0.03 });
  const parts = tiers.map((t, ti) => {
    const pivot = new THREE.Group(); pivot.rotation.x = -Math.PI / 2;
    const tilt = new THREE.Group(); tilt.rotation.x = t.tilt * (ti % 2 ? -1 : 1);
    const spin = new THREE.Group();
    const m = bladeMaterial(fx, { col: ti === 2 ? 0x2aa8e0 : PAL.cyan, hot: PAL.white, goldAmt: gold * (0.4 + ti * 0.35), alpha: 0 });
    for (let i = 0; i < t.count; i++) { const b = new THREE.Mesh(geo, m); b.rotation.z = (i / t.count) * Math.PI * 2; b.renderOrder = 7; spin.add(b); }
    const sm = discMaterial(fx, { col: ti === 2 ? PAL.cyan : PAL.ice, hot: PAL.white, mode: 0, arms: t.count, r0: 0.14, r1: 1 });
    const smear = new THREE.Mesh(new THREE.RingGeometry(0.12, 1.02, 96, 1), sm);
    smear.renderOrder = 5; spin.add(smear);
    tilt.add(spin); pivot.add(tilt); root.add(pivot);
    return { t, pivot, spin, m, sm, yaw: ti * 1.3 };
  });
  return {
    root,
    update(age, life, dt) {
      for (const p of parts) {
        const a = age - p.t.delay;
        if (a < 0) { p.pivot.visible = false; continue; }
        p.pivot.visible = true;
        const k = a / life, e = 1 - Math.pow(1 - Math.min(1, a / 0.55), 3);
        p.yaw += dt * p.t.rate * Math.max(0.2, 1 - k * 0.8);
        p.spin.rotation.z = p.yaw;
        p.pivot.position.y = p.t.y + a * p.t.lift;
        p.pivot.scale.setScalar(Math.max(0.01, p.t.reach * (0.1 + 0.9 * e)));
        const env = Math.min(1, a / 0.06) * (1 - THREE.MathUtils.smoothstep(k, 0.5, 1));
        p.m.uniforms.uA.value = env * .57;
        p.sm.uniforms.uA.value = env * .26;
      }
    },
  };
}

// ------------------------------------------------------------------------------------
//  Lathe-turned twister (procedural surface of revolution)
// ------------------------------------------------------------------------------------
const TWISTER_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform vec3 uGold; uniform float uA; uniform float uGoldAmt; uniform float uSpin;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  float y = clamp(vP.y, 0.0, 1.0), lon = atan(vP.z, vP.x);
  float warp = rsF(vec2(lon*1.2, y*4.0 - uT*1.4))*2.2;
  float s = sin(lon*4.0 - y*15.0 + uT*uSpin + warp);
  float cut = smoothstep(0.88, 0.985, s);
  float body = smoothstep(0.2, 0.85, s);
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.3);
  float tear = rsF(vec2(lon*2.5 + uT*0.8, y*5.0 - uT*2.0));
  float vis = step(0.3 + y*0.28, tear + f*0.35);
  float b = floor(clamp(body*0.6 + f*0.6 + cut, 0.0, 1.0)*4.0)/4.0;
  vec3 c = mix(uCol, uGold, uGoldAmt*smoothstep(0.35, 1.0, y)*0.7)*b + uHot*cut*1.8;
  float a = (b*0.5 + cut*0.8)*vis*uA*smoothstep(0.0, 0.07, y)*(1.0 - smoothstep(0.82, 1.0, y));
  gl_FragColor = vec4(c*a, a);
}`;
export interface Twister { root: THREE.Mesh; mat: THREE.ShaderMaterial }
export function createTwister(fx: FX, o: { gold?: number } = {}): Twister {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 28; i++) { const y = i / 28; pts.push(new THREE.Vector2(0.16 + 0.84 * Math.pow(y, 1.5) + 0.06 * Math.sin(y * 9), y)); }
  const mat = shader(fx, TWISTER_FS, { uCol: { value: col(PAL.cyan, 1.2) }, uHot: { value: col(PAL.white, 1.1) }, uGold: { value: col(PAL.gold, 1.2) }, uA: { value: 0 }, uGoldAmt: { value: o.gold ?? 0.5 }, uSpin: { value: -16 } }, THREE.AdditiveBlending);
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), mat); mesh.renderOrder = 4;
  return { root: mesh, mat };
}

// ------------------------------------------------------------------------------------
//  GPU air streaks: camera-facing ribbons that spiral in (charge) or out (blast)
// ------------------------------------------------------------------------------------
const STREAK_VS = /* glsl */`
attribute vec3 aSeed; attribute vec2 aCorner;
uniform float uK; uniform float uDir; uniform float uLoop; uniform float uRIn; uniform float uROut; uniform float uHMin; uniform float uHMax;
uniform float uSwirl; uniform float uWidth; uniform float uLag; uniform float uSpeed; uniform vec3 uCenter;
varying float vA; varying float vAlong; varying float vSeed;
vec3 posAt(float ph, vec3 s){
  float rad = uDir > 0.0 ? mix(uRIn, uROut, ph) : mix(uROut, uRIn, ph);
  float ang = s.x*6.2831853 + uSwirl*ph*uDir;
  float h = mix(uHMin, uHMax, s.y);
  h *= uDir > 0.0 ? (1.0 + ph*0.6) : (1.0 - ph*0.5);
  return uCenter + vec3(cos(ang)*rad, h, sin(ang)*rad);
}
void main(){
  vec3 s = aSeed;
  float base = uK*uSpeed*(0.7 + 0.6*s.z);
  float ph = uLoop > 0.5 ? fract(base + s.y*7.13) : clamp(base - s.z*0.5, 0.0, 1.0);
  float ph0 = uLoop > 0.5 ? ph - uLag : max(0.0, ph - uLag);
  vec3 p1 = posAt(ph, s), p0 = posAt(max(0.0, ph0), s);
  vec3 P = mix(p0, p1, aCorner.x);
  vec3 tang = normalize(p1 - p0 + vec3(1e-4));
  vec3 side = normalize(cross(tang, cameraPosition - P) + vec3(1e-5));
  P += side*aCorner.y*uWidth*(0.15 + 0.85*aCorner.x)*(0.7 + 0.6*s.y);
  float live = uLoop > 0.5 ? step(uLag, ph) : step(0.0001, ph)*step(ph, 0.9999);
  vA = live*smoothstep(0.0, 0.12, ph)*(1.0 - smoothstep(0.72, 1.0, ph));
  vAlong = aCorner.x; vSeed = s.x;
  gl_Position = projectionMatrix*viewMatrix*vec4(P, 1.0);
}`;
const STREAK_FS = /* glsl */`
uniform vec3 uCol; uniform vec3 uHot; uniform vec3 uGold; uniform float uFade; uniform float uGoldMix;
varying float vA; varying float vAlong; varying float vSeed;
void main(){
  if (vA < 0.01) discard;
  float g = step(1.0 - uGoldMix, fract(vSeed*13.7));
  vec3 c = mix(mix(uCol, uHot, pow(vAlong, 1.4)), uGold, g*0.85);
  float a = vA*uFade*pow(vAlong, 1.2);
  gl_FragColor = vec4(c*a*1.5, a);
}`;
export interface Streaks { mesh: THREE.Mesh; set(k: number, center: THREE.Vector3, fade: number): void; mat: THREE.ShaderMaterial }
export function createAirStreaks(o: { count: number; dir: 1 | -1; loop: boolean; rIn: number; rOut: number; hMin: number; hMax: number; swirl: number; width: number; lag: number; speed: number; goldMix?: number; col?: number }): Streaks {
  const n = o.count, pos = new Float32Array(n * 4 * 3), seed = new Float32Array(n * 4 * 3), corner = new Float32Array(n * 4 * 2), idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const s = [Math.random(), Math.random(), Math.random()];
    for (let v = 0; v < 4; v++) { seed.set(s, (i * 4 + v) * 3); corner.set([v < 2 ? 0 : 1, v % 2 ? 1 : -1], (i * 4 + v) * 2); }
    const b = i * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    vertexShader: STREAK_VS, fragmentShader: STREAK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uK: { value: 0 }, uDir: { value: o.dir }, uLoop: { value: o.loop ? 1 : 0 }, uRIn: { value: o.rIn }, uROut: { value: o.rOut }, uHMin: { value: o.hMin }, uHMax: { value: o.hMax },
      uSwirl: { value: o.swirl }, uWidth: { value: o.width }, uLag: { value: o.lag }, uSpeed: { value: o.speed }, uCenter: { value: new THREE.Vector3() },
      uCol: { value: col(o.col ?? PAL.cyan, 1.2) }, uHot: { value: col(PAL.white, 1.2) }, uGold: { value: col(PAL.gold, 1.2) }, uFade: { value: 1 }, uGoldMix: { value: o.goldMix ?? 0.2 },
    },
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8;
  return { mesh, mat, set(k, center, fade) { mat.uniforms.uK.value = k; mat.uniforms.uCenter.value.copy(center); mat.uniforms.uFade.value = fade; } };
}

// ------------------------------------------------------------------------------------
//  Chakra cloak: burning Kurama shell with a cyan wind spiral
// ------------------------------------------------------------------------------------
const CLOAK_FS = /* glsl */`
uniform float uI; uniform vec3 uGold; uniform vec3 uEmber; uniform vec3 uCyan; uniform vec3 uHot;
varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  float h = clamp(vUv.y, 0.0, 1.0);
  float n = rsN(vec2(vP.x*3.2, vP.y*2.2 - uT*5.0))*0.55 + rsN(vec2(vP.z*3.2 + 5.0, vP.y*2.6 - uT*6.2))*0.45;
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.1);
  float tongue = n + f*0.38 - h*0.62 + 0.12;
  float vis = step(0.28, tongue) * uI;
  float band = floor(clamp(tongue*1.25, 0.0, 1.0)*4.0)/4.0;
  vec3 c = mix(uEmber, uGold, band) + uHot*step(0.78, band)*0.9;
  float ang = atan(vP.z, vP.x);
  float sp = smoothstep(0.9, 0.99, sin(ang*3.0 + vP.y*5.5 - uT*15.0));        // cyan wind spiral
  c = mix(c, uCyan*1.6 + uHot*0.6, sp*0.85);
  float a = (vis*(0.35 + 0.65*f)*(1.0 - smoothstep(0.78, 1.0, h)) + sp*uI*0.5)*0.72;
  gl_FragColor = vec4(c*a, a);
}`;
export interface Cloak { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }
export function createChakraCloak(fx: FX): Cloak {
  const geo = new THREE.CylinderGeometry(0.62, 1.0, 3.0, 28, 10, true); geo.translate(0, 1.5, 0);
  const mat = shader(fx, CLOAK_FS, { uI: { value: 0 }, uGold: { value: col(PAL.gold, 1.25) }, uEmber: { value: col(PAL.ember, 1.15) }, uCyan: { value: col(PAL.cyan, 1) }, uHot: { value: col(PAL.yellow, 1.1) } }, THREE.AdditiveBlending);
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 6;
  return { mesh, mat };
}
