import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, L_STAND, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  QUAN VŨ — Võ Thánh. Motion language: weight is rooted, the spine stays upright, the chin is lifted.
//  He never hurries: the long dao is drawn back slowly (wind-up is readable), then released with total commitment.
//  Every swing has a wide radius and a hard stop — the blade, not the body, does the travelling.
//  The off hand is never animated here: it is solved by IK onto the shaft (see quanvu.ts), so both hands stay on the haft.
// ============================================================================================

const L_ROOT: Pose = { thighL: [-0.34, 0, 0.3], kneeL: [0.58, 0, 0], footL: [-0.22, 0, -0.3], thighR: [-0.1, 0, -0.3], kneeR: [0.38, 0, 0], footR: [-0.26, 0, 0.3], P: [0, -0.11, 0] };
const L_ROOT_R: Pose = { thighR: [-0.34, 0, -0.3], kneeR: [0.58, 0, 0], footR: [-0.22, 0, 0.3], thighL: [-0.1, 0, 0.3], kneeL: [0.38, 0, 0], footL: [-0.26, 0, -0.3], P: [0, -0.11, 0] };
const L_HORSE: Pose = { thighL: [-0.5, 0, 0.55], kneeL: [0.95, 0, 0], footL: [-0.45, 0, -0.55], thighR: [-0.5, 0, -0.55], kneeR: [0.95, 0, 0], footR: [-0.45, 0, 0.55], P: [0, -0.3, 0] };

const A_PLANT: Pose = { armR: [-0.2, 0.1, -0.3], elbowR: [-0.55, 0, 0], handR: [-0.5, 0, 0] };
const A_BEARD: Pose = { armL: [-1.0, -0.3, 0.25], elbowL: [-1.95, 0, 0], handL: [0, 0, 0] };
const A_GUARD: Pose = { armR: [-0.6, 0.25, -0.35], elbowR: [-0.7, 0, 0], handR: [0.9, 0, 0], armL: [-0.7, -0.3, 0.4], elbowL: [-1.0, 0, 0] };
const A_LOW: Pose = { armR: [-0.3, 0.35, -0.4], elbowR: [-0.45, 0, 0], handR: [1.2, 0, 0], armL: [-0.5, -0.3, 0.4], elbowL: [-1.0, 0, 0] };
const A_HIGH: Pose = { armR: [-2.65, 0.15, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.5, 0, 0] };
const A_BACK: Pose = { armR: [-0.6, 1.0, -0.5], elbowR: [-0.8, 0, 0], handR: [1.5, 0, 0], armL: [-0.8, 0.6, 0.2], elbowL: [-0.9, 0, 0] };
const A_THRUST_P: Pose = { armR: [-0.7, 0.5, -0.4], elbowR: [-1.5, 0, 0], handR: [0.6, 0, 0], armL: [-0.8, 0.2, 0.3], elbowL: [-1.2, 0, 0] };
const A_THRUST: Pose = { armR: [-1.5, 0.15, -0.1], elbowR: [-0.12, 0, 0], handR: [0.2, 0, 0], armL: [-1.3, -0.1, 0.2], elbowL: [-0.3, 0, 0] };
const A_OUTSPREAD: Pose = { armR: [-0.4, 0.2, -1.2], elbowR: [-0.2, 0, 0], handR: [0.5, 0, 0], armL: [-0.4, -0.2, 1.1], elbowL: [-0.3, 0, 0] };

export const GST: Record<number, Pose> = {
  0: merge(torso(0.0, 0.0), L_STAND, A_PLANT, A_BEARD, { head: [-0.08, 0, 0.04] }),
  1: merge(torso(-0.3, 0.06), L_ROOT, A_GUARD, { head: [-0.06, 0, 0] }),
  2: merge(torso(-0.3, 0.08), L_ROOT, A_GUARD, { head: [-0.06, 0, 0] }),
  3: merge(torso(-0.25, 0.12), L_HORSE, A_GUARD, { head: [-0.04, 0, 0] }),
};
const G1 = GST[1];

