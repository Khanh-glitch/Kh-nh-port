import * as THREE from 'three';
import type { Game } from '../game';
import { hdr, rnd, P_STREAK, P_EMBER } from '../fx';
import { audio } from '../audio';

// =====================================================================================
//  GUN FX — firearm feedback for Kastel: muzzle flash + smoke, physical brass that tumbles and bounces on
//  the floor, additive tracers drawn from a mesh pool, and impact sprays that read the surface that was hit.
// =====================================================================================

const N_CASE = 48;
const TRACER_GEO = new THREE.BoxGeometry(1, 1, 1);

export class GunFx {
  private cases: THREE.InstancedMesh;
  private cp = new Float32Array(N_CASE * 3); private cv = new Float32Array(N_CASE * 3); private cr = new Float32Array(N_CASE * 3);
  private cl = new Float32Array(N_CASE); private cs = new Float32Array(N_CASE * 3); private ci = 0;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private sc = new THREE.Vector3(); private ps = new THREE.Vector3();
  private pool: THREE.Mesh[] = [];
  private col = new THREE.Color();

  constructor(private g: Game) {
    this.cases = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ color: 0xffffff }), N_CASE);
    this.cases.frustumCulled = false;
    this.cases.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < N_CASE; i++) { this.cases.setMatrixAt(i, z); this.cases.setColorAt(i, this.col.set(0xd9a441)); }
    g.scene.add(this.cases);
  }

  /** brass: kicked out to the right and slightly up, spins, clinks on the floor */
  eject(at: THREE.Vector3, right: THREE.Vector3, shell: boolean) {
    const k = this.ci, j = k * 3; this.ci = (this.ci + 1) % N_CASE;
    this.cp[j] = at.x; this.cp[j + 1] = at.y; this.cp[j + 2] = at.z;
    const sp = rnd(2.2, 3.8);
    this.cv[j] = right.x * sp + rnd(-0.5, 0.5); this.cv[j + 1] = rnd(2.2, 4.2); this.cv[j + 2] = right.z * sp + rnd(-0.5, 0.5);
    this.cr[j] = rnd(0, 6); this.cr[j + 1] = rnd(0, 6); this.cr[j + 2] = rnd(0, 6);
    this.cl[k] = 2.2; this.cs[j] = shell ? 0.06 : 0.035; this.cs[j + 1] = shell ? 0.06 : 0.035; this.cs[j + 2] = shell ? 0.14 : 0.09;
    this.cases.setColorAt(k, this.col.set(shell ? 0xc23a22 : 0xd9a441));
    if (this.cases.instanceColor) this.cases.instanceColor.needsUpdate = true;
  }

  update(dt: number, floor: (p: THREE.Vector3) => number) {
    let any = false;
    for (let k = 0; k < N_CASE; k++) {
      if (this.cl[k] <= 0) continue;
      const j = k * 3; any = true;
      this.cl[k] -= dt;
      this.cv[j + 1] -= 24 * dt;
      this.cp[j] += this.cv[j] * dt; this.cp[j + 1] += this.cv[j + 1] * dt; this.cp[j + 2] += this.cv[j + 2] * dt;
      this.ps.set(this.cp[j], this.cp[j + 1], this.cp[j + 2]);
      const fy = floor(this.ps) + 0.03;
      if (this.cp[j + 1] < fy) {
        this.cp[j + 1] = fy;
        if (Math.abs(this.cv[j + 1]) > 1.4) audio.casing();
        this.cv[j + 1] *= -0.38; this.cv[j] *= 0.55; this.cv[j + 2] *= 0.55;
        this.cr[j] += 1.7; this.cr[j + 2] += 1.1;
      }
      const spin = this.cl[k] > 0 && this.cp[j + 1] > fy + 0.02 ? 22 : 2;
      this.cr[j] += dt * spin; this.cr[j + 1] += dt * spin * 0.6;
      const fade = Math.min(1, this.cl[k] / 0.4), s = fade;
      this.e.set(this.cr[j], this.cr[j + 1], this.cr[j + 2]); this.q.setFromEuler(this.e);
      this.sc.set(this.cs[j] * s, this.cs[j + 1] * s, this.cs[j + 2] * s);
      this.m.compose(this.ps, this.q, this.sc); this.cases.setMatrixAt(k, this.m);
      if (this.cl[k] <= 0) this.cases.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0));
    }
    if (any) this.cases.instanceMatrix.needsUpdate = true;
  }
  clear() {
    this.cl.fill(0);
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < N_CASE; k++) this.cases.setMatrixAt(k, z);
    this.cases.instanceMatrix.needsUpdate = true;
  }

  // ---- tracers: pooled additive boxes ----
  tracer(col: number, w: number, len: number): THREE.Mesh {
    let m = this.pool.pop();
    if (!m) {
      m = new THREE.Mesh(TRACER_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.frustumCulled = false; this.g.scene.add(m);
    }
    (m.material as THREE.MeshBasicMaterial).color.copy(hdr(col, 3.2));
    m.scale.set(w, w, len); m.visible = true; return m;
  }
  release(m: THREE.Mesh) { m.visible = false; this.pool.push(m); }
  /** one-frame streak between two points (hitscan style effects) */
  streak(a: THREE.Vector3, b: THREE.Vector3, col: number, w = 0.05, life = 0.07) {
    const d = b.clone().sub(a), len = d.length(); if (len < 0.01) return;
    const m = new THREE.Mesh(TRACER_GEO, new THREE.MeshBasicMaterial({ color: hdr(col, 3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(w, w, len); m.lookAt(b);
    this.g.fx.addTimed(m, life, (k) => { (m.material as THREE.MeshBasicMaterial).opacity = k; m.scale.x = m.scale.y = w * (0.4 + k * 0.6); });
    this.g.fx.duelVisual(m, ['shot', col]);
  }

  // ---- muzzle ----
  muzzle(at: THREE.Vector3, dir: THREE.Vector3, kind: 'pistol' | 'rifle' | 'shotgun', col = 0xffc25a) {
    this.g.fx.duelMuzzle(at, dir, kind, col);
    const fx = this.g.fx, big = kind === 'shotgun' ? 1 : kind === 'rifle' ? 0.7 : 0.5;
    fx.star(at, col, 0.9 + big * 1.6, 0.05 + big * 0.03, kind === 'shotgun' ? 8 : 4, 0xffffff, Math.random() * 3);
    fx.light(at, col, 10 + big * 22, 0.09, 8);
    for (let i = 0; i < 3 + big * 5; i++) {
      const s = rnd(7, 14) * (0.6 + big);
      fx.glow.spawn(at.x, at.y, at.z, dir.x * s + rnd(-2, 2), dir.y * s + rnd(-1, 2), dir.z * s + rnd(-2, 2), rnd(0.08, 0.18), rnd(0.05, 0.1), i % 2 ? col : 0xfff2c8, 0, 2, { kind: P_STREAK, hdr: 2.6, heat: 1 });
    }
    fx.smoke(at.clone().addScaledVector(dir, 0.1), kind === 'shotgun' ? 3 : 1, 0x8a8a92, 0.8, 0.25);
  }

  // ---- impacts ----
  hitFlesh(at: THREE.Vector3, dir: THREE.Vector3, col: number) {
    const fx = this.g.fx;
    fx.sparks(at, 5, col, 7, 0.06); fx.star(at, 0xffffff, 1.0, 0.06, 4);
    for (let i = 0; i < 3; i++) fx.glow.spawn(at.x, at.y, at.z, dir.x * 5 + rnd(-3, 3), rnd(0, 3), dir.z * 5 + rnd(-3, 3), 0.25, 0.06, col, 10, 1, { kind: P_EMBER, hdr: 2.4 });
  }
  hitGround(at: THREE.Vector3, power: number, col = 0xffd98a) {
    const fx = this.g.fx;
    fx.sparks(at, 4 + power * 4, col, 6 + power * 4, 0.05); fx.dustPuff(at, 2 + Math.round(power * 3), 0x9a8a72, 0.5 + power * 0.4);
    fx.debris(at, 1 + Math.round(power * 3), 0x6b5a48);
    if (power > 0.6) { fx.ring(at, 0.9 + power, col, 0.2, 0.05); fx.scorch(at, 0.5 + power * 0.6, 0x2a2018); this.g.world.tint(at.x, at.z, 0.7 + power * 0.7, 0x1a1410, 0.5, 0.03); }
  }
}
