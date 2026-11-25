import { add } from './moves';
import { merge, torso, L_CROUCH, L_TUCK, L_AIR, L_STAND, L_WIDE } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  BÁ THIÊN — Chinh Phục Giả Tinh Hà. Mass-driven biomechanics: wide planted base, slow coil,
//  explosive hip-driven release, every blow finishes with the whole body weight behind it.
// ============================================================================================

// ---- Legs: rooted siege stances ----
const L_ROOT: Pose = { thighL: [-0.42, 0.1, 0.34], kneeL: [0.7, 0, 0], footL: [-0.3, 0, -0.3], thighR: [-0.42, -0.1, -0.34], kneeR: [0.7, 0, 0], footR: [-0.3, 0, 0.3], P: [0, -0.2, 0] };
const L_DRIVE: Pose = { thighL: [-1.0, 0.05, 0.2], kneeL: [1.1, 0, 0], footL: [-0.1, 0, -0.15], thighR: [0.5, -0.05, -0.2], kneeR: [0.25, 0, 0], footR: [-0.7, 0, 0.15], P: [0, -0.26, 0.14] };
const L_DRIVE_R: Pose = { thighR: [-1.0, -0.05, -0.2], kneeR: [1.1, 0, 0], footR: [-0.1, 0, 0.15], thighL: [0.5, 0.05, 0.2], kneeL: [0.25, 0, 0], footL: [-0.7, 0, -0.15], P: [0, -0.26, 0.14] };
const L_SQUAT: Pose = { thighL: [-1.3, 0.1, 0.45], kneeL: [1.8, 0, 0], footL: [-0.5, 0, -0.4], thighR: [-1.3, -0.1, -0.45], kneeR: [1.8, 0, 0], footR: [-0.5, 0, 0.4], P: [0, -0.5, 0] };
const L_STOMP_RAISE: Pose = { thighL: [-0.3, 0, 0.25], kneeL: [0.4, 0, 0], footL: [-0.2, 0, -0.2], thighR: [-1.9, -0.1, -0.3], kneeR: [1.6, 0, 0], footR: [0.1, 0, 0], P: [0, -0.1, 0] };
const L_STOMP_DOWN: Pose = { thighL: [-0.6, 0, 0.3], kneeL: [1.0, 0, 0], footL: [-0.4, 0, -0.25], thighR: [-0.5, -0.1, -0.3], kneeR: [0.9, 0, 0], footR: [-0.4, 0, 0.25], P: [0, -0.36, 0.05] };

