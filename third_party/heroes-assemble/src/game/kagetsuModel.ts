import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel, type Sword } from './models';

export interface KagetsuModel extends HeroModel {
  eyes: THREE.Mesh[];
  cape: THREE.Group;
  hair: THREE.Group;
  glaive: Sword;
  head: THREE.Object3D;
  crest: THREE.Group;
}

/** Nguyệt Đao — a crescent-bladed glaive (original). Pole runs along +Z; grip at z=0, blade at the far end. */
export function buildGlaive(len = 1.0, col = 0xd8d2f0, glow = 0x3a2a66, scale = 1): Sword {
  const g = new THREE.Group();
  const POLE = toon(0x1b1626), GOLD = toon(0xc9a45a), BL = toon(col, glow), BL2 = toon(0xffffff, 0x6a58aa);
  const L = 1.5 * scale * len;
  box(g, 0.036 * scale, 0.036 * scale, L, POLE, 0, 0, L * 0.3);
  box(g, 0.05 * scale, 0.05 * scale, 0.08 * scale, GOLD, 0, 0, L * 0.3 + L / 2 - 0.02);
  box(g, 0.05 * scale, 0.05 * scale, 0.1 * scale, GOLD, 0, 0, -L * 0.2 - 0.02);
  box(g, 0.04 * scale, 0.04 * scale, 0.12 * scale, GOLD, 0, 0, -L * 0.2 - 0.08 * scale);
  // crescent head: spine + curved moon edge built from tilted boxes
  const z0 = L * 0.3 + L / 2;
  box(g, 0.03 * scale, 0.07 * scale, 0.34 * scale, BL, 0, 0.0, z0 + 0.17 * scale, 0, 0, 0);
  box(g, 0.026 * scale, 0.05 * scale, 0.22 * scale, BL2, 0, 0.02 * scale, z0 + 0.3 * scale, 0.35, 0, 0);
  box(g, 0.026 * scale, 0.14 * scale, 0.06 * scale, BL, 0, 0.1 * scale, z0 + 0.06 * scale, 0, 0, 0);
  box(g, 0.024 * scale, 0.09 * scale, 0.18 * scale, BL, 0, -0.12 * scale, z0 + 0.12 * scale, -0.5, 0, 0);
  box(g, 0.022 * scale, 0.06 * scale, 0.14 * scale, BL2, 0, -0.18 * scale, z0 + 0.22 * scale, -0.9, 0, 0);
  const blade = g.children[g.children.length - 1] as THREE.Mesh;
  const base = new THREE.Object3D(); base.position.set(0, 0, z0 - 0.05 * scale); g.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0, 0.04 * scale, z0 + 0.5 * scale); g.add(tip);
  return { group: g, blade, base, tip, name: 'Nguyệt Đao', len: L };
}

/**
 * KAGETSU — original design. A lean, composed war-legend: midnight lacquer armour edged in pale gold,
 * a long violet-lined coat with a crescent crest, swept-back black hair streaked with moon-silver, a crescent
 * headband and the Moon-Eye (concentric glowing irises). Carries a crescent glaive; kicks and grapples barehanded.
 */
