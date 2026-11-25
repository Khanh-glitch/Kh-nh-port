import { add } from './moves';
import { merge, torso, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_WIDE } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  KIM QUANG — Đại Thống Soái & KIM THÂN PHÁP TƯỚNG.
//  The commander fights with open palms (short, rooted, efficient). The colossal avatar shares
//  his skeleton: every move may carry an AvClip — an avatar-only keyed clip with its own clock,
//  pose rate (weight), root lunge, arm-reach profile and hit events. Moves without a clip are
//  echoed by the avatar through a delayed copy of the commander's pose (motion retargeting).
// ============================================================================================

const L_ROOT: Pose = { thighL: [-0.4, 0.1, 0.3], kneeL: [0.65, 0, 0], footL: [-0.28, 0, -0.28], thighR: [-0.4, -0.1, -0.3], kneeR: [0.65, 0, 0], footR: [-0.28, 0, 0.28], P: [0, -0.18, 0] };
const L_STEP: Pose = { thighL: [-0.9, 0.05, 0.2], kneeL: [0.95, 0, 0], footL: [-0.1, 0, -0.15], thighR: [0.45, -0.05, -0.2], kneeR: [0.25, 0, 0], footR: [-0.65, 0, 0.15], P: [0, -0.22, 0.12] };
const L_STEP_R: Pose = { thighR: [-0.9, -0.05, -0.2], kneeR: [0.95, 0, 0], footR: [-0.1, 0, 0.15], thighL: [0.45, 0.05, 0.2], kneeL: [0.25, 0, 0], footL: [-0.65, 0, -0.15], P: [0, -0.22, 0.12] };
const L_HORSE: Pose = { thighL: [-0.9, 0.1, 0.55], kneeL: [1.3, 0, 0], footL: [-0.4, 0, -0.5], thighR: [-0.9, -0.1, -0.55], kneeR: [1.3, 0, 0], footR: [-0.4, 0, 0.5], P: [0, -0.4, 0] };
const L_LOTUS: Pose = { thighL: [-1.5, 0.6, 0.9], kneeL: [2.3, 0, 0], footL: [0, 0, -0.6], thighR: [-1.5, -0.6, -0.9], kneeR: [2.3, 0, 0], footR: [0, 0, 0.6], P: [0, -0.62, 0] };

