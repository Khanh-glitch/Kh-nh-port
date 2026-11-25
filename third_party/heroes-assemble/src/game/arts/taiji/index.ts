import * as THREE from 'three';
import { P, type ArtScene } from '../director';
import { V, lerp, ease, easeIn, easeOut } from '../kit';
import { HelixTrail, amaterasuMat, bindTime, disposeTree } from '../../vfx/comboShaders';
import type { Player } from '../../player';
import {
  YANG, YANG_HOT, YIN, YIN_HOT, coreMat, discMat, eclipseMat, fireMat, groundMat, novaMat, runeRingMat,
} from './shaders';
import { MoonCore, RockField, mulberry32 } from './rocks';
import { BladeSet, OrbSet, Rasenshuriken, RodField, SusanooBow } from './weapons';

/**
 * LIÊN HỢP · THÁI CỰC LỤC ĐẠO  (Noruta × Saseke) — rebuilt from zero as a three-act ninja myth.
 *
 *   MỞ ĐẦU   Thái Cực Âm Dương Trận & Xiềng Xích Không Gian           0.0 –  5.0 s
 *   DIỄN BIẾN Lục Đạo · Địa Bộc Thiên Tinh (hố đen → Mặt Trăng Đá)     5.0 – 11.2 s
 *   CAO TRÀO Siêu Đại Ngọc Rasenshuriken × Mũi Tên Hắc Hỏa Indra       11.2 – 17.6 s
 *
 * Everything is a function of the scene clock (s.t / s.dt), so hit-stop and slow-motion stay coherent. Cosmetic
 * randomness comes from a seeded PRNG, never Math.random. Every object created here is owned by `State` and released
 * on natural end, K.O., restart or abort.
 */
export const TAIJI_DUR = 17.6;
export const TAIJI_ROOT = 'taiji-lucdao';
export const comboStats = { running: false, t: 0, phase: '', owned: 0, cleaned: true, runs: 0, rocks: 0, rods: 0, moonDone: 0, split: false, hits: 0 };

const T_RODS = 1.55, T_SEAL = 5.0, T_LAUNCH = 6.9, T_MOON = 10.2, T_RASEN = 11.2, T_FIRE = 13.7, T_HIT = 14.6, T_COLLAPSE = T_HIT + 1.35;
const R_D = 15;                       // radius of the Great Diagram
const MOON_R = 9, MOON_Y = 38;
const cl = THREE.MathUtils.clamp;
const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a), 0, 1);
const UP = V(0, 1, 0);

interface State {
  root: THREE.Group; owned: { dispose(): void }[]; light: boolean;
  n: Player; k: Player; Npos: THREE.Vector3; Kpos: THREE.Vector3; e1: THREE.Vector3; C: THREE.Vector3;
  ground: THREE.Mesh; groundM: THREE.ShaderMaterial; eclipse: THREE.Mesh; eclipseM: THREE.ShaderMaterial;
  yangFire: THREE.Mesh; yangM: THREE.ShaderMaterial; yinFire: THREE.Mesh; yinM: THREE.ShaderMaterial;
  rods: RodField; orbs: OrbSet; blades: BladeSet; rocks: RockField; moon: MoonCore;
  core: THREE.Mesh; coreM: THREE.ShaderMaterial; disc: THREE.Mesh; discM: THREE.ShaderMaterial;
  rings: THREE.Mesh[]; ringM: THREE.ShaderMaterial[];
  rasen: Rasenshuriken; bow: SusanooBow; helix: HelixTrail;
  nova: THREE.Mesh[]; novaM: THREE.ShaderMaterial[];
  moonPos: THREE.Vector3; moonAng: number; yv: number; rockHits: number; hitTicks: number; exploded: boolean; arrowFree: boolean; rasenFree: boolean;
  rasenHome: THREE.Vector3; aim: THREE.Vector3; seen: number; rndFx: () => number; fillPrev: number;
}

/** flame cards scattered over one half of the diagram (deterministic) */
function flameBed(rnd: () => number, n: number, C: THREE.Vector3, dir: THREE.Vector3, rMin: number, rMax: number, h: [number, number], w: [number, number]) {
  const pos: number[] = [], uv: number[] = [], seed: number[] = [], idx: number[] = []; let v = 0;
  const base = Math.atan2(dir.z, dir.x);
  for (let i = 0; i < n; i++) {
    const a = base + (rnd() - 0.5) * Math.PI * 0.92, r = rMin + Math.sqrt(rnd()) * (rMax - rMin), sd = rnd();
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, hh = h[0] + rnd() * (h[1] - h[0]), ww = w[0] + rnd() * (w[1] - w[0]), rot = rnd() * 3;
    for (let c = 0; c < 2; c++) {
      const ang = rot + c * Math.PI / 2, dx = Math.cos(ang) * ww * 0.5, dz = Math.sin(ang) * ww * 0.5;
      pos.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx + dx, hh, cz + dz, cx - dx, hh, cz - dz);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1); seed.push(sd, sd, sd, sd); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1)); g.setIndex(idx);
  void C; return g;
}

