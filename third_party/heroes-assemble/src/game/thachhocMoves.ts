import { add } from './moves';
import { merge, torso, L_STAND, L_TUCK, L_AIR, L_KICKBACK, L_LUNGE } from './poses';
import type { Pose, Joint, V3 } from './rig';
import type { Part } from './thachhocModel';

// ============================================================================================
//  ZENKU — THẠCH HỌC. Light on his feet, head always tilted: measuring, deciding. His body language is "working":
//  both hands near the chest while assembling, a quick flick when releasing. Combat tools are crude — the devices win.
// ============================================================================================

const L_SPRING: Pose = { thighL: [-0.5, 0.05, 0.12], kneeL: [0.8, 0, 0], footL: [-0.3, 0, -0.1], thighR: [0.28, -0.05, -0.14], kneeR: [0.42, 0, 0], footR: [-0.5, 0, 0.1], P: [0, -0.11, 0] };
const L_LOAD: Pose = { thighL: [-0.85, 0, 0.16], kneeL: [1.35, 0, 0], footL: [-0.5, 0, -0.1], thighR: [-0.3, 0, -0.16], kneeR: [1.2, 0, 0], footR: [-0.8, 0, 0.1], P: [0, -0.34, 0] };
const L_LUNGE_Z: Pose = { thighL: [-0.9, 0.05, 0.14], kneeL: [1.0, 0, 0], footL: [-0.15, 0, -0.1], thighR: [0.52, -0.05, -0.14], kneeR: [0.22, 0, 0], footR: [-0.65, 0, 0.1], P: [0, -0.2, 0.08] };
const L_CRAFT: Pose = { thighL: [-0.4, 0.05, 0.2], kneeL: [0.7, 0, 0], footL: [-0.25, 0, -0.14], thighR: [0.15, -0.05, -0.2], kneeR: [0.5, 0, 0], footR: [-0.4, 0, 0.14], P: [0, -0.14, 0] };

const A_IDLE: Pose = { armR: [-0.55, 0.25, -0.3], elbowR: [-1.1, 0, 0], handR: [0.2, 0, 0], armL: [-0.35, -0.15, 0.35], elbowL: [-0.9, 0, 0], handL: [0.2, 0, 0] };
const A_WR_PREP: Pose = { armR: [0.5, 0.6, -0.4], elbowR: [-1.0, 0, 0], handR: [0.2, 0, 0], armL: [-0.6, -0.3, 0.4], elbowL: [-1.2, 0, 0] };
const A_WR_SWING: Pose = { armR: [-1.5, -0.8, -0.1], elbowR: [-0.3, 0, 0], handR: [0.1, 0, 0], armL: [-0.4, -0.3, 0.5], elbowL: [-1.0, 0, 0] };
const A_OVER_PREP: Pose = { armR: [-2.9, 0.2, -0.3], elbowR: [-0.5, 0, 0], handR: [0.3, 0, 0], armL: [-2.6, -0.2, 0.3], elbowL: [-0.6, 0, 0] };
const A_OVER: Pose = { armR: [-0.5, 0.2, -0.3], elbowR: [-0.2, 0, 0], handR: [0.3, 0, 0], armL: [-0.6, -0.2, 0.3], elbowL: [-0.2, 0, 0] };
const A_THROW_BACK: Pose = { armR: [0.8, 0.2, -0.5], elbowR: [-0.8, 0, 0], handR: [0.3, 0, 0], armL: [-0.9, -0.3, 0.6], elbowL: [-0.9, 0, 0] };
const A_THROW: Pose = { armR: [-2.1, 0.15, -0.3], elbowR: [-0.2, 0, 0], handR: [-0.5, 0, 0], armL: [-0.3, -0.3, 0.7], elbowL: [-0.6, 0, 0] };
const A_BUILD: Pose = { armR: [-1.05, 0.5, -0.15], elbowR: [-1.55, 0, 0], handR: [0.2, 0, 0], armL: [-1.05, -0.5, 0.15], elbowL: [-1.55, 0, 0], handL: [0.2, 0, 0] };
const A_BUILD2: Pose = { armR: [-1.2, 0.4, -0.15], elbowR: [-1.3, 0, 0], handR: [0.5, 0, 0], armL: [-0.95, -0.55, 0.15], elbowL: [-1.7, 0, 0], handL: [-0.2, 0, 0] };
const A_RAISE: Pose = { armR: [-2.3, 0.1, -0.2], elbowR: [-0.2, 0, 0], handR: [0.2, 0, 0], armL: [-0.6, -0.3, 0.4], elbowL: [-1.2, 0, 0] };
const A_AIM2: Pose = { armR: [-1.5, 0.3, -0.1], elbowR: [-0.1, 0, 0], handR: [0.1, 0, 0], armL: [-1.4, -0.3, 0.1], elbowL: [-0.2, 0, 0], handL: [0.1, 0, 0] };
const A_SET: Pose = { armR: [-0.9, 0.3, -0.2], elbowR: [-0.5, 0, 0], handR: [0.4, 0, 0], armL: [-0.7, -0.3, 0.2], elbowL: [-0.5, 0, 0] };
const A_PLATE: Pose = { armR: [-0.7, 0.3, -0.3], elbowR: [-0.9, 0, 0], armL: [-1.45, -0.5, 0.3], elbowL: [-0.9, 0, 0], handL: [0.3, 0, 0] };
const A_WIDE: Pose = { armR: [-0.3, 0.1, -1.4], elbowR: [-0.15, 0, 0], handR: [0.4, 0, 0], armL: [-0.3, -0.1, 1.4], elbowL: [-0.15, 0, 0], handL: [0.4, 0, 0] };
const A_JAB: Pose = { armR: [-1.5, 0.1, -0.05], elbowR: [-0.1, 0, 0], handR: [0.15, 0, 0], armL: [-0.7, -0.3, 0.4], elbowL: [-1.4, 0, 0] };
const A_CHAMBER: Pose = { armR: [0.4, 0.3, -0.4], elbowR: [-2.0, 0, 0], handR: [0.3, 0, 0], armL: [-1.0, -0.3, 0.4], elbowL: [-1.2, 0, 0] };
const A_SLAM_UP: Pose = { armR: [-3.0, 0.2, -0.3], elbowR: [-0.3, 0, 0], armL: [-3.0, -0.2, 0.3], elbowL: [-0.3, 0, 0] };

