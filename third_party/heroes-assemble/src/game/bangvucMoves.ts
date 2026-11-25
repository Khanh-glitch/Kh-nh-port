import { add } from './moves';
import { merge, torso, L_LUNGE, L_WIDE, L_CROUCH, L_STAND, L_AIR, L_TUCK, locomotion } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  BĂNG VỰC — motion language: *economy*. He never winds up more than he needs to: the off hand
//  stays in the coat pocket, the torso barely turns, and every strike stops dead at full extension
//  (cold things don't wobble). Anticipation is a slow exhale, not a crouch. Kicks are long levers.
//  On his own ice he stops walking and skates.
// =====================================================================================

// ---------------- arms ----------------
const POCKET_L: Pose = { armL: [0.32, -0.1, 0.16], elbowL: [-0.75, 0, 0], handL: [0, 0, 0] };
const POCKET_R: Pose = { armR: [0.32, 0.1, -0.16], elbowR: [-0.75, 0, 0], handR: [0, 0, 0] };
export const BA_POCKETS: Pose = merge(POCKET_L, POCKET_R);
const BA_LOOSE: Pose = merge(POCKET_L, { armR: [-0.5, 0.2, -0.22], elbowR: [-0.85, 0, 0], handR: [0, 0, 0] });
const BA_GUARD: Pose = merge(POCKET_L, { armR: [-0.9, 0.35, -0.3], elbowR: [-1.4, 0, 0], handR: [0, 0, 0] });
const BA_CHAMBER_R: Pose = merge(POCKET_L, { armR: [0.35, 0.1, -0.35], elbowR: [-1.9, 0, 0], handR: [0, 0, 0] });
const BA_JAB_R: Pose = merge(POCKET_L, { armR: [-1.56, 0.05, -0.02], elbowR: [-0.04, 0, 0], handR: [0, 0, 0] });
const BA_PALM_R: Pose = merge(POCKET_L, { armR: [-1.5, 0.12, -0.08], elbowR: [-0.1, 0, 0], handR: [-1.1, 0, 0] });
const BA_WIND_R: Pose = merge(POCKET_L, { armR: [0.65, 0.45, -0.75], elbowR: [-1.4, 0, 0], handR: [0, 0, 0] });
const BA_HIGH_R: Pose = merge(POCKET_L, { armR: [-2.85, 0.05, -0.18], elbowR: [-0.3, 0, 0], handR: [0.3, 0, 0] });
const BA_SMASH_R: Pose = merge(POCKET_L, { armR: [-0.85, 0, -0.1], elbowR: [-0.1, 0, 0], handR: [0.5, 0, 0] });
const BA_LANCE_PREP: Pose = { armR: [0.45, 0, -0.3], elbowR: [-1.85, 0, 0], handR: [0.2, 0, 0], armL: [-1.15, -0.35, 0.25], elbowL: [-1.1, 0, 0], handL: [0, 0, 0] };
const BA_LANCE: Pose = { armR: [-1.55, 0.02, -0.02], elbowR: [-0.02, 0, 0], handR: [1.45, 0, 0], armL: [-1.45, -0.25, 0.18], elbowL: [-0.35, 0, 0], handL: [0, 0, 0] };
const BA_SWEEP_WIND: Pose = merge(POCKET_L, { armR: [-1.3, 1.25, -0.2], elbowR: [-0.5, 0, 0], handR: [1.3, 0, 0] });
const BA_SWEEP: Pose = merge(POCKET_L, { armR: [-1.35, -1.15, -0.9], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0] });
const BA_GROUND: Pose = { armR: [-1.15, 0.1, -0.15], elbowR: [-0.2, 0, 0], handR: [-1.3, 0, 0], armL: [0.3, -0.1, 0.4], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] };
const BA_SPREAD: Pose = { armR: [-0.35, 0, -1.25], elbowR: [-0.2, 0, 0], handR: [-0.8, 0, 0], armL: [-0.35, 0, 1.25], elbowL: [-0.2, 0, 0], handL: [-0.8, 0, 0] };
const BA_CRYSTAL_GUARD: Pose = { armL: [-1.45, -0.6, 0.2], elbowL: [-1.3, 0, 0], handL: [0, 0, 0], armR: [0.3, 0.1, -0.2], elbowR: [-0.7, 0, 0], handR: [0, 0, 0] };
const BA_SKY: Pose = merge(POCKET_L, { armR: [-2.9, 0, -0.2], elbowR: [-0.15, 0, 0], handR: [-1.0, 0, 0] });
export const BA_FINGER: Pose = merge(POCKET_L, { armR: [-1.5, 0.15, -0.05], elbowR: [-0.12, 0, 0], handR: [0.2, 0, 0] });
export const BA_EXHALE: Pose = merge(BA_POCKETS, { head: [-0.25, 0, 0] });

