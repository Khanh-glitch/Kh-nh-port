import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, ease, easeIn, easeOut } from './kit';
import { ownProp } from './sceneDetails';
import { audio } from '../audio';
import { buildNaruto, type NarutoModel } from '../narutoModel';
import { NA_JAB_R, NA_SEAL } from '../narutoMoves';
import { merge, torso, L_AIR, L_LUNGE, L_STANCE, L_TUCK, A_HIGH_L, A_HIGH_R } from '../poses';
import type { Pose } from '../rig';
import {
  PAL, createAirStreaks, createBladeStorm, createChakraCloak, createRasenshuriken, createStormDome, createTwister,
  type Rasen, type Streaks,
} from '../vfx/rasenshurikenFx';

/* =====================================================================================
 *  NORUTA · ĐA ẢNH · TINH HOÀN XOÁY  (3v3 R) — Rasenshuriken · Bộc Phát Chakra
 *
 *  Director's shot list (script seconds; the 6.8 s original became 7.4 s, hit fractions,
 *  trigger, damage and the authoritative finish() are unchanged):
 *   0.00  Kurama-gold chakra cloak ignites; rising kick launches the target.     (low cam)
 *   0.45  Eleven real shadow clones blink in from every side — each a one-shot strike.
 *         Noruta chases the foe through the air, tails of chakra whipping.     (tracking orbit)
 *   1.80  Noruta climbs a wind column above the foe.                              (wide)
 *   2.35  GATHER — knees tucked, palm raised: the sphere is compressed out of inflowing
 *         wind streaks; four blades unfurl and accelerate; golden clones feed it.
 *                                                                           (close orbit on the palm)
 *   3.15  Anticipation squeeze → 3.30 THROW: pressure ring, recoil, comet of blade-tip ribbons.
 *                                                                              (chase cam on the sphere)
 *   3.64  Sphere pins the foe and carves him down to the floor.                  (side low-angle)
 *   4.30  BURST — flash, impact frame, nested counter-rotating dome, three tiers of
 *         horizontal blades, funnel, outward streaks, refractive swirl, screen cuts. (snap close → wide orbit)
 *   4.35  Foe is sucked into the storm centre and spun; Noruta is blown back, braces.
 *   5.55  Authoritative finish(): launch.                                          (high wide)
 *   6.40  Storm erodes; camera eases back to the arena before the Director hands over.
 * ===================================================================================== */

const GATHER = merge(torso(0.25, -0.1), L_TUCK, A_HIGH_R, A_HIGH_L);
const RAISE = merge(torso(-0.2, -0.2), L_AIR, A_HIGH_R, A_HIGH_L);
const CLONE_JAB = merge(torso(-0.55, 0.4), L_LUNGE, NA_JAB_R);
const CLONE_SEAL = merge(torso(-0.3, 0.3), L_STANCE, NA_SEAL);
const CLONE_POSES: Pose[] = [CLONE_JAB, P.kickR, P.punchL, P.upper, P.slashSide];
const HITS = [P.kickR, P.punchL, P.upper, P.punchR, P.slashSide];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ------------------------------------------------------------------------------------ shadow clones
interface Clone { m: NarutoModel; on: boolean; t: number; life: number; arrive: number; from: THREE.Vector3; to: THREE.Vector3; look: THREE.Vector3; pose: Pose; gold: boolean }

function makeClones(s: ArtScene, n: number) {
  const list: Clone[] = [];
  const poof = (p: THREE.Vector3, gold: boolean) => {
    const fx = s.g.fx;
    fx.smoke(p.clone().setY(p.y + 0.9), 8, gold ? 0xffe08a : 0xf2f4fa, 1.8, 0.5);
    fx.ring(p, 1.8, gold ? PAL.gold : PAL.cyan, 0.26, p.y);
  };
  for (let i = 0; i < n; i++) {
    const m = buildNaruto();
    ownProp(m.rig.root);
    m.rig.root.visible = false; m.rig.root.userData.noGhost = true;
    const cl: Clone = { m, on: false, t: 0, life: 0, arrive: 0.14, from: V(), to: V(), look: V(), pose: CLONE_JAB, gold: false };
    list.push(cl);
    s.vfx.attach(m.rig.root, s.def.dur + 1.5, (_k, dt) => {
      if (!cl.on) return;
      if (dt > 0) cl.t += dt;
      const u = clamp01(cl.t / cl.arrive), r = m.rig.root;
      r.position.lerpVectors(cl.from, cl.to, easeOut(u));
      r.rotation.y = Math.atan2(cl.look.x - r.position.x, cl.look.z - r.position.z);
      m.rig.setTarget(u < 1 ? P.lean : cl.pose);
      if (dt > 0) m.rig.update(dt, 20);
      for (const p of m.kcmPlates) p.visible = cl.gold;
      m.truthOrbs.visible = cl.gold;
      m.chakraTails.forEach(([a, b], k) => {
        a.visible = cl.gold; if (!cl.gold) return;
        a.rotation.y = ((k / 5) - 0.5) * 1.5 + Math.sin(cl.t * 6.5 + k) * 0.25; a.rotation.x = 0.35 + Math.cos(cl.t * 5 + k) * 0.2; b.rotation.x = 0.25 + Math.sin(cl.t * 6 + k) * 0.25;
      });
      if (cl.t >= cl.life) { cl.on = false; r.visible = false; poof(r.position, cl.gold); }
    });
  }
  return {
    spawn(from: THREE.Vector3, to: THREE.Vector3, look: THREE.Vector3, life: number, pose: Pose, gold = false, arrive = 0.14) {
      const cl = list.find(c => !c.on); if (!cl) return;
      cl.on = true; cl.t = 0; cl.life = life; cl.arrive = arrive; cl.from.copy(from); cl.to.copy(to); cl.look.copy(look); cl.pose = pose; cl.gold = gold;
      cl.m.rig.root.visible = true; cl.m.rig.root.position.copy(from); cl.m.rig.snap();
      poof(from, gold);
    },
    all: list,
  };
}