const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => { OUT[j] = [x, y, z]; };
/** Unhurried march: long level strides, almost no head bob, shoulders square — a general inspecting his ground. */
export function quanvuLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.4 + speed01 * 0.55, lean = 0.04 + speed01 * 0.34;
  pj('hips', 0.02 * speed01, s * 0.07, 0);
  pj('spine', lean * 0.5, -s * 0.1, 0); pj('chest', lean * 0.5, -s * 0.14, 0);
  pj('neck', -lean * 0.25, 0, 0); pj('head', -0.06 - lean * 0.3, 0, 0);
  pj('thighL', -s * amp - 0.05, 0, 0.12); pj('kneeL', 0.2 + Math.max(0, c) * (0.5 + speed01 * 0.8), 0, 0); pj('footL', -0.1 + s * 0.2, 0, -0.1);
  pj('thighR', s * amp - 0.05, 0, -0.12); pj('kneeR', 0.2 + Math.max(0, -c) * (0.5 + speed01 * 0.8), 0, 0); pj('footR', -0.1 - s * 0.2, 0, 0.1);
  pj('armR', -0.5 + s * 0.1, 0.2, -0.32); pj('elbowR', -0.75, 0, 0); pj('handR', 0.8, 0, 0);
  pj('armL', -0.6, -0.2, 0.3); pj('elbowL', -0.9, 0, 0); pj('handL', 0.2, 0, 0);
  pj('P', 0, -0.07 - speed01 * 0.06 + Math.abs(c) * 0.025, 0);
  return { ...(OUT as Pose) };
}
export const GY_CHARGE: Pose = merge(torso(0.6, 0.1), L_HORSE, A_BACK, { head: [-0.05, -0.2, 0] });
export const GY_PARRY: Pose = merge(torso(-0.2, 0.0), L_ROOT, { armR: [-0.9, 0.4, -0.2], elbowR: [-1.1, 0, 0], handR: [0.2, 0, 0], armL: [-0.9, -0.2, 0.3], elbowL: [-1.1, 0, 0] });
export const GY_DODGE_BACK: Pose = merge(torso(0, -0.2), L_KICKBACK, A_GUARD);
export const GY_DODGE_FWD: Pose = merge(torso(0, 0.55), L_CROUCH, A_LOW);

const JADE = 0x39ffb8, WHITE = 0xe6fff4, DEEP = 0x0fb27a, GOLD = 0xffe08a;
const gs = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef =>
  slash({ style: 1, hand: 'R', end: G1, col: JADE, r: 4.4, ...o, extra: { approach: 3.6, rate: 17, ...(o.extra || {}) } } as SlashOpts);
const PI2 = Math.PI / 2;

// ======================= BASE CHAIN: heavy, committed, wide =======================
add(gs({ id: 'gy_hoanh', name: 'Hoành Đao Quét Ngang', vi: 'Quét Ngang Thiên Quân', roll: 0.04, a0: -145, a1: 95, t: 0.24, dur: 0.66, cancel: 0.42,
  body0: merge(torso(-1.0, 0.0), L_HORSE, A_BACK), body1: merge(torso(0.95, 0.25), L_WIDE, A_GUARD), dmg: 12, kb: 5.5, react: 'heavy', sfx: 'heavy', stop: 0.08, shake: 0.4, range: 5.2, arc: 150,
  extra: { special: 'qvslash' } }));
add(gs({ id: 'gy_nghich', name: 'Nghịch Long Thăng Thiên', vi: 'Đao Hất Ngược, Hất Tung Địch', roll: 0.85, a0: -125, a1: 95, t: 0.22, dur: 0.6, cancel: 0.4,
  body0: merge(torso(0.8, -0.1), L_CROUCH, A_LOW), body1: merge(torso(-0.7, 0.2), L_LUNGE, A_HIGH), dmg: 12, kb: 2, up: 7, react: 'launch', sfx: 'heavy', stop: 0.09, shake: 0.4, range: 5.0, arc: 120,
  extra: { special: 'qvslash', flash: undefined } }));
