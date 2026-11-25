import { add, slash } from './moves';
import { merge, torso, L_LUNGE, L_LUNGE_R, L_CROUCH, L_TUCK, L_AIR, L_STAND, A_HIGH_R, A_LOW_R, A_BACK_R, A_THRUST_R } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ---------------- Sasuke's Shinobi Body Language: Agile, Low, Tactical, Hand-Seal & Chokutō ----------------
const L_SHINOBI: Pose = {
  thighL: [-0.58, 0.08, 0.16], kneeL: [0.88, 0, 0], footL: [-0.3, 0, -0.14],
  thighR: [0.34, -0.08, -0.18], kneeR: [0.46, 0, 0], footR: [-0.68, 0, 0.16],
  P: [0, -0.14, 0],
};
// Half-seal left hand held poised near chest; right hand holding Kusanagi low/angled behind hip
const SA_SEAL_L: Pose = { armL: [-0.85, -0.62, 0.25], elbowL: [-1.45, 0, 0], handL: [0.2, 0.4, -0.3] };
const SA_TWO_SEAL: Pose = {
  armL: [-0.95, -0.68, 0.22], elbowL: [-1.52, 0, 0], handL: [0.15, 0.5, -0.4],
  armR: [-0.95, 0.68, -0.22], elbowR: [-1.52, 0, 0], handR: [0.15, -0.5, 0.4],
};
const SA_MOUTH_R: Pose = {
  armR: [-1.55, 0.45, -0.18], elbowR: [-1.65, 0, 0], handR: [0.3, 0, 0],
  armL: [-0.45, -0.3, 0.35], elbowL: [-0.9, 0, 0], handL: [0, 0, 0],
};
const SA_REV_R: Pose = { armR: [0.42, -0.18, -0.42], elbowR: [-0.55, 0, 0], handR: [1.35, 0, -0.25] };
const SA_CHIDORI_CROUCH: Pose = {
  // Left hand igniting Chidori low beside knee; right hand gripping left forearm!
  armL: [0.45, 0.15, 0.38], elbowL: [-0.45, 0, 0], handL: [-0.2, 0, 0],
  armR: [-0.65, 0.72, -0.15], elbowR: [-1.15, 0, 0], handR: [0.1, 0, 0],
};
const SA_CHIDORI_THRUST: Pose = {
  armL: [-1.52, -0.06, 0.05], elbowL: [-0.05, 0, 0], handL: [-0.1, 0, 0],
  armR: [0.55, 0, -0.45], elbowR: [-0.5, 0, 0], handR: [1.2, 0, 0],
};
// Uchiha acrobatic high roundhouse kick poses
const L_HIGH_KICK_L: Pose = {
  thighR: [-0.22, -0.2, -0.12], kneeR: [0.35, 0, 0], footR: [-0.15, 0, 0.1],
  thighL: [-1.85, 0.35, 0.55], kneeL: [0.12, 0, 0], footL: [0.35, 0, 0],
  P: [0, 0.02, 0.06],
};
const L_SOMERSAULT_KICK: Pose = {
  thighL: [-2.1, 0.1, 0.18], kneeL: [0.15, 0, 0], footL: [0.4, 0, 0],
  thighR: [-0.9, -0.1, -0.18], kneeR: [1.45, 0, 0], footR: [-0.3, 0, 0],
  P: [0, 0.18, 0],
};

export const SST: Record<number, Pose> = {
  0: merge(torso(-0.12, 0.04), L_STAND, {
    armR: [0.12, 0.08, -0.18], elbowR: [-0.32, 0, 0], handR: [0, 0, 0],
    armL: [-0.15, -0.35, 0.2], elbowL: [-0.95, 0, 0], handL: [0.1, 0, 0],
  }),
  1: merge(torso(-0.34, 0.24), L_SHINOBI, SA_REV_R, SA_SEAL_L),
  2: merge(torso(-0.26, 0.3), L_SHINOBI, { armR: [-0.65, 0.25, -0.38], elbowR: [-0.55, 0, 0], handR: [1.15, 0, 0] }, SA_SEAL_L),
  3: merge(torso(-0.22, 0.34), L_SHINOBI, SA_REV_R, { armL: [-0.55, -0.25, 0.35], elbowL: [-0.75, 0, 0], handL: [-0.25, 0, 0] }),
};

