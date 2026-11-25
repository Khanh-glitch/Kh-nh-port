import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel, type Sword } from './models';

export interface RavenModel {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  tail: THREE.Group;
  glowMat: THREE.MeshToonMaterial;
}

export interface OdinModel extends HeroModel {
  spear: Sword;
  spearRings: THREE.Group;
  runeHalo: THREE.Group;
  beard: THREE.Group;
  cape: THREE.Group;
  eyeMat: THREE.MeshToonMaterial;
  glowMats: THREE.MeshToonMaterial[];
  bladeTip: THREE.Object3D;
}

/**
 * Builds an articulated 3D Voxel Raven for Huginn (cyan wisdom) and Muninn (gold memory).
 */
export function buildRaven(isMuninn = false): RavenModel {
  const group = new THREE.Group();
  const FEATHER = toon(0x111624);
  const FEATHER_L = toon(0x202a42);
  const BEAK = toon(0x3a3d4a);
  const GOLD = toon(0xe6b448);
  const GLOW = isMuninn
    ? toon(0xffd86b, 0xffaa28, true)
    : toon(0x5fd4ff, 0x24a8ff, true);

  const body = new THREE.Group();
  group.add(body);
  box(body, 0.22, 0.18, 0.42, FEATHER, 0, 0, 0);
  box(body, 0.18, 0.14, 0.24, FEATHER_L, 0, 0.04, 0.1);
  // Rune crest on the raven's back
  box(body, 0.08, 0.03, 0.2, GLOW, 0, 0.1, -0.02);
  box(body, 0.14, 0.03, 0.04, GOLD, 0, 0.09, 0.12);

  const head = new THREE.Group();
  head.position.set(0, 0.06, 0.24);
  body.add(head);
  box(head, 0.15, 0.14, 0.16, FEATHER, 0, 0, 0);
  box(head, 0.07, 0.06, 0.16, BEAK, 0, -0.01, 0.14);
  box(head, 0.05, 0.04, 0.06, BEAK, 0, -0.03, 0.23, 0.35, 0, 0);
  // Glowing prophetic eyes
  box(head, 0.035, 0.035, 0.04, GLOW, -0.065, 0.02, 0.05);
  box(head, 0.035, 0.035, 0.04, GLOW, 0.065, 0.02, 0.05);
  box(head, 0.04, 0.025, 0.05, GLOW, 0, 0.075, 0.03); // third-eye rune mark

  const wingL = new THREE.Group();
  wingL.position.set(0.1, 0.04, 0.04);
  body.add(wingL);
  box(wingL, 0.38, 0.035, 0.24, FEATHER, 0.19, 0, 0, 0, -0.08, 0);
  box(wingL, 0.32, 0.03, 0.18, FEATHER_L, 0.46, 0, -0.04, 0, -0.22, 0);
  box(wingL, 0.28, 0.025, 0.04, GLOW, 0.32, 0.01, -0.09, 0, -0.15, 0);

  const wingR = new THREE.Group();
  wingR.position.set(-0.1, 0.04, 0.04);
  body.add(wingR);
  box(wingR, 0.38, 0.035, 0.24, FEATHER, -0.19, 0, 0, 0, 0.08, 0);
  box(wingR, 0.32, 0.03, 0.18, FEATHER_L, -0.46, 0, -0.04, 0, 0.22, 0);
  box(wingR, 0.28, 0.025, 0.04, GLOW, -0.32, 0.01, -0.09, 0, 0.15, 0);

  const tail = new THREE.Group();
  tail.position.set(0, 0, -0.22);
  body.add(tail);
  box(tail, 0.18, 0.03, 0.26, FEATHER, 0, 0, -0.12);
  box(tail, 0.24, 0.025, 0.14, FEATHER_L, 0, 0, -0.2, 0, 0, 0);
  box(tail, 0.12, 0.025, 0.04, GLOW, 0, 0.01, -0.24);

  group.userData.noGhost = true;
  return { group, body, head, wingL, wingR, tail, glowMat: GLOW };
}

