import { buildVoxel, B, BM, type VB, type Spec, type Part, type VoxelModel } from '../war/voxel';
import type { SDef, Species } from '../war/aliens';

/**
 * QUÂN LỮ BỐ — every unit reuses a proven combat brain from the war campaign
 * (melee grunt, flanking rider, ranged volley, shield-wall, commander, elite) but has its own
 * voxel model, weapon, size, stats and battlefield role.
 */
export const LU = { RED: 0xa8241c, RED2: 0x7a1a14, BLK: 0x1c1418, BLK2: 0x2a2026, IRON: 0x5a5a62, IRON2: 0x44444c, BRONZE: 0x9a7a3a, GOLD: 0xd8a640, SKIN: 0xd8a47a, CLOTH: 0xd8ceb4, WOOD: 0x6a4a2c, STEEL: 0xc8ccd4, HORSE: 0x5a3a26, HORSE2: 0x3a2618, WHITE: 0xe8e2d4, BLUE: 0x2c4a86 };
const { RED, RED2, BLK, BLK2, IRON, IRON2, BRONZE, GOLD, SKIN, CLOTH, WOOD, STEEL, HORSE, HORSE2, WHITE } = LU;

function join(...ss: Spec[]): Spec {
  const o: Spec = {};
  for (const s of ss) for (const k of Object.keys(s) as Part[]) o[k] = [...(o[k] ?? []), ...(s[k] ?? [])];
  return o;
}
function limbs(arm: number, fore: number, thigh: number, shin: number, boot: number, w = 1): Spec {
  return {
    armL: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)], armR: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)],
    elbowL: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)], elbowR: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)],
    thighL: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)], thighR: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)],
    kneeL: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)], kneeR: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)],
    footL: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, boot)], footR: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, boot)],
    handL: [B(0.1 * w, 0.1, 0.1, 0, -0.06, 0, SKIN)], handR: [B(0.1 * w, 0.1, 0.1, 0, -0.06, 0, SKIN)],
  };
}
/** ancient infantry body: lamellar coat, skirt, helm with tassel */
function infantry(coat: number, trim: number, helm: number, plume: number, w = 1, extra: Spec = {}): Spec {
  return join(limbs(coat, IRON2, BLK2, BLK, BLK, w), {
    hips: [B(0.34 * w, 0.18, 0.24 * w, 0, 0, 0, BLK2), B(0.42 * w, 0.34, 0.3 * w, 0, -0.2, 0, coat), B(0.44 * w, 0.06, 0.32 * w, 0, -0.36, 0, trim)],
    spine: [B(0.3 * w, 0.28, 0.21 * w, 0, 0.13, 0, coat)],
    chest: [B(0.46 * w, 0.32, 0.3 * w, 0, 0.15, 0.01, coat), B(0.48 * w, 0.06, 0.32 * w, 0, 0.02, 0.01, trim), B(0.3 * w, 0.24, 0.04, 0, 0.17, 0.16 * w, IRON), ...BM(0.17 * w, 0.12, 0.3 * w, 0.27 * w, 0.28, 0, IRON2)],
    neck: [B(0.11, 0.1, 0.11, 0, 0.03, 0, SKIN)],
    head: [B(0.22, 0.22, 0.22, 0, 0.11, 0.01, SKIN), B(0.26, 0.14, 0.26, 0, 0.25, -0.01, helm), B(0.3, 0.04, 0.3, 0, 0.19, -0.01, helm), B(0.07, 0.14, 0.07, 0, 0.38, -0.02, plume), B(0.16, 0.03, 0.02, 0, 0.13, 0.12, 0x1a1210)],
  }, extra);
}

