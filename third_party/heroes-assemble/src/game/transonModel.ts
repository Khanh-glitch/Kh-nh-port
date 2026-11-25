import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface TranSonModel extends HeroModel {
  /** forearm-mounted disc (hidden while it flies) */
  shield: THREE.Group;
  eyes: THREE.Mesh[];
  crest: THREE.Mesh[];
  tabard: THREE.Group;
  gauntlet: THREE.Mesh;
}

/** flat-shaded 8-sided prism (voxel-friendly disc / boss) */
function prism(parent: THREE.Object3D, r: number, h: number, mat: THREE.Material, y = 0, segs = 8, rTop = r) {
  const g = new THREE.CylinderGeometry(rTop, r, h, segs).toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.y = y; m.rotation.y = Math.PI / segs;
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Thiên Thuẫn — bronze-rimmed octagonal disc with a jade face and an ivory mountain crest. Local +Y is the face normal. */
export function buildShieldDisc(): { group: THREE.Group; crest: THREE.Mesh[] } {
  const g = new THREE.Group();
  const BRONZE = toon(0xb8863a, 0x2a1c05), BRONZE_D = toon(0x8a6228), JADE = toon(0x3fc9a0, 0x0e3f30), JADE_D = toon(0x1f6f58), IVORY = toon(0xe8e2d0, 0x333028), LEATHER = toon(0x4a3426);
  prism(g, 0.47, 0.05, BRONZE, 0);                 // rim
  prism(g, 0.41, 0.062, JADE_D, 0.004);            // face plate
  prism(g, 0.3, 0.07, JADE, 0.008);                // inner field
  prism(g, 0.33, 0.012, BRONZE_D, 0.045);          // thin bronze ring
  prism(g, 0.2, 0.08, JADE_D, 0.012);
  prism(g, 0.11, 0.1, BRONZE, 0.02);               // boss
  prism(g, 0.05, 0.12, IVORY, 0.03, 8, 0.03);      // peak gem
  // mountain crest 山 : three ivory peaks
  const crest: THREE.Mesh[] = [];
  crest.push(box(g, 0.05, 0.02, 0.17, IVORY, 0, 0.056, 0.2));
  crest.push(box(g, 0.05, 0.02, 0.12, IVORY, 0.12, 0.056, 0.17));
  crest.push(box(g, 0.05, 0.02, 0.12, IVORY, -0.12, 0.056, 0.17));
  crest.push(box(g, 0.3, 0.02, 0.05, IVORY, 0, 0.056, 0.12));
  // 8 rivets around the rim
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; box(g, 0.035, 0.02, 0.035, BRONZE_D, Math.cos(a) * 0.37, 0.052, Math.sin(a) * 0.37); }
  // straps on the back
  box(g, 0.08, 0.03, 0.34, LEATHER, 0.14, -0.04, 0);
  box(g, 0.08, 0.03, 0.34, LEATHER, -0.14, -0.04, 0);
  box(g, 0.34, 0.03, 0.06, LEATHER, 0, -0.04, 0);
  return { group: g, crest };
}

/**
 * Trấn Sơn — "Mountain Warden". A grounded shield-bearer: teal tactical plate, bronze trim,
 * ivory tabard, a bronze knuckle gauntlet and the octagonal Thiên Thuẫn strapped to the left forearm.
 */
