import * as THREE from 'three';
import { amaterasuMat, chidoriMat, flameCards } from '../../vfx/comboShaders';
import { NOISE, timeUniform } from '../../vfx/comboShaders';
import { mulberry32 } from './rocks';
import { YANG, YANG_HOT, YANG_RED, YIN, YIN_HOT, bladeMat, coreMat, crystalMat, plasmaMat, windMat } from './shaders';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = THREE.MathUtils.clamp;
const ease = (u: number) => u * u * (3 - 2 * u);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

// ================================================================== Hắc Trượng Lục Đạo (instanced rods)
export interface Rod { from: THREE.Vector3; to: THREE.Vector3; t0: number; dur: number }
export class RodField {
  readonly mesh: THREE.InstancedMesh; readonly rods: Rod[] = [];
  private geo: THREE.BufferGeometry; private mat: THREE.ShaderMaterial; private d = new THREE.Object3D(); private q = new THREE.Quaternion();
  private pinned = 0;
  constructor(readonly n: number, center: THREE.Vector3, yang: THREE.Vector3, seed: number, t0: number, gap: number) {
    const rnd = mulberry32(seed);
    const shaft = new THREE.CylinderGeometry(0.075, 0.075, 5.2, 6, 1, false); shaft.rotateX(Math.PI / 2); shaft.translate(0, 0, -2.6);
    const tip = new THREE.ConeGeometry(0.075, 0.6, 6); tip.rotateX(Math.PI / 2); tip.translate(0, 0, 0.3);
    const ring = new THREE.TorusGeometry(0.17, 0.045, 5, 10); ring.translate(0, 0, -5.1);
    this.geo = mergeSimple([shaft, tip, ring]);
    this.mat = new THREE.ShaderMaterial({
      fog: false, uniforms: { uT: timeUniform(), uFade: { value: 1 } },
      vertexShader: `varying vec3 vC; varying vec3 vL; void main(){
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #else
          vC = vec3(1.0);
        #endif
        vL = position; gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.0); }`,
      fragmentShader: NOISE + `uniform float uT, uFade; varying vec3 vC; varying vec3 vL;
        void main(){ float b = step(0.5, fract(vL.z*0.9 + uT*0.4)); float tipHot = smoothstep(-0.8, 0.5, vL.z);
          vec3 c = vec3(0.012,0.006,0.02) + vC * (0.28*b + 0.9*tipHot) ; gl_FragColor = vec4(c*uFade, 1.0); }`,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    const gold = new THREE.Color(YANG).multiplyScalar(1.6), vio = new THREE.Color(YIN).multiplyScalar(1.7);
    for (let i = 0; i < n; i++) {
      const fromYang = i % 2 === 0, dirSide = fromYang ? yang : yang.clone().negate();
      // target: a ring close around the victim — tips end just beside the body, pinning it
      const a = (i / n) * Math.PI * 2 + rnd() * 0.2, r = 0.55 + rnd() * 1.0, h = 0.15 + rnd() * 2.3;
      const to = center.clone().add(V(Math.cos(a) * r, h, Math.sin(a) * r));
      // launch: high arc on the caster's side of the board
      const la = Math.atan2(dirSide.z, dirSide.x) + (rnd() - 0.5) * 1.5, lr = 9 + rnd() * 8;
      const from = center.clone().add(V(Math.cos(la) * lr, 7 + rnd() * 9, Math.sin(la) * lr));
      this.rods.push({ from, to, t0: t0 + i * gap + rnd() * gap * 0.8, dur: 0.17 + rnd() * 0.06 });
      this.mesh.setColorAt(i, fromYang ? gold : vio);
    }
    this.mesh.name = 'taiji-rods';
  }
  /** impacts that landed during this frame (for sparks / hit ticks) */
  landed(t: number, prevT: number) { return this.rods.map((r, i) => ({ r, i })).filter(({ r }) => prevT < r.t0 + r.dur && t >= r.t0 + r.dur); }
  update(t: number, suckT: number, core: THREE.Vector3, fade = 1) {
    const d = this.d; this.mat.uniforms.uFade.value = fade;
    for (let i = 0; i < this.n; i++) {
      const r = this.rods[i];
      if (t < r.t0) { d.position.set(0, -80, 0); d.scale.setScalar(0.0001); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); continue; }
      const u = cl((t - r.t0) / r.dur, 0, 1), e = u * u * (3 - 2 * u);
      const dir = r.to.clone().sub(r.from).normalize();
      this.q.setFromUnitVectors(Z, dir);
      const pos = r.from.clone().lerp(r.to, e);
      if (u >= 1) { const w = Math.sin(t * 70 + i) * Math.max(0, 1 - (t - r.t0 - r.dur) * 3.5) * 0.05; pos.addScaledVector(Y, w); }
      let sc = 1;
      if (t > suckT) {          // Địa Bộc: the rods are ripped out and drawn into the gravity core in a spiral
        const k = cl((t - suckT - (i % 7) * 0.05) / 0.9, 0, 1), ek = k * k * (3 - 2 * k) ;
        const spiral = ek * 6.0 + i; const off = V(Math.cos(spiral), 0, Math.sin(spiral)).multiplyScalar(4 * (1 - ek));
        pos.lerp(core.clone().add(off), ek);
        this.q.setFromUnitVectors(Z, core.clone().sub(pos).normalize().add(dir.clone().multiplyScalar(1 - ek)).normalize());
        sc = 1 - ek * 0.9;
        if (k >= 1) sc = 0.0001;
      }
      d.position.copy(pos); d.quaternion.copy(this.q); d.scale.setScalar(Math.max(0.0001, sc)); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.pinned = this.rods.filter(r => t >= r.t0 + r.dur).length;
  }
  get landedCount() { return this.pinned; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}

function mergeSimple(geos: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry(); const pos: number[] = []; const idx: number[] = []; let base = 0;
  for (const g of geos) {
    const ng = g.index ? g : g;
    const p = ng.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base); else for (let i = 0; i < p.count; i++) idx.push(base + i);
    base += p.count; g.dispose();
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setIndex(idx); return out;
}

// ================================================================== 9 Hắc Cầu Đạo Ngọc (Noruta) — black truth-seeking orbs
export class OrbSet {
  readonly group = new THREE.Group(); readonly orbs: THREE.Mesh[] = []; private geo = new THREE.IcosahedronGeometry(0.42, 2); private mat = coreMat();
  constructor(readonly n = 9) {
    (this.mat.uniforms.uViolet as THREE.IUniform<number>).value = 0;
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; this.group.add(m); this.orbs.push(m); }
    this.group.name = 'taiji-orbs';
  }
  dispose() { this.group.removeFromParent(); this.geo.dispose(); this.mat.dispose(); }
}

// ================================================================== Kusanagi — lightning blades
export class BladeSet {
  readonly group = new THREE.Group(); readonly blades: THREE.Group[] = [];
  private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = [];
  constructor(readonly n = 6) {
    const steel = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcdb8ff).multiplyScalar(0.9), fog: false });
    const hilt = new THREE.MeshBasicMaterial({ color: 0x1a0c33, fog: false });
    const bl = new THREE.ConeGeometry(0.17, 3.8, 4); bl.rotateX(Math.PI / 2); bl.translate(0, 0, -1.9); bl.scale(0.55, 1, 1);
    const gd = new THREE.BoxGeometry(0.9, 0.12, 0.2); gd.translate(0, 0, -3.8);
    const hl = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 5); hl.rotateX(Math.PI / 2); hl.translate(0, 0, -4.4);
    const sheet = new THREE.PlaneGeometry(4.6, 1.2); sheet.rotateY(Math.PI / 2); sheet.translate(0, 0, -2.1);
    const chi = chidoriMat(0xd8c8ff, 0xffffff); chi.uniforms.uLen.value = 2.0;
    this.geos.push(bl, gd, hl, sheet); this.mats.push(steel, hilt, chi);
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bl, steel), new THREE.Mesh(gd, hilt), new THREE.Mesh(hl, hilt));
      const s1 = new THREE.Mesh(sheet, chi), s2 = s1.clone(); s2.rotation.z = Math.PI / 2; s1.renderOrder = s2.renderOrder = 9;
      g.add(s1, s2); g.visible = false; g.traverse(o => { o.frustumCulled = false; });
      this.group.add(g); this.blades.push(g);
    }
    this.group.name = 'taiji-kusanagi';
  }
  dispose() { this.group.removeFromParent(); this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); }
}

