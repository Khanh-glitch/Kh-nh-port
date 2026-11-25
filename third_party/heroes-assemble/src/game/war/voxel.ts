import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rig, toonGrad, type Joint, type Pose } from '../rig';
import type { EnemyModel } from '../models';

/**
 * Voxel builder for the war campaign.
 * Every joint's boxes are merged into ONE vertex-coloured mesh (+ one emissive mesh for glowing parts),
 * and the merged geometry is cached per species so a horde of 40 aliens stays cheap on draw calls.
 */
export interface VB { w: number; h: number; d: number; x: number; y: number; z: number; c: number; g?: boolean; rx?: number; ry?: number; rz?: number }
export const B = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, g = false, rx = 0, ry = 0, rz = 0): VB => ({ w, h, d, x, y, z, c, g, rx, ry, rz });
/** mirrored pair along x */
export const BM = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, g = false, rx = 0, ry = 0, rz = 0): VB[] => [B(w, h, d, x, y, z, c, g, rx, ry, rz), B(w, h, d, -x, y, z, c, g, rx, -ry, -rz)];

export type Part = Joint | 'grip' | 'gripL' | 'root';
export type Spec = Partial<Record<Part, (VB | VB[])[]>>;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _c = new THREE.Color();

export function mergeBoxes(list: VB[]): THREE.BufferGeometry {
  if (!list.length) return new THREE.BufferGeometry();
  const geos: THREE.BufferGeometry[] = [];
  for (const b of list) {
    const g = new THREE.BoxGeometry(b.w, b.h, b.d).toNonIndexed();
    _e.set(b.rx || 0, b.ry || 0, b.rz || 0);
    _q.setFromEuler(_e);
    _p.set(b.x, b.y, b.z);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    _c.set(b.c);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    geos.push(g);
  }
  const out = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return out as THREE.BufferGeometry;
}

const flat = (a: (VB | VB[])[] | undefined): VB[] => (a ? a.flat() : []);
const geoCache = new Map<string, Map<Part, { body: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null }>>();
const glowMats = new Map<number, THREE.MeshBasicMaterial>();
const sharedGlow = new Set<THREE.Material>();
export function glowMat(k = 2.4) {
  let m = glowMats.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(k, k, k), toneMapped: false }); glowMats.set(k, m); sharedGlow.add(m); }
  return m;
}

/** Dispose owned meshes without invalidating the palette shared by voxel actors and scenery. */
export function removeWarObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  root.removeFromParent();
  root.traverse(o => {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    if (!(o instanceof THREE.Mesh)) return;
    geometries.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!sharedGlow.has(m)) materials.add(m);
  });
  geometries.forEach(g => g.dispose());
  materials.forEach(m => m.dispose());
}

export interface VoxelModel extends EnemyModel { glow: THREE.Mesh[]; body: THREE.Mesh[] }

/** Build a rigged voxel model from a spec (geometry shared per `key`). */
export function buildVoxel(key: string, spec: () => Spec, opts: { shadow?: boolean; glowK?: number } = {}): VoxelModel {
  let cache = geoCache.get(key);
  if (!cache) {
    cache = new Map();
    const s = spec();
    for (const k of Object.keys(s) as Part[]) {
      const all = flat(s[k]);
      const bl = all.filter((b) => !b.g), gl = all.filter((b) => b.g);
      cache.set(k, { body: bl.length ? mergeBoxes(bl) : null, glow: gl.length ? mergeBoxes(gl) : null });
    }
    geoCache.set(key, cache);
  }
  const rig = new Rig();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff });
  const gm = glowMat(opts.glowK ?? 2.4);
  const weapon = new THREE.Group();
  const weaponL = new THREE.Group();
  rig.gripR.add(weapon);
  rig.gripL.add(weaponL);
  const glow: THREE.Mesh[] = [], body: THREE.Mesh[] = [];
  for (const [k, v] of cache) {
    const parent: THREE.Object3D = k === 'grip' ? weapon : k === 'gripL' ? weaponL : k === 'root' ? rig.body : rig.j[k as Joint];
    if (v.body) { const m = new THREE.Mesh(v.body, mat); m.castShadow = !!opts.shadow; m.receiveShadow = false; parent.add(m); body.push(m); }
    if (v.glow) { const m = new THREE.Mesh(v.glow, gm); m.castShadow = false; parent.add(m); glow.push(m); }
  }
  return { rig, mats: [mat], weapon, glow, body };
}

// =====================================================================================
// PALETTE — "Quân Đoàn Xar" : obsidian-violet carapace, bone plating, acid-lime energy
// =====================================================================================
export const C = {
  CAR: 0x2a2140, CAR2: 0x3d2f5c, CAR3: 0x1a1428, BONE: 0xc9bfa6, BONE2: 0x9c917a,
  LIME: 0x9dff3a, MAG: 0xff3ad9, RED: 0xff3a3a, ORG: 0xff8a2a, GOLD: 0xffc845, VIO: 0xb36bff, CYAN: 0x5ff0ff,
  IRON: 0x4b4a58, IRON2: 0x33323e, FLESH: 0x6a3a5a, DARK: 0x120d1c,
};

