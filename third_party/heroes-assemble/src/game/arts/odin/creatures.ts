import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PAL, V3, Ribbon, bodyMat, glow, smokeMat, clamp, easeIn, easeOut, rnd } from './kit';

/* Voxel / box construction — same visual grammar as the game's 3D pixel-art models. */
export function B(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}

export interface Kit {
  time: THREE.IUniform;
  ink: THREE.ShaderMaterial; ink2: THREE.ShaderMaterial; hide: THREE.ShaderMaterial; bone: THREE.ShaderMaterial; bark: THREE.ShaderMaterial;
  eyeA: THREE.MeshBasicMaterial; eyeG: THREE.MeshBasicMaterial; gold: THREE.MeshBasicMaterial; aur: THREE.MeshBasicMaterial; cyan: THREE.MeshBasicMaterial; blood: THREE.MeshBasicMaterial;
}
export function makeKit(time: THREE.IUniform): Kit {
  return {
    time,
    ink: bodyMat(time, { base: 0x3a4668, rim: PAL.aur2, rimPow: 2.2 }),
    ink2: bodyMat(time, { base: 0x56668e, rim: PAL.ice, rimPow: 2.0 }),
    hide: bodyMat(time, { base: 0x2a3150, rim: PAL.aur, rimPow: 2.4, vein: PAL.gold, veinFreq: 5 }),
    bone: bodyMat(time, { base: 0xd6e0ee, rim: PAL.aur2, rimPow: 3 }),
    bark: bodyMat(time, { base: 0x2a211c, rim: PAL.aur, rimPow: 3 }),
    eyeA: glow(0x7ff6ff, 2.4), eyeG: glow(PAL.gold, 2.2), gold: glow(PAL.gold, 1.9), aur: glow(PAL.aur, 1.7), cyan: glow(PAL.aur2, 1.8), blood: glow(PAL.blood, 1.5),
  };
}

