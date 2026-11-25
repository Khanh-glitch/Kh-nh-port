import { add } from './moves';
import { merge, torso, L_STANCE, L_LUNGE, L_LUNGE_R, L_WIDE, L_CROUCH, L_TUCK, L_AIR, L_STAND, locomotion } from './poses';
import { L_KICK_R, L_LOWKICK_R, L_PLANT } from './transonMoves';
import type { Pose } from './rig';

// =====================================================================================
//  NARUTO UZUMAKI — Lục Đạo Tiên Nhân · Cửu Vĩ Chakra.
//  Motion language: Explosive agility, forward-leaning shinobi sprint, crisp hand seals,
//  multi-directional Shadow Clone coordination, and spiraling Rasengan / Rasenshuriken.
// =====================================================================================

// Hand seal & martial arts arm poses
export const NA_GUARD: Pose = {
  armR: [-0.95, 0.25, -0.45], elbowR: [-1.55, 0, 0], handR: [0, 0, 0],
  armL: [-1.15, -0.25, 0.45], elbowL: [-1.35, 0, 0], handL: [-0.2, 0, 0],
};
/** Iconic Kage Bunshin cross-finger hand seal right in front of chest */
export const NA_SEAL: Pose = {
  armR: [-1.15, 0.55, -0.35], elbowR: [-1.85, 0, 0], handR: [0, 0, 0.3],
  armL: [-1.15, -0.55, 0.35], elbowL: [-1.85, 0, 0], handL: [0, 0, -0.3],
};
/** Iconic Naruto forward-leaning shinobi run with both arms swept back */
export const NA_SHINOBI_RUN: Pose = {
  armR: [0.95, 0.1, -0.28], elbowR: [-0.2, 0, 0], handR: [0, 0, 0],
  armL: [0.95, -0.1, 0.28], elbowL: [-0.2, 0, 0], handL: [0, 0, 0],
};
/** Chambering a Rasengan at the right hip while the left hand spins the chakra shell */
export const NA_RASEN_PREP: Pose = {
  armR: [0.35, 0.25, -0.45], elbowR: [-1.65, 0, 0], handR: [-0.35, 0, 0],
  armL: [-0.65, -0.55, 0.35], elbowL: [-1.55, 0, 0], handL: [0.3, 0, 0],
};
/** Driving the Rasengan forward in a full-extension palm slam */
export const NA_RASEN_THRUST: Pose = {
  armR: [-1.55, 0.05, -0.05], elbowR: [-0.08, 0, 0], handR: [-0.35, 0, 0],
  armL: [0.55, -0.2, 0.45], elbowL: [-0.9, 0, 0], handL: [0, 0, 0],
};
/** Raising the Rasenshuriken high overhead with the right arm */
export const NA_SHURIKEN_HIGH: Pose = {
  armR: [-2.85, 0.08, -0.15], elbowR: [-0.1, 0, 0], handR: [-1.2, 0, 0],
  armL: [-0.85, -0.3, 0.55], elbowL: [-1.2, 0, 0], handL: [0, 0, 0],
};
export const NA_JAB_R: Pose = {
  armR: [-1.5, 0.05, -0.05], elbowR: [-0.08, 0, 0], handR: [0, 0, 0],
  armL: [-0.9, -0.3, 0.45], elbowL: [-1.6, 0, 0], handL: [0, 0, 0],
};
export const NA_UPPER_L: Pose = {
  armL: [-1.85, -0.15, 0.15], elbowL: [-1.15, 0, 0], handL: [0, 0, 0],
  armR: [-0.7, 0.3, -0.45], elbowR: [-1.5, 0, 0], handR: [0, 0, 0],
};

