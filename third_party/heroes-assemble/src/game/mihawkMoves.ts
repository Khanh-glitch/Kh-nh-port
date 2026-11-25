import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK, L_STAND, A_HIGH_R, A_THRUST_PREP_R, A_THRUST_R, A_OUT, A_LOW_R, A_BACK_R, A_CROSSED_IDLE, POSE_SHEATHE } from './poses';
import type { Pose } from './rig';

// ---------------- Mihawk's own stances: composed, unhurried, one hand always free ----------------
const MA_L: Pose = { armL: [0.15, 0.1, 0.3], elbowL: [-0.55, 0, 0], handL: [0, 0, 0] };
const L_MSTANCE: Pose = { thighL: [-0.34, 0, 0.16], kneeL: [0.48, 0, 0], footL: [-0.16, 0, -0.1], thighR: [0.2, 0, -0.2], kneeR: [0.28, 0, 0], footR: [-0.4, 0, 0.16], P: [0, -0.06, 0] };
export const MST: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, A_CROSSED_IDLE),
  1: merge(torso(-0.28, 0.1), L_MSTANCE, A_LOW_R, MA_L),
  2: merge(torso(-0.2, 0.14), L_MSTANCE, { armR: [-0.7, 0.3, -0.4], elbowR: [-0.5, 0, 0], handR: [1.0, 0, 0] }, { armL: [-0.95, -0.4, 0.3], elbowL: [-0.9, 0, 0], handL: [0.9, 0, 0.2] }),
  3: merge(torso(-0.2, 0.14), L_MSTANCE, A_LOW_R, MA_L),
};
const S1 = MST[1];

const CR = 0xff3050, PINK = 0xffb4c0, WH = 0xffffff, GLD = 0xffe066;
const ms = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef =>
  slash({ style: 1, hand: 'R', end: S1, col: PINK, r: 3.2, ...o, extra: { approach: 3.2, ...(o.extra || {}) } } as SlashOpts);

// ======================= BASE CHAIN: wide, deliberate, brutal =======================
add(ms({ id: 'm_ichi', name: 'Yoru · Nhất Thức', vi: 'Tà Trảm Ưng Nhãn', roll: -0.65, a0: 110, a1: -120, t: 0.16, dur: 0.54, cancel: 0.3,
  body0: merge(torso(0.9, -0.05), L_MSTANCE, MA_L), body1: merge(torso(-0.9, 0.3), L_LUNGE, MA_L), dmg: 11, kb: 3.5, range: 4.0, arc: 110 }));
add(ms({ id: 'm_ni', name: 'Yoru · Nhị Thức', vi: 'Nghịch Trảm', roll: 0.5, a0: -120, a1: 85, t: 0.15, dur: 0.52, cancel: 0.29,
  body0: merge(torso(-0.9, 0.1), L_MSTANCE, MA_L), body1: merge(torso(0.85, 0.25), L_LUNGE_R, MA_L), dmg: 12, kb: 3, up: 1, range: 4.2, arc: 115 }));
add(ms({ id: 'm_san', name: 'Yoru · Tam Thức', vi: 'Hoành Trảm Phá Không', roll: 0.05, a0: -135, a1: 85, t: 0.24, dur: 0.74, cancel: 0.5, col: 0xff6a80, r: 3.8,
  body0: merge(torso(-1.0, 0.0), L_WIDE, MA_L), body1: merge(torso(1.0, 0.3), L_WIDE, MA_L), dmg: 15, kb: 8, react: 'knock', sfx: 'heavy', stop: 0.1, shake: 0.45, range: 5.2, arc: 150 }));
add({
  id: 'm_yon', name: 'Hiken: Ưng Nhãn Thiên Trảm', vi: 'Ưng Nhãn Thiên Trảm', style: 1, dur: 0.98, cancel: 0.66, finisher: true,
  keys: [[0, merge(torso(0, -0.2), L_CROUCH, A_HIGH_R, MA_L)], [0.18, merge(torso(0, -0.4), L_TUCK, A_HIGH_R, MA_L)], [0.36, merge(torso(0, 0.85), L_LUNGE, A_LOW_R, MA_L)], [0.98, S1]],
  arcs: [{ hand: 'R', t0: 0.24, t1: 0.35, a0: 130, a1: -55, roll: Math.PI / 2, hold: 0.15 }],
  hop: [0.06, 0.34, 1.6], motion: [[0.04, 0.33, 5]], approach: 3.2,
  hits: [{ t: 0.35, range: 4.6, arc: 90, dmg: 17, kb: 9, up: 2, react: 'knock', stop: 0.13, shake: 0.7, sfx: 'huge',
    fx: [{ roll: Math.PI / 2, a0: 130, a1: -60, r: 3.4, w: 1.4, col: CR }, { roll: Math.PI / 2, a0: 130, a1: -60, r: 3.9, w: 1.6, col: WH }] }],
  proj: [{ t: 0.35, kind: 'hawk', dmg: 14, speed: 30, range: 22, react: 'heavy' }], ring: 0.35, flash: 0.35,
});

