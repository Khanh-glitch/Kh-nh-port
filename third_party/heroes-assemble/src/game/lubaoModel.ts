import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel, type Sword } from './models';

export interface LubaoModel extends HeroModel {
  halberd: Sword;
  /** emissive parts that flare in Chiến Thần form */
  glowMats: THREE.MeshToonMaterial[];
  eyeMat: THREE.MeshToonMaterial;
  plumes: THREE.Group;
  cape: THREE.Group;
  tassel: THREE.Group;
  bladeTip: THREE.Object3D;
  crescent: THREE.Object3D;
}

/**
 * Lubao — Phụng Tiên, Chiến Thần Phương Thiên (original design inspired by the legendary peerless general).
 * A hulking man in black-lacquer lamellar armour trimmed in gold, tiger-demon pauldrons, a gold crown with twin
 * crimson pheasant plumes, a scarlet war cloak. His weapon is the Xích Diệm Phương Kích: a three-metre
 * halberd whose crescent blades flare like flame around a glowing core, with a long red tassel.
 */
export function buildLubao(): LubaoModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0xdc9c6c), SKIN_D = toon(0xb97a4e);
  const HAIR = toon(0x120b0c);
  const LAC = toon(0x2a1014), LAC_L = toon(0x44181e), LAC_D = toon(0x180a0c);
  const GOLD = toon(0xe5b043), GOLD_D = toon(0xa87a22), GOLD_L = toon(0xffd978);
  const RED = toon(0xc3262e), RED_D = toon(0x7d1219), RED_L = toon(0xee4a3e);
  const IRON = toon(0x5c5a66), IRON_D = toon(0x34333c), BONE = toon(0xeee3c8);
  const EYE = toon(0xff4a2a, 0xff2a10, true);
  const GLOW = toon(0xff8a2a, 0xff5a10, true), GLOW2 = toon(0xffd060, 0xffa020, true);

  // hips: kilt of lamellar plates, red sash, beast-face belt buckle
  box(J.hips, 0.5, 0.22, 0.3, LAC, 0, -0.02, 0); box(J.hips, 0.54, 0.1, 0.33, GOLD, 0, 0.08, 0);
  box(J.hips, 0.14, 0.14, 0.05, GOLD_L, 0, 0.06, 0.18); box(J.hips, 0.06, 0.06, 0.05, EYE, -0.03, 0.08, 0.2); box(J.hips, 0.06, 0.06, 0.05, EYE, 0.03, 0.08, 0.2);
  for (let i = 0; i < 5; i++) { box(J.hips, 0.1, 0.36, 0.05, i % 2 ? LAC_L : LAC, -0.2 + i * 0.1, -0.22, 0.17, -0.1, 0, 0); box(J.hips, 0.1, 0.04, 0.052, GOLD, -0.2 + i * 0.1, -0.4, 0.17, -0.1, 0, 0); }
  box(J.hips, 0.52, 0.5, 0.05, RED_D, 0, -0.26, -0.18, 0.1, 0, 0);
  // torso: massive chest in dark lacquer plates with a gold dragon-spine ridge
  box(J.spine, 0.5, 0.3, 0.3, LAC, 0, 0.12, 0); box(J.spine, 0.54, 0.04, 0.31, GOLD, 0, 0.0, 0);
  box(J.chest, 0.74, 0.46, 0.38, LAC, 0, 0.17, 0); box(J.chest, 0.78, 0.06, 0.4, GOLD, 0, 0.0, 0); box(J.chest, 0.78, 0.06, 0.4, GOLD, 0, 0.36, 0);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) box(J.chest, 0.1, 0.1, 0.02, (i + r) % 2 ? LAC_L : LAC_D, -0.27 + i * 0.108, 0.08 + r * 0.11, 0.2);
  box(J.chest, 0.2, 0.2, 0.04, GOLD_L, 0, 0.2, 0.21); box(J.chest, 0.1, 0.1, 0.05, GLOW, 0, 0.2, 0.235);
  box(J.chest, 0.06, 0.34, 0.04, GOLD, -0.18, 0.2, 0.2); box(J.chest, 0.06, 0.34, 0.04, GOLD, 0.18, 0.2, 0.2);
  box(J.chest, 0.6, 0.12, 0.34, LAC_D, 0, 0.42, 0);
  // tiger-demon pauldrons: horned beast heads biting the shoulders
  for (const s of [-1, 1]) {
    box(J.chest, 0.3, 0.2, 0.36, LAC_L, s * 0.46, 0.4, 0, 0, 0, -s * 0.3); box(J.chest, 0.32, 0.04, 0.38, GOLD, s * 0.47, 0.5, 0, 0, 0, -s * 0.3);
    box(J.chest, 0.22, 0.2, 0.14, GOLD_D, s * 0.52, 0.44, 0.2, 0, 0, -s * 0.3); box(J.chest, 0.07, 0.05, 0.05, EYE, s * 0.46, 0.48, 0.28); box(J.chest, 0.07, 0.05, 0.05, EYE, s * 0.58, 0.46, 0.28);
    for (let i = 0; i < 3; i++) box(J.chest, 0.025, 0.07, 0.025, BONE, s * (0.45 + i * 0.045), 0.37, 0.28, 0.2, 0, 0);
    box(J.chest, 0.05, 0.22, 0.05, BONE, s * 0.6, 0.62, 0.02, 0, 0, -s * 0.5); box(J.chest, 0.04, 0.14, 0.04, BONE, s * 0.7, 0.74, 0.02, 0, 0, -s * 0.9);
  }
  // war cloak
  const cape = new THREE.Group(); cape.position.set(0, 0.4, -0.2); J.chest.add(cape);
  box(cape, 0.8, 0.9, 0.05, RED, 0, -0.45, -0.02, 0.1, 0, 0); box(cape, 0.64, 0.5, 0.05, RED_D, 0, -1.1, -0.06, 0.16, 0, 0);
  box(cape, 0.8, 0.06, 0.06, GOLD, 0, -0.02, -0.02); box(cape, 0.14, 1.2, 0.055, RED_L, 0, -0.6, -0.025, 0.1, 0, 0);
  for (let i = 0; i < 6; i++) box(cape, 0.09, 0.2, 0.05, GOLD_D, -0.3 + i * 0.12, -1.38, -0.09, 0.18, 0, 0);

  // neck & head: heavy brow, red war-paint, gold crown with twin pheasant plumes
  box(J.neck, 0.2, 0.14, 0.2, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.3, 0.32, 0.3, SKIN, 0, 0.16, 0); box(H, 0.3, 0.09, 0.31, SKIN_D, 0, 0.02, 0.005);
  box(H, 0.08, 0.04, 0.03, EYE, -0.075, 0.2, 0.155); box(H, 0.08, 0.04, 0.03, EYE, 0.075, 0.2, 0.155);
  box(H, 0.11, 0.035, 0.035, HAIR, -0.078, 0.245, 0.157, 0, 0, -0.25); box(H, 0.11, 0.035, 0.035, HAIR, 0.078, 0.245, 0.157, 0, 0, 0.25);
  box(H, 0.03, 0.12, 0.03, RED, -0.12, 0.1, 0.157); box(H, 0.03, 0.12, 0.03, RED, 0.12, 0.1, 0.157); box(H, 0.14, 0.05, 0.03, HAIR, 0, 0.08, 0.158);
  box(H, 0.33, 0.12, 0.33, HAIR, 0, 0.34, -0.01); box(H, 0.33, 0.3, 0.1, HAIR, 0, 0.18, -0.17);
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.2); H.add(tail); box(tail, 0.14, 0.7, 0.08, HAIR, 0, -0.35, -0.02, 0.1, 0, 0);
  box(H, 0.36, 0.06, 0.36, GOLD, 0, 0.3, 0); box(H, 0.14, 0.18, 0.1, GOLD_L, 0, 0.43, 0.14); box(H, 0.06, 0.06, 0.06, GLOW, 0, 0.45, 0.2);
  box(H, 0.06, 0.2, 0.06, GOLD, -0.17, 0.4, 0, 0, 0, 0.2); box(H, 0.06, 0.2, 0.06, GOLD, 0.17, 0.4, 0, 0, 0, -0.2);
  const plumes = new THREE.Group(); plumes.position.set(0, 0.5, -0.02); H.add(plumes);
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * 0.12, 0, 0); p.rotation.set(-0.2, 0, -s * 0.4); plumes.add(p);
    box(p, 0.05, 0.5, 0.04, RED_L, 0, 0.25, 0); box(p, 0.045, 0.4, 0.04, RED, s * 0.02, 0.7, -0.04, -0.3, 0, 0); box(p, 0.04, 0.4, 0.04, RED_D, s * 0.03, 1.05, -0.14, -0.6, 0, 0); box(p, 0.03, 0.3, 0.035, GOLD_L, s * 0.04, 1.28, -0.3, -0.9, 0, 0);
  }

  // arms: heavy gauntlets, gold vambraces
  const hands = {} as { R: THREE.Object3D; L: THREE.Object3D };
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.26, 0.14, 0.26, LAC_L, 0, -0.03, 0); box(a, 0.22, 0.3, 0.22, SKIN, 0, -0.16, 0);
    box(e, 0.17, 0.1, 0.17, GOLD, 0, -0.02, 0); box(e, 0.25, 0.3, 0.25, LAC, 0, -0.17, 0); box(e, 0.26, 0.04, 0.26, GOLD, 0, -0.06, 0); box(e, 0.26, 0.04, 0.26, GOLD, 0, -0.3, 0);
    box(h, 0.24, 0.16, 0.24, IRON, 0, -0.08, 0); box(h, 0.26, 0.04, 0.26, GOLD, 0, -0.01, 0);
    const t = new THREE.Object3D(); t.position.set(0, -0.15, 0.03); h.add(t); hands[s] = t;
  }
  // legs: plate greaves, beast-knee guards
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.28, 0.46, 0.3, LAC, 0, -0.22, 0); box(t, 0.3, 0.04, 0.32, GOLD, 0, -0.05, 0); box(t, 0.3, 0.04, 0.32, GOLD, 0, -0.4, 0);
    box(k, 0.16, 0.16, 0.12, GOLD_D, 0, -0.01, 0.14); box(k, 0.06, 0.06, 0.06, EYE, 0, -0.01, 0.2);
    box(k, 0.26, 0.44, 0.28, LAC_L, 0, -0.21, 0); box(k, 0.28, 0.04, 0.3, GOLD, 0, -0.1, 0); box(k, 0.28, 0.04, 0.3, GOLD, 0, -0.36, 0);
    box(f, 0.26, 0.12, 0.38, IRON_D, 0, -0.05, 0.06); box(f, 0.27, 0.03, 0.12, GOLD, 0, 0, 0.2);
  }

  // Xích Diệm Phương Kích — held at the rear third; blade end at z≈3.0
  const w = new THREE.Group();
  box(w, 0.07, 0.07, 3.0, LAC_D, 0, 0, 0.8);                                    // shaft
  for (let i = 0; i < 6; i++) box(w, 0.085, 0.085, 0.05, GOLD_D, 0, 0, -0.55 + i * 0.52);   // gold bands
  box(w, 0.1, 0.1, 0.16, GOLD, 0, 0, -0.75); box(w, 0.04, 0.04, 0.22, GOLD_L, 0, 0, -0.9);   // butt cap + spike
  box(w, 0.13, 0.13, 0.3, GOLD, 0, 0, 2.15);                                    // socket
  const glowCore = box(w, 0.12, 0.12, 0.12, GLOW2, 0, 0, 2.33);
  const blade = box(w, 0.045, 0.14, 0.78, IRON, 0, 0, 2.78); box(w, 0.015, 0.16, 0.7, toon(0xffffff, 0x888888), 0, 0, 2.8);   // spear tip
  box(w, 0.04, 0.1, 0.18, IRON, 0, 0, 3.26, 0, 0, 0);
  const crescent = new THREE.Group(); w.add(crescent);
  for (const s of [-1, 1]) {
    // crescent: a sweep of tilted blades flaring out from the socket like flame tongues
    box(crescent, 0.04, 0.1, 0.34, IRON, s * 0.14, 0, 2.2, 0, s * 0.35, 0); box(crescent, 0.04, 0.1, 0.36, IRON, s * 0.3, 0, 2.38, 0, s * 0.1, 0);
    box(crescent, 0.04, 0.1, 0.34, IRON, s * 0.38, 0, 2.6, 0, -s * 0.2, 0); box(crescent, 0.04, 0.09, 0.28, IRON, s * 0.33, 0, 2.84, 0, -s * 0.45, 0);
    box(crescent, 0.03, 0.04, 0.22, GLOW, s * 0.28, 0, 2.3, 0, s * 0.2, 0); box(crescent, 0.03, 0.04, 0.22, GLOW, s * 0.36, 0, 2.5, 0, -s * 0.05, 0);
    box(crescent, 0.06, 0.06, 0.14, GOLD_L, s * 0.27, 0, 3.0, 0, -s * 0.7, 0);
  }
  const tassel = new THREE.Group(); tassel.position.set(0, -0.05, 1.95); w.add(tassel);
  box(tassel, 0.12, 0.08, 0.12, GOLD, 0, 0, 0); box(tassel, 0.1, 0.5, 0.08, RED, 0, -0.3, 0); box(tassel, 0.07, 0.4, 0.06, RED_L, 0.05, -0.7, 0); box(tassel, 0.07, 0.4, 0.06, RED_D, -0.05, -0.65, 0);
  const base = new THREE.Object3D(); base.position.set(0, 0, 1.6); w.add(base);
  const tip = new THREE.Object3D(); tip.position.set(0, 0, 3.2); w.add(tip);
  const halberd: Sword = { group: w, blade, base, tip, name: 'Xích Diệm Phương Kích', len: 3.2 };
  rig.gripR.add(w); w.rotation.set(0, 0, 0);
  const bladeTip = tip;

  const mkDummy = () => { const d = buildSword(0, 0, 0, 0.02, 'none'); d.group.visible = false; return d; };
  const d1 = mkDummy(), d2 = mkDummy();
  const an0 = new THREE.Group(), an1 = new THREE.Group(); J.hips.add(an0, an1); an1.add(d1.group);
  const spirit = new THREE.Group(); spirit.add(d2.group); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 1.2, 2.8, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.3; aura.userData.noGhost = true; rig.root.add(aura);
  rig.root.scale.setScalar(1.36);
  void glowCore;
  return { rig, swords: [halberd, d1, d2], sheathAnchors: [an0, an1], spirit, aura, tails: [], halberd, glowMats: [GLOW, GLOW2], eyeMat: EYE, plumes, cape, tassel, bladeTip, crescent };
}