export const THST: Record<number, Pose> = {
  0: merge(torso(0, 0.08), L_STAND, A_IDLE, { head: [0.1, 0, -0.12] }),
  1: merge(torso(-0.2, 0.18), L_SPRING, A_IDLE, { head: [0.08, 0, -0.1] }),
  2: merge(torso(-0.15, 0.2), L_SPRING, A_IDLE, { head: [0.08, 0, -0.1] }),
  3: merge(torso(0, 0.26), L_LUNGE_Z, A_BUILD, { head: [0.18, 0, -0.06] }),
};
const V1 = THST[1];

const OUT: Record<string, V3> = {};
function pj(j: Joint | 'P', x: number, y: number, z: number) { OUT[j] = [x, y, z]; }
/** Springy lab-coat run: heel springs make every stride bob; head leads, the free hand flaps with the parts it carries. */
export function thachhocLocomotion(phase: number, speed01: number): Pose {
  const s = Math.sin(phase), c = Math.cos(phase), amp = 0.44 + speed01 * 0.52, lean = 0.14 + speed01 * 0.42;
  pj('hips', 0.04 * speed01, s * 0.14, s * 0.1);
  pj('spine', lean * 0.55, -s * 0.16, -s * 0.05); pj('chest', lean * 0.5, -s * 0.2, 0);
  pj('neck', -lean * 0.2 + 0.1, 0, 0); pj('head', -lean * 0.3 + 0.1, s * 0.06, -0.08);
  pj('thighL', -s * amp - 0.1, 0, 0.1); pj('kneeL', 0.3 + Math.max(0, c) * (0.6 + speed01 * 1.0), 0, 0); pj('footL', -0.15 + s * 0.2, 0, -0.1);
  pj('thighR', s * amp - 0.1, 0, -0.1); pj('kneeR', 0.3 + Math.max(0, -c) * (0.6 + speed01 * 1.0), 0, 0); pj('footR', -0.15 - s * 0.2, 0, 0.1);
  pj('armL', -0.3 + s * (0.7 + speed01 * 0.4), -0.1, 0.3); pj('elbowL', -0.9 - Math.max(0, -s) * 0.5, 0, 0); pj('handL', 0.2, 0, 0);
  pj('armR', -0.6 - s * 0.2, 0.2, -0.3); pj('elbowR', -1.1, 0, 0); pj('handR', 0.2, 0, 0);
  pj('P', 0, -0.1 - speed01 * 0.08 + Math.abs(c) * (0.07 + speed01 * 0.04), 0);
  return { ...(OUT as Pose) };
}
export const TH_CHARGE: Pose = merge(torso(0.2, 0.2), L_CRAFT, A_BUILD, { head: [0.25, 0, -0.1] });
export const TH_PLATE: Pose = merge(torso(0.3, 0.05), L_SPRING, A_PLATE, { head: [0.05, 0, 0] });
export const TH_DODGE_BACK: Pose = merge(torso(0, -0.25), L_KICKBACK, A_IDLE);
export const TH_DODGE: Pose = merge(torso(0, 0.6), L_LOAD, A_IDLE);

