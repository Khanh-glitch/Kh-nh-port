import { add, type MoveDef } from './moves';
import { merge, torso, L_STAND, L_CROUCH, L_TUCK, L_AIR, L_KICKBACK, L_LUNGE } from './poses';
import type { Pose, Joint, V3 } from './rig';

// ============================================================================================
//  MISSILE PRESIDENT — stagecraft first. Chest out, chin up, feet wide: he never *fights*, he *presents*.
//  Every command is a gesture: a pointing baton, a two-handed push, a raised fist, a radio to the ear. Wind-ups are theatrical
//  and therefore readable; the missile itself is the punchline. Firepower pressures, gestures create tempo.
// ============================================================================================

const L_POWER: Pose = { thighL: [-0.12, 0, 0.4], kneeL: [0.22, 0, 0], footL: [-0.08, 0, -0.4], thighR: [-0.12, 0, -0.4], kneeR: [0.22, 0, 0], footR: [-0.08, 0, 0.4], P: [0, -0.04, 0] };
const L_POWER_L: Pose = { thighL: [-0.42, 0, 0.36], kneeL: [0.6, 0, 0], footL: [-0.2, 0, -0.36], thighR: [0.08, 0, -0.4], kneeR: [0.2, 0, 0], footR: [-0.3, 0, 0.4], P: [0, -0.1, 0] };
const L_STRIDE: Pose = { thighL: [-0.62, 0, 0.18], kneeL: [0.7, 0, 0], footL: [-0.1, 0, -0.14], thighR: [0.4, 0, -0.18], kneeR: [0.3, 0, 0], footR: [-0.4, 0, 0.14], P: [0, -0.12, 0.05] };

const A_TIE: Pose = { armR: [-0.95, 0.35, -0.2], elbowR: [-1.9, 0, 0], handR: [0, 0, 0], armL: [0.12, 0.2, 0.7], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] };
const A_POINT: Pose = { armR: [-1.55, 0.18, -0.1], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0], armL: [0.15, 0.2, 0.68], elbowL: [-1.6, 0, 0] };
const A_POINT_UP: Pose = { armR: [-2.9, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [0.3, 0, 0], armL: [0.15, 0.2, 0.68], elbowL: [-1.6, 0, 0] };
const A_PUSH: Pose = { armR: [-1.45, 0.3, -0.25], elbowR: [-0.2, 0, 0], handR: [0.2, 0, 0], armL: [-1.45, -0.3, 0.25], elbowL: [-0.2, 0, 0], handL: [0.2, 0, 0] };
const A_WIDE: Pose = { armR: [-0.5, 0.2, -1.9], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.5, -0.2, 1.9], elbowL: [-0.2, 0, 0], handL: [0.4, 0, 0] };
const A_WIDE_UP: Pose = { armR: [-0.3, 0.2, -2.7], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.3, -0.2, 2.7], elbowL: [-0.2, 0, 0], handL: [0.4, 0, 0] };
const A_FIST: Pose = { armR: [-2.6, 0.2, -0.3], elbowR: [-1.9, 0, 0], handR: [0, 0, 0], armL: [0.15, 0.2, 0.68], elbowL: [-1.6, 0, 0] };
const A_RADIO: Pose = { armL: [-1.35, -0.4, 0.5], elbowL: [-2.3, 0, 0], handL: [0, 0, 0], armR: [-1.4, 0.3, -0.15], elbowR: [-0.12, 0, 0], handR: [0.3, 0, 0] };
const A_HIPS: Pose = { armR: [0.12, -0.2, -0.7], elbowR: [-1.6, 0, 0], handR: [0, 0, 0], armL: [0.12, 0.2, 0.7], elbowL: [-1.6, 0, 0], handL: [0, 0, 0] };
const A_CHOP_P: Pose = { armR: [-2.5, 0.2, -0.3], elbowR: [-0.5, 0, 0], handR: [0.4, 0, 0], armL: [0.15, 0.2, 0.68], elbowL: [-1.6, 0, 0] };
const A_CHOP: Pose = { armR: [-0.9, 0.2, -0.2], elbowR: [-0.1, 0, 0], handR: [0.4, 0, 0], armL: [0.15, 0.2, 0.68], elbowL: [-1.6, 0, 0] };
const A_THROW: Pose = { armR: [-2.3, 0.4, -0.5], elbowR: [-1.2, 0, 0], handR: [0, 0, 0], armL: [-0.4, -0.3, 0.9], elbowL: [-0.6, 0, 0] };
const A_THROW_F: Pose = { armR: [-1.0, 0.1, -0.2], elbowR: [-0.1, 0, 0], handR: [0.2, 0, 0], armL: [-0.4, -0.3, 0.9], elbowL: [-0.6, 0, 0] };