// =====================================================================================
// QUADRUPED POSES (hounds, leviathan, war walker) — arms become front legs
// =====================================================================================
const QP = 1.25; // body pitch
export function quadPose(phase: number, run: number, opts: { rear?: number; crouch?: number; head?: number } = {}): Pose {
  const s = Math.sin(phase), c2 = Math.sin(phase + Math.PI);
  const amp = 0.25 + run * 0.6;
  const rear = opts.rear ?? 0, cr = opts.crouch ?? 0;
  const pitch = QP - rear;
  return {
    hips: [pitch, 0, 0], spine: [0.05, 0, 0], chest: [-0.05, 0, 0], neck: [-pitch * 0.55 + (opts.head ?? 0), 0, 0], head: [-pitch * 0.45 + (opts.head ?? 0) * 0.5, 0, 0],
    armL: [-pitch + s * amp - cr * 0.4, 0, 0.08], elbowL: [0.25 + Math.max(0, -s) * run * 0.7 + cr * 0.6, 0, 0], handL: [0.2, 0, 0],
    armR: [-pitch + c2 * amp - cr * 0.4, 0, -0.08], elbowR: [0.25 + Math.max(0, -c2) * run * 0.7 + cr * 0.6, 0, 0], handR: [0.2, 0, 0],
    thighL: [-pitch + c2 * amp - 0.3 - cr * 0.5, 0, 0.1], kneeL: [0.9 + Math.max(0, c2) * run * 0.6 + cr * 0.6, 0, 0], footL: [-0.5, 0, 0],
    thighR: [-pitch + s * amp - 0.3 - cr * 0.5, 0, -0.1], kneeR: [0.9 + Math.max(0, s) * run * 0.6 + cr * 0.6, 0, 0], footR: [-0.5, 0, 0],
    P: [0, -0.32 - cr * 0.25 + Math.abs(Math.sin(phase)) * run * 0.08, 0],
  };
}

// =====================================================================================
// SPECIES MODELS
// =====================================================================================
const { CAR, CAR2, CAR3, BONE, BONE2, LIME, MAG, RED, ORG, GOLD, VIO, IRON, IRON2, FLESH, DARK, CYAN } = C;

function limbs(arm: number, fore: number, thigh: number, shin: number, foot: number, w = 1): Spec {
  return {
    armL: [B(0.11 * w, 0.3, 0.11 * w, 0, -0.15, 0, arm)], armR: [B(0.11 * w, 0.3, 0.11 * w, 0, -0.15, 0, arm)],
    elbowL: [B(0.1 * w, 0.28, 0.1 * w, 0, -0.13, 0, fore)], elbowR: [B(0.1 * w, 0.28, 0.1 * w, 0, -0.13, 0, fore)],
    thighL: [B(0.13 * w, 0.44, 0.14 * w, 0, -0.22, 0, thigh)], thighR: [B(0.13 * w, 0.44, 0.14 * w, 0, -0.22, 0, thigh)],
    kneeL: [B(0.11 * w, 0.42, 0.12 * w, 0, -0.2, -0.02, shin)], kneeR: [B(0.11 * w, 0.42, 0.12 * w, 0, -0.2, -0.02, shin)],
    footL: [B(0.13 * w, 0.07, 0.26, 0, -0.035, 0.05, foot)], footR: [B(0.13 * w, 0.07, 0.26, 0, -0.035, 0.05, foot)],
  };
}
function join(...ss: Spec[]): Spec {
  const o: Spec = {};
  for (const s of ss) for (const k of Object.keys(s) as Part[]) o[k] = [...(o[k] ?? []), ...(s[k] ?? [])];
  return o;
}

/** Trùng Binh — insectoid blade-drone */
export const mkDrone = () => buildVoxel('drone', () => join(limbs(CAR2, CAR, CAR2, CAR, CAR3, 0.9), {
  hips: [B(0.3, 0.16, 0.2, 0, 0, 0, CAR)],
  spine: [B(0.24, 0.24, 0.17, 0, 0.12, 0, CAR2)],
  chest: [B(0.42, 0.3, 0.28, 0, 0.15, 0.02, CAR), BM(0.06, 0.22, 0.06, 0.12, 0.32, -0.12, BONE, false, -0.6), B(0.12, 0.06, 0.02, 0, 0.16, 0.16, LIME, true), BM(0.14, 0.08, 0.2, 0.22, 0.28, 0, BONE2)],
  neck: [B(0.1, 0.12, 0.12, 0, 0.03, 0.02, CAR2)],
  head: [B(0.2, 0.17, 0.32, 0, 0.1, 0.06, CAR), B(0.05, 0.12, 0.32, 0, 0.22, -0.04, BONE, false, 0.35), BM(0.05, 0.03, 0.02, 0.06, 0.12, 0.225, LIME, true), BM(0.035, 0.035, 0.13, 0.07, 0.01, 0.2, BONE, false, 0, 0.25)],
  handL: [B(0.03, 0.5, 0.08, 0, -0.28, 0.05, BONE), B(0.012, 0.44, 0.02, 0, -0.29, 0.1, LIME, true)],
  handR: [B(0.03, 0.5, 0.08, 0, -0.28, 0.05, BONE), B(0.012, 0.44, 0.02, 0, -0.29, 0.1, LIME, true)],
  kneeL: [B(0.05, 0.13, 0.05, 0, 0, -0.08, BONE)], kneeR: [B(0.05, 0.13, 0.05, 0, 0, -0.08, BONE)],
}));