const A_READY: Pose = { armR: [-0.7, 0.4, -0.3], elbowR: [-1.4, 0, 0], handR: [-0.6, 0, 0], armL: [-0.9, -0.5, 0.4], elbowL: [-1.3, 0, 0], handL: [-0.6, 0, 0] };
const A_HANDS_BACK: Pose = { armR: [0.2, 0.2, -0.25], elbowR: [-0.6, 0, 0], handR: [0.2, 0, 0], armL: [0.2, -0.2, 0.25], elbowL: [-0.6, 0, 0], handL: [0.2, 0, 0] };
const A_PALM_PREP_R: Pose = { armR: [0.4, 0.3, -0.4], elbowR: [-2.0, 0, 0], handR: [-1.0, 0, 0], armL: [-1.2, -0.3, 0.4], elbowL: [-1.0, 0, 0], handL: [-0.8, 0, 0] };
const A_PALM_R: Pose = { armR: [-1.6, 0.05, -0.1], elbowR: [-0.05, 0, 0], handR: [-1.3, 0, 0], armL: [0.2, -0.3, 0.5], elbowL: [-1.8, 0, 0] };
const A_PALM_PREP_L: Pose = { armL: [0.4, -0.3, 0.4], elbowL: [-2.0, 0, 0], handL: [-1.0, 0, 0], armR: [-1.2, 0.3, -0.4], elbowR: [-1.0, 0, 0], handR: [-0.8, 0, 0] };
const A_PALM_L: Pose = { armL: [-1.6, -0.05, 0.1], elbowL: [-0.05, 0, 0], handL: [-1.3, 0, 0], armR: [0.2, 0.3, -0.5], elbowR: [-1.8, 0, 0] };
const A_DOUBLE_PREP: Pose = { armR: [0.3, 0.3, -0.3], elbowR: [-2.1, 0, 0], handR: [-1.0, 0, 0], armL: [0.3, -0.3, 0.3], elbowL: [-2.1, 0, 0], handL: [-1.0, 0, 0] };
const A_DOUBLE: Pose = { armR: [-1.55, 0.25, -0.1], elbowR: [-0.05, 0, 0], handR: [-1.3, 0, 0], armL: [-1.55, -0.25, 0.1], elbowL: [-0.05, 0, 0], handL: [-1.3, 0, 0] };
const A_RAISE_R: Pose = { armR: [-3.0, 0.1, -0.2], elbowR: [-0.2, 0, 0], handR: [-1.2, 0, 0], armL: [-0.6, -0.4, 0.4], elbowL: [-1.6, 0, 0], handL: [-0.6, 0, 0] };
const A_SLAM_R: Pose = { armR: [-0.7, 0.1, -0.15], elbowR: [-0.1, 0, 0], handR: [-1.5, 0, 0], armL: [-0.4, -0.4, 0.5], elbowL: [-1.6, 0, 0] };
const A_RAISE_2: Pose = { armR: [-2.95, 0.25, -0.3], elbowR: [-0.2, 0, 0], handR: [-1.2, 0, 0], armL: [-2.95, -0.25, 0.3], elbowL: [-0.2, 0, 0], handL: [-1.2, 0, 0] };
const A_SLAM_2: Pose = { armR: [-0.7, 0.25, -0.2], elbowR: [-0.1, 0, 0], handR: [-1.5, 0, 0], armL: [-0.7, -0.25, 0.2], elbowL: [-0.1, 0, 0], handL: [-1.5, 0, 0] };
const A_SWEEP_PREP: Pose = { armR: [-1.2, 1.3, -0.4], elbowR: [-0.8, 0, 0], handR: [-0.8, 0, 0], armL: [-0.6, -0.5, 0.6], elbowL: [-1.4, 0, 0] };
const A_SWEEP: Pose = { armR: [-1.5, -1.3, -0.2], elbowR: [-0.1, 0, 0], handR: [-1.0, 0, 0], armL: [-0.2, -0.3, 0.7], elbowL: [-1.3, 0, 0] };
const A_CROSS_GUARD: Pose = { armR: [-1.5, 0.9, -0.2], elbowR: [-1.3, 0, 0], handR: [-0.3, 0, 0.3], armL: [-1.5, -0.9, 0.2], elbowL: [-1.3, 0, 0], handL: [-0.3, 0, -0.3] };
const A_PRAYER: Pose = { armR: [-1.1, 0.75, -0.2], elbowR: [-1.75, 0, 0], handR: [-0.2, 0, 0], armL: [-1.1, -0.75, 0.2], elbowL: [-1.75, 0, 0], handL: [-0.2, 0, 0] };
const A_SPREAD: Pose = { armR: [-0.6, -0.1, -1.4], elbowR: [-0.1, 0, 0], handR: [-1.2, 0, 0], armL: [-0.6, 0.1, 1.4], elbowL: [-0.1, 0, 0], handL: [-1.2, 0, 0] };
const A_CLAP_OPEN: Pose = { armR: [-1.5, -0.2, -1.3], elbowR: [-0.2, 0, 0], handR: [-0.2, 0, -0.4], armL: [-1.5, 0.2, 1.3], elbowL: [-0.2, 0, 0], handL: [-0.2, 0, 0.4] };
const A_CLAP: Pose = { armR: [-1.55, 0.75, -0.1], elbowR: [-0.2, 0, 0], handR: [-0.2, 0, 0], armL: [-1.55, -0.75, 0.1], elbowL: [-0.2, 0, 0], handL: [-0.2, 0, 0] };
const A_PUNCH_R: Pose = { armR: [-1.6, 0.1, -0.06], elbowR: [-0.03, 0, 0], handR: [0.15, 0, 0], armL: [0.3, -0.3, 0.5], elbowL: [-2.0, 0, 0] };
const A_PUNCH_L: Pose = { armL: [-1.6, -0.1, 0.06], elbowL: [-0.03, 0, 0], handL: [0.15, 0, 0], armR: [0.3, 0.3, -0.5], elbowR: [-2.0, 0, 0] };
const A_CHAMBER_R: Pose = { armR: [0.6, 0.4, -0.5], elbowR: [-2.1, 0, 0], handR: [0.3, 0, 0], armL: [-1.3, -0.3, 0.4], elbowL: [-1.0, 0, 0] };
const A_COMMAND: Pose = { armR: [-1.65, -0.2, -0.2], elbowR: [-0.05, 0, 0], handR: [-1.4, 0, 0], armL: [-0.2, -0.3, 0.3], elbowL: [-1.6, 0, 0], handL: [0.2, 0, 0] };

