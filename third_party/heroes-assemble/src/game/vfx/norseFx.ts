import * as THREE from 'three';
import type { FX } from '../fx';
import { P_EMBER, P_STREAK } from './primitives';
import { box, toon } from '../rig';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const hdr = (col: number, k: number) => new THREE.Color(col).multiplyScalar(k);
const ADD = (color: number, opacity = 1, k = 2.1) =>
  new THREE.MeshBasicMaterial({
    color: hdr(color, k),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

const NOISE_GLSL = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y);
}
float fbm(vec2 p){
  float s = 0., a = 0.55;
  for(int i=0;i<3;i++){ s += a * vnoise(p); p *= 2.13; a *= 0.5; }
  return s;
}`;

const UV_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

// ---- 1. Shared Asgardian Elder Futhark / Yggdrasil Rune Seal Shader ----
const NORSE_RUNE_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  float r = length(p);
  if(r > 1.) discard;
  float a = atan(p.y, p.x);
  float rOuter = smoothstep(0.035, 0.0, abs(r - 0.92));
  float rMid = smoothstep(0.03, 0.0, abs(r - 0.72));
  float rInner = smoothstep(0.028, 0.0, abs(r - 0.42));
  // 24 Elder Futhark rune segments in the ring band [0.74..0.90]
  float seg = floor((a + 3.14159 + uTime * 0.45) / (6.28318 / 24.));
  float subA = fract((a + 3.14159 + uTime * 0.45) / (6.28318 / 24.));
  float runeSeed = h21(vec2(seg, 7.13));
  float runeStroke = step(0.22, subA) * step(subA, 0.78) * step(0.75, r) * step(r, 0.89) *
    step(0.35, sin(r * 48. + runeSeed * 12.) * cos(subA * 9. + runeSeed * 6.));
  // 8-pointed Gungnir / Yggdrasil star geometry
  float star8 = smoothstep(0.04, 0.0, abs(r - (0.48 + 0.22 * abs(cos(a * 4. - uTime * 0.6)))));
  float spokes = smoothstep(0.025, 0.0, abs(sin(a * 4. + uTime * 0.3))) * step(0.18, r) * step(r, 0.72);
  float n = fbm(p * 3.5 + uTime * 0.8);
  float pattern = clamp(rOuter + rMid + rInner + runeStroke * 0.95 + star8 * 0.85 + spokes * 0.65, 0., 1.);
  float glow = (1. - r) * 0.28 * (0.6 + 0.4 * n);
  float q = floor((pattern + glow) * 5.) / 5.;
  vec3 c = mix(uCol * 1.7, uAcc * 2.8, smoothstep(0.35, 0.85, q));
  float alpha = clamp((pattern * 0.95 + glow) * uA, 0., 1.);
  if(alpha < 0.04) discard;
  gl_FragColor = vec4(c * alpha, alpha);
}`;

// ---- 2. Odin Prophetic Eye of Mímir Shader ----
const ODIN_EYE_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  // Almond eye contour
  float eyeH = 0.56 * (1. - p.x * p.x * 0.88);
  float dEye = abs(p.y) - eyeH;
  if(abs(p.x) > 0.98 || dEye > 0.08) discard;
  float outline = smoothstep(0.06, 0.0, abs(dEye));
  float r = length(p * vec2(1.0, 1.35));
  float iris = smoothstep(0.52, 0.45, r) * smoothstep(0.14, 0.22, r);
  float slit = smoothstep(0.09, 0.0, abs(p.x)) * smoothstep(0.38, 0.08, abs(p.y));
  float rays = 0.5 + 0.5 * sin(atan(p.y, p.x) * 16. + uTime * 5.);
  vec3 c = uCol * (outline * 2.2 + iris * (1.5 + rays * 0.8)) + uAcc * (slit * 3.4 + outline * 1.2);
  float a = clamp((outline + iris * 0.9 + slit) * uA, 0., 1.);
  if(a < 0.04) discard;
  gl_FragColor = vec4(c * a, a);
}`;

// ---- 3. Thor Ionized Storm Field Shader ----
const STORM_FIELD_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 p = (vUv - 0.5) * 2.;
  float r = length(p);
  if(r > 1.) discard;
  float a = atan(p.y, p.x);
  float n1 = fbm(vec2(a * 3.5 + uTime * 4., r * 7. - uTime * 6.));
  float n2 = fbm(vec2(a * 7. - uTime * 8., r * 14. + uTime * 5.));
  float bolt = smoothstep(0.72, 0.94, n1 * 0.55 + n2 * 0.55) * (1. - r * 0.4);
  float ring = smoothstep(0.05, 0.0, abs(r - fract(uTime * 0.9) * 0.92)) + smoothstep(0.04, 0.0, abs(r - 0.88));
  float val = clamp(bolt * 1.2 + ring * 0.85 + (1. - r) * 0.22, 0., 1.);
  float q = floor(val * 5.) / 5.;
  vec3 c = mix(uCol * 1.8, uAcc * 3.0, smoothstep(0.4, 0.88, q));
  float alpha = clamp(val * uA, 0., 1.);
  if(alpha < 0.04) discard;
  gl_FragColor = vec4(c * alpha, alpha);
}`;

