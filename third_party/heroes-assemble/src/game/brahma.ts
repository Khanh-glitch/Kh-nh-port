import * as THREE from 'three';
import { Player, type Target, type Resource, type Minion } from './player';
import type { Game } from './game';
import type { HeroModel } from './models';
import { ULTIMATES } from './ultimateNames';
import { buildBrahma, type BrahmaModel } from './brahmaModel';
import { slash, add, type HitDef, type MoveDef, type SlashOpts } from './moves';
import { ADD, P_EMBER, rnd } from './fx';
import { burn, CinematicHold } from './fighterUtil';
import { Layer, beamMesh, flameRing, glyphHalo, lightColumn, lotus, nebula, shockDome, chakraDisc, mv } from './divine';
import { merge, torso, L_STAND } from './poses';
import type { Pose, Joint, V3 } from './rig';
import { characterAudio } from './audio';
const audio = characterAudio('brahma');

const GOLD = 0xffc84a, PALE = 0xfff0b8, LOTUS = 0xf08cc0, SAFF = 0xff7a28, DEEP = 0xb8700c;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

// ============================================================================================
//  BRAHMA — Svayambhu. Motion language: *direction and invocation*. He turns, never rushes: a wide, grounded seat; the head
//  rotates to a new face before every act; the hands trace mudras (the extra arms are procedural: Veda float, rosary beads orbit).
//  Blows are slow staff-lines and open-palm bursts; what he really does is *place* things.
// ============================================================================================
const LB_ST: Pose = { thighL: [-0.16, 0, 0.3], kneeL: [0.4, 0, 0], footL: [-0.2, 0, -0.3], thighR: [-0.12, 0, -0.3], kneeR: [0.4, 0, 0], footR: [-0.2, 0, 0.3], P: [0, -0.1, 0] };
const LB_SEAT: Pose = { thighL: [-0.55, 0, 0.7], kneeL: [1.1, 0, 0], footL: [-0.5, 0, -0.7], thighR: [-0.55, 0, -0.7], kneeR: [1.1, 0, 0], footR: [-0.5, 0, 0.7], P: [0, -0.4, 0] };
const LB_STEP: Pose = { thighL: [-0.8, 0, 0.14], kneeL: [0.9, 0, 0], footL: [-0.15, 0, -0.14], thighR: [0.42, 0, -0.14], kneeR: [0.2, 0, 0], footR: [-0.5, 0, 0.14], P: [0, -0.14, 0.05] };
const LB_STEP_R: Pose = { thighR: [-0.8, 0, -0.14], kneeR: [0.9, 0, 0], footR: [-0.15, 0, 0.14], thighL: [0.42, 0, 0.14], kneeL: [0.2, 0, 0], footL: [-0.5, 0, -0.14], P: [0, -0.14, 0.05] };
const LB_AIR: Pose = { thighL: [-0.6, 0, 0.3], kneeL: [1.1, 0, 0], footL: [-0.2, 0, 0], thighR: [-0.6, 0, -0.3], kneeR: [1.1, 0, 0], footR: [-0.2, 0, 0], P: [0, 0.05, 0] };
const AS_GUARD: Pose = { armR: [-0.8, 0.3, -0.4], elbowR: [-0.9, 0, 0], handR: [0.3, 0, 0] };
const AS_REST: Pose = { armR: [-0.3, 0.2, -0.35], elbowR: [-0.7, 0, 0], handR: [0.1, 0, 0] };
const AS_HIGH: Pose = { armR: [-2.7, 0.2, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0] };
const AS_LOW: Pose = { armR: [-0.3, 0.4, -0.45], elbowR: [-0.4, 0, 0], handR: [1.2, 0, 0] };
const AS_BACK: Pose = { armR: [-0.6, 1.1, -0.55], elbowR: [-0.7, 0, 0], handR: [1.4, 0, 0] };
const AS_THRUST: Pose = { armR: [-1.5, 0.2, -0.15], elbowR: [-0.1, 0, 0], handR: [0.2, 0, 0] };
const AL_MUDRA: Pose = { armL: [-1.0, -0.3, 0.45], elbowL: [-1.3, 0, 0], handL: [-0.3, 0, 0] };
const AL_PALM: Pose = { armL: [-1.5, -0.1, 0.25], elbowL: [-0.15, 0, 0], handL: [-0.3, 0, 0] };
const AL_OUT: Pose = { armL: [-0.45, -0.2, 1.25], elbowL: [-0.2, 0, 0], handL: [0.3, 0, 0] };
const AL_UP: Pose = { armL: [-2.5, -0.15, 0.4], elbowL: [-0.4, 0, 0], handL: [0.2, 0, 0] };
const AL_SPREAD: Pose = merge({ armR: [-0.5, 0.2, -1.4], elbowR: [-0.2, 0, 0], handR: [0.4, 0, 0] }, { armL: [-0.5, -0.2, 1.4], elbowL: [-0.2, 0, 0], handL: [0.3, 0, 0] });
export const BR_STANCE: Record<number, Pose> = {
  0: merge(torso(0, 0.0), L_STAND, AS_REST, AL_MUDRA, { head: [0.02, 0, 0] }),
  1: merge(torso(-0.2, 0.0), LB_ST, AS_GUARD, AL_MUDRA),
  2: merge(torso(-0.2, 0.02), LB_ST, AS_GUARD, AL_MUDRA),
  3: merge(torso(-0.2, 0.06), LB_SEAT, AS_GUARD, AL_OUT),
};
const B1 = BR_STANCE[1];
const OUT: Record<string, V3> = {};
const pj = (j: Joint | 'P', x: number, y: number, z: number) => { OUT[j] = [x, y, z]; };
function brahmaLocomotion(phase: number, sp: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.28 + sp * 0.42, lean = sp * 0.22;
  pj('hips', 0, s * 0.04, 0); pj('spine', lean * 0.5, -s * 0.06, 0); pj('chest', lean * 0.5, -s * 0.08, 0); pj('neck', -lean * 0.2, 0, 0); pj('head', -lean * 0.3, 0, 0);
  pj('thighL', -s * amp - 0.04, 0, 0.12); pj('kneeL', 0.18 + Math.max(0, c) * (0.4 + sp * 0.6), 0, 0); pj('footL', -0.08 + s * 0.2, 0, -0.1);
  pj('thighR', s * amp - 0.04, 0, -0.12); pj('kneeR', 0.18 + Math.max(0, -c) * (0.4 + sp * 0.6), 0, 0); pj('footR', -0.08 - s * 0.2, 0, 0.1);
  pj('armR', -0.3 + s * 0.05, 0.2, -0.35); pj('elbowR', -0.7, 0, 0); pj('handR', 0.1, 0, 0);
  pj('armL', -1.0 - s * 0.05, -0.3, 0.45); pj('elbowL', -1.3, 0, 0); pj('handL', -0.3, 0, 0);
  pj('P', 0, 0.03 - sp * 0.04 + Math.abs(c) * 0.02, 0);
  return { ...(OUT as Pose) };
}
const BR_CHARGE: Pose = merge(torso(0, -0.1), LB_SEAT, AS_HIGH, AL_UP, { head: [-0.08, 0, 0] });
const BR_DODGE_BACK: Pose = merge(torso(0.35, -0.15), LB_ST, AS_GUARD, AL_OUT);
const BR_DODGE_FWD: Pose = merge(torso(-0.5, 0.3), LB_STEP, AS_THRUST, AL_PALM);
const BR_PARRY: Pose = merge(torso(-0.1, -0.05), LB_SEAT, { armR: [-1.1, 0.4, -0.3], elbowR: [-1.0, 0, 0], handR: [0.3, 0, 0] }, AL_PALM);
const PI2 = Math.PI / 2;
const bs = (o: Omit<SlashOpts, 'style' | 'hand'> & { style?: SlashOpts['style']; hand?: SlashOpts['hand'] }): MoveDef => { const m = slash({ style: 1, hand: 'R', end: B1, col: GOLD, r: 3.9, ...o, extra: { approach: 2.6, rate: 16, ...(o.extra || {}) } } as SlashOpts); add(m); return m; };

// ---- base chain (J)
mv({ id: 'br_j1', name: 'Danda Điểm', vi: 'Điểm Gậy Sen — Đâm Thẳng', dur: 0.5, cancel: 0.28, keys: [[0, merge(torso(-0.7, 0), LB_ST, AS_BACK, AL_MUDRA)], [0.14, merge(torso(0.2, 0.45), LB_STEP, AS_THRUST, AL_PALM)], [0.5, B1]],
  t: 0.14, range: 4.1, arc: 40, dmg: 8, kb: 4, react: 'light', fx: { thrust: true, roll: 0, a0: 0, a1: 0, col: GOLD }, extra: { approach: 3, reach: 28, motion: [[0, 0.14, 4.6]], special: 'brstep' } });
mv({ id: 'br_j2', name: 'Padma Chưởng', vi: 'Chưởng Hoa Sen Nở — Sóng Cánh Hoa', dur: 0.54, cancel: 0.3, martial: true, keys: [[0, merge(torso(0.5, 0), LB_ST, AS_GUARD, { armL: [-0.8, 0.2, 0.2], elbowL: [-1.8, 0, 0], handL: [0, 0, 0] })], [0.16, merge(torso(-0.4, 0.3), LB_STEP_R, AS_GUARD, AL_PALM)], [0.54, B1]],
  t: 0.16, range: 3.4, arc: 90, dmg: 9, kb: 6, react: 'heavy', sfx: 'heavy', stop: 0.07, vfx: 'petal', extra: { approach: 2.2, reach: 24, motion: [[0, 0.16, 3.5]] } });
