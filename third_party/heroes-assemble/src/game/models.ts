import * as THREE from 'three';
import { Rig, box, toon } from './rig';

export interface Sword {
  group: THREE.Group;
  blade: THREE.Mesh;
  base: THREE.Object3D;
  tip: THREE.Object3D;
  name: string;
  len: number;
}

export function buildSword(hilt: number, guard: number, bladeCol = 0xe8eef5, len = 0.95, name = '', glow = 0x222833): Sword {
  const g = new THREE.Group();
  const blade = box(g, 0.025, 0.07, len, toon(bladeCol, glow), 0, 0, 0.13 + len / 2);
  box(g, 0.012, 0.02, len * 0.97, toon(0xffffff, 0x666666), 0, 0.035, 0.13 + len / 2);
  box(g, 0.13, 0.13, 0.025, toon(guard), 0, 0, 0.11);
  box(g, 0.05, 0.06, 0.26, toon(hilt), 0, 0, -0.02);
  box(g, 0.055, 0.065, 0.03, toon(guard), 0, 0, -0.15);
  for (let i = 0; i < 3; i++) box(g, 0.056, 0.03, 0.025, toon(0x111111), 0, 0.02, -0.1 + i * 0.07);
  const base = new THREE.Object3D(); base.position.set(0, 0, 0.14); g.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0, 0, 0.13 + len); g.add(tip);
  return { group: g, blade, base, tip, name, len };
}

export interface HeroModel {
  rig: Rig;
  swords: Sword[]; // 0 Raiun (right), 1 Kurenai (left), 2 Hyōga (spirit)
  sheathAnchors: THREE.Group[];
  spirit: THREE.Group; // world-space holder for spirit blade
  aura: THREE.Mesh;
  tails: THREE.Group[];
}

