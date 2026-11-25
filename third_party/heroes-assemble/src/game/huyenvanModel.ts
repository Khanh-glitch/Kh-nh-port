import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface HuyenVanModel extends HeroModel {
  eyes: THREE.Mesh[];
  /** floating hair locks that drift on their own physics */
  locks: THREE.Group[];
  /** the three orbiting "tâm tinh" crystals */
  crystals: THREE.Mesh[];
  glow: THREE.Mesh[];
  cloak: THREE.Group;
}

/**
 * Huyền Vân — "Tâm Vực Chủ". A small, composed girl in a plum cloak with rose ribbons and a cream
 * collar. Floating hair locks, drifting ribbon tails and three tâm-tinh crystals that never stop
 * moving even when she does — the body is calm, everything around it is not.
 */
export function buildHuyenVan(): HuyenVanModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xf2cdb6), SKIN_D = toon(0xd9a98f);
  const HAIR = toon(0x2d1b45), HAIR_L = toon(0x4a2d6e);
  const CLOAK = toon(0x42245f), CLOAK_D = toon(0x2a1440), CLOAK_L = toon(0x5c3380);
  const CREAM = toon(0xf6e9f0), CREAM_D = toon(0xd9c4d4);
  const ROSE = toon(0xff62b8, 0x6a1a48, true);
  const SOCK = toon(0x1e1230), SLIP = toon(0x3a2250);
  const EYE = toon(0x8ffff0, 0x40c0b8, true);
  const glow: THREE.Mesh[] = [];
  const glowMesh = (m: THREE.Mesh) => { glow.push(m); return m; };

  // ---- hips: layered flared skirt ----
  box(J.hips, 0.34, 0.14, 0.24, CLOAK, 0, -0.02, 0);
  box(J.hips, 0.44, 0.12, 0.32, CLOAK_D, 0, -0.1, 0);
  box(J.hips, 0.52, 0.1, 0.4, CLOAK, 0, -0.19, 0);
  glowMesh(box(J.hips, 0.53, 0.03, 0.41, ROSE, 0, -0.25, 0));
  box(J.hips, 0.36, 0.05, 0.26, CREAM, 0, 0.06, 0);

  // ---- bodice ----
  box(J.spine, 0.3, 0.28, 0.2, CLOAK, 0, 0.12, 0);
  box(J.spine, 0.1, 0.26, 0.02, CREAM, 0, 0.12, 0.11);
  glowMesh(box(J.spine, 0.32, 0.04, 0.22, ROSE, 0, 0.0, 0));
  for (let i = 0; i < 3; i++) box(J.spine, 0.03, 0.03, 0.03, CREAM_D, 0, 0.06 + i * 0.07, 0.125);

  // ---- chest: collar, ribbon, capelet, hanging cloak ----
  box(J.chest, 0.38, 0.3, 0.24, CLOAK, 0, 0.15, 0);
  box(J.chest, 0.3, 0.1, 0.27, CREAM, 0, 0.32, 0);
  box(J.chest, 0.32, 0.03, 0.28, CREAM_D, 0, 0.27, 0);
  glowMesh(box(J.chest, 0.12, 0.08, 0.04, ROSE, 0, 0.24, 0.14));
  glowMesh(box(J.chest, 0.05, 0.14, 0.03, ROSE, 0.07, 0.15, 0.14, 0, 0, 0.2));
  glowMesh(box(J.chest, 0.05, 0.14, 0.03, ROSE, -0.07, 0.15, 0.14, 0, 0, -0.2));
  box(J.chest, 0.56, 0.1, 0.32, CLOAK_D, 0, 0.29, 0);
  glowMesh(box(J.chest, 0.57, 0.025, 0.33, ROSE, 0, 0.24, 0));
  const cloak = new THREE.Group(); cloak.position.set(0, 0.3, -0.14); J.chest.add(cloak);
  box(cloak, 0.46, 0.6, 0.05, CLOAK_D, 0, -0.3, 0);
  box(cloak, 0.46, 0.05, 0.06, CLOAK_L, 0, -0.04, 0.005);
  glowMesh(box(cloak, 0.46, 0.03, 0.06, ROSE, 0, -0.6, 0));
  box(cloak, 0.1, 0.5, 0.06, CLOAK_L, 0, -0.3, -0.005);

  // ---- head: big, calm; bob haircut with rose tips ----
  box(J.neck, 0.1, 0.1, 0.1, SKIN_D, 0, 0.02, 0);
  const H = J.head;
  H.scale.setScalar(1.14);
  box(H, 0.26, 0.26, 0.26, SKIN, 0, 0.14, 0);
  box(H, 0.35, 0.13, 0.35, HAIR, 0, 0.3, -0.01);
  box(H, 0.35, 0.3, 0.1, HAIR, 0, 0.15, -0.155);
  for (const sx of [1, -1]) {
    box(H, 0.06, 0.3, 0.32, HAIR, sx * 0.175, 0.16, -0.02);
    box(H, 0.06, 0.14, 0.1, HAIR_L, sx * 0.18, 0.04, 0.09);
    glowMesh(box(H, 0.065, 0.035, 0.11, ROSE, sx * 0.18, -0.02, 0.09));
    glowMesh(box(H, 0.07, 0.035, 0.11, ROSE, sx * 0.18, 0.0, -0.1));
  }
  box(H, 0.33, 0.07, 0.07, HAIR, 0, 0.26, 0.15);
  box(H, 0.1, 0.05, 0.05, HAIR_L, -0.08, 0.22, 0.165);
  box(H, 0.08, 0.05, 0.05, HAIR_L, 0.09, 0.22, 0.165);
  glowMesh(box(H, 0.35, 0.035, 0.1, ROSE, 0, 0.01, -0.155));
  const eyes: THREE.Mesh[] = [];
  for (const sx of [1, -1]) eyes.push(box(H, 0.065, 0.05, 0.03, EYE, sx * 0.07, 0.15, 0.135));
  glow.push(...eyes);
  box(H, 0.04, 0.012, 0.02, SKIN_D, 0, 0.07, 0.135);
  box(H, 0.05, 0.02, 0.02, toon(0xf09aa8), -0.1, 0.1, 0.135); box(H, 0.05, 0.02, 0.02, toon(0xf09aa8), 0.1, 0.1, 0.135);

  // hair locks that float
  const locks: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const l = new THREE.Group(); l.position.set(sx * 0.17, 0.32, 0.0); H.add(l);
    box(l, 0.05, 0.14, 0.05, HAIR_L, 0, 0.07, 0);
    box(l, 0.045, 0.12, 0.045, HAIR, 0, 0.19, 0.01);
    glowMesh(box(l, 0.04, 0.05, 0.04, ROSE, 0, 0.28, 0.02));
    locks.push(l);
  }
  // twin ribbon tails (animated by the base class)
  const tails: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group(); t.position.set(i ? 0.09 : -0.09, 0.22, -0.17); H.add(t);
    glowMesh(box(t, 0.05, 0.03, 0.5, ROSE, 0, 0, -0.25));
    box(t, 0.03, 0.02, 0.3, CREAM, 0, 0.01, -0.5);
    tails.push(t);
  }

  // ---- arms: wide plum sleeves, cream cuffs, small bare hands ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.15, 0.3, 0.15, CLOAK, 0, -0.14, 0);
    box(a, 0.16, 0.04, 0.16, CLOAK_L, 0, -0.01, 0);
    box(e, 0.17, 0.26, 0.17, CLOAK, 0, -0.12, 0);
    box(e, 0.2, 0.07, 0.2, CREAM, 0, -0.25, 0);
    glowMesh(box(e, 0.205, 0.02, 0.205, ROSE, 0, -0.205, 0));
    box(h, 0.1, 0.12, 0.09, SKIN, 0, -0.06, 0);
    box(h, 0.03, 0.06, 0.03, SKIN, sg * 0.045, -0.1, 0.04);
    for (let i = 0; i < 3; i++) box(h, 0.022, 0.07, 0.022, SKIN, -0.03 + i * 0.03, -0.14, 0.01);
  }

  // ---- legs: bare thighs, dark socks, soft slippers (they never touch the ground) ----
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.13, 0.44, 0.14, SKIN, 0, -0.22, 0);
    box(k, 0.125, 0.3, 0.13, SOCK, 0, -0.14, 0);
    box(k, 0.13, 0.12, 0.14, SKIN, 0, -0.01, 0);
    glowMesh(box(k, 0.135, 0.02, 0.145, ROSE, 0, -0.1, 0));
    box(f, 0.14, 0.09, 0.26, SLIP, 0, -0.05, 0.05);
    box(f, 0.145, 0.025, 0.16, CREAM, 0, -0.01, 0.07);
  }

  // ---- three orbiting crystals ("tâm tinh") ----
  const crystals: THREE.Mesh[] = [];
  const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa0dc).multiplyScalar(1.8), transparent: true, opacity: 0.95 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), cm);
    c.scale.set(0.8, 1.5, 0.8); c.userData.noGhost = true;
    rig.root.add(c); crystals.push(c);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.9, 2.2, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff62b8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.0;
  rig.root.add(aura);
  rig.root.scale.setScalar(0.9);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails, eyes, locks, crystals, glow, cloak };
}
