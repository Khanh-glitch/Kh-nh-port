import { add, type MoveDef, type HitDef } from './moves';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_STAND, A_THRUST_PREP_R, A_THRUST_R, locomotion } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  TRẤN SƠN — Thuẫn Vệ Binh (Mountain Warden). Shield on the LEFT forearm, bronze fist on the RIGHT.
//  Motion language: planted feet, pivots on the ball of the foot, short explosive lunges,
//  the shield always between the body and the enemy. Every chain ends in something that moves the ground.
// =====================================================================================

// ---------------- arm vocabulary ----------------
/** shield across the chest, face toward the enemy */
export const SA_GUARD: Pose = { armL: [-0.6, -1.2, 0.5], elbowL: [-1.85, 0, 0], handL: [0, 0, 0] };
/** shield hanging by the hip, face outward */
export const SA_REST_L: Pose = { armL: [0.05, 0, 0.14], elbowL: [-0.3, 0, 0], handL: [0, -1.2, 0] };
/** shield low at the hip, face forward-down */
export const SA_LOW_GUARD: Pose = { armL: [-0.3, -0.9, 0.4], elbowL: [-1.5, 0, 0], handL: [0, 0, 0] };
/** shield lifted overhead */
export const SA_HIGH_GUARD: Pose = { armL: [-2.5, -0.5, 0.45], elbowL: [-1.1, 0, 0], handL: [0, 0, 0] };
/** shield pulled across to the right shoulder (wind-up) */
export const SA_BASH_WIND: Pose = { armL: [-0.9, -1.7, 0.2], elbowL: [-1.95, 0, 0], handL: [0, 0, 0] };
/** shield driven out to the front-left */
export const SA_BASH_OUT: Pose = { armL: [-1.25, -0.35, 1.05], elbowL: [-0.85, 0, 0], handL: [0, 0.5, 0] };
/** straight-arm shield punch (face forward via wrist flex) */
export const SA_SHIELD_PUNCH: Pose = { armL: [-1.5, 0, 0.1], elbowL: [-0.05, 0, 0], handL: [-1.5, 0, 0] };
export const SA_OVERHEAD_BOTH: Pose = { armL: [-2.8, -0.3, 0.3], elbowL: [-0.9, 0, 0], handL: [0, 0, 0], armR: [-2.8, 0.3, -0.3], elbowR: [-0.9, 0, 0], handR: [0.4, 0, 0] };
export const SA_SLAM_DOWN: Pose = { armL: [-0.45, -0.5, 0.3], elbowL: [-0.7, 0, 0], handL: [-1.1, 0, 0], armR: [-0.5, 0.3, -0.3], elbowR: [-0.5, 0, 0], handR: [0.3, 0, 0] };
export const SA_THROW_WIND: Pose = { armL: [-1.0, -1.7, 0.1], elbowL: [-2.0, 0, 0], handL: [0, 0, 0], armR: [-0.6, 0.4, -0.6], elbowR: [-1.2, 0, 0], handR: [0, 0, 0] };
export const SA_THROW_OUT: Pose = { armL: [-1.4, -0.2, 1.25], elbowL: [-0.15, 0, 0], handL: [0, 0, 0], armR: [0.6, 0, -0.5], elbowR: [-0.6, 0, 0], handR: [0, 0, 0] };
export const SA_CHAMBER_R: Pose = { armR: [0.3, 0.1, -0.35], elbowR: [-2.0, 0, 0], handR: [0, 0, 0] };
export const SA_PUNCH_R: Pose = { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [0, 0, 0] };
export const SA_HOOK_R: Pose = { armR: [-1.3, 0.7, -0.9], elbowR: [-1.5, 0, 0], handR: [0, 0, 0] };
export const SA_UPPER_R: Pose = { armR: [-1.7, 0.1, -0.2], elbowR: [-1.3, 0, 0], handR: [0, 0, 0] };
export const SA_GRAB_R: Pose = { armR: [-1.2, 0.2, -0.3], elbowR: [-1.2, 0, 0], handR: [0, 0, 0] };
export const SA_BACK_R: Pose = { armR: [0.8, 0, -0.6], elbowR: [-0.5, 0, 0], handR: [0, 0, 0] };

