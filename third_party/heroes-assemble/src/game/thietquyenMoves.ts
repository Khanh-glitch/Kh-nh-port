import { add } from './moves';
import { merge, torso, L_CROUCH, L_TUCK, L_AIR, L_STAND } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  THIẾT QUYỀN — Huyền Thoại Quyền Hải Quân.
//  Biomechanics brief: every blow is a kinetic chain. (1) the rear foot drives into the floor,
//  (2) the hips snap through, (3) the shoulder is pulled back then thrown, (4) the fist clenches
//  only at the release frame. Keys are authored as ANTICIPATION → RELEASE → FOLLOW-THROUGH →
//  RECOVERY, the release key is close to the hit frame and the rig blend rate is high so the
//  strike frame "snaps" while the wind-up reads slow and heavy.
// ============================================================================================

// ---- Legs ----
const L_BOX: Pose = { thighL: [-0.55, 0.05, 0.22], kneeL: [0.8, 0, 0], footL: [-0.25, 0, -0.2], thighR: [0.2, -0.05, -0.24], kneeR: [0.5, 0, 0], footR: [-0.6, 0, 0.2], P: [0, -0.15, 0] };
const L_LOAD: Pose = { thighL: [-0.35, 0.05, 0.25], kneeL: [0.95, 0, 0], footL: [-0.5, 0, -0.2], thighR: [-0.1, -0.05, -0.26], kneeR: [1.1, 0, 0], footR: [-0.9, 0, 0.2], P: [0, -0.28, -0.06] };
const L_DRIVE: Pose = { thighL: [-1.05, 0.05, 0.2], kneeL: [1.0, 0, 0], footL: [-0.05, 0, -0.15], thighR: [0.62, -0.05, -0.18], kneeR: [0.15, 0, 0], footR: [-0.75, 0, 0.15], P: [0, -0.24, 0.18] };
const L_DRIVE_R: Pose = { thighR: [-1.05, -0.05, -0.2], kneeR: [1.0, 0, 0], footR: [-0.05, 0, 0.15], thighL: [0.62, 0.05, 0.18], kneeL: [0.15, 0, 0], footL: [-0.75, 0, -0.15], P: [0, -0.24, 0.18] };
const L_SQUAT: Pose = { thighL: [-1.35, 0.1, 0.45], kneeL: [1.85, 0, 0], footL: [-0.5, 0, -0.4], thighR: [-1.35, -0.1, -0.45], kneeR: [1.85, 0, 0], footR: [-0.5, 0, 0.4], P: [0, -0.5, 0] };
const L_RISE: Pose = { thighL: [-0.2, 0, 0.15], kneeL: [0.2, 0, 0], footL: [-0.4, 0, -0.1], thighR: [0.3, 0, -0.15], kneeR: [0.3, 0, 0], footR: [-0.9, 0, 0.1], P: [0, 0.05, 0.05] };
const L_STOMP_UP: Pose = { thighL: [-0.25, 0, 0.25], kneeL: [0.4, 0, 0], footL: [-0.2, 0, -0.2], thighR: [-1.9, -0.1, -0.3], kneeR: [1.6, 0, 0], footR: [0.1, 0, 0], P: [0, -0.08, 0] };
const L_STOMP_DN: Pose = { thighL: [-0.6, 0, 0.32], kneeL: [1.0, 0, 0], footL: [-0.4, 0, -0.25], thighR: [-0.55, -0.1, -0.32], kneeR: [0.95, 0, 0], footR: [-0.4, 0, 0.25], P: [0, -0.36, 0.06] };

