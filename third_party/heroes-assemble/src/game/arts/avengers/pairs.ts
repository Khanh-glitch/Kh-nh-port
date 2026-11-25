import * as THREE from 'three';
import type { TeamArtDef } from '../director';
import { hush, ease, easeIn, easeOut, lerp } from '../kit';
import { BeamBank, Column, Disc, Fleet, GeoDome, Props, Stage, Star, glowMat, mjolnir, stormbreaker, steelMat, V, seg, sm, clamp01 } from './kit';
import { P, Pulse, banner, bindRig, budget, enter, hand, holdVictim, polar, shot, stageFloor, who } from './common';
import type { Rig } from './kit';
import type { Player } from '../../player';

const TAU = Math.PI * 2;

/* ───────────────────────────────────────────────────────────────────────────────────────────────
 * LIÊN HỢP ĐÔI I — Captain War + Ironotic
 * TRẬN ĐỒ LĂNG KÍNH VIBRANIUM & VÒNG VỆ TINH VŨ TRANG                                    12.4 s
 *   I.   MỞ ĐẦU    0.0 – 3.5   mặt đất → bản vẽ Arc Reactor hologram; Ironotic bay lên, Veronica Orbital Ring bao vây
 *   II.  DIỄN BIẾN 3.5 – 8.0   thời gian chậm; Captain cắm chân, khiên Vibranium; vòng pháo hạm hội tụ plasma vào mặt khiên
 *   III. CAO TRÀO  8.0 – 12.4  khiên = lăng kính vạn hoa: bão laser vàng-lam 360°, cả vòng vệ tinh lao cắm xuống kích nổ sàn
 * ─────────────────────────────────────────────────────────────────────────────────────────────── */
interface S1 {
  rig: Rig; stage: Stage; fleet: Fleet; plasma: BeamBank; prism: BeamBank; trails: BeamBank; shield: Disc; mirrors: Props;
  O: THREE.Vector3; N: number; pulse: Pulse; cap: Player; iron: Player; landed: boolean[]; hitsDone: boolean;
}
const GOLD = 0xffc83a, BLUE = 0x2aa8ff, ICE = 0x70d8ff;

