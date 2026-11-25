import * as THREE from 'three';
import { Player, type Target } from './player';
import { Enemy } from './enemy';
import type { Game } from './game';

/**
 * Damage over time (lava, squeeze, vortex …) that never staggers: the victim keeps acting, the
 * engine's hit-stun lock is bypassed, but death / i-frames / perfect-dodge windows are respected.
 * Returns true if damage was applied.
 */
export function burn(g: Game, by: Player, e: unknown, dmg: number, dir: THREE.Vector3, label?: string): boolean {
  if (e instanceof Enemy) {
    const d = e.dot(dmg, g, dir);
    if (!d) return false;
    by.haki = Math.min(100, by.haki + d * 0.3);
    g.damageNumber(e.center().add(new THREE.Vector3(0, 0.75, 0)), d, 'hit', label);
    if (by === g.player) g.stats.damage += d;
    return true;
  }
  if (!(e instanceof Player)) return false;
  if (e.state === 'dead' || e.state === 'ult' || e.invulnT > 0) return false;
  if (e.state === 'dodge' && e.st < 0.26) return false;
  if (e.hp - dmg <= 0) { e.takeHit(e.hp * 2 + 5, dir, true); return true; }
  e.hp -= dmg; e.hitFlashT = 0.08;
  by.haki = Math.min(100, by.haki + dmg * 0.3);
  if (e.invulnT <= 0) e.haki = Math.min(100, e.haki + dmg * 0.15);
  g.damageNumber(e.pos.clone().setY(e.pos.y + 2.2), dmg, 'hit', label);
  if (by === g.player) { g.combo++; g.comboT = 2.8; g.stats.damage += dmg; g.stats.maxCombo = Math.max(g.stats.maxCombo, g.combo); }
  return true;
}

/** a fighter in the air/frozen is "grabbable": not in an ultimate, not mid-i-frame dodge */
export function grabbable(e: Target): boolean {
  if (!e.alive || e.state === 'ult' || e.frozen) return false;
  if (e.invulnT > 0.05) return false;
  if (e.state === 'dodge' && e.st < 0.26) return false;
  return true;
}

/** Scripted holds should not move pinned objectives or invulnerable arrivals. */
export function holdable(e: Target) {
  return e.alive && !e.frozen && e.state !== 'ult' && (e.kind === 'fighter' || (!e.pinned && e.invulnT <= 0));
}

/** Cancel an action and its queued hits together; an attack state cannot outlive its move. */
export function interruptForHold(p: Player) {
  if (p.state !== 'down') { p.state = 'hurt'; p.st = 0; p.hurtDur = 0.28; }
  clearHeldAction(p);
}

function clearHeldAction(p: Player) {
  p.move = null; p.dashes = []; p.delayed = []; p.buffer = null; p.chainStep = 0;
  p.chargeReady = false; p.chargeAtk = p.chargeSkl = 0;
}

/** Take ownership of a single-target Ōgi freeze, without adding hitstun or changing i-frames. */
export function takeUltTarget(target: Target | null): Target | null {
  if (!target?.alive || target.frozen || target.state === 'ult') return null;
  if (target.kind === 'fighter' && target.state === 'attack') {
    target.state = 'move'; target.st = 0;
    clearHeldAction(target);
  }
  target.frozen = true;
  return target;
}

/** Only release targets actually held by this cinematic. Another kit may already own their freeze. */
export class CinematicHold {
  private positions = new Map<Target, number>();
  take(target: Target) {
    if (!holdable(target)) return false;
    if (target.kind === 'fighter') interruptForHold(target);
    this.positions.set(target, target.pos.y);
    target.frozen = true;
    target.vel.set(0, 0, 0);
    return true;
  }
  height(target: Target) { return this.positions.get(target); }
  release(target: Target) {
    if (this.positions.delete(target)) target.frozen = false;
  }
  clear() {
    for (const target of this.positions.keys()) this.release(target);
  }
}
