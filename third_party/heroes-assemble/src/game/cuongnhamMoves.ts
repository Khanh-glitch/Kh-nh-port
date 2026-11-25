import { add } from './moves';
import { merge, torso, L_LUNGE, L_WIDE, L_CROUCH, L_STAND, L_AIR, L_TUCK, locomotion } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  CƯƠNG NHAM — motion language: *mass*. Every action starts by sinking the hips (anticipation is
//  weight shifting, not a flourish), commits with a full-body twist, and ends in a held follow-through
//  while the arm cools. Hands are boulders: arms are scaled up in the class while they strike.
// =====================================================================================

// ---------------- arms ----------------
export const CA_HANG: Pose = { armR: [-0.2, 0.1, -0.5], elbowR: [-0.8, 0, 0], handR: [0, 0, 0], armL: [-0.2, -0.1, 0.5], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] };
export const CA_GUARD: Pose = { armR: [-1.0, 0.3, -0.45], elbowR: [-1.7, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.45], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const CA_WIND_R: Pose = { armR: [0.9, 0.4, -0.9], elbowR: [-1.4, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.45], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const CA_PUNCH_R: Pose = { armR: [-1.5, 0.05, -0.05], elbowR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-0.7, -0.3, 0.5], elbowL: [-1.8, 0, 0], handL: [0, 0, 0] };
export const CA_ELBOW_R: Pose = { armR: [-1.6, 0.9, -0.5], elbowR: [-2.3, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.3, 0.5], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] };
export const CA_OVERHEAD: Pose = { armR: [-2.9, 0, -0.3], elbowR: [-0.3, 0, 0], handR: [0, 0, 0], armL: [-2.9, 0, 0.3], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
export const CA_SMASH: Pose = { armR: [-0.5, 0, -0.2], elbowR: [-0.2, 0, 0], handR: [0, 0, 0], armL: [-0.5, 0, 0.2], elbowL: [-0.2, 0, 0], handL: [0, 0, 0] };
export const CA_UPPER_R: Pose = { armR: [-1.9, 0.1, -0.1], elbowR: [-1.2, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.3, 0.5], elbowL: [-1.4, 0, 0], handL: [0, 0, 0] };
export const CA_LOW_R: Pose = { armR: [-0.2, 0.3, -0.4], elbowR: [-0.2, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.45], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const CA_SWEEP_R: Pose = { armR: [-0.3, -0.3, -1.6], elbowR: [-0.1, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.45], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const CA_SWEEP_WIND: Pose = { armR: [-0.4, 0.8, 0.5], elbowR: [-1.2, 0, 0], handR: [0, 0, 0], armL: [-0.9, -0.3, 0.45], elbowL: [-1.7, 0, 0], handL: [0, 0, 0] };
export const CA_SPREAD: Pose = { armR: [-0.2, 0, -1.4], elbowR: [-0.3, 0, 0], handR: [0, 0, 0], armL: [-0.2, 0, 1.4], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
export const CA_SKY_R: Pose = { armR: [-2.95, 0, -0.15], elbowR: [-0.1, 0, 0], handR: [0, 0, 0], armL: [-0.3, 0, 0.6], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] };
export const CA_THROW_R: Pose = { armR: [-1.9, 0.2, -0.3], elbowR: [-0.25, 0, 0], handR: [0, 0, 0], armL: [-0.4, 0, 0.6], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] };
export const CA_PLANT: Pose = { armR: [-0.35, 0, -0.35], elbowR: [-0.15, 0, 0], handR: [0, 0, 0], armL: [-0.35, 0, 0.35], elbowL: [-0.15, 0, 0], handL: [0, 0, 0] };
export const CA_CROSS_GUARD: Pose = { armR: [-1.3, 1.0, -0.2], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [-1.3, -1.0, 0.2], elbowL: [-1.5, 0, 0], handL: [0, 0, 0] };
const L_HEAVY: Pose = { thighL: [-0.4, 0, 0.18], kneeL: [0.7, 0, 0], footL: [-0.3, 0, -0.18], thighR: [0.1, 0, -0.2], kneeR: [0.5, 0, 0], footR: [-0.5, 0, 0.2], P: [0, -0.12, 0] };
export const L_ROOT: Pose = { thighL: [-0.25, 0, 0.5], kneeL: [0.9, 0, 0], footL: [-0.65, 0, -0.5], thighR: [-0.25, 0, -0.5], kneeR: [0.9, 0, 0], footR: [-0.65, 0, 0.5], P: [0, -0.3, 0] };

export const CNT: Record<number, Pose> = {
  0: merge(torso(0, 0.04), L_STAND, CA_HANG),
  1: merge(torso(-0.12, 0.14), L_HEAVY, CA_GUARD),
  2: merge(torso(-0.12, 0.14), L_HEAVY, CA_GUARD),
  3: merge(torso(0, 0.1), L_ROOT, CA_SPREAD),
};
const S1 = CNT[1];
export const POSE_ROOT = merge(torso(0, 0.2), L_ROOT, CA_PLANT);

/** heavy gait: shoulders roll, hips drop on every footfall, arms hang like weights */
export function cnLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01, 0, 0.1);
  const s = Math.sin(phase), c = Math.cos(phase);
  return merge(base, {
    armR: [-s * 0.3 - 0.15, 0.1, -0.5], elbowR: [-0.7 - speed01 * 0.5, 0, 0], handR: [0, 0, 0],
    armL: [s * 0.3 - 0.15, -0.1, 0.5], elbowL: [-0.7 - speed01 * 0.5, 0, 0], handL: [0, 0, 0],
    spine: [0.18 + speed01 * 0.14, -s * 0.1, 0], chest: [0.1 + speed01 * 0.06, -s * 0.16, -s * 0.05],
    P: [0, -0.1 - speed01 * 0.04 - Math.abs(c) * 0.06, 0],
  });
}

