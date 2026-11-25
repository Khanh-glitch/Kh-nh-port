import { add, type MoveDef } from './moves';
import { merge, torso, L_STAND, L_AIR, L_TUCK, L_CROUCH } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  HANCOQUE — Nữ Vương Hóa Thạch. Motion language: *poise*. Weight rides on the toes, the spine stays tall,
//  the chin stays up. Kicks are drawn like calligraphy — a chamber, a long line, a held finish — and every
//  big technique ends in a pose, because being looked at *is* the weapon.
// ============================================================================================

const L_POSE: Pose = { thighL: [-0.12, 0, 0.1], kneeL: [0.12, 0, 0], footL: [-0.05, 0, -0.1], thighR: [-0.34, 0, -0.34], kneeR: [0.3, 0, 0], footR: [-0.1, 0, 0.3], P: [0, -0.02, 0] };
const L_POISE: Pose = { thighL: [-0.42, 0.05, 0.12], kneeL: [0.62, 0, 0], footL: [-0.22, 0, -0.1], thighR: [0.26, -0.05, -0.2], kneeR: [0.32, 0, 0], footR: [-0.5, 0, 0.14], P: [0, -0.07, 0.03] };
const L_POISE_R: Pose = { thighR: [-0.42, -0.05, -0.12], kneeR: [0.62, 0, 0], footR: [-0.22, 0, 0.1], thighL: [0.26, 0.05, 0.2], kneeL: [0.32, 0, 0], footL: [-0.5, 0, -0.14], P: [0, -0.07, 0.03] };
const L_CHAMBER: Pose = { thighR: [-1.55, -0.05, -0.15], kneeR: [1.95, 0, 0], footR: [0.5, 0, 0], thighL: [-0.1, 0.05, 0.12], kneeL: [0.28, 0, 0], footL: [-0.1, 0, 0], P: [0, -0.03, 0] };
const L_FRONT: Pose = { thighR: [-1.78, -0.05, -0.1], kneeR: [0.12, 0, 0], footR: [0.7, 0, 0], thighL: [-0.1, 0.05, 0.12], kneeL: [0.25, 0, 0], footL: [-0.1, 0, 0], P: [0, -0.02, 0] };
const L_ROUND: Pose = { thighR: [-1.45, -0.55, -0.8], kneeR: [0.18, 0, 0], footR: [0.55, 0, 0], thighL: [-0.3, 0.05, 0.14], kneeL: [0.5, 0, 0], footL: [-0.15, 0, 0], P: [0, -0.05, 0] };
const L_AXE_UP: Pose = { thighR: [-2.7, 0, -0.08], kneeR: [0.1, 0, 0], footR: [0.4, 0, 0], thighL: [-0.05, 0.05, 0.1], kneeL: [0.15, 0, 0], footL: [-0.05, 0, 0], P: [0, 0.02, 0] };
const L_AXE_DN: Pose = { thighR: [-0.6, 0, -0.1], kneeR: [0.1, 0, 0], footR: [0.9, 0, 0], thighL: [-0.7, 0.05, 0.14], kneeL: [1.2, 0, 0], footL: [-0.4, 0, 0], P: [0, -0.3, 0.06] };
const L_SPLIT: Pose = { thighR: [-0.45, 0, -1.65], kneeR: [0.12, 0, 0], footR: [0.4, 0, 0], thighL: [-0.1, 0, 0.1], kneeL: [0.2, 0, 0], footL: [-0.05, 0, 0], P: [0, -0.02, 0] };
const L_SWEEP: Pose = { thighR: [-0.95, -0.1, -0.95], kneeR: [0.2, 0, 0], footR: [0.4, 0, 0], thighL: [-1.1, 0.05, 0.25], kneeL: [1.65, 0, 0], footL: [-0.7, 0, 0], P: [0, -0.42, 0] };
const L_PASSE: Pose = { thighR: [-1.15, -0.5, -0.4], kneeR: [1.95, 0, 0], footR: [0.4, 0, 0], thighL: [-0.05, 0, 0.06], kneeL: [0.08, 0, 0], footL: [-0.02, 0, 0], P: [0, 0.0, 0] };
const L_BICYCLE: Pose = { thighR: [-2.2, 0, -0.1], kneeR: [0.2, 0, 0], footR: [0.5, 0, 0], thighL: [-0.4, 0, 0.1], kneeL: [1.3, 0, 0], footL: [-0.3, 0, 0], P: [0, 0.1, 0] };
const L_DASHK: Pose = { thighR: [-1.55, 0, -0.1], kneeR: [0.1, 0, 0], footR: [0.8, 0, 0], thighL: [0.55, 0, 0.14], kneeL: [0.9, 0, 0], footL: [-0.6, 0, 0], P: [0, 0.05, 0.04] };
const L_REAR: Pose = { thighL: [-0.6, 0, 0.12], kneeL: [0.9, 0, 0], footL: [-0.3, 0, 0], thighR: [0.4, 0, -0.14], kneeR: [0.6, 0, 0], footR: [-0.4, 0, 0], P: [0, -0.12, 0] };

