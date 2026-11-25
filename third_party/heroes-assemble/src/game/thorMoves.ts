import { slash, add, type MoveDef, type SlashOpts } from './moves';
import { merge, torso, L_STAND, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  THOR — Lôi Đế, Chiến Thần Sấm Sét.
//  Motion Language: Heavy muscular commitment, palpable weight of Mjölnir, deep ground plants,
//  and explosive discharge of high-voltage lightning on impact.
// ============================================================================================

const L_BRAWL: Pose = {
  thighL: [-0.36, 0, 0.34],
  kneeL: [0.64, 0, 0],
  footL: [-0.26, 0, -0.34],
  thighR: [-0.18, 0, -0.34],
  kneeR: [0.46, 0, 0],
  footR: [-0.26, 0, 0.34],
  P: [0, -0.12, 0],
};

// Right hand holds the heavy Mjölnir low or cocked back; left hand clenched in an iron fist
const A_HEAVY_HOLD: Pose = {
  armR: [-0.28, 0.22, -0.38],
  elbowR: [-0.82, 0, 0],
  handR: [0.65, 0, 0],
  armL: [-0.58, -0.28, 0.35],
  elbowL: [-1.25, 0, 0],
  handL: [0.1, 0, 0],
};
const A_WIND_BACK: Pose = {
  armR: [-0.55, 1.08, -0.52],
  elbowR: [-0.95, 0, 0],
  handR: [1.2, 0, 0],
  armL: [-0.85, 0.5, 0.25],
  elbowL: [-1.1, 0, 0],
};
const A_SWING_FOLLOW: Pose = {
  armR: [-0.75, -0.75, -0.22],
  elbowR: [-0.35, 0, 0],
  handR: [0.85, 0, 0],
  armL: [0.45, 0.35, 0.32],
  elbowL: [-0.85, 0, 0],
};
const A_SKY_RAISE: Pose = {
  armR: [-2.85, 0.15, -0.22],
  elbowR: [-0.25, 0, 0],
  handR: [1.1, 0, 0],
  armL: [-2.4, -0.25, 0.3],
  elbowL: [-0.45, 0, 0],
};
const A_EARTH_SLAM: Pose = {
  armR: [-0.22, 0.25, -0.32],
  elbowR: [-0.35, 0, 0],
  handR: [1.35, 0, 0],
  armL: [-0.35, -0.25, 0.32],
  elbowL: [-0.75, 0, 0],
};
const A_UPPERCUT: Pose = {
  armR: [-2.35, -0.2, -0.18],
  elbowR: [-0.55, 0, 0],
  handR: [0.7, 0, 0],
  armL: [0.35, 0.3, 0.3],
  elbowL: [-0.95, 0, 0],
};
const A_FLEX_GUARD: Pose = {
  armR: [-1.1, 0.45, -0.35],
  elbowR: [-1.45, 0, 0],
  handR: [0.5, 0, 0],
  armL: [-1.1, -0.45, 0.35],
  elbowL: [-1.45, 0, 0],
};

export const TRST: Record<number, Pose> = {
  0: merge(torso(0, 0.04), L_STAND, A_HEAVY_HOLD, { head: [-0.04, 0, 0] }),
  1: merge(torso(-0.26, 0.1), L_BRAWL, A_HEAVY_HOLD, { head: [-0.05, 0, 0] }),
  2: merge(torso(-0.2, 0.14), L_WIDE, A_FLEX_GUARD, { head: [-0.04, 0, 0] }),
  3: merge(torso(-0.15, -0.12), L_WIDE, A_SKY_RAISE, { head: [-0.14, 0, 0] }),
};
const TR1 = TRST[1];

const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => {
  OUT[j] = [x, y, z];
};

/** Heavy, ground-shaking warrior stride: broad shoulder roll, low center of gravity, Mjölnir swinging with inertia */
export function thorLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const amp = 0.44 + speed01 * 0.58;
  const lean = 0.08 + speed01 * 0.36;
  pj('hips', 0.03 * speed01, s * 0.1, 0);
  pj('spine', lean * 0.55, -s * 0.14, 0);
  pj('chest', lean * 0.55, -s * 0.18, 0);
  pj('neck', -lean * 0.25, 0, 0);
  pj('head', -0.05 - lean * 0.25, 0, 0);
  pj('thighL', -s * amp - 0.08, 0, 0.15);
  pj('kneeL', 0.24 + Math.max(0, c) * (0.54 + speed01 * 0.82), 0, 0);
  pj('footL', -0.12 + s * 0.22, 0, -0.12);
  pj('thighR', s * amp - 0.08, 0, -0.15);
  pj('kneeR', 0.24 + Math.max(0, -c) * (0.54 + speed01 * 0.82), 0, 0);
  pj('footR', -0.12 - s * 0.22, 0, 0.12);
  pj('armR', -0.32 + s * 0.24, 0.22, -0.36);
  pj('elbowR', -0.82, 0, 0);
  pj('handR', 0.68, 0, 0);
  pj('armL', -0.45 - s * 0.38, -0.22, 0.32);
  pj('elbowL', -1.15, 0, 0);
  pj('handL', 0.15, 0, 0);
  pj('P', 0, -0.09 - speed01 * 0.07 + Math.abs(c) * 0.035, 0);
  return { ...(OUT as Pose) };
}

