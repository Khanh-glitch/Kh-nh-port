import * as THREE from 'three';
import { P, type ArtScene, type TeamArtDef } from './director';
import { hush, easeOut, easeIn, ease, lerp } from './kit';
import { merge, torso, A_GUARD_R, A_GUARD_L, A_THRUST_R, A_BACK_L } from '../poses';
import type { Player } from '../player';
import type { Pose } from '../rig';
import type { CharId } from '../roster';
import { V, skyDome, stormCloud, shards, mirrorCage, chains, bifrostBeam, bifrostVortex, portal, mimirWater, abyss, singularity, rail, arc, type CloudCtl, type SingCtl, type ChainState } from './norseVfx';
import { weapons, rootsRise, worldTree, ravens, valhalla, sleipnir, type FlockCtl, type RideCtl } from './norseActors';

/**
 * NORSE COMBOS — four cinematic team arts for Odin · Thor · Loki.
 *   odinthor  PHÁN QUYẾT CỬU GIỚI          (Odin + Thor)         gold/cyan, aurora night
 *   thorloki  GET HELP · MÊ CUNG LÔI NGỤC  (Thor + Loki)         emerald/electric-blue prism cage
 *   odinloki  SEIÐR · SỤP ĐỔ THỰC TẠI      (Odin + Loki)         black-emerald → gold-crimson
 *   ragnarok  HOÀNG HÔN CỦA CÁC VỊ THẦN    (Odin + Thor + Loki)  2-bar finisher
 * Every beat is authored on the ArtScene timeline: setup → development → climax, with rail cameras.
 */
const clamp = THREE.MathUtils.clamp;
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, id: CharId) => cast(s).find(p => p.char === id)!;
function enter(s: ArtScene, p: Player, at: THREE.Vector3, face?: THREE.Vector3) { if (!p.root.visible) s.show(p, true); s.place(p, at, face ?? s.origin); }

const LEGS_RIDE = { thighL: [-1.15, 0, 0.5], thighR: [-1.15, 0, -0.5], kneeL: [1.3, 0, 0], kneeR: [1.3, 0, 0] } as Partial<Pose>;
const RIDE: Pose = merge(torso(0.1, 0), LEGS_RIDE, A_GUARD_R, A_GUARD_L);
const RIDE_THROW: Pose = merge(torso(-0.7, 0.25), LEGS_RIDE, A_THRUST_R, A_BACK_L);
const RIDE_CAST: Pose = merge(torso(0, -0.2), LEGS_RIDE, { armR: [-2.6, 0, -0.3], armL: [0.3, 0, 0.9] });

// ------------------------------------------------------------------ weapon swapping (restored by cleanup on every exit path)
interface Swap { g: THREE.Object3D; orig: [THREE.Object3D, boolean][]; custom: THREE.Object3D | null; mats: THREE.Material[]; tip: THREE.Object3D | null }
type Build = (m: THREE.MeshStandardMaterial, gl: THREE.MeshBasicMaterial) => THREE.Object3D;
function grip(s: ArtScene, p: Player, mode: 'orig' | 'custom' | 'none', make?: Build, tint: [number, number] = [0xb0b8c8, 0x7fd8ff], tipZ = 0) {
  const g = p.m.swords[0].group; const list = (s.vars.swaps ??= []) as Swap[];
  let sw = list.find(x => x.g === g);
  if (!sw) { sw = { g, orig: g.children.map(c => [c, c.visible] as [THREE.Object3D, boolean]), custom: null, mats: [], tip: null }; list.push(sw); }
  if (make && !sw.custom) {
    const m = new THREE.MeshStandardMaterial({ color: tint[0], emissive: tint[0], emissiveIntensity: 0.45, flatShading: true, roughness: 0.45, metalness: 0.4 });
    const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint[1]).multiplyScalar(2.2) });
    sw.custom = make(m, gl); sw.mats.push(m, gl); g.add(sw.custom);
    sw.tip = new THREE.Object3D(); sw.tip.position.set(0, 0, tipZ); sw.custom.add(sw.tip);
  }
  sw.orig.forEach(([c]) => { c.visible = mode === 'orig'; });
  if (sw.custom) sw.custom.visible = mode === 'custom';
  return sw;
}
const tipOf = (s: ArtScene, p: Player) => ((s.vars.swaps as Swap[] | undefined)?.find(x => x.g === p.m.swords[0].group)?.tip ?? p.m.swords[0].tip).getWorldPosition(V());
function cleanup(s: ArtScene) {
  for (const sw of (s.vars.swaps as Swap[] | undefined) ?? []) {
    sw.orig.forEach(([c, v]) => { c.visible = v; });
    if (sw.custom) { sw.g.remove(sw.custom); sw.custom.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); }
    sw.mats.forEach(m => m.dispose());
  }
  s.vars.swaps = [];
  for (const p of cast(s)) { p.pos.y = Math.max(0, p.pos.y); p.root.rotation.x = 0; p.root.rotation.z = 0; }
  s.g.post.bloomBoost = 0;
}
function twirl(s: ArtScene, p: Player, speed: number) { const sw = (s.vars.swaps as Swap[] | undefined)?.find(x => x.g === p.m.swords[0].group); if (sw?.custom) sw.custom.rotation.x = s.t * speed; }

// ------------------------------------------------------------------ shared beats
/** Combined climax: concussion flash + rings + shells + pillar + cracked arena + physical rubble + tinted shock bolts. */
function bigImpact(s: ArtScene, at: THREE.Vector3, o: { c1: number; c2: number; c3?: number; k?: number; rubble?: number }) {
  const g = s.g, k = o.k ?? 1, full = g.post.cinematic, flat = at.clone().setY(0.08);
  s.flash(full ? 0.95 : 0.6); s.stop(0.15); s.shake(Math.min(1.1, 0.9 * k));
  g.fx.ring(flat, 6 * k, 0xffffff, 0.45); g.fx.ring(flat, 16 * k, o.c1, 0.9); g.fx.ring(flat, 26 * k, o.c2, 1.25);
  s.vfx.shock(at.clone().setY(1.2), 9 * k, o.c1, 0.75); s.vfx.shock(flat, 25 * k, o.c2, 1.15, { ground: true }); s.vfx.shock(flat, 15 * k, o.c3 ?? 0xffffff, 0.8, { ground: true, delay: 0.1 });
  s.vfx.pillar(at.clone(), 2.6 * k, 58, 0xffffff, o.c1, 1.3, 'light');
  g.fx.crack(at, 7 * k, o.c2); g.world.deform(at.x, at.z, 10 * k, 1.3, 3, 'dent'); g.world.deform(at.x, at.z, 24 * k, 0.5, 1.8, 'ring');
  g.world.tint(at.x, at.z, 11 * k, 0x16162c, 0.9, 0.03); g.world.blast(at, 16 * k, 10); g.fx.dustPuff(at, full ? 22 : 10, 0xb8a890, 2.4);
  g.post.shockAt(at.clone().setY(0.6), 0.85, 1.1, 0.7);
  const n = full ? 12 : 6;
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.2, c = [o.c1, o.c2, o.c3 ?? 0xffffff][i % 3]; g.fx.bolt(at.clone().add(V(Math.cos(a) * 2.5, 0.2, Math.sin(a) * 2.5)), at.clone().add(V(Math.cos(a) * 15, 0.3, Math.sin(a) * 15)), c, 0.34, 0.6, 0.06, false); }
  if (o.rubble) shards(s, at.clone().setY(0.4), full ? o.rubble : Math.round(o.rubble * 0.5), { c1: 0x4a4658, c2: o.c2, speed: 17, up: 13, size: 0.55, box: V(2.5, 0.3, 2.5), life: 3.2, bounce: 0.3, emissive: 0.25 });
  s.sfx.boom(1.8); s.sfx.thunder(1); s.sfx.crack();
}
const lightningRing = (s: ArtScene, at: THREE.Vector3, r: number, cols: number[]) => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; arc(s, at.clone().add(V(Math.cos(a) * 2, 0.2, Math.sin(a) * 2)), at.clone().add(V(Math.cos(a) * r, 0.2, Math.sin(a) * r)), cols[i % cols.length], 0.4, 0.07, 0.8); } };
/** orient + place a flying prop with end-over-end spin */
function aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, spin = 0) { o.position.copy(from); if (to.distanceToSquared(from) > 1e-4) o.lookAt(to); if (spin) o.rotateX(spin); }
const settle = (s: ArtScene, ps: Player[], ats: THREE.Vector3[]) => ps.forEach((p, i) => { p.root.visible || s.show(p, true); s.place(p, ats[i], s.origin); p.pos.y = 0; s.pose(p, P.stand); });