/** Liệp Thú — quadruped ravager hound (arms = front legs) */
export const mkRaider = () => buildVoxel('raider', () => ({
  hips: [B(0.42, 0.3, 0.36, 0, 0, -0.02, CAR), B(0.06, 0.06, 0.5, 0, -0.05, -0.38, CAR2, false, 1.2)],
  spine: [B(0.46, 0.3, 0.38, 0, 0.12, 0, CAR2), B(0.08, 0.16, 0.08, 0, 0.18, -0.2, BONE, false, -0.5)],
  chest: [B(0.5, 0.36, 0.44, 0, 0.16, 0, CAR), BM(0.07, 0.24, 0.07, 0.12, 0.3, -0.2, BONE, false, -0.7), B(0.08, 0.28, 0.08, 0, 0.34, -0.2, BONE, false, -0.7), B(0.3, 0.05, 0.04, 0, 0.12, 0.23, LIME, true)],
  neck: [B(0.22, 0.24, 0.24, 0, 0.08, 0.02, CAR2)],
  head: [B(0.3, 0.22, 0.4, 0, 0.1, 0.16, CAR), B(0.26, 0.08, 0.3, 0, -0.04, 0.22, BONE2), BM(0.06, 0.04, 0.02, 0.1, 0.16, 0.37, LIME, true), BM(0.03, 0.08, 0.03, 0.06, -0.08, 0.34, BONE), BM(0.05, 0.2, 0.05, 0.12, 0.26, 0, BONE, false, -0.9, 0, 0.3)],
  armL: [B(0.15, 0.32, 0.16, 0, -0.15, 0, CAR2)], armR: [B(0.15, 0.32, 0.16, 0, -0.15, 0, CAR2)],
  elbowL: [B(0.12, 0.36, 0.12, 0, -0.16, 0, CAR)], elbowR: [B(0.12, 0.36, 0.12, 0, -0.16, 0, CAR)],
  handL: [B(0.16, 0.08, 0.2, 0, -0.04, 0.05, CAR3), BM(0.03, 0.03, 0.1, 0.05, -0.05, 0.17, BONE)], handR: [B(0.16, 0.08, 0.2, 0, -0.04, 0.05, CAR3), BM(0.03, 0.03, 0.1, 0.05, -0.05, 0.17, BONE)],
  thighL: [B(0.16, 0.42, 0.2, 0, -0.2, 0.02, CAR2)], thighR: [B(0.16, 0.42, 0.2, 0, -0.2, 0.02, CAR2)],
  kneeL: [B(0.11, 0.42, 0.12, 0, -0.2, 0, CAR)], kneeR: [B(0.11, 0.42, 0.12, 0, -0.2, 0, CAR)],
  footL: [B(0.14, 0.07, 0.22, 0, -0.035, 0.05, CAR3)], footR: [B(0.14, 0.07, 0.22, 0, -0.035, 0.05, CAR3)],
}));

/** Xạ Thủ Hư Quang — ranged lancer with a plasma lance-rifle */
export const mkLancer = () => buildVoxel('lancer', () => join(limbs(CAR2, CAR, CAR2, CAR, CAR3), {
  hips: [B(0.32, 0.18, 0.22, 0, 0, 0, CAR), B(0.36, 0.3, 0.06, 0, -0.2, 0.1, CAR3)],
  spine: [B(0.28, 0.26, 0.2, 0, 0.12, 0, CAR2)],
  chest: [B(0.44, 0.34, 0.28, 0, 0.15, 0, CAR), B(0.3, 0.3, 0.16, 0, 0.18, -0.22, IRON2), BM(0.05, 0.4, 0.05, 0.1, 0.4, -0.26, BONE, false, -0.3), BM(0.02, 0.2, 0.02, 0.1, 0.5, -0.3, LIME, true, -0.3), BM(0.18, 0.1, 0.24, 0.24, 0.3, 0, BONE2)],
  neck: [B(0.1, 0.12, 0.1, 0, 0.03, 0, CAR2)],
  head: [B(0.22, 0.24, 0.24, 0, 0.12, 0.02, CAR), B(0.26, 0.1, 0.32, 0, 0.26, -0.04, CAR3, false, 0.2), B(0.18, 0.04, 0.02, 0, 0.13, 0.14, LIME, true)],
  handR: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR3)], handL: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR3)],
  grip: [B(0.07, 0.1, 0.9, 0, 0, 0.3, IRON2), B(0.04, 0.04, 0.5, 0, 0.03, 0.95, IRON), B(0.06, 0.06, 0.12, 0, 0.03, 1.22, LIME, true), B(0.03, 0.16, 0.2, 0, -0.1, 0.1, IRON)],
}));

