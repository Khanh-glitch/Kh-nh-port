import { add } from './moves';
import { merge, torso, L_LUNGE, L_WIDE, L_CROUCH, L_AIR, L_TUCK, locomotion } from './poses';
import type { Pose } from './rig';

// =====================================================================================
//  QUANG TỐC — motion language: *contrast*. At rest he slouches, head tilted back, arms dangling —
//  he looks like he'd rather be elsewhere. Then a kick happens in two frames: chamber → full extension,
//  hold, and the body catches up afterwards. Every burst ends with a deliberate brake pose (heel
//  planted, coat tails still flying) so the eye always knows where he is.
// =====================================================================================

// ---------------- arms ----------------
const QA_DANGLE: Pose = { armR: [0.12, 0.05, -0.12], elbowR: [-0.25, 0, 0], handR: [0, 0, 0], armL: [0.12, -0.05, 0.12], elbowL: [-0.25, 0, 0], handL: [0, 0, 0] };
const QA_LAZY_GUARD: Pose = { armR: [-0.35, 0.15, -0.25], elbowR: [-0.7, 0, 0], handR: [0, 0, 0], armL: [-0.15, -0.1, 0.2], elbowL: [-0.45, 0, 0], handL: [0, 0, 0] };
const QA_BALANCE: Pose = { armR: [0.2, 0, -0.9], elbowR: [-0.3, 0, 0], handR: [0, 0, 0], armL: [-0.6, 0, 0.9], elbowL: [-0.5, 0, 0], handL: [0, 0, 0] };
const QA_BACKFIST: Pose = { armR: [-1.4, -0.9, -0.6], elbowR: [-0.2, 0, 0], handR: [0, 0, 0], armL: [0.1, -0.05, 0.15], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
const QA_BF_PREP: Pose = { armR: [-1.0, 1.0, 0.2], elbowR: [-1.6, 0, 0], handR: [0, 0, 0], armL: [0.1, -0.05, 0.15], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
const QA_POINT: Pose = { armR: [-1.55, 0.05, -0.02], elbowR: [-0.02, 0, 0], handR: [0.1, 0, 0], armL: [0.12, -0.05, 0.12], elbowL: [-0.25, 0, 0], handL: [0, 0, 0] };
const QA_BLADE_WIND: Pose = { armR: [-1.6, 1.3, 0.1], elbowR: [-0.6, 0, 0], handR: [1.3, 0, 0], armL: [0.1, -0.05, 0.15], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
const QA_BLADE_CUT: Pose = { armR: [-1.3, -1.2, -0.9], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [0.1, -0.05, 0.15], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
const QA_X_WIND: Pose = { armR: [-2.4, 0.5, -0.4], elbowR: [-0.3, 0, 0], handR: [1.3, 0, 0], armL: [-2.4, -0.5, 0.4], elbowL: [-0.3, 0, 0], handL: [1.3, 0, 0] };
const QA_X_CUT: Pose = { armR: [-0.8, -0.8, 0.3], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [-0.8, 0.8, -0.3], elbowL: [-0.1, 0, 0], handL: [1.4, 0, 0] };
const QA_SCATTER: Pose = { armR: [-1.5, 0.2, -0.3], elbowR: [-0.05, 0, 0], handR: [-1.2, 0, 0], armL: [-1.5, -0.2, 0.3], elbowL: [-0.05, 0, 0], handL: [-1.2, 0, 0] };
const QA_SKY: Pose = { armR: [-2.95, 0, -0.15], elbowR: [-0.1, 0, 0], handR: [-0.9, 0, 0], armL: [0.12, -0.05, 0.12], elbowL: [-0.25, 0, 0], handL: [0, 0, 0] };
const QA_CORE: Pose = { armR: [-1.2, 0.5, -0.1], elbowR: [-1.2, 0, 0], handR: [-0.6, 0, 0], armL: [-1.2, -0.5, 0.1], elbowL: [-1.2, 0, 0], handL: [-0.6, 0, 0] };
const QA_PRISM: Pose = { armR: [-0.6, 0.6, -0.2], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [-1.4, -0.3, 0.2], elbowL: [-0.3, 0, 0], handL: [0, 0, 0] };
const QA_STREAM: Pose = { armR: [0.9, 0, -0.25], elbowR: [-0.1, 0, 0], handR: [0, 0, 0], armL: [0.9, 0, 0.25], elbowL: [-0.1, 0, 0], handL: [0, 0, 0] };
export const QA_SNAP: Pose = { armR: [-2.0, 0.3, -0.35], elbowR: [-1.5, 0, 0], handR: [0, 0, 0], armL: [0.12, -0.05, 0.12], elbowL: [-0.25, 0, 0], handL: [0, 0, 0] };

// ---------------- legs ----------------
const L_SLOUCH: Pose = { thighL: [-0.05, 0, 0.1], kneeL: [0.1, 0, 0], footL: [0.0, 0, -0.08], thighR: [0.18, 0, -0.14], kneeR: [0.3, 0, 0], footR: [-0.3, 0, 0.1], P: [0.03, -0.03, -0.03] };
const L_KICKER: Pose = { thighL: [-0.35, 0, 0.08], kneeL: [0.25, 0, 0], footL: [0.3, 0, 0], thighR: [0.3, 0, -0.12], kneeR: [0.55, 0, 0], footR: [-0.5, 0, 0.1], P: [0, -0.1, -0.04] };
const L_CHAMBER_R: Pose = { thighL: [0.05, 0, 0.08], kneeL: [0.35, 0, 0], footL: [-0.2, 0, -0.06], thighR: [-1.55, 0, -0.1], kneeR: [2.0, 0, 0], footR: [0.3, 0, 0], P: [0, -0.04, 0] };
const L_SNAP_R: Pose = { thighL: [0.12, 0, 0.08], kneeL: [0.2, 0, 0], footL: [-0.15, 0, -0.06], thighR: [-1.7, 0, -0.04], kneeR: [0.05, 0, 0], footR: [0.5, 0, 0], P: [0, 0.0, -0.06] };
const L_SIDE_R: Pose = { thighL: [-0.2, 0.3, 0.2], kneeL: [0.35, 0, 0], footL: [-0.15, 0, -0.12], thighR: [-1.55, -0.2, -1.15], kneeR: [0.06, 0, 0], footR: [0.3, 0, 0], P: [0, -0.03, 0.04] };
const L_HEEL_L: Pose = { thighR: [-0.25, -0.25, -0.15], kneeR: [0.38, 0, 0], footR: [-0.15, 0, 0.12], thighL: [-1.85, 0.45, 0.65], kneeL: [0.08, 0, 0], footL: [0.42, 0, 0], P: [0, -0.02, 0.06] };
const L_KNEE_R: Pose = { thighL: [0.2, 0, 0.08], kneeL: [0.2, 0, 0], footL: [-0.4, 0, 0], thighR: [-2.0, 0, -0.08], kneeR: [2.1, 0, 0], footR: [-0.4, 0, 0], P: [0, 0.12, 0.05] };
const L_BRAKE: Pose = { thighL: [-0.9, 0, 0.15], kneeL: [0.4, 0, 0], footL: [0.5, 0, -0.1], thighR: [0.2, 0, -0.2], kneeR: [1.4, 0, 0], footR: [-0.4, 0, 0.1], P: [0, -0.45, -0.1] };
const L_DASH: Pose = { thighL: [-0.8, 0, 0.1], kneeL: [1.2, 0, 0], footL: [-0.2, 0, 0], thighR: [0.8, 0, -0.1], kneeR: [0.6, 0, 0], footR: [-0.2, 0, 0], P: [0, -0.2, 0.1] };
const L_DIVE_KICK: Pose = { thighL: [-1.2, 0, 0.1], kneeL: [1.8, 0, 0], footL: [0, 0, 0], thighR: [-0.9, 0, -0.08], kneeR: [0.05, 0, 0], footR: [0.5, 0, 0], P: [0, 0, 0] };

export const QTT: Record<number, Pose> = {
  0: merge(torso(0, -0.12), L_SLOUCH, QA_DANGLE, { head: [0.18, 0.1, 0.1] }),
  1: merge(torso(0.55, 0.0), L_KICKER, QA_LAZY_GUARD, { head: [0.0, -0.45, 0.05] }),
  2: merge(torso(0.55, 0.05), L_KICKER, QA_LAZY_GUARD),
  3: merge(torso(0, 0.15), L_WIDE, QA_CORE),
};
const S1 = QTT[1];
export const POSE_DASH = merge(torso(0, 0.7), L_DASH, QA_STREAM);
export const POSE_BRAKE = merge(torso(0.3, -0.15), L_BRAKE, QA_BALANCE);

/** an idle stroll: loose hips, shoulders back, arms barely swinging, head tilted */
export function qtLocomotion(phase: number, speed01: number): Pose {
  const base = locomotion(phase, speed01, 0, speed01 > 0.6 ? 0.6 : -0.15);
  const s = Math.sin(phase);
  if (speed01 > 0.6) return merge(base, QA_STREAM, { spine: [0.5, 0, 0], chest: [0.25, 0, 0], head: [-0.4, 0, 0] });
  return merge(base, {
    armR: [-s * 0.18 + 0.05, 0.05, -0.12], elbowR: [-0.25, 0, 0], armL: [s * 0.18 + 0.05, -0.05, 0.12], elbowL: [-0.25, 0, 0],
    spine: [-0.06, -s * 0.06, 0], chest: [-0.06, -s * 0.08, 0], head: [0.12, s * 0.04, 0.06], hips: [0, s * 0.18, s * 0.05],
  });
}

// ======================= BASE CHAIN: backfist → snap kick → spinning heel → flash kick =======================
add({
  id: 'lux_jab', name: 'Lười Quyền', vi: 'Đấm Ngược Tay Hờ Hững', style: 1, dur: 0.38, cancel: 0.2, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.7, 0.0), L_KICKER, QA_BF_PREP)], [0.1, merge(torso(-0.3, 0.1), L_LUNGE, QA_BACKFIST)], [0.38, S1]],
  hits: [{ t: 0.1, range: 3.0, arc: 70, dmg: 8, kb: 2.5, react: 'light', stop: 0.05, shake: 0.15, sfx: 'light', vfx: 'tap' }],
  motion: [[0, 0.1, 3]], approach: 1.9, rate: 26,
});
add({
  id: 'lux_snap', name: 'Quang Tiễn Cước', vi: 'Đá Thẳng Nhanh Như Chớp', style: 1, dur: 0.44, cancel: 0.24, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.5, 0.0), L_CHAMBER_R, QA_LAZY_GUARD)], [0.07, merge(torso(0.3, -0.2), L_SNAP_R, QA_BALANCE)], [0.26, merge(torso(0.3, -0.2), L_SNAP_R, QA_BALANCE)], [0.44, S1]],
  hits: [{ t: 0.08, range: 3.5, arc: 45, dmg: 10, kb: 3.5, react: 'light', stop: 0.06, shake: 0.2, sfx: 'heavy', vfx: 'kick', y: 1.2 }],
  motion: [[0, 0.08, 4]], approach: 2.3, rate: 30,
});
add({
  id: 'lux_heel', name: 'Hoàn Quang Toàn Cước', vi: 'Xoay Gót Kéo Vệt Sáng', style: 1, dur: 0.56, cancel: 0.32, martial: true, limbs: ['FL'],
  keys: [[0, merge(torso(-0.6, 0.0), L_KICKER, QA_BALANCE)], [0.16, merge(torso(1.0, -0.2, -0.3), L_HEEL_L, QA_BALANCE)], [0.56, S1]],
  hits: [{ t: 0.16, range: 3.8, arc: 120, dmg: 12, kb: 5, up: 1, react: 'heavy', stop: 0.09, shake: 0.35, sfx: 'heavy', vfx: 'heel', y: 1.4 }],
  spin: [0.02, 0.24, 1], approach: 2.3, rate: 26,
});
add({
  id: 'lux_flash', name: 'Thiểm Quang Cước', vi: 'Hóa Sáng Áp Sát · Cước Gia Tốc', style: 1, dur: 0.62, cancel: 0.4, finisher: true, martial: true, special: 'flash', limbs: ['FR'],
  keys: [[0, merge(torso(0, 0.6), L_DASH, QA_STREAM)], [0.14, merge(torso(0, 0.6), L_DASH, QA_STREAM)], [0.18, merge(torso(0.9, -0.1, 0.2), L_SIDE_R, QA_BALANCE)], [0.4, merge(torso(0.9, -0.1, 0.2), L_SIDE_R, QA_BALANCE)], [0.62, S1]],
  hits: [{ t: 0.19, range: 3.6, arc: 60, dmg: 15, kb: 9, up: 3, react: 'knock', stop: 0.13, shake: 0.6, sfx: 'huge', vfx: 'flashkick', y: 1.2 }],
  rate: 30,
});

