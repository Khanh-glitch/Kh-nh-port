import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel } from './models';

export type Weapon = 'pistol' | 'rifle' | 'shotgun';
export interface Gun { group: THREE.Group; muzzle: THREE.Object3D; eject: THREE.Object3D; pump?: THREE.Object3D }

export interface HoaLucModel extends HeroModel {
  /** weapon currently drawable in the right hand (one visible at a time) */
  hand: Record<Weapon, Gun>;
  offPistol: Gun;
  stow: Record<Weapon, THREE.Group>;
  /** recoil pivots: muzzle climb + push-back are applied here */
  aimR: THREE.Group; aimL: THREE.Group;
  leds: THREE.Mesh[];
  boots: { R: THREE.Object3D; L: THREE.Object3D };
  fist: { R: THREE.Object3D; L: THREE.Object3D };
  radio: THREE.Object3D;
}

const METAL = toon(0x3d424b), METAL_L = toon(0x7b828c), BLACK = toon(0x14161a), WOOD = toon(0x6b4426);
const LENS = toon(0xff3a2a, 0xff1a10);

/** One firearm, authored along +Z (barrel) / +Y (up) with the grip at the origin. */
function buildGun(kind: Weapon): Gun {
  const g = new THREE.Group();
  let muzzleZ = 0.4, pump: THREE.Object3D | undefined;
  if (kind === 'pistol') {
    box(g, 0.055, 0.075, 0.3, METAL, 0, 0.075, 0.13); box(g, 0.05, 0.05, 0.34, BLACK, 0, 0.1, 0.15);
    box(g, 0.05, 0.16, 0.07, BLACK, 0, -0.04, -0.02, 0.18, 0, 0); box(g, 0.04, 0.03, 0.12, METAL_L, 0, 0.03, 0.04);
    box(g, 0.012, 0.025, 0.012, METAL_L, 0, 0.14, 0.3); box(g, 0.012, 0.03, 0.012, METAL_L, 0, 0.14, -0.02);
    muzzleZ = 0.33;
  } else if (kind === 'rifle') {
    box(g, 0.07, 0.11, 0.42, BLACK, 0, 0.09, 0.2); box(g, 0.06, 0.09, 0.42, METAL, 0, 0.09, 0.52);
    box(g, 0.035, 0.035, 0.28, METAL_L, 0, 0.09, 0.88); box(g, 0.05, 0.05, 0.07, BLACK, 0, 0.09, 1.04);
    box(g, 0.075, 0.12, 0.3, BLACK, 0, 0.04, -0.22); box(g, 0.08, 0.16, 0.08, BLACK, 0, 0.03, -0.38);
    box(g, 0.05, 0.2, 0.08, METAL, 0, -0.07, 0.34, 0.25, 0, 0); box(g, 0.05, 0.16, 0.06, BLACK, 0, -0.1, 0.02, 0.2, 0, 0);
    box(g, 0.06, 0.07, 0.2, BLACK, 0, 0.19, 0.28); box(g, 0.05, 0.05, 0.02, LENS, 0, 0.19, 0.4);
    muzzleZ = 1.08;
  } else {
    box(g, 0.065, 0.1, 0.5, METAL, 0, 0.09, 0.3); box(g, 0.05, 0.05, 0.62, BLACK, 0, 0.11, 0.84); box(g, 0.04, 0.04, 0.62, METAL_L, 0, 0.055, 0.84);
    box(g, 0.075, 0.11, 0.34, WOOD, 0, 0.03, -0.24); box(g, 0.08, 0.17, 0.1, WOOD, 0, 0.0, -0.42);
    box(g, 0.05, 0.14, 0.05, BLACK, 0, -0.05, 0.0, 0.2, 0, 0);
    const p = new THREE.Group(); p.position.set(0, 0.045, 0.8); g.add(p); pump = p;
    box(p, 0.085, 0.07, 0.26, WOOD, 0, 0, 0); box(p, 0.09, 0.02, 0.2, BLACK, 0, 0.04, 0);
    box(g, 0.02, 0.025, 0.02, METAL_L, 0, 0.15, 1.12);
    muzzleZ = 1.18;
  }
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.1, muzzleZ); g.add(muzzle);
  const eject = new THREE.Object3D(); eject.position.set(0.05, 0.1, kind === 'pistol' ? 0.06 : 0.22); g.add(eject);
  return { group: g, muzzle, eject, pump };
}

/**
 * Kastel — Hỏa Lực. Original design: black plate carrier with an amber bracket-reticle (no skull),
 * olive field fatigues, rolled sleeves over gloved hands, cropped hair, headset and a bar of three weapon LEDs.
 * Pistol on the thigh, rifle and shotgun slung crosswise on the back; each weapon is shown either in hand or stowed.
 */