// ---- Arms ----
const A_GUARD: Pose = { armR: [-0.85, 0.55, -0.45], elbowR: [-1.9, 0, 0], handR: [0.1, 0, 0], armL: [-1.25, -0.4, 0.35], elbowL: [-1.6, 0, 0], handL: [0.1, 0, 0] };
const A_JAB_L: Pose = { armL: [-1.6, -0.08, 0.06], elbowL: [-0.05, 0, 0], handL: [0.15, 0, 0], armR: [-0.9, 0.55, -0.45], elbowR: [-1.95, 0, 0] };
const A_CHAMBER_R: Pose = { armR: [0.7, 0.45, -0.55], elbowR: [-2.2, 0, 0], handR: [0.3, 0, 0], armL: [-1.4, -0.3, 0.35], elbowL: [-0.9, 0, 0] };
const A_STRAIGHT_R: Pose = { armR: [-1.6, 0.12, -0.06], elbowR: [-0.03, 0, 0], handR: [0.15, 0, 0], armL: [0.35, -0.3, 0.5], elbowL: [-2.0, 0, 0] };
const A_CHAMBER_L: Pose = { armL: [0.7, -0.45, 0.55], elbowL: [-2.2, 0, 0], handL: [0.3, 0, 0], armR: [-1.4, 0.3, -0.35], elbowR: [-0.9, 0, 0] };
const A_STRAIGHT_L: Pose = { armL: [-1.6, -0.12, 0.06], elbowL: [-0.03, 0, 0], handL: [0.15, 0, 0], armR: [0.35, 0.3, -0.5], elbowR: [-2.0, 0, 0] };
const A_UPPER_PREP: Pose = { armL: [0.3, -0.2, 0.3], elbowL: [-1.9, 0, 0], handL: [0.4, 0, 0], armR: [-1.1, 0.5, -0.4], elbowR: [-1.8, 0, 0] };
const A_UPPER: Pose = { armL: [-2.7, -0.1, 0.15], elbowL: [-1.0, 0, 0], handL: [0.2, 0, 0], armR: [0.2, 0.3, -0.5], elbowR: [-1.9, 0, 0] };
const A_OVERHEAD_R: Pose = { armR: [-3.0, 0.15, -0.25], elbowR: [-0.8, 0, 0], handR: [0.3, 0, 0], armL: [-0.9, -0.4, 0.5], elbowL: [-1.4, 0, 0] };
const A_HAMMER_R: Pose = { armR: [-0.55, 0.15, -0.2], elbowR: [-0.15, 0, 0], handR: [0.4, 0, 0], armL: [0.2, -0.3, 0.6], elbowL: [-1.5, 0, 0] };
const A_OVERHEAD_2: Pose = { armR: [-2.95, 0.2, -0.3], elbowR: [-0.45, 0, 0], handR: [0.3, 0, 0], armL: [-2.95, -0.2, 0.3], elbowL: [-0.45, 0, 0], handL: [0.3, 0, 0] };
const A_HAMMER_2: Pose = { armR: [-0.5, 0.2, -0.3], elbowR: [-0.25, 0, 0], handR: [0.5, 0, 0], armL: [-0.5, -0.2, 0.3], elbowL: [-0.25, 0, 0], handL: [0.5, 0, 0] };
const A_HOOK_PREP: Pose = { armR: [-1.0, 1.1, -0.9], elbowR: [-1.5, 0, 0], armL: [-1.2, -0.5, 0.4], elbowL: [-1.6, 0, 0] };
const A_HOOK_R: Pose = { armR: [-1.5, -0.9, -0.3], elbowR: [-1.3, 0, 0], handR: [0.2, 0, 0], armL: [0.2, -0.3, 0.6], elbowL: [-1.9, 0, 0] };
const A_BACKFIST: Pose = { armR: [-1.55, -1.3, -0.2], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0], armL: [-0.2, -0.3, 0.7], elbowL: [-1.4, 0, 0] };
const A_BODY_PREP: Pose = { armR: [0.4, 0.3, -0.4], elbowR: [-2.0, 0, 0], armL: [-1.2, -0.4, 0.4], elbowL: [-1.7, 0, 0] };
const A_BODY: Pose = { armR: [-1.15, 0.4, -0.1], elbowR: [-0.5, 0, 0], handR: [0.2, 0, 0], armL: [0.3, -0.3, 0.5], elbowL: [-1.9, 0, 0] };
const A_DUAL_UP: Pose = { armR: [-2.6, 0.1, -0.2], elbowR: [-0.9, 0, 0], armL: [-2.6, -0.1, 0.2], elbowL: [-0.9, 0, 0] };
const A_SHOULDER: Pose = { armR: [0.4, 0.3, -0.9], elbowR: [-1.4, 0, 0], armL: [-1.0, -0.4, 0.5], elbowL: [-1.9, 0, 0] };
const A_THROW_PREP: Pose = { armR: [0.9, 0.3, -0.9], elbowR: [-0.8, 0, 0], handR: [-0.3, 0, 0], armL: [-1.4, -0.3, 0.5], elbowL: [-0.4, 0, 0] };
const A_THROW: Pose = { armR: [-1.9, -0.2, -0.1], elbowR: [-0.1, 0, 0], handR: [0.6, 0, 0], armL: [0.4, -0.2, 0.6], elbowL: [-1.2, 0, 0] };
const A_LIFT_BALL: Pose = { armR: [-2.9, 0.4, -0.5], elbowR: [-0.6, 0, 0], handR: [-0.4, 0, 0], armL: [-2.9, -0.4, 0.5], elbowL: [-0.6, 0, 0], handL: [-0.4, 0, 0] };
const A_PARRY: Pose = { armR: [-1.3, 0.3, -0.4], elbowR: [-1.7, 0, 0], handR: [0.2, 0, 0], armL: [-1.55, -0.6, 0.3], elbowL: [-1.4, 0, 0], handL: [0.2, 0, 0] };
const A_GROUND_PUNCH: Pose = { armR: [-0.4, 0.1, -0.1], elbowR: [-0.05, 0, 0], handR: [0.6, 0, 0], armL: [0.3, -0.4, 0.8], elbowL: [-1.2, 0, 0] };
const A_FLEX: Pose = { armR: [-0.6, 0.6, -1.3], elbowR: [-2.2, 0, 0], armL: [-0.6, -0.6, 1.3], elbowL: [-2.2, 0, 0] };