export const KQ_ST: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, A_HANDS_BACK),
  1: merge(torso(-0.25, 0.12), L_ROOT, A_READY),
  2: merge(torso(-0.25, 0.14), L_ROOT, A_READY),
  3: merge(torso(0, 0.05), L_HORSE, A_PRAYER),
};
const B1 = KQ_ST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Dignified gait: upright spine, hands held behind the back at walk; at sprint the arms open like a charging general */
export function kqLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.4 + speed01 * 0.5;
  pj('hips', 0, s * 0.1, 0);
  pj('spine', 0.04 + speed01 * 0.3, -s * 0.06, 0);
  pj('chest', 0.02 + speed01 * 0.15, -s * 0.08, 0);
  pj('neck', 0, s * 0.04, 0);
  pj('head', -0.05 - speed01 * 0.2, 0, 0);
  pj('thighL', -s * amp - 0.1, 0, 0.06);
  pj('kneeL', 0.2 + Math.max(0, c) * (0.55 + speed01 * 0.9), 0, 0);
  pj('footL', -0.1 + s * 0.2, 0, 0);
  pj('thighR', s * amp - 0.1, 0, -0.06);
  pj('kneeR', 0.2 + Math.max(0, -c) * (0.55 + speed01 * 0.9), 0, 0);
  pj('footR', -0.1 - s * 0.2, 0, 0);
  const g = 1 - speed01;
  pj('armL', 0.2 * g + s * 0.7 * speed01, -0.2 * g, 0.25 * g + 0.15 * speed01);
  pj('elbowL', -0.6 * g - 0.8 * speed01, 0, 0);
  pj('handL', 0.2 * g - 0.4 * speed01, 0, 0);
  pj('armR', 0.2 * g - s * 0.7 * speed01, 0.2 * g, -0.25 * g - 0.15 * speed01);
  pj('elbowR', -0.6 * g - 0.8 * speed01, 0, 0);
  pj('handR', 0.2 * g - 0.4 * speed01, 0, 0);
  pj('P', 0, -0.04 - speed01 * 0.06 + Math.abs(c) * (0.03 + speed01 * 0.04), 0);
  return { ...(OUT as Pose) };
}
export const KQ_MEDITATE: Pose = merge(torso(0, 0.05), L_LOTUS, A_PRAYER);
export const KQ_CHARGE: Pose = merge(torso(1.0, 0.1), L_HORSE, A_PALM_PREP_R);

// ======================= Avatar clips =======================
export type AvHit = {
  t: number; hand?: 'R' | 'L';
  /** palm: sphere around the palm · line: from avatar chest along facing · radial: circle around a point in front · clap: between palms */
  kind: 'palm' | 'line' | 'radial' | 'clap';
  r: number; len?: number; at?: number; dmg: number; kb: number; up?: number; react: 'light' | 'heavy' | 'launch' | 'knock' | 'slam'; fx?: 'slam' | 'punch' | 'wave' | 'clap' | 'sweep';
};
export type AvClip = {
  keys: [number, Pose][]; rate: number; dur: number;
  /** [t0, t1, t2, extension, hand] — arm stretches from t0 to peak at t1, retracts by t2 */
  reach?: [number, number, number, number, 'R' | 'L' | 'RL'];
  /** [t0, t1, distance] root lunge toward the facing direction */
  lunge?: [number, number, number];
  /** placement relative to the commander */
  place?: 'behind' | 'over' | 'front';
  hits: AvHit[];
  /** additional scale multiplier for this clip */
  grow?: number;
};
export const AV_CLIPS: Record<string, AvClip> = {};
const W = 0xffd84a;

