import * as THREE from 'three';
import { audio } from '../audio';
import type { ArtDef, ArtScene } from './director';
import { P } from './director';
import { V, easeOut, easeIn, lerp, hush } from './kit';
import { HL_CHARGE, L_BRACE, A_SHOT } from '../hoalucMoves';
import { merge, torso } from '../poses';
import { KastelBarrage } from '../vfx/kastelBarrage';

/**
 * KASTEL · ŌGI — BÃO ĐẠN THANH TRỪNG (Heavy Artillery Execution), the 3v3 `R` art.
 *   0.00  Sát khí      skull sigil flares under Kastel, pressure builds, radio lock
 *   0.55  Bão đạn      full-auto rifle: forked muzzle flowers, tracers, brass, crossing fire from both flanks and the sky
 *   2.05  Shotgun      three side-blast volleys, the foe is hammered into the air
 *   3.00  Lựu đạn      slow-motion frags thrown into the juggle, mid-air airbursts
 *   3.95  Pháo kích    radio call, a walking carpet of shells ploughs the lane toward the foe
 *   5.35  Chốt         thermobaric shell on the downed foe — fireball, shock dome, smoke column, crater, launch
 * Damage budget is unchanged (100): the timeline deals ~70 %, `finish` deals the remainder.
 */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
type W = 'pistol' | 'rifle' | 'shotgun';
function barrage(s: ArtScene) {
  if (s.vars.kastel) return s.vars.kastel as KastelBarrage;
  const k = new KastelBarrage(s.g), c = s.c as typeof s.c & { weapon: W };
  const weapon = c.weapon;
  const bodies = [s.c, s.v].map(p => p.rig.body);
  const stage = bodies.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() }));
  s.onExit(() => {
    k.dispose();
    setGun(s, weapon);
    bodies.forEach((body, i) => { body.position.copy(stage[i].p); body.quaternion.copy(stage[i].q); });
  });
  s.vars.kastel = k;
  return k;
}

function setGun(s: ArtScene, w: W) { const c = s.c as unknown as { weapon: W; setWeapon?: (w: W, fx: boolean) => void }; if (c.weapon !== w) c.setWeapon?.(w, false); }
function muzzleAt(s: ArtScene, w: W, out = new THREE.Vector3()) {
  const hm = (s.c as unknown as { hm?: { hand: Record<W, { muzzle: THREE.Object3D }> } }).hm, m = hm?.hand?.[w]?.muzzle;
  if (m) { m.updateWorldMatrix(true, false); return m.getWorldPosition(out); }
  return out.copy(s.c.pos).setY(s.c.pos.y + 1.35).addScaledVector(s.fwd, 0.9);
}
const bodyPoint = (s: ArtScene) => s.vpos(1).add(V(rnd(-0.45, 0.45), rnd(-0.55, 0.7), rnd(-0.45, 0.45)));
const kick = (s: ArtScene, n: number) => { s.vars.kick = Math.min(1.7, ((s.vars.kick as number) || 0) + n); };

/** one round of the full-auto rifle: flash, brass, tracer, then spark spray / ground ricochet / overshoot */
function rifleRound(s: ArtScene, i: number) {
  const k = barrage(s), from = muzzleAt(s, 'rifle'), tgt = bodyPoint(s), dir = tgt.clone().sub(from).normalize(), back = dir.clone().negate().setY(0.25);
  k.muzzle(from, dir, 'rifle');
  k.eject(from.clone().addScaledVector(dir, -0.6), s.right.clone().negate(), 'rifle');
  const r = Math.random();
  if (r < 0.16) { const t2 = tgt.clone().add(V(rnd(-1.8, 1.8), rnd(-1, 1.2), rnd(-1.8, 1.8))); k.tracer(from, t2, 'rifle', { ext: 3.4 }); }
  else if (r < 0.3) {
    const gnd = s.origin.clone().addScaledVector(s.fwd, rnd(-1.5, 1.5)).addScaledVector(s.right, rnd(-1.6, 1.6)); gnd.y = k.floor(gnd);
    k.tracer(from, gnd, 'rifle', { hit: () => { k.groundKick(gnd, 0.7); k.tracer(gnd, gnd.clone().addScaledVector(dir, 7).add(V(rnd(-2, 2), 4.5, rnd(-2, 2))), 'ricochet'); } });
  } else k.tracer(from, tgt, 'rifle', { hit: () => k.impact(tgt, back, 0.55) });
  kick(s, 0.5);
  if (i % 2 === 0) { audio.rifleShot(); s.hit(0.012, { sfx: 'light', power: 0.25 }); }
  if (i % 3 === 0) s.g.shake(0.1);
}

