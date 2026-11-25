import { add } from './moves';
import { merge, torso, mirror, L_STAND } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  HƯ VƯƠNG — move language: STILLNESS, then wrongness.
//  No wind-ups, no flourishes. The body drifts a hand's-width above the floor, the head
//  tilts, a limb simply becomes too long, and space itself does the cutting. Hits arrive
//  on a delay, from a place the opponent was not looking.
// =====================================================================================

// ---------------- vocabulary ----------------
/** feet hang pointed, weightless — the robe hides them anyway */
export const L_DRIFT: Pose = { thighL: [0.05, 0, 0.03], kneeL: [0.1, 0, 0], footL: [0.6, 0, 0], thighR: [0.0, 0, -0.03], kneeR: [0.08, 0, 0], footR: [0.55, 0, 0], P: [0, -0.02, 0] };
export const L_DRIFT_F: Pose = { thighL: [-0.25, 0, 0.04], kneeL: [0.2, 0, 0], footL: [0.5, 0, 0], thighR: [0.2, 0, -0.04], kneeR: [0.3, 0, 0], footR: [0.7, 0, 0], P: [0, -0.02, 0] };
export const L_FLOAT_UP: Pose = { thighL: [0.12, 0, 0.05], kneeL: [0.6, 0, 0], footL: [0.7, 0, 0], thighR: [0.05, 0, -0.05], kneeR: [0.5, 0, 0], footR: [0.7, 0, 0], P: [0, 0.05, 0] };
export const HA_IDLE: Pose = { armR: [-0.55, 0.55, -0.2], elbowR: [-1.6, 0, 0], handR: [0, 0, 0.2], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] };
export const HA_PALM_R: Pose = { armR: [-1.45, 0.1, -0.1], elbowR: [-0.1, 0, 0], handR: [0.15, 0, 0] };
export const HA_PALM_L: Pose = mirror(HA_PALM_R);
export const HA_PALMS: Pose = merge(HA_PALM_R, HA_PALM_L);
export const HA_RAISE: Pose = { armR: [-2.5, 0.1, -0.5], elbowR: [-0.3, 0, 0], handR: [0.3, 0, 0], armL: [-2.5, -0.1, 0.5], elbowL: [-0.3, 0, 0], handL: [0.3, 0, 0] };
export const HA_SPREAD: Pose = { armR: [-0.3, 0, -1.4], elbowR: [-0.15, 0, 0], handR: [0.3, 0, 0], armL: [-0.3, 0, 1.4], elbowL: [-0.15, 0, 0], handL: [0.3, 0, 0] };
export const HA_SLAM: Pose = { armR: [-1.0, 0.1, -0.2], elbowR: [-0.2, 0, 0], handR: [0.8, 0, 0], armL: [-1.0, -0.1, 0.2], elbowL: [-0.2, 0, 0], handL: [0.8, 0, 0] };
export const HA_HANG: Pose = { armR: [0.05, 0, -0.15], elbowR: [-0.15, 0, 0], handR: [0, 0, 0], armL: [0.05, 0, 0.15], elbowL: [-0.15, 0, 0], handL: [0, 0, 0] };
export const HA_CLAW_R: Pose = { armR: [-1.7, 0.2, -0.15], elbowR: [-0.5, 0, 0], handR: [0.6, 0, 0.3], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] };
export const HA_REND_UP: Pose = { armR: [-2.7, 0.15, -0.3], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] };
export const HA_REND_DN: Pose = { armR: [-0.9, 0.0, -0.1], elbowR: [-0.1, 0, 0], handR: [0.5, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] };
const TILT: Pose = { head: [0.04, 0, 0.24] };
const TILT_BACK: Pose = { head: [-0.28, 0, -0.1] };

