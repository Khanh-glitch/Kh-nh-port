import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, mirror, L_STAND, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK, A_HIGH_R, A_THRUST_PREP_R, A_THRUST_R, A_OUT, A_LOW_R, A_BACK_R, A_CROSSED_IDLE, A_GUARD_R } from './poses';
import type { Pose } from './rig';

// ===================================================================================
//  KAGETSU — motion language: precise, fluid, economical. Light pivot stance, glaive in the
//  lead hand, free hand always ready to catch, push or seal. Pivots, slides, rotating kicks.
// ===================================================================================
const KA_L: Pose = { armL: [0.1, 0.1, 0.38], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };
const KA_SEAL: Pose = { armL: [-1.3, -0.6, 0.3], elbowL: [-1.7, 0, 0], handL: [0.4, 0, 0.3] };
const KA_REACH_L: Pose = { armL: [-1.5, -0.2, 0.2], elbowL: [-0.2, 0, 0], handL: [-0.5, 0, 0] };
export const L_KST: Pose = { thighL: [-0.4, 0, 0.16], kneeL: [0.6, 0, 0], footL: [-0.2, 0, -0.1], thighR: [0.22, 0, -0.2], kneeR: [0.36, 0, 0], footR: [-0.5, 0, 0.14], P: [0, -0.08, 0] };
const L_PIVOT: Pose = { thighL: [-0.55, 0, 0.32], kneeL: [0.8, 0, 0], footL: [-0.3, 0, -0.3], thighR: [0.1, 0, -0.36], kneeR: [0.5, 0, 0], footR: [-0.4, 0, 0.3], P: [0, -0.14, 0] };
const L_HIKICK: Pose = { thighL: [-0.02, 0, 0.08], kneeL: [0.12, 0, 0], footL: [-0.1, 0, 0], thighR: [-1.6, 0, -0.1], kneeR: [0.2, 0, 0], footR: [0.8, 0, 0], P: [0, -0.04, 0] };
const L_KICK_SIDE: Pose = { thighL: [-0.02, 0, 0.08], kneeL: [0.12, 0, 0], footL: [-0.1, 0, 0], thighR: [-0.6, 0, -1.35], kneeR: [0.15, 0, 0], footR: [0.4, 0, 0], P: [0, -0.04, 0] };
const L_SWEEP: Pose = { thighL: [-1.2, 0, 0.1], kneeL: [1.9, 0, 0], footL: [-0.4, 0, 0], thighR: [-0.5, 0, -1.2], kneeR: [0.1, 0, 0], footR: [0, 0, 0], P: [0, -0.5, 0] };

export const KST: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, A_CROSSED_IDLE),
  1: merge(torso(-0.3, 0.1), L_KST, A_GUARD_R, KA_L),
  2: merge(torso(-0.2, 0.14), L_KST, A_LOW_R, KA_L),
  3: merge(torso(-0.25, 0.14), L_KST, A_GUARD_R, KA_SEAL),
};
const S1 = KST[1];

const CV = 0xc58bff, WH = 0xffffff, PK = 0xe4c8ff, FR = 0xff8a4a;
const ks = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef =>
  slash({ style: 1, hand: 'R', end: S1, col: PK, r: 3.3, ...o, extra: { approach: 3.0, ...(o.extra || {}) } } as SlashOpts);

