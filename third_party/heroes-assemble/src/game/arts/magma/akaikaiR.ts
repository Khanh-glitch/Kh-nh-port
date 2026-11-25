import * as THREE from 'three';
import { P, type ArtScene } from '../director';
import { V, lerp, ease, easeIn, easeOut, hush } from '../kit';
import { merge, torso, L_LUNGE, L_CROUCH } from '../../poses';
import { CA_WIND_R, CA_SKY_R, CA_PUNCH_R, CA_SMASH, L_ROOT } from '../../cuongnhamMoves';
import { P_EMBER } from '../../fx';
import { MagmaStage, type MagmaFist } from './magmaStage';

/**
 * AKAIKAI · R · ĐẠI PHÚN HỎA — "remaster" take.
 *
 *  0.00  Chạm đòn      the rushing fist lands; molten spray keeps its inertia
 *  0.50  Hóa nham      right arm turns to magma from the hand up; planted stance, ground cracks, shimmer, close-up
 *  1.90  Dồn áp        he drives the fist into the earth; pressure travels under the foe, the vent opens
 *  2.20  Vuốt núi lửa  six magma fists punch up through the ground, juggling the foe skyward
 *  3.35  Triệu hồi     fist raised; molten threads climb into a black sky and condense into the Cự Thủ
 *  4.50  Giáng thế     the colossal fist falls, dragging a tail of drops and smoke
 *  5.10  Nghiền nát    impact: hit-stop, crater, molten crown, rock burst, smoke column
 *  5.20+ Dư chấn       bubbling pool, secondary jets, the fist cools to basalt and crumbles, camera returns
 */
export const R_DUR = 7.2;
const T_HIT = 5.1;

const POSE_COIL = merge(torso(1.0, 0.1), L_ROOT, CA_WIND_R);
const POSE_SKY = merge(torso(0.45, -0.25), L_ROOT, CA_SKY_R);
const POSE_SLAM = merge(torso(-1.0, 0.65), L_LUNGE, CA_PUNCH_R);
const POSE_PUNCH_GROUND = merge(torso(0, 0.9), L_CROUCH, CA_SMASH);
const POSE_HOLD = merge(torso(0.1, 0.55), L_CROUCH, CA_SMASH);

type Body = { artMolten?: number; artArm?: number };
const body = (s: ArtScene) => s.c as unknown as Body;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);

function stageOf(s: ArtScene) {
  let M = s.vars.M as MagmaStage | undefined;
  if (!M) {
    M = new MagmaStage(s.g, s.c, s.vfx); s.vars.M = M;
    const m = M; s.onExit(() => m.dispose());
    // compile every magma program before the cinematic needs it, so there is no hitch at the first fist
    const f1 = M.fist({ stalk: 1 }), f2 = M.fist({ stalk: 1, climb: true }), gr = M.ground(0, 0, 1, 0.5, 0.1, 0.01, 1, false);
    f1.mesh.position.set(0, 0.5, 0); f2.mesh.position.set(0, 0.5, 0);
    M.drops.add(0, 1, 0, 0, 0, 0, 0.1, 0.05, 1); M.rocks.add(0, 1, 0, 0, 0, 0, 0.1, 0.05, 1); M.splats.add(0, 0, 0, 0, 0, 0, 0.1, 0.05, 1); M.puff(new THREE.Vector3(0, 1, 0), 0, 0, 0, 0.1, 0.05, 0, 0);
    if (!s.g.headless) s.g.renderer.compile(m.root, s.g.camera, s.g.scene);
    M.removeFist(f1); M.removeFist(f2); void gr;
  }
  return M;
}

/** windup: the arm starts to glow while the fist is being cocked */
export function remasterStartup(s: ArtScene, k: number) {
  const M = stageOf(s), b = body(s);
  if (!M.sleeve) M.startSleeve(0.5);
  M.sleeve!.fist.climb = Math.min(0.4, k * 0.5);
  b.artMolten = Math.min(0.7, k); b.artArm = 1 + Math.min(0.5, k * 0.6);
  M.haze('hand', M.handPos(), 2.4, 0.5 * k);
}

