import { add } from './moves';
import { merge, torso, L_CROUCH, L_TUCK, L_AIR, L_STAND } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ---------------- Garou's Pure Martial Arts Biomechanics: Coiled Center of Gravity, Hikite, Hip Torque ----------------
// Deep coiled martial arts stance: knees bent, front foot light for instant pivot, open clawed Water-Stream hands
export const L_MARTIAL: Pose = {
  thighL: [-0.62, 0.12, 0.22], kneeL: [0.96, 0, 0], footL: [-0.34, 0, -0.18],
  thighR: [0.36, -0.14, -0.24], kneeR: [0.58, 0, 0], footR: [-0.72, 0, 0.2],
  P: [0, -0.17, 0],
};
export const L_HORSE: Pose = {
  thighL: [-0.55, 0.2, 0.48], kneeL: [1.05, 0, 0], footL: [-0.5, 0, -0.42],
  thighR: [-0.55, -0.2, -0.48], kneeR: [1.05, 0, 0], footR: [-0.5, 0, 0.42],
  P: [0, -0.28, 0],
};
export const L_STEP_IN: Pose = {
  thighL: [-1.05, 0.08, 0.16], kneeL: [1.12, 0, 0], footL: [-0.08, 0, -0.12],
  thighR: [0.62, -0.1, -0.16], kneeR: [0.22, 0, 0], footR: [-0.68, 0, 0.14],
  P: [0, -0.22, 0.12],
};
export const L_STEP_IN_R: Pose = {
  thighR: [-1.05, -0.08, -0.16], kneeR: [1.12, 0, 0], footR: [-0.08, 0, 0.12],
  thighL: [0.62, 0.1, 0.16], kneeL: [0.22, 0, 0], footL: [-0.68, 0, -0.14],
  P: [0, -0.22, 0.12],
};
// Kick mechanics: support leg grounded & pivoted, kicking leg fully extended or chambered
export const L_FLY_KNEE_L: Pose = {
  thighL: [-1.95, 0.1, 0.12], kneeL: [2.05, 0, 0], footL: [-0.4, 0, 0],
  thighR: [0.45, 0, -0.12], kneeR: [0.65, 0, 0], footR: [-0.4, 0, 0],
  P: [0, 0.12, 0.1],
};
export const L_ROUNDHOUSE_R: Pose = {
  thighL: [-0.25, 0.25, 0.15], kneeL: [0.38, 0, 0], footL: [-0.15, 0, -0.12],
  thighR: [-1.78, -0.42, -0.62], kneeR: [0.1, 0, 0], footR: [0.42, 0, 0],
  P: [0, -0.02, 0.06],
};
export const L_HOOK_KICK_L: Pose = {
  thighR: [-0.25, -0.25, -0.15], kneeR: [0.38, 0, 0], footR: [-0.15, 0, 0.12],
  thighL: [-1.82, 0.42, 0.62], kneeL: [0.1, 0, 0], footL: [0.42, 0, 0],
  P: [0, -0.02, 0.06],
};
export const L_LOW_SWEEP: Pose = {
  thighL: [-1.35, 0.2, 0.3], kneeL: [1.95, 0, 0], footL: [-0.6, 0, -0.2],
  thighR: [-0.35, -0.35, -0.88], kneeR: [0.12, 0, 0], footR: [0.25, 0, 0.4],
  P: [0, -0.48, 0.06],
};
const L_AXE_RAISE: Pose = {
  thighL: [-0.18, 0, 0.1], kneeL: [0.28, 0, 0], footL: [-0.1, 0, 0],
  thighR: [-2.35, -0.08, -0.15], kneeR: [0.06, 0, 0], footR: [-0.35, 0, 0],
  P: [0, 0.06, 0],
};

// Arm poses: Water Stream open-claw guard, Hikite chambers, Corkscrew punches, Elbows, Double-Palm Fa-Jin
export const GA_WATER_GUARD: Pose = {
  // Lead left hand extended forward with curved flowing wrist; right hand coiled near cheek/ribs
  armL: [-1.18, -0.28, 0.32], elbowL: [-0.68, 0, 0], handL: [-0.45, 0.25, -0.25],
  armR: [-0.65, 0.42, -0.35], elbowR: [-1.58, 0, 0], handR: [-0.35, -0.2, 0.2],
};
export const GA_PUNCH_R: Pose = {
  // Right fist corkscrew straight punch + Left arm pulled tightly to hip (Karate Hikite!)
  armR: [-1.54, 0.08, -0.05], elbowR: [-0.04, 0, 0], handR: [0, 0, -1.5],
  armL: [0.48, -0.28, 0.32], elbowL: [-1.85, 0, 0], handL: [0, 0, 1.2],
};
export const GA_PUNCH_L: Pose = {
  // Left fist straight punch + Right arm pulled tightly to hip!
  armL: [-1.54, -0.08, 0.05], elbowL: [-0.04, 0, 0], handL: [0, 0, 1.5],
  armR: [0.48, 0.28, -0.32], elbowR: [-1.85, 0, 0], handR: [0, 0, -1.2],
};
export const GA_HOOK_L: Pose = {
  armL: [-1.35, -0.75, 0.55], elbowL: [-1.15, 0, 0], handL: [0, 0, 1.2],
  armR: [-0.55, 0.45, -0.35], elbowR: [-1.65, 0, 0], handR: [0, 0, 0],
};
export const GA_ELBOW_R: Pose = {
  armR: [-1.75, 0.65, -0.45], elbowR: [-2.05, 0, 0], handR: [0, 0, 0],
  armL: [0.4, -0.25, 0.35], elbowL: [-1.7, 0, 0], handL: [0, 0, 0],
};
export const GA_DOUBLE_CHAMBER: Pose = {
  armR: [0.58, 0.32, -0.38], elbowR: [-1.92, 0, 0], handR: [-0.4, 0, 0],
  armL: [0.58, -0.32, 0.38], elbowL: [-1.92, 0, 0], handL: [-0.4, 0, 0],
};
export const GA_DOUBLE_PALM: Pose = {
  armR: [-1.5, 0.18, -0.12], elbowR: [-0.08, 0, 0], handR: [-0.75, 0, 0],
  armL: [-1.5, -0.18, 0.12], elbowL: [-0.08, 0, 0], handL: [-0.75, 0, 0],
};
export const GA_UPPERCUT_R: Pose = {
  armR: [-2.35, 0.35, -0.22], elbowR: [-0.85, 0, 0], handR: [0, 0, 0],
  armL: [0.55, -0.3, 0.4], elbowL: [-1.75, 0, 0], handL: [0, 0, 0],
};
export const GA_REDIRECT_FLOW: Pose = {
  // Open-palm circular Water Stream deflection stance
  armL: [-1.35, 0.35, 0.48], elbowL: [-0.85, 0, 0], handL: [-0.65, 0.3, -0.3],
  armR: [-0.95, -0.45, -0.48], elbowR: [-1.05, 0, 0], handR: [-0.65, -0.3, 0.3],
};