// ======================= BASE CHAIN: fist → elbow → hammer → blast =======================
add({
  id: 'l_fist', name: 'Nham Quyền', vi: 'Quyền Dung Nham', style: 1, dur: 0.54, cancel: 0.3,
  keys: [[0, merge(torso(0.9, 0.2), L_HEAVY, CA_WIND_R)], [0.26, merge(torso(-0.9, 0.45), L_LUNGE, CA_PUNCH_R)], [0.54, S1]],
  hits: [{ t: 0.26, range: 3.5, arc: 55, dmg: 15, kb: 5, react: 'heavy', stop: 0.12, shake: 0.5, sfx: 'heavy', vfx: 'fist' }],
  motion: [[0, 0.26, 3.2]], approach: 2.0, rate: 16,
});
add({
  id: 'l_elbow', name: 'Trụ Nham', vi: 'Thúc Chỏ Đá Nóng', style: 1, dur: 0.52, cancel: 0.3,
  keys: [[0, merge(torso(0.9, 0.2), L_HEAVY, CA_WIND_R)], [0.24, merge(torso(-0.8, 0.4), L_LUNGE, CA_ELBOW_R)], [0.52, S1]],
  hits: [{ t: 0.24, range: 3.1, arc: 70, dmg: 13, kb: 4, up: 1, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'fist' }],
  motion: [[0, 0.24, 3.0]], approach: 1.8, rate: 16,
});
add({
  id: 'l_hammer', name: 'Đại Chùy Nham', vi: 'Búa Hai Tay', style: 1, dur: 0.8, cancel: 0.52, armor: true,
  keys: [[0, merge(torso(0, -0.2), L_CROUCH, CA_OVERHEAD)], [0.2, merge(torso(0, -0.3), L_WIDE, CA_OVERHEAD)], [0.42, merge(torso(0, 0.9), L_ROOT, CA_SMASH)], [0.8, S1]],
  hits: [{ t: 0.42, range: 3.8, arc: 110, dmg: 22, kb: 7, up: 3, react: 'knock', stop: 0.16, shake: 0.9, sfx: 'huge', vfx: 'hammer' }],
  approach: 2.2, rate: 15,
});
add({
  id: 'l_blast', name: 'Phun Nhiệt', vi: 'Bùng Nổ Nhiệt Lượng', style: 3, dur: 0.76, cancel: 0.5, finisher: true, armor: true, special: 'blast',
  keys: [[0, merge(torso(0, 0.5), L_CROUCH, CA_PLANT)], [0.3, merge(torso(0, -0.2), L_ROOT, CA_SPREAD)], [0.76, S1]],
  hits: [{ t: 0.32, range: 5.0, arc: 180, radial: true, dmg: 18, kb: 10, up: 5, react: 'knock', stop: 0.15, shake: 1.0, sfx: 'huge', vfx: 'blast' }],
  flash: 0.32, rate: 14,
});

