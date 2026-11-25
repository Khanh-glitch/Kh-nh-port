import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';

export interface ThorModel extends HeroModel {
  hammer: THREE.Group;
  hammerHead: THREE.Object3D;
  hammerBase: THREE.Object3D;
  cape: THREE.Group;
  beard: THREE.Group;
  strap: THREE.Group;
  eyeMat: THREE.MeshToonMaterial;
  glowMats: THREE.MeshToonMaterial[];
}

/** Build a standalone Mjölnir mesh for thrown spinning flight & return trajectory */
export function buildMjolnirMesh(): { group: THREE.Group; mat: THREE.MeshToonMaterial } {
  const g = new THREE.Group();
  const URU = toon(0x7c8a9e);
  const URU_D = toon(0x4c586b);
  const GOLD = toon(0xe6b84a, 0x3b2606);
  const LEATHER = toon(0x4a2c1a);
  const STORM = toon(0x4ce4ff, 0x38b6ff, true);
  STORM.emissiveIntensity = 2.8;

  // Thick leather-bound handle + pommel ring
  box(g, 0.055, 0.055, 0.46, LEATHER, 0, 0, 0.08);
  box(g, 0.07, 0.07, 0.06, GOLD, 0, 0, -0.15);
  box(g, 0.065, 0.065, 0.05, GOLD, 0, 0, 0.3);

  // Massive chamfered war-hammer head at Z = 0.44
  box(g, 0.32, 0.24, 0.26, URU, 0, 0, 0.44);
  box(g, 0.36, 0.2, 0.22, URU_D, 0, 0, 0.44);
  // Sloped striking faces on left & right of the hammer head
  box(g, 0.05, 0.22, 0.24, URU, 0.17, 0, 0.44);
  box(g, 0.05, 0.22, 0.24, URU, -0.17, 0, 0.44);
  // Gold Nordic trim & glowing storm-rune core on the hammer head
  box(g, 0.34, 0.04, 0.27, GOLD, 0, 0.11, 0.44);
  box(g, 0.34, 0.04, 0.27, GOLD, 0, -0.11, 0.44);
  box(g, 0.26, 0.14, 0.28, STORM, 0, 0, 0.44);
  box(g, 0.09, 0.09, 0.05, GOLD, 0, 0, 0.58);

  return { group: g, mat: STORM };
}

/**
 * Thor — Lôi Đế, Chiến Thần Sấm Sét.
 * Broad-shouldered, muscular thunder god with braided golden-copper hair & beard,
 * winged thunder-circlet, 4 storm-capacitor discs on his battle cuirass, crimson war-cape,
 * iron gauntlets Járngreipr, belt Megingjörđ, and the heavy war-hammer Mjölnir.
 */
