import { add, slash, type MoveDef, type React } from './moves';
import { merge, torso, L_STAND, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  LUBAO — Chiến Thần Phương Thiên. Motion language: *mass in motion*. Wide base, shoulders square, the halberd
//  swung with the whole body — hips first, then spine, then arms. Every attack has a wind-up you can read and
//  a follow-through you can feel; the long weapon is never "waved", it is *thrown* along an arc.
// ============================================================================================

const HAND = 1.45;                         // wrist roll that aims the weapon along the forearm
const A_READY: Pose = { armR: [-0.75, 0.45, -0.45], elbowR: [-1.0, 0, 0], handR: [HAND, 0, 0], armL: [-1.15, -0.55, 0.3], elbowL: [-1.15, 0, 0], handL: [0.3, 0, 0] };
const A_CALM: Pose = { armR: [-0.2, 0.15, -0.35], elbowR: [-0.5, 0, 0], handR: [HAND, 0, 0], armL: [-0.1, -0.1, 0.4], elbowL: [-0.5, 0, 0], handL: [0.3, 0, 0] };
const A_HI: Pose = { armR: [-2.7, 0.2, -0.3], elbowR: [-0.5, 0, 0], handR: [HAND, 0, 0], armL: [-2.6, -0.4, 0.3], elbowL: [-0.6, 0, 0], handL: [0.3, 0, 0] };
const A_LO: Pose = { armR: [-0.5, 0.3, -0.4], elbowR: [-0.3, 0, 0], handR: [HAND, 0, 0], armL: [-0.7, -0.4, 0.3], elbowL: [-0.4, 0, 0], handL: [0.3, 0, 0] };
const A_BACK: Pose = { armR: [0.55, 0.9, -0.5], elbowR: [-0.5, 0, 0], handR: [HAND, 0, 0], armL: [-0.6, 0.2, 0.3], elbowL: [-0.9, 0, 0], handL: [0.3, 0, 0] };
const A_COUCH: Pose = { armR: [-1.35, 0.25, -0.3], elbowR: [-0.45, 0, 0], handR: [HAND, 0, 0], armL: [-1.2, -0.35, 0.25], elbowL: [-0.6, 0, 0], handL: [0.3, 0, 0] };
const A_THRUST: Pose = { armR: [-1.52, 0.1, -0.15], elbowR: [-0.05, 0, 0], handR: [HAND, 0, 0], armL: [-1.4, -0.4, 0.2], elbowL: [-0.2, 0, 0], handL: [0.3, 0, 0] };
const A_THRUST_PREP: Pose = { armR: [-0.4, 0.8, -0.4], elbowR: [-1.6, 0, 0], handR: [HAND, 0, 0], armL: [-1.0, -0.3, 0.2], elbowL: [-1.0, 0, 0], handL: [0.3, 0, 0] };
const A_SIDE: Pose = { armR: [-0.3, 0.1, -1.4], elbowR: [-0.2, 0, 0], handR: [HAND, 0, 0], armL: [-0.5, -0.2, 0.9], elbowL: [-0.8, 0, 0], handL: [0.3, 0, 0] };
const A_ROAR: Pose = { armR: [-2.4, 0.1, -0.8], elbowR: [-0.4, 0, 0], handR: [HAND, 0, 0], armL: [-0.4, -0.2, 1.5], elbowL: [-0.3, 0, 0], handL: [0.3, 0, 0], head: [-0.4, 0, 0] };

const L_RIDE: Pose = { thighL: [-0.85, 0.05, 0.9], kneeL: [1.05, 0, 0], footL: [-0.5, 0, -0.2], thighR: [-0.85, -0.05, -0.9], kneeR: [1.05, 0, 0], footR: [-0.5, 0, 0.2], P: [0, 0.5, -0.08] };
const L_RIDE_LOW: Pose = { ...L_RIDE, P: [0, 0.4, 0.0], thighL: [-1.0, 0.05, 0.95], thighR: [-1.0, -0.05, -0.95] };
const L_STOMP: Pose = { thighL: [-0.5, 0, 0.5], kneeL: [0.9, 0, 0], footL: [-0.4, 0, -0.3], thighR: [-0.2, 0, -0.45], kneeR: [0.5, 0, 0], footR: [-0.3, 0, 0.3], P: [0, -0.25, 0] };

export const LBST: Record<number, Pose> = {
  0: merge(torso(0, 0.03), L_STAND, A_CALM, { head: [0.06, 0, 0] }),
  1: merge(torso(-0.2, 0.12), L_STANCE, A_READY, { head: [0.05, 0, 0] }),
  2: merge(torso(-0.25, 0.14), L_WIDE, A_READY, { head: [0.05, 0, 0] }),
  3: merge(torso(0, 0.2), L_LUNGE, A_READY, { head: [0.08, 0, 0] }),
};
const S1 = LBST[1], S2 = LBST[2];
export const LB_RIDE: Pose = merge(torso(0, 0.35), L_RIDE, A_COUCH, { head: [0.06, 0, 0] });
export const LB_REAR: Pose = merge(torso(0, -0.35), L_RIDE_LOW, A_HI);

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Stomping advance: the whole frame rolls with each step, the halberd arm holding steady like a mast. */
export function lubaoLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.4 + speed01 * 0.6, lean = 0.14 + speed01 * 0.5;
  pj('hips', 0.04 * speed01, s * 0.14, s * 0.1);
  pj('spine', lean * 0.55, -s * 0.16, -s * 0.06); pj('chest', lean * 0.5, -s * 0.2, 0);
  pj('neck', -lean * 0.3 + 0.08, 0, 0); pj('head', -lean * 0.4 + 0.06, 0, 0);
  pj('thighL', -s * amp - 0.1, 0, 0.12); pj('kneeL', 0.3 + Math.max(0, c) * (0.6 + speed01 * 1.1), 0, 0); pj('footL', -0.12 + s * 0.2, 0, -0.1);
  pj('thighR', s * amp - 0.1, 0, -0.12); pj('kneeR', 0.3 + Math.max(0, -c) * (0.6 + speed01 * 1.1), 0, 0); pj('footR', -0.12 - s * 0.2, 0, 0.1);
  pj('armL', -0.9 + s * (0.25 + speed01 * 0.2), -0.5, 0.3); pj('elbowL', -1.1 - Math.max(0, -s) * 0.3, 0, 0); pj('handL', 0.3, 0, 0);
  pj('armR', -0.65 - s * 0.08, 0.45, -0.45); pj('elbowR', -1.0, 0, 0); pj('handR', HAND, 0, 0);
  pj('P', 0, -0.12 - speed01 * 0.08 + Math.abs(c) * 0.07, 0);
  return { ...(OUT as Pose) };
}
export const LB_CHARGE: Pose = merge(torso(-0.5, -0.1), L_WIDE, A_BACK, { head: [0.1, 0, 0] });