export const NRT: Record<number, Pose> = {
  0: merge(torso(0, 0.05), L_STAND, { armR: [0.08, 0, -0.2], elbowR: [-0.25, 0, 0], handR: [0, 0, 0], armL: [0.08, 0, 0.2], elbowL: [-0.25, 0, 0], handL: [0, 0, 0] }),
  1: merge(torso(-0.2, 0.22), L_STANCE, NA_GUARD),
  2: merge(torso(0.2, 0.25), L_STANCE, NA_SEAL),
  3: merge(torso(0.35, 0.28), L_PLANT, NA_RASEN_PREP),
};
const S1 = NRT[1];

/** Agile shinobi gait that transitions into the iconic forward-leaning ninja sprint */
export function narutoLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01, 0, 0.35);
  if (speed01 > 0.35) {
    const s = Math.sin(phase);
    return merge(base, NA_SHINOBI_RUN, {
      spine: [0.35 + speed01 * 0.28, -s * 0.07, 0],
      chest: [0.28 + speed01 * 0.22, -s * 0.09, 0],
      head: [-0.45 - speed01 * 0.25, 0, 0],
    });
  }
  return merge(base, NA_GUARD);
}

// ======================= BASE CHAIN (J × 1..4): Shinobi Jab → Gale Kick → Clone Uppercut → Rasengan! =======================
add({
  id: 'n_jab', name: 'Nhẫn Quyền · Nhất Thức', vi: 'Đấm Thẳng Nhẫn Giả', style: 1, dur: 0.34, cancel: 0.17,
  keys: [
    [0, merge(torso(0.35, 0.2), L_STANCE, NA_GUARD)],
    [0.08, merge(torso(-0.55, 0.35), L_LUNGE, NA_JAB_R)],
    [0.34, S1],
  ],
  hits: [{ t: 0.08, range: 2.3, arc: 60, dmg: 7, kb: 2, react: 'light', vfx: 'taijutsu' }],
  motion: [[0, 0.09, 5.5]], approach: 1.5,
});

add({
  id: 'n_spinleg', name: 'Toàn Phong Cước', vi: 'Đá Xoay Cuồng Phong', style: 1, dur: 0.42, cancel: 0.22, special: 'cloneAssist',
  keys: [
    [0, merge(torso(-0.5, 0.2), L_STANCE, NA_GUARD)],
    [0.11, merge(torso(0.65, 0.25), L_KICK_R, NA_GUARD)],
    [0.42, S1],
  ],
  spin: [0.02, 0.24, 1],
  hits: [{ t: 0.11, range: 2.6, arc: 110, dmg: 8, kb: 2.5, react: 'light', vfx: 'kick', y: 1.0 }],
  motion: [[0, 0.12, 5]], approach: 1.6,
});

add({
  id: 'n_clonerush', name: 'Phân Thân Hiệp Kích', vi: 'Phân Thân Phối Hợp Đánh', style: 2, dur: 0.48, cancel: 0.26, special: 'spawnStrikeClone',
  keys: [
    [0, merge(torso(0, 0.2), L_STANCE, NA_SEAL)],
    [0.13, merge(torso(0.45, 0.3), L_LUNGE_R, NA_UPPER_L)],
    [0.48, S1],
  ],
  hits: [{ t: 0.13, range: 2.7, arc: 85, dmg: 9, kb: 2, up: 4.5, react: 'heavy', sfx: 'heavy', vfx: 'taijutsu' }],
  motion: [[0, 0.14, 5]], approach: 1.7,
});

add({
  id: 'n_rasengan', name: 'Loa Toàn Hoàn · Rasengan!', vi: 'Cầu Xoáy Chakra Nổ Tung', style: 3, dur: 0.74, cancel: 0.48, finisher: true, special: 'rasenganStrike',
  keys: [
    [0, merge(torso(0.55, 0.3), L_CROUCH, NA_RASEN_PREP)],
    [0.18, merge(torso(-0.65, 0.55), L_LUNGE, NA_RASEN_THRUST)],
    [0.74, S1],
  ],
  motion: [[0, 0.2, 8.5]], approach: 1.8,
  hits: [
    { t: 0.16, range: 2.8, arc: 80, dmg: 6, kb: 1, react: 'light', vfx: 'rasenDrill' },
    { t: 0.22, range: 3.0, arc: 85, dmg: 14, kb: 9.5, up: 5, react: 'knock', stop: 0.14, shake: 0.65, sfx: 'huge', vfx: 'rasenganBoom' },
  ],
  flash: 0.22,
});