// ---- Arms ----
const A_GUARD: Pose = { armR: [-0.9, 0.5, -0.5], elbowR: [-1.7, 0, 0], handR: [0.2, 0, 0], armL: [-1.1, -0.45, 0.5], elbowL: [-1.5, 0, 0], handL: [0.2, 0, 0] };
const A_CHAMBER_R: Pose = { armR: [0.6, 0.4, -0.5], elbowR: [-2.1, 0, 0], handR: [0.3, 0, 0], armL: [-1.3, -0.3, 0.4], elbowL: [-1.0, 0, 0] };
const A_STRAIGHT_R: Pose = { armR: [-1.55, 0.1, -0.08], elbowR: [-0.05, 0, 0], handR: [0.2, 0, 0], armL: [0.3, -0.3, 0.5], elbowL: [-1.9, 0, 0] };
const A_CHAMBER_L: Pose = { armL: [0.6, -0.4, 0.5], elbowL: [-2.1, 0, 0], handL: [0.3, 0, 0], armR: [-1.3, 0.3, -0.4], elbowR: [-1.0, 0, 0] };
const A_HOOK_L: Pose = { armL: [-1.45, -1.0, 0.3], elbowL: [-1.3, 0, 0], handL: [0.2, 0, 0], armR: [0.2, 0.4, -0.5], elbowR: [-1.9, 0, 0] };
const A_OVERHEAD: Pose = { armR: [-2.9, 0.2, -0.3], elbowR: [-0.5, 0, 0], handR: [0.3, 0, 0], armL: [-2.9, -0.2, 0.3], elbowL: [-0.5, 0, 0], handL: [0.3, 0, 0] };
const A_HAMMER_DOWN: Pose = { armR: [-0.5, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [0.5, 0, 0], armL: [-0.5, -0.2, 0.3], elbowL: [-0.3, 0, 0], handL: [0.5, 0, 0] };
const A_BACKHAND_PREP: Pose = { armR: [-1.3, 1.3, -0.3], elbowR: [-1.4, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.5, 0.6], elbowL: [-1.4, 0, 0] };
const A_BACKHAND: Pose = { armR: [-1.5, -1.2, -0.2], elbowR: [-0.1, 0, 0], handR: [0.4, 0, 0], armL: [-0.2, -0.3, 0.7], elbowL: [-1.3, 0, 0] };
const A_LARIAT: Pose = { armR: [-1.5, -0.1, -1.5], elbowR: [-0.1, 0, 0], handR: [0.2, 0, 0], armL: [-1.5, 0.1, 1.5], elbowL: [-0.1, 0, 0], handL: [0.2, 0, 0] };
const A_GRAB_REACH: Pose = { armR: [-1.6, 0.4, -0.3], elbowR: [-0.2, 0, 0], handR: [-0.4, 0, 0], armL: [-1.6, -0.4, 0.3], elbowL: [-0.2, 0, 0], handL: [-0.4, 0, 0] };
const A_LIFT: Pose = { armR: [-2.6, 0.4, -0.4], elbowR: [-0.5, 0, 0], handR: [-0.4, 0, 0], armL: [-2.6, -0.4, 0.4], elbowL: [-0.5, 0, 0], handL: [-0.4, 0, 0] };
const A_PALM_OUT: Pose = { armR: [-1.6, 0.0, -0.25], elbowR: [-0.1, 0, 0], handR: [-1.2, 0, 0], armL: [-0.6, -0.4, 0.5], elbowL: [-1.6, 0, 0] };
const A_PULL_IN: Pose = { armR: [-0.7, 0.5, -0.4], elbowR: [-2.2, 0, 0], handR: [-0.9, 0, 0], armL: [-0.6, -0.4, 0.5], elbowL: [-1.6, 0, 0] };
const A_SHOULDER: Pose = { armR: [0.4, 0.3, -0.9], elbowR: [-1.4, 0, 0], armL: [-0.9, -0.4, 0.6], elbowL: [-1.8, 0, 0] };
const A_CRUSH: Pose = { armR: [-1.2, 0.7, -0.5], elbowR: [-1.6, 0, 0], handR: [-0.8, 0, 0], armL: [-1.2, -0.7, 0.5], elbowL: [-1.6, 0, 0], handL: [-0.8, 0, 0] };

export const BST: Record<number, Pose> = {
  0: merge(torso(0, 0.04), L_STAND, { armR: [-0.1, 0.2, -0.3], elbowR: [-0.25, 0, 0], armL: [-0.1, -0.2, 0.3], elbowL: [-0.25, 0, 0] }),
  1: merge(torso(-0.2, 0.18), L_ROOT, A_GUARD),
  2: merge(torso(-0.25, 0.2), L_ROOT, A_GUARD),
  3: merge(torso(0, 0.3), L_SQUAT, A_CRUSH),
};
const B1 = BST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Heavy locomotion: short stride, high knee drive at sprint, shoulders rolling with the mass */
export function bathienLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.42 + speed01 * 0.5;
  const lean = 0.1 + speed01 * 0.45;
  pj('hips', 0.05 * speed01, s * 0.16, s * 0.1);
  pj('spine', lean * 0.5, -s * 0.12, -s * 0.04);
  pj('chest', lean * 0.5, -s * 0.2, 0);
  pj('neck', -lean * 0.4, s * 0.08, 0);
  pj('head', -lean * 0.5, 0, 0);
  pj('thighL', -s * amp - 0.2, 0, 0.22);
  pj('kneeL', 0.3 + Math.max(0, c) * (0.6 + speed01 * 0.9), 0, 0);
  pj('footL', -0.15 + s * 0.2, 0, -0.2);
  pj('thighR', s * amp - 0.2, 0, -0.22);
  pj('kneeR', 0.3 + Math.max(0, -c) * (0.6 + speed01 * 0.9), 0, 0);
  pj('footR', -0.15 - s * 0.2, 0, 0.2);
  pj('armL', -0.5 + s * (0.5 + speed01 * 0.5), -0.3, 0.45);
  pj('elbowL', -1.0 - Math.max(0, -s) * 0.6, 0, 0);
  pj('handL', 0.2, 0, 0);
  pj('armR', -0.5 - s * (0.5 + speed01 * 0.5), 0.3, -0.45);
  pj('elbowR', -1.0 - Math.max(0, s) * 0.6, 0, 0);
  pj('handR', 0.2, 0, 0);
  pj('P', 0, -0.14 - speed01 * 0.1 + Math.abs(c) * 0.08, 0);
  return { ...(OUT as Pose) };
}