// ---------------------------------------------------------------- crafting data
export type MatKey = 'ore' | 'wire' | 'chem';
export const MAT_NAME: Record<MatKey, string> = { ore: 'Quặng', wire: 'Dây Đồng', chem: 'Hóa Chất' };
export const MAT_COL: Record<MatKey, number> = { ore: 0x9fb8d0, wire: 0xff9a4a, chem: 0x7dffa0 };
export const TH_COST: Record<string, Partial<Record<MatKey, number>>> = {
  th_khi: { ore: 1 }, th_tesla: { ore: 1, wire: 1 }, th_khoi: { chem: 1 }, th_bay: { wire: 1 }, th_hoi: { ore: 1, chem: 1 }, th_air2: { chem: 1 }, th_tia: { chem: 1, wire: 2 },
  th_s3: { chem: 1 }, th_a4: { ore: 2 },
};
/** blueprint shown while assembling: parts that fly in, label, formula shown as the "analysis" read-out */
export const TH_BLUEPRINT: Record<string, { parts: Part[]; name: string; formula: string }> = {
  th_khi: { parts: ['tube', 'bellows', 'gear'], name: 'PHÁO KHÍ NÉN', formula: 'P₁V₁ = P₂V₂ — nén rồi xả đột ngột' },
  th_tesla: { parts: ['coil', 'coil', 'gear'], name: 'CUỘN TESLA', formula: 'ε = −N·dΦ/dt — dòng biến thiên sinh hồ quang' },
  th_khoi: { parts: ['flask', 'flask'], name: 'BÌNH KHÓI', formula: 'KNO₃ + đường → khói dày, tản nhiệt' },
  th_bay: { parts: ['coil', 'gear', 'plate'], name: 'BẪY DÂY ĐIỆN', formula: 'V = I·R — điện trở thấp, dòng cực mạnh' },
  th_hoi: { parts: ['bellows', 'tube', 'flask'], name: 'BỆ HƠI NƯỚC', formula: 'H₂O(l) → H₂O(g) × 1700 thể tích' },
  th_air2: { parts: ['flask', 'flask', 'flask'], name: 'BOM AXIT', formula: 'HCl + kim loại → ăn mòn, sinh H₂ dễ cháy' },
  th_tia: { parts: ['lens', 'lens', 'tube', 'coil'], name: 'TIA QUANG TỤ', formula: 'f = R/2 — hội tụ ánh sáng thành một điểm' },
  th_kich: { parts: ['plate', 'gear', 'coil'], name: 'KÍCH HOẠT CHUỖI', formula: 'Mạch nối tiếp: một công tắc, mọi thiết bị' },
};