// ======================= RUSH CHAIN: light dart → light blade → cross → flash kick =======================
add({
  id: 'lux_dart', name: 'Quang Tốc Xuyên', vi: 'Lao Xuyên Qua Như Tia Sáng', style: 1, dur: 0.5, cancel: 0.3, martial: true, special: 'dart',
  keys: [[0, POSE_DASH], [0.22, POSE_DASH], [0.3, POSE_BRAKE], [0.5, S1]],
  dash: [{ t0: 0.06, t1: 0.16, extra: 2.6, max: 12, dmg: 11, react: 'heavy', kb: 3 }], invuln: [0.04, 0.2], rate: 28,
});
add({
  id: 'lux_blade', name: 'Quang Kiếm', vi: 'Hội Tụ Ánh Sáng Thành Lưỡi Kiếm', style: 1, dur: 0.5, cancel: 0.3, special: 'blade',
  keys: [[0, merge(torso(0.9, 0.05), L_KICKER, QA_BLADE_WIND)], [0.14, merge(torso(-0.9, 0.2), L_LUNGE, QA_BLADE_CUT)], [0.5, S1]],
  hits: [{ t: 0.14, range: 4.4, arc: 130, dmg: 12, kb: 4, react: 'heavy', stop: 0.08, shake: 0.3, sfx: 'heavy', vfx: 'blade', fx: { roll: 0.05, a0: -115, a1: 105, r: 2.8, w: 0.8, col: 0xffd23a } }],
  approach: 2.6, rate: 26,
});
add({
  id: 'lux_bladex', name: 'Thập Tự Quang', vi: 'Hai Lưỡi Sáng Chém Chéo', style: 1, dur: 0.56, cancel: 0.36, special: 'blade',
  keys: [[0, merge(torso(0, -0.2), L_KICKER, QA_X_WIND)], [0.16, merge(torso(0, 0.35), L_LUNGE, QA_X_CUT)], [0.56, S1]],
  hits: [{ t: 0.16, range: 4.0, arc: 80, dmg: 13, kb: 5, up: 2, react: 'heavy', stop: 0.1, shake: 0.4, sfx: 'heavy', vfx: 'cross' }],
  approach: 2.4, rate: 26,
});