export const mkBlade = () => buildVoxel('hb_blade', () => infantry(RED, BLK, IRON, RED, 1, {
  grip: [B(0.05, 0.08, 0.3, 0, 0, 0.05, WOOD), B(0.12, 0.04, 0.06, 0, 0, 0.21, GOLD), B(0.03, 0.12, 0.9, 0, 0.02, 0.68, STEEL), B(0.03, 0.06, 0.2, 0, 0.07, 1.02, STEEL)],
  gripL: [B(0.08, 0.6, 0.5, 0.06, 0, 0.06, RED2), B(0.09, 0.2, 0.2, 0.07, 0, 0.06, GOLD)],
}));
export const mkSpear = () => buildVoxel('hb_spear', () => infantry(RED2, GOLD, IRON2, BLK, 1, {
  grip: [B(0.05, 0.05, 2.8, 0, 0, 0.6, WOOD), B(0.07, 0.03, 0.42, 0, 0, 2.15, STEEL), B(0.09, 0.09, 0.08, 0, 0, 1.92, RED)],
}));
export const mkArcher = () => buildVoxel('hb_archer', () => infantry(BLK2, RED, BLK, RED, 0.95, {
  chest: [B(0.16, 0.5, 0.16, -0.12, 0.2, -0.22, WOOD, false, 0.3), ...[0, 1, 2].map((i) => B(0.02, 0.18, 0.02, -0.12 + i * 0.04, 0.5, -0.27, CLOTH, false, 0.3))],
  grip: [B(0.04, 1.3, 0.06, 0, 0, 0.12, WOOD), B(0.04, 0.12, 0.08, 0, 0.62, 0.06, RED), B(0.04, 0.12, 0.08, 0, -0.62, 0.06, RED), B(0.01, 1.2, 0.01, 0, 0, -0.04, CLOTH)],
}));
export const mkHeavy = () => buildVoxel('hb_heavy', () => infantry(IRON2, RED, BLK, RED, 1.35, {
  chest: [B(0.7, 0.42, 0.42, 0, 0.17, 0, IRON), ...BM(0.32, 0.26, 0.34, 0.4, 0.32, 0, BLK2), B(0.18, 0.1, 0.03, 0, 0.22, 0.22, GOLD)],
  head: [B(0.32, 0.26, 0.32, 0, 0.16, 0, IRON), B(0.26, 0.05, 0.03, 0, 0.12, 0.17, 0x1a1210), BM(0.05, 0.2, 0.05, 0.17, 0.34, 0, GOLD, false, 0, 0, -0.4)],
  gripL: [B(0.12, 1.35, 0.85, 0.12, 0.05, 0.08, RED2), B(0.13, 1.15, 0.65, 0.13, 0.05, 0.08, BLK), B(0.14, 0.3, 0.3, 0.14, 0.15, 0.08, GOLD), B(0.14, 0.06, 0.7, 0.14, -0.5, 0.08, IRON)],
  grip: [B(0.05, 0.05, 1.0, 0, 0, 0.3, WOOD), B(0.22, 0.16, 0.34, 0, 0, 0.85, IRON)],
}), { shadow: true });
export const mkGuard = () => buildVoxel('hb_guard', () => infantry(BLK, GOLD, BLK2, GOLD, 1.25, {
  chest: [B(0.62, 0.4, 0.4, 0, 0.17, 0, BLK), B(0.3, 0.3, 0.04, 0, 0.18, 0.21, GOLD), ...BM(0.3, 0.24, 0.32, 0.36, 0.32, 0, RED)],
  hips: [B(0.6, 0.5, 0.42, 0, -0.32, 0, RED2)],
  gripL: [B(0.1, 1.2, 0.7, 0.1, 0.05, 0.06, BLK), B(0.11, 0.4, 0.4, 0.11, 0.1, 0.06, GOLD)],
  grip: [B(0.05, 0.05, 2.6, 0, 0, 0.6, BLK2), B(0.03, 0.4, 0.5, 0, 0.12, 2.0, STEEL), B(0.03, 0.14, 0.4, 0, -0.12, 2.0, STEEL), B(0.1, 0.12, 0.1, 0, 0, 1.75, RED)],
}), { shadow: true });
export const mkCaptain = () => buildVoxel('hb_captain', () => infantry(RED, GOLD, BLK, GOLD, 1.15, {
  hips: [B(0.6, 0.6, 0.44, 0, -0.38, 0, RED2), B(0.62, 0.06, 0.46, 0, -0.66, 0, GOLD)],
  chest: [B(0.08, 1.6, 0.08, -0.16, 0.7, -0.24, WOOD), B(0.04, 0.8, 0.6, -0.16, 1.2, -0.56, RED), B(0.05, 0.3, 0.3, -0.16, 1.25, -0.56, GOLD), B(0.04, 0.12, 0.6, -0.16, 0.76, -0.56, BLK)],
  grip: [B(0.05, 0.08, 0.3, 0, 0, 0.05, BLK), B(0.14, 0.04, 0.06, 0, 0, 0.21, GOLD), B(0.03, 0.14, 1.0, 0, 0.02, 0.74, STEEL)],
}), { shadow: true });
export const mkHamTran = () => buildVoxel('hb_hamtran', () => infantry(BLK, RED, IRON, RED, 1.5, {
  chest: [B(0.8, 0.46, 0.48, 0, 0.18, 0, IRON2), B(0.6, 0.12, 0.5, 0, 0.36, 0, BLK), ...BM(0.36, 0.3, 0.38, 0.46, 0.34, 0, IRON), BM(0.08, 0.3, 0.08, 0.5, 0.56, 0, RED, false, 0, 0, -0.3), B(0.24, 0.14, 0.03, 0, 0.2, 0.25, RED, true)],
  head: [B(0.36, 0.3, 0.36, 0, 0.17, 0, IRON2), B(0.28, 0.08, 0.03, 0, 0.14, 0.19, RED, true), B(0.1, 0.36, 0.1, 0, 0.44, -0.04, RED)],
  grip: [B(0.06, 0.06, 1.6, 0, 0, 0.5, BLK2), B(0.06, 0.6, 0.7, 0, 0.1, 1.4, IRON), B(0.07, 0.62, 0.08, 0, 0.1, 1.05, RED)],
}), { shadow: true });