// ======================= BASE CHAIN (J): Dụng Cụ Thô — wrench, flask, hammer, shock baton =======================
add({
  id: 'th_j1', name: 'Cờ Lê Quật', vi: 'Quật cờ lê đồng — đòn đo khoảng cách', style: 1, dur: 0.4, cancel: 0.22, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.9, 0.1), L_SPRING, A_WR_PREP)], [0.11, merge(torso(-0.9, 0.3), L_LUNGE_Z, A_WR_SWING)], [0.4, V1]],
  motion: [[0.01, 0.11, 5]], approach: 1.9, rate: 26,
  hits: [{ t: 0.11, range: 2.8, arc: 85, dmg: 6, kb: 2.5, react: 'light', stop: 0.04, vfx: 'tool' }],
});
add({
  id: 'th_j2', name: 'Ném Bình Thử', vi: 'Ném bình thủy tinh vào mặt đối thủ — dung dịch bắn ra thành vũng ăn mòn', style: 1, dur: 0.5, cancel: 0.3, special: 'flask', martial: true,
  keys: [[0, merge(torso(0.5, 0.1), L_SPRING, A_THROW_BACK)], [0.16, merge(torso(-0.8, 0.3), L_LUNGE_Z, A_THROW)], [0.5, V1]], rate: 26,
});
add({
  id: 'th_j3', name: 'Búa Đá Giáng', vi: 'Búa đầu đá bổ từ trên xuống — mảnh quặng văng ra, nhặt được', style: 2, dur: 0.64, cancel: 0.42, martial: true, special: 'smash', limbs: ['R'],
  keys: [[0, merge(torso(0, -0.3), L_LOAD, A_OVER_PREP)], [0.27, merge(torso(0, 0.8), L_LUNGE_Z, A_OVER)], [0.64, V1]],
  motion: [[0.04, 0.26, 5]], approach: 2.0, rate: 24,
  hits: [{ t: 0.27, range: 3.1, arc: 85, dmg: 11, kb: 5, up: 2, react: 'heavy', stop: 0.1, shake: 0.5, sfx: 'heavy', vfx: 'smash' }],
});
add({
  id: 'th_j4', name: 'Gậy Sốc Điện', vi: 'Gậy quấn dây đồng — xả hồ quang xuyên qua đối thủ, bắt luôn vũng hóa chất gần đó', style: 3, dur: 0.7, cancel: 0.48, finisher: true, martial: true, special: 'discharge', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_SPRING, A_CHAMBER)], [0.2, merge(torso(-1.0, 0.4), L_LUNGE_Z, A_JAB)], [0.7, V1]],
  motion: [[0.05, 0.2, 5.4]], approach: 2.0, rate: 24, flash: 0.22,
  hits: [{ t: 0.2, range: 3.3, arc: 80, dmg: 9, kb: 4, up: 2, react: 'heavy', stop: 0.09, sfx: 'heavy', vfx: 'shock' }],
});

// ======================= RUSH CHAIN (→J): Giày Lò Xo & Cực Điện =======================
add({
  id: 'th_a1', name: 'Đá Lò Xo', vi: 'Gót giày nén lò xo — bật tới như pít-tông', style: 1, dur: 0.5, cancel: 0.3, martial: true, armor: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.3, 0.3), L_LOAD, A_IDLE)], [0.18, merge(torso(-0.5, 0.7), { ...L_LUNGE, thighR: [-1.6, 0, -0.1], kneeR: [0.3, 0, 0] }, A_IDLE)], [0.5, V1]],
  dash: [{ t0: 0.04, t1: 0.2, extra: 1.0, max: 8, dmg: 7, react: 'heavy', kb: 5, up: 1 }], rate: 24,
});
add({
  id: 'th_a2', name: 'Móc Dây Đồng', vi: 'Tay quấn dây đồng chạm da — giật điện làm đối thủ chậm lại', style: 1, dur: 0.5, cancel: 0.3, martial: true, special: 'zapHit', limbs: ['R'],
  keys: [[0, merge(torso(0.5, 0.2), L_SPRING, A_CHAMBER)], [0.15, merge(torso(-0.8, 0.45), L_LUNGE_Z, A_JAB)], [0.5, V1]],
  motion: [[0.02, 0.15, 5.4]], approach: 1.8, rate: 26,
  hits: [{ t: 0.15, range: 3.0, arc: 80, dmg: 7, kb: 3, react: 'heavy', stop: 0.06, vfx: 'shock' }],
});
add({
  id: 'th_a3', name: 'Nén Khí Một Quyền', vi: 'Nắm tay nén một cột không khí — vòng sóng hất đối thủ ra sau', style: 2, dur: 0.58, cancel: 0.34, martial: true, limbs: ['R'],
  keys: [[0, merge(torso(0.9, 0.1), L_LOAD, A_CHAMBER)], [0.2, merge(torso(-0.9, 0.6), L_LUNGE_Z, A_JAB)], [0.58, V1]],
  motion: [[0.04, 0.2, 5.5]], approach: 2.0, rate: 24,
  hits: [{ t: 0.2, range: 3.2, arc: 90, dmg: 9, kb: 8, up: 3, react: 'knock', stop: 0.08, shake: 0.4, sfx: 'heavy', vfx: 'air' }],
});
add({
  id: 'th_a4', name: 'Dựng Vách Đá', vi: 'Nện đất — phiến đá vôi sống trồi lên hất đối thủ, ở lại làm vật cản (cần 2 Quặng)', style: 3, dur: 0.82, cancel: 0.58, finisher: true, martial: true, special: 'slab', limbs: ['R', 'L'],
  keys: [[0, merge(torso(0, -0.3), L_LOAD, A_SLAM_UP)], [0.3, merge(torso(0, 0.9), L_LUNGE_Z, A_OVER)], [0.82, V1]],
  motion: [[0.06, 0.28, 5]], approach: 2.0, rate: 24, flash: 0.3, ring: 0.3,
  hits: [{ t: 0.3, range: 3.0, arc: 100, dmg: 12, kb: 3, up: 10, react: 'launch', stop: 0.12, shake: 0.7, sfx: 'huge', vfx: 'slab' }],
});