export const MPST: Record<number, Pose> = {
  0: merge(torso(0.0, -0.05), L_STAND, A_TIE, { head: [-0.12, 0, 0.05] }),
  1: merge(torso(-0.25, -0.04), L_POWER, A_POINT, { head: [-0.14, 0, 0] }),
  2: merge(torso(-0.25, -0.04), L_POWER, A_POINT, { head: [-0.14, 0, 0] }),
  3: merge(torso(-0.2, -0.02), L_POWER, A_PUSH, { head: [-0.14, 0, 0] }),
};
const S1 = MPST[1];

const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => { OUT[j] = [x, y, z]; };
/** The swagger: hips roll, shoulders counter-roll, big loose arm swings, chin permanently raised. */
export function missileLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.42 + speed01 * 0.55, lean = 0.02 + speed01 * 0.3;
  pj('hips', 0, s * 0.2, c * 0.08);
  pj('spine', lean * 0.5 - 0.05, -s * 0.2, -c * 0.06); pj('chest', lean * 0.5 - 0.05, -s * 0.26, -c * 0.05);
  pj('neck', -lean * 0.2, s * 0.1, 0); pj('head', -0.15, s * 0.1, 0);
  pj('thighL', -s * amp - 0.1, 0, 0.2); pj('kneeL', 0.2 + Math.max(0, c) * (0.5 + speed01 * 0.8), 0, 0); pj('footL', -0.1 + s * 0.2, 0, -0.16);
  pj('thighR', s * amp - 0.1, 0, -0.2); pj('kneeR', 0.2 + Math.max(0, -c) * (0.5 + speed01 * 0.8), 0, 0); pj('footR', -0.1 - s * 0.2, 0, 0.16);
  pj('armL', 0.1 + s * (0.6 + speed01 * 0.4), 0, 0.45 + c * 0.1); pj('elbowL', -0.5 - Math.max(0, -s) * 0.7, 0, 0); pj('handL', 0.2, 0, 0);
  pj('armR', -1.0 - s * 0.15, 0.2, -0.3); pj('elbowR', -0.5, 0, 0); pj('handR', 0.3, 0, 0);
  pj('P', 0, -0.07 - speed01 * 0.05 + Math.abs(c) * 0.05, 0);
  return { ...(OUT as Pose) };
}
export const MP_CHARGE: Pose = merge(torso(0.2, -0.1), L_POWER, A_WIDE, { head: [-0.2, 0, 0] });
export const MP_DODGE_BACK: Pose = merge(torso(0, -0.3), L_KICKBACK, A_POINT);
export const MP_DODGE_FWD: Pose = merge(torso(0, 0.5), L_CROUCH, A_POINT);