// ---------------- legs ----------------
const L_EASY: Pose = { thighL: [-0.12, 0, 0.08], kneeL: [0.2, 0, 0], footL: [-0.08, 0, -0.06], thighR: [0.12, 0, -0.1], kneeR: [0.12, 0, 0], footR: [-0.2, 0, 0.08], P: [0, -0.03, 0] };
const L_FRONT_KICK_R: Pose = { thighL: [0.1, 0, 0.08], kneeL: [0.25, 0, 0], footL: [-0.15, 0, -0.06], thighR: [-1.62, 0, -0.06], kneeR: [0.12, 0, 0], footR: [0.4, 0, 0], P: [0, -0.02, -0.05] };
const L_CHAMBER_R: Pose = { thighL: [0.05, 0, 0.08], kneeL: [0.3, 0, 0], footL: [-0.15, 0, -0.06], thighR: [-1.5, 0, -0.1], kneeR: [1.9, 0, 0], footR: [0.2, 0, 0], P: [0, -0.04, 0] };
const L_ROUND_R: Pose = { thighL: [-0.25, 0.25, 0.15], kneeL: [0.38, 0, 0], footL: [-0.15, 0, -0.12], thighR: [-1.75, -0.42, -0.65], kneeR: [0.1, 0, 0], footR: [0.42, 0, 0], P: [0, -0.02, 0.06] };
const L_SLIDE: Pose = { thighR: [-1.45, 0, -0.08], kneeR: [0.08, 0, 0], footR: [0.4, 0, 0], thighL: [-0.25, 0, 0.25], kneeL: [2.1, 0, 0], footL: [-0.5, 0, 0], P: [0, -0.62, -0.1] };
const L_AXE_UP: Pose = { thighL: [-0.18, 0, 0.1], kneeL: [0.28, 0, 0], footL: [-0.1, 0, 0], thighR: [-2.3, -0.08, -0.15], kneeR: [0.06, 0, 0], footR: [-0.35, 0, 0], P: [0, 0.06, 0] };
const L_STOMPED: Pose = { thighL: [-0.3, 0, 0.3], kneeL: [0.8, 0, 0], footL: [-0.5, 0, -0.3], thighR: [-0.5, 0, -0.25], kneeR: [0.9, 0, 0], footR: [-0.4, 0, 0.25], P: [0, -0.24, 0] };
export const L_SKATE_A: Pose = { thighL: [-0.55, 0, 0.12], kneeL: [0.85, 0, 0], footL: [-0.3, 0, -0.1], thighR: [0.75, 0, -0.35], kneeR: [0.35, 0, 0], footR: [-0.2, 0, 0.2], P: [0, -0.24, 0.04] };
const L_GLIDE: Pose = { thighL: [-0.7, 0, 0.1], kneeL: [1.0, 0, 0], footL: [-0.3, 0, 0], thighR: [0.9, 0, -0.2], kneeR: [0.25, 0, 0], footR: [0.1, 0, 0], P: [0, -0.32, 0.1] };
const L_DRILL: Pose = { thighL: [-0.2, 0, 0.05], kneeL: [0.3, 0, 0], footL: [0.4, 0, 0], thighR: [-0.1, 0, -0.05], kneeR: [0.2, 0, 0], footR: [0.4, 0, 0], P: [0, 0, 0] };

