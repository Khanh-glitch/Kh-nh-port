import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';
import { ADD } from './fx';

export interface NarutoModel extends HeroModel {
  eyeMeshes: THREE.Mesh[];
  sagePigments: THREE.Mesh[];
  whiskerMeshes: THREE.Mesh[];
  jacketMeshes: THREE.Mesh[];
  kcmPlates: THREE.Mesh[];
  /** 6 articulated 2-segment Nine-Tails Chakra tails */
  chakraTails: THREE.Group[][];
  /** Floating Truth-Seeking Orbs (Gudōdama) behind the back in Kurama Mode */
  truthOrbs: THREE.Group;
  /** Palm mount anchors for live 3D Rasengan / Rasenshuriken */
  palmR: THREE.Group;
  palmL: THREE.Group;
}

function spike(
  parent: THREE.Object3D, r: number, h: number, mat: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0,
) {
  const g = new THREE.ConeGeometry(r, h, 4).toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cyl(
  parent: THREE.Object3D, r: number, h: number, mat: THREE.Material,
  x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0,
) {
  const g = new THREE.CylinderGeometry(r, r, h, 8).toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Builds Naruto Uzumaki's 3D Pixel Art model.
 * Supports dynamic state shifts between Base Shinobi, Toad Sage Mode (Tiên Nhân),
 * and Six Paths Kurama Chakra Mode (Cửu Vĩ KCM).
 */
export function buildNaruto(): NarutoModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xf2ba8c);
  const HAIR = toon(0xffcf26, 0x3a2800, true);
  const ORANGE = toon(0xf26419, 0x240a00, true);
  const ORANGE_D = toon(0xc94a0c, 0x1a0600, true);
  const BLACK = toon(0x1e2029);
  const NAVY = toon(0x1c2538);
  const METAL = toon(0xc8d2e0);
  const WHITE = toon(0xf2efe9);
  const RED_SCROLL = toon(0xc42838);
  const EYE_BLUE = toon(0x28a8ff, 0x083868, true);
  const SAGE_RED = toon(0xff4518, 0x801800, true);
  const WHISKER = toon(0x523422, 0x000000, true);
  const KCM_GOLD = ADD(0xff9a1f, 0.85, 2.5);

  const eyeMeshes: THREE.Mesh[] = [];
  const sagePigments: THREE.Mesh[] = [];
  const whiskerMeshes: THREE.Mesh[] = [];
  const jacketMeshes: THREE.Mesh[] = [];
  const kcmPlates: THREE.Mesh[] = [];

  // ---- Pelvis, Sage Scroll & Kurama Chakra Tails ----
  box(J.hips, 0.34, 0.2, 0.22, BLACK, 0, -0.02, 0);
  jacketMeshes.push(box(J.hips, 0.36, 0.08, 0.24, ORANGE, 0, 0.06, 0));

  // Giant Sage Mode Scroll strapped horizontally across the lower back
  cyl(J.hips, 0.085, 0.48, RED_SCROLL, 0, 0.06, -0.17, 0, 0, Math.PI / 2);
  cyl(J.hips, 0.09, 0.08, BLACK, 0.21, 0.06, -0.17, 0, 0, Math.PI / 2);
  cyl(J.hips, 0.09, 0.08, BLACK, -0.21, 0.06, -0.17, 0, 0, Math.PI / 2);
  cyl(J.hips, 0.045, 0.54, WHITE, 0, 0.06, -0.17, 0, 0, Math.PI / 2);

  // KCM Flowing Chakra Coat-tails (hidden until KCM)
  for (const sx of [-1, 1]) {
    const ct = box(J.hips, 0.16, 0.38, 0.04, KCM_GOLD, sx * 0.14, -0.22, -0.13, 0.25, 0, sx * 0.15);
    ct.visible = false;
    kcmPlates.push(ct);
  }

  // 6 Articulated Nine-Tails Chakra Tails (visible in Kurama Mode)
  const chakraTails: THREE.Group[][] = [];
  for (let i = 0; i < 6; i++) {
    const ang = ((i / 5) - 0.5) * 1.6;
    const seg1 = new THREE.Group();
    seg1.position.set(Math.sin(ang) * 0.16, -0.02, -0.15);
    J.hips.add(seg1);
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.52), KCM_GOLD);
    m1.position.set(0, 0, -0.26);
    seg1.add(m1);

    const seg2 = new THREE.Group();
    seg2.position.set(0, 0, -0.5);
    seg1.add(seg2);
    const m2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.62, 4), KCM_GOLD);
    m2.rotation.x = -Math.PI / 2;
    m2.position.set(0, 0, -0.31);
    seg2.add(m2);

    seg1.visible = false;
    chakraTails.push([seg1, seg2]);
  }

  // ---- Spine & Shinobi Jacket Torso ----
  jacketMeshes.push(box(J.spine, 0.32, 0.26, 0.21, ORANGE, 0, 0.12, 0));
  box(J.spine, 0.06, 0.26, 0.22, BLACK, 0, 0.12, 0.01); // Central zipper line

  // Chest: Orange lower, Black shoulder yoke, High Collar & Uzumaki Swirl Crest on back
  jacketMeshes.push(box(J.chest, 0.4, 0.22, 0.24, ORANGE, 0, 0.11, 0));
  box(J.chest, 0.42, 0.16, 0.25, BLACK, 0, 0.26, 0); // Black upper yoke
  box(J.chest, 0.07, 0.22, 0.25, BLACK, 0, 0.11, 0.01); // Zipper stripe
  // White collar rim & high neck guard
  box(J.chest, 0.28, 0.09, 0.24, BLACK, 0, 0.36, -0.01);
  box(J.chest, 0.26, 0.07, 0.22, WHITE, 0, 0.37, 0);
  // Red Uzumaki Swirl emblem on the back
  box(J.chest, 0.15, 0.15, 0.02, WHITE, 0, 0.2, -0.13, 0, 0, Math.PI / 4);
  box(J.chest, 0.1, 0.1, 0.025, RED_SCROLL, 0, 0.2, -0.135, 0, 0, Math.PI / 4);

  // KCM Six Paths Magatama Collar Overlay
  const kcmChest = box(J.chest, 0.44, 0.36, 0.27, KCM_GOLD, 0, 0.18, 0);
  kcmChest.visible = false;
  kcmPlates.push(kcmChest);

  // Floating Truth-Seeking Orbs (Gudōdama) halo behind back
  const truthOrbs = new THREE.Group();
  truthOrbs.position.set(0, 0.28, -0.34);
  truthOrbs.visible = false;
  J.chest.add(truthOrbs);
  const orbGeo = new THREE.IcosahedronGeometry(0.085, 1);
  const orbMat = new THREE.MeshToonMaterial({ color: 0x0a0812, emissive: 0x261200 });
  const orbHaloMat = ADD(0xff9a1f, 0.7, 2.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = 0.48;
    const og = new THREE.Group();
    og.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    og.add(new THREE.Mesh(orbGeo, orbMat));
    const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), orbHaloMat);
    og.add(halo);
    truthOrbs.add(og);
  }

  // ---- Head: Headband, Whiskers, Expressive Eyes & Spiky Golden Hair ----
  box(J.neck, 0.13, 0.1, 0.13, SKIN, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.24, 0.25, 0.24, SKIN, 0, 0.13, 0);

  // Eyes & Toad Sage Eye Pigmentation
  for (const sx of [-1, 1]) {
    const pg = box(H, 0.075, 0.048, 0.018, SAGE_RED, sx * 0.058, 0.145, 0.116);
    pg.visible = false;
    sagePigments.push(pg);
    box(H, 0.064, 0.038, 0.02, WHITE, sx * 0.058, 0.145, 0.118);
    const iris = box(H, 0.036, 0.034, 0.024, EYE_BLUE, sx * 0.056, 0.145, 0.121);
    eyeMeshes.push(iris);
    // Bold golden eyebrows
    box(H, 0.07, 0.018, 0.022, HAIR, sx * 0.058, 0.175, 0.122, 0, 0, -sx * 0.12);
    // 3 Iconic Cheek Whisker Marks on each side
    for (let w = 0; w < 3; w++) {
      const wm = box(H, 0.048, 0.01, 0.015, WHISKER, sx * 0.095, 0.075 + w * 0.022, 0.118, 0, sx * 0.25, -sx * 0.08);
      whiskerMeshes.push(wm);
    }
  }

  // Shinobi Forehead Protector (Đai Trán Làng Lá)
  box(H, 0.26, 0.065, 0.26, NAVY, 0, 0.22, 0);
  box(H, 0.15, 0.05, 0.02, METAL, 0, 0.22, 0.132);

  // Flowing Headband Cloth Tails at the back of the head
  const tails: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const t = new THREE.Group();
    t.position.set(sx * 0.05, 0.21, -0.13);
    H.add(t);
    box(t, 0.055, 0.03, 0.34, NAVY, 0, 0, -0.17);
    tails.push(t);
  }

  // Spiky Golden Hair Crown (14 angled 3D spikes)
  box(H, 0.26, 0.09, 0.26, HAIR, 0, 0.28, -0.01);
  const hairSpikes: [number, number, number, number, number, number, number, number][] = [
    [0.08, 0.22, 0, 0.39, 0.04, 0.25, 0, 0],
    [0.075, 0.21, 0.09, 0.37, 0.03, 0.2, 0, -0.45],
    [0.075, 0.21, -0.09, 0.37, 0.03, 0.2, 0, 0.45],
    [0.075, 0.2, 0.13, 0.31, -0.01, 0, 0, -0.85],
    [0.075, 0.2, -0.13, 0.31, -0.01, 0, 0, 0.85],
    [0.08, 0.22, 0, 0.38, -0.08, -0.45, 0, 0],
    [0.07, 0.19, 0.08, 0.34, -0.09, -0.4, 0, -0.4],
    [0.07, 0.19, -0.08, 0.34, -0.09, -0.4, 0, 0.4],
    [0.06, 0.16, 0.13, 0.22, 0.05, 0.1, 0, -1.1],
    [0.06, 0.16, -0.13, 0.22, 0.05, 0.1, 0, 1.1],
    [0.05, 0.12, 0.05, 0.25, 0.13, 0.65, 0, -0.2],
    [0.05, 0.12, -0.05, 0.25, 0.13, 0.65, 0, 0.2],
  ];
  for (const [r, h, x, y, z, rx, ry, rz] of hairSpikes) {
    spike(H, r, h, HAIR, x, y, z, rx, ry, rz);
  }

  // ---- Arms, Sleeves & Palm Rasengan Mounts ----
  const palmR = new THREE.Group();
  const palmL = new THREE.Group();
  const swords: Sword[] = [];
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;

    box(a, 0.16, 0.28, 0.16, BLACK, 0, -0.14, 0);
    jacketMeshes.push(box(e, 0.15, 0.24, 0.15, ORANGE, 0, -0.12, 0));
    box(e, 0.155, 0.05, 0.155, BLACK, 0, -0.24, 0);
    box(h, 0.1, 0.11, 0.1, SKIN, 0, -0.05, 0);

    const pm = s === 'L' ? palmL : palmR;
    pm.position.set(0, -0.16, 0.05);
    h.add(pm);

    // Trail emitters on hands so Naruto's Taijutsu & Chakra Claws leave crisp trails
    const base = new THREE.Object3D();
    base.position.set(0, -0.02, 0);
    h.add(base);
    const tip = new THREE.Object3D();
    tip.position.set(0, -0.22, 0.06);
    h.add(tip);
    swords.push({ group: new THREE.Group(), blade: new THREE.Mesh(), base, tip, name: 'hand_' + s, len: 0.4 });
  }

  // ---- Legs, Kunai Holster & Shinobi Sandals ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;

    jacketMeshes.push(box(t, 0.18, 0.42, 0.19, ORANGE_D, sg * 0.01, -0.21, 0));
    if (s === 'R') {
      // Right thigh bandage & Kunai pouch
      box(t, 0.19, 0.09, 0.2, WHITE, -0.01, -0.22, 0);
      box(t, 0.06, 0.12, 0.1, BLACK, -0.11, -0.22, 0);
    }
    jacketMeshes.push(box(k, 0.15, 0.24, 0.16, ORANGE_D, 0, -0.12, 0));
    box(k, 0.13, 0.16, 0.13, WHITE, 0, -0.31, 0); // Shin bandage wrap
    box(f, 0.14, 0.08, 0.25, NAVY, 0, -0.04, 0.04); // Shinobi sandal
    box(f, 0.12, 0.04, 0.06, SKIN, 0, -0.05, 0.15); // Toes
  }

  const spirit = new THREE.Group();
  spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.82, 2.3, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  aura.position.y = 1.05;
  rig.root.add(aura);

  return {
    rig,
    swords,
    sheathAnchors: [],
    spirit,
    aura,
    tails,
    eyeMeshes,
    sagePigments,
    whiskerMeshes,
    jacketMeshes,
    kcmPlates,
    chakraTails,
    truthOrbs,
    palmR,
    palmL,
  };
}