// ======================= RUSH CHAIN (→ + J × 1..4): Uzumaki Liên Đạn (Multi-Clone Barrage) =======================
add({
  id: 'n_flashkick', name: 'Thuấn Thân Cước', vi: 'Lao Tới Đá Bay', style: 1, dur: 0.46, cancel: 0.25, special: 'shunshinDash',
  keys: [
    [0, merge(torso(0, 0.4), L_LUNGE, NA_SHINOBI_RUN)],
    [0.16, merge(torso(0.4, 0.25), L_KICK_R, NA_GUARD)],
    [0.46, S1],
  ],
  dash: [{ t0: 0.03, t1: 0.17, extra: 1.4, max: 9.0, dmg: 10, react: 'heavy', kb: 4 }],
  rate: 25,
});

add({
  id: 'n_twinstrike', name: 'Song Bản Thể Liên Kích', vi: 'Hai Bản Thể Đánh Gọng Kìm', style: 2, dur: 0.48, cancel: 0.26, special: 'pincerClone',
  keys: [
    [0, merge(torso(-0.5, 0.25), L_STANCE, NA_GUARD)],
    [0.12, merge(torso(0.6, 0.4), L_LUNGE_R, NA_UPPER_L)],
    [0.48, S1],
  ],
  hits: [
    { t: 0.11, range: 2.6, arc: 90, dmg: 6, kb: 1.5, react: 'light', vfx: 'taijutsu' },
    { t: 0.16, range: 2.8, arc: 90, dmg: 7, kb: 3, react: 'heavy', sfx: 'heavy', vfx: 'taijutsu' },
  ],
  motion: [[0, 0.15, 5.5]], approach: 1.6,
});

add({
  id: 'n_uzumakilaunch', name: 'Uzumaki Hất Tung', vi: 'Phân Thân Đá Hất Lên Trời', style: 2, dur: 0.56, cancel: 0.34, special: 'launchFollow',
  keys: [
    [0, merge(torso(0.3, 0.4), L_CROUCH, NA_GUARD)],
    [0.15, merge(torso(-0.3, -0.25), L_KICK_R, NA_UPPER_L)],
    [0.56, S1],
  ],
  hop: [0.06, 0.28, 0.85],
  motion: [[0, 0.12, 4]], approach: 1.6,
  hits: [{ t: 0.15, range: 2.7, arc: 85, dmg: 11, kb: 1, up: 13.5, react: 'launch', stop: 0.11, shake: 0.45, sfx: 'heavy', vfx: 'kick' }],
});

add({
  id: 'n_odamarasengan', name: 'Đại Ngọc Loa Toàn Hoàn', vi: 'Ōdama Rasengan Cực Đại', style: 3, dur: 0.78, cancel: 0.52, finisher: true, special: 'odamaRasengan',
  keys: [
    [0, merge(torso(0.6, 0.35), L_CROUCH, NA_RASEN_PREP)],
    [0.2, merge(torso(-0.5, 0.6), L_LUNGE, NA_RASEN_THRUST)],
    [0.78, S1],
  ],
  motion: [[0, 0.22, 8]], approach: 2.0,
  hits: [{ t: 0.2, range: 3.4, arc: 95, dmg: 19, kb: 10, up: 6, react: 'knock', stop: 0.15, shake: 0.75, sfx: 'huge', vfx: 'giantRasenBoom' }],
  flash: 0.2,
});

