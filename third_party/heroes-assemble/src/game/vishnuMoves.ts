import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, L_STAND } from './poses';
import type { Pose, Joint, V3 } from './rig';
import { mv } from './divine';

// ============================================================================================
//  VISHNU — Narayana, the Preserver. Motion language: the *mandala*. Everything is circular and measured:
//  a planted, upright body that gives ground only when it chooses to; wide, unhurried arm circles; the upper
//  hands "speak" for the relics (chakra / lotus, procedural in vishnu.ts). Windups are legible and generous,
//  but every counter snaps — he waits, reads, and answers. Avatar forms re-skin *how* he moves, not just what he does.
// ============================================================================================

const LV_ST: Pose = { thighL: [-0.12, 0, 0.2], kneeL: [0.25, 0, 0], footL: [-0.12, 0, -0.2], thighR: [-0.08, 0, -0.2], kneeR: [0.3, 0, 0], footR: [-0.14, 0, 0.2], P: [0, -0.07, 0] };
const LV_WIDE: Pose = { thighL: [-0.3, 0, 0.5], kneeL: [0.75, 0, 0], footL: [-0.5, 0, -0.5], thighR: [-0.3, 0, -0.5], kneeR: [0.75, 0, 0], footR: [-0.5, 0, 0.5], P: [0, -0.28, 0] };
const LV_STEP: Pose = { thighL: [-0.7, 0, 0.16], kneeL: [0.85, 0, 0], footL: [-0.15, 0, -0.16], thighR: [0.4, 0, -0.14], kneeR: [0.2, 0, 0], footR: [-0.5, 0, 0.14], P: [0, -0.15, 0.05] };
const LV_STEP_R: Pose = { thighR: [-0.7, 0, -0.16], kneeR: [0.85, 0, 0], footR: [-0.15, 0, 0.16], thighL: [0.4, 0, 0.14], kneeL: [0.2, 0, 0], footL: [-0.5, 0, -0.14], P: [0, -0.15, 0.05] };
const LV_STRIDE: Pose = { thighL: [-1.2, 0, 0.1], kneeL: [0.7, 0, 0], footL: [0.1, 0, 0], thighR: [0.7, 0, -0.12], kneeR: [0.15, 0, 0], footR: [-0.7, 0, 0.1], P: [0, -0.1, 0.1] };
const LV_CROUCH: Pose = { thighL: [-1.0, 0, 0.3], kneeL: [1.7, 0, 0], footL: [-0.7, 0, -0.25], thighR: [-0.35, 0, -0.3], kneeR: [1.6, 0, 0], footR: [-1.1, 0, 0.25], P: [0, -0.38, 0] };
const LV_AIR: Pose = { thighL: [-0.55, 0, 0.14], kneeL: [0.9, 0, 0], footL: [-0.2, 0, 0], thighR: [0.2, 0, -0.14], kneeR: [0.8, 0, 0], footR: [-0.3, 0, 0], P: [0, 0, 0] };
const LV_PIVOT: Pose = { thighL: [-0.3, 0, 0.14], kneeL: [0.55, 0, 0], footL: [-0.4, 0, -0.1], thighR: [-0.45, 0, -0.2], kneeR: [0.9, 0, 0], footR: [-0.3, 0, 0.1], P: [0, -0.12, 0] };

// right arm = Kaumodaki (φ = Σx + 1.45: 0 forward, -1.5 up, +1.5 down)
const AM_GUARD: Pose = { armR: [-0.8, 0.3, -0.45], elbowR: [-0.9, 0, 0], handR: [0.3, 0, 0] };
const AM_REST: Pose = { armR: [-0.3, 0.2, -0.35], elbowR: [-0.7, 0, 0], handR: [0.1, 0, 0] };
const AM_HIGH: Pose = { armR: [-2.7, 0.2, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0] };
const AM_LOW: Pose = { armR: [-0.3, 0.4, -0.45], elbowR: [-0.4, 0, 0], handR: [1.2, 0, 0] };
const AM_BACK: Pose = { armR: [-0.6, 1.1, -0.55], elbowR: [-0.7, 0, 0], handR: [1.4, 0, 0] };
const AM_THRUST: Pose = { armR: [-1.5, 0.2, -0.15], elbowR: [-0.1, 0, 0], handR: [0.2, 0, 0] };
const AM_THRUST_P: Pose = { armR: [-0.7, 0.55, -0.45], elbowR: [-1.4, 0, 0], handR: [0.5, 0, 0] };
// left arm = conch hand
const AC_REST: Pose = { armL: [-0.7, -0.3, 0.35], elbowL: [-1.4, 0, 0], handL: [0.1, 0, 0] };
const AC_PALM: Pose = { armL: [-1.45, -0.1, 0.3], elbowL: [-0.15, 0, 0], handL: [-0.3, 0, 0] };
const AC_LIP: Pose = { armL: [-2.0, -0.35, 0.1], elbowL: [-1.9, 0, 0], handL: [0.1, 0, 0] };
const AC_OUT: Pose = { armL: [-0.45, -0.2, 1.2], elbowL: [-0.25, 0, 0], handL: [0.3, 0, 0] };
const AC_UP: Pose = { armL: [-2.5, -0.15, 0.35], elbowL: [-0.4, 0, 0], handL: [0.2, 0, 0] };

