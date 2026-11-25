import * as THREE from 'three';
import { FX, THEMES, ADD, hdr, rnd, randSphere, NOISE, UV_VS, P_STREAK, P_EMBER, ZV, type FxTheme } from '../fx';
import { audio } from '../audio';

// =====================================================================================
//  TECH FX — the Mk.Ø armour's visual language for Thiên Cơ.
//  Hot white cores wrapped in violet plasma, cyan thruster heat, holographic scan rings,
//  guided micro-missiles with smoke, and a sustained core beam that scorches the ground.
// =====================================================================================

const N_VS = `varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const FLAME_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uI; uniform float uTime; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){ float v = vUv.y; float u = vUv.x;
  float n = vnoise(vec2(u*7. + uSeed, v*4. - uTime*16.));
  float n2 = vnoise(vec2(u*15. - uSeed, v*9. - uTime*26.));
  float body = (1. - v) * (0.55 + 0.45*n);
  float core = pow(1. - v, 3.) * (0.7 + 0.6*n2);
  float flick = 0.8 + 0.2*sin(uTime*60. + uSeed*5.);
  float a = smoothstep(1., 0.15, v + n*0.35) * uI * flick;
  vec3 c = uHot * core * 3.2 + uCol * (body * 1.9 + n2 * 0.6);
  gl_FragColor = vec4(c * a, 1.); }`;

const FIREBALL_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uT; uniform float uSeed; uniform float uStage; uniform float uVeil; varying vec2 vUv; varying vec3 vN;
${NOISE}
void main(){
  float n = vnoise(vUv*vec2(8., 4.) + uSeed + uT*1.5);
  float n2 = vnoise(vUv*vec2(19., 9.) - uSeed + uT*2.5);
  float e = n*0.6 + n2*0.4;
  float erode = smoothstep(uT*1.25 - 0.25, uT*1.25 + 0.05, e + 0.2);
  float fres = pow(1. - abs(vN.z), 1.6);
  float hot = pow(max(0., 1. - uT*1.6), 1.5);
  vec3 c = uHot * (hot * 3.5 * (0.5 + 0.5*n2) + 0.6*fres) + uCol * (1.8 * e + fres * 2.2);
  float a = erode * (1. - uT*uT);
  gl_FragColor = vec4(c * a * (1. - uStage * uVeil), 1.); }`;

const BEAM_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uA; uniform float uTime; uniform float uLen; varying vec2 vUv;
${NOISE}
void main(){ float u = vUv.x, v = vUv.y;
  float n = vnoise(vec2(u*5., v*uLen*0.7 - uTime*18.));
  float n2 = vnoise(vec2(u*11. + 3., v*uLen*1.6 - uTime*30.));
  float rings = pow(abs(sin(v*uLen*3.0 - uTime*40.)), 8.) * 0.6;
  vec3 c = uHot * (1.6 + rings) + uCol * (n*1.8 + n2*0.9);
  float head = smoothstep(0., 0.04, v) * (1. - smoothstep(0.92, 1., v));
  gl_FragColor = vec4(c * uA * head, 1.); }`;