export function buildKagetsu(): KagetsuModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xe2b595), SKIN_D = toon(0xc08f72);
  const HAIR = toon(0x14101c), HAIR_L = toon(0x2a2340), SILVER = toon(0xb9b2d6);
  const ARM = toon(0x1f2b45), ARM_L = toon(0x31426a), GOLD = toon(0xc9a45a), CLOTH = toon(0x2a1b4a), CLOTH_L = toon(0x44307a), CLOTH_D = toon(0x150d28);
  const SASH = toon(0xe8e2f4), BOOT = toon(0x15111f), WRAP = toon(0xcfc8e0);
  const EYE = toon(0xc58bff, 0xa060ff, true), PUPIL = toon(0x0a0610), MOON = toon(0xe9dcff, 0x9a80ff, true);

  // hips: hakama-like trousers + obi + tasset plates
  box(J.hips, 0.34, 0.22, 0.23, CLOTH_D, 0, -0.02, 0);
  box(J.hips, 0.38, 0.1, 0.26, SASH, 0, 0.08, 0);
  box(J.hips, 0.1, 0.1, 0.05, GOLD, 0, 0.08, 0.14);
  for (const sx of [-1, 1]) { box(J.hips, 0.1, 0.24, 0.24, ARM, sx * 0.2, -0.14, 0, 0, 0, sx * 0.1); box(J.hips, 0.1, 0.03, 0.25, GOLD, sx * 0.2, -0.26, 0, 0, 0, sx * 0.1); }
  box(J.hips, 0.2, 0.3, 0.04, CLOTH_L, 0, -0.18, 0.13, -0.08, 0, 0);
  const tails: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) { const t = new THREE.Group(); t.position.set(i ? 0.1 : -0.04, 0.05, -0.14); J.hips.add(t); box(t, 0.07, 0.03, 0.5, SASH, 0, 0, -0.25); box(t, 0.07, 0.034, 0.06, GOLD, 0, 0, -0.5); tails.push(t); }

  // torso: lacquer cuirass over dark under-robe
  box(J.spine, 0.31, 0.27, 0.2, CLOTH_D, 0, 0.12, 0);
  box(J.chest, 0.46, 0.33, 0.25, ARM, 0, 0.15, 0);
  box(J.chest, 0.4, 0.2, 0.03, ARM_L, 0, 0.2, 0.135);
  box(J.chest, 0.42, 0.03, 0.27, GOLD, 0, 0.3, 0);
  box(J.chest, 0.04, 0.3, 0.03, GOLD, 0, 0.17, 0.15);
  box(J.chest, 0.3, 0.05, 0.03, GOLD, 0, 0.1, 0.15);
  box(J.chest, 0.36, 0.26, 0.04, ARM_L, 0, 0.17, -0.14);
  // crest (crescent) on the back
  const crest = new THREE.Group(); crest.position.set(0, 0.2, -0.17); J.chest.add(crest);
  box(crest, 0.05, 0.22, 0.03, MOON, 0, 0, 0, 0, 0, 0.0); box(crest, 0.05, 0.1, 0.03, MOON, 0.08, 0.1, 0, 0, 0, -0.9); box(crest, 0.05, 0.1, 0.03, MOON, 0.08, -0.1, 0, 0, 0, 0.9);
  // long coat (cape pieces)
  const cape = new THREE.Group(); cape.position.set(0, 0.28, -0.15); J.chest.add(cape);
  box(cape, 0.46, 0.06, 0.06, CLOTH_L, 0, 0, 0);
  box(cape, 0.44, 0.62, 0.04, CLOTH, 0, -0.34, -0.03, 0.07, 0, 0);
  box(cape, 0.34, 0.5, 0.04, CLOTH_L, 0, -0.76, -0.07, 0.12, 0, 0);
  box(cape, 0.03, 1.0, 0.045, GOLD, 0.2, -0.5, -0.04, 0.08, 0, 0.04); box(cape, 0.03, 1.0, 0.045, GOLD, -0.2, -0.5, -0.04, 0.08, 0, -0.04);

  // neck & head
  box(J.neck, 0.12, 0.1, 0.12, SKIN_D, 0, 0.02, 0);
  box(J.neck, 0.16, 0.08, 0.16, CLOTH, 0, 0.0, 0);
  const H = J.head;
  box(H, 0.235, 0.26, 0.235, SKIN, 0, 0.14, 0.01);
  box(H, 0.23, 0.04, 0.22, SKIN_D, 0, 0.02, 0.02);
  // hair: swept-back mass, long strands and a pair of fringes
  const hair = new THREE.Group(); H.add(hair);
  box(hair, 0.27, 0.11, 0.27, HAIR, 0, 0.275, -0.01); box(hair, 0.25, 0.22, 0.09, HAIR, 0, 0.17, -0.13);
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.17; box(hair, 0.07, 0.22, 0.09, i % 2 ? HAIR_L : HAIR, a, 0.36 + (i % 3) * 0.03, -0.05 - Math.abs(a) * 0.1, -0.5, a * 0.5, a * 0.9); }
  for (let i = 0; i < 4; i++) box(hair, 0.09, 0.5 + i * 0.06, 0.07, i % 2 ? HAIR : HAIR_L, (i - 1.5) * 0.09, -0.02 - i * 0.02, -0.17 - i * 0.02, 0.12 + i * 0.03, 0, (i - 1.5) * 0.06);
  box(hair, 0.03, 0.4, 0.04, SILVER, 0.05, -0.18, -0.2, 0.15, 0, 0); box(hair, 0.03, 0.34, 0.04, SILVER, -0.06, -0.14, -0.2, 0.15, 0, 0);
  box(hair, 0.06, 0.2, 0.05, HAIR, 0.1, 0.2, 0.135, 0.1, 0, -0.35); box(hair, 0.06, 0.2, 0.05, HAIR, -0.1, 0.2, 0.135, 0.1, 0, 0.35);
  // crescent headband
  box(H, 0.25, 0.04, 0.25, ARM_L, 0, 0.255, 0.01); box(H, 0.04, 0.07, 0.03, MOON, 0, 0.255, 0.135); box(H, 0.03, 0.04, 0.03, MOON, 0.035, 0.28, 0.135, 0, 0, -0.6);
  // face: narrow glare, moon-eyes with ring iris
  box(H, 0.085, 0.022, 0.02, PUPIL, 0.06, 0.205, 0.135, 0, 0, 0.3); box(H, 0.085, 0.022, 0.02, PUPIL, -0.06, 0.205, 0.135, 0, 0, -0.3);
  const eyeR = box(H, 0.058, 0.04, 0.02, EYE, -0.06, 0.165, 0.136), eyeL = box(H, 0.058, 0.04, 0.02, EYE, 0.06, 0.165, 0.136);
  box(H, 0.016, 0.026, 0.025, PUPIL, -0.06, 0.165, 0.143); box(H, 0.016, 0.026, 0.025, PUPIL, 0.06, 0.165, 0.143);
  box(H, 0.022, 0.008, 0.022, PUPIL, 0.06, 0.188, 0.143); box(H, 0.022, 0.008, 0.022, PUPIL, -0.06, 0.188, 0.143);
  box(H, 0.03, 0.04, 0.03, SKIN_D, 0, 0.12, 0.14); box(H, 0.07, 0.014, 0.02, toon(0x7a4a48), 0, 0.075, 0.137);
  box(H, 0.012, 0.09, 0.02, SKIN_D, 0.07, 0.11, 0.138, 0, 0, 0.1);   // old scar line under the left eye

  // arms: coat sleeves, gold-edged vambrace gauntlets
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.19, 0.13, 0.2, ARM, 0, 0.0, 0); box(a, 0.2, 0.025, 0.21, GOLD, 0, 0.065, 0); box(a, 0.17, 0.05, 0.19, ARM_L, sg * 0.02, -0.06, 0);
    box(a, 0.15, 0.25, 0.15, CLOTH, 0, -0.17, 0);
    box(e, 0.14, 0.12, 0.14, CLOTH_L, 0, -0.06, 0);
    box(e, 0.15, 0.17, 0.15, ARM, 0, -0.19, 0); box(e, 0.16, 0.022, 0.16, GOLD, 0, -0.1, 0);
    box(h, 0.12, 0.13, 0.12, SKIN, 0, -0.06, 0); box(h, 0.13, 0.04, 0.13, ARM_L, 0, -0.02, 0);
  }
  // legs: dark trousers, tall greaves, split-toe boots
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.2, 0.47, 0.21, CLOTH_D, sg * 0.01, -0.22, 0);
    box(k, 0.2, 0.12, 0.21, ARM, 0, -0.02, 0.01); box(k, 0.2, 0.02, 0.22, GOLD, 0, -0.08, 0.01);
    box(k, 0.19, 0.24, 0.2, CLOTH_D, 0, -0.14, 0);
    box(k, 0.17, 0.2, 0.18, ARM, 0, -0.32, 0.01); box(k, 0.18, 0.02, 0.19, GOLD, 0, -0.22, 0.01);
    box(f, 0.14, 0.075, 0.27, BOOT, 0, -0.04, 0.055); box(f, 0.145, 0.02, 0.1, WRAP, 0, -0.01, 0.12);
  }

  // weapons: glaive (slot 0) — hidden dummies fill the rest
  const glaive = buildGlaive();
  const anBack = new THREE.Group(); anBack.position.set(0, 0.2, -0.22); anBack.rotation.set(0.4, 0, 0.9); J.chest.add(anBack);
  const anAlt = new THREE.Group(); J.hips.add(anAlt);
  const d1 = buildSword(0, 0, 0, 0.02, 'none'); d1.group.visible = false;
  const d2 = buildSword(0, 0, 0, 0.02, 'none'); d2.group.visible = false;
  anAlt.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  // glaive held across the grip with a slight diagonal; positioned by Player.applyStyle (group at hand origin)
  glaive.group.scale.setScalar(1);

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.78, 2.3, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xb36bff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.05; rig.root.add(aura);
  rig.root.scale.setScalar(1.06);

  return { rig, swords: [glaive, d1, d2], sheathAnchors: [anBack, anAlt], spirit, aura, tails, eyes: [eyeR, eyeL], cape, hair, glaive, head: H, crest };
}

