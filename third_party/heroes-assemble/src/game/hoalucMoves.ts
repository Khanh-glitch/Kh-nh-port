import { add, type React } from './moves';
import { merge, torso, L_STAND, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK } from './poses';
import type { Pose, Joint, V3 } from './rig';
import type { Weapon } from './hoalucModel';

// ============================================================================================
//  KASTEL — HỎA LỰC. A trained operator: weight low and forward, elbows tucked, muzzle always on the foe.
//  Every move names its weapon (HL_WEAPON) — the chain swaps pistol → rifle → shotgun mid-flow, the swap is part of
//  the animation (draw flick, new grip pose), and every bullet is a table entry (HL_SHOTS) fired in moveTick().
// ============================================================================================

const L_READY: Pose = { thighL: [-0.55, 0.05, 0.14], kneeL: [0.8, 0, 0], footL: [-0.25, 0, -0.1], thighR: [0.3, -0.05, -0.16], kneeR: [0.4, 0, 0], footR: [-0.55, 0, 0.1], P: [0, -0.13, 0] };
const L_FWD: Pose = { thighL: [-0.78, 0.05, 0.16], kneeL: [0.95, 0, 0], footL: [-0.2, 0, -0.1], thighR: [0.5, -0.05, -0.16], kneeR: [0.25, 0, 0], footR: [-0.65, 0, 0.1], P: [0, -0.19, 0.05] };
const L_BRACE: Pose = { thighL: [-0.4, 0, 0.22], kneeL: [0.65, 0, 0], footL: [-0.25, 0, -0.18], thighR: [0.62, 0, -0.22], kneeR: [0.55, 0, 0], footR: [-0.5, 0, 0.18], P: [0, -0.15, -0.1] };
const L_SLIDE: Pose = { thighR: [-1.3, 0, -0.1], kneeR: [0.12, 0, 0], footR: [0.45, 0, 0], thighL: [-0.25, 0, 0.2], kneeL: [1.95, 0, 0], footL: [-0.95, 0, 0], P: [0, -0.66, -0.1] };
const L_KNEEL: Pose = { thighL: [-1.45, 0, 0.12], kneeL: [1.55, 0, 0], footL: [-0.1, 0, 0], thighR: [0.5, 0, -0.14], kneeR: [1.9, 0, 0], footR: [-0.9, 0, 0], P: [0, -0.5, 0.05] };
const L_STRIDE: Pose = { thighL: [-1.0, 0.05, 0.16], kneeL: [1.1, 0, 0], footL: [-0.1, 0, -0.1], thighR: [0.62, -0.05, -0.14], kneeR: [0.2, 0, 0], footR: [-0.7, 0, 0.12], P: [0, -0.22, 0.12] };