/** Thuẫn Giáp — tower-shield bulwark */
export const mkBulwark = () => buildVoxel('bulwark', () => join(limbs(IRON, CAR2, IRON2, IRON, CAR3, 1.35), {
  hips: [B(0.46, 0.24, 0.3, 0, 0, 0, IRON2), B(0.5, 0.22, 0.34, 0, -0.14, 0, CAR2)],
  spine: [B(0.42, 0.3, 0.28, 0, 0.13, 0, CAR)],
  chest: [B(0.64, 0.42, 0.38, 0, 0.17, 0, IRON), B(0.5, 0.08, 0.4, 0, 0.05, 0, BONE2), BM(0.3, 0.26, 0.3, 0.38, 0.32, 0, IRON2), BM(0.06, 0.26, 0.06, 0.42, 0.52, 0, BONE, false, 0, 0, -0.3), B(0.16, 0.08, 0.03, 0, 0.2, 0.2, ORG, true)],
  neck: [B(0.18, 0.12, 0.18, 0, 0.03, 0, CAR2)],
  head: [B(0.3, 0.28, 0.3, 0, 0.14, 0, IRON), B(0.24, 0.05, 0.03, 0, 0.15, 0.16, ORG, true), BM(0.06, 0.24, 0.06, 0.16, 0.34, -0.02, BONE, false, -0.3, 0, -0.5)],
  handL: [B(0.14, 0.14, 0.14, 0, -0.06, 0, IRON2)], handR: [B(0.14, 0.14, 0.14, 0, -0.06, 0, IRON2)],
  gripL: [B(0.12, 1.25, 0.8, 0.12, 0.05, 0.08, IRON), B(0.13, 1.05, 0.62, 0.13, 0.05, 0.08, CAR2), B(0.14, 0.5, 0.06, 0.14, 0.1, 0.08, ORG, true), B(0.14, 0.08, 0.5, 0.14, 0.4, 0.08, BONE)],
  grip: [B(0.06, 0.06, 0.8, 0, 0, 0.25, IRON2), B(0.24, 0.24, 0.3, 0, 0, 0.7, IRON), BM(0.06, 0.06, 0.12, 0.12, 0, 0.7, BONE)],
}));

/** Sứ Giả — commander herald: robe, halo crest, war banner, staff */
export const mkHerald = () => buildVoxel('herald', () => join(limbs(CAR, CAR2, CAR3, CAR3, CAR3), {
  hips: [B(0.4, 0.22, 0.28, 0, 0, 0, CAR), B(0.5, 0.6, 0.4, 0, -0.38, 0, VIO), B(0.52, 0.06, 0.42, 0, -0.66, 0, GOLD)],
  spine: [B(0.34, 0.28, 0.24, 0, 0.13, 0, VIO)],
  chest: [B(0.5, 0.36, 0.3, 0, 0.16, 0, CAR), BM(0.24, 0.12, 0.3, 0.3, 0.32, 0, GOLD), B(0.06, 1.3, 0.06, 0, 0.7, -0.26, IRON2), B(0.5, 0.7, 0.03, 0.27, 0.9, -0.26, MAG), B(0.5, 0.06, 0.04, 0.27, 1.24, -0.26, GOLD), B(0.14, 0.14, 0.04, 0.27, 0.95, -0.24, LIME, true)],
  neck: [B(0.12, 0.12, 0.12, 0, 0.03, 0, CAR2)],
  head: [B(0.24, 0.26, 0.26, 0, 0.13, 0, CAR), B(0.2, 0.04, 0.02, 0, 0.14, 0.14, MAG, true), B(0.6, 0.06, 0.06, 0, 0.42, -0.12, GOLD, true), BM(0.06, 0.34, 0.06, 0.28, 0.3, -0.12, GOLD, true, 0, 0, 0.3), B(0.06, 0.4, 0.06, 0, 0.44, -0.12, GOLD, true)],
  handR: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR3)], handL: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR3)],
  grip: [B(0.05, 0.05, 1.6, 0, 0, 0.2, GOLD), B(0.18, 0.18, 0.18, 0, 0, 1.05, MAG, true), BM(0.04, 0.04, 0.24, 0.1, 0, 0.95, GOLD)],
}));

