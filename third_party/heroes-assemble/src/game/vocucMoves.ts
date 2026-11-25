import { add } from './moves';
import { merge, torso, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_LUNGE, L_WIDE } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  VÔ CỰC (Kūgen Sora) — Thiên Nhãn Vô Cực.
//  Motion identity: Effortless, poised, slightly arrogant mastery of distance and space.
//  Minimal wasted motion: one hand often relaxed by his coat while the other shapes spatial laws
//  with a fingertip or open palm; steps glide across compressed space.
// ============================================================================================

const L_POISE: Pose = {
  thighL: [-0.14, 0.08, 0.14], kneeL: [0.24, 0, 0], footL: [-0.1, 0, -0.12],
  thighR: [0.12, -0.1, -0.14], kneeR: [0.22, 0, 0], footR: [-0.12, 0, 0.12],
  P: [0, -0.04, 0],
};
const L_GLIDE: Pose = {
  thighL: [-0.62, 0.06, 0.16], kneeL: [0.78, 0, 0], footL: [-0.16, 0, -0.1],
  thighR: [0.38, -0.06, -0.16], kneeR: [0.25, 0, 0], footR: [-0.52, 0, 0.1],
  P: [0, -0.14, 0.1],
};
const L_HIGH_KICK_R: Pose = {
  thighL: [-0.08, 0, 0.1], kneeL: [0.16, 0, 0], footL: [-0.08, 0, 0],
  thighR: [-1.72, -0.18, -0.28], kneeR: [0.14, 0, 0], footR: [0.65, 0, 0],
  P: [0, -0.02, 0],
};
const L_SWEEP_L: Pose = {
  thighR: [-0.25, 0, -0.16], kneeR: [0.45, 0, 0], footR: [-0.2, 0, 0],
  thighL: [-1.45, 0.25, 0.35], kneeL: [0.2, 0, 0], footL: [0.5, 0, 0],
  P: [0, -0.08, 0],
};

// ---- Arms: Relaxed pocket hand, index-finger spatial point, open-palm lens, dual convergence ----
const A_POISE: Pose = {
  armR: [-0.82, 0.24, -0.22], elbowR: [-1.18, 0, 0], handR: [-0.45, 0, 0],
  armL: [0.18, -0.18, 0.2], elbowL: [-0.85, 0, 0], handL: [0.1, 0, 0],
};
const A_POCKET_READ: Pose = {
  armR: [-1.25, 0.15, -0.15], elbowR: [-0.65, 0, 0], handR: [-0.75, 0, 0],
  armL: [0.26, -0.22, 0.18], elbowL: [-0.95, 0, 0], handL: [0.15, 0, 0],
};
const A_PALM_PREP_R: Pose = {
  armR: [0.35, 0.35, -0.45], elbowR: [-1.85, 0, 0], handR: [-0.6, 0, 0],
  armL: [-0.45, -0.25, 0.3], elbowL: [-1.1, 0, 0],
};
const A_PALM_STRIKE_R: Pose = {
  armR: [-1.55, 0.05, -0.08], elbowR: [-0.08, 0, 0], handR: [-1.15, 0, 0],
  armL: [0.25, -0.25, 0.35], elbowL: [-1.4, 0, 0],
};
const A_FINGER_POINT_R: Pose = {
  armR: [-1.58, 0.02, -0.05], elbowR: [-0.04, 0, 0], handR: [-0.25, 0, 0],
  armL: [0.2, -0.2, 0.24], elbowL: [-0.9, 0, 0],
};
const A_ATTRACT_L: Pose = {
  armL: [-1.52, -0.1, 0.15], elbowL: [-0.15, 0, 0], handL: [-0.95, 0, 0],
  armR: [0.18, 0.2, -0.24], elbowR: [-0.95, 0, 0],
};
const A_PULL_CLUTCH_L: Pose = {
  armL: [-0.85, 0.45, 0.35], elbowL: [-1.95, 0, 0], handL: [0.4, 0, 0],
  armR: [0.3, 0.3, -0.4], elbowR: [-1.7, 0, 0],
};
const A_DUAL_SPHERES: Pose = {
  armR: [-1.35, -0.55, -0.65], elbowR: [-0.55, 0, 0], handR: [-0.8, 0, 0],
  armL: [-1.35, 0.55, 0.65], elbowL: [-0.55, 0, 0], handL: [-0.8, 0, 0],
};
const A_DUAL_FUSE: Pose = {
  armR: [-1.52, 0.28, -0.18], elbowR: [-0.22, 0, 0], handR: [-1.05, 0, 0],
  armL: [-1.52, -0.28, 0.18], elbowL: [-0.22, 0, 0], handL: [-1.05, 0, 0],
};