const A_LOW: Pose = { armR: [-0.35, 0.2, -0.3], elbowR: [-0.7, 0, 0], handR: [0.1, 0, 0], armL: [-0.15, -0.1, 0.35], elbowL: [-0.5, 0, 0], handL: [0.2, 0, 0] };
const A_PISTOL2: Pose = { armR: [-1.5, 0.22, -0.08], elbowR: [-0.1, 0, 0], handR: [0.12, 0, 0], armL: [-1.42, -0.26, 0.1], elbowL: [-0.22, 0, 0], handL: [0.1, 0, 0] };
const A_PISTOL1: Pose = { armR: [-1.52, 0.1, -0.06], elbowR: [-0.06, 0, 0], handR: [0.1, 0, 0], armL: [-0.55, -0.3, 0.42], elbowL: [-1.4, 0, 0], handL: [0.2, 0, 0] };
const A_PISTOL_DRAW: Pose = { armR: [-0.7, 0.3, -0.5], elbowR: [-1.6, 0, 0], handR: [0.4, 0, 0], armL: [-0.8, -0.3, 0.4], elbowL: [-1.3, 0, 0], handL: [0.3, 0, 0] };
const A_RIFLE: Pose = { armR: [-1.0, 0.5, -0.12], elbowR: [-1.45, 0, 0], handR: [0.3, 0, 0], armL: [-1.5, -0.42, 0.06], elbowL: [-0.12, 0, 0], handL: [0.1, 0, 0] };
const A_RIFLE_LOW: Pose = { armR: [-0.75, 0.45, -0.1], elbowR: [-1.1, 0, 0], handR: [0.3, 0, 0], armL: [-1.1, -0.4, 0.08], elbowL: [-0.5, 0, 0], handL: [0.1, 0, 0] };
const A_SHOT: Pose = { armR: [-1.05, 0.5, -0.1], elbowR: [-1.4, 0, 0], handR: [0.3, 0, 0], armL: [-1.45, -0.4, 0.06], elbowL: [-0.2, 0, 0], handL: [0.1, 0, 0] };
const A_SHOT_BACK: Pose = { armR: [-0.7, 0.55, -0.2], elbowR: [-1.7, 0, 0], handR: [0.3, 0, 0], armL: [-1.0, -0.35, 0.15], elbowL: [-0.9, 0, 0], handL: [0.1, 0, 0] };
const A_PUMP: Pose = { armR: [-1.05, 0.5, -0.1], elbowR: [-1.4, 0, 0], handR: [0.3, 0, 0], armL: [-0.95, -0.3, 0.1], elbowL: [-1.1, 0, 0], handL: [0.1, 0, 0] };
const A_BUTT_PREP: Pose = { armR: [-0.4, 1.0, -0.2], elbowR: [-1.3, 0, 0], handR: [0.4, 0, 0], armL: [-0.7, 0.6, 0.2], elbowL: [-1.3, 0, 0] };
const A_BUTT: Pose = { armR: [-1.2, -0.7, -0.15], elbowR: [-0.8, 0, 0], handR: [0.4, 0, 0], armL: [-1.4, -0.4, 0.3], elbowL: [-0.8, 0, 0] };
const A_BUTT_UP: Pose = { armR: [-2.0, -0.2, -0.1], elbowR: [-0.5, 0, 0], handR: [0.4, 0, 0], armL: [-1.8, -0.3, 0.3], elbowL: [-0.6, 0, 0] };
const A_THROW_BACK: Pose = { armR: [0.9, 0.2, -0.5], elbowR: [-0.8, 0, 0], handR: [0.3, 0, 0], armL: [-1.0, -0.3, 0.6], elbowL: [-0.9, 0, 0] };
const A_THROW: Pose = { armR: [-2.2, 0.15, -0.3], elbowR: [-0.2, 0, 0], handR: [-0.6, 0, 0], armL: [-0.3, -0.3, 0.7], elbowL: [-0.6, 0, 0] };
const A_PLANT: Pose = { armR: [-0.9, 0.3, -0.15], elbowR: [-0.5, 0, 0], handR: [0.2, 0, 0], armL: [-0.7, -0.3, 0.1], elbowL: [-0.5, 0, 0] };
const A_AKIMBO_R: Pose = { armR: [-1.52, 0.18, -0.2], elbowR: [-0.08, 0, 0], handR: [0.1, 0, 0], armL: [-1.4, -0.18, 0.3], elbowL: [-0.12, 0, 0], handL: [0.1, 0, 0] };
const A_AKIMBO_WIDE: Pose = { armR: [-1.4, -0.45, -0.7], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-1.4, 0.45, 0.7], elbowL: [-0.1, 0, 0], handL: [0.1, 0, 0] };
const A_UP: Pose = { armR: [-2.85, 0.15, -0.15], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-0.5, -0.3, 0.4], elbowL: [-1.4, 0, 0] };
const A_RADIO: Pose = { armR: [-2.0, 0.6, -0.2], elbowR: [-1.9, 0, 0], handR: [0.2, 0, 0], armL: [-1.0, -0.4, 0.3], elbowL: [-1.2, 0, 0] };

