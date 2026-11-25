import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game';
import * as S from './shaders';

/**
 * Props for LIÊN HỢP · NGAI VÀNG HƯ KHÔNG. Every class owns its geometry/material through one `Bag`, so a single
 * `bag.dispose()` on scene exit (hit, whiff, KO, abort, rematch) leaves nothing behind in the renderer.
 */
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const hdr = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (u: number) => u * u * (3 - 2 * u);
export const outBack = (u: number) => { const c = 1.45; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
export const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const STONES = [0xb45cff, 0x3ab4ff, 0xff2e3e, 0xff8c1f, 0x38f08c, 0xffd83c] as const;
const UP = V(0, 1, 0), Z = V(0, 0, 1);

/** Two shared clocks: `world` (the victim's reality: sky, water, spears, swords) and `action` (the attackers' power). */
export interface Clocks { world: THREE.IUniform<number>; action: THREE.IUniform<number> }
export const makeClocks = (): Clocks => ({ world: { value: 0 }, action: { value: 0 } });

export class Bag {
  private geos = new Set<THREE.BufferGeometry>(); private mats = new Set<THREE.Material>(); private objs = new Set<THREE.Object3D>();
  constructor(readonly g: Game) {}
  add<T extends THREE.Object3D>(o: T, parent?: THREE.Object3D): T { if (parent) parent.add(o); else { this.g.scene.add(o); this.objs.add(o); } return o; }
  geo<T extends THREE.BufferGeometry>(x: T): T { this.geos.add(x); return x; }
  mat<T extends THREE.Material>(x: T): T { this.mats.add(x); return x; }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent?: THREE.Object3D) { return this.add(new THREE.Mesh(this.geo(geo), this.mat(mat)), parent); }
  shader(fs: string, uniforms: Record<string, THREE.IUniform>, o: Partial<THREE.ShaderMaterialParameters> = {}, vs = S.PLANE_VS) {
    return this.mat(new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...o }));
  }
  dispose() {
    for (const o of this.objs) { o.removeFromParent(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); }
    this.geos.forEach(x => x.dispose()); this.mats.forEach(x => x.dispose());
    this.objs.clear(); this.geos.clear(); this.mats.clear();
  }
}
const flat = (geo: THREE.BufferGeometry) => { const n = geo.index ? geo.toNonIndexed() : geo; n.deleteAttribute('uv'); return n; };

/* ======================================================================================== STAGE */
/** Void sky + ancient map sunk under black water. Hides the arena while the realm is open. */
export class Stage {
  readonly sky: THREE.ShaderMaterial; readonly floor: THREE.ShaderMaterial;
  private rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -1, 0)); private ripI = 0;
  private arenaWas = true; private arenaHidden = false;
  constructor(private bag: Bag, clocks: Clocks, O: THREE.Vector3, throneP: THREE.Vector3) {
    const T = clocks.world;
    this.sky = bag.mat(new THREE.ShaderMaterial({
      vertexShader: S.SKY_VS, fragmentShader: S.SKY_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { uT: T, uK: { value: 0 }, uTint: { value: 0 }, uFlood: { value: 0 }, uSeal: { value: 0 }, uHeat: { value: 0 } },
    }));
    const dome = bag.add(new THREE.Mesh(bag.geo(new THREE.SphereGeometry(120, 40, 24)), this.sky)); dome.renderOrder = -6; dome.frustumCulled = false; dome.position.copy(O).setY(0);
    this.floor = bag.mat(new THREE.ShaderMaterial({
      vertexShader: S.FLOOR_VS, fragmentShader: S.FLOOR_FS, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: {
        uT: T, uK: { value: 0 }, uMap: { value: 0 }, uXK: { value: 0 }, uPinch: { value: 0 }, uTint: { value: 0 }, uHeat: { value: 0 }, uFlood: { value: 0 },
        uWaveFade: { value: 0 }, uSeal: { value: 0 }, uFreeze: { value: 0 }, uO: { value: new THREE.Vector2(O.x, O.z) }, uX: { value: new THREE.Vector2() },
        uWave: { value: V(0, 6, 0) }, uThrone: { value: throneP.clone() }, uRip: { value: this.rip },
      },
    }));
    const fg = bag.geo(new THREE.CircleGeometry(135, 64)); fg.rotateX(-Math.PI / 2);
    const floor = bag.add(new THREE.Mesh(fg, this.floor)); floor.position.set(O.x, 0.03, O.z); floor.renderOrder = -5; floor.frustumCulled = false;
  }
  get u() { return this.floor.uniforms; }
  ripple(x: number, z: number, amp = 1) { this.rip[this.ripI].set(x, z, 0, amp); this.ripI = (this.ripI + 1) % 8; }
  tick(dt: number) { for (const r of this.rip) if (r.z >= 0) { r.z += dt; if (r.z > 3.2) r.z = -1; } }
  hideArena(on: boolean) {
    const a = this.bag.g.combatArena?.group; if (!a) return;
    if (on && !this.arenaHidden) { this.arenaWas = a.visible; a.visible = false; this.arenaHidden = true; }
    else if (!on && this.arenaHidden) { a.visible = this.arenaWas; this.arenaHidden = false; }
  }
  dispose() { this.hideArena(false); }
}