// ======================= BASE CHAIN (glaive) =======================
add(ks({ id: 'k_ichi', name: 'Nguyệt Đao · Nhất', vi: 'Bán Nguyệt Trảm', roll: -0.6, a0: 115, a1: -120, t: 0.13, dur: 0.48, cancel: 0.26, body0: merge(torso(0.9, 0), L_KST, KA_L), body1: merge(torso(-0.9, 0.3), L_LUNGE, KA_L), dmg: 9, kb: 3, range: 4.2, arc: 115 }));
add(ks({ id: 'k_ni', name: 'Nguyệt Đao · Nhị', vi: 'Nghịch Nguyệt Trảm', roll: 0.45, a0: -120, a1: 90, t: 0.12, dur: 0.46, cancel: 0.25, body0: merge(torso(-0.9, 0.1), L_KST, KA_L), body1: merge(torso(0.85, 0.25), L_LUNGE_R, KA_L), dmg: 10, kb: 3, up: 1, range: 4.3, arc: 120 }));
add(ks({ id: 'k_san', name: 'Nguyệt Đao · Tam', vi: 'Xoay Nguyệt Quét Ngang', roll: 0.05, a0: -135, a1: 90, t: 0.2, dur: 0.62, cancel: 0.4, col: CV, r: 3.8, body0: merge(torso(-1.0, 0), L_WIDE, KA_L), body1: merge(torso(1.0, 0.3), L_WIDE, KA_L), dmg: 13, kb: 8, react: 'knock', sfx: 'heavy', stop: 0.1, shake: 0.4, range: 5.0, arc: 160 }));
add({
  id: 'k_yon', name: 'Hiken: Nguyệt Quang Thăng', vi: 'Trăng Lưỡi Liềm Bay Lên', style: 1, dur: 0.92, cancel: 0.62, finisher: true,
  keys: [[0, merge(torso(0, -0.2), L_CROUCH, A_LOW_R, KA_L)], [0.2, merge(torso(0.2, -0.3), L_TUCK, A_LOW_R, KA_L)], [0.34, merge(torso(0, 0.85), L_LUNGE, A_HIGH_R, KA_L)], [0.92, S1]],
  arcs: [{ hand: 'R', t0: 0.22, t1: 0.33, a0: -60, a1: 140, roll: Math.PI / 2, hold: 0.15 }],
  hop: [0.1, 0.4, 1.5], motion: [[0.06, 0.32, 5]], approach: 3.2,
  hits: [{ t: 0.33, range: 4.6, arc: 90, dmg: 15, kb: 3, up: 11, react: 'launch', stop: 0.13, shake: 0.6, sfx: 'huge', fx: [{ roll: Math.PI / 2, a0: -60, a1: 140, r: 3.4, w: 1.4, col: CV }, { roll: Math.PI / 2, a0: -60, a1: 140, r: 3.9, w: 1.6, col: WH }] }],
  proj: [{ t: 0.34, kind: 'airBlade', dmg: 12, speed: 30, range: 20, react: 'heavy' }], ring: 0.34,
});

