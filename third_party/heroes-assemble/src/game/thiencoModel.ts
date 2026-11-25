import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface ThienCoModel extends HeroModel {
  /** anchors where flame cones are mounted: -Y of each anchor is the exhaust direction */
  backNozzles: THREE.Group[];
  footNozzles: THREE.Group[];
  palmNozzles: THREE.Group[];
  /** meshes whose (cloned) material glows with core energy */
  coreMeshes: THREE.Mesh[];
  lineMeshes: THREE.Mesh[];
  visor: THREE.Mesh;
  wings: THREE.Group[];
  chestVents: THREE.Mesh[];
}

function prism(parent: THREE.Object3D, r: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, segs = 6) {
  const g = new THREE.CylinderGeometry(r, r, h, segs).toNonIndexed();
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Thiên Cơ — Mk.Ø "Steel Crane" armour. Pearl-white plates over gunmetal servos, violet energy
 * conduits, a hexagonal chest core, crane-wing back fins and thruster nozzles at back, heels and palms.
 */
export function buildThienCo(): ThienCoModel {
  const rig = new Rig();
  const J = rig.j;
  const WHITE = toon(0xe6e9f0), WHITE_D = toon(0xb9bfcc), WHITE_L = toon(0xf6f7fa);
  const GUN = toon(0x3a3f4a), GUN_D = toon(0x262a32), GUN_L = toon(0x4e5563);
  const VIOLET = toon(0x9a5cff, 0x5a2cc0, true);
  const CORE = toon(0xe8dcff, 0xb080ff, true);
  const NOZ = toon(0x9ff8ff, 0x30a0c0, true);
  const AMBER = toon(0xffb050, 0x804000, true);
  const coreMeshes: THREE.Mesh[] = [], lineMeshes: THREE.Mesh[] = [];
  const line = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const m = box(p, w, h, d, VIOLET, x, y, z, rx, ry, rz); lineMeshes.push(m); return m; };

  // ---- pelvis & hip pods ----
  box(J.hips, 0.36, 0.22, 0.24, GUN, 0, -0.02, 0);
  box(J.hips, 0.3, 0.16, 0.1, WHITE, 0, -0.02, 0.1);                 // codpiece plate
  box(J.hips, 0.42, 0.1, 0.27, GUN_D, 0, 0.08, 0);
  box(J.hips, 0.12, 0.22, 0.24, WHITE, 0.22, -0.06, 0);              // hip pods
  box(J.hips, 0.12, 0.22, 0.24, WHITE, -0.22, -0.06, 0);
  line(J.hips, 0.13, 0.03, 0.12, 0.22, -0.08, 0.02);
  line(J.hips, 0.13, 0.03, 0.12, -0.22, -0.08, 0.02);
  box(J.hips, 0.3, 0.26, 0.08, WHITE_D, 0, -0.1, -0.13);             // rear plate

  // ---- abdomen: segmented servo plates ----
  box(J.spine, 0.32, 0.26, 0.2, GUN_D, 0, 0.12, 0);
  for (let i = 0; i < 3; i++) box(J.spine, 0.26 - i * 0.02, 0.05, 0.22, i % 2 ? WHITE_D : WHITE, 0, 0.04 + i * 0.08, 0);
  line(J.spine, 0.04, 0.24, 0.02, 0.1, 0.12, 0.11);
  line(J.spine, 0.04, 0.24, 0.02, -0.1, 0.12, 0.11);

  // ---- chest: pectoral plates, core, collar, shoulder pods, wings, back thrusters ----
  box(J.chest, 0.46, 0.34, 0.26, GUN_D, 0, 0.15, 0);
  box(J.chest, 0.2, 0.3, 0.1, WHITE, 0.14, 0.17, 0.11, 0, -0.1, 0);  // pectorals
  box(J.chest, 0.2, 0.3, 0.1, WHITE, -0.14, 0.17, 0.11, 0, 0.1, 0);
  box(J.chest, 0.5, 0.3, 0.1, WHITE_D, 0, 0.16, -0.1);               // back plate
  box(J.chest, 0.5, 0.1, 0.28, WHITE, 0, 0.3, 0);                    // yoke
  box(J.chest, 0.24, 0.08, 0.26, GUN, 0, 0.36, -0.01);               // collar
  box(J.chest, 0.08, 0.08, 0.02, AMBER, 0.2, 0.3, 0.14);             // status lamps
  box(J.chest, 0.08, 0.08, 0.02, AMBER, -0.2, 0.3, 0.14);
  // hexagonal core
  prism(J.chest, 0.13, 0.05, GUN_L, 0, 0.15, 0.16, Math.PI / 2, 0, 0, 6);
  coreMeshes.push(prism(J.chest, 0.095, 0.07, CORE, 0, 0.15, 0.165, Math.PI / 2, 0, 0, 6));
  line(J.chest, 0.02, 0.16, 0.02, 0.09, 0.08, 0.165, 0, 0, -0.6);
  line(J.chest, 0.02, 0.16, 0.02, -0.09, 0.08, 0.165, 0, 0, 0.6);
  // shoulder pods
  for (const sx of [1, -1]) {
    box(J.chest, 0.26, 0.14, 0.28, WHITE, sx * 0.31, 0.36, 0, 0, 0, sx * 0.25);
    box(J.chest, 0.27, 0.04, 0.29, WHITE_D, sx * 0.31, 0.3, 0, 0, 0, sx * 0.25);
    line(J.chest, 0.27, 0.025, 0.08, sx * 0.31, 0.405, 0.08, 0, 0, sx * 0.25);
    prism(J.chest, 0.07, 0.06, GUN, sx * 0.42, 0.33, -0.1, 0, 0, Math.PI / 2, 6);
  }
  // chest vents (heat)
  const chestVents: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) chestVents.push(box(J.chest, 0.06, 0.02, 0.03, GUN, 0.12 + i * 0.05, 0.04, 0.155));
  for (let i = 0; i < 3; i++) chestVents.push(box(J.chest, 0.06, 0.02, 0.03, GUN, -0.12 - i * 0.05, 0.04, 0.155));
  // crane-wing fins on the back
  const wings: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const w = new THREE.Group(); w.position.set(sx * 0.16, 0.26, -0.16); J.chest.add(w);
    box(w, 0.36, 0.05, 0.03, WHITE, sx * 0.18, 0.1, 0, 0, 0, sx * 0.55);
    box(w, 0.28, 0.04, 0.03, WHITE_D, sx * 0.3, -0.02, -0.01, 0, 0, sx * 0.2);
    const l = box(w, 0.34, 0.015, 0.035, VIOLET, sx * 0.18, 0.12, 0.005, 0, 0, sx * 0.55); lineMeshes.push(l);
    wings.push(w);
  }
  // twin back thrusters
  const backNozzles: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    prism(J.chest, 0.075, 0.2, GUN, sx * 0.14, 0.14, -0.2, Math.PI / 2, 0, 0, 6);
    prism(J.chest, 0.055, 0.03, NOZ, sx * 0.14, 0.14, -0.305, Math.PI / 2, 0, 0, 6);
    const n = new THREE.Group(); n.position.set(sx * 0.14, 0.14, -0.31); n.rotation.x = Math.PI / 2; J.chest.add(n);
    backNozzles.push(n);
  }

  // ---- helmet ----
  box(J.neck, 0.14, 0.1, 0.14, GUN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.26, 0.28, 0.26, WHITE, 0, 0.14, 0);
  box(H, 0.22, 0.12, 0.05, WHITE_D, 0, 0.1, 0.14);                   // faceplate lower
  box(H, 0.22, 0.09, 0.05, WHITE_L, 0, 0.22, 0.14);                  // brow plate
  const visor = box(H, 0.2, 0.035, 0.03, CORE, 0, 0.165, 0.15);      // visor slit
  coreMeshes.push(visor);
  box(H, 0.12, 0.06, 0.04, GUN_D, 0, 0.055, 0.14);                   // chin guard
  box(H, 0.04, 0.05, 0.03, GUN, 0.1, 0.1, 0.145);                    // cheek vents
  box(H, 0.04, 0.05, 0.03, GUN, -0.1, 0.1, 0.145);
  box(H, 0.05, 0.14, 0.26, WHITE_L, 0, 0.33, -0.02, 0.25, 0, 0);     // crest fin
  line(H, 0.02, 0.1, 0.22, 0, 0.36, -0.03, 0.25, 0, 0);
  for (const sx of [1, -1]) { box(H, 0.04, 0.09, 0.16, WHITE_D, sx * 0.145, 0.2, -0.04, 0, 0, sx * -0.3); box(H, 0.05, 0.05, 0.05, GUN, sx * 0.14, 0.12, 0.02); }
  box(H, 0.27, 0.05, 0.27, GUN, 0, 0.01, -0.01);                     // neck seal

  // ---- arms: servo shoulders, plated upper arms, gauntlets, palm emitters ----
  const palmNozzles: THREE.Group[] = [];
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    prism(a, 0.11, 0.2, GUN, 0, -0.03, 0, 0, 0, Math.PI / 2, 6);     // shoulder servo
    box(a, 0.2, 0.26, 0.2, WHITE, 0, -0.17, 0);
    line(a, 0.03, 0.2, 0.03, sg * 0.1, -0.17, 0.08);
    box(a, 0.21, 0.05, 0.21, GUN_D, 0, -0.3, 0);
    prism(e, 0.085, 0.16, GUN, 0, -0.02, 0, 0, 0, Math.PI / 2, 6);   // elbow servo
    box(e, 0.16, 0.26, 0.16, WHITE, 0, -0.14, 0);                    // gauntlet
    box(e, 0.17, 0.08, 0.17, WHITE_D, 0, -0.24, 0);
    line(e, 0.17, 0.02, 0.03, 0, -0.1, 0.075);
    box(e, 0.05, 0.12, 0.04, GUN, sg * 0.085, -0.14, -0.04);         // forearm vent
    box(h, 0.13, 0.13, 0.12, GUN, 0, -0.06, 0);
    box(h, 0.04, 0.06, 0.06, GUN_L, sg * 0.065, -0.04, 0.04);
    const em = prism(h, 0.045, 0.02, CORE, 0, -0.125, 0, 0, 0, 0, 6); coreMeshes.push(em);   // palm emitter (fires along -Y)
    const n = new THREE.Group(); n.position.set(0, -0.135, 0); h.add(n); palmNozzles.push(n);
  }

  // ---- legs: thigh plates, knee servos, shins, boots with heel nozzles ----
  const footNozzles: THREE.Group[] = [];
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.2, 0.44, 0.22, GUN_D, sg * 0.01, -0.22, 0);
    box(t, 0.2, 0.34, 0.1, WHITE, sg * 0.01, -0.2, 0.1);
    box(t, 0.1, 0.34, 0.2, WHITE, sg * 0.1, -0.2, 0);
    line(t, 0.03, 0.3, 0.03, sg * 0.1, -0.2, 0.1);
    prism(k, 0.1, 0.2, GUN, 0, -0.02, 0, 0, 0, Math.PI / 2, 6);       // knee servo
    box(k, 0.18, 0.28, 0.18, WHITE, 0, -0.17, 0);
    box(k, 0.19, 0.08, 0.19, GUN_D, 0, -0.33, 0);
    line(k, 0.02, 0.22, 0.03, 0, -0.16, 0.09);
    box(f, 0.18, 0.1, 0.3, GUN, 0, -0.05, 0.05);
    box(f, 0.19, 0.05, 0.12, WHITE_D, 0, -0.02, 0.14);
    box(f, 0.1, 0.06, 0.08, NOZ, 0, -0.07, -0.08);                   // heel nozzle
    const n = new THREE.Group(); n.position.set(0, -0.1, -0.08); f.add(n); footNozzles.push(n);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.85, 2.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9a5cff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.08;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.06);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], backNozzles, footNozzles, palmNozzles, coreMeshes, lineMeshes, visor, wings, chestVents };
}
