import * as THREE from 'three';
import type { Game } from '../../game';
import type { Player } from '../../player';
import type { ArtVFX } from '../vfx';
import { P_EMBER } from '../../fx';
import { MAGMA_VS, MAGMA_FS, GROUND_FS, GROUND_VS, SMOKE_VS, SMOKE_FS } from './shaders';
import { fistGeometry, rockGeometry, dropGeometry } from './magmaGeo';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const Z = new THREE.Vector3(0, 0, 1);
const G = 27;                       // heavy gravity: magma is not water
const smooth = THREE.MathUtils.smoothstep;

export interface MagmaMatOpt { liquid?: boolean; instanced?: boolean; climb?: boolean; heat?: number; wobble?: number; sag?: number; scale?: number; side?: THREE.Side }
function magmaMat(g: Game, o: MagmaMatOpt = {}) {
  const defines: Record<string, string> = {};
  if (o.instanced) defines.MAG_INST = '1';
  if (o.climb) defines.MAG_CLIMB = '1';
  if (o.liquid) defines.MAG_LIQUID = '1';
  return new THREE.ShaderMaterial({
    defines, vertexShader: MAGMA_VS, fragmentShader: MAGMA_FS, fog: false, side: o.side ?? THREE.FrontSide,
    uniforms: {
      uTime: g.fx.timeU, uWobble: { value: o.wobble ?? 0.08 }, uSag: { value: o.sag ?? 0 }, uSeed: { value: Math.random() * 20 }, uHeat: { value: o.heat ?? 1 },
      uScale: { value: o.scale ?? 2.4 }, uClimb: { value: 1 }, uClimbLen: { value: 4 }, uFade: { value: 1 },
    },
  });
}

