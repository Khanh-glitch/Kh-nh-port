import * as THREE from 'three';
import { audio } from '../audio';
import type { ArtDef, ArtScene } from './director';
import { P } from './director';
import { V, easeOut, hush } from './kit';
import { merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { Rocket } from '../vfx/punisherProps';
import { KastelBarrage } from '../vfx/kastelBarrage';
import { PunisherProps } from '../vfx/punisherProps';

/**
 * KASTEL · ŌGI — JUDGE! JURY! EXECUTIONER!  (Pháp Trường Đầu Lâu & Thiết Giáp Thanh Trừng) — the 3v3 `R` art.
 *
 *  ACT I   JUDGE       0.00  low-angle snap cuts: Claymores + barbed wire land around the foe, a red laser net locks the kill zone,
 *                      1.50  the skull-emblazoned Battle-Van charges from behind Kastel, headlights through tyre smoke, and pins the foe to a concrete barrier (2.75)
 *  ACT II  JURY        3.50  the van's weapon locker folds open, two hydraulic arms clamp the Exoskeleton harness on Kastel, a skull hologram flares,
 *                      4.15  dual 6-barrel miniguns + shoulder missile pods lock on. Juggernaut Walk under the headlights (4.35 → 7.65): twin tracer
 *                            storms, hundreds of brass casings, barrels bleed from steel to red, stray rounds chain-detonate the Claymores
 *  ACT III EXECUTIONER 7.70  bullet-time, both pods open and 24 micro-missiles corkscrew up like wings, 8.95 a thermobaric grenade goes through the
 *                      open locker into the C4 stack, 9.40 van + missile rain + shock dome + mushroom cloud + skull crater; Kastel lowers smoking barrels
 *
 * Damage budget is unchanged (100): the timeline deals ~64 %, `finish` deals the remainder. Every beat that touches HP is scheduled on scene
 * time, never on a particle, so the headless server and the Nhẹ preset resolve identically.
 */
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
type W = 'pistol' | 'rifle' | 'shotgun';
type Anyhm = { hand?: Record<string, { group: THREE.Object3D }>; offPistol?: { group: THREE.Object3D }; stow?: Record<string, THREE.Object3D> };

const PIN_F = 1.78, PIN_R = 0.42;                 // where the van pins the foe (scene frame: F toward the foe, R to the side)
const D = 1.55;                                                        // prelude: advance, kill-zone sigil, the stare
const T_IMPACT = 2.75 + D, T_ACT2 = 3.5 + D, T_FIRE0 = 4.45 + D, T_WALK0 = 4.35 + D, T_WALK1 = 7.0 + D, T_FIRE1 = 7.1 + D, T_BULLET = 7.0 + D;
const WAVE0 = 7.55 + D, WAVE_GAP = 0.4, FLIGHT = 2.2;               // four wing volleys of six rockets, 2.2 s of arc each
const T_GREN = 11.75 + D, T_BOOM = 12.2 + D, T_END = T_BOOM + 5.0, DUR = T_END;

interface Plan { pod: 0 | 1; tube: number; wave: number; col: number; launch: number; hit: number; target: THREE.Vector3 }
interface Stage { k: KastelBarrage; pp: PunisherProps | null; O: THREE.Vector3; F: THREE.Vector3; R: THREE.Vector3; lite: boolean; weapon: W; plan: Plan[]; mineOrder: number[] }

/** scene-frame point: f along the caster→foe axis, r sideways, y above the floor */
function at(st: Pick<Stage, 'O' | 'F' | 'R'>, f: number, r: number, y = 0, out = new THREE.Vector3()) { return out.copy(st.O).addScaledVector(st.F, f).addScaledVector(st.R, r).setY(st.O.y + y); }
const ang = (st: Stage, p: THREE.Vector3) => Math.atan2((p.x - st.O.x) * st.R.x + (p.z - st.O.z) * st.R.z, (p.x - st.O.x) * st.F.x + (p.z - st.O.z) * st.F.z);
function setGun(s: ArtScene, w: W) { const c = s.c as unknown as { weapon: W; setWeapon?: (w: W, fx: boolean) => void }; if (c.weapon !== w) c.setWeapon?.(w, false); }
const hmOf = (s: ArtScene) => (s.c as unknown as { hm?: Anyhm }).hm;

function stage(s: ArtScene): Stage {
  if (s.vars.kx) return s.vars.kx as Stage;
  const c = s.c as typeof s.c & { weapon: W };
  const k = new KastelBarrage(s.g), weapon = c.weapon, lite = !s.full;
  const O = s.origin.clone(); k.floor = p => c.floorAt(p.clone()); O.y = k.floor(O);
  const F = s.fwd.clone(), R = s.right.clone();
  let pp: PunisherProps | null = null;
  if (!s.g.headless) {
    pp = new PunisherProps(s.g.scene, O, F, R, c.m.rig, lite, (p, v) => {
      k.smokePuff(p, v, { life: 1.2, s0: 0.2, s1: 0.85, drag: 1.4, heat: 0.25, tint: [4.4, 4.4, 4.6] });
      k.firePuff(p, V(), { life: 0.1, s0: 0.42, s1: 0.1, heat: 1 });
    }, s.g.camera);
  }
  const bodies = [s.c, s.v].map(p => p.rig.body), saved = bodies.map(b => ({ p: b.position.clone(), q: b.quaternion.clone() }));
  const st: Stage = { k, pp, O, F, R, lite, weapon, plan: [], mineOrder: [] };
  s.onExit(() => {
    k.dispose(); pp?.dispose(); setGun(s, weapon);
    bodies.forEach((body, i) => { body.position.copy(saved[i].p); body.quaternion.copy(saved[i].q); });
  });
  s.vars.kx = st; s.vars.deploy = 0; s.vars.kick = 0;
  // wing salvo plan: four volleys of six, each volley aimed at a tighter ring around the foe so impacts roll inward across a wide zone
  const waves = 4, RING = [11.5, 8.0, 4.8, 1.8];
  for (let w = 0; w < waves; w++) for (let j = 0; j < 6; j++) {
    const pod = (j % 2) as 0 | 1, col = j >> 1, tube = (w * 3 + col) % 6, launch = WAVE0 + w * WAVE_GAP + col * 0.09 + pod * 0.035;
    const ang = (j / 6) * Math.PI * 2 + w * 0.62 + rnd(-0.18, 0.18), r = RING[w] * rnd(0.88, 1.08);
    let f = Math.min(1.5, PIN_F + Math.cos(ang) * r * 0.9); const rr = PIN_R + Math.sin(ang) * r;
    if (Math.abs(rr - 1.5) < 2.4 && f < 1.5) f = 1.5 + rnd(0, 0.8);                   // keep the lane (the van) clear
    st.plan.push({ pod, tube, wave: w, col, launch, hit: launch + FLIGHT, target: at(st, f, rr, 0) });
  }
  // chain-detonation order: sweep the claymore ring by angle around the foe
  if (pp) st.mineOrder = pp.field.mines.map((_, i) => i).sort((a, b) => ang(st, pp!.field.mines[a].to) - ang(st, pp!.field.mines[b].to));
  return st;
}
/** world position of a gun-mounted point (falls back to a plausible hip-fire spot when running headless) */
function gunPoint(s: ArtScene, st: Stage, i: 0 | 1, what: 'muzzle' | 'eject') {
  const pp = st.pp;
  if (pp) { const o = pp.guns[i][what]; o.updateWorldMatrix(true, false); return o.getWorldPosition(new THREE.Vector3()); }
  return s.c.pos.clone().setY(s.c.pos.y + 1.15).addScaledVector(st.F, 1.6).addScaledVector(st.R, i ? 0.4 : -0.4);
}
/** world position of one missile tube */
function podPoint(s: ArtScene, st: Stage, pod: 0 | 1, tube: number) {
  const pp = st.pp;
  if (pp) { const o = pp.pods[pod].tubes[tube % 6]; o.updateWorldMatrix(true, false); return o.getWorldPosition(new THREE.Vector3()); }
  return s.c.pos.clone().setY(s.c.pos.y + 2.1).addScaledVector(st.R, pod ? 0.4 : -0.4);
}
const kick = (s: ArtScene, n: number) => { s.vars.kick = Math.min(1.8, ((s.vars.kick as number) || 0) + n); };

// ------------------------------------------------------------------ poses
const A_HOLD: Pose = { armR: [-1.28, 0.16, -0.2], elbowR: [-0.42, 0, 0], handR: [0.28, 0, 0], armL: [-1.28, -0.16, 0.2], elbowL: [-0.42, 0, 0], handL: [0.28, 0, 0] };
const A_LOWER: Pose = { armR: [-0.42, 0.1, -0.16], elbowR: [-0.25, 0, 0], handR: [0.5, 0, 0], armL: [-0.42, -0.1, 0.16], elbowL: [-0.25, 0, 0], handL: [0.5, 0, 0] };
const L_PLANT: Pose = { thighL: [-0.25, 0, 0.18], kneeL: [0.4, 0, 0], thighR: [-0.1, 0, -0.18], kneeR: [0.4, 0, 0], P: [0, -0.15, 0] };
/** Juggernaut Walk: planted wide, heavy knee drive, torso counter-twist, guns locked at the hip */
function walkPose(phase: number, kk: number, arms: Pose): Pose {
  const sw = Math.sin(phase), co = Math.cos(phase), bob = Math.abs(sw);
  const legs: Pose = {
    thighL: [-0.5 * sw - 0.06, 0, 0.16], kneeL: [0.26 + 0.6 * Math.max(0, co), 0, 0], footL: [0.18 * sw - 0.1, 0, -0.1],
    thighR: [0.5 * sw - 0.06, 0, -0.16], kneeR: [0.26 + 0.6 * Math.max(0, -co), 0, 0], footR: [-0.18 * sw - 0.1, 0, 0.1], P: [0, -0.15 + 0.045 * bob, 0],
  };
  return merge(torso(0.1 * sw, -0.06 - kk * 0.05 + 0.04 * bob), legs, arms, { head: [0.12 - kk * 0.03, -0.1 * sw, 0] });
}

// ------------------------------------------------------------------ volleys
/** one minigun round: white-hot gatling flower, tracer, brass, then spark spray / wall chip / overshoot */
function gatlingRound(s: ArtScene, st: Stage, i: number, heat: number) {
  const { k, F, R } = st, g = (i % 2) as 0 | 1, hold = s.t < T_FIRE0 + 0.5 ? (s.t - T_FIRE0) / 0.5 : 1;
  if (hold < 1 && ((Math.sin(i * 127.1 + g * 311.7) * 43758.5453) % 1 + 1) % 1 > hold * hold) return;                        // spin-up: the first rounds trickle, then the stream locks
  const from = gunPoint(s, st, g, 'muzzle');
  const tgt = at(st, PIN_F - 0.1 + rnd(-0.3, 0.3), PIN_R + rnd(-0.4, 0.4), rnd(0.25, 1.75)), dir = tgt.clone().sub(from).normalize(), back = dir.clone().negate().setY(0.3);
  k.muzzle(from, dir, 'gatling');
  const eject = gunPoint(s, st, g, 'eject'), out = R.clone().multiplyScalar(g ? 1 : -1);
  k.eject(eject, out, 'gatling');
  if (i % 2 === 0) k.eject(eject, out, 'gatling');                            // belt-fed: brass leaves faster than the visible volleys
  const r = Math.random(), kind = heat > 0.55 && i % 3 === 0 ? 'gatlingHot' : 'gatling';
  if (r < 0.12) k.tracer(from, tgt.clone().add(V(rnd(-2.5, 2.5), rnd(-1, 2.5), rnd(-2.5, 2.5))), kind, { ext: 3.2 });
  else if (r < 0.3) { const wall = at(st, 2.12, PIN_R + rnd(-3, 3), rnd(0.2, 2.6)); k.tracer(from, wall, kind, { hit: () => { k.groundKick(wall, 0.5); k.chunk(wall, V(rnd(-2, 2), rnd(1, 4), rnd(-2, 2)).addScaledVector(F, -3), [0.09, 0.09, 0.09], 0x8e9196, 2); } }); }
  else k.tracer(from, tgt, kind, { hit: () => k.impact(tgt, back, 0.6) });
  const gun = st.pp?.guns[g]; if (gun) gun.kick = 1;
  kick(s, 0.32);
  if (i % 3 === 0) audio.rifleShot();
  if (i % 4 === 0) s.g.shake(0.1);
}

function mineBlast(s: ArtScene, st: Stage, idx: number) {
  const pp = st.pp; if (!pp) return;
  const m = pp.field.mines[idx]; if (!m || m.state === 'dead') return;
  const p = m.g.position.clone().setY(m.g.position.y + 0.3), dir = at(st, PIN_F, PIN_R, 0.9).sub(p).normalize();
  st.k.tracer(gunPoint(s, st, (idx % 2) as 0 | 1, 'muzzle'), p, 'gatlingHot', { hit: () => {
    pp.field.detonate(idx); st.k.claymoreBlast(p, dir, 0.8); st.k.explode(p, 0.4, { ground: true, scorch: false });
    audio.explode(0.9); s.g.shake(0.35);
    for (let i = 0; i < 4; i++) st.k.firePuff(p.clone().add(V(rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4))), V(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)), { life: rnd(0.35, 0.7), s0: 0.7, s1: 1.6, heat: 1, buoy: 2 });
  } });
}

