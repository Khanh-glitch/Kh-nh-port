import * as THREE from 'three';
import { PAL, susanooMaterial, edgeMaterial, ribbonMaterial } from './shaders';

/**
 * SUSANOO — "Võ Thần" of Madora, ~24 units tall (≈ 12× a fighter).
 *  layer 1  bone    : spine, ribcage, skull, arm bones (appear first, thin and ghostly)
 *  layer 2  armour  : cuirass, pauldrons, bracers, kabuto with horns (dense, fresnel-lit, sharp cyan edges)
 *  layer 3  blade   : chakra katana with a white-hot core
 *  layer 4  flame   : swaying chakra streamers (helmet crest, shoulders, back) driven by torso inertia
 * The pose is a set of spring-damped joints, so wind-ups overshoot, the sword drags behind the shoulder
 * and the head lags the chest: that is where the sense of mass comes from.
 */
export const SUSANOO_H = 24;

class Spring {
  x = 0; v = 0; t = 0;
  step(dt: number, k: number, damp: number) {
    // sub-stepped semi-implicit Euler: stable at 30 fps, and dt = 0 (hit-stop) freezes the joint
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, c = 2 * damp * Math.sqrt(k);
    for (let i = 0; i < n; i++) { this.v += (k * (this.t - this.x) - c * this.v) * h; this.x += this.v * h; }
  }
}

export interface JointPose {
  chestX: number; chestY: number; headX: number; headY: number;
  aSx: number; aSz: number; aE: number; aW: number;
  bSx: number; bSz: number; bE: number; bW: number;
}
export type SusanooGoal = 'idle' | 'ready' | 'slash' | 'hold' | 'raise' | 'point';
const GOALS: Record<SusanooGoal, { p: JointPose; k: number; d: number }> = {
  // arms folded in front of the chest, sword planted point-down: the arrogant stance of the Uchiha war god
  idle: { k: 38, d: 0.8, p: { chestX: 0.02, chestY: 0, headX: 0.04, headY: 0, aSx: -0.55, aSz: 0.28, aE: -0.9, aW: 1.45, bSx: -0.55, bSz: -0.95, bE: -2.15, bW: 0.3 } },
  // sword heaved up behind the shoulder: torso arches back
  ready: { k: 30, d: 0.62, p: { chestX: -0.3, chestY: -0.42, headX: -0.12, headY: 0.12, aSx: -2.78, aSz: -0.12, aE: -0.42, aW: -0.62, bSx: -0.5, bSz: -0.55, bE: -1.0, bW: 0 } },
  // the cut: huge stiffness (snaps), light damping on the wrist so the blade whips past and settles
  slash: { k: 240, d: 0.5, p: { chestX: 0.5, chestY: 0.5, headX: 0.22, headY: -0.1, aSx: -1.5, aSz: 0.0, aE: -0.2, aW: 0.2, bSx: -0.3, bSz: -1.0, bE: -0.4, bW: 0 } },
  hold: { k: 40, d: 0.9, p: { chestX: 0.42, chestY: 0.4, headX: 0.12, headY: 0, aSx: -1.5, aSz: 0.0, aE: -0.2, aW: 0.2, bSx: -0.3, bSz: -0.9, bE: -0.4, bW: 0 } },
  // both arms thrown to the sky to call the stars
  raise: { k: 36, d: 0.7, p: { chestX: -0.22, chestY: 0.0, headX: -0.35, headY: 0, aSx: -2.9, aSz: -0.1, aE: -0.12, aW: -0.14, bSx: -2.6, bSz: 0.35, bE: -0.12, bW: -0.1 } },
  point: { k: 90, d: 0.7, p: { chestX: 0.12, chestY: 0.1, headX: 0.1, headY: 0, aSx: -2.9, aSz: -0.1, aE: -0.12, aW: -0.14, bSx: -1.5, bSz: -0.5, bE: -0.2, bW: 0 } },
};
const PIVOT = 3.2; // waist: the torso leans around this height

