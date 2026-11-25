import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { easeIn, hush, lerp } from './kit';
import { ThorStorm, Groove } from './thorStorm';
import { buildMjolnirMesh, type ThorModel } from '../thorModel';
import { buildStormbreaker } from './stormbreaker';
import { cover } from './blocking';
import { ownProp } from './sceneDetails';
import { artHalo } from './artHalo';
import { P_STREAK } from '../fx';

/**
 * THOR — MJÖLNIR · STORMBREAKER · THIÊN KHUNG SỤP ĐỔ   (3v3 `R`)
 *
 * ACT I   0.00–1.95  Mjölnir pins the target (thrown as a supersonic projectile) and drives it along the
 *                    ground; two furrows, flying rock, blue-white arcs. The hammer stays as the nail.
 * ACT II  1.95–5.70  Hard cut to an extreme wide, low-angle shot of the sky. Thor hovers, Stormbreaker is
 *                    summoned on a Bifrost beam; four directions of storm cloud spiral into the blade.
 * ACT III 5.70–10.0  Everything is pulled into the blade (impact frame + a breath of silence), Thor hurls
 *                    it, the sky falls along its path, the axe meets the hammer, plasma levels the arena,
 *                    then the sky and every prop are handed back.
 * Damage budget (def.dmg), the shot hitbox and K.O. flow are the director's; only the staging is new.
 */
const TY = 14; // Thor's hover height
const T = { slideEnd: 1.5, skyCut: 1.95, summon: 2.5, compress: 5.7, still: 6.35, throw: 7.05, flight: 0.48, end: 10.0 };
const IMPACT = T.throw + T.flight;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const CYAN = 0x38b6ff, WHITE = 0xffffff, VIOLET = 0xb48cff;

interface Vars {
  st?: ThorStorm; init: boolean; axe: THREE.Vector3; P0: THREE.Vector3; P1: THREE.Vector3; dir: THREE.Vector3; side: THREE.Vector3; D: number; Tp: THREE.Vector3;
  mjol?: THREE.Object3D; held?: THREE.Group; axeObj?: THREE.Object3D; axeSpin?: THREE.Object3D; grooves: Groove[]; start: THREE.Vector3; end: THREE.Vector3;
  flying: boolean; embedded: boolean; tmp: THREE.Vector3;
}
const tmOf = (s: ArtScene) => s.c.m as ThorModel;
function hideHammer(s: ArtScene) {
  const hammer = tmOf(s).hammer;
  if (s.vars.hammerVisible === undefined) {
    const shown = s.vars.hammerVisible = hammer.visible;
    s.onExit(() => { hammer.visible = shown; });
  }
  hammer.visible = false;
}

function init(s: ArtScene, S: Vars) {
  const { v } = s;
  const P0 = v.pos.clone().setY(0), dir = s.fwd.clone().setY(0).normalize();
  const reach = (d: THREE.Vector3) => { const b = P0.dot(d); return -b + Math.sqrt(Math.max(0, b * b - P0.lengthSq() + (s.g.world.limit - 2.4) ** 2)); };
  let D = Math.min(12, reach(dir) - 0.6);
  if (D < 6) {
    const toC = P0.clone().negate().setY(0); if (toC.lengthSq() < 0.01) toC.copy(dir); toC.normalize();
    dir.multiplyScalar(0.35).addScaledVector(toC, 0.65).normalize();
    D = Math.max(5, Math.min(12, reach(dir) - 0.6));
  }
  // Relay: supports deliver to the authored nail mark while Thor prepares
  // ACT II in parallel. Individual R keeps its original twelve-unit slide.
  const relayAnchor = s.vars.relayNailAnchor as THREE.Vector3 | undefined;
  if (relayAnchor) { P0.copy(relayAnchor); D = 0; }
  S.P0 = P0; S.dir = dir; S.D = D; S.side = V(dir.z, 0, -dir.x);
  S.P1 = P0.clone().addScaledVector(dir, D);
  S.Tp = S.P1.clone().addScaledVector(dir, -5); S.Tp.y = TY;
  S.grooves = s.g.headless ? [] : [-1, 1].map(k => new Groove(s, P0, dir, S.side.clone().multiplyScalar(0.62 * k), 11));
  S.init = true;
}