export const GST: Record<number, Pose> = {
  0: merge(torso(-0.18, 0.08), L_STAND, {
    // Relaxed cocky Hero-Hunter slouch, hands loose & ready
    armL: [-0.22, -0.15, 0.24], elbowL: [-0.55, 0, 0], handL: [-0.2, 0, 0],
    armR: [-0.18, 0.15, -0.24], elbowR: [-0.5, 0, 0], handR: [-0.2, 0, 0],
  }),
  1: merge(torso(-0.36, 0.28, -0.06), L_MARTIAL, GA_WATER_GUARD),
  2: merge(torso(-0.28, 0.32, 0.06), L_MARTIAL, {
    armL: [-1.25, -0.35, 0.42], elbowL: [-0.75, 0, 0], handL: [-0.5, 0, 0],
    armR: [-1.05, 0.35, -0.42], elbowR: [-0.95, 0, 0], handR: [-0.5, 0, 0],
  }),
  3: merge(torso(0, 0.38), L_HORSE, GA_DOUBLE_CHAMBER),
};

/** Garou's Predator Locomotion: agile martial footwork at walk -> feral low-center-of-gravity wolf rush at sprint! */
const GOUT: Record<string, V3> = {};
function gj(j: Joint | 'P', x: number, y: number, z: number) { GOUT[j] = [x, y, z]; }
export function garouLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.54 + speed01 * 0.62;
  const feralLean = 0.22 + speed01 * 0.68; // deeply hunched predator sprint!
  gj('hips', 0.1 * speed01, s * 0.22, s * 0.06);
  gj('spine', feralLean * 0.55, -s * 0.16, 0);
  gj('chest', feralLean * 0.58, -s * 0.22, 0);
  gj('neck', -feralLean * 0.42, s * 0.12, 0);
  gj('head', -feralLean * 0.7, s * 0.08, 0);
  gj('thighL', -s * amp - 0.24, 0, 0.08);
  gj('kneeL', 0.38 + Math.max(0, c) * (0.72 + speed01 * 1.0), 0, 0);
  gj('footL', -0.18 + s * 0.24, 0, 0);
  gj('thighR', s * amp - 0.24, 0, -0.08);
  gj('kneeR', 0.38 + Math.max(0, -c) * (0.72 + speed01 * 1.0), 0, 0);
  gj('footR', -0.18 - s * 0.24, 0, 0);
  if (speed01 > 0.4) {
    // Feral Wolf Rush: arms clawing forward-and-back rhythmically low to the ground!
    gj('armL', -0.45 + s * 0.85, -0.15, 0.36);
    gj('elbowL', -0.65 - Math.max(0, -s) * 0.5, 0, 0);
    gj('handL', -0.45, 0, 0);
    gj('armR', -0.45 - s * 0.85, 0.15, -0.36);
    gj('elbowR', -0.65 - Math.max(0, s) * 0.5, 0, 0);
    gj('handR', -0.45, 0, 0);
  } else {
    // Martial prowl: hands kept up in flowing Water Stream guard
    gj('armL', -1.05 + s * 0.2, -0.25, 0.3);
    gj('elbowL', -0.85, 0, 0);
    gj('handL', -0.4, 0, 0);
    gj('armR', -0.65 - s * 0.2, 0.35, -0.32);
    gj('elbowR', -1.45, 0, 0);
    gj('handR', -0.3, 0, 0);
  }
  gj('P', 0, -0.12 - speed01 * 0.16 + Math.abs(c) * 0.055, 0);
  return { ...(GOUT as Pose) };
}

