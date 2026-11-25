import { add } from './moves';
import { merge, torso } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  HUYỀN VÂN — motion language: *stillness*. She never touches the ground (hips are lifted by P.y),
//  legs hang loose and trail behind movement, the torso barely turns — all the work is in the
//  hands: a lifted finger, an open palm, a slow clenching fist. Anticipation is a pause, not a wind-up.
// =====================================================================================

const LIFT = 0.3;
/** lift a pose off the ground */
export const fl = (p: Pose, y = LIFT): Pose => ({ ...p, P: [0, y, 0] });

// ---------------- legs: weightless ----------------
export const HL_FLOAT: Pose = { thighL: [0.14, 0, 0.07], kneeL: [0.32, 0, 0], footL: [0.55, 0, 0], thighR: [0.04, 0, -0.07], kneeR: [0.26, 0, 0], footR: [0.55, 0, 0] };
export const HL_TRAIL: Pose = { thighL: [-0.45, 0, 0.08], kneeL: [0.7, 0, 0], footL: [0.7, 0, 0], thighR: [-0.3, 0, -0.08], kneeR: [0.6, 0, 0], footR: [0.7, 0, 0] };
export const HL_CROSS: Pose = { thighL: [0.2, 0, -0.1], kneeL: [0.5, 0, 0], footL: [0.5, 0, 0], thighR: [0.08, 0, 0.12], kneeR: [0.4, 0, 0], footR: [0.5, 0, 0] };
export const HL_TUCK: Pose = { thighL: [-0.9, 0, 0.12], kneeL: [1.5, 0, 0], footL: [0.5, 0, 0], thighR: [-0.6, 0, -0.12], kneeR: [1.3, 0, 0], footR: [0.5, 0, 0] };
export const HL_SPLAY: Pose = { thighL: [0.0, 0, 0.3], kneeL: [0.3, 0, 0], footL: [0.5, 0, 0], thighR: [0.0, 0, -0.3], kneeR: [0.3, 0, 0], footR: [0.5, 0, 0] };

// ---------------- arms: the vocabulary of will ----------------
export const HA_REST: Pose = { armR: [-0.95, 0.25, -0.75], elbowR: [-1.5, 0, 0], handR: [-0.6, 0, 0], armL: [0.12, 0, 0.32], elbowL: [-0.35, 0, 0], handL: [0.2, 0, 0] };
export const HA_POINT_R: Pose = { armR: [-1.55, 0.05, -0.12], elbowR: [-0.08, 0, 0], handR: [-0.2, 0, 0], armL: [-0.3, 0, 0.5], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] };
export const HA_FLICK_PREP: Pose = { armR: [-1.1, 0.2, -0.3], elbowR: [-1.7, 0, 0], handR: [0.4, 0, 0], armL: [-0.3, 0, 0.5], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] };
export const HA_PALM_R: Pose = { armR: [-1.45, 0, -0.2], elbowR: [-0.2, 0, 0], handR: [-0.55, 0, 0], armL: [-0.2, 0, 0.5], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };
export const HA_PALMS: Pose = { armR: [-1.45, 0, -0.25], elbowR: [-0.2, 0, 0], handR: [-0.55, 0, 0], armL: [-1.45, 0, 0.25], elbowL: [-0.2, 0, 0], handL: [-0.55, 0, 0] };
export const HA_RAISE: Pose = { armR: [-2.5, 0, -0.45], elbowR: [-0.3, 0, 0], handR: [-0.4, 0, 0], armL: [-2.5, 0, 0.45], elbowL: [-0.3, 0, 0], handL: [-0.4, 0, 0] };
export const HA_CLAW: Pose = { armR: [-1.6, 0.1, -0.15], elbowR: [-0.15, 0, 0], handR: [-0.4, 0, 0], armL: [-0.5, 0, 0.6], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };
export const HA_PULL: Pose = { armR: [-0.7, 0.35, -0.5], elbowR: [-1.9, 0, 0], handR: [-0.3, 0, 0], armL: [-0.7, -0.35, 0.5], elbowL: [-1.9, 0, 0], handL: [-0.3, 0, 0] };
export const HA_SPREAD: Pose = { armR: [-0.35, 0, -1.55], elbowR: [-0.15, 0, 0], handR: [-0.4, 0, 0], armL: [-0.35, 0, 1.55], elbowL: [-0.15, 0, 0], handL: [-0.4, 0, 0] };
export const HA_GUARD: Pose = { armR: [-1.2, 0.9, -0.2], elbowR: [-1.4, 0, 0], handR: [-0.3, 0, 0.3], armL: [-1.2, -0.9, 0.2], elbowL: [-1.4, 0, 0], handL: [-0.3, 0, -0.3] };
export const HA_SKY: Pose = { armR: [-2.85, 0, -0.2], elbowR: [-0.1, 0, 0], handR: [-0.5, 0, 0], armL: [0.1, 0, 0.5], elbowL: [-0.5, 0, 0], handL: [0, 0, 0] };
export const HA_CRUSH: Pose = { armR: [-1.5, 0, -0.3], elbowR: [-0.6, 0, 0], handR: [-1.0, 0, 0], armL: [-1.5, 0, 0.3], elbowL: [-0.6, 0, 0], handL: [-1.0, 0, 0] };
export const HA_THROW: Pose = { armR: [-2.2, 0.1, -0.2], elbowR: [-0.2, 0, 0], handR: [-0.2, 0, 0], armL: [-0.4, 0, 0.5], elbowL: [-0.7, 0, 0], handL: [0, 0, 0] };

