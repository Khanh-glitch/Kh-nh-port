import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface TramVuongModel extends HeroModel {
  /** ember seams that run along chest/arms — brightness follows Sát Khí and the heat of fire techniques */
  seamMat: THREE.MeshToonMaterial;
  eyeMat: THREE.MeshToonMaterial;
  fistR: THREE.Object3D;
  fistL: THREE.Object3D;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
  sash: THREE.Group;
}

/**
 * Trảm Vương — Quỷ Vương Đoạn Vật.
 * Ash-pale predator: scar-glyph seams that glow like cooling embers, a pair of curved bone horns, black split
 * hakama with a ragged crimson sash, wrapped forearms ending in bone claws. Original design.
 */
export function buildTramVuong(): TramVuongModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xd9c9bf), SKIN_D = toon(0xb09f95), SCAR = toon(0x2a1015);
  const HAIR = toon(0x3a0f18), HAIR_D = toon(0x24080f);
  const BONE = toon(0xe9e0cf), BONE_D = toon(0xb9ad98);
  const BLACK = toon(0x15111a), BLACK_L = toon(0x261f2b), RED = toon(0xa3182b), RED_D = toon(0x6b0f1d);
  const WRAP = toon(0x1c1620), WRAP_L = toon(0x352b3a);
  const SEAM = toon(0xff5a24, 0xd02a0a, true), EYE = toon(0xff2a3a, 0xff1030, true);

  // hips: split hakama, wide crimson sash, ragged tails
  box(J.hips, 0.42, 0.22, 0.26, BLACK, 0, -0.02, 0);
  box(J.hips, 0.46, 0.1, 0.3, RED, 0, 0.08, 0);
  box(J.hips, 0.08, 0.08, 0.04, BONE, 0, 0.08, 0.16);
  const sash = new THREE.Group(); sash.position.set(0, 0.04, -0.15); J.hips.add(sash);
  box(sash, 0.14, 0.62, 0.04, RED, -0.12, -0.32, 0, 0.14, 0, 0.05); box(sash, 0.1, 0.5, 0.04, RED_D, 0.12, -0.28, 0, 0.1, 0, -0.07); box(sash, 0.08, 0.34, 0.04, RED, 0.02, -0.5, 0, 0.18, 0, 0);
  box(J.hips, 0.2, 0.34, 0.08, BLACK_L, 0.2, -0.2, 0.06, 0, 0, 0.1); box(J.hips, 0.2, 0.34, 0.08, BLACK_L, -0.2, -0.2, 0.06, 0, 0, -0.1);

  // torso: bare, scarred, ember seams across abdomen and chest
  box(J.spine, 0.4, 0.3, 0.24, SKIN, 0, 0.12, 0);
  box(J.chest, 0.52, 0.4, 0.28, SKIN, 0, 0.15, 0);
  box(J.chest, 0.52, 0.08, 0.29, SKIN_D, 0, 0.0, 0);
  const seams: THREE.Mesh[] = [];
  seams.push(box(J.chest, 0.04, 0.34, 0.02, SEAM, 0, 0.16, 0.145)); seams.push(box(J.chest, 0.34, 0.035, 0.02, SEAM, 0, 0.26, 0.145));
  seams.push(box(J.chest, 0.24, 0.03, 0.02, SEAM, 0.0, 0.1, 0.146, 0, 0, 0.5)); seams.push(box(J.chest, 0.24, 0.03, 0.02, SEAM, 0.0, 0.1, 0.146, 0, 0, -0.5));
  for (let i = 0; i < 3; i++) seams.push(box(J.spine, 0.28 - i * 0.05, 0.03, 0.02, SEAM, 0, 0.2 - i * 0.07, 0.125));
  // black open haori draped on shoulders + bone spurs
  for (const s of [-1, 1]) {
    box(J.chest, 0.2, 0.14, 0.32, BLACK, s * 0.32, 0.36, 0, 0, 0, -s * 0.25);
    box(J.chest, 0.06, 0.2, 0.06, BONE, s * 0.4, 0.5, -0.02, 0, 0, -s * 0.5); box(J.chest, 0.05, 0.12, 0.05, BONE_D, s * 0.47, 0.58, -0.02, 0, 0, -s * 0.9);
    box(J.chest, 0.08, 0.34, 0.04, BLACK, s * 0.17, 0.16, 0.15);
  }
  box(J.chest, 0.44, 0.1, 0.3, BLACK_L, 0, 0.4, -0.02);

  // head: sharp face, scar lines, red eyes, short wild crimson-black hair, twin curved bone horns
  box(J.neck, 0.16, 0.12, 0.16, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.28, 0.3, 0.28, SKIN, 0, 0.15, 0); box(H, 0.28, 0.08, 0.29, SKIN_D, 0, 0.02, 0);
  box(H, 0.31, 0.12, 0.31, HAIR, 0, 0.32, -0.01); box(H, 0.3, 0.22, 0.08, HAIR, 0, 0.18, -0.16);
  for (const [x, z, h, tilt] of [[-0.11, 0.05, 0.14, 0.3], [0.1, 0.05, 0.16, -0.3], [0, 0.1, 0.12, 0], [-0.04, -0.08, 0.2, 0.1], [0.07, -0.08, 0.18, -0.2]] as const) box(H, 0.07, h, 0.07, HAIR_D, x, 0.4 + h / 2 - 0.08, z, -0.3, 0, tilt);
  // horns: stacked, curving up and back
  for (const s of [-1, 1]) { box(H, 0.06, 0.12, 0.06, BONE, s * 0.15, 0.38, -0.02, 0, 0, -s * 0.5); box(H, 0.05, 0.14, 0.05, BONE, s * 0.22, 0.48, -0.05, -0.3, 0, -s * 0.9); box(H, 0.035, 0.1, 0.035, BONE_D, s * 0.3, 0.57, -0.1, -0.5, 0, -s * 1.3); }
  box(H, 0.07, 0.035, 0.03, EYE, -0.075, 0.185, 0.145); box(H, 0.07, 0.035, 0.03, EYE, 0.075, 0.185, 0.145);
  box(H, 0.3, 0.035, 0.03, SCAR, 0, 0.225, 0.145, 0, 0, 0.0);
  box(H, 0.02, 0.1, 0.03, SCAR, -0.07, 0.07, 0.145); box(H, 0.02, 0.1, 0.03, SCAR, 0.07, 0.07, 0.145);
  box(H, 0.08, 0.02, 0.03, SCAR, 0, 0.06, 0.15);

  // arms: wrapped forearms, ember seams along the biceps, bone claws on the knuckles
  let fistR!: THREE.Object3D, fistL!: THREE.Object3D;
  const mkArm = (s: 'L' | 'R') => {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.3, 0.2, SKIN, 0, -0.14, 0); box(a, 0.03, 0.26, 0.03, SEAM, sg * 0.1, -0.14, 0.02);
    box(e, 0.19, 0.12, 0.19, SKIN_D, 0, -0.06, 0);
    box(e, 0.23, 0.3, 0.23, WRAP, 0, -0.2, 0); for (let i = 0; i < 4; i++) box(e, 0.245, 0.03, 0.245, WRAP_L, 0, -0.1 - i * 0.06, 0, 0, 0.3, 0);
    box(h, 0.2, 0.16, 0.2, SKIN, 0, -0.08, 0); box(h, 0.22, 0.05, 0.22, WRAP, 0, -0.01, 0);
    for (let i = 0; i < 3; i++) box(h, 0.03, 0.09, 0.03, BONE, -0.06 + i * 0.06, -0.19, 0.08, 0.5, 0, 0);
    const f = new THREE.Object3D(); f.position.set(0, -0.15, 0.04); h.add(f); return f;
  };
  fistL = mkArm('L'); fistR = mkArm('R');

  // legs: loose hakama bound at the shin, bare feet with a bone anklet
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.24, 0.42, 0.26, BLACK, 0, -0.2, 0); box(t, 0.26, 0.05, 0.28, RED_D, 0, -0.06, 0);
    box(k, 0.2, 0.42, 0.22, BLACK_L, 0, -0.2, 0); box(k, 0.22, 0.06, 0.24, WRAP, 0, -0.34, 0);
    box(f, 0.18, 0.1, 0.32, SKIN, 0, -0.03, 0.05); box(f, 0.2, 0.03, 0.08, BONE, 0, -0.01, 0.2);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.16); f.add(ft); return ft;
  };
  const footL = mkLeg('L'), footR = mkLeg('R');

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'claw'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3b22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1; rig.root.add(aura);
  rig.root.scale.setScalar(1.22);
  void seams;

  return { rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], seamMat: SEAM, eyeMat: EYE, fistR, fistL, footR, footL, sash };
}
