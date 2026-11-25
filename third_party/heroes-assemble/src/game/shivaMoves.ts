import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, L_STAND } from './poses';
import type { Pose, Joint, V3 } from './rig';
import { mv } from './divine';

// ============================================================================================
//  SHIVA — Nataraja. Motion language: *tala* (rhythm). Stillness, then a beat — every action is a dance step.
//  The weight rides one leg, the other folds across it; the torso corkscrews; the free hand speaks in mudras
//  (the extra arms are procedural, driven by the beat clock in shiva.ts). Strikes arrive on the beat and stop dead:
//  a held pose after every blow, like a sculpture of the dance.
//  No pose, arc or timing here is shared with any existing fighter.
// ============================================================================================

const LS_ST: Pose = { thighL: [-0.1, 0, 0.14], kneeL: [0.22, 0, 0], footL: [-0.1, 0, -0.14], thighR: [-0.04, 0, -0.14], kneeR: [0.3, 0, 0], footR: [-0.12, 0, 0.14], P: [0, -0.05, 0] };
const LS_NATA: Pose = { thighR: [0.08, 0, -0.12], kneeR: [0.38, 0, 0], footR: [-0.2, 0, 0.1], thighL: [-0.95, 0, -0.38], kneeL: [1.5, 0, 0], footL: [-0.25, 0, 0.1], P: [0, -0.06, 0] };
const LS_NATA_L: Pose = { thighL: [0.08, 0, 0.12], kneeL: [0.38, 0, 0], footL: [-0.2, 0, -0.1], thighR: [-0.95, 0, 0.38], kneeR: [1.5, 0, 0], footR: [-0.25, 0, -0.1], P: [0, -0.06, 0] };
const LS_PLANT: Pose = { thighL: [-0.2, 0, 0.5], kneeL: [0.62, 0, 0], footL: [-0.4, 0, -0.5], thighR: [-0.2, 0, -0.5], kneeR: [0.62, 0, 0], footR: [-0.4, 0, 0.5], P: [0, -0.26, 0] };
const LS_STEP: Pose = { thighL: [-0.85, 0, 0.1], kneeL: [0.95, 0, 0], footL: [-0.15, 0, -0.1], thighR: [0.45, 0, -0.12], kneeR: [0.25, 0, 0], footR: [-0.5, 0, 0.1], P: [0, -0.16, 0.06] };
const LS_STEP_R: Pose = { thighR: [-0.85, 0, -0.1], kneeR: [0.95, 0, 0], footR: [-0.15, 0, 0.1], thighL: [0.45, 0, 0.12], kneeL: [0.25, 0, 0], footL: [-0.5, 0, -0.1], P: [0, -0.16, 0.06] };
const LS_STOMP_UP: Pose = { thighR: [-1.4, 0, -0.12], kneeR: [1.35, 0, 0], footR: [-0.2, 0, 0], thighL: [0.04, 0, 0.1], kneeL: [0.28, 0, 0], footL: [-0.1, 0, -0.1], P: [0, 0.03, 0] };
const LS_PIVOT: Pose = { thighL: [-0.28, 0, 0.08], kneeL: [0.55, 0, 0], footL: [-0.45, 0, 0], thighR: [-0.55, 0, -0.08], kneeR: [1.05, 0, 0], footR: [-0.3, 0, 0], P: [0, -0.1, 0] };
const LS_CROUCH: Pose = { thighL: [-1.15, 0, 0.22], kneeL: [1.85, 0, 0], footL: [-0.7, 0, -0.2], thighR: [-0.4, 0, -0.22], kneeR: [1.75, 0, 0], footR: [-1.2, 0, 0.2], P: [0, -0.42, 0] };
const LS_AIR: Pose = { thighL: [-0.7, 0, 0.12], kneeL: [1.1, 0, 0], footL: [-0.2, 0, 0], thighR: [0.25, 0, -0.12], kneeR: [0.9, 0, 0], footR: [-0.3, 0, 0], P: [0, 0, 0] };