// ======================= SIDE CHAIN (↔J): Ném Liên Hoàn =======================
add({
  id: 'th_s1', name: 'Ném Bình Lệch', vi: 'Hai bình thuốc ném lệch hướng — vũng ăn mòn hai bên đối thủ', style: 1, dur: 0.5, cancel: 0.3, special: 'flask', martial: true,
  keys: [[0, merge(torso(0.5, 0.1), L_SPRING, A_THROW_BACK)], [0.14, merge(torso(-0.8, 0.3), L_SPRING, A_THROW)], [0.5, V1]], strafe: [0, 0.3, 4.2], rate: 26,
});
add({
  id: 'th_s2', name: 'Quất Dây Điện', vi: 'Roi dây đồng quét ngang — tầm xa, tích điện', style: 1, dur: 0.5, cancel: 0.32, martial: true, special: 'zapHit', limbs: ['R'],
  keys: [[0, merge(torso(1.0, 0.1), L_SPRING, A_WR_PREP)], [0.16, merge(torso(-1.0, 0.3), L_SPRING, A_WR_SWING)], [0.5, V1]], strafe: [0, 0.2, 3.5], motion: [[0, 0.16, 3]], approach: 1.8, rate: 26,
  hits: [{ t: 0.16, range: 4.7, arc: 55, dmg: 7, kb: 3, react: 'heavy', stop: 0.05, vfx: 'whip' }],
});
add({
  id: 'th_s3', name: 'Bình Nổ Axit', vi: 'Bình lớn vỡ trên đầu đối thủ — vũng axit lan rộng, ăn mòn giáp (cần 1 Hóa Chất)', style: 2, dur: 0.62, cancel: 0.4, special: 'flask', martial: true,
  keys: [[0, merge(torso(0.6, 0.1), L_LOAD, A_THROW_BACK)], [0.22, merge(torso(-0.9, 0.4), L_LUNGE_Z, A_THROW)], [0.62, V1]], rate: 24,
});

// ======================= AIR =======================
add({
  id: 'th_air1', name: 'Đạp Lò Xo', vi: 'Đạp gót lò xo từ trên cao xuống', style: 1, dur: 0.42, cancel: 0.24, air: true, martial: true, limbs: ['FR'],
  keys: [[0, merge(torso(0.3, 0.1), L_AIR, A_IDLE)], [0.13, merge(torso(-0.4, 0.4), { ...L_KICKBACK, thighR: [-1.4, -0.1, -0.1], kneeR: [0.3, 0, 0] }, A_WIDE)], [0.42, merge(V1, L_AIR)]],
  hits: [{ t: 0.13, range: 2.9, arc: 90, dmg: 8, kb: 3, up: -1, react: 'heavy', stop: 0.05, vfx: 'kick' }], rate: 26,
});
add({
  id: 'th_air2', name: 'Bom Axit', vi: 'Thả ba bình axit từ trên cao — vũng ăn mòn trải trên nền', style: 3, dur: 0.82, cancel: 0.56, air: true, hover: true, skill: true, cd: 6, special: 'acid', martial: true,
  keys: [[0, merge(torso(0, 0.2), L_TUCK, A_BUILD)], [0.2, merge(torso(0.3, 0.3), L_AIR, A_THROW)], [0.34, merge(torso(-0.3, 0.3), L_AIR, A_THROW)], [0.82, merge(V1, L_AIR)]], rate: 24,
});