/** Original character: Kaito Arashi — silver-haired ronin of the Sanken-ryū */
export function buildHero(): HeroModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xe3a77a);
  const SKIN_D = toon(0xc08560);
  const HAIR = toon(0xdfe6f0);
  const HAIR_D = toon(0xa9b4c6);
  const HAORI = toon(0x2b3a72);
  const HAORI_D = toon(0x1e2952);
  const TRIM = toon(0xf1efe6);
  const INNER = toon(0x17171c);
  const HAKAMA = toon(0x5d6270);
  const HAKAMA_D = toon(0x464a56);
  const OBI = toon(0xe0c068);
  const RED = toon(0xd02a3a);
  const BOOT = toon(0x1a1612);
  const EYE = toon(0x46d2ff, 0x1a5a80);

  // hips / hakama top + obi
  box(J.hips, 0.38, 0.22, 0.25, HAKAMA, 0, -0.02, 0);
  box(J.hips, 0.42, 0.12, 0.28, OBI, 0, 0.08, 0);
  box(J.hips, 0.06, 0.06, 0.04, RED, -0.08, 0.08, 0.15);
  box(J.hips, 0.44, 0.48, 0.05, HAORI_D, 0, -0.24, -0.15, 0.12, 0, 0); // haori back tail
  box(J.hips, 0.12, 0.1, 0.04, TRIM, 0, -0.2, -0.18, 0.12, 0, 0); // crest
  // abdomen
  box(J.spine, 0.33, 0.26, 0.21, INNER, 0, 0.12, 0);
  box(J.spine, 0.11, 0.27, 0.23, HAORI, 0.14, 0.12, 0);
  box(J.spine, 0.11, 0.27, 0.23, HAORI, -0.14, 0.12, 0);
  // chest
  box(J.chest, 0.44, 0.32, 0.24, INNER, 0, 0.15, 0);
  box(J.chest, 0.12, 0.2, 0.02, SKIN, 0, 0.24, 0.12, 0, 0, 0); // V neck skin
  box(J.chest, 0.16, 0.36, 0.27, HAORI, 0.16, 0.15, 0);
  box(J.chest, 0.16, 0.36, 0.27, HAORI, -0.16, 0.15, 0);
  box(J.chest, 0.47, 0.36, 0.08, HAORI, 0, 0.15, -0.1);
  box(J.chest, 0.05, 0.34, 0.28, TRIM, 0.085, 0.15, 0.01, 0, 0, -0.18);
  box(J.chest, 0.05, 0.34, 0.28, TRIM, -0.085, 0.15, 0.01, 0, 0, 0.18);
  box(J.chest, 0.52, 0.1, 0.29, HAORI, 0, 0.3, 0);
  box(J.chest, 0.3, 0.02, 0.02, TRIM, 0, 0.1, -0.145); // back wave stripes
  box(J.chest, 0.2, 0.02, 0.02, TRIM, 0, 0.16, -0.145);
  // scarf
  box(J.chest, 0.3, 0.08, 0.28, RED, 0, 0.34, 0.01);
  // neck & head
  box(J.neck, 0.13, 0.1, 0.13, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.25, 0.27, 0.25, SKIN, 0, 0.14, 0.01);
  box(H, 0.28, 0.1, 0.28, HAIR, 0, 0.3, -0.005);
  box(H, 0.27, 0.18, 0.07, HAIR, 0, 0.2, -0.12);
  box(H, 0.05, 0.16, 0.22, HAIR, 0.13, 0.2, -0.02);
  box(H, 0.05, 0.16, 0.22, HAIR, -0.13, 0.2, -0.02);
  // spiky bangs
  for (let i = 0; i < 4; i++) box(H, 0.07, 0.09, 0.05, HAIR, -0.1 + i * 0.067, 0.24, 0.13, 0, 0, (i - 1.5) * 0.25);
  box(H, 0.06, 0.12, 0.06, HAIR_D, 0.05, 0.38, -0.02, 0, 0, -0.4);
  box(H, 0.06, 0.12, 0.06, HAIR_D, -0.06, 0.38, 0.02, 0, 0, 0.5);
  // ponytail
  const pony = new THREE.Group(); pony.position.set(0, 0.28, -0.15); H.add(pony);
  box(pony, 0.06, 0.06, 0.06, RED, 0, 0, 0);
  box(pony, 0.09, 0.32, 0.08, HAIR, 0, -0.17, -0.04, 0.25, 0, 0);
  // face
  box(H, 0.07, 0.022, 0.02, HAIR_D, -0.06, 0.2, 0.14, 0, 0, -0.15);
  box(H, 0.07, 0.022, 0.02, HAIR_D, 0.06, 0.2, 0.14, 0, 0, 0.15);
  box(H, 0.045, 0.035, 0.02, EYE, -0.06, 0.165, 0.14);
  box(H, 0.045, 0.035, 0.02, EYE, 0.06, 0.165, 0.14);
  box(H, 0.07, 0.012, 0.02, toon(0xb04a3a), -0.07, 0.12, 0.14, 0, 0, 0.1); // cheek mark
  box(H, 0.035, 0.045, 0.03, SKIN_D, 0, 0.12, 0.145);
  box(H, 0.07, 0.014, 0.02, SKIN_D, 0, 0.07, 0.14);
  // headband (hachimaki) with tails
  box(H, 0.285, 0.05, 0.285, RED, 0, 0.245, 0);
  box(H, 0.1, 0.04, 0.02, TRIM, 0, 0.245, 0.145);
  const tails: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group(); t.position.set(i ? 0.04 : -0.04, 0.245, -0.15); H.add(t);
    box(t, 0.05, 0.03, 0.42, RED, 0, 0, -0.21);
    tails.push(t);
  }

  // arms
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.19, 0.2, 0.2, HAORI, 0, -0.05, 0);
    box(a, 0.2, 0.3, 0.21, HAORI, 0, -0.17, 0);
    box(a, 0.21, 0.04, 0.22, TRIM, 0, -0.31, 0);
    box(e, 0.12, 0.27, 0.12, INNER, 0, -0.12, 0); // bound forearm
    box(e, 0.13, 0.05, 0.13, TRIM, 0, -0.06, 0);
    box(e, 0.13, 0.05, 0.13, TRIM, 0, -0.18, 0);
    box(h, 0.12, 0.13, 0.12, SKIN, 0, -0.06, 0);
    box(h, 0.03, 0.06, 0.06, SKIN, sg * 0.06, -0.04, 0.04);
  }

  // legs (wide hakama)
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.48, 0.24, HAKAMA, sg * 0.01, -0.22, 0);
    box(t, 0.04, 0.46, 0.24, HAKAMA_D, sg * 0.12, -0.22, 0);
    box(k, 0.24, 0.32, 0.26, HAKAMA, 0, -0.14, 0);
    box(k, 0.15, 0.14, 0.16, INNER, 0, -0.35, 0);
    box(f, 0.15, 0.08, 0.26, BOOT, 0, -0.04, 0.05);
    box(f, 0.13, 0.02, 0.2, toon(0xc9a86a), 0, -0.085, 0.05);
  }

  // swords
  const raiun = buildSword(0x1d1d24, 0xe0b440, 0xeef3f8, 0.98, 'Raiun', 0x2a2a40);
  const kurenai = buildSword(0x8f1a26, 0x2b2b2b, 0xf0dcdc, 0.9, 'Kurenai', 0x40141a);
  const hyoga = buildSword(0x7fe6ff, 0xbff4ff, 0xbff4ff, 1.1, 'Hyōga', 0x3ab8ff);
  const swords = [raiun, kurenai, hyoga];
  const anchors: THREE.Group[] = [];
  const sheathCols = [0x14141a, 0x6a1018];
  for (let i = 0; i < 2; i++) {
    const sw = swords[i];
    const an = new THREE.Group();
    an.position.set(0.25, 0.06 - i * 0.03, 0.12 - i * 0.06);
    an.rotation.set(2.45 + i * 0.08, 0.25 - i * 0.14, 0);
    J.hips.add(an);
    box(an, 0.05, 0.1, sw.len + 0.03, toon(sheathCols[i]), 0, 0, 0.13 + sw.len / 2);
    box(an, 0.056, 0.105, 0.04, toon(0xe0b440), 0, 0, 0.14);
    an.add(sw.group);
    anchors.push(an);
  }
  const spirit = new THREE.Group();
  spirit.add(hyoga.group);
  const glowM = new THREE.MeshBasicMaterial({ color: 0x6fe3ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 1.15), glowM);
  glow.position.z = 0.13 + 0.55;
  hyoga.group.add(glow);

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.8, 2.3, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x45c8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.05;
  rig.root.add(aura);
  return { rig, swords, sheathAnchors: anchors, spirit, aura, tails };
}