export const VS_STANCE: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, AM_REST, AC_REST, { head: [0.04, 0, 0] }),
  1: merge(torso(-0.2, 0.0), LV_ST, AM_GUARD, AC_REST, { head: [0.02, 0, 0] }),
  2: merge(torso(-0.2, 0.02), LV_ST, AM_GUARD, AC_REST, { head: [0.02, 0, 0] }),
  3: merge(torso(-0.2, 0.06), LV_WIDE, AM_GUARD, AC_OUT, { head: [0.02, 0, 0] }),
};
const V1 = VS_STANCE[1];

const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => { OUT[j] = [x, y, z]; };
/** Majestic tread: a gentle float — long even strides, the chest never dips, the head is a still point. */
export function vishnuLocomotion(phase: number, sp: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.3 + sp * 0.45, lean = 0.0 + sp * 0.25;
  pj('hips', 0.0, s * 0.05, 0);
  pj('spine', lean * 0.5, -s * 0.07, 0); pj('chest', lean * 0.5, -s * 0.1, 0);
  pj('neck', -lean * 0.2, 0, 0); pj('head', -lean * 0.3, 0, 0);
  pj('thighL', -s * amp - 0.04, 0, 0.1); pj('kneeL', 0.14 + Math.max(0, c) * (0.4 + sp * 0.7), 0, 0); pj('footL', -0.08 + s * 0.2, 0, -0.08);
  pj('thighR', s * amp - 0.04, 0, -0.1); pj('kneeR', 0.14 + Math.max(0, -c) * (0.4 + sp * 0.7), 0, 0); pj('footR', -0.08 - s * 0.2, 0, 0.08);
  pj('armR', -0.3 + s * 0.06, 0.2, -0.35); pj('elbowR', -0.7, 0, 0); pj('handR', 0.1, 0, 0);
  pj('armL', -0.7 - s * 0.05, -0.3, 0.35); pj('elbowL', -1.4, 0, 0); pj('handL', 0.1, 0, 0);
  pj('P', 0, 0.02 - sp * 0.05 + Math.abs(c) * 0.02, 0); // slight float: the body rides above its stride
  return { ...(OUT as Pose) };
}
export const VS_CHARGE: Pose = merge(torso(0.0, -0.1), LV_WIDE, AM_HIGH, AC_UP, { head: [-0.08, 0, 0] });
export const VS_DODGE_BACK: Pose = merge(torso(0.35, -0.15), LV_ST, AM_GUARD, AC_OUT);
export const VS_DODGE_FWD: Pose = merge(torso(-0.5, 0.3), LV_STEP, AM_THRUST_P, AC_PALM);
export const VS_PARRY: Pose = merge(torso(-0.1, -0.05), LV_WIDE, { armR: [-1.1, 0.4, -0.3], elbowR: [-1.0, 0, 0], handR: [0.3, 0, 0] }, AC_PALM);

const vh = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef => {
  const m = slash({ style: 1, hand: 'R', end: V1, col: 0xffc43a, r: 3.9, ...o, extra: { approach: 2.6, rate: 16, ...(o.extra || {}) } } as SlashOpts);
  add(m); return m;
};
const PI2 = Math.PI / 2;

// ======================= BASE (J): four hands, four answers =======================
vh({ id: 'vs_gada1', name: 'Gada Quét Ngang', vi: 'Quét Chùy Kaumodaki — Mở Đường', roll: 0.05, a0: -130, a1: 100, t: 0.22, dur: 0.56, cancel: 0.34,
  body0: merge(torso(-0.8, 0.0), LV_WIDE, AM_BACK, AC_OUT), body1: merge(torso(0.8, 0.2), LV_STEP, AM_LOW, AC_REST), dmg: 9, kb: 4, react: 'heavy', range: 4.0, arc: 130 });