/** Thiết Kỵ — horse + rider on the quadruped rig (rider stands upright on the pitched hips). */
const QP = 1.25, cu = Math.cos(QP), su = Math.sin(QP);
const R = (w: number, h: number, d: number, x: number, up: number, fwd: number, c: number, g = false): VB => B(w, h, d, x, cu * up + su * fwd, -su * up + cu * fwd, c, g, -QP);
export const mkCavalry = () => buildVoxel('hb_cav', () => ({
  hips: [B(0.46, 0.34, 0.4, 0, 0, -0.02, HORSE), B(0.08, 0.08, 0.5, 0, -0.05, -0.4, HORSE2, false, 1.2),
    // saddle cloth + rider
    R(0.62, 0.08, 0.7, 0, 0.26, 0.1, RED), R(0.64, 0.24, 0.06, 0, 0.12, 0.1, RED2),
    R(0.34, 0.3, 0.26, 0, 0.5, 0.05, BLK2), R(0.42, 0.34, 0.28, 0, 0.82, 0.05, RED), R(0.44, 0.06, 0.3, 0, 0.66, 0.05, GOLD), R(0.2, 0.2, 0.2, 0, 1.1, 0.07, SKIN), R(0.24, 0.12, 0.24, 0, 1.24, 0.06, IRON), R(0.06, 0.16, 0.06, 0, 1.38, 0.05, RED),
    ...[-1, 1].map((s) => R(0.12, 0.42, 0.14, s * 0.22, 0.38, 0.22, BLK)),
    R(0.12, 0.3, 0.12, 0.26, 0.86, 0.22, RED2), R(0.05, 0.05, 2.8, 0.3, 0.84, 0.9, WOOD), R(0.07, 0.04, 0.42, 0.3, 0.84, 2.4, STEEL), R(0.1, 0.1, 0.08, 0.3, 0.84, 2.15, RED)],
  spine: [B(0.48, 0.32, 0.4, 0, 0.12, 0, HORSE)],
  chest: [B(0.52, 0.38, 0.46, 0, 0.16, 0, HORSE), B(0.54, 0.2, 0.48, 0, 0.3, 0, RED2)],
  neck: [B(0.22, 0.42, 0.26, 0, 0.18, 0.06, HORSE), B(0.06, 0.4, 0.12, 0, 0.2, -0.1, BLK)],
  head: [B(0.24, 0.24, 0.48, 0, 0.1, 0.18, HORSE), B(0.2, 0.14, 0.2, 0, 0.0, 0.38, HORSE2), BM(0.05, 0.12, 0.05, 0.08, 0.26, 0.02, HORSE2), B(0.26, 0.04, 0.3, 0, 0.1, 0.2, GOLD)],
  armL: [B(0.13, 0.34, 0.15, 0, -0.16, 0, HORSE)], armR: [B(0.13, 0.34, 0.15, 0, -0.16, 0, HORSE)],
  elbowL: [B(0.1, 0.38, 0.11, 0, -0.17, 0, HORSE2)], elbowR: [B(0.1, 0.38, 0.11, 0, -0.17, 0, HORSE2)],
  handL: [B(0.13, 0.08, 0.15, 0, -0.04, 0.02, BLK)], handR: [B(0.13, 0.08, 0.15, 0, -0.04, 0.02, BLK)],
  thighL: [B(0.16, 0.44, 0.22, 0, -0.2, 0.02, HORSE)], thighR: [B(0.16, 0.44, 0.22, 0, -0.2, 0.02, HORSE)],
  kneeL: [B(0.1, 0.42, 0.11, 0, -0.2, 0, HORSE2)], kneeR: [B(0.1, 0.42, 0.11, 0, -0.2, 0, HORSE2)],
  footL: [B(0.13, 0.08, 0.16, 0, -0.04, 0.03, BLK)], footR: [B(0.13, 0.08, 0.16, 0, -0.04, 0.03, BLK)],
}), { shadow: true });