export const BT_CHARGE: Pose = merge(torso(0, 0.22), L_SQUAT, A_CHAMBER_R);
export const BT_ABSORB: Pose = merge(torso(0, 0.1), L_ROOT, { armR: [-1.3, 0.7, -0.5], elbowR: [-1.5, 0, 0], handR: [0.3, 0, 0], armL: [-1.3, -0.7, 0.5], elbowL: [-1.5, 0, 0], handL: [0.3, 0, 0] });

const GRAV = 0x5f7cff, STAR = 0xffb347, WHITE = 0xffffff;

// ======================= BASE CHAIN (J): Tinh Hà Quyền — siege boxing =======================
add({
  id: 'b_quyen1', name: 'Tinh Hà · Trọng Quyền', vi: 'Thẳng quyền nặng mở đường', style: 1, dur: 0.46, cancel: 0.24, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.15), L_ROOT, A_CHAMBER_R)], [0.14, merge(torso(-0.85, 0.36), L_DRIVE, A_STRAIGHT_R)], [0.46, B1]],
  motion: [[0.02, 0.16, 5.2]], approach: 1.9, rate: 24,
  hits: [{ t: 0.14, range: 2.9, arc: 80, dmg: 10, kb: 3.5, react: 'light', stop: 0.06, vfx: 'massPunch', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.0, col: GRAV, y: 1.3 } }],
});
add({
  id: 'b_quyen2', name: 'Tinh Hà · Nghịch Câu', vi: 'Móc trái xoay hông', style: 1, dur: 0.5, cancel: 0.27, martial: true, limbs: ['L'],
  keys: [[0, merge(torso(-0.8, 0.3), L_DRIVE, A_CHAMBER_L)], [0.15, merge(torso(0.95, 0.35, 0.15), L_DRIVE_R, A_HOOK_L)], [0.5, B1]],
  motion: [[0.02, 0.16, 4.6]], approach: 1.8, rate: 24,
  hits: [{ t: 0.15, range: 2.8, arc: 95, dmg: 11, kb: 4, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'massPunch', fx: { roll: 0.2, a0: -120, a1: 80, r: 2.1, col: GRAV } }],
});
add({
  id: 'b_quyen3', name: 'Tinh Hà · Phách Sơn', vi: 'Lưng tay quật ngang', style: 2, dur: 0.56, cancel: 0.32, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.2), L_ROOT, A_BACKHAND_PREP)], [0.18, merge(torso(-1.1, 0.3, -0.1), L_DRIVE, A_BACKHAND)], [0.56, B1]],
  motion: [[0.04, 0.2, 4.2]], approach: 1.8, rate: 24,
  hits: [{ t: 0.18, range: 3.1, arc: 110, dmg: 13, kb: 5.5, up: 2, react: 'heavy', stop: 0.08, sfx: 'heavy', vfx: 'massPunch', fx: { roll: -0.1, a0: 110, a1: -100, r: 2.4, col: WHITE, w: 1.2 } }],
});
add({
  id: 'b_quyen4', name: 'Tinh Hà · Thiên Chùy Giáng', vi: 'Song chùy giáng đất — chấn động', style: 3, dur: 0.95, cancel: 0.62, finisher: true, armor: true, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.25), L_ROOT, A_OVERHEAD)], [0.22, merge(torso(0, -0.3), L_ROOT, A_OVERHEAD)], [0.34, merge(torso(0, 0.9), L_SQUAT, A_HAMMER_DOWN)], [0.95, B1]],
  motion: [[0.18, 0.34, 6]], approach: 2.0, rate: 24, hop: [0.1, 0.34, 0.5],
  hits: [{ t: 0.34, range: 3.6, arc: 180, radial: true, dmg: 20, kb: 9, up: 7, react: 'launch', stop: 0.14, shake: 0.8, sfx: 'huge', vfx: 'quake' }],
  flash: 0.34,
});