const FIRE = 0xff6a2a, GOLD = 0xffd060;
interface SwOpts {
  id: string; name: string; vi: string; style: 1 | 2 | 3; roll: number; a0: number; a1: number; pitch?: number; yaw?: number; t: number; dur: number; cancel: number;
  b0: Pose; b1: Pose; dmg: number; kb: number; up?: number; react: React; range: number; arc: number; stop?: number; shake?: number; sfx?: 'light' | 'heavy' | 'huge';
  vfx?: string; r?: number; col?: number; speed?: number; radial?: boolean; extra?: Partial<MoveDef>;
}
function sw(o: SwOpts): MoveDef {
  const fx = { roll: o.roll, a0: o.a0, a1: o.a1, pitch: o.pitch ?? 0.1, yaw: o.yaw ?? 0, r: o.r ?? 2.8, w: 1.5, col: o.col ?? FIRE };
  return slash({
    id: o.id, name: o.name, vi: o.vi, style: o.style, hand: 'R', roll: o.roll, a0: o.a0, a1: o.a1, pitch: o.pitch, yaw: o.yaw, t: o.t, dur: o.dur, cancel: o.cancel,
    body0: o.b0, body1: o.b1, end: S1, dmg: o.dmg, kb: o.kb, up: o.up, react: o.react, range: o.range, arc: o.arc, stop: o.stop, shake: o.shake, sfx: o.sfx, r: o.r, col: o.col ?? FIRE,
    extra: { approach: 2.5, reach: 12, motion: [[0.02, o.t, o.speed ?? 6]], rate: 22, martial: false,
      hits: [{ t: o.t, range: o.range, arc: o.arc, dmg: o.dmg, kb: o.kb, up: o.up, react: o.react, stop: o.stop ?? 0.07, shake: o.shake, sfx: o.sfx ?? 'heavy', vfx: o.vfx ?? 'cleave', radial: o.radial, fx }], ...o.extra },
  });
}