// ---------------------------------------------------------------------------------------------
// Huginn (Thought) & Muninn (Memory)
// ---------------------------------------------------------------------------------------------
interface Wing { sh: THREE.Group; el: THREE.Group; hand: THREE.Group; prim: THREE.Group[]; sec: THREE.Group[]; side: number }
export class Raven {
  readonly root = new THREE.Group(); readonly bank = new THREE.Group(); readonly head = new THREE.Group();
  readonly wings: Wing[] = []; readonly tail: THREE.Group[] = [];
  vel = new V3(); phase = rnd(0, 6); roll = 0; speed = 0; private prevDir = new V3(0, 0, 1);
  readonly history: V3[]; readonly trail: Ribbon; readonly trailMat: THREE.ShaderMaterial;
  constructor(kit: Kit, public muninn: boolean, scale = 1.55, trailN = 20) {
    const eye = muninn ? kit.eyeG : kit.eyeA;
    this.root.add(this.bank); this.root.scale.setScalar(scale);
    const b = this.bank;
    B(b, 0.30, 0.27, 0.62, kit.ink, 0, 0, 0); B(b, 0.26, 0.26, 0.3, kit.ink2, 0, 0.02, 0.3); B(b, 0.2, 0.14, 0.3, kit.ink, 0, -0.1, 0.08);
    B(b, 0.06, 0.02, 0.4, muninn ? kit.gold : kit.cyan, 0, 0.145, -0.02); // glowing rune crest along the spine
    this.head.position.set(0, 0.1, 0.5); b.add(this.head);
    B(this.head, 0.2, 0.2, 0.24, kit.ink2); B(this.head, 0.09, 0.09, 0.34, kit.bone, 0, -0.01, 0.26); B(this.head, 0.07, 0.04, 0.26, kit.ink, 0, -0.07, 0.22);
    B(this.head, 0.05, 0.05, 0.04, eye, 0.095, 0.04, 0.1); B(this.head, 0.05, 0.05, 0.04, eye, -0.095, 0.04, 0.1);
    for (let i = 0; i < 5; i++) { const t = new THREE.Group(); t.position.set(0, 0, -0.3); b.add(t); B(t, 0.1, 0.02, 0.6, i % 2 ? kit.ink : kit.ink2, 0, 0, -0.3); t.rotation.y = (i - 2) * 0.15; this.tail.push(t); }
    for (const side of [1, -1]) {
      const sh = new THREE.Group(); sh.position.set(side * 0.15, 0.07, 0.12); b.add(sh);
      B(sh, 0.64, 0.07, 0.36, kit.ink, side * 0.32, 0, 0);
      const el = new THREE.Group(); el.position.set(side * 0.64, 0, 0); sh.add(el);
      B(el, 0.62, 0.06, 0.34, kit.ink2, side * 0.31, 0, -0.03);
      const sec: THREE.Group[] = [], prim: THREE.Group[] = [];
      for (let i = 0; i < 5; i++) { const f = new THREE.Group(); f.position.set(side * (0.08 + i * 0.12), 0, -0.17); el.add(f); B(f, 0.12, 0.02, 0.4, kit.ink, 0, 0, -0.2); sec.push(f); }
      const hand = new THREE.Group(); hand.position.set(side * 0.62, 0, 0); el.add(hand);
      B(hand, 0.34, 0.05, 0.26, kit.ink2, side * 0.17, 0, -0.02);
      for (let i = 0; i < 7; i++) { const f = new THREE.Group(); hand.add(f); B(f, 0.74 - i * 0.04, 0.02, 0.1, i % 2 ? kit.ink : kit.ink2, side * 0.37, 0, 0); f.rotation.y = side * (i - 3) * 0.14; prim.push(f); }
      this.wings.push({ sh, el, hand, prim, sec, side });
    }
    this.history = Array.from({ length: trailN }, () => new V3());
    this.trailMat = smokeMat(kit.time, muninn ? PAL.gold : PAL.aur2);
    this.trail = new Ribbon(trailN, this.trailMat);
  }
  /** spring-follow a carrot: inertia, banking from lateral acceleration, wing-beat rate from climb & speed */
  step(dt: number, target: V3, spring = 22, damp = 7, glide = 0) {
    if (dt <= 0) return;
    const p = this.root.position, acc = target.clone().sub(p).multiplyScalar(spring).addScaledVector(this.vel, -damp);
    this.vel.addScaledVector(acc, dt); p.addScaledVector(this.vel, dt);
    this.speed = this.vel.length();
    if (this.speed > 0.6) {
      const dir = this.vel.clone().normalize();
      const turn = new V3().crossVectors(this.prevDir, dir).y / dt;
      this.roll += (clamp(turn * 0.28, -1.2, 1.2) - this.roll) * Math.min(1, dt * 6);
      this.prevDir.lerp(dir, Math.min(1, dt * 8)).normalize();
      this.root.lookAt(p.clone().add(this.prevDir));
      this.bank.rotation.z = -this.roll;
    }
    const climb = clamp(this.vel.y / 8, -1, 1), g = glide;
    this.phase += dt * (8.5 + this.speed * 0.28 + Math.max(0, climb) * 5) * (1 - g * 0.85);
    this.flap(this.phase, (1 - g) * (0.75 + Math.max(0, climb) * 0.45) + g * 0.12, g);
    const recycled = this.history.shift()!; recycled.copy(p); this.history.push(recycled);
  }
  flap(ph: number, A: number, spread = 0) {
    for (const w of this.wings) {
      const s = w.side;
      w.sh.rotation.z = s * (0.12 + Math.sin(ph) * 0.8 * A); w.sh.rotation.y = s * -0.1 * (1 - spread);
      w.el.rotation.z = s * (Math.sin(ph - 0.75) * 0.5 * A - 0.12 + spread * 0.1);
      w.hand.rotation.z = s * (Math.sin(ph - 1.5) * 0.55 * A);
      w.prim.forEach((f, i) => { f.rotation.z = s * Math.sin(ph - 2.1 - i * 0.14) * 0.2 * A; f.rotation.y = s * ((i - 3) * (0.14 + spread * 0.05) + Math.sin(ph - i * 0.2) * 0.04); });
      w.sec.forEach((f, i) => { f.rotation.z = s * Math.sin(ph - 1.8 - i * 0.18) * 0.16 * A; });
    }
    this.tail.forEach((t, i) => { t.rotation.x = Math.sin(ph - 1.2 - i * 0.2) * 0.14 * A - 0.08; });
    this.head.rotation.x = Math.sin(ph - 0.4) * 0.05 * A;
  }
  updateTrail(cam: V3, k: number) {
    this.trailMat.uniforms.uA.value = k;
    this.trail.set(this.history, u => 0.15 + u * 1.5 * (0.5 + this.speed * 0.02), cam);
  }
  snapTrail(p: V3) { for (const h of this.history) h.copy(p); }
}

