import { add, slash, type MoveDef, type React } from './moves';
import { merge, torso, L_STAND, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  LOKI — Huyễn Thần · Chúa Tể Ảo Ảnh.
//  Motion language: *Theatrical, sly, weightless & deceptive*. Arched posture, slight mocking
//  tilt of the horned head, reverse-grip twin daggers (Lævateinn) spun with effortless grace,
//  sudden mid-combo vanishes, and theatrical bows before a backstab.
// ============================================================================================

const HAND = 1.4;
const A_SLY_CALM: Pose = {
  armR: [-0.35, 0.25, -0.38],
  elbowR: [-0.85, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.45, -0.25, 0.42],
  elbowL: [-0.95, 0, 0],
  handL: [HAND, 0, 0],
  head: [0.04, 0.12, -0.06],
};
const A_READY: Pose = {
  armR: [-0.75, 0.35, -0.35],
  elbowR: [-1.05, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.95, -0.35, 0.35],
  elbowL: [-1.1, 0, 0],
  handL: [HAND, 0, 0],
  head: [0.05, 0.08, -0.04],
};
const A_CROSS_PREP: Pose = {
  armR: [-0.85, 0.95, -0.2],
  elbowR: [-1.25, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.85, -0.95, 0.2],
  elbowL: [-1.25, 0, 0],
  handL: [HAND, 0, 0],
};
const A_OPEN_SLASH: Pose = {
  armR: [-0.45, -0.35, -1.25],
  elbowR: [-0.25, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.45, 0.35, 1.25],
  elbowL: [-0.25, 0, 0],
  handL: [HAND, 0, 0],
};
const A_MOCK_TAUNT: Pose = {
  armR: [-0.55, -0.25, -1.15],
  elbowR: [-0.45, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.55, 0.25, 1.15],
  elbowL: [-0.45, 0, 0],
  handL: [HAND, 0, 0],
  head: [-0.08, 0.18, -0.1],
};
const A_SNAP_CAST: Pose = {
  armR: [-1.55, 0.2, -0.25],
  elbowR: [-0.35, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-1.75, -0.35, 0.25],
  elbowL: [-0.85, 0, 0],
  handL: [0.5, 0, 0],
};
const A_BACKSTAB_HIGH: Pose = {
  armR: [-2.45, 0.2, -0.25],
  elbowR: [-0.4, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-2.45, -0.2, 0.25],
  elbowL: [-0.4, 0, 0],
  handL: [HAND, 0, 0],
};
const A_BACKSTAB_LOW: Pose = {
  armR: [-0.35, 0.35, -0.25],
  elbowR: [-0.25, 0, 0],
  handR: [HAND, 0, 0],
  armL: [-0.35, -0.35, 0.25],
  elbowL: [-0.25, 0, 0],
  handL: [HAND, 0, 0],
};

export const LK_ST: Record<number, Pose> = {
  0: merge(torso(0, 0.02), L_STAND, A_SLY_CALM),
  1: merge(torso(-0.18, 0.1), L_STANCE, A_READY),
  2: merge(torso(-0.22, 0.14), L_WIDE, A_READY),
  3: merge(torso(0, 0.18), L_LUNGE, A_READY),
};
const S1 = LK_ST[1], S2 = LK_ST[2];

export const LK_TAUNT_POSE: Pose = merge(torso(-0.15, -0.08), L_WIDE, A_MOCK_TAUNT);
export const LK_CHARGE: Pose = merge(torso(-0.35, 0.12), L_CROUCH, A_CROSS_PREP);

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) {
  OUT[j] = [x, y, z];
}