// ======================= BASE CHAIN (J): Kích Pháp Vô Song =======================
add(sw({ id: 'lb_bo', name: 'Bổ Kích', vi: 'Bổ thẳng từ trên xuống — nặng như núi đổ', style: 1, roll: Math.PI / 2, a0: 125, a1: -55, t: 0.22, dur: 0.64, cancel: 0.38,
  b0: merge(torso(0, -0.4), L_STANCE, A_HI), b1: merge(torso(0, 0.85), L_LUNGE, A_LO), dmg: 12, kb: 4, react: 'heavy', range: 4.2, arc: 75, stop: 0.09, shake: 0.4, vfx: 'chop', speed: 6 }));
add(sw({ id: 'lb_quet', name: 'Hoành Quét', vi: 'Quét ngang cả nửa vòng — hất tung mọi thứ trong tầm', style: 2, roll: 0.05, a0: -135, a1: 120, t: 0.26, dur: 0.7, cancel: 0.4,
  b0: merge(torso(-1.2, 0.1), L_WIDE, A_SIDE), b1: merge(torso(1.2, 0.25), L_WIDE, A_SIDE), dmg: 11, kb: 5.5, react: 'knock', range: 4.8, arc: 150, shake: 0.4, vfx: 'sweep', r: 3.2, speed: 4.4 }));
add(sw({ id: 'lb_hat', name: 'Hất Kích', vi: 'Xúc kích từ dưới lên — đối thủ bị hất bổng để truy đuổi', style: 2, roll: -0.75, a0: 105, a1: -125, t: 0.22, dur: 0.6, cancel: 0.34,
  b0: merge(torso(0.7, 0.4), L_LUNGE, A_LO), b1: merge(torso(-0.6, -0.1), L_LUNGE_R, A_HI), dmg: 10, kb: 2, up: 10.5, react: 'launch', range: 4.0, arc: 80, vfx: 'lift', speed: 5.4 }));
add({
  id: 'lb_tran', name: 'Trấn Địa Kích', vi: 'Nâng kích quá đầu rồi nện xuống — sóng chấn lan mặt đất, nhảy lên để tránh', style: 3, dur: 0.96, cancel: 0.64, finisher: true, special: 'quake', armor: true,
  keys: [[0, merge(torso(0, -0.2), L_CROUCH, A_BACK)], [0.24, merge(torso(0, -0.5), L_STANCE, A_HI)], [0.4, merge(torso(0, 0.95), L_LUNGE, A_LO)], [0.96, S2]],
  arcs: [{ hand: 'R', t0: 0.28, t1: 0.4, a0: 130, a1: -50, roll: Math.PI / 2, yaw: 0, hold: 0.14 }],
  hop: [0.1, 0.38, 0.9], motion: [[0.04, 0.4, 4]], approach: 1.8, rate: 22,
  hits: [{ t: 0.4, range: 4.6, arc: 180, radial: true, dmg: 17, kb: 7.5, up: 5, react: 'knock', stop: 0.14, shake: 0.9, sfx: 'huge', vfx: 'quake', fx: [{ roll: Math.PI / 2, a0: 135, a1: -55, r: 3.0, w: 1.8, col: FIRE }, { roll: Math.PI / 2, a0: 135, a1: -55, r: 3.4, w: 2.0, col: GOLD }] }],
  flash: 0.4, ring: 0.4,
});