/** Cuồng Bạo — dual-axe berserker */
export const mkBrute = () => buildVoxel('brute', () => join(limbs(FLESH, CAR, CAR2, CAR, CAR3, 1.5), {
  hips: [B(0.5, 0.26, 0.34, 0, 0, 0, CAR), B(0.56, 0.2, 0.36, 0, -0.14, 0, BONE2)],
  spine: [B(0.5, 0.32, 0.34, 0, 0.13, 0.02, FLESH)],
  chest: [B(0.74, 0.46, 0.44, 0, 0.18, 0.02, CAR), BM(0.34, 0.3, 0.34, 0.42, 0.34, 0, BONE), BM(0.07, 0.3, 0.07, 0.4, 0.58, -0.05, BONE, false, -0.3, 0, -0.4), B(0.08, 0.34, 0.08, 0, 0.5, -0.22, BONE, false, -0.7), B(0.3, 0.06, 0.03, 0, 0.24, 0.25, RED, true)],
  neck: [B(0.22, 0.12, 0.2, 0, 0.03, 0.04, FLESH)],
  head: [B(0.34, 0.3, 0.32, 0, 0.13, 0.06, CAR), B(0.3, 0.12, 0.2, 0, 0.02, 0.18, BONE2), BM(0.06, 0.04, 0.02, 0.09, 0.16, 0.225, RED, true), BM(0.06, 0.34, 0.06, 0.2, 0.3, 0, BONE, false, -0.5, 0, -0.6), BM(0.04, 0.1, 0.04, 0.08, -0.06, 0.26, BONE)],
  handL: [B(0.16, 0.16, 0.16, 0, -0.07, 0, FLESH)], handR: [B(0.16, 0.16, 0.16, 0, -0.07, 0, FLESH)],
  grip: [B(0.06, 0.06, 0.95, 0, 0, 0.3, IRON2), B(0.06, 0.5, 0.36, 0, 0.12, 0.75, IRON), B(0.07, 0.46, 0.04, 0, 0.12, 0.94, RED, true)],
  gripL: [B(0.06, 0.06, 0.95, 0, 0, 0.3, IRON2), B(0.06, 0.5, 0.36, 0, 0.12, 0.75, IRON), B(0.07, 0.46, 0.04, 0, 0.12, 0.94, RED, true)],
}));

/** Cự Thú Leviathan — colossal armoured siege beast (quadruped) */
export const mkBehemoth = () => buildVoxel('behemoth', () => ({
  hips: [B(0.62, 0.42, 0.56, 0, 0, -0.04, CAR), B(0.1, 0.1, 0.9, 0, -0.08, -0.6, CAR2, false, 1.1), B(0.14, 0.14, 0.5, 0, -0.5, -0.95, CAR3, false, 0.6), BM(0.08, 0.3, 0.08, 0.18, 0.24, -0.1, BONE, false, -0.4)],
  spine: [B(0.7, 0.46, 0.56, 0, 0.14, 0, CAR2), BM(0.1, 0.4, 0.1, 0.14, 0.42, -0.06, BONE, false, -0.5), B(0.12, 0.5, 0.12, 0, 0.46, -0.08, BONE, false, -0.5), B(0.44, 0.06, 0.06, 0, 0.3, 0.29, LIME, true)],
  chest: [B(0.8, 0.52, 0.62, 0, 0.18, 0, CAR), BM(0.12, 0.5, 0.12, 0.18, 0.5, -0.12, BONE, false, -0.6), B(0.14, 0.6, 0.14, 0, 0.56, -0.14, BONE, false, -0.6), BM(0.36, 0.3, 0.5, 0.36, 0.2, 0, IRON2), B(0.5, 0.08, 0.06, 0, 0.1, 0.32, LIME, true)],
  neck: [B(0.4, 0.34, 0.4, 0, 0.1, 0.04, CAR2)],
  head: [B(0.56, 0.38, 0.64, 0, 0.12, 0.26, CAR), B(0.5, 0.14, 0.5, 0, -0.1, 0.34, BONE2), B(0.4, 0.08, 0.1, 0, 0.02, 0.6, LIME, true), BM(0.1, 0.06, 0.03, 0.18, 0.22, 0.58, LIME, true), BM(0.1, 0.5, 0.1, 0.26, 0.36, 0.0, BONE, false, -1.0, 0, 0.4), BM(0.05, 0.14, 0.05, 0.12, -0.16, 0.56, BONE)],
  armL: [B(0.26, 0.34, 0.28, 0, -0.16, 0, CAR2)], armR: [B(0.26, 0.34, 0.28, 0, -0.16, 0, CAR2)],
  elbowL: [B(0.22, 0.36, 0.22, 0, -0.16, 0, IRON2)], elbowR: [B(0.22, 0.36, 0.22, 0, -0.16, 0, IRON2)],
  handL: [B(0.3, 0.12, 0.34, 0, -0.05, 0.06, CAR3), BM(0.05, 0.05, 0.14, 0.09, -0.06, 0.26, BONE)], handR: [B(0.3, 0.12, 0.34, 0, -0.05, 0.06, CAR3), BM(0.05, 0.05, 0.14, 0.09, -0.06, 0.26, BONE)],
  thighL: [B(0.28, 0.44, 0.32, 0, -0.2, 0.02, CAR2)], thighR: [B(0.28, 0.44, 0.32, 0, -0.2, 0.02, CAR2)],
  kneeL: [B(0.22, 0.42, 0.24, 0, -0.2, 0, IRON2)], kneeR: [B(0.22, 0.42, 0.24, 0, -0.2, 0, IRON2)],
  footL: [B(0.28, 0.1, 0.34, 0, -0.05, 0.05, CAR3)], footR: [B(0.28, 0.1, 0.34, 0, -0.05, 0.05, CAR3)],
}), { shadow: true });

