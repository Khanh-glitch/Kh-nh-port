import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface HancockModel extends HeroModel {
  /** emissive heart gem + eyes: brightness follows Mị Lực and the gaze charge */
  gemMat: THREE.MeshToonMaterial;
  eyeMat: THREE.MeshToonMaterial;
  hair: THREE.Group;
  cape: THREE.Group;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
  kneeRTip: THREE.Object3D;
  hands: { R: THREE.Object3D; L: THREE.Object3D };
  eyeAnchor: THREE.Object3D;
  crown: THREE.Group;
}

/**
 * Hanquin — Nữ Vương Hóa Thạch (original design inspired by an empress-warrior archetype).
 * Tall and regal: waist-length blue-black hair under a gold diadem crowned with a heart-shaped rose gem,
 * a crimson halter with gold filigree, a high-slit skirt, a violet royal mantle that flares behind her,
 * and gold-heeled boots built for kicking. Voxel pixel-art proportions, elongated by a taller root scale.
 */
export function buildHancock(): HancockModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xf0c0a0), SKIN_D = toon(0xd29a7c), SKIN_L = toon(0xfbd6bc);
  const HAIR = toon(0x16102c), HAIR_D = toon(0x0b0818), HAIR_L = toon(0x2c2250);
  const CRIM = toon(0xc41e4f), CRIM_D = toon(0x8a1038), ROSE = toon(0xff6fa8), WINE = toon(0x5b0f2e);
  const GOLD = toon(0xf4c64a), GOLD_D = toon(0xb98a22), GOLD_L = toon(0xffe58a);
  const VIOL = toon(0x4a1d7c), VIOL_D = toon(0x2e1050), VIOL_L = toon(0x7a3fc0);
  const BLACK = toon(0x14101c);
  const GEM = toon(0xff5fb0, 0xff3a96, true), EYE = toon(0xff7ac8, 0xff4aa8, true), LIP = toon(0xd02a62);

  // hips: high-slit skirt, golden hip chain, rose sash
  box(J.hips, 0.4, 0.2, 0.26, CRIM, 0, -0.02, 0);
  box(J.hips, 0.44, 0.07, 0.29, GOLD, 0, 0.08, 0);
  box(J.hips, 0.08, 0.08, 0.04, GEM, 0, 0.08, 0.16);
  box(J.hips, 0.2, 0.46, 0.05, CRIM_D, -0.1, -0.22, 0.14, -0.12, 0, 0.06);   // front panel, slit at the right
  box(J.hips, 0.2, 0.38, 0.05, CRIM, 0.13, -0.18, 0.14, -0.1, 0, -0.1);
  box(J.hips, 0.44, 0.5, 0.05, CRIM_D, 0, -0.24, -0.15, 0.12, 0, 0);
  for (let i = 0; i < 4; i++) box(J.hips, 0.05, 0.05, 0.05, GOLD_L, -0.17 + i * 0.11, -0.02 - Math.abs(i - 1.5) * 0.02, 0.17);

  // torso: bare midriff, crimson halter bodice with gold filigree and a heart brooch
  box(J.spine, 0.34, 0.3, 0.22, SKIN, 0, 0.12, 0);
  box(J.spine, 0.05, 0.05, 0.02, GOLD, 0, 0.1, 0.115);
  box(J.chest, 0.44, 0.36, 0.26, CRIM, 0, 0.15, 0);
  box(J.chest, 0.46, 0.05, 0.27, GOLD, 0, 0.02, 0);
  box(J.chest, 0.46, 0.05, 0.27, GOLD, 0, 0.3, 0);
  box(J.chest, 0.1, 0.1, 0.03, GEM, 0, 0.19, 0.145); box(J.chest, 0.06, 0.06, 0.03, GEM, -0.055, 0.25, 0.145); box(J.chest, 0.06, 0.06, 0.03, GEM, 0.055, 0.25, 0.145);
  box(J.chest, 0.12, 0.22, 0.02, GOLD_D, -0.14, 0.17, 0.138, 0, 0, 0.2); box(J.chest, 0.12, 0.22, 0.02, GOLD_D, 0.14, 0.17, 0.138, 0, 0, -0.2);
  box(J.chest, 0.4, 0.1, 0.1, SKIN_L, 0, 0.36, 0.05);   // collarbone / shoulders
  box(J.chest, 0.3, 0.12, 0.2, SKIN, 0, 0.4, -0.02);
  // gold collar rising behind the neck
  box(J.chest, 0.4, 0.2, 0.05, GOLD, 0, 0.5, -0.16, -0.25, 0, 0); box(J.chest, 0.26, 0.14, 0.05, GOLD_L, 0, 0.62, -0.2, -0.4, 0, 0);

  // royal mantle: violet cloth hanging from the collar, flares with speed
  const cape = new THREE.Group(); cape.position.set(0, 0.34, -0.17); J.chest.add(cape);
  box(cape, 0.62, 0.7, 0.05, VIOL, 0, -0.35, -0.02, 0.1, 0, 0); box(cape, 0.5, 0.5, 0.05, VIOL_D, 0, -0.84, -0.06, 0.18, 0, 0);
  box(cape, 0.62, 0.05, 0.06, GOLD, 0, -0.02, -0.02); box(cape, 0.12, 0.8, 0.055, VIOL_L, 0, -0.45, -0.025, 0.1, 0, 0);
  box(cape, 0.16, 0.16, 0.06, GOLD, -0.2, -0.1, -0.03); box(cape, 0.16, 0.16, 0.06, GOLD, 0.2, -0.1, -0.03);
  for (let i = 0; i < 5; i++) box(cape, 0.09, 0.14, 0.05, GOLD_D, -0.2 + i * 0.1, -1.1, -0.09, 0.2, 0, 0);

  // neck & head
  box(J.neck, 0.14, 0.12, 0.14, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.27, 0.3, 0.27, SKIN, 0, 0.15, 0); box(H, 0.25, 0.07, 0.27, SKIN_D, 0, 0.02, 0.005);
  // face: long lashes, gem-pink eyes, small crimson lips
  box(H, 0.07, 0.035, 0.03, EYE, -0.07, 0.185, 0.14); box(H, 0.07, 0.035, 0.03, EYE, 0.07, 0.185, 0.14);
  box(H, 0.1, 0.02, 0.03, BLACK, -0.075, 0.215, 0.141, 0, 0, 0.18); box(H, 0.1, 0.02, 0.03, BLACK, 0.075, 0.215, 0.141, 0, 0, -0.18);
  box(H, 0.05, 0.015, 0.03, LIP, 0, 0.07, 0.145); box(H, 0.012, 0.025, 0.02, SKIN_D, 0, 0.12, 0.15);
  // hair: crown cap, sweeping bangs, a waist-length curtain that sways
  box(H, 0.3, 0.12, 0.3, HAIR, 0, 0.31, -0.005); box(H, 0.3, 0.26, 0.08, HAIR, 0, 0.17, -0.15);
  box(H, 0.1, 0.18, 0.06, HAIR, -0.14, 0.2, 0.1, 0, 0, 0.1); box(H, 0.1, 0.18, 0.06, HAIR, 0.14, 0.2, 0.1, 0, 0, -0.1);
  box(H, 0.14, 0.05, 0.05, HAIR_L, 0.03, 0.28, 0.14, 0, 0, -0.35);
  const hair = new THREE.Group(); hair.position.set(0, 0.3, -0.17); H.add(hair);
  box(hair, 0.3, 0.7, 0.08, HAIR, 0, -0.35, 0); box(hair, 0.24, 0.5, 0.08, HAIR_D, 0, -0.9, 0.0); box(hair, 0.16, 0.34, 0.07, HAIR, 0, -1.28, 0.0);
  box(hair, 0.05, 0.9, 0.082, HAIR_L, 0.08, -0.5, 0.01); box(hair, 0.4, 0.06, 0.1, GOLD, 0, -0.62, 0);
  // diadem with a heart-shaped rose gem and two golden snake-scale wings
  const crown = new THREE.Group(); crown.position.set(0, 0.33, 0.1); H.add(crown);
  box(crown, 0.3, 0.05, 0.1, GOLD, 0, 0, 0); box(crown, 0.1, 0.1, 0.06, GOLD_L, 0, 0.07, 0.01);
  box(crown, 0.07, 0.07, 0.05, GEM, 0, 0.09, 0.04); box(crown, 0.05, 0.05, 0.05, GEM, -0.045, 0.14, 0.04); box(crown, 0.05, 0.05, 0.05, GEM, 0.045, 0.14, 0.04);
  for (const s of [-1, 1]) { box(crown, 0.09, 0.05, 0.06, GOLD, s * 0.18, 0.05, -0.02, 0, 0, s * 0.5); box(crown, 0.08, 0.05, 0.06, GOLD_D, s * 0.25, 0.1, -0.04, 0, 0, s * 0.9); }
  for (const s of [-1, 1]) { box(H, 0.04, 0.12, 0.04, GOLD, s * 0.145, 0.06, 0.02); box(H, 0.07, 0.07, 0.04, GEM, s * 0.145, -0.02, 0.02); }

  // arms: slender, gold armlets, long violet fingerless gloves
  const hands = {} as { R: THREE.Object3D; L: THREE.Object3D };
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.15, 0.1, 0.16, CRIM, 0, -0.02, 0); box(a, 0.13, 0.3, 0.14, SKIN, 0, -0.16, 0);
    box(a, 0.15, 0.04, 0.16, GOLD, 0, -0.26, 0); box(a, 0.05, 0.08, 0.05, GEM, sg * 0.08, -0.26, 0);
    box(e, 0.12, 0.28, 0.13, SKIN, 0, -0.14, 0);
    box(e, 0.14, 0.14, 0.15, VIOL, 0, -0.2, 0); box(e, 0.15, 0.03, 0.16, GOLD, 0, -0.12, 0);
    box(h, 0.12, 0.14, 0.12, SKIN_L, 0, -0.07, 0); box(h, 0.13, 0.04, 0.13, VIOL, 0, -0.01, 0);
    const t = new THREE.Object3D(); t.position.set(0, -0.14, 0.03); h.add(t); hands[s] = t;
  }

  // legs: long and strong; thigh-high violet boots with gold trim, tall gold heels
  let footR!: THREE.Object3D, footL!: THREE.Object3D, kneeRTip!: THREE.Object3D;
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.19, 0.46, 0.2, SKIN, 0, -0.22, 0); box(t, 0.2, 0.05, 0.21, WINE, 0, -0.04, 0);
    box(t, 0.21, 0.2, 0.22, VIOL, 0, -0.38, 0); box(t, 0.22, 0.03, 0.23, GOLD, 0, -0.28, 0);
    box(k, 0.19, 0.44, 0.2, VIOL, 0, -0.21, 0); box(k, 0.2, 0.04, 0.21, GOLD, 0, -0.04, 0); box(k, 0.2, 0.04, 0.21, GOLD, 0, -0.36, 0);
    box(k, 0.1, 0.1, 0.05, GEM, 0, -0.1, 0.11);
    box(f, 0.17, 0.1, 0.3, VIOL_D, 0, -0.04, 0.06); box(f, 0.18, 0.03, 0.1, GOLD, 0, -0.005, 0.18); box(f, 0.14, 0.14, 0.07, GOLD_D, 0, -0.08, -0.08);
    const tip = new THREE.Object3D(); tip.position.set(0, -0.06, 0.2); f.add(tip);
    const kn = new THREE.Object3D(); kn.position.set(0, -0.02, 0.12); k.add(kn);
    if (s === 'R') { footR = tip; kneeRTip = kn; } else footL = tip;
  }
  const eyeAnchor = new THREE.Object3D(); eyeAnchor.position.set(0, 0.185, 0.16); H.add(eyeAnchor);

  // engine dummies (she fights bare-handed, with a fan of heart energy)
  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'none'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff5fb0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.2; aura.userData.noGhost = true; rig.root.add(aura);
  rig.root.scale.setScalar(1.3);

  return { rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], gemMat: GEM, eyeMat: EYE, hair, cape, footR, footL, kneeRTip, hands, eyeAnchor, crown };
}