/** Authentic Uchiha Shinobi Sprint: deep aerodynamic forward lean, arms swept back, eyes locked ahead */
const SOUT: Record<string, V3> = {};
function sj(j: Joint | 'P', x: number, y: number, z: number) { SOUT[j] = [x, y, z]; }
export function sasukeLocomotion(phase: number, speed01: number, style: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.52 + speed01 * 0.56;
  const ninjaLean = 0.18 + speed01 * 0.52;
  sj('hips', 0.08 * speed01, s * 0.14, 0);
  sj('spine', ninjaLean * 0.55, -s * 0.1, 0);
  sj('chest', ninjaLean * 0.55, -s * 0.14, 0);
  sj('neck', -ninjaLean * 0.35, s * 0.08, 0);
  sj('head', -ninjaLean * 0.65, s * 0.05, 0);
  sj('thighL', -s * amp - 0.16, 0, 0.06);
  sj('kneeL', 0.3 + Math.max(0, c) * (0.68 + speed01 * 0.95), 0, 0);
  sj('footL', -0.14 + s * 0.22, 0, 0);
  sj('thighR', s * amp - 0.16, 0, -0.06);
  sj('kneeR', 0.3 + Math.max(0, -c) * (0.68 + speed01 * 0.95), 0, 0);
  sj('footR', -0.14 - s * 0.22, 0, 0);
  if (speed01 > 0.35) {
    // Classic shinobi sprint: arms swept aerodynamically behind torso!
    const sweep = 0.75 + speed01 * 0.55;
    sj('armL', sweep - s * 0.08, 0.1, 0.34);
    sj('elbowL', -0.18, 0, 0);
    sj('handL', 0, 0, 0);
    sj('armR', sweep + s * 0.08, -0.1, -0.34);
    sj('elbowR', -0.2, 0, 0);
    sj('handR', style > 0 ? 1.35 : 0, 0, 0);
  } else {
    sj('armL', -0.55 + s * 0.25, -0.45, 0.22);
    sj('elbowL', -1.25, 0, 0);
    sj('handL', 0.15, 0, 0);
    sj('armR', 0.35 - s * 0.25, -0.15, -0.35);
    sj('elbowR', -0.45, 0, 0);
    sj('handR', style > 0 ? 1.25 : 0, 0, 0);
  }
  sj('P', 0, -0.08 - speed01 * 0.1 + Math.abs(c) * 0.05, 0);
  return { ...(SOUT as Pose) };
}

export const SASUKE_SEAL_CHARGE: Pose = merge(torso(0, 0.14), L_SHINOBI, SA_TWO_SEAL);

const S1 = SST[1];
const RBLUE = 0x4db8ff, VIO = 0xb458ff, WHT = 0xffffff;

// ======================= 1. BASE CHAIN: Kenjutsu -> Taijutsu Kick -> Chidori Spear -> Kagutsuchi =======================
add(slash({
  id: 's_sen', name: 'Kusanagi · Thiểm Điện', vi: 'Tốc Trảm Lôi Quang', style: 1, hand: 'R',
  roll: 0.18, a0: -125, a1: 80, t: 0.09, dur: 0.38, cancel: 0.18, col: RBLUE, r: 2.3,
  body0: merge(torso(-0.85, 0.24), L_SHINOBI, SA_SEAL_L),
  body1: merge(torso(0.82, 0.3), L_LUNGE, SA_SEAL_L),
  end: S1, dmg: 8, kb: 2.4, range: 3.1, arc: 90, extra: { approach: 2.1, rate: 26 },
}));

add({
  id: 's_renkyaku', name: 'Uchiha Thể Thuật · Lôi Cước', vi: 'Uchiha Toàn Phong Cước', style: 1, dur: 0.44, cancel: 0.22, martial: true,
  keys: [
    [0, merge(torso(0.55, 0.15), L_SHINOBI, SA_REV_R, SA_SEAL_L)],
    [0.11, merge(torso(-0.95, -0.22, 0.28), L_HIGH_KICK_L, { armR: [0.65, 0, -0.5], armL: [0.4, 0, 0.6] })],
    [0.44, S1],
  ],
  spin: [0.02, 0.18, -0.5],
  motion: [[0, 0.14, 5.5]], approach: 2.0, rate: 26,
  hits: [{
    t: 0.11, range: 3.0, arc: 105, dmg: 9, kb: 3.2, up: 3.5, react: 'heavy', stop: 0.06, sfx: 'heavy',
    fx: { roll: -0.25, a0: 115, a1: -95, r: 2.2, w: 1.1, col: VIO, y: 1.15 },
  }],
});

