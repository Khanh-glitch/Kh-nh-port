import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, easeOut, ease } from './kit';
import { merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { Player } from '../player';
import { SukanaFx, buildShrine } from './sukanaFx';

/**
 * PHỤC MA ĐOẠN GIỚI — the upgraded Sukana R (3v3).   dur 8.7 s
 *
 *  0.00  Áp bức      low lens under his chin; the curse tide wells black-red at his feet, five cursed flames rise
 *  0.95  Kết ấn      lens drops to the hands; a one-handed seal; the star sigil flares
 *  1.85  Điện thờ    the skull shrine tears up out of the floor behind him (over-the-victim-shoulder reveal)
 *  3.00  Bão trảm    razor web: unseen cuts (hairline tell → screen tears) interleaved with seen blades, floor slabs
 *                    shredded with real momentum, wrist-flick cadence tightening 0.09 → 0.04 s, camera cut on every beat
 *  4.55  Lưới trảm   a geometric lattice is drawn across two planes…
 *  5.25  …and snaps shut: space shatters
 *  5.70  Khai.       silence, victim drops, fire gathers in one hand
 *  6.55  Hỏa Tiễn    side-whip, arrow
 *  6.95  Bùng nổ     white frame → fire / black curse smoke columns, fissures, debris, ash. 8.7 hand back to gameplay.
 */
export const SUKANA_DUR = 8.7;
const RED = 0xff2a18, BLOOD = 0xb01020, EMB = 0xffa24a, HOTW = 0xffe6c0;

const STAND: Pose = merge(P.stand, torso(0.05, 0.1), { head: [0.18, 0, 0.1], armL: [0.08, 0, 0.18], armR: [0.08, 0, -0.18] });
const SEAL: Pose = merge(P.stand, torso(0, 0.12), { armR: [-1.05, 0.85, -0.1], elbowR: [-1.75, 0, 0], armL: [-1.0, -0.85, 0.1], elbowL: [-1.75, 0, 0], head: [0.12, 0, 0] });
const RISE: Pose = merge(P.stand, torso(0, -0.18), { armR: [-1.6, 0.3, -0.5], elbowR: [-0.5, 0, 0], handR: [0.6, 0, 0], armL: [0.1, 0, 0.2], head: [-0.15, 0, 0] });
const FLICK_A: Pose = merge(STAND, torso(0.1, 0.12), { armR: [-0.95, 0.5, -0.25], elbowR: [-0.9, 0, 0], handR: [0.55, 0, 0.1] });
const FLICK_B: Pose = merge(STAND, torso(-0.1, 0.12), { armR: [-0.5, 0.05, -0.4], elbowR: [-0.45, 0, 0], handR: [-0.45, 0, 0.3] });
const VICTIM: Pose[] = [P.hurt, P.bound, P.armsWide, P.float];

interface Q { t: number; fn: () => void }
interface Vars { fx: SukanaFx; q: Q[]; shear: { t: number; s: number }; restoreBody: () => void; volleys: number }

function hand(c: Player, side: 'R' | 'L') {
  const m = (c as unknown as { tvm?: { fistR?: THREE.Object3D; fistL?: THREE.Object3D } }).tvm, n = side === 'R' ? m?.fistR : m?.fistL;
  return n ? n.getWorldPosition(V()) : c.center();
}

export function sukanaScript(s: ArtScene) {
  const { c, v, g } = s, full = g.post.cinematic;
  const Pt = () => s.vpos(1.1);
  const vars = s.vars as unknown as Vars;
  const later = (t: number, fn: () => void) => vars.q.push({ t, fn });
  const fx = () => vars.fx;

  if (vars.q) for (let i = vars.q.length - 1; i >= 0; i--) { const e = vars.q[i]; e.t -= s.dt; if (e.t <= 0) { vars.q.splice(i, 1); e.fn(); } }

  // ---- ambient grade through the storm; darkness is released by the explosion
  if (s.t < 6.95) { g.darkA = Math.max(g.darkA, 0.24); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.35); }

  // ---------------------------------------------------------------------------------------------- 0.00 stage
  s.at(0, () => {
    vars.q = []; vars.shear = { t: 0, s: 1 }; vars.volleys = 0;
    const b = v.rig.body, lean = b.rotation.z, shift = b.position.x;
    vars.restoreBody = () => { b.rotation.z = lean; b.position.x = shift; };
    const f = vars.fx = new SukanaFx(g, s.vfx); f.floor = (p) => c.floorAt(p);
    s.onExit(() => { vars.restoreBody(); f.dispose(); });
    s.place(c, s.rel(-6.5, 0, 0), s.origin); s.face(v, c.pos); s.face(c, v.pos);
    s.pose(c, STAND, true); s.pose(v, P.bound, true);
    s.grade(0x3a0608, 0.4);
    s.sfx.gong(52); s.sfx.riser(1.8, 50, 420, 'sawtooth', 0.12);
    const foot = c.pos.clone().setY(c.floorAt());
    f.inkPool(foot, 5.2, 6.6);
    s.vfx.glyph(foot.clone().setY(foot.y + 0.07), 3.6, RED, 'cut', 3.6, { spin: 1.3 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.4; f.flame(foot.clone().add(V(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4)), 0.85, 3.6 + (i % 2), 2.6 - i * 0.1, { delay: 0.1 + i * 0.12, dark: 0.6, speed: 1.6, taper: 0.4 }); }
    s.vfx.particles({ at: foot.clone().setY(foot.y + 0.1), n: 160, spread: 'ring', radius: 3.4, life: 1.6, speed: 3, colors: [EMB, BLOOD], gravity: -4, size: 0.12 });
  });
  s.span(0, 0.95, (u) => { s.shake(0.04 + u * 0.1); });
  s.at(0, () => s.cam({ pos: () => s.cpos(0).addScaledVector(s.fwd, 4.8 - s.t * 0.35).addScaledVector(s.right, 1.2).setY(0.35), look: () => s.cpos(2.3), fov: 40, blend: 0 }));
  s.every(0.15, 0.95, 0.12, () => { const a = Math.random() * 6.28; fx().chunk(c.pos.clone().add(V(Math.cos(a) * 3, 0.1, Math.sin(a) * 3)), 3, { speed: 3, up: 3.5, size: [0.15, 0.3], life: 1.6 }); });

  // ---------------------------------------------------------------------------------------------- 0.95 seal
  s.at(0.95, () => {
    s.pose(c, SEAL); s.sfx.slash(0.8);
    const mid = () => hand(c, 'R').lerp(hand(c, 'L'), 0.5);
    s.cam({ pos: () => mid().addScaledVector(s.fwd, 1.55).addScaledVector(s.right, 0.55).setY(mid().y + 0.12), look: () => mid(), fov: 34, blend: 0.18 });
    s.vfx.orb(() => mid(), 0.28, RED, BLOOD, 0.95, { style: 3, grow: 0.5 });
    s.vfx.glyph(mid(), 1.5, RED, 'star', 0.95, { vertical: true, face: s.fwd.clone().negate(), spin: 3 });
  });
  s.every(0.95, 1.85, 0.05, () => g.fx.chargeIn(hand(c, 'R'), EMB, 3, 2.0));
  s.at(1.55, () => { s.sfx.riser(0.4, 200, 2400, 'square', 0.1); g.post.impactFrame(0.05, RED); s.flash(0.35); });

  // ---------------------------------------------------------------------------------------------- 1.85 shrine
  s.at(1.8, () => {
    s.pose(c, RISE);
    const sh = buildShrine(), grp = sh.group, yaw = Math.atan2(s.fwd.x, s.fwd.z);
    const base = c.pos.clone().addScaledVector(s.fwd, -8.2).setY(c.floorAt());
    grp.rotation.set(0, yaw, 0); grp.scale.setScalar(1.0);
    const life = 5.15;
    s.vfx.attach(grp, life, (k) => {
      const age = (1 - k) * life, rise = easeOut(Math.min(1, age / 0.95)), out = THREE.MathUtils.smoothstep(age, life - 0.55, life);
      grp.position.set(base.x + (Math.random() - 0.5) * 0.08 * (1 - rise), base.y - 12 * (1 - rise) - out * 5, base.z + (Math.random() - 0.5) * 0.08 * (1 - rise));
      const op = Math.min(1, age * 2.6) * (1 - out); sh.ink.opacity = sh.bone.opacity = sh.glow.opacity = op * 0.97;
      sh.glow.color.setRGB(3.2 + Math.sin(age * 24) * 0.5, 0.3, 0.14);
    });
    s.sfx.boom(1.6); s.sfx.stone();
    s.shake(0.9); s.stop(0.06);
    fx().chunk(base.clone().addScaledVector(s.fwd, 4), full ? 46 : 20, { speed: 9, up: 9, size: [0.3, 0.9], hot: 0.2, life: 2.4 });
    g.world.deform(base.x, base.z, 8, 0.9, 5, 'dent'); g.world.blast(base, 10, 10);
    s.vfx.shock(base.clone().setY(base.y + 0.1), 14, RED, 0.9, { ground: true });
    g.post.shockAt(base.clone().setY(base.y + 3), 1.2, 1.3, 0.7);
    for (const sx of [-1, 1]) fx().flame(base.clone().add(s.right.clone().multiplyScalar(sx * 7.6)).addScaledVector(s.fwd, 4.6), 1.1, 5, 3.6, { delay: 0.5, dark: 0.7 });
  });
  // Keep the near figure as the scale reference for the roof rising behind him.
  s.at(1.85, () => s.cam({ pos: () => s.rel(4.6, 2.0, 1.0), look: () => c.pos.clone().addScaledVector(s.fwd, -4.2).setY(c.pos.y + 5.0 + s.t * 0.1 - 1.8), fov: 66, blend: 0.12 }));
  s.every(1.9, 2.9, 0.1, () => { const a = c.pos.clone().addScaledVector(s.fwd, -8 + Math.random() * 3).add(V((Math.random() - 0.5) * 12, 0.1, 0)); fx().chunk(a, 2, { speed: 4, up: 6, size: [0.2, 0.5], life: 1.8 }); });
  s.at(2.75, () => { s.pose(c, FLICK_A); s.sfx.riser(0.5, 80, 1200, 'sawtooth', 0.1); });
  s.at(2.82, () => s.cam({ pos: () => s.cpos(0).addScaledVector(s.fwd, 0.9).addScaledVector(s.right, 0.7).setY(c.pos.y + 1.55), look: () => Pt(), fov: 46, blend: 0.14 }));

  // ---------------------------------------------------------------------------------------------- victim suspension
  s.span(2.9, 5.7, (u) => {
    if (s.finished) return;
    v.pos.y = easeOut(Math.min(1, u * 1.6)) * 1.15 + Math.sin(s.t * 33) * 0.04 * u;
    v.root.rotation.y += s.dt * (1.2 + u * 5);
    const b = v.rig.body, sh = vars.shear;
    if (sh.t > 0) { sh.t -= s.dt; const kk = Math.max(0, sh.t / 0.16); b.rotation.z = Math.sin(kk * 3.1) * 0.3 * sh.s; b.position.x = Math.sin(kk * 3.1) * 0.2 * sh.s; }
  });

  // ---------------------------------------------------------------------------------------------- 3.00 slash storm
  const AX = [V(1, 0, 0), V(0, 1, 0), V(1, 1, 0), V(1, -1, 0), V(0, 1, 1), V(0, 1, -1), V(1, 0, 1), V(1, 0, -1), V(1, 1, 1), V(1, -1, 1), V(-1, 1, 1), V(0.4, 1, 0.2), V(1, 0.2, 0.5)];
  const volley = (u: number) => {
    const P0 = Pt(), n = 2 + (u > 0.4 ? 1 : 0) + (u > 0.8 ? 1 : 0), i = vars.volleys++;
    s.pose(c, i % 2 ? FLICK_A : FLICK_B); s.pose(v, VICTIM[i % VICTIM.length]);
    // This flinch moves the real rig, so it must not use the particle RNG.
    vars.shear.t = 0.16; vars.shear.s = i % 2 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const local = AX[Math.floor(Math.random() * AX.length)];
      const ax = s.fwd.clone().multiplyScalar(local.z).addScaledVector(s.right, local.x).setY(local.y).add(V(Math.random() * 0.3 - 0.15, Math.random() * 0.3 - 0.15, Math.random() * 0.3 - 0.15)).normalize();
      const L = (5.5 + Math.random() * 4.5) * (Math.random() < 0.16 ? 1.8 : 1);
      const mid = P0.clone().add(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2.6));
      const a = mid.clone().addScaledVector(ax, -L / 2), b = mid.clone().addScaledVector(ax, L / 2);
      if (Math.random() < 0.58) { fx().slash(a, b, { life: 0.34 + Math.random() * 0.2, w: 0.4 + Math.random() * 0.25 }); if (Math.random() < 0.35) g.post.cutLine(a, b, 0.3, 0.035 + u * 0.02); }
      else { fx().slash(a, b, { ghost: true, life: 0.13 }); later(0.1, () => { g.post.cutLine(a, b, 0.34, 0.045); fx().slash(a, b, { life: 0.22, w: 0.16 }); }); }
      // matter the blade passed through
      g.fx.glow.spawn(mid.x, mid.y, mid.z, ax.x * 16, ax.y * 16 + 2, ax.z * 16, 0.28, 0.07, k % 2 ? EMB : 0xffffff, 8, 3, { kind: 3, hdr: 2.8, heat: 1 });
      g.fx.glow.spawn(mid.x, mid.y, mid.z, -ax.x * 16, -ax.y * 16 + 2, -ax.z * 16, 0.28, 0.07, EMB, 8, 3, { kind: 3, hdr: 2.8, heat: 1 });
    }
    // floor shredded: the slash's shadow cuts the stone
    if (i % 2 === 0 || u > 0.6) {
      const ang = Math.random() * Math.PI, d = V(Math.cos(ang), 0, Math.sin(ang)), at = s.origin.clone().add(V((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), Lg = 5 + Math.random() * 4;
      const fl = g.world.limit ? at.y : 0; at.y = c.floorAt(at) + fl * 0;
      fx().slash(at.clone().addScaledVector(d, -Lg / 2), at.clone().addScaledVector(d, Lg / 2), { flat: true, life: 2.4, w: 0.3, hot: 0xff1a10 });
      g.world.deform(at.x, at.z, 1.6, 0.22, 3, 'dent'); g.world.tint(at.x, at.z, 1.0, 0x120000, 0.9, 0.03);
      fx().chunk(at, full ? 5 : 3, { speed: 6.5, up: 7, size: [0.25, 0.6], hot: 0.35, life: 2.4 });
    }
    s.vfx.particles({ at: P0, n: full ? 46 : 22, speed: 14, life: 0.7, colors: [0xff3322, 0x6a0010], gravity: 16, size: 0.18 });
    s.hit(0.011, { sfx: 'light', power: 0.35 });
    if (i % 2 === 0) s.sfx.slash(1.2 + Math.random() * 0.8);
    if (i % 4 === 1) s.stop(0.025);
    s.shake(0.12 + u * 0.22);
    if (i % 3 === 0) g.post.shockAt(P0, 0.5, 1.2, 0.3);
  };
  s.every(3.0, 4.2, 0.09, () => volley(0.0 + (s.t - 3.0) / 3));
  s.every(4.2, 5.0, 0.06, () => volley(0.35 + (s.t - 4.2) / 2));
  s.every(5.0, 5.52, 0.04, () => volley(0.85));

  // The storm tightens: moving side angle → geometry of the cut from above →
  // reaction insert → a wide breath before Khai. No cut per individual slash.
  s.at(3.0, () => s.orbit(() => Pt(), 4.3, 1.1, 0.4, 1.7, 50, 0.05));

  s.at(4.25, () => s.low(() => s.origin.clone(), 6.5, 1.2, 46, 0.04));


  s.at(3.45, () => s.top(() => Pt(), 11, 62, 0.04));
  s.at(3.85, () => s.cam({ pos: () => s.cpos(0).addScaledVector(s.fwd, -2.4).addScaledVector(s.right, 0.95).setY(c.pos.y + 1.95), look: () => Pt(), fov: 44, blend: 0.05 }));
  s.at(4.6, () => s.cam({ pos: () => Pt().addScaledVector(s.fwd, -2.3).addScaledVector(s.right, 0.5).setY(Pt().y + 0.35 + Math.sin(s.t * 40) * 0.03), look: () => Pt().add(V(0, 0.15, 0)), fov: 34, blend: 0.03 }));
  s.at(4.9, () => s.wide(() => Pt(), 13, 3.2, 0.95, 60, 0.04));
  s.at(5.2, () => s.orbit(() => Pt(), 7.5, 2.4, 2.0, -2.8, 56, 0.04));
  // ---------------------------------------------------------------------------------------------- 4.55 lattice
  s.at(4.55, () => {
    s.sfx.riser(0.7, 120, 2800, 'sawtooth', 0.12); s.pose(c, RISE);
    const P0 = Pt(), up = V(0, 1, 0), lines: [THREE.Vector3, THREE.Vector3][] = [];
    const spanLine = (c0: THREE.Vector3, dir: THREE.Vector3, L: number) => lines.push([c0.clone().addScaledVector(dir, -L / 2), c0.clone().addScaledVector(dir, L / 2)]);
    for (let i = -3; i <= 3; i++) { spanLine(P0.clone().addScaledVector(s.right, i * 0.7), up, 7.5); spanLine(P0.clone().add(V(0, i * 0.55, 0)), s.right, 7.5); }
    for (let i = -2; i <= 2; i++) { spanLine(P0.clone().addScaledVector(s.fwd, i * 0.8), up, 7.5); spanLine(P0.clone().add(V(0, i * 0.7, 0)), s.fwd, 7.5); }
    lines.forEach(([a, b], i) => later(i * 0.026, () => { fx().slash(a, b, { life: 0.78 - i * 0.02, w: 0.2, hot: 0xff1a10 }); if (i % 5 === 0) g.post.cutLine(a, b, 0.4, 0.03); if (i % 3 === 0) s.sfx.slash(1.8); }));
  });
  s.at(5.28, () => {
    const P0 = Pt(); s.pose(c, SEAL);
    g.post.impactFrame(0.11, 0xffffff); s.flash(0.95); s.stop(0.12); s.shake(1.1); s.sfx.crack(); s.sfx.boom(1.4);
    g.post.shockAt(P0, 1.4, 1.5, 0.7);
    s.vfx.shards(P0, 52, 0xffd0c0, 15, 1.3, { kind: 'crystal', emissive: 0xff2010, size: 1.6 });
    s.vfx.particles({ at: P0, n: full ? 320 : 140, speed: 18, life: 0.9, colors: [RED, BLOOD], gravity: 14, size: 0.2 });
    fx().chunk(s.origin.clone(), full ? 60 : 24, { speed: 11, up: 9, size: [0.25, 0.7], hot: 0.4, life: 2.8 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.5, d = V(Math.cos(a), 0, Math.sin(a)); const o = s.origin.clone().setY(c.floorAt(s.origin) + 0.05); fx().slash(o.clone().addScaledVector(d, 0.6), o.clone().addScaledVector(d, 7 + Math.random() * 3), { flat: true, life: 2.2, w: 0.38, hot: 0xff1a10 }); }
    s.hit(0.09, { sfx: 'heavy', power: 1 }); g.world.deform(s.origin.x, s.origin.z, 4, 0.5, 4, 'dent'); g.world.blast(s.origin, 9, 10);
  });

  // ---------------------------------------------------------------------------------------------- 5.70 "Khai."
  s.at(5.62, () => {
    s.pose(c, P.throwBack); s.say('Khai.'); s.sfx.fire(1); s.sfx.riser(0.9, 90, 700, 'sawtooth', 0.12);
    s.pose(v, P.down); g.slowScale = 0.35; g.slowT = 0.4;
    s.cam({ pos: () => s.cpos(0).addScaledVector(s.fwd, 4.0 - (s.t - 5.7) * 0.5).addScaledVector(s.right, -1.2).setY(c.pos.y + 0.95), look: () => s.cpos(1.55), fov: 36, blend: 0.1 });
    s.vars.fireOrb = s.vfx.orb(() => hand(c, 'R'), 0.9, EMB, RED, 0.95, { style: 3, grow: 0.9 });
  });
  s.span(5.7, 6.5, (u) => { if (!s.finished) v.pos.y = lerp(v.pos.y, 0, Math.min(1, s.dt * 6)); void u; });
  s.every(5.7, 6.55, 0.035, () => { g.fx.chargeIn(hand(c, 'R'), EMB, 3, 2.6); });
  s.every(5.75, 6.55, 0.28, () => fx().flame(hand(c, 'R').setY(c.floorAt() + 0.0), 0.55, 2.4, 0.7, { hot: 0xffd070, mid: 0xff4a10, dark: 0, speed: 3 }));
  s.at(6.1, () => { s.sfx.riser(0.45, 300, 3000, 'square', 0.1); g.post.warpKey('khai', hand(c, 'R'), 2, 3, 0.7, 0.5); });

  s.at(6.55, () => {
    s.pose(c, P.throwFwd);
    const from = hand(c, 'R'), to = s.vpos(1.1);
    s.vfx.beam(from, to, 0.5, EMB, RED, 0.34, { style: 'fire', grow: 0.04 }); s.vfx.beam(from, to, 0.2, 0xffffff, EMB, 0.3, { style: 'light', grow: 0.03 });
    s.vfx.shock(from, 4, EMB, 0.4); s.sfx.whoosh(0.3, 3400, 0.5); s.sfx.beam(0.4, 300); s.shake(0.5);
    g.post.cutLine(from, to, 0.25, 0.05);
    s.cam({ pos: () => s.origin.clone().addScaledVector(s.right, 7.5).addScaledVector(s.fwd, -3.0).setY(c.pos.y + 1.3), look: () => c.pos.clone().lerp(v.pos, 0.5).setY(c.pos.y + 1.4), fov: 50, blend: 0.02 });
  });
  s.at(6.82, () => s.cam({ pos: () => s.vpos(0).addScaledVector(s.fwd, -2.3).addScaledVector(s.right, 0.4).setY(v.pos.y + 1.55), look: () => s.vpos(1.2), fov: 32, blend: 0.02 }));

  // ---------------------------------------------------------------------------------------------- 6.95 detonation
  s.at(6.95, () => {
    const O = s.origin.clone(), F = fx(), fl = c.floorAt(O);
    O.y = fl; g.darkA = 0;
    g.post.impactFrame(0.14, 0xffffff); s.flash(1); s.stop(0.15); s.shake(1.6);
    s.sfx.boom(2.6); s.sfx.fire(2); s.sfx.thunder(1);
    s.grade(0xff6a28, 0.1);
    // white core
    s.vfx.orb(O.clone().setY(fl + 1.3), 4.6, 0xffffff, EMB, 0.42, { style: 2, grow: 0.05 });
    // pressure
    s.vfx.shock(O.clone().setY(fl + 0.1), 28, EMB, 1.0, { ground: true });
    s.vfx.shock(O.clone().setY(fl + 0.1), 22, RED, 1.3, { ground: true, delay: 0.12 });
    g.post.shockAt(O.clone().setY(fl + 1.5), 1.7, 1.6, 0.9);
    // flame / curse columns, three roles: white-hot spine, orange body, black curse smoke shell
    F.flame(O, 4.0, 30, 2.7, { hot: 0xfff0c0, mid: 0xff8020, speed: 3.2, taper: 0.4 });
    F.flame(O, 6.8, 38, 3.2, { hot: 0xff7a20, mid: 0xc01010, dark: 0.35, speed: 1.9, delay: 0.04 });
    F.flame(O, 10.5, 46, 3.8, { hot: 0xff3010, mid: 0x500006, dark: 1.0, speed: 1.1, delay: 0.1, grow: 0.6, taper: 0.75 });
    s.vfx.pillar(O.clone(), 1.1, 44, 0xffffff, EMB, 0.5, 'light');
    s.vfx.crater(O, 8.5, 0x401000);
    // the ground is broken into slabs
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + Math.random() * 0.3, d = V(Math.cos(a), 0, Math.sin(a)); F.slash(O.clone().addScaledVector(d, 0.8).setY(fl + 0.05), O.clone().addScaledVector(d, 9 + Math.random() * 6).setY(fl + 0.05), { flat: true, life: 3.3, w: 0.55, hot: 0xff5a10 }); }
    F.chunk(O.clone(), full ? 110 : 44, { speed: 16, up: 12, size: [0.3, 1.0], hot: 0.45, life: 3.4, spread: 1.2 });
    F.chunk(O.clone().setY(fl + 2), full ? 40 : 14, { speed: 9, up: 17, size: [0.2, 0.5], hot: 0.6, life: 3.0, spread: 0.5 });
    g.world.deform(O.x, O.z, 9, 1.3, 6, 'dent'); g.world.deform(O.x, O.z, 20, 0.5, 3, 'ring'); g.world.blast(O, 16, 18); g.world.tint(O.x, O.z, 11, 0x1a0400, 1, 0.012);
    s.vfx.particles({ at: O.clone().setY(fl + 1), n: full ? 700 : 260, speed: 24, life: 1.9, colors: [EMB, RED], gravity: 6, size: 0.21 });
    s.vfx.particles({ at: O.clone().setY(fl + 2), n: full ? 360 : 120, speed: 10, life: 2.8, colors: [0xffd7a0, 0x802010], gravity: -2, size: 0.12, turb: 3 });
    for (let k = 0; k < (full ? 70 : 30); k++) { const a = Math.random() * 6.283, r = Math.random() * 8; g.fx.dust.spawn(O.x + Math.cos(a) * r, fl + 0.5, O.z + Math.sin(a) * r, Math.cos(a) * 3, 5 + Math.random() * 8, Math.sin(a) * 3, 1.6 + Math.random(), 0.3 + Math.random() * 0.4, 0x1a0e0c, -1.5, 1); }
    g.fx.light(O.clone().setY(fl + 3), 0xff7a30, 28, 1.4, 26);
    s.cam({ pos: () => O.clone().addScaledVector(s.right, 25).addScaledVector(s.fwd, -17).setY(fl + 4.5), look: () => O.clone().setY(fl + 10), fov: 58, blend: 0.03 });
    s.hit(0.0001, { sfx: 'huge' }); s.finish({ kb: 10, up: 11 });
    vars.restoreBody();
    s.pose(c, P.stand);
  });
  s.every(7.0, 8.3, 0.05, () => {
    const O = s.origin, a = Math.random() * 6.283, r = Math.random() * 9;
    g.fx.dust.spawn(O.x + Math.cos(a) * r, c.floorAt(O) + 7 + Math.random() * 6, O.z + Math.sin(a) * r, (Math.random() - 0.5) * 1.2, -1.2 - Math.random(), (Math.random() - 0.5) * 1.2, 2.4, 0.18 + Math.random() * 0.22, Math.random() < 0.7 ? 0x2a1a18 : 0x6a2a14, 0.5, 1);
    if (Math.random() < 0.5) g.fx.glow.spawn(O.x + Math.cos(a) * r, c.floorAt(O) + 0.4, O.z + Math.sin(a) * r, 0, 2 + Math.random() * 3, 0, 1.0, 0.07, EMB, 0, 0.5, { kind: 2, hdr: 2.2 });
  });
  s.span(7.0, 8.6, () => g.post.warpKey('fuga', s.origin.clone().setY(c.floorAt(s.origin) + 3), 1, 11, 0.7 * (1 - Math.max(0, (s.t - 7) / 1.7)), 0.1));
  s.at(7.7, () => { s.cam({ pos: () => s.origin.clone().addScaledVector(s.right, 16).addScaledVector(s.fwd, -12).setY(c.floorAt(s.origin) + 6 + (s.t - 7.7) * 0.8), look: () => s.origin.clone().setY(c.floorAt(s.origin) + 5), fov: 56, blend: 0.8 }); s.grade(0xff7a30, 0.12); });
  s.at(8.2, () => { s.grade(0xffffff, 0); });
  void ease; void HOTW; void BLOOD;
}
