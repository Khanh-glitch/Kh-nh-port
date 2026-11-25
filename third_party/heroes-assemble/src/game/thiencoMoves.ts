import { add } from './moves';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_KICKBACK, A_CROSS, locomotion } from './poses';
import { L_KICK_R, L_KNEE_R, L_LOWKICK_R, L_SLIDE, L_PLANT } from './transonMoves';
import type { Pose } from './rig';

// =====================================================================================
//  THIÊN CƠ — Mk.Ø armour. Motion language: weight. Servos settle after every strike,
//  thrusters fire to *cheat* that weight (hooks, knees, spins), palms open into cannons,
//  and the fight moves between the floor and the air at will.
// =====================================================================================

// ---------------- arm vocabulary ----------------
export const TA_GUARD: Pose = { armR: [-1.0, 0.3, -0.5], elbowR: [-1.7, 0, 0], handR: [0, 0, 0], armL: [-1.0, -0.3, 0.5], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const TA_PALM_R: Pose = { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [-0.25, 0, 0] };
export const TA_PALM_L: Pose = { armL: [-1.5, -0.05, 0.05], elbowL: [-0.05, 0, 0], handL: [-0.25, 0, 0] };
export const TA_PALMS_BOTH: Pose = merge(TA_PALM_R, TA_PALM_L);
export const TA_FLIGHT: Pose = { armR: [1.3, 0, -0.45], elbowR: [-0.3, 0, 0], handR: [0, 0, 0], armL: [1.3, 0, 0.45], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
export const TA_HOVER: Pose = { armR: [0.15, 0, -0.8], elbowR: [-0.35, 0, 0], handR: [0, 0, 0], armL: [0.15, 0, 0.8], elbowL: [-0.35, 0, 0], handL: [0, 0, 0] };
export const TA_LAND: Pose = { armR: [-0.1, 0, -0.15], elbowR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-1.3, 0, 0.9], elbowL: [-0.9, 0, 0], handL: [0, 0, 0] };
export const TA_JAB_R: Pose = { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-1.0, -0.3, 0.5], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const TA_HOOK_R: Pose = { armR: [-1.3, 0.7, -0.9], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.5], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const TA_ELBOW_R: Pose = { armR: [-1.6, 0.9, -0.6], elbowR: [-2.3, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.3, 0.5], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] };
export const TA_UPPER_R: Pose = { armR: [-1.8, 0.1, -0.1], elbowR: [-1.2, 0, 0], handR: [-0.3, 0, 0], armL: [-0.6, -0.3, 0.5], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] };
export const TA_WIND_R: Pose = { armR: [0.9, 0.4, -0.9], elbowR: [-1.6, 0, 0], handR: [0, 0, 0], armL: [-1.0, -0.3, 0.5], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const TA_CHAMBER_BOTH: Pose = { armR: [0.4, 0.2, -0.4], elbowR: [-2.2, 0, 0], handR: [0, 0, 0], armL: [0.4, -0.2, 0.4], elbowL: [-2.2, 0, 0], handL: [0, 0, 0] };
export const TA_SPREAD: Pose = { armR: [-1.1, 0, -1.3], elbowR: [-0.2, 0, 0], handR: [-0.4, 0, 0], armL: [-1.1, 0, 1.3], elbowL: [-0.2, 0, 0], handL: [-0.4, 0, 0] };
export const TA_SHOULDER: Pose = { armR: [0.5, 0, -0.3], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [-1.2, -0.4, 0.6], elbowL: [-1.2, 0, 0], handL: [0, 0, 0] };
export const TA_BRACE_BACK: Pose = { armR: [0.6, 0, -0.9], elbowR: [-0.6, 0, 0], handR: [0, 0, 0], armL: [0.6, 0, 0.9], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };
export const TA_GRAB: Pose = { armR: [-1.1, 0.2, -0.3], elbowR: [-1.1, 0, 0], handR: [0, 0, 0], armL: [-1.1, -0.2, 0.3], elbowL: [-1.1, 0, 0], handL: [0, 0, 0] };
export const L_FLIGHT: Pose = { thighL: [0.5, 0, 0.12], kneeL: [0.25, 0, 0], footL: [0.3, 0, 0], thighR: [0.4, 0, -0.12], kneeR: [0.2, 0, 0], footR: [0.3, 0, 0], P: [0, 0, 0] };
export const L_DROP: Pose = { thighL: [-0.3, 0, 0.15], kneeL: [0.4, 0, 0], footL: [0.3, 0, 0], thighR: [-0.3, 0, -0.15], kneeR: [0.4, 0, 0], footR: [0.3, 0, 0], P: [0, 0, 0] };

export const TCT: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, { armR: [0.05, 0, -0.22], elbowR: [-0.15, 0, 0], handR: [0, 0, 0], armL: [0.05, 0, 0.22], elbowL: [-0.15, 0, 0], handL: [0, 0, 0] }),
  1: merge(torso(-0.15, 0.2), L_STANCE, TA_GUARD),
  2: merge(torso(0.2, 0.25), L_STANCE, { armR: [-0.8, 0.2, -0.3], elbowR: [-1.2, 0, 0], handR: [0, 0, 0], armL: [-0.4, -0.2, 0.5], elbowL: [-0.6, 0, 0], handL: [-0.4, 0, 0] }),
  3: merge(torso(0, 0.1), L_PLANT, TA_PALMS_BOTH),
};
const S1 = TCT[1];
export const POSE_FLIGHT: Pose = merge({ hips: [0, 0, 0], spine: [0.55, 0, 0], chest: [0.5, 0, 0], neck: [0, 0, 0], head: [-0.9, 0, 0] }, L_FLIGHT, TA_FLIGHT);
export const POSE_HOVER: Pose = merge(torso(0, -0.12), L_AIR, TA_HOVER);
export const POSE_LAND: Pose = merge(torso(0.3, 0.6), L_CROUCH, TA_LAND);