function missileImpact(s: ArtScene, st: Stage, p: THREE.Vector3, i: number) {
  const gy = st.k.floor(p), air = p.y > gy + 0.9, big = i % 6 === 0;
  st.k.explode(air ? p : p.clone().setY(gy), (big ? 1.25 : 0.8) + (i % 3) * 0.1, { ground: !air, scorch: i % 3 === 0 });
  if (!air) { st.k.groundKick(p.clone().setY(gy), 0.9); if (!st.lite && i % 2 === 0) s.vfx.shock(p.clone().setY(gy + 0.1), 5 + (big ? 3 : 0), 0xffb040, 0.35, { ground: true }); }
  if (i % 2 === 0) audio.explode(big ? 1.2 : 0.9);
  s.g.shake(big ? 0.45 : 0.22);
}

/** a missile tube's world position and its launch axis (open pods tilt the tubes up and out) */
function tubeAim(s: ArtScene, st: Stage, pod: 0 | 1, tube: number) {
  const pp = st.pp, from = podPoint(s, st, pod, tube), axis = new THREE.Vector3(0, 0.9, 0.3).addScaledVector(st.F, 0.4).normalize();
  if (pp) { const o = pp.pods[pod].tubes[tube % 6]; axis.set(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); }
  return { from, axis };
}