// ======================= SIDE CHAIN: orbit kick → scatter → flash kick =======================
add({
  id: 'lux_orbit', name: 'Quỹ Đạo Cước', vi: 'Vòng Quanh Đối Thủ · Đá Từ Sườn', style: 1, dur: 0.56, cancel: 0.34, martial: true, special: 'orbit', limbs: ['FR'],
  keys: [[0, POSE_DASH], [0.2, POSE_DASH], [0.24, merge(torso(0.6, -0.1), L_SNAP_R, QA_BALANCE)], [0.4, merge(torso(0.6, -0.1), L_SNAP_R, QA_BALANCE)], [0.56, S1]],
  hits: [{ t: 0.25, range: 3.6, arc: 70, dmg: 12, kb: 6, react: 'heavy', stop: 0.09, shake: 0.35, sfx: 'heavy', vfx: 'kick', y: 1.2 }],
  invuln: [0.04, 0.2], rate: 28,
});
add({
  id: 'lux_scatter', name: 'Tán Quang', vi: 'Bắn Tán Xạ Mảnh Sáng Cự Ly Gần', style: 1, dur: 0.54, cancel: 0.34, special: 'scatter',
  keys: [[0, merge(torso(0.3, 0.0), L_KICKER, QA_CORE)], [0.16, merge(torso(0, 0.1), L_LUNGE, QA_SCATTER)], [0.54, S1]],
  hits: [{ t: 0.16, range: 5.2, arc: 48, dmg: 13, kb: 6, react: 'heavy', stop: 0.08, shake: 0.35, sfx: 'heavy', vfx: 'scatter' }],
  motion: [[0.16, 0.3, -4]], rate: 24,
});