// ---------------------------------------------------------------------------------------------
// Sleipnir — eight-legged war steed. Procedural gallop: four leg pairs, two-joint legs, secondary mane/tail chains.
// ---------------------------------------------------------------------------------------------
interface Leg { up: THREE.Group; low: THREE.Group; hoof: THREE.Object3D; off: number; prevCos: number }
export class Sleipnir {
  readonly root = new THREE.Group(); readonly body = new THREE.Group(); readonly head = new THREE.Group(); readonly saddle = new THREE.Object3D();
  readonly legs: Leg[] = []; readonly mane: THREE.Group[] = []; readonly tail: THREE.Group[] = []; readonly eyes: THREE.Object3D[] = [];
  ph = 0; private tmp = new V3();
  constructor(kit: Kit, scale = 1.28) {
    this.root.add(this.body); this.root.scale.setScalar(scale);
    const b = this.body;
    B(b, 1.05, 1.15, 3.1, kit.hide, 0, 2.15, -0.05); B(b, 1.0, 1.35, 0.95, kit.hide, 0, 2.28, 1.28); B(b, 1.0, 1.25, 0.95, kit.hide, 0, 2.2, -1.35);
    B(b, 1.1, 0.5, 1.2, kit.ink, 0, 1.78, 0.0); // belly shadow
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { // gold rune brands burned along the flanks
      B(b, 0.03, 0.34 + (i % 2) * 0.16, 0.07, kit.gold, s * 0.535, 2.3, -1.3 + i * 0.42); B(b, 0.03, 0.07, 0.2, kit.blood, s * 0.535, 2.18 + (i % 3) * 0.1, -1.2 + i * 0.42, 0, 0, 0.6 * s);
    }
    B(b, 1.2, 0.08, 1.5, kit.ink2, 0, 2.77, -0.15); B(b, 1.22, 0.05, 1.52, kit.gold, 0, 2.72, -0.15); // saddle cloth + trim
    this.saddle.position.set(0, 2.86, -0.1); b.add(this.saddle);
    const neck = new THREE.Group(); neck.position.set(0, 2.45, 1.55); neck.rotation.x = 0.7; b.add(neck);
    B(neck, 0.58, 1.5, 0.66, kit.hide, 0, 0.6, 0);
    this.head.position.set(0, 1.35, 0.05); neck.add(this.head); this.head.rotation.x = 0.7;
    B(this.head, 0.5, 0.52, 0.95, kit.ink2, 0, 0, 0.36); B(this.head, 0.4, 0.4, 0.52, kit.ink, 0, -0.08, 0.92); B(this.head, 0.42, 0.06, 0.22, kit.gold, 0, 0.06, 1.05);
    for (const s of [-1, 1]) {
      B(this.head, 0.11, 0.34, 0.1, kit.ink, s * 0.17, 0.4, 0.02, -0.2); const e = B(this.head, 0.09, 0.11, 0.08, kit.eyeA, s * 0.27, 0.1, 0.42); this.eyes.push(e);
      B(this.head, 0.06, 0.04, 0.05, kit.cyan, s * 0.1, -0.1, 1.2);
    }
    for (let i = 0; i < 9; i++) { // aurora-flame mane — each block lags the one before
      const m = new THREE.Group(); m.position.set(0, 1.3 - i * 0.15, -0.36 - i * 0.02); neck.add(m);
      B(m, 0.16 + (i % 2) * 0.06, 0.4, 0.34, i % 3 === 0 ? kit.cyan : kit.aur, 0, 0.18, -0.14); this.mane.push(m);
    }
    let parent: THREE.Object3D = b;
    for (let i = 0; i < 8; i++) { const t = new THREE.Group(); t.position.set(0, i === 0 ? 2.45 : 0, i === 0 ? -1.75 : -0.42); parent.add(t); B(t, 0.3 - i * 0.02, 0.24, 0.5, i % 2 ? kit.cyan : kit.aur, 0, 0, -0.22); this.tail.push(t); parent = t; }
    const zs = [1.25, 0.5, -0.5, -1.25], offs = [0, 0.55, 2.7, 3.25];
    for (let p = 0; p < 4; p++) for (const s of [-1, 1]) {
      const up = new THREE.Group(); up.position.set(s * 0.36, 1.68, zs[p]); b.add(up);
      B(up, 0.32, 0.9, 0.32, kit.hide, 0, -0.4, 0);
      const low = new THREE.Group(); low.position.set(0, -0.84, 0); up.add(low);
      B(low, 0.2, 0.86, 0.2, kit.ink2, 0, -0.4, 0); B(low, 0.26, 0.1, 0.26, kit.gold, 0, -0.1, 0);
      const hoof = new THREE.Object3D(); hoof.position.set(0, -0.86, 0.04); low.add(hoof);
      B(low, 0.3, 0.2, 0.36, kit.ink, 0, -0.82, 0.04); B(low, 0.32, 0.04, 0.38, kit.eyeG, 0, -0.72, 0.04);
      this.legs.push({ up, low, hoof, off: offs[p] + (s > 0 ? 0 : 0.2), prevCos: 0 });
    }
  }
  update(dt: number, rate: number, amp: number, onHoof?: (p: V3) => void) {
    if (dt <= 0) return;
    this.ph += dt * rate;
    for (const l of this.legs) {
      const f = this.ph + l.off, sw = Math.sin(f), cv = Math.cos(f);
      l.up.rotation.x = -sw * 0.82 * amp; l.low.rotation.x = Math.max(0, cv) * 1.3 * amp + 0.1;
      if (onHoof && amp > 0.4 && l.prevCos > 0 && cv <= 0) onHoof(l.hoof.getWorldPosition(this.tmp));
      l.prevCos = cv;
    }
    this.body.position.y = Math.abs(Math.sin(this.ph + 0.3)) * 0.22 * amp;
    this.body.rotation.x = Math.sin(this.ph * 1.0 + 0.8) * 0.045 * amp;
    this.head.rotation.x = 0.7 + Math.sin(this.ph + 1.0) * 0.12 * amp;
    this.mane.forEach((m, i) => { m.rotation.x = -0.25 - i * 0.04 * amp + Math.sin(this.ph * 2 - i * 0.75) * 0.2 * amp; m.rotation.z = Math.sin(this.ph - i * 0.5) * 0.07 * amp; });
    this.tail.forEach((t, i) => { t.rotation.x = -0.28 + Math.sin(this.ph * 2 - i * 0.55) * 0.2 * amp; t.rotation.y = Math.sin(this.ph - i * 0.45) * 0.16 * amp; });
  }
  saddleWorld(out: V3) { return this.saddle.getWorldPosition(out); }
}

