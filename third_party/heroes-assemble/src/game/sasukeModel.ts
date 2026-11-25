import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface SasukeModel extends HeroModel {
  eyeR: THREE.Mesh; // Sharingan
  eyeL: THREE.Mesh; // Rinnegan
  chidoriHand: THREE.Group; // Left-hand Chidori sphere + arcs
  bladeLightning: THREE.Mesh; // Kusanagi Chidori Katana sheath glow
  susanooRibs: THREE.Group; // Tactical Susanoo ribcage
  susanooAvatar: THREE.Group; // Colossal Ultimate Susanoo + Indra's Bow
  indrasArrow: THREE.Group;
  cloakFlap: THREE.Group;
}

const Z = new THREE.Vector3(0, 0, 1);

/**
 * Sasuke Uchiha — Shadow Shinobi of the Six Paths.
 * Authentic 3D voxel pixel-art sculpt with Sharingan + Rinnegan, Uchiha crest,
 * horizontal back-mounted Kusanagi chokutō, Chidori palm core, and 3D Susanoo constructs.
 */
export function buildSasuke(): SasukeModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xebd0ba), SKIN_D = toon(0xc8a48c);
  const HAIR = toon(0x101424), HAIR_HI = toon(0x1e2848);
  const TUNIC = toon(0x1b2034), TUNIC_L = toon(0x272e4a), INNER = toon(0x11131d);
  const CLOTH = toon(0x9ea4c2), CLOTH_D = toon(0x7c82a2);
  const ROPE = toon(0x6e3fa8), ROPE_L = toon(0x8e5ad0);
  const PANTS = toon(0x181b28), WRAP = toon(0xdcdde8), SANDAL = toon(0x1e2233);
  const CREST_RED = toon(0xd92438), CREST_W = toon(0xf2f0ec);
  const SHARINGAN = toon(0xff1838, 0xd00824, true);
  const RINNEGAN = toon(0xc068ff, 0x8430df, true);

  // ---- Hips: Lavender Uchiha waist-drape + iconic purple Shimenawa rope belt ----
  box(J.hips, 0.38, 0.22, 0.25, CLOTH, 0, -0.02, 0);
  // Draped waist cloth panels (front/sides/back)
  const cloakFlap = new THREE.Group();
  cloakFlap.position.set(0, 0.02, -0.13);
  J.hips.add(cloakFlap);
  box(cloakFlap, 0.44, 0.46, 0.05, CLOTH_D, 0, -0.22, 0, 0.08, 0, 0);
  box(J.hips, 0.06, 0.44, 0.27, CLOTH, 0.2, -0.2, 0, 0, 0, -0.08);
  box(J.hips, 0.06, 0.44, 0.27, CLOTH, -0.2, -0.2, 0, 0, 0, 0.08);
  box(J.hips, 0.16, 0.38, 0.04, CLOTH_D, 0.1, -0.18, 0.13, -0.05, 0, 0);
  box(J.hips, 0.16, 0.38, 0.04, CLOTH_D, -0.1, -0.18, 0.13, -0.05, 0, 0);

  // Thick twisted purple rope obi + bow knot
  box(J.hips, 0.43, 0.1, 0.29, ROPE, 0, 0.08, 0);
  box(J.hips, 0.44, 0.045, 0.3, ROPE_L, 0, 0.08, 0);
  box(J.hips, 0.16, 0.12, 0.1, ROPE_L, -0.06, 0.09, 0.15, 0, 0, 0.25);
  box(J.hips, 0.16, 0.12, 0.1, ROPE, 0.08, 0.09, 0.15, 0, 0, -0.25);
  // Rope tails that whip during high-speed shinobi movement
  const tails: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group();
    t.position.set(i ? 0.08 : -0.08, 0.06, -0.15);
    J.hips.add(t);
    box(t, 0.065, 0.065, 0.36, i ? ROPE : ROPE_L, 0, 0, -0.18);
    tails.push(t);
  }

  // ---- Spine & Chest: High-collared Uchiha dark navy tunic + Uchiha Fan Crest on back ----
  box(J.spine, 0.33, 0.26, 0.21, TUNIC, 0, 0.12, 0);
  box(J.spine, 0.09, 0.26, 0.02, SKIN, 0, 0.13, 0.108);
  box(J.chest, 0.44, 0.32, 0.24, TUNIC, 0, 0.15, 0);
  box(J.chest, 0.13, 0.24, 0.02, SKIN, 0, 0.2, 0.122); // open V-chest
  box(J.chest, 0.04, 0.32, 0.25, TUNIC_L, 0.08, 0.15, 0.01);
  box(J.chest, 0.04, 0.32, 0.25, TUNIC_L, -0.08, 0.15, 0.01);
  // Iconic high Uchiha stand-up collar wrapping neck
  box(J.chest, 0.34, 0.14, 0.05, TUNIC_L, 0, 0.36, -0.11, -0.12, 0, 0);
  box(J.chest, 0.05, 0.14, 0.26, TUNIC_L, 0.16, 0.36, -0.01, 0, 0, -0.14);
  box(J.chest, 0.05, 0.14, 0.26, TUNIC_L, -0.16, 0.36, -0.01, 0, 0, 0.14);
  // Uchiha Clan Fan Crest (Uchiwa) pixel-sculpted on upper back!
  box(J.chest, 0.18, 0.09, 0.018, CREST_RED, 0, 0.23, -0.128);
  box(J.chest, 0.14, 0.03, 0.019, CREST_RED, 0, 0.285, -0.128);
  box(J.chest, 0.16, 0.065, 0.018, CREST_W, 0, 0.155, -0.128);
  box(J.chest, 0.045, 0.07, 0.018, CREST_W, 0, 0.09, -0.128);

  // ---- Neck & Head: Sharp Uchiha features, spiky duck-butt hair, Sharingan + Rinnegan ----
  box(J.neck, 0.12, 0.1, 0.12, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.245, 0.265, 0.245, SKIN, 0, 0.14, 0.01);
  // Top crown hair
  box(H, 0.275, 0.1, 0.275, HAIR, 0, 0.285, -0.005);
  box(H, 0.24, 0.05, 0.22, HAIR_HI, 0, 0.34, -0.01);
  // Iconic cheek-framing long Uchiha bangs (left bang partially covers Rinnegan eye just slightly!)
  box(H, 0.058, 0.24, 0.06, HAIR, -0.115, 0.15, 0.115, 0, 0, 0.12);
  box(H, 0.058, 0.24, 0.06, HAIR, 0.115, 0.15, 0.115, 0, 0, -0.12);
  box(H, 0.05, 0.15, 0.045, HAIR_HI, 0.045, 0.22, 0.135, 0, 0, -0.18); // Rinnegan-side bang strand
  box(H, 0.045, 0.11, 0.045, HAIR, -0.035, 0.24, 0.135, 0, 0, 0.15);
  // Signature upward-swept duck-butt rear spikes!
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 0.26;
    box(H, 0.075, 0.19, 0.11, i % 2 ? HAIR_HI : HAIR, (i - 2) * 0.052, 0.23 + Math.abs(i - 2) * 0.02, -0.155, 0.58, u, -u * 0.5);
  }
  box(H, 0.08, 0.16, 0.09, HAIR, 0.14, 0.26, -0.09, 0.35, 0.4, -0.45);
  box(H, 0.08, 0.16, 0.09, HAIR, -0.14, 0.26, -0.09, 0.35, -0.4, 0.45);

  // Sharp eyebrows & Dojutsu eyes
  box(H, 0.075, 0.022, 0.02, HAIR, -0.06, 0.2, 0.138, 0, 0, -0.22);
  box(H, 0.075, 0.022, 0.02, HAIR, 0.06, 0.2, 0.138, 0, 0, 0.22);
  box(H, 0.062, 0.038, 0.018, CREST_W, -0.06, 0.165, 0.134);
  box(H, 0.062, 0.038, 0.018, CREST_W, 0.06, 0.165, 0.134);
  // Right Eye (-X in head local): Crimson Mangekyo Sharingan
  const eyeR = box(H, 0.045, 0.036, 0.022, SHARINGAN, -0.06, 0.165, 0.14);
  box(H, 0.015, 0.015, 0.025, HAIR, -0.06, 0.165, 0.145);
  // Left Eye (+X in head local): Violet Six-Tomoe Rinnegan
  const eyeL = box(H, 0.045, 0.036, 0.022, RINNEGAN, 0.06, 0.165, 0.14);
  box(H, 0.014, 0.014, 0.025, HAIR, 0.06, 0.165, 0.145);
  // Nose & composed expression
  box(H, 0.03, 0.042, 0.028, SKIN_D, 0, 0.122, 0.142);
  box(H, 0.062, 0.012, 0.02, SKIN_D, 0, 0.075, 0.138);

  // ---- Arms: Short sleeves + dark shinobi forearm gauntlets ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.18, 0.18, 0.19, TUNIC, 0, -0.05, 0);
    box(a, 0.135, 0.18, 0.135, SKIN, 0, -0.2, 0);
    box(e, 0.135, 0.24, 0.135, INNER, 0, -0.12, 0); // dark forearm bracer
    box(e, 0.142, 0.035, 0.142, WRAP, 0, -0.03, 0);
    box(e, 0.142, 0.035, 0.142, WRAP, 0, -0.22, 0);
    box(h, 0.115, 0.125, 0.115, SKIN, 0, -0.06, 0);
    box(h, 0.03, 0.055, 0.055, SKIN, sg * 0.058, -0.04, 0.038);
  }

  // ---- Legs: Fitted shinobi pants, ankle wraps & ninja sandals ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.19, 0.46, 0.21, PANTS, sg * 0.01, -0.22, 0);
    box(k, 0.17, 0.24, 0.19, PANTS, 0, -0.1, 0);
    box(k, 0.135, 0.17, 0.145, WRAP, 0, -0.31, 0);
    box(f, 0.145, 0.075, 0.26, SANDAL, 0, -0.04, 0.05);
    box(f, 0.135, 0.022, 0.06, SKIN, 0, -0.03, 0.155); // open-toe shinobi sandal detail
  }

  // ---- Kusanagi (Guardless Straight Uchiha Chokutō) ----
  const kusanagi = buildSword(0x12141d, 0x12141d, 0xdcebff, 1.04, 'Kusanagi', 0x265588);
  // Straight sleek guardless hilt + crimson Uchiha stripe
  box(kusanagi.group, 0.056, 0.066, 0.28, toon(0x11131c), 0, 0, -0.01);
  box(kusanagi.group, 0.06, 0.016, 0.26, CREST_RED, 0, 0, -0.01);
  const bladeLightning = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, 0.14, 1.08),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58c8ff).multiplyScalar(2.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  bladeLightning.position.set(0, 0, 0.13 + 0.52);
  bladeLightning.userData.noGhost = true;
  kusanagi.group.add(bladeLightning);

  const dummyL = buildSword(0x000000, 0x000000, 0x000000, 0.04, 'seal');
  dummyL.group.visible = false;
  const dummyS = buildSword(0x000000, 0x000000, 0x000000, 0.04, 'none');
  const spirit = new THREE.Group();
  spirit.add(dummyS.group);
  spirit.visible = false;

  // Horizontal back-waist scabbard (authentic Sasuke Shippuden/Boruto placement!)
  const scabbard = new THREE.Group();
  scabbard.position.set(0.32, 0.09, -0.17);
  scabbard.quaternion.setFromUnitVectors(Z, new THREE.Vector3(-0.98, 0.08, -0.12).normalize());
  J.hips.add(scabbard);
  box(scabbard, 0.052, 0.088, 1.08, toon(0x10121a), 0, 0, 0.13 + 0.54);
  box(scabbard, 0.056, 0.02, 1.04, CREST_RED, 0, 0, 0.13 + 0.54);
  scabbard.add(kusanagi.group);

  const anL = new THREE.Group();
  J.hips.add(anL);
  anL.add(dummyL.group);

  // ---- Left-Hand Chidori Core (ignites during Chidori / Raiton techniques!) ----
  const chidoriHand = new THREE.Group();
  chidoriHand.position.set(0, -0.1, 0.06);
  chidoriHand.userData.noGhost = true;
  const cCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(3.5), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const cHalo = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0x45b6ff).multiplyScalar(2.2), transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  chidoriHand.add(cCore, cHalo);
  chidoriHand.visible = false;
  J.handL.add(chidoriHand);

  // ---- Tactical Susanoo Violet Chakra Ribcage (attached to root) ----
  const susanooRibs = new THREE.Group();
  susanooRibs.userData.noGhost = true;
  const ribMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9a42ff).multiplyScalar(2.3), transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sx of [-1, 1]) {
    const spinePillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), ribMat);
    spinePillar.position.set(sx * 0.25, 1.15, -0.55);
    susanooRibs.add(spinePillar);
    for (let r = 0; r < 3; r++) {
      const y = 0.68 + r * 0.42;
      const backRib = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.11, 0.12), ribMat);
      backRib.position.set(sx * 0.52, y, -0.45);
      backRib.rotation.y = sx * 0.35;
      const sideRib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.92), ribMat);
      sideRib.position.set(sx * 0.85, y, 0.02);
      const frontRib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.12), ribMat);
      frontRib.position.set(sx * 0.58, y, 0.48);
      frontRib.rotation.y = -sx * 0.4;
      susanooRibs.add(backRib, sideRib, frontRib);
    }
  }
  susanooRibs.visible = false;
  rig.root.add(susanooRibs);

  // ---- Colossal Ultimate Susanoo Avatar + Indra's Bow & Arrow ----
  const susanooAvatar = new THREE.Group();
  susanooAvatar.userData.noGhost = true;
  const avMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8c38ff).multiplyScalar(2.1), transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false });
  const avCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe6c8ff).multiplyScalar(2.8), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  // Armored torso + Tengu helm + Wings + Bow
  const chestS = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.4), avMat);
  chestS.position.set(0, 3.2, -0.6);
  const headS = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), avMat);
  headS.position.set(0, 4.9, -0.5);
  const noseS = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.85), avCore);
  noseS.position.set(0, 4.82, 0.35);
  for (const sx of [-1, 1]) {
    const eyeS = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe066).multiplyScalar(3.5), blending: THREE.AdditiveBlending, depthWrite: false }));
    eyeS.position.set(sx * 0.32, 4.98, 0.12);
    const hornS = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.9, 0.22), avCore);
    hornS.position.set(sx * 0.58, 5.55, -0.4);
    hornS.rotation.z = -sx * 0.42;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.18), avMat);
    wing.position.set(sx * 2.3, 3.6, -1.1);
    wing.rotation.set(0.15, -sx * 0.35, -sx * 0.28);
    susanooAvatar.add(eyeS, hornS, wing);
  }
  // Colossal Susanoo Bow on left + Drawn Indra's Arrow!
  const bow = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.14, 6, 18, Math.PI * 1.1), avCore);
  bow.position.set(0.4, 3.2, 1.2);
  bow.rotation.set(0, Math.PI / 2, 0);
  const indrasArrow = new THREE.Group();
  indrasArrow.position.set(0, 3.2, 1.4);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 6.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(4.0), blending: THREE.AdditiveBlending, depthWrite: false }));
  const shaftGlow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 6.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x58c8ff).multiplyScalar(2.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 4), avCore);
  tipA.rotation.x = Math.PI / 2;
  tipA.position.z = 3.4;
  indrasArrow.add(shaft, shaftGlow, tipA);
  susanooAvatar.add(chestS, headS, noseS, bow, indrasArrow);
  susanooAvatar.visible = false;
  rig.root.add(susanooAvatar);

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.78, 2.3, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x45a8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.05;
  rig.root.add(aura);

  return {
    rig,
    swords: [kusanagi, dummyL, dummyS],
    sheathAnchors: [scabbard, anL],
    spirit,
    aura,
    tails,
    eyeR,
    eyeL,
    chidoriHand,
    bladeLightning,
    susanooRibs,
    susanooAvatar,
    indrasArrow,
    cloakFlap,
  };
}