/** Light-footed, springy trickster gait with a playful sway and poised twin daggers. */
export function lokiLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase);
  const amp = 0.38 + speed01 * 0.56;
  const lean = 0.12 + speed01 * 0.42;
  pj('hips', 0.03 * speed01, s * 0.14, s * 0.08);
  pj('spine', lean * 0.5, -s * 0.14, -s * 0.05);
  pj('chest', lean * 0.45, -s * 0.18, s * 0.04);
  pj('neck', -lean * 0.25 + 0.04, 0, 0);
  pj('head', -lean * 0.35 + 0.04, s * 0.06, -0.04);
  pj('thighL', -s * amp - 0.08, 0, 0.08);
  pj('kneeL', 0.25 + Math.max(0, c) * (0.55 + speed01 * 0.95), 0, 0);
  pj('footL', -0.08 + s * 0.18, 0, -0.06);
  pj('thighR', s * amp - 0.08, 0, -0.08);
  pj('kneeR', 0.25 + Math.max(0, -c) * (0.55 + speed01 * 0.95), 0, 0);
  pj('footR', -0.08 - s * 0.18, 0, 0.06);
  pj('armL', -0.75 + s * (0.28 + speed01 * 0.22), -0.35, 0.35);
  pj('elbowL', -1.05, 0, 0);
  pj('handL', HAND, 0, 0);
  pj('armR', -0.75 - s * (0.28 + speed01 * 0.22), 0.35, -0.35);
  pj('elbowR', -1.05, 0, 0);
  pj('handR', HAND, 0, 0);
  pj('P', 0, -0.06 - speed01 * 0.06 + Math.abs(c) * 0.07, 0);
  return { ...(OUT as Pose) };
}

const GREEN = 0x2ef296, GOLD = 0xffd24a;

// ======================= BASE CHAIN (J): Song Dao Quỷ Kế =======================
add(slash({
  id: 'lk_b1', name: 'Lưỡi Dao Cười', vi: 'Chém chéo song dao Lævateinn cực nhanh mở đầu chuỗi quỷ kế',
  style: 1, hand: 'RL', roll: 0.22, a0: -115, a1: 75, t: 0.11, dur: 0.44, cancel: 0.22,
  body0: merge(torso(-0.65, 0.2), L_STANCE, A_CROSS_PREP),
  body1: merge(torso(0.65, 0.3), L_LUNGE, A_OPEN_SLASH),
  end: S1, dmg: 8, kb: 2.4, range: 3.1, arc: 95, col: GREEN, r: 2.1,
  extra: { rate: 26, approach: 2.0 },
}));

add({
  id: 'lk_b2', name: 'Vũ Điệu Lævateinn', vi: 'Xoay người chém kép đồng thời phóng một phi tiêu năng lượng Seiðr xanh lục',
  style: 2, dur: 0.52, cancel: 0.28, special: 'throwFan1',
  keys: [
    [0, merge(torso(0.6, 0.15), L_WIDE, A_OPEN_SLASH)],
    [0.16, merge(torso(-0.7, 0.3), L_LUNGE_R, A_CROSS_PREP)],
    [0.52, S1],
  ],
  spin: [0.02, 0.24, 1], motion: [[0.02, 0.2, 5.2]], approach: 2.0, rate: 26,
  hits: [
    { t: 0.14, range: 3.2, arc: 130, dmg: 8, kb: 2.8, react: 'light', stop: 0.05, vfx: 'seidrCut', fx: { roll: -0.35, a0: 110, a1: -110, r: 2.2, col: GREEN } },
  ],
});

add({
  id: 'lk_b3', name: 'Ảo Ảnh Thoán Vị', vi: 'Biến mất ngay giữa chuỗi combo! Để lại bóng ma giả vờ chém phía trước còn bản thể xuất hiện ở góc bất ngờ',
  style: 2, dur: 0.58, cancel: 0.34, invuln: [0.04, 0.24], special: 'midComboVanish',
  keys: [
    [0, merge(torso(-0.4, 0.25), L_CROUCH, A_CROSS_PREP)],
    [0.2, merge(torso(0.75, 0.4), L_LUNGE, A_OPEN_SLASH)],
    [0.58, S2],
  ],
  rate: 28,
  hits: [{
    t: 0.22, range: 3.5, arc: 140, dmg: 10, kb: 3.2, up: 4, react: 'heavy',
    stop: 0.07, sfx: 'heavy', vfx: 'backstabCut',
    fx: [
      { roll: 0.4, a0: -120, a1: 85, r: 2.3, col: GREEN },
      { roll: Math.PI - 0.4, a0: -120, a1: 85, r: 2.4, col: GOLD },
    ],
  }],
});