// ---------------- Enemies ----------------
export interface EnemyModel {
  rig: Rig;
  mats: THREE.MeshToonMaterial[];
  weapon: THREE.Group;
}

function uniqueMats() {
  const mats: THREE.MeshToonMaterial[] = [];
  const m = (c: number, e = 0) => { const x = toon(c, e, true); mats.push(x); return x; };
  return { mats, m };
}

/** Bandit foot soldier (ashigaru-style) or gunner */
export function buildBandit(gunner = false): EnemyModel {
  const rig = new Rig();
  const J = rig.j;
  const { mats, m } = uniqueMats();
  const ARM = m(gunner ? 0x4a5a3a : 0x8a3a2a), CLOTH = m(0x3b3430), SKIN = m(0xd9a07a), BLACK = m(0x151515), STRAW = m(0xc8a85a);
  box(J.hips, 0.36, 0.2, 0.23, CLOTH, 0, 0, 0);
  box(J.hips, 0.4, 0.2, 0.27, ARM, 0, -0.12, 0); // tassets
  box(J.spine, 0.33, 0.26, 0.21, CLOTH, 0, 0.12, 0);
  box(J.chest, 0.46, 0.34, 0.27, ARM, 0, 0.15, 0); // armor plate
  box(J.chest, 0.3, 0.04, 0.28, BLACK, 0, 0.08, 0);
  box(J.chest, 0.3, 0.04, 0.28, BLACK, 0, 0.18, 0);
  box(J.neck, 0.12, 0.1, 0.12, SKIN, 0, 0.02, 0);
  box(J.head, 0.24, 0.25, 0.24, SKIN, 0, 0.13, 0);
  box(J.head, 0.25, 0.08, 0.06, BLACK, 0, 0.08, 0.11); // face cloth
  box(J.head, 0.05, 0.03, 0.02, BLACK, -0.06, 0.16, 0.125);
  box(J.head, 0.05, 0.03, 0.02, BLACK, 0.06, 0.16, 0.125);
  // jingasa straw hat
  box(J.head, 0.5, 0.04, 0.5, STRAW, 0, 0.28, 0);
  box(J.head, 0.3, 0.06, 0.3, STRAW, 0, 0.32, 0);
  box(J.head, 0.12, 0.04, 0.12, STRAW, 0, 0.36, 0);
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.12, 0.2, ARM, sg * 0.02, -0.02, 0);
    box(a, 0.13, 0.3, 0.14, CLOTH, 0, -0.15, 0);
    box(e, 0.12, 0.28, 0.12, CLOTH, 0, -0.13, 0);
    box(h, 0.11, 0.12, 0.11, SKIN, 0, -0.06, 0);
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.17, 0.46, 0.18, CLOTH, 0, -0.22, 0);
    box(k, 0.16, 0.3, 0.17, ARM, 0, -0.14, 0);
    box(k, 0.14, 0.14, 0.15, CLOTH, 0, -0.36, 0);
    box(f, 0.15, 0.09, 0.25, BLACK, 0, -0.045, 0.05);
  }
  const weapon = new THREE.Group();
  if (gunner) {
    box(weapon, 0.06, 0.08, 0.5, m(0x5a3a22), 0, 0, 0.1);
    box(weapon, 0.04, 0.04, 0.75, m(0x333333), 0, 0.04, 0.55);
  } else {
    box(weapon, 0.04, 0.04, 1.3, m(0x6a4a2a), 0, 0, 0.35); // yari spear shaft
    box(weapon, 0.02, 0.08, 0.28, m(0xd8dde4, 0x111111), 0, 0, 1.12);
  }
  rig.gripR.add(weapon);
  return { rig, mats, weapon };
}