// ======================= CONTEXT =======================
add({
  id: 'lux_mirror', name: 'Khúc Xạ', vi: 'Bẻ Cong Ánh Sáng · Né Và Phản Đòn', style: 1, dur: 0.6, cancel: 0.42, special: 'refract',
  keys: [[0, merge(torso(-0.4, -0.2), L_KICKER, QA_PRISM)], [0.36, merge(torso(-0.4, -0.2), L_KICKER, QA_PRISM)], [0.6, S1]],
  rate: 24,
});
add({
  id: 'lux_refract', name: 'Phản Quang Cước', vi: 'Hiện Sau Lưng · Đá Gáy', style: 1, dur: 0.56, cancel: 0.36, martial: true, invuln: [0, 0.26], limbs: ['FL'],
  keys: [[0, merge(torso(-0.6, 0.0), L_KICKER, QA_BALANCE)], [0.12, merge(torso(1.0, -0.2, -0.3), L_HEEL_L, QA_BALANCE)], [0.56, S1]],
  hits: [{ t: 0.12, range: 3.6, arc: 100, dmg: 16, kb: 8, up: 3, react: 'knock', stop: 0.13, shake: 0.55, sfx: 'huge', vfx: 'flashkick', y: 1.4 }],
  spin: [0.0, 0.18, 1], rate: 28,
});
add({
  id: 'lux_brake', name: 'Phanh Quang', vi: 'Phanh Gấp · Gối Bật Lên', style: 1, dur: 0.56, cancel: 0.36, martial: true, special: 'brake', limbs: ['FR'],
  keys: [[0, POSE_BRAKE], [0.14, POSE_BRAKE], [0.2, merge(torso(0, -0.35), L_KNEE_R, QA_BALANCE)], [0.56, S1]],
  hits: [{ t: 0.2, range: 3.4, arc: 70, dmg: 13, kb: 2, up: 12, react: 'launch', stop: 0.1, shake: 0.45, sfx: 'heavy', vfx: 'knee', y: 1.3 }],
  motion: [[0, 0.16, 6]], hop: [0.18, 0.4, 0.4], rate: 26,
});
add({
  id: 'lux_counter', name: 'Quang Ảnh Phản Kích', vi: 'Né Hoàn Hảo · Đá Từ Sau Lưng', style: 1, dur: 0.7, cancel: 0.46, special: 'counter', invuln: [0, 0.45], cine: true, shot: 'utsusemi', martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.9, 0), L_CHAMBER_R, QA_BALANCE)], [0.16, merge(torso(0.9, -0.1, 0.2), L_SIDE_R, QA_BALANCE)], [0.7, S1]],
  hits: [{ t: 0.17, range: 3.6, arc: 90, dmg: 18, kb: 9, up: 4, react: 'knock', stop: 0.15, shake: 0.6, sfx: 'huge', vfx: 'flashkick', y: 1.2 }],
  rate: 26,
});
add({
  id: 'lux_yata', name: 'Thiên Quang Cước', vi: 'Nén Ánh Sáng Vào Chân · Sóng Xung Kích', style: 3, dur: 0.92, cancel: 0.64, armor: true, special: 'yata', cine: true, shot: 'lux_yata', martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.8, 0.1), L_CHAMBER_R, QA_BALANCE)], [0.34, merge(torso(0.9, 0.05), L_CHAMBER_R, QA_BALANCE)], [0.38, merge(torso(0.9, -0.2, 0.25), L_SIDE_R, QA_BALANCE)], [0.7, merge(torso(0.9, -0.2, 0.25), L_SIDE_R, QA_BALANCE)], [0.92, S1]],
  hits: [{ t: 0.38, range: 9.5, arc: 18, dmg: 26, kb: 11, up: 3, react: 'knock', stop: 0.18, shake: 1.0, sfx: 'huge', vfx: 'yata', y: 1.2 }],
  flash: 0.38, rate: 30,
});

