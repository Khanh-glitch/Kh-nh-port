import { add, slash, type MoveDef, type React } from './moves';
import { merge, torso, L_STAND, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  ODIN — Thần Vương Tiên Tri (Allfather).
//  Motion language: *Sovereign inevitability*. Upright spine, composed steps, economical spear
//  work where the left hand weaves Elder Futhark runes or rests behind the back while the right
//  hand guides Gungnir along calculated geometric lines. Zero wasted motion; every strike is a decree.
// ============================================================================================

const HAND = 1.45;
const A_SOVEREIGN: Pose = {
  armR: [-0.45, 0.25, -0.32],
  elbowR: [-0.65, 0, 0],
  handR: [HAND, 0, 0],
  armL: [0.22, -0.45, 0.35],
  elbowL: [-1.05, 0, 0],
  handL: [0.2, 0, 0],
};
const A_READY: Pose = {
  armR: [-0.72, 0.35, -0.35],
  elbowR: [-0.85, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.95, -0.35, 0.28],
  elbowL: [-0.9, 0, 0],
  handL: [0.4, 0, 0],
};
const A_THRUST_PREP: Pose = {
  armR: [-0.32, 0.72, -0.35],
  elbowR: [-1.45, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.85, -0.25, 0.35],
  elbowL: [-0.55, 0, 0],
  handL: [0.3, 0, 0],
};
const A_THRUST_OUT: Pose = {
  armR: [-1.52, 0.08, -0.12],
  elbowR: [-0.06, 0, 0],
  handR: [HAND, 0, 0],
  armL: [0.35, -0.35, 0.55],
  elbowL: [-0.5, 0, 0],
  handL: [0.2, 0, 0],
};
const A_DECREE_HIGH: Pose = {
  armR: [-2.65, 0.15, -0.22],
  elbowR: [-0.35, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-1.65, -0.35, 0.45],
  elbowL: [-0.45, 0, 0],
  handL: [0.4, 0, 0],
};
const A_DECREE_DOWN: Pose = {
  armR: [-0.52, 0.25, -0.3],
  elbowR: [-0.35, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.65, -0.3, 0.35],
  elbowL: [-0.4, 0, 0],
  handL: [0.3, 0, 0],
};
const A_SWEEP_OPEN: Pose = {
  armR: [-0.35, 0.12, -1.32],
  elbowR: [-0.25, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.55, -0.25, 0.85],
  elbowL: [-0.65, 0, 0],
  handL: [0.3, 0, 0],
};
const A_EYE_TOUCH: Pose = {
  armR: [-0.55, 0.35, -0.45],
  elbowR: [-0.75, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-1.95, 0.42, 0.25],
  elbowL: [-1.65, 0, 0],
  handL: [0.5, 0, 0],
  head: [-0.08, 0.12, 0],
};
const A_THROW_WIND: Pose = {
  armR: [-2.35, 0.55, -0.42],
  elbowR: [-0.85, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-1.35, -0.2, 0.25],
  elbowL: [-0.25, 0, 0],
  handL: [0.2, 0, 0],
};
const A_THROW_RELEASE: Pose = {
  armR: [-1.42, -0.25, -0.18],
  elbowR: [-0.08, 0, 0],
  handR: [HAND, 0, 0],
  armL: [0.45, -0.35, 0.65],
  elbowL: [-0.5, 0, 0],
  handL: [0.2, 0, 0],
};

export const OD_ST: Record<number, Pose> = {
  0: merge(torso(0, 0.02), L_STAND, A_SOVEREIGN, { head: [0.05, 0, 0] }),
  1: merge(torso(-0.18, 0.08), L_STANCE, A_READY, { head: [0.04, 0, 0] }),
  2: merge(torso(-0.22, 0.1), L_WIDE, A_READY, { head: [0.04, 0, 0] }),
  3: merge(torso(0, 0.14), L_LUNGE, A_READY, { head: [0.06, 0, 0] }),
};
const S1 = OD_ST[1], S2 = OD_ST[2];

export const OD_CHARGE: Pose = merge(torso(-0.28, -0.05), L_STANCE, A_DECREE_HIGH, { head: [-0.1, 0, 0] });
export const OD_PROPHECY_STANCE: Pose = merge(torso(-0.25, 0.04), L_STANCE, A_EYE_TOUCH);

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) {
  OUT[j] = [x, y, z];
}

