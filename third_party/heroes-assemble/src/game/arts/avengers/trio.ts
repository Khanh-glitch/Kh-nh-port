import * as THREE from 'three';
import type { TeamArtDef } from '../director';
import { hush, easeIn, easeOut, lerp } from '../kit';
import { BeamBank, Column, Disc, Fleet, Props, Stage, Star, Wings, col, glowMat, mjolnir, shieldProp, V, seg, sm, clamp01 } from './kit';
import { P, Pulse, banner, bindRig, budget, enter, hand, holdVictim, polar, shot, stageFloor, who } from './common';
import type { Rig } from './kit';
import type { Player } from '../../player';

const TAU = Math.PI * 2;
const hsl = (h: number) => col(0xffffff).setHSL(((h % 1) + 1) % 1, .85, .62);

/* ───────────────────────────────────────────────────────────────────────────────────────────────
 * LIÊN HỢP ĐÔI III — Ironotic + Thor
 * LÒ PHẢN ỨNG NGÔI SAO CHẾT & ĐẠI PHÁO BIFROST 400%                                        12.6 s
 *   I.   MỞ ĐẦU    0.0 – 3.4   Bifrost từ chín tầng trời giáng xuống; lồng giam cột tinh thể sấm sét
 *   II.  DIỄN BIẾN 3.4 – 7.6   Thor dẫn điện thần vào Ironotic; Pháp Luân cơ khí nano đa tầng quá tải 400%
 *   III. CAO TRÀO  7.6 – 12.6  Pháp Luân và Mjölnir xoay siêu thanh → cột trụ Plasma Hạt Nhân × Lôi Điện Bifrost bốc hơi trận đồ
 * ─────────────────────────────────────────────────────────────────────────────────────────────── */