// ======================= RUSH CHAIN (forward) =======================
add({
  id: 'm_tsuki', name: 'Yoru · Hắc Đột', vi: 'Hắc Đao Xuyên Tâm', style: 1, dur: 0.52, cancel: 0.3,
  keys: [[0, merge(torso(-0.7, 0.15), L_STANCE, A_THRUST_PREP_R, MA_L)], [0.14, merge(torso(0.2, 0.5), L_LUNGE, A_THRUST_R, MA_L)], [0.52, S1]],
  hits: [{ t: 0.14, range: 5.0, arc: 38, dmg: 12, kb: 5, react: 'heavy', stop: 0.07, sfx: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.0, col: 0xff7088 } }],
  approach: 3.6, reach: 40, motion: [[0, 0.14, 5]],
});
add({
  id: 'm_ren', name: 'Yoru · Song Trảm', vi: 'Liên Hoàn Song Trảm', style: 1, dur: 0.64, cancel: 0.42,
  keys: [[0, merge(torso(0.8, 0.1), L_MSTANCE, MA_L)], [0.19, merge(torso(-0.8, 0.3), L_LUNGE, MA_L)], [0.34, merge(torso(0.8, 0.3), L_LUNGE_R, MA_L)], [0.64, S1]],
  arcs: [{ hand: 'R', t0: 0.08, t1: 0.19, a0: 110, a1: -110, roll: -0.8 }, { hand: 'R', t0: 0.23, t1: 0.34, a0: -110, a1: 100, roll: 0.7, hold: 0.1 }],
  hits: [
    { t: 0.19, range: 4.1, arc: 105, dmg: 8, kb: 1.5, react: 'light', stop: 0.04, fx: { roll: -0.8, a0: 110, a1: -115, r: 3.1, col: PINK } },
    { t: 0.34, range: 4.3, arc: 110, dmg: 11, kb: 5, react: 'heavy', stop: 0.08, sfx: 'heavy', fx: { roll: 0.7, a0: -115, a1: 105, r: 3.4, col: 0xff6a80, w: 1.2 } },
  ],
  motion: [[0, 0.34, 3.5]], approach: 3.2,
});
add({
  id: 'm_kuro', name: 'Yoru · Hắc Hồi', vi: 'Hắc Hồi Trảm', style: 1, dur: 0.78, cancel: 0.5, finisher: true,
  keys: [[0, merge(torso(0.7, 0.2), L_CROUCH, A_OUT)], [0.4, merge(torso(0, 0.2), L_WIDE, A_OUT)], [0.78, S1]],
  spin: [0.05, 0.4, -1],
  hits: [
    { t: 0.18, range: 4.4, arc: 180, radial: true, dmg: 9, kb: 1.5, react: 'light', fx: { roll: 0.05, a0: 180, a1: -180, r: 3.3, col: PINK } },
    { t: 0.34, range: 4.7, arc: 180, radial: true, dmg: 13, kb: 9, up: 3, react: 'knock', stop: 0.12, shake: 0.5, sfx: 'huge', fx: [{ roll: -0.05, a0: 180, a1: -180, r: 3.9, w: 1.4, col: CR }] },
  ],
  ring: 0.34, approach: 2.8,
});
add({
  id: 'm_hayate', name: 'Hiken: Tật Phong Xuyên', vi: 'Tật Phong Xuyên', style: 1, dur: 0.82, cancel: 0.56, finisher: true, invuln: [0.2, 0.36],
  keys: [[0, merge(torso(-0.5, 0.4), L_CROUCH, A_THRUST_PREP_R, MA_L)], [0.24, merge(torso(-0.5, 0.4), L_CROUCH, A_THRUST_PREP_R, MA_L)], [0.32, merge(torso(0.3, 0.5), L_LUNGE, A_THRUST_R, MA_L)], [0.82, S1]],
  dash: [{ t0: 0.24, t1: 0.34, extra: 3.2, max: 13, dmg: 19, react: 'knock', kb: 10, up: 3 }], rate: 26, flash: 0.3,
});

