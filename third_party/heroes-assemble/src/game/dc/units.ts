import * as THREE from 'three';
import { Enemy, type EKind, type HitInfo } from '../enemy';
import type { Game } from '../game';
import { Rig, toonGrad, type Pose } from '../rig';
import { merge, torso, L_STANCE, L_LUNGE, L_WIDE, L_TUCK, L_STAND, L_CROUCH, POSE_HURT, POSE_DOWN, locomotion, A_HIGH_R, A_HIGH_L, A_LOW_R, A_LOW_L } from '../poses';
import { audio } from '../audio';
import { B, BM, buildVoxel, glowMat, mergeBoxes, type Spec, type VB, type VoxelModel, type Part } from '../war/voxel';
import type { DCCampaign } from './campaign';

/* =====================================================================================
 * LỰC LƯỢNG PHÒNG VỆ WASHINGTON — voxel army of the Missile President campaign.
 * Humanoids reuse the shared Rig (same pose library as the roster); vehicles and
 * emplacements are merged voxel hulls with rotating turrets.
 * ===================================================================================== */

export type UType = 'guard' | 'agent' | 'pmc' | 'rifle' | 'mg' | 'drone' | 'apc' | 'launcher' | 'limo' | 'aa' | 'console' | 'silo' | 'barrier' | 'speaker' | 'pylon'
  | 'chief' | 'general' | 'aegis' | 'operator';
export type Role = 'melee' | 'gun' | 'heavy' | 'vehicle' | 'air' | 'static' | 'boss';
export interface UDef { name: string; kind: EKind; scale: number; radius: number; hp: number; speed: number; poise: number; h: number; role: Role; mk: () => VoxelModel; armor?: number; hover?: number; score: number }

// ------------------------------------------------------------------ palette
export const P = {
  SUIT: 0x15171e, SUIT2: 0x22252e, SHIRT: 0xeeeef2, TIE: 0xd01c2c, SKIN: 0xe0aa7e, SKIN2: 0xb98a62, SHADES: 0x060608,
  NAVY: 0x1c2a44, NAVY2: 0x101a2c, CAMO: 0x4d5a3a, CAMO2: 0x39432b, CAMO3: 0x6b6b45, TAN: 0xb59a6a, TAN2: 0x8a7450, TAN3: 0x5e4f38,
  BLACK: 0x111114, GUN: 0x2a2c30, STEEL: 0x6a7078, STEEL2: 0x8f98a2, GOLD: 0xf0c040, WHITE: 0xe8e8ee, BLOND: 0xf2c75a,
  RED: 0xff3030, BLUE: 0x3aa0ff, AMBER: 0xffb030, GREEN: 0x50ff8a, OLIVE: 0x55603e, OLIVE2: 0x3f4830, CONC: 0x8a8a8e,
};
const C = P;

function limbs(arm: number, fore: number, thigh: number, shin: number, foot: number, w = 1): Spec {
  return {
    armL: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)], armR: [B(0.12 * w, 0.3, 0.12 * w, 0, -0.15, 0, arm)],
    elbowL: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)], elbowR: [B(0.11 * w, 0.28, 0.11 * w, 0, -0.13, 0, fore)],
    thighL: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)], thighR: [B(0.14 * w, 0.44, 0.15 * w, 0, -0.22, 0, thigh)],
    kneeL: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)], kneeR: [B(0.12 * w, 0.42, 0.13 * w, 0, -0.2, -0.02, shin)],
    footL: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, foot)], footR: [B(0.14 * w, 0.08, 0.27, 0, -0.04, 0.05, foot)],
  };
}
function join(...ss: Spec[]): Spec {
  const o: Spec = {};
  for (const s of ss) for (const k of Object.keys(s) as Part[]) o[k] = [...(o[k] ?? []), ...(s[k] ?? [])];
  return o;
}
const hands = (c: number): Spec => ({ handL: [B(0.1, 0.11, 0.1, 0, -0.06, 0, c)], handR: [B(0.1, 0.11, 0.1, 0, -0.06, 0, c)] });
const pistol: VB[] = [B(0.05, 0.08, 0.26, 0, 0.02, 0.1, C.GUN), B(0.04, 0.12, 0.06, 0, -0.06, 0.0, C.BLACK), B(0.03, 0.03, 0.03, 0, 0.03, 0.25, C.AMBER, true)];
const rifle: VB[] = [B(0.07, 0.1, 0.78, 0, 0.02, 0.26, C.GUN), B(0.05, 0.16, 0.08, 0, -0.1, 0.16, C.BLACK), B(0.05, 0.12, 0.2, 0, -0.04, -0.1, C.BLACK), B(0.04, 0.04, 0.22, 0, 0.04, 0.72, C.BLACK), B(0.06, 0.05, 0.12, 0, 0.1, 0.22, C.STEEL)];