// right arm = Trishula (weapon points along φ = Σx + 1.45: 0 forward, -1.5 up, +1.5 down)
const AR_UPRIGHT: Pose = { armR: [-0.5, 0.2, -0.3], elbowR: [-1.3, 0, 0], handR: [-1.1, 0, 0] };
const AR_GUARD: Pose = { armR: [-0.6, 0.25, -0.35], elbowR: [-0.7, 0, 0], handR: [0.9, 0, 0] };
const AR_THRUST_P: Pose = { armR: [-0.7, 0.5, -0.4], elbowR: [-1.5, 0, 0], handR: [0.6, 0, 0] };
const AR_THRUST: Pose = { armR: [-1.5, 0.15, -0.1], elbowR: [-0.12, 0, 0], handR: [0.2, 0, 0] };
const AR_HIGH: Pose = { armR: [-2.7, 0.15, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0] };
const AR_LOW: Pose = { armR: [-0.3, 0.35, -0.4], elbowR: [-0.45, 0, 0], handR: [1.2, 0, 0] };
const AR_BACK: Pose = { armR: [-0.6, 1.0, -0.5], elbowR: [-0.8, 0, 0], handR: [1.5, 0, 0] };
const AR_OUT: Pose = { armR: [-0.5, 0.3, -1.25], elbowR: [-0.3, 0, 0], handR: [0.6, 0, 0] };
// left arm = free hand: mudras
const AL_ABHAYA: Pose = { armL: [-1.45, -0.2, 0.5], elbowL: [-1.35, 0, 0], handL: [-0.2, 0, 0] };     // palm raised: "fear not"
const AL_GAJA: Pose = { armL: [-0.95, -0.7, 0.2], elbowL: [-0.5, 0, 0], handL: [0.3, 0, 0] };          // elephant-trunk arm across the chest
const AL_FLING: Pose = { armL: [-0.5, -0.2, 1.3], elbowL: [-0.2, 0, 0], handL: [0.4, 0, 0] };          // flung wide
const AL_DOWN: Pose = { armL: [-0.2, -0.1, 0.35], elbowL: [-0.4, 0, 0], handL: [0.1, 0, 0] };
const AL_RISE: Pose = { armL: [-2.5, -0.2, 0.3], elbowL: [-0.4, 0, 0], handL: [0.3, 0, 0] };

export const SV_STANCE: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, AR_UPRIGHT, AL_ABHAYA, { head: [0.1, 0, 0.03] }),
  1: merge(torso(-0.35, 0.04), LS_NATA, AR_GUARD, AL_GAJA, { head: [0.04, 0, 0] }),
  2: merge(torso(-0.3, 0.06), LS_NATA_L, AR_GUARD, AL_GAJA, { head: [0.04, 0, 0] }),
  3: merge(torso(-0.3, 0.1), LS_PLANT, AR_GUARD, AL_FLING, { head: [0.04, 0, 0] }),
};
const S1 = SV_STANCE[1];

const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => { OUT[j] = [x, y, z]; };
/** Gliding tread: the feet cross like a dancer's, the hips swing in a figure-eight, the head floats level. */
export function shivaLocomotion(phase: number, sp: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.34 + sp * 0.5, lean = 0.02 + sp * 0.3;
  pj('hips', 0.02 * sp, s * 0.16, c * 0.05);
  pj('spine', lean * 0.5, -s * 0.2, -c * 0.05); pj('chest', lean * 0.5, -s * 0.22, 0);
  pj('neck', -lean * 0.2, s * 0.1, 0); pj('head', -0.02 - lean * 0.3, s * 0.08, c * 0.04);
  pj('thighL', -s * amp - 0.04, 0, 0.04 - c * 0.08); pj('kneeL', 0.14 + Math.max(0, c) * (0.45 + sp * 0.7), 0, 0); pj('footL', -0.1 + s * 0.3, 0, -0.04);
  pj('thighR', s * amp - 0.04, 0, -0.04 + c * 0.08); pj('kneeR', 0.14 + Math.max(0, -c) * (0.45 + sp * 0.7), 0, 0); pj('footR', -0.1 - s * 0.3, 0, 0.04);
  pj('armR', -0.5 + s * 0.05, 0.2, -0.3); pj('elbowR', -1.3, 0, 0); pj('handR', -1.1, 0, 0);
  pj('armL', -1.2 + c * 0.25, -0.35 - s * 0.2, 0.4 + c * 0.2); pj('elbowL', -1.0 - s * 0.3, 0, 0); pj('handL', 0.2 * c, 0, 0);
  pj('P', 0, -0.05 - sp * 0.04 + Math.abs(c) * 0.03, 0);
  return { ...(OUT as Pose) };
}
export const SV_CHARGE: Pose = merge(torso(0.3, -0.1), LS_PLANT, AR_HIGH, AL_RISE, { head: [-0.1, 0, 0] });
export const SV_DODGE_BACK: Pose = merge(torso(0.5, -0.2), LS_NATA, AR_OUT, AL_FLING);
export const SV_DODGE_FWD: Pose = merge(torso(-0.7, 0.4), LS_STEP, AR_THRUST_P, AL_GAJA);
export const SV_PARRY: Pose = merge(torso(-0.1, -0.05), LS_PLANT, AR_UPRIGHT, { armL: [-1.6, -0.1, 0.35], elbowL: [-0.9, 0, 0], handL: [-0.3, 0, 0] });