/**
 * Standalone projectile / phantom Gungnir spear mesh for thrown & Ultimate multi-directional lances.
 */
export function buildThrownGungnir(phantom = false): THREE.Group {
  const w = new THREE.Group();
  const ASH = phantom ? toon(0x286898, 0x184878, true) : toon(0x261d18);
  const GOLD = toon(0xe8b84b, phantom ? 0x604810 : 0x201400, true);
  const CYAN = toon(0x5fd4ff, 0x38b8ff, true);
  const CORE = toon(0xffffff, 0x9fe8ff, true);

  box(w, 0.055, 0.055, 2.8, ASH, 0, 0, 0.4);
  for (let i = 0; i < 5; i++) {
    box(w, 0.072, 0.072, 0.05, GOLD, 0, 0, -0.8 + i * 0.52);
  }
  box(w, 0.04, 0.04, 2.4, CYAN, 0, 0, 0.5);
  box(w, 0.28, 0.06, 0.1, GOLD, 0, 0, 1.82);
  box(w, 0.07, 0.16, 0.78, CORE, 0, 0, 2.25);
  box(w, 0.04, 0.1, 0.45, CYAN, 0, 0, 2.75);
  w.userData.noGhost = true;
  return w;
}

/**
 * Odin — Allfather · Thần Vương Tiên Tri.
 * Aged, majestic sovereign of wisdom and fate: one glowing Eye of Mimir, a dark runic eyepatch,
 * long braided silver-white beard, winged Sovereign Crown, raven-mantle pauldrons, a floating
 * geometric Yggdrasil Rune Halo behind his shoulders, and the divine spear Gungnir.
 */