// ======================= SIDE CHAIN =======================
add(ms({ id: 'm_ryu', name: 'Yoru · Lưu Ảnh', vi: 'Lưu Ảnh Trảm', roll: 0.2, a0: -125, a1: 80, t: 0.18, dur: 0.56, cancel: 0.3,
  body0: merge(torso(-0.9, 0.15), L_WIDE, MA_L), body1: merge(torso(0.8, 0.25), L_MSTANCE, MA_L), dmg: 11, kb: 3, range: 4.3, arc: 115, extra: { strafe: [0, 0.22, 9] } }));
add(ms({ id: 'm_ryu2', name: 'Yoru · Nghịch Ảnh', vi: 'Nghịch Ảnh Trảm', roll: -0.45, a0: 100, a1: -115, t: 0.17, dur: 0.54, cancel: 0.29,
  body0: merge(torso(0.9, 0.15), L_WIDE, MA_L), body1: merge(torso(-0.8, 0.25), L_MSTANCE, MA_L), dmg: 12, kb: 3.5, range: 4.4, arc: 115, extra: { strafe: [0, 0.22, -9] } }));

// ======================= BACK: PARRY & COUNTER =======================
add({
  id: 'm_parry', name: 'Yoru · Thủ Kiếm', vi: 'Chặn Kiếm — Phản Đòn', style: 1, dur: 0.85, cancel: 0.62, special: 'parry',
  keys: [[0, merge(torso(-0.2, -0.1), L_MSTANCE, { armR: [-1.45, 0.35, -0.3], elbowR: [-0.6, 0, 0], handR: [1.1, 0, 0] }, MA_L)], [0.12, merge(torso(-0.2, -0.12), L_MSTANCE, { armR: [-1.45, 0.35, -0.3], elbowR: [-0.6, 0, 0], handR: [1.1, 0, 0] }, MA_L)], [0.85, S1]],
  motion: [[0, 0.12, -2.5]], rate: 30,
});
add({
  id: 'm_hangeki', name: 'Phản Kích · Hồi Thiểm', vi: 'Hắc Ưng Phản Kích', style: 1, dur: 0.92, cancel: 0.62, special: 'counter', invuln: [0, 0.55], cine: true,
  keys: [[0, merge(torso(-0.9, 0.3), L_CROUCH, A_HIGH_R, MA_L)], [0.2, merge(torso(0.9, 0.45), L_LUNGE, A_LOW_R, MA_L)], [0.92, S1]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.21, a0: 120, a1: -100, roll: -0.8, hold: 0.1 }],
  hits: [{ t: 0.21, range: 4.4, arc: 110, dmg: 16, kb: 2, up: 11, react: 'launch', stop: 0.16, shake: 0.7, sfx: 'huge',
    fx: [{ roll: -0.8, a0: 125, a1: -105, r: 3.4, w: 1.5, col: CR }, { roll: Math.PI / 2, a0: -80, a1: 130, r: 3.9, col: WH, w: 1.5 }] }],
  slowmo: [0.21, 0.45, 0.25],
});

// ======================= AIR =======================
add(ms({ id: 'm_kuu1', name: 'Kūzan · Ưng I', vi: 'Không Trảm I', roll: 0.1, a0: -110, a1: 70, t: 0.1, dur: 0.4, cancel: 0.2,
  body0: merge(torso(-0.7, 0.1), L_AIR, MA_L), body1: merge(torso(0.6, 0.2), L_AIR, MA_L), dmg: 8, kb: 1, up: 5.5, range: 4.0, arc: 120, extra: { air: true, hover: true, approach: 3 } }));
add(ms({ id: 'm_kuu2', name: 'Kūzan · Ưng II', vi: 'Không Trảm II', roll: -0.6, a0: 100, a1: -110, t: 0.1, dur: 0.4, cancel: 0.2,
  body0: merge(torso(0.7, 0.1), L_TUCK, MA_L), body1: merge(torso(-0.6, 0.2), L_AIR, MA_L), dmg: 8, kb: 1, up: 5.5, range: 4.0, arc: 120, extra: { air: true, hover: true, approach: 3 } }));