// ======================= RUSH CHAIN (→J): thrust → double cut → rotating kick flurry → moon cleave =======================
add({
  id: 'k_tsuki', name: 'Nguyệt Đao · Xuyên', vi: 'Xuyên Tâm Nguyệt', style: 1, dur: 0.5, cancel: 0.28,
  keys: [[0, merge(torso(-0.7, 0.15), L_KST, A_THRUST_PREP_R, KA_L)], [0.13, merge(torso(0.2, 0.5), L_LUNGE, A_THRUST_R, KA_L)], [0.5, S1]],
  hits: [{ t: 0.13, range: 5.2, arc: 36, dmg: 11, kb: 5, react: 'heavy', stop: 0.07, sfx: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.2, col: PK } }],
  approach: 3.6, reach: 42, motion: [[0, 0.13, 5]],
});
add({
  id: 'k_ren', name: 'Nguyệt Đao · Song Trảm', vi: 'Liên Hoàn Nguyệt Ảnh', style: 1, dur: 0.62, cancel: 0.4,
  keys: [[0, merge(torso(0.8, 0.1), L_KST, KA_L)], [0.18, merge(torso(-0.8, 0.3), L_LUNGE, KA_L)], [0.33, merge(torso(0.8, 0.3), L_LUNGE_R, KA_L)], [0.62, S1]],
  arcs: [{ hand: 'R', t0: 0.07, t1: 0.18, a0: 110, a1: -110, roll: -0.8 }, { hand: 'R', t0: 0.22, t1: 0.33, a0: -110, a1: 100, roll: 0.7, hold: 0.1 }],
  hits: [
    { t: 0.18, range: 4.1, arc: 105, dmg: 8, kb: 1.5, react: 'light', stop: 0.04, fx: { roll: -0.8, a0: 110, a1: -115, r: 3.1, col: PK } },
    { t: 0.33, range: 4.3, arc: 110, dmg: 11, kb: 5, react: 'heavy', stop: 0.08, sfx: 'heavy', fx: { roll: 0.7, a0: -115, a1: 105, r: 3.4, col: CV, w: 1.2 } },
  ],
  motion: [[0, 0.33, 3.5]], approach: 3.2,
});
add({
  id: 'k_sen', name: 'Tứ Liên Cước', vi: 'Cước Xoay Bốn Nhịp', style: 3, dur: 0.88, cancel: 0.58, martial: true,
  keys: [[0, merge(torso(0.7, 0.0), L_PIVOT, KA_L, A_LOW_R)], [0.14, merge(torso(-0.9, 0.2), L_HIKICK, KA_L, A_LOW_R)], [0.3, merge(torso(0.9, 0.2), L_KICK_SIDE, KA_L, A_LOW_R)], [0.46, merge(torso(-0.9, 0.2), L_HIKICK, KA_L, A_LOW_R)], [0.62, merge(torso(1.2, 0.3), L_KICK_SIDE, KA_L, A_LOW_R)], [0.88, S1]],
  hits: [
    { t: 0.14, range: 3.4, arc: 90, dmg: 5, kb: 1, react: 'light', stop: 0.03, vfx: 'kick' },
    { t: 0.3, range: 3.4, arc: 90, dmg: 5, kb: 1, react: 'light', stop: 0.03, vfx: 'kick' },
    { t: 0.46, range: 3.5, arc: 90, dmg: 6, kb: 2, react: 'light', stop: 0.04, vfx: 'kick' },
    { t: 0.62, range: 3.7, arc: 100, dmg: 9, kb: 8, up: 2, react: 'knock', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'kickHeavy' },
  ],
  motion: [[0, 0.62, 3]], approach: 2.6, spin: [0.1, 0.7, 1],
});
add({
  id: 'k_kuro', name: 'Hiken: Nguyệt Thực Trảm', vi: 'Trăng Khuyết Cắt Đôi Chiến Trường', style: 1, dur: 0.84, cancel: 0.56, finisher: true,
  keys: [[0, merge(torso(0.7, 0.2), L_CROUCH, A_OUT)], [0.36, merge(torso(0, 0.2), L_WIDE, A_OUT)], [0.84, S1]],
  spin: [0.05, 0.38, -1], approach: 2.8,
  hits: [
    { t: 0.18, range: 4.5, arc: 180, radial: true, dmg: 8, kb: 1.5, react: 'light', fx: { roll: 0.05, a0: 180, a1: -180, r: 3.4, col: PK } },
    { t: 0.34, range: 4.8, arc: 180, radial: true, dmg: 13, kb: 9, up: 3, react: 'knock', stop: 0.12, shake: 0.5, sfx: 'huge', fx: [{ roll: -0.05, a0: 180, a1: -180, r: 4, w: 1.4, col: CV }] },
  ],
  proj: [{ t: 0.36, kind: 'airBlade', count: 3, spread: 0.5, dmg: 9, speed: 26, range: 16, react: 'heavy' }], ring: 0.34,
});