interface S3 {
  rig: Rig; stage: Stage; bifrost: Column; crystals: Props; cage: BeamBank; link: BeamBank; main: BeamBank; helix: BeamBank; plasma: Column;
  wings: Wings; star: Star; mj: THREE.Group; O: THREE.Vector3; pulse: Pulse; thor: Player; iron: Player; yaw0: number;
}
const lienhopBifrost: TeamArtDef = {
  id: 'lienhop-bifrost', name: 'NGÔI SAO CHẾT · ĐẠI PHÁO BIFROST 400%', vi: 'Lồng tinh thể sấm sét · Pháp Luân cơ khí nano · cột trụ Plasma × Bifrost', style: 'tech',
  desc: 'Ironotic + Thor. Thor dẫn lôi điện vào Pháp Luân của Ironotic; quá tải 400% rồi bắn cột Plasma Hạt Nhân hợp nhất Bifrost.',
  members: [['thienco'], ['thor']], trigger: { kind: 'shot', range: 30, speed: 34 }, dmg: 160, dur: 12.6,
  col: [0xffd060, 0x58d8ff, 0x08122a], motif: { notes: [0, 3, 7, 10, 14, 19], base: 220, type: 'sawtooth' }, authoredFinish: true,
  script(s) {
    const g = s.g, t = s.t, iron = who(s, ['thienco']) ?? s.c, thor = who(s, ['thor']) ?? s.c;
    s.at(0, () => {
      const rig = bindRig(s), O = s.origin.clone(), stage = new Stage(rig, O, 1, 1); rig.hideArena(true);
      const crystal = new THREE.OctahedronGeometry(1, 0);
      const st: S3 = {
        rig, stage, O, thor, iron, pulse: new Pulse(), yaw0: 0,
        bifrost: new Column(rig, 0), cage: new BeamBank(rig, 32, 1.6), link: new BeamBank(rig, 8, 1.8), main: new BeamBank(rig, 8, 1.9), helix: new BeamBank(rig, 96, 1.7),
        plasma: new Column(rig, 2, 0xffe08a, 0x40a0ff),
        crystals: new Props(rig, crystal, new THREE.MeshStandardMaterial({ color: 0x8aa8ff, emissive: 0x4a70ff, emissiveIntensity: 1.7, flatShading: true, metalness: .2, roughness: .3 }), 9, i => (i % 2 ? 0xffe9a0 : 0xffffff)),
        wings: new Wings(rig, 0xffc050, 0x40c8ff, 4, 8), star: new Star(rig, 0xffe9a0, 0x3a7cff), mj: mjolnir(rig, 1.5),
      };
      s.vars.st = st; hush(s, 0x1c2850, .46);
      enter(s, thor, s.rel(-10, 7, 0)); enter(s, iron, s.rel(-6, -6, 0));
      s.pose(thor, P.cast, true); s.pose(iron, P.ready, true); s.pose(s.v, P.bound); st.yaw0 = thor.yaw;
      banner(s, 'BIFROST GIÁNG THẾ', 'Cầu vồng từ chín tầng trời dựng lồng tinh thể sấm sét');
      s.sfx.thunder(1.4); s.sfx.riser(2, 80, 900, 'sawtooth', .12); s.sfx.chord([0, 7, 12, 16], 147, 2.4, 'sawtooth', .05);
      s.cam({ pos: () => thor.pos.clone().addScaledVector(s.right, 6).addScaledVector(s.fwd, -6).setY(1.8), look: () => thor.pos.clone().setY(36), fov: 62, blend: .01 });
    });
    const st = s.vars.st as S3 | undefined; if (!st) return;
    const { stage, bifrost, crystals, cage, link, main, helix, plasma, wings, star, mj, O } = st;
    const pulse = st.pulse.step(s.dt, 1.7);
    const toV = s.v.center();
    const fireDir = () => { const a = star.mesh.position.clone(), d = toV.clone().sub(a).normalize(); return { a, d }; };

    /* ── camera */
    s.at(1.35, () => s.orbit(() => O.clone().setY(5), 31, 13, .6, .3, 54, .5));
    s.at(3.4, () => { banner(s, 'DẪN LÔI VÀO LÕI GIÁP', 'Thor truyền dòng điện thần thánh thẳng vào Ironotic'); shot(s, () => thor.pos.clone().addScaledVector(s.right, 4).addScaledVector(s.fwd, 2.6).setY(.8), () => thor.pos.clone().setY(thor.pos.y + 3.2), 54, .3); });
    s.at(4.5, () => s.orbit(() => iron.pos.clone().setY(iron.pos.y + 2), 12, 1.4, 3.4, .5, 50, .3));
    s.at(6.4, () => shot(s, () => iron.pos.clone().addScaledVector(V(Math.sin(iron.yaw), 0, Math.cos(iron.yaw)), -7.5).addScaledVector(s.right, 1.6).setY(iron.pos.y + 2.4), () => O.clone().setY(3), 48, .3));
    s.at(7.7, () => { banner(s, 'PHÁP LUÂN QUÁ TẢI', 'Pháp Luân và Mjölnir xoay siêu thanh'); shot(s, () => O.clone().addScaledVector(s.right, 25).addScaledVector(s.fwd, -4).setY(9), () => iron.pos.clone().lerp(O, .55).setY(5), 58, .25); });
    s.at(8.72, () => shot(s, () => toV.clone().addScaledVector(s.right, 6).addScaledVector(s.fwd, -2).setY(1.1), () => toV.clone().setY(1.3), 40, .02));
    s.at(9.5, () => shot(s, () => O.clone().addScaledVector(s.right, 20).setY(8 + (s.t - 9.5) * 4), () => O.clone().setY(3), 56, .3));
    s.at(11.3, () => shot(s, () => O.clone().addScaledVector(s.fwd, -29).setY(15), () => O.clone().setY(5), 58, .5));

    /* ── I · Bifrost beam + crystal cage */
    const grow = sm(seg(t, .4, 1.5)), bAlpha = t < 1.6 ? 1 : lerp(1, .0, seg(t, 1.8, 3.2)) * (1 - sm(seg(t, 9.2, 9.8)) * 0 );
    bifrost.span(thor.pos.clone().setY(70), thor.pos.clone(), 2.7 * (1 - .75 * seg(t, 1.8, 3.4)), grow, bAlpha * (1 - sm(seg(t, 9, 9.6))));
    s.at(.45, () => { s.sfx.thunder(2); s.sfx.shimmer(2, 1200); s.flash(.5); st.pulse.kick(1); g.fx.ring(stageFloor(thor.pos), 6, 0xffffff, .7); });
    cage.begin();
    const cg = sm(seg(t, 1.2, 2.7)) * (1 - sm(seg(t, 9.15, 9.9)));
    const apex = O.clone().setY(11.5 * Math.max(.001, cg));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + .2, base = polar(O, 8.5, a), top = polar(O, 8.5, a, 6.8 * cg);
      crystals.set(i, base.clone().setY(3.4 * cg), V(.85, 3.4 * Math.max(.001, cg), .85), undefined, undefined);
      if (cg > .02) {
        cage.push(top, polar(O, 8.5, a + TAU / 9, 6.8 * cg), .09, hsl(i / 9 + t * .1)); cage.push(top, apex, .06, hsl(i / 9 + .5 + t * .1));
        if (cg > .9 && Math.random() < .05) g.fx.bolt(top, apex, 0xffffff, .12, .4, .04, false);
      }
    }
    crystals.commit(cg > .01 ? 9 : 0); cage.end();
    s.every(1.2, 2.8, .2, i => { const a = i / 9 * TAU; g.fx.sparks(polar(O, 8.5, a, .2), 4, 0xc8e0ff, 7); s.sfx.crack(); });
    s.every(1.6, 9, .11, i => { const a = i * 1.7; g.fx.bolt(polar(O, 8.5, a, 6.8 * cg), s.vpos(1.2), i % 2 ? 0xffe9a0 : 0xb8e0ff, .12, .5, .04, false); });

    /* ── II · Thor feeds the armour */
    const IR = s.rel(-6, -6, 0);
    const lift = easeOut(seg(t, 3.6, 5.0));
    iron.pos.set(IR.x, 9.5 * lift + (lift >= 1 ? Math.sin(t * 2.4) * .3 : 0), IR.z); if (t > 3.6) s.face(iron, O);
    s.at(3.6, () => { s.pose(iron, P.float, true); s.sfx.jet(2.4); g.fx.sparks(iron.pos.clone().setY(.4), 14, 0x9fe8ff, 9); });
    s.at(5.0, () => { s.pose(iron, P.armsWide); });
    s.at(3.5, () => { s.pose(thor, P.castOne, true); });
    s.at(4.2, () => { banner(s, 'QUÁ TẢI 400%', 'Pháp Luân Cơ Khí Nano bung mở — lõi Arc Reactor vượt ngưỡng'); g.say2(iron, 'Công suất… bốn trăm phần trăm!'); s.sfx.riser(3, 90, 1800, 'sawtooth', .14); st.pulse.kick(1); s.flash(.4); });
    const open = sm(seg(t, 4.2, 6.2)), heat = seg(t, 4.4, 8.4) * 1.2, rpm = 4 + 70 * sm(seg(t, 7.6, 9)) + 8 * open;
    wings.update(iron.pos, iron.yaw, open * (1 - sm(seg(t, 10.9, 11.5))), heat, 1.35, s.dt, rpm, 1 - sm(seg(t, 11, 11.6)));
    link.begin();
    if (t > 3.5 && t < 9.2) {
      const from = hand(thor, 'R'), to = iron.pos.clone().setY(iron.pos.y + 1.45), k = seg(t, 3.5, 4.3) * (1 - sm(seg(t, 8.6, 9.2)));
      link.push(from, to, .1 + .14 * k, 0xffffff); link.push(from, to, .06 + .1 * k, 0xa0d8ff);
      if (Math.random() < .5) g.fx.bolt(from, to, Math.random() < .5 ? 0xffe9a0 : 0xb8e0ff, .1, .8, .05, true);
    }
    link.end();
    s.every(3.5, 8.8, .3, () => s.sfx.zap(2));
    s.every(3.8, 7.5, .35, () => { s.hit(.012, { sfx: 'light', power: .3 }); });
    /* the dead star charges between the wheel and the target */
    const A0 = wings.aperture(), fwdI = V(Math.sin(iron.yaw), 0, Math.cos(iron.yaw));
    const starC = A0.clone().addScaledVector(fwdI, 3.8);
    const sr = (.1 + 2.5 * sm(seg(t, 5, 8)) + Math.sin(t * 22) * .05 * seg(t, 6, 8.8)) * (1 - sm(seg(t, 9.3, 9.9)));
    star.set(starC, sr, 1, seg(t, 6.5, 8.8) * .8);
    s.every(5, 8.6, .07, () => g.fx.chargeIn(starC, Math.random() < .5 ? 0xffe9a0 : 0x60b0ff, 3, 4.6));

    /* ── III · spin up and fire */
    const spinT = seg(t, 7.6, 8.8);
    if (t >= 7.6 && t < 9.4) {
      thor.root.rotation.y = st.yaw0 + spinT * spinT * 28 + (t - 7.6) * 2;
      if (t < 8.75) { s.pose(thor, P.spin); const phi = t * (6 + 30 * spinT); mj.visible = true; mj.position.copy(thor.pos).add(V(Math.cos(phi) * 1.9, 1.7, Math.sin(phi) * 1.9)); mj.rotation.set(0, -phi, Math.PI / 2); }
    } else if (t < 7.6 && t > 3.5) { mj.visible = true; mj.position.copy(hand(thor, 'R')); mj.rotation.set(0, 0, 0); mj.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 1, .0)); }
    if (t >= 8.75 && t < 11) { mj.visible = true; mj.position.copy(hand(thor, 'R')); mj.quaternion.setFromUnitVectors(V(0, 1, 0), toV.clone().sub(mj.position).normalize()); }
    if (t >= 11) mj.visible = false;
    s.at(8.3, () => { s.slow(.3, .5); s.sfx.riser(1, 200, 3000, 'sawtooth', .18); });
    s.at(8.75, () => { s.pose(thor, P.throwFwd, true); s.pose(iron, P.palm, true); });
    s.at(8.8, () => {
      banner(s, 'CỘT TRỤ HỢP NHẤT', 'Plasma Hạt Nhân × Lôi Điện Bifrost — bốc hơi toàn bộ trận đồ'); s.flash(1); s.shake(1);
      s.sfx.beam(3, 80); s.sfx.sonic(2); s.sfx.thunder(2); s.sfx.boom(2.2); st.pulse.kick(1);
    });
    main.begin(); helix.begin();
    const fire = sm(seg(t, 8.8, 9.25)) * (1 - sm(seg(t, 10.6, 11.2)));
    if (fire > .01) {
      const { a, d } = fireDir(); let len = 70; if (d.y < -.01) len = a.y / -d.y; const end = a.clone().addScaledVector(d, len), r = (.45 + 1.7 * fire) * fire;
      main.push(a, end, r, 0xffd060); main.push(a, end, r * .62, 0x58d8ff); main.push(a, end, r * .3, 0xffffff);
      main.push(hand(thor, 'R'), toV.clone().setY(1.3), r * .55, 0xffffff); main.push(hand(thor, 'R'), toV.clone().setY(1.3), r * .3, 0xffe9a0);
      const ex = V().crossVectors(d, V(0, 1, 0)).normalize(), ey = V().crossVectors(d, ex).normalize(), n = budget(s, 24, 14);
      for (let st3 = 0; st3 < 3; st3++) {
        let prev = a.clone();
        for (let i = 1; i <= n; i++) {
          const u = i / n, phi = u * 16 + t * 28 + st3 * TAU / 3, rad = (1.2 + .5 * Math.sin(u * 7 + t * 3)) * fire * (1.4 + 1.2 * u);
          const p = a.clone().addScaledVector(d, u * len).addScaledVector(ex, Math.cos(phi) * rad).addScaledVector(ey, Math.sin(phi) * rad);
          helix.push(prev, p, .1 * fire, st3 === 0 ? 0xffc050 : st3 === 1 ? 0x70e0ff : hsl(u + t * .5)); prev = p;
        }
      }
      plasma.span(a, end, 2.6 * fire, 1, .5 * fire);
    } else plasma.span(star.mesh.position, star.mesh.position, 1, 0, 0);
    main.end(); helix.end();
    s.every(8.95, 10.8, .12, i => { s.hit(.03, { sfx: 'heavy', power: .8 }); g.fx.sparks(s.v.center(), 8, i % 2 ? 0xffe090 : 0x70d8ff, 13); st.pulse.kick(.6); });
    s.every(8.9, 10.8, .09, i => { g.fx.bolt(toV.clone().setY(.3), polar(O, 6 + Math.random() * 20, i * 2.1, .2), i % 2 ? 0xffffff : 0xffe9a0, .14, .6, .06, true); });
    s.at(9.0, () => {
      s.stop(.14); s.sfx.crack(); s.sfx.boom(2.4);
      s.vfx.shock(s.origin.clone().setY(.1), 34, 0xffd060, 1.4, { ground: true }); s.vfx.shock(s.origin.clone().setY(.12), 26, 0x58d8ff, 1.5, { ground: true, delay: .1 }); s.vfx.shock(s.vpos(1), 9, 0xffffff, .5);
      g.post.shockAt(s.vpos(1), 1, 1.2, .8); s.vfx.crater(s.origin, 9, 0x0a1830); g.world.blast(O, 18, 12); g.world.deform(O.x, O.z, 12, 1, 2.4, 'dent');
      s.vfx.particles({ at: s.vpos(1), n: 420, speed: 24, life: 1.4, colors: [0xffffff, 0xffd060], size: .16, drag: 1.8 });
      s.finish({ kb: 26, up: 6, dir: toV.clone().sub(star.mesh.position).setY(0).normalize() });
    });
    /* the blueprint vaporises into stardust */
    s.at(9.2, () => { s.vfx.particles({ at: O.clone().setY(.3), n: 520, spread: 'disc', speed: 16, life: 2.4, colors: [0xffe9a0, 0x60c0ff], size: .14, gravity: -3, drag: 1.1, radius: 12 });
      for (let i = 0; i < 9; i++) s.vfx.shards(polar(O, 8.5, i / 9 * TAU + .2, 3), 5, i % 2 ? 0xffe9a0 : 0xa8c8ff, 9, 1.6, { kind: 'crystal', emissive: 1.4 }); s.sfx.shimmer(2.4, 2000); });
    s.at(9.8, () => s.vfx.particles({ at: O.clone().setY(.2), n: 420, spread: 'up', speed: 12, life: 2.6, colors: [0xffffff, 0x60b0ff], size: .12, gravity: -1.5, drag: 1, radius: 20 }));
    s.at(10.4, () => s.vfx.particles({ at: O.clone().setY(.2), n: 360, spread: 'ring', speed: 18, life: 2.2, colors: [0xffd060, 0xff7a30], size: .13, gravity: -2, drag: 1.2 }));
    holdVictim(s, O, t < 9 ? .4 + Math.sin(t * 2.7) * .15 : s.v.pos.y);

    stage.set({ reveal: sm(seg(t, .2, 2.4)), sky: sm(seg(t, 0, 1.3)) * (1 - sm(seg(t, 12.1, 12.6))), spin: t * .8, pulse: Math.max(pulse, .25 * seg(t, 3.5, 8.8)),
      brk: seg(t, 9.1, 11.8) * .97, flash: pulse * .7, alpha: 1 - sm(seg(t, 12.2, 12.6)), pull: seg(t, 1, 3) });
    if (t > 12.2) st.rig.hideArena(false);
  },
};