export interface Shot {
  t: number; kind: 'rocket' | 'arc' | 'homing' | 'mirv' | 'kick';
  pod?: 'L' | 'R'; dmg: number; n?: number; spread?: number; curl?: number; speed?: number; fly?: number; lock?: number; pierce?: boolean; napalm?: boolean; scatter?: number;
}
const R = (t: number, pod: 'L' | 'R', dmg: number, extra: Partial<Shot> = {}): Shot => ({ t, kind: 'rocket', pod, dmg, ...extra });
export const MP_SHOTS: Record<string, Shot[]> = {
  mp_chi: [R(0.15, 'R', 7, { speed: 28 })],
  mp_song: [R(0.14, 'L', 5, { spread: -0.1 }), R(0.26, 'R', 5, { spread: 0.1 })],
  mp_cung: [{ t: 0.28, kind: 'arc', pod: 'R', dmg: 12, fly: 0.85, napalm: true }],
  mp_loat: [{ t: 0.3, kind: 'homing', pod: 'L', dmg: 6, n: 4, curl: 0.9, lock: 0.3 }],
  mp_cannon: [R(0.18, 'R', 11, { speed: 34, pierce: true })],
  mp_chay: [R(0.14, 'L', 5, { speed: 26 })],
  mp_chay2: [R(0.12, 'R', 5, { spread: 0.07 }), R(0.22, 'L', 5, { spread: -0.07 })],
  mp_lui: [R(0.08, 'L', 6, { speed: 30 }), R(0.16, 'R', 6, { speed: 30 })],
  mp_phan: [{ t: 0.18, kind: 'homing', pod: 'R', dmg: 7, n: 3, curl: 0.5, lock: 0.15 }],
  mp_air1: [R(0.15, 'L', 6, { spread: -0.06 }), R(0.2, 'R', 6, { spread: 0.06 })],
  mp_air2: [R(0.12, 'L', 5, { spread: -0.18 }), R(0.16, 'R', 5), R(0.2, 'L', 5, { spread: 0.18 })],
  mp_air4: [{ t: 0.2, kind: 'arc', pod: 'L', dmg: 11, fly: 0.55, napalm: true, scatter: 1.6 }],
  mp_khoa: [{ t: 0.62, kind: 'homing', pod: 'R', dmg: 9, n: 3, curl: 1.4, lock: 0.45 }],
  mp_chum: [{ t: 0.36, kind: 'mirv', pod: 'L', dmg: 7, n: 6, fly: 0.9 }],
};
export const MP_COST: Record<string, number> = { mp_chum: 15, mp_bephong: 25, mp_khongkich: 35, mp_thap: 12 };

const P = (o: Omit<MoveDef, 'style'> & { style?: MoveDef['style'] }) => add({ style: 1, ...o } as MoveDef);

// ======================= BASE CHAIN (J): point, spray, lob, flourish =======================
P({ id: 'mp_chi', name: 'Chỉ Tay Khai Hỏa', vi: 'Gậy Chỉ Huy Rút Ra, Một Quả Tên Lửa Mini', dur: 0.46, cancel: 0.26, special: 'mpfire',
  keys: [[0, merge(torso(-0.3, 0), L_POWER, A_THROW)], [0.12, merge(torso(0.1, 0.08), L_POWER_L, A_POINT)], [0.46, S1]], motion: [[0, 0.1, -1.5]] });
P({ id: 'mp_song', name: 'Song Phát Bất Ngờ', vi: 'Hai Pod Vai Nổ Liên Tiếp', dur: 0.56, cancel: 0.32, special: 'mpfire',
  keys: [[0, merge(torso(0.1, 0), L_POWER, A_PUSH)], [0.14, merge(torso(-0.2, 0.1), L_POWER, A_PUSH)], [0.56, S1]] });
P({ id: 'mp_cung', name: 'Pháo Cầu Vồng', vi: 'Tên Lửa Bắn Vòng Cung Rơi Từ Trên Cao', dur: 0.72, cancel: 0.46, special: 'mpfire',
  keys: [[0, merge(torso(0, -0.1), L_POWER, A_FIST)], [0.26, merge(torso(0, 0.2), L_POWER_L, A_POINT_UP)], [0.72, S1]] });
P({ id: 'mp_loat', name: 'Loạt Khoa Trương', vi: 'Dang Tay Triệu Hồi Bốn Tên Lửa Truy Đuổi', dur: 1.0, cancel: 0.68, finisher: true, special: 'mpfire',
  keys: [[0, merge(torso(0, -0.15), L_POWER, A_WIDE)], [0.28, merge(torso(0, -0.2), L_POWER, A_WIDE_UP)], [0.5, merge(torso(0, 0.1), L_POWER, A_PUSH)], [1.0, S1]], flash: 0.3 });
