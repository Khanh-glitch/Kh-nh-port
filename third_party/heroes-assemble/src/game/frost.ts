import * as THREE from 'three';
import type { Target } from './player';
import type { IceFX } from './vfx/iceFx';
import type { Game } from './game';
import { rnd } from './fx';
import { holdable, interruptForHold } from './fighterUtil';

/**
 * Hàn Độ — a three-tier freeze that lives on the *victim*.
 *   ≥ 30  LẠNH CÓNG : movement slowed (×0.72)
 *   ≥ 60  TÊ LIỆT   : movement ×0.5 and dodging is impossible
 *   100   ĐÓNG BĂNG : encased in ice for a short, fixed time (only on the ground). Heavy blows shatter it.
 * After a full freeze the victim thaws with a 3 s resistance window (frost gain ×0.3) so the lock
 * can never be chained indefinitely. Frost melts away when no new cold is applied.
 */
export interface FrostState {
  v: number; lockT: number; lockMax: number; immuneT: number; lastGain: number;
  slide: THREE.Vector3; onIce: boolean; slipCd: number; stumbleT: number;
  block: THREE.Group | null; fxT: number;
}
const states = new WeakMap<Target, FrostState>();
export function frostOf(t: Target): FrostState {
  let s = states.get(t);
  if (!s) { s = { v: 0, lockT: 0, lockMax: 1, immuneT: 0, lastGain: -10, slide: new THREE.Vector3(), onIce: false, slipCd: 0, stumbleT: 0, block: null, fxT: 0 }; states.set(t, s); }
  return s;
}
export const peekFrost = (t: Target) => states.get(t);
export const isIceLocked = (t: Target) => (states.get(t)?.lockT ?? 0) > 0;
export function frostTier(t: Target): 0 | 1 | 2 | 3 {
  const s = states.get(t); if (!s) return 0;
  return s.lockT > 0 ? 3 : s.v >= 60 ? 2 : s.v >= 30 ? 1 : 0;
}
/** stumbling on the ice or frozen: both are free openings */
export const offBalance = (t: Target) => { const s = states.get(t); return !!s && (s.lockT > 0 || s.stumbleT > 0); };

const _v = new THREE.Vector3();

export class FrostSystem {
  constructor(public g: Game, public ice: IceFX) {}
  tracked = new Set<Target>();

