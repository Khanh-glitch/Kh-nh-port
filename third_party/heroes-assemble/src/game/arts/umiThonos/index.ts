import * as THREE from 'three';
import type { Player } from '../../player';
import { merge, torso, L_STANCE, L_LUNGE, mirror } from '../../poses';
import type { Pose } from '../../rig';
import { audio } from '../../audio';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { V, lerp, ease, easeOut, hush } from '../kit';
import { InfinityRig, STONE_COLORS } from '../thonosFx';
import {
  Ash, Bag, Beams, Flood, MotherFlame, Meteors, MoonShard, Orb, ScreenFX, SEAT_Y, Spears, Stage, Swords, Throne,
  clamp01, hash, makeClocks, makeDial, seg, STONES, type Clocks, type Dial,
} from './props';

/**
 * LIÊN HỢP · NGAI VÀNG HƯ KHÔNG — Umi (`imu`) × Thonos (`bathien`)
 *
 *  I.   NGAI VÀNG HƯ KHÔNG & DẤU ẤN XÓA SỔ        0.0 – 7.0   the sky becomes a violet-black abyss, the arena an ancient map under black
 *                                                             water. Umi appears on the Empty Throne among floating golden swords, cuts a blood
 *                                                             "X" under the target; shadow spears erupt and weave a cage that locks the target.
 *  II.  PHÁP LUÂN THỜI GIAN & THIÊN THẠCH MOTHER FLAME  7.0 – 14.2   Thonos steps out of a portal, six Infinity Stones ignite, time slows. Emerald
 *                                                             mandalas and violet portals open; Mother Flame (orbital cannon rings) fuses with a
 *                                                             colossal broken Moon shard; hundreds of lasers and meteors compress space into a sphere.
 *  III. IM LẶNG TUYỆT ĐỐI & BÚNG TAY VÔ CỰC          14.2 – 20.4  total stillness and silence (bullet-time), macro on Umi's fist and the gauntlet,
 *                                                             "Tách!" — six-colour flash, the screen cracks and shatters, the sphere detonates into
 *                                                             an emerald/red/black flood and the target becomes tens of thousands of grains of ash.
 */
const DUR = 20.4;
const T_SNAP = 16.7, T_BOOM = 16.95, T_FREEZE = 14.2;

/* ------------------------------------------------------------------------------ poses */
const SIT_LEGS: Pose = { thighL: [-1.52, 0, 0.1], kneeL: [1.55, 0, 0], footL: [0.05, 0, 0], thighR: [-1.52, 0, -0.1], kneeR: [1.55, 0, 0], footR: [0.05, 0, 0], P: [0, -0.46, 0] };
const SIT_REST: Pose = { armR: [-0.55, 0.1, -0.45], elbowR: [-0.8, 0, 0], handR: [0.2, 0, 0], armL: [-0.55, -0.1, 0.45], elbowL: [-0.8, 0, 0], handL: [0.2, 0, 0] };
const SIT_IDLE = merge(torso(0, -0.05), SIT_LEGS, SIT_REST);
const SIT_CUT_A = merge(torso(0.5, 0.05), SIT_LEGS, SIT_REST, { armR: [-2.0, 0.55, -0.35], elbowR: [-0.45, 0, 0], handR: [0.5, 0, 0] });
const SIT_CUT_B = merge(torso(-0.55, 0.12), SIT_LEGS, SIT_REST, { armR: [-1.5, -0.95, -0.15], elbowR: [-0.25, 0, 0], handR: [0.2, 0, 0] });
const SIT_LOCK = merge(torso(0, 0.1), SIT_LEGS, SIT_REST, { armR: [-1.75, -0.1, -0.2], elbowR: [-1.35, 0, 0], handR: [0.1, 0, 0] });
const SIT_FIST = merge(torso(0, 0.04), SIT_LEGS, SIT_REST, { armR: [-1.0, 0.25, -0.55], elbowR: [-2.05, 0, 0], handR: [0.4, 0, 0] });
const WALK_A = merge(torso(0.1, 0.08), L_LUNGE, { armR: [0.5, 0, -0.1], armL: [-0.5, 0, 0.1], elbowL: [-0.3, 0, 0] });
const WALK_B = mirror(WALK_A);
const THO_STAND = merge(torso(0, 0.02), L_STANCE, { armR: [0.15, 0, -0.2], armL: [0.15, 0, 0.2] });
const THO_RAISE = merge(torso(0.2, -0.12), L_STANCE, { armR: [-0.4, 0.2, -0.45], elbowR: [-0.7, 0, 0], armL: [-2.7, -0.1, 0.25], elbowL: [-0.4, 0, 0], handL: [1.3, 0, 0] });
const THO_READY = merge(torso(0.2, 0.0), L_STANCE, { armR: [-0.4, 0.2, -0.45], elbowR: [-0.7, 0, 0], armL: [-1.85, -0.25, 0.2], elbowL: [-1.5, 0, 0], handL: [0.7, 0, 0] });
const THO_SNAP = merge(torso(0.25, -0.2), L_STANCE, { armR: [-0.4, 0.2, -0.45], elbowR: [-0.7, 0, 0], armL: [-2.05, -0.4, 0.3], elbowL: [-0.5, 0, 0], handL: [0.4, 0, 0] });

/* ------------------------------------------------------------------------------ helpers */
const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: string[]) => cast(s).find(p => ids.includes(p.char));
const rateWorld = (t: number) => t < 8.5 ? 1 : t < 9.2 ? lerp(1, 0.12, ease(seg(t, 8.5, 9.2))) : t < T_FREEZE ? 0.12 : t < T_SNAP ? 0 : 1;
const rateAction = (t: number) => t >= T_FREEZE && t < T_SNAP ? 0 : 1;
const duck = (on: boolean) => {
  const a = audio as unknown as { master?: GainNode; ctx?: AudioContext; muted?: boolean };
  if (!a.master || !a.ctx) return;
  const now = a.ctx.currentTime; a.master.gain.cancelScheduledValues(now);
  a.master.gain.setTargetAtTime(on ? 0 : (a.muted ? 0 : 0.7), now, on ? 0.012 : 0.004);
};