// ======================= SIDE CHAIN (↔J): pivots and grapples =======================
add(ks({ id: 'k_ryu', name: 'Lưu Nguyệt Ảnh', vi: 'Trượt Né Rồi Chém', roll: 0.2, a0: -125, a1: 80, t: 0.15, dur: 0.5, cancel: 0.28, body0: merge(torso(-0.9, 0.15), L_WIDE, KA_L), body1: merge(torso(0.8, 0.25), L_KST, KA_L), dmg: 10, kb: 3, range: 4.3, arc: 115, extra: { strafe: [0, 0.2, 9] } }));
add(ks({ id: 'k_ryu2', name: 'Nghịch Nguyệt Ảnh', vi: 'Đổi Trụ Chém Ngược', roll: -0.45, a0: 100, a1: -115, t: 0.15, dur: 0.5, cancel: 0.28, body0: merge(torso(0.9, 0.15), L_WIDE, KA_L), body1: merge(torso(-0.8, 0.25), L_KST, KA_L), dmg: 11, kb: 3.5, range: 4.4, arc: 115, extra: { strafe: [0, 0.2, -9] } }));
add({
  id: 'k_sweep', name: 'Quét Cước Hạ Bàn', vi: 'Gạt Chân Ngã Xuống', style: 3, dur: 0.66, cancel: 0.42, martial: true,
  keys: [[0, merge(torso(0.5, 0.0), L_CROUCH, KA_L, A_LOW_R)], [0.2, merge(torso(-0.9, 0.2), L_SWEEP, KA_L, A_LOW_R)], [0.66, S1]],
  hits: [{ t: 0.2, range: 3.6, arc: 130, radial: true, dmg: 9, kb: 5, up: 4, react: 'launch', stop: 0.08, sfx: 'heavy', vfx: 'kick' }],
  spin: [0.06, 0.28, 1], approach: 2.4,
});
add({
  id: 'k_throw', name: 'Bắt Ảnh · Quật Nguyệt', vi: 'Túm, Xoay Người, Quật Xuống', style: 3, dur: 0.95, cancel: 0.64, finisher: true, martial: true, special: 'throw', invuln: [0.1, 0.5],
  keys: [[0, merge(torso(-0.3, 0.1), L_KST, KA_REACH_L, A_LOW_R)], [0.16, merge(torso(0.2, 0.4), L_LUNGE, KA_REACH_L, A_LOW_R)], [0.5, merge(torso(0.9, 0.3), L_WIDE, { armL: [-2.4, 0, 0.3], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] }, A_LOW_R)], [0.62, merge(torso(-0.6, 0.8), L_LUNGE, { armL: [-0.9, 0, 0.2], elbowL: [-0.2, 0, 0] }, A_LOW_R)], [0.95, S1]],
  approach: 2.6,
});

// ======================= BACK (←J): Moon-Eye read → counter =======================
add({
  id: 'k_read', name: 'Nguyệt Nhãn · Đọc Thế', vi: 'Đọc Quỹ Đạo — Chờ Sơ Hở', style: 3, dur: 0.85, cancel: 0.6, special: 'read',
  keys: [[0, merge(torso(-0.2, 0), L_PIVOT, KA_SEAL, { armR: [-0.3, 0.2, -0.4], elbowR: [-0.7, 0, 0], handR: [0, 0, 0] })], [0.12, merge(torso(-0.2, 0), L_PIVOT, KA_SEAL, { armR: [-0.3, 0.2, -0.4], elbowR: [-0.7, 0, 0], handR: [0, 0, 0] })], [0.85, S1]],
  motion: [[0, 0.12, -2]], rate: 30,
});
add({
  id: 'k_riposte', name: 'Phản Kích · Nguyệt Hồi', vi: 'Biến Mất, Xuất Hiện Sau Lưng', style: 1, dur: 0.88, cancel: 0.58, special: 'counter', invuln: [0, 0.5], cine: true,
  keys: [[0, merge(torso(-0.9, 0.3), L_CROUCH, A_HIGH_R, KA_L)], [0.2, merge(torso(0.9, 0.45), L_LUNGE, A_LOW_R, KA_L)], [0.88, S1]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.21, a0: 120, a1: -100, roll: -0.8, hold: 0.1 }],
  hits: [{ t: 0.21, range: 4.5, arc: 120, dmg: 18, kb: 2, up: 10, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge',
    fx: [{ roll: -0.8, a0: 125, a1: -105, r: 3.5, w: 1.5, col: CV }, { roll: Math.PI / 2, a0: -80, a1: 130, r: 4, col: WH, w: 1.5 }] }],
  slowmo: [0.21, 0.45, 0.25],
});