// ---------------------------------------------------------------- the four generals
export const mkCaoThuan = () => buildVoxel('hb_gaoshun', () => infantry(IRON2, RED, BLK, RED, 1.3, {
  chest: [B(0.72, 0.46, 0.44, 0, 0.18, 0, BLK), B(0.4, 0.36, 0.04, 0, 0.18, 0.23, IRON), ...BM(0.36, 0.3, 0.4, 0.42, 0.34, 0, IRON2), ...BM(0.06, 0.42, 0.06, 0.46, 0.56, -0.04, RED, false, 0, 0, -0.25), B(0.6, 0.9, 0.06, 0, -0.1, -0.24, RED2)],
  head: [B(0.34, 0.3, 0.34, 0, 0.17, 0, BLK), B(0.28, 0.06, 0.03, 0, 0.14, 0.18, 0x1a1210), B(0.12, 0.42, 0.12, 0, 0.48, -0.06, RED), BM(0.18, 0.06, 0.06, 0.2, 0.3, 0, GOLD, false, 0, 0, 0.3)],
  gripL: [B(0.14, 1.5, 1.0, 0.14, 0.05, 0.08, BLK), B(0.15, 1.3, 0.8, 0.15, 0.05, 0.08, IRON2), B(0.16, 0.4, 0.4, 0.16, 0.15, 0.08, RED, true), B(0.16, 0.08, 0.9, 0.16, -0.6, 0.08, GOLD)],
  grip: [B(0.05, 0.08, 0.32, 0, 0, 0.06, BLK), B(0.16, 0.05, 0.08, 0, 0, 0.24, GOLD), B(0.04, 0.2, 1.3, 0, 0.03, 0.9, STEEL), B(0.04, 0.1, 0.3, 0, 0.1, 1.5, STEEL)],
}), { shadow: true });
export const mkTruongLieu = () => buildVoxel('hb_zhangliao', () => infantry(0x3a3a48, GOLD, IRON, WHITE, 1.2, {
  chest: [B(0.62, 0.4, 0.4, 0, 0.17, 0, 0x2c2c38), B(0.34, 0.3, 0.04, 0, 0.18, 0.21, GOLD), ...BM(0.3, 0.24, 0.34, 0.36, 0.32, 0, IRON), B(0.56, 1.0, 0.05, 0, -0.15, -0.23, WHITE)],
  head: [B(0.3, 0.26, 0.3, 0, 0.15, 0, IRON), B(0.36, 0.05, 0.36, 0, 0.1, 0, GOLD), B(0.08, 0.5, 0.08, 0, 0.5, -0.05, WHITE), B(0.24, 0.04, 0.03, 0, 0.12, 0.16, 0x1a1210)],
  grip: [B(0.05, 0.05, 3.0, 0, 0, 0.7, BLK2), B(0.03, 0.12, 0.7, 0, 0, 2.5, STEEL), B(0.03, 0.4, 0.24, 0, 0.2, 2.2, STEEL), B(0.12, 0.12, 0.1, 0, 0, 2.05, GOLD, true)],
}), { shadow: true });
export const mkTranCung = () => buildVoxel('hb_chengong', () => join(limbs(0x24304a, 0x24304a, BLK2, BLK, BLK, 1.1), {
  hips: [B(0.42, 0.2, 0.3, 0, 0, 0, 0x24304a), B(0.56, 0.7, 0.44, 0, -0.42, 0, 0x2c3a58), B(0.58, 0.06, 0.46, 0, -0.76, 0, GOLD)],
  spine: [B(0.36, 0.3, 0.26, 0, 0.14, 0, 0x2c3a58)],
  chest: [B(0.5, 0.34, 0.32, 0, 0.16, 0, 0x2c3a58), B(0.14, 0.34, 0.04, 0, 0.16, 0.17, CLOTH), ...BM(0.2, 0.12, 0.32, 0.3, 0.28, 0, 0x1e2840)],
  neck: [B(0.11, 0.1, 0.11, 0, 0.03, 0, SKIN)],
  head: [B(0.22, 0.22, 0.22, 0, 0.11, 0.01, SKIN), B(0.18, 0.16, 0.18, 0, 0.3, -0.02, BLK), B(0.36, 0.03, 0.12, 0, 0.36, -0.02, BLK), B(0.08, 0.16, 0.04, 0, 0.0, 0.12, BLK2)],
  gripL: [B(0.04, 0.5, 0.5, 0, 0.1, 0.18, CLOTH), B(0.05, 0.1, 0.5, 0, -0.14, 0.18, RED), B(0.05, 0.5, 0.06, 0, 0.1, -0.06, WOOD)],
  grip: [B(0.04, 0.06, 0.24, 0, 0, 0.04, BLK), B(0.03, 0.08, 0.9, 0, 0.02, 0.6, STEEL), B(0.06, 0.06, 0.06, 0, 0, 0.18, 0x5fd0ff, true)],
}), { shadow: true });
export const mkThanhLiem = () => buildVoxel('hb_chenglian', () => infantry(0x4a2a1a, RED, BRONZE, RED, 1.2, {
  chest: [B(0.6, 0.4, 0.4, 0, 0.17, 0, 0x5a3420), B(0.3, 0.3, 0.04, 0, 0.18, 0.21, BRONZE), ...BM(0.28, 0.24, 0.32, 0.34, 0.32, 0, BRONZE), B(0.2, 0.6, 0.2, -0.16, 0.2, -0.26, WOOD, false, 0.3), ...[0, 1, 2, 3].map((i) => B(0.02, 0.22, 0.02, -0.22 + i * 0.04, 0.58, -0.32, RED, false, 0.3))],
  head: [B(0.3, 0.26, 0.3, 0, 0.15, 0, BRONZE), B(0.06, 0.3, 0.06, 0, 0.42, -0.04, RED), B(0.24, 0.04, 0.03, 0, 0.12, 0.16, 0x1a1210)],
  grip: [B(0.1, 0.12, 0.9, 0, 0, 0.3, WOOD), B(1.0, 0.06, 0.08, 0, 0.04, 0.7, 0x3a2a1a), B(0.06, 0.08, 0.3, 0, 0.1, 0.66, IRON), B(0.04, 0.04, 0.4, 0, 0.12, 0.88, 0xff8a3a, true)],
}), { shadow: true });

