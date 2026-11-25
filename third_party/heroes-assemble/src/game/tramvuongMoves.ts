import { add } from './moves';
import { merge, torso, L_STAND, L_CROUCH, L_TUCK, L_AIR, L_WIDE, L_KICKBACK } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  TRẢM VƯƠNG — Quỷ Vương Đoạn Vật. Predator biomechanics: weight always forward, shoulders low,
//  chin down; punches and kicks are short and clean, the *empty hand* is what kills.
//  A sweep of a bare hand costs almost no motion — the cut itself is never drawn, only its result.
// ============================================================================================

const L_PROWL: Pose = { thighL: [-0.62, 0.05, 0.14], kneeL: [0.85, 0, 0], footL: [-0.3, 0, -0.1], thighR: [0.34, -0.05, -0.16], kneeR: [0.42, 0, 0], footR: [-0.5, 0, 0.1], P: [0, -0.12, 0.05] };
const L_PROWL_R: Pose = { thighR: [-0.62, -0.05, -0.14], kneeR: [0.85, 0, 0], footR: [-0.3, 0, 0.1], thighL: [0.34, 0.05, 0.16], kneeL: [0.42, 0, 0], footL: [-0.5, 0, -0.1], P: [0, -0.12, 0.05] };
const L_DRIVE: Pose = { thighL: [-1.05, 0.05, 0.16], kneeL: [1.15, 0, 0], footL: [-0.1, 0, -0.12], thighR: [0.6, -0.05, -0.14], kneeR: [0.2, 0, 0], footR: [-0.75, 0, 0.12], P: [0, -0.22, 0.14] };
const L_SPIN: Pose = { thighL: [-0.4, 0, 0.35], kneeL: [0.7, 0, 0], footL: [-0.3, 0, -0.3], thighR: [-0.4, 0, -0.35], kneeR: [0.7, 0, 0], footR: [-0.3, 0, 0.3], P: [0, -0.16, 0] };
const L_HEEL: Pose = { thighR: [-1.65, -0.15, -0.2], kneeR: [0.2, 0, 0], footR: [0.7, 0, 0], thighL: [-0.4, 0.05, 0.2], kneeL: [0.7, 0, 0], footL: [-0.2, 0, 0], P: [0, -0.1, 0] };
const L_KNEE: Pose = { thighR: [-2.0, -0.05, -0.1], kneeR: [1.7, 0, 0], footR: [0.4, 0, 0], thighL: [-0.1, 0.05, 0.15], kneeL: [0.25, 0, 0], footL: [-0.1, 0, 0], P: [0, 0, 0] };
const L_SWEEPK: Pose = { thighR: [-0.9, -0.1, -0.9], kneeR: [0.2, 0, 0], footR: [0.4, 0, 0], thighL: [-1.1, 0.05, 0.25], kneeL: [1.6, 0, 0], footL: [-0.7, 0, 0], P: [0, -0.4, 0] };