export const TR_CHARGE: Pose = merge(torso(0.35, -0.18), L_WIDE, A_SKY_RAISE, { head: [-0.15, 0, 0] });

const BLUE = 0x38b6ff;
const GOLD = 0xffd860;
const WHITE = 0xffffff;
const PI2 = Math.PI / 2;

const trs = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef =>
  slash({
    style: 1,
    hand: 'R',
    end: TR1,
    col: BLUE,
    r: 3.8,
    ...o,
    extra: { approach: 3.5, rate: 18, ...(o.extra || {}) },
  } as SlashOpts);

// ======================= BASE CHAIN (J ×1..4): Crushing Physical Weight -> Sky Lightning Slam =======================
add(
  trs({
    id: 'tr_chuy_1',
    name: 'Trọng Chùy Phá Thạch',
    vi: 'Vung Búa Nặng Ngàn Cân Đập Ngang',
    roll: 0.05,
    a0: -145,
    a1: 105,
    t: 0.22,
    dur: 0.62,
    cancel: 0.38,
    body0: merge(torso(-0.95, 0.08), L_BRAWL, A_WIND_BACK),
    body1: merge(torso(0.95, 0.28), L_LUNGE, A_SWING_FOLLOW),
    dmg: 12,
    kb: 5.5,
    react: 'heavy',
    sfx: 'heavy',
    stop: 0.08,
    shake: 0.45,
    range: 4.5,
    arc: 145,
    extra: { special: 'trheavy', martial: true },
  }),
);

add(
  trs({
    id: 'tr_chuy_2',
    name: 'Lôi Đình Phản Quét',
    vi: 'Vung Ngược Mjölnir Hất Tung Bụi Đá',
    roll: 0.78,
    a0: -130,
    a1: 100,
    t: 0.21,
    dur: 0.6,
    cancel: 0.38,
    body0: merge(torso(0.85, -0.05), L_CROUCH, A_EARTH_SLAM),
    body1: merge(torso(-0.75, 0.25), L_LUNGE, A_UPPERCUT),
    dmg: 13,
    kb: 4,
    up: 6,
    react: 'launch',
    sfx: 'heavy',
    stop: 0.09,
    shake: 0.5,
    range: 4.5,
    arc: 130,
    col: GOLD,
    extra: { special: 'trheavy', martial: true },
  }),
);

add({
  id: 'tr_chuy_3',
  name: 'Chấn Địa Đạp Kích',
  vi: 'Giậm Chân Nứt Đất Kèm Cú Thọc Cán Búa Tích Điện',
  style: 1,
  dur: 0.66,
  cancel: 0.42,
  martial: true,
  keys: [
    [0, merge(torso(-0.4, -0.1), L_TUCK, A_WIND_BACK)],
    [0.22, merge(torso(0.65, 0.38), L_LUNGE, A_SWING_FOLLOW)],
    [0.66, TR1],
  ],
  motion: [[0, 0.22, 5.5]],
  approach: 3.4,
  special: 'trstomp',
  ring: 0.22,
  hits: [
    {
      t: 0.22,
      range: 4.6,
      arc: 140,
      dmg: 14,
      kb: 6,
      up: 3,
      react: 'heavy',
      stop: 0.09,
      shake: 0.6,
      sfx: 'heavy',
      vfx: 'shock',
    },
  ],
});