// ======================= RUSH CHAIN (→J): Chinh Phục — shoulder, seize, stomp =======================
add({
  id: 'b_vai', name: 'Chinh Phục · Thiết Kiên', vi: 'Húc vai lao tới', style: 1, dur: 0.6, cancel: 0.36, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.5), L_CROUCH, A_SHOULDER)], [0.3, merge(torso(0.7, 0.75), L_DRIVE, A_SHOULDER)], [0.6, B1]],
  dash: [{ t0: 0.08, t1: 0.3, extra: 0.6, max: 8, dmg: 14, react: 'knock', kb: 7, up: 3 }],
  rate: 22,
});
add({
  id: 'b_bat', name: 'Chinh Phục · Bắt Ném', vi: 'Túm cổ, nhấc bổng rồi quật xuống', style: 2, dur: 1.25, cancel: 1.0, martial: true, armor: true, special: 'grab', dodgeCancel: 1.0,
  keys: [[0, merge(torso(0, 0.4), L_DRIVE, A_GRAB_REACH)], [0.16, merge(torso(0, 0.3), L_DRIVE, A_GRAB_REACH)], [0.42, merge(torso(0, -0.3), L_ROOT, A_LIFT)], [0.72, merge(torso(0, 0.95), L_SQUAT, A_HAMMER_DOWN)], [1.25, B1]],
  motion: [[0, 0.16, 4]], approach: 1.6, rate: 22,
});
add({
  id: 'b_dam', name: 'Chinh Phục · Địa Trấn Cước', vi: 'Giậm chân — sóng chấn lan toả', style: 2, dur: 0.72, cancel: 0.46, martial: true, armor: true, limbs: ['FR'],
  keys: [[0, merge(torso(0, -0.1), L_STOMP_RAISE, A_GUARD)], [0.2, merge(torso(0, -0.15), L_STOMP_RAISE, A_GUARD)], [0.28, merge(torso(0, 0.4), L_STOMP_DOWN, A_CRUSH)], [0.72, B1]],
  rate: 24,
  hits: [{ t: 0.28, range: 4.2, arc: 180, radial: true, dmg: 14, kb: 6, up: 6, react: 'launch', stop: 0.1, shake: 0.7, sfx: 'huge', vfx: 'stomp' }],
});
add({
  id: 'b_lariat', name: 'Chinh Phục · Vòng Xoáy Tinh Hà', vi: 'Xoay người quét tay — hút rồi quật', style: 3, dur: 0.9, cancel: 0.6, finisher: true, armor: true, martial: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(1.2, 0.2), L_ROOT, A_BACKHAND_PREP)], [0.2, merge(torso(1.2, 0.25), L_ROOT, A_LARIAT)], [0.5, merge(torso(-1.2, 0.3), L_WIDE, A_LARIAT)], [0.9, B1]],
  spin: [0.2, 0.55, 1], motion: [[0.2, 0.5, 3.5]], rate: 22,
  hits: [
    { t: 0.3, range: 3.4, arc: 180, radial: true, dmg: 8, kb: -3, react: 'light', stop: 0.05, vfx: 'pullSpin' },
    { t: 0.48, range: 3.4, arc: 180, radial: true, dmg: 16, kb: 10, up: 4, react: 'knock', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'massPunch' },
  ],
});

