import * as THREE from 'three';
import type { ArtDef, ArtScene } from './director';
import { P } from './director';
import { V, lerp, hush } from './kit';
import { ShivaFx, ease, easeOut, AGNI } from './shivaFx';
import { merge, torso } from '../poses';
import { SV_STANCE, SV_CHARGE } from '../shivaMoves';
import type { Pose } from '../rig';

/**
 * TANDAVA · VŨ ĐIỆU DIỆT THẾ — rebuilt as an eight-act cinematic.
 *
 *  I    0.0  Pháp tướng      Shiva stands still; the Prabhamandala opens behind his back, a Sri-Yantra ignites the floor.
 *  II   1.2  Tāṇḍava         four beats of the dance; every stamp is a shock front with inertia, giants of the dance
 *                            echo across the sky, three Samsara rings of fire spin up around the body.
 *  III  3.0  Trishula        trident raised — its three prongs braid three fire streams into one Agni orb.
 *  IV   3.8  Trinetra        extreme close-up: the third eye opens.
 *  V    4.6  Netra            the eye fires the flame-tongue ray; the orb is hurled down the same line.
 *  VI   4.9  Agni            impact → vortex of cosmic fire, Sri-Yantra scorched into the arena, the foe turns to ash.
 *  VII  6.5  Pralaya         the cycle closes: shock dome, the foe is reborn from the ash and thrown.
 *  VIII 7.2  Vibhuti         ash falls; Shiva, serene again, under his fading halo; camera returns to the fight.
 *
 * Damage budget is unchanged (def.dmg = 112): small beats while the dance runs, ray ticks, vortex ticks, then the
 * remainder lands with the finishing blow. Everything is spawned through ArtVFX, so K.O./abort/reset clear it.
 */
const DUR = 8.4;
const FIRE = AGNI.fire, GOLD = AGNI.gold, ASHB = AGNI.ash;

// ---- poses (Nataraja vocabulary, see shiva.ts / shivaMoves.ts)
const WIDE: Pose = { thighL: [-0.2, 0, 0.5], kneeL: [0.62, 0, 0], thighR: [-0.2, 0, -0.5], kneeR: [0.62, 0, 0], P: [0, -0.3, 0] } as Pose;
const STAMP_A = merge(torso(0.7, 0.2), { thighR: [-1.4, 0, -0.12], kneeR: [1.35, 0, 0], thighL: [0.04, 0, 0.1], kneeL: [0.28, 0, 0] } as Pose, { armR: [-0.5, 0.3, -1.25], elbowR: [-0.3, 0, 0], handR: [0.6, 0, 0], armL: [-0.5, -0.2, 1.3], elbowL: [-0.2, 0, 0] } as Pose);
const STAMP_B = merge(torso(-0.7, 0.2), { thighL: [-1.4, 0, 0.12], kneeL: [1.35, 0, 0], thighR: [0.04, 0, -0.1], kneeR: [0.28, 0, 0] } as Pose, { armR: [-2.6, 0.2, -0.4], elbowR: [-0.4, 0, 0], handR: [1.2, 0, 0], armL: [-1.45, -0.2, 0.5], elbowL: [-1.35, 0, 0] } as Pose);
const NATARAJA = merge(torso(0, -0.2), { thighR: [0.04, 0, -0.12], kneeR: [0.4, 0, 0], thighL: [-1.45, 0, -0.1], kneeL: [1.5, 0, 0], footL: [-0.3, 0, 0], armR: [-0.5, 0.2, -0.3], elbowR: [-1.3, 0, 0], handR: [-1.1, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.4, 0, 0] } as Pose);
const TRI_UP = merge(torso(0.1, -0.15), WIDE, { armR: [-2.7, 0.15, -0.3], elbowR: [-0.45, 0, 0], handR: [1.3, 0, 0], armL: [-2.5, -0.2, 0.3], elbowL: [-0.4, 0, 0] } as Pose);
const TRI_AIM = merge(torso(-0.25, 0.1), WIDE, { armR: [-1.5, 0.15, -0.1], elbowR: [-0.12, 0, 0], handR: [0.2, 0, 0], armL: [-0.5, -0.2, 1.3], elbowL: [-0.2, 0, 0] } as Pose);
const EYE_OPEN = merge(torso(-0.05, -0.1), WIDE, { armR: [-1.5, 0.15, -0.1], elbowR: [-0.12, 0, 0], handR: [0.2, 0, 0], armL: [-1.4, -0.3, 0.9], elbowL: [-0.5, 0, 0], head: [-0.12, 0, 0] } as Pose);
const SERENE = SV_STANCE[0];