add({
  id: 's_eiso', name: 'Raiton: Chidori Eisō', vi: 'Thiên Điểu Nhuệ Thương', style: 3, dur: 0.54, cancel: 0.29,
  keys: [
    [0, merge(torso(0.55, 0.2), L_SHINOBI, SA_CHIDORI_CROUCH)],
    [0.14, merge(torso(-0.65, 0.38), L_LUNGE_R, SA_CHIDORI_THRUST)],
    [0.54, SST[3]],
  ],
  motion: [[0, 0.12, 2.5]], approach: 4.2, rate: 24,
  hits: [{
    t: 0.14, range: 5.8, arc: 42, dmg: 12, kb: 4.5, react: 'heavy', stop: 0.08, shake: 0.35, sfx: 'heavy',
    vfx: 'chidoriSpear',
    fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4.8, col: RBLUE, y: 1.2 },
  }],
});

add({
  id: 's_kagutsuchi', name: 'Enton: Susanoo Kagutsuchi', vi: 'Viêm Độn · Hắc Viêm Cự Kiếm', style: 3, dur: 0.84, cancel: 0.54, finisher: true, armor: true,
  keys: [
    [0, merge(torso(-0.4, -0.2), L_CROUCH, A_HIGH_R, SA_TWO_SEAL)],
    [0.18, merge(torso(-0.5, -0.25), L_CROUCH, A_HIGH_R, SA_SEAL_L)],
    [0.31, merge(torso(0.65, 0.72), L_LUNGE, A_LOW_R, SA_SEAL_L)],
    [0.84, S1],
  ],
  arcs: [{ hand: 'R', t0: 0.2, t1: 0.31, a0: 128, a1: -62, roll: Math.PI / 2 - 0.2, hold: 0.14 }],
  motion: [[0.06, 0.3, 5.5]], approach: 2.8,
  hits: [{
    t: 0.31, range: 4.5, arc: 95, dmg: 18, kb: 8.5, up: 3, react: 'knock', stop: 0.13, shake: 0.65, sfx: 'huge',
    vfx: 'kagutsuchi',
    fx: [
      { roll: Math.PI / 2 - 0.2, a0: 130, a1: -62, r: 3.3, w: 1.5, col: VIO },
      { roll: Math.PI / 2 - 0.2, a0: 130, a1: -62, r: 3.7, w: 1.2, col: 0xff2055 },
    ],
  }],
  flash: 0.31, ring: 0.31,
});

// ======================= 2. RUSH CHAIN (→ + J): Shunshin Blink -> Nagashi -> Shishi Rendan -> Chidori =======================
add({
  id: 's_shunshin_giri', name: 'Shunshin · Lôi Ảnh Trảm', vi: 'Thuấn Thân Đột Trảm', style: 1, dur: 0.44, cancel: 0.23, invuln: [0.02, 0.16],
  keys: [
    [0, merge(torso(-0.5, 0.45), L_CROUCH, SA_REV_R, SA_SEAL_L)],
    [0.13, merge(torso(0.75, 0.38), L_LUNGE, { armR: [-0.2, -0.3, -1.35], elbowR: [-0.15, 0, 0], handR: [1.4, 0, 0] }, SA_SEAL_L)],
    [0.44, S1],
  ],
  dash: [{ t0: 0.02, t1: 0.13, extra: 2.2, max: 9.5, dmg: 9, react: 'light', kb: 2.5 }],
  rate: 28,
});