/* ======================================================================================= THRONE */
export const SEAT_Y = 9.0;
/** The Empty Throne: stepped octagonal dais, obsidian monolith, gold inlay, a rotating sigil wheel of rings. */
export class Throne {
  readonly group = new THREE.Group(); readonly wheel = new THREE.Group(); private inner = new THREE.Group();
  private jewel!: THREE.Mesh; private redMat: THREE.MeshBasicMaterial;
  constructor(private bag: Bag, pos: THREE.Vector3, faceTo: THREE.Vector3, readonly lite: boolean) {
    const obs = bag.mat(new THREE.MeshStandardMaterial({ color: 0x0b0714, roughness: 0.38, metalness: 0.55, flatShading: true, emissive: 0x16041f, emissiveIntensity: 0.7 }));
    const gold = bag.mat(new THREE.MeshStandardMaterial({ color: 0xe3b53a, roughness: 0.28, metalness: 0.95, flatShading: true, emissive: 0x5a3300, emissiveIntensity: 1.0 }));
    const cush = bag.mat(new THREE.MeshStandardMaterial({ color: 0x4a0612, roughness: 0.7, flatShading: true, emissive: 0x2a0008, emissiveIntensity: 0.8 }));
    const glowG = bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xffc04a, 2.6) }));
    this.redMat = bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xff1a2a, 2.4) }));
    const G = this.group;
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, p: THREE.Object3D = G) => bag.mesh(new THREE.BoxGeometry(w, h, d), m, p).position.set(x, y, z);
    for (let i = 0; i < 5; i++) {
      const r = 8 - i * 1.15, st = bag.mesh(new THREE.CylinderGeometry(r, r + 0.12, 0.55, 8), obs, G); st.position.y = 0.275 + i * 0.55; st.rotation.y = Math.PI / 8;
      const rim = bag.mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.09, 8), gold, G); rim.position.y = 0.55 + i * 0.55 - 0.04; rim.rotation.y = Math.PI / 8;
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + Math.PI / 8, sp = bag.mesh(new THREE.ConeGeometry(0.42, 4.2, 4), obs, G); sp.position.set(Math.cos(a) * 8.9, 2.1, Math.sin(a) * 8.9);
      const tip = bag.mesh(new THREE.OctahedronGeometry(0.34), i % 2 ? this.redMat : glowG, G); tip.position.set(Math.cos(a) * 8.9, 4.5, Math.sin(a) * 8.9);
    }
    const ped = bag.mesh(new THREE.CylinderGeometry(2.7, 3.5, 5.45, 8), obs, G); ped.position.y = 5.475; ped.rotation.y = Math.PI / 8;
    for (const y of [3.6, 6.2, 8.0]) { const b = bag.mesh(new THREE.CylinderGeometry(3.0 - (y - 3.6) * 0.05, 3.0 - (y - 3.6) * 0.05, 0.12, 8), gold, G); b.position.y = y; b.scale.setScalar(1 + (y > 7 ? 0.15 : 0)); b.rotation.y = Math.PI / 8; }
    box(4.4, 0.8, 4.0, obs, 0, 8.6, 0); box(3.4, 0.22, 3.0, cush, 0, SEAT_Y - 0.1, 0.1); box(4.5, 0.1, 4.1, gold, 0, SEAT_Y - 0.5, 0);
    // backrest monolith, crown, wings
    box(4.4, 13, 0.9, obs, 0, 15.5, -1.75); box(3.2, 4.2, 0.8, obs, 0, 23.8, -1.75);
    const spire = bag.mesh(new THREE.ConeGeometry(1.15, 5.6, 4), obs, G); spire.position.set(0, 28.7, -1.75); spire.rotation.y = Math.PI / 4;
    for (const s of [-1, 1]) {
      const wing = bag.mesh(new THREE.BoxGeometry(1.0, 12, 0.8), obs, G); wing.position.set(s * 3.3, 14.8, -1.6); wing.rotation.z = -s * 0.2;
      const wt = bag.mesh(new THREE.ConeGeometry(0.62, 3.6, 4), obs, G); wt.position.set(s * 4.35, 21.8, -1.6); wt.rotation.z = -s * 0.2;
      box(1.0, 0.6, 3.2, obs, s * 2.45, 10.4, 0.2); box(0.9, 1.5, 0.9, obs, s * 2.45, 9.7, 1.5);
      const orb = bag.mesh(new THREE.SphereGeometry(0.46, 8, 6), gold, G); orb.position.set(s * 2.45, 10.95, 1.7);
      for (const y of [12, 15.4, 18.8]) box(0.16, 0.16, 0.2, glowG, 0, y, -1.28);
      box(0.16, 11.4, 0.14, glowG, s * 1.05, 15.5, -1.27); box(0.1, 11.4, 0.12, this.redMat, s * 1.75, 15.5, -1.27);
    }
    this.jewel = bag.mesh(new THREE.OctahedronGeometry(0.8), this.redMat, G); this.jewel.position.set(0, 21.2, -1.2); this.jewel.scale.set(1, 1.7, 1);
    // sigil wheel behind the crown (vertical plane)
    this.wheel.position.set(0, 17.8, -3.0); G.add(this.wheel); this.inner.position.copy(this.wheel.position); G.add(this.inner);
    const rings: [number, number][] = [[6.4, 0.14], [5.2, 0.1], [3.9, 0.09]];
    rings.forEach(([r, w], i) => bag.mesh(new THREE.TorusGeometry(r, w, 5, 72), i === 1 ? this.redMat : gold, i === 2 ? this.inner : this.wheel));
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, b = bag.mesh(new THREE.BoxGeometry(0.1, 5.2, 0.1), gold, this.wheel); b.position.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0); b.rotation.z = a - Math.PI / 2 + Math.PI / 2;
      const t = bag.mesh(new THREE.ConeGeometry(0.2, 0.8, 3), i % 2 ? glowG : gold, this.wheel); t.position.set(Math.cos(a) * 6.9, Math.sin(a) * 6.9, 0); t.rotation.z = a - Math.PI / 2;
      if (!lite) { const t2 = bag.mesh(new THREE.OctahedronGeometry(0.22), this.redMat, this.inner); t2.position.set(Math.cos(a + 0.26) * 3.9, Math.sin(a + 0.26) * 3.9, 0); }
    }
    G.position.copy(pos); G.position.y = 0; G.rotation.y = Math.atan2(faceTo.x - pos.x, faceTo.z - pos.z);
    bag.add(G); G.updateMatrixWorld(true);
  }
  /** point in throne space → world */
  toWorld(x: number, y: number, z: number) { return this.group.localToWorld(V(x, y, z)); }
  tick(dt: number, glow: number) {
    this.wheel.rotation.z -= dt * 0.22; this.inner.rotation.z += dt * 0.4; this.jewel.rotation.y += dt * 1.2;
    this.redMat.color.setRGB(2.4 * glow, 0.1 * glow, 0.16 * glow);
  }
}