// ---------------------------------------------------------------------------------------------
// Gungnir — the spear that never misses. Rune-banded shaft, leaf blade, tip marker.
// ---------------------------------------------------------------------------------------------
export function makeGungnir(kit: Kit, len = 5.4) {
  const g = new THREE.Group(), tip = new THREE.Object3D();
  B(g, 0.1, 0.1, len, kit.bark, 0, 0, len / 2 - 1.2);
  for (let i = 0; i < 7; i++) B(g, 0.13, 0.13, 0.1, i % 2 ? kit.gold : kit.blood, 0, 0, -0.9 + i * 0.55);
  B(g, 0.2, 0.2, 0.24, kit.gold, 0, 0, len - 1.2);
  B(g, 0.26, 0.05, 0.9, kit.bone, 0, 0, len - 0.6); B(g, 0.12, 0.05, 0.9, kit.bone, 0, 0, len - 0.1, 0, 0, 0);
  const tipM = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.8, 4), kit.cyan); tipM.rotation.x = Math.PI / 2; tipM.position.z = len + 0.2; g.add(tipM);
  B(g, 0.06, 0.4, 0.5, kit.aur, 0, 0, len - 0.4); B(g, 0.4, 0.06, 0.5, kit.aur, 0, 0, len - 0.4);
  tip.position.z = len + 0.6; g.add(tip);
  return { group: g, tip };
}

