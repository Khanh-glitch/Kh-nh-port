import * as THREE from 'three';
import { P, type ArtDef } from './director';
import { V, lerp, ease, easeOut, easeIn, bezier, hush, build } from './kit';
import { merge, torso, L_AIR } from '../poses';
import { P_EMBER } from '../fx';
import { Unibeam } from './unibeam';
import type { ThienCo } from '../thienco';
import { audio } from '../audio';

const UB_IGNITE = merge(torso(0, -0.2), L_AIR, { armR: [0.25, 0, -1.0], elbowR: [-0.5, 0, 0], handR: [0, 0, 0], armL: [0.25, 0, 1.0], elbowL: [-0.5, 0, 0], handL: [0, 0, 0] });
const UB_GATHER = merge(torso(0.1, 0.05), L_AIR, { armR: [-0.7, 0.55, -0.5], elbowR: [-1.3, 0, 0], handR: [0, 0, 0], armL: [-0.7, -0.55, 0.5], elbowL: [-1.3, 0, 0], handL: [0, 0, 0] });
const UB_FIRE = merge(torso(0, 0), L_AIR, { armR: [-1.28, 0.1, -0.08], elbowR: [-0.05, 0, 0], handR: [1.55, 0, 0], armL: [-1.28, -0.1, 0.08], elbowL: [-0.05, 0, 0], handL: [1.55, 0, 0], spine: [-0.2, 0, 0], chest: [-0.14, 0, 0], head: [0.18, 0, 0] });
const UB_COOL = merge(torso(0.2, 0.1), L_AIR, { armR: [0.5, 0, -0.7], elbowR: [-0.6, 0, 0], handR: [0, 0, 0], armL: [0.5, 0, 0.7], elbowL: [-0.6, 0, 0], handL: [0, 0, 0] });
const T_FIRE = 2.35, T_OFF = 5.0, HOVER = 2.4, DIST = 10.5;
/** lateral position of the contact point: dwell on the target → sweep right → rake back across the arena → return */
const sweepX = (t: number) => t < 2.95 ? 0 : t < 3.5 ? 14 * ease((t - 2.95) / 0.55) : t < 4.35 ? 14 - 28 * ease((t - 3.5) / 0.85) : t < 4.7 ? -14 * (1 - ease((t - 4.35) / 0.35)) : 0;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export const thienco: ArtDef = {
  id: 'thienco', name: 'UNIBEAM OVERDRIVE · Mk.Ø', vi: 'Lò phản ứng hồ quang quá tải — khóa mục tiêu, tia hủy diệt quét ngang chiến trường', style: 'tech',
  trigger: { kind: 'shot', range: 24, speed: 46 }, dmg: 100, dur: 6.4, col: [0x35e6ff, 0xffc43a, 0x061a40],
  motif: { notes: [0, 7, 12, 19, 24], base: 392, type: 'sawtooth' },
  script(s) {
    const { c, v } = s, g = s.g, t = s.t, dt = s.dt;
    const tc = c as unknown as ThienCo;
    const ub = (s.vars.ub ??= new Unibeam(s)) as Unibeam;
    const G = (s.vars.G ??= V()) as THREE.Vector3, Gp = (s.vars.Gp ??= V()) as THREE.Vector3, vel = (s.vars.vel ??= V()) as THREE.Vector3;
    const beamOn = t >= T_FIRE && t < T_OFF;
    const chest = () => ub.chest();
    const vc = () => s.vpos(1.15);

    // ================= actor choreography (every frame) =================
    const rise = ease(clamp01((t - 0.1) / 1.2));
    const hoverPos = s.rel(-DIST, 0, 0);
    const base = s.start.clone().lerp(hoverPos, rise);
    const yBase = t < 5.25 ? easeOut(clamp01((t - 0.05) / 1.0)) * HOVER : HOVER * (1 - ease(clamp01((t - 5.25) / 0.95)));
    const fireT = t - T_FIRE;
    const target = beamOn ? 0.5 * easeOut(clamp01(fireT / 0.5)) : 0;
    s.vars.push = lerp((s.vars.push as number | undefined) ?? 0, target, Math.min(1, dt * 7));
    const impulse = fireT >= 0 && t < T_OFF + 0.6 ? 1.1 * Math.exp(-fireT * 5.5) : 0;      // reaction to the first shot
    // Simulation recoil follows the authored sweep, not a renderer/rig sample.
    const dh = s.fwd.clone().multiplyScalar(DIST).addScaledVector(s.right, sweepX(t)).normalize();
    const tremor = beamOn ? Math.sin(t * 83) * 0.025 : 0;
    s.place(c, base.addScaledVector(dh, -((s.vars.push as number) + impulse)).setY(yBase + tremor));
    c.pos.y = Math.max(0, yBase + tremor);
    const aimX = beamOn || t > T_FIRE - 0.5 ? sweepX(t) : 0;
    s.face(c, s.origin.clone().addScaledVector(s.fwd, 5.6).addScaledVector(s.right, aimX));
    // victim: pinned in the lock, then raked by the beam
    if (t < T_OFF) {
      v.pos.y = lerp(v.pos.y, 1.3 + Math.sin(t * (beamOn ? 45 : 5)) * (beamOn ? 0.05 : 0.08), Math.min(1, dt * 6));
      s.face(v, c.pos);
    }
    // thrusters: nozzles brace harder the more the cannon pushes
    const hov = t > 0.08 && t < 5.2 ? 1 : t >= 5.2 ? 1 - clamp01((t - 5.2) / 0.95) : 0;
    const level = hov * (beamOn ? 1.5 : t > 1.2 && t < T_FIRE ? 1.15 : 0.85);
    if (tc.thr) { tc.thr.back.forEach(x => x.set(level, dt)); tc.thr.feet.forEach(x => x.set(level * 0.9, dt)); tc.thr.palms.forEach(x => x.set(beamOn ? 1 : t > 1.5 && t < T_FIRE ? 0.5 : 0, dt)); }
    ub.jet = level * (beamOn ? 1 : 0.8);

    // ================= Unibeam state =================
    ub.sampleMuzzle();
    // contact point: the line muzzle → target centre, continued down to the floor, shifted by the sweep
    const m = ub.muzzle, k = m.y / Math.max(0.5, m.y - vc().y);
    const g0 = m.clone().lerp(vc(), k).setY(0).addScaledVector(s.right, sweepX(t));
    Gp.copy(G); G.copy(g0);
    ub.tgt.copy(t < T_FIRE ? vc() : G);
    ub.w = t < T_FIRE ? 0 : t < T_OFF ? clamp01(fireT / 0.14) * (1 + 0.25 * Math.max(0, 1 - fireT / 0.45)) : Math.max(0, 1 - (t - T_OFF) / 0.28) * (0.65 + 0.35 * Math.sin(t * 90));
    ub.pre = t > 1.75 && t < T_FIRE ? clamp01((t - 1.75) / 0.3) * (0.7 + 0.3 * Math.sin(t * 40)) : 0;
    ub.focus = t < 1.35 ? 0 : t < T_OFF + 0.1 ? clamp01((t - 1.35) / (T_FIRE - 1.35)) : Math.max(0, 1 - (t - T_OFF - 0.1) / 0.3);
    ub.heatEnd = t > T_FIRE ? 0.35 + 0.65 * clamp01(fireT / 2.4) : 0;
    ub.reticle = t < 0.7 ? 0 : t < T_FIRE ? clamp01((t - 0.7) / 0.2) : Math.max(0, 1 - (t - T_FIRE) / 0.3);
    ub.lock = clamp01((t - 0.75) / 0.85);
    // continuous poses
    s.pose(c, t < 0.55 ? UB_IGNITE : t < 1.45 ? UB_GATHER : t < T_OFF + 0.12 ? UB_FIRE : t < 5.9 ? UB_COOL : t < 6.2 ? P.land : P.stand);
    s.pose(v, t < 2.3 ? P.float : t < T_OFF ? P.hurt : P.hurt);
    ub.update(dt);

    // ================= beats =================
    // -- 0.00 reactor ignition, tight on the chest
    s.at(0, () => {
      hush(s, 0x0a2a5a, 0.25); g.darkA = Math.max(g.darkA, 0.18);
      s.cam({ pos: () => chest().addScaledVector(s.fwd, 1.9).addScaledVector(s.right, 0.6).setY(chest().y + 0.12), look: () => chest(), fov: 36, blend: 0 });
      s.vfx.glyph(c.pos.clone().setY(0.07), 3.4, 0x35e6ff, 'circuit', 2.0);
      s.vfx.particles({ at: chest(), n: 240, spread: 'implode', radius: 2.4, life: 0.8, colors: [0xffffff, 0x35e6ff], size: 0.1 });
      s.vfx.orb(() => { const u = ease(clamp01((s.t - 1.4) / 0.7)); return chest().addScaledVector(s.fwd, 0.35).lerp(ub.muzzle, u); }, 0.36, 0xffffff, 0x35e6ff, 2.5, { style: 0, grow: 1.9 });
      g.fx.light(chest(), 0x35e6ff, 28, 0.5, 12);
      s.sfx.riser(1.9, 90, 1500, 'sawtooth', 0.09); audio.servo();
      tc.tfx?.corePulse(chest(), 1.2);
    });
    s.at(0.22, () => { s.vfx.shock(chest(), 2.6, 0x35e6ff, 0.4); g.post.shockAt(chest(), 0.8, 1.3, 0.5); s.flash(0.4); s.stop(0.05); s.sfx.hit(1.2); });
    s.at(0.62, () => {
      s.vfx.shock(chest(), 3.6, 0xffffff, 0.45); s.vfx.glyph(chest().addScaledVector(s.fwd, 0.5), 1.5, 0x35e6ff, 'circuit', 1.1, { vertical: true, face: s.fwd.clone() });
      g.fx.ring(c.pos.clone().setY(0.08), 6, 0x35e6ff, 0.5); g.fx.dustPuff(c.pos, 12, 0xcfd6dc, 2); audio.servo(); tc.tfx?.corePulse(chest(), 1.5);
    });
    // reactor arcs crawl from shoulders to palms while it charges
    s.every(0.3, T_FIRE, 0.1, () => { const a = chest().addScaledVector(s.right, Math.random() < 0.5 ? 0.3 : -0.3); g.fx.bolt(a, ub.muzzle.clone().add(V((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8)), 0x7ff0ff, 0.12, 0.3, 0.035, false); });
    // jet wash: ground ring + dust under the nozzles while hovering low
    s.every(0.1, 5.6, 0.15, i => {
      const gp = c.pos.clone().setY(0.08);
      if (c.pos.y < 4) { g.fx.ring(gp, 2.2 + (beamOn ? 1.4 : 0), 0x35e6ff, 0.35); g.fx.dustPuff(gp, beamOn ? 6 : 3, 0xcfd6dc, 1.4); if (i % 3 === 0) g.world.blast(gp, 4, 4); }
      if (g.post.cinematic) g.post.warpKey('ub-feet', gp.setY(0.4), 1, 2.6, 0.5);
    });
    // -- 0.95 hero shot from low side
    s.at(.95, () => s.low(() => c.pos.clone(), 7, 1.15, 44, 0.45));
    // -- 0.70–1.60 target lock-on
    s.every(0.75, 1.6, 0.3, () => audio.lockOn());
    s.at(0.7, () => s.vfx.glyph(s.origin.clone().setY(0.08), 4.2, 0x35e6ff, 'grid', 2.0));
    s.at(1.6, () => {
      audio.lockOn(); s.sfx.bell(1320, 0.5); s.vfx.shock(vc(), 2.6, 0xffc43a, 0.35); g.fx.ring(s.origin.clone().setY(0.1), 3, 0xffc43a, 0.5);
      s.vfx.glyph(vc(), 1.9, 0xffc43a, 'circuit', 0.9, { vertical: true, face: g.camera.position.clone().sub(vc()) });
      s.say('Khóa mục tiêu. Mk.Ø — xả toàn bộ.');
    });
    // -- 1.30 precise micro-missile volley from the shoulder pods
    s.at(1.3, () => {
      const N = 6, ms = Array.from({ length: N }, (_, i) => { const side = i % 2 ? 1 : -1; return { from: c.pos.clone().add(V(0, 2.2, 0)).addScaledVector(s.right, side * 0.55), mid: c.pos.clone().add(V(0, 5 + i * 0.5, 0)).addScaledVector(s.right, side * (2 + i * 0.5)).addScaledVector(s.fwd, 3), t0: i * 0.08 }; });
      s.vfx.solid((mm, gl) => { const grp = new THREE.Group(); for (let i = 0; i < N; i++) grp.add(build.missile(mm, gl, 0.4)); return grp; }, 0xcfd8e8, 0x35e6ff, 1.4, (o, a) => {
        const tt = a * 1.4;
        o.children.forEach((mm, i) => {
          const M = ms[i], u = THREE.MathUtils.clamp((tt - M.t0) / 0.75, 0, 1), tg = s.vpos(1.1);
          const p = bezier(M.from, M.mid, tg, u), q = bezier(M.from, M.mid, tg, Math.min(1, u + 0.02));
          mm.position.copy(p); mm.lookAt(q); mm.visible = u > 0 && u < 1;
          if (mm.visible) g.fx.glow.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0.3, 0.09, 0x35e6ff, 0, 2, { kind: P_EMBER, hdr: 2 });
          if (u >= 1 && !mm.userData.done) { mm.userData.done = true; s.vfx.shock(tg, 1.2, 0x35e6ff, 0.25); g.fx.sparks(tg, 8, 0xffffff, 9); s.hit(0.02, { sfx: 'light', power: 0.3 }); if (i % 2 === 0) s.sfx.boom(0.35); }
        });
      }, 0.3);
      for (let i = 0; i < 4; i++) s.sfx.missile();
    });
    // -- 1.75 palm camera: the focusing rings tighten around the barrel
    s.at(1.75, () => s.cam({ pos: () => ub.muzzle.clone().addScaledVector(ub.dir, -5.2).addScaledVector(s.right, 3.0).setY(ub.muzzle.y + 1.2), look: () => ub.muzzle.clone().addScaledVector(ub.dir, 4.5), fov: 48, blend: 0.3 }));
    s.at(2.0, () => { s.sfx.riser(0.35, 500, 3200, 'square', 0.08); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.25); });

    // ================= 2.35 FIRE =================
    s.at(T_FIRE, () => {
      s.sfx.beam(2.7, 110); s.sfx.boom(1.1); s.flash(0.5); s.stop(0.06); s.shake(1.0); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.4);
      s.vfx.shock(ub.muzzle, 4.5, 0x35e6ff, 0.4); g.post.shockAt(ub.muzzle, 1.0, 1.4, 0.6);
      g.fx.ring(c.pos.clone().setY(0.08), 8, 0x35e6ff, 0.55); g.fx.dustPuff(c.pos, 16, 0xcfd6dc, 2.4);
      s.cam({ pos: () => ub.muzzle.clone().addScaledVector(ub.dir, -1.5).addScaledVector(s.right, 6.5).setY(ub.muzzle.y + 1.6), look: () => ub.muzzle.clone().addScaledVector(ub.dir, Math.min(ub.len * 0.5, 7)), fov: 54, blend: 0.18 });
    });
    s.every(T_FIRE, T_OFF, 0.1, () => { if (Math.abs(sweepX(s.t)) < 1.9) s.hit(0.03, { sfx: 'light', power: 0.25 }); if (Math.abs(sweepX(s.t)) < 1.9) g.fx.bolt(s.vpos(0.2), s.vpos(2.1).add(V((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6)), 0x9ff4ff, 0.12, 0.3, 0.04, false); });
    s.every(T_FIRE + 0.1, T_OFF, 0.2, () => s.shake(0.38));
    if (beamOn && dt > 0) { vel.copy(G).sub(Gp).divideScalar(dt); if (fireT < 0.05) vel.set(0, 0, 0); ub.contact(vel, 1); }
    // beam rakes the ground: dent, molten pool, scar, dust, debris
    s.every(T_FIRE + 0.05, T_OFF, 0.07, i => {
      g.world.deform(G.x, G.z, 1.2, 0.22, 1.8, 'dent'); g.world.tint(G.x, G.z, 1.7, 0xff7a2a, 0.9, 0.04);
      ub.meltAt(G, 2.3 + Math.random() * 0.6, 2.2); g.fx.dustPuff(G, 3, 0x8a7a64, 1.2);
      if (i % 2 === 0) { g.fx.scorch(G, 1.0, 0xff8a2a); g.fx.debris(G.clone().setY(0.2), 3, 0x6b5a48); g.world.blast(G, 4, 6); }
    });
    // -- cameras across the sweep
    s.at(2.95, () => s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -11).addScaledVector(s.right, 3.5).setY(c.pos.y + 6.5), look: () => s.origin.clone().addScaledVector(s.fwd, 2).setY(0.4), fov: 62, blend: 0.55 }));
    // One insert of the scar from below; travel it in the same screen direction.
    s.at(3.55, () => s.cam({ pos: () => G.clone().addScaledVector(s.fwd, -9).addScaledVector(s.right, 7).setY(2.0), look: () => G.clone().setY(0.7), fov: 56, blend: 0.35 }));
    s.at(4.4, () => s.wide(() => s.origin.clone().setY(1.6), 15, 3.0, 0.6, 52, 0.25));

    // ================= 5.00 EM shockwave detonation =================
    s.at(T_OFF, () => {
      const o = s.origin;
      s.stop(0.1); s.flash(0.85); s.shake(1.4); s.sfx.boom(1.5); s.sfx.thunder(0.8);
      ub.empWave(o, 17);
      s.vfx.shock(s.vpos(1), 7, 0x35e6ff, 0.55); s.vfx.shock(o.clone().setY(0.1), 12, 0xffffff, 0.7, { ground: true });
      g.post.shockAt(s.vpos(1), 1.3, 1.5, 0.8); g.post.impactFrame(0.09, 0x35e6ff);
      s.vfx.pillar(o.clone(), 1.5, 40, 0xffffff, 0x35e6ff, 0.8, 'light');
      s.vfx.impact(s.vpos(0.8), 0x35e6ff, 0xffc43a, 1.7);
      s.vfx.crater(o, 4.6, 0x1a0c08); ub.meltAt(o, 6.2, 1.7);
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; ub.meltAt(o.clone().add(V(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2)), 3.2, 1.6); }
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.fx.bolt(s.vpos(0.6), o.clone().add(V(Math.cos(a) * 7, 0.2, Math.sin(a) * 7)), 0x9ff4ff, 0.25, 0.5, 0.06, true); }
      g.fx.lightning(o.clone(), 18, 0x9ff4ff);
      s.vfx.particles({ at: o.clone().setY(0.4), n: 520, spread: 'disc', speed: 24, life: 1.1, colors: [0xffffff, 0x35e6ff], size: 0.1, drag: 2 });
      s.vfx.particles({ at: o.clone().setY(0.6), n: 260, spread: 'cone', dir: V(0, 1, 0), cone: 1.0, speed: 18, life: 1.2, colors: [0xffc43a, 0xff4a1c], size: 0.12, drag: 1.2 });
      s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, 5).addScaledVector(s.right, 17).setY(5.5), look: () => s.origin.clone().setY(2), fov: 58, blend: 0.15 });
      s.slow(0.35, 0.55);
      s.finish({ kb: 6, up: 13 });
    });
    // ================= heat-sink: the armour vents, the trench glows down =================
    s.every(T_OFF + 0.1, 6.2, 0.16, () => {
      if (tc.tcm) for (const vt of tc.tcm.chestVents) g.fx.smoke(vt.getWorldPosition(V()), 2, 0xdfe3ea, 2.2, 0.3);
      if (tc.tcm) for (const n of tc.tcm.palmNozzles) g.fx.smoke(n.getWorldPosition(V()), 2, 0xdfe3ea, 2.0, 0.25);
      if (Math.random() < 0.6) g.fx.glow.spawn(s.origin.x + (Math.random() - 0.5) * 6, 0.3, s.origin.z + (Math.random() - 0.5) * 6, 0, 1.5, 0, 0.8, 0.05, 0xff8a2a, -0.4, 1, { kind: P_EMBER, hdr: 2 });
    });
    s.at(5.55, () => s.wide(() => s.origin.clone().setY(2.5), 27, 10, 0.25, 58, 0.9));
    s.at(6.15, () => { g.fx.landing(c.pos, 1); g.fx.ring(c.pos.clone().setY(0.08), 4, 0x35e6ff, 0.4); });
  },
};