export const HT: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, HA_HANG, TILT),
  1: merge(torso(-0.08, 0.04), L_DRIFT, HA_IDLE, TILT),
  2: merge(torso(-0.08, 0.04), L_DRIFT, HA_IDLE, TILT),
  3: merge(torso(0, 0.0), L_DRIFT, HA_SPREAD, TILT_BACK),
};
const S1 = HT[1];
export const H_POSE_HURT_LIFT: Pose = merge(torso(0, -0.1), L_FLOAT_UP, HA_RAISE, TILT_BACK);
/** glide: almost no leg cycle. Arms hang. The torso leans into the direction of travel, head stays level. */
export function huLocomotion(phase: number, k: number): Pose {
  const s = Math.sin(phase * 0.5);
  return merge(torso(0, 0.1 + k * 0.32), k > 0.3 ? L_DRIFT_F : L_DRIFT, {
    armR: [0.25 + k * 0.5 + s * 0.04, 0.05, -0.2 - k * 0.15], elbowR: [-0.15, 0, 0], handR: [0.2, 0, 0],
    armL: [0.25 + k * 0.5 - s * 0.04, -0.05, 0.2 + k * 0.15], elbowL: [-0.15, 0, 0], handL: [0.2, 0, 0],
    head: [-0.1 - k * 0.25, 0, 0.1 + s * 0.04], P: [0, -0.03, 0],
  });
}

// ---------------- limb distortion (arms get too long during strikes) ----------------
export interface Stretch { t0: number; t1: number; k: number; hand: 'R' | 'L' | 'RL'; neck?: number }
export const H_STRETCH: Record<string, Stretch> = {
  h_touch: { t0: 0.06, t1: 0.22, k: 1.35, hand: 'R' },
  h_rend: { t0: 0.1, t1: 0.42, k: 1.75, hand: 'R' },
  h_lash: { t0: 0.1, t1: 0.4, k: 1.4, hand: 'RL' },
  h_crush: { t0: 0.2, t1: 0.55, k: 1.45, hand: 'RL' },
  h_sweep: { t0: 0.08, t1: 0.35, k: 1.5, hand: 'R' },
  h_air1: { t0: 0.04, t1: 0.2, k: 1.4, hand: 'R' },
  h_air3: { t0: 0.1, t1: 0.34, k: 1.7, hand: 'R' },
  h_counter: { t0: 0.12, t1: 0.34, k: 1.6, hand: 'R' },
  h_curse: { t0: 0.2, t1: 0.7, k: 1.35, hand: 'R', neck: 1.9 },
  h_rift: { t0: 0.1, t1: 0.7, k: 1.3, hand: 'RL', neck: 1.4 },
  h_grasp: { t0: 0.1, t1: 1.15, k: 1.9, hand: 'R', neck: 1.4 },
  h_domain: { t0: 0.3, t1: 1.2, k: 1.25, hand: 'RL', neck: 2.0 },
  h_wraith: { t0: 0.1, t1: 0.6, k: 1.25, hand: 'RL' },
  h_singularity: { t0: 0.1, t1: 0.7, k: 1.5, hand: 'R', neck: 1.5 },
};

/** status effects applied by a landed hit of this move */
export const H_STATUS: Record<string, { slow?: [number, number]; root?: number; dread?: number; curse?: number }> = {
  h_lash: { dread: 2.0 },
  h_crush: { slow: [2.4, 0.62] },
  h_sweep: { slow: [1.6, 0.7] },
  h_pulse: { slow: [1.4, 0.7], dread: 2.0 },
  h_phase: { dread: 1.5 },
  h_counter: { curse: 4 },
  h_spike: { slow: [1.2, 0.75] },
};

export const H_CHAINS: Record<string, string[]> = {
  base: ['h_touch', 'h_rend', 'h_lash', 'h_crush'],
  rush: ['h_phase', 'h_spike', 'h_lash', 'h_crush'],
  side: ['h_sweep', 'h_touch', 'h_rend', 'h_crush'],
  air: ['h_air1', 'h_air2', 'h_air3', 'h_air3'],
};