// ======================= DEFENCE =======================
add({
  id: 'th_phan', name: 'Tấm Cách Điện', vi: 'Giơ tấm gỗ phủ cao su — đòn chạm vào bị phóng ngược bằng xung tĩnh điện', style: 1, dur: 0.66, cancel: 0.5, martial: true, special: 'riposte', dodgeCancel: 0.36,
  keys: [[0, TH_PLATE], [0.4, TH_PLATE], [0.66, V1]], rate: 24,
});
add({
  id: 'th_truy', name: 'Xung Điện Trả Đũa', vi: 'Dồn điện đã hấp thụ vào một cú chạm — đẩy văng và tê liệt kẻ vừa đánh', style: 3, dur: 0.62, cancel: 0.4, finisher: true, martial: true, armor: true, special: 'zapHit', cine: true, shot: 'th_truy', limbs: ['R'],
  keys: [[0, merge(torso(0.8, 0.2), L_SPRING, A_CHAMBER)], [0.18, merge(torso(-1.0, 0.5), L_LUNGE_Z, A_JAB)], [0.62, V1]],
  motion: [[0.03, 0.18, 8]], approach: 2.2, rate: 26, flash: 0.18,
  hits: [{ t: 0.18, range: 3.6, arc: 120, dmg: 15, kb: 8, up: 4, react: 'knock', stop: 0.14, shake: 0.8, sfx: 'huge', vfx: 'shock' }],
});

// ======================= SKILLS (K): phát minh =======================
add({
  id: 'th_khi', name: 'Pháo Khí Nén', vi: 'Lắp ống – ống thổi – bánh răng, nén rồi xả: sóng áp suất hất tung mọi thứ trước mặt (1 Quặng)', style: 2, dur: 0.86, cancel: 0.58, skill: true, cd: 4, special: 'cannon', martial: true,
  keys: [[0, merge(torso(0, 0.3), L_CRAFT, A_BUILD)], [0.3, merge(torso(0.3, 0.3), L_CRAFT, A_BUILD2)], [0.44, merge(torso(-0.2, 0.5), L_LUNGE_Z, A_AIM2)], [0.86, V1]], rate: 24,
});
add({
  id: 'th_tesla', name: 'Cuộn Tesla', vi: 'Dựng cuộn dây trên đế đá: phóng hồ quang vào đối thủ trong 7 giây (1 Quặng + 1 Dây Đồng)', style: 3, dur: 1.08, cancel: 0.74, skill: true, cd: 9, special: 'tesla', martial: true,
  keys: [[0, merge(torso(0, 0.3), L_CRAFT, A_BUILD)], [0.36, merge(torso(0.2, 0.3), L_CRAFT, A_BUILD2)], [0.52, merge(torso(-0.5, 0.4), L_LUNGE_Z, A_SET)], [1.08, V1]], rate: 22,
});
add({
  id: 'th_khoi', name: 'Bình Khói', vi: 'Pha thuốc, bật nắp: màn khói chắn đạn, làm chậm kẻ bên trong — và nhảy lùi (1 Hóa Chất)', style: 2, dur: 0.82, cancel: 0.5, skill: true, cd: 9, special: 'smoke', martial: true,
  keys: [[0, merge(torso(0, 0.3), L_CRAFT, A_BUILD)], [0.3, merge(torso(0.5, 0.2), L_LOAD, A_THROW)], [0.82, V1]], motion: [[0.32, 0.6, -6.5]], rate: 24,
});
add({
  id: 'th_bay', name: 'Bẫy Dây Điện', vi: 'Căng tấm đồng xuống nền — ai bước lên bị nối mạch: giữ chặt và điện giật (1 Dây Đồng)', style: 2, dur: 0.92, cancel: 0.6, skill: true, cd: 8, special: 'trap', martial: true,
  keys: [[0, merge(torso(0, 0.4), L_LOAD, A_BUILD)], [0.4, merge(torso(0.3, 0.6), L_LOAD, A_SET)], [0.92, V1]], rate: 24,
});
add({
  id: 'th_hoi', name: 'Bệ Hơi Nước', vi: 'Đặt nồi hơi dưới chân: hơi nước nén bắn bật cả người — mượn đà lao tới (1 Quặng + 1 Hóa Chất)', style: 2, dur: 0.88, cancel: 0.56, skill: true, cd: 8, special: 'pad', martial: true,
  keys: [[0, merge(torso(0, 0.4), L_LOAD, A_BUILD)], [0.38, merge(torso(0, 0.3), L_LOAD, A_SET)], [0.5, merge(torso(0, 0.1), L_AIR, A_WIDE)], [0.88, merge(V1, L_AIR)]], rate: 24,
});
add({
  id: 'th_tia', name: 'Tia Quang Tụ', vi: 'Giữ K: ghép thấu kính, hội tụ ánh sáng thành tia nhiệt đốt cháy vũng hóa chất (1 Hóa Chất + 2 Dây Đồng)', style: 3, dur: 1.75, cancel: 1.25, skill: true, cd: 12, special: 'beam', martial: true, armor: true, cine: true, shot: 'th_tia',
  keys: [[0, TH_CHARGE], [0.6, merge(torso(0.2, 0.3), L_CRAFT, A_BUILD2)], [0.74, merge(torso(-0.3, 0.4), L_LUNGE_Z, A_AIM2)], [1.3, merge(torso(0.3, 0.4), L_LUNGE_Z, A_AIM2)], [1.75, V1]], rate: 22,
});
add({
  id: 'th_kich', name: 'Kích Hoạt Chuỗi', vi: 'Giữ J: bấm công tắc tổng — mọi thiết bị đã đặt phản ứng liên tiếp, tạo hiệu ứng dây chuyền', style: 3, dur: 1.14, cancel: 0.8, skill: true, cd: 7, special: 'chain', martial: true, armor: true,
  keys: [[0, merge(torso(0, 0.2), L_CRAFT, A_BUILD)], [0.36, merge(torso(0.2, 0.2), L_SPRING, A_RAISE)], [0.5, merge(torso(-0.3, 0.3), L_SPRING, A_RAISE)], [1.14, V1]], rate: 22,
});