/** Chiến Cơ Tứ Túc — quad-legged war machine with artillery cannon */
export const mkWalker = () => buildVoxel('walker', () => ({
  hips: [B(0.7, 0.36, 0.7, 0, 0, 0, IRON2), B(0.5, 0.1, 0.5, 0, -0.22, 0, ORG, true)],
  spine: [B(0.8, 0.4, 0.8, 0, 0.16, 0, IRON), BM(0.1, 0.1, 0.6, 0.42, 0.16, 0, ORG, true)],
  chest: [B(0.9, 0.46, 0.86, 0, 0.18, 0, IRON2), B(0.7, 0.2, 0.7, 0, 0.44, 0, IRON), BM(0.14, 0.3, 0.14, 0.3, 0.5, -0.36, IRON2, false, -0.4), B(0.6, 0.06, 0.06, 0, 0.2, 0.44, ORG, true)],
  neck: [B(0.3, 0.2, 0.3, 0, 0.08, 0, IRON2)],
  head: [B(0.5, 0.34, 0.56, 0, 0.14, 0.1, IRON), BM(0.1, 0.1, 0.9, 0.14, 0.16, 0.6, IRON2), BM(0.12, 0.12, 0.06, 0.14, 0.16, 1.06, ORG, true), B(0.3, 0.06, 0.04, 0, 0.22, 0.39, ORG, true)],
  armL: [B(0.16, 0.36, 0.16, 0, -0.16, 0, IRON)], armR: [B(0.16, 0.36, 0.16, 0, -0.16, 0, IRON)],
  elbowL: [B(0.12, 0.4, 0.12, 0, -0.18, 0, IRON2), B(0.14, 0.1, 0.14, 0, 0, 0, ORG, true)], elbowR: [B(0.12, 0.4, 0.12, 0, -0.18, 0, IRON2), B(0.14, 0.1, 0.14, 0, 0, 0, ORG, true)],
  handL: [B(0.22, 0.08, 0.22, 0, -0.04, 0, IRON2)], handR: [B(0.22, 0.08, 0.22, 0, -0.04, 0, IRON2)],
  thighL: [B(0.18, 0.44, 0.18, 0, -0.2, 0, IRON)], thighR: [B(0.18, 0.44, 0.18, 0, -0.2, 0, IRON)],
  kneeL: [B(0.12, 0.44, 0.12, 0, -0.2, 0, IRON2), B(0.14, 0.1, 0.14, 0, 0, 0, ORG, true)], kneeR: [B(0.12, 0.44, 0.12, 0, -0.2, 0, IRON2), B(0.14, 0.1, 0.14, 0, 0, 0, ORG, true)],
  footL: [B(0.24, 0.08, 0.24, 0, -0.04, 0, IRON2)], footR: [B(0.24, 0.08, 0.24, 0, -0.04, 0, IRON2)],
}), { shadow: true, glowK: 2.8 });

/** Neo Không Gian — warp anchor crystal spire (static) */
export const mkAnchor = () => buildVoxel('anchor', () => {
  const r: VB[] = [B(2.4, 0.6, 2.4, 0, 0.3, 0, IRON2), B(1.9, 0.5, 1.9, 0, 0.85, 0, CAR), B(0.9, 0.3, 0.9, 0, 1.2, 0, LIME, true)];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; r.push(B(0.32, 3.2, 0.32, Math.cos(a) * 1.0, 2.2, Math.sin(a) * 1.0, CAR2, false, Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2)); r.push(B(0.14, 2.6, 0.14, Math.cos(a) * 0.86, 2.4, Math.sin(a) * 0.86, LIME, true, Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2)); }
  r.push(B(0.5, 4.6, 0.5, 0, 3.6, 0, LIME, true), B(0.9, 0.9, 0.9, 0, 6.4, 0, MAG, true, 0.6, 0.6, 0), B(1.2, 0.2, 1.2, 0, 4.2, 0, CAR));
  return { root: r };
}, { glowK: 3 });

// =====================================================================================
// GENERALS
// =====================================================================================
/** Kael — Huyết Nguyệt Song Đao (twin crimson blades, long crest, tattered cape) */
export const mkKael = () => buildVoxel('kael', () => join(limbs(CAR, DARK, CAR, DARK, CAR3), {
  hips: [B(0.34, 0.2, 0.24, 0, 0, 0, DARK), B(0.4, 0.5, 0.05, 0, -0.3, -0.13, RED), BM(0.12, 0.36, 0.2, 0.17, -0.24, 0.02, CAR)],
  spine: [B(0.3, 0.26, 0.2, 0, 0.12, 0, CAR)],
  chest: [B(0.48, 0.34, 0.28, 0, 0.16, 0, DARK), B(0.3, 0.06, 0.29, 0, 0.1, 0, RED, true), BM(0.26, 0.12, 0.3, 0.28, 0.32, 0, BONE), BM(0.04, 0.3, 0.04, 0.34, 0.46, -0.04, BONE, false, 0, 0, -0.5), B(0.5, 0.9, 0.04, 0, -0.05, -0.17, RED, false, 0.15)],
  neck: [B(0.1, 0.12, 0.1, 0, 0.03, 0, DARK)],
  head: [B(0.22, 0.25, 0.26, 0, 0.13, 0.02, DARK), B(0.2, 0.04, 0.02, 0, 0.14, 0.15, RED, true), B(0.05, 0.16, 0.6, 0, 0.3, -0.16, BONE, false, 0.5), B(0.03, 0.08, 0.4, 0, 0.36, -0.1, RED, true, 0.5)],
  handR: [B(0.1, 0.1, 0.1, 0, -0.06, 0, DARK)], handL: [B(0.1, 0.1, 0.1, 0, -0.06, 0, DARK)],
  grip: [B(0.05, 0.06, 0.24, 0, 0, 0.0, BONE), B(0.03, 0.12, 1.05, 0, 0.03, 0.62, IRON), B(0.015, 0.06, 1.0, 0, 0.1, 0.62, RED, true), B(0.03, 0.2, 0.1, 0, 0.02, 1.15, RED, true, 0.6)],
  gripL: [B(0.05, 0.06, 0.24, 0, 0, 0.0, BONE), B(0.03, 0.12, 1.05, 0, 0.03, 0.62, IRON), B(0.015, 0.06, 1.0, 0, 0.1, 0.62, RED, true), B(0.03, 0.2, 0.1, 0, 0.02, 1.15, RED, true, 0.6)],
}), { shadow: true });