// ======================= AIR =======================
add({
  id: 'lux_air1', name: 'Không Quang Cước', vi: 'Đá Trên Không', style: 1, dur: 0.4, cancel: 0.24, air: true, hover: true, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.4, 0.1), L_TUCK, QA_BALANCE)], [0.1, merge(torso(0.4, -0.1), L_SNAP_R, QA_BALANCE)], [0.4, merge(S1, L_AIR)]],
  hits: [{ t: 0.1, range: 3.4, arc: 60, dmg: 9, kb: 3, react: 'heavy', stop: 0.07, shake: 0.25, sfx: 'heavy', vfx: 'kick' }],
});
add({
  id: 'lux_air2', name: 'Song Quang Cước', vi: 'Hai Cú Đá Liên Tiếp Trên Không', style: 1, dur: 0.48, cancel: 0.3, air: true, hover: true, martial: true, limbs: ['FL'],
  keys: [[0, merge(torso(-0.5, 0.1), L_TUCK, QA_BALANCE)], [0.1, merge(torso(1.0, -0.2, -0.3), L_HEEL_L, QA_BALANCE)], [0.2, merge(torso(0.4, -0.1), L_SNAP_R, QA_BALANCE)], [0.48, merge(S1, L_AIR)]],
  hits: [{ t: 0.1, range: 3.4, arc: 90, dmg: 6, kb: 2, react: 'light', stop: 0.05, shake: 0.2, sfx: 'light', vfx: 'heel' }, { t: 0.21, range: 3.4, arc: 60, dmg: 8, kb: 4, react: 'heavy', stop: 0.08, shake: 0.3, sfx: 'heavy', vfx: 'kick' }],
});
add({
  id: 'lux_meteor', name: 'Lưu Tinh Cước', vi: 'Lao Xuống Chéo Như Sao Băng', style: 1, dur: 0.76, cancel: 0.5, air: true, special: 'dive', finisher: true, big: true, martial: true, vy: [0.12, -30], limbs: ['FR'],
  keys: [[0, merge(torso(0, -0.2), L_TUCK, QA_BALANCE)], [0.12, merge(torso(0, 0.4), L_DIVE_KICK, QA_STREAM)], [0.46, POSE_BRAKE], [0.76, S1]],
});