export const HLST: Record<number, Pose> = {
  0: merge(torso(0, 0.1), L_STAND, A_LOW, { head: [0.08, 0, 0] }),
  1: merge(torso(-0.25, 0.2), L_READY, A_PISTOL2, { head: [0.06, 0, -0.05] }),
  2: merge(torso(-0.2, 0.22), L_READY, A_RIFLE_LOW, { head: [0.08, 0, -0.04] }),
  3: merge(torso(0, 0.28), L_STRIDE, A_RIFLE, { head: [0.1, 0, 0] }),
};
const V1 = HLST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Tactical run: torso pitched into the stride, gun held close in low-ready, head steady (counter-rotating). */
export function hoalucLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.42 + speed01 * 0.5, lean = 0.18 + speed01 * 0.4;
  pj('hips', 0.04 * speed01, s * 0.14, s * 0.06);
  pj('spine', lean * 0.55, -s * 0.12, -s * 0.04); pj('chest', lean * 0.5, -s * 0.16, 0);
  pj('neck', -lean * 0.25 + 0.06, s * 0.1, 0); pj('head', -lean * 0.3 + 0.04, s * 0.06, 0);
  pj('thighL', -s * amp - 0.12, 0, 0.1); pj('kneeL', 0.3 + Math.max(0, c) * (0.62 + speed01 * 0.95), 0, 0); pj('footL', -0.12 + s * 0.2, 0, -0.08);
  pj('thighR', s * amp - 0.12, 0, -0.1); pj('kneeR', 0.3 + Math.max(0, -c) * (0.62 + speed01 * 0.95), 0, 0); pj('footR', -0.12 - s * 0.2, 0, 0.08);
  pj('armR', -0.85 + s * 0.06, 0.45, -0.12); pj('elbowR', -1.15, 0, 0); pj('handR', 0.3, 0, 0);
  pj('armL', -1.2 - s * 0.05, -0.4, 0.08); pj('elbowL', -0.55, 0, 0); pj('handL', 0.1, 0, 0);
  pj('P', 0, -0.12 - speed01 * 0.1 + Math.abs(c) * 0.05, 0);
  return { ...(OUT as Pose) };
}
export const HL_CHARGE: Pose = merge(torso(0.25, 0.3), L_FWD, A_RIFLE, { head: [0.12, 0, 0] });
export const HL_RIPOSTE: Pose = merge(torso(0.4, 0.1), L_READY, { armR: [-1.0, 0.8, -0.2], elbowR: [-1.1, 0, 0], handR: [0.2, 0, 0], armL: [-1.2, -0.5, 0.3], elbowL: [-0.8, 0, 0] });
export const HL_SLIDE_POSE: Pose = merge(torso(0.3, -0.5), L_SLIDE, A_PISTOL1, { head: [0.3, 0, 0] });
export const HL_DODGE_BACK: Pose = merge(torso(0, -0.3), L_KICKBACK, A_PISTOL1);
export const HL_FLARE: Pose = merge(torso(0.1, -0.2), L_BRACE, A_UP);