export const TQ_ST: Record<number, Pose> = {
  0: merge(torso(0, 0.02), L_STAND, { armR: [-0.15, 0.2, -0.3], elbowR: [-0.4, 0, 0], armL: [-0.15, -0.2, 0.3], elbowL: [-0.4, 0, 0] }),
  1: merge(torso(-0.35, 0.2), L_BOX, A_GUARD),
  2: merge(torso(-0.35, 0.22), L_BOX, A_GUARD),
  3: merge(torso(0, 0.3), L_SQUAT, A_FLEX),
};
const B1 = TQ_ST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Boxer's prowl: shoulders rolling, guard held high, on sprint the torso pitches into a bull charge */
export function tqLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.45 + speed01 * 0.55;
  const lean = 0.12 + speed01 * 0.5;
  pj('hips', 0, s * 0.14 - 0.2 * (1 - speed01), s * 0.06);
  pj('spine', lean * 0.5, -s * 0.12, 0);
  pj('chest', lean * 0.5, -s * 0.22 - 0.15 * (1 - speed01), 0);
  pj('neck', -lean * 0.4, s * 0.1, 0);
  pj('head', -lean * 0.5, 0.1, 0);
  pj('thighL', -s * amp - 0.18, 0, 0.18);
  pj('kneeL', 0.3 + Math.max(0, c) * (0.6 + speed01 * 1.0), 0, 0);
  pj('footL', -0.15 + s * 0.2, 0, -0.15);
  pj('thighR', s * amp - 0.18, 0, -0.18);
  pj('kneeR', 0.3 + Math.max(0, -c) * (0.6 + speed01 * 1.0), 0, 0);
  pj('footR', -0.15 - s * 0.2, 0, 0.15);
  const g = 1 - speed01;
  pj('armL', -1.1 * g + (-0.3 + s * 0.9) * speed01, -0.35, 0.35);
  pj('elbowL', -1.6 * g - 1.3 * speed01, 0, 0);
  pj('handL', 0.1, 0, 0);
  pj('armR', -0.9 * g + (-0.3 - s * 0.9) * speed01, 0.45, -0.4);
  pj('elbowR', -1.85 * g - 1.3 * speed01, 0, 0);
  pj('handR', 0.1, 0, 0);
  pj('P', 0, -0.12 - speed01 * 0.1 + Math.abs(c) * 0.08, 0);
  return { ...(OUT as Pose) };
}