/** rush: a molten body tearing across the floor, scorching it and shedding viscous drops */
export function remasterTravel(s: ArtScene, dt: number) {
  const M = stageOf(s), c = s.c, b = body(s);
  b.artMolten = 0.85; b.artArm = 1.5;
  if (M.sleeve) M.sleeve.fist.climb = 0.5;
  const p = c.pos, back = s.fwd.clone().multiplyScalar(-1);
  M.haze('rush', V(p.x, p.y + 1.3, p.z), 3.2, 0.9);
  for (let i = 0; i < 2; i++) M.drops.add(p.x + rnd(-0.4, 0.4), p.y + rnd(0.5, 2.2), p.z + rnd(-0.4, 0.4), back.x * rnd(3, 9) + rnd(-1.5, 1.5), rnd(0.5, 5), back.z * rnd(3, 9) + rnd(-1.5, 1.5), rnd(0.12, 0.28), rnd(0.8, 1.3), 1.1);
  M.puff(V(p.x, p.y + 0.5, p.z), back.x * 2, 1.6, back.z * 2, rnd(0.9, 1.5), rnd(1.4, 2.2), 1.2, 0.8);
  if (Math.random() < dt * 14) M.splats.add(p.x + rnd(-0.5, 0.5), 0, p.z + rnd(-0.5, 0.5), 0, 0, 0, rnd(0.45, 0.9), 2.4, 1);
}

function uppercut(s: ArtScene, M: MagmaStage, i: number, hitFrac: number) {
  const o = s.origin, a = i * 1.15 + 0.4, r = 1.9 + (i % 2) * 0.7;
  const at = V(o.x + Math.cos(a) * r, 0, o.z + Math.sin(a) * r);
  const sc = 0.95 + (i % 3) * 0.08;
  const f = M.fist({ stalk: 5, scale: sc, heat: 1.05, wobble: 0.1, sag: 0.1 });
  const tx = o.x - at.x, tz = o.z - at.z, yaw = Math.atan2(-tx, -tz);
  const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
  f.mesh.quaternion.copy(q);
  const vy = () => s.v.pos.y;
  let hit = false;
  s.sfx.fire(0.5); s.sfx.stone();
  M.crown(at, 1.0, 22, 0.8); M.rockBurst(at, 3, 4, 10, 0.2, 0.5, 0.8);
  M.puff(V(at.x, 0.5, at.z), 0, 3.5, 0, 1.6, 3.2, 1.8, 1);
  s.vfx.shock(V(at.x, 0.1, at.z), 5, 0xff7a20, 0.55, { ground: true });
  s.g.world.deform(at.x, at.z, 1.6, 0.35, 2.2, 'dent');
  M.task(0.95, (_dt, tl) => {
    const u = tl / 0.95, rise = easeOut(Math.min(1, u / 0.26)), peak = Math.max(1.4, vy() + 0.3);
    const y = u < 0.26 ? lerp(-3.8, peak, rise) : peak - easeIn(Math.min(1, (u - 0.34) / 0.66)) * (peak + 4.6);
    const wob = 1 + Math.sin(tl * 22) * 0.04;
    f.mesh.position.set(at.x, y, at.z); f.mesh.scale.setScalar(sc * wob);
    f.heat = 1.05 - u * 0.35;
    if (!hit && u > 0.14) {
      hit = true;
      s.hit(hitFrac, { power: 0.7, sfx: 'heavy' });
      const p = s.vpos(1.1);
      M.spray(p, 26, UP, 0.75, 9, 20, 0.1, 0.32, 1.15);
      s.vfx.particles({ at: p, n: 40, spread: 'sphere', speed: 10, life: 0.5, colors: [0xffd070, 0xff5a10], gravity: 18, size: 0.14 });
      s.g.fx.light(p, 0xff7a20, 26, 0.3, 14); s.shake(0.5); s.stop(0.04);
    }
    M.haze('uc' + (i % 3), V(at.x, Math.max(0.5, y), at.z), 3.2, 0.55);
  }, () => M.removeFist(f));
}