// ======================= BASE: touch → rend → lash → crush =======================
add({
  id: 'h_touch', name: 'Chạm Hư', vi: 'Chạm Hư Không', style: 1, dur: 0.44, cancel: 0.22,
  keys: [[0, merge(torso(0.25, 0.05), L_DRIFT_F, { ...HA_IDLE, armR: [0.1, 0.4, -0.3], elbowR: [-0.6, 0, 0] }, TILT)], [0.12, merge(torso(-0.35, 0.18), L_DRIFT_F, HA_PALM_R, TILT)], [0.44, S1]],
  hits: [{ t: 0.12, range: 2.7, arc: 55, dmg: 6, kb: 2, react: 'light', vfx: 'touch' }],
  motion: [[0, 0.12, 3.2]], approach: 1.5,
});
add({
  id: 'h_rend', name: 'Xé Không', vi: 'Xé Rách Không Gian', style: 1, dur: 0.62, cancel: 0.34,
  keys: [[0, merge(torso(0.1, -0.05), L_DRIFT, HA_REND_UP, TILT_BACK)], [0.2, merge(torso(-0.2, 0.42), L_DRIFT_F, HA_REND_DN, TILT)], [0.62, S1]],
  hits: [{ t: 0.2, range: 4.0, arc: 38, dmg: 9, kb: 3, react: 'heavy', sfx: 'heavy', vfx: 'rend', stop: 0.07 }],
  motion: [[0.08, 0.2, 3]], approach: 2.4, reach: 11,
});
add({
  id: 'h_lash', name: 'Roi Bóng', vi: 'Roi Xúc Tu Bóng Tối', style: 1, dur: 0.66, cancel: 0.38,
  keys: [[0, merge(torso(0, 0.0), L_DRIFT, HA_SPREAD, TILT_BACK)], [0.2, merge(torso(0.2, 0.2), L_DRIFT_F, { armR: [-1.3, 0.8, -0.2], elbowR: [-0.3, 0, 0], handR: [0.3, 0, 0], armL: [-1.3, -0.8, 0.2], elbowL: [-0.3, 0, 0], handL: [0.3, 0, 0] }, TILT)], [0.66, S1]],
  hits: [{ t: 0.2, range: 3.5, arc: 180, radial: true, dmg: 9, kb: 4, react: 'heavy', sfx: 'heavy', vfx: 'lash' }],
  motion: [[0, 0.2, 1.5]], approach: 1.8,
});
add({
  id: 'h_crush', name: 'Trấn Áp', vi: 'Trọng Lực Đè Nát', style: 1, dur: 0.9, cancel: 0.6, finisher: true, flash: 0.36,
  keys: [[0, merge(torso(0, -0.1), L_FLOAT_UP, HA_RAISE, TILT_BACK)], [0.2, merge(torso(0, -0.2), L_FLOAT_UP, HA_RAISE, TILT_BACK)], [0.36, merge(torso(0, 0.6), L_DRIFT_F, HA_SLAM, TILT)], [0.9, S1]],
  hits: [{ t: 0.36, range: 3.8, arc: 180, radial: true, dmg: 15, kb: 6, up: 2, react: 'knock', sfx: 'huge', vfx: 'crush', stop: 0.12, shake: 0.6 }],
  hop: [0.08, 0.34, 0.55], approach: 1.6,
});