add({
  id: 'lk_b4', name: 'Nhát Đâm Phản Bội', vi: 'Chém chữ X kết liễu bằng ma thuật xanh lục — tăng +25% sát thương nếu đâm từ phía sau lưng đối thủ',
  style: 3, dur: 0.78, cancel: 0.5, finisher: true,
  keys: [
    [0, merge(torso(0, -0.2), L_STANCE, A_BACKSTAB_HIGH)],
    [0.26, merge(torso(0, 0.65), L_LUNGE, A_BACKSTAB_LOW)],
    [0.78, S2],
  ],
  arcs: [
    { hand: 'R', t0: 0.14, t1: 0.26, a0: 120, a1: -60, roll: 0.75, hold: 0.12 },
    { hand: 'L', t0: 0.14, t1: 0.26, a0: 120, a1: -60, roll: Math.PI - 0.75, hold: 0.12 },
  ],
  motion: [[0.04, 0.26, 6.5]], approach: 2.2, rate: 25,
  hits: [{
    t: 0.26, range: 3.8, arc: 120, dmg: 15, kb: 7.5, up: 6, react: 'launch',
    stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'backstabBurst',
    fx: [
      { roll: 0.75, a0: 125, a1: -65, r: 2.5, w: 1.5, col: GREEN },
      { roll: Math.PI - 0.75, a0: 125, a1: -65, r: 2.5, w: 1.5, col: GOLD },
    ],
  }],
  flash: 0.26, ring: 0.26,
});

// ======================= RUSH CHAIN (→J): Ám Ảnh Truy Sát =======================
add({
  id: 'lk_r1', name: 'Bước Bóng Ma', vi: 'Lướt thấp như bóng ma cắt ngang sườn đối thủ',
  style: 1, dur: 0.46, cancel: 0.24,
  keys: [
    [0, merge(torso(-0.5, 0.35), L_CROUCH, A_CROSS_PREP)],
    [0.14, merge(torso(0.65, 0.45), L_LUNGE, A_OPEN_SLASH)],
    [0.46, S1],
  ],
  dash: [{ t0: 0.02, t1: 0.16, extra: 1.8, max: 9.0, dmg: 8, react: 'light', kb: 3 }],
  rate: 27,
});

add({
  id: 'lk_r2', name: 'Song Nhận Xoáy', vi: 'Xoay người vọt lên chém xoáy hai lưỡi dao hất tung mục tiêu',
  style: 2, dur: 0.56, cancel: 0.32,
  keys: [
    [0, merge(torso(0.5, 0.25), L_CROUCH, A_CROSS_PREP)],
    [0.2, merge(torso(-0.4, -0.1), L_LUNGE_R, A_BACKSTAB_HIGH)],
    [0.56, S2],
  ],
  spin: [0.03, 0.24, -1], hop: [0.04, 0.22, 0.9], motion: [[0.02, 0.22, 5.5]], rate: 26,
  hits: [{
    t: 0.18, range: 3.4, arc: 140, radial: true, dmg: 10, kb: 2.0, up: 9.5, react: 'launch',
    stop: 0.07, sfx: 'heavy', vfx: 'seidrCut',
    fx: { roll: -0.65, a0: 110, a1: -120, r: 2.3, col: GREEN },
  }],
});

add({
  id: 'lk_r3', name: 'Phi Tiêu Bẫy Ảnh', vi: 'Bật lùi nhẹ phóng 2 phi tiêu ma thuật xanh lục ghim làm chậm đối thủ',
  style: 2, dur: 0.58, cancel: 0.34, special: 'throwFan2',
  keys: [
    [0, merge(torso(-0.4, 0.1), L_KICKBACK, A_CROSS_PREP)],
    [0.18, merge(torso(0.45, 0.3), L_STANCE, A_SNAP_CAST)],
    [0.58, S1],
  ],
  motion: [[0, 0.16, -4.5]], rate: 26,
  hits: [{ t: 0.16, range: 3.2, arc: 90, dmg: 6, kb: 2, react: 'light', vfx: 'seidrCut' }],
});