// ---- 4. Volumetric Thunder / Astral Pillar Shader ----
const PILLAR_FS = `
uniform float uStage; uniform float uVeil;
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  float x = abs(vUv.x - 0.5) * 2.;
  float y = vUv.y;
  float n = fbm(vec2(vUv.x * 6. + sin(y * 8. - uTime * 12.) * 0.4, y * 5. - uTime * 10.));
  float core = smoothstep(0.85, 0.0, x);
  float filament = smoothstep(0.55, 0.88, n + (1. - x) * 0.45);
  float vFade = smoothstep(0.0, 0.08, y) * (1. - smoothstep(0.78, 1.0, y));
  vec3 c = mix(uCol * 1.8, uAcc * 3.1, filament * core);
  float a = clamp((core * 0.55 + filament * 0.75) * vFade * uA * (1. - uVeil * uStage), 0., 1.);
  if(a < 0.04) discard;
  gl_FragColor = vec4(c * a, a);
}`;

const planeGeo = new THREE.PlaneGeometry(1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
const shardGeo = new THREE.OctahedronGeometry(0.14, 0);

export class NorseFX {
  fx: FX;
  private headless: boolean;

  constructor(fx: FX, headless = false) {
    this.fx = fx;
    this.headless = headless;
  }

  /** Shared Norse Mythic Motif: Elder Futhark & Yggdrasil geometric rune seal */
  runeSeal(
    pos: THREE.Vector3,
    radius = 3.2,
    col = 0x58d8ff,
    acc = 0xffd25a,
    life = 1.4,
    follow?: () => THREE.Vector3,
  ) {
    if (this.headless) return null;
    const mat = this.fx.mkMat(NORSE_RUNE_FS, {
      uTime: this.fx.timeU,
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(acc) },
    });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.04, pos.z);
    mesh.scale.setScalar(radius * 2);
    this.fx.scene.add(mesh);
    this.fx.addTimed(mesh, life, (k, dt) => {
      if (follow) {
        const p = follow();
        mesh.position.set(p.x, p.y + 0.04, p.z);
      }
      mesh.rotation.z += dt * 0.85;
      const s = radius * 2 * (k < 0.12 ? 0.35 + (k / 0.12) * 0.65 : 1);
      mesh.scale.setScalar(s);
      mat.uniforms.uA.value = k < 0.12 ? k / 0.12 : Math.pow(1 - k, 0.7);
    });
    return mesh;
  }

  /** Odin's Prophetic Eye of Mímir floating above Odin or the target */
  propheticEye(pos: THREE.Vector3, scale = 1.6, life = 0.85, follow?: () => THREE.Vector3) {
    if (this.headless) return;
    const mat = this.fx.mkMat(ODIN_EYE_FS, {
      uTime: this.fx.timeU,
      uA: { value: 1 },
      uCol: { value: new THREE.Color(0x4ce4ff) },
      uAcc: { value: new THREE.Color(0xffd25a) },
    });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.set(scale * 1.45, scale * 0.9, 1);
    this.fx.scene.add(mesh);
    this.fx.light(pos, 0xffd25a, 3.5, life, 8);
    this.fx.addTimed(
      mesh,
      life,
      k => {
        if (follow) mesh.position.copy(follow());
        const pulse = k < 0.18 ? k / 0.18 : 1 - (k - 0.18) / 0.82;
        mat.uniforms.uA.value = Math.max(0, pulse);
        const s = scale * (0.85 + Math.sin(k * Math.PI) * 0.25);
        mesh.scale.set(s * 1.45, s * 0.9, 1);
      },
      0,
      true,
    );
  }

  /** Odin's raven feather + golden rune burst */
  ravenBurst(pos: THREE.Vector3, count = 14, col = 0x4ce4ff, gold = 0xffd25a) {
    if (this.headless) return;
    for (let i = 0; i < count; i++) {
      const a = rnd(0, Math.PI * 2);
      const sp = rnd(2.2, 6.8);
      this.fx.glow.spawn(
        pos.x + rnd(-0.35, 0.35),
        pos.y + rnd(-0.2, 0.6),
        pos.z + rnd(-0.35, 0.35),
        Math.cos(a) * sp,
        rnd(1.2, 4.5),
        Math.sin(a) * sp,
        rnd(0.32, 0.62),
        rnd(0.08, 0.15),
        i % 2 === 0 ? col : gold,
        2.5,
        1.8,
        { kind: P_EMBER, hdr: 2.5 },
      );
    }
    this.fx.inkBurst(pos, 1.15, 0x071022, 0.28);
  }

  /** Gungnir directional spatial rift & runic rings along a beam path */
  gungnirLanceTrail(from: THREE.Vector3, to: THREE.Vector3, col = 0x4ce4ff, gold = 0xffd25a) {
    if (this.headless) return;
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.2) return;
    dir.normalize();
    const steps = Math.min(8, Math.max(2, Math.floor(len / 2.0)));
    for (let i = 1; i <= steps; i++) {
      const p = from.clone().addScaledVector(dir, (len * i) / (steps + 1));
      this.fx.ring(p, 0.95 + (i % 2) * 0.35, i % 2 === 0 ? gold : col, 0.32, 0, true);
      this.fx.glow.spawn(
        p.x,
        p.y,
        p.z,
        dir.x * 4 + rnd(-1, 1),
        rnd(-0.5, 1.5),
        dir.z * 4 + rnd(-1, 1),
        0.35,
        0.11,
        gold,
        0,
        2,
        { kind: P_STREAK, hdr: 2.8 },
      );
    }
  }

  /** Thor's Ionized Storm Field on the ground */
  stormField(pos: THREE.Vector3, radius = 3.8, life = 1.6, col = 0x38b6ff, acc = 0xfff0a0) {
    if (this.headless) return null;
    const mat = this.fx.mkMat(STORM_FIELD_FS, {
      uTime: this.fx.timeU,
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(acc) },
    });
    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.05, pos.z);
    mesh.scale.setScalar(radius * 2);
    this.fx.scene.add(mesh);
    this.fx.addTimed(mesh, life, k => {
      mesh.rotation.z -= 0.025;
      mat.uniforms.uA.value = k < 0.1 ? k / 0.1 : Math.pow(1 - k, 0.65);
    });
    return mesh;
  }

  /** Volumetric Thunder / Astral Pillar */
  divinePillar(pos: THREE.Vector3, radius = 1.35, height = 14, life = 0.75, col = 0x38b6ff, acc = 0xffffff, veil = 0) {
    if (this.headless) return;
    const mat = this.fx.mkMat(PILLAR_FS, {
      uTime: this.fx.timeU,
      uStage: this.fx.stageClarity, uVeil: { value: veil },
      uA: { value: 1 },
      uCol: { value: new THREE.Color(col) },
      uAcc: { value: new THREE.Color(acc) },
    });
    const mesh = new THREE.Mesh(cylGeo, mat);
    mesh.position.set(pos.x, pos.y + height * 0.5, pos.z);
    mesh.scale.set(radius, height, radius);
    this.fx.scene.add(mesh);
    this.fx.light(pos.clone().setY(pos.y + 1.5), col, 5, life, 12);
    this.fx.addTimed(mesh, life, (k, dt) => {
      mesh.rotation.y += dt * 5;
      const w = radius * (k < 0.15 ? 0.4 + (k / 0.15) * 0.8 : Math.max(0.1, 1.2 * (1 - k * 0.75)));
      mesh.scale.set(w, height, w);
      mat.uniforms.uA.value = Math.pow(1 - k, 0.6);
    });
  }

  /** Loki's Illusion Shatter: emerald-gold holographic mirror shards */
  illusionShatter(pos: THREE.Vector3, scale = 1.0, col = 0x39ff88, gold = 0xffd04a) {
    if (this.headless) return;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    const matMain = ADD(col, 0.9, 2.2);
    const matGold = ADD(gold, 0.9, 2.4);
    const pieces: { m: THREE.Mesh; v: THREE.Vector3; rv: THREE.Vector3 }[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(shardGeo, i % 3 === 0 ? matGold : matMain);
      const a = (i / 12) * Math.PI * 2 + rnd(-0.2, 0.2);
      const r = rnd(0.2, 0.65) * scale;
      m.position.set(Math.cos(a) * r, rnd(-0.5, 0.8) * scale, Math.sin(a) * r);
      m.scale.set(rnd(0.7, 1.5) * scale, rnd(1.2, 2.4) * scale, 0.25 * scale);
      m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      grp.add(m);
      pieces.push({
        m,
        v: new THREE.Vector3(Math.cos(a) * rnd(3, 7), rnd(1.5, 5.5), Math.sin(a) * rnd(3, 7)),
        rv: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)),
      });
    }
    this.fx.scene.add(grp);
    this.fx.ring(pos, 2.2 * scale, col, 0.34, 0.1);
    this.fx.sparks(pos, 14, gold, 9, 0.08);
    this.fx.addTimed(grp, 0.48, (k, dt) => {
      for (const p of pieces) {
        p.m.position.addScaledVector(p.v, dt);
        p.v.y -= 9.5 * dt;
        p.m.rotation.x += p.rv.x * dt;
        p.m.rotation.y += p.rv.y * dt;
        p.m.rotation.z += p.rv.z * dt;
      }
      matMain.opacity = (1 - k) * 0.9;
      matGold.opacity = (1 - k) * 0.9;
      if (k >= 0.98) {
        matMain.dispose();
        matGold.dispose();
      }
    });
  }

  /** Loki's Spatial Swap Portal pair */
  swapPortals(posA: THREE.Vector3, posB: THREE.Vector3, col = 0x39ff88, gold = 0xffd04a) {
    if (this.headless) return;
    this.runeSeal(posA, 1.8, col, gold, 0.55);
    this.runeSeal(posB, 1.8, gold, col, 0.55);
    this.illusionShatter(posA.clone().setY(posA.y + 1.0), 0.85, col, gold);
    this.illusionShatter(posB.clone().setY(posB.y + 1.0), 0.85, gold, col);
    this.fx.bolt(
      posA.clone().setY(posA.y + 1.05),
      posB.clone().setY(posB.y + 1.05),
      col,
      0.24,
      0.35,
      0.06,
      false,
    );
  }

  /** Loki Ultimate Mirror Monolith */
  mirrorMonolith(pos: THREE.Vector3, yaw: number, life = 2.2) {
    if (this.headless) return;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.y = yaw;
    const frameMat = toon(0x14261c, 0x0c3320, true);
    const glassMat = ADD(0x39ff88, 0.42, 1.8);
    const goldMat = ADD(0xffd04a, 0.85, 2.2);
    box(grp, 1.4, 3.4, 0.08, glassMat, 0, 1.7, 0);
    box(grp, 1.54, 0.12, 0.14, goldMat, 0, 3.42, 0);
    box(grp, 1.54, 0.14, 0.16, frameMat, 0, 0.07, 0);
    box(grp, 0.1, 3.4, 0.12, goldMat, -0.72, 1.7, 0);
    box(grp, 0.1, 3.4, 0.12, goldMat, 0.72, 1.7, 0);
    this.fx.scene.add(grp);
    this.fx.addTimed(grp, life, k => {
      const s = k < 0.12 ? k / 0.12 : k > 0.86 ? (1 - k) / 0.14 : 1;
      grp.scale.set(1, Math.max(0.02, s), 1);
      glassMat.opacity = 0.42 * s;
      goldMat.opacity = 0.85 * s;
      if (k >= 0.98) {
        frameMat.dispose();
        glassMat.dispose();
        goldMat.dispose();
      }
    });
  }
}