// ------------------------------------------------------------------ the art
export const hoalucExecution: ArtDef = {
  id: 'hoaluc', name: 'ŌGI · JUDGE! JURY! EXECUTIONER!', vi: 'Pháp Trường Đầu Lâu & Thiết Giáp Thanh Trừng', style: 'tech',
  quote: 'Phán xử. Bồi thẩm. Hành quyết.',
  trigger: { kind: 'shot', range: 28, speed: 64 }, dmg: 100, dur: DUR, col: [0xff2a1a, 0xffe6c0, 0x0a0a0c],
  motif: { notes: [0, 0, 3, 0, 5, 7], base: 196, type: 'square' }, authoredFinish: true,
  afterStep(s, dt) {
    const st = s.vars.kx as Stage | undefined; if (!st) return;
    st.k.update(dt);
    const pp = st.pp; if (!pp) return;
    pp.update(dt);
    // hydraulic arms: van-side hard points inside the locker → Kastel's back sockets
    pp.exo.update([pp.vanPoint(-1.0, 1.95, -4.6), pp.vanPoint(-1.0, 1.55, -5.6)], s.vars.deploy as number);
  },
  script(s) {
    const { c, v, col, g } = s, st = stage(s), { k, pp, F, R, O } = st;
    const A = (f: number, r: number, y = 0) => at(st, f, r, y);
    const vChest = (u = 1.1) => A(PIN_F, PIN_R, u);
    const who = s.c === g.player ? 'p' : 'b';
    const d = (x: number) => x + D;                                  // original Act I–III beats, shifted past the new entrance
    const sp = s.start.clone(), stand = A(-9, -2.6);
    const sm = (u: number) => u * u * (3 - 2 * u);

    // =============================================================== PRELUDE · SÁT KHÍ — a tactical advance instead of a teleport
    s.at(0, () => {
      k.floor = p => c.floorAt(p.clone());
      setGun(s, 'rifle'); s.face(v, A(-6, 0)); s.pose(v, P.guard); s.vars.deploy = 0;
      g.callout('JUDGE!', 'Bẫy mìn Claymore · Xe tải Battle-Van', 'ult', who);
      hush(s, 0xff2a1a, 0.14); audio.radio(); s.say('Khóa mục tiêu.');
      s.sfx.riser(1.0, 70, 420, 'sawtooth', 0.1);
      // establishing frame sits where the gameplay camera was, then slides alongside the advance
      s.cam({ pos: () => c.pos.clone().addScaledVector(F, -6.2).addScaledVector(R, 2.6).setY(c.pos.y + 3.4), look: () => c.pos.clone().lerp(v.pos, 0.35).setY(c.pos.y + 1.3), fov: 48, blend: 0.4 });
    });
    s.at(0.4, () => s.cam({ pos: () => c.pos.clone().addScaledVector(R, 5.4).addScaledVector(F, 0.8).setY(O.y + 1.6), look: () => c.pos.clone().addScaledVector(F, 1.6).setY(O.y + 1.25), fov: 42, blend: 0.22 }));
    s.span(0, 1.0, u => {
      const e = sm(u), phase = s.t * Math.PI * 2 / 0.5, prevPh = (s.vars.runPh as number) ?? 0; s.vars.runPh = phase;
      s.place(c, sp.clone().lerp(stand, e).setY(O.y), O);
      s.pose(c, walkPose(phase, 0, { ...A_HOLD }));
      if (Math.floor(phase / Math.PI) !== Math.floor(prevPh / Math.PI) && u < 0.97) { s.sfx.step(1.2); k.smokePuff(c.pos.clone().setY(O.y + 0.1), V(rnd(-1, 1), 0.7, rnd(-1, 1)), { life: 0.9, s0: 0.3, s1: 1.0, drag: 2, heat: 0.2, tint: [2.8, 2.5, 2.2] }); k.groundKick(c.pos.clone().setY(O.y), 0.3); }
    });
    // plant: the kill-zone sigil blooms across the whole arena floor, Kastel racks the rifle and fixes the lens with his stare
    s.at(1.0, () => {
      s.place(c, stand, O); s.pose(c, merge(torso(0, 0.12), L_PLANT, A_HOLD, { head: [0.14, 0, 0] }));
      k.skull(A(0.4, 0, 0.06), 'flat', 19, 2.4, 0xff2a1a); s.vfx.shock(A(0.4, 0, 0.1), 16, col[0], 0.8, { ground: true });
      audio.pump(); s.sfx.step(1.6); g.shake(0.3); s.flash(0.12);
      s.cam({ pos: () => c.pos.clone().addScaledVector(F, 3.6 - 0.9 * clamp01((s.t - 1.0) / 0.55)).addScaledVector(R, 0.9).setY(O.y + 2.05), look: () => c.pos.clone().setY(O.y + 2.3), fov: 30, blend: 0.05 });
    });

    // =============================================================== ACT I · JUDGE
    [0.42, 0.84].forEach(t => s.at(d(t), () => s.pose(c, P.throwBack)));
    [0.12, 0.54, 0.96].forEach(t => s.at(d(t), () => s.pose(c, P.throwFwd)));
    s.at(d(0), () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, -2.2).addScaledVector(R, -1.9).setY(O.y + 1.0), look: () => A(2.2, 0.2, 0.7), fov: 52, blend: 0.05 }));
    // a Claymore every 70 ms, lobbed in a wide ring and planted with a thud and a puff of dust
    s.every(d(0.1), d(1.5), 0.07, i => {
      if (!pp || i >= pp.field.mines.length) return;
      pp.field.throwMine(i, c.pos.clone().setY(c.pos.y + 1.45).addScaledVector(F, 0.5), 0.52, m => { k.groundKick(m.to.clone().setY(O.y), 0.5); s.sfx.step(1.0); g.shake(0.08); });
      audio.pinPull();
    });
    s.at(d(0.55), () => s.cam({ pos: () => A(-17, -10, 8.2), look: () => A(0.5, 0.3, 0.6), fov: 55, blend: 0.22 }));
    // red laser net lights up on one clap; reticle locks on the foe
    s.at(d(1.15), () => {
      audio.beep(true); audio.beep(); s.sfx.riser(0.35, 400, 1700, 'square', 0.1); s.flash(0.1); hush(s, 0xff2a1a, 0.1);
      k.skull(vChest(1.0), 'bill', 2.4, 1.0, 0xff2a1a); s.hit(0.03, { sfx: 'light', power: 0.4, flash: 0.1 });
      s.cam({ pos: () => A(-2.6, -3.0, 1.6), look: () => A(1.55, 0.35, 1.2), fov: 32, blend: 0.05 });
    });
    s.span(d(1.15), d(1.4), u => pp?.field.arm(u * 1.2));
    s.span(d(1.4), T_IMPACT, () => pp?.field.arm(1));
    s.every(d(1.15), d(3.4), 0.2, () => { audio.beep(Math.random() < 0.5); if (pp) for (const i of pp.field.alive().slice(0, 4)) k.quad('bloom', 'bill', pp.field.mines[i].g.position.clone().setY(O.y + 0.45), { size: 0.5, life: 0.1, col: 0xff2a1a, hdr: 2.4 }); });
    // engine growl behind Kastel; the van races down the lane and pins the foe against the barrier
    s.at(d(1.35), () => {
      s.sfx.riser(1.45, 38, 210, 'sawtooth', 0.24); audio.radio();
      s.cam({ pos: () => A(1.2, -1.3, 0.45), look: () => A(-26, 1.5, 1.1), fov: 52, blend: 0.05 });
    });
    s.span(d(1.35), T_IMPACT + 0.4, () => {
      if (!pp) return;
      const u = clamp01((s.t - d(1.5)) / (T_IMPACT - d(1.5))), z = -36 + (0.8 + 36) * (u * u);
      pp.vanZ = u >= 1 ? 0.8 : z; pp.vanSpeed = u >= 1 ? 0 : 2 * 36.8 * u / (T_IMPACT - d(1.5));
      pp.van.setLights(clamp01((s.t - d(1.4)) / 0.9));
      if (u > 0.2 && u < 1 && Math.random() < 0.7) k.smokePuff(A(pp.vanZ - 1.5, 1.5 + rnd(-1.1, 1.1), 0.2), V(rnd(-1, 1), rnd(0.3, 1.2), rnd(-1, 1)), { life: 1.4, s0: 0.5, s1: 1.7, drag: 1.5, buoy: 0.4, heat: 0.4, tint: [2.6, 2.4, 2.3] });
      if (u < 1) g.shake(0.04 + u * 0.14);
    });
    // the foe is shoved along the lane by the bull-bar until the barrier stops both of them
    s.span(d(2.45), T_IMPACT + 0.25, () => {
      const tip = pp ? pp.vanZ + 0.77 : -0.5, f = Math.min(PIN_F, Math.max(0, tip + 0.3));
      s.place(v, A(f, f > 0.3 ? PIN_R * (f / PIN_F) : 0)); v.pos.y = O.y;
    });
    s.at(d(2.2), () => s.cam({ pos: () => A(-4.5, -7.6, 2.1), look: () => A(0.7, 0.6, 1.0), fov: 40, blend: 0.03 }));
    s.at(T_IMPACT, () => {
      s.place(v, A(PIN_F, PIN_R)); v.pos.y = O.y; s.pose(v, P.hurt);
      s.hit(0.1, { sfx: 'huge', power: 1.6, stop: 0.18, flash: 0.2 }); s.stop(0.17); s.flash(0.5); g.shake(1.3); g.post.impactFrame(0.07, col[0]);
      audio.boom(); s.sfx.boom(1.2); audio.explode(0.8); s.say('Bản án đã tuyên.');
      const bp = A(PIN_F - 0.2, PIN_R, 0.9);
      for (let i = 0; i < 26; i++) k.spark(bp, V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).addScaledVector(F, -rnd(0.3, 1)).multiplyScalar(rnd(10, 26)), rnd(0.3, 0.8), 0.06, i % 3 === 0 ? 1 : 0);
      for (let i = 0; i < 18; i++) k.chunk(A(2.15, PIN_R + rnd(-2.2, 2.2), rnd(0.4, 3)), V(rnd(-3, 3), rnd(2, 8), rnd(-3, 3)).addScaledVector(F, rnd(1, 4)), [0.16, 0.14, 0.16], [0x8e9196, 0x6a6d72, 0x585b60][i % 3], 2.6);
      for (let i = 0; i < 14; i++) k.smokePuff(A(2.0, PIN_R + rnd(-2.6, 2.6), rnd(0.3, 2.6)), V(rnd(-1.5, 1.5), rnd(0.5, 3), rnd(-1.5, 1.5)).addScaledVector(F, -rnd(0, 2)), { life: rnd(1.4, 2.4), s0: 0.9, s1: 2.6, drag: 1.6, buoy: 0.5, tint: [3.4, 3.2, 3.0], heat: 0.1 });
      for (let i = 0; i < 18; i++) k.smokePuff(A(rnd(-2.5, 1), 1.5 + rnd(-1.4, 1.4) * (i % 2 ? 1.4 : -1.4), 0.25), V(rnd(-4, 4), rnd(0.5, 1.4), rnd(-4, 4)), { life: rnd(1.6, 2.8), s0: 0.7, s1: 2.3, drag: 2, buoy: 0.3, tint: [2.3, 2.1, 2.0], heat: 0.5 });
      s.vfx.shock(A(PIN_F, 0.4, 0.1), 11, col[0], 0.5, { ground: true });
      pp?.van.setLights(1);
    });
    s.at(d(2.95), () => s.cam({ pos: () => A(1.7, -4.4, 0.7 + (s.t - d(2.95)) * 0.35), look: () => A(1.35, 0.9, 1.0), fov: 38, blend: 0.05 }));
    s.every(T_IMPACT, T_ACT2, 0.1, () => { k.smokePuff(A(0.3, 1.5 + rnd(-1.2, 1.2), 0.25), V(rnd(-1, 1), rnd(0.2, 0.9), rnd(-1, 1)), { life: 1.8, s0: 0.5, s1: 1.8, drag: 1.4, buoy: 0.4, heat: 0.6, tint: [2.5, 2.3, 2.2] }); });
    // headlight dust motes catch the beams
    s.every(d(1.9), d(7.0), 0.12, () => { if (st.lite) return; k.smokePuff(A(rnd(-2, 3), 1.4 + rnd(-1.1, 1.1), rnd(0.8, 2.6)), V(rnd(-0.2, 0.2), rnd(0.1, 0.4), rnd(-0.2, 0.2)), { life: 1.6, s0: 0.35, s1: 0.8, drag: 1, heat: 0.3, tint: [3, 3, 2.7] }); g.fx.light(vChest(1.2), 0xfff0cc, 7, 0.14, 9); });

    // =============================================================== ACT II · JURY
    s.at(T_ACT2, () => {
      s.place(c, A(-4.6, -2.75), A(PIN_F, PIN_R)); s.pose(c, P.cross);
      g.callout('JURY!', 'Khung Exoskeleton · Song Đại Liên Gatling', 'ult', who);
      audio.pump(); s.sfx.boom(0.45); g.shake(0.5); hush(s, 0xffe6c0, 0.1);
      const lock = pp ? pp.vanPoint(-1.1, 1.8, -5.1) : A(-5, 0, 1.8);
      s.cam({ pos: () => lock.clone().addScaledVector(R, -4.3).addScaledVector(F, -2.4).setY(O.y + 2.1), look: () => lock.clone().addScaledVector(R, -0.6).setY(O.y + 1.55), fov: 32, blend: 0.06 });
    });
    s.span(T_ACT2, T_ACT2 + 0.6, u => { pp?.van.open(u); });
    s.at(T_ACT2 + 0.2, () => { if (pp) g.fx.light(pp.vanPoint(-1.5, 1.7, -5.1), 0xff2a1a, 28, 1.2, 8); for (let i = 0; i < 12; i++) k.spark(pp ? pp.vanPoint(-1.2, 1.3, -5.1) : O, V(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)).multiplyScalar(rnd(6, 14)), 0.5, 0.05); });
    s.at(T_ACT2 + 0.35, () => { s.sfx.riser(0.4, 200, 60, 'square', 0.1); });
    // harness: arms reach out of the locker, clamp, Kastel is bolted into the frame
    s.span(d(3.85), d(4.35), u => { s.vars.deploy = easeOut(u); });
    s.at(d(3.95), () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, 2.6).addScaledVector(R, -1.4).setY(O.y + 1.5), look: () => c.pos.clone().setY(O.y + 1.45), fov: 40, blend: 0.1 }));
    s.at(d(3.95), () => { pp?.exo.setWorn(true); audio.pinPull(); s.pose(c, P.armsWide); });
    s.at(d(4.3), () => { audio.pump(); audio.casing(); s.sfx.step(1.4); g.shake(0.4); if (pp) for (let i = 0; i < 14; i++) k.spark(c.pos.clone().setY(c.pos.y + 1.6).addScaledVector(F, -0.3), V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(rnd(4, 10)), 0.4, 0.045, 1); });
    // skull hologram flares behind Kastel; guns and pods lock on
    s.at(d(4.1), () => {
      k.skull(c.pos.clone().setY(c.pos.y + 2.6).addScaledVector(F, -1.6), 'bill', 8.5, 0.5, 0xff3a2a);
      k.skull(c.pos.clone().setY(O.y + 0.06), 'flat', 6.5, 3.8, 0xffffff);
      audio.radio(); s.sfx.riser(0.5, 100, 880, 'sawtooth', 0.14); s.flash(0.2); s.say('Hội đồng xét xử: Kastel.');
      pp?.hideStock(hmOf(s)); pp?.equip(true);
    });
    s.at(d(4.5), () => k.skull(c.pos.clone().setY(O.y + 6.4).addScaledVector(F, -0.6), 'bill', 7.5, 3.4, 0xff3a2a));
    s.span(d(4.15), d(4.5), u => { if (pp) pp.guns.forEach(g2 => g2.group.scale.setScalar(1.2 * (0.25 + 0.75 * easeOut(u)))); });
    s.span(d(4.15), d(4.75), u => { if (pp) pp.guns.forEach(g2 => (g2.speed = 70 * u * u)); });
    // camera: over-the-shoulder tracking shot following the walk, then low flank, high reverse and a barrel insert
    s.at(d(4.35), () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, -3.9).addScaledVector(R, -1.1).setY(O.y + 2.6 + Math.sin(s.t * 7.4) * 0.03), look: () => vChest(1.2).lerp(c.pos.clone().setY(O.y + 1.6), 0.18), fov: 44, blend: 0.1 }));
    s.at(d(5.4), () => s.cam({ pos: () => c.pos.clone().addScaledVector(R, -3.4).addScaledVector(F, 0.7).setY(O.y + 0.55), look: () => c.pos.clone().addScaledVector(F, 1.8).setY(O.y + 1.25), fov: 46, blend: 0.07 }));
    s.at(d(6.2), () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, -2.6).addScaledVector(R, 1.9).setY(O.y + 2.4), look: () => c.pos.clone().addScaledVector(F, 3.0).setY(O.y + 1.5), fov: 44, blend: 0.1 }));
    // twin storms
    s.at(T_FIRE0, () => { s.sfx.riser(2.6, 70, 130, 'sawtooth', 0.15); });
    s.every(T_FIRE0, T_FIRE1, 0.026, i => gatlingRound(s, st, i, pp ? pp.guns[0].heat : clamp01((s.t - T_FIRE0) / 3)));
    s.span(T_FIRE0, T_FIRE1 + 0.9, () => {
      const u = clamp01((s.t - T_FIRE0) / 3.0), heat = s.t < T_FIRE1 ? Math.pow(u, 1.2) : Math.max(0.55, 1 - (s.t - T_FIRE1) * 0.18);
      pp?.guns.forEach(g2 => g2.setHeat(heat));
    });
    // Juggernaut Walk, then a planted stance for the salvo
    s.span(d(4.15), T_BOOM - 0.4, () => {
      const walking = s.t >= T_WALK0 && s.t < T_WALK1, u = clamp01((s.t - T_WALK0) / (T_WALK1 - T_WALK0)), phase = (s.t - T_WALK0) * Math.PI * 2 / 0.86;
      const firing = s.t < T_FIRE1, kk = (s.vars.kick as number) || 0;
      if (walking) {
        s.place(c, A(-4.6 + u * 2.2, -2.75 - u * 0.45), A(PIN_F, PIN_R));
        const prev = (s.vars.walkPhase as number) ?? 0; s.vars.walkPhase = phase;
        if (Math.floor(phase / Math.PI) !== Math.floor(prev / Math.PI)) { s.sfx.step(1.5); g.shake(0.2); k.smokePuff(c.pos.clone().setY(O.y + 0.1), V(rnd(-1, 1), 0.6, rnd(-1, 1)), { life: 1.0, s0: 0.3, s1: 1.1, drag: 2, heat: 0.2, tint: [2.8, 2.5, 2.2] }); k.groundKick(c.pos.clone().setY(O.y), 0.3); }
      }
      const arms: Pose = { ...A_HOLD };
      if (firing) { arms.armR = [-1.28 - kk * 0.06, 0.16, -0.2]; arms.armL = [-1.28 - kk * 0.06, -0.16, 0.2]; }
      else { arms.armR = [-1.0, 0.5, -0.5]; arms.armL = [-1.0, -0.5, 0.5]; }       // guns drop outward as the pods rise
      s.pose(c, walking ? walkPose(phase, kk, arms) : merge(torso(0, -0.1), L_PLANT, arms, { head: [firing ? 0.1 : -0.3, 0, 0] }));
    });
    s.every(d(6.0), T_BOOM - 1.0, 0.08, () => { if (!pp) return; const hot = pp.guns[0].heat; for (const i of [0, 1] as const) if (Math.random() < hot) k.smokePuff(gunPoint(s, st, i, 'muzzle'), V(rnd(-0.3, 0.3), rnd(0.5, 1.4), rnd(-0.3, 0.3)), { life: 1.5, s0: 0.14, s1: 0.65, drag: 1.2, buoy: 0.8, heat: 0.35, tint: [3.4, 3.4, 3.5] }); });
    // damage: scene-time hit schedule, independent of particles
    s.every(d(4.5), T_FIRE1, 0.2, i => s.hit(0.021, { sfx: i % 4 === 0 ? 'heavy' : 'light', power: 0.4, stop: 0.008, flash: 0.08 }));
    // stray rounds, then the shockwaves, cook off the Claymores one after another across the whole ring
    s.every(d(5.0), d(10.6), 0.3, i => { if (st.mineOrder.length) mineBlast(s, st, st.mineOrder[i % st.mineOrder.length]); g.shake(0.14); });
    // the foe is pinned, jolting with every hit; Kastel's body takes the recoil
    s.span(T_IMPACT, T_BOOM, () => {
      const b = v.m.rig.body, amp = s.t > d(4.4) && s.t < T_FIRE1 ? 1 : s.t < T_ACT2 ? 0.5 : 0.3;
      b.rotation.z = Math.sin(s.t * 83) * 0.1 * amp; b.rotation.x = -0.12 * amp + Math.cos(s.t * 61) * 0.05 * amp; b.position.x = Math.sin(s.t * 103) * 0.06 * amp;
      if (s.t > T_IMPACT + 0.2) { s.place(v, A(PIN_F, PIN_R)); v.pos.y = O.y; }
    });
    s.span(T_ACT2, T_BOOM, () => {
      const cb = c.m.rig.body, kk = (s.vars.kick as number) || 0; s.vars.kick = kk * Math.exp(-11 * s.dt);
      cb.position.z = -0.14 * kk; cb.rotation.x = -0.05 * kk;
    });

    // =============================================================== ACT III · EXECUTIONER — the wing salvo
    s.at(T_BULLET, () => {
      g.callout('EXECUTIONER!', 'Mưa tên lửa · Thermobaric C4', 'ult', who); s.slow(0.32, 1.5); hush(s, 0xff2a1a, 0.2); audio.pump(); s.sfx.riser(1.4, 90, 500, 'sawtooth', 0.12); s.say('Hành quyết.');
      for (const p of pp?.guns ?? []) p.speed = 0;
      s.cam({ pos: () => c.pos.clone().addScaledVector(F, -2.4).addScaledVector(R, -3.3).setY(O.y + 0.55), look: () => c.pos.clone().addScaledVector(F, 0.3).setY(O.y + 2.5), fov: 40, blend: 0.06 });
    });
    s.span(T_BULLET, T_BULLET + 0.4, u => pp?.pods.forEach(p => p.open(u)));
    s.at(T_BULLET + 0.1, () => { audio.casing(); s.sfx.step(1.2); for (const i of [0, 1] as const) for (let j = 0; j < 6; j++) k.spark(podPoint(s, st, i, j), V(rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1)).multiplyScalar(rnd(4, 9)), 0.4, 0.05, 1); });
    s.at(T_BULLET + 0.5, () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, -10.5).addScaledVector(R, -1.5).setY(O.y + 4.6 + clamp01((s.t - T_BULLET - 0.5) / 2) * 2.5), look: () => c.pos.clone().addScaledVector(F, 6).setY(O.y + 8.5), fov: 58, blend: 0.14 }));
    s.at(d(8.45), () => s.cam({ pos: () => A(-3.0, -24, 6.5 + (s.t - d(8.45)) * 0.6), look: () => A(1.5, 0, 8.5), fov: 50, blend: 0.3 }));
    st.plan.forEach((p, i) => {
      s.at(p.launch, () => {
        const { from, axis } = tubeAim(s, st, p.pod, p.tube + (p.pod ? 0 : 0));
        const side = Math.sign(from.clone().sub(c.pos).dot(R)) || (p.pod ? 1 : -1), spread = 0.7 + 0.35 * p.col;
        if (i % 6 === 0) audio.whistle();
        k.quad('bloom', 'bill', from, { size: 1.9, life: 0.12, hdr: 3 });
        for (let j = 0; j < 6; j++) k.smokePuff(from, V(rnd(-1, 1), rnd(0.5, 2.6), rnd(-1, 1)).addScaledVector(axis, 2.5), { life: 1.4, s0: 0.3, s1: 1.3, drag: 1.5, buoy: 0.35, heat: 0.4, tint: [4, 4, 4.2] });
        if (!pp) return;
        pp.pods[p.pod].hideNose(p.tube);
        // wing-shaped fan: each pod peels outward, then every rocket arcs over and dives on its own point of the wide kill zone
        const p1 = from.clone().add(axis.clone().multiplyScalar(0.55).addScaledVector(R, side * spread).add(V(0, 0.45, 0)).normalize().multiplyScalar(7.6 + p.wave * 1.1));
        const p2 = p.target.clone().add(V(0, 23 + p.wave * 2, 0)).addScaledVector(R, side * (3.4 + p.wave * 0.7)).addScaledVector(F, -4.5 + p.col);
        const rk = pp.swarm.launch(from, p1, p2, p.target, p.hit - p.launch, pos => missileImpact(s, st, pos, i), 0.5);
        if (rk && p.wave === 1 && p.col === 0) s.vars.lead = rk;
      });
      s.at(p.hit, () => {
        s.hit(.0065, { sfx: 'heavy', power: .6, stop: .012, flash: .1 });
        if (!pp) missileImpact(s, st, p.target, i);
      });
    });
    // chase-cam on one rocket of the second wing: pitch-over, then the dive onto the foe's zone
    s.at(d(9.2), () => {
      const lead = s.vars.lead as Rocket | undefined; if (!lead || !pp) return;
      const last = lead.pos.clone();
      s.cam({ pos: () => { if (lead.live) last.copy(lead.pos).addScaledVector(lead.dir, -4.4).addScaledVector(R, 0.9).add(V(0, 0.9, 0)); return last; }, look: () => lead.pos.clone().addScaledVector(lead.dir, 9), fov: 64, blend: 0.1 });
      s.sfx.riser(0.9, 300, 1400, 'sawtooth', 0.08);
    });
    // carpet impacts from Kastel's shoulder, then the hush
    s.at(d(10.2), () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, -3.4).addScaledVector(R, -2.0).setY(O.y + 2.5), look: () => A(PIN_F - 1, PIN_R, 1.4), fov: 52, blend: 0.06 }));
    s.at(d(11.0), () => { hush(s, 0xff6a30, 0.12); s.cam({ pos: () => c.pos.clone().addScaledVector(R, -3.4 + (s.t - d(11.0)) * 0.5).addScaledVector(F, 0.6).setY(O.y + 0.95), look: () => c.pos.clone().addScaledVector(F, 1.7).setY(O.y + 1.35), fov: 40, blend: 0.3 }); });
    // thermobaric grenade through the open locker into the C4
    s.at(T_GREN, () => {
      const m = gunPoint(s, st, 1, 'muzzle'), hatch = pp ? pp.vanPoint(-1.0, 1.85, -5.1) : A(-5, 0, 1.85);
      k.muzzle(m, hatch.clone().sub(m).normalize(), 'shotgun'); k.tracer(m, hatch, 'grenade', { speed: hatch.distanceTo(m) / (T_BOOM - T_GREN - 0.02) });
      audio.shotgunShot(); s.sfx.riser(0.4, 500, 120, 'sawtooth', 0.12); kick(s, 1.4); g.shake(0.4);
      s.cam({ pos: () => c.pos.clone().addScaledVector(R, -3.0).addScaledVector(F, 1.3).setY(O.y + 1.3), look: () => c.pos.clone().lerp(hatch, 0.6).setY(O.y + 1.7), fov: 40, blend: 0.05 });
    });
    s.span(T_GREN + 0.05, T_BOOM, u => { pp?.van.cook(u); if (u > 0.3 && Math.random() < 0.7 && pp) g.fx.light(pp.vanPoint(-1.4, 1.8, -5.0), 0xff6a20, 18 + u * 25, 0.1, 8); });

    // ---- EXECUTION: thermobaric blast + van burst + skull crater + mushroom cloud
    s.at(T_BOOM, () => {
      const center = A(-0.8, 1.5, 1.2), foe = A(PIN_F, PIN_R, 0.3);
      pp?.shatterVan(1.25); s.vars.deploy = 0;                       // hydraulic arms snap loose with the wreck
      if (pp) for (let i = 0; i < 14; i++) k.spark(c.pos.clone().setY(O.y + 1.7).addScaledVector(F, -0.3), V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(rnd(5, 12)), 0.5, 0.05, 1);
      k.explode(center, 3.6, { big: true }); k.explode(foe, 2.4, { big: true });
      k.blast(center.clone().setY(center.y + 1), 14, 0.55, 1); k.blast(center, 9, 0.9, 0); k.blast(A(PIN_F, PIN_R, 0.2), 7, 0.7, 0);
      k.skull(A(0.6, 0.8, 4.2), 'bill', 9.5, 0.7, 0xffa040);
      for (let i = 0; i < 34; i++) { const a = rnd(0, 6.28), sp2 = rnd(5, 15); k.firePuff(center.clone().add(V(rnd(-1.5, 1.5), rnd(0, 2), rnd(-1.5, 1.5))), V(Math.cos(a) * sp2, rnd(2, 12), Math.sin(a) * sp2), { life: rnd(0.6, 1.2), s0: 1.1, s1: 3.2, drag: 1.2, heat: 1, buoy: 1.4 }); }
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; k.smokePuff(A(0.3, 1.2, 0.3).add(V(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5)), V(Math.cos(a) * rnd(9, 15), rnd(0.2, 1), Math.sin(a) * rnd(9, 15)), { life: rnd(1.6, 2.6), s0: 1.2, s1: 3.8, drag: 2.2, buoy: 0.35, tint: [2.2, 1.9, 1.5], heat: 0.8 }); }
      for (let i = 0; i < 16; i++) k.chunk(center.clone().add(V(rnd(-2, 2), rnd(0, 2), rnd(-2, 2))), V(rnd(-1, 1), rnd(0.8, 2), rnd(-1, 1)).multiplyScalar(rnd(6, 16)), [0.3, 0.2, 0.34], [0x141519, 0x3c4048, 0x0a0b0d, 0xf2c230][i % 4], 3.2);
      audio.boom(); audio.explode(3); s.sfx.boom(2.6); s.flash(1); s.stop(0.18); g.post.impactFrame(0.12, col[0]); g.shake(1.8); s.say('Đã thi hành.');
      s.vfx.shock(A(0.5, 0.8, 0.1), 40, col[0], 1.0, { ground: true }); s.vfx.shock(A(0.5, 0.8, 0.12), 22, col[1], 0.6, { ground: true });
      g.fx.light(center, 0xff7a2a, 120, 1.2, 40);
      if (pp) { pp.crater.group.position.copy(A(1.0, 0.6, 0)); pp.crater.show(); }
      s.finish({ kb: 12, up: 12 });
      // reveal: low and wide, dollying back so the shock dome clears the frame
      s.cam({ pos: () => { const u = clamp01((s.t - T_BOOM) / 1.0); return A(-7 - u * 5, -6.5 - u * 2.5, 1.2 + u * 1.4); }, look: () => A(0.4, 0.8, 2.6), fov: 50, blend: 0.03 });
    });
    // secondary C4 pops tear the wreck apart
    [0.1, 0.22, 0.36, 0.52, 0.7].forEach((t, i) => s.at(T_BOOM + t, () => { const p = A(rnd(-3, 1.5), 1.5 + rnd(-2.2, 2.2), rnd(0.3, 2.4)); k.explode(p, 1.1 + (i % 2) * 0.4, {}); audio.explode(1.4); g.shake(0.5); }));
    // refraction shimmer + mushroom column
    s.span(T_BOOM, T_BOOM + 1.6, u => g.post.warpKey('kastel-blast', A(0.4, 1.0, 1.5), 1, 15 * (0.4 + u), 0.9 * (1 - u * 0.7)));
    s.span(T_BOOM + 0.05, T_BOOM + 1.5, u => k.mushroom(A(0.3, 1.1, 0), 1.0, u, st.lite ? 0.55 : 1));
    s.span(T_BOOM, T_BOOM + 2.4, () => { if (Math.random() < 0.25) g.fx.light(A(0.3, 1.1, 1.5), 0xff6a20, 26, 0.2, 18); });

    // =============================================================== OUTRO — the foe is thrown, Kastel walks away without looking back
    // 1) chase the foe out of the fireball
    s.at(T_BOOM + 0.8, () => s.cam({ pos: () => v.pos.clone().addScaledVector(R, -7.5).addScaledVector(F, -3).setY(Math.max(1.4, v.pos.y * 0.6 + 1.6)), look: () => v.pos.clone().setY(v.pos.y + 0.6), fov: 46, blend: 0.1 }));
    s.span(T_BOOM, T_END, () => { const b = v.m.rig.body; b.rotation.z *= 0.8; b.rotation.x *= 0.8; b.position.x *= 0.8; });
    // 2) barrels lowered, smoking; skull silhouette in front of the rising cloud
    s.at(T_BOOM + 0.95, () => { s.pose(c, merge(torso(0, -0.04), L_PLANT, A_LOWER)); pp?.guns.forEach(g2 => (g2.speed = 25)); hush(s, 0xffb070, 0.1); });
    s.span(T_BOOM + 0.95, T_BOOM + 2.6, u => { pp?.guns.forEach(g2 => { g2.speed = Math.max(0, 25 * (1 - u * 3)); g2.setHeat(Math.max(0.3, g2.heat - s.dt * 0.12)); }); });
    const WD = F.clone().multiplyScalar(-0.75).addScaledVector(R, -0.65).normalize(), W0 = T_BOOM + 1.9, W1 = T_END - 1.2, wp = new THREE.Vector3();
    s.at(T_BOOM + 1.75, () => { wp.copy(c.pos); s.cam({ pos: () => c.pos.clone().addScaledVector(WD, 4.6).addScaledVector(R, 0.7).setY(O.y + 0.85), look: () => c.pos.clone().setY(O.y + 1.5), fov: 36, blend: 0.1 }); });
    // 3) the harness comes off with a clank, the rifle returns to his hands
    s.at(W0 - 0.05, () => {
      pp?.restoreStock(); pp?.equip(false); audio.casing(); s.sfx.step(1.3); g.shake(0.25);
      for (let i = 0; i < 12; i++) k.spark(c.pos.clone().setY(O.y + 1.6), V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).multiplyScalar(rnd(3, 8)), 0.4, 0.045, 1);
      for (let i = 0; i < 6; i++) k.smokePuff(c.pos.clone().setY(O.y + 1.5), V(rnd(-1, 1), rnd(0.2, 1), rnd(-1, 1)), { life: 1.2, s0: 0.3, s1: 1.1, drag: 1.6, heat: 0.4, tint: [3, 3, 3.1] });
    });
    // 4) the walk: unhurried, heavy-footed, dust at the heels
    s.span(W0, W1 + 0.4, u0 => {
      const u = clamp01((s.t - W0) / (W1 - W0)), e = u * u * (3 - 2 * u), phase = (s.t - W0) * Math.PI * 2 / 1.05, prev = (s.vars.exitPh as number) ?? 0; s.vars.exitPh = phase;
      s.place(c, wp.clone().addScaledVector(WD, 5.4 * e).setY(O.y), c.pos.clone().addScaledVector(WD, 10));
      s.pose(c, walkPose(phase, 0, { ...A_LOWER }));
      if (Math.floor(phase / Math.PI) !== Math.floor(prev / Math.PI) && u < 0.9) { s.sfx.step(0.8); k.smokePuff(c.pos.clone().setY(O.y + 0.1), V(rnd(-1, 1), 0.5, rnd(-1, 1)), { life: 0.9, s0: 0.25, s1: 0.9, drag: 2, heat: 0.2, tint: [2.8, 2.5, 2.2] }); }
      void u0;
    });
    // 5) wide crane over the skull crater, the zone still burning; then the set sinks away under dust and the camera is handed back
    s.at(T_END - 1.9, () => s.cam({ pos: () => { const u = clamp01((s.t - (T_END - 1.9)) / 1.9); return A(-15 - u * 3, -11 - u * 2, 6.5 + u * 4.5); }, look: () => A(0.6, 0.4, 0.8), fov: 54, blend: 0.18 }));
    s.span(T_END - 1.1, T_END, u => {
      pp?.sink(u); s.grade(0xffffff, 0.1 * (1 - u));
      if (!st.lite && Math.random() < 0.6) k.smokePuff(A(rnd(-9, 6), rnd(-9, 9), 0.2), V(rnd(-1, 1), rnd(0.4, 1.2), rnd(-1, 1)), { life: 1.2, s0: 0.8, s1: 2.4, drag: 1.6, buoy: 0.3, heat: 0.3, tint: [2.4, 2.1, 1.8] });
    });
  },
};