add({
  id: 's_nagashi', name: 'Raiton: Chidori Nagashi', vi: 'Thiên Điểu Lưu Điện', style: 3, dur: 0.56, cancel: 0.32,
  keys: [
    [0, merge(torso(0, 0.35), L_CROUCH, SA_TWO_SEAL)],
    [0.16, merge(torso(0, -0.18), L_SHINOBI, { armR: [0.1, -0.2, -1.4], armL: [0.1, 0.2, 1.4], handR: [1.3, 0, 0] })],
    [0.56, SST[3]],
  ],
  hits: [
    { t: 0.14, range: 4.1, arc: 180, radial: true, dmg: 6, kb: -1.2, up: 2.5, react: 'light', stop: 0.04, vfx: 'nagashi' },
    { t: 0.24, range: 4.2, arc: 180, radial: true, dmg: 7, kb: 2.5, up: 3.5, react: 'heavy', stop: 0.06, sfx: 'heavy' },
  ],
  rate: 24,
});

add({
  id: 's_shishi', name: 'Shishi Rendan · Liên Cước', vi: 'Sư Tử Liên Đạn', style: 1, dur: 0.62, cancel: 0.38, martial: true,
  keys: [
    [0, merge(torso(0.4, 0.35), L_CROUCH, SA_REV_R, SA_SEAL_L)],
    [0.14, merge(torso(-0.5, -0.45), L_SOMERSAULT_KICK, { armR: [0.6, 0, -0.5], armL: [0.6, 0, 0.5] })],
    [0.3, merge(torso(0.5, 0.55), L_HIGH_KICK_L, SA_REV_R, SA_SEAL_L)],
    [0.62, S1],
  ],
  hop: [0.05, 0.36, 1.35],
  motion: [[0, 0.3, 4.5]], approach: 2.0, rate: 26,
  hits: [
    { t: 0.13, range: 2.9, arc: 90, dmg: 6, kb: 1.0, up: 7, react: 'launch', stop: 0.05, fx: { roll: Math.PI / 2, a0: -85, a1: 120, r: 2.0, col: RBLUE } },
    { t: 0.29, range: 3.1, arc: 95, dmg: 9, kb: 4, up: 2, react: 'heavy', stop: 0.07, sfx: 'heavy', fx: { roll: Math.PI / 2 + 0.2, a0: 120, a1: -70, r: 2.3, col: VIO } },
  ],
});

add({
  id: 's_chidori_rush', name: 'Hiken: Chidori Raikiri', vi: 'Thiên Điểu Tuyệt Kích', style: 3, dur: 0.82, cancel: 0.54, finisher: true, armor: true,
  keys: [
    [0, merge(torso(0.35, 0.52), L_CROUCH, SA_CHIDORI_CROUCH)],
    [0.2, merge(torso(0.4, 0.58), L_CROUCH, SA_CHIDORI_CROUCH)],
    [0.32, merge(torso(-0.7, 0.48), L_LUNGE_R, SA_CHIDORI_THRUST)],
    [0.82, SST[3]],
  ],
  dash: [{ t0: 0.18, t1: 0.32, extra: 2.6, max: 12.5, dmg: 20, react: 'knock', kb: 11, up: 4 }],
  flash: 0.3, ring: 0.32, rate: 28,
});

// ======================= 3. SIDE CHAIN (↔ + J): Ranged-Melee Shinobi Weaving =======================
add({
  id: 's_shuriken', name: 'Raiton: Fuuma Shuriken', vi: 'Lôi Điện Phong Ma Tiêu', style: 1, dur: 0.48, cancel: 0.25,
  keys: [
    [0, merge(torso(-0.7, 0.2), L_SHINOBI, { armL: [0.5, 0.4, 0.4], elbowL: [-1.1, 0, 0] }, SA_REV_R)],
    [0.15, merge(torso(0.75, 0.25), L_SHINOBI, { armL: [-1.35, 0.5, 0.2], elbowL: [-0.1, 0, 0] }, SA_REV_R)],
    [0.48, S1],
  ],
  strafe: [0, 0.24, 10.5],
  proj: [{ t: 0.14, kind: 'shuriken', count: 2, spread: 0.14, dmg: 7, speed: 27, range: 22, react: 'light' }],
  rate: 26,
});

add({
  id: 's_hosenka', name: 'Katon: Hōsenka Tsumabeni', vi: 'Hỏa Độn · Phụng Tiên Hoa Hỏa', style: 1, dur: 0.58, cancel: 0.34,
  keys: [
    [0, merge(torso(0, 0.15), L_CROUCH, SA_TWO_SEAL)],
    [0.16, merge(torso(0, -0.2), L_TUCK, SA_MOUTH_R)],
    [0.58, S1],
  ],
  hop: [0.04, 0.38, 1.2],
  strafe: [0, 0.28, -9.5],
  motion: [[0, 0.25, -4.5]],
  proj: [{ t: 0.18, kind: 'fireball', count: 3, spread: 0.24, dmg: 8, speed: 23, range: 20, react: 'heavy' }],
  rate: 24,
});