export const VC_STANCE: Record<number, Pose> = {
  0: merge(torso(-0.08, 0.02), L_POISE, A_POISE),
  1: merge(torso(-0.18, 0.05), L_POISE, A_POISE),
  2: merge(torso(-0.22, 0.08), L_POISE, A_POCKET_READ),
  3: merge(torso(0, 0.12), L_WIDE, A_DUAL_FUSE),
};
const V1 = VC_STANCE[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }

/** Effortless gliding locomotion: smooth, light-footed stride with calm upper torso */
export function vocucLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.36 + speed01 * 0.44;
  const lean = 0.06 + speed01 * 0.24;
  pj('hips', 0.03 * speed01, s * 0.1, s * 0.05);
  pj('spine', lean * 0.45, -s * 0.08, 0);
  pj('chest', lean * 0.45, -s * 0.12, 0);
  pj('neck', -lean * 0.35, s * 0.05, 0);
  pj('head', -lean * 0.4, 0, 0);
  pj('thighL', -s * amp - 0.1, 0, 0.1);
  pj('kneeL', 0.22 + Math.max(0, c) * (0.48 + speed01 * 0.72), 0, 0);
  pj('footL', -0.1 + s * 0.18, 0, -0.08);
  pj('thighR', s * amp - 0.1, 0, -0.1);
  pj('kneeR', 0.22 + Math.max(0, -c) * (0.48 + speed01 * 0.72), 0, 0);
  pj('footR', -0.1 - s * 0.18, 0, 0.08);
  pj('armL', 0.15 + s * 0.22, -0.18, 0.22);
  pj('elbowL', -0.85, 0, 0);
  pj('handL', 0.1, 0, 0);
  pj('armR', -0.55 - s * 0.28, 0.2, -0.24);
  pj('elbowR', -1.05, 0, 0);
  pj('handR', -0.35, 0, 0);
  pj('P', 0, -0.06 + Math.abs(c) * 0.05, 0);
  return { ...(OUT as Pose) };
}

export const VC_CHARGE: Pose = merge(torso(0, 0.08), L_WIDE, A_DUAL_SPHERES);
export const VC_READ_POSE: Pose = merge(torso(-0.15, -0.06), L_STAND, A_POCKET_READ);

const CONV = 0x38e8ff;
const DIV = 0xff2e68;
const HARM = 0xb85cff;