vh({ id: 'vs_gada2', name: 'Gada Nghịch Chuyển', vi: 'Vung Ngược — Phá Thế Thủ', roll: 0.35, a0: 100, a1: -125, t: 0.2, dur: 0.54, cancel: 0.32,
  body0: merge(torso(0.9, 0.0), LV_WIDE, AM_BACK, AC_OUT), body1: merge(torso(-0.8, 0.25), LV_STEP_R, AM_LOW, AC_PALM), dmg: 9, kb: 4, react: 'heavy', range: 4.0, arc: 130 });
mv({ id: 'vs_chuong', name: 'Panchajanya Chưởng', vi: 'Đập Vỏ Ốc Bằng Tay Trái — Đẩy Lùi', dur: 0.5, cancel: 0.28, martial: true,
  keys: [[0, merge(torso(0.6, -0.1), LV_ST, AM_GUARD, { armL: [-0.7, 0.2, 0.2], elbowL: [-1.8, 0, 0], handL: [0, 0, 0] })], [0.13, merge(torso(-0.5, 0.35), LV_STEP, AM_GUARD, { armL: [-1.5, -0.1, 0.1], elbowL: [-0.1, 0, 0], handL: [-0.3, 0, 0] })], [0.5, V1]],
  t: 0.13, range: 3.0, arc: 70, dmg: 8, kb: 7, react: 'heavy', sfx: 'heavy', stop: 0.07, shake: 0.3, vfx: 'conch',
  extra: { approach: 2.4, reach: 26, motion: [[0, 0.13, 4.5]], special: 'vsstep' } });
mv({ id: 'vs_tuthu', name: 'Tứ Thủ Giáng', vi: 'Chùy Bổ Xuống — Chakra Cắt Chéo', style: 3, dur: 0.95, cancel: 0.62, finisher: true,
  keys: [[0, merge(torso(0, -0.2), LV_CROUCH, AM_HIGH, AC_UP)], [0.34, merge(torso(0, 0.8), LV_WIDE, AM_LOW, AC_OUT, { P: [0, -0.3, 0.1] })], [0.52, merge(torso(0.6, 0.3), LV_WIDE, AM_LOW, AC_OUT)], [0.95, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.24, t1: 0.35, a0: 130, a1: -62, roll: PI2, hold: 0.2 }],
  hits: [
    { t: 0.34, range: 4.2, arc: 100, dmg: 13, kb: 4, react: 'heavy', sfx: 'heavy', stop: 0.1, shake: 0.6, fx: [{ roll: PI2, a0: 130, a1: -66, r: 4, w: 1.7, col: 0xffc43a }] },
    { t: 0.52, range: 4.6, arc: 150, dmg: 9, kb: 9, up: 4, react: 'knock', sfx: 'huge', stop: 0.12, shake: 0.7, radial: true, vfx: 'chakraX' },
  ], extra: { hop: [0.08, 0.32, 0.9], motion: [[0.06, 0.34, 4]], approach: 2.2, special: 'vsfinish', ring: 0.34 } });

// ======================= RUSH (→J): the stride advances =======================
mv({ id: 'vs_bo1', name: 'Vamana Bộ', vi: 'Bước Nhỏ Hóa Lớn — Đâm Chùy', dur: 0.5, cancel: 0.3,
  keys: [[0, merge(torso(-0.8, 0.0), LV_ST, AM_THRUST_P, AC_REST)], [0.15, merge(torso(0.2, 0.5), LV_STEP, AM_THRUST, AC_PALM)], [0.5, V1]],
  t: 0.15, range: 4.3, arc: 38, dmg: 10, kb: 5, react: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4, col: 0xffc43a },
  extra: { approach: 4.2, reach: 38, motion: [[0, 0.15, 6]], special: 'vsstep' } });
vh({ id: 'vs_bo2', name: 'Gada Hất Thiên', vi: 'Hất Chùy Lên — Tung Cao', roll: -0.3, a0: -145, a1: 125, t: 0.22, dur: 0.58, cancel: 0.36,
  body0: merge(torso(0.5, -0.15), LV_CROUCH, AM_LOW, AC_OUT), body1: merge(torso(-0.6, 0.3), LV_STEP, AM_HIGH, AC_UP), dmg: 10, kb: 1.5, up: 9, react: 'launch', sfx: 'heavy', range: 4.1, arc: 115, extra: { hop: [0.1, 0.3, 0.4], special: 'vslaunch' } });
