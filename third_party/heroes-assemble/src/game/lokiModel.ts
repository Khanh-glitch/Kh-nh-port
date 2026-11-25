import * as THREE from 'three';
import { Rig, box, toon } from './rig';
import { buildSword, type HeroModel, type Sword } from './models';

export interface SerpentModel {
  group: THREE.Group;
  head: THREE.Group;
  segments: THREE.Group[];
}

export interface LokiModel extends HeroModel {
  daggerR: Sword;
  daggerL: Sword;
  coat: THREE.Group;
  horns: THREE.Group;
  eyeMat: THREE.MeshToonMaterial;
  glowMats: THREE.MeshToonMaterial[];
  cloneTellRing: THREE.Mesh | null;
}

/**
 * 3D Horned Emerald Serpent (Huyễn Xà) for Loki's Shapeshift Evasion & Slither Ambush.
 */
export function buildLokiSerpent(): SerpentModel {
  const group = new THREE.Group();
  const SCALE = toon(0x11442c, 0x062215, true);
  const SCALE_L = toon(0x22784e, 0x0c3824, true);
  const GOLD = toon(0xe8b848, 0x402800, true);
  const GLOW = toon(0x2ef296, 0x18c870, true);

  const head = new THREE.Group();
  head.position.set(0, 0.24, 0.75);
  group.add(head);
  box(head, 0.26, 0.18, 0.34, SCALE, 0, 0, 0);
  box(head, 0.2, 0.1, 0.22, SCALE_L, 0, -0.04, 0.12);
  // Glowing emerald serpent eyes & golden Loki horns
  box(head, 0.05, 0.04, 0.06, GLOW, -0.11, 0.04, 0.08);
  box(head, 0.05, 0.04, 0.06, GLOW, 0.11, 0.04, 0.08);
  for (const s of [-1, 1]) {
    box(head, 0.04, 0.16, 0.04, GOLD, s * 0.09, 0.14, -0.06, -0.55, 0, -s * 0.2);
    box(head, 0.03, 0.14, 0.03, GOLD, s * 0.11, 0.24, -0.16, -0.85, 0, -s * 0.1);
  }

  const segments: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, 0.16, 0.45 - i * 0.28);
    const w = 0.22 * (1 - i * 0.11);
    const h = 0.16 * (1 - i * 0.1);
    box(seg, w, h, 0.3, i % 2 ? SCALE_L : SCALE, 0, 0, 0);
    box(seg, w * 0.45, 0.03, 0.22, i % 2 ? GOLD : GLOW, 0, h * 0.52, 0);
    group.add(seg);
    segments.push(seg);
  }
  group.userData.noGhost = true;
  return { group, head, segments };
}

/**
 * Emerald Seiðr Energy Dagger projectile mesh.
 */
export function buildSeidrDaggerProj(): THREE.Group {
  const grp = new THREE.Group();
  const CORE = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(3.2) });
  const GREEN = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x2ef296).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const GOLD = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd24a).multiplyScalar(2.0) });

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.95), CORE);
  const aura = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 1.15), GREEN);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.08), GOLD);
  guard.position.z = -0.22;
  grp.add(blade, aura, guard);
  grp.userData.noGhost = true;
  return grp;
}

/**
 * Loki — Huyễn Thần · Chúa Tể Ảo Ảnh.
 * Lithe, charismatic trickster in an obsidian-and-emerald long coat with split coattails,
 * high collar, asymmetrical golden knotwork, sweeping curved golden horns, and twin curved
 * Seiðr daggers (Lævateinn) held in both hands.
 */