// =====================================================================================================================
// 1 · ODIN + THOR — PHÁN QUYẾT CỬU GIỚI
// =====================================================================================================================
const odinthor: TeamArtDef = {
  id: 'odinthor', name: 'PHÁN QUYẾT CỬU GIỚI', vi: 'Mjölnir ghim đấu trường · Giếng Mimir · Gungnir xuyên chín vòng cổ ngữ · Stormbreaker giáng lôi', style: 'magic',
  desc: 'Odin + Thor: Mjölnir ghim mục tiêu vào tâm sân, Giếng Mimir và rễ Yggdrasil khóa chặt, Odin cưỡi Sleipnir phóng Gungnir thành cột thu lôi, Thor bổ Stormbreaker kích nổ cổ ngữ – Bifrost – Đại Thiên Lôi.',
  members: [['odin'], ['thor']], trigger: { kind: 'mark', range: 16, radius: 4.4, time: 0.95 }, dmg: 150, dur: 11.2, col: [0x5fd4ff, 0xffd060, 0x061428], authoredFinish: true,
  motif: { notes: [0, 7, 12, 14, 19, 24], base: 131, type: 'triangle' },
  startup(s, k) { if (Math.random() < 0.5) s.g.fx.chargeIn(s.c.pos, 0xffd060, 2, 3); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.3 + k * 0.3); },
  script(s) {
    if (!s.vars.norseCleanup) { s.vars.norseCleanup = true; s.onExit(() => cleanup(s)); }
    const T = 11.2, thor = who(s, 'thor'), odin = who(s, 'odin'), g = s.g, fw = s.fwd.clone(), rt = s.right.clone(), C = V(0, 0, 0), v = s.v;
    const at = (f: number, r: number, u: number) => C.clone().addScaledVector(fw, f).addScaledVector(rt, r).setY(u);
    const vars = s.vars as Record<string, any>;
    const V0 = (vars.V0 ??= v.pos.clone().setY(0)) as THREE.Vector3;

    // ------------------------------------------------ MỞ ĐẦU · Mjölnir siêu thanh + Giếng Mimir
    s.at(0, () => {
      hush(s, 0x5a78b8, 0.5); g.darkA = 0.5; skyDome(s, 0, T - 0.3, 0.9, 1.4);
      enter(s, thor, at(-11, -3, 0).add(V0.clone().multiplyScalar(0.0)), V0); if (odin !== s.c) odin.setVisible(false); else s.show(odin, false, false);
      thor.pos.copy(V0).addScaledVector(fw, -11).addScaledVector(rt, -3); s.face(thor, V0);
      s.pose(thor, P.throwBack); s.pose(v, P.hurt); grip(s, thor, 'orig'); s.sfx.riser(0.8, 80, 900, 'sawtooth', 0.1);
      rail(s, [
        { t: 0, pos: () => thor.pos.clone().addScaledVector(fw, -5).addScaledVector(rt, -2.5).setY(2.3), look: () => thor.pos.clone().add(V(0, 1.5, 0)).addScaledVector(fw, 4), fov: 58 },
        { t: 0.45, pos: () => thor.pos.clone().addScaledVector(fw, 2.6).addScaledVector(rt, 1.4).setY(1.8), look: () => s.vpos(1.2), fov: 44 },
        { t: 1.5, pos: () => s.vpos(1).addScaledVector(rt, 9).addScaledVector(fw, 4).setY(2.4), look: () => s.vpos(1.2), fov: 52 },
      ], 0.06);
    });
    s.at(0.28, () => {
      s.pose(thor, P.throwFwd); grip(s, thor, 'none'); s.sfx.whoosh(0.2, 4200, 0.5); s.say('Mjölnir!');
      vars.hv0 = s.vpos(1.2); vars.hs0 = thor.pos.clone().setY(thor.pos.y + 1.8);
      s.vfx.particles({ at: vars.hs0, n: 160, spread: 'line', to: vars.hv0, life: 0.55, speed: 2, colors: [0xffffff, 0x7fd8ff], size: 0.3 });
      s.vfx.solid((m, gl) => weapons.mjolnir(m, gl, 1.35), 0xa8b4c8, 0x7fd8ff, 3.6, (o) => {
        const t = s.t; const a = vars.hs0 as THREE.Vector3, b = vars.hv0 as THREE.Vector3;
        if (t < 0.28) { o.visible = false; return; } o.visible = true;
        if (t < 0.42) { aim(o, a.clone().lerp(b, (t - 0.28) / 0.14), b, t * 40); return; }
        if (t < 1.3) { aim(o, s.vpos(1.3).addScaledVector(fw, -0.55), s.vpos(1.2), 0.2); return; }
        if (t < 1.66) { const u = easeIn((t - 1.3) / 0.36), h = thor.pos.clone().setY(thor.pos.y + 1.6); aim(o, s.vpos(1.3).lerp(h, u), h, t * 36); return; }
        if (!vars.caught) { vars.caught = true; grip(s, thor, 'orig'); s.vfx.shock(thor.pos.clone().setY(1.6), 2.4, 0x9fe8ff, 0.3); s.sfx.crack(); s.pose(thor, P.stand); }
        o.visible = false;
      }, 0.7);
      s.vfx.ribbon(() => (vars.hammerP ?? vars.hs0).clone(), 0xbfe8ff, 0.9, 1.5, { len: 18 });
    });
    s.at(0.42, () => {
      const p = vars.hv0 as THREE.Vector3;
      s.flash(0.7); s.stop(0.09); s.shake(0.8); s.sfx.crack(); s.sfx.boom(1.2);
      g.fx.ring(p.clone().setY(0.1), 6, 0xffffff, 0.5); s.vfx.shock(p, 5, 0xdff5ff, 0.45); g.post.shockAt(p, 0.8, 1.6, 0.5); g.post.impactFrame(0.07, 0xdff5ff);
      s.hit(0.05, { sfx: 'huge', power: 1.3 }); s.pose(v, P.hurt);
    });
    s.span(0.42, 1.25, u => { // supersonic push: the victim skates to the heart of the arena
      const e = easeOut(u); v.pos.x = lerp(V0.x, C.x, e); v.pos.z = lerp(V0.z, C.z, e); v.pos.y = 0;
      if (Math.random() < 0.8) g.fx.dustPuff(v.pos, 3, 0xbfae90, 0.9); if (Math.random() < 0.5) g.fx.sparks(v.pos.clone().setY(0.1), 3, 0xffe0a0, 7);
    });
    s.at(1.25, () => { s.origin.copy(C); g.world.deform(0, 0, 6, 0.6, 1.2, 'dent'); g.fx.ring(C.clone().setY(0.1), 5, 0xffd060, 0.5); });

    s.at(1.0, () => {
      enter(s, odin, at(-6, 8, 0), C); odin.pos.copy(at(-6, 8, 0)); s.show(odin, true, true);
      grip(s, odin, 'custom', (m, gl) => weapons.gungnir(m, gl, 0.7), [0xc6ccd8, 0xffd060], 2.4); s.pose(odin, P.cast); s.sfx.gong(98);
      mimirWater(s, C, 17, T - 1.4);
    });
    s.at(1.35, () => {
      const roots = rootsRise(s, C, { n: 9, r: 3.6, h: 8.5, life: T - 1.5, c1: 0xffd060 }); vars.roots = roots; s.sfx.rumble(1.4, 0.35);
      s.vfx.glyph(C.clone().setY(0.14), 8, 0xffd060, 'tree', T - 1.6, { spin: 0.25 });
      s.orbit(() => s.vpos(1.2), 10, 3.6, 0.5, 0.45, 54, 0.5);
    });
    s.span(1.35, 2.7, u => { if (vars.roots) vars.roots.grow = easeOut(u); });
    const flock: FlockCtl = (vars.flock ??= { dive: 0, center: C.clone(), spin: 1.5 });
    s.at(1.7, () => { ravens(s, 2, flock, { life: 3.4, radius: 7, height: 5, named: 2, eye: 0xffd060 }); s.sfx.shimmer(1.6, 1500); });
    s.span(1.7, 4.2, () => flock.center.copy(v.pos));
    s.span(2.3, 3.0, u => { flock.dive = easeIn(u); });
    s.span(2.0, 3.0, u => { v.pos.y = easeOut(u) * 0.9; s.pose(v, P.bound); });
    s.at(2.95, () => { // Rune lock: three upright rune rings spin around the target
      for (let i = 0; i < 3; i++) s.vfx.glyph(s.vpos(0.9 + i * 0.5), 2.0 - i * 0.2, i === 1 ? 0xffd060 : 0x5fd4ff, 'rune', 4.6, { vertical: true, face: V(0, 1, 0), spin: i % 2 ? -1.2 : 1.2 });
      s.vfx.glyph(C.clone().setY(0.16), 5.5, 0x5fd4ff, 'rune', 4.5, { spin: -0.7 }); s.sfx.bell(523, 2.2); s.flash(0.25); s.hit(0.03, { sfx: 'light' });
      s.vfx.particles({ at: s.vpos(1), n: 140, spread: 'implode', radius: 4, life: 0.8, colors: [0xffd060, 0x5fd4ff], size: 0.14 });
    });
    s.every(1.5, 3.0, 0.3, () => s.hit(0.02, { sfx: 'light', power: 0.3 }));

    // ------------------------------------------------ DIỄN BIẾN · Odin + Sleipnir giữa Bắc Cực Quang
    const curve = new THREE.CatmullRomCurve3([at(-44, -30, 22), at(-26, -16, 27), at(-10, -3, 31), at(6, 13, 30), at(-4, 24, 35), at(-16, 20, 38)]);
    let ride = (vars.ride ?? null) as RideCtl | null;
    s.at(2.55, () => {
      ride = sleipnir(s, 3.9, { scale: 1.3 }); ride.gait = 1; ride.pos.copy(curve.getPoint(0)); vars.ride = ride;
      s.show(odin, true, false); s.pose(odin, RIDE); s.sfx.chord([0, 7, 12, 16], 220, 2.4, 'triangle', 0.05); s.sfx.drum(6, 0.12, 70);
      s.vfx.ribbon(() => (ride as RideCtl).pos.clone().add(V(0, 1.6, 0)), 0x66ffcc, 1.6, 3.6, { len: 46 });
      s.vfx.ribbon(() => (ride as RideCtl).pos.clone().add(V(0, 2.2, 0)), 0xa070ff, 1.1, 3.6, { len: 40 });
      s.cam({ pos: () => at(-22, 7, 1.4), look: () => (ride as RideCtl).pos.clone().add(V(0, 3, 0)), fov: 62, blend: 0.4 });
    });
    s.span(2.55, 6.4, u => {
      if (!ride) return; const k = clamp(u / 0.95, 0, 1), p = curve.getPoint(k), tg = curve.getTangent(k);
      ride.pos.copy(p); ride.yaw = Math.atan2(tg.x, tg.z); ride.gait = u < 0.9 ? 1 : 0.35;
      odin.pos.set(p.x, p.y + ride.saddleY * 0.9, p.z); odin.yaw = ride.yaw; odin.root.rotation.y = ride.yaw;
      if (s.t < 4.35 || s.t > 4.9) s.pose(odin, RIDE); else s.pose(odin, RIDE_THROW);
    });
    s.at(4.2, () => { // nine rune rings, laid out along Gungnir's line
      const S = odin.pos.clone().setY(odin.pos.y + 1.7), P1 = s.vpos(1.0), D = P1.clone().sub(S).normalize();
      vars.S = S; vars.P1 = P1; vars.D = D; vars.len = 1.25;
      for (let j = 0; j < 9; j++) { const f = 0.1 + j * 0.095; s.vfx.glyph(S.clone().lerp(P1, f), 3.6 - j * 0.22, j % 2 ? 0xffd060 : 0x7fe8ff, 'rune', 3.0 + (1 - f), { vertical: true, face: D, spin: j % 2 ? -1.5 : 1.5 }); }
      s.cam({ pos: () => (vars.spear as THREE.Object3D)?.position.clone().addScaledVector(D, -7).add(V(2.2, 1.6, 0)) ?? S.clone(), look: () => (vars.spear as THREE.Object3D)?.position.clone().addScaledVector(D, 9) ?? P1, fov: 54, blend: 0.18 });
    });
    s.at(4.4, () => {
      const S = vars.S as THREE.Vector3, P1 = vars.P1 as THREE.Vector3, D = vars.D as THREE.Vector3, k = vars.len as number;
      s.sfx.whoosh(0.5, 3000, 0.5); s.sfx.beam(0.6, 300); grip(s, odin, 'none');
      vars.spear = s.vfx.solid((m, gl) => weapons.gungnir(m, gl, k), 0xc6ccd8, 0xffd060, 6.7, (o) => {
        const t = s.t; if (t < 4.4) { o.visible = false; return; } o.visible = true;
        const u = clamp((t - 4.4) / 0.9, 0, 1), tipTo = P1, center = P1.clone().addScaledVector(D, -3.6 * k);
        const start = S.clone().addScaledVector(D, 0.5), flight = start.clone().lerp(center, easeIn(u) * 0.35 + u * 0.65);
        aim(o, flight, flight.clone().add(D)); void tipTo;
      }, 0.8);
      s.vfx.ribbon(() => (vars.spear as THREE.Object3D).position.clone().addScaledVector(D, 3.6 * k), 0xffe9a0, 0.7, 1.2, { len: 20 });
      for (let j = 0; j < 9; j++) s.at(4.4 + 0.9 * (0.1 + j * 0.095) * 0.85, () => { const p = S.clone().lerp(P1, 0.1 + j * 0.095); s.vfx.shock(p, 3.4, j % 2 ? 0xffd060 : 0x7fe8ff, 0.35); s.sfx.bell(330 * Math.pow(1.122, j * 2), 0.8); g.fx.star(p, 0xffffff, 2.2, 0.16, 6); });
    });
    s.at(5.3, () => { // Gungnir pins the target: the lightning rod joining sky and ground
      const P1 = vars.P1 as THREE.Vector3, D = vars.D as THREE.Vector3, top = P1.clone().addScaledVector(D, -80);
      s.flash(0.7); s.stop(0.12); s.shake(0.9); s.sfx.boom(1.4); s.sfx.crack(); s.hit(0.08, { sfx: 'huge', power: 1.4 }); g.post.shockAt(P1, 0.7, 1.3, 0.55);
      s.vfx.beam(P1, top, 1.15, 0xe8fbff, 0x5fd4ff, T - 5.4, { style: 'spiral' }); s.vfx.beam(P1, top, 0.45, 0xffe9a0, 0xff9020, T - 5.4, { style: 'light', delay: 0.05 });
      s.vfx.shock(P1.clone().setY(0.1), 9, 0xffd060, 0.8, { ground: true }); g.fx.ring(C.clone().setY(0.1), 12, 0x5fd4ff, 0.8); lightningRing(s, C, 14, [0x9fe8ff, 0xffd060]);
      v.pos.y = 0.9; s.pose(v, P.hurt);
      s.wide(() => C.clone().setY(9), 26, 7, 1.0, 60, 0.35);
    });
    s.every(5.4, 7.4, 0.35, () => { s.hit(0.012, { sfx: 'light', power: 0.25 }); g.fx.bolt((vars.P1 as THREE.Vector3).clone().addScaledVector(vars.D as THREE.Vector3, -rnd(6, 30)), s.vpos(1), 0xdff5ff, 0.25, 0.5, 0.06, false); });
    s.at(6.4, () => { // Odin dismounts as Sleipnir gallops into the lights
      g.fx.smoke(odin.pos.clone(), 6, 0xb8e8ff, 1.6, 0.6); s.place(odin, at(-9, -6, 0), C); odin.pos.y = 0; s.pose(odin, P.cast); grip(s, odin, 'custom');
      s.sfx.shimmer(1.2, 2200);
    });

    // ------------------------------------------------ CAO TRÀO · Thor + Stormbreaker hút bão, một nhịp tĩnh lặng, bổ nhào theo trục Gungnir
    const cloud: CloudCtl = (vars.cloud ??= { c: V(), r: 0.01, e: 0, spin: 1 });
    s.at(5.55, () => {
      const P1 = vars.P1 as THREE.Vector3, D = vars.D as THREE.Vector3; vars.sky = P1.clone().addScaledVector(D, -40); cloud.c.copy(vars.sky as THREE.Vector3).add(V(0, 2, 0));
      thor.pos.copy(vars.sky as THREE.Vector3); thor.root.visible || s.show(thor, true, true); s.pose(thor, P.cast); thor.root.rotation.y = thor.yaw = Math.atan2(D.x, D.z);
      grip(s, thor, 'custom', (m, gl) => weapons.stormbreaker(m, gl, 0.9), [0x9aa8c8, 0x7fd8ff], 1.9);
      stormCloud(s, cloud, 3.0); s.sfx.thunder(1.2); s.sfx.riser(1.8, 70, 1400, 'sawtooth', 0.14);
      s.cam({ pos: () => at(-18, 9, 1.2), look: () => (vars.sky as THREE.Vector3).clone().lerp(C.clone().setY(8), 0.15), fov: 66, blend: 0.4 });
    });
    s.span(5.55, 6.6, u => { cloud.r = easeOut(u) * 14; cloud.e = u * 0.25; cloud.spin = 1 + u * 2; thor.pos.copy(vars.sky as THREE.Vector3); });
    s.every(5.7, 6.6, 0.25, () => { s.vfx.particles({ at: cloud.c, n: 140, spread: 'implode', radius: 17, life: 0.9, colors: [0xbfe8ff, 0xffffff], size: 0.22 }); g.fx.bolt(cloud.c.clone().add(V(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6))), V(rnd(-18, 18), 0, rnd(-18, 18)), 0x9fe8ff, 0.25, 0.8, 0.07, true); });
    s.span(6.6, 7.35, u => { cloud.r = lerp(14, 0.5, easeIn(u)); cloud.e = 0.25 + u * 0.75; cloud.spin = 3 + u * 6; });
    s.every(6.6, 7.4, 0.06, () => { const p = tipOf(s, thor); g.fx.bolt(p, p.clone().add(V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3))), 0xdff5ff, 0.15, 0.5, 0.05, false); });
    s.at(7.0, () => { s.grade(0x000a20, 0.8); s.sfx.silence(); s.slow(0.45, 0.9); s.cam({ pos: () => (vars.sky as THREE.Vector3).clone().add(V(rt.x * 6, 1.4, rt.z * 6)).addScaledVector(fw, -3), look: () => (vars.sky as THREE.Vector3).clone().add(V(0, 0.4, 0)), fov: 40, blend: 0.5 }); });
    s.at(7.55, () => { s.pose(thor, P.dive); s.sfx.whoosh(0.5, 1200, 0.5); s.sfx.riser(0.5, 200, 3200, 'sawtooth', 0.16); s.grade(0x5fd4ff, 0.3); s.vfx.ribbon(() => thor.pos.clone().add(V(0, 1.2, 0)), 0xbfe8ff, 1.2, 0.8, { len: 24 });
      s.cam({ pos: () => at(12, 10, 14), look: () => thor.pos.clone().add(V(0, 1, 0)), fov: 52, blend: 0.1 }); });
    s.span(7.55, 8.05, u => { // dive down the light-axis of Gungnir, Stormbreaker first
      const P1 = vars.P1 as THREE.Vector3, D = vars.D as THREE.Vector3, butt = P1.clone().addScaledVector(D, -(3.6 + 2.6) * (vars.len as number) - 0.2);
      thor.pos.copy((vars.sky as THREE.Vector3).clone().lerp(butt.clone().addScaledVector(D, -1.6), easeIn(u))); cloud.r = 0.5; cloud.e = 1; if (u > 0.5) cloud.r = 0;
    });
    s.at(8.05, () => {
      const P1 = vars.P1 as THREE.Vector3; s.slow(1, 0.01); s.grade(0xffffff, 0.15);
      bigImpact(s, C.clone(), { c1: 0x7fd8ff, c2: 0xffd060, c3: 0xffffff, k: 1.25, rubble: 120 });
      bifrostBeam(s, C.clone(), C.clone().setY(70), 3.6, 2.2); bifrostVortex(s, C.clone().setY(2.2), 9, 3.2, { spin: 2 });
      s.vfx.dome(C.clone(), 22, 0xffd060, 0x1a1000, 2.2, 'tree', { grow: 0.4, opacity: 0.55 }); s.vfx.dome(C.clone(), 28, 0x7fd8ff, 0x061428, 2.0, 'rune', { grow: 0.5, opacity: 0.5 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; s.vfx.glyph(C.clone().add(V(Math.cos(a) * (6 + i), 0.15, Math.sin(a) * (6 + i))), 2.2, 0xffd060, 'rune', 2.2, { delay: i * 0.04 }); }
      s.vfx.shards(P1, 70, 0xffd060, 14, 2.4, { kind: 'crystal', emissive: 0xffd060 }); g.post.impactFrame(0.1, 0xffffff);
      s.sfx.bell(392, 3); s.sfx.chord([0, 7, 12, 19], 196, 2.5, 'triangle', 0.08);
      s.finish({ kb: 12, up: 14 });
      s.wide(() => C.clone().setY(2.2), 17, 5.2, 1.3, 56, 0.05);
    });
    s.at(8.35, () => rail(s, [
      { t: 8.35, pos: () => at(12, 8, 3.5), look: () => C.clone().setY(3), fov: 56 },
      { t: 9.6, pos: () => at(20, 16, 11), look: () => C.clone().setY(5), fov: 52 },
      { t: 11.2, pos: () => at(30, 22, 24), look: () => C.clone().setY(8), fov: 48 },
    ], 0.3));
    s.at(8.7, () => { settle(s, [thor, odin], [at(-6, 4, 0), at(-7, -5, 0)]); grip(s, thor, 'orig'); grip(s, odin, 'orig'); s.pose(thor, P.stand); s.pose(odin, P.stand); });
  },
};