mv({ id: 'vs_bo3', name: 'Chakra Liên Trảm', vi: 'Ba Vòng Chakra Liên Tiếp', dur: 0.72, cancel: 0.46,
  keys: [[0, merge(torso(0.8, 0.0), LV_PIVOT, AM_BACK, AC_OUT)], [0.2, merge(torso(-0.7, 0.2), LV_STEP, AM_LOW, AC_OUT)], [0.38, merge(torso(0.7, 0.2), LV_STEP_R, AM_BACK, AC_PALM)], [0.56, merge(torso(-0.5, 0.3), LV_STEP, AM_THRUST, AC_PALM)], [0.72, V1]],
  hits: [
    { t: 0.2, range: 3.9, arc: 120, dmg: 5, kb: 1, react: 'light', stop: 0.03, vfx: 'chakraS', fx: { roll: -0.5, a0: 110, a1: -110, r: 3.6, col: 0xfff2b0 } },
    { t: 0.38, range: 3.9, arc: 120, dmg: 5, kb: 1, react: 'light', stop: 0.03, vfx: 'chakraS', fx: { roll: 0.5, a0: -110, a1: 110, r: 3.6, col: 0xffc43a } },
    { t: 0.56, range: 4.2, arc: 100, dmg: 8, kb: 5, react: 'heavy', stop: 0.06, vfx: 'chakraS', fx: { roll: 0, a0: -60, a1: 60, r: 4, col: 0xfff2b0, w: 1.3 } },
  ], arcs: [{ hand: 'R', t0: 0.12, t1: 0.21, a0: 110, a1: -110, roll: -0.5, hold: 0.05 }, { hand: 'R', t0: 0.3, t1: 0.39, a0: -110, a1: 110, roll: 0.5, hold: 0.05 }, { hand: 'R', t0: 0.48, t1: 0.57, a0: -60, a1: 60, roll: 0, hold: 0.1 }],
  extra: { approach: 2.8, motion: [[0, 0.56, 4]] } });
mv({ id: 'vs_bo4', name: 'Trivikrama', vi: 'Ba Bước Vượt Trời Đất — Đột Phá Trận', style: 3, dur: 0.95, cancel: 0.66, finisher: true, armor: true,
  keys: [[0, merge(torso(-0.8, 0.0), LV_CROUCH, AM_THRUST_P, AC_OUT)], [0.26, merge(torso(0.3, 0.6), LV_STRIDE, AM_THRUST, AC_PALM)], [0.52, merge(torso(-0.3, 0.6), LV_STRIDE, AM_THRUST, AC_PALM)], [0.95, VS_STANCE[3]]],
  dash: [{ t0: 0.2, t1: 0.52, extra: 8.5, max: 10, dmg: 15, react: 'knock', kb: 8, up: 4 }], approach: 3, special: 'vstrivikrama', ring: 0.52 });

// ======================= SIDE (↔J): the guardian circles =======================
vh({ id: 'vs_vong1', name: 'Hộ Pháp Vòng', vi: 'Bước Vòng Hộ Vệ — Quét Chùy', roll: 0.08, a0: -125, a1: 105, t: 0.2, dur: 0.52, cancel: 0.32,
  body0: merge(torso(-0.8, 0.0), LV_PIVOT, AM_BACK, AC_OUT), body1: merge(torso(0.8, 0.2), LV_WIDE, AM_LOW, AC_REST), dmg: 8, kb: 3.5, react: 'heavy', range: 4.0, arc: 135, extra: { strafe: [0, 0.2, 5] } });
mv({ id: 'vs_vong2', name: 'Padma Xoay', vi: 'Xoay Hoa Sen — Sóng Nhẹ Mọi Phía', dur: 0.62, cancel: 0.4,
  keys: [[0, merge(torso(0.9, 0.0), LV_PIVOT, AM_BACK, AC_OUT)], [0.26, merge(torso(-0.9, 0.1), LV_WIDE, AM_LOW, AC_OUT)], [0.62, V1]],
  t: 0.26, range: 3.9, arc: 175, radial: true, dmg: 9, kb: 5, react: 'heavy', sfx: 'heavy', stop: 0.06, vfx: 'lotus',
  extra: { spin: [0.04, 0.3, 1], special: 'vsswirl', approach: 1.8 } });