const A_HIP: Pose = { armR: [0.15, 0.25, -0.72], elbowR: [-1.65, 0, 0], handR: [0.1, 0, 0], armL: [-0.55, -0.4, 0.5], elbowL: [-1.5, 0, 0], handL: [0.2, 0, 0] };
const A_GRACE: Pose = { armR: [-0.35, 0.3, -0.6], elbowR: [-0.8, 0, 0], handR: [0.3, 0, 0], armL: [-0.7, -0.35, 0.55], elbowL: [-1.4, 0, 0], handL: [0.3, 0, 0] };
const A_BAL: Pose = { armR: [-0.3, 0, -1.2], elbowR: [-0.15, 0, 0], handR: [0.4, 0, 0], armL: [-0.3, 0, 1.2], elbowL: [-0.15, 0, 0], handL: [0.4, 0, 0] };
const A_KISS: Pose = { armR: [-1.65, 0.5, -0.1], elbowR: [-2.1, 0, 0], handR: [0.2, 0, 0], armL: [-0.4, -0.3, 0.5], elbowL: [-1.3, 0, 0] };
const A_BLOW: Pose = { armR: [-1.5, 0.15, -0.15], elbowR: [-0.2, 0, 0], handR: [-0.4, 0, 0], armL: [-0.4, -0.3, 0.5], elbowL: [-1.3, 0, 0] };
const A_GAZE: Pose = { armR: [-2.0, 0.75, -0.25], elbowR: [-2.1, 0, 0], handR: [0.3, 0, 0], armL: [0.15, -0.2, 0.9], elbowL: [-1.4, 0, 0] };
const A_WING: Pose = { armR: [-2.5, 0, -1.15], elbowR: [-0.2, 0, 0], handR: [0.3, 0, 0], armL: [-2.5, 0, 1.15], elbowL: [-0.2, 0, 0], handL: [0.3, 0, 0] };
const A_REGAL: Pose = { armR: [-0.1, 0, -1.55], elbowR: [-0.1, 0, 0], handR: [0.4, 0, 0], armL: [-0.1, 0, 1.55], elbowL: [-0.1, 0, 0], handL: [0.4, 0, 0] };
const A_HEART: Pose = { armR: [-2.3, 0.7, -0.3], elbowR: [-1.0, 0, 0], handR: [0, 0, 0.5], armL: [-2.3, -0.7, 0.3], elbowL: [-1.0, 0, 0], handL: [0, 0, -0.5] };
const A_SPIN: Pose = { armR: [-0.4, 0, -1.0], elbowR: [-0.5, 0, 0], handR: [0.3, 0, 0], armL: [-0.4, 0, 1.0], elbowL: [-0.5, 0, 0], handL: [0.3, 0, 0] };
const A_TUCK: Pose = { armR: [-0.9, 0.5, -0.2], elbowR: [-1.7, 0, 0], handR: [0.2, 0, 0], armL: [-0.9, -0.5, 0.2], elbowL: [-1.7, 0, 0], handL: [0.2, 0, 0] };