// ======================= SIDE CHAIN (↔ + J × 1..3): Kunai Weave → Clone Feint → Frog Kata =======================
add({
  id: 'n_kunaiweave', name: 'Phi Tiêu Phong Độn', vi: 'Lướt Ngang Phóng Kunai Gió', style: 1, dur: 0.44, cancel: 0.24, special: 'throwKunai',
  keys: [
    [0, merge(torso(-0.5, 0.25), L_WIDE, NA_GUARD)],
    [0.12, merge(torso(0.55, 0.3), L_STANCE, NA_JAB_R)],
    [0.44, S1],
  ],
  strafe: [0, 0.22, 10], approach: 2.6,
});

add({
  id: 'n_clonefeint', name: 'Ảo Ảnh Phân Thân Cước', vi: 'Phân Thân Đánh Lạc Hướng', style: 2, dur: 0.48, cancel: 0.26, special: 'cloneAssist',
  keys: [
    [0, merge(torso(0.6, 0.3), L_STANCE, NA_GUARD)],
    [0.14, merge(torso(-0.5, 0.4), L_LOWKICK_R, NA_GUARD)],
    [0.48, S1],
  ],
  hits: [{ t: 0.14, range: 2.7, arc: 105, dmg: 9, kb: 3, react: 'heavy', vfx: 'kick', y: 0.5 }],
  strafe: [0, 0.2, -9.5], approach: 1.8,
});

add({
  id: 'n_frogkata', name: 'Tiên Pháp · Oa Kumite', vi: 'Ếch Quyền · Xung Kích Tự Nhiên', style: 3, dur: 0.62, cancel: 0.4, finisher: true,
  keys: [
    [0, merge(torso(0.5, 0.3), L_PLANT, NA_RASEN_PREP)],
    [0.16, merge(torso(-0.6, 0.45), L_LUNGE, NA_RASEN_THRUST)],
    [0.62, S1],
  ],
  hits: [{ t: 0.16, range: 3.8, arc: 90, dmg: 15, kb: 9, up: 4, react: 'knock', stop: 0.12, shake: 0.55, sfx: 'huge', vfx: 'frogKata' }],
  motion: [[0, 0.16, 4.5]], approach: 2.2, flash: 0.16,
});

// ======================= AIR CHAIN (Air J × 1..4) =======================
add({
  id: 'n_airkick1', name: 'Không Trung Liên Cước I', vi: 'Đá Trên Không I', style: 1, dur: 0.36, cancel: 0.18, air: true, hover: true,
  keys: [
    [0, merge(torso(-0.3, 0.1), L_AIR, NA_GUARD)],
    [0.09, merge(torso(0.4, 0.2), L_KICK_R, NA_GUARD)],
    [0.36, merge(S1, L_AIR)],
  ],
  hits: [{ t: 0.09, range: 2.4, arc: 90, dmg: 7, kb: 1.5, up: 3, react: 'light', vfx: 'kick' }],
});

add({
  id: 'n_airkick2', name: 'Không Trung Liên Cước II', vi: 'Phân Thân Đá Nối Trên Không', style: 2, dur: 0.42, cancel: 0.22, air: true, hover: true, special: 'cloneAssist',
  keys: [
    [0, merge(torso(0.4, 0.1), L_AIR, NA_GUARD)],
    [0.12, merge(torso(-0.4, 0.2), L_KICK_R, NA_UPPER_L)],
    [0.42, merge(S1, L_AIR)],
  ],
  spin: [0.02, 0.26, 1],
  hits: [{ t: 0.12, range: 2.6, arc: 180, radial: true, dmg: 9, kb: 2, up: 4, react: 'heavy', vfx: 'kick' }],
});

add({
  id: 'n_airkunai', name: 'Không Trung Phong Tiêu', vi: 'Phóng Kunai Trên Không', style: 1, dur: 0.4, cancel: 0.22, air: true, hover: true, special: 'throwKunai',
  keys: [
    [0, merge(torso(-0.3, 0.2), L_AIR, NA_GUARD)],
    [0.1, merge(torso(0.3, 0.3), L_AIR, NA_JAB_R)],
    [0.4, merge(S1, L_AIR)],
  ],
});