export const HVT: Record<number, Pose> = {
  0: fl(merge(torso(0, 0.02), HL_FLOAT, HA_REST)),
  1: fl(merge(torso(-0.08, 0.04), HL_FLOAT, HA_REST)),
  2: fl(merge(torso(-0.08, 0.04), HL_FLOAT, HA_REST)),
  3: fl(merge(torso(0, -0.05), HL_SPLAY, HA_RAISE)),
};
const S1 = HVT[1];
const P = (...ps: Pose[]) => fl(merge(...ps));

export const POSE_HV_HURT: Pose = P(torso(0.2, -0.4), HL_TRAIL, { armR: [0.4, 0, -0.7], armL: [0.4, 0, 0.7], elbowR: [-0.6, 0, 0], elbowL: [-0.6, 0, 0] });

/** glide: legs stream behind, torso leans in, one hand trailing */
export function hvLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase * 0.5);
  const lean = 0.12 + speed01 * 0.45;
  return fl(merge(torso(s * 0.04, lean), {
    thighL: [-0.25 - speed01 * 0.5, 0, 0.08], kneeL: [0.45 + speed01 * 0.5, 0, 0], footL: [0.7, 0, 0],
    thighR: [-0.12 - speed01 * 0.45, 0, -0.08], kneeR: [0.4 + speed01 * 0.5, 0, 0], footR: [0.7, 0, 0],
    armR: [0.2 + speed01 * 0.5, 0.1, -0.5 - speed01 * 0.2], elbowR: [-0.5, 0, 0], handR: [0.2, 0, 0],
    armL: [-0.6 + s * 0.08, -0.2, 0.55], elbowL: [-1.1, 0, 0], handL: [-0.4, 0, 0],
  }), 0.3 + Math.sin(phase) * 0.02);
}

