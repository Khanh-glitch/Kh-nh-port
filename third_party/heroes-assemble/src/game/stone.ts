import * as THREE from 'three';
import type { Game } from './game';
import type { Player, Target } from './player';
import type { Enemy } from './enemy';
import { burn, holdable, interruptForHold } from './fighterUtil';
import { P_EMBER, rnd } from './fx';
import { audio } from './audio';

/**
 * Mero Mero — the petrification system of Hanquin. Four *different* states live on the victim:
 *   MÊ MẨN   (charm ≥ 35)  : walking slowed ×0.78, pink pulse, floating hearts. Cheap, wears off by itself.
 *   SAY ĐẮM  (charm 100)   : entranced — held in place for a moment. ANY damage wakes it, and that blow lands +30 %.
 *   HÓA ĐÁ MỘT PHẦN (stone ≥ 40) : crystal spreads from the point of impact across skin → armour → weapon.
 *                            Slowed ×0.55 and cannot dodge. Hits crack it off (and hurt a little more).
 *   HÓA ĐÁ HOÀN TOÀN (stone 100) : a statue. Cannot act. A heavy blow shatters it into shards for burst damage.
 * Counterplay: dodging purges stone, leaving her aura lets it melt, any lock is followed by a few seconds
 * of resistance (gain ×0.25).
 */
export interface StoneState {
  charm: number; stone: number;
  holdT: number; holdMax: number; lockT: number; lockMax: number; immuneT: number;
  lastGain: number; lastHp: number; crack: number; fxT: number; cracked: number;
  origin: THREE.Vector3; caster: Player | null; aura: boolean; ramp: number; noShatter: boolean;
  u: { uStone: { value: number }; uOrigin: { value: THREE.Vector3 }; uRad: { value: number }; uCrack: { value: number }; uCharm: { value: number }; uTm: { value: number } };
  ownsFreeze: boolean;
  swapped: Map<THREE.Mesh, THREE.Material>;
}
export type StoneTier = 0 | 1 | 2 | 3 | 4;
export const STONE_LABEL: Record<StoneTier, string> = { 0: '', 1: 'MÊ MẨN', 2: 'SAY ĐẮM', 3: 'HÓA ĐÁ MỘT PHẦN', 4: 'HÓA ĐÁ HOÀN TOÀN' };

const PINK = 0xff5fb0, ROSE = 0xffb0d8, GREY = 0x8d8a92;
const _v = new THREE.Vector3(), _c = new THREE.Vector3();
const states = new WeakMap<Target, StoneState>();
export const peekStone = (t: Target) => states.get(t);
export const stoneTier = (t: Target): StoneTier => {
  const s = states.get(t); if (!s) return 0;
  return s.lockT > 0 ? 4 : s.stone >= 40 ? 3 : s.holdT > 0 ? 2 : s.charm >= 35 ? 1 : 0;
};
export const isStatue = (t: Target) => (states.get(t)?.lockT ?? 0) > 0;
export const stoneRatio = (t: Target) => { const s = states.get(t); return s ? Math.max(s.stone / 100, s.lockT > 0 ? 1 : 0) : 0; };

const GLSL_COMMON = /* glsl */`
uniform float uStone; uniform vec3 uOrigin; uniform float uRad; uniform float uCrack; uniform float uCharm; uniform float uTm;
varying vec3 vSW; vec3 gStoneEmit;
float sH(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float sN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(sH(i),sH(i+vec3(1,0,0)),f.x), mix(sH(i+vec3(0,1,0)),sH(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(sH(i+vec3(0,0,1)),sH(i+vec3(1,0,1)),f.x), mix(sH(i+vec3(0,1,1)),sH(i+vec3(1,1,1)),f.x), f.y), f.z); }`;
const GLSL_COLOR = /* glsl */`
{
  float d = distance(vSW, uOrigin);
  float n = sN(vSW*6.0)*0.55 + sN(vSW*15.0)*0.3;
  float front = uStone*(uRad+0.9) - d + (n-0.45)*1.1;
  float st = smoothstep(0.0, 0.22, front) * step(0.001, uStone);
  float edge = (1.0 - smoothstep(0.0, 0.42, abs(front-0.16))) * step(0.001, uStone) * (1.0 - step(0.995, uStone));
  float lum = dot(diffuseColor.rgb, vec3(0.299,0.587,0.114));
  vec3 slate = vec3(0.27,0.28,0.32), warm = vec3(0.60,0.56,0.53), marble = vec3(0.84,0.82,0.80);
  vec3 stoneCol = mix(slate, mix(warm, marble, smoothstep(0.42,0.78,lum)), smoothstep(0.1,0.42,lum));
  float grain = sN(vSW*40.0)*0.2 + sN(vSW*12.0)*0.12;
  stoneCol *= 0.74 + grain;
  float vein = abs(sN(vSW*9.0+3.7)-0.5);
  float crack = (1.0 - smoothstep(0.0, 0.022 + uCrack*0.05, vein)) * st;
  stoneCol = mix(stoneCol, vec3(0.06,0.05,0.07), crack*0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, stoneCol, st);
  gStoneEmit = edge*vec3(1.0,0.38,0.72)*1.7 + crack*uCrack*vec3(1.0,0.45,0.8)*1.5
             + uCharm*vec3(1.0,0.28,0.62)*(0.22+0.12*sin(uTm*6.0));
}`;