export interface HorseModel {
  group: THREE.Group;
  body: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  legs: { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number }[];
  tail: THREE.Group;
  manes: THREE.Group[];
  mats: THREE.MeshToonMaterial[];
  hooves: THREE.Object3D[];
  /** nested flame segments (tail curls, forelock, caparison tassels): animated by the host with a travelling wave */
  flames: THREE.Group[];
  eyes: THREE.Object3D[];
  nostrils: THREE.Object3D[];
}

/**
 * Xích Thố — the war-horse of crimson flame, cast in voxels.
 * Proper horse anatomy (neck rises forward, head hangs at ~45°), lacquer-and-gold war barding (chamfron with horn blade,
 * crinet plates, peytral with a beast boss, flank lamellae, crupper, caparison cloth), burning mane / forelock / tail,
 * armoured greaves, glowing hooves and eyes. Joint names/axes are unchanged so every host animates it as before.
 */
export function buildXichTho(): HorseModel {
  const group = new THREE.Group();
  const COAT = toon(0xb1241c, 0x4a0c06, true), COAT_D = toon(0x7a1410, 0x2a0603, true), COAT_L = toon(0xe0452c, 0x70160a, true);
  const FIRE = toon(0xff8a2a, 0xff5a10, true), FIRE2 = toon(0xffd060, 0xffa020, true), EMBER = toon(0xff3a10, 0xff2000, true);
  const EYE = toon(0xfff2a0, 0xffd040, true);
  const GOLD = toon(0xe5b043), GOLD_D = toon(0xa87a22), GOLD_L = toon(0xffd978), IRON = toon(0x3a3340), IRON_L = toon(0x6a6676), BLACK = toon(0x1a0c0c);
  const LAC = toon(0x2a1014), LAC_L = toon(0x44181e), RED = toon(0xc3262e), RED_D = toon(0x7d1219), BONE = toon(0xeee3c8);
  const flames: THREE.Group[] = [], eyes: THREE.Object3D[] = [], nostrils: THREE.Object3D[] = [];
  const body = new THREE.Group(); group.add(body);

  // ---- barrel, chest, haunch (a horse silhouette: deep chest, tucked belly, round quarters)
  box(body, 0.74, 0.66, 1.25, COAT, 0, 1.2, 0.0); box(body, 0.8, 0.74, 0.58, COAT, 0, 1.22, 0.72); box(body, 0.7, 0.34, 0.5, COAT_D, 0, 0.88, 0.76);
  box(body, 0.8, 0.72, 0.62, COAT, 0, 1.24, -0.72); box(body, 0.6, 0.22, 0.5, COAT_L, 0, 1.64, -0.7); box(body, 0.56, 0.16, 0.46, COAT_L, 0, 1.64, 0.55);
  box(body, 0.58, 0.14, 1.3, COAT_D, 0, 0.9, -0.05); box(body, 0.62, 0.1, 0.5, COAT_D, 0, 0.98, -0.62);
  for (let i = 0; i < 6; i++) box(body, 0.1, 0.12, 0.1, i % 2 ? FIRE : FIRE2, 0, 1.78, -1.0 + i * 0.2 + (i > 3 ? 0.3 : 0), 0.4, 0, 0);   // dorsal flame studs
  // ---- saddle, stirrups
  box(body, 0.5, 0.09, 0.66, LAC, 0, 1.7, 0.05); box(body, 0.34, 0.2, 0.09, GOLD, 0, 1.82, 0.4); box(body, 0.44, 0.3, 0.09, GOLD, 0, 1.84, -0.3); box(body, 0.1, 0.1, 0.1, FIRE2, 0, 1.97, 0.4);
  box(body, 0.52, 0.04, 0.68, GOLD_D, 0, 1.74, 0.05);
  for (const s of [-1, 1]) { box(body, 0.03, 0.4, 0.04, IRON, s * 0.5, 1.4, 0.1); box(body, 0.14, 0.04, 0.16, IRON_L, s * 0.5, 1.2, 0.1); box(body, 0.05, 0.05, 0.16, GOLD, s * 0.5, 1.62, 0.1); }
  // ---- caparison cloth with flame-cut hem
  const cloth: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    box(body, 0.05, 0.62, 1.1, RED, s * 0.4, 1.34, 0.0); box(body, 0.06, 0.06, 1.12, GOLD, s * 0.4, 1.66, 0.0); box(body, 0.06, 0.07, 1.12, GOLD, s * 0.405, 1.04, 0.0);
    box(body, 0.055, 0.3, 0.3, RED_D, s * 0.405, 1.3, 0.0); box(body, 0.06, 0.12, 0.12, FIRE2, s * 0.41, 1.3, 0.0);
    for (let i = 0; i < 6; i++) { const t = new THREE.Group(); t.position.set(s * 0.41, 1.02, -0.5 + i * 0.2); body.add(t); box(t, 0.05, 0.22, 0.1, i % 2 ? FIRE : EMBER, 0, -0.1, 0); box(t, 0.04, 0.12, 0.07, FIRE2, 0, -0.26, 0); cloth.push(t); flames.push(t); }
  }
  // ---- lamellar flank plates
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) box(body, 0.045, 0.12, 0.2, (i + r) % 2 ? LAC_L : LAC, s * 0.44, 1.46 - r * 0.13, -0.42 + i * 0.22 + (r % 2) * 0.05);
  // ---- peytral (chest barding) with a beast boss, and crupper (rump barding)
  box(body, 0.9, 0.5, 0.12, LAC, 0, 1.2, 1.03); box(body, 0.92, 0.05, 0.14, GOLD, 0, 1.46, 1.03); box(body, 0.92, 0.05, 0.14, GOLD, 0, 0.95, 1.03);
  for (const s of [-1, 1]) { box(body, 0.1, 0.5, 0.13, GOLD_D, s * 0.3, 1.2, 1.035); box(body, 0.06, 0.5, 0.14, RED, s * 0.18, 1.2, 1.04); }
  box(body, 0.26, 0.26, 0.08, GOLD_L, 0, 1.22, 1.1); box(body, 0.12, 0.12, 0.09, EMBER, 0, 1.22, 1.14); box(body, 0.07, 0.04, 0.09, EYE, -0.07, 1.3, 1.145); box(body, 0.07, 0.04, 0.09, EYE, 0.07, 1.3, 1.145);
  for (let i = 0; i < 3; i++) box(body, 0.06, 0.06, 0.22, BONE, (i - 1) * 0.16, 1.0, 1.15, 0.6, 0, 0);
  box(body, 0.84, 0.54, 0.1, LAC, 0, 1.32, -1.06); box(body, 0.86, 0.05, 0.12, GOLD, 0, 1.6, -1.06);
  for (let i = 0; i < 5; i++) box(body, 0.07, 0.07, 0.08, GOLD_L, -0.3 + i * 0.15, 1.32 + (i % 2) * 0.1, -1.12);
  // ---- neck (grows FORWARD and up; the hosts' rotation values are folded into a base joint)
  const neckBase = new THREE.Group(); neckBase.position.set(0, 1.42, 0.92); neckBase.rotation.x = 1.55; body.add(neckBase);
  const neck = new THREE.Group(); neckBase.add(neck);
  box(neck, 0.4, 0.98, 0.44, COAT, 0, 0.42, 0); box(neck, 0.34, 0.34, 0.38, COAT_L, 0, 0.9, 0.0); box(neck, 0.34, 0.5, 0.1, COAT_D, 0, 0.45, 0.22);
  box(neck, 0.44, 0.08, 0.48, GOLD, 0, 0.06, 0); box(neck, 0.1, 0.12, 0.1, FIRE2, 0, 0.06, 0.26);
  for (let i = 0; i < 4; i++) { box(neck, 0.44, 0.2, 0.1, LAC, 0, 0.2 + i * 0.21, -0.23); box(neck, 0.46, 0.04, 0.12, GOLD, 0, 0.3 + i * 0.21, -0.23); }
  // head: its own base joint so the hosts' head.rotation.x (≈ 1.0) lands on a natural ~45° muzzle-down pose
  const headBase = new THREE.Group(); headBase.position.set(0, 0.98, 0.02); headBase.rotation.x = -2.7; neck.add(headBase);
  const head = new THREE.Group(); headBase.add(head);
  box(head, 0.32, 0.54, 0.34, COAT, 0, 0.12, 0.0); box(head, 0.26, 0.36, 0.28, COAT_D, 0, -0.3, 0.03); box(head, 0.28, 0.1, 0.3, COAT, 0, -0.1, 0.0); box(head, 0.24, 0.07, 0.26, BLACK, 0, -0.5, 0.04);
  box(head, 0.3, 0.2, 0.22, COAT_L, 0, -0.38, -0.12);   // jowl
  for (const s of [-1, 1]) {
    const eye = box(head, 0.1, 0.07, 0.06, EYE, s * 0.15, 0.24, 0.1, 0, s * 0.3, s * 0.2); eyes.push(eye);
    box(head, 0.12, 0.03, 0.07, LAC, s * 0.15, 0.3, 0.1, 0, s * 0.3, s * -0.35);
    const nos = box(head, 0.05, 0.05, 0.05, EMBER, s * 0.07, -0.46, 0.17); nostrils.push(nos);
    box(head, 0.07, 0.22, 0.07, COAT_D, s * 0.11, 0.52, -0.08, 0, 0, s * -0.12); box(head, 0.04, 0.12, 0.04, RED_D, s * 0.1, 0.62, -0.08, 0, 0, s * -0.12);
    box(head, 0.05, 0.34, 0.24, GOLD_D, s * 0.18, -0.02, 0.04); box(head, 0.06, 0.1, 0.1, GOLD_L, s * 0.19, 0.12, 0.1);   // cheek plate
  }
  box(head, 0.2, 0.74, 0.06, GOLD, 0, 0.04, 0.19); box(head, 0.12, 0.62, 0.07, LAC, 0, 0.04, 0.2); box(head, 0.07, 0.12, 0.08, EMBER, 0, 0.3, 0.22); box(head, 0.05, 0.34, 0.08, GOLD_L, 0, -0.18, 0.215);
  box(head, 0.06, 0.34, 0.06, GOLD_L, 0, 0.64, 0.22, 0.5, 0, 0); box(head, 0.04, 0.2, 0.05, FIRE2, 0, 0.88, 0.32, 0.8, 0, 0);   // horn blade
  // forelock + mane crest flames on the head (nested, wave-animated)
  for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.position.set((i - 1) * 0.08, 0.4, -0.12); head.add(f); box(f, 0.07, 0.3, 0.07, i % 2 ? FIRE : FIRE2, 0, 0.14, -0.1, -0.7, 0, 0); box(f, 0.05, 0.22, 0.05, EMBER, 0, 0.34, -0.26, -1.0, 0, 0); flames.push(f); }
  box(head, 0.3, 0.05, 0.34, GOLD, 0, -0.5, 0.02); box(head, 0.04, 0.04, 0.5, RED, 0, -0.3, 0.2);   // bit + rein stub
  // ---- mane: tufts streaming backwards along the crest (lives in the body frame so the host's flutter angle reads as wind)
  const manes: THREE.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8, m = new THREE.Group(); m.position.set(0, 1.74 + u * 0.78, 0.74 + u * 0.82); body.add(m);
    box(m, 0.1, 0.1, 0.26, i % 2 ? FIRE : FIRE2, 0, 0.02, -0.13); box(m, 0.08, 0.08, 0.22, EMBER, 0, 0.07, -0.36, -0.2, 0, 0); box(m, 0.06, 0.06, 0.16, FIRE2, 0, 0.14, -0.55, -0.4, 0, 0);
    manes.push(m); flames.push(m);
  }
  // ---- tail: four nested flame segments so it can curl and whip
  const tail = new THREE.Group(); tail.position.set(0, 1.5, -1.0); body.add(tail);
  let parent: THREE.Group = tail; const tailCols = [FIRE, FIRE2, FIRE, EMBER];
  for (let i = 0; i < 4; i++) { const seg = new THREE.Group(); seg.position.set(0, i === 0 ? 0 : -0.5 + i * -0.02, i === 0 ? 0 : -0.04); parent.add(seg); box(seg, 0.13 - i * 0.02, 0.56, 0.13 - i * 0.02, tailCols[i], 0, -0.26, 0); box(seg, 0.08, 0.4, 0.08, i % 2 ? FIRE : FIRE2, 0.08, -0.3, -0.04); box(seg, 0.06, 0.34, 0.06, EMBER, -0.08, -0.28, -0.04); seg.rotation.x = 0.28; if (i > 0) flames.push(seg); parent = seg; }
  // ---- legs: same joints as before, now armoured: greave bands, knee beast guards, flaming fetlocks, glowing hooves
  const legs: HorseModel['legs'] = [], hooves: THREE.Object3D[] = [];
  for (const [front, z] of [[true, 0.74], [false, -0.74]] as const) for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.27, 1.05, z); body.add(hip);
    box(hip, 0.24, 0.58, 0.26, COAT, 0, -0.26, 0); box(hip, 0.26, 0.12, 0.28, COAT_D, 0, -0.02, 0);
    box(hip, 0.27, 0.3, 0.29, LAC, 0, -0.34, 0); box(hip, 0.29, 0.04, 0.31, GOLD, 0, -0.2, 0); box(hip, 0.29, 0.04, 0.31, GOLD, 0, -0.48, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.54, 0); hip.add(knee);
    box(knee, 0.16, 0.5, 0.18, COAT_D, 0, -0.24, 0); box(knee, 0.2, 0.18, 0.2, GOLD_D, 0, 0.0, front ? 0.04 : -0.04); box(knee, 0.08, 0.08, 0.06, EMBER, 0, 0.0, front ? 0.15 : -0.14);
    box(knee, 0.19, 0.04, 0.21, GOLD, 0, -0.3, 0); box(knee, 0.18, 0.1, 0.2, IRON, 0, -0.52, 0.01);
    box(knee, 0.22, 0.1, 0.24, FIRE, 0, -0.58, 0.02); box(knee, 0.12, 0.12, 0.08, FIRE2, 0, -0.5, -0.12, 0.5, 0, 0);   // fetlock flame
    box(knee, 0.24, 0.07, 0.28, EMBER, 0, -0.66, 0.03);                                                                  // glowing hoof
    const hv = new THREE.Object3D(); hv.position.set(0, -0.62, 0.02); knee.add(hv); hooves.push(hv);
    legs.push({ hip, knee, front, side });
  }
  void RED;
  return { group, body, neck, head, legs, tail, manes, mats: [COAT, COAT_D, COAT_L, FIRE, FIRE2, EYE, EMBER], hooves, flames, eyes, nostrils };
}