export const TQ_CHARGE: Pose = merge(torso(1.2, 0.25), L_LOAD, A_CHAMBER_R);
export const TQ_FLEX: Pose = merge(torso(0, -0.05), L_SQUAT, A_FLEX);

const WHITE = 0xffffff, SEA = 0x6fb8ff;

/** Barrage timeline: alternating straights every 70 ms with hip counter-rotation, then a big wind-up and finisher. */
function barrageKeys(): [number, Pose][] {
  const k: [number, Pose][] = [[0, merge(torso(0.4, 0.5), L_DRIVE, A_GUARD)]];
  let right = true;
  for (let t = 0.14; t < 1.08; t += 0.07) {
    const jitter = Math.sin(t * 37) * 0.12;
    k.push([t, right
      ? merge(torso(-0.55 + jitter, 0.5), L_DRIVE, A_STRAIGHT_R)
      : merge(torso(0.55 + jitter, 0.5), L_DRIVE_R, A_STRAIGHT_L)]);
    right = !right;
  }
  k.push([1.15, merge(torso(1.25, 0.25), L_LOAD, A_CHAMBER_R)], [1.25, merge(torso(-1.25, 0.6), L_DRIVE, A_STRAIGHT_R)], [1.6, TQ_ST[1]]);
  return k;
}

// ======================= BASE CHAIN (J): Quyền Hải Quân — boxing =======================
add({
  id: 'tq_jab', name: 'Hải Quyền · Thăm Dò', vi: 'Thẳng trái nhanh như búa', style: 1, dur: 0.34, cancel: 0.17, martial: true, limbs: ['L'],
  keys: [[0, merge(torso(-0.5, 0.18), L_BOX, A_GUARD)], [0.08, merge(torso(0.3, 0.3), L_DRIVE, A_JAB_L)], [0.2, merge(torso(0.2, 0.28), L_DRIVE, A_JAB_L)], [0.34, B1]],
  motion: [[0.0, 0.1, 6]], approach: 1.8, rate: 30,
  hits: [{ t: 0.08, range: 2.6, arc: 75, dmg: 7, kb: 2.2, react: 'light', stop: 0.045, vfx: 'jab', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 1.6, col: SEA, y: 1.35 } }],
});
add({
  id: 'tq_cross', name: 'Hải Quyền · Trực Kích', vi: 'Thẳng phải — xoay hông dồn trọng lượng', style: 1, dur: 0.46, cancel: 0.24, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.7, 0.15), L_LOAD, A_CHAMBER_R)], [0.13, merge(torso(-1.0, 0.4), L_DRIVE, A_STRAIGHT_R)], [0.26, merge(torso(-1.1, 0.42), L_DRIVE, A_STRAIGHT_R)], [0.46, B1]],
  motion: [[0.04, 0.15, 6.5]], approach: 1.9, rate: 28,
  hits: [{ t: 0.13, range: 2.9, arc: 75, dmg: 11, kb: 4, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'punch', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.1, col: WHITE, y: 1.35 } }],
});
add({
  id: 'tq_upper', name: 'Hải Quyền · Phá Cằm', vi: 'Móc ngược bật đối thủ lên', style: 2, dur: 0.52, cancel: 0.3, martial: true, limbs: ['L'],
  keys: [[0, merge(torso(-0.6, 0.45), L_SQUAT, A_UPPER_PREP)], [0.15, merge(torso(0.6, -0.25), L_RISE, A_UPPER)], [0.3, merge(torso(0.5, -0.3), L_RISE, A_UPPER)], [0.52, B1]],
  motion: [[0.02, 0.15, 4]], approach: 1.6, rate: 28,
  hits: [{ t: 0.15, range: 2.6, arc: 80, dmg: 12, kb: 1.5, up: 9, react: 'launch', stop: 0.08, sfx: 'heavy', vfx: 'upper' }],
});
add({
  id: 'tq_raybao', name: 'Quyền Răn Dạy', vi: 'Nắm đấm "dạy dỗ" giáng thẳng đỉnh đầu — nện xuống đất', style: 3, dur: 0.9, cancel: 0.6, finisher: true, armor: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.3, -0.35), L_BOX, A_OVERHEAD_R)], [0.24, merge(torso(0.4, -0.4), L_LOAD, A_OVERHEAD_R)], [0.33, merge(torso(-0.4, 0.95), L_DRIVE, A_HAMMER_R)], [0.55, merge(torso(-0.4, 1.0), L_SQUAT, A_HAMMER_R)], [0.9, B1]],
  motion: [[0.2, 0.33, 6]], approach: 1.9, rate: 26, hop: [0.12, 0.33, 0.35],
  hits: [{ t: 0.33, range: 3.2, arc: 90, dmg: 19, kb: 4, up: -3, react: 'slam', stop: 0.15, shake: 0.85, sfx: 'huge', vfx: 'quake' }],
  flash: 0.33,
});