const sv = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef => {
  const m = slash({ style: 1, hand: 'R', end: S1, col: 0xff7a22, r: 3.8, ...o, extra: { approach: 2.8, rate: 18, ...(o.extra || {}) } } as SlashOpts);
  add(m); return m;
};
const PI2 = Math.PI / 2;

// ======================= BASE CHAIN — a four-count tala: step · turn · stamp · destroy =======================
mv({ id: 'sv_pada', name: 'Pada Nyāsa', vi: 'Bước Nghi Lễ — Đâm Tam Xoa', dur: 0.48, cancel: 0.26,
  keys: [[0, merge(torso(-0.8, 0.0), LS_NATA, AR_THRUST_P, AL_GAJA)], [0.13, merge(torso(0.3, 0.4), LS_STEP, AR_THRUST, AL_ABHAYA)], [0.48, S1]],
  t: 0.13, range: 3.7, arc: 42, dmg: 8, kb: 3, react: 'light', fx: { thrust: true, roll: 0, a0: 0, a1: 0, col: 0xff7a22 },
  extra: { approach: 2.8, reach: 28, motion: [[0, 0.13, 4.6]], special: 'svstep', rate: 18 } });
sv({ id: 'sv_chakra', name: 'Chakra Bhrama', vi: 'Xoay Tam Xoa Quanh Mình', roll: 0.04, a0: -150, a1: 150, t: 0.24, dur: 0.6, cancel: 0.36,
  body0: merge(torso(0.9, 0.0), LS_PIVOT, AR_BACK, AL_FLING), body1: merge(torso(-0.9, 0.1), LS_NATA_L, AR_OUT, AL_FLING), dmg: 9, kb: 4, react: 'heavy', range: 3.8, arc: 175,
  extra: { spin: [0.04, 0.3, 1], special: 'svspin' } });
mv({ id: 'sv_tala', name: 'Tāla Giậm Chân', vi: 'Giậm Đất Dậy Nhịp — Sóng Xung Kích', dur: 0.62, cancel: 0.38,
  keys: [[0, merge(torso(0.2, -0.1), LS_STOMP_UP, AR_UPRIGHT, AL_RISE)], [0.22, merge(torso(0, 0.3), LS_PLANT, AR_LOW, AL_FLING, { P: [0, -0.36, 0] })], [0.62, S1]],
  t: 0.22, range: 3.9, arc: 180, radial: true, dmg: 10, kb: 5, react: 'heavy', sfx: 'heavy', stop: 0.08, shake: 0.45,
  extra: { special: 'svstomp', approach: 1.4 } });
mv({ id: 'sv_pralaya', name: 'Trishula Pralaya', vi: 'Bổ Tam Xoa Hủy Diệt — Sóng Cháy Lan Ra', style: 3, dur: 0.92, cancel: 0.62, finisher: true,
  keys: [[0, merge(torso(0, -0.2), LS_CROUCH, AR_HIGH, AL_RISE)], [0.18, merge(torso(0, -0.4), LS_AIR, AR_HIGH, AL_RISE)], [0.36, merge(torso(0, 0.9), LS_PLANT, AR_LOW, AL_FLING, { P: [0, -0.3, 0.1] })], [0.92, SV_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.26, t1: 0.36, a0: 125, a1: -62, roll: PI2, hold: 0.25 }],
  t: 0.36, range: 4.3, arc: 100, dmg: 19, kb: 8, up: 3, react: 'knock', sfx: 'huge', stop: 0.14, shake: 0.9,
  fx: [{ roll: PI2, a0: 130, a1: -66, r: 3.8, w: 1.8, col: 0xff6a1a }, { roll: PI2, a0: 130, a1: -66, r: 4.3, w: 1.4, col: 0xffd060 }],
  extra: { hop: [0.08, 0.34, 1.3], motion: [[0.06, 0.34, 5]], approach: 2.2, special: 'svsmash', flash: 0.36, ring: 0.36 } });