// ------------------------------------------------------------------------------------ state
interface State {
  init: boolean;
  clones: ReturnType<typeof makeClones>;
  rs: Rasen;
  pos: THREE.Vector3; p0: THREE.Vector3;
  cloakI: number;
  cFrom: THREE.Vector3;
  streaksIn: Streaks;
  hitI: number;
}

export function narutoRasenScript(s: ArtScene) {
  const { c, v } = s;
  const g = s.g, fx = g.fx, vfx = s.vfx, post = g.post;
  const st = s.vars as unknown as State;
  const t = s.t, dt = s.dt, dur = s.def.dur;
  const O = s.origin;
  const lite = !post.cinematic, q = lite ? 0.4 : 1;   // 'Nhẹ' setting: same choreography, far fewer particles/streaks/tiers
  const palm = (c as unknown as { nm?: NarutoModel }).nm?.palmR ?? c.m.rig.j.handR;
  const tmp = V();
  const chest = (u = 1) => v.pos.clone().setY(v.pos.y + u);
  const smooth = (k: number, a: number) => THREE.MathUtils.smoothstep(k, a, 1);
  const trackPos = () => {
    const u = clamp01((s.t - 0.6) / 1.4), yaw = Math.atan2(s.fwd.x, s.fwd.z) + 0.2 + (s.t - 0.6) * 0.8, rad = lerp(9.5, 6.4, u);
    return V(O.x + Math.sin(yaw) * rad, Math.max(1.2, v.pos.y * 0.7 + 0.8), O.z + Math.cos(yaw) * rad);
  };
  const closeCam = () => {
    const u = clamp01((s.t - 2.35) / 0.95), yaw = Math.atan2(s.fwd.x, s.fwd.z) + 1.9 + (s.t - 2.35) * 0.55, rad = lerp(10.5, 8.0, ease(u));
    return V(st.pos.x + Math.sin(yaw) * rad, st.pos.y - 0.5 + u * 0.9, st.pos.z + Math.cos(yaw) * rad);
  };
  const backDir = () => V(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));

  // =============================================================== t = 0 : set the stage
  s.at(0, () => {
    st.init = true; st.cloakI = 0; st.hitI = 0; st.pos = V(0, 12, 0); st.p0 = V(); st.cFrom = V();
    st.clones = makeClones(s, 6);

    // chakra cloak (burning shell) that follows Noruta
    const cloak = createChakraCloak(fx);
    vfx.attach(cloak.mesh, dur + 0.4, (_k, _dt) => {
      cloak.mat.uniforms.uI.value = st.cloakI;
      cloak.mesh.visible = st.cloakI > 0.02;
      cloak.mesh.position.copy(c.pos); cloak.mesh.rotation.y = c.yaw;
      cloak.mesh.scale.setScalar(1.12 + Math.sin(s.t * 18) * 0.04 + st.cloakI * 0.1);
    });
    // four whipping Kurama tails (ribbons) — they only show while the cloak burns
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 0.55;
      vfx.ribbon(() => {
        const b = backDir(), cs = Math.cos(off), sn = Math.sin(off), tt = s.t;
        const len = (2.4 + Math.sin(tt * 6 + i) * 0.55) * Math.min(1, st.cloakI * 1.4);
        return V(c.pos.x + (b.x * cs - b.z * sn) * len, c.pos.y + 1.2 + (0.5 + Math.cos(tt * 5 + i * 1.7) * 0.6) * Math.min(1, st.cloakI * 1.4) + i * 0.15, c.pos.z + (b.x * sn + b.z * cs) * len);
      }, i % 2 ? PAL.yellow : PAL.gold, 0.8, 4.35, { len: 18 });
    }

    // the Rasenshuriken itself — hidden until the gather
    st.rs = createRasenshuriken(fx, { gold: 0.5 });
    st.rs.alpha = 0; st.rs.root.visible = false;
    vfx.attach(st.rs.root, 5.6, (_k, d) => updateSphere(d));
    // inflow wind streaks that feed the sphere
    st.streaksIn = createAirStreaks({ count: Math.round(150 * q), dir: -1, loop: true, rIn: 0.5, rOut: 9, hMin: -4.5, hMax: 4.5, swirl: 4.5, width: 0.045, lag: 0.17, speed: 1.35, goldMix: 0.22 });
    vfx.attach(st.streaksIn.mesh, 3.7, () => {
      const age = s.t - 2.35;
      st.streaksIn.mesh.visible = age > 0 && s.t < 3.4;
      st.streaksIn.set(Math.max(0, age), st.pos, clamp01(age * 4) * (1 - seg(s.t, 3.22, 3.4)));
    });

    // opening beat
    s.pose(c, P.kickHigh); s.sfx.hit(1.1);
    s.low(() => O, 5.4, Math.PI * 0.72, 50, 0.08);
    fx.ring(c.pos, 3.4, PAL.gold, 0.35); fx.ring(c.pos.clone().setY(1.2), 2.6, PAL.cyan, 0.3, 1.2, true);
    vfx.particles({ at: c.pos.clone().setY(0.4), n: Math.round(150 * q), spread: 'up', speed: 9, life: 0.9, colors: [PAL.yellow, PAL.gold], size: 0.13, gravity: -2, drag: 1.4 });
    vfx.crescent(chest(0.4), Math.atan2(s.fwd.x, s.fwd.z), 0, 3.4, PAL.ice, 0x0a2a5a, 0.3, { pitch: 0.2, width: 0.3 });
    s.grade(0xb8ecff, 0.2);
    audio.kuramaRoar();
  });
  if (!st.init) return;

  // =============================================================== per-frame choreography
  // chakra cloak intensity: ignite → hold → flare on burst → dim
  st.cloakI = t < 0.3 ? lerp(0, 1, easeOut(t / 0.3)) : t < 4.3 ? 1 : t < 4.55 ? lerp(1, 1.5, (t - 4.3) / 0.25) : Math.max(0, lerp(1.5, 0, ease(seg(t, 4.55, 6.3))));

  // --- target
  if (t < 0.5) v.pos.y = easeOut(t / 0.5) * 4.5;
  else if (t < 2.6) { const u = (t - 0.45) / 2.15; v.pos.y = 4.5 + u * 4 + Math.sin(u * 28) * 0.4; v.root.rotation.y += 0.2; }
  else if (t < 3.64) { v.pos.y = 8.5 + Math.sin(t * 5) * 0.15; v.root.rotation.y += 0.08; }
  else if (t < 4.3) { v.pos.y = lerp(8.5, 0.15, easeIn(seg(t, 3.64, 4.3))); v.root.rotation.y += 0.35; }
  else if (t < 5.55) {
    // caught in the vortex: drawn to the axis, spun, hung in the air
    const a = (t - 4.3) * 15, r = 1.5 * (1 - ease(seg(t, 4.3, 5.0))) + 0.25;
    v.pos.set(O.x + Math.cos(a) * r, 2.0 + Math.sin((t - 4.3) * 5) * 0.7 + 1.2 * easeOut(seg(t, 4.3, 4.7)), O.z + Math.sin(a) * r);
    v.root.rotation.y += 0.55;
    if (t < 4.34) s.pose(v, P.airSpread);
  }

  // --- caster
  if (t >= 0.5 && t < 1.8) {
    const ang0 = Math.atan2(-s.fwd.z, -s.fwd.x), a = ang0 + (t - 0.5) * 3.0;
    s.glide(c, V(O.x + Math.cos(a) * 2.1, Math.max(0, v.pos.y - 0.7 + Math.sin(t * 22) * 0.12), O.z + Math.sin(a) * 2.1), 16);
    s.face(c, v.pos);
  } else if (t >= 1.8 && t < 2.6) {
    const u = easeOut(seg(t, 1.8, 2.6)), to = s.rel(-2.2, 0, 0);
    s.glide(c, V(to.x, lerp(6.2, 11, u), to.z), 12);
    c.pos.y = lerp(6.2, 11, u); s.face(c, v.pos);
    if (t < 1.85) s.pose(c, P.air);
  } else if (t >= 2.6 && t < 3.3) {
    s.place(c, s.rel(-2.2, 0, 0)); c.pos.y = 11 + Math.sin((t - 2.6) * 7) * 0.2; s.face(c, v.pos);
  } else if (t >= 3.3 && t < 3.64) {
    s.place(c, s.rel(lerp(-2.2, -3.1, easeOut(seg(t, 3.3, 3.64))), 0, 0)); c.pos.y = 11; s.face(c, v.pos);
  } else if (t >= 3.64 && t < 4.3) {
    s.place(c, s.rel(-3.1 + 0.9 * easeIn(seg(t, 3.64, 4.3)), 0, 0)); c.pos.y = v.pos.y + 2.5; s.face(c, O);
  } else if (t >= 4.3 && t < 5.0) {
    if (!st.cFrom.lengthSq()) st.cFrom.copy(c.pos);
    const u = seg(t, 4.3, 4.85), to = s.rel(-9.5, 0, 0);
    c.pos.x = lerp(st.cFrom.x, to.x, easeOut(u)); c.pos.z = lerp(st.cFrom.z, to.z, easeOut(u));
    c.pos.y = Math.max(0, lerp(st.cFrom.y, 0, easeIn(Math.min(1, u * 1.3))) + Math.sin(u * Math.PI) * 1.4);
    s.face(c, O);
  } else if (t >= 5.0) { s.face(c, O); c.pos.y = Math.max(0, c.pos.y - dt * 8); }

  // --- caster poses
  if (t > 1.8 && t < 2.35) s.pose(c, P.air);
  if (t >= 2.35 && t < 3.15) s.pose(c, t < 2.5 ? RAISE : GATHER);
  if (t >= 3.15 && t < 3.3) s.pose(c, P.throwBack);
  if (t >= 3.3 && t < 3.64) s.pose(c, P.throwFwd);
  if (t >= 3.64 && t < 4.3) s.pose(c, P.dive);
  if (t >= 4.3 && t < 4.85) s.pose(c, P.land);
  if (t >= 4.85 && t < 6.2) s.pose(c, P.kneel);
  if (t >= 6.2) s.pose(c, P.ready);

  // =============================================================== juggle (11 hits × 0.045 — unchanged)
  s.every(0.45, 2.6, 0.2, i => {
    const a = i * 2.2, ring = V(Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2);
    const yy = Math.max(0.3, v.pos.y - 0.6);
    const from = V(O.x + ring.x, yy + (i % 3) - 1, O.z + ring.z);
    const to = V(O.x + ring.x * 0.4, yy, O.z + ring.z * 0.4);
    const gold = i % 3 === 2;
    st.clones.spawn(from, to, v.pos, 0.52, CLONE_POSES[i % CLONE_POSES.length], gold, 0.13);
    vfx.beam(from.clone().setY(from.y + 1), chest(0.8), 0.07, gold ? PAL.gold : PAL.ice, 0x08204a, 0.22, { style: 'light', grow: 0.05 });
    if (i % 2 === 0) s.pose(c, HITS[(i / 2) % HITS.length]);
    vfx.crescent(chest(1), Math.random() * 6, Math.random() * 6, 2.2 + Math.random() * 0.8, gold ? PAL.yellow : PAL.white, gold ? 0x3a1400 : 0x0a2a5a, 0.22, { pitch: Math.random() * 2 - 1, width: 0.2 });
    fx.star(chest(1), gold ? PAL.gold : PAL.cyan, 2.3, 0.1, 4, 0xffffff);
    fx.pressureLines(chest(1), V(Math.cos(a), 0, Math.sin(a)).negate(), 5, gold ? PAL.yellow : PAL.ice, 0.8);
    s.hit(0.045, { sfx: 'light', power: 0.5 }); s.sfx.hit(0.6);
    s.g.world.blast(chest(0), 9, 6);
  });
  // Orbit with the copies; keep their origin and victim in a single plane.
  s.at(.6, () => s.cam({ pos: () => trackPos(), look: () => v.pos.clone().setY(v.pos.y + 0.6), fov: 52, blend: 0.35 }));

  // =============================================================== climb on a wind column (1.8–2.6)
  s.at(1.8, () => {
    s.cam({ pos: () => { const a = c.pos.clone().lerp(v.pos, 0.5), yaw = Math.atan2(s.fwd.x, s.fwd.z) + 1.1; return V(a.x + Math.sin(yaw) * 13, a.y - 1.5, a.z + Math.cos(yaw) * 13); }, look: () => c.pos.clone().lerp(v.pos, 0.55), fov: 56, blend: 0.4 });
    vfx.beam(O.clone().setY(0), V(O.x, 12, O.z), 0.45, PAL.cyan, 0x061a40, 1.0, { style: 'spiral' });
    s.sfx.whoosh(0.7, 1400, 0.3);
    const col = createTwister(fx, { gold: 0.2 });
    col.root.position.set(O.x, 0, O.z); col.root.scale.set(2.4, 14, 2.4);
    vfx.attach(col.root, 1.5, (k) => { const age = (1 - k) * 1.5; col.mat.uniforms.uA.value = Math.min(1, age * 3) * Math.min(1, k * 4) * 0.55; col.root.rotation.y += 0.05; });
  });
  s.every(1.8, 2.6, 0.1, i => {
    s.g.world.swirl(O, 16, 22, 0.1);
    fx.ring(V(O.x, 0, O.z), 3 + i * 0.9, i % 2 ? PAL.ice : PAL.cyan, 0.4);
  });

  // =============================================================== GATHER (2.35–3.15)
  s.at(2.35, () => {
    s.cam({ pos: () => closeCam(), look: () => st.pos.clone(), fov: 42, blend: 0.3 });
    s.grade(0xa9e6ff, 0.22);
    audio.rasenganCharge(0.8); s.sfx.riser(0.95, 180, 1700, 'sawtooth', 0.1); s.sfx.shimmer(1.0, 1500);
    // four golden clones close the ring and pour chakra in
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.6, to = V(c.pos.x + Math.cos(a) * 3.8, c.pos.y - 0.6, c.pos.z + Math.sin(a) * 3.8);
      st.clones.spawn(to.clone().add(V(Math.cos(a) * 3, 1.5, Math.sin(a) * 3)), to, c.pos.clone().setY(c.pos.y), 0.95, CLONE_SEAL, true, 0.2);
    }
  });
  s.every(2.35, 3.2, 0.09, i => {
    const from = st.clones.all.filter(cl => cl.on && cl.gold).map(cl => cl.m.rig.root.position.clone().setY(cl.m.rig.root.position.y + 1.6));
    const src = from[i % Math.max(1, from.length)]; if (src) fx.bolt(src, st.pos, i % 2 ? PAL.gold : PAL.ice, 0.16, 0.45, 0.05, false);
  });
  s.every(2.4, 3.25, 0.2, i => {
    s.sfx.whoosh(0.34, 900 + i * 380, 0.12);
    fx.ring(st.pos.clone(), 2.2 + i * 0.4, PAL.cyan, 0.3, st.pos.y, true);
    s.g.world.swirl(O, 20, 26, 0.2);
  });
  s.every(2.4, 3.2, 0.05, () => {
    if (Math.random() < 0.8) fx.chargeIn(st.pos, Math.random() < 0.3 ? PAL.gold : PAL.cyan, 2, 6);
  });
  s.at(2.7, () => vfx.particles({ at: st.pos.clone(), n: Math.round(420 * q), spread: 'implode', radius: 8, life: 0.8, colors: [PAL.white, PAL.cyan], size: 0.1, stagger: 0.7, swirl: 3 }));
  s.at(2.95, () => { s.shake(0.25); fx.light(st.pos.clone(), PAL.cyan, 40, 0.8, 22); });

  // =============================================================== THROW (3.15 → 3.64)
  s.at(3.15, () => { s.sfx.click(); s.stop(0.05); });
  s.at(3.3, () => {
    st.p0.copy(st.pos);
    audio.rasenshurikenThrow(); s.sfx.whoosh(0.5, 3800, 0.4); s.flash(0.35);
    fx.ring(st.pos.clone(), 4.2, PAL.ice, 0.3, st.pos.y, true);
    fx.sphereBurst(st.pos.clone(), 3.2, PAL.cyan, 0.25, 2);
    fx.pressureLines(st.pos.clone(), backDir(), 16, PAL.white, 1.6);
    post.shockAt(st.pos.clone(), 0.9, 1.3, 0.5);
    vfx.particles({ at: c.pos.clone().setY(c.pos.y + 1.2), n: Math.round(160 * q), spread: 'cone', dir: backDir(), cone: 0.9, speed: 16, life: 0.7, colors: [PAL.white, PAL.cyan], size: 0.12, drag: 2.5 });
    for (const tip of st.rs.tips) vfx.ribbon(() => tip.getWorldPosition(tmp), PAL.ice, 0.9, 0.9, { len: 22 });
    s.cam({
      pos: () => { const u = seg(s.t, 3.3, 3.64), cur = st.pos, dir = chest(1).sub(st.p0).normalize(), side = V(dir.z, 0, -dir.x); return cur.clone().addScaledVector(dir, -11.5 + u * 3).addScaledVector(side, 5 - u * 1.2).setY(cur.y + 2.4 - u * 1.4); },
      look: () => chest(0.8).lerp(st.pos, 0.2), fov: 54, blend: 0.12,
    });
  });

  // =============================================================== CONTACT: sphere pins the foe (3.64 → 4.3)
  s.at(3.64, () => {
    s.flash(0.5); s.stop(0.07); s.shake(0.5); s.sfx.hit(1.5);
    fx.sphereBurst(chest(1), 3.2, PAL.ice, 0.22, 2.2);
    post.shockAt(chest(1), 0.8, 1.4, 0.45);
    s.cam({ pos: () => V(O.x + s.right.x * 9 - s.fwd.x * 1.5, Math.max(1.0, v.pos.y * 0.55 + 0.5), O.z + s.right.z * 9 - s.fwd.z * 1.5), look: () => chest(1.2), fov: 50, blend: 0.18 });
    s.grade(0xcff6ff, 0.35);
  });
  s.every(3.66, 4.3, 0.05, i => {
    fx.sparks(st.pos.clone(), 6, i % 2 ? PAL.white : PAL.cyan, 13, 0.07);
    if (i % 2 === 0) vfx.crescent(chest(1), Math.random() * 6, Math.random() * 6, 2.0 + Math.random() * 1.2, i % 4 ? PAL.white : PAL.gold, 0x061a40, 0.16, { pitch: Math.random() * 2 - 1, width: 0.16 });
    if (i % 3 === 0) { s.sfx.slash(1.2 + i * 0.01); s.shake(0.2); }
  });
  s.every(3.64, 4.3, 0.16, () => s.g.world.swirl(O, 14, 30, 0.16));

  // =============================================================== BURST (4.3)
  s.at(4.3, () => {
    const ground = V(O.x, 0, O.z);
    s.flash(1); s.stop(0.1); post.impactFrame(0.07, 0xffffff);
    post.punch(0.9, 0.5, ground.clone().setY(1.5), g.camera);
    s.shake(1.0); s.grade(0xffe0a8, 0.16);
    audio.boom(); s.sfx.boom(1.7); s.sfx.crack(); s.sfx.rumble(2.4, 0.45); s.sfx.thunder(1);
    s.cam({ pos: () => V(O.x + s.right.x * 3.8 + s.fwd.x * 4.4, 3.2, O.z + s.right.z * 3.8 + s.fwd.z * 4.4), look: () => V(O.x, 1.5, O.z), fov: 66, blend: 0 });

    // nested storm dome
    const dome = createStormDome(fx, { radius: 13, gold: 0.7 });
    dome.root.position.set(O.x, 0, O.z);
    vfx.attach(dome.root, 2.6, (k, d) => dome.update((1 - k) * 2.6, 2.6, d));
    // three tiers of horizontal aerofoil blades
    const storm = createBladeStorm(fx, [
      { y: 0.7, count: 6, reach: 10, tilt: 0.05, rate: 12, lift: 0.5, delay: 0 },
      { y: 2.6, count: 7, reach: 13, tilt: 0.12, rate: 8.5, lift: 1.0, delay: 0.07 },
      { y: 4.8, count: 8, reach: 16, tilt: 0.2, rate: 6, lift: 1.6, delay: 0.14 },
    ].slice(0, lite ? 2 : 3), 0.7);
    storm.root.position.set(O.x, 0, O.z);
    vfx.attach(storm.root, 2.4, (k, d) => storm.update((1 - k) * 2.4, 2.4, d));
    // lathe-turned funnel through the middle
    const tw = createTwister(fx, { gold: 0.6 });
    tw.root.position.set(O.x, 0, O.z);
    vfx.attach(tw.root, 3.0, (k) => {
      const age = (1 - k) * 3.0, e = easeOut(clamp01(age / 0.5));
      tw.root.scale.set(2.0 + 3.2 * e, 4 + 20 * e, 2.0 + 3.2 * e); tw.root.rotation.y += 0.07;
      tw.mat.uniforms.uA.value = Math.min(1, age * 8) * (1 - smooth(k, 0.5)) * .46;
    });
    // outward air streaks
    const out = createAirStreaks({ count: Math.round(230 * q), dir: 1, loop: false, rIn: 1.2, rOut: 27, hMin: 0.3, hMax: 9, swirl: 5.5, width: 0.09, lag: 0.2, speed: 0.85, goldMix: 0.3 });
    vfx.attach(out.mesh, 1.6, (k) => out.set((1 - k) * 1.6, V(O.x, 0, O.z), Math.min(1, k * 3)));
    // second, slower counter-streak layer
    if (!lite) {
    const out2 = createAirStreaks({ count: 120, dir: 1, loop: false, rIn: 2, rOut: 22, hMin: 2, hMax: 12, swirl: -4, width: 0.1, lag: 0.28, speed: 0.55, goldMix: 0.5, col: PAL.ice });
    vfx.attach(out2.mesh, 2.2, (k) => out2.set((1 - k) * 2.2, V(O.x, 0, O.z), Math.min(1, k * 2.5)), 0.12);
    }

    // shock layers
    vfx.shock(ground.clone().setY(1.4), 15, PAL.white, 0.55, { r0: 1 });
    vfx.shock(ground.clone().setY(1.4), 21, PAL.cyan, 0.8, { r0: 1.5, delay: 0.06 });
    vfx.shock(ground, 24, PAL.ice, 0.75, { ground: true });
    vfx.shock(ground, 32, PAL.gold, 1.1, { ground: true, delay: 0.14 });
    fx.ring(ground, 9, PAL.white, 0.5); fx.ring(ground, 15, PAL.cyan, 0.7);
    vfx.crater(ground, 7, 0x203050); fx.crack(ground, 7, PAL.cyan); fx.scorch(ground, 5, PAL.cyan);
    // environment: the wind throws everything outward
    g.world.blast(ground, 30, 26); fx.blast(ground, 28, 26);
    fx.debris(ground.clone().setY(0.5), 36, 0x7a6850);
    vfx.shards(ground.clone().setY(0.4), 46, 0x8a7a66, 17, 2.4, { kind: 'box', up: 1.0, size: 1.7 });
    vfx.particles({ at: ground.clone().setY(0.3), n: Math.round(560 * q), spread: 'ring', radius: 2, speed: 22, life: 1.5, colors: [0xf4e8cc, 0xbfa77a], size: 0.24, drag: 1.1, swirl: 2.6, shape: 2, turb: 1.5 });
    vfx.particles({ at: ground.clone().setY(1.5), n: Math.round(520 * q), spread: 'sphere', speed: 28, life: 1.1, colors: [PAL.white, PAL.cyan], size: 0.12, drag: 2.2, swirl: 3 });
    vfx.particles({ at: ground.clone().setY(1.5), n: Math.round(200 * q), spread: 'sphere', speed: 20, life: 1.3, colors: [PAL.yellow, PAL.gold], size: 0.14, drag: 1.6, gravity: 4, swirl: -2 });
    fx.light(ground.clone().setY(2), PAL.cyan, 80, 0.9, 34); fx.light(ground.clone().setY(5), PAL.gold, 40, 1.4, 30);
    // the world is cut — screen-space slices through the axis
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI, d = V(Math.cos(a) * 14, (Math.random() - 0.4) * 8, Math.sin(a) * 14), mid = V(O.x, 3 + Math.random() * 3, O.z);
      post.cutLine(mid.clone().add(d), mid.clone().sub(d), 0.55, 0.035);
    }
    for (const w of [0.3, 0.9, 1.6]) vfx.crescent(V(O.x, 1.2 + w, O.z), Math.random() * 6, 0, 8 + w * 4, PAL.white, 0x06204a, 0.45, { pitch: -Math.PI / 2, width: 0.12, arc: Math.PI * 1.7 });
  });
  s.at(4.5, () => { s.orbit(() => V(O.x, 3.0, O.z), 33, 10.5, 0.9, 0.4, 54, 0.55); });

  // swirl, warp and wind pressure while the storm turns
  if (t >= 4.3 && t < 6.4) {
    const env = 1 - ease(seg(t, 4.3, 6.4));
    g.world.swirl(O, 26, 34 * env + 6, dt);
    post.warpKey('naruto-storm', V(O.x, 3, O.z), 0, 15, 0.55 * env, 0.12);
    if (st.hitI++ % 9 === 0) { fx.pressureLines(V(O.x, 2.5, O.z), V(Math.random() - 0.5, 0.1, Math.random() - 0.5), 8, PAL.white, 2.2); }
  }
  s.every(4.5, 5.9, 0.28, i => { s.shake(0.45 - i * 0.04); s.sfx.whoosh(0.3, 1200 + (i % 3) * 500, 0.14); fx.ring(V(O.x, 0, O.z), 12 + i * 2, i % 2 ? PAL.gold : PAL.ice, 0.55); });

  // =============================================================== storm shear (10 hits × 0.03 — unchanged)
  s.every(4.35, 5.2, 0.09, i => {
    s.hit(0.03, { sfx: 'light', power: 0.4 });
    vfx.crescent(chest(0.8), Math.random() * 6, Math.random() * 6, 2.6, i % 3 ? PAL.white : PAL.yellow, PAL.deep, 0.2, { pitch: Math.random() * 2 - 1, width: 0.14 });
    if (i % 3 === 1) { const a = Math.random() * 3, d = V(Math.cos(a) * 5, Math.random() * 3 - 1.5, Math.sin(a) * 5); post.cutLine(chest(1).add(d), chest(1).sub(d), 0.3, 0.03); }
  });
  s.at(4.42, () => { s.sfx.hit(1.4); fx.star(chest(1.2), PAL.white, 4.5, 0.16, 8, PAL.cyan); });

  // =============================================================== authoritative finish (5.55)
  s.at(5.55, () => {
    s.finish({ kb: 9, up: 12 });
    s.stop(0.08); s.flash(0.8); s.shake(1.1); post.impactFrame(0.06, PAL.ice);
    s.sfx.boom(1.3); s.sfx.crack(); audio.kuramaRoar();
    const ground = V(O.x, 0, O.z);
    vfx.shock(ground.clone().setY(2), 19, PAL.white, 0.6, { r0: 2 });
    vfx.shock(ground, 30, PAL.gold, 0.9, { ground: true });
    fx.ring(ground, 20, PAL.cyan, 0.6);
    vfx.particles({ at: chest(1), n: Math.round(360 * q), spread: 'sphere', speed: 24, life: 1.0, colors: [PAL.white, PAL.gold], size: 0.13, drag: 1.8 });
    g.world.blast(ground, 30, 24); fx.light(chest(1), PAL.gold, 29, .62, 18);
    s.grade(0xffe6bd, 0.12);
    s.cam({ pos: () => V(O.x + Math.sin(s.t * 0.3 + 2.0) * 34, 13, O.z + Math.cos(s.t * 0.3 + 2.0) * 34), look: () => V(O.x, 4.5, O.z), fov: 56, blend: 0.45 });
  });
  s.at(6.4, () => {
    s.grade(0xffffff, 0);
    s.cam({ pos: () => V(O.x + Math.sin(2.9) * 30, 9.5, O.z + Math.cos(2.9) * 30), look: () => V(O.x, 2.5, O.z), fov: 54, blend: 0.9 });
  });

  // =============================================================== sphere driver (called by its timed object)
  function updateSphere(d: number) {
    const rs = st.rs, tt = s.t;
    if (tt < 2.35) { rs.root.visible = false; return; }
    rs.root.visible = true;
    if (tt < 3.3) {                                  // held above the raised palm
      const gu = clamp01((tt - 2.35) / 0.85);
      rs.core = lerp(0.14, 1.05, easeOut(gu)); rs.blades = lerp(0.3, 3.3, ease(gu)); rs.spin = lerp(5, 30, gu * gu); rs.alpha = Math.min(1, gu * 4); rs.aura = 1;
      if (tt >= 3.15) { const q = seg(tt, 3.15, 3.3); rs.core *= 1 - 0.18 * q; rs.spin = 42; }
      palm.getWorldPosition(tmp);
      st.pos.set(tmp.x, tmp.y + 0.55 + rs.core * 1.0 + rs.blades * 0.2, tmp.z);
      const cam = g.camera.position; rs.orient(cam.clone().sub(st.pos).addScaledVector(s.fwd, -2).normalize());
    } else if (tt < 3.64) {                          // thrown: disc leads, ribbons trail
      const u = seg(tt, 3.3, 3.64), e = u * u * (0.6 + 0.4 * u), to = chest(1.1), arc = Math.sin(u * Math.PI) * 0.8;
      st.pos.lerpVectors(st.p0, to, e); st.pos.y += arc;
      rs.core = 1.05 + u * 0.25; rs.blades = 3.3 + u * 0.4; rs.spin = 48; rs.alpha = 1; rs.aura = 1.1;
      rs.orient(to.clone().sub(st.p0).normalize());
    } else if (tt < 4.3) {                           // pinned on the chest, grinding
      st.pos.copy(chest(1.05)).addScaledVector(s.fwd, -0.8);
      const u = seg(tt, 3.64, 4.3);
      rs.core = 1.3 + Math.sin(tt * 50) * 0.04 + u * 0.15; rs.blades = 3.7 + u * 0.4; rs.spin = 62; rs.alpha = 1; rs.aura = 1.15 + u * 0.2;
      rs.orient(s.fwd);
    } else {                                         // detonation: swell, whiten, vanish
      const u = seg(tt, 4.3, 4.9);
      st.pos.set(O.x, 1.4 + u * 1.6, O.z);
      rs.core = lerp(1.5, 4.6, easeOut(u)); rs.blades = lerp(4, 9, easeOut(u)); rs.spin = 75; rs.alpha = 1 - ease(clamp01((u - 0.2) / 0.8)); rs.aura = 1.3 + u;
      rs.orient(V(0, 1, 0.35));
      if (u >= 1) rs.root.visible = false;
    }
    rs.root.position.copy(st.pos);
    rs.update(d);
  }
}