// ======================= RUSH CHAIN (→J): Hạm Xung — burst, body, launch, plunge =======================
add({
  id: 'tq_xung', name: 'Hạm Xung', vi: 'Bùng nổ lao tới, vai mở đường', style: 1, dur: 0.52, cancel: 0.3, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.6), L_CROUCH, A_SHOULDER)], [0.22, merge(torso(0.7, 0.8), L_DRIVE, A_SHOULDER)], [0.52, B1]],
  dash: [{ t0: 0.04, t1: 0.22, extra: 0.8, max: 9, dmg: 12, react: 'knock', kb: 7, up: 3 }],
  rate: 26,
});
add({
  id: 'tq_ganquyen', name: 'Hạm Xung · Gan Quyền', vi: 'Đấm thốc vào thân — gập người đối thủ', style: 1, dur: 0.46, cancel: 0.25, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.4), L_LOAD, A_BODY_PREP)], [0.13, merge(torso(-0.8, 0.6), L_DRIVE, A_BODY)], [0.46, B1]],
  motion: [[0.0, 0.14, 5.5]], approach: 1.6, rate: 28,
  hits: [{ t: 0.13, range: 2.5, arc: 80, dmg: 12, kb: 2, react: 'heavy', stop: 0.09, sfx: 'heavy', vfx: 'punch' }],
});
add({
  id: 'tq_songthang', name: 'Hạm Xung · Song Thăng Quyền', vi: 'Hai nắm đấm cùng móc lên — hất tung', style: 2, dur: 0.6, cancel: 0.36, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0.6), L_SQUAT, A_HAMMER_2)], [0.17, merge(torso(0, -0.35), L_RISE, A_DUAL_UP)], [0.6, B1]],
  motion: [[0.03, 0.17, 4]], approach: 1.7, rate: 26,
  hits: [{ t: 0.17, range: 2.8, arc: 90, dmg: 14, kb: 2, up: 11, react: 'launch', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'upper' }],
});
add({
  id: 'tq_phaco', name: 'Hạm Xung · Thiết Chùy Giáng Không', vi: 'Bật nhảy, song quyền nện từ trên cao — vết nứt lan rộng', style: 3, dur: 1.0, cancel: 0.7, finisher: true, armor: true, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0.5), L_SQUAT, A_HAMMER_2)], [0.14, merge(torso(0, -0.3), L_TUCK, A_OVERHEAD_2)], [0.36, merge(torso(0, -0.35), L_TUCK, A_OVERHEAD_2)], [0.46, merge(torso(0, 1.0), L_SQUAT, A_HAMMER_2)], [1.0, B1]],
  motion: [[0.1, 0.46, 6]], approach: 2.4, rate: 24, hop: [0.1, 0.46, 1.4],
  hits: [{ t: 0.46, range: 3.8, arc: 180, radial: true, dmg: 20, kb: 8, up: 7, react: 'launch', stop: 0.14, shake: 0.9, sfx: 'huge', vfx: 'crater' }],
  flash: 0.46,
});