// ---------------------------------------------------------------- weapon + shot tables
export type Aim = 'foe' | 'up' | 'low' | 'sweep' | 'fwd';
export interface Shot {
  t: number; w: Weapon; dmg: number; n?: number; spread?: number; kb?: number; up?: number; react?: React; recoil?: number;
  hand?: 'R' | 'L'; aim?: Aim; pierce?: boolean; spd?: number; sw?: number; slow?: boolean; jitter?: number; pump?: boolean;
}
export const HL_WEAPON: Record<string, Weapon> = {
  hl_j1: 'pistol', hl_j2: 'rifle', hl_j3: 'shotgun', hl_j4: 'rifle',
  hl_a1: 'shotgun', hl_a2: 'rifle', hl_a3: 'shotgun', hl_a4: 'pistol',
  hl_s1: 'rifle', hl_s2: 'pistol', hl_s3: 'shotgun',
  hl_air1: 'pistol', hl_air2: 'rifle', hl_slide: 'pistol',
  hl_phan: 'shotgun', hl_truy: 'shotgun',
  hl_nem: 'pistol', hl_ap: 'rifle', hl_min: 'pistol', hl_nhieu: 'pistol', hl_quet: 'rifle', hl_snip: 'rifle',
};
const p1 = (t: number, extra: Partial<Shot> = {}): Shot => ({ t, w: 'pistol', dmg: 3.6, kb: 1, react: 'light', recoil: 0.55, ...extra });
const r1 = (t: number, extra: Partial<Shot> = {}): Shot => ({ t, w: 'rifle', dmg: 3.1, kb: 1, react: 'light', recoil: 0.5, ...extra });
export const HL_SHOTS: Record<string, Shot[]> = {
  hl_j1: [p1(0.06), p1(0.15)],
  hl_j2: [r1(0.13), r1(0.2), r1(0.27, { react: 'heavy', kb: 3.5, recoil: 0.8 })],
  hl_j3: [{ t: 0.17, w: 'shotgun', n: 9, spread: 9, dmg: 2.1, kb: 6, up: 2, react: 'heavy', recoil: 1.7, pump: true }],
  hl_j4: [p1(0.38, { hand: 'R' }), p1(0.45)],
  hl_a3: [{ t: 0.15, w: 'shotgun', n: 8, spread: 8, dmg: 2.2, kb: 3, up: 8, react: 'launch', recoil: 1.6, aim: 'up', pump: true }],
  hl_a4: [p1(0.14, { hand: 'R', dmg: 2.7 }), p1(0.22, { hand: 'L', dmg: 2.7 }), p1(0.3, { hand: 'R', dmg: 2.7 }), p1(0.38, { hand: 'L', dmg: 2.7 }), p1(0.46, { hand: 'R', dmg: 2.7 }), p1(0.54, { hand: 'L', dmg: 5, kb: 7, up: 5, react: 'knock', recoil: 1 })],
  hl_s1: [r1(0.1), r1(0.17), r1(0.24), r1(0.31, { react: 'heavy', kb: 3 })],
  hl_s2: [p1(0.1, { dmg: 3.4 }), p1(0.2, { dmg: 3.4 }), p1(0.3, { dmg: 3.4, react: 'heavy', kb: 3 })],
  hl_s3: [{ t: 0.2, w: 'shotgun', n: 11, spread: 22, dmg: 1.9, kb: 6, up: 2, react: 'heavy', recoil: 1.6, pump: true }],
  hl_air1: [p1(0.1, { aim: 'low' }), p1(0.18, { aim: 'low', react: 'heavy', kb: 3 })],
  hl_air2: [0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.56].map((t, i) => r1(t, { aim: 'sweep', sw: 50, dmg: 3, react: i === 6 ? 'knock' : 'light', kb: i === 6 ? 6 : 1, up: i === 6 ? 3 : 0 })),
  hl_slide: [p1(0.22, { dmg: 3.2 }), p1(0.3, { dmg: 3.2 }), p1(0.38, { dmg: 3.2, react: 'heavy', kb: 3 })],
  hl_truy: [{ t: 0.15, w: 'shotgun', n: 10, spread: 7, dmg: 2.9, kb: 9, up: 5, react: 'knock', recoil: 1.8, pierce: true, pump: true }],
  hl_ap: Array.from({ length: 12 }, (_, i) => r1(0.22 + i * 0.065, { dmg: 2.3, jitter: 5, slow: true, recoil: 0.4, react: i === 11 ? 'heavy' : 'light', kb: i === 11 ? 4 : 0.5 })),
  hl_quet: Array.from({ length: 16 }, (_, i) => r1(0.34 + i * 0.05, { aim: 'sweep', sw: 70, dmg: 2.5, recoil: 0.6, react: i === 15 ? 'knock' : 'light', kb: i === 15 ? 7 : 0.8, up: i === 15 ? 3 : 0 })),
  hl_snip: [r1(0.46, { dmg: 21, kb: 8, up: 3, react: 'knock', recoil: 2.2, pierce: true, spd: 120 })],
};