add({
  id: 'gy_xoay', name: 'Xoay Đao Liên Hoàn', vi: 'Hai Vòng Xoay Quét Sạch Đội Hình', style: 1, dur: 0.88, cancel: 0.58,
  keys: [[0, merge(torso(0.9, 0.05), L_HORSE, A_BACK)], [0.28, merge(torso(0, 0.2), L_HORSE, A_OUTSPREAD)], [0.56, merge(torso(0, 0.2), L_WIDE, A_OUTSPREAD)], [0.88, G1]],
  spin: [0.04, 0.6, -2], special: 'qvspin', approach: 3.2, motion: [[0, 0.5, 3]],
  hits: [
    { t: 0.26, range: 5.0, arc: 180, radial: true, dmg: 8, kb: 2.5, react: 'light', stop: 0.05, shake: 0.3, fx: { roll: 0.04, a0: 180, a1: -180, r: 4.2, col: JADE, w: 1.3 } },
    { t: 0.46, range: 5.4, arc: 180, radial: true, dmg: 14, kb: 9, up: 4, react: 'knock', stop: 0.11, shake: 0.55, sfx: 'huge', fx: [{ roll: -0.05, a0: 180, a1: -180, r: 4.8, col: WHITE, w: 1.5 }, { roll: 0.2, a0: -180, a1: 180, r: 4.2, col: DEEP, w: 1.2 }] },
  ],
});
add({
  id: 'gy_thaison', name: 'Thái Sơn Áp Đỉnh', vi: 'Bổ Đao Chấn Động Mặt Đất', style: 1, dur: 1.0, cancel: 0.7, finisher: true, armor: true,
  keys: [[0, merge(torso(0, -0.1), L_ROOT, A_HIGH)], [0.3, merge(torso(0, -0.35), L_TUCK, A_HIGH)], [0.46, merge(torso(0, 0.9), L_LUNGE, A_LOW)], [1.0, G1]],
  arcs: [{ hand: 'R', t0: 0.3, t1: 0.45, a0: 135, a1: -62, roll: PI2, hold: 0.25 }],
  hop: [0.1, 0.44, 1.3], motion: [[0.06, 0.44, 4.5]], approach: 3.4, special: 'qvquake',
  hits: [{ t: 0.46, range: 5.6, arc: 100, dmg: 19, kb: 10, up: 3, react: 'knock', stop: 0.14, shake: 0.9, sfx: 'huge',
    fx: [{ roll: PI2, a0: 135, a1: -65, r: 4.4, w: 1.7, col: JADE }, { roll: PI2, a0: 135, a1: -65, r: 4.9, w: 2.0, col: WHITE }] }],
  ring: 0.46, flash: 0.46,
});

// ======================= RUSH CHAIN (forward): controlled advance, piercing =======================
add({
  id: 'gy_dot', name: 'Phong Lôi Đột Đao', vi: 'Đâm Thẳng Xuyên Giáp', style: 1, dur: 0.6, cancel: 0.36,
  keys: [[0, merge(torso(-0.8, 0.0), L_ROOT, A_THRUST_P)], [0.2, merge(torso(0.2, 0.5), L_LUNGE, A_THRUST)], [0.6, G1]],
  hits: [{ t: 0.2, range: 6.0, arc: 36, dmg: 12, kb: 6, react: 'heavy', stop: 0.08, sfx: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.6, col: JADE } }],
  approach: 4.0, reach: 40, motion: [[0, 0.2, 5]], special: 'qvthrust',
});
add(gs({ id: 'gy_kiem', name: 'Kích Long Song Trảm', vi: 'Hai Nhát Chéo Liên Tiếp', roll: -0.8, a0: 115, a1: -115, t: 0.2, dur: 0.72, cancel: 0.46,
  body0: merge(torso(0.9, 0.05), L_ROOT, A_BACK), body1: merge(torso(-0.8, 0.3), L_LUNGE, A_LOW), dmg: 9, kb: 3, react: 'heavy', range: 5.0, arc: 120,
  extra: { special: 'qvslash',
    arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 115, a1: -115, roll: -0.8 }, { hand: 'R', t0: 0.34, t1: 0.44, a0: -115, a1: 110, roll: 0.8, hold: 0.12 }],
    keys: [[0, merge(torso(0.9, 0.05), L_ROOT, A_BACK)], [0.2, merge(torso(-0.8, 0.3), L_LUNGE, A_LOW)], [0.44, merge(torso(0.8, 0.3), L_LUNGE_R, A_LOW)], [0.72, G1]],
    hits: [
      { t: 0.2, range: 5.0, arc: 120, dmg: 8, kb: 1.5, react: 'light', stop: 0.05, fx: { roll: -0.8, a0: 115, a1: -115, r: 4.2, col: JADE } },
      { t: 0.44, range: 5.2, arc: 125, dmg: 12, kb: 6, react: 'heavy', sfx: 'heavy', stop: 0.09, shake: 0.4, fx: { roll: 0.8, a0: -115, a1: 110, r: 4.5, col: WHITE, w: 1.3 } },
    ] } }));