add({
  id: 'tr_chuy_4',
  name: 'Mjölnir: Thiên Lôi Giáng Chùy',
  vi: 'Nện Búa Hai Tay Từ Trên Cao — Sấm Sét Đánh Xuống Nghiền Nát Mặt Đất',
  style: 3,
  dur: 0.98,
  cancel: 0.68,
  finisher: true,
  armor: true,
  keys: [
    [0, merge(torso(0, -0.25), L_BRAWL, A_SKY_RAISE)],
    [0.28, merge(torso(0, -0.38), L_TUCK, A_SKY_RAISE)],
    [0.44, merge(torso(0, 0.92), L_LUNGE, A_EARTH_SLAM)],
    [0.98, TR1],
  ],
  arcs: [{ hand: 'R', t0: 0.28, t1: 0.44, a0: 140, a1: -65, roll: PI2, hold: 0.28 }],
  hop: [0.08, 0.42, 1.35],
  motion: [[0.06, 0.42, 4.8]],
  approach: 3.6,
  special: 'trslam',
  ring: 0.44,
  flash: 0.44,
  hits: [
    {
      t: 0.44,
      range: 5.4,
      arc: 150,
      radial: true,
      dmg: 21,
      kb: 11,
      up: 5.5,
      react: 'knock',
      stop: 0.15,
      shake: 1.0,
      sfx: 'huge',
      vfx: 'thunderslam',
      fx: [
        { roll: PI2, a0: 140, a1: -65, r: 4.2, w: 1.9, col: BLUE },
        { roll: PI2, a0: 140, a1: -65, r: 4.6, w: 2.1, col: GOLD },
      ],
    },
  ],
});

// ======================= RUSH CHAIN (→ + J ×1..4): Lightning Tackle & Storm Uppercut =======================
add({
  id: 'tr_xung_1',
  name: 'Lôi Bộ Đột Kích',
  vi: 'Húc Vai Bọc Điện Phá Vỡ Thế Thủ',
  style: 1,
  dur: 0.56,
  cancel: 0.34,
  martial: true,
  armor: true,
  keys: [
    [0, merge(torso(-0.5, 0.25), L_CROUCH, A_WIND_BACK)],
    [0.18, merge(torso(0.75, 0.48), L_LUNGE, A_FLEX_GUARD)],
    [0.56, TR1],
  ],
  motion: [[0, 0.2, 9.5]],
  approach: 4.5,
  reach: 38,
  special: 'trspark',
  hits: [
    {
      t: 0.18,
      range: 4.4,
      arc: 110,
      dmg: 11,
      kb: 5,
      react: 'heavy',
      stop: 0.07,
      shake: 0.45,
      sfx: 'heavy',
      vfx: 'shock',
    },
  ],
});

add(
  trs({
    id: 'tr_xung_2',
    name: 'Cuồng Lôi Hoành Tảo',
    vi: 'Bước Dài Vung Búa Phóng Hồ Quang Điện',
    roll: -0.12,
    a0: 140,
    a1: -105,
    t: 0.2,
    dur: 0.6,
    cancel: 0.38,
    body0: merge(torso(0.85, 0.1), L_WIDE, A_SWING_FOLLOW),
    body1: merge(torso(-0.85, 0.32), L_LUNGE_R, A_WIND_BACK),
    dmg: 13,
    kb: 5.5,
    react: 'heavy',
    sfx: 'heavy',
    stop: 0.08,
    shake: 0.45,
    range: 4.6,
    arc: 145,
    extra: { motion: [[0, 0.2, 5.5]], special: 'trspark' },
  }),
);

