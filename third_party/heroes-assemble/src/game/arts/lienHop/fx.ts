import { shaderMaterial } from './noise';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game } from '../../game';
import {
  DOME_FS, DOME_VS, FLOOR_FS, FLOOR_VS, FIRE_FS, FIRE_VS, DISC_FS, DISC_VS, HALO_FS, HALO_VS, RIFT_FS, RIFT_VS, SHARD_FS, SHARD_VS,
} from './shaders';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const C = (c: number) => new THREE.Color(c);

/* ============================================================================================ FIRE */
export interface FireOpts { mode: 0 | 1; scale: THREE.Vector3; hot?: number; mid?: number; soot?: number; seed?: number; intensity?: number }

/** Raymarched volumetric fire inside a proxy box (see shaders.ts). */
export class FireVolume {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(g: Game, o: FireOpts) {
    this.mat = shaderMaterial({
      vertexShader: FIRE_VS, fragmentShader: FIRE_FS, transparent: true, depthWrite: false, depthTest: true, side: THREE.BackSide, fog: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uT: g.fx.timeU, uI: { value: o.intensity ?? 1 }, uMode: { value: o.mode }, uScale: { value: o.scale.clone() }, uSeed: { value: o.seed ?? Math.random() * 40 },
        uHot: { value: C(o.hot ?? 0xfff0c0) }, uMid: { value: C(o.mid ?? 0xff4a12) }, uSoot: { value: o.soot ?? 1 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.mat);
    this.mesh.scale.copy(o.scale); this.mesh.renderOrder = 6; this.mesh.frustumCulled = false;
  }
  set intensity(v: number) { this.mat.uniforms.uI.value = v; this.mesh.visible = v > 0.005; }
  setScale(x: number, y: number, z: number) { this.mesh.scale.set(x, y, z); (this.mat.uniforms.uScale.value as THREE.Vector3).set(x, y, z); }
}

/* ===================================================================================== SINGULARITY */
/** Event horizon + photon halo + swirling accretion disc. `scale` is the horizon radius. */
export class Singularity {
  readonly group = new THREE.Group();
  private disc: THREE.Mesh; private halo: THREE.Mesh; private core: THREE.Mesh;
  private du: Record<string, THREE.IUniform>; private hu: Record<string, THREE.IUniform>;
  constructor(g: Game, c1 = 0xe8e0ff, c2 = 0x8a2cff, haloCol = 0x9a40ff) {
    this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.core.renderOrder = 8;
    this.hu = { uC: { value: C(haloCol) }, uA: { value: 1 } };
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(1.32, 28, 20), shaderMaterial({ vertexShader: HALO_VS, fragmentShader: HALO_FS, uniforms: this.hu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.halo.renderOrder = 9;
    this.du = { uT: g.fx.timeU, uA: { value: 1 }, uC1: { value: C(c1) }, uC2: { value: C(c2) } };
    this.disc = new THREE.Mesh(new THREE.RingGeometry(0.2, 1, 96, 1), shaderMaterial({ vertexShader: DISC_VS, fragmentShader: DISC_FS, uniforms: this.du, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    // RingGeometry UVs are planar (0..1) so the shader reads them as polar-friendly coordinates
    this.disc.rotation.x = -Math.PI / 2 + 0.28; this.disc.renderOrder = 9;
    this.group.add(this.core, this.halo, this.disc);
  }
  set(scale: number, alpha = 1) {
    this.group.visible = scale > 0.01;
    this.core.scale.setScalar(scale); this.halo.scale.setScalar(scale);
    this.disc.scale.setScalar(scale * 3.1);
    this.du.uA.value = alpha; this.hu.uA.value = alpha;
    this.disc.rotation.z += 0.02;
  }
}

/* ======================================================================================== RIFT */
/** A tear in space: black lens-shaped gap with white-hot lips, facing the camera around its own axis. */
export function spawnRift(g: Game, center: THREE.Vector3, dir: THREE.Vector3, len: number, color: number, life = 0.55) {
  const geo = new THREE.PlaneGeometry(len, Math.max(1.2, len * 0.28));
  const mat = shaderMaterial({
    vertexShader: RIFT_VS, fragmentShader: RIFT_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uK: { value: 0 }, uC: { value: C(color) }, uSeed: { value: Math.random() * 20 } },
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.copy(center); mesh.renderOrder = 7;
  const x = dir.clone().normalize(), z = V(), y = V(), q = new THREE.Matrix4();
  g.fx.addTimed(mesh, life, (k) => {
    z.copy(g.camera.position).sub(center); z.addScaledVector(x, -z.dot(x)).normalize();
    y.crossVectors(z, x); q.makeBasis(x, y, z); mesh.quaternion.setFromRotationMatrix(q);
    mat.uniforms.uK.value = 1 - k;
  });
  return mesh;
}

/* ============================================================================================ BONES */
function skullGeometries() {
  const bone: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  const ng = (geo: THREE.BufferGeometry) => (geo.index ? geo.toNonIndexed() : geo);
  const cranium = new THREE.SphereGeometry(1, 10, 8); cranium.scale(1, 0.92, 1.05); bone.push(ng(cranium));
  const jaw = new THREE.BoxGeometry(0.9, 0.34, 0.8); jaw.translate(0, -0.78, 0.38); bone.push(ng(jaw));
  const cheek = new THREE.BoxGeometry(1.5, 0.3, 0.6); cheek.translate(0, -0.35, 0.62); bone.push(ng(cheek));
  for (const sx of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.27, 6, 5); eye.scale(1, 1.15, 0.7); eye.translate(sx * 0.4, -0.06, 0.88); dark.push(ng(eye));
  }
  const nose = new THREE.ConeGeometry(0.14, 0.34, 3); nose.rotateX(Math.PI); nose.translate(0, -0.42, 0.98); dark.push(ng(nose));
  for (let i = 0; i < 5; i++) { const t = new THREE.BoxGeometry(0.12, 0.2, 0.06); t.translate(-0.3 + i * 0.15, -0.66, 0.78); dark.push(ng(t)); }
  const strip = (arr: THREE.BufferGeometry[]) => arr.map(x => { x.deleteAttribute('uv'); return x; });
  return { bone: mergeGeometries(strip(bone))!, dark: mergeGeometries(strip(dark))! };
}

/* ========================================================================================= STAGE */
export interface StageOpts { origin: THREE.Vector3; ax: THREE.Vector3; goj: THREE.Vector3; suk: THREE.Vector3 }

/**
 * The paired domains: ONE dome shader and ONE floor shader carry both halves (cosmos vs blood sea),
 * the curse-line seam, the sweeping expansion fronts and the shell shatter. Props are instanced.
 */
export class LienStage {
  readonly group = new THREE.Group();
  readonly fires: FireVolume[] = [];
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private shardMat: THREE.ShaderMaterial;
  private uShared: Record<string, THREE.IUniform>;
  private domeU: Record<string, THREE.IUniform>; private floorU: Record<string, THREE.IUniform>;
  private crystals!: THREE.InstancedMesh; private crystalData: { p: THREE.Vector3; s: number; ph: number; sp: number }[] = [];
  private holes: { s: Singularity; base: THREE.Vector3; r: number }[] = [];
  private temple = new THREE.Group();
  private o: StageOpts;
  private arenaWas = true; private arenaHidden = false;
  readonly ax2: THREE.Vector2;
  rev = { c: 0, b: 0 };
  brk = 0; pulse = 0; dim = 1;

  constructor(private g: Game, o: StageOpts) {
    this.o = o;
    this.ax2 = new THREE.Vector2(o.ax.x, o.ax.z).normalize();
    const T = g.fx.timeU;
    const dm = shaderMaterial({
      vertexShader: DOME_VS, fragmentShader: DOME_FS, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
      uniforms: { uT: T, uBreak: { value: 0 }, uPulse: { value: 0 }, uDim: { value: 1 }, uAx: { value: this.ax2.clone() }, uRev: { value: new THREE.Vector2() } },
    });
    this.domeU = dm.uniforms;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), dm); dome.renderOrder = -6; dome.frustumCulled = false;
    const fm = shaderMaterial({
      vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: {
        uT: T, uBreak: { value: 0 }, uPulse: { value: 0 }, uDim: { value: 1 }, uO: { value: new THREE.Vector2(o.origin.x, o.origin.z) }, uAx: { value: this.ax2.clone() },
        uGoj: { value: new THREE.Vector2(o.goj.x, o.goj.z) }, uSuk: { value: new THREE.Vector2(o.suk.x, o.suk.z) }, uRev: { value: new THREE.Vector2() },
        uShadow: { value: [V(), V(), V()] },
      },
    });
    this.floorU = fm.uniforms;
    const floorGeo = new THREE.CircleGeometry(132, 72); floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, fm); floor.position.y = 0.012; floor.renderOrder = -5; floor.frustumCulled = false;
    this.group.add(dome, floor);
    this.mats.push(dm, fm); this.geos.push(dome.geometry, floorGeo);
    this.uShared = { uK: { value: 0 }, uAx3: { value: o.ax.clone().setY(0).normalize() } };

    // mirror shards of the shell (hidden until the climax)
    const N = 380, base = new THREE.BufferGeometry();
    base.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.29, 0, 0.5, -0.29, 0, 0, 0.58, 0], 3));
    base.setAttribute('aBary', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
    const ig = new THREE.InstancedBufferGeometry(); ig.index = null; ig.instanceCount = N;
    ig.setAttribute('position', base.getAttribute('position')); ig.setAttribute('aBary', base.getAttribute('aBary'));
    const dir = new Float32Array(N * 4), rnd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const y = 0.02 + (i + 0.5) / N * 0.98, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.random() * 0.3;
      dir.set([Math.cos(a) * r, y, Math.sin(a) * r, 8 + Math.random() * 9], i * 4); rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    ig.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 4)); ig.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    this.shardMat = shaderMaterial({ vertexShader: SHARD_VS, fragmentShader: SHARD_FS, uniforms: this.uShared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const shards = new THREE.Mesh(ig, this.shardMat); shards.frustumCulled = false; shards.renderOrder = 5;
    this.group.add(shards); this.mats.push(this.shardMat); this.geos.push(ig, base);

    this.buildCosmosProps(); this.buildTemple();
    this.group.position.copy(o.origin).setY(0);
    g.scene.add(this.group);
  }

  private buildCosmosProps() {
    const { ax } = this.o, per = V(-ax.z, 0, ax.x);
    // floating obsidian-cyan monoliths
    const geo = new THREE.OctahedronGeometry(1, 0); geo.scale(0.55, 1.9, 0.55);
    const mat = new THREE.MeshStandardMaterial({ color: 0x14203a, emissive: 0x1a8fff, emissiveIntensity: 0.7, flatShading: true, roughness: 0.35, metalness: 0.5 });
    const n = 16; this.crystals = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) {
      const a = Math.random(), d = 16 + Math.random() * 44, s = (Math.random() - 0.5) * 2 * (6 + d * 0.5);
      const p = V().addScaledVector(ax, -d).addScaledVector(per, s); p.y = 2 + Math.random() * 20;
      this.crystalData.push({ p, s: 0.8 + Math.random() * 1.6, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.5 });
    }
    this.crystals.frustumCulled = false; this.group.add(this.crystals); this.mats.push(mat); this.geos.push(geo);
    // two small lensing black holes hanging over the cosmos half
    for (const [d, s, y, r] of [[34, 20, 11, 2.6], [46, -22, 7, 1.7]] as const) {
      const bh = new Singularity(this.g, 0xe8f6ff, 0x6a28ff, 0x58b8ff);
      const base = V().addScaledVector(ax, -d).addScaledVector(per, s); base.y = y;
      bh.group.position.copy(base); this.group.add(bh.group); bh.set(r, 1);
      this.holes.push({ s: bh, base, r });
      bh.group.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { this.geos.push(m.geometry); this.mats.push(m.material as THREE.Material); } });
    }
  }

  private buildTemple() {
    const { ax } = this.o, t = this.temple;
    const stone = new THREE.MeshStandardMaterial({ color: 0x241012, emissive: 0x4a0808, emissiveIntensity: 0.55, flatShading: true, roughness: 0.8, metalness: 0.1 });
    const boneM = new THREE.MeshStandardMaterial({ color: 0xcfc3ae, emissive: 0x401810, emissiveIntensity: 0.45, flatShading: true, roughness: 0.7 });
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const ember = new THREE.MeshBasicMaterial({ color: C(0xff3010).multiplyScalar(2.4) });
    this.mats.push(stone, boneM, black, ember);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.geos.push(b.geometry); t.add(b); return b; };
    // plinth, hall, gate
    box(30, 0.8, 18, stone, 0, 0.4, 0); box(25, 0.8, 14.5, stone, 0, 1.2, 0); box(20, 0.8, 11, stone, 0, 2.0, 0);
    box(15, 6.4, 7.6, stone, 0, 5.6, -0.6);
    box(4.6, 4.8, 0.3, black, 0, 5.2, 3.35); box(5.2, 0.28, 0.4, ember, 0, 7.7, 3.4); box(0.28, 5.2, 0.4, ember, -2.5, 5.1, 3.4); box(0.28, 5.2, 0.4, ember, 2.5, 5.1, 3.4);
    for (const x of [-9, -6, -3.4, 3.4, 6, 9]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 7.6, 7), boneM); c.position.set(x, 6.2, 4.9); this.geos.push(c.geometry); t.add(c);
      box(1.5, 0.5, 1.5, stone, x, 2.6, 4.9); box(1.4, 0.5, 1.4, stone, x, 10.1, 4.9);
    }
    // three upswept roof tiers with horned eaves
    [[21, 11.5, 10.4], [16, 9, 12.6], [11, 6.4, 14.6]].forEach(([w, d, y], i) => {
      box(w, 0.7, d, stone, 0, y, -0.4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.8 - i * 0.5, 4), boneM); h.position.set(sx * w / 2, y + 1.0, sz * d / 2 - 0.4); h.rotation.set(sz * 0.7, 0, -sx * 0.7); this.geos.push(h.geometry); t.add(h);
      }
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 5.4, 5), boneM); spire.position.set(0, 18.3, -0.4); this.geos.push(spire.geometry); t.add(spire);
    // colossal skull above the gate, ember eyes
    const { bone, dark } = skullGeometries(); this.geos.push(bone, dark);
    const mk = (n: number) => ({ b: new THREE.InstancedMesh(bone, boneM, n), d: new THREE.InstancedMesh(dark, black, n) });
    const big = mk(1); const m4 = new THREE.Matrix4();
    m4.compose(V(0, 9.4, 3.9), new THREE.Quaternion(), V(2.4, 2.4, 2.4)); big.b.setMatrixAt(0, m4); big.d.setMatrixAt(0, m4);
    t.add(big.b, big.d);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), ember); e.position.set(sx * 0.96, 9.3, 6.4); this.geos.push(e.geometry); t.add(e); }
    // skull heaps and garlands
    const N = 84, sk = mk(N), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < N; i++) {
      const row = i < 40 ? 0 : i < 64 ? 1 : 2; let p: THREE.Vector3;
      if (row === 0) { const side = i % 2 ? 1 : -1, k = (i >> 1); p = V(side * (11 + (k % 5) * 1.2 + Math.random() * 0.6), 2.6 + Math.floor(k / 5) * 0.9, 3 + ((k * 7) % 5) * 1.0); }
      else if (row === 1) p = V(-10.5 + (i - 40) * 0.9, 1.5, 7.4 + Math.random() * 0.6);
      else p = V(-9 + (i - 64) * 0.95, 9.4, 6.0);
      const s = 0.5 + Math.random() * 0.3; e.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.3); q.setFromEuler(e);
      m4.compose(p, q, V(s, s, s)); sk.b.setMatrixAt(i, m4); sk.d.setMatrixAt(i, m4);
    }
    t.add(sk.b, sk.d); this.mats.push();
    // rib-bone gateway corridor
    const rib = new THREE.TorusGeometry(5.6, 0.2, 5, 16, Math.PI); this.geos.push(rib);
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(rib, boneM); r.position.set(0, 0.2, 10.5 + i * 3.8); r.scale.setScalar(1 - i * 0.04); t.add(r); }
    // braziers with volumetric fire
    for (const [x, z, s] of [[-4.5, 9.2, 1], [4.5, 9.2, 1], [-12.5, 8.6, 1.25], [12.5, 8.6, 1.25]] as const) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * s, 0.55 * s, 1.1 * s, 8), stone); bowl.position.set(x, 3.0, z); this.geos.push(bowl.geometry); t.add(bowl);
      const f = new FireVolume(this.g, { mode: 0, scale: V(2.2 * s, 5.2 * s, 2.2 * s), mid: 0xff3a10, hot: 0xffd8a0, soot: 1.2 });
      f.mesh.position.set(x, 3.6 + 2.6 * s, z); t.add(f.mesh); this.fires.push(f); this.mats.push(f.mat); this.geos.push(f.mesh.geometry);
    }
    // temple stands behind Sukana, gate facing the target
    const at = V().addScaledVector(ax, 38);
    t.position.copy(at); t.rotation.y = Math.atan2(-ax.x, -ax.z);
    this.group.add(t);
  }

  hideArena(on: boolean) {
    const a = this.g.combatArena?.group; if (!a) return;
    if (on && !this.arenaHidden) { this.arenaWas = a.visible; a.visible = false; this.arenaHidden = true; }
    else if (!on && this.arenaHidden) { a.visible = this.arenaWas; this.arenaHidden = false; }
  }
  setShadows(pts: THREE.Vector3[]) {
    const arr = this.floorU.uShadow.value as THREE.Vector3[];
    for (let i = 0; i < 3; i++) { const p = pts[i]; if (p) arr[i].set(p.x, p.z, 1.6 - Math.min(0.9, p.y * 0.18)); else arr[i].set(0, 0, 0); }
  }
  set shardK(k: number) { this.uShared.uK.value = k; }

  update(dt: number, time: number) {
    this.domeU.uBreak.value = this.floorU.uBreak.value = this.brk;
    this.domeU.uPulse.value = this.floorU.uPulse.value = this.pulse;
    this.domeU.uDim.value = this.floorU.uDim.value = this.dim;
    (this.domeU.uRev.value as THREE.Vector2).set(this.rev.c, this.rev.b);
    (this.floorU.uRev.value as THREE.Vector2).set(this.rev.c, this.rev.b);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    this.crystalData.forEach((c, i) => {
      e.set(time * c.sp * 0.4, time * c.sp, c.ph); q.setFromEuler(e);
      m.compose(V(c.p.x, c.p.y + Math.sin(time * c.sp + c.ph) * 0.8, c.p.z), q, V(c.s, c.s, c.s)); this.crystals.setMatrixAt(i, m);
    });
    this.crystals.instanceMatrix.needsUpdate = true;
    for (const h of this.holes) { h.s.set(h.r * (0.97 + 0.05 * Math.sin(time * 2 + h.r)), this.dim); h.s.group.position.y = h.base.y + Math.sin(time * 0.7 + h.r) * 0.6; }
    for (const f of this.fires) f.intensity = (0.85 + 0.15 * Math.sin(time * 9 + f.mesh.position.x)) * this.rev.b * this.dim;
    void dt;
  }

  dispose() {
    this.hideArena(false);
    this.g.scene.remove(this.group);
    for (const x of new Set(this.geos)) x.dispose();
    for (const x of new Set(this.mats)) x.dispose();
    this.crystals.dispose();
    this.group.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && m !== this.crystals) m.dispose(); });
  }
}