interface St {
  bag: Bag; clk: Clocks; stage: Stage; throne: Throne; swords: Swords; spears: Spears; beams: Beams; meteors: Meteors; mf: MotherFlame; moon: MoonShard;
  orb: Orb; flood: Flood; ash: Ash; screen: ScreenFX; time: Dial[]; portals: Dial[]; mfPortal: Dial; moonPortal: Dial; rig: InfinityRig | null; fist: THREE.Mesh; fistMat: THREE.MeshBasicMaterial;
  umi: Player; tho: Player; O: THREE.Vector3; ax: THREE.Vector3; per: THREE.Vector3; fr: THREE.Vector3; thP: THREE.Vector3; seat: THREE.Vector3; tgt: THREE.Vector3;
  mfPos: THREE.Vector3; moonFrom: THREE.Vector3; aGaunt: number; rig0: number; boom: boolean; thoGone: boolean; side: 'p' | 'b'; shock: number; lastW: number;
}

function frame(s: ArtScene, st: St) {
  const t = s.t, dt = s.dt, g = s.g, post = g.post;
  const wr = rateWorld(t), ar = rateAction(t);
  st.clk.world.value += dt * wr; st.clk.action.value += dt * ar;
  const w = st.clk.world.value, a = st.clk.action.value;
  const { stage, throne, O, tgt } = st;
  const open = ease(seg(t, 0, 1.1)), close = 1 - ease(seg(t, 19.5, 20.3));

  // ---- realm: sky, water, ancient map, blood X
  const su = stage.sky.uniforms, fu = stage.u;
  su.uK.value = fu.uK.value = open * close; fu.uMap.value = ease(seg(t, 0.2, 2.8)); su.uSeal.value = ease(seg(t, 1.0, 3.2));
  const xk = ease(seg(t, 3.15, 3.6)) * (1 - ease(seg(t, T_BOOM, 17.7)));
  (fu.uX.value as THREE.Vector2).set(seg(t, 3.15, 3.58), seg(t, 3.72, 4.15)); fu.uXK.value = xk * (1 + 0.25 * Math.sin(w * 6));
  const tint = ease(seg(t, 8.6, 9.3)) * (1 - ease(seg(t, T_SNAP, 17.1)));
  su.uTint.value = fu.uTint.value = tint;
  const heat = ease(seg(t, 10.2, 12.2)) * (1 - ease(seg(t, T_BOOM, 17.6)));
  su.uHeat.value = fu.uHeat.value = heat;
  fu.uPinch.value = t < T_BOOM ? 0.38 * ease(seg(t, 12.3, 14.1)) : 0;
  const fl = seg(t, T_BOOM, 18.4) * (1 - seg(t, 19.0, 20.2)); su.uFlood.value = fu.uFlood.value = fl;
  const wv = easeOut(seg(t, T_BOOM, 19.3)) * 78; (fu.uWave.value as THREE.Vector3).set(wv, 3.4, t >= T_BOOM ? 1 - seg(t, 18.4, 19.7) : 0); fu.uWaveFade.value = t >= T_BOOM ? 1 - seg(t, 18.6, 20.1) : 0;
  stage.hideArena(t >= 0.65 && t < 20.25); stage.tick(dt * wr);
  g.darkA = Math.max(g.darkA, 0.3 * open * close);

  // ---- throne & swords
  throne.tick(dt * wr, 0.75 + 0.25 * Math.sin(w * 2.2) + (t > 3.1 && t < 4.3 ? 0.6 : 0) + (t > T_FREEZE - 0.5 && t < T_SNAP ? 0.5 : 0));
  st.swords.aim = ease(seg(t, 3.0, 4.0)); st.swords.strike = ease(seg(t, 12.6, 14.1));
  st.swords.scale = ease(seg(t, 0.15, 1.05)) * (1 - ease(seg(t, T_BOOM, T_BOOM + 0.25)));
  st.swords.tick(dt * wr, w);

  // ---- Umi: unseen until she appears on the empty throne, then fixed to the seat
  const umi = st.umi;
  if (t >= 1.3 && !st.thoGone) { umi.pos.copy(st.seat).setY(SEAT_Y - 0.52); umi.root.rotation.y = umi.yaw; }
  // fist glow & clench
  const clench = ease(seg(t, 15.2, 15.7));
  st.fist.visible = clench > 0.01 || (t > 6.4 && t < 7.0);
  st.fistMat.color.setRGB(2.6 * (clench + 0.4), 0.1, 0.16); st.fist.scale.setScalar(0.55 + 0.6 * clench + 0.1 * Math.sin(t * 40) * clench);
  const handR = (umi.rig.j as unknown as Record<string, THREE.Object3D>).handR; handR.scale.setScalar(1 - 0.16 * clench);

  // ---- shadow spears, cage squeeze
  const lock = seg(t, 6.4, 6.9);
  st.spears.tick(t - 4.1, ease(seg(t, 5.3, 6.5)), ease(seg(t, 12.4, 14.1)), 0.8 + 0.5 * Math.sin(w * 4) + 1.2 * Math.max(0, 1 - Math.abs(t - 6.5) * 3) * lock, w, 1 - ease(seg(t, T_BOOM, T_BOOM + 0.2)));

  // ---- victim hangs in the cage; lifts slightly while space is compressed
  if (t > 3.1 && t < T_BOOM && s.v.alive) s.v.pos.y = 0.25 + Math.sin(w * 2.1) * 0.08 + 1.1 * ease(seg(t, 12.6, 14.1));

  // ---- Thonos' stride out of the portal
  const tho = st.tho;
  if (t >= 7.35 && !st.thoGone) {
    const p0 = st.thP.clone().addScaledVector(st.ax, -1.7), u = ease(seg(t, 7.35, 8.3));
    tho.pos.copy(p0).lerp(st.thP, u); tho.pos.y = 0; tho.root.rotation.y = tho.yaw;
    if (t < 8.3) s.animate(tho, [[0, WALK_A], [0.5, WALK_B], [1, WALK_A]], ((t - 7.35) * 1.55) % 1, false);
  }

  // ---- Infinity Gauntlet rig
  if (st.rig) {
    const r = st.rig, ra = a - st.rig0;
    r.bolt = ease(seg(t, 8.6, 9.5)) * (t < T_BOOM ? 1 : 0.4); r.stream = ease(seg(t, 8.7, 9.7)) * (t < T_BOOM ? 1 : 0); r.streamPull = ease(seg(t, 11, 14));
    r.discharge = t > 9.3 && t < 9.9 ? 1 : (t > T_SNAP - 0.8 && t < T_SNAP ? 0.6 : 0);
    r.overload = t >= T_SNAP ? Math.max(0, 1.4 - (t - T_SNAP) * 3) : ease(seg(t, T_SNAP - 0.9, T_SNAP)) * 0.35;
    r.update(ra);
  }

  // ---- mandalas, portals (Time stone, Space stone)
  st.time.forEach((d, i) => {
    const k = ease(seg(t, 9.4 + i * 0.17, 10.0 + i * 0.17)) * (t >= T_BOOM ? 1 - ease(seg(t, T_BOOM, T_BOOM + 0.2)) : 1);
    d.set(k, [13, 17.5, 22][i] * (1 - 0.34 * ease(seg(t, 12.4, 14.1)))); d.mesh.position.set(O.x, [13.5, 16.2, 19][i] - 2.5 * ease(seg(t, 12.4, 14.1)), O.z);
  });
  st.portals.forEach((d, i) => {
    const k = ease(seg(t, 9.8 + i * 0.16, 10.4 + i * 0.16)) * (1 - ease(seg(t, 12.6 + i * 0.1, 13.1 + i * 0.1)));
    d.set(k, 7.2);
  });
  st.mfPortal.set(ease(seg(t, 9.9, 10.5)) * (1 - ease(seg(t, 11.5, 12.0))), 15);
  st.moonPortal.set(ease(seg(t, 10.0, 10.6)) * (1 - ease(seg(t, 11.7, 12.2))), 17);
  for (const d of [...st.time, ...st.portals, st.mfPortal, st.moonPortal]) d.mat.uniforms.uT.value = st.clk.action.value;

  // ---- Mother Flame core + broken Moon shard, fusion, descent
  const mfK = ease(seg(t, 10.2, 10.9)) * (1 - seg(t, T_BOOM, T_BOOM + 0.15));
  const fuse = ease(seg(t, 11.0, 11.78)), settle = ease(seg(t, 12.3, 14.1));
  st.mfPos.set(O.x, lerp(27, 21, ease(seg(t, 10.2, 11.2))) - 6.5 * settle, O.z);
  const grow = lerp(1, 1.78, ease(seg(t, 11.7, 12.3)));
  st.mf.group.position.copy(st.mfPos);
  const mfHeat = (0.7 + 0.5 * ease(seg(t, 11.7, 12.5))) * (0.9 + 0.1 * Math.sin(a * 9));
  st.mf.tick(dt * ar, mfK, mfHeat, 1.4 + 2.2 * ease(seg(t, 11.7, 14.1)), grow);
  st.mf.setTip(0.6 + 0.4 * Math.sin(a * 30));
  const mk = ease(seg(t, 10.3, 10.9)) * (1 - seg(t, T_BOOM, T_BOOM + 0.15));
  st.moon.group.position.copy(st.moonFrom).lerp(st.mfPos, Math.pow(ease(seg(t, 10.6, 11.78)), 1.7));
  st.moon.tick(mk, lerp(0.35, 1, ease(seg(t, 11.5, 12.6))), 0.6 + 0.6 * fuse);
  st.mf.hideCore(false);

  // ---- lasers, meteors, compression orb
  st.beams.tick(a); st.meteors.tick(a);
  const orbSize = lerp(9.5, 2.7, ease(seg(t, 12.4, 14.15)));
  st.orb.group.position.copy(tgt).setY(1.3 + 1.1 * ease(seg(t, 12.6, 14.1)));
  st.orb.tick(dt * ar, t < T_BOOM ? orbSize : 0, ease(seg(t, 13.4, 14.15)), ease(seg(t, 12.2, 12.9)));
  if (t > 12.4 && t < T_BOOM) {
    const pk = ease(seg(t, 12.4, 14.15)), c = tgt.clone().setY(1.5);
    post.warpKey('ut-pinch', c, 2, 14, 0.15 + 0.6 * pk); post.setSingularity(c, 1.5 + pk, 0.55 * ease(seg(t, 13.2, 14.15)));
  } else if (t < T_BOOM) post.setSingularity(null);

  // ---- finale: cracks, rainbow, shatter, flood, ash
  const white = t >= T_SNAP ? Math.max(0, 1 - (t - T_SNAP) * 7) * 1.3 : 0;
  const rain = t >= T_SNAP && t < 17.6 ? (1 - ease(seg(t, T_SNAP + 0.02, 17.6))) : 0;
  const crack = t >= T_SNAP + 0.01 && t < 17.12 ? seg(t, T_SNAP + 0.01, T_BOOM) : 0;
  st.screen.set(rain, crack, white, t * 0.9, st.tgt.clone().setY(1.5));
  post.setShatter(t >= T_BOOM ? seg(t, T_BOOM, 18.2) : 0, tgt.clone().setY(1.4));
  post.setMono(t >= T_SNAP && t < T_SNAP + 0.07 ? 1 : 0, 1);
  const fr = easeOut(seg(t, T_BOOM, 19.1));
  st.flood.group.position.copy(tgt).setY(1.3);
  st.flood.tick(t >= T_BOOM ? fr * 54 : 0, t >= T_BOOM ? (1 - ease(seg(t, 18.0, 19.7))) * 0.9 : 0, t >= T_BOOM ? (1 - ease(seg(t, 17.5, 19.0))) : 0, t >= T_BOOM ? (1 - ease(seg(t, T_BOOM, 17.7))) : 0);
  st.ash.tick(t >= T_BOOM ? t - 17.0 : -1, 1 - ease(seg(t, 19.85, 20.35)), 900);
  if (t >= T_BOOM && s.v.alive) s.v.setVisible(false);
  void clamp01; void hash;
}