add({
  id: 'm_kuu3', name: 'Kūzan · Ưng III', vi: 'Không Trảm III', style: 1, dur: 0.48, cancel: 0.28, air: true, hover: true,
  keys: [[0, merge(torso(0.4, 0.1), L_TUCK, A_OUT)], [0.3, merge(torso(0, 0.1), L_TUCK, A_OUT)], [0.48, merge(S1, L_AIR)]],
  spin: [0.03, 0.3, 1],
  hits: [
    { t: 0.12, range: 4.0, arc: 180, radial: true, dmg: 6, kb: 0.5, up: 5.5, react: 'light', fx: { roll: 0.2, a0: -180, a1: 180, r: 3.0, col: PINK } },
    { t: 0.24, range: 4.0, arc: 180, radial: true, dmg: 7, kb: 0.5, up: 6, react: 'light', fx: { roll: -0.2, a0: -180, a1: 180, r: 3.1, col: PINK } },
  ],
});
add({
  id: 'm_tsui', name: 'Kūzan · Thiên Ưng Lạc', vi: 'Truy Lạc Ưng Trảm', style: 1, dur: 0.78, cancel: 0.52, air: true, special: 'dive', finisher: true,
  keys: [[0, merge(torso(0, -0.3), L_TUCK, A_HIGH_R, MA_L)], [0.14, merge(torso(0, 0.9), L_AIR, A_LOW_R, MA_L)], [0.78, S1]],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.15, a0: 120, a1: -60, roll: Math.PI / 2, hold: 0.2 }],
  hits: [{ t: 0.14, range: 3.6, arc: 85, dmg: 11, kb: 2, up: -18, react: 'slam', stop: 0.08, sfx: 'heavy', fx: [{ roll: Math.PI / 2, a0: 120, a1: -60, r: 3.2, col: CR }] }],
  vy: [0.12, -27], proj: [{ t: 0.3, kind: 'hawk', count: 2, spread: 1.5, dmg: 10, speed: 28, range: 14, react: 'heavy' }],
});

// ======================= CONTEXT =======================
add({
  id: 'm_kage', name: 'Ảnh Trảm', vi: 'Ưng Ảnh Xuyên', style: 1, dur: 0.6, cancel: 0.34, invuln: [0, 0.2],
  keys: [[0, merge(torso(-0.3, 0.5), L_LUNGE, A_BACK_R, MA_L)], [0.18, merge(torso(0.6, 0.4), L_LUNGE, A_OUT)], [0.6, S1]],
  dash: [{ t0: 0.03, t1: 0.17, extra: 3.2, max: 11, dmg: 14, react: 'heavy', kb: 4 }], rate: 24,
});