// =====================================================================================================================
// 2 · THOR + LOKI — "GET HELP" & MÊ CUNG LÔI NGỤC
// =====================================================================================================================
const thorloki: TeamArtDef = {
  id: 'thorloki', name: 'GET HELP · MÊ CUNG LÔI NGỤC', vi: 'Thor ném Loki · phân thân kính lục bảo · lồng gương khúc xạ lôi điện · Stormbreaker giáng tâm chấn', style: 'magic',
  desc: 'Thor + Loki: Loki bị ném thành mảnh kính bẫy, Loki thật dựng lồng gương lục bảo, sét của Thor khúc xạ thành lưới laser-lôi điện, gương nổ tung rồi Stormbreaker giáng xuống.',
  members: [['thor'], ['loki']], trigger: { kind: 'field', range: 14, radius: 14, time: 0.5 }, dmg: 150, dur: 10.4, col: [0x2ef296, 0x38b6ff, 0x041812], authoredFinish: true,
  motif: { notes: [0, 3, 7, 10, 15, 19], base: 175, type: 'sawtooth' },
  startup(s, k) { if (Math.random() < 0.6) s.g.fx.chargeIn(s.c.pos, k > 0.5 ? 0x38b6ff : 0x2ef296, 2, 2.6); },
  script(s) {
    if (!s.vars.norseCleanup) { s.vars.norseCleanup = true; s.onExit(() => cleanup(s)); }
    const T = 10.4, thor = who(s, 'thor'), loki = who(s, 'loki'), g = s.g, fw = s.fwd.clone(), rt = s.right.clone(), C = s.origin.clone().setY(0), v = s.v, vars = s.vars as Record<string, any>;
    const at = (f: number, r: number, u: number) => C.clone().addScaledVector(fw, f).addScaledVector(rt, r).setY(u);
    const cage = (vars.cage ??= { ref: null }) as { ref: ReturnType<typeof mirrorCage> | null };
    const lokiHand = () => thor.pos.clone().addScaledVector(fw, 0.9).setY(thor.pos.y + 1.7);

    // ------------------------------------------------ MỞ ĐẦU · "GET HELP!"
    s.at(0, () => {
      hush(s, 0x4a7a90, 0.4); g.darkA = 0.3;
      enter(s, thor, at(-10, -1, 0), C); enter(s, loki, at(-9, -1, 0), C); s.pose(thor, P.throwBack); s.pose(loki, P.float); s.pose(v, P.hurt);
      grip(s, thor, 'orig'); s.say('GET HELP!');
      rail(s, [
        { t: 0, pos: at(-15, -5, 2.4), look: at(-9, -1, 1.7), fov: 54 },
        { t: 0.85, pos: at(-4, 3.5, 2.0), look: () => s.vpos(1.4), fov: 46 },
        { t: 1.5, pos: at(-1.5, 5.5, 2.0), look: () => s.vpos(1.2), fov: 44 },
      ], 0.08);
    });
    s.span(0, 0.9, () => { loki.pos.copy(lokiHand()).setY(lokiHand().y - 1.3); loki.yaw = Math.atan2(fw.x, fw.z); loki.root.rotation.y = loki.yaw; });
    s.at(0.2, () => g.say2(loki, 'Ê, khoan đã…'));
    s.at(0.85, () => { s.pose(thor, P.throwFwd); s.pose(loki, P.spin); s.sfx.whoosh(0.4, 3200, 0.5); s.vfx.ribbon(() => loki.pos.clone().setY(loki.pos.y + 1.2), 0x2ef296, 0.9, 1.2, { len: 22 }); vars.l0 = loki.pos.clone(); vars.l1 = s.vpos(1.1); });
    s.span(0.85, 1.45, u => { // Loki thrown on a low arc
      const a = vars.l0 as THREE.Vector3, b = vars.l1 as THREE.Vector3; loki.pos.copy(a).lerp(b, u); loki.pos.y += Math.sin(u * Math.PI) * 1.6; loki.root.rotation.x = u * 9;
      if (Math.random() < 0.7) g.fx.sparks(loki.pos.clone().setY(loki.pos.y + 1), 2, 0x2ef296, 5);
    });
    s.at(1.45, () => { // decoy shatters into thousands of emerald mirror shards
      const p = s.vpos(1.2); loki.root.rotation.x = 0; loki.setVisible(false);
      s.flash(0.8); s.stop(0.1); s.shake(0.8); s.sfx.crack(); s.sfx.shimmer(1.3, 3200); s.sfx.slash(1.6);
      shards(s, p, 420, { c1: 0x2ef296, c2: 0xe8fff4, speed: 16, up: 7, size: 0.3, box: V(0.5, 0.9, 0.5), life: 3.2, emissive: 0.9 });
      s.vfx.particles({ at: p, n: 420, spread: 'sphere', speed: 15, life: 1.3, colors: [0xffffff, 0x2ef296], size: 0.17, gravity: 10, drag: 1.2 });
      g.fx.ring(p.clone().setY(0.1), 7, 0x2ef296, 0.6); s.vfx.shock(p, 6, 0x9fffd4, 0.45); s.vfx.glyph(C.clone().setY(0.12), 4.5, 0x2ef296, 'hex', 2.4, { spin: 1.5 });
      s.hit(0.06, { sfx: 'heavy', power: 1.1 }); g.post.impactFrame(0.06, 0x2ef296); g.say2(thor, 'Phân thân?!');
      s.wide(() => s.vpos(1.2), 8.5, 2.6, 0.8, 54, 0.06);
    });
    s.span(1.45, 2.1, u => { v.pos.addScaledVector(fw, 0.04 * (1 - u)); });

    // ------------------------------------------------ DIỄN BIẾN · Loki thật dựng lồng gương đa diện
    const cageH = 10.5, cageR = 6.2;
    s.at(1.85, () => {
      s.show(loki, true, true); s.place(loki, at(0, 0, 0), C); loki.pos.copy(C).setY(15); loki.yaw = Math.atan2(fw.x, fw.z); loki.root.rotation.y = loki.yaw; s.pose(loki, P.cast);
      grip(s, loki, 'custom', (m, gl) => weapons.scepter(m, gl, 1.25), [0xd4aa40, 0x2ef296], 2.2); s.sfx.motif([0, 4, 7, 11], 440, 'triangle', 0.1, 0.1); g.say2(loki, 'Ta ở đây cơ mà.');
      cage.ref = mirrorCage(s, C, { r: cageR, h: cageH, faces: 8, life: T - 2.0, c1: 0x2ef296, c2: 0x04301c, hot: 0x9ffcff });
      s.vfx.glyph(C.clone().setY(0.14), 7.2, 0x2ef296, 'circuit', T - 2.1, { spin: 0.5 }); s.vfx.glyph(C.clone().setY(0.16), 5, 0x9ffcff, 'hex', T - 2.1, { spin: -0.8 });
      rail(s, [
        { t: 1.85, pos: at(-11, 6, 3), look: at(0, 0, 6), fov: 56 },
        { t: 3.3, pos: at(-14, 11, 15), look: at(0, 0, 8), fov: 58 },
      ], 0.3);
    });
    s.span(1.9, 3.35, u => { if (cage.ref) cage.ref.build = u; loki.pos.y = 15 + Math.sin(s.t * 3) * 0.3; twirl(s, loki, 9); });
    s.every(2.0, 3.4, 0.11, i => { if (!cage.ref) return; const k = i % 8; g.fx.bolt(tipOf(s, loki), cage.ref.facePoint(k).setY(cageH + 0.4), 0x2ef296, 0.22, 0.5, 0.06, false); });
    s.every(2.0, 3.4, 0.35, () => s.hit(0.012, { sfx: 'light', power: 0.2 }));
    s.span(1.9, 3.4, () => { v.pos.y = 0.6 + Math.sin(s.t * 5) * 0.12; s.pose(v, P.bound); });

    s.at(3.45, () => { // Thor, outside the prism
      enter(s, thor, at(-20, -2, 0), C); s.pose(thor, P.castOne); grip(s, thor, 'orig'); g.fx.pillar(thor.pos.clone(), 0x7fd8ff, 0.8, 1.2, 14); s.sfx.thunder(0.9); s.sfx.riser(0.8, 80, 1400, 'sawtooth', 0.12);
      s.cam({ pos: () => thor.pos.clone().addScaledVector(fw, -3.2).addScaledVector(rt, 1.8).setY(2.4), look: () => at(-5, 0, 5), fov: 56, blend: 0.3 });
      s.vfx.orb(() => thor.pos.clone().setY(thor.pos.y + 2.2).addScaledVector(fw, 0.7), 0.7, 0xdff5ff, 0x1a70ff, 0.9, { style: 2, grow: 0.7 });
    });
    s.every(3.5, 4.2, 0.1, () => g.fx.bolt(thor.pos.clone().setY(thor.pos.y + 2.4), thor.pos.clone().add(V(rnd(-5, 5), rnd(1, 8), rnd(-5, 5))), 0xbfe8ff, 0.2, 0.6, 0.05, false));
    s.at(4.2, () => {
      const cg = cage.ref!, from = thor.pos.clone().setY(thor.pos.y + 2.2);
      let f0 = 0, best = -9; for (let i = 0; i < 8; i++) { const d = cg.facePoint(i).sub(C).setY(0).normalize().dot(from.clone().sub(C).setY(0).normalize()); if (d > best) { best = d; f0 = i; } }
      const segs: { a: THREE.Vector3; b: THREE.Vector3; face: number }[] = [];
      const first = cg.facePoint(f0).setY(from.y * 0.8); let q = first.clone(), d = first.clone().sub(from).normalize(), cur = f0;
      segs.push({ a: from, b: q.clone(), face: f0 });
      for (let b = 0; b < 7; b++) { // true specular reflection against the cage planes
        const n = cg.faceNormal(cur); d.addScaledVector(n, -2 * d.dot(n)).normalize(); let tBest = 1e9, hit = -1;
        for (let k = 0; k < 8; k++) { if (k === cur) continue; const pk = cg.facePoint(k), nk = cg.faceNormal(k), den = d.dot(nk); if (den >= -1e-3) continue;
          const t = pk.clone().sub(q).dot(nk) / den; if (t < 0.2 || t >= tBest) continue; const H = q.clone().addScaledVector(d, t); const tan = new THREE.Vector3().crossVectors(V(0, 1, 0), nk).normalize();
          if (Math.abs(H.clone().sub(pk).dot(tan)) <= cageR * Math.sin(Math.PI / 8) && H.y > 0.3 && H.y < cageH) { tBest = t; hit = k; } }
        if (hit < 0) { segs.push({ a: q.clone(), b: q.clone().addScaledVector(d, 12), face: -1 }); break; }
        const H = q.clone().addScaledVector(d, tBest); segs.push({ a: q.clone(), b: H.clone(), face: hit }); q = H; cur = hit;
      }
      vars.segs = segs; s.vfx.beam(from, first, 1.1, 0xdff5ff, 0x1a70ff, 0.6, { style: 'plasma' }); cg.energize(f0, 1.6); cg.flashAll(0.5);
      s.flash(0.55); s.shake(0.7); s.sfx.thunder(1.2); s.sfx.zap(6); g.post.impactFrame(0.05, 0x9fe8ff); g.fx.bolt(from, first, 0xffffff, 0.35, 0.9, 0.1, true); s.pose(thor, P.throwFwd);
      s.orbit(() => V(C.x, 5, C.z), 17, 5.5, 0.2, 0.34, 56, 0.35);
    });
    for (let j = 1; j < 8; j++) s.at(4.25 + j * 0.2, () => { const sg = (vars.segs as any[])?.[j]; if (!sg) return; // each refraction lights the next mirror
      const hot = j % 2 ? 0x2ef296 : 0x38b6ff; s.vfx.beam(sg.a, sg.b, 0.55, 0xffffff, hot, 0.5, { style: 'plasma' }); arc(s, sg.a, sg.b, hot, 0.4, 0.09, 0.4); if (sg.face >= 0) cage.ref?.energize(sg.face, 1.3); s.sfx.zap(3); s.hit(0.015, { sfx: 'light', power: 0.4 }); });
    // laser-lightning lattice: the beam is cloned into a net that crosses the victim from every angle
    s.every(5.5, 6.9, 0.13, i => {
      const cg = cage.ref; if (!cg) return; const a = cg.facePoint(i % 8).setY(rnd(1.5, cageH - 1.5)), b = cg.facePoint((i * 3 + 3 + (i % 2)) % 8).setY(rnd(1.5, cageH - 1.5)), tgt = s.vpos(rnd(0.4, 1.7));
      const hot = i % 2 ? 0x2ef296 : 0x38b6ff, mix = i % 3 === 0 ? 0x9ffcff : hot;
      s.vfx.beam(a, b, 0.2, 0xffffff, mix, 0.34, { style: 'plasma' }); s.vfx.beam(cg.facePoint((i + 2) % 8).setY(rnd(2, 9)), tgt, 0.26, 0xffffff, hot, 0.3, { style: 'plasma' });
      arc(s, a, tgt, mix, 0.3, 0.07, 0.35); cg.energize(i % 8, 0.9); g.post.cutLine(a, tgt, 0.3, 0.02);
      if (i % 2 === 0) { s.hit(0.03, { sfx: 'light', power: 0.5 }); g.fx.sparks(tgt, 6, 0xffffff, 8); } s.sfx.zap(2);
    });
    s.span(4.4, 6.9, () => { v.pos.y = 1.1 + Math.sin(s.t * 18) * 0.15; v.root.rotation.y += 0.18; s.pose(v, P.hurt); });

    // ------------------------------------------------ CAO TRÀO · cái búng tay và Stormbreaker
    const sky: CloudCtl = (vars.skyc ??= { c: V(), r: 0.01, e: 0, spin: 1 });
    s.at(6.55, () => { grip(s, thor, 'custom', (m, gl) => weapons.stormbreaker(m, gl, 0.9), [0x9aa8c8, 0x7fd8ff], 1.9); s.pose(thor, P.spin); s.sfx.riser(0.9, 120, 2000, 'sawtooth', 0.15); s.say('Stormbreaker!');
      stormCloud(s, sky, 2.0, 0x28406a, 0x9fe8ff); s.low(() => at(-6, 0, 0), 14, 0.4, 62, 0.3); });
    s.span(6.55, 7.4, u => { const e = easeOut(u); s.place(thor, at(-20 + 14 * e, -2 * (1 - e), 0), C); thor.pos.y = 24 * e; thor.root.rotation.y += 0.6; sky.c.copy(thor.pos).add(V(0, 2, 0)); sky.r = 7 * e; sky.e = e; });
    s.at(7.3, () => { s.pose(loki, P.castOne); s.sfx.click(); g.say2(loki, '*tách*'); s.cam({ pos: () => loki.pos.clone().addScaledVector(fw, -3).add(V(2, 0.4, 0)), look: () => loki.pos.clone().add(V(0, 0.4, 0)), fov: 36, blend: 0.1 }); });
    s.at(7.5, () => { // the mirror space detonates
      const cg = cage.ref; s.stop(0.12); s.flash(0.9); s.shake(0.85); s.sfx.crack(); s.sfx.shimmer(1.8, 3600); s.sfx.boom(1.2);
      if (cg) { cg.flashAll(1.8); cg.shatter(1.3); }
      s.vfx.shock(C.clone().setY(4), 13, 0x2ef296, 0.7); s.vfx.shock(C.clone().setY(0.1), 19, 0x9ffcff, 0.9, { ground: true });
      s.vfx.particles({ at: C.clone().setY(4), n: 700, spread: 'sphere', speed: 20, life: 1.4, colors: [0xffffff, 0x2ef296], size: 0.2, gravity: 8 }); g.post.impactFrame(0.08, 0x2ef296);
      s.wide(() => C.clone().setY(5), 22, 9, 0.9, 58, 0.15); s.hit(0.06, { sfx: 'heavy', power: 1.2 });
    });
    s.span(7.55, 8.05, u => { // Thor dives through the open crown
      const e = easeIn(u); thor.pos.copy(at(-6 * (1 - e) - 0.2, 0, 0)); thor.pos.y = lerp(24, 1.8, e); s.pose(thor, P.dive); sky.c.copy(thor.pos).add(V(0, 2, 0)); sky.r = 7 * (1 - u); sky.e = 1;
      thor.root.rotation.y = Math.atan2(fw.x, fw.z); if (Math.random() < 0.8) g.fx.bolt(thor.pos.clone(), thor.pos.clone().add(V(rnd(-3, 3), rnd(2, 8), rnd(-3, 3))), 0xdff5ff, 0.15, 0.5, 0.05, false);
    });
    s.at(7.7, () => s.cam({ pos: () => at(9, 7, 6), look: () => thor.pos.clone().add(V(0, 0.5, 0)), fov: 54, blend: 0.08 }));
    s.at(8.05, () => {
      bigImpact(s, C.clone(), { c1: 0x6fd0ff, c2: 0x2ef296, c3: 0xdffff4, k: 1.15, rubble: 90 }); lightningRing(s, C, 20, [0x7fd8ff, 0x2ef296]);
      s.vfx.dome(C.clone(), 20, 0x2ef296, 0x04301c, 1.8, 'cut', { grow: 0.3, opacity: 0.6 }); s.vfx.glyph(C.clone().setY(0.2), 9, 0x7fd8ff, 'wave', 2.4, { spin: 2 });
      shards(s, C.clone().setY(1), 200, { c1: 0x2ef296, c2: 0xbfe8ff, speed: 14, up: 11, size: 0.3, box: V(2, 1, 2), life: 3 });
      s.sfx.chord([0, 3, 7, 12], 262, 2.2, 'sawtooth', 0.06); s.finish({ kb: 11, up: 13 });
      s.wide(() => C.clone().setY(2.2), 16, 5, 1.2, 55, 0.05);
    });
    s.at(8.4, () => rail(s, [
      { t: 8.4, pos: at(10, 7, 3), look: C.clone().setY(3), fov: 56 },
      { t: 10.4, pos: at(24, 17, 12), look: C.clone().setY(6), fov: 50 },
    ], 0.3));
    s.at(8.8, () => { settle(s, [thor, loki], [at(-6, 3, 0), at(-5, -5, 0)]); grip(s, thor, 'orig'); grip(s, loki, 'orig'); s.pose(loki, P.cross); s.pose(thor, P.stand); g.say2(loki, 'Thấy chưa? Có người giúp rồi đấy.'); });
  },
};