/** heavy armoured gait: shorter stride, arms slightly out, a servo settle in the shoulders */
export function tcLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01, 0, 0.2);
  const s = Math.sin(phase);
  return merge(base, {
    armR: [-s * 0.45 * (0.6 + speed01 * 0.4) - 0.2, 0.05, -0.35], elbowR: [-1.0 - speed01 * 0.5, 0, 0], handR: [0, 0, 0],
    armL: [s * 0.45 * (0.6 + speed01 * 0.4) - 0.2, -0.05, 0.35], elbowL: [-1.0 - speed01 * 0.5, 0, 0], handL: [0, 0, 0],
    spine: [0.14 + speed01 * 0.22, -s * 0.05, 0], chest: [0.08 + speed01 * 0.1, -s * 0.08, 0],
    P: [0, -0.06 - speed01 * 0.05 + Math.abs(Math.cos(phase)) * 0.05, 0],
  });
}

export interface ShotDef { t: number; kind: 'bolt' | 'orb' | 'missile'; hand: 'L' | 'R'; dmg: number; speed?: number; aim?: 'target' | 'fwd' | 'up' }
export const T_SHOTS: Record<string, ShotDef[]> = {};
const salvo = (t0: number, n: number, every: number, kind: ShotDef['kind'], dmg: number, speed?: number): ShotDef[] => Array.from({ length: n }, (_, i) => ({ t: t0 + i * every, kind, hand: i % 2 ? 'L' : 'R', dmg, speed, aim: kind === 'missile' ? 'up' : 'target' }));