/* ───────────────────────────────────────────────────────────────────────────────────────────────
 * LIÊN HỢP BA NGƯỜI — Captain War + Ironotic + Thor
 * PHÁN QUYẾT TAM HÙNG · ENDGAME CONVERGENCE                                                15.8 s
 *   I.   MỞ ĐẦU    0.0 – 4.2    Ma Trận Hologram đỏ-vàng × Tinh Vân Asgard; tám cổng gia tốc + khiên năng lượng khóa mọi chiều
 *   II.  DIỄN BIẾN 4.2 – 9.4    Khiên Vibranium & Mjölnir bật nảy qua cổng → ngôi sao 8 cánh sấm sét; Ironotic, Thor chiếm hai đỉnh trời
 *   III. CAO TRÀO  9.4 – 15.8   ba đỉnh tam giác thiên-địa đồng loạt giáng đòn → sụp đổ thành điểm kỳ dị → đại siêu tân tinh
 * ─────────────────────────────────────────────────────────────────────────────────────────────── */
interface S4 {
  rig: Rig; stage: Stage; gates: Disc[]; panels: Disc[]; roof: Disc[]; starB: BeamBank; tri: BeamBank; fleetB: BeamBank; fleet: Fleet; wings: Wings;
  sh: ReturnType<typeof shieldProp>; mjC: THREE.Group; mjT: THREE.Group; bifrost: Column; thunder: Column; core: Star; dust: Props;
  O: THREE.Vector3; N: number; pulse: Pulse; cap: Player; iron: Player; thor: Player; gatePulse: number[]; arrived: number[]; thorStart: THREE.Vector3; ironStart: THREE.Vector3;
}
const lienhopEndgame: TeamArtDef = {
  id: 'lienhop-endgame', name: 'PHÁN QUYẾT TAM HÙNG · ENDGAME CONVERGENCE', vi: 'Ma trận đỏ-vàng × tinh vân Asgard · ngôi sao 8 cánh · điểm kỳ dị · siêu tân tinh', style: 'power',
  desc: 'Captain War + Ironotic + Thor. Cổng gia tốc, ngôi sao 8 cánh sấm sét, tam giác thiên-địa rồi sụp đổ thành siêu tân tinh.',
  members: [['transon'], ['thienco'], ['thor']], strict: true, trigger: { kind: 'field', range: 18, radius: 16.5, time: .7 }, dmg: 232, dur: 15.8,
  col: [0xff4030, 0xffd060, 0x10041a], motif: { notes: [0, 4, 7, 11, 14, 19, 24], base: 262, type: 'sawtooth' }, authoredFinish: true,
  script(s) {
    const g = s.g, t = s.t, cap = who(s, ['transon']) ?? s.c, iron = who(s, ['thienco']) ?? s.c, thor = who(s, ['thor']) ?? s.c;
    s.at(0, () => {
      const rig = bindRig(s), O = s.origin.clone(), N = budget(s, 24, 14), stage = new Stage(rig, O, 2, 2); rig.hideArena(true);
      const mkDisc = (mode: 0 | 1 | 2, c1: number, c2: number, n: number) => Array.from({ length: n }, () => new Disc(rig, mode, c1, c2));
      const st: S4 = {
        rig, stage, O, N, cap, iron, thor, pulse: new Pulse(), gatePulse: new Array(8).fill(0), arrived: new Array(18).fill(0), thorStart: s.rel(-12, 7, 0), ironStart: s.rel(-12, -7, 0),
        gates: mkDisc(1, 0xffc040, 0xff3a20, 8), panels: mkDisc(2, 0xff4a30, 0xffd070, 8), roof: mkDisc(2, 0xa060ff, 0xffd070, 4),
        starB: new BeamBank(rig, 16, 1.8), tri: new BeamBank(rig, 8, 1.6), fleetB: new BeamBank(rig, N + 8, 1.8), fleet: new Fleet(rig, N), wings: new Wings(rig, 0xffc050, 0xff5a30, 4, 8),
        sh: shieldProp(rig, 0x9a50ff, 0xf0d0ff, 1.25), mjC: mjolnir(rig, 1.5), mjT: mjolnir(rig, 1.5), bifrost: new Column(rig, 0), thunder: new Column(rig, 1, 0xffffff, 0xffd060),
        core: new Star(rig, 0xe8c0ff, 0x6a20d0), dust: new Props(rig, new THREE.TetrahedronGeometry(.3), glowMat(0xffd070, 2.4), 64),
      };
      s.vars.st = st; hush(s, 0x3a0c18, .5);
      enter(s, cap, s.rel(-3.2, 0, 0)); enter(s, thor, st.thorStart); enter(s, iron, st.ironStart);
      s.pose(cap, P.guard, true); s.pose(thor, P.cast, true); s.pose(iron, P.ready, true); s.pose(s.v, P.bound);
      banner(s, 'ENDGAME CONVERGENCE', 'Ma trận hologram Công Nghệ đỏ-vàng gặp tinh vân sấm sét Asgard');
      s.sfx.riser(3, 60, 900, 'sawtooth', .13); s.sfx.chord([0, 7, 12, 19], 98, 3.2, 'sawtooth', .05); s.sfx.drum(6, .2, 70);
      s.wide(O.clone().setY(4), 40, 22, .8, 54, .01);
    });
    const st = s.vars.st as S4 | undefined; if (!st) return;
    const { stage, gates, panels, roof, starB, tri, fleetB, fleet, wings, sh, mjC, mjT, bifrost, thunder, core, O, N } = st;
    const pulse = st.pulse.step(s.dt, 1.6);
    const C = O.clone().setY(1.5);
    const GR = 19, G = (i: number) => polar(O, GR, i / 8 * TAU + Math.PI / 8, 3.2), Gg = (i: number) => G(i).setY(.8);
    const VT = O.clone().addScaledVector(s.right, 13).setY(22), VI = O.clone().addScaledVector(s.right, -13).setY(22);
    const collapse = sm(seg(t, 10.9, 12.0)), center = O.clone().setY(1.4);
    const sink = (p: THREE.Vector3) => p.lerp(center, collapse);

    /* ── camera: crane → gate fly-through → shield tracking → sky vertices → triangle → triple cut → collapse → supernova */
    s.at(1.8, () => s.orbit(() => O.clone().setY(6), 33, 15, .8, .25, 54, .6));
    s.at(3.0, () => shot(s, () => G(0).clone().add(V(0, -.9, 0)).lerp(O, .3), () => C, 54, .4));
    s.at(4.2, () => { banner(s, 'BẬT NẢY VẬN TỐC ÁNH SÁNG', 'Khiên Vibranium và Mjölnir xuyên qua tám cổng gia tốc'); shot(s, () => O.clone().add(V(Math.sin(s.t * .35) * 9, 18, Math.cos(s.t * .35) * 9 - 10)), () => C, 56, .3); });
    s.at(5.0, () => shot(s, () => O.clone().addScaledVector(s.fwd, -33).setY(10), () => O.clone().setY(11), 58, .35));
    s.at(6.7, () => { banner(s, 'TAM GIÁC THIÊN – ĐỊA', 'Ironotic và Thor chiếm hai đỉnh trời, Captain giữ lõi'); shot(s, () => O.clone().addScaledVector(s.fwd, -37).setY(13), () => O.clone().setY(10), 60, .35); });
    s.at(9.45, () => shot(s, () => VT.clone().addScaledVector(s.right, -5).setY(VT.y - 8), () => VT.clone().lerp(O, .35), 56, .05));
    s.at(10.0, () => shot(s, () => VI.clone().addScaledVector(s.right, -9).addScaledVector(s.fwd, -6).setY(VI.y + 2), () => VI.clone().lerp(O, .3), 56, .05));
    s.at(10.45, () => shot(s, () => O.clone().addScaledVector(s.fwd, -8).addScaledVector(s.right, 3).setY(1.3), () => C, () => 44 - (s.t - 10.45) * 8, .05));
    s.at(10.9, () => { banner(s, 'ĐIỂM KỲ DỊ', 'Toàn bộ cấu trúc không gian sụp đổ vào một điểm'); shot(s, () => O.clone().addScaledVector(s.right, 28).setY(7), () => center, 54, .25); });
    s.at(12.15, () => shot(s, () => O.clone().addScaledVector(s.right, 30 + (s.t - 12.15) * 7).addScaledVector(s.fwd, -6).setY(10 + (s.t - 12.15) * 3), () => O.clone().setY(8), () => 62 + (s.t - 12.15) * 7, .01));
    s.at(14.2, () => shot(s, () => O.clone().add(V(0, 38, 14)), () => O.clone().setY(2), 62, .8));

    /* ── I · gates + hex panels */
    for (let i = 0; i < 8; i++) {
      const open = sm(seg(t, 1 + i * .12, 1.7 + i * .12)), gp = st.gatePulse[i] = Math.max(0, st.gatePulse[i] - s.dt * 3);
      const pos = sink(G(i)), n = O.clone().setY(pos.y).sub(pos).normalize();
      gates[i].u.uSpin.value = t * 1.5; gates[i].set(pos, n, 2.9 * (1 + .4 * gp) * (1 - collapse), open, 1);
    }
    for (let i = 0; i < 8; i++) {
      const open = sm(seg(t, 2.2 + i * .1, 3 + i * .1)), a = i / 8 * TAU, pos = sink(polar(O, 9.5, a, 2.3));
      panels[i].u.uHit.value = .15 + pulse * .6; panels[i].set(pos, O.clone().setY(pos.y).sub(pos).normalize(), 3.8 * (1 - collapse), open, 1);
    }
    for (let i = 0; i < 4; i++) {
      const open = sm(seg(t, 3 + i * .12, 3.8 + i * .12)), pos = sink(polar(O, 4.5, i / 4 * TAU + .4, 8));
      roof[i].u.uHit.value = pulse * .6; roof[i].set(pos, C.clone().sub(pos).normalize(), 3.4 * (1 - collapse), open, 1);
    }
    s.every(1, 3.2, .35, i => { g.fx.sparks(Gg(i % 8), 5, 0xffd070, 8); s.sfx.zap(1); });
    s.at(2.4, () => { s.sfx.shimmer(2, 1000); s.sfx.thunder(1); s.shake(.3); });
    s.every(3.4, 9.3, .12, i => { const a = polar(O, 9.5, i * 1.3, 2.3), b = s.vpos(1.2); g.fx.bolt(a, b, i % 2 ? 0xffd070 : 0xff6a40, .12, .5, .04, false); });

    /* ── II · shield + hammer ricochet through the octagram {8/3} */
    const HOP = .24, T0 = 4.4;
    const seq = (k: number) => (k * 3) % 8;
    starB.begin();
    const lit = (k: number) => t > T0 + (k % 8) * HOP + HOP * .9;
    for (let k = 0; k < 8; k++) if (lit(k)) {
      const a = Gg(seq(k)), b = Gg(seq(k + 1)); sink(a); sink(b);
      const r = (.2 + .22 * Math.sin(t * 20 + k)) * (1 - collapse) * (1 - sm(seg(t, 14.8, 15.5)));
      starB.push(a, b, Math.max(.01, r), k % 2 ? 0xffd070 : 0xff5a38); starB.push(a, b, Math.max(.01, r * .4), 0xffffff);
    }
    starB.end();
    s.every(T0 + .2, 11, .07, i => { const k = i % 8; if (!lit(k) || collapse > .1) return; g.fx.bolt(Gg(seq(k)).setY(1 + Math.random()), Gg(seq(k + 1)).setY(1 + Math.random()), i % 2 ? 0xffffff : 0xffd070, .1, .7, .05, false); });
    const flyProp = (obj: THREE.Object3D, off: number, spin: number) => {
      const k = Math.floor((t - T0) / HOP);
      if (t < T0 || t > T0 + 8 * HOP + .45) { obj.visible = false; return; }
      obj.visible = true;
      if (k >= 8) { // return to its owner
        const u = clamp01((t - (T0 + 8 * HOP)) / .45), from = Gg(seq(8 + off)).setY(1.4), to = off ? hand(thor, 'R') : hand(cap, 'L');
        obj.position.copy(from).lerp(to, easeOut(u)); return;
      }
      const a = Gg(seq(k + off)), b = Gg(seq(k + off + 1)), u = (t - T0 - k * HOP) / HOP;
      obj.position.copy(a).lerp(b, u).setY(1.3 + Math.sin(u * Math.PI) * 1.4); obj.rotation.set(spin * t * 14, spin * t * 9, 0);
      const idx = off * 8 + k;
      if (u > .94 && !st.arrived[idx % 18]) { st.arrived[idx % 18] = 1; const gi = seq(k + off + 1); st.gatePulse[gi] = 1; s.vfx.shock(Gg(gi).setY(.1), 3.4, 0xffd070, .4, { ground: true }); g.fx.light(Gg(gi).setY(1.4), 0xffd080, 5, .2, 9); s.sfx.clang(1100 + gi * 90, .6); g.fx.sparks(Gg(gi).setY(1.2), 6, 0xffe0a0, 9); st.pulse.kick(.45); }
      if (u < .1) st.arrived[idx % 18] = 0;
    };
    sh.group.visible = false; mjC.visible = false;
    if (t >= T0) { flyProp(sh.group, 0, 1); flyProp(mjC, 4, -1); sh.hit(.6 + .4 * Math.sin(t * 30)); }
    s.every(T0, T0 + 8 * HOP, HOP, () => { s.hit(.01, { sfx: 'light', power: .5 }); });
    s.at(T0 - .1, () => { s.pose(cap, P.throwFwd, true); s.pose(thor, P.throwFwd, true); s.sfx.whoosh(.5, 3200, .35); });
    s.at(T0 + 8 * HOP + .5, () => { s.pose(cap, P.guard, true); s.sfx.clang(1400, 1); });
    s.at(5.9, () => { s.sfx.thunder(1.4); s.sfx.crack(); s.flash(.5); banner(s, 'NGÔI SAO 8 CÁNH', 'Sấm sét đan thành ngôi sao giam cầm kẻ địch ở tâm điểm'); });

    /* Ironotic + Thor take the sky vertices */
    const flyU = easeOut(seg(t, 5.0, 6.6)), sf = (a: THREE.Vector3, b: THREE.Vector3, k = 1) => a.clone().lerp(b, flyU * k);
    if (t > 5.0) { const tp = sf(st.thorStart, VT), ip = sf(st.ironStart, VI); thor.pos.copy(sink(tp.clone())); iron.pos.copy(sink(ip.clone())); thor.pos.y += Math.sin(t * 2.2) * .3 * flyU; iron.pos.y += Math.sin(t * 2.5) * .3 * flyU; s.face(thor, O); s.face(iron, O); }
    s.at(5.0, () => { s.pose(thor, P.float, true); s.pose(iron, P.float, true); s.sfx.jet(2); s.sfx.whoosh(.8, 1800, .3); g.fx.sparks(thor.pos.clone().setY(.4), 10, 0xb8e0ff, 9); g.fx.sparks(iron.pos.clone().setY(.4), 10, 0x9fe8ff, 9); });
    s.at(6.7, () => { s.pose(thor, P.cast); s.pose(iron, P.armsWide); st.pulse.kick(.8); });
    const mjTall = t > 6.7 && t < 12;
    mjT.visible = mjTall; if (mjTall) { mjT.position.copy(hand(thor, 'R')); mjT.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 1, 0)); }
    /* orbital cannon ring (Veronica) */
    const ringOpen = sm(seg(t, 6.5, 8.5));
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU + t * .3, p = sink(V(O.x + Math.cos(a) * 22, 27 + Math.sin(i * 1.9) * 1, O.z + Math.sin(a) * 22));
      fleet.place(i, p, center, 1.3 * ringOpen * (1 - collapse * .6));
    }
    fleet.commit(ringOpen > .01 ? N : 0);
    wings.update(iron.pos, iron.yaw, sm(seg(t, 6.6, 8.2)) * (1 - collapse), seg(t, 6.6, 9.8) * 1.1, 1.1, s.dt, 6 + 30 * sm(seg(t, 9.4, 10.4)), 1 - collapse);
    tri.begin();
    const triK = sm(seg(t, 8.0, 8.8)) * (1 - collapse) * (1 + .35 * Math.sin(t * 16));
    if (triK > .01) { const cp = O.clone().setY(1.6); tri.push(thor.pos.clone().setY(thor.pos.y + 1.4), iron.pos.clone().setY(iron.pos.y + 1.4), .14 * triK, 0xffd070); tri.push(iron.pos.clone().setY(iron.pos.y + 1.4), cp, .14 * triK, 0xff5a38); tri.push(cp, thor.pos.clone().setY(thor.pos.y + 1.4), .14 * triK, 0xb070ff); }
    tri.end();
    s.every(8.0, 10.9, .1, () => { g.fx.bolt(thor.pos.clone().setY(thor.pos.y + 1.4), iron.pos.clone().setY(iron.pos.y + 1.4), 0xffe9a0, .1, .8, .05, true); });

    /* ── III · the three strikes */
    s.at(9.4, () => { banner(s, 'PHÁN QUYẾT TAM HÙNG', 'Đại thiên lôi Bifrost · vòng đại pháo quỹ đạo · lõi động năng Vibranium'); s.pose(thor, P.slashHigh, true); s.pose(iron, P.palm, true); s.pose(cap, P.cast, true);
      s.slow(.3, .55); s.sfx.riser(1, 200, 3200, 'sawtooth', .2); });
    s.at(9.6, () => { s.flash(1); s.shake(1); s.sfx.thunder(2.4); s.sfx.beam(3, 90); s.sfx.sonic(2); s.sfx.boom(2); st.pulse.kick(1); g.post.shockAt(C, 1, 1.2, .8); });
    const strike = sm(seg(t, 9.6, 9.95)) * (1 - collapse);
    bifrost.span(thor.pos.clone().setY(thor.pos.y + 1.4), C, 2.3 * strike, strike > 0 ? 1 : 0, strike);
    thunder.span(thor.pos.clone().setY(thor.pos.y + 1.4), C, 1.0 * strike, 1, strike * .9);
    fleetB.begin();
    if (strike > .01) { for (let i = 0; i < N; i++) fleetB.push(fleet.muzzle(i), C, .24 * strike, i % 3 === 2 ? 0xffd070 : 0xff6a40);
      fleetB.push(wings.aperture(), C, .9 * strike, 0xffc050); fleetB.push(wings.aperture(), C, .4 * strike, 0xffffff); }
    fleetB.end();
    const coreR = (.6 + 1.7 * sm(seg(t, 9.6, 10.9))) * (1 - sm(seg(t, 12.0, 12.1)));
    if (t < 10.9) core.set(C, coreR * (1 + Math.sin(t * 40) * .04), 1, 0, 0);
    s.every(9.7, 10.9, .13, i => { s.hit(.03, { sfx: 'heavy', power: .9 }); g.fx.sparks(s.v.center(), 8, i % 2 ? 0xffd070 : 0xc090ff, 13); });
    s.every(9.6, 10.9, .1, i => { g.fx.bolt(C.clone().add(V(0, 7, 0)).addScaledVector(V(Math.cos(i * 2.3), 0, Math.sin(i * 2.3)), 5), C, i % 2 ? 0xffffff : 0xc090ff, .1, .7, .05, false); });

    /* collapse into the singularity */
    s.at(10.9, () => {
      s.sfx.riser(1.2, 1800, 50, 'sine', .22); s.sfx.voidHum(2.2); s.sfx.drum(4, .2, 55);
      s.vfx.particles({ at: center, n: 520, spread: 'implode', radius: 24, life: 1.15, colors: [0xffd070, 0xa060ff], size: .16 });
    });
    if (t >= 10.9 && t < 12.15) {
      const k = seg(t, 10.9, 12.0); core.set(center, lerp(2.3, 1.15, k) * (1 + Math.sin(t * 60) * .03), 1, 0, 1);
      g.post.setSingularity(center, 1 + 3.5 * k, sm(k)); g.post.warpKey('lh4', center, 1, 12, .9 * k);
    } else g.post.setSingularity(null);
    s.at(12.0, () => { s.stop(.32); s.sfx.gong(40); });
    /* supernova */
    s.at(12.15, () => {
      banner(s, 'ĐẠI SIÊU TÂN TINH', 'Điểm kỳ dị bùng nổ — mọi thứ hóa ánh sáng');
      s.flash(1); s.shake(1); s.sfx.boom(3); s.sfx.thunder(2.4); s.sfx.sonic(3); s.sfx.crack(); s.sfx.bell(262, 3); s.sfx.choir(98, 3);
      s.vfx.shock(O.clone().setY(.1), 46, 0xffffff, 1.8, { ground: true }); s.vfx.shock(O.clone().setY(.12), 38, 0xffd070, 1.9, { ground: true, delay: .1 }); s.vfx.shock(O.clone().setY(.14), 30, 0xff4a30, 2, { ground: true, delay: .2 }); s.vfx.shock(center, 14, 0xffffff, .8);
      s.vfx.particles({ at: center, n: 520, speed: 34, life: 2, colors: [0xffffff, 0xffd070], size: .2, drag: 1.4 });
      s.vfx.particles({ at: O.clone().setY(.4), n: 460, spread: 'ring', speed: 30, life: 2.2, colors: [0xffd070, 0xff3a20], size: .17, drag: 1.2 });
      g.world.blast(O, 30, 18); g.world.deform(O.x, O.z, 16, 1.3, 3, 'dent'); g.world.deform(O.x, O.z, 34, .5, 2.2, 'ring'); g.world.tint(O.x, O.z, 14, 0x301020, .9, .03);
      g.post.shockAt(center, 1, 1.3, 1); s.finish({ kb: 28, up: 16 }); st.pulse.kick(1);
    });
    if (t >= 12.15) {
      const k = seg(t, 12.15, 13.7), shock = seg(t, 12.15, 13.2);
      core.set(center, 1 + 34 * easeOut(k), 1 - sm(seg(t, 13.4, 14.8)), 1 - seg(t, 12.15, 13.6), 0);
      g.post.setShatter(shock < 1 ? shock : 0, center);
      g.post.warpKey('lh4s', center, 1, 18, .8 * (1 - k));
    }
    s.every(12.4, 14.2, .12, i => { g.fx.bolt(center, polar(O, 8 + Math.random() * 26, i * 2.2, 1 + Math.random() * 12), i % 2 ? 0xffffff : 0xffd070, .18, .7, .08, true); });
    if (t > 13.0) st.rig.hideArena(false);
    /* stardust ring */
    st.dust.commit(0);
    holdVictim(s, O, t < 12.15 ? 1.5 + Math.sin(t * 2.4) * .15 : s.v.pos.y);

    stage.set({ reveal: t < 12.15 ? sm(seg(t, .1, 2.4)) * (1 - collapse) : 0, sky: sm(seg(t, 0, 1.4)) * (1 - sm(seg(t, 14.6, 15.6))),
      spin: t * .8, pulse: Math.max(pulse, .3 * seg(t, 3, 9.4)), flash: pulse * .8, alpha: 1,
      white: t >= 12.15 ? 1 - sm(seg(t, 12.15, 13.9)) : collapse * .0, pull: seg(t, 9.6, 12) });
  },
};

export const TRIO_COMBOS = [lienhopBifrost, lienhopEndgame];
void easeIn;