add(gs({ id: 'gy_quet', name: 'Hạ Bàn Tảo Địch', vi: 'Quét Đao Sát Đất — Đánh Ngã', roll: 0.03, pitch: 0.7, a0: -135, a1: 105, t: 0.24, dur: 0.64, cancel: 0.42,
  body0: merge(torso(-1.0, 0.3), L_CROUCH, A_LOW), body1: merge(torso(1.0, 0.5), L_WIDE, A_LOW), dmg: 11, kb: 7, up: -2, react: 'knock', sfx: 'heavy', stop: 0.1, shake: 0.45, range: 5.0, arc: 160,
  extra: { special: 'qvslash' } }));
add({
  id: 'gy_lao', name: 'Lao Đao Xuyên Trận', vi: 'Một Đường Đao Xuyên Qua Đội Hình', style: 1, dur: 0.9, cancel: 0.62, finisher: true, armor: true,
  keys: [[0, merge(torso(-0.9, 0.0), L_ROOT, A_BACK)], [0.24, merge(torso(0.1, 0.6), L_LUNGE, A_THRUST)], [0.5, merge(torso(0.1, 0.6), L_LUNGE, A_THRUST)], [0.9, G1]],
  dash: [{ t0: 0.24, t1: 0.42, extra: 7.5, max: 9, dmg: 16, react: 'knock', kb: 8, up: 4 }],
  approach: 3.0, special: 'qvlunge', ring: 0.42,
});
// ======================= SIDE CHAIN: reposition, then cut =======================
add(gs({ id: 'gy_vong', name: 'Vòng Đao Phá Thế', vi: 'Bước Vòng, Chém Ngang', roll: 0.1, a0: -125, a1: 100, t: 0.2, dur: 0.58, cancel: 0.38,
  body0: merge(torso(-0.9, 0.05), L_HORSE, A_BACK), body1: merge(torso(0.9, 0.25), L_WIDE, A_GUARD), dmg: 10, kb: 4, react: 'heavy', range: 5.0, arc: 140,
  extra: { strafe: [0, 0.2, 5], special: 'qvslash' } }));
add(gs({ id: 'gy_chuyen', name: 'Chuyển Hướng Trảm', vi: 'Đổi Bước, Chém Chéo Từ Cao', roll: -0.65, a0: 120, a1: -105, t: 0.2, dur: 0.56, cancel: 0.36,
  body0: merge(torso(0.8, 0.0), L_ROOT_R, A_BACK), body1: merge(torso(-0.8, 0.3), L_LUNGE, A_LOW), dmg: 11, kb: 4, react: 'heavy', range: 5.1, arc: 125,
  extra: { strafe: [0, 0.18, -5], special: 'qvslash' } }));