/* ======================================================================================== SWORDS */
function swordGeometry() {
  const blade = new THREE.ConeGeometry(0.22, 4.4, 4, 1); blade.scale(1, 1, 0.28); blade.translate(0, 2.2 + 0.55, 0);
  const guard = new THREE.BoxGeometry(1.5, 0.16, 0.3); guard.translate(0, 0.5, 0);
  const grip = new THREE.CylinderGeometry(0.09, 0.09, 0.9, 6); grip.translate(0, 0, 0);
  const pom = new THREE.OctahedronGeometry(0.2); pom.translate(0, -0.55, 0);
  return mergeGeometries([blade, guard, grip, pom].map(flat))!;
}
/** Dozens of golden swords: a halo fan behind the throne, a loose orbit around the seat, then they turn and stab inward. */
export class Swords {
  readonly mesh: THREE.InstancedMesh; readonly n: number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private pos: THREE.Vector3[] = []; private dir: THREE.Vector3[] = []; private orbit: boolean[] = [];
  aim = 0; strike = 0; scale = 1; spin = 0;
  constructor(private bag: Bag, private throne: Throne, private target: THREE.Vector3, n: number) {
    this.n = n;
    const mat = bag.mat(new THREE.MeshStandardMaterial({ color: 0xf1c24a, roughness: 0.22, metalness: 1, flatShading: true, emissive: 0x7a4a00, emissiveIntensity: 1.1 }));
    this.mesh = bag.add(new THREE.InstancedMesh(bag.geo(swordGeometry()), mat, n)); this.mesh.frustumCulled = false;
    const fan = Math.round(n * 0.64);
    for (let i = 0; i < n; i++) { this.pos.push(V()); this.dir.push(V()); this.orbit.push(i >= fan); }
    void throne;
  }
  tick(dt: number, w: number) {
    this.spin += dt;
    const th = this.throne, fan = Math.round(this.n * 0.64), tgt = this.target;
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i], d = this.dir[i];
      if (!this.orbit[i]) {
        const row = i % 2, j = i >> 1, cnt = Math.ceil(fan / 2), u = cnt > 1 ? j / (cnt - 1) : 0.5;
        const phi = (-1.62 + u * 3.24) + (row ? 0.05 : 0), R = 8.4 + row * 3.0 + Math.sin(w * 0.8 + i) * 0.25;
        const lx = Math.sin(phi) * R, ly = 17.8 + Math.cos(phi) * R * 0.92 - 1.5, lz = -3.4 - row * 0.4 + Math.sin(w * 0.6 + i * 1.7) * 0.15;
        p.copy(th.toWorld(lx, ly, lz)); d.copy(th.toWorld(lx + Math.sin(phi), ly + Math.cos(phi), lz).sub(p)).normalize();
      } else {
        const k = i - fan, cnt = this.n - fan, a = this.spin * 0.32 + k / cnt * Math.PI * 2, tier = k % 3;
        const lx = Math.cos(a) * (6.2 + tier * 0.9), lz = Math.sin(a) * (6.2 + tier * 0.9) * 0.9 + 0.6, ly = 12.5 + tier * 2.4 + Math.sin(w * 0.9 + k) * 0.4;
        p.copy(th.toWorld(lx, ly, lz)); const tan = th.toWorld(lx - Math.sin(a), ly + 0.2, lz + Math.cos(a)).sub(p); d.copy(tan).normalize();
      }
      const aim = smooth(clamp01(this.aim - (i % 7) * 0.02)), toT = tgt.clone().sub(p);
      if (aim > 0) { const tl = toT.length(); d.lerp(toT.divideScalar(Math.max(0.001, tl)), aim).normalize(); p.addScaledVector(tgt.clone().sub(p).normalize(), 2.4 * aim); }
      const st = smooth(clamp01((this.strike - (i % 11) * 0.035) / 0.65)); let sc = this.scale;
      if (st > 0) { p.lerp(tgt.clone().addScaledVector(d, -5.5 + st * 3.6), st * st); sc *= 1 - smooth(clamp01((st - 0.88) / 0.12)); }
      this.q.setFromUnitVectors(UP, d); this.m.compose(p, this.q, V(sc, sc, sc)); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** world position of sword i (for sparks) */
  at(i: number) { return this.pos[i % this.n]; }
}