add({
  id: 's_senbon', name: 'Raiton: Chidori Senbon', vi: 'Thiên Điểu Thiên Bản', style: 3, dur: 0.62, cancel: 0.38, finisher: true,
  keys: [
    [0, merge(torso(0.6, 0.2), L_SHINOBI, SA_CHIDORI_CROUCH)],
    [0.2, merge(torso(-0.7, 0.25), L_LUNGE_R, { armL: [-1.35, -0.35, 0.3], elbowL: [-0.1, 0, 0], armR: [0.4, 0, -0.4] })],
    [0.62, SST[3]],
  ],
  strafe: [0, 0.22, 8.5],
  proj: [{ t: 0.19, kind: 'senbon', count: 5, spread: 0.32, dmg: 6, speed: 34, range: 24, react: 'heavy' }],
  flash: 0.19, rate: 26,
});

// ======================= 4. BACK + J: Susanoo Ribcage Guard + Launcher =======================
add({
  id: 's_susanoo_guard', name: 'Susanoo · Cốt Giáp Thăng Lôi', vi: 'Susanoo Phản Giáp & Hất Tung', style: 2, dur: 0.66, cancel: 0.38, special: 'susanooGuard',
  keys: [
    [0, merge(torso(0, 0.28), L_CROUCH, SA_TWO_SEAL)],
    [0.16, merge(torso(-0.3, -0.35), L_SHINOBI, A_HIGH_R, SA_SEAL_L)],
    [0.66, S1],
  ],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.17, a0: -80, a1: 125, roll: Math.PI / 2, hold: 0.12 }],
  hits: [{
    t: 0.16, range: 3.3, arc: 110, dmg: 10, kb: 0.8, up: 13.8, react: 'launch', stop: 0.08, shake: 0.35, sfx: 'heavy',
    fx: [{ roll: Math.PI / 2, a0: -80, a1: 128, r: 2.4, col: VIO, w: 1.3 }, { roll: Math.PI / 2, a0: -80, a1: 128, r: 2.7, col: RBLUE }],
  }],
  motion: [[0, 0.08, -2.5]], approach: 1.8, rate: 26,
});

// ======================= 5. AIR CHAIN: Eagle Aerial Kenjutsu & Ninjutsu =======================
add(slash({
  id: 's_air1', name: 'Taka · Không Thiểm I', vi: 'Ưng Dực Trảm I', style: 1, hand: 'R',
  roll: 0.15, a0: -115, a1: 75, t: 0.09, dur: 0.36, cancel: 0.18, col: RBLUE, r: 2.2,
  body0: merge(torso(-0.7, 0.1), L_AIR, SA_SEAL_L),
  body1: merge(torso(0.65, 0.2), L_AIR, SA_SEAL_L),
  end: merge(S1, L_AIR), dmg: 7, kb: 0.8, up: 5.8, extra: { air: true, hover: true, approach: 2.0 },
}));

add({
  id: 's_air2', name: 'Taka · Toàn Không Cước', vi: 'Ưng Toàn Cước II', style: 1, dur: 0.38, cancel: 0.2, air: true, hover: true, martial: true,
  keys: [
    [0, merge(torso(0.6, 0.1), L_TUCK, SA_REV_R, SA_SEAL_L)],
    [0.11, merge(torso(-0.75, -0.15), L_HIGH_KICK_L, SA_REV_R, SA_SEAL_L)],
    [0.38, merge(S1, L_AIR)],
  ],
  spin: [0.02, 0.22, 1],
  hits: [{ t: 0.11, range: 2.9, arc: 140, radial: true, dmg: 7, kb: 0.6, up: 6.2, react: 'light', fx: { roll: 0.2, a0: -150, a1: 150, r: 2.1, col: VIO } }],
});