// ======================= BASE CHAIN (J): Kim Cương Chưởng =======================
add({
  id: 'kq_chuong1', name: 'Kim Cương Chưởng · Nhất', vi: 'Chưởng phải thẳng tâm', style: 1, dur: 0.42, cancel: 0.22, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.1), L_ROOT, A_PALM_PREP_R)], [0.12, merge(torso(-0.7, 0.3), L_STEP, A_PALM_R)], [0.24, merge(torso(-0.7, 0.3), L_STEP, A_PALM_R)], [0.42, B1]],
  motion: [[0.0, 0.12, 5]], approach: 1.8, rate: 26,
  hits: [{ t: 0.12, range: 2.7, arc: 75, dmg: 8, kb: 3, react: 'light', stop: 0.05, vfx: 'palm', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 1.8, col: W, y: 1.35 } }],
});
add({
  id: 'kq_chuong2', name: 'Kim Cương Chưởng · Nhị', vi: 'Chưởng trái xoay thân', style: 1, dur: 0.44, cancel: 0.24, martial: true, limbs: ['L'],
  keys: [[0, merge(torso(-0.6, 0.1), L_STEP, A_PALM_PREP_L)], [0.13, merge(torso(0.75, 0.3), L_STEP_R, A_PALM_L)], [0.44, B1]],
  motion: [[0.0, 0.13, 4.5]], approach: 1.8, rate: 26,
  hits: [{ t: 0.13, range: 2.7, arc: 80, dmg: 9, kb: 3.2, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'palm' }],
});
add({
  id: 'kq_chuong3', name: 'Kim Cương Chưởng · Song Chấn', vi: 'Song chưởng đẩy — chấn động văng xa', style: 2, dur: 0.56, cancel: 0.32, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.05), L_ROOT, A_DOUBLE_PREP)], [0.17, merge(torso(0, 0.4), L_STEP, A_DOUBLE)], [0.56, B1]],
  motion: [[0.02, 0.17, 4]], approach: 1.8, rate: 24,
  hits: [{ t: 0.17, range: 3.0, arc: 85, dmg: 12, kb: 8, up: 2, react: 'knock', stop: 0.08, sfx: 'heavy', vfx: 'doublePalm' }],
});
add({
  id: 'kq_chuong4', name: 'Pháp Tướng · Trấn Địa Chưởng', vi: 'Thống soái giơ tay — Pháp Tướng giáng chưởng khổng lồ xuống đất', style: 3, dur: 1.0, cancel: 0.68, finisher: true, armor: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0, -0.2), L_ROOT, A_RAISE_R)], [0.32, merge(torso(0, -0.25), L_ROOT, A_RAISE_R)], [0.44, merge(torso(0, 0.6), L_HORSE, A_SLAM_R)], [1.0, B1]],
  rate: 22, flash: 0.46,
});
AV_CLIPS.kq_chuong4 = {
  dur: 1.0, rate: 11, place: 'behind', lunge: [0.3, 0.5, 1.5],
  keys: [[0, merge(torso(0, -0.3), L_ROOT, A_RAISE_R)], [0.34, merge(torso(0.2, -0.35), L_ROOT, A_RAISE_R)], [0.5, merge(torso(0, 0.9), L_HORSE, A_SLAM_R)], [1.0, merge(torso(0, 0.6), L_HORSE, A_SLAM_R)]],
  reach: [0.34, 0.5, 0.95, 0.9, 'R'],
  hits: [{ t: 0.5, kind: 'radial', at: 4.2, r: 2.8, dmg: 18, kb: 4, up: -2, react: 'slam', fx: 'slam' }],
};

// ======================= RUSH (→J): Viễn Chinh =======================
add({
  id: 'kq_buoc', name: 'Viễn Chinh · Tiến Bộ Chưởng', vi: 'Bước dài áp sát, chưởng mở đường', style: 1, dur: 0.5, cancel: 0.28, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.4), L_CROUCH, A_PALM_PREP_R)], [0.2, merge(torso(-0.6, 0.45), L_STEP, A_PALM_R)], [0.5, B1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 0.6, max: 7, dmg: 10, react: 'heavy', kb: 5, up: 1 }],
  rate: 26,
});
add({
  id: 'kq_vienquyen', name: 'Pháp Tướng · Viễn Quyền', vi: 'Pháp Tướng vươn tay đấm xa hàng chục bước', style: 2, dur: 0.78, cancel: 0.5, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_ROOT, A_CHAMBER_R)], [0.26, merge(torso(-0.9, 0.35), L_STEP, A_PUNCH_R)], [0.5, merge(torso(-0.9, 0.35), L_STEP, A_PUNCH_R)], [0.78, B1]],
  rate: 24,
});
AV_CLIPS.kq_vienquyen = {
  dur: 0.85, rate: 14, place: 'behind',
  keys: [[0, merge(torso(1.1, 0.1), L_ROOT, A_CHAMBER_R)], [0.3, merge(torso(-1.0, 0.45), L_STEP, A_PUNCH_R)], [0.62, merge(torso(-1.0, 0.45), L_STEP, A_PUNCH_R)], [0.85, merge(torso(-0.3, 0.2), L_ROOT, A_READY)]],
  reach: [0.2, 0.32, 0.7, 3.2, 'R'],
  hits: [{ t: 0.32, kind: 'line', len: 11, r: 1.3, dmg: 13, kb: 7, up: 2, react: 'knock', fx: 'punch' }],
};
add({
  id: 'kq_songchuong', name: 'Pháp Tướng · Hợp Kích Chưởng', vi: 'Hai bàn tay khổng lồ kẹp đối thủ từ hai phía', style: 2, dur: 0.86, cancel: 0.56, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0), L_ROOT, A_CLAP_OPEN)], [0.36, merge(torso(0, 0.2), L_STEP, A_CLAP)], [0.86, B1]],
  rate: 22,
});
AV_CLIPS.kq_songchuong = {
  dur: 0.9, rate: 12, place: 'behind', lunge: [0.1, 0.38, 1.4],
  keys: [[0, merge(torso(0, -0.1), L_ROOT, A_CLAP_OPEN)], [0.24, merge(torso(0, -0.1), L_ROOT, A_CLAP_OPEN)], [0.4, merge(torso(0, 0.35), L_STEP, A_CLAP)], [0.9, merge(torso(0, 0.2), L_ROOT, A_CLAP)]],
  reach: [0.1, 0.38, 0.85, 1.4, 'RL'],
  hits: [{ t: 0.4, kind: 'clap', r: 2.4, dmg: 16, kb: 1, up: 6, react: 'launch', fx: 'clap' }],
};