export const HST: Record<number, Pose> = {
  0: merge(torso(0.25, -0.05), L_POSE, A_HIP, { head: [-0.12, 0, 0.12] }),
  1: merge(torso(-0.2, 0.02), L_POISE, A_GRACE, { head: [-0.12, 0, 0.06] }),
  2: merge(torso(-0.25, 0.04), L_POISE, A_GRACE, { head: [-0.12, 0, 0.06] }),
  3: merge(torso(0.0, 0.05), L_POISE_R, A_BAL, { head: [-0.14, 0, 0] }),
};
const H1 = HST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Catwalk: feet land on one line, hips swing wide, chest lifted, the head hardly moves — a queen crossing a room. */
export function hancockLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.42 + speed01 * 0.5, lean = 0.02 + speed01 * 0.38;
  pj('hips', 0.04 * speed01, s * (0.2 - speed01 * 0.08), s * 0.1 * (1 - speed01 * 0.5));
  pj('spine', lean * 0.5, -s * 0.2, -s * 0.07); pj('chest', lean * 0.45 - 0.05, -s * 0.22, 0);
  pj('neck', -lean * 0.3 - 0.06, s * 0.05, 0); pj('head', -lean * 0.4 - 0.05, s * 0.05, 0);
  pj('thighL', -s * amp, 0, 0.02 - Math.max(0, s) * 0.12); pj('kneeL', 0.14 + Math.max(0, c) * (0.55 + speed01 * 1.2), 0, 0); pj('footL', -0.1 + s * 0.3, 0, 0);
  pj('thighR', s * amp, 0, -0.02 + Math.max(0, -s) * 0.12); pj('kneeR', 0.14 + Math.max(0, -c) * (0.55 + speed01 * 1.2), 0, 0); pj('footR', -0.1 - s * 0.3, 0, 0);
  pj('armL', -0.3 + s * (0.3 + speed01 * 0.5), -0.1, 0.35); pj('elbowL', -0.8 - Math.max(0, -s) * 0.5, 0, 0); pj('handL', 0.3, 0, 0);
  pj('armR', 0.1, 0.25, -0.72); pj('elbowR', -1.65, 0, 0); pj('handR', 0.1, 0, 0);
  pj('P', 0, -0.03 - speed01 * 0.07 + Math.abs(c) * 0.04, 0);
  return { ...(OUT as Pose) };
}
export const HU_POSES = { REGAL: A_REGAL, HEART: A_HEART, WING: A_WING, BAL: A_BAL, KISS: A_KISS, BLOW: A_BLOW, FRONT: L_FRONT, ROUND: L_ROUND, POISE: L_POISE };
export const HANCOCK_CHARGE: Pose = merge(torso(0.2, -0.1), L_POISE, A_HEART, { head: [-0.2, 0, 0] });
export const HANCOCK_PROUD: Pose = merge(torso(0.5, -0.2), L_POSE, { armR: [0.2, 0.2, -0.75], elbowR: [-1.6, 0, 0], handR: [0.1, 0, 0], armL: [-2.0, -0.6, 0.3], elbowL: [-2.1, 0, 0], handL: [0.2, 0, 0] }, { head: [-0.32, -0.3, 0.2] });

const PINK = 0xff5fb0, ROSE = 0xffb0d8, GOLD = 0xffd86a;
void PINK; void ROSE; void GOLD;

interface KickOpts {
  id: string; name: string; vi: string; style: 1 | 2 | 3; dur: number; cancel: number; t: number;
  pre: Pose; hit: Pose; limb?: 'FR' | 'FL'; range?: number; arc?: number; dmg: number; kb: number; up?: number; react?: 'light' | 'heavy' | 'knock' | 'launch' | 'spin' | 'slam';
  vfx?: string; sfx?: 'light' | 'heavy' | 'huge'; stop?: number; shake?: number; spin?: [number, number, number]; speed?: number; extra?: Partial<MoveDef>; radial?: boolean;
}
function kick(o: KickOpts): MoveDef {
  return {
    id: o.id, name: o.name, vi: o.vi, style: o.style, dur: o.dur, cancel: o.cancel, martial: true, limbs: [o.limb ?? 'FR'],
    keys: [[0, o.pre], [o.t, o.hit], [o.t + 0.14, o.hit], [o.dur, H1]],
    spin: o.spin, motion: [[0.02, o.t, o.speed ?? 5]], approach: 1.9, rate: 24,
    hits: [{ t: o.t, range: o.range ?? 3.0, arc: o.arc ?? 80, dmg: o.dmg, kb: o.kb, up: o.up, react: o.react ?? 'light', stop: o.stop ?? 0.05, shake: o.shake, sfx: o.sfx, vfx: o.vfx ?? 'kick', radial: o.radial }],
    ...o.extra,
  };
}