/* ===================================================================================== SHADOW SPEARS */
/** A hyperboloid lattice of geometric night-spears: they erupt straight up from the water, lean and weave into a cage, then squeeze shut. */
export class Spears {
  private shaft: THREE.InstancedMesh; private head: THREE.InstancedMesh; readonly n: number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private shaftMat: THREE.MeshStandardMaterial; private headMat: THREE.MeshBasicMaterial; private grown: boolean[] = [];
  onBreach?: (p: THREE.Vector3, i: number) => void;
  constructor(bag: Bag, private O: THREE.Vector3, n: number) {
    this.n = n;
    const sg = bag.geo(new THREE.ConeGeometry(0.2, 1, 4, 1)); sg.translate(0, 0.5, 0);
    const hg = bag.geo(new THREE.OctahedronGeometry(0.3)); hg.scale(0.75, 2.4, 0.75);
    this.shaftMat = bag.mat(new THREE.MeshStandardMaterial({ color: 0x07040c, roughness: 0.3, metalness: 0.7, flatShading: true, emissive: 0x2a0008, emissiveIntensity: 1 }));
    this.headMat = bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xff2030, 2.2) }));
    this.shaft = bag.add(new THREE.InstancedMesh(sg, this.shaftMat, n)); this.head = bag.add(new THREE.InstancedMesh(hg, this.headMat, n));
    this.shaft.frustumCulled = this.head.frustumCulled = false;
    for (let i = 0; i < n; i++) this.grown.push(false);
  }
  /** erupt: seconds since the first spike; weave/shrink 0..1; glow brightness; spin radians */
  tick(erupt: number, weave: number, shrink: number, glow: number, spin: number, fade = 1) {
    const N = this.n, O = this.O; this.headMat.color.setRGB(2.4 * glow, 0.12 * glow, 0.2 * glow); this.shaftMat.emissiveIntensity = 0.6 + glow * 1.2;
    const tip = V(), base = V(), dir = V();
    for (let i = 0; i < N; i++) {
      const order = (hash(i * 3.7) + i / N) * 0.5, delay = order * 1.25;
      const g = clamp01((erupt - delay) / 0.55), grow = g > 0 ? outBack(g) : 0;
      const a = i / N * Math.PI * 2 + spin * (0.06 + 0.02 * (i % 3)), R = 8.6 + (hash(i) - 0.5) * 1.4 - 7.4 * shrink;
      base.set(O.x + Math.cos(a) * R, 0.02, O.z + Math.sin(a) * R);
      const sgn = i % 2 ? 1 : -1, topA = a + sgn * 2.15 * smooth(weave), rTop = (1.7 + hash(i * 2.1) * 0.8) * (1 - 0.8 * shrink), H = 6.4 + (8.8 - 6.4 + hash(i * 5.3) * 1.6) * smooth(weave) - shrink * 2.2;
      const up = V(base.x, 6.5 + hash(i) * 1.8, base.z), lat = V(O.x + Math.cos(topA) * rTop, H, O.z + Math.sin(topA) * rTop);
      tip.copy(up).lerp(lat, smooth(weave)); dir.copy(tip).sub(base); const len = dir.length(); dir.divideScalar(len);
      const L = len * Math.max(0, grow) * fade; this.q.setFromUnitVectors(UP, dir);
      if (L < 0.01) { this.m.makeScale(0, 0, 0); this.shaft.setMatrixAt(i, this.m); this.head.setMatrixAt(i, this.m); continue; }
      this.m.compose(base, this.q, V(1, L, 1)); this.shaft.setMatrixAt(i, this.m);
      const hp = base.clone().addScaledVector(dir, L); this.m.compose(hp, this.q, V(1, 1, 1).multiplyScalar(Math.min(1, grow) * fade)); this.head.setMatrixAt(i, this.m);
      if (!this.grown[i] && g > 0.08) { this.grown[i] = true; this.onBreach?.(base.clone(), i); }
    }
    this.shaft.instanceMatrix.needsUpdate = true; this.head.instanceMatrix.needsUpdate = true;
  }
}