/** Boss: Tetsu-Oni, an iron ogre automaton */
export function buildIronOni(): EnemyModel {
  const rig = new Rig();
  const J = rig.j;
  const { mats, m } = uniqueMats();
  const IRON = m(0x4a4f5a), IRON_D = m(0x2d3038), RUST = m(0x8a4a2a), GLOW = m(0xff6a1a, 0xff4400), HORN = m(0xe8e0c8);
  box(J.hips, 0.5, 0.3, 0.34, IRON_D, 0, 0, 0);
  box(J.spine, 0.48, 0.3, 0.32, IRON, 0, 0.13, 0);
  box(J.spine, 0.14, 0.14, 0.04, GLOW, 0, 0.13, 0.17); // core
  box(J.chest, 0.7, 0.44, 0.4, IRON, 0, 0.17, 0);
  box(J.chest, 0.74, 0.1, 0.42, RUST, 0, 0.0, 0);
  box(J.chest, 0.3, 0.3, 0.2, IRON_D, 0.36, 0.34, 0); // pauldrons
  box(J.chest, 0.3, 0.3, 0.2, IRON_D, -0.36, 0.34, 0);
  for (let i = 0; i < 3; i++) box(J.chest, 0.06, 0.18, 0.06, IRON_D, -0.12 + i * 0.12, 0.42, -0.22, -0.4, 0, 0); // exhaust
  box(J.neck, 0.16, 0.12, 0.16, IRON_D, 0, 0.03, 0);
  box(J.head, 0.34, 0.3, 0.3, IRON, 0, 0.16, 0);
  box(J.head, 0.3, 0.06, 0.04, GLOW, 0, 0.18, 0.16); // visor
  box(J.head, 0.24, 0.06, 0.04, IRON_D, 0, 0.06, 0.16); // jaw
  for (let i = 0; i < 4; i++) box(J.head, 0.03, 0.04, 0.03, HORN, -0.09 + i * 0.06, 0.04, 0.17); // teeth
  box(J.head, 0.06, 0.2, 0.06, HORN, 0.13, 0.38, 0, 0, 0, -0.35);
  box(J.head, 0.06, 0.2, 0.06, HORN, -0.13, 0.38, 0, 0, 0, 0.35);
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.22, 0.34, 0.22, IRON, 0, -0.14, 0);
    box(e, 0.24, 0.3, 0.24, IRON_D, 0, -0.13, 0);
    box(h, 0.24, 0.2, 0.2, IRON, 0, -0.09, 0);
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.26, 0.46, 0.26, IRON_D, 0, -0.22, 0);
    box(k, 0.24, 0.44, 0.24, IRON, 0, -0.2, 0);
    box(f, 0.24, 0.1, 0.34, IRON_D, 0, -0.05, 0.05);
  }
  const weapon = new THREE.Group();
  box(weapon, 0.08, 0.08, 1.0, m(0x3a2a1a), 0, 0, 0.3); // kanabo
  box(weapon, 0.2, 0.2, 0.8, IRON_D, 0, 0, 1.1);
  for (let i = 0; i < 4; i++) box(weapon, 0.24, 0.05, 0.05, IRON, 0, 0, 0.8 + i * 0.18);
  rig.gripR.add(weapon);
  return { rig, mats, weapon };
}
