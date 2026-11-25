import * as THREE from 'three';
import { P, type ArtScene, type TeamArtDef } from './director';
import { V, lerp, ease, easeOut, hush } from './kit';
import type { Player } from '../player';
import type { CharId } from '../roster';
import { audio } from '../audio';
import { comboFx, COMBO, type ComboFX, type Handle } from '../vfx/comboFx';

/* ======================================================================================================
 * LIÊN HỢP · ĐẠI PHÁO QUANG HỌC — Hợp Kích Zenku (Thạch Học) × Ironotic (Thiên Cơ)
 *
 * The inventor of the Science Kingdom meets the tech billionaire: chemistry becomes the conductor,
 * Ironotic's arc reactor becomes the amplifier, and a hand-made prism becomes the lens.
 *
 *   HỒI 1  0.0 – 3.1   PHẢN ỨNG HÓA HỌC & KHÓA MỤC TIÊU HOLOGRAM
 *          Zenku lobs four reagent flasks → conductive mist + crystallisation ring.
 *          Ironotic sweeps overhead, dropping six drones that weave a cyan laser cage.
 *   HỒI 2  3.1 – 6.3   ĐỒNG BỘ TRÍ TUỆ 10 TỶ PHẦN TRĂM
 *          Zenku's handwritten formulas rewrite themselves into Ironotic's 3D hologram UI and wrap the barrel;
 *          the arc reactor charges, Zenku snaps a prism amplifier in front of Ironotic's chest.
 *   HỒI 3  6.3 – 10.7  ĐẠI PHÁO QUANG HỌC · PLASMA TỐI THƯỢNG
 *          Unibeam pierces the prism, absorbs the reaction + neon-green wave and splits into a giant
 *          optical cannon that melts and disintegrates the target in a high-tech plasma blast.
 * ==================================================================================================== */

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: CharId[]) => cast(s).find(p => ids.includes(p.char));
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** bring a participant on stage (bench helpers enter without the smoke puff when `quiet`) */
function enter(s: ArtScene, p: Player | undefined, at: THREE.Vector3, quiet = false) { if (!p) return; if (!p.root.visible) s.show(p, true, !quiet); s.place(p, at, s.origin); }
function useFx(s: ArtScene): ComboFX { return (s.vars.fx ??= comboFx(s.g, s.vfx, fn => s.vfx.onRelease(fn))) as ComboFX; }

const T_FIRE = 6.9;       // Unibeam leaves the chest
const T_BOOM = 9.1;       // plasma detonation
const DUR = 10.7;