add({
  id: 'lk_r4', name: 'Tuyệt Kỹ Sau Lưng', vi: 'Dịch chuyển xuyên qua mục tiêu và kích nổ ấn ma thuật xanh lục sau lưng',
  style: 3, dur: 0.8, cancel: 0.52, finisher: true, invuln: [0.05, 0.32], special: 'blinkStrike',
  keys: [
    [0, merge(torso(-0.4, 0.35), L_CROUCH, A_CROSS_PREP)],
    [0.24, merge(torso(0.7, 0.45), L_LUNGE, A_OPEN_SLASH)],
    [0.8, S2],
  ],
  dash: [{ t0: 0.08, t1: 0.24, extra: 3.2, max: 11.5, dmg: 16, react: 'knock', kb: 8.0, up: 5 }],
  rate: 27, flash: 0.24,
});

// ======================= SIDE CHAIN (↔J): Trò Chơi Tâm Lý =======================
add({
  id: 'lk_s1', name: 'Bước Nhảy Khiêu Khích', vi: 'Lách người điệu nghệ sang bên vừa né đòn vừa rạch dao xanh lục',
  style: 1, dur: 0.48, cancel: 0.26,
  keys: [
    [0, merge(torso(-0.8, 0.15), L_WIDE, A_CROSS_PREP)],
    [0.16, merge(torso(0.75, 0.22), L_STANCE, A_OPEN_SLASH)],
    [0.48, S1],
  ],
  strafe: [0, 0.22, 10], approach: 1.8, rate: 26,
  hits: [{ t: 0.16, range: 3.3, arc: 115, dmg: 8, kb: 2.5, react: 'light', vfx: 'seidrCut', fx: { roll: 0.15, a0: -120, a1: 80, r: 2.1, col: GREEN } }],
});

add({
  id: 'lk_s2', name: 'Lưỡi Hái Xanh Lục', vi: 'Vòng sang hướng ngược lại tung lưỡi sóng ma thuật Seiðr',
  style: 2, dur: 0.52, cancel: 0.28, special: 'throwFan1',
  keys: [
    [0, merge(torso(0.8, 0.15), L_WIDE, A_OPEN_SLASH)],
    [0.17, merge(torso(-0.75, 0.25), L_STANCE, A_CROSS_PREP)],
    [0.52, S1],
  ],
  strafe: [0, 0.22, -10], approach: 1.8, rate: 26,
  hits: [{ t: 0.17, range: 3.4, arc: 120, dmg: 9, kb: 3.0, react: 'heavy', vfx: 'seidrCut', fx: { roll: Math.PI - 0.15, a0: -120, a1: 80, r: 2.2, col: GOLD } }],
});

add({
  id: 'lk_s3', name: 'Hoán Ảnh Phản Đòn', vi: 'Xoay người biến mất để lại mảnh gương nổ tung rồi chém từ góc khuất',
  style: 3, dur: 0.76, cancel: 0.48, finisher: true, invuln: [0.04, 0.26], special: 'midComboVanish',
  keys: [
    [0, merge(torso(0.6, 0.2), L_CROUCH, A_CROSS_PREP)],
    [0.26, merge(torso(-0.6, 0.35), L_WIDE, A_OPEN_SLASH)],
    [0.76, S2],
  ],
  spin: [0.04, 0.3, 1], rate: 26,
  hits: [{
    t: 0.26, range: 3.7, arc: 180, radial: true, dmg: 14, kb: 7.5, up: 5, react: 'knock',
    stop: 0.1, shake: 0.5, sfx: 'huge', vfx: 'backstabBurst',
    fx: { roll: 0, a0: -180, a1: 180, r: 2.6, w: 1.5, col: GREEN },
  }],
  ring: 0.26,
});

