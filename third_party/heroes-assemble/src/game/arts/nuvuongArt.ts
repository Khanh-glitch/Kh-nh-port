import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, easeIn, easeOut, hush } from './kit';
import { MC, MeroFx, type Arrow } from './meroFx';
import { artHalo } from './artHalo';
import { HST, HU_POSES, HANCOCK_PROUD } from '../hancockMoves';
import { merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { Hancock } from '../hancock';

/**
 * HANQUIN — MERO MERO · NỮ HOÀNG TUYỆT MỸ  (3v3 R)
 *
 * Keeps the dodgeable shot and budget; the donor's new arrow/kick score starts after capture.
 * Shot list (cine time):
 *   0.00  Regal pose, perfume aura + royal mist, heart sigil. A giant crystal heart gathers in front of her and compresses.
 *   1.48  The heart bursts → 30 heart-tipped Slave Arrows curve in at extreme speed and pin the target; stone climbs.
 *   2.42  She streaks in on a silk trail.
 *   2.88  Three Haki-coated Hương Cước kicks (black/red lightning, crystal arcs, cracks spreading through the statue).
 *   3.78  Leap with a spiral of silk; a second heart forms above, compresses and pours into her heel.
 *   4.56  Heel-drop: statue shatters into rigid stone + crystal shards, Haki lightning, heart-shaped shock-waves.
 *   4.75+ The queen lands composed while petals fall; camera hands back to gameplay.
 */
const REGAL: Pose = merge(torso(0, -0.1), HST[1], HU_POSES.REGAL);
const HEARTP: Pose = merge(torso(0, 0.1), HST[1], HU_POSES.HEART, { head: [-0.2, 0, 0] });
const WINGP: Pose = merge(torso(0, 0.2), HST[1], HU_POSES.WING, { head: [-0.25, 0, 0] });
const AXE: Pose = merge(torso(0, 0.5), HST[1], HU_POSES.BAL, HU_POSES.FRONT);
const AWE: Pose = merge(torso(0.2, -0.3), { armR: [-1.0, 0.2, -0.5], armL: [-0.6, -0.2, 0.7], elbowR: [-0.8, 0, 0], elbowL: [-1.0, 0, 0], thighL: [-0.4, 0, 0.2], kneeL: [0.5, 0, 0], thighR: [0.3, 0, -0.2], kneeR: [0.3, 0, 0] });
const KICKS: Pose[] = [P.kickR, P.kickHigh, P.spin];
const KICK_T = [2.88, 3.22, 3.56];
const IMPACT = 4.56;
function mero(s: ArtScene) {
  if (s.g.headless) return undefined;
  let kit = s.vars.mero as MeroFx | undefined;
  if (!kit) { kit = new MeroFx(s.g, s.vfx); s.vars.mero = kit; const own = kit; s.onExit(() => own.dispose()); }
  return kit;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export const nuvuong: ArtDef = {
  id: 'nuvuong', name: 'MERO MERO · NỮ HOÀNG TUYỆT MỸ', vi: 'Mũi tên tim xuyên hồn — Hương cước bọc Haki, tượng đá vỡ dưới gót nữ vương', quote: 'Hãy hóa đá trong vẻ đẹp của ta.', style: 'magic',
  trigger: { kind: 'shot', range: 24, speed: 32 }, dmg: 98, dur: 6.7, authoredResolution: true, authoredHitFx: true, col: [MC.magenta, MC.rose, 0x1a0616],
  motif: { notes: [0, 4, 7, 12, 16, 19], base: 523, type: 'sine' },

  paint: artHalo({ style: 'tide', ink: [0x8a164f, 0xffabc4], fit: [1.05, 1.04], rate: 1.05, pulses: [[.22,.7,1.19,1.58,.6],[2.58,2.81,3.56,4.69,.6]] }),

  /** windup: compressed heart at her chest + sigil + aura so the opponent can read the attack */
  startup(s, _k) {
    if (s.vars.wu) return; s.vars.wu = 1;
    const m = mero(s), c = s.c;
    s.pose(c, HEARTP);
    if (!m) return;
    m?.heartSigil(c.pos, 3.0, 1.1, { lobes: s.fwd });
    m?.auraColumn(() => c.pos, 1.0, 4.2, 1.4); m?.mist(() => c.pos, 2.6, 1.6);
    const H = m.crystalHeart(0.1); let t = 0;
    s.vfx.attach(H.group, 0.5, (_kk, dt) => { t += dt; const u = Math.min(1, t / 0.45); H.group.position.copy(c.pos).addScaledVector(s.fwd, 0.85).setY(c.pos.y + 1.7); H.group.scale.setScalar(0.1 + easeOut(u) * 0.5); H.group.rotation.y += dt * 8; H.glow(1 + u);  });
    s.vfx.particles({ at: c.pos.clone().addScaledVector(s.fwd, 0.85).setY(c.pos.y + 1.7), n: 90, spread: 'implode', radius: 2.4, life: 0.45, colors: [MC.diamond, MC.magenta], size: 0.1, shape: 1 });
  },

  /** the dodgeable projectile: a spinning crystal heart wrapped in a double-helix of silk */
  shotProp(s, at) { return mero(s)?.heartMissile(at, 3) ?? null; },

  script(s: ArtScene) {
    const { c, v } = s, m = mero(s), hq = c as Hancock, full = s.full;
    const foot = () => hq.hm.footR.getWorldPosition(V()), knee = () => hq.hm.kneeRTip.getWorldPosition(V()), footL = () => hq.hm.footL.getWorldPosition(V());
    const vc = () => s.vpos(1.15), yaw = () => Math.atan2(s.fwd.x, s.fwd.z);
    const H1 = () => c.pos.clone().addScaledVector(s.fwd, 1.9).setY(c.pos.y + 2.35);

    // ------------------------------------------------------------------ A · the queen gathers her heart
    s.at(0, () => {
      s.place(c, s.rel(-4.6, 0, 0), s.origin); s.pose(c, REGAL, true); s.pose(v, AWE, true);
      hush(s, 0xd070ff, .29);
      m?.heartSigil(s.origin, 4.4, 4.9, { lobes: s.fwd });
      m?.heartSigil(c.pos, 2.7, 2.5, { lobes: s.fwd, cols: [MC.violet, MC.rose] });
      m?.auraColumn(() => c.pos, 1.15, 5.2, 2.7); m?.mist(() => c.pos, 3.6, 4.4);
      s.vfx.particles({ at: c.pos.clone().setY(0.2), n: full ? 100 : 50, spread: 'ring', radius: 2.4, speed: 0.6, swirl: 2.5, life: 1.9, gravity: -0.8, colors: [MC.diamond, MC.rose], size: 0.22, shape: 1 });
      s.sfx.heart(); s.sfx.chord([0, 4, 7, 12], 523, 2.2, 'sine', 0.06); s.sfx.shimmer(1.4, 1700);
      const t0 = s.t;
      s.cam({ pos: () => { const t = s.t - t0, a = 5.4 - t * 0.7, f = 0.5 + t * 0.7; return c.pos.clone().addScaledVector(s.right, a).addScaledVector(s.fwd, f).setY(c.pos.y + 0.9 + t * 0.35); }, look: () => c.pos.clone().addScaledVector(s.fwd, 1.0).setY(c.pos.y + 1.95), fov: 40, blend: 0 });
    });
    s.at(0.05, () => {
      if (!m) return;
      const H = m.crystalHeart(1); s.vars.H1s = 1;
      s.vfx.attach(H.group, 1.65, () => {
        const t = s.t;
        const sc = t < 1.3 ? 0.25 + 1.15 * easeOut(Math.max(0, (t - 0.05) / 1.25)) + Math.sin(t * 22) * 0.035 * (t / 1.3)
          : t < 1.48 ? 1.4 - 0.55 * ((t - 1.3) / 0.18) : 0.85 + 1.3 * easeOut(Math.min(1, (t - 1.48) / 0.17));
        s.vars.H1s = sc; H.group.position.copy(H1()); H.group.scale.setScalar(sc); H.group.rotation.y = t * (1.4 + t * 2.4);
        H.glow(1 + Math.min(1.8, t * 1.3)); H.fade(t > 1.48 ? Math.max(0, 1 - (t - 1.48) / 0.17) : 1);
      });
      for (let i = 0; i < 3; i++) {
        m.heartLine(() => { const a = s.t * (2.2 + i * 0.7) + i * Math.PI / 3; return { c: H1(), r: V(Math.cos(a), 0, Math.sin(a)), u: V(0, 1, 0), s: (s.vars.H1s as number) * 1.65 }; },
          1.6, a => a * 4, 0.14, i === 1 ? [MC.violet, MC.rose, MC.diamond] : [MC.magenta, MC.rose, MC.diamond], 0.12);
      }
    });
    s.at(0.15, () => { s.vfx.particles({ at: H1(), n: full ? 150 : 80, spread: 'implode', radius: 3.8, life: 1.1, colors: [MC.diamond, MC.magenta], size: 0.12, shape: 1 }); s.sfx.riser(1.3, 150, 1300, 'sine', 0.1); });
    s.at(0.7, () => { s.pose(c, HEARTP); s.sfx.heart(); s.vfx.particles({ at: H1(), n: 100, spread: 'implode', radius: 3, life: 0.8, colors: [MC.rose, MC.violet], size: 0.1, shape: 1 }); });
    s.at(1.3, () => { s.vfx.particles({ at: H1(), n: 120, spread: 'implode', radius: 2.4, life: 0.2, colors: [MC.diamond, MC.diamond], size: 0.14, shape: 1 }); s.sfx.drum(2, 0.1, 70); s.shake(0.2); });

    // ------------------------------------------------------------------ B · the heart ruptures: Slave Arrow rain
    s.at(1.46, () => {
      s.pose(c, WINGP);
      const stt = m?.statue(v); s.vars.st = stt; s.vars.crack = 0; s.vars.crackT = 0; s.vars.arrows = [];
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -4.8).addScaledVector(s.right, 3.4).setY(c.pos.y + 3.0), look: () => s.origin.clone().lerp(H1(), 0.4).setY(1.7), fov: 56, blend: 0.12 });
    });
    s.at(1.48, () => {
      const at = H1(), N = full ? 26 : 14, arrows = s.vars.arrows as Arrow[];
      s.flash(0.7); s.stop(0.07); s.shake(0.55); s.sfx.boom(0.9); s.sfx.shimmer(1.2, 2300); s.sfx.zap(3);
      s.g.post.impactFrame(0.07, MC.magenta); s.g.post.shockAt(at.clone(), 0.8, 1.2, 0.5);
      m?.heartSigil(c.pos, 7.5, 0.9, { mode: 'shock', lobes: s.fwd });
      m?.sparks(at, full ? 80 : 40, 16); m?.petals(at, 60, 1.5);
      m?.shatter(at, { stone: 1, crystal: 34, radius: 0.35, height: 0.6, y0: at.y - 0.3, speed: 9, life: 1.8, size: 0.9 });
      if (!m) return;
      let n = 0;
      for (let i = 0; i < N; i++) {
        const sky = i % 3 === 2, a = i * 2.399, from = sky ? s.origin.clone().add(V(Math.cos(a) * rnd(3, 7), rnd(8, 12), Math.sin(a) * rnd(3, 7))) : at.clone().add(V(rnd(-0.5, 0.5), rnd(-0.4, 0.4), rnd(-0.5, 0.5)));
        const b = rnd(0, 6.28), to = s.origin.clone().add(V(Math.cos(b) * 0.36, rnd(0.35, 2.0), Math.sin(b) * 0.36)), flight = rnd(0.24, 0.34), delay = i * 0.034 + rnd(0, 0.02);
        const arrow = m.slaveArrow(from, to, { delay, flight, hold: Math.max(0.3, IMPACT + 0.02 - 1.48 - delay - flight), bend: (i % 2 ? 1 : -1) * rnd(2.5, 6), scale: 1.25,
          onLand: (p) => { m?.sparks(p, 12, 6); s.g.fx.ring(p, 1.3, MC.magenta, 0.28, p.y - s.origin.y); if ((n++ % 4) === 0) { s.sfx.slash(1.6); s.sfx.stone(); } } });
        arrows.push(arrow);
      }
    });
    s.at(1.6, () => s.cam({ pos: () => s.origin.clone().addScaledVector(s.right, 3.6).addScaledVector(s.fwd, -0.4).setY(1.5), look: () => s.vpos(1.1), fov: 42, blend: 0.1 }));
    s.every(1.75, 2.4, 0.2, i => { if (i > 3) return; s.hit(0.04, { sfx: 'light', power: 0.5 }); s.sfx.hit(0.7); s.g.post.shockAt(vc(), 0.35, 1.1, 0.3); s.shake(0.16); });
    s.at(2.15, () => { s.vfx.particles({ at: s.origin.clone().setY(0.2), n: 70, spread: 'up', speed: 3, life: 1.1, colors: [MC.quartz, MC.rose], size: 0.12, drag: 1.2 }); s.sfx.stone(); });

    // ------------------------------------------------------------------ C · Hương Cước bọc Haki
    s.at(2.42, () => {
      s.pose(c, P.lean); s.sfx.whoosh(0.3, 3600, 0.45); s.sfx.riser(0.4, 300, 2200, 'sawtooth', 0.08);
      m?.trail(() => c.pos.clone().setY(c.pos.y + 1.1), 0.75, { N: 26, width: 0.55 });
      m?.trail(() => foot(), 0.75, { N: 26, width: 0.3, cols: [MC.violet, MC.rose, MC.diamond] });
      m?.petals(c.pos.clone().setY(0.4), 40, 1.2, true);
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -2.8).addScaledVector(s.right, 1.8).setY(c.pos.y + 1.4), look: () => s.origin.clone().lerp(c.pos, 0.3).setY(1.2), fov: 54, blend: 0.08 });
    });
    s.span(2.42, 2.6, u => { const e = easeOut(u); s.place(c, s.rel(lerp(-4.6, -1.75, e), 0, Math.sin(u * Math.PI) * 0.35), s.origin); });
    s.at(2.6, () => { s.place(c, s.rel(-1.75, 0, 0), s.origin); s.cam({ pos: () => s.rel(-1.2, 3.8, 1.2), look: () => s.vpos(1.1).lerp(c.pos.clone().setY(1.2), 0.3), fov: 44, blend: 0.1 }); });

    KICK_T.forEach((kt, i) => {
      s.at(kt - 0.1, () => {
        s.pose(c, KICKS[i]); s.sfx.whoosh(0.2, 4200, 0.4);
        m?.trail(() => foot(), 0.55, { N: 24, width: 0.42, cols: [MC.violet, MC.magenta, MC.diamond] });
        if (i === 2) m?.trail(() => footL(), 0.55, { N: 24, width: 0.36, cols: [MC.violet, MC.rose, MC.diamond] });
        const fw = yaw() + [0.4, -0.4, 0][i], rev = i % 2 === 1;
        m?.arc(c.pos.clone().setY(c.pos.y + 1.0), fw, [0.5, -0.7, 1.15][i], 2.15, rev ? 2.9 : 0.2, rev ? 0.2 : 2.9, 0.4, 0.42);
        s.cam(i === 0 ? { pos: () => s.rel(-1.3, 4.6, 0.8), look: () => s.vpos(1.2), fov: 42, blend: 0.07 }
          : i === 1 ? { pos: () => s.origin.clone().addScaledVector(s.fwd, 3.4).addScaledVector(s.right, -2.4).setY(1.5), look: () => vc().lerp(c.pos.clone().setY(1.2), 0.45), fov: 44, blend: 0.07 }
          : { pos: () => { const a = (s.t - kt) * 3.2 + 0.4, p = vc(); return V(p.x + Math.sin(yaw() + a) * 5.4, 1.7, p.z + Math.cos(yaw() + a) * 5.4); }, look: () => vc(), fov: 42, blend: 0.05 });
      });
      s.at(kt, () => {
        const at = vc();
        s.vars.crackT = 0.3 * (i + 1);
        for (let b = 0; b < (full ? 3 : 2); b++) m?.hakiBolt(foot(), at.clone().add(V(rnd(-0.6, 0.6), rnd(-0.5, 0.7), rnd(-0.6, 0.6))), { life: 0.24, width: 0.32, jag: 0.5, n: 12 });
        m?.hakiBolt(at, at.clone().add(V(rnd(-3, 3), rnd(-0.3, 1.4), rnd(-3, 3))), { life: 0.3, width: 0.3, jag: 0.7, n: 14, branches: 3 });
        m?.sparks(at, 36, 11, true); m?.shatter(s.origin, { stone: 14, crystal: 8, radius: 0.4, height: 2.0, speed: 6, dir: s.fwd, push: 3, life: 1.8, size: 0.7 });
        s.hit(0.07, { sfx: 'heavy', power: 0.9 }); s.stop(0.06); s.shake(0.45); s.sfx.crack(); s.sfx.hit(1.1); s.sfx.zap(2);
        s.g.post.shockAt(at.clone(), 0.55, 1.2, 0.4); s.g.fx.ring(at, 3, MC.red, 0.3, at.y - s.origin.y);
      });
    });
    s.every(2.8, IMPACT, 0.08, () => { m?.hakiBolt(foot(), knee().add(V(rnd(-0.2, 0.2), 0.25, rnd(-0.2, 0.2))), { life: 0.1, width: 0.15, jag: 0.16, n: 6, branches: 0 }); });

    // ------------------------------------------------------------------ D · leap, second heart compresses into her heel
    s.at(3.78, () => {
      s.pose(c, P.spin); s.sfx.riser(0.75, 200, 1500, 'sawtooth', 0.1); s.sfx.whoosh(0.4, 2400, 0.4);
      m?.trail(() => foot(), 0.95, { N: 34, width: 0.45, cols: [MC.violet, MC.magenta, MC.diamond] });
      m?.trail(() => footL(), 0.95, { N: 34, width: 0.4, cols: [MC.violet, MC.rose, MC.diamond] });
      s.cam({ pos: () => V(s.origin.x + Math.sin(yaw() + 2.3) * 8.5, 1.0, s.origin.z + Math.cos(yaw() + 2.3) * 8.5), look: () => c.pos.clone().setY(c.pos.y + 1.6 + 1.2), fov: 52, blend: 0.1 });
    });
    s.span(3.78, 4.22, u => { s.place(c, s.rel(lerp(-1.75, -2.2, u), 0, 5.2 * easeOut(u)), s.origin); c.root.rotation.y += 0.55; });
    s.span(4.22, 4.32, () => { s.face(c, s.origin); s.pose(c, P.armsWide); });
    s.span(4.32, IMPACT, u => { s.place(c, s.rel(lerp(-2.2, -0.9, easeIn(u)), 0, 5.2 * (1 - easeIn(u)) + 0.15), s.origin); s.pose(c, P.kickHigh); });
    s.at(3.86, () => {
      if (!m) return;
      const H = m.crystalHeart(1), behind = () => c.pos.clone().addScaledVector(s.fwd, -1.7).setY(c.pos.y + 1.7);
      s.vfx.attach(H.group, IMPACT + 0.02 - 3.86, () => {
        const t = s.t; let sc = 0.25 + 1.65 * easeOut(Math.min(1, (t - 3.86) / 0.4)); const p = behind();
        if (t > 4.25) { const u = Math.min(1, (t - 4.25) / (IMPACT - 4.25)), e = easeIn(u); p.lerp(foot(), e); sc = 1.9 * (1 - e) + 0.1; }
        H.group.position.copy(p); H.group.scale.setScalar(sc); H.group.rotation.y = t * 4.5; H.glow(2.2 + Math.sin(t * 30) * 0.4);
      });
      for (let i = 0; i < 2; i++) m.heartLine(() => { const a = s.t * (3 + i) + i * 1.7; const sc = Math.max(0.2, (s.t > 4.25 ? 1.9 * (1 - easeIn(Math.min(1, (s.t - 4.25) / 0.31))) : 1.9) * 1.6); return { c: behind(), r: V(Math.cos(a), 0, Math.sin(a)), u: V(0, 1, 0), s: sc }; }, 0.68, a => a * 5, 0.13, [MC.violet, MC.rose, MC.diamond], 0.1);
      s.vfx.particles({ at: behind(), n: 120, spread: 'implode', radius: 3.4, life: 0.5, colors: [MC.diamond, MC.magenta], size: 0.1, shape: 1 });
    });
    s.at(4.25, () => {
      s.sfx.riser(0.3, 600, 3200, 'square', 0.07); s.sfx.drum(2, 0.1, 80);
      s.vfx.orb(() => foot(), 0.6, MC.diamond, MC.magenta, IMPACT - 4.25 + 0.02, { style: 0, grow: 0.0 });
      s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, -1.8).addScaledVector(s.right, 5.2).setY(1.4 + c.pos.y * 0.45), look: () => c.pos.clone().setY(c.pos.y + 0.9).lerp(vc(), 0.3), fov: 46, blend: 0.07 });
    });
    s.every(4.2, IMPACT, 0.05, () => { m?.hakiBolt(foot(), knee().add(V(0, 0.4, 0)), { life: 0.08, width: 0.22, jag: 0.2, n: 6, branches: 1 }); });

    // ------------------------------------------------------------------ E · the heel drop
    s.at(IMPACT, () => {
      const at = vc(), arrows = (s.vars.arrows as { root: THREE.Object3D }[]) ?? [], stt = s.vars.st as { obj: THREE.Object3D } | undefined;
      s.place(c, s.rel(-0.9, 0, 0.1), s.origin); s.pose(c, AXE, true);
      for (const a of arrows) s.g.fx.expireTimed(a.root);
      if (stt) s.g.fx.expireTimed(stt.obj);
      v.setVisible(true);
      m?.shatter(s.origin, { stone: 95, crystal: 52, radius: 0.55, height: 2.3, speed: 11, dir: s.fwd, push: 6, life: 3.6 });
      m?.shatter(s.origin, { stone: 36, crystal: 18, radius: 1.3, height: 0.6, speed: 16, life: 3.0, size: 0.8 });
      for (let i = 0; i < (full ? 10 : 6); i++) { const a = i * 0.628 + rnd(-0.2, 0.2), r = rnd(5, 9); m?.hakiBolt(at, s.origin.clone().add(V(Math.cos(a) * r, 0.2, Math.sin(a) * r)), { life: 0.32, width: 0.42, jag: 0.9, n: 16, branches: 3 }); }
      m?.heartSigil(s.origin, 12.5, 0.95, { mode: 'shock', lobes: s.fwd }); m?.heartSigil(s.origin, 7.5, 0.75, { mode: 'shock', delay: 0.08, lobes: s.fwd.clone().negate(), cols: [MC.violet, MC.rose] });
      s.vfx.shock(s.origin.clone().setY(0.1), 16, MC.violet, 0.85, { ground: true }); s.vfx.crater(s.origin, 3.2, 0x601040);
      m?.petals(at, 100, 5); s.vfx.shards(at, 40, MC.rose, 6, 3, { kind: 'petal', emissive: MC.rose });
      m?.sparks(at, 90, 18); m?.sparks(at, 40, 12, true);
      s.flash(1); s.stop(0.16); s.shake(1.3); s.g.post.impactFrame(0.12, 0xffffff); s.g.post.shockAt(at.clone(), 1.2, 1.4, 0.7);
      s.sfx.crack(); s.sfx.boom(1.5); s.sfx.stone(); s.sfx.shimmer(1.6, 2400); s.sfx.bell(880, 2.2); s.sfx.thunder(0.7);
      s.say('Hãy hóa đá trong vẻ đẹp của ta.');
      s.finish({ kb: 10, up: 8, koEchoUntil: IMPACT + .42 });
      s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, -5.2).addScaledVector(s.right, 4.4).setY(2.3), look: () => s.origin.clone().setY(1.3), fov: 42, blend: 0.02 });
    });
    s.at(IMPACT + 0.3, () => s.wide(() => s.origin.clone().setY(1.9), 11.5, 3.2, Math.PI * 0.72, 50, 0.45));
    s.at(IMPACT + 0.2, () => { s.place(c, s.rel(-1.5, 0, 0), s.origin); s.pose(c, HANCOCK_PROUD); m?.auraColumn(() => c.pos, 1.3, 5.4, 2.0, [MC.magenta, MC.rose, MC.gold]); });
    s.at(5.35, () => s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, 4.6).addScaledVector(s.right, 1.5).setY(c.pos.y + 1.1), look: () => c.pos.clone().setY(c.pos.y + 1.45), fov: 38, blend: 0.55 }));
    s.every(IMPACT + 0.2, 6.5, 0.28, () => { m?.petals(c.pos.clone().add(V(rnd(-2, 2), 3.4, rnd(-2, 2))), 14, 1.6); });

    // ------------------------------------------------------------------ continuous: petrification level & cracks
    const stt = s.vars.st as ReturnType<MeroFx['statue']> | undefined;
    {
      const t = s.t, lv = t < 1.6 ? 0 : t < 2.5 ? 0.55 * ((t - 1.6) / 0.9) : t < 3.75 ? 0.55 + 0.47 * ((t - 2.5) / 1.25) : 1.02;
      stt?.level(lv);
      const cur = (s.vars.crack as number) ?? 0, tgt = (s.vars.crackT as number) ?? 0; s.vars.crack = cur + (tgt - cur) * Math.min(1, s.dt * 9);
      stt?.crack(t > 4.3 ? Math.min(1.2, tgt + (t - 4.3) * 1.5) : (s.vars.crack as number));
      if (lv >= 1 && t < IMPACT) v.setVisible(false);
    }
  },
};