// ======================= RUSH: phase → spike → lash → crush =======================
add({
  id: 'h_phase', name: 'Hiện Hình', vi: 'Xuất Hiện Sau Lưng', style: 1, dur: 0.64, cancel: 0.36, special: 'counter',
  keys: [[0, merge(torso(0.5, 0.0), L_DRIFT, HA_IDLE, TILT)], [0.22, merge(torso(-0.7, 0.2), L_DRIFT_F, { armR: [-1.2, -0.9, -0.4], elbowR: [-0.4, 0, 0], handR: [0.4, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] }, TILT)], [0.64, S1]],
  hits: [{ t: 0.22, range: 2.8, arc: 100, dmg: 9, kb: 2, up: 5, react: 'heavy', vfx: 'phase', stop: 0.07 }],
});
add({
  id: 'h_spike', name: 'Gai Bóng', vi: 'Gai Bóng Từ Dưới Đất', style: 1, dur: 0.78, cancel: 0.5,
  keys: [[0, merge(torso(0, 0.2), L_DRIFT, { ...HA_IDLE, armR: [-0.7, 0.2, -0.15], elbowR: [-0.5, 0, 0], handR: [0.9, 0, 0] }, TILT)], [0.16, merge(torso(0, 0.45), L_DRIFT_F, { ...HA_IDLE, armR: [-1.0, 0.1, -0.1], elbowR: [-0.1, 0, 0], handR: [1.3, 0, 0] }, TILT)], [0.78, S1]],
  special: 'groundSpike', motion: [[0, 0.2, 2]],
});
add({
  id: 'h_sweep', name: 'Quét Nguyền', vi: 'Sóng Nguyền Rủa', style: 1, dur: 0.58, cancel: 0.32,
  keys: [[0, merge(torso(0.6, 0.1), L_DRIFT, HA_SPREAD, TILT)], [0.18, merge(torso(-0.7, 0.3), L_DRIFT_F, { armR: [-1.2, -0.9, -0.5], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] }, TILT)], [0.58, S1]],
  hits: [{ t: 0.18, range: 3.4, arc: 110, dmg: 8, kb: 2, react: 'heavy', vfx: 'sweep' }],
  strafe: [0, 0.2, 7], approach: 2.2,
});
add({
  id: 'h_pulse', name: 'Áp Chế', vi: 'Sóng Áp Lực Vô Hình', style: 1, dur: 0.66, cancel: 0.4, armor: true, energy: 10,
  keys: [[0, merge(torso(0, -0.2), L_FLOAT_UP, HA_SPREAD, TILT_BACK)], [0.22, merge(torso(0, 0.2), L_DRIFT, HA_PALMS, TILT)], [0.66, S1]],
  hits: [{ t: 0.22, range: 4.0, arc: 180, radial: true, dmg: 7, kb: 9, up: 2, react: 'knock', sfx: 'heavy', vfx: 'pulse', stop: 0.08, shake: 0.4 }],
});

// ======================= AIR =======================
add({
  id: 'h_air1', name: 'Chạm Hư · Không', vi: 'Quét Tay Trên Không', style: 1, dur: 0.4, cancel: 0.2, air: true, hover: true,
  keys: [[0, merge(torso(0.3, 0.0), L_FLOAT_UP, HA_IDLE, TILT)], [0.12, merge(torso(-0.4, 0.2), L_FLOAT_UP, HA_PALM_R, TILT)], [0.4, merge(S1, L_FLOAT_UP)]],
  hits: [{ t: 0.12, range: 3.0, arc: 70, dmg: 7, kb: 2, react: 'light', vfx: 'touch' }],
});
add({
  id: 'h_air2', name: 'Vòng Xúc Tu', vi: 'Xúc Tu Xoáy Trên Không', style: 1, dur: 0.46, cancel: 0.24, air: true, hover: true,
  keys: [[0, merge(torso(0, 0.0), L_FLOAT_UP, HA_SPREAD, TILT_BACK)], [0.16, merge(torso(0, 0.2), L_FLOAT_UP, HA_PALMS, TILT)], [0.46, merge(S1, L_FLOAT_UP)]],
  hits: [{ t: 0.16, range: 3.2, arc: 180, radial: true, dmg: 8, kb: 3, up: 4, react: 'heavy', vfx: 'lash' }],
});
add({
  id: 'h_air3', name: 'Rạch Giáng', vi: 'Xé Không Gian Hạ Xuống', style: 1, dur: 0.56, cancel: 0.32, air: true, hover: true,
  keys: [[0, merge(torso(0, -0.1), L_FLOAT_UP, HA_REND_UP, TILT_BACK)], [0.18, merge(torso(0, 0.5), L_FLOAT_UP, HA_REND_DN, TILT)], [0.56, merge(S1, L_FLOAT_UP)]],
  hits: [{ t: 0.18, range: 3.8, arc: 60, dmg: 10, kb: 2, up: -11, react: 'slam', sfx: 'heavy', vfx: 'rend' }],
});