// ======================= RUSH CHAIN (→J): the dance advances =======================
mv({ id: 'sv_linga', name: 'Linga Đột', vi: 'Lao Tới Đâm Xuyên', dur: 0.5, cancel: 0.3,
  keys: [[0, merge(torso(-0.9, 0.1), LS_NATA_L, AR_THRUST_P, AL_GAJA)], [0.14, merge(torso(0.2, 0.55), LS_STEP_R, AR_THRUST, AL_FLING)], [0.5, S1]],
  t: 0.14, range: 4.2, arc: 36, dmg: 9, kb: 4, react: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4, col: 0xffa040 },
  extra: { approach: 4.2, reach: 40, motion: [[0, 0.14, 6.5]], special: 'svstep' } });
sv({ id: 'sv_trangluc', name: 'Ardha Chandra', vi: 'Nửa Trăng Khuyết — Hất Tung', roll: -0.35, a0: -140, a1: 120, t: 0.2, dur: 0.56, cancel: 0.34,
  body0: merge(torso(0.5, -0.15), L_CROUCH_X(), AR_LOW, AL_FLING), body1: merge(torso(-0.7, 0.35), LS_STEP, AR_HIGH, AL_RISE), dmg: 10, kb: 1.5, up: 8, react: 'launch', range: 3.9, arc: 120, sfx: 'heavy',
  extra: { hop: [0.1, 0.3, 0.45], special: 'svlaunch' } });
mv({ id: 'sv_bhairava', name: 'Bhairava Bộc Phá', vi: 'Hai Bước Chồng — Hai Cú Tam Xoa', dur: 0.66, cancel: 0.42,
  keys: [[0, merge(torso(0.8, 0.0), LS_STEP, AR_BACK, AL_GAJA)], [0.18, merge(torso(-0.8, 0.3), LS_STEP_R, AR_THRUST, AL_ABHAYA)], [0.36, merge(torso(0.7, 0.3), LS_STEP, AR_LOW, AL_FLING)], [0.66, S1]],
  hits: [
    { t: 0.18, range: 3.8, arc: 70, dmg: 7, kb: 1.5, react: 'light', stop: 0.04, fx: { thrust: true, roll: 0, a0: 0, a1: 0, col: 0xff7a22 } },
    { t: 0.36, range: 3.9, arc: 110, dmg: 10, kb: 5, react: 'heavy', sfx: 'heavy', stop: 0.08, fx: { roll: 0.3, a0: -120, a1: 110, r: 3.8, col: 0xffc060 } },
  ], arcs: [{ hand: 'R', t0: 0.28, t1: 0.37, a0: -120, a1: 110, roll: 0.3, hold: 0.12 }],
  extra: { approach: 3, motion: [[0, 0.36, 5]], special: 'svstep' } });
mv({ id: 'sv_rudra', name: 'Rudra Giáng', vi: 'Nhảy Cao Bổ Xuống — Tam Xoa Cắm Đất', style: 3, dur: 0.86, cancel: 0.58, finisher: true, armor: true,
  keys: [[0, merge(torso(0, -0.3), LS_CROUCH, AR_HIGH, AL_RISE)], [0.28, merge(torso(0, 0.7), LS_AIR, AR_HIGH, AL_RISE)], [0.4, merge(torso(0, 1.0), LS_PLANT, AR_LOW, AL_FLING)], [0.86, SV_STANCE[3]]],
  dash: [{ t0: 0.22, t1: 0.4, extra: 6, max: 8, dmg: 15, react: 'knock', kb: 8, up: 3 }],
  hop: [0.1, 0.38, 2.2], approach: 2, special: 'svsmash', ring: 0.4 });