// ======================= SIDE CHAIN (↔J) =======================
add({
  id: 'b_quet', name: 'Tinh Áp · Hoành Tảo', vi: 'Quật ngang cả cánh tay', style: 1, dur: 0.54, cancel: 0.3, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.2), L_ROOT, A_BACKHAND_PREP)], [0.17, merge(torso(-1.0, 0.3), L_DRIVE_R, A_BACKHAND)], [0.54, B1]],
  strafe: [0, 0.2, 4], motion: [[0, 0.18, 3]], approach: 1.8, rate: 24,
  hits: [{ t: 0.17, range: 3.0, arc: 130, dmg: 11, kb: 4.5, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'massPunch', fx: { roll: 0.05, a0: 120, a1: -110, r: 2.3, col: GRAV } }],
});
add({
  id: 'b_goi', name: 'Tinh Áp · Thiết Tất', vi: 'Lên gối nghiền thân', style: 1, dur: 0.5, cancel: 0.28, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0, 0.2), L_ROOT, A_PULL_IN)], [0.16, merge(torso(0, 0.55), L_STOMP_RAISE, A_PULL_IN)], [0.5, B1]],
  motion: [[0, 0.16, 5]], approach: 1.5, rate: 26,
  hits: [{ t: 0.16, range: 2.4, arc: 80, dmg: 12, kb: 2, up: 5, react: 'launch', stop: 0.08, sfx: 'heavy', vfx: 'massPunch' }],
});
add({
  id: 'b_song', name: 'Tinh Áp · Song Chùy Hạ', vi: 'Hai nắm đấm giáng từ trên cao', style: 2, dur: 0.72, cancel: 0.45, martial: true, armor: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.3), L_ROOT, A_OVERHEAD)], [0.26, merge(torso(0, 0.85), L_DRIVE, A_HAMMER_DOWN)], [0.72, B1]],
  motion: [[0.08, 0.26, 5]], approach: 1.9, rate: 24, hop: [0.04, 0.26, 0.35],
  hits: [{ t: 0.26, range: 3.0, arc: 90, dmg: 17, kb: 6, up: -2, react: 'slam', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'quake' }],
});

// ======================= AIR (Space → J) =======================
add({
  id: 'b_air1', name: 'Không Trọng · Phách Quyền', vi: 'Đấm ngang trên không', style: 1, dur: 0.44, cancel: 0.26, air: true, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.1), L_AIR, A_CHAMBER_R)], [0.13, merge(torso(-0.8, 0.3), L_AIR, A_STRAIGHT_R)], [0.44, merge(B1, L_AIR)]],
  hits: [{ t: 0.13, range: 2.7, arc: 90, dmg: 10, kb: 4, up: 2, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'massPunch' }], rate: 26,
});
add({
  id: 'b_air2', name: 'Không Trọng · Tinh Vẫn Giáng', vi: 'Lao xuống như thiên thạch', style: 3, dur: 1.1, cancel: 0.85, air: true, special: 'dive', vy: [0.12, -26], big: true, martial: true, armor: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_OVERHEAD)], [0.12, merge(torso(0, 0.3), L_TUCK, A_OVERHEAD)], [0.26, merge(torso(0, 0.9), L_SQUAT, A_HAMMER_DOWN)], [1.1, B1]],
  rate: 24,
});