export function remasterScript(s: ArtScene) {
  const { c, v } = s, o = s.origin, g = s.g;
  const M = stageOf(s), b = body(s);
  const side = () => Math.sign(M.handPos().sub(c.pos).dot(s.right)) || 1;
  const skyP = V(o.x, 38, o.z);

  // ------------------------------------------------------------ 0.00 contact
  s.at(0, () => {
    s.pose(c, P.punchR);
    if (!M.sleeve) M.startSleeve(0.5);
    s.hit(0.05, { power: 1, sfx: 'heavy' });
    const p = s.vpos(1.1);
    M.spray(p, 80, s.fwd, 1.0, 8, 22, 0.09, 0.34, 1.15, V(0, 2, 0));
    M.puff(p, s.fwd.x * 3, 2.5, s.fwd.z * 3, 1.5, 2.6, 1.6, 1);
    M.splats.add(o.x, 0, o.z, 0, 0, 0, 1.4, 4, 1.1);
    s.vfx.shock(V(o.x, 0.1, o.z), 6.5, 0xff7a20, 0.5, { ground: true });
    g.fx.light(p, 0xff7a20, 30, 0.35, 16);
  });
  s.span(0, 1.9, u => { b.artMolten = lerp(0.8, 1, u); });
  s.span(0, 1.5, u => { const e = ease(u); if (M.sleeve) M.sleeve.fist.climb = lerp(0.45, 1.05, e); b.artArm = lerp(1.5, 2.25, e); });

  // ------------------------------------------------------------ 0.50 the arm becomes magma
  s.at(0.5, () => {
    s.pose(c, POSE_COIL);
    hush(s, 0xff5a20, 0.22);
    s.sfx.rumble(1.7, 0.5); s.sfx.riser(1.4, 70, 420, 'sawtooth', 0.08); s.sfx.fire(1.4);
    g.speakMove?.('Đại Phún Hỏa');
    // Match the soft flames on the body into hard ridges on the molten fist.
    s.cam({
      pos: () => { const h = M.handPos(), a = (s.t - 0.5) * 0.5; return h.clone().addScaledVector(s.right, side() * 5.4 * Math.cos(a)).addScaledVector(s.fwd, -2.6 + Math.sin(a) * 3.2).setY(h.y + 0.5); },
      look: () => M.handPos().add(V(0, 0.2, 0)), fov: 42, blend: 0.2,
    });
  });
  s.at(0.6, () => {
    const gr = M.ground(c.pos.x, c.pos.z, 6.8, 1.0, 10, 1.4, 1);
    void gr;
    M.plume(V(c.pos.x + s.fwd.x * 1.2, 0, c.pos.z + s.fwd.z * 1.2), 1.3, 9, 0.5, 4.5, 0, 0.9);
    M.plume(V(c.pos.x - s.fwd.x * 1.4 + s.right.x * 1.5, 0, c.pos.z - s.fwd.z * 1.4 + s.right.z * 1.5), 1.2, 8, 0.45, 4, 0, 0.9);
    s.vfx.glyph(V(c.pos.x, 0.08, c.pos.z), 4.6, 0xff6a1a, 'flame', 1.5);
  });
  s.every(0.55, 1.95, 0.1, i => {
    const h = M.handPos();
    M.drops.add(h.x + rnd(-0.2, 0.2), h.y - 0.1, h.z + rnd(-0.2, 0.2), rnd(-0.6, 0.6), rnd(-1, 1.5), rnd(-0.6, 0.6), rnd(0.1, 0.22), rnd(1, 1.6), 1.2);
    if (i % 2) { const w = c.pos; g.fx.glow.spawn(w.x + rnd(-1.5, 1.5), 0.3, w.z + rnd(-1.5, 1.5), rnd(-0.4, 0.4), rnd(2, 5), rnd(-0.4, 0.4), rnd(0.8, 1.4), 0.07, 0xffa030, 0, 0.6, { kind: P_EMBER, hdr: 2.4, heat: 0.7 }); }
    if (i % 3 === 0) M.puff(V(h.x, h.y, h.z), rnd(-0.4, 0.4), 1.8, rnd(-0.4, 0.4), 0.7, 2, 1.4, 0.9);
    s.shake(0.1 + (s.t - 0.5) * 0.12);
  });
  s.span(0.5, 1.95, u => { M.haze('hand', M.handPos(), 3 + u * 1.5, 0.6 + u * 0.5); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.25 + u * 0.35); });
  s.at(1.25, () => { s.sfx.crack(); s.vfx.shock(V(c.pos.x, 0.1, c.pos.z), 5, 0xffb040, 0.5, { ground: true }); s.flash(0.25); });

  // ------------------------------------------------------------ 1.90 the fist drives into the earth
  s.at(1.9, () => {
    s.pose(c, POSE_PUNCH_GROUND); s.stop(0.07); s.shake(0.9); s.sfx.boom(1); s.sfx.crack();
    s.low(() => o.clone().setY(2.2), 13, Math.PI * 0.72, 56, 0.2);
    const a = c.pos.clone(), bb = o.clone();
    M.task(0.38, (_dt, tl) => {                     // pressure wave racing along the ground toward the foe
      const k = tl / 0.38, p = a.clone().lerp(bb, k);
      M.spray(V(p.x, 0.2, p.z), 6, UP, 0.5, 6, 14, 0.1, 0.24, 1.1);
      M.puff(V(p.x, 0.3, p.z), rnd(-0.4, 0.4), 2.6, rnd(-0.4, 0.4), 0.9, 2.6, 1.6, 1);
      if (Math.random() < 0.5) M.splats.add(p.x + rnd(-0.6, 0.6), 0, p.z + rnd(-0.6, 0.6), 0, 0, 0, rnd(0.35, 0.75), 3, 1);
    });
    M.rockBurst(V(c.pos.x + s.fwd.x * 1.4, 0, c.pos.z + s.fwd.z * 1.4), 6, 5, 12, 0.25, 0.6, 0.8);
    M.sleeve && (M.sleeve.fist.heat = 1.25);
  });
  s.at(2.22, () => {                                 // the vent opens beneath the foe
    s.sfx.boom(1.4); s.sfx.rumble(1.4, 0.55); s.flash(0.5); s.shake(1);
    M.ground(o.x, o.z, 9.5, 3, 11, 0.7, 1);
    M.crown(V(o.x, 0, o.z), 2.4, 90, 1.1);
    M.rockBurst(V(o.x, 0, o.z), 10, 6, 16, 0.3, 0.8, 1);
    M.plume(V(o.x, 0, o.z), 3.4, 36, 1.5, 9, 12, 1);
    M.smoke.glowPos.set(o.x, 1.5, o.z); M.smoke.glowK = 0.9;
    s.vfx.shock(V(o.x, 0.1, o.z), 14, 0xff6a1a, 0.8, { ground: true });
    s.vfx.crater(o, 4.5, 0x160a08);
    s.pose(c, POSE_COIL);
  });
  // six magma fists punch up through the floor in a spiral
  s.every(2.25, 3.4, 0.22, i => uppercut(s, M, i, 0.05));
  s.span(2.25, 3.4, u => { v.pos.y = lerp(v.pos.y, 1 + u * 5.4 + Math.sin(s.t * 26) * 0.3, Math.min(1, s.dt * 16)); v.pos.x = o.x + Math.sin(s.t * 9) * 0.25; v.pos.z = o.z + Math.cos(s.t * 8) * 0.25; });
  s.at(2.7, () => s.orbit(() => o.clone().setY(4), 13, 2.2, 0.8, 0.6, 58, 0.3));
  s.span(1.9, 3.45, () => { M.haze('vent', V(o.x, 2.5, o.z), 6, 0.8); });

  // ------------------------------------------------------------ 3.35 the sky is summoned
  let big: MagmaFist | null = null; let absorbed = 0;
  const bigPos = V(skyP.x, skyP.y, skyP.z);
  s.at(3.35, () => {
    s.pose(c, POSE_SKY);
    hush(s, 0xff3a10, 0.4); g.darkA = Math.max(g.darkA, 0.3);
    s.sfx.riser(1.1, 80, 720, 'sawtooth', 0.12); s.sfx.roar(1.3); s.sfx.drum(5, 0.2, 70);
    big = M.fist({ stalk: 9, scale: 0.3, heat: 0.7, wobble: 0.13, sag: 0.5 });
    big.mesh.position.copy(skyP);
    big.mesh.quaternion.setFromAxisAngle(UP, Math.atan2(s.fwd.x, s.fwd.z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    M.drops.home = { p: skyP, r: 3.2, accel: 80, onAbsorb: () => { absorbed++; } };
    M.smoke.glowPos.copy(skyP).setY(34); M.smoke.glowK = 1;
    // Scale reveal: hand, plume and fist stay on the same vertical axis.
    s.cam({
      pos: () => c.pos.clone().addScaledVector(s.fwd, -6.5).addScaledVector(s.right, side() * -2.4).setY(1.3),
      look: () => V(o.x, 17, o.z), fov: 66, blend: 0.3,
    });
  });
  s.every(3.35, 4.45, 0.03, () => {
    const h = M.handPos();
    for (let k = 0; k < 3; k++) M.drops.add(h.x, h.y + 0.2, h.z, rnd(-6, 6), rnd(16, 26), rnd(-6, 6), rnd(0.2, 0.42), 3.4, 1.25, true);
    M.drops.add(o.x + rnd(-2.5, 2.5), 1.5, o.z + rnd(-2.5, 2.5), rnd(-5, 5), rnd(18, 28), rnd(-5, 5), rnd(0.25, 0.5), 3.4, 1.2, true);
  });
  s.every(3.35, 4.5, 0.045, () => {                  // black ceiling rolling in, underlit by the forming fist
    const a = rnd(0, 6.28), r = rnd(2, 20);
    M.puff(V(skyP.x + Math.cos(a) * r, rnd(37, 44), skyP.z + Math.sin(a) * r), Math.cos(a) * 1.2, rnd(-0.2, 0.6), Math.sin(a) * 1.2, rnd(7, 12), rnd(3.4, 5), 0.5, 1);
  });
  s.span(3.35, 4.5, u => {
    const e = easeOut(u);
    if (big) { big.mesh.scale.setScalar(3.5 * (0.1 + 0.9 * e)); big.heat = 0.7 + 0.55 * u; big.mesh.position.set(skyP.x + Math.sin(s.t * 3) * 0.3, skyP.y + Math.sin(s.t * 2.2) * 0.4, skyP.z); }
    v.pos.y = lerp(v.pos.y, 6.2 + Math.sin(s.t * 3.5) * 0.35, Math.min(1, s.dt * 6)); v.pos.x = o.x + Math.sin(s.t * 6) * 0.2; v.pos.z = o.z;
    M.haze('fist', bigPos.clone().set(skyP.x, 30 + u * 6, skyP.z), 14, 0.5 + u * 0.4);
    M.haze('vent', V(o.x, 2.5, o.z), 6, 0.7);
    g.darkA = Math.min(0.42, g.darkA + s.dt * 0.1);
    g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.5);
  });
  s.every(3.4, 4.4, 0.16, () => { g.fx.light(skyP.clone().setY(30), 0xff6a1a, 40, 0.3, 40); s.shake(0.18); });

  // ------------------------------------------------------------ 4.45 the Cự Thủ falls
  const KY = 3.5 * 1.42 - 0.5;                       // palm-to-fingertip reach: knuckles bite the floor
  s.at(4.45, () => {
    M.drops.home = null; s.slow(0.6, 0.22);
    s.vfx.glyph(V(o.x, 0.09, o.z), 6.5, 0xff5a10, 'flame', 0.9);
    s.sfx.whoosh(0.7, 1400, 0.4); s.sfx.riser(0.7, 200, 60, 'sawtooth', 0.14);
    s.cam({ pos: () => s.rel(0.5, 16 * side(), 2.0), look: () => V(o.x, Math.max(KY + 1, bigPos.y * 0.62 + 2), o.z), fov: 52, blend: 0.14 });
  });
  s.at(4.58, () => s.pose(c, POSE_SLAM));
  let lastY = skyP.y;
  s.span(4.45, T_HIT, u => {
    const k = Math.pow(u, 2.3), y = lerp(skyP.y, KY, k);
    bigPos.set(o.x, y, o.z);
    if (big) {
      big.mesh.position.copy(bigPos); big.mesh.scale.set(3.5 * (1 - u * 0.04), 3.5 * (1 - u * 0.04), 3.5 * (1 + u * 0.22));
      big.heat = 1.25 + u * 0.15;
    }
    const vel = (lastY - y) / Math.max(1e-3, s.dt); lastY = y;
    // magma sheds backward from the fist and the tail smokes: inertia, not particles pasted on
    for (let k2 = 0; k2 < 2; k2++) {
      const a = rnd(0, 6.28), rr = rnd(0.5, 5.2);
      M.spray(V(o.x + Math.cos(a) * rr, y + rnd(1, 6), o.z + Math.sin(a) * rr), 2, UP, 0.6, 5, 16, 0.2, 0.6, 1.2, V(0, -Math.min(60, vel) * 0.12, 0));
    }
    M.puff(V(o.x + rnd(-4, 4), y + rnd(2, 8), o.z + rnd(-4, 4)), rnd(-1, 1), rnd(0, 2), rnd(-1, 1), rnd(2.5, 4), rnd(2.2, 3.4), 1.3, 0.8);
    M.smoke.glowPos.set(o.x, y, o.z);
    M.haze('fist', V(o.x, y + 3, o.z), 12, 0.9);
    v.pos.y = lerp(v.pos.y, Math.max(0.6, y - 3.2), Math.min(1, s.dt * 10)); v.pos.x = o.x; v.pos.z = o.z;
    g.shake(0.2 + u * 0.5);
  });

  // ------------------------------------------------------------ 5.10 impact
  s.at(T_HIT, () => {
    s.stop(0.17); s.flash(1); g.post.impactFrame(0.11, 0xffd9a0); g.post.punch(1.4, 0.8, o.clone().setY(2), g.camera); s.shake(1.6); s.slow(0.26, 0.55);
    s.sfx.boom(2.2); s.sfx.thunder(1.5); s.sfx.crack(); s.sfx.hit(1.8); s.sfx.stone();
    g.post.bloomBoost = Math.max(g.post.bloomBoost, 1.0);
    const gp = V(o.x, 0, o.z);
    M.ground(o.x, o.z, 14.5, 4.8, 9.5, 0.75, 1.15);
    M.crown(gp, 4.2, 150, 1.25); M.crown(gp, 2.4, 70, 1.9);
    M.spray(V(o.x, 1, o.z), 80, UP, 0.5, 18, 36, 0.2, 0.68, 1.25);
    M.rockBurst(gp, 42, 8, 27, 0.3, 1.15, 1.1, 1.1);
    M.plume(gp, 2.4, 150, 3.4, 17, 15, 1.1);
    M.plume(gp, 2.0, 60, 6.5, 6, 0, 1.1);
    M.smoke.glowPos.set(o.x, 1.6, o.z); M.smoke.glowK = 1.15;
    s.vfx.shock(V(o.x, 0.1, o.z), 26, 0xff6a1a, 1.0, { ground: true });
    s.vfx.shock(V(o.x, 0.1, o.z), 16, 0xffe0a0, 0.55, { ground: true });
    s.vfx.shock(V(o.x, 1.5, o.z), 13, 0xffa040, 0.6);
    s.vfx.crater(o, 9, 0x140a08);
    g.fx.light(V(o.x, 3, o.z), 0xffa040, 70, 0.6, 34);
    g.fx.blast?.(o, 24, 30);
    s.pose(c, POSE_HOLD);
    s.finish({ kb: 7, up: 11 });
    // the whole body takes the recoil
    M.task(0.45, (dt, tl) => { const k = 1 - tl / 0.45; c.pos.addScaledVector(s.fwd, -11 * k * k * dt); });
    s.cam({ pos: () => s.rel(0.5, 16 * side(), 2.0), look: () => V(o.x, 4, o.z), fov: 50, blend: 0.1 });
    // the fist stays in the ground, cools to basalt, then crumbles
    if (big) {
      const f = big, y0 = KY;
      M.task(1.65, (_dt, tl) => { const u = tl / 1.65; f.heat = 1.4 - 1.18 * ease(Math.min(1, u * 1.2)); f.mesh.position.y = y0 - ease(u) * 0.7; f.mesh.scale.z = 3.5 * (1.22 - u * 0.22); },
        () => { M.rockBurst(V(o.x, 2.5, o.z), 22, 3, 11, 0.5, 1.3, 0.55, 0.55); for (let i = 0; i < 14; i++) M.puff(V(o.x + rnd(-3, 3), rnd(0.5, 5), o.z + rnd(-3, 3)), rnd(-2, 2), rnd(1, 3), rnd(-2, 2), rnd(2.2, 4), rnd(2.4, 3.6), 1.3, 0.5); M.removeFist(f); g.fx.light(V(o.x, 3, o.z), 0xff7a20, 26, 0.4, 20); s.sfx.stone(); s.shake(0.5); });
    }
  });
  s.at(T_HIT + 0.55, () => {
    // Follow the cooling edge instead of backing straight into another fist.
    s.cam({ pos: () => { const t = s.t - (T_HIT + 0.55); return o.clone().addScaledVector(s.right, 24 * side() + t * 1.6).addScaledVector(s.fwd, -9 - t * 0.8).setY(9 + t * 1.2); }, look: () => V(o.x, 7, o.z), fov: 58, blend: 0.55 });
    M.sleeve && (M.sleeve.on = false);
  });
  s.every(T_HIT + 0.2, T_HIT + 1.9, 0.3, () => {   // secondary eruptions around the crater
    const a = rnd(0, 6.28), r = rnd(2, 7), p = V(o.x + Math.cos(a) * r, 0, o.z + Math.sin(a) * r);
    M.spray(V(p.x, 0.3, p.z), 28, UP, 0.32, 12, 26, 0.18, 0.5, 1.2);
    M.puff(V(p.x, 0.6, p.z), 0, 4, 0, 1.8, 3.4, 1.8, 1);
    s.sfx.fire(0.4); s.shake(0.25); g.fx.light(V(p.x, 1.5, p.z), 0xff7a20, 22, 0.25, 14);
  });
  s.span(T_HIT, R_DUR, u => {
    M.haze('crater', V(o.x, 2.5, o.z), 12, 0.8 * (1 - u * 0.5));
    if (Math.random() < s.dt * 22) g.fx.glow.spawn(o.x + rnd(-9, 9), rnd(0.2, 1.5), o.z + rnd(-9, 9), rnd(-0.6, 0.6), rnd(2.5, 6), rnd(-0.6, 0.6), rnd(1.4, 2.6), rnd(0.05, 0.09), Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 0, 0.5, { kind: P_EMBER, hdr: 2.4, heat: 0.6 });
    if (Math.random() < s.dt * 8) g.fx.dust.spawn(o.x + rnd(-8, 8), rnd(6, 14), o.z + rnd(-8, 8), rnd(-0.4, 0.4), rnd(-1.4, -0.6), rnd(-0.4, 0.4), rnd(2, 3), rnd(0.07, 0.12), 0x2a2426, 0, 0.4);
    M.smoke.glowK = Math.max(0.3, M.smoke.glowK - s.dt * 0.08);
  });
  s.at(R_DUR - 0.9, () => M.retire(1.6));
}