// ======================= BASE CHAIN (J): Đổi Súng Liên Hoàn — pistol → rifle → shotgun → butt-stroke =======================
add({
  id: 'hl_j1', name: 'Song Điểm', vi: 'Súng ngắn: hai phát gọn vào ngực — đo khoảng cách', style: 1, dur: 0.34, cancel: 0.19, special: 'gun', martial: true,
  keys: [[0, merge(torso(0.2, 0.15), L_READY, A_PISTOL_DRAW)], [0.06, merge(torso(-0.3, 0.2), L_READY, A_PISTOL2)], [0.34, V1]], rate: 28,
});
add({
  id: 'hl_j2', name: 'Đổi Súng · Xạ Ba Phát', vi: 'Rút súng trường, bắn ba phát liên tiếp, phát cuối giật mạnh', style: 1, dur: 0.5, cancel: 0.34, special: 'gun', martial: true,
  keys: [[0, merge(torso(0.5, 0.1), L_READY, A_RIFLE_LOW)], [0.12, merge(torso(-0.3, 0.3), L_FWD, A_RIFLE)], [0.5, HLST[2]]], motion: [[0.02, 0.12, 3]], rate: 28,
});
add({
  id: 'hl_j3', name: 'Đổi Súng · Nổ Cận', vi: 'Rút shotgun, bóp cò ở khoảng cách một sải tay — bạt người đối thủ', style: 2, dur: 0.62, cancel: 0.42, special: 'gun', martial: true, armor: true,
  keys: [[0, merge(torso(0.6, 0.1), L_READY, A_SHOT_BACK)], [0.16, merge(torso(-0.3, 0.35), L_FWD, A_SHOT)], [0.26, merge(torso(0.3, -0.2), L_BRACE, A_SHOT_BACK)], [0.4, merge(torso(0, 0.2), L_FWD, A_PUMP)], [0.62, V1]],
  motion: [[0.02, 0.15, 4.2]], approach: 2.4, rate: 26,
});
add({
  id: 'hl_j4', name: 'Báng Súng Giáng', vi: 'Xoay súng, đập báng vào hàm rồi chốt hai phát súng ngắn', style: 3, dur: 0.7, cancel: 0.5, finisher: true, special: 'gun', martial: true, limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_READY, A_BUTT_PREP)], [0.2, merge(torso(-1.1, 0.4), L_FWD, A_BUTT)], [0.36, merge(torso(-0.2, 0.3), L_READY, A_PISTOL1)], [0.7, V1]],
  motion: [[0.04, 0.2, 5]], approach: 2.0, rate: 26,
  hits: [{ t: 0.2, range: 2.9, arc: 85, dmg: 11, kb: 7, up: 3, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'heavy', vfx: 'butt' }],
});