// ======================= ←J: Hấp Thu Động Năng (kinetic absorption) =======================
add({
  id: 'b_hapthu', name: 'Hấp Thu Động Năng', vi: 'Hứng đòn bằng thân thể — nuốt lực vào Tinh Hạch', style: 1, dur: 0.72, cancel: 0.55, martial: true, special: 'absorb', dodgeCancel: 0.4,
  keys: [[0, BT_ABSORB], [0.5, BT_ABSORB], [0.72, B1]], rate: 22,
});
add({
  id: 'b_phanluc', name: 'Phản Lực Tinh Hạch', vi: 'Trả lại toàn bộ động năng vừa nuốt', style: 3, dur: 0.62, cancel: 0.4, martial: true, armor: true, finisher: true, limbs: ['R'], cine: true, shot: 'b_phanluc',
  keys: [[0, merge(torso(0.9, 0.2), L_ROOT, A_CHAMBER_R)], [0.12, merge(torso(0.9, 0.2), L_ROOT, A_CHAMBER_R)], [0.22, merge(torso(-1.0, 0.45), L_DRIVE, A_STRAIGHT_R)], [0.62, B1]],
  motion: [[0.1, 0.24, 7]], approach: 1.9, rate: 26,
  hits: [{ t: 0.22, range: 3.2, arc: 90, dmg: 22, kb: 12, up: 4, react: 'knock', stop: 0.15, shake: 0.9, sfx: 'huge', vfx: 'coreBurst' }],
  flash: 0.22,
});

// ======================= SKILLS (K) — gravity =======================
add({
  id: 'b_danluc', name: 'Dẫn Lực', vi: 'Nắm trọng trường kéo địch vào tầm rồi quật', style: 2, dur: 0.95, cancel: 0.7, skill: true, cd: 7, martial: true, special: 'pull', limbs: ['R'],
  keys: [[0, merge(torso(0.2, 0.1), L_ROOT, A_PALM_OUT)], [0.3, merge(torso(0.3, 0.1), L_ROOT, A_PULL_IN)], [0.5, merge(torso(0.9, 0.2), L_ROOT, A_BACKHAND_PREP)], [0.6, merge(torso(-1.0, 0.35), L_DRIVE, A_BACKHAND)], [0.95, B1]],
  rate: 24,
  hits: [{ t: 0.6, range: 3.2, arc: 120, dmg: 16, kb: 8, up: 5, react: 'launch', stop: 0.1, shake: 0.5, sfx: 'huge', vfx: 'massPunch' }],
});
add({
  id: 'b_xungap', name: 'Xung Áp', vi: 'Sóng đẩy trọng lực — văng mọi thứ ra xa', style: 2, dur: 0.78, cancel: 0.5, skill: true, cd: 6, martial: true, special: 'push', armor: true, limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.15), L_ROOT, A_CRUSH)], [0.22, merge(torso(0, -0.2), L_ROOT, A_CRUSH)], [0.3, merge(torso(0, 0.5), L_DRIVE, { armR: [-1.6, 0.3, -0.5], elbowR: [-0.05, 0, 0], handR: [-1.2, 0, 0], armL: [-1.6, -0.3, 0.5], elbowL: [-0.05, 0, 0], handL: [-1.2, 0, 0] })], [0.78, B1]],
  rate: 24,
  hits: [{ t: 0.3, range: 6.0, arc: 70, dmg: 12, kb: 16, up: 5, react: 'knock', stop: 0.08, shake: 0.6, sfx: 'huge', vfx: 'push' }],
});
add({
  id: 'b_trongtruong', name: 'Trọng Trường', vi: 'Giếng trọng lực: hút, làm chậm và nghiền', style: 2, dur: 0.86, cancel: 0.55, skill: true, cd: 12, special: 'well', martial: true,
  keys: [[0, merge(torso(0, -0.1), L_ROOT, A_LIFT)], [0.3, merge(torso(0, 0.2), L_ROOT, A_PALM_OUT)], [0.86, B1]], rate: 20,
});
add({
  id: 'b_nentinh', name: 'Nén Tinh', vi: 'Lao vào, bóp nghẹt rồi đập xuống đất', style: 3, dur: 1.5, cancel: 1.25, skill: true, cd: 11, martial: true, armor: true, special: 'crush', dodgeCancel: 1.25,
  keys: [[0, merge(torso(0.3, 0.6), L_CROUCH, A_GRAB_REACH)], [0.22, merge(torso(0, 0.3), L_DRIVE, A_GRAB_REACH)], [0.5, merge(torso(0, -0.2), L_ROOT, A_CRUSH)], [0.9, merge(torso(0, -0.3), L_ROOT, A_LIFT)], [1.1, merge(torso(0, 0.9), L_SQUAT, A_HAMMER_DOWN)], [1.5, B1]],
  dash: [{ t0: 0.04, t1: 0.22, extra: 0.4, max: 9, dmg: 0, react: 'light', kb: 0 }], rate: 22,
});
add({
  id: 'b_tinhvan', name: 'Tinh Vẫn', vi: 'Giáng xuống — trọng trường hút địch vào tâm va chạm', style: 3, dur: 1.2, cancel: 0.9, skill: true, cd: 9, air: true, special: 'dive', vy: [0.1, -28], big: true, martial: true, armor: true,
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_OVERHEAD)], [0.1, merge(torso(0, 0.4), L_TUCK, A_OVERHEAD)], [0.24, merge(torso(0, 0.9), L_SQUAT, A_HAMMER_DOWN)], [1.2, B1]], rate: 24,
});
add({
  id: 'b_tinhhach', name: 'Tinh Hạch Nén', vi: 'Nén năng lượng thành một cú đấm xuyên không gian', style: 3, dur: 1.15, cancel: 0.85, skill: true, cd: 14, martial: true, armor: true, special: 'coreBeam', cine: true, shot: 'b_tinhhach', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_SQUAT, A_CHAMBER_R)], [0.4, merge(torso(1.1, 0.15), L_SQUAT, A_CHAMBER_R)], [0.52, merge(torso(-1.0, 0.5), L_DRIVE, A_STRAIGHT_R)], [1.15, B1]],
  rate: 24, flash: 0.52, slowmo: [0.5, 0.45, 0.35],
});
add({
  id: 'b_vancan', name: 'Vạn Cân Quyền', vi: 'Cú đấm nặng vạn cân — phá tan mọi phòng ngự', style: 3, dur: 1.0, cancel: 0.7, armor: true, martial: true, finisher: true, limbs: ['R'],
  keys: [[0, BT_CHARGE], [0.2, merge(torso(1.2, 0.2), L_SQUAT, A_CHAMBER_R)], [0.34, merge(torso(-1.1, 0.5), L_DRIVE, A_STRAIGHT_R)], [1.0, B1]],
  motion: [[0.2, 0.36, 9]], approach: 2.0, rate: 26,
  hits: [{ t: 0.34, range: 3.4, arc: 90, dmg: 28, kb: 14, up: 5, react: 'knock', stop: 0.18, shake: 1.0, sfx: 'huge', vfx: 'coreBurst' }],
  flash: 0.34, ring: 0.34,
});