export class Susanoo {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private chest = new THREE.Group(); private head = new THREE.Group();
  private shA = new THREE.Group(); private shB = new THREE.Group();
  private elA = new THREE.Group(); private elB = new THREE.Group();
  private wrA = new THREE.Group(); private wrB = new THREE.Group();
  private tipObj = new THREE.Object3D(); private eyeObj = new THREE.Object3D();
  private boneMats: THREE.ShaderMaterial[] = []; private armorMats: THREE.ShaderMaterial[] = []; private edgeMats: THREE.ShaderMaterial[] = []; private ribbonMats: THREE.ShaderMaterial[] = [];
  private glow: THREE.MeshBasicMaterial[] = [];
  private j: Record<keyof JointPose, Spring>;
  private boneMat: THREE.ShaderMaterial; private armorMat: THREE.ShaderMaterial; private bladeMat: THREE.ShaderMaterial; private edgeMat: THREE.ShaderMaterial;
  goal: SusanooGoal = 'idle'; riseK = 0; private k = 38; private d = 0.8; private boom = 0;
  private lean = 0; private prevChest = 0;
  private lite = false;
  meshes = 0;

  constructor(time: THREE.IUniform<number>, o: { light: boolean; yaw: number }) {
    const H = SUSANOO_H;
    this.boneMat = susanooMaterial({ solid: 0.3, time, baseY: 0, height: H, flame: 0.25, tint: 0x4632d6 });
    this.armorMat = susanooMaterial({ solid: 0.82, time, baseY: 0, height: H, flame: 0.18, tint: 0x3a2cc0 });
    this.bladeMat = susanooMaterial({ solid: 0.95, time, baseY: 0, height: H, flame: 0.12, tint: 0x4a3cff });
    this.edgeMat = edgeMaterial({ time, baseY: 0, height: H });
    this.boneMats.push(this.boneMat); this.armorMats.push(this.armorMat, this.bladeMat); this.edgeMats.push(this.edgeMat);
    this.j = { chestX: new Spring(), chestY: new Spring(), headX: new Spring(), headY: new Spring(), aSx: new Spring(), aSz: new Spring(), aE: new Spring(), aW: new Spring(), bSx: new Spring(), bSz: new Spring(), bE: new Spring(), bW: new Spring() };

    this.root.rotation.y = o.yaw;
    this.root.add(this.body); this.body.add(this.chest);
    this.chest.position.y = PIVOT;
    this.build(o.light, time);
    this.snapTo('idle');
    this.setForm(0, 0);
  }