export const TH_CHAINS: Record<'base' | 'rush' | 'side' | 'air', string[]> = {
  base: ['th_j1', 'th_j2', 'th_j3', 'th_j4'],
  rush: ['th_a1', 'th_a2', 'th_a3', 'th_a4'],
  side: ['th_s1', 'th_s2', 'th_s3', 'th_s3'],
  air: ['th_air1', 'th_air1', 'th_air1', 'th_air1'],
};
export const TH_HUD_SKILLS = [
  { id: 'th_khi', key: 'K' }, { id: 'th_tesla', key: '→K' }, { id: 'th_khoi', key: '←K' },
  { id: 'th_bay', key: '↔K' }, { id: 'th_hoi', key: 'Lướt+K' }, { id: 'th_air2', key: 'Không+K' }, { id: 'th_tia', key: 'Giữ K' },
];
export const TH_MOVE_LIST: { group: string; items: { input: string; id: string }[] }[] = [
  { group: 'Dụng Cụ Thô (J)', items: TH_CHAINS.base.map((id, i) => ({ input: `J ×${i + 1}`, id })) },
  { group: 'Giày Lò Xo & Cực Điện (→ + J)', items: TH_CHAINS.rush.map((id, i) => ({ input: `→ J ×${i + 1}`, id })) },
  { group: 'Ném Liên Hoàn (↔ + J)', items: TH_CHAINS.side.slice(0, 3).map((id, i) => ({ input: `↔ J ×${i + 1}`, id })) },
  { group: 'Trên Không', items: [{ input: 'Air J', id: 'th_air1' }] },
  { group: 'Phòng Ngự', items: [{ input: '← J (đúng nhịp)', id: 'th_phan' }, { input: 'J sau khi hấp thụ đòn', id: 'th_truy' }, { input: 'Giữ J rồi thả', id: 'th_kich' }] },
  { group: 'Phát Minh (K)', items: TH_HUD_SKILLS.map((s) => ({ input: s.key.replace('Lướt', 'Shift/Chạy').replace('Không', 'Trên không'), id: s.id })) },
];
export { A_BUILD, A_BUILD2, A_RAISE, A_AIM2, A_SET, A_WIDE, A_THROW, A_THROW_BACK, A_OVER, L_CRAFT, L_LOAD, L_SPRING, L_LUNGE_Z };
void L_STAND;