/** Cận Vệ Tổng Thống — black suit, shades, earpiece, sidearm */
const mkGuard = () => buildVoxel('dc-guard', () => join(limbs(C.SUIT, C.SUIT, C.SUIT2, C.SUIT2, C.BLACK), hands(C.SKIN), {
  hips: [B(0.34, 0.18, 0.23, 0, 0, 0, C.SUIT2)],
  spine: [B(0.3, 0.26, 0.21, 0, 0.12, 0, C.SUIT)],
  chest: [B(0.46, 0.34, 0.28, 0, 0.15, 0, C.SUIT), B(0.12, 0.3, 0.02, 0, 0.16, 0.145, C.SHIRT), B(0.04, 0.26, 0.02, 0, 0.14, 0.158, C.BLACK), BM(0.08, 0.3, 0.02, 0.09, 0.16, 0.15, C.SUIT2, false, 0, 0, 0.2)],
  neck: [B(0.11, 0.12, 0.11, 0, 0.03, 0, C.SKIN)],
  head: [B(0.23, 0.25, 0.25, 0, 0.12, 0.02, C.SKIN), B(0.25, 0.08, 0.27, 0, 0.26, 0.0, C.BLACK), B(0.22, 0.05, 0.03, 0, 0.15, 0.15, C.SHADES), B(0.02, 0.1, 0.02, 0.12, 0.06, 0.02, C.WHITE)],
  grip: pistol,
}));
/** Mật Vụ Đặc Nhiệm — navy SWAT, riot shield + SMG */
const mkAgent = () => buildVoxel('dc-agent', () => join(limbs(C.NAVY, C.NAVY, C.NAVY2, C.NAVY2, C.BLACK, 1.15), hands(C.BLACK), {
  hips: [B(0.36, 0.2, 0.25, 0, 0, 0, C.NAVY2)],
  spine: [B(0.32, 0.27, 0.23, 0, 0.12, 0, C.NAVY)],
  chest: [B(0.5, 0.38, 0.32, 0, 0.15, 0, C.NAVY2), B(0.4, 0.1, 0.02, 0, 0.2, 0.17, C.WHITE), BM(0.1, 0.12, 0.06, 0.12, 0.05, 0.17, C.BLACK)],
  neck: [B(0.12, 0.12, 0.12, 0, 0.03, 0, C.BLACK)],
  head: [B(0.28, 0.28, 0.3, 0, 0.13, 0.02, C.NAVY2), B(0.24, 0.08, 0.03, 0, 0.12, 0.17, C.BLUE, true), B(0.3, 0.06, 0.32, 0, 0.28, 0, C.BLACK)],
  grip: [B(0.07, 0.1, 0.5, 0, 0.02, 0.16, C.GUN), B(0.05, 0.16, 0.06, 0, -0.1, 0.12, C.BLACK)],
  gripL: [B(0.7, 0.95, 0.06, 0, 0.05, 0.16, 0x3a4458), B(0.5, 0.1, 0.02, 0, 0.32, 0.2, C.WHITE), B(0.22, 0.08, 0.02, 0, 0.18, 0.2, C.BLUE, true), B(0.72, 0.05, 0.08, 0, -0.42, 0.16, C.BLACK)],
}), { shadow: true });
/** Lính Đánh Thuê Tư Nhân — tan plate carrier, balaclava, shotgun */
const mkPmc = () => buildVoxel('dc-pmc', () => join(limbs(C.TAN, C.TAN2, C.TAN2, C.TAN3, C.BLACK), hands(C.BLACK), {
  hips: [B(0.34, 0.18, 0.23, 0, 0, 0, C.TAN3)],
  spine: [B(0.3, 0.26, 0.22, 0, 0.12, 0, C.TAN2)],
  chest: [B(0.48, 0.36, 0.3, 0, 0.15, 0, C.TAN), B(0.36, 0.28, 0.06, 0, 0.14, 0.16, C.TAN3), BM(0.07, 0.12, 0.05, 0.1, 0.1, 0.2, C.BLACK)],
  neck: [B(0.11, 0.12, 0.11, 0, 0.03, 0, C.BLACK)],
  head: [B(0.24, 0.26, 0.26, 0, 0.12, 0.02, C.BLACK), B(0.16, 0.05, 0.02, 0, 0.15, 0.14, C.SKIN), BM(0.04, 0.03, 0.02, 0.05, 0.15, 0.15, C.AMBER, true)],
  grip: [B(0.08, 0.1, 0.72, 0, 0.02, 0.24, C.GUN), B(0.09, 0.08, 0.3, 0, -0.06, 0.42, C.TAN3), B(0.06, 0.15, 0.2, 0, -0.06, -0.1, C.TAN3)],
}));
/** Lính Bộ Binh — camo fatigues, helmet, assault rifle */
const mkRifle = () => buildVoxel('dc-rifle', () => join(limbs(C.CAMO, C.CAMO2, C.CAMO2, C.CAMO3, C.BLACK), hands(C.SKIN2), {
  hips: [B(0.34, 0.18, 0.23, 0, 0, 0, C.CAMO2)],
  spine: [B(0.3, 0.26, 0.21, 0, 0.12, 0, C.CAMO)],
  chest: [B(0.46, 0.35, 0.29, 0, 0.15, 0, C.CAMO), B(0.38, 0.26, 0.05, 0, 0.13, 0.16, C.CAMO2), B(0.3, 0.28, 0.12, 0, 0.14, -0.2, C.CAMO3)],
  neck: [B(0.11, 0.12, 0.11, 0, 0.03, 0, C.SKIN2)],
  head: [B(0.22, 0.24, 0.24, 0, 0.12, 0.02, C.SKIN2), B(0.3, 0.13, 0.31, 0, 0.27, 0, C.CAMO2), B(0.32, 0.03, 0.33, 0, 0.21, 0, C.CAMO3), B(0.18, 0.04, 0.02, 0, 0.15, 0.14, C.BLACK)],
  grip: rifle,
}));
/** Xạ Thủ Súng Máy — heavy armour and a rotary gun */
const mkMg = () => buildVoxel('dc-mg', () => join(limbs(C.CAMO2, C.OLIVE2, C.OLIVE2, C.CAMO2, C.BLACK, 1.35), hands(C.BLACK), {
  hips: [B(0.42, 0.22, 0.28, 0, 0, 0, C.OLIVE2)],
  spine: [B(0.38, 0.3, 0.27, 0, 0.13, 0, C.OLIVE)],
  chest: [B(0.6, 0.42, 0.38, 0, 0.17, 0, C.OLIVE), B(0.5, 0.32, 0.06, 0, 0.16, 0.2, C.OLIVE2), BM(0.18, 0.12, 0.3, 0.32, 0.32, 0, C.CAMO2), B(0.42, 0.4, 0.2, 0, 0.12, -0.26, C.GUN)],
  neck: [B(0.14, 0.12, 0.14, 0, 0.03, 0, C.BLACK)],
  head: [B(0.3, 0.3, 0.3, 0, 0.14, 0.02, C.OLIVE2), B(0.24, 0.06, 0.03, 0, 0.14, 0.17, C.RED, true), B(0.34, 0.06, 0.34, 0, 0.3, 0, C.BLACK)],
  grip: [B(0.22, 0.22, 0.9, 0, 0.0, 0.34, C.GUN), B(0.06, 0.06, 0.5, 0.06, 0.06, 0.92, C.STEEL), B(0.06, 0.06, 0.5, -0.06, 0.06, 0.92, C.STEEL), B(0.06, 0.06, 0.5, 0, -0.06, 0.92, C.STEEL), B(0.12, 0.25, 0.25, 0, -0.2, 0.1, 0x3c3a2a)],
}), { shadow: true });
/** Đặc Vụ Trưởng Kane — guard commander */
const mkChief = () => buildVoxel('dc-chief', () => join(limbs(C.SUIT, C.SUIT, C.SUIT2, C.SUIT2, C.BLACK, 1.1), hands(C.BLACK), {
  hips: [B(0.36, 0.2, 0.24, 0, 0, 0, C.SUIT2)],
  spine: [B(0.32, 0.27, 0.22, 0, 0.12, 0, C.SUIT)],
  chest: [B(0.5, 0.36, 0.3, 0, 0.15, 0, C.SUIT), B(0.12, 0.32, 0.02, 0, 0.16, 0.155, C.SHIRT), B(0.05, 0.28, 0.02, 0, 0.14, 0.168, C.TIE), BM(0.05, 0.05, 0.02, 0.17, 0.25, 0.16, C.GOLD, true), BM(0.2, 0.06, 0.3, 0.28, 0.3, 0, C.SUIT2)],
  neck: [B(0.11, 0.12, 0.11, 0, 0.03, 0, C.SKIN)],
  head: [B(0.24, 0.26, 0.26, 0, 0.12, 0.02, C.SKIN), B(0.26, 0.06, 0.27, 0, 0.27, 0, 0x8a8a8a), B(0.24, 0.06, 0.03, 0, 0.15, 0.15, C.RED, true), B(0.02, 0.12, 0.02, 0.13, 0.06, 0.02, C.WHITE)],
  grip: pistol, gripL: pistol,
}), { shadow: true, glowK: 2.8 });
/** Tướng Thiết Giáp Bulldog — power-armoured general with a cannon arm */
const mkGeneral = () => buildVoxel('dc-general', () => join(limbs(C.OLIVE, C.OLIVE2, C.OLIVE2, C.OLIVE, C.BLACK, 1.6), {
  hips: [B(0.5, 0.26, 0.34, 0, 0, 0, C.OLIVE2)],
  spine: [B(0.46, 0.34, 0.32, 0, 0.14, 0, C.OLIVE)],
  chest: [B(0.78, 0.5, 0.46, 0, 0.18, 0, C.OLIVE), B(0.6, 0.36, 0.06, 0, 0.18, 0.24, C.OLIVE2), BM(0.28, 0.2, 0.44, 0.44, 0.36, 0, C.CAMO2), B(0.3, 0.06, 0.02, -0.12, 0.3, 0.27, C.RED, true), BM(0.06, 0.06, 0.02, 0.16, 0.3, 0.27, C.GOLD, true), B(0.5, 0.5, 0.26, 0, 0.18, -0.32, C.GUN), BM(0.08, 0.3, 0.08, 0.14, 0.52, -0.36, C.GUN)],
  neck: [B(0.16, 0.12, 0.16, 0, 0.03, 0, C.SKIN2)],
  head: [B(0.28, 0.28, 0.28, 0, 0.13, 0.02, C.SKIN2), B(0.36, 0.1, 0.38, 0, 0.29, 0.02, C.OLIVE2), B(0.4, 0.04, 0.16, 0, 0.25, 0.22, C.OLIVE2), BM(0.04, 0.04, 0.02, 0.06, 0.32, 0.21, C.GOLD, true), B(0.2, 0.05, 0.02, 0, 0.1, 0.15, C.BLACK)],
  handL: [B(0.2, 0.2, 0.2, 0, -0.08, 0, C.OLIVE2)],
  handR: [B(0.3, 0.3, 0.3, 0, -0.08, 0, C.GUN), B(0.18, 0.18, 0.8, 0, -0.1, 0.4, C.GUN), B(0.22, 0.22, 0.1, 0, -0.1, 0.82, C.STEEL), B(0.1, 0.1, 0.04, 0, -0.1, 0.88, C.AMBER, true)],
}), { shadow: true });
/** Chỉ Huy Lá Chắn Aegis — missile-defence commander */
const mkAegis = () => buildVoxel('dc-aegis', () => join(limbs(C.WHITE, C.STEEL2, C.WHITE, C.STEEL2, C.NAVY, 1.2), hands(C.NAVY), {
  hips: [B(0.38, 0.2, 0.26, 0, 0, 0, C.NAVY)],
  spine: [B(0.34, 0.28, 0.24, 0, 0.12, 0, C.WHITE)],
  chest: [B(0.56, 0.4, 0.34, 0, 0.16, 0, C.WHITE), B(0.2, 0.2, 0.04, 0, 0.18, 0.18, C.BLUE, true), BM(0.24, 0.14, 0.36, 0.34, 0.32, 0, C.STEEL2), BM(0.04, 0.5, 0.04, 0.2, 0.5, -0.22, C.BLUE, true, -0.4)],
  neck: [B(0.12, 0.12, 0.12, 0, 0.03, 0, C.NAVY)],
  head: [B(0.28, 0.3, 0.3, 0, 0.14, 0.02, C.WHITE), B(0.26, 0.09, 0.03, 0, 0.15, 0.17, C.BLUE, true), B(0.04, 0.2, 0.2, 0, 0.32, -0.02, C.BLUE, true)],
  gripL: [B(0.06, 0.06, 0.06, 0, 0, 0.1, C.BLUE, true)],
}), { shadow: true, glowK: 3 });
/** Người Điều Hành — strategic weapons operator: lab coat, headset, hover pack */
const mkOperator = () => buildVoxel('dc-operator', () => join(limbs(C.WHITE, C.WHITE, C.SUIT2, C.SUIT2, C.BLACK, 1.05), hands(0xd8d8d8), {
  hips: [B(0.36, 0.3, 0.26, 0, -0.06, 0, C.WHITE)],
  spine: [B(0.32, 0.27, 0.23, 0, 0.12, 0, C.WHITE)],
  chest: [B(0.48, 0.36, 0.3, 0, 0.15, 0, C.WHITE), B(0.12, 0.3, 0.02, 0, 0.16, 0.155, C.NAVY), B(0.36, 0.42, 0.22, 0, 0.12, -0.26, C.GUN), BM(0.1, 0.12, 0.1, 0.12, -0.12, -0.3, C.AMBER, true)],
  neck: [B(0.11, 0.12, 0.11, 0, 0.03, 0, C.SKIN)],
  head: [B(0.24, 0.26, 0.26, 0, 0.12, 0.02, C.SKIN), B(0.26, 0.08, 0.28, 0, 0.27, -0.01, 0x6a5a4a), B(0.22, 0.06, 0.03, 0, 0.15, 0.15, C.GREEN, true), BM(0.04, 0.1, 0.1, 0.13, 0.12, 0.02, C.BLACK), B(0.02, 0.02, 0.12, 0.12, 0.06, 0.12, C.BLACK)],
  gripL: [B(0.22, 0.04, 0.3, 0, 0, 0.12, C.GUN), B(0.18, 0.01, 0.24, 0, 0.025, 0.12, C.GREEN, true)],
}), { shadow: true, glowK: 2.6 });