/** Composed, regal stride: upright torso, Gungnir held steady like a royal scepter-spear. */
export function odinLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.32 + speed01 * 0.48;
  const lean = 0.08 + speed01 * 0.26;
  pj('hips', 0.02 * speed01, s * 0.08, s * 0.05);
  pj('spine', lean * 0.5, -s * 0.09, -s * 0.03);
  pj('chest', lean * 0.45, -s * 0.12, 0);
  pj('neck', -lean * 0.25 + 0.05, 0, 0);
  pj('head', -lean * 0.35 + 0.05, 0, 0);
  pj('thighL', -s * amp - 0.06, 0, 0.09);
  pj('kneeL', 0.22 + Math.max(0, c) * (0.48 + speed01 * 0.85), 0, 0);
  pj('footL', -0.08 + s * 0.15, 0, -0.06);
  pj('thighR', s * amp - 0.06, 0, -0.09);
  pj('kneeR', 0.22 + Math.max(0, -c) * (0.48 + speed01 * 0.85), 0, 0);
  pj('footR', -0.08 - s * 0.15, 0, 0.06);
  pj('armL', -0.55 + s * (0.18 + speed01 * 0.18), -0.35, 0.28);
  pj('elbowL', -0.88 - Math.max(0, -s) * 0.22, 0, 0);
  pj('handL', 0.3, 0, 0);
  pj('armR', -0.52 - s * 0.05, 0.32, -0.34);
  pj('elbowR', -0.78, 0, 0);
  pj('handR', HAND, 0, 0);
  pj('P', 0, -0.07 - speed01 * 0.05 + Math.abs(c) * 0.04, 0);
  return { ...(OUT as Pose) };
}

const CYAN = 0x5fd4ff, GOLD = 0xffd86b;

interface OdSwOpts {
  id: string; name: string; vi: string; style: 1 | 2 | 3;
  roll: number; a0: number; a1: number; pitch?: number; yaw?: number;
  t: number; dur: number; cancel: number;
  b0: Pose; b1: Pose; dmg: number; kb: number; up?: number; react: React;
  range: number; arc: number; stop?: number; shake?: number; sfx?: 'light' | 'heavy' | 'huge';
  vfx?: string; r?: number; col?: number; speed?: number; radial?: boolean; extra?: Partial<MoveDef>;
}

function odSw(o: OdSwOpts): MoveDef {
  const fx = { roll: o.roll, a0: o.a0, a1: o.a1, pitch: o.pitch ?? 0.08, yaw: o.yaw ?? 0, r: o.r ?? 2.8, w: 1.35, col: o.col ?? CYAN };
  return slash({
    id: o.id, name: o.name, vi: o.vi, style: o.style, hand: 'R',
    roll: o.roll, a0: o.a0, a1: o.a1, pitch: o.pitch, yaw: o.yaw,
    t: o.t, dur: o.dur, cancel: o.cancel,
    body0: o.b0, body1: o.b1, end: S1,
    dmg: o.dmg, kb: o.kb, up: o.up, react: o.react, range: o.range, arc: o.arc,
    stop: o.stop, shake: o.shake, sfx: o.sfx, r: o.r, col: o.col ?? CYAN,
    extra: {
      approach: 2.2, reach: 10, motion: [[0.02, o.t, o.speed ?? 5.2]], rate: 24,
      hits: [{
        t: o.t, range: o.range, arc: o.arc, dmg: o.dmg, kb: o.kb, up: o.up,
        react: o.react, stop: o.stop ?? 0.06, shake: o.shake, sfx: o.sfx ?? 'heavy',
        vfx: o.vfx ?? 'runeSlash', radial: o.radial, fx,
      }],
      ...o.extra,
    },
  });
}

// ======================= BASE CHAIN (J): Thương Pháp Allfather =======================
add({
  id: 'od_b1', name: 'Nhất Thương Định Mệnh', vi: 'Đòn đâm một tay chuẩn xác tuyệt đối — thương khí cổ ngữ xuyên thẳng quỹ đạo', style: 1, dur: 0.48, cancel: 0.26,
  keys: [[0, merge(torso(0.35, 0.14), L_STANCE, A_THRUST_PREP)], [0.14, merge(torso(-0.22, 0.38), L_LUNGE, A_THRUST_OUT)], [0.48, S1]],
  motion: [[0.02, 0.15, 6.2]], approach: 2.3, reach: 12, rate: 25,
  hits: [{
    t: 0.14, range: 4.5, arc: 42, dmg: 9, kb: 3.2, react: 'light', stop: 0.05, sfx: 'heavy', vfx: 'thrust',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.1, col: CYAN, y: 1.32 },
  }],
});