export function buildOdin(): OdinModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xdcb08e), SKIN_D = toon(0xb88b6a);
  const SILVER = toon(0xdce4f2), SILVER_D = toon(0xa6b2c8);
  const ROYAL = toon(0x16243d), ROYAL_L = toon(0x23385e), ROYAL_D = toon(0x0c1322);
  const RAVEN = toon(0x121724), RAVEN_L = toon(0x232c42);
  const GOLD = toon(0xe8b84b), GOLD_L = toon(0xffdf7c), GOLD_D = toon(0xa67c22);
  const STEEL = toon(0x7888a4), STEEL_L = toon(0xc4d4ec);
  const EYE = toon(0x62deff, 0x2cb8ff, true);
  const GLOW_CYAN = toon(0x5fd4ff, 0x24a8ff, true);
  const GLOW_GOLD = toon(0xffdc73, 0xffaa22, true);

  // Hips & Royal Runic Kilt
  box(J.hips, 0.46, 0.2, 0.28, ROYAL_D, 0, -0.02, 0);
  box(J.hips, 0.5, 0.09, 0.31, GOLD, 0, 0.07, 0);
  box(J.hips, 0.13, 0.14, 0.05, GOLD_L, 0, 0.06, 0.165);
  box(J.hips, 0.07, 0.07, 0.055, GLOW_CYAN, 0, 0.06, 0.175);
  // Hanging rune-inscribed tassets
  for (let i = -2; i <= 2; i++) {
    const col = i === 0 ? ROYAL_L : ROYAL;
    box(J.hips, 0.085, 0.38, 0.04, col, i * 0.095, -0.22, 0.155, -0.08, 0, 0);
    box(J.hips, 0.088, 0.035, 0.045, GOLD, i * 0.095, -0.4, 0.16, -0.08, 0, 0);
    if (Math.abs(i) <= 1) {
      box(J.hips, 0.03, 0.18, 0.045, GLOW_CYAN, i * 0.095, -0.22, 0.16, -0.08, 0, 0);
    }
  }
  box(J.hips, 0.48, 0.44, 0.045, ROYAL_D, 0, -0.24, -0.155, 0.08, 0, 0);

  // Spine & Sovereign Chest Cuirass with Valknut / Yggdrasil Rune Inlay
  box(J.spine, 0.46, 0.28, 0.28, ROYAL, 0, 0.12, 0);
  box(J.spine, 0.49, 0.04, 0.29, GOLD, 0, 0.02, 0);
  box(J.chest, 0.66, 0.44, 0.34, ROYAL, 0, 0.17, 0);
  box(J.chest, 0.69, 0.05, 0.36, GOLD, 0, 0.01, 0);
  box(J.chest, 0.69, 0.05, 0.36, GOLD, 0, 0.35, 0);
  // Yggdrasil golden ribs & glowing Valknut core on chest
  box(J.chest, 0.18, 0.22, 0.035, GOLD, 0, 0.2, 0.175);
  box(J.chest, 0.1, 0.1, 0.045, GLOW_CYAN, 0, 0.22, 0.185, 0, 0, Math.PI / 4);
  box(J.chest, 0.08, 0.08, 0.042, GLOW_GOLD, 0, 0.14, 0.185, 0, 0, Math.PI / 4);
  for (const s of [-1, 1]) {
    box(J.chest, 0.05, 0.32, 0.03, GOLD_D, s * 0.18, 0.19, 0.172, 0, 0, -s * 0.12);
    box(J.chest, 0.025, 0.24, 0.035, GLOW_CYAN, s * 0.26, 0.19, 0.172, 0, 0, -s * 0.15);
  }

  // Raven-Mantle Pauldrons on both shoulders
  for (const s of [-1, 1]) {
    box(J.chest, 0.28, 0.16, 0.34, RAVEN, s * 0.42, 0.37, 0, 0, 0, -s * 0.24);
    box(J.chest, 0.3, 0.04, 0.36, GOLD, s * 0.43, 0.45, 0, 0, 0, -s * 0.24);
    // Feathered shoulder ridges + golden raven brooch
    for (let f = 0; f < 3; f++) {
      box(J.chest, 0.08, 0.06, 0.32, RAVEN_L, s * (0.36 + f * 0.07), 0.46 - f * 0.02, -0.02, 0, 0, -s * 0.35);
    }
    box(J.chest, 0.11, 0.11, 0.05, GOLD_L, s * 0.32, 0.34, 0.18);
    box(J.chest, 0.05, 0.05, 0.055, GLOW_GOLD, s * 0.32, 0.34, 0.19);
  }

  // Royal Cloak of the Nine Realms
  const cape = new THREE.Group();
  cape.position.set(0, 0.38, -0.18);
  J.chest.add(cape);
  box(cape, 0.74, 0.88, 0.045, ROYAL_D, 0, -0.44, -0.02, 0.09, 0, 0);
  box(cape, 0.64, 0.52, 0.045, RAVEN, 0, -1.06, -0.06, 0.15, 0, 0);
  box(cape, 0.76, 0.06, 0.055, GOLD, 0, -0.02, -0.01);
  box(cape, 0.12, 1.18, 0.05, GLOW_CYAN, 0, -0.58, -0.025, 0.1, 0, 0);
  for (let i = -2; i <= 2; i++) {
    box(cape, 0.08, 0.18, 0.045, GOLD_D, i * 0.13, -1.32, -0.09, 0.18, 0, 0);
  }

  // Floating Geometric Yggdrasil Rune Halo behind shoulders
  const runeHalo = new THREE.Group();
  runeHalo.position.set(0, 0.48, -0.28);
  J.chest.add(runeHalo);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = 0.56;
    const node = new THREE.Group();
    node.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    node.rotation.z = a;
    runeHalo.add(node);
    box(node, 0.06, 0.18, 0.03, GOLD, 0, 0, 0);
    box(node, 0.035, 0.12, 0.038, i % 2 ? GLOW_CYAN : GLOW_GOLD, 0, 0, 0);
  }

  // Neck, Aged Regal Head, Braided Silver Beard, Eyepatch & Eye of Mimir
  box(J.neck, 0.18, 0.13, 0.18, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.28, 0.3, 0.28, SKIN, 0, 0.16, 0);
  // Silver hair & side locks
  box(H, 0.31, 0.12, 0.31, SILVER, 0, 0.32, -0.01);
  box(H, 0.31, 0.34, 0.1, SILVER_D, 0, 0.15, -0.15);
  box(H, 0.06, 0.26, 0.08, SILVER, -0.145, 0.1, 0.06);
  box(H, 0.06, 0.26, 0.08, SILVER, 0.145, 0.1, 0.06);

  // Left Eye: Dark Asgardian Runic Eyepatch + diagonal strap
  box(H, 0.095, 0.075, 0.035, RAVEN, 0.072, 0.2, 0.142);
  box(H, 0.105, 0.02, 0.038, GOLD, 0.072, 0.2, 0.145, 0, 0, 0.22);
  box(H, 0.29, 0.025, 0.29, RAVEN, 0, 0.22, 0, 0, 0, 0.18);
  // Right Eye: Blazing Con Mắt Tiên Tri (Eye of Mimir)
  box(H, 0.085, 0.045, 0.035, EYE, -0.072, 0.2, 0.145);
  box(H, 0.035, 0.065, 0.04, GLOW_GOLD, -0.072, 0.2, 0.148);
  // Furrowed silver brows
  box(H, 0.1, 0.032, 0.035, SILVER, -0.075, 0.245, 0.148, 0, 0, -0.18);
  box(H, 0.1, 0.032, 0.035, SILVER_D, 0.075, 0.245, 0.148, 0, 0, 0.18);

  // Long Braided Silver-White Beard
  const beard = new THREE.Group();
  beard.position.set(0, 0.08, 0.13);
  H.add(beard);
  box(beard, 0.24, 0.14, 0.1, SILVER, 0, -0.04, 0);
  box(beard, 0.18, 0.22, 0.09, SILVER_D, 0, -0.19, 0.01);
  box(beard, 0.12, 0.04, 0.095, GOLD, 0, -0.28, 0.01);
  // Twin braided beard tails
  for (const s of [-1, 1]) {
    box(beard, 0.065, 0.22, 0.065, SILVER, s * 0.045, -0.39, 0.015, 0, 0, s * 0.06);
    box(beard, 0.07, 0.035, 0.07, GOLD_L, s * 0.05, -0.48, 0.015);
  }

  // Winged Sovereign Crown of the Nine Realms
  box(H, 0.33, 0.065, 0.33, GOLD, 0, 0.31, 0);
  box(H, 0.12, 0.18, 0.08, GOLD_L, 0, 0.41, 0.14);
  box(H, 0.055, 0.09, 0.05, GLOW_CYAN, 0, 0.42, 0.175);
  for (const s of [-1, 1]) {
    box(H, 0.05, 0.26, 0.12, GOLD, s * 0.175, 0.44, -0.02, -0.18, 0, -s * 0.18);
    box(H, 0.04, 0.22, 0.09, GOLD_L, s * 0.21, 0.58, -0.08, -0.35, 0, -s * 0.25);
    box(H, 0.03, 0.14, 0.05, GLOW_CYAN, s * 0.22, 0.62, -0.1, -0.35, 0, -s * 0.25);
  }

  // Arms & Runic Vambraces
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.22, 0.28, 0.22, ROYAL_L, 0, -0.14, 0);
    box(e, 0.16, 0.09, 0.16, GOLD, 0, -0.02, 0);
    box(e, 0.21, 0.26, 0.21, RAVEN, 0, -0.16, 0);
    box(e, 0.04, 0.18, 0.22, GLOW_CYAN, 0, -0.16, 0);
    box(e, 0.22, 0.04, 0.22, GOLD, 0, -0.28, 0);
    box(h, 0.19, 0.15, 0.19, GOLD_D, 0, -0.07, 0);
  }

  // Legs & Sovereign Greaves
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.24, 0.44, 0.26, ROYAL_D, 0, -0.21, 0);
    box(k, 0.15, 0.14, 0.1, GOLD, 0, -0.01, 0.13);
    box(k, 0.22, 0.42, 0.24, RAVEN, 0, -0.2, 0);
    box(k, 0.04, 0.26, 0.25, GLOW_GOLD, 0, -0.2, 0);
    box(f, 0.22, 0.11, 0.34, GOLD_D, 0, -0.05, 0.05);
  }

  // Gungnir — Divine Spear of the Allfather (z = -0.85 .. +3.25)
  const w = new THREE.Group();
  box(w, 0.06, 0.06, 3.05, RAVEN, 0, 0, 0.72); // dark Yggdrasil ash-wood & iron shaft
  for (let i = 0; i < 6; i++) {
    box(w, 0.076, 0.076, 0.045, GOLD, 0, 0, -0.6 + i * 0.52);
  }
  box(w, 0.032, 0.068, 2.2, GLOW_CYAN, 0, 0, 0.85); // glowing rune vein along shaft
  box(w, 0.09, 0.09, 0.18, GOLD_L, 0, 0, -0.82); // butt spike
  box(w, 0.05, 0.05, 0.16, GLOW_CYAN, 0, 0, -0.95);

  // Winged Asgardian Spear Socket & Floating Runic Rings
  box(w, 0.12, 0.12, 0.28, GOLD, 0, 0, 2.18);
  for (const s of [-1, 1]) {
    box(w, 0.18, 0.05, 0.12, GOLD_L, s * 0.14, 0, 2.22, 0, s * 0.35, 0);
    box(w, 0.12, 0.04, 0.18, GLOW_GOLD, s * 0.22, 0, 2.34, 0, -s * 0.25, 0);
  }
  const spearRings = new THREE.Group();
  spearRings.position.set(0, 0, 2.24);
  w.add(spearRings);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    box(spearRings, 0.04, 0.04, 0.12, i % 2 ? GLOW_CYAN : GLOW_GOLD, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
  }

  // Diamond-faceted Star-Metal Spearhead of Gungnir
  const blade = box(w, 0.05, 0.16, 0.76, STEEL_L, 0, 0, 2.68);
  box(w, 0.065, 0.08, 0.68, STEEL, 0, 0, 2.64);
  box(w, 0.025, 0.18, 0.72, GLOW_CYAN, 0, 0, 2.7);
  box(w, 0.035, 0.09, 0.26, GLOW_GOLD, 0, 0, 3.12);

  const base = new THREE.Object3D();
  base.position.set(0, 0, 1.65);
  w.add(base);
  const tip = new THREE.Object3D();
  tip.position.set(0, 0, 3.24);
  w.add(tip);

  const spear: Sword = { group: w, blade, base, tip, name: 'Gungnir', len: 3.24 };
  rig.gripR.add(w);
  w.rotation.set(0, 0, 0);

  const mkDummy = () => {
    const d = buildSword(0, 0, 0, 0.02, 'none');
    d.group.visible = false;
    return d;
  };
  const d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1);
  an1.add(d1.group);
  const spirit = new THREE.Group();
  spirit.add(d2.group);
  spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.15, 2.7, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x5fd4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  aura.position.y = 1.3;
  aura.userData.noGhost = true;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.28);

  return {
    rig,
    swords: [spear, d1, d2],
    sheathAnchors: [an0, an1],
    spirit,
    aura,
    tails: [],
    spear,
    spearRings,
    runeHalo,
    beard,
    cape,
    eyeMat: EYE,
    glowMats: [GLOW_CYAN, GLOW_GOLD],
    bladeTip: tip,
  };
}