// ---------------- leg vocabulary ----------------
export const L_KICK_R: Pose = { thighL: [0.1, 0, 0.1], kneeL: [0.3, 0, 0], footL: [-0.2, 0, -0.08], thighR: [-1.6, 0, -0.1], kneeR: [0.2, 0, 0], footR: [0.3, 0, 0.05], P: [0, -0.05, 0] };
export const L_KNEE_R: Pose = { thighL: [0.2, 0, 0.1], kneeL: [0.25, 0, 0], footL: [-0.2, 0, -0.08], thighR: [-1.7, 0, -0.15], kneeR: [1.9, 0, 0], footR: [0.2, 0, 0.05], P: [0, 0.06, 0] };
export const L_LOWKICK_R: Pose = { thighL: [-0.5, 0, 0.2], kneeL: [1.3, 0, 0], footL: [-0.5, 0, -0.1], thighR: [-0.6, 0, -0.95], kneeR: [0.3, 0, 0], footR: [0, 0, 0.3], P: [0, -0.3, 0] };
export const L_SLIDE: Pose = { thighL: [-1.5, 0, 0.1], kneeL: [0.3, 0, 0], footL: [0.3, 0, 0], thighR: [-0.4, 0, -0.2], kneeR: [1.9, 0, 0], footR: [-0.4, 0, 0.1], P: [0, -0.55, 0.1] };
export const L_DOUBLE_KICK: Pose = { thighL: [-1.5, 0, 0.15], kneeL: [0.2, 0, 0], footL: [0.3, 0, 0], thighR: [-1.5, 0, -0.15], kneeR: [0.2, 0, 0], footR: [0.3, 0, 0], P: [0, 0, 0] };
export const L_PLANT: Pose = { thighL: [-0.4, 0, 0.3], kneeL: [0.8, 0, 0], footL: [-0.4, 0, -0.3], thighR: [-0.4, 0, -0.3], kneeR: [0.8, 0, 0], footR: [-0.4, 0, 0.3], P: [0, -0.24, 0] };

// ---------------- stances ----------------
export const TST: Record<number, Pose> = {
  0: merge(torso(0, 0.02), L_STAND, SA_REST_L, { armR: [0.05, 0, -0.1], elbowR: [-0.25, 0, 0], handR: [0, 0, 0] }),
  1: merge(torso(-0.35, 0.22), L_STANCE, SA_GUARD, SA_CHAMBER_R),
  2: merge(torso(0.2, 0.26), L_STANCE, SA_LOW_GUARD, { armR: [-0.9, 0.3, -0.4], elbowR: [-1.5, 0, 0], handR: [0, 0, 0] }),
  3: merge(torso(-0.2, 0.3), L_PLANT, SA_HIGH_GUARD, SA_CHAMBER_R),
};
const S1 = TST[1];

/** run cycle: shield held across the body, free arm pumping, heavier footfalls */
export function tsLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01, 0, 0.1);
  const s = Math.sin(phase);
  return merge(base, {
    armL: [-0.55 + s * 0.08, -1.15, 0.5], elbowL: [-1.8, 0, 0], handL: [0, 0, 0],
    armR: [-s * 0.5 * (0.5 + speed01 * 0.5) - 0.1, 0.1, -0.3], elbowR: [-1.4 - speed01 * 0.4, 0, 0], handR: [0, 0, 0],
    spine: [0.18 + speed01 * 0.2, -s * 0.06, 0], chest: [0.1 + speed01 * 0.12, -s * 0.1, 0],
  });
}

const J = 0xffc24a; // bronze accents in slash fx colours
void J;