const A_GUARD: Pose = { armR: [-0.95, 0.35, -0.4], elbowR: [-1.5, 0, 0], handR: [0.2, 0, 0], armL: [-0.55, -0.3, 0.45], elbowL: [-1.3, 0, 0], handL: [0.2, 0, 0] };
const A_HANG: Pose = { armR: [-0.1, 0.1, -0.35], elbowR: [-0.5, 0, 0], handR: [0.3, 0, 0], armL: [-0.2, -0.1, 0.4], elbowL: [-0.6, 0, 0], handL: [0.3, 0, 0] };
const A_JAB: Pose = { armR: [-1.52, 0.1, -0.05], elbowR: [-0.05, 0, 0], handR: [0.2, 0, 0], armL: [-0.7, -0.3, 0.4], elbowL: [-1.5, 0, 0] };
const A_CHAMBER_R: Pose = { armR: [0.5, 0.3, -0.4], elbowR: [-2.1, 0, 0], handR: [0.3, 0, 0], armL: [-1.1, -0.3, 0.4], elbowL: [-1.2, 0, 0] };
const A_ELBOW: Pose = { armR: [-1.0, 1.3, -0.1], elbowR: [-2.3, 0, 0], handR: [0.2, 0, 0], armL: [-0.6, -0.3, 0.4], elbowL: [-1.3, 0, 0] };
const A_ELBOW_PREP: Pose = { armR: [-0.4, -0.9, -0.5], elbowR: [-0.8, 0, 0], handR: [0, 0, 0], armL: [-0.6, -0.3, 0.4], elbowL: [-1.3, 0, 0] };
const A_SWIPE_PREP: Pose = { armR: [-1.1, 1.2, -0.2], elbowR: [-0.6, 0, 0], handR: [-0.2, 0, 0], armL: [-0.5, -0.3, 0.45], elbowL: [-1.3, 0, 0] };
const A_SWIPE: Pose = { armR: [-1.45, -1.25, -0.15], elbowR: [-0.08, 0, 0], handR: [0.1, 0, 0], armL: [-0.3, -0.2, 0.5], elbowL: [-1.1, 0, 0] };
const A_SWIPE_HI: Pose = { armR: [-2.7, -0.4, -0.2], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-0.3, -0.2, 0.5], elbowL: [-1.1, 0, 0] };
const A_SWIPE_LO: Pose = { armR: [-0.3, -0.5, -0.3], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-0.5, -0.2, 0.5], elbowL: [-1.1, 0, 0] };
const A_CROSS_UP: Pose = { armR: [-2.5, 0.9, -0.2], elbowR: [-0.3, 0, 0], handR: [0.1, 0, 0], armL: [-2.5, -0.9, 0.2], elbowL: [-0.3, 0, 0], handL: [0.1, 0, 0] };
const A_CROSS_X: Pose = { armR: [-1.2, -1.0, 0.3], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-1.2, 1.0, -0.3], elbowL: [-0.1, 0, 0], handL: [0.1, 0, 0] };
const A_FLAME: Pose = { armR: [-1.5, 0.15, -0.15], elbowR: [-0.15, 0, 0], handR: [-1.2, 0, 0], armL: [-0.9, -0.4, 0.5], elbowL: [-1.2, 0, 0] };
const A_FLAME_PREP: Pose = { armR: [-0.5, 0.4, -0.5], elbowR: [-1.9, 0, 0], handR: [-0.8, 0, 0], armL: [-0.9, -0.4, 0.5], elbowL: [-1.2, 0, 0] };
const A_SEAL: Pose = { armR: [-1.0, 0.8, -0.1], elbowR: [-1.7, 0, 0], handR: [-0.2, 0, 0.3], armL: [-1.0, -0.8, 0.1], elbowL: [-1.7, 0, 0], handL: [-0.2, 0, -0.3] };
const A_WIDE: Pose = { armR: [-0.3, 0.1, -1.35], elbowR: [-0.15, 0, 0], handR: [0.4, 0, 0], armL: [-0.3, -0.1, 1.35], elbowL: [-0.15, 0, 0], handL: [0.4, 0, 0] };
const A_SLAM: Pose = { armR: [-0.7, 0.2, -0.3], elbowR: [-0.3, 0, 0], handR: [-1.2, 0, 0], armL: [-0.7, -0.2, 0.3], elbowL: [-0.3, 0, 0], handL: [-1.2, 0, 0] };