// ======================= SIDE CHAIN (↔J) =======================
add({
  id: 'tq_hook', name: 'Bộ Quyền · Hoành Câu', vi: 'Lách ngang tung móc phải', style: 1, dur: 0.46, cancel: 0.25, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.2), L_LOAD, A_HOOK_PREP)], [0.14, merge(torso(-1.0, 0.35, 0.1), L_DRIVE_R, A_HOOK_R)], [0.46, B1]],
  strafe: [0, 0.16, 5], motion: [[0, 0.14, 3]], approach: 1.8, rate: 28,
  hits: [{ t: 0.14, range: 2.8, arc: 110, dmg: 11, kb: 4, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'punch', fx: { roll: 0.15, a0: 120, a1: -90, r: 2.0, col: WHITE } }],
});
add({
  id: 'tq_xoay', name: 'Bộ Quyền · Toàn Phong Bối Quyền', vi: 'Xoay trọn vòng, lưng nắm đấm quét rộng', style: 2, dur: 0.62, cancel: 0.36, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.2, 0.2), L_BOX, A_HOOK_PREP)], [0.2, merge(torso(-1.2, 0.3), L_DRIVE, A_BACKFIST)], [0.62, B1]],
  spin: [0.04, 0.22, 1], motion: [[0.04, 0.2, 3.5]], approach: 1.8, rate: 26,
  hits: [{ t: 0.2, range: 3.2, arc: 180, radial: true, dmg: 13, kb: 6, up: 2, react: 'knock', stop: 0.09, sfx: 'heavy', vfx: 'sweep' }],
});
add({
  id: 'tq_giam', name: 'Bộ Quyền · Hải Chấn Cước', vi: 'Giậm chân — chấn sóng hất tung xung quanh', style: 2, dur: 0.66, cancel: 0.42, martial: true, armor: true, limbs: ['FR'],
  keys: [[0, merge(torso(0, -0.1), L_STOMP_UP, A_GUARD)], [0.2, merge(torso(0, -0.15), L_STOMP_UP, A_FLEX)], [0.27, merge(torso(0, 0.4), L_STOMP_DN, A_FLEX)], [0.66, B1]],
  rate: 26,
  hits: [{ t: 0.27, range: 4.0, arc: 180, radial: true, dmg: 13, kb: 5, up: 6, react: 'launch', stop: 0.1, shake: 0.7, sfx: 'huge', vfx: 'stomp' }],
});

// ======================= AIR (Space → J) =======================
add({
  id: 'tq_air1', name: 'Không Quyền · Trực Kích', vi: 'Đấm thẳng giữa không trung', style: 1, dur: 0.42, cancel: 0.24, air: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.7, 0.1), L_AIR, A_CHAMBER_R)], [0.12, merge(torso(-0.9, 0.3), L_AIR, A_STRAIGHT_R)], [0.42, merge(B1, L_AIR)]],
  hits: [{ t: 0.12, range: 2.7, arc: 90, dmg: 10, kb: 4, up: 2, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'punch' }], rate: 28,
});
add({
  id: 'tq_air2', name: 'Không Quyền · Lạc Thạch', vi: 'Lao xuống, nắm đấm đi trước', style: 3, dur: 1.0, cancel: 0.78, air: true, special: 'dive', vy: [0.12, -26], big: true, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, -0.2), L_TUCK, A_OVERHEAD_R)], [0.12, merge(torso(0, 0.6), L_TUCK, A_HAMMER_R)], [0.26, merge(torso(0, 1.0), L_SQUAT, A_GROUND_PUNCH)], [1.0, B1]],
  rate: 26,
});

// ======================= ←J: Quyền Đối Quyền (fist parry) =======================
add({
  id: 'tq_doiquyen', name: 'Quyền Đối Quyền', vi: 'Đón đòn bằng chính nắm đấm — hóa giải bằng sức mạnh thuần túy', style: 1, dur: 0.6, cancel: 0.45, martial: true, special: 'fistParry', dodgeCancel: 0.35, limbs: ['L'],
  keys: [[0, merge(torso(-0.4, 0.1), L_BOX, A_PARRY)], [0.4, merge(torso(-0.4, 0.12), L_BOX, A_PARRY)], [0.6, B1]], rate: 30,
});
add({
  id: 'tq_phanquyen', name: 'Phản Quyền · Hải Khiếu', vi: 'Phản đòn tức khắc — cú đấm như sóng thần', style: 3, dur: 0.62, cancel: 0.4, martial: true, armor: true, finisher: true, limbs: ['R'], cine: true, shot: 'tq_phanquyen',
  keys: [[0, merge(torso(1.0, 0.2), L_LOAD, A_CHAMBER_R)], [0.12, merge(torso(1.1, 0.2), L_LOAD, A_CHAMBER_R)], [0.2, merge(torso(-1.1, 0.5), L_DRIVE, A_STRAIGHT_R)], [0.62, B1]],
  motion: [[0.1, 0.22, 8]], approach: 2.0, rate: 30,
  hits: [{ t: 0.2, range: 3.4, arc: 90, dmg: 22, kb: 13, up: 4, react: 'knock', stop: 0.15, shake: 0.9, sfx: 'huge', vfx: 'megaPunch' }],
  flash: 0.2,
});