/** Vreya — Nữ Hoàng Thương Hư Không (void glaive, spiked crown, high collar) */
export const mkVreya = () => buildVoxel('vreya', () => join(limbs(CAR2, CAR, CAR2, CAR, BONE2), {
  hips: [B(0.34, 0.2, 0.24, 0, 0, 0, CAR), B(0.46, 0.66, 0.36, 0, -0.38, 0, CAR3), B(0.48, 0.05, 0.38, 0, -0.08, 0, VIO, true)],
  spine: [B(0.28, 0.26, 0.2, 0, 0.12, 0, CAR2)],
  chest: [B(0.44, 0.32, 0.26, 0, 0.15, 0, CAR), BM(0.22, 0.3, 0.12, 0.2, 0.42, -0.1, BONE, false, -0.2, 0, -0.2), BM(0.22, 0.1, 0.28, 0.27, 0.3, 0, VIO), B(0.1, 0.1, 0.02, 0, 0.18, 0.14, VIO, true)],
  neck: [B(0.1, 0.12, 0.1, 0, 0.03, 0, CAR2)],
  head: [B(0.22, 0.25, 0.24, 0, 0.13, 0.02, BONE2), B(0.18, 0.04, 0.02, 0, 0.14, 0.14, VIO, true), B(0.04, 0.3, 0.04, 0, 0.36, -0.02, GOLD), BM(0.04, 0.24, 0.04, 0.09, 0.32, -0.02, GOLD, false, 0, 0, -0.35), BM(0.04, 0.18, 0.04, 0.15, 0.27, -0.02, GOLD, false, 0, 0, -0.7)],
  handR: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR)], handL: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR)],
  grip: [B(0.05, 0.05, 2.3, 0, 0, 0.35, IRON2), B(0.04, 0.22, 0.7, 0, 0.06, 1.75, BONE), B(0.02, 0.14, 0.62, 0, 0.08, 1.77, VIO, true), B(0.03, 0.12, 0.3, 0, 0.04, -0.85, VIO, true)],
}), { shadow: true });

/** Morgrath — Hư Linh Đại Pháp Sư (four-armed hooded archon) */
export const mkMorgrath = () => buildVoxel('morgrath', () => join(limbs(CAR, CAR2, CAR3, CAR3, CAR3), {
  hips: [B(0.4, 0.22, 0.28, 0, 0, 0, CAR), B(0.6, 0.8, 0.5, 0, -0.45, 0, CAR3), B(0.66, 0.08, 0.56, 0, -0.85, 0, CYAN, true)],
  spine: [B(0.36, 0.3, 0.26, 0, 0.13, 0, CAR3)],
  chest: [B(0.54, 0.38, 0.34, 0, 0.17, 0, CAR), BM(0.1, 0.34, 0.1, 0.33, 0.1, 0.06, CAR2, false, -0.8, 0, -0.6), BM(0.1, 0.1, 0.1, 0.43, -0.06, 0.26, CYAN, true), B(0.2, 0.2, 0.04, 0, 0.18, 0.18, CYAN, true), BM(0.28, 0.16, 0.36, 0.3, 0.34, 0, BONE2)],
  neck: [B(0.12, 0.12, 0.12, 0, 0.03, 0, CAR2)],
  head: [B(0.36, 0.38, 0.38, 0, 0.16, -0.02, CAR3), B(0.22, 0.2, 0.06, 0, 0.12, 0.16, DARK), BM(0.04, 0.04, 0.02, 0.05, 0.14, 0.2, CYAN, true), B(0.08, 0.3, 0.3, 0, 0.42, -0.1, CAR3, false, -0.4)],
  handR: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR2), B(0.12, 0.12, 0.12, 0, -0.16, 0.05, CYAN, true)], handL: [B(0.1, 0.1, 0.1, 0, -0.06, 0, CAR2), B(0.12, 0.12, 0.12, 0, -0.16, 0.05, CYAN, true)],
}), { shadow: true });