// ======================= AIR =======================
add(ks({ id: 'k_air1', name: 'Không Nguyệt I', vi: 'Nguyệt Trảm Trên Không I', roll: 0.1, a0: -110, a1: 70, t: 0.1, dur: 0.4, cancel: 0.2, body0: merge(torso(-0.7, 0.1), L_AIR, KA_L), body1: merge(torso(0.6, 0.2), L_AIR, KA_L), dmg: 7, kb: 1, up: 5.5, range: 4, arc: 120, extra: { air: true, hover: true, approach: 3 } }));
add(ks({ id: 'k_air2', name: 'Không Nguyệt II', vi: 'Nguyệt Trảm Trên Không II', roll: -0.6, a0: 100, a1: -110, t: 0.1, dur: 0.4, cancel: 0.2, body0: merge(torso(0.7, 0.1), L_TUCK, KA_L), body1: merge(torso(-0.6, 0.2), L_AIR, KA_L), dmg: 7, kb: 1, up: 5.5, range: 4, arc: 120, extra: { air: true, hover: true, approach: 3 } }));
add({
  id: 'k_air3', name: 'Không Nguyệt III', vi: 'Xoáy Cước Trên Không', style: 3, dur: 0.5, cancel: 0.3, air: true, hover: true, martial: true,
  keys: [[0, merge(torso(0.4, 0.1), L_TUCK, KA_L, A_LOW_R)], [0.3, merge(torso(0, 0.1), L_KICK_SIDE, KA_L, A_LOW_R)], [0.5, merge(S1, L_AIR)]],
  spin: [0.03, 0.3, 1],
  hits: [{ t: 0.12, range: 3.8, arc: 180, radial: true, dmg: 5, kb: 0.5, up: 5.5, react: 'light', vfx: 'kick' }, { t: 0.26, range: 3.9, arc: 180, radial: true, dmg: 7, kb: 2, up: 6, react: 'light', vfx: 'kick' }],
});
add({
  id: 'k_dive', name: 'Nguyệt Hạ Trảm', vi: 'Trăng Rơi Xuống Chiến Trường', style: 1, dur: 0.78, cancel: 0.5, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.3), L_TUCK, A_HIGH_R, KA_L)], [0.14, merge(torso(0, 0.9), L_AIR, A_LOW_R, KA_L)], [0.78, S1]],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.15, a0: 120, a1: -60, roll: Math.PI / 2, hold: 0.2 }],
  hits: [{ t: 0.14, range: 3.8, arc: 90, dmg: 12, kb: 2, up: -18, react: 'slam', stop: 0.08, sfx: 'heavy', fx: [{ roll: Math.PI / 2, a0: 120, a1: -60, r: 3.3, col: CV }] }],
  vy: [0.12, -27], proj: [{ t: 0.3, kind: 'airBlade', count: 2, spread: 1.4, dmg: 9, speed: 26, range: 12, react: 'heavy' }],
});

// ======================= CONTEXT: shadow step =======================
add({
  id: 'k_shadow', name: 'Ảnh Bộ · Trảm', vi: 'Lướt Qua Rồi Chém', style: 1, dur: 0.58, cancel: 0.32, invuln: [0, 0.2],
  keys: [[0, merge(torso(-0.3, 0.5), L_LUNGE, A_BACK_R, KA_L)], [0.18, merge(torso(0.6, 0.4), L_LUNGE, A_OUT)], [0.58, S1]],
  dash: [{ t0: 0.03, t1: 0.17, extra: 3.2, max: 11, dmg: 13, react: 'heavy', kb: 4 }], rate: 24,
});