add(odSw({
  id: 'od_b2', name: 'Cổ Ngữ Hoành Tảo', vi: 'Quét thương điềm tĩnh khắc vệt vòng cung Elder Futhark trên không trung', style: 2,
  roll: 0.06, a0: -125, a1: 105, t: 0.18, dur: 0.54, cancel: 0.3,
  b0: merge(torso(-0.85, 0.12), L_WIDE, A_SWEEP_OPEN), b1: merge(torso(0.85, 0.2), L_STANCE, A_READY),
  dmg: 10, kb: 3.8, react: 'heavy', range: 4.6, arc: 135, vfx: 'runeSweep', r: 3.0, col: GOLD, speed: 4.8,
}));

add({
  id: 'od_b3', name: 'Song Ảnh Gungnir', vi: 'Hai mũi đâm nối tiếp tạo thương ảnh cổ ngữ xuyên qua mục tiêu', style: 2, dur: 0.64, cancel: 0.38,
  keys: [
    [0, merge(torso(0.4, 0.2), L_STANCE, A_THRUST_PREP)],
    [0.14, merge(torso(-0.25, 0.45), L_LUNGE, A_THRUST_OUT)],
    [0.24, merge(torso(0.3, 0.25), L_LUNGE_R, A_THRUST_PREP)],
    [0.36, merge(torso(-0.35, 0.55), L_LUNGE, A_THRUST_OUT)],
    [0.64, S2],
  ],
  motion: [[0.02, 0.36, 5.8]], approach: 2.4, reach: 12, rate: 26,
  hits: [
    { t: 0.14, range: 4.6, arc: 44, dmg: 6, kb: 1.6, react: 'light', stop: 0.04, vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.0, col: CYAN, y: 1.3 } },
    { t: 0.36, range: 5.0, arc: 46, dmg: 9, kb: 4.5, up: 3, react: 'heavy', stop: 0.08, shake: 0.35, sfx: 'heavy', vfx: 'lance', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.5, col: GOLD, y: 1.32 } },
  ],
});

add({
  id: 'od_b4', name: 'Thiên Vương Phán Quyết', vi: 'Dựng Gungnir giáng ấn xuống nền đá — cột sáng cổ ngữ bùng nổ và kích hoạt Cổ Ngữ Trận', style: 3, dur: 0.88, cancel: 0.58, finisher: true, armor: true,
  keys: [
    [0, merge(torso(0, -0.2), L_STANCE, A_DECREE_HIGH)],
    [0.22, merge(torso(0, -0.35), L_WIDE, A_DECREE_HIGH)],
    [0.36, merge(torso(0, 0.55), L_LUNGE, A_DECREE_DOWN)],
    [0.88, S2],
  ],
  arcs: [{ hand: 'R', t0: 0.22, t1: 0.36, a0: 125, a1: -50, roll: Math.PI / 2, hold: 0.14 }],
  motion: [[0.04, 0.34, 4.5]], approach: 2.0, rate: 22,
  hits: [{
    t: 0.36, range: 5.0, arc: 160, radial: true, dmg: 16, kb: 7.5, up: 6, react: 'launch',
    stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'decreePillar',
    fx: [
      { roll: Math.PI / 2, a0: 130, a1: -55, r: 3.1, w: 1.6, col: CYAN },
      { roll: Math.PI / 2, a0: 130, a1: -55, r: 3.5, w: 1.8, col: GOLD },
    ],
  }],
  ring: 0.36, flash: 0.36,
});

// ======================= RUSH CHAIN (→J): Truy Vết Định Mệnh =======================
add({
  id: 'od_r1', name: 'Bước Tiên Tri', vi: 'Lướt nhẹ trên mặt đất như định mệnh đã định, mũi Gungnir khóa chính diện', style: 1, dur: 0.5, cancel: 0.28,
  keys: [[0, merge(torso(0.45, 0.32), L_LUNGE, A_THRUST_PREP)], [0.15, merge(torso(-0.2, 0.58), L_LUNGE, A_THRUST_OUT)], [0.5, S1]],
  dash: [{ t0: 0.03, t1: 0.17, extra: 1.4, max: 8.5, dmg: 9, react: 'heavy', kb: 4, up: 1 }], rate: 25,
  hits: [{ t: 0.16, range: 4.4, arc: 44, dmg: 5, kb: 1.5, react: 'light', stop: 0.04, vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.1, col: CYAN, y: 1.3 } }],
});