// ======================= BASE CHAIN: bash → cross → rising hook → ground-breaker =======================
add({
  id: 'ts_bash', name: 'Thuẫn Kích · Nhất', vi: 'Thuẫn Đả', style: 1, dur: 0.46, cancel: 0.22,
  keys: [[0, merge(torso(0.75, 0.15), L_STANCE, SA_BASH_WIND, SA_CHAMBER_R)], [0.12, merge(torso(-0.75, 0.36), L_LUNGE, SA_BASH_OUT, SA_CHAMBER_R)], [0.46, S1]],
  hits: [{ t: 0.12, range: 2.4, arc: 85, dmg: 9, kb: 3, react: 'light', vfx: 'bash' }],
  motion: [[0, 0.14, 5]], approach: 1.5,
});
add({
  id: 'ts_cross', name: 'Trực Quyền', vi: 'Đấm Thẳng', style: 1, dur: 0.4, cancel: 0.2,
  keys: [[0, merge(torso(0.55, 0.2), L_STANCE, SA_GUARD, A_THRUST_PREP_R)], [0.1, merge(torso(-0.65, 0.42), L_LUNGE, SA_LOW_GUARD, SA_PUNCH_R)], [0.4, S1]],
  hits: [{ t: 0.1, range: 2.2, arc: 50, dmg: 8, kb: 2, react: 'light', vfx: 'punch' }],
  motion: [[0, 0.1, 5]], approach: 1.4,
});
add({
  id: 'ts_hook', name: 'Thuẫn Câu', vi: 'Móc Thuẫn Hất Lên', style: 1, dur: 0.52, cancel: 0.28,
  keys: [[0, merge(torso(0.6, 0.4), L_CROUCH, { armL: [0.6, -0.8, 0.3], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R)], [0.14, merge(torso(-0.5, -0.1), L_LUNGE, { armL: [-2.0, -0.9, 0.5], elbowL: [-1.5, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R)], [0.52, S1]],
  hits: [{ t: 0.14, range: 2.3, arc: 70, dmg: 10, kb: 2.5, up: 4, react: 'heavy', sfx: 'heavy', vfx: 'bash' }],
  motion: [[0, 0.14, 4]], approach: 1.5,
});
add({
  id: 'ts_slamdown', name: 'Thiên Thuẫn Trấn Địa', vi: 'Thuẫn Giáng Trấn Địa', style: 1, dur: 0.82, cancel: 0.56, finisher: true,
  keys: [[0, merge(torso(0, -0.3), L_CROUCH, SA_OVERHEAD_BOTH)], [0.14, merge(torso(0, -0.4), L_TUCK, SA_OVERHEAD_BOTH)], [0.3, merge(torso(0, 0.9), L_LUNGE, SA_SLAM_DOWN)], [0.82, S1]],
  hop: [0.05, 0.3, 1.3], motion: [[0.04, 0.28, 6]], approach: 1.7,
  hits: [{ t: 0.3, range: 3.0, arc: 80, dmg: 18, kb: 7, up: 3, react: 'knock', stop: 0.13, shake: 0.6, sfx: 'huge', vfx: 'slam' }],
});

// ======================= RUSH CHAIN: charge → knee → spinning bash → vault kick =======================
add({
  id: 'ts_charge', name: 'Thuẫn Xung', vi: 'Xung Phong Thuẫn', style: 1, dur: 0.52, cancel: 0.32, armor: true,
  keys: [[0, merge(torso(-0.6, 0.45), L_LUNGE, SA_GUARD, SA_CHAMBER_R)], [0.26, merge(torso(-0.6, 0.55), L_LUNGE, SA_GUARD, SA_CHAMBER_R)], [0.52, S1]],
  dash: [{ t0: 0.04, t1: 0.22, extra: 1.5, max: 8.5, dmg: 12, react: 'heavy', kb: 6 }], rate: 24,
});
add({
  id: 'ts_knee', name: 'Tất Kích', vi: 'Lên Gối', style: 1, dur: 0.42, cancel: 0.22,
  keys: [[0, merge(torso(0.3, 0.3), L_STANCE, SA_GUARD, SA_GRAB_R)], [0.12, merge(torso(0, 0.5), L_KNEE_R, SA_LOW_GUARD, { armR: [-0.4, 0, -0.3], elbowR: [-1.0, 0, 0], handR: [0, 0, 0] })], [0.42, S1]],
  hits: [{ t: 0.12, range: 2.0, arc: 60, dmg: 8, kb: 1.5, up: 3, react: 'light', vfx: 'kick', y: 1.0 }],
  motion: [[0, 0.12, 4]], approach: 1.3,
});
add({
  id: 'ts_spinbash', name: 'Hồi Phong Thuẫn', vi: 'Xoay Người Quét Thuẫn', style: 1, dur: 0.62, cancel: 0.38,
  keys: [[0, merge(torso(0.7, 0.2), L_WIDE, { armL: [-1.3, -0.3, 1.2], elbowL: [-0.4, 0, 0], handL: [0, 0, 0] }, SA_BACK_R)], [0.32, merge(torso(0, 0.25), L_WIDE, { armL: [-1.3, -0.3, 1.2], elbowL: [-0.4, 0, 0], handL: [0, 0, 0] }, SA_BACK_R)], [0.62, S1]],
  spin: [0.04, 0.36, -1],
  hits: [{ t: 0.18, range: 2.7, arc: 180, radial: true, dmg: 11, kb: 6, up: 2, react: 'knock', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'spin' }],
  motion: [[0, 0.3, 3]], approach: 1.5,
});
add({
  id: 'ts_vault', name: 'Đạp Thuẫn Phi Cước', vi: 'Đạp Thuẫn Song Cước', style: 1, dur: 0.8, cancel: 0.52, finisher: true,
  keys: [[0, merge(torso(0, 0.4), L_CROUCH, SA_GUARD, SA_CHAMBER_R)], [0.16, merge(torso(0, -0.35), L_DOUBLE_KICK, { armL: [0.9, -0.3, 0.6], elbowL: [-0.4, 0, 0], handL: [0, 0, 0] }, SA_BACK_R)], [0.3, merge(torso(0, -0.4), L_DOUBLE_KICK, { armL: [0.9, -0.3, 0.6], elbowL: [-0.4, 0, 0], handL: [0, 0, 0] }, SA_BACK_R)], [0.5, merge(torso(0, 0.1), L_AIR, SA_GUARD, SA_CHAMBER_R)], [0.8, S1]],
  hop: [0.05, 0.52, 1.5], motion: [[0.02, 0.2, 10], [0.3, 0.5, -6]], approach: 2.0,
  hits: [{ t: 0.2, range: 2.6, arc: 60, dmg: 16, kb: 12, up: 4, react: 'knock', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'kick', y: 1.1 }],
});

// ======================= SIDE CHAIN: pivot bash → low sweep → rising edge =======================
add({
  id: 'ts_pivot', name: 'Chuyển Trụ Thuẫn', vi: 'Đổi Trụ Quét Thuẫn', style: 1, dur: 0.48, cancel: 0.24,
  keys: [[0, merge(torso(-0.9, 0.2), L_WIDE, SA_BASH_WIND, SA_CHAMBER_R)], [0.14, merge(torso(0.8, 0.3), L_STANCE, SA_BASH_OUT, SA_CHAMBER_R)], [0.48, S1]],
  hits: [{ t: 0.14, range: 2.5, arc: 95, dmg: 9, kb: 2.5, react: 'light', vfx: 'bash' }],
  strafe: [0, 0.2, 9], approach: 1.6,
});
add({
  id: 'ts_lowkick', name: 'Hạ Tảo Cước', vi: 'Quét Trụ', style: 1, dur: 0.5, cancel: 0.26,
  keys: [[0, merge(torso(0.8, 0.3), L_STANCE, SA_GUARD, SA_CHAMBER_R)], [0.14, merge(torso(-0.6, 0.45), L_LOWKICK_R, SA_GUARD, SA_BACK_R)], [0.5, S1]],
  hits: [{ t: 0.14, range: 2.4, arc: 100, dmg: 8, kb: 2, react: 'heavy', vfx: 'kick', y: 0.45 }],
  strafe: [0, 0.2, -9], approach: 1.6,
});
add({
  id: 'ts_rise', name: 'Thuẫn Thăng Long', vi: 'Thuẫn Hất Thăng Thiên', style: 1, dur: 0.64, cancel: 0.4, special: 'launchFollow',
  keys: [[0, merge(torso(0.4, 0.5), L_CROUCH, { armL: [0.5, -1.0, 0.3], elbowL: [-1.5, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R)], [0.16, merge(torso(-0.3, -0.3), L_STANCE, { armL: [-2.4, -1.0, 0.5], elbowL: [-1.1, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R)], [0.64, S1]],
  hop: [0.08, 0.3, 0.8], motion: [[0, 0.1, 3]], approach: 1.5,
  hits: [{ t: 0.16, range: 2.4, arc: 75, dmg: 12, kb: 1, up: 12, react: 'launch', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'bash' }],
});

// ======================= UNARMED (while the shield is in flight) =======================
add({
  id: 'ts_haymaker', name: 'Lôi Quyền', vi: 'Quyền Sấm', style: 1, dur: 0.62, cancel: 0.4, finisher: true,
  keys: [[0, merge(torso(0.9, 0.1), L_STANCE, SA_REST_L, { armR: [0.9, 0.4, -0.9], elbowR: [-1.6, 0, 0], handR: [0, 0, 0] })], [0.18, merge(torso(-0.9, 0.45), L_LUNGE, SA_REST_L, SA_HOOK_R)], [0.62, S1]],
  hop: [0.03, 0.18, 0.5], motion: [[0, 0.18, 6]], approach: 1.6,
  hits: [{ t: 0.18, range: 2.4, arc: 70, dmg: 15, kb: 8, up: 3, react: 'knock', stop: 0.12, shake: 0.55, sfx: 'huge', vfx: 'punch' }],
});
add({
  id: 'ts_recall', name: 'Hồi Thuẫn', vi: 'Gọi Thuẫn Về', style: 1, dur: 0.32, cancel: 0.18, special: 'recall',
  keys: [[0, merge(torso(0.2, 0.1), L_STANCE, { armL: [-1.4, -0.2, 0.9], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] }, SA_CHAMBER_R)], [0.32, S1]],
});

// ======================= GUARD · COUNTER · SLIDE =======================
add({
  id: 'ts_guard', name: 'Thiết Bích', vi: 'Giữ Thuẫn — Đỡ Đòn', style: 1, dur: 1.6, cancel: 1.6, dodgeCancel: 0.12, special: 'guard', needShield: true,
  keys: [[0, merge(torso(-0.45, 0.28), L_STANCE, SA_GUARD, SA_CHAMBER_R)], [0.08, merge(torso(-0.55, 0.34), L_PLANT, SA_GUARD, SA_CHAMBER_R)], [1.6, merge(torso(-0.55, 0.34), L_PLANT, SA_GUARD, SA_CHAMBER_R)]],
  motion: [[0, 0.08, -2]], rate: 30,
});
add({
  id: 'ts_counter', name: 'Phản Thuẫn Liên Kích', vi: 'Phản Kích Thuẫn-Quyền', style: 1, dur: 0.92, cancel: 0.62, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi',
  keys: [[0, merge(torso(0.85, 0.3), L_CROUCH, SA_BASH_WIND, SA_CHAMBER_R)], [0.14, merge(torso(-0.7, 0.45), L_LUNGE, SA_BASH_OUT, SA_CHAMBER_R)], [0.28, merge(torso(0.6, 0.5), L_LUNGE_R, SA_LOW_GUARD, SA_PUNCH_R)], [0.92, S1]],
  hits: [
    { t: 0.14, range: 2.6, arc: 90, dmg: 10, kb: 1, react: 'heavy', stop: 0.08, vfx: 'bash' },
    { t: 0.28, range: 2.6, arc: 70, dmg: 16, kb: 3, up: 11, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge', vfx: 'punch' },
  ],
  slowmo: [0.28, 0.5, 0.25],
});
add({
  id: 'ts_slide', name: 'Hoạt Địa Cước', vi: 'Trượt Đất Đá Chân', style: 1, dur: 0.6, cancel: 0.36, invuln: [0, 0.22],
  keys: [[0, merge(torso(0, -0.35), L_SLIDE, SA_GUARD, SA_BACK_R)], [0.22, merge(torso(0, -0.4), L_SLIDE, SA_GUARD, SA_BACK_R)], [0.6, S1]],
  dash: [{ t0: 0.03, t1: 0.2, extra: 1.5, max: 8, dmg: 10, react: 'knock', kb: 5, up: 3 }], rate: 24,
});

// ======================= AIR =======================
add({
  id: 'ts_air1', name: 'Không Trung Thuẫn Kích', vi: 'Thuẫn Đả Trên Không', style: 1, dur: 0.4, cancel: 0.2, air: true, hover: true,
  keys: [[0, merge(torso(0.6, 0.1), L_AIR, SA_BASH_WIND, SA_CHAMBER_R)], [0.1, merge(torso(-0.6, 0.3), L_AIR, SA_BASH_OUT, SA_CHAMBER_R)], [0.4, merge(S1, L_AIR)]],
  hits: [{ t: 0.1, range: 2.4, arc: 90, dmg: 8, kb: 1, up: 5, react: 'light', vfx: 'bash' }], approach: 1.5,
});
add({
  id: 'ts_air2', name: 'Toàn Phong Cước', vi: 'Đá Xoay Trên Không', style: 1, dur: 0.46, cancel: 0.26, air: true, hover: true,
  keys: [[0, merge(torso(0.4, 0.1), L_KICK_R, SA_GUARD, SA_BACK_R)], [0.3, merge(torso(0, 0.1), L_KICK_R, SA_GUARD, SA_BACK_R)], [0.46, merge(S1, L_AIR)]],
  spin: [0.03, 0.3, 1],
  hits: [{ t: 0.14, range: 2.5, arc: 180, radial: true, dmg: 9, kb: 2, up: 5, react: 'heavy', vfx: 'kick', y: 1.0 }],
});
add({
  id: 'ts_air3', name: 'Thuẫn Vẫn Địa', vi: 'Thuẫn Rơi Trấn Địa', style: 1, dur: 0.7, cancel: 0.5, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.3), L_TUCK, SA_OVERHEAD_BOTH)], [0.14, merge(torso(0, 0.9), L_AIR, SA_SLAM_DOWN)], [0.7, S1]],
  hits: [{ t: 0.14, range: 2.6, arc: 90, dmg: 9, kb: 2, up: -16, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'slam' }],
  vy: [0.12, -26],
});

// ======================= CHARGED (hold J) =======================
add({
  id: 'ts_quake', name: 'Trấn Sơn Chấn', vi: 'Địa Chấn Trấn Sơn', style: 3, dur: 1.0, cancel: 0.7, armor: true,
  keys: [[0, merge(torso(0, -0.3), L_CROUCH, SA_OVERHEAD_BOTH)], [0.25, merge(torso(0, -0.45), L_TUCK, SA_OVERHEAD_BOTH)], [0.4, merge(torso(0, 0.9), L_PLANT, SA_SLAM_DOWN)], [1.0, S1]],
  hop: [0.05, 0.4, 1.8], motion: [[0.04, 0.38, 5]], approach: 1.8,
  hits: [{ t: 0.4, range: 4.2, arc: 180, radial: true, dmg: 24, kb: 9, up: 5, react: 'knock', stop: 0.15, shake: 0.9, sfx: 'huge', vfx: 'quake' }],
  flash: 0.4,
});

// ======================= SKILLS (K) =======================
add({
  id: 'ts_throw', name: 'Thuẫn Phi Hồi Hoàn', vi: 'Ném Thuẫn Bật Nảy', style: 1, dur: 0.56, cancel: 0.3, skill: true, cd: 4, needShield: true, special: 'throw',
  keys: [[0, merge(torso(0.95, 0.2), L_STANCE, SA_THROW_WIND)], [0.14, merge(torso(-0.95, 0.42), L_LUNGE, SA_THROW_OUT)], [0.56, S1]],
  motion: [[0, 0.14, 3]], rate: 26,
});
add({
  id: 'ts_bulwark', name: 'Thuẫn Xung Phá', vi: 'Húc Thuẫn Đẩy Tường', style: 1, dur: 0.92, cancel: 0.64, skill: true, cd: 6, armor: true, special: 'bulwark',
  keys: [[0, merge(torso(-0.5, 0.5), L_CROUCH, SA_GUARD, SA_CHAMBER_R)], [0.2, merge(torso(-0.6, 0.6), L_LUNGE, SA_GUARD, SA_CHAMBER_R)], [0.56, merge(torso(-0.6, 0.6), L_LUNGE, SA_GUARD, SA_CHAMBER_R)], [0.92, S1]],
  dash: [{ t0: 0.2, t1: 0.5, extra: 2, max: 13, dmg: 16, react: 'knock', kb: 11, up: 2 }], rate: 24, flash: 0.2,
});
add({
  id: 'ts_skip', name: 'Thuẫn Địa Chấn Phản', vi: 'Ném Thuẫn Nảy Đất', style: 1, dur: 0.6, cancel: 0.32, skill: true, cd: 5, needShield: true, special: 'skip',
  keys: [[0, merge(torso(0.8, 0.35), L_CROUCH, SA_THROW_WIND)], [0.16, merge(torso(-0.8, 0.55), L_LUNGE, { armL: [-0.6, -0.3, 1.0], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] }, SA_BACK_R)], [0.6, S1]],
  motion: [[0, 0.16, 3]], rate: 26,
});
add({
  id: 'ts_overhead', name: 'Thiên Thuẫn Lạc Sơn', vi: 'Núi Đổ — Đập Thuẫn', style: 1, dur: 0.86, cancel: 0.58, skill: true, cd: 5, armor: true,
  keys: [[0, merge(torso(0, -0.3), L_CROUCH, SA_OVERHEAD_BOTH)], [0.2, merge(torso(0, -0.45), L_TUCK, SA_OVERHEAD_BOTH)], [0.36, merge(torso(0, 0.9), L_LUNGE, SA_SLAM_DOWN)], [0.86, S1]],
  hop: [0.06, 0.36, 2.0], motion: [[0.04, 0.34, 9]], approach: 2.2,
  hits: [{ t: 0.36, range: 3.2, arc: 70, dmg: 20, kb: 6, up: 4, react: 'knock', stop: 0.14, shake: 0.7, sfx: 'huge', vfx: 'slam' }],
  flash: 0.36,
});
add({
  id: 'ts_meteor', name: 'Thuẫn Vẫn Thạch', vi: 'Thiên Thạch Thuẫn', style: 1, dur: 0.86, cancel: 0.58, air: true, special: 'dive', skill: true, cd: 4, armor: true, big: true,
  keys: [[0, merge(torso(0, -0.4), L_TUCK, SA_OVERHEAD_BOTH)], [0.2, merge(torso(0, 1.0), L_AIR, SA_SLAM_DOWN)], [0.86, S1]],
  vy: [0.16, -34], flash: 0.16,
  hits: [{ t: 0.18, range: 3, arc: 90, dmg: 11, kb: 2, up: -20, react: 'slam', stop: 0.06, sfx: 'heavy', vfx: 'slam' }],
});
add({
  id: 'ts_roar', name: 'Trấn Sơn Hống', vi: 'Núi Gầm — Sóng Chấn', style: 3, dur: 1.2, cancel: 0.86, skill: true, cd: 8, armor: true, special: 'roar',
  keys: [[0, merge(torso(0, -0.2), L_WIDE, SA_HIGH_GUARD, SA_CHAMBER_R)], [0.3, merge(torso(0, -0.38), L_WIDE, SA_OVERHEAD_BOTH)], [0.45, merge(torso(0, 0.65), L_PLANT, SA_SLAM_DOWN)], [1.2, S1]],
  hits: [
    { t: 0.45, range: 3.0, arc: 180, radial: true, dmg: 10, kb: 4, react: 'heavy', stop: 0.1, shake: 0.6, sfx: 'heavy', vfx: 'quake' },
    { t: 0.64, range: 7.5, arc: 180, radial: true, dmg: 14, kb: 10, up: 4, react: 'knock', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'none' },
  ],
  flash: 0.45,
});

export const TS_CHAINS: Record<'base' | 'rush' | 'side' | 'air' | 'unarmed', string[]> = {
  base: ['ts_bash', 'ts_cross', 'ts_hook', 'ts_slamdown'],
  rush: ['ts_charge', 'ts_knee', 'ts_spinbash', 'ts_vault'],
  side: ['ts_pivot', 'ts_lowkick', 'ts_rise', 'ts_rise'],
  air: ['ts_air1', 'ts_air2', 'ts_air3', 'ts_air3'],
  unarmed: ['ts_cross', 'ts_knee', 'ts_lowkick', 'ts_haymaker'],
};
export const TS_HUD_SKILLS = [
  { id: 'ts_throw', key: 'K' }, { id: 'ts_bulwark', key: '→K' }, { id: 'ts_skip', key: '←K' }, { id: 'ts_overhead', key: 'Lướt+K' }, { id: 'ts_meteor', key: 'Không+K' }, { id: 'ts_roar', key: 'Giữ K' },
];
export const TS_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: TS_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ hướng tới + J)', items: TS_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi lượn vòng (giữ hướng ngang + J)', items: TS_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (Space rồi J)', items: TS_CHAINS.air.slice(0, 3).map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Tay không (khi thuẫn đang bay)', items: [{ input: 'J ×1-4', id: 'ts_haymaker' }, { input: 'K', id: 'ts_recall' }] },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (giữ) — đỡ đòn', id: 'ts_guard' },
    { input: 'Đỡ hoàn hảo / Né hoàn hảo → J', id: 'ts_counter' },
    { input: 'Shift → J (lướt + J)', id: 'ts_slide' },
    { input: 'Giữ J rồi thả', id: 'ts_quake' },
  ] },
  { group: 'Tuyệt kỹ (K)', items: TS_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
export type TsHit = HitDef;
export type TsMove = MoveDef;
void A_THRUST_R; void SA_UPPER_R; void SA_SHIELD_PUNCH;