// ======================= Giữ J: Vạn Tấn Quyền (charged) =======================
add({
  id: 'tq_vantan', name: 'Vạn Tấn Quyền', vi: 'Dồn lực từ gót chân đến nắm tay — phá vỡ mọi phòng thủ', style: 3, dur: 1.0, cancel: 0.7, armor: true, martial: true, finisher: true, limbs: ['R'],
  keys: [[0, TQ_CHARGE], [0.2, merge(torso(1.35, 0.25), L_LOAD, A_CHAMBER_R)], [0.32, merge(torso(-1.2, 0.55), L_DRIVE, A_STRAIGHT_R)], [0.6, merge(torso(-1.25, 0.6), L_DRIVE, A_STRAIGHT_R)], [1.0, B1]],
  motion: [[0.2, 0.34, 10]], approach: 2.1, rate: 30,
  hits: [{ t: 0.32, range: 3.6, arc: 85, dmg: 26, kb: 15, up: 5, react: 'knock', stop: 0.18, shake: 1.0, sfx: 'huge', vfx: 'megaPunch' }],
  flash: 0.32, ring: 0.32,
});

// ======================= SKILLS (K) =======================
add({
  id: 'tq_phaocau', name: 'Pháo Cầu Liên Ném', vi: 'Ném tay ba quả cầu sắt như đạn pháo', style: 2, dur: 1.05, cancel: 0.8, skill: true, cd: 7, martial: true, special: 'cannon', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.0), L_LOAD, A_THROW_PREP)], [0.16, merge(torso(-0.9, 0.4), L_DRIVE, A_THROW)], [0.3, merge(torso(1.0, 0.0), L_LOAD, A_THROW_PREP)], [0.46, merge(torso(-0.9, 0.4), L_DRIVE, A_THROW)], [0.6, merge(torso(1.1, 0.0), L_LOAD, A_THROW_PREP)], [0.78, merge(torso(-1.1, 0.5), L_DRIVE, A_THROW)], [1.05, B1]],
  rate: 24,
});
add({
  id: 'tq_loibo', name: 'Lôi Bộ Phá Trận', vi: 'Bộc phát tốc độ — xuyên thẳng qua phòng tuyến bằng một cú đấm', style: 3, dur: 0.82, cancel: 0.55, skill: true, cd: 6, martial: true, armor: true, special: 'rushPunch', limbs: ['R'],
  keys: [[0, merge(torso(1.1, 0.6), L_CROUCH, A_CHAMBER_R)], [0.14, merge(torso(1.1, 0.7), L_DRIVE, A_CHAMBER_R)], [0.3, merge(torso(-1.1, 0.6), L_DRIVE, A_STRAIGHT_R)], [0.82, B1]],
  dash: [{ t0: 0.1, t1: 0.3, extra: 1.0, max: 11, dmg: 0, react: 'light', kb: 0 }],
  rate: 28,
  hits: [{ t: 0.3, range: 3.2, arc: 80, dmg: 18, kb: 12, up: 3, react: 'knock', stop: 0.13, shake: 0.7, sfx: 'huge', vfx: 'megaPunch' }],
});
add({
  id: 'tq_diachan', name: 'Địa Chấn Tam Ba', vi: 'Đấm thẳng xuống đất — ba vòng chấn sóng lan ra', style: 3, dur: 1.15, cancel: 0.85, skill: true, cd: 10, martial: true, armor: true, special: 'quakeWaves', limbs: ['R'],
  keys: [[0, merge(torso(0.5, -0.3), L_BOX, A_OVERHEAD_R)], [0.26, merge(torso(0.5, -0.35), L_LOAD, A_OVERHEAD_R)], [0.36, merge(torso(-0.2, 1.2), L_SQUAT, A_GROUND_PUNCH)], [0.9, merge(torso(-0.2, 1.1), L_SQUAT, A_GROUND_PUNCH)], [1.15, B1]],
  rate: 26, flash: 0.36,
});
add({
  id: 'tq_bachliet', name: 'Bách Liệt Quyền Vũ', vi: 'Trăm cú đấm liên hoàn như mưa thiên thạch', style: 3, dur: 1.6, cancel: 1.35, skill: true, cd: 11, martial: true, armor: true, special: 'barrage', limbs: ['R', 'L'], dodgeCancel: 1.3,
  keys: barrageKeys(),
  dash: [{ t0: 0.0, t1: 0.16, extra: 0.4, max: 6, dmg: 0, react: 'light', kb: 0 }],
  rate: 30,
  hits: [{ t: 1.25, range: 3.3, arc: 90, dmg: 18, kb: 13, up: 4, react: 'knock', stop: 0.14, shake: 0.9, sfx: 'huge', vfx: 'megaPunch' }],
});
add({
  id: 'tq_thiengiang', name: 'Thiên Giáng Quyền', vi: 'Từ trên cao giáng một quyền — tạo hố va chạm', style: 3, dur: 1.15, cancel: 0.85, skill: true, cd: 9, air: true, special: 'dive', vy: [0.16, -32], big: true, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, -0.3), L_TUCK, A_CHAMBER_R)], [0.16, merge(torso(0.5, 0.4), L_TUCK, A_OVERHEAD_R)], [0.28, merge(torso(0, 1.1), L_SQUAT, A_GROUND_PUNCH)], [1.15, B1]], rate: 26,
});
add({
  id: 'tq_daiphao', name: 'Đại Pháo Cầu', vi: 'Nhấc bổng quả cầu sắt khổng lồ ném đi — nổ tung chiến trường', style: 3, dur: 1.3, cancel: 1.0, skill: true, cd: 14, martial: true, armor: true, special: 'bigCannon', cine: true, shot: 'tq_daiphao', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0.6), L_SQUAT, A_HAMMER_2)], [0.35, merge(torso(0, -0.35), L_BOX, A_LIFT_BALL)], [0.62, merge(torso(0.3, -0.45), L_LOAD, A_LIFT_BALL)], [0.76, merge(torso(-0.2, 0.7), L_DRIVE, A_HAMMER_2)], [1.3, B1]],
  rate: 22, slowmo: [0.74, 0.35, 0.4],
});