add(odSw({
  id: 'od_r2', name: 'Quạ Ảnh Xuyên Tâm', vi: 'Chém chéo kèm bóng quạ thần lướt qua, hất bổng mục tiêu', style: 2,
  roll: -0.68, a0: 105, a1: -120, t: 0.18, dur: 0.56, cancel: 0.32,
  b0: merge(torso(0.65, 0.28), L_LUNGE, A_DECREE_DOWN), b1: merge(torso(-0.55, -0.05), L_LUNGE_R, A_DECREE_HIGH),
  dmg: 10, kb: 2.5, up: 8.5, react: 'launch', range: 4.5, arc: 95, vfx: 'ravenSlash', r: 3.0, col: CYAN, speed: 5.8,
}));

add({
  id: 'od_r3', name: 'Tam Ấn Cổ Ngữ', vi: 'Ba mũi đâm liên hoàn khắc ba ký tự cổ ngữ phát nổ', style: 2, dur: 0.72, cancel: 0.46,
  keys: [
    [0, merge(torso(0.35, 0.25), L_LUNGE, A_THRUST_PREP)],
    [0.12, merge(torso(-0.2, 0.45), L_LUNGE, A_THRUST_OUT)],
    [0.24, merge(torso(0.25, 0.45), L_LUNGE_R, A_THRUST_OUT)],
    [0.38, merge(torso(-0.3, 0.55), L_LUNGE, A_THRUST_OUT)],
    [0.72, S2],
  ],
  motion: [[0.02, 0.4, 5.2]], approach: 2.2, reach: 10, rate: 26,
  hits: [
    { t: 0.12, range: 4.5, arc: 45, dmg: 5, kb: 1.2, react: 'light', stop: 0.03, vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 2.9, col: CYAN, y: 1.35 } },
    { t: 0.24, range: 4.6, arc: 45, dmg: 5, kb: 1.2, react: 'light', stop: 0.03, vfx: 'thrust', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.1, col: GOLD, y: 1.25 } },
    { t: 0.38, range: 5.0, arc: 50, dmg: 9, kb: 5.0, up: 3, react: 'heavy', stop: 0.08, shake: 0.4, sfx: 'heavy', vfx: 'lance', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.5, col: CYAN, y: 1.32 } },
  ],
});

add({
  id: 'od_r4', name: 'Gungnir Phá Giới', vi: 'Đòn đâm xuyên thấu không gian — tạo luồng thương quang dài 7 mét bẻ cong quỹ đạo', style: 3, dur: 0.84, cancel: 0.54, finisher: true, armor: true,
  keys: [
    [0, merge(torso(0.5, 0.15), L_CROUCH, A_THRUST_PREP)],
    [0.22, merge(torso(0.55, 0.2), L_CROUCH, A_THRUST_PREP)],
    [0.34, merge(torso(-0.4, 0.65), L_LUNGE, A_THRUST_OUT)],
    [0.84, S2],
  ],
  motion: [[0.18, 0.36, 14]], approach: 2.5, reach: 14, rate: 24,
  hits: [{
    t: 0.34, range: 6.2, arc: 48, dmg: 17, kb: 10.5, up: 4, react: 'knock',
    stop: 0.13, shake: 0.7, sfx: 'huge', vfx: 'lanceBig',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.2, col: GOLD, y: 1.32 },
  }],
  flash: 0.34,
});

// ======================= SIDE CHAIN (↔J): Quỹ Đạo Thao Túng =======================
add(odSw({
  id: 'od_s1', name: 'Xoay Trục Vận Mệnh', vi: 'Bước lệch sang bên với phong thái đế vương, quét thương khóa góc tiếp cận', style: 1,
  roll: -0.1, a0: 125, a1: -115, t: 0.16, dur: 0.5, cancel: 0.28,
  b0: merge(torso(0.85, 0.15), L_WIDE, A_SWEEP_OPEN), b1: merge(torso(-0.85, 0.22), L_STANCE, A_READY),
  dmg: 8, kb: 3.0, react: 'light', range: 4.5, arc: 125, vfx: 'runeSlash', speed: 3.8,
  extra: { strafe: [0, 0.22, 8.5] },
}));

