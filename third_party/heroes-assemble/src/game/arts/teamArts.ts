import { universalRelay } from './universalRelay';
import { umiThonos } from './umiThonos';
import { ADMIRAL_ARTS } from './admiral';
import { PAIR_COMBOS } from './avengers/pairs';
import { TRIO_COMBOS } from './avengers/trio';
import { CUUKIEM_V1 } from './cuuKiem';
import { haiquan as haiquanNew } from './haiquan';
import { thienDinhArt } from './thienDinh';
import { taijiScript, TAIJI_DUR } from './taiji';
import { relayTrio } from './relayTrio';
import { SONGKIEM_V2 } from './songKiem';
import { TRIMURTI_ARTS } from './trimurtiArts';
import { ironZenkuCombo } from './comboIronZenku';
import { NORSE_COMBOS } from './norseCombos';
import { songHungScript, SONGHUNG_V2 } from './songhung/script';
import { garouTatzumaki } from './garouTatzumakiCombo';
import * as THREE from 'three';
import { phongloScript, PHONGLO_DUR } from './phongloCombo';
import { lienhop } from './lienHop';
import { P, type ArtScene, type TeamArtDef } from './director';
import { V, lerp, ease, easeIn, easeOut, build, hush } from './kit';
import { cover, hand, stageFloor, tip } from './blocking';
import type { ShivaModel } from '../shivaModel';
import type { VishnuModel } from '../vishnuModel';
import type { TranSonModel } from '../transonModel';
import type { ThienCoModel } from '../thiencoModel';
import type { Player } from '../player';
import type { Pose } from '../rig';
import type { CharId } from '../roster';
import { audio } from '../audio';

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: CharId[]) => cast(s).find(p => ids.includes(p.char));
/** Bring a real participant to their mark. Reveal at the mark, not at the bench. */
function enter(s: ArtScene, p: Player | undefined, at: THREE.Vector3) {
  if (!p) return;
  s.place(p, at, s.origin);
  if (!p.root.visible) { s.show(p, true, false); s.g.fx.dustPuff(stageFloor(at), s.full ? 5 : 3, 0xb5a78e, .62); }
}

// Keep Thor's original floor mark so the burst/collider interaction doesn't move.
const MJOLNIR_CONTACT: Pose = { ...P.slam, P: [0, -.333, 0] };
const HAMMER_COIL: Pose = { ...P.slashHigh, chest: [-.26, .17, -.09], elbowR: [-.78, 0, 0], handR: [1.4, -.08, 0] };
const HAMMER_DROP: [number, Pose][] = [[0, HAMMER_COIL], [.19, P.dive], [.34, MJOLNIR_CONTACT], [.4, MJOLNIR_CONTACT]];
const SPEAR_DROP: [number, Pose][] = [[0, P.slashHigh], [.18, P.dive], [.37, P.thrust], [.4, P.slam]];

/* RAGNARÖK — Loki binds a target, Odin pins it, Thor takes the open lane.
 * The slam is visible during its original stop; the basin moves afterwards. */