// ======================= BASE CHAIN: piston jab → thruster hook → boosted knee → breaker palms =======================
add({
  id: 't_jab', name: 'Hoạt Tắc Quyền', vi: 'Đấm Pít-tông', style: 1, dur: 0.36, cancel: 0.18,
  keys: [[0, merge(torso(0.4, 0.2), L_STANCE, TA_GUARD)], [0.08, merge(torso(-0.5, 0.4), L_LUNGE, TA_JAB_R)], [0.36, S1]],
  hits: [{ t: 0.08, range: 2.2, arc: 50, dmg: 8, kb: 2, react: 'light', vfx: 'piston' }],
  motion: [[0, 0.08, 5]], approach: 1.4,
});
add({
  id: 't_hook', name: 'Phản Lực Câu Quyền', vi: 'Móc Quyền Phản Lực', style: 1, dur: 0.46, cancel: 0.24, special: 'backBoost',
  keys: [[0, merge(torso(0.8, 0.2), L_STANCE, TA_WIND_R)], [0.12, merge(torso(-0.8, 0.4), L_LUNGE, TA_HOOK_R)], [0.46, S1]],
  hits: [{ t: 0.12, range: 2.3, arc: 70, dmg: 10, kb: 3, react: 'heavy', sfx: 'heavy', vfx: 'piston' }],
  motion: [[0, 0.12, 5]], approach: 1.5,
});
add({
  id: 't_knee', name: 'Tất Phản Lực', vi: 'Gối Phản Lực', style: 1, dur: 0.44, cancel: 0.24, special: 'footBoost',
  keys: [[0, merge(torso(0.3, 0.3), L_STANCE, TA_GRAB)], [0.12, merge(torso(0, 0.5), L_KNEE_R, { armR: [-0.4, 0, -0.3], elbowR: [-1.0, 0, 0], handR: [0, 0, 0], armL: [-0.4, 0, 0.3], elbowL: [-1.0, 0, 0], handL: [0, 0, 0] })], [0.44, S1]],
  hits: [{ t: 0.12, range: 2.1, arc: 60, dmg: 9, kb: 1.5, up: 5, react: 'heavy', vfx: 'kick', y: 1.0 }],
  motion: [[0, 0.12, 4]], approach: 1.3,
});
add({
  id: 't_pile', name: 'Phá Giáp Song Chưởng', vi: 'Song Chưởng Phá Giáp', style: 1, dur: 0.7, cancel: 0.46, finisher: true, energy: 4,
  keys: [[0, merge(torso(0, 0.3), L_CROUCH, TA_CHAMBER_BOTH)], [0.18, merge(torso(0, 0.5), L_LUNGE, TA_PALMS_BOTH)], [0.7, S1]],
  hits: [{ t: 0.18, range: 2.6, arc: 60, dmg: 18, kb: 9, up: 3, react: 'knock', stop: 0.13, shake: 0.6, sfx: 'huge', vfx: 'palmBlast' }],
  motion: [[0, 0.18, 5]], approach: 1.6, flash: 0.18,
});

// ======================= RUSH CHAIN: boost punch → elbow → thruster spin kick → rising palm =======================
add({
  id: 't_boostpunch', name: 'Xung Phản Quyền', vi: 'Đấm Lao Phản Lực', style: 1, dur: 0.5, cancel: 0.3, armor: true, special: 'boostDash', energy: 4,
  keys: [[0, merge(torso(-0.5, 0.5), L_LUNGE, TA_JAB_R)], [0.3, merge(torso(-0.5, 0.55), L_LUNGE, TA_JAB_R)], [0.5, S1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 1.5, max: 9, dmg: 12, react: 'heavy', kb: 6 }], rate: 24,
});
add({
  id: 't_elbow', name: 'Trửu Kích Cơ Khí', vi: 'Thúc Cùi Chỏ', style: 1, dur: 0.42, cancel: 0.22,
  keys: [[0, merge(torso(0.8, 0.2), L_STANCE, TA_WIND_R)], [0.1, merge(torso(-0.7, 0.4), L_LUNGE_R, TA_ELBOW_R)], [0.42, S1]],
  hits: [{ t: 0.1, range: 2.0, arc: 60, dmg: 9, kb: 2.5, react: 'light', vfx: 'piston' }],
  motion: [[0, 0.1, 4]], approach: 1.3,
});
add({
  id: 't_spinkick', name: 'Toàn Phản Cước', vi: 'Đá Xoay Phản Lực', style: 1, dur: 0.6, cancel: 0.36, special: 'footBoost',
  keys: [[0, merge(torso(0.6, 0.2), L_KICK_R, TA_GUARD)], [0.32, merge(torso(0, 0.2), L_KICK_R, TA_GUARD)], [0.6, S1]],
  spin: [0.04, 0.36, -1],
  hits: [{ t: 0.18, range: 2.7, arc: 180, radial: true, dmg: 11, kb: 6, up: 2, react: 'knock', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'kick', y: 1.0 }],
  motion: [[0, 0.3, 3]], approach: 1.5,
});
add({
  id: 't_launchpalm', name: 'Thăng Thiên Chưởng', vi: 'Chưởng Hất Thăng Thiên', style: 1, dur: 0.62, cancel: 0.4, special: 'launchFollow', finisher: true, energy: 4,
  keys: [[0, merge(torso(0.4, 0.5), L_CROUCH, { armR: [0.5, 0.2, -0.3], elbowR: [-1.6, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.3, 0.5], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] })], [0.16, merge(torso(-0.3, -0.3), L_STANCE, TA_UPPER_R)], [0.62, S1]],
  hop: [0.08, 0.3, 0.8], motion: [[0, 0.1, 3]], approach: 1.5,
  hits: [{ t: 0.16, range: 2.4, arc: 75, dmg: 12, kb: 1, up: 13, react: 'launch', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'palmBlast' }],
});