add({
  id: 's_air3', name: 'Enton: Yasaka Không Đạn', vi: 'Bát Xích Quỳnh Câu Ngọc', style: 3, dur: 0.46, cancel: 0.26, air: true, hover: true,
  keys: [
    [0, merge(torso(0.5, 0.1), L_TUCK, SA_TWO_SEAL)],
    [0.14, merge(torso(-0.5, 0.25), L_AIR, { armL: [-1.4, -0.2, 0.3], armR: [0.5, 0, -0.4] })],
    [0.46, merge(S1, L_AIR)],
  ],
  proj: [{ t: 0.14, kind: 'yasaka', count: 2, spread: 0.22, dmg: 8, speed: 26, range: 18, react: 'heavy' }],
});

add({
  id: 's_air4', name: 'Raiton: Thiên Lôi Trụy', vi: 'Lôi Đao Giáng Thế', style: 3, dur: 0.72, cancel: 0.48, air: true, special: 'dive', finisher: true, big: true,
  keys: [
    [0, merge(torso(0, -0.35), L_TUCK, A_HIGH_R, SA_SEAL_L)],
    [0.14, merge(torso(0, 0.92), L_AIR, A_LOW_R, SA_CHIDORI_THRUST)],
    [0.72, S1],
  ],
  arcs: [{ hand: 'R', t0: 0.06, t1: 0.15, a0: 125, a1: -65, roll: Math.PI / 2, hold: 0.22 }],
  vy: [0.12, -30],
  hits: [{ t: 0.14, range: 3.1, arc: 90, dmg: 10, kb: 2, up: -19, react: 'slam', stop: 0.08, sfx: 'heavy', fx: { roll: Math.PI / 2, a0: 125, a1: -65, r: 2.5, col: RBLUE } }],
});

// ======================= 6. CONTEXT & CHARGED MOVES =======================
add({
  id: 's_raikou', name: 'Shunshin · Tật Lôi Xuyên', vi: 'Tia Chớp Đen', style: 1, dur: 0.5, cancel: 0.28, invuln: [0, 0.22],
  keys: [
    [0, merge(torso(-0.4, 0.55), L_CROUCH, SA_REV_R, SA_SEAL_L)],
    [0.16, merge(torso(0.7, 0.4), L_LUNGE, A_THRUST_R, SA_SEAL_L)],
    [0.5, S1],
  ],
  dash: [{ t0: 0.02, t1: 0.15, extra: 2.8, max: 11.5, dmg: 12, react: 'heavy', kb: 3.5 }],
  rate: 28,
});

add({
  id: 's_ameno_counter', name: 'Amenotejikara: Chidori', vi: 'Thiên Thủ Lực · Thiên Điểu Phản Kích', style: 3, dur: 0.84, cancel: 0.54, special: 'counter', invuln: [0, 0.55], cine: true,
  keys: [
    [0, merge(torso(0.4, 0.45), L_CROUCH, SA_CHIDORI_CROUCH)],
    [0.2, merge(torso(-0.75, 0.48), L_LUNGE_R, SA_CHIDORI_THRUST)],
    [0.84, SST[3]],
  ],
  hits: [{
    t: 0.2, range: 3.8, arc: 120, dmg: 22, kb: 2.5, up: 12, react: 'launch', stop: 0.16, shake: 0.75, sfx: 'huge',
    vfx: 'chidori',
    fx: [
      { thrust: true, roll: 0, a0: 0, a1: 0, r: 3.2, col: RBLUE },
      { roll: -0.7, a0: 125, a1: -105, r: 2.8, w: 1.4, col: VIO },
    ],
  }],
  slowmo: [0.2, 0.48, 0.25], rate: 28,
});

add({
  id: 's_gokakyu', name: 'Katon: Gōkakyū no Jutsu', vi: 'Hỏa Độn · Hào Hỏa Cầu Chi Thuật', style: 0, dur: 0.92, cancel: 0.6, armor: true,
  keys: [
    [0, merge(torso(0, 0.2), L_SHINOBI, SA_TWO_SEAL)],
    [0.18, merge(torso(0, -0.25), L_SHINOBI, SA_TWO_SEAL)],
    [0.3, merge(torso(0, 0.48), L_LUNGE, SA_MOUTH_R)],
    [0.65, merge(torso(0, 0.42), L_LUNGE, SA_MOUTH_R)],
    [0.92, S1],
  ],
  proj: [{ t: 0.31, kind: 'fireball', dmg: 28, speed: 24, range: 28, react: 'knock' }],
  hits: [{ t: 0.31, range: 3.4, arc: 85, dmg: 9, kb: 5, react: 'heavy', shake: 0.55, sfx: 'heavy' }],
  flash: 0.31, rate: 24,
});