// ======================= RUSH CHAIN: molten lunge → upper → giant fist → blast =======================
add({
  id: 'l_lunge', name: 'Nham Thân Xung', vi: 'Hóa Dung Nham Lao Tới', style: 1, dur: 0.6, cancel: 0.36, armor: true, special: 'molten',
  keys: [[0, merge(torso(0, 0.6), L_CROUCH, CA_CROSS_GUARD)], [0.1, merge(torso(-0.5, 0.8), L_LUNGE, CA_PUNCH_R)], [0.6, S1]],
  dash: [{ t0: 0.1, t1: 0.3, extra: 1.3, max: 8.5, dmg: 15, react: 'knock', kb: 8, up: 2 }], rate: 18,
});
add({
  id: 'l_upper', name: 'Thăng Nham Quyền', vi: 'Móc Dung Nham Lên', style: 1, dur: 0.62, cancel: 0.4, armor: true,
  keys: [[0, merge(torso(0.5, 0.4), L_CROUCH, CA_LOW_R)], [0.26, merge(torso(-0.6, -0.3), L_LUNGE, CA_UPPER_R)], [0.62, S1]],
  hits: [{ t: 0.26, range: 3.4, arc: 70, dmg: 16, kb: 1, up: 13, react: 'launch', stop: 0.14, shake: 0.6, sfx: 'heavy', vfx: 'upper' }],
  hop: [0.14, 0.42, 0.5], approach: 1.8, rate: 16,
});
add({
  id: 'l_megafist', name: 'Cự Thủ Hỏa Quyền', vi: 'Nắm Đấm Magma Khổng Lồ', style: 1, dur: 0.95, cancel: 0.64, armor: true, special: 'fistshot',
  keys: [[0, merge(torso(1.0, 0.1), L_ROOT, CA_WIND_R)], [0.36, merge(torso(1.0, 0.1), L_ROOT, CA_WIND_R)], [0.42, merge(torso(-1.0, 0.5), L_LUNGE, CA_PUNCH_R)], [0.95, S1]],
  flash: 0.42, rate: 14,
});

// ======================= SIDE CHAIN: sweep → backhand → blast =======================
add({
  id: 'l_sweep', name: 'Quét Nham Tiên', vi: 'Quét Cánh Tay Nóng Chảy', style: 1, dur: 0.64, cancel: 0.38, armor: true,
  keys: [[0, merge(torso(1.0, 0.2), L_ROOT, CA_SWEEP_WIND)], [0.3, merge(torso(-1.0, 0.25), L_WIDE, CA_SWEEP_R)], [0.64, S1]],
  hits: [{ t: 0.3, range: 4.6, arc: 180, radial: true, dmg: 14, kb: 6, react: 'heavy', stop: 0.1, shake: 0.5, sfx: 'heavy', vfx: 'sweep' }],
  spin: [0.1, 0.42, -1], rate: 16,
});
add({
  id: 'l_backhand', name: 'Phản Thủ Nham', vi: 'Tát Ngược Dung Nham', style: 1, dur: 0.52, cancel: 0.3,
  keys: [[0, merge(torso(-0.9, 0.15), L_HEAVY, CA_SWEEP_R)], [0.22, merge(torso(0.9, 0.3), L_LUNGE, CA_SWEEP_WIND)], [0.52, S1]],
  hits: [{ t: 0.22, range: 3.4, arc: 95, dmg: 12, kb: 5.5, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'fist' }],
  motion: [[0, 0.22, 2.4]], approach: 2.0, rate: 16,
});

// ======================= BACK + J: obsidian shell =======================
add({
  id: 'l_crust', name: 'Giáp Nham', vi: 'Vỏ Obsidian Phản Nhiệt', style: 1, dur: 0.8, cancel: 0.48, special: 'crust', invuln: [0, 0.2],
  keys: [[0, merge(torso(0, 0.3), L_CROUCH, CA_CROSS_GUARD)], [0.22, merge(torso(0, 0.1), L_ROOT, CA_CROSS_GUARD)], [0.8, S1]],
  rate: 16,
});