const ragnarok: TeamArtDef = {
  id: 'ragnarok', name: 'RAGNARÖK · CHƯ THẦN HỘI TỤ', vi: 'Ảo ảnh trói buộc · Thương thần ghim chặt · Sấm sét kết thúc', style: 'magic',
  desc: 'Hai hoặc ba vai Bắc Âu: Thor, Odin, Loki. Đầy đủ: vây → ghim → giáng.', members: [['thor'], ['odin'], ['loki']],
  trigger: { kind: 'field', range: 12, radius: 12, time: 0.6 }, dmg: 145, dur: 7.6, col: [0x38b6ff, 0xffd060, 0x061428], authoredFinish: true,
  motif: { notes: [0, 5, 7, 12, 15, 19], base: 147, type: 'sawtooth' },
  script(s) {
    const thor = who(s, ['thor']), odin = who(s, ['odin']), loki = who(s, ['loki']);
    const binder = loki ?? odin!, pin = odin ?? loki!, striker = thor ?? s.c;
    const emerald = 0x43b47c, frost = 0x7eb7de;
    s.at(0, () => {
      hush(s, 0x8090c0, .38);
      if (s.full) s.vfx.dome(s.origin, 40, 0x5070a0, 0x0a0a18, 7.6, 'rune', { grow: .8, opacity: .12 });
      enter(s, loki, s.rel(3, 3, 0)); enter(s, odin, s.rel(-8, -4, 0)); enter(s, thor, s.rel(-8, 4, 0));
      s.pose(s.v, P.bound); s.pose(binder, P.guard);
      cover(s, () => [...cast(s), s.v], { yaw: 1.6, radius: 14.2, rise: 4.8, fov: 52 });
    });
    s.at(.4, () => {
      s.pose(binder, loki ? P.cross : P.castOne, true);
      const from = tip(binder); const color = loki ? emerald : frost;
      s.vfx.glyph(stageFloor(s.origin), 3.8, color, loki ? 'wave' : 'rune', 2, { spin: .38 });
      if (loki) {
        const n = s.full ? 3 : 2;
        for (let i = 0; i < n; i++) {
          s.vfx.replica(loki, color, 1.28, { opacity: .36, scale: loki.root.scale.x, upd: (r, a) => {
            const u = ease(Math.min(1, a * 2.4)), angle = i * Math.PI * 2 / n + a * 2.1;
            r.position.copy(loki.pos).lerp(s.origin.clone().add(V(Math.cos(angle) * (4.0 - 2.75 * u), 0, Math.sin(angle) * (4.0 - 2.75 * u))), u);
            r.lookAt(s.origin);
          } });
        }
        s.sfx.motif([0, 6, 12], 330, 'triangle', .11, .07);
      } else {
        for (const side of [-1, 1]) s.vfx.beam(from, s.rel(.2, 1.35 * side, .17), .065, 0xbddef8, frost, .86, { style: 'spiral', grow: .18 });
        s.sfx.bell(516, 1.05);
      }
      cover(s, () => [binder, s.v], { yaw: 1.48, radius: 8.8, rise: 2.65, fov: 49, margin: .75 });
    });
    s.every(.6, 1.8, .25, i => {
      if (i % 2 === 0) s.pose(s.v, i % 4 === 0 ? P.bound : P.hurt);
      s.hit(.03, { sfx: 'light', power: .3 });
    });
    s.at(1.68, () => {
      s.pose(pin, P.throwBack); s.sfx.whoosh(.24, 1750, .15);
      cover(s, () => [pin, s.v], { yaw: 1.24, radius: 9.4, rise: 2.4, fov: 49, blend: .24 });
    });
    s.at(1.9, () => {
      const w = pin.m.swords[0]?.group;
      s.pose(pin, P.throwFwd, true);
      const from = tip(pin), col = odin ? frost : emerald, len = odin ? 3.1 : 1.3;
      const shaft = from.clone(), end = s.vpos(1.3), dir = end.clone().sub(from).normalize();
      if (odin && w) { const visible = w.visible; s.onExit(() => { w.visible = visible; }); w.visible = false; }
      s.vars.pinProp = s.vfx.solid((m, gl) => build.spear(m, gl, len), odin ? 0x85929c : 0x153b2e, col, 1.38, o => {
        shaft.copy(from).lerp(s.vpos(1.3), easeIn(THREE.MathUtils.clamp((s.t - 1.9) / .30, 0, 1)));
        o.position.copy(shaft).addScaledVector(dir, -(len * .5 + .75)); o.lookAt(o.position.clone().add(dir));
      }, .58);
      for (let i = 0; i < 3; i++) {
        const mark = from.clone().lerp(end, .31 + i * .21);
        s.vfx.glyph(mark, .9 - i * .14, col, 'rune', 1.4 - i * .13, { vertical: true, face: dir, delay: .05 + i * .053, spin: .45 });
      }
      s.sfx.whoosh(.35, odin ? 2800 : 1850, .22);
    });
    s.at(2.2, () => {
      s.vfx.shock(s.vpos(1.3), 2, odin ? frost : emerald, .3); s.sfx.bell(440, .92);
      s.hit(.2, { sfx: 'huge', power: 1.2 }); s.v.pos.y = 1.5; s.pose(s.v, P.bound, true);
    });
    s.at(2.8, () => {
      s.pose(striker, HAMMER_COIL); s.sfx.thunder(.72);
      if (odin === striker && odin.m.swords[0]) {
        // The rune keeps the pin when Odin must take the finisher himself.
        // Hand off from the thrown prop to the real spear before his lift.
        s.g.fx.expireTimed(s.vars.pinProp as THREE.Object3D);
        odin.m.swords[0].group.visible = true;
        s.vfx.beam(s.vpos(1.3), hand(odin), .065, frost, 0xb8deee, .20, { grow: .085, style: 'spiral' });
      }
      cover(s, () => [striker, s.v], { yaw: 1.09, radius: 17.8, rise: 3.7, fov: 58, blend: .44 });
    });
    s.span(2.8, 4.4, u => {
      s.place(striker, s.origin.clone().addScaledVector(s.fwd, -4)); striker.pos.y = easeOut(u) * 16;
      striker.root.rotation.y = striker.yaw + Math.sin(u * Math.PI * 2) * .55;
    });
    s.every(2.8, 4.9, .35, i => {
      if (!s.full && i % 2) return;
      const a = i * 2.39996, r = 11 + i % 3 * 3;
      const at = s.origin.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
      s.g.fx.bolt(at.clone().add(V(-2, 19, 1)), at, frost, .20, .48, .049, false);
    });
    s.at(4.4, () => {
      s.pose(striker, HAMMER_COIL, true); s.sfx.riser(.9, 125, 1150, 'sawtooth', .11);
      const head = tip(striker);
      for (const side of [-1, 1]) s.g.fx.bolt(head.clone().add(V(side * 3.8, 6, -2)), head, frost, .20, .52, .05, false);
      cover(s, () => [striker, tip(striker)], { yaw: 1.58, radius: 6.6, rise: .9, fov: 46, blend: .21 });
      if (odin && odin !== striker) s.pose(odin, P.ready);
      if (loki && loki !== striker) s.pose(loki, P.cross);
    });
    s.at(5.05, () => {
      cover(s, () => [striker, s.v, tip(striker), stageFloor(s.origin)], { yaw: 1.36, radius: 9.2, rise: 2.75, fov: 49, blend: .15 });
    });
    s.span(5.3, 5.7, u => {
      s.place(striker, s.rel(lerp(-4, -.9, easeIn(u)), 0, lerp(16, 0, easeIn(u))), s.origin);
      s.animate(striker, thor ? HAMMER_DROP : SPEAR_DROP, .4 * u, true);
      s.v.pos.y = lerp(1.5, 0, u);
    });
    s.at(5.33, () => {
      if (loki && loki !== striker) s.place(loki, s.rel(1, 5, 0), s.origin);
      s.sfx.whoosh(.34, 1280, .21);
      s.vfx.edge(() => hand(striker), () => tip(striker), thor ? 0x77bee6 : odin === striker ? frost : emerald, .47);
    });
    s.at(5.6, () => {
      // Move inside the wing positions for the last part of the downswing.
      // Loki stays on his original mark, outside the line to the hammer.
      cover(s, () => [striker, s.v, tip(striker), stageFloor(s.origin)], { yaw: .98, radius: 5.8, rise: 1.4, fov: 48, blend: .10 });
    });
    s.at(5.7, () => {
      const g = s.g;
      s.pose(striker, thor ? MJOLNIR_CONTACT : P.slam, true);
      const at = stageFloor(thor ? tip(thor) : s.origin);
      s.vars.contact = at;
      s.stop(.10); s.shake(.46); s.flash(.14);
      s.sfx.crack(); g.fx.sparks(at, 7, 0xd5efff, 7);
      // Arm the surface response and break colliders on the original tick,
      // including on a final KO. The surface front advances on simulation time.
      g.world.deform(at.x, at.z, 7.4, 1.12, 2.8, 'dent');
      g.world.deform(at.x, at.z, 19, .45, 1.45, 'ring');
      g.world.tint(at.x, at.z, 8.6, 0x192e48, .92, .035);
      g.world.blast(at, 14, 9);
      let echoed = false;
      const cue = new THREE.Group(); cue.visible = false;
      // No callback depends on the Art still being active after a lethal blow.
      g.fx.addTimed(cue, .13, (_, dt) => {
        if (dt <= 0 || echoed) return;
        echoed = true;
        g.fx.crack(at, 6.4, 0x7bbdea);
        g.fx.ring(at, 5.5, 0xdff5ff, .44); g.fx.ring(at, 16, 0x4db8ff, .92);
        g.fx.dustPuff(at, s.full ? 12 : 6, 0xb8a890, 1.7);
        if (s.full) g.fx.light(at.clone().setY(1.5), 0xa8dfff, 4, .27, 8.5);
        s.sfx.boom(.95); if (thor) s.sfx.thunder(.73); else s.sfx.bell(280, .83);
      }, .035);
      s.finish({ kb: 10, up: 13 });
    });
    s.at(5.86, () => {
      const at = s.vars.contact as THREE.Vector3;
      s.wide(() => at.clone().setY(2.0), 16, 6.7, 1.36, 54, .33);
      if (s.full) for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + .32;
        s.g.fx.bolt(at.clone().add(V(Math.cos(a) * 2.8, .15, Math.sin(a) * 2.8)), at.clone().add(V(Math.cos(a) * 11, .22, Math.sin(a) * 11)), frost, .23, .37, .045, false);
      }
    });
    s.at(6.2, () => s.pose(striker, P.ready));
  },
};

/* TRIMURTI — a moving lotus lattice, a captured chakra orbit, a point of release.
 * In pairs, a present fighter picks up the missing role. No invisible caster. */
