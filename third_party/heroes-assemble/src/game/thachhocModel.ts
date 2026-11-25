import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export type Part = 'flask' | 'coil' | 'tube' | 'lens' | 'gear' | 'bellows' | 'baton' | 'plate';
export interface ThachHocModel extends HeroModel {
  hammer: THREE.Group;
  /** holders in each hand; named children are toggled by the fighter while assembling a device */
  propR: THREE.Group; propL: THREE.Group;
  vials: THREE.Mesh[];
  gauge: THREE.Mesh;
  spool: THREE.Object3D;
  goggles: THREE.Mesh[];
  heels: { R: THREE.Object3D; L: THREE.Object3D };
  hand: { R: THREE.Object3D; L: THREE.Object3D };
  pack: THREE.Object3D;
  spark: THREE.Object3D;
}

const COPPER = toon(0xc77b3b), COPPER_D = toon(0x8f542a), COPPER_L = toon(0xeaa066), STEEL = toon(0x8d97a3), STEEL_D = toon(0x5a636f), STONE = toon(0x9a9486), STONE_D = toon(0x6f6a60);
const WOOD = toon(0x7a5230), WOOD_D = toon(0x4f341f), LEATHER = toon(0x5b3a22);

/** Parts that fly into his hands while a device is assembled (authored at the origin, ~0.2 units). */
export function buildPart(kind: Part): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'flask') { box(g, 0.09, 0.12, 0.09, toon(0x7ff5dc, 0x2fb89c, true), 0, 0, 0); box(g, 0.04, 0.07, 0.04, toon(0xd8f0ee), 0, 0.09, 0); box(g, 0.05, 0.025, 0.05, WOOD, 0, 0.14, 0); }
  else if (kind === 'coil') { for (let i = 0; i < 4; i++) box(g, 0.14, 0.03, 0.14, COPPER_L, 0, -0.06 + i * 0.045, 0); box(g, 0.05, 0.2, 0.05, STEEL, 0, 0.02, 0); }
  else if (kind === 'tube') { box(g, 0.08, 0.08, 0.34, STEEL, 0, 0, 0); box(g, 0.1, 0.1, 0.05, COPPER, 0, 0, 0.14); box(g, 0.1, 0.1, 0.05, COPPER, 0, 0, -0.14); }
  else if (kind === 'lens') { box(g, 0.2, 0.2, 0.025, toon(0xcdfcff, 0x4fd0d8, true), 0, 0, 0); box(g, 0.23, 0.23, 0.02, COPPER, 0, 0, -0.02); }
  else if (kind === 'gear') { box(g, 0.16, 0.16, 0.04, STEEL, 0, 0, 0); box(g, 0.2, 0.05, 0.04, STEEL_D, 0, 0, 0, 0, 0, 0.78); box(g, 0.05, 0.2, 0.04, STEEL_D, 0, 0, 0); box(g, 0.2, 0.05, 0.04, STEEL_D, 0, 0, 0); }
  else if (kind === 'bellows') { for (let i = 0; i < 4; i++) box(g, 0.16 - i * 0.02, 0.05, 0.16 - i * 0.02, LEATHER, 0, i * 0.055 - 0.08, 0); box(g, 0.05, 0.06, 0.05, STEEL, 0, 0.14, 0); }
  else if (kind === 'baton') { box(g, 0.05, 0.05, 0.5, WOOD_D, 0, 0, 0); box(g, 0.08, 0.08, 0.1, COPPER, 0, 0, 0.28); box(g, 0.03, 0.03, 0.08, toon(0xbafff0, 0x3fe0c0, true), 0, 0, 0.36); }
  else { box(g, 0.34, 0.4, 0.03, toon(0x3a4048), 0, 0, 0); box(g, 0.3, 0.36, 0.035, toon(0xe8e0cc), 0, 0, 0.005); box(g, 0.1, 0.1, 0.04, COPPER, 0, 0, 0.02); }
  return g;
}

/**
 * Zenku — Thạch Học. Original design: a lean young inventor — spiky teal hair frosted white at the tips, amber goggles pushed up,
 * a cream lab smock tied at the sleeves over hemp, a bandolier of three glowing vials (ore / wire / reagent), a copper
 * gauge-gauntlet, spring-heeled boots and a workshop backpack with a wire spool, flasks and a tiny dish.
 */
