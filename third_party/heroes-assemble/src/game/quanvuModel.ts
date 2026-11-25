import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel, type Sword } from './models';

export interface QuanVuModel extends HeroModel {
  beard: THREE.Group; cape: THREE.Group; sash: THREE.Group; tassel: THREE.Group; ties: THREE.Group;
  eyes: THREE.Mesh[]; bladeMat: THREE.MeshToonMaterial; dragonGlow: THREE.MeshToonMaterial[]; glaive: Sword;
}

const Z = new THREE.Vector3(0, 0, 1);

/**
 * Quan Vũ — "Võ Thánh". Voxel-built on the shared rig. Deep-jade war robe with gold dragon-scale lamellar, a very long black
 * beard (a physics-driven group), red-bronze face with phoenix eyes, and the Thanh Long Đao: a crescent blade clasped by a
 * dragon jaw, a red tassel and a counter-weight spike — original geometry, tall enough to dominate any duelling space.
 */
export function buildQuanVu(): QuanVuModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xb9553a), SKIN_D = toon(0x93402c), BLACK = toon(0x0c0b0d), BROW = toon(0x050405);
  const JADE = toon(0x14654a), JADE_D = toon(0x0c4533), JADE_L = toon(0x1f8a63), GOLD = toon(0xe5b94a, 0x4a3300), GOLD_D = toon(0xb98a2a);
  const RED = toon(0xa81f1c), WHITE = toon(0xefe9d8), LEATHER = toon(0x3a2517), IRON = toon(0x3b4650), IRON_L = toon(0x6b7c88);
  const EYE = toon(0xfff2c0, 0x80601a);
  const glowMats: THREE.MeshToonMaterial[] = [];
  const GLOW = () => { const m = toon(0x35ffb6, 0x0a6a48, true); m.userData.qv = 'glow'; glowMats.push(m); return m; };

  // ---- hips / skirt (tassets) ----
  box(J.hips, 0.4, 0.22, 0.27, JADE_D, 0, -0.02, 0);
  box(J.hips, 0.45, 0.13, 0.3, LEATHER, 0, 0.08, 0);
  box(J.hips, 0.2, 0.15, 0.04, GOLD, 0, 0.08, 0.16);
  box(J.hips, 0.08, 0.09, 0.05, GLOW(), 0, 0.08, 0.185);
  for (const sx of [-1, 1]) {
    box(J.hips, 0.2, 0.46, 0.05, JADE, sx * 0.13, -0.3, 0.15, -0.08, 0, sx * 0.06);
    box(J.hips, 0.2, 0.035, 0.055, GOLD, sx * 0.13, -0.52, 0.16, -0.08, 0, sx * 0.06);
    box(J.hips, 0.06, 0.4, 0.28, JADE_D, sx * 0.23, -0.27, 0, 0, 0, sx * 0.1);
  }
  box(J.hips, 0.12, 0.5, 0.045, RED, 0, -0.28, 0.17, -0.06, 0, 0);
  box(J.hips, 0.5, 0.62, 0.05, JADE_D, 0, -0.3, -0.16, 0.1, 0, 0);
  // ---- abdomen & chest: lamellar armour over a jade robe ----
  box(J.spine, 0.35, 0.27, 0.23, JADE_D, 0, 0.12, 0);
  box(J.spine, 0.37, 0.05, 0.25, GOLD, 0, 0.0, 0);
  for (let i = 0; i < 3; i++) box(J.spine, 0.31, 0.06, 0.03, i % 2 ? GOLD_D : GOLD, 0, 0.06 + i * 0.075, 0.125);
  box(J.chest, 0.5, 0.34, 0.27, JADE, 0, 0.15, 0);
  box(J.chest, 0.4, 0.3, 0.04, JADE_L, 0, 0.16, 0.14);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) box(J.chest, 0.07, 0.055, 0.03, (r + c) % 2 ? GOLD : GOLD_D, -0.12 + c * 0.08, 0.06 + r * 0.075, 0.165);
  box(J.chest, 0.07, 0.07, 0.04, GLOW(), 0, 0.3, 0.16);
  box(J.chest, 0.52, 0.36, 0.08, JADE_D, 0, 0.15, -0.13);
  box(J.chest, 0.12, 0.14, 0.03, GOLD, 0, 0.2, -0.17); // back dragon crest
  box(J.chest, 0.06, 0.28, 0.03, GOLD, 0, 0.12, -0.17);
  box(J.chest, 0.62, 0.1, 0.32, JADE_D, 0, 0.31, 0);
  box(J.chest, 0.3, 0.07, 0.3, GOLD, 0, 0.38, 0); // gorget
  // ---- neck & head ----
  box(J.neck, 0.14, 0.1, 0.14, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.27, 0.28, 0.26, SKIN, 0, 0.14, 0.01);
  box(H, 0.28, 0.07, 0.04, SKIN_D, 0, 0.25, 0.135); // heavy brow plane
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    box(H, 0.1, 0.03, 0.03, BROW, sx * 0.07, 0.215, 0.145, 0, 0, sx * -0.38); // thick upswept brows
    box(H, 0.075, 0.025, 0.02, WHITE, sx * 0.07, 0.17, 0.138);
    eyes.push(box(H, 0.035, 0.02, 0.025, EYE, sx * 0.075, 0.17, 0.148)); // narrow phoenix eyes
    box(H, 0.085, 0.012, 0.02, BLACK, sx * 0.07, 0.185, 0.143, 0, 0, sx * -0.18);
  }
  box(H, 0.04, 0.07, 0.04, SKIN_D, 0, 0.14, 0.15);
  box(H, 0.2, 0.05, 0.04, BLACK, 0, 0.088, 0.145); // moustache
  box(H, 0.07, 0.045, 0.04, BLACK, 0.11, 0.08, 0.14, 0, 0, -0.5); box(H, 0.07, 0.045, 0.04, BLACK, -0.11, 0.08, 0.14, 0, 0, 0.5);
  // headband / jade cap with gold plate and trailing ties
  box(H, 0.3, 0.1, 0.3, JADE_D, 0, 0.3, 0.0);
  box(H, 0.26, 0.09, 0.26, JADE, 0, 0.38, -0.01);
  box(H, 0.08, 0.1, 0.03, GOLD, 0, 0.3, 0.16);
  box(H, 0.04, 0.04, 0.04, GLOW(), 0, 0.3, 0.18);
  box(H, 0.3, 0.05, 0.3, BLACK, 0, 0.24, -0.02); // hairline
  const ties = new THREE.Group(); ties.position.set(0, 0.28, -0.16); H.add(ties);
  box(ties, 0.07, 0.5, 0.025, JADE_L, 0.06, -0.25, -0.02); box(ties, 0.07, 0.42, 0.025, JADE, -0.06, -0.21, -0.03);
  // THE BEARD — layered, long, swings with the body
  const beard = new THREE.Group(); beard.position.set(0, 0.07, 0.12); H.add(beard);
  box(beard, 0.25, 0.14, 0.07, BLACK, 0, 0.0, 0.03);
  box(beard, 0.22, 0.2, 0.07, BLACK, 0, -0.14, 0.05);
  box(beard, 0.16, 0.24, 0.06, BLACK, 0, -0.3, 0.07);
  box(beard, 0.1, 0.22, 0.05, BLACK, 0, -0.5, 0.08);
  box(beard, 0.04, 0.12, 0.04, BLACK, 0, -0.66, 0.08);
  box(beard, 0.03, 0.4, 0.02, toon(0x2a2a30), 0.04, -0.28, 0.1);
  box(beard, 0.07, 0.17, 0.07, BLACK, 0.12, -0.04, 0.0); box(beard, 0.07, 0.17, 0.07, BLACK, -0.12, -0.04, 0.0);
  // ---- arms: jade sleeves, gold-edged iron bracers, pauldrons with dragon heads ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.24, 0.2, 0.25, JADE_D, 0, -0.04, 0);
    box(a, 0.28, 0.1, 0.27, GOLD, sg * 0.02, 0.07, 0);
    box(a, 0.1, 0.1, 0.12, GOLD_D, sg * 0.12, 0.13, 0.06, 0, 0, sg * -0.5); // dragon horn on the pauldron
    box(a, 0.2, 0.3, 0.22, JADE, 0, -0.18, 0);
    box(a, 0.22, 0.04, 0.24, GOLD, 0, -0.32, 0);
    box(e, 0.15, 0.27, 0.15, JADE_D, 0, -0.12, 0);
    box(e, 0.18, 0.16, 0.18, IRON, 0, -0.2, 0); box(e, 0.19, 0.03, 0.19, GOLD, 0, -0.1, 0); box(e, 0.19, 0.03, 0.19, GOLD, 0, -0.27, 0);
    box(h, 0.13, 0.14, 0.13, SKIN, 0, -0.06, 0);
    box(h, 0.14, 0.05, 0.14, LEATHER, 0, 0.0, 0);
  }
  // ---- legs: jade trousers, iron greaves, cloud-toe boots ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.23, 0.48, 0.25, JADE_D, sg * 0.01, -0.22, 0);
    box(k, 0.22, 0.18, 0.24, JADE, 0, -0.06, 0);
    box(k, 0.24, 0.27, 0.26, IRON, 0, -0.26, 0); box(k, 0.26, 0.04, 0.28, GOLD, 0, -0.13, 0);
    box(k, 0.05, 0.05, 0.03, GLOW(), 0, -0.14, 0.15);
    box(f, 0.18, 0.09, 0.3, LEATHER, 0, -0.04, 0.07); box(f, 0.14, 0.08, 0.08, GOLD_D, 0, 0.0, 0.24, 0.3, 0, 0);
  }
  // ---- cloak (jade, red lining) and waist sash — both flutter ----
  const cape = new THREE.Group(); cape.position.set(0, 0.34, -0.17); J.chest.add(cape);
  box(cape, 0.62, 1.05, 0.04, JADE_D, 0, -0.5, -0.02); box(cape, 0.56, 0.99, 0.02, RED, 0, -0.5, 0.01);
  box(cape, 0.62, 0.05, 0.05, GOLD, 0, -1.0, -0.02);
  const sash = new THREE.Group(); sash.position.set(-0.2, 0.0, 0.1); J.hips.add(sash);
  box(sash, 0.1, 0.55, 0.03, RED, 0, -0.28, 0); box(sash, 0.1, 0.04, 0.035, GOLD, 0, -0.55, 0);

  // ---- THANH LONG ĐAO: crescent blade clasped by a dragon jaw ----
  const glaive = buildSword(0x3a2517, 0xe5b94a, 0xd6dde6, 0.01, 'Thanh Long Đao', 0x101820);
  glaive.group.clear();
  const G = glaive.group;
  const bladeMat = toon(0xc4ced8, 0x0c1a22, true); // unique: glows in Thanh Long Thức
  const bladeEdge = toon(0xf4fbff, 0x223038, true); bladeMat.userData.qv = 'blade'; bladeEdge.userData.qv = 'blade';
  const shaftMat = toon(0x4a2e1a), wrapMat = toon(0x1a1210);
  box(G, 0.05, 0.05, 1.78, shaftMat, 0, 0, 0.12);                       // shaft, butt at z=-0.77
  for (let i = 0; i < 5; i++) box(G, 0.062, 0.062, 0.1, wrapMat, 0, 0, -0.12 + i * 0.16);   // wrapped grip
  box(G, 0.07, 0.07, 0.08, GOLD, 0, 0, 0.55); box(G, 0.07, 0.07, 0.06, GOLD, 0, 0, -0.5);
  box(G, 0.09, 0.09, 0.24, IRON_L, 0, 0, -0.78); box(G, 0.04, 0.04, 0.16, IRON_L, 0, 0, -0.95); // counterweight + butt spike
  box(G, 0.1, 0.1, 0.1, GOLD, 0, 0, -0.72);
  // dragon-jaw collar at the blade root
  box(G, 0.13, 0.13, 0.2, GOLD, 0, 0, 0.98); box(G, 0.15, 0.15, 0.05, GOLD_D, 0, 0, 1.1);
  box(G, 0.045, 0.14, 0.2, JADE_L, 0.07, 0.05, 1.0, 0, 0, -0.2); box(G, 0.045, 0.14, 0.2, JADE_L, -0.07, 0.05, 1.0, 0, 0, 0.2);
  box(G, 0.03, 0.16, 0.05, WHITE, 0.05, -0.1, 1.15); box(G, 0.03, 0.16, 0.05, WHITE, -0.05, -0.1, 1.15); // fangs
  box(G, 0.05, 0.05, 0.12, GLOW(), 0, 0.09, 1.04);
  // crescent blade: spine along +Y side, belly sweeping down and curving up to a hooked tip
  const seg: [number, number, number, number][] = [ // z, width(y), centre y, tilt
    [1.16, 0.12, -0.04, 0], [1.3, 0.22, -0.1, 0], [1.46, 0.32, -0.16, 0], [1.62, 0.36, -0.2, 0], [1.78, 0.32, -0.19, -0.05], [1.92, 0.24, -0.12, -0.12], [2.03, 0.15, -0.02, -0.22], [2.1, 0.08, 0.08, -0.4],
  ];
  seg.forEach(([z, w, y, tilt], i) => {
    box(G, 0.035, w, 0.17, i > 5 ? bladeEdge : bladeMat, 0, y, z, tilt, 0, 0);
    box(G, 0.05, w * 0.18, 0.18, bladeEdge, 0, y - w * 0.46, z, tilt, 0, 0); // bright edge
  });
  box(G, 0.05, 0.06, 1.0, GOLD, 0, 0.1, 1.62);                          // spine ridge
  for (let i = 0; i < 4; i++) box(G, 0.06, 0.12, 0.06, GOLD, 0, 0.17, 1.28 + i * 0.2, 0.3, 0, 0); // dragon-spine serrations
  box(G, 0.05, 0.08, 0.1, GOLD, 0, 0.14, 2.0, 0.5, 0, 0);
  box(G, 0.03, 0.28, 0.04, JADE_L, 0.0, 0.18, 1.18, 0.0, 0, 0);          // spine fin on the blade
  box(G, 0.04, 0.14, 0.04, GLOW(), 0, -0.1, 1.5); box(G, 0.04, 0.1, 0.04, GLOW(), 0, -0.09, 1.7); // jade inlays
  glaive.blade.removeFromParent();
  const tassel = new THREE.Group(); tassel.position.set(0, -0.06, 0.92); G.add(tassel);
  box(tassel, 0.08, 0.06, 0.08, RED, 0, 0, 0); box(tassel, 0.07, 0.34, 0.03, RED, 0, -0.2, 0); box(tassel, 0.05, 0.3, 0.025, RED, 0.04, -0.2, 0); box(tassel, 0.05, 0.28, 0.025, RED, -0.04, -0.19, 0.01);
  const base = new THREE.Object3D(); base.position.set(0, 0, 1.15); G.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0, 0, 2.1); G.add(tip);
  const g2 = { group: G, blade: new THREE.Mesh(), base, tip, name: 'Thanh Long Đao', len: 2.1 } as Sword;
  const dummyL = buildSword(0, 0, 0, 0.02, 'none'); dummyL.group.visible = false;
  const spiritSword = buildSword(0, 0, 0, 0.02, 'none'); const spirit = new THREE.Group(); spirit.add(spiritSword.group); spirit.visible = false;

  // the dao is always in hand (style 0 = grounded: butt planted); we still give the engine anchors to park the dummies
  const anBack = new THREE.Group(); anBack.position.set(0, 0.3, -0.25); J.chest.add(anBack);
  const anHip = new THREE.Group(); anHip.position.set(0.2, 0, 0.1); J.hips.add(anHip);
  anBack.quaternion.setFromUnitVectors(Z, new THREE.Vector3(0.1, -0.8, -0.4).normalize());

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.9, 2.6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x1fd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.15; rig.root.add(aura);
  rig.root.scale.setScalar(1.12);
  return { rig, swords: [g2, dummyL, spiritSword], sheathAnchors: [anBack, anHip], spirit, aura, tails: [], beard, cape, sash, tassel, ties, eyes, bladeMat, dragonGlow: glowMats, glaive: g2 };
}