add({
  id: 'tr_xung_3',
  name: 'Thăng Lôi Chùy',
  vi: 'Móc Búa Từ Dưới Lên Phóng Cột Sét Hất Tung Địch',
  style: 1,
  dur: 0.68,
  cancel: 0.44,
  keys: [
    [0, merge(torso(0.65, 0.25), L_CROUCH, A_EARTH_SLAM)],
    [0.22, merge(torso(-0.55, -0.15), L_LUNGE, A_UPPERCUT)],
    [0.68, TR1],
  ],
  arcs: [{ hand: 'R', t0: 0.12, t1: 0.23, a0: -140, a1: 115, roll: PI2 - 0.2, hold: 0.2 }],
  hop: [0.1, 0.36, 1.1],
  motion: [[0, 0.22, 5.5]],
  special: 'trupper',
  hits: [
    {
      t: 0.22,
      range: 4.6,
      arc: 120,
      dmg: 15,
      kb: 3.5,
      up: 9.5,
      react: 'launch',
      stop: 0.1,
      shake: 0.6,
      sfx: 'huge',
      vfx: 'skybolt',
      fx: { roll: PI2 - 0.2, a0: -140, a1: 115, r: 4.0, col: BLUE, w: 1.7 },
    },
  ],
});

add({
  id: 'tr_xung_4',
  name: 'Bão Điện Nghiền Nát',
  vi: 'Nhảy Bổ Đập Mjölnir Găm Kẻ Địch Xuống Hố Sét',
  style: 3,
  dur: 0.94,
  cancel: 0.66,
  finisher: true,
  armor: true,
  keys: [
    [0, merge(torso(0, -0.3), L_TUCK, A_SKY_RAISE)],
    [0.34, merge(torso(0, 0.95), L_LUNGE, A_EARTH_SLAM)],
    [0.94, TR1],
  ],
  arcs: [{ hand: 'R', t0: 0.2, t1: 0.34, a0: 140, a1: -70, roll: PI2, hold: 0.28 }],
  hop: [0.04, 0.32, 1.6],
  motion: [[0, 0.32, 7.0]],
  special: 'trslam',
  ring: 0.34,
  flash: 0.34,
  hits: [
    {
      t: 0.34,
      range: 5.5,
      arc: 160,
      radial: true,
      dmg: 20,
      kb: 11,
      up: 5,
      react: 'knock',
      stop: 0.15,
      shake: 0.95,
      sfx: 'huge',
      vfx: 'thunderslam',
      fx: { roll: PI2, a0: 140, a1: -70, r: 4.4, col: WHITE, w: 2.0 },
    },
  ],
});

// ======================= SIDE CHAIN (↔ + J ×1..3): Centrifugal Hammer & Electromagnetic Vortex =======================
add(
  trs({
    id: 'tr_xoay_1',
    name: 'Xoay Búa Ly Tâm',
    vi: 'Lợi Dụng Trọng Lượng Mjölnir Quét Vòng Rộng',
    roll: -0.08,
    a0: 145,
    a1: -110,
    t: 0.21,
    dur: 0.6,
    cancel: 0.38,
    body0: merge(torso(0.9, 0.1), L_WIDE, A_SWING_FOLLOW),
    body1: merge(torso(-0.85, 0.28), L_LUNGE_R, A_WIND_BACK),
    dmg: 11,
    kb: 5,
    react: 'heavy',
    sfx: 'heavy',
    range: 4.7,
    arc: 155,
    extra: { strafe: [0, 0.24, 4.6], special: 'trheavy' },
  }),
);

add({
  id: 'tr_xoay_2',
  name: 'Lốc Xoáy Điện Từ',
  vi: 'Hai Vòng Xoay Búa Tạo Từ Trường Hút Địch Vào Tâm',
  style: 1,
  dur: 0.84,
  cancel: 0.58,
  keys: [
    [0, merge(torso(0.85, 0.1), L_WIDE, A_WIND_BACK)],
    [0.26, merge(torso(0, 0.22), L_WIDE, A_SWING_FOLLOW)],
    [0.54, merge(torso(0, 0.22), L_BRAWL, A_WIND_BACK)],
    [0.84, TR1],
  ],
  spin: [0.04, 0.56, -2],
  special: 'trspin',
  hits: [
    {
      t: 0.24,
      range: 4.8,
      arc: 180,
      radial: true,
      dmg: 8,
      kb: -2.5,
      react: 'light',
      stop: 0.05,
      fx: { roll: 0.04, a0: 180, a1: -180, r: 4.0, col: BLUE, w: 1.4 },
    },
    {
      t: 0.46,
      range: 5.1,
      arc: 180,
      radial: true,
      dmg: 13,
      kb: 7.5,
      up: 4,
      react: 'heavy',
      stop: 0.1,
      shake: 0.55,
      sfx: 'huge',
      fx: { roll: -0.05, a0: 180, a1: -180, r: 4.4, col: GOLD, w: 1.6 },
    },
  ],
});