/** Razor-close Martial Slip-Weave & Pivot Pose (ducks & weaves laterally off the centerline!) */
export function garouWeavePose(back: boolean, sideSign: number, k: number): Pose {
  const dip = Math.sin(k * Math.PI);
  if (back) {
    return merge(torso(0.35 * sideSign, -0.38, -0.25 * sideSign), L_MARTIAL, GA_REDIRECT_FLOW, { P: [0.12 * sideSign * dip, -0.22, -0.14] });
  }
  return merge(
    torso(0.75 * sideSign * dip, 0.52, 0.65 * sideSign * dip),
    L_CROUCH,
    GA_WATER_GUARD,
    { P: [0.24 * sideSign * dip, -0.34 * dip - 0.12, 0.08] },
  );
}

export const GAROU_COIL_CHARGE: Pose = merge(torso(-0.55, 0.32), L_HORSE, GA_DOUBLE_CHAMBER);

const G1 = GST[1];
const CYAN = 0x2ce8ff, WHIRL = 0x80ffdf, CRIM = 0xff2e58;

// ======================= 1. BASE CHAIN: Water Stream Rock Smashing Fist (Lưu Thủy Nham Toái Quyền) =======================
add({
  id: 'g_sui1', name: 'Ryūsui · Khai Chưởng Đột Quyền', vi: 'Lưu Thủy · Gạt Đòn Thẳng Quyền', style: 1, dur: 0.38, cancel: 0.18, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0.65, 0.22), L_MARTIAL, { armL: [-1.35, 0.4, 0.35], elbowL: [-0.45, 0, 0], armR: [0.48, 0.3, -0.32], elbowR: [-1.85, 0, 0] })],
    [0.1, merge(torso(-0.88, 0.38), L_STEP_IN, GA_PUNCH_R)],
    [0.38, G1],
  ],
  motion: [[0, 0.12, 5.5]], approach: 1.7, rate: 28,
  hits: [{
    t: 0.1, range: 2.65, arc: 85, dmg: 8, kb: 2.2, react: 'light', stop: 0.045,
    vfx: 'waterPalm',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.1, col: CYAN, y: 1.25 },
  }],
});

add({
  id: 'g_sui2', name: 'Ryūsui · Chuyển Trụ Liên Trửu', vi: 'Lưu Thủy · Đổi Trụ Móc Sườn & Chỏ', style: 1, dur: 0.48, cancel: 0.25, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(-0.7, 0.32, -0.2), L_STEP_IN, GA_PUNCH_R)],
    [0.11, merge(torso(0.85, 0.38, 0.22), L_STEP_IN_R, GA_HOOK_L)],
    [0.22, merge(torso(-0.92, 0.34, -0.15), L_STEP_IN, GA_ELBOW_R)],
    [0.48, G1],
  ],
  motion: [[0, 0.24, 5.0]], approach: 1.65, rate: 28,
  hits: [
    { t: 0.11, range: 2.6, arc: 95, dmg: 5, kb: 1.0, react: 'light', stop: 0.035, fx: { roll: 0.15, a0: -115, a1: 75, r: 1.85, col: CYAN } },
    { t: 0.22, range: 2.65, arc: 95, dmg: 7, kb: 2.6, up: 2.5, react: 'heavy', stop: 0.06, sfx: 'heavy', fx: { roll: -0.75, a0: -105, a1: 95, r: 1.95, col: 0xffffff } },
  ],
});

add({
  id: 'g_sui3', name: 'Ryūsui · Liên Hoàn Bát Quyền', vi: 'Lưu Thủy · Cơn Lốc Liên Quyền', style: 2, dur: 0.68, cancel: 0.44, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(-0.75, 0.36), L_HORSE, GA_PUNCH_R)],
    [0.11, merge(torso(0.78, 0.38), L_HORSE, GA_PUNCH_L)],
    [0.21, merge(torso(-0.8, 0.4), L_STEP_IN, GA_PUNCH_R)],
    [0.31, merge(torso(0.8, 0.4), L_STEP_IN_R, GA_PUNCH_L)],
    [0.41, merge(torso(-0.85, 0.44), L_STEP_IN, GA_ELBOW_R)],
    [0.68, G1],
  ],
  motion: [[0, 0.42, 3.8]], approach: 1.6, rate: 32,
  hits: [
    { t: 0.08, range: 2.75, arc: 90, dmg: 3, kb: 0.5, react: 'light', stop: 0.025, vfx: 'waterBarrage' },
    { t: 0.16, range: 2.75, arc: 90, dmg: 3, kb: 0.5, react: 'light', stop: 0.025 },
    { t: 0.24, range: 2.8, arc: 90, dmg: 4, kb: 0.6, react: 'light', stop: 0.025 },
    { t: 0.32, range: 2.8, arc: 90, dmg: 4, kb: 0.6, react: 'light', stop: 0.025 },
    { t: 0.41, range: 2.95, arc: 100, dmg: 7, kb: 3.2, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'waterPalm', fx: { roll: 0.08, a0: -120, a1: 100, r: 2.2, col: CYAN, w: 1.25 } },
  ],
});

add({
  id: 'g_sui4', name: 'Gansai · Phá Sơn Song Chưởng', vi: 'Nham Toái · Kình Lực Xuyên Sơn', style: 3, dur: 0.82, cancel: 0.52, finisher: true, armor: true, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0, 0.15), L_HORSE, GA_DOUBLE_CHAMBER)],
    [0.18, merge(torso(0, 0.08), L_HORSE, GA_DOUBLE_CHAMBER)],
    [0.28, merge(torso(0, 0.68), L_STEP_IN, GA_DOUBLE_PALM)],
    [0.82, G1],
  ],
  motion: [[0.14, 0.29, 7.5]], approach: 1.9, rate: 28,
  hits: [{
    t: 0.28, range: 3.6, arc: 95, dmg: 18, kb: 10.5, up: 3.5, react: 'knock', stop: 0.14, shake: 0.75, sfx: 'huge',
    vfx: 'faJin',
  }],
  flash: 0.28, ring: 0.28,
});