export const BVT: Record<number, Pose> = {
  0: merge(torso(0, -0.04), L_EASY, BA_POCKETS),
  1: merge(torso(-0.25, 0.05), L_EASY, BA_LOOSE),
  2: merge(torso(-0.25, 0.08), L_EASY, BA_GUARD),
  3: merge(torso(0, 0.2), L_WIDE, BA_SPREAD),
};
const S1 = BVT[1];
export const POSE_GROUND = merge(torso(0, 0.95), L_CROUCH, BA_GROUND);

/** unhurried walk: long stride, hands in pockets, shoulders level, head slightly tilted */
export function bvLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01 * 0.8, 0, -0.1);
  const s = Math.sin(phase);
  return merge(base, BA_POCKETS, {
    spine: [0.02 + speed01 * 0.12, -s * 0.05, 0], chest: [0.0 + speed01 * 0.05, -s * 0.06, 0], head: [-0.05, s * 0.03, 0.06],
    armR: [0.3 + speed01 * 0.25 - s * 0.08, 0.1, -0.16], armL: [0.3 + speed01 * 0.25 + s * 0.08, -0.1, 0.16],
  });
}
/** skating on his own ice: long lateral pushes, body low and leaning, the glide does the work */
export function bvSkate(phase: number, speed01: number): Pose {
  const s = Math.sin(phase * 0.55), push = Math.max(0, s), pushL = Math.max(0, -s);
  return merge(torso(s * 0.18, 0.42 + speed01 * 0.18, -s * 0.12), BA_POCKETS, {
    thighL: [-0.45 + pushL * 0.95, 0, 0.12 + pushL * 0.5], kneeL: [0.8 - pushL * 0.5, 0, 0], footL: [-0.3, 0, -0.1],
    thighR: [-0.45 + push * 0.95, 0, -0.12 - push * 0.5], kneeR: [0.8 - push * 0.5, 0, 0], footR: [-0.3, 0, 0.1],
    armR: [0.55, 0.1, -0.3 - push * 0.2], armL: [0.55, -0.1, 0.3 + pushL * 0.2],
    P: [s * 0.04, -0.26, 0],
  });
}

// ======================= BASE CHAIN: jab → frost palm → roundhouse → glacial stomp =======================
add({
  id: 'ice_jab', name: 'Hàn Chỉ', vi: 'Cú Đấm Nhiệt Độ Âm', style: 1, dur: 0.42, cancel: 0.22, martial: true,
  keys: [[0, merge(torso(0.25, 0.05), L_EASY, BA_CHAMBER_R)], [0.12, merge(torso(-0.5, 0.18), L_LUNGE, BA_JAB_R)], [0.42, S1]],
  hits: [{ t: 0.12, range: 3.0, arc: 55, dmg: 9, kb: 2.5, react: 'light', stop: 0.06, shake: 0.18, sfx: 'light', vfx: 'jab' }],
  motion: [[0, 0.12, 2.4]], approach: 1.8, rate: 22,
});
add({
  id: 'ice_palm', name: 'Băng Chưởng', vi: 'Chưởng Kết Tinh Lan Tỏa', style: 1, dur: 0.56, cancel: 0.32, martial: true,
  keys: [[0, merge(torso(0.4, 0.05), L_EASY, BA_WIND_R)], [0.18, merge(torso(-0.6, 0.22), L_LUNGE, BA_PALM_R)], [0.56, S1]],
  hits: [{ t: 0.18, range: 3.3, arc: 60, dmg: 12, kb: 4, react: 'heavy', stop: 0.09, shake: 0.35, sfx: 'heavy', vfx: 'palm' }],
  motion: [[0, 0.18, 2.6]], approach: 1.9, rate: 20,
});
add({
  id: 'ice_kick', name: 'Sương Hoàn Cước', vi: 'Cước Vòng Kéo Vệt Băng', style: 1, dur: 0.6, cancel: 0.36, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.5, 0.0), L_CHAMBER_R, BA_POCKETS)], [0.2, merge(torso(-0.9, -0.15, 0.25), L_ROUND_R, BA_POCKETS)], [0.6, S1]],
  hits: [{ t: 0.2, range: 3.6, arc: 110, dmg: 13, kb: 5, up: 1, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'kick', y: 1.0 }],
  spin: [0.05, 0.3, -0.5], approach: 2.2, rate: 20,
});
add({
  id: 'ice_stomp', name: 'Băng Nguyên Chấn', vi: 'Dậm Chân · Mặt Đất Hóa Băng', style: 3, dur: 0.78, cancel: 0.5, finisher: true, armor: true, martial: true,
  keys: [[0, merge(torso(0, -0.05), L_CHAMBER_R, BA_POCKETS)], [0.24, merge(torso(0, -0.08), L_CHAMBER_R, BA_POCKETS)], [0.32, merge(torso(0, 0.3), L_STOMPED, BA_SPREAD)], [0.78, S1]],
  hits: [{ t: 0.32, range: 4.6, arc: 180, radial: true, dmg: 16, kb: 6, up: 6, react: 'knock', stop: 0.14, shake: 0.8, sfx: 'huge', vfx: 'stomp' }],
  rate: 18,
});

