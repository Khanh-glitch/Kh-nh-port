import type { Pose, V3, Joint } from './rig';

/** Mirror a pose left<->right (x stays, y/z flip) */
export function mirror(p: Pose): Pose {
  const o: Pose = {};
  const sw = (j: string) => (j.endsWith('L') ? j.slice(0, -1) + 'R' : j.endsWith('R') ? j.slice(0, -1) + 'L' : j);
  for (const k of Object.keys(p) as (keyof Pose)[]) {
    const v = p[k] as V3;
    if (k === 'P') { o.P = [-v[0], v[1], v[2]]; continue; }
    (o as Record<string, V3>)[sw(k)] = [v[0], -v[1], -v[2]];
  }
  return o;
}
export const merge = (...ps: Pose[]): Pose => Object.assign({}, ...ps);

/** torso twist (+ = turn left) and lean (+ = forward). Head counter-rotates. */
export const torso = (tw: number, lean = 0.1, side = 0): Pose => ({
  hips: [0, tw * 0.25, side * 0.3],
  spine: [lean * 0.5, tw * 0.35, side * 0.4],
  chest: [lean * 0.5, tw * 0.4, side * 0.3],
  neck: [0, -tw * 0.4, 0],
  head: [-lean * 0.9, -tw * 0.5, -side * 0.6],
});

// ---------- leg sets ----------
export const L_STANCE: Pose = { thighL: [-0.5, 0, 0.1], kneeL: [0.75, 0, 0], footL: [-0.25, 0, -0.1], thighR: [0.25, 0, -0.14], kneeR: [0.35, 0, 0], footR: [-0.6, 0, 0.14], P: [0, -0.09, 0] };
export const L_LUNGE: Pose = { thighL: [-0.95, 0, 0.12], kneeL: [1.05, 0, 0], footL: [-0.1, 0, -0.1], thighR: [0.55, 0, -0.12], kneeR: [0.2, 0, 0], footR: [-0.6, 0, 0.1], P: [0, -0.2, 0.08] };
export const L_LUNGE_R: Pose = mirror(L_LUNGE);
export const L_WIDE: Pose = { thighL: [-0.25, 0, 0.42], kneeL: [0.7, 0, 0], footL: [-0.45, 0, -0.42], thighR: [-0.25, 0, -0.42], kneeR: [0.7, 0, 0], footR: [-0.45, 0, 0.42], P: [0, -0.2, 0] };
export const L_CROUCH: Pose = { thighL: [-1.1, 0, 0.2], kneeL: [1.8, 0, 0], footL: [-0.7, 0, -0.2], thighR: [-0.3, 0, -0.2], kneeR: [1.7, 0, 0], footR: [-1.2, 0, 0.2], P: [0, -0.4, 0] };
export const L_TUCK: Pose = { thighL: [-1.4, 0, 0.15], kneeL: [1.9, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.7, 0, -0.15], kneeR: [1.7, 0, 0], footR: [-0.5, 0, 0], P: [0, 0.05, 0] };
export const L_AIR: Pose = { thighL: [-0.6, 0, 0.12], kneeL: [1.0, 0, 0], footL: [-0.2, 0, 0], thighR: [0.3, 0, -0.12], kneeR: [0.9, 0, 0], footR: [-0.3, 0, 0], P: [0, 0, 0] };
export const L_STAND: Pose = { thighL: [0, 0, 0.06], kneeL: [0.06, 0, 0], footL: [-0.06, 0, -0.06], thighR: [0.02, 0, -0.06], kneeR: [0.06, 0, 0], footR: [-0.08, 0, 0.06], P: [0, -0.01, 0] };
export const L_KICKBACK: Pose = { thighL: [-0.3, 0, 0.1], kneeL: [0.5, 0, 0], footL: [-0.2, 0, 0], thighR: [0.9, 0, -0.1], kneeR: [0.6, 0, 0], footR: [0.2, 0, 0], P: [0, -0.1, 0] };

// ---------- arm sets ----------
export const A_GUARD_R: Pose = { armR: [-0.75, 0.25, -0.5], elbowR: [-0.75, 0, 0], handR: [0.55, 0, -0.25] };
export const A_GUARD_L: Pose = mirror(A_GUARD_R);
export const A_SHEATH_L: Pose = { armL: [-0.15, -0.35, 0.25], elbowL: [-1.2, 0, 0], handL: [0.2, 0, 0] }; // hand on scabbard
export const A_HIGH_R: Pose = { armR: [-2.7, 0.1, -0.25], elbowR: [-0.4, 0, 0], handR: [1.3, 0, 0] };
export const A_HIGH_L: Pose = mirror(A_HIGH_R);
export const A_BACK_R: Pose = { armR: [0.9, 0, -0.35], elbowR: [-0.2, 0, 0], handR: [1.4, 0, 0] };
export const A_BACK_L: Pose = mirror(A_BACK_R);
export const A_LOW_R: Pose = { armR: [-0.35, 0.3, -0.35], elbowR: [-0.3, 0, 0], handR: [1.5, 0, 0] };
export const A_LOW_L: Pose = mirror(A_LOW_R);
export const A_THRUST_PREP_R: Pose = { armR: [0.5, 0, -0.3], elbowR: [-1.9, 0, 0], handR: [0.2, 0, 0] };
export const A_THRUST_R: Pose = { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [1.55, 0, 0] };
export const A_THRUST_L: Pose = mirror(A_THRUST_R);
export const A_THRUST_PREP_L: Pose = mirror(A_THRUST_PREP_R);
export const A_CROSS: Pose = { armR: [-1.4, 1.1, -0.2], elbowR: [-0.9, 0, 0], handR: [0.4, 0, 0.4], armL: [-1.25, -1.1, 0.2], elbowL: [-0.9, 0, 0], handL: [0.4, 0, -0.4] };
export const A_OUT: Pose = { armR: [0, -0.2, -1.45], elbowR: [-0.1, 0, 0], handR: [1.45, 0, 0], armL: [0, 0.2, 1.45], elbowL: [-0.1, 0, 0], handL: [1.45, 0, 0] };
export const A_CROSSED_IDLE: Pose = { armL: [-0.35, -1.25, 0.12], elbowL: [-1.85, 0, 0], handL: [0, 0, 0], armR: [-0.25, 1.25, -0.12], elbowR: [-1.75, 0, 0], handR: [0, 0, 0] };

