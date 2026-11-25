import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface BaThienModel extends HeroModel {
  /** exposed star-core in the chest (emissive animated) */
  core: THREE.Mesh;
  coreMat: THREE.MeshToonMaterial;
  /** gauntlet plates & shoulder vents that ignite in pressure / collapse states */
  vents: THREE.Mesh[];
  ventMat: THREE.MeshToonMaterial;
  eyeMat: THREE.MeshToonMaterial;
  fistR: THREE.Object3D;
  fistL: THREE.Object3D;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
  /** orbiting gravitic shards around the back (visible in collapse state) */
  haloRing: THREE.Group;
  cloak: THREE.Group;
}

/**
 * Bá Thiên — Chinh Phục Giả Tinh Hà.
 * A towering conqueror built around mass: thick slab-armour of blackened starmetal over grey-blue skin,
 * a caged white-hot gravity core in the sternum, oversized siege gauntlets and a torn command cloak.
 * Original design — no borrowed emblems or weapons.
 */
export function buildBaThien(): BaThienModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0x6f7d94), SKIN_D = toon(0x56637a);
  const PLATE = toon(0x1c1f2b), PLATE_HI = toon(0x2c3144), BRONZE = toon(0x9a7a3c), BRONZE_D = toon(0x6f5729);
  const CLOTH = toon(0x3a1d2a), CLOTH_D = toon(0x26121b);
  const CORE_MAT = toon(0xfff2d0, 0xff9a3c, true);
  const VENT_MAT = toon(0x5f7cff, 0x1a2a80, true);
  const EYE_MAT = toon(0xcfe8ff, 0x7fb8ff, true);
  const vents: THREE.Mesh[] = [];

  // ---- Hips: siege belt, tassets ----
  box(J.hips, 0.5, 0.24, 0.32, PLATE, 0, -0.02, 0);
  box(J.hips, 0.56, 0.1, 0.36, BRONZE, 0, 0.09, 0);
  box(J.hips, 0.14, 0.12, 0.05, BRONZE_D, 0, 0.08, 0.19);
  box(J.hips, 0.2, 0.3, 0.08, PLATE_HI, 0.26, -0.18, 0.06, 0, 0, 0.12);
  box(J.hips, 0.2, 0.3, 0.08, PLATE_HI, -0.26, -0.18, 0.06, 0, 0, -0.12);
  // torn command cloak (two heavy panels hung from the shoulders, rooted on hips joint for sway)
  const cloak = new THREE.Group();
  cloak.position.set(0, 0.55, -0.2);
  J.chest.add(cloak);
  box(cloak, 0.62, 0.95, 0.05, CLOTH, 0, -0.5, -0.03, 0.08, 0, 0);
  box(cloak, 0.24, 0.5, 0.05, CLOTH_D, -0.2, -1.2, -0.08, 0.15, 0, 0.1);
  box(cloak, 0.22, 0.42, 0.05, CLOTH_D, 0.22, -1.15, -0.08, 0.15, 0, -0.1);

  // ---- Spine & Chest: massive slab chest-plate with the caged gravity core ----
  box(J.spine, 0.46, 0.3, 0.3, SKIN_D, 0, 0.12, 0);
  box(J.spine, 0.5, 0.14, 0.34, PLATE, 0, 0.06, 0);
  box(J.chest, 0.68, 0.42, 0.36, PLATE, 0, 0.16, 0);
  box(J.chest, 0.26, 0.2, 0.03, PLATE_HI, 0.2, 0.22, 0.185);
  box(J.chest, 0.26, 0.2, 0.03, PLATE_HI, -0.2, 0.22, 0.185);
  // core cage
  const core = box(J.chest, 0.14, 0.14, 0.1, CORE_MAT, 0, 0.17, 0.19);
  box(J.chest, 0.2, 0.03, 0.04, BRONZE, 0, 0.26, 0.21);
  box(J.chest, 0.2, 0.03, 0.04, BRONZE, 0, 0.08, 0.21);
  box(J.chest, 0.03, 0.2, 0.04, BRONZE, 0.1, 0.17, 0.21);
  box(J.chest, 0.03, 0.2, 0.04, BRONZE, -0.1, 0.17, 0.21);
  // pauldrons — huge, stepped
  for (const s of [-1, 1]) {
    box(J.chest, 0.3, 0.2, 0.36, PLATE, s * 0.42, 0.38, 0, 0, 0, -s * 0.2);
    box(J.chest, 0.24, 0.1, 0.3, BRONZE_D, s * 0.46, 0.49, 0, 0, 0, -s * 0.2);
    vents.push(box(J.chest, 0.08, 0.05, 0.22, VENT_MAT, s * 0.5, 0.42, 0, 0, 0, -s * 0.2));
  }
  box(J.chest, 0.4, 0.06, 0.3, BRONZE, 0, 0.38, -0.02); // collar

  // ---- Neck & Head: heavy jaw, scarred brow, cold glowing eyes, crested skull plate ----
  box(J.neck, 0.2, 0.12, 0.2, SKIN_D, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.3, 0.3, 0.3, SKIN, 0, 0.15, 0);
  box(H, 0.32, 0.1, 0.32, SKIN_D, 0, 0.02, 0); // jaw block
  box(H, 0.34, 0.12, 0.34, PLATE, 0, 0.3, -0.01); // skull plate
  box(H, 0.12, 0.08, 0.36, BRONZE, 0, 0.37, -0.02); // crest
  box(H, 0.05, 0.14, 0.05, BRONZE_D, 0, 0.44, -0.1);
  // ridged brow + eyes
  box(H, 0.3, 0.05, 0.04, PLATE_HI, 0, 0.23, 0.16);
  const eyeR = box(H, 0.06, 0.03, 0.03, EYE_MAT, -0.08, 0.18, 0.165);
  box(H, 0.06, 0.03, 0.03, EYE_MAT, 0.08, 0.18, 0.165);
  void eyeR;
  // chin ridges
  box(H, 0.04, 0.08, 0.04, SKIN_D, -0.06, 0.02, 0.16);
  box(H, 0.04, 0.08, 0.04, SKIN_D, 0.06, 0.02, 0.16);

  // ---- Arms: siege gauntlets ----
  const mkArm = (s: 'L' | 'R') => {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.24, 0.3, 0.24, SKIN, 0, -0.14, 0);
    box(a, 0.26, 0.1, 0.26, BRONZE_D, 0, -0.03, 0);
    box(e, 0.22, 0.16, 0.22, SKIN_D, 0, -0.06, 0);
    box(e, 0.3, 0.22, 0.3, PLATE, 0, -0.2, 0); // vambrace
    vents.push(box(e, 0.32, 0.04, 0.1, VENT_MAT, 0, -0.16, 0.1));
    vents.push(box(e, 0.32, 0.04, 0.1, VENT_MAT, 0, -0.24, 0.1));
    box(h, 0.26, 0.2, 0.26, PLATE_HI, 0, -0.08, 0); // fist block
    box(h, 0.28, 0.06, 0.28, BRONZE, 0, 0.0, 0);
    box(h, 0.08, 0.1, 0.1, PLATE, sg * 0.1, -0.1, 0.1);
    const fist = new THREE.Object3D(); fist.position.set(0, -0.16, 0.04); h.add(fist);
    return fist;
  };
  const fistL = mkArm('L'), fistR = mkArm('R');

  // ---- Legs: armoured columns ----
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.26, 0.42, 0.28, CLOTH, 0, -0.2, 0);
    box(t, 0.3, 0.16, 0.32, PLATE, 0, -0.12, 0);
    box(k, 0.24, 0.42, 0.26, PLATE, 0, -0.2, 0);
    box(k, 0.26, 0.1, 0.28, BRONZE_D, 0, -0.03, 0);
    box(f, 0.26, 0.12, 0.36, PLATE_HI, 0, -0.03, 0.04);
    box(f, 0.28, 0.06, 0.2, BRONZE, 0, 0.0, 0.1);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.14); f.add(ft);
    return ft;
  };
  const footL = mkLeg('L'), footR = mkLeg('R');

  // ---- Gravitic halo: shards orbiting behind the back (collapse state only) ----
  const haloRing = new THREE.Group();
  haloRing.position.set(0, 0.35, -0.3);
  haloRing.visible = false;
  haloRing.userData.noGhost = true;
  J.chest.add(haloRing);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const m = box(haloRing, 0.08, 0.26, 0.06, VENT_MAT, Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0, 0, 0, a + Math.PI / 2);
    m.castShadow = false;
    vents.push(m);
  }

  // dummy weapons (he fights bare-handed)
  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'fist'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x5f7cff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.2);

  return {
    rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [],
    core, coreMat: CORE_MAT, vents, ventMat: VENT_MAT, eyeMat: EYE_MAT, fistR, fistL, footR, footL, haloRing, cloak,
  };
}
