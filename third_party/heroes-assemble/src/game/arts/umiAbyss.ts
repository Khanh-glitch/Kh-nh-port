import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, easeIn, easeOut, hush } from './kit';
import { AbyssFX, ABYSS, writhe } from './abyss';

/**
 * UMI · R — HƯ KHÔNG NHÃN, remastered as ABYSSAL JUDGMENT (Mother Flame).
 *
 * Shot list (scene seconds, 6.6 s total, impact at T_IMPACT):
 *   0.00  Umi, arms crossed, perfectly still. The arena sky is swallowed; an abyss opens under both fighters.
 *         Low 3/4 camera pushes in on Umi as she lifts off the ground.
 *   0.35  Eight black spines unfurl behind her like a crown of wings. Eyes open in the dark.
 *   1.30  Camera orbits the foe. The great eye opens at the zenith; black lightning falls on the foe.
 *   1.75  Right hand rises → seven tentacles spiral up out of the abyss and bind the foe.
 *   2.65  Both hands up → a cage of obsidian spears erupts and closes inward; sky seals turn.
 *   3.20  The Mother Flame seed forms in the sky, the world is pulled toward it.
 *   3.75  Hand falls → the judgment column drops, accelerating, needle first. Wings snap to aim at the foe.
 *   4.40  Time stalls.   4.60  IMPACT: the ground is vaporised, crown of spears, column holds and thins.
 *   5.35  Camera returns behind Umi's silhouette: still, unmoved, with the ruin burning beyond.
 */