// ------------------------------------------------------------------ hulls (vehicles & emplacements)
const hullCache = new Map<string, { body: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; parts: Map<string, { body: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; at: THREE.Vector3 }> }>();
type HullSpec = { body: (VB | VB[])[]; parts?: Record<string, { at: [number, number, number]; boxes: (VB | VB[])[] }> };
function mkHull(key: string, spec: () => HullSpec, shadow = true): VoxelModel {
  let c = hullCache.get(key);
  if (!c) {
    const s = spec();
    const split = (l0: (VB | VB[])[]) => { const l = l0.flat() as VB[]; return ({ body: mergeBoxes(l.filter(b => !b.g)), glow: l.some(b => b.g) ? mergeBoxes(l.filter(b => b.g)) : null }); };
    const parts = new Map<string, { body: THREE.BufferGeometry; glow: THREE.BufferGeometry | null; at: THREE.Vector3 }>();
    for (const [k, v] of Object.entries(s.parts ?? {})) parts.set(k, { ...split(v.boxes), at: new THREE.Vector3(...v.at) });
    c = { ...split(s.body), parts };
    hullCache.set(key, c);
  }
  const rig = new Rig();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff });
  const gm = glowMat(2.6);
  const glow: THREE.Mesh[] = [], body: THREE.Mesh[] = [];
  const hull = new THREE.Group(); hull.name = 'hull'; rig.root.add(hull);
  const add = (parent: THREE.Object3D, b: THREE.BufferGeometry, gl: THREE.BufferGeometry | null) => {
    const m = new THREE.Mesh(b, mat); m.castShadow = shadow; parent.add(m); body.push(m);
    if (gl) { const gmesh = new THREE.Mesh(gl, gm); parent.add(gmesh); glow.push(gmesh); }
  };
  add(hull, c.body, c.glow);
  for (const [k, v] of c.parts) { const grp = new THREE.Group(); grp.name = k; grp.position.copy(v.at); hull.add(grp); add(grp, v.body, v.glow); }
  // hide humanoid joints: hulls never pose
  rig.body.visible = false;
  return { rig, mats: [mat], weapon: new THREE.Group(), glow, body } as unknown as VoxelModel;
}
const wheels = (xs: number[], zs: number[], y = 0.42, r = 0.42): VB[] => xs.flatMap(x => zs.flatMap(z => [B(0.3, r * 2, r * 2, x, y, z, C.BLACK), B(0.32, r * 0.9, r * 0.9, x, y, z, C.STEEL)]));
const mkApc = () => mkHull('dc-apc', () => ({
  body: [B(2.2, 1.0, 4.4, 0, 1.0, 0, C.OLIVE), B(2.0, 0.5, 3.6, 0, 1.75, -0.2, C.OLIVE2), B(2.2, 0.5, 0.8, 0, 0.9, 2.3, C.OLIVE2, false, 0.5), B(0.5, 0.1, 0.3, -0.6, 1.3, 2.45, C.AMBER, true), B(0.5, 0.1, 0.3, 0.6, 1.3, 2.45, C.AMBER, true),
    B(2.3, 0.12, 4.5, 0, 0.55, 0, C.BLACK), B(0.6, 0.3, 0.02, 0.7, 1.75, 1.62, C.WHITE), ...wheels([-1.15, 1.15], [-1.5, 0, 1.5])],
  parts: { turret: { at: [0, 2.1, -0.3], boxes: [B(1.2, 0.5, 1.4, 0, 0.2, 0, C.OLIVE), B(0.18, 0.18, 1.8, 0, 0.25, 1.4, C.GUN), B(0.24, 0.24, 0.2, 0, 0.25, 2.3, C.STEEL), B(0.1, 0.1, 0.6, 0.45, 0.35, 0.8, C.GUN), B(0.3, 0.1, 0.2, -0.35, 0.5, -0.3, C.RED, true)] } },
}));
const mkLauncher = () => mkHull('dc-launcher', () => ({
  body: [B(2.0, 1.2, 1.6, 0, 1.1, 2.0, C.OLIVE2), B(1.8, 0.5, 0.1, 0, 1.4, 2.81, 0x9ac8ee), B(2.1, 0.6, 4.4, 0, 0.75, -0.6, C.OLIVE), B(0.4, 0.1, 0.1, -0.7, 0.8, 2.82, C.AMBER, true), B(0.4, 0.1, 0.1, 0.7, 0.8, 2.82, C.AMBER, true),
    ...wheels([-1.05, 1.05], [2.0, -0.6, -1.9], 0.45, 0.45)],
  parts: { rack: { at: [0, 1.25, -0.9], boxes: [B(1.8, 0.2, 3.0, 0, 0, 0, C.GUN), ...[-0.55, 0, 0.55].flatMap(x => [0.32, 0.72].flatMap(y => [B(0.34, 0.34, 2.6, x, y, 0.1, C.OLIVE2), B(0.22, 0.22, 0.05, x, y, 1.42, C.RED, true)]))] } },
}));
const mkLimo = () => mkHull('dc-limo', () => ({
  body: [B(2.0, 0.8, 6.2, 0, 0.75, 0, C.BLACK), B(1.8, 0.6, 3.2, 0, 1.45, -0.4, C.SUIT2), B(1.82, 0.4, 3.0, 0, 1.45, -0.4, 0x2a3a52), B(2.02, 0.08, 6.22, 0, 1.0, 0, 0x8a8a90),
    B(0.06, 0.6, 0.06, -0.85, 1.4, 2.7, C.STEEL), B(0.06, 0.6, 0.06, 0.85, 1.4, 2.7, C.STEEL), B(0.4, 0.26, 0.02, -0.65, 1.62, 2.7, C.RED), B(0.4, 0.26, 0.02, 0.65, 1.62, 2.7, 0x2a4aa0), B(0.18, 0.12, 0.022, 0.55, 1.68, 2.71, C.WHITE),
    B(0.4, 0.12, 0.05, -0.65, 0.85, 3.1, C.WHITE, true), B(0.4, 0.12, 0.05, 0.65, 0.85, 3.1, C.WHITE, true), B(0.4, 0.12, 0.05, -0.65, 0.85, -3.1, C.RED, true), B(0.4, 0.12, 0.05, 0.65, 0.85, -3.1, C.RED, true),
    B(0.3, 0.08, 0.3, 0, 1.78, 0.6, C.GOLD), ...wheels([-1.0, 1.0], [-2.1, 2.1], 0.42, 0.42)],
}));
const mkAA = () => mkHull('dc-aa', () => ({
  body: [B(3.0, 0.6, 3.0, 0, 0.3, 0, C.CONC), B(2.4, 0.5, 2.4, 0, 0.85, 0, C.OLIVE2), ...[-1.4, 1.4].flatMap(x => [B(0.5, 0.7, 2.8, x, 0.65, 0, 0x6b5a3a), B(2.8, 0.7, 0.5, 0, 0.65, x, 0x6b5a3a)])],
  parts: { turret: { at: [0, 1.3, 0], boxes: [B(1.4, 0.7, 1.4, 0, 0.3, 0, C.OLIVE), B(0.16, 0.16, 2.2, -0.3, 0.6, 1.1, C.GUN, false, -0.6), B(0.16, 0.16, 2.2, 0.3, 0.6, 1.1, C.GUN, false, -0.6), B(0.5, 0.5, 0.1, 0, 0.8, -0.6, C.STEEL), B(0.2, 0.2, 0.05, 0, 0.8, -0.66, C.RED, true)] } },
}));
const mkConsole = () => mkHull('dc-console', () => ({
  body: [B(1.8, 1.1, 1.0, 0, 0.55, 0, C.GUN), B(1.6, 0.8, 0.1, 0, 1.4, -0.3, C.BLACK, false, -0.3), B(1.4, 0.6, 0.02, 0, 1.42, -0.24, C.GREEN, true, -0.3), B(1.7, 0.08, 0.7, 0, 1.12, 0.1, C.STEEL),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map(x => B(0.12, 0.05, 0.12, x, 1.18, 0.2, x > 0 ? C.RED : C.AMBER, true)), B(0.3, 2.4, 0.3, -1.0, 1.2, -0.3, C.GUN), B(0.36, 0.2, 0.36, -1.0, 2.5, -0.3, C.RED, true)],
}), false);
const mkSilo = () => mkHull('dc-silo', () => ({
  body: [B(4.6, 0.4, 4.6, 0, 0.2, 0, C.CONC), B(3.6, 0.3, 3.6, 0, 0.5, 0, 0x5a5a60), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => B(0.5, 0.2, 0.5, x * 1.9, 0.5, z * 1.9, C.AMBER, true)),
    B(1.0, 6.5, 1.0, 0, 3.6, 0, C.WHITE), B(1.04, 0.5, 1.04, 0, 1.4, 0, C.BLACK), B(0.8, 0.9, 0.8, 0, 7.3, 0, C.WHITE), B(0.5, 0.6, 0.5, 0, 8.0, 0, C.RED), B(0.2, 0.3, 0.2, 0, 8.4, 0, C.RED),
    BM(0.1, 1.2, 0.8, 0.55, 1.2, 0, C.NAVY), BM(0.8, 1.2, 0.1, 0, 1.2, 0.55, C.NAVY), B(1.06, 0.2, 1.06, 0, 4.6, 0, C.NAVY), B(0.6, 0.3, 0.02, 0, 3.2, 0.51, C.NAVY), B(1.8, 9, 0.2, -2.2, 4.5, 0, C.GUN), B(0.6, 0.2, 1.4, -1.5, 6, 0, C.GUN)],
}));
const mkBarrier = () => mkHull('dc-barrier', () => ({
  body: [B(8.0, 0.9, 1.2, 0, 0.45, 0, C.CONC), B(8.2, 0.2, 1.3, 0, 0.95, 0, 0x6a6a6e), ...[-3.6, -1.2, 1.2, 3.6].flatMap(x => [B(0.2, 2.4, 0.2, x, 2.1, 0, C.STEEL)]), B(8, 0.12, 0.12, 0, 2.2, 0, C.STEEL), B(8, 0.12, 0.12, 0, 3.0, 0, C.STEEL),
    ...[-2.4, 0, 2.4].map(x => B(1.4, 0.5, 0.06, x, 1.5, 0.64, 0xffd23a)), ...[-2.4, 0, 2.4].map(x => B(1.2, 0.14, 0.07, x, 1.5, 0.66, C.BLACK)), B(0.3, 0.3, 0.3, -4, 3.3, 0, C.RED, true), B(0.3, 0.3, 0.3, 4, 3.3, 0, 0x3a6aff, true)],
}));
const mkSpeaker = () => mkHull('dc-speaker', () => ({
  body: [B(1.6, 0.4, 1.6, 0, 0.2, 0, C.GUN), B(0.4, 5, 0.4, 0, 2.7, 0, C.STEEL), ...[3.2, 4.4].flatMap(y => [B(1.8, 1.0, 1.0, 0, y, 0.3, C.BLACK), BM(0.5, 0.5, 0.06, 0.45, y, 0.82, 0x3a3a40), BM(0.22, 0.22, 0.08, 0.45, y, 0.84, C.AMBER, true)]),
    B(2.2, 0.8, 0.1, 0, 5.5, 0.3, C.NAVY), B(2.0, 0.6, 0.06, 0, 5.5, 0.37, C.RED, true), B(0.5, 0.5, 0.5, 0, 6.2, 0, C.WHITE, true)],
}));
const mkPylon = () => mkHull('dc-pylon', () => ({
  body: [B(1.4, 0.4, 1.4, 0, 0.2, 0, C.STEEL2), B(0.5, 3.4, 0.5, 0, 2, 0, C.WHITE), ...[1.0, 2.0, 3.0].map(y => B(0.7, 0.12, 0.7, 0, y, 0, C.BLUE, true)), B(0.9, 0.9, 0.9, 0, 4.0, 0, C.BLUE, true)],
}), false);
const mkDrone = () => mkHull('dc-drone', () => ({
  body: [B(0.7, 0.24, 0.7, 0, 0.0, 0, C.GUN), B(0.36, 0.2, 0.44, 0, -0.2, 0.06, C.BLACK), B(0.12, 0.12, 0.05, 0, -0.2, 0.3, C.RED, true),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [B(0.5, 0.06, 0.08, x * 0.4, 0.05, z * 0.4, C.GUN, false, 0, x * z * 0.785), B(0.08, 0.1, 0.08, x * 0.6, 0.12, z * 0.6, C.BLACK), B(0.7, 0.02, 0.07, x * 0.6, 0.18, z * 0.6, 0xbfc6cf, false, 0, x * 0.6)]),
    B(0.08, 0.04, 0.08, 0.3, 0.14, -0.3, C.GREEN, true), B(0.2, 0.08, 0.3, 0, -0.32, 0.0, C.OLIVE2)],
}), false);

export const UNITS: Record<UType, UDef> = {
  guard: { name: 'Cận Vệ Tổng Thống', kind: 'gunner', scale: 1, radius: 0.45, hp: 62, speed: 5.0, poise: 0, h: 1.9, role: 'gun', mk: mkGuard, score: 1 },
  agent: { name: 'Mật Vụ Đặc Nhiệm', kind: 'grunt', scale: 1.08, radius: 0.55, hp: 130, speed: 3.7, poise: 0, h: 2.0, role: 'melee', mk: mkAgent, score: 2 },
  pmc: { name: 'Lính Đánh Thuê', kind: 'grunt', scale: 1, radius: 0.45, hp: 78, speed: 6.3, poise: 0, h: 1.9, role: 'melee', mk: mkPmc, score: 1 },
  rifle: { name: 'Lính Bộ Binh', kind: 'gunner', scale: 1, radius: 0.45, hp: 66, speed: 4.3, poise: 0, h: 1.9, role: 'gun', mk: mkRifle, score: 1 },
  mg: { name: 'Xạ Thủ Súng Máy', kind: 'gunner', scale: 1.22, radius: 0.65, hp: 240, speed: 2.5, poise: 0, h: 2.4, role: 'heavy', mk: mkMg, score: 3 },
  drone: { name: 'Drone Tấn Công', kind: 'gunner', scale: 1.1, radius: 0.5, hp: 44, speed: 6.5, poise: 0, h: 0.6, role: 'air', mk: mkDrone, hover: 2.3, score: 1 },
  apc: { name: 'Xe Bọc Thép', kind: 'boss', scale: 1, radius: 2.0, hp: 950, speed: 3.2, poise: 380, h: 2.6, role: 'vehicle', mk: mkApc, score: 6 },
  launcher: { name: 'Xe Phóng Tên Lửa', kind: 'boss', scale: 1, radius: 1.9, hp: 760, speed: 3.6, poise: 340, h: 2.4, role: 'vehicle', mk: mkLauncher, score: 6 },
  limo: { name: 'The Beast · Xe Tổng Thống', kind: 'boss', scale: 1, radius: 2.0, hp: 1900, speed: 4.2, poise: 9999, h: 1.9, role: 'vehicle', mk: mkLimo, score: 10 },
  aa: { name: 'Pháo Phòng Không', kind: 'boss', scale: 1, radius: 1.9, hp: 640, speed: 0, poise: 9999, h: 2.4, role: 'static', mk: mkAA, score: 5 },
  console: { name: 'Trạm Điều Khiển', kind: 'boss', scale: 1, radius: 1.1, hp: 420, speed: 0, poise: 9999, h: 2.0, role: 'static', mk: mkConsole, score: 4 },
  silo: { name: 'Hầm Phóng ICBM', kind: 'boss', scale: 1, radius: 2.4, hp: 1300, speed: 0, poise: 9999, h: 4, role: 'static', mk: mkSilo, score: 8 },
  barrier: { name: 'Hàng Rào An Ninh', kind: 'boss', scale: 1, radius: 1.2, hp: 520, speed: 0, poise: 9999, h: 3, role: 'static', mk: mkBarrier, score: 3 },
  speaker: { name: 'Tháp Loa Vận Động', kind: 'boss', scale: 1, radius: 1.0, hp: 460, speed: 0, poise: 9999, h: 5, role: 'static', mk: mkSpeaker, score: 3 },
  pylon: { name: 'Trụ Lá Chắn', kind: 'boss', scale: 1, radius: 0.8, hp: 360, speed: 0, poise: 9999, h: 4, role: 'static', mk: mkPylon, score: 2 },
  chief: { name: 'Đặc Vụ Trưởng Kane', kind: 'boss', scale: 1.35, radius: 0.8, hp: 2600, speed: 5.6, poise: 300, h: 2.6, role: 'boss', mk: mkChief, score: 20 },
  general: { name: 'Tướng Thiết Giáp Bulldog', kind: 'boss', scale: 1.7, radius: 1.15, hp: 3800, speed: 3.1, poise: 420, h: 3.3, role: 'boss', mk: mkGeneral, score: 25 },
  aegis: { name: 'Chỉ Huy Lá Chắn Aegis', kind: 'boss', scale: 1.4, radius: 0.85, hp: 3100, speed: 4.4, poise: 340, h: 2.7, role: 'boss', mk: mkAegis, score: 25 },
  operator: { name: 'Người Điều Hành Silo', kind: 'boss', scale: 1.35, radius: 0.8, hp: 3300, speed: 4.0, poise: 300, h: 2.6, role: 'boss', mk: mkOperator, hover: 0.6, score: 30 },
};
export const BOSS_TITLES: Partial<Record<UType, string>> = {
  chief: 'Chỉ Huy Lực Lượng Cận Vệ', general: 'Tư Lệnh Thiết Giáp', aegis: 'Chỉ Huy Hệ Thống Phòng Thủ Tên Lửa', operator: 'Điều Hành Tổ Hợp Vũ Khí Chiến Lược',
};

