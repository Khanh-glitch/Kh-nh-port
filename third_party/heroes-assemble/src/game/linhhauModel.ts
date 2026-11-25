import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';

export interface MorphStaff {
  pivot: THREE.Group;
  body: THREE.Group;
  core: THREE.Mesh;
  tipA: THREE.Group;
  tipB: THREE.Group;
  base: THREE.Object3D;
  tip: THREE.Object3D;
  glowMat: THREE.MeshToonMaterial;
}

export interface LinhHauModel extends HeroModel {
  staff: MorphStaff;
  tailSegs: THREE.Group[];
  ribbonL: THREE.Group;
  ribbonR: THREE.Group;
  scarf: THREE.Group;
  eyes: THREE.Mesh[];
  auraMats: THREE.MeshToonMaterial[];
}

export function buildLinhHau(isClone = false): LinhHauModel {
  const rig = new Rig();
  const J = rig.j;

  // Palette: golden-amber fur, crimson-gold cloud tunic, jade-gold circlet, mythic cyan-gold energy
  const FUR = toon(isClone ? 0xe5a858 : 0xd99242, isClone ? 0x3b2404 : 0x000000, isClone);
  const FUR_L = toon(0xf2be78, isClone ? 0x3a2400 : 0x000000, isClone);
  const TUNIC = toon(0xb8242c, isClone ? 0x2a0808 : 0x000000, isClone);
  const TUNIC_D = toon(0x74141a, 0, isClone);
  const GOLD = toon(0xffcb3b, isClone ? 0x805400 : 0x3a2600, isClone);
  const PANTS = toon(0x282430, 0, isClone);
  const JADE = toon(0x2ee6a8, 0x0d5c40, isClone);
  const EYE = toon(0xffe95a, 0xffaa00, isClone);
  const EYE_MARK = toon(0xc4222c, 0, isClone);
  const RIBBON = toon(0xffcf40, 0xff9810, true);
  if (isClone) {
    RIBBON.transparent = true;
    RIBBON.opacity = 0.78;
  }

  // ---- Hips & Silk Belt + Articulated 4-Segment Tail ----
  box(J.hips, 0.36, 0.2, 0.23, PANTS, 0, -0.02, 0);
  box(J.hips, 0.39, 0.08, 0.25, GOLD, 0, 0.07, 0);
  box(J.hips, 0.22, 0.26, 0.05, TUNIC, 0, -0.18, 0.125);
  box(J.hips, 0.22, 0.26, 0.05, TUNIC, 0, -0.18, -0.125);
  // Tiger-fur waist wrap accent
  box(J.hips, 0.4, 0.13, 0.26, FUR_L, 0, -0.06, 0);

  const tailSegs: THREE.Group[] = [];
  let tailParent: THREE.Object3D = J.hips;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.02 : 0, i === 0 ? -0.13 : -0.24);
    tailParent.add(seg);
    box(seg, 0.075 - i * 0.01, 0.075 - i * 0.01, 0.26, i === 3 ? GOLD : FUR, 0, 0, -0.12);
    tailSegs.push(seg);
    tailParent = seg;
  }

  // ---- Agile Spine & Crimson-Gold Tunic Chest ----
  box(J.spine, 0.32, 0.24, 0.2, TUNIC_D, 0, 0.12, 0);
  box(J.chest, 0.4, 0.31, 0.23, TUNIC, 0, 0.15, 0);
  box(J.chest, 0.18, 0.24, 0.04, FUR_L, 0, 0.16, 0.115); // open chest fur
  box(J.chest, 0.38, 0.08, 0.25, GOLD, 0, 0.28, 0); // shoulder armor collar
  // Flowing crimson scarf
  const scarf = new THREE.Group();
  scarf.position.set(0, 0.3, -0.12);
  J.chest.add(scarf);
  box(scarf, 0.34, 0.08, 0.28, TUNIC, 0, 0.02, 0.1);
  box(scarf, 0.16, 0.46, 0.04, TUNIC, -0.09, -0.24, -0.04, 0.22, 0, 0.1);
  box(scarf, 0.14, 0.38, 0.04, GOLD, 0.08, -0.2, -0.04, 0.18, 0, -0.12);

  // ---- Neck, Expressive Trickster Head, Circlet & Glowing Ribbons ----
  box(J.neck, 0.12, 0.09, 0.12, FUR, 0, 0.04, 0);
  box(J.head, 0.3, 0.31, 0.29, FUR, 0, 0.15, 0);
  box(J.head, 0.24, 0.21, 0.05, FUR_L, 0, 0.14, 0.135); // face mask fur
  // Crimson eye markings & blazing golden eyes
  box(J.head, 0.09, 0.04, 0.02, EYE_MARK, 0.07, 0.17, 0.155, 0, 0, -0.16);
  box(J.head, 0.09, 0.04, 0.02, EYE_MARK, -0.07, 0.17, 0.155, 0, 0, 0.16);
  const eyeL = box(J.head, 0.055, 0.032, 0.025, EYE, 0.07, 0.17, 0.16);
  const eyeR = box(J.head, 0.055, 0.032, 0.025, EYE, -0.07, 0.17, 0.16);
  // Ears
  box(J.head, 0.06, 0.11, 0.05, FUR_L, 0.17, 0.16, 0);
  box(J.head, 0.06, 0.11, 0.05, FUR_L, -0.17, 0.16, 0);
  // Spiky golden-amber mane hair
  box(J.head, 0.34, 0.12, 0.33, FUR, 0, 0.28, -0.01);
  box(J.head, 0.22, 0.1, 0.22, FUR_L, 0, 0.35, -0.03, -0.2, 0, 0);

  // Ornate Jade-Gold Circlet + Twin Energy Streamer Ribbons
  box(J.head, 0.33, 0.055, 0.32, GOLD, 0, 0.25, 0);
  box(J.head, 0.09, 0.08, 0.04, JADE, 0, 0.26, 0.16);
  const ribbonL = new THREE.Group();
  ribbonL.position.set(0.08, 0.31, -0.14);
  J.head.add(ribbonL);
  box(ribbonL, 0.04, 0.32, 0.04, RIBBON, 0.04, 0.1, -0.12, -0.55, 0, -0.2);
  box(ribbonL, 0.03, 0.36, 0.03, RIBBON, 0.1, 0.22, -0.34, -0.95, 0, -0.28);

  const ribbonR = new THREE.Group();
  ribbonR.position.set(-0.08, 0.31, -0.14);
  J.head.add(ribbonR);
  box(ribbonR, 0.04, 0.32, 0.04, RIBBON, -0.04, 0.1, -0.12, -0.55, 0, 0.2);
  box(ribbonR, 0.03, 0.36, 0.03, RIBBON, -0.1, 0.22, -0.34, -0.95, 0, 0.28);

  // ---- Nimble Armored Limbs ----
  const buildArm = (arm: THREE.Group, elbow: THREE.Group, hand: THREE.Group, side: number) => {
    box(arm, 0.18, 0.11, 0.18, GOLD, side * 0.03, -0.02, 0, 0, 0, -side * 0.18);
    box(arm, 0.13, 0.26, 0.13, FUR, 0, -0.16, 0);
    box(elbow, 0.12, 0.24, 0.12, FUR, 0, -0.13, 0);
    box(elbow, 0.14, 0.12, 0.14, GOLD, 0, -0.19, 0); // golden bracer
    box(hand, 0.11, 0.1, 0.11, FUR_L, 0, -0.04, 0);
  };
  buildArm(J.armL, J.elbowL, J.handL, 1);
  buildArm(J.armR, J.elbowR, J.handR, -1);

  const buildLeg = (thigh: THREE.Group, knee: THREE.Group, foot: THREE.Group) => {
    box(thigh, 0.16, 0.42, 0.17, PANTS, 0, -0.21, 0);
    box(knee, 0.14, 0.41, 0.15, FUR, 0, -0.2, 0);
    box(knee, 0.15, 0.2, 0.16, GOLD, 0, -0.26, 0.01); // cloud-step shin guard
    box(foot, 0.15, 0.11, 0.27, TUNIC, 0, -0.05, 0.04);
    box(foot, 0.14, 0.05, 0.08, GOLD, 0, -0.02, 0.16);
  };
  buildLeg(J.thighL, J.kneeL, J.footL);
  buildLeg(J.thighR, J.kneeR, J.footR);

  // ---- CENTERPIECE WEAPON: Morphing Mythic Staff (Như Ý Biến Hóa Côn) ----
  const pivot = new THREE.Group();
  rig.gripR.add(pivot);
  const body = new THREE.Group();
  pivot.add(body);

  const STAFF_CORE = toon(0xa81c24, 0x2a0406, isClone);
  const STAFF_GOLD = toon(0xffcf3d, 0x996500, true);
  // Central telescoping shaft (unit height 1.0 along Y so scaling Y gives exact length!)
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.0, 0.065), STAFF_CORE);
  core.castShadow = true;
  body.add(core);

  // Decorative golden rune collar in middle
  box(body, 0.095, 0.18, 0.095, STAFF_GOLD, 0, 0, 0);

  // +Y telescoping tip end-cap
  const tipA = new THREE.Group();
  tipA.position.set(0, 0.5, 0);
  body.add(tipA);
  box(tipA, 0.11, 0.26, 0.11, STAFF_GOLD, 0, -0.13, 0);
  box(tipA, 0.13, 0.06, 0.13, JADE, 0, -0.26, 0);

  // -Y telescoping tip end-cap
  const tipB = new THREE.Group();
  tipB.position.set(0, -0.5, 0);
  body.add(tipB);
  box(tipB, 0.11, 0.26, 0.11, STAFF_GOLD, 0, 0.13, 0);
  box(tipB, 0.13, 0.06, 0.13, JADE, 0, 0.26, 0);

  const base = new THREE.Object3D();
  base.position.set(0, 0.0, 0);
  tipB.add(base);
  const tip = new THREE.Object3D();
  tip.position.set(0, 0.0, 0);
  tipA.add(tip);

  const swords: Sword[] = [{ group: pivot, blade: core, base, tip, name: 'Như Ý Côn', len: 2.2 }];
  const spirit = new THREE.Group();
  spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.9, 20),
    new THREE.MeshBasicMaterial({ color: 0xffcb3b, transparent: true, opacity: isClone ? 0.35 : 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;
  rig.body.add(aura);

  const auraMats = [STAFF_GOLD, RIBBON];

  return {
    rig,
    swords,
    sheathAnchors: [],
    spirit,
    aura,
    tails: [scarf, ...tailSegs],
    staff: { pivot, body, core, tipA, tipB, base, tip, glowMat: STAFF_GOLD },
    tailSegs,
    ribbonL,
    ribbonR,
    scarf,
    eyes: [eyeL, eyeR],
    auraMats,
  };
}