export const T_IMPACT = 4.6;
const clamp = THREE.MathUtils.clamp;
const sstep = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function umiAbyss(s: ArtScene) {
  const { c, v, g } = s, F = s.fwd, R = s.right, O = s.origin, C0 = s.start;
  const A = (s.vars.abyss ??= (() => {
    const fx = new AbyssFX(s.vfx, g); s.onExit(() => fx.dispose()); return fx;
  })()) as AbyssFX;
  const full = g.post.cinematic !== false;
  const dur = s.def.dur;
  const mid = () => C0.clone().add(O).multiplyScalar(0.5);
  const vBody = (u = 1) => V(O.x, v.pos.y + u, O.z);
  const sky = () => V(O.x, 25, O.z);
  const head = () => 32 * (1 - easeIn(clamp((s.t - 3.75) / (T_IMPACT - 3.75), 0, 1)));
  const behindUmi = (side: number, y: number) => C0.clone().addScaledVector(F, -3.2).addScaledVector(R, side).setY(y);
  const PINK = ABYSS.pink, BLOOD = ABYSS.blood, HOT = ABYSS.hot;

  // ---- global mood: darkness is held for the whole scene (Game eases darkA back every frame)
  s.span(0, 5.6, () => { g.darkA = Math.max(g.darkA, 0.5 * Math.min(1, s.t / 0.6) * (1 - sstep(5.0, 5.6, s.t))); });

  // ------------------------------------------------------------------ 0.00 · stillness, the abyss opens
  s.at(0, () => {
    hush(s, 0x6a0a3c, 0.6);
    s.pose(c, P.cross); s.pose(v, P.hurt);
    A.sky(mid(), 34, dur + 0.2, { burst: () => (s.t >= T_IMPACT ? clamp(1 - (s.t - T_IMPACT) / 1.3, 0, 1) : 0) });
    A.pool(C0, 4.4, dur, { grow: 1.0 });
    A.pool(O, 6.4, T_IMPACT + 0.9, { grow: 1.4 });
    s.vfx.glyph(O.clone().setY(0.14), 6.2, BLOOD, 'void', T_IMPACT - 0.4, { spin: 0.45 });
    s.sfx.voidHum(3.5); s.sfx.gong(41);
    // Oath: let the ruby edge read against the sky before looking into the pit.
    s.cam({
      pos: () => { const u = clamp(s.t / 1.3, 0, 1); return C0.clone().addScaledVector(R, lerp(7.6, 5.4, easeOut(u))).addScaledVector(F, 1.2).setY(lerp(0.45, 1.05, u)); },
      look: () => C0.clone().setY(2.3 + Math.min(s.t, 1.3) * 0.2), fov: 44, blend: 0,
    });
    s.vfx.particles({ at: C0.clone().setY(0.2), n: full ? 160 : 60, spread: 'ring', radius: 3.8, speed: 2.5, life: 1.8, gravity: -3, colors: [PINK, BLOOD], size: 0.12 });
  });
  s.span(0, 1.1, u => { c.pos.y = easeOut(u) * 1.1; });
  s.span(1.1, 5.3, () => { c.pos.y = 1.1 + Math.sin(s.t * 1.6) * 0.12; });
  s.span(5.3, 6.3, u => { c.pos.y = lerp(1.1, 0, easeIn(u)); });
  s.at(0.9, () => { s.pose(c, P.float); s.sfx.riser(0.8, 70, 260, 'sine', 0.12); });

  // ------------------------------------------------------------------ 0.35 · wings of black spines
  s.at(0.35, () => {
    const n = full ? 8 : 4, base = V(0, 1, 0).addScaledVector(F, -0.45);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) / Math.max(1, n / 2 - 1);
      const dir = base.clone().addScaledVector(R, side * (0.45 + 1.0 * k)); dir.y *= 1 - 0.45 * k;
      const len = lerp(8.8, 5.8, k);
      const path = writhe(() => c.pos.clone().add(V(0, 1.25, 0)).addScaledVector(F, -0.3).addScaledVector(R, side * 0.15), dir, len, {
        bend: 1 + 0.5 * k, freq: 0.9 + k * 0.5, speed: 1.6 + i * 0.1, seed: i * 1.9,
        curl: F.clone().multiplyScalar(0.6).add(V(0, -0.3, 0)),
        aim: () => vBody(1.4), aimK: () => sstep(3.7, 4.0, s.t) * (1 - sstep(4.55, 4.8, s.t)),
      });
      A.tendril({ path, radius: 0.34, life: 5.65 - 0.35, segs: 26, heat: 0.4, grow: t => easeOut(clamp((t - i * 0.07) / 0.95, 0, 1)) });
    }
    s.sfx.whoosh(0.9, 500, 0.35);
  });

  // ------------------------------------------------------------------ 0.70 · eyes in the dark
  s.at(0.7, () => {
    const n = full ? 34 : 14, list: { pos: THREE.Vector3; size: number; delay: number }[] = [], m = mid();
    for (let i = 0; i < n; i++) {
      const az = Math.random() * Math.PI * 2, el = rnd(0.1, 1.05), r = rnd(26, 31);
      list.push({ pos: V(m.x + Math.cos(el) * Math.cos(az) * r, 1 + Math.sin(el) * r * 0.85, m.z + Math.cos(el) * Math.sin(az) * r), size: 1.5 + Math.pow(Math.random(), 2) * 3.6, delay: Math.random() * 1.5 });
    }
    A.eyes(list, T_IMPACT + 0.8 - 0.7);
  });

  // ------------------------------------------------------------------ 1.30 · the great eye, black lightning
  s.at(1.3, () => {
    s.orbit(() => vBody(1.8), 11.5, 3.0, Math.PI * 0.72, 0.4, 50, 0.6);
    A.eyes([{ pos: sky().add(V(0, 1, 0)), size: 8.5, delay: 0, open: 1.4 } as { pos: THREE.Vector3; size: number; delay: number; open?: number }], T_IMPACT + 0.6 - 1.3);
    s.sfx.gong(55); s.vfx.particles({ at: sky(), n: full ? 260 : 100, spread: 'implode', radius: 9, life: 1.0, colors: [PINK, BLOOD], size: 0.13 });
  });
  s.every(1.8, 2.9, 0.3, () => {
    A.voidBolt(sky().add(V(rnd(-2, 2), -1, rnd(-2, 2))), vBody(1.2), 0.26, 0.17, 1.6);
    g.post.shockAt(vBody(1.2), 0.5, 1.2, 0.4); s.hit(0.05, { power: 0.5 }); s.sfx.zap(1);
  });

  // ------------------------------------------------------------------ 1.75 · seven binders spiral up and hold the foe
  s.at(1.75, () => {
    s.pose(c, P.castOne); s.sfx.riser(0.7, 90, 420, 'sawtooth', 0.1); s.shake(0.3);
    const n = full ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.3, out = V();
      const path = (u: number, t: number) => {
        const sq = 1 - 0.38 * sstep(2.9, 4.1, s.t);
        const ang = a0 + u * 2.3 + t * 0.8;
        const rad = lerp(3.4, 1.15, easeOut(u)) * sq + Math.sin(u * 9 + i) * 0.12 + Math.pow(sstep(0.86, 1, u), 2) * 0.8;
        return out.set(O.x + Math.cos(ang) * rad, 0.05 + 5.2 * u + v.pos.y * u, O.z + Math.sin(ang) * rad);
      };
      A.tendril({ path, radius: 0.3, life: T_IMPACT - 1.75 + 0.4, segs: 28, heat: 0.6, grow: t => easeOut(clamp((t - i * 0.07) / 0.9, 0, 1)) });
    }
  });
  s.at(2.0, () => s.pose(v, P.armsWide));
  s.span(1.75, T_IMPACT, () => { v.pos.y = easeOut(clamp((s.t - 1.75) * 0.8, 0, 1)) * 1.7 + Math.sin(s.t * 9) * 0.07 * sstep(2.9, 3.4, s.t); });

  // ------------------------------------------------------------------ 2.65 · the cage of spears closes
  s.at(2.65, () => { s.pose(c, P.cast); s.sfx.crack(); s.sfx.gong(46); });
  const nCage = full ? 10 : 6;
  s.every(2.65, 2.65 + nCage * 0.07, 0.07, i => {
    if (i >= nCage) return;
    const a = (i / nCage) * Math.PI * 2 + 0.2, radial = V(Math.cos(a), 0, Math.sin(a)), rad = 5.4;
    const base = V(O.x + radial.x * rad, -0.3, O.z + radial.z * rad);
    A.blade({
      base, dir: () => { const close = sstep(3.3, 4.5, s.t); return radial.clone().multiplyScalar(-(0.5 + 0.75 * close)).add(V(0, 0.85 - 0.25 * close, 0)); },
      len: 8, width: 0.85, life: T_IMPACT - s.t + 0.35, heat: 0.5, grow: t => easeOut(clamp(t / 0.22, 0, 1)),
    });
    s.vfx.particles({ at: base.clone().setY(0.3), n: 40, spread: 'up', speed: 9, life: 0.9, gravity: 10, colors: [PINK, BLOOD], size: 0.14 });
    g.world.tint(base.x, base.z, 3, 0x200010, 1, 0.02); s.shake(0.12);
  });
  if (full) s.every(3.0, 3.0 + 16 * 0.05, 0.05, i => {
    if (i >= 16) return;
    const a = (i / 16) * Math.PI * 2 + 0.5, base = V(O.x + Math.cos(a) * 9.6, -0.2, O.z + Math.sin(a) * 9.6);
    A.blade({ base, dir: V(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25), len: 4.2 + (i % 3), width: 0.55, life: T_IMPACT - s.t + 0.35, heat: 0.2, grow: t => easeOut(clamp(t / 0.2, 0, 1)) });
  });
  s.at(2.85, () => {
    s.vfx.glyph(O.clone().setY(21), 13, BLOOD, 'rune', T_IMPACT + 0.4 - 2.85, { spin: 0.35 });
    s.vfx.glyph(O.clone().setY(20.4), 8, PINK, 'star', T_IMPACT + 0.4 - 2.85, { spin: -0.8 });
    // Start on her silhouette, open a corridor to the eye above the victim.
    const lift = () => sstep(2.85, 3.56, s.t);
    s.cam({
      pos: () => mid().addScaledVector(R, 14).setY(lerp(1.0, 3.0, easeOut(clamp((s.t - 2.85) / 1.0, 0, 1)))),
      look: () => V(O.x, lerp(2.5, 14, easeOut(clamp((s.t - 2.85) / 1.1, 0, 1))), O.z), fov: 58, blend: 0.5,
    });
  });
  // squeeze + twisting rifts
  s.every(2.9, 4.1, 0.2, () => {
    s.hit(0.035, { sfx: 'light', power: 0.3 }); g.post.shockAt(vBody(1.2), 0.3, 1.3, 0.3);
    s.vfx.particles({ at: vBody(1.2), n: 24, speed: 6, life: 0.5, colors: [HOT, PINK], size: 0.1, drag: 3 });
    if (Math.random() < 0.5) s.sfx.crack();
  });
  s.every(2.6, 4.4, 0.07, () => {
    const a = vBody(1.2).add(V(rnd(-5, 5), rnd(-1.5, 3.5), rnd(-5, 5))), b = a.clone().add(V(rnd(-4, 4), rnd(-3, 3), rnd(-4, 4)));
    A.voidBolt(a, b, 0.2, 0.07, 1.0); if (Math.random() < 0.25) s.sfx.crack();
  });
  s.every(0.4, 4.4, 0.35, () => s.vfx.particles({ at: O.clone().add(V(rnd(-3, 3), 0.2, rnd(-3, 3))), n: 40, spread: 'up', speed: 4, life: 1.6, gravity: -3, colors: [PINK, BLOOD], size: 0.12 }));

  // ------------------------------------------------------------------ 3.20 · Mother Flame seed
  s.at(3.2, () => {
    s.pose(c, P.cast);
    A.core(sky(), 3.2, 0.75, { grow: 0.7 });
    s.vfx.particles({ at: sky(), n: full ? 500 : 200, spread: 'implode', radius: 12, life: 0.9, colors: [PINK, BLOOD], size: 0.14, stagger: 0.5 });
    s.sfx.riser(0.9, 70, 900, 'sawtooth', 0.14);
  });

  // ------------------------------------------------------------------ 3.75 · the judgment falls
  s.at(3.75, () => {
    s.pose(c, P.point); s.sfx.roar(1.4); s.sfx.whoosh(0.8, 700, 0.5);
    A.column(O, {
      top: 32, radius: 3.3, life: 2.6, head,
      width: () => {
        const tt = s.t - T_IMPACT;
        if (tt < 0) return 0.5 + 0.08 * (s.t - 3.75);
        if (tt < 0.3) return lerp(0.6, 1.55, easeOut(tt / 0.3));
        const e = clamp((tt - 0.3) / 1.45, 0, 1); return lerp(1.55, 0.18, e * e * (3 - 2 * e));
      },
    });
    const n = full ? 6 : 3;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + 0.4, rad = 4.8 + (j % 2) * 1.4, x = O.x + Math.cos(a) * rad, z = O.z + Math.sin(a) * rad, len = 9;
      A.blade({ base: () => V(x, head() * (1 + 0.04 * j) + len, z), dir: V(-Math.cos(a) * 0.12, -1, -Math.sin(a) * 0.12), len, width: 1.0, life: 0.85 + 0.35 + 0.5, heat: 1, grow: () => 1 });
    }
    s.cam({
      pos: () => O.clone().addScaledVector(R, 10).addScaledVector(F, -2).setY(lerp(2, 1.2, clamp((s.t - 3.75) / 0.85, 0, 1))),
      look: () => V(O.x, Math.max(2.5, head() * 0.75 + 1), O.z), fov: 54, blend: 0.3,
    });
  });
  s.every(3.75, T_IMPACT, 0.05, () => s.vfx.particles({ at: V(O.x + rnd(-1, 1), Math.max(0.5, head()), O.z + rnd(-1, 1)), n: 30, speed: 7, life: 0.6, colors: [HOT, PINK], size: 0.16, drag: 2 }));
  s.at(4.4, () => { s.slow(0.3, 0.55); s.sfx.riser(0.5, 800, 60, 'sine', 0.2); });

  // ------------------------------------------------------------------ 4.60 · IMPACT — the ground is vaporised
  s.at(T_IMPACT, () => {
    s.flash(1); s.stop(0.14); g.post.impactFrame(0.16, 0xffffff); s.shake(1);
    s.finish({ kb: 10, up: 9 });
    const at = O.clone();
    s.vfx.shock(at.clone().setY(1.2), 12, PINK, 0.9);
    s.vfx.shock(at.clone(), 19, BLOOD, 1.15, { ground: true });
    s.vfx.shock(at.clone(), 11, HOT, 0.55, { ground: true });
    s.vfx.crater(at, 6.5, 0x14000c);
    A.pool(at, 9.5, 3.2, { grow: 0.25, hot: a => clamp(1 - a / 0.6, 0, 1) });
    const n = full ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.1, 0.1);
      A.blade({ base: V(at.x + Math.cos(a) * 1.2, -0.2, at.z + Math.sin(a) * 1.2), dir: V(Math.cos(a) * 0.8, 0.75, Math.sin(a) * 0.8), len: rnd(7.5, 10.5), width: 0.8, life: 1.7, heat: 1, grow: t => easeOut(clamp(t / 0.12, 0, 1)) });
    }
    // the Mother Flame is wrapped by black spines that spiral up the column
    for (let i = 0; i < (full ? 6 : 3); i++) {
      const a0 = (i / 6) * Math.PI * 2, out = V();
      A.tendril({
        radius: 0.42, life: 1.75, segs: 30, heat: 1, grow: t => easeOut(clamp((t - i * 0.05) / 0.5, 0, 1)),
        path: (u, t) => { const ang = a0 + u * 5.5 + t * 2.2, rad = 4.6 + Math.sin(u * 7 + i) * 0.5 - u * 1.2; return out.set(at.x + Math.cos(ang) * rad, 0.1 + u * 26, at.z + Math.sin(ang) * rad); },
      });
    }
    s.vfx.particles({ at: at.clone().setY(0.4), n: full ? 900 : 300, spread: 'up', speed: 24, life: 2.2, colors: [HOT, PINK], gravity: 12, drag: 0.4, size: 0.2 });
    s.vfx.particles({ at: at.clone().setY(0.3), n: full ? 400 : 150, spread: 'disc', speed: 18, life: 1.4, colors: [PINK, BLOOD], gravity: 4, drag: 1, size: 0.16 });
    s.vfx.shards(at.clone().setY(0.3), full ? 60 : 24, 0x120008, 16, 2.2, { kind: 'box', emissive: BLOOD, size: 1.5, up: 1.4 });
    for (let i = 0; i < (full ? 10 : 5); i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(3, 9);
      A.voidBolt(V(at.x + rnd(-2, 2), 22, at.z + rnd(-2, 2)), V(at.x + Math.cos(a) * r, 0.3, at.z + Math.sin(a) * r), 0.35, 0.2, 2.0);
    }
    g.fx.light(at.clone().setY(3), 0xff2a70, 60, 1.0, 26);
    g.post.shockAt(at.clone().setY(1.5), 1.6, 1.3, 0.8);
    g.world.tint(at.x, at.z, 11, 0x1a0010, 1.5, 0.012);
    s.sfx.boom(2.2); s.sfx.crack(); s.sfx.roar(1.5);
    s.wide(() => V(O.x, 6, O.z), 21, 2.2, 1.05, 60, 0.06);
  });
  s.every(4.75, 6.1, 0.14, () => {
    const a = Math.random() * Math.PI * 2, r = rnd(2, 8);
    A.voidBolt(V(O.x, rnd(8, 18), O.z), V(O.x + Math.cos(a) * r, 0.3, O.z + Math.sin(a) * r), 0.22, 0.09, 1.3);
    s.vfx.particles({ at: V(O.x + Math.cos(a) * r, 0.3, O.z + Math.sin(a) * r), n: 24, spread: 'up', speed: 8, life: 1.0, gravity: 6, colors: [PINK, BLOOD], size: 0.14 });
  });

  // ------------------------------------------------------------------ 5.35 · Umi's silhouette, unmoved
  s.at(5.55, () => {
    s.pose(c, P.cross);
    s.cam({
      pos: () => behindUmi(1.6, lerp(0.7, 1.4, clamp((s.t - 5.55) / 1.0, 0, 1))),
      look: () => V(O.x, 5.5, O.z), fov: 48, blend: 0.7,
    });
  });
}