// ======================= SIDE (↔J): Hoành Phất =======================
add({
  id: 'kq_hoanh', name: 'Hoành Phất Chưởng', vi: 'Lách ngang, chưởng quét', style: 1, dur: 0.48, cancel: 0.26, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.15), L_ROOT, A_SWEEP_PREP)], [0.15, merge(torso(-1.0, 0.3), L_STEP_R, A_SWEEP)], [0.48, B1]],
  strafe: [0, 0.18, 4.5], motion: [[0, 0.15, 3]], approach: 1.8, rate: 26,
  hits: [{ t: 0.15, range: 2.9, arc: 120, dmg: 10, kb: 4, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'palm', fx: { roll: 0.1, a0: 120, a1: -100, r: 2.2, col: W } }],
});
add({
  id: 'kq_phatthu', name: 'Pháp Tướng · Phất Thủ Hoành Tảo', vi: 'Pháp Tướng quét lưng bàn tay — dọn sạch nửa chiến trường', style: 2, dur: 0.84, cancel: 0.52, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(1.1, 0.1), L_WIDE, A_SWEEP_PREP)], [0.32, merge(torso(-1.1, 0.3), L_WIDE, A_SWEEP)], [0.84, B1]],
  rate: 22,
});
AV_CLIPS.kq_phatthu = {
  dur: 0.9, rate: 12, place: 'behind',
  keys: [[0, merge(torso(1.3, 0.1), L_WIDE, A_SWEEP_PREP)], [0.22, merge(torso(1.4, 0.1), L_WIDE, A_SWEEP_PREP)], [0.4, merge(torso(-1.3, 0.35), L_WIDE, A_SWEEP)], [0.9, merge(torso(-0.6, 0.2), L_ROOT, A_READY)]],
  reach: [0.2, 0.4, 0.8, 1.2, 'R'],
  hits: [{ t: 0.38, kind: 'radial', at: 2.4, r: 5.2, dmg: 14, kb: 9, up: 3, react: 'knock', fx: 'sweep' }],
};

// ======================= AIR =======================
add({
  id: 'kq_air1', name: 'Không Chưởng', vi: 'Chưởng giữa không trung', style: 1, dur: 0.42, cancel: 0.24, air: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.1), L_AIR, A_PALM_PREP_R)], [0.12, merge(torso(-0.8, 0.3), L_AIR, A_PALM_R)], [0.42, merge(B1, L_AIR)]],
  hits: [{ t: 0.12, range: 2.7, arc: 90, dmg: 9, kb: 4, up: 2, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'palm' }], rate: 26,
});
add({
  id: 'kq_air2', name: 'Không Chưởng · Hạ Áp', vi: 'Song chưởng ép xuống từ trên cao', style: 3, dur: 1.0, cancel: 0.78, air: true, special: 'dive', vy: [0.12, -24], big: true, martial: true, armor: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_RAISE_2)], [0.12, merge(torso(0, 0.5), L_TUCK, A_SLAM_2)], [0.26, merge(torso(0, 0.8), L_HORSE, A_SLAM_2)], [1.0, B1]], rate: 24,
});

