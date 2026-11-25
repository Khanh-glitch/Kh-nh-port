import * as THREE from 'three';
import type { Player } from '../player';
import { L_LUNGE, L_LUNGE_R, L_STANCE, L_WIDE, torso, merge } from '../poses';
import { JI, qpose, type Joint } from '../rig';
import type { AssistKind } from './assists';

// An ingress offset is gone no later than the first native move. Feet settle
// while the kit owns all of the upper-body action, charge, FX and hurtboxes.
const ingress = {
  strike: { time: .055, meters: .43, pose: qpose(merge(torso(.18, .28), L_LUNGE)) },
  ranged: { time: .055, meters: .38, pose: qpose(merge(torso(-.13, .07), L_STANCE)) },
  ambush: { time: .045, meters: .31, pose: qpose(merge(torso(.38, .32), L_LUNGE_R)) },
  launch: { time: .17, meters: .82, pose: qpose(merge(torso(-.16, .29), L_LUNGE)) },
  guard: { time: .12, meters: .61, pose: qpose(merge(torso(0, .18), L_WIDE)) },
} satisfies Record<AssistKind, { time: number; meters: number; pose: ReturnType<typeof qpose> }>;
const backA = qpose(merge(torso(-.25, -.14), L_LUNGE_R));
const backB = qpose(merge(torso(.18, -.08), L_LUNGE));
const LEGS: readonly Joint[] = ['spine', 'thighL', 'kneeL', 'footL', 'thighR', 'kneeR', 'footR'];
const OUT_TIME = .23;
const smooth = (u: number) => u * u * (3 - 2 * u);
type Cue = { kind: AssistKind; at: number; direction: THREE.Vector3; exit: boolean };

/** Only shapes the theatre of the bench. No cloned rigs, hit tests, FX pools,
 * input or cameras. Draw the parked actor for two quick retreat steps and put
 * every transform back before the next tick/digest. */
export class AssistPerformance {
  private cues = new Map<Player, Cue>();
  enter(p: Player, kind: AssistKind, toward: THREE.Vector3, time: number) {
    const direction = toward.clone().negate();
    if (kind === 'ambush') direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), -.8);
    this.cues.set(p, { kind, at: time, direction, exit: false });
  }
  cancel(p: Player) { this.cues.delete(p); }
  leave(p: Player, kind: AssistKind, toAlly: THREE.Vector3, time: number) {
    const direction = toAlly.clone().sub(p.pos).setY(0);
    if (direction.lengthSq() < .01) direction.copy(p.facing()).negate();
    this.cues.set(p, { kind, at: time, direction: direction.normalize(), exit: true });
  }
  clear() { this.cues.clear(); }
  step(time: number) {
    for (const [p, cue] of this.cues) if (!p.alive || time - cue.at >= (cue.exit ? OUT_TIME : ingress[cue.kind].time)) this.cues.delete(p);
  }
  draw(time: number, limit: number, paint: () => void) {
    const restore: (() => void)[] = [];
    try {
      for (const [p, cue] of this.cues) {
        if (!p.alive || (cue.exit ? p.root.visible : !p.root.visible || p.state !== 'move' || !p.grounded)) continue;
        const enter = ingress[cue.kind], t = (time - cue.at) / (cue.exit ? OUT_TIME : enter.time);
        if (t >= 1 || t < 0) continue;
        const motion = cue.exit ? smooth(t) * (cue.kind === 'ambush' ? 1.65 : 1.22) : (1 - smooth(t)) * enter.meters;
        const strength = cue.exit ? .7 + .3 * Math.sin(t * Math.PI) : 1 - smooth(t);
        const aa = !cue.exit ? enter.pose : t < .5 ? backA : backB;
        const rig = p.rig, root = p.root, hips = rig.j.hips;
        const old = root.position.clone(), oldHip = hips.position.clone(), visible = root.visible;
        const oldJoints = LEGS.map(n => rig.j[n].quaternion.clone());
        restore.push(() => {
          root.position.copy(old); root.visible = visible;
          hips.position.copy(oldHip);
          LEGS.forEach((n, i) => rig.j[n].quaternion.copy(oldJoints[i]));
          root.updateMatrixWorld(true);
        });
        root.visible = true; root.position.addScaledVector(cue.direction, motion);
        const r = Math.hypot(root.position.x, root.position.z);
        if (r > limit) { root.position.x *= limit / r; root.position.z *= limit / r; }
        LEGS.forEach(n => rig.j[n].quaternion.slerp(aa.q[JI[n]], strength));
        hips.position.lerp(rig.hipBase.clone().add(aa.p), strength * .65);
        // Retain the floor plane for different scales. No float or aggressive y bob.
        const a = rig.j.footL.getWorldPosition(new THREE.Vector3()), b = rig.j.footR.getWorldPosition(new THREE.Vector3());
        hips.position.y += THREE.MathUtils.clamp((root.position.y + .08 - Math.min(a.y, b.y)) / root.scale.y, -.14, .14) * strength;
      }
      paint();
    } finally { for (const fn of restore.reverse()) fn(); }
  }
}