const LOTUS_OFFER: Pose = { ...P.palm, chest: [.12, 0, 0], armL: [-1.26, -.45, .38], armR: [-1.26, .45, -.38], P: [0, -.18, .04] };
const THIRD_EYE: Pose = { ...P.ready, chest: [-.14, 0, 0], spine: [-.08, 0, 0], head: [.17, 0, 0], P: [0, -.13, 0] };
const trimurti: TeamArtDef = {
  id: 'trimurti', name: 'TRIMURTI · TAM THẦN NHẤT THỂ', vi: 'Sáng tạo — Bảo hộ — Hủy diệt', style: 'magic',
  desc: 'Brahma + Vishnu + Shiva (2 trong 3): vòng luân hồi của vũ trụ.', members: [['brahma'], ['vishnu'], ['shiva']],
  trigger: { kind: 'field', range: 12, radius: 12, time: 0.6 }, dmg: 145, dur: 7.6, col: [0xffc43a, 0xff6a1a, 0x1a1000],
  motif: { notes: [0, 4, 7, 11, 12, 16], base: 196, type: 'triangle' },
  script(s) {
    const br = who(s, ['brahma']), vi = who(s, ['vishnu']), sh = who(s, ['shiva']);
    const maker = br ?? vi!, keeper = vi ?? br!, breaker = sh ?? vi!;
    const center = () => s.v.center();
    const eye = () => sh ? (sh.m as ShivaModel).thirdEye.getWorldPosition(V()) : hand(breaker);
    const lattice = br ? 0xf3a185 : 0x9cbff7, gold = 0xffc44c;
    s.at(0, () => {
      s.pose(s.v, P.bound); enter(s, br, s.rel(0, -8, 0)); enter(s, vi, s.rel(0, 8, 0)); enter(s, sh, s.rel(-9, 0, 0));
      s.pose(maker, P.guard); if (keeper !== maker) s.pose(keeper, P.ready); if (breaker !== keeper) s.pose(breaker, THIRD_EYE);
      cover(s, () => [...cast(s), s.v], { yaw: 2.48, radius: 17, rise: 7.5, fov: 54, blend: .32 });
      s.sfx.gong(98); s.vfx.glyph(stageFloor(s.origin), 6.9, 0xc8954c, 'petal', 7.4, { spin: .16 });
    });
    s.at(.4, () => {
      s.pose(maker, LOTUS_OFFER, true);
      const from = hand(maker).lerp(hand(maker, 'L'), .5), n = 8;
      s.vfx.solid(m => {
        const g = new THREE.Group(), geo = new THREE.OctahedronGeometry(.50, 0);
        for (let i = 0; i < n; i++) g.add(new THREE.Mesh(geo, m));
        return g;
      }, br ? 0x8e543d : 0x3c5988, lattice, 4.2, o => {
        o.children.forEach((p, i) => {
          const a = i * Math.PI * .25 + s.t * .27, u = ease(THREE.MathUtils.clamp((s.t - .4 - i * .075) / .52, 0, 1));
          const close = THREE.MathUtils.clamp((s.t - 3.65) / .8, 0, 1);
          const r = (2.25 + .15 * Math.sin(s.t * 3 + i)) * (1 - .47 * close);
          const rest = s.origin.clone().add(V(Math.cos(a) * r, .65 + (i % 2) * .5, Math.sin(a) * r));
          p.position.copy(from).lerp(rest, u); p.position.y += 1.6 * Math.sin(u * Math.PI);
          p.rotation.set((1 - u) * -.55 + .22, -a, .18 * Math.sin(i * 2.1));
          p.scale.set(.54 * u, (1.65 + i % 2 * .35) * u, .48 * u).multiplyScalar(1 - close * .93);
        });
      }, .38);
      s.sfx.shimmer(.8, br ? 1600 : 1250);
      cover(s, () => [maker, s.v], { yaw: 1.95, radius: 10.8, rise: 2.9, fov: 49, blend: .32, margin: .85 });
    });
    s.every(.6, 2.2, .3, i => {
      if (i % 2 === 0) s.pose(s.v, i % 4 === 0 ? P.hurt : P.bound);
      s.hit(.03, { sfx: 'light', power: .3 });
    });
    s.at(1.84, () => { s.pose(keeper, P.throwBack); s.sfx.whoosh(.23, 2650, .16); });
    s.at(2.0, () => {
      s.pose(keeper, P.throwFwd, true);
      const from = vi ? (vi.m as VishnuModel).chakraSpin.getWorldPosition(V()) : hand(keeper), n = vi ? 4 : 3;
      s.vfx.solid((m, gl) => {
        const g = new THREE.Group();
        for (let i = 0; i < n; i++) g.add(build.disc(m, gl, vi ? .54 : .44, 8));
        return g;
      }, 0x80552a, gold, 2.68, o => {
        o.children.forEach((d, i) => {
          const t = s.t - 2, ang = i * Math.PI * 2 / n + t * (4.6 + t), u = easeOut(THREE.MathUtils.clamp((t - i * .095) / .52, 0, 1));
          const pull = ease(THREE.MathUtils.clamp((t - 1.9) / .7, 0, 1));
          const r = 2.8 - pull * 1.65;
          const orb = center().add(V(Math.cos(ang) * r, .3 + Math.sin(ang + i * .25) * .95, Math.sin(ang) * r));
          d.position.copy(from).lerp(orb, u); d.lookAt(center().add(V(0, i % 2 ? 1 : -.7, 0))); d.rotateZ(t * 6);
          d.scale.setScalar(u * (1 - pull * .92));
        });
      }, .43);
      s.sfx.chord([0, 4, 7], 294, 1.7, 'triangle', .045);
      cover(s, () => [keeper, s.v, maker], { yaw: 1.07, radius: 12.2, rise: 3.25, fov: 50, blend: .4 });
    });
    s.every(2.0, 4.2, .15, i => {
      s.hit(.025, { sfx: 'light', power: .3 });
      if (i % 2 === 0) s.sfx.slash(1.45);
    });
    s.at(4.3, () => {
      s.face(sh ?? s.c, s.origin); s.pose(breaker, sh ? THIRD_EYE : LOTUS_OFFER, true);
      s.slow(.3, .6); s.grade(0xffdcc0, .19);
      s.vfx.orb(eye, sh ? .13 : .29, sh ? 0xffad4d : gold, 0xb95021, .85, { style: 2, grow: .3, shrink: true });
      s.sfx.drum(3, .19, 82);
      cover(s, () => [breaker, s.v, eye()], { yaw: 1.85, radius: 9.6, rise: 1.25, fov: 46, blend: .27 });
    });
    s.at(5.0, () => {
      const at = eye(), to = center();
      s.vfx.beam(at, to, sh ? .27 : .34, 0xffa447, 0xb23c13, .91, { style: sh ? 'fire' : 'spiral', grow: .085 });
      s.vfx.shock(to, 2.6, 0xe5a042, .63, { r0: .35 });
      s.pose(s.v, P.hurt); s.sfx.beam(.88, sh ? 85 : 126);
    });
    s.every(5.0, 5.9, .1, i => { s.hit(.03, { sfx: 'light', power: .4 }); if (i % 3 === 0) s.pose(s.v, i % 2 ? P.bound : P.hurt); });
    s.at(6.0, () => {
      const at = stageFloor(s.origin);
      s.flash(.18); s.stop(.15); s.vfx.crater(at, 8, 0x402000);
      s.vfx.shock(at, 14, 0xe39342, .63, { ground: true, r0: .45 });
      s.vfx.shards(center(), s.full ? 26 : 13, 0xe09358, 7, 1.7, { kind: 'petal', emissive: 0xdf8950 });
      if (s.full) s.g.fx.light(center(), 0xffb852, 5, .27, 7.5);
      s.sfx.crack(); s.sfx.boom(1.45); s.sfx.bell(523, 1.6);
      s.finish({ kb: 10, up: 12 });
      cover(s, () => [breaker, s.v, at], { yaw: 1.55, radius: 13, rise: 4.25, fov: 52, blend: .3 });
    });
  },
};