function patch(m: THREE.Material, u: StoneState['u']) {
  const mt = m as THREE.MeshToonMaterial;
  if (mt.userData.stonePatched) return;
  mt.userData.stonePatched = true;
  mt.onBeforeCompile = (sh) => {
    sh.uniforms.uStone = u.uStone; sh.uniforms.uOrigin = u.uOrigin; sh.uniforms.uRad = u.uRad;
    sh.uniforms.uCrack = u.uCrack; sh.uniforms.uCharm = u.uCharm; sh.uniforms.uTm = u.uTm;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_COMMON)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GLSL_COLOR)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gStoneEmit;');
  };
  mt.customProgramCacheKey = () => 'meroStone';
  mt.needsUpdate = true;
}

/** a pool of little stone fragments that tumble, bounce and fade */
class Shards {
  mesh: THREE.InstancedMesh; n = 220; i = 0;
  p = new Float32Array(this.n * 3); v = new Float32Array(this.n * 3); r = new Float32Array(this.n * 3); w = new Float32Array(this.n * 3);
  life = new Float32Array(this.n); size = new Float32Array(this.n);
  m = new THREE.Matrix4(); q = new THREE.Quaternion(); e = new THREE.Euler(); s = new THREE.Vector3(); pv = new THREE.Vector3();
  zero = new THREE.Matrix4().makeScale(0, 0, 0); col = new THREE.Color();
  constructor(scene: THREE.Object3D, public floor: (p: THREE.Vector3) => number) {
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.n);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    for (let k = 0; k < this.n; k++) { this.mesh.setMatrixAt(k, this.zero); this.mesh.setColorAt(k, this.col.setHex(GREY)); }
    scene.add(this.mesh);
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, col: number) {
    const k = this.i; this.i = (this.i + 1) % this.n; const j = k * 3;
    this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    this.r[j] = rnd(0, 6); this.r[j + 1] = rnd(0, 6); this.r[j + 2] = rnd(0, 6);
    this.w[j] = rnd(-9, 9); this.w[j + 1] = rnd(-9, 9); this.w[j + 2] = rnd(-9, 9);
    this.life[k] = rnd(1.6, 2.6); this.size[k] = size;
    this.mesh.setColorAt(k, this.col.setHex(col)); if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt: number) {
    let any = false;
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue; any = true;
      const j = k * 3; this.life[k] -= dt;
      this.v[j + 1] -= 24 * dt;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      this.pv.set(this.p[j], this.p[j + 1], this.p[j + 2]);
      const fl = this.floor(this.pv) + this.size[k] * 0.4;
      if (this.p[j + 1] < fl) { this.p[j + 1] = fl; this.v[j + 1] *= -0.38; this.v[j] *= 0.7; this.v[j + 2] *= 0.7; this.w[j] *= 0.5; this.w[j + 1] *= 0.5; this.w[j + 2] *= 0.5; if (Math.abs(this.v[j + 1]) < 1) this.v[j + 1] = 0; }
      this.r[j] += this.w[j] * dt; this.r[j + 1] += this.w[j + 1] * dt; this.r[j + 2] += this.w[j + 2] * dt;
      const sc = this.size[k] * Math.min(1, this.life[k] * 2.2);
      this.e.set(this.r[j], this.r[j + 1], this.r[j + 2]); this.q.setFromEuler(this.e); this.s.set(sc, sc * 0.8, sc * 1.1);
      this.m.compose(this.pv, this.q, this.s); this.mesh.setMatrixAt(k, this.m);
      if (this.life[k] <= 0) this.mesh.setMatrixAt(k, this.zero);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.life.fill(0); for (let k = 0; k < this.n; k++) this.mesh.setMatrixAt(k, this.zero); this.mesh.instanceMatrix.needsUpdate = true; }
}