/** Stormbreaker's head: the middle of the crescent, from the held model or the live flight/embed point. */
function axeHead(s: ArtScene, S: Vars) {
  if (!S.flying && !S.embedded) {
    S.axe.copy(S.held?.localToWorld(S.tmp.set(.4, 0, 1)) ?? s.cpos(2.4));
  }
  return S.axe;
}

function makeMjolnir(s: ArtScene, S: Vars) {
  const holder = new THREE.Group(), hm = buildMjolnirMesh();
  holder.name = 'art-thor-mjolnir-pin';
  ownProp(hm.group); hm.mat.dispose();
  hm.group.scale.setScalar(2.3); hm.group.position.z = -0.44 * 2.3; holder.add(hm.group);
  s.vfx.attach(holder, s.def.dur + 3, () => {
    const chest = s.v.pos.clone().setY(s.v.pos.y + 1.15), back = 0.44 * 2.3 + 0.1;
    holder.position.copy(chest).addScaledVector(S.dir, -back + 0.55);
    holder.lookAt(holder.position.clone().add(S.dir));
  });
  return holder;
}

function makeAxe(s: ArtScene, scale: number) {
  const holder = new THREE.Group(), spin = new THREE.Group(), ax = buildStormbreaker();
  ax.scale.setScalar(scale); ax.position.z = -0.6 * scale; spin.add(ax); holder.add(spin);
  holder.visible = false; holder.name = 'art-thor-stormbreaker-flight';
  s.vfx.attach(holder, s.def.dur + 3);
  return { holder, spin };
}

