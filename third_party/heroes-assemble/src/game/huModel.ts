import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import type { HeroModel } from './models';

export interface HuModel extends HeroModel {
  /** floating seven-shard crown (above the head) and the sigil wheel behind the shoulders */
  crown: THREE.Group;
  halo: THREE.Group;
  /** meshes whose material emissive is driven at runtime (eyes, sigils, trims) */
  glowMeshes: THREE.Mesh[];
  sigilMeshes: THREE.Mesh[];
  eyes: THREE.Mesh[];
  /** hanging cloth strips, animated procedurally */
  robe: THREE.Group[];
  /** tall hair curtains */
  hair: THREE.Group[];
  palmL: THREE.Group; palmR: THREE.Group;
  mouth: THREE.Group;
}

/**
 * HƯ VƯƠNG — the Void Sovereign. A gaunt, tall figure of bone-white skin in a floor-length robe of
 * void-black layers trimmed with pale gold; long black hair; a fixed wide grin; eyes that are two
 * pin-points of magenta light. A detached crown of seven shards floats over its head and a wheel of
 * sigils turns behind its back. Legs are hidden by the robe — it does not walk, it *drifts*.
 */
export function buildHuVuong(): HuModel {
  const rig = new Rig();
  const J = rig.j;
  const VOID = toon(0x0d0a16), VOID_L = toon(0x1b1430), VOID_D = toon(0x06040b), PLUM = toon(0x2a1a46);
  const BONE = toon(0xece6f4), BONE_D = toon(0xbfb5d2);
  const GOLD = toon(0xe0c070, 0x4a3a10, true), GOLD_D = toon(0x9c8040);
  const MAG = toon(0xff3bb0, 0xff3bb0, true);
  const glowMeshes: THREE.Mesh[] = [], sigilMeshes: THREE.Mesh[] = [], eyes: THREE.Mesh[] = [];
  const gl = (p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, mat = MAG) => { const m = box(p, w, h, d, mat, x, y, z, rx, ry, rz); glowMeshes.push(m); return m; };

  // ---- pelvis & the robe skirt (legs vanish inside it) ----
  box(J.hips, 0.34, 0.2, 0.22, VOID, 0, -0.02, 0);
  box(J.hips, 0.4, 0.07, 0.26, GOLD, 0, 0.09, 0);                     // sash
  gl(J.hips, 0.05, 0.06, 0.03, 0, 0.09, 0.14);                         // sash gem
  const robe: THREE.Group[] = [];
  const strip = (x: number, z: number, w: number, len: number, mat: THREE.Material, rx = 0) => {
    const g = new THREE.Group(); g.position.set(x, -0.1, z); J.hips.add(g);
    box(g, w, len, 0.05, mat, 0, -len / 2, 0);
    box(g, w * 1.02, 0.05, 0.06, GOLD, 0, -len + 0.02, 0);             // gold hem
    g.rotation.x = rx; robe.push(g); return g;
  };
  strip(0, 0.15, 0.44, 0.95, VOID_L, 0.04); strip(0.19, 0.12, 0.2, 0.9, VOID, 0.02); strip(-0.19, 0.12, 0.2, 0.9, VOID, 0.02);
  strip(0, -0.15, 0.46, 1.0, VOID, -0.05); strip(0.2, -0.1, 0.2, 0.92, VOID_D, -0.03); strip(-0.2, -0.1, 0.2, 0.92, VOID_D, -0.03);
  strip(0.24, 0, 0.06, 0.88, PLUM, 0.0).rotation.z = -0.12; strip(-0.24, 0, 0.06, 0.88, PLUM, 0.0).rotation.z = 0.12;

  // ---- abdomen & chest: narrow, upright, ceremonial ----
  box(J.spine, 0.3, 0.26, 0.19, VOID, 0, 0.12, 0);
  box(J.spine, 0.32, 0.04, 0.21, GOLD_D, 0, 0.02, 0);
  box(J.chest, 0.42, 0.34, 0.24, VOID_L, 0, 0.15, 0);
  box(J.chest, 0.06, 0.34, 0.26, GOLD, 0.07, 0.15, 0.01); box(J.chest, 0.06, 0.34, 0.26, GOLD, -0.07, 0.15, 0.01); // collar bands
  const sig = box(J.chest, 0.12, 0.12, 0.03, MAG, 0, 0.16, 0.135, 0, 0, Math.PI / 4); glowMeshes.push(sig); sigilMeshes.push(sig);  // eye-diamond sigil
  box(J.chest, 0.05, 0.05, 0.035, VOID_D, 0, 0.16, 0.14, 0, 0, Math.PI / 4);
  box(J.chest, 0.5, 0.06, 0.28, GOLD_D, 0, 0.31, 0);                   // yoke
  // high standing collar: two tall angular plates behind the head
  box(J.chest, 0.07, 0.34, 0.12, VOID_L, 0.15, 0.5, -0.1, 0.2, 0, -0.22); box(J.chest, 0.07, 0.34, 0.12, VOID_L, -0.15, 0.5, -0.1, 0.2, 0, 0.22);
  box(J.chest, 0.045, 0.3, 0.1, GOLD, 0.2, 0.52, -0.1, 0.2, 0, -0.3); box(J.chest, 0.045, 0.3, 0.1, GOLD, -0.2, 0.52, -0.1, 0.2, 0, 0.3);
  // mantle: sharp black pauldrons with gold teeth
  for (const sx of [1, -1]) {
    box(J.chest, 0.3, 0.1, 0.3, VOID, sx * 0.3, 0.35, 0, 0, 0, sx * 0.3);
    box(J.chest, 0.12, 0.2, 0.16, VOID_L, sx * 0.43, 0.36, 0, 0, 0, sx * 0.9);
    box(J.chest, 0.04, 0.16, 0.05, GOLD, sx * 0.5, 0.43, 0.08, 0, 0, sx * 0.9);
    box(J.chest, 0.04, 0.16, 0.05, GOLD, sx * 0.5, 0.43, -0.08, 0, 0, sx * 0.9);
  }
  // long black hair behind the shoulders
  const hair: THREE.Group[] = [];
  for (const sx of [1, -1]) {
    const hg = new THREE.Group(); hg.position.set(sx * 0.12, 0.36, -0.12); J.chest.add(hg);
    box(hg, 0.1, 0.8, 0.07, VOID_D, 0, -0.4, 0); box(hg, 0.06, 0.3, 0.06, VOID_D, sx * 0.03, -0.9, 0);
    hair.push(hg);
  }
  const hb = new THREE.Group(); hb.position.set(0, 0.34, -0.15); J.chest.add(hb);
  box(hb, 0.2, 0.9, 0.07, VOID_D, 0, -0.45, 0); box(hb, 0.12, 0.35, 0.06, VOID_D, 0, -1.05, 0); hair.push(hb);

  // ---- head: elongated pale skull, hollow sockets, pin-point eyes, fixed wide grin ----
  box(J.neck, 0.1, 0.12, 0.1, BONE_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.23, 0.31, 0.23, BONE, 0, 0.17, 0);
  box(H, 0.19, 0.1, 0.05, BONE_D, 0, 0.04, 0.12);                        // jaw
  box(H, 0.25, 0.08, 0.25, VOID_D, 0, 0.34, -0.01);                      // hair cap
  box(H, 0.04, 0.26, 0.2, VOID_D, 0.125, 0.18, -0.03); box(H, 0.04, 0.26, 0.2, VOID_D, -0.125, 0.18, -0.03);
  box(H, 0.05, 0.14, 0.04, VOID_D, 0, 0.3, 0.12);                        // fringe
  for (const sx of [1, -1]) {
    box(H, 0.065, 0.065, 0.03, VOID_D, sx * 0.055, 0.2, 0.125);        // socket
    const e = box(H, 0.028, 0.028, 0.03, MAG, sx * 0.055, 0.2, 0.14); glowMeshes.push(e); eyes.push(e);
  }
  box(H, 0.03, 0.06, 0.03, BONE_D, 0, 0.14, 0.125);                      // nose
  const mouth = new THREE.Group(); mouth.position.set(0, 0.075, 0.125); H.add(mouth);
  box(mouth, 0.2, 0.04, 0.03, VOID_D, 0, 0, 0.005);                      // the grin: black slit
  for (let i = 0; i < 6; i++) box(mouth, 0.022, 0.03, 0.03, BONE, -0.075 + i * 0.03, 0.0, 0.02);
  box(mouth, 0.026, 0.04, 0.03, VOID_D, -0.108, 0.018, 0.01); box(mouth, 0.026, 0.04, 0.03, VOID_D, 0.108, 0.018, 0.01); // curled corners

  // ---- floating crown: seven shards, detached from the head ----
  const crown = new THREE.Group(); crown.position.set(0, 0.62, 0); H.add(crown);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, r = 0.2;
    const s = new THREE.Group(); s.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); s.rotation.y = -a; crown.add(s);
    const h = i % 2 ? 0.2 : 0.3;
    box(s, 0.05, h, 0.05, VOID_L, 0, h / 2, 0, 0, 0, 0.12); box(s, 0.025, h * 0.9, 0.06, GOLD, 0, h / 2, 0.012, 0, 0, 0.12);
    gl(s, 0.03, 0.03, 0.03, 0, h + 0.03, 0, 0.7, 0.7, 0);
  }
  box(crown, 0.34, 0.03, 0.34, GOLD_D, 0, -0.01, 0, 0, Math.PI / 4, 0);

  // ---- back sigil wheel (throne halo) ----
  const halo = new THREE.Group(); halo.position.set(0, 0.28, -0.42); J.chest.add(halo);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, R = 0.72;
    const t = box(halo, i % 3 ? 0.07 : 0.12, i % 3 ? 0.07 : 0.12, 0.025, i % 3 ? GOLD : MAG, Math.cos(a) * R, Math.sin(a) * R, 0, 0, 0, a + Math.PI / 4);
    if (!(i % 3)) { glowMeshes.push(t); sigilMeshes.push(t); }
  }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; box(halo, 0.03, 0.03, 0.02, GOLD_D, Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0); }
  box(halo, 0.02, 1.0, 0.015, GOLD_D, 0, 0, 0); box(halo, 1.0, 0.02, 0.015, GOLD_D, 0, 0, 0);
  box(halo, 0.02, 1.0, 0.015, GOLD_D, 0, 0, 0, 0, 0, Math.PI / 4); box(halo, 1.0, 0.02, 0.015, GOLD_D, 0, 0, 0, 0, 0, Math.PI / 4);

  // ---- arms: wide bell sleeves, long pale hands with elongated fingers ----
  const palms: THREE.Group[] = [];
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const a = s === 'L' ? J.armL : J.armR, e = s === 'L' ? J.elbowL : J.elbowR, h = s === 'L' ? J.handL : J.handR;
    box(a, 0.15, 0.3, 0.15, VOID_L, 0, -0.14, 0);
    box(a, 0.16, 0.03, 0.16, GOLD, 0, -0.29, 0);
    box(e, 0.19, 0.3, 0.19, VOID, 0, -0.14, 0); box(e, 0.23, 0.12, 0.22, VOID_L, 0, -0.22, 0); // bell sleeve
    box(e, 0.24, 0.035, 0.23, GOLD, 0, -0.285, 0);
    box(h, 0.07, 0.11, 0.06, BONE, 0, -0.05, 0);
    for (let i = 0; i < 4; i++) box(h, 0.014, 0.12 - Math.abs(i - 1.5) * 0.015, 0.014, BONE_D, -0.027 + i * 0.018, -0.13, 0.012);
    box(h, 0.014, 0.08, 0.014, BONE_D, sg * 0.04, -0.07, 0.03, 0.5, 0, sg * -0.5);
    box(h, 0.015, 0.025, 0.015, MAG, 0, -0.02, 0.035, 0, 0, 0); // ring sigil on the back of the hand
    const p = new THREE.Group(); p.position.set(0, -0.16, 0.02); h.add(p); palms.push(p);
  }
  // ---- legs (barely visible): slim, black, pointed toes — they hang as if no weight at all ----
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR, k = s === 'L' ? J.kneeL : J.kneeR, f = s === 'L' ? J.footL : J.footR;
    box(t, 0.12, 0.44, 0.14, VOID_D, 0, -0.22, 0); box(k, 0.1, 0.42, 0.12, VOID_D, 0, -0.2, 0);
    box(f, 0.09, 0.05, 0.22, BONE_D, 0, -0.04, 0.06); box(f, 0.07, 0.04, 0.1, VOID_L, 0, -0.04, 0.17);
  }

  const spirit = new THREE.Group(); spirit.visible = false;
  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.95, 2.8, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3bb0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  aura.position.y = 1.2; rig.root.add(aura);
  rig.root.scale.setScalar(1.12);
  return { rig, swords: [], sheathAnchors: [], spirit, aura, tails: [], crown, halo, glowMeshes, sigilMeshes, eyes, robe, hair, palmL: palms[0], palmR: palms[1], mouth };
}
