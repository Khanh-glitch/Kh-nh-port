import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel, Sword } from './models';
import { finishModel, weaponShell, chakraDisc } from './divine';

export interface VishnuModel extends HeroModel {
  hood: THREE.Group; scarf: THREE.Group; garland: THREE.Group; dhoti: THREE.Group; crown: THREE.Group;
  extra: { shL: THREE.Group; elL: THREE.Group; shR: THREE.Group; elR: THREE.Group };
  chakraHold: THREE.Group; chakraSpin: THREE.Group; lotusHold: THREE.Group; conch: THREE.Group; mace: Sword;
  gem: THREE.MeshToonMaterial; gemMats: THREE.MeshToonMaterial[];
  avatars: { matsya: THREE.Group; kurma: THREE.Group; narasimha: THREE.Group };
}

/**
 * Vishnu — Narayana, the Preserver. Deep-blue skin, yellow pitambara, tall kirita crown with the Kaustubha gem, a white-and-red
 * Vaishnava tilak, the Vaijayanti garland and the seven-hooded Shesha behind his head. Four arms: the rig's right hand bears the
 * Kaumodaki mace, its left the Panchajanya conch; the upper pair hold the Sudarshana Chakra (spinning on a fingertip, and thrown by
 * the class) and the lotus Padma. Three avatar overlays — Matsya (fins, scales), Kurma (hexagonal shell), Narasimha (mane, claws) —
 * are authored here and switched on by the class.
 */