/** One combat score for the worker and renderer; the realm below is visual only. */
function umiCombat(s: ArtScene) {
  s.at(3.2, () => s.hit(.02, { sfx: 'light', power: .4 }));
  s.at(3.6, () => s.hit(.02, { sfx: 'light', power: .5 }));
  s.every(4.3, 5.9, .16, () => s.hit(.0035, { sfx: 'light', power: .25, stop: .006 }));
  s.at(6.3, () => s.hit(.05, { sfx: 'heavy', power: .6 }));
  s.at(11.78, () => { s.stop(.12); s.hit(.04, { sfx: 'heavy', power: .7 }); });
  s.every(12.1, 14.15, .018, i => { if (i % 4 === 0) s.hit(.0092, { sfx: 'light', power: .25, stop: .008 }); });
  s.at(13.9, () => s.hit(.04, { sfx: 'heavy', power: .7 }));
  s.at(T_SNAP, () => s.slow(.18, .32));
  s.at(T_BOOM, () => { s.stop(.1); s.hit(.45, { sfx: 'huge', power: 1.2, stop: .1, flash: 0 }); s.slow(.35, .7); });
  s.at(19.9, () => s.finish({ kb: 5, up: 4, koEchoUntil: DUR }));
}

export const umiThonos: TeamArtDef = {
  id: 'umithonos', name: 'NGAI VÀNG HƯ KHÔNG · UMI × THONOS', vi: 'Hai đấng tối cao xóa sổ thực tại — Dấu Ấn X, Pháp Luân Thời Gian, Mother Flame, Cú Búng Tay Vô Cực',
  style: 'space',
  desc: 'Umi + Thonos: Ngai Vàng Trống và Dấu Ấn Chữ X đỏ huyết trên bản đồ cổ dưới nước đen → Pháp Luân Thời Gian, Mother Flame hợp nhất Mảnh Vỡ Mặt Trăng nén không gian → im lặng tuyệt đối và Cú Búng Tay Vô Cực.',
  members: [['imu'], ['bathien']],
  trigger: { kind: 'field', range: 14, radius: 13, time: 0.8 }, dmg: 190, dur: DUR, koEcho: 0.5, col: [0xff1a2a, 0xffc84a, 0x05000a], authoredFinish: true,
  motif: { notes: [0, 3, 7, 10, 14, 19], base: 98, type: 'sawtooth' },
  script(s) {
    const g = s.g, t = s.t;
    umiCombat(s);
    if (g.headless) return;
    const umi = who(s, ['imu']) ?? s.c, tho = who(s, ['bathien']) ?? s.c;
    const side: 'p' | 'b' = s.c === g.player ? 'p' : 'b';
    let st = s.vars.st as St | undefined;

    // =============================================================== I · NGAI VÀNG HƯ KHÔNG
    s.at(0, () => {
      const O = s.origin.clone(), full = s.full;
      // the throne rises on the arena-centre side of the target so cameras stay inside the bowl
      const ax = V(-O.x, 0, -O.z); if (ax.length() < 4) ax.copy(s.right); ax.normalize();
      const per = V(-ax.z, 0, ax.x), fr = ax.clone().negate();
      const throneP = O.clone().addScaledVector(ax, 20).setY(0), thP = O.clone().addScaledVector(ax, -13).setY(0);
      const clk = makeClocks(), bag = new Bag(g);
      const stage = new Stage(bag, clk, O, throneP), throne = new Throne(bag, throneP, O, !full);
      const tgt = O.clone().setY(1.3);
      const swords = new Swords(bag, throne, tgt, full ? 40 : 24), spears = new Spears(bag, O, full ? 48 : 28);
      const beams = new Beams(bag, full ? 130 : 70), meteors = new Meteors(bag, full ? 90 : 40);
      const mf = new MotherFlame(bag, clk.action, g.camera, !full), moon = new MoonShard(bag, clk.action), orb = new Orb(bag, clk.action);
      const flood = new Flood(bag, clk.action, g.camera), screen = new ScreenFX(bag, g);
      const wind = per.clone().multiplyScalar(5.5).addScaledVector(ax, 1.5).setY(0.6);
      const ash = new Ash(bag, full ? 14000 : 4500, O, tgt, wind);
      const time = [0, 1, 2].map(i => makeDial(bag, clk.action, 'mandala', 0x38f08c, 0xd8ffe8, 3 + i * 5));
      for (const d of time) { d.mesh.rotation.x = -Math.PI / 2; }
      const ang = [0.6, 0.6 + Math.PI / 2, 0.6 + Math.PI, 0.6 + Math.PI * 1.5];
      const portals = ang.map((a, i) => { const d = makeDial(bag, clk.action, 'portal', 0xb060ff, 0xffffff, 5 + i * 7); d.mesh.position.set(O.x + Math.cos(a) * 15, 18 + (i % 2) * 4, O.z + Math.sin(a) * 15); d.mesh.lookAt(O.x, 10, O.z); return d; });
      const mfPortal = makeDial(bag, clk.action, 'portal', 0xffa040, 0xffffff, 31); mfPortal.mesh.position.set(O.x, 28, O.z); mfPortal.mesh.rotation.x = -Math.PI / 2;
      const moonFrom = O.clone().addScaledVector(per, 23).setY(25);
      const moonPortal = makeDial(bag, clk.action, 'portal', 0xff5030, 0xffffff, 41); moonPortal.mesh.position.copy(moonFrom); moonPortal.mesh.lookAt(O.x, 20, O.z);
      const fistMat = bag.mat(new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const fist = bag.mesh(new THREE.SphereGeometry(0.22, 8, 6), fistMat, (umi.rig.j as unknown as Record<string, THREE.Object3D>).handR); fist.visible = false;
      const seat = throne.toWorld(0, SEAT_Y, 0.15);
      const S: St = {
        bag, clk, stage, throne, swords, spears, beams, meteors, mf, moon, orb, flood, ash, screen, time, portals, mfPortal, moonPortal, rig: null, fist, fistMat,
        umi, tho, O, ax, per, fr, thP, seat, tgt, mfPos: V(O.x, 27, O.z), moonFrom, aGaunt: 0, rig0: 0, boom: false, thoGone: false, side, shock: 0, lastW: 0,
      };
      st = s.vars.st = S;
      const hands = [umi, tho].map(p => (p.rig.j as unknown as Record<string, THREE.Object3D>).handR);
      s.onExit(() => {
        duck(false); S.rig?.detach(); fist.removeFromParent(); hands[0].scale.setScalar(1); hands[1].scale.setScalar(1);
        stage.dispose(); bag.dispose();
        g.post.clearLienHop(); g.post.setSingularity(null); g.post.setShatter(0); g.post.setMono(0); g.post.setGrade(0xffffff, 0); g.darkA = 0;
      });
      // first-frame layout
      swords.scale = 0; swords.tick(0, 0); spears.tick(-9, 0, 0, 1, 0);
      s.show(umi, false, false); if (tho !== umi) s.show(tho, false, false); else s.show(tho, false, false);
      umi.yaw = Math.atan2(O.x - seat.x, O.z - seat.z); tho.yaw = Math.atan2(O.x - thP.x, O.z - thP.z);
      s.pose(s.v, P.bound, true);
      hush(s, 0x7a40c0, 0.32); g.darkA = 0.3; g.post.barsTarget = 1;
      g.callout('NGAI VÀNG HƯ KHÔNG', 'Umi — thực tại chìm xuống đáy vực thẳm', 'ult', side);
      s.sfx.voidHum(4); s.sfx.riser(1.3, 60, 520, 'sine', 0.14); s.sfx.gong(49);
      s.vfx.shock(O.clone().setY(0.1), 56, 0xc080ff, 1.6, { ground: true });
      s.cam({ pos: () => O.clone().addScaledVector(ax, 3.5 + 2.0 * seg(s.t, 0, 1.3)).addScaledVector(per, 3).setY(0.7 + 0.8 * seg(s.t, 0, 1.3)),
        look: () => seat.clone().add(V(0, 5 + 3 * seg(s.t, 0, 1.3), 0)), fov: 54, blend: 0 });
    });
    if (!st) return;
    const S = st;
    frame(s, S);
    const { O, ax, per, fr, seat, thP, tgt, stage } = S;
    const hot = (n: number) => g.fx.sparks(tgt.clone(), n, 0xffd0a0, 10);

    // Umi materialises: the throne was empty
    s.at(1.3, () => {
      umi.pos.copy(seat).setY(SEAT_Y - 0.52); s.show(umi, true, false); s.pose(umi, SIT_IDLE, true);
      s.flash(0.6); s.sfx.shimmer(1.6, 1800); s.sfx.bell(392, 2.4); s.sfx.chord([0, 7, 12, 15], 196, 2.4, 'sine', 0.06);
      s.vfx.shock(seat.clone().setY(SEAT_Y), 9, 0xffc84a, 0.9, { r0: 1 }); stage.ripple(O.x, O.z, 0.7);
      s.vfx.particles({ at: seat.clone().setY(SEAT_Y + 1.6), n: 160, spread: 'sphere', speed: 7, life: 1.2, colors: [0xffe28a, 0xff3040], size: 0.14, drag: 2.2 });
      g.say2(umi, 'Ngai vàng này vẫn trống. Và sẽ luôn trống.');
      s.cam({ pos: () => seat.clone().addScaledVector(fr, 11 - 2.0 * seg(s.t, 1.3, 3.1)).addScaledVector(per, 3.6).setY(SEAT_Y + 0.9), look: () => seat.clone().setY(SEAT_Y + 2.3), fov: 32, blend: 0.12 });
    });
    // the cut: two strokes of the blood X
    s.at(3.1, () => {
      s.pose(umi, SIT_CUT_A); g.callout('DẤU ẤN XÓA SỔ LỊCH SỬ', 'Một nét cắt — chữ X đỏ huyết khắc xuống mặt nước', 'ult', side);
      s.sfx.riser(0.5, 400, 3200, 'sawtooth', 0.1);
      s.cam({ pos: () => seat.clone().addScaledVector(per, 4.2).addScaledVector(fr, 1.5).setY(SEAT_Y + 3.6), look: () => O.clone().setY(0.4), fov: 34, blend: 0.1 });
    });
    s.at(3.2, () => { s.pose(umi, SIT_CUT_B); s.sfx.slash(0.8); s.sfx.crack(); s.vfx.crescent(seat.clone().setY(SEAT_Y + 2.2), Math.atan2(fr.x, fr.z), 0.6, 4.2, 0xfff0c0, 0xff2030, 0.3, { width: 0.16, arc: 1.8, pitch: 0.6 }); s.shake(0.5); stage.ripple(O.x, O.z, 1.2);  });
    s.at(3.6, () => { s.pose(umi, SIT_CUT_A); s.sfx.slash(1.1); s.sfx.boom(0.8); s.vfx.crescent(seat.clone().setY(SEAT_Y + 2.2), Math.atan2(fr.x, fr.z) + 1.5, -0.5, 4.2, 0xfff0c0, 0xff2030, 0.3, { width: 0.16, arc: 1.8, pitch: -0.5 }); s.shake(0.6); stage.ripple(O.x, O.z, 1.6);  });
    s.at(3.72, () => {
      s.flash(0.5); s.sfx.thunder(1.2);
      for (const [dx, dz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) s.vfx.pillar(O.clone().add(V(dx * 6.1, 0, dz * 6.1)), 0.32, 14, 0xff3040, 0x300008, 1.4, 'light');
      s.vfx.shock(O.clone().setY(0.1), 14, 0xff2030, 1.0, { ground: true });
      s.cam({ pos: () => O.clone().add(V(per.x * 0.2, 21, per.z * 0.2)), look: () => O.clone().setY(0), fov: 44, roll: 0.08, blend: 0.1 });
    });
    // shadow spears: erupt, lean, weave into the cage
    s.at(4.1, () => {
      g.callout('LỒNG GIÁO BÓNG ĐÊM', 'Hàng chục mũi giáo hình học trồi lên đan thành nhà tù', 'ult', side);
      s.sfx.rumble(2.0, 0.5); s.sfx.drum(5, 0.12, 60);
      s.orbit(() => O.clone().setY(3.6), 14, 1.1, 0.2, 0.3, 56, 0.15);
    });
    S.spears.onBreach = (p, i) => {
      stage.ripple(p.x, p.z, 0.8);
      if (i % 3 === 0) { g.fx.sparks(p.clone().setY(0.3), 4, 0xff3040, 5); s.sfx.stone(); }
    };
    s.every(4.3, 5.9, 0.16, i => {  if (i % 2 === 0) g.post.shockAt(tgt.clone(), 0.35, 1, 0.4); });
    s.at(5.55, () => s.cam({ pos: () => O.clone().addScaledVector(per, 38).setY(13.5), look: () => O.clone().addScaledVector(ax, 8).setY(8), fov: 52, blend: 0.3 }));
    s.at(6.3, () => {
      s.pose(umi, SIT_LOCK); g.say2(umi, 'Khóa.'); s.flash(0.4); s.sfx.boom(1.0); s.sfx.gong(62);
       g.post.shockAt(tgt.clone(), 0.9, 1.1, 0.6); s.vfx.shock(O.clone().setY(0.1), 24, 0xff2030, 0.9, { ground: true });
      g.callout('KHÓA ĐỊCH', 'Lồng giáo siết chặt — tâm chữ X', 'ult', side);
      s.cam({ pos: () => seat.clone().addScaledVector(fr, 4.6).addScaledVector(per, 0.8).setY(SEAT_Y + 2.0), look: () => seat.clone().setY(SEAT_Y + 2.1), fov: 26, blend: 0.08 });
    });
    s.at(6.55, () => s.pose(umi, SIT_FIST));

    // =============================================================== II · PHÁP LUÂN THỜI GIAN & MOTHER FLAME
    s.at(6.95, () => {
      const pp = thP.clone().addScaledVector(ax, -1.7);
      s.vfx.glyph(pp.clone().setY(0.1), 5, 0xb060ff, 'star', 2.4, { spin: 0.8 });
      s.vfx.particles({ at: pp.clone().setY(1.7), n: 140, spread: 'implode', radius: 3.4, life: 0.9, colors: [0xe0c8ff, 0xb060ff], size: 0.12 });
      s.sfx.riser(1.0, 90, 800, 'sawtooth', 0.12); s.sfx.voidHum(1.6); g.callout('CỔNG KHÔNG GIAN', 'Thonos bước ra giữa khoảng không', 'ult', side);
      s.cam({ pos: () => O.clone().addScaledVector(ax, -7.6).addScaledVector(per, 2.2).setY(0.9), look: () => thP.clone().setY(1.6 + 0.6 * seg(s.t, 7.4, 8.3)), fov: 38, blend: 0.05 });
    });
    s.at(7.35, () => {
      s.show(tho, true, false); s.pose(tho, WALK_A, true); s.sfx.step(2); s.shake(0.3);
      const p0 = thP.clone().addScaledVector(ax, -1.7);
      // a vertical gate behind him (space stone), pure shader glow
      s.vfx.glyph(p0.clone().setY(1.7), 2.6, 0xb060ff, 'circuit', 1.6, { vertical: true, face: ax.clone(), spin: 0.9 });
    });
    s.every(7.4, 8.3, 0.4, () => { s.sfx.step(2.4); s.shake(0.2); stage.ripple(tho.pos.x, tho.pos.z, 0.6); });
    s.at(8.3, () => {
      s.pose(tho, THO_RAISE); g.say2(tho, 'Ta là tất yếu.');
      const proxy = Object.create(s, { c: { value: tho } }) as ArtScene;
      const rig = new InfinityRig(proxy); S.rig = rig; S.rig0 = S.clk.action.value;
      rig.onIgnite = (i, p) => { s.sfx.bell(330 * Math.pow(2, i / 6) * 2, 1.4); s.vfx.shock(p, 1.8, STONE_COLORS[i], 0.5, { r0: 0.1 }); g.fx.sparks(p, 8, STONE_COLORS[i], 8); };
      s.sfx.chord([0, 4, 7, 11, 14, 19], 220, 2.6, 'sine', 0.06);
      g.callout('GĂNG TAY VÔ CỰC', 'Sáu viên đá bừng sáng — thời gian ngưng đọng', 'ult', side);
      s.cam({ pos: () => rig.handWorld().addScaledVector(ax, 2.7).addScaledVector(per, 1.5).add(V(0, 0.4, 0)), look: () => rig.handWorld(), fov: 30, blend: 0.1 });
    });
    s.at(8.7, () => {
      s.grade(0x38f08c, 0.24); s.sfx.shimmer(2, 900); s.sfx.bell(660, 2.6); s.flash(0.4);
      s.vfx.shock(O.clone().setY(0.1), 50, 0x38f08c, 1.4, { ground: true }); g.post.shockAt(O.clone().setY(1), 0.8, 1, 0.8);
      g.callout('ĐÁ THỜI GIAN', 'Mọi chuyển động chậm lại — chỉ hai đấng còn tự do', 'ult', side);
    });
    s.at(9.35, () => {
      s.vfx.particles({ at: O.clone().setY(15), n: 220, spread: 'ring', radius: 8, life: 1.4, colors: [0x38f08c, 0xd8ffe8], size: 0.13, swirl: 3 });
      s.sfx.riser(1.0, 120, 1400, 'sine', 0.12); s.sfx.voidHum(2.5);
      s.cam({ pos: () => O.clone().addScaledVector(per, 6).setY(1.0), look: () => O.clone().setY(15 + 2 * seg(s.t, 9.35, 10.4)), fov: 66, blend: 0.1 });
    });
    s.at(9.9, () => { g.callout('MANDALA CỔ NGỮ · CỔNG KHÔNG GIAN', 'Vòng pháp luân xanh lục và bốn cổng tím mở toạc bầu trời', 'ult', side); s.sfx.boom(1.0); s.sfx.crack(); });
    s.at(10.25, () => {
      g.callout('MOTHER FLAME', 'Lõi Mặt Trời cổ đại giáng xuống — vòng nhẫn pháo quỹ đạo', 'ult', side);
      s.sfx.fire(2.6); s.sfx.riser(1.4, 60, 700, 'sawtooth', 0.14); s.flash(0.4);
      s.cam({ pos: () => O.clone().addScaledVector(ax, -22).addScaledVector(per, 8).setY(3), look: () => O.clone().setY(19), fov: 56, blend: 0.2 });
    });
    s.at(10.7, () => { g.callout('MẢNH VỠ MẶT TRĂNG', 'Thonos kéo một mảnh Mặt Trăng rực lửa qua cổng', 'ult', side); s.sfx.rumble(2.4, 0.6); s.sfx.beam(1.6, 70); });
    s.every(10.4, 11.8, 0.06, () => { const p = S.moon.group.position; s.vfx.particles({ at: p.clone(), n: 12, spread: 'sphere', speed: 5, life: 0.7, colors: [0xffd070, 0xff3010], size: 0.34, drag: 1.5 }); });
    s.at(11.6, () => s.cam({ pos: () => S.mfPos.clone().addScaledVector(per, 20).addScaledVector(fr, -4).add(V(0, -1, 0)), look: () => S.mfPos.clone(), fov: 50, blend: 0.1 }));
    s.at(11.78, () => {
      const c = S.mfPos.clone();
      s.flash(1);  s.shake(1.0); s.sfx.boom(2.2); s.sfx.thunder(1.4); s.sfx.gong(55);
      s.vfx.shock(c, 22, 0xffb040, 1.0, { r0: 3 }); s.vfx.shock(c, 30, 0xff2a10, 1.3, { r0: 3, delay: 0.1 }); g.post.shockAt(c, 1.2, 1.2, 0.9);
      s.vfx.particles({ at: c, n: 520, speed: 24, life: 1.5, colors: [0xffffff, 0xff7a20], size: 0.2, drag: 2, swirl: 2 });
      g.callout('HỢP NHẤT', 'Mother Flame nuốt trọn Mảnh Vỡ Mặt Trăng', 'ult', side); 
    });
    // the barrage: hundreds of lasers + meteor rain, space is squeezed toward the target
    const SKY = [0xffd070, 0xff4020, 0xffffff, 0xff8a20, 0xff2a10];
    s.at(12.1, () => {
      g.callout('MƯA LASER · MƯA THIÊN THẠCH', 'Hàng trăm tia hủy diệt ép không gian co rút', 'ult', side);
      s.sfx.beam(2.2, 120); s.sfx.riser(2.0, 80, 1600, 'sawtooth', 0.14);
      s.orbit(() => O.clone().setY(5), 15, 7.5, 0.3, 0.55, 56, 0.18);
    });
    s.every(12.1, 14.15, 0.018, i => {
      const a = S.clk.action.value;
      for (let k = 0; k < 2; k++) {
        const tu = S.mf.turrets[Math.floor(hash(i * 2 + k + 3.3) * S.mf.turrets.length)];
        const to = hash(i * 7.1 + k) < 0.3 ? tgt.clone() : O.clone().add(V((hash(i * 2.3 + k) - 0.5) * 11, 0.15, (hash(i * 4.1 + k) - 0.5) * 11));
        tu.g.lookAt(to); const from = tu.tip.getWorldPosition(V());
        S.beams.fire(from, to, a, 0.14 + 0.1 * hash(i + k), 0.1 + 0.2 * hash(i * 1.7 + k), SKY[(i + k) % SKY.length]);
        if ((i + k) % 3 === 0) stage.ripple(to.x, to.z, 0.9);
        if ((i + k) % 5 === 0) g.fx.sparks(to, 3, 0xffd0a0, 7);
      }
      
      if (i % 22 === 0) s.sfx.beam(0.3, 200 + (i % 5) * 60);
    });
    S.meteors.onImpact = (p, size) => { stage.ripple(p.x, p.z, 1 + size * 0.3); if (S.shock++ % 4 === 0) { g.fx.sparks(p.clone().setY(0.4), 6, 0xff9040, 9); g.fx.light(p.clone().setY(1), 0xff7a20, 8, 0.2, 9); } };
    s.every(11.6, 14.1, 0.04, i => {
      const a = S.clk.action.value, sa = hash(i * 1.3) * Math.PI * 2, sr = 6 + hash(i * 2.9) * 22;
      const from = O.clone().add(V(Math.cos(sa) * sr, 52 + hash(i) * 14, Math.sin(sa) * sr)), ia = hash(i * 5.7) * Math.PI * 2, ir = Math.sqrt(hash(i * 3.1)) * 9;
      S.meteors.drop(from, O.clone().add(V(Math.cos(ia) * ir, 0.2, Math.sin(ia) * ir)), a, 0.8 + hash(i * 6.1) * 0.5, 0.45 + hash(i * 8.3) * 1.1);
    });
    s.at(13.15, () => {
      s.sfx.riser(1.0, 200, 2600, 'sine', 0.14); s.vfx.particles({ at: tgt.clone(), n: 300, spread: 'implode', radius: 12, life: 1.0, colors: [0xffffff, 0x38f08c], size: 0.12, swirl: 4 });
      s.cam({ pos: () => seat.clone().addScaledVector(per, 0.9).addScaledVector(ax, 0.4).setY(SEAT_Y + 3.0), look: () => O.clone().setY(3), fov: 40, blend: 0.12 });
    });
    s.at(13.9, () => {  s.sfx.drum(4, 0.1, 55); g.post.shockAt(tgt.clone(), 0.6, 1, 0.5); });

    // =============================================================== III · IM LẶNG TUYỆT ĐỐI
    s.at(T_FREEZE, () => {
      duck(true); g.callout('IM LẶNG', 'Mọi âm thanh và chuyển động dừng lại', 'ult', side);
      s.cam({ pos: () => O.clone().addScaledVector(per, 26 - 0.5 * (s.t - T_FREEZE)).addScaledVector(ax, -6).setY(9), look: () => O.clone().setY(6), fov: 50, blend: 0 });
    });
    s.at(14.9, () => { s.pose(umi, SIT_FIST); s.cam({ pos: () => seat.clone().addScaledVector(fr, 3.2 - 0.18 * (s.t - 14.9)).addScaledVector(per, 0.7).setY(SEAT_Y + 2.3), look: () => seat.clone().setY(SEAT_Y + 1.85), fov: 26 - 1.5 * (s.t - 14.9), blend: 0 }); });
    s.at(15.85, () => {
      s.pose(tho, THO_READY);
      s.cam({ pos: () => S.rig!.handWorld().addScaledVector(ax, 1.9).addScaledVector(per, -0.6).add(V(0, 0.1, 0)), look: () => S.rig!.handWorld(), fov: 22 - 1.5 * (s.t - 15.85), blend: 0 });
    });
    s.at(16.45, () => { s.pose(tho, THO_SNAP); s.cam({ pos: () => S.rig!.handWorld().addScaledVector(ax, 1.25).addScaledVector(per, -0.3).add(V(0, 0.05, 0)), look: () => S.rig!.handWorld(), fov: 15, blend: 0 }); });
    s.at(T_SNAP, () => {
      duck(false); g.say2(tho, 'Tách.');
      s.sfx.click(); s.sfx.slash(2.4); s.sfx.crack(); s.sfx.shimmer(0.6, 3200);
      g.callout('TÁCH!', 'Cú Búng Tay Vô Cực — sáu sắc cầu vồng', 'ult', side);
      const r = S.rig!; for (let i = 0; i < 6; i++) { const p = r.gemWorld(i); s.vfx.shock(p, 6 + i, STONES[i], 0.9, { r0: 0.1, delay: i * 0.025 }); g.fx.sparks(p, 14, STONES[i], 16); }
       s.shake(0.9);
    });
    s.at(T_SNAP + 0.18, () => {
      s.cam({ pos: () => O.clone().addScaledVector(per, 34).setY(10.5), look: () => O.clone().setY(5.5), fov: 58, blend: 0 });
    });
    s.at(T_BOOM, () => {
      const c = tgt.clone();
       s.shake(1.4); s.sfx.boom(3.2); s.sfx.thunder(2.2); audio.collapse(1.4); audio.shatter(1.5); s.sfx.gong(41);
      g.callout('ĐẠI HỒNG THỦY XÓA SỔ', 'Khối cầu kỳ dị nổ tung — lục sắc pha đỏ-đen', 'ult', side);
      g.post.shockAt(c, 1.4, 1.2, 1.2); s.vfx.shock(c, 40, 0x38f08c, 1.8, { r0: 1 }); s.vfx.shock(c, 54, 0xff1a2a, 2.2, { r0: 1, delay: 0.12 });
      s.vfx.shock(O.clone().setY(0.1), 70, 0x38f08c, 2.4, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 52, 0xff1a2a, 2.8, { ground: true, delay: 0.2 });
      s.vfx.particles({ at: c, n: 700, speed: 30, life: 1.8, colors: [0xffffff, 0x38f08c], size: 0.2, drag: 1.6, swirl: 2 });
      s.vfx.particles({ at: c, n: 500, speed: 22, life: 2.0, colors: [0xff3040, 0x100008], size: 0.22, drag: 1.4, swirl: -2 });
      for (let i = 0; i < 6; i++) stage.ripple(O.x + Math.cos(i * 1.047) * 3, O.z + Math.sin(i * 1.047) * 3, 2);
      g.post.setGrade(0xffffff, 0);  
    });
    s.at(17.6, () => s.cam({ pos: () => O.clone().addScaledVector(per, 34 + (s.t - 17.6) * 3.2).setY(10.5 + (s.t - 17.6) * 2.0), look: () => O.clone().setY(5 + (s.t - 17.6)), fov: 56, blend: 0.4 }));
    s.at(19.05, () => {
      s.sfx.chord([0, 7, 12], 98, 2.4, 'sine', 0.05);
      s.cam({ pos: () => seat.clone().addScaledVector(per, 7.5).addScaledVector(fr, 4.0).setY(SEAT_Y + 2.4), look: () => O.clone().setY(3.5), fov: 48, blend: 0.7 });
    });
    // Return the caster to the arena first, then land the lethal remainder as late as the director allows: a KO ends the
    // scene after its echo, so the flood and ash must play out before the final blow (the victim is already ash on screen).
    s.at(19.62, () => {
      const c = s.c; s.place(c, s.start, O); c.pos.y = 0; s.pose(c, P.stand, true); s.show(c, true, false); c.setVisible(true);
      s.vfx.particles({ at: c.pos.clone().setY(1.2), n: 80, spread: 'sphere', speed: 4, life: 0.8, colors: [0xffe28a, 0x38f08c], size: 0.12, drag: 2 });
    });
    
  },
};
void THO_STAND;