// ================================================================================================
//  THẦN GIÁP NGUYỆT CƯƠNG — the colossal spirit-armour (original). A hollow samurai harness of drifting plates
//  with a crescent-crowned helm; no body inside, only violet fire behind the eye slits.
// ================================================================================================
export interface ColossusModel {
  rig: Rig; glaive: THREE.Group; eyes: THREE.Mesh[]; core: THREE.Mesh; shield: THREE.Group; mats: THREE.MeshToonMaterial[]; edge: THREE.Object3D;
}
export function buildColossus(): ColossusModel {
  const rig = new Rig();
  const J = rig.j;
  const mats: THREE.MeshToonMaterial[] = [];
  const gh = (c: number, e: number, op = 0.86) => { const m = toon(c, e, true); m.transparent = true; m.opacity = op; mats.push(m); return m; };
  const PL = gh(0x5a3fb0, 0x2a1670), PL2 = gh(0x7c5ce0, 0x3a2290), PLD = gh(0x2b1b5c, 0x140a38), GOLD = gh(0xe0c070, 0x6a5020, 0.95), FIRE = gh(0xf0e0ff, 0xb090ff, 1);
  const eyes: THREE.Mesh[] = [];

  box(J.hips, 0.5, 0.26, 0.34, PLD, 0, -0.02, 0); box(J.hips, 0.54, 0.1, 0.37, GOLD, 0, 0.1, 0);
  for (let i = -2; i <= 2; i++) { box(J.hips, 0.13, 0.4, 0.05, i % 2 ? PL : PL2, i * 0.12, -0.28, 0.17, -0.08, 0, 0); box(J.hips, 0.13, 0.36, 0.05, i % 2 ? PL2 : PL, i * 0.12, -0.26, -0.18, 0.08, 0, 0); }
  box(J.spine, 0.46, 0.3, 0.3, PLD, 0, 0.12, 0);
  box(J.chest, 0.7, 0.4, 0.4, PL, 0, 0.15, 0); box(J.chest, 0.62, 0.3, 0.06, PL2, 0, 0.2, 0.22);
  for (let i = 0; i < 4; i++) box(J.chest, 0.6, 0.025, 0.07, GOLD, 0, 0.06 + i * 0.08, 0.23);
  const core = box(J.chest, 0.16, 0.16, 0.06, FIRE, 0, 0.2, 0.25, 0, 0, Math.PI / 4);
  const crest = new THREE.Group(); crest.position.set(0, 0.2, -0.24); J.chest.add(crest);
  box(crest, 0.07, 0.34, 0.04, GOLD, 0, 0, 0); box(crest, 0.07, 0.16, 0.04, GOLD, 0.12, 0.16, 0, 0, 0, -0.9); box(crest, 0.07, 0.16, 0.04, GOLD, 0.12, -0.16, 0, 0, 0, 0.9);
  box(J.chest, 0.56, 0.5, 0.05, PLD, 0, 0.0, -0.22);
  box(J.neck, 0.22, 0.14, 0.2, PLD, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.34, 0.34, 0.32, PL2, 0, 0.16, 0.01); box(H, 0.3, 0.12, 0.08, PLD, 0, 0.06, 0.17);                   // helm + mempo
  box(H, 0.38, 0.06, 0.36, GOLD, 0, 0.34, 0.01); box(H, 0.42, 0.14, 0.12, PL, 0, 0.3, -0.18);                  // brim + neck guard
  eyes.push(box(H, 0.09, 0.03, 0.03, FIRE, 0.085, 0.2, 0.18, 0, 0, 0.2), box(H, 0.09, 0.03, 0.03, FIRE, -0.085, 0.2, 0.18, 0, 0, -0.2));
  box(H, 0.04, 0.34, 0.04, GOLD, 0, 0.55, 0.12); box(H, 0.04, 0.2, 0.04, GOLD, 0.11, 0.7, 0.12, 0, 0, -0.8); box(H, 0.04, 0.2, 0.04, GOLD, -0.11, 0.7, 0.12, 0, 0, 0.8);  // crescent kabuto crest
  box(H, 0.04, 0.18, 0.04, GOLD, 0.18, 0.62, 0.12, 0, 0, -1.2); box(H, 0.04, 0.18, 0.04, GOLD, -0.18, 0.62, 0.12, 0, 0, 1.2);
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    for (let i = 0; i < 3; i++) box(a, 0.34 - i * 0.02, 0.06, 0.4 - i * 0.02, i % 2 ? PL : PL2, sg * 0.04, 0.12 - i * 0.07, 0, 0, 0, sg * (0.1 + i * 0.05));   // layered sode
    box(a, 0.3, 0.04, 0.4, GOLD, sg * 0.04, 0.16, 0);
    box(a, 0.22, 0.28, 0.22, PLD, 0, -0.18, 0);
    box(e, 0.2, 0.12, 0.2, PL, 0, -0.04, 0); box(e, 0.26, 0.3, 0.26, PL2, 0, -0.19, 0); box(e, 0.28, 0.03, 0.28, GOLD, 0, -0.08, 0);
    box(h, 0.24, 0.2, 0.24, PL, 0, -0.1, 0); box(h, 0.25, 0.03, 0.25, GOLD, 0, -0.01, 0);
  }
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.28, 0.48, 0.28, PLD, sg * 0.01, -0.22, 0); box(t, 0.3, 0.2, 0.31, PL, sg * 0.01, -0.16, 0);
    box(k, 0.28, 0.14, 0.3, GOLD, 0, 0, 0.02); box(k, 0.26, 0.3, 0.27, PL2, 0, -0.18, 0); box(f, 0.24, 0.1, 0.4, PL, 0, -0.04, 0.08);
  }
  // giant glaive in the right hand + great plate shield on the left forearm
  const glaive = new THREE.Group();
  const POLE = gh(0x1b1236, 0x0a0620, 1);
  box(glaive, 0.05, 0.05, 2.6, POLE, 0, 0, 0.5); box(glaive, 0.07, 0.07, 0.12, GOLD, 0, 0, 1.75);
  box(glaive, 0.05, 0.12, 0.6, FIRE, 0, 0, 2.1); box(glaive, 0.04, 0.2, 0.1, FIRE, 0, 0.14, 1.85); box(glaive, 0.04, 0.16, 0.4, FIRE, 0, -0.18, 2.0, -0.55, 0, 0); box(glaive, 0.04, 0.12, 0.3, FIRE, 0, -0.3, 2.2, -0.95, 0, 0);
  const edge = new THREE.Object3D(); edge.position.set(0, 0, 2.35); glaive.add(edge);
  glaive.position.set(0, -0.05, 0); J.handR.add(glaive);
  const shield = new THREE.Group(); shield.position.set(0.18, -0.2, 0.05); J.elbowL.add(shield);
  box(shield, 0.06, 0.8, 0.5, PL, 0.05, 0, 0); box(shield, 0.07, 0.8, 0.04, GOLD, 0.05, 0, 0.26); box(shield, 0.07, 0.8, 0.04, GOLD, 0.05, 0, -0.26); box(shield, 0.08, 0.3, 0.3, PL2, 0.06, 0.1, 0);
  rig.root.scale.setScalar(2.5);
  return { rig, glaive, eyes, core, shield, mats, edge };
}