/** Gorrak — Cự Phá Juggernaut (siege colossus with chain hammer) */
export const mkGorrak = () => buildVoxel('gorrak', () => join(limbs(IRON, IRON2, IRON2, IRON, CAR3, 1.6), {
  hips: [B(0.56, 0.3, 0.38, 0, 0, 0, IRON2), B(0.62, 0.24, 0.42, 0, -0.16, 0, CAR)],
  spine: [B(0.56, 0.34, 0.38, 0, 0.14, 0.02, FLESH)],
  chest: [B(0.84, 0.5, 0.5, 0, 0.18, 0.02, IRON), BM(0.4, 0.36, 0.42, 0.46, 0.36, 0, IRON2), BM(0.08, 0.4, 0.08, 0.5, 0.64, 0, BONE, false, 0, 0, -0.3), B(0.36, 0.2, 0.04, 0, 0.2, 0.28, ORG, true), BM(0.1, 0.4, 0.1, 0.2, 0.46, -0.28, IRON2, false, -0.5)],
  neck: [B(0.26, 0.14, 0.24, 0, 0.03, 0.04, FLESH)],
  head: [B(0.36, 0.32, 0.36, 0, 0.14, 0.08, IRON), B(0.3, 0.06, 0.03, 0, 0.16, 0.27, ORG, true), BM(0.08, 0.36, 0.08, 0.22, 0.32, 0.02, BONE, false, -0.6, 0, -0.8), B(0.32, 0.12, 0.12, 0, 0.0, 0.24, BONE2)],
  handL: [B(0.2, 0.2, 0.2, 0, -0.08, 0, IRON2)], handR: [B(0.2, 0.2, 0.2, 0, -0.08, 0, IRON2)],
  grip: [B(0.08, 0.08, 1.3, 0, 0, 0.45, IRON2), B(0.6, 0.5, 0.5, 0, 0, 1.2, IRON), B(0.64, 0.12, 0.54, 0, 0, 1.2, ORG, true), BM(0.12, 0.2, 0.2, 0.36, 0, 1.2, BONE)],
}), { shadow: true });

// =====================================================================================
// ALLIED SOLDIER PARTS (instanced crowd) — returned as plain geometries
// =====================================================================================
export type SoldierStyle = 'modern' | 'han';
export function soldierGeos(style: SoldierStyle = 'modern') {
  if (style === 'han') return {
    // Tào quân: indigo lamellar, lacquered helm with red tassel, long spear
    body: mergeBoxes([B(0.36, 0.44, 0.24, 0, 1.18, 0, 0x2c3e66), B(0.4, 0.12, 0.27, 0, 1.36, 0, 0x5a5648), B(0.38, 0.3, 0.06, 0, 1.0, 0.1, 0x22314f), B(0.32, 0.14, 0.22, 0, 0.92, 0, 0x3a2a1a), ...BM(0.1, 0.38, 0.1, 0.22, 1.12, 0.08, 0x2c3e66, false, -0.9), B(0.2, 0.2, 0.2, 0, 1.52, 0, 0xd8a47a), B(0.26, 0.14, 0.27, 0, 1.64, 0, 0x3a3a44), B(0.08, 0.1, 0.08, 0, 1.76, 0, 0xc0302a), B(0.3, 0.05, 0.3, 0, 1.58, 0, 0x3a3a44), B(0.04, 0.6, 0.3, 0, 1.25, -0.16, 0x1e2a44)])!,
    gun: mergeBoxes([B(0.04, 0.04, 2.2, 0.16, 1.15, 0.3, 0x6a4a2a), B(0.07, 0.07, 0.3, 0.16, 1.15, 1.45, 0xc8ccd4), B(0.08, 0.08, 0.06, 0.16, 1.15, 1.28, 0xc0302a)])!,
    legL: mergeBoxes([B(0.14, 0.86, 0.16, 0, -0.43, 0, 0x22283a), B(0.15, 0.08, 0.24, 0, -0.84, 0.04, 0x1a1410)])!,
  };
  return {
    body: mergeBoxes([B(0.34, 0.42, 0.22, 0, 1.18, 0, 0x3c5a3a), B(0.36, 0.2, 0.25, 0, 1.28, 0, 0x2c3a46), B(0.3, 0.14, 0.2, 0, 0.92, 0, 0x2a2a2a), ...BM(0.1, 0.38, 0.1, 0.22, 1.12, 0.08, 0x3c5a3a, false, -0.9), B(0.2, 0.2, 0.2, 0, 1.52, 0, 0xd8a47a), B(0.25, 0.12, 0.26, 0, 1.64, 0, 0x2f4430), B(0.18, 0.05, 0.03, 0, 1.54, 0.105, 0x1a1a1a)])!,
    gun: mergeBoxes([B(0.06, 0.08, 0.7, 0, 1.2, 0.35, 0x222222), B(0.05, 0.14, 0.08, 0, 1.12, 0.22, 0x222222), B(0.04, 0.04, 0.08, 0, 1.2, 0.72, 0xffd27a, true)])!,
    legL: mergeBoxes([B(0.13, 0.86, 0.15, 0, -0.43, 0, 0x2f3a2c), B(0.14, 0.08, 0.24, 0, -0.84, 0.04, 0x1a1a1a)])!,
  };
}