// ---------------------------------------------------------------------------------------------
// Einherjar — spectral warriors of Valhalla (one merged voxel mesh, instanced), their spears, aurora streaks.
// ---------------------------------------------------------------------------------------------
function warriorGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, col: [number, number, number], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    g = g.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(1, 1, 1)));
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
  };
  const box = (w: number, h: number, d: number, col: [number, number, number], x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), col, x, y, z, rx, ry, rz);
  const limb = (px: number, py: number, pz: number, rx: number, len: number, w: number, col: [number, number, number]) => {
    const dy = -Math.cos(rx) * len / 2, dz = -Math.sin(rx) * len / 2; box(w, len, w, col, px, py + dy, pz + dz, rx);
  };
  const skin: [number, number, number] = [0.62, 0.8, 0.95], dark: [number, number, number] = [0.3, 0.42, 0.62], gold: [number, number, number] = [1, 0.8, 0.35], glowC: [number, number, number] = [2.2, 3.0, 3.2];
  limb(-0.2, 1.0, 0.0, -0.7, 1.0, 0.3, dark); limb(0.2, 1.0, 0.0, 0.7, 1.0, 0.3, dark);        // lunging legs
  box(0.3, 0.14, 0.4, gold, -0.2, 0.06, 0.62, 0, 0, 0); box(0.3, 0.14, 0.4, gold, 0.2, 0.1, -0.6);
  box(0.84, 0.9, 0.5, skin, 0, 1.55, 0, 0.3); box(0.88, 0.14, 0.54, gold, 0, 1.12, 0.05, 0.3);  // torso (leaning) + belt
  box(0.2, 0.7, 0.1, glowC, 0, 1.6, 0.27, 0.3);                                                  // glowing rune stripe on the chest
  box(0.36, 0.36, 0.36, skin, 0, 2.18, 0.2); box(0.42, 0.18, 0.42, gold, 0, 2.38, 0.2);        // head, helm
  box(0.08, 0.3, 0.08, gold, 0.24, 2.58, 0.2, 0, 0, -0.5); box(0.08, 0.3, 0.08, gold, -0.24, 2.58, 0.2, 0, 0, 0.5);
  box(0.28, 0.07, 0.04, glowC, 0, 2.18, 0.4);                                                    // burning eyes
  limb(0.55, 1.88, -0.05, 2.3, 0.9, 0.24, skin);                                                 // spear arm cocked back
  limb(-0.55, 1.88, 0.05, -0.9, 0.8, 0.24, skin);                                                // shield arm
  const sh = new THREE.CylinderGeometry(0.58, 0.58, 0.1, 8); add(sh, gold, -0.75, 1.62, 0.45, Math.PI / 2, 0, 0.2);
  const sh2 = new THREE.CylinderGeometry(0.42, 0.42, 0.14, 8); add(sh2, dark, -0.75, 1.62, 0.5, Math.PI / 2, 0, 0.2);
  box(0.8, 1.0, 0.08, dark, 0, 1.3, -0.4, 0.5);                                                  // cloak
  const merged = mergeGeometries(parts)!; parts.forEach(p => p.dispose()); return merged;
}
function spearGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, col: [number, number, number], z: number, rx = 0) => {
    g = g.clone(); if (rx) g.rotateX(rx); g.translate(0, 0, z);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
  };
  add(new THREE.BoxGeometry(0.08, 0.08, 3.2), [0.55, 0.45, 0.35], 0); add(new THREE.ConeGeometry(0.17, 0.8, 4), [2.4, 3.0, 3.2], 2.0, Math.PI / 2); add(new THREE.BoxGeometry(0.2, 0.2, 0.2), [1, 0.8, 0.3], 1.6);
  const merged = mergeGeometries(parts)!; parts.forEach(p => p.dispose()); return merged;
}

