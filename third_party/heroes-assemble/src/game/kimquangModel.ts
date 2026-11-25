import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface KimQuangModel extends HeroModel {
  palmR: THREE.Object3D;
  palmL: THREE.Object3D;
  footR: THREE.Object3D;
  /** inner glow plates (sash gems, bead core) brighten with Kim Quang */
  glowMat: THREE.MeshToonMaterial;
  beard: THREE.Group;
  coatBack: THREE.Group;
  /** small sun-disc behind the head (shows when the avatar is manifested) */
  crown: THREE.Group;
}

/**
 * Kim Quang — Đại Thống Soái. Original design: a tall elder strategist with a high bound topknot,
 * a long braided beard, round wire spectacles, a white & gold ceremonial command coat with layered
 * shoulder plates, a crimson sash and a rosary of amber beads. No insignia is copied.
 */
export function buildKimQuang(): KimQuangModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xd8a07a), SKIN_D = toon(0xb98460);
  const HAIR = toon(0x1c1a1e), HAIR_G = toon(0x4a464e), BEARD = toon(0x2a2830), BEARD_G = toon(0x6a6670);
  const COAT = toon(0xeeeae0), COAT_D = toon(0xcfc9ba), GOLD = toon(0xe0b84a), GOLD_D = toon(0xa8842c);
  const SASH = toon(0xa8262c), SASH_D = toon(0x7a1a20), UNDER = toon(0x26304a), UNDER_D = toon(0x1a2236);
  const BOOT = toon(0x2a2420), GLASS = toon(0xd8e8f0, 0x334048), BEAD = toon(0xd88a2a, 0x3a1a00);
  const GLOW = toon(0xfff0b0, 0xffb020, true);

  // ---- Hips ----
  box(J.hips, 0.46, 0.24, 0.3, UNDER, 0, -0.02, 0);
  box(J.hips, 0.52, 0.12, 0.34, SASH, 0, 0.09, 0);
  box(J.hips, 0.12, 0.34, 0.05, SASH_D, 0.12, -0.12, 0.17, 0, 0, 0.1);
  box(J.hips, 0.12, 0.3, 0.05, SASH, 0.02, -0.12, 0.175, 0, 0, -0.06);
  box(J.hips, 0.1, 0.1, 0.06, GLOW, 0, 0.09, 0.18);
  // coat skirts
  box(J.hips, 0.24, 0.62, 0.06, COAT, 0.16, -0.36, 0.14, -0.08, 0, 0.08);
  box(J.hips, 0.24, 0.62, 0.06, COAT, -0.16, -0.36, 0.14, -0.08, 0, -0.08);
  box(J.hips, 0.02, 0.62, 0.065, GOLD, 0.04, -0.36, 0.15);
  box(J.hips, 0.02, 0.62, 0.065, GOLD, -0.04, -0.36, 0.15);
  const coatBack = new THREE.Group(); coatBack.position.set(0, 0, -0.16); J.hips.add(coatBack);
  box(coatBack, 0.5, 0.8, 0.06, COAT, 0, -0.42, 0);
  box(coatBack, 0.52, 0.05, 0.07, GOLD, 0, -0.82, 0);
  box(coatBack, 0.06, 0.8, 0.065, COAT_D, 0, -0.42, -0.01);

  // ---- Torso ----
  box(J.spine, 0.44, 0.3, 0.28, COAT, 0, 0.12, 0);
  box(J.chest, 0.6, 0.42, 0.36, COAT, 0, 0.15, 0);
  box(J.chest, 0.18, 0.4, 0.05, UNDER_D, 0, 0.14, 0.18);           // inner robe
  box(J.chest, 0.04, 0.42, 0.06, GOLD, 0.1, 0.14, 0.185);
  box(J.chest, 0.04, 0.42, 0.06, GOLD, -0.1, 0.14, 0.185);
  // layered shoulder plates (command rank, original)
  for (const s of [1, -1]) {
    box(J.chest, 0.26, 0.06, 0.38, GOLD, s * 0.36, 0.36, 0, 0, 0, s * -0.25);
    box(J.chest, 0.24, 0.05, 0.36, COAT_D, s * 0.38, 0.31, 0, 0, 0, s * -0.32);
    box(J.chest, 0.22, 0.04, 0.34, GOLD_D, s * 0.4, 0.27, 0, 0, 0, s * -0.4);
  }
  // rosary diagonally across the chest
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    box(J.chest, 0.06, 0.06, 0.06, i === 4 ? GLOW : BEAD, 0.24 - k * 0.48, 0.34 - k * 0.38, 0.2 + Math.sin(k * Math.PI) * 0.03);
  }
  // high collar
  box(J.chest, 0.36, 0.1, 0.3, COAT_D, 0, 0.36, -0.02);

  // ---- Head: topknot, spectacles, braided beard ----
  box(J.neck, 0.2, 0.14, 0.2, SKIN_D, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.32, 0.36, 0.3, SKIN, 0, 0.16, 0.01);
  box(H, 0.34, 0.12, 0.33, HAIR, 0, 0.32, -0.01);
  box(H, 0.34, 0.24, 0.08, HAIR, 0, 0.22, -0.14);
  box(H, 0.04, 0.16, 0.22, HAIR_G, 0.165, 0.22, -0.03);
  box(H, 0.04, 0.16, 0.22, HAIR_G, -0.165, 0.22, -0.03);
  box(H, 0.14, 0.18, 0.14, HAIR, 0, 0.46, -0.04);               // topknot
  box(H, 0.16, 0.04, 0.16, GOLD, 0, 0.42, -0.04);               // knot ring
  box(H, 0.04, 0.04, 0.3, GOLD, 0, 0.5, -0.04);                 // hairpin
  // round spectacles
  box(H, 0.1, 0.08, 0.02, GLASS, 0.075, 0.2, 0.165);
  box(H, 0.1, 0.08, 0.02, GLASS, -0.075, 0.2, 0.165);
  box(H, 0.06, 0.015, 0.02, GOLD, 0, 0.21, 0.168);
  box(H, 0.26, 0.03, 0.03, HAIR, 0, 0.255, 0.16);               // stern brow
  box(H, 0.06, 0.08, 0.06, SKIN_D, 0, 0.13, 0.17);
  box(H, 0.26, 0.06, 0.04, BEARD, 0, 0.09, 0.16);               // moustache
  const beard = new THREE.Group(); beard.position.set(0, 0.03, 0.12); H.add(beard);
  box(beard, 0.24, 0.12, 0.1, BEARD, 0, 0, 0);
  box(beard, 0.14, 0.16, 0.08, BEARD, 0, -0.12, 0.01);
  box(beard, 0.1, 0.16, 0.07, BEARD_G, 0, -0.26, 0.02);
  box(beard, 0.12, 0.04, 0.08, GOLD, 0, -0.34, 0.02);           // braid clasp
  box(beard, 0.07, 0.14, 0.06, BEARD, 0, -0.44, 0.02);
  box(H, 0.05, 0.1, 0.08, SKIN_D, 0.17, 0.16, 0);
  box(H, 0.05, 0.1, 0.08, SKIN_D, -0.17, 0.16, 0);
  const crown = new THREE.Group(); crown.position.set(0, 0.24, -0.3); H.add(crown); crown.visible = false; crown.userData.noGhost = true;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const m = box(crown, 0.05, 0.14, 0.02, GLOW, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, 0, 0, a + Math.PI / 2); m.castShadow = false; }

  // ---- Arms: wide sleeves, open palms ----
  const mkArm = (s: 'L' | 'R') => {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.22, 0.32, 0.24, COAT, sg * 0.01, -0.14, 0);
    box(e, 0.24, 0.26, 0.26, COAT, 0, -0.12, 0);
    box(e, 0.3, 0.08, 0.3, GOLD, 0, -0.25, 0);                   // sleeve cuff
    box(e, 0.17, 0.06, 0.17, UNDER, 0, -0.29, 0);
    box(h, 0.18, 0.2, 0.08, SKIN, 0, -0.1, 0.02);                // flat palm
    box(h, 0.17, 0.08, 0.07, SKIN_D, 0, -0.23, 0.02);            // fingers
    box(h, 0.05, 0.1, 0.06, SKIN, sg * 0.1, -0.08, 0.05);        // thumb
    const p = new THREE.Object3D(); p.position.set(0, -0.14, 0.08); h.add(p);
    return p;
  };
  const palmL = mkArm('L'), palmR = mkArm('R');

  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.44, 0.24, UNDER, 0, -0.2, 0);
    box(k, 0.2, 0.26, 0.22, UNDER_D, 0, -0.12, 0);
    box(k, 0.23, 0.2, 0.25, BOOT, 0, -0.32, 0);
    box(k, 0.24, 0.04, 0.26, GOLD_D, 0, -0.22, 0);
    box(f, 0.22, 0.1, 0.34, BOOT, 0, -0.03, 0.05);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.14); f.add(ft);
    return ft;
  };
  mkLeg('L'); const footR = mkLeg('R');

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'palm'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc53a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.16);
  return { rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], palmR, palmL, footR, glowMat: GLOW, beard, coatBack, crown };
}