/* ================================================================================ MANDALA / PORTAL */
export interface Dial { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; set(k: number, size: number): void }
export function makeDial(bag: Bag, clk: THREE.IUniform<number>, kind: 'mandala' | 'portal', c1: number, c2: number, seed: number): Dial {
  const mat = bag.shader(kind === 'mandala' ? S.MANDALA_FS : S.PORTAL_FS, { uT: clk, uK: { value: 0 }, uSeed: { value: seed }, uC1: { value: hdr(c1) }, uC2: { value: hdr(c2) } });
  const mesh = bag.add(new THREE.Mesh(bag.geo(new THREE.PlaneGeometry(1, 1)), mat)); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 7;
  return { mesh, mat, set(k, size) { mesh.visible = k > 0.003; mat.uniforms.uK.value = Math.min(1, k * 1.2); mesh.scale.setScalar(Math.max(0.001, size * outBack(clamp01(k)))); } };
}
export function glowSprite(bag: Bag, color: number, k = 1) {
  const mat = bag.shader(S.GLOW_FS, { uK: { value: 0 }, uC: { value: hdr(color, k) } }, {});
  const mesh = bag.add(new THREE.Mesh(bag.geo(new THREE.PlaneGeometry(1, 1)), mat)); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 8; return { mesh, mat };
}

/* ======================================================================================= MOTHER FLAME */
export interface Turret { g: THREE.Group; tip: THREE.Mesh }
/** Ancient Sun core with three concentric gold–red orbital cannon rings (gyroscope), flame shell and corona. */
export class MotherFlame {
  readonly group = new THREE.Group(); readonly core: THREE.Mesh; readonly shell: THREE.Mesh; readonly turrets: Turret[] = [];
  private rings: THREE.Group[] = []; private coreMat: THREE.ShaderMaterial; private shellMat: THREE.ShaderMaterial; private glow: ReturnType<typeof glowSprite>;
  private tipMat: THREE.MeshBasicMaterial; spin = 0;
  constructor(private bag: Bag, clk: THREE.IUniform<number>, private cam: THREE.Camera, lite: boolean) {
    this.coreMat = bag.shader(S.SUN_FS, { uT: clk, uI: { value: 1 } }, { transparent: false, blending: THREE.NormalBlending, depthWrite: true }, S.BODY_VS);
    this.core = bag.mesh(new THREE.IcosahedronGeometry(1, 3), this.coreMat, this.group); this.core.scale.setScalar(2.6);
    this.shellMat = bag.shader(S.FLAME_SHELL_FS, { uT: clk, uI: { value: 1 }, uC: { value: hdr(0xff5a10, 1.6) } }, { depthWrite: false }, S.BODY_VS);
    this.shell = bag.mesh(new THREE.IcosahedronGeometry(1, 3), this.shellMat, this.group); this.shell.scale.setScalar(3.5);
    this.glow = glowSprite(bag, 0xff8a28, 1.4); this.group.add(this.glow.mesh);
    const gold = bag.mat(new THREE.MeshStandardMaterial({ color: 0xe8b640, roughness: 0.25, metalness: 1, flatShading: true, emissive: 0x6a3a00, emissiveIntensity: 1.2 }));
    const dark = bag.mat(new THREE.MeshStandardMaterial({ color: 0x2a0a0a, roughness: 0.4, metalness: 0.8, flatShading: true, emissive: 0x500600, emissiveIntensity: 1 }));
    const red = bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xff2a10, 2.4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.tipMat = bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xffe0a0, 3) }));
    const specs: [number, number, number, number][] = [[4.4, 0.8, 0.0, 8], [5.8, 0.15, 1.1, 10], [7.2, 0.0, 0.55, 12]];
    specs.forEach(([R, tx, tz, nt], ri) => {
      const rg = new THREE.Group(); rg.rotation.set(tx + ri * 0.35, 0, tz); this.rings.push(rg); this.group.add(rg);
      bag.mesh(new THREE.TorusGeometry(R, 0.14, 6, lite ? 56 : 96), gold, rg).rotation.x = Math.PI / 2;
      bag.mesh(new THREE.TorusGeometry(R, 0.3, 4, 72), red, rg).rotation.x = Math.PI / 2;
      bag.mesh(new THREE.TorusGeometry(R * 0.93, 0.05, 4, 72), dark, rg).rotation.x = Math.PI / 2;
      for (let i = 0; i < nt; i++) {
        const a = i / nt * Math.PI * 2, tg = new THREE.Group(); tg.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); tg.lookAt(tg.position.clone().multiplyScalar(2)); rg.add(tg);
        bag.mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), dark, tg); const br = bag.mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.1, 6), gold, tg); br.rotation.x = Math.PI / 2; br.position.z = 0.55;
        const tip = bag.mesh(new THREE.SphereGeometry(0.17, 6, 4), this.tipMat, tg); tip.position.z = 1.15; this.turrets.push({ g: tg, tip });
      }
    });
    bag.add(this.group); this.group.visible = false;
  }
  /** k: 0..1 appearance, intensity: heat, ringSpin: rad/s */
  tick(dt: number, k: number, intensity: number, ringSpin: number, scale = 1) {
    this.group.visible = k > 0.003; this.spin += dt * ringSpin;
    this.group.scale.setScalar(Math.max(0.001, outBack(clamp01(k)) * scale));
    this.coreMat.uniforms.uI.value = intensity; this.shellMat.uniforms.uI.value = intensity;
    this.rings.forEach((r, i) => { r.rotation.y = this.spin * (i % 2 ? -1 : 1) * (0.9 + i * 0.35); });
    this.glow.mat.uniforms.uK.value = intensity * (0.8 + 0.2 * Math.sin(this.spin * 3)); this.glow.mesh.visible = true;
    this.glow.mesh.quaternion.copy(this.cam.quaternion); this.glow.mesh.scale.setScalar(15 + Math.sin(this.spin * 2) * 1.2);
  }
  worldPos(out = V()) { return this.group.getWorldPosition(out); }
  hideCore(on: boolean) { this.core.visible = !on; this.shell.visible = !on; }
  setTip(h: number) { this.tipMat.color.setRGB(3 * h, 2.2 * h, 1.2 * h); }
}