export class StoneSystem {
  tracked = new Set<Target>();
  shards: Shards;
  tm = { value: 0 };
  constructor(public g: Game, floor: (p: THREE.Vector3) => number) { this.shards = new Shards(g.scene, floor); }

  private state(t: Target, caster: Player | null): StoneState {
    let s = states.get(t);
    if (!s) {
      s = {
        charm: 0, stone: 0, holdT: 0, holdMax: 0.6, lockT: 0, lockMax: 1.8, immuneT: 0, lastGain: -10, lastHp: (t as { hp: number }).hp, crack: 0, fxT: 0, cracked: 0,
        origin: new THREE.Vector3(), caster, aura: false, ramp: 1, noShatter: false,
        u: { uStone: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uRad: { value: 3.4 }, uCrack: { value: 0 }, uCharm: { value: 0 }, uTm: this.tm },
        ownsFreeze: false, swapped: new Map(),
      };
      states.set(t, s);
    }
    s.caster = caster ?? s.caster;
    return s;
  }
  /** Preserve shared materials (including costume meshes) and other shader hooks. */
  private dress(t: Target, s: StoneState) {
    if (this.g.headless || s.swapped.size) return;
    const clones = new Map<THREE.Material, THREE.Material>();
    (t as Player | Enemy).root.traverse(o => {
      const mesh = o as THREE.Mesh;
      const material = mesh.material as THREE.MeshToonMaterial | undefined;
      if (!mesh.isMesh || !material?.isMeshToonMaterial || mesh.userData.noGhost || material.transparent) return;
      let copy = clones.get(material);
      if (!copy) { copy = material.clone(); patch(copy, s.u); clones.set(material, copy); }
      s.swapped.set(mesh, material);
      mesh.material = copy;
    });
  }
  private undress(s: StoneState) {
    const materials = new Set<THREE.Material>();
    for (const [mesh, orig] of s.swapped) { materials.add(mesh.material as THREE.Material); mesh.material = orig; }
    s.swapped.clear();
    for (const material of materials) material.dispose();
  }
  private announce(t: Target, text: string) { this.g.damageNumber(t.pos.clone().setY(t.pos.y + 2.7), 0, 'info', text); }