// ======================= ←J: Kim Cương Hộ Thể (avatar guard) =======================
add({
  id: 'kq_hothe', name: 'Kim Cương Hộ Thể', vi: 'Pháp Tướng khoanh tay che chắn — đỡ mọi đòn cận chiến lẫn tầm xa', style: 1, dur: 0.75, cancel: 0.55, martial: true, special: 'avGuard', dodgeCancel: 0.4,
  keys: [[0, merge(torso(0, 0), L_ROOT, A_PRAYER)], [0.55, merge(torso(0, 0), L_ROOT, A_PRAYER)], [0.75, B1]], rate: 24,
});
AV_CLIPS.kq_hothe = {
  dur: 0.8, rate: 18, place: 'front',
  keys: [[0, merge(torso(0, 0.1), L_ROOT, A_CROSS_GUARD)], [0.8, merge(torso(0, 0.1), L_ROOT, A_CROSS_GUARD)]],
  hits: [],
};
add({
  id: 'kq_phanchan', name: 'Kim Quang Phản Chấn', vi: 'Trả lại toàn bộ lực đòn bằng một chưởng của Pháp Tướng', style: 3, dur: 0.7, cancel: 0.45, martial: true, armor: true, finisher: true, limbs: ['R'], cine: true, shot: 'kq_phanchan',
  keys: [[0, merge(torso(0.8, 0.1), L_ROOT, A_PALM_PREP_R)], [0.2, merge(torso(-0.9, 0.4), L_STEP, A_PALM_R)], [0.7, B1]],
  motion: [[0.08, 0.2, 5]], approach: 2.2, rate: 26,
  hits: [{ t: 0.2, range: 3.0, arc: 85, dmg: 12, kb: 6, react: 'heavy', stop: 0.08, sfx: 'heavy', vfx: 'palm' }],
});
AV_CLIPS.kq_phanchan = {
  dur: 0.75, rate: 16, place: 'behind',
  keys: [[0, merge(torso(1.0, 0.1), L_ROOT, A_PALM_PREP_R)], [0.24, merge(torso(-1.0, 0.45), L_STEP, A_PALM_R)], [0.75, merge(torso(-0.5, 0.3), L_ROOT, A_PALM_R)]],
  reach: [0.14, 0.26, 0.65, 1.8, 'R'],
  hits: [{ t: 0.26, kind: 'line', len: 7, r: 1.6, dmg: 20, kb: 13, up: 4, react: 'knock', fx: 'punch' }],
};

// ======================= Giữ J: Chấn Chưởng Tụ Lực =======================
add({
  id: 'kq_chanchuong', name: 'Chấn Chưởng Tụ Lực', vi: 'Tụ kim quang vào lòng bàn tay — chưởng phong xuyên chiến trường', style: 3, dur: 1.0, cancel: 0.7, armor: true, martial: true, finisher: true, limbs: ['R'],
  keys: [[0, KQ_CHARGE], [0.24, merge(torso(1.1, 0.1), L_HORSE, A_PALM_PREP_R)], [0.36, merge(torso(-1.0, 0.45), L_STEP, A_PALM_R)], [1.0, B1]],
  rate: 26, flash: 0.36,
  hits: [{ t: 0.36, range: 3.0, arc: 80, dmg: 14, kb: 8, react: 'knock', stop: 0.1, sfx: 'huge', vfx: 'palm' }],
});
AV_CLIPS.kq_chanchuong = {
  dur: 1.05, rate: 14, place: 'behind',
  keys: [[0, merge(torso(1.2, 0.1), L_HORSE, A_PALM_PREP_R)], [0.28, merge(torso(1.3, 0.1), L_HORSE, A_PALM_PREP_R)], [0.4, merge(torso(-1.1, 0.5), L_STEP, A_PALM_R)], [1.05, merge(torso(-0.6, 0.3), L_ROOT, A_PALM_R)]],
  reach: [0.3, 0.42, 0.9, 1.4, 'R'],
  hits: [{ t: 0.4, kind: 'line', len: 14, r: 2.0, dmg: 20, kb: 14, up: 3, react: 'knock', fx: 'wave' }],
};