add({
  id: 'tr_xoay_3',
  name: 'Xung Điện Cự Ly Gần',
  vi: 'Đập Búa Phát Nổ Xung Kích Điện Từ 360°',
  style: 2,
  dur: 0.82,
  cancel: 0.56,
  finisher: true,
  armor: true,
  keys: [
    [0, merge(torso(-0.3, -0.1), L_WIDE, A_SKY_RAISE)],
    [0.3, merge(torso(0, 0.45), L_BRAWL, A_FLEX_GUARD)],
    [0.82, TR1],
  ],
  special: 'trpulse',
  ring: 0.3,
  flash: 0.3,
  hits: [
    {
      t: 0.3,
      range: 5.4,
      arc: 180,
      radial: true,
      dmg: 17,
      kb: 9.5,
      up: 5,
      react: 'knock',
      stop: 0.12,
      shake: 0.8,
      sfx: 'huge',
      vfx: 'thunderslam',
    },
  ],
});

// ======================= AIR CHAIN (Space → J ×1..2) =======================
add(
  trs({
    id: 'tr_air_1',
    name: 'Không Trung Lôi Kích',
    vi: 'Vung Búa Nặng Trên Không Phóng Sét',
    style: 2,
    roll: 0.45,
    a0: 130,
    a1: -105,
    t: 0.16,
    dur: 0.48,
    cancel: 0.3,
    body0: merge(torso(0.65, 0), L_AIR, A_SKY_RAISE),
    body1: merge(torso(-0.65, 0.25), L_AIR, A_EARTH_SLAM),
    dmg: 11,
    kb: 4,
    up: 4,
    react: 'heavy',
    range: 4.5,
    arc: 135,
    extra: { air: true, hover: true, special: 'trspark' },
  }),
);

add({
  id: 'tr_air_2',
  name: 'Thiên Thạch Lôi Chùy',
  vi: 'Lao Xuống Như Thiên Thạch Làm Nứt Toác Sàn Đấu',
  style: 3,
  dur: 0.84,
  cancel: 0.56,
  air: true,
  special: 'trdive',
  armor: true,
  keys: [
    [0, merge(torso(0, -0.4), L_TUCK, A_SKY_RAISE)],
    [0.2, merge(torso(0, 1.0), L_AIR, A_EARTH_SLAM)],
    [0.84, TR1],
  ],
  arcs: [{ hand: 'R', t0: 0.12, t1: 0.2, a0: 135, a1: -72, roll: PI2, hold: 0.3 }],
  vy: [0.16, -36],
  flash: 0.16,
  hits: [
    {
      t: 0.18,
      range: 4.0,
      arc: 120,
      dmg: 15,
      kb: 5,
      up: -20,
      react: 'slam',
      stop: 0.09,
      sfx: 'huge',
      fx: { roll: PI2, a0: 135, a1: -72, r: 4.2, col: BLUE, w: 1.8 },
    },
  ],
});

// ======================= CONTEXTUAL & STORM COUNTER MOVES =======================
add({
  id: 'tr_nghenh_loi',
  name: 'Lôi Giáp Nghênh Kích',
  vi: 'Gồng Cơ Bắp & Siêu Giáp Sấm Sét: Chịu Đòn Để Nạp Mạnh Điện Năng Rồi Quật Ngược Mjölnir',
  style: 2,
  dur: 0.82,
  cancel: 0.54,
  armor: true,
  special: 'trdefy',
  keys: [
    [0, merge(torso(-0.2, -0.1), L_WIDE, A_FLEX_GUARD)],
    [0.34, merge(torso(-0.3, -0.15), L_WIDE, A_FLEX_GUARD)],
    [0.48, merge(torso(0.75, 0.35), L_LUNGE, A_UPPERCUT)],
    [0.82, TR1],
  ],
  ring: 0.48,
  hits: [
    {
      t: 0.48,
      range: 4.8,
      arc: 150,
      dmg: 17,
      kb: 8.5,
      up: 6,
      react: 'launch',
      stop: 0.12,
      shake: 0.75,
      sfx: 'huge',
      vfx: 'skybolt',
      fx: { roll: 0.65, a0: -135, a1: 110, r: 4.2, col: GOLD, w: 1.7 },
    },
  ],
});