// ======================= AIR CHAIN =======================
add({
  id: 'lk_air1', name: 'Không Ảnh Trảm', vi: 'Xoay người chém song dao trên không trung',
  style: 2, dur: 0.48, cancel: 0.26, air: true, hover: true,
  keys: [
    [0, merge(torso(-0.5, 0.1), L_TUCK, A_CROSS_PREP)],
    [0.14, merge(torso(0.6, 0.25), L_AIR, A_OPEN_SLASH)],
    [0.48, merge(S1, L_AIR)],
  ],
  hits: [{ t: 0.14, range: 3.3, arc: 120, dmg: 8, kb: 2.5, up: 4.5, react: 'light', vfx: 'seidrCut', fx: { roll: 0.2, a0: -115, a1: 85, r: 2.1, col: GREEN } }],
});

add({
  id: 'lk_air2', name: 'Mưa Phi Tiêu Ma Thuật', vi: 'Bật nhào trên không phóng chùm 5 phi tiêu năng lượng xanh lục xuống mặt đất và để lại ảo ảnh',
  style: 3, dur: 0.72, cancel: 0.46, air: true, skill: true, cd: 5.5, special: 'airDaggerRain',
  keys: [
    [0, merge(torso(0, -0.25), L_TUCK, A_CROSS_PREP)],
    [0.2, merge(torso(0, 0.35), L_AIR, A_OPEN_SLASH)],
    [0.72, S2],
  ],
  vy: [0.06, 7.5], rate: 26,
});

// ======================= TRICKSTER COUNTER & FEINT AMBUSH (←J / Giữ J) =======================
add({
  id: 'lk_thethan', name: 'Biến Hình · Thế Thân Xà Ảnh', vi: 'Khiêu khích đối thủ (0.42s): nếu bị đánh trúng, bản thể vỡ thành mảnh gương còn Loki hóa thành Huyễn Xà trườn ra sau lưng phản kích',
  style: 2, dur: 0.68, cancel: 0.44, cd: 3.5, special: 'trickStance', dodgeCancel: 0.36,
  keys: [
    [0, LK_TAUNT_POSE],
    [0.42, LK_TAUNT_POSE],
    [0.68, S1],
  ],
  rate: 24,
});

add({
  id: 'lk_ambush', name: 'Huyễn Xà Phản Kích', vi: 'Trồi lên từ hình thái Huyễn Xà ngay sau lưng kẻ địch, đâm xuyên tâm bằng song dao Lævateinn',
  style: 3, dur: 0.72, cancel: 0.46, invuln: [0, 0.38], cine: true, shot: 'lk_ambush',
  keys: [
    [0, merge(torso(0, -0.25), L_CROUCH, A_BACKSTAB_HIGH)],
    [0.18, merge(torso(0, 0.65), L_LUNGE, A_BACKSTAB_LOW)],
    [0.72, S2],
  ],
  motion: [[0.02, 0.18, 9]], rate: 28,
  hits: [{
    t: 0.18, range: 4.2, arc: 140, dmg: 19, kb: 7.0, up: 8, react: 'launch',
    stop: 0.13, shake: 0.65, sfx: 'huge', vfx: 'backstabBurst',
    fx: [
      { roll: 0.7, a0: 125, a1: -65, r: 2.6, w: 1.6, col: GREEN },
      { roll: Math.PI - 0.7, a0: 125, a1: -65, r: 2.6, w: 1.6, col: GOLD },
    ],
  }],
  slowmo: [0.16, 0.36, 0.3], flash: 0.18, ring: 0.18,
});