export function buildVishnu(): VishnuModel {
  const rig = new Rig();
  const J = rig.j;
  const SKIN = toon(0x3e68c8), SKIN_D = toon(0x2f50a0), SKIN_L = toon(0x5a86e2), YELLOW = toon(0xf4c632), YELLOW_D = toon(0xc99a1c), CREAM = toon(0xf6ecc8);
  const GOLD = toon(0xf0c24e, 0x5a4000), GOLD_D = toon(0xb98a2a), RED = toon(0xc02a2a), WHITE = toon(0xf4f1ea), BLACK = toon(0x0b0b12), EYE = toon(0xfffbe0, 0x907a30);
  const TEAL = toon(0x2fb09a), TEAL_D = toon(0x1f7a6c), PINK = toon(0xf0a0c8), PINK_D = toon(0xd070a0), LEAF = toon(0x3a9a58);
  const gem = toon(0xff2a4a, 0xc0102a, true); const gemMats = [gem];
  const GLOWG = () => { const m = toon(0xffe27a, 0xb08a10, true); gemMats.push(m); return m; };

  // ---- hips: pitambara dhoti, golden sash ----
  box(J.hips, 0.4, 0.22, 0.27, YELLOW_D, 0, -0.02, 0);
  const dhoti = new THREE.Group(); dhoti.position.set(0, 0.0, 0); J.hips.add(dhoti);
  box(dhoti, 0.47, 0.26, 0.32, YELLOW, 0, 0.04, 0); box(dhoti, 0.5, 0.4, 0.1, YELLOW, 0, -0.26, 0.17, -0.06, 0, 0); box(dhoti, 0.5, 0.5, 0.06, YELLOW_D, 0, -0.3, -0.18, 0.08, 0, 0);
  for (const sx of [-1, 1]) box(dhoti, 0.18, 0.56, 0.3, YELLOW, sx * 0.19, -0.3, 0, 0, 0, sx * 0.06);
  box(dhoti, 0.5, 0.045, 0.34, GOLD, 0, 0.0, 0); box(dhoti, 0.1, 0.1, 0.04, gem, 0, 0.05, 0.18);
  for (let i = 0; i < 4; i++) box(dhoti, 0.04, 0.5, 0.03, GOLD_D, -0.16 + i * 0.1, -0.28, 0.2, -0.06, 0, 0);
  // ---- torso: bare blue chest, Kaustubha, garland, sacred thread ----
  box(J.spine, 0.35, 0.27, 0.23, SKIN, 0, 0.12, 0);
  box(J.chest, 0.5, 0.34, 0.27, SKIN, 0, 0.15, 0);
  box(J.chest, 0.52, 0.34, 0.1, SKIN_D, 0, 0.15, -0.12);
  box(J.chest, 0.36, 0.18, 0.04, SKIN_L, 0, 0.2, 0.14);
  box(J.chest, 0.11, 0.11, 0.05, gem, 0, 0.17, 0.165); box(J.chest, 0.15, 0.15, 0.03, GOLD, 0, 0.17, 0.15); // Kaustubha
  box(J.chest, 0.04, 0.5, 0.04, CREAM, -0.14, 0.15, 0.15, 0, 0, -0.55); // yajnopavita
  const garland = new THREE.Group(); garland.position.set(0, 0.32, 0.0); J.chest.add(garland);
  for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI - Math.PI / 2; box(garland, 0.085, 0.085, 0.085, i % 3 ? PINK : WHITE, Math.sin(a) * 0.27, -Math.cos(a) * 0.3 + 0.0, 0.16 - Math.abs(Math.sin(a)) * 0.03); }
  box(garland, 0.08, 0.2, 0.06, PINK_D, 0.0, -0.36, 0.17); box(garland, 0.06, 0.1, 0.05, LEAF, 0.05, -0.5, 0.17);
  box(J.chest, 0.62, 0.1, 0.32, SKIN, 0, 0.31, 0);
  box(J.chest, 0.34, 0.07, 0.3, GOLD, 0, 0.37, 0); // gold collar
  const scarf = new THREE.Group(); scarf.position.set(0, 0.34, -0.14); J.chest.add(scarf);
  box(scarf, 0.5, 0.07, 0.06, YELLOW, 0, 0, 0); box(scarf, 0.14, 0.9, 0.03, YELLOW, -0.18, -0.45, -0.02); box(scarf, 0.12, 0.7, 0.03, YELLOW_D, 0.14, -0.35, -0.03); box(scarf, 0.14, 0.04, 0.04, GOLD, -0.18, -0.9, -0.02);
  // ---- head: serene, open eyes, U-shaped tilak, crown ----
  box(J.neck, 0.14, 0.1, 0.14, SKIN, 0, 0.02, 0);
  const H = J.head;
  box(H, 0.27, 0.28, 0.26, SKIN, 0, 0.14, 0.01);
  box(H, 0.28, 0.05, 0.03, SKIN_D, 0, 0.25, 0.135);
  for (const sx of [-1, 1]) {
    box(H, 0.075, 0.032, 0.02, WHITE, sx * 0.07, 0.175, 0.14); box(H, 0.035, 0.03, 0.025, EYE, sx * 0.07, 0.175, 0.15); box(H, 0.036, 0.034, 0.02, BLACK, sx * 0.07, 0.175, 0.158);
    box(H, 0.09, 0.016, 0.02, BLACK, sx * 0.07, 0.215, 0.14, 0, 0, sx * -0.12);
    box(H, 0.055, 0.14, 0.05, GOLD, sx * 0.15, 0.06, 0.0); box(H, 0.05, 0.05, 0.05, gem, sx * 0.15, -0.03, 0.0); // kundala
  }
  box(H, 0.04, 0.07, 0.04, SKIN_D, 0, 0.14, 0.15); box(H, 0.09, 0.02, 0.03, RED, 0, 0.085, 0.14); // gentle smile
  box(H, 0.03, 0.1, 0.02, WHITE, -0.045, 0.28, 0.14); box(H, 0.03, 0.1, 0.02, WHITE, 0.045, 0.28, 0.14); box(H, 0.04, 0.09, 0.025, RED, 0, 0.275, 0.145); box(H, 0.12, 0.03, 0.02, WHITE, 0, 0.23, 0.14); // Vaishnava tilak
  const crown = new THREE.Group(); crown.position.set(0, 0.3, 0); H.add(crown);
  box(crown, 0.3, 0.09, 0.3, GOLD, 0, 0.04, 0); box(crown, 0.26, 0.2, 0.26, GOLD_D, 0, 0.16, 0); box(crown, 0.2, 0.2, 0.2, GOLD, 0, 0.34, 0); box(crown, 0.13, 0.2, 0.13, GOLD_D, 0, 0.52, 0); box(crown, 0.07, 0.14, 0.07, GOLD, 0, 0.68, 0); box(crown, 0.06, 0.06, 0.06, GLOWG(), 0, 0.8, 0);
  box(crown, 0.07, 0.07, 0.04, gem, 0, 0.06, 0.16); box(crown, 0.06, 0.06, 0.04, gem, 0, 0.2, 0.14);
  for (const sx of [-1, 1]) { box(crown, 0.06, 0.24, 0.06, GOLD, sx * 0.17, 0.2, 0, 0, 0, sx * -0.15); box(crown, 0.04, 0.04, 0.04, GLOWG(), sx * 0.2, 0.34, 0); }
  // ---- Shesha: seven serpent hoods behind the head ----
  const hood = new THREE.Group(); hood.position.set(0, 0.2, -0.22); H.add(hood);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.05, r = 0.34;
    const hd = new THREE.Group(); hd.position.set(Math.sin(a) * r, 0.24 + Math.cos(a) * r * 0.62, -0.04 - Math.abs(a) * 0.04); hd.rotation.z = -a * 0.7; hood.add(hd);
    box(hd, 0.2, 0.28, 0.05, i % 2 ? TEAL : TEAL_D, 0, 0.06, 0); box(hd, 0.14, 0.14, 0.05, i % 2 ? TEAL_D : TEAL, 0, 0.26, 0); box(hd, 0.03, 0.03, 0.04, GLOWG(), -0.04, 0.2, 0.03); box(hd, 0.03, 0.03, 0.04, GLOWG(), 0.04, 0.2, 0.03);
    box(hd, 0.1, 0.03, 0.05, RED, 0, 0.12, 0.03);
  }
  box(hood, 0.5, 0.26, 0.08, TEAL_D, 0, 0.0, 0.0);
  // ---- arms (rig): R = Kaumodaki, L = Panchajanya conch ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.2, 0.34, 0.2, SKIN, 0, -0.14, 0); box(a, 0.23, 0.07, 0.23, GOLD, 0, -0.04, 0); box(a, 0.06, 0.06, 0.06, gem, sg * 0.12, -0.04, 0.0);
    box(e, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(e, 0.19, 0.06, 0.19, GOLD, 0, -0.24, 0); box(e, 0.17, 0.03, 0.17, GOLD_D, 0, -0.1, 0);
    box(h, 0.13, 0.14, 0.13, SKIN_L, 0, -0.06, 0); box(h, 0.145, 0.04, 0.145, GOLD, 0, 0.0, 0);
  }
  const conch = new THREE.Group(); conch.position.set(0, -0.12, 0.08); J.handL.add(conch);
  box(conch, 0.16, 0.14, 0.2, CREAM, 0, 0, 0); box(conch, 0.13, 0.12, 0.14, WHITE, 0, 0.0, 0.14); box(conch, 0.09, 0.09, 0.1, PINK, 0, 0, 0.24); box(conch, 0.06, 0.06, 0.08, GOLD, 0, 0, -0.14);
  for (let i = 0; i < 4; i++) box(conch, 0.17 - i * 0.02, 0.025, 0.06, PINK_D, 0, 0.07, -0.05 + i * 0.07);
  // ---- extra arms: chakra (upper right), lotus (upper left) ----
  const mkArm = (side: 1 | -1) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.3, 0.3, -0.04); J.chest.add(sh);
    box(sh, 0.16, 0.3, 0.16, SKIN, 0, -0.13, 0); box(sh, 0.19, 0.05, 0.19, GOLD, 0, -0.04, 0);
    const el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
    box(el, 0.14, 0.28, 0.14, SKIN, 0, -0.12, 0); box(el, 0.16, 0.05, 0.16, GOLD, 0, -0.24, 0);
    box(el, 0.12, 0.12, 0.12, SKIN_L, 0, -0.32, 0);
    return { sh, el };
  };
  const exL = mkArm(1), exR = mkArm(-1);
  const chakraHold = new THREE.Group(); chakraHold.position.set(0, -0.44, 0.0); exR.el.add(chakraHold);
  box(chakraHold, 0.03, 0.2, 0.03, SKIN_L, 0, -0.04, 0); // finger the wheel spins upon
  const cd = chakraDisc(0.3, 0xffc43a, 0xfff2b0, 12); cd.group.position.set(0, 0.1, 0); chakraHold.add(cd.group);
  const lotusHold = new THREE.Group(); lotusHold.position.set(0, -0.42, 0.04); exL.el.add(lotusHold);
  box(lotusHold, 0.03, 0.22, 0.03, LEAF, 0, 0.0, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; box(lotusHold, 0.07, 0.17, 0.03, i % 2 ? PINK : PINK_D, Math.cos(a) * 0.09, 0.2, Math.sin(a) * 0.09, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  box(lotusHold, 0.08, 0.08, 0.08, YELLOW, 0, 0.2, 0);
  // ---- legs: bare, gold anklets ----
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.22, 0.48, 0.24, SKIN, sg * 0.01, -0.22, 0);
    box(k, 0.2, 0.46, 0.22, SKIN, 0, -0.2, 0); box(k, 0.24, 0.06, 0.25, GOLD, 0, -0.38, 0); box(k, 0.06, 0.06, 0.04, gem, 0, -0.38, 0.13);
    box(f, 0.17, 0.08, 0.28, SKIN_D, 0, -0.04, 0.06); box(f, 0.18, 0.04, 0.06, GOLD, 0, -0.02, 0.2);
  }

  // ---- KAUMODAKI: ornate mace ----
  const mace = weaponShell(1.7, 'Kaumodaki', 0.85, 1.75);
  const G = mace.group;
  box(G, 0.05, 0.05, 1.3, toon(0x6a4a1c), 0, 0, 0.1);
  for (let i = 0; i < 3; i++) box(G, 0.066, 0.066, 0.05, GOLD, 0, 0, -0.35 + i * 0.3);
  box(G, 0.09, 0.09, 0.14, GOLD_D, 0, 0, -0.62); box(G, 0.05, 0.05, 0.12, GOLD, 0, 0, -0.72);
  box(G, 0.2, 0.2, 0.1, GOLD, 0, 0, 0.8);
  box(G, 0.34, 0.34, 0.3, GOLD_D, 0, 0, 1.0); box(G, 0.4, 0.4, 0.22, GOLD, 0, 0, 1.1); box(G, 0.3, 0.3, 0.3, GOLD_D, 0, 0, 1.3); box(G, 0.2, 0.2, 0.18, GOLD, 0, 0, 1.52);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; box(G, 0.09, 0.09, 0.18, GOLD, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 1.1, 0, 0, a); box(G, 0.06, 0.06, 0.14, GOLD, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 1.38, 0, 0, a); }
  box(G, 0.1, 0.1, 0.1, GLOWG(), 0, 0.2, 1.1); box(G, 0.1, 0.1, 0.1, gem, 0, -0.2, 1.1); box(G, 0.08, 0.14, 0.08, GOLD, 0, 0, 1.68); box(G, 0.04, 0.04, 0.1, GLOWG(), 0, 0, 1.78);
  mace.base.position.z = 0.9; mace.tip.position.z = 1.75;

  // ---- AVATAR overlays (hidden until Vishnu takes the form) ----
  const AQUA = toon(0x35d8ff, 0x0a6a8a, true), AQUA_D = toon(0x1a8cc0, 0x063a58, true), SCALE = toon(0x8ff0ff, 0x1a7a98, true);
  const matsya = new THREE.Group(); matsya.visible = false; J.chest.add(matsya);
  box(matsya, 0.04, 0.5, 0.34, AQUA, 0, 0.1, -0.3); box(matsya, 0.04, 0.34, 0.22, AQUA_D, 0, 0.5, -0.36, -0.3, 0, 0); box(matsya, 0.04, 0.2, 0.16, AQUA, 0, 0.72, -0.42, -0.55, 0, 0);
  for (const sx of [-1, 1]) { box(matsya, 0.04, 0.36, 0.3, AQUA, sx * 0.4, 0.16, -0.08, 0, sx * 0.3, sx * 0.9); box(matsya, 0.04, 0.22, 0.22, AQUA_D, sx * 0.52, 0.06, -0.14, 0, sx * 0.4, sx * 1.2); }
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) box(matsya, 0.07, 0.05, 0.03, SCALE, -0.15 + c * 0.1, 0.07 + r * 0.09, 0.165);
  const fin = new THREE.Group(); fin.position.set(0, 0.5, 0); H.add(fin); matsya.add(fin); fin.position.set(0, 0.55, 0); // dorsal crest above the crown
  box(fin, 0.04, 0.3, 0.3, AQUA, 0, 0.1, -0.1, -0.4, 0, 0);
  const kurma = new THREE.Group(); kurma.visible = false; J.chest.add(kurma);
  const SHELL = toon(0x3a8a5a, 0x0a3a20, true), SHELL_L = toon(0x7fe0a8, 0x1a6a3a, true), SHELL_D = toon(0x1f5a3a, 0x04220f, true);
  for (let r = -1; r <= 1; r++) for (let c = -1; c <= 1; c++) { const y = 0.16 + r * 0.19, x = c * 0.2 + (r % 2) * 0.05; box(kurma, 0.18, 0.17, 0.08, (r + c) % 2 ? SHELL : SHELL_L, x, y, -0.3 - (1 - Math.abs(c) * 0.5) * 0.08, 0.2 * r, 0, 0); box(kurma, 0.2, 0.025, 0.1, SHELL_D, x, y + 0.09, -0.3); }
  for (const sx of [-1, 1]) { box(kurma, 0.3, 0.14, 0.3, SHELL, sx * 0.4, 0.38, 0, 0, 0, sx * -0.15); box(kurma, 0.22, 0.05, 0.22, SHELL_L, sx * 0.42, 0.46, 0, 0, 0, sx * -0.15); }
  box(kurma, 0.3, 0.18, 0.04, SHELL, 0, 0.08, 0.17); box(kurma, 0.22, 0.14, 0.03, SHELL_L, 0, 0.1, 0.19);
  const narasimha = new THREE.Group(); narasimha.visible = false; H.add(narasimha);
  const MANE = toon(0xd88a1a, 0x6a3a00, true), MANE_D = toon(0x9a5a10, 0x3a1a00, true), CLAW = toon(0xfff0d0, 0x887760, true);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 0.26 + (i % 2) * 0.05; box(narasimha, 0.1, 0.34 + (i % 3) * 0.1, 0.1, i % 2 ? MANE : MANE_D, Math.cos(a) * r, 0.14 + Math.sin(a) * r * 0.9, -0.1, 0, 0, a - Math.PI / 2); }
  for (const sx of [-1, 1]) { box(narasimha, 0.1, 0.14, 0.06, MANE, sx * 0.16, 0.36, -0.02, 0, 0, sx * -0.3); box(narasimha, 0.04, 0.12, 0.04, CLAW, sx * 0.05, 0.02, 0.14, 0, 0, sx * 0.2); }
  for (const hnd of [J.handL, J.handR]) for (let i = 0; i < 3; i++) box(hnd, 0.025, 0.2, 0.025, CLAW, -0.04 + i * 0.04, -0.2, 0.02, 0.15, 0, 0);

  const base = finishModel({ rig, weapon: mace, auraCol: 0xffd25a, scale: 1.16 });
  return { ...base, hood, scarf, garland, dhoti, crown, extra: { shL: exL.sh, elL: exL.el, shR: exR.sh, elR: exR.el }, chakraHold, chakraSpin: cd.spin, lotusHold, conch, mace, gem, gemMats, avatars: { matsya, kurma, narasimha } } as VishnuModel;
}