// ======================= BASE CHAIN (J): Cước Pháp Vương Hậu =======================
add(kick({ id: 'nv_c1', name: 'Cước Chạm Đầu', vi: 'Đá thẳng chân trước, mũi giày gold chạm cằm', style: 1, dur: 0.4, cancel: 0.2, t: 0.1,
  pre: merge(torso(0.3, -0.05), L_CHAMBER, A_BAL), hit: merge(torso(-0.4, -0.1), L_FRONT, A_BAL), dmg: 6, kb: 2.6, speed: 5.4 }));
add(kick({ id: 'nv_c2', name: 'Cước Vòng Cung', vi: 'Đá vòng, đường chân kéo một cung hồng', style: 1, dur: 0.46, cancel: 0.24, t: 0.14, range: 3.2, arc: 105,
  pre: merge(torso(1.0, 0.0), L_CHAMBER, A_BAL), hit: merge(torso(-1.1, 0.1), L_ROUND, A_BAL), dmg: 7, kb: 3.4, react: 'heavy', sfx: 'heavy', limb: 'FR', spin: [0.04, 0.18, -0.35] }));
add(kick({ id: 'nv_c3', name: 'Cước Búa Gót', vi: 'Nhấc chân cao rồi bổ gót xuống — ép đối thủ quỳ', style: 2, dur: 0.56, cancel: 0.32, t: 0.24, range: 2.9, arc: 70,
  pre: merge(torso(0, -0.2), L_AXE_UP, A_BAL), hit: merge(torso(0, 0.5), L_AXE_DN, A_BAL), dmg: 10, kb: 3.0, up: -3, react: 'slam', sfx: 'heavy', shake: 0.3, vfx: 'axe', speed: 3.4 }));
add({
  id: 'nv_c4', name: 'Cước Tâm Hình', vi: 'Xoay hai vòng — chân vẽ đường cong năng lượng hình trái tim', style: 3, dur: 0.86, cancel: 0.56, finisher: true, martial: true, special: 'heartspin', limbs: ['FR'],
  keys: [[0, merge(torso(1.0, 0.0), L_CHAMBER, A_SPIN)], [0.22, merge(torso(-1.0, 0.0), L_ROUND, A_SPIN)], [0.5, merge(torso(1.0, 0.1), L_ROUND, A_SPIN)], [0.86, H1]],
  spin: [0.04, 0.54, -2], motion: [[0.04, 0.5, 3.4]], approach: 1.6, rate: 24,
  hits: [
    { t: 0.22, range: 3.3, arc: 180, radial: true, dmg: 7, kb: 1.6, react: 'light', stop: 0.04, vfx: 'kick' },
    { t: 0.5, range: 3.6, arc: 180, radial: true, dmg: 12, kb: 6, up: 3, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'huge', vfx: 'heart' },
  ],
  flash: 0.5, ring: 0.5,
});

// ======================= RUSH CHAIN (→J): Phi Cước =======================
add({
  id: 'nv_r1', name: 'Phi Cước Phượng Vũ', vi: 'Lao thẳng như mũi tên, bay đá ngực', style: 1, dur: 0.5, cancel: 0.3, martial: true, limbs: ['FR'], armor: true,
  keys: [[0, merge(torso(0.2, 0.5), L_REAR, A_BAL)], [0.18, merge(torso(0.1, 0.6), L_DASHK, A_BAL)], [0.5, H1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 1.0, max: 8.5, dmg: 9, react: 'knock', kb: 4.6, up: 1 }], rate: 24,
});
add(kick({ id: 'nv_r2', name: 'Cước Quét Hoa', vi: 'Rạp người quét gót ngang mắt cá — bẻ thăng bằng', style: 2, dur: 0.56, cancel: 0.32, t: 0.16, range: 3.2, arc: 150,
  pre: merge(torso(0.6, 0.4), L_SWEEP, A_BAL), hit: merge(torso(-0.9, 0.4), L_SWEEP, A_BAL), dmg: 8, kb: 2.5, up: 6, react: 'launch', sfx: 'heavy', vfx: 'sweep', spin: [0.04, 0.22, -1], speed: 4.6 }));