add({
  id: 'lk_giachieu', name: 'Hư Chiêu Biến Ảnh · Ám Kích', vi: 'Giữ J: Phóng một Phân Thân lao thẳng vào mặt đối thủ để dụ đỡ/né, trong khi bản thể Loki tàng hình dịch chuyển ra sau lưng đâm lén',
  style: 3, dur: 0.86, cancel: 0.56, finisher: true, invuln: [0.12, 0.36], special: 'feintAmbush',
  keys: [
    [0, LK_CHARGE],
    [0.2, merge(torso(0, -0.2), L_TUCK, A_BACKSTAB_HIGH)],
    [0.36, merge(torso(0, 0.7), L_LUNGE, A_BACKSTAB_LOW)],
    [0.86, S2],
  ],
  rate: 26,
  hits: [{
    t: 0.36, range: 4.2, arc: 140, dmg: 18, kb: 8.0, up: 6, react: 'launch',
    stop: 0.13, shake: 0.65, sfx: 'huge', vfx: 'backstabBurst',
    fx: [
      { roll: 0.75, a0: 130, a1: -65, r: 2.7, w: 1.6, col: GREEN },
      { roll: Math.PI - 0.75, a0: 130, a1: -65, r: 2.7, w: 1.6, col: GOLD },
    ],
  }],
  flash: 0.36, ring: 0.36,
});

// ======================= SKILLS (K) — ILLUSION CRAFT, SWAP, SERPENT & TRAPS =======================
add({
  id: 'lk_phanthans', name: 'Huyễn Ảnh Phân Thân & Phi Tiêu', vi: 'Triệu hồi Phân Thân Ảo Ảnh có hành vi độc lập (Truy Sát / Xạ Tiêu / Khiêu Khích) và phóng 3 phi tiêu năng lượng Seiðr',
  style: 2, dur: 0.66, cancel: 0.4, skill: true, cd: 4.8, special: 'summonCloneFan',
  keys: [
    [0, merge(torso(-0.4, 0.1), L_STANCE, A_CROSS_PREP)],
    [0.2, merge(torso(0.35, 0.25), L_WIDE, A_SNAP_CAST)],
    [0.66, S1],
  ],
  rate: 26,
});

add({
  id: 'lk_bay', name: 'Bẫy Ảo Giác & Dịch Chuyển', vi: 'Đặt Bẫy Gương Ảo Ảnh dưới chân rồi dịch chuyển sang góc nghiêng — kẻ địch chạm bẫy bị trói ảo giác và triệu hồi thêm phân thân',
  style: 2, dur: 0.68, cancel: 0.42, skill: true, cd: 5.5, invuln: [0.04, 0.24], special: 'placeTrapBlink',
  keys: [
    [0, LK_CHARGE],
    [0.22, merge(torso(0.45, 0.3), L_LUNGE, A_OPEN_SLASH)],
    [0.68, S2],
  ],
  rate: 26,
  hits: [{
    t: 0.24, range: 3.6, arc: 120, dmg: 11, kb: 4.5, up: 3, react: 'heavy',
    stop: 0.07, sfx: 'heavy', vfx: 'seidrCut',
    fx: { roll: 0.25, a0: -120, a1: 90, r: 2.4, col: GREEN },
  }],
});

add({
  id: 'lk_hoanvi', name: 'Đánh Tráo Không Gian', vi: 'Búng tay hoán đổi vị trí tức thời với Phân Thân Ảo Ảnh đang hoạt động (hoặc để lại Thế Thân Gương rồi lùi lại nếu chưa có phân thân)',
  style: 3, dur: 0.64, cancel: 0.38, skill: true, cd: 5.0, invuln: [0, 0.3], special: 'swapClone',
  keys: [
    [0, LK_TAUNT_POSE],
    [0.2, merge(torso(0.5, 0.35), L_LUNGE, A_OPEN_SLASH)],
    [0.64, S1],
  ],
  rate: 28,
  hits: [{
    t: 0.22, range: 3.8, arc: 150, radial: true, dmg: 12, kb: 5.5, up: 4, react: 'heavy',
    stop: 0.08, sfx: 'heavy', vfx: 'backstabBurst',
    fx: { roll: 0.1, a0: -140, a1: 140, r: 2.5, col: GOLD },
  }],
});

