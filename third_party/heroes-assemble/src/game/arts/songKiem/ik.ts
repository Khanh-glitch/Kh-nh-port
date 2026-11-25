import * as THREE from 'three';
import type { Player } from '../../player';

/**
 * Analytic two-bone IK for the Song Kiếm choreography.
 *
 * The rig is a 17-joint box skeleton: armX (shoulder) → elbowX (-0.30) → handX (-0.27) → grip (-0.08).
 * Swords are parented to the grip with an identity quaternion, so the blade runs along the hand's +Z
 * axis. `aimBlade` solves shoulder + elbow + wrist so the real blade tip lands on a world target, with a
 * reach clamp, an elbow pole vector and a roll about the blade axis (flat of the blade / wrist turn).
 * The result is blended over the keyframed pose with weight `w`, so a slash always starts and ends in
 * authored poses and only the contact window is precise.
 */
const L1 = 0.3, L2 = 0.27 + 0.08, REACH = L1 + L2 - 0.02;
const DOWN = new THREE.Vector3(0, -1, 0), FWD = new THREE.Vector3(0, 0, 1);
const _S = new THREE.Vector3(), _H = new THREE.Vector3(), _E = new THREE.Vector3(), _d = new THREE.Vector3(), _pole = new THREE.Vector3();
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pw = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qe = new THREE.Quaternion(), _qh = new THREE.Quaternion();
const _v = new THREE.Vector3(), _roll = new THREE.Quaternion();

export interface Aim { reached: number; grip: THREE.Vector3; tip: THREE.Vector3 }
const out: Aim = { reached: 0, grip: new THREE.Vector3(), tip: new THREE.Vector3() };

/** Pose the right or left arm so sword `idx` has its tip on `target`. Returns the achieved grip/tip. */
export function aimBlade(p: Player, idx: number, side: 'R' | 'L', target: THREE.Vector3, o: { dir?: THREE.Vector3; w?: number; roll?: number; pole?: THREE.Vector3 } = {}): Aim {
  const w = o.w ?? 1;
  const rig = p.rig, sw = p.m.swords[idx];
  const bl = 0.13 + (sw?.len ?? 1);
  const arm = rig.j[`arm${side}`], elbow = rig.j[`elbow${side}`], hand = rig.j[`hand${side}`];
  if (!arm.parent) return out;
  arm.parent.updateWorldMatrix(true, false);
  arm.getWorldPosition(_S);
  // desired blade direction → grip position, clamped to what the arm can actually reach
  const dir = (o.dir ? _d.copy(o.dir) : _d.copy(target).sub(_S)).normalize();
  _H.copy(target).addScaledVector(dir, -bl);
  _v.copy(_H).sub(_S);
  const dist = Math.min(REACH, Math.max(0.16, _v.length()));
  _H.copy(_S).addScaledVector(_v.normalize(), dist);
  out.reached = 1 - Math.min(1, Math.max(0, (target.distanceTo(_v.copy(_H).addScaledVector(dir, bl))) / 2));
  // elbow position by the law of cosines + pole vector (elbow drops and goes outward)
  const root = p.root.quaternion;
  _pole.copy(o.pole ?? _v.set(side === 'R' ? -0.75 : 0.75, -0.65, -0.1).applyQuaternion(root));
  const sh = _v.copy(_H).sub(_S).normalize();
  const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  _pole.addScaledVector(sh, -_pole.dot(sh));
  if (_pole.lengthSq() < 1e-5) _pole.set(0, -1, 0).addScaledVector(sh, sh.y);
  _pole.normalize();
  _E.copy(_S).addScaledVector(sh, a).addScaledVector(_pole, h);
  // shoulder: bone -Y → elbow
  arm.parent.getWorldQuaternion(_pw);
  _v.copy(_E).sub(_S).normalize().applyQuaternion(_q0.copy(_pw).invert());
  _qa.setFromUnitVectors(DOWN, _v);
  // elbow: bone -Y → grip
  _q1.copy(_pw).multiply(_qa);
  _v.copy(_H).sub(_E).normalize().applyQuaternion(_q2.copy(_q1).invert());
  _qe.setFromUnitVectors(DOWN, _v);
  // wrist: blade +Z → dir, with roll about the blade
  _q2.copy(_q1).multiply(_qe);
  _v.copy(dir).applyQuaternion(_q0.copy(_q2).invert());
  _qh.setFromUnitVectors(FWD, _v);
  if (o.roll) _qh.multiply(_roll.setFromAxisAngle(FWD, o.roll));
  const i = ['armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR'].indexOf(`arm${side}`);
  void i;
  apply(p, arm, _qa, w); apply(p, elbow, _qe, w); apply(p, hand, _qh, w);
  out.grip.copy(_H); out.tip.copy(_H).addScaledVector(dir, bl);
  return out;
}

function apply(p: Player, joint: THREE.Object3D, q: THREE.Quaternion, w: number) {
  const idx = p.rig.list.indexOf(joint as THREE.Group);
  const base = p.rig.tq[idx];
  const mixed = _q0.copy(base).slerp(q, w);
  p.rig.tq[idx].copy(mixed);
  joint.quaternion.copy(mixed);
}

/** Make the posed skeleton current before IK reads the shoulder (after place/pose/yaw changes). */
export function syncRig(p: Player) { p.root.updateMatrixWorld(true); }

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