interface Warrior { from: V3; ctrl: V3; to: V3; t0: number; dur: number; aim: V3; thrown: boolean; spearT: number; spearFrom: V3; landed: boolean; pos: V3; vel: V3; sPos: V3; sDir: V3; stuck: boolean; age: number }
export class Einherjar {
  readonly group = new THREE.Group(); readonly n: number; readonly w: Warrior[] = [];
  private bodies: THREE.InstancedMesh; private spears: THREE.InstancedMesh; private streaks: THREE.InstancedMesh;
  private ageA: THREE.InstancedBufferAttribute; collapse = 0; center = new V3(); fade = 1;
  onThrow?: (p: V3) => void; onLand?: (p: V3) => void;
  constructor(kit: Kit, n: number) {
    this.n = n;
    const bm = bodyMat(kit.time, { base: 0x9fd0f0, rim: PAL.aur, rimPow: 2.0, vcol: true, ghost: true, alpha: 0.82, inst: true, emis: 1 });
    const bg = warriorGeometry(); this.ageA = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); bg.setAttribute('aAge', this.ageA);
    this.bodies = new THREE.InstancedMesh(bg, bm, n);
    const sg = spearGeometry(); sg.setAttribute('aAge', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1));
    this.spears = new THREE.InstancedMesh(sg, bodyMat(kit.time, { base: 0xffffff, rim: PAL.gold, rimPow: 2, vcol: true, inst: true, emis: 1 }), n);
    const cg = new THREE.ConeGeometry(0.5, 9, 4); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, -4.8);
    this.streaks = new THREE.InstancedMesh(cg, glow(PAL.aur, 1.1, true), n);
    for (const m of [this.bodies, this.spears, this.streaks]) { m.frustumCulled = false; this.group.add(m); }
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.bodies.setMatrixAt(i, z); this.spears.setMatrixAt(i, z); this.streaks.setMatrixAt(i, z); }
  }
  /** launch warrior i from a canopy point toward the ring around the victim */
  launch(i: number, from: V3, to: V3, aim: V3, t0: number, dur: number) {
    const mid = from.clone().lerp(to, 0.45); mid.y = Math.max(from.y * 0.75, to.y + 6); mid.x += rnd(-5, 5); mid.z += rnd(-5, 5);
    this.w[i] = { from: from.clone(), ctrl: mid, to: to.clone(), t0, dur, aim: aim.clone(), thrown: false, spearT: 0, spearFrom: new V3(), landed: false, pos: from.clone(), vel: new V3(), sPos: new V3(), sDir: new V3(0, -1, 0), stuck: false, age: 0 };
  }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new V3(); private up = new V3(0, 1, 0); private zero = new V3(); private tmp = new V3(); private tmp2 = new V3();
  private orient(pos: V3, dir: V3, scale: number, out: THREE.Matrix4) {
    this.m.lookAt(dir, this.zero, this.up); this.q.setFromRotationMatrix(this.m); this.s.setScalar(scale); return out.compose(pos, this.q, this.s);
  }
  update(t: number, dt: number) {
    if (dt <= 0) return;
    const mat = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.n; i++) {
      const w = this.w[i]; if (!w) continue;
      const u = (t - w.t0) / w.dur;
      if (u < 0) continue;
      const cl = clamp(u, 0, 1), e = 1 - Math.pow(1 - cl, 1.7); // accelerate into the dive
      // quadratic bezier
      const a = w.from, b = w.ctrl, c = w.to, ie = 1 - e;
      const px = ie * ie * a.x + 2 * ie * e * b.x + e * e * c.x, py = ie * ie * a.y + 2 * ie * e * b.y + e * e * c.y, pz = ie * ie * a.z + 2 * ie * e * b.z + e * e * c.z;
      const prev = w.pos.clone(); w.pos.set(px, py, pz);
      w.vel.copy(w.pos).sub(prev).divideScalar(dt);
      const dir = this.tmp.copy(w.vel); if (dir.lengthSq() < 0.01) dir.copy(c).sub(a); dir.normalize();
      const speed = w.vel.length();
      const col = this.collapse; const cs = 1 - easeIn(col);
      let body = Math.min(1, u * 8) * (u > 1 ? Math.max(0, 1 - (u - 1) * 5) : 1);
      this.ageA.setX(i, body * this.fade * (col > 0 ? cs : 1));
      const pos = col > 0 ? this.tmp2.copy(w.pos).lerp(this.center, easeIn(col)) : w.pos;
      if (body > 0.01) this.bodies.setMatrixAt(i, this.orient(pos, dir, 1.15 * (col > 0 ? cs : 1), mat)); else this.bodies.setMatrixAt(i, zero);
      // aurora streak behind the diver
      if (u < 1 && speed > 6) this.streaks.setMatrixAt(i, this.orient(w.pos, dir, 1, mat).scale(new V3(1, 1, clamp(speed / 36, 0.3, 1.8)))); else this.streaks.setMatrixAt(i, zero);
      // spear: held → thrown at 62% of the dive → sticks in the water
      if (!w.thrown && u >= 0.62) {
        w.thrown = true; w.spearFrom.copy(w.pos).add(this.tmp.set(0, 2.2, 0)); w.sPos.copy(w.spearFrom); w.spearT = t;
        w.sDir.copy(w.aim).sub(w.sPos).normalize(); this.onThrow?.(w.spearFrom);
      }
      if (!w.thrown) { // carried in the cocked right hand
        const hand = this.tmp2.set(0.55, 2.2, -0.2).applyQuaternion(this.q).multiplyScalar(1.15).add(w.pos);
        this.spears.setMatrixAt(i, this.orient(hand, dir, 1.1, mat));
      } else if (!w.stuck) {
        const dist = w.sPos.distanceTo(w.aim), step = 62 * dt;
        if (dist <= step) { w.sPos.copy(w.aim); w.stuck = true; this.onLand?.(w.aim); } else w.sPos.addScaledVector(w.sDir, step);
        this.spears.setMatrixAt(i, this.orient(w.sPos, w.sDir, 1.3, mat));
      }
      if (w.stuck) {
        const c2 = this.collapse, sPos = c2 > 0 ? this.tmp2.copy(w.sPos).lerp(this.center.clone().setY(2), easeIn(c2)) : w.sPos;
        this.spears.setMatrixAt(i, c2 >= 1 ? zero : this.orient(sPos, w.sDir, 1.3 * (1 - easeIn(c2)) * this.fade, mat));
      }
      void easeOut;
    }
    this.bodies.instanceMatrix.needsUpdate = true; this.spears.instanceMatrix.needsUpdate = true; this.streaks.instanceMatrix.needsUpdate = true; this.ageA.needsUpdate = true;
  }
}