/* SONG HÙNG — Red Hare and the Azure Dragon cross at the opposite shoulders. */
const songhungLegacy: TeamArtDef = {
  id: 'songhung', name: 'SONG HÙNG · XÍCH THỐ THANH LONG', vi: 'Hai dũng tướng Tam Quốc, một chữ thập định càn khôn', style: 'weapon',
  desc: 'Quan Vũ + Lubo: kỵ binh lửa và rồng xanh giao nhau.', members: [['quanvu'], ['chienthan']],
  trigger: { kind: 'rush', range: 24, speed: 42 }, dmg: 140, dur: 7.0, col: [0x2dffb0, 0xff6a2a, 0x0a0a06],
  motif: { notes: [0, 2, 7, 12, 14, 19], base: 165, type: 'sawtooth' },
  script(s) {
    const qv = who(s, ['quanvu']) ?? s.c, lb = who(s, ['chienthan']) ?? s.c;
    s.at(0, () => { s.pose(s.v, P.hurt); enter(s, qv, s.rel(-18, -10, 0)); enter(s, lb, s.rel(18, 10, 0)); audio.warHorn(); cover(s, () => [qv, lb, s.v], { yaw: 1.7, radius: 21, rise: 8, fov: 53 }); s.vfx.solid((m, gl) => build.horse(m, gl), 0x8a1a08, 0xff6a2a, 2.6, (o) => { o.position.copy(lb.pos).setY(0); o.rotation.y = lb.yaw; }, 0.8); });
    s.span(0.3, 2.3, u => { const k = ease(u); s.place(qv, s.rel(-18 + 36 * k, -10 + 20 * k, 0)); s.face(qv, s.rel(18, 10, 0)); s.place(lb, s.rel(18 - 36 * k, 10 - 20 * k, 0)); lb.pos.y = 1; s.face(lb, s.rel(-18, -10, 0)); s.pose(qv, P.slashSide); s.pose(lb, P.slashBack); if (Math.random() < 0.5) { s.g.world.tint(lb.pos.x, lb.pos.z, 0.8, 0xff4010, 1, 0.03); s.g.world.tint(qv.pos.x, qv.pos.z, 0.8, 0x0a6040, 1, 0.03); } });
    s.at(0.3, () => { s.vfx.edge(() => hand(qv), () => tip(qv), 0x4ba97f, 2.2); s.vfx.edge(() => hand(lb), () => tip(lb), 0xd47545, 2.2); s.vfx.serpent((u, a) => tip(qv).add(V(0, Math.sin(u * 8 + a * 20) * .6, 0)).add(s.fwd.clone().multiplyScalar(-u * 8)), 0x2dffb0, 0xffd060, 2.0, { n: 22, size: 0.9, horns: true }); s.sfx.roar(1.4); cover(s, () => [qv, lb, s.v], { yaw: 1.32, radius: 11.8, rise: 3.45, fov: 51, blend: .4 }); });
    s.at(1.3, () => { s.stop(0.1); s.flash(0.8); s.vfx.crescent(s.vpos(1.2), Math.atan2(1, 1), 0.4, 5, 0x2dffb0, 0x02180e, 0.5, { pitch: 0 }); s.vfx.crescent(s.vpos(1.2), Math.atan2(-1, 1), -0.4, 5, 0xff6a2a, 0x1a0602, 0.5, { pitch: 0 }); s.sfx.slash(0.7); s.sfx.boom(1); s.hit(0.3, { sfx: 'huge', power: 1.3 }); });
    s.span(1.3, 2.3, u => { s.v.pos.y = Math.sin(u * Math.PI) * 4 + u * 2; s.v.root.rotation.y += 0.3; });
    s.span(2.6, 3.6, u => { s.place(qv, s.origin.clone().addScaledVector(s.right, 2.5)); qv.pos.y = Math.sin(u * Math.PI * 0.5) * 8; s.place(lb, s.origin.clone().addScaledVector(s.right, -2.5)); lb.pos.y = Math.sin(u * Math.PI * 0.5) * 8; s.pose(qv, P.slashHigh); s.pose(lb, P.slashHigh); s.face(qv, s.origin); s.face(lb, s.origin); s.v.pos.y = lerp(4, 6, u); });
    s.at(2.6, () => { cover(s, () => [qv, lb, s.v], { yaw: 1.73, radius: 10.5, rise: 3.7, fov: 49, blend: .27 }); s.sfx.riser(1, 150, 1200, 'sawtooth', 0.14); });
    s.span(3.8, 4.2, u => { qv.pos.y = lerp(8, 0, easeIn(u)); lb.pos.y = lerp(8, 0, easeIn(u)); s.v.pos.y = lerp(6, 0, easeIn(u)); s.animate(qv, [[0, P.slashHigh], [1, P.slashDown]], u, true); s.animate(lb, [[0, P.slashHigh], [1, P.slashDown]], u, true); });
    s.at(4.2, () => { s.flash(1); s.stop(0.15); for (const [cc, r] of [[0x2dffb0, 0.8], [0xff6a2a, -0.8]] as [number, number][]) s.vfx.crescent(s.vpos(1), Math.atan2(s.fwd.x, s.fwd.z) + r, Math.PI / 2, 9, cc, 0x000000, 0.6, { pitch: 0, width: 0.1 }); for (let i = -1; i <= 1; i += 2) for (let k = 0; k < 8; k++) { const d = s.fwd.clone().applyAxisAngle(V(0, 1, 0), i * Math.PI / 4); const p = s.origin.clone().addScaledVector(d, (k - 4) * 4); s.g.world.tint(p.x, p.z, 1.2, i > 0 ? 0x0a6040 : 0x601000, 1, 0.01); if (s.full && k % 2) s.vfx.pillar(p, .32, 4, i > 0 ? 0x2dffb0 : 0xff6a2a, 0x000000, 0.6, i > 0 ? 'spiral' : 'fire', Math.abs(k - 4) * 0.05); } s.vfx.crater(s.origin, 8, 0x302010); s.sfx.crack(); s.sfx.boom(1.35); s.sfx.roar(.64); s.finish({ kb: 11, up: 12 }); s.wide(() => s.origin.clone().setY(2), 22, 7, 1.4, 60, 0.4); });
  },
};