export const ironZenkuCombo: TeamArtDef = {
  id: 'quangphao', name: 'LIÊN HỢP · ĐẠI PHÁO QUANG HỌC', vi: 'Phản ứng hóa học · Đồng bộ 10 tỷ % · Plasma tối thượng', style: 'tech',
  desc: 'Zenku + Ironotic: sương dẫn điện, lồng laser drone, công thức viết tay hóa hologram, lăng kính khuếch đại và Unibeam phân rã.',
  members: [['thachhoc'], ['thienco']],
  trigger: { kind: 'field', range: 14, radius: 13, time: 0.7 }, dmg: 150, dur: DUR, col: [COMBO.cyan, COMBO.green, 0x041a24], authoredFinish: true,
  motif: { notes: [0, 7, 12, 19, 24, 19, 12, 7], base: 330, type: 'sawtooth' },
  startup(s, k) { if (k > 0.05 && Math.random() < 0.08) s.vfx.glyph(s.c.pos.clone().setY(0.08), 5 + Math.random() * 4, COMBO.cyan, 'circuit', 0.5); },
  script(s) {
    const fx = useFx(s), lite = !s.g.post.cinematic;
    const zen = who(s, ['thachhoc']) ?? s.c, iron = who(s, ['thienco']) ?? s.c;
    const F = s.fwd, R = s.right, O = s.origin, UPV = V(0, 1, 0);
    const side = s.c === s.g.player ? 'p' : 'b';
    const act = (name: string, vi: string) => s.g.callout(name, vi, 'ult', side);
    const say = (p: Player, text: string) => s.g.say2(p, text);

    // ---- stage layout (all relative to the captured victim frame)
    const HOVER = 1.2, I0 = s.rel(-6.4, 0.6, 0), Z0 = s.rel(-8.9, 0.2, 0);
    const chest = () => iron.pos.clone().setY(iron.pos.y + 1.25);
    const zHand = () => zen.pos.clone().setY(zen.pos.y + 1.55).addScaledVector(F, 0.5);
    const muzzle = () => chest().addScaledVector(F, 0.45);
    const prismAt = () => I0.clone().setY(HOVER + 1.3).addScaledVector(F, 1.25);
    const victimC = () => s.vpos(1.1);
    const RC = 5.6, ST = Array.from({ length: 6 }, (_, k) => { const a = k * Math.PI / 3 + Math.PI / 6; return s.rel(Math.cos(a) * RC, Math.sin(a) * RC, 5.0); });
    const GR = ST.map(p => p.clone().setY(0.06));
    // script() runs every frame: anything that must persist lives in s.vars
    const drones = (s.vars.drones ??= []) as THREE.Group[];
    const st = s.vars as { fog?: Handle; cry?: Handle; reactor?: Handle; prism?: Handle; melt?: Handle; hidden?: boolean };
    const faceCam = (g: THREE.Object3D) => { const cp = s.g.camera.position; g.rotation.set(0, Math.atan2(cp.x - g.position.x, cp.z - g.position.z), 0); };

    // ---- Ironotic's flight: one lap around the target, then a hover landing at the firing position
    const flightPos = (t: number) => {
      const u = clamp01((t - 0.9) / 2.1), k = ease(u);
      const th = Math.PI - 0.09 + (1 - k) * Math.PI * 1.9;
      const rad = u < 0.3 ? lerp(17, 8.3, easeOut(u / 0.3)) : u < 0.82 ? 8.3 : lerp(8.3, 6.43, easeOut((u - 0.82) / 0.18));
      const h = u < 0.35 ? lerp(9.5, 6.3, easeOut(u / 0.35)) : u < 0.8 ? 6.3 + Math.sin(u * 9) * 0.4 : lerp(6.3, HOVER, easeOut((u - 0.8) / 0.2));
      return s.rel(Math.cos(th) * rad, Math.sin(th) * rad, h);
    };

    // =============================================================== HỒI 1 · PHẢN ỨNG HÓA HỌC & KHÓA MỤC TIÊU
    s.at(0, () => {
      hush(s, 0x0a5560, 0.5); s.g.darkA = 0.32;
      enter(s, zen, Z0, true);
      if (!iron.root.visible) s.show(iron, true, false);
      s.place(iron, s.rel(-26, -10, 0), s.origin); iron.pos.y = 9.5;
      s.pose(s.v, P.bound); s.pose(zen, P.throwFwd); s.pose(iron, P.dive);
      act('HỢP KÍCH · PHẢN ỨNG HÓA HỌC', 'Khóa mục tiêu hologram');
      say(zen, 'Hợp chất dẫn điện siêu cấp — khóa vòng phản ứng!');
      s.vfx.glyph(O.clone().setY(0.08), 6.4, COMBO.cyan, 'hex', 3.4); s.vfx.glyph(O.clone().setY(0.1), 4.1, COMBO.green, 'circuit', 3.4, { spin: -1.2 });
      s.sfx.riser(1.0, 160, 1400, 'sawtooth', 0.1);
      s.wide(() => O.clone().setY(2), 19, 6.5, 0.85, 58, 0.35);
    });
    // four reagent flasks on high arcs
    for (let k = 0; k < 4; k++) {
      const t0 = 0.15 + k * 0.22, a = Math.PI / 4 + k * Math.PI / 2, L = s.rel(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0.1);
      s.at(t0, () => {
        const from = zHand();
        fx.vial(u => from.clone().lerp(L, u).add(V(0, Math.sin(u * Math.PI) * 3.4, 0)), 0.55, k % 2 ? COMBO.cyan : COMBO.green);
        s.pose(zen, k % 2 ? P.castOne : P.throwFwd); s.sfx.whoosh(0.3, 2600, 0.3);
        s.vfx.ribbon(() => from.clone().lerp(L, clamp01((s.t - t0) / 0.55)).add(V(0, Math.sin(clamp01((s.t - t0) / 0.55) * Math.PI) * 3.4, 0)), COMBO.green, 0.5, 0.55, { len: 12 });
      });
      s.at(t0 + 0.55, () => {
        s.vfx.shock(L.clone().setY(0.1), 2.6, COMBO.chem, 0.45, { ground: true }); s.vfx.shock(L.clone().setY(0.6), 1.6, COMBO.white, 0.25);
        s.vfx.particles({ at: L.clone().setY(0.3), n: lite ? 30 : 60, spread: 'up', speed: 7, life: 0.8, gravity: 8, colors: [COMBO.green, COMBO.white], size: 0.15, swirl: 1.5 });
        s.g.fx.light(L.clone().setY(1), COMBO.green, 14, 0.4, 9); s.g.world.tint(L.x, L.z, 2.4, 0x0a6a50, 1, 0.02);
        audio.shatter(0.7); s.sfx.zap(2);
      });
    }
    // mist + crystals erupt where the flasks meet
    s.at(1.0, () => {
      st.fog = fx.fog(O, 3.4, 4.4, 8.2);
      s.vfx.shock(O.clone().setY(1), 5.8, COMBO.chem, 0.6); s.vfx.shock(O.clone().setY(0.1), 6.5, COMBO.green, 0.8, { ground: true });
      s.vfx.particles({ at: O.clone().setY(0.4), n: lite ? 120 : 280, spread: 'up', speed: 8, life: 1.3, colors: [COMBO.chem, COMBO.white], size: 0.2, swirl: 1.2, gravity: -1.5, turb: 1.2 });
      s.sfx.rumble(1.4, 0.3); s.sfx.shimmer(1.2, 1500);
      s.orbit(() => O.clone().setY(1.6), 11.5, 3.4, 0.2, 0.5, 54, 0.4);
    });
    s.at(1.2, () => { st.cry = fx.crystals(O, 3.9, 18, 7.9, 1); audio.freeze(); s.sfx.crack(); });
    s.every(1.2, 2.6, 0.2, () => s.hit(0.012, { sfx: 'light', power: 0.3 }));
    // Ironotic sweeps overhead and drops one drone per hex corner
    s.at(0.9, () => { s.vfx.ribbon(() => iron.pos.clone().setY(iron.pos.y + 1), COMBO.cyan, 0.9, 2.3, { len: 22 }); s.sfx.whoosh(1.2, 1800, 0.4); });
    s.at(1.9, () => s.over(() => iron.pos.clone().setY(iron.pos.y + 1), () => O.clone().setY(2), 5.5, 2.4, 1.2, 62, 0.15));
    for (let k = 0; k < 6; k++) {
      const td = 1.2 + k * 0.2;
      s.at(td, () => {
        const start = iron.pos.clone().setY(iron.pos.y + 0.8), seed = k * 1.7;
        const d = fx.drone(T_BOOM + 0.02 - td, (g) => {
          const u = clamp01((s.t - td) / 0.7), e = easeOut(u);
          g.position.lerpVectors(start, ST[k], e); g.position.y += Math.sin(u * Math.PI) * 0.9 + (u >= 1 ? Math.sin(s.t * 3 + seed) * 0.12 : 0);
          g.rotation.y = s.t * 0.9 + seed;
        });
        drones.push(d); s.sfx.click(); s.g.fx.sparks(start, 6, COMBO.cyan, 6);
      });
    }
    s.at(2.45, () => {
      s.sfx.riser(0.7, 300, 2600, 'square', 0.08);
      for (let k = 0; k < 6; k++) {
        const n = (k + 1) % 6, life = 9.3 - 2.45, dl = k * 0.07;
        fx.laser(() => drones[k].position, () => drones[n].position, 0.05, life, { reveal: 0.45, delay: dl, seed: k });                 // rim
        fx.laser(() => drones[k].position, () => GR[k], 0.045, life, { reveal: 0.5, delay: dl + 0.05, seed: k + 2 });                    // post
        if (!lite) {
          fx.laser(() => drones[k].position, () => GR[n], 0.03, life, { reveal: 0.6, delay: dl + 0.1, c1: COMBO.green, seed: k + 4 });   // diagonal
          fx.laser(() => drones[k].position, () => O.clone().setY(7.8), 0.03, life, { reveal: 0.6, delay: dl + 0.15, seed: k + 6 });     // apex tent
        }
      }
    });
    s.at(2.6, () => s.low(() => O.clone().setY(1.0), 12, Math.PI * 0.65, 64, 0.3));
    s.at(2.85, () => {
      fx.scanRing(O, RC, 0.1, 5.0, 3.6, COMBO.cyan, 2);
      s.vfx.glyph(s.vpos(1.2), 2.3, COMBO.cyan, 'circuit', 4.0, { vertical: true, face: s.g.camera.position.clone().sub(s.vpos(1.2)), follow: () => s.vpos(1.2) });
      audio.lockOn(); s.sfx.zap(3);
    });
    s.at(3.0, () => { audio.lockOn(); s.hit(0.03, { sfx: 'light', power: 0.5 }); s.vfx.shock(O.clone().setY(0.1), 7, COMBO.cyan, 0.5, { ground: true }); });

    // =============================================================== HỒI 2 · ĐỒNG BỘ TRÍ TUỆ 10 TỶ %
    s.at(3.1, () => {
      act('II · ĐỒNG BỘ TRÍ TUỆ', '10.000.000.000 phần trăm');
      say(zen, 'Công thức của tôi… giao diện của anh. Viết thẳng lên không trung!');
      s.pose(zen, P.castOne); s.pose(iron, P.charge); s.sfx.motif([0, 7, 12], 392, 'triangle', 0.1, 0.09);
      s.cam({
        pos: () => { const u = clamp01((s.t - 3.1) / 1.8); return s.rel(lerp(-9.4, -6.4, ease(u)), 7.6, 2.4 + u * 0.3); },
        look: () => s.rel(-7.4, 0.6, 3.0), fov: 48, blend: 0.45,
      });
    });
    // Ironotic's reactor spools up
    s.at(3.4, () => {
      st.reactor = fx.reactor(() => chest().addScaledVector(F, 0.3), F, 9.0 - 3.4);
      s.sfx.riser(2.6, 90, 900, 'sawtooth', 0.12);
    });
    s.every(3.4, 6.3, 0.09, () => s.vfx.particles({ at: chest().addScaledVector(F, 0.3), n: lite ? 12 : 26, spread: 'implode', radius: 2.4, life: 0.5, colors: [COMBO.gold, COMBO.cyan], size: 0.1 }));
    s.every(3.2, 4.6, 0.28, i => { s.pose(zen, i % 2 ? P.castOne : P.point); });
    s.every(3.2, 4.6, 0.06, () => s.g.fx.sparks(zHand().addScaledVector(F, 0.3).add(V(0, 0.2, 0)), 3, COMBO.chem, 5));
    // eight handwritten sheets: pen → morph into hologram → fly into the barrel ring
    const SHEETS = 8, SW = 2.6;
    const wall = (i: number) => s.rel(-11.2 + Math.floor(i / 2) * 2.6 + (i % 2) * 1.3, -1.2 - (i % 2) * 0.3, 3.5 + (i % 2) * 1.6);
    for (let i = 0; i < SHEETS; i++) {
      const tw = 3.3 + i * 0.17;
      s.at(tw, () => {
        fx.sheet(i, SW, 8.5 - tw, (g, _p, _dt, sh) => {
          const t = s.t;
          sh.write = clamp01((t - tw) / 0.6);
          sh.morph = clamp01((t - (4.05 + i * 0.07)) / 0.55);
          const mv = easeOut(clamp01((t - (4.75 + i * 0.05)) / 0.75));
          const w = wall(i); w.y += Math.sin(t * 1.6 + i) * 0.08;
          const phi = i / SHEETS * Math.PI * 2 + (t - 4.7) * 1.5, c = chest().addScaledVector(F, 2.6);
          const ring = c.clone().addScaledVector(R, Math.cos(phi) * 2.5).add(V(0, Math.sin(phi) * 2.5, 0));
          g.position.lerpVectors(w, ring, mv); faceCam(g); g.rotation.z = (1 - mv) * 0.05 * Math.sin(i * 2.1);
          g.scale.setScalar(lerp(1, 0.8, mv));
          sh.a = clamp01((t - tw) / 0.12) * (1 - clamp01((t - 6.45) / 0.55));
        });
        s.sfx.click();
      });
    }
    s.at(4.1, () => { audio.photon(); s.sfx.shimmer(1.2, 2400); say(iron, 'Giao diện holo đang đồng bộ… mười tỷ phần trăm.'); });
    s.every(4.1, 5.2, 0.14, () => s.g.fx.bolt(s.rel(-9 + Math.random() * 6, -1.5, 3.5 + Math.random() * 3), chest(), COMBO.cyan, 0.16, 0.6, 0.04, false));
    s.at(4.9, () => {
      s.cam({ pos: () => prismAt().addScaledVector(R, 3.4).addScaledVector(F, -1.0).add(V(0, 0.2, 0)), look: () => prismAt(), fov: 38, blend: 0.25 });
      say(zen, 'Lăng kính khuếch đại — gắn ngay trước lò phản ứng!'); s.pose(zen, P.throwFwd);
    });
    s.at(5.0, () => {
      st.prism = fx.prism(T_BOOM + 0.02 - 5.0, (g) => {
        const u = easeOut(clamp01((s.t - 5.0) / 0.6)), to = prismAt();
        g.position.lerpVectors(zHand(), to, u); g.position.y += Math.sin(u * Math.PI) * 1.0 + (u >= 1 ? Math.sin(s.t * 3) * 0.04 : 0);
      });
      const cn = fx.counter(7.6 - 5.0, (m, _p, c) => {
        const t = s.t; m.position.copy(chest().add(V(0, 1.9, 0)).addScaledVector(F, 0.6)); m.quaternion.copy(s.g.camera.quaternion);
        c.v = easeOut(clamp01((t - 5.0) / 1.1)); c.a = clamp01((t - 5.0) / 0.15) * (1 - clamp01((t - 7.0) / 0.5));
      });
      void cn; s.sfx.whoosh(0.4, 3000, 0.3); s.sfx.bell(880, 1.4);
    });
    s.at(5.45, () => { s.pose(zen, P.point); s.vfx.shock(prismAt(), 2.4, COMBO.cyan, 0.4); fx.flare(prismAt(), 2.6, 0.6, COMBO.white, COMBO.cyan); s.sfx.click(); });
    s.at(5.7, () => {
      // idle reactor glow is refracted into a spectral teaser that sweeps across the target
      fx.braid(prismAt, victimC, 6, 0.8); fx.flare(prismAt, 3.2, 0.7, COMBO.green, COMBO.deep); s.sfx.zap(5); s.hit(0.02, { sfx: 'light', power: 0.4 });
      s.cam({ pos: () => chest().addScaledVector(F, 3.4).addScaledVector(R, -1.7).setY(1.9), look: () => prismAt().add(V(0, -0.3, 0)), fov: 42, blend: 0.3 });
    });
    s.every(4.5, 6.2, 0.12, () => {
      const a = Math.random() * Math.PI * 2;
      s.g.fx.bolt(O.clone().add(V(Math.cos(a) * 3.9, 0.5, Math.sin(a) * 3.9)), chest(), COMBO.green, 0.16, 0.8, 0.05, false);
    });
    s.at(6.15, () => { s.sfx.riser(0.75, 120, 3200, 'sawtooth', 0.16); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.9); });

    // =============================================================== HỒI 3 · ĐẠI PHÁO QUANG HỌC
    s.at(6.3, () => {
      act('III · ĐẠI PHÁO QUANG HỌC', 'Plasma tối thượng');
      say(iron, 'Unibeam — khai hỏa!'); s.pose(iron, P.armsWide);
      fx.flare(muzzle, 1.8, 0.7, COMBO.gold, 0x4a2a08);
      s.vfx.orb(() => muzzle(), 0.8, COMBO.white, COMBO.cyan, 0.65, { style: 2, grow: 0.6 });
      s.cam({ pos: () => chest().addScaledVector(F, -3.4).addScaledVector(R, 1.5).add(V(0, 0.7, 0)), look: () => victimC().add(V(0, 0.3, 0)), fov: 46, blend: 0.2 });
    });
    s.at(T_FIRE, () => {
      s.stop(0.13); s.flash(1); s.shake(0.9); s.g.post.impactFrame(0.09, COMBO.cyan); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 1.3);
      s.pose(s.v, P.hurt);
      // 1) Unibeam pierces the prism (thin, white-hot)
      const m0 = muzzle(), p0 = prismAt();
      fx.cannon(m0, p0.clone().addScaledVector(F, 0.3), 0.26, 0.5, { grow: 0.07 });
      fx.flare(p0, 3.4, 0.9, COMBO.white, COMBO.cyan); fx.flare(m0, 2.8, 0.6, COMBO.gold, 0x4a2a08);
      fx.hexRing(p0, 3.4, COMBO.white, 0.55, { normal: F }); fx.hexRing(p0, 5.2, COMBO.green, 0.8, { normal: F, delay: 0.08 });
      s.sfx.beam(0.8, 220); s.sfx.thunder(0.9); audio.photon();
      s.g.fx.light(p0, COMBO.cyan, 36, 1.0, 22);
    });
    s.at(T_FIRE + 0.1, () => {
      // 2) the prism splits it: giant cyan/green optical cannon + converging spectral braid
      const from = prismAt().addScaledVector(F, 0.6), dir = victimC().sub(from).normalize(), to = from.clone().addScaledVector(dir, from.distanceTo(victimC()) + 24);
      fx.cannon(from, to, 0.85, T_BOOM - (T_FIRE + 0.1), { taper: 0.3, grow: 0.2 });
      fx.braid(prismAt, victimC, 8, T_BOOM - (T_FIRE + 0.1));
      s.sfx.beam(2.2, 120); s.sfx.zap(6);
      s.g.fx.light(victimC(), COMBO.cyan, 40, T_BOOM - T_FIRE, 20);
      // fog absorbs the beam and flares white-hot
      s.cam({ pos: () => s.rel(-3.2, 13.5, 3.2), look: () => s.rel(-3.0, 0, 2.0), fov: 54, blend: 0.18 });
    });
    // melt starts the instant the cannon lands
    s.at(T_FIRE + 0.28, () => {
      st.hidden = true; s.v.setVisible(false);
      st.melt = fx.melt(s.v, F, T_BOOM - (T_FIRE + 0.28));
      fx.flare(victimC, 5.2, 0.9, COMBO.white, COMBO.green);
      s.vfx.particles({ at: victimC(), n: lite ? 160 : 400, spread: 'sphere', speed: 13, life: 0.8, colors: [COMBO.white, COMBO.cyan], size: 0.16, drag: 3 });
    });
    s.every(T_FIRE + 0.3, T_BOOM - 0.1, 0.1, i => {
      s.hit(0.011, { sfx: 'light', power: 0.4 });
      s.g.fx.sparks(victimC().add(V((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.2)), 8, i % 2 ? COMBO.cyan : COMBO.green, 12);
      const along = O.clone().addScaledVector(F, -7 + (i % 14));
      s.g.world.tint(along.x, along.z, 1.4, 0x0a5060, 1, 0.02);
    });
    s.every(T_FIRE + 0.3, T_BOOM - 0.2, 0.12, () => s.vfx.particles({ at: victimC(), n: lite ? 40 : 90, spread: 'implode', radius: 5, life: 0.9, colors: [COMBO.green, COMBO.cyan], size: 0.14 }));
    s.every(T_FIRE + 0.5, T_BOOM - 0.3, 0.45, () => { s.vfx.shock(O.clone().setY(0.1), 6, COMBO.cyan, 0.7, { ground: true }); s.g.fx.ring(O, 4.2, COMBO.green, 0.5); });
    s.every(T_FIRE + 0.4, 8.7, 0.1, () => s.vfx.particles({ at: victimC().add(V(0, 0.8, 0)), n: lite ? 10 : 22, spread: 'disc', speed: 2.4, life: 1.1, gravity: 16, colors: [COMBO.molten, 0xff3a10], size: 0.17 }));   // molten drips
    s.every(8.0, T_BOOM, 0.06, () => s.vfx.particles({ at: victimC(), n: lite ? 20 : 44, spread: 'sphere', speed: 4, life: 1.2, gravity: -3, colors: [COMBO.cyan, COMBO.green], size: 0.2, shape: 0 }));   // voxel disintegration
    // crystals are cooked by the beam and shatter
    s.at(T_FIRE + 0.6, () => { audio.shatter(1.4); s.vfx.shards(O.clone().setY(1), 36, 0xbffff0, 11, 1.8, { kind: 'crystal', emissive: COMBO.chem }); });
    s.at(7.25, () => s.cam({ pos: () => s.rel(-1.8, 7.6, 2.0), look: () => victimC(), fov: 40, blend: 0.22 }));
    s.at(8.35, () => { s.cam({ pos: () => s.rel(-3.0 + (s.t - 8.35) * 1.0, 6.4 - (s.t - 8.35) * 0.9, 2.0), look: () => victimC(), fov: 38, blend: 0.1 }); s.sfx.riser(0.75, 200, 2800, 'sawtooth', 0.16); });

    // =============================================================== PLASMA DETONATION
    s.at(T_BOOM, () => {
      const c = victimC();
      if (st.melt) s.g.fx.expireTimed(st.melt.obj);
      if (st.hidden) { s.v.setVisible(true); st.hidden = false; }
      s.flash(1); s.stop(0.18); s.shake(1.3); s.g.post.impactFrame(0.12, 0xffffff); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 1.8);
      s.g.post.shockAt(c, 1.4, 1.4, 0.8);
      fx.plasmaSphere(c, 6.6, 1.5); fx.flare(c, 7, 1.1, COMBO.white, COMBO.cyan);
      fx.hexRing(O, 14, COMBO.cyan, 0.95); fx.hexRing(O, 10, COMBO.green, 1.1, { delay: 0.08 }); fx.hexRing(c, 9, COMBO.white, 0.8, { normal: F }); fx.hexRing(c, 8, COMBO.cyan, 0.9, { normal: R, delay: 0.05 });
      fx.column(O.clone(), 2.4, 34, 1.2);
      s.vfx.particles({ at: c, n: lite ? 450 : 900, spread: 'sphere', speed: 22, life: 1.8, gravity: 6, colors: [COMBO.cyan, COMBO.green], size: 0.22, shape: 0, drag: 1.2 });
      s.vfx.particles({ at: c, n: lite ? 250 : 500, spread: 'sphere', speed: 16, life: 1.2, colors: [COMBO.white, COMBO.cyan], size: 0.16, drag: 2 });
      s.vfx.particles({ at: c, n: lite ? 100 : 220, spread: 'up', speed: 14, life: 1.5, gravity: 20, colors: [COMBO.molten, COMBO.gold], size: 0.18 });
      s.g.fx.light(c, COMBO.cyan, 44, 1.2, 30);
      s.vfx.shards(c, 40, 0xbffff0, 18, 2.2, { kind: 'crystal', emissive: COMBO.chem });
      s.vfx.shards(prismAt(), 18, 0xbff8ff, 10, 1.8, { kind: 'tetra', emissive: COMBO.cyan });
      for (const d of drones) { s.vfx.impact(d.position.clone(), COMBO.cyan, COMBO.green, 0.5); s.g.fx.sparks(d.position.clone(), 10, COMBO.white, 12); }
      s.vfx.crater(O, 8, 0x06303a); s.g.world.tint(O.x, O.z, 10, 0x041a24, 1.2, 0.015);
      s.sfx.boom(2.5); s.sfx.thunder(1.4); s.sfx.crack(); audio.shatter(1.8); s.sfx.bell(330, 2.4);
      s.finish({ kb: 14, up: 12 });
      s.wide(() => O.clone().setY(2), 22, 8.5, 0.8, 60, 0.2);
    });
    s.at(9.75, () => s.orbit(() => O.clone().setY(2), 21, 7.5, 0.8, 0.28, 58, 0.5));
    s.at(9.95, () => { s.g.post.setGrade(0xffffff, 0); say(zen, 'Quá trình phản ứng hoàn tất.'); });

    // =============================================================== continuous drivers
    s.span(0, DUR, () => {
      const t = s.t;
      // Ironotic: flight lap → hover → recoil
      if (t >= 0.9 && t < 3.1) {
        const p = flightPos(t), n = flightPos(t + 0.05);
        s.place(iron, p); iron.pos.y = p.y; s.face(iron, n);
        s.pose(iron, clamp01((t - 0.9) / 2.1) < 0.82 ? P.dive : P.charge);
      } else if (t >= 3.1 && t < T_BOOM + 0.2) {
        const rec = t > T_FIRE ? 0.75 * (1 - easeOut(clamp01((t - T_FIRE) / 0.5))) : 0;
        s.place(iron, I0.clone().addScaledVector(F, -rec)); iron.pos.y = HOVER + Math.sin(t * 2.5) * 0.1; s.face(iron, O);
      }
      if (t >= 3.1 && t < T_BOOM + 0.2) s.face(zen, I0);
      // target is held in the cage
      if (t >= 1.2 && t < T_BOOM) { const rise = easeOut(clamp01((t - 1.2) / 1.0)); s.v.pos.y = rise * 0.9 + Math.sin(t * 2.4) * 0.1 * rise; }
      // energy chain: mist ← reactor ← prism ← beam
      const e = 0.35 * clamp01((t - 4.5) / 1.7) + 0.65 * clamp01((t - T_FIRE) / 0.6);
      if (st.fog) st.fog.st.e = e;
      if (st.cry) st.cry.st.e = e * 0.9;
      if (st.reactor) st.reactor.st.e = t < 6.3 ? ease(clamp01((t - 3.4) / 2.9)) : t < 8.8 ? 1 : 1 - clamp01((t - 8.8) / 0.3);
      if (st.prism) st.prism.st.e = ease(clamp01((t - 5.6) / 0.9));
      if (st.melt) { st.melt.st.melt = easeOut(clamp01((t - (T_FIRE + 0.28)) / 1.5)); st.melt.st.dis = ease(clamp01((t - 8.0) / 1.08)); }
    });
    // repulsor thrusters + ground wash while he flies and hovers
    s.every(0.9, T_BOOM, 0.07, () => {
      s.vfx.particles({ at: iron.pos.clone().setY(iron.pos.y + 0.1), n: lite ? 6 : 12, spread: 'cone', dir: V(0, -1, 0), cone: 0.35, speed: 7, life: 0.38, colors: [COMBO.gold, COMBO.cyan], size: 0.12, drag: 2 });
    });
    s.every(3.1, T_BOOM, 0.4, () => s.g.fx.ring(V(iron.pos.x, 0.08, iron.pos.z), 1.7, COMBO.cyan, 0.45));
    void UPV;
  },
};