// ======================= 2. RUSH CHAIN (→ + J): Predator Takedown & Bone-Shattering Kicks =======================
add({
  id: 'g_wolf_knee', name: 'Ngạ Lang Bộ · Phi Tất Kích', vi: 'Săn Mồi · Lên Gối Tốc Độ Cao', style: 1, dur: 0.44, cancel: 0.23, martial: true, limbs: ['FL', 'R'],
  keys: [
    [0, merge(torso(-0.3, 0.68), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.12, merge(torso(0.35, -0.22), L_FLY_KNEE_L, GA_PUNCH_R)],
    [0.44, G1],
  ],
  hop: [0.04, 0.28, 0.85],
  motion: [[0, 0.15, 8.5]], approach: 1.8, reach: 36, rate: 28,
  hits: [{
    t: 0.12, range: 2.85, arc: 70, dmg: 9, kb: 3.5, up: 3, react: 'heavy', stop: 0.06, sfx: 'heavy',
    vfx: 'machPunch',
  }],
});

add({
  id: 'g_mawashi', name: 'Senpū · Thiết Trảm Hoành Cước', vi: 'Toàn Phong · Đá Vòng Cầu Xé Gió', style: 2, dur: 0.5, cancel: 0.27, martial: true, limbs: ['FR', 'L'],
  keys: [
    [0, merge(torso(-0.65, 0.15), L_MARTIAL, GA_WATER_GUARD)],
    [0.14, merge(torso(0.95, -0.28, -0.35), L_ROUNDHOUSE_R, { armL: [0.55, 0, 0.5], armR: [-0.8, 0, -0.5] })],
    [0.5, G1],
  ],
  spin: [0.02, 0.22, 0.5],
  motion: [[0, 0.16, 4.5]], approach: 2.0, rate: 28,
  hits: [{
    t: 0.14, range: 3.15, arc: 115, dmg: 10, kb: 3.8, react: 'heavy', stop: 0.07, sfx: 'heavy',
    vfx: 'whirlKick',
    fx: { roll: 0.18, a0: -125, a1: 105, r: 2.4, w: 0.85, col: WHIRL, y: 1.2 },
  }],
});

add({
  id: 'g_sweep_axe', name: 'Phá Trụ · Quét Cẳng Chẻ Gót', vi: 'Quét Trụ Hạ Bàn & Bổ Gót', style: 2, dur: 0.68, cancel: 0.44, martial: true, limbs: ['FR', 'FL'],
  keys: [
    [0, merge(torso(-0.8, 0.45), L_LOW_SWEEP, { armL: [0.4, 0, 0.6], armR: [-0.8, 0, -0.4] })],
    [0.14, merge(torso(0.75, 0.35), L_LOW_SWEEP, GA_WATER_GUARD)],
    [0.25, merge(torso(0, -0.42), L_AXE_RAISE, GA_DOUBLE_CHAMBER)],
    [0.37, merge(torso(0, 0.65), L_STEP_IN_R, GA_DOUBLE_PALM)],
    [0.68, G1],
  ],
  hop: [0.16, 0.37, 1.05],
  motion: [[0, 0.36, 4.2]], approach: 1.9, rate: 28,
  hits: [
    { t: 0.12, range: 2.9, arc: 120, dmg: 6, kb: 1.0, up: 4.5, react: 'launch', stop: 0.045, fx: { roll: 0.05, a0: -120, a1: 100, r: 2.1, col: CYAN, y: 0.35 } },
    { t: 0.36, range: 3.1, arc: 90, dmg: 11, kb: 4.5, up: -8, react: 'slam', stop: 0.09, shake: 0.55, sfx: 'huge', vfx: 'axeSlam', fx: { roll: Math.PI / 2, a0: 125, a1: -65, r: 2.5, col: WHIRL } },
  ],
});

add({
  id: 'g_cross_fin', name: 'Kōga · Song Long Đột Phá', vi: 'Giao Long Sát Thần · Song Quyền Hợp Kích', style: 3, dur: 0.84, cancel: 0.54, finisher: true, armor: true, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(-0.5, 0.25), L_HORSE, GA_REDIRECT_FLOW)],
    [0.2, merge(torso(0.5, 0.2), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.32, merge(torso(0, 0.65), L_STEP_IN, GA_DOUBLE_PALM)],
    [0.84, G1],
  ],
  motion: [[0.18, 0.33, 14]], approach: 2.2, rate: 28,
  hits: [{
    t: 0.32, range: 3.5, arc: 100, dmg: 19, kb: 12, up: 4, react: 'knock', stop: 0.14, shake: 0.8, sfx: 'huge',
    vfx: 'crossFang',
    fx: [
      { roll: 0.72, a0: -120, a1: 110, r: 2.6, w: 1.2, col: CYAN },
      { roll: -0.72, a0: 120, a1: -110, r: 2.6, w: 1.2, col: CRIM },
    ],
  }],
  flash: 0.32, ring: 0.32,
});