/* SONG KIẾM TUYỆT THẾ — Zoru's nine flash cuts open the guard; Leehawk's single black cut ends it. */
const songkiem: TeamArtDef = {
  id: 'songkiem', name: 'SONG KIẾM TUYỆT THẾ', vi: 'Chín nhát Tam Kiếm · Một nhát Hắc Đao', style: 'weapon',
  desc: 'Zoru + Leehawk: kiếm sĩ mạnh nhất và người kế thừa.', members: [['kaito'], ['mihawk']],
  trigger: { kind: 'rush', range: 22, speed: 44 }, dmg: 140, dur: 6.8, col: [0x58d8ff, 0xff2448, 0x0c0207],
  motif: { notes: [0, 7, 12, -5, 0], base: 247, type: 'sawtooth' },
  script(s) {
    const z = who(s, ['kaito']) ?? s.c, m = who(s, ['mihawk']) ?? s.c;
    s.at(0, () => { enter(s, m, s.rel(-14, 0, 0)); s.pose(m, P.stand); s.v.pos.y = 2; s.orbit(() => s.origin.clone().setY(2), 12, 3, 0.4, 1.0, 54, 0.3); });
    s.every(0.2, 2.4, 0.24, i => { const a = i * 2.79, to = s.origin.clone().add(V(Math.cos(a) * 7, 1 + (i % 3), Math.sin(a) * 7)); const from = z.pos.clone().setY(z.pos.y + 1); s.place(z, to.clone().setY(0)); z.pos.y = to.y - 1; s.face(z, s.v.pos); s.pose(z, [P.slashSide, P.slashBack, P.slashHigh][i % 3], true); if (i % 3 === 0) s.afterimage(z, 0x70bbd1, .13); s.vfx.beam(from, to, 0.08, 0x58d8ff, 0x0a1838, 0.6, { style: 'light' }); s.vfx.crescent(s.vpos(1), Math.random() * 6, Math.random() * 6, 2.2, 0x58d8ff, 0x0a1838, 0.25, { pitch: Math.random() - 0.5 }); s.sfx.slash(1.2); s.hit(0.04, { sfx: 'light', power: 0.5 }); });
    s.at(2.6, () => { s.place(z, s.rel(5, 2, 0), s.origin); z.pos.y = 0; s.pose(z, P.sheathe); hush(s, 0x9fa6be, .32); s.g.darkA = .22; s.pose(m, P.slashHigh); cover(s, () => [z, m, s.v], { yaw: 1.42, radius: 12, rise: 2.6, fov: 49, blend: .28 }); s.sfx.riser(0.8, 90, 900, 'sawtooth', 0.14); s.say('Kiếm của ngươi đã đủ sắc. Giờ xem ta.'); });
    s.at(3.37, () => {
      s.vfx.edge(() => hand(m), () => tip(m), 0xcb4762, .37);
      s.vfx.edge(() => hand(z), () => tip(z), 0x72b9dd, .37);
    });
    s.span(3.42, 3.6, u => {
      s.animate(m, [[0, P.slashHigh], [1, P.slashDown]], u, true);
      s.animate(z, [[0, P.sheathe], [1, P.slashSide]], u, true);
    });
    s.at(3.6, () => { s.pose(m, P.slashDown, true); s.pose(z, P.slashSide, true); s.stop(0.16); s.flash(1); s.sfx.click(); s.vfx.crescent(s.vpos(1.2), Math.atan2(s.fwd.x, s.fwd.z) + Math.PI / 2, Math.PI / 2, 10, 0xff2448, 0x0c0207, 0.7, { pitch: 0, width: 0.08 }); s.vfx.crescent(s.vpos(1.2), Math.atan2(s.fwd.x, s.fwd.z), 0, 9, 0x58d8ff, 0x0a1838, 0.7, { pitch: -Math.PI / 2, width: 0.08 }); s.vfx.beam(s.rel(-34, 0, 0.05), s.rel(34, 0, 0.05), 0.14, 0xff2448, 0x0c0207, 2.4, { style: 'void' }); s.vfx.beam(s.rel(0, -34, 0.05), s.rel(0, 34, 0.05), 0.14, 0x58d8ff, 0x0a1838, 2.4, { style: 'light' }); s.sfx.slash(0.6); s.hit(0.25, { sfx: 'huge', power: 1.4 }); });
    s.at(3.82, () => s.wide(() => s.origin.clone().setY(1), 18, 9, 1.42, 49, .42));
    s.every(3.7, 4.6, 0.06, i => { const p = i % 2 ? s.rel((i - 7) * 4, 0, 0) : s.rel(0, (i - 7) * 4, 0); if (s.full || i % 3 === 0) s.vfx.pillar(p, .39, 5.3, i % 2 ? 0xff2448 : 0x58d8ff, 0x000000, 0.7, i % 2 ? 'void' : 'light'); s.g.world.tint(p.x, p.z, 1.2, 0x200010, 1, 0.01); });
    s.at(4.7, () => { s.vfx.crater(s.origin, 7, 0x200010); s.vfx.shock(stageFloor(s.origin), 10, 0x92bed1, .6, { ground: true }); s.sfx.boom(2); s.finish({ kb: 13, up: 11 }); s.wide(() => s.origin.clone().setY(2), 20, 6, 1.2, 58, 0.4); });
  },
};

/* PHONG LÔI SONG TINH — the spiral orb and the lightning blade meet in one point. */
export const phongloLegacy: TeamArtDef = {
  id: 'phonglo', name: 'PHONG LÔI SONG TINH', vi: 'Tinh hoàn xoáy ốc gặp lôi đao — âm dương hợp nhất', style: 'magic',
  desc: 'Noruta + Saseke: hai nhẫn giả định mệnh hợp lực.', members: [['naruto'], ['sasuke']],
  trigger: { kind: 'rush', range: 22, speed: 42 }, dmg: 142, dur: 6.8, col: [0xffac58, 0xa595ff, 0x0a0614],
  motif: { notes: [0, 4, 7, 1, 6, 12], base: 330, type: 'triangle' },
  script(s) {
    const n = who(s, ['naruto']) ?? s.c, k = who(s, ['sasuke']) ?? s.c;
    s.at(0, () => { s.pose(s.v, P.hurt); enter(s, n, s.rel(-6, -5, 0)); enter(s, k, s.rel(-6, 5, 0)); s.pose(n, P.castOne); s.pose(k, P.point); s.vfx.orb(() => hand(n).lerp(hand(n, 'L'), .5), .58, 0xb0d7e7, 0x6ad8ff, 3.32, { style: 1, grow: 0.8 }); s.vfx.orb(() => hand(k), .46, 0xc8bfe9, 0xa595ff, 3.32, { style: 3 }); s.sfx.riser(1.6, 200, 1600, 'sawtooth', 0.12); s.wide(() => s.origin.clone().addScaledVector(s.fwd, -4).setY(1.5), 14, 2, Math.PI, 54, 0.4); });
    s.every(0, 2.4, 0.06, () => { const h = hand(k); s.g.fx.bolt(h, h.clone().add(V((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3)), 0xa595ff, 0.1, 0.6, 0.05); });
    s.span(2.6, 3.3, u => { const k2 = ease(u); s.place(n, s.rel(-6 + 5 * k2, -5 + 4.4 * k2, 0)); s.place(k, s.rel(-6 + 5 * k2, 5 - 4.4 * k2, 0)); s.animate(n, [[0, P.castOne], [1, P.palm]], u, true); s.animate(k, [[0, P.point], [1, P.thrust]], u, true); });
    s.at(2.6, () => { s.sfx.whoosh(0.6, 2000, 0.4); cover(s, () => [n, k, s.v], { yaw: 1.76, radius: 8.8, rise: 2.1, fov: 48, blend: .21 }); });
    s.at(3.3, () => { s.stop(0.15); s.flash(1); s.vfx.orb(s.vpos(1), .94, 0xb6d4ec, 0x8460bb, .57, { style: 1, grow: 0.15, shrink: true }); s.vfx.shock(s.vpos(1), 14, 0x9a80ff, 1); s.vfx.dome(s.origin, 9, 0xffac58, 0x4a2aa0, 1.6, 'wave', { grow: .3, opacity: .18 }); const count = s.full ? 7 : 4; for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2; s.g.fx.bolt(s.vpos(1), s.origin.clone().add(V(Math.cos(a) * 14, 0.3, Math.sin(a) * 14)), i % 2 ? 0xffac58 : 0xa595ff, 0.4, 1.6, 0.1); } s.sfx.boom(2); s.sfx.thunder(1.2); s.g.world.swirl(s.origin, 16, 20, 1); s.orbit(() => s.origin.clone().setY(1.5), 14, 3, 0, 0.8, 58, 0.3); });
    s.every(3.35, 4.6, 0.08, () => { s.hit(0.035, { sfx: 'light', power: 0.4 }); s.vfx.crescent(s.vpos(1), Math.random() * 6, Math.random() * 6, 3, 0xffffff, 0x9a80ff, 0.2, { pitch: 0 }); });
    s.at(4.8, () => { s.vfx.crater(s.origin, 8, 0x201040); s.finish({ kb: 13, up: 13 }); s.wide(() => s.origin.clone().setY(2), 20, 6, 1.6, 58, 0.4); });
  },
};

