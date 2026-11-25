import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, easeOut } from './kit';
import { audio } from '../audio';
import { RX, ReactorFx, reactorColor } from './reactorFx';

/* ===========================================================================================
 *  ZENKU · LÒ PHẢN ỨNG Ω  (3v3 · R) — "the calculation, then the reaction"
 *
 *  Same contract as before: field trigger r=10, 100 base damage, 6.6 s timeline, one finisher
 *  (`s.finish`) that deals whatever the chip hits left over. Only the staging is new:
 *
 *   0.00  CÔNG THỨC   close portrait · equations orbit his head · amber goggle glint
 *   0.95  PHÁT MINH   he flicks a vial · camera rides it · glass bursts into a glowing pool
 *   1.40  LƯỚI PHẢN ỨNG  3 Tesla electrodes rise · fractal arcs · hex lattice · nitro molecule
 *   2.45  PHÁO HỒ QUANG  shoulder cannon, coil stages fire in sequence, over-shoulder cam
 *   3.50  Q.E.D.      slow-mo extreme close-up of the goggles — the decision
 *   3.78  PHÓNG       chemical slug with double-helix plasma, chase cam
 *   4.25  I   IGNITION      macro cut · atomic-orbit rings · molecule atomises
 *   4.38  II  NITRO         amber/green fireball · acid splash · base surge
 *   4.50  III ELECTRODES    each tower detonates in turn, arcs collapse to the centre
 *   4.85  Ω   THE REACTOR   violet/neon/amber fireball, shock domes, mushroom smoke, wide crane
 *   5.40  hệ quả      arcs crawl over the crater · acid rain · "Q.E.D."
 *
 * =========================================================================================== */


const FORMULAS = ['C_3H_5(ONO_2)_3', 'dH = -1.43 MJ/mol', 'E = 1/2 C V^2', '4C_3H_5N_3O_9', 'I = V / R', 'Zn + 2HCl', 'F = q(E + v x B)', 'P = I^2 R', 'dS > 0'];
const BIG_EQ = '4C_3H_5N_3O_9 => 12CO_2 + 10H_2O + 6N_2 + O_2';

/** world-space electrode: base plate, tapered shaft with lit joints, three spinning copper coils, plasma crown */
function buildElectrode(m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial) {
  const g = new THREE.Group();
  const cu = new THREE.MeshStandardMaterial({ color: 0xc77b3b, emissive: 0x401a00, emissiveIntensity: 0.9, flatShading: true, metalness: 0.4, roughness: 0.5 });
  const box = (w: number, h: number, d: number, mat: THREE.Material, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.y = y; g.add(b); return b; };
  box(1.9, 0.35, 1.9, m, 0.175);
  for (let i = 0; i < 5; i++) { const w = 1.15 - i * 0.14, y = 0.5 + i * 0.92; box(w, 0.86, w, m, y + 0.43); box(w + 0.12, 0.07, w + 0.12, gl, y + 0.9); }
  const coils: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.78 - i * 0.08, 0.13, 6, 14), cu); t.rotation.x = Math.PI / 2; t.position.y = 1.5 + i * 1.15; g.add(t); coils.push(t); }
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), gl); crown.position.y = 5.55; g.add(crown);
  for (let i = 0; i < 3; i++) { const sp = box(0.1, 0.9, 0.1, gl, 5.4); sp.rotation.z = (i - 1) * 0.5; sp.rotation.y = i * 2.09; }
  g.userData = { coils, crown };
  return g;
}

/** glass vial with a liquid core whose colour walks the chemical palette */
function buildVial() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe8ff).multiplyScalar(0.9), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.1, 0.19, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(RX.neon).multiplyScalar(2.4) })); liq.position.y = -0.03;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), new THREE.MeshBasicMaterial({ color: 0xcfd8d4 })); neck.position.y = 0.17;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.06, 6), new THREE.MeshBasicMaterial({ color: 0xb5793a })); cork.position.y = 0.25;
  g.add(glass, liq, neck, cork); g.userData = { liq };
  return g;
}