bs({ id: 'br_j3', name: 'Veda Hoàn', vi: 'Quét Gậy Vòng Kinh', roll: 0.05, a0: -135, a1: 110, t: 0.22, dur: 0.56, cancel: 0.34, body0: merge(torso(-0.9, 0), LB_SEAT, AS_BACK, AL_OUT), body1: merge(torso(0.9, 0.2), LB_STEP, AS_LOW, AL_MUDRA), dmg: 9, kb: 4, react: 'heavy', range: 4.1, arc: 135 });
mv({ id: 'br_j4', name: 'Tứ Diện Chấn', vi: 'Bốn Mặt Bốn Hướng — Chấn Động Bốn Phía', style: 3, dur: 0.96, cancel: 0.64, finisher: true, keys: [[0, merge(torso(0, -0.1), LB_SEAT, AS_HIGH, AL_UP)], [0.4, merge(torso(0, 0.5), LB_SEAT, AS_LOW, AL_SPREAD)], [0.96, BR_STANCE[3]]],
  t: 0.4, range: 4.8, arc: 180, radial: true, dmg: 15, kb: 9, up: 4, react: 'knock', sfx: 'huge', stop: 0.12, shake: 0.7, vfx: 'four', extra: { special: 'brquad', hop: [0.14, 0.4, 0.7], flash: 0.4, ring: 0.4 } });
// ---- rush
mv({ id: 'br_r1', name: 'Hamsa Bộ', vi: 'Bước Thiên Nga — Đâm Gậy Lao Tới', dur: 0.5, cancel: 0.3, keys: [[0, merge(torso(-0.8, 0), LB_ST, AS_BACK, AL_MUDRA)], [0.15, merge(torso(0.2, 0.55), LB_STEP, AS_THRUST, AL_OUT)], [0.5, B1]],
  t: 0.15, range: 4.5, arc: 36, dmg: 10, kb: 5, react: 'heavy', fx: { thrust: true, roll: 0, a0: 0, a1: 0, r: 4, col: PALE }, extra: { approach: 4.2, reach: 38, motion: [[0, 0.15, 6]], special: 'brstep' } });
mv({ id: 'br_r2', name: 'Brahma Chưởng Hất', vi: 'Chưởng Hất Lên — Tung Cao', martial: true, dur: 0.56, cancel: 0.34, keys: [[0, merge(torso(0.5, -0.1), LB_SEAT, AS_GUARD, { armL: [-0.4, 0.2, 0.3], elbowL: [-1.0, 0, 0], handL: [0.4, 0, 0] })], [0.2, merge(torso(-0.5, 0.35), LB_STEP, AS_GUARD, AL_UP)], [0.56, B1]],
  t: 0.2, range: 3.5, arc: 80, dmg: 10, kb: 1.5, up: 9, react: 'launch', sfx: 'heavy', vfx: 'petal', extra: { approach: 2.6, reach: 24, hop: [0.1, 0.3, 0.4] } });
mv({ id: 'br_r3', name: 'Kiến Tạo Trụ', vi: 'Giáng Gậy Cắm Đất — Dựng Trụ Quang', style: 3, dur: 0.9, cancel: 0.6, finisher: true, armor: true, keys: [[0, merge(torso(0, -0.2), LB_SEAT, AS_HIGH, AL_UP)], [0.36, merge(torso(0, 0.9), LB_SEAT, AS_LOW, AL_OUT)], [0.9, BR_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.26, t1: 0.37, a0: 130, a1: -62, roll: PI2, hold: 0.25 }], t: 0.36, range: 4.4, arc: 100, dmg: 16, kb: 7, up: 3, react: 'knock', sfx: 'huge', stop: 0.12, shake: 0.7, fx: { roll: PI2, a0: 130, a1: -66, r: 4, w: 1.7, col: GOLD },
  extra: { approach: 2.4, hop: [0.08, 0.34, 1.0], motion: [[0.06, 0.34, 4]], special: 'brslam', ring: 0.36 } });
// ---- side
bs({ id: 'br_s1', name: 'Hộ Phương Vòng', vi: 'Bước Vòng Hộ Phương', roll: 0.1, a0: -125, a1: 105, t: 0.2, dur: 0.5, cancel: 0.3, body0: merge(torso(-0.8, 0), LB_ST, AS_BACK, AL_OUT), body1: merge(torso(0.8, 0.2), LB_SEAT, AS_LOW, AL_MUDRA), dmg: 8, kb: 3.5, react: 'heavy', range: 4.0, arc: 135, extra: { strafe: [0, 0.2, 5] } });
bs({ id: 'br_s2', name: 'Yajur Hạ Bàn', vi: 'Quét Thấp Đánh Ngã', roll: 0.03, pitch: 0.7, a0: -135, a1: 105, t: 0.22, dur: 0.56, cancel: 0.34, body0: merge(torso(-1, 0.3), LB_SEAT, AS_LOW, AL_MUDRA), body1: merge(torso(1, 0.5), LB_SEAT, AS_LOW, AL_OUT), dmg: 10, kb: 6, up: -2, react: 'knock', sfx: 'heavy', range: 4.0, arc: 160 });
mv({ id: 'br_s3', name: 'Chakra Sáng Thế', vi: 'Xoay Gậy Vẽ Mandala — Sóng Mọi Phía', dur: 0.64, cancel: 0.42, keys: [[0, merge(torso(0.9, 0), LB_ST, AS_BACK, AL_OUT)], [0.26, merge(torso(-0.9, 0.1), LB_SEAT, AS_LOW, AL_OUT)], [0.64, B1]],
  t: 0.26, range: 4.0, arc: 175, radial: true, dmg: 10, kb: 5, react: 'heavy', sfx: 'heavy', vfx: 'mandala', extra: { spin: [0.04, 0.3, 1], approach: 1.8 } });
// ---- air
const airB = (id: string, name: string, vi: string, roll: number, a0: number, a1: number, dmg: number, up: number) => bs({ id, name, vi, roll, a0, a1, t: 0.18, dur: 0.48, cancel: 0.3, body0: merge(torso(roll > 0 ? -0.8 : 0.8, 0), LB_AIR, AS_BACK, AL_OUT), body1: merge(torso(roll > 0 ? 0.7 : -0.7, 0.2), LB_AIR, AS_LOW, AL_UP), dmg, kb: 2, up, react: 'heavy', range: 4.0, arc: 140, extra: { air: true, hover: true, approach: 2.4 } });
airB('br_a1', 'Phi Danda', 'Gậy Chéo Trên Không', -0.7, 120, -100, 8, 3); airB('br_a2', 'Phi Veda', 'Nhát Ngược', 0.7, -115, 100, 8, 2); airB('br_a3', 'Phi Hoàn', 'Quét Rộng', 0.05, -140, 100, 10, 3);
mv({ id: 'br_a4', name: 'Liên Đài Giáng', vi: 'Lao Xuống — Hoa Sen Nở Dưới Chân', style: 3, dur: 0.78, cancel: 0.52, air: true, special: 'brdive', finisher: true, keys: [[0, merge(torso(0, -0.4), LB_AIR, AS_HIGH, AL_UP)], [0.2, merge(torso(0, 1.0), LB_AIR, AS_LOW, AL_OUT)], [0.78, BR_STANCE[3]]],
  arcs: [{ hand: 'R', t0: 0.1, t1: 0.2, a0: 130, a1: -70, roll: PI2, hold: 0.3 }], vy: [0.14, -30], flash: 0.16, t: 0.18, range: 4.0, arc: 100, dmg: 12, kb: 3, up: -14, react: 'slam', sfx: 'heavy', stop: 0.08, fx: { roll: PI2, a0: 130, a1: -70, r: 4, col: GOLD, w: 1.5 } });
// ---- defence
mv({ id: 'br_phan', name: 'Tứ Diện Hộ Pháp', vi: 'Quay Mặt Đón Đòn — Đỡ Chuẩn Dựng Sen Hộ Thể', dur: 0.6, cancel: 0.46, special: 'brparry', keys: [[0, merge(torso(-0.1, 0), LB_SEAT, AS_GUARD, AL_PALM)], [0.1, BR_PARRY], [0.6, B1]] });
mv({ id: 'br_phankich', name: 'Phản Kích Sáng Thế', vi: 'Chưởng Phản Kích — Cánh Sen Xé Trời', style: 3, dur: 0.76, cancel: 0.5, finisher: true, armor: true, invuln: [0, 0.18], martial: true,
  keys: [[0, merge(torso(0.8, 0), LB_ST, AS_BACK, AL_OUT)], [0.17, merge(torso(-0.6, 0.5), LB_STEP, AS_THRUST, AL_PALM)], [0.76, BR_STANCE[3]]],
  t: 0.17, range: 4.2, arc: 110, dmg: 20, kb: 9, up: 5, react: 'knock', sfx: 'huge', stop: 0.14, shake: 0.8, vfx: 'petal', extra: { motion: [[0, 0.17, 8]], approach: 2.4, reach: 40, slowmo: [0.17, 0.3, 0.3], special: 'brcounter' } });
