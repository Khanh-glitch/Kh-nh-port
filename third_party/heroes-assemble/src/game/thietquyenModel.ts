import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export interface ThietQuyenModel extends HeroModel {
  fistR: THREE.Object3D;
  fistL: THREE.Object3D;
  footR: THREE.Object3D;
  footL: THREE.Object3D;
  /** iron-coating shells around both fists (shown/blended by the Iron Will state) */
  ironR: THREE.Mesh[];
  ironL: THREE.Mesh[];
  ironMat: THREE.MeshToonMaterial;
  /** greatcoat panels that swing with momentum (secondary motion) */
  coat: THREE.Group;
  coatL: THREE.Group;
  coatR: THREE.Group;
  /** crimson veins on the forearms */
  veinMat: THREE.MeshToonMaterial;
  head: THREE.Object3D;
}

/**
 * Thiết Quyền — Huyền Thoại Quyền Hải Quân. An original design: a broad, barrel-chested veteran
 * with a grey crew-cut, short white beard and an old scar, a dark sea-navy greatcoat worn
 * cape-style over the shoulders (never sleeved), rolled shirt sleeves, wrapped knuckles and
 * steel-capped boots. No insignia is copied: the coat carries only a brass rope trim.
 */
export function buildThietQuyen(): ThietQuyenModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xd99a6c), SKIN_D = toon(0xb57c55), SKIN_H = toon(0xe8b088);
  const HAIR = toon(0xcfd2d6), BEARD = toon(0xeceef0);
  const SHIRT = toon(0xe9e4d6), SHIRT_D = toon(0xc9c2b0);
  const PANTS = toon(0x2a3550), PANTS_D = toon(0x1d253a);
  const COAT = toon(0x1b2a4a), COAT_D = toon(0x121c33), COAT_IN = toon(0x7a1e22);
  const BRASS = toon(0xc9a24a), BRASS_D = toon(0x8f7030);
  const BOOT = toon(0x23201e), STEEL = toon(0x8d939c);
  const WRAP = toon(0xf1ece0), WRAP_D = toon(0xcfc6b2);
  const BELT = toon(0x3b2a1c);
  const IRON = toon(0x15161c, 0x2a0508, true);
  const VEIN = toon(0x7a2a2a, 0x000000, true);
  const SCAR = toon(0x9c5a40);

  // ---- Hips ----
  box(J.hips, 0.5, 0.24, 0.32, PANTS, 0, -0.02, 0);
  box(J.hips, 0.54, 0.08, 0.35, BELT, 0, 0.09, 0);
  box(J.hips, 0.14, 0.1, 0.05, BRASS, 0, 0.09, 0.18);
  // sash knot
  box(J.hips, 0.1, 0.22, 0.04, COAT_IN, 0.18, -0.06, 0.17, 0, 0, 0.15);

  // ---- Spine / chest: barrel torso, open-collar shirt ----
  box(J.spine, 0.5, 0.3, 0.32, SHIRT, 0, 0.12, 0);
  box(J.spine, 0.52, 0.06, 0.33, SHIRT_D, 0, 0.0, 0);
  box(J.chest, 0.66, 0.42, 0.4, SHIRT, 0, 0.15, 0);
  box(J.chest, 0.6, 0.12, 0.36, SHIRT_D, 0, -0.04, 0);
  box(J.chest, 0.2, 0.2, 0.05, SKIN, 0, 0.28, 0.2); // open collar
  box(J.chest, 0.08, 0.1, 0.06, SHIRT_D, 0.12, 0.3, 0.2, 0, 0, -0.5);
  box(J.chest, 0.08, 0.1, 0.06, SHIRT_D, -0.12, 0.3, 0.2, 0, 0, 0.5);
  // pecs (mass)
  box(J.chest, 0.26, 0.16, 0.06, SHIRT, 0.14, 0.16, 0.2);
  box(J.chest, 0.26, 0.16, 0.06, SHIRT, -0.14, 0.16, 0.2);
  // traps / shoulders
  box(J.chest, 0.78, 0.14, 0.36, SHIRT_D, 0, 0.34, -0.02);

  // ---- Greatcoat worn over the shoulders (cape style) ----
  const coat = new THREE.Group();
  coat.position.set(0, 0.42, -0.08);
  J.chest.add(coat);
  box(coat, 0.92, 0.1, 0.46, COAT, 0, 0, 0.04);            // shoulder mantle
  box(coat, 0.96, 0.04, 0.5, BRASS, 0, -0.06, 0.04);       // rope trim
  box(coat, 0.3, 0.16, 0.08, COAT_D, 0, 0.08, -0.18);      // turned-up collar
  const coatL = new THREE.Group(); coatL.position.set(0.3, -0.04, -0.12); coat.add(coatL);
  const coatR = new THREE.Group(); coatR.position.set(-0.3, -0.04, -0.12); coat.add(coatR);
  for (const [g, s] of [[coatL, 1], [coatR, -1]] as const) {
    box(g, 0.36, 1.25, 0.06, COAT, s * 0.02, -0.62, 0);
    box(g, 0.34, 1.2, 0.02, COAT_IN, s * 0.02, -0.6, 0.04);
    box(g, 0.04, 1.25, 0.07, BRASS_D, s * 0.19, -0.62, 0);
    box(g, 0.36, 0.06, 0.07, BRASS, s * 0.02, -1.24, 0);
  }
  // back panel
  box(coat, 0.3, 1.1, 0.05, COAT_D, 0, -0.58, -0.17);

  // ---- Neck / head ----
  box(J.neck, 0.24, 0.14, 0.22, SKIN_D, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.34, 0.36, 0.32, SKIN, 0, 0.16, 0.01);
  box(H, 0.36, 0.08, 0.34, HAIR, 0, 0.34, 0);              // crew cut
  box(H, 0.36, 0.14, 0.06, HAIR, 0, 0.27, -0.15);
  box(H, 0.05, 0.12, 0.2, HAIR, 0.17, 0.25, -0.03);
  box(H, 0.05, 0.12, 0.2, HAIR, -0.17, 0.25, -0.03);
  box(H, 0.3, 0.05, 0.04, HAIR, 0, 0.255, 0.165);           // heavy brow
  box(H, 0.06, 0.03, 0.02, toon(0x101010), 0.08, 0.2, 0.17);
  box(H, 0.06, 0.03, 0.02, toon(0x101010), -0.08, 0.2, 0.17);
  box(H, 0.02, 0.12, 0.02, SCAR, 0.09, 0.2, 0.175, 0, 0, 0.2); // scar over left eye
  box(H, 0.08, 0.08, 0.06, SKIN_H, 0, 0.14, 0.18);          // nose
  box(H, 0.34, 0.12, 0.1, BEARD, 0, 0.03, 0.13);            // short beard
  box(H, 0.24, 0.08, 0.08, BEARD, 0, -0.04, 0.14);
  box(H, 0.16, 0.03, 0.03, toon(0x5a2a20), 0, 0.08, 0.19);  // grin
  box(H, 0.06, 0.1, 0.08, SKIN_D, 0.18, 0.16, 0);           // ears
  box(H, 0.06, 0.1, 0.08, SKIN_D, -0.18, 0.16, 0);

  // ---- Arms: huge forearms, rolled sleeves, wrapped fists with iron shells ----
  const ironMat = IRON;
  const ironR: THREE.Mesh[] = [], ironL: THREE.Mesh[] = [];
  const mkArm = (s: 'L' | 'R') => {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.26, 0.2, 0.26, SHIRT, sg * 0.02, -0.04, 0);
    box(a, 0.24, 0.24, 0.24, SKIN, sg * 0.01, -0.2, 0);      // bicep
    box(a, 0.27, 0.08, 0.27, SHIRT_D, sg * 0.01, -0.1, 0);   // rolled sleeve
    box(e, 0.24, 0.3, 0.24, SKIN, 0, -0.14, 0);              // forearm
    box(e, 0.26, 0.1, 0.26, SKIN_D, 0, -0.04, 0);
    box(e, 0.03, 0.2, 0.02, VEIN, sg * 0.08, -0.14, 0.12);
    box(e, 0.25, 0.08, 0.25, WRAP_D, 0, -0.27, 0);
    box(h, 0.24, 0.2, 0.24, WRAP, 0, -0.08, 0);              // fist block
    box(h, 0.25, 0.05, 0.12, WRAP_D, 0, -0.17, 0.07);        // knuckle band
    box(h, 0.08, 0.1, 0.1, SKIN, sg * 0.11, -0.06, 0.07);    // thumb
    const list = s === 'L' ? ironL : ironR;
    list.push(box(h, 0.29, 0.25, 0.29, IRON, 0, -0.09, 0));
    list.push(box(e, 0.29, 0.14, 0.29, IRON, 0, -0.24, 0));
    for (const m of list) { m.visible = false; m.castShadow = false; }
    const fist = new THREE.Object3D(); fist.position.set(0, -0.16, 0.04); h.add(fist);
    return fist;
  };
  const fistL = mkArm('L'), fistR = mkArm('R');

  // ---- Legs ----
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.26, 0.44, 0.28, PANTS, 0, -0.2, 0);
    box(k, 0.22, 0.26, 0.24, PANTS_D, 0, -0.12, 0);
    box(k, 0.25, 0.22, 0.27, BOOT, 0, -0.32, 0);
    box(f, 0.25, 0.12, 0.36, BOOT, 0, -0.03, 0.05);
    box(f, 0.26, 0.05, 0.12, STEEL, 0, -0.04, 0.2);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.14); f.add(ft);
    return ft;
  };
  const footL = mkLeg('L'), footR = mkLeg('R');

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'fist'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1;
  rig.root.add(aura);
  rig.root.scale.setScalar(1.17);

  return {
    rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [],
    fistR, fistL, footR, footL, ironR, ironL, ironMat, coat, coatL, coatR, veinMat: VEIN, head: H,
  };
}