// ================================================================== Đại Ngọc Rasenshuriken
function bladeGeom(r0: number, R: number, sweep: number, W: number, seg = 22) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const s = i / seg, rho = r0 + (R - r0) * s, lead = sweep * s * s + 0.2 * s, trail = lead - W * Math.pow(1 - s, 0.55);
    pos.push(Math.cos(trail) * rho, 0, Math.sin(trail) * rho, Math.cos(lead) * rho, 0, Math.sin(lead) * rho);
    uv.push(s, 0, s, 1);
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
export class Rasenshuriken {
  readonly group = new THREE.Group(); private spin = new THREE.Group();
  private outer = new THREE.Group(); private inner = new THREE.Group(); private rings: THREE.Mesh[] = []; private orbs = new THREE.Group();
  private geos: THREE.BufferGeometry[] = []; private mats: (THREE.ShaderMaterial)[] = []; private orbGeo = new THREE.IcosahedronGeometry(0.34, 1);
  private core: THREE.Mesh; private halo: THREE.Mesh;
  constructor(light: boolean) {
    const gOuter = bladeGeom(1.4, 5.0, 1.4, 1.15), gInner = bladeGeom(0.5, 3.0, 1.1, 1.3);
    const mOuter = bladeMat(0xfff4b0, 0xffa21f, 0xd2300a, 1.0), mInner = bladeMat(0xffffff, 0xffe07a, 0xff7a14, 3.0);
    const mCore = plasmaMat(0xffffff, 0xff9a22), mHalo = plasmaMat(0xffe9a0, 0xff4a10);
    const mWind = windMat(0xff5a14, 0xffe27a); mWind.uniforms.uC0.value.multiplyScalar(0.45); mWind.uniforms.uC1.value.multiplyScalar(0.45);
    this.geos.push(gOuter, gInner); this.mats.push(mOuter, mInner, mCore, mHalo, mWind);
    for (let k = 0; k < 4; k++) {
      const a = new THREE.Mesh(gOuter, mOuter); a.rotation.y = k * Math.PI / 2; this.outer.add(a);
      const b = new THREE.Mesh(gInner, mInner); b.rotation.y = k * Math.PI / 2 + Math.PI / 4; this.inner.add(b);
    }
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, light ? 1 : 2), mCore);
    this.halo = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), mHalo);
    this.geos.push(this.core.geometry, this.halo.geometry);
    const wg = new THREE.CylinderGeometry(3.4, 3.4, 1.1, 48, 1, true); this.geos.push(wg);
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(wg, mWind); r.scale.set(1 + k * 0.42, 1 + k * 0.4, 1 + k * 0.42);
      r.rotation.set(k === 0 ? 0 : (k === 1 ? 0.9 : -0.9), k * 1.1, k === 2 ? 0.6 : 0); r.userData.k = k; this.rings.push(r); this.spin.add(r);
    }
    const orbMat = coreMat(); (orbMat.uniforms.uViolet as THREE.IUniform<number>).value = 0; this.mats.push(orbMat);
    for (let k = 0; k < 6; k++) { const o = new THREE.Mesh(this.orbGeo, orbMat); this.orbs.add(o); }
    this.spin.add(this.outer, this.inner, this.core, this.halo, this.orbs);
    this.group.add(this.spin);
    this.group.traverse(o => { o.frustumCulled = false; o.renderOrder = 10; });
    this.group.name = 'taiji-rasenshuriken'; this.group.visible = false;
  }
  /** s: scale, t: time, cam: faces the lens (blended so the 3D form still reads) */
  update(s: number, t: number, rate: number, cam: THREE.Vector3, glow = 1) {
    this.group.scale.setScalar(Math.max(0.0001, s));
    const to = cam.clone().sub(this.group.position).normalize();
    const face = to.multiplyScalar(0.75).add(V(0, 0.55, 0)).normalize();
    this.group.quaternion.setFromUnitVectors(Y, face);
    this.outer.rotation.y = t * rate; this.inner.rotation.y = -t * rate * 1.35;
    this.core.rotation.y = t * 9; this.halo.rotation.y = -t * 6;
    this.rings.forEach(r => { r.rotation.y += 0.09 * (r.userData.k % 2 ? -1 : 1) * rate * 0.06; });
    this.orbs.children.forEach((o, i) => { const a = t * 3.2 + i * Math.PI / 3; o.position.set(Math.cos(a) * 6.1, Math.sin(t * 5 + i) * 0.35, Math.sin(a) * 6.1); });
    this.mats.forEach(m => { if (m.uniforms.uA) m.uniforms.uA.value = glow; });
  }
  dispose() { this.group.removeFromParent(); this.geos.forEach(g => g.dispose()); this.mats.forEach(m => m.dispose()); this.orbGeo.dispose(); }
}