function script(s: ArtScene) {
  const { c, v, col, vfx: vf, g, origin: O } = s;
  const rx = (s.vars.reactor ??= (() => {
    const fx = new ReactorFx(vf, g); s.onExit(() => fx.dispose()); return fx;
  })()) as ReactorFx;
  const fwd = s.fwd, right = s.right, up = V(0, 1, 0);
  const yawF = () => Math.atan2(fwd.x, fwd.z);
  const towers = [0, 1, 2].map(k => O.clone().add(V(Math.cos(k * 2.094 + 0.5) * 5.5, 0, Math.sin(k * 2.094 + 0.5) * 5.5)));
  const tops = towers.map(p => p.clone().setY(5.55));
  const head = () => c.pos.clone().setY(c.pos.y + 1.9);
  const hand = () => c.m.rig.gripR.getWorldPosition(new THREE.Vector3());
  const dead = (s.vars.dead ??= [false, false, false]) as boolean[];
  const slug = (s.vars.slug ??= V()) as THREE.Vector3;
  const flaskPos = (s.vars.flask ??= V()) as THREE.Vector3;
  const m0 = (s.vars.m0 ??= V()) as THREE.Vector3, tgt = (s.vars.tgt ??= V()) as THREE.Vector3;
  const cannonObj = () => s.vars.cannon as THREE.Object3D | undefined;
  const aim = () => v.pos.clone().setY(v.pos.y + 1.15);
  const dirToVictim = () => aim().sub(cannonObj()?.position ?? head()).normalize();
  const muzzle = () => { const o = cannonObj(); return o ? o.position.clone().addScaledVector(dirToVictim(), 1.55) : head(); };
  const cyc = (i: number) => reactorColor(i * 0.19).getHex();
  const PAL_HOT: [number, number, number, number][] = [
    [0xffffff, 0xffe27a, 0x35e8ff, 0x4a2ad0], [0xffffff, 0xffc03a, 0x5dff3a, 0x6a1fc8], [0xffffff, 0xffd24a, 0xa24bff, 0x1a3a6a]];

  // ---------------------------------------------------------------- 0.00  CÔNG THỨC
  s.at(0, () => {
    s.place(c, s.rel(-8.5, 0, 0), O); s.pose(c, P.castOne); s.pose(v, P.bound);
    s.grade(RX.neon, 0.1);
    s.cam({ pos: () => c.pos.clone().addScaledVector(fwd, 2.75 - 0.75 * Math.min(1, s.t / 1.0)).addScaledVector(right, 0.95).setY(c.pos.y + 1.7), look: () => c.pos.clone().setY(c.pos.y + 1.85).addScaledVector(right, 0.12), fov: 33, blend: 0 });
    audio.ratchet(10); s.sfx.riser(1.0, 200, 2400, 'triangle', 0.09); audio.eureka();
    rx.lattice(O, 8.4, 5.5, towers);
    vf.glyph(c.pos.clone().setY(0.07), 2.5, col[0], 'circuit', 1.3);
    vf.particles({ at: c.pos.clone().setY(0.2), n: 80, spread: 'implode', radius: 2.4, life: 0.5, colors: [RX.acid, RX.cyan], size: 0.09 });
    // the vial: held beside his head → thrown → lands as a pool
    const vial = buildVial(), liq = vial.userData.liq as THREE.Mesh; let from: THREE.Vector3 | null = null; const land = O.clone().setY(0.35);
    vf.attach(vial, 1.55, (_k, dt) => {
      const t = s.t, mat = liq.material as THREE.MeshBasicMaterial; mat.color.copy(reactorColor(t * 0.55)).multiplyScalar(2.6);
      if (t < 0.95) { vial.position.copy(hand()).add(V(0, 0.2, 0)); vial.rotation.z = Math.sin(t * 9) * 0.12; vial.scale.setScalar(1.8); if (Math.random() < 0.6) g.fx.glow.spawn(vial.position.x, vial.position.y + 0.1, vial.position.z, 0, 0.8, 0, 0.35, 0.05, mat.color.getHex(), -1, 1, { kind: 2, hdr: 2.4 }); }
      else if (t < 1.38) { if (!from) from = vial.position.clone(); const u = (t - 0.95) / 0.43; vial.position.lerpVectors(from, land, u * u * 0.4 + u * 0.6); vial.position.y += Math.sin(u * Math.PI) * 2.4; vial.rotation.x += dt * 20; vial.rotation.z += dt * 9; vial.scale.setScalar(1.8 + u * 0.5); g.fx.glow.spawn(vial.position.x, vial.position.y, vial.position.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0.4, 0.09, mat.color.getHex(), 0, 1, { kind: 2, hdr: 2.6 }); }
      else vial.visible = false;
      flaskPos.copy(vial.position);
    });
  });
  s.every(0.12, 0.92, 0.1, i => {
    const a = i * 2.4, p = head().addScaledVector(right, Math.cos(a) * 1.05).addScaledVector(fwd, -0.9 + Math.sin(a) * 0.5).add(V(0, Math.sin(a * 1.7) * 0.5 + 0.2, 0));
    rx.formula(p, FORMULAS[i % FORMULAS.length], cyc(i), 0.9, { size: 0.2, rise: 0.3 });
    if (i % 2 === 0) audio.servo();
  });
  s.at(0.55, () => rx.glint(head().add(V(0, 0.28, 0)).addScaledVector(fwd, 0.28), RX.amber, 0.7, 0.35));
  s.at(0.85, () => { rx.glint(head().add(V(0, 0.28, 0)).addScaledVector(fwd, 0.28), 0xffffff, 1.1, 0.3); s.sfx.zap(2); });

  // ---------------------------------------------------------------- 0.95  PHÁT MINH (throw)
  s.at(0.95, () => {
    s.pose(c, P.throwFwd); s.sfx.whoosh(0.4, 3200, 0.3);
    s.cam({ pos: () => c.pos.clone().addScaledVector(fwd, -1.8).addScaledVector(right, 1.9).setY(c.pos.y + 2.5), look: () => flaskPos.clone().lerp(O, 0.25), fov: 46, blend: 0.1 });
  });
  s.at(1.38, () => {
    const p = O.clone().setY(0.35);
    rx.splash(p, 46, 7, 0); vf.shards(p, 14, RX.cyan, 7, 1.0, { kind: 'crystal', emissive: RX.cyan, size: 0.5 });
    rx.pool(O, 3.7, 3.55, { grow: 0.6 });
    rx.smoke({ at: O.clone().setY(0.3), mode: 'puff', n: 14, life: 1.6, hot: RX.neon, cool: 0x2f9a6a, size: 1.2, r: 2.0, speed: 2.6, buoy: 1.4 });
    vf.shock(O.clone().setY(0.1), 5, RX.neon, 0.45, { ground: true });
    s.sfx.ice(); s.sfx.crack(); audio.eureka(); g.fx.light(p, RX.neon, 12, 0.5, 9);
    s.hit(0.02, { sfx: 'light', power: 0.3 });
    s.pose(c, P.cast);
  });

  // ---------------------------------------------------------------- 1.40  LƯỚI PHẢN ỨNG
  s.at(1.4, () => {
    // The vial gives way to the triangular apparatus. Read its layout before
    // dropping to the muzzle and the absorption reaction.
    s.orbit(() => O.clone().setY(2.6), 13.5, 3.2, 0.75, 0.3, 54, 0.4);
    s.grade(0x35ffb0, 0.1);
    towers.forEach((p, k) => {
      const d = 1.45 + k * 0.28;
      vf.solid(buildElectrode, 0x405a58, RX.cyan, 5.35, (o, a) => {
        const t = a * 5.35, u = Math.min(1, Math.max(0, (t - d + 1.4) / 0.75)), ud = dead[k];
        o.position.copy(p).setY(lerp(-5.8, 0, easeOut(u))); o.visible = !ud;
        const ud2 = o.userData as { coils: THREE.Mesh[]; crown: THREE.Mesh };
        ud2.coils.forEach((cl, i) => { cl.rotation.z += (i % 2 ? -1 : 1) * 0.12 * (1 + t); cl.scale.setScalar(1 + Math.sin(t * 14 + i) * 0.05); });
        ud2.crown.rotation.y += 0.2; ud2.crown.scale.setScalar(1 + Math.sin(t * 20 + k) * 0.25);
        (ud2.crown.material as THREE.MeshBasicMaterial).color.copy(reactorColor(t * 0.6 + k * 0.33)).multiplyScalar(2.6);
      }, 0.3);
    });
  });
  towers.forEach((p, k) => s.at(1.45 + k * 0.28, () => { g.fx.dustPuff(p, 10); g.fx.sparks(p.clone().setY(0.4), 12, RX.cyan, 8); g.fx.ring(p.clone().setY(0.2), 2.6, RX.cyan, 0.4); s.sfx.stone(); vf.shock(p.clone().setY(0.1), 3.2, RX.cyan, 0.4, { ground: true }); audio.ratchet(4); }));
  s.every(1.85, 2.2, 0.15, i => rx.glint(tops[i % 3], cyc(i), 1.6, 0.3));
  s.every(2.2, 4.2, 0.14, i => { if (!dead.some(Boolean)) rx.glint(tops[i % 3], cyc(i + 1), 1.4, 0.25); });
  s.at(1.9, () => {
    vf.dome(O.clone(), 7.6, RX.cyan, RX.deep, 0.5, 'hex', { opacity: 0.25, grow: 0.35 });
    s.sfx.shimmer(1.4, 1500);
    towers.forEach((_p, k) => rx.stream(tops[k].clone().setY(5.0), O.clone().setY(0.4), 1.5, { lift: 2.6, hue: k * 0.25, delay: k * 0.12, rate: 2.5 }));
  });
  s.span(1.4, 4.25, u => { const t = s.t; v.pos.y = easeOut(Math.min(1, u * 5)) * 0.9 + Math.sin(t * 11) * 0.05; v.pos.x += Math.sin(t * 61) * 0.012; });
  s.every(1.9, 3.5, 0.075, i => {
    const a = tops[i % 3], b = tops[(i + 1) % 3];
    rx.arc(a, b, { life: 0.11, w: 0.065, jag: 1.1, branches: 2, shift: i * 0.11, seg: 14 });
    if (i % 3 === 0) rx.arc(a, () => aim(), { life: 0.1, col: 0xcfffff, w: 0.05, jag: 0.8, branches: 1 });
    if (i % 2 === 0) { audio.tesla(); }
    if (i % 4 === 0) { s.hit(0.026, { sfx: 'light', power: 0.3 }); g.fx.sparks(aim(), 4, RX.cyan, 6); }
  });
  s.at(2.15, () => rx.molecule(() => O.clone().setY(4.4), 1.6, 2.7, 2.1));
  s.every(1.9, 4.2, 0.4, i => { const r = Math.random() * 2.8, a = Math.random() * 6.28; rx.formula(O.clone().add(V(Math.cos(a) * r, 2.2 + Math.random() * 3, Math.sin(a) * r)), i % 4 === 3 ? 'dH < 0' : FORMULAS[(i + 3) % FORMULAS.length], cyc(i), 1.3, { size: 0.62, rise: 0.55 }); });
  s.every(1.5, 3.6, 0.12, () => vf.particles({ at: O.clone().add(V((Math.random() - 0.5) * 5, 0.2, (Math.random() - 0.5) * 5)), n: 14, spread: 'up', speed: 2.8, life: 1.3, colors: [RX.acid, RX.neon], size: 0.26, drag: 0.6, gravity: -1.4 }));

  // ---------------------------------------------------------------- 2.45  PHÁO HỒ QUANG
  s.at(2.45, () => {
    s.place(c, s.rel(-9, 0, 0), O); s.pose(c, P.point); audio.eureka();
    s.vars.cannon = vf.solid((m, gl) => {
      const grp = new THREE.Group(), copper = new THREE.MeshStandardMaterial({ color: 0xc77b3b, emissive: 0x401a00, emissiveIntensity: 0.9, flatShading: true, metalness: 0.4, roughness: 0.5 });
      grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 2.5), m));
      const rear = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), m); rear.position.z = -1.3; grp.add(rear);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 2.4), gl); strip.position.y = 0.2; grp.add(strip);
      const rings: THREE.Mesh[] = [], tanks: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 4, 12), copper); r.position.z = -0.6 + i * 0.55; grp.add(r); rings.push(r); }
      for (let i = 0; i < 3; i++) {
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe8ff).multiplyScalar(0.8), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); glass.position.set(0, 0.55, -0.75 + i * 0.7);
        const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(RX.neon).multiplyScalar(2.4) })); liq.position.copy(glass.position);
        grp.add(glass, liq); tanks.push(liq);
      }
      const mz = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 4, 12), gl); mz.position.z = 1.3; grp.add(mz);
      grp.userData = { rings, tanks, mz };
      return grp;
    }, 0x3a4a4a, RX.cyan, 2.05, (o, a) => {
      const t = s.t, u = Math.min(1, (t - 2.45) / 1.3), recoil = t > 3.78 ? Math.max(0, 1 - (t - 3.78) / 0.35) : 0;
      const d = aim().sub(o.position).normalize();
      o.position.copy(c.pos).setY(c.pos.y + 1.7).addScaledVector(right, 0.45).addScaledVector(fwd, 0.6 - recoil * 0.5);
      o.lookAt(aim()); o.scale.setScalar(Math.min(1, a * 2.05 / 0.35) * (t > 4.3 ? Math.max(0.01, 1 - (t - 4.3) * 6) : 1));
      const ud = o.userData as { rings: THREE.Mesh[]; tanks: THREE.Mesh[]; mz: THREE.Mesh };
      ud.tanks.forEach((tk, i) => (tk.material as THREE.MeshBasicMaterial).color.copy(reactorColor(t * 0.7 + i * 0.22)).multiplyScalar(1.4 + u * 2.2 + Math.sin(t * 30 + i) * 0.3));
      ud.rings.forEach((r, i) => r.scale.setScalar(1 + Math.max(0, Math.sin(t * 16 - i * 1.4)) * 0.18 * u));
      ud.mz.rotation.z += 0.3; void d;
    }, 0.4);
    s.sfx.riser(1.0, 300, 4800, 'sawtooth', 0.1);
  });
  s.at(2.75, () => {
    s.cam({ pos: () => c.pos.clone().addScaledVector(fwd, -3.8 + Math.min(1, (s.t - 2.75) / 0.8) * 0.9).addScaledVector(right, 1.9).setY(c.pos.y + 2.5), look: () => c.pos.clone().addScaledVector(fwd, 9).setY(c.pos.y + 1.2), fov: 50, blend: 0.3 });
    s.grade(RX.cyan, 0.1);
  });
  s.at(3.0, () => {
    const mz = muzzle(), d = dirToVictim();
    vf.glyph(mz.clone().addScaledVector(d, 2.6), 1.15, RX.cyan, 'circuit', 1.0, { vertical: true, face: d, spin: 3 });
    rx.formula(mz.clone().addScaledVector(d, 2.6).add(V(0, 1.5, 0)), 'E = 1/2 m v^2', RX.acid, 0.95, { size: 0.85, rise: 0.25 });
  });
  s.every(2.85, 3.5, 0.13, i => {   // mass-driver coil stages light in sequence, spacing grows like a real launcher
    const d = dirToVictim(), mz = muzzle(), z = 0.9 + i * i * 0.07 + i * 0.7;
    rx.emRing(mz.clone().addScaledVector(d, z), d, 0.3, 1.6 + i * 0.12, cyc(i), 0.5, { dashes: 12, spin: 5, thick: 0.12 });
    s.sfx.zap(1);
  });
  s.every(2.8, 3.55, 0.5, () => vf.particles({ at: muzzle(), n: 120, spread: 'implode', radius: 3.4, life: 0.7, colors: [0xffffff, RX.cyan], size: 0.11 }));
  s.every(2.9, 3.62, 0.06, i => { if (cannonObj()) rx.arc(tops[i % 3], muzzle(), { life: 0.1, w: 0.06, jag: 1.0, branches: 1, shift: i * 0.1 }); });
  s.every(3.0, 3.6, 0.2, i => { s.hit(0.012, { sfx: 'light', power: 0.2 }); audio.tesla(); void i; });

  // ---------------------------------------------------------------- 3.50  Q.E.D. close-up
  s.at(3.5, () => {
    s.slow(0.32, 0.55); s.stop(0.04);
    s.cam({ pos: () => c.pos.clone().addScaledVector(fwd, 1.7 - Math.min(1, (s.t - 3.5) / 0.4) * 0.2).addScaledVector(right, -1.25).setY(c.pos.y + 1.85), look: () => c.pos.clone().setY(c.pos.y + 1.78), fov: 28, blend: 0.07 });
    rx.glint(head().add(V(0, 0.28, 0)).addScaledVector(fwd, 0.28), 0xffffff, 1.4, 0.5);
    s.sfx.shimmer(0.6, 2400);
  });

  // ---------------------------------------------------------------- 3.78  PHÓNG
  s.at(3.78, () => {
    const mz = muzzle(); m0.copy(mz); tgt.copy(aim()); slug.copy(mz);
    s.pose(c, P.throwFwd); s.flash(0.7); s.sfx.beam(0.5, 300); s.sfx.boom(0.6); s.shake(0.45);
    rx.fireball(mz.clone().addScaledVector(dirToVictim(), 0.4), 1.2, 0.45, [0xffffff, 0xffd24a, RX.neon, 0x5a1fc0], { disp: 0.5 });
    rx.emRing(mz, dirToVictim(), 0.3, 3.2, RX.amber, 0.4, { dashes: 14, spin: 6 });
    vf.particles({ at: mz, n: 90, spread: 'cone', dir: dirToVictim(), cone: 0.3, speed: 30, life: 0.3, colors: [0xffffff, RX.amber], size: 0.11 });
    g.fx.light(mz, RX.cyan, 20, 0.4, 12);
    vf.orb(() => slug, 0.55, RX.cyan, RX.deep, 0.62, { style: 0, grow: 0.06 });
    [0, Math.PI].forEach((ph0, i) => vf.ribbon(() => { const a = s.t * 38 + ph0, d = dirToVictim(), r2 = d.clone().cross(up).normalize(), u2 = r2.clone().cross(d).normalize(); return slug.clone().addScaledVector(r2, Math.cos(a) * 0.85).addScaledVector(u2, Math.sin(a) * 0.85); }, i ? RX.violet : RX.neon, 0.55, 0.7, { len: 26 }));
    vf.ribbon(() => slug.clone(), RX.amber, 0.7, 0.7, { len: 18 });
    s.cam({ pos: () => slug.clone().addScaledVector(right, 3.0).addScaledVector(fwd, -2.6).setY(Math.max(1.0, slug.y + 0.8)), look: () => slug.clone().addScaledVector(fwd, 3.5), fov: 52, blend: 0.1 });
  });
  s.span(3.78, 4.25, u => slug.lerpVectors(m0, tgt, u * u * 0.55 + u * 0.45));
  s.every(3.78, 4.25, 0.045, i => {
    const d = dirToVictim(); rx.emRing(slug.clone(), d, 0.2, 1.5, cyc(i), 0.3, { dashes: 10, spin: 8, thick: 0.1 }); g.fx.sparks(slug.clone(), 3, RX.amber, 6);
  });
  s.span(3.78, 4.0, u => s.glide(c, s.rel(-9.5, 0, 0), 9 * (1 - u) + 2));

  // ---------------------------------------------------------------- 4.25  I · IGNITION
  s.at(4.25, () => {
    s.stop(0.12); s.flash(1); s.hit(0.045, { sfx: 'heavy', power: 0.9 }); audio.explode(1.1);
    const p = tgt.clone();
    rx.fireball(p, 2.0, 0.55, [0xffffff, 0xffd24a, 0xff8a1e, 0x7a2bd8], { disp: 0.5 });
    rx.emRing(p, fwd, 0.4, 4.3, RX.amber, 0.5, { dashes: 16, spin: 5 }); rx.emRing(p, right, 0.4, 4.3, RX.cyan, 0.5, { dashes: 16, spin: -5 }); rx.emRing(p, up, 0.4, 4.3, RX.neon, 0.5, { dashes: 16, spin: 4 });
    vf.particles({ at: p, n: 220, speed: 17, life: 0.7, colors: [0xffffff, RX.amber], size: 0.14, drag: 2.4 });
    vf.particles({ at: p, n: 130, speed: 11, life: 0.9, colors: [RX.violet, RX.neon], size: 0.16, drag: 1.6, gravity: 8 });
    g.fx.light(p, RX.amber, 24, 0.5, 15); g.post.shockAt(p, 0.9, 1.4, 0.55); g.post.impactFrame(0.07, RX.amber); s.grade(0xffb040, 0.1);
    s.cam({ pos: () => tgt.clone().addScaledVector(right, 3.3).addScaledVector(fwd, -2.7).setY(tgt.y - 0.1), look: () => tgt.clone(), fov: 38, blend: 0 });
    s.sfx.crack();
  });

  // ---------------------------------------------------------------- 4.38  II · NITRO
  s.at(4.38, () => {
    const p = O.clone().setY(1.9);
    rx.fireball(p, 4.2, 0.95, [0xffffff, 0xffc03a, RX.neon, 0x6a1fc8], { disp: 0.6 });
    vf.shock(O.clone().setY(1), 12, RX.amber, 0.7); vf.shock(O.clone().setY(0.1), 14, RX.neon, 0.85, { ground: true });
    rx.splash(O.clone().setY(0.6), 80, 11, 0.05);
    rx.smoke({ at: O.clone().setY(0.2), mode: 'skirt', n: 44, life: 2.4, hot: RX.amber, cool: 0x3a8a7a, size: 2.3, r: 2.2, speed: 11 });
    s.hit(0.06, { sfx: 'heavy', power: 1 }); s.shake(0.7); audio.explode(1.5); g.fx.light(p, RX.neon, 26, 0.6, 18);
    s.cam({ pos: () => O.clone().addScaledVector(right, 8.5).addScaledVector(fwd, -13).setY(3.6), look: () => O.clone().setY(2.4), fov: 54, blend: 0.1 });
  });

  // ---------------------------------------------------------------- 4.50 · III · ELECTRODES
  [4.5, 4.6, 4.7].forEach((t, k) => s.at(t, () => {
    dead[k] = true; const tp = tops[k].clone(), pal = PAL_HOT[k];
    rx.fireball(tp.clone().setY(3.4), 2.6, 0.7, pal, { disp: 0.6 });
    rx.arc(tp, O.clone().setY(1.5), { life: 0.3, w: 0.16, jag: 1.6, branches: 3, shift: k * 0.25, seg: 18 });
    rx.arc(tp, tops[(k + 1) % 3], { life: 0.2, w: 0.1, jag: 1.3, branches: 2, shift: k * 0.25 + 0.5 });
    vf.shards(tp.clone().setY(2.5), 14, 0x405a58, 10, 1.4, { kind: 'box', emissive: pal[2], size: 0.8 });
    rx.emRing(towers[k].clone().setY(0.2), up, 0.6, 7.5, pal[2], 0.6, { dashes: 24, spin: 4, thick: 0.08 });
    rx.smoke({ at: towers[k].clone().setY(0.4), mode: 'puff', n: 16, life: 1.8, hot: pal[1], cool: 0x3a7f8f, size: 2.0, r: 1.4, speed: 5, buoy: 1.2 });
    s.hit(0.025, { sfx: 'heavy', power: 0.6 }); audio.explode(0.8); g.fx.light(tp, pal[2], 18, 0.4, 14); s.shake(0.4);
  }));
  s.at(4.5, () => s.wide(() => O.clone().setY(2.6), 21, 6, 1.0, 54, 0.16));

  // ---------------------------------------------------------------- 4.85  Ω · THE REACTOR
  s.at(4.85, () => {
    s.slow(0.4, 0.3); s.stop(0.14); s.flash(1); s.finish({ kb: 11, up: 11 });
    const p0 = O.clone(), narrow = g.camera.aspect < 1.25;
    // Lift the opaque reactor caps off the actors; keep the circuit ring low.
    rx.fireball(p0.clone().setY(narrow ? 7.4 : 6.8), narrow ? 4.9 : 6.1, 0.95, [0xffffff, 0xffd24a, RX.neon, 0x5a1fc0], { disp: 0.55, grow: 0.45 });
    rx.fireball(p0.clone().setY(narrow ? 5.1 : 4.9), narrow ? 3.0 : 3.8, 0.95, [0xffffff, 0xffb020, RX.acid, RX.violet], { disp: 0.5, grow: 0.38, delay: 0.05 });
    rx.fireball(p0.clone().setY(narrow ? 3.6 : 3.3), narrow ? 1.7 : 2.1, 0.7, [0xffffff, 0xffffff, 0xffc03a, RX.neon], { disp: 0.4, grow: 0.28, delay: 0.1 });
    vf.shock(p0.clone().setY(2), 24, RX.cyan, 0.95); vf.shock(p0.clone().setY(2), 17, RX.violet, 0.8, { delay: 0.08 }); vf.shock(p0.clone().setY(0.1), 27, RX.amber, 1.05, { ground: true });
    rx.emRing(p0.clone().setY(0.3), up, 1, 25, RX.cyan, 0.95, { dashes: 40, spin: 3, thick: 0.05 }); rx.emRing(p0.clone().setY(0.35), up, 1, 19, RX.violet, 0.8, { dashes: 28, spin: -3, thick: 0.06, delay: 0.1 });
    vf.crater(p0, 5.6, 0x07261a);
    vf.pillar(p0.clone(), 3.3, 28, RX.neon, RX.violet, 1.15, 'spiral'); vf.pillar(p0.clone(), 1.5, 30, 0xffffff, RX.amber, 0.8, 'light');
    rx.smoke({ at: p0.clone().setY(0.2), mode: 'stem', n: 46, life: 3.2, hot: RX.amber, cool: 0x6a3fb0, size: 2.7, r: 2.4, speed: 13 });
    rx.smoke({ at: p0.clone().setY(9.2), mode: 'cap', n: 64, life: 2.8, hot: RX.neon, cool: 0x2fa070, size: 3.3, r: 3, speed: 8.5, delay: 0.3 });
    rx.smoke({ at: p0.clone().setY(0.2), mode: 'skirt', n: 64, life: 2.6, hot: RX.violet, cool: 0x4a4a9a, size: 2.9, r: 3, speed: 16 });
    vf.particles({ at: p0.clone().setY(1.5), n: 520, speed: 24, life: 1.4, colors: [RX.amber, RX.neon], size: 0.17, gravity: 14, drag: 1.2 });
    vf.particles({ at: p0.clone().setY(1.5), n: 300, speed: 15, life: 1.8, colors: [RX.violet, RX.cyan], size: 0.15, gravity: 9, drag: 1.0, shape: 1 });
    vf.shards(p0.clone().setY(1), 40, 0x4a5a58, 16, 2.0, { kind: 'box', emissive: RX.neon, size: 1, up: 1.2 });
    g.fx.light(p0.clone().setY(3), 0xffffff, 44, 0.7, 32); g.fx.light(p0.clone().setY(6), RX.violet, 30, 1.1, 30);
    g.post.shockAt(p0.clone().setY(1), 1.4, 1.0, 0.8); g.post.impactFrame(0.09, RX.neon); s.grade(RX.violet, 0.12);
    s.sfx.boom(2.0); s.sfx.thunder(1.2); s.sfx.crack(); audio.explode(2);
    s.pose(c, P.cross);
    s.cam({
      pos: () => { const dt = Math.max(0, s.t - 4.85), yaw = yawF() + 1.25 - dt * 0.12, r = 25 + dt * 3; return new THREE.Vector3(O.x + Math.sin(yaw) * r, 6 + dt * 1.6, O.z + Math.cos(yaw) * r); },
      look: () => O.clone().setY(3.4 + Math.max(0, s.t - 4.85) * 0.8), fov: 54, blend: 0.18,
    });
  });

  // ---------------------------------------------------------------- 5.40 · hệ quả
  s.every(4.95, 6.2, 0.2, () => { const a = Math.random() * 6.28, r = 2.5 + Math.random() * 6; rx.arc(O.clone().setY(0.25), O.clone().add(V(Math.cos(a) * r, 0.25, Math.sin(a) * r)), { life: 0.17, w: 0.08, jag: 0.7, branches: 1, shift: Math.random(), seg: 10 }); });
  s.every(4.95, 6.3, 0.09, () => rx.splash(O.clone().add(V((Math.random() - 0.5) * 9, 9 + Math.random() * 3, (Math.random() - 0.5) * 9)), 3, 1.5, Math.random()));
  s.at(5.2, () => rx.formula(O.clone().setY(8.2), BIG_EQ, RX.acid, 1.6, { size: 1.15, rise: 0.35 }));
  s.at(5.65, () => rx.formula(O.clone().setY(6.2), 'Q.E.D.', 0xffffff, 1.2, { size: 2.0, rise: 0.3 }));
}

export const thachhoc: ArtDef = {
  id: 'thachhoc', name: 'LÒ PHẢN ỨNG Ω', vi: 'Định luật của thiên tài — pháo điện từ', style: 'tech',
  trigger: { kind: 'field', range: 10, radius: 10, time: 0.6 }, dmg: 100, dur: 6.6, col: [0x3fe0c0, 0xbfff60, 0x02140e],
  motif: { notes: [0, 4, 7, 12, 16, 19], base: 660, type: 'triangle' },
  script,
};

function rnd(a: number, b: number) { return a + Math.random() * (b - a); }