// =====================================================================================================================
// 3 · ODIN + LOKI — BÍ THUẬT SEIÐR & SỤP ĐỔ THỰC TẠI
// =====================================================================================================================
const odinloki: TeamArtDef = {
  id: 'odinloki', name: 'SEIÐR · SỤP ĐỔ THỰC TẠI', vi: 'Vực thẳm lục bảo · xích ảo ảnh · cổ ngữ hiến tế · quạ thần & tử sĩ Valhalla · chiều không gian sụp đổ', style: 'magic',
  desc: 'Odin + Loki: Loki mở vực thẳm và trói bằng xích phân thân, Odin khắc cổ ngữ vàng-đỏ biến ảo ảnh thành sát thương thực, Loki kích nổ gương, Gungnir dẫn quạ thần và tử sĩ Valhalla nghiền nát mục tiêu.',
  members: [['odin'], ['loki']], trigger: { kind: 'field', range: 13, radius: 13, time: 0.7 }, dmg: 150, dur: 10.6, col: [0x2ef296, 0xffd060, 0x080818], authoredFinish: true,
  motif: { notes: [0, 1, 7, 8, 12, 15], base: 147, type: 'sawtooth' },
  startup(s, k) { if (Math.random() < 0.6) s.g.fx.chargeIn(s.c.pos, k > 0.5 ? 0xffd060 : 0x2ef296, 2, 2.6); },
  script(s) {
    if (!s.vars.norseCleanup) { s.vars.norseCleanup = true; s.onExit(() => cleanup(s)); }
    const T = 10.6, odin = who(s, 'odin'), loki = who(s, 'loki'), g = s.g, fw = s.fwd.clone(), rt = s.right.clone(), C = s.origin.clone().setY(0), v = s.v, vars = s.vars as Record<string, any>;
    const at = (f: number, r: number, u: number) => C.clone().addScaledVector(fw, f).addScaledVector(rt, r).setY(u);

    // ------------------------------------------------ MỞ ĐẦU · vực thẳm + phân thân + xích ma pháp
    s.at(0, () => {
      hush(s, 0x3a2a68, 0.55); g.darkA = 0.5; enter(s, loki, at(-8, 4, 0), C); if (odin !== s.c) odin.setVisible(false); else s.show(odin, false, false);
      s.pose(loki, P.cast); s.pose(v, P.hurt); grip(s, loki, 'custom', (m, gl) => weapons.scepter(m, gl, 1.1), [0xd4aa40, 0x2ef296], 2.0);
      s.sfx.rumble(2, 0.4); s.sfx.riser(1.2, 60, 900, 'sawtooth', 0.12);
      rail(s, [{ t: 0, pos: at(-14, 9, 3.4), look: C.clone().setY(1), fov: 56 }, { t: 1.6, pos: at(-9, -10, 2.2), look: () => s.vpos(1.2), fov: 50 }], 0.2);
    });
    s.at(0.3, () => {
      abyss(s, C, 10, T - 0.9, 0x2ef296, 0x1a0a40); s.vfx.particles({ at: C.clone(), n: 380, spread: 'up', speed: 8, life: 1.8, colors: [0x2ef296, 0xa04cff], radius: 8, gravity: -2, swirl: 2 });
      s.vfx.shock(C.clone().setY(0.1), 12, 0x2ef296, 0.9, { ground: true }); s.flash(0.3); s.shake(0.4); s.sfx.boom(1.0);
    });
    s.span(0.5, 1.4, u => { v.pos.y = easeOut(u) * 1.2; s.pose(v, P.bound); });
    const clones = (vars.clones ??= []) as THREE.Vector3[], poses = [P.cross, P.cast, P.castOne];
    s.every(0.8, 2.2, 0.05, i => {
      if (i >= 28) return; const ring = i % 2, a = i / 28 * Math.PI * 2 * 2 + ring * 0.3, r = ring ? 13 : 8.5, pos = C.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
      clones.push(pos); s.pose(loki, poses[i % 3], true);
      s.vfx.replica(loki, 0x2ef296, T - 1.2 - i * 0.05, { opacity: 0.8, upd: (r) => { r.position.copy(pos); r.lookAt(C.x, 0, C.z); r.position.y = Math.abs(Math.sin(s.t * 2 + i)) * 0.15; } });
      g.fx.ring(pos.clone().setY(0.1), 1.4, 0x2ef296, 0.35); if (i % 3 === 0) s.sfx.shimmer(0.3, 2400 + i * 40);
    });
    s.at(2.3, () => s.pose(loki, P.cast));
    const st: ChainState = (vars.st ??= { tight: 0, carve: 0 });
    s.at(1.2, () => chains(s, { n: 12, links: 17, from: i => (clones[(i * 2) % Math.max(1, clones.length)] ?? at(-8, i, 0)).clone().setY(1.5), to: i => s.vpos(0.5 + (i % 4) * 0.4).add(V(Math.cos(i) * 0.35, 0, Math.sin(i) * 0.35)), life: T - 1.4, c1: 0x2ef296, c2: 0xff9a2a, state: st }));
    s.span(1.4, 3.3, u => { st.tight = easeOut(u); });
    s.every(1.5, 3.4, 0.25, () => s.hit(0.012, { sfx: 'light', power: 0.2 }));
    s.span(0.5, 3.4, () => { twirl(s, loki, 6); v.pos.y = 1.2 + Math.sin(s.t * 4) * 0.1; });
    s.at(1.7, () => s.orbit(() => s.vpos(1.4), 12, 5, 0.2, 0.4, 56, 0.4));

    // ------------------------------------------------ DIỄN BIẾN · Odin bước ra từ bóng Yggdrasil, khắc cổ ngữ hiến tế
    s.at(2.7, () => {
      hush(s, 0x201840, 0.65); vars.tree = worldTree(s, C, { limbs: 7, R: 30, h: 23, life: T - 2.8, c1: 0xffd060, leaf: 0x0c4a34, leaf2: 0x2ef296, burning: false });
      s.vfx.glyph(C.clone().setY(0.12), 24, 0x1a4a36, 'tree', T - 3.0, { spin: 0.05 }); s.sfx.gong(65); s.sfx.rumble(1.6, 0.3);
    });
    s.span(2.75, 4.6, u => { if (vars.tree) { vars.tree.grow = easeOut(u); } });
    let ride = (vars.ride ?? null) as RideCtl | null;
    s.at(3.0, () => {
      ride = sleipnir(s, 4.6, { scale: 1.3, body: 0x707a96, glow: 0xffd060 }); vars.ride = ride; ride.gait = 1; ride.pos.copy(at(-28, 12, 0)); s.show(odin, true, false); s.pose(odin, RIDE);
      grip(s, odin, 'custom', (m, gl) => weapons.gungnir(m, gl, 0.8), [0xc6ccd8, 0xffd060], 2.7);
      s.vfx.particles({ at: at(-26, 12, 1.5), n: 300, spread: 'sphere', speed: 6, life: 1.6, colors: [0x120a30, 0x2ef296], size: 0.5, turb: 2 }); s.sfx.drum(5, 0.14, 62);
      s.cam({ pos: () => at(-14, -9, 1.7), look: () => (ride as RideCtl).pos.clone().add(V(0, 3, 0)), fov: 56, blend: 0.4 });
    });
    s.span(3.0, 7.6, u => {
      if (!ride) return; const k = clamp((s.t - 3.0) / 1.5, 0, 1), e = easeOut(k), p = at(-28, 12, 0).lerp(at(-10, 7, 0), e);
      if (s.t > 6.6) p.lerp(at(-16, 6, 4), clamp((s.t - 6.6) / 0.8, 0, 1));
      ride.pos.copy(p); ride.yaw = Math.atan2(fw.x * (1 - 0.0), fw.z) + (k < 1 ? -0.4 * (1 - e) : 0); ride.gait = k < 1 ? 1 : 0.15;
      odin.pos.set(p.x, p.y + ride.saddleY * 0.9, p.z); odin.yaw = ride.yaw; odin.root.rotation.y = ride.yaw; void u;
      s.pose(odin, s.t > 4.5 && s.t < 5.9 ? RIDE_THROW : s.t > 6.6 && s.t < 7.2 ? RIDE_THROW : RIDE);
    });
    s.at(4.4, () => { // sacrificial runes carved into every phantom chain
      for (let j = 0; j < 12; j++) s.at(4.4 + j * 0.1, () => {
        const m = s.vpos(0.9).lerp((clones[(j * 2) % clones.length] ?? C).clone().setY(1.5), 0.45 + (j % 3) * 0.1);
        s.vfx.glyph(m, 0.9, j % 2 ? 0xff3a2a : 0xffd060, 'rune', 3.2, { vertical: true, face: rt, spin: 2 }); g.fx.bolt(tipOf(s, odin), m, 0xffd060, 0.2, 0.5, 0.05, false); g.fx.star(m, 0xffd060, 1.6, 0.14, 6); s.sfx.bell(300 + j * 40, 0.9);
      });
      s.sfx.chord([0, 7, 12, 15], 165, 2.4, 'sawtooth', 0.06);
    });
    s.span(4.4, 5.8, u => { st.carve = u; });
    s.every(5.5, 7.0, 0.3, () => { // illusion becomes real damage
      s.hit(0.035, { sfx: 'heavy', power: 0.6 }); s.vfx.shock(s.vpos(1), 3.6, 0xffb030, 0.35); g.fx.sparks(s.vpos(1), 10, 0xffd060, 9);
      for (let k = 0; k < 3; k++) g.fx.bolt((clones[Math.floor(Math.random() * clones.length)] ?? C).clone().setY(1.5), s.vpos(1), 0xffb030, 0.25, 0.6, 0.06, false);
    });

    // ------------------------------------------------ CAO TRÀO · Loki kích nổ gương từ bên trong, Odin + quạ thần + Valhalla xuyên từ ngoài
    let cage = (vars.cage2 ?? null) as ReturnType<typeof mirrorCage> | null; const sing: SingCtl = (vars.sing ??= { c: C.clone().setY(1.6), r: 0, e: 0 });
    s.at(5.6, () => {
      s.place(loki, at(3, 2.4, 0), C); loki.pos.y = 0; s.pose(loki, P.cast); g.fx.smoke(loki.pos.clone(), 6, 0x2ef296, 1.4, 0.4); s.sfx.shimmer(1, 2600);
      cage = mirrorCage(s, C, { r: 5.6, h: 9, faces: 10, life: T - 5.7, c1: 0x8a4cff, c2: 0x10051e, hot: 0x2ef296 }); vars.cage2 = cage;
      s.cam({ pos: () => loki.pos.clone().addScaledVector(fw, 1.2).add(V(1.4, 1.5, 0)), look: () => s.vpos(1.2), fov: 62, blend: 0.3 });
    });
    s.span(5.65, 6.35, u => { if (cage) cage.build = u; });
    s.at(6.4, () => {
      s.pose(loki, P.castOne); s.sfx.click(); g.say2(loki, '*tách*'); s.flash(0.5); s.sfx.riser(1.2, 60, 2600, 'sawtooth', 0.16); cage?.flashAll(1.5);
      singularity(s, sing, T - 6.5); shards(s, C.clone().setY(5), 220, { c1: 0x8a4cff, c2: 0x2ef296, homing: () => sing.c, life: 1.7, size: 0.28, box: V(7, 4, 7), emissive: 0.9 });
      s.orbit(() => sing.c, 11, 4, 0.5, 0.5, 58, 0.25);
    });
    s.span(6.4, 7.5, u => { sing.r = easeOut(u) * 3.2; sing.e = u; v.pos.y = 1.4 + Math.sin(s.t * 20) * 0.2; s.pose(v, P.hurt); });
    const flock: FlockCtl = (vars.flock ??= { dive: 0, center: C.clone(), spin: 2.2 });
    s.at(6.6, () => {
      s.pose(odin, RIDE_THROW); ravens(s, 14, flock, { life: 2.2, radius: 15, height: 8, named: 2, eye: 0xffd060 });
      valhalla(s, 18, { from: i => C.clone().add(V(Math.cos(i * 0.349) * 26, 0, Math.sin(i * 0.349) * 26)), to: i => C.clone().add(V(Math.cos(i * 0.349) * 1.5, 0, Math.sin(i * 0.349) * 1.5)), start: 6.7, stagger: 0.045, run: 0.75, life: 2.2, color: 0xffd060,
        onArrive: (i, p) => { s.vfx.shock(p.clone().setY(1), 3, 0xffd060, 0.3); g.fx.sparks(p.clone().setY(1.2), 8, 0xffd060, 9); if (i % 3 === 0) s.hit(0.016, { sfx: 'light', power: 0.5 }); } });
      s.sfx.drum(8, 0.1, 80); s.sfx.roar(1.3);
      s.cam({ pos: () => at(-20, 8, 7), look: () => C.clone().setY(2), fov: 58, blend: 0.3 });
    });
    s.span(6.6, 7.4, () => flock.center.copy(C));
    s.span(6.9, 7.45, u => { flock.dive = easeIn(u); });
    s.at(7.0, () => {
      const S = odin.pos.clone().setY(odin.pos.y + 1.7), P1 = sing.c.clone(); vars.S = S; grip(s, odin, 'none'); s.sfx.whoosh(0.4, 3000, 0.5);
      vars.spear = s.vfx.solid((m, gl) => weapons.gungnir(m, gl, 1.0), 0xc6ccd8, 0xffd060, 1.0, (o) => { const u = clamp((s.t - 7.0) / 0.42, 0, 1); aim(o, S.clone().lerp(P1, easeIn(u) * 0.4 + u * 0.6), P1); o.visible = u < 1; }, 0.9);
      s.vfx.ribbon(() => (vars.spear as THREE.Object3D).position.clone(), 0xffe9a0, 0.8, 1.0, { len: 20 });
      s.cam({ pos: () => (vars.spear as THREE.Object3D).position.clone().add(V(rt.x * 8, 4.5, rt.z * 8)).addScaledVector(fw, -2), look: () => P1, fov: 52, blend: 0.1 });
    });
    s.at(7.42, () => { // the lance pierces the mirror-space from outside
      cage?.shatter(1.4); s.stop(0.14); s.flash(0.8); s.shake(0.9); s.sfx.crack(); s.sfx.shimmer(1.6, 3000); s.hit(0.08, { sfx: 'huge', power: 1.3 });
      s.vfx.beam(S3(vars.S), sing.c, 0.8, 0xffffff, 0xffd060, 0.7, { style: 'light' }); g.post.impactFrame(0.06, 0xffd060);
      s.wide(() => sing.c.clone(), 19, 7, 1.2, 60, 0.08);
    });
    s.span(7.5, 8.05, u => { sing.r = lerp(3.2, 0.4, easeIn(u)); sing.e = 1; }); // reality folds into a point
    s.every(7.5, 8.05, 0.08, () => { s.vfx.particles({ at: sing.c, n: 60, spread: 'implode', radius: 9, life: 0.5, colors: [0xffd060, 0x2ef296], size: 0.16 }); });
    s.at(8.05, () => {
      sing.r = 0; s.vfx.shock(sing.c, 24, 0xa04cff, 1.1); s.vfx.shock(sing.c, 15, 0x2ef296, 0.8); s.vfx.shock(sing.c, 9, 0xffd060, 0.6);
      bigImpact(s, C.clone(), { c1: 0xffd060, c2: 0x2ef296, c3: 0xa04cff, k: 1.2, rubble: 100 });
      s.vfx.dome(C.clone(), 21, 0xa04cff, 0x080818, 2.0, 'void', { grow: 0.3, opacity: 0.6 }); s.vfx.glyph(C.clone().setY(0.2), 11, 0xff3a2a, 'rune', 2.6, { spin: -2 });
      shards(s, sing.c.clone(), 260, { c1: 0xffd060, c2: 0x2ef296, speed: 18, up: 9, size: 0.34, box: V(1, 1, 1), life: 3 }); s.sfx.chord([0, 1, 7, 12], 147, 2.4, 'sawtooth', 0.07);
      s.finish({ kb: 11, up: 13 }); s.wide(() => C.clone().setY(2.2), 17, 5.4, 1.4, 56, 0.05);
    });
    s.at(8.4, () => rail(s, [{ t: 8.4, pos: at(10, 7, 3), look: C.clone().setY(3), fov: 56 }, { t: 10.6, pos: at(25, 16, 13), look: C.clone().setY(5), fov: 50 }], 0.3));
    s.at(8.8, () => { settle(s, [odin, loki], [at(-7, -5, 0), at(-5, 5, 0)]); grip(s, odin, 'orig'); grip(s, loki, 'orig'); s.pose(odin, P.stand); s.pose(loki, P.cross); });
  },
};
const S3 = (v: unknown) => (v as THREE.Vector3) ?? V();