// ======================= RUSH CHAIN (→J): Áp Sát — close-quarters, body first, gun second =======================
add({
  id: 'hl_a1', name: 'Húc Vai', vi: 'Lao vào bằng vai, đẩy đối thủ khỏi thế đứng', style: 1, dur: 0.5, cancel: 0.3, martial: true, armor: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.5), L_READY, A_RIFLE_LOW)], [0.18, merge(torso(0.9, 0.7), L_STRIDE, { ...A_RIFLE_LOW, armR: [-0.4, 0.8, -0.3] })], [0.5, V1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 0.9, max: 8, dmg: 8, react: 'heavy', kb: 5, up: 1 }], rate: 24,
});
add({
  id: 'hl_a2', name: 'Báng Móc Cằm', vi: 'Đập báng súng từ dưới lên — nhấc bổng đối thủ', style: 2, dur: 0.54, cancel: 0.32, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(-0.5, 0.2), L_READY, { armR: [0.2, -0.3, -0.2], elbowR: [-0.9, 0, 0], armL: [-0.5, -0.3, 0.3], elbowL: [-1.2, 0, 0] })], [0.17, merge(torso(0.8, 0.4), L_FWD, A_BUTT_UP)], [0.54, V1]],
  motion: [[0.02, 0.17, 5.4]], approach: 1.8, rate: 26,
  hits: [{ t: 0.17, range: 2.6, arc: 80, dmg: 9, kb: 2, up: 8, react: 'launch', stop: 0.09, shake: 0.4, sfx: 'heavy', vfx: 'butt' }],
});
add({
  id: 'hl_a3', name: 'Shotgun Tống Lên', vi: 'Nòng shotgun hất lên — một loạt đạn đẩy đối thủ lên không', style: 2, dur: 0.6, cancel: 0.4, special: 'gun', martial: true, armor: true,
  keys: [[0, merge(torso(0.3, 0.2), L_READY, A_SHOT_BACK)], [0.15, merge(torso(-0.2, -0.1), L_BRACE, { ...A_SHOT, armR: [-1.6, 0.5, -0.1], armL: [-1.9, -0.4, 0.06] })], [0.4, merge(torso(0, 0.2), L_FWD, A_PUMP)], [0.6, V1]],
  motion: [[0.02, 0.14, 4]], approach: 1.9, rate: 26,
});
add({
  id: 'hl_a4', name: 'Song Thương Hồi Tố', vi: 'Hai súng ngắn xả đạn luân phiên vào kẻ đang lơ lửng, phát cuối hất văng', style: 3, dur: 0.88, cancel: 0.64, finisher: true, special: 'gun', martial: true,
  keys: [[0, merge(torso(0, 0.1), L_READY, A_AKIMBO_WIDE)], [0.14, merge(torso(0.3, 0.2), L_FWD, A_AKIMBO_R)], [0.54, merge(torso(-0.3, 0.2), L_FWD, A_AKIMBO_R)], [0.88, V1]],
  hop: [0.04, 0.5, 0.55], motion: [[0, 0.14, 3]], approach: 2.4, rate: 24,
});

// ======================= SIDE CHAIN (↔J): Du Kích — strafing fire, never standing still =======================
add({
  id: 'hl_s1', name: 'Bắn Lướt', vi: 'Vừa trượt ngang vừa xả bốn phát súng trường', style: 1, dur: 0.5, cancel: 0.34, special: 'gun', martial: true,
  keys: [[0, merge(torso(0.4, 0.2), L_READY, A_RIFLE)], [0.1, merge(torso(-0.3, 0.3), L_FWD, A_RIFLE)], [0.5, HLST[2]]], strafe: [0, 0.36, 5.5], rate: 26,
});
add({
  id: 'hl_s2', name: 'Bắn Lướt Ngược', vi: 'Đổi súng ngắn, bắn ba phát khi đảo hướng', style: 1, dur: 0.48, cancel: 0.32, special: 'gun', martial: true,
  keys: [[0, merge(torso(-0.4, 0.2), L_READY, A_PISTOL2)], [0.1, merge(torso(0.5, 0.3), L_FWD, A_PISTOL2)], [0.48, V1]], strafe: [0, 0.34, -5.5], rate: 26,
});
add({
  id: 'hl_s3', name: 'Quét Shotgun', vi: 'Xoay người, shotgun phun đạn thành một dải rộng', style: 2, dur: 0.66, cancel: 0.46, special: 'gun', martial: true, armor: true,
  keys: [[0, merge(torso(1.0, 0.1), L_READY, A_SHOT_BACK)], [0.2, merge(torso(-1.0, 0.3), L_BRACE, A_SHOT)], [0.44, merge(torso(0, 0.2), L_FWD, A_PUMP)], [0.66, V1]],
  spin: [0.02, 0.2, -0.5], strafe: [0, 0.2, 3], rate: 26,
});