export const PHONGLO_V2: Pick<TeamArtDef, 'name' | 'vi' | 'dmg' | 'dur' | 'trigger' | 'authoredFinish'> = {
  name: 'LIÊN HỢP · PHONG LÔI SONG TINH', vi: 'Thiên Thủ Lực · Cửu Vĩ khoác giáp Susanoo · Rasenshuriken × Mũi Tên Indra',
  dmg: 158, dur: PHONGLO_DUR, trigger: { kind: 'rush', range: 26, speed: 46 }, authoredFinish: true,
};
export const PHONGLO_VARIANT = { mode: 'v2' as 'v2' | 'legacy' };
const phonglo: TeamArtDef = {
  id: 'phonglo', ...PHONGLO_V2, style: 'magic',
  desc: 'Noruta + Saseke: Hồi 1 Thiên Thủ Lực · Hồi 2 Cửu Vĩ Susanoo · Hồi 3 Rasenshuriken × Mũi Tên Indra.', members: [['naruto'], ['sasuke']],
  col: [0xffb12e, 0x9a5cff, 0x07030d],
  motif: { notes: [0, 4, 7, 12, 1, 6, 13, 19], base: 220, type: 'triangle' },
  script(s) { (PHONGLO_VARIANT.mode === 'legacy' ? phongloLegacy.script : phongloScript)(s); },
};
export function setPhongloVariant(mode: 'v2' | 'legacy') {
  PHONGLO_VARIANT.mode = mode;
  const src = mode === 'legacy' ? phongloLegacy : PHONGLO_V2;
  phonglo.name = mode === 'legacy' ? phongloLegacy.name : PHONGLO_V2.name; phonglo.vi = src.vi; phonglo.dmg = src.dmg; phonglo.dur = src.dur; phonglo.trigger = src.trigger; phonglo.authoredFinish = src.authoredFinish;
  phonglo.col = mode === 'legacy' ? phongloLegacy.col : [0xffb12e, 0x9a5cff, 0x07030d];
}
export const phongloArt = phonglo;

/* TAM ĐẠI TƯỚNG — ice locks, light rains, magma crowns: the admirals' formation. */
const daituong: TeamArtDef = {
  id: 'daituong', name: 'TAM ĐẠI TƯỚNG · BĂNG QUANG HỎA', vi: 'Băng phong tỏa · Quang tiễn mưa · Nham thạch kết liễu', style: 'power',
  desc: 'Hai hoặc ba trong Kuzin, Borsolino, Akaikai: đội hình Đô Đốc.', members: [['bangvuc'], ['quangtoc'], ['cuongnham']],
  trigger: { kind: 'field', range: 12, radius: 12, time: 0.6 }, dmg: 142, dur: 7.2, col: [0x8fe3ff, 0xff865e, 0x0a0a10],
  motif: { notes: [0, 7, 12, 19, -5, 0], base: 196, type: 'sawtooth' },
  script(s) {
    const ice = who(s, ['bangvuc']), lux = who(s, ['quangtoc']), mag = who(s, ['cuongnham']);
    const closer = mag ?? lux ?? ice!;
    s.at(0, () => { enter(s, ice, s.rel(-7, -6, 0)); enter(s, lux, s.rel(-2, 7, 0)); enter(s, mag, s.rel(-9, 3, 0)); s.pose(s.v, P.bound); s.wide(() => s.origin.clone().setY(2), 20, 6, 0.8, 58, 0.4); });
    s.at(0.3, () => { const maker = ice ?? lux!; s.pose(maker, P.castOne, true); if (ice) audio.freeze(); else audio.photon();
      const start = hand(maker); const col = ice ? 0x8fe3ff : 0xffd885; s.g.world.tint(s.origin.x, s.origin.z, 8, 0xdff6ff, 1, 0.02); s.vars.ice = s.vfx.solid((m) => { const g = new THREE.Group(); for (let i = 0; i < 12; i++) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), m); const a = i / 12 * Math.PI * 2; cr.position.set(Math.cos(a) * 1.08, .42 + (i % 3) * .30, Math.sin(a) * 1.08); cr.scale.set(1, 3.5, 1); cr.rotation.set(0.3, a, 0.3); g.add(cr); } return g; }, ice ? 0x79a8bd : 0xa27f48, col, 3.6, (o, a) => { const u = easeOut(Math.min(1, a * 3.6 / .48)); o.position.copy(start).lerp(s.origin, u); o.scale.setScalar(u); }, .31); s.hit(0.08, { power: 0.6 }); });
    s.at(1.3, () => { if (lux) { s.pose(lux, P.castOne); lux.pos.y = 10; } cover(s, () => [lux ?? ice!, s.v], { yaw: 1.2, radius: 12.9, rise: 2.3, fov: 50 });
      if (lux) audio.lightCharge(.58); else s.sfx.ice(); });
    s.every(1.4, 3.2, 0.04, () => { const p = s.origin.clone().add(V((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)); s.vfx.beam(V(p.x, 16, p.z), p, .056, lux ? 0xffedba : 0xa4dbf0, lux ? 0xffcd68 : 0x79b0c8, .14, { style: 'light', grow: 0.04 }); });
    s.every(1.4, 3.2, 0.18, () => { s.hit(0.03, { sfx: 'light', power: 0.3 }); audio.photon(); });
    s.at(3.3, () => { if (lux) lux.pos.y = 0; const st = s.vars.ice as THREE.Object3D; s.g.fx.expireTimed(st); audio.shatter(1.6); s.vfx.shards(s.vpos(1), 40, 0xdff6ff, 12, 2, { kind: 'crystal', emissive: 0x4ab0e0 }); s.pose(closer, P.slashHigh); hush(s, mag ? 0xcf9b82 : 0xb9c9df, .28);
      s.vfx.solid((mm, gl) => {
        if (mag) { const w = build.fist(mm, gl, 3.3); w.rotation.x = Math.PI / 2; return w; }
        const o = new THREE.Mesh(new THREE.OctahedronGeometry(1.94), mm); o.scale.set(.85, 2.9, .85); return o;
      }, mag ? 0x3a0c02 : 0xbfa561, mag ? 0xff865e : 0xffe6a1, 1.6, (o, a) => { o.position.set(s.origin.x, lerp(32, 1.4, easeIn(THREE.MathUtils.clamp((a * 1.6 - 0.4) / 0.9, 0, 1))), s.origin.z); o.visible = a < 0.85; }, 1.6); if (mag) s.sfx.roar(.86); else audio.lightCharge(.9);
      s.wide(() => s.origin.clone().setY(5), 17, 3, 1.46, 53, .34); });
    s.span(4.18, 4.6, u => s.animate(closer, [[0, P.slashHigh], [1, mag ? P.slam : P.kickHigh]], u, true));
    s.at(4.6, () => { s.sfx.crack(); s.flash(.19); s.stop(0.15); s.vfx.crater(s.origin, 9, 0xff3a00); s.vfx.shock(stageFloor(s.origin), 14, mag ? 0xd3814d : 0xe5c970, .63, { ground: true }); s.vfx.particles({ at: s.origin.clone().setY(0.5), n: 170, spread: 'up', speed: 22, life: 2, colors: mag ? [0xffc061, 0xd85d37] : [0xdff1ff, 0xffcf5f], gravity: 20, size: 0.2 }); s.g.world.tint(s.origin.x, s.origin.z, 9, 0xff3a00, 1.4, 0.015); s.sfx.boom(2.2); s.finish({ kb: 9, up: 13 }); });
  },
};

