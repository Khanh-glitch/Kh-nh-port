import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';
import { finishModel, weaponShell } from './divine';

export interface ShivaModel extends HeroModel {
  jata: THREE.Group; ganga: THREE.Group; snake: THREE.Group; tiger: THREE.Group; scarf: THREE.Group;
  thirdEye: THREE.Mesh; eyeMat: THREE.MeshToonMaterial; fireMats: THREE.MeshToonMaterial[];
  extra: { shL: THREE.Group; elL: THREE.Group; shR: THREE.Group; elR: THREE.Group };
  damaru: THREE.Group; torch: THREE.Group; trishula: Sword; prongs: THREE.Group;
}

/**
 * Shiva — Nataraja, Lord of the Dance. Voxel-built on the shared rig.
 * Ash-grey skin with the three ash bands (tripundra), a dark-blue throat (Neelkantha), matted jata with the crescent moon
 * and the stream of Ganga, a cobra about the neck, tiger-skin wrap, rudraksha beads, a closed-lidded calm face and the
 * third eye on the brow. Two extra arms hold the damaru (drum of creation's rhythm) and the flame of dissolution.
 * The Trishula is his weapon: three prongs for the three gunas, the damaru tied below the blades.
 */
export function buildShiva(): ShivaModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xa8b4cc), SKIN_D = toon(0x8693b0), ASH = toon(0xf0eeef), THROAT = toon(0x3a54b0), BLACK = toon(0x0c0b10);
  const HAIR = toon(0x2b1c16), HAIR_L = toon(0x44302a), GOLD = toon(0xe9bc4c, 0x4a3300), GOLD_D = toon(0xb98a2a);
  const TIGER = toon(0xd98a28), STRIPE = toon(0x1a1008), BEAD = toon(0x6a3a1c), SNAKE = toon(0x2f7a52), SNAKE_D = toon(0x1d4f35);
  const MOON = toon(0xfff3c4, 0x8a7a40), WATER = toon(0x8fdcff, 0x2a6a90), CLOTH = toon(0xc23a1c), CLOTH_D = toon(0x8a2812), IRON = toon(0x5b6672), IRON_L = toon(0xa9b6c4);
  const fireMats: THREE.MeshToonMaterial[] = [];
  const FIRE = () => { const m = toon(0xff6a1a, 0xaa3300, true); m.userData.sv = 'fire'; fireMats.push(m); return m; };
  const eyeMat = toon(0xff3a12, 0xff2a00, true); eyeMat.userData.sv = 'eye';

  // ---- hips: tiger-skin wrap, snake girdle ----
  box(J.hips, 0.4, 0.22, 0.27, SKIN_D, 0, -0.02, 0);
  const tiger = new THREE.Group(); tiger.position.set(0, 0.04, 0); J.hips.add(tiger);
  box(tiger, 0.46, 0.2, 0.31, TIGER, 0, 0, 0); box(tiger, 0.48, 0.3, 0.1, TIGER, 0, -0.22, 0.17, -0.1, 0, 0); box(tiger, 0.3, 0.42, 0.06, TIGER, 0.1, -0.24, -0.17, 0.1, 0, 0);
  for (let i = 0; i < 4; i++) { box(tiger, 0.5, 0.03, 0.32, STRIPE, 0, -0.05 + i * 0.0, 0, 0, 0, 0); }
  for (let i = 0; i < 5; i++) { box(tiger, 0.05, 0.14, 0.02, STRIPE, -0.18 + i * 0.09, -0.22, 0.225, -0.1, 0, 0.2 * (i % 2 ? 1 : -1)); }
  box(tiger, 0.08, 0.34, 0.04, TIGER, -0.19, -0.3, 0.16, -0.12, 0, 0.1);
  const snake = new THREE.Group(); snake.position.set(0, 0.0, 0); J.chest.add(snake);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; box(snake, 0.1, 0.1, 0.1, i % 2 ? SNAKE : SNAKE_D, Math.cos(a) * 0.22, 0.46 + Math.sin(i * 0.8) * 0.02, Math.sin(a) * 0.17); }
  box(snake, 0.12, 0.12, 0.14, SNAKE, 0.0, 0.5, 0.2); box(snake, 0.05, 0.05, 0.03, BLACK, -0.03, 0.52, 0.28); box(snake, 0.05, 0.05, 0.03, BLACK, 0.03, 0.52, 0.28);
  box(snake, 0.03, 0.02, 0.08, CLOTH, 0, 0.47, 0.3);
  // ---- torso: ash bands, rudraksha, throat ----
  box(J.spine, 0.35, 0.27, 0.23, SKIN, 0, 0.12, 0);
  box(J.chest, 0.5, 0.34, 0.27, SKIN, 0, 0.15, 0);
  box(J.chest, 0.52, 0.34, 0.1, SKIN_D, 0, 0.15, -0.12);
  for (let i = 0; i < 3; i++) box(J.chest, 0.4 - i * 0.03, 0.035, 0.03, ASH, 0, 0.08 + i * 0.09, 0.145); // tripundra on the chest
  for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI - Math.PI / 2; box(J.chest, 0.045, 0.045, 0.045, BEAD, Math.sin(a) * 0.2, 0.3 - Math.cos(a) * 0.14, 0.15); }
  box(J.chest, 0.07, 0.07, 0.04, GOLD, 0, 0.18, 0.16);
  box(J.chest, 0.62, 0.1, 0.32, SKIN, 0, 0.31, 0);
  const scarf = new THREE.Group(); scarf.position.set(0, 0.32, -0.12); J.chest.add(scarf);
  box(scarf, 0.5, 0.06, 0.06, CLOTH, 0, 0, 0); box(scarf, 0.12, 0.8, 0.03, CLOTH, 0.18, -0.4, -0.02); box(scarf, 0.1, 0.6, 0.03, CLOTH_D, -0.12, -0.3, -0.03);
  // ---- neck & head ----
  box(J.neck, 0.14, 0.1, 0.14, THROAT, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.27, 0.28, 0.26, SKIN, 0, 0.14, 0.01);
  box(H, 0.28, 0.04, 0.03, SKIN_D, 0, 0.25, 0.135);
  for (const sx of [-1, 1]) {
    box(H, 0.075, 0.02, 0.02, BLACK, sx * 0.07, 0.185, 0.14); // lowered lids: serene, ascetic gaze
    box(H, 0.09, 0.016, 0.02, BLACK, sx * 0.07, 0.215, 0.14, 0, 0, sx * -0.2);
    box(H, 0.05, 0.12, 0.05, GOLD, sx * 0.15, 0.07, 0.0); box(H, 0.04, 0.05, 0.04, GOLD_D, sx * 0.15, 0.0, 0.0);
  }
  box(H, 0.04, 0.07, 0.04, SKIN_D, 0, 0.14, 0.15); box(H, 0.1, 0.025, 0.03, BLACK, 0, 0.09, 0.14);
  for (let i = 0; i < 3; i++) box(H, 0.2, 0.018, 0.02, ASH, 0, 0.255 + i * 0.03, 0.14); // tripundra on the brow
  const thirdEye = box(H, 0.035, 0.1, 0.035, eyeMat, 0, 0.3, 0.15);
  // ---- jata: matted hair, bun, crescent, Ganga ----
  const jata = new THREE.Group(); jata.position.set(0, 0.33, -0.02); H.add(jata);
  box(H, 0.3, 0.1, 0.3, HAIR, 0, 0.32, -0.01); box(H, 0.3, 0.06, 0.04, HAIR_L, 0, 0.36, 0.14);
  box(jata, 0.22, 0.2, 0.22, HAIR, 0, 0.1, 0); box(jata, 0.16, 0.18, 0.16, HAIR_L, 0, 0.26, 0); box(jata, 0.1, 0.14, 0.1, HAIR, 0, 0.4, 0);
  box(jata, 0.03, 0.2, 0.03, GOLD, 0.0, 0.54, 0); // trident ornament crowning the bun
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; box(jata, 0.07, 0.62 + (i % 3) * 0.12, 0.07, i % 2 ? HAIR : HAIR_L, Math.cos(a) * 0.15, -0.26, Math.sin(a) * 0.15 - 0.06, 0.1 + (i % 2) * 0.05, 0, Math.cos(a) * 0.2); }
  box(jata, 0.18, 0.04, 0.05, MOON, 0.0, 0.16, 0.12); box(jata, 0.12, 0.04, 0.05, MOON, -0.1, 0.12, 0.12, 0, 0, 0.6); box(jata, 0.12, 0.04, 0.05, MOON, 0.1, 0.12, 0.12, 0, 0, -0.6); // crescent
  const ganga = new THREE.Group(); ganga.position.set(0.12, 0.18, 0.03); jata.add(ganga);
  for (let i = 0; i < 4; i++) box(ganga, 0.05, 0.16, 0.05, WATER, 0.02 * i, -0.08 - i * 0.14, -0.04 - i * 0.03, 0, 0, 0.05);
  // ---- arms (rig): ash bands, gold armlets, rudraksha wrist ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.34, 0.2, SKIN, 0, -0.14, 0); box(a, 0.22, 0.05, 0.22, GOLD, 0, -0.06, 0);
    for (let i = 0; i < 2; i++) box(a, 0.21, 0.025, 0.21, ASH, 0, -0.18 - i * 0.07, 0);
    box(e, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(e, 0.18, 0.04, 0.18, BEAD, 0, -0.26, 0);
    box(h, 0.13, 0.14, 0.13, SKIN, 0, -0.06, 0); box(h, 0.14, 0.04, 0.14, GOLD, 0, 0.0, 0);
    if (s === 'R') { box(a, 0.05, 0.3, 0.05, SNAKE, sg * 0.1, -0.15, 0.06, 0, 0, 0.1); } // cobra coiled on the right arm
  }
  // ---- extra arms (Nataraja has four): damaru (upper right) and flame (upper left) ----
  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.3, 0.3, -0.04); J.chest.add(sh);
    box(sh, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(sh, 0.18, 0.04, 0.18, GOLD, 0, -0.04, 0);
    const el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
    box(el, 0.14, 0.28, 0.14, SKIN, 0, -0.12, 0); box(el, 0.15, 0.03, 0.15, BEAD, 0, -0.24, 0);
    box(el, 0.12, 0.12, 0.12, SKIN, 0, -0.32, 0); box(el, 0.13, 0.03, 0.13, GOLD, 0, -0.26, 0);
    return { sh, el };
  };
  const exL = mkArm(1), exR = mkArm(-1);
  const damaru = new THREE.Group(); damaru.position.set(0, -0.38, 0.05); exR.el.add(damaru);
  box(damaru, 0.04, 0.34, 0.04, GOLD_D, 0, 0, 0);
  for (const dy of [-1, 1]) { box(damaru, 0.2, 0.1, 0.2, TIGER, 0, dy * 0.11, 0); box(damaru, 0.14, 0.1, 0.14, GOLD, 0, dy * 0.04, 0); box(damaru, 0.22, 0.02, 0.22, ASH, 0, dy * 0.17, 0); }
  box(damaru, 0.02, 0.02, 0.3, BLACK, 0.12, 0, 0); box(damaru, 0.05, 0.05, 0.05, GOLD, 0.12, 0, 0.16);
  const torch = new THREE.Group(); torch.position.set(0, -0.4, 0.05); exL.el.add(torch);
  box(torch, 0.07, 0.1, 0.07, IRON, 0, 0, 0);
  box(torch, 0.16, 0.18, 0.16, FIRE(), 0, 0.14, 0); box(torch, 0.1, 0.18, 0.1, toon(0xffd060, 0xcc8800, true), 0, 0.28, 0); box(torch, 0.05, 0.14, 0.05, toon(0xfff2c0, 0xffd080, true), 0, 0.4, 0);
  // ---- legs: bare, ash-banded, gold anklets ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.48, 0.24, SKIN, sg * 0.01, -0.22, 0); box(t, 0.23, 0.025, 0.25, ASH, 0, -0.1, 0);
    box(k, 0.2, 0.46, 0.22, SKIN, 0, -0.2, 0); box(k, 0.23, 0.05, 0.24, GOLD, 0, -0.38, 0); box(k, 0.2, 0.025, 0.22, ASH, 0, -0.14, 0);
    box(f, 0.17, 0.08, 0.28, SKIN_D, 0, -0.04, 0.06); box(f, 0.18, 0.04, 0.06, GOLD, 0, -0.02, 0.2);
  }

  // ---- TRISHULA: shaft, three prongs (three gunas), damaru-knot, pennant ----
  const tri = weaponShell(2.15, 'Trishula', 1.35, 2.15);
  const G = tri.group;
  const prongs = new THREE.Group(); G.add(prongs);
  const SHAFT = toon(0x3a2a1c), FLAME = FIRE();
  box(G, 0.05, 0.05, 2.1, SHAFT, 0, 0, 0.3);
  for (let i = 0; i < 4; i++) box(G, 0.062, 0.062, 0.05, GOLD, 0, 0, -0.5 + i * 0.4);
  box(G, 0.09, 0.09, 0.2, IRON_L, 0, 0, -0.8); box(G, 0.04, 0.04, 0.16, IRON_L, 0, 0, -0.96);
  box(prongs, 0.16, 0.12, 0.14, GOLD, 0, 0, 1.3); box(prongs, 0.1, 0.1, 0.1, GOLD_D, 0, 0, 1.18);
  box(prongs, 0.34, 0.05, 0.06, GOLD, 0, 0, 1.42); // crossbar
  for (const sx of [-1, 1]) { // outer prongs curve inward
    box(prongs, 0.04, 0.05, 0.3, IRON_L, sx * 0.17, 0, 1.58); box(prongs, 0.04, 0.05, 0.24, IRON_L, sx * 0.15, 0, 1.82, 0, sx * -0.18, 0);
    box(prongs, 0.035, 0.04, 0.16, IRON_L, sx * 0.12, 0, 2.0, 0, sx * -0.4, 0); box(prongs, 0.03, 0.03, 0.06, FLAME, sx * 0.1, 0, 2.1);
  }
  box(prongs, 0.05, 0.07, 0.62, IRON_L, 0, 0, 1.75); box(prongs, 0.035, 0.05, 0.3, IRON_L, 0, 0, 2.1); box(prongs, 0.04, 0.06, 0.09, FLAME, 0, 0, 2.28); // central prong, longest
  const pennant = new THREE.Group(); pennant.position.set(0, 0, 1.12); G.add(pennant);
  box(pennant, 0.03, 0.34, 0.03, CLOTH, 0, -0.17, 0); box(pennant, 0.03, 0.28, 0.04, CLOTH_D, 0.04, -0.14, 0);
  tri.tip.position.z = 2.3; tri.base.position.z = 1.3;

  const aura = finishModel({ rig, weapon: tri, auraCol: 0xff5a1a, scale: 1.14 });
  return { ...aura, jata, ganga, snake, tiger, scarf, thirdEye, eyeMat, fireMats, extra: { shL: exL.sh, elL: exL.el, shR: exR.sh, elR: exR.el }, damaru, torch, trishula: tri, prongs } as ShivaModel;
}
