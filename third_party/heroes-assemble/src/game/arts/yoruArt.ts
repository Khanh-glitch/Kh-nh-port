import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp } from './kit';
import { YoruFx, YORU } from './yoruWave';
import { audio } from '../audio';

/**
 * LEEHAWK · R — HẮC ĐAO · KHAI THIÊN  (3v3 Ultimate Art)
 *
 *  0.00  Hawk-eye close-up: still world, the eyes catch light            (camera: tight, front-side)
 *  0.90  Low pull to the black blade as it rises                          (camera: low, blade-centred)
 *  1.35  Two-handed raise: ✚ pressure condenses along Yoru, air is drawn in
 *  2.25  Release — one decisive downward cut. Air-bend under the feet, the great crescent leaves the blade
 *  2.25+ Wide tracking camera follows the crescent; the trench opens under its leading edge
 *  ~2.75 Contact — victim is caught on the leading edge and carried
 *  ~3.25 Pressure detonation — pillars along the cut, victim launched
 *  4.40  Yoru returns to the sheath, camera eases back toward gameplay
 *
 * Total duration, damage budget (0.35 on contact + finisher), trigger (shot, 30, 34) are unchanged from the original.
 */
const TR = 2.25;                       // release
const S_OF = (a: number) => 10 * a + 14 * a * a;
const smooth = THREE.MathUtils.smoothstep;
const up = (y: number) => V(0, y, 0);