export const TQ_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['tq_jab', 'tq_cross', 'tq_upper', 'tq_raybao'],
  rush: ['tq_xung', 'tq_ganquyen', 'tq_songthang', 'tq_phaco'],
  side: ['tq_hook', 'tq_xoay', 'tq_giam', 'tq_giam'],
  air: ['tq_air1', 'tq_air1', 'tq_air2', 'tq_air2'],
};
export const TQ_HUD_SKILLS = [
  { id: 'tq_phaocau', key: 'K' }, { id: 'tq_loibo', key: '→K' }, { id: 'tq_diachan', key: '←K' },
  { id: 'tq_bachliet', key: 'Lướt+K' }, { id: 'tq_thiengiang', key: 'Không+K' }, { id: 'tq_daiphao', key: 'Giữ K' },
];
export const TQ_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Quyền Hải Quân (J)', items: TQ_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Hạm Xung · Bộc Phát (→ + J)', items: TQ_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Bộ Quyền (↔ + J)', items: TQ_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không Quyền (Space → J)', items: [{ input: 'Air J ×1–2', id: 'tq_air1' }, { input: 'Air J ×3', id: 'tq_air2' }] },
  { group: 'Sức Mạnh Thuần Túy', items: [{ input: '← J (đón đòn)', id: 'tq_doiquyen' }, { input: 'Sau khi hóa giải → J', id: 'tq_phanquyen' }, { input: 'Giữ J rồi thả', id: 'tq_vantan' }] },
  { group: 'Kỹ Năng (K)', items: TQ_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