// ---------------------------------------------------------------- unit roster (behaviour brain → def)
export type Troop = 'blade' | 'spear' | 'archer' | 'heavy' | 'cav' | 'captain' | 'hamtran' | 'guard';
export const TROOPS: Record<Troop, { brain: Exclude<Species, 'general'>; def: SDef }> = {
  blade: { brain: 'drone', def: { name: 'Đao Binh', kind: 'grunt', scale: 1.0, radius: 0.42, hp: 50, speed: 4.6, poise: 0, mk: mkBlade, shadow: false, h: 1.85 } },
  spear: { brain: 'drone', def: { name: 'Thương Binh', kind: 'grunt', scale: 1.02, radius: 0.42, hp: 56, speed: 4.2, poise: 0, mk: mkSpear, shadow: false, h: 1.9 } },
  archer: { brain: 'lancer', def: { name: 'Cung Thủ', kind: 'gunner', scale: 0.98, radius: 0.42, hp: 44, speed: 3.9, poise: 0, mk: mkArcher, shadow: false, h: 1.85 } },
  heavy: { brain: 'bulwark', def: { name: 'Trọng Giáp Binh', kind: 'grunt', scale: 1.28, radius: 0.7, hp: 190, speed: 2.9, poise: 0, mk: mkHeavy, shadow: true, h: 2.4 } },
  cav: { brain: 'raider', def: { name: 'Thiết Kỵ Tịnh Châu', kind: 'grunt', scale: 1.35, radius: 0.75, hp: 90, speed: 9.4, poise: 0, quad: true, mk: mkCavalry, shadow: true, h: 2.2 } },
  captain: { brain: 'herald', def: { name: 'Đô Úy Chỉ Huy', kind: 'gunner', scale: 1.15, radius: 0.55, hp: 260, speed: 3.5, poise: 0, mk: mkCaptain, shadow: true, h: 2.3 } },
  hamtran: { brain: 'brute', def: { name: 'Hãm Trận Doanh', kind: 'boss', scale: 1.5, radius: 0.85, hp: 420, speed: 4.6, poise: 120, mk: mkHamTran, shadow: true, h: 2.9 } },
  guard: { brain: 'bulwark', def: { name: 'Cận Vệ Phương Thiên', kind: 'grunt', scale: 1.24, radius: 0.66, hp: 240, speed: 3.6, poise: 0, mk: mkGuard, shadow: true, h: 2.35 } },
};
/** default skin when base-campaign code asks for a brain directly (summons, reinforcements) */
export const BRAIN_SKIN: Record<Exclude<Species, 'general'>, Troop[]> = {
  drone: ['blade', 'spear', 'blade', 'spear'], raider: ['cav'], lancer: ['archer'], bulwark: ['heavy', 'heavy', 'guard'], herald: ['captain'], brute: ['hamtran'],
  behemoth: ['hamtran'], walker: ['hamtran'], anchor: ['heavy'],
};
export type VM = VoxelModel;
