import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface VoCucModel extends HeroModel {
  eyeMat: THREE.MeshToonMaterial;
  visorMat: THREE.MeshToonMaterial;
  convMat: THREE.MeshToonMaterial;
  divMat: THREE.MeshToonMaterial;
  visor: THREE.Group;
  astrolabe: THREE.Group;
  ringConv: THREE.Group;
  ringDiv: THREE.Group;
  prismCore: THREE.Mesh;
  palmR: THREE.Object3D;
  palmL: THREE.Object3D;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
  coatPanels: THREE.Group[];
}

/**
 * Kūgen Sora (Vô Cực) — Thiên Nhãn Vô Cực.
 * Original spatial martial artist design:
 *  • Sleek high-collared obsidian-indigo astral coat with platinum-silver geometric trim
 *  • Swept-back silver-frost hair with icy cyan tips
 *  • Translucent Astral Ocular Visor (Thiên Nhãn Kính) that lifts when Insight is high,
 *    revealing blazing prism-cyan eyes
 *  • Floating Spatial Astrolabe behind the shoulders (interlocking Convergence & Divergence rings)
 */
export function buildVoCuc(): VoCucModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xf2dccb);
  const SKIN_D = toon(0xd8bea9);
  const COAT = toon(0x121626);
  const COAT_HI = toon(0x1f2742);
  const SILVER = toon(0xdbe8f8);
  const SILVER_D = toon(0x8fa3bd);
  const HAIR = toon(0xeef5ff);
  const HAIR_TIP = toon(0xa8e8ff, 0x1c5878);
  const EYE_MAT = toon(0xe8ffff, 0x38e8ff, true);
  const VISOR_MAT = toon(0x182644, 0x2277aa, true);
  const CONV_MAT = toon(0xb8f8ff, 0x38e8ff, true);
  const DIV_MAT = toon(0xffb8d0, 0xff2e68, true);

  // ---- Hips & Split Astral Coat Tails ----
  box(J.hips, 0.36, 0.2, 0.24, COAT, 0, -0.02, 0);
  box(J.hips, 0.39, 0.07, 0.26, SILVER, 0, 0.07, 0);
  box(J.hips, 0.1, 0.09, 0.04, CONV_MAT, 0, 0.07, 0.14);

  const coatPanels: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * 0.15, -0.04, -0.08);
    J.hips.add(p);
    box(p, 0.2, 0.56, 0.05, COAT, 0, -0.28, 0, 0.1, 0, s * 0.08);
    box(p, 0.21, 0.05, 0.055, SILVER, 0, -0.54, 0, 0.1, 0, s * 0.08);
    box(p, 0.04, 0.52, 0.055, CONV_MAT, s * 0.08, -0.28, 0.01, 0.1, 0, s * 0.08);
    coatPanels.push(p);
  }

  // ---- Spine & Chest: High-collared astral jacket with geometric silver Lapels ----
  box(J.spine, 0.33, 0.26, 0.21, COAT, 0, 0.12, 0);
  box(J.chest, 0.44, 0.34, 0.25, COAT, 0, 0.16, 0);
  // Asymmetric geometric silver-cyan chest trim
  box(J.chest, 0.16, 0.3, 0.03, COAT_HI, -0.1, 0.17, 0.13);
  box(J.chest, 0.16, 0.3, 0.03, COAT_HI, 0.1, 0.17, 0.13);
  box(J.chest, 0.035, 0.32, 0.035, SILVER, 0, 0.16, 0.14);
  box(J.chest, 0.08, 0.08, 0.04, CONV_MAT, 0, 0.22, 0.145, 0, 0, Math.PI / 4);
  // High sculpted astral collar
  box(J.chest, 0.34, 0.16, 0.24, COAT_HI, 0, 0.37, -0.02);
  box(J.chest, 0.36, 0.04, 0.25, SILVER, 0, 0.44, -0.02);
  for (const s of [-1, 1]) {
    box(J.chest, 0.16, 0.12, 0.24, COAT_HI, s * 0.24, 0.3, 0, 0, 0, -s * 0.18);
    box(J.chest, 0.14, 0.03, 0.22, SILVER_D, s * 0.25, 0.36, 0, 0, 0, -s * 0.18);
  }

  // ---- Neck & Head: Swept silver-cyan hair, Prism Eyes & Astral Ocular Visor ----
  box(J.neck, 0.14, 0.11, 0.14, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.24, 0.26, 0.24, SKIN, 0, 0.14, 0);
  // Blazing prism-cyan eyes
  box(H, 0.055, 0.028, 0.025, EYE_MAT, -0.058, 0.155, 0.122);
  box(H, 0.055, 0.028, 0.025, EYE_MAT, 0.058, 0.155, 0.122);
  // Confident subtle smile line
  box(H, 0.06, 0.012, 0.02, SKIN_D, 0.01, 0.075, 0.122, 0, 0, 0.08);

  // Astral Ocular Visor (parts/lifts when Insight is high)
  const visor = new THREE.Group();
  visor.position.set(0, 0.165, 0.128);
  H.add(visor);
  box(visor, 0.26, 0.048, 0.04, VISOR_MAT, 0, 0, 0);
  box(visor, 0.27, 0.012, 0.044, SILVER, 0, 0.024, 0);
  box(visor, 0.05, 0.022, 0.046, CONV_MAT, -0.06, 0, 0.004);
  box(visor, 0.05, 0.022, 0.046, CONV_MAT, 0.06, 0, 0.004);

  // Layered swept-back silver-white hair with icy cyan tips
  box(H, 0.27, 0.11, 0.27, HAIR, 0, 0.27, -0.01);
  box(H, 0.26, 0.18, 0.14, HAIR, 0, 0.18, -0.09);
  for (let i = -2; i <= 2; i++) {
    box(H, 0.065, 0.15, 0.08, HAIR, i * 0.055, 0.33, -0.02 - Math.abs(i) * 0.015, -0.35, 0, i * 0.16);
    box(H, 0.045, 0.09, 0.05, HAIR_TIP, i * 0.065, 0.39, -0.04, -0.45, 0, i * 0.2);
  }
  // Side swept bangs framing the face
  for (const s of [-1, 1]) {
    box(H, 0.05, 0.16, 0.07, HAIR, s * 0.12, 0.21, 0.09, 0.18, 0, s * 0.14);
    box(H, 0.035, 0.08, 0.05, HAIR_TIP, s * 0.11, 0.13, 0.11, 0.2, 0, s * 0.1);
  }

  // ---- Arms: Sleek Sleeves, Floating Mobius Wrist Cuffs & Spatial Palm Nodes ----
  const mkArm = (s: 'L' | 'R') => {
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    const nodeMat = s === 'L' ? CONV_MAT : DIV_MAT;
    box(a, 0.16, 0.28, 0.16, COAT, 0, -0.13, 0);
    box(e, 0.15, 0.24, 0.15, COAT_HI, 0, -0.11, 0);
    // Floating silver-cyan wrist cuff
    box(e, 0.18, 0.045, 0.18, SILVER, 0, -0.21, 0);
    box(e, 0.19, 0.02, 0.19, nodeMat, 0, -0.23, 0);
    box(h, 0.11, 0.13, 0.09, SKIN, 0, -0.06, 0);
    box(h, 0.05, 0.05, 0.04, nodeMat, 0, -0.08, 0.045);
    const palm = new THREE.Object3D();
    palm.position.set(0, -0.12, 0.05);
    h.add(palm);
    return palm;
  };
  const palmL = mkArm('L');
  const palmR = mkArm('R');

  // ---- Legs: Tailored Astral Trousers & Silver-Trimmed Boots ----
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.18, 0.38, 0.19, COAT, 0, -0.18, 0);
    box(k, 0.16, 0.38, 0.17, COAT_HI, 0, -0.18, 0);
    box(k, 0.17, 0.05, 0.18, SILVER_D, 0, -0.05, 0);
    box(f, 0.16, 0.1, 0.28, COAT, 0, -0.03, 0.04);
    box(f, 0.17, 0.035, 0.18, SILVER, 0, -0.06, 0.08);
    const ft = new THREE.Object3D();
    ft.position.set(0, -0.06, 0.12);
    f.add(ft);
    return ft;
  };
  const footL = mkLeg('L');
  const footR = mkLeg('R');

  // ---- Spatial Astrolabe Halo behind the shoulders ----
  const astrolabe = new THREE.Group();
  astrolabe.position.set(0, 0.32, -0.26);
  astrolabe.userData.noGhost = true;
  J.chest.add(astrolabe);

  const ringConv = new THREE.Group();
  const ringDiv = new THREE.Group();
  astrolabe.add(ringConv, ringDiv);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const m1 = box(ringConv, 0.045, 0.18, 0.03, CONV_MAT, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0, 0, 0, a + Math.PI / 2);
    const m2 = box(ringDiv, 0.04, 0.14, 0.03, DIV_MAT, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, 0, 0, a + Math.PI / 2);
    m1.castShadow = false;
    m2.castShadow = false;
  }
  const prismCore = box(astrolabe, 0.12, 0.12, 0.12, CONV_MAT, 0, 0, 0, Math.PI / 4, Math.PI / 4, 0);
  prismCore.castShadow = false;

  // Dummy weapons (bare-handed spatial martial artist)
  const mkDummy = () => {
    const d = buildSword(0, 0, 0, 0.02, 'fist');
    d.group.visible = false;
    return d;
  };
  const d0 = mkDummy();
  const d1 = mkDummy();
  const d2 = mkDummy();
  const an0 = new THREE.Group();
  const an1 = new THREE.Group();
  J.hips.add(an0, an1);
  an0.add(d0.group);
  an1.add(d1.group);
  const spirit = new THREE.Group();
  spirit.add(d2.group);
  spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.82, 2.3, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  aura.position.y = 1.05;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.06);

  return {
    rig,
    swords: [d0, d1, d2],
    sheathAnchors: [an0, an1],
    spirit,
    aura,
    tails: coatPanels,
    eyeMat: EYE_MAT,
    visorMat: VISOR_MAT,
    convMat: CONV_MAT,
    divMat: DIV_MAT,
    visor,
    astrolabe,
    ringConv,
    ringDiv,
    prismCore,
    palmR,
    palmL,
    footR,
    footL,
    coatPanels,
  };
}