  /** add cold to a target; returns the tier reached */
  add(t: Target, n: number) {
    if (!t.alive || t.state === 'ult' || n <= 0) return frostTier(t);
    const s = frostOf(t);
    this.tracked.add(t);
    if (s.lockT > 0) return 3;
    const before = frostTier(t);
    s.v = Math.min(100, s.v + n * (s.immuneT > 0 ? 0.3 : 1));
    s.lastGain = this.g.time;
    const after = frostTier(t);
    if (after > before && after < 3) {
      const g = this.g;
      g.damageNumber(t.pos.clone().setY(t.pos.y + 2.4), 0, 'info', after === 1 ? 'LẠNH CÓNG' : 'TÊ LIỆT · KHÔNG THỂ NÉ');
      this.ice.sparkle(t.pos, 8, 0.8); this.ice.mist(t.pos, 4, 0.7);
    }
    return after;
  }
  /** encase the target; heavy blows shatter it, otherwise it thaws by itself */
  lock(t: Target) {
    if (!holdable(t) || t.state === 'dodge' || (states.get(t)?.immuneT ?? 0) > 0) return false;
    const s = frostOf(t), g = this.g;
    this.tracked.add(t);
    s.lockMax = s.lockT = t.kind === 'boss' ? 0.55 : t.kind === 'fighter' ? 1.1 : 1.6;
    s.v = 0;
    t.frozen = true;
    t.vel.set(0, 0, 0);
    if (t.kind === 'fighter') interruptForHold(t);
    s.block = this.ice.block(t.height * 1.15, t.radius + 0.42);
    s.block.position.copy(t.pos);
    s.block.scale.set(1, 0.01, 1);
    // the freeze spreads from the body into the ground
    this.ice.addField(t.pos.x, t.pos.z, 2.6, 6, t.pos.y, 0.3);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + rnd(-0.3, 0.3); this.ice.spikes(t.pos.clone().add(_v.set(Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4)), rnd(0.6, 1.2), 3, 1.3, 0.3, 0.05 + i * 0.03); }
    this.ice.frostWave(t.pos, 3.4, 0.45); this.ice.mist(t.pos, 10, 1.4, 0.6); this.ice.sparkle(t.pos, 16, 1.2);
    g.damageNumber(t.pos.clone().setY(t.pos.y + 2.8), 0, 'info', 'ĐÓNG BĂNG!');
    g.fx.light(t.pos.clone().setY(t.pos.y + 1.2), 0x9feaff, 34, 0.35, 10);
    g.gradeEnvironment(0x9fd6ff, 0.35);
    g.hitstop(0.06); g.shake(0.35);
    return true;
  }
  thaw(t: Target, shatter: boolean) {
    const s = states.get(t); if (!s?.block) return;
    s.lockT = 0; s.immuneT = 3; s.v = 0;
    if (t.frozen && t.state !== 'ult') t.frozen = false;
    this.ice.removeBlock(s.block, shatter); s.block = null;
  }
  /** per frame: decay, tier effects, ice-sheet traction and stumbles, block animation */
  tick(dt: number, ownerOnIce: (p: THREE.Vector3) => boolean) {
    const g = this.g;
    for (const t of [...this.tracked]) {
      const s = frostOf(t);
      if (!t.alive) { this.thaw(t, true); s.v = 0; this.tracked.delete(t); continue; }
      if (dt <= 0) continue;
      s.immuneT = Math.max(0, s.immuneT - dt); s.slipCd = Math.max(0, s.slipCd - dt); s.stumbleT = Math.max(0, s.stumbleT - dt);
      if (s.lockT > 0) {
        if (s.lockT <= dt) { this.thaw(t, false); g.damageNumber(t.pos.clone().setY(t.pos.y + 2.4), 0, 'info', 'TAN BĂNG'); continue; }
        s.lockT -= dt;
        if (s.block) {
          const k = Math.min(1, (s.lockMax - s.lockT) / 0.12);
          s.block.position.copy(t.pos); s.block.scale.set(1, Math.max(0.01, k < 1 ? k * 1.1 : 1), 1);
          const mt = s.block.userData.mat as THREE.ShaderMaterial; mt.uniforms.uGlow.value = Math.max(0, 0.8 - (s.lockMax - s.lockT) * 2) + (s.lockT < 0.3 ? (0.3 - s.lockT) * 3 : 0);
          if (s.lockT < 0.3 && Math.random() < 0.4) this.ice.shards(t.pos.clone().setY(t.pos.y + rnd(0.3, 2)), 1, 0.3);
        }
        continue;
      }
      // melt when the cold stops
      if (g.time - s.lastGain > 1.3) s.v = Math.max(0, s.v - dt * (s.v > 60 ? 14 : 10));
      if (s.v >= 30 && t.state !== 'ult') {
        const slow = s.v >= 60 ? 0.5 : 0.72;
        if (t.slowT <= 0 || t.slowAmt >= slow) { t.slowT = Math.max(t.slowT, 0.15); t.slowAmt = slow; }
        if (s.v >= 60) t.noDodgeT = Math.max(t.noDodgeT, 0.15);
        s.fxT -= dt;
        if (s.fxT <= 0) {
          s.fxT = s.v >= 60 ? 0.05 : 0.11;
          const a = rnd(0, 6.28), r = t.radius * rnd(0.6, 1.1);
          g.fx.glow.spawn(t.pos.x + Math.cos(a) * r, t.pos.y + rnd(0.1, t.height), t.pos.z + Math.sin(a) * r, 0, rnd(-0.5, 0.3), 0, rnd(0.4, 0.8), rnd(0.03, 0.06), Math.random() < 0.5 ? 0xffffff : 0x9feaff, -0.4, 1, { hdr: 2.4 });
          if (s.v >= 60 && Math.random() < 0.4) g.fx.dust.spawn(t.pos.x + Math.cos(a) * r, t.pos.y + rnd(0, 0.4), t.pos.z + Math.sin(a) * r, 0, 0.2, 0, 1.0, rnd(0.15, 0.3), 0xdff5ff, -0.1, 1.5);
        }
      }
      if (s.v >= 100 && t.grounded && t.state !== 'dodge') this.lock(t);
      // traction on the owner's ice sheets
      const grounded = t.grounded && t.state !== 'ult' && !t.frozen && (t.kind === 'fighter' || !t.pinned);
      s.onIce = grounded && ownerOnIce(t.pos);
      if (s.onIce) {
        const k = 1 - Math.exp(-dt * 2.4);
        s.slide.x += (t.vel.x - s.slide.x) * k; s.slide.z += (t.vel.z - s.slide.z) * k;
        t.pos.x += (s.slide.x - t.vel.x) * dt; t.pos.z += (s.slide.z - t.vel.z) * dt;
        this.ice.collideWalls(t.pos, t.radius, s.slide);
        if (t.kind === 'fighter') t.collideTerrain(); else g.world.collide(t.pos, t.radius);
        if (Math.random() < dt * 6 && Math.hypot(s.slide.x, s.slide.z) > 2) g.fx.glow.spawn(t.pos.x, t.pos.y + 0.05, t.pos.z, -s.slide.x * 0.2, rnd(0.5, 1.5), -s.slide.z * 0.2, 0.35, 0.04, 0xd8f8ff, 6, 1, { hdr: 2.2 });
        this.add(t, dt * 7);
        // abrupt turns on the ice cost the footing
        const sp = Math.hypot(t.vel.x, t.vel.z), ss = Math.hypot(s.slide.x, s.slide.z);
        if (t.kind === 'fighter' && t.state === 'move' && s.slipCd <= 0 && sp > 4.5 && ss > 4 && (t.vel.x * s.slide.x + t.vel.z * s.slide.z) / (sp * ss) < -0.35) {
          s.slipCd = 3.2; s.stumbleT = 0.65;
          interruptForHold(t); t.hurtDur = 0.6;
          t.vel.set(s.slide.x * 0.7, 0, s.slide.z * 0.7);
          g.damageNumber(t.pos.clone().setY(t.pos.y + 2.4), 0, 'info', 'TRƯỢT NGÃ!');
          this.ice.shards(t.pos.clone().setY(t.pos.y + 0.1), 8, 0.6); this.ice.mist(t.pos, 4, 0.6);
          g.shake(0.15);
        }
      } else s.slide.set(t.vel.x, 0, t.vel.z);
      // walls stand in everyone's way but the owner's
      if (holdable(t) && this.ice.collideWalls(t.pos, t.radius, t.vel)) {
        if (t.kind === 'fighter') t.collideTerrain(); else g.world.collide(t.pos, t.radius);
      }
      if (s.v <= 0 && !s.onIce && s.immuneT <= 0 && s.lockT <= 0) this.tracked.delete(t);
    }
  }
  /** called by the owner every frame so foes not yet frosted still feel the ice and the walls */
  watch(t: Target) { this.tracked.add(t); }
  clear() {
    for (const t of this.tracked) { this.thaw(t, false); states.delete(t); }
    this.tracked.clear();
  }
}