vh({ id: 'vs_vong3', name: 'Gada Hoàn Phản', vi: 'Quét Thấp Đánh Ngã', roll: 0.03, pitch: 0.7, a0: -135, a1: 105, t: 0.22, dur: 0.58, cancel: 0.36,
  body0: merge(torso(-1.0, 0.3), LV_CROUCH, AM_LOW, AC_OUT), body1: merge(torso(1.0, 0.5), LV_WIDE, AM_LOW, AC_OUT), dmg: 10, kb: 6, up: -2, react: 'knock', sfx: 'heavy', range: 4.0, arc: 160 });
mv({ id: 'vs_vong4', name: 'Dharma Luân', vi: 'Bánh Xe Pháp — Hai Vòng Xoay Hộ Trì', style: 3, dur: 0.9, cancel: 0.6, finisher: true,
  keys: [[0, merge(torso(0.9, 0.0), LV_PIVOT, AM_BACK, AC_OUT)], [0.3, merge(torso(-0.9, 0.2), LV_WIDE, AM_LOW, AC_OUT)], [0.9, VS_STANCE[3]]],
  hits: [
    { t: 0.28, range: 4.0, arc: 175, radial: true, dmg: 8, kb: 2, react: 'heavy', fx: { roll: 0.05, a0: -150, a1: 150, r: 3.8, col: 0xffc43a } },
    { t: 0.54, range: 4.5, arc: 175, radial: true, dmg: 11, kb: 9, up: 4, react: 'knock', sfx: 'huge', stop: 0.12, shake: 0.6, vfx: 'wheel', fx: { roll: 0.05, a0: 150, a1: -150, r: 4.4, w: 1.6, col: 0xfff2b0 } },
  ], arcs: [{ hand: 'R', t0: 0.18, t1: 0.29, a0: -150, a1: 150, roll: 0.05, hold: 0.05 }, { hand: 'R', t0: 0.44, t1: 0.55, a0: 150, a1: -150, roll: 0.05, hold: 0.15 }],
  extra: { spin: [0.05, 0.58, 2], special: 'vsswirl', ring: 0.54 } });

// ======================= AIR =======================
const airV = (id: string, name: string, vi: string, roll: number, a0: number, a1: number, dmg: number, up: number) => vh({ id, name, vi, roll, a0, a1, t: 0.18, dur: 0.48, cancel: 0.3,
  body0: merge(torso(roll > 0 ? -0.8 : 0.8, 0.0), LV_AIR, AM_BACK, AC_OUT), body1: merge(torso(roll > 0 ? 0.7 : -0.7, 0.2), LV_AIR, AM_LOW, AC_UP), dmg, kb: 2, up, react: 'heavy', range: 4.0, arc: 140,
  extra: { air: true, hover: true, approach: 2.4 } });
airV('vs_air1', 'Phi Gada', 'Chùy Chéo Trên Không', -0.7, 120, -100, 8, 3);
airV('vs_air2', 'Phi Luân', 'Chakra Cắt Ngược', 0.7, -115, 100, 7, 2);
airV('vs_air3', 'Phi Pháp Luân', 'Quét Rộng', 0.05, -140, 100, 10, 3);
mv({ id: 'vs_air4', name: 'Garuda Giáng', vi: 'Lao Xuống Như Đại Bàng', style: 3, dur: 0.78, cancel: 0.52, air: true, special: 'vsdive', finisher: true,
  keys: [[0, merge(torso(0, -0.4), LV_AIR, AM_HIGH, AC_UP)], [0.2, merge(torso(0, 1.0), LV_AIR, AM_LOW, AC_OUT)], [0.78, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 130, a1: -70, roll: PI2, hold: 0.3 }], vy: [0.14, -30], flash: 0.16,
  t: 0.18, range: 4.0, arc: 100, dmg: 12, kb: 3, up: -14, react: 'slam', sfx: 'heavy', stop: 0.08, fx: { roll: PI2, a0: 130, a1: -70, r: 4, col: 0xffc43a, w: 1.5 } });

// ======================= DEFENCE: Dharma Thủ =======================
mv({ id: 'vs_phan', name: 'Dharma Thủ', vi: 'Dựng Chùy Hộ Pháp — Đỡ Chuẩn Sẽ Phóng Chakra', dur: 0.6, cancel: 0.46, special: 'vsparry',
  keys: [[0, merge(torso(-0.1, 0.0), LV_WIDE, AM_GUARD, AC_PALM)], [0.1, VS_PARRY], [0.6, V1]] });