// ======================= COUNTER (after a perfect blink) =======================
add({
  id: 'h_counter', name: 'Phản Hư', vi: 'Phản Đòn Xuyên Không', style: 1, dur: 0.7, cancel: 0.42, special: 'counter', finisher: true,
  keys: [[0, merge(torso(0.4, 0.0), L_DRIFT, HA_IDLE, TILT)], [0.22, merge(torso(-0.5, 0.4), L_DRIFT_F, HA_CLAW_R, TILT)], [0.7, S1]],
  hits: [{ t: 0.22, range: 3.2, arc: 80, dmg: 16, kb: 4, up: 8, react: 'launch', sfx: 'huge', vfx: 'rend', stop: 0.12, shake: 0.5 }],
  invuln: [0, 0.25],
});

// ======================= SKILLS (K) =======================
add({
  id: 'h_curse', name: 'Nguyền Ấn Hư Không', vi: 'Ấn Nguyền', style: 1, dur: 0.9, cancel: 0.58, skill: true, cd: 6, energy: 18,
  keys: [[0, merge(torso(0, 0.0), L_DRIFT, HA_IDLE, TILT)], [0.25, merge(torso(0, 0.1), L_DRIFT, HA_PALM_R, { head: [0.1, 0, 0.35] })], [0.9, S1]],
  special: 'curse',
});
add({
  id: 'h_rift', name: 'Liệt Không Trảm', vi: 'Vết Nứt Xuyên Không', style: 1, dur: 1.05, cancel: 0.66, skill: true, cd: 5, energy: 20,
  keys: [[0, merge(torso(0, -0.05), L_DRIFT, HA_RAISE, TILT_BACK)], [0.3, merge(torso(0, 0.1), L_DRIFT, { armR: [-1.5, 0.4, -0.2], elbowR: [-0.1, 0, 0], handR: [0.2, 0, 0], armL: [-1.5, -0.4, 0.2], elbowL: [-0.1, 0, 0], handL: [0.2, 0, 0] }, TILT)], [0.62, merge(torso(0, 0.45), L_DRIFT_F, HA_SLAM, TILT)], [1.05, S1]],
  special: 'riftCut',
});
add({
  id: 'h_wraith', name: 'Triệu Ảnh Vệ', vi: 'Triệu Hồi Thực Thể Bóng', style: 1, dur: 0.95, cancel: 0.6, skill: true, cd: 10, energy: 28,
  keys: [[0, merge(torso(0, 0.0), L_DRIFT, HA_SPREAD, TILT_BACK)], [0.3, merge(torso(0, 0.1), L_FLOAT_UP, HA_RAISE, TILT_BACK)], [0.95, S1]],
  special: 'wraith',
});
add({
  id: 'h_singularity', name: 'Điểm Kỳ Dị', vi: 'Hố Đen Nuốt Ánh Sáng', style: 1, dur: 0.95, cancel: 0.6, skill: true, cd: 9, energy: 25,
  keys: [[0, merge(torso(0.2, 0.0), L_DRIFT, HA_IDLE, TILT)], [0.28, merge(torso(-0.2, 0.2), L_DRIFT_F, HA_PALM_R, TILT)], [0.95, S1]],
  special: 'singularity',
});
add({
  id: 'h_judgement', name: 'Hư Phán', vi: 'Ấn Phán Quyết Giáng Xuống', style: 1, dur: 0.9, cancel: 0.62, skill: true, cd: 5, energy: 15, air: true, special: 'dive', big: true, finisher: true,
  keys: [[0, merge(torso(0, -0.2), L_FLOAT_UP, HA_RAISE, TILT_BACK)], [0.14, merge(torso(0, 0.7), L_DRIFT_F, HA_SLAM, TILT)], [0.9, S1]],
  vy: [0.16, -30],
});
add({
  id: 'h_domain', name: 'Lãnh Địa Hư Vô', vi: 'Quy Luật Bị Bẻ Cong', style: 3, dur: 1.55, cancel: 1.1, skill: true, cd: 22, energy: 40, cine: true, shot: 'huDomain', invuln: [0, 1.0],
  keys: [[0, merge(torso(0, 0.0), L_DRIFT, HA_SPREAD, TILT_BACK)], [0.5, merge(torso(0, -0.2), L_FLOAT_UP, HA_RAISE, TILT_BACK)], [0.9, merge(torso(0, 0.35), L_DRIFT_F, HA_SLAM, TILT)], [1.55, HT[3]]],
  special: 'domain',
});
add({
  id: 'h_grasp', name: 'Vô Hình Chưởng', vi: 'Nắm Giữ Hư Không', style: 1, dur: 1.45, cancel: 1.05, skill: true, cd: 9, energy: 15,
  keys: [[0, merge(torso(0, 0.0), L_DRIFT, HA_IDLE, TILT)], [0.28, merge(torso(0, 0.15), L_DRIFT_F, { armR: [-1.6, 0.1, -0.1], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] }, { head: [0.0, 0, 0.1] })], [0.9, merge(torso(0, 0.0), L_DRIFT, { armR: [-2.3, 0.1, -0.2], elbowR: [-0.2, 0, 0], handR: [0.5, 0, 0], armL: [-0.4, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0, 0, -0.2] }, TILT_BACK)], [1.2, merge(torso(0, 0.5), L_DRIFT_F, HA_SLAM, TILT)], [1.45, S1]],
  special: 'grasp',
});