// ======================= SIDE CHAIN: strafing shot → boosted sweep → double palm =======================
add({
  id: 't_sideblast', name: 'Trắc Xạ', vi: 'Bắn Lướt Ngang', style: 1, dur: 0.46, cancel: 0.24, energy: 5,
  keys: [[0, merge(torso(-0.8, 0.2), L_WIDE, TA_GUARD)], [0.12, merge(torso(0.6, 0.3), L_STANCE, { ...TA_PALM_R, armL: [-0.9, -0.3, 0.5], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] })], [0.46, S1]],
  strafe: [0, 0.2, 9], approach: 2.5,
});
T_SHOTS.t_sideblast = [{ t: 0.12, kind: 'bolt', hand: 'R', dmg: 9, speed: 38, aim: 'target' }];
add({
  id: 't_sweep', name: 'Tảo Phản Cước', vi: 'Quét Chân Phản Lực', style: 1, dur: 0.5, cancel: 0.26, special: 'footBoost',
  keys: [[0, merge(torso(0.8, 0.3), L_STANCE, TA_GUARD)], [0.14, merge(torso(-0.6, 0.45), L_LOWKICK_R, TA_BRACE_BACK)], [0.5, S1]],
  hits: [{ t: 0.14, range: 2.4, arc: 100, dmg: 8, kb: 2, react: 'heavy', vfx: 'kick', y: 0.45 }],
  strafe: [0, 0.2, -9], approach: 1.6,
});
add({
  id: 't_backblast', name: 'Song Chưởng Xung Kích', vi: 'Song Chưởng Đẩy Lùi', style: 1, dur: 0.6, cancel: 0.4, finisher: true, energy: 4,
  keys: [[0, merge(torso(0, 0.3), L_CROUCH, TA_CHAMBER_BOTH)], [0.16, merge(torso(0, 0.4), L_LUNGE, TA_PALMS_BOTH)], [0.6, S1]],
  hits: [{ t: 0.16, range: 3.0, arc: 60, dmg: 14, kb: 10, up: 3, react: 'knock', stop: 0.12, shake: 0.5, sfx: 'huge', vfx: 'palmBlast' }],
  motion: [[0, 0.16, 4]], approach: 1.8, flash: 0.16,
});

// ======================= BACK + J: retreat volley =======================
add({
  id: 't_retreatshot', name: 'Hậu Thối Xạ Kích', vi: 'Lùi Bắn Hai Tay', style: 1, dur: 0.6, cancel: 0.36, energy: 8, special: 'backBoost',
  keys: [[0, merge(torso(0, -0.3), L_KICKBACK, TA_PALMS_BOTH)], [0.14, merge(torso(0, -0.4), L_AIR, TA_PALMS_BOTH)], [0.6, S1]],
  motion: [[0, 0.3, -9]], hop: [0.02, 0.4, 1.0],
});
T_SHOTS.t_retreatshot = [{ t: 0.14, kind: 'bolt', hand: 'R', dmg: 8, speed: 38, aim: 'target' }, { t: 0.2, kind: 'bolt', hand: 'L', dmg: 8, speed: 38, aim: 'target' }];