// ------------------------------------------------------------------ poses
const G_AIM: Pose = merge(torso(-0.35, 0.05), L_STANCE, { armR: [-1.55, 0.3, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.4, -0.25, 0.25], elbowL: [-0.5, 0, 0] });
const G_IDLE: Pose = merge(torso(-0.1, 0.05), L_STAND, { armR: [-0.6, 0.2, -0.1], elbowR: [-0.9, 0, 0], handR: [1.3, 0, 0], armL: [-0.2, 0, 0.2], elbowL: [-0.4, 0, 0] });
const G_EAR: Pose = merge(torso(0, 0), L_STAND, { armL: [-2.4, 0.4, 0.6], elbowL: [-2.2, 0, 0], armR: [-0.5, 0.2, -0.1], elbowR: [-0.9, 0, 0], head: [0.1, 0.3, 0] });
const A_IDLE: Pose = merge(torso(0, 0.2), L_WIDE, { armL: [-1.25, -0.3, 0.2], elbowL: [-1.0, 0, 0], armR: [-0.9, 0.2, -0.2], elbowR: [-0.6, 0, 0], handR: [1.4, 0, 0] });
const A_BASH: Pose = merge(torso(-0.5, 0.4), L_LUNGE, { armL: [-1.6, -0.6, 0.2], elbowL: [-0.2, 0, 0], armR: [0.3, 0, -0.4] });
const R_WIND: Pose = merge(torso(-0.5, -0.1), L_CROUCH, { armR: [-1.4, 0.4, -0.2], elbowR: [-0.4, 0, 0], handR: [1.5, 0, 0], armL: [-1.3, -0.3, 0.3], elbowL: [-0.6, 0, 0] });
const R_THROW_W: Pose = merge(torso(-0.6, -0.2), L_STANCE, A_HIGH_R);
const R_THROW: Pose = merge(torso(0.5, 0.3), L_LUNGE, A_LOW_R);
const MG_FIRE: Pose = merge(torso(-0.2, 0.15), L_WIDE, { armR: [-1.4, 0.2, 0], elbowR: [-0.3, 0, 0], handR: [1.5, 0, 0], armL: [-1.2, -0.3, 0.3], elbowL: [-0.9, 0, 0] });
const BOSS_IDLE: Pose = merge(torso(0, 0.2), L_WIDE, { armR: [-0.6, 0.3, -0.3], elbowR: [-0.9, 0, 0], handR: [1.2, 0, 0], armL: [-0.6, -0.3, 0.3], elbowL: [-0.9, 0, 0], handL: [1.2, 0, 0] });
const BOSS_SMASH_W: Pose = merge(torso(0, -0.4), L_WIDE, A_HIGH_R, A_HIGH_L, { head: [-0.4, 0, 0] });
const BOSS_SMASH: Pose = merge(torso(0, 0.8), L_CROUCH, A_LOW_R, A_LOW_L);
const BOSS_DASH: Pose = merge(torso(0, 0.8), L_LUNGE, { armR: [0.9, 0, -0.5], armL: [0.9, 0, 0.5], head: [0.3, 0, 0] });
const BOSS_CAST: Pose = merge(torso(0, -0.3), L_WIDE, A_HIGH_R, { armL: [-1.6, -0.6, 0.4], elbowL: [-0.2, 0, 0], head: [-0.3, 0, 0] });
const DUAL_AIM: Pose = merge(torso(-0.2, 0.05), L_STANCE, { armR: [-1.55, 0.3, 0], elbowR: [0, 0, 0], handR: [1.57, 0, 0], armL: [-1.55, -0.3, 0], elbowL: [0, 0, 0], handL: [1.57, 0, 0] });

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
let SQUAD_ID = 1;
export class Squad {
  id = SQUAD_ID++;
  members: Trooper[] = [];
  alert = false; alertT = 0;
  tactic: 'hold' | 'assault' | 'flank' | 'ambush' | 'protect' | 'retreat' | 'counter' = 'hold';
  backup = false; size0 = 0;
  vip: Pick<Enemy, 'pos' | 'alive'> | null = null;
  constructor(public anchor: THREE.Vector3, public name = 'Tổ') {}
  get alive() { let n = 0; for (const m of this.members) if (m.alive) n++; return n; }
}

/** One soldier, vehicle, emplacement or sub-boss. */
export class Trooper extends Enemy {
  ut: UType; def: UDef; host: DCCampaign; label: string; title = '';
  squad: Squad | null = null; slot = Math.random() * Math.PI * 2;
  alerted = false; ambusher = false; hold = false; objective = '';
  atkKind = ''; atkWind = 0.5; atkReach = 2; fired = 0; burst = 0; burstT = 0;
  goal = new THREE.Vector3(); goalT = 0; strafe = Math.random() < 0.5 ? 1 : -1; meleeToken = false;
  armorDR = 0; shield = 0; buff = 0; hover = 0; turretYaw = 0; path: THREE.Vector3[] | null = null; pathI = 0;
  bossPhase = 0; mech: Record<string, number> = {}; summonsT = 0; vm: VoxelModel; enrage = false;
  tele: { done: boolean }[] = [];
  private mv = new THREE.Vector3();

  constructor(ut: UType, host: DCCampaign, pos: THREE.Vector3) {
    const d = UNITS[ut];
    const vm = d.mk();
    super(d.kind, host.g.scene, pos, vm);
    this.vm = vm; this.ut = ut; this.def = d; this.host = host; this.label = d.name; this.title = BOSS_TITLES[ut] ?? '';
    this.scale = d.scale; this.root.scale.setScalar(d.scale);
    this.radius = d.radius; this.height = d.h;
    this.maxHp = this.hp = Math.round(d.hp * host.hpScale(ut));
    this.poiseMax = d.poise; this.poise = 0;
    this.hover = d.hover ?? 0;
    this.pos.copy(pos); this.pos.y = this.hover; this.state = 'chase';
    this.hpBar.scale.setScalar(Math.min(2.4, 0.7 + (d.radius > 1 ? d.radius * 0.6 : d.scale * 0.35)));
    this.atkCd = 0.6 + Math.random() * 1.6;
    if (d.role === 'static' || d.role === 'vehicle') { this.model.rig.body.visible = false; }
    if (ut === 'agent') this.shield = 1;
  }

