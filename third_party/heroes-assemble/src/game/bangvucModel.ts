import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface BangVucModel extends HeroModel {
  /** glowing frost veins (unique emissive material driven by the Cold gauge) */
  veins: THREE.Mesh[];
  /** translucent glacial plates on the left arm/shoulder (unique material, brightens when he freezes things) */
  crystal: THREE.Mesh[];
  coat: THREE.Group[];
  scarf: THREE.Group[];
  eyes: THREE.Mesh[];
}

/**
 * Shirase Fuyuhiko — "Băng Vực". An original design: a tall, lanky, unhurried man in a long midnight-navy
 * greatcoat lined with frost-white fur, a loose pale scarf, charcoal trousers and heavy boots. His left
 * shoulder and forearm have turned into living glacier — faceted crystal plates with veins of cold light.
 * Silhouette reads as long vertical lines; nothing about him is bulky.
 */
export function buildBangVuc(): BangVucModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xd4a986), SKIN_D = toon(0xb08867);
  const HAIR = toon(0xbfd8ee), HAIR_D = toon(0x8eaecb);
  const COAT = toon(0x1d2b48), COAT_D = toon(0x131d33), LINING = toon(0xe9f5ff), FUR = toon(0xf4faff);
  const SCARF = toon(0xcfe4f2), SCARF_D = toon(0xa9c7dc);
  const SHIRT = toon(0x3a4a66), PANTS = toon(0x2a2f3c), BOOT = toon(0x181b22), BELT = toon(0x5a6474);
  const VEIN = toon(0x8fe8ff, 0x3fc8ff, true);
  const CRYS = toon(0xa8e4ff, 0x2a7aa8, true), CRYS_D = toon(0x6fbfe8, 0x1a5a88, true);
  const EYE = toon(0xdff8ff, 0x7fe0ff, true);
  const veins: THREE.Mesh[] = [], crystal: THREE.Mesh[] = [];
  const V = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, VEIN, x, y, z, rx, ry, rz); veins.push(m); return m; };
  const C = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, dark = false) => { const m = box(p, w, h, d, dark ? CRYS_D : CRYS, x, y, z, rx, ry, rz); crystal.push(m); return m; };

  // ---- hips: belt, trousers, long coat skirt split into 4 swaying panels ----
  box(J.hips, 0.36, 0.2, 0.24, PANTS, 0, -0.02, 0);
  box(J.hips, 0.38, 0.06, 0.26, BELT, 0, 0.07, 0);
  const coat: THREE.Group[] = [];
  const panels: [number, number, number, number][] = [[0.13, 0.12, 0.14, 0.2], [-0.13, 0.12, 0.14, -0.2], [0.11, -0.13, 0.17, 0.12], [-0.11, -0.13, 0.17, -0.12]];
  panels.forEach(([x, z, w, rz], i) => {
    const c = new THREE.Group(); c.position.set(x, 0.06, z); J.hips.add(c);
    box(c, w, 0.86, 0.04, i < 2 ? COAT : COAT_D, 0, -0.43, 0, 0, 0, rz * 0.3);
    box(c, w, 0.86, 0.015, LINING, 0, -0.43, z > 0 ? -0.025 : 0.025, 0, 0, rz * 0.3);
    box(c, w + 0.01, 0.05, 0.05, FUR, 0, -0.85, 0);
    coat.push(c);
  });

  // ---- torso: lean, shirt under an open coat, frost vein over the heart ----
  box(J.spine, 0.32, 0.28, 0.2, SHIRT, 0, 0.12, 0);
  box(J.spine, 0.12, 0.28, 0.21, COAT, 0.14, 0.12, 0); box(J.spine, 0.12, 0.28, 0.21, COAT, -0.14, 0.12, 0);
  box(J.chest, 0.42, 0.38, 0.24, SHIRT, 0, 0.16, 0);
  box(J.chest, 0.14, 0.4, 0.26, COAT, 0.16, 0.16, 0); box(J.chest, 0.14, 0.4, 0.26, COAT, -0.16, 0.16, 0);
  box(J.chest, 0.42, 0.4, 0.06, COAT_D, 0, 0.16, -0.13);
  box(J.chest, 0.03, 0.36, 0.01, LINING, 0.09, 0.16, 0.131); box(J.chest, 0.03, 0.36, 0.01, LINING, -0.09, 0.16, 0.131);
  V(J.chest, 0.025, 0.14, 0.02, -0.05, 0.22, 0.125, 0, 0, 0.4); V(J.chest, 0.02, 0.1, 0.02, -0.09, 0.12, 0.125, 0, 0, -0.5);
  // fur collar (high, open in front)
  box(J.chest, 0.5, 0.12, 0.3, FUR, 0, 0.38, -0.02);
  box(J.chest, 0.1, 0.18, 0.26, FUR, 0.22, 0.4, 0.0, 0, 0, -0.2); box(J.chest, 0.1, 0.18, 0.26, FUR, -0.22, 0.4, 0.0, 0, 0, 0.2);
  // loose scarf: knot + two hanging tails that lag behind motion
  box(J.neck, 0.22, 0.09, 0.22, SCARF, 0, 0.0, 0.01);
  const scarf: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const s = new THREE.Group(); s.position.set(sx * 0.06, -0.02, 0.1); J.neck.add(s);
    box(s, 0.08, 0.36, 0.03, sx > 0 ? SCARF : SCARF_D, 0, -0.18, 0);
    box(s, 0.085, 0.04, 0.035, LINING, 0, -0.35, 0);
    scarf.push(s);
  }
  box(J.neck, 0.13, 0.1, 0.13, SKIN_D, 0, 0.05, 0);

  // ---- head: long face, calm half-lidded eyes, swept wavy silver-blue hair ----
  const H = J.head;
  box(H, 0.25, 0.3, 0.25, SKIN, 0, 0.15, 0);
  box(H, 0.2, 0.06, 0.05, SKIN_D, 0, 0.03, 0.12);
  const eyes: THREE.Mesh[] = [];
  for (const sx of [1, -1]) {
    eyes.push(box(H, 0.06, 0.018, 0.02, EYE, sx * 0.058, 0.165, 0.127));
    box(H, 0.075, 0.022, 0.025, HAIR_D, sx * 0.058, 0.185, 0.128); // heavy lids
  }
  box(H, 0.03, 0.05, 0.03, SKIN_D, 0, 0.12, 0.135);
  box(H, 0.07, 0.012, 0.015, SKIN_D, 0, 0.07, 0.13);
  box(H, 0.29, 0.1, 0.29, HAIR, 0, 0.32, -0.01);
  box(H, 0.28, 0.2, 0.08, HAIR, 0, 0.22, -0.13);
  for (let i = 0; i < 6; i++) {
    const x = -0.12 + i * 0.048;
    box(H, 0.06, 0.08 + (i % 3) * 0.03, 0.07, i % 2 ? HAIR : HAIR_D, x, 0.36 + (i % 2) * 0.03, 0.06 - (i % 3) * 0.04, -0.25, 0, (i - 2.5) * 0.18);
  }
  box(H, 0.07, 0.14, 0.06, HAIR, 0.11, 0.24, 0.09, 0.1, 0, -0.2); // wave over the brow
  box(H, 0.05, 0.16, 0.18, HAIR_D, 0.135, 0.2, -0.02); box(H, 0.05, 0.16, 0.18, HAIR_D, -0.135, 0.2, -0.02);

  // ---- arms: right is a long coat sleeve; left is glacier from shoulder to fingertips ----
  {
    const a = J.armR, e = J.elbowR, h = J.handR;
    box(a, 0.17, 0.34, 0.17, COAT, 0, -0.15, 0); box(a, 0.2, 0.1, 0.2, COAT_D, 0, -0.02, 0);
    box(e, 0.16, 0.3, 0.16, COAT, 0, -0.13, 0); box(e, 0.18, 0.05, 0.18, FUR, 0, -0.27, 0);
    box(h, 0.12, 0.14, 0.12, SKIN, 0, -0.07, 0); box(h, 0.12, 0.05, 0.05, SKIN_D, 0, -0.13, 0.03);
  }
  {
    const a = J.armL, e = J.elbowL, h = J.handL;
    box(a, 0.17, 0.32, 0.17, COAT, 0, -0.15, 0);
    C(a, 0.24, 0.14, 0.24, 0.02, -0.0, 0, 0.2, 0.3, 0.2); C(a, 0.14, 0.12, 0.14, 0.08, 0.08, -0.04, 0.6, 0.2, -0.4, true);
    C(a, 0.1, 0.16, 0.1, 0.03, 0.12, 0.06, -0.3, 0.5, 0.5);
    V(a, 0.02, 0.26, 0.02, 0.09, -0.14, 0.05);
    C(e, 0.17, 0.3, 0.17, 0, -0.13, 0, 0, 0.4, 0); C(e, 0.12, 0.18, 0.12, 0.06, -0.1, 0.06, 0.2, 0.7, 0.1, true);
    V(e, 0.02, 0.24, 0.02, 0.0, -0.13, 0.09); V(e, 0.18, 0.02, 0.18, 0, -0.06, 0);
    C(h, 0.13, 0.14, 0.13, 0, -0.07, 0, 0, 0.4, 0);
    for (let i = 0; i < 3; i++) C(h, 0.035, 0.09, 0.035, -0.04 + i * 0.04, -0.16, 0.04, 0.2, 0, (i - 1) * 0.15, true);
  }

  // ---- legs: long trousers, heavy boots with frost-rimmed soles ----
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.17, 0.44, 0.18, PANTS, 0, -0.21, 0);
    box(k, 0.15, 0.4, 0.16, PANTS, 0, -0.2, 0);
    box(k, 0.17, 0.14, 0.18, BOOT, 0, -0.36, 0);
    box(f, 0.17, 0.1, 0.3, BOOT, 0, -0.04, 0.05);
    V(f, 0.18, 0.02, 0.31, 0, -0.095, 0.05);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.95, 2.6, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.25;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.12);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], veins, crystal, coat, scarf, eyes };
}