// ======================= RUSH CHAIN: ice glide → ice lance → ice saber → stomp =======================
add({
  id: 'ice_glide', name: 'Lướt Băng', vi: 'Trượt Trên Băng Xuyên Qua', style: 1, dur: 0.56, cancel: 0.34, martial: true, special: 'glide',
  keys: [[0, merge(torso(0, 0.5), L_GLIDE, BA_POCKETS)], [0.1, merge(torso(-0.3, 0.55), L_GLIDE, BA_LOOSE)], [0.36, merge(torso(0.6, 0.2), L_FRONT_KICK_R, BA_POCKETS)], [0.56, S1]],
  dash: [{ t0: 0.06, t1: 0.3, extra: 1.6, max: 8.5, dmg: 12, react: 'heavy', kb: 4 }], rate: 20,
});
add({
  id: 'ice_lance', name: 'Băng Thương', vi: 'Tạo Thương Băng · Đâm Xuyên', style: 1, dur: 0.66, cancel: 0.42, special: 'weapon',
  keys: [[0, merge(torso(0.5, 0.05), L_EASY, BA_LANCE_PREP)], [0.2, merge(torso(0.55, 0.05), L_LUNGE, BA_LANCE_PREP)], [0.27, merge(torso(-0.35, 0.3), L_LUNGE, BA_LANCE)], [0.66, S1]],
  hits: [{ t: 0.27, range: 5.4, arc: 22, dmg: 15, kb: 6, react: 'heavy', stop: 0.11, shake: 0.45, sfx: 'heavy', vfx: 'lance' }],
  motion: [[0.2, 0.3, 5]], approach: 3.6, rate: 22,
});
add({
  id: 'ice_saber', name: 'Hàn Kiếm', vi: 'Kiếm Băng Chém Ngang', style: 1, dur: 0.62, cancel: 0.4, special: 'weapon',
  keys: [[0, merge(torso(0.9, 0.1), L_EASY, BA_SWEEP_WIND)], [0.22, merge(torso(-1.0, 0.25), L_WIDE, BA_SWEEP)], [0.62, S1]],
  hits: [{ t: 0.22, range: 4.4, arc: 150, dmg: 14, kb: 5, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'saber', fx: { roll: 0.08, a0: -120, a1: 110, r: 2.8, w: 1.1, col: 0x8fe8ff } }],
  approach: 2.6, rate: 20,
});