// ======================= BASE CHAIN: flick → pull → push → hurl =======================
add({
  id: 'hv_flick', name: 'Điểm Chỉ Lực', vi: 'Búng Ngón Áp Lực', style: 1, dur: 0.34, cancel: 0.17,
  keys: [[0, P(torso(-0.2, 0.02), HL_FLOAT, HA_FLICK_PREP)], [0.08, P(torso(0.1, 0.05), HL_FLOAT, HA_POINT_R)], [0.34, S1]],
  hits: [{ t: 0.1, range: 4.4, arc: 40, dmg: 7, kb: 2.2, react: 'light', vfx: 'flick' }],
  approach: 3.4, reach: 6,
});
add({
  id: 'hv_pull', name: 'Hấp Dẫn Vạn Vật', vi: 'Hút Vật & Đối Thủ', style: 1, dur: 0.54, cancel: 0.3,
  keys: [[0, P(torso(0, 0), HL_FLOAT, HA_CLAW)], [0.2, P(torso(0, -0.1), HL_FLOAT, HA_PULL)], [0.54, S1]],
  hits: [{ t: 0.2, range: 7, arc: 45, dmg: 8, kb: -6, react: 'heavy', stop: 0.06, vfx: 'pull' }],
  approach: 5.2, reach: 5,
});
add({
  id: 'hv_push', name: 'Đẩy Không Chưởng', vi: 'Chưởng Áp Lực', style: 1, dur: 0.54, cancel: 0.34,
  keys: [[0, P(torso(0, 0.08), HL_TUCK, HA_PULL)], [0.18, P(torso(0, -0.1), HL_FLOAT, HA_PALMS)], [0.54, S1]],
  hits: [{ t: 0.18, range: 4.8, arc: 75, dmg: 12, kb: 8, up: 2, react: 'knock', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'push' }],
  approach: 3.4, reach: 5,
});
add({
  id: 'hv_hurl', name: 'Phóng Thạch Quy Tụ', vi: 'Ném Toàn Bộ Vật Thể', style: 1, dur: 0.82, cancel: 0.5, finisher: true, special: 'hurl',
  keys: [[0, P(torso(0, 0.1), HL_TUCK, HA_SKY)], [0.2, P(torso(0, -0.15), HL_FLOAT, HA_THROW)], [0.82, S1]],
  flash: 0.2, approach: 5.5, reach: 5,
});

// ======================= RUSH CHAIN: blink → whip → lift → hurl =======================
add({
  id: 'hv_blink', name: 'Dịch Chuyển Tâm Lực', vi: 'Xếp Không Gian', style: 1, dur: 0.5, cancel: 0.3, special: 'blink',
  keys: [[0, P(torso(0, 0), HL_TUCK, HA_GUARD)], [0.1, P(torso(0.2, 0.05), HL_FLOAT, HA_PALM_R)], [0.5, S1]],
  hits: [{ t: 0.26, range: 3.6, arc: 100, dmg: 8, kb: 3, react: 'heavy', vfx: 'flick' }],
});
add({
  id: 'hv_whip', name: 'Tiên Vô Hình', vi: 'Roi Áp Lực', style: 1, dur: 0.5, cancel: 0.3,
  keys: [[0, P(torso(0.5, 0), HL_CROSS, HA_PULL)], [0.18, P(torso(-0.6, 0.05), HL_FLOAT, HA_SPREAD)], [0.5, S1]],
  hits: [{ t: 0.18, range: 4.8, arc: 180, radial: true, dmg: 10, kb: 5, up: 1, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'whip' }],
  spin: [0.1, 0.3, 1], approach: 2.5,
});
add({
  id: 'hv_lift', name: 'Thăng Không Thủ', vi: 'Nâng Đối Thủ', style: 1, dur: 0.64, cancel: 0.42,
  keys: [[0, P(torso(0, 0.3), HL_TUCK, { armR: [0.2, 0, -0.3], elbowR: [-0.6, 0, 0], handR: [0.4, 0, 0], armL: [0.2, 0, 0.3], elbowL: [-0.6, 0, 0], handL: [0.4, 0, 0] })], [0.22, P(torso(0, -0.25), HL_FLOAT, HA_RAISE)], [0.64, S1]],
  hits: [{ t: 0.22, range: 3.8, arc: 80, dmg: 9, kb: 1, up: 12, react: 'launch', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'lift' }],
  approach: 3.2, reach: 6,
});