add({
  id: 'lk_manxa', name: 'Biến Hình · Xà Ảnh Đột Kích', vi: 'Biến hình thành Huyễn Xà 3D trườn lắt léo qua đòn đánh rồi bất ngờ hóa lại người chém xoáy từ dưới lên',
  style: 3, dur: 0.88, cancel: 0.56, skill: true, cd: 6.0, invuln: [0.04, 0.44], special: 'serpentMorph',
  keys: [
    [0, merge(torso(0, 0.5), L_CROUCH, A_CROSS_PREP)],
    [0.44, merge(torso(0, -0.2), L_TUCK, A_BACKSTAB_HIGH)],
    [0.56, merge(torso(0, 0.55), L_LUNGE, A_OPEN_SLASH)],
    [0.88, S2],
  ],
  motion: [[0.04, 0.46, 15]], rate: 26,
  hits: [{
    t: 0.56, range: 4.2, arc: 180, radial: true, dmg: 15, kb: 6.5, up: 8.5, react: 'launch',
    stop: 0.11, shake: 0.55, sfx: 'huge', vfx: 'backstabBurst',
    fx: [
      { roll: 0.3, a0: -160, a1: 160, r: 2.6, w: 1.5, col: GREEN },
      { roll: -0.3, a0: -160, a1: 160, r: 2.8, w: 1.6, col: GOLD },
    ],
  }],
  flash: 0.56, ring: 0.56,
});

add({
  id: 'lk_mecung', name: 'Vòng Vây Bản Thể · Đồng Kích', vi: 'Giữ K: Triệu tập thêm phân thân bao vây mục tiêu từ nhiều góc rồi đồng loạt phóng phi tiêu & lao vào kết liễu',
  style: 3, dur: 1.05, cancel: 0.72, skill: true, cd: 9.5, cine: true, shot: 'lk_mecung', special: 'cloneConvergence',
  keys: [
    [0, LK_TAUNT_POSE],
    [0.34, merge(torso(-0.3, 0.2), L_STANCE, A_SNAP_CAST)],
    [0.58, merge(torso(0.65, 0.5), L_LUNGE, A_OPEN_SLASH)],
    [1.05, S2],
  ],
  rate: 25,
  hits: [{
    t: 0.58, range: 4.8, arc: 180, radial: true, dmg: 17, kb: 8.0, up: 7, react: 'launch',
    stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'backstabBurst',
  }],
  flash: 0.58, ring: 0.58,
});

export const LK_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['lk_b1', 'lk_b2', 'lk_b3', 'lk_b4'],
  rush: ['lk_r1', 'lk_r2', 'lk_r3', 'lk_r4'],
  side: ['lk_s1', 'lk_s2', 'lk_s3', 'lk_s3'],
  air: ['lk_air1', 'lk_air1', 'lk_air1', 'lk_air1'],
};

export const LK_HUD_SKILLS = [
  { id: 'lk_phanthans', key: 'K' },
  { id: 'lk_bay', key: '→K' },
  { id: 'lk_hoanvi', key: '←K' },
  { id: 'lk_manxa', key: 'Lướt+K' },
  { id: 'lk_air2', key: 'Không+K' },
  { id: 'lk_mecung', key: 'Giữ K' },
];

export const LK_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Song Dao Quỷ Kế (J)', items: LK_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Ám Ảnh Truy Sát (→ + J)', items: LK_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Trò Chơi Tâm Lý (↔ + J)', items: LK_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J', id: 'lk_air1' }] },
  { group: 'Biến Hình, Thế Thân & Giả Chiêu', items: [
    { input: '← J (Biến Hình · Thế Thân Xà Ảnh)', id: 'lk_thethan' },
    { input: 'Phản kích từ Thế Thân Xà Ảnh', id: 'lk_ambush' },
    { input: 'Giữ J rồi thả (Hư Chiêu Biến Ảnh)', id: 'lk_giachieu' },
  ] },
  { group: 'Huyễn Thuật Loki (K)', items: LK_HUD_SKILLS.map((s) => ({
    input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'),
    id: s.id,
  })) },
];