// ======================= 3. SIDE CHAIN (↔ + J): Whirlwind Iron Cutting Fist (Toàn Phong Thiết Trảm Quyền) =======================
add({
  id: 'g_pivot_hook', name: 'Senpū · Lách Trụ Móc Gót', vi: 'Toàn Phong · Đổi Góc Đá Móc', style: 2, dur: 0.48, cancel: 0.25, martial: true, limbs: ['FL', 'R'],
  keys: [
    [0, merge(torso(0.75, 0.25), L_MARTIAL, GA_WATER_GUARD)],
    [0.15, merge(torso(-0.95, -0.25, 0.38), L_HOOK_KICK_L, { armR: [0.55, 0, -0.5], armL: [-0.7, 0, 0.4] })],
    [0.48, G1],
  ],
  strafe: [0, 0.22, 10.5], approach: 2.0, rate: 28,
  hits: [{
    t: 0.15, range: 3.1, arc: 115, dmg: 8, kb: 2.8, react: 'light', stop: 0.05,
    vfx: 'whirlKick',
    fx: { roll: -0.22, a0: 125, a1: -100, r: 2.35, w: 0.85, col: WHIRL },
  }],
});

add({
  id: 'g_tornado_kick', name: 'Senpū · Cuồng Phong Toàn Cước', vi: 'Toàn Phong · Liên Hoàn Cước 360°', style: 2, dur: 0.64, cancel: 0.4, martial: true, limbs: ['FR', 'FL'],
  keys: [
    [0, merge(torso(-0.6, 0.2), L_CROUCH, GA_WATER_GUARD)],
    [0.18, merge(torso(0.8, -0.25, -0.35), L_ROUNDHOUSE_R, { armL: [0.5, 0, 0.6], armR: [0.5, 0, -0.6] })],
    [0.36, merge(torso(-0.8, -0.25, 0.35), L_HOOK_KICK_L, { armL: [0.5, 0, 0.6], armR: [0.5, 0, -0.6] })],
    [0.64, G1],
  ],
  spin: [0.03, 0.4, 1],
  hop: [0.06, 0.38, 0.95],
  strafe: [0, 0.24, -9.0], approach: 1.8, rate: 28,
  hits: [
    { t: 0.17, range: 3.15, arc: 180, radial: true, dmg: 6, kb: 0.8, up: 3.5, react: 'light', fx: { roll: 0.15, a0: -180, a1: 180, r: 2.3, col: WHIRL } },
    { t: 0.35, range: 3.3, arc: 180, radial: true, dmg: 8, kb: 4, up: 3.5, react: 'heavy', stop: 0.08, sfx: 'heavy', vfx: 'whirlKick', fx: { roll: -0.15, a0: -180, a1: 180, r: 2.55, col: CYAN } },
  ],
});

add({
  id: 'g_rankyaku', name: 'Senpū · Chân Không Thiết Nhận', vi: 'Toàn Phong · Cước Khí Cắt Sắt', style: 2, dur: 0.7, cancel: 0.44, finisher: true, martial: true, limbs: ['FR'],
  keys: [
    [0, merge(torso(-0.85, 0.15), L_MARTIAL, GA_DOUBLE_CHAMBER)],
    [0.2, merge(torso(1.0, -0.3, -0.4), L_ROUNDHOUSE_R, { armL: [0.5, 0, 0.5], armR: [-0.9, 0, -0.4] })],
    [0.7, G1],
  ],
  hits: [{
    t: 0.2, range: 3.3, arc: 120, dmg: 10, kb: 6, react: 'heavy', stop: 0.08, sfx: 'heavy',
    vfx: 'whirlKick',
    fx: { roll: 0.22, a0: -130, a1: 110, r: 2.7, w: 1.1, col: WHIRL },
  }],
  proj: [{ t: 0.2, kind: 'airBlade', count: 2, spread: 0.24, dmg: 11, speed: 27, range: 22, react: 'heavy' }],
  flash: 0.2, rate: 28,
});

// ======================= 4. BACK + J: Water Stream Force Redirection (Tá Lực Đả Lực!) =======================
add({
  id: 'g_redirect', name: 'Ryūsui · Tá Lực Đả Lực', vi: 'Lưu Thủy Hóa Giải — Chuyển Hướng Lực', style: 1, dur: 0.78, cancel: 0.5, special: 'redirect', martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0.45, -0.05), L_HORSE, GA_REDIRECT_FLOW)],
    [0.22, merge(torso(-0.45, -0.08), L_HORSE, {
      armL: [-0.95, -0.45, 0.48], elbowL: [-1.05, 0, 0], handL: [-0.65, 0.3, -0.3],
      armR: [-1.35, 0.35, -0.48], elbowR: [-0.85, 0, 0], handR: [-0.65, -0.3, 0.3],
    })],
    [0.78, G1],
  ],
  motion: [[0, 0.14, -2.2]], rate: 26,
});