// ======================= SIDE CHAIN: orbit shots → spiral → hurl =======================
add({
  id: 'hv_orbit1', name: 'Quỹ Đạo Thạch Nhất', vi: 'Thạch Xoay Phải', style: 1, dur: 0.46, cancel: 0.26, special: 'orbitshot',
  keys: [[0, P(torso(-0.3, 0.05), HL_CROSS, HA_FLICK_PREP)], [0.14, P(torso(0.3, 0.05), HL_FLOAT, HA_POINT_R)], [0.46, S1]],
  strafe: [0, 0.24, 8], approach: 5,
});
add({
  id: 'hv_orbit2', name: 'Quỹ Đạo Thạch Nhị', vi: 'Thạch Xoay Trái', style: 1, dur: 0.46, cancel: 0.26, special: 'orbitshot',
  keys: [[0, P(torso(0.3, 0.05), HL_CROSS, HA_FLICK_PREP)], [0.14, P(torso(-0.3, 0.05), HL_FLOAT, HA_POINT_R)], [0.46, S1]],
  strafe: [0, 0.24, -8], approach: 5,
});
add({
  id: 'hv_spiral', name: 'Xoắn Ốc Không Gian', vi: 'Xoắn Vặn Quanh Thân', style: 1, dur: 0.62, cancel: 0.4,
  keys: [[0, P(torso(0, 0.1), HL_TUCK, HA_GUARD)], [0.22, P(torso(0, -0.1), HL_SPLAY, HA_SPREAD)], [0.62, S1]],
  hits: [{ t: 0.22, range: 4.6, arc: 180, radial: true, dmg: 11, kb: 4, up: 4, react: 'knock', stop: 0.08, shake: 0.4, sfx: 'heavy', vfx: 'spiral' }],
  spin: [0.05, 0.5, 2],
});

// ======================= BACK + J =======================
add({
  id: 'hv_repel', name: 'Bài Không Chấn', vi: 'Đẩy Lùi Mọi Hướng', style: 1, dur: 0.62, cancel: 0.38, invuln: [0, 0.22],
  keys: [[0, P(torso(0, 0.1), HL_TUCK, HA_GUARD)], [0.2, P(torso(0, -0.2), HL_SPLAY, HA_SPREAD)], [0.62, S1]],
  hits: [{ t: 0.2, range: 5.2, arc: 180, radial: true, dmg: 7, kb: 10, up: 3, react: 'knock', stop: 0.08, shake: 0.5, sfx: 'heavy', vfx: 'repel' }],
  flash: 0.2,
});

// ======================= AIR =======================
add({
  id: 'hv_airflick1', name: 'Không Chỉ · Nhất', vi: 'Búng Ngón Trên Không', style: 1, dur: 0.36, cancel: 0.2, air: true, hover: true,
  keys: [[0, P(torso(-0.2, 0.05), HL_FLOAT, HA_FLICK_PREP)], [0.1, P(torso(0.1, 0.1), HL_TRAIL, HA_POINT_R)], [0.36, P(S1)]],
  hits: [{ t: 0.1, range: 5.2, arc: 45, dmg: 7, kb: 2, react: 'light', vfx: 'flick' }],
});
add({
  id: 'hv_airflick2', name: 'Không Chỉ · Nhị', vi: 'Búng Ngón Trên Không', style: 1, dur: 0.38, cancel: 0.22, air: true, hover: true,
  keys: [[0, P(torso(0.2, 0.05), HL_FLOAT, HA_FLICK_PREP)], [0.1, P(torso(-0.1, 0.1), HL_TRAIL, HA_POINT_R)], [0.38, P(S1)]],
  hits: [{ t: 0.1, range: 5.2, arc: 45, dmg: 8, kb: 2.5, react: 'heavy', vfx: 'flick' }],
});
add({
  id: 'hv_airpush', name: 'Không Đẩy', vi: 'Chưởng Áp Lực Trên Không', style: 1, dur: 0.46, cancel: 0.28, air: true, hover: true,
  keys: [[0, P(torso(0, 0.1), HL_TUCK, HA_PULL)], [0.14, P(torso(0, -0.1), HL_FLOAT, HA_PALMS)], [0.46, P(S1)]],
  hits: [{ t: 0.14, range: 5.0, arc: 80, dmg: 10, kb: 6, up: 3, react: 'knock', stop: 0.08, sfx: 'heavy', vfx: 'push' }],
});
add({
  id: 'hv_stonefall', name: 'Thiên Thạch Giáng', vi: 'Giáng Mình Như Đá', style: 1, dur: 0.74, cancel: 0.5, air: true, special: 'dive', finisher: true,
  keys: [[0, P(torso(0, 0.2), HL_TUCK, HA_SKY)], [0.14, P(torso(0, 0.5), HL_TRAIL, HA_THROW, { P: [0, 0.1, 0] })], [0.74, S1]],
  hits: [{ t: 0.14, range: 3, arc: 90, dmg: 10, kb: 2, up: -16, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'none' }],
  vy: [0.12, -30],
});