// ======================= SKILLS (K) — cost Photon =======================
add({
  id: 'lux_beam', name: 'Quang Tuyến', vi: 'Ba Tia Laser Từ Đầu Ngón Tay', style: 1, dur: 0.74, cancel: 0.5, skill: true, cd: 3, special: 'beam',
  keys: [[0, merge(torso(0.4, 0.0), L_KICKER, QA_POINT)], [0.62, merge(torso(0.4, 0.0), L_KICKER, QA_POINT)], [0.74, S1]],
  rate: 22,
});
add({
  id: 'lux_marker', name: 'Quang Ấn', vi: 'Ném Lăng Kính Đánh Dấu Hai Bên Sườn', style: 1, dur: 0.5, cancel: 0.3, skill: true, cd: 2.5, special: 'marker',
  keys: [[0, merge(torso(0.6, 0.0), L_KICKER, QA_BLADE_WIND)], [0.14, merge(torso(-0.6, 0.1), L_KICKER, QA_SCATTER)], [0.5, S1]],
  rate: 24,
});
add({
  id: 'lux_rain', name: 'Quang Vũ', vi: 'Lùi Lại · Mưa Đạn Sáng Phủ Khu Vực', style: 1, dur: 0.9, cancel: 0.6, skill: true, cd: 6, special: 'rain',
  keys: [[0, merge(torso(0, -0.3), L_KICKER, QA_SKY)], [0.2, merge(torso(0, -0.2), L_WIDE, QA_SKY)], [0.9, S1]],
  motion: [[0, 0.2, -12]], hop: [0, 0.3, 0.8], rate: 22,
});
add({
  id: 'lux_prism', name: 'Lăng Kính Liên Hoàn', vi: 'Dịch Chuyển Giữa Các Quang Ấn · Đánh Đa Hướng', style: 1, dur: 1.0, cancel: 0.78, skill: true, cd: 7, special: 'prism', invuln: [0, 0.85],
  keys: [[0, POSE_DASH], [0.82, POSE_DASH], [0.86, merge(torso(0.9, -0.1, 0.2), L_SIDE_R, QA_BALANCE)], [1.0, S1]],
  rate: 30,
});
add({
  id: 'lux_clones', name: 'Quang Ảnh Phân Thân', vi: 'Ba Phân Thân Quang Học Đá Từ Ba Hướng', style: 1, dur: 0.86, cancel: 0.6, skill: true, cd: 8, air: true, hover: true, special: 'clones',
  keys: [[0, merge(torso(0, 0.0), L_AIR, QA_SNAP)], [0.2, merge(torso(0, 0.0), L_AIR, QA_PRISM)], [0.86, merge(S1, L_AIR)]],
});
add({
  id: 'lux_nova', name: 'Hằng Tinh Quang Bạo', vi: 'Hội Tụ Lõi Sáng · Nổ Hằng Tinh', style: 3, dur: 1.4, cancel: 1.1, skill: true, cd: 11, armor: true, special: 'nova',
  keys: [[0, merge(torso(0, 0.1), L_WIDE, QA_CORE)], [0.7, merge(torso(0, 0.05), L_WIDE, QA_CORE)], [0.8, merge(torso(-0.4, 0.2), L_LUNGE, QA_POINT)], [1.4, S1]],
  flash: 0.8, rate: 18,
});