add({
  id: 'g_redirect_strike', name: 'Ryūsui · Nghịch Chuyển Phản Phá', vi: 'Gấp Đôi Lực Phản Kích!', style: 3, dur: 0.84, cancel: 0.54, special: 'counter', invuln: [0, 0.55], cine: true, martial: true, limbs: ['R', 'L'],
  keys: [
    [0, merge(torso(0.75, 0.45), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.18, merge(torso(-0.95, -0.28), L_STEP_IN, GA_UPPERCUT_R)],
    [0.84, G1],
  ],
  hits: [{
    t: 0.18, range: 3.5, arc: 125, dmg: 22, kb: 2.0, up: 13.5, react: 'launch', stop: 0.16, shake: 0.85, sfx: 'huge',
    vfx: 'faJin',
    fx: [{ roll: Math.PI / 2 - 0.15, a0: -85, a1: 130, r: 2.5, w: 1.4, col: CYAN }],
  }],
  slowmo: [0.18, 0.48, 0.25], rate: 30,
});

// ======================= 5. AIR CHAIN: Aerial Martial Arts =======================
add({
  id: 'g_air1', name: 'Không Kích · Phi Tất', vi: 'Không Trung Đột Tất I', style: 1, dur: 0.35, cancel: 0.17, air: true, hover: true, martial: true, limbs: ['FL', 'R'],
  keys: [
    [0, merge(torso(0.4, 0.1), L_AIR, GA_WATER_GUARD)],
    [0.09, merge(torso(-0.65, 0.2), L_FLY_KNEE_L, GA_PUNCH_R)],
    [0.35, merge(G1, L_AIR)],
  ],
  approach: 1.8,
  hits: [{ t: 0.09, range: 2.6, arc: 95, dmg: 6, kb: 0.8, up: 5.8, react: 'light', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 1.9, col: CYAN } }],
});

add({
  id: 'g_air2', name: 'Không Kích · Song Móc Quyền', vi: 'Không Trung Liên Quyền II', style: 1, dur: 0.38, cancel: 0.19, air: true, hover: true, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(-0.6, 0.1), L_TUCK, GA_PUNCH_R)],
    [0.1, merge(torso(0.75, 0.25), L_AIR, GA_HOOK_L)],
    [0.38, merge(G1, L_AIR)],
  ],
  approach: 1.8,
  hits: [{ t: 0.1, range: 2.65, arc: 105, dmg: 7, kb: 0.8, up: 5.8, react: 'light', fx: { roll: -0.25, a0: -115, a1: 95, r: 2.0, col: CYAN } }],
});

add({
  id: 'g_air3', name: 'Senpū · Không Toàn Cước', vi: 'Không Trung Bão Cước III', style: 2, dur: 0.45, cancel: 0.25, air: true, hover: true, martial: true, limbs: ['FR', 'FL'],
  keys: [
    [0, merge(torso(0.5, 0.1), L_TUCK, GA_WATER_GUARD)],
    [0.24, merge(torso(-0.5, -0.15), L_ROUNDHOUSE_R, GA_WATER_GUARD)],
    [0.45, merge(G1, L_AIR)],
  ],
  spin: [0.02, 0.28, 1],
  hits: [
    { t: 0.11, range: 2.9, arc: 180, radial: true, dmg: 5, kb: 0.5, up: 5.5, react: 'light', fx: { roll: 0.2, a0: -180, a1: 180, r: 2.1, col: WHIRL } },
    { t: 0.23, range: 2.9, arc: 180, radial: true, dmg: 6, kb: 0.5, up: 6.2, react: 'light', vfx: 'whirlKick', fx: { roll: -0.2, a0: -180, a1: 180, r: 2.2, col: CYAN } },
  ],
});

add({
  id: 'g_air4', name: 'Quái Lực · Thiên Chùy Cước', vi: 'Thiên Chùy Bổ Gót', style: 3, dur: 0.7, cancel: 0.48, air: true, special: 'dive', finisher: true, martial: true, limbs: ['FR'],
  keys: [
    [0, merge(torso(0, -0.45), L_AXE_RAISE, GA_DOUBLE_CHAMBER)],
    [0.14, merge(torso(0, 0.85), L_ROUNDHOUSE_R, GA_DOUBLE_PALM)],
    [0.7, G1],
  ],
  vy: [0.12, -29],
  hits: [{ t: 0.14, range: 2.9, arc: 95, dmg: 10, kb: 2, up: -19, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'axeSlam', fx: { roll: Math.PI / 2, a0: 125, a1: -65, r: 2.3, col: CRIM } }],
});