// ======================= AIR =======================
add({
  id: 'l_airfist1', name: 'Không Quyền · Nhất', vi: 'Đấm Nặng Trên Không', style: 1, dur: 0.46, cancel: 0.26, air: true, hover: true,
  keys: [[0, merge(torso(0.8, 0.1), L_AIR, CA_WIND_R)], [0.18, merge(torso(-0.8, 0.4), L_AIR, CA_PUNCH_R)], [0.46, merge(S1, L_AIR)]],
  hits: [{ t: 0.18, range: 3.5, arc: 60, dmg: 13, kb: 4, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'fist' }],
});
add({
  id: 'l_airfist2', name: 'Không Quyền · Nhị', vi: 'Đập Chéo Trên Không', style: 1, dur: 0.5, cancel: 0.3, air: true, hover: true,
  keys: [[0, merge(torso(-0.8, 0.1), L_AIR, CA_SWEEP_WIND)], [0.2, merge(torso(0.8, 0.4), L_AIR, CA_SWEEP_R)], [0.5, merge(S1, L_AIR)]],
  hits: [{ t: 0.2, range: 3.6, arc: 90, dmg: 14, kb: 5, up: 3, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'fist' }],
});
add({
  id: 'l_dive', name: 'Thiên Nham Giáng', vi: 'Giáng Xuống Như Núi Lửa', style: 1, dur: 0.8, cancel: 0.54, air: true, special: 'dive', finisher: true, big: true,
  keys: [[0, merge(torso(0, 0.1), L_TUCK, CA_OVERHEAD)], [0.14, merge(torso(0, 0.8), L_WIDE, CA_SMASH)], [0.8, S1]],
  hits: [{ t: 0.14, range: 3.4, arc: 90, dmg: 14, kb: 2, up: -16, react: 'slam', stop: 0.1, sfx: 'heavy', vfx: 'none' }],
  vy: [0.14, -30],
});

// ======================= CONTEXT =======================
add({
  id: 'l_shoulder', name: 'Húc Nham', vi: 'Húc Vai Dung Nham', style: 1, dur: 0.68, cancel: 0.42, armor: true, special: 'molten',
  keys: [[0, merge(torso(0, 0.6), L_CROUCH, CA_CROSS_GUARD)], [0.12, merge(torso(0.3, 0.8), L_LUNGE, { armR: [-0.4, 0, -0.5], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [-1.2, -0.4, 0.6], elbowL: [-1.2, 0, 0], handL: [0, 0, 0] })], [0.68, S1]],
  dash: [{ t0: 0.08, t1: 0.32, extra: 1.5, max: 9.5, dmg: 15, react: 'knock', kb: 9, up: 3 }], rate: 18,
});
add({
  id: 'l_counter', name: 'Phản Nham', vi: 'Nắm Lấy & Thiêu Rụi', style: 1, dur: 0.95, cancel: 0.62, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi',
  keys: [[0, merge(torso(0.6, 0.3), L_CROUCH, CA_CROSS_GUARD)], [0.18, merge(torso(-0.5, 0.5), L_LUNGE, CA_UPPER_R)], [0.95, S1]],
  hits: [{ t: 0.18, range: 3.4, arc: 80, dmg: 24, kb: 3, up: 12, react: 'launch', stop: 0.18, shake: 0.8, sfx: 'huge', vfx: 'upper' }],
  slowmo: [0.18, 0.5, 0.25], flash: 0.18,
});
add({
  id: 'l_megapunch', name: 'Đại Hỏa Quyền', vi: 'Cú Đấm Nung Chảy Cả Cánh Tay', style: 3, dur: 1.08, cancel: 0.74, armor: true, special: 'mega',
  keys: [[0, merge(torso(1.1, 0.1), L_ROOT, CA_WIND_R)], [0.5, merge(torso(1.1, 0.1), L_ROOT, CA_WIND_R)], [0.6, merge(torso(-1.1, 0.6), L_LUNGE, CA_PUNCH_R)], [1.08, S1]],
  hits: [{ t: 0.6, range: 4.6, arc: 70, dmg: 30, kb: 12, up: 4, react: 'knock', stop: 0.24, shake: 1.2, sfx: 'huge', vfx: 'mega' }],
  motion: [[0.5, 0.6, 5]], approach: 2.6, flash: 0.6, rate: 13,
});

