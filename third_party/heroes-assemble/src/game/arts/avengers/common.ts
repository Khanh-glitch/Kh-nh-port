import * as THREE from 'three';
import type { Player } from '../../player';
import type { CharId } from '../../roster';
import { audio } from '../../audio';
import { P, type ArtScene } from '../director';
import { stageFloor, hand } from '../blocking';
import { Rig, V, clamp01, sm } from './kit';

export const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
export const who = (s: ArtScene, ids: CharId[]) => cast(s).find(p => ids.includes(p.char));
export const sideOf = (s: ArtScene) => (s.c === s.g.player ? 'p' : 'b') as 'p' | 'b';
export { P, hand, stageFloor };

/** Bring a real participant to its mark; reveal there, never at the bench. */
export function enter(s: ArtScene, p: Player | undefined, at: THREE.Vector3, face: THREE.Vector3 = s.origin) {
  if (!p) return;
  s.place(p, at, face);
  if (!p.root.visible) { s.show(p, true, false); s.g.fx.dustPuff(stageFloor(at), s.full ? 5 : 3, 0xb5a78e, .62); }
}

/** One owner for every GPU object + post-process state touched by a combo. Idempotent. */
export function bindRig(s: ArtScene): Rig {
  const rig = new Rig(s.g);
  s.onExit(() => {
    rig.dispose();
    const post = s.g.post; post.setSingularity(null); post.setShatter(0); post.setMono(0, 0);
  });
  return rig;
}

export function shot(s: ArtScene, pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number | (() => number), blend = 0.3, roll?: number | (() => number)) {
  s.cam({ pos, look, fov, blend, roll });
}

/** Phase banner — Mở đầu / Diễn biến / Cao trào. */
export function banner(s: ArtScene, name: string, vi: string) { s.g.callout(name, vi, 'ult', sideOf(s)); }

/** Pressure pulse: sets a decaying value 0..1 */
export class Pulse {
  v = 0;
  kick(a = 1) { this.v = Math.max(this.v, a); }
  step(dt: number, rate = 1.8) { this.v = Math.max(0, this.v - dt * rate); return this.v; }
}

export const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number, out = new THREE.Vector3()) => out.copy(a).lerp(b, u);
export const polar = (c: THREE.Vector3, r: number, a: number, y = 0) => V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T,>(arr: T[], i: number) => arr[((i % arr.length) + arr.length) % arr.length];
export { clamp01, sm };

/** all combo-sized sfx in one place so every script reads like a shot list */
export function thunderCrack(s: ArtScene, size = 1) { s.sfx.thunder(size); s.sfx.crack(); }
export function shield(s: ArtScene, v = .6) { audio.shieldHit(v); }

/** Light budget in Nhẹ mode: fewer beams / particles, never different damage or timing. */
export const budget = (s: ArtScene, full: number, light: number) => (s.full ? full : light);

/** Hold the victim in mid-air at `at` (frozen by the director) – deterministic from scene time. */
export function holdVictim(s: ArtScene, at: THREE.Vector3, y: number) {
  s.place(s.v, at); s.v.pos.y = y;
}