// ======================= SIDE CHAIN (↔J): circling dance =======================
sv({ id: 'sv_vong1', name: 'Vòng Vũ Điệu', vi: 'Bước Vòng — Quét Ngang', roll: 0.1, a0: -130, a1: 110, t: 0.18, dur: 0.5, cancel: 0.3,
  body0: merge(torso(-0.9, 0.0), LS_PIVOT, AR_BACK, AL_GAJA), body1: merge(torso(0.9, 0.2), LS_NATA, AR_OUT, AL_FLING), dmg: 8, kb: 3, react: 'heavy', range: 3.8, arc: 140,
  extra: { strafe: [0, 0.18, 5], special: 'svspin' } });
sv({ id: 'sv_vong2', name: 'Tribhanga', vi: 'Ba Khúc Uốn — Quét Thấp Đánh Ngã', roll: 0.03, pitch: 0.7, a0: -135, a1: 105, t: 0.22, dur: 0.58, cancel: 0.36,
  body0: merge(torso(-1.0, 0.3), LS_CROUCH, AR_LOW, AL_GAJA), body1: merge(torso(1.0, 0.5), LS_PLANT, AR_LOW, AL_FLING), dmg: 10, kb: 6, up: -2, react: 'knock', range: 3.9, arc: 160, sfx: 'heavy',
  extra: { special: 'svspin' } });
sv({ id: 'sv_vong3', name: 'Lāsya', vi: 'Điệu Nhẹ — Chém Chéo Từ Cao', roll: -0.65, a0: 120, a1: -105, t: 0.18, dur: 0.5, cancel: 0.3,
  body0: merge(torso(0.8, 0.0), LS_NATA_L, AR_HIGH, AL_RISE), body1: merge(torso(-0.8, 0.3), LS_STEP, AR_LOW, AL_FLING), dmg: 9, kb: 3.5, react: 'heavy', range: 3.9, arc: 120,
  extra: { strafe: [0, 0.16, -5], special: 'svspin' } });
mv({ id: 'sv_ananda', name: 'Ānanda Tāṇḍava', vi: 'Vũ Điệu Hoan Hỷ — Ba Vòng Xoay Liên Hoàn', style: 3, dur: 0.96, cancel: 0.64, finisher: true,
  keys: [[0, merge(torso(0.9, 0.0), LS_PIVOT, AR_BACK, AL_FLING)], [0.3, merge(torso(-0.9, 0.2), LS_NATA, AR_OUT, AL_FLING)], [0.54, merge(torso(0.9, 0.2), LS_NATA_L, AR_OUT, AL_RISE)], [0.96, SV_STANCE[3]]],
  hits: [
    { t: 0.24, range: 3.8, arc: 175, dmg: 6, kb: 1, react: 'light', radial: true, fx: { roll: 0.05, a0: -150, a1: 150, r: 3.6, col: 0xff7a22 } },
    { t: 0.44, range: 3.9, arc: 175, dmg: 7, kb: 1.5, react: 'heavy', radial: true, fx: { roll: 0.05, a0: 150, a1: -150, r: 3.8, col: 0xffc060 } },
    { t: 0.66, range: 4.2, arc: 175, dmg: 11, kb: 8, up: 4, react: 'knock', radial: true, sfx: 'huge', stop: 0.12, shake: 0.7, fx: { roll: 0.05, a0: -150, a1: 150, r: 4.2, w: 1.6, col: 0xffe090 } },
  ], arcs: [{ hand: 'R', t0: 0.14, t1: 0.25, a0: -150, a1: 150, roll: 0.05, hold: 0.05 }, { hand: 'R', t0: 0.34, t1: 0.45, a0: 150, a1: -150, roll: 0.05, hold: 0.05 }, { hand: 'R', t0: 0.56, t1: 0.67, a0: -150, a1: 150, roll: 0.05, hold: 0.12 }],
  extra: { spin: [0.05, 0.7, 3], special: 'svdance', ring: 0.66 } });

