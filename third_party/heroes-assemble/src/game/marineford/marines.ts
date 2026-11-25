import { buildVoxel, B, BM, type Spec, type VB } from '../war/voxel';
import type { SDef, Species } from '../war/aliens';

/**
 * Hải Quân — the Marineford garrison, built with the same merged-voxel rig pipeline as the war legion
 * so dozens of soldiers stay cheap on draw calls. Each troop reuses an existing combat brain
 * (melee swarm / rifle line / shield wall / commander / heavy) through the species skin hook.
 */
const WH = 0xeceff4, WH2 = 0xc9d0da, NAVY = 0x1f3f8a, NAVY2 = 0x162c60, SKIN = 0xe8b48a, SKIN2 = 0xc98e66,
  BOOT = 0x2a2420, STEEL = 0xb8c2cc, STEEL2 = 0x6c7680, GOLD = 0xffc845, DARK = 0x1a1a22, RED = 0xd8342a,
  COAT = 0xf6f6f2, PAC = 0x24242c, PAC2 = 0x3a3a46, GLOW = 0xffe35a, BROWN = 0x5a3a24, WOOD = 0x7a5232;

function limbs(arm: number, fore: number, thigh: number, shin: number, foot: number, w = 1, hand = SKIN): Spec {
  return {
    armL: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)], armR: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)],
    elbowL: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)], elbowR: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)],
    handL: [B(0.1 * w, 0.1 * w, 0.1 * w, 0, -0.06, 0, hand)], handR: [B(0.1 * w, 0.1 * w, 0.1 * w, 0, -0.06, 0, hand)],
    thighL: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)], thighR: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)],
    kneeL: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)], kneeR: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)],
    footL: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, foot)], footR: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, foot)],
  };
}
function join(...ss: Spec[]): Spec {
  const o: Spec = {};
  for (const s of ss) for (const k of Object.keys(s) as (keyof Spec)[]) o[k] = [...(o[k] ?? []), ...(s[k] ?? [])];
  return o;
}
/** sailor torso: white shirt, navy collar flap, neckerchief */
const sailorTop = (w = 1): Spec => ({
  hips: [B(0.34 * w, 0.18, 0.22 * w, 0, 0, 0, WH2), B(0.36 * w, 0.04, 0.24 * w, 0, 0.08, 0, NAVY2)],
  spine: [B(0.3 * w, 0.26, 0.2 * w, 0, 0.12, 0, WH)],
  chest: [B(0.44 * w, 0.32, 0.28 * w, 0, 0.15, 0, WH), B(0.46 * w, 0.16, 0.06, 0, 0.26, -0.15 * w, NAVY), BM(0.1, 0.18, 0.04, 0.08, 0.18, 0.145 * w, NAVY), B(0.08, 0.1, 0.05, 0, 0.12, 0.15 * w, RED)],
  neck: [B(0.1, 0.12, 0.1, 0, 0.03, 0, SKIN)],
});
/** marine cap with "MARINE" band */
const marineHead = (extra: VB[] = []): Spec => ({
  head: [B(0.22, 0.24, 0.22, 0, 0.12, 0.02, SKIN), B(0.25, 0.08, 0.25, 0, 0.27, 0.02, WH), B(0.26, 0.03, 0.26, 0, 0.24, 0.02, NAVY), B(0.22, 0.02, 0.1, 0, 0.23, 0.16, NAVY2), BM(0.04, 0.03, 0.02, 0.05, 0.13, 0.135, DARK), B(0.06, 0.02, 0.02, 0, 0.06, 0.135, SKIN2), ...extra],
});

/** Lính Hải Quân — sabre infantry */
export const mkMarine = () => buildVoxel('mf_marine', () => join(limbs(WH, WH, NAVY, NAVY, BOOT), sailorTop(), marineHead(), {
  grip: [B(0.05, 0.05, 0.14, 0, 0, 0.04, GOLD), B(0.16, 0.04, 0.04, 0, 0, 0.12, GOLD), B(0.03, 0.08, 0.78, 0, 0, 0.52, STEEL), B(0.02, 0.03, 0.7, 0, 0.04, 0.52, 0xffffff)],
}));

/** Xạ Thủ Hải Quân — musket rifleman */
export const mkRifle = () => buildVoxel('mf_rifle', () => join(limbs(WH, WH, NAVY, NAVY, BOOT), sailorTop(), marineHead(), {
  chest: [B(0.06, 0.4, 0.04, 0.1, 0.12, -0.16, BROWN, false, 0, 0, 0.6)],
  grip: [B(0.06, 0.1, 0.5, 0, -0.02, 0.1, WOOD), B(0.04, 0.05, 0.8, 0, 0.03, 0.72, STEEL2), B(0.05, 0.06, 0.06, 0, 0.05, 1.12, DARK), B(0.03, 0.16, 0.14, 0, -0.1, 0.06, WOOD)],
}));