export const TVST: Record<number, Pose> = {
  0: merge(torso(0.0, 0.1), L_STAND, A_HANG, { head: [0.12, 0, -0.08] }),
  1: merge(torso(-0.2, 0.2), L_PROWL, A_GUARD, { head: [0.14, 0, -0.06] }),
  2: merge(torso(-0.25, 0.22), L_PROWL, A_GUARD, { head: [0.14, 0, -0.06] }),
  3: merge(torso(0, 0.28), L_DRIVE, A_WIDE, { head: [0.16, 0, 0] }),
};
const V1 = TVST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Prowl: long low strides, the torso counter-twisting like a stalking cat; hands loose and ready, chin tucked. */
export function tramvuongLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.46 + speed01 * 0.55, lean = 0.16 + speed01 * 0.5;
  pj('hips', 0.06 * speed01, s * 0.18, s * 0.08);
  pj('spine', lean * 0.55, -s * 0.18, -s * 0.05); pj('chest', lean * 0.5, -s * 0.24, 0);
  pj('neck', -lean * 0.3 + 0.12, 0, 0); pj('head', -lean * 0.4 + 0.1, 0, 0);
  pj('thighL', -s * amp - 0.12, 0, 0.16); pj('kneeL', 0.32 + Math.max(0, c) * (0.65 + speed01 * 1.0), 0, 0); pj('footL', -0.15 + s * 0.2, 0, -0.14);
  pj('thighR', s * amp - 0.12, 0, -0.16); pj('kneeR', 0.32 + Math.max(0, -c) * (0.65 + speed01 * 1.0), 0, 0); pj('footR', -0.15 - s * 0.2, 0, 0.14);
  pj('armL', -0.5 + s * (0.55 + speed01 * 0.4), -0.2, 0.4); pj('elbowL', -1.0 - Math.max(0, -s) * 0.5, 0, 0); pj('handL', 0.2, 0, 0);
  pj('armR', -0.5 - s * (0.55 + speed01 * 0.4), 0.2, -0.4); pj('elbowR', -1.0 - Math.max(0, s) * 0.5, 0, 0); pj('handR', 0.2, 0, 0);
  pj('P', 0, -0.17 - speed01 * 0.1 + Math.abs(c) * 0.06, 0);
  return { ...(OUT as Pose) };
}
export const TV_CHARGE: Pose = merge(torso(0.5, 0.25), L_DRIVE, A_FLAME_PREP, { head: [0.1, 0, 0] });
export const TV_RIPOSTE: Pose = merge(torso(0.3, 0.05), L_PROWL, { armR: [-1.0, 0.9, -0.2], elbowR: [-1.0, 0, 0], handR: [0, 0, 0], armL: [-0.4, -0.3, 0.45], elbowL: [-1.3, 0, 0] });

const RED = 0xff3b22, EMB = 0xffa24a, WH = 0xffffff;

// ======================= BASE CHAIN (J): Quyền Cước Đoạn — brawling, then one bare-handed cut =======================
add({
  id: 'tv_quyen1', name: 'Đấm Dò', vi: 'Thẳng quyền ngắn — đo khoảng cách', style: 1, dur: 0.36, cancel: 0.18, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.6, 0.15), L_PROWL, A_CHAMBER_R)], [0.09, merge(torso(-0.8, 0.35), L_DRIVE, A_JAB)], [0.36, V1]],
  motion: [[0.01, 0.1, 5.4]], approach: 2.0, rate: 26,
  hits: [{ t: 0.09, range: 2.8, arc: 70, dmg: 6, kb: 2.5, react: 'light', stop: 0.04, vfx: 'punch', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 1.8, col: RED, y: 1.3 } }],
});
add({
  id: 'tv_quyen2', name: 'Cước Xoay Gót', vi: 'Xoay người đá gót — mở thế', style: 1, dur: 0.48, cancel: 0.26, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(1.1, 0.1), L_SPIN, A_GUARD)], [0.16, merge(torso(-1.0, 0.3), L_HEEL, A_GUARD)], [0.48, V1]],
  spin: [0.02, 0.17, -1], motion: [[0.02, 0.17, 4.4]], approach: 1.8, rate: 26,
  hits: [{ t: 0.16, range: 3.0, arc: 100, dmg: 8, kb: 4, react: 'heavy', stop: 0.06, sfx: 'heavy', vfx: 'kick' }],
});
add({
  id: 'tv_quyen3', name: 'Chỏ Nghiền', vi: 'Bước áp sát, khuỷu tay đập thẳng mặt', style: 2, dur: 0.5, cancel: 0.28, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(-0.9, 0.2), L_PROWL, A_ELBOW_PREP)], [0.14, merge(torso(1.0, 0.45), L_DRIVE, A_ELBOW)], [0.5, V1]],
  motion: [[0.02, 0.15, 6]], approach: 2.0, rate: 26,
  hits: [{ t: 0.14, range: 2.6, arc: 80, dmg: 10, kb: 4.5, react: 'heavy', stop: 0.08, sfx: 'heavy', vfx: 'punch' }],
});
add({
  id: 'tv_quyen4', name: 'Nhất Ý Trảm', vi: 'Một cái vung tay trần — đường cắt không thấy được', style: 3, dur: 0.78, cancel: 0.5, finisher: true, martial: true, special: 'cutline', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_PROWL, A_SWIPE_PREP)], [0.2, merge(torso(-1.1, 0.35), L_DRIVE, A_SWIPE)], [0.78, V1]],
  motion: [[0.08, 0.22, 5]], approach: 2.0, rate: 24,
  hits: [{ t: 0.2, range: 4.2, arc: 80, dmg: 17, kb: 6, up: 2, react: 'knock', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'cutH' }],
  flash: 0.2,
});