// ======================= BASE CHAIN (J): Vô Cực Chưởng — spatial palm & kick =======================
add({
  id: 'vc_j1', name: 'Vô Cực · Không Chưởng', vi: 'Chưởng nhẹ bóp méo khoảng cách phía trước', style: 1, dur: 0.42, cancel: 0.21, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.35, 0.08), L_POISE, A_PALM_PREP_R)], [0.12, merge(torso(-0.55, 0.2), L_GLIDE, A_PALM_STRIKE_R)], [0.42, V1]],
  motion: [[0.02, 0.14, 4.8]], approach: 2.0, rate: 26,
  hits: [{ t: 0.12, range: 3.1, arc: 85, dmg: 9, kb: 2.5, react: 'light', stop: 0.05, vfx: 'spatialPalm', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.2, col: CONV, y: 1.3 } }],
});
add({
  id: 'vc_j2', name: 'Vô Cực · Triều Hấp Cước', vi: 'Đá vòng cung tạo lực hút kéo địch về tâm', style: 1, dur: 0.46, cancel: 0.24, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.5, 0.1), L_POISE, A_ATTRACT_L)], [0.14, merge(torso(-0.75, -0.12), L_HIGH_KICK_R, A_PULL_CLUTCH_L)], [0.46, V1]],
  motion: [[0.02, 0.15, 4.2]], approach: 2.0, rate: 26,
  hits: [{ t: 0.14, range: 3.2, arc: 110, dmg: 10, kb: -2.5, react: 'light', stop: 0.06, sfx: 'heavy', vfx: 'spatialPullKick', fx: { roll: 0.25, a0: -115, a1: 95, r: 2.3, col: CONV } }],
});
add({
  id: 'vc_j3', name: 'Vô Cực · Điểm Không Ấn', vi: 'Chập ngón tay nén không gian — hất tung đối thủ', style: 2, dur: 0.5, cancel: 0.27, martial: true, limbs: ['L', 'R'],
  keys: [[0, merge(torso(-0.4, 0.12), L_GLIDE, A_ATTRACT_L)], [0.15, merge(torso(0.45, 0.18), L_LUNGE, A_FINGER_POINT_R)], [0.5, V1]],
  motion: [[0.03, 0.16, 4.5]], approach: 1.9, rate: 26,
  hits: [{ t: 0.15, range: 3.3, arc: 100, dmg: 12, kb: 2.0, up: 5.2, react: 'launch', stop: 0.07, sfx: 'heavy', vfx: 'spatialSnap', fx: { roll: -0.2, a0: 105, a1: -95, r: 2.4, col: HARM } }],
});
add({
  id: 'vc_j4', name: 'Vô Cực · Phản Chấn Phách', vi: 'Gấp không gian kéo địch vào rồi phóng xung lực đẩy văng', style: 3, dur: 0.78, cancel: 0.5, finisher: true, martial: true, limbs: ['R'],
  keys: [
    [0, merge(torso(0.4, 0.1), L_POISE, A_PULL_CLUTCH_L)],
    [0.14, merge(torso(0.65, 0.15), L_GLIDE, A_PALM_PREP_R)],
    [0.26, merge(torso(-0.85, 0.32), L_LUNGE, A_PALM_STRIKE_R)],
    [0.78, V1],
  ],
  motion: [[0.08, 0.26, 5.5]], approach: 2.1, rate: 26,
  hits: [
    { t: 0.12, range: 3.8, arc: 150, radial: true, dmg: 6, kb: -4, react: 'light', stop: 0.04, vfx: 'spatialPullKick' },
    { t: 0.26, range: 3.6, arc: 110, dmg: 16, kb: 11, up: 4.5, react: 'knock', stop: 0.11, shake: 0.65, sfx: 'huge', vfx: 'spatialRepelHit' },
  ],
  flash: 0.26,
});

// ======================= RUSH CHAIN (→J): Không Bộ Liên Kích — spatial teleport & blitz =======================
add({
  id: 'vc_rush1', name: 'Không Bộ · Thuấn Tập', vi: 'Bước qua nếp gấp không gian áp sát tức thì', style: 1, dur: 0.52, cancel: 0.3, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.3, 0.25), L_CROUCH, A_PALM_PREP_R)], [0.22, merge(torso(-0.7, 0.28), L_GLIDE, A_PALM_STRIKE_R)], [0.52, V1]],
  dash: [{ t0: 0.05, t1: 0.22, extra: 0.4, max: 8.5, dmg: 12, react: 'heavy', kb: 3.5 }],
  rate: 26,
});
add({
  id: 'vc_rush2', name: 'Không Bộ · Lăng Kính Toàn Cước', vi: 'Xoay người đá tạt trong vùng giảm trọng lực', style: 2, dur: 0.54, cancel: 0.31, martial: true, limbs: ['FL', 'FR'],
  keys: [[0, merge(torso(-0.6, 0.1), L_POISE, A_POISE)], [0.18, merge(torso(0.8, -0.15), L_SWEEP_L, A_POISE)], [0.54, V1]],
  spin: [0.04, 0.34, 1], hop: [0.04, 0.34, 0.42], motion: [[0.04, 0.24, 4.6]], rate: 26,
  hits: [{ t: 0.18, range: 3.2, arc: 160, radial: true, dmg: 12, kb: 3.0, up: 3.5, react: 'launch', stop: 0.07, sfx: 'heavy', vfx: 'spatialPalm' }],
});
add({
  id: 'vc_rush3', name: 'Không Bộ · Tĩnh Không Khóa', vi: 'Chưởng khóa không gian — treo lơ lửng đối thủ giữa không trung', style: 2, dur: 0.56, cancel: 0.33, martial: true, limbs: ['L'],
  keys: [[0, merge(torso(0.3, 0.12), L_GLIDE, A_ATTRACT_L)], [0.16, merge(torso(-0.4, 0.2), L_LUNGE, A_DUAL_FUSE)], [0.56, V1]],
  motion: [[0.02, 0.16, 4.2]], approach: 1.8, rate: 26,
  hits: [{ t: 0.16, range: 3.1, arc: 100, dmg: 13, kb: 1.5, up: 6.0, react: 'launch', stop: 0.08, sfx: 'heavy', vfx: 'spatialSnap' }],
});
add({
  id: 'vc_rush4', name: 'Không Bộ · Chỉ Búng Phân Kỳ', vi: 'Búng nhẹ một ngón tay — giải phóng xung phản chấn cực đại', style: 3, dur: 0.76, cancel: 0.48, finisher: true, armor: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.25, -0.08), L_POISE, A_POCKET_READ)], [0.22, merge(torso(-0.35, 0.12), L_STAND, A_FINGER_POINT_R)], [0.76, V1]],
  rate: 26,
  hits: [{ t: 0.22, range: 4.8, arc: 95, dmg: 19, kb: 14, up: 5, react: 'knock', stop: 0.13, shake: 0.75, sfx: 'huge', vfx: 'spatialRepelHit' }],
  flash: 0.22,
});