export function buildLoki(isClone = false): LokiModel {
  const rig = new Rig();
  const J = rig.j;

  const SKIN = toon(0xe6c4a8), SKIN_D = toon(0xc49e82);
  const HAIR = toon(0x10141c);
  const OBSIDIAN = toon(0x121820), OBSIDIAN_D = toon(0x0a0e14);
  const EMERALD = toon(0x134832), EMERALD_L = toon(0x1e6b4a), EMERALD_D = toon(0x0b2b1e);
  const GOLD = toon(0xe6b648), GOLD_L = toon(0xffdc78), GOLD_D = toon(0x9e7620);
  const EYE = toon(0x38ff9c, 0x18c870, true);
  const GLOW_GREEN = toon(0x2ef296, 0x14b868, true);
  const GLOW_GOLD = toon(0xffd65c, 0xffa020, true);

  // Hips & Asymmetrical Trickster Sash
  box(J.hips, 0.42, 0.19, 0.25, OBSIDIAN, 0, -0.02, 0);
  box(J.hips, 0.45, 0.08, 0.27, GOLD, 0, 0.06, 0);
  box(J.hips, 0.11, 0.12, 0.045, GOLD_L, 0, 0.06, 0.14);
  box(J.hips, 0.06, 0.06, 0.05, GLOW_GREEN, 0, 0.06, 0.15, 0, 0, Math.PI / 4);

  // Split Emerald & Gold Coattails
  const coat = new THREE.Group();
  coat.position.set(0, 0.02, -0.12);
  J.hips.add(coat);
  for (const s of [-1, 1]) {
    box(coat, 0.2, 0.56, 0.04, EMERALD_D, s * 0.13, -0.28, -0.01, 0.12, 0, -s * 0.08);
    box(coat, 0.17, 0.36, 0.038, EMERALD, s * 0.16, -0.66, -0.05, 0.18, 0, -s * 0.12);
    box(coat, 0.04, 0.82, 0.042, GOLD, s * 0.22, -0.42, -0.02, 0.14, 0, -s * 0.1);
    box(coat, 0.03, 0.48, 0.044, GLOW_GREEN, s * 0.08, -0.45, -0.025, 0.14, 0, 0);
  }

  // Spine & Tailored Emerald-Obsidian Chest with High Collar
  box(J.spine, 0.4, 0.27, 0.24, OBSIDIAN, 0, 0.12, 0);
  box(J.spine, 0.43, 0.04, 0.25, GOLD, 0, 0.02, 0);
  box(J.chest, 0.56, 0.42, 0.3, EMERALD_D, 0, 0.16, 0);
  // Diagonal golden knotwork harness & glowing Seiðr core
  box(J.chest, 0.58, 0.045, 0.31, GOLD, 0, 0.01, 0);
  box(J.chest, 0.07, 0.42, 0.035, GOLD, -0.12, 0.18, 0.15, 0, 0, -0.28);
  box(J.chest, 0.07, 0.42, 0.035, GOLD, 0.12, 0.18, 0.15, 0, 0, 0.28);
  box(J.chest, 0.11, 0.14, 0.04, GOLD_L, 0, 0.22, 0.155);
  box(J.chest, 0.06, 0.09, 0.048, GLOW_GREEN, 0, 0.22, 0.162);

  // High Regal Trickster Collar & Asymmetrical Pauldrons
  box(J.chest, 0.36, 0.16, 0.04, EMERALD, 0, 0.42, -0.14, -0.18, 0, 0);
  box(J.chest, 0.38, 0.035, 0.045, GOLD_L, 0, 0.5, -0.15, -0.18, 0, 0);
  for (const s of [-1, 1]) {
    box(J.chest, 0.22, 0.14, 0.3, s < 0 ? GOLD : EMERALD, s * 0.34, 0.35, 0, 0, 0, -s * 0.22);
    box(J.chest, 0.24, 0.035, 0.32, GOLD_L, s * 0.35, 0.42, 0, 0, 0, -s * 0.22);
    box(J.chest, 0.08, 0.04, 0.26, GLOW_GREEN, s * 0.38, 0.38, 0, 0, 0, -s * 0.22);
  }

  // Neck, Head, Sleek Raven Hair & Iconic Sweeping Curved Golden Horns
  box(J.neck, 0.16, 0.13, 0.16, SKIN_D, 0, 0.03, 0);
  const H = J.head;
  box(H, 0.26, 0.29, 0.26, SKIN, 0, 0.15, 0);
  // Glowing emerald trickster eyes & arched brows
  box(H, 0.075, 0.04, 0.03, EYE, -0.065, 0.185, 0.132);
  box(H, 0.075, 0.04, 0.03, EYE, 0.065, 0.185, 0.132);
  box(H, 0.09, 0.025, 0.032, HAIR, -0.068, 0.225, 0.135, 0, 0, -0.2);
  box(H, 0.09, 0.025, 0.032, HAIR, 0.068, 0.225, 0.135, 0, 0, 0.25);
  // Swept-back raven hair
  box(H, 0.29, 0.11, 0.29, HAIR, 0, 0.3, -0.01);
  box(H, 0.28, 0.3, 0.09, HAIR, 0, 0.14, -0.14);

  // Golden Horned Crown of Mischief
  const horns = new THREE.Group();
  horns.position.set(0, 0.28, 0);
  H.add(horns);
  box(horns, 0.29, 0.065, 0.29, GOLD, 0, 0, 0);
  box(horns, 0.12, 0.15, 0.06, GOLD_L, 0, 0.06, 0.13);
  box(horns, 0.05, 0.08, 0.04, GLOW_GREEN, 0, 0.06, 0.155);
  // Multi-segment sweeping curved golden horns
  for (const s of [-1, 1]) {
    const h = new THREE.Group();
    h.position.set(s * 0.11, 0.05, 0.11);
    horns.add(h);
    box(h, 0.06, 0.22, 0.06, GOLD, 0, 0.09, -0.02, -0.35, 0, -s * 0.18);
    box(h, 0.05, 0.24, 0.05, GOLD_L, s * 0.03, 0.26, -0.12, -0.68, 0, -s * 0.08);
    box(h, 0.04, 0.22, 0.04, GOLD_L, s * 0.04, 0.4, -0.26, -0.32, 0, s * 0.08);
    box(h, 0.03, 0.16, 0.03, GLOW_GOLD, s * 0.03, 0.54, -0.31, 0.1, 0, s * 0.12);
  }

  // Arms & Sleek Vambraces
  for (const s of ['L', 'R'] as const) {
    const a = s === 'L' ? J.armL : J.armR;
    const e = s === 'L' ? J.elbowL : J.elbowR;
    const h = s === 'L' ? J.handL : J.handR;
    box(a, 0.19, 0.27, 0.19, OBSIDIAN, 0, -0.14, 0);
    box(e, 0.18, 0.25, 0.18, EMERALD_D, 0, -0.15, 0);
    box(e, 0.19, 0.035, 0.19, GOLD, 0, -0.04, 0);
    box(e, 0.19, 0.035, 0.19, GOLD, 0, -0.26, 0);
    box(e, 0.035, 0.18, 0.19, GLOW_GREEN, 0, -0.15, 0);
    box(h, 0.16, 0.14, 0.16, OBSIDIAN_D, 0, -0.07, 0);
  }

  // Legs & Agile Trickster Boots
  for (const s of ['L', 'R'] as const) {
    const t = s === 'L' ? J.thighL : J.thighR;
    const k = s === 'L' ? J.kneeL : J.kneeR;
    const f = s === 'L' ? J.footL : J.footR;
    box(t, 0.21, 0.43, 0.23, OBSIDIAN, 0, -0.21, 0);
    box(k, 0.14, 0.13, 0.09, GOLD, 0, -0.01, 0.12);
    box(k, 0.19, 0.41, 0.21, EMERALD_D, 0, -0.2, 0);
    box(f, 0.19, 0.1, 0.31, GOLD_D, 0, -0.05, 0.05);
  }

  // Twin Curved Seiðr Daggers (Lævateinn) in Right and Left Hands
  const buildDagger = (name: string): Sword => {
    const w = new THREE.Group();
    box(w, 0.045, 0.045, 0.28, OBSIDIAN, 0, 0, -0.02); // grip
    box(w, 0.06, 0.06, 0.07, GOLD_L, 0, 0, -0.18); // pommel
    // S-curved golden guard
    box(w, 0.22, 0.045, 0.07, GOLD, 0, 0, 0.14, 0, 0.25, 0);
    box(w, 0.06, 0.06, 0.06, GLOW_GREEN, 0, 0, 0.15);
    // Curved emerald-and-gold Seiðr blade
    const blade = box(w, 0.032, 0.09, 0.56, GLOW_GREEN, 0, 0.01, 0.44);
    box(w, 0.042, 0.04, 0.48, GOLD_L, 0, -0.02, 0.4);
    box(w, 0.025, 0.06, 0.28, GLOW_GOLD, 0, 0.03, 0.78, -0.12, 0, 0);

    const base = new THREE.Object3D();
    base.position.set(0, 0, 0.18);
    w.add(base);
    const tip = new THREE.Object3D();
    tip.position.set(0, 0, 0.96);
    w.add(tip);
    return { group: w, blade, base, tip, name, len: 0.96 };
  };

  const daggerR = buildDagger('Lævateinn R');
  const daggerL = buildDagger('Lævateinn L');
  rig.gripR.add(daggerR.group);
  rig.gripL.add(daggerL.group);

  const d2 = buildSword(0, 0, 0, 0.02, 'none');
  d2.group.visible = false;
  const an0 = new THREE.Group(), an1 = new THREE.Group();
  J.hips.add(an0, an1);
  const spirit = new THREE.Group();
  spirit.add(d2.group);
  spirit.visible = false;

  const aura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 1.02, 2.5, 8, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x2ef296,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  aura.position.y = 1.25;
  aura.userData.noGhost = true;
  rig.root.add(aura);

  // Subtle holographic floor tell ring on Clones so skilled players can read the illusion!
  let cloneTellRing: THREE.Mesh | null = null;
  if (isClone) {
    cloneTellRing = new THREE.Mesh(
      new THREE.RingGeometry(0.52, 0.64, 6),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x2ef296).multiplyScalar(1.9),
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    cloneTellRing.rotation.x = -Math.PI / 2;
    cloneTellRing.position.y = 0.04;
    rig.root.add(cloneTellRing);
  }

  rig.root.scale.setScalar(1.22);

  return {
    rig,
    swords: [daggerR, daggerL, d2],
    sheathAnchors: [an0, an1],
    spirit,
    aura,
    tails: [],
    daggerR,
    daggerL,
    coat,
    horns,
    eyeMat: EYE,
    glowMats: [GLOW_GREEN, GLOW_GOLD],
    cloneTellRing,
  };
}