// ======================= 6. CONTEXT & CHARGED MOVES =======================
add({
  id: 'g_slip_blow', name: 'Săn Mồi · Lách Đòn Thốn Quyền', vi: 'Lách Sát Sườn — Thốn Quyền Xuyên Tâm', style: 1, dur: 0.5, cancel: 0.28, invuln: [0, 0.22], martial: true, limbs: ['R'],
  keys: [
    [0, merge(torso(0.65, 0.62, 0.45), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.15, merge(torso(-0.9, 0.45), L_STEP_IN, GA_PUNCH_R)],
    [0.5, G1],
  ],
  dash: [{ t0: 0.02, t1: 0.15, extra: 2.0, max: 9.5, dmg: 13, react: 'heavy', kb: 4.5 }],
  rate: 30,
});

add({
  id: 'g_mach_punch', name: 'Cực Hạn · Siêu Thanh Áp Suất Quyền', vi: 'Cú Đấm Xé Toạc Áp Suất Không Khí', style: 3, dur: 0.9, cancel: 0.58, armor: true, martial: true, limbs: ['R'],
  keys: [
    [0, merge(torso(0.75, 0.25), L_HORSE, GA_DOUBLE_CHAMBER)],
    [0.24, merge(torso(0.9, 0.2), L_HORSE, GA_DOUBLE_CHAMBER)],
    [0.33, merge(torso(-1.05, 0.55), L_STEP_IN, GA_PUNCH_R)],
    [0.9, G1],
  ],
  motion: [[0.2, 0.33, 6.5]],
  hits: [{
    t: 0.33, range: 3.6, arc: 85, dmg: 15, kb: 8, react: 'knock', stop: 0.13, shake: 0.85, sfx: 'huge',
    vfx: 'machPunch',
  }],
  proj: [{ t: 0.33, kind: 'fistWave', dmg: 26, speed: 32, range: 22, react: 'knock' }],
  flash: 0.33, ring: 0.33, rate: 30,
});

// ======================= 7. MARTIAL ARTS & AWAKENED SKILLS (K) =======================
add({
  id: 'g_roaring_stream', name: 'Ryūsui · Vạn Trọng Cuồng Ba', vi: 'Lưu Thủy Nham Toái · Liên Hoàn Thập Kích', style: 2, dur: 1.04, cancel: 0.74, skill: true, cd: 4.5, armor: true, martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0.6, 0.3), L_CROUCH, GA_WATER_GUARD)],
    [0.16, merge(torso(-0.85, 0.4), L_STEP_IN, GA_PUNCH_R)],
    [0.3, merge(torso(0.85, 0.4), L_STEP_IN_R, GA_PUNCH_L)],
    [0.44, merge(torso(-0.85, 0.42), L_STEP_IN, GA_ELBOW_R)],
    [0.58, merge(torso(0.85, 0.42), L_STEP_IN_R, GA_HOOK_L)],
    [0.74, merge(torso(0, 0.65), L_STEP_IN, GA_DOUBLE_PALM)],
    [1.04, G1],
  ],
  motion: [[0.06, 0.74, 6.2]], approach: 2.0, rate: 34,
  hits: [
    ...[0.14, 0.24, 0.34, 0.44, 0.54, 0.63].map((t) => ({
      t, range: 3.0, arc: 105, dmg: 4, kb: 0.8, up: 1.5, react: 'light' as const, stop: 0.025,
      vfx: (t === 0.14 || t === 0.44) ? ('waterBarrage' as const) : undefined,
    })),
    {
      t: 0.74, range: 3.5, arc: 115, dmg: 13, kb: 9.5, up: 4.5, react: 'knock', stop: 0.13, shake: 0.75, sfx: 'huge',
      vfx: 'faJin',
    },
  ],
  ring: 0.74,
});

add({
  id: 'g_fang_breaker', name: 'Ngạ Lang · Thiết Sơn Khảo Thăng Quyền', vi: 'Phá Giáp Húc Vai & Thăng Thiên Quyền', style: 3, dur: 0.88, cancel: 0.56, skill: true, cd: 5.0, armor: true, martial: true, limbs: ['R', 'L'],
  keys: [
    [0, merge(torso(-0.6, 0.45), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.2, merge(torso(-0.95, 0.55, -0.35), L_STEP_IN, { armR: [-0.6, 0.8, -0.2], elbowR: [-1.7, 0, 0], armL: [0.5, -0.3, 0.4] })],
    [0.36, merge(torso(0.85, -0.35), L_STEP_IN, GA_UPPERCUT_R)],
    [0.88, G1],
  ],
  motion: [[0.06, 0.24, 15.5], [0.24, 0.36, 4.0]], approach: 2.2,
  hop: [0.24, 0.5, 1.25], rate: 30,
  hits: [
    { t: 0.19, range: 2.9, arc: 95, dmg: 9, kb: 2.0, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'machPunch' },
    { t: 0.35, range: 3.2, arc: 100, dmg: 15, kb: 1.8, up: 14.5, react: 'launch', stop: 0.13, shake: 0.7, sfx: 'huge', vfx: 'faJin', fx: { roll: Math.PI / 2, a0: -85, a1: 130, r: 2.5, col: CRIM, w: 1.3 } },
  ],
  flash: 0.35,
});

add({
  id: 'g_iron_tempest', name: 'Senpū · Thiết Trảm Phong Bạo', vi: 'Toàn Phong · Ba Lưỡi Gió Cắt Sắt', style: 2, dur: 0.76, cancel: 0.48, skill: true, cd: 5.0, martial: true, limbs: ['FR', 'FL'],
  keys: [
    [0, merge(torso(-0.8, 0.1), L_CROUCH, GA_WATER_GUARD)],
    [0.24, merge(torso(0.9, -0.32, -0.35), L_ROUNDHOUSE_R, GA_WATER_GUARD)],
    [0.76, G1],
  ],
  hop: [0.04, 0.38, 1.1],
  motion: [[0, 0.2, -7.5]],
  proj: [{ t: 0.24, kind: 'airBlade', count: 3, spread: 0.28, dmg: 11, speed: 29, range: 24, react: 'heavy' }],
  flash: 0.24, rate: 28,
});

add({
  id: 'g_adaptive_blitz', name: 'Thích Nghi · Bắt Bài Đột Kích', vi: 'Lách Qua Đòn — Móc Thận & Đánh Chỏ', style: 2, dur: 0.82, cancel: 0.52, skill: true, cd: 5.5, invuln: [0, 0.36], martial: true, limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0.7, 0.58, 0.5), L_CROUCH, GA_WATER_GUARD)],
    [0.18, merge(torso(-0.85, 0.45, -0.35), L_STEP_IN, GA_HOOK_L)],
    [0.34, merge(torso(0.95, 0.38), L_STEP_IN_R, GA_ELBOW_R)],
    [0.82, G1],
  ],
  dash: [
    { t0: 0.02, t1: 0.16, extra: 1.8, max: 10.5, dmg: 9, react: 'heavy', kb: 1.5, angle: 0.38 },
    { t0: 0.2, t1: 0.34, extra: 2.2, max: 8.5, dmg: 15, react: 'knock', kb: 9, up: 4, angle: -0.38 },
  ],
  rate: 30,
});