add({
  id: 'tr_phan_loi',
  name: 'Tia Chớp Phản Công',
  vi: 'Lướt Sét Áp Sát Và Đập Mjölnir Gây Choáng',
  style: 1,
  dur: 0.62,
  cancel: 0.4,
  invuln: [0, 0.28],
  armor: true,
  special: 'trspark',
  keys: [
    [0, merge(torso(-0.7, 0.2), L_CROUCH, A_WIND_BACK)],
    [0.18, merge(torso(0.75, 0.4), L_LUNGE, A_SWING_FOLLOW)],
    [0.62, TR1],
  ],
  motion: [[0, 0.18, 9.5]],
  flash: 0.18,
  hits: [
    {
      t: 0.18,
      range: 4.8,
      arc: 130,
      dmg: 18,
      kb: 8,
      up: 5,
      react: 'launch',
      stop: 0.12,
      shake: 0.7,
      sfx: 'huge',
      vfx: 'skybolt',
      fx: { roll: 0.1, a0: -140, a1: 110, r: 4.2, col: BLUE, w: 1.7 },
    },
  ],
});

add({
  id: 'tr_chan_dia',
  name: 'Đại Địa Sấm Rền',
  vi: 'Giữ J: Quay Mjölnir Tụ Bão Điện Rồi Đập Nát Mặt Đất Phát Tán Sóng Chấn Động Ba Tầng',
  style: 3,
  dur: 1.12,
  cancel: 0.78,
  finisher: true,
  armor: true,
  special: 'trmegislam',
  keys: [
    [0, merge(torso(0.25, -0.15), L_WIDE, A_SKY_RAISE)],
    [0.38, merge(torso(0, -0.42), L_TUCK, A_SKY_RAISE)],
    [0.54, merge(torso(0, 1.0), L_LUNGE, A_EARTH_SLAM)],
    [1.12, TR1],
  ],
  arcs: [{ hand: 'R', t0: 0.38, t1: 0.54, a0: 145, a1: -65, roll: PI2, hold: 0.3 }],
  hop: [0.12, 0.52, 1.65],
  motion: [[0.1, 0.52, 5.2]],
  flash: 0.54,
  ring: 0.54,
  hits: [
    {
      t: 0.54,
      range: 6.2,
      arc: 180,
      radial: true,
      dmg: 26,
      kb: 13,
      up: 6,
      react: 'knock',
      stop: 0.18,
      shake: 1.2,
      sfx: 'huge',
      vfx: 'thunderslam',
      fx: [
        { roll: PI2, a0: 145, a1: -65, r: 4.8, w: 2.1, col: BLUE },
        { roll: PI2, a0: 145, a1: -65, r: 5.4, w: 2.3, col: WHITE },
      ],
    },
  ],
});

// ======================= SKILLS (K): Mjölnir Throw & Recall, Lightning Ride, Sky Thunder, Storm Hurricane =======================
add({
  id: 'tr_nem_bua',
  name: 'Mjölnir: Lôi Chùy Tuần Hoàn',
  vi: 'Ném Mjölnir Nghiền Nát Đường Bay, Tích Điện Xoay Tròn Rồi Bay Ngược Về Tay Theo Vị Trí Của Thor',
  style: 1,
  dur: 0.82,
  cancel: 0.54,
  skill: true,
  cd: 5.0,
  armor: true,
  special: 'trthrowhammer',
  keys: [
    [0, merge(torso(-0.95, 0.1), L_WIDE, A_WIND_BACK)],
    [0.26, merge(torso(0.85, 0.38), L_LUNGE, A_SWING_FOLLOW)],
    [0.82, TR1],
  ],
  ring: 0.26,
});