// ======================= RUSH CHAIN (→J): Áp Sát — pressure =======================
add({
  id: 'tv_ap1', name: 'Áp Bước', vi: 'Lao thẳng vào, vai và chỏ đẩy lùi', style: 1, dur: 0.5, cancel: 0.3, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(0.4, 0.5), L_PROWL, A_ELBOW_PREP)], [0.2, merge(torso(0.8, 0.7), L_DRIVE, A_ELBOW)], [0.5, V1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 0.9, max: 8.5, dmg: 10, react: 'knock', kb: 5, up: 1 }], rate: 24,
});
add({
  id: 'tv_ap2', name: 'Gối Phá Hông', vi: 'Túm vai kéo xuống, đầu gối nâng bổng', style: 2, dur: 0.54, cancel: 0.3, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0, 0.4), L_PROWL, { armR: [-1.2, 0.4, -0.2], elbowR: [-0.3, 0, 0], armL: [-1.2, -0.4, 0.2], elbowL: [-0.3, 0, 0] })], [0.17, merge(torso(0, 0.55), L_KNEE, { armR: [-0.5, 0.4, -0.4], elbowR: [-1.8, 0, 0], armL: [-0.5, -0.4, 0.4], elbowL: [-1.8, 0, 0] })], [0.54, V1]],
  motion: [[0, 0.17, 5.5]], approach: 1.7, rate: 26,
  hits: [{ t: 0.17, range: 2.5, arc: 80, dmg: 12, kb: 2, up: 7, react: 'launch', stop: 0.09, sfx: 'heavy', vfx: 'kick' }],
});
add({
  id: 'tv_ap3', name: 'Xoay Trảm', vi: 'Hai vòng xoay — mỗi vòng để lại một đường cắt', style: 2, dur: 0.72, cancel: 0.44, martial: true, special: 'cutline', limbs: ['R', 'L'],
  keys: [[0, merge(torso(1.2, 0.15), L_SPIN, A_WIDE)], [0.3, merge(torso(-1.2, 0.2), L_SPIN, A_WIDE)], [0.72, V1]],
  spin: [0.03, 0.42, -1], motion: [[0, 0.4, 3.4]], approach: 1.6, rate: 24,
  hits: [
    { t: 0.17, range: 3.4, arc: 180, radial: true, dmg: 7, kb: 2, react: 'light', stop: 0.05, vfx: 'cutSpin' },
    { t: 0.36, range: 3.6, arc: 180, radial: true, dmg: 10, kb: 6, react: 'heavy', stop: 0.08, sfx: 'heavy', vfx: 'cutSpin' },
  ],
});
add({
  id: 'tv_ap4', name: 'Thập Tự Đoạn', vi: 'Hai tay bắt chéo — một nhát ngang, một nhát dọc', style: 3, dur: 0.9, cancel: 0.6, finisher: true, martial: true, special: 'cutline', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.1), L_PROWL, A_CROSS_UP)], [0.26, merge(torso(0, 0.55), L_DRIVE, A_CROSS_X)], [0.9, V1]],
  motion: [[0.1, 0.28, 6]], approach: 2.0, rate: 22,
  hits: [
    { t: 0.26, range: 4.0, arc: 90, dmg: 11, kb: 4, react: 'heavy', stop: 0.08, vfx: 'cutH' },
    { t: 0.34, range: 4.0, arc: 90, dmg: 14, kb: 8, up: 4, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'cutV' },
  ],
  flash: 0.34,
});