// ======================= AIR =======================
add({
  id: 'hl_air1', name: 'Bắn Rơi', vi: 'Hai phát từ trên cao xuống — phản lực đẩy ngược người', style: 1, dur: 0.44, cancel: 0.26, air: true, special: 'gun', martial: true,
  keys: [[0, merge(torso(0.2, 0.15), L_AIR, A_PISTOL_DRAW)], [0.1, merge(torso(-0.2, 0.3), L_AIR, A_PISTOL2)], [0.44, merge(V1, L_AIR)]], rate: 28,
});
add({
  id: 'hl_air2', name: 'Xạ Kích Lơ Lửng', vi: 'Treo người giữa không trung, quét súng trường theo đường vòng', style: 3, dur: 0.92, cancel: 0.7, air: true, hover: true, skill: true, cd: 7, special: 'gun', martial: true,
  keys: [[0, merge(torso(0, 0.2), L_TUCK, A_RIFLE_LOW)], [0.14, merge(torso(0.5, 0.4), L_AIR, A_RIFLE)], [0.56, merge(torso(-0.5, 0.4), L_AIR, A_RIFLE)], [0.92, merge(V1, L_AIR)]], rate: 24,
});

// ======================= SLIDE (J after dodge / sprint): trượt thấp, bắn thấp =======================
add({
  id: 'hl_slide', name: 'Trượt Bắn', vi: 'Trượt sát đất: đá văng chân rồi xả ba phát vào kẻ ngã', style: 2, dur: 0.64, cancel: 0.42, special: 'gun', martial: true, limbs: ['FR'],
  keys: [[0, HL_SLIDE_POSE], [0.4, HL_SLIDE_POSE], [0.64, V1]], motion: [[0.0, 0.34, 9]], rate: 26,
  hits: [{ t: 0.12, range: 2.9, arc: 70, dmg: 6, kb: 3, up: -2, react: 'slam', stop: 0.06, vfx: 'kick' }],
});

// ======================= DEFENCE =======================
add({
  id: 'hl_phan', name: 'Phản Công Cận Chiến', vi: 'Gạt tay đối thủ, kẹp nòng vào sườn — nổ súng ngay khi kẻ kia lộ sơ hở', style: 1, dur: 0.66, cancel: 0.5, martial: true, special: 'riposte', dodgeCancel: 0.36,
  keys: [[0, HL_RIPOSTE], [0.4, HL_RIPOSTE], [0.66, V1]], rate: 24,
});
add({
  id: 'hl_truy', name: 'Nổ Phản Công', vi: 'Nòng shotgun chạm ngực kẻ vừa bị gạt — một phát xuyên giáp', style: 3, dur: 0.66, cancel: 0.44, finisher: true, special: 'gun', martial: true, armor: true, cine: true, shot: 'hl_truy',
  keys: [[0, merge(torso(0.6, 0.2), L_READY, A_SHOT_BACK)], [0.15, merge(torso(-0.4, 0.4), L_FWD, A_SHOT)], [0.66, V1]],
  motion: [[0.02, 0.14, 8]], approach: 2.0, rate: 26,
});