// ======================= SIDE CHAIN (↔J): Khúc Xạ Cước =======================
add({
  id: 'vc_side1', name: 'Khúc Xạ · Tà Bộ Chưởng', vi: 'Lách người bẻ góc tiếp cận rồi chưởng ngang', style: 1, dur: 0.48, cancel: 0.26, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.12), L_POISE, A_PALM_PREP_R)], [0.15, merge(torso(-0.7, 0.22), L_GLIDE, A_PALM_STRIKE_R)], [0.48, V1]],
  strafe: [0, 0.2, 5.2], motion: [[0, 0.18, 3.4]], approach: 1.9, rate: 26,
  hits: [{ t: 0.15, range: 3.0, arc: 120, dmg: 10, kb: 3.5, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'spatialPalm', fx: { roll: 0.1, a0: 110, a1: -100, r: 2.2, col: CONV } }],
});
add({
  id: 'vc_side2', name: 'Khúc Xạ · Nghịch Quỹ Cước', vi: 'Đá tạt xoắn không gian làm lệch hướng đối thủ', style: 2, dur: 0.52, cancel: 0.29, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.4, 0.1), L_POISE, A_POISE)], [0.16, merge(torso(-0.85, -0.1), L_HIGH_KICK_R, A_POISE)], [0.52, V1]],
  motion: [[0, 0.16, 4.2]], approach: 1.9, rate: 26,
  hits: [{ t: 0.16, range: 3.2, arc: 120, dmg: 12, kb: 4.5, up: 3.5, react: 'launch', stop: 0.07, sfx: 'heavy', vfx: 'spatialPullKick' }],
});
add({
  id: 'vc_side3', name: 'Khúc Xạ · Lưỡng Cực Xung', vi: 'Song chưởng giao thoa Hội Tụ và Phân Kỳ', style: 3, dur: 0.68, cancel: 0.42, finisher: true, martial: true, limbs: ['L', 'R'],
  keys: [[0, merge(torso(0, -0.12), L_WIDE, A_DUAL_SPHERES)], [0.22, merge(torso(0, 0.38), L_LUNGE, A_DUAL_FUSE)], [0.68, V1]],
  motion: [[0.06, 0.22, 4.8]], rate: 26,
  hits: [{ t: 0.22, range: 3.6, arc: 130, dmg: 17, kb: 10, up: 4, react: 'knock', stop: 0.11, shake: 0.65, sfx: 'huge', vfx: 'harmonicHit' }],
});

// ======================= AIR CHAIN (Space → J) =======================
add({
  id: 'vc_air1', name: 'Thiên Không · Lăng Cước', vi: 'Đá tạt lơ lửng giữa không trung', style: 1, dur: 0.44, cancel: 0.24, air: true, hover: true, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.5, 0), L_AIR, A_POISE)], [0.13, merge(torso(-0.8, -0.1), L_HIGH_KICK_R, A_POISE)], [0.44, merge(V1, L_AIR)]],
  hits: [{ t: 0.13, range: 2.9, arc: 110, dmg: 10, kb: 3.5, up: 2.5, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'spatialPalm' }], rate: 26,
});
add({
  id: 'vc_air2', name: 'Thiên Không · Áp Không Giáng', vi: 'Đạp nén không gian lao thẳng xuống đất', style: 3, dur: 1.05, cancel: 0.8, air: true, special: 'dive', vy: [0.1, -26], big: true, martial: true, armor: true, limbs: ['FR'],
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_DUAL_SPHERES)], [0.1, merge(torso(0, 0.2), L_TUCK, A_DUAL_FUSE)], [0.24, merge(torso(0, 0.65), L_LUNGE, A_PALM_STRIKE_R)], [1.05, V1]],
  rate: 24,
});

