import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface QuangTocModel extends HeroModel {
  /** gold geometric trim (unique emissive material — flares when he turns into light) */
  trim: THREE.Mesh[];
  /** the prism monocle (unique material, hue cycles) */
  lens: THREE.Mesh;
  coatTails: THREE.Group[];
  /** every toon material on the body, for the light-body transformation */
  bodyMats: THREE.MeshToonMaterial[];
}

/**
 * Senkō Akira — "Quang Tốc". An original design: lean and long-legged, pale-gold hair slicked back,
 * a single prism monocle that splits light into a rainbow, a white high-collared tailcoat with angular
 * glowing gold circuitry, a dark waistcoat, cream trousers and pointed shoes built for kicking.
 */
export function buildQuangToc(): QuangTocModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xeac7a3, 0, true), SKIN_D = toon(0xc9a27e, 0, true);
  const HAIR = toon(0xf2dc8c, 0, true), HAIR_D = toon(0xc9ac58, 0, true);
  const COAT = toon(0xf1eee6, 0, true), COAT_D = toon(0xcfc9bc, 0, true), VEST = toon(0x26242e, 0, true), SHIRT = toon(0xfaf6ea, 0, true);
  const PANTS = toon(0xddd5c2, 0, true), SHOE = toon(0x3a2a20, 0, true), TIE = toon(0x2a2236, 0, true);
  const GOLD = toon(0xffd23a, 0xc08a10, true);
  const LENS = toon(0xbff6ff, 0x7fdcff, true);
  const trim: THREE.Mesh[] = [];
  const T = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, GOLD, x, y, z, rx, ry, rz); trim.push(m); return m; };

  // ---- hips / coat tails ----
  box(J.hips, 0.34, 0.2, 0.22, PANTS, 0, -0.02, 0);
  box(J.hips, 0.36, 0.05, 0.24, VEST, 0, 0.07, 0);
  const coatTails: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const c = new THREE.Group(); c.position.set(sx * 0.09, 0.06, -0.12); J.hips.add(c);
    box(c, 0.15, 0.78, 0.035, COAT, 0, -0.39, 0, 0, 0, sx * 0.06);
    T(c, 0.02, 0.7, 0.04, sx * 0.07, -0.37, 0);
    T(c, 0.15, 0.025, 0.04, 0, -0.77, 0);
    T(c, 0.1, 0.02, 0.04, -sx * 0.02, -0.5, 0, 0, 0, sx * 0.7);
    coatTails.push(c);
  }
  for (const sx of [1, -1]) { box(J.hips, 0.1, 0.24, 0.03, COAT, sx * 0.15, -0.12, 0.12); T(J.hips, 0.015, 0.22, 0.035, sx * 0.1, -0.12, 0.12); }

  // ---- torso: waistcoat, white shirt, narrow tie, open tailcoat with angular gold circuitry ----
  box(J.spine, 0.3, 0.28, 0.19, VEST, 0, 0.12, 0);
  box(J.chest, 0.4, 0.38, 0.23, VEST, 0, 0.16, 0);
  box(J.chest, 0.12, 0.3, 0.01, SHIRT, 0, 0.22, 0.118); box(J.chest, 0.035, 0.26, 0.012, TIE, 0, 0.2, 0.124);
  for (const sx of [1, -1]) {
    box(J.chest, 0.13, 0.42, 0.25, COAT, sx * 0.16, 0.16, 0);
    box(J.spine, 0.11, 0.28, 0.2, COAT, sx * 0.14, 0.12, 0);
    T(J.chest, 0.02, 0.3, 0.02, sx * 0.105, 0.14, 0.128);
    T(J.chest, 0.07, 0.02, 0.02, sx * 0.14, 0.29, 0.128, 0, 0, sx * 0.6);
    T(J.chest, 0.02, 0.12, 0.02, sx * 0.2, 0.05, 0.128, 0, 0, sx * 0.4);
  }
  box(J.chest, 0.4, 0.4, 0.05, COAT_D, 0, 0.16, -0.125);
  T(J.chest, 0.3, 0.02, 0.02, 0, 0.26, -0.15); T(J.chest, 0.02, 0.2, 0.02, 0, 0.14, -0.15);
  // high stand collar
  box(J.chest, 0.44, 0.16, 0.06, COAT, 0, 0.42, -0.1);
  for (const sx of [1, -1]) { box(J.chest, 0.06, 0.18, 0.2, COAT, sx * 0.2, 0.42, 0.0, 0, sx * 0.25, 0); T(J.chest, 0.065, 0.02, 0.2, sx * 0.2, 0.51, 0.0, 0, sx * 0.25, 0); }
  box(J.neck, 0.12, 0.1, 0.12, SKIN_D, 0, 0.05, 0);

  // ---- head: narrow face, relaxed mouth, prism monocle, slicked-back hair ----
  const H = J.head;
  box(H, 0.24, 0.29, 0.25, SKIN, 0, 0.15, 0);
  box(H, 0.19, 0.06, 0.05, SKIN_D, 0, 0.03, 0.12);
  box(H, 0.05, 0.016, 0.02, toon(0x2a2030, 0, true), 0.058, 0.165, 0.127);
  box(H, 0.06, 0.012, 0.02, HAIR_D, 0.058, 0.188, 0.127);
  box(H, 0.06, 0.012, 0.02, HAIR_D, -0.058, 0.188, 0.127);
  const lens = box(H, 0.075, 0.075, 0.015, LENS, -0.058, 0.162, 0.132);
  T(H, 0.085, 0.012, 0.02, -0.058, 0.205, 0.132); T(H, 0.012, 0.085, 0.02, -0.1, 0.162, 0.132);
  T(H, 0.006, 0.12, 0.006, -0.1, 0.09, 0.13);
  box(H, 0.03, 0.05, 0.03, SKIN_D, 0, 0.12, 0.135);
  box(H, 0.08, 0.012, 0.015, SKIN_D, 0.01, 0.07, 0.13, 0, 0, -0.12);
  box(H, 0.27, 0.07, 0.29, HAIR, 0, 0.32, -0.02);
  box(H, 0.27, 0.22, 0.08, HAIR, 0, 0.21, -0.13);
  for (let i = 0; i < 5; i++) box(H, 0.05, 0.04, 0.3, i % 2 ? HAIR : HAIR_D, -0.1 + i * 0.05, 0.355, -0.04 - (i % 2) * 0.02, -0.15, 0, 0);
  box(H, 0.27, 0.06, 0.08, HAIR, 0, 0.32, 0.1, 0.2, 0, 0);
  box(H, 0.04, 0.12, 0.16, HAIR_D, 0.13, 0.22, -0.03); box(H, 0.04, 0.12, 0.16, HAIR_D, -0.13, 0.22, -0.03);

  // ---- arms: long sleeves, gold cuff circuitry, bare hands ----
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.16, 0.34, 0.16, COAT, 0, -0.15, 0); box(a, 0.19, 0.08, 0.19, COAT_D, 0, -0.01, 0);
    T(a, 0.02, 0.28, 0.02, 0, -0.15, 0.085);
    box(e, 0.15, 0.3, 0.15, COAT, 0, -0.13, 0); T(e, 0.17, 0.03, 0.17, 0, -0.25, 0); box(e, 0.15, 0.03, 0.15, SHIRT, 0, -0.285, 0);
    box(h, 0.11, 0.13, 0.11, SKIN, 0, -0.07, 0); box(h, 0.1, 0.05, 0.04, SKIN_D, 0, -0.13, 0.03);
  }

  // ---- legs: long, slim trousers with a gold seam; pointed shoes ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.16, 0.45, 0.17, PANTS, 0, -0.21, 0); T(t, 0.012, 0.42, 0.012, sg * 0.085, -0.21, 0);
    box(k, 0.14, 0.42, 0.15, PANTS, 0, -0.2, 0); T(k, 0.012, 0.4, 0.012, sg * 0.075, -0.2, 0);
    box(f, 0.13, 0.08, 0.32, SHOE, 0, -0.05, 0.07); box(f, 0.09, 0.06, 0.08, SHOE, 0, -0.06, 0.25);
    T(f, 0.14, 0.015, 0.33, 0, -0.092, 0.07);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.9, 2.6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.25;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.08);
  const bodyMats: THREE.MeshToonMaterial[] = [];
  const seen = new Set<THREE.Material>();
  rig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== aura) { const mt = m.material as THREE.MeshToonMaterial; if (!seen.has(mt) && mt.isMeshToonMaterial) { seen.add(mt); bodyMats.push(mt); } } });
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], coatTails, trim, lens, bodyMats };
}