export function buildTranSon(): TranSonModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xd9a47c), SKIN_D = toon(0xb3825c);
  const PLATE = toon(0x1f4f4a), PLATE_D = toon(0x163a36), PLATE_L = toon(0x2a6b63);
  const BRONZE = toon(0xb8863a, 0x2a1c05), BRONZE_D = toon(0x8a6228);
  const IVORY = toon(0xe8e2d0), IVORY_D = toon(0xc9c2ad);
  const JADE = toon(0x3fc9a0, 0x0e3f30);
  const SUIT = toon(0x2a2f36), SUIT_D = toon(0x1c1f25);
  const LEATHER = toon(0x4a3426), LEATHER_D = toon(0x2e2018);
  const HAIR = toon(0x2a1e18), HAIR_L = toon(0x3d2c22);
  const EYE = toon(0xffc24a, 0x7a4a00);

  // ---- hips: belt, tassets, tabard ----
  box(J.hips, 0.38, 0.22, 0.25, SUIT, 0, -0.02, 0);
  box(J.hips, 0.42, 0.1, 0.28, LEATHER, 0, 0.08, 0);
  box(J.hips, 0.1, 0.09, 0.04, BRONZE, 0, 0.08, 0.15);
  box(J.hips, 0.09, 0.3, 0.2, PLATE, 0.23, -0.12, 0, 0, 0, 0.1);   // tassets
  box(J.hips, 0.09, 0.3, 0.2, PLATE, -0.23, -0.12, 0, 0, 0, -0.1);
  box(J.hips, 0.1, 0.03, 0.21, BRONZE_D, 0.23, -0.26, 0, 0, 0, 0.1);
  box(J.hips, 0.1, 0.03, 0.21, BRONZE_D, -0.23, -0.26, 0, 0, 0, -0.1);
  const tabard = new THREE.Group(); tabard.position.set(0, 0.02, 0.14); J.hips.add(tabard);
  box(tabard, 0.2, 0.46, 0.03, IVORY, 0, -0.23, 0);
  box(tabard, 0.06, 0.44, 0.032, JADE, 0, -0.22, 0.003);
  box(tabard, 0.22, 0.04, 0.034, BRONZE_D, 0, -0.45, 0);
  box(J.hips, 0.26, 0.4, 0.03, IVORY_D, 0, -0.22, -0.14, 0.1, 0, 0);  // back cloth

  // ---- abdomen / chest plates ----
  box(J.spine, 0.33, 0.26, 0.21, SUIT, 0, 0.12, 0);
  box(J.spine, 0.3, 0.07, 0.23, PLATE_D, 0, 0.06, 0);
  box(J.spine, 0.3, 0.07, 0.23, PLATE, 0, 0.16, 0);
  box(J.chest, 0.46, 0.34, 0.26, SUIT_D, 0, 0.15, 0);
  box(J.chest, 0.48, 0.3, 0.1, PLATE, 0, 0.16, 0.1);                // breastplate
  box(J.chest, 0.5, 0.3, 0.1, PLATE_D, 0, 0.16, -0.1);              // backplate
  box(J.chest, 0.5, 0.1, 0.28, PLATE, 0, 0.3, 0);                   // shoulder yoke
  box(J.chest, 0.52, 0.03, 0.29, BRONZE_D, 0, 0.245, 0);
  box(J.chest, 0.05, 0.3, 0.02, BRONZE_D, 0.14, 0.16, 0.155);        // chest seams
  box(J.chest, 0.05, 0.3, 0.02, BRONZE_D, -0.14, 0.16, 0.155);
  // bronze mountain crest on the chest
  const crest: THREE.Mesh[] = [];
  crest.push(box(J.chest, 0.04, 0.16, 0.02, BRONZE, 0, 0.17, 0.16));
  crest.push(box(J.chest, 0.04, 0.1, 0.02, BRONZE, 0.08, 0.14, 0.16));
  crest.push(box(J.chest, 0.04, 0.1, 0.02, BRONZE, -0.08, 0.14, 0.16));
  crest.push(box(J.chest, 0.2, 0.03, 0.02, BRONZE, 0, 0.09, 0.16));
  box(J.chest, 0.05, 0.05, 0.02, JADE, 0, 0.21, 0.165);
  // pauldrons: big layered left (shield side), compact right
  for (let i = 0; i < 3; i++) box(J.chest, 0.3 - i * 0.03, 0.06, 0.28 - i * 0.03, i === 1 ? PLATE_L : PLATE, 0.3 + i * 0.015, 0.36 - i * 0.055, 0, 0, 0, 0.35 + i * 0.1);
  box(J.chest, 0.3, 0.03, 0.29, BRONZE_D, 0.3, 0.385, 0, 0, 0, 0.35);
  box(J.chest, 0.22, 0.08, 0.26, PLATE, -0.3, 0.34, 0, 0, 0, -0.3);
  box(J.chest, 0.22, 0.03, 0.27, BRONZE_D, -0.3, 0.37, 0, 0, 0, -0.3);
  // collar
  box(J.chest, 0.26, 0.08, 0.26, PLATE_D, 0, 0.36, -0.02);

  // ---- neck & head ----
  box(J.neck, 0.13, 0.1, 0.13, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.25, 0.27, 0.25, SKIN, 0, 0.14, 0.01);
  box(H, 0.27, 0.1, 0.27, HAIR, 0, 0.3, -0.01);                     // short cropped hair
  box(H, 0.27, 0.2, 0.06, HAIR, 0, 0.19, -0.12);
  box(H, 0.05, 0.14, 0.2, HAIR, 0.125, 0.22, -0.03);
  box(H, 0.05, 0.14, 0.2, HAIR, -0.125, 0.22, -0.03);
  box(H, 0.2, 0.05, 0.05, HAIR_L, 0, 0.27, 0.12);                   // fringe
  box(H, 0.285, 0.045, 0.285, BRONZE, 0, 0.235, 0);                 // brow band
  box(H, 0.06, 0.06, 0.03, JADE, 0, 0.235, 0.145);                  // jade gem
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    box(H, 0.075, 0.024, 0.02, HAIR, sx * 0.063, 0.2, 0.14, 0, 0, sx * 0.22);
    box(H, 0.06, 0.038, 0.02, IVORY, sx * 0.063, 0.165, 0.138);
    eyes.push(box(H, 0.04, 0.038, 0.025, EYE, sx * 0.063, 0.165, 0.145));
  }
  box(H, 0.035, 0.05, 0.03, SKIN_D, 0, 0.12, 0.145);
  box(H, 0.07, 0.014, 0.02, SKIN_D, 0, 0.07, 0.14);
  box(H, 0.13, 0.05, 0.02, SKIN_D, 0, 0.045, 0.138);                // stubble
  box(H, 0.02, 0.09, 0.02, SKIN_D, 0.1, 0.17, 0.142, 0, 0, 0.2);    // old scar

  // ---- arms ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.2, 0.2, PLATE, 0, -0.05, 0);
    box(a, 0.19, 0.28, 0.2, SUIT, 0, -0.17, 0);
    box(a, 0.21, 0.08, 0.21, LEATHER, 0, -0.26, 0);
    if (s === 'L') { box(e, 0.14, 0.26, 0.14, BRONZE_D, 0, -0.12, 0); box(e, 0.15, 0.04, 0.15, BRONZE, 0, -0.03, 0); box(e, 0.15, 0.04, 0.15, BRONZE, 0, -0.22, 0); }
    else { box(e, 0.13, 0.26, 0.13, SUIT, 0, -0.12, 0); box(e, 0.14, 0.05, 0.14, LEATHER, 0, -0.06, 0); box(e, 0.14, 0.05, 0.14, LEATHER, 0, -0.17, 0); }
    box(h, 0.12, 0.13, 0.12, SKIN, 0, -0.06, 0);
    box(h, 0.03, 0.06, 0.06, SKIN, sg * 0.06, -0.04, 0.04);
  }
  // bronze knuckle gauntlet (right)
  const gauntlet = box(J.handR, 0.15, 0.09, 0.15, BRONZE, 0, -0.1, 0.01);
  for (let i = 0; i < 3; i++) box(J.handR, 0.03, 0.03, 0.03, BRONZE_D, -0.04 + i * 0.04, -0.14, 0.07);
  box(J.handR, 0.15, 0.03, 0.15, LEATHER_D, 0, -0.03, 0.01);

  // the shield rides on the dorsal left forearm; its +Y normal is turned to local -Z (faces forward in a cross guard)
  const sd = buildShieldDisc();
  const shield = new THREE.Group();
  shield.position.set(0.04, 0.13, -0.1);
  shield.rotation.x = -Math.PI / 2;
  shield.add(sd.group);
  J.handL.add(shield);

  // ---- legs ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.2, 0.46, 0.22, SUIT, sg * 0.01, -0.22, 0);
    box(t, 0.14, 0.34, 0.08, PLATE, sg * 0.02, -0.2, 0.1);          // thigh plate
    box(t, 0.21, 0.05, 0.23, LEATHER, 0, -0.1, 0);
    box(k, 0.19, 0.3, 0.2, SUIT, 0, -0.14, 0);
    box(k, 0.16, 0.1, 0.1, BRONZE, 0, -0.03, 0.08);                // knee cap
    box(k, 0.12, 0.26, 0.06, PLATE, 0, -0.17, 0.09);               // shin guard
    box(k, 0.2, 0.08, 0.21, LEATHER_D, 0, -0.36, 0);
    box(f, 0.16, 0.09, 0.28, LEATHER_D, 0, -0.045, 0.05);
    box(f, 0.165, 0.05, 0.08, BRONZE_D, 0, -0.03, 0.17);           // toe cap
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.85, 2.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x3fc9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.08;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.05);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], shield, eyes, crest: [...crest, ...sd.crest], tabard, gauntlet };
}