export const thor: ArtDef = {
  id: 'thor', name: 'MJÖLNIR · STORMBREAKER — THIÊN KHUNG SỤP ĐỔ', vi: 'Búa ghim đất, rìu kéo cả bầu trời xuống', style: 'power',
  trigger: { kind: 'shot', range: 26, speed: 46 }, dmg: 112, dur: T.end, authoredResolution: true, authoredHitFx: true, col: [CYAN, WHITE, 0x04122a],
  motif: { notes: [0, 7, 12, 7, 15], base: 147, type: 'sawtooth' },

  paint: artHalo({ style: 'current', ink: [0x366dd2, 0xacdcff], fit: [1.08, 1.12], rate: 1.04, pulses: [[2.21,2.61,3.3,3.8,.64],[4.45,5.2,6.64,7.29,.8]] }),

  /** The director still owns the shot; only the visible hammer is custom. */
  shotProp(s, pos, dir) {
    if (s.g.headless) return null;
    hideHammer(s);
    const holder = new THREE.Group(), spin = new THREE.Group(), hm = buildMjolnirMesh();
    holder.name = 'art-thor-mjolnir-flight';
    ownProp(hm.group); hm.mat.dispose();
    hm.group.scale.setScalar(2.3); hm.group.position.z = -0.44 * 2.3; spin.add(hm.group); holder.add(spin);
    const g = s.g;
    s.vfx.attach(holder, 3, (_k, dt) => {
      const p = pos(); holder.position.copy(p); holder.lookAt(p.clone().add(dir())); spin.rotation.x += 24 * dt;
      for (let i = 0; i < 2; i++) g.fx.glow.spawn(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.3), rnd(-2, 2), rnd(0, 3), rnd(-2, 2), 0.3, 0.1, i ? WHITE : CYAN, 0, 0.8, { kind: P_STREAK, hdr: 2.6 });
    });
    s.vfx.shock(pos().clone(), 3.2, WHITE, 0.25);
    return holder;
  },

  script(s) {
    const { c, v, g } = s;
    const S = s.vars as unknown as Vars;
    if (!S.init) {
      S.tmp = V(); S.start = V(); S.end = V(); S.axe = V();
      S.flying = false; S.embedded = false;
      init(s, S);
      if (!g.headless) { const stage = S.st = new ThorStorm(s); s.onExit(() => stage.dispose()); }
    }
    const st = S.st, full = s.full, q = full ? 1 : .5;
    const { P0, P1, dir, side, D, Tp } = S;
    const vchest = () => v.pos.clone().setY(v.pos.y + 1.15);
    const head = () => axeHead(s, S);
    const sky = (r0: number, r1: number, y0: number, y1: number, around = head()) => { const a = rnd(0, Math.PI * 2), r = rnd(r0, r1); return V(around.x + Math.cos(a) * r, around.y + rnd(y0, y1), around.z + Math.sin(a) * r); };

    // ============================================================ ACT I — the nail
    if (s.vars.relayNailAt === undefined) {
    s.at(0, () => {
      if (st) S.mjol = makeMjolnir(s, S);
      s.pose(v, P.hurt);
      const ch = vchest();
      s.hit(0.1, { power: 1.4, sfx: 'huge' });
      s.sfx.crack(); s.sfx.boom(1.4); s.sfx.thunder(1); s.sfx.zap(5);
      s.shake(1.1); s.stop(0.1);
      g.post.punch(1.2, 0.9, ch, g.camera);
      s.vfx.impact(ch, CYAN, WHITE, 1.5);
      s.vfx.particles({ at: ch, n: 90 * q | 0, speed: 16, life: 0.5, colors: [WHITE, CYAN], size: 0.18, drag: 3 });
      s.vfx.shock(P0.clone().setY(0.1), 7, CYAN, 0.55, { ground: true });
      for (let i = 0; i < 6; i++) st?.bolts.add(ch, ch.clone().add(V(rnd(-3, 3), rnd(-0.6, 2.5), rnd(-3, 3))), { width: 0.12, dur: 0.35, jag: 0.28, levels: 1 });
      st?.rocks.burst(P0, 18 * q | 0, 8, 9, dir, 0.7);
      s.say('Mjölnir!');
      s.cam({ pos: () => v.pos.clone().addScaledVector(side, 7.2).addScaledVector(dir, -2.2).setY(1.05), look: () => v.pos.clone().addScaledVector(dir, 1.2).setY(1.1), fov: 48, blend: 0.16 });
    });
    s.at(0.12, () => s.slow(0.42, 0.45));
    s.span(0, T.slideEnd, u => {
      const dist = D * (1 - Math.pow(1 - u, 2.4));
      v.pos.set(P0.x + dir.x * dist, 0, P0.z + dir.z * dist); v.vel.set(0, 0, 0); s.face(v, c.pos);
      for (const gr of S.grooves) gr.setLength(dist);
    });
    s.every(0, T.slideEnd, 0.034, () => {
      const u = clamp01(s.t / T.slideEnd), speed = 26 * Math.pow(1 - u, 1.4) + 1;
      const feet = v.pos.clone().setY(0);
      for (const k of [-1, 1]) {
        const p = feet.clone().addScaledVector(side, 0.62 * k);
        if (Math.random() < 0.3 + speed / 40) st?.rocks.spawn(p.clone().setY(0.2), V(0, rnd(3, 3 + speed * 0.35), 0).addScaledVector(dir, -speed * rnd(0.05, 0.3)).addScaledVector(side, k * rnd(1, 4)), rnd(0.2, 0.55), Math.random() < 0.25 ? 0x2b3149 : 0x6b5a48);
        g.world.deform(p.x, p.z, 0.95, 0.5, 9, 'dent');
        g.world.tint(p.x, p.z, 1.1, 0x0a1830, 0.7, 0.02);
      }
      g.fx.dustPuff(feet, 3, 0xcbb89a, 1.1);
      const hd = vchest().addScaledVector(dir, -0.55);
      st?.bolts.add(hd, hd.clone().add(V(rnd(-2.6, 2.6), rnd(-1.1, 1.4), rnd(-2.6, 2.6))).setY(Math.max(0.1, hd.y + rnd(-1, 1.5))), { width: 0.11, dur: 0.26, jag: 0.3, levels: 1, branch: 0.3 });
      s.vfx.particles({ at: hd, n: 14 * q | 0, speed: 9, life: 0.35, colors: [WHITE, CYAN], size: 0.14, drag: 3 });
    });
    s.every(0.25, T.slideEnd, 0.3, () => { s.hit(0.02, { sfx: 'light', power: 0.5 }); s.sfx.stone(); s.shake(0.3); });
    s.at(1.0, () => s.cam({ pos: () => v.pos.clone().addScaledVector(side, 4.8).addScaledVector(dir, 3.2).setY(0.7), look: () => v.pos.clone().setY(1.2), fov: 42, blend: 0.3 }));

    // the hammer becomes the nail
    s.at(T.slideEnd, () => {
      s.origin.copy(P1);
      s.vfx.glyph(P1.clone().setY(0.08), 3.6, CYAN, 'rune', 8.4, { spin: 0.7 });
      s.vfx.shock(P1.clone().setY(0.1), 7, CYAN, 0.5, { ground: true });
      s.sfx.zap(6); s.sfx.hit(1.6); s.flash(0.35); s.shake(0.7);
      s.cam({ pos: () => P1.clone().addScaledVector(side, 2.7).addScaledVector(dir, -2.1).setY(0.75), look: () => P1.clone().setY(1.05), fov: 38, blend: 0.1 });
    });
    } else {
      // Same native nail prop/contact, retimed to the support handoff. It must
      // not hit, pin or move the victim during the foreground support route.
      if (!s.vars.relayAerialCatch) s.at(s.vars.relayNailAt as number, () => {
        if (st) S.mjol = makeMjolnir(s, S);
        s.origin.copy(P1); s.place(v, P1); s.pose(v, P.hurt, true);
        s.hit(.1, { power: 1.4, sfx: 'huge', stop: .11 });
        s.vfx.impact(vchest(), CYAN, WHITE, 1.2);
        s.sfx.crack(); s.sfx.thunder(1); s.shake(.8);
      });
    }
    const nailFrom = s.vars.relayAerialCatch ? IMPACT : (s.vars.relayNailAt as number | undefined) ?? T.slideEnd;
    s.every(nailFrom, IMPACT, 0.055, () => {
      const hd = P1.clone().setY(1.15).addScaledVector(dir, -0.55);
      st?.bolts.add(hd, hd.clone().add(V(rnd(-2.8, 2.8), rnd(-1.1, 1.8), rnd(-2.8, 2.8))).setY(Math.max(0.1, hd.y + rnd(-1.1, 2))), { width: 0.12, dur: 0.24, jag: 0.3, levels: 1, branch: 0.3 });
      if (Math.random() < 0.25) s.vfx.particles({ at: hd, n: 8, speed: 6, life: 0.3, colors: [WHITE, CYAN], size: 0.12, drag: 3 });
    });
    s.every(nailFrom, T.skyCut + 4.5, 0.4, () => s.sfx.zap(2));

    // ============================================================ ACT II — the sky answers
    s.at(T.skyCut, () => {
      st?.strike(0.8); st?.to('cover', 1, 0.9); st?.to('glow', 0.3, 2); st?.set('spin', 1.2);
      s.place(c, Tp); c.pos.y = TY; s.face(c, P1); s.pose(c, P.float);
      g.fx.ring(c.pos, 3.4, WHITE, 0.4, c.pos.y); g.fx.light(c.pos.clone(), WHITE, 40, 0.4, 40);
      st?.bolts.add(c.pos.clone().add(V(0, 75, 0)), c.pos.clone().add(V(0, 1.8, 0)), { width: 0.8, dur: 0.9, jag: 0.07, branch: 0.3 });
      for (let i = 0; i < 3; i++) st?.bolts.add(sky(30, 60, 12, 40, c.pos), sky(25, 60, -c.pos.y, -c.pos.y + 1, c.pos), { width: 0.4, dur: 0.7, jag: 0.12 });
      s.sfx.thunder(2); s.sfx.rumble(2.4, 0.4); s.flash(0.4);
      hush(s, 0x4050a0, 0.2);
      s.cam({ pos: () => Tp.clone().addScaledVector(dir, -4).addScaledVector(side, 19).setY(1.4), look: () => head().clone().add(V(0, 2.5, 0)), fov: 66, blend: 0 });
    });
    s.span(T.skyCut, T.compress, () => { if (!S.flying) { c.pos.y = TY + Math.sin((s.t - T.skyCut) * 2.1) * 0.35; } });
    s.at(3.5, () => s.cam({ pos: () => Tp.clone().addScaledVector(dir, -3).addScaledVector(side, 15).setY(1.8), look: () => head().clone().add(V(0, 3, 0)), fov: 60, blend: 0.9 }));
    s.at(4.7, () => s.cam({ pos: () => Tp.clone().addScaledVector(dir, -2).addScaledVector(side, 11.5).setY(2.2), look: () => head().clone().add(V(0, 3.5, 0)), fov: 54, blend: 0.9 }));

    // Stormbreaker answers the call on a Bifrost beam
    s.at(T.summon, () => {
      s.pose(c, P.cast);
      if (st) {
        hideHammer(s);
        const held = S.held = buildStormbreaker(); held.name = 'art-thor-stormbreaker-held';
        c.rig.gripR.add(held);
        s.onExit(() => g.fx.removeObj(held));
      }
      st?.to('vein', 1, 2); st?.to('funnel', 1, 2.4); st?.to('bif', 1, 3); st?.to('ext', 1, 2.2);
      st?.to('pull', 1, T.compress - T.summon); st?.to('spin', 3.6, T.compress - T.summon);
      st?.strike(1.2); s.flash(0.8); s.shake(0.9);
      s.sfx.gong(110); s.sfx.thunder(2.2); s.sfx.shimmer(1.4, 1500);
      s.say('Stormbreaker! Hãy để bầu trời gục ngã!');
      g.fx.ring(head(), 3, VIOLET, 0.5, head().y, true);
    });
    s.span(T.summon, T.summon + 0.9, u => st?.trailTo(head().clone().add(V(0, 90, 0)), head(), 1.4 * (1 - u * u), 1 - u * 0.6));
    s.at(T.summon + 0.9, () => { if (!S.flying) st?.trailTo(V(), V(0, 1, 0), 1, 0); });
    s.every(T.summon, T.compress, 0.03, () => {
      const u = (s.t - T.summon) / (T.compress - T.summon);
      if (Math.random() > (0.12 + 0.88 * u) * q) return;
      const h = head(), a = sky(22, 72, 4, 30, h);
      st?.bolts.add(a, h.clone().add(V(rnd(-0.4, 0.4), rnd(-0.4, 0.8), rnd(-0.4, 0.4))), { width: 0.22 + u * 0.2, dur: 0.4, jag: 0.14 });
      if (u > 0.35 && Math.random() < 0.5) st?.bolts.add(sky(30, 80, 6, 26, h), sky(30, 80, 6, 26, h), { width: 0.3, dur: 0.5, jag: 0.2, branch: 0.3 });
    });
    s.every(T.summon + 0.3, T.compress, 0.45, () => {
      const far = sky(28, 62, 0, 0, P1).setY(0.2);
      st?.bolts.add(far.clone().setY(70), far, { width: 0.7, dur: 0.7, jag: 0.1, branch: 0.35 });
      st?.strike(0.35); s.sfx.thunder(0.7); s.vfx.shock(far, 3.6, WHITE, 0.3, { ground: true });
    });
    s.every(T.summon, T.compress, 0.07, () => {
      const u = (s.t - T.summon) / (T.compress - T.summon);
      s.vfx.particles({ at: head(), n: 26 * q | 0, spread: 'implode', radius: lerp(18, 9, u), life: 0.85, swirl: 3.2, colors: [WHITE, 0x6ad8ff], size: 0.15, drag: 0.5 });
      g.fx.chargeIn(head(), 0x9fe8ff, 3, 4.5);
    });
    s.every(T.summon, T.compress, 0.28, () => s.shake(0.1 + 0.22 * clamp01((s.t - T.summon) / (T.compress - T.summon))));
    for (const t of [3.0, 3.8, 4.5, 5.0, 5.35]) s.at(t, () => s.sfx.thunder(0.9));
    s.at(3.3, () => s.sfx.riser(2.4, 80, 2200, 'sawtooth', 0.15));

    // ============================================================ ACT III — the sky falls
    s.at(T.compress, () => {
      st?.to('compress', 1, 0.62, u => u * u * u); st?.to('vein', 0, 0.4); st?.to('funnel', 0, 0.5); st?.to('spin', 0.3, 0.6); st?.to('ext', 0.02, 0.62, easeIn);
      s.sfx.riser(0.65, 200, 3800, 'sawtooth', 0.2);
      s.vfx.particles({ at: head(), n: 70 * q | 0, spread: 'implode', radius: 24, life: 0.62, swirl: 4, colors: [WHITE, VIOLET], size: 0.2, drag: 0.2 });
      s.cam({ pos: () => head().clone().addScaledVector(side, 11).addScaledVector(dir, -5).add(V(0, -2.2, 0)), look: () => head().clone(), fov: 46, blend: 0.4 });
    });
    s.every(T.compress, T.still, 0.03, () => { const h = head(); st?.bolts.add(sky(10, 34, 2, 18, h), h.clone(), { width: 0.3, dur: 0.18, jag: 0.12 }); });
    // one held breath: the sky is a dead, still bowl around a single point of light
    s.at(T.still, () => {
      st?.set('spin', 0); st?.to('cover', 0.55, 0.15); st?.to('dim', 0.45, 0.2); st?.set('vein', 0); st?.set('ext', 0);
      g.post.impactFrame(0.14, WHITE); s.stop(0.1); s.slow(.48, .55);
      hush(s, 0xaec8ff, 0.55); s.sfx.silence();
      g.fx.light(head().clone().add(V(0, 4, 2)), WHITE, 8, 0.9, 30);
      s.cam({ pos: () => head().clone().addScaledVector(side, 5.2).addScaledVector(dir, -2.6).add(V(0, -1.0, 0)), look: () => head().clone().add(V(0, -0.6, 0)), fov: 34, blend: 0 });
    });

    // the throw
    s.at(T.throw, () => {
      const h0 = head().clone();
      S.start.copy(h0); S.end.copy(P1).setY(1.3);
      if (s.vars.relayAerialCatch) {
        const catchPoint = s.vars.relayCatchPoint as () => THREE.Vector3;
        S.end.copy(catchPoint());
      }
      if (st) { const a = makeAxe(s, 2.25); S.axeObj = a.holder; S.axeSpin = a.spin; a.holder.visible = true; a.holder.position.copy(h0); }
      if (S.held) S.held.visible = false;
      S.flying = true;
      s.pose(c, P.throwFwd);
      st?.set('cover', 1); st?.to('dim', 1, 0.2); st?.to('compress', 0, 0.1, u => u); st?.to('collapse', 1, T.flight, easeIn); st?.to('spin', 4.5, 0.3);
      st?.to('vein', 1, 0.2); st?.to('ext', 1, 0.2); st?.to('funnel', 1, 0.15); st?.strike(1.4);
      s.grade(CYAN, 0.35); s.flash(0.6); s.shake(1.1);
      s.sfx.thunder(2.4); s.sfx.whoosh(0.5, 1800, 0.6); s.sfx.boom(1.2);
      s.vfx.ribbon(() => S.axe.clone(), WHITE, 2.4, 1.2, { len: 30 });
      s.vfx.shock(h0, 9, WHITE, 0.4);
      s.cam({ pos: () => P1.clone().addScaledVector(side, 16).addScaledVector(dir, -4).setY(4), look: () => S.axe.clone(), fov: 62, blend: 0.05 });
      if (s.vars.relayAerialCatch) {
        st?.to('funnel', .22, .06);
        s.cam({ pos: () => S.end.clone().addScaledVector(side, 7).addScaledVector(dir, -3).add(V(0, 1.2, 0)), look: () => s.v.center(), fov: 54, blend: .06 });
      }
    });
    s.span(T.throw, IMPACT, u => {
      const e = Math.pow(u, 1.9);
      const pos = s.vars.relayAerialCatch
        ? u < .625 ? S.start.clone().lerp(S.end, Math.pow(u / .625, 1.55))
          : S.end.clone().lerp(P1.clone().setY(.35), Math.pow((u - .625) / .375, 1.5))
        : S.start.clone().lerp(S.end, e);
      S.axe.copy(pos);
      const hd = S.end.clone().sub(S.start).normalize();
      if (S.axeObj && S.axeSpin) { S.axeObj.position.copy(pos); S.axeObj.lookAt(pos.clone().add(hd)); S.axeSpin.rotation.set(0.9, u * Math.PI * 9, 0); }
      st?.trailTo(S.start, pos, s.vars.relaySharedFinal ? .55 : 1.5, 1);
    });
    if (s.vars.relayAerialCatch) {
      // Native axe/throw/impact, but the receiver is airborne from Vishnu's
      // existing Gada launcher. No Mjolnir pin, no midair freeze or new move.
      s.at(T.throw + .30, () => {
        s.hit(.1, { power: 1.4, sfx: 'huge', stop: .085 });
        s.vfx.impact(S.end.clone(), WHITE, CYAN, 1.35);
        s.sfx.crack(); s.shake(.85);
        s.vars.relayAirContact = s.v.pos.clone();
      });
      s.span(T.throw + .30, IMPACT, u => {
        const feet = S.end.clone().add(V(0, -1.15, 0));
        s.place(v, feet.lerp(P1, Math.pow(u, 1.5)));
        s.pose(v, P.hurt, true);
      });
    }
    s.every(T.throw, IMPACT, 0.016, () => {
      const p = S.axe;
      st?.bolts.add(sky(8, 30, 6, 30, p), p.clone(), { width: 0.4, dur: 0.35, jag: 0.12 });
      if (Math.random() < 0.5) g.fx.glow.spawn(p.x, p.y, p.z, rnd(-3, 3), rnd(-2, 3), rnd(-3, 3), 0.4, 0.2, WHITE, 0, 0.8, { kind: P_STREAK, hdr: 2.6 });
    });
    s.every(T.throw, IMPACT, 0.12, () => { const p = S.axe; s.vfx.beam(p.clone().add(V(0, 55, 0)), p.clone(), s.vars.relaySharedFinal ? .35 : 1.0, WHITE, CYAN, 0.4, { style: 'light', grow: 0.05 }); });

    // the sky meets the ground
    s.at(IMPACT, () => {
      S.flying = false; S.embedded = true; S.axe.copy(P1).setY(1.3); st?.trailTo(V(), V(0, 1, 0), 1, 0);
      if (S.axeObj && S.axeSpin) { S.axeSpin.rotation.set(0, 0, 0); S.axeObj.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 + 0.15, 0.5, 0)); S.axeObj.position.copy(P1).setY(1.65); }
      s.flash(1); s.stop(0.22); g.post.impactFrame(0.16, WHITE); s.slow(.57, .54); s.shake(1.9);
      g.post.punch(.85, .12, P1.clone().setY(1), g.camera);
      s.hit(0.1, { power: 1.5, sfx: 'huge' });
      st?.strike(1.7);
      s.sfx.boom(2.8); s.sfx.thunder(2.6); s.sfx.crack(); s.sfx.gong(60);
      const hammerHead = P1.clone().setY(1.15).addScaledVector(dir, -0.4), blade = P1.clone().setY(1.4);
      for (let i = 0; i < 12 * q; i++) st?.bolts.add(i % 2 ? hammerHead : blade, (i % 2 ? blade : hammerHead).clone().add(V(rnd(-1.6, 1.6), rnd(-0.6, 1.6), rnd(-1.6, 1.6))), { width: 0.3, dur: 0.9, jag: 0.25, branch: 0.3 });
      for (let i = 0; i < 6; i++) st?.bolts.add(P1.clone().setY(1.5), P1.clone().add(V(rnd(-5, 5), 62, rnd(-5, 5))), { width: 0.55, dur: 1.0, jag: 0.09, branch: 0.35 });
      s.vfx.pillar(P1.clone(), 3.2, 95, WHITE, CYAN, 1.0, 'light'); s.vfx.pillar(P1.clone(), 1.6, 95, VIOLET, CYAN, 1.5, 'plasma');
      s.vfx.shock(P1.clone().setY(1), 13, CYAN, 0.8);
      s.vfx.shock(P1.clone().setY(0.1), 40, CYAN, 1.2, { ground: true }); s.vfx.shock(P1.clone().setY(0.12), 26, WHITE, 0.8, { ground: true, delay: 0.1 }); s.vfx.shock(P1.clone().setY(0.14), 36, VIOLET, 1.5, { ground: true, delay: 0.25 });
      s.vfx.impact(P1.clone().setY(1.2), CYAN, WHITE, 2.4);
      s.vfx.particles({ at: P1.clone().setY(1), n: 380 * q | 0, speed: 26, life: 1.3, colors: [WHITE, CYAN], size: 0.22, drag: 1.6, gravity: 6 });
      g.world.blast(P1, 40, 40);
      [5, 10, 16, 22, 28].forEach(r => g.world.deform(P1.x, P1.z, r, 0.5, 5, 'ring'));
      g.world.deform(P1.x, P1.z, 6, 1.0, 9, 'dent'); g.world.tint(P1.x, P1.z, 14, 0x0a1430, 1, 0.015);
      const N = full ? 26 : 14;
      for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2 + rnd(-0.1, 0.1); st?.bolts.add(P1.clone().setY(0.4), P1.clone().add(V(Math.cos(a), 0.3, Math.sin(a)).multiplyScalar(rnd(22, 34))), { width: 0.28, dur: 0.85, jag: 0.12, branch: 0.3 }); }
      st?.rocks.burst(P1, 70 * q | 0, 17, 15, undefined, 1.3); g.fx.debris(P1.clone().setY(0.3), 30, 0x6b5a48); g.fx.dustPuff(P1, 26, 0xcbb89a, 4);
      s.cam({ pos: () => P1.clone().addScaledVector(side, 15).addScaledVector(dir, -8).setY(2.3), look: () => P1.clone().setY(3), fov: 56, blend: 0 });
      s.finish({ kb: 14, up: 13, koEchoUntil: IMPACT + .43 });
    });

    // aftermath: the sky lets go, Thor lands, the hammer comes home
    s.at(IMPACT + 0.02, () => { st?.set('fade', 0.5); st?.set('glow', 0.15); });
    s.at(IMPACT + 0.15, () => { st?.to('spreadK', 2.2, 1.8); st?.to('fade', 0, 1.6); st?.to('cover', 0, 2.2); st?.to('vein', 0, 0.8); st?.to('glow', 0, 1); st?.to('ext', 0, 0.6); st?.to('funnel', 0, 0.6); st?.to('spin', 0.2, 1); st?.to('bif', 0, 0.8); g.post.setGrade(WHITE, 0); });
    s.span(IMPACT + 0.1, IMPACT + 0.95, u => { c.pos.y = lerp(TY, 0, easeIn(u)); s.pose(c, u > 0.8 ? P.land : P.dive); if (S.held) S.held.visible = false; });
    s.at(IMPACT + 0.95, () => { g.fx.landing(c.pos, 1); g.shake(0.8); s.sfx.hit(1.4); s.vfx.shock(c.pos.clone().setY(0.1), 7, CYAN, 0.5, { ground: true }); st?.rocks.burst(c.pos, 14, 9, 8); });
    s.at(IMPACT + 0.7, () => s.cam({ pos: () => P1.clone().addScaledVector(side, 20).addScaledVector(dir, -9).setY(7), look: () => P1.clone().setY(3), fov: 58, blend: 0.8 }));
    s.at(IMPACT + 1.2, () => s.cam({ pos: () => P1.clone().addScaledVector(side, 24).addScaledVector(dir, -10).setY(9), look: () => P1.clone().setY(2), fov: 54, blend: 1.1 }));
    s.at(IMPACT + 1.1, () => {
      if (S.mjol) S.mjol.visible = false;
      if (S.mjol) tmOf(s).hammer.visible = s.vars.hammerVisible !== false;
      s.vfx.shock(c.pos.clone().setY(c.pos.y + 1.4), 2.4, CYAN, 0.3); s.sfx.zap(4);
      for (let i = 0; i < 3; i++) st?.bolts.add(P1.clone().setY(1.2), c.pos.clone().setY(c.pos.y + 1.4), { width: 0.25, dur: 0.4, jag: 0.2 });
    });
    s.at(IMPACT + 1.6, () => {
      if (S.axeObj) S.axeObj.visible = false;
      s.vfx.particles({ at: P1.clone().setY(1.4), n: 80 * q | 0, speed: 8, life: 0.9, colors: [WHITE, CYAN], size: 0.2, drag: 2 });
      s.vfx.shock(P1.clone().setY(1.2), 5, CYAN, 0.4);
    });
    if (st) { st.axe.copy(head()); st.tick(); }
  },
};