/** Thuẫn Binh — riot shield & baton */
export const mkShield = () => buildVoxel('mf_shield', () => join(limbs(WH, WH, NAVY, NAVY, BOOT, 1.3), sailorTop(1.3), marineHead([B(0.28, 0.06, 0.04, 0, 0.16, 0.13, STEEL2)]), {
  chest: [BM(0.3, 0.22, 0.32, 0.34, 0.3, 0, STEEL2), B(0.5, 0.36, 0.06, 0, 0.17, 0.18, STEEL)],
  gripL: [B(0.12, 1.3, 0.86, 0.12, 0.05, 0.08, STEEL), B(0.13, 1.1, 0.66, 0.13, 0.05, 0.08, NAVY), B(0.14, 0.5, 0.08, 0.14, 0.12, 0.08, WH), B(0.14, 0.08, 0.4, 0.14, 0.2, 0.08, WH)],
  grip: [B(0.06, 0.06, 0.8, 0, 0, 0.3, DARK), B(0.1, 0.1, 0.12, 0, 0, 0.7, STEEL2)],
}));

/** Đội Trưởng — captain in the justice coat, rallying the line */
export const mkCaptain = () => buildVoxel('mf_captain', () => join(limbs(COAT, COAT, NAVY2, NAVY2, BOOT, 1.05), {
  hips: [B(0.36, 0.2, 0.24, 0, 0, 0, NAVY2), B(0.48, 0.66, 0.08, 0, -0.32, -0.16, COAT), BM(0.08, 0.6, 0.3, 0.22, -0.3, -0.02, COAT)],
  spine: [B(0.32, 0.28, 0.22, 0, 0.13, 0, 0x2a3a5a)],
  chest: [B(0.48, 0.34, 0.3, 0, 0.16, 0, 0x2a3a5a), B(0.56, 0.4, 0.06, 0, 0.16, -0.18, COAT), BM(0.1, 0.4, 0.32, 0.27, 0.16, 0, COAT), BM(0.2, 0.06, 0.32, 0.26, 0.34, 0, GOLD), B(0.3, 0.12, 0.02, 0, 0.12, -0.215, NAVY)],
  neck: [B(0.1, 0.12, 0.1, 0, 0.03, 0, SKIN)],
  head: [B(0.22, 0.24, 0.22, 0, 0.12, 0.02, SKIN), B(0.28, 0.06, 0.3, 0, 0.27, 0.02, WH), B(0.18, 0.08, 0.2, 0, 0.32, 0, WH), B(0.24, 0.02, 0.1, 0, 0.24, 0.17, DARK), B(0.06, 0.04, 0.02, 0, 0.29, 0.155, GOLD, true), BM(0.04, 0.03, 0.02, 0.05, 0.13, 0.135, DARK), B(0.16, 0.05, 0.03, 0, 0.04, 0.12, 0x4a3020)],
  grip: [B(0.05, 0.05, 0.14, 0, 0, 0.04, GOLD), B(0.18, 0.05, 0.05, 0, 0, 0.12, GOLD), B(0.04, 0.09, 1.0, 0, 0, 0.64, STEEL), B(0.02, 0.03, 0.9, 0, 0.05, 0.64, 0xffffff)],
}));

/** Phó Đô Đốc — vice-admiral bruiser with the justice coat and iron gauntlets */
export const mkVice = () => buildVoxel('mf_vice', () => join(limbs(COAT, COAT, DARK, DARK, BOOT, 1.55, SKIN), {
  hips: [B(0.52, 0.26, 0.34, 0, 0, 0, DARK), B(0.7, 0.9, 0.08, 0, -0.42, -0.22, COAT), BM(0.08, 0.8, 0.44, 0.34, -0.38, -0.02, COAT)],
  spine: [B(0.5, 0.32, 0.34, 0, 0.13, 0.02, 0x30406a)],
  chest: [B(0.74, 0.46, 0.44, 0, 0.18, 0.02, 0x30406a), B(0.84, 0.5, 0.06, 0, 0.18, -0.26, COAT), BM(0.14, 0.5, 0.48, 0.42, 0.18, 0, COAT), BM(0.3, 0.08, 0.48, 0.38, 0.42, 0, GOLD), B(0.24, 0.24, 0.02, 0, 0.2, -0.295, NAVY), B(0.12, 0.1, 0.02, 0, 0.22, -0.3, WH)],
  neck: [B(0.22, 0.12, 0.2, 0, 0.03, 0.04, SKIN)],
  head: [B(0.34, 0.32, 0.32, 0, 0.14, 0.04, SKIN), B(0.36, 0.1, 0.34, 0, 0.32, 0.02, 0x9a9aa0), B(0.3, 0.12, 0.08, 0, 0.0, 0.2, 0x9a9aa0), BM(0.06, 0.04, 0.02, 0.08, 0.16, 0.205, DARK), BM(0.1, 0.03, 0.02, 0.08, 0.21, 0.205, 0x5a5a60)],
  handL: [B(0.2, 0.2, 0.2, 0, -0.08, 0, STEEL2), B(0.22, 0.06, 0.22, 0, 0.02, 0, GOLD)], handR: [B(0.2, 0.2, 0.2, 0, -0.08, 0, STEEL2), B(0.22, 0.06, 0.22, 0, 0.02, 0, GOLD)],
}), { shadow: true });