// ======================= SKILLS (K) =======================
add({
  id: 'k_fire', name: 'Nguyệt Hỏa Cầu', vi: 'Hỏa Cầu Nguyệt Diễm', style: 3, dur: 0.95, cancel: 0.66, skill: true, cd: 5, special: 'cast',
  keys: [[0, merge(torso(-0.3, 0.0), L_KST, KA_SEAL, A_LOW_R)], [0.34, merge(torso(0.2, 0.2), L_PIVOT, { armR: [-1.45, 0.3, -0.2], elbowR: [-0.2, 0, 0], handR: [-0.5, 0, 0] }, KA_SEAL)], [0.95, S1]],
  proj: [{ t: 0.4, kind: 'fireball', dmg: 20, speed: 23, range: 26, react: 'heavy' }], flash: 0.4,
});
add({
  id: 'k_thorn', name: 'Thạch Nguyệt Trào Dâng', vi: 'Gai Đá Trào Lên Từ Lòng Đất', style: 3, dur: 1.0, cancel: 0.7, skill: true, cd: 6, special: 'thorns',
  keys: [[0, merge(torso(-0.2, 0.0), L_KST, KA_SEAL, A_LOW_R)], [0.3, merge(torso(0, 0.3), L_PIVOT, { armR: [-0.4, 0.2, -0.3], elbowR: [-0.5, 0, 0], handR: [0.4, 0, 0] }, { armL: [-0.4, 0, 0.3], elbowL: [-0.5, 0, 0], handL: [0.4, 0, 0] })], [1.0, S1]],
  hits: [{ t: 0.4, range: 11, arc: 28, dmg: 18, kb: 3, up: 9, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'thorns' }],
});
add({
  id: 'k_dragon', name: 'Huyết Nguyệt Hỏa Long', vi: 'Rồng Lửa Nguyệt Thực', style: 3, dur: 1.05, cancel: 0.72, skill: true, cd: 7, special: 'cast',
  keys: [[0, merge(torso(-0.3, 0.0), L_KST, KA_SEAL, A_LOW_R)], [0.4, merge(torso(0.3, 0.3), L_PIVOT, { armR: [-1.5, 0.2, -0.2], elbowR: [-0.15, 0, 0], handR: [-0.6, 0, 0] }, { armL: [-1.5, -0.2, 0.2], elbowL: [-0.15, 0, 0], handL: [-0.6, 0, 0] })], [1.05, S1]],
  proj: [{ t: 0.46, kind: 'dragonFire', dmg: 26, speed: 21, range: 28, react: 'knock' }], flash: 0.46,
});
add({
  id: 'k_clone', name: 'Hư Ảnh Triển Khai', vi: 'Triệu Gọi Phân Thân Từ Gương Nguyệt', style: 3, dur: 0.8, cancel: 0.5, skill: true, cd: 9, special: 'clone',
  keys: [[0, merge(torso(0, 0), L_KST, KA_SEAL, KA_SEAL)], [0.28, merge(torso(0, 0.1), L_PIVOT, { armR: [-1.3, 0.6, -0.3], elbowR: [-1.5, 0, 0], handR: [0.3, 0, 0] }, KA_SEAL)], [0.8, S1]],
  ring: 0.28,
});
add({
  id: 'k_swap', name: 'Hoán Vị Hư Ảnh', vi: 'Đổi Chỗ Với Phân Thân, Đánh Từ Bất Ngờ', style: 1, dur: 0.78, cancel: 0.5, skill: true, cd: 6, special: 'swap', invuln: [0, 0.25],
  keys: [[0, merge(torso(-0.3, 0.1), L_KST, KA_SEAL, A_LOW_R)], [0.26, merge(torso(0.8, 0.4), L_LUNGE, A_LOW_R, KA_L)], [0.78, S1]],
  arcs: [{ hand: 'R', t0: 0.16, t1: 0.27, a0: -110, a1: 100, roll: 0.5, hold: 0.1 }],
  hits: [{ t: 0.27, range: 4.4, arc: 120, dmg: 14, kb: 6, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'heavy', fx: [{ roll: 0.5, a0: -115, a1: 105, r: 3.5, col: CV, w: 1.3 }] }],
});
add({
  id: 'k_phantom', name: 'Ảnh Bộ Liên Trảm', vi: 'Xuyên Qua Rồi Ba Ảnh Cùng Chém', style: 1, dur: 0.95, cancel: 0.6, skill: true, cd: 8, invuln: [0.04, 0.4], special: 'phantom',
  keys: [[0, merge(torso(-0.5, 0.4), L_CROUCH, A_THRUST_PREP_R, KA_L)], [0.16, merge(torso(0.3, 0.5), L_LUNGE, A_THRUST_R, KA_L)], [0.42, merge(torso(-0.9, 0.3), L_LUNGE_R, A_OUT)], [0.95, S1]],
  dash: [{ t0: 0.06, t1: 0.18, extra: 3.4, max: 13, dmg: 14, react: 'heavy', kb: 3 }],
  hits: [{ t: 0.42, range: 4.4, arc: 160, radial: true, dmg: 14, kb: 7, up: 3, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'huge', fx: [{ roll: 0.05, a0: 180, a1: -180, r: 3.8, col: CV, w: 1.4 }] }],
  rate: 26,
});
add({
  id: 'k_meteor', name: 'Nguyệt Thạch Giáng', vi: 'Thiên Thạch Rơi Quanh Kẻ Địch', style: 3, dur: 0.95, cancel: 0.62, skill: true, cd: 10, air: true, hover: true, special: 'meteor',
  keys: [[0, merge(torso(0, -0.1), L_AIR, { armR: [-2.6, 0.2, -0.4], elbowR: [-0.5, 0, 0], handR: [0, 0, 0] }, KA_SEAL)], [0.3, merge(torso(0, 0.3), L_AIR, { armR: [-1.4, 0, -0.2], elbowR: [-0.1, 0, 0], handR: [-0.5, 0, 0] }, KA_SEAL)], [0.95, S1]],
});
add({
  id: 'k_colossus', name: 'Thần Giáp Nguyệt Cương', vi: 'Triệu Hoán Chiến Thần Giáp Năng Lượng', style: 3, dur: 1.5, cancel: 1.0, skill: true, cd: 18, special: 'colossus',
  keys: [[0, merge(torso(0, 0), L_KST, KA_SEAL, KA_SEAL)], [0.5, merge(torso(0, -0.2), L_PIVOT, { armR: [-2.7, 0, -0.4], elbowR: [-0.4, 0, 0], handR: [0, 0, 0], armL: [-2.7, 0, 0.4], elbowL: [-0.4, 0, 0], handL: [0, 0, 0] })], [0.8, merge(torso(0, 0.3), L_PIVOT, { armR: [-1.0, 0.1, -0.3], elbowR: [-0.5, 0, 0], handR: [0, 0, 0], armL: [-1.0, -0.1, 0.3], elbowL: [-0.5, 0, 0], handL: [0, 0, 0] })], [1.5, S1]],
  ring: 0.5, flash: 0.6,
});
add({
  id: 'k_gaze', name: 'Nguyệt Nhãn Khóa Mục', vi: 'Nhìn Thấu Và Khóa Chuyển Động', style: 3, dur: 1.3, cancel: 0.9, skill: true, cd: 12, special: 'gaze',
  keys: [[0, merge(torso(-0.2, 0), L_KST, KA_SEAL, { armR: [-0.4, 0.1, -0.3], elbowR: [-0.5, 0, 0], handR: [0, 0, 0] })], [0.4, merge(torso(0, 0.1), L_PIVOT, KA_SEAL, { armR: [-0.4, 0.1, -0.3], elbowR: [-0.5, 0, 0], handR: [0, 0, 0] })], [1.3, S1]],
});
mirror;
L_KICKBACK;