  get isBoss() { return this.def.role === 'boss'; }
  get isStatic() { return this.def.role === 'static'; }
  get isVehicle() { return this.def.role === 'vehicle'; }
  get pinned() { return this.isStatic; }
  get flying() { return this.def.role === 'air'; }
  get pl() { return this.host.g.player; }
  fwd(out = _a) { return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  part(name: string) { return this.root.getObjectByName(name); }

  // ------------------------------------------------------------------ perfect-dodge
  threat(px: THREE.Vector3): number {
    if (!this.alive || this.frozen || Math.abs(px.y - this.pos.y) > 4) return Infinity;
    const d = Math.hypot(px.x - this.pos.x, px.z - this.pos.z) - this.radius;
    if (this.state === 'windup' && d < this.atkReach + 1.2) return this.atkWind - this.st;
    if (this.state === 'attack' && this.st < 0.1 && d < this.atkReach + 0.6) return 0.06;
    return Infinity;
  }

  // ------------------------------------------------------------------ damage intake
  takeHit(h: HitInfo, g: Game): boolean {
    if (!this.alive || this.invulnT > 0) return false;
    this.alertNow('hit');
    const shield = this.host.bossShield(this);
    if (shield >= 1) {
      g.fx.sparks(this.center(), 5, 0x83d4ff, 5);
      audio.shieldHit(.5);
      return false;
    }
    const dmg = h.dmg * (1 - this.armorDR) * (1 - shield);
    const heavy = h.react === 'launch' || h.react === 'knock' || h.react === 'slam' || h.dmg >= 24;
    if (this.ut === 'agent' && this.shield > 0 && this.state !== 'attack' && this.state !== 'hurt' && !heavy) {
      const front = this.fwd(_b).dot(_c.copy(h.dir).negate().setY(0).normalize());
      if (front > 0.35) {
        g.fx.sparks(this.center().addScaledVector(this.fwd(_b), 0.5), 6, 0x9fd0ff, 6); audio.clang();
        if (Math.random() < 0.3) g.damageNumber(this.pos.clone().setY(this.pos.y + 2.4), 0, 'info', 'CHẶN');
        super.dot(dmg * 0.25, g, h.dir); this.vel.addScaledVector(h.dir, 2);
        return true;
      }
    }
    if (this.isStatic || this.isVehicle || this.isBoss) {
      if (this.isStatic) { super.dot(dmg, g, h.dir); g.fx.sparks(this.center(), 4, 0xffd27a, 5); return true; }
      return super.takeHit({ ...h, dmg }, g);
    }
    if (this.flying && heavy) { this.hover = 0; }
    return super.takeHit({ ...h, dmg }, g);
  }
  override dot(damage: number, g: Game, dir: THREE.Vector3): number {
    const shield = this.host.bossShield(this);
    return shield >= 1 ? 0 : super.dot(damage * (1 - this.armorDR) * (1 - shield), g, dir);
  }
  die(dir: THREE.Vector3, g: Game, h?: HitInfo) {
    this.clearTele(); this.releaseToken();
    super.die(dir, g, h);
    if (this.isStatic || this.isVehicle || this.isBoss) { this.vel.set(0, 0, 0); this.spinV = 0; this.pos.y = this.isBoss ? 0 : this.pos.y; }
  }
  clearTele() { for (const t of this.tele) t.done = true; this.tele = []; }
  releaseToken() { if (this.meleeToken) { this.meleeToken = false; this.host.meleeTokens = Math.max(0, this.host.meleeTokens - 1); } }
  alertNow(why: 'hit' | 'see' | 'squad') {
    if (this.alerted) return;
    this.alerted = true; this.ambusher = false;
    if (this.squad && !this.squad.alert) this.host.alertSquad(this.squad, this, why);
  }

  // ------------------------------------------------------------------ main update
  update(dt: number, g: Game) {
    const rig = this.model.rig;
    this.tickStatus(dt);
    if (this.alive && (this.frozen || g.enemyFreeze || this.host.cineLock)) { if (!this.isStatic && !this.isVehicle) rig.update(dt * 0.05, 14); this.syncAux(g); return; }
    this.st += dt; this.phase += dt; this.atkCd -= dt; this.goalT -= dt; this.summonsT -= dt; this.buff = Math.max(0, this.buff - dt * 0.4);
    let pose: Pose = this.idlePose();
    let rate = 14, canMove = false;
    const move = this.mv.set(0, 0, 0);
    const grav = this.state === 'dying' ? 26 : this.state === 'air' ? 21 : 30;
    switch (this.state) {
      case 'spawn': pose = merge(torso(0, -0.5), L_TUCK, { armR: [-2.4, 0, -0.8], armL: [-2.4, 0, 0.8] }); if (!this.airborne && this.st > 0.1) { g.fx.dustPuff(this.pos, 8); this.setState('chase'); } break;
      case 'hurt': pose = merge(POSE_HURT, { head: [-0.4 + Math.sin(this.st * 40) * 0.1, 0, 0] }); rate = 30; this.stunT -= dt; if (this.stunT <= 0) this.setState('chase'); break;
      case 'stagger': pose = merge(POSE_HURT, { P: [0, -0.3, 0], thighL: [-0.9, 0, 0.2], kneeL: [1.6, 0, 0] }); this.stunT -= dt;
        if (this.isVehicle && Math.random() < 0.3) g.fx.sparks(this.center().setY(this.pos.y + 1.6), 3, 0x9fd0ff, 5);
        if (this.stunT <= 0) { this.atkCd = 0.6; this.setState('chase'); } break;
      case 'air': pose = this.spinV > 1 ? merge(torso(0, -0.2), L_TUCK, { armR: [0, 0, -1.4], armL: [0, 0, 1.4] }) : merge(torso(0, -0.5), L_TUCK); rate = 20;
        if (!this.airborne && this.st > 0.05) {
          if (this.flying) { this.hp -= this.maxHp * 0.35; if (this.hp <= 0) { this.die(_b.set(0, 0, 1), g); break; } this.hover = this.def.hover ?? 2.3; this.setState('chase'); break; }
          if (this.vel.y < -7 || this.bounced) {
            if (!this.bounced) { this.vel.y = 5; this.pos.y = 0.06; this.bounced = true; g.fx.dustPuff(this.pos, 10); audio.land(); }
            else { this.setState('down'); this.stunT = 0.9; g.fx.dustPuff(this.pos, 8); }
          } else { this.setState('hurt'); this.stunT = 0.25; }
        }
        break;
      case 'down': pose = POSE_DOWN; rate = 18; this.stunT -= dt; if (this.stunT <= 0) this.setState('getup'); break;
      case 'getup': pose = merge(L_STAND, torso(0, 0.6), { P: [0, -0.3, 0] }); if (this.st > 0.4) this.setState('chase'); break;
      case 'dying': pose = merge(torso(0, -0.5), L_TUCK, { armR: [-2.4, 0, -0.8], armL: [-2.4, 0, 0.8] }); rate = 10; this.updateDying(g); break;
      default: {
        const r = this.think(dt, g, move);
        pose = r.pose; rate = r.rate ?? 14; canMove = r.move;
      }
    }
    // locomotion
    const hovering = this.hover > 0 && this.state !== 'air' && this.state !== 'dying';
    const ground = !this.airborne || hovering;
    if (canMove && ground && this.def.speed > 0) {
      const spd = this.def.speed * (1 + this.buff * 0.3) * (this.enrage ? 1.25 : 1) * (this.rootT > 0 ? 0 : 1) * (this.slowT > 0 ? this.slowAmt : 1) * (this.dreadT > 0 ? 0.85 : 1);
      const tv = move.multiplyScalar(spd);
      const acc = this.isVehicle ? 2.2 : 8;
      this.vel.x += (tv.x - this.vel.x) * Math.min(1, dt * acc);
      this.vel.z += (tv.z - this.vel.z) * Math.min(1, dt * acc);
      const sp = Math.hypot(this.vel.x, this.vel.z);
      if (sp > 0.45 && !this.isVehicle && !this.flying) {
        this.phase += dt * sp * 2.2 / Math.max(1, this.scale * 0.7);
        const loco = locomotion(this.phase * 2, Math.min(1, sp / 6), 0, 0.1);
        pose = this.def.role === 'gun' || this.def.role === 'heavy' ? merge(loco, { armR: G_AIM.armR!, elbowR: G_AIM.elbowR!, handR: G_AIM.handR!, armL: G_AIM.armL!, elbowL: G_AIM.elbowL! }) : this.ut === 'agent' ? merge(loco, { armL: A_IDLE.armL!, elbowL: A_IDLE.elbowL! }) : loco;
      }
    } else if (ground && this.state !== 'attack') {
      const f = this.state === 'down' ? 6 : 5;
      this.vel.x *= Math.max(0, 1 - f * dt); this.vel.z *= Math.max(0, 1 - f * dt);
    } else if (this.state === 'attack' && ground && this.atkKind !== 'dash' && this.atkKind !== 'ram') {
      this.vel.x *= Math.max(0, 1 - 7 * dt); this.vel.z *= Math.max(0, 1 - 7 * dt);
    }
    if (this.isStatic) this.vel.set(0, 0, 0);
    if (hovering) { this.vel.y = 0; this.pos.y += (this.hover + Math.sin(this.phase * 2.4) * 0.12 - this.pos.y) * Math.min(1, dt * 4); }
    else if (this.airborne || this.vel.y > 0) {
      this.vel.y -= grav * dt;
      const p = g.player;
      if (this.state === 'air' && p.state === 'attack' && p.move?.air && Math.abs(this.pos.y - p.pos.y) < 2.5) this.vel.y = Math.max(this.vel.y, -2.5);
    }
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < 0) { this.pos.y = 0; if (this.vel.y < 0 && this.state !== 'air') this.vel.y = 0; }
    if (this.state !== 'dying' && !this.isStatic) g.world.collide(this.pos, this.radius);
    // visuals
    this.root.rotation.y = this.yaw;
    if (this.isVehicle || this.isStatic || this.flying) {
      const hull = this.part('hull');
      if (hull) {
        const sp = Math.hypot(this.vel.x, this.vel.z);
        hull.rotation.z = this.flying ? -this.vel.x * 0.02 : Math.sin(this.phase * 18) * 0.004 * sp;
        hull.rotation.x = this.flying ? this.vel.z * 0.02 : 0;
        if (this.state === 'dying') { hull.rotation.x += 0.002; }
      }
      const tur = this.part('turret') ?? this.part('rack');
      if (tur) tur.rotation.y += (this.turretYaw - tur.rotation.y) * Math.min(1, dt * 5);
    } else {
      if (this.spinV > 0) { rig.body.rotation.y += this.spinV * dt; this.spinV *= Math.max(0, 1 - 1.6 * dt); if (this.spinV < 1) this.spinV = 0; }
      else rig.body.rotation.y *= Math.max(0, 1 - 10 * dt);
      if (this.state === 'dying' && !this.isBoss) rig.body.rotation.x += dt * 6;
      rig.setTarget(pose);
      rig.update(dt, rate);
      rig.body.position.x = this.state === 'hurt' || this.state === 'stagger' ? Math.sin(this.st * 70) * 0.04 * Math.max(0, 1 - this.st * 3) : 0;
    }
    this.syncAux(g);
    if (this.enrage && Math.random() < 0.2) g.fx.aura(this.pos, 0xff3a3a, 1, this.height);
    if (this.buff > 0.2 && Math.random() < 0.08) g.fx.aura(this.pos, 0xffd23a, 1, this.height);
  }
  syncAux(g: Game) {
    super.syncAux(g);
    if (this.isBoss) this.hpBar.visible = false;
    else if ((this.isStatic || this.isVehicle) && this.alive) { this.hpBar.visible = this.hp < this.maxHp || this.isStatic; this.hpBar.position.y = this.pos.y + this.height + 0.9; }
  }
  updateDying(g: Game) {
    const big = this.isStatic || this.isVehicle || this.isBoss;
    if (big) {
      if (Math.random() < 0.3) this.host.wfx.explosion(this.center().add(_b.set((Math.random() - 0.5) * 2, Math.random() * this.height * 0.4, (Math.random() - 0.5) * 2)), 0.6 + Math.random() * 0.6, 0xff8a2a);
      if (this.st > (this.isBoss ? 2.2 : 0.9)) {
        const c = this.center();
        this.host.wfx.explosion(c, 2.2 + this.radius * 0.6, 0xff7a2a, { fire: 30, scorch: true, debris: true });
        this.host.wfx.shatter(c, _b.set(this.radius * 1.6, this.height, this.radius * 1.6), this.isBoss ? [P.SUIT, P.OLIVE, P.WHITE, P.GOLD] : [P.OLIVE, P.GUN, P.BLACK, P.CONC], 36, 9, 8);
        if (this.isVehicle) this.host.wfx.addFire(this.pos.clone().setY(0.6), 1.4, 14);
        this.host.shakeAt(this.pos, 1); audio.explode(2);
        this.host.wreck(this);
        this.dead = true;
      }
      return;
    }
    if (this.flying) {
      if ((!this.airborne && this.st > 0.05) || this.st > 1.4) { this.host.wfx.explosion(this.center(), 0.9, 0xff8a2a, { scorch: true }); audio.explode(0.6); this.dead = true; }
      return;
    }
    if ((!this.airborne && this.st > 0.15) || this.st > 1.6) {
      g.fx.burst(this.center(), [this.ut === 'pmc' ? P.TAN : this.ut === 'rifle' || this.ut === 'mg' ? P.CAMO : P.SUIT, P.SKIN, 0xff3030], 22);
      g.fx.dustPuff(this.pos, 8);
      this.dead = true;
    }
  }