export function buildThachHoc(): ThachHocModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xf0c4a0), SKIN_D = toon(0xcd9c78), HAIR = toon(0x1f8a7c), HAIR_D = toon(0x136259), TIP = toon(0xf1f5ea);
  const SMOCK = toon(0xe8e0cc), SMOCK_D = toon(0xc4bba4), HEMP = toon(0x4f8a74), HEMP_D = toon(0x356756), TAN = toon(0x8a7650), TAN_D = toon(0x6a5a3c);
  const TEAL = toon(0x3fe0c0, 0x1fa890, true), AMBER = toon(0xffb35a, 0xc07830, true);

  // hips: belt with tools, hemp trousers, tails of the smock
  box(J.hips, 0.4, 0.22, 0.25, TAN, 0, -0.02, 0); box(J.hips, 0.44, 0.07, 0.28, LEATHER, 0, 0.09, 0); box(J.hips, 0.06, 0.06, 0.03, COPPER_L, 0, 0.09, 0.15);
  for (const s of [-1, 1]) { box(J.hips, 0.09, 0.11, 0.07, WOOD_D, s * 0.17, 0.0, 0.15); box(J.hips, 0.015, 0.14, 0.015, STEEL, s * 0.2, 0.1, 0.17, 0, 0, s * 0.2); }
  box(J.hips, 0.12, 0.38, 0.05, SMOCK, -0.12, -0.2, -0.14, 0.08, 0, 0.04); box(J.hips, 0.12, 0.38, 0.05, SMOCK_D, 0.12, -0.2, -0.14, 0.08, 0, -0.04);

  // torso: hemp shirt, open smock, bandolier, copper buttons
  box(J.spine, 0.38, 0.3, 0.22, HEMP, 0, 0.12, 0);
  box(J.chest, 0.48, 0.4, 0.26, HEMP_D, 0, 0.15, 0);
  for (const s of [-1, 1]) { box(J.chest, 0.16, 0.44, 0.3, SMOCK, s * 0.2, 0.14, 0.0); box(J.chest, 0.17, 0.05, 0.31, SMOCK_D, s * 0.2, -0.05, 0.0); box(J.chest, 0.24, 0.12, 0.3, SMOCK, s * 0.34, 0.38, 0, 0, 0, -s * 0.2); }
  box(J.chest, 0.42, 0.1, 0.28, SMOCK_D, 0, 0.4, -0.02);
  box(J.chest, 0.07, 0.5, 0.33, LEATHER, 0.02, 0.17, 0.0, 0, 0, 0.62);
  const vials: THREE.Mesh[] = [];
  const vc = [0x9fb8d0, 0xff9a4a, 0x7dffa0];
  for (let i = 0; i < 3; i++) { const m = toon(vc[i], 0x000000, true); const v = box(J.chest, 0.06, 0.12, 0.06, m, -0.1 + i * 0.1, 0.28 - i * 0.12, 0.2, 0, 0, 0.62); vials.push(v); box(J.chest, 0.04, 0.03, 0.04, WOOD, -0.1 + i * 0.1 + 0.025, 0.35 - i * 0.12 + 0.02, 0.2); }
  for (let i = 0; i < 2; i++) box(J.chest, 0.025, 0.025, 0.025, COPPER_L, 0.12 - i * 0.16, 0.06 + i * 0.03, 0.17);

  // workshop backpack: frame, wire spool, flasks, dish, pipe
  const pack = new THREE.Group(); pack.position.set(0, 0.18, -0.24); J.chest.add(pack);
  box(pack, 0.34, 0.4, 0.14, WOOD, 0, 0, 0); box(pack, 0.38, 0.05, 0.16, WOOD_D, 0, 0.2, 0); box(pack, 0.38, 0.05, 0.16, WOOD_D, 0, -0.2, 0);
  const spool = new THREE.Group(); spool.position.set(-0.1, 0.0, -0.12); pack.add(spool);
  box(spool, 0.2, 0.2, 0.04, STEEL_D, 0, 0, 0.06); box(spool, 0.2, 0.2, 0.04, STEEL_D, 0, 0, -0.06); box(spool, 0.13, 0.13, 0.1, COPPER, 0, 0, 0); box(spool, 0.04, 0.04, 0.14, STEEL, 0, 0, 0);
  for (let i = 0; i < 2; i++) box(pack, 0.07, 0.15, 0.07, toon(i ? 0xff9a4a : 0x7ff5dc, i ? 0x884400 : 0x1f8f7a, true), 0.12 + i * 0.08, -0.04, -0.1);
  box(pack, 0.02, 0.4, 0.02, STEEL, 0.15, 0.4, 0.0); box(pack, 0.14, 0.14, 0.02, COPPER_L, 0.15, 0.62, 0.02, 0.3, 0, 0);
  box(pack, 0.05, 0.3, 0.05, COPPER_D, -0.14, 0.2, 0.04, 0, 0, 0.2);

  // head: sharp grin, spiky frosted hair, amber goggles on the forehead
  box(J.neck, 0.15, 0.12, 0.15, SKIN_D, 0, 0.03, 0); box(J.neck, 0.2, 0.04, 0.2, SMOCK_D, 0, -0.01, 0);
  const H = J.head;
  box(H, 0.27, 0.29, 0.27, SKIN, 0, 0.15, 0); box(H, 0.27, 0.07, 0.275, SKIN_D, 0, 0.02, 0);
  box(H, 0.3, 0.1, 0.3, HAIR, 0, 0.32, -0.01); box(H, 0.3, 0.2, 0.08, HAIR_D, 0, 0.2, -0.15);
  const spikes: [number, number, number, number, number][] = [[-0.12, 0.05, 0.2, 0.5, 0.35], [-0.04, 0.09, 0.26, 0.2, 0.15], [0.05, 0.08, 0.28, -0.1, -0.15], [0.12, 0.03, 0.22, -0.4, -0.4], [-0.1, -0.08, 0.22, 0.3, 0.4], [0.02, -0.1, 0.25, -0.1, -0.2], [0.11, -0.07, 0.2, -0.3, -0.5], [0.0, 0.12, 0.17, 0, 0]];
  for (const [x, z, h, tilt, rz] of spikes) { box(H, 0.07, h, 0.07, HAIR, x, 0.36 + h / 2 - 0.02, z, tilt * 0.6, 0, rz); box(H, 0.06, 0.08, 0.06, TIP, x + Math.sin(rz) * -h * 0.5, 0.36 + h - 0.02, z + Math.sin(tilt * 0.6) * -h * 0.4, tilt * 0.6, 0, rz); }
  box(H, 0.06, 0.045, 0.03, toon(0x111111), -0.07, 0.17, 0.14); box(H, 0.06, 0.045, 0.03, toon(0x111111), 0.07, 0.17, 0.14);
  box(H, 0.03, 0.03, 0.03, toon(0xffffff), -0.06, 0.18, 0.15); box(H, 0.03, 0.03, 0.03, toon(0xffffff), 0.08, 0.18, 0.15);
  box(H, 0.09, 0.025, 0.03, HAIR_D, -0.07, 0.215, 0.145, 0, 0, 0.3); box(H, 0.09, 0.025, 0.03, HAIR_D, 0.07, 0.215, 0.145, 0, 0, -0.3);
  box(H, 0.12, 0.03, 0.03, toon(0xb04a3a), 0.0, 0.07, 0.145, 0, 0, 0.1); box(H, 0.05, 0.02, 0.03, toon(0xffffff), 0.04, 0.075, 0.147);
  box(H, 0.34, 0.04, 0.3, LEATHER, 0, 0.29, 0.0, -0.15, 0, 0);
  const goggles: THREE.Mesh[] = [];
  for (const s of [-1, 1]) { box(H, 0.11, 0.11, 0.05, COPPER, s * 0.075, 0.33, 0.14, -0.15, 0, 0); goggles.push(box(H, 0.08, 0.08, 0.05, toon(0xffb35a, 0xd08838, true), s * 0.075, 0.33, 0.165, -0.15, 0, 0)); }

  // arms: smock sleeves knotted at the elbow, copper gauntlet with a gauge on the right, canvas wrap on the left
  let gauge!: THREE.Mesh, spark!: THREE.Object3D;
  const mkArm = (s: 'L' | 'R') => {
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.19, 0.3, 0.19, SMOCK, 0, -0.14, 0); box(a, 0.21, 0.07, 0.21, SMOCK_D, 0, -0.29, 0);
    box(e, 0.17, 0.1, 0.17, SKIN_D, 0, -0.04, 0); box(e, 0.18, 0.28, 0.18, SKIN, 0, -0.19, 0);
    if (s === 'R') {
      box(e, 0.22, 0.2, 0.22, COPPER, 0, -0.17, 0); box(e, 0.23, 0.03, 0.23, COPPER_L, 0, -0.08, 0); box(e, 0.23, 0.03, 0.23, COPPER_D, 0, -0.26, 0);
      box(e, 0.1, 0.1, 0.04, STEEL_D, 0, -0.17, 0.125); gauge = box(e, 0.012, 0.07, 0.02, toon(0xffb35a, 0xff8a1a, true), 0, -0.17, 0.15);
    } else { box(e, 0.2, 0.22, 0.2, toon(0xcdbf9a), 0, -0.17, 0); for (let i = 0; i < 3; i++) box(e, 0.215, 0.025, 0.215, toon(0x8d7b55), 0, -0.1 - i * 0.06, 0, 0, 0.3, 0); box(e, 0.03, 0.08, 0.03, COPPER, 0.0, -0.17, 0.12); }
    box(h, 0.17, 0.14, 0.17, SKIN, 0, -0.07, 0); box(h, 0.19, 0.04, 0.19, LEATHER, 0, -0.01, 0);
    const f = new THREE.Object3D(); f.position.set(0, -0.15, 0.04); h.add(f);
    if (s === 'L') { spark = new THREE.Object3D(); spark.position.set(0, -0.2, 0.08); h.add(spark); }
    return f;
  };
  const hand = { R: mkArm('R'), L: mkArm('L') };

  // legs: hemp trousers, wrapped shins, boots with spring heels
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.23, 0.42, 0.25, TAN, 0, -0.2, 0); box(t, 0.1, 0.12, 0.05, TAN_D, s === 'L' ? 0.13 : -0.13, -0.18, 0.07);
    box(k, 0.19, 0.42, 0.21, TAN_D, 0, -0.2, 0); for (let i = 0; i < 3; i++) box(k, 0.2, 0.03, 0.22, toon(0xcdbf9a), 0, -0.1 - i * 0.07, 0, 0, 0.2, 0);
    box(f, 0.19, 0.13, 0.33, LEATHER, 0, -0.03, 0.05); box(f, 0.2, 0.04, 0.37, WOOD_D, 0, -0.1, 0.06);
    const heel = new THREE.Group(); heel.position.set(0, -0.05, -0.12); f.add(heel);
    for (let i = 0; i < 3; i++) box(heel, 0.13, 0.025, 0.07, COPPER_L, 0, -0.01 - i * 0.03, 0);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.18); f.add(ft); return { ft, heel };
  };
  const lL = mkLeg('L'), lR = mkLeg('R');

  // hand props: tools & parts, one set per hand; the hammer is the default right-hand tool
  const hammer = new THREE.Group();
  box(hammer, 0.045, 0.05, 0.85, WOOD, 0, 0, 0.32); box(hammer, 0.08, 0.08, 0.05, COPPER, 0, 0, -0.08);
  for (let i = 0; i < 4; i++) box(hammer, 0.055, 0.06, 0.02, COPPER_L, 0, 0, 0.3 + i * 0.05);
  box(hammer, 0.2, 0.2, 0.3, STONE, 0, 0, 0.84); box(hammer, 0.21, 0.21, 0.06, COPPER, 0, 0, 0.7); box(hammer, 0.21, 0.21, 0.06, COPPER, 0, 0, 0.98); box(hammer, 0.12, 0.12, 0.1, STONE_D, 0, 0, 1.03);
  const mountR = new THREE.Group(); mountR.rotation.x = Math.PI / 2; rig.gripR.add(mountR);
  const mountL = new THREE.Group(); mountL.rotation.x = Math.PI / 2; rig.gripL.add(mountL);
  mountR.add(hammer);
  const propR = new THREE.Group(), propL = new THREE.Group(); rig.gripR.add(propR); rig.gripL.add(propL);
  for (const [name, kind] of [['flask', 'flask'], ['coil', 'coil'], ['tube', 'tube'], ['lens', 'lens'], ['gear', 'gear'], ['bellows', 'bellows'], ['baton', 'baton'], ['plate', 'plate']] as [string, Part][]) {
    const pr = buildPart(kind); pr.name = name; pr.visible = false; propR.add(pr);
    const pl = buildPart(kind); pl.name = name; pl.visible = false; propL.add(pl);
  }
  propR.position.set(0, -0.12, 0.05); propL.position.set(0, -0.12, 0.05);

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'tool'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x3fe0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1; rig.root.add(aura);
  rig.root.scale.setScalar(1.08);
  void TEAL; void AMBER;

  return { rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], hammer, propR, propL, vials, gauge, spool, goggles, heels: { R: lR.heel, L: lL.heel }, hand, pack, spark };
}