// ======================= AIR / FLIGHT =======================
add({
  id: 't_airbolt1', name: 'Không Xạ · Nhất', vi: 'Bắn Trên Không I', style: 1, dur: 0.38, cancel: 0.2, air: true, hover: true, energy: 5,
  keys: [[0, merge(torso(0.3, 0.3), L_AIR, TA_HOVER)], [0.1, merge(torso(-0.2, 0.4), L_AIR, { ...TA_PALM_R, armL: [0.15, 0, 0.8], elbowL: [-0.35, 0, 0], handL: [0, 0, 0] })], [0.38, merge(S1, L_AIR)]],
});
T_SHOTS.t_airbolt1 = [{ t: 0.1, kind: 'bolt', hand: 'R', dmg: 8, speed: 40, aim: 'target' }];
add({
  id: 't_airbolt2', name: 'Không Xạ · Nhị', vi: 'Bắn Trên Không II', style: 1, dur: 0.44, cancel: 0.24, air: true, hover: true, energy: 7,
  keys: [[0, merge(torso(-0.3, 0.3), L_AIR, TA_HOVER)], [0.1, merge(torso(0.2, 0.4), L_AIR, TA_PALMS_BOTH)], [0.44, merge(S1, L_AIR)]],
});
T_SHOTS.t_airbolt2 = [{ t: 0.1, kind: 'bolt', hand: 'L', dmg: 8, speed: 40, aim: 'target' }, { t: 0.18, kind: 'bolt', hand: 'R', dmg: 8, speed: 40, aim: 'target' }];
add({
  id: 't_airspin', name: 'Không Trung Toàn Cước', vi: 'Xoay Đá Trên Không', style: 1, dur: 0.46, cancel: 0.26, air: true, hover: true, special: 'footBoost',
  keys: [[0, merge(torso(0.4, 0.1), L_KICK_R, TA_GUARD)], [0.3, merge(torso(0, 0.1), L_KICK_R, TA_GUARD)], [0.46, merge(S1, L_AIR)]],
  spin: [0.03, 0.3, 1],
  hits: [{ t: 0.14, range: 2.5, arc: 180, radial: true, dmg: 10, kb: 3, up: 4, react: 'heavy', vfx: 'kick', y: 1.0 }],
});
add({
  id: 't_dropkick', name: 'Hạ Cánh Chấn Địa', vi: 'Đáp Đất Phản Lực', style: 1, dur: 0.72, cancel: 0.5, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_CROSS)], [0.14, merge(torso(0, 0.5), L_DROP, TA_SPREAD)], [0.72, POSE_LAND]],
  hits: [{ t: 0.14, range: 2.6, arc: 90, dmg: 10, kb: 2, up: -16, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'none' }],
  vy: [0.12, -30],
});