// ======================= HUD / book =======================
export const K_CHAINS = {
  base: ['k_ichi', 'k_ni', 'k_san', 'k_yon'],
  rush: ['k_tsuki', 'k_ren', 'k_sen', 'k_kuro'],
  side: ['k_ryu', 'k_ryu2', 'k_sweep', 'k_throw'],
  air: ['k_air1', 'k_air2', 'k_air3', 'k_dive'],
};
export const K_HUD_SKILLS = [
  { id: 'k_fire', key: 'K' }, { id: 'k_clone', key: '→K' }, { id: 'k_swap', key: '←K' }, { id: 'k_phantom', key: 'Lướt+K' }, { id: 'k_meteor', key: 'Không+K' }, { id: 'k_colossus', key: 'Giữ K' },
];
export const K_MOVE_LIST = [
  { group: 'Chuỗi Nguyệt Đao (J)', items: [{ input: 'J', id: 'k_ichi' }, { input: 'J ×2', id: 'k_ni' }, { input: 'J ×3', id: 'k_san' }, { input: 'J ×4', id: 'k_yon' }] },
  { group: 'Tiến + J / Ngang + J', items: [{ input: '→J', id: 'k_tsuki' }, { input: '→J ×2', id: 'k_ren' }, { input: '→J ×3', id: 'k_sen' }, { input: '→J ×4', id: 'k_kuro' }, { input: '↔J', id: 'k_ryu' }, { input: '↔J ×2', id: 'k_ryu2' }, { input: '↔J ×3', id: 'k_sweep' }, { input: '↔J ×4', id: 'k_throw' }] },
  { group: 'Đọc thế & phản đòn', items: [{ input: '←J đúng nhịp đòn tới', id: 'k_read' }, { input: 'J sau khi đọc thế', id: 'k_riposte' }, { input: 'Lướt / chạy + J', id: 'k_shadow' }] },
  { group: 'Trên không', items: [{ input: 'Không+J', id: 'k_air1' }, { input: 'Không+J ×2', id: 'k_air2' }, { input: 'Không+J ×3', id: 'k_air3' }, { input: 'Không+J ×4', id: 'k_dive' }] },
  { group: 'Nguyên tố & Hư Ảnh (K)', items: [{ input: 'K · Nhãn thường', id: 'k_fire' }, { input: 'K · Thạch Nguyệt', id: 'k_thorn' }, { input: 'K · Huyết Nguyệt', id: 'k_dragon' }, { input: '→K', id: 'k_clone' }, { input: '←K', id: 'k_swap' }, { input: 'Lướt+K', id: 'k_phantom' }, { input: 'Không+K', id: 'k_meteor' }] },
  { group: 'Tụ lực', items: [{ input: 'Giữ K', id: 'k_colossus' }, { input: 'Giữ J', id: 'k_gaze' }] },
];