// ======================= SIDE CHAIN (↔J) =======================
add({
  id: 'tv_ben1', name: 'Vung Tay', vi: 'Gạt tay ngang — tầm cắt xa hơn tầm tay', style: 1, dur: 0.44, cancel: 0.24, martial: true, special: 'cutline', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_PROWL, A_SWIPE_PREP)], [0.14, merge(torso(-1.0, 0.25), L_PROWL_R, A_SWIPE)], [0.44, V1]],
  strafe: [0, 0.18, 4], motion: [[0, 0.16, 3]], approach: 1.6, rate: 26,
  hits: [{ t: 0.14, range: 4.6, arc: 90, dmg: 8, kb: 3.5, react: 'heavy', stop: 0.05, vfx: 'cutH' }],
});
add({
  id: 'tv_ben2', name: 'Cước Quét Gối', vi: 'Quét chân thấp — gạt ngã', style: 1, dur: 0.5, cancel: 0.3, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.6, 0.15), L_PROWL, A_GUARD)], [0.16, merge(torso(-1.0, 0.4), L_SWEEPK, A_GUARD)], [0.5, V1]],
  spin: [0.02, 0.2, -1], motion: [[0.02, 0.17, 3.6]], approach: 1.5, rate: 24,
  hits: [{ t: 0.16, range: 3.0, arc: 120, dmg: 7, kb: 4, up: -2, react: 'slam', stop: 0.06, vfx: 'kick' }],
});
add({
  id: 'tv_ben3', name: 'Hỏa Quyền', vi: 'Nắm đấm bốc lửa — nhiệt cắt vào da thịt', style: 2, dur: 0.6, cancel: 0.36, martial: true, special: 'fire', limbs: ['R'],
  keys: [[0, merge(torso(0.7, 0.15), L_PROWL, A_CHAMBER_R)], [0.18, merge(torso(-1.0, 0.5), L_DRIVE, A_JAB)], [0.6, V1]],
  motion: [[0.04, 0.2, 5.4]], approach: 1.9, rate: 24,
  hits: [{ t: 0.18, range: 3.0, arc: 80, dmg: 13, kb: 5, up: 2, react: 'heavy', stop: 0.09, sfx: 'heavy', vfx: 'fire' }],
});