// ======================= AIR: tandava in the sky =======================
const airSlash = (id: string, name: string, vi: string, roll: number, a0: number, a1: number, dmg: number, up: number) => sv({ id, name, vi, style: 1, roll, a0, a1, t: 0.17, dur: 0.46, cancel: 0.28,
  body0: merge(torso(roll > 0 ? -0.9 : 0.9, 0.0), LS_AIR, AR_BACK, AL_FLING), body1: merge(torso(roll > 0 ? 0.8 : -0.8, 0.25), LS_AIR, AR_OUT, AL_RISE), dmg, kb: 2, up, react: 'heavy', range: 3.9, arc: 140,
  extra: { air: true, hover: true, approach: 2.4, special: 'svspin' } });
airSlash('sv_air1', 'Phi Thiên Vũ', 'Chém Xoay Trên Không', -0.7, 120, -100, 8, 3);
airSlash('sv_air2', 'Phi Thiên Nghịch', 'Nhát Ngược Giữ Trên Không', 0.7, -115, 100, 8, 2);
airSlash('sv_air3', 'Phi Thiên Hoành', 'Quét Ngang Rộng', 0.05, -140, 100, 10, 3);
mv({ id: 'sv_air4', name: 'Giậm Trời Giáng Đất', vi: 'Lao Xuống Giậm Chân', style: 3, dur: 0.78, cancel: 0.52, air: true, special: 'svdive', finisher: true,
  keys: [[0, merge(torso(0, -0.4), LS_AIR, AR_HIGH, AL_RISE)], [0.2, merge(torso(0, 1.0), LS_STOMP_UP, AR_LOW, AL_FLING)], [0.78, SV_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 130, a1: -70, roll: PI2, hold: 0.3 }], vy: [0.14, -30], flash: 0.16,
  t: 0.18, range: 3.9, arc: 100, dmg: 12, kb: 3, up: -14, react: 'slam', sfx: 'heavy', stop: 0.08, fx: { roll: PI2, a0: 130, a1: -70, r: 3.8, col: 0xff6a1a, w: 1.5 } });

// ======================= DEFENCE: Abhaya Mudra — stillness that eats a blow =======================
mv({ id: 'sv_phan', name: 'Abhaya Mudra', vi: 'Ấn Vô Úy — Hấp Thụ Đòn Vào Mắt Thứ Ba', dur: 0.6, cancel: 0.46, extra: { special: 'svparry' },
  keys: [[0, merge(torso(-0.1, 0.0), LS_PLANT, AR_UPRIGHT, AL_ABHAYA)], [0.1, SV_PARRY], [0.6, S1]] });
mv({ id: 'sv_phankich', name: 'Rudra Phản Chiếu', vi: 'Nhát Phản Chiếu — Trả Lại Bằng Lửa', style: 3, dur: 0.76, cancel: 0.5, finisher: true, armor: true, invuln: [0, 0.18],
  keys: [[0, merge(torso(0.9, 0.0), LS_PIVOT, AR_BACK, AL_FLING)], [0.17, merge(torso(-0.7, 0.5), LS_STEP, AR_THRUST, AL_ABHAYA)], [0.76, SV_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.07, t1: 0.17, a0: 130, a1: -110, roll: -0.75, hold: 0.2 }],
  t: 0.17, range: 4.3, arc: 110, dmg: 21, kb: 9, up: 5, react: 'knock', sfx: 'huge', stop: 0.14, shake: 0.8,
  fx: [{ roll: -0.75, a0: 130, a1: -112, r: 4.2, w: 1.8, col: 0xffd060 }, { roll: -0.75, a0: 130, a1: -112, r: 3.9, w: 1.4, col: 0xff4a10 }],
  extra: { motion: [[0, 0.17, 8]], approach: 2.4, reach: 40, slowmo: [0.17, 0.3, 0.3], special: 'svcounter' } });
sv({ id: 'sv_ap', name: 'Bước Gấp Điệu', vi: 'Áp Sát Chém Nhanh', roll: -0.3, a0: 100, a1: -110, t: 0.12, dur: 0.42, cancel: 0.24,
  body0: merge(torso(0.8, 0.2), LS_NATA, AR_BACK, AL_FLING), body1: merge(torso(-0.6, 0.4), LS_STEP, AR_LOW, AL_GAJA), dmg: 8, kb: 3.5, react: 'heavy', range: 3.8, arc: 110,
  extra: { approach: 4, reach: 40, motion: [[0, 0.12, 6]] } });