add({
  id: 'tr_loi_xung',
  name: 'Hóa Thân Tia Chớp · Lôi Chùy Đột Kích',
  vi: 'Phóng Mjölnir Và Lao Theo Quỹ Đạo Tia Sét Với Tốc Độ Áp Đảo, Húc Văng Mọi Mục Tiêu',
  style: 1,
  dur: 0.88,
  cancel: 0.6,
  skill: true,
  cd: 6.0,
  invuln: [0.1, 0.38],
  armor: true,
  special: 'trlightningride',
  keys: [
    [0, merge(torso(-0.6, 0.2), L_CROUCH, A_WIND_BACK)],
    [0.2, merge(torso(0.65, 0.65), L_LUNGE, A_SWING_FOLLOW)],
    [0.54, merge(torso(0.3, 0.4), L_LUNGE, A_UPPERCUT)],
    [0.88, TR1],
  ],
  dash: [{ t0: 0.18, t1: 0.44, extra: 11.5, max: 13.5, dmg: 17, react: 'launch', kb: 7, up: 7 }],
  ring: 0.2,
  flash: 0.44,
});

add({
  id: 'tr_goi_sam',
  name: 'Triệu Hồi Thiên Lôi · Điện Trường Asgard',
  vi: 'Giơ Cao Mjölnir Gọi Sét Đánh Xuống Bản Thân Và Vị Trí Kẻ Địch, Để Lại Điện Trường Tê Liệt',
  style: 3,
  dur: 0.92,
  cancel: 0.64,
  skill: true,
  cd: 7.0,
  armor: true,
  special: 'trcallthunder',
  keys: [
    [0, merge(torso(0, -0.15), L_WIDE, A_HEAVY_HOLD)],
    [0.34, merge(torso(0, -0.32), L_WIDE, A_SKY_RAISE)],
    [0.92, TR1],
  ],
  ring: 0.34,
  flash: 0.34,
  hits: [
    {
      t: 0.34,
      range: 5.0,
      arc: 180,
      radial: true,
      dmg: 14,
      kb: 6,
      up: 5,
      react: 'launch',
      stop: 0.1,
      shake: 0.75,
      sfx: 'huge',
      vfx: 'skybolt',
    },
  ],
});

add({
  id: 'tr_xung_kich',
  name: 'Xung Kích Điện Từ',
  vi: 'Lao Tới Như Bão Sét Và Giáng Cú Búa Nổ Hồ Quang Tầm Gần',
  style: 1,
  dur: 0.82,
  cancel: 0.56,
  skill: true,
  cd: 5.5,
  armor: true,
  special: 'trslam',
  keys: [
    [0, merge(torso(-0.5, 0.3), L_CROUCH, A_SKY_RAISE)],
    [0.28, merge(torso(0.75, 0.55), L_LUNGE, A_EARTH_SLAM)],
    [0.82, TR1],
  ],
  motion: [[0, 0.28, 12.5]],
  ring: 0.28,
  hits: [
    {
      t: 0.28,
      range: 5.2,
      arc: 140,
      dmg: 18,
      kb: 9,
      up: 5,
      react: 'knock',
      stop: 0.12,
      shake: 0.8,
      sfx: 'huge',
      vfx: 'thunderslam',
      fx: { roll: PI2, a0: 135, a1: -70, r: 4.4, col: GOLD, w: 1.8 },
    },
  ],
});

add({
  id: 'tr_thien_phat',
  name: 'Lôi Đế Hạ Phàm',
  vi: 'Trên Không Tụ Sét Vào Mjölnir Rồi Lao Chéo Xuống Tạo Hố Sét Và Sáu Đạo Hồ Quang',
  style: 3,
  dur: 0.88,
  cancel: 0.6,
  air: true,
  skill: true,
  cd: 5.5,
  armor: true,
  special: 'trskydive',
  keys: [
    [0, merge(torso(0, -0.45), L_TUCK, A_SKY_RAISE)],
    [0.24, merge(torso(0, 1.0), L_AIR, A_EARTH_SLAM)],
    [0.88, TR1],
  ],
  vy: [0.18, -38],
  flash: 0.2,
  hits: [
    {
      t: 0.22,
      range: 4.6,
      arc: 160,
      radial: true,
      dmg: 17,
      kb: 7,
      up: -18,
      react: 'slam',
      stop: 0.1,
      sfx: 'huge',
      fx: { roll: PI2, a0: 140, a1: -70, r: 4.5, col: WHITE, w: 1.9 },
    },
  ],
});