/* HẢI QUÂN HUYỀN THOẠI — the golden palm from above, the iron fist from the side: a sandwich. */
const haiquan: TeamArtDef = {
  id: 'haiquan', name: 'HẢI QUÂN HUYỀN THOẠI', vi: 'Kim chưởng từ trời · Thiết quyền từ đất', style: 'power',
  desc: 'Garb + Senguko: hai huyền thoại hải quân năm xưa.', members: [['thietquyen'], ['kimquang']],
  trigger: { kind: 'rush', range: 20, speed: 38 }, dmg: 140, dur: 6.6, col: [0xffcf5a, 0x6fb8ff, 0x0a0806],
  motif: { notes: [0, 5, 7, 12, 0, 7], base: 130, type: 'square' },
  script(s) {
    const gb = who(s, ['thietquyen']) ?? s.c, sg = who(s, ['kimquang']) ?? s.c;
    s.at(0, () => { s.pose(s.v, P.hurt); enter(s, sg, s.rel(-12, 0, 0)); enter(s, gb, s.rel(-2, 2, 0)); s.pose(sg, P.meditate, true); s.vfx.replica(sg, 0xffcf5a, 5.6, { solid: true, upd: (r, a) => { r.scale.setScalar(lerp(1, 6, ease(Math.min(1, a * 5.6 / 1.2)))); r.position.copy(sg.pos).addScaledVector(s.fwd, -2.5).setY(0); } }); s.sfx.gong(98); cover(s, () => [sg, gb, s.v], { yaw: 1.36, radius: 13, rise: 3.35, fov: 51 }); });
    s.every(0.4, 2.0, 0.06, i => { s.pose(gb, i % 2 ? P.punchR : P.punchL, true); s.place(gb, s.origin.clone().addScaledVector(s.fwd, -1.3), s.origin); s.g.fx.sparks(hand(gb, i % 2 ? 'R' : 'L'), 3, 0x8dc8ef, 4); if (i % 3 === 0) { audio.hit('light'); s.hit(0.012, { sfx: 'light', power: 0.2 }); } });
    s.at(2.1, () => { s.vfx.solid((m, gl) => build.palm(m, gl, 2), 0xd4a030, 0xffcf5a, 1.4, (o, a) => { o.position.copy(s.origin).setY(lerp(22, 2.2, easeIn(Math.min(1, a / 0.6)))); o.rotation.y = Math.atan2(s.fwd.x, s.fwd.z); o.visible = a < 0.8; }, 0.7); s.pose(sg, P.palm); s.wide(() => s.origin.clone().setY(3), 15, 3, 1.4, 52, .31); s.pose(gb, P.prepR); s.place(gb, s.origin.clone().addScaledVector(s.fwd, -2.4), s.origin); });
    s.at(2.95, () => { s.flash(0.8); s.stop(0.1); s.vfx.crater(s.origin, 7, 0x806020); s.vfx.shock(s.origin.clone().setY(0.1), 24, 0xffcf5a, 1.0, { ground: true }); s.sfx.boom(1.6); s.hit(0.3, { sfx: 'huge', power: 1.4 }); });
    s.every(3.0, 3.9, 0.05, () => { const h = hand(gb); s.g.fx.bolt(h, h.clone().add(V((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2)), Math.random() < 0.5 ? 0x000000 : 0xff2a2a, 0.12, 0.6, 0.06); });
    s.at(3.0, () => { s.sfx.riser(0.9, 60, 600, 'sawtooth', 0.16); cover(s, () => [gb, s.v, hand(gb)], { yaw: 1.59, radius: 6.4, rise: 1.24, fov: 46, blend: .28 }); });
    s.at(4.0, () => { s.pose(gb, P.punchR, true); s.pose(s.v, P.hurt, true); s.stop(0.15); s.flash(1); s.vfx.shock(s.vpos(1), 7, 0xffffff, 0.4); s.vfx.shock(s.origin.clone().setY(0.1), 34, 0xff2a2a, 1.3, { ground: true }); s.g.fx.sparks(s.v.center(), 11, 0xffd083, 9); s.sfx.crack(); s.vfx.crater(s.origin, 8, 0x200008); s.sfx.boom(2.2); s.sfx.thunder(1); s.finish({ kb: 16, up: 7 }); s.wide(() => s.origin.clone().addScaledVector(s.fwd, 6).setY(1), 24, 7, Math.PI / 2, 60, 0.4); });
  },
};

/* LIÊN MINH ANH HÙNG — the repulsor beam is bounced off the star shield; Thor adds the sky. */
const lienminh: TeamArtDef = {
  id: 'lienminh', name: 'LIÊN MINH · THUẪN PHẢN XẠ', vi: 'Thuẫn bật tia phản lực — sấm sét cộng hưởng', style: 'tech',
  desc: 'Hai hoặc ba vai Captain War, Ironotic, Thor. Thuẫn phản tia; Thor thêm sét.', members: [['transon'], ['thienco'], ['thor']],
  trigger: { kind: 'shot', range: 26, speed: 36 }, dmg: 140, dur: 6.6, col: [0x6bd9f9, 0xfbc168, 0x0a1428],
  motif: { notes: [0, 4, 7, 12, 16], base: 392, type: 'square' },
  script(s) {
    const captain = who(s, ['transon']), armor = who(s, ['thienco']), th = who(s, ['thor']);
    const cap = captain ?? s.c, iron = armor ?? s.c;
    const plate = captain ? (captain.m as TranSonModel).shield : null;
    const mirror = s.rel(-3.1, 3.2, 1.5);
    const shieldAt = () => plate?.getWorldPosition(V()) ?? mirror.clone();
    const emitter = () => armor ? (armor.m as ThienCoModel).palmNozzles[0].getWorldPosition(V()) : th ? tip(th) : hand(iron);
    s.at(0, () => {
      enter(s, cap, s.rel(-4, 4, 0)); enter(s, iron, s.rel(-10, -6, 0)); iron.pos.y = 4;
      enter(s, th, s.rel(-12, 6, 0)); s.pose(s.v, P.hurt); s.pose(cap, P.guard, true); s.pose(iron, P.palm, true);
      // Keep the legacy actor facing/movement, including when two duties fall on one fighter.
      s.face(iron, cap.pos.clone().setY(1.4).addScaledVector(s.right, .4));
      if (!plate || cap === iron) s.vfx.solid((m, gl) => build.disc(m, gl, .58, 8), 0x2b627d, 0x7bb5c8, 3.2, o => {
        o.position.copy(mirror); o.lookAt(s.origin.clone().setY(1.2));
      }, .28);
      cover(s, () => [cap, iron, shieldAt(), s.v], { yaw: 1.51, radius: 16, rise: 3.65, fov: 52 });
      s.sfx.riser(.83, 280, 1600, 'square', .09);
    });
    const bounce = () => plate && cap !== iron ? shieldAt() : mirror.clone();
    s.at(1.0, () => {
      const at = bounce(), src = emitter();
      s.vfx.beam(src, at, .22, armor ? 0xfbd081 : 0xbddffb, armor ? 0xc36a3b : 0x589edd, 1.95, { style: armor ? 'plasma' : 'light', grow: .075 });
      s.vfx.beam(at, s.vpos(1), .35, 0x9bd8ec, 0x2c719b, 1.95, { style: 'plasma', grow: .11, delay: .075 });
      audio.shieldHit(.56); s.sfx.beam(1.8, 150);
      cover(s, () => [src, at, s.v], { yaw: 1.62, radius: 12.6, rise: 3.1, fov: 48, blend: .28 });
    });
    s.every(1.05, 3.0, 0.1, () => { s.hit(0.03, { sfx: 'light', power: 0.4 }); s.g.fx.sparks(bounce(), 4, 0xa6d6e8, 5.5); });
    s.span(1.0, 3.0, u => { s.v.pos.y = u * 3; s.place(s.v, s.origin.clone().addScaledVector(s.fwd, u * 3)); });
    s.at(3.1, () => { if (th) { s.pose(th, P.castOne); s.sfx.thunder(1.2); for (const side of [-1, 1]) s.g.fx.bolt(s.rel(-3.8, 6 * side, 13), s.rel(0, 3 * side, .11), 0x91c9e6, .24, .41, .05, false); } s.pose(cap, P.throwFwd); cover(s, () => [cap, s.v], { yaw: 1.53, radius: 9.4, rise: 2.2, fov: 49, blend: .23 }); });
    s.span(3.4, 4.0, u => { s.place(cap, s.origin.clone().addScaledVector(s.fwd, 2)); cap.pos.y = Math.sin(u * Math.PI) * 6; s.animate(cap, [[0, P.guard], [.5, P.air], [1, P.dive]], u, true); s.v.pos.y = lerp(3, 0, easeIn(u)); });
    s.at(4.0, () => { s.flash(1); s.stop(0.15); s.vfx.glyph(s.v.pos.clone().setY(0.08), 7, 0x6bd9f9, 'star', 1.6); if (th) s.sfx.thunder(.57); s.g.fx.sparks(s.v.center(), 10, 0x9bd8ec, 8); for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; s.vfx.beam(s.v.pos.clone().setY(0.15), s.v.pos.clone().add(V(Math.cos(a) * 14, 0.15, Math.sin(a) * 14)), .15, 0x6bd9f9, 0x0a1428, .61, { style: 'light' }); } s.vfx.crater(s.v.pos, 7, 0x203050); s.sfx.boom(2); s.sfx.bell(440, 1.6); s.finish({ kb: 12, up: 11 }); s.wide(() => s.v.pos.clone().setY(2), 20, 6, 1.6, 58, 0.4); });
  },
};