  /** Mê Mẩn: returns the tier reached */
  charm(t: Target, n: number, caster: Player | null) {
    if (!t.alive || t.state === 'ult' || n <= 0) return stoneTier(t);
    const s = this.state(t, caster); this.tracked.add(t); this.dress(t, s);
    if (s.lockT > 0 || s.holdT > 0) return stoneTier(t);
    const before = stoneTier(t);
    s.charm = Math.min(100, s.charm + n * (s.immuneT > 0 ? 0.25 : 1)); s.lastGain = this.g.time;
    if (before < 1 && s.charm >= 35) { this.announce(t, 'MÊ MẨN · CHẬM'); audio.ui(); }
    if (s.charm >= 100 && holdable(t) && t.state !== 'dodge' && s.immuneT <= 0) this.hold(t, caster, t.kind === 'boss' ? 0.3 : 0.65);
    return stoneTier(t);
  }
  /** Say Đắm: held for a heartbeat. Any damage ends it, and the blow that does so hits harder */
  hold(t: Target, caster: Player | null, sec = 0.6) {
    if (!holdable(t)) return false;
    const s = this.state(t, caster); this.tracked.add(t); this.dress(t, s);
    s.holdT = s.holdMax = sec; s.charm = 0; s.lastHp = (t as { hp: number }).hp;
    s.ownsFreeze = true; t.frozen = true; t.vel.set(0, 0, 0); if (t.kind === 'fighter') interruptForHold(t as Player);
    this.announce(t, 'SAY ĐẮM · ĐÁNH THỨC = +30%');
    this.g.fx.ring(t.pos, 2.4, PINK, 0.5, 0.1); this.g.fx.sphereBurst(_c.copy(t.pos).setY(t.pos.y + 1.3), 0.9, ROSE, 0.3);
    this.g.shake(0.2); audio.perfect();
    return true;
  }
  /** Hóa đá: stone grows out from `origin` (the point of the blow) */
  petrify(t: Target, n: number, origin: THREE.Vector3 | null, caster: Player | null) {
    if (!t.alive || t.state === 'ult' || n <= 0) return stoneTier(t);
    const s = this.state(t, caster); this.tracked.add(t); this.dress(t, s);
    if (s.lockT > 0) return 4;
    const before = stoneTier(t);
    if (s.stone <= 1 || before < 3) s.origin.copy(origin ?? _v.copy(t.pos).setY(t.pos.y + t.height * 0.5));
    s.stone = Math.min(100, s.stone + n * (s.immuneT > 0 ? 0.25 : 1)); s.lastGain = this.g.time; s.lastHp = (t as { hp: number }).hp;
    if (before < 3 && s.stone >= 40 && s.stone < 100) { this.announce(t, 'HÓA ĐÁ MỘT PHẦN · KHÔNG THỂ NÉ'); audio.crackle(); this.g.fx.ring(t.pos, 2.0, 0xd9d4dc, 0.4, 0.1); this.burstAt(s.origin, 10, 0.5); }
    if (s.stone >= 100) this.lock(t);
    return stoneTier(t);
  }
  lock(t: Target) {
    const s = this.state(t, null);
    if (s.lockT > 0 || !holdable(t) || t.state === 'dodge') return false;
    if (s.holdT > 0) { s.holdT = 0; t.frozen = false; }
    s.lockT = s.lockMax = t.kind === 'boss' ? 0.7 : t.kind === 'fighter' ? 1.9 : 2.6; s.stone = 100; s.charm = 0; s.crack = 0; s.cracked = 0;
    s.ownsFreeze = true; t.frozen = true; t.vel.set(0, 0, 0); if (t.kind === 'fighter') interruptForHold(t as Player);
    this.announce(t, 'HÓA ĐÁ HOÀN TOÀN!');
    const g = this.g; audio.boom(); g.shake(0.5); g.hitstop(0.08);
    g.fx.ring(t.pos, 4, 0xe0dce6, 0.5, 0.1); g.fx.ring(t.pos, 2.6, PINK, 0.4, 0.1); g.fx.pillar(t.pos.clone(), ROSE, 0.7, 1.1, 8);
    g.fx.light(t.pos.clone().setY(t.pos.y + 1.4), PINK, 30, 0.35, 9);
    this.burstAt(t.pos.clone().setY(t.pos.y + 1), 22, 0.9);
    return true;
  }
  /** scripted statue (ultimate): stone creeps up from `origin` as `setRamp` rises 0 → 1 and cannot be broken by stray blows */
  beginStatue(t: Target, caster: Player | null, sec: number, origin: THREE.Vector3) {
    const s = this.state(t, caster); this.tracked.add(t); this.dress(t, s);
    s.lockT = s.lockMax = sec; s.ramp = 0; s.noShatter = true; s.stone = 100; s.charm = 0; s.holdT = 0; s.crack = 0; s.cracked = 0; s.origin.copy(origin); s.lastHp = (t as { hp: number }).hp;
    s.ownsFreeze = true; t.frozen = true; t.vel.set(0, 0, 0);
  }
  setRamp(t: Target, v: number) { const s = states.get(t); if (s) s.ramp = Math.max(0, Math.min(1, v)); }
  /** small cloud of fragments + dust at a world point */
  burstAt(at: THREE.Vector3, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), sp = rnd(2, 7) * power;
      this.shards.spawn(at.x + rnd(-0.2, 0.2), at.y + rnd(-0.2, 0.3), at.z + rnd(-0.2, 0.2), Math.cos(a) * sp, rnd(2, 7) * power, Math.sin(a) * sp, rnd(0.07, 0.2), i % 4 ? GREY : 0xd8d2d8);
    }
    this.g.fx.dust.spawn(at.x, at.y, at.z, 0, 1.2, 0, 0.7, 0.4, 0xb8b2ba, -0.5, 1.5);
  }
  /** purge stone: dodging, or any outside help */
  cleanse(t: Target, n: number) {
    const s = states.get(t); if (!s || s.lockT > 0) return;
    s.stone = Math.max(0, s.stone - n); s.charm = Math.max(0, s.charm - n);
  }
  /** shatter a statue / big stone patch: burst damage and a rain of shards */
  shatter(t: Target, by: Player | null, dmg: number, label = 'VỠ VỤN!') {
    const s = states.get(t); if (!s) return;
    const g = this.g, wasStatue = s.lockT > 0;
    const at = new THREE.Vector3(t.pos.x, t.pos.y + t.height * 0.5, t.pos.z);
    this.burstAt(at, wasStatue ? 70 : 28, wasStatue ? 1.8 : 1.1);
    g.fx.ring(t.pos, wasStatue ? 5 : 3, 0xe8e2ea, 0.5, 0.1); g.fx.sparks(at, 18, ROSE, 12, 0.07);
    g.post.shockAt(at.clone(), 0.9, 1.4, 0.5); audio.shatter(1.4); g.shake(wasStatue ? 0.8 : 0.4);
    this.release(t, s, 4.5);
    if (by) burn(g, by, t, Math.round(dmg), _v.copy(at).sub(by.pos).setY(0).normalize(), label);
    this.announce(t, label);
  }
  private release(t: Target, s: StoneState, immune: number) {
    s.stone = 0; s.charm = 0; s.lockT = 0; s.holdT = 0; s.crack = 0; s.cracked = 0; s.immuneT = immune; s.ramp = 1; s.noShatter = false;
    if (s.ownsFreeze) t.frozen = false;
    s.ownsFreeze = false;
    s.u.uStone.value = 0; s.u.uCharm.value = 0; s.u.uCrack.value = 0;
    this.undress(s);
  }
  /** called when the caster dies / leaves */
  clear() {
    for (const t of this.tracked) { const s = states.get(t); if (s) this.release(t, s, 0); }
    this.tracked.clear(); this.shards.clear();
  }

  tick(dt: number, inAura: (t: Target) => boolean) {
    const g = this.g; this.tm.value += dt; this.shards.update(dt);
    for (const t of [...this.tracked]) {
      const s = states.get(t)!; const hp = (t as { hp: number }).hp;
      if (!t.alive) { this.release(t, s, 0); this.tracked.delete(t); continue; }
      if (dt <= 0) continue;
      s.immuneT = Math.max(0, s.immuneT - dt);
      const dropped = s.lastHp - hp; s.lastHp = hp;
      s.aura = inAura(t);
      // ---- statue
      if (s.lockT > 0) {
        s.lockT -= dt; t.frozen = true;
        if (!s.noShatter && (dropped >= 9 || (dropped > 0 && s.cracked >= 2))) { this.shatter(t, s.caster, 12 + dropped * 0.55, 'VỠ TƯỢNG!'); continue; }
        if (dropped > 0.5 && !s.noShatter) { s.cracked++; s.crack = Math.min(1, s.crack + 0.45); s.lockT -= 0.25; audio.crackle(); this.burstAt(_c.set(t.pos.x, t.pos.y + rnd(0.5, 1.8), t.pos.z), 8, 0.7); g.fx.sparks(_c, 5, ROSE, 6, 0.05); }
        s.u.uStone.value = s.ramp; s.u.uCrack.value = s.crack + (s.noShatter ? 0 : s.lockT < 0.45 ? (0.45 - s.lockT) * 1.6 : 0);
        s.u.uCharm.value = 0; s.u.uOrigin.value.copy(s.origin);
        if (Math.random() < dt * 14) g.fx.glow.spawn(t.pos.x + rnd(-0.5, 0.5), t.pos.y + rnd(0.2, 2.2), t.pos.z + rnd(-0.5, 0.5), 0, rnd(0.5, 1.5), 0, 0.5, 0.06, Math.random() < 0.5 ? PINK : 0xffffff, 0, 1, { hdr: 2.4 });
        if (s.lockT <= 0) { this.release(t, s, 4.5); this.announce(t, 'ĐÁ RẠN · TỰ TAN'); this.burstAt(_c.set(t.pos.x, t.pos.y + 1.1, t.pos.z), 30, 1); audio.shatter(0.8); }
        continue;
      }
      // ---- entranced hold: damage wakes it, and that blow is punished
      if (s.holdT > 0) {
        s.holdT -= dt; t.frozen = true; s.u.uCharm.value = 1.4; s.u.uStone.value = s.stone > 1 ? s.stone / 100 : 0;
        if (Math.random() < dt * 24) g.fx.glow.spawn(t.pos.x + rnd(-0.6, 0.6), t.pos.y + rnd(0.5, 2.4), t.pos.z + rnd(-0.6, 0.6), 0, rnd(1, 2.4), 0, 0.7, 0.07, Math.random() < 0.5 ? PINK : ROSE, 0, 0.6, { kind: P_EMBER, hdr: 2.6 });
        const hit = dropped > 0.5;
        if (hit || s.holdT <= 0) {
          t.frozen = false; s.ownsFreeze = false; s.holdT = 0; s.immuneT = 3; s.charm = 0; s.u.uCharm.value = 0;
          if (hit && s.caster) { burn(g, s.caster, t, Math.round(dropped * 0.3 + 1), _v.set(0, 0, 1), 'ĐÁNH THỨC +30%'); g.fx.sparks(_c.set(t.pos.x, t.pos.y + 1.4, t.pos.z), 12, ROSE, 9, 0.07); s.lastHp = (t as { hp: number }).hp; }
        }
        continue;
      }
      // ---- decay: stone melts away outside her influence
      const idle = g.time - s.lastGain;
      if (idle > (s.aura ? 2.4 : 1.1)) { s.charm = Math.max(0, s.charm - dt * 24); s.stone = Math.max(0, s.stone - dt * (s.aura ? 7 : 20)); }
      if (s.stone >= 40 && dropped > 0.5) {
        s.stone = Math.max(0, s.stone - dropped * 1.3 - 6); s.crack = Math.min(1, s.crack + 0.35); s.cracked++;
        audio.crackle(); this.burstAt(_c.set(s.origin.x, s.origin.y + rnd(-0.3, 0.5), s.origin.z), 12, 0.8); g.fx.sparks(_c, 6, ROSE, 7, 0.05);
        if (s.caster && (s.cracked % 2 === 0)) burn(g, s.caster, t, 2, _v.set(0, 0, 1), 'NỨT');
        s.lastHp = (t as { hp: number }).hp;
      }
      if (t.state === 'dodge' && (s.stone > 0 || s.charm > 0)) { s.stone = Math.max(0, s.stone - dt * 160); s.charm = Math.max(0, s.charm - dt * 160); }
      s.crack = Math.max(0, s.crack - dt * 0.5);
      // ---- effects of the partial states
      if (s.stone >= 40 && t.state !== 'ult') {
        if (t.slowT <= 0 || t.slowAmt >= 0.55) { t.slowT = Math.max(t.slowT, 0.15); t.slowAmt = 0.55; }
        t.noDodgeT = Math.max(t.noDodgeT, 0.15);
        s.fxT -= dt;
        if (s.fxT <= 0) { s.fxT = 0.09; g.fx.dust.spawn(t.pos.x + rnd(-0.4, 0.4), t.pos.y + rnd(0.2, 2), t.pos.z + rnd(-0.4, 0.4), 0, -0.4, 0, 0.8, 0.12, 0xb8b2ba, 1, 1); if (Math.random() < 0.4) this.shards.spawn(t.pos.x + rnd(-0.3, 0.3), t.pos.y + rnd(0.5, 2), t.pos.z + rnd(-0.3, 0.3), rnd(-1, 1), rnd(0, 2), rnd(-1, 1), 0.07, GREY); }
      } else if (s.charm >= 35 && t.state !== 'ult') {
        if (t.slowT <= 0 || t.slowAmt >= 0.78) { t.slowT = Math.max(t.slowT, 0.15); t.slowAmt = 0.78; }
        s.fxT -= dt;
        if (s.fxT <= 0) { s.fxT = 0.12; g.fx.glow.spawn(t.pos.x + rnd(-0.5, 0.5), t.pos.y + rnd(0.3, 2.2), t.pos.z + rnd(-0.5, 0.5), 0, rnd(0.8, 1.6), 0, 0.8, 0.07, Math.random() < 0.5 ? PINK : ROSE, 0, 0.8, { hdr: 2.4 }); }
      }
      s.u.uStone.value = s.stone >= 8 ? Math.min(0.99, s.stone / 100 * 1.05) : 0;
      s.u.uCharm.value = s.charm >= 12 ? Math.min(1, s.charm / 100 * 1.2) : 0;
      s.u.uCrack.value = s.crack; s.u.uOrigin.value.copy(s.origin);
      if (s.stone <= 0 && s.charm <= 0 && s.holdT <= 0 && s.lockT <= 0) { this.undress(s); if (s.immuneT <= 0) this.tracked.delete(t); }
    }
  }
}