export function buildHoaLuc(): HoaLucModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xe0ac86), SKIN_D = toon(0xb98462), HAIR = toon(0x24201e), STUBBLE = toon(0x7a5a46);
  const OLIVE = toon(0x39432f), OLIVE_L = toon(0x4c5a3f), OLIVE_D = toon(0x262e21), TAN = toon(0x7a6a4a), GREY = toon(0x5a5f68);
  const AMBER = toon(0xffb02e, 0xc07810, true), WHITE = toon(0xe9e6dc), PLATE = toon(0x1b1d22);

  // hips: belt, magazine pouches, grenade, mine pouch
  box(J.hips, 0.42, 0.22, 0.27, OLIVE_D, 0, -0.02, 0); box(J.hips, 0.46, 0.07, 0.3, BLACK, 0, 0.09, 0); box(J.hips, 0.07, 0.07, 0.03, METAL_L, 0, 0.09, 0.16);
  for (const s of [-1, 1]) { box(J.hips, 0.1, 0.12, 0.07, OLIVE, s * 0.17, 0.0, 0.17); box(J.hips, 0.09, 0.02, 0.075, TAN, s * 0.17, 0.05, 0.17); }
  for (const s of [-1, 1]) { box(J.hips, 0.07, 0.11, 0.07, OLIVE_L, s * 0.06, -0.01, 0.17); box(J.hips, 0.015, 0.03, 0.02, AMBER, s * 0.06, 0.05, 0.215); }
  box(J.hips, 0.08, 0.1, 0.08, OLIVE_L, -0.25, -0.06, 0.04); box(J.hips, 0.03, 0.03, 0.03, AMBER, -0.25, 0.01, 0.04);
  box(J.hips, 0.26, 0.14, 0.07, OLIVE, 0, -0.01, -0.17); box(J.hips, 0.2, 0.025, 0.075, AMBER, 0, 0.04, -0.17);

  // torso: tee, plate carrier, bracket-reticle emblem, weapon LEDs
  box(J.spine, 0.4, 0.3, 0.24, OLIVE, 0, 0.12, 0);
  box(J.chest, 0.5, 0.4, 0.28, OLIVE_L, 0, 0.15, 0);
  box(J.chest, 0.56, 0.42, 0.33, BLACK, 0, 0.16, 0.01);
  box(J.chest, 0.5, 0.06, 0.34, PLATE, 0, 0.01, 0.01);
  for (const s of [-1, 1]) { box(J.chest, 0.09, 0.12, 0.08, toon(0x2c3036), s * 0.16, 0.0, 0.2); box(J.chest, 0.09, 0.025, 0.085, AMBER, s * 0.16, 0.06, 0.205); }
  box(J.chest, 0.12, 0.1, 0.07, toon(0x2c3036), 0, 0.02, 0.2);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) { box(J.chest, 0.09, 0.016, 0.012, WHITE, sx * 0.1, 0.2 + sy * 0.1, 0.178); box(J.chest, 0.016, 0.09, 0.012, WHITE, sx * 0.145, 0.2 + sy * 0.055, 0.178); }
  box(J.chest, 0.03, 0.03, 0.012, AMBER, 0, 0.2, 0.18);
  const leds: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) leds.push(box(J.chest, 0.045, 0.045, 0.02, toon(0x555a60, 0x000000, true), 0.16 - i * 0.07, 0.34, 0.178));
  for (const s of [-1, 1]) { box(J.chest, 0.08, 0.38, 0.34, BLACK, s * 0.2, 0.17, 0.0); box(J.chest, 0.22, 0.12, 0.34, PLATE, s * 0.34, 0.38, 0.0, 0, 0, -s * 0.2); }
  box(J.chest, 0.4, 0.1, 0.3, PLATE, 0, 0.4, -0.02);
  const radio = new THREE.Object3D(); radio.position.set(0.24, 0.3, 0.2); J.chest.add(radio); box(radio, 0.06, 0.1, 0.04, GREY, 0, 0, 0); box(radio, 0.012, 0.12, 0.012, BLACK, 0.02, 0.1, 0);

  // head: hard jaw with stubble, scar, cropped hair, headset, gaiter
  box(J.neck, 0.17, 0.12, 0.17, SKIN_D, 0, 0.03, 0); box(J.neck, 0.22, 0.09, 0.22, toon(0x20242a), 0, 0.0, 0);
  const H = J.head;
  box(H, 0.28, 0.3, 0.28, SKIN, 0, 0.15, 0); box(H, 0.28, 0.1, 0.285, STUBBLE, 0, 0.02, 0.005); box(H, 0.26, 0.04, 0.29, SKIN_D, 0, 0.13, 0.0);
  box(H, 0.3, 0.1, 0.3, HAIR, 0, 0.33, -0.01); box(H, 0.3, 0.2, 0.08, HAIR, 0, 0.2, -0.16); box(H, 0.3, 0.05, 0.08, HAIR, 0, 0.3, 0.12);
  box(H, 0.07, 0.035, 0.03, toon(0x151515), -0.075, 0.18, 0.145); box(H, 0.07, 0.035, 0.03, toon(0x151515), 0.075, 0.18, 0.145);
  box(H, 0.09, 0.025, 0.03, HAIR, -0.075, 0.215, 0.146, 0, 0, 0.18); box(H, 0.09, 0.025, 0.03, HAIR, 0.075, 0.215, 0.146, 0, 0, -0.18);
  box(H, 0.02, 0.08, 0.03, toon(0xb06a5a), 0.1, 0.18, 0.148, 0, 0, 0.2); box(H, 0.07, 0.02, 0.03, SKIN_D, 0, 0.07, 0.15);
  for (const s of [-1, 1]) box(H, 0.05, 0.1, 0.07, BLACK, s * 0.16, 0.15, 0.0);
  box(H, 0.34, 0.04, 0.05, BLACK, 0, 0.27, -0.02);
  box(H, 0.012, 0.012, 0.09, BLACK, -0.17, 0.12, 0.07); box(H, 0.03, 0.03, 0.02, AMBER, -0.17, 0.11, 0.12);

  // arms: rolled sleeves, bare forearms, black gloves, elbow pads
  const mkArm = (s: 'L' | 'R') => {
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.21, 0.3, 0.21, OLIVE_L, 0, -0.14, 0); box(a, 0.22, 0.05, 0.22, OLIVE_D, 0, -0.29, 0);
    box(e, 0.18, 0.12, 0.18, SKIN_D, 0, -0.04, 0); box(e, 0.2, 0.28, 0.2, SKIN, 0, -0.19, 0); box(e, 0.215, 0.1, 0.215, PLATE, 0, -0.07, 0);
    box(h, 0.2, 0.15, 0.2, toon(0x15171b), 0, -0.07, 0); box(h, 0.21, 0.04, 0.21, GREY, 0, -0.01, 0);
    box(h, 0.1, 0.03, 0.03, AMBER, 0, -0.02, 0.105);
    const f = new THREE.Object3D(); f.position.set(0, -0.15, 0.04); h.add(f);
    return f;
  };
  const fist = { L: mkArm('L'), R: mkArm('R') };

  // legs: fatigues, knee pads, laced boots, thigh holster
  const mkLeg = (s: 'L' | 'R') => {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.25, 0.42, 0.27, OLIVE, 0, -0.2, 0); box(t, 0.1, 0.16, 0.06, OLIVE_L, s === 'L' ? 0.14 : -0.14, -0.2, 0.06);
    box(k, 0.21, 0.42, 0.23, OLIVE_D, 0, -0.2, 0); box(k, 0.22, 0.14, 0.05, PLATE, 0, 0.03, 0.12);
    box(f, 0.2, 0.14, 0.34, toon(0x1a1b20), 0, -0.03, 0.05); box(f, 0.22, 0.04, 0.38, TAN, 0, -0.1, 0.06); box(f, 0.2, 0.05, 0.2, GREY, 0, 0.03, -0.02);
    const ft = new THREE.Object3D(); ft.position.set(0, -0.08, 0.2); f.add(ft); return ft;
  };
  const boots = { L: mkLeg('L'), R: mkLeg('R') };
  box(J.thighR, 0.08, 0.26, 0.14, BLACK, -0.15, -0.22, 0.02); box(J.thighR, 0.1, 0.05, 0.16, AMBER, -0.15, -0.07, 0.02);

  // weapons: stowed copies + in-hand copies (one visible at a time)
  const stow = {} as Record<Weapon, THREE.Group>;
  const addStow = (w: Weapon, parent: THREE.Object3D, sc: number, pos: [number, number, number], rot: [number, number, number]) => {
    const gun = buildGun(w); gun.group.scale.setScalar(sc); gun.group.position.set(...pos); gun.group.rotation.set(...rot); parent.add(gun.group); stow[w] = gun.group;
  };
  addStow('pistol', J.thighR, 0.7, [-0.16, -0.2, 0.0], [0, 0, 0]);
  addStow('rifle', J.chest, 0.85, [0.06, 0.32, -0.26], [Math.PI / 2 - 0.15, 0, 0.6]);
  addStow('shotgun', J.chest, 0.85, [-0.06, 0.34, -0.3], [Math.PI / 2 - 0.15, 0, -0.6]);

  const mountR = new THREE.Group(), aimR = new THREE.Group(); mountR.rotation.x = Math.PI / 2; rig.gripR.add(mountR); mountR.add(aimR);
  const mountL = new THREE.Group(), aimL = new THREE.Group(); mountL.rotation.x = Math.PI / 2; rig.gripL.add(mountL); mountL.add(aimL);
  const hand = {} as Record<Weapon, Gun>;
  for (const w of ['pistol', 'rifle', 'shotgun'] as Weapon[]) {
    const gun = buildGun(w); gun.group.visible = false; aimR.add(gun.group); hand[w] = gun;
    if (w !== 'pistol') gun.group.position.z = 0.02;
  }
  const offPistol = buildGun('pistol'); offPistol.group.visible = false; aimL.add(offPistol.group);

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'gun'); d.group.visible = false; return d; };
  const d0 = mkDummy(), d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1); an0.add(d0.group); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 1.0, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.1; rig.root.add(aura);
  rig.root.scale.setScalar(1.16);
  void LENS;

  return { rig, swords: [d0, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], hand, offPistol, stow, aimR, aimL, leds, boots, fist, radio };
}
