import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface CuongNhamModel extends HeroModel {
  /** glowing fissure meshes (unique emissive material, driven by heat) */
  lava: THREE.Mesh[];
  /** obsidian plates (unique material — they melt toward orange when the body goes molten) */
  crust: THREE.Mesh[];
  eyes: THREE.Mesh[];
  coat: THREE.Group[];
  fistR: THREE.Mesh; fistL: THREE.Mesh;
  hairTips: THREE.Mesh[];
}

/**
 * Cương Nham — "Hỏa Nham Tướng Quân". A mountain of a man: scorched skin split by glowing fissures,
 * obsidian pauldrons and gauntlets, a long ash-grey mantle with ember hem. Everything about the
 * silhouette is wide and low; the arms are built to be scaled up when he commits to a blow.
 */
export function buildCuongNham(): CuongNhamModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xb8754f), SKIN_D = toon(0x8f5638);
  const CRUST = toon(0x2a1f23, 0x000000, true), CRUST_L = toon(0x453439, 0x000000, true);
  const BLACK = toon(0x140e10);
  const LAVA = toon(0xff6a1a, 0xff4a08, true);
  const HOT = toon(0xffd060, 0xffa020, true);
  const COAT = toon(0x4a1216), COAT_D = toon(0x30090d), TRIM = toon(0xd05a1a, 0x802a08, true);
  const BELT = toon(0x7a5a2a);
  const HAIR = toon(0x16100f);
  const lava: THREE.Mesh[] = [], crust: THREE.Mesh[] = [];
  const L = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, LAVA, x, y, z, rx, ry, rz); lava.push(m); return m; };
  const C = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, CRUST, x, y, z, rx, ry, rz); crust.push(m); return m; };
  const CL = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, CRUST_L, x, y, z, rx, ry, rz); crust.push(m); return m; };

  // ---- hips & belt ----
  box(J.hips, 0.46, 0.24, 0.3, BLACK, 0, -0.02, 0);
  box(J.hips, 0.5, 0.1, 0.33, BELT, 0, 0.08, 0);
  L(J.hips, 0.14, 0.12, 0.05, 0, 0.08, 0.17);
  box(J.hips, 0.2, 0.26, 0.04, COAT, 0.14, -0.2, 0.16);
  box(J.hips, 0.2, 0.26, 0.04, COAT, -0.14, -0.2, 0.16);
  const coat: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const c = new THREE.Group(); c.position.set(sx * 0.14, 0.04, -0.16); J.hips.add(c);
    box(c, 0.22, 0.6, 0.05, COAT_D, 0, -0.3, 0);
    box(c, 0.22, 0.04, 0.055, TRIM, 0, -0.6, 0);
    box(c, 0.05, 0.5, 0.055, COAT, sx * 0.07, -0.3, 0);
    coat.push(c);
  }

  // ---- abdomen: cracked plates over scorched skin ----
  box(J.spine, 0.4, 0.3, 0.24, SKIN_D, 0, 0.12, 0);
  for (let i = 0; i < 3; i++) C(J.spine, 0.34 - i * 0.02, 0.07, 0.26, 0, 0.03 + i * 0.09, 0.0);
  L(J.spine, 0.03, 0.26, 0.03, 0.07, 0.12, 0.135, 0, 0, 0.25);
  L(J.spine, 0.03, 0.22, 0.03, -0.09, 0.12, 0.135, 0, 0, -0.2);

  // ---- chest: huge, bare, split by magma seams; obsidian pauldrons with horns ----
  box(J.chest, 0.62, 0.42, 0.34, SKIN, 0, 0.17, 0);
  C(J.chest, 0.26, 0.2, 0.08, 0.15, 0.2, 0.17); C(J.chest, 0.26, 0.2, 0.08, -0.15, 0.2, 0.17);
  L(J.chest, 0.03, 0.34, 0.03, 0, 0.16, 0.2);
  L(J.chest, 0.03, 0.2, 0.03, 0.26, 0.2, 0.2, 0, 0, 0.5);
  L(J.chest, 0.03, 0.2, 0.03, -0.26, 0.2, 0.2, 0, 0, -0.5);
  box(J.chest, 0.66, 0.2, 0.38, COAT_D, 0, 0.36, -0.02);
  box(J.chest, 0.5, 0.5, 0.06, COAT, 0, 0.1, -0.2);
  for (const sx of [1, -1]) {
    CL(J.chest, 0.34, 0.2, 0.4, sx * 0.4, 0.36, 0, 0, 0, sx * 0.3);
    C(J.chest, 0.3, 0.1, 0.36, sx * 0.4, 0.26, 0, 0, 0, sx * 0.3);
    C(J.chest, 0.08, 0.26, 0.08, sx * 0.5, 0.52, 0, 0, 0, sx * 0.4);
    L(J.chest, 0.3, 0.025, 0.2, sx * 0.4, 0.468, 0.0, 0, 0, sx * 0.3);
  }
  box(J.neck, 0.2, 0.12, 0.2, SKIN_D, 0, 0.03, 0);

  // ---- head: heavy brow, scar fissure, ember-tipped swept hair ----
  const H = J.head;
  box(H, 0.3, 0.3, 0.28, SKIN, 0, 0.15, 0);
  box(H, 0.32, 0.1, 0.12, SKIN_D, 0, 0.2, 0.14);      // brow
  box(H, 0.26, 0.09, 0.05, SKIN_D, 0, 0.04, 0.14);    // jaw
  const eyes: THREE.Mesh[] = [];
  for (const sx of [1, -1]) eyes.push(box(H, 0.07, 0.03, 0.03, HOT, sx * 0.07, 0.15, 0.145, 0, 0, sx * 0.18));
  box(H, 0.04, 0.05, 0.03, SKIN_D, 0, 0.11, 0.15);
  box(H, 0.1, 0.014, 0.02, BLACK, 0, 0.07, 0.15);
  L(H, 0.02, 0.14, 0.02, 0.1, 0.1, 0.152, 0, 0, 0.2);  // scar fissure
  box(H, 0.34, 0.1, 0.3, HAIR, 0, 0.33, 0);
  box(H, 0.3, 0.12, 0.1, HAIR, 0, 0.29, -0.14);
  const hairTips: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    box(H, 0.06, 0.12 + (i % 2) * 0.05, 0.08, HAIR, -0.12 + i * 0.06, 0.4, 0.02 - (i % 2) * 0.04, -0.3, 0, (i - 2) * 0.12);
    hairTips.push(L(H, 0.04, 0.05, 0.05, -0.12 + i * 0.06, 0.47 + (i % 2) * 0.03, 0.0 - (i % 2) * 0.05, -0.3, 0, (i - 2) * 0.12));
  }

  // ---- arms: thick, plated, seamed — hands are boulders ----
  let fistR!: THREE.Mesh, fistL!: THREE.Mesh;
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.28, 0.36, 0.28, SKIN, 0, -0.16, 0);
    C(a, 0.3, 0.1, 0.3, 0, -0.04, 0);
    L(a, 0.03, 0.22, 0.03, sg * 0.15, -0.16, 0.04, 0, 0, 0.1);
    box(e, 0.27, 0.3, 0.27, SKIN_D, 0, -0.14, 0);
    CL(e, 0.31, 0.2, 0.31, 0, -0.2, 0);
    L(e, 0.03, 0.18, 0.03, 0, -0.12, 0.145);
    L(e, 0.32, 0.025, 0.32, 0, -0.1, 0);
    const f = C(h, 0.26, 0.22, 0.24, 0, -0.09, 0);
    for (let i = 0; i < 4; i++) L(h, 0.04, 0.035, 0.04, -0.075 + i * 0.05, -0.12, 0.13);
    if (s === 'R') fistR = f; else fistL = f;
  }

  // ---- legs: thick, obsidian greaves, lava soles ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.28, 0.46, 0.3, BLACK, sg * 0.01, -0.22, 0);
    CL(t, 0.1, 0.34, 0.32, sg * 0.14, -0.2, 0);
    C(k, 0.32, 0.14, 0.32, 0, -0.01, 0.01);
    box(k, 0.26, 0.34, 0.27, BLACK, 0, -0.2, 0);
    C(k, 0.3, 0.1, 0.3, 0, -0.34, 0);
    L(k, 0.025, 0.2, 0.025, 0, -0.18, 0.14);
    C(f, 0.28, 0.12, 0.36, 0, -0.05, 0.05);
    L(f, 0.26, 0.025, 0.36, 0, -0.1, 0.05);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.0, 2.6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.2;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.22);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], lava, crust, eyes, coat, fistR, fistL, hairTips };
}
