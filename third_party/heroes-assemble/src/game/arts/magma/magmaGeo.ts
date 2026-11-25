import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** deterministic per-position hash so coincident vertices of neighbouring faces move together (no cracks) */
const hp = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

interface LumpOpt { round?: number; seg?: number; rx?: number; ry?: number; rz?: number; jag?: number }
/**
 * A chunky, slightly irregular rounded block: the building brick of every magma prop. Normals are the smooth
 * radial direction (not the box's flat ones) so the vertex shader's viscous wobble never tears seams open.
 */
export function lump(c: [number, number, number], s: [number, number, number], o: LumpOpt = {}) {
  const seg = o.seg ?? 5, round = o.round ?? 0.7, jag = o.jag ?? 0.16;
  const g = new THREE.BoxGeometry(2, 2, 2, seg, seg, seg);
  const p = g.attributes.position as THREE.BufferAttribute, nrm = g.attributes.normal as THREE.BufferAttribute;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const j = 1 + (hp(Math.round(v.x * 8), Math.round(v.y * 8), Math.round(v.z * 8) + c[0] * 3 + c[2]) - 0.5) * jag;
    v.lerp(n.copy(v).normalize().multiplyScalar(1.36), round).multiplyScalar(j);
    n.copy(v).normalize();
    v.multiply(new THREE.Vector3(s[0], s[1], s[2])).applyEuler(e).add(new THREE.Vector3(c[0], c[1], c[2]));
    n.applyEuler(e);
    p.setXYZ(i, v.x, v.y, v.z); nrm.setXYZ(i, n.x, n.y, n.z);
  }
  g.deleteAttribute('uv');
  return g;
}

/**
 * The magma fist. Forward = +Z, knuckle row on +Y, forearm "stalk" trailing toward −Z.
 * Palm ≈ 2 units wide. `stalk` lumps of molten forearm; the stalk is what the Cự Thủ drags up into the volcano.
 */
export function fistGeometry(stalk = 3) {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(lump([0, 0, 0], [1.02, 0.84, 1.0], { seg: 6 }));
  for (let i = 0; i < 4; i++) {
    const x = -0.67 + i * 0.446, lift = 0.06 - Math.abs(i - 1.5) * 0.035;
    parts.push(lump([x, 0.28 + lift, 0.92], [0.235, 0.27, 0.4], { seg: 4 }));
    parts.push(lump([x, 0.0 + lift, 1.3], [0.225, 0.26, 0.24], { seg: 4 }));
    parts.push(lump([x, -0.4, 1.02], [0.21, 0.19, 0.3], { seg: 3 }));
  }
  parts.push(lump([1.02, -0.1, 0.5], [0.27, 0.25, 0.56], { seg: 4, ry: -0.35 }));
  parts.push(lump([0, 0.6, -0.25], [0.88, 0.2, 0.64], { seg: 4, jag: 0.3 }));
  parts.push(lump([-0.42, 0.74, 0.12], [0.28, 0.2, 0.3], { seg: 3, jag: 0.38, ry: 0.4 }));
  parts.push(lump([0.38, 0.76, -0.1], [0.24, 0.2, 0.28], { seg: 3, jag: 0.38, ry: -0.5 }));
  for (let i = 0; i < stalk; i++) {
    const z = -1.25 - i * 0.95, r = Math.max(0.36, 0.82 - i * 0.045);
    parts.push(lump([(hp(i, 1, 2) - 0.5) * 0.12, 0.04 + (hp(i, 3, 1) - 0.5) * 0.1, z], [r, r * 0.9, 0.68], { seg: 4, jag: 0.24 }));
  }
  const geo = mergeGeometries(parts, false)!;
  geo.userData.stalkLen = 1.25 + (stalk - 1) * 0.95 + 0.68;
  parts.forEach(p => p.dispose());
  return geo;
}

/** jagged basalt chunk */
export function rockGeometry() {
  return lump([0, 0, 0], [1, 0.78, 0.9], { seg: 2, jag: 0.55, round: 0.5 });
}
/** blob used for droplets and splats */
export function dropGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  return g;
}