mv({ id: 'sv_damaru', name: 'Damaru Chấn', vi: 'Tiếng Trống Phá Thế — Chấn Động Mọi Phía', style: 3, dur: 1.0, cancel: 0.7, finisher: true, armor: true,
  keys: [[0, merge(torso(0.3, -0.2), LS_PLANT, AR_UPRIGHT, AL_RISE)], [0.4, merge(torso(0, -0.3), LS_STOMP_UP, AR_HIGH, AL_RISE)], [0.52, merge(torso(0, 0.6), LS_PLANT, AR_LOW, AL_FLING)], [1.0, SV_STANCE[3]]],
  t: 0.52, range: 6.2, arc: 180, radial: true, dmg: 22, kb: 11, up: 4, react: 'knock', sfx: 'huge', stop: 0.16, shake: 1.0,
  extra: { special: 'svdamaru', flash: 0.52, ring: 0.52, hop: [0.2, 0.5, 0.6] } });

// ======================= SKILLS (K) =======================
mv({ id: 'sv_song', name: 'Shula Chấn', vi: 'Vung Tam Xoa — Sóng Xung Kích Cắt Đất', style: 1, dur: 0.72, cancel: 0.46, skill: true, cd: 4,
  keys: [[0, merge(torso(-0.9, 0.0), LS_NATA, AR_BACK, AL_GAJA)], [0.28, merge(torso(0.9, 0.3), LS_PLANT, AR_LOW, AL_FLING)], [0.72, S1]],
  arcs: [{ hand: 'R', t0: 0.18, t1: 0.29, a0: -145, a1: 105, roll: 0.12, hold: 0.2 }],
  t: 0.29, range: 3.6, arc: 120, dmg: 7, kb: 3, react: 'heavy', fx: { roll: 0.12, a0: -145, a1: 105, r: 3.8, col: 0xff7a22, w: 1.4 },
  extra: { special: 'svwave', approach: 0 } });
mv({ id: 'sv_netra', name: 'Trinetra', vi: 'Mở Nhãn Thứ Ba — Tia Thiêu Phá Giáp (30 Nhãn Lực)', style: 1, dur: 1.15, cancel: 0.86, skill: true, cd: 6, armor: true,
  keys: [[0, merge(torso(0, 0.0), LS_PLANT, AR_UPRIGHT, AL_ABHAYA)], [0.3, merge(torso(0, -0.1), LS_PLANT, AR_UPRIGHT, { armL: [-1.7, -0.1, 0.25], elbowL: [-0.9, 0, 0], handL: [-0.2, 0, 0] }, { head: [-0.12, 0, 0] })], [0.95, merge(torso(0, -0.1), LS_PLANT, AR_UPRIGHT, AL_ABHAYA)], [1.15, S1]],
  extra: { special: 'svnetra', approach: 0 } });
mv({ id: 'sv_bhasma', name: 'Bhasma Bạo', vi: 'Tro Thiêng Bùng Nổ — Đẩy Lùi, Bỏng Cháy', style: 1, dur: 0.7, cancel: 0.46, skill: true, cd: 7,
  keys: [[0, merge(torso(0.3, -0.1), LS_CROUCH, AR_UPRIGHT, AL_GAJA)], [0.2, merge(torso(0, 0.2), LS_PLANT, AR_OUT, AL_FLING)], [0.7, S1]],
  t: 0.2, range: 5.2, arc: 180, radial: true, dmg: 11, kb: 9, up: 2, react: 'heavy', sfx: 'heavy', stop: 0.08, shake: 0.5,
  extra: { special: 'svbhasma', invuln: [0, 0.14], ring: 0.2 } });
mv({ id: 'sv_lingam', name: 'Lingam Hỏa Trụ', vi: 'Lao Đâm Cắm Trụ Lửa', style: 1, dur: 0.78, cancel: 0.52, skill: true, cd: 6,
  keys: [[0, merge(torso(-0.9, 0.0), LS_NATA_L, AR_THRUST_P, AL_GAJA)], [0.22, merge(torso(0.2, 0.6), LS_STEP, AR_THRUST, AL_FLING)], [0.78, S1]],
  dash: [{ t0: 0.2, t1: 0.38, extra: 6.5, max: 8.5, dmg: 13, react: 'knock', kb: 6, up: 5 }], approach: 0, special: 'svlingam', ring: 0.38 });