// ======================= SKILLS (K): trang bị chiến thuật =======================
add({
  id: 'hl_nem', name: 'Lựu Đạn Phá Mảnh', vi: 'Rút chốt, tung vòng cung — nảy trên nền rồi nổ sau 1,3 giây', style: 2, dur: 0.7, cancel: 0.46, skill: true, cd: 5, special: 'grenade', martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.1), L_READY, A_THROW_BACK)], [0.26, merge(torso(-0.9, 0.3), L_FWD, A_THROW)], [0.7, V1]], rate: 26,
});
add({
  id: 'hl_ap', name: 'Hỏa Lực Áp Chế', vi: 'Đứng vững, xả mười hai phát rải quanh mục tiêu — kẻ trúng đạn bị chậm lại', style: 2, dur: 1.38, cancel: 1.0, skill: true, cd: 8, special: 'gun', martial: true, armor: true,
  keys: [[0, merge(torso(0.3, 0.2), L_READY, A_RIFLE_LOW)], [0.2, merge(torso(-0.3, 0.3), L_FWD, A_RIFLE)], [1.1, merge(torso(-0.3, 0.3), L_FWD, A_RIFLE)], [1.38, HLST[2]]], rate: 24,
});
add({
  id: 'hl_min', name: 'Mìn Định Hướng', vi: 'Lùi một bước, cắm mìn hướng về phía trước — chạm dây tia đỏ là nổ cả vùng hình nón', style: 2, dur: 0.88, cancel: 0.56, skill: true, cd: 7, special: 'claymore', martial: true,
  keys: [[0, merge(torso(0, 0.4), L_KNEEL, A_PLANT)], [0.3, merge(torso(0, 0.6), L_KNEEL, A_PLANT)], [0.88, V1]], motion: [[0, 0.22, -4]], rate: 24,
});
add({
  id: 'hl_nhieu', name: 'Bom Gây Nhiễu', vi: 'Ném thiết bị chớp sáng – nhiễu sóng: đối thủ không thể né, chậm lại và kỹ năng bị kéo dài hồi', style: 2, dur: 0.72, cancel: 0.46, skill: true, cd: 12, special: 'jammer', martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.1), L_READY, A_THROW_BACK)], [0.24, merge(torso(-0.9, 0.3), L_FWD, A_THROW)], [0.72, V1]], rate: 26,
});
add({
  id: 'hl_quet', name: 'Quét Đạn Tổng Lực', vi: 'Giữ K: xả mười sáu phát quét một cung rộng — độ giật đẩy người lùi lại', style: 3, dur: 1.55, cancel: 1.2, skill: true, cd: 12, special: 'gun', martial: true, armor: true, cine: true, shot: 'hl_quet',
  keys: [[0, HL_CHARGE], [0.34, merge(torso(0.5, 0.35), L_BRACE, A_RIFLE)], [1.1, merge(torso(-0.5, 0.35), L_BRACE, A_RIFLE)], [1.55, HLST[2]]], motion: [[0.34, 1.12, -1.8]], rate: 24,
});
add({
  id: 'hl_snip', name: 'Phát Súng Tỉa', vi: 'Giữ J: ngắm bằng tia đỏ, một viên xuyên mọi thế thủ', style: 3, dur: 1.0, cancel: 0.7, finisher: true, skill: true, cd: 9, special: 'snipe', martial: true, armor: true,
  keys: [[0, merge(torso(0.3, 0.3), L_KNEEL, A_RIFLE)], [0.46, merge(torso(0.3, 0.3), L_KNEEL, A_RIFLE)], [1.0, V1]], rate: 22,
});

export const HL_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['hl_j1', 'hl_j2', 'hl_j3', 'hl_j4'],
  rush: ['hl_a1', 'hl_a2', 'hl_a3', 'hl_a4'],
  side: ['hl_s1', 'hl_s2', 'hl_s3', 'hl_s3'],
  air: ['hl_air1', 'hl_air1', 'hl_air1', 'hl_air1'],
};
export const HL_HUD_SKILLS = [
  { id: 'hl_nem', key: 'K' }, { id: 'hl_ap', key: '→K' }, { id: 'hl_min', key: '←K' },
  { id: 'hl_nhieu', key: 'Lướt+K' }, { id: 'hl_air2', key: 'Không+K' }, { id: 'hl_quet', key: 'Giữ K' },
];
export const HL_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Đổi Súng Liên Hoàn (J)', items: HL_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Áp Sát Cận Chiến (→ + J)', items: HL_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Du Kích Bắn Lướt (↔ + J)', items: HL_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không & Trượt Thấp', items: [{ input: 'Air J', id: 'hl_air1' }, { input: 'J sau Shift / khi chạy', id: 'hl_slide' }] },
  { group: 'Phản Công', items: [{ input: '← J (đúng nhịp)', id: 'hl_phan' }, { input: 'J sau khi gạt đòn', id: 'hl_truy' }, { input: 'Giữ J rồi thả', id: 'hl_snip' }] },
  { group: 'Trang Bị Chiến Thuật (K)', items: HL_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
void L_CROUCH; void A_PISTOL_DRAW; void A_RADIO;
export { A_RADIO, A_PISTOL1, A_PISTOL2, A_RIFLE, A_SHOT, A_AKIMBO_WIDE, A_AKIMBO_R, A_UP, L_BRACE, L_READY, L_FWD, L_KNEEL, A_THROW, A_PLANT };