/* ========================================================================================== MOON */
function moonGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 4); const p = g.attributes.position as THREE.BufferAttribute; const v = V();
  const cuts = [V(0.6, 0.55, 0.3).normalize(), V(-0.7, 0.2, -0.5).normalize(), V(0.1, -0.85, 0.45).normalize()], off = [0.78, 0.82, 0.74];
  const craters = Array.from({ length: 11 }, (_, i) => ({ c: V(hash(i) - 0.5, hash(i + 9) - 0.5, hash(i + 19) - 0.5).normalize(), r: 0.16 + hash(i + 29) * 0.16 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let r = 1 + 0.16 * Math.sin(v.x * 4.1 + v.y * 3.3) * Math.cos(v.z * 3.7 + 1.0) + 0.07 * Math.sin(v.x * 11 + v.z * 9);
    for (const cr of craters) { const d = Math.acos(Math.min(1, v.dot(cr.c))); if (d < cr.r) r -= 0.1 * (1 - (d / cr.r) ** 2); }
    v.multiplyScalar(r); v.x *= 1.08; v.z *= 0.92;
    cuts.forEach((n, k) => { const d = v.dot(n) - off[k]; if (d > 0) v.addScaledVector(n, -d); });
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** A colossal broken shard of the Moon: faceted rock with cleaved planes, craters, lava seams and a flame shell. */
export class MoonShard {
  readonly group = new THREE.Group(); private mat: THREE.ShaderMaterial; private shellMat: THREE.ShaderMaterial; private shell: THREE.Mesh;
  constructor(private bag: Bag, clk: THREE.IUniform<number>) {
    this.mat = bag.shader(S.MOON_FS, { uT: clk, uCrack: { value: 0.3 }, uHeat: { value: 0.6 }, uL: { value: V(0.3, 0.8, 0.5).normalize() }, uC: { value: V() } }, { transparent: false, blending: THREE.NormalBlending, depthWrite: true, side: THREE.FrontSide }, S.BODY_VS);
    const rock = bag.mesh(moonGeometry(), this.mat, this.group); rock.scale.setScalar(5);
    this.shellMat = bag.shader(S.FLAME_SHELL_FS, { uT: clk, uI: { value: 1 }, uC: { value: hdr(0xff3a08, 1.7) } }, { depthWrite: false }, S.BODY_VS);
    this.shell = bag.mesh(new THREE.IcosahedronGeometry(1, 3), this.shellMat, this.group); this.shell.scale.setScalar(6.2);
    bag.add(this.group); this.group.visible = false;
  }
  tick(k: number, crack: number, heat: number) {
    this.group.visible = k > 0.003; this.group.scale.setScalar(Math.max(0.001, outBack(clamp01(k))));
    this.mat.uniforms.uCrack.value = crack; this.mat.uniforms.uHeat.value = heat; this.shellMat.uniforms.uI.value = 0.5 + heat;
    this.group.getWorldPosition(this.mat.uniforms.uC.value as THREE.Vector3);
    this.group.rotation.y += 0.004; this.group.rotation.x = 0.35;
  }
  setCore(on: boolean) { this.shell.visible = on; }
}

/* ======================================================================================== LASERS */
/** Instanced beam pool: hundreds of hot lasers (white core on gold/red), each fired between two world points. */
export class Beams {
  readonly mesh: THREE.InstancedMesh; private rec: { t0: number; life: number; a: THREE.Vector3; b: THREE.Vector3; w: number }[] = []; private i = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private col = new THREE.Color();
  constructor(bag: Bag, readonly n: number) {
    const g = bag.geo(new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true)); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
    const mat = bag.mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.mesh = bag.add(new THREE.InstancedMesh(g, mat, n)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
    for (let i = 0; i < n; i++) { this.rec.push({ t0: -9, life: 0.1, a: V(), b: V(), w: 0.1 }); this.mesh.setColorAt(i, this.col.setRGB(3, 2, 1)); this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); }
  }
  fire(a: THREE.Vector3, b: THREE.Vector3, now: number, life: number, w: number, color: number) {
    const r = this.rec[this.i]; r.t0 = now; r.life = life; r.a.copy(a); r.b.copy(b); r.w = w;
    this.mesh.setColorAt(this.i, this.col.set(color).multiplyScalar(3.4)); this.i = (this.i + 1) % this.n;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  tick(now: number) {
    const d = V();
    for (let i = 0; i < this.n; i++) {
      const r = this.rec[i], age = now - r.t0;
      if (age < 0 || age > r.life) { this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); continue; }
      d.copy(r.b).sub(r.a); const len = d.length(); d.divideScalar(Math.max(0.001, len)); this.q.setFromUnitVectors(Z, d);
      const k = 1 - age / r.life, w = r.w * (0.35 + 0.65 * Math.sqrt(k)) * (0.85 + 0.3 * Math.sin(now * 90 + i * 3.1));
      this.m.compose(r.a, this.q, V(w, w, len)); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ==================================================================================== METEOR RAIN */
export class Meteors {
  private rock: THREE.InstancedMesh; private trail: THREE.InstancedMesh; private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private rec: { t0: number; dur: number; a: THREE.Vector3; b: THREE.Vector3; size: number; hit: boolean }[] = []; private i = 0;
  onImpact?: (p: THREE.Vector3, size: number) => void;
  constructor(bag: Bag, readonly n: number) {
    const rg = bag.geo(flat(new THREE.IcosahedronGeometry(1, 0))); const tg = bag.geo(new THREE.ConeGeometry(0.55, 1, 6, 1, true)); tg.translate(0, 0.5, 0);
    this.rock = bag.add(new THREE.InstancedMesh(rg, bag.mat(new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.8, flatShading: true, emissive: 0xff5a10, emissiveIntensity: 1.4 })), n));
    this.trail = bag.add(new THREE.InstancedMesh(tg, bag.mat(new THREE.MeshBasicMaterial({ color: hdr(0xff7a20, 2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), n));
    this.rock.frustumCulled = this.trail.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.rec.push({ t0: -9, dur: 1, a: V(), b: V(), size: 1, hit: true }); this.rock.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.trail.setMatrixAt(i, this.m); }
  }
  drop(from: THREE.Vector3, to: THREE.Vector3, now: number, dur: number, size: number) { const r = this.rec[this.i]; r.t0 = now; r.dur = dur; r.a.copy(from); r.b.copy(to); r.size = size; r.hit = false; this.i = (this.i + 1) % this.n; }
  tick(now: number) {
    const p = V(), v = V();
    for (let i = 0; i < this.n; i++) {
      const r = this.rec[i], u = (now - r.t0) / r.dur;
      if (u < 0 || u >= 1) { if (u >= 1 && !r.hit) { r.hit = true; this.onImpact?.(r.b, r.size); } this.m.makeScale(0, 0, 0); this.rock.setMatrixAt(i, this.m); this.trail.setMatrixAt(i, this.m); continue; }
      p.copy(r.a).lerp(r.b, Math.pow(u, 1.12)); v.copy(r.a).sub(r.b).normalize();
      this.q.setFromAxisAngle(V(0.3, 1, 0.2).normalize(), now * 3 + i); this.m.compose(p, this.q, V(r.size, r.size, r.size)); this.rock.setMatrixAt(i, this.m);
      this.q.setFromUnitVectors(UP, v); this.m.compose(p, this.q, V(r.size * 1.1, r.size * (7 + 4 * Math.sin(i)), r.size * 1.1)); this.trail.setMatrixAt(i, this.m);
    }
    this.rock.instanceMatrix.needsUpdate = true; this.trail.instanceMatrix.needsUpdate = true;
  }
}

/* ================================================================== COMPRESSION ORB, FLOOD, ASH, SCREEN */
export class Orb {
  readonly group = new THREE.Group(); private mat: THREE.ShaderMaterial; private wire: THREE.Mesh; private ring: THREE.Mesh;
  constructor(bag: Bag, clk: THREE.IUniform<number>) {
    this.mat = bag.shader(S.ORB_FS, { uT: clk, uK: { value: 1 }, uSolid: { value: 0 } }, { blending: THREE.NormalBlending, side: THREE.DoubleSide }, S.BODY_VS);
    bag.mesh(new THREE.IcosahedronGeometry(1, 4), this.mat, this.group);
    this.wire = bag.mesh(new THREE.IcosahedronGeometry(1.04, 2), new THREE.MeshBasicMaterial({ color: hdr(0xffd890, 1.8), wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), this.group);
    this.ring = bag.mesh(new THREE.TorusGeometry(1.35, 0.012, 4, 96), new THREE.MeshBasicMaterial({ color: hdr(0x7dffc0, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), this.group);
    bag.add(this.group); this.group.visible = false;
  }
  tick(dt: number, size: number, solid: number, k: number) {
    this.group.visible = size > 0.02 && k > 0.003; this.group.scale.setScalar(Math.max(0.001, size));
    this.mat.uniforms.uSolid.value = solid; this.mat.uniforms.uK.value = k; this.wire.rotation.y += dt * 0.9; this.wire.rotation.x += dt * 0.4; this.ring.rotation.x += dt * 1.3; this.ring.rotation.z += dt * 0.7;
  }
}

export class Flood {
  readonly group = new THREE.Group(); private shell: THREE.ShaderMaterial; private pillar: THREE.ShaderMaterial; private core: THREE.Mesh; private flash: ReturnType<typeof glowSprite>;
  constructor(private bag: Bag, clk: THREE.IUniform<number>, private cam: THREE.Camera) {
    this.shell = bag.shader(S.FLOOD_FS, { uT: clk, uK: { value: 1 }, uCam: { value: 1 } }, { blending: THREE.NormalBlending, side: THREE.DoubleSide }, S.BODY_VS);
    bag.mesh(new THREE.SphereGeometry(1, 40, 28), this.shell, this.group).renderOrder = 6;
    this.pillar = bag.shader(S.PILLAR_FS, { uT: clk, uK: { value: 1 }, uC1: { value: hdr(0x20ffa0) }, uC2: { value: hdr(0xff1020) } });
    for (let i = 0; i < 2; i++) { const p = bag.mesh(new THREE.PlaneGeometry(1, 1), this.pillar, this.group); p.rotation.y = i * Math.PI / 2; p.position.y = 0.5; p.scale.set(1, 1, 1); }
    this.core = bag.mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), this.group);
    this.flash = glowSprite(bag, 0xa0ffd0, 2); this.group.add(this.flash.mesh);
    bag.add(this.group); this.group.visible = false;
  }
  tick(radius: number, alpha: number, pillarK: number, coreK: number) {
    this.group.visible = radius > 0.05; const sh = this.group.children[0] as THREE.Mesh; sh.scale.setScalar(Math.max(0.01, radius));
    const cd = this.cam.position.distanceTo(this.group.position); this.shell.uniforms.uCam.value = clamp01((radius - cd) / 6 + 1) * 0 + (radius > cd ? 0.5 : 1);
    this.shell.uniforms.uK.value = alpha; this.pillar.uniforms.uK.value = pillarK;
    for (let i = 1; i <= 2; i++) { const p = this.group.children[i] as THREE.Mesh; p.scale.set(Math.max(0.01, 7 * pillarK + 1), 90, 1); p.position.y = 45; }
    this.core.scale.setScalar(Math.max(0.01, radius * 0.16 * coreK)); (this.core.material as THREE.MeshBasicMaterial).opacity = clamp01(coreK);
    this.flash.mesh.quaternion.copy(this.cam.quaternion); this.flash.mesh.scale.setScalar(Math.max(0.01, 40 * coreK)); this.flash.mat.uniforms.uK.value = coreK;
  }
}

export class Ash {
  readonly pts: THREE.Points; private mat: THREE.ShaderMaterial;
  constructor(bag: Bag, n: number, O: THREE.Vector3, victim: THREE.Vector3, wind: THREE.Vector3) {
    const seed = new Float32Array(n * 4), org = new Float32Array(n * 3), v = V();
    for (let i = 0; i < n; i++) {
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
      if (i < n * 0.55) v.set((Math.random() - 0.5) * 1.6, Math.random() * 3.4, (Math.random() - 0.5) * 1.6).add(victim);
      else { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 7; v.set(O.x + Math.cos(a) * r, 0.2 + Math.random() * 2.5, O.z + Math.sin(a) * r); }
      org.set([v.x, v.y, v.z], i * 3);
    }
    const geo = bag.geo(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); geo.setAttribute('aOrg', new THREE.BufferAttribute(org, 3));
    this.mat = bag.shader(S.ASH_FS, { uAge: { value: -1 }, uSize: { value: 0.34 }, uFade: { value: 1 }, uScale: { value: 900 }, uWind: { value: wind.clone() } }, { blending: THREE.NormalBlending, transparent: true }, S.ASH_VS);
    this.pts = bag.add(new THREE.Points(geo, this.mat)); this.pts.frustumCulled = false; this.pts.renderOrder = 9; this.pts.visible = false;
  }
  tick(age: number, fade: number, scale: number) { this.pts.visible = age >= 0 && fade > 0.003; this.mat.uniforms.uAge.value = age; this.mat.uniforms.uFade.value = fade; this.mat.uniforms.uScale.value = scale; }
}

/** Full-screen additive layer: six-stone rainbow burst, white-out and glass cracks. */
export class ScreenFX {
  private mat: THREE.ShaderMaterial; readonly mesh: THREE.Mesh;
  constructor(bag: Bag, private g: Game) {
    this.mat = bag.shader(S.SCREEN_FS, { uRain: { value: 0 }, uCrack: { value: 0 }, uWhite: { value: 0 }, uSpin: { value: 0 }, uAspect: { value: 1.7 }, uC: { value: new THREE.Vector2() } }, { depthTest: false }, S.SCREEN_VS);
    this.mesh = bag.add(new THREE.Mesh(bag.geo(new THREE.PlaneGeometry(2, 2)), this.mat)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10000; this.mesh.visible = false;
  }
  set(rain: number, crack: number, white: number, spin: number, at?: THREE.Vector3) {
    const u = this.mat.uniforms; u.uRain.value = rain; u.uCrack.value = crack; u.uWhite.value = white; u.uSpin.value = spin;
    const cam = this.g.camera as THREE.PerspectiveCamera; u.uAspect.value = cam.aspect || 1.7;
    if (at) { const p = at.clone().project(cam); (u.uC.value as THREE.Vector2).set(THREE.MathUtils.clamp(p.x, -0.8, 0.8), THREE.MathUtils.clamp(p.y, -0.8, 0.8)); }
    this.mesh.visible = rain + crack + white > 0.002;
  }
}