add(gs({ id: 'gy_hoima', name: 'Hồi Mã Phản Đao', vi: 'Xoay Người Chém Ngược', roll: 0.35, a0: 125, a1: -125, t: 0.22, dur: 0.6, cancel: 0.4,
  body0: merge(torso(1.0, 0.1), L_HORSE, A_BACK), body1: merge(torso(-1.0, 0.3), L_WIDE, A_LOW), dmg: 12, kb: 5, react: 'heavy', range: 5.2, arc: 150, extra: { spin: [0.04, 0.22, 0.5], special: 'qvslash' } }));
add({
  id: 'gy_nguyet', name: 'Yển Nguyệt Khuyết', vi: 'Nhát Trăng Khuyết — Hất Tung, Truy Đuổi', style: 1, dur: 0.86, cancel: 0.58, finisher: true,
  keys: [[0, merge(torso(0.5, -0.1), L_CROUCH, A_LOW)], [0.26, merge(torso(-0.6, 0.35), L_LUNGE, A_HIGH)], [0.86, G1]],
  arcs: [{ hand: 'R', t0: 0.16, t1: 0.28, a0: -135, a1: 135, roll: 0.35, hold: 0.2 }],
  hop: [0.1, 0.34, 0.5], motion: [[0.06, 0.28, 4]], approach: 3.2, special: 'launchFollow',
  hits: [{ t: 0.28, range: 5.3, arc: 120, dmg: 15, kb: 2, up: 11, react: 'launch', stop: 0.12, shake: 0.6, sfx: 'huge', fx: [{ roll: 0.35, a0: -135, a1: 135, r: 4.6, w: 1.6, col: JADE }, { roll: 0.35, a0: -135, a1: 135, r: 5.0, col: WHITE, w: 1.2 }] }],
});
// ======================= AIR: pursue and press =======================
add(gs({ id: 'gy_air1', name: 'Phi Long Trảm', vi: 'Chém Chéo Trên Không', style: 1, roll: -0.7, a0: 120, a1: -100, t: 0.17, dur: 0.46, cancel: 0.28,
  body0: merge(torso(0.9, 0.0), L_TUCK, A_BACK), body1: merge(torso(-0.7, 0.3), L_AIR, A_LOW), dmg: 9, kb: 2, up: 3, react: 'heavy', range: 5.0, arc: 130,
  extra: { air: true, hover: true, approach: 2.6, special: 'qvslash' } }));
add(gs({ id: 'gy_air2', name: 'Phi Long Nghịch Trảm', vi: 'Nhát Ngược Giữ Trên Không', style: 1, roll: 0.7, a0: -115, a1: 100, t: 0.17, dur: 0.46, cancel: 0.28,
  body0: merge(torso(-0.8, 0.0), L_TUCK, A_BACK), body1: merge(torso(0.8, 0.3), L_AIR, A_LOW), dmg: 9, kb: 2, up: 2, react: 'heavy', range: 5.0, arc: 130,
  extra: { air: true, hover: true, approach: 2.6, special: 'qvslash' } }));
add(gs({ id: 'gy_air3', name: 'Phi Long Hoành Quét', vi: 'Quét Ngang Rộng', style: 1, roll: 0.05, a0: -140, a1: 100, t: 0.2, dur: 0.52, cancel: 0.32,
  body0: merge(torso(-1.0, 0.0), L_TUCK, A_BACK), body1: merge(torso(1.0, 0.2), L_AIR, A_GUARD), dmg: 11, kb: 4, up: 3, react: 'heavy', sfx: 'heavy', range: 5.3, arc: 150,
  extra: { air: true, hover: true, approach: 2.6, special: 'qvslash' } }));