bs({ id: 'br_ap', name: 'Bước Hộ Phương', vi: 'Áp Sát — Gậy Nhanh', roll: -0.3, a0: 100, a1: -110, t: 0.13, dur: 0.44, cancel: 0.26, body0: merge(torso(0.8, 0.2), LB_ST, AS_BACK, AL_OUT), body1: merge(torso(-0.6, 0.4), LB_STEP, AS_LOW, AL_PALM), dmg: 8, kb: 3.5, react: 'heavy', range: 4.0, arc: 110, extra: { approach: 4, reach: 40, motion: [[0, 0.13, 6]] } });
mv({ id: 'br_nhat', name: 'Om Sáng Thế', vi: 'Âm Om Rung Chuyển — Đẩy Mọi Phía, Tan Đạn', style: 3, dur: 1.05, cancel: 0.72, finisher: true, armor: true, keys: [[0, merge(torso(0, 0), LB_SEAT, AS_GUARD, AL_UP)], [0.5, merge(torso(0, -0.2), LB_SEAT, AS_HIGH, AL_UP)], [0.6, merge(torso(0, 0.3), LB_SEAT, AS_LOW, AL_SPREAD)], [1.05, BR_STANCE[3]]],
  t: 0.6, range: 6.0, arc: 180, radial: true, dmg: 20, kb: 11, up: 4, react: 'knock', sfx: 'huge', stop: 0.14, shake: 0.9, extra: { special: 'brom', flash: 0.6, ring: 0.6 } });
// ---- skills (K): four faces, four functions
mv({ id: 'br_kiem', name: 'Rig Veda · Kiếm Quang', vi: 'Mặt Đông (Tấn Công) — Dựng Ba Thanh Kiếm Hình Học Quanh Mình', style: 1, dur: 0.66, cancel: 0.38, skill: true, cd: 4.5, keys: [[0, merge(torso(-0.5, 0), LB_SEAT, AS_GUARD, AL_UP)], [0.26, merge(torso(0.3, 0.2), LB_SEAT, AS_HIGH, AL_SPREAD)], [0.66, B1]], extra: { special: 'brkiem', approach: 0 } });
mv({ id: 'br_tru', name: 'Sama Veda · Trụ Quang', vi: 'Mặt Tây (Kiểm Soát) — Trụ Quang & Ấn Trận Chặn Đường Địch', style: 1, dur: 0.7, cancel: 0.42, skill: true, cd: 5, keys: [[0, merge(torso(0, 0), LB_SEAT, AS_GUARD, AL_PALM)], [0.3, merge(torso(0, 0.2), LB_SEAT, AS_LOW, AL_PALM)], [0.7, B1]], extra: { special: 'brtru', approach: 0 } });
mv({ id: 'br_sen', name: 'Yajur Veda · Liên Hoa Thuẫn', vi: 'Mặt Nam (Phòng Thủ) — Cánh Sen Chắn Đạn Và Đường Đi', style: 1, dur: 0.6, cancel: 0.36, skill: true, cd: 6, keys: [[0, merge(torso(0.2, 0), LB_SEAT, AS_GUARD, AL_OUT)], [0.24, merge(torso(0, 0.1), LB_SEAT, AS_THRUST, AL_PALM)], [0.6, B1]], extra: { special: 'brsen', approach: 0, invuln: [0.2, 0.34] } });
mv({ id: 'br_tay', name: 'Atharva Veda · Sáng Thế Thủ', vi: 'Mặt Bắc (Triệu Hồi) — Cánh Tay Năng Lượng Giáng Từ Lòng Đất', style: 1, dur: 0.72, cancel: 0.44, skill: true, cd: 7, keys: [[0, merge(torso(0, 0), LB_SEAT, AS_GUARD, AL_UP)], [0.3, merge(torso(0, 0.3), LB_SEAT, AS_LOW, AL_SPREAD)], [0.72, B1]], extra: { special: 'brtay', approach: 0 } });
mv({ id: 'br_dai', name: 'Tứ Phương Trận', vi: 'Kiến Tạo Địa Hình — Bốn Trụ Bốn Hướng Quanh Địch, Mạng Tinh Thể', style: 3, dur: 0.9, cancel: 0.6, skill: true, cd: 12, air: true, hover: true, keys: [[0, merge(torso(0, 0), LB_AIR, AS_HIGH, AL_UP)], [0.4, merge(torso(0, 0.2), LB_AIR, AS_LOW, AL_SPREAD)], [0.9, BR_STANCE[3]]], extra: { special: 'brdai', approach: 0, vy: [0.1, 0], ring: 0.4 } });
mv({ id: 'br_hop', name: 'Hợp Nhất Sáng Tạo', vi: 'Gộp Mọi Cấu Trúc Thành Một Đòn — Sát Thương Theo Số Công Trình', style: 3, dur: 1.2, cancel: 0.86, skill: true, cd: 8, keys: [[0, merge(torso(0, 0), LB_SEAT, AS_GUARD, AL_UP)], [0.5, merge(torso(0, -0.2), LB_SEAT, AS_HIGH, AL_UP)], [0.78, merge(torso(0, 0.4), LB_SEAT, AS_THRUST, AL_PALM)], [1.2, BR_STANCE[3]]], extra: { special: 'brhop', approach: 0, ring: 0.78 } });
mv({ id: 'br_ult', name: 'Ōgi: Hiraṇyagarbha · Khai Sinh Tiểu Vũ Trụ', vi: 'Quả Trứng Vàng Vũ Trụ — Hoa Sen, Tinh Vân, Hình Học Hội Tụ Thành Đại Khai Sinh', dur: 0.1, cancel: 0.1, keys: [[0, B1]] });

const BR_CHAINS = { base: ['br_j1', 'br_j2', 'br_j3', 'br_j4'], rush: ['br_r1', 'br_r2', 'br_r3', 'br_r1'], side: ['br_s1', 'br_s2', 'br_s3', 'br_s1'], air: ['br_a1', 'br_a2', 'br_a3', 'br_a4'] };
const BR_HUD_SKILLS = [{ id: 'br_kiem', key: 'K' }, { id: 'br_tru', key: '→K' }, { id: 'br_sen', key: '←K' }, { id: 'br_tay', key: 'Lướt+K' }, { id: 'br_dai', key: 'Không+K' }, { id: 'br_hop', key: 'Giữ K' }];
const BR_COST: Record<string, number> = { br_kiem: 10, br_tru: 20, br_sen: 14, br_tay: 26, br_dai: 45 };
export const BR_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Gậy Sen & Chưởng (J)', items: BR_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Tiến Bộ (→ + J)', items: [{ input: '→ J ×1', id: 'br_r1' }, { input: '→ J ×2', id: 'br_r2' }, { input: '→ J ×3', id: 'br_r3' }] },
  { group: 'Hộ Phương (↔ + J)', items: [{ input: '↔ J ×1', id: 'br_s1' }, { input: '↔ J ×2', id: 'br_s2' }, { input: '↔ J ×3', id: 'br_s3' }] },
  { group: 'Trên Không', items: [{ input: 'Air J ×1-3', id: 'br_a1' }, { input: 'Air J ×3', id: 'br_a3' }, { input: 'Air J ×4', id: 'br_a4' }] },
  { group: 'Hộ Pháp & Phản Kích', items: [{ input: '← J (đúng nhịp)', id: 'br_phan' }, { input: 'J sau khi đỡ chuẩn', id: 'br_phankich' }, { input: 'J sau khi lướt / chạy', id: 'br_ap' }, { input: 'Giữ J', id: 'br_nhat' }] },
  { group: 'Bốn Mặt Bốn Hướng (K)', items: BR_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
  { group: 'Tuyệt Kỹ', items: [{ input: 'F / L khi đầy Ōgi', id: 'br_ult' }] },
];

