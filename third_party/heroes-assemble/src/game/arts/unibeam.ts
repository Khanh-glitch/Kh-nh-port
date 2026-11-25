import * as THREE from 'three';
import type { ArtScene } from './director';
import type { ThienCo } from '../thienco';
import { rnd, P_STREAK, P_EMBER } from '../fx';

/* =====================================================================================
 * UNIBEAM OVERDRIVE — the Mk.Ø arc-reactor cannon, built as separate functional layers:
 *   1 white-hot core      2 banded cyan shell      3 counter-rotating plasma helices
 *   4 eroding electric sheath (heat-tinted at the muzzle and at the contact end)
 *   + hologram focusing rings, travelling pulse rings, a lock-on reticle, afterburner plumes,
 *     molten decals, a ground contact ring and a ground-hugging EMP wave.
 * Everything is a custom shader in the pixel-art language of ArtVFX (quantised UVs, banded
 * ramps, hard alpha edges) and is registered through ArtVFX.attach so K.O., round resets and
 * art abort clean it up like any other effect.
 * ===================================================================================== */
export const UB = { white: 0xffffff, cyan: 0x35e6ff, blue: 0x1c5cff, deep: 0x07163f, gold: 0xffc43a, red: 0xff4a1c } as const;
const ZV = new THREE.Vector3(0, 0, 1);
const C = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float band(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;
const PLANE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const BEAM_VS = `
uniform float uLen; uniform float uR; uniform float uFlare;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vZ;
void main(){
  vUv = uv; float zm = position.z * uLen;
  float prof = (1.0 + uFlare * exp(-zm*0.55)) * mix(1.0, 0.8, smoothstep(0.0, 1.0, position.z));
  vec3 p = vec3(position.xy * uR * prof, zm);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0));
  vV = normalize(cameraPosition - w.xyz); vZ = zm;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BEAM_FS = /* glsl */`
uniform float uMode; uniform float uA; uniform float uTime; uniform float uLen; uniform float uHeatEnd;
uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uHot;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vZ;
${NOISE}
void main(){
  float f = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  float uq = floor(vUv.x*40.0)/40.0, zq = floor(vZ*6.0)/6.0;
  float flick = 0.88 + 0.12*sin(uTime*70.0 + vZ*1.7);
  float endHeat = exp(-max(0.0, uLen - vZ)*0.5) * uHeatEnd;
  float muzzleHeat = exp(-vZ*0.8);
  vec3 col;
  if (uMode < 0.5) {                       // 1 · white-hot core with travelling compression bands
    float ring = step(0.5, fract(zq*0.5 - uTime*9.0));
    col = mix(uC1*1.4, uHot*(1.9 + 0.4*ring), smoothstep(0.0, 0.7, f)) * flick;
  } else if (uMode < 1.5) {                // 2 · banded cyan shell
    float n = fbm(vec2(uq*6.0, zq*0.55 - uTime*13.0));
    float b = band(f*0.7 + n*0.6, 4.0);
    col = mix(uC2, uC1, b) * (0.45 + 1.15*b) * flick;
    col = mix(col, vec3(1.0, 0.62, 0.18)*1.7*(0.4 + b), clamp(endHeat*0.55 + muzzleHeat*0.3, 0.0, 1.0));
  } else if (uMode < 2.5) {                // 3 · two counter-rotating plasma helices
    float s1 = fract(uq*3.0 - zq*0.17 + uTime*1.7), s2 = fract(uq*2.0 + zq*0.23 - uTime*2.6);
    float a1 = step(s1, 0.13), a2 = step(s2, 0.09);
    if (a1 + a2 < 0.5) discard;
    float bead = step(0.7, fract(zq*0.9 - uTime*7.0));
    col = a1 > 0.5 ? mix(uC1, uHot, 0.35 + 0.4*bead)*2.1 : uC2*2.4*(0.8 + 0.5*bead);
  } else {                                 // 4 · eroding electric sheath
    float n = fbm(vec2(uq*5.0 + uTime*0.4, zq*0.5 - uTime*8.0));
    if (n < 0.46 + f*0.42) discard;
    col = mix(uC2, uC1, band(n, 3.0)) * 0.95;
    col = mix(col, vec3(1.0, 0.5, 0.12)*2.0, clamp(muzzleHeat*0.9 + endHeat*0.8, 0.0, 1.0)*step(0.5, n));
  }
  gl_FragColor = vec4(col * uA * smoothstep(0.0, 0.25, vZ), 1.0);
}`;
const RING_FS = /* glsl */`
uniform vec3 uC; uniform vec3 uHot; uniform float uA; uniform float uTime; uniform float uSpin;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5)*2.0; float d = length(p); if (d > 1.0 || d < 0.5) discard;
  float ang = atan(p.y, p.x)/6.2831853 + 0.5;
  float outer = step(0.92, d), gap = step(0.12, fract(ang*6.0 + uTime*uSpin));
  float ticks = step(0.55, fract(ang*36.0 - uTime*uSpin*2.0))*step(0.72, d)*step(d, 0.86);
  float inner = step(0.58, d)*step(d, 0.62);
  float arcs = step(0.35, fract(ang*3.0 - uTime*uSpin*0.7))*step(0.66, d)*step(d, 0.70);
  float v = max(max(outer*gap, ticks), max(inner, arcs));
  if (v < 0.5) discard;
  gl_FragColor = vec4(mix(uC, uHot, outer*gap*0.7)*(1.5 + 1.2*outer)*uA, 1.0);
}`;
const RETICLE_FS = /* glsl */`
uniform vec3 uC; uniform vec3 uLockC; uniform float uA; uniform float uTime; uniform float uLock;
varying vec2 vUv;
void main(){
  vec2 p = floor((vUv - 0.5)*2.0*32.0)/32.0; vec2 a = abs(p); float d = length(p);
  float L = 0.8;
  float br = float((a.x > 0.7 && a.x < L && a.y > 0.45 && a.y < L) || (a.y > 0.7 && a.y < L && a.x > 0.45 && a.x < L));
  float cross_ = float((a.x < 0.05 && a.y > 0.12 && a.y < 0.3) || (a.y < 0.05 && a.x > 0.12 && a.x < 0.3));
  float ang = atan(p.y, p.x)/6.2831853 + 0.5;
  float ring = step(0.46, d)*step(d, 0.5)*step(0.3, fract(ang*4.0 + uTime*0.6*(1.0 - uLock)));
  float scan = step(abs(p.y - sin(uTime*3.2)*0.62), 0.03)*step(a.x, 0.66)*(1.0 - uLock);
  float v = max(max(br, cross_), max(ring, scan));
  if (v < 0.5) discard;
  gl_FragColor = vec4(mix(uC, uLockC, uLock)*2.2*uA, 1.0);
}`;
const FLAME_FS = /* glsl */`
uniform float uI; uniform float uTime; uniform float uSeed; uniform vec3 uC1; uniform vec3 uHot; varying vec2 vUv;
${NOISE}
void main(){
  float d = 1.0 - vUv.y; float n = vn(vec2(vUv.x*8.0 + uSeed, d*5.0 - uTime*18.0));
  float body = (1.0 - d)*(0.5 + 0.5*n);
  float a = smoothstep(1.0, 0.1, d + n*0.3)*uI;
  float b = band(body + pow(1.0 - d, 3.0)*0.8, 4.0);
  gl_FragColor = vec4((uC1*(0.6 + 1.9*b) + uHot*pow(1.0 - d, 3.0)*2.6)*a, 1.0);
}`;
const MOLTEN_FS = /* glsl */`
uniform float uHeat; uniform float uA; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){
  vec2 p = (vUv - 0.5)*2.0; float d = length(p); if (d > 1.0) discard;
  float n = fbm(p*3.5 + uSeed); float r = d + (n - 0.5)*0.55; if (r > 0.95) discard;
  float h = clamp(uHeat*(1.15 - r*1.1), 0.0, 1.0);
  if (h < 0.08) discard;
  vec3 c = h > 0.78 ? vec3(1.0, 0.9, 0.55)*1.9 : h > 0.5 ? vec3(1.0, 0.55, 0.1)*1.15 : h > 0.22 ? vec3(0.8, 0.14, 0.03)*0.8 : vec3(0.3, 0.05, 0.02)*0.6;
  gl_FragColor = vec4(c*uA, 1.0);
}`;

type Uni = Record<string, THREE.IUniform>;
interface Layer { mesh: THREE.Mesh; u: Uni; rs: number; a: number }

export class Unibeam {
  /** 0..1.3 beam body width envelope (script-driven) · pre = thin targeting laser · focus = ring convergence */
  w = 0; pre = 0; focus = 0; jet = 0; heatEnd = 0; lock = 0; reticle = 0; aimLock = 0;
  readonly muzzle = new THREE.Vector3(); readonly dir = new THREE.Vector3(0, 0, 1); readonly tgt = new THREE.Vector3();
  len = 10; baseR = 0.7;
  private layers: Layer[] = [];
  private rings: { m: THREE.Mesh; u: Uni }[] = [];
  private pulses: { m: THREE.Mesh; u: Uni; z: number }[] = [];
  private muzzleBall: THREE.Mesh; private hitBall: THREE.Mesh; private gRing: { m: THREE.Mesh; u: Uni };
  private reticleM: { m: THREE.Mesh; u: Uni }; private labels: THREE.Sprite; private labelTex: THREE.Texture[] = [];
  private jets: { m: THREE.Mesh; u: Uni; anchor: THREE.Object3D; len: number; r: number }[] = [];
  private molten: { m: THREE.Mesh; u: Uni; life: number; max: number }[] = []; private moltenI = 0;
  private empRings: { m: THREE.Mesh; u: Uni; t: number; delay: number; r: number; life: number }[] = [];
  private pulseT = 0; private warpT = 0; private lightT = 0; private t = 0;
  private q = new THREE.Quaternion(); private qz = new THREE.Quaternion(); private pa = new THREE.Vector3(); private pb = new THREE.Vector3();
  private tc: ThienCo | null;

  constructor(private s: ArtScene) {
    const g = s.g, fxU = g.fx.timeU, vfx = s.vfx;
    this.tc = (s.c as unknown as ThienCo).tcm ? (s.c as unknown as ThienCo) : null;
    const mat = (vs: string, fs: string, uniforms: Uni) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTime: fxU, ...uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const add = <T extends THREE.Object3D>(o: T) => { o.frustumCulled = false; o.visible = false; return vfx.attach(o, 60); };

    // ---- beam body: four shader layers over one open cylinder (z = 0..1 along the beam)
    const geo = new THREE.CylinderGeometry(1, 1, 1, 28, 64, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
    const spec: [number, number, number, number, number, number][] = [
      // mode, radius scale, c1, c2, hot, flare
      [0, 0.30, UB.cyan, UB.blue, UB.white, 0.35], [1, 0.62, UB.cyan, UB.blue, UB.white, 0.35],
      [2, 1.00, UB.cyan, 0x4d7bff, UB.white, 0.35], [3, 1.50, UB.cyan, UB.blue, UB.white, 0.35]];
    for (const [mode, rs, c1, c2, hot, flare] of spec) {
      const u: Uni = { uMode: { value: mode }, uA: { value: 0 }, uLen: { value: 10 }, uR: { value: 0.01 }, uFlare: { value: flare }, uHeatEnd: { value: 0 }, uC1: { value: C(c1) }, uC2: { value: C(c2) }, uHot: { value: C(hot) } };
      const mesh = add(new THREE.Mesh(geo, mat(BEAM_VS, BEAM_FS, u)));
      mesh.renderOrder = 6 + mode;
      this.layers.push({ mesh, u, rs, a: mode === 3 ? 0.85 : 1 });
    }
    // ---- hologram rings (4 focusing + travelling pulses)
    const ringGeo = new THREE.PlaneGeometry(2, 2);
    const mkRing = (c: number, hot: number, spin: number) => {
      const u: Uni = { uC: { value: C(c) }, uHot: { value: C(hot) }, uA: { value: 0 }, uSpin: { value: spin } };
      const m = add(new THREE.Mesh(ringGeo, mat(PLANE_VS, RING_FS, u))); m.renderOrder = 9; return { m, u };
    };
    for (let i = 0; i < 4; i++) this.rings.push(mkRing(UB.cyan, UB.white, i % 2 ? -1.8 : 1.8));
    for (let i = 0; i < 9; i++) this.pulses.push({ ...mkRing(UB.white, UB.cyan, 5), z: 1e9 });
    this.gRing = mkRing(UB.cyan, UB.white, 2.4);
    // ---- muzzle / contact bodies
    const ballMat = () => new THREE.MeshBasicMaterial({ color: C(UB.white, 2.2), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    this.muzzleBall = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), ballMat())); this.muzzleBall.renderOrder = 10;
    this.hitBall = add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), ballMat())); this.hitBall.renderOrder = 10;
    // ---- lock-on reticle + label
    const ru: Uni = { uC: { value: C(UB.cyan) }, uLockC: { value: C(UB.gold) }, uA: { value: 0 }, uLock: { value: 0 } };
    this.reticleM = { m: add(new THREE.Mesh(ringGeo, mat(PLANE_VS, RETICLE_FS, ru))), u: ru }; this.reticleM.m.renderOrder = 11;
    const label = (txt: string, sub: string, col: string) => {
      if (g.headless || typeof document === 'undefined') return new THREE.Texture();
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d')!;
      x.imageSmoothingEnabled = false; x.fillStyle = 'rgba(4,14,34,0.72)'; x.fillRect(0, 0, 256, 64); x.strokeStyle = col; x.lineWidth = 3; x.strokeRect(2, 2, 252, 60);
      x.fillStyle = col; x.font = 'bold 26px monospace'; x.fillText(txt, 12, 30); x.font = '15px monospace'; x.fillText(sub, 12, 52);
      const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    this.labelTex = [label('ĐANG KHÓA…', 'Mk.Ø · QUÉT MỤC TIÊU', '#35e6ff'), label('ĐÃ KHÓA', 'UNIBEAM · SẴN SÀNG', '#ffc43a')];
    s.onExit(() => { for (const texture of this.labelTex) texture.dispose(); });
    this.labels = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: this.labelTex[0], transparent: true, depthTest: false, depthWrite: false })));
    this.labels.renderOrder = 12;
    // ---- afterburner plumes (world-space, follow the armour's real nozzles)
    if (this.tc) {
      const cone = new THREE.ConeGeometry(1, 1, 8, 1, true); cone.rotateX(Math.PI); cone.translate(0, -0.5, 0);
      const mk = (anchor: THREE.Object3D, len: number, r: number) => {
        const u: Uni = { uI: { value: 0 }, uSeed: { value: Math.random() * 9 }, uC1: { value: C(UB.cyan) }, uHot: { value: C(UB.white) } };
        const m = add(new THREE.Mesh(cone, mat(PLANE_VS.replace('vUv = uv;', 'vUv = uv;'), FLAME_FS, u))); m.renderOrder = 8;
        this.jets.push({ m, u, anchor, len, r });
      };
      this.tc.tcm.backNozzles.forEach(a => mk(a, 2.6, 0.26)); this.tc.tcm.footNozzles.forEach(a => mk(a, 1.7, 0.18));
    }
    // ---- molten decal pool
    const flat = new THREE.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2);
    for (let i = 0; i < 42; i++) {
      const u: Uni = { uHeat: { value: 0 }, uA: { value: 0 }, uSeed: { value: Math.random() * 40 } };
      const m = add(new THREE.Mesh(flat, mat(PLANE_VS, MOLTEN_FS, u))); m.renderOrder = 2; m.position.y = 0.06; this.molten.push({ m, u, life: 0, max: 1 });
    }
    // ---- EMP ground waves
    for (let i = 0; i < 4; i++) {
      const u: Uni = { uC: { value: C(i % 2 ? UB.white : UB.cyan) }, uHot: { value: C(UB.white) }, uA: { value: 0 }, uSpin: { value: i % 2 ? -3 : 3 } };
      const m = add(new THREE.Mesh(ringGeo, mat(PLANE_VS, RING_FS, u))); m.rotation.x = -Math.PI / 2; m.position.y = 0.09; m.renderOrder = 3;
      this.empRings.push({ m, u, t: 99, delay: 0, r: 14, life: 0.9 });
    }
  }

  // ------------------------------------------------------------------ helpers the script calls
  /** palm-pair muzzle in world space (call after the caster's transform was written) */
  sampleMuzzle() {
    const c = this.s.c, tc = this.tc;
    c.root.position.copy(c.pos); c.root.rotation.y = c.yaw; c.root.updateMatrixWorld(true);
    if (tc) { tc.tcm.palmNozzles[0].getWorldPosition(this.pa); tc.tcm.palmNozzles[1].getWorldPosition(this.pb); this.muzzle.addVectors(this.pa, this.pb).multiplyScalar(0.5); }
    else this.muzzle.copy(c.pos).setY(c.pos.y + 1.3);
    return this.muzzle;
  }
  chest(out = new THREE.Vector3()) { const tc = this.tc; if (tc) { tc.m.rig.j.chest.getWorldPosition(out); return out; } return out.copy(this.s.c.pos).setY(this.s.c.pos.y + 1.4); }
  /** a molten pool: heat 1 = white-hot, cools through gold/orange/red and fades */
  meltAt(p: THREE.Vector3, size: number, life = 2.4) {
    const d = this.molten[this.moltenI++ % this.molten.length];
    d.m.position.set(p.x, 0.06, p.z); d.m.scale.setScalar(size); d.m.rotation.y = Math.random() * 6.28; d.u.uSeed.value = Math.random() * 40; d.life = d.max = life; d.m.visible = true;
  }
  empWave(at: THREE.Vector3, r: number) {
    this.empRings.forEach((e, i) => { e.m.position.set(at.x, 0.09, at.z); e.t = 0; e.delay = i * 0.11; e.r = r * (1 - i * 0.12); e.life = 0.9; });
  }

  // ------------------------------------------------------------------ per-frame
  update(dt: number) {
    const s = this.s, g = s.g, t = (this.t += dt), cam = g.camera;
    const ex = g.post.cinematic;
    const w = this.w, pre = this.pre, on = w > 0.02, view = on || pre > 0.02;
    this.dir.copy(this.tgt).sub(this.muzzle); this.len = Math.max(1, this.dir.length()); this.dir.normalize();
    this.q.setFromUnitVectors(ZV, this.dir);
    const pulse = 1 + Math.sin(t * 55) * 0.05;

    // ---- beam layers
    for (const L of this.layers) {
      const core = L.rs < 0.4, wd = on ? w * pulse : (core ? pre * 0.1 : 0);
      L.mesh.visible = view && wd > 0.004;
      if (!L.mesh.visible) continue;
      L.mesh.position.copy(this.muzzle); L.mesh.quaternion.copy(this.q);
      L.u.uLen.value = this.len; L.u.uR.value = Math.max(0.01, this.baseR * L.rs * wd);
      L.u.uA.value = L.a * (on ? Math.min(1, w * 1.6) : pre * 0.9); L.u.uHeatEnd.value = this.heatEnd;
    }
    // ---- muzzle ball / contact ball
    this.muzzleBall.visible = on || this.focus > 0.85;
    this.muzzleBall.position.copy(this.muzzle).addScaledVector(this.dir, 0.15);
    this.muzzleBall.scale.setScalar(Math.max(0.01, (on ? 0.6 * w : 0.25 * this.focus) * (0.9 + 0.2 * Math.sin(t * 90))));
    this.hitBall.visible = on; this.hitBall.position.copy(this.tgt).setY(Math.max(0.25, this.tgt.y + 0.2));
    this.hitBall.scale.setScalar(Math.max(0.01, 0.8 * w * (0.88 + 0.24 * Math.sin(t * 77))));
    const gr = this.gRing; gr.m.visible = on && this.tgt.y < 0.6;
    gr.m.position.set(this.tgt.x, 0.1, this.tgt.z); gr.m.rotation.set(-Math.PI / 2, 0, 0); gr.m.scale.setScalar(2.9 * Math.min(1, w) * pulse); gr.u.uA.value = Math.min(1, w);

    // ---- focusing rings: converge toward the palms while charging, then lock around the beam
    const f = clamp01(this.focus), ef = 1 - Math.pow(1 - f, 3);
    this.rings.forEach((r, i) => {
      r.m.visible = f > 0.02;
      if (!r.m.visible) return;
      const zSet = 1.05 + i * 1.0, rSet = 1.7 + i * 0.25;
      const z = THREE.MathUtils.lerp(zSet + 4.0, zSet, ef), rad = THREE.MathUtils.lerp(rSet + 1.4 + i * 0.3, rSet, ef) * (on ? 1 + 0.05 * Math.sin(t * 40 + i) : 1);
      r.m.position.copy(this.muzzle).addScaledVector(this.dir, z);
      this.qz.setFromAxisAngle(ZV, t * (i % 2 ? -1.1 : 1.3)); r.m.quaternion.copy(this.q).multiply(this.qz);
      r.m.scale.setScalar(rad); r.u.uA.value = Math.min(1, f * 1.4) * (on ? 1 : 0.8); r.u.uSpin.value = (i % 2 ? -1 : 1) * (1.4 + f * 2.2);
    });
    // ---- pulse rings racing down the beam
    this.pulseT -= dt;
    if (on && this.pulseT <= 0) { this.pulseT = 0.1; const p = this.pulses.find(p => p.z > this.len); if (p) p.z = 0.6; }
    for (const p of this.pulses) {
      if (p.z > this.len || !on) { p.m.visible = false; if (!on) p.z = 1e9; continue; }
      p.z += dt * 46; p.m.visible = p.z <= this.len;
      const prof = (1 + 0.35 * Math.exp(-p.z * 0.55)) * (1 - 0.2 * (p.z / this.len));
      p.m.position.copy(this.muzzle).addScaledVector(this.dir, p.z); p.m.quaternion.copy(this.q);
      p.m.scale.setScalar(this.baseR * 1.75 * prof * w * 1.05); p.u.uA.value = (1 - p.z / this.len) * 0.9;
    }
    // ---- afterburner plumes
    for (const j of this.jets) {
      const I = this.jet; j.m.visible = I > 0.03;
      if (!j.m.visible) continue;
      j.anchor.getWorldPosition(this.pa); j.anchor.getWorldQuaternion(this.q);
      j.m.position.copy(this.pa); j.m.quaternion.copy(this.q);
      const fl = 0.85 + 0.15 * Math.sin(t * 60 + j.u.uSeed.value);
      j.m.scale.set(j.r * (0.7 + I * 0.4), j.len * I * fl, j.r * (0.7 + I * 0.4)); j.u.uI.value = Math.min(1.5, I * 1.1);
    }
    // ---- molten decals cool down
    for (const d of this.molten) {
      if (d.life <= 0) continue;
      d.life -= dt; const k = Math.max(0, d.life / d.max);
      d.m.visible = k > 0; d.u.uHeat.value = Math.pow(k, 0.8) * 1.1; d.u.uA.value = Math.min(1, k * 2.5);
    }
    // ---- EMP waves
    for (const e of this.empRings) {
      if (e.t > e.life + e.delay) { e.m.visible = false; continue; }
      e.t += dt; const k = (e.t - e.delay) / e.life; e.m.visible = k >= 0 && k <= 1;
      if (!e.m.visible) continue; const ek = 1 - Math.pow(1 - k, 3);
      e.m.scale.setScalar(Math.max(0.1, e.r * ek)); e.u.uA.value = (1 - k) * 1.1;
    }
    // ---- reticle + label (billboards facing the live camera)
    const R = this.reticleM, show = this.reticle > 0.01, vp = s.v.pos;
    R.m.visible = this.labels.visible = show;
    if (show) {
      R.m.position.set(vp.x, vp.y + 1.15, vp.z); R.m.quaternion.copy(cam.quaternion);
      const sc = THREE.MathUtils.lerp(2.6, 1.55, 1 - Math.pow(1 - this.lock, 2)) * (this.lock >= 1 ? 1 + 0.06 * Math.sin(t * 24) : 1);
      R.m.scale.setScalar(sc); R.u.uA.value = this.reticle; R.u.uLock.value = this.lock >= 1 ? 1 : 0;
      this.labels.position.set(vp.x, vp.y + 1.15, vp.z).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), 1.95 * sc / 1.55).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), 0.9);
      this.labels.scale.set(1.9, 0.48, 1); (this.labels.material as THREE.SpriteMaterial).map = this.labelTex[this.lock >= 1 ? 1 : 0]; (this.labels.material as THREE.SpriteMaterial).opacity = this.reticle;
    }
    if (dt <= 0) return;

    // ---- world response: heat haze, light, sparks with sweep inertia, scorching
    if (on) {
      this.warpT -= dt; this.lightT -= dt;
      if (ex) {
        g.post.warpKey('ub-m', this.muzzle, 1, 3.2, 0.5);
        g.post.warpKey('ub-b1', this.pa.copy(this.muzzle).addScaledVector(this.dir, this.len * 0.4), 1, 3.6, 0.42);
        g.post.warpKey('ub-b2', this.pa.copy(this.muzzle).addScaledVector(this.dir, this.len * 0.75), 1, 4.2, 0.46);
        g.post.warpKey('ub-hit', this.tgt, 1, 5, 0.6);
      }
      if (this.lightT <= 0) {
        this.lightT = 0.09;
        g.fx.light(this.muzzle, UB.cyan, 24, 0.14, 15); g.fx.light(this.tgt.clone().setY(this.tgt.y + 0.8), 0xffd9a0, 20, 0.14, 12);
        g.fx.light(this.pa.copy(this.muzzle).lerp(this.tgt, 0.5), UB.cyan, 16, 0.14, 18);
      }
    }
  }

  /** ground sparks thrown along the sweep (inertia), call once per frame while the beam rides the floor */
  contact(vel: THREE.Vector3, strong = 1) {
    const g = this.s.g, p = this.tgt, n = Math.round(7 * strong);
    for (let i = 0; i < n; i++) {
      const gold = Math.random() < 0.55;
      g.fx.glow.spawn(p.x + rnd(-0.5, 0.5), 0.15, p.z + rnd(-0.5, 0.5), vel.x * rnd(0.15, 0.5) + rnd(-5, 5), rnd(4, 12), vel.z * rnd(0.15, 0.5) + rnd(-5, 5), rnd(0.3, 0.75), rnd(0.05, 0.1), gold ? (Math.random() < 0.5 ? UB.gold : UB.red) : (Math.random() < 0.5 ? UB.white : UB.cyan), 14, 1.1, { kind: Math.random() < 0.7 ? P_STREAK : P_EMBER, hdr: 2.4, heat: 0.8 });
    }
  }
}