// ======================= CONTEXT =======================
add({
  id: 't_slideshot', name: 'Hoạt Xạ', vi: 'Trượt Gối Bắn', style: 1, dur: 0.6, cancel: 0.36, invuln: [0, 0.2], energy: 5,
  keys: [[0, merge(torso(0, -0.3), L_SLIDE, TA_PALM_R)], [0.3, merge(torso(0, -0.35), L_SLIDE, TA_PALM_R)], [0.6, S1]],
  dash: [{ t0: 0.03, t1: 0.2, extra: 1, max: 7, dmg: 9, react: 'heavy', kb: 4 }], rate: 24,
});
T_SHOTS.t_slideshot = [{ t: 0.24, kind: 'bolt', hand: 'R', dmg: 8, speed: 38, aim: 'target' }];
add({
  id: 't_counterblast', name: 'Phản Kích Song Chưởng', vi: 'Phản Đòn Song Chưởng', style: 1, dur: 0.9, cancel: 0.6, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi', energy: 4,
  keys: [[0, merge(torso(0.6, 0.3), L_CROUCH, TA_CHAMBER_BOTH)], [0.16, merge(torso(-0.3, 0.5), L_LUNGE, TA_PALMS_BOTH)], [0.9, S1]],
  hits: [{ t: 0.16, range: 2.8, arc: 80, dmg: 24, kb: 3, up: 12, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge', vfx: 'palmBlast' }],
  slowmo: [0.16, 0.5, 0.25], flash: 0.16,
});
add({
  id: 't_chargedpalm', name: 'Trọng Chưởng Pháo', vi: 'Quả Cầu Plasma', style: 3, dur: 0.9, cancel: 0.6, armor: true, energy: 18,
  keys: [[0, merge(torso(0.5, 0.3), L_PLANT, { armR: [0.4, 0.2, -0.4], elbowR: [-2.2, 0, 0], handR: [0, 0, 0], armL: [-1.2, -0.2, 0.3], elbowL: [-0.4, 0, 0], handL: [-0.3, 0, 0] })], [0.3, merge(torso(0.5, 0.3), L_PLANT, { armR: [0.4, 0.2, -0.4], elbowR: [-2.2, 0, 0], handR: [0, 0, 0], armL: [-1.2, -0.2, 0.3], elbowL: [-0.4, 0, 0], handL: [-0.3, 0, 0] })], [0.4, merge(torso(-0.4, 0.5), L_LUNGE, { ...TA_PALM_R, armL: [-0.9, -0.3, 0.5], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] })], [0.9, S1]],
  flash: 0.4,
});
T_SHOTS.t_chargedpalm = [{ t: 0.4, kind: 'orb', hand: 'R', dmg: 22, speed: 16, aim: 'target' }];

// ======================= SKILLS (K) =======================
add({
  id: 't_bolts', name: 'Tam Liên Quang Pháo', vi: 'Ba Phát Quang Pháo', style: 1, dur: 0.66, cancel: 0.44, skill: true, cd: 2.5, energy: 12,
  keys: [[0, merge(torso(0.3, 0.25), L_STANCE, { ...TA_PALM_R, armL: [-0.9, -0.3, 0.5], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] })], [0.12, merge(torso(-0.2, 0.3), L_STANCE, { ...TA_PALM_L, armR: [-0.9, 0.3, -0.5], elbowR: [-1.6, 0, 0], handR: [0, 0, 0] })], [0.24, merge(torso(0.3, 0.3), L_STANCE, { ...TA_PALM_R, armL: [-0.9, -0.3, 0.5], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] })], [0.36, merge(torso(-0.2, 0.3), L_STANCE, { ...TA_PALM_L, armR: [-0.9, 0.3, -0.5], elbowR: [-1.6, 0, 0], handR: [0, 0, 0] })], [0.66, S1]],
  rate: 26,
});
T_SHOTS.t_bolts = [{ t: 0.1, kind: 'bolt', hand: 'R', dmg: 7, speed: 40, aim: 'target' }, { t: 0.22, kind: 'bolt', hand: 'L', dmg: 7, speed: 40, aim: 'target' }, { t: 0.34, kind: 'bolt', hand: 'R', dmg: 7, speed: 40, aim: 'target' }];
add({
  id: 't_booststrike', name: 'Phản Lực Xung Kích', vi: 'Húc Vai Phản Lực', style: 1, dur: 0.9, cancel: 0.6, skill: true, cd: 5, armor: true, special: 'boostDash', energy: 15,
  keys: [[0, merge(torso(-0.4, 0.4), L_CROUCH, A_CROSS)], [0.18, merge(torso(-0.6, 0.7), L_LUNGE, TA_SHOULDER)], [0.5, merge(torso(-0.6, 0.7), L_LUNGE, TA_SHOULDER)], [0.9, S1]],
  dash: [{ t0: 0.18, t1: 0.44, extra: 2, max: 14, dmg: 16, react: 'knock', kb: 10, up: 3 }], rate: 24, flash: 0.18,
});
add({
  id: 't_missiles', name: 'Vi Tiễn Truy Kích', vi: 'Tên Lửa Dẫn Đường', style: 1, dur: 0.8, cancel: 0.5, skill: true, cd: 6, energy: 25, special: 'missiles',
  keys: [[0, merge(torso(0, -0.2), L_WIDE, TA_GUARD)], [0.2, merge(torso(0, -0.35), L_PLANT, { armR: [-0.3, 0, -0.6], elbowR: [-0.8, 0, 0], handR: [0, 0, 0], armL: [-0.3, 0, 0.6], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] })], [0.8, S1]],
});
T_SHOTS.t_missiles = salvo(0.22, 6, 0.055, 'missile', 6);
add({
  id: 't_pulse', name: 'Xung Điện Từ', vi: 'Sóng Xung Điện Từ', style: 1, dur: 0.8, cancel: 0.5, skill: true, cd: 6, armor: true, energy: 20, special: 'pulse',
  keys: [[0, merge(torso(0, 0.3), L_CROUCH, A_CROSS)], [0.3, merge(torso(0, -0.2), L_PLANT, TA_SPREAD)], [0.8, S1]],
  hits: [{ t: 0.3, range: 5, arc: 180, radial: true, dmg: 12, kb: 9, up: 3, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'heavy', vfx: 'pulse' }],
  flash: 0.3,
});
add({
  id: 't_missilerain', name: 'Thiên Vũ Tiễn', vi: 'Mưa Tên Lửa', style: 1, dur: 0.9, cancel: 0.6, skill: true, cd: 6, energy: 25, air: true, hover: true, special: 'missiles',
  keys: [[0, merge(torso(0, -0.3), L_AIR, TA_HOVER)], [0.2, merge(torso(0, -0.4), L_AIR, TA_SPREAD)], [0.9, merge(S1, L_AIR)]],
});
T_SHOTS.t_missilerain = salvo(0.22, 8, 0.05, 'missile', 5);
add({
  id: 't_beam', name: 'Lõi Tinh Hà Pháo', vi: 'Pháo Lõi Tinh Hà', style: 3, dur: 1.5, cancel: 1.22, skill: true, cd: 9, armor: true, energy: 35, special: 'beam',
  keys: [[0, merge(torso(0, -0.2), L_PLANT, TA_SPREAD)], [0.3, merge(torso(0, 0.12), L_PLANT, TA_BRACE_BACK)], [1.2, merge(torso(0, 0.12), L_PLANT, TA_BRACE_BACK)], [1.5, S1]],
  flash: 0.35,
});

export const T_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['t_jab', 't_hook', 't_knee', 't_pile'],
  rush: ['t_boostpunch', 't_elbow', 't_spinkick', 't_launchpalm'],
  side: ['t_sideblast', 't_sweep', 't_backblast', 't_backblast'],
  air: ['t_airbolt1', 't_airbolt2', 't_airspin', 't_dropkick'],
};
export const T_HUD_SKILLS = [
  { id: 't_bolts', key: 'K' }, { id: 't_booststrike', key: '→K' }, { id: 't_missiles', key: '←K' }, { id: 't_pulse', key: 'Lướt+K' }, { id: 't_missilerain', key: 'Không+K' }, { id: 't_beam', key: 'Giữ K' },
];
export const T_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: T_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ hướng tới + J)', items: T_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi lượn vòng (giữ hướng ngang + J)', items: T_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không / đang bay (J)', items: T_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 't_retreatshot' },
    { input: 'Shift → J (lướt + J)', id: 't_slideshot' },
    { input: 'Né hoàn hảo → J', id: 't_counterblast' },
    { input: 'Giữ J rồi thả', id: 't_chargedpalm' },
  ] },
  { group: 'Tuyệt kỹ (K) — tốn năng lượng lõi', items: T_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
