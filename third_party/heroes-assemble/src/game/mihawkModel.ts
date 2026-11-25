import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface MihawkModel extends HeroModel {
  feather: THREE.Group;
  coat: THREE.Group;
  eyes: THREE.Mesh[];
}

const Z = new THREE.Vector3(0, 0, 1);

/**
 * Dracule "Hawk-Eyes" Mihawk — the world's greatest swordsman.
 * Voxel-built on the same rig as every other fighter so every pose/animation system keeps working.
 */
export function buildMihawk(): MihawkModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xd9a47c), SKIN_D = toon(0xb3825c);
  const BLACK = toon(0x0d0d12), COAT = toon(0x17171f), COAT_L = toon(0x2a2a36), COAT_D = toon(0x0c0c10);
  const LINING = toon(0x8a1428), WHITE = toon(0xf1eee6), GOLD = toon(0xe0b440, 0x3a2a00);
  const PANTS = toon(0x24242d), BOOT = toon(0x121014), BELT = toon(0x2b1e1a);
  const HAT = toon(0x14141a), HAT_L = toon(0x242430), BAND = toon(0x6a1a3a);
  const EYE = toon(0xffd21a, 0xffa800);
  const FEATHER = toon(0xf4f1ea), FEATHER_T = toon(0xb23a52);

  // ---- hips / belt / trousers top ----
  box(J.hips, 0.38, 0.22, 0.25, PANTS, 0, -0.02, 0);
  box(J.hips, 0.42, 0.09, 0.28, BELT, 0, 0.08, 0);
  box(J.hips, 0.09, 0.08, 0.04, GOLD, 0, 0.08, 0.15);
  // long coat: back flap + side skirts (swing with the body)
  const coat = new THREE.Group();
  coat.position.set(0, 0.04, -0.14);
  J.hips.add(coat);
  box(coat, 0.5, 0.78, 0.06, COAT, 0, -0.36, -0.02);
  box(coat, 0.5, 0.06, 0.07, LINING, 0, -0.74, -0.02);
  box(coat, 0.14, 0.62, 0.05, COAT_L, 0, -0.32, -0.065);
  box(J.hips, 0.07, 0.66, 0.3, COAT, 0.22, -0.32, 0.0);
  box(J.hips, 0.07, 0.66, 0.3, COAT, -0.22, -0.32, 0.0);
  box(J.hips, 0.075, 0.05, 0.31, LINING, 0.22, -0.64, 0.0);
  box(J.hips, 0.075, 0.05, 0.31, LINING, -0.22, -0.64, 0.0);

  // ---- abdomen & chest (open coat, bare chest) ----
  box(J.spine, 0.33, 0.26, 0.21, COAT_D, 0, 0.12, 0);
  box(J.spine, 0.1, 0.27, 0.23, COAT, 0.15, 0.12, 0);
  box(J.spine, 0.1, 0.27, 0.23, COAT, -0.15, 0.12, 0);
  box(J.spine, 0.12, 0.26, 0.02, SKIN, 0, 0.12, 0.105);
  box(J.chest, 0.44, 0.32, 0.24, COAT_D, 0, 0.15, 0);
  box(J.chest, 0.2, 0.3, 0.02, SKIN, 0, 0.17, 0.125);
  box(J.chest, 0.16, 0.06, 0.02, SKIN_D, 0, 0.1, 0.13);
  box(J.chest, 0.17, 0.38, 0.27, COAT, 0.155, 0.15, 0, 0, 0, -0.08);
  box(J.chest, 0.17, 0.38, 0.27, COAT, -0.155, 0.15, 0, 0, 0, 0.08);
  box(J.chest, 0.04, 0.4, 0.28, LINING, 0.07, 0.15, 0.01, 0, 0, -0.14);
  box(J.chest, 0.04, 0.4, 0.28, LINING, -0.07, 0.15, 0.01, 0, 0, 0.14);
  box(J.chest, 0.47, 0.36, 0.08, COAT, 0, 0.15, -0.1);
  box(J.chest, 0.56, 0.1, 0.3, COAT, 0, 0.3, 0); // shoulders
  box(J.chest, 0.12, 0.28, 0.02, COAT_L, 0, 0.14, -0.145);
  // ruffled collar + cross pendant
  box(J.chest, 0.3, 0.08, 0.3, WHITE, 0, 0.35, 0);
  for (let i = 0; i < 5; i++) box(J.chest, 0.05, 0.14, 0.04, WHITE, -0.1 + i * 0.05, 0.27, 0.14, 0.15, 0, (i - 2) * 0.1);
  box(J.chest, 0.035, 0.15, 0.025, GOLD, 0, 0.18, 0.14);
  box(J.chest, 0.11, 0.035, 0.025, GOLD, 0, 0.21, 0.14);
  box(J.chest, 0.02, 0.2, 0.012, GOLD, 0.0, 0.3, 0.135, 0, 0, 0.0);

  // ---- neck & head ----
  box(J.neck, 0.13, 0.1, 0.13, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.25, 0.27, 0.25, SKIN, 0, 0.14, 0.01);
  // hair (swept back, black) + sideburns
  box(H, 0.27, 0.12, 0.27, BLACK, 0, 0.26, -0.005);
  box(H, 0.27, 0.2, 0.07, BLACK, 0, 0.18, -0.12);
  box(H, 0.04, 0.18, 0.22, BLACK, 0.135, 0.17, -0.02);
  box(H, 0.04, 0.18, 0.22, BLACK, -0.135, 0.17, -0.02);
  box(H, 0.035, 0.14, 0.05, BLACK, 0.125, 0.1, 0.09);
  box(H, 0.035, 0.14, 0.05, BLACK, -0.125, 0.1, 0.09);
  box(H, 0.27, 0.05, 0.05, BLACK, 0, 0.255, 0.125); // fringe under hat
  // sharp hawk eyes
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    box(H, 0.085, 0.026, 0.02, BLACK, sx * 0.063, 0.205, 0.14, 0, 0, sx * 0.34);
    box(H, 0.07, 0.04, 0.02, WHITE, sx * 0.063, 0.165, 0.138);
    eyes.push(box(H, 0.05, 0.04, 0.025, EYE, sx * 0.063, 0.165, 0.145));
    box(H, 0.014, 0.04, 0.028, BLACK, sx * 0.063, 0.165, 0.152);
    box(H, 0.075, 0.016, 0.02, BLACK, sx * 0.063, 0.19, 0.14, 0, 0, sx * 0.2); // upper lid
  }
  box(H, 0.035, 0.05, 0.03, SKIN_D, 0, 0.12, 0.145);
  box(H, 0.16, 0.03, 0.025, BLACK, 0, 0.088, 0.14); // moustache
  box(H, 0.05, 0.03, 0.02, BLACK, 0.08, 0.075, 0.138, 0, 0, -0.5);
  box(H, 0.05, 0.03, 0.02, BLACK, -0.08, 0.075, 0.138, 0, 0, 0.5);
  box(H, 0.07, 0.05, 0.03, BLACK, 0, 0.035, 0.14); // goatee
  box(H, 0.05, 0.02, 0.02, SKIN_D, 0, 0.062, 0.14);
  // iconic wide-brim hat with a great feather
  box(H, 0.64, 0.035, 0.6, HAT, 0, 0.3, 0);
  box(H, 0.12, 0.035, 0.5, HAT, 0.36, 0.33, 0, 0, 0, 0.28);
  box(H, 0.12, 0.035, 0.5, HAT, -0.36, 0.33, 0, 0, 0, -0.28);
  box(H, 0.5, 0.035, 0.12, HAT_L, 0, 0.325, 0.33, -0.2, 0, 0);
  box(H, 0.5, 0.035, 0.12, HAT, 0, 0.325, -0.33, 0.2, 0, 0);
  box(H, 0.32, 0.17, 0.32, HAT, 0, 0.4, 0);
  box(H, 0.29, 0.03, 0.29, HAT_L, 0, 0.495, 0);
  box(H, 0.335, 0.045, 0.335, BAND, 0, 0.35, 0);
  box(H, 0.05, 0.05, 0.02, GOLD, 0, 0.35, 0.17);
  const feather = new THREE.Group();
  feather.position.set(0.14, 0.42, -0.04);
  H.add(feather);
  box(feather, 0.04, 0.62, 0.15, FEATHER, 0.0, 0.3, -0.1, -0.45, 0, -0.35);
  box(feather, 0.03, 0.2, 0.12, FEATHER_T, 0.07, 0.62, -0.25, -0.6, 0, -0.55);
  box(feather, 0.02, 0.5, 0.05, BLACK, 0.0, 0.3, -0.09, -0.45, 0, -0.35);

  // ---- arms (black coat sleeves, crimson cuffs, gold trim) ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.2, 0.21, COAT, 0, -0.05, 0);
    box(a, 0.21, 0.3, 0.22, COAT, 0, -0.17, 0);
    box(a, 0.22, 0.035, 0.23, GOLD, 0, -0.31, 0);
    box(e, 0.14, 0.27, 0.14, COAT_D, 0, -0.12, 0);
    box(e, 0.17, 0.08, 0.17, LINING, 0, -0.2, 0);
    box(e, 0.18, 0.025, 0.18, GOLD, 0, -0.245, 0);
    box(h, 0.12, 0.13, 0.12, SKIN, 0, -0.06, 0);
    box(h, 0.03, 0.06, 0.06, SKIN, sg * 0.06, -0.04, 0.04);
  }
  // ---- legs: dark trousers, tall boots ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.21, 0.48, 0.23, PANTS, sg * 0.01, -0.22, 0);
    box(k, 0.2, 0.18, 0.22, PANTS, 0, -0.06, 0);
    box(k, 0.22, 0.28, 0.24, BOOT, 0, -0.26, 0);
    box(k, 0.24, 0.05, 0.26, BELT, 0, -0.14, 0);
    box(k, 0.04, 0.05, 0.02, GOLD, 0, -0.14, 0.135);
    box(f, 0.16, 0.08, 0.28, BOOT, 0, -0.04, 0.06);
  }

  // ---- Yoru (Kokutō) — colossal black blade with cross guard — worn across the back ----
  const yoru = buildSword(0x101014, 0xe0b440, 0x2b2f3a, 1.55, 'Yoru', 0x140a1c);
  yoru.blade.scale.y = 2.3;
  box(yoru.group, 0.015, 0.1, 1.45, toon(0x9aa3b8, 0x222233), 0, 0.075, 0.13 + 0.78);
  box(yoru.group, 0.38, 0.045, 0.045, GOLD, 0, 0, 0.12);
  box(yoru.group, 0.045, 0.3, 0.045, GOLD, 0, 0, 0.12);
  box(yoru.group, 0.07, 0.07, 0.07, GOLD, 0, 0, 0.12);
  const knife = buildSword(0x2a1a16, 0xe0b440, 0xcfd6e0, 0.34, 'Dao Thập Tự', 0x222a33);
  const spirit = new THREE.Group();
  const dummy = buildSword(0x000000, 0x000000, 0x000000, 0.05, 'none');
  spirit.add(dummy.group);
  spirit.visible = false;

  const anBack = new THREE.Group();
  anBack.position.set(-0.17, 0.4, -0.2);
  anBack.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0.42, -0.88, -0.22).normalize());
  J.chest.add(anBack);
  box(anBack, 0.06, 0.13, 1.58, toon(0x0c0c10), 0, 0, 0.13 + 0.79);
  box(anBack, 0.07, 0.14, 0.05, GOLD, 0, 0, 0.14);
  anBack.add(yoru.group);

  const anKnife = new THREE.Group();
  anKnife.position.set(0, 0.2, 0.16);
  anKnife.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0, -1, 0.15).normalize());
  J.chest.add(anKnife);
  anKnife.add(knife.group);

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.85, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8a1030, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.08);
  return { rig, swords: [yoru, knife, dummy], sheathAnchors: [anBack, anKnife], spirit, aura, tails: [], feather, coat, eyes };
}