// ======================= SIDE CHAIN: slide kick → ice axe → stomp =======================
add({
  id: 'ice_slide', name: 'Băng Hoạt Cước', vi: 'Trượt Thấp · Đốn Chân', style: 1, dur: 0.6, cancel: 0.38, martial: true, special: 'slide',
  keys: [[0, merge(torso(0.2, 0.2), L_GLIDE, BA_POCKETS)], [0.12, merge(torso(0.1, -0.35), L_SLIDE, BA_GROUND)], [0.4, merge(torso(0.1, -0.3), L_SLIDE, BA_GROUND)], [0.6, S1]],
  hits: [{ t: 0.22, range: 3.4, arc: 60, dmg: 11, kb: 3, up: 4, react: 'heavy', stop: 0.08, shake: 0.3, sfx: 'heavy', vfx: 'slide', y: 0.4 }],
  motion: [[0.08, 0.4, 9]], approach: 2.0, rate: 22,
});
add({
  id: 'ice_axe', name: 'Băng Phủ', vi: 'Rìu Băng Bổ Xuống', style: 1, dur: 0.74, cancel: 0.48, armor: true, special: 'weapon',
  keys: [[0, merge(torso(0.1, -0.25), L_EASY, BA_HIGH_R)], [0.26, merge(torso(0.1, -0.3), L_AXE_UP, BA_HIGH_R)], [0.34, merge(torso(-0.2, 0.75), L_WIDE, BA_SMASH_R)], [0.74, S1]],
  hits: [{ t: 0.34, range: 4.0, arc: 70, dmg: 19, kb: 3, up: -4, react: 'slam', stop: 0.15, shake: 0.8, sfx: 'huge', vfx: 'axe' }],
  approach: 2.4, rate: 18,
});

// ======================= CONTEXT =======================
add({
  id: 'ice_mirror', name: 'Băng Kính', vi: 'Thế Thủ Pha Lê · Phản Đóng Băng', style: 1, dur: 0.72, cancel: 0.5, special: 'mirror',
  keys: [[0, merge(torso(-0.3, 0.05), L_EASY, BA_CRYSTAL_GUARD)], [0.1, merge(torso(-0.4, 0.1), L_STAND, BA_CRYSTAL_GUARD)], [0.72, S1]],
  rate: 24,
});
add({
  id: 'ice_retort', name: 'Phản Hàn', vi: 'Chưởng Phản Kích Đóng Băng', style: 1, dur: 0.6, cancel: 0.4, martial: true, invuln: [0, 0.3],
  keys: [[0, merge(torso(0.4, 0.05), L_EASY, BA_CHAMBER_R)], [0.14, merge(torso(-0.6, 0.25), L_LUNGE, BA_PALM_R)], [0.6, S1]],
  hits: [{ t: 0.14, range: 3.8, arc: 80, dmg: 16, kb: 7, up: 2, react: 'knock', stop: 0.14, shake: 0.6, sfx: 'huge', vfx: 'palm' }],
  motion: [[0, 0.14, 4]], rate: 22,
});
add({
  id: 'ice_skate', name: 'Toàn Băng Cước', vi: 'Xoay Người Trượt Băng Đá Quét', style: 1, dur: 0.66, cancel: 0.42, martial: true, special: 'skate', limbs: ['FR'],
  keys: [[0, merge(torso(0.3, 0.45), L_GLIDE, BA_POCKETS)], [0.18, merge(torso(-0.6, 0.0, 0.3), L_ROUND_R, BA_SPREAD)], [0.38, merge(torso(-0.8, 0.0, 0.3), L_ROUND_R, BA_SPREAD)], [0.66, S1]],
  hits: [{ t: 0.24, range: 4.0, arc: 180, radial: true, dmg: 13, kb: 6, up: 2, react: 'knock', stop: 0.1, shake: 0.45, sfx: 'heavy', vfx: 'kick', y: 1.0 }],
  motion: [[0, 0.3, 7]], spin: [0.06, 0.4, -1], rate: 22,
});
add({
  id: 'ice_counter', name: 'Đông Kết Phản Thủ', vi: 'Né Hoàn Hảo · Chạm Là Đóng Băng', style: 1, dur: 0.82, cancel: 0.56, special: 'counter', invuln: [0, 0.5], cine: true, shot: 'utsusemi', martial: true,
  keys: [[0, merge(torso(0.6, 0.0), L_EASY, BA_CHAMBER_R)], [0.22, merge(torso(-0.5, 0.25), L_LUNGE, BA_PALM_R)], [0.82, S1]],
  hits: [{ t: 0.22, range: 3.6, arc: 90, dmg: 18, kb: 3, react: 'heavy', stop: 0.16, shake: 0.6, sfx: 'huge', vfx: 'counter' }],
  rate: 20,
});
add({
  id: 'ice_zero', name: 'Tuyệt Đối Linh Độ', vi: 'Quyền Độ Không Tuyệt Đối', style: 3, dur: 1.0, cancel: 0.7, armor: true, special: 'zero', cine: true, shot: 'ice_zero', martial: true,
  keys: [[0, merge(torso(0.9, 0.0), L_EASY, BA_CHAMBER_R)], [0.36, merge(torso(1.0, -0.05), L_WIDE, BA_CHAMBER_R)], [0.42, merge(torso(-0.9, 0.35), L_LUNGE, BA_JAB_R)], [1.0, S1]],
  hits: [{ t: 0.42, range: 4.6, arc: 50, dmg: 24, kb: 8, react: 'knock', stop: 0.2, shake: 1.0, sfx: 'huge', vfx: 'zero' }],
  flash: 0.42, approach: 2.4, rate: 18,
});