function shotgunBlast(s: ArtScene, idx: number) {
  const k = barrage(s), from = muzzleAt(s, 'shotgun'), c0 = s.vpos(1.05), dir = c0.clone().sub(from).normalize(), back = dir.clone().negate().setY(0.3);
  k.muzzle(from, dir, 'shotgun'); audio.shotgunShot();
  k.eject(from.clone().addScaledVector(dir, -0.7), s.right.clone().negate(), 'shotgun');
  for (let j = 0; j < 10; j++) { const t = c0.clone().add(V(rnd(-0.8, 0.8), rnd(-0.9, 0.9), rnd(-0.8, 0.8))); k.tracer(from, t, 'pellet', { hit: () => k.impact(t, back, 0.8) }); }
  for (let j = 0; j < 4; j++) k.tracer(from, c0.clone().add(V(rnd(-3, 3), rnd(-2, 2), rnd(-3, 3))), 'pellet', { ext: 3 });
  kick(s, 1.6); s.g.shake(0.55); s.stop(0.05); s.flash(0.22);
  s.hit(0.05, { sfx: 'heavy', power: 0.8 });
  for (let j = 0; j < 3; j++) k.groundKick(s.origin.clone().addScaledVector(s.fwd, rnd(-2, 2)).addScaledVector(s.right, rnd(-2, 2)).setY(0), 0.8);
  void idx;
}