// ------------------------------------------------------------------ instanced ballistic matter
/** Droplets (stretch along velocity, splat on contact), basalt rocks (tumble, bounce, settle) and ground splats. */
class Matter {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  private px: Float32Array; private py: Float32Array; private pz: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private ax: Float32Array; private ay: Float32Array; private az: Float32Array;     // rock angles / splat yaw
  private wx: Float32Array; private wy: Float32Array; private wz: Float32Array;     // spin
  private size: Float32Array; private age: Float32Array; private life: Float32Array; private heat0: Float32Array; private seed: Float32Array;
  private homing: Uint8Array;
  private heat: THREE.InstancedBufferAttribute;
  home: { p: THREE.Vector3; r: number; accel: number; onAbsorb?: () => void } | null = null;
  onGround?: (x: number, z: number, size: number, heat: number, speed: number) => void;
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private pv = new THREE.Vector3(); private sv = new THREE.Vector3(); private e = new THREE.Euler(); private d = new THREE.Vector3();
  constructor(g: Game, geo: THREE.BufferGeometry, readonly kind: 0 | 1 | 2, readonly max: number, scale: number, wobble: number) {
    const mat = magmaMat(g, { instanced: true, scale, wobble, sag: 0, liquid: kind !== 1 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); this.heat.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aMag', this.heat);
    const f = () => new Float32Array(max);
    this.px = f(); this.py = f(); this.pz = f(); this.vx = f(); this.vy = f(); this.vz = f(); this.ax = f(); this.ay = f(); this.az = f();
    this.wx = f(); this.wy = f(); this.wz = f(); this.size = f(); this.age = f(); this.life = f(); this.heat0 = f(); this.seed = f(); this.homing = new Uint8Array(max);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, heat: number, homing = false) {
    let i = this.n;
    if (i >= this.max) i = Math.floor(Math.random() * this.max);        // overwrite: never allocate, never overflow
    else this.n++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.size[i] = size; this.age[i] = 0; this.life[i] = life; this.heat0[i] = heat; this.seed[i] = Math.random() * 20; this.homing[i] = homing ? 1 : 0;
    this.ax[i] = Math.random() * 6.28; this.ay[i] = Math.random() * 6.28; this.az[i] = Math.random() * 6.28;
    this.wx[i] = rnd(-6, 6); this.wy[i] = rnd(-6, 6); this.wz[i] = rnd(-6, 6);
    return i;
  }
  private kill(i: number) {
    const l = --this.n; if (i === l) return;
    for (const a of [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.ax, this.ay, this.az, this.wx, this.wy, this.wz, this.size, this.age, this.life, this.heat0, this.seed]) a[i] = a[l];
    this.homing[i] = this.homing[l];
  }
  clear() { this.n = 0; this.mesh.count = 0; }
  update(dt: number, floorY = 0) {
    const hv = this.heat.array as Float32Array;
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i] += dt;
      const a = this.age[i], life = this.life[i];
      if (a >= life) { this.kill(i); continue; }
      const sz = this.size[i];
      if (this.kind === 0) {
        if (this.homing[i] && this.home) {
          const h = this.home; this.d.set(h.p.x - this.px[i], h.p.y - this.py[i], h.p.z - this.pz[i]); const dist = this.d.length();
          if (dist < h.r) { h.onAbsorb?.(); this.kill(i); continue; }
          this.d.multiplyScalar(1 / dist);
          const k = Math.exp(-1.6 * dt);
          this.vx[i] = this.vx[i] * k + this.d.x * h.accel * dt; this.vy[i] = this.vy[i] * k + this.d.y * h.accel * dt; this.vz[i] = this.vz[i] * k + this.d.z * h.accel * dt;
        } else {
          this.vy[i] -= G * dt; const k = Math.exp(-0.18 * dt); this.vx[i] *= k; this.vz[i] *= k;
        }
        this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
        if (!this.homing[i] && this.py[i] <= floorY + sz * 0.5 && this.vy[i] < 0) {
          const sp = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
          this.onGround?.(this.px[i], this.pz[i], sz, this.heat0[i] * (1 - 0.75 * a / life), sp);
          this.kill(i); continue;
        }
        const sp = Math.hypot(this.vx[i], this.vy[i], this.vz[i]);
        const stretch = 1 + Math.min(2.6, sp * 0.085);
        this.d.set(this.vx[i], this.vy[i], this.vz[i]).multiplyScalar(1 / Math.max(0.001, sp));
        this.q.setFromUnitVectors(Z, this.d);
        const fade = 1 - smooth(a, life - 0.35, life);
        const s = sz * fade, w = s / Math.sqrt(stretch);
        this.m4.compose(this.pv.set(this.px[i], this.py[i], this.pz[i]), this.q, this.sv.set(w, w, s * stretch));
        hv[i * 2] = this.heat0[i] * (1 - 0.75 * a / life) * (this.homing[i] ? 1.15 : 1);
      } else if (this.kind === 1) {
        this.vy[i] -= G * 0.9 * dt;
        this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
        this.ax[i] += this.wx[i] * dt; this.ay[i] += this.wy[i] * dt; this.az[i] += this.wz[i] * dt;
        const rest = floorY + sz * 0.42;
        if (this.py[i] <= rest) {
          this.py[i] = rest;
          if (this.vy[i] < -3.5) { this.vy[i] *= -0.32; this.vx[i] *= 0.62; this.vz[i] *= 0.62; this.wx[i] *= 0.6; this.wy[i] *= 0.6; this.wz[i] *= 0.6; this.onGround?.(this.px[i], this.pz[i], sz * 0.35, 0.5, 8); }
          else { this.vy[i] = 0; this.vx[i] *= 0.9; this.vz[i] *= 0.9; this.wx[i] *= 0.8; this.wy[i] *= 0.8; this.wz[i] *= 0.8; }
        }
        const sink = smooth(a, life - 0.9, life);
        const s = sz * (1 - sink * 0.6);
        this.q.setFromEuler(this.e.set(this.ax[i], this.ay[i], this.az[i]));
        this.m4.compose(this.pv.set(this.px[i], this.py[i] - sink * sz * 0.6, this.pz[i]), this.q, this.sv.set(s, s, s));
        hv[i * 2] = this.heat0[i] * Math.max(0.12, 1 - a * 0.55);
      } else {
        const grow = Math.min(1, a * 5);
        const fade = 1 - smooth(a, life - 0.8, life);
        const s = sz * (0.35 + 0.65 * grow) * (0.2 + 0.8 * fade);
        this.q.setFromAxisAngle(this.d.set(0, 1, 0), this.ay[i]);
        this.m4.compose(this.pv.set(this.px[i], floorY + 0.03, this.pz[i]), this.q, this.sv.set(s, s * 0.14, s));
        hv[i * 2] = this.heat0[i] * Math.max(0, 1 - a / life * 0.9);
      }
      hv[i * 2 + 1] = this.seed[i];
      this.mesh.setMatrixAt(i, this.m4);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.heat.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ opaque cut-out smoke
class Smoke {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  private px: Float32Array; private py: Float32Array; private pz: Float32Array; private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private age: Float32Array; private life: Float32Array; private seed: Float32Array; private size0: Float32Array; private grow: Float32Array; private glow0: Float32Array; private spin: Float32Array; private spinV: Float32Array; private cap: Float32Array;
  private aS: THREE.InstancedBufferAttribute; private aG: THREE.InstancedBufferAttribute;
  readonly glowPos = new THREE.Vector3(); glowK = 0;
  constructor(g: Game, readonly max: number) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.aS = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aG = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.aS.setUsage(THREE.DynamicDrawUsage); this.aG.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aS', this.aS); geo.setAttribute('aG', this.aG);
    const mat = new THREE.ShaderMaterial({ vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, side: THREE.DoubleSide, fog: false, uniforms: { uTime: g.fx.timeU, uGlowPos: { value: this.glowPos }, uGlowK: { value: 0 } } });
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false;
    const f = () => new Float32Array(max);
    this.px = f(); this.py = f(); this.pz = f(); this.vx = f(); this.vy = f(); this.vz = f(); this.age = f(); this.life = f(); this.seed = f(); this.size0 = f(); this.grow = f(); this.glow0 = f(); this.spin = f(); this.spinV = f(); this.cap = f();
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, grow: number, glow: number, capY = 0) {
    let i = this.n; if (i >= this.max) i = Math.floor(Math.random() * this.max); else this.n++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.age[i] = 0; this.life[i] = life; this.seed[i] = Math.random();
    this.size0[i] = size; this.grow[i] = grow; this.glow0[i] = glow; this.spin[i] = Math.random() * 6.28; this.spinV[i] = rnd(-0.5, 0.5); this.cap[i] = capY;
  }
  private kill(i: number) {
    const l = --this.n; if (i === l) return;
    for (const a of [this.px, this.py, this.pz, this.vx, this.vy, this.vz, this.age, this.life, this.seed, this.size0, this.grow, this.glow0, this.spin, this.spinV, this.cap]) a[i] = a[l];
  }
  clear() { this.n = 0; this.mesh.count = 0; }
  update(dt: number, axis: THREE.Vector3, hurry = 1) {
    const m = this.mesh.instanceMatrix.array as Float32Array, s4 = this.aS.array as Float32Array, g1 = this.aG.array as Float32Array;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uGlowK.value = this.glowK;
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i] += dt * hurry;
      const a = this.age[i] / this.life[i];
      if (a >= 1) { this.kill(i); continue; }
      const sd = this.seed[i];
      const drag = Math.exp(-0.55 * dt);
      this.vx[i] *= drag; this.vz[i] *= drag; this.vy[i] *= Math.exp(-0.35 * dt);
      this.vx[i] += Math.sin(this.age[i] * 1.6 + sd * 40) * dt * 1.8; this.vz[i] += Math.cos(this.age[i] * 1.3 + sd * 30) * dt * 1.8;
      this.vy[i] += dt * 1.2;                                       // buoyancy
      if (this.cap[i] > 0 && this.py[i] > this.cap[i]) {           // mushroom: rising column flattens and rolls outward
        const dx = this.px[i] - axis.x, dz = this.pz[i] - axis.z, d = Math.hypot(dx, dz) + 0.01;
        const k = Math.min(1, (this.py[i] - this.cap[i]) * 0.25 + 0.3);
        this.vx[i] += dx / d * dt * 7 * k; this.vz[i] += dz / d * dt * 7 * k; this.vy[i] *= Math.exp(-1.6 * dt);
      }
      this.px[i] += this.vx[i] * dt * hurry; this.py[i] += this.vy[i] * dt * hurry; this.pz[i] += this.vz[i] * dt * hurry;
      this.spin[i] += this.spinV[i] * dt;
      const size = this.size0[i] * (1 + this.grow[i] * Math.pow(a, 0.6)) * Math.min(1, this.age[i] * 6 + 0.25);
      const o = i * 16;
      m[o] = 1; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = 1; m[o + 11] = 0;
      m[o + 12] = this.px[i]; m[o + 13] = this.py[i]; m[o + 14] = this.pz[i]; m[o + 15] = 1;
      s4[i * 4] = a; s4[i * 4 + 1] = sd; s4[i * 4 + 2] = size; s4[i * 4 + 3] = this.spin[i];
      g1[i] = this.glow0[i];
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.aS.needsUpdate = true; this.aG.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ molten ground
interface Ground { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; age: number; life: number; growT: number; R: number; inner: number; heat: number }

export interface MagmaFist { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; stalk: number; len: number; set heat(v: number); set climb(v: number); set fade(v: number) }

type Task = { until: number; fn: (dt: number, tl: number) => void; start: number; done?: () => void };

/**
 * One live Đại Phun Hỏa. Owns every magma object of the take (fists, droplets, rocks, splats, smoke, molten ground),
 * steps them from the engine's FX clock (so hit-stop and slow-motion apply) and tears them down on K.O. / round reset.
 */
export class MagmaStage {
  readonly root = new THREE.Group();
  readonly drops: Matter; readonly rocks: Matter; readonly splats: Matter; readonly smoke: Smoke;
  readonly q: number;
  t = 0;
  retiring = 0; retireT = 1.1; dead = false;
  private grounds: Ground[] = [];
  private tasks: Task[] = [];
  private fists: MagmaFist[] = [];
  private fistGeos = new Map<number, THREE.BufferGeometry>();
  private axis = new THREE.Vector3();
  private lightT = 0; private trailT = 0;
  sleeve: { fist: MagmaFist; on: boolean; scale: number } | null = null;
  private hv = new THREE.Vector3(); private ev = new THREE.Vector3(); private dv = new THREE.Vector3(); private qq = new THREE.Quaternion();

  constructor(readonly g: Game, readonly caster: Player, vfx: ArtVFX) {
    this.q = g.post.cinematic ? 1 : 0.5;
    this.drops = new Matter(g, dropGeometry(), 0, Math.round(300 * this.q), 1.7, 0.1);
    this.rocks = new Matter(g, rockGeometry(), 1, Math.round(90 * this.q), 1.9, 0.0);
    this.splats = new Matter(g, dropGeometry(), 2, Math.round(110 * this.q), 1.4, 0.0);
    this.smoke = new Smoke(g, Math.round(300 * this.q));
    this.root.add(this.splats.mesh, this.rocks.mesh, this.drops.mesh, this.smoke.mesh);
    this.drops.onGround = (x, z, size, heat, speed) => this.landDrop(x, z, size, heat, speed);
    this.rocks.onGround = (x, z, size, heat) => { if (Math.random() < 0.5) g.fx.dust.spawn(x, 0.2, z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(0.6, 1.2), size * 0.9 + 0.2, 0x3a2e2c, -0.3, 1.2); void heat; };
    this.root.name = 'art-akaikai-magma';
    vfx.attach(this.root, 90, (_k, dt) => this.update(dt));
    this.root.userData.noGhost = true;
  }

  // -------------------------------------------------- props
  fist(o: { stalk?: number; scale?: number; heat?: number; climb?: boolean; wobble?: number; sag?: number } = {}): MagmaFist {
    const stalk = o.stalk ?? 3;
    let geo = this.fistGeos.get(stalk); if (!geo) { geo = fistGeometry(stalk); this.fistGeos.set(stalk, geo); }
    const mat = magmaMat(this.g, { climb: o.climb, heat: o.heat ?? 1, wobble: o.wobble ?? 0.07, sag: o.sag ?? 0, scale: 2.3 });
    mat.uniforms.uClimbLen.value = geo.userData.stalkLen as number;
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.scale.setScalar(o.scale ?? 1); mesh.castShadow = false;
    this.root.add(mesh);
    const f: MagmaFist = {
      mesh, mat, stalk, len: geo.userData.stalkLen as number,
      set heat(v: number) { mat.uniforms.uHeat.value = v; }, set climb(v: number) { mat.uniforms.uClimb.value = v; }, set fade(v: number) { mat.uniforms.uFade.value = v; },
    } as MagmaFist;
    this.fists.push(f);
    return f;
  }
  removeFist(f: MagmaFist) { f.mesh.removeFromParent(); f.mat.dispose(); const k = this.fists.indexOf(f); if (k >= 0) this.fists.splice(k, 1); }

  /** big molten sleeve that follows Akaikai's right fist: the "arm turns to magma" read */
  startSleeve(scale: number) {
    const f = this.fist({ stalk: 3, scale, heat: 0.9, climb: true, wobble: 0.05, sag: 0.25 });
    f.climb = 0; this.sleeve = { fist: f, on: true, scale };
  }
  private followSleeve() {
    const s = this.sleeve; if (!s) return;
    const j = this.caster.m.rig.j;
    const hand = j.handR.getWorldPosition(this.hv), elbow = j.elbowR.getWorldPosition(this.ev);
    this.dv.copy(hand).sub(elbow); if (this.dv.lengthSq() < 1e-5) return; this.dv.normalize();
    const as = j.armR.scale.x;
    s.fist.mesh.position.copy(hand).addScaledVector(this.dv, 0.18 * s.scale * as);
    this.qq.setFromUnitVectors(Z, this.dv); s.fist.mesh.quaternion.copy(this.qq);
    s.fist.mesh.scale.setScalar(s.scale * as * 0.5);
    s.fist.mesh.visible = s.on;
  }
  handPos(out = new THREE.Vector3()) { return this.caster.m.rig.j.handR.getWorldPosition(out); }

  // -------------------------------------------------- ground
  ground(x: number, z: number, R: number, inner: number, life: number, growT = 0.5, heat = 1, tint = true) {
    if (this.grounds.length >= 5) this.removeGround(this.grounds[0]);
    const size = R * 2.6;
    const mat = new THREE.ShaderMaterial({
      vertexShader: GROUND_VS, fragmentShader: GROUND_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false,
      uniforms: { uTime: this.g.fx.timeU, uR: { value: 0.01 }, uInner: { value: 0.01 }, uSize: { value: size }, uSeed: { value: Math.random() * 30 }, uA: { value: 1 }, uHeat: { value: heat } },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.random() * 6; mesh.position.set(x, 0.05 + this.grounds.length * 0.004, z); mesh.scale.setScalar(size); mesh.renderOrder = 3;
    this.root.add(mesh);
    const gr = { mesh, mat, age: 0, life, growT, R, inner, heat }; this.grounds.push(gr);
    if (tint) this.g.world.tint(x, z, R * 1.1, 0x120806, 1, 0.02);
    return gr;
  }
  private removeGround(gr: Ground) { gr.mesh.removeFromParent(); gr.mesh.geometry.dispose(); gr.mat.dispose(); const k = this.grounds.indexOf(gr); if (k >= 0) this.grounds.splice(k, 1); }

  // -------------------------------------------------- matter emitters
  /** viscous drop that lands as a splat; heavy ones throw two short children */
  private landDrop(x: number, z: number, size: number, heat: number, speed: number) {
    if (size > 0.1) this.splats.add(x, 0, z, 0, 0, 0, size * rnd(1.6, 2.4) * Math.min(1.6, 0.8 + speed * 0.03), rnd(2.4, 4.2), Math.max(0.35, heat));
    if (size > 0.24 && speed > 6) for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28), s = rnd(2, 5); this.drops.add(x, size * 0.8, z, Math.cos(a) * s, rnd(3, 7), Math.sin(a) * s, size * rnd(0.3, 0.5), rnd(0.7, 1.2), heat); }
    if (size > 0.2 && Math.random() < 0.5) this.g.fx.glow.spawn(x, 0.2, z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(0.4, 0.8), 0.07, 0xffa030, 10, 0.5, { kind: P_EMBER, hdr: 2.4, heat: 0.7 });
  }
  /** cone / sphere spray of drops that keep their inertia */
  spray(p: THREE.Vector3, n: number, dir: THREE.Vector3 | null, spread: number, v0: number, v1: number, s0: number, s1: number, heat = 1, inherit?: THREE.Vector3) {
    n = Math.round(n * this.q);
    const d = (dir ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
    const a = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), b = new THREE.Vector3().crossVectors(d, a);
    for (let i = 0; i < n; i++) {
      const c = spread * Math.sqrt(Math.random()), r = rnd(0, 6.283), sp = rnd(v0, v1);
      const vx = (d.x * Math.cos(c) + a.x * Math.sin(c) * Math.cos(r) + b.x * Math.sin(c) * Math.sin(r)) * sp + (inherit?.x ?? 0);
      const vy = (d.y * Math.cos(c) + a.y * Math.sin(c) * Math.cos(r) + b.y * Math.sin(c) * Math.sin(r)) * sp + (inherit?.y ?? 0);
      const vz = (d.z * Math.cos(c) + a.z * Math.sin(c) * Math.cos(r) + b.z * Math.sin(c) * Math.sin(r)) * sp + (inherit?.z ?? 0);
      const k = Math.pow(Math.random(), 2.2);
      this.drops.add(p.x + rnd(-0.2, 0.2), p.y + rnd(-0.2, 0.2), p.z + rnd(-0.2, 0.2), vx, vy, vz, s0 + (s1 - s0) * k, rnd(1.2, 2.4), heat * rnd(0.85, 1.15));
    }
  }
  /** molten crown: a sheet of drops thrown outward in a ring, taller on the near side of the swirl */
  crown(p: THREE.Vector3, R: number, n: number, up = 1) {
    n = Math.round(n * this.q);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd(-0.06, 0.06), s = rnd(R * 1.2, R * 3.2), k = Math.pow(Math.random(), 1.8);
      this.drops.add(p.x + Math.cos(a) * R * 0.25, p.y + 0.2, p.z + Math.sin(a) * R * 0.25, Math.cos(a) * s - Math.sin(a) * 2.2, rnd(8, 20) * up * (0.6 + 0.6 * Math.random()), Math.sin(a) * s + Math.cos(a) * 2.2, 0.16 + 0.5 * k, rnd(1.4, 2.6), 1.15);
    }
  }
  rockBurst(p: THREE.Vector3, n: number, v0: number, v1: number, s0: number, s1: number, up = 1, heat = 1) {
    n = Math.round(n * this.q);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), sp = rnd(v0, v1), k = Math.pow(Math.random(), 2);
      this.rocks.add(p.x, p.y + 0.3, p.z, Math.cos(a) * sp, rnd(8, 24) * up, Math.sin(a) * sp, s0 + (s1 - s0) * k, rnd(4.2, 6.8), heat);
    }
  }
  puff(p: THREE.Vector3, vx: number, vy: number, vz: number, size: number, life: number, grow: number, glow: number, capY = 0) { this.smoke.add(p.x, p.y, p.z, vx, vy, vz, size, life, grow, glow, capY); }
  /** dense column: dark billowing puffs, lit from below by the vent; mushroom cap when `cap` > 0 */
  plume(p: THREE.Vector3, dur: number, rate: number, r: number, vy: number, cap = 0, glow = 0.9) {
    this.axis.copy(p);
    this.task(dur, (dt) => {
      const n = rate * dt * this.q, c = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
      for (let i = 0; i < c; i++) {
        const a = rnd(0, 6.28), rr = r * Math.sqrt(Math.random());
        this.puff(this.hv.set(p.x + Math.cos(a) * rr, p.y + rnd(0.2, 1.4), p.z + Math.sin(a) * rr), Math.cos(a) * rnd(0.4, 2.4), vy * rnd(0.7, 1.15), Math.sin(a) * rnd(0.4, 2.4), r * rnd(0.8, 1.5), rnd(3.6, 5.6), rnd(1.4, 2.4), glow, cap);
      }
    });
  }

  // -------------------------------------------------- time
  task(dur: number, fn: (dt: number, tl: number) => void, done?: () => void) { this.tasks.push({ until: this.t + dur, start: this.t, fn, done }); }
  /** heat shimmer / light that follows a point; call every frame while visible */
  haze(key: string, p: THREE.Vector3, r: number, str: number) { this.g.post.warpKey('mz-' + key, p, 1, r, str, 0.14); }
  glow(p: THREE.Vector3, peak = 22, dist = 16) { this.g.fx.light(p, 0xff6a1a, peak, 0.22, dist); }

  /** stop emitting and let everything cool away quickly (K.O., whiff, outro) */
  retire(sec = 1.1) {
    if (this.retiring > 0) return;
    this.retiring = 0.0001; this.retireT = sec;
    this.tasks.length = 0;
    const c = this.caster as unknown as { artMolten?: number; artArm?: number };
    if (c.artMolten !== undefined) { c.artMolten = 0; c.artArm = 0; }
  }

  /** Fist meshes share cast-local geometry, including meshes already taken off stage. */
  dispose() {
    this.retire(); this.dead = true;
    for (const f of [...this.fists]) this.removeFist(f);
    this.fistGeos.forEach(geo => geo.dispose()); this.fistGeos.clear();
    this.g.fx.expireTimed(this.root);
  }

  private update(dt: number) {
    if (this.dead) return;
    this.t += dt;
    let fadeK = 1;
    if (this.retiring > 0) {
      this.retiring += dt; fadeK = Math.max(0, 1 - this.retiring / this.retireT);
      for (const f of this.fists) f.fade = Math.min(1, fadeK * 1.4);
      if (this.sleeve) this.sleeve.fist.mesh.visible = this.sleeve.on && fadeK > 0.05;
      if (fadeK <= 0) { this.dispose(); return; }
    }
    for (let i = this.tasks.length - 1; i >= 0; i--) {
      const k = this.tasks[i];
      if (this.t >= k.until) { k.fn(dt, k.until - k.start); k.done?.(); this.tasks.splice(i, 1); continue; }
      k.fn(dt, this.t - k.start);
    }
    this.followSleeve();
    // grounds
    for (const gr of [...this.grounds]) {
      gr.age += dt;
      const u = Math.min(1, gr.age / gr.growT), e = 1 - Math.pow(1 - u, 3);
      gr.mat.uniforms.uR.value = gr.R * Math.max(0.02, e);
      gr.mat.uniforms.uInner.value = gr.inner * Math.max(0.02, e) * (0.9 + 0.1 * Math.sin(gr.age * 3));
      const cool = smooth(gr.age, gr.life * 0.35, gr.life);
      gr.mat.uniforms.uHeat.value = gr.heat * (1 - 0.6 * cool) * (0.92 + 0.08 * Math.sin(gr.age * 9));
      gr.mat.uniforms.uA.value = Math.min(1, fadeK) * (1 - smooth(gr.age, gr.life - 1.4, gr.life));
      if (gr.age >= gr.life) { this.removeGround(gr); continue; }
      if (dt > 0 && this.retiring === 0 && Math.random() < dt * (3 + gr.inner * 2.4)) {         // bubbles popping
        const a = rnd(0, 6.28), rr = gr.inner * Math.sqrt(Math.random()) * 0.9, px = gr.mesh.position.x + Math.cos(a) * rr, pz = gr.mesh.position.z + Math.sin(a) * rr;
        this.drops.add(px, 0.15, pz, rnd(-1.2, 1.2), rnd(5, 10), rnd(-1.2, 1.2), rnd(0.1, 0.22), rnd(0.7, 1.1), 1.1);
        if (Math.random() < 0.4) this.puff(this.hv.set(px, 0.4, pz), rnd(-0.3, 0.3), rnd(1.2, 2.4), rnd(-0.3, 0.3), rnd(0.8, 1.5), rnd(2, 3.2), 1.6, 0.8);
      }
    }
    // rock trails: hot ones leave embers and a thin smoke thread
    this.trailT -= dt;
    if (this.trailT <= 0 && this.rocks.n > 0 && dt > 0 && this.retiring === 0) {
      this.trailT = 0.04;
      const i = Math.floor(Math.random() * this.rocks.n); void i;
    }
    this.drops.update(dt); this.rocks.update(dt); this.splats.update(dt);
    this.smoke.update(dt, this.axis, 1 + (this.retiring > 0 ? 1.8 : 0));
    this.smoke.glowK = fadeK * this.smoke.glowK;
    if (dt > 0 && this.retiring === 0) { this.lightT -= dt; if (this.lightT <= 0) { this.lightT = 0.25; if (this.smoke.glowK > 0.05) this.glow(this.smoke.glowPos.clone().setY(2.5), 18 * this.smoke.glowK + 6, 22); } }
  }
}