// ================================================================================================
//  KIM THÂN PHÁP TƯỚNG — the colossal golden manifestation. A hollow, radiant guardian of layered
//  light-plates: serene masked face with a third-eye gem, flowing sash ribbons, oversized open
//  palms and a segmented sun-wheel halo. It shares the commander's 17-joint skeleton, so any pose
//  authored for him can be retargeted onto it 1:1 (with its own timing and weight).
// ================================================================================================
export interface AvatarModel {
  rig: Rig;
  mats: THREE.MeshToonMaterial[];
  palmR: THREE.Object3D; palmL: THREE.Object3D;
  handR: THREE.Group; handL: THREE.Group;
  halo: THREE.Group;
  eye: THREE.Mesh;
  ribbons: THREE.Group[];
  core: THREE.Mesh;
}
export function buildAvatar(): AvatarModel {
  const rig = new Rig();
  const J = rig.j;
  const mats: THREE.MeshToonMaterial[] = [];
  const gm = (c: number, e: number, op = 0.62) => { const m = toon(c, e, true); m.transparent = true; m.opacity = op; m.depthWrite = false; mats.push(m); m.userData.baseOp = op; return m; };
  const G = gm(0xffd060, 0xb07010), G2 = gm(0xffe8a0, 0xc89020), GD = gm(0xc08020, 0x603000), W = gm(0xffffff, 0xffe0a0, 0.85), R = gm(0xff8a40, 0xa03a00, 0.55);

  box(J.hips, 0.52, 0.26, 0.34, GD, 0, -0.02, 0);
  box(J.hips, 0.56, 0.08, 0.36, G2, 0, 0.1, 0);
  for (let i = -2; i <= 2; i++) box(J.hips, 0.12, 0.5, 0.05, i % 2 ? G : G2, i * 0.11, -0.34, 0.16, -0.1, 0, 0);
  box(J.spine, 0.46, 0.3, 0.3, G, 0, 0.12, 0);
  box(J.chest, 0.78, 0.44, 0.4, G, 0, 0.16, 0);
  box(J.chest, 0.5, 0.3, 0.06, G2, 0, 0.2, 0.21);
  const core = box(J.chest, 0.16, 0.16, 0.06, W, 0, 0.2, 0.25, 0, 0, Math.PI / 4);
  for (const s of [1, -1]) {
    box(J.chest, 0.34, 0.08, 0.42, G2, s * 0.42, 0.37, 0, 0, 0, s * -0.3);
    box(J.chest, 0.3, 0.06, 0.4, GD, s * 0.44, 0.31, 0, 0, 0, s * -0.4);
  }
  box(J.neck, 0.2, 0.14, 0.2, GD, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.34, 0.38, 0.32, G2, 0, 0.17, 0.01);
  box(H, 0.3, 0.06, 0.04, GD, 0, 0.23, 0.165);                   // closed serene eyes line
  const eye = box(H, 0.06, 0.08, 0.03, W, 0, 0.3, 0.17);          // third eye gem
  box(H, 0.16, 0.24, 0.16, G, 0, 0.44, -0.02);                    // tall crown knot
  box(H, 0.38, 0.05, 0.36, G2, 0, 0.36, 0);
  box(H, 0.06, 0.2, 0.08, G, 0.18, 0.12, 0); box(H, 0.06, 0.2, 0.08, G, -0.18, 0.12, 0); // long ears
  const halo = new THREE.Group(); halo.position.set(0, 0.35, -0.42); J.chest.add(halo);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; box(halo, 0.07, 0.24, 0.03, i % 2 ? W : G2, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0, 0, 0, a + Math.PI / 2); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; box(halo, 0.03, 0.5, 0.02, R, Math.cos(a) * 0.28, Math.sin(a) * 0.28, 0, 0, 0, a + Math.PI / 2); }
  const ribbons: THREE.Group[] = [];
  for (const s of [1, -1]) {
    const rb = new THREE.Group(); rb.position.set(s * 0.32, 0.3, -0.12); J.chest.add(rb); ribbons.push(rb);
    for (let i = 0; i < 4; i++) box(rb, 0.08, 0.3, 0.02, i % 2 ? R : G2, s * (0.04 + i * 0.03), -0.18 - i * 0.28, -0.02 * i);
  }
  const mkArm = (s: 'L' | 'R') => {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.26, 0.32, 0.26, G, sg * 0.01, -0.15, 0);
    box(a, 0.3, 0.06, 0.3, G2, sg * 0.01, -0.02, 0);
    box(e, 0.26, 0.28, 0.26, G, 0, -0.13, 0);
    box(e, 0.32, 0.07, 0.32, G2, 0, -0.25, 0);
    box(h, 0.3, 0.32, 0.1, G2, 0, -0.14, 0.02);                   // big open palm
    box(h, 0.28, 0.12, 0.09, G, 0, -0.34, 0.02);
    box(h, 0.08, 0.16, 0.08, G, sg * 0.17, -0.1, 0.06);
    box(h, 0.12, 0.12, 0.02, W, 0, -0.16, 0.075);                 // palm sigil
    const p = new THREE.Object3D(); p.position.set(0, -0.2, 0.12); h.add(p);
    return p;
  };
  const palmL = mkArm('L'), palmR = mkArm('R');
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.28, 0.46, 0.28, GD, 0, -0.2, 0);
    box(k, 0.26, 0.42, 0.26, G, 0, -0.2, 0);
    box(f, 0.24, 0.1, 0.36, G2, 0, -0.03, 0.05);
  }
  rig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.userData.noGhost = true; m.renderOrder = 2; } });
  return { rig, mats, palmR, palmL, handR: J.handR, handL: J.handL, halo, eye, ribbons, core };
}