// ======================= RUSH CHAIN (→J): Xung Trận =======================
add({
  id: 'lb_x1', name: 'Phá Trận Thích', vi: 'Lao thẳng, kích đưa trước — xuyên qua người cản đường', style: 1, dur: 0.54, cancel: 0.3, armor: true,
  keys: [[0, merge(torso(0.5, 0.45), L_LUNGE, A_THRUST_PREP)], [0.16, merge(torso(-0.2, 0.7), L_LUNGE, A_THRUST)], [0.54, S1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 1.1, max: 9, dmg: 11, react: 'knock', kb: 6, up: 1 }], rate: 22,
  hits: [{ t: 0.17, range: 4.4, arc: 40, dmg: 5, kb: 1, react: 'light', stop: 0.03, vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.0, col: FIRE, y: 1.3 } }],
});
add(sw({ id: 'lb_x2', name: 'Xuyên Giáp', vi: 'Đâm sâu một nhát — nghiền nát phòng thủ', style: 2, roll: 0, a0: 0, a1: 0, t: 0.2, dur: 0.58, cancel: 0.34,
  b0: merge(torso(0.6, 0.2), L_STANCE, A_THRUST_PREP), b1: merge(torso(-0.5, 0.6), L_LUNGE, A_THRUST), dmg: 14, kb: 8, up: 1, react: 'knock', range: 5.2, arc: 36, stop: 0.12, shake: 0.5, sfx: 'huge', vfx: 'thrust', speed: 8,
  extra: { armor: true, hits: [{ t: 0.2, range: 5.2, arc: 36, dmg: 14, kb: 8, up: 1, react: 'knock', stop: 0.12, shake: 0.5, sfx: 'huge', vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.6, col: FIRE, y: 1.3 } }] } }));