// ======================= 7. NINJUTSU & DOJUTSU SKILLS (K) =======================
add({
  id: 's_chidori', name: 'Raiton: Chidori', vi: 'Lôi Độn · Thiên Điểu', style: 3, dur: 0.88, cancel: 0.56, skill: true, cd: 4.5, armor: true, invuln: [0.2, 0.38],
  keys: [
    [0, merge(torso(0.35, 0.5), L_CROUCH, SA_CHIDORI_CROUCH)],
    [0.22, merge(torso(0.45, 0.58), L_CROUCH, SA_CHIDORI_CROUCH)],
    [0.36, merge(torso(-0.75, 0.5), L_LUNGE_R, SA_CHIDORI_THRUST)],
    [0.88, SST[3]],
  ],
  dash: [{ t0: 0.22, t1: 0.36, extra: 3.0, max: 13.5, dmg: 23, react: 'knock', kb: 10, up: 4.5 }],
  flash: 0.22, ring: 0.36, rate: 28,
});

add({
  id: 's_amaterasu', name: 'Mangekyō: Amaterasu', vi: 'Nhãn Thuật · Hắc Hỏa Thiên Chiếu', style: 0, dur: 0.78, cancel: 0.48, skill: true, cd: 5.5, special: 'amaterasu',
  keys: [
    [0, merge(torso(-0.15, 0.08), L_SHINOBI, { armR: [-1.5, 0.55, -0.15], elbowR: [-1.55, 0, 0], handR: [0.2, 0, 0] }, SA_SEAL_L)],
    [0.24, merge(torso(-0.1, 0.16), L_SHINOBI, { armR: [-1.45, 0.45, -0.2], elbowR: [-1.4, 0, 0], handR: [0.2, 0, 0] }, { armL: [-1.35, -0.1, 0.2], elbowL: [-0.2, 0, 0] })],
    [0.78, S1],
  ],
  flash: 0.24, rate: 24,
});

add({
  id: 's_amenotejikara', name: 'Rinnegan: Amenotejikara', vi: 'Thiên Thủ Lực · Hoán Vị Không Gian', style: 1, dur: 0.68, cancel: 0.34, skill: true, cd: 6.0, special: 'swap', invuln: [0, 0.36], cine: true,
  keys: [
    [0, merge(torso(-0.2, 0.15), L_SHINOBI, SA_TWO_SEAL)],
    [0.16, merge(torso(-0.75, 0.28), L_SHINOBI, A_BACK_R, SA_SEAL_L)],
    [0.28, merge(torso(0.85, 0.36), L_LUNGE, { armR: [-0.25, -0.2, -1.4], elbowR: [-0.15, 0, 0], handR: [1.4, 0, 0] }, SA_SEAL_L)],
    [0.68, S1],
  ],
  arcs: [{ hand: 'R', t0: 0.17, t1: 0.28, a0: -125, a1: 95, roll: 0.12, hold: 0.12 }],
  hits: [{
    t: 0.28, range: 3.8, arc: 140, dmg: 16, kb: 4, up: 5, react: 'heavy', stop: 0.11, shake: 0.5, sfx: 'heavy',
    fx: [{ roll: 0.12, a0: -125, a1: 95, r: 2.7, w: 1.35, col: VIO }, { roll: 0.12, a0: -125, a1: 95, r: 3.0, w: 0.9, col: WHT }],
  }],
  rate: 30,
});

add({
  id: 's_goryuka', name: 'Katon: Gōryūka no Jutsu', vi: 'Hỏa Độn · Hào Long Hỏa Chi Thuật', style: 0, dur: 0.88, cancel: 0.55, skill: true, cd: 5.0,
  keys: [
    [0, merge(torso(0, 0.22), L_CROUCH, SA_TWO_SEAL)],
    [0.24, merge(torso(0, -0.28), L_SHINOBI, SA_TWO_SEAL)],
    [0.36, merge(torso(0, 0.52), L_LUNGE, SA_MOUTH_R)],
    [0.88, S1],
  ],
  motion: [[0, 0.22, -5.5]],
  proj: [{ t: 0.36, kind: 'dragonFire', dmg: 24, speed: 29, range: 32, react: 'knock' }],
  flash: 0.36, rate: 26,
});