add({
  id: 'gy_air4', name: 'Thanh Long Truy Kích', vi: 'Giáng Đao Đập Xuống', style: 1, dur: 0.78, cancel: 0.52, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.4), L_TUCK, A_HIGH)], [0.2, merge(torso(0, 1.0), L_AIR, A_LOW)], [0.78, G1]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 135, a1: -70, roll: PI2, hold: 0.3 }],
  vy: [0.14, -30], flash: 0.16,
  hits: [{ t: 0.18, range: 4.2, arc: 100, dmg: 12, kb: 3, up: -16, react: 'slam', stop: 0.08, sfx: 'heavy', fx: { roll: PI2, a0: 135, a1: -70, r: 4.2, col: JADE, w: 1.5 } }],
});
// ======================= DEFENCE, COUNTER =======================
add({
  id: 'gy_phan', name: 'Phản Đao Thức', vi: 'Dựng Đao Đỡ Đòn — Chuẩn Xác Sẽ Phản Kích', style: 1, dur: 0.62, cancel: 0.5, special: 'gyparry',
  keys: [[0, merge(torso(-0.2, 0.0), L_ROOT, A_GUARD)], [0.1, GY_PARRY], [0.62, G1]],
});
add({
  id: 'gy_phankich', name: 'Thanh Long Phản Kích', vi: 'Nhát Đối Đầu Trực Diện', style: 1, dur: 0.78, cancel: 0.5, finisher: true, armor: true, invuln: [0, 0.2],
  keys: [[0, merge(torso(0.8, 0.0), L_ROOT, A_BACK)], [0.17, merge(torso(-0.5, 0.5), L_LUNGE, A_LOW)], [0.78, G1]],
  arcs: [{ hand: 'R', t0: 0.07, t1: 0.17, a0: 125, a1: -110, roll: -0.75, hold: 0.2 }],
  motion: [[0, 0.17, 8]], approach: 2.4, reach: 40, special: 'qvslash',
  hits: [{ t: 0.17, range: 5.4, arc: 110, dmg: 20, kb: 8, up: 5, react: 'knock', stop: 0.14, shake: 0.7, sfx: 'huge', fx: [{ roll: -0.75, a0: 125, a1: -112, r: 4.8, w: 1.8, col: WHITE }, { roll: -0.75, a0: 125, a1: -112, r: 4.4, w: 1.4, col: JADE }] }],
  slowmo: [0.17, 0.3, 0.3],
});
add(gs({ id: 'gy_ap', name: 'Hạ Mã Đao', vi: 'Áp Bước, Chém Nhanh', roll: -0.3, a0: 100, a1: -110, t: 0.13, dur: 0.46, cancel: 0.26,
  body0: merge(torso(0.8, 0.2), L_ROOT, A_BACK), body1: merge(torso(-0.6, 0.4), L_LUNGE, A_LOW), dmg: 9, kb: 4, react: 'heavy', range: 5.2, arc: 120,
  extra: { approach: 4.0, reach: 40, motion: [[0, 0.13, 6]], special: 'qvslash' } }));
add({
  id: 'gy_nhatdao', name: 'Nhất Đao Đoạn Thủy', vi: 'Dồn Lực Một Nhát — Đao Khí Bò Sát Đất', style: 3, dur: 1.15, cancel: 0.78, finisher: true, armor: true,
  keys: [[0, merge(torso(0.3, -0.2), L_HORSE, A_HIGH)], [0.38, merge(torso(0, -0.4), L_TUCK, A_HIGH)], [0.54, merge(torso(0, 1.0), L_LUNGE, A_LOW)], [1.15, G1]],
  arcs: [{ hand: 'R', t0: 0.4, t1: 0.54, a0: 140, a1: -62, roll: PI2, hold: 0.3 }],
  hop: [0.14, 0.52, 1.5], motion: [[0.1, 0.52, 5]], approach: 3.6, special: 'qvhuge', flash: 0.54, ring: 0.54,
  hits: [{ t: 0.54, range: 6.2, arc: 110, dmg: 26, kb: 13, up: 4, react: 'knock', stop: 0.18, shake: 1.1, sfx: 'huge',
    fx: [{ roll: PI2, a0: 140, a1: -65, r: 5.0, w: 2.2, col: JADE }, { roll: PI2, a0: 140, a1: -65, r: 5.6, w: 2.5, col: WHITE }] }],
});