const HOLO_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; uniform float uR; varying vec2 vUv;
float hexDist(vec2 p){ p = abs(p); float c = dot(p, normalize(vec2(1., 1.7320508))); return max(c, p.x); }
float hexEdge(vec2 uv){ vec2 r = vec2(1., 1.7320508); vec2 h = r*.5; vec2 a = mod(uv, r)-h; vec2 b = mod(uv-h, r)-h; vec2 gv = dot(a,a)<dot(b,b)? a : b; return .5 - hexDist(gv); }
void main(){ vec2 q = (vUv - .5)*2.; float d = length(q); if (d > 1.) discard;
  float e = 1. - smoothstep(0.02, 0.07, hexEdge(vUv*10.));
  float sweep = 1. - smoothstep(0., 0.08, abs(d - uR));
  float ticks = pow(abs(sin(atan(q.y, q.x)*24.)), 40.) * smoothstep(0.9, 0.97, d);
  float fall = (1. - d) * 0.6 + 0.4;
  float inside = step(d, uR + 0.05);
  vec3 c = uCol * (e * 0.9 * inside * fall + sweep * 3. + ticks * 1.5);
  gl_FragColor = vec4(c * uA, 1.); }`;

/** small flame cone that can be parented to any joint; -Y is the exhaust direction */
export class Thruster {
  group = new THREE.Group();
  inner: THREE.Mesh; outer: THREE.Mesh;
  mi: THREE.ShaderMaterial; mo: THREE.ShaderMaterial;
  i = 0; size: number;
  private fx: FX; private _p = new THREE.Vector3(); private _d = new THREE.Vector3(); private _q = new THREE.Quaternion();
  constructor(fx: FX, size = 0.14, th: FxTheme = THEMES.thienco) {
    this.fx = fx; this.size = size;
    const mk = (r: number, h: number) => { const g = new THREE.ConeGeometry(r, h, 6, 1, true); g.rotateX(Math.PI); g.translate(0, -h / 2, 0); return g; };
    const uni = (col: number, hot: number) => ({ uCol: { value: hdr(col, 1) }, uHot: { value: hdr(hot, 1) }, uI: { value: 0 }, uTime: fx.timeU, uSeed: { value: Math.random() * 9 } });
    this.mi = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: FLAME_FS, uniforms: uni(th.accent, 0xffffff), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mo = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: FLAME_FS, uniforms: uni(th.main, th.accent), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.inner = new THREE.Mesh(mk(size * 0.55, 1), this.mi);
    this.outer = new THREE.Mesh(mk(size, 1), this.mo);
    this.inner.renderOrder = 5; this.outer.renderOrder = 4;
    this.inner.frustumCulled = this.outer.frustumCulled = false;
    this.group.add(this.outer, this.inner);
    this.group.visible = false;
    this.group.userData.noGhost = true;
  }
  /** intensity 0..1.5 (1 = cruise, >1 afterburner). Call every frame. */
  set(want: number, dt: number) {
    this.i += (want - this.i) * Math.min(1, dt * (want > this.i ? 22 : 9));
    const I = this.i;
    this.group.visible = I > 0.03;
    if (!this.group.visible) return;
    const len = 0.35 + I * 1.1, w = 0.75 + I * 0.4;
    this.inner.scale.set(w, len * 0.8, w); this.outer.scale.set(w * 1.15, len, w * 1.15);
    this.mi.uniforms.uI.value = Math.min(1.6, I * 1.2); this.mo.uniforms.uI.value = Math.min(1.3, I);
    if (dt > 0 && I > 0.3 && Math.random() < I * 0.5) {
      this.group.getWorldPosition(this._p); this.group.getWorldQuaternion(this._q);
      this._d.set(0, -1, 0).applyQuaternion(this._q);
      const sp = 4 + I * 6;
      this.fx.glow.spawn(this._p.x, this._p.y, this._p.z, this._d.x * sp + rnd(-1, 1), this._d.y * sp + rnd(-1, 1), this._d.z * sp + rnd(-1, 1), rnd(0.15, 0.35), rnd(0.04, 0.07), Math.random() < 0.6 ? 0x5ff2ff : 0xffffff, 0, 2.5, { kind: Math.random() < 0.5 ? P_STREAK : P_EMBER, hdr: 2.2, heat: 0.6 });
      if (this._p.y < 1.4 && Math.random() < 0.4) this.fx.dust.spawn(this._p.x, 0.08, this._p.z, rnd(-2, 2), rnd(0.5, 1.5), rnd(-2, 2), rnd(0.3, 0.5), rnd(0.08, 0.14), 0xcbb89a, 1, 2);
    }
  }
}

/** sustained energy beam; call update() each frame while firing, then dispose() */
export class Beam {
  grp = new THREE.Group();
  core: THREE.Mesh; glow: THREE.Mesh; muzzle: THREE.Mesh;
  mc: THREE.ShaderMaterial; mg: THREE.ShaderMaterial; mm: THREE.MeshBasicMaterial;
  a = 0; sparkT = 0; scorchT = 0;
  private fx: FX; private th: FxTheme;
  constructor(fx: FX, th: FxTheme = THEMES.thienco) {
    this.fx = fx; this.th = th;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
    const uni = (col: number, hot: number) => ({ uCol: { value: hdr(col, 1) }, uHot: { value: hdr(hot, 1) }, uA: { value: 0 }, uTime: fx.timeU, uLen: { value: 10 } });
    this.mc = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: BEAM_FS, uniforms: uni(0xffffff, 0xffffff), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mg = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: BEAM_FS, uniforms: uni(th.main, th.accent), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.core = new THREE.Mesh(geo, this.mc); this.glow = new THREE.Mesh(geo, this.mg);
    this.mm = ADD(0xffffff, 1, 3.5);
    this.muzzle = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), this.mm);
    this.core.renderOrder = 6; this.glow.renderOrder = 5; this.muzzle.renderOrder = 6;
    [this.core, this.glow, this.muzzle].forEach((m) => { m.frustumCulled = false; });
    this.grp.add(this.glow, this.core, this.muzzle);
    fx.scene.add(this.grp);
  }
  update(from: THREE.Vector3, dir: THREE.Vector3, len: number, want: number, dt: number) {
    this.a += (want - this.a) * Math.min(1, dt * 20);
    const A = this.a;
    this.grp.position.copy(from);
    this.grp.quaternion.setFromUnitVectors(ZV, dir);
    const rc = 0.12 + A * 0.1, rg = 0.3 + A * 0.32;
    this.core.scale.set(rc, rc, len); this.glow.scale.set(rg, rg, len);
    this.muzzle.scale.setScalar(0.25 + A * 0.4 + Math.sin(this.fx.timeU.value * 50) * 0.05);
    this.mc.uniforms.uA.value = A; this.mg.uniforms.uA.value = A * 0.9; this.mm.opacity = A;
    this.mc.uniforms.uLen.value = len; this.mg.uniforms.uLen.value = len;
    if (dt <= 0 || A < 0.2) return;
    const end = from.clone().addScaledVector(dir, len);
    this.sparkT -= dt;
    if (this.sparkT <= 0) {
      this.sparkT = 0.04;
      this.fx.sparks(end, 4, this.th.accent, 8, 0.06);
      this.fx.star(end, this.th.main, 1.2 + A, 0.08, 4);
      for (let i = 0; i < 3; i++) { const s = Math.random(); const p = from.clone().lerp(end, s); this.fx.glow.spawn(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), rnd(0.2, 0.4), 0.05, this.th.main, 0, 2, { kind: P_EMBER, hdr: 2.2 }); }
      this.fx.light(end, this.th.main, 22, 0.1, 9);
    }
    this.scorchT -= dt;
    if (this.scorchT <= 0 && end.y < 2.2) { this.scorchT = 0.16; this.fx.scorch(new THREE.Vector3(end.x, 0, end.z), 0.9, this.th.main); this.fx.dustPuff(new THREE.Vector3(end.x, 0, end.z), 3, 0x8a7a64, 0.8); }
  }
  dispose() { this.fx.scene.remove(this.grp); this.mc.dispose(); this.mg.dispose(); this.mm.dispose(); this.core.geometry.dispose(); }
}

function holoTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, S, S); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.imageSmoothingEnabled = false;
  const C = S / 2;
  x.lineWidth = 2; x.beginPath(); x.arc(C, C, 60, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 1; x.beginPath(); x.arc(C, C, 44, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const r0 = i % 3 ? 56 : 50; x.beginPath(); x.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0); x.lineTo(C + Math.cos(a) * 60, C + Math.sin(a) * 60); x.stroke(); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; x.save(); x.translate(C + Math.cos(a) * 30, C + Math.sin(a) * 30); x.rotate(a); x.fillRect(-6, -1, 12, 2); x.fillRect(-1, -6, 2, 12); x.restore(); }
  x.lineWidth = 1.5; x.beginPath(); x.rect(C - 10, C - 10, 20, 20); x.stroke();
  const tex = new THREE.CanvasTexture(c); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
  return tex;
}

export class TechFX {
  fx: FX;
  th: FxTheme = THEMES.thienco;
  holo = typeof document === 'undefined' ? new THREE.Texture() : holoTexture();
  constructor(fx: FX) { this.fx = fx; }
  thruster(size = 0.14) { return new Thruster(this.fx, size, this.th); }
  beam() { return new Beam(this.fx, this.th); }

  // ---------------- projectile bodies ----------------
  boltMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), ADD(0xffffff, 1, 3.4));
    core.scale.set(0.09, 0.09, 0.55);
    const halo = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), ADD(this.th.main, 0.7, 2.2));
    halo.scale.set(0.26, 0.26, 0.8);
    g.add(halo, core);
    g.children.forEach((c) => (c.renderOrder = 5));
    this.fx.scene.add(g);
    return g;
  }
  orbMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), ADD(0xffffff, 1, 3.2));
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), ADD(this.th.main, 0.55, 2.0));
    const ring = new THREE.Mesh(this.fx.ringGeo, ADD(this.th.accent, 0.9, 2.2));
    ring.scale.setScalar(1.3);
    g.add(halo, core, ring);
    g.children.forEach((c) => (c.renderOrder = 5));
    this.fx.scene.add(g);
    return g;
  }
  missileMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.42), new THREE.MeshLambertMaterial({ color: 0xe6e9f0 }));
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.1), new THREE.MeshLambertMaterial({ color: 0x3a3f4a })); nose.position.z = 0.25;
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.1), new THREE.MeshLambertMaterial({ color: 0x9a5cff })); fin1.position.z = -0.16;
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.1), new THREE.MeshLambertMaterial({ color: 0x9a5cff })); fin2.position.z = -0.16;
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), ADD(0x5ff2ff, 1, 3)); flame.scale.set(0.07, 0.07, 0.3); flame.position.z = -0.33;
    g.add(body, nose, fin1, fin2, flame);
    this.fx.scene.add(g);
    return g;
  }

  // ---------------- muzzle / trails / hits ----------------
  palmFlash(pos: THREE.Vector3, dir: THREE.Vector3, power = 0.6) {
    const fx = this.fx;
    fx.star(pos, this.th.accent, 1.2 + power * 1.6, 0.09, 4, 0xffffff);
    fx.ring(pos, 0.8 + power, this.th.main, 0.16, 0, true);
    for (let i = 0; i < 5 + power * 6; i++) { const sp = rnd(6, 12); fx.glow.spawn(pos.x, pos.y, pos.z, dir.x * sp + rnd(-2, 2), dir.y * sp + rnd(-1, 1), dir.z * sp + rnd(-2, 2), rnd(0.1, 0.2), 0.05, i % 2 ? this.th.accent : 0xffffff, 0, 4, { kind: P_STREAK, hdr: 2.6 }); }
    fx.light(pos, this.th.main, 12 + power * 14, 0.12, 7);
  }
  boltTrail(pos: THREE.Vector3, dir: THREE.Vector3) {
    this.fx.glow.spawn(pos.x + rnd(-0.08, 0.08), pos.y + rnd(-0.08, 0.08), pos.z + rnd(-0.08, 0.08), -dir.x * rnd(1, 3), -dir.y * 1 + rnd(-0.3, 0.3), -dir.z * rnd(1, 3), rnd(0.12, 0.22), rnd(0.04, 0.06), Math.random() < 0.5 ? this.th.main : this.th.accent, 0, 3, { kind: P_STREAK, hdr: 2.2 });
  }
  orbTrail(pos: THREE.Vector3) {
    const sv = randSphere(new THREE.Vector3());
    this.fx.glow.spawn(pos.x + sv.x * 0.5, pos.y + sv.y * 0.5, pos.z + sv.z * 0.5, -sv.x * 2, 1 - sv.y, -sv.z * 2, rnd(0.2, 0.4), rnd(0.05, 0.09), Math.random() < 0.6 ? this.th.main : 0xffffff, 0, 2, { kind: P_EMBER, hdr: 2.4 });
  }
  missileTrail(pos: THREE.Vector3, dir: THREE.Vector3) {
    this.fx.dust.spawn(pos.x - dir.x * 0.3, pos.y - dir.y * 0.3, pos.z - dir.z * 0.3, rnd(-0.6, 0.6), rnd(0.2, 0.8), rnd(-0.6, 0.6), rnd(0.45, 0.8), rnd(0.1, 0.17), Math.random() < 0.6 ? 0xd8dce4 : 0x9a9aa8, -0.2, 1.4);
    if (Math.random() < 0.6) this.fx.glow.spawn(pos.x - dir.x * 0.35, pos.y - dir.y * 0.35, pos.z - dir.z * 0.35, -dir.x * 2, -dir.y * 2, -dir.z * 2, rnd(0.08, 0.16), 0.05, 0x5ff2ff, 0, 2, { kind: P_STREAK, hdr: 2.4 });
  }
  boltHit(pos: THREE.Vector3, dir: THREE.Vector3) {
    const fx = this.fx;
    fx.star(pos, this.th.main, 1.5, 0.1, 4, 0xffffff);
    fx.sparks(pos, 10, this.th.accent, 9, 0.06);
    fx.ring(pos, 1.2, this.th.main, 0.16, 0, true);
    fx.bolt(pos, pos.clone().addScaledVector(dir, -0.6).add(randSphere(new THREE.Vector3()).multiplyScalar(0.5)), this.th.accent, 0.08, 0.3, 0.025, false);
    fx.light(pos, this.th.main, 14, 0.12, 7);
    if (pos.y < 1.8) fx.scorch(new THREE.Vector3(pos.x, pos.y, pos.z), 0.6, this.th.main);
  }
  /** fireball + ring + debris + smoke. size ~ 1 small missile … 3 big */
  explosion(pos: THREE.Vector3, size = 1, stageVeil = 0) {
    const fx = this.fx;
    const mat = new THREE.ShaderMaterial({ vertexShader: N_VS, fragmentShader: FIREBALL_FS, uniforms: { uCol: { value: hdr(this.th.main, 1) }, uHot: { value: hdr(0xffffff, 1) }, uT: { value: 0 }, uSeed: { value: Math.random() * 9 }, uStage: fx.stageClarity, uVeil: { value: stageVeil } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), mat);
    m.position.copy(pos); m.renderOrder = 4;
    const life = 0.32 + size * 0.1;
    fx.addTimed(m, life, (k) => { const age = 1 - k; mat.uniforms.uT.value = age; const s = (0.6 + size * 0.9) * (0.4 + 0.6 * (1 - Math.pow(1 - age, 3))); m.scale.setScalar(s); });
    fx.sphereBurst(pos, 1.6 + size * 1.4, this.th.accent, 0.22, 1.6, stageVeil);
    fx.star(pos, this.th.accent, 2 + size * 1.5, 0.14, 4, 0xffffff, undefined, stageVeil);
    fx.sparks(pos, Math.round(10 + size * 10), this.th.spark, 10 + size * 3, 0.07);
    const sv = new THREE.Vector3();
    for (let i = 0; i < 6 + size * 6; i++) { randSphere(sv); fx.glow.spawn(pos.x, pos.y, pos.z, sv.x * 5, Math.abs(sv.y) * 5 + 1, sv.z * 5, rnd(0.4, 0.9), rnd(0.05, 0.1), i % 2 ? this.th.main : 0xffa860, 6, 1.5, { kind: P_EMBER, hdr: 2.4, heat: 0.5 }); }
    for (let i = 0; i < 4 + size * 5; i++) { randSphere(sv); fx.dust.spawn(pos.x, pos.y, pos.z, sv.x * 3, Math.abs(sv.y) * 3 + 1.5, sv.z * 3, rnd(0.6, 1.1), rnd(0.12, 0.22), i % 3 ? 0x3a3340 : 0x6a6a78, 1.5, 1.2); }
    if (pos.y < 2.5) { const p0 = new THREE.Vector3(pos.x, pos.y, pos.z); fx.ring(p0, 2 + size * 1.5, this.th.main, 0.3, .08, false, stageVeil); fx.scorch(p0, 0.9 + size * 0.6, this.th.main); fx.debris(p0, Math.round(4 + size * 4), 0x4a4038); fx.dustPuff(p0, Math.round(4 + size * 4), 0xcbb89a, 1 + size * 0.5); }
    fx.light(pos, this.th.main, 20 + size * 20, 0.25, 8 + size * 4, stageVeil);
    fx.post?.shockAt(pos, 0.4 + size * 0.35, 1.0, 0.4);
    if (size >= 1.5) { fx.post?.punch(0.5 + size * 0.3, size >= 2.5 ? 0.6 : 0, pos, fx.camera ?? undefined); fx.blast(pos, 6 + size * 3, 6 + size * 3); }
    audio.explode(size);
  }
  /** holographic scan sweep on the ground + ring */
  scanSweep(pos: THREE.Vector3, r: number, life = 0.6) {
    const fx = this.fx;
    const mat = fx.mkMat(HOLO_FS, { uCol: { value: hdr(this.th.accent, 1) }, uA: { value: 1 }, uR: { value: 0 } });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pos.x, pos.y + 0.07, pos.z); mesh.scale.setScalar(r * 2); mesh.renderOrder = 4;
    fx.addTimed(mesh, life, (k) => { const age = 1 - k; mat.uniforms.uR.value = Math.min(1, age * 2.2); mat.uniforms.uA.value = Math.min(1, k * 3) * 0.9; });
    fx.ring(pos, r * 1.05, this.th.accent, life * 0.6, 0.1);
    audio.lockOn();
  }
  /** target brackets that converge on a point (billboard) */
  lockOn(getPos: () => THREE.Vector3, life = 1.0) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const mat = ADD(this.th.accent, 1, 2.4);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 4; i++) {
      const sx = i % 2 ? 1 : -1, sy = i < 2 ? 1 : -1;
      const h = new THREE.Mesh(geo, mat); h.scale.set(0.3, 0.05, 0.05); h.position.set(sx * 0.55, sy * 0.7, 0);
      const v = new THREE.Mesh(geo, mat); v.scale.set(0.05, 0.3, 0.05); v.position.set(sx * 0.68, sy * 0.57, 0);
      grp.add(h, v);
    }
    const dot = new THREE.Mesh(geo, ADD(0xffffff, 1, 3)); dot.scale.setScalar(0.07); grp.add(dot);
    grp.children.forEach((c) => (c.renderOrder = 6));
    fx.addTimed(grp, life, (k) => {
      const age = (1 - k) * life;
      const p = getPos();
      grp.position.set(p.x, p.y + 1.0, p.z);
      const s = age < 0.25 ? 2.4 - (age / 0.25) * 1.4 : 1 + Math.sin(age * 20) * 0.04;
      grp.scale.setScalar(s);
      mat.opacity = Math.min(1, k * 4) * (age < 0.25 ? 0.6 : 1);
      grp.rotation.z = age < 0.25 ? (0.25 - age) * 2 : 0;
    }, 0, true);
  }
  /** vent steam / overheat */
  steam(pos: THREE.Vector3, n = 3) { this.fx.smoke(pos, n, 0xdfe3ea, 2.2, 0.3); }
  /** thruster jump / takeoff burst under the feet */
  liftoff(pos: THREE.Vector3, power = 1) {
    const fx = this.fx;
    const p0 = new THREE.Vector3(pos.x, pos.y + 0.05, pos.z);
    fx.ring(p0, 1.6 + power, this.th.accent, 0.3, 0.05);
    fx.sphereBurst(p0.clone().setY(p0.y + 0.3), 1.2 + power * 0.6, this.th.accent, 0.2, 1.4);
    for (let i = 0; i < 12 + power * 8; i++) { const a = Math.random() * Math.PI * 2, s = rnd(3, 7) * power; fx.glow.spawn(p0.x, p0.y + 0.2, p0.z, Math.cos(a) * s, rnd(-1, 1), Math.sin(a) * s, rnd(0.2, 0.4), 0.06, i % 2 ? this.th.accent : 0xffffff, 0, 3, { kind: P_STREAK, hdr: 2.3 }); }
    if (pos.y < 0.5) fx.dustPuff(p0, Math.round(8 + power * 6), 0xcbb89a, 1.3 + power * 0.5);
    fx.light(p0.clone().setY(p0.y + 0.5), this.th.accent, 18 + power * 10, 0.2, 8);
    audio.thrust(0.35, 0.35 * power);
  }
  /** heavy armoured landing: ring, fracture, debris, dust, servo */
  landing(pos: THREE.Vector3, power = 1, stageVeil = 0) {
    const fx = this.fx;
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    fx.ring(p0, 3 + power * 3, 0xffffff, 0.4, .08, false, stageVeil); fx.ring(p0, 2 + power * 2, this.th.main, 0.35, .08, false, stageVeil);
    fx.crack(p0, 1.8 + power * 1.6, this.th.main);
    fx.debris(p0, Math.round(8 + power * 10));
    fx.dustPuff(p0, Math.round(10 + power * 10), 0xcbb89a, 1.6 + power);
    fx.scorch(p0, 1.2 + power, this.th.main);
    fx.star(p0.clone().setY(p0.y + 0.5), this.th.accent, 2 + power * 2, 0.14, 4, undefined, undefined, stageVeil);
    fx.light(p0.clone().setY(p0.y + 1), this.th.main, 24 + power * 16, 0.25, 10, stageVeil);
    fx.post?.shockAt(p0.clone().setY(p0.y + 0.4), 0.7 + power * 0.5, 1.2, 0.5);
    fx.post?.punch(0.5 + power * 0.4, power > 1 ? 0.5 : 0, p0, fx.camera ?? undefined);
    audio.land(); audio.thrust(0.25, 0.3); audio.servo();
    if (power >= 1) audio.boom();
  }
  /** afterburner dash streak */
  boostStreak(from: THREE.Vector3, to: THREE.Vector3) {
    this.fx.dashLine(from, to, this.th, 1.0);
    const d = to.clone().sub(from); const L = d.length(); if (L < 0.3) return; d.divideScalar(L);
    for (let i = 0; i < Math.min(14, L * 2); i++) { const p = from.clone().lerp(to, Math.random()); this.fx.glow.spawn(p.x, p.y + rnd(0.3, 1.5), p.z, -d.x * 3, rnd(0, 1), -d.z * 3, rnd(0.15, 0.3), 0.06, this.th.accent, 0, 3, { kind: P_STREAK, hdr: 2.2 }); }
    audio.thrust(0.3, 0.4);
  }
  /** chest core pulse (ult charge / overcharge) */
  corePulse(pos: THREE.Vector3, power = 1) {
    const fx = this.fx;
    fx.star(pos, this.th.main, 1.5 + power * 2, 0.14, 4, 0xffffff);
    fx.ring(pos, 1 + power * 1.5, this.th.accent, 0.25, 0, true);
    fx.sphereBurst(pos, 0.8 + power, this.th.main, 0.25, 1.8);
    fx.light(pos, this.th.main, 16 + power * 14, 0.2, 8);
  }
  /** ult charge ambience: embers converging + arcs between armour plates */
  ultCharge(pos: THREE.Vector3) {
    const fx = this.fx;
    fx.chargeIn(pos, Math.random() < 0.5 ? this.th.main : this.th.accent, 4, 3.6);
    if (Math.random() < 0.3) fx.bolt(pos.clone().setY(pos.y + 1.35), pos.clone().add(new THREE.Vector3(rnd(-1.2, 1.2), rnd(0.2, 2.2), rnd(-1.2, 1.2))), this.th.accent, 0.08, 0.4, 0.03, false);
    if (Math.random() < 0.4) fx.aura(pos, this.th.main, 2, 2.2);
  }
  /** overcharged core beam strike: the ult finisher */
  finale(pos: THREE.Vector3, dir: THREE.Vector3) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 1.1);
    this.explosion(c, 3, .995);
    fx.pillar(new THREE.Vector3(pos.x, pos.y, pos.z), this.th.main, 1.2, 1.4, 18, .88);
    fx.ring(new THREE.Vector3(pos.x, pos.y, pos.z), 14, 0xffffff, 0.8); fx.ring(new THREE.Vector3(pos.x, pos.y, pos.z), 9, this.th.accent, 0.6);
    fx.pressureLines(c, dir, 16, this.th.accent, 2.4);
    for (let k = 0; k < 6; k++) { const p = new THREE.Vector3(pos.x, pos.y, pos.z).addScaledVector(dir, k * 2.2); fx.scorch(p, 1.6, this.th.main); fx.crack(p, 2.2, this.th.main); }
    fx.lightning(pos.clone(), 14, this.th.accent, .82);
    fx.post?.impactFrame(0.12, this.th.impact);
    fx.post?.shockAt(c, 1.4, 2, 0.8); fx.post?.punch(1.3, 1.2, c, fx.camera ?? undefined);
    fx.blast(pos, 22, 16);
    audio.boom(); audio.thunder(); audio.explode(2.5);
  }
}