// ======================= RUSH CHAIN (→J): close the gap with swagger =======================
P({ id: 'mp_roi', name: 'Roi Chỉ Huy', vi: 'Quất Gậy Chỉ Huy Trước Mặt', dur: 0.46, cancel: 0.26,
  keys: [[0, merge(torso(-0.8, 0), L_POWER, A_CHOP_P)], [0.12, merge(torso(0.7, 0.2), L_POWER_L, A_CHOP)], [0.46, S1]],
  arcs: [{ hand: 'R', t0: 0.04, t1: 0.12, a0: 100, a1: -70, roll: 0.7, hold: 0.1 }],
  hits: [{ t: 0.12, range: 3.5, arc: 100, dmg: 8, kb: 3, react: 'light', stop: 0.05, fx: { roll: 0.7, a0: 100, a1: -70, r: 2.4, col: 0xf0c040 } }], approach: 2.4, motion: [[0, 0.12, 4]] });
P({ id: 'mp_vai', name: 'Húc Vai Khoa Trương', vi: 'Hất Văng Đối Thủ Ra Xa', dur: 0.6, cancel: 0.38,
  keys: [[0, merge(torso(0.8, 0.3), L_POWER_L, A_PUSH)], [0.2, merge(torso(-0.5, 0.5), L_LUNGE, A_PUSH)], [0.6, S1]],
  hits: [{ t: 0.22, range: 3.0, arc: 70, dmg: 9, kb: 11, up: 1, react: 'knock', stop: 0.1, shake: 0.5, sfx: 'heavy', vfx: 'shoulder' }], approach: 2.2, motion: [[0, 0.22, 8]] });
P({ id: 'mp_cannon', name: 'Phát Pháo Cận Kề', vi: 'Tên Lửa Áp Sát — Xuyên Mọi Phòng Thủ', dur: 0.78, cancel: 0.5, special: 'mpfire', finisher: true,
  keys: [[0, merge(torso(0.3, 0), L_POWER_L, A_PUSH)], [0.18, merge(torso(-0.3, 0.2), L_LUNGE, A_PUSH)], [0.78, S1]],
  hits: [{ t: 0.2, range: 2.9, arc: 80, dmg: 6, kb: 8, up: 2, react: 'knock', stop: 0.08, shake: 0.6, sfx: 'heavy', vfx: 'blast' }], approach: 2.4, motion: [[0, 0.2, 5]] });
P({ id: 'mp_tuyen', name: 'Tuyên Bố Áp Đảo', vi: 'Giơ Tay Tuyên Bố — Sóng Âm Hất Văng', dur: 0.9, cancel: 0.6, finisher: true, special: 'mpproclaim',
  keys: [[0, merge(torso(0, -0.1), L_POWER, A_FIST)], [0.3, merge(torso(0, -0.2), L_POWER, A_WIDE_UP)], [0.5, merge(torso(0, 0.1), L_POWER, A_WIDE)], [0.9, S1]],
  hits: [{ t: 0.4, range: 5.2, arc: 180, radial: true, dmg: 8, kb: 9, up: 3, react: 'knock', stop: 0.1, shake: 0.6, sfx: 'heavy', vfx: 'speech' }], ring: 0.4 });
// ======================= SIDE CHAIN (↔J): fire on the move =======================
P({ id: 'mp_chay', name: 'Vừa Đi Vừa Bắn', vi: 'Sải Bước Ngang, Một Tên Lửa', dur: 0.5, cancel: 0.3, special: 'mpfire',
  keys: [[0, merge(torso(0.4, 0), L_STRIDE, A_THROW)], [0.14, merge(torso(-0.2, 0.1), L_STRIDE, A_POINT)], [0.5, S1]], strafe: [0, 0.4, 5] });
P({ id: 'mp_chay2', name: 'Đảo Hướng Hai Phát', vi: 'Đổi Hướng Giữa Chừng, Hai Tên Lửa', dur: 0.55, cancel: 0.32, special: 'mpfire',
  keys: [[0, merge(torso(-0.4, 0), L_STRIDE, A_PUSH)], [0.14, merge(torso(0.2, 0.1), L_STRIDE, A_PUSH)], [0.55, S1]], strafe: [0, 0.4, -5] });
