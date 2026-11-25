import * as THREE from 'three';
import type { Player } from '../player';
import type { Joint } from '../rig';
import type { ArtScene } from './director';

/** World-space marks on the *posed* rig, never substitutes for gameplay volumes. */
export const joint = (actor: Player, name: Joint) => actor.rig.j[name].getWorldPosition(new THREE.Vector3());
export const hand = (actor: Player, side: 'R' | 'L' = 'R') => actor.rig[`grip${side}`].getWorldPosition(new THREE.Vector3());
export const tip = (actor: Player, or: Joint = 'handR', i = 0) => {
  const sword = actor.m.swords[i];
  return sword?.group.visible ? sword.tip.getWorldPosition(new THREE.Vector3()) : joint(actor, or);
};
export const stageFloor = (p: THREE.Vector3) => p.clone().setY(.075);

type Lens = { yaw: number; radius: number; rise: number; fov?: number; roll?: number };
interface Setup extends Lens {
  blend?: number; margin?: number; focus?: () => THREE.Vector3;
  /** Ease from this setup into another on the same axis. Angles in radians,
   * clock in confirmed scene seconds, not render frames. blend:0 is a cut. */
  move?: Partial<Lens> & { seconds: number };
}
type Mark = Player | THREE.Vector3;

/** A continuity angle with a minimum dolly for the marks required by this shot.
 * An author chooses who/what matters; idle extras never pull the camera out.
 * Fit depends on aspect and actor height, not on an arbitrary global zoom. */
export function cover(s: ArtScene, marks: () => readonly Mark[], { yaw, radius, rise, fov = 50, roll = 0, blend = .28, margin = .38, focus, move }: Setup) {
  const t0 = s.t;
  const phase = () => move ? THREE.MathUtils.smoothstep(s.t - t0, 0, move.seconds) : 0;
  const lerp = THREE.MathUtils.lerp;
  const lens = () => lerp(fov, move?.fov ?? fov, phase());
  const bank = () => {
    const limit = s.g.camera.aspect < 1.25 ? .052 : .105;
    return THREE.MathUtils.clamp(lerp(roll, move?.roll ?? roll, phase()), -limit, limit);
  };
  const aim = new THREE.Vector3(), eye = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const ray = new THREE.Vector3(), right = new THREE.Vector3(), vertical = new THREE.Vector3(), local = new THREE.Vector3();
  const bounds = new THREE.Box3(), centers: THREE.Vector3[] = [], points: { at: THREE.Vector3; r: number }[] = [];
  const sample = () => {
    bounds.makeEmpty(); centers.length = points.length = 0;
    const subjects = marks();
    // A portrait may pick only the winning hand or face on a normal take.
    // While a narrow screen holds a lethal R, keep the fallen slot in that shot.
    const keepBoth = s.def.authoredResolution && s.g.camera.aspect < 1.25 && s.g.team?.holdingArtKO;
    const frame = (m: Mark) => {
      if (m instanceof THREE.Vector3) {
        bounds.expandByPoint(m); centers.push(m); points.push({ at: m, r: margin });
      } else if (m.root.visible) {
        const feet = m.pos.clone().addScaledVector(up, .09), head = joint(m, 'head').addScaledVector(up, .28);
        bounds.expandByPoint(feet); bounds.expandByPoint(head);
        centers.push(feet.clone().lerp(head, .64));
        points.push({ at: feet, r: m.radius * .7 + margin }, { at: head, r: m.radius * .86 + margin });
      }
    }
    for (const m of subjects) frame(m);
    if (keepBoth && !subjects.includes(s.c)) frame(s.c);
    if (keepBoth && !subjects.includes(s.v)) frame(s.v);
    if (bounds.isEmpty()) bounds.expandByPoint(s.v.center());
    if (focus && !keepBoth) aim.copy(focus()); else bounds.getCenter(aim);
    const u = phase();
    const angle = Math.atan2(s.fwd.x, s.fwd.z) + lerp(yaw, move?.yaw ?? yaw, u);
    const range = lerp(radius, move?.radius ?? radius, u), lift = lerp(rise, move?.rise ?? rise, u);
    const tilt = bank(), cos = Math.cos(tilt), sin = Math.sin(tilt);
    const tanV = Math.tan(THREE.MathUtils.degToRad(lens() * .5)), tanH = tanV * s.g.camera.aspect;
    const fit = (elevation: number) => {
      ray.set(Math.sin(angle) * range, elevation, Math.cos(angle) * range);
      let dist = ray.length(); ray.normalize();
      right.crossVectors(up, ray).normalize(); vertical.crossVectors(ray, right);
      for (const { at, r } of points) {
        local.copy(at).sub(aim);
        const x = local.dot(right), y = local.dot(vertical);
        dist = Math.max(dist, local.dot(ray) + Math.max((Math.abs(x * cos + y * sin) + r) / (tanH * .86), (Math.abs(y * cos - x * sin) + r) / (tanV * .78)));
      }
      eye.copy(aim).addScaledVector(ray, dist);
    };
    fit(lift);
    const sight = s.g.combatArena?.sight;
    if (sight && centers.some(p => sight.blocked(eye, p, true))) fit(lift + 3.4);
    return eye;
  };
  s.cam({ pos: sample, look: () => aim, fov: move ? lens : fov, blend, roll: move || roll ? bank : undefined, matchedLens: !!move || !!roll });
}