// ======================= SKILLS (K) =======================
add({
  id: 'm_hawk', name: 'Hiken: Ưng Nhãn Trảm Kích', vi: 'Ưng Nhãn Trảm Kích', style: 1, dur: 1.0, cancel: 0.66, skill: true, cd: 4.5,
  keys: [[0, merge(torso(-0.6, -0.1), L_STANCE, A_HIGH_R, MA_L)], [0.3, merge(torso(-0.8, -0.3), L_STANCE, A_HIGH_R, MA_L)], [0.42, merge(torso(0.6, 0.55), L_LUNGE, A_LOW_R, MA_L)], [1.0, S1]],
  arcs: [{ hand: 'R', t0: 0.32, t1: 0.43, a0: 130, a1: -60, roll: -0.5, hold: 0.15 }],
  hits: [{ t: 0.43, range: 4.4, arc: 80, dmg: 10, kb: 4, react: 'heavy', stop: 0.1, shake: 0.5, sfx: 'heavy', fx: { roll: -0.5, a0: 130, a1: -65, r: 3.5, w: 1.4, col: CR } }],
  proj: [{ t: 0.43, kind: 'hawk', dmg: 22, speed: 36, range: 36, react: 'knock' }], flash: 0.43, ring: 0.43,
});
add({
  id: 'm_kokuto', name: 'Hiken: Hắc Đao Nhất Thiểm', vi: 'Hắc Đao Nhất Thiểm', style: 1, dur: 1.15, cancel: 0.88, special: 'iai', skill: true, cd: 5.5, invuln: [0, 0.55], cine: true,
  keys: [[0, merge(torso(-0.7, 0.4), L_CROUCH, { armR: [-0.6, 1.1, -0.1], elbowR: [-1.3, 0, 0], handR: [0.3, 0, 0] }, MA_L)], [0.3, merge(torso(-0.7, 0.4), L_CROUCH, { armR: [-0.6, 1.1, -0.1], elbowR: [-1.3, 0, 0], handR: [0.3, 0, 0] }, MA_L)],
    [0.38, merge(torso(0.6, 0.35), L_LUNGE, A_BACK_R, MA_L)], [0.66, merge(torso(0.6, 0.3), L_LUNGE, A_BACK_R, MA_L)], [0.86, POSE_SHEATHE], [1.15, MST[0]]],
  styleAt: [[0, 0], [0.3, 1], [0.86, 0]],
  dash: [{ t0: 0.3, t1: 0.38, extra: 4.5, max: 15, dmg: 28, react: 'launch', kb: 2, up: 11, delayed: 0.86 }],
  rate: 30, slowmo: [0.38, 0.45, 0.3],
});
add({
  id: 'm_sansen', name: 'Hiken: Tam Liên Ưng Ba', vi: 'Tam Liên Ưng Ba', style: 1, dur: 0.9, cancel: 0.58, skill: true, cd: 6.5,
  keys: [[0, merge(torso(-0.8, 0), L_KICKBACK, A_BACK_R, MA_L)], [0.3, merge(torso(0.5, 0.35), L_LUNGE, A_LOW_R, MA_L)], [0.9, S1]],
  arcs: [{ hand: 'R', t0: 0.2, t1: 0.3, a0: -120, a1: 60, roll: 0.1, hold: 0.1 }],
  motion: [[0, 0.22, -8]],
  proj: [{ t: 0.3, kind: 'hawk', count: 3, spread: 0.32, dmg: 12, speed: 30, range: 28, react: 'heavy' }], flash: 0.3,
});
add({
  id: 'm_tenou', name: 'Hiken: Thiên Ưng Trụy', vi: 'Thiên Ưng Trụy Lạc', style: 1, dur: 0.9, cancel: 0.6, air: true, special: 'dive', skill: true, cd: 4, armor: true, big: true,
  keys: [[0, merge(torso(0, -0.4), L_TUCK, A_HIGH_R, MA_L)], [0.2, merge(torso(0, 1.0), L_AIR, A_LOW_R, MA_L)], [0.9, S1]],
  arcs: [{ hand: 'R', t0: 0.12, t1: 0.2, a0: 130, a1: -70, roll: Math.PI / 2, hold: 0.3 }],
  vy: [0.16, -34], flash: 0.16,
  hits: [{ t: 0.18, range: 3.6, arc: 90, dmg: 11, kb: 2, up: -20, react: 'slam', stop: 0.06, sfx: 'heavy', fx: { roll: Math.PI / 2, a0: 130, a1: -70, r: 3.3, col: CR } }],
  proj: [{ t: 0.3, kind: 'hawk', count: 2, spread: 1.45, dmg: 12, speed: 30, range: 18, react: 'heavy' }],
});
add({
  id: 'm_shadow', name: 'Hiken: Ưng Ảnh', vi: 'Ưng Ảnh Tập Kích', style: 1, dur: 0.85, cancel: 0.55, special: 'counter', skill: true, cd: 7, invuln: [0, 0.45],
  keys: [[0, merge(torso(-0.9, 0.3), L_CROUCH, A_HIGH_R, MA_L)], [0.2, merge(torso(0.9, 0.45), L_LUNGE, A_LOW_R, MA_L)], [0.85, S1]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.21, a0: 120, a1: -100, roll: 0.5, hold: 0.1 }],
  hits: [{ t: 0.21, range: 4.2, arc: 110, dmg: 17, kb: 2, up: 9, react: 'launch', stop: 0.12, shake: 0.5, sfx: 'huge', fx: [{ roll: 0.5, a0: 125, a1: -105, r: 3.4, w: 1.4, col: CR }] }],
});