add(odSw({
  id: 'od_s2', name: 'Vòng Cung Huginn', vi: 'Đảo thân người chém vòng cung ngược cùng luồng lông vũ quạ thần', style: 2,
  roll: Math.PI - 0.15, a0: -120, a1: 85, t: 0.18, dur: 0.54, cancel: 0.3,
  b0: merge(torso(-0.85, 0.15), L_WIDE, A_SWEEP_OPEN), b1: merge(torso(0.85, 0.25), L_LUNGE_R, A_READY),
  dmg: 9, kb: 3.5, react: 'heavy', range: 4.6, arc: 130, vfx: 'ravenSlash', col: GOLD, speed: 4.0,
  extra: { strafe: [0, 0.22, -8.5] },
}));

add({
  id: 'od_s3', name: 'Trục Xuất Cửu Giới', vi: 'Vòng xoáy cổ ngữ kéo lệch bước chân đối thủ rồi đánh bật ra xa', style: 3, dur: 0.78, cancel: 0.5, finisher: true,
  keys: [
    [0, merge(torso(0.8, 0.15), L_WIDE, A_SWEEP_OPEN)],
    [0.36, merge(torso(-0.8, 0.25), L_WIDE, A_READY)],
    [0.78, S2],
  ],
  spin: [0.04, 0.4, 1], motion: [[0, 0.38, 4.2]], approach: 1.8, rate: 24,
  hits: [
    { t: 0.16, range: 4.4, arc: 180, radial: true, dmg: 6, kb: -2.0, up: 2, react: 'spin', stop: 0.03, vfx: 'runeSweep', fx: { roll: 0.05, a0: -180, a1: 180, r: 2.9, col: CYAN } },
    { t: 0.35, range: 4.8, arc: 180, radial: true, dmg: 12, kb: 8.5, up: 4, react: 'knock', stop: 0.1, shake: 0.55, sfx: 'huge', vfx: 'decreePillar', fx: { roll: -0.05, a0: -180, a1: 180, r: 3.4, w: 1.6, col: GOLD } },
  ],
  ring: 0.35,
});

// ======================= AIR CHAIN =======================
add({
  id: 'od_air1', name: 'Thiên Thương', vi: 'Đòn đâm thương chéo từ trên không trung với độ chính xác tuyệt đối', style: 2, dur: 0.52, cancel: 0.3, air: true, hover: true,
  keys: [
    [0, merge(torso(0.3, -0.1), L_TUCK, A_THRUST_PREP)],
    [0.15, merge(torso(-0.25, 0.35), L_AIR, A_THRUST_OUT)],
    [0.52, merge(S1, L_AIR)],
  ],
  approach: 2.0, reach: 14, rate: 24,
  hits: [{ t: 0.15, range: 4.4, arc: 75, dmg: 9, kb: 3.5, up: 4, react: 'heavy', stop: 0.06, vfx: 'lance', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.0, col: CYAN, y: 1.0 } }],
});

add({
  id: 'od_air2', name: 'Thiên Phạt Giáng', vi: 'Lơ lửng giữa vòng cổ ngữ rồi lao thương xuống tạo chấn động không gian', style: 3, dur: 0.92, cancel: 0.64, air: true, skill: true, cd: 6, special: 'dive', vy: [0.14, -26], armor: true,
  keys: [
    [0, merge(torso(0, -0.25), L_TUCK, A_DECREE_HIGH)],
    [0.16, merge(torso(0, 0.65), L_AIR, A_DECREE_DOWN)],
    [0.92, S2],
  ],
  arcs: [{ hand: 'R', t0: 0.08, t1: 0.18, a0: 130, a1: -60, roll: Math.PI / 2, hold: 0.2 }],
  hits: [{ t: 0.18, range: 4.2, arc: 120, dmg: 12, kb: 4, up: -16, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'decreePillar', fx: { roll: Math.PI / 2, a0: 130, a1: -60, r: 2.9, col: GOLD } }],
});