mv({ id: 'vs_phankich', name: 'Phán Quyết Phản Kích', vi: 'Chùy & Chakra Đồng Loạt', style: 3, dur: 0.78, cancel: 0.5, finisher: true, armor: true, invuln: [0, 0.18],
  keys: [[0, merge(torso(0.8, 0.0), LV_PIVOT, AM_BACK, AC_OUT)], [0.17, merge(torso(-0.6, 0.5), LV_STEP, AM_THRUST, AC_PALM)], [0.78, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.07, t1: 0.17, a0: 125, a1: -110, roll: -0.7, hold: 0.2 }],
  t: 0.17, range: 4.4, arc: 110, dmg: 20, kb: 9, up: 5, react: 'knock', sfx: 'huge', stop: 0.14, shake: 0.8, vfx: 'chakraX',
  fx: [{ roll: -0.7, a0: 125, a1: -112, r: 4.2, w: 1.8, col: 0xfff2b0 }],
  extra: { motion: [[0, 0.17, 8]], approach: 2.4, reach: 40, slowmo: [0.17, 0.3, 0.3], special: 'vscounter' } });
vh({ id: 'vs_ap', name: 'Bước Hộ Vệ', vi: 'Áp Sát — Chùy Nhanh', roll: -0.3, a0: 100, a1: -110, t: 0.13, dur: 0.44, cancel: 0.26,
  body0: merge(torso(0.8, 0.2), LV_ST, AM_BACK, AC_OUT), body1: merge(torso(-0.6, 0.4), LV_STEP, AM_LOW, AC_PALM), dmg: 8, kb: 3.5, react: 'heavy', range: 4.0, arc: 110, extra: { approach: 4, reach: 40, motion: [[0, 0.13, 6]] } });
mv({ id: 'vs_nhat', name: 'Gada Chấn Thiên', vi: 'Giáng Chùy Chấn Đất — Phá Giáp, Lan Rộng', style: 3, dur: 1.1, cancel: 0.76, finisher: true, armor: true,
  keys: [[0, merge(torso(0.2, -0.2), LV_WIDE, AM_HIGH, AC_UP)], [0.42, merge(torso(0, -0.4), LV_CROUCH, AM_HIGH, AC_UP)], [0.56, merge(torso(0, 1.0), LV_WIDE, AM_LOW, AC_OUT)], [1.1, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.42, t1: 0.56, a0: 140, a1: -62, roll: PI2, hold: 0.3 }],
  t: 0.56, range: 4.8, arc: 120, radial: true, dmg: 24, kb: 12, up: 4, react: 'knock', sfx: 'huge', stop: 0.18, shake: 1.1, fx: { roll: PI2, a0: 140, a1: -65, r: 4.6, w: 2.2, col: 0xffc43a },
  extra: { hop: [0.16, 0.54, 1.2], approach: 3, special: 'vschuy', flash: 0.56, ring: 0.56 } });

// ======================= SKILLS (K) =======================
mv({ id: 'vs_chakra', name: 'Sudarshana Chakra', vi: 'Phóng Thần Luân — Quỹ Đạo Cong, Xuyên Mọi Mục Tiêu', style: 1, dur: 0.66, cancel: 0.36, skill: true, cd: 3.4,
  keys: [[0, merge(torso(-0.8, 0.0), LV_PIVOT, { armR: [-0.4, 0.2, -0.4], elbowR: [-0.7, 0, 0], handR: [0.1, 0, 0] }, AC_OUT)], [0.22, merge(torso(0.7, 0.2), LV_STEP, AM_GUARD, AC_PALM)], [0.66, V1]],
  extra: { special: 'vschakra', approach: 0 } });
mv({ id: 'vs_shankha', name: 'Panchajanya', vi: 'Thổi Vỏ Ốc — Sóng Âm Đẩy Lùi, Hóa Giải Đạn', style: 1, dur: 0.82, cancel: 0.56, skill: true, cd: 6,
  keys: [[0, merge(torso(0, 0.0), LV_WIDE, AM_GUARD, AC_REST)], [0.28, merge(torso(0, -0.1), LV_WIDE, AM_GUARD, AC_LIP, { head: [-0.12, 0, 0] })], [0.62, merge(torso(0, 0.1), LV_WIDE, AM_GUARD, AC_LIP)], [0.82, V1]],
  extra: { special: 'vsshankha', approach: 0, invuln: [0.28, 0.5] } });