// ======================= SKILLS =======================
add({
  id: 'gy_long', name: 'Long Ngâm Khí Trảm', vi: 'Đao Khí Hóa Rồng Lao Thẳng', style: 1, dur: 0.78, cancel: 0.5, skill: true, cd: 4.5,
  keys: [[0, merge(torso(-0.9, 0.0), L_HORSE, A_BACK)], [0.32, merge(torso(0.8, 0.3), L_WIDE, A_LOW)], [0.78, G1]],
  arcs: [{ hand: 'R', t0: 0.2, t1: 0.33, a0: -145, a1: 110, roll: 0.15, hold: 0.2 }],
  special: 'qvqi', approach: 0,
  hits: [{ t: 0.33, range: 4.4, arc: 120, dmg: 8, kb: 3, react: 'heavy', stop: 0.06, fx: { roll: 0.15, a0: -145, a1: 110, r: 4.4, col: JADE, w: 1.5 } }],
});
add({
  id: 'gy_xuyen', name: 'Thanh Long Phá Trận', vi: 'Lao Đao Siêu Tốc, Xuyên Phá Đội Hình', style: 1, dur: 0.95, cancel: 0.62, skill: true, cd: 6, invuln: [0.1, 0.34], armor: true,
  keys: [[0, merge(torso(-1.0, 0.2), L_HORSE, A_THRUST_P)], [0.26, merge(torso(0.1, 0.7), L_LUNGE, A_THRUST)], [0.6, merge(torso(0.1, 0.5), L_LUNGE, A_THRUST)], [0.95, G1]],
  dash: [{ t0: 0.26, t1: 0.44, extra: 9.5, max: 11, dmg: 14, react: 'launch', kb: 5, up: 8 }, { t0: 0.5, t1: 0.58, extra: 3, max: 4, dmg: 10, react: 'knock', kb: 8 }],
  special: 'qvlunge', ring: 0.44, approach: 0,
});
add({
  id: 'gy_tran', name: 'Chấn Địa Trấn Hồn', vi: 'Bổ Đao Xuống Đất — Sóng Chấn Lan Rộng, Làm Chậm', style: 1, dur: 1.05, cancel: 0.72, skill: true, cd: 7, armor: true,
  keys: [[0, merge(torso(0, -0.2), L_ROOT, A_HIGH)], [0.36, merge(torso(0, -0.4), L_TUCK, A_HIGH)], [0.52, merge(torso(0, 0.95), L_HORSE, A_LOW)], [1.05, G1]],
  arcs: [{ hand: 'R', t0: 0.36, t1: 0.52, a0: 140, a1: -72, roll: PI2, hold: 0.4 }],
  hop: [0.12, 0.5, 1.1], special: 'qvquake', ring: 0.52, flash: 0.52,
  hits: [{ t: 0.52, range: 6.0, arc: 180, radial: true, dmg: 17, kb: 9, up: 5, react: 'knock', stop: 0.14, shake: 1.0, sfx: 'huge',
    fx: [{ roll: PI2, a0: 140, a1: -75, r: 4.6, w: 2.0, col: WHITE }] }],
});
add({
  id: 'gy_sao', name: 'Toàn Phong Trảm Tướng', vi: 'Lốc Xoáy Đao — Hút Địch, Chém Liên Hoàn', style: 1, dur: 1.2, cancel: 0.9, skill: true, cd: 8, armor: true,
  keys: [[0, merge(torso(0.9, 0.0), L_HORSE, A_BACK)], [0.3, merge(torso(0, 0.1), L_HORSE, A_OUTSPREAD)], [0.9, merge(torso(0, 0.1), L_WIDE, A_OUTSPREAD)], [1.2, G1]],
  spin: [0.05, 0.95, -3], special: 'qvwhirl', hop: [0.2, 0.9, 0.7],
  hits: [0.28, 0.46, 0.64, 0.82].map((t, i) => ({ t, range: 5.4, arc: 180, radial: true, dmg: i === 3 ? 12 : 6, kb: i === 3 ? 10 : 1.5, up: i === 3 ? 6 : 0, react: (i === 3 ? 'knock' : 'light') as 'knock' | 'light', stop: i === 3 ? 0.12 : 0.04, shake: i === 3 ? 0.6 : 0.25, sfx: (i === 3 ? 'huge' : 'light') as 'huge' | 'light',
    fx: { roll: 0.05 + i * 0.12, a0: 180, a1: -180, r: 4.4 + i * 0.1, col: i % 2 ? WHITE : JADE, w: 1.3 } })),
});
add({
  id: 'gy_ha', name: 'Thanh Long Hạ Thế', vi: 'Nhảy Cao Giáng Đao, Rồng Lao Xuống', style: 1, dur: 0.82, cancel: 0.55, air: true, special: 'dive', skill: true, cd: 3, armor: true,
  keys: [[0, merge(torso(0, -0.4), L_TUCK, A_HIGH)], [0.2, merge(torso(0, 1.0), L_AIR, A_LOW)], [0.82, G1]],
  arcs: [{ hand: 'R', t0: 0.12, t1: 0.2, a0: 135, a1: -72, roll: PI2, hold: 0.3 }],
  vy: [0.16, -34], flash: 0.16, big: true,
  hits: [{ t: 0.18, range: 3.4, arc: 90, dmg: 11, kb: 2, up: -20, react: 'slam', stop: 0.07, sfx: 'heavy', fx: { roll: PI2, a0: 135, a1: -72, r: 4.0, col: JADE, w: 1.6 } }],
});
add({
  id: 'gy_vanthe', name: 'Vạn Thế Long Thăng', vi: 'Giữ K: Rồng Xanh Trồi Lên Từ Lòng Đất', style: 3, dur: 1.4, cancel: 1.0, skill: true, cd: 9, armor: true, invuln: [0.3, 0.9], cine: true,
  keys: [[0, merge(torso(0.3, 0.0), L_HORSE, A_BACK)], [0.42, merge(torso(-0.3, 0.1), L_HORSE, A_HIGH)], [0.7, merge(torso(0, 0.8), L_LUNGE, A_LOW)], [1.4, G1]],
  arcs: [{ hand: 'R', t0: 0.5, t1: 0.72, a0: -150, a1: 140, roll: PI2 - 0.2, hold: 0.4 }],
  special: 'qvrise', ring: 0.72, flash: 0.72, slowmo: [0.72, 0.35, 0.35], approach: 2.6,
});
export const GY_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['gy_hoanh', 'gy_nghich', 'gy_xoay', 'gy_thaison'],
  rush: ['gy_dot', 'gy_kiem', 'gy_quet', 'gy_lao'],
  side: ['gy_vong', 'gy_chuyen', 'gy_hoima', 'gy_nguyet'],
  air: ['gy_air1', 'gy_air2', 'gy_air3', 'gy_air4'],
};
export const GY_HUD_SKILLS = [
  { id: 'gy_long', key: 'K' }, { id: 'gy_xuyen', key: '→K' }, { id: 'gy_tran', key: '←K' },
  { id: 'gy_sao', key: 'Lướt+K' }, { id: 'gy_ha', key: 'Không+K' }, { id: 'gy_vanthe', key: 'Giữ K' },
];
export const GY_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Đại Đao Liên Hoàn (J)', items: GY_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Tiến Bộ Xuyên Phá (→ + J)', items: GY_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuyển Hướng (↔ + J)', items: GY_CHAINS.side.map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Truy Đuổi Trên Không', items: [{ input: 'Air J ×1-3', id: 'gy_air1' }, { input: 'Air J ×3', id: 'gy_air3' }, { input: 'Air J ×4', id: 'gy_air4' }] },
  { group: 'Phản Kích & Chuyển Thế', items: [{ input: '← J (đúng nhịp)', id: 'gy_phan' }, { input: 'J sau khi đỡ chuẩn', id: 'gy_phankich' }, { input: 'J sau khi lướt / chạy', id: 'gy_ap' }, { input: 'Giữ J rồi thả', id: 'gy_nhatdao' }] },
  { group: 'Thanh Long Kỹ (K)', items: GY_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
