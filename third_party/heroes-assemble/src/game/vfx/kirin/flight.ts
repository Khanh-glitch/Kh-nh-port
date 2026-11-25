import * as THREE from 'three';

import { KIRIN } from '../../arts/kirinScore';

export const { form: KIRIN_FORM, release: KIRIN_RELEASE, contact: KIRIN_CONTACT } = KIRIN;
export const HEAD_SCALE = 1.34;
const MUZZLE_Z = 1.89, MUZZLE_Y = -.29;
export const KIRIN_LENGTH = 28;
export const KIRIN_FLOOR = .13;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const fade = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
// time, arc-length fraction, velocity (fraction/s). The head almost holds as the jaw opens.
const pace = [[KIRIN_FORM, .389, .31], [1.64, .603, .255], [2.23, .754, .081], [KIRIN_RELEASE, .772, .045], [KIRIN_CONTACT, 1, .93]];
export function flightProgress(t: number) {
  if (t <= KIRIN_FORM) return pace[0][1];
  for (let i = 1; i < pace.length; i++) {
    const [end, b, db] = pace[i];
    if (t > end) continue;
    const [start, a, da] = pace[i - 1], dt = end - start, x = (t - start) / dt, x2 = x * x, x3 = x * x2;
    return (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * da * dt + (-2 * x3 + 3 * x2) * b + (x3 - x2) * db * dt;
  }
  return 1;
}

export interface FlightFrame { p: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; dir: THREE.Vector3 }
export const flightFrame = (): FlightFrame => ({ p: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), dir: new THREE.Vector3() });

/** One continuous path in encounter space. Every point on the taper follows the same rail
 * at a fixed distance behind the head. No transition from an orbit to an unrelated pillar. */
export class KirinFlight {
  readonly rail: THREE.CatmullRomCurve3;
  readonly length: number;
  readonly exit: THREE.Vector3;
  readonly ground = new THREE.Vector3();
  readonly touchdown: number;
  readonly submerged: number;
  private readonly descent: THREE.CubicBezierCurve3;
  private readonly descentLength: number;
  private readonly scratch = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();

  constructor(readonly origin: THREE.Vector3, readonly forward: THREE.Vector3, readonly right: THREE.Vector3, readonly contact: THREE.Vector3) {
    this.exit = this.offsetVector(-.39, -.915, -.105).normalize();
    const up = new THREE.Vector3().copy(right).addScaledVector(this.exit, -right.dot(this.exit)).normalize();
    up.crossVectors(this.exit, up);
    // Anchor the *mouth*, not the centre of the skull, at the exact hit position.
    const limit = contact.clone().addScaledVector(this.exit, -MUZZLE_Z * HEAD_SCALE).addScaledVector(up, -MUZZLE_Y * HEAD_SCALE);
    const lift = Math.max(0, contact.y - 1.20);
    const knots = [
      [-33, 20.5, -7], [-25, 16.5, -5.2], [-18, 15.5, -1.8], [-12.3, 17.7, .8],
      [-7.5, 21.5, -.2], [-2.2, 23.4, -2.8], [3.4, 22.7, -3.7],
      [7.8, 20.5, -.9], [10.8, 17.6, 2.1], [10.2, 14.1 + .18*lift, 3.2],
      [7.6, 11.1 + .53*lift, 2.3], [4.4, 8.7 + .94*lift, 1.3],
    ].map(([f, y, r]) => this.offsetVector(f, y, r).add(origin));
    knots.push(limit.clone().addScaledVector(this.exit, -3.75), limit);
    this.rail = new THREE.CatmullRomCurve3(knots);
    this.rail.arcLengthDivisions = 384;
    this.length = this.rail.getLength();
    const below = origin.clone().setY(-4.8);
    this.descent = new THREE.CubicBezierCurve3(limit, limit.clone().addScaledVector(this.exit, 2.3),
      origin.clone().setY(-1.45), below);
    this.descentLength = this.descent.getLength();
    // For an airborne opponent these are deliberately two events: contact with
    // the chest and entry at the actual floor, not a floating explosion plane.
    const f = flightFrame(), p = new THREE.Vector3();
    this.touchdown = this.crossing(t => this.muzzle(this.frame(this.headDistance(t), f), p).y <= KIRIN_FLOOR);
    this.ground.copy(this.muzzle(this.frame(this.headDistance(this.touchdown), f), p)).setY(KIRIN_FLOOR);
    this.submerged = this.crossing(t => this.point(this.headDistance(t) - KIRIN_LENGTH - 1.8, p).y < KIRIN_FLOOR - .35);
  }

  private offsetVector(f: number, y: number, r: number) { return new THREE.Vector3(0, y, 0).addScaledVector(this.forward, f).addScaledVector(this.right, r); }
  private crossing(passed: (t: number) => boolean) {
    let lo: number = KIRIN_CONTACT, hi = KIRIN_CONTACT + 1;
    for (let i = 0; i < 18; i++) { const mid = (lo + hi) * .5; if (passed(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  headDistance(t: number) {
    const d = this.length * flightProgress(t), age = Math.max(0, t - KIRIN_CONTACT);
    // Match incoming velocity at contact; pull the taper in along the same rail.
    return d + age * (this.length * .93 + age * 17);
  }
  point(distance: number, out: THREE.Vector3) {
    if (distance > this.length) {
      const d = distance - this.length;
      this.descent.getPointAt(clamp(d / this.descentLength), out);
      out.y -= Math.max(0, d - this.descentLength);
      return out;
    }
    const u = clamp(distance / this.length);
    this.rail.getPointAt(u, out);
    if (distance < 0) out.addScaledVector(this.rail.getTangentAt(0, this.tangent), distance);
    return out;
  }
  frame(distance: number, f: FlightFrame) {
    this.point(distance, f.p);
    if (Math.abs(distance - this.length) < .00001) f.dir.copy(this.exit);
    else {
      this.point(distance + .12, f.dir);
      this.point(distance - .12, this.scratch);
      f.dir.sub(this.scratch).normalize();
    }
    // The rail never travels parallel to this lateral reference, including the vertical dive.
    f.right.copy(this.right).addScaledVector(f.dir, -this.right.dot(f.dir)).normalize();
    f.up.crossVectors(f.dir, f.right);
    return f;
  }
  orient(f: FlightFrame, out: THREE.Quaternion) { return out.setFromRotationMatrix(this.matrix.makeBasis(f.right, f.up, f.dir)); }
  muzzle(f: FlightFrame, out: THREE.Vector3) { return out.copy(f.p).addScaledVector(f.dir, MUZZLE_Z * HEAD_SCALE).addScaledVector(f.up, MUZZLE_Y * HEAD_SCALE); }
}