add({
  id: 'n_airrasengan', name: 'Không Trung Loa Toàn Hoàn', vi: 'Rasengan Giáng Thế Từ Trời', style: 3, dur: 0.74, cancel: 0.5, air: true, special: 'dive', big: true, finisher: true,
  keys: [
    [0, merge(torso(0, -0.2), L_TUCK, NA_RASEN_PREP)],
    [0.12, merge(torso(0, 0.55), L_AIR, NA_RASEN_THRUST)],
    [0.74, S1],
  ],
  hits: [{ t: 0.12, range: 3.0, arc: 110, dmg: 11, kb: 2, up: -16, react: 'slam', stop: 0.09, sfx: 'heavy', vfx: 'rasenDrill' }],
  vy: [0.1, -30],
});

// ======================= CONTEXTUAL & CHARGE MOVES =======================
// ← + J: Clone Position Swap / Substitution Counter (Thế Thân Hoán Vị)
add({
  id: 'n_subswap', name: 'Thế Thân Hoán Vị', vi: 'Hoán Đổi Vị Trí Phân Thân & Phản Đòn', style: 2, dur: 0.62, cancel: 0.38, invuln: [0, 0.26], special: 'cloneSwap',
  keys: [
    [0, merge(torso(0, 0.15), L_STANCE, NA_SEAL)],
    [0.16, merge(torso(-0.5, 0.45), L_LUNGE, NA_RASEN_THRUST)],
    [0.62, S1],
  ],
  hits: [{ t: 0.22, range: 3.0, arc: 100, dmg: 12, kb: 6, up: 4, react: 'heavy', sfx: 'heavy', vfx: 'rasenDrill' }],
});

// Shift + J: Yellow-Flash Shunshin Strike
add({
  id: 'n_shunshinstrike', name: 'Thiểm Quang Đột Kích', vi: 'Tia Chớp Vàng Đột Kích', style: 2, dur: 0.54, cancel: 0.32, invuln: [0, 0.2], special: 'shunshinDash',
  keys: [
    [0, merge(torso(0, 0.4), L_CROUCH, NA_RASEN_PREP)],
    [0.18, merge(torso(-0.55, 0.5), L_LUNGE, NA_RASEN_THRUST)],
    [0.54, S1],
  ],
  dash: [{ t0: 0.02, t1: 0.18, extra: 1.2, max: 8.5, dmg: 12, react: 'heavy', kb: 5 }],
  rate: 26,
});

// Perfect Dodge + J: Instant Blind-Spot Rasengan Flash
add({
  id: 'n_rasenflash', name: 'Siêu Tốc Loa Toàn Hoàn', vi: 'Dịch Chuyển Điểm Mù · Rasengan', style: 3, dur: 0.86, cancel: 0.56, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi',
  keys: [
    [0, merge(torso(0.5, 0.3), L_CROUCH, NA_RASEN_PREP)],
    [0.16, merge(torso(-0.6, 0.55), L_LUNGE, NA_RASEN_THRUST)],
    [0.86, S1],
  ],
  hits: [{ t: 0.16, range: 3.2, arc: 100, dmg: 24, kb: 4, up: 12.5, react: 'launch', stop: 0.16, shake: 0.75, sfx: 'huge', vfx: 'giantRasenBoom' }],
  slowmo: [0.16, 0.5, 0.25], flash: 0.16,
});

// Hold J: Sage Art: Ultra-Big Ball Rasengan (Tiên Pháp: Siêu Đại Ngọc Loa Toàn Hoàn)
add({
  id: 'n_giantrasengan', name: 'Tiên Pháp: Siêu Đại Ngọc Rasengan', vi: 'Phân Thân Hợp Lực Cầu Xoáy Khổng Lồ', style: 3, dur: 0.92, cancel: 0.62, armor: true, special: 'choOdamaRasengan',
  keys: [
    [0, merge(torso(0.55, 0.35), L_PLANT, NA_RASEN_PREP)],
    [0.24, merge(torso(0.6, 0.4), L_PLANT, NA_RASEN_PREP)],
    [0.36, merge(torso(-0.6, 0.6), L_LUNGE, NA_RASEN_THRUST)],
    [0.92, S1],
  ],
  motion: [[0.2, 0.38, 8]],
  hits: [{ t: 0.36, range: 4.2, arc: 120, dmg: 23, kb: 11, up: 7, react: 'knock', stop: 0.16, shake: 0.85, sfx: 'huge', vfx: 'giantRasenBoom' }],
  flash: 0.36,
});

