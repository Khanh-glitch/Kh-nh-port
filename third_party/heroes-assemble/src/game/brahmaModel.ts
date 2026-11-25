import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';
import { finishModel, weaponShell } from './divine';

export interface BrahmaModel extends HeroModel {
  faceRing: THREE.Group; beard: THREE.Group; robe: THREE.Group; scarf: THREE.Group; crown: THREE.Group;
  extra: { shL: THREE.Group; elL: THREE.Group; shR: THREE.Group; elR: THREE.Group };
  veda: THREE.Group; beads: THREE.Group; staff: Sword; gemMats: THREE.MeshToonMaterial[]; eyeMats: THREE.MeshToonMaterial[]; bud: THREE.Group;
}

/**
 * Brahma — Svayambhu, the self-born. Four faces looking to the four directions: the head is built as a ring so each face can be
 * turned to the front (East = Rig Veda/attack, South = Yajur/defence, West = Sama/control, North = Atharva/summon).
 * Saffron robe, white dhoti, long white beard, a four-sided golden crown, a lotus-bud sceptre; four hands hold the Vedas, a japa
 * rosary (its beads orbit by procedural animation), the kamandalu water-pot and the staff. Gold-tan skin, calm open eyes.
 */
export function buildBrahma(): BrahmaModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xe0a24c), SKIN_D = toon(0xb8802f), SKIN_L = toon(0xf0c070), SAFF = toon(0xe0601c), SAFF_D = toon(0xa8420f), WHITE = toon(0xf4f0e6), GREY = toon(0xc8c4bc);
  const GOLD = toon(0xf2c650, 0x5a4000), GOLD_D = toon(0xb98a2a), BLACK = toon(0x0c0b10), RED = toon(0xb82a22), PINK = toon(0xf0a0c8), PINK_D = toon(0xd070a0), LEAF = toon(0x3a9a58);
  const gem = toon(0xffd27a, 0xb07a10, true), eyeMat = toon(0xfff4c8, 0xa08a30, true);
  const gemMats = [gem], eyeMats = [eyeMat];
  const GLOW = () => { const m = toon(0xffe27a, 0xb08a10, true); gemMats.push(m); return m; };

  // ---- hips: white dhoti, saffron sash ----
  box(J.hips, 0.4, 0.22, 0.27, WHITE, 0, -0.02, 0);
  const robe = new THREE.Group(); J.hips.add(robe);
  box(robe, 0.47, 0.26, 0.32, WHITE, 0, 0.04, 0); box(robe, 0.5, 0.52, 0.1, WHITE, 0, -0.3, 0.17, -0.05, 0, 0); box(robe, 0.5, 0.58, 0.06, GREY, 0, -0.32, -0.18, 0.07, 0, 0);
  for (const sx of [-1, 1]) box(robe, 0.18, 0.6, 0.3, WHITE, sx * 0.19, -0.32, 0, 0, 0, sx * 0.05);
  box(robe, 0.5, 0.06, 0.34, SAFF, 0, 0.0, 0); box(robe, 0.1, 0.1, 0.04, gem, 0, 0.04, 0.18);
  for (let i = 0; i < 3; i++) box(robe, 0.04, 0.46, 0.03, GOLD_D, -0.12 + i * 0.12, -0.3, 0.2, -0.05, 0, 0);
  // ---- torso ----
  box(J.spine, 0.35, 0.27, 0.23, SKIN, 0, 0.12, 0);
  box(J.chest, 0.5, 0.34, 0.27, SKIN, 0, 0.15, 0); box(J.chest, 0.52, 0.34, 0.1, SKIN_D, 0, 0.15, -0.12); box(J.chest, 0.36, 0.18, 0.04, SKIN_L, 0, 0.2, 0.14);
  box(J.chest, 0.04, 0.5, 0.04, WHITE, -0.14, 0.15, 0.15, 0, 0, -0.55);
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI - Math.PI / 2; box(J.chest, 0.05, 0.05, 0.05, i % 2 ? GOLD : RED, Math.sin(a) * 0.2, 0.3 - Math.cos(a) * 0.16, 0.16); }
  box(J.chest, 0.1, 0.1, 0.05, gem, 0, 0.12, 0.165);
  box(J.chest, 0.62, 0.1, 0.32, SKIN, 0, 0.31, 0); box(J.chest, 0.34, 0.07, 0.3, GOLD, 0, 0.37, 0);
  const scarf = new THREE.Group(); scarf.position.set(0, 0.34, -0.14); J.chest.add(scarf);
  box(scarf, 0.5, 0.07, 0.06, SAFF, 0, 0, 0); box(scarf, 0.14, 0.9, 0.03, SAFF, 0.18, -0.45, -0.02); box(scarf, 0.12, 0.7, 0.03, SAFF_D, -0.14, -0.35, -0.03);
  // ---- neck & four-faced head ----
  box(J.neck, 0.14, 0.1, 0.14, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.27, 0.28, 0.26, SKIN, 0, 0.14, 0.01);
  const faceRing = new THREE.Group(); faceRing.position.set(0, 0.14, 0.01); H.add(faceRing);
  const beard = new THREE.Group(); beard.position.set(0, 0.06, 0.12); H.add(beard);
  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Group(); fg.rotation.y = f * Math.PI / 2; faceRing.add(fg);
    const z = 0.145;
    for (const sx of [-1, 1]) {
      box(fg, 0.075, 0.032, 0.02, WHITE, sx * 0.07, 0.035, z); box(fg, 0.036, 0.034, 0.025, eyeMat, sx * 0.07, 0.035, z + 0.01); box(fg, 0.03, 0.03, 0.02, BLACK, sx * 0.07, 0.035, z + 0.02);
      box(fg, 0.09, 0.016, 0.02, BLACK, sx * 0.07, 0.075, z, 0, 0, sx * -0.1);
    }
    box(fg, 0.04, 0.07, 0.04, SKIN_D, 0, 0.0, z + 0.01); box(fg, 0.09, 0.02, 0.03, RED, 0, -0.06, z);
    box(fg, 0.22, 0.1, 0.03, WHITE, 0, -0.12, z + 0.0); box(fg, 0.16, 0.12, 0.03, WHITE, 0, -0.22, z + 0.01);       // white beard on every face
    box(fg, 0.05, 0.05, 0.02, gem, 0, 0.14, z);                                                                       // brow jewel
  }
  box(beard, 0.2, 0.2, 0.06, WHITE, 0, -0.12, 0.04); box(beard, 0.14, 0.2, 0.06, WHITE, 0, -0.3, 0.06); box(beard, 0.08, 0.2, 0.05, GREY, 0, -0.48, 0.07);
  const crown = new THREE.Group(); crown.position.set(0, 0.3, 0); H.add(crown);
  box(crown, 0.32, 0.08, 0.32, GOLD, 0, 0.04, 0); box(crown, 0.28, 0.2, 0.28, GOLD_D, 0, 0.17, 0); box(crown, 0.2, 0.2, 0.2, GOLD, 0, 0.35, 0); box(crown, 0.1, 0.18, 0.1, GOLD_D, 0, 0.52, 0); box(crown, 0.06, 0.06, 0.06, GLOW(), 0, 0.66, 0);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(crown, 0.07, 0.07, 0.04, gem, Math.sin(a) * 0.15, 0.1, Math.cos(a) * 0.15); box(crown, 0.05, 0.22, 0.05, GOLD, Math.sin(a) * 0.19, 0.2, Math.cos(a) * 0.19, Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); }
  for (const sx of [-1, 1]) box(H, 0.05, 0.12, 0.05, GOLD, sx * 0.15, 0.06, 0.0);
  // ---- arms ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.34, 0.2, SKIN, 0, -0.14, 0); box(a, 0.23, 0.07, 0.23, GOLD, 0, -0.04, 0); box(a, 0.06, 0.06, 0.06, gem, sg * 0.12, -0.04, 0);
    box(e, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(e, 0.19, 0.05, 0.19, GOLD, 0, -0.24, 0);
    box(h, 0.13, 0.14, 0.13, SKIN_L, 0, -0.06, 0); box(h, 0.145, 0.04, 0.145, GOLD, 0, 0.0, 0);
  }
  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.3, 0.3, -0.04); J.chest.add(sh);
    box(sh, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(sh, 0.19, 0.05, 0.19, GOLD, 0, -0.04, 0);
    const el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
    box(el, 0.14, 0.28, 0.14, SKIN, 0, -0.12, 0); box(el, 0.16, 0.05, 0.16, GOLD, 0, -0.24, 0); box(el, 0.12, 0.12, 0.12, SKIN_L, 0, -0.32, 0);
    return { sh, el };
  };
  const exL = mkArm(1), exR = mkArm(-1);
  const veda = new THREE.Group(); veda.position.set(0, -0.44, 0.06); exL.el.add(veda); // the Vedas: four bound books, glowing pages
  for (let i = 0; i < 4; i++) { box(veda, 0.22, 0.05, 0.3, i % 2 ? SAFF : RED, 0, i * 0.055, 0); box(veda, 0.2, 0.03, 0.28, WHITE, 0.01, i * 0.055 + 0.01, 0); box(veda, 0.06, 0.06, 0.06, GLOW(), 0, i * 0.055 + 0.04, 0); }
  const beads = new THREE.Group(); beads.position.set(0, -0.42, 0.04); exR.el.add(beads); // akshamala: beads orbit the fingertips
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const b = box(beads, 0.06, 0.06, 0.06, i % 3 ? toon(0x6a3a1c) : GOLD, Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17); b.userData.a = a; }
  const kam = new THREE.Group(); kam.position.set(0, -0.14, 0.1); J.handL.add(kam); // kamandalu
  box(kam, 0.2, 0.2, 0.2, GOLD_D, 0, 0, 0); box(kam, 0.1, 0.12, 0.1, GOLD, 0, 0.14, 0); box(kam, 0.06, 0.06, 0.06, GLOW(), 0, 0.24, 0); box(kam, 0.04, 0.04, 0.16, GOLD, 0.0, 0.1, 0.12);
  // ---- legs ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.48, 0.24, SKIN, sg * 0.01, -0.22, 0); box(k, 0.2, 0.46, 0.22, SKIN, 0, -0.2, 0); box(k, 0.24, 0.05, 0.25, GOLD, 0, -0.38, 0);
    box(f, 0.17, 0.08, 0.28, SKIN_D, 0, -0.04, 0.06); box(f, 0.18, 0.04, 0.06, GOLD, 0, -0.02, 0.2);
  }
  // ---- STAFF: sruva with a lotus-bud head ----
  const staff = weaponShell(1.9, 'Padma Danda', 1.0, 2.0);
  const G = staff.group;
  box(G, 0.05, 0.05, 1.9, toon(0x8a5a22), 0, 0, 0.2);
  for (let i = 0; i < 4; i++) box(G, 0.066, 0.066, 0.05, GOLD, 0, 0, -0.4 + i * 0.38);
  box(G, 0.09, 0.09, 0.12, GOLD_D, 0, 0, -0.8); box(G, 0.04, 0.04, 0.14, GOLD, 0, 0, -0.92);
  box(G, 0.16, 0.16, 0.1, GOLD, 0, 0, 1.15);
  const bud = new THREE.Group(); bud.position.set(0, 0, 1.3); G.add(bud);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(bud, 0.08, 0.1, 0.34, i % 2 ? PINK : PINK_D, Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.16, Math.sin(a) * -0.2, Math.cos(a) * 0.2, 0); }
  box(bud, 0.09, 0.09, 0.3, GLOW(), 0, 0, 0.2); box(bud, 0.05, 0.05, 0.1, GLOW(), 0, 0, 0.4);
  box(bud, 0.14, 0.14, 0.04, LEAF, 0, 0, -0.02);
  staff.base.position.z = 1.1; staff.tip.position.z = 2.0;

  const base = finishModel({ rig, weapon: staff, auraCol: 0xffd25a, scale: 1.14 });
  return { ...base, faceRing, beard, robe, scarf, crown, extra: { shL: exL.sh, elL: exL.el, shR: exR.sh, elR: exR.el }, veda, beads, staff, gemMats, eyeMats, bud } as BrahmaModel;
}