export const H_HUD_SKILLS = [
  { id: 'h_curse', key: 'K' }, { id: 'h_rift', key: '→K' }, { id: 'h_wraith', key: '←K' }, { id: 'h_singularity', key: 'Lướt+K' }, { id: 'h_judgement', key: 'Không+K' }, { id: 'h_domain', key: 'Giữ K' },
];
export const H_MOVE_LIST = [
  { group: 'Chuỗi đòn (J)', items: [
    { input: 'J', id: 'h_touch' }, { input: 'J ×2', id: 'h_rend' }, { input: 'J ×3', id: 'h_lash' }, { input: 'J ×4', id: 'h_crush' },
  ] },
  { group: 'Tiến + J / Ngang + J', items: [
    { input: '→J', id: 'h_phase' }, { input: '→J ×2', id: 'h_spike' }, { input: '↔J', id: 'h_sweep' }, { input: '←J', id: 'h_pulse' },
  ] },
  { group: 'Trên không', items: [
    { input: 'Không+J', id: 'h_air1' }, { input: 'Không+J ×2', id: 'h_air2' }, { input: 'Không+J ×3', id: 'h_air3' }, { input: 'Sau Hư Bộ + J', id: 'h_spike' },
  ] },
  { group: 'Quyền năng (K)', items: [
    { input: 'K', id: 'h_curse' }, { input: '→K', id: 'h_rift' }, { input: '←K', id: 'h_wraith' }, { input: 'Lướt+K', id: 'h_singularity' }, { input: 'Không+K', id: 'h_judgement' },
  ] },
  { group: 'Tụ lực & phản đòn', items: [
    { input: 'Giữ K', id: 'h_domain' }, { input: 'Giữ J', id: 'h_grasp' }, { input: 'J sau né hoàn hảo', id: 'h_counter' },
  ] },
];
