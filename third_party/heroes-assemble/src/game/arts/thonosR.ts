import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { merge, torso, L_STANCE, L_AIR, A_THRUST_R, A_GUARD_R, A_HIGH_R, A_HIGH_L } from '../poses';
import { hush } from './kit';
import { createNebula, createSingularity, createFracture, createWaveDisc, createSigil, InfinityRig, RockField, STONE_COLORS } from './thonosFx';

/**
 * THONOS · TINH HÀ SỤP ĐỔ — "Găng Tay Vô Cực" (3v3 · R).
 * Same trigger (grab · range 8 · speed 26), same damage budget (112) and same 6.4 s timeline as the original;
 * the staging, VFX, camera and sound are the imported 3v3 take.
 *
 *  0.00  Grab. The left gauntlet is raised; the six stones ignite one by one (Power → Space → Reality → Soul → Time → Mind)
 *        while six spiral streams feed the glove.            CAM: low close-up on the glove, slow push-in
 *  1.25  Braided six-colour lightning runs up the arm; the world darkens into a nebula; ground sigil.
 *        CAM: crane/orbit around the pair.
 *  1.70  Singularity opens above the captive; rocks are lifted and captured into orbit; space starts to crack.
 *  2.25  Spatial fractures (screen cuts + glass panes), gravity pinch, discharge arcs.      CAM: low hero angle
 *  3.45  CLENCH — the fist closes, six threads yank the captive into the hole.              CAM: extreme close-up on the fist
 *  3.95  The singularity collapses; Thonos leaps and drives the gauntlet down on the captive.
 *  4.35  DETONATION — six-colour galactic shockwave, ground fracture, debris blast, K.O.-grade finisher.
 *  4.50  CAM pulls back to a wide view of the disaster, then glides back to the 3v3 gameplay view (5.7+).
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = THREE.MathUtils.lerp;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ramp = (a: number, b: number, t: number) => clamp01((t - a) / (b - a));
const ease = (u: number) => u * u * (3 - 2 * u);
const easeIn = (u: number) => u * u * u;
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

export const T = { form: 1.7, fracture: 2.25, crush: 3.45, release: 3.95, boom: 4.35, back: 5.7 };
const BH_Y = 6.6;

const raise = (trem = 0, bend = 0) => merge(torso(-0.12, 0.05), L_STANCE, A_THRUST_R,
  { armL: [-2.75 + trem * 0.06, -0.15, 0.3 + trem * 0.05], elbowL: [-0.3 - bend, 0, 0], handL: [1.3, 0, 0] });
const clench = merge(torso(0.2, 0.3), L_STANCE, A_GUARD_R, { armL: [-1.45, -0.7, 0.4], elbowL: [-2.2, 0, 0], handL: [0.6, 0, 0] });
const leap = merge(torso(0, 0.9), L_AIR, A_HIGH_R, A_HIGH_L);

export function thonosInfinityScript(s: ArtScene) {
  const { c, v } = s;
  const vars = s.vars as Record<string, unknown>;
  const t = s.t, dt = s.dt, g = s.g;
  const S = s.origin.clone().setY(BH_Y);
  let rig = vars.rig as InfinityRig | undefined;

  // ------------------------------------------------------------------------------------ setup (first frame)
  if (!rig) {
    rig = new InfinityRig(s); vars.rig = rig;
    const neb = createNebula(s), bh = createSingularity(s), rocks = new RockField(s);
    vars.neb = neb; vars.bh = bh; vars.rocks = rocks;
    vars.v0 = v.pos.clone(); vars.grip = c.pos.clone().addScaledVector(s.fwd, 1.15);
    s.onExit(() => { rig!.detach(); g.darkA = Math.min(g.darkA, 0.2); });
    const r = rig;
    rig.onIgnite = (i, pos) => {
      const col = STONE_COLORS[i];
      s.sfx.bell(300 * Math.pow(2, i / 5), 1.4); s.sfx.zap(2);
      s.vfx.beam(pos.clone().add(V(Math.cos(i * 1.05) * 6, 7, Math.sin(i * 1.05) * 6)), pos, 0.07, col, 0xffffff, 0.5, { style: 'light', grow: 0.05 });
      g.fx.light(pos, col, 14, 0.5, 9);
      s.vfx.particles({ at: pos, n: 70, speed: 4, life: 0.6, colors: [0xffffff, col], size: 0.1, drag: 2.5 });
      void r;
    };
    hush(s, 0x7a4cff, 0.55);
    s.sfx.gong(52); s.sfx.voidHum(2.4);
    s.pose(v, P.float);
    s.cam({
      pos: () => { const h = rig!.handWorld(V()), k = ease(clamp01(s.t / 1.3)), d = lerp(2.9, 1.9, k); return h.addScaledVector(s.right, d * 0.85).addScaledVector(s.fwd, -d * 0.45).add(V(0, -0.9 + k * 0.4, 0)); },
      look: () => rig!.handWorld(V()).add(V(0, 0.12, 0)), fov: 44, blend: 0.1,
    });
  }
  const bh = vars.bh as ReturnType<typeof createSingularity>, neb = vars.neb as ReturnType<typeof createNebula>, rocks = vars.rocks as RockField;
  const camQ = g.camera.quaternion;

  // ------------------------------------------------------------------------------------ continuous drivers
  rig.bolt = ramp(1.25, 1.7, t) * (1 - ramp(4.3, 4.5, t));
  rig.discharge = ramp(2.0, 3.4, t) * (t < T.crush ? 1 : t < T.boom ? 0.35 : 0);
  rig.stream = ramp(0.15, 1.0, t) * (1 - ramp(T.release, 4.4, t));
  rig.streamPull = ramp(2.4, 3.9, t);
  rig.overload = t < T.boom ? 0.7 * ramp(T.crush + 0.05, T.release, t) : 1.4 * (1 - ramp(T.boom, 5.4, t));
  rig.dim = 1 - ramp(5.3, 6.3, t);
  rig.update(t);

  neb.set(ramp(0.25, 1.6, t) * (1 - ramp(5.2, 6.3, t)));
  const darkWant = 0.58 * ramp(0.2, 1.2, t) * (1 - ramp(5.3, 6.3, t)) * (t >= T.boom && t < T.boom + 0.35 ? 0.15 : 1);
  g.darkA = Math.max(g.darkA, darkWant);
  g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.25 + 0.5 * ramp(1.2, 3.9, t) * (t < T.boom ? 1 : 0.4));

  // black hole: forms, breathes, is crushed, collapses
  const R = t < T.form ? 0 : t < T.crush ? lerp(0, 1.55, easeOut(ramp(T.form, T.form + 0.9, t))) * (1 + 0.04 * Math.sin(t * 9)) : t < T.release ? lerp(1.55, 0.55, ease(ramp(T.crush, T.release, t))) : lerp(0.55, 0, easeIn(ramp(T.release, T.release + 0.22, t)));
  bh.set(S, R, t < T.release + 0.22 ? 1 : 0);
  if (R > 0.1) {
    const str = 0.12 + 0.9 * ramp(T.form, T.crush, t) + 0.5 * ramp(T.crush, T.release, t);
    g.post.warpKey('thonos-bh', S, 2, 6.5, str);
    g.post.warpKey('thonos-swirl', S, 0, 9, 0.35 + 0.35 * ramp(T.form, T.crush, t));
  }
  const pull = ramp(1.5, 2.4, t) * (t < T.crush ? 1 : 1 + 2.5 * ramp(T.crush, T.release, t));
  rocks.update(t, dt, S, pull, T.boom, 5.7);

  // ------------------------------------------------------------------------------------ captive
  if (!s.finished) {
    const v0 = vars.v0 as THREE.Vector3, grip = vars.grip as THREE.Vector3;
    const p = V(); let y = 0;
    if (t < 0.55) { const u = ease(t / 0.55); p.lerpVectors(v0, grip, u); y = u * 1.3; }
    else if (t < 1.6) { p.copy(grip); y = 1.3 + 0.08 * Math.sin(t * 5); }
    else if (t < 2.6) { const u = ease(ramp(1.6, 2.6, t)); p.lerpVectors(grip, s.origin, u); y = lerp(1.3, 3.2, easeOut(ramp(1.6, 2.6, t))); }
    else if (t < T.crush) { p.copy(s.origin); y = 3.2 + 0.7 * ramp(2.6, T.crush, t) + 0.1 * Math.sin(t * 4); }
    else if (t < T.release) { const u = easeIn(ramp(T.crush, T.release, t)); p.copy(s.origin); y = lerp(3.9, BH_Y, u); p.x += Math.sin(t * 70) * 0.05 * (1 - u); }
    else { const u = easeIn(ramp(T.release + 0.05, T.boom, t)); p.copy(s.origin); y = lerp(BH_Y, 0, u); }
    s.place(v, p); v.pos.y = y; s.face(v, c.pos);
    s.pose(v, t >= T.release ? P.dive : P.float);
    v.m.rig.setTarget(t >= T.release ? P.dive : P.float);
  }

  // ------------------------------------------------------------------------------------ Thonos
  if (t < 1.25) s.pose(c, raise(0, 0));
  else if (t < T.crush) s.pose(c, raise(Math.sin(t * 55) * ramp(1.25, T.crush, t), 0.1 * ramp(2, T.crush, t)));
  else if (t < T.release) s.pose(c, clench);
  else if (t < T.boom) {
    const u = ramp(T.release, T.boom, t);
    s.place(c, s.origin.clone().addScaledVector(s.fwd, lerp(-2.4, -1.7, u))); c.pos.y = Math.sin(u * Math.PI) * 3.4 * (1 - u * 0.2); s.face(c, s.origin);
    s.pose(c, u < 0.55 ? leap : P.slam);
  } else if (t < 5.0) { s.pose(c, P.slam); }
  else if (t < 5.6) s.pose(c, P.land); else s.pose(c, P.stand);

  // ------------------------------------------------------------------------------------ beats
  s.at(0.45, () => createSigil(s, s.origin.clone(), 8.5, 3.7));
  s.at(0.7, () => { s.vfx.shock(c.pos.clone().setY(1), 5, 0x7a4cff, 1.2, { r0: 5 }); for (let k = 0; k < 3; k++) g.world.deform(c.pos.x, c.pos.z, 4 + k * 4, 0.5, 1.6, 'ring'); });
  s.every(0.9, 4.2, 0.45, () => s.shake(0.12));
  s.every(1.3, 3.4, 0.2, () => s.hit(0.03, { sfx: 'light', power: 0.4 }));
  s.at(1.25, () => { s.sfx.zap(5); s.sfx.riser(2.2, 60, 900, 'sawtooth', 0.1); s.vfx.particles({ at: rig!.handWorld(V()), n: 140, speed: 6, life: 0.8, colors: [0xffffff, 0xb45cff], size: 0.1, drag: 2 }); });
  s.every(1.3, 3.4, 0.5, i => s.sfx.drum(2, 0.18 - Math.min(0.1, i * 0.012), 70));

  s.at(T.form, () => {
    s.sfx.voidHum(2.2); s.sfx.rumble(2.0, 0.45);
    s.vfx.particles({ at: S, n: 520, spread: 'implode', radius: 12, life: 1.6, colors: [0xffffff, 0xb45cff], size: 0.1, stagger: 0.5, swirl: 2 });
    // The six stones hand the frame to the suspended body and singularity.
    s.cam({
      pos: () => { const u = ease(clamp01((s.t - 1.3) / 2.1)), r = lerp(7.5, 12.5, u), h = lerp(2.4, 4.8, u), yaw = Math.atan2(s.fwd.x, s.fwd.z) + lerp(2.55, 3.7, u); return V(s.origin.x + Math.sin(yaw) * r, h, s.origin.z + Math.cos(yaw) * r); },
      look: () => { const u = ease(clamp01((s.t - 1.3) / 2.1)); return V(s.origin.x, lerp(2.6, 5.0, u), s.origin.z); }, fov: 54, blend: 0.45,
    });
  });
  // first camera crane begins earlier than the singularity: close-up → orbit at 1.3
  s.at(1.3, () => { s.sfx.whoosh(0.6, 700, 0.35); });

  // spatial fractures
  const pane = (r: number, size: number, life: number) => {
    const a = Math.random() * Math.PI * 2, at = S.clone().add(V(Math.cos(a) * r, THREE.MathUtils.randFloat(-3, 1.5), Math.sin(a) * r));
    createFracture(s, at, S.clone().sub(at).normalize(), size, life, 0, Math.random() * 6);
  };
  const slice = () => {
    const ang = Math.random() * Math.PI, rt = V(1, 0, 0).applyQuaternion(camQ), up = V(0, 1, 0).applyQuaternion(camQ);
    const d = rt.multiplyScalar(Math.cos(ang)).add(up.multiplyScalar(Math.sin(ang))).normalize().multiplyScalar(8);
    g.post.cutLine(S.clone().add(d), S.clone().sub(d), 0.45, 0.04);
  };
  s.at(T.fracture, () => { s.sfx.crack(); pane(9.5, 12, 1.9); pane(10.5, 14, 1.9); pane(9, 11, 1.8); slice(); });
  s.at(2.55, () => { s.sfx.crack(); pane(6.5, 8, 1.3); slice(); });
  s.at(2.85, () => { s.sfx.crack(); slice(); g.post.punch(0.35, 0, S, g.camera); });
  s.at(3.15, () => { s.sfx.crack(); pane(7, 9, 1.0); slice(); });
  s.at(3.0, () => s.cam({
    pos: () => { const u = ease(clamp01((s.t - 3.0) / 0.7)), r = lerp(13, 9.5, u), yaw = Math.atan2(s.fwd.x, s.fwd.z) + lerp(3.6, 4.3, u); return V(s.origin.x + Math.sin(yaw) * r, lerp(0.8, 1.7, u), s.origin.z + Math.cos(yaw) * r); },
    look: () => S.clone().add(V(0, -1.6, 0)), fov: 58, blend: 0.5,
  }));

  // CLENCH
  s.at(T.crush, () => {
    s.hit(0.2, { sfx: 'heavy', power: 1.2 }); s.stop(0.07); s.flash(0.5); s.sfx.crack(); s.sfx.riser(0.5, 200, 2400, 'square', 0.08);
    for (let i = 0; i < 6; i++) s.vfx.beam(rig!.gemWorld(i, V()), S, 0.11, STONE_COLORS[i], 0xffffff, 0.75, { style: 'plasma', grow: 0.08 });
    g.post.punch(0.7, 0.5, S, g.camera); hush(s, 0x8a5cff, 0.5);
    for (let k = 0; k < 3; k++) g.world.deform(s.origin.x, s.origin.z, 3 + k * 4, 0.8 - k * 0.2, 1.4, 'dent');
    g.fx.light(S, 0xb45cff, 30, 0.8, 24);
  });
  s.at(T.crush + 0.02, () => s.cam({
    pos: () => rig!.handWorld(V()).addScaledVector(s.fwd, 3.6).addScaledVector(s.right, 3.0).add(V(0, 0.2, 0)),
    look: () => rig!.handWorld(V()).add(V(0, 0.5, 0)), fov: 46, blend: 0.15,
  }));

  // RELEASE · the leap
  s.at(T.release, () => {
    s.sfx.whoosh(0.4, 1500, 0.5); s.sfx.thunder(0.7); s.shake(0.8); s.stop(0.08);
    g.post.impactFrame(0.08, 0xffffff); hush(s, 0xd8c4ff, 0.4);
    s.vfx.particles({ at: S, n: 400, speed: 18, life: 0.7, colors: [0xffffff, 0xff8c1f], size: 0.12, drag: 3 });
    g.fx.light(S, 0xffffff, 36, 0.4, 30);
  });
  s.at(T.release + 0.02, () => s.cam({
    pos: () => { const yaw = Math.atan2(s.fwd.x, s.fwd.z) + 2.4; return V(s.origin.x + Math.sin(yaw) * 16, 4, s.origin.z + Math.cos(yaw) * 16); },
    look: () => s.origin.clone().setY(2.2), fov: 62, blend: 0.05,
  }));

  // DETONATION
  s.at(T.boom, () => {
    const o = s.origin, ge = o.clone().setY(0.1);
    s.flash(1); s.stop(0.16); s.shake(1.5); g.post.impactFrame(0.1, 0xffffff); g.post.punch(1.3, 0.9, o.clone().setY(1.5), g.camera);
    s.sfx.boom(2.6); s.sfx.thunder(1.8); s.sfx.crack(); s.sfx.gong(46);
    hush(s, 0xcdbdff, 0.3);
    for (let i = 0; i < 6; i++) {
      s.vfx.shock(ge, 24 + i * 6, STONE_COLORS[i], 1.2 + i * 0.16, { ground: true, delay: i * 0.07 });
      s.vfx.shock(o.clone().setY(1.5), 13 + i * 3, STONE_COLORS[i], 0.8 + i * 0.1, { delay: i * 0.05 });
      s.vfx.particles({ at: o.clone().setY(0.6), n: 260, speed: 22 + i * 3, life: 1.1, colors: [0xffffff, STONE_COLORS[i]], size: 0.14, drag: 1.4, spread: 'disc', gravity: 6 });
    }
    createWaveDisc(s, o.clone(), 60, 2.5); createWaveDisc(s, o.clone(), 44, 2.0, 0.15);
    createFracture(s, ge, 'ground', 28, 2.6, 0, 1); createFracture(s, ge, 'ground', 16, 2.2, 0.08, 3.3);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.6, at = o.clone().add(V(Math.cos(a) * 14, 5, Math.sin(a) * 14));
      createFracture(s, at, o.clone().setY(5).sub(at).normalize(), 10, 1.6, 0.1 + k * 0.05, k * 1.5);
    }
    s.vfx.crater(o, 10, 0x14102a);
    for (let k = 0; k < 4; k++) g.world.deform(o.x, o.z, 6 + k * 6, 0.9 - k * 0.15, 2, 'ring');
    g.post.shockAt(o.clone().setY(1.5), 1.1, 1.0, 1.1); g.post.shockAt(o.clone().setY(0.5), 0.8, 1.6, 1.8);
    g.fx.light(o.clone().setY(2), 0xffffff, 40, 0.9, 44);
    s.vfx.pillar(o.clone(), 2.4, 46, 0xffffff, 0xb45cff, 0.8, 'light');
    s.finish({ kb: 7, up: 3 });

  });
  s.every(4.4, 5.6, 0.45, i => { const a = Math.random() * 6.28, r = 3 + Math.random() * 16; g.fx.sparks(s.origin.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r)), 6, STONE_COLORS[i % 6], 8); });
  s.at(4.45, () => g.post.warpKey('thonos-wave', s.origin.clone().setY(1.5), 1, 14, 0.5, 0.9));
  if (t > 4.45 && t < 5.4) g.post.warpKey('thonos-wave', s.origin.clone().setY(1.5), 1, lerp(8, 20, ramp(4.45, 5.4, t)), 0.45 * (1 - ramp(4.45, 5.4, t)));

  s.at(4.5, () => s.cam({
    pos: () => { const u = ease(clamp01((s.t - 4.5) / 1.4)), r = lerp(16, 34, u), h = lerp(4.5, 15, u), yaw = Math.atan2(s.fwd.x, s.fwd.z) + lerp(2.4, 3.15, u); return V(s.origin.x + Math.sin(yaw) * r, h, s.origin.z + Math.cos(yaw) * r); },
    look: () => { const u = ease(clamp01((s.t - 4.5) / 1.4)); return V(s.origin.x, lerp(2, 4, u), s.origin.z); }, fov: 60, blend: 0.6,
  }));
  s.at(T.back, () => s.cam({
    pos: () => c.pos.clone().addScaledVector(s.fwd, -12.5).setY(6.5),
    look: () => c.pos.clone().addScaledVector(s.fwd, 4).setY(1.2), fov: 50, blend: 0.7,
  }));
}