// ======================= AIR =======================
P({ id: 'mp_air1', name: 'Mưa Tên Lửa Mini', vi: 'Hai Tên Lửa Bắn Chéo Xuống', dur: 0.42, cancel: 0.26, air: true, hover: true, special: 'mpfire',
  keys: [[0, merge(torso(0, 0.1), L_TUCK, A_PUSH)], [0.16, merge(torso(0, 0.2), L_AIR, A_PUSH)], [0.42, merge(torso(0, 0), L_AIR, A_POINT)]] });
P({ id: 'mp_air2', name: 'Chùm Ba Mũi', vi: 'Ba Tên Lửa Xòe Quạt', dur: 0.46, cancel: 0.3, air: true, hover: true, special: 'mpfire',
  keys: [[0, merge(torso(0, 0.1), L_TUCK, A_WIDE)], [0.16, merge(torso(0, 0.2), L_AIR, A_PUSH)], [0.46, merge(torso(0, 0), L_AIR, A_POINT)]] });
P({ id: 'mp_air4', name: 'Oanh Tạc Tại Chỗ', vi: 'Ném Bom Từ Trên Không — Vùng Cháy', dur: 0.7, cancel: 0.5, air: true, hover: true, special: 'mpfire', finisher: true,
  keys: [[0, merge(torso(0, 0.1), L_TUCK, A_THROW)], [0.2, merge(torso(0, 0.3), L_AIR, A_THROW_F)], [0.7, merge(torso(0, 0), L_AIR, A_POINT)]] });
// ======================= DEFENCE =======================
P({ id: 'mp_lui', name: 'Rút Lui Chiến Thuật', vi: 'Nhảy Lùi Bắn Hai Phát Giữ Khoảng Cách', dur: 0.6, cancel: 0.4, special: 'mpfire', invuln: [0, 0.2],
  keys: [[0, merge(torso(0, -0.3), L_KICKBACK, A_PUSH)], [0.2, merge(torso(0, -0.2), L_KICKBACK, A_PUSH)], [0.6, S1]], motion: [[0, 0.4, -9]] });
P({ id: 'mp_phan', name: 'Phản Công Tổng Tư Lệnh', vi: 'Sau Cú Né Hoàn Hảo — Ba Tên Lửa Truy Đuổi', dur: 0.7, cancel: 0.46, special: 'mpfire', finisher: true,
  keys: [[0, merge(torso(0, 0), L_POWER, A_RADIO)], [0.18, merge(torso(0, 0.1), L_POWER, A_POINT)], [0.7, S1]] });
P({ id: 'mp_phat', name: 'Phát Biểu Quyền Lực', vi: 'Giữ J: Lên Bục, Khiêu Khích — Tăng Quyền Lực, Địch Dễ Bị Thương', dur: 1.5, cancel: 1.05, skill: true, cd: 6, special: 'mpspeech', armor: true,
  keys: [[0, merge(torso(0, -0.1), L_POWER, A_POINT_UP)], [0.4, merge(torso(0, -0.2), L_POWER, A_WIDE)], [0.8, merge(torso(0, -0.1), L_POWER, A_FIST)], [1.1, merge(torso(0, -0.2), L_POWER, A_WIDE_UP)], [1.5, S1]] });
// ======================= SKILLS (K) =======================
P({ id: 'mp_khoa', name: 'Khóa Mục Tiêu', vi: 'Radio Khóa Mục Tiêu — Ba Tên Lửa Bay Vòng Rồi Truy Đuổi', dur: 1.2, cancel: 0.86, skill: true, cd: 5, special: 'mplock',
  keys: [[0, merge(torso(0, 0), L_POWER, A_RADIO)], [0.4, merge(torso(0, 0.05), L_POWER, A_RADIO)], [0.62, merge(torso(0, 0.1), L_POWER, A_POINT)], [1.2, S1]] });
P({ id: 'mp_chum', name: 'Đầu Đạn Chùm', vi: 'Tên Lửa Bay Cao, Tách Sáu Đầu Đạn Trút Xuống', dur: 1.1, cancel: 0.75, skill: true, cd: 7, special: 'mpfire',
  keys: [[0, merge(torso(0, -0.1), L_POWER, A_FIST)], [0.34, merge(torso(0, 0.1), L_POWER_L, A_POINT_UP)], [1.1, S1]] });