// ======================= PROPHECY & TACTICAL CONTROL (←J / Giữ J) =======================
add({
  id: 'od_tientri', name: 'Con Mắt Tiên Tri · Thấu Thị', vi: 'Mở Nhãn Quan Mimir quan sát và dự đoán hành động đối thủ — tự động bước qua không gian và phản đòn nếu bị tấn công trong nhịp tiên tri',
  style: 2, dur: 0.68, cancel: 0.44, cd: 3.5, special: 'prophecy', dodgeCancel: 0.36,
  keys: [
    [0, OD_PROPHECY_STANCE],
    [0.42, OD_PROPHECY_STANCE],
    [0.68, S1],
  ],
  rate: 24,
});

add({
  id: 'od_phankich', name: 'Gungnir · Phán Quyết Tiên Tri', vi: 'Đòn phản kích sau khi nhìn thấu quỹ đạo địch — dịch chuyển qua khe nứt cổ ngữ và đâm xuyên điểm yếu',
  style: 3, dur: 0.76, cancel: 0.48, invuln: [0, 0.42], cine: true, shot: 'od_phankich', special: 'prophecyRiposte',
  keys: [
    [0, merge(torso(0.45, 0.15), L_STANCE, A_THRUST_PREP)],
    [0.2, merge(torso(-0.35, 0.6), L_LUNGE, A_THRUST_OUT)],
    [0.76, S2],
  ],
  motion: [[0.02, 0.2, 12]], rate: 26,
  hits: [{
    t: 0.2, range: 5.6, arc: 110, dmg: 20, kb: 7, up: 8, react: 'launch',
    stop: 0.14, shake: 0.7, sfx: 'huge', vfx: 'lanceBig',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.9, col: GOLD, y: 1.32 },
  }],
  slowmo: [0.18, 0.38, 0.3], flash: 0.2, ring: 0.2,
});

add({
  id: 'od_trungphat', name: 'Ấn Trừng Phạt Allfather', vi: 'Giữ J: Kích nổ mọi Ấn Định Mệnh & Cổ Ngữ Trận trên sân, hút nhẹ mục tiêu bị đánh dấu vào mũi thương Gungnir',
  style: 3, dur: 0.92, cancel: 0.6, finisher: true, armor: true, special: 'fateDetonate',
  keys: [
    [0, OD_CHARGE],
    [0.24, merge(torso(0.45, 0.15), L_STANCE, A_THRUST_PREP)],
    [0.38, merge(torso(-0.35, 0.65), L_LUNGE, A_THRUST_OUT)],
    [0.92, S2],
  ],
  motion: [[0.2, 0.38, 8]], approach: 2.2, rate: 22,
  hits: [{
    t: 0.38, range: 5.8, arc: 90, dmg: 19, kb: 8.5, up: 5, react: 'knock',
    stop: 0.14, shake: 0.8, sfx: 'huge', vfx: 'lanceBig',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.0, col: CYAN, y: 1.32 },
  }],
  flash: 0.38, ring: 0.38,
});

// ======================= SKILLS (K) — CỔ NGỮ, GUNGNIR & HUGINN/MUNINN =======================
add({
  id: 'od_congu', name: 'Cổ Ngữ Trận · Yggdrasil', vi: 'Khắc vòng ma thuật cổ ngữ xuống chiến trường — làm chậm, đánh dấu địch và phát nổ khi cộng hưởng với Gungnir hoặc đôi quạ',
  style: 2, dur: 0.74, cancel: 0.46, skill: true, cd: 5.5, special: 'runeZone',
  keys: [
    [0, merge(torso(0, -0.18), L_WIDE, A_DECREE_HIGH)],
    [0.26, merge(torso(0, 0.38), L_STANCE, A_DECREE_DOWN)],
    [0.74, S1],
  ],
  hits: [{
    t: 0.26, range: 4.5, arc: 180, radial: true, dmg: 9, kb: 2.5, up: 3, react: 'heavy',
    stop: 0.06, shake: 0.4, sfx: 'heavy', vfx: 'decreePillar',
  }],
  ring: 0.26,
});

add({
  id: 'od_gungnir', name: 'Gungnir · Phóng Thương Định Mệnh', vi: 'Phóng Gungnir xuyên qua nhiều mục tiêu, cắm ấn cổ ngữ ở điểm cuối rồi tự động quay về tay Odin',
  style: 3, dur: 0.78, cancel: 0.48, skill: true, cd: 6.5, special: 'throwGungnir',
  keys: [
    [0, merge(torso(0.55, -0.1), L_STANCE, A_THROW_WIND)],
    [0.24, merge(torso(-0.45, 0.48), L_LUNGE, A_THROW_RELEASE)],
    [0.78, S1],
  ],
  rate: 24, flash: 0.24,
});