export function buildThor(): ThorModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xe2a87c);
  const SKIN_D = toon(0xbe8258);
  const HAIR = toon(0xd89638);
  const HAIR_D = toon(0xa86e20);
  const STEEL = toon(0x283244);
  const STEEL_D = toon(0x181f2c);
  const URU = toon(0x7c8a9e);
  const URU_D = toon(0x4c586b);
  const CRIMSON = toon(0x9e1b24);
  const CRIMSON_D = toon(0x6e1018);
  const GOLD = toon(0xe6b84a, 0x3b2606);
  const LEATHER = toon(0x4a2c1a);
  const FUR = toon(0x362c28);

  const glowMats: THREE.MeshToonMaterial[] = [];
  const mkGlow = (col: number, em = col, intensity = 2.0) => {
    const m = toon(col, em, true);
    m.emissiveIntensity = intensity;
    glowMats.push(m);
    return m;
  };
  const STORM_BLUE = mkGlow(0x38b6ff, 0x38b6ff, 2.2);
  const STORM_GOLD = mkGlow(0xffe066, 0xffb830, 1.9);
  const eyeMat = toon(0x88ecff, 0x38b6ff, true);
  eyeMat.emissiveIntensity = 3.4;

  // ---- Broad Hips & Belt of Strength (Megingjörđ) ----
  box(J.hips, 0.36, 0.19, 0.26, STEEL_D, 0, 0, 0);
  box(J.hips, 0.39, 0.09, 0.28, GOLD, 0, 0.05, 0);
  box(J.hips, 0.13, 0.12, 0.05, STORM_BLUE, 0, 0.05, 0.14);
  // Battle kilt / tassets
  box(J.hips, 0.16, 0.32, 0.04, CRIMSON, 0, -0.18, 0.13);
  box(J.hips, 0.12, 0.28, 0.045, GOLD, 0, -0.18, 0.135);
  for (const s of [-1, 1]) {
    box(J.hips, 0.12, 0.26, 0.24, STEEL, s * 0.17, -0.14, 0);
    box(J.hips, 0.13, 0.04, 0.25, GOLD, s * 0.17, -0.25, 0);
  }

  // ---- Powerful Muscular Torso & Storm-Disc Battle Cuirass ----
  box(J.spine, 0.38, 0.27, 0.25, STEEL, 0, 0.12, 0);
  box(J.chest, 0.44, 0.36, 0.28, STEEL, 0, 0.17, 0);
  box(J.chest, 0.4, 0.3, 0.06, STEEL_D, 0, 0.17, 0.13);
  // 4 Iconic Asgardian Storm-Capacitor Discs on Chest
  for (const [dx, dy, r] of [
    [-0.11, 0.24, 0.085],
    [0.11, 0.24, 0.085],
    [-0.09, 0.1, 0.07],
    [0.09, 0.1, 0.07],
  ] as const) {
    box(J.chest, r, r, 0.05, GOLD, dx, dy, 0.155);
    box(J.chest, r * 0.65, r * 0.65, 0.06, STORM_BLUE, dx, dy, 0.16);
  }
  // Lightning conduit lines connecting the discs
  box(J.chest, 0.22, 0.025, 0.055, STORM_GOLD, 0, 0.24, 0.152);
  box(J.chest, 0.18, 0.025, 0.055, STORM_GOLD, 0, 0.1, 0.152);

  // Heavy Fur & Bronze-Steel Pauldrons
  box(J.chest, 0.56, 0.11, 0.32, FUR, 0, 0.32, -0.01);
  for (const s of [-1, 1]) {
    box(J.chest, 0.2, 0.16, 0.3, URU_D, s * 0.28, 0.29, 0, 0, 0, -s * 0.18);
    box(J.chest, 0.21, 0.04, 0.31, GOLD, s * 0.28, 0.35, 0, 0, 0, -s * 0.18);
    box(J.chest, 0.06, 0.11, 0.14, STORM_BLUE, s * 0.36, 0.29, 0.02);
  }

  // ---- Crimson War Cape ----
  const cape = new THREE.Group();
  cape.position.set(0, 0.31, -0.15);
  J.chest.add(cape);
  box(cape, 0.54, 0.74, 0.04, CRIMSON, 0, -0.37, 0);
  box(cape, 0.58, 0.5, 0.04, CRIMSON_D, 0, -0.84, -0.02, 0.06, 0, 0);
  box(cape, 0.6, 0.06, 0.045, GOLD, 0, -1.07, -0.03);

  // ---- Head, Crackling Eyes, Braided Copper Beard & Winged Circlet ----
  box(J.neck, 0.13, 0.1, 0.13, SKIN_D, 0, 0.03, 0);
  box(J.head, 0.23, 0.24, 0.23, SKIN, 0, 0.11, 0);
  // Blazing electric eyes
  box(J.head, 0.055, 0.032, 0.02, eyeMat, 0.058, 0.13, 0.112);
  box(J.head, 0.055, 0.032, 0.02, eyeMat, -0.058, 0.13, 0.112);
  // Fierce copper-gold brows
  box(J.head, 0.075, 0.024, 0.03, HAIR_D, 0.058, 0.165, 0.11, 0, 0, -0.16);
  box(J.head, 0.075, 0.024, 0.03, HAIR_D, -0.058, 0.165, 0.11, 0, 0, 0.16);
  // Flowing golden-copper mane & braided warrior beard
  box(J.head, 0.25, 0.12, 0.25, HAIR, 0, 0.21, -0.01);
  box(J.head, 0.26, 0.28, 0.13, HAIR_D, 0, 0.06, -0.09);
  const beard = new THREE.Group();
  beard.position.set(0, 0.03, 0.11);
  J.head.add(beard);
  box(beard, 0.19, 0.11, 0.08, HAIR, 0, -0.04, 0);
  box(beard, 0.15, 0.14, 0.075, HAIR_D, 0, -0.14, 0.01);
  box(beard, 0.11, 0.035, 0.08, GOLD, 0, -0.19, 0.015);
  box(beard, 0.09, 0.09, 0.065, HAIR, 0, -0.24, 0.015);

  // Winged Thunder War-Circlet
  box(J.head, 0.25, 0.055, 0.25, URU, 0, 0.22, 0);
  box(J.head, 0.07, 0.09, 0.035, GOLD, 0, 0.23, 0.122);
  box(J.head, 0.035, 0.06, 0.04, STORM_BLUE, 0, 0.23, 0.126);
  for (const s of [-1, 1]) {
    box(J.head, 0.035, 0.16, 0.13, URU, s * 0.135, 0.27, -0.01, -0.3, 0, -s * 0.15);
    box(J.head, 0.03, 0.14, 0.09, GOLD, s * 0.15, 0.33, -0.05, -0.4, 0, -s * 0.22);
  }

  // ---- Muscular Arms & Iron Gauntlets (Járngreipr) ----
  for (const [arm, elb, hand] of [
    [J.armL, J.elbowL, J.handL],
    [J.armR, J.elbowR, J.handR],
  ] as const) {
    // Bare muscular biceps with gold arm-rings
    box(arm, 0.15, 0.28, 0.15, SKIN, 0, -0.13, 0);
    box(arm, 0.16, 0.04, 0.16, GOLD, 0, -0.22, 0);
    // Heavy Járngreipr gauntlets with storm conduits
    box(elb, 0.14, 0.25, 0.14, URU_D, 0, -0.12, 0);
    box(elb, 0.15, 0.05, 0.15, GOLD, 0, -0.04, 0);
    box(elb, 0.15, 0.05, 0.15, GOLD, 0, -0.21, 0);
    box(elb, 0.04, 0.15, 0.15, STORM_BLUE, 0, -0.12, 0);
    box(hand, 0.105, 0.11, 0.105, URU, 0, -0.04, 0);
  }

  // ---- Powerful Legs & Storm Greaves ----
  for (const [th, kn, ft] of [
    [J.thighL, J.kneeL, J.footL],
    [J.thighR, J.kneeR, J.footR],
  ] as const) {
    box(th, 0.18, 0.42, 0.18, STEEL_D, 0, -0.2, 0);
    box(kn, 0.16, 0.4, 0.16, URU_D, 0, -0.2, 0);
    box(kn, 0.17, 0.09, 0.17, GOLD, 0, -0.03, 0.01);
    box(kn, 0.045, 0.24, 0.17, STORM_BLUE, 0, -0.18, 0.01);
    box(ft, 0.16, 0.1, 0.26, URU_D, 0, -0.04, 0.04);
    box(ft, 0.165, 0.045, 0.09, GOLD, 0, -0.04, 0.14);
  }

  // ---- Mjölnir — The Crusher of Nine Realms ----
  const hammer = new THREE.Group();
  rig.gripR.add(hammer);
  // Leather-wrapped handle & pommel strap
  box(hammer, 0.052, 0.052, 0.52, LEATHER, 0, 0, 0.14);
  for (let i = 0; i < 4; i++) {
    box(hammer, 0.058, 0.058, 0.025, GOLD, 0, 0, -0.04 + i * 0.11);
  }
  box(hammer, 0.072, 0.072, 0.06, GOLD, 0, 0, -0.12);
  box(hammer, 0.075, 0.075, 0.05, GOLD, 0, 0, 0.38);

  const strap = new THREE.Group();
  strap.position.set(0, 0, -0.15);
  hammer.add(strap);
  box(strap, 0.025, 0.08, 0.18, LEATHER, 0, -0.03, -0.09, 0.25, 0, 0);

  // Massive chamfered Uru Hammer Head at Z = 0.54
  const headMesh = box(hammer, 0.34, 0.25, 0.28, URU, 0, 0, 0.54);
  box(hammer, 0.38, 0.21, 0.23, URU_D, 0, 0, 0.54);
  box(hammer, 0.055, 0.23, 0.25, URU, 0.18, 0, 0.54);
  box(hammer, 0.055, 0.23, 0.25, URU, -0.18, 0, 0.54);
  // Golden knotwork rims & blazing storm-rune core
  box(hammer, 0.36, 0.04, 0.29, GOLD, 0, 0.115, 0.54);
  box(hammer, 0.36, 0.04, 0.29, GOLD, 0, -0.115, 0.54);
  box(hammer, 0.28, 0.14, 0.3, STORM_BLUE, 0, 0, 0.54);
  box(hammer, 0.12, 0.06, 0.31, STORM_GOLD, 0, 0, 0.54);
  box(hammer, 0.1, 0.1, 0.05, GOLD, 0, 0, 0.69);

  const hammerBase = new THREE.Object3D();
  hammerBase.position.set(0, 0, 0.22);
  hammer.add(hammerBase);
  const hammerHead = new THREE.Object3D();
  hammerHead.position.set(0, 0, 0.64);
  hammer.add(hammerHead);

  const mjolnirSword: Sword = {
    group: hammer,
    blade: headMesh,
    base: hammerBase,
    tip: hammerHead,
    name: 'Mjölnir',
    len: 0.72,
  };

  const spirit = new THREE.Group();
  spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 14, 12),
    new THREE.MeshBasicMaterial({
      color: 0x38b6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  aura.position.y = 1.18;
  rig.root.add(aura);

  return {
    rig,
    swords: [mjolnirSword],
    sheathAnchors: [],
    spirit,
    aura,
    tails: [cape, beard, strap],
    hammer,
    hammerHead,
    hammerBase,
    cape,
    beard,
    strap,
    eyeMat,
    glowMats,
  };
}