export const hoalucStorm: ArtDef = {
  id: 'hoaluc', name: 'ŌGI · TẬN DIỆT HỎA LỰC', vi: 'Bão Đạn Thanh Trừng — kho vũ khí hạng nặng', style: 'tech',
  trigger: { kind: 'shot', range: 28, speed: 64 }, dmg: 100, dur: 6.6, col: [0xffb02e, 0xffe080, 0x1a0a00],
  motif: { notes: [0, 0, 3, 0, 5], base: 220, type: 'square' }, authoredFinish: true,
  afterStep(s, dt) { (s.vars.kastel as KastelBarrage | undefined)?.update(dt); },
  script(s) {
    const { c, v, col, g } = s, k = barrage(s);

    // ---------------------------------------------------------------- 0.00 · SÁT KHÍ
    s.at(0, () => {
      k.floor = (p) => c.floorAt(p.clone());
      s.place(c, s.rel(-10, 0, 0), s.origin); setGun(s, 'rifle'); s.pose(c, HL_CHARGE);
      hush(s, 0xff8a50, 0.16);
      k.skull(c.pos.clone().setY(c.pos.y + 0.07), 'flat', 7.5, 1.4);
      k.skull(c.pos.clone().addScaledVector(s.fwd, -1.4).setY(c.pos.y + 2.5), 'bill', 3.4, 0.55, 0xff3a1a, s.fwd);
      audio.radio(); s.sfx.riser(0.55, 90, 760, 'sawtooth', 0.13); s.say('Khóa mục tiêu.');
      s.vfx.shock(c.pos.clone().setY(0.2), 5, col[0], 0.5, { ground: true });
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, 3.3).addScaledVector(s.right, -1.8).setY(c.pos.y + 1.1), look: () => c.pos.clone().setY(c.pos.y + 1.5), fov: 38, blend: 0 });
    });
    s.every(0, 0.55, 0.05, () => g.fx.chargeIn(c.pos, 0xff3a1a, 2, 2.6));
    s.span(0, 0.55, u => { g.shake(0.03 + u * 0.12); });

    // ---------------------------------------------------------------- 0.55 · BÃO ĐẠN (rifle, cross-fire, sky rain)
    s.at(0.55, () => {
      s.pose(v, P.hurt); audio.radio();
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -3.8).addScaledVector(s.right, 2.1).setY(c.pos.y + 1.85), look: () => v.pos.clone().setY(v.pos.y + 1.2), fov: 48, blend: 0.1 });
    });
    s.at(1.05, () => s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, 1.9).addScaledVector(s.right, 2.5).setY(0.55), look: () => c.pos.clone().lerp(v.pos, 0.5).setY(1.25), fov: 40, blend: 0.08 }));
    s.at(1.55, () => s.cam({ pos: () => c.pos.clone().lerp(v.pos, 0.5).addScaledVector(s.right, 7.5).setY(1.7), look: () => c.pos.clone().lerp(v.pos, 0.5).setY(1.3), fov: 46, blend: 0.08 }));
  s.every(0.55, 2.05, 0.036, i => rifleRound(s, i));
    // crossing fire from both flanks (X pattern over the main stream)
    s.every(0.7, 2.05, 0.07, i => {
      const side = i % 2 ? 1 : -1, from = c.pos.clone().addScaledVector(s.right, side * rnd(6, 11)).addScaledVector(s.fwd, rnd(-6, 0)).setY(rnd(1, 3.2)), t = bodyPoint(s), dir = t.clone().sub(from).normalize();
      k.tracer(from, t, 'cross', { hit: () => k.impact(t, dir.clone().negate().setY(0.3), 0.4) });
    });
    // suppressive rain from above — rounds chew the floor around the foe
    s.every(1.0, 2.05, 0.08, () => {
      const g0 = s.origin.clone().addScaledVector(s.fwd, rnd(-3, 3)).addScaledVector(s.right, rnd(-3, 3)); g0.y = k.floor(g0);
      const from = g0.clone().add(V(rnd(-15, 15), rnd(18, 26), rnd(-15, 15)));
      k.tracer(from, g0, 'sky', { hit: () => k.groundKick(g0, 0.5) });
    });
    s.span(0.55, 2.1, u => { v.pos.y = Math.max(v.pos.y, u * 0.3); s.glide(v, v.pos.clone().addScaledVector(s.fwd, 0.4), 2); });

    // ---------------------------------------------------------------- 2.05 · SHOTGUN
    s.at(2.05, () => {
      setGun(s, 'shotgun'); s.pose(c, merge(torso(0, 0.3), L_BRACE, A_SHOT)); (audio as unknown as { pump?: () => void }).pump?.();
      // Match the barrel between weapons, then widen enough to show the recoil and juggle.
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -3.4).addScaledVector(s.right, 1.9).setY(0.85), look: () => c.pos.clone().lerp(v.pos, 0.6).setY(v.pos.y + 1.1), fov: 42, blend: 0.1 });
    });
    [2.15, 2.5, 2.85].forEach((t, i) => s.at(t, () => shotgunBlast(s, i)));
    s.span(2.05, 3.05, u => { v.pos.y = easeOut(u) * 3.8; });

    // ---------------------------------------------------------------- 3.00 · LỰU ĐẠN (slow-mo airbursts)
    s.at(3.0, () => {
      s.pose(c, P.throwBack); s.slow(0.35, 0.7); audio.pinPull(); setGun(s, 'pistol');
      s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, -5.5).addScaledVector(s.right, 8.4).setY(3.4), look: () => v.pos.clone().setY(v.pos.y + 0.8), fov: 52, blend: 0.2 });
    });
    s.at(3.12, () => s.pose(c, P.throwFwd));
    [3.1, 3.25, 3.4].forEach((t) => s.at(t, () => {
      const from = c.pos.clone().setY(c.pos.y + 1.7), to = s.vpos(0.9).add(V(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6)));
      k.lob(from, to, 0.45, 2.8, () => { k.explode(to, 1.3, { ground: false }); audio.explode(1.3); });
    }));
    for (const t of [3.55, 3.7, 3.85]) s.at(t, () => { s.hit(0.04, { sfx: 'huge', power: 1 }); s.stop(0.06); s.flash(0.35); });
    s.span(3.55, 4.5, u => { v.pos.y = lerp(3.8, 0, easeIn(u)); });
    s.at(4.5, () => { s.pose(v, P.down); k.explode(s.origin.clone().setY(0.2), 1.0, {}); audio.explode(1); });

    // ---------------------------------------------------------------- 3.95 · PHÁO KÍCH (walking carpet)
    s.at(3.95, () => {
      s.pose(c, P.castOne); audio.radio(); s.say('Tọa độ đã gửi. Rút lui!');
      s.place(c, s.rel(-14, 0, 6), s.origin);
      k.skull(c.pos.clone().setY(c.pos.y + 4.2), 'bill', 3.4, 0.7, 0xff3a1a, s.fwd.clone().negate().setY(0.4).normalize());
      s.vfx.beam(c.pos.clone().setY(2), c.pos.clone().setY(44), 0.14, 0xffffff, 0xff2a2a, 1.1, { style: 'light' });
      s.cam({ pos: () => c.pos.clone().addScaledVector(s.fwd, -3).addScaledVector(s.right, 3).setY(11), look: () => s.origin.clone().addScaledVector(s.fwd, -5).setY(0), fov: 56, blend: 0.15 });
    });
    s.at(4.55, () => s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, -5).addScaledVector(s.right, 19).setY(8), look: () => s.origin.clone().addScaledVector(s.fwd, -5).setY(1.2), fov: 46, blend: 0.12 }));
    s.every(4.15, 5.4, 0.11, i => {
      const p = s.origin.clone().addScaledVector(s.fwd, -13 + i * 1.5).addScaledVector(s.right, Math.sin(i * 2.1) * 2.4); p.y = k.floor(p);
      const sky = p.clone().add(V(rnd(-5, 5) - s.fwd.x * 8, 42, rnd(-5, 5) - s.fwd.z * 8));
      k.tracer(sky, p, 'shell', { hit: () => {
        k.explode(p, 1.15 + i * 0.05, {}); audio.explode(1.2);
        if (i % 2 === 0) s.vfx.crater(p, 2.3, 0x2a1a0a);
      } });
      if (i % 3 === 0) audio.whistle();
    });
    // Committed contacts use scene time, not random tracer length.
    s.every(5.12, 5.39, 0.11, () => s.hit(0.035, { sfx: 'huge', power: 1 }));

    // ---------------------------------------------------------------- 5.35 · CHỐT — thermobaric shell
    s.at(5.0, () => {
      audio.whistle(); s.slow(0.45, 0.4);
      const tgt = s.origin.clone().setY(0.3);
      k.tracer(tgt.clone().add(V(-s.fwd.x * 2, 46, -s.fwd.z * 2)), tgt, 'shell', { speed: 125 });
      s.cam({ pos: () => s.origin.clone().addScaledVector(s.fwd, -17).addScaledVector(s.right, -6).setY(2.6), look: () => s.origin.clone().setY(3.2), fov: 46, blend: 0.14 });
    });
    s.at(5.4, () => {
      const at = s.origin.clone().setY(0.3);
      k.explode(at, 3.0, { big: true }); k.skull(s.origin.clone().setY(3.4), 'bill', 7.5, 0.55, 0xffa040);
      audio.boom(); audio.explode(2.6); s.sfx.boom(2.2); s.flash(1); s.stop(0.14); g.post.impactFrame(0.1, col[0]); g.shake(1.4);
      s.vfx.crater(s.origin, 7, 0x1a0e06); s.vfx.shock(s.origin.clone().setY(0.1), 30, col[0], 0.9, { ground: true });
      s.say('Đã xóa sổ.');
      s.finish({ kb: 11, up: 11 });
      s.cam({ pos: () => { const u = THREE.MathUtils.clamp((s.t - 5.4) / 1.2, 0, 1); return s.origin.clone().addScaledVector(s.fwd, -(17 + u * 7)).addScaledVector(s.right, -6).setY(2.6 + u * 5); }, look: () => s.origin.clone().setY(3.4 + (s.t - 5.4)), fov: 54, blend: 0.1 });
    });
    [5.55, 5.7, 5.85, 6.0].forEach((t, i) => s.at(t, () => {
      const p = s.origin.clone().add(V(rnd(-6, 6), 0, rnd(-6, 6))); p.y = k.floor(p);
      k.explode(p, 1.5 + (i % 2) * 0.4, {}); audio.explode(1.6); g.shake(0.5);
    }));

    // ---------------------------------------------------------------- per-frame body language: Kastel's recoil, the foe's hits
    s.span(0.55, 5.4, () => {
      const kk = (s.vars.kick as number) || 0; s.vars.kick = kk * Math.exp(-13 * s.dt);
      const cb = c.m.rig.body; cb.position.z = -0.16 * kk; cb.rotation.x = -0.075 * kk;
      const hitting = s.t < 3.1 || (s.t > 3.5 && s.t < 4.6), vb = v.m.rig.body, amp = s.t < 2.05 ? 0.7 : s.t < 3.1 ? 1.1 : 0.5;
      if (hitting && s.t < 4.5) { vb.rotation.z = Math.sin(s.t * 79) * 0.11 * amp; vb.rotation.x = -0.18 * amp + Math.cos(s.t * 61) * 0.05; vb.position.x = Math.sin(s.t * 103) * 0.06 * amp; }
      else { vb.rotation.z *= 0.8; vb.rotation.x *= 0.8; vb.position.x *= 0.8; }
    });
  },
};