export function taijiScript(s: ArtScene) {
  const g = s.g, t = s.t, dt = s.dt;
  const O = s.origin, F = s.fwd, Rt = s.right;
  const at = (f: number, r: number, u = 0) => s.rel(f, r, u);

  // ================================================================== SET-UP (t = 0)
  s.at(0, () => {
    const cast = [s.c, ...s.mates];
    const n = cast.find(p => p.char === 'naruto') ?? s.c, k = cast.find(p => p.char === 'sasuke') ?? s.c;
    bindTime(g.fx.timeU);
    const light = !g.post.cinematic;
    const rnd = mulberry32(0x7a1c0d ^ 977);
    const root = new THREE.Group(); root.name = TAIJI_ROOT; g.scene.add(root);
    const owned: { dispose(): void }[] = [];
    const own = <T extends THREE.Object3D>(o: T) => { root.add(o); return o; };
    const C = O.clone().setY(0);
    const Npos = at(-3, -9.5).setY(0), Kpos = at(-3, 9.5).setY(0);
    const e1 = Npos.clone().sub(C).setY(0).normalize();
    // ground: Đại Đồ Hình
    const gm = groundMat(R_D, new THREE.Vector2(e1.x, e1.z));
    const gg = new THREE.PlaneGeometry(R_D * 3, R_D * 3); gg.rotateX(-Math.PI / 2);
    const ground = own(new THREE.Mesh(gg, gm)); ground.position.copy(C).setY(0.1); ground.renderOrder = 2; ground.frustumCulled = false;
    // eclipse sky
    const em = eclipseMat(); em.uniforms.uAx.value.copy(e1);
    const eclipse = own(new THREE.Mesh(new THREE.SphereGeometry(235, 32, 16), em)); eclipse.renderOrder = -1; eclipse.frustumCulled = false;
    // fire beds
    const yangM = fireMat(), yinM = amaterasuMat(); yangM.uniforms.uGrow.value = 0; yinM.uniforms.uGrow.value = 0;
    const nf = light ? 12 : 26;
    const yangFire = own(new THREE.Mesh(flameBed(rnd, nf, C, e1, 3.5, R_D * 0.95, [2.4, 5.4], [1.5, 2.6]), yangM)); yangFire.position.copy(C).setY(0.1);
    const yinFire = own(new THREE.Mesh(flameBed(rnd, nf, C, e1.clone().negate(), 3.5, R_D * 0.95, [2.6, 6.0], [1.6, 2.8]), yinM)); yinFire.position.copy(C).setY(0.1);
    for (const m of [yangFire, yinFire]) { m.renderOrder = 7; m.frustumCulled = false; m.visible = false; }
    // pieces
    const rods = new RodField(light ? 18 : 28, C, e1, 0x51, T_RODS, 0.05); own(rods.mesh);
    const orbs = new OrbSet(9); own(orbs.group);
    const blades = new BladeSet(light ? 4 : 6); own(blades.group);
    const moonAxis = e1.clone();
    const rocks = new RockField(light ? 130 : 240, 0x9e3779, C, R_D, MOON_R, e1, T_LAUNCH, 1.25); own(rocks.group);
    const moon = new MoonCore(MOON_R * 0.9, moonAxis); own(moon.group); moon.group.visible = false;
    // gravity core + accretion disc
    const coreM = coreMat(); const core = own(new THREE.Mesh(new THREE.IcosahedronGeometry(1, light ? 2 : 3), coreM)); core.visible = false; core.renderOrder = 9; core.frustumCulled = false;
    const discM = discMat(); const disc = own(new THREE.Mesh(new THREE.RingGeometry(0.9, 4.6, 96, 1), discM)); disc.visible = false; disc.renderOrder = 8; disc.frustumCulled = false;
    // Lục Đạo rune rings around the Moon
    const ringSpec: [number, number, number, number, number][] = [[12.2, 13.8, YANG, 72, 0.35], [15.4, 17.2, YIN, 88, -0.5], [19.0, 21.2, 0xffffff, 110, 0.8]];
    const ringM: THREE.ShaderMaterial[] = [], rings: THREE.Mesh[] = [];
    for (const [a, b, col, cells] of ringSpec) {
      const m = runeRingMat(col); m.uniforms.uIn.value = a; m.uniforms.uOut.value = b; m.uniforms.uCells.value = cells; ringM.push(m);
      const r = own(new THREE.Mesh(new THREE.RingGeometry(a, b, 128, 1), m)); r.visible = false; r.renderOrder = 8; r.frustumCulled = false; rings.push(r);
    }
    // weapons
    const rasen = new Rasenshuriken(light); own(rasen.group);
    const bow = new SusanooBow(); own(bow.group);
    const helix = new HelixTrail({ segments: light ? 70 : 120, radial: light ? 4 : 6, tube: 0.8 }); own(helix.mesh); helix.mesh.visible = false;
    // supernova
    const novaM = [novaMat(true), novaMat(false), novaMat(false)];
    const nova = novaM.map((m, i) => { const me = own(new THREE.Mesh(new THREE.IcosahedronGeometry(1, i === 0 ? (light ? 3 : 4) : 3), m)); me.visible = false; me.renderOrder = 9 + i; me.frustumCulled = false; m.uniforms.uAxis.value.copy(e1); return me; });
    owned.push(rods, orbs, blades, rocks, moon, rasen, bow);
    const st: State = {
      root, owned, light, n, k, Npos, Kpos, e1, C, ground, groundM: gm, eclipse, eclipseM: em, yangFire, yangM, yinFire, yinM, rods, orbs, blades, rocks, moon,
      core, coreM, disc, discM, rings, ringM, rasen, bow, helix, nova, novaM,
      moonPos: C.clone().setY(6.2), moonAng: 0, yv: 0, rockHits: 0, hitTicks: 0, exploded: false, arrowFree: false, rasenFree: false,
      rasenHome: Npos.clone().setY(7.2), aim: V(0, 1, 0), seen: 0, rndFx: mulberry32(0xbadc0de), fillPrev: 0,
    };
    s.vars.st = st;
    comboStats.running = true; comboStats.cleaned = false; comboStats.runs++; comboStats.split = false; comboStats.hits = 0;
    comboStats.owned = root.children.length;
    // ---- cleanup: natural end, KO, restart, abort ----
    s.onExit(() => {
      const x = s.vars.st as State | undefined; if (!x) return;
      for (const o of x.owned) { try { o.dispose(); } catch { /* already released */ } }
      x.root.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.geometry?.dispose(); for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat?.dispose(); }
      });
      disposeTree(x.root);
      for (const p of [x.n, x.k]) {
        p.setVisible(true); p.pos.y = Math.max(0, p.pos.y);
        const m = g.team?.allMembers().find(mm => mm.p === p);
        if (m && m.role === 'bench') p.setVisible(false);
      }
      s.v.setVisible(true);
      g.post.clearLienHop(); g.post.barsTarget = 0; g.post.setGrade(0xffffff, 0);
      s.vars.st = undefined; comboStats.running = false; comboStats.cleaned = true; comboStats.owned = 0; comboStats.phase = ''; comboStats.rocks = 0; comboStats.rods = 0;
    });
  });
  const x = s.vars.st as State | undefined;
  if (!x) return;
  const { n, k, C, e1, Npos, Kpos } = x;
  const prevT = s.prevT;
  comboStats.t = t; comboStats.phase = t < T_SEAL ? 'Mở đầu' : t < T_RASEN ? 'Diễn biến' : 'Cao trào';
  const M = x.moonPos, Hn = (u: number) => easeOut(cl(u, 0, 1));
  const mid = () => Npos.clone().add(Kpos).multiplyScalar(0.5);
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend = 0.12, roll?: () => number) => s.cam({ pos, look, fov, blend, roll });
  const P_ = (f: number, r: number, u: number) => C.clone().addScaledVector(F, f).addScaledVector(Rt, r).setY(u);
  const camPos = g.camera.position;
  const victimAt = (y: number) => { s.v.pos.set(O.x, y, O.z); };

  // ================================================================== MỞ ĐẦU — Thái Cực Âm Dương Trận
  s.at(0, () => {
    for (const p of [n, k]) if (!p.root.visible) s.show(p, true, false);
    s.place(n, Npos, C); s.place(k, Kpos, C); s.face(n, C); s.face(k, C);
    s.pose(s.v, P.hurt); s.pose(n, P.charge, true); s.pose(k, P.cross, true);
    g.post.barsTarget = 1; s.grade(0x3a2858, 0.28); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.45);
    x.ground.visible = true;
    s.sfx.rumble(2.6, 0.5); s.sfx.drum(4, 0.22, 66); s.sfx.motif([0, 7, 12, 19, 12, 7], 110, 'triangle', 0.14, 0.09);
    cam(() => P_(-23 + 4 * seg(s.t, 0, 1.4), -2, 2.3), () => C.clone().setY(3.4), 52, 0.05);
  });
  // Great Diagram unfolds from the centre in a white-hot wipe
  s.at(0.2, () => {
    s.sfx.boom(1.8); s.sfx.shimmer(1.6, 1200); s.flash(0.55); s.shake(0.8);
    s.vfx.shock(C.clone().setY(0.15), R_D * 1.35, 0xffffff, 1.3, { ground: true, r0: 0.5 });
    s.vfx.shock(C.clone().setY(0.2), R_D * 1.25, YANG, 1.5, { ground: true, delay: 0.1 });
    s.vfx.shock(C.clone().setY(0.2), R_D * 1.15, YIN, 1.7, { ground: true, delay: 0.2 });
    g.post.shockAt(C.clone().setY(0.3), 0.8, 1.2, 0.8);
  });
  s.at(0.5, () => {
    s.vfx.glyph(C.clone().setY(0.2), R_D * 1.28, YANG_HOT, 'moon', 5.0, { spin: 0.07 });
    s.sfx.chord([0, 7, 12, 19], 98, 3.2, 'sawtooth', 0.05);
    x.orbs.orbs.forEach(o => { o.visible = true; });
    s.say('Dương độn · Âm độn — hợp!');
  });
  s.at(0.95, () => {                                     // Noruta's Dương flames / Saseke's Amaterasu bed ignite
    x.yangFire.visible = x.yinFire.visible = true;
    s.vfx.particles({ at: Npos.clone().setY(0.4), n: 160, spread: 'up', speed: 9, life: 1.3, colors: [YANG_HOT, YANG], size: 0.28, gravity: -2 });
    s.vfx.particles({ at: Kpos.clone().setY(0.4), n: 160, spread: 'up', speed: 9, life: 1.3, colors: [YIN_HOT, YIN], size: 0.28, gravity: -2 });
    s.sfx.fire(1.6); s.sfx.zap(6);
  });
  s.every(1.0, 5.6, 0.16, i => {                        // Rinnegan lightning crawls along the Âm half
    const a = x.rndFx() * 6.283, r = 3 + x.rndFx() * (R_D - 4);
    const base = C.clone().addScaledVector(e1, -r * 0.7).add(V(Math.cos(a) * r * 0.5, 0.2, Math.sin(a) * r * 0.5));
    if (i % 2 === 0) g.fx.bolt(Kpos.clone().setY(2.6), base, 0xc9a6ff, 0.16, 0.7, 0.07, false);
    else g.fx.bolt(base, base.clone().add(V((x.rndFx() - 0.5) * 7, 0.2, (x.rndFx() - 0.5) * 7)), YIN_HOT, 0.14, 0.6, 0.06, false);
  });
  s.at(1.25, () => {                                     // Saseke blinks away (Amenotejikara) and re-enters
    s.afterimage(k, YIN, 0.5); s.vfx.shock(Kpos.clone().setY(1.2), 4, YIN_HOT, 0.4); s.sfx.whoosh(0.3, 3000, 0.25);
    k.setVisible(false);
  });
  s.at(1.5, () => {
    k.setVisible(true); s.show(k, true, false); s.place(k, Kpos, C); s.face(k, C); s.pose(k, P.castOne, true);
    s.vfx.shock(Kpos.clone().setY(1.2), 5, YIN_HOT, 0.45); s.sfx.zap(5);
    s.pose(n, P.cast, true);
    cam(() => P_(-4, 15, 2.0), () => C.clone().setY(1.9), 54, 0.1);
  });
  // crane up over the board while the Chakra Rods fly
  s.at(1.3, () => cam(() => {
    const u = ease(seg(s.t, 1.3, 3.0)), a = Math.atan2(F.x, F.z) + Math.PI + 0.9 - u * 0.5;
    return C.clone().add(V(Math.sin(a) * 27, lerp(3.2, 21, u), Math.cos(a) * 27));
  }, () => C.clone().setY(1.6), 56, 0.12));
  // ---- Hắc Trượng Lục Đạo
  for (const { i } of x.rods.landed(t, prevT)) {
    const r = x.rods.rods[i]; s.hit(0.005, { sfx: 'light', power: 0.35, stop: 0, at: r.to });
    g.fx.sparks(r.to, 3, i % 2 ? YIN_HOT : YANG_HOT, 5);
    if (i % 3 === 0) { s.shake(0.2); s.sfx.crack(); }
    if (i % 4 === 0) s.pose(s.v, i % 8 === 0 ? P.hurt : P.bound);
    comboStats.hits++;
  }
  s.at(T_RODS, () => { s.sfx.riser(1.3, 220, 1800, 'square', 0.08); s.sfx.whoosh(0.8, 3200, 0.25); });
  s.span(1.5, 3.4, u => { victimAt(lerp(0, 1.15, ease(Math.min(1, u * 1.6))) + Math.sin(s.t * 28) * 0.03 * (1 - u)); });
  // ---- Kusanagi: six blades fan around Saseke, then pin the victim's shadow to the heart of the diagram
  s.at(2.35, () => {
    x.blades.blades.forEach(b => { b.visible = true; });
    s.sfx.zap(8); s.sfx.shimmer(1.2, 2600); s.pose(k, P.cast);
    cam(() => P_(-2, -14, 3.2), () => lerp3(Kpos.clone().setY(2.6), C.clone().setY(1.6), 0.45), 52, 0.1);
  });
  s.every(2.35, 3.1, 0.1, () => g.fx.bolt(Kpos.clone().setY(2.8), Kpos.clone().add(V((x.rndFx() - 0.5) * 7, 0.5 + x.rndFx() * 4, (x.rndFx() - 0.5) * 7)), 0xd8c8ff, 0.14, 0.6, 0.07, false));
  const bladeFly = (i: number) => 3.05 + i * 0.1;
  x.blades.blades.forEach((b, i) => {
    const nB = x.blades.blades.length, tf = bladeFly(i), fl = 0.2;
    const hov = () => {
      const a = (i / nB) * Math.PI - Math.PI / 2 + Math.sin(s.t * 2 + i) * 0.04, f = e1.clone().negate();
      return Kpos.clone().addScaledVector(Rt, Math.sin(a) * 3.2).addScaledVector(f, 0.0 + Math.cos(a) * 1.8).setY(3.5 + Math.sin(a) * 0.6 + Math.sin(s.t * 3 + i) * 0.1);
    };
    const hit = C.clone().add(V(Math.cos(i * 1.05 + 0.4) * 1.5, 0.3 + (i % 3) * 0.6, Math.sin(i * 1.05 + 0.4) * 1.5));
    if (t >= 2.35 && t < tf + fl + 0.001) {
      const u = seg(t, tf, tf + fl), p = hov().lerp(hit, easeIn(u));
      const dir = (u > 0 ? hit.clone().sub(p) : C.clone().add(V(0, 1.5, 0)).sub(p)); if (dir.lengthSq() < 1e-4) dir.set(0, -1, 0); dir.normalize();
      b.position.copy(p); b.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
    }
    if (prevT < tf + fl && t >= tf + fl) {
      b.position.copy(hit); b.quaternion.setFromUnitVectors(V(0, 0, 1), hit.clone().sub(hov()).normalize());
      s.hit(0.012, { sfx: 'heavy', power: 0.6, stop: 0.02 }); s.shake(0.4); s.sfx.slash(0.9 + i * 0.05); g.fx.sparks(hit, 6, 0xd8c8ff, 7);
      s.vfx.shock(hit.clone().setY(0.15), 2.4, YIN_HOT, 0.3, { ground: true }); g.fx.bolt(hit, hit.clone().add(V(0, 5, 0)), 0xe0c8ff, 0.2, 0.6, 0.08, false);
      comboStats.hits++;
    }
    if (t >= tf + fl) {
      b.position.copy(hit); b.position.y += Math.sin(t * 60 + i) * 0.05 * Math.max(0, 1 - (t - tf - fl) * 2);
      if (t >= 6.0) {                                    // Địa Bộc: the blades are ripped out of the ground into the core
        const u = easeIn(seg(t, 6.0 + i * 0.04, 6.9 + i * 0.04));
        b.position.lerp(V(C.x, 6.2, C.z), u); b.scale.setScalar(Math.max(0.0001, 1 - u)); if (u >= 1) b.visible = false;
      }
    }
  });
  s.at(3.0, () => cam(() => P_(-5, 14, 2.6), () => C.clone().setY(1.5), 58, 0.1));
  s.at(3.65, () => {                                     // the Diagram is complete: top-down reveal
    s.stop(0.08); s.flash(0.6); s.sfx.boom(1.4); s.sfx.bell(330, 2.4); s.pose(s.v, P.bound, true);
    s.vfx.shock(C.clone().setY(0.2), R_D * 1.3, 0xffffff, 0.8, { ground: true });
    g.post.shockAt(C.clone().setY(0.5), 0.9, 1.3, 0.7);
    s.pose(n, P.castOne); s.pose(k, P.castOne);
    cam(() => C.clone().addScaledVector(F, -9).setY(36 - 6 * seg(s.t, 3.65, 5.0)), () => C.clone().setY(0.5), 64, 0.25, () => Math.sin(s.t * 1.2) * 0.04);
  });
  // 9 Hắc Cầu Đạo Ngọc: halo behind Noruta → cage around the victim
  const orbPos = (i: number) => {
    const halo = () => { const a = s.t * 1.8 + i * 0.698; return Npos.clone().addScaledVector(e1, 1.6).add(V(0, 3.0, 0)).addScaledVector(Rt, Math.cos(a) * 2.5).add(V(0, Math.sin(a) * 2.5, 0)); };
    const cage = () => { const a = s.t * 3.0 + i * 0.698, r = 3.3 - 0.4 * Math.sin(s.t * 2 + i); return C.clone().add(V(Math.cos(a) * r, 1.2 + (i % 3) * 0.9 + Math.sin(s.t * 3 + i) * 0.2, Math.sin(a) * r)); };
    const u = ease(seg(s.t, 3.5, 4.3));
    return halo().lerp(cage(), u);
  };
  if (t >= 0.5 && t < T_SEAL + 1.2) {
    x.orbs.orbs.forEach((o, i) => {
      let p = orbPos(i);
      if (t >= T_SEAL) {                                   // dive into the gravity core
        const u = ease(seg(t, T_SEAL, T_SEAL + 1.1)), a = t * 5 + i * 0.7;
        p = p.lerp(M.clone().add(V(Math.cos(a), Math.sin(a * 1.3) * 0.6, Math.sin(a)).multiplyScalar(2.4 * (1 - u))), u);
      }
      o.position.copy(p); o.scale.setScalar(Math.max(0.01, ease(seg(t, 0.5 + i * 0.05, 0.9 + i * 0.05)) * (t >= T_SEAL + 0.9 ? 0.01 : 1)));
    });
    if (t >= 0.5 && prevT < 0.5) g.fx.light(Npos.clone().setY(3), YANG, 5, 1.0, 12);
  } else x.orbs.orbs.forEach(o => { o.visible = false; });
  // fire beds
  x.yangM.uniforms.uGrow.value = easeOut(seg(t, 0.95, 2.4)); x.yinM.uniforms.uGrow.value = easeOut(seg(t, 0.95, 2.4));
  x.yangM.uniforms.uFade.value = x.yinM.uniforms.uFade.value = 1 - seg(t, 6.3, 7.2);
  if (t > 7.2) x.yangFire.visible = x.yinFire.visible = false;
  // victim taunts / actors
  s.span(3.65, 5.0, () => { const f = Math.floor(s.t * 8) % 4; s.pose(n, [P.cross, P.castOne, P.cast, P.guard][f]); s.pose(k, [P.castOne, P.cross, P.guard, P.cast][f]); });

  // ================================================================== DIỄN BIẾN — Lục Đạo · Địa Bộc Thiên Tinh
  s.at(T_SEAL, () => {
    s.stop(0.1); s.flash(0.8); s.shake(1.0); s.sfx.boom(2.2); s.sfx.gong(78); s.sfx.riser(1.4, 70, 900, 'sine', 0.2);
    s.grade(0x20103a, 0.4); x.core.visible = true; x.disc.visible = true;
    // Sun / Moon seal glyphs above each hand-sign
    s.vfx.glyph(Npos.clone().setY(0.2), 3.4, YANG_HOT, 'flame', 2.2, { spin: 0.6 });
    s.vfx.glyph(Kpos.clone().setY(0.2), 3.4, YIN_HOT, 'moon', 2.2, { spin: -0.6 });
    s.vfx.glyph(Npos.clone().setY(3.4), 1.8, YANG_HOT, 'star', 1.6, { vertical: true, face: e1.clone().negate(), spin: 0.9 });
    s.vfx.glyph(Kpos.clone().setY(3.4), 1.8, YIN_HOT, 'moon', 1.6, { vertical: true, face: e1, spin: -0.9 });
    s.say('Lục Đạo — Địa Bộc Thiên Tinh!');
    cam(() => at(-12, 0, 2.2 + 2.5 * seg(s.t, T_SEAL, T_SEAL + 1)), () => mid().setY(4.5), 54, 0.14);
  });
  s.span(T_SEAL, T_LAUNCH, () => {
    const f = Math.floor(s.t * 11) % 3; s.pose(n, [P.castOne, P.cast, P.cross][f]); s.pose(k, [P.cast, P.cross, P.castOne][f]);
  });
  s.at(5.9, () => {
    s.sfx.rumble(2.5, 0.6); s.sfx.zap(10); g.fx.light(M.clone(), 0xc9a6ff, 8, 1.2, 25);
    cam(() => at(-19, 0, 1.2), () => M.clone(), 58, 0.1);
  });
  s.at(6.0, () => { s.sfx.whoosh(1, 600, 0.4); });
  s.every(5.2, T_LAUNCH, 0.07, i => { g.fx.bolt(M.clone().add(V((x.rndFx() - 0.5) * 4, (x.rndFx() - 0.5) * 3, (x.rndFx() - 0.5) * 4)), (i % 2 ? Kpos : Npos).clone().setY(2.8), i % 2 ? YIN_HOT : YANG_HOT, 0.14, 0.6, 0.08, false); });
  // the core launches skywards, taking the ground with it
  s.at(T_LAUNCH, () => {
    s.stop(0.14); s.flash(0.9); s.shake(1.3); s.sfx.boom(3); s.sfx.thunder(1.4); s.sfx.whoosh(1.2, 500, 0.5); s.sfx.rumble(3.5, 0.7);
    s.vfx.shock(C.clone().setY(0.2), R_D * 1.6, 0xffffff, 0.9, { ground: true }); s.vfx.shock(C.clone().setY(0.25), R_D * 1.4, YANG, 1.2, { ground: true, delay: 0.1 }); s.vfx.shock(C.clone().setY(0.3), R_D * 1.2, YIN, 1.4, { ground: true, delay: 0.2 });
    g.post.shockAt(C.clone().setY(1), 1.2, 1.2, 1.0); g.post.punch(1, 0.8, M.clone(), g.camera);
    g.world.deform(C.x, C.z, R_D * 0.8, 2.6, 4.5, 'dent'); g.world.deform(C.x, C.z, R_D * 1.6, 0.8, 3.5, 'ring'); g.world.blast(C.clone().setY(1), R_D * 1.4, 18);
    s.vfx.particles({ at: C.clone().setY(0.6), n: 500, spread: 'disc', speed: 30, life: 1.6, colors: [0xfff0b0, YANG], size: 0.32, gravity: 3 });
    s.vfx.particles({ at: C.clone().setY(0.6), n: 500, spread: 'up', speed: 38, life: 2.0, colors: [YIN_HOT, YIN], size: 0.32, gravity: 2, swirl: 1.2 });
    cam(() => at(-20 - 6 * seg(s.t, T_LAUNCH, T_LAUNCH + 2), 3, 1.0 + 3 * seg(s.t, T_LAUNCH, T_LAUNCH + 2)), () => M.clone().lerp(C.clone().setY(2), 0.15), 66, 0.1);
  });
  s.at(7.7, () => cam(() => P_(-4, 14.5, 0.9), () => C.clone().add(V(0, 10 + 5 * seg(s.t, 7.7, 9), 0)), 72, 0.1, () => Math.sin(s.t * 3) * 0.03));
  s.at(9.0, () => cam(() => {
    const a = Math.atan2(F.x, F.z) + Math.PI + 0.35 - seg(s.t, 9, 11.2) * 0.5, d = 36 - 4 * seg(s.t, 9, 11.2);
    return C.clone().add(V(Math.sin(a) * d, 5 + seg(s.t, 9, 11.2) * 2, Math.cos(a) * d));
  }, () => M.clone().setY(M.y - 1), 60, 0.35));
  s.every(T_LAUNCH, 9.4, 0.12, i => { s.shake(0.35 + (i % 3) * 0.05); });
  // moon trajectory + coupling state
  const coreY = t < T_LAUNCH ? 6.2 + Math.sin(t * 6) * 0.05 * seg(t, 5.6, T_LAUNCH) : lerp(6.2, MOON_Y, ease(seg(t, T_LAUNCH, 8.9))) + (t > 9.4 ? Math.sin((t - 9.4) * 0.7) * 0.35 : 0);
  M.set(C.x, coreY, C.z);
  x.moonAng = Math.max(0, t - 8.6) * (t < T_MOON ? 0.55 : 0.28);
  // victim rises with the vortex, then disappears inside the Moon
  if (t >= 3.4 && t < T_HIT) {
    if (t < 7.2) { /* pinned by the rods — handled above */ if (t > 3.4) victimAt(1.15 + Math.sin(t * 30) * 0.02 * seg(t, 5.8, 7.2) * 4); }
    else { x.yv = lerp(1.15, MOON_Y, ease(seg(t, 7.2, 9.6))); victimAt(x.yv); s.v.root.rotation.y += dt * 6; }
    if (t > 9.8 && prevT <= 9.8) { s.v.setVisible(false); }
  }
  // gravity core visuals
  if (x.core.visible) {
    const grow = easeOut(seg(t, T_SEAL + 0.7, 6.6)), rad = (t < T_LAUNCH ? 0.3 + 1.7 * grow : 2.0) * (t > 9.8 ? 1 - seg(t, 9.8, 10.2) : 1);
    x.core.position.copy(M); x.core.scale.setScalar(Math.max(0.01, rad)); x.coreM.uniforms.uHot.value = 0.4 + 0.5 * Math.sin(t * 9);
    x.disc.position.copy(M); x.disc.scale.setScalar(Math.max(0.01, rad * 1.0)); x.disc.rotation.set(1.1 + Math.sin(t * 0.8) * 0.18, 0, t * 0.6);
    x.discM.uniforms.uA.value = (1 - seg(t, 9.2, 10.0)) * easeOut(seg(t, T_SEAL + 0.8, 6.0));
    if (t > 10.2) { x.core.visible = false; x.disc.visible = false; }
    const lens = (1 - seg(t, 9.2, 10.2)) * easeOut(seg(t, T_SEAL + 0.6, 6.8));
    g.post.setSingularity(lens > 0.01 ? M.clone() : null, 3.5 + rad * 1.5, 0.2 + 0.5 * lens);
    if (lens <= 0.01 && !x.exploded && t > 10.3) g.post.setSingularity(null);
  }
  // ground tear + eclipse
  x.groundM.uniforms.uReveal.value = easeOut(seg(t, 0.15, 1.7));
  x.groundM.uniforms.uSpin.value = (1 - ease(seg(t, 0.15, 2.4))) * -1.1 + ease(seg(t, T_LAUNCH, 9.5)) * 0.8;
  x.groundM.uniforms.uTear.value = easeOut(seg(t, 6.6, 8.7));
  x.groundM.uniforms.uHeat.value = 0.5 + 0.5 * Math.sin(t * 4);
  const ecl = ease(seg(t, 7.0, 9.4)) * (1 - 0.85 * ease(seg(t, T_HIT, T_HIT + 0.5))) * (1 - ease(seg(t, T_COLLAPSE + 1.0, T_COLLAPSE + 2.2)));
  x.eclipseM.uniforms.uA.value = ecl;
  x.eclipseM.uniforms.uSun.value.copy(M).sub(camPos).normalize();
  x.eclipseM.uniforms.uPulse.value = Math.max(0, Math.sin(t * 2.4)) * 0.4 + (t > T_FIRE ? 0.6 * seg(t, T_FIRE, T_HIT) : 0);
  x.eclipse.position.set(0, 0, 0);
  if (ecl > 0.01) { g.darkA = Math.max(g.darkA, 0.46 * ecl); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.4 * ecl); }
  if (t >= 6.6 && prevT < 6.6) { s.sfx.crack(); s.sfx.rumble(2, 0.5); }
  // rocks: physics step
  {
    const pull = ease(seg(t, T_LAUNCH, 9.2)), swirl = ease(seg(t, T_LAUNCH, 7.6)) * (1 - ease(seg(t, 9.2, 10.2))), slotW = x.exploded ? 0 : ease(seg(t, 8.6, 10.0));
    if (dt > 0) x.rocks.step({
      t, dt, moon: M, moonAng: x.moonAng, pull, swirl, slotW,
      victim: t < 9.6 && !x.exploded ? V(O.x, x.yv || 1.15, O.z) : null, victimR: 1.9,
    });
    x.rocks.mat.uniforms.uCore.value.copy(M);
    x.rocks.mat.uniforms.uCoreGlow.value = ease(seg(t, 8.8, 10.4));
    x.rocks.mat.uniforms.uGlow.value = 0.35 + 0.65 * ease(seg(t, T_LAUNCH, 9));
    x.rocks.mat.uniforms.uMoonR.value = MOON_R;
    comboStats.rocks = x.rocks.n; comboStats.moonDone = x.rocks.completion(M, x.moonAng);
    const dh = x.rocks.hits - x.rockHits;
    if (dh > 0 && x.hitTicks < 18 && t < T_MOON + 0.2) {
      x.hitTicks += dh; x.rockHits = x.rocks.hits;
      s.sfx.stone(); g.fx.sparks(V(O.x, x.yv || 1.2, O.z), 5, 0xd9c3a0, 6); comboStats.hits++;
    } else x.rockHits = x.rocks.hits;
  }
  // Combat uses the confirmed score, never cosmetic rock count/quality or
  // render-side collision samples. Keep every rock impact's visual/audio above.
  s.every(T_LAUNCH + .3, T_MOON, (T_MOON - T_LAUNCH - .3) / 18,
    () => s.hit(.0045, { sfx: 'light', power: .4, stop: 0 }));
  // Moon core (solid heart), rune rings
  {
    const solid = ease(seg(t, 9.3, 10.1));
    x.moon.group.visible = solid > 0.01 || x.exploded;
    const off = x.exploded ? Math.min(14, (t - T_HIT) * 5.2) : 0;
    const fade = x.exploded ? 1 - ease(seg(t, T_HIT + 1.2, T_HIT + 2.2)) : 1;
    const sc = solid * (x.exploded ? 1 : 1);
    x.moon.update(M, off, 0.35 + 0.65 * ease(seg(t, 9.6, 10.6)), x.exploded ? 1 - seg(t, T_HIT + 0.1, T_HIT + 1.1) : 0, x.exploded ? 1 : 0, fade, Math.max(0.01, sc));
    if (fade <= 0.01) x.moon.group.visible = false;
    x.rings.forEach((r, i) => {
      const appear = ease(seg(t, 9.5 + i * 0.25, 10.5 + i * 0.25)), gone = x.exploded ? seg(t, T_HIT, T_HIT + 0.9) : 0;
      r.visible = appear > 0.01 && gone < 1; r.position.copy(M);
      r.rotation.set(1.2 + i * 0.5 + Math.sin(t * 0.5 + i) * 0.12, i * 1.2, (i % 2 ? -1 : 1) * (t - 9.5) * (0.5 + i * 0.25) + i);
      r.scale.setScalar((0.6 + 0.4 * appear) * (1 + gone * 1.8));
      x.ringM[i].uniforms.uA.value = appear * (1 - gone) * (0.8 + 0.2 * Math.sin(t * 3 + i));
    });
  }
  // Rods are ripped out of the ground by the pull
  x.rods.update(t, 6.0, M.clone().setY(Math.max(6.2, Math.min(M.y, 14))), 1);
  comboStats.rods = x.rods.landedCount;
  // moon completion beat
  s.at(T_MOON, () => {
    s.stop(0.12); s.flash(0.7); s.shake(1.1); s.sfx.boom(2.6); s.sfx.gong(70); s.sfx.bell(220, 3);
    s.hit(0.06, { sfx: 'huge', power: 1.3 });
    s.vfx.shock(M.clone(), MOON_R * 3.2, 0xffffff, 1.0, { flat: false }); s.vfx.shock(M.clone(), MOON_R * 2.6, YANG, 1.2, { delay: 0.1 }); s.vfx.shock(M.clone(), MOON_R * 2.2, YIN, 1.3, { delay: 0.2 });
    g.post.shockAt(M.clone(), 1.0, 1.1, 0.9); g.fx.light(M.clone(), 0xffe0b0, 12, 1.2, 70);
    s.grade(0x14082a, 0.45);
    cam(() => P_(-30, -9 + 5 * seg(s.t, T_MOON, T_RASEN), 1.4 + 3.5 * seg(s.t, T_MOON, T_RASEN)), () => M.clone().setY(M.y - 2), 56, 0.2);
  });
  s.span(T_MOON + 0.2, T_RASEN, () => { /* tĩnh lặng: the arena holds its breath */ g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.25); });
  s.at(T_MOON + 0.3, () => s.slow(0.5, 0.7));
  s.at(10.4, () => {
    for (const p of [n, k]) { s.pose(p, P.stand); }
    // dust drifts back down on the broken arena: very slow, very quiet
    s.vfx.particles({ at: C.clone().setY(12), n: 140, spread: 'disc', speed: 5, life: 2.4, colors: [0x6b5a48, 0x9a8a7a], size: 0.2, gravity: 2.5 });
  });

  // ================================================================== CAO TRÀO
  // --- Noruta calls the Siêu Đại Ngọc Rasenshuriken
  s.at(T_RASEN, () => {
    x.rasen.group.visible = true;
    s.pose(n, P.cast, true); s.say('Siêu Đại Ngọc… Rasenshuriken!');
    s.sfx.riser(2.2, 90, 2400, 'sawtooth', 0.14); s.sfx.whoosh(1.4, 900, 0.5); s.sfx.drum(3, 0.3, 58); s.grade(0x4a2208, 0.38);
    s.vfx.shock(Npos.clone().setY(0.2), 12, YANG, 1.0, { ground: true });
    s.vfx.glyph(Npos.clone().setY(0.2), 4.2, YANG_HOT, 'flame', 2.6, { spin: -1.2 });
    cam(() => Npos.clone().addScaledVector(F, 14).addScaledVector(Rt, -4).setY(2.2), () => x.rasenHome.clone().setY(x.rasenHome.y - 0.2), 56, 0.1);
  });
  s.every(T_RASEN, T_FIRE, 0.05, i => {
    s.vfx.particles({ at: x.rasenHome.clone(), n: 36, spread: 'implode', radius: 9 - 4 * seg(s.t, T_RASEN, T_FIRE), life: 0.7, colors: [YANG_HOT, YANG], size: 0.22 });
    if (i % 3 === 0) g.fx.bolt(x.rasenHome.clone().add(V((x.rndFx() - 0.5) * 11, (x.rndFx() - 0.5) * 7, (x.rndFx() - 0.5) * 11)), x.rasenHome.clone(), 0xffd36a, 0.12, 0.5, 0.07, false);
    s.shake(0.12 + 0.2 * seg(s.t, T_RASEN, T_FIRE));
  });
  // --- Saseke: Susanoo's crystal arm and great bow
  s.at(11.85, () => {
    x.bow.group.visible = true; s.pose(k, P.guard, true); s.say('Susanoo — Cung Indra.');
    s.sfx.chord([0, 3, 7, 12], 110, 2.4, 'sawtooth', 0.06); s.sfx.ice(); s.sfx.zap(8); s.grade(0x28106a, 0.4);
    s.vfx.shock(Kpos.clone().setY(0.2), 12, YIN, 1.1, { ground: true });
    s.vfx.glyph(Kpos.clone().setY(0.2), 5.2, YIN_HOT, 'moon', 2.6, { spin: 1.0 });
    s.vfx.particles({ at: Kpos.clone().setY(0.5), n: 280, spread: 'up', speed: 14, life: 1.4, colors: [YIN_HOT, YIN], size: 0.3, gravity: -1 });
    cam(() => Kpos.clone().addScaledVector(F, 10).addScaledVector(Rt, 4).setY(2.0), () => Kpos.clone().setY(6.4 + 0.8 * seg(s.t, 11.85, 13.2)), 60, 0.14);
  });
  s.every(11.85, T_FIRE, 0.09, i => {
    const a = x.bow.tipUp.clone().lerp(x.bow.tipDn, x.rndFx());
    g.fx.bolt(a, a.clone().add(V((x.rndFx() - 0.5) * 6, (x.rndFx() - 0.2) * 6, (x.rndFx() - 0.5) * 6)), i % 2 ? YIN_HOT : 0xffffff, 0.14, 0.6, 0.08, false);
  });
  s.at(13.15, () => {
    s.sfx.riser(0.6, 400, 3200, 'square', 0.1); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.7); s.sfx.shimmer(0.8, 3000);
    s.pose(n, P.throwBack); s.pose(k, P.point);
    cam(() => x.bow.nock.clone().addScaledVector(x.aim, -3.4).addScaledVector(Rt, 2.4).add(V(0, 0.8, 0)), () => x.bow.nock.clone().addScaledVector(x.aim, 3.2), 48, 0.1);
  });
  s.at(13.45, () => cam(() => P_(-30, 0, 3.5), () => C.clone().setY(18), 62, 0.12));
  // aim: from the bow to the Moon (updates each frame)
  {
    const bowBase = Kpos.clone(), grip = bowBase.clone().setY(bowBase.y + 5.6);
    x.aim.copy(M).sub(grip).normalize();
    const build = ease(seg(t, 11.85, 13.2)), draw = ease(seg(t, 12.55, 13.6)) * (t < T_FIRE ? 1 : Math.max(0, 1 - (t - T_FIRE) * 14));
    const fire = ease(seg(t, 12.9, 13.6));
    const bowFade = t < T_HIT ? 1 : 1 - seg(t, T_HIT, T_HIT + 0.5);
    if (t >= 11.85 && x.bow.group.visible) {
      x.bow.update(bowBase, x.aim, build, draw, bowFade, fire);
      if (!x.arrowFree) x.bow.nockArrow(x.aim);
      if (t >= T_HIT) x.bow.arrow.visible = false;
      if (bowFade <= 0.001) x.bow.group.visible = false;
    }
  }
  // Rasenshuriken scale / spin
  if (x.rasen.group.visible) {
    const grow = easeOut(seg(t, T_RASEN, T_FIRE - 0.15)), fade = t < T_HIT ? 1 : 1 - seg(t, T_HIT, T_HIT + 0.35);
    if (!x.rasenFree) x.rasen.group.position.copy(x.rasenHome).add(V(0, Math.sin(t * 3) * 0.15, 0));
    x.rasen.update(grow * 1.5 + 0.0001, t, 26 + 20 * grow, camPos, fade);
    if (fade <= 0.001) x.rasen.group.visible = false;
  }
  // --- RELEASE : the double-helix flight
  s.at(T_FIRE, () => {
    const a = x.rasenHome.clone(), b = x.bow.nock.clone(), m0 = a.clone().add(b).multiplyScalar(0.5);
    x.helix.setPath(m0, m0.clone().lerp(M, 0.45).add(Rt.clone().multiplyScalar(4)), M.clone());
    const U = x.helix.mat.uniforms; U.uR0.value = Math.max(6, a.distanceTo(b) * 0.55); U.uR1.value = 2.0; U.uTurns.value = 3.2; U.uTail.value = 0.42;
    x.helix.mesh.visible = true; x.arrowFree = x.rasenFree = true;
    s.pose(n, P.throwFwd, true); s.pose(k, P.stand, true);
    s.flash(0.9); s.shake(1.4); s.stop(0.06); s.sfx.beam(1.2, 130); s.sfx.thunder(1.3); s.sfx.whoosh(0.9, 2600, 0.7); s.sfx.zap(10);
    g.post.shockAt(m0, 1.0, 1.4, 0.7); g.post.punch(1, 0.8, m0, g.camera);
    s.vfx.shock(Npos.clone().setY(0.3), 14, YANG_HOT, 0.6, { ground: true }); s.vfx.shock(Kpos.clone().setY(0.3), 14, YIN_HOT, 0.6, { ground: true });
    g.fx.light(a, YANG, 9, 0.5, 40); g.fx.light(b, YIN, 9, 0.5, 40);
    s.vfx.beam(a, M.clone(), 0.25, YANG_HOT, YANG, 0.25, { style: 'fire', grow: 0.05 }); s.vfx.beam(b, M.clone(), 0.25, YIN_HOT, YIN, 0.25, { style: 'void', grow: 0.05 });
  });
  s.span(T_FIRE, T_HIT, u => {
    const e = ease(u) * 0.35 + u * 0.65, U = x.helix.mat.uniforms;
    U.uHead.value = e; U.uPhase.value = (t - T_FIRE) * 12; U.uTail.value = lerp(0.35, 0.62, e); U.uFade.value = 1;
    const own0 = x.rasenHome, own1 = x.bow.nock;
    const pr = x.helix.at(e, 0), pa = x.helix.at(e, 1), pa2 = x.helix.at(Math.min(1, e + 0.02), 1);
    const w = ease(seg(u, 0, 0.18));
    x.rasen.group.position.copy(own0).lerp(pr, w);
    const pos = own1.clone().lerp(pa, w), dir = pa2.clone().sub(pa).normalize();
    x.bow.arrow.position.copy(pos).addScaledVector(dir, -5.6); x.bow.arrow.quaternion.setFromUnitVectors(V(0, 0, 1), dir.lerp(x.aim, 1 - w).normalize());
    if (x.rndFx() < 0.9) g.fx.bolt(pa, pa.clone().add(V((x.rndFx() - 0.5) * 7, (x.rndFx() - 0.5) * 7, (x.rndFx() - 0.5) * 7)), YIN_HOT, 0.12, 0.5, 0.1, false);
    if (x.rndFx() < 0.7) g.fx.bolt(pr, pr.clone().add(V((x.rndFx() - 0.5) * 6, (x.rndFx() - 0.5) * 6, (x.rndFx() - 0.5) * 6)), YANG_HOT, 0.12, 0.5, 0.1, false);
    g.fx.light(pr, YANG, 6, 0.1, 30); g.fx.light(pa, YIN, 6, 0.1, 30);
    // Kusanagi / Susanoo ribbons feed the trail
    x.eclipseM.uniforms.uPulse.value = 0.4 + 0.8 * u;
  });
  s.at(T_FIRE + 0.05, () => cam(() => {
    const e = (x.helix.mat.uniforms.uHead.value as number), c = x.helix.at(Math.max(0, e - 0.05), 0).lerp(x.helix.at(Math.max(0, e - 0.05), 1), 0.5);
    return c.addScaledVector(M.clone().sub(c).normalize(), -15).add(V(0, 4, 0)).addScaledVector(Rt, 5);
  }, () => {
    const e = (x.helix.mat.uniforms.uHead.value as number); return x.helix.at(e, 0).lerp(x.helix.at(e, 1), 0.5).lerp(M, 0.25);
  }, 66, 0.05));
  s.at(T_FIRE + 0.5, () => cam(() => P_(-26, 3, 4), () => {
    const e = (x.helix.mat.uniforms.uHead.value as number); return x.helix.at(e, 0).lerp(x.helix.at(e, 1), 0.5).lerp(M, 0.2);
  }, 58, 0.06));
  s.at(T_HIT - 0.18, () => { s.sfx.riser(0.3, 600, 4200, 'square', 0.12); g.post.setSingularity(M.clone(), 7, 0.45); });

  // --- IMPACT: the Moon is cleaved in two — Âm Dương double helix
  s.at(T_HIT, () => {
    x.exploded = true; comboStats.split = true; g.post.setSingularity(null);
    x.rocks.explode(e1, M, 0xc0ffee); x.rocks.mat.uniforms.uSeamP.value.copy(M); x.rocks.mat.uniforms.uSeamN.value.copy(e1);
    x.helix.mesh.visible = false; x.bow.arrow.visible = false;
    s.v.setVisible(true); victimAt(M.y); s.pose(s.v, P.hurt, true);
    s.stop(0.26); g.post.impactFrame(0.25, 0xffffff); g.post.setShatter(0.9, M.clone());
    s.sfx.crack(); s.sfx.boom(3.4); s.sfx.thunder(1.8); s.sfx.rend?.(1.5); s.flash(1);
    s.hit(0.08, { sfx: 'huge', power: 2 });
    g.fx.light(M.clone(), 0xffffff, 40, 1.3, 120);
    x.nova.forEach(m => { m.visible = true; m.position.copy(M); });
    x.novaM.forEach(m => { m.uniforms.uCenter.value.copy(M); });
    for (const p of [n, k]) s.pose(p, P.land, true);
    cam(() => P_(-50, -9, 7 + seg(s.t, T_HIT, T_HIT + 1.4) * 8), () => M.clone().setY(M.y - 3 * seg(s.t, T_HIT, T_HIT + 1.4)), 60, 0.06);
  });
  s.at(T_HIT + 0.05, () => {
    g.world.deform(C.x, C.z, R_D, 3, 5, 'dent'); g.world.deform(C.x, C.z, R_D * 2, 0.8, 4, 'ring'); g.world.blast(C.clone().setY(1), R_D * 2, 40);
    s.vfx.shock(M.clone(), 70, 0xffffff, 0.9); s.vfx.shock(M.clone(), 56, YANG_HOT, 1.2, { delay: 0.08 }); s.vfx.shock(M.clone(), 48, YIN, 1.4, { delay: 0.16 });
    s.vfx.shock(C.clone().setY(0.2), R_D * 2.6, 0xffffff, 1.2, { ground: true }); s.vfx.shock(C.clone().setY(0.25), R_D * 2.2, YANG, 1.4, { ground: true, delay: 0.1 }); s.vfx.shock(C.clone().setY(0.3), R_D * 2.0, YIN, 1.6, { ground: true, delay: 0.2 });
    g.post.shockAt(M.clone(), 1, 1.7, 1.3); g.post.punch(1, 1, M.clone(), g.camera);
    s.vfx.particles({ at: M.clone(), n: 520, spread: 'sphere', speed: 52, life: 2.3, colors: [YANG_HOT, YANG], size: 0.4, gravity: 1, drag: 0.7 });
    s.vfx.particles({ at: M.clone(), n: 520, spread: 'sphere', speed: 52, life: 2.3, colors: [YIN_HOT, YIN], size: 0.4, gravity: 1, drag: 0.7 });
    s.vfx.particles({ at: M.clone(), n: 360, spread: 'ring', dir: e1, speed: 60, life: 1.8, colors: [0xffffff, YIN_HOT], size: 0.34, drag: 0.6 });
    s.sfx.rumble(3.5, 0.8); s.sfx.roar(2); s.grade(0xfff4e0, 0.5);
    g.fx.light(M.clone().setY(M.y - 8), 0xfff0d0, 30, 2.5, 120);
  });
  s.at(T_HIT + 0.12, () => { x.exploded = true; victimAt(M.y - 1); s.finish({ kb: 15, up: 22 }); });
  s.every(T_HIT + 0.1, T_HIT + 2.6, 0.1, i => {
    s.shake(Math.max(0.2, 0.9 - i * 0.03));
    const a = x.rndFx() * 6.283, r = 5 + x.rndFx() * 38;
    g.fx.bolt(C.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r)), C.clone().add(V(Math.cos(a) * r * 0.6, 18 + x.rndFx() * 26, Math.sin(a) * r * 0.6)), i % 2 ? YANG_HOT : YIN_HOT, 0.3, 1.2, 0.18, false);
  });
  // supernova dome — half Vàng Kim, half Tím Hắc Hỏa — then the collapse of space
  if (x.exploded) {
    const u = t - T_HIT, grow = easeOut(seg(u, 0, 1.25)), implode = easeIn(seg(t, T_COLLAPSE, T_COLLAPSE + 0.85));
    const r0 = lerp(2, 22, grow) + seg(u, 1.2, 2.2) * 5;
    const body = Math.max(0.01, r0 * (1 - implode * 0.97)), shell = Math.max(0.01, lerp(3, 46, easeOut(seg(u, 0, 1.5))) * (1 - implode * 0.96)), ring = Math.max(0.01, lerp(3, 64, easeOut(seg(u, 0.05, 1.9))));
    x.nova[0].scale.setScalar(body); x.nova[1].scale.setScalar(shell); x.nova[2].scale.setScalar(ring);
    x.novaM[0].uniforms.uA.value = (1 - easeIn(seg(t, T_COLLAPSE + 0.55, T_COLLAPSE + 1.0))) * (0.85 + 0.15 * Math.sin(t * 20));
    x.novaM[1].uniforms.uA.value = 0.6 * (1 - seg(u, 1.0, 2.4)) + implode * 0.5 * (1 - seg(t, T_COLLAPSE + 0.6, T_COLLAPSE + 1.0));
    x.novaM[2].uniforms.uA.value = 0.5 * (1 - seg(u, 0.3, 1.5)); x.novaM[1].uniforms.uTear.value = seg(u, 0.4, 2.0) * 0.9; x.novaM[2].uniforms.uTear.value = seg(u, 0, 1.4);
    x.nova[0].visible = x.novaM[0].uniforms.uA.value > 0.01; x.nova[1].visible = x.novaM[1].uniforms.uA.value > 0.01; x.nova[2].visible = x.novaM[2].uniforms.uA.value > 0.01;
    // space collapse: gravity lens spikes, then everything snaps back
    if (t >= T_COLLAPSE && t < T_COLLAPSE + 1.0) g.post.setSingularity(M.clone(), 7 + 7 * implode, 0.3 + 0.6 * implode);
    else if (t >= T_COLLAPSE + 1.0 && prevT < T_COLLAPSE + 1.0) g.post.setSingularity(null);
    if (t > T_HIT + 0.4 && t < T_COLLAPSE) g.post.setShatter(0.9 * (1 - seg(t, T_HIT + 0.4, T_HIT + 1.1)), M.clone());
    else if (t >= T_COLLAPSE && prevT < T_COLLAPSE) g.post.setShatter(0);
    x.groundM.uniforms.uA.value = 1 - seg(t, T_HIT + 0.2, T_HIT + 1.6);
    x.rocks.mat.uniforms.uSeamW.value = 0.15 + seg(u, 0, 0.5) * 1.4; x.rocks.mat.uniforms.uSeamA.value = 1 - seg(u, 0.1, 1.1);
    if (t > T_HIT + 2.6) x.rocks.shrink = 1 - seg(t, T_HIT + 2.6, T_HIT + 3.0);
  }
  s.at(T_COLLAPSE, () => {
    s.sfx.riser(0.9, 900, 40, 'sawtooth', 0.2); s.slow(0.35, 0.6); g.post.shockAt(M.clone(), 1.2, -1.0, 0.8);
    cam(() => P_(-34, 0, 2.4), () => M.clone().setY(M.y - 10), 56, 0.2);
  });
  s.at(T_COLLAPSE + 0.9, () => {                           // final snap: the world returns
    s.stop(0.12); s.flash(1); s.shake(1.5); s.sfx.boom(3); s.sfx.crack(); s.sfx.bell(330, 3);
    s.vfx.shock(M.clone(), 90, 0xffffff, 0.7); s.vfx.shock(C.clone().setY(0.3), R_D * 3, YANG_HOT, 1.0, { ground: true }); s.vfx.shock(C.clone().setY(0.35), R_D * 2.6, YIN_HOT, 1.2, { ground: true, delay: 0.1 });
    s.vfx.crater(C, 9, 0x100820);
    s.vfx.particles({ at: M.clone(), n: 400, spread: 'sphere', speed: 40, life: 1.8, colors: [0xffffff, YANG_HOT], size: 0.34, gravity: 6 });
    s.vfx.particles({ at: M.clone(), n: 400, spread: 'sphere', speed: 40, life: 1.8, colors: [0xffffff, YIN_HOT], size: 0.34, gravity: 6 });
    g.world.deform(C.x, C.z, R_D * 1.2, 2, 3, 'dent');
    s.grade(0xffffff, 0.05);
  });
  s.at(T_COLLAPSE + 1.6, () => {
    for (const p of [n, k]) { const side = p === n ? Npos : Kpos; s.place(p, side.clone().addScaledVector(F, -2), C); s.pose(p, P.stand, true); }
    s.say('Hai ta — một.');
    cam(() => P_(-26 + 4 * seg(s.t, T_COLLAPSE + 1.6, TAIJI_DUR), 0, 1.8), () => mid().setY(3.2), 52, 0.2);
  });
  comboStats.owned = x.root.children.length;
}
function lerp3(a: THREE.Vector3, b: THREE.Vector3, k: number) { return a.clone().lerp(b, k); }
void easeIn; void UP;