mv({ id: 'sv_ha', name: 'Thiên Địa Chấn', vi: 'Đáp Xuống — Vòng Lửa Lan Rộng', style: 3, dur: 0.82, cancel: 0.56, skill: true, cd: 5, air: true, special: 'svdive',
  keys: [[0, merge(torso(0, -0.4), LS_AIR, AR_HIGH, AL_RISE)], [0.2, merge(torso(0, 1.0), LS_STOMP_UP, AR_LOW, AL_FLING)], [0.82, SV_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 130, a1: -70, roll: PI2, hold: 0.3 }], vy: [0.12, -34], flash: 0.16,
  t: 0.18, range: 4.4, arc: 140, dmg: 14, kb: 4, up: -16, react: 'slam', sfx: 'heavy', stop: 0.1, shake: 0.7, fx: { roll: PI2, a0: 130, a1: -70, r: 4.2, col: 0xff5a10, w: 1.7 } });
mv({ id: 'sv_tandava', name: 'Tāṇḍava Khởi Vũ', vi: 'Khởi Điệu Tandava — Chiến Trường Chuyển Nhịp (60 Nhãn Lực)', style: 3, dur: 1.1, cancel: 0.8, skill: true, cd: 10,
  keys: [[0, merge(torso(0.3, -0.1), LS_CROUCH, AR_UPRIGHT, AL_GAJA)], [0.4, merge(torso(0, -0.3), LS_STOMP_UP, AR_HIGH, AL_RISE)], [0.62, merge(torso(0, 0.4), LS_PLANT, AR_LOW, AL_FLING)], [1.1, SV_STANCE[3]]],
  extra: { special: 'svtandava', approach: 0, ring: 0.6 } });
// registered for the move book; the Ōgi itself is a scripted state (see shiva.ts)
mv({ id: 'sv_ult', name: 'Ōgi: Nataraja Tāṇḍava · Pralaya', vi: 'Vũ Điệu Tận Thế Giữa Vòng Lửa Vũ Trụ — Tái Lập Cục Diện', dur: 0.1, cancel: 0.1, keys: [[0, S1]] });
function L_CROUCH_X(): Pose { return LS_CROUCH; }

export const SV_CHAINS = {
  base: ['sv_pada', 'sv_chakra', 'sv_tala', 'sv_pralaya'],
  rush: ['sv_linga', 'sv_trangluc', 'sv_bhairava', 'sv_rudra'],
  side: ['sv_vong1', 'sv_vong2', 'sv_vong3', 'sv_ananda'],
  air: ['sv_air1', 'sv_air2', 'sv_air3', 'sv_air4'],
};
export const SV_HUD_SKILLS = [
  { id: 'sv_song', key: 'K' }, { id: 'sv_netra', key: '→K' }, { id: 'sv_bhasma', key: '←K' },
  { id: 'sv_lingam', key: 'Lướt+K' }, { id: 'sv_ha', key: 'Không+K' }, { id: 'sv_tandava', key: 'Giữ K' },
];
export const SV_COST: Record<string, number> = { sv_netra: 30, sv_tandava: 60 };
export const SV_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Tala Bốn Nhịp (J)', items: SV_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Vũ Điệu Tiến Bước (→ + J)', items: SV_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Vòng Xoay (↔ + J)', items: SV_CHAINS.side.map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Tandava Trên Không', items: [{ input: 'Air J ×1-3', id: 'sv_air1' }, { input: 'Air J ×3', id: 'sv_air3' }, { input: 'Air J ×4', id: 'sv_air4' }] },
  { group: 'Ấn & Phản Chiếu', items: [{ input: '← J (đúng nhịp)', id: 'sv_phan' }, { input: 'J sau khi đỡ chuẩn', id: 'sv_phankich' }, { input: 'J sau khi lướt / chạy', id: 'sv_ap' }, { input: 'Giữ J', id: 'sv_damaru' }] },
  { group: 'Thần Kỹ Shiva (K)', items: SV_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
  { group: 'Tuyệt Kỹ', items: [{ input: 'F / L khi đầy Ōgi', id: 'sv_ult' }] },
];