add({
  id: 's_susanoo_dive', name: 'Susanoo: Hắc Viêm Thiên Trụy', vi: 'Susanoo Kagutsuchi Trụy Lạc', style: 3, dur: 0.88, cancel: 0.56, air: true, special: 'dive', skill: true, cd: 4.5, armor: true, big: true,
  keys: [
    [0, merge(torso(0, -0.4), L_TUCK, A_HIGH_R, SA_TWO_SEAL)],
    [0.18, merge(torso(0, 0.95), L_AIR, A_LOW_R, SA_SEAL_L)],
    [0.88, S1],
  ],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.19, a0: 130, a1: -70, roll: Math.PI / 2, hold: 0.28 }],
  vy: [0.15, -34], flash: 0.15,
  hits: [{ t: 0.18, range: 3.6, arc: 100, dmg: 12, kb: 2, up: -20, react: 'slam', stop: 0.08, sfx: 'heavy', vfx: 'kagutsuchi', fx: { roll: Math.PI / 2, a0: 130, a1: -70, r: 3.0, col: VIO } }],
});

add({
  id: 's_kirin', name: 'Raiton Ōgi: Kirin', vi: 'Kỳ Lân Thiên Lôi Giáng Thế', style: 3, dur: 1.28, cancel: 0.92, skill: true, cd: 8.5, armor: true, invuln: [0.25, 0.85], special: 'kirin', cine: true,
  keys: [
    [0, merge(torso(-0.2, -0.15), L_SHINOBI, { armR: [-2.85, 0.1, -0.2], elbowR: [-0.15, 0, 0], handR: [1.5, 0, 0] }, SA_SEAL_L)],
    [0.42, merge(torso(-0.25, -0.3), L_SHINOBI, { armR: [-3.0, 0.05, -0.15], elbowR: [-0.08, 0, 0], handR: [1.55, 0, 0] }, { armL: [-2.85, -0.1, 0.2], elbowL: [-0.1, 0, 0] })],
    [0.58, merge(torso(0.45, 0.68), L_LUNGE, A_LOW_R, { armL: [-0.4, 0.2, 0.4] })],
    [1.28, S1],
  ],
  flash: 0.56, slowmo: [0.56, 0.45, 0.28], rate: 24,
});

export const S_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['s_sen', 's_renkyaku', 's_eiso', 's_kagutsuchi'],
  rush: ['s_shunshin_giri', 's_nagashi', 's_shishi', 's_chidori_rush'],
  side: ['s_shuriken', 's_hosenka', 's_senbon', 's_senbon'],
  air: ['s_air1', 's_air2', 's_air3', 's_air4'],
};

export const S_HUD_SKILLS = [
  { id: 's_chidori', key: 'K' },
  { id: 's_amaterasu', key: '→K' },
  { id: 's_amenotejikara', key: '←K' },
  { id: 's_goryuka', key: 'Lướt+K' },
  { id: 's_susanoo_dive', key: 'Không+K' },
  { id: 's_kirin', key: 'Giữ K' },
];

export const S_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi Lôi Kiếm & Nhẫn Thuật (J)', items: S_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi Thuấn Thân Đột Kích (→ + J)', items: S_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi Nhẫn Cụ & Hỏa Độn Tầm Xa (↔ + J)', items: S_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không Chiến Ưng Dực (Space → J)', items: S_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  {
    group: 'Chiến Thuật Sharingan & Rinnegan',
    items: [
      { input: '← J (lùi + J)', id: 's_susanoo_guard' },
      { input: 'Shift → J (Thuấn Thân + J)', id: 's_raikou' },
      { input: 'Né hoàn hảo / Phản giáp → J', id: 's_ameno_counter' },
      { input: 'Giữ J rồi thả (Kết ấn)', id: 's_gokakyu' },
    ],
  },
  {
    group: 'Tuyệt Kỹ Nhẫn Thuật (K)',
    items: S_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })),
  },
];