// ======================= SKILLS (K) =======================
add({
  id: 'l_magma', name: 'Dung Nham Cầu', vi: 'Ném Ba Khối Magma', style: 1, dur: 0.9, cancel: 0.58, skill: true, cd: 4, special: 'magma',
  keys: [[0, merge(torso(0.6, 0.1), L_ROOT, CA_SKY_R)], [0.28, merge(torso(-0.5, 0.35), L_HEAVY, CA_THROW_R)], [0.9, S1]],
  rate: 15,
});
add({
  id: 'l_fissure', name: 'Liệt Địa Dung Nham', vi: 'Khe Nứt Phun Trào', style: 1, dur: 0.95, cancel: 0.64, skill: true, cd: 6, armor: true, special: 'fissure',
  keys: [[0, merge(torso(0, 0.6), L_CROUCH, CA_PLANT)], [0.3, merge(torso(0, 0.8), L_ROOT, CA_SMASH)], [0.95, S1]],
  rate: 14,
});
add({
  id: 'l_vent', name: 'Xả Nhiệt', vi: 'Giải Phóng Nhiệt Lượng', style: 1, dur: 0.82, cancel: 0.52, skill: true, cd: 7, armor: true, special: 'vent',
  keys: [[0, merge(torso(0, 0.5), L_CROUCH, CA_CROSS_GUARD)], [0.3, merge(torso(0, -0.2), L_ROOT, CA_SPREAD)], [0.82, S1]],
  hits: [{ t: 0.3, range: 5.4, arc: 180, radial: true, dmg: 14, kb: 11, up: 4, react: 'knock', stop: 0.12, shake: 0.8, sfx: 'huge', vfx: 'vent' }],
  flash: 0.3, rate: 14,
});
add({
  id: 'l_tide', name: 'Nham Triều', vi: 'Thủy Triều Dung Nham', style: 1, dur: 1.15, cancel: 0.84, skill: true, cd: 8, armor: true, special: 'tide',
  keys: [[0, merge(torso(0, 0.7), L_CROUCH, CA_CROSS_GUARD)], [0.2, merge(torso(0, 0.9), L_LUNGE, CA_SMASH)], [0.62, merge(torso(0, 0.9), L_LUNGE, CA_SMASH)], [1.15, S1]],
  dash: [{ t0: 0.2, t1: 0.62, extra: 2, max: 13, dmg: 18, react: 'knock', kb: 9, up: 3 }], rate: 14,
});
add({
  id: 'l_meteor', name: 'Thiên Hỏa Lạc', vi: 'Mưa Thiên Thạch Magma', style: 1, dur: 1.05, cancel: 0.72, skill: true, cd: 8, air: true, hover: true, special: 'meteors',
  keys: [[0, merge(torso(0, -0.1), L_AIR, CA_SKY_R)], [0.3, merge(torso(0, 0.2), L_AIR, CA_THROW_R)], [1.05, merge(S1, L_AIR)]],
});
add({
  id: 'l_erupt', name: 'Đại Phún Trào', vi: 'Núi Lửa Bùng Phát', style: 3, dur: 2.0, cancel: 1.62, skill: true, cd: 11, armor: true, special: 'erupt',
  keys: [[0, merge(torso(0, 0.5), L_CROUCH, CA_PLANT)], [0.5, merge(torso(0, 0.9), L_ROOT, { armR: [-0.1, 0, -0.3], elbowR: [-0.1, 0, 0], handR: [0, 0, 0], armL: [-0.1, 0, 0.3], elbowL: [-0.1, 0, 0], handL: [0, 0, 0] })], [1.5, merge(torso(0, 0.9), L_ROOT, CA_PLANT)], [1.62, merge(torso(0, -0.4), L_WIDE, CA_OVERHEAD)], [2.0, S1]],
  flash: 1.52, rate: 14,
});

export const CN_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['l_fist', 'l_elbow', 'l_hammer', 'l_blast'],
  rush: ['l_lunge', 'l_upper', 'l_megafist', 'l_blast'],
  side: ['l_sweep', 'l_backhand', 'l_blast', 'l_blast'],
  air: ['l_airfist1', 'l_airfist2', 'l_dive', 'l_dive'],
};
export const CN_HUD_SKILLS = [
  { id: 'l_magma', key: 'K' }, { id: 'l_fissure', key: '→K' }, { id: 'l_vent', key: '←K' }, { id: 'l_tide', key: 'Lướt+K' }, { id: 'l_meteor', key: 'Không+K' }, { id: 'l_erupt', key: 'Giữ K' },
];
export const CN_COST: Record<string, number> = { l_fissure: 15, l_vent: 20, l_tide: 20, l_meteor: 35, l_erupt: 50 };
export const CN_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: CN_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ → + J)', items: CN_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi quét (giữ ↔ + J)', items: CN_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (J khi đang nhảy)', items: [CN_CHAINS.air[0], CN_CHAINS.air[1], CN_CHAINS.air[2]].map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'l_crust' },
    { input: 'Shift → J', id: 'l_shoulder' },
    { input: 'Né hoàn hảo → J', id: 'l_counter' },
    { input: 'Giữ J rồi thả', id: 'l_megapunch' },
  ] },
  { group: 'Tuyệt kỹ (K) — tốn Nhiệt', items: CN_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