// ============================================================================================ constructs
type CKind = 'blade' | 'pillar' | 'lotus' | 'arm';
const FACE_NAME = ['ĐÔNG · RIG · TẤN CÔNG', 'NAM · YAJUR · PHÒNG THỦ', 'TÂY · SAMA · KIỂM SOÁT', 'BẮC · ATHARVA · TRIỆU HỒI'];
class Construct implements Minion {
  alive = true; age = 0; radius: number; hp: number; life: number; readonly group = new THREE.Group(); fireT = 0.6; phase = 0; state: 'idle' | 'fly' = 'idle'; vel = new THREE.Vector3(); slamT = 0.8; open = 0; lot?: ReturnType<typeof lotus>;
  constructor(readonly owner: Brahma, readonly kind: CKind, public pos: THREE.Vector3, life: number, hp: number, radius: number) {
    this.life = life; this.hp = hp; this.radius = radius; this.group.position.copy(pos); owner.layer.scene.add(this.group);
    const mat = (c: number, o = 0.8, k = 1.9) => ADD(c, o, k);
    const mk = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.group) => { const x = new THREE.Mesh(geo, m); x.userData.ownGeo = x.userData.ownMat = true; parent.add(x); return x; };
    if (kind === 'blade') { mk(new THREE.OctahedronGeometry(0.28, 0), mat(PALE)).scale.set(0.5, 0.5, 2.6); mk(new THREE.OctahedronGeometry(0.4, 0), mat(GOLD, 0.35, 1.4)).scale.set(0.5, 0.5, 2.8); }
    if (kind === 'pillar') {
      const cyl = new THREE.CylinderGeometry(0.34, 0.5, 5.4, 6, 1, true); cyl.translate(0, 2.7, 0); mk(cyl, mat(GOLD, 0.6, 1.8));
      mk(new THREE.CylinderGeometry(0.1, 0.1, 5.4, 6, 1, true).translate(0, 2.7, 0), mat(0xffffff, 0.9, 2.4));
      const ring = mk(new THREE.RingGeometry(2.6, 3.2, 40), mat(GOLD, 0.45, 1.6)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.name = 'sigil';
      const top = mk(new THREE.OctahedronGeometry(0.5, 0), mat(PALE)); top.position.y = 5.7; top.name = 'top'; mk(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: GOLD, wireframe: true, transparent: true, opacity: 0.8 }), top);
    }
    if (kind === 'lotus') { this.lot = lotus(1.7, 2, LOTUS, GOLD); this.group.add(this.lot.group); this.lot.group.rotation.x = -1.35; this.lot.group.position.y = 1.6; }
    if (kind === 'arm') {
      const fore = mk(new THREE.BoxGeometry(0.7, 5, 0.7), mat(GOLD, 0.75, 1.9)); fore.position.y = 2.5; const hand = mk(new THREE.BoxGeometry(1.6, 0.5, 1.4), mat(PALE, 0.85, 2.1)); hand.position.y = 5.1; hand.name = 'hand';
      for (let i = 0; i < 4; i++) { const f = mk(new THREE.BoxGeometry(0.28, 0.9, 0.3), mat(PALE, 0.85, 2.1)); f.position.set(-0.55 + i * 0.37, 5.7, 0); }
      this.group.scale.y = 0.01;
    }
    this.phase = kind === 'lotus' ? owner.g.combatRange(0, 6.28) : Math.random() * 6.28;
  }
  hit(by: Player, dmg: number, dir: THREE.Vector3) { void by; void dir; if (!this.alive) return; this.hp -= dmg; this.owner.g.fx.sparks(this.pos.clone().setY(this.pos.y + 1.2), 8, PALE, 7, 0.05); this.owner.g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), dmg, 'hit'); audio.clang(); if (this.hp <= 0) this.destroy(true); }
  destroy(fx: boolean) { if (!this.alive) return; this.alive = false; if (fx) { const g = this.owner.g; g.fx.burst(this.pos.clone().setY(this.pos.y + 1), [GOLD, PALE, LOTUS], 20); g.fx.ring(this.pos, 3, GOLD, 0.3, 0.1); this.owner.gainCre(this.kind === 'lotus' ? 4 : 2); } this.group.removeFromParent(); this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.userData.ownGeo) m.geometry?.dispose(); if (m.userData.ownMat) (m.material as THREE.Material)?.dispose(); }); }
  get solid() { return this.kind === 'pillar' || this.kind === 'lotus'; }
  update(dt: number) {
    if (!this.alive) return;
    const o = this.owner, g = o.g; this.age += dt;
    const fade = Math.min(1, this.age * 4, (this.life - this.age) * 2.5);
    if (this.age >= this.life) { this.destroy(true); return; }
    this.group.position.copy(this.pos);
    if (this.kind === 'blade') {
      const foe = o.hostile;
      if (this.state === 'idle') {
        const a = g.time * 2.4 + this.phase; o.center(_a); this.pos.set(_a.x + Math.cos(a) * 2, _a.y + 0.5 + Math.sin(a * 2) * 0.3, _a.z + Math.sin(a) * 2);
        this.group.rotation.set(0, -a, 0); this.fireT -= dt;
        if (foe && this.fireT <= 0 && o.distTo(foe) < 9 && o.state !== 'ult') { this.state = 'fly'; this.vel.copy(foe.center(_b)).sub(this.pos).normalize().multiplyScalar(22); this.age = Math.max(this.age, this.life - 1.4); audio.swing(1.3); }
      } else {
        this.pos.addScaledVector(this.vel, dt); this.group.lookAt(_a.copy(this.pos).add(this.vel));
        if (Math.random() < dt * 40) g.fx.glow.spawn(this.pos.x, this.pos.y, this.pos.z, 0, 0, 0, 0.3, 0.12, PALE, 0, 1, { kind: P_EMBER, hdr: 2.4 });
        for (const e of o.foes) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < e.radius + 0.8 && Math.abs(this.pos.y - (e.pos.y + 1)) < 1.8) {
          if (o.strike(e, 7, 3, 1, 'light', this.vel.clone().setY(0).normalize(), 'heavy', 0.04, 0.3, true)) { g.fx.star(e.center(_c), PALE, 2.4, 0.12, 4); g.fx.sparks(e.center(_c), 8, GOLD, 8, 0.05); }
          this.destroy(true); return;
        }
        if (this.pos.y < o.floorAt(this.pos) + 0.2) this.destroy(true);
      }
    } else if (this.kind === 'pillar') {
      const top = this.group.getObjectByName('top'), sig = this.group.getObjectByName('sigil');
      if (top) { top.rotation.y += dt * 2; top.position.y = 5.7 + Math.sin(g.time * 2 + this.phase) * 0.15; }
      this.group.scale.set(1, Math.min(1, this.age * 3 + 0.05), 1); if (sig) (sig as THREE.Mesh).scale.setScalar(0.4 + Math.min(0.6, this.age * 2));
      // sigil: slows the foe, feeds the creator
      for (const e of o.foes) if (e instanceof Player && e.alive && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 3.2 && e.state !== 'ult') { e.slowT = Math.max(e.slowT, 0.25); e.slowAmt = 0.3; }
      if (Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 3.2) o.gainCre(dt * 2.5);
    } else if (this.kind === 'lotus') {
      this.open = Math.min(1, this.open + dt * 3.5); this.lot?.setOpen(this.open, g.time); this.group.rotation.y += dt * 0.6;
      for (let i = g.projs.length - 1; i >= 0; i--) { const p = g.projs[i]; if (!g.hostileProjectile(p, o) || p.pos.distanceTo(this.pos.clone().setY(p.pos.y)) > this.radius + 0.9) continue; g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); g.damageNumber(p.pos.clone().setY(p.pos.y + 0.8), 0, 'info', 'SEN CHẮN!'); this.hp -= 8; o.gainCre(3); audio.shieldHit?.(); if (this.hp <= 0) { this.destroy(true); return; } }
    } else if (this.kind === 'arm') {
      this.group.scale.y = Math.min(1, this.age * 3); this.slamT -= dt;
      const hand = this.group.getObjectByName('hand'); if (hand) hand.rotation.z = Math.sin(g.time * 3) * 0.1;
      if (this.slamT <= 0) {
        this.slamT = 1.0; audio.boom(); g.shake(0.35); g.fx.ring(this.pos, 4.4, GOLD, 0.35, 0.1); g.fx.crack(this.pos.clone().setY(this.pos.y), 2.4, GOLD); g.fx.debris(this.pos, 8, 0x6a5a38);
        this.group.scale.y = 0.55; this.age = Math.max(this.age, 0.35);
        for (const e of o.foes) if (e.alive && e.state !== 'ult' && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 2.6 + e.radius) o.strike(e, 8, 5, 6, 'knock', _a.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize().clone(), 'heavy', 0.08, 0.5, true);
      }
    }
    this.group.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && (x as THREE.Mesh).isMesh) { m.userData.o ??= m.opacity; m.opacity = m.userData.o * fade; } });
  }
}

/**
 * Brahma — the architect.
 *  • Sáng Tạo (Creation): regenerates faster the more structures he keeps alive; spent to *place* things.
 *  • Four faces = four functions (K by direction): East/Rig — blades (attack) · South/Yajur — lotus shield (defence) · West/Sama — light pillars
 *    with a slowing sigil (control) · North/Atharva — arm of creation (summon). Air K: Tứ Phương Trận raises four pillars around the foe.
 *  • Structures are real: pillars & lotus walls push the foe out and stop shots, blades hunt, arms slam, and any two pillars become a crystal
 *    lattice whose beam burns whoever crosses it. Hold K fuses every structure into one weapon: damage scales with how many he kept alive.
 *  • Ōgi: Hiraṇyagarbha — the golden egg, nebula, rotating geometry and a cosmic lotus converge, four pillars are erected, then the universe is born.
 */
export class Brahma extends Player {
  bm: BrahmaModel;
  cre = 40; face = 0;
  readonly layer: Layer;
  cons: Construct[] = [];
  private faceA = 0; private lines: ReturnType<typeof beamMesh>[] = []; private lineT = 0; private lastHitT = -9; private tempo = 0; private eyeT = 0;
  get ultimateSeed() { return this.ultEgg; }
  get ultimateLotus() { return this.ultLotus?.group ?? null; }
  private ultHold = new CinematicHold(); private ultOpp: Target | null = null; private ultEgg: THREE.Group | null = null; private ultNeb: THREE.Object3D | null = null; private ultLotus: ReturnType<typeof lotus> | null = null;
  private fuse: { p: THREE.Vector3; n: number } | null = null;