// ======================= AIR =======================
add({
  id: 'ice_air1', name: 'Không Hàn Cước', vi: 'Đá Thẳng Trên Không', style: 1, dur: 0.44, cancel: 0.26, air: true, hover: true, martial: true,
  keys: [[0, merge(torso(0.3, 0.1), L_TUCK, BA_POCKETS)], [0.16, merge(torso(-0.4, -0.1), L_FRONT_KICK_R, BA_POCKETS)], [0.44, merge(S1, L_AIR)]],
  hits: [{ t: 0.16, range: 3.4, arc: 60, dmg: 10, kb: 3, react: 'heavy', stop: 0.08, shake: 0.3, sfx: 'heavy', vfx: 'kick' }],
});
add({
  id: 'ice_air2', name: 'Không Băng Chưởng', vi: 'Chưởng Băng Trên Không', style: 1, dur: 0.48, cancel: 0.3, air: true, hover: true, martial: true,
  keys: [[0, merge(torso(0.4, 0.1), L_AIR, BA_WIND_R)], [0.18, merge(torso(-0.5, 0.3), L_AIR, BA_PALM_R)], [0.48, merge(S1, L_AIR)]],
  hits: [{ t: 0.18, range: 3.4, arc: 70, dmg: 11, kb: 4, react: 'heavy', stop: 0.09, shake: 0.35, sfx: 'heavy', vfx: 'palm' }],
});
add({
  id: 'ice_dive', name: 'Băng Trùy Giáng', vi: 'Mũi Khoan Băng Lao Xuống', style: 1, dur: 0.8, cancel: 0.54, air: true, special: 'dive', finisher: true, big: true, martial: true, vy: [0.16, -28],
  keys: [[0, merge(torso(0, 0.0), L_TUCK, BA_SKY)], [0.16, merge(torso(0, 0.3), L_DRILL, BA_SKY)], [0.5, merge(torso(0, 0.6), L_STOMPED, BA_GROUND)], [0.8, S1]],
});