// ======================= SKILLS (K) =======================
add({
  id: 'kq_chanba', name: 'Chấn Ba Chưởng', vi: 'Phóng vòng sóng kim quang lan về phía trước', style: 2, dur: 0.7, cancel: 0.48, skill: true, cd: 5, martial: true, special: 'ringWave', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0), L_ROOT, A_DOUBLE_PREP)], [0.22, merge(torso(0, 0.35), L_STEP, A_DOUBLE)], [0.7, B1]],
  rate: 24,
});
add({
  id: 'kq_lienquyen', name: 'Pháp Tướng Liên Quyền', vi: 'Thống soái và Pháp Tướng cùng tung chuỗi quyền liên hoàn', style: 3, dur: 1.5, cancel: 1.2, skill: true, cd: 10, martial: true, armor: true, special: 'avBarrage', limbs: ['R', 'L'], dodgeCancel: 1.2,
  keys: lienKeys(false), rate: 26,
});
AV_CLIPS.kq_lienquyen = {
  dur: 1.55, rate: 16, place: 'behind', lunge: [0.0, 0.3, 1.2],
  keys: lienKeys(true),
  reach: [0.15, 0.3, 1.45, 1.8, 'RL'],
  hits: [
    ...[0.24, 0.42, 0.6, 0.78, 0.96].map((t, i): AvHit => ({ t, kind: 'palm', hand: i % 2 ? 'L' : 'R', r: 2.4, dmg: 6, kb: 1.5, up: 0.5, react: 'heavy', fx: 'punch' })),
    { t: 1.24, kind: 'line', len: 9, r: 2.0, dmg: 18, kb: 14, up: 5, react: 'knock', fx: 'wave', hand: 'R' },
  ],
};
add({
  id: 'kq_thienthu', name: 'Thiên Thủ Trấn Áp', vi: 'Bàn tay khổng lồ từ trời giáng xuống vị trí đối thủ', style: 2, dur: 0.9, cancel: 0.6, skill: true, cd: 11, martial: true, special: 'skyPalm',
  keys: [[0, merge(torso(0, -0.15), L_ROOT, A_RAISE_R)], [0.4, merge(torso(0, -0.2), L_ROOT, A_RAISE_R)], [0.55, merge(torso(-0.3, 0.3), L_STEP, A_COMMAND)], [0.9, B1]], rate: 22,
});
AV_CLIPS.kq_thienthu = {
  dur: 1.0, rate: 12, place: 'behind',
  keys: [[0, merge(torso(0, -0.3), L_ROOT, A_RAISE_R)], [0.5, merge(torso(0, -0.35), L_ROOT, A_RAISE_R)], [0.62, merge(torso(-0.3, 0.4), L_STEP, A_COMMAND)], [1.0, merge(torso(-0.2, 0.2), L_ROOT, A_READY)]],
  hits: [],
};
add({
  id: 'kq_xungphong', name: 'Kim Thân Xung Phong', vi: 'Thống soái lao tới, Pháp Tướng húc vai mở đường', style: 3, dur: 0.95, cancel: 0.66, skill: true, cd: 9, martial: true, armor: true, special: 'avCharge',
  keys: [[0, merge(torso(0.5, 0.5), L_CROUCH, A_PALM_PREP_R)], [0.3, merge(torso(-0.6, 0.5), L_STEP, A_PALM_R)], [0.95, B1]],
  dash: [{ t0: 0.06, t1: 0.36, extra: 0.6, max: 10, dmg: 12, react: 'knock', kb: 8, up: 3 }], rate: 24,
});
AV_CLIPS.kq_xungphong = {
  dur: 1.0, rate: 14, place: 'front', lunge: [0.05, 0.4, 3.0],
  keys: [[0, merge(torso(0.6, 0.6), L_CROUCH, { armR: [0.4, 0.3, -0.9], elbowR: [-1.4, 0, 0], armL: [-1.0, -0.4, 0.5], elbowL: [-1.9, 0, 0] })], [0.36, merge(torso(0.7, 0.8), L_STEP, { armR: [0.4, 0.3, -0.9], elbowR: [-1.4, 0, 0], armL: [-1.0, -0.4, 0.5], elbowL: [-1.9, 0, 0] })], [1.0, merge(torso(0, 0.2), L_ROOT, A_READY)]],
  hits: [{ t: 0.3, kind: 'palm', hand: 'R', r: 3.2, dmg: 14, kb: 11, up: 4, react: 'knock', fx: 'punch' }],
};
add({
  id: 'kq_phatgiang', name: 'Phật Chưởng Giáng Thế', vi: 'Từ trên cao, Pháp Tướng giáng chưởng nghiền nát mặt đất', style: 3, dur: 1.2, cancel: 0.9, skill: true, cd: 9, air: true, special: 'dive', vy: [0.18, -26], big: true, martial: true, armor: true,
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_RAISE_2)], [0.18, merge(torso(0, 0.4), L_TUCK, A_SLAM_2)], [0.3, merge(torso(0, 0.8), L_HORSE, A_SLAM_2)], [1.2, B1]], rate: 24,
});
AV_CLIPS.kq_phatgiang = {
  dur: 1.2, rate: 14, place: 'over',
  keys: [[0, merge(torso(0, -0.3), L_ROOT, A_RAISE_2)], [0.2, merge(torso(0, -0.35), L_ROOT, A_RAISE_2)], [0.36, merge(torso(0, 0.9), L_HORSE, A_SLAM_2)], [1.2, merge(torso(0, 0.6), L_HORSE, A_SLAM_2)]],
  reach: [0.2, 0.36, 1.0, 0.8, 'RL'],
  hits: [],
};
add({
  id: 'kq_thiendinh', name: 'Thiền Định · Tụ Quang Bộc Phát', vi: 'Giữ để thiền định tích Kim Quang — thả ra, Pháp Tướng dang tay bộc phát vòng quang', style: 3, dur: 1.1, cancel: 0.8, skill: true, cd: 12, martial: true, armor: true, special: 'radiantBurst', cine: true, shot: 'kq_hopchuong',
  keys: [[0, KQ_MEDITATE], [0.4, merge(torso(0, -0.2), L_HORSE, A_PRAYER)], [0.52, merge(torso(0, -0.3), L_HORSE, A_SPREAD)], [1.1, B1]], rate: 22,
});
AV_CLIPS.kq_thiendinh = {
  dur: 1.15, rate: 12, place: 'behind', grow: 1.15,
  keys: [[0, merge(torso(0, 0), L_ROOT, A_PRAYER)], [0.42, merge(torso(0, -0.1), L_ROOT, A_PRAYER)], [0.56, merge(torso(0, -0.3), L_WIDE, A_SPREAD)], [1.15, merge(torso(0, -0.2), L_WIDE, A_SPREAD)]],
  hits: [],
};