// ======================= SKILLS (K) =======================
// K: Shadow Clone Jutsu & Coordinated Clone Blitz (Đa Trọng Ảnh Phân Thân)
add({
  id: 'n_kagebunshin', name: 'Đa Trọng Ảnh Phân Thân Thuật', vi: 'Triệu Hồi & Tổng Tấn Công Phân Thân', style: 2, dur: 0.64, cancel: 0.4, skill: true, cd: 4.5, special: 'summonClones',
  keys: [
    [0, merge(torso(0, 0.15), L_WIDE, NA_SEAL)],
    [0.2, merge(torso(0, 0.25), L_PLANT, NA_SEAL)],
    [0.64, S1],
  ],
  flash: 0.2,
});

// → + K: Twin Rasengan Clone Barrage (Cửu Vĩ Loa Toàn Liên Hoàn)
add({
  id: 'n_rasenganbarrage', name: 'Loa Toàn Liên Hoàn · Song Kích', vi: 'Cùng Phân Thân Lao Tới Nện Đôi Rasengan', style: 3, dur: 0.86, cancel: 0.58, skill: true, cd: 5.5, armor: true, special: 'twinRasenganDash',
  keys: [
    [0, merge(torso(0.5, 0.35), L_CROUCH, NA_RASEN_PREP)],
    [0.18, merge(torso(-0.55, 0.6), L_LUNGE, NA_RASEN_THRUST)],
    [0.46, merge(torso(-0.55, 0.6), L_LUNGE, NA_RASEN_THRUST)],
    [0.86, S1],
  ],
  dash: [{ t0: 0.14, t1: 0.4, extra: 1.8, max: 13.5, dmg: 18, react: 'knock', kb: 9.5, up: 5 }],
  rate: 25, flash: 0.16,
});

// ← + K: Wind Style: Rasenshuriken! (Phong Độn: Loa Toàn Thủ Lý Kiếm)
add({
  id: 'n_rasenshuriken', name: 'Phong Độn: Loa Toàn Thủ Lý Kiếm', vi: 'Ném Rasenshuriken · Lồng Xoáy Phong Độn', style: 3, dur: 0.88, cancel: 0.58, skill: true, cd: 7.0, armor: true, special: 'throwRasenshuriken',
  keys: [
    [0, merge(torso(0, -0.15), L_PLANT, NA_SHURIKEN_HIGH)],
    [0.24, merge(torso(0.35, -0.2), L_PLANT, NA_SHURIKEN_HIGH)],
    [0.36, merge(torso(-0.6, 0.45), L_LUNGE, NA_RASEN_THRUST)],
    [0.88, S1],
  ],
  flash: 0.34,
});

// Lướt + K: Nine-Tails Chakra Claw Smash (Cửu Vĩ Hồ Trảo)
add({
  id: 'n_kuramaclaw', name: 'Cửu Vĩ Hồ Trảo · Phá Địa', vi: 'Vươn Tay Chakra Cửu Vĩ Quét Rộng', style: 3, dur: 0.78, cancel: 0.5, skill: true, cd: 5.5, armor: true, special: 'kuramaClaw',
  keys: [
    [0, merge(torso(0.6, 0.25), L_PLANT, NA_RASEN_PREP)],
    [0.22, merge(torso(-0.7, 0.5), L_LUNGE, NA_RASEN_THRUST)],
    [0.78, S1],
  ],
  hits: [{ t: 0.22, range: 4.8, arc: 100, dmg: 16, kb: 9, up: 4, react: 'knock', stop: 0.12, shake: 0.6, sfx: 'huge', vfx: 'kuramaClaw' }],
  flash: 0.22,
});