add({
  id: 'g_crater_stomp', name: 'Quái Nhân · Băng Địa Chấn Cước', vi: 'Giẫm Nát Mặt Đất Từ Trên Không', style: 3, dur: 0.84, cancel: 0.54, air: true, special: 'dive', skill: true, cd: 4.0, armor: true, big: true, martial: true, limbs: ['FR', 'FL'],
  keys: [
    [0, merge(torso(0, -0.35), L_TUCK, GA_DOUBLE_CHAMBER)],
    [0.16, merge(torso(0, 0.78), L_HORSE, GA_DOUBLE_PALM)],
    [0.84, G1],
  ],
  vy: [0.14, -35], flash: 0.14,
  hits: [{ t: 0.16, range: 3.4, arc: 120, dmg: 12, kb: 2, up: -22, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'axeSlam' }],
});

add({
  id: 'g_dragon_slayer', name: 'Ōgi: Kōga Ryūsatsuken', vi: 'Tuyệt Học · Giao Long Sát Thần Quyền', style: 3, dur: 1.38, cancel: 1.02, skill: true, cd: 8.5, armor: true, invuln: [0.26, 1.0], cine: true, martial: true, limbs: ['L', 'R', 'FR', 'FL'],
  keys: [
    [0, merge(torso(0, 0.18), L_HORSE, GA_REDIRECT_FLOW)],
    [0.32, merge(torso(-0.5, 0.35), L_CROUCH, GA_DOUBLE_CHAMBER)],
    [0.48, merge(torso(0.85, 0.45), L_STEP_IN, GA_PUNCH_L)],
    [0.64, merge(torso(-0.85, 0.45), L_STEP_IN_R, GA_PUNCH_R)],
    [0.8, merge(torso(0.9, -0.25), L_ROUNDHOUSE_R, GA_WATER_GUARD)],
    [1.0, merge(torso(0, 0.68), L_STEP_IN, GA_DOUBLE_PALM)],
    [1.38, G1],
  ],
  dash: [
    { t0: 0.34, t1: 0.48, extra: 2.8, max: 11.5, dmg: 9, react: 'heavy', kb: 1, angle: 0.42 },
    { t0: 0.52, t1: 0.64, extra: 2.8, max: 11.5, dmg: 9, react: 'heavy', kb: 1, angle: -0.48 },
    { t0: 0.68, t1: 0.8, extra: 2.4, max: 11.5, dmg: 10, react: 'heavy', kb: 1, angle: 0.25 },
  ],
  hits: [{
    t: 1.0, range: 4.5, arc: 180, radial: true, dmg: 20, kb: 8, up: 12, react: 'launch', stop: 0.16, shake: 1.0, sfx: 'huge',
    vfx: 'crossFang',
    fx: [
      { roll: 0.65, a0: -150, a1: 150, r: 3.2, w: 1.5, col: CYAN },
      { roll: -0.65, a0: 150, a1: -150, r: 3.2, w: 1.5, col: CRIM },
    ],
  }],
  proj: [{ t: 1.0, kind: 'crossFangWave', dmg: 18, speed: 30, range: 20, react: 'knock' }],
  ring: 1.0, flash: 1.0, rate: 30,
});

export const G_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['g_sui1', 'g_sui2', 'g_sui3', 'g_sui4'],
  rush: ['g_wolf_knee', 'g_mawashi', 'g_sweep_axe', 'g_cross_fin'],
  side: ['g_pivot_hook', 'g_tornado_kick', 'g_rankyaku', 'g_rankyaku'],
  air: ['g_air1', 'g_air2', 'g_air3', 'g_air4'],
};

export const G_HUD_SKILLS = [
  { id: 'g_roaring_stream', key: 'K' },
  { id: 'g_fang_breaker', key: '→K' },
  { id: 'g_iron_tempest', key: '←K' },
  { id: 'g_adaptive_blitz', key: 'Lướt+K' },
  { id: 'g_crater_stomp', key: 'Không+K' },
  { id: 'g_dragon_slayer', key: 'Giữ K' },
];

export const G_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Lưu Thủy Nham Toái Quyền (J)', items: G_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Ngạ Lang Đột Kích & Phá Cốt (→ + J)', items: G_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Toàn Phong Thiết Trảm Quyền (↔ + J)', items: G_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không Trung Liên Cước (Space → J)', items: G_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  {
    group: 'Đọc Chuyển Động & Tá Lực Đả Lực',
    items: [
      { input: '← J (Hóa giải đòn & đạn)', id: 'g_redirect' },
      { input: 'Shift → J (Lách người + J)', id: 'g_slip_blow' },
      { input: 'Né sát đòn → J', id: 'g_redirect_strike' },
      { input: 'Giữ J rồi thả (Tụ quyền)', id: 'g_mach_punch' },
    ],
  },
  {
    group: 'Tuyệt Học Võ Thuật & Tiến Hóa (K)',
    items: G_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })),
  },
];