  // ------------------------------------------------------------------ AI
  idlePose(): Pose {
    switch (this.ut) {
      case 'agent': return A_IDLE;
      case 'mg': return MG_FIRE;
      case 'guard': case 'rifle': return this.alerted ? G_AIM : G_IDLE;
      case 'chief': return DUAL_AIM;
      case 'general': case 'aegis': case 'operator': return BOSS_IDLE;
      default: return merge(torso(0, 0.1), L_STANCE, { armR: [-0.5, 0.2, -0.4], elbowR: [-1, 0, 0], armL: [-0.5, -0.2, 0.4], elbowL: [-1, 0, 0] });
    }
  }
  face(target: THREE.Vector3, dt: number, rate = 8) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    let d = want - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, rate * dt);
  }
  aimTurret(target: THREE.Vector3) {
    const want = Math.atan2(target.x - this.pos.x, target.z - this.pos.z) - this.yaw;
    let d = want - this.turretYaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    this.turretYaw += d;
  }
  /** steer toward a point, sliding around round colliders */
  seek(p: THREE.Vector3, out: THREE.Vector3, k = 1) {
    out.set(p.x - this.pos.x, 0, p.z - this.pos.z);
    const l = out.length(); if (l < 0.3) return out.set(0, 0, 0);
    out.divideScalar(l);
    for (const c of this.host.g.world.colliders) {
      const dx = c.x - this.pos.x, dz = c.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > c.r + this.radius + 2.2 || d < 0.01) continue;
      const ahead = (dx * out.x + dz * out.z) / d;
      if (ahead < 0.2) continue;
      const side = Math.sign(dx * out.z - dz * out.x) || 1;
      const push = (1 - (d - c.r - this.radius) / 2.2) * 1.2;
      out.x += side * out.z * push; out.z += -side * out.x * push;
    }
    return out.normalize().multiplyScalar(k);
  }
  distP() { return Math.hypot(this.pl.pos.x - this.pos.x, this.pl.pos.z - this.pos.z); }
  dirP(out = _b) { out.set(this.pl.pos.x - this.pos.x, 0, this.pl.pos.z - this.pos.z); const l = out.length(); return l > 0.001 ? out.divideScalar(l) : this.fwd(out); }
  startAtk(kind: string, wind: number, reach: number) { this.atkKind = kind; this.atkWind = wind; this.atkReach = reach; this.hitThisAttack = false; this.fired = 0; this.setState('windup'); }
  endAtk(cd: number) { this.atkCd = cd * (this.enrage ? 0.7 : 1) * this.host.cdScale(); this.releaseToken(); this.setState('recover'); }
  muzzle(out = _c, fwd = 0.9, y = 1.25) { return out.copy(this.pos).addScaledVector(this.fwd(_a), fwd * this.scale).setY(this.pos.y + y * this.scale); }

  think(dt: number, g: Game, move: THREE.Vector3): { pose: Pose; move: boolean; rate?: number } {
    const pl = this.pl, host = this.host;
    if (pl.state === 'dead' || host.ended) return { pose: this.idlePose(), move: false };
    const dist = this.distP(), dirP = this.dirP(_b).clone();
    // perception
    if (!this.alerted) {
      const see = this.ambusher ? 8 : this.isStatic ? 26 : 19;
      if (dist < see) this.alertNow('see');
      else {
        if (this.state === 'chase' && !this.isStatic && this.def.speed > 0) {
          if (this.path) return this.followPath(dt, move);
          if (this.goalT <= 0 || this.pos.distanceTo(this.goal) < 1) { const a = this.squad?.anchor ?? this.pos; this.goal.set(a.x + (Math.random() - 0.5) * 6, 0, a.z + (Math.random() - 0.5) * 6); this.goalT = 3 + Math.random() * 3; }
          this.seek(this.goal, move, 0.3); if (move.lengthSq() > 0.01) this.face(_a.copy(this.pos).add(move), dt, 3);
          return { pose: this.ut === 'guard' && Math.sin(this.phase * 0.7) > 0.8 ? G_EAR : this.idlePose(), move: true };
        }
        return { pose: this.idlePose(), move: false };
      }
    }
    if (this.isBoss) return this.bossThink(dt, g, move, dist, dirP);
    switch (this.ut) {
      case 'guard': case 'rifle': return this.gunner(dt, g, move, dist, dirP);
      case 'mg': return this.heavy(dt, g, move, dist, dirP);
      case 'pmc': case 'agent': return this.brawler(dt, g, move, dist, dirP);
      case 'drone': return this.drone(dt, g, move, dist, dirP);
      case 'apc': case 'launcher': case 'limo': return this.vehicle(dt, g, move, dist, dirP);
      default: return this.emplacement(dt, g, dist, dirP);
    }
  }
  followPath(dt: number, move: THREE.Vector3) {
    const p = this.path!;
    const t = p[Math.min(this.pathI, p.length - 1)];
    if (this.pos.distanceTo(_a.set(t.x, this.pos.y, t.z)) < 2.2) { this.pathI++; if (this.pathI >= p.length) { this.path = null; this.host.pathDone(this); } }
    move.set(t.x - this.pos.x, 0, t.z - this.pos.z).normalize().multiplyScalar(0.85);
    this.face(_a.copy(this.pos).add(move), dt, 2.5);
    return { pose: this.idlePose(), move: true };
  }

  /** desired engagement point: squad-coordinated ring slot, flank or VIP screen */
  engagePoint(minR: number, maxR: number, out: THREE.Vector3) {
    const pl = this.pl, sq = this.squad;
    const tactic = sq?.tactic ?? 'assault';
    if (tactic === 'protect' && sq?.vip?.alive) {
      const v = sq.vip.pos; _a.set(pl.pos.x - v.x, 0, pl.pos.z - v.z).normalize();
      return out.set(v.x + _a.x * 3 + Math.cos(this.slot) * 1.5, 0, v.z + _a.z * 3 + Math.sin(this.slot) * 1.5);
    }
    if (tactic === 'retreat' && sq) return out.copy(sq.anchor);
    let ang = this.slot;
    if (tactic === 'flank') { const back = Math.atan2(-Math.sin(pl.yaw), -Math.cos(pl.yaw)); ang = back + (this.slot % 1 - 0.5) * 1.6; }
    const r = (minR + maxR) * 0.5;
    out.set(pl.pos.x + Math.cos(ang) * r, 0, pl.pos.z + Math.sin(ang) * r);
    // prefer nearby cover for shooters
    if (this.def.role === 'gun' && this.goalT <= 0) {
      let best: THREE.Vector3 | null = null, bd = 6;
      for (const c of this.host.cover) { const d = c.distanceTo(out); if (d < bd && c.distanceTo(pl.pos) > minR) { bd = d; best = c; } }
      if (best) out.copy(best);
    }
    return out;
  }
  gunner(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl;
    const minR = this.ut === 'guard' ? 5 : 8, maxR = this.ut === 'guard' ? 10 : 14;
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > 0.35) this.setState('chase');
      if (this.goalT <= 0) { this.engagePoint(minR, maxR, this.goal); this.goalT = 1.6 + Math.random() * 1.4; this.strafe *= Math.random() < 0.4 ? -1 : 1; }
      const toGoal = this.pos.distanceTo(_a.set(this.goal.x, this.pos.y, this.goal.z));
      if (dist < minR - 1.5) move.copy(dirP).multiplyScalar(-0.8);
      else if (toGoal > 1.2) this.seek(this.goal, move, 0.9);
      else move.set(-dirP.z, 0, dirP.x).multiplyScalar(this.strafe * 0.45);
      this.face(pl.pos, dt, 7);
      if (this.atkCd <= 0 && dist < 22) {
        if (this.ut === 'rifle' && Math.random() < 0.22 && dist > 6) this.startAtk('grenade', 0.6, 14);
        else if (this.ut === 'guard' && dist < 2.6) this.startAtk('whip', 0.35, 1.8);
        else this.startAtk('burst', this.ut === 'guard' ? 0.45 : 0.6, 22);
      }
      return { pose: this.idlePose(), move: true };
    }
    if (this.state === 'windup') {
      this.face(pl.pos, dt, 10);
      if (this.atkKind === 'burst') { this.laserTo(pl.pos, 0xff3030, this.st / this.atkWind); }
      if (this.st >= this.atkWind) { this.setState('attack'); this.burst = this.ut === 'guard' ? 2 : 3; this.burstT = 0; if (this.laser) this.laser.visible = false; }
      return { pose: this.atkKind === 'grenade' ? R_THROW_W : this.atkKind === 'whip' ? merge(G_AIM, A_HIGH_R) : R_WIND, move: false };
    }
    // attack
    if (this.atkKind === 'grenade') {
      if (!this.fired) { this.fired = 1; this.host.shell(this.muzzle(_c, 0.4, 1.7).clone(), this.host.lead(pl, 1.0), { kind: 'grenade', dmg: 15, r: 2.8, flight: 1.0, src: this }); audio.jump(); }
      if (this.st > 0.35) this.endAtk(2.6 + Math.random() * 1.5);
      return { pose: R_THROW, move: false };
    }
    if (this.atkKind === 'whip') {
      if (!this.hitThisAttack && this.st > 0.05) { this.hitThisAttack = true; if (dist < this.atkReach + this.radius + 0.4) pl.takeHit(Math.round(9 * this.host.dmgScale()), dirP, false, this); audio.swing(0.6); }
      if (this.st > 0.3) this.endAtk(1.4);
      return { pose: merge(G_AIM, A_LOW_R), move: false };
    }
    this.burstT -= dt; this.face(pl.pos, dt, 6);
    if (this.burstT <= 0 && this.burst > 0) {
      this.burst--; this.burstT = 0.13;
      const from = this.muzzle(_c, 0.8, 1.3).clone();
      const dir = this.host.aimAt(from, pl, this.ut === 'guard' ? 0.07 : 0.05);
      this.host.bullet(from, dir, this.ut === 'guard' ? 6 : 7, 26, this);
      audio.shot();
    }
    if (this.burst <= 0 && this.burstT <= -0.1) this.endAtk(1.3 + Math.random() * 1.2);
    return { pose: G_AIM, move: false };
  }
  heavy(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl;
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > 0.6) this.setState('chase');
      if (dist > 16) this.seek(pl.pos, move, 0.8); else if (dist < 6) move.copy(dirP).multiplyScalar(-0.5);
      this.face(pl.pos, dt, 4);
      if (this.atkCd <= 0 && dist < 20) { this.startAtk('spin', 1.0, 20); audio.overheat(); }
      return { pose: MG_FIRE, move: true };
    }
    if (this.state === 'windup') {
      this.face(pl.pos, dt, 5);
      this.laserTo(pl.pos, 0xffb030, this.st / this.atkWind);
      if (Math.random() < 0.3) g.fx.sparks(this.muzzle(_c, 1.2, 1.2), 1, 0xffd27a, 3);
      if (this.st >= this.atkWind) { this.setState('attack'); this.burstT = 0; if (this.laser) this.laser.visible = false; }
      return { pose: merge(MG_FIRE, { chest: [0, Math.sin(this.st * 40) * 0.03, 0] }), move: false };
    }
    // suppressive sweep
    this.face(pl.pos, dt, 1.6);
    this.burstT -= dt;
    if (this.burstT <= 0) {
      this.burstT = 0.075;
      const from = this.muzzle(_c, 1.3, 1.15).clone();
      const dir = this.fwd(_a).clone(); dir.y = (pl.pos.y + 1 - from.y) / Math.max(4, dist); dir.normalize();
      dir.applyAxisAngle(_b.set(0, 1, 0), (Math.random() - 0.5) * 0.09);
      this.host.bullet(from, dir, 4, 30, this);
      if (Math.random() < 0.5) audio.shot();
    }
    if (this.st > 2.2) this.endAtk(2.6 + Math.random());
    return { pose: merge(MG_FIRE, { chest: [0, Math.sin(this.st * 60) * 0.02, 0] }), move: false };
  }
  brawler(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl, host = this.host;
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > 0.4) this.setState('chase');
      const want = this.meleeToken ? 1.6 : 4.2;
      if (this.goalT <= 0) { this.engagePoint(want, want + 0.5, this.goal); this.goalT = 0.8; }
      if (this.meleeToken) this.seek(pl.pos, move, 1.25); else this.seek(this.goal, move, dist > 8 ? 1.15 : 0.7);
      this.face(pl.pos, dt, 8);
      if (this.atkCd <= 0) {
        if (!this.meleeToken && host.meleeTokens < host.maxMelee()) { this.meleeToken = true; host.meleeTokens++; }
        if (this.meleeToken && dist < (this.ut === 'pmc' ? 4.6 : 2.6)) this.startAtk(this.ut === 'pmc' ? 'shotgun' : 'bash', this.ut === 'pmc' ? 0.5 : 0.45, this.ut === 'pmc' ? 4.6 : 2.2);
        else if (this.ut === 'agent' && dist > 6 && dist < 14 && Math.random() < 0.5) this.startAtk('smg', 0.45, 14);
      }
      return { pose: this.idlePose(), move: true };
    }
    if (this.state === 'windup') {
      this.face(pl.pos, dt, 9);
      if (this.st >= this.atkWind) { this.setState('attack'); this.burst = 4; this.burstT = 0; }
      return { pose: this.atkKind === 'bash' ? merge(A_IDLE, { chest: [0, 0.4, 0] }) : R_WIND, move: false };
    }
    if (this.atkKind === 'shotgun') {
      if (!this.fired) {
        this.fired = 1; audio.shot(); audio.boom();
        const from = this.muzzle(_c, 0.9, 1.25).clone();
        for (let i = -2; i <= 2; i++) { const d = this.fwd(_a).clone().applyAxisAngle(_b.set(0, 1, 0), i * 0.09); this.host.wfx.tracer(from, from.clone().addScaledVector(d, 6), 0xffd27a); }
        g.fx.sparks(from, 10, 0xffcc66, 7); g.fx.light(from, 0xffaa33, 14, 0.12, 6);
        const fw = this.fwd(_a);
        _c.set(pl.pos.x - this.pos.x, 0, pl.pos.z - this.pos.z);
        if (dist < this.atkReach + 0.5 && fw.dot(_c.normalize()) > 0.75) pl.takeHit(Math.round(15 * host.dmgScale()), fw.clone(), true, this);
      }
      if (this.st > 0.45) this.endAtk(1.8 + Math.random());
      return { pose: G_AIM, move: false };
    }
    if (this.atkKind === 'smg') {
      this.burstT -= dt;
      if (this.burstT <= 0 && this.burst > 0) { this.burst--; this.burstT = 0.09; const from = this.muzzle(_c, 0.7, 1.2).clone(); this.host.bullet(from, this.host.aimAt(from, pl, 0.08), 5, 26, this); audio.shot(); }
      if (this.burst <= 0) this.endAtk(1.6);
      return { pose: G_AIM, move: false };
    }
    // shield bash lunge
    if (this.st < 0.18) { this.vel.x = dirP.x * 9; this.vel.z = dirP.z * 9; }
    if (!this.hitThisAttack && dist < this.atkReach + this.radius) { this.hitThisAttack = true; pl.takeHit(Math.round(12 * host.dmgScale()), dirP, true, this); audio.clang(); g.shake(0.3); }
    if (this.st > 0.4) this.endAtk(1.6 + Math.random());
    return { pose: A_BASH, move: false };
  }
  drone(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl;
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > 0.3) this.setState('chase');
      const r = 7, ang = this.slot + this.phase * 0.5;
      this.goal.set(pl.pos.x + Math.cos(ang) * r, 0, pl.pos.z + Math.sin(ang) * r);
      move.set(this.goal.x - this.pos.x, 0, this.goal.z - this.pos.z); if (move.length() > 1) move.normalize();
      this.face(pl.pos, dt, 6);
      if (this.atkCd <= 0) this.startAtk(Math.random() < 0.25 ? 'dive' : 'strafe', 0.5, 12);
      return { pose: this.idlePose(), move: true };
    }
    if (this.state === 'windup') {
      this.face(pl.pos, dt, 8);
      if (this.atkKind === 'dive' && !this.fired) { this.fired = 1; this.goal.copy(pl.pos); this.tele.push(this.host.wfx.telegraph(this.goal.clone().setY(0.05), 2.4, 0.9, 0xff3a2a)); audio.lockOn(); }
      if (this.st >= (this.atkKind === 'dive' ? 0.9 : this.atkWind)) { this.setState('attack'); this.burst = 4; this.burstT = 0; }
      return { pose: this.idlePose(), move: false };
    }
    if (this.atkKind === 'dive') {
      this.hover = 0;
      move.set(this.goal.x - this.pos.x, 0, this.goal.z - this.pos.z);
      this.vel.x = move.x * 3; this.vel.z = move.z * 3; this.vel.y = -14;
      if (!this.airborne || this.st > 0.6) { this.host.blastAt(this.pos.clone(), 2.6, 16, this); this.hp = 0; this.die(_a.set(0, 0, 1), g); }
      return { pose: this.idlePose(), move: false };
    }
    this.burstT -= dt;
    if (this.burstT <= 0 && this.burst > 0) { this.burst--; this.burstT = 0.14; const from = this.pos.clone().setY(this.pos.y - 0.2); this.host.bullet(from, this.host.aimAt(from, pl, 0.06), 5, 24, this); audio.zap(); }
    if (this.burst <= 0) this.endAtk(1.8 + Math.random() * 1.2);
    return { pose: this.idlePose(), move: false };
  }
  vehicle(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl, host = this.host;
    if (this.path && this.ut === 'limo') return this.followPath(dt, move);
    if (this.ut === 'limo') {
      // flee from the player, keep the escort around
      move.copy(dirP).multiplyScalar(dist < 14 ? -0.8 : 0.1); this.face(_a.copy(this.pos).add(move.lengthSq() > 0.01 ? move : this.fwd(_c)), dt, 1.5);
      if (this.hp < this.maxHp * 0.5 && !this.mech.spill) { this.mech.spill = 1; host.spillGuards(this); }
      return { pose: this.idlePose(), move: true };
    }
    if (this.path) return this.followPath(dt, move);
    this.aimTurret(pl.pos);
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > 0.5) this.setState('chase');
      const want = this.ut === 'launcher' ? 24 : 12;
      if (dist > want + 4) this.seek(pl.pos, move, 0.8); else if (dist < want - 5) move.copy(dirP).multiplyScalar(-0.6);
      if (move.lengthSq() > 0.01) this.face(_a.copy(this.pos).add(move), dt, 1.2);
      if (this.atkCd <= 0) {
        const fw = this.fwd(_a);
        if (this.ut === 'apc' && dist < 9 && fw.dot(dirP) > 0.7) { this.startAtk('ram', 0.8, 3); this.tele.push(host.wfx.lineTele(this.pos.clone().setY(0.05), fw.clone(), 14, 3.2, 0.8)); }
        else this.startAtk(this.ut === 'launcher' ? 'volley' : Math.random() < 0.5 ? 'cannon' : 'coax', this.ut === 'launcher' ? 1.0 : 0.7, 30);
      }
      return { pose: this.idlePose(), move: true };
    }
    if (this.state === 'windup') {
      if (this.st >= this.atkWind) { this.setState('attack'); this.burst = this.atkKind === 'volley' ? 6 : 8; this.burstT = 0; }
      if (this.atkKind === 'volley' && Math.random() < 0.5) host.wfx.smokePuff(this.pos.clone().setY(2.2), 1, 0.6, 0x8a8a8a, 1);
      return { pose: this.idlePose(), move: false };
    }
    if (this.atkKind === 'ram') {
      const fw = this.fwd(_a);
      if (this.st < 1.1) { this.vel.x = fw.x * 16; this.vel.z = fw.z * 16; if (Math.random() < 0.5) g.fx.dustPuff(this.pos, 3); }
      if (!this.hitThisAttack && dist < this.radius + 1.2) { this.hitThisAttack = true; pl.takeHit(Math.round(22 * host.dmgScale()), fw.clone(), true, this); g.shake(0.6); audio.collapse(1); }
      if (this.st > 1.3) this.endAtk(3);
      return { pose: this.idlePose(), move: false };
    }
    this.burstT -= dt;
    if (this.atkKind === 'cannon') {
      if (!this.fired) { this.fired = 1; const from = this.pos.clone().setY(2.4); host.shell(from, host.lead(pl, 1.3), { kind: 'shell', dmg: 22, r: 3.2, flight: 1.3, src: this }); audio.boom(); g.fx.light(from, 0xffaa33, 20, 0.15, 10); host.wfx.smokePuff(from, 6, 1.2, 0x8a8a8a, 1.2); }
      if (this.st > 0.6) this.endAtk(2.8 + Math.random());
    } else if (this.atkKind === 'coax') {
      if (this.burstT <= 0 && this.burst > 0) { this.burst--; this.burstT = 0.1; const from = this.pos.clone().setY(2.4); host.bullet(from, host.aimAt(from, pl, 0.06), 6, 30, this); audio.shot(); }
      if (this.burst <= 0) this.endAtk(2.2);
    } else if (this.atkKind === 'volley') {
      if (this.burstT <= 0 && this.burst > 0) {
        this.burst--; this.burstT = 0.22;
        const to = host.lead(pl, 1.7).add(_a.set((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9));
        host.shell(this.pos.clone().setY(2.8), to, { kind: 'missile', dmg: 18, r: 2.8, flight: 1.7, src: this }); audio.missileLaunch();
      }
      if (this.burst <= 0) this.endAtk(4.5 + Math.random() * 1.5);
    }
    return { pose: this.idlePose(), move: false };
  }
  emplacement(dt: number, g: Game, dist: number, dirP: THREE.Vector3) {
    const pl = this.pl, host = this.host;
    if (this.ut === 'aa') {
      this.aimTurret(pl.pos);
      if (this.atkCd <= 0 && dist < 34) {
        this.atkCd = (pl.airborne ? 1.4 : 3.2) * host.cdScale();
        const n = pl.airborne ? 2 : 4;
        for (let i = 0; i < n; i++) {
          const to = host.lead(pl, 1.1).add(_a.set((Math.random() - 0.5) * 7, 0, (Math.random() - 0.5) * 7));
          host.shell(this.pos.clone().setY(3.2), to, { kind: 'flak', dmg: 13, r: 2.4, flight: 1.1 + i * 0.12, src: this });
        }
        audio.boom(); g.fx.light(this.pos.clone().setY(3), 0xffaa33, 16, 0.12, 8);
      }
    } else if (this.ut === 'speaker') {
      if (this.atkCd <= 0 && dist < 18) {
        this.atkCd = 5.5 * host.cdScale();
        this.tele.push(host.wfx.telegraph(this.pos.clone().setY(0.05), 7, 0.9, 0xff4ad8));
        host.later(0.9, () => { if (!this.alive) return; host.wfx.dome(this.pos.clone().setY(1), 7, 0xff4ad8, 0.5); g.fx.ring(this.pos, 7, 0xff7ae0, 0.5); host.sfx.feedback(); if (this.distP() < 7.4 && !pl.airborne) pl.takeHit(Math.round(10 * host.dmgScale()), this.dirP(_a).clone(), true, this); });
      }
      if (Math.random() < dt * 2) for (const e of host.units()) if (e !== this && e.alive && e.pos.distanceTo(this.pos) < 14) e.buff = Math.min(1, e.buff + 0.5);
    } else if (this.ut === 'pylon') {
      if (Math.random() < dt * 4) host.wfx.beam(this.pos.clone().setY(4), host.bossPos(), 0.1, 0x3aa0ff, 0.2);
    } else if (this.ut === 'console') {
      if (Math.random() < 0.05) g.fx.sparks(this.pos.clone().setY(1.5), 1, 0x50ff8a, 2);
    }
    return { pose: this.idlePose(), move: false };
  }
  laserTo(target: THREE.Vector3, col: number, k: number) {
    if (!this.laser) return;
    const from = this.muzzle(_c, 0.8, 1.28);
    const to = _a.set(target.x, target.y + 1, target.z);
    const len = from.distanceTo(to);
    this.laser.visible = true;
    this.laser.scale.set(1 + k, 1 + k, len);
    this.laser.position.copy(from).lerp(to, 0.5);
    this.laser.lookAt(to);
    (this.laser.material as THREE.MeshBasicMaterial).color.set(col);
    (this.laser.material as THREE.MeshBasicMaterial).opacity = 0.35 + k * 0.5;
  }

  // ------------------------------------------------------------------ SUB-BOSSES
  bossThink(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3): { pose: Pose; move: boolean; rate?: number } {
    const pl = this.pl, host = this.host, hpK = this.hp / this.maxHp;
    // phase thresholds
    const ph = hpK < 0.34 ? 2 : hpK < 0.67 ? 1 : 0;
    if (ph > this.bossPhase) { this.bossPhase = ph; host.bossPhase(this, ph); if (ph === 2) this.enrage = true; }
    if (this.state === 'chase' || this.state === 'recover') {
      if (this.state === 'recover' && this.st > (this.enrage ? 0.35 : 0.6)) this.setState('chase');
      const keep = this.ut === 'general' ? 6 : this.ut === 'chief' ? 4 : 10;
      if (dist > keep + 2) this.seek(pl.pos, move, 1); else if (dist < keep - 2) move.copy(dirP).multiplyScalar(-0.6); else move.set(-dirP.z, 0, dirP.x).multiplyScalar(this.strafe * 0.6);
      if (Math.random() < dt * 0.4) this.strafe *= -1;
      this.face(pl.pos, dt, 6);
      if (this.atkCd <= 0 && this.state === 'chase') this.pickBossMove(dist, dirP);
      return { pose: this.idlePose(), move: true };
    }
    if (this.state === 'windup') {
      this.face(pl.pos, dt, this.atkKind === 'dash' || this.atkKind === 'charge' ? 2 : 6);
      if (this.st >= this.atkWind) { this.setState('attack'); this.burst = 0; this.burstT = 0; this.fired = 0; this.onBossRelease(g); }
      const p = this.atkKind === 'slam' || this.atkKind === 'pound' ? BOSS_SMASH_W : this.atkKind === 'dash' || this.atkKind === 'charge' ? merge(BOSS_DASH, { chest: [0, -0.3, 0] }) : this.atkKind === 'fan' ? DUAL_AIM : BOSS_CAST;
      return { pose: p, move: false };
    }
    return this.bossAct(dt, g, move, dist, dirP);
  }
  pickBossMove(dist: number, dirP: THREE.Vector3) {
    const host = this.host, r = Math.random(), tk = host.trk;
    const far = dist > 9 || tk.far > 0.6;
    switch (this.ut) {
      case 'chief':
        if (this.summonsT <= 0 && r < 0.2) { this.startAtk('smoke', 0.5, 0); return; }
        if (far || r < 0.35) { this.startAtk('fan', 0.55, 20); return; }
        if (dist < 3.4) { this.startAtk('combo', 0.35, 2.6); return; }
        this.startAtk('dash', 0.6, 14); this.tele.push(host.wfx.lineTele(this.pos.clone().setY(0.05), dirP.clone(), 14, 1.8, 0.6, 0xff3030)); return;
      case 'general':
        if (dist < 5.5 && r < 0.5) { this.startAtk('pound', 0.85, 6.5); this.tele.push(host.wfx.telegraph(this.pos.clone().setY(0.05), 6.5, 0.85, 0xff6a2a)); return; }
        if (r < 0.3 || (far && r < 0.55)) { this.startAtk('barrage', 0.9, 30); return; }
        if (r < 0.65) { this.startAtk('charge', 0.8, 18); this.tele.push(host.wfx.lineTele(this.pos.clone().setY(0.05), dirP.clone(), 18, 2.6, 0.8, 0xff6a2a)); return; }
        this.startAtk('cannon', 0.6, 30); return;
      case 'aegis':
        if (r < 0.32) { this.startAtk('sweep', 1.0, 20); return; }
        if (r < 0.62) { this.startAtk('swarm', 0.7, 30); return; }
        this.startAtk('flakwall', 0.8, 30); return;
      case 'operator':
        if (this.summonsT <= 0 && r < 0.25) { this.startAtk('blink', 0.4, 0); return; }
        if (r < 0.4) { this.startAtk('grid', 0.9, 40); return; }
        if (r < 0.7) { this.startAtk('nuke', 1.2, 40); return; }
        this.startAtk('pulse', 0.7, 7); this.tele.push(host.wfx.telegraph(this.pos.clone().setY(0.05), 7, 0.7, 0x50ff8a)); return;
    }
  }
  onBossRelease(g: Game) {
    const host = this.host, pl = this.pl;
    switch (this.atkKind) {
      case 'smoke': {
        this.summonsT = 9;
        host.wfx.smokePuff(this.pos.clone().setY(1), 26, 2.4, 0x9a9aa0, 1.6); audio.wind(0.6);
        const behind = pl.pos.clone().addScaledVector(_a.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)), -2.6); behind.y = 0;
        g.world.collide(behind, this.radius); this.pos.copy(behind); host.wfx.smokePuff(this.pos.clone().setY(1), 16, 2, 0x9a9aa0, 1.4);
        this.face(pl.pos, 1, 50); this.atkKind = 'combo'; this.atkReach = 2.8; this.st = 0; this.hitThisAttack = false;
        host.bossSay(this, ['Ngươi không qua được ta.', 'Mã Đỏ! Bảo vệ Tổng thống!', 'Sau lưng ngươi đấy.'][Math.floor(Math.random() * 3)]);
        break;
      }
      case 'blink': {
        this.summonsT = 8;
        const c = host.consoleSpots().filter(p => p.distanceTo(this.pos) > 4);
        const to = c.length ? c[Math.floor(Math.random() * c.length)] : pl.pos.clone().add(_a.set(8, 0, 0));
        host.wfx.portal(this.pos.clone(), 0, 1.4, 0.8, 0x50ff8a); this.pos.set(to.x + 1.5, this.hover, to.z + 1.5); host.wfx.portal(this.pos.clone(), 0, 1.4, 0.8, 0x50ff8a); audio.zap();
        this.endAtk(0.6); break;
      }
    }
  }
  bossAct(dt: number, g: Game, move: THREE.Vector3, dist: number, dirP: THREE.Vector3): { pose: Pose; move: boolean; rate?: number } {
    const pl = this.pl, host = this.host, D = host.dmgScale();
    switch (this.atkKind) {
      case 'fan': {
        this.burstT -= dt;
        if (this.burstT <= 0 && this.burst < 3) {
          this.burst++; this.burstT = 0.22;
          for (let i = -2; i <= 2; i++) { const from = this.muzzle(_c, 0.9, 1.3).clone(); const d = host.aimAt(from, pl, 0).applyAxisAngle(_a.set(0, 1, 0), i * 0.16); host.bullet(from, d, 7, 28, this); }
          audio.shot();
        }
        if (this.burst >= 3 && this.burstT <= 0) this.endAtk(1.2);
        return { pose: DUAL_AIM, move: false };
      }
      case 'combo': {
        const hitAt = [0.08, 0.3, 0.55];
        if (this.fired < 3 && this.st > hitAt[this.fired]) {
          this.fired++; audio.swing(0.8);
          if (dist < this.atkReach + this.radius + 0.6) pl.takeHit(Math.round((this.fired === 3 ? 16 : 8) * D), dirP, this.fired === 3, this);
          this.vel.x = dirP.x * 5; this.vel.z = dirP.z * 5;
        }
        if (this.st > 0.8) this.endAtk(1.0);
        return { pose: this.fired % 2 ? merge(DUAL_AIM, A_LOW_R) : merge(DUAL_AIM, A_LOW_L), move: false };
      }
      case 'dash': case 'charge': {
        const fw = this.fwd(_a), spd = this.atkKind === 'dash' ? 26 : 18, dur = this.atkKind === 'dash' ? 0.5 : 0.95;
        if (this.st < dur) { this.vel.x = fw.x * spd; this.vel.z = fw.z * spd; if (Math.random() < 0.6) g.fx.dustPuff(this.pos, 2); }
        if (!this.hitThisAttack && dist < this.radius + 1.3) { this.hitThisAttack = true; pl.takeHit(Math.round((this.atkKind === 'dash' ? 15 : 24) * D), fw.clone(), true, this); g.shake(0.6); }
        if (this.st > dur + 0.3) this.endAtk(this.atkKind === 'dash' ? 1.1 : 1.8);
        return { pose: BOSS_DASH, move: false };
      }
      case 'pound': {
        if (!this.fired) { this.fired = 1; host.blastAt(this.pos.clone(), 6.5, 22, this, { ring: 0xff6a2a }); g.fx.crack(this.pos, 5); audio.stomp(); }
        if (this.st > 0.6) this.endAtk(1.6);
        return { pose: BOSS_SMASH, move: false };
      }
      case 'cannon': {
        this.burstT -= dt;
        if (this.burstT <= 0 && this.burst < (this.enrage ? 3 : 2)) { this.burst++; this.burstT = 0.35; host.shell(this.muzzle(_c, 1.2, 1.6).clone(), host.lead(pl, 1.1), { kind: 'shell', dmg: 20, r: 3.2, flight: 1.1, src: this }); audio.boom(); }
        if (this.burst >= (this.enrage ? 3 : 2) && this.burstT <= 0) this.endAtk(1.5);
        return { pose: G_AIM, move: false };
      }
      case 'barrage': {
        if (!this.fired) {
          this.fired = 1; host.radioBark(this.label, 'Pháo binh — trút toàn bộ vào tọa độ của nó!'); audio.siren();
          const dir = dirP.clone(), n = this.enrage ? 12 : 9;
          for (let i = 0; i < n; i++) { const to = this.pos.clone().addScaledVector(dir, 4 + i * 2.6).add(_a.set((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4)); host.later(i * 0.12, () => host.shell(new THREE.Vector3(to.x + 30, 40, to.z - 30), to, { kind: 'shell', dmg: 18, r: 3, flight: 1.4, src: this })); }
        }
        if (this.st > 0.9) this.endAtk(2.2);
        return { pose: BOSS_CAST, move: false };
      }
      case 'sweep': {
        if (!this.fired) { this.fired = 1; this.mech.sweepA = Math.atan2(dirP.x, dirP.z) - 0.9; audio.beamFire(1.4); }
        const a = (this.mech.sweepA ?? 0) + this.st * 1.3;
        const d = _a.set(Math.sin(a), 0, Math.cos(a));
        const from = this.pos.clone().setY(1.6), to = from.clone().addScaledVector(d, 20);
        host.wfx.beam(from, to, 0.35, 0x3aa0ff, 0.08);
        _c.set(pl.pos.x - this.pos.x, 0, pl.pos.z - this.pos.z);
        const along = _c.dot(d), perp = Math.abs(_c.x * d.z - _c.z * d.x);
        if (!this.hitThisAttack && along > 0 && along < 20 && perp < 1.0 && !pl.airborne) { this.hitThisAttack = true; pl.takeHit(Math.round(20 * D), d.clone(), true, this); }
        if (this.st > 1.4) this.endAtk(1.4);
        return { pose: BOSS_CAST, move: false };
      }
      case 'swarm': {
        this.burstT -= dt;
        if (this.burstT <= 0 && this.burst < 8) { this.burst++; this.burstT = 0.1; const from = this.pos.clone().setY(2.6); const d = host.aimAt(from, pl, 0.35); d.y = Math.abs(d.y) + 0.4; d.normalize(); host.homing(from, d, 9, this); audio.missileLaunch(); }
        if (this.burst >= 8) this.endAtk(1.6);
        return { pose: BOSS_CAST, move: false };
      }
      case 'flakwall': {
        if (!this.fired) {
          this.fired = 1;
          const side = _a.set(-dirP.z, 0, dirP.x);
          for (let i = -4; i <= 4; i++) { const to = pl.pos.clone().addScaledVector(side, i * 2.4).addScaledVector(dirP, 1.5); to.y = 0; host.shell(this.pos.clone().setY(3), to, { kind: 'flak', dmg: 16, r: 2.2, flight: 1.0 + Math.abs(i) * 0.05, src: this }); }
          audio.boom();
        }
        if (this.st > 0.6) this.endAtk(1.6);
        return { pose: BOSS_CAST, move: false };
      }
      case 'grid': {
        if (!this.fired) {
          this.fired = 1; host.sfx.alarm();
          const ox = pl.pos.x, oz = pl.pos.z, odd = Math.random() < 0.5 ? 0 : 1;
          for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if ((i + j + 6 + odd) % 2 === 0) { const to = new THREE.Vector3(ox + i * 3.2, 0, oz + j * 3.2); host.shell(new THREE.Vector3(to.x, 45, to.z - 20), to, { kind: 'missile', dmg: 18, r: 1.9, flight: 1.5, src: this }); }
          host.later(1.9, () => { for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if ((i + j + 7 + odd) % 2 === 0) { const to = new THREE.Vector3(ox + i * 3.2, 0, oz + j * 3.2); host.shell(new THREE.Vector3(to.x, 45, to.z - 20), to, { kind: 'missile', dmg: 18, r: 1.9, flight: 1.3, src: this }); } });
        }
        if (this.st > 1.0) this.endAtk(2.6);
        return { pose: BOSS_CAST, move: false };
      }
      case 'nuke': {
        if (!this.fired) { this.fired = 1; const to = host.lead(pl, 2.4); host.shell(this.pos.clone().setY(3), to, { kind: 'icbm', dmg: 34, r: 7, flight: 2.4, src: this }); host.bossSay(this, 'Mã phóng xác nhận. Tạm biệt.'); host.sfx.alarm(); }
        if (this.st > 0.8) this.endAtk(2.4);
        return { pose: BOSS_CAST, move: false };
      }
      case 'pulse': {
        if (!this.fired) { this.fired = 1; host.blastAt(this.pos.clone(), 7, 18, this, { ring: 0x50ff8a }); audio.zap(); }
        if (this.st > 0.5) this.endAtk(1.2);
        return { pose: BOSS_SMASH, move: false };
      }
      case 'smoke': case 'blink': default:
        if (this.st > 0.5) this.endAtk(1);
        return { pose: this.idlePose(), move: false };
    }
  }
}