mv({ id: 'vs_chuy', name: 'Kaumodaki Chấn Địa', vi: 'Giáng Chùy — Phá Giáp, Địch Nhận Thêm Sát Thương', style: 3, dur: 0.9, cancel: 0.6, skill: true, cd: 6.5, armor: true,
  keys: [[0, merge(torso(0, -0.2), LV_CROUCH, AM_HIGH, AC_UP)], [0.4, merge(torso(0, 0.9), LV_WIDE, AM_LOW, AC_OUT)], [0.9, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.3, t1: 0.41, a0: 135, a1: -62, roll: PI2, hold: 0.25 }],
  t: 0.4, range: 4.4, arc: 110, dmg: 15, kb: 5, up: 1, react: 'heavy', sfx: 'huge', stop: 0.14, shake: 0.8, fx: { roll: PI2, a0: 135, a1: -64, r: 4.2, w: 1.9, col: 0xffc43a },
  extra: { special: 'vschuy', approach: 2.6, hop: [0.1, 0.38, 0.8] } });
mv({ id: 'vs_quy', name: 'Luân Quỹ', vi: 'Thần Luân Xoay Quanh Thân — Lá Chắn Cắt', style: 1, dur: 0.6, cancel: 0.4, skill: true, cd: 8,
  keys: [[0, merge(torso(0, 0.0), LV_WIDE, AM_GUARD, AC_OUT)], [0.24, merge(torso(0.3, 0.1), LV_WIDE, AM_LOW, AC_UP)], [0.6, V1]],
  extra: { special: 'vsorbit', approach: 0 } });
mv({ id: 'vs_garuda', name: 'Garuda Lướt', vi: 'Cưỡi Đại Bàng Từ Trên Cao Xuống', style: 3, dur: 0.82, cancel: 0.56, skill: true, cd: 5, air: true, special: 'vsdive',
  keys: [[0, merge(torso(0, -0.4), LV_AIR, AM_HIGH, AC_UP)], [0.2, merge(torso(0, 1.0), LV_AIR, AM_LOW, AC_OUT)], [0.82, VS_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 130, a1: -70, roll: PI2, hold: 0.3 }], vy: [0.12, -34], flash: 0.16,
  t: 0.18, range: 4.4, arc: 140, dmg: 14, kb: 4, up: -16, react: 'slam', sfx: 'heavy', stop: 0.1, shake: 0.7, fx: { roll: PI2, a0: 130, a1: -70, r: 4.2, col: 0xffc43a, w: 1.7 } });
mv({ id: 'vs_avatar', name: 'Dashavatara', vi: 'Hóa Thân — → Narasimha · ← Kurma · trung tính Matsya (50 Dharma)', style: 3, dur: 1.0, cancel: 0.8, skill: true, cd: 10,
  keys: [[0, merge(torso(0, 0.0), LV_WIDE, AM_GUARD, AC_REST)], [0.4, merge(torso(0, -0.3), LV_CROUCH, AM_HIGH, AC_UP)], [0.7, merge(torso(0, 0.1), LV_WIDE, AM_THRUST, AC_OUT)], [1.0, VS_STANCE[3]]],
  extra: { special: 'vsavatar', approach: 0, ring: 0.7 } });
// avatar-specific replacements for neutral K
mv({ id: 'vs_dong', name: 'Matsya · Lưu Thủy Cuốn', vi: 'Sóng Nước Kéo Địch Về Phía Mình', style: 1, dur: 0.64, cancel: 0.4, skill: true, cd: 3.2,
  keys: [[0, merge(torso(-0.8, 0.0), LV_PIVOT, AM_BACK, AC_OUT)], [0.22, merge(torso(0.8, 0.3), LV_STEP, AM_LOW, AC_PALM)], [0.64, V1]],
  arcs: [{ hand: 'R', t0: 0.12, t1: 0.23, a0: -140, a1: 110, roll: 0.1, hold: 0.2 }],
  extra: { special: 'vsdong', approach: 0 } });