// ================================================================== Susanoo — crystal arm, great bow, Indra's arrow
interface Piece { mesh: THREE.Mesh; delay: number }
export class SusanooBow {
  readonly group = new THREE.Group(); readonly arrow = new THREE.Group();
  private pieces: Piece[] = []; private mat = crystalMat(0x5a2cc8, 0xe0c8ff);
  private stringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8dcff).multiplyScalar(2.4), fog: false, transparent: true });
  private prism = new THREE.CylinderGeometry(0.66, 1, 1, 6, 1); private spike = new THREE.ConeGeometry(1, 1, 5); private gem = new THREE.IcosahedronGeometry(1, 0);
  private geos: THREE.BufferGeometry[] = []; private extra: THREE.Material[] = [];
  private arm: Piece[][] = [[], []]; private limbs: Piece[] = []; private ribs: Piece[] = []; private fingers: Piece[][] = [[], []];
  private joints: Piece[] = []; private strings: THREE.Mesh[] = []; private spikes: Piece[] = [];
  private fl: THREE.Mesh; private fMat: THREE.ShaderMaterial; private sheets: THREE.Mesh[] = []; private headMesh: THREE.Mesh;
  /** frame results (read by the script for camera/ FX anchors) */
  readonly grip = V(); readonly nock = V(); readonly tipUp = V(); readonly tipDn = V(); readonly head = V(); readonly shoulderB = V(); readonly shoulderD = V();
  private X = V(1, 0, 0); private Yv = V(0, 1, 0); private Zv = V(0, 0, 1);

  constructor() {
    this.geos.push(this.prism, this.spike, this.gem); this.prism.translate(0, 0.5, 0); this.spike.translate(0, 0.5, 0);
    let order = 0; const mk = (g: THREE.BufferGeometry, bucket: Piece[], delay: number) => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 11; this.group.add(m); const p = { mesh: m, delay }; bucket.push(p); this.pieces.push(p); order++; return p; };
    // spectral ribs that tie the arm to the ground behind Saseke
    for (let i = 0; i < 6; i++) mk(this.prism, this.ribs, 0.02 + i * 0.03);
    // two arms: upper + fore (+ outer bracer) each
    for (let a = 0; a < 2; a++) { for (let i = 0; i < 4; i++) mk(this.prism, this.arm[a], 0.12 + a * 0.05 + i * 0.04); for (let i = 0; i < 5; i++) mk(this.spike, this.spikes, 0.2 + i * 0.03); for (let i = 0; i < 4; i++) mk(this.prism, this.fingers[a], 0.34 + i * 0.02); }
    for (let i = 0; i < 4; i++) mk(this.gem, this.joints, 0.1 + i * 0.03);
    // bow: 2 limbs × 9 segments + riser
    for (let i = 0; i < 20; i++) mk(this.prism, this.limbs, 0.28 + (i % 10) * 0.025);
    for (let i = 0; i < 8; i++) mk(this.spike, this.spikes, 0.4 + i * 0.02);
    // string
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(this.prism, this.stringMat); m.frustumCulled = false; m.renderOrder = 12; this.group.add(m); this.strings.push(m); }
    // arrow : shaft + crystal head + fins + Amaterasu fire + chidori sheets
    const shaft = new THREE.Mesh(this.prism, this.mat); shaft.scale.set(0.15, 10.4, 0.15); shaft.rotation.x = Math.PI / 2; shaft.position.z = 0;
    const headG = new THREE.ConeGeometry(0.55, 2.0, 4); headG.rotateX(Math.PI / 2); headG.translate(0, 0, 11.4); this.geos.push(headG);
    this.headMesh = new THREE.Mesh(headG, this.mat);
    const fin = new THREE.PlaneGeometry(0.7, 1.9); this.geos.push(fin); fin.rotateY(Math.PI / 2); fin.translate(0, 0.0, 0.2);
    const finMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb98cff).multiplyScalar(1.4), side: THREE.DoubleSide, fog: false }); this.extra.push(finMat);
    this.arrow.add(shaft, this.headMesh);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(fin, finMat); f.rotation.z = k * Math.PI / 3; this.arrow.add(f); }
    const fg = flameCards({ n: 16, line: V(0, 0, 10.2), h: [0.9, 1.9], w: [0.9, 1.5] }); this.geos.push(fg);
    this.fMat = amaterasuMat(); this.fMat.uniforms.uGrow.value = 1; this.fl = new THREE.Mesh(fg, this.fMat); this.fl.renderOrder = 13; this.arrow.add(this.fl);
    const chi = chidoriMat(0xd8c8ff, 0xffffff); chi.uniforms.uLen.value = 4; this.extra.push(chi);
    const sg = new THREE.PlaneGeometry(11.5, 1.7); this.geos.push(sg); sg.rotateY(Math.PI / 2); sg.translate(0, 0, 5.4);
    for (let k = 0; k < 2; k++) { const m = new THREE.Mesh(sg, chi); m.rotation.z = k * Math.PI / 2; m.renderOrder = 14; this.sheets.push(m); this.arrow.add(m); }
    this.arrow.traverse(o => { o.frustumCulled = false; });
    this.group.add(this.arrow);
    this.group.name = 'taiji-susanoo'; this.group.visible = false;
  }

  private place(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number, f: number) {
    const d = b.clone().sub(a), len = d.length();
    m.position.copy(a); m.quaternion.setFromUnitVectors(Y, len > 1e-4 ? d.divideScalar(len) : Y);
    m.scale.set(Math.max(1e-4, r * f), Math.max(1e-4, len * f), Math.max(1e-4, r * f));
  }
  private ik(S: THREE.Vector3, W: THREE.Vector3, pole: THREE.Vector3, l1 = 5.4, l2 = 5.4) {
    const d = W.clone().sub(S); let dist = d.length(); const dir = d.clone().divideScalar(dist || 1); dist = Math.min(dist, l1 + l2 - 0.02);
    const a = (dist * dist + l1 * l1 - l2 * l2) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    return S.clone().addScaledVector(dir, a).addScaledVector(p, h);
  }
  /** base: Saseke's position, aim: unit vector towards the Moon, build/draw 0..1 */
  update(base: THREE.Vector3, aim: THREE.Vector3, build: number, draw: number, fade: number, fire: number) {
    const up = Y, X = this.X.copy(up).cross(aim).normalize(), Yv = this.Yv.copy(aim).cross(X).normalize(), Zv = this.Zv.copy(aim);
    const back = V(-aim.x, 0, -aim.z).normalize();
    const mid = base.clone().addScaledVector(up, 5.6).addScaledVector(back, 2.2);
    const SB = this.shoulderB.copy(mid).addScaledVector(X, 2.7), SD = this.shoulderD.copy(mid).addScaledVector(X, -2.7);
    const G = this.grip.copy(mid).addScaledVector(Zv, 8.6).addScaledVector(Yv, 0.4);
    const N = this.nock.copy(G).addScaledVector(Zv, -(0.5 + draw * 5.6));
    const f = (p: Piece) => easeOut(cl((build - p.delay) / 0.22, 0, 1));
    // ribs: ground pillars up to the shoulders/spine
    this.ribs.forEach((p, i) => {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const g0 = base.clone().addScaledVector(back, 2.2 + k * 1.3).addScaledVector(X.clone().setY(0).normalize(), side * (1.8 + k * 0.9)); g0.y = 0;
      const tgt = mid.clone().addScaledVector(X, side * (1.4 + k * 0.5)).addScaledVector(up, -k * 1.0 - 0.4);
      this.place(p.mesh, g0, tgt, 0.55 - k * 0.1, f(p));
    });
    // arms
    const elbowB = this.ik(SB, G.clone().addScaledVector(Yv, -0.2), Yv.clone().multiplyScalar(1).addScaledVector(X, 0.7));
    const hand2 = N.clone().addScaledVector(Zv, -0.3);
    const elbowD = this.ik(SD, hand2, X.clone().multiplyScalar(-1).addScaledVector(Yv, 0.4));
    const arms: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [[SB, elbowB, G], [SD, elbowD, hand2]];
    arms.forEach(([s, e, w], a) => {
      const P = this.arm[a];
      this.place(P[0].mesh, s, e, 0.82, f(P[0])); this.place(P[1].mesh, e, w, 0.7, f(P[1]));
      this.place(P[2].mesh, s.clone().lerp(e, 0.18), s.clone().lerp(e, 0.86), 1.05, f(P[2])); this.place(P[3].mesh, e.clone().lerp(w, 0.12), e.clone().lerp(w, 0.82), 0.95, f(P[3]));
      // fingers
      const fg = this.fingers[a];
      for (let i = 0; i < 4; i++) {
        const ang = i * Math.PI / 2 + 0.5, off = X.clone().multiplyScalar(Math.cos(ang) * 0.5).addScaledVector(Yv, Math.sin(ang) * 0.5);
        const a0 = w.clone().add(off), b0 = a === 0 ? w.clone().addScaledVector(off, 0.35).addScaledVector(Zv, 0.9) : w.clone().addScaledVector(off, 0.5).addScaledVector(Zv, 0.9);
        this.place(fg[i].mesh, a0, b0, 0.22, f(fg[i]));
      }
    });
    this.joints.forEach((p, i) => {
      const c = [SB, SD, elbowB, elbowD][i], r = i < 2 ? 1.5 : 1.05;
      p.mesh.position.copy(c); p.mesh.scale.setScalar(r * f(p)); p.mesh.rotation.set(i, i * 2, 0);
    });
    // bow limbs: two chains following a curve that sweeps forward at the tips
    const L = 6.8, curve = (s: number) => G.clone().addScaledVector(X, s * L).addScaledVector(Zv, 2.5 * s * s).addScaledVector(Yv, 0);
    for (let side = 0; side < 2; side++) for (let i = 0; i < 9; i++) {
      const sgn = side ? 1 : -1, p = this.limbs[side * 10 + i];
      const s0 = sgn * (0.06 + i / 9 * 0.94), s1 = sgn * (0.06 + (i + 1) / 9 * 0.94);
      this.place(p.mesh, curve(s0), curve(s1), 0.62 - i * 0.045, f(p));
    }
    const riserP = this.limbs[9], riserQ = this.limbs[19];
    this.place(riserP.mesh, G.clone().addScaledVector(X, -0.1), G.clone().addScaledVector(X, 1.2).addScaledVector(Yv, 0.0), 0.8, f(riserP));
    this.place(riserQ.mesh, G.clone().addScaledVector(X, 0.1), G.clone().addScaledVector(X, -1.2), 0.8, f(riserQ));
    this.tipUp.copy(curve(1)); this.tipDn.copy(curve(-1));
    // spikes along the limbs and arms
    this.spikes.forEach((p, i) => {
      let a: THREE.Vector3, dir: THREE.Vector3, len = 1.2;
      if (i < 10) { const arm = i < 5 ? 0 : 1, k = (i % 5) / 4, s = arms[arm][0].clone().lerp(arms[arm][1], 0.15 + k * 0.7); a = s; dir = Yv.clone().multiplyScalar(0.8).addScaledVector(X, arm ? -0.6 : 0.6).normalize(); len = 1.9 - k * 0.5; }
      else { const k = i - 10, side = k % 2 ? 1 : -1, s = side * (0.25 + Math.floor(k / 2) * 0.22); a = curve(s); dir = Zv.clone().multiplyScalar(0.7).addScaledVector(Yv, 0.5).addScaledVector(X, side * 0.35).normalize(); len = 1.4; }
      this.place(p.mesh, a, a.clone().addScaledVector(dir, len), 0.3, f(p));
    });
    // string
    this.stringMat.opacity = fade * cl(build * 3 - 1.4, 0, 1);
    this.place(this.strings[0], this.tipUp, N, 0.07, 1); this.place(this.strings[1], this.tipDn, N, 0.07, 1);
    // arrow rides the string while nocked
    this.arrow.visible = build > 0.55;
    this.mat.uniforms.uA.value = fade;
    this.fMat.uniforms.uFade.value = fade * fire;
    this.sheets.forEach(s => { (s.material as THREE.ShaderMaterial).uniforms.uFade.value = fire * fade; });
  }
  /** nocked pose: tail at N, pointing along aim */
  nockArrow(aim: THREE.Vector3) {
    this.arrow.position.copy(this.nock); this.arrow.quaternion.setFromUnitVectors(Z, aim); this.head.copy(this.nock).addScaledVector(aim, 12.4);
  }
  dispose() {
    this.group.removeFromParent(); this.geos.forEach(g => g.dispose()); this.mat.dispose(); this.stringMat.dispose(); this.fMat.dispose(); this.extra.forEach(m => m.dispose());
    this.sheets.forEach(s => (s.material as THREE.Material).dispose());
  }
}

export const PALETTE = { YANG, YANG_HOT, YANG_RED, YIN, YIN_HOT };