add({
  id: 'lb_x3', name: 'Loạn Kích', vi: 'Ba nhát chém liên hoàn từ ba góc', style: 2, dur: 0.82, cancel: 0.54,
  keys: [[0, merge(torso(-0.7, 0.3), L_LUNGE, A_HI)], [0.16, merge(torso(0.8, 0.4), L_LUNGE, A_LO)], [0.34, merge(torso(-0.8, 0.4), L_LUNGE_R, A_SIDE)], [0.52, merge(torso(0.9, 0.4), L_LUNGE, A_HI)], [0.82, S2]],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.15, a0: 120, a1: -40, roll: 0.6 }, { hand: 'R', t0: 0.24, t1: 0.33, a0: -130, a1: 50, roll: -0.3 }, { hand: 'R', t0: 0.42, t1: 0.52, a0: 125, a1: -55, roll: Math.PI / 2, hold: 0.1 }],
  motion: [[0, 0.5, 4.5]], approach: 2, reach: 10, rate: 24,
  hits: [
    { t: 0.15, range: 4.2, arc: 80, dmg: 6, kb: 1.4, react: 'light', stop: 0.04, fx: { roll: 0.6, a0: 120, a1: -40, r: 2.7, col: FIRE } },
    { t: 0.33, range: 4.4, arc: 100, dmg: 7, kb: 1.8, react: 'light', stop: 0.04, fx: { roll: -0.3, a0: -130, a1: 50, r: 2.8, col: FIRE } },
    { t: 0.52, range: 4.4, arc: 90, dmg: 10, kb: 5, up: 2, react: 'heavy', stop: 0.09, shake: 0.4, sfx: 'heavy', vfx: 'chop', fx: { roll: Math.PI / 2, a0: 125, a1: -55, r: 3, col: GOLD } },
  ],
});
add({
  id: 'lb_x4', name: 'Cuồng Phong Kích', vi: 'Xoay hai vòng, kích quét thành lốc xoáy', style: 3, dur: 0.92, cancel: 0.6, finisher: true, armor: true,
  keys: [[0, merge(torso(1.0, 0.1), L_WIDE, A_SIDE)], [0.3, merge(torso(-1.0, 0.1), L_WIDE, A_SIDE)], [0.6, merge(torso(1.0, 0.1), L_WIDE, A_SIDE)], [0.92, S2]],
  spin: [0.04, 0.6, -2], motion: [[0, 0.6, 5]], approach: 1.6, rate: 22,
  arcs: [{ hand: 'R', t0: 0.04, t1: 0.3, a0: -170, a1: 170, roll: 0.05 }, { hand: 'R', t0: 0.32, t1: 0.6, a0: -170, a1: 170, roll: 0.05, hold: 0.1 }],
  hits: [
    { t: 0.2, range: 4.6, arc: 180, radial: true, dmg: 7, kb: 1.5, react: 'light', stop: 0.04, vfx: 'sweep', fx: { roll: 0.05, a0: 180, a1: -180, r: 3.2, col: FIRE } },
    { t: 0.42, range: 4.6, arc: 180, radial: true, dmg: 8, kb: 2.5, react: 'heavy', stop: 0.05, vfx: 'sweep', fx: { roll: -0.05, a0: 180, a1: -180, r: 3.4, col: GOLD } },
    { t: 0.62, range: 4.9, arc: 180, radial: true, dmg: 11, kb: 7, up: 5, react: 'launch', stop: 0.1, shake: 0.6, sfx: 'huge', vfx: 'sweep', fx: [{ roll: 0.0, a0: 180, a1: -180, r: 3.6, w: 1.8, col: FIRE }, { roll: 0.0, a0: 180, a1: -180, r: 4.0, w: 2.0, col: GOLD }] },
  ],
});

// ======================= SIDE CHAIN (↔J): Hoành Hành =======================
add(sw({ id: 'lb_b1', name: 'Phản Quét', vi: 'Xoay người quét ngược chiều', style: 1, roll: -0.12, a0: 130, a1: -120, t: 0.2, dur: 0.54, cancel: 0.3,
  b0: merge(torso(1.0, 0.1), L_WIDE, A_SIDE), b1: merge(torso(-1.0, 0.2), L_WIDE, A_SIDE), dmg: 9, kb: 3.5, react: 'heavy', range: 4.6, arc: 130, vfx: 'sweep', speed: 3.4 }));
add(sw({ id: 'lb_b2', name: 'Đảo Kích', vi: 'Đổi tay, kích vòng lên cao rồi bổ chéo', style: 2, roll: Math.PI / 2 - 0.5, a0: 130, a1: -60, t: 0.24, dur: 0.6, cancel: 0.34,
  b0: merge(torso(-0.8, -0.2), L_WIDE, A_HI), b1: merge(torso(0.8, 0.6), L_LUNGE_R, A_LO), dmg: 10, kb: 4.5, react: 'heavy', range: 4.3, arc: 90, vfx: 'chop', speed: 3.8 }));
add(sw({ id: 'lb_b3', name: 'Phá Vây', vi: 'Một đòn quét cuối hất văng kẻ vây', style: 3, roll: 0.0, a0: -140, a1: 135, t: 0.26, dur: 0.68, cancel: 0.4,
  b0: merge(torso(-1.2, 0.1), L_WIDE, A_SIDE), b1: merge(torso(1.3, 0.3), L_WIDE, A_SIDE), dmg: 13, kb: 8, up: 3, react: 'knock', range: 5.0, arc: 170, shake: 0.5, sfx: 'huge', vfx: 'sweep', r: 3.4, speed: 3.4 }));