mv({ id: 'vs_vo', name: 'Narasimha · Vồ Xé', vi: 'Lao Vồ — Móng Vuốt Xé Giáp, Không Thể Khựng', style: 1, dur: 0.62, cancel: 0.38, skill: true, cd: 3.4, armor: true,
  keys: [[0, merge(torso(-0.9, 0.2), LV_CROUCH, { armR: [-0.6, 0.8, -0.5], elbowR: [-0.8, 0, 0], handR: [0, 0, 0] }, { armL: [-0.6, -0.8, 0.5], elbowL: [-0.8, 0, 0], handL: [0, 0, 0] })], [0.2, merge(torso(0.9, 0.6), LV_STRIDE, { armR: [-1.5, -0.2, -0.3], elbowR: [-0.1, 0, 0], handR: [0, 0, 0] }, { armL: [-1.5, 0.2, 0.3], elbowL: [-0.1, 0, 0], handL: [0, 0, 0] })], [0.62, V1]],
  hits: [{ t: 0.2, range: 3.6, arc: 90, dmg: 9, kb: 3, react: 'heavy', stop: 0.05, vfx: 'claw' }, { t: 0.3, range: 3.6, arc: 90, dmg: 10, kb: 6, up: 3, react: 'knock', sfx: 'heavy', stop: 0.08, vfx: 'claw' }],
  extra: { motion: [[0.08, 0.3, 9]], martial: true, special: 'vsvo', approach: 2.6 } });
mv({ id: 'vs_giap', name: 'Kurma · Chấn Giáp', vi: 'Dậm Vỏ Rùa — Đẩy Lùi, Tạo Vòng Bảo Hộ', style: 3, dur: 0.78, cancel: 0.5, skill: true, cd: 4, armor: true,
  keys: [[0, merge(torso(0, 0.0), LV_CROUCH, AM_GUARD, AC_OUT)], [0.3, merge(torso(0, 0.3), LV_WIDE, AM_LOW, AC_OUT, { P: [0, -0.4, 0] })], [0.78, VS_STANCE[3]]],
  t: 0.3, range: 5.0, arc: 180, radial: true, dmg: 12, kb: 9, up: 2, react: 'heavy', sfx: 'heavy', stop: 0.1, shake: 0.6, extra: { special: 'vsgiap', ring: 0.3 } });
mv({ id: 'vs_ult', name: 'Ōgi: Viśvarūpa · Dharma Sudarśana', vi: 'Bốn Thần Khí Dựng Đại Trận — Phán Quyết Bảo Hộ & Trấn Áp', dur: 0.1, cancel: 0.1, keys: [[0, V1]] });

export const VS_CHAINS = {
  base: ['vs_gada1', 'vs_gada2', 'vs_chuong', 'vs_tuthu'],
  rush: ['vs_bo1', 'vs_bo2', 'vs_bo3', 'vs_bo4'],
  side: ['vs_vong1', 'vs_vong2', 'vs_vong3', 'vs_vong4'],
  air: ['vs_air1', 'vs_air2', 'vs_air3', 'vs_air4'],
};
export const VS_HUD_SKILLS = [
  { id: 'vs_chakra', key: 'K' }, { id: 'vs_shankha', key: '→K' }, { id: 'vs_chuy', key: '←K' },
  { id: 'vs_quy', key: 'Lướt+K' }, { id: 'vs_garuda', key: 'Không+K' }, { id: 'vs_avatar', key: 'Giữ K' },
];
export const VS_COST: Record<string, number> = { vs_avatar: 50 };
export const VS_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Bốn Tay Liên Hoàn (J)', items: VS_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Tiến Bộ (→ + J)', items: VS_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Hộ Pháp Vòng (↔ + J)', items: VS_CHAINS.side.map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Truy Đuổi Trên Không', items: [{ input: 'Air J ×1-3', id: 'vs_air1' }, { input: 'Air J ×3', id: 'vs_air3' }, { input: 'Air J ×4', id: 'vs_air4' }] },
  { group: 'Hộ Trì & Phản Kích', items: [{ input: '← J (đúng nhịp)', id: 'vs_phan' }, { input: 'J sau khi đỡ chuẩn', id: 'vs_phankich' }, { input: 'J sau khi lướt / chạy', id: 'vs_ap' }, { input: 'Giữ J', id: 'vs_nhat' }] },
  { group: 'Thần Khí (K)', items: VS_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
  { group: 'Hóa Thân (thay K trung tính)', items: [{ input: 'K · Matsya', id: 'vs_dong' }, { input: 'K · Narasimha', id: 'vs_vo' }, { input: 'K · Kurma', id: 'vs_giap' }] },
  { group: 'Tuyệt Kỹ', items: [{ input: 'F / L khi đầy Ōgi', id: 'vs_ult' }] },
];
