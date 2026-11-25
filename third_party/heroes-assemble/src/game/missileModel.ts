import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface MissileModel extends HeroModel {
  tie: THREE.Group; hair: THREE.Group; podL: THREE.Group; podR: THREE.Group; muzzleL: THREE.Object3D; muzzleR: THREE.Object3D;
  antenna: THREE.Group; coat: THREE.Group; eyes: THREE.Mesh[]; lamps: THREE.MeshToonMaterial[];
}

const Z = new THREE.Vector3(0, 0, 1);

/**
 * "Missile President" — an original, fictional commander-in-chief: a broad, swaggering figure in a navy field coat with gold
 * epaulettes, a very long crimson tie, a golden swept pompadour, a tactical headset and two shoulder-mounted missile pods.
 * Built on the same voxel rig as every other fighter.
 */
export function buildMissile(): MissileModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xe4a47c), SKIN_D = toon(0xc4825c), HAIR = toon(0xf1c453), HAIR_D = toon(0xc99a2c), WHITE = toon(0xf4f1ea), GREY = toon(0xaab2bd), DGREY = toon(0x4b5360);
  const NAVY = toon(0x14284e), NAVY_L = toon(0x213c70), NAVY_D = toon(0x0b1630), RED = toon(0xc4182a), RED_D = toon(0x8a1020), GOLD = toon(0xf0c040, 0x4a3600), GOLD_D = toon(0xb98a20);
  const BLACK = toon(0x0d0d12), OLIVE = toon(0x4d5a3a), OLIVE_D = toon(0x39432b), BOOT = toon(0x15110f), EYE = toon(0x6cc7ff, 0x143a60);
  const lamps: THREE.MeshToonMaterial[] = [];
  const LAMP = () => { const m = toon(0xff3a2a, 0x7a0e08, true); m.userData.mp = 'lamp'; lamps.push(m); return m; };

  // ---- hips: trousers with a red stripe, a heavy belt and a gold star buckle ----
  box(J.hips, 0.44, 0.24, 0.3, NAVY_D, 0, -0.02, 0);
  box(J.hips, 0.48, 0.12, 0.33, BLACK, 0, 0.08, 0);
  box(J.hips, 0.16, 0.12, 0.04, GOLD, 0, 0.08, 0.18); box(J.hips, 0.06, 0.06, 0.05, RED, 0, 0.08, 0.2);
  // coat skirts (swing)
  const coat = new THREE.Group(); coat.position.set(0, 0.04, -0.16); J.hips.add(coat);
  box(coat, 0.54, 0.62, 0.06, NAVY, 0, -0.3, -0.02); box(coat, 0.54, 0.04, 0.07, GOLD_D, 0, -0.6, -0.02); box(coat, 0.06, 0.55, 0.07, NAVY_D, 0, -0.28, -0.04);
  for (const sx of [-1, 1]) { box(J.hips, 0.08, 0.5, 0.33, NAVY, sx * 0.25, -0.25, 0); box(J.hips, 0.085, 0.04, 0.34, GOLD_D, sx * 0.25, -0.49, 0); }
  // ---- abdomen & chest: broad chest, double-breasted, white shirt, crimson tie ----
  box(J.spine, 0.4, 0.3, 0.26, NAVY_D, 0, 0.12, 0);
  box(J.spine, 0.2, 0.28, 0.02, WHITE, 0, 0.12, 0.135);
  box(J.chest, 0.56, 0.38, 0.3, NAVY, 0, 0.15, 0);
  box(J.chest, 0.19, 0.3, 0.02, WHITE, 0, 0.2, 0.155);
  box(J.chest, 0.2, 0.36, 0.05, NAVY_L, 0.17, 0.14, 0.14, 0, 0, 0.05); box(J.chest, 0.2, 0.36, 0.05, NAVY_L, -0.17, 0.14, 0.14, 0, 0, -0.05);
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) box(J.chest, 0.04, 0.04, 0.03, GOLD, sx * 0.14, 0.03 + i * 0.1, 0.17);
  box(J.chest, 0.62, 0.11, 0.35, NAVY, 0, 0.32, 0);
  box(J.chest, 0.58, 0.4, 0.09, NAVY_D, 0, 0.15, -0.15);
  box(J.chest, 0.07, 0.07, 0.03, GOLD, -0.18, 0.28, 0.17); box(J.chest, 0.05, 0.05, 0.03, RED, -0.18, 0.2, 0.17); box(J.chest, 0.05, 0.05, 0.03, toon(0x2a58c8), -0.12, 0.2, 0.17); // ribbons
  // collar and the long tie
  box(J.chest, 0.3, 0.07, 0.31, WHITE, 0, 0.38, 0.0);
  const tie = new THREE.Group(); tie.position.set(0, 0.36, 0.17); J.chest.add(tie);
  box(tie, 0.07, 0.07, 0.03, RED_D, 0, 0.0, 0); box(tie, 0.08, 0.3, 0.03, RED, 0, -0.17, 0.005); box(tie, 0.13, 0.44, 0.03, RED, 0, -0.5, 0.01); box(tie, 0.07, 0.28, 0.035, RED_D, 0, -0.62, 0.015);
  box(tie, 0.1, 0.025, 0.04, GOLD, 0, -0.3, 0.02);
  // ---- neck & head ----
  box(J.neck, 0.15, 0.1, 0.15, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.28, 0.28, 0.27, SKIN, 0, 0.14, 0.01);
  box(H, 0.3, 0.1, 0.1, SKIN, 0, 0.04, 0.07); // strong jaw
  // golden swept pompadour (a bobbing group)
  const hair = new THREE.Group(); hair.position.set(0, 0.28, 0.02); H.add(hair);
  box(hair, 0.32, 0.12, 0.31, HAIR, 0, 0.03, 0); box(hair, 0.3, 0.1, 0.18, HAIR, 0, 0.1, 0.1, -0.35, 0, 0); box(hair, 0.24, 0.08, 0.14, HAIR_D, 0, 0.14, 0.14, -0.5, 0, 0);
  box(hair, 0.34, 0.2, 0.08, HAIR, 0, -0.06, -0.14); box(hair, 0.05, 0.16, 0.24, HAIR, 0.17, -0.08, -0.02); box(hair, 0.05, 0.16, 0.24, HAIR, -0.17, -0.08, -0.02);
  box(hair, 0.26, 0.05, 0.3, HAIR_D, 0, 0.0, 0.05, 0, 0.2, 0);
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    box(H, 0.1, 0.03, 0.03, HAIR_D, sx * 0.07, 0.215, 0.145, 0, 0, sx * -0.12);        // brows
    box(H, 0.07, 0.04, 0.02, WHITE, sx * 0.068, 0.17, 0.138);
    eyes.push(box(H, 0.04, 0.035, 0.025, EYE, sx * 0.07, 0.17, 0.148));
    box(H, 0.085, 0.015, 0.02, SKIN_D, sx * 0.07, 0.19, 0.142);                        // confident squint
  }
  box(H, 0.045, 0.07, 0.04, SKIN_D, 0, 0.12, 0.15);
  box(H, 0.14, 0.03, 0.03, toon(0x8a3a30), 0, 0.075, 0.143); box(H, 0.05, 0.03, 0.03, toon(0x8a3a30), 0.09, 0.09, 0.14, 0, 0, 0.5); // smirk
  // tactical headset with boom mic
  box(H, 0.04, 0.12, 0.12, BLACK, 0.15, 0.15, 0.0); box(H, 0.34, 0.03, 0.04, BLACK, 0, 0.3, -0.04);
  box(H, 0.03, 0.03, 0.17, BLACK, 0.15, 0.09, 0.1, 0, 0.5, 0); box(H, 0.05, 0.05, 0.05, GREY, 0.2, 0.08, 0.18);
  box(H, 0.02, 0.02, 0.02, LAMP(), 0.17, 0.2, 0.0);
  // ---- arms: navy sleeves with rank stripes, gold epaulettes with fringe, white gloves ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.25, 0.2, 0.27, NAVY, 0, -0.04, 0);
    box(a, 0.3, 0.05, 0.3, GOLD, sg * 0.02, 0.08, 0); box(a, 0.28, 0.025, 0.28, RED, sg * 0.02, 0.05, 0);
    for (let i = 0; i < 5; i++) box(a, 0.02, 0.08, 0.02, GOLD, sg * 0.02 + (i - 2) * 0.05, 0.02, 0.15);
    box(a, 0.22, 0.3, 0.24, NAVY, 0, -0.18, 0); box(a, 0.23, 0.025, 0.25, GOLD, 0, -0.2, 0); box(a, 0.23, 0.025, 0.25, GOLD, 0, -0.25, 0);
    box(e, 0.16, 0.27, 0.16, NAVY_L, 0, -0.12, 0); box(e, 0.17, 0.04, 0.17, WHITE, 0, -0.26, 0);
    box(h, 0.14, 0.14, 0.14, WHITE, 0, -0.06, 0);
  }
  // ---- legs: stripe trousers, shining boots ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.24, 0.48, 0.26, NAVY_D, sg * 0.01, -0.22, 0); box(t, 0.03, 0.46, 0.27, RED, sg * 0.125, -0.22, 0);
    box(k, 0.23, 0.18, 0.25, NAVY_D, 0, -0.06, 0); box(k, 0.03, 0.18, 0.26, RED, sg * 0.12, -0.06, 0);
    box(k, 0.24, 0.28, 0.26, BOOT, 0, -0.26, 0); box(k, 0.26, 0.04, 0.28, GOLD_D, 0, -0.14, 0);
    box(f, 0.19, 0.09, 0.32, BOOT, 0, -0.04, 0.08); box(f, 0.17, 0.02, 0.2, DGREY, 0, 0.01, 0.12);
  }
  // ---- shoulder-mounted missile pods ----
  const pod = (sg: number) => {
    const g = new THREE.Group(); g.position.set(sg * 0.3, 0.46, -0.04); J.chest.add(g);
    box(g, 0.3, 0.3, 0.62, OLIVE, 0, 0, -0.05); box(g, 0.32, 0.04, 0.64, OLIVE_D, 0, 0.17, -0.05); box(g, 0.1, 0.1, 0.1, DGREY, 0, -0.02, -0.4);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { box(g, 0.07, 0.07, 0.04, BLACK, -0.09 + c * 0.09, -0.06 + r * 0.1, 0.27); box(g, 0.05, 0.05, 0.05, RED, -0.09 + c * 0.09, -0.06 + r * 0.1, 0.24); }
    box(g, 0.32, 0.03, 0.04, WHITE, 0, 0.0, 0.2); box(g, 0.04, 0.05, 0.03, LAMP(), sg * 0.1, 0.19, 0.0);
    const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, 0.32); g.add(muzzle);
    return { g, muzzle };
  };
  const pL = pod(1), pR = pod(-1);
  // ---- radio backpack + antenna ----
  const antenna = new THREE.Group(); antenna.position.set(0.1, 0.1, -0.2); J.chest.add(antenna);
  box(J.chest, 0.3, 0.34, 0.12, OLIVE_D, 0, 0.14, -0.24); box(J.chest, 0.24, 0.08, 0.06, DGREY, 0, 0.24, -0.31);
  box(antenna, 0.015, 0.9, 0.015, GREY, 0, 0.45, 0); box(antenna, 0.07, 0.07, 0.02, GOLD, 0, 0.92, 0, 0, 0, 0.78); box(antenna, 0.07, 0.07, 0.02, GOLD, 0, 0.92, 0, 0, 0, 0);

  // ---- command baton (a gold pointer with a red star) ----
  const baton = buildSword(0x15110f, 0xf0c040, 0xf0c040, 0.5, 'Gậy Chỉ Huy', 0x3a2a00);
  box(baton.group, 0.07, 0.07, 0.07, RED, 0, 0, 0.7); box(baton.group, 0.12, 0.025, 0.025, RED, 0, 0, 0.7); box(baton.group, 0.025, 0.12, 0.025, RED, 0, 0, 0.7);
  const dummy = buildSword(0, 0, 0, 0.02, 'none'); dummy.group.visible = false;
  const spiritSword = buildSword(0, 0, 0, 0.02, 'none'); const spirit = new THREE.Group(); spirit.add(spiritSword.group); spirit.visible = false;
  const anHip = new THREE.Group(); anHip.position.set(-0.24, -0.05, 0.05); J.hips.add(anHip);
  anHip.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0.15, -1, 0.1).normalize());
  const anHip2 = new THREE.Group(); anHip2.position.set(0.24, -0.05, 0.0); J.hips.add(anHip2);

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.9, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1; rig.root.add(aura);
  rig.root.scale.setScalar(1.1);
  return { rig, swords: [baton, dummy, spiritSword], sheathAnchors: [anHip, anHip2], spirit, aura, tails: [], tie, hair, podL: pL.g, podR: pR.g, muzzleL: pL.muzzle, muzzleR: pR.muzzle, antenna, coat, eyes, lamps };
}