/** Pacifista — towering cyborg with the mouth-laser glow */
export const mkPacifista = () => buildVoxel('mf_pacifista', () => join(limbs(PAC, PAC, PAC, PAC, DARK, 1.6, PAC2), {
  hips: [B(0.56, 0.28, 0.36, 0, 0, 0, PAC), B(0.6, 0.16, 0.38, 0, -0.12, 0, PAC2)],
  spine: [B(0.56, 0.34, 0.38, 0, 0.14, 0.02, PAC)],
  chest: [B(0.86, 0.5, 0.5, 0, 0.18, 0.02, PAC), B(0.6, 0.06, 0.52, 0, 0.36, 0.02, PAC2), BM(0.36, 0.32, 0.4, 0.46, 0.32, 0, PAC2), B(0.2, 0.2, 0.03, 0, 0.18, 0.28, 0xb0a070), B(0.12, 0.12, 0.02, 0, 0.18, 0.295, GLOW, true), B(0.44, 0.5, 0.3, 0, 0.2, -0.36, 0x6a5a4a), B(0.48, 0.06, 0.34, 0, 0.46, -0.36, BROWN)],
  neck: [B(0.26, 0.12, 0.24, 0, 0.03, 0.04, PAC2)],
  head: [B(0.4, 0.36, 0.38, 0, 0.16, 0.04, PAC2), B(0.42, 0.1, 0.4, 0, 0.36, 0.04, DARK), BM(0.08, 0.08, 0.06, 0.16, 0.42, 0.04, DARK), B(0.26, 0.06, 0.02, 0, 0.2, 0.235, GLOW, true), B(0.18, 0.08, 0.02, 0, 0.06, 0.235, GLOW, true), B(0.4, 0.05, 0.02, 0, 0.27, 0.235, DARK)],
  handL: [B(0.24, 0.24, 0.24, 0, -0.1, 0, PAC2), B(0.1, 0.1, 0.02, 0, -0.1, 0.125, GLOW, true)], handR: [B(0.24, 0.24, 0.24, 0, -0.1, 0, PAC2), B(0.1, 0.1, 0.02, 0, -0.1, 0.125, GLOW, true)],
}), { shadow: true });

/** Each skin borrows an existing combat brain. */
export const MARINE_SPECIES: Partial<Record<Species, SDef>> = {
  drone: { name: 'Lính Hải Quân', kind: 'grunt', scale: 1.0, radius: 0.42, hp: 48, speed: 4.6, poise: 0, mk: mkMarine, shadow: false, h: 1.8 },
  lancer: { name: 'Xạ Thủ Hải Quân', kind: 'gunner', scale: 1.0, radius: 0.45, hp: 50, speed: 3.9, poise: 0, mk: mkRifle, shadow: false, h: 1.9 },
  bulwark: { name: 'Thuẫn Binh', kind: 'grunt', scale: 1.22, radius: 0.7, hp: 170, speed: 3.0, poise: 0, mk: mkShield, shadow: true, h: 2.3 },
  herald: { name: 'Đội Trưởng Hải Quân', kind: 'gunner', scale: 1.15, radius: 0.55, hp: 240, speed: 3.6, poise: 0, mk: mkCaptain, shadow: true, h: 2.2 },
  brute: { name: 'Phó Đô Đốc', kind: 'boss', scale: 1.55, radius: 0.85, hp: 420, speed: 4.8, poise: 120, mk: mkVice, shadow: true, h: 2.9 },
  raider: { name: 'Lính Đột Kích', kind: 'grunt', scale: 1.0, radius: 0.5, hp: 58, speed: 7.4, poise: 0, mk: mkMarine, shadow: false, h: 1.8 },
};
/** Pacifista shares the heavy brute brain but at colossal scale — campaign adds its laser. */
export const PACIFISTA_DEF: SDef = { name: 'Pacifista', kind: 'boss', scale: 2.45, radius: 1.35, hp: 1100, speed: 3.2, poise: 320, mk: mkPacifista, shadow: true, h: 4.5 };