const lienhopVibranium: TeamArtDef = {
  id: 'lienhop-vibranium', name: 'LĂNG KÍNH VIBRANIUM · VÒNG VỆ TINH VŨ TRANG', vi: 'Arc Reactor hologram · Veronica Orbital Ring · khiên khúc xạ vạn hoa', style: 'tech',
  desc: 'Captain War + Ironotic. Trận đồ Arc Reactor, vòng pháo hạm nano hội tụ vào khiên Vibranium rồi khúc xạ thành bão laser 360°.',
  members: [['transon'], ['thienco']], trigger: { kind: 'field', range: 17, radius: 15.5, time: .62 }, dmg: 156, dur: 12.4,
  col: [0x58d8ff, 0xffc83a, 0x050c1c], motif: { notes: [0, 4, 7, 12, 16, 19], base: 330, type: 'square' }, authoredFinish: true,
  script(s) {
    const g = s.g, t = s.t, cap = who(s, ['transon']) ?? s.c, iron = who(s, ['thienco']) ?? s.c;
    s.at(0, () => {
      const rig = bindRig(s), O = s.origin.clone(), N = budget(s, 32, 20);
      const stage = new Stage(rig, O, 0, 0); rig.hideArena(true);
      const st: S1 = {
        rig, stage, O, N, cap, iron, pulse: new Pulse(), landed: new Array(N).fill(false), hitsDone: false,
        fleet: new Fleet(rig, N), plasma: new BeamBank(rig, 48, 1.7), prism: new BeamBank(rig, budget(s, 150, 80), 1.8), trails: new BeamBank(rig, 48, 1.4),
        shield: new Disc(rig, 0, 0x8a3cff, 0xf0d8ff), mirrors: new Props(rig, new THREE.BoxGeometry(.12, 1.5, .8), glowMat(0xd8b0ff, 2.2), 12),
      };
      s.vars.st = st;
      hush(s, 0x143c70, .42);
      enter(s, cap, s.rel(-4.6, 0, 0)); enter(s, iron, s.rel(-9.5, -4.5, 0));
      s.pose(s.v, P.bound); s.pose(cap, P.ready, true); s.pose(iron, P.ready, true);
      banner(s, 'TRẬN ĐỒ LĂNG KÍNH VIBRANIUM', 'Mặt đất hóa bản vẽ Arc Reactor — vòng pháo hạm nano bao vây đấu trường');
      s.sfx.riser(1.8, 90, 700, 'sawtooth', .1); s.sfx.chord([0, 7, 12], 165, 2.2, 'sine', .07);
      s.wide(O.clone().setY(2), 40, 20, .75, 54, .01);
    });
    const st = s.vars.st as S1 | undefined; if (!st) return;
    const { stage, fleet, plasma, prism, trails, shield, mirrors, O, N } = st;
    const F = cap.pos.clone().addScaledVector(s.fwd, 1.7).setY(cap.pos.y + 1.85);   // prism focus = the shield face
    const pulse = st.pulse.step(s.dt, 1.9);

    /* ── camera: crane → low hero → push-in behind Captain → orbit the focus → whip top-down → dive wide → impact pull-back */
    s.at(1.15, () => s.orbit(() => O.clone().setY(7), 38, 17, .25, .2, 54, .5));
    s.at(2.5, () => shot(s, () => iron.pos.clone().add(V(Math.sin(iron.yaw + 1.2) * 11, -iron.pos.y + .8, Math.cos(iron.yaw + 1.2) * 11)), () => iron.pos.clone().setY(iron.pos.y + 1.2), 50, .22));
    s.at(3.45, () => { banner(s, 'KHIÊN VIBRANIUM · ĐỘNG NĂNG', 'Captain cắm chân tại tâm trận đồ — thời gian chậm lại'); s.slow(.38, .95);
      const t0 = s.t; shot(s, () => cap.pos.clone().addScaledVector(s.fwd, -9.5 + (s.t - t0) * .45).addScaledVector(s.right, 3.4).setY(4.4), () => F.clone().setY(F.y + 3.2), () => 52 - (s.t - t0) * 2, .25); });
    s.at(5.2, () => s.orbit(() => F, 8.2, 1.7, -.5, .55, 46, .3));
    s.at(7.1, () => shot(s, () => F.clone().addScaledVector(s.fwd, -3.4).addScaledVector(s.right, 1.2).setY(F.y + .3), () => F, 36, .2));
    s.at(8.0, () => shot(s, () => F.clone().add(V(Math.sin(s.t * .9) * 2, 21, Math.cos(s.t * .9) * 2)), () => F.clone().setY(0), 64, .08, () => Math.sin(s.t * 1.4) * .06));
    s.at(9.3, () => s.orbit(() => F.clone().setY(2.2), 11, 1.4, 1.2, 1.1, 52, .2));
    s.at(10.2, () => { banner(s, 'VÒNG VỆ TINH LAO XUỐNG', 'Toàn bộ Veronica Orbital Ring cắm xuống mặt sàn'); shot(s, () => O.clone().addScaledVector(s.right, 30).setY(19), () => O.clone().setY(4), 58, .3); });
    s.at(11.3, () => shot(s, () => O.clone().addScaledVector(s.right, 15 + (s.t - 11.3) * 13).addScaledVector(s.fwd, -4).setY(5 + (s.t - 11.3) * 6), () => O.clone().setY(2), () => 52 + (s.t - 11.3) * 12, .04));

    /* ── actors */
    const bob = Math.sin(t * 2.3) * .35, rise = easeOut(seg(t, .8, 2.7));
    if (t > .8) { iron.pos.y = 12 * rise + (rise >= 1 ? bob : 0); iron.pos.x = lerp(iron.pos.x, s.rel(-9.5, -4.5, 0).x, .1); s.face(iron, F); }
    s.at(.8, () => { s.pose(iron, P.float, true); s.sfx.jet(2.2); g.fx.sparks(iron.pos.clone().setY(.4), 14, 0x9fe8ff, 9); });
    s.at(2.7, () => { s.pose(iron, P.palm); s.sfx.whoosh(.4, 2200, .2); });
    s.at(3.5, () => { s.pose(cap, P.guard); s.sfx.clang(1700, .9); g.fx.ring(stageFloor(cap.pos), 3.2, 0x9a50ff, .7); g.fx.sparks(stageFloor(cap.pos).setY(.2), 12, 0xc8a0ff, 7); });
    s.at(8.0, () => { s.pose(cap, P.cast, true); s.pose(iron, P.armsWide); });
    s.at(10.3, () => { s.pose(cap, P.slam, true); });
    holdVictim(s, O, t > .8 && t < 11.3 ? .45 + Math.sin(t * 3.1) * .22 : s.v.pos.y);

    /* ── Veronica Orbital Ring + plasma convergence + dive */
    let visible = 0;
    for (let i = 0; i < N; i++) {
      const k = i / N, a = k * TAU + t * .28, ap = sm(seg(t, 1.3 + k * 1.9, 1.85 + k * 1.9));
      const R = 25 + (1 - ap) * 10, P0 = V(O.x + Math.cos(a) * R, 15 + Math.sin(i * 1.7) * 1.1 + (1 - ap) * 11, O.z + Math.sin(a) * R);
      const t0 = 10.2 + (i % 8) * .04, du = easeIn(seg(t, t0, t0 + .85));
      const b = i * 2.4, r = 3 + k * 21, E = V(O.x + Math.cos(b) * r, .7, O.z + Math.sin(b) * r);
      const pos = P0.clone().lerp(E, du), done = du >= 1;
      fleet.place(i, pos, du > 0 ? E : F, done ? 0 : 1.25 * ap); if (ap > .01 && !done) visible++;
      if (du > .03 && !done) { const back = P0.clone().sub(pos).normalize().multiplyScalar(Math.min(7.5, pos.distanceTo(P0))); trails.push(pos.clone().add(back), pos, .24, i % 3 === 2 ? GOLD : ICE); }
      const fire0 = 4.2 + k * 1.2;
      if (t > fire0 && t < 8.1 && ap > .9) {
        const ph = (t * 2.4 + i * .37) % 1;
        if (t > 7 || ph < .64) plasma.push(fleet.muzzle(i), F, (.1 + .2 * seg(t, 4.2, 7.8)) * (t > 7.4 ? 1.35 : 1), i % 3 === 2 ? GOLD : ICE);
      }
      if (!st.landed[i] && t >= t0 + .85) {
        st.landed[i] = true;
        if (i % 2 === 0 || s.full) { s.vfx.shock(E.clone().setY(.1), 3.2 + k * 2.4, i % 3 === 2 ? GOLD : ICE, .55, { ground: true }); g.fx.sparks(E, s.full ? 7 : 3, 0xffe0a0, 9); }
        if (i % 4 === 0) { g.fx.light(E.clone().setY(1), 0xffd080, 4, .25, 8); g.world.deform(E.x, E.z, 3, .5, 1.2, 'dent'); }
        if (i % 6 === 0) { s.sfx.boom(.45); s.shake(.3); }
        st.pulse.kick(.5);
      }
    }
    fleet.commit(N); plasma.end(); trails.end();
    s.every(4.4, 7.8, .34, () => { s.hit(.012, { sfx: 'light', power: .4 }); g.fx.sparks(F, 5, 0xe0c8ff, 7); g.fx.light(F, 0xc890ff, 4, .2, 9); });
    s.every(4.3, 7.9, .2, () => { s.sfx.beam(.4, 260 + Math.random() * 200); st.pulse.kick(.35); });
    s.every(7.2, 8.0, .08, () => { g.fx.chargeIn(F, 0xe0c0ff, 3, 3.6); });
    s.at(7.0, () => { s.sfx.riser(1.1, 140, 2400, 'sawtooth', .16); });
    s.at(7.95, () => { s.sfx.gong(70); s.sfx.boom(1.1); s.flash(.9); s.stop(.12); g.post.shockAt(F, .9, 1.2, .6); });

    /* ── Vibranium shield + kaleidoscope mirrors */
    const sk = sm(seg(t, 3.5, 4.1)) * (1 - sm(seg(t, 10.3, 10.7)));
    shield.u.uHit.value = clamp01(.25 + seg(t, 4.2, 8) * .85 + pulse * .5); shield.u.uSpin.value = t * 2.2;
    shield.set(F, V(0, .7, 0).addScaledVector(s.fwd, -.55), 2.8 * sk * (1 + Math.sin(t * 45) * .05 * seg(t, 6, 8)), 1, 1);
    const mk = sm(seg(t, 7.3, 8.2)) * (1 - sm(seg(t, 10.1, 10.5))), mr = 2.7 + 1.3 * seg(t, 8, 10);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * (1.4 + 3.2 * seg(t, 8, 9)); mirrors.set(i, F.clone().add(V(Math.cos(a) * mr, Math.sin(a * 2 + i) * .55, Math.sin(a) * mr)), mk, F); }
    mirrors.commit(mk > .01 ? 12 : 0);

    /* ── III · prism: one beam becomes a hundred, gold-blue 360° storm */
    const env = sm(seg(t, 8, 8.25)) * (1 - sm(seg(t, 10, 10.4)));
    if (env > .01) {
      const M = budget(s, 140, 72);
      for (let i = 0; i < M; i++) {
        const a = i / M * TAU + t * 2.2 + (i % 2) * .02, e = .05 + .44 * (.5 + .5 * Math.sin(i * .93 + t * 3.1));
        const reach = 38 * sm(seg(t, 8 + (i % 7) * .02, 8.4)), d = V(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
        prism.push(F, F.clone().addScaledVector(d, reach), (.075 + (i % 4) * .03) * env, i % 2 ? GOLD : BLUE);
      }
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - t * 1.3; prism.push(F, F.clone().add(V(Math.cos(a) * 38, 1 + Math.sin(t * 4 + i) * 2.4, Math.sin(a) * 38)), .34 * env, i % 2 ? 0xffe090 : 0x70c0ff); }
      for (let i = 0; i < 3; i++) prism.push(F, s.vpos(1).add(V((Math.random() - .5) * 1.4, (Math.random() - .5) * 1.4, (Math.random() - .5) * 1.4)), .3 * env, i ? GOLD : 0xffffff);
    }
    prism.end();
    s.every(8.15, 10.1, .14, i => {
      s.hit(.02, { sfx: 'heavy', power: .7 }); g.fx.sparks(s.v.center(), 8, i % 2 ? 0xffd070 : 0x70c8ff, 12);
      const a = Math.random() * TAU; g.post.cutLine(s.vpos(1).add(V(Math.cos(a) * 3, 0, Math.sin(a) * 3)), s.vpos(1).add(V(-Math.cos(a) * 3, 1, -Math.sin(a) * 3)), .3, .02);
      s.sfx.slash(1 + Math.random() * .6); st.pulse.kick(.6);
    });
    s.at(8.0, () => { banner(s, 'LĂNG KÍNH VẠN HOA', 'Khiên khúc xạ một nguồn năng lượng thành bão laser 360°'); s.sfx.beam(2.2, 120); s.sfx.shimmer(1.6, 1500); s.shake(.5); });
    s.at(10.2, () => { s.sfx.whoosh(.9, 1400, .35); s.sfx.riser(1, 800, 90, 'sawtooth', .13); });

    /* ── the final detonation */
    s.at(11.3, () => {
      s.flash(1); s.stop(.16); s.shake(1); s.sfx.boom(2.4); s.sfx.thunder(1.2); s.sfx.crack(); s.sfx.bell(330, 1.8);
      s.vfx.shock(s.origin.clone().setY(.1), 36, GOLD, 1.3, { ground: true }); s.vfx.shock(s.origin.clone().setY(.12), 28, BLUE, 1.5, { ground: true, delay: .12 });
      s.vfx.shock(s.vpos(1), 9, 0xffffff, .5); g.post.shockAt(s.vpos(1), 1, 1.2, .8);
      s.vfx.crater(s.origin, 10, 0x061830); g.world.blast(s.origin, 18, 12); g.world.deform(O.x, O.z, 12, 1, 2.4, 'dent'); g.world.deform(O.x, O.z, 26, .4, 1.6, 'ring');
      s.vfx.particles({ at: s.vpos(1), n: 420, speed: 22, life: 1.3, colors: [0xffffff, GOLD], size: .16, drag: 2 });
      s.vfx.particles({ at: O.clone().setY(.3), n: 360, spread: 'ring', speed: 24, life: 1.5, colors: [0xbfe8ff, BLUE], size: .15, drag: 1.6 });
      s.finish({ kb: 18, up: 12 }); st.pulse.kick(1);
    });
    s.span(11.3, 12.4, u => { if (u < .12) g.post.warpKey('lh1', O.clone().setY(1.5), 1, 10, .7 * (1 - u * 8)); });

    /* ── stage clock */
    stage.set({ reveal: sm(seg(t, .1, 2.3)), sky: sm(seg(t, 0, 1.1)) * (1 - sm(seg(t, 12.1, 12.4))), spin: t * .9, pulse: Math.max(pulse, .15 * seg(t, 3.5, 8)),
      brk: seg(t, 11.38, 12.3) * .96, flash: pulse * .5, alpha: 1 - sm(seg(t, 12.15, 12.4)) });
    if (t > 12.2) st.rig.hideArena(false);
  },
};