// =====================================================================================================================
// 4 · ODIN + THOR + LOKI — HOÀNG HÔN CỦA CÁC VỊ THẦN (RAGNARÖK)
// =====================================================================================================================
const ragnarok: TeamArtDef = {
  id: 'ragnarok', name: 'RAGNARÖK · HOÀNG HÔN CÁC VỊ THẦN', vi: 'Cổng lục bảo · Mjölnir tám hướng · đêm Ragnarök · tơ định mệnh · tam thần hội tụ', style: 'magic', strict: true,
  desc: 'Odin + Thor + Loki (đủ cả ba, 2 vạch): Loki mở tám cổng để Mjölnir đánh từ mọi hướng, đêm Ragnarök và Yggdrasil rực cháy, Odin giăng tơ định mệnh giữa Bifrost, ba thần hội tụ ở tam giác trên không và va chạm làm nứt chiến trường.',
  members: [['thor'], ['odin'], ['loki']], trigger: { kind: 'field', range: 14, radius: 14, time: 0.8 }, dmg: 215, dur: 15.2, col: [0xffb030, 0x38b6ff, 0x2ef296], authoredFinish: true,
  motif: { notes: [0, 3, 7, 12, 15, 19, 24], base: 98, type: 'sawtooth' },
  startup(s, k) { if (Math.random() < 0.8) s.g.fx.chargeIn(s.c.pos, [0xffb030, 0x38b6ff, 0x2ef296][Math.floor(k * 9) % 3], 2, 3); },
  script(s) {
    if (!s.vars.norseCleanup) { s.vars.norseCleanup = true; s.onExit(() => cleanup(s)); }
    const T = 15.2, thor = who(s, 'thor'), odin = who(s, 'odin'), loki = who(s, 'loki'), g = s.g, fw = s.fwd.clone(), rt = s.right.clone(), C = V(0, 0, 0), v = s.v, vars = s.vars as Record<string, any>;
    const at = (f: number, r: number, u: number) => C.clone().addScaledVector(fw, f).addScaledVector(rt, r).setY(u);
    const V0 = (vars.V0 ??= v.pos.clone().setY(0)) as THREE.Vector3;
    const ports: THREE.Vector3[] = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2 + 0.4; return C.clone().add(V(Math.cos(a) * 9, 2.4 + (i % 2) * 1.8, Math.sin(a) * 9)); });
    const victimC = () => v.pos.clone().setY(v.pos.y + 1.2);

    // ------------------------------------------------ MỞ ĐẦU · tám cổng lục bảo, Mjölnir đập từ tám hướng rồi hất tung
    s.at(0, () => {
      hush(s, 0x405a6a, 0.45); g.darkA = 0.35; enter(s, loki, at(-6, 8, 0), V0); enter(s, thor, at(-13, -6, 0), V0); enter(s, odin, at(-16, 9, 0), V0); odin.setVisible(false);
      s.pose(loki, P.cast); s.pose(thor, P.throwBack); s.pose(v, P.hurt); grip(s, thor, 'orig');
      s.vfx.glyph(V0.clone().setY(0.1), 9, 0x2ef296, 'circuit', 3.6, { spin: 1 });
      rail(s, [{ t: 0, pos: at(-17, 10, 3), look: V0.clone().setY(1.4), fov: 56 }, { t: 1.1, pos: at(-8, 6, 2.2), look: () => s.vpos(1.2), fov: 48 }], 0.15);
    });
    ports.forEach((p, i) => s.at(0.3 + i * 0.09, () => { portal(s, p, C.clone().sub(p).setY(0).normalize().setY(-0.1).normalize(), 2.4, 3.4 - i * 0.05); s.sfx.shimmer(0.4, 1800 + i * 150); g.fx.ring(p, 2.6, 0x2ef296, 0.4, p.y, true); }));
    s.at(1.0, () => { s.pose(thor, P.throwFwd); grip(s, thor, 'none'); s.say('Mjölnir!'); s.sfx.riser(0.5, 200, 2600, 'sawtooth', 0.15);
      s.vfx.solid((m, gl) => weapons.mjolnir(m, gl, 1.3), 0xa8b4c8, 0x7fd8ff, 2.8, (o) => {
        const t = s.t - 1.2; o.visible = t > 0 && t < 2.5; if (!o.visible) return;
        const i = Math.floor(t / 0.28), ph = (t - i * 0.28) / 0.28;
        if (i > 7) { // finishing uppercut: smashed up out of the arena
          const u = clamp((t - 8 * 0.28) / 0.25, 0, 1); aim(o, v.pos.clone().setY(v.pos.y + 0.6 - (1 - u) * 1.4), v.pos.clone().setY(v.pos.y + 3), t * 30); return; }
        const a = ports[i], b = victimC(), nxt = ports[(i + 1) % 8];
        if (ph < 0.5) aim(o, a.clone().lerp(b, easeIn(ph / 0.5)), b, t * 34); else aim(o, b.clone().lerp(nxt, easeOut((ph - 0.5) / 0.5)), nxt, t * 34);
      }, 0.8); });
    for (let i = 0; i < 8; i++) s.at(1.2 + i * 0.28 + 0.14, () => { // each strike lands from a new gate; the camera cuts to that gate
      const p = victimC(); s.hit(0.028, { sfx: 'heavy', power: 0.9 }); s.stop(0.04); s.shake(0.5); s.sfx.crack(); g.fx.impact(p, C.clone().sub(ports[i]).normalize(), 1.1, undefined as never);
      g.fx.sparks(p, 12, 0x9fe8ff, 11); s.vfx.shock(p, 2.8, i % 2 ? 0x2ef296 : 0x9fe8ff, 0.3); g.post.shockAt(p, 0.35, 1.8, 0.3); s.pose(v, P.hurt); v.root.rotation.y = i * 0.9 + 0.5; v.pos.y = Math.min(1.2, v.pos.y + 0.15);
      s.cam({ pos: () => ports[i].clone().lerp(victimC(), -0.35).setY(ports[i].y + 0.4), look: () => victimC(), fov: 54, blend: 0.03 }); });
    s.at(3.45, () => { s.flash(0.9); s.stop(0.13); s.shake(1); s.sfx.boom(1.6); g.fx.ring(victimC().setY(0.1), 12, 0xffffff, 0.7); s.vfx.shock(victimC(), 9, 0x9fffd4, 0.7); g.post.impactFrame(0.09, 0xffffff); s.vfx.particles({ at: victimC(), n: 400, spread: 'cone', dir: V(0, 1, 0), cone: 0.5, speed: 18, life: 1.2, colors: [0xffffff, 0x2ef296], size: 0.2 });
      s.cam({ pos: () => at(10, 10, 3), look: () => victimC().setY(victimC().y + 3), fov: 60, blend: 0.1 }); });
    s.span(3.45, 4.3, u => { v.pos.y = lerp(1.2, 16, easeOut(u)); v.root.rotation.y += 0.45; s.pose(v, P.hurt); });

    // ------------------------------------------------ DIỄN BIẾN · đêm Ragnarök, Yggdrasil cháy, Odin giăng tơ định mệnh giữa Bifrost
    s.at(3.5, () => { s.origin.copy(C); hush(s, 0x501410, 0.6); skyDome(s, 1, T - 3.6, 1.2, 1.8); g.darkA = 0.62; s.sfx.gong(55); s.sfx.rumble(2.4, 0.5);
      const tree = worldTree(s, C, { limbs: 14, R: 40, h: 31, life: T - 3.6, c1: 0xff7a20, leaf: 0xff4a10, leaf2: 0xffd060, burning: true }); vars.tree = tree; });
    s.span(3.6, 6.4, u => { if (vars.tree) { vars.tree.grow = easeOut(u); vars.tree.fire = clamp((u - 0.35) * 1.6, 0, 1); } });
    s.at(4.0, () => { bifrostVortex(s, C.clone().setY(16), 9.5, T - 4.2, vars.bsp = { spin: 1 }); s.sfx.chord([0, 7, 12, 19], 98, 3, 'sawtooth', 0.06); });
    s.span(4.3, 6.5, () => { v.pos.y = 16 + Math.sin(s.t * 2) * 0.6; v.root.rotation.y += 0.04; s.pose(v, P.float); });
    s.at(4.2, () => rail(s, [
      { t: 4.2, pos: at(-20, 8, 2), look: () => victimC(), fov: 64 }, { t: 6.4, pos: at(-5, 24, 6), look: () => victimC(), fov: 60 }, { t: 7.8, pos: at(15, 20, 12), look: () => victimC().setY(16), fov: 66 },
    ], 0.25));
    let ride = (vars.ride ?? null) as RideCtl | null;
    s.at(4.5, () => {
      ride = sleipnir(s, 6.0, { scale: 1.3, body: 0x8a94b0, glow: 0xffb030 }); vars.ride = ride; ride.gait = 1; s.show(odin, true, true); s.pose(odin, RIDE); grip(s, odin, 'custom', (m, gl) => weapons.gungnir(m, gl, 0.8), [0xc6ccd8, 0xffb030], 2.7);
      s.vfx.ribbon(() => (ride as RideCtl).pos.clone().add(V(0, 1.8, 0)), 0xffd060, 1.5, 5.4, { len: 50 }); s.sfx.drum(8, 0.12, 60);
    });
    s.span(4.5, 10.5, u => {
      if (!ride) return; const t = s.t - 4.5, a = t * 0.9 + 3.2, rad = lerp(22, 17, clamp(t / 3, 0, 1)), h = 12 + Math.sin(t * 1.3) * 3 + t * 0.6;
      const p = victimC().setY(0).add(V(Math.cos(a) * rad, h, Math.sin(a) * rad)); const ahead = V(Math.cos(a + 0.2) * rad, 0, Math.sin(a + 0.2) * rad);
      ride.pos.copy(p); ride.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); ride.gait = 1; void ahead;
      odin.pos.set(p.x, p.y + ride.saddleY * 0.9, p.z); odin.yaw = ride.yaw; odin.root.rotation.y = ride.yaw; s.pose(odin, t > 1.2 && t < 3 ? RIDE_CAST : RIDE); void u;
    });
    const fate: ChainState = (vars.fate ??= { tight: 0, carve: 0 });
    s.at(5.4, () => { // threads of fate: golden strands from a rune-ring to the captive, and a web of light between the nodes
      const nodes = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return C.clone().add(V(Math.cos(a) * 15, 8 + (i % 3) * 5, Math.sin(a) * 15)); });
      chains(s, { n: 10, links: 20, from: i => nodes[i], to: () => victimC().add(V(0, 0.3, 0)), life: T - 5.6, c1: 0xffd060, c2: 0xff5030, state: fate });
      nodes.forEach((n, i) => { const m = nodes[(i + 3) % 10]; s.vfx.beam(n, m, 0.07, 0xffffff, 0xffd060, T - 5.8, { style: 'light' }); s.vfx.glyph(n, 1.8, 0xffd060, 'rune', T - 5.8, { vertical: true, face: C.clone().sub(n).normalize(), spin: i % 2 ? 1 : -1 }); });
      s.vfx.glyph(C.clone().setY(0.2), 18, 0xffd060, 'rune', T - 5.8, { spin: 0.2 }); s.sfx.chord([0, 5, 7, 12], 131, 3, 'triangle', 0.06);
    });
    s.span(5.5, 8.2, u => { fate.tight = easeOut(u); fate.carve = u; });
    s.every(5.8, 8.2, 0.4, () => { s.hit(0.012, { sfx: 'light', power: 0.3 }); g.fx.bolt(odin.pos.clone().setY(odin.pos.y + 1.5), victimC(), 0xffd060, 0.3, 0.6, 0.06, true); });

    // ------------------------------------------------ CAO TRÀO · tam giác thần lực
    const R = 17, HT = 31, cen = () => C.clone().setY(18);
    const vert = (k: number) => { const a = Math.atan2(fw.x, fw.z) + k * Math.PI * 2 / 3 + Math.PI; return C.clone().add(V(Math.cos(a) * R, HT, Math.sin(a) * R)); };
    const vL = vert(0), vO = vert(1), vT = vert(2);
    const sing: SingCtl = (vars.sing ??= { c: vL.clone().add(V(0, 3, 0)), r: 0, e: 0 }), cloud: CloudCtl = (vars.cloud ??= { c: vT.clone().add(V(0, 2, 0)), r: 0.01, e: 0, spin: 1 });
    s.at(8.0, () => {
      hush(s, 0x180a24, 0.7); (vars.bsp as { spin: number }).spin = 3;
      enter(s, loki, vL, cen()); enter(s, thor, vT, cen()); loki.pos.copy(vL); thor.pos.copy(vT); loki.root.visible || s.show(loki, true); s.pose(loki, P.cast); s.pose(thor, P.cast);
      grip(s, thor, 'custom', (m, gl) => weapons.stormbreaker(m, gl, 0.9), [0x9aa8c8, 0x7fd8ff], 1.9); grip(s, loki, 'custom', (m, gl) => weapons.scepter(m, gl, 1.2), [0xd4aa40, 0x2ef296], 2.2);
      [[vL, vO, 0x2ef296], [vO, vT, 0xffd060], [vT, vL, 0x38b6ff]].forEach(([a, b, c]) => s.vfx.beam(a as THREE.Vector3, b as THREE.Vector3, 0.14, 0xffffff, c as number, 4.2, { style: 'light' }));
      s.vfx.glyph(C.clone().setY(0.25), 15, 0xffffff, 'star', T - 8.4, { spin: 0.3 }); s.sfx.riser(1.8, 60, 1800, 'sawtooth', 0.15); s.sfx.thunder(1.4);
      s.cam({ pos: () => C.clone().add(V(0, 1.2, 0)).addScaledVector(fw, -2), look: () => cen(), fov: 74, blend: 0.4 });
    });
    s.span(8.0, 8.9, u => {
      const e = easeOut(u); ride && (ride.gait = 0.5);
      if (ride) { const p = V().copy(vO).lerp(ride.pos, 1 - e); ride.pos.copy(p); odin.pos.set(p.x, p.y + ride.saddleY * 0.9, p.z); }
      [loki, thor].forEach((p, i) => { const tgt = i ? vT : vL; p.pos.lerp(tgt, 0.2); p.root.rotation.y = p.yaw = Math.atan2(C.x - p.pos.x, C.z - p.pos.z); });
      sing.r = e * 1.2; cloud.r = e * 4;
    });
    s.span(8.9, 11.0, u => { // each god charges: void / Valhalla / storm
      sing.r = 1.2 + u * 2.4; sing.e = u; cloud.r = 4 + u * 5; cloud.e = u; cloud.spin = 2 + u * 6;
      if (ride) { ride.pos.copy(vO); ride.gait = 0.4; odin.pos.set(vO.x, vO.y + ride.saddleY * 0.9, vO.z); odin.yaw = ride.yaw = Math.atan2(C.x - vO.x, C.z - vO.z); odin.root.rotation.y = ride.yaw; }
      v.pos.y = 18 + Math.sin(s.t * 14) * 0.3; s.pose(v, P.float); twirl(s, loki, 8);
    });
    s.at(8.4, () => { singularity(s, sing, 5.6, 0x2ef296, 0xa04cff); stormCloud(s, cloud, 5.2, 0x28406a, 0x9fe8ff); });
    const flock: FlockCtl = (vars.flock ??= { dive: 0, center: V(), spin: 2.4 });
    s.at(9.0, () => { s.pose(odin, RIDE_CAST); ravens(s, 12, flock, { life: 2.8, radius: 6, height: 2, named: 2, eye: 0xffd060 }); s.sfx.chord([0, 7, 12, 16], 196, 2.5, 'triangle', 0.07);
      valhalla(s, 16, { from: i => vO.clone().add(V(Math.cos(i * 0.39) * 5, -1 - (i % 4), Math.sin(i * 0.39) * 5)), to: i => vO.clone().add(V(Math.cos(i * 0.39) * 3.4, 3 + (i % 4) * 0.4, Math.sin(i * 0.39) * 3.4)), start: 9.0, stagger: 0.08, run: 0.6, life: 2.6, color: 0xffd060 }); });
    s.span(9.0, 11.2, () => flock.center.copy(vO));
    s.every(8.9, 11.2, 0.18, () => { s.vfx.particles({ at: cloud.c, n: 100, spread: 'implode', radius: 12, life: 0.8, colors: [0xbfe8ff, 0xffffff], size: 0.2 }); s.vfx.particles({ at: sing.c, n: 100, spread: 'implode', radius: 9, life: 0.8, colors: [0x2ef296, 0xa04cff], size: 0.2 });
      g.fx.bolt(cloud.c, cloud.c.clone().add(V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9))), 0x9fe8ff, 0.2, 0.7, 0.07, true); });
    s.at(9.2, () => rail(s, [
      { t: 9.2, pos: () => C.clone().add(V(0, 1.2, 0)).addScaledVector(fw, -2), look: () => cen(), fov: 74 }, { t: 10.2, pos: () => cen().addScaledVector(rt, 24).addScaledVector(fw, -4).setY(30), look: () => cen(), fov: 56 },
      { t: 11.3, pos: () => cen().addScaledVector(rt, 18).addScaledVector(fw, 14).setY(26), look: () => cen(), fov: 50 },
    ], 0.2));
    s.at(11.0, () => { s.slow(0.35, 0.7); s.sfx.silence(); g.post.setGrade(0x000000, 0.8); [loki, odin, thor].forEach(p => s.face(p, cen())); });
    s.at(11.55, () => { // the three arrows of divinity are released together
      s.slow(1, 0.01); s.grade(0xffffff, 0.2); s.sfx.riser(0.4, 200, 4000, 'sawtooth', 0.2); s.flash(0.4);
      const tgt = victimC(); vars.tgt = tgt;
      s.vfx.beam(sing.c, tgt, 1.6, 0xe8ffe0, 0xa04cff, 0.9, { style: 'void' }); s.vfx.beam(cloud.c, tgt, 1.9, 0xdff5ff, 0x1a70ff, 0.9, { style: 'plasma' });
      vars.spear = s.vfx.solid((m, gl) => weapons.gungnir(m, gl, 1.6), 0xffe0a0, 0xffb030, 1.0, (o) => { const u = clamp((s.t - 11.55) / 0.45, 0, 1); aim(o, vO.clone().lerp(tgt, easeIn(u)), tgt); o.visible = u < 1; }, 1.2);
      s.vfx.ribbon(() => (vars.spear as THREE.Object3D).position.clone(), 0xffd060, 1.4, 0.9, { len: 22 }); s.vfx.beam(vO, tgt, 0.5, 0xffffff, 0xffd060, 0.6, { style: 'light' });
      s.cam({ pos: () => tgt.clone().add(V(0, 0, 0)).addScaledVector(rt, 14).addScaledVector(fw, -6).setY(tgt.y + 3), look: () => tgt, fov: 54, blend: 0.1 });
    });
    s.at(12.0, () => { // collision of three divinities: the arena cracks
      const tgt = vars.tgt as THREE.Vector3, ground = C.clone();
      s.flash(1); s.stop(0.22); s.shake(1.2); g.post.impactFrame(0.14, 0xffffff); s.sfx.boom(2.6); s.sfx.thunder(1.6); s.sfx.crack(); s.hit(0.1, { sfx: 'huge', power: 1.6 });
      s.vfx.orb(tgt.clone(), 6, 0xffffff, 0xffb030, 1.4, { style: 2, grow: 0.15 }); s.vfx.orb(tgt.clone(), 9, 0x2ef296, 0xa04cff, 1.2, { style: 1, grow: 0.2 }); s.vfx.orb(tgt.clone(), 11, 0x38b6ff, 0x061428, 1.0, { style: 0, grow: 0.25 });
      for (const [r, c, d] of [[14, 0x2ef296, 0], [20, 0xffb030, 0.12], [26, 0x38b6ff, 0.24]] as [number, number, number][]) s.vfx.shock(tgt.clone(), r, c, 0.9 + d, { delay: d });
      bifrostBeam(s, tgt.clone().setY(0), tgt.clone().setY(80), 4.5, 2.4); bifrostBeam(s, tgt.clone(), ground.clone().setY(0), 3.2, 1.8);
      bigImpact(s, ground, { c1: 0xffb030, c2: 0x38b6ff, c3: 0x2ef296, k: 1.7, rubble: 320 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; g.fx.crack(ground.clone().add(V(Math.cos(a) * 9, 0, Math.sin(a) * 9)), 8, [0xffb030, 0x38b6ff, 0x2ef296][i % 3]); g.world.deform(Math.cos(a) * 12, Math.sin(a) * 12, 7, 1.1, 3.4, 'dent'); }
      s.vfx.dome(ground.clone(), 32, 0xffb030, 0x1a0800, 2.6, 'tree', { grow: 0.4, opacity: 0.6 }); s.vfx.dome(ground.clone(), 38, 0x38b6ff, 0x061428, 2.4, 'rune', { grow: 0.5, opacity: 0.5 }); s.vfx.dome(ground.clone(), 26, 0x2ef296, 0x041810, 2.2, 'void', { grow: 0.3, opacity: 0.55 });
      shards(s, tgt.clone(), 360, { c1: 0xffb030, c2: 0x2ef296, speed: 22, up: 12, size: 0.38, box: V(2, 2, 2), life: 3.4 }); s.sfx.chord([0, 3, 7, 12, 19], 98, 3.2, 'sawtooth', 0.08);
      v.pos.y = Math.max(v.pos.y, 6); s.finish({ kb: 14, up: 16 });
      s.wide(() => C.clone().setY(8), 26, 12, 1.2, 62, 0.05);
    });
    s.span(12.0, 12.6, u => { (vars.bsp as { spin: number }).spin = 3 - 2 * u; v.pos.y = lerp(v.pos.y, 0, easeIn(u) * 0.6); });
    s.at(12.5, () => { settle(s, [thor, odin, loki], [at(-6, 5, 0), at(-9, -4, 0), at(-4, -7, 0)]); grip(s, thor, 'orig'); grip(s, loki, 'orig'); grip(s, odin, 'orig'); [thor, odin, loki].forEach(p => s.pose(p, P.stand)); });
    s.at(12.6, () => rail(s, [
      { t: 12.6, pos: at(14, 9, 5), look: C.clone().setY(3), fov: 58 }, { t: 14.0, pos: at(26, 17, 11), look: C.clone().setY(5), fov: 54 }, { t: 15.2, pos: at(36, 26, 20), look: C.clone().setY(8), fov: 50 },
    ], 0.3));
  },
};

export const NORSE_COMBOS: TeamArtDef[] = [ragnarok, odinthor, thorloki, odinloki];
void ease;