function lienKeys(avatar: boolean): [number, Pose][] {
  const k: [number, Pose][] = [[0, merge(torso(0.3, 0.2), L_STEP, A_READY)]];
  const times = [0.24, 0.42, 0.6, 0.78, 0.96];
  times.forEach((t, i) => {
    const r = i % 2 === 0;
    k.push([t - 0.08, merge(torso(r ? 0.7 : -0.7, 0.2), r ? L_STEP : L_STEP_R, r ? A_CHAMBER_R : { armL: [0.6, -0.4, 0.5], elbowL: [-2.1, 0, 0], handL: [0.3, 0, 0], armR: [-1.3, 0.3, -0.4], elbowR: [-1.0, 0, 0] })]);
    k.push([t, merge(torso(r ? -0.8 : 0.8, 0.4), r ? L_STEP : L_STEP_R, r ? A_PUNCH_R : A_PUNCH_L)]);
  });
  k.push([1.14, merge(torso(1.1, 0.1), L_HORSE, avatar ? A_PALM_PREP_R : A_PALM_PREP_R)], [1.24, merge(torso(-1.1, 0.5), L_STEP, A_PALM_R)], [avatar ? 1.55 : 1.5, B1]);
  return k;
}

export const KQ_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['kq_chuong1', 'kq_chuong2', 'kq_chuong3', 'kq_chuong4'],
  rush: ['kq_buoc', 'kq_vienquyen', 'kq_songchuong', 'kq_vienquyen'],
  side: ['kq_hoanh', 'kq_phatthu', 'kq_hoanh', 'kq_phatthu'],
  air: ['kq_air1', 'kq_air1', 'kq_air2', 'kq_air2'],
};
export const KQ_HUD_SKILLS = [
  { id: 'kq_chanba', key: 'K' }, { id: 'kq_lienquyen', key: '→K' }, { id: 'kq_thienthu', key: '←K' },
  { id: 'kq_xungphong', key: 'Lướt+K' }, { id: 'kq_phatgiang', key: 'Không+K' }, { id: 'kq_thiendinh', key: 'Giữ K' },
];
export const KQ_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Kim Cương Chưởng (J)', items: KQ_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Viễn Chinh · Pháp Tướng (→ + J)', items: KQ_CHAINS.rush.slice(0, 3).map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Hoành Phất (↔ + J)', items: KQ_CHAINS.side.slice(0, 2).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không Chưởng (Space → J)', items: [{ input: 'Air J ×1–2', id: 'kq_air1' }, { input: 'Air J ×3', id: 'kq_air2' }] },
  { group: 'Hộ Thể & Tụ Lực', items: [{ input: '← J (Pháp Tướng che chắn)', id: 'kq_hothe' }, { input: 'Sau khi đỡ → J', id: 'kq_phanchan' }, { input: 'Giữ J rồi thả', id: 'kq_chanchuong' }] },
  { group: 'Thống Soái Lệnh (K)', items: KQ_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