// Không + K: Aerial Rasenshuriken Throw
add({
  id: 'n_airrasenshuriken', name: 'Không Trung Loa Toàn Thủ Lý Kiếm', vi: 'Ném Rasenshuriken Từ Trên Không', style: 3, dur: 0.82, cancel: 0.54, skill: true, cd: 6.5, air: true, hover: true, special: 'throwRasenshuriken',
  keys: [
    [0, merge(torso(0, -0.2), L_AIR, NA_SHURIKEN_HIGH)],
    [0.28, merge(torso(-0.5, 0.35), L_AIR, NA_RASEN_THRUST)],
    [0.82, merge(S1, L_AIR)],
  ],
  flash: 0.28,
});

// Giữ K: Kurama Chakra Mode Awakening & Bijū Surge (Bộc Phát Cửu Vĩ · Lục Đạo)
add({
  id: 'n_kuramamode', name: 'Cửu Vĩ Chakra · Lục Đạo Giác Tỉnh', vi: 'Hóa Trạng Thái Cửu Vĩ & Sóng Xung Kích', style: 3, dur: 1.0, cancel: 0.68, skill: true, cd: 10.0, armor: true, cine: true, shot: 'senko', special: 'awakenKurama',
  keys: [
    [0, merge(torso(0, 0.25), L_CROUCH, NA_SEAL)],
    [0.34, merge(torso(0, -0.25), L_PLANT, { armR: [-1.1, 0, -1.3], elbowR: [-0.2, 0, 0], handR: [0, 0, 0], armL: [-1.1, 0, 1.3], elbowL: [-0.2, 0, 0], handL: [0, 0, 0] })],
    [1.0, S1],
  ],
  hits: [{ t: 0.34, range: 5.5, arc: 180, radial: true, dmg: 16, kb: 9.5, up: 5, react: 'knock', stop: 0.14, shake: 0.75, sfx: 'huge', vfx: 'giantRasenBoom' }],
  flash: 0.34,
});

export const N_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['n_jab', 'n_spinleg', 'n_clonerush', 'n_rasengan'],
  rush: ['n_flashkick', 'n_twinstrike', 'n_uzumakilaunch', 'n_odamarasengan'],
  side: ['n_kunaiweave', 'n_clonefeint', 'n_frogkata', 'n_frogkata'],
  air: ['n_airkick1', 'n_airkick2', 'n_airkunai', 'n_airrasengan'],
};

export const N_HUD_SKILLS = [
  { id: 'n_kagebunshin', key: 'K' },
  { id: 'n_rasenganbarrage', key: '→K' },
  { id: 'n_rasenshuriken', key: '←K' },
  { id: 'n_kuramaclaw', key: 'Lướt+K' },
  { id: 'n_airrasenshuriken', key: 'Không+K' },
  { id: 'n_kuramamode', key: 'Giữ K' },
];

export const N_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi Thể Thuật & Rasengan (J liên tục)', items: N_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi Uzumaki Liên Đạn (→ + J)', items: N_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi Chiến Thuật & Ếch Quyền (↔ + J)', items: N_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Không chiến (Air J)', items: N_CHAINS.air.map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  {
    group: 'Hoán Vị Phân Thân & Tụ Lực',
    items: [
      { input: '← J (hoán vị phân thân / thế thân)', id: 'n_subswap' },
      { input: 'Shift → J (Tia Chớp Vàng)', id: 'n_shunshinstrike' },
      { input: 'Né hoàn hảo → J', id: 'n_rasenflash' },
      { input: 'Giữ J rồi thả', id: 'n_giantrasengan' },
    ],
  },
  {
    group: 'Nhẫn Thuật Đặc Trưng (K) — Phân Thân & Cửu Vĩ',
    items: N_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })),
  },
];