// ---------- stances by sword style ----------
export const STANCE: Record<number, Pose> = {
  0: merge(torso(0, 0.02), L_STAND, A_CROSSED_IDLE),
  1: merge(torso(-0.3, 0.2), L_STANCE, A_GUARD_R, A_SHEATH_L),
  2: merge(torso(-0.15, 0.22), L_STANCE, A_GUARD_R, A_GUARD_L),
  3: merge(torso(-0.1, 0.28), L_STANCE, { armR: [-0.95, 0.5, -0.45], elbowR: [-0.6, 0, 0], handR: [0.6, 0, -0.5], armL: [-0.95, -0.5, 0.45], elbowL: [-0.6, 0, 0], handL: [0.6, 0, 0.5] }),
};

export const POSE_HURT: Pose = merge(torso(0.2, -0.4), L_STAND, { armR: [0.4, 0, -0.6], armL: [0.4, 0, 0.6], elbowR: [-0.6, 0, 0], elbowL: [-0.6, 0, 0], P: [0, -0.05, -0.05] });
export const POSE_DOWN: Pose = merge(torso(0, -0.2), { hips: [-1.45, 0, 0], thighL: [-0.3, 0, 0.2], thighR: [-0.1, 0, -0.2], kneeL: [0.4, 0, 0], armR: [-3.0, 0, -0.4], armL: [-3.0, 0, 0.4], P: [0, -0.85, 0] });
export const POSE_SHEATHE: Pose = merge(torso(0.2, 0.15), L_STANCE, { armR: [-0.7, 1.0, -0.2], elbowR: [-1.2, 0, 0], handR: [0.2, 0.3, 0], armL: [-0.2, -0.4, 0.25], elbowL: [-1.3, 0, 0], handL: [0.2, 0, 0] });

// ---------- procedural locomotion ----------
const OUT: Record<string, V3> = {};
function setJ(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }

/** run cycle. speed01: 0 walk -> 1 sprint. style>0 => swords trailed back */
export function locomotion(phase: number, speed01: number, style: number, lean: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.45 + speed01 * 0.5;
  setJ('hips', 0, s * 0.12, 0);
  setJ('spine', 0.1 + lean * 0.3 + speed01 * 0.15, -s * 0.08, 0);
  setJ('chest', 0.05 + speed01 * 0.1, -s * 0.12, 0);
  setJ('neck', 0, s * 0.1, 0);
  setJ('head', -0.15 - speed01 * 0.2, s * 0.06, 0);
  setJ('thighL', -s * amp - 0.1, 0, 0.05);
  setJ('kneeL', 0.25 + Math.max(0, c) * (0.6 + speed01 * 0.9), 0, 0);
  setJ('footL', -0.1 + s * 0.2, 0, 0);
  setJ('thighR', s * amp - 0.1, 0, -0.05);
  setJ('kneeR', 0.25 + Math.max(0, -c) * (0.6 + speed01 * 0.9), 0, 0);
  setJ('footR', -0.1 - s * 0.2, 0, 0);
  if (style === 0) {
    setJ('armL', s * 0.6 * amp, 0, 0.12); setJ('elbowL', -0.4 - speed01 * 0.6, 0, 0); setJ('handL', 0, 0, 0);
    setJ('armR', -s * 0.6 * amp, 0, -0.12); setJ('elbowR', -0.4 - speed01 * 0.6, 0, 0); setJ('handR', 0, 0, 0);
  } else {
    const tr = 0.4 + speed01 * 0.7;
    setJ('armR', tr + s * 0.15, 0, -0.35); setJ('elbowR', -0.25, 0, 0); setJ('handR', 1.3, 0, -0.2);
    if (style >= 2) { setJ('armL', tr - s * 0.15, 0, 0.35); setJ('elbowL', -0.25, 0, 0); setJ('handL', 1.3, 0, 0.2); }
    else { setJ('armL', -0.15, -0.35, 0.25); setJ('elbowL', -1.2, 0, 0); setJ('handL', 0.2, 0, 0); }
  }
  setJ('P', 0, -0.05 - speed01 * 0.06 + Math.abs(c) * (0.03 + speed01 * 0.04), 0);
  return { ...(OUT as Pose) };
}

export function idleBreath(base: Pose, t: number): Pose {
  const b = Math.sin(t * 2.2) * 0.025;
  const o: Pose = { ...base };
  const sp = base.spine || [0, 0, 0];
  const ch = base.chest || [0, 0, 0];
  o.spine = [sp[0] + b, sp[1], sp[2]];
  o.chest = [ch[0] - b * 0.5, ch[1], ch[2]];
  const P = base.P || [0, 0, 0];
  o.P = [P[0], P[1] + b * 0.4, P[2]];
  return o;
}