add(kick({ id: 'nv_r3', name: 'Cước Lưỡng Phụng', vi: 'Nhảy xoay đá hai chân — hất tung rồi chặn đứng', style: 3, dur: 0.7, cancel: 0.44, t: 0.22, range: 3.2, arc: 110, limb: 'FR',
  pre: merge(torso(0, 0.1), L_TUCK, A_TUCK), hit: merge(torso(-0.3, -0.4), L_BICYCLE, A_BAL), dmg: 13, kb: 5, up: 8, react: 'launch', sfx: 'huge', shake: 0.5, vfx: 'rise',
  extra: { hop: [0.06, 0.4, 0.9] } }));

// ======================= SIDE CHAIN (↔J): Vũ Điệu Vây Hãm =======================
add(kick({ id: 'nv_s1', name: 'Bước Xoay Một', vi: 'Xoay trên mũi chân, đá gót ngang', style: 1, dur: 0.46, cancel: 0.24, t: 0.15, range: 3.1, arc: 140,
  pre: merge(torso(1.0, 0.0), L_PASSE, A_SPIN), hit: merge(torso(-1.0, 0.0), L_ROUND, A_SPIN), dmg: 6, kb: 2.2, spin: [0.03, 0.2, -1], speed: 3 }));
add(kick({ id: 'nv_s2', name: 'Cước Xẻ Ngang', vi: 'Xẻ chân ngang tầm đầu — quét cả nửa vòng', style: 2, dur: 0.5, cancel: 0.28, t: 0.16, range: 3.4, arc: 180, radial: true,
  pre: merge(torso(0.3, -0.1), L_PASSE, A_WING), hit: merge(torso(0, -0.2), L_SPLIT, A_WING), dmg: 8, kb: 3.4, react: 'heavy', sfx: 'heavy', vfx: 'split', speed: 3 }));
add(kick({ id: 'nv_s3', name: 'Bước Xoay Kết', vi: 'Xoay trọn vòng, mũi gold quét cằm', style: 3, dur: 0.6, cancel: 0.36, t: 0.2, range: 3.3, arc: 150,
  pre: merge(torso(1.0, 0.0), L_PASSE, A_SPIN), hit: merge(torso(-1.0, 0.1), L_FRONT, A_SPIN), dmg: 11, kb: 5, up: 4, react: 'knock', sfx: 'heavy', vfx: 'kick', spin: [0.03, 0.26, -1.5], speed: 3.4 }));

// ======================= AIR =======================
add({
  id: 'nv_air1', name: 'Cước Kéo Cắt', vi: 'Hai cú đá chéo trên không như đôi kéo', style: 2, dur: 0.5, cancel: 0.3, air: true, hover: true, martial: true, limbs: ['FR', 'FL'],
  keys: [[0, merge(torso(0.5, 0), L_CHAMBER, A_BAL)], [0.12, merge(torso(-0.6, 0.2), L_ROUND, A_BAL)], [0.26, merge(torso(0.6, 0.2), { ...L_ROUND, thighL: L_ROUND.thighR, kneeL: L_ROUND.kneeR, thighR: L_AIR.thighR, kneeR: L_AIR.kneeR }, A_BAL)], [0.5, merge(H1, L_AIR)]],
  hits: [
    { t: 0.12, range: 3.0, arc: 110, dmg: 5, kb: 1, up: 2, react: 'light', stop: 0.04, vfx: 'kick' },
    { t: 0.26, range: 3.0, arc: 110, dmg: 7, kb: 3, up: -2, react: 'heavy', sfx: 'heavy', vfx: 'kick' },
  ], rate: 24, approach: 1.9, reach: 14,
});
add({
  id: 'nv_air2', name: 'Hôn Gió Rơi', vi: 'Thổi nụ hôn chéo xuống từ trên cao', style: 2, dur: 0.62, cancel: 0.42, air: true, hover: true, skill: true, cd: 5, martial: true, special: 'airkiss',
  keys: [[0, merge(torso(0, -0.1), L_TUCK, A_KISS)], [0.2, merge(torso(0, 0.1), L_AIR, A_BLOW)], [0.62, merge(H1, L_AIR)]], rate: 22,
});