const songhung: TeamArtDef = { ...songhungLegacy, ...SONGHUNG_V2, authoredFinish: true, script: songHungScript,
  desc: 'Quan Vũ + Lubo: Song kỵ xung phong · Song long tranh châu · Nhất đao nhất kích định giang sơn.' };

const taiji: TeamArtDef = { ...phonglo, name: 'LIÊN HỢP · THÁI CỰC LỤC ĐẠO', vi: 'Thái Cực Âm Dương Trận · Địa Bộc Thiên Tinh · Rasenshuriken × Mũi Tên Indra',
  dur: TAIJI_DUR, dmg: 168, authoredFinish: true, trigger: { kind: 'rush', range: 26, speed: 46 }, script: taijiScript };
export const TEAM_ARTS: TeamArtDef[] = [...NORSE_COMBOS, ...TRIMURTI_ARTS, songhung, SONGKIEM_V2, taiji, ...ADMIRAL_ARTS, haiquanNew, thienDinhArt, CUUKIEM_V1, ...PAIR_COMBOS, ...TRIO_COMBOS, lienhop, ironZenkuCombo, garouTatzumaki, umiThonos, relayTrio];

/** find the team art available to `active` given living bench members; returns art + mates */
export function teamArtFor(active: CharId, bench: Player[], caster?: Player): { art: TeamArtDef; mates: Player[] } | null {
  const picks: { art: TeamArtDef; mates: Player[] }[] = [];
  for (const art of TEAM_ARTS) {
    const slot = art.members.findIndex(sl => sl.includes(active));
    if (slot < 0) continue;
    const mates: Player[] = [];
    art.members.forEach((sl, i) => { if (i === slot) return; const p = bench.find(b => b.alive && sl.includes(b.char) && !mates.includes(b)); if (p) mates.push(p); });
    if (art.reserveOrder) mates.sort((a, b) => bench.indexOf(a) - bench.indexOf(b));
    // Legacy flexible trios retain their two-person fallback; strict donor trios require everyone.
    const strict = art.strict;
    if (mates.length && (!strict || mates.length === art.members.length - 1)) picks.push({ art, mates });
  }
  // Most participants first. For two equally valid pairs, use the first reserve seat.
  // Registry order is the stable final tie-break (never random, also safe for online simulation).
  picks.sort((a, b) => b.mates.length - a.mates.length
    || Math.min(...a.mates.map(p => bench.indexOf(p))) - Math.min(...b.mates.map(p => bench.indexOf(p))));
  const best = picks[0];
  if (caster && bench.filter(p => p.alive).length >= 2) {
    const supports = bench.filter(p => p.alive).slice(0, 2);
    // Authored three-person stories always win, including the approved pilot.
    if (best && best.mates.length === 2) return best;
    // Discover a reserve-only story pair too: the odd active leads its own L.
    let pair = best;
    if (!pair) {
      const art = TEAM_ARTS.find(a => a.members.length === 2 && a.members.every(sl => supports.some(p => sl.includes(p.char))));
      if (art) pair = { art, mates: supports };
    }
    return { art: universalRelay(caster, supports, pair), mates: supports };
  }
  return best ?? null;
}
/** compositions that unlock a team art (for the setup screen) */
export function teamArtsFor(ids: CharId[]): TeamArtDef[] {
  return TEAM_ARTS.filter(a => { const n = a.members.filter(sl => sl.some(id => ids.includes(id))).length; return a.strict ? n === a.members.length : n >= 2; });
}