export function kagetsuLocomotion(phase: number, k: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.5 + k * 0.5;
  return {
    hips: [0, s * 0.1, 0], spine: [0.12 + k * 0.2, -s * 0.08, 0], chest: [0.06 + k * 0.1, -s * 0.12, 0], neck: [0, s * 0.1, 0], head: [-0.15 - k * 0.2, 0, 0],
    thighL: [-s * amp - 0.1, 0, 0.04], kneeL: [0.25 + Math.max(0, c) * (0.6 + k * 0.9), 0, 0], footL: [-0.1 + s * 0.2, 0, 0],
    thighR: [s * amp - 0.1, 0, -0.04], kneeR: [0.25 + Math.max(0, -c) * (0.6 + k * 0.9), 0, 0], footR: [-0.1 - s * 0.2, 0, 0],
    armR: [0.45 + k * 0.5 + s * 0.12, 0, -0.3], elbowR: [-0.3, 0, 0], handR: [1.3, 0, -0.2],
    armL: [-s * 0.55 * amp, 0, 0.14], elbowL: [-0.5 - k * 0.5, 0, 0], handL: [0, 0, 0],
    P: [0, -0.06 - k * 0.06 + Math.abs(c) * (0.03 + k * 0.04), 0],
  };
}
export function kagetsuSlidePose(back: boolean, side: number, k: number): Pose {
  return back ? merge(torso(-side * 0.4, -0.2), L_PIVOT, KA_SEAL, A_LOW_R) : merge(torso(side * 0.7 * (1 - k), 0.5), L_LUNGE, A_BACK_R, KA_L);
}