export function yoruScript(s: ArtScene) {
  const { c, v, g, col } = s;
  const fx = (s.vars.fx ??= new YoruFx(s.vfx, g)) as YoruFx;
  const sword = c.m.swords[0];
  const tip = () => sword.tip.getWorldPosition(new THREE.Vector3());
  const base = () => sword.base.getWorldPosition(new THREE.Vector3());
  const head = () => c.pos.clone().setY(c.pos.y + 1.85);
  const F = s.fwd, R = s.right;
  // Pick the inboard side once, before the first cut. A long traveling edge
  // needs a wide fit, which would otherwise put the side-on lens in the cliff.
  const lensSide = Math.hypot(s.origin.x, s.origin.z) > g.world.limit * .7 && s.origin.dot(R) > 0 ? -1 : 1;
  const eyes = (c as unknown as { mm?: { eyes: THREE.Mesh[] } }).mm?.eyes ?? [];
  const eyeGlow = (hex: number) => eyes.forEach((e) => (e.material as THREE.MeshToonMaterial).emissive?.setHex(hex));
  const wave = () => s.vars.wave as ReturnType<YoruFx['wave']> | undefined;
  const waveAge = () => Math.max(0, s.t - TR);
  const waveAt = () => { const w = wave(); return w ? w.pos(waveAge()) : s.rel(-10, 0, 0.25); };
  const tc = () => (s.vars.tc as number) ?? 99;
  const td = () => tc() + 0.5;
  const ground = (p: THREE.Vector3) => p.clone().setY(0);

  // ------------------------------------------------------------- 0 · still world, hawk eyes
  s.at(0, () => {
    s.grade(0x6fd8b8, 0.5); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.12); g.darkA = 0.55;
    const style = c.style, roll = v.root.rotation.z;
    const lamps = eyes.map(e => (e.material as THREE.MeshToonMaterial).emissive?.getHex());
    s.onExit(() => {
      c.applyStyle(style, true); v.root.rotation.z = roll;
      eyes.forEach((e, i) => { const hex = lamps[i]; if (hex !== undefined) (e.material as THREE.MeshToonMaterial).emissive.setHex(hex); });
    });
    c.applyStyle(1);
    s.place(c, s.rel(-12, 0, 0), s.origin); s.pose(c, P.stand);
    eyeGlow(0xffe040);
    s.vfx.glyph(ground(c.pos).setY(0.07), 4.4, col[0], 'moon', 2.3);
    s.vfx.glyph(ground(c.pos).setY(0.06), 8.5, YORU.violet, 'cut', 2.2, { spin: -0.25 });
    // tight hawk-eye cinema: front-quarter, slight push-in
    const t0 = s.t;
    s.cam({ pos: () => head().addScaledVector(F, 1.75 - 0.45 * Math.min(1, (s.t - t0) / 0.9)).addScaledVector(R, 0.62).add(up(-0.02)), look: () => head().addScaledVector(F, 0.1).add(up(-0.03)), fov: 27, blend: 0 });
    audio.ui();
  });
  s.at(0.42, () => { fx.glint(() => head().addScaledVector(F, 0.34).addScaledVector(R, 0.07).add(up(0.02)), 0.6, 0.5); s.sfx.bell(1320, 0.5); });
  s.span(0, 1.5, () => { s.glide(c, s.rel(-10.4, 0, 0), 1.7); });
  s.every(0, 2.2, 0.07, (i) => { g.fx.aura(c.pos, i % 2 ? YORU.violet : YORU.ink, 1, 2.3); if (i % 3 === 0) g.fx.aura(c.pos, YORU.emerald, 1, 1.4); });
  s.every(0, 1.4, 0.5, () => s.sfx.hit(0.3));

  // ------------------------------------------------------------- 1 · the black blade rises
  s.at(0.9, () => {
    s.pose(c, P.ready);
    // Cut from eyes to steel, with room for the crossguard to turn.
    s.cam({ pos: () => c.pos.clone().addScaledVector(F, 3.4).addScaledVector(R, 2.3).setY(c.pos.y + 0.55), look: () => tip().lerp(base(), 0.45), fov: 42, blend: 0.28 });
  });

  // ------------------------------------------------------------- 2 · ✚ pressure condenses on Yoru
  s.at(1.35, () => {
    s.pose(c, P.slashHigh);
    fx.bladeCross(base, tip, 0.95, (age) => Math.pow(smooth(age, 0, 0.9), 1.4));
    s.sfx.riser(0.9, 90, 900, 'sawtooth', 0.14);
    s.vfx.pillar(c.pos.clone(), 0.16, 8, col[0], col[2], 0.95, 'light');
    const t0 = s.t;
    s.cam({ pos: () => c.pos.clone().addScaledVector(R, -3.1 + 0.5 * Math.min(1, (s.t - t0) / 0.9)).addScaledVector(F, -2.1).setY(c.pos.y + 1.0 + 0.45 * Math.min(1, (s.t - t0) / 0.9)), look: () => tip().lerp(head(), 0.25), fov: 40 - 5 * Math.min(1, (s.t - t0) / 0.9), blend: 0.35 });
  });
  s.every(1.4, 2.2, 0.1, (i) => {
    s.vfx.particles({ at: tip(), n: 46, spread: 'implode', radius: 3.4 - i * 0.12, life: 0.42, colors: [YORU.mint, YORU.violet], size: 0.1 });
    s.vfx.glyph(ground(c.pos).setY(0.08), 2.0 + (8 - i) * 0.55, i % 2 ? col[0] : YORU.violet, 'cut', 0.34);
    s.sfx.hit(0.18 + i * 0.03);
  });
  s.span(1.35, 2.25, (u) => g.post.warpKey('yoruCharge', c.pos.clone().setY(c.pos.y + 1.3), 0, 2.2 + u * 1.8, 0.14 + u * 0.16, 0.12));
  s.span(1.35, 2.25, (u) => { if (Math.random() < 0.55) g.fx.chargeIn(c.pos, Math.random() < 0.5 ? YORU.mint : YORU.violet, 2, 3.2 + u); });
  s.at(2.18, () => { s.sfx.silence(); s.stop(0.05); });

  // ------------------------------------------------------------- 3 · release: one decisive cut
  s.at(TR, () => {
    s.pose(c, P.slashDown); s.stop(0.11); s.flash(0.55); g.post.impactFrame(0.08, 0x9dffd4);
    s.grade(0x35e8a8, 0.32); g.darkA = 0.42;
    s.shake(0.9); s.sfx.slash(0.6); s.sfx.crack(); audio.boom();
    const from = c.pos.clone().addScaledVector(F, 1.6).setY(0);
    const d = s.origin.clone().sub(from).dot(F);
    const ac = (-10 + Math.sqrt(100 + 56 * Math.max(1, d))) / 28;
    s.vars.tc = TR + ac;
    const lim = g.world.limit - 1.6, b = from.dot(F), cc = from.lengthSq() - lim * lim;
    const maxS = Math.min(80, -b + Math.sqrt(Math.max(0, b * b - cc)));
    s.vars.wave = fx.wave({
      from, dir: F, S: S_OF, maxS, lift: 0.28,
      onStep: (p, _s, n) => {
        const k = (s.vars.k = ((s.vars.k as number) ?? 0) + n) as number;
        s.vfx.shards(p.clone().setY(0.25), 3, 0x5a4a3a, 6.5, 1.25, { kind: 'box', size: 0.5, up: 2.6 });
        g.fx.dustPuff(p, 3, 0xa89c8a, 1.3);
        g.world.deform(p.x, p.z, 1.25, 0.85, 3.4, 'dent');
        g.world.tint(p.x, p.z, 2.3, 0x06140f, 1, 0.012);
        if (k % 2 === 0) { g.fx.crack(p, 2.8, 0x22ffa0); s.vfx.particles({ at: p.clone().setY(0.3), n: 24, spread: 'disc', speed: 7, life: 0.5, colors: [YORU.mint, YORU.violet], size: 0.12, gravity: 7 }); }
        if (k % 3 === 0) g.world.blast(p, 5, 4);
      },
    });
    // air bent flat under the caster's feet
    s.vfx.shock(ground(c.pos).setY(0.1), 11, col[0], 0.6, { ground: true, r0: 1 });
    s.vfx.shock(ground(c.pos).setY(0.1), 16, YORU.violet, 0.85, { ground: true, r0: 2, delay: 0.05 });
    s.vfx.particles({ at: c.pos.clone().setY(0.25), n: 70, spread: 'disc', speed: 12, life: 0.7, colors: [YORU.mint, YORU.plum], size: 0.14, gravity: 3, drag: 2.2 });
    g.fx.dustPuff(c.pos, 10, 0xb8b0a0, 2);
    g.post.shockAt(c.pos.clone().setY(c.pos.y + 1.2), 1.5, 1.7, 0.8);
    g.fx.light(c.pos.clone().setY(1.8), YORU.emerald, 16, 0.35, 14);
    // Match the blade diagonal into the traveling edge; bank levels on contact.
    s.cam({
      pos: () => { const age = waveAge(), w = waveAt(); return w.clone().addScaledVector(F, -(12 + age * 7)).addScaledVector(R, 5.8 - age * 1.5).setY(5.2 + age * 1.2); },
      look: () => waveAt().clone().addScaledVector(F, 5.5).add(up(1.2)), fov: 54, blend: 0.18,
    });
  });
  s.span(TR + 0.02, TR + 1.9, () => {
    // the wave is a moving light and a moving pressure front
    if (Math.floor(s.t * 18) !== Math.floor((s.t - s.dt) * 18)) g.fx.light(waveAt().clone().setY(1.6), YORU.emerald, 15, 0.14, 17);
    if (s.t < TR + 1.4) g.post.warpKey('yoruWave', waveAt().clone().setY(1.6), 0, 5.5, 0.12, 0.1);
  });
  // wind-cutter crescents tearing past the main body
  s.every(TR + 0.1, TR + 1.15, 0.07, (i) => {
    const w = waveAt(), lat = (Math.random() - 0.5) * 12, h = 0.5 + Math.random() * 4.2;
    fx.cutter(w.clone().addScaledVector(F, -1.4).addScaledVector(R, lat).setY(h), F, 34 + Math.random() * 14, 0.55 + Math.random() * 0.35, 0.55 + Math.random() * 0.7, (i % 2 ? 1 : -1) * (0.25 + Math.random() * 0.7));
  });
  s.every(TR + 0.1, TR + 1.2, 0.14, () => s.sfx.hit(0.2));

  // ------------------------------------------------------------- 4 · contact: the victim is caught on the leading edge
  const contact = () => s.t >= tc() && s.prevT < tc();
  if (contact()) {
    s.stop(0.13); s.slow(0.32, 0.55); s.shake(1.1);
    s.hit(0.35, { sfx: 'huge', power: 1.6 });
    s.pose(v, P.float);
    s.sfx.hit(1.2); s.sfx.crack();
    s.vfx.impact(s.vpos(1), YORU.emerald, YORU.mint, 1.5);
    g.post.shockAt(s.vpos(1), 1.3, 1.4, 0.6);
    g.fx.sparks(s.vpos(1), 22, YORU.mint, 12);
    // Side-on carry: keep the cut linked to the blade on both aspect ratios.
    s.cam({ pos: () => s.vpos(1).addScaledVector(R, 13).addScaledVector(F, -9).setY(3.4), look: () => s.vpos(1.1), fov: 50, blend: 0.14 });
  }
  if (s.t >= tc() && s.t < td()) {
    // carried: pinned just ahead of the edge, lifted and rolled by pressure
    const u = (s.t - tc()) / 0.5, w = waveAt();
    s.place(v, w.clone().addScaledVector(F, 0.7 + u * 0.6), c.pos);
    v.pos.y = 0.7 + Math.sin(Math.min(1, u) * Math.PI * 0.62) * 2.3;
    v.root.rotation.z = lerp(0, 0.9, Math.min(1, u));
    if (Math.random() < 0.7) g.fx.sparks(v.pos.clone().setY(v.pos.y + 1), 3, YORU.mint, 6);
  }

  // ------------------------------------------------------------- 5 · pressure detonation
  if (s.t >= td() && s.prevT < td()) {
    const at = ground(s.v.pos);
    v.root.rotation.z = 0;
    s.flash(0.7); g.post.impactFrame(0.1, 0xe6fff2); s.slow(0.2, 0.95); s.shake(1.7); s.stop(0.12);
    s.sfx.boom(1.4); s.sfx.crack(); audio.thunder(); audio.clang();
    s.vfx.pillar(at.clone(), 1.2, 16, col[0], col[2], 1.0, 'light');
    s.vfx.pillar(at.clone(), 2.5, 10, YORU.violet, YORU.ink, 1.2, 'void');
    s.vfx.shock(at.clone().setY(1.2), 13, col[0], 0.85);
    s.vfx.shock(at.clone().setY(0.1), 18, YORU.violet, 1.0, { ground: true });
    s.vfx.shock(at.clone().setY(0.1), 11, YORU.mint, 0.7, { ground: true });
    s.vfx.shards(at.clone().setY(0.4), 18, 0x5a4a3a, 12, 1.8, { kind: 'box', size: 1.1, up: 6 });
    s.vfx.particles({ at: at.clone().setY(1), n: 140, spread: 'sphere', speed: 14, life: 0.9, colors: [YORU.mint, YORU.violet], size: 0.13, gravity: 8 });
    s.vfx.impact(s.vpos(1), col[0], YORU.mint, 2);
    s.vfx.crater(at.clone(), 5.5, 0x03140d);
    g.post.shockAt(s.vpos(1), 2.2, 1.6, 0.9);
    g.world.blast(at, 14, 14);
    g.fx.light(at.clone().setY(2), YORU.emerald, 22, 0.5, 20);
    s.finish({ kb: 13, up: 12 });
    s.wide(() => ground(s.v.pos).setY(1.2), 21, 7.5, Math.PI / 2, 56, 0.2);
    g.fx.ring(at, 12, YORU.emerald, 0.9);
  }
  // eruptions follow the cut, spaced along the trench and timed by distance from the blast
  if (s.t >= td() + 0.05 && s.t < td() + 0.75) {
    const a = Math.floor((s.t - td() - 0.05) / 0.07), b = Math.floor((s.prevT - td() - 0.05) / 0.07);
    for (let i = Math.max(0, b + 1); i <= a; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1;
      const p = ground(s.origin).addScaledVector(F, side * k * 4.6 + 3);
      s.vfx.pillar(p.clone().addScaledVector(R, (Math.random() - 0.5) * 1.6), 0.75, 8 + Math.random() * 5, YORU.emerald, YORU.ink, 0.8, 'void');
      // These ground impulses can break arena colliders; keep them on the authored lane.
      g.world.blast(p, 5, 5); if (i % 3 === 0) s.sfx.boom(0.45);
    }
  }

  // ------------------------------------------------------------- 6 · return Yoru to the sheath, hand the camera back
  s.at(4.2, () => {
    s.pose(c, P.sheathe); g.fx.ring(c.pos, 5, YORU.mint, 0.7);
    s.cam({ pos: () => c.pos.clone().addScaledVector(F, -8.8).addScaledVector(R, 2.4).setY(c.pos.y + 5.3), look: () => c.pos.clone().addScaledVector(F, 9).add(up(1.4)), fov: 54, blend: 0.9 });
  });
  s.at(4.75, () => { audio.sheathe(); c.applyStyle(0); eyeGlow(0xffa800); s.grade(0x8a8a98, 0.1); g.darkA = 0; });
}