// ======================= DEFENCE: Kiêu Hãnh =======================
add({
  id: 'nv_pose', name: 'Kiêu Hãnh', vi: 'Đứng thẳng, ngẩng cằm — đòn đánh vào dáng đứng này bị bỏ qua và kẻ ra đòn bị mê hoặc', style: 1, dur: 0.72, cancel: 0.54, martial: true, special: 'pose', dodgeCancel: 0.4,
  keys: [[0, HANCOCK_PROUD], [0.45, HANCOCK_PROUD], [0.72, H1]], rate: 20,
});
add(kick({ id: 'nv_phan', name: 'Cước Hồi Mã', vi: 'Đá ngược dội lại kẻ vừa bị mê hoặc', style: 3, dur: 0.6, cancel: 0.38, t: 0.14, range: 3.6, arc: 120,
  pre: merge(torso(0.8, 0.1), L_CHAMBER, A_BAL), hit: merge(torso(-1.0, 0.3), L_FRONT, A_BAL), dmg: 16, kb: 7.5, up: 3, react: 'knock', sfx: 'huge', shake: 0.6, vfx: 'heart', speed: 8,
  extra: { armor: true, finisher: true, cine: true, shot: 'nv_phan', flash: 0.14 } }));
add(kick({ id: 'nv_vo', name: 'Cước Vỡ Tượng', vi: 'Một cú đá tuyệt đẹp phá nát mọi thứ đã hóa đá', style: 3, dur: 0.82, cancel: 0.56, t: 0.32, range: 3.8, arc: 100,
  pre: merge(torso(0, -0.3), L_AXE_UP, A_REGAL), hit: merge(torso(0, 0.6), L_FRONT, A_BAL), dmg: 13, kb: 6, up: 4, react: 'knock', sfx: 'huge', shake: 0.7, vfx: 'shatter', speed: 7, stop: 0.12,
  extra: { finisher: true, armor: true, special: 'shatterkick', flash: 0.32, ring: 0.32 } }));