// ======================= ←J & Giữ J: Tĩnh Giới Đọc Thế & Không Chấn Chưởng =======================
add({
  id: 'vc_read', name: 'Tĩnh Giới · Thiên Nhãn Đọc Thế', vi: 'Đứng ung dung phân tích quỹ đạo — triệt tiêu đòn đánh trước khi chạm tới thân', style: 2, dur: 0.68, cancel: 0.5, martial: true, special: 'spatialRead', dodgeCancel: 0.35,
  keys: [[0, VC_READ_POSE], [0.48, VC_READ_POSE], [0.68, V1]], rate: 22,
});
add({
  id: 'vc_counter', name: 'Đảo Vị · Không Gian Phản Kích', vi: 'Gấp không gian ra sau lưng địch và phóng xung Phân Kỳ', style: 3, dur: 0.6, cancel: 0.38, martial: true, armor: true, finisher: true, cine: true, shot: 'vc_counter', limbs: ['R'],
  keys: [[0, merge(torso(0.3, 0.1), L_POISE, A_POCKET_READ)], [0.18, merge(torso(-0.75, 0.35), L_LUNGE, A_PALM_STRIKE_R)], [0.6, V1]],
  rate: 28,
  hits: [{ t: 0.18, range: 3.4, arc: 140, radial: true, dmg: 21, kb: 12, up: 4.5, react: 'knock', stop: 0.14, shake: 0.8, sfx: 'huge', vfx: 'harmonicHit' }],
  flash: 0.18,
});
add({
  id: 'vc_palm', name: 'Không Chấn · Phá Giới Chưởng', vi: 'Chưởng nén khoảng cách một tấc — xuyên thủng mọi lớp phòng ngự', style: 3, dur: 0.88, cancel: 0.6, armor: true, martial: true, finisher: true, limbs: ['R'],
  keys: [[0, VC_CHARGE], [0.18, merge(torso(0.75, 0.15), L_GLIDE, A_PALM_PREP_R)], [0.3, merge(torso(-0.95, 0.42), L_LUNGE, A_PALM_STRIKE_R)], [0.88, V1]],
  motion: [[0.14, 0.3, 8.5]], approach: 2.0, rate: 26,
  hits: [{ t: 0.3, range: 3.6, arc: 100, dmg: 25, kb: 14, up: 5, react: 'knock', stop: 0.16, shake: 0.9, sfx: 'huge', vfx: 'harmonicHit' }],
  flash: 0.3, ring: 0.3,
});