// ======================= AIR =======================
add({
  id: 'tv_air1', name: 'Cước Rơi Chéo', vi: 'Đá chéo từ trên xuống', style: 1, dur: 0.42, cancel: 0.24, air: true, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.3, 0.1), L_AIR, A_GUARD)], [0.13, merge(torso(-0.5, 0.4), { ...L_KICKBACK, thighR: [-1.4, -0.1, -0.1], kneeR: [0.3, 0, 0] }, A_GUARD)], [0.42, merge(V1, L_AIR)]],
  hits: [{ t: 0.13, range: 2.9, arc: 90, dmg: 9, kb: 3.5, up: 1, react: 'heavy', stop: 0.05, vfx: 'kick' }], rate: 26,
});
add({
  id: 'tv_air2', name: 'Hạ Đoạn', vi: 'Lao xuống — mặt đất bị xẻ thành một khe dài', style: 3, dur: 1.1, cancel: 0.84, air: true, skill: true, cd: 8, special: 'dive', vy: [0.12, -26], big: true, martial: true, armor: true, limbs: ['R', 'FR'],
  keys: [[0, merge(torso(0, -0.2), L_TUCK, A_CROSS_UP)], [0.12, merge(torso(0, 0.5), L_TUCK, A_SWIPE_HI)], [0.26, merge(torso(0, 0.9), L_CROUCH, A_SWIPE_LO)], [1.1, V1]], rate: 24,
});

// ======================= DEFENCE =======================
add({
  id: 'tv_phan', name: 'Phản Trảm', vi: 'Cắt đứt đòn tới — đòn trả đánh ngay vào kẻ ra tay', style: 1, dur: 0.66, cancel: 0.5, martial: true, special: 'riposte', dodgeCancel: 0.36,
  keys: [[0, TV_RIPOSTE], [0.4, TV_RIPOSTE], [0.66, V1]], rate: 24,
});
add({
  id: 'tv_truy', name: 'Truy Sát', vi: 'Áp thẳng vào kẻ vừa bị cắt đòn — nhát cắt trừng phạt', style: 3, dur: 0.66, cancel: 0.42, martial: true, armor: true, finisher: true, special: 'cutline', limbs: ['R'], cine: true, shot: 'tv_truy',
  keys: [[0, merge(torso(1.0, 0.2), L_PROWL, A_SWIPE_PREP)], [0.18, merge(torso(-1.1, 0.5), L_DRIVE, A_SWIPE)], [0.66, V1]],
  motion: [[0.04, 0.2, 9]], approach: 2.4, rate: 26,
  hits: [{ t: 0.2, range: 4.2, arc: 90, dmg: 21, kb: 9, up: 3, react: 'knock', stop: 0.15, shake: 0.8, sfx: 'huge', vfx: 'cutD' }],
  flash: 0.2,
});