// ======================= SKILLS (K) =======================
add({
  id: 'nv_kiss', name: 'Nụ Hôn Hóa Đá', vi: 'Một nụ hôn hình trái tim bay chậm — trúng là đá lan ra từ chỗ chạm. Nhảy qua hoặc né ngang', style: 2, dur: 0.62, cancel: 0.4, skill: true, cd: 3.2, martial: true, special: 'kiss', limbs: [],
  keys: [[0, merge(torso(0.3, -0.05), L_POISE, A_KISS)], [0.18, merge(torso(-0.3, 0.05), L_POISE, A_BLOW)], [0.62, H1]], rate: 22,
});
add({
  id: 'nv_gaze', name: 'Ánh Nhìn Mê Hoặc', vi: 'Mắt rực hồng báo trước — tia nhìn thẳng, kẻ nhìn trúng bị Mê Mẩn. Né ngang hoặc nhảy', style: 3, dur: 1.1, cancel: 0.8, skill: true, cd: 8, martial: true, special: 'gaze', limbs: [],
  keys: [[0, merge(torso(0.2, -0.1), L_POISE, A_GAZE, { head: [-0.1, 0, 0.12] })], [0.45, merge(torso(0, -0.1), L_POISE, A_GAZE, { head: [-0.05, 0, 0] })], [0.6, merge(torso(0, 0), L_POISE, A_BLOW)], [1.1, H1]], rate: 20,
});
add({
  id: 'nv_zone', name: 'Vương Giới Mị Lực', vi: 'Trải một vòng trái tim: ai ở trong sẽ chậm lại và đá bắt đầu nhú. Vỡ khi bị đánh nặng', style: 3, dur: 1.0, cancel: 0.66, skill: true, cd: 14, martial: true, armor: true, special: 'zone', limbs: [],
  keys: [[0, merge(torso(0, -0.1), L_POISE, A_HEART)], [0.35, merge(torso(0, -0.2), L_POISE, A_REGAL)], [0.6, merge(torso(0, -0.2), L_POISE, A_REGAL)], [1.0, H1]], rate: 20, flash: 0.35, ring: 0.35,
});
add({
  id: 'nv_dance', name: 'Vũ Cước Liên Hoàn', vi: 'Lướt xuyên qua, tặng năm cú đá như một điệu nhảy', style: 3, dur: 0.9, cancel: 0.6, skill: true, cd: 7, martial: true, special: 'dance', invuln: [0.03, 0.16], limbs: ['FR', 'FL'],
  keys: [[0, merge(torso(0.5, 0.4), L_REAR, A_BAL)], [0.16, merge(torso(-0.5, 0.2), L_ROUND, A_SPIN)], [0.32, merge(torso(0.6, 0.2), L_FRONT, A_SPIN)], [0.5, merge(torso(-0.7, 0.2), L_ROUND, A_SPIN)], [0.68, merge(torso(0.5, 0.1), L_AXE_DN, A_SPIN)], [0.9, H1]],
  motion: [[0.02, 0.2, 14], [0.2, 0.7, 4]], approach: 2.0, reach: 14, rate: 26,
  hits: [
    { t: 0.16, range: 3.1, arc: 120, dmg: 4, kb: 0.8, react: 'light', stop: 0.03, vfx: 'kick' },
    { t: 0.32, range: 3.1, arc: 120, dmg: 4, kb: 0.8, react: 'light', stop: 0.03, vfx: 'kick' },
    { t: 0.5, range: 3.2, arc: 130, dmg: 5, kb: 1.2, react: 'light', stop: 0.03, vfx: 'kick' },
    { t: 0.68, range: 3.2, arc: 120, dmg: 9, kb: 4, up: 3, react: 'knock', sfx: 'heavy', stop: 0.07, vfx: 'heart' },
  ],
});
add({
  id: 'nv_fan', name: 'Hoa Tâm Trận', vi: 'Giữ để tụ — bảy làn sóng trái tim tỏa hình quạt, mỗi làn gieo đá một phần', style: 3, dur: 1.4, cancel: 1.0, skill: true, cd: 14, martial: true, armor: true, special: 'fan', cine: true, shot: 'nv_fan', limbs: [],
  keys: [[0, HANCOCK_CHARGE], [0.5, HANCOCK_CHARGE], [0.64, merge(torso(0, 0.1), L_POISE, A_WING)], [1.4, H1]], rate: 22, flash: 0.64, slowmo: [0.64, 0.4, 0.35],
});
export const NV_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['nv_c1', 'nv_c2', 'nv_c3', 'nv_c4'],
  rush: ['nv_r1', 'nv_r2', 'nv_r3', 'nv_r3'],
  side: ['nv_s1', 'nv_s2', 'nv_s3', 'nv_s3'],
  air: ['nv_air1', 'nv_air1', 'nv_air1', 'nv_air1'],
};
export const NV_COST: Record<string, number> = { nv_kiss: 8, nv_gaze: 12, nv_zone: 25, nv_dance: 12, nv_fan: 40, nv_air2: 0, nv_vo: 0 };
export const NV_HUD_SKILLS = [
  { id: 'nv_kiss', key: 'K' }, { id: 'nv_gaze', key: '→K' }, { id: 'nv_zone', key: '←K' },
  { id: 'nv_dance', key: 'Lướt+K' }, { id: 'nv_air2', key: 'Không+K' }, { id: 'nv_fan', key: 'Giữ K' },
];
export const NV_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Cước Pháp Vương Hậu (J)', items: NV_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Phi Cước (→ + J)', items: NV_CHAINS.rush.slice(0, 3).map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Vũ Điệu Vây Hãm (↔ + J)', items: NV_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J', id: 'nv_air1' }, { input: 'Air K', id: 'nv_air2' }] },
  { group: 'Kiêu Hãnh & Kết Liễu', items: [{ input: '← J (đúng nhịp)', id: 'nv_pose' }, { input: 'J sau khi bắt đòn', id: 'nv_phan' }, { input: 'Giữ J rồi thả', id: 'nv_vo' }] },
  { group: 'Mê Hoặc & Hóa Đá (K)', items: NV_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
void L_STAND; void L_CROUCH;