/** "Nhẹ" (lite) preset: 40% particle density; the shader layers below also drop their heaviest passes. */
const parts = (s: ArtScene, o: Parameters<ArtScene['vfx']['particles']>[0]) => s.vfx.particles({ ...o, n: Math.round((o.n ?? 120) * (s.g.post.cinematic ? 1 : 0.4)) });
const ash = (s: ArtScene, at: THREE.Vector3, o: Partial<Parameters<ArtScene['vfx']['particles']>[0]> = {}) =>
  parts(s, { at, n: 220, life: 2.4, speed: 6, size: 0.17, colors: [0xffa050, ASHB], gravity: -0.6, drag: 1.4, shape: 0, turb: 1.2, ...o });

export const shivaTandava: ArtDef = {
  id: 'shiva', name: 'TANDAVA · VŨ ĐIỆU DIỆT THẾ', vi: 'Nhãn thứ ba khai mở — hủy diệt và tái sinh', style: 'magic',
  trigger: { kind: 'field', range: 11, radius: 11, time: 0.6 }, dmg: 112, dur: DUR, col: [0xff6a1a, 0x6ad8ff, 0x1a0600],
  motif: { notes: [0, 1, 5, 7, 8], base: 147, type: 'sawtooth' }, authoredFinish: true,
  script(s) {
    const { c, v } = s;
    const F = () => s.vars.fx as ShivaFx;
    const g = s.g;
    const eye = () => F().eyePos();
    const vc = () => s.vpos(1.1);
    const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend: number) => s.cam({ pos, look, fov, blend });
    const home = () => c.pos;

    // ============================================================ I · Pháp tướng
    s.at(0, () => {
      const fx = new ShivaFx(s); s.vars.fx = fx;
      s.place(c, s.rel(-8.6, 0, 0), s.origin); s.pose(c, SERENE); s.pose(v, P.bound);
      fx.yantra(c.pos.clone(), 6.4, DUR - 0.2, 1.0);
      s.vars.halo = fx.halo(DUR - 0.4, 3.7, 0.2);
      hush(s, 0xff9a50, 0.3);
      s.sfx.gong(55); s.sfx.rumble(1.8, 0.35); s.sfx.bell(294, 3);
      parts(s, { at: c.pos.clone().setY(0.4), n: 260, spread: 'implode', radius: 5.5, life: 1.0, colors: [GOLD, FIRE], size: 0.12 });
      cam(() => { const u = ease(s.t / 1.2); return home().clone().addScaledVector(s.fwd, 4.4 - 1.0 * u).addScaledVector(s.right, 1.9).setY(0.5 + 0.5 * u); },
        () => home().clone().setY(home().y + 1.9 + 0.35 * ease(s.t / 1.2)), 42, 0);
    });
    s.every(0.2, 1.2, 0.18, () => ash(s, home().clone().setY(0.2), { n: 30, spread: 'ring', radius: 5.2, speed: 1.2, gravity: -2.5, life: 1.6, colors: [GOLD, FIRE], size: 0.13 }));
    s.at(0.9, () => { s.sfx.riser(0.4, 140, 600, 'sawtooth', 0.07); s.pose(c, merge(torso(0.15, -0.1), SV_CHARGE)); });

    // ============================================================ II · Tāṇḍava
    const BEATS = [1.2, 1.65, 2.1, 2.55];
    BEATS.forEach((tb, i) => {
      s.at(tb, () => {
        const fx = F(), R = 6.2 + i * 1.6;
        s.pose(c, i === 3 ? NATARAJA : i % 2 ? STAMP_B : STAMP_A); (s.vars.halo as { beat(): void }).beat();
        s.sfx.drum(1, 0, 78 + i * 10); s.sfx.boom(0.6 + i * 0.1);
        const p = fx.pralaya(home().clone(), R, 0.95, { wall: 1.4 + i * 0.3, thick: 0.45 });
        parts(s, { at: home().clone().setY(0.2), n: 220 + i * 60, spread: 'disc', speed: p.v0 * 1.3, drag: p.drag, life: 1.6, colors: [GOLD, ASHB], size: 0.15, gravity: -0.4, shape: 0 });
        parts(s, { at: home().clone().setY(0.2), n: 90, spread: 'up', speed: 7, drag: 0.8, life: 1.4, colors: [0xffe0a0, FIRE], gravity: -2.2, size: 0.12, radius: 1.4, turb: 1.5 });
        s.g.world.tint(home().x, home().z, R * 0.7, 0xff4010, 1, 0.02);
        g.fx.crack(home().clone().setY(0), 2.6 + i * 0.4, FIRE);
        g.fx.light(home().clone().setY(1.2), FIRE, 16, 0.4, 12);
        g.post.shockAt(home().clone().setY(0.6), 0.5 + i * 0.1, 1.3, 0.5);
        s.shake(0.22 + 0.06 * i); s.hit(0.03, { sfx: 'light', power: 0.4 });
        if (i % 2 === 0) s.at(tb + 0.28, () => fx.spectre(2.7 + i * 0.3, home().clone().addScaledVector(s.fwd, -6.5).addScaledVector(s.right, i ? -5 : 5), c.yaw, 1.7));
        else s.at(tb + 0.28, () => fx.spectre(3.2, home().clone().addScaledVector(s.fwd, -8).addScaledVector(s.right, 0), c.yaw, 1.5, 0.65));
      });
    });
    s.at(1.15, () => {
      F().rings(3.3, 0, 2.2);
      // A long sweep through the stamps, leaving the moving feet in frame.
      cam(() => {
        const u = s.t - 1.2, a = -0.5 + u * 0.5, yaw = Math.atan2(s.fwd.x, s.fwd.z) + a, R = 6.8 - u * 1.0;
        return V(home().x + Math.sin(yaw) * R, home().y + 1.7 + u * 0.3, home().z + Math.cos(yaw) * R);
      }, () => home().clone().setY(home().y + 1.5), 52, 0.5);
    });
    s.every(1.2, 3.0, 0.1, (i) => ash(s, home().clone().setY(1.2 + (i % 5) * 0.4), { n: 24, spread: 'disc', radius: 0.4, speed: 5, gravity: -1.5, life: 1.6, size: 0.12, swirl: 2 }));
    s.at(2.78, () => { s.pose(c, TRI_UP); s.sfx.riser(0.9, 110, 1800, 'sawtooth', 0.1); s.sfx.chord([0, 3, 7], 98, 2.4, 'sawtooth', 0.05); });

    // ============================================================ III · Trishula
    s.at(3.05, () => {
      s.vars.tri = F().trident(0, 2.9);
      s.pose(c, TRI_AIM); s.sfx.fire(1.8); hush(s, 0xff7a30, 0.28);
      cam(() => home().clone().addScaledVector(s.right, 4.6).addScaledVector(s.fwd, 3.2).setY(home().y + 2.4),
        () => F().apexWorld(0.4).lerp(home().clone().setY(home().y + 1.2), 0.6), 52, 0.25);
    });
    s.span(3.0, 7.7, () => { const t = s.t; c.pos.y = 1.5 * ease((t - 3.0) / 0.9) * (1 - ease((t - 6.6) / 1.1)); });
    s.every(3.1, 4.6, 0.12, () => {
      const ap = F().apexWorld(1.1);
      parts(s, { at: ap, n: 26, spread: 'implode', radius: 2.2, life: 0.4, colors: [0xffffff, GOLD], size: 0.1 });
      s.hit(0.015, { sfx: 'light', power: 0.3 });
    });
    s.at(3.5, () => { for (let i = 0; i < 3; i++) g.fx.sparks(F().prongWorld(i), 10, GOLD, 8); s.shake(0.3); });

    // ============================================================ IV · Trinetra
    s.at(3.5, () => { s.vars.eyeFx = F().eye(2.6, 0.35, 1.0); });
    s.at(3.8, () => {
      s.pose(c, EYE_OPEN); s.sfx.riser(0.8, 80, 1600, 'sine', 0.12); s.sfx.heart(); s.vars.eyeSet = 1;
      cam(() => { const u = ease((s.t - 3.8) / 0.8), e = eye(); return e.clone().addScaledVector(s.fwd, 3.0 - 0.9 * u).addScaledVector(s.right, 1.1).setY(e.y - 0.1); },
        () => eye().clone().setY(eye().y - 0.06), 28, 0.16);
    });
    s.every(3.8, 4.6, 0.05, () => parts(s, { at: eye(), n: 18, spread: 'implode', radius: 1.8, life: 0.35, colors: [0xffffff, FIRE], size: 0.09 }));
    s.at(4.35, () => { g.post.impactFrame(0.05, 0xffd060); s.flash(0.35); s.sfx.gong(110); });

    // ============================================================ V · Netra: the ray of fate
    s.at(4.6, () => {
      const fx = F();
      fx.beam(1.35, () => vc(), 0.52);
      (s.vars.tri as { launch(to: THREE.Vector3, dur: number, now: number): void }).launch(vc().clone().setY(vc().y - 0.1), 0.3, s.t - 3.05);
      s.sfx.beam(1.3, 110); s.sfx.thunder(1.0); s.flash(0.6); s.shake(0.8); g.post.impactFrame(0.06, FIRE);
      s.vfx.shock(eye(), 2.6, GOLD, 0.35); s.vfx.shock(eye(), 4.2, FIRE, 0.5);
      parts(s, { at: eye(), n: 260, spread: 'cone', dir: s.fwd.clone(), cone: 0.5, speed: 20, life: 0.9, colors: [0xffffff, FIRE], size: 0.13, drag: 1.8 });
      g.post.shockAt(eye(), 0.8, 1.4, 0.5);
      (s.vars.eyeFx as { flare(): void }).flare();
      cam(() => home().clone().addScaledVector(s.right, 4.6).addScaledVector(s.fwd, 0.6).setY(home().y + 2.2),
        () => eye().clone().lerp(vc(), 0.55), 52, 0.1);
    });
    s.every(4.65, 5.95, 0.1, () => s.hit(0.02, { sfx: 'light', power: 0.5 }));
    s.every(4.7, 5.95, 0.06, () => { g.fx.sparks(vc(), 7, GOLD, 11); });

    // ============================================================ VI · Agni: the foe turns to ash, the vortex rises
    s.at(4.9, () => {
      const fx = F();
      fx.ashFigure(v, 1.75, v.pos.y);
      s.show(v, false, false);
      s.flash(1); s.stop(0.09); s.shake(1.2); g.post.impactFrame(0.08, 0xffffff);
      s.sfx.boom(2); s.sfx.thunder(1.6); s.sfx.crack();
      fx.vortex(s.origin.clone(), 24, 1.2, 4.6, 2.7);
      fx.yantra(s.origin.clone(), 9.6, 3.2, 0.7);
      const p = fx.pralaya(s.origin.clone(), 15, 1.5, { wall: 3.4, thick: 0.55 });
      parts(s, { at: s.origin.clone().setY(0.2), n: 900, spread: 'disc', speed: p.v0 * 1.35, drag: p.drag, life: 2.0, colors: [GOLD, ASHB], size: 0.17, gravity: -0.2, shape: 0 });
      parts(s, { at: s.origin.clone().setY(0.3), n: 650, spread: 'up', speed: 15, drag: 0.7, life: 2.4, colors: [0xffe0a0, FIRE], gravity: -3, size: 0.15, radius: 3, turb: 2.2, swirl: 2.5 });
      ash(s, s.origin.clone().setY(1), { n: 700, spread: 'up', speed: 10, life: 3.4, gravity: -0.9, radius: 4, swirl: 1.8, size: 0.2 });
      s.vfx.crater(s.origin, 5, 0x401000);
      g.fx.light(s.origin.clone().setY(2), FIRE, 30, 1.4, 22);
      g.post.shockAt(s.origin.clone().setY(1), 1.5, 1.4, 0.8);
      g.world.tint(s.origin.x, s.origin.z, 10, 0x300800, 1, 0.012);
      cam(() => { const mid = home().clone().lerp(s.origin, 0.5); return mid.addScaledVector(s.right, 12).setY(3.0 + (s.t - 4.9) * 1.5); },
        () => s.origin.clone().setY(5.5), 56, 0.25);
    });
    s.every(4.95, 6.45, 0.15, () => s.hit(0.012, { sfx: 'heavy', power: 0.5 }));
    s.every(4.95, 6.4, 0.1, (i) => {
      const a = i * 2.4, r = 2 + (i % 4) * 0.9;
      ash(s, s.origin.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r)), { n: 40, spread: 'up', speed: 9, gravity: -2, life: 2.2, swirl: 3 });
      if (i % 3 === 0) g.fx.crack(s.origin.clone().add(V(Math.cos(a) * r * 1.6, 0, Math.sin(a) * r * 1.6)), 2.2, FIRE);
    });
    s.at(5.75, () => {
      s.pose(c, SERENE); s.sfx.fire(1.6); s.sfx.shimmer(1.4, 900);
      cam(() => { const u = ease((s.t - 5.75) / 0.8); return s.origin.clone().addScaledVector(s.fwd, -(11 - 3.5 * u)).addScaledVector(s.right, 4).setY(0.8 + u * 0.8); },
        () => s.origin.clone().setY(9), 64, 0.3);
    });

    // ============================================================ VII · Pralaya: the cycle ends, and begins
    s.at(6.5, () => {
      const fx = F();
      s.flash(1); s.stop(0.14); s.shake(1.6); g.post.impactFrame(0.1, FIRE); g.slowmo(0.25, 0.7);
      s.sfx.boom(2.4); s.sfx.thunder(2); s.sfx.gong(49); s.sfx.bell(147, 3);
      const p = fx.pralaya(s.origin.clone(), 27, 1.9, { wall: 4.2, thick: 0.6 });
      parts(s, { at: s.origin.clone().setY(0.4), n: 1300, spread: 'disc', speed: p.v0 * 1.4, drag: p.drag, life: 2.4, colors: [0xffffff, GOLD], size: 0.17, gravity: 0.1, shape: 0 });
      parts(s, { at: s.origin.clone().setY(0.4), n: 800, spread: 'sphere', speed: 20, drag: 1.1, life: 2.2, colors: [GOLD, ASHB], size: 0.2, gravity: -0.5, turb: 2 });
      s.vfx.pillar(s.origin.clone(), 1.5, 40, 0xffffff, GOLD, 0.9, 'fire');
      s.vfx.crater(s.origin, 7.5, 0x401000);
      g.fx.light(s.origin.clone().setY(2), 0xfff0c8, 40, 1.2, 30);
      g.post.shockAt(s.origin.clone().setY(1), 2.0, 1.5, 0.9);
      s.show(v, true, false);
      s.finish({ kb: 10, up: 11 });
      cam(() => s.origin.clone().addScaledVector(s.right, 15).addScaledVector(s.fwd, -9).setY(10 + (s.t - 6.5) * 4),
        () => s.origin.clone().setY(2.5), 58, 0.12);
    });
    s.at(6.7, () => s.say('Hãy ngủ yên trong tro tàn, rồi sinh ra lần nữa.'));

    // ============================================================ VIII · Vibhuti
    s.at(7.2, () => {
      s.pose(c, SERENE); s.sfx.shimmer(1.6, 1300);
      cam(() => { const u = ease((s.t - 7.2) / 1.2); return home().clone().addScaledVector(s.fwd, 6.2).addScaledVector(s.right, 2.4 - 1.2 * u).setY(home().y + 1.8 + 1.3 * u); },
        () => home().clone().setY(home().y + 2.1), 45, 0.6);
    });
    s.every(6.55, 8.3, 0.12, () => {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 12;
      ash(s, s.origin.clone().add(V(Math.cos(a) * r, 9 + Math.random() * 3, Math.sin(a) * r)), { n: 26, spread: 'sphere', speed: 1.2, gravity: 0.9, drag: 0.9, life: 3, colors: [0xcad6ff, 0x5a6aa0], size: 0.14, turb: 0.8 });
    });
    s.every(6.6, 8.2, 0.2, () => ash(s, s.origin.clone().setY(0.2), { n: 30, spread: 'ring', radius: 6 + Math.random() * 6, speed: 0.8, gravity: -1.6, life: 2.2, colors: [GOLD, FIRE], size: 0.11 }));
    void easeOut; void lerp;
  },
};