add({
  id: 'tr_cuong_phong',
  name: 'Cuồng Phong Bão Điện Asgard',
  vi: 'Giữ K: Xoay Mjölnir Tạo Bão Điện Từ Hút Kẻ Địch Và Giật Sét Liên Hoàn Trước Khi Phát Nổ',
  style: 3,
  dur: 1.28,
  cancel: 0.92,
  skill: true,
  cd: 9.0,
  armor: true,
  invuln: [0.15, 0.78],
  cine: true,
  special: 'trhurricane',
  keys: [
    [0, merge(torso(0.85, 0.1), L_WIDE, A_WIND_BACK)],
    [0.3, merge(torso(0, 0.15), L_WIDE, A_SWING_FOLLOW)],
    [0.88, merge(torso(0, 0.2), L_BRAWL, A_SKY_RAISE)],
    [1.28, TR1],
  ],
  spin: [0.05, 0.88, -3],
  ring: 0.88,
  flash: 0.88,
  slowmo: [0.85, 0.35, 0.35],
  hits: [0.24, 0.44, 0.64, 0.86].map((t, i) => ({
    t,
    range: 5.6,
    arc: 180,
    radial: true,
    dmg: i === 3 ? 15 : 6,
    kb: i === 3 ? 11 : -2.5,
    up: i === 3 ? 7 : 1,
    react: (i === 3 ? 'launch' : 'light') as 'launch' | 'light',
    stop: i === 3 ? 0.13 : 0.04,
    shake: i === 3 ? 0.85 : 0.3,
    sfx: (i === 3 ? 'huge' : 'heavy') as 'huge' | 'heavy',
    vfx: i === 3 ? 'thunderslam' : 'shock',
    fx: { roll: 0.05 + i * 0.12, a0: 180, a1: -180, r: 4.5 + i * 0.15, col: i % 2 ? GOLD : BLUE, w: 1.5 },
  })),
});

export const TR_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['tr_chuy_1', 'tr_chuy_2', 'tr_chuy_3', 'tr_chuy_4'],
  rush: ['tr_xung_1', 'tr_xung_2', 'tr_xung_3', 'tr_xung_4'],
  side: ['tr_xoay_1', 'tr_xoay_2', 'tr_xoay_3', 'tr_xoay_3'],
  air: ['tr_air_1', 'tr_air_2', 'tr_air_1', 'tr_air_2'],
};

export const TR_COST: Record<string, number> = {
  tr_cuong_phong: 30,
};

export const TR_HUD_SKILLS = [
  { id: 'tr_nem_bua', key: 'K' },
  { id: 'tr_loi_xung', key: '→K' },
  { id: 'tr_goi_sam', key: '←K' },
  { id: 'tr_xung_kich', key: 'Lướt+K' },
  { id: 'tr_thien_phat', key: 'Không+K' },
  { id: 'tr_cuong_phong', key: 'Giữ K' },
];

export const TR_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Lôi Chùy Ngàn Cân (J)', items: TR_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Bão Sét Xung Trận (→ + J)', items: TR_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Quét Búa Ly Tâm (↔ + J)', items: TR_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Thiên Thạch Giáng Thế (Space → J)', items: [{ input: 'Air J ×1', id: 'tr_air_1' }, { input: 'Air J ×2', id: 'tr_air_2' }] },
  {
    group: 'Nghênh Lôi & Đại Địa Chấn',
    items: [
      { input: '← J (Gồng Lôi Giáp Chịu Đòn & Quật Ngược)', id: 'tr_nghenh_loi' },
      { input: 'Né hoàn hảo / Chạy → J', id: 'tr_phan_loi' },
      { input: 'Giữ J rồi thả', id: 'tr_chan_dia' },
    ],
  },
  {
    group: 'Quyền Năng Thần Sấm (K)',
    items: TR_HUD_SKILLS.map(s => ({
      input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'),
      id: s.id,
    })),
  },
];
