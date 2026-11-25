import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { MissileModel } from '../missileModel';
import { joint } from './blocking';
import { audio } from '../audio';
import { RallyStage, Confetti, Crowd, Bullet, RedButton, speechWave, RED, BLUE, WHITE, GOLD } from './rallyStage';
import { SkyAct, Nuke, DEVICE_FLIGHT } from './rallySky';

/**
 * LỆNH HÀNH PHÁP TỐI CAO — "Chiến Dịch Vận Động" (3v3 Ultimate, Missile President).
 * A three-act short film. All times are in scene seconds; slow motion only stretches wall-clock time.
 *   Act I   0.0 –  4.3  Campaign stage rises, close-up speech, accordion hands, confetti, crowd glow
 *   Act II  4.3 –  6.4  Bullet-time near-miss, the head-tilt dodge, the red button, whip-pan to the sky
 *   Act III 6.4 – 13.6  Bomber tears the cloud deck, gold Super Device, dome blast, mushroom cloud, wide shot
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const ease = (u: number) => u * u * (3 - 2 * u);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const lerp = THREE.MathUtils.lerp;

export const T_BULLET = 4.3, T_DROP = 7.9, T_BOOM = 9.3, RALLY_END = 13.6;

interface Rally {
  stage?: RallyStage; conf?: Confetti; crowd?: Crowd; bullet?: Bullet; button?: RedButton;
  sky?: SkyAct; nuke?: Nuke; center: THREE.Vector3;
}

const accordion = (t: number): Pose => {
  const w = Math.sin(t * 6.5) * 0.5 + 0.5, sw = Math.sin(t * 3.2), tw = Math.sin(t * 1.6);
  return merge(P.stand, torso(-0.06 + sw * 0.05, tw * 0.14), {
    armR: [-1.12 - w * 0.12, 0.38 - w * 0.2, -0.2 - w * 0.6], elbowR: [-1.55 + w * 0.3, 0, 0], handR: [0.2, 0, 0],
    armL: [-1.12 - w * 0.12, -0.38 + w * 0.2, 0.2 + w * 0.6], elbowL: [-1.55 + w * 0.3, 0, 0], handL: [0.2, 0, 0],
    head: [-0.2 + sw * 0.05, tw * 0.26, 0],
  });
};
const pointing = (t: number): Pose => merge(P.stand, torso(-0.14, 0.22), {
  armR: [-1.48 + Math.sin(t * 9) * 0.04, 0.14, -0.14], elbowR: [-0.06, 0, 0], handR: [0.1, 0, 0],
  armL: [-0.6, -0.2, 0.22], elbowL: [-1.0, 0, 0], head: [-0.22, -0.18, 0],
});
const serious = (): Pose => merge(P.stand, torso(0, 0), { armR: [-0.62, 0.22, -0.2], elbowR: [-0.95, 0, 0], armL: [-0.62, -0.22, 0.2], elbowL: [-0.95, 0, 0], head: [-0.08, 0, 0] });
/** bullet passes on the stage-right ear; chin stays up while the head slips away */
const dodge = (k: number): Pose => merge(serious(), {
  head: [-0.3 * k, 0.28 * k, 0.62 * k], neck: [0, 0, 0.2 * k], chest: [-0.16 * k, 0, 0.26 * k], spine: [-0.08 * k, 0, 0.12 * k],
  armR: [-0.62 - 0.5 * k, 0.22, -0.2 - 0.5 * k], armL: [-0.62 + 0.2 * k, -0.22, 0.2 + 0.4 * k],
});
const smirk = (): Pose => merge(serious(), { head: [-0.32, 0.08, 0.14], chest: [-0.1, 0, 0.04] });
const button = (press: number): Pose => merge(P.stand, torso(-0.08, 0.05), {
  armR: [-1.15, 0.34, -0.3], elbowR: [-1.62 - press * 0.18, 0, 0], handR: [0.5, 0, 0], armL: [0.05, -0.1, 0.25], elbowL: [-0.2, 0, 0], head: [-0.34, 0.1, 0.14],
});