// ======================= AIR =======================
add({
  id: 'lb_air1', name: 'Truy Kích Thiên', vi: 'Vọt theo kẻ bị hất bổng và chém liên tiếp trên không', style: 2, dur: 0.62, cancel: 0.36, air: true, hover: true, special: 'airchase',
  keys: [[0, merge(torso(-0.6, 0), L_TUCK, A_HI)], [0.16, merge(torso(0.6, 0.3), L_AIR, A_LO)], [0.34, merge(torso(-0.5, 0.3), L_AIR, A_SIDE)], [0.62, merge(S1, L_AIR)]],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.16, a0: 125, a1: -55, roll: Math.PI / 2 - 0.3 }, { hand: 'R', t0: 0.24, t1: 0.34, a0: -130, a1: 120, roll: 0.05, hold: 0.1 }],
  approach: 2.4, reach: 26, rate: 24,
  hits: [
    { t: 0.16, range: 4.4, arc: 100, dmg: 6, kb: 1, up: 1.5, react: 'light', stop: 0.04, fx: { roll: Math.PI / 2 - 0.3, a0: 125, a1: -55, r: 2.8, col: FIRE } },
    { t: 0.34, range: 4.6, arc: 130, dmg: 9, kb: 5, up: -3, react: 'heavy', stop: 0.07, sfx: 'heavy', vfx: 'sweep', fx: { roll: 0.05, a0: -130, a1: 120, r: 3.0, col: GOLD } },
  ],
});
add({
  id: 'lb_air2', name: 'Thiên Giáng Kích', vi: 'Lao thẳng xuống như sao băng — mặt đất vỡ tung', style: 3, dur: 1.15, cancel: 0.86, air: true, skill: true, cd: 8, special: 'dive', vy: [0.12, -28], big: true, armor: true,
  keys: [[0, merge(torso(0, -0.3), L_TUCK, A_HI)], [0.14, merge(torso(0, 0.6), L_TUCK, A_HI)], [0.3, merge(torso(0, 0.9), L_CROUCH, A_LO)], [1.15, S2]], rate: 22,
});

// ======================= DEFENCE: Bất Khuất =======================
add({
  id: 'lb_phan', name: 'Bất Khuất Phản Kích', vi: 'Đứng vững chịu đòn — mỗi cú đánh trúng đều tiếp thêm Chiến Ý, rồi quét trả lại', style: 2, dur: 0.82, cancel: 0.5, armor: true, special: 'defy', dodgeCancel: 0.4,
  keys: [[0, merge(torso(-0.8, 0.0), L_STOMP, A_SIDE)], [0.34, merge(torso(-1.0, 0.1), L_STOMP, A_SIDE)], [0.44, merge(torso(1.2, 0.3), L_WIDE, A_SIDE)], [0.82, S2]],
  arcs: [{ hand: 'R', t0: 0.34, t1: 0.44, a0: -150, a1: 130, roll: 0.05, hold: 0.1 }], rate: 22,
  hits: [{ t: 0.44, range: 4.8, arc: 180, radial: true, dmg: 14, kb: 8, up: 3, react: 'knock', stop: 0.1, shake: 0.6, sfx: 'huge', vfx: 'sweep', fx: { roll: 0.05, a0: -150, a1: 130, r: 3.3, w: 1.7, col: GOLD } }],
});
add({
  id: 'lb_nghien', name: 'Nghiền Kích', vi: 'Giữ để gồng — nện nát phòng thủ, đất rạn thành mạng nhện', style: 3, dur: 1.0, cancel: 0.66, finisher: true, armor: true, special: 'quake',
  keys: [[0, LB_CHARGE], [0.26, merge(torso(0, -0.5), L_STANCE, A_HI)], [0.42, merge(torso(0, 1.0), L_LUNGE, A_LO)], [1.0, S2]],
  arcs: [{ hand: 'R', t0: 0.3, t1: 0.42, a0: 135, a1: -55, roll: Math.PI / 2, hold: 0.14 }],
  hop: [0.1, 0.4, 1.0], motion: [[0.1, 0.42, 5]], approach: 2.0, rate: 22,
  hits: [{ t: 0.42, range: 5.2, arc: 180, radial: true, dmg: 22, kb: 9, up: 6, react: 'slam', stop: 0.16, shake: 1.0, sfx: 'huge', vfx: 'quake', fx: [{ roll: Math.PI / 2, a0: 140, a1: -55, r: 3.4, w: 2.0, col: FIRE }, { roll: Math.PI / 2, a0: 140, a1: -55, r: 3.8, w: 2.2, col: GOLD }] }],
  flash: 0.42, ring: 0.42,
});