// ======================= SKILLS (K) — cost Cold =======================
add({
  id: 'ice_spikes', name: 'Băng Trụ Trận', vi: 'Hàng Gai Băng Trồi Lên', style: 1, dur: 0.78, cancel: 0.5, skill: true, cd: 3.5, special: 'spikes',
  keys: [[0, merge(torso(0, 0.2), L_EASY, BA_CHAMBER_R)], [0.22, POSE_GROUND], [0.78, S1]],
  rate: 18,
});
add({
  id: 'ice_wall', name: 'Băng Bích', vi: 'Tường Băng Phong Tỏa Lối Thoát', style: 1, dur: 0.7, cancel: 0.44, skill: true, cd: 6, special: 'wall',
  keys: [[0, merge(torso(0.2, 0.0), L_EASY, BA_LOOSE)], [0.18, merge(torso(-0.2, 0.1), L_STAND, { ...BA_LOOSE, armR: [-1.2, -0.4, -0.6], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0] })], [0.7, S1]],
  rate: 18,
});
add({
  id: 'ice_trap', name: 'Hàn Ấn', vi: 'Gài Ấn Băng · Bẫy Đóng Băng', style: 1, dur: 0.6, cancel: 0.36, skill: true, cd: 2.5, special: 'trap',
  keys: [[0, merge(torso(0, 0.1), L_EASY, BA_POCKETS)], [0.16, merge(torso(0.2, 0.4), L_LUNGE, { ...POCKET_L, armR: [-0.7, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [-1.2, 0, 0] })], [0.6, S1]],
  rate: 20,
});
add({
  id: 'ice_field', name: 'Băng Nguyên Lãnh Địa', vi: 'Đông Cứng Cả Vùng Chiến Trường', style: 1, dur: 0.86, cancel: 0.56, skill: true, cd: 8, armor: true, special: 'field',
  keys: [[0, merge(torso(0.2, 0.45), L_GLIDE, BA_POCKETS)], [0.24, POSE_GROUND], [0.86, S1]],
  motion: [[0, 0.22, 6]], rate: 16,
});
add({
  id: 'ice_hail', name: 'Băng Vũ', vi: 'Mưa Nhũ Băng Từ Trời', style: 1, dur: 0.9, cancel: 0.6, skill: true, cd: 7, air: true, hover: true, special: 'hail',
  keys: [[0, merge(torso(0, -0.1), L_AIR, BA_SKY)], [0.3, merge(torso(0, 0.1), L_AIR, BA_SMASH_R)], [0.9, merge(S1, L_AIR)]],
});
add({
  id: 'ice_age', name: 'Kỷ Băng Hà', vi: 'Sóng Lạnh Đóng Băng Cả Không Gian', style: 3, dur: 1.5, cancel: 1.2, skill: true, cd: 12, armor: true, special: 'age',
  keys: [[0, merge(torso(0, -0.1), L_EASY, BA_EXHALE)], [0.5, merge(torso(0, 0.05), L_STAND, BA_SPREAD)], [0.62, POSE_GROUND], [1.2, POSE_GROUND], [1.5, S1]],
  flash: 0.62, rate: 14,
});

export const BV_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['ice_jab', 'ice_palm', 'ice_kick', 'ice_stomp'],
  rush: ['ice_glide', 'ice_lance', 'ice_saber', 'ice_stomp'],
  side: ['ice_slide', 'ice_axe', 'ice_stomp', 'ice_stomp'],
  air: ['ice_air1', 'ice_air2', 'ice_dive', 'ice_dive'],
};
export const BV_HUD_SKILLS = [
  { id: 'ice_spikes', key: 'K' }, { id: 'ice_wall', key: '→K' }, { id: 'ice_trap', key: '←K' }, { id: 'ice_field', key: 'Lướt+K' }, { id: 'ice_hail', key: 'Không+K' }, { id: 'ice_age', key: 'Giữ K' },
];
export const BV_COST: Record<string, number> = { ice_spikes: 15, ice_wall: 25, ice_trap: 15, ice_field: 20, ice_hail: 25, ice_age: 50 };
/** cold dealt to the victim per landed blow */
export const BV_FROST: Record<string, number> = {
  ice_jab: 9, ice_palm: 15, ice_kick: 12, ice_stomp: 22, ice_glide: 12, ice_lance: 16, ice_saber: 14, ice_slide: 14, ice_axe: 20,
  ice_retort: 45, ice_skate: 12, ice_counter: 42, ice_zero: 62, ice_air1: 10, ice_air2: 12, ice_dive: 18,
};
export const BV_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: BV_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi vũ khí băng (giữ → + J)', items: BV_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi đốn chân (giữ ↔ + J)', items: BV_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (J khi đang nhảy)', items: BV_CHAINS.air.slice(0, 3).map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'ice_mirror' },
    { input: 'Băng Kính trúng đòn', id: 'ice_retort' },
    { input: 'Shift → J / chạy + J', id: 'ice_skate' },
    { input: 'Né hoàn hảo → J', id: 'ice_counter' },
    { input: 'Giữ J rồi thả', id: 'ice_zero' },
  ] },
  { group: 'Tuyệt kỹ (K) — tốn Hàn Khí', items: BV_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