  // ---------------------------------------------------------------- construction
  private add(parent: THREE.Object3D, geo: THREE.BufferGeometry, layer: 'bone' | 'armor' | 'blade', x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, edges = true) {
    const mat = layer === 'bone' ? this.boneMat : layer === 'blade' ? this.bladeMat : this.armorMat;
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.frustumCulled = false;
    parent.add(m); this.meshes++;
    if (edges && layer !== 'bone' && !this.lite) {
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), this.edgeMat); l.frustumCulled = false; m.add(l);
    }
    return m;
  }
  private glowBox(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, col: number, k = 3, rx = 0, rz = 0) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) }); this.glow.push(mat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.frustumCulled = false; parent.add(m); this.meshes++; return m;
  }
  private streamer(parent: THREE.Object3D, time: THREE.IUniform<number>, w: number, len: number, x: number, y: number, z: number, rx: number, rz: number, c1: number, c2: number) {
    const mat = ribbonMaterial(time, c1, c2); this.ribbonMats.push(mat);
    for (let i = 0; i < 2; i++) {
      const g = new THREE.PlaneGeometry(w, len, 1, 10); g.translate(0, len / 2, 0);
      const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.rotation.set(rx, i * Math.PI / 2, rz, 'YXZ'); m.frustumCulled = false; parent.add(m); this.meshes++;
    }
  }

  private build(lite: boolean, time: THREE.IUniform<number>) {
    this.lite = lite;
    const Y = (y: number) => y - PIVOT, ch = this.chest;
    const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg, 1);
    // ---- spine (bone layer) and ribs
    for (let i = 0; i < 9; i++) this.add(ch, new THREE.BoxGeometry(1.0 - i * 0.02, 1.15, 0.9), 'bone', 0, Y(0.4 + i * 1.32), -1.0 - Math.sin(i / 8 * Math.PI) * 0.15, 0, 0, 0, 1, 1, 1, false);
    for (let i = 0; i < 6; i++) {
      const R = 2.1 + Math.sin(i / 5 * Math.PI * 0.85 + 0.15) * 1.55;
      this.add(ch, new THREE.TorusGeometry(R, 0.24, 5, 16, Math.PI * 1.3), 'bone', 0, Y(6.0 + i * 1.18), -0.9, Math.PI / 2, 0.15 * Math.PI, 0, 1, 1, 0.8, false);
    }
    this.add(ch, new THREE.BoxGeometry(0.7, 6.4, 0.55), 'bone', 0, Y(8.6), 2.3, 0, 0, 0, 1, 1, 1, false); // sternum
    this.add(ch, new THREE.BoxGeometry(8.8, 0.7, 1.1), 'bone', 0, Y(11.8), -0.2, 0, 0, 0, 1, 1, 1, false); // clavicle
    // ---- cuirass / belly / waist
    this.add(ch, cyl(3.75, 3.1, 6.0, 8), 'armor', 0, Y(8.9), 0.1, 0, 0, 0, 1.05, 1, 0.74);
    this.add(ch, cyl(3.2, 2.7, 1.5, 8), 'armor', 0, Y(12.0), 0, 0, 0, 0, 1.15, 1, 0.8); // gorget
    for (let i = 0; i < 3; i++) this.add(ch, cyl(3.0 - i * 0.28, 2.7 - i * 0.28, 1.5, 8), 'armor', 0, Y(4.9 - i * 1.55), 0.1, 0, 0, 0, 1.05, 1, 0.78);
    this.add(this.body, new THREE.TorusGeometry(2.9, 0.4, 5, 10), 'armor', 0, 0.2, 0, Math.PI / 2, 0, 0, 1.05, 1, 0.8);
    for (let i = 0; i < 10; i++) { // armoured skirt: tapered plates fanning down into the earth
      const a = i / 10 * Math.PI * 2;
      this.add(this.body, new THREE.ConeGeometry(0.85, 4.6, 4), 'armor', Math.sin(a) * 3.3, -1.6, Math.cos(a) * 2.5, 0, a, 0);
    }
    // chest crest: the Mangekyō emblem as a hot diamond
    this.add(ch, new THREE.OctahedronGeometry(0.95, 0), 'blade', 0, Y(9.4), 2.6, 0, 0, 0, 0.8, 1.4, 0.5, false);
    this.glowBox(ch, 0.5, 0.5, 0.3, 0, Y(9.4), 2.95, PAL.ice, 3.6, 0, Math.PI / 4);
    // ---- pauldrons and arms
    this.shA.position.set(-4.7, Y(11.5), 0); this.shB.position.set(4.7, Y(11.5), 0);
    ch.add(this.shA, this.shB);
    for (const [sh, el, wr, sgn] of [[this.shA, this.elA, this.wrA, -1], [this.shB, this.elB, this.wrB, 1]] as const) {
      for (let i = 0; i < 3; i++) this.add(sh, cyl(2.9 - i * 0.35, 3.2 - i * 0.4, 0.95, 6), 'armor', sgn * (0.5 - i * 0.25), 1.0 - i * 0.62, 0, 0, 0, sgn * (0.35 + i * 0.12), 1, 1, 0.95);
      this.add(sh, new THREE.ConeGeometry(0.62, 3.2, 4), 'armor', sgn * 2.0, 2.4, -0.2, 0, 0, -sgn * 0.8);
      this.add(sh, new THREE.ConeGeometry(0.5, 2.4, 4), 'armor', sgn * 0.8, 3.0, -0.4, -0.25, 0, -sgn * 0.3);
      this.add(sh, cyl(0.42, 0.36, 5.2, 5), 'bone', 0, -2.6, 0, 0, 0, 0, 1, 1, 1, false);
      this.add(sh, cyl(1.05, 0.88, 3.4, 6), 'armor', 0, -2.1, 0);
      el.position.y = -5.2; sh.add(el);
      this.add(el, cyl(0.38, 0.34, 5.0, 5), 'bone', 0, -2.5, 0, 0, 0, 0, 1, 1, 1, false);
      this.add(el, new THREE.SphereGeometry(0.95, 6, 4), 'armor', 0, 0, 0);
      this.add(el, cyl(0.98, 0.78, 3.4, 6), 'armor', 0, -2.7, 0);
      this.add(el, new THREE.ConeGeometry(0.45, 1.8, 4), 'armor', 0, -0.3, -1.1, -1.9, 0, 0);
      wr.position.y = -5.0; el.add(wr);
      this.add(wr, new THREE.BoxGeometry(1.9, 1.8, 1.9), 'armor', 0, -0.6, 0);
    }
    // ---- the sword (A hand): katana silhouette extruded, white-hot core, guard & hilt
    const sw = new THREE.Group(); sw.position.set(0, -0.4, 0); this.wrA.add(sw);
    const sh = new THREE.Shape(); sh.moveTo(-0.62, -1.2); sh.lineTo(-1.0, -2.2); sh.lineTo(-1.0, -18.4); sh.lineTo(0.08, -23.4); sh.lineTo(1.0, -18.4); sh.lineTo(1.0, -2.2); sh.lineTo(0.62, -1.2); sh.closePath();
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.42, bevelEnabled: false }); bg.translate(0, 0, -0.21);
    this.add(sw, bg, 'blade');
    const cs = new THREE.Shape(); cs.moveTo(-0.14, -2.6); cs.lineTo(-0.14, -18.6); cs.lineTo(0.06, -22.2); cs.lineTo(0.14, -18.6); cs.lineTo(0.14, -2.6); cs.closePath();
    const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.6, bevelEnabled: false }); cg.translate(0, 0, -0.3);
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.ice).multiplyScalar(3.2) }); this.glow.push(coreMat);
    const core = new THREE.Mesh(cg, coreMat); core.frustumCulled = false; sw.add(core);
    this.add(sw, new THREE.BoxGeometry(4.2, 0.55, 1.6), 'armor', 0, -1.55, 0);
    this.add(sw, cyl(0.3, 0.3, 3.2, 6), 'armor', 0, 0.2, 0, 0, 0, 0, 1, 1, 1, false);
    this.tipObj.position.set(0, -23.4, 0); sw.add(this.tipObj);
    // ---- head: skull under a horned kabuto with a hot-eyed mask
    this.head.position.set(0, Y(12.7), 0.2); ch.add(this.head);
    this.add(this.head, new THREE.SphereGeometry(1.35, 6, 5), 'bone', 0, 1.1, 0, 0, 0, 0, 1, 1.1, 1.05, false);
    this.add(this.head, new THREE.SphereGeometry(1.95, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.62), 'armor', 0, 1.25, -0.05, 0, 0, 0, 1.0, 1.0, 1.05);
    this.add(this.head, new THREE.BoxGeometry(2.5, 2.1, 0.9), 'armor', 0, 0.9, 1.45, -0.12, 0, 0);
    this.add(this.head, new THREE.BoxGeometry(1.0, 1.5, 0.7), 'armor', -1.5, 0.7, 1.0, 0, 0.5, 0.08);
    this.add(this.head, new THREE.BoxGeometry(1.0, 1.5, 0.7), 'armor', 1.5, 0.7, 1.0, 0, -0.5, -0.08);
    for (let i = -1; i <= 1; i += 2) this.add(this.head, new THREE.ConeGeometry(0.2, 0.8, 4), 'armor', i * 0.55, -0.35, 1.8, Math.PI, 0, 0, 1, 1, 1, false);
    this.glowBox(this.head, 0.95, 0.2, 0.2, -0.72, 1.18, 1.95, PAL.ice, 3.6, 0, -0.28);
    this.glowBox(this.head, 0.95, 0.2, 0.2, 0.72, 1.18, 1.95, PAL.ice, 3.6, 0, 0.28);
    for (const sx of [-1, 1]) { // great curved horns
      this.add(this.head, new THREE.ConeGeometry(0.62, 5.8, 5), 'armor', sx * 1.7, 3.3, -0.4, -0.35, 0, -sx * 0.62);
      this.add(this.head, new THREE.ConeGeometry(0.42, 3.4, 4), 'armor', sx * 3.2, 5.4, -1.0, -0.55, 0, -sx * 0.15);
    }
    this.add(this.head, new THREE.BoxGeometry(0.4, 4.6, 2.8), 'armor', 0, 3.7, -0.7, -0.35, 0, 0); // crest fin
    this.eyeObj.position.set(0, 1.2, 2.0); this.head.add(this.eyeObj);
    // ---- flame streamers: crest, shoulders, back
    this.streamer(this.head, time, 1.7, 9.5, 0, 3.0, -1.4, -1.0, 0, PAL.cyan, PAL.indigo);
    this.streamer(this.head, time, 1.2, 7, -1.7, 3.3, -0.8, -1.1, 0.5, PAL.violet, PAL.deep);
    this.streamer(this.head, time, 1.2, 7, 1.7, 3.3, -0.8, -1.1, -0.5, PAL.violet, PAL.deep);
    this.streamer(ch, time, 2.4, 12, 0, Y(10.5), -2.0, -1.15, 0, PAL.cyan, PAL.indigo);
    this.streamer(ch, time, 2.0, 10, -3.2, Y(10.0), -1.6, -1.0, 0.45, PAL.violet, PAL.deep);
    this.streamer(ch, time, 2.0, 10, 3.2, Y(10.0), -1.6, -1.0, -0.45, PAL.violet, PAL.deep);
  }

  // ---------------------------------------------------------------- control
  private snapTo(g: SusanooGoal) { const p = GOALS[g].p; for (const k of Object.keys(p) as (keyof JointPose)[]) { this.j[k].x = this.j[k].t = p[k]; this.j[k].v = 0; } this.goal = g; this.k = GOALS[g].k; this.d = GOALS[g].d; this.apply(); }
  go(g: SusanooGoal) { if (g === this.goal) return; const G = GOALS[g]; for (const k of Object.keys(G.p) as (keyof JointPose)[]) this.j[k].t = G.p[k]; this.goal = g; this.k = G.k; this.d = G.d; }
  /** 0..1 = bone / armour reveal (the dissolve front climbs the body). */
  setForm(bone: number, armor: number) {
    for (const m of this.boneMats) m.uniforms.uForm.value = bone;
    for (const m of [...this.armorMats, ...this.edgeMats]) m.uniforms.uForm.value = armor;
    for (const m of this.ribbonMats) m.uniforms.uForm.value = armor;
  }
  setFade(f: number) { for (const m of [...this.boneMats, ...this.armorMats, ...this.edgeMats]) m.uniforms.uFade.value = f; for (const m of this.ribbonMats) m.uniforms.uFade.value = f * 0.9; }
  flash(a: number) { for (const m of [...this.boneMats, ...this.armorMats]) m.uniforms.uFlash.value = a; }
  eyeGlow(k: number) { for (const g of this.glow) g.color.set(PAL.ice).multiplyScalar(1 + k * 2.6); }
  /** shove the whole figure (impact recoil, roar): decays by itself */
  kick(a: number) { this.boom = Math.max(this.boom, a); }
  rise(k: number) { this.riseK = k; }
  place(x: number, y: number, z: number) { this.root.position.set(x, y, z); }
  tip(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.tipObj.getWorldPosition(out); }
  eye(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.eyeObj.getWorldPosition(out); }
  hand(out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return this.wrA.getWorldPosition(out); }
  bladeMid(out = new THREE.Vector3()) { return out.copy(this.tip()).lerp(this.hand(), 0.45); }
  /** Measure a pose (root-local, yaw 0): wrist, tip and where the blade crosses the ground. Used once to plant the figure so the cut lands on the victim. */
  measure(pose: SusanooGoal | JointPose) {
    const keys = Object.keys(this.j) as (keyof JointPose)[];
    const saved = keys.map(k => this.j[k].x), pos = this.root.position.clone(), yaw = this.root.rotation.y, rise = this.body.position.y;
    this.root.position.set(0, 0, 0); this.root.rotation.y = 0; this.body.position.y = 0;
    const p = typeof pose === 'string' ? GOALS[pose].p : pose; for (const k of keys) this.j[k].x = p[k]; this.apply();
    const tip = this.tip().clone(), hand = this.hand().clone();
    keys.forEach((k, i) => { this.j[k].x = saved[i]; });
    this.root.position.copy(pos); this.root.rotation.y = yaw; this.body.position.y = rise; this.apply();
    const cross = tip.y < 0 && hand.y > 0 ? hand.clone().lerp(tip, hand.y / (hand.y - tip.y)) : tip.clone();
    return { tip, hand, cross };
  }

  private apply() {
    const j = this.j;
    this.chest.rotation.set(j.chestX.x, j.chestY.x, 0);
    this.head.rotation.set(j.headX.x, j.headY.x - j.chestY.x * 0.5, 0);
    this.shA.rotation.set(j.aSx.x, 0, j.aSz.x); this.elA.rotation.x = j.aE.x; this.wrA.rotation.x = j.aW.x;
    this.shB.rotation.set(j.bSx.x, 0, j.bSz.x); this.elB.rotation.x = j.bE.x; this.wrB.rotation.x = j.bW.x;
  }

  update(dt: number, t: number) {
    if (dt > 0) {
      const j = this.j;
      for (const key of Object.keys(j) as (keyof JointPose)[]) {
        // distal joints are softer and looser than the trunk: wrist < elbow < shoulder < chest
        const soft = key === 'aW' || key === 'bW' ? 0.55 : key === 'aE' || key === 'bE' ? 0.75 : key.startsWith('head') ? 0.5 : 1;
        j[key].step(Math.min(dt, 1 / 24), this.k * soft, Math.min(1, this.d * (soft < 1 ? 0.8 : 1)));
      }
      const w = (j.chestX.x - this.prevChest) / Math.max(dt, 1e-3); this.prevChest = j.chestX.x;
      this.lean += (THREE.MathUtils.clamp(w * 0.6, -2, 2) - this.lean) * Math.min(1, dt * 6);
      for (const m of this.ribbonMats) m.uniforms.uLag.value = this.lean;
      this.boom = Math.max(0, this.boom - dt * 3.2);
    }
    this.apply();
    const e = 1 - Math.pow(1 - THREE.MathUtils.clamp(this.riseK, 0, 1), 3);
    this.body.position.y = (1 - e) * -15 + Math.sin(t * 40) * this.boom * 0.35;
    this.body.position.x = Math.sin(t * 53) * this.boom * 0.25;
    this.chest.scale.y = 1 + Math.sin(t * 1.6) * 0.016;
  }
}