// ======================= CHARGED =======================
add({
  id: 'm_daizan', name: 'Ōgi: Hắc Ưng Đại Trảm', vi: 'Hắc Ưng Đại Trảm', style: 1, dur: 1.2, cancel: 0.82, armor: true, skill: true, cd: 8,
  keys: [[0, merge(torso(0, -0.25), L_STANCE, A_HIGH_R, MA_L)], [0.4, merge(torso(0, -0.4), L_STANCE, A_HIGH_R, MA_L)], [0.5, merge(torso(0, 0.9), L_LUNGE, A_LOW_R, MA_L)], [1.2, S1]],
  arcs: [{ hand: 'R', t0: 0.4, t1: 0.5, a0: 130, a1: -60, roll: Math.PI / 2, hold: 0.2 }],
  hits: [{ t: 0.5, range: 4.8, arc: 100, dmg: 14, kb: 5, react: 'heavy', stop: 0.14, shake: 0.9, sfx: 'huge',
    fx: [{ roll: Math.PI / 2, a0: 130, a1: -60, r: 3.6, w: 1.6, col: CR }, { roll: Math.PI / 2, a0: 130, a1: -60, r: 4.2, w: 1.8, col: WH }] }],
  proj: [{ t: 0.5, kind: 'hawkBig', dmg: 34, speed: 28, range: 36, react: 'knock' }], flash: 0.5, ring: 0.5,
});
add({
  id: 'm_senmetsu', name: 'Ōgi: Thiên Ưng Loạn Vũ', vi: 'Thiên Ưng Loạn Vũ', style: 1, dur: 1.5, cancel: 1.1, armor: true, skill: true, cd: 9, invuln: [0.3, 1.15], cine: true,
  keys: [[0, merge(torso(0.3, 0.1), L_WIDE, A_OUT, MA_L)], [0.36, merge(torso(-0.3, 0.2), L_CROUCH, A_OUT, MA_L)], [0.5, merge(torso(0.5, 0.4), L_LUNGE, A_OUT, MA_L)], [0.7, merge(torso(-0.5, 0.4), L_LUNGE_R, A_OUT, MA_L)],
    [0.88, merge(torso(0.5, 0.4), L_LUNGE, A_OUT, MA_L)], [1.0, merge(torso(-0.4, 0.35), L_LUNGE_R, A_OUT, MA_L)], [1.1, merge(torso(0, 0.8), L_LUNGE, A_LOW_R, MA_L)], [1.5, S1]],
  dash: [
    { t0: 0.38, t1: 0.5, extra: 3.5, max: 13, dmg: 10, react: 'heavy', kb: 1, angle: 0.5 },
    { t0: 0.58, t1: 0.7, extra: 3.5, max: 13, dmg: 10, react: 'heavy', kb: 1, angle: -0.6 },
    { t0: 0.76, t1: 0.88, extra: 3.5, max: 13, dmg: 10, react: 'heavy', kb: 1, angle: 0.3 },
    { t0: 0.92, t1: 1.0, extra: 2, max: 13, dmg: 10, react: 'heavy', kb: 1, angle: -0.2 },
  ],
  arcs: [{ hand: 'R', t0: 1.0, t1: 1.1, a0: 130, a1: -60, roll: Math.PI / 2, hold: 0.2 }],
  hits: [{ t: 1.1, range: 5.0, arc: 180, radial: true, dmg: 18, kb: 6, up: 12, react: 'launch', stop: 0.16, shake: 1, sfx: 'huge',
    fx: [{ roll: Math.PI / 2, a0: 130, a1: -60, r: 3.8, w: 1.8, col: CR }, { roll: 0, a0: -180, a1: 180, r: 4.4, w: 1.2, col: GLD }] }],
  ring: 1.1, flash: 1.1, rate: 24,
});

export const M_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['m_ichi', 'm_ni', 'm_san', 'm_yon'],
  rush: ['m_tsuki', 'm_ren', 'm_kuro', 'm_hayate'],
  side: ['m_ryu', 'm_ryu2', 'm_kuro', 'm_kuro'],
  air: ['m_kuu1', 'm_kuu2', 'm_kuu3', 'm_tsui'],
};
export const M_HUD_SKILLS = [
  { id: 'm_hawk', key: 'K' }, { id: 'm_kokuto', key: '→K' }, { id: 'm_sansen', key: '←K' }, { id: 'm_shadow', key: 'Lướt+K' }, { id: 'm_tenou', key: 'Không+K' }, { id: 'm_senmetsu', key: 'Giữ K' },
];
export const M_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: M_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi áp sát (giữ hướng tới + J)', items: M_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi lượn vòng (giữ hướng ngang + J)', items: M_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (Space rồi J)', items: M_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'm_parry' },
    { input: 'Shift → J (lướt + J)', id: 'm_kage' },
    { input: 'Né hoàn hảo → J', id: 'm_hangeki' },
    { input: 'Giữ J rồi thả', id: 'm_daizan' },
  ] },
  { group: 'Tuyệt kỹ (K)', items: M_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
void L_STAND;