// ======================= CONTEXT =======================
add({
  id: 'hv_glide', name: 'Lướt Không Chưởng', vi: 'Trượt Không Xô Đẩy', style: 1, dur: 0.6, cancel: 0.36, invuln: [0, 0.2],
  keys: [[0, P(torso(0, 0.45), HL_TRAIL, HA_PALMS)], [0.3, P(torso(0, 0.45), HL_TRAIL, HA_PALMS)], [0.6, S1]],
  dash: [{ t0: 0.03, t1: 0.22, extra: 1, max: 7, dmg: 9, react: 'heavy', kb: 4 }], rate: 24,
});
add({
  id: 'hv_counter', name: 'Phản Vực', vi: 'Gấp Không Gian Phản Đòn', style: 1, dur: 0.9, cancel: 0.6, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi',
  keys: [[0, P(torso(0.4, 0.1), HL_TUCK, HA_GUARD)], [0.16, P(torso(-0.3, -0.1), HL_FLOAT, HA_PALMS)], [0.9, S1]],
  hits: [{ t: 0.16, range: 3, arc: 90, dmg: 22, kb: 3, up: 12, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge', vfx: 'push' }],
  slowmo: [0.16, 0.5, 0.25], flash: 0.16,
});
add({
  id: 'hv_cannon', name: 'Trọng Lực Pháo', vi: 'Sóng Áp Lực Khổng Lồ', style: 3, dur: 1.0, cancel: 0.7, armor: true, special: 'cannon',
  keys: [[0, P(torso(0, 0.15), HL_TUCK, HA_PULL)], [0.4, P(torso(0, -0.1), HL_FLOAT, HA_PULL)], [0.46, P(torso(0, -0.25), HL_SPLAY, HA_PALMS)], [1.0, S1]],
  flash: 0.44,
});

// ======================= SKILLS (K) =======================
add({
  id: 'hv_grip', name: 'Tâm Khóa', vi: 'Nâng Đối Thủ Lên Không', style: 1, dur: 1.9, cancel: 0.55, skill: true, cd: 7, special: 'grip',
  keys: [[0, P(torso(0, 0.05), HL_FLOAT, HA_CLAW)], [0.28, P(torso(0, -0.15), HL_FLOAT, HA_CRUSH)], [1.9, P(torso(0, -0.1), HL_FLOAT, HA_CRUSH)]],
  rate: 14,
});
add({
  id: 'hv_slam', name: 'Quăng Địa', vi: 'Nện Đối Thủ Xuống Đất', style: 1, dur: 0.66, cancel: 0.5, special: 'slam',
  keys: [[0, P(torso(0, -0.1), HL_FLOAT, HA_SKY)], [0.2, P(torso(0, 0.3), HL_TRAIL, { armR: [-0.4, 0, -0.3], elbowR: [-0.2, 0, 0], handR: [0, 0, 0], armL: [-0.4, 0, 0.3], elbowL: [-0.2, 0, 0], handL: [0, 0, 0] })], [0.66, S1]],
  flash: 0.38,
});
add({
  id: 'hv_squeeze', name: 'Bóp Nghiền', vi: 'Nén Chặt Đối Thủ', style: 1, dur: 1.2, cancel: 1.05, special: 'squeeze', armor: true,
  keys: [[0, P(torso(0, 0), HL_FLOAT, HA_CRUSH)], [0.9, P(torso(0, -0.1), HL_TUCK, { armR: [-1.3, 0, -0.1], elbowR: [-1.1, 0, 0], handR: [-1.3, 0, 0], armL: [-1.3, 0, 0.1], elbowL: [-1.1, 0, 0], handL: [-1.3, 0, 0] })], [1.2, S1]],
  flash: 0.9, rate: 14,
});
add({
  id: 'hv_rift', name: 'Địa Liệt', vi: 'Xé Toạc Mặt Đất', style: 1, dur: 0.82, cancel: 0.5, skill: true, cd: 6, special: 'rift',
  keys: [[0, P(torso(0, 0.15), HL_TUCK, HA_RAISE)], [0.22, P(torso(0, -0.1), HL_FLOAT, HA_PALMS)], [0.82, S1]],
});
add({
  id: 'hv_bubble', name: 'Tâm Giới', vi: 'Màng Chắn Tâm Linh', style: 1, dur: 0.76, cancel: 0.45, skill: true, cd: 8, special: 'bubble', invuln: [0, 0.4],
  keys: [[0, P(torso(0, 0.1), HL_TUCK, HA_GUARD)], [0.2, P(torso(0, -0.1), HL_SPLAY, HA_SPREAD)], [0.76, S1]],
});
add({
  id: 'hv_vortex', name: 'Xoáy Không Gian', vi: 'Xoắn Vặn Không Gian', style: 1, dur: 1.0, cancel: 0.7, skill: true, cd: 8, special: 'vortex',
  keys: [[0, P(torso(0.3, 0.05), HL_CROSS, HA_PULL)], [0.28, P(torso(-0.3, -0.1), HL_FLOAT, HA_CRUSH)], [1.0, S1]],
});
add({
  id: 'hv_rain', name: 'Thiên Vũ Thạch', vi: 'Mưa Đá Từ Trời', style: 1, dur: 0.92, cancel: 0.6, skill: true, cd: 7, air: true, hover: true, special: 'rain',
  keys: [[0, P(torso(0, -0.1), HL_FLOAT, HA_SKY)], [0.25, P(torso(0, -0.2), HL_SPLAY, HA_RAISE)], [0.92, P(S1)]],
});
add({
  id: 'hv_gravity', name: 'Trọng Lực Nghiền', vi: 'Nghiền Nát Cả Vùng Đất', style: 3, dur: 1.75, cancel: 1.4, skill: true, cd: 11, armor: true, special: 'gravity',
  keys: [[0, P(torso(0, 0), HL_TUCK, HA_SKY)], [0.4, P(torso(0, -0.3), HL_SPLAY, HA_RAISE)], [1.2, P(torso(0, -0.3), HL_SPLAY, HA_RAISE)], [1.3, P(torso(0, 0.15), HL_FLOAT, HA_CRUSH)], [1.75, S1]],
  flash: 1.25,
});

export const HV_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['hv_flick', 'hv_pull', 'hv_push', 'hv_hurl'],
  rush: ['hv_blink', 'hv_whip', 'hv_lift', 'hv_hurl'],
  side: ['hv_orbit1', 'hv_orbit2', 'hv_spiral', 'hv_hurl'],
  air: ['hv_airflick1', 'hv_airflick2', 'hv_airpush', 'hv_stonefall'],
};
export const HV_HUD_SKILLS = [
  { id: 'hv_grip', key: 'K' }, { id: 'hv_rift', key: '→K' }, { id: 'hv_bubble', key: '←K' }, { id: 'hv_vortex', key: 'Lướt+K' }, { id: 'hv_rain', key: 'Không+K' }, { id: 'hv_gravity', key: 'Giữ K' },
];
export const HV_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục) — mỗi đòn gom thêm vật thể', items: HV_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ → + J)', items: HV_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi quỹ đạo (giữ ↔ + J)', items: HV_CHAINS.side.map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (J khi đang nhảy)', items: HV_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'hv_repel' },
    { input: 'Shift → J', id: 'hv_glide' },
    { input: 'Né hoàn hảo → J', id: 'hv_counter' },
    { input: 'Giữ J rồi thả', id: 'hv_cannon' },
  ] },
  { group: 'Khống chế (sau Tâm Khóa)', items: [
    { input: 'Đang nâng + J', id: 'hv_slam' },
    { input: 'Đang nâng + K', id: 'hv_squeeze' },
  ] },
  { group: 'Tuyệt kỹ (K)', items: HV_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