/* ───────────────────────────────────────────────────────────────────────────────────────────────
 * LIÊN HỢP ĐÔI II — Captain War + Thor
 * GIAO ƯỚC THẦN SẤM & MÁI VÒM SÓNG ÂM CỬU GIỚI                                            12.8 s
 *   I.   MỞ ĐẦU    0.0 – 3.5   đêm giông Asgard; cầu vồng Bifrost + cổ ngữ in nền; sáu cột thu lôi giam mục tiêu
 *   II.  DIỄN BIẾN 3.5 – 7.3   Captain giương khiên lên trời; Thor triệu đại lôi đình, lao xuống như sao băng, Mjölnir + Stormbreaker bổ khiên
 *   III. CAO TRÀO  7.3 – 12.8  ngưng đọng thời gian → mái vòm đa diện sóng âm Vibranium + đại hồng thủy sấm trắng-vàng bung cực đại
 * ─────────────────────────────────────────────────────────────────────────────────────────────── */
interface S2 {
  rig: Rig; stage: Stage; rodShaft: Props; rodTop: Props; links: BeamBank; comet: BeamBank; flood: BeamBank; trail: Column; shield: Disc;
  dome: GeoDome; dome2: GeoDome; flare: Star; mj: THREE.Group; axe: THREE.Group; O: THREE.Vector3; pulse: Pulse; cap: Player; thor: Player; lastRay: number;
}
const lienhopThunder: TeamArtDef = {
  id: 'lienhop-thunder', name: 'GIAO ƯỚC THẦN SẤM · MÁI VÒM CỬU GIỚI', vi: 'Ấn Bifrost · đại lôi đình sao băng · sóng âm đa diện Vibranium', style: 'magic',
  desc: 'Captain War + Thor. Đêm giông Asgard, Thor lao xuống mặt khiên Vibranium rồi mái vòm sóng âm và đại hồng thủy sấm bung nở.',
  members: [['transon'], ['thor']], trigger: { kind: 'field', range: 17, radius: 15.5, time: .62 }, dmg: 158, dur: 12.8,
  col: [0x9a5aff, 0xffe9a0, 0x070820], motif: { notes: [0, 5, 7, 12, 14, 19], base: 196, type: 'sawtooth' }, authoredFinish: true,
  script(s) {
    const g = s.g, t = s.t, cap = who(s, ['transon']) ?? s.c, thor = who(s, ['thor']) ?? s.c;
    s.at(0, () => {
      const rig = bindRig(s), O = s.origin.clone(), stage = new Stage(rig, O, 1, 1); rig.hideArena(true);
      const shaft = new THREE.BoxGeometry(.5, 1, .5); shaft.translate(0, .5, 0);
      const st: S2 = {
        rig, stage, O, cap, thor, pulse: new Pulse(), lastRay: -1,
        rodShaft: new Props(rig, shaft, steelMat(0x3a4a66, 0x0a1830), 6), rodTop: new Props(rig, new THREE.IcosahedronGeometry(.7, 0), glowMat(0xb8e0ff, 2.8), 6),
        links: new BeamBank(rig, 16, 1.6), comet: new BeamBank(rig, 12, 1.8), flood: new BeamBank(rig, budget(s, 64, 32), 1.8),
        trail: new Column(rig, 1, 0xaee0ff, 0xffe080), shield: new Disc(rig, 0, 0x8a3cff, 0xf0d8ff),
        dome: new GeoDome(rig, 0x9a5aff, 0xe8d0ff, 2), dome2: new GeoDome(rig, 0xffffff, 0xffd060, 1), flare: new Star(rig, 0xfff0c0, 0xffa020),
        mj: mjolnir(rig, 1.5), axe: stormbreaker(rig, 1.2),
      };
      s.vars.st = st;
      hush(s, 0x20284a, .5);
      enter(s, cap, s.rel(-2.6, 0, 0)); s.pose(cap, P.guard, true); s.pose(s.v, P.bound);
      const P0 = O.clone().addScaledVector(s.right, 6).setY(34); s.place(thor, P0, O); thor.pos.y = 34; s.show(thor, false, false);
      banner(s, 'GIAO ƯỚC THẦN SẤM', 'Đêm giông Asgard — ấn Bifrost và cổ ngữ sấm sét giữ chặt mục tiêu');
      s.sfx.thunder(1.2); s.sfx.riser(2, 70, 500, 'sawtooth', .1); s.sfx.chord([0, 5, 12], 110, 2.6, 'sawtooth', .05);
      s.wide(O.clone().setY(3), 36, 16, .7, 56, .01);
    });
    const st = s.vars.st as S2 | undefined; if (!st) return;
    const { stage, O, rodShaft, rodTop, links, comet, flood, trail, shield, dome, dome2, flare, mj, axe } = st;
    const pulse = st.pulse.step(s.dt, 1.6);
    const S = cap.pos.clone().setY(cap.pos.y + 3.5);                        // shield hangs above Captain's head
    const P0 = O.clone().addScaledVector(s.right, 6).setY(34), T = S.clone().setY(S.y + 1.1);
    const du = easeIn(seg(t, 5, 7.25));
    const thorAt = () => P0.clone().lerp(T, du).add(V(Math.cos(du * 9 + 1) * 5 * (1 - du), 0, Math.sin(du * 9 + 1) * 5 * (1 - du)));

    /* ── camera */
    s.at(1.2, () => s.orbit(() => O.clone().setY(6), 34, 14, .3, .22, 54, .5));
    s.at(3.3, () => shot(s, () => cap.pos.clone().addScaledVector(s.fwd, -3.4).addScaledVector(s.right, 1.3).setY(.9), () => S.clone().setY(S.y + 7), 58, .3));
    s.at(3.8, () => { banner(s, 'ĐẠI LÔI ĐÌNH', 'Thor triệu hồi sấm sét từ tầng mây đen'); shot(s, () => cap.pos.clone().addScaledVector(s.right, -9).addScaledVector(s.fwd, -2).setY(1.4), () => (t < 5 ? P0 : thorAt()).clone().lerp(S, .2), 62, .25); });
    s.at(5.3, () => shot(s, () => O.clone().addScaledVector(s.right, -15).addScaledVector(s.fwd, -6).setY(3), () => thorAt().lerp(S, .25), 60, .1));
    s.at(6.75, () => shot(s, () => S.clone().addScaledVector(s.right, 7.5).addScaledVector(s.fwd, 2).setY(S.y + .5), () => S.clone().setY(S.y + 1.2), 40, .12));
    s.at(7.75, () => { shot(s, () => O.clone().addScaledVector(s.right, 23).addScaledVector(s.fwd, -3).setY(2.2), () => O.clone().setY(7), 64, .01); });
    s.at(9.3, () => shot(s, () => O.clone().add(V(0, 12 + (s.t - 9.3) * 6, 26 - (s.t - 9.3) * 5)), () => O.clone().setY(2), 60, .35));

    /* ── I · rods + arcs + bifrost seal */
    const rodPos = (i: number) => polar(O, 9, i / 6 * TAU + Math.PI / 6);
    const blown = 1 - sm(seg(t, 7.8, 8.5));
    for (let i = 0; i < 6; i++) {
      const h = 8 * sm(seg(t, 1.2 + i * .12, 1.9 + i * .12)) * blown, base = rodPos(i);
      rodShaft.set(i, base, V(1, Math.max(.001, h), 1)); rodTop.set(i, base.clone().setY(h + .5), (.8 + Math.sin(t * 9 + i) * .15) * (h > .1 ? 1 : 0));
    }
    rodShaft.commit(6); rodTop.commit(6);
    links.begin(); if (blown > .01) for (let i = 0; i < 6; i++) { const a = rodPos(i).setY(8.5 * sm(seg(t, 1.9, 2.6))), b = rodPos((i + 1) % 6).setY(a.y); if (a.y > .2) links.push(a, b, .08 * blown, i % 2 ? 0xffe9a0 : 0xa0d0ff); }
    links.end();
    s.every(2.1, 7.3, .09, i => { const r = rodPos(i % 6).setY(8.6); g.fx.bolt(r, s.vpos(1.2 + Math.random() * .3), i % 3 ? 0xb8e0ff : 0xffe9a0, .14, .5, .045, false); });
    s.every(.3, 3.6, .75, () => { const a = Math.random() * TAU; g.fx.bolt(V(O.x + Math.cos(a) * 24, 40, O.z + Math.sin(a) * 24), V(O.x + Math.cos(a) * 20, 0, O.z + Math.sin(a) * 20), 0xd0e8ff, .22, .5, .06, true); s.sfx.thunder(.6); });
    s.at(.3, () => { s.sfx.thunder(1); });
    s.at(2.2, () => { s.sfx.zap(5); s.shake(.25); });

    /* ── II · Captain raises the shield, Thor falls as a thunder comet */
    s.at(3.4, () => { s.pose(cap, P.cast, true); s.sfx.clang(1500, .9); g.fx.ring(stageFloor(cap.pos), 3, 0x9a50ff, .7); });
    const sk = sm(seg(t, 3.4, 4.0)) * (1 - sm(seg(t, 10, 10.6)));
    shield.u.uHit.value = clamp01(.2 + seg(t, 3.8, 7.3) * .5 + pulse * .8); shield.u.uSpin.value = t * 2;
    shield.set(S, V(0, 1, 0), 3.3 * sk, 1, 1);
    s.at(3.8, () => { s.show(thor, true, true); s.pose(thor, P.cast, true); s.sfx.thunder(1.6); s.sfx.riser(1.3, 90, 900, 'sawtooth', .13); st.pulse.kick(1); g.fx.light(P0, 0xc8e0ff, 8, .5, 30); });
    s.every(3.8, 5.0, .06, () => { const a = Math.random() * TAU; g.fx.bolt(V(O.x + Math.cos(a) * 18, 44, O.z + Math.sin(a) * 18), P0.clone().add(V((Math.random() - .5) * 2, (Math.random() - .5) * 2, 0)), Math.random() < .5 ? 0xffffff : 0xffe9a0, .14, .6, .06, true); });
    const flying = t >= 3.8 && t < 7.8;
    if (flying) {
      const p = t < 5 ? P0.clone().add(V(0, Math.sin(t * 5) * .5, 0)) : thorAt(), prev = t < 5 ? p : thorAt();
      void prev;
      thor.pos.copy(p); thor.root.position.copy(p); s.face(thor, O);
      if (t < 5) s.pose(thor, P.cast); else if (t < 7.3) s.animate(thor, [[0, P.cast], [.45, P.dive], [1, P.slashHigh]], seg(t, 5, 7.25), true);
      else { thor.pos.copy(T); thor.root.position.copy(T); s.pose(thor, P.slashHigh); }
      const dirDown = (t < 5 ? V(0, 1, 0) : T.clone().sub(p).normalize());
      const hr = hand(thor, 'R'), hl = hand(thor, 'L');
      mj.visible = axe.visible = true; mj.position.copy(hr); axe.position.copy(hl);
      mj.quaternion.setFromUnitVectors(V(0, 1, 0), t < 5 ? V(0, 1, 0) : dirDown); axe.quaternion.setFromUnitVectors(V(0, 1, 0), t < 5 ? V(.3, 1, 0).normalize() : dirDown.clone().add(V(.2, 0, 0)).normalize());
      comet.begin();
      if (t >= 5 && t < 7.3) {
        const L = 6 + 15 * du, back = p.clone().addScaledVector(dirDown, -L);
        comet.push(back, p, .55, 0xffffff); comet.push(back.clone().add(V(1.2, .4, 0)), p, .22, 0xffe080); comet.push(back.clone().add(V(-1.2, -.4, .6)), p, .22, 0x80d0ff);
        trail.span(p, back, 1.2 + du, 1, .9);
        g.fx.sparks(p, 3, 0xd8f0ff, 12);
      } else trail.span(p, p, 1, 0, 0);
      comet.end();
    } else { mj.visible = axe.visible = false; trail.mesh.visible = false; comet.begin(); comet.end(); }
    s.at(5.0, () => { s.sfx.whoosh(1.9, 3200, .4); s.sfx.thunder(1.8); });
    s.every(5.2, 7.2, .16, () => { s.hit(.012, { sfx: 'light', power: .3 }); });
    s.every(5.1, 7.2, .35, () => { g.fx.light(thorAt(), 0xc8e0ff, 5, .22, 14); });

    /* time freezes at the contact */
    s.at(7.3, () => {
      s.pose(thor, P.slashHigh, true); s.stop(.5); s.flash(1); s.shake(.9); st.pulse.kick(1); shield.u.uHit.value = 1;
      s.sfx.clang(900, 1.6); s.sfx.thunder(2); s.sfx.crack(); s.sfx.boom(1.4);
      g.fx.sparks(T, 40, 0xffffff, 16); g.post.shockAt(T, 1, 1.4, .9); g.fx.ring(T, 5, 0xffffff, .5, T.y, false);
      s.vfx.shock(T, 6, 0xc8a0ff, .5); s.vfx.shock(T, 9, 0xffffff, .4, { delay: .06 });
      banner(s, 'NGƯNG ĐỌNG', 'Một nhịp thời gian đứng im tại điểm va chạm');
    });
    g.post.setMono(t >= 7.3 && t < 7.62 ? 1 : 0, 1);
    s.at(7.75, () => {
      banner(s, 'MÁI VÒM CỬU GIỚI', 'Sóng âm Vibranium đa diện + đại hồng thủy sấm trắng-vàng bung cực đại');
      s.flash(1); s.shake(1); s.sfx.boom(2.6); s.sfx.thunder(2); s.sfx.gong(55); s.sfx.sonic(2); s.sfx.crack();
      s.vfx.shock(s.origin.clone().setY(.1), 40, 0xb080ff, 1.6, { ground: true }); s.vfx.shock(s.origin.clone().setY(.12), 32, 0xffe9a0, 1.5, { ground: true, delay: .1 }); s.vfx.shock(s.origin.clone().setY(.14), 24, 0xffffff, 1.2, { ground: true, delay: .2 });
      s.vfx.particles({ at: O.clone().setY(1.3), n: 480, speed: 26, life: 1.5, colors: [0xffffff, 0xffd060], size: .17, drag: 1.8 });
      s.vfx.particles({ at: O.clone().setY(.3), n: 380, spread: 'ring', speed: 28, life: 1.6, colors: [0xe0c8ff, 0x8a3cff], size: .16, drag: 1.5 });
      g.world.blast(O, 24, 14); g.world.deform(O.x, O.z, 14, 1.1, 2.6, 'dent'); g.world.deform(O.x, O.z, 30, .45, 1.8, 'ring'); g.world.tint(O.x, O.z, 12, 0x2a1850, .9, .03);
      s.finish({ kb: 22, up: 14 }); st.pulse.kick(1);
    });
    const dk = easeOut(seg(t, 7.75, 9.7));
    dome.set(O, 2 + 31 * dk, 1 - sm(seg(t, 10.2, 12.4)), dk * 1.25, 1); dome2.set(O, 1 + 36 * easeOut(seg(t, 7.78, 9.2)), 1 - sm(seg(t, 8.5, 10)), seg(t, 7.8, 9.2) * 1.3, 0);
    flare.set(S, 1.5 + 20 * easeOut(seg(t, 7.75, 8.5)), 1 - sm(seg(t, 8.1, 9)), .6);
    flood.begin();
    if (t > 7.78 && t < 10.5) {
      const reach = 34 * sm(seg(t, 7.8, 8.6)) * (1 - sm(seg(t, 9.6, 10.4))), n = budget(s, 48, 24), seed = Math.floor(t * 14) * .37;
      for (let i = 0; i < n; i++) { const a = i * 2.399963 + seed, e = (Math.sin(i * 7.3 + seed * 3) * .5 + .5) * .5, d = V(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
        flood.push(O.clone().setY(.5), O.clone().setY(.5).addScaledVector(d, reach), (.1 + (i % 3) * .06), i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xffd060 : 0xb890ff); }
    }
    flood.end();
    s.every(7.8, 10.2, .07, i => { const a = i * 2.4 + Math.random(), r = 12 + Math.random() * 20; g.fx.bolt(O.clone().setY(.4), polar(O, r, a, .2), i % 2 ? 0xffffff : 0xffe9a0, .16, .6, .07, true); });
    s.every(7.9, 9.9, .22, i => { s.sfx.zap(2); if (i % 2) s.sfx.thunder(.5); });
    s.span(7.75, 8.3, u => { const a = 1 - u; thor.pos.y = Math.max(0, lerp(T.y, 0, u * u)); if (u < 1) thor.pos.x = lerp(T.x, O.x - s.right.x * 5, u), thor.pos.z = lerp(T.z, O.z - s.right.z * 5, u); void a; });
    s.at(8.3, () => { s.pose(thor, P.land, true); g.fx.landing(thor.pos, .8); });
    holdVictim(s, O, t < 7.78 ? 1.4 + Math.sin(t * 3) * .18 : s.v.pos.y);

    stage.set({ reveal: sm(seg(t, .2, 2.8)), sky: sm(seg(t, 0, 1.5)) * (1 - sm(seg(t, 12.2, 12.8))), spin: t * .7, pulse: Math.max(pulse, .3 * seg(t, 2.2, 7.3)),
      brk: seg(t, 8.4, 11.6) * .96, flash: Math.max(pulse * .8, .5 * Math.max(0, Math.sin(t * 17) * Math.sin(t * 5.3))), alpha: 1 - sm(seg(t, 12.3, 12.8)), pull: seg(t, 3.8, 7.3) });
    if (t > 12.3) st.rig.hideArena(false);
  },
};

export const PAIR_COMBOS = [lienhopVibranium, lienhopThunder];
void ease;