export const QT_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['lux_jab', 'lux_snap', 'lux_heel', 'lux_flash'],
  rush: ['lux_dart', 'lux_blade', 'lux_bladex', 'lux_flash'],
  side: ['lux_orbit', 'lux_scatter', 'lux_flash', 'lux_flash'],
  air: ['lux_air1', 'lux_air2', 'lux_meteor', 'lux_meteor'],
};
export const QT_HUD_SKILLS = [
  { id: 'lux_beam', key: 'K' }, { id: 'lux_marker', key: '→K' }, { id: 'lux_rain', key: '←K' }, { id: 'lux_prism', key: 'Lướt+K' }, { id: 'lux_clones', key: 'Không+K' }, { id: 'lux_nova', key: 'Giữ K' },
];
export const QT_COST: Record<string, number> = { lux_beam: 15, lux_marker: 10, lux_rain: 25, lux_prism: 30, lux_clones: 30, lux_nova: 45 };
export const QT_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Chuỗi cơ bản (J liên tục)', items: QT_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Chuỗi quang tốc (giữ → + J)', items: QT_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Chuỗi quỹ đạo (giữ ↔ + J)', items: QT_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên không (J khi đang nhảy)', items: QT_CHAINS.air.slice(0, 3).map((id, i) => ({ input: `Air J ×${i + 1}`, id })) },
  { group: 'Ngữ cảnh', items: [
    { input: '← J (lùi + J)', id: 'lux_mirror' },
    { input: 'Khúc Xạ trúng đòn', id: 'lux_refract' },
    { input: 'Shift → J / chạy + J', id: 'lux_brake' },
    { input: 'Né hoàn hảo → J', id: 'lux_counter' },
    { input: 'Giữ J rồi thả', id: 'lux_yata' },
  ] },
  { group: 'Tuyệt kỹ (K) — tốn Quang Năng', items: QT_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