export function rallyScript(s: ArtScene) {
  const { c, v } = s, g = s.g, fwd = s.fwd, right = s.right;
  const side = c === g.player ? 'p' : 'b';
  const j = c.m.rig.j;
  const head = () => joint(c, 'head').add(V(0, .16, 0));
  const hand = (out = V()) => j.handR.getWorldPosition(out);
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend = 0) => s.cam({ pos, look, fov, blend });

  // ---------------------------------------------------------------- setup (first frame)
  let R = s.vars.rally as Rally | undefined;
  if (!R) {
    const center = s.origin.clone().addScaledVector(fwd, -7.4).setY(0);
    const radius = center.length(), limit = g.world.limit - 3.5;
    if (radius > limit) center.multiplyScalar(limit / radius);
    R = s.vars.rally = { center };
    const hair = (c.m as MissileModel).hair;
    const rotation = hair.rotation.z, height = hair.position.y;
    s.onExit(() => { hair.rotation.z = rotation; hair.position.y = height; });
    if (!g.headless) {
      const stage = R.stage = new RallyStage(s, center);
      const target = center.clone().addScaledVector(fwd, 3.6);
      const ear = stage.world(0, 2.61, -.35);
      R.conf = new Confetti(s); R.crowd = new Crowd(s, center, stage.yaw);
      R.bullet = new Bullet(s, ear.clone().addScaledVector(fwd, 5.5).addScaledVector(right, .44), ear.clone().addScaledVector(fwd, -2.15).addScaledVector(right, .44));
      R.button = new RedButton(s, () => hand().add(V(0, .2, 0)));
      R.sky = new SkyAct(s, target, right, 6.2, T_DROP);
      R.nuke = new Nuke(s, target);
      stage.aim(V(0, 1.6, .4));
    }
    s.grade(0x14224a, 0.16);
    g.post.barsTarget = 1;
    s.pose(v, P.bound, true); s.face(v, c.pos);
  }
  const { stage, conf, crowd, bullet, button: btn, sky, nuke, center: S } = R;
  const t = s.t, T = S.clone().addScaledVector(fwd, 3.6);
  const world = (x: number, y: number, z: number) => S.clone().addScaledVector(fwd, z).addScaledVector(right, x).setY(y);
  const ear = () => world(0, 2.61, -.35);
  const mic = () => world(0, 2.05, .95);
  const stand = () => world(0, .5, -.35);

  // the speaker stays on the stage deck until the blast carries him away
  if (!s.finished) { s.place(c, stand(), v.pos); }
  else {
    const u = clamp01((t - T_BOOM) / 1.5), back = stand().addScaledVector(fwd, -9 * easeOut(u));
    c.pos.copy(back); const lim = g.world.limit - 1.5, r = Math.hypot(c.pos.x, c.pos.z); if (r > lim) { c.pos.x *= lim / r; c.pos.z *= lim / r; }
    c.pos.y = u < 1 ? 0.5 + 5.5 * Math.sin(Math.PI * u) * (1 - u * 0.4) : 0;
  }
  if (!s.finished) { s.pose(v, P.bound); s.face(v, c.pos); }
  sky?.update(t);
  if (t >= T_BULLET && t < T_BULLET + 0.7) bullet?.at((t - (T_BULLET + 0.02)) / 0.34);

  // ================================================================ ACT I — the stage
  s.at(0, () => {
    g.callout('HỒI I · SÂN KHẤU TRANH CỬ', 'Bục phát biểu trồi lên giữa chiến trường', 'skill', side);
    s.sfx.rumble(1.2, 0.35); audio.heroicChord(); s.sfx.crowd(2.2, 0.28);
    s.vfx.shock(S.clone().setY(0.2), 13, BLUE, 0.9, { ground: true }); s.vfx.shock(S.clone().setY(0.25), 9, RED, 1.1, { ground: true, delay: 0.15 });
    g.fx.dustPuff(S, 26, 0x9a8a70, 5); g.shake(0.4);
    s.vfx.particles({ at: S.clone().setY(0.4), n: 260, speed: 11, life: 1.3, colors: [0xffffff, 0xc8b898], size: 0.3, spread: 'disc', gravity: 1, drag: 1.4 });
    g.world.deform(S.x, S.z, 7.5, 0.25, 1.0, 'ring');
    g.fx.light(world(-4, 8, 0), BLUE, 22, 2.6, 24); g.fx.light(world(4, 8, 0), RED, 22, 2.6, 24);
  });
  s.at(0.55, () => { for (const sx of [-1, 1]) conf?.burst(world(sx * 4.4, 0.8, 3.0), V(-sx * 0.35, 1, 0.1), 90, 0.5, 16); s.sfx.boom(0.35); });
  s.at(0.9, () => { s.say('Thưa đồng bào, hôm nay là ngày vĩ đại nhất lịch sử!'); });
  s.at(1.0, () => { g.fx.light(head().addScaledVector(fwd, 1.8), 0xfff0d0, 16, 3.0, 10); s.sfx.drum(4, 0.16, 110); crowd?.cheer(1); s.vfx.glyph(s.origin.clone().setY(0.08), 7.5, GOLD, 'star', 2.8); s.vfx.shock(s.origin.clone().setY(0.1), 12, WHITE, 1.2, { ground: true }); });
  if (t >= 0 && t < 1.0) cam(() => S.clone().addScaledVector(fwd, 12 - 1.6 * (s.t / 1.0)).addScaledVector(right, 4.5).setY(0.9 + 0.8 * (s.t / 1.0)), () => S.clone().setY(2.7), 56, 0);
  s.at(1.0, () => cam(() => head().addScaledVector(fwd, 3.2 - 0.5 * clamp01((s.t - 1) / 1.5)).addScaledVector(right, 0.85).addScaledVector(V(0, 1, 0), -0.1), () => head().addScaledVector(V(0, 1, 0), -0.3), 38, 0));
  s.every(1.0, 3.4, 0.34, i => { speechWave(s, mic(), fwd.clone().setY(0.12), [RED, WHITE, BLUE][i % 3], 0.8, 6.5); stage?.beat(); if (i % 2 === 0) s.vfx.shock(s.origin.clone().setY(0.1), 5, [RED, WHITE, BLUE][i % 3], 0.5, { ground: true }); });
  if (t >= 1.0 && t < 2.5) s.pose(c, accordion(t));
  [1.6, 2.2, 2.8].forEach(ts => s.at(ts, () => s.hit(0.02, { sfx: 'light', power: 0.3 })));
  s.at(2.0, () => { for (const sx of [-1, 1]) conf?.burst(world(sx * 4.4, 0.8, 3.0), V(-sx * 0.25, 1, -0.1), 120, 0.55, 17); s.sfx.crowd(1.6, 0.3); s.say('Tên lửa của tôi? Đẹp nhất. Dài nhất. Chưa ai từng thấy!'); });
  s.every(2.0, 4.0, 0.22, () => conf?.rain(S.clone().addScaledVector(fwd, 3), 11, 13, 14));
  s.at(2.5, () => cam(() => head().addScaledVector(fwd, 2.3).addScaledVector(right, -2.3).addScaledVector(V(0, 1, 0), -0.35), () => head().addScaledVector(fwd, 0.8).addScaledVector(V(0, 1, 0), -0.35), 42, 0));
  if (t >= 2.5 && t < 3.7) s.pose(c, t < 2.9 ? accordion(t) : pointing(t));
  s.at(3.0, () => { s.say('Và tôi sẽ cho các bạn thấy... một điều rất, rất lớn.'); s.sfx.riser(0.8, 160, 900, 'square', 0.07); });

  // ================================================================ ACT II — the near miss
  s.at(3.7, () => {
    g.callout('HỒI II · KHOẢNH KHẮC LỊCH SỬ', 'Giữa bài diễn văn nghiêm túc nhất đời', 'skill', side);
    stage?.beam('solo'); crowd?.cheer(0); s.grade(0x0a1230, 0.3); s.sfx.silence(); g.fx.light(head().addScaledVector(fwd, 1.5), 0xfff0d0, 18, 4.5, 10);
    cam(() => head().addScaledVector(fwd, 2.4 - 0.4 * clamp01((s.t - 3.7) / 0.6)).addScaledVector(V(0, 1, 0), 0.0), () => head().addScaledVector(V(0, 1, 0), -0.03), 30, 0);
  });
  if (t >= 3.7 && t < T_BULLET - 0.02) s.pose(c, serious());
  s.at(T_BULLET - 0.02, () => { s.sfx.click(); });
  s.at(T_BULLET, () => {
    s.slow(0.2, 9); s.stop(0.1); bullet?.fire(); s.sfx.whiz(); g.post.punch(0.5);
    cam(() => ear().addScaledVector(right, 1.55).addScaledVector(fwd, 1.75).addScaledVector(V(0, 1, 0), -0.05), () => ear().addScaledVector(fwd, -0.05).addScaledVector(right, -0.1).addScaledVector(V(0, 1, 0), -0.08), 34, 0);
  });
  if (t >= T_BULLET && t < 4.95) {
    const k = ease(clamp01((t - 4.36) / 0.14)) * (1 - ease(clamp01((t - 4.72) / 0.55)));
    s.pose(c, dodge(k), true);
    const hair = (c.m as MissileModel).hair;
    hair.rotation.z = -.5 * k;
  }
  s.at(4.5, () => {
    // the slug grazes the ear: tear in the air, gold hair strands, a ring of pressure
    const e = ear().addScaledVector(right, 0.5);
    g.post.cutLine(e.clone().addScaledVector(fwd, 2.6), e.clone().addScaledVector(fwd, -1.2), 0.5, 0.05); g.post.shockAt(e, 1.0, 1.4, 0.7); g.post.punch(0.9);
    s.vfx.shock(e, 2.2, 0xcfe6ff, 0.5, {}); s.vfx.particles({ at: e.clone().setY(e.y + 0.1), n: 50, speed: 3.2, life: 1.4, colors: [0xffd050, 0xfff2a0], size: 0.07, spread: 'sphere', gravity: 0.6, drag: 1.2 });
    s.sfx.slash(1.4); g.fx.light(e, 0xcfe6ff, 10, 0.25, 6);
  });
  s.at(4.72, () => {
    const e = world(0.5, 2.55, -2.45); stage?.hole(0.5, 2.55);
    s.vfx.particles({ at: e, n: 70, speed: 7, life: 0.9, colors: [0xffffff, 0xffc060], size: 0.14, spread: 'cone', dir: fwd.clone().negate(), cone: 0.9, gravity: 8 });
    s.sfx.hit(0.7); g.fx.light(e, 0xffd080, 12, 0.2, 7);
  });
  s.at(4.95, () => {
    (c.m as MissileModel).hair.rotation.z = 0;
    s.slow(1, .35); s.say('Trượt rồi. Thật tội nghiệp cho tay súng đó.');
    cam(() => head().addScaledVector(fwd, 1.75).addScaledVector(right, -0.3).addScaledVector(V(0, 1, 0), -0.5), () => head().addScaledVector(V(0, 1, 0), 0.04), 34, 0.0);
  });
  if (t >= 4.95 && t < 5.4) s.pose(c, smirk());
  s.at(5.4, () => {
    s.say('Nhưng tôi có một nút bấm. Một nút rất đẹp.'); btn?.show(1); s.sfx.click(); s.sfx.bell(880, 1.4);
    s.vfx.shock(hand(), 1.4, 0xff2a1a, 0.5, {}); g.fx.light(hand(), 0xff2a1a, 9, 0.5, 6);
    cam(() => hand().addScaledVector(fwd, 1.25).addScaledVector(right, 0.42).addScaledVector(V(0, 1, 0), 0.2), () => hand().addScaledVector(V(0, 1, 0), 0.2), 28, 0);
  });
  if (t >= 5.4 && t < T_DROP - 1.5) s.pose(c, button(clamp01((t - 5.95) / 0.1) * (1 - clamp01((t - 6.1) / 0.2))));
  s.at(5.95, () => { btn?.push(1); s.sfx.click(); s.vfx.shock(hand(), 2.6, 0xff2a1a, 0.5, {}); g.post.punch(0.4); });
  s.at(6.1, () => { btn?.push(0); s.sfx.riser(0.5, 200, 2400, 'sawtooth', 0.09); });
  // whip-pan: the camera stays put and swings from the red key to the sky
  s.at(6.1, () => {
    g.callout('HỒI III · SIÊU THIẾT BỊ ĐẶC BIỆT', 'Một thứ gì đó rất lớn đang tới', 'skill', side);
    const p0 = hand().addScaledVector(fwd, 1.25).addScaledVector(right, 0.42).addScaledVector(V(0, 1, 0), 0.2), l0 = hand().addScaledVector(V(0, 1, 0), 0.2), t0 = s.t;
    cam(() => p0, () => l0.clone().lerp(T.clone().add(V(0, 70, 0)).addScaledVector(right, -30), ease(clamp01((s.t - t0) / 0.3))), 28, 0.0);
    g.post.punch(1.2); g.speedLines(1); s.sfx.whoosh(0.5, 3200, 0.5); s.shake(0.35);
  });

  // ================================================================ ACT III — the sky opens
  s.at(6.4, () => {
    btn?.show(0); stage?.beam('off'); s.grade(0x2a3350, 0.35); s.sfx.jet(3.4); s.sfx.thunder(0.8);
    cam(() => S.clone().addScaledVector(fwd, -10 + 2 * clamp01((s.t - 6.4) / 1.55)).addScaledVector(right, -5).setY(.7), () => sky?.planePos(s.t).add(V(0, -2.5, 0)) ?? T.clone().setY(26), 64);
  });
  s.at(T_DROP - 0.55, () => { s.sfx.click(); s.vfx.glyph(T.clone().setY(0.1), 6.5, 0xff2a1a, 'grid', 1.8); s.vfx.glyph(T.clone().setY(0.12), 4, 0xffffff, 'cut', 1.8); });
  s.at(T_DROP, () => {
    s.sfx.whistle(0.9); if (sky) s.vfx.ribbon(() => sky.bomb.position.clone(), 0xffd36a, .9, 1.1, { len: 30 }); g.post.punch(0.3);
    cam(() => T.clone().addScaledVector(right, 11).addScaledVector(fwd, 5).setY(5.2), () => sky?.bombPos(Math.min(s.t, T_DROP + DEVICE_FLIGHT)).add(V(0, .5, 0)) ?? T.clone().setY(.9), 50, 0.12);
  });
  s.at(T_DROP + DEVICE_FLIGHT - 0.28, () => {
    cam(() => T.clone().addScaledVector(right, 8.5).addScaledVector(fwd, 2.5).setY(0.8), () => T.clone().setY(1.5), 48, 0);
  });
  s.at(T_DROP + DEVICE_FLIGHT, () => {
    // the device plants itself in the stage — a dreadful, comical beat of silence
    sky?.update(t); stage?.beam('off'); s.sfx.silence(); s.hit(0.06, { sfx: 'heavy', power: 0.8 });
    g.fx.dustPuff(T, 20, 0x9a8a70, 3); g.fx.ring(T, 7, GOLD, 0.6); g.shake(0.7); s.stop(0.08); s.sfx.hit(1.4); g.fx.sparks(T.clone().setY(0.8), 40, 0xffd36a, 10, 0.05);
    g.world.deform(T.x, T.z, 3.5, 0.5, 1.2, 'dent'); g.post.shockAt(T.clone().setY(0.6), 0.8, 1.2, 0.5);
  });
  s.at(T_DROP + DEVICE_FLIGHT + 0.2, () => { s.sfx.click(); g.fx.light(T.clone().setY(1.2), 0xffd36a, 14, 0.2, 9); });
  s.at(T_DROP + DEVICE_FLIGHT + 0.4, () => { s.sfx.click(); g.fx.light(T.clone().setY(1.2), 0xff2a1a, 14, 0.2, 9); s.sfx.riser(0.35, 300, 3000, 'square', 0.1); });

  // ---------------------------------------------------------------- detonation
  s.at(T_BOOM, () => {
    sky?.hideBomb(); sky?.hidePlane(); stage?.blast(T, 1.15); conf?.blast(T); nuke?.detonate();
    // The arena impulse and damage clock must also run without the rendered stage.
    s.stop(.14); s.flash(.21); s.shake(1.15); g.post.impactFrame(.11, 0xffefd3);
    s.sfx.boom(2.15); s.sfx.thunder(1.2); s.sfx.rumble(2.8, .37);
    s.vfx.crater(T, 13, 0x100500); g.world.deform(T.x, T.z, 36, .5, 1.8, 'ring');
    g.world.tint(T.x, T.z, 22, 0x0b0604, .95, .075); g.world.blast(T, 34, 16);
    s.grade(0xffc880, 0.34); s.pose(c, P.airSpread, true); s.say('TUYỆT VỜI! Quá vĩ đại luôn!');
    s.finish({ kb: 16, up: 18, koEchoUntil: T_BOOM + .42 });
    cam(() => T.clone().addScaledVector(right, -30).addScaledVector(fwd, 24).setY(11), () => T.clone().setY(9), 58, 0);
  });
  if (t >= T_BOOM) {
    // after the first wide beat the lens climbs and orbits so the whole mushroom stays framed
    if (t > T_BOOM + 0.7) cam(() => {
      const k = ease(clamp01((s.t - T_BOOM) / 3.2)), a = 2.25 + (s.t - T_BOOM - 0.7) * 0.07, dist = lerp(33, 38, k);
      return T.clone().add(V(Math.sin(a) * dist, 0, Math.cos(a) * dist)).setY(lerp(22, 29, k));
    }, () => T.clone().setY(lerp(14, 21, ease(clamp01((s.t - T_BOOM) / 3.2)))), 72, 0.45);
  }
  s.at(T_BOOM + 1.5, () => s.pose(c, P.land));
  s.at(T_BOOM + 2.6, () => { s.pose(c, P.armsWide); s.sfx.crowd(1.6, 0.25); audio.heroicChord(); });
  s.at(T_BOOM + 0.5, () => { s.sfx.rumble(3, 0.4); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.2); });
  s.at(T_BOOM + 1.2, () => { g.post.shockAt(T.clone().setY(4), 0.8, 0.7, 1.6); g.shake(0.6); });
  s.at(T_BOOM + 2.2, () => { s.grade(0x403028, 0.22); });

  // ---------------------------------------------------------------- tidy-up: shrink everything before hand-back
  if (t > RALLY_END - 1.5) {
    const k = clamp01((RALLY_END - t) / 1.5);
    nuke?.fadeOut(k); stage?.fadeOut(k); conf?.fadeOut(k); crowd?.fadeOut(k);
  }
}
