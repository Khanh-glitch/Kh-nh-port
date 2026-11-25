import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface GarouModel extends HeroModel {
  hairMeshes: THREE.Mesh[];
  eyeR: THREE.Mesh;
  eyeL: THREE.Mesh;
  evoVeins: THREE.Mesh[];
  evoArmor: THREE.Group;
  fistR: THREE.Object3D;
  fistL: THREE.Object3D;
  heelR: THREE.Object3D;
  heelL: THREE.Object3D;
}

/**
 * Garou — The Hero Hunter & Awakening Martial Arts Monster.
 * Pure bare-handed martial artist with twin-peaked wolf hair, V-tapered compression top,
 * flowing martial sash, 4 limb kinetic anchors, and real-time 3-stage Evolution visuals.
 */
export function buildGarou(): GarouModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xe6af88), SKIN_D = toon(0xc48b66);
  const HAIR_MAIN = toon(0xe6ecf5, 0x10141c, true);
  const HAIR_SHADE = toon(0xb8c4d8, 0x0c1018, true);
  const SHIRT = toon(0x13141d), SHIRT_HI = toon(0x222434);
  const PANTS = toon(0x20222e), PANTS_D = toon(0x161822);
  const SASH = toon(0xefece2), WRAP = toon(0xe5e1d5), SHOE = toon(0x101116);
  const EYE_L = toon(0xffcf24, 0xd89800, true);
  const EYE_R = toon(0xffcf24, 0xd89800, true);
  const VEIN_MAT = toon(0xff2448, 0xe01038, true);
  const MONSTER_SHELL = toon(0x160b14, 0x240812, true);
  const MONSTER_GLOW = toon(0xff3858, 0xff2244, true);

  // ---- Hips: Kung-Fu trousers top + knotted white martial Obi sash + whipping sash tails ----
  box(J.hips, 0.37, 0.21, 0.24, PANTS, 0, -0.02, 0);
  box(J.hips, 0.41, 0.095, 0.27, SASH, 0, 0.08, 0);
  box(J.hips, 0.11, 0.11, 0.08, SASH, 0.05, 0.07, 0.15, 0, 0, -0.2); // front martial knot
  const tails: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group();
    t.position.set(i ? 0.1 : -0.04, 0.05, -0.14);
    J.hips.add(t);
    box(t, 0.075, 0.03, 0.48, SASH, 0, 0, -0.24);
    tails.push(t);
  }

  // ---- Spine & Chest: Muscular V-tapered black compression martial arts shirt + spiral veins ----
  box(J.spine, 0.32, 0.27, 0.2, SHIRT, 0, 0.12, 0);
  // Subtle six-pack / oblique sculpting
  box(J.spine, 0.18, 0.18, 0.018, SHIRT_HI, 0, 0.12, 0.102);
  box(J.chest, 0.46, 0.33, 0.25, SHIRT, 0, 0.15, 0);
  // Broad sculpted pectorals & deltoid V-taper
  box(J.chest, 0.19, 0.16, 0.02, SHIRT_HI, 0.105, 0.2, 0.126);
  box(J.chest, 0.19, 0.16, 0.02, SHIRT_HI, -0.105, 0.2, 0.126);
  box(J.chest, 0.36, 0.22, 0.02, SHIRT_HI, 0, 0.18, -0.126); // sculpted lats/back
  box(J.chest, 0.15, 0.07, 0.02, SKIN, 0, 0.3, 0.122); // collar collarbone skin

  // Spiral Awakening crimson/gold martial chi lines across chest & spine (Stage 1+)
  const evoVeins: THREE.Mesh[] = [];
  evoVeins.push(box(J.chest, 0.032, 0.32, 0.265, VEIN_MAT, 0.08, 0.16, 0, 0, 0, -0.38));
  evoVeins.push(box(J.chest, 0.032, 0.28, 0.265, VEIN_MAT, -0.09, 0.14, 0, 0, 0, 0.42));
  evoVeins.push(box(J.spine, 0.28, 0.03, 0.22, VEIN_MAT, 0, 0.14, 0, 0, 0, 0.22));

  // ---- Neck & Head: Feral jawline, scar, yellow predator eyes, iconic twin V-horn wolf hair! ----
  box(J.neck, 0.135, 0.11, 0.135, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.245, 0.265, 0.245, SKIN, 0, 0.14, 0.01);

  const hairMeshes: THREE.Mesh[] = [];
  const hBox = (w: number, h: number, d: number, shade: boolean, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const m = box(H, w, h, d, shade ? HAIR_SHADE : HAIR_MAIN, x, y, z, rx, ry, rz);
    hairMeshes.push(m);
    return m;
  };
  // Base crown + swept back spikes
  hBox(0.27, 0.09, 0.27, false, 0, 0.275, -0.01);
  hBox(0.25, 0.16, 0.08, true, 0, 0.19, -0.12);
  // Iconic Twin Upward-Swept V-Peaks (unmistakable Garou silhouette from every camera angle!)
  for (const sx of [-1, 1]) {
    hBox(0.11, 0.26, 0.14, false, sx * 0.16, 0.36, 0.01, -0.18, sx * 0.15, -sx * 0.62);
    hBox(0.08, 0.22, 0.11, true, sx * 0.23, 0.44, -0.02, -0.25, sx * 0.2, -sx * 0.72);
    hBox(0.07, 0.16, 0.12, false, sx * 0.12, 0.33, -0.09, 0.32, 0, -sx * 0.48);
  }
  // Sharp widow's peak center bang between eyebrows
  hBox(0.055, 0.1, 0.045, false, 0, 0.235, 0.135, -0.1, 0, 0);

  // Fierce angled eyebrows, forehead scar & glowing wolf eyes
  box(H, 0.085, 0.024, 0.02, toon(0x181822), -0.062, 0.205, 0.138, 0, 0, -0.36);
  box(H, 0.085, 0.024, 0.02, toon(0x181822), 0.062, 0.205, 0.138, 0, 0, 0.36);
  box(H, 0.018, 0.08, 0.018, toon(0xb56555), 0.068, 0.22, 0.136, 0, 0, -0.2); // canonical left eye scar!
  box(H, 0.066, 0.038, 0.018, toon(0x121218), -0.062, 0.165, 0.135);
  box(H, 0.066, 0.038, 0.018, toon(0x121218), 0.062, 0.165, 0.135);
  const eyeR = box(H, 0.044, 0.032, 0.022, EYE_R, -0.062, 0.165, 0.142);
  const eyeL = box(H, 0.044, 0.032, 0.022, EYE_L, 0.062, 0.165, 0.142);
  box(H, 0.014, 0.024, 0.025, toon(0x09090d), -0.062, 0.165, 0.147);
  box(H, 0.014, 0.024, 0.025, toon(0x09090d), 0.062, 0.165, 0.147);
  // Sharp nose & feral smirk
  box(H, 0.032, 0.045, 0.03, SKIN_D, 0, 0.122, 0.142);
  box(H, 0.078, 0.018, 0.02, toon(0xf5f2ec), 0.008, 0.075, 0.138, 0, 0, 0.08); // clenched feral grin!

  // ---- Arms: Bare muscular deltoids/biceps + bandaged martial forearms + clawed hands ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.175, 0.11, 0.18, SHIRT, 0, -0.02, 0); // tight shoulder cap
    box(a, 0.155, 0.24, 0.155, SKIN, 0, -0.17, 0); // muscular bicep/tricep
    box(e, 0.14, 0.13, 0.14, SKIN, 0, -0.06, 0);
    // Martial bandage wraps around lower forearm & wrist
    box(e, 0.145, 0.16, 0.145, WRAP, 0, -0.18, 0);
    evoVeins.push(box(e, 0.152, 0.03, 0.152, VEIN_MAT, 0, -0.15, 0, 0, 0, sg * 0.25));
    box(h, 0.125, 0.13, 0.125, SKIN, 0, -0.06, 0);
    box(h, 0.13, 0.038, 0.13, WRAP, 0, -0.02, 0); // knuckle tape
    box(h, 0.032, 0.06, 0.06, SKIN, sg * 0.062, -0.04, 0.04);
  }

  // ---- Legs: Baggy Kung-Fu pants, white shin wraps & Tai-Chi martial shoes ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.47, 0.23, PANTS, sg * 0.01, -0.22, 0);
    box(k, 0.21, 0.24, 0.22, PANTS_D, 0, -0.11, 0);
    box(k, 0.135, 0.18, 0.145, WRAP, 0, -0.31, 0); // tight ankle wraps
    box(f, 0.15, 0.075, 0.27, SHOE, 0, -0.04, 0.055);
    box(f, 0.152, 0.02, 0.272, WRAP, 0, -0.072, 0.055); // white martial sole rim
  }

  // ---- Stage 2 Awakened Monster Carapace Armor (shoulders + forearm blades + crown horns) ----
  const evoArmor = new THREE.Group();
  J.chest.add(evoArmor);
  for (const sx of [-1, 1]) {
    box(evoArmor, 0.22, 0.16, 0.28, MONSTER_SHELL, sx * 0.27, 0.31, 0, 0, 0, -sx * 0.35);
    box(evoArmor, 0.08, 0.04, 0.29, MONSTER_GLOW, sx * 0.27, 0.35, 0, 0, 0, -sx * 0.35);
  }
  box(evoArmor, 0.26, 0.05, 0.03, MONSTER_GLOW, 0, 0.21, 0.132);
  evoArmor.visible = false;
  evoVeins.forEach((v) => (v.visible = false));

  // ---- 4 Limb Kinetic Emitters (fists & heels) ----
  const fistR = new THREE.Object3D(); fistR.position.set(0, -0.1, 0.04); J.handR.add(fistR);
  const fistL = new THREE.Object3D(); fistL.position.set(0, -0.1, 0.04); J.handL.add(fistL);
  const heelR = new THREE.Object3D(); heelR.position.set(0, -0.04, 0.14); J.footR.add(heelR);
  const heelL = new THREE.Object3D(); heelL.position.set(0, -0.04, 0.14); J.footL.add(heelL);

  // Invisible dummy swords so base Player weapon slots remain valid while Garou fights 100% bare-handed
  const mkDummy = () => {
    const d = buildSword(0, 0, 0, 0.02, 'fist');
    d.group.visible = false;
    return d;
  };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1);
  an0.add(d0.group);
  an1.add(d1.group);
  const spirit = new THREE.Group();
  spirit.add(d2.group);
  spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.82, 2.35, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x2ce8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.05;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.04);

  return {
    rig,
    swords: [d0, d1, d2],
    sheathAnchors: [an0, an1],
    spirit,
    aura,
    tails,
    hairMeshes,
    eyeR,
    eyeL,
    evoVeins,
    evoArmor,
    fistR,
    fistL,
    heelR,
    heelL,
  };
}
