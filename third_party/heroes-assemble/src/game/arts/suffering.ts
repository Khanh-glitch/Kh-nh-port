import { merge, torso, L_STANCE, L_AIR } from '../poses';
import type { Pose } from '../rig';
import type { Player } from '../player';
import type { ArtScene } from './director';

export type SufferKind = 'cut' | 'thrust' | 'crush' | 'shock';
interface Impact { at: number; kind: SufferKind; side: number; count: number }
const impacts = new WeakMap<Player, Impact>();
// Like Kirin's purple-fire victim: recoil → asymmetric contortion → hands
// reaching for the wound → failing knees. Never random whole-root jitter.
const recoil = merge(torso(-.55, -.43, .25), L_STANCE, { armL: [-.3, -.12, 1.05], armR: [-.6, .2, -.9], elbowL: [-.8, 0, 0], elbowR: [-.65, 0, 0], head: [-.2, .25, -.23], P: [0, -.2, .04] });
const guardWound = merge(torso(.18, .32, -.12), L_STANCE, { armR: [-.85, .55, -.3], elbowR: [-1.4, 0, 0], armL: [-.95, -.4, .4], elbowL: [-1.5, 0, 0], head: [.32, -.16, .12], P: [0, -.16, .06] });
const buckle = merge(guardWound, torso(-.16, .42, .16), { P: [0, -.24, .08], kneeL: [.85, 0, 0], head: [.4, .18, -.12] });
const twist = merge(recoil, torso(-.7, -.24, -.32), { armL: [-1.5, -.28, .7], elbowL: [-.93, 0, 0], armR: [-.95, .23, -.9], head: [.18, .2, -.23] });
const pierced = merge(guardWound, torso(.08, .38, .04), { armR: [-.8, .15, -.2], armL: [-.9, -.1, .3], head: [.4, -.1, 0] });
const shocked = merge(recoil, { armL: [-1.2, -.3, .9], armR: [-1.3, .2, -.7], elbowL: [-.4, 0, 0], elbowR: [-.35, 0, 0], head: [-.38, .17, -.14] });
const air = merge(twist, L_AIR, { P: [0, -.08, 0], head: [-.25, .13, -.21] });
type Keys = [number, Pose][];
const tracks: Record<SufferKind, Keys> = {
  cut: [[0, recoil], [.11, twist], [.27, guardWound], [.48, buckle], [.7, guardWound]],
  thrust: [[0, pierced], [.12, recoil], [.3, pierced], [.52, buckle], [.7, guardWound]],
  crush: [[0, shocked], [.13, buckle], [.29, guardWound], [.5, buckle], [.7, guardWound]],
  shock: [[0, shocked], [.08, twist], [.17, shocked], [.3, guardWound], [.45, shocked], [.7, buckle]],
};
const struggle: Keys = [[0, guardWound], [.3, twist], [.58, guardWound], [.84, buckle], [1.15, guardWound]];
const airRecoil = merge(twist, L_AIR, torso(-.3, -.22, -.16), { P: [0, -.08, 0] });
const airborne: Keys = [[0, air], [.2, airRecoil], [.42, air], [.65, air]];
export function sufferHit(s: ArtScene, kind: SufferKind = 'crush') {
  const old = impacts.get(s.v);
  if (!old) s.onExit(() => impacts.delete(s.v));
  const count = (old?.count ?? 0) + 1;
  impacts.set(s.v, { at: s.g.time, kind, side: count % 2 ? 1 : -1, count });
}
/** Only replace stock hurt/bound/float calls. Authored custom tracks such as
 * Kirin's burning, puppet limbs, deaths and deliberate freezes stay untouched. */
export function sufferPose(s: ArtScene, airbornePose: boolean) {
  const hit = impacts.get(s.v);
  if (!hit) return false;
  const age = Math.max(0, s.g.time - hit.at);
  const keys = airbornePose && s.v.pos.y > .2 ? airborne : age <= .7 ? tracks[hit.kind] : struggle;
  const time = keys === struggle ? (age - .7) % 1.15 : Math.min(age, keys[keys.length - 1][0]);
  s.animate(s.v, keys, time, true);
  return true;
}