  constructor(g: Game) {
    super(g);
    this.bm = this.m as BrahmaModel;
    this.char = 'brahma'; this.maxHp = 260; this.hp = 260;
    this.walkSpeed = 6.0; this.runSpeed = 8.8; this.radius = 0.6; this.height = 2.25;
    this.auraCols = [GOLD, LOTUS]; this.chargeStyle = 3;
    this.chargeMoves = { atk: 'br_nhat', skl: 'br_hop' }; this.chargeTimes = { atk: 0.7, skl: 0.55 };
    this.hudSkills = BR_HUD_SKILLS; this.hurtDur = 0.34;
    this.introQuote = 'Từ ta, vạn vật khởi sinh. Hôm nay ta dựng nên chiến trường này.';
    this.winQuotes = ['Mọi kết thúc là một khởi đầu ta đã viết sẵn.', 'Bốn phương đều thuộc về sáng tạo.', 'Hãy học lấy Veda — và sinh ra lần nữa.'];
    this.layer = new Layer(g.fx.scene);
  }
  protected build(): HeroModel { return buildBrahma(); }
  protected trailColors(): number[] { return [GOLD, PALE]; }
  protected trailInk() { return false; }
  stance(s: number): Pose { return BR_STANCE[s] ?? BR_STANCE[1]; }
  protected locoPose(phase: number, speed01: number): Pose { return merge(brahmaLocomotion(phase, speed01), { head: [0.02, 0, 0] }); }
  protected chargePose(): Pose { return BR_CHARGE; }
  protected dodgePose(back: boolean): Pose { return back ? BR_DODGE_BACK : BR_DODGE_FWD; }
  protected onDodgeStart() { this.g.fx.ring(this.pos, 1.7, GOLD, 0.25, 0.08); }
  protected onDodgeTick(dt: number) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.045; this.g.fx.ghost(this.root, DEEP, 0.22, 0.35); } }
  override updateSpirit() { /* none */ }
  override setVisible(v: boolean) { this.root.visible = v; this.m.spirit.visible = false; if (!v) this.clearFx(); }
  override applyStyle(s: number, force = false) { if (s === this.style && !force) return; const prev = this.style; this.style = s; const sw = this.m.swords[0], grip = this.m.rig.gripR; if (sw.group.parent !== grip) { grip.add(sw.group); sw.group.position.set(0, 0, 0); sw.group.rotation.set(0, 0, 0); } if (!force && prev === 0 && s > 0) audio.draw(); }
  protected override updateTrails(act: boolean) { const sw = this.m.swords[0]; const b = sw.base.getWorldPosition(_a), tp = sw.tip.getWorldPosition(_b); this.trails[0]?.push(b, tp, act && this.style >= 1); this.trails[1]?.push(_c.copy(b).lerp(tp, 0.5), _d.copy(tp).addScaledVector(_d.copy(tp).sub(b).normalize(), 0.4), act && this.cons.length >= 3); }

  override get resource(): Resource { return { v: this.cre, max: 100, label: `SÁNG TẠO · ${FACE_NAME[this.face]} · ${this.cons.length} CÔNG TRÌNH`, color: '#ffc84a', hot: this.cons.length >= 3 || this.cre >= 60 }; }
  override get statusText(): string | null { const n = this.cons.length; if (n >= 2) return `${n} công trình: hồi Sáng Tạo +${(2 + n * 1.8).toFixed(1)}/s · giữ K để Hợp Nhất (${Math.min(60, 10 + 7 * n)} sát thương)`; return null; }
  override get duelAttachments() { const m = this.bm; return { posed: [m.swords[0].group, m.beard, m.scarf, m.robe, m.veda, m.beads] }; }
  gainCre(a: number) { if (this.state !== 'ult') this.cre = Math.min(100, this.cre + a); }
  private clearFx() { this.cons.forEach((c) => c.destroy(false)); this.cons.length = 0; this.layer.clear(); this.lines = []; this.fuse = null; this.ultEgg = null; this.ultNeb = null; this.ultLotus = null; }
  override reset(x = 0, z = 4, yaw = Math.PI) { super.reset(x, z, yaw); this.clearFx(); this.ultHold.clear(); this.ultOpp = null; this.ultTargets = []; this.cre = 40; this.face = 0; this.tempo = 0; this.moodDim = 0; this.minions = []; }
  override threat(px: THREE.Vector3): number {
    let best = super.threat(px);
    for (const c of this.cons) if (c.alive && c.kind === 'blade' && c.state === 'fly') { const rx = px.x - c.pos.x, rz = px.z - c.pos.z, al = rx * c.vel.x + rz * c.vel.z; if (al > 0 && Math.hypot(rx, rz) < 7) best = Math.min(best, Math.hypot(rx, rz) / 22); }
    return best;
  }

  // ------------------------------------------------------------ placing structures
  private place(kind: CKind, at: THREE.Vector3, life: number, hp: number, r: number) {
    const g = this.g;
    if (!g.tower && Math.hypot(at.x, at.z) > g.world.limit - 0.5) at.multiplyScalar((g.world.limit - 0.6) / Math.hypot(at.x, at.z));
    at.y = this.floorAt(at);
    const c = new Construct(this, kind, at.clone(), life, hp, r);
    this.cons.push(c); this.minions.push(c);
    if (this.cons.length > 8) { const old = this.cons.find((x) => x.kind !== 'blade') ?? this.cons[0]; old.destroy(true); }
    g.fx.ring(at, kind === 'pillar' ? 4 : 2.6, GOLD, 0.35, 0.08); audio.charge();
    if (kind === 'pillar') { g.fx.crack(at.clone(), 2.6, GOLD); lightColumn(this.layer, at.clone(), 0.9, 8, GOLD, 0.6); g.world.tint(at.x, at.z, 3, DEEP, 0.4, 0.05); g.world.deform(at.x, at.z, 2.4, 0.4, 5, 'dent'); }
    return c;
  }
  private setFace(f: number) { if (f === this.face) return; this.face = f; this.eyeT = 0.6; audio.charge(); this.g.fx.star(this.center(_a).clone().setY(this.pos.y + 2.4), GOLD, 3, 0.15, 4); }
  /** crystal lattice: any two pillars within 12 m become a beam that burns what crosses it */
  private updateLattice(dt: number) {
    const g = this.g, pil = this.cons.filter((c) => c.alive && c.kind === 'pillar' && c.age > 0.3);
    const pairs: [Construct, Construct][] = [];
    for (let i = 0; i < pil.length; i++) for (let j = i + 1; j < pil.length; j++) if (pil[i].pos.distanceTo(pil[j].pos) < 12.5) pairs.push([pil[i], pil[j]]);
    while (this.lines.length < pairs.length && this.lines.length < 8) { const b = beamMesh(GOLD, 0xffffff); this.layer.add(b.group, Infinity); this.lines.push(b); }
    this.lineT -= dt;
    this.lines.forEach((b, i) => {
      const p = pairs[i]; b.group.visible = !!p; if (!p) return;
      const a = _a.copy(p[0].pos).setY(p[0].pos.y + 2.4), c = _b.copy(p[1].pos).setY(p[1].pos.y + 2.4);
      b.set(a.clone(), c.clone(), 0.09 + 0.03 * Math.sin(g.time * 14 + i));
      if (this.lineT <= 0) for (const e of this.foes) {
        if (!e.alive || e.state === 'ult') continue;
        const seg = _c.copy(p[1].pos).sub(p[0].pos).setY(0), L = seg.length(); seg.normalize();
        const rel = _d.set(e.pos.x - p[0].pos.x, 0, e.pos.z - p[0].pos.z), al = rel.dot(seg);
        if (al < 0 || al > L || Math.abs(rel.x * seg.z - rel.z * seg.x) > 0.9 + e.radius * 0.5 || e.pos.y - p[0].pos.y > 2.6) continue;
        if (burn(g, this, e, 2.6, seg.clone())) { g.fx.sparks(e.center(_a), 5, GOLD, 7, 0.05); if (e instanceof Player) { e.slowT = Math.max(e.slowT, 0.4); e.slowAmt = 0.45; } if (Math.random() < 0.25) g.damageNumber(e.pos.clone().setY(e.pos.y + 2.5), 0, 'info', 'MẠNG TINH THỂ'); }
      }
    });
    if (this.lineT <= 0) this.lineT = 0.4;
  }
  private updateSolids() {
    for (const c of this.cons) {
      if (!c.alive || !c.solid || c.age < 0.25) continue;
      for (const e of this.foes) {
        if (!e.alive || e.state === 'ult' || Math.abs(e.pos.y - c.pos.y) > 3) continue;
        const rx = e.pos.x - c.pos.x, rz = e.pos.z - c.pos.z, d = Math.hypot(rx, rz), min = c.radius + e.radius;
        if (d < min && d > 0.001) { e.pos.x = c.pos.x + (rx / d) * min; e.pos.z = c.pos.z + (rz / d) * min; if (e.vel) { const vn = e.vel.x * rx / d + e.vel.z * rz / d; if (vn < 0) { e.vel.x -= (rx / d) * vn; e.vel.z -= (rz / d) * vn; } } }
      }
    }
  }

  protected override onStrikeLanded(e: Target, d: number, dir: THREE.Vector3) {
    const g = this.g; void e; void dir; if (this.state === 'ult') return;
    let gain = 2 + d * 0.08;
    if (g.time - this.lastHitT < 1.0) { this.tempo = Math.min(5, this.tempo + 1); gain += this.tempo * 0.4; } else this.tempo = 0;
    this.lastHitT = g.time; if (this.move?.finisher) gain += 3; this.gainCre(gain);
  }
  protected override hitFx(h: HitDef) {
    super.hitFx(h);
    const g = this.g, fw = this.facing(), at = this.pos.clone().addScaledVector(fw, Math.min(3, h.range * 0.6)).setY(this.pos.y + 1.2);
    if (h.vfx === 'petal') { g.fx.burst(at, [LOTUS, 0xffffff, GOLD], 16); g.fx.ring(at, 2.4, LOTUS, 0.3, 0, true); }
    if (h.vfx === 'four') for (let i = 0; i < 4; i++) { const a = this.yaw + i * PI2; g.fx.dashLine(this.pos.clone(), this.pos.clone().add(new THREE.Vector3(Math.sin(a) * 5, 0, Math.cos(a) * 5)), this.theme, 1.0); }
    if (h.vfx === 'mandala') g.fx.runeCircle(() => this.pos, 0.5, GOLD, 2.8);
    if (h.dmg >= 14) g.fx.pressureLines(this.pos.clone().setY(this.pos.y + 1.2), this.facing(), 8, GOLD, 1.4);
  }
  protected override tryCustomDefense(dmg: number, dir: THREE.Vector3, _big: boolean, _kb: number, _up: number, fromProj = false, attacker?: Target): boolean {
    const g = this.g;
    if (this.state === 'attack' && this.move?.special === 'brparry' && this.mt >= 0.03 && this.mt <= 0.44 && !this.fired.has('par')) {
      this.fired.add('par'); audio.clang(); audio.perfect(); g.hitstop(0.12); g.shake(0.5); g.flash(0.3); g.slowmo(0.3, 0.4);
      const c = this.center(_c).clone().addScaledVector(this.facing(_d), 1.3); c.y += 0.3; g.fx.clash(c, this.theme, attacker instanceof Player ? attacker.theme : this.theme); g.fx.ring(this.pos, 5, GOLD, 0.4, 0.1); g.fx.sparks(c, 18, PALE, 11, 0.07);
      g.callout('TỨ DIỆN HỘ PHÁP!', fromProj ? 'Hóa giải đòn tầm xa — sen dựng lên' : 'Đỡ chuẩn — Liên Hoa Thuẫn tự dựng, phản kích mở ra', 'perfect', this === g.player ? 'p' : 'b');
      if (attacker instanceof Player && !fromProj) attacker.recoil(dir.clone().negate().setY(0).normalize(), 0.5, 6);
      this.gainCre(dmg * 0.4 + 20); this.invulnT = 0.45; this.counterT = 1.8; this.place('lotus', this.pos.clone().addScaledVector(this.facing(_d), 2.4), 7, 36, 1.5); this.setFace(1);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ selection
  override selectAttack(): string {
    const g = this.g;
    if (!this.grounded) { const id = BR_CHAINS.air[Math.min(this.airStep, 3)]; this.airStep++; return id; }
    if (this.counterT > 0) { this.counterT = 0; return 'br_phankich'; }
    const rel = this.intent();
    if (g.time - this.lastDodge < 0.42 || this.sprinting) return 'br_ap';
    const inChain = this.state === 'attack' || g.time - this.lastAtkEnd < 0.6;
    if (!inChain) this.chainStep = 0;
    if (rel === 'back') return 'br_phan';
    const chain = rel === 'fwd' ? 'rush' : rel === 'side' ? 'side' : 'base';
    const id = BR_CHAINS[chain][this.chainStep]; this.chainStep = (this.chainStep + 1) % 4; return id;
  }
  private afford(id: string) { return id === 'br_hop' ? this.cons.length >= 2 : (BR_COST[id] ?? 0) <= this.cre; }
  override selectSkill(): string | null {
    let id: string;
    if (!this.grounded) id = 'br_dai';
    else if (this.sprinting || this.g.time - this.lastDodge < 0.45) id = 'br_tay';
    else { const r = this.intent(); id = r === 'fwd' ? 'br_tru' : r === 'back' ? 'br_sen' : 'br_kiem'; }
    if ((this.cds[id] || 0) > 0 || !this.afford(id)) { if (!this.grounded) return null; const alt = ['br_kiem', 'br_sen', 'br_tru', 'br_tay'].find((k) => (this.cds[k] || 0) <= 0 && this.afford(k)); if (!alt) return null; id = alt; }
    return id;
  }
  override startMove(id: string) {
    const g = this.g, cost = BR_COST[id] ?? 0;
    if (id === 'br_hop' && this.cons.length < 2) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'CẦN ≥ 2 CÔNG TRÌNH'); return; }
    if (cost > 0 && this.cre < cost) { audio.ui(); g.flashSkillFail(); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', `CẦN ${cost} SÁNG TẠO`); return; }
    if (cost > 0) this.cre -= cost;
    super.startMove(id);
  }

  protected override moveStarted(mv: MoveDef) {
    const g = this.g, f: Record<string, number> = { br_kiem: 0, br_sen: 1, br_tru: 2, br_tay: 3 };
    if (f[mv.id] !== undefined) this.setFace(f[mv.id]);
    if (mv.special === 'brhop' || mv.special === 'brom') { audio.charge(); g.fx.chargeIn(this.pos, GOLD, 5, 3.2); }
    this.fuse = null;
  }
  protected override moveTick(mv: MoveDef, t: number, prevT: number, dt: number) {
    const g = this.g, fw = this.facing(new THREE.Vector3()), o = this.hostile; void prevT;
    const first = mv.hits?.[0]?.t ?? 0.3;
    switch (mv.special) {
      case 'brstep': if (t >= first && prevT < first) { g.fx.ring(this.pos, 2.2, GOLD, 0.2, 0.08); g.fx.dustPuff(this.pos, 4, 0xa08a50, 1); } break;
      case 'brquad': if (t >= first && !this.fired.has('q')) { this.fired.add('q'); audio.boom(); for (let i = 0; i < 4; i++) { const a = this.yaw + i * PI2, p = this.pos.clone().add(new THREE.Vector3(Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5)); g.fx.crack(this.groundPoint(p), 2.2, GOLD); lightColumn(this.layer, this.groundPoint(p.clone()), 0.5, 6, i % 2 ? LOTUS : GOLD, 0.6); } g.fx.ring(this.pos, 8, GOLD, 0.5, 0.1); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.0, 1.4, 0.5); shockDome(this.layer, this.pos.clone(), 5, GOLD, 0.45); } break;
      case 'brslam': if (t >= 0.36 && !this.fired.has('sl')) { this.fired.add('sl'); const at = this.groundPoint(this.pos.clone().addScaledVector(fw, 3)); g.fx.ring(at, 7, GOLD, 0.5, 0.1); g.post.shockAt(at.clone().setY(at.y + 0.5), 1.0, 1.4, 0.5); audio.boom(); g.shake(0.7); this.place('pillar', at, 9, 30, 0.95); this.setFace(2); } break;
      case 'brom': if (t >= 0.6 && !this.fired.has('om')) { this.fired.add('om'); audio.gong(); g.flash(0.5); g.shake(0.8); for (let i = 0; i < 3; i++) g.fx.ring(this.pos, 4 + i * 2.6, i % 2 ? PALE : GOLD, 0.4 + i * 0.12, 0.1 + i * 0.1); glyphHalo(this.layer, () => this.pos, 1.4, 2.4, 6, GOLD, '#ffd870', 1.6, 2, 0.9); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 1.4, 1.5, 0.7); for (let i = g.projs.length - 1; i >= 0; i--) { const p = g.projs[i]; if (!g.hostileProjectile(p, this) || p.pos.distanceTo(this.pos) > 9) continue; g.fx.dissipate(p.pos, p.kind); g.fx.removeObj(p.mesh); g.projs.splice(i, 1); } this.gainCre(10); } break;
      case 'brkiem': if (t >= 0.26 && !this.fired.has('k')) { this.fired.add('k'); for (let i = 0; i < 3; i++) { const c = this.place('blade', this.pos.clone().setY(this.pos.y + 1.4), 8, 8, 0.6); c.phase = (i / 3) * 6.28; c.fireT = 0.5 + i * 0.35; } glyphHalo(this.layer, () => this.pos, 1.2, 2.2, 4, GOLD, '#ffd870', 1.6, 1.8, 0.7); g.fx.ring(this.pos, 4, GOLD, 0.4, 0.9); } break;
      case 'brtru': if (t >= 0.3 && !this.fired.has('p')) { this.fired.add('p'); const p = o ? o.pos.clone().addScaledVector(this.dirTo(o), -2.2).addScaledVector(_a.set(fw.z, 0, -fw.x), 1.6) : this.pos.clone().addScaledVector(fw, 6); if (o && this.distTo(o) > 11) p.copy(this.pos).addScaledVector(fw, 8); this.place('pillar', p, 9, 30, 0.95); g.callout('TRỤ QUANG', 'Sama Veda — chặn đường, ấn trận làm chậm', 'skill', this === g.player ? 'p' : 'b'); } break;
      case 'brsen': if (t >= 0.24 && !this.fired.has('s')) { this.fired.add('s'); this.place('lotus', this.pos.clone().addScaledVector(fw, 2.5), 8, 40, 1.6); g.fx.ring(this.pos, 4, LOTUS, 0.4, 0.1); } break;
      case 'brtay': if (t >= 0.3 && !this.fired.has('a')) { this.fired.add('a'); const p = o ? o.pos.clone().addScaledVector(o.vel, 0.3) : this.pos.clone().addScaledVector(fw, 5); this.place('arm', p, 4.4, 24, 1.2); g.callout('SÁNG THẾ THỦ', 'Atharva Veda — cánh tay năng lượng giáng xuống', 'skill', this === g.player ? 'p' : 'b'); } break;
      case 'brdai': if (t >= 0.4 && !this.fired.has('d')) {
        this.fired.add('d'); const c = (o ? o.pos : this.pos.clone().addScaledVector(fw, 6)).clone();
        for (let i = 0; i < 4; i++) { const a = i * PI2 + Math.PI / 4; this.place('pillar', c.clone().add(new THREE.Vector3(Math.sin(a) * 4.6, 0, Math.cos(a) * 4.6)), 10, 30, 0.95); }
        g.callout('TỨ PHƯƠNG TRẬN', 'Bốn trụ bốn hướng — mạng tinh thể khép lại', 'skill', this === g.player ? 'p' : 'b'); g.flash(0.4); g.shake(0.6); g.fx.ring(c, 8, GOLD, 0.6, 0.1); audio.gong();
      } break;
      case 'brhop': {
        const live = this.cons.filter((x) => x.alive);
        if (t >= 0.2 && !this.fuse) { this.fuse = { p: this.pos.clone().addScaledVector(fw, 3).setY(this.pos.y + 1.7), n: live.length }; audio.charge(); }
        if (this.fuse && t < 0.78) for (const c of live) { c.state = 'idle'; c.life = 99; c.pos.lerp(this.fuse.p, Math.min(1, dt * 5)); c.group.scale.setScalar(Math.max(0.2, 1 - t * 0.8)); }
        if (this.fuse && t >= 0.2 && t < 0.78 && Math.random() < dt * 40) g.fx.chargeIn(this.fuse.p.clone(), PALE, 3, 3);
        if (t >= 0.78 && !this.fired.has('h')) {
          this.fired.add('h'); const n = this.fuse?.n ?? 0, dmg = Math.min(60, 10 + 7 * n); this.fuse = null;
          audio.boom(); audio.gong(); g.flash(0.8); g.shake(1.0); g.post.impactFrame(0.07, GOLD);
          const from = this.pos.clone().setY(this.pos.y + 1.7), bm = beamMesh(GOLD, 0xffffff); this.layer.add(bm.group, 0.5, (k) => { bm.set(from.clone(), from.clone().addScaledVector(fw, 14), 0.4 + n * 0.12 * (1 - k)); });
          g.fx.ring(this.pos.clone().addScaledVector(fw, 3), 8, GOLD, 0.5, 0.1); g.post.shockAt(from.clone().addScaledVector(fw, 3), 1.4, 1.5, 0.7);
          for (const e of this.foes) { if (!e.alive || e.state === 'ult') continue; const rel = _a.set(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z), al = rel.dot(fw); if (al < 0 || al > 15 || Math.abs(rel.x * fw.z - rel.z * fw.x) > 2.0 + e.radius) continue; this.strike(e, dmg, 10, 5, 'knock', fw.clone(), 'huge', 0.12, 0.8, true); g.fx.lightning(e.pos.clone(), 10, GOLD); }
          for (const c of live) c.destroy(true); this.cons = []; this.minions = []; this.gainCre(4 * n); g.damageNumber(this.pos.clone().setY(this.pos.y + 2.6), 0, 'info', `HỢP NHẤT ×${n}`);
        }
        break;
      }
    }
    if (mv.special === 'brdive' && this.fired.has('land') && !this.fired.has('brland')) { this.fired.add('brland'); const P = this.groundPoint(this.pos.clone()); g.fx.crack(P, 3.4, GOLD); g.fx.ring(P, 7, GOLD, 0.5, 0.1); g.post.shockAt(P.clone().setY(P.y + 0.6), 1.1, 1.4, 0.6); audio.boom(); const L = lotus(3, 2, LOTUS, GOLD); this.layer.add(L.group, 0.9, (k, _d2, age) => { L.group.position.set(P.x, P.y + 0.1, P.z); L.setOpen(Math.min(1, k * 4), age); }); }
    if (mv.special === 'brcounter' && t >= 0.17 && !this.fired.has('cc')) { this.fired.add('cc'); g.fx.ring(this.pos, 6, LOTUS, 0.4, 0.1); }
  }

  // ------------------------------------------------------------ Ōgi: Hiraṇyagarbha
  startUlt() {
    const g = this.g; this.ultBaseY = this.floorAt();
    if (this.state === 'attack') this.finishDelayed();
    this.state = 'ult'; this.ultT = 0; this.ultIdx = 0; this.haki = 0; this.move = null; this.vel.set(0, 0, 0); this.fired.clear(); this.applyStyle(1);
    const o = this.cinematicTarget(); this.ultOpp = o; if (o && o.state !== 'ult') this.ultHold.take(o);
    if (o) { const d = this.dirTo(o); this.yaw = Math.atan2(d.x, d.z); if (this.distTo(o) > 9 && !g.tower) this.pos.copy(o.pos).addScaledVector(d, -5).setY(0); }
    g.callout(...ULTIMATES.brahma, 'ult', this === g.player ? 'p' : 'b'); g.speakMove('Hiraṇyagarbha'); g.cineShot('br_ult', this); g.say2(this, 'Hãy chứng kiến — một vũ trụ nhỏ khởi sinh trong lòng bàn tay ta.');
    audio.gong(); g.flash(0.5); g.fx.runeCircle(() => this.pos, 2, GOLD, 5); g.post.shockAt(this.pos.clone().setY(this.pos.y + 1), 0.9, 1.5, 0.7);
  }
  updateUlt(dt: number): Pose {
    const g = this.g; this.ultT += dt;
    const t = this.ultT, o = this.ultOpp, T1 = 2.0, T2 = T1 + 2.6, T3 = T2 + 1.2, T4 = T3 + 1.5;
    let pose: Pose = BR_STANCE[1]; this.moodDim = t < T4 ? Math.min(0.65, t * 0.7) : 0; this.moodCol = 0x140e02;
    if (t < T1) {
      if (t > 0.2 && !this.fired.has('e0')) {
        this.fired.add('e0'); audio.charge(); g.fx.ring(this.pos, 9, GOLD, 0.7); g.shake(0.3);
        const egg = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), ADD(PALE, 0.85, 2.2)); core.userData.ownGeo = core.userData.ownMat = true; egg.add(core);
        const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(GOLD).multiplyScalar(1.8), wireframe: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); shell.userData.ownGeo = shell.userData.ownMat = true; egg.add(shell);
        const oct = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(LOTUS).multiplyScalar(1.8), wireframe: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); oct.userData.ownGeo = oct.userData.ownMat = true; egg.add(oct);
        this.ultEgg = egg;
        this.layer.add(egg, Infinity, (_k, _d2, age) => {
          const k = Math.min(1, age / 1.4);
          const close = THREE.MathUtils.clamp((this.ultT - T2) / (T3 - T2), 0, 1);
          egg.position.set(this.pos.x, this.pos.y + 3.4, this.pos.z);
          if (o) egg.position.lerp(_a.copy(o.pos).setY(o.pos.y + 4.4), close * close * (3 - 2 * close));
          egg.scale.setScalar(Math.max(0.05, k * (1 + close * .66)));
          shell.rotation.set(age * 0.7, age * 1.1, 0); oct.rotation.set(age * -0.9, age * 0.6, age * 0.3);
          core.scale.setScalar(0.8 + Math.sin(age * 8) * 0.08);
        }, [[core.material, .79]]);
        const neb = nebula(900, 7, GOLD, LOTUS, 0.16); this.ultNeb = neb; this.layer.add(neb, Infinity, (_k, _d2, age) => { neb.position.set(this.pos.x, this.ultBaseY + 3.2, this.pos.z); neb.rotation.y = age * 0.6; neb.rotation.x = 0.3; neb.scale.setScalar(Math.min(1, age / 1.6)); });
        glyphHalo(this.layer, () => this.pos, 8, 3.2, 8, GOLD, '#ffd870', 1.8, 0.7, 0.9);
        const lt = lotus(5.5, 3, LOTUS, GOLD); this.ultLotus = lt; this.layer.add(lt.group, Infinity, (_k, _d2, age) => { lt.group.position.set(this.pos.x, this.ultBaseY + 0.08, this.pos.z); lt.setOpen(Math.min(1, age / 1.8) * (this.ultT > T2 ? 1 : 0.8), age); lt.group.rotation.y = age * 0.2; }, lt.veil);
      }
      if (t > 1.3 && !this.fired.has('e1')) { this.fired.add('e1'); audio.charge(); g.fx.ring(this.pos, 11, PALE, 0.6); g.flash(0.4); g.post.punch(0.6); g.fx.pillar(this.pos.clone(), GOLD, 1.1, 1.6, 14, .85); }
      g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 3), PALE, 4, 4); this.pos.y = this.ultBaseY + Math.min(1.0, t * 0.7); this.faceA += dt * 6; pose = merge(torso(0, -0.1), LB_SEAT, AL_SPREAD);
    } else if (t < T2) {
      // creation of structure: four pillars rise in the four directions, a pulse each
      const i = Math.min(3, Math.floor((t - T1) / 0.65));
      if (o && i >= this.ultIdx) {
        this.ultIdx = i + 1; const a = i * PI2 + Math.PI / 4, p = o.pos.clone().add(new THREE.Vector3(Math.sin(a) * 4.8, 0, Math.cos(a) * 4.8));
        this.setFace(i); this.place('pillar', p, 12, 40, 0.95); audio.boom(); g.fx.ring(o.pos, 5 + i * 2, i % 2 ? LOTUS : GOLD, 0.5, 0.1); g.shake(0.45); g.post.shockAt(o.center(_a).clone(), 0.9, 1.3, 0.5);
        g.fx.slash(o.pos, this.yaw + i, { roll: (i % 3) - 1, a0: -140, a1: 130, r: 3.4, w: 1.5, col: i % 2 ? LOTUS : GOLD }, 1.3, 1, { power: 0.9, theme: this.theme });
        this.strike(o, 8, 0.4, 0, 'light', this.dirTo(o), 'heavy', 0.03, 0.4); g.callout(`PHƯƠNG ${['ĐÔNG', 'NAM', 'TÂY', 'BẮC'][i]}`, ['Rig Veda', 'Yajur Veda', 'Sama Veda', 'Atharva Veda'][i], 'skill', this === g.player ? 'p' : 'b');
      }
      pose = merge(torso(0, 0), LB_SEAT, AL_SPREAD, i % 2 ? { armR: [-2.6, 0.2, -0.5], elbowR: [-0.4, 0, 0], handR: [1.2, 0, 0] } : { armL: [-2.6, -0.2, 0.5], elbowL: [-0.4, 0, 0] });
      if (o && !g.tower) { const d2 = this.dirTo(o); this.yaw = Math.atan2(d2.x, d2.z); }
      this.faceA += dt * 4; this.pos.y = this.ultBaseY + 1;
    } else if (t < T3) {
      const k = (t - T2) / (T3 - T2);
      if (!this.fired.has('g0')) { this.fired.add('g0'); g.cineShot('br_ultEnd', this); audio.charge(); g.flash(0.4); g.fx.ring(this.pos, 12, GOLD, 0.8); }
      this.pos.y = this.ultBaseY + 1 + 2.2 * Math.min(1, k * 1.5); g.fx.chargeIn(this.pos.clone().setY(this.pos.y + 1.4), PALE, 4, 3.4); this.faceA += dt * 12;
      pose = merge(torso(0, -0.3), LB_AIR, { armR: [-2.9, 0.2, -0.4], elbowR: [-0.3, 0, 0], handR: [1.4, 0, 0], armL: [-2.8, -0.2, 0.4], elbowL: [-0.3, 0, 0] });
    } else if (t < T4) {
      pose = merge(torso(0, 0.5), LB_SEAT, AS_THRUST, AL_PALM); this.pos.y = Math.max(this.ultBaseY, this.pos.y - dt * 5);
      if (!this.fired.has('imp') && o) {
        this.fired.add('imp'); const at = o.pos.clone();
        audio.boom(); audio.thunder(); audio.gong(); g.flash(1); g.shake(1.6); g.slowmo(0.2, 1.1); g.post.impactFrame(0.09, GOLD);
        for (const [r, c] of [[12, GOLD], [18, PALE], [7, 0xffffff], [24, LOTUS]] as [number, number][]) g.fx.ring(at, r, c, 0.9);
        g.fx.pillar(at.clone(), GOLD, 1.2, 3, 24, .90); g.fx.pillar(at.clone(), PALE, 0.9, 1.3, 24, .94); g.fx.pillar(at.clone(), LOTUS, 1.0, 2, 20, .86);
        g.world.deform(at.x, at.z, 6, 1, 6, 'dent'); g.world.blast(at, 26, 18); g.world.tint(at.x, at.z, 9, DEEP, 0.8, 0.02); g.post.shockAt(at.clone().setY(at.y + 1), 1.8, 1.5, 0.9);
        if (this.ultEgg) { this.layer.kill(this.ultEgg); this.ultEgg = null; }
        const big = nebula(1400, 12, GOLD, LOTUS, 0.22), lt = lotus(8, 3, LOTUS, GOLD);
        this.layer.add(big, 2.2, (k) => { big.position.set(at.x, at.y + 2, at.z); big.scale.setScalar(0.3 + k * 2.2); (big.material as THREE.PointsMaterial).opacity = 0.9 * (1 - k); big.rotation.y = k * 3; });
        this.layer.add(lt.group, 2.4, (k, _d2, age) => { lt.group.position.set(at.x, at.y + 0.1, at.z); lt.setOpen(Math.min(1, k * 4), age); lt.group.scale.setScalar(1 + k * 0.5); }, lt.veil);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28, p = at.clone().add(new THREE.Vector3(Math.cos(a) * 6, 0, Math.sin(a) * 6)); g.fx.crack(this.groundPoint(p.clone()), 3.2, GOLD); lightColumn(this.layer, this.groundPoint(p.clone()), 0.8, 14, i % 2 ? LOTUS : GOLD, 1.1, .86); }
        this.ultHold.release(o); this.strike(o, 86, 12, 14, 'launch', this.dirTo(o), 'huge', 0.02, 0.2);
        g.callout('ĐẠI KHAI SINH', 'Tiểu vũ trụ ra đời — bốn trụ ở lại, sáng tạo tràn đầy', 'perfect', this === g.player ? 'p' : 'b'); g.say2(this, 'Và từ tro tàn của hư vô… ánh sáng đầu tiên.');
        this.cre = 70;
      }
    } else {
      this.state = 'move'; this.invulnT = 0.5; this.fired.clear(); this.ultHold.clear(); this.moodDim = 0; this.applyStyle(0);
      // Keep the four playable pillars; remove only the cast's scenery.
      for (const prop of [this.ultEgg, this.ultNeb, this.ultLotus?.group]) if (prop) this.layer.kill(prop);
      this.ultEgg = null; this.ultNeb = null; this.ultLotus = null; this.ultOpp = null; this.pos.y = this.ultBaseY;
    }
    return pose;
  }

  protected override postUpdate(dt: number) {
    const g = this.g, tm = g.time, m = this.bm;
    this.layer.update(dt);
    for (const c of this.cons) c.update(dt);
    this.cons = this.cons.filter((c) => c.alive); this.minions = this.cons.slice();
    this.updateLattice(dt); this.updateSolids();
    // creation: passive + structures sustain the maker
    if (this.state !== 'ult') this.gainCre(dt * (2 + this.cons.length * 1.8));
    this.eyeT = Math.max(0, this.eyeT - dt);
    // four faces: the ring turns to the active direction
    const target = this.state === 'ult' ? this.faceA : -this.face * PI2;
    let d = target - m.faceRing.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    m.faceRing.rotation.y += d * Math.min(1, dt * 10);
    const sp = Math.hypot(this.vel.x, this.vel.z), atk = this.state === 'attack' ? 0.3 : 0, bright = 0.5 + this.cons.length * 0.12 + this.eyeT + (this.state === 'ult' ? 1 : 0);
    m.eyeMats.forEach((mm) => mm.emissive.setRGB(0.5 * bright, 0.4 * bright, 0.1 * bright));
    m.gemMats.forEach((mm) => mm.emissive.setRGB(0.6 * bright, 0.45 * bright, 0.06 * bright));
    m.extra.shL.rotation.set(-0.7 - atk, -0.1, 1.05); m.extra.elL.rotation.set(-1.2 + Math.sin(tm * 1.6) * 0.04, 0, 0);
    m.extra.shR.rotation.set(-0.8 - atk, 0.1, -1.1); m.extra.elR.rotation.set(-1.2 + Math.sin(tm * 1.8 + 1) * 0.04, 0, 0);
    m.veda.position.y = -0.44 + Math.sin(tm * 2) * 0.03; m.veda.rotation.y = tm * (0.6 + this.cons.length * 0.2);
    m.beads.children.forEach((b, i) => { const a = (b.userData.a ?? 0) + tm * (1.5 + this.cons.length * 0.4); b.position.set(Math.cos(a) * 0.17, Math.sin(a * 2 + i) * 0.04, Math.sin(a) * 0.17); });
    m.beard.rotation.x = 0.04 + Math.min(0.6, sp * 0.04) + Math.sin(tm * 2) * 0.03 + atk; m.scarf.rotation.x = 0.1 + Math.min(1, sp * 0.09) + Math.sin(tm * 3 + 1) * 0.04 + atk; m.robe.rotation.x = Math.sin(tm * 3) * 0.02 + Math.min(0.1, sp * 0.012);
    m.bud.rotation.z = tm * 1.4;
  }
}
void chakraDisc; void flameRing; void SAFF;