// ======================= SKILLS (K): Hội Tụ · Phân Kỳ · Khúc Xạ · Giao Thoa =======================
add({
  id: 'vc_attract', name: 'Điểm Hội Tụ', vi: 'Tạo tâm hút không gian kéo địch, bẻ cong di chuyển và chờ Giao Thoa', style: 2, dur: 0.78, cancel: 0.5, skill: true, cd: 7, martial: true, special: 'attractOrb', limbs: ['L'],
  keys: [[0, merge(torso(-0.3, 0.08), L_POISE, A_ATTRACT_L)], [0.24, merge(torso(0.35, 0.12), L_GLIDE, A_PULL_CLUTCH_L)], [0.78, V1]],
  rate: 24,
});
add({
  id: 'vc_repel', name: 'Xung Phân Kỳ', vi: 'Phóng hạt nhân đẩy cực mạnh — bắn trúng Điểm Hội Tụ sẽ kích nổ Giao Thoa', style: 2, dur: 0.72, cancel: 0.46, skill: true, cd: 6, martial: true, armor: true, special: 'repelPulse', limbs: ['R'],
  keys: [[0, merge(torso(0.25, -0.05), L_POISE, A_POCKET_READ)], [0.24, merge(torso(-0.45, 0.22), L_LUNGE, A_FINGER_POINT_R)], [0.72, V1]],
  rate: 26,
  hits: [{ t: 0.24, range: 6.2, arc: 75, dmg: 14, kb: 16, up: 4.5, react: 'knock', stop: 0.09, shake: 0.65, sfx: 'huge', vfx: 'spatialRepelHit' }],
});
add({
  id: 'vc_refract', name: 'Vùng Lệch Quỹ Đạo', vi: 'Mở trường khúc xạ vật lý — làm chệch hướng đạn, làm chậm địch và tăng tốc bản thân', style: 2, dur: 0.76, cancel: 0.48, skill: true, cd: 11, martial: true, special: 'refractZone',
  keys: [[0, merge(torso(0, -0.12), L_STAND, A_DUAL_SPHERES)], [0.26, merge(torso(0, 0.18), L_WIDE, A_DUAL_FUSE)], [0.76, V1]],
  rate: 22,
});
add({
  id: 'vc_vacuum', name: 'Nén Không Gian · Hấp Toàn', vi: 'Lướt tới nắm điểm hút cuốn theo đối thủ rồi chấn vỡ không gian', style: 3, dur: 1.05, cancel: 0.78, skill: true, cd: 9, martial: true, armor: true, special: 'vacuumRush', limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0.3, 0.35), L_CROUCH, A_ATTRACT_L)],
    [0.24, merge(torso(-0.3, 0.25), L_GLIDE, A_PULL_CLUTCH_L)],
    [0.56, merge(torso(-0.85, 0.38), L_LUNGE, A_PALM_STRIKE_R)],
    [1.05, V1],
  ],
  dash: [{ t0: 0.04, t1: 0.26, extra: 0.5, max: 9.5, dmg: 8, react: 'light', kb: -2 }],
  rate: 24,
  hits: [{ t: 0.56, range: 3.5, arc: 130, radial: true, dmg: 18, kb: 11, up: 5.5, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'harmonicHit' }],
});
add({
  id: 'vc_sky_repel', name: 'Thiên Không Phân Kỳ', vi: 'Lơ lửng trên không bắn luồng xung lực bẻ cong không gian xuống đất', style: 3, dur: 0.88, cancel: 0.62, skill: true, cd: 8, air: true, hover: true, martial: true, armor: true, special: 'skyRepel', limbs: ['R'],
  keys: [[0, merge(torso(0, -0.15), L_AIR, A_POCKET_READ)], [0.24, merge(torso(0, 0.35), L_AIR, A_FINGER_POINT_R)], [0.88, merge(V1, L_AIR)]],
  rate: 24,
});
add({
  id: 'vc_harmonic', name: 'Giao Thoa · Hỗn Nguyên Cầu', vi: 'Dung hợp hai nguồn lực Hội Tụ và Phân Kỳ đối lập thành cầu hủy diệt xuyên không gian', style: 3, dur: 1.18, cancel: 0.88, skill: true, cd: 14, martial: true, armor: true, special: 'harmonicOrb', cine: true, shot: 'vc_harmonic', limbs: ['L', 'R'],
  keys: [
    [0, merge(torso(0, -0.12), L_WIDE, A_DUAL_SPHERES)],
    [0.36, merge(torso(0, 0.05), L_WIDE, A_DUAL_FUSE)],
    [0.52, merge(torso(-0.35, 0.32), L_LUNGE, A_FINGER_POINT_R)],
    [1.18, V1],
  ],
  rate: 24, flash: 0.52, slowmo: [0.48, 0.45, 0.35],
});

export const VC_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['vc_j1', 'vc_j2', 'vc_j3', 'vc_j4'],
  rush: ['vc_rush1', 'vc_rush2', 'vc_rush3', 'vc_rush4'],
  side: ['vc_side1', 'vc_side2', 'vc_side3', 'vc_side3'],
  air: ['vc_air1', 'vc_air2', 'vc_air2', 'vc_air2'],
};

export const VC_HUD_SKILLS = [
  { id: 'vc_attract', key: 'K' },
  { id: 'vc_repel', key: '→K' },
  { id: 'vc_refract', key: '←K' },
  { id: 'vc_vacuum', key: 'Lướt+K' },
  { id: 'vc_sky_repel', key: 'Không+K' },
  { id: 'vc_harmonic', key: 'Giữ K' },
];

export const VC_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Vô Cực Chưởng (J)', items: VC_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Không Bộ Liên Kích (→ + J)', items: VC_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Khúc Xạ Cước (↔ + J)', items: VC_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Thiên Không (Space → J)', items: VC_CHAINS.air.slice(0, 2).map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  {
    group: 'Tĩnh Giới & Nhận Thức Thiên Nhãn',
    items: [
      { input: '← J (đọc quỹ đạo & chặn không gian)', id: 'vc_read' },
      { input: 'Sau khi đọc thế / né hoàn hảo → J', id: 'vc_counter' },
      { input: 'Giữ J rồi thả', id: 'vc_palm' },
    ],
  },
  {
    group: 'Thao Túng Không Gian: Hội Tụ & Phân Kỳ (K)',
    items: VC_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })),
  },
];
void DIV;