P({ id: 'mp_thap', name: 'Tháp Phòng Thủ Tự Động', vi: 'Dựng Tháp: Bắn Hạ Đạn Địch, Tạo Áp Lực Liên Tục', dur: 0.9, cancel: 0.6, skill: true, cd: 11, special: 'mpturret',
  keys: [[0, merge(torso(0, 0.2), L_CROUCH, A_THROW)], [0.3, merge(torso(0, 0.3), L_CROUCH, A_THROW_F)], [0.9, S1]] });
P({ id: 'mp_min', name: 'Bãi Mìn Tên Lửa', vi: 'Gài Ba Mìn Gần Địch — Chạm Là Bật Lên Nổ', dur: 0.85, cancel: 0.58, skill: true, cd: 8, special: 'mpmines',
  keys: [[0, merge(torso(0.3, 0.2), L_CROUCH, A_THROW)], [0.26, merge(torso(-0.3, 0.3), L_CROUCH, A_THROW_F)], [0.85, S1]], motion: [[0, 0.3, 4]] });
P({ id: 'mp_bephong', name: 'Bệ Phóng Di Động', vi: 'Gọi Xe Phóng Thả Xuống — Sáu Tên Lửa Chia Vùng Nguy Hiểm', dur: 0.95, cancel: 0.62, skill: true, cd: 12, air: true, hover: true, special: 'mplauncher',
  keys: [[0, merge(torso(0, 0), L_TUCK, A_RADIO)], [0.4, merge(torso(0, 0.1), L_AIR, A_POINT)], [0.95, merge(torso(0, 0), L_AIR, A_POINT)]] });
P({ id: 'mp_khongkich', name: 'Gọi Không Kích', vi: 'Giữ K: Khói Báo Hiệu, Phi Đội Oanh Tạc Một Dải Dài', dur: 1.6, cancel: 1.1, skill: true, cd: 14, special: 'mpairstrike', armor: true,
  keys: [[0, merge(torso(0, 0.1), L_POWER, A_THROW)], [0.3, merge(torso(0, 0.2), L_POWER, A_THROW_F)], [0.6, merge(torso(0, -0.1), L_POWER, A_RADIO)], [1.1, merge(torso(0, -0.2), L_POWER, A_POINT_UP)], [1.6, S1]] });

export const MP_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['mp_chi', 'mp_song', 'mp_cung', 'mp_loat'],
  rush: ['mp_roi', 'mp_vai', 'mp_cannon', 'mp_tuyen'],
  side: ['mp_chay', 'mp_chay2', 'mp_cung', 'mp_loat'],
  air: ['mp_air1', 'mp_air2', 'mp_air1', 'mp_air4'],
};
export const MP_HUD_SKILLS = [
  { id: 'mp_khoa', key: 'K' }, { id: 'mp_chum', key: '→K' }, { id: 'mp_thap', key: '←K' },
  { id: 'mp_min', key: 'Lướt+K' }, { id: 'mp_bephong', key: 'Không+K' }, { id: 'mp_khongkich', key: 'Giữ K' },
];
export const MP_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Hỏa Lực Cơ Bản (J)', items: MP_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Áp Sát Khoa Trương (→ + J)', items: MP_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Bắn Khi Di Chuyển (↔ + J)', items: [{ input: '↔ J ×1', id: 'mp_chay' }, { input: '↔ J ×2', id: 'mp_chay2' }] },
  { group: 'Trên Không', items: [{ input: 'Air J ×1', id: 'mp_air1' }, { input: 'Air J ×2', id: 'mp_air2' }, { input: 'Air J ×4', id: 'mp_air4' }] },
  { group: 'Phòng Thủ & Sân Khấu', items: [{ input: '← J', id: 'mp_lui' }, { input: 'J sau cú né hoàn hảo', id: 'mp_phan' }, { input: 'Giữ J rồi thả', id: 'mp_phat' }] },
  { group: 'Kho Tên Lửa (K)', items: MP_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