add({
  id: 'od_qua', name: 'Huginn & Muninn · Đôi Quạ Tuần Thiên', vi: 'Ra lệnh cho hai con quạ thần lao xuống quấy nhiễu theo gọng kìm, khắc Ấn Định Mệnh và kích nổ Cổ Ngữ Trận',
  style: 2, dur: 0.68, cancel: 0.42, skill: true, cd: 5.0, special: 'ravenCommand',
  keys: [
    [0, OD_PROPHECY_STANCE],
    [0.22, merge(torso(-0.25, 0.2), L_STANCE, A_SWEEP_OPEN)],
    [0.68, S1],
  ],
  rate: 24,
});

add({
  id: 'od_dichchuyen', name: 'Bước Nhảy Không Gian Cổ Ngữ', vi: 'Bẻ cong không gian dịch chuyển sang góc chiến thuật, để lại ấn cổ ngữ rồi tung cú đâm đón đầu',
  style: 3, dur: 0.76, cancel: 0.48, skill: true, cd: 6.0, invuln: [0.02, 0.28], special: 'runeBlink',
  keys: [
    [0, OD_PROPHECY_STANCE],
    [0.18, merge(torso(0.4, 0.2), L_STANCE, A_THRUST_PREP)],
    [0.32, merge(torso(-0.35, 0.55), L_LUNGE, A_THRUST_OUT)],
    [0.76, S2],
  ],
  motion: [[0.18, 0.34, 11]], rate: 26,
  hits: [{
    t: 0.32, range: 5.2, arc: 70, dmg: 14, kb: 6.5, up: 4, react: 'knock',
    stop: 0.1, shake: 0.5, sfx: 'huge', vfx: 'lance',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.6, col: CYAN, y: 1.32 },
  }],
});

add({
  id: 'od_phandinh', name: 'Phán Quyết Của Vua', vi: 'Giữ K: Triệu hồi 3 mũi Gungnir quang ảnh giáng chéo từ không trung khóa chặt quỹ đạo mục tiêu',
  style: 3, dur: 1.08, cancel: 0.76, skill: true, cd: 10.0, armor: true, cine: true, shot: 'od_phandinh', special: 'skySpears',
  keys: [
    [0, OD_CHARGE],
    [0.32, merge(torso(0, -0.3), L_WIDE, A_DECREE_HIGH)],
    [0.52, merge(torso(0, 0.45), L_LUNGE, A_DECREE_DOWN)],
    [1.08, S2],
  ],
  hits: [{
    t: 0.52, range: 5.5, arc: 180, radial: true, dmg: 16, kb: 7.5, up: 7, react: 'launch',
    stop: 0.12, shake: 0.75, sfx: 'huge', vfx: 'decreePillar',
  }],
  flash: 0.52, ring: 0.52,
});

export const OD_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['od_b1', 'od_b2', 'od_b3', 'od_b4'],
  rush: ['od_r1', 'od_r2', 'od_r3', 'od_r4'],
  side: ['od_s1', 'od_s2', 'od_s3', 'od_s3'],
  air: ['od_air1', 'od_air1', 'od_air1', 'od_air1'],
};

export const OD_HUD_SKILLS = [
  { id: 'od_congu', key: 'K' },
  { id: 'od_gungnir', key: '→K' },
  { id: 'od_qua', key: '←K' },
  { id: 'od_dichchuyen', key: 'Lướt+K' },
  { id: 'od_air2', key: 'Không+K' },
  { id: 'od_phandinh', key: 'Giữ K' },
];

export const OD_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Thương Pháp Allfather (J)', items: OD_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Truy Vết Định Mệnh (→ + J)', items: OD_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Quỹ Đạo Thao Túng (↔ + J)', items: OD_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J', id: 'od_air1' }] },
  { group: 'Tiên Tri & Trừng Phạt', items: [
    { input: '← J (Mở Nhãn Quan Tiên Tri)', id: 'od_tientri' },
    { input: 'Phản đòn khi Tiên Tri trúng nhịp', id: 'od_phankich' },
    { input: 'Giữ J rồi thả', id: 'od_trungphat' },
  ] },
  { group: 'Quyền Năng Allfather (K)', items: OD_HUD_SKILLS.map((s) => ({
    input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'),
    id: s.id,
  })) },
];