// ======================= SKILLS (K) — Xích Thố =======================
add({
  id: 'lb_xung', name: 'Xích Thố Xung', vi: 'Triệu Xích Thố, phi nước đại — giẫm nát trên đường, kết thúc bằng một nhát hất', style: 3, dur: 1.4, cancel: 1.04, skill: true, cd: 6, armor: true, special: 'ride',
  keys: [[0, LB_REAR], [0.24, LB_RIDE], [1.0, LB_RIDE], [1.12, merge(torso(-0.4, 0.2), L_RIDE, A_HI)], [1.4, S2]],
  arcs: [{ hand: 'R', t0: 1.02, t1: 1.12, a0: 110, a1: -130, roll: -0.7, hold: 0.12 }],
  motion: [[0.26, 1.0, 17]], rate: 20,
  hits: [{ t: 1.12, range: 4.8, arc: 140, dmg: 13, kb: 7, up: 9.5, react: 'launch', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'lift', fx: { roll: -0.7, a0: 110, a1: -130, r: 3.3, w: 1.8, col: FIRE } }],
});
add({
  id: 'lb_truy', name: 'Truy Phong', vi: 'Xích Thố đánh hơi và đuổi theo kẻ bỏ chạy — tông trúng là hất tung', style: 3, dur: 1.7, cancel: 1.3, skill: true, cd: 9, armor: true, special: 'ride',
  keys: [[0, LB_REAR], [0.22, LB_RIDE], [1.1, LB_RIDE], [1.2, merge(torso(-0.5, 0.2), L_RIDE, A_THRUST)], [1.7, S2]],
  motion: [[0.24, 1.1, 20]], rate: 20,
  hits: [{ t: 1.2, range: 5.0, arc: 70, dmg: 14, kb: 9, up: 6, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.6, col: GOLD, y: 1.4 } }],
});
add({
  id: 'lb_van', name: 'Vạn Quân Phá Trận', vi: 'Giữ để tụ — Xích Thố xông ba lượt xuyên đội hình, đổi hướng giữa chừng', style: 3, dur: 3.0, cancel: 2.5, skill: true, cd: 14, armor: true, special: 'ride', cine: true, shot: 'lb_van',
  keys: [[0, LB_REAR], [0.22, LB_RIDE], [0.78, LB_RIDE], [0.9, LB_REAR], [1.02, LB_RIDE], [1.56, LB_RIDE], [1.7, LB_REAR], [1.84, LB_RIDE], [2.3, LB_RIDE], [2.46, merge(torso(-0.4, 0.2), L_RIDE, A_HI)], [3.0, S2]],
  arcs: [{ hand: 'R', t0: 2.36, t1: 2.46, a0: 130, a1: -55, roll: Math.PI / 2, hold: 0.12 }],
  motion: [[0.26, 0.8, 18.5], [1.04, 1.58, 18.5], [1.86, 2.34, 18.5]], rate: 20,
  hits: [{ t: 2.46, range: 5.2, arc: 180, radial: true, dmg: 17, kb: 9, up: 8, react: 'launch', stop: 0.15, shake: 0.9, sfx: 'huge', vfx: 'quake', fx: [{ roll: Math.PI / 2, a0: 135, a1: -55, r: 3.4, w: 2.0, col: FIRE }, { roll: Math.PI / 2, a0: 135, a1: -55, r: 3.8, w: 2.2, col: GOLD }] }],
  flash: 2.46, ring: 2.46, slowmo: [2.46, 0.4, 0.35],
});
add({
  id: 'lb_chan', name: 'Hống Thiên Chấn Địa', vi: 'Gầm vang, giậm chân — sóng chấn đẩy văng kẻ áp sát và tiếp thêm Chiến Ý', style: 3, dur: 0.96, cancel: 0.62, skill: true, cd: 9, armor: true, special: 'roar',
  keys: [[0, merge(torso(0, -0.3), L_STOMP, A_BACK)], [0.34, merge(torso(0, -0.5), L_STOMP, A_ROAR)], [0.44, merge(torso(0, 0.2), L_WIDE, A_ROAR)], [0.96, S2]], rate: 22,
  hits: [{ t: 0.44, range: 5.4, arc: 180, radial: true, dmg: 8, kb: 9, up: 3, react: 'knock', stop: 0.1, shake: 0.8, sfx: 'huge', vfx: 'roar' }], ring: 0.44, flash: 0.44,
});
add({
  id: 'lb_phi', name: 'Xích Thố Phi Trảm', vi: 'Xích Thố nhảy vọt, chém xuống ở điểm rơi — chấn động lan rộng', style: 3, dur: 1.1, cancel: 0.76, skill: true, cd: 7, air: true, special: 'leap', vy: [0.04, 13], invuln: [0.02, 0.2],
  keys: [[0, LB_REAR], [0.2, merge(torso(0, 0.1), L_RIDE, A_HI)], [0.58, merge(torso(0, 0.3), L_RIDE, A_HI)], [0.7, merge(torso(0, 0.9), L_RIDE_LOW, A_LO)], [1.1, S2]],
  arcs: [{ hand: 'R', t0: 0.58, t1: 0.7, a0: 130, a1: -55, roll: Math.PI / 2, hold: 0.12 }],
  motion: [[0.04, 0.66, 15]], rate: 22,
  hits: [{ t: 0.7, range: 4.6, arc: 120, dmg: 14, kb: 6, up: 5, react: 'knock', stop: 0.1, shake: 0.6, sfx: 'huge', vfx: 'chop', fx: { roll: Math.PI / 2, a0: 130, a1: -55, r: 3.3, w: 1.8, col: FIRE } }],
});
export const LB_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['lb_bo', 'lb_quet', 'lb_hat', 'lb_tran'],
  rush: ['lb_x1', 'lb_x2', 'lb_x3', 'lb_x4'],
  side: ['lb_b1', 'lb_b2', 'lb_b3', 'lb_b3'],
  air: ['lb_air1', 'lb_air1', 'lb_air1', 'lb_air1'],
};
export const LB_COST: Record<string, number> = { lb_truy: 15, lb_van: 35, lb_xung: 0, lb_phi: 0, lb_chan: 0, lb_air2: 0 };
export const LB_HUD_SKILLS = [
  { id: 'lb_xung', key: 'K' }, { id: 'lb_truy', key: '→K' }, { id: 'lb_chan', key: '←K' },
  { id: 'lb_phi', key: 'Lướt+K' }, { id: 'lb_air2', key: 'Không+K' }, { id: 'lb_van', key: 'Giữ K' },
];
export const LB_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Kích Pháp Vô Song (J)', items: LB_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Xung Trận (→ + J)', items: LB_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Hoành Hành (↔ + J)', items: LB_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J (gần kẻ bị hất)', id: 'lb_air1' }] },
  { group: 'Bất Khuất', items: [{ input: '← J', id: 'lb_phan' }, { input: 'Giữ J rồi thả', id: 'lb_nghien' }] },
  { group: 'Xích Thố & Hống Thiên (K)', items: LB_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
void S1;
