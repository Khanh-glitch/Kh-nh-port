import * as THREE from 'three';
import { toon } from '../rig';

/**
 * Stormbreaker — the Uru war-axe. Visual grammar is deliberately different from Mjölnir:
 * long wooden haft, one tall crescent blade (stepped boxes forming a half-moon with a thin bright edge),
 * a blunt counter-hammer on the opposite side and a spiked cap. Handle runs along +Z (grip at z = 0),
 * the blade opens toward +X. Emissives stay moderate so the silhouette is never lost to bloom.
 */
export function buildStormbreaker() {
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material,
      x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); mesh.castShadow = true;
    parent.add(mesh);
  };
  const g = new THREE.Group(), t = (col: number, glow = 0) => toon(col, glow, true);
  const URU = t(0x56627a), URU_D = t(0x2c3446), URU_L = t(0xa7bdd8);
  const WOOD = t(0x6b4228), WOOD_D = t(0x3a2213), GOLD = t(0xd9a63f, 0x2a1a04);
  const EDGE = t(0xe8fbff, 0xa8ecff); EDGE.emissiveIntensity = 1.35;
  const RUNE = t(0x4ce4ff, 0x38b6ff); RUNE.emissiveIntensity = 1.5;
  const VIOLET = t(0xb48cff, 0x8a5cff); VIOLET.emissiveIntensity = 1.1;
  const cz = 1.0;

  // Haft, leather wraps, pommel
  box(g, 0.07, 0.07, 1.5, WOOD, 0, 0, 0.25);
  for (let i = 0; i < 5; i++) box(g, 0.088, 0.088, 0.05, WOOD_D, 0, 0, -0.35 + i * 0.14);
  box(g, 0.11, 0.11, 0.09, URU_D, 0, 0, -0.52);
  box(g, 0.125, 0.125, 0.025, RUNE, 0, 0, -0.45);
  // Collar
  box(g, 0.2, 0.22, 0.3, URU_D, 0, 0, cz);
  box(g, 0.23, 0.25, 0.04, GOLD, 0, 0, cz - 0.17);
  box(g, 0.23, 0.25, 0.04, GOLD, 0, 0, cz + 0.17);
  box(g, 0.07, 0.27, 0.12, RUNE, 0, 0, cz);

  // Crescent blade: segments laid along a half-moon, widest at the middle, tapering to sharp tips
  const N = 11;
  for (let i = 0; i < N; i++) {
    const phi = (-76 + (152 * i) / (N - 1)) * Math.PI / 180;
    const c = Math.cos(phi), sn = Math.sin(phi);
    const W = 0.66 * Math.pow(Math.max(0, c), 1.5) + 0.06;
    const rin = 0.13;
    const d = rin + W / 2;
    const px = 0.1 + d * c, pz = cz + d * sn * 1.22;
    box(g, W, 0.065, 0.2, i % 2 ? URU : URU_L, px, 0, pz, 0, -phi * 0.9, 0);
    const dEdge = rin + W + 0.005;
    box(g, 0.04, 0.085, 0.23, EDGE, 0.1 + dEdge * c, 0, cz + dEdge * sn * 1.22, 0, -phi * 0.9, 0);
    if (i > 1 && i < N - 2 && i % 2 === 1) {
      const dr = rin + W * 0.42;
      box(g, W * 0.3, 0.075, 0.1, i === 5 ? VIOLET : RUNE, 0.1 + dr * c, 0, cz + dr * sn * 1.22, 0, -phi * 0.9, 0);
    }
  }
  // Counter-hammer
  box(g, 0.4, 0.34, 0.34, URU, -0.3, 0, cz);
  box(g, 0.42, 0.04, 0.36, GOLD, -0.3, 0.19, cz);
  box(g, 0.42, 0.04, 0.36, GOLD, -0.3, -0.19, cz);
  box(g, 0.06, 0.3, 0.3, URU_L, -0.52, 0, cz);
  box(g, 0.18, 0.06, 0.2, RUNE, -0.3, 0.2, cz);
  // Spiked cap
  box(g, 0.1, 0.1, 0.24, URU, 0, 0, cz + 0.3);
  box(g, 0.06, 0.06, 0.2, URU_L, 0, 0, cz + 0.5);
  box(g, 0.03, 0.03, 0.16, EDGE, 0, 0, cz + 0.66);
  return g;
}