export const B_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['b_quyen1', 'b_quyen2', 'b_quyen3', 'b_quyen4'],
  rush: ['b_vai', 'b_bat', 'b_dam', 'b_lariat'],
  side: ['b_quet', 'b_goi', 'b_song', 'b_song'],
  air: ['b_air1', 'b_air2', 'b_air2', 'b_air2'],
};
export const B_HUD_SKILLS = [
  { id: 'b_danluc', key: 'K' }, { id: 'b_xungap', key: '→K' }, { id: 'b_trongtruong', key: '←K' },
  { id: 'b_nentinh', key: 'Lướt+K' }, { id: 'b_tinhvan', key: 'Không+K' }, { id: 'b_tinhhach', key: 'Giữ K' },
];
export const B_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Tinh Hà Quyền (J)', items: B_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chinh Phục · Húc, Bắt, Giậm (→ + J)', items: B_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Tinh Áp (↔ + J)', items: B_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không Trọng (Space → J)', items: B_CHAINS.air.slice(0, 2).map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Hấp Thu Động Năng', items: [{ input: '← J (hứng đòn)', id: 'b_hapthu' }, { input: 'Sau khi hấp thu → J', id: 'b_phanluc' }, { input: 'Giữ J rồi thả', id: 'b_vancan' }] },
  { group: 'Thao Túng Trọng Lực (K)', items: B_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