// ======================= SKILLS (K) =======================
add({
  id: 'tv_tran', name: 'Trảm Tức', vi: 'Trừng phạt tức thời — gần thì mảnh và sâu, xa thì rộng và nông', style: 2, dur: 0.6, cancel: 0.36, skill: true, cd: 4, martial: true, special: 'snipe', limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.05), L_PROWL, A_SWIPE_PREP)], [0.16, merge(torso(-0.9, 0.3), L_PROWL_R, A_SWIPE)], [0.6, V1]], rate: 26,
});
add({
  id: 'tv_luoi', name: 'Lưới Trảm', vi: 'Nhiều đường cắt đan chéo quanh mục tiêu — thoát khỏi vùng hoặc nhảy qua tầng thấp', style: 3, dur: 1.1, cancel: 0.8, skill: true, cd: 10, martial: true, special: 'lattice', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0), L_PROWL, A_SEAL)], [0.3, merge(torso(0.3, 0.1), L_PROWL, A_SWIPE_HI)], [0.5, merge(torso(-0.4, 0.3), L_PROWL_R, A_SWIPE)], [1.1, V1]], rate: 22,
});
add({
  id: 'tv_phanthien', name: 'Phần Thiên Hỏa', vi: 'Quét một dải lửa nhiệt độ cao — để lại mặt đất cháy', style: 2, dur: 1.0, cancel: 0.7, skill: true, cd: 10, martial: true, special: 'flame', limbs: ['R'],
  keys: [[0, merge(torso(0.4, 0.1), L_DRIVE, A_FLAME_PREP)], [0.22, merge(torso(0.3, 0.2), L_DRIVE, A_FLAME)], [0.7, merge(torso(-0.5, 0.2), L_DRIVE, A_FLAME)], [1.0, V1]], rate: 20,
});
add({
  id: 'tv_san', name: 'Bộ Pháp Săn Mồi', vi: 'Lướt xuyên qua đối thủ, cắt chéo khi vượt qua', style: 2, dur: 0.64, cancel: 0.4, skill: true, cd: 7, martial: true, special: 'pounce', invuln: [0.04, 0.18], limbs: ['R'],
  keys: [[0, merge(torso(0.4, 0.5), L_PROWL, A_SWIPE_PREP)], [0.2, merge(torso(-1.0, 0.7), L_DRIVE, A_SWIPE)], [0.64, V1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 1.6, max: 11, dmg: 8, react: 'light', kb: 1 }], rate: 24,
});
add({
  id: 'tv_vantram', name: 'Vạn Trảm Khu Vực', vi: 'Giữ để tích — hàng chục đường cắt xé một vùng rộng', style: 3, dur: 1.5, cancel: 1.1, skill: true, cd: 15, martial: true, armor: true, special: 'barrage', cine: true, shot: 'tv_vantram', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, 0.1), L_DRIVE, A_CROSS_UP)], [0.5, merge(torso(0, 0.1), L_DRIVE, A_CROSS_UP)], [0.62, merge(torso(0.6, 0.5), L_DRIVE, A_CROSS_X)], [1.5, V1]], rate: 22, flash: 0.62, slowmo: [0.62, 0.5, 0.4],
});
add({
  id: 'tv_hoabao', name: 'Viêm Bạo', vi: 'Dồn nhiệt vào lòng bàn tay — nổ lửa diện rộng', style: 3, dur: 1.0, cancel: 0.7, finisher: true, martial: true, armor: true, special: 'fire', limbs: ['R'],
  keys: [[0, TV_CHARGE], [0.24, merge(torso(0.6, 0.3), L_DRIVE, A_FLAME_PREP)], [0.38, merge(torso(-0.6, 0.6), L_DRIVE, A_SLAM)], [1.0, V1]],
  motion: [[0.2, 0.4, 7]], approach: 2.0, rate: 24,
  hits: [{ t: 0.38, range: 4.4, arc: 180, radial: true, dmg: 24, kb: 10, up: 5, react: 'launch', stop: 0.15, shake: 0.9, sfx: 'huge', vfx: 'fireBurst' }],
  flash: 0.38, ring: 0.38,
});

export const TV_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['tv_quyen1', 'tv_quyen2', 'tv_quyen3', 'tv_quyen4'],
  rush: ['tv_ap1', 'tv_ap2', 'tv_ap3', 'tv_ap4'],
  side: ['tv_ben1', 'tv_ben2', 'tv_ben3', 'tv_ben3'],
  air: ['tv_air1', 'tv_air1', 'tv_air1', 'tv_air1'],
};
export const TV_COST: Record<string, number> = { tv_luoi: 20, tv_phanthien: 18, tv_vantram: 40, tv_hoabao: 25, tv_air2: 0, tv_tran: 0 };
export const TV_HUD_SKILLS = [
  { id: 'tv_tran', key: 'K' }, { id: 'tv_luoi', key: '→K' }, { id: 'tv_phanthien', key: '←K' },
  { id: 'tv_san', key: 'Lướt+K' }, { id: 'tv_air2', key: 'Không+K' }, { id: 'tv_vantram', key: 'Giữ K' },
];
export const TV_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Quyền Cước Đoạn (J)', items: TV_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Áp Sát (→ + J)', items: TV_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Vây Hãm (↔ + J)', items: TV_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J', id: 'tv_air1' }] },
  { group: 'Phản Trảm', items: [{ input: '← J (đúng nhịp)', id: 'tv_phan' }, { input: 'J sau khi cắt đòn', id: 'tv_truy' }, { input: 'Giữ J rồi thả', id: 'tv_hoabao' }] },
  { group: 'Đường Cắt & Lửa (K)', items: TV_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
