import * as THREE from 'three';
import { P, type ArtScene, type TeamArtDef } from './director';
import { V, lerp, ease, easeIn, easeOut, bezier, hush } from './kit';
import { divine, buildTrishula } from './divineFx';
import type { Player } from '../player';
import type { CharId } from '../roster';

/**
 * TRIMURTI COMBO ULTIMATES — Brahma (Sáng Tạo) · Vishnu (Bảo Tồn) · Shiva (Hủy Diệt)
 *   khaithien : Brahma × Vishnu — Khai Thiên Bảo Tồn Trận
 *   harihara  : Vishnu × Shiva  — Harihara · Trật Tự Và Hủy Diệt
 *   chuky     : Brahma × Shiva  — Chu Kỳ Sinh Diệt
 *   trimurti  : Brahma + Vishnu + Shiva — Đại Luân Hồi Vũ Trụ
 * Every script is a three-act shot list (Mở đầu · Diễn biến · Cao trào). Damage is spread over `s.hit` ticks that never kill,
 * and the remainder is delivered by `s.finish` at the climax, so the budget stays equal to `dmg`.
 */
const GOLD = 0xffc84a, PINK = 0xff7ab8, WHITE = 0xfff4e0, BLUE = 0x2f7bff, CYAN = 0x72e2ff, SAFF = 0xff8a1a, RED = 0xff2a12, VIO = 0x8a3aff, EMBER = 0xff5a14;
const sm = THREE.MathUtils.smoothstep, cl = THREE.MathUtils.clamp;
type C3 = [number, number, number];

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, id: CharId) => cast(s).find(p => p.char === id) ?? s.c;
function enter(s: ArtScene, p: Player | undefined, at: THREE.Vector3, face: THREE.Vector3 = s.origin) { if (!p) return; if (!p.root.visible) s.show(p, true); s.place(p, at, face); }
const behind = (s: ArtScene) => Math.atan2(s.fwd.x, s.fwd.z) + Math.PI;
const tick = (s: ArtScene, a: number, b: number, gap: number, frac: number) => s.every(a, b, gap, () => { s.hit(frac, { sfx: 'light', power: 0.3 }); });

interface Pt { d: number; h: number; yaw: number; lh?: number }
/** crane / dolly between two framings of a (moving) subject, driven by the scene clock */
function dolly(s: ArtScene, center: () => THREE.Vector3, a: Pt, b: Pt, t0: number, t1: number, fov = 50, blend = 0.3) {
  const u = () => ease(cl((s.t - t0) / (t1 - t0), 0, 1));
  s.cam({
    pos: () => { const k = u(), c = center(), yaw = behind(s) + lerp(a.yaw, b.yaw, k), d = lerp(a.d, b.d, k); return V(c.x + Math.sin(yaw) * d, c.y + lerp(a.h, b.h, k), c.z + Math.cos(yaw) * d); },
    look: () => { const k = u(), c = center(); return V(c.x, c.y + lerp(a.lh ?? 1.2, b.lh ?? 1.2, k), c.z); }, fov, blend,
  });
}
/** a colossal translucent pháp tướng cloned from the real fighter + a vertical halo mandala behind it */
function avatar(s: ArtScene, p: Player, color: number, scale: number, life: number, pos: () => THREE.Vector3, to: () => THREE.Vector3, halo: C3, style: 0 | 1 | 2 | 3 = 2, delay = 0, grow = 0.9) {
  const D = divine(s), d0 = life;
  s.vfx.replica(p, color, life, { scale, opacity: 0.6, upd: (r, a) => {
    const t = a * d0, at = pos(), tg = to(); r.position.copy(at); r.position.y += Math.sin(t * 1.3) * 0.3;
    r.rotation.y = Math.atan2(tg.x - at.x, tg.z - at.z); r.scale.setScalar(Math.max(0.01, scale * sm(t, 0, grow)));
  } });
  D.mandala(pos().clone(), scale * 0.95, { life, c: halo, style, vertical: true, face: to().clone().sub(pos()).setY(0).normalize(), open: grow, spin: () => (style === 3 ? 1.6 : 0.9), follow: () => {
    const at = pos(), tg = to(), dir = at.clone().sub(tg).setY(0).normalize(); return at.clone().addScaledVector(dir, scale * 0.55).add(V(0, scale * 1.12, 0));
  }, delay });
}

/* =============================================================== 1 · BRAHMA × VISHNU */
const khaithien: TeamArtDef = {
  id: 'khaithien', name: 'KHAI THIÊN BẢO TỒN TRẬN · BRAHMA × VISHNU', vi: 'Đại Liên Hoa nở · Sudarshana nhập tâm sen · Mandala Mặt Trời thanh tẩy', style: 'magic',
  desc: 'Brahma + Vishnu: Đại Liên Hoa Veda giam cầm, Sudarshana nhập tâm đài sen, Mandala Mặt Trời đa tầng xoay ngược bắn ngàn lưỡi cánh sen.',
  members: [['brahma'], ['vishnu']], trigger: { kind: 'mark', range: 18, radius: 4.4, time: 1.0 }, dmg: 150, dur: 9.8, col: [GOLD, PINK, 0x201000], authoredFinish: true,
  motif: { notes: [0, 4, 7, 12, 16, 19], base: 174, type: 'triangle' },
  script(s) {
    const D = divine(s), O = s.origin, br = who(s, 'brahma'), vi = who(s, 'vishnu'), full = D.full;
    const heart = () => O.clone().setY(O.y + 1.3);
    const hand = () => vi.pos.clone().add(V(0, 1.7, 0)).addScaledVector(s.fwd, 0.7);
    const cpos = new THREE.Vector3(); s.vars.cpos = cpos;
    // ------------------------------------------------ ACT I · KHAI THIÊN (0 – 3.1)
    s.at(0, () => {
      hush(s, 0xffd9a0, 0.5); s.pose(s.v, P.float);
      enter(s, br, s.rel(-7, 4, 1)); s.pose(br, P.meditate);
      if (vi === s.c) { enter(s, vi, s.rel(-9, -5, 0)); s.pose(vi, P.cross); }
      D.sky(O.clone(), 46, [0xff9a3a, 0xffe08a, 0x3a1020], 4.7, { op: 0.78, fadeIn: 0.9, fadeOut: 1.3 });
      s.sfx.gong(98); s.low(() => O, 7.5, Math.PI * 0.82, 48, 0.2);
    });
    s.at(0.3, () => { // Brahma's four-handed seal: a vertical mandala unfolds in front of his chest
      D.mandala(O.clone(), 1.9, { life: 2.9, c: [GOLD, PINK, WHITE], style: 1, vertical: true, face: s.fwd, open: 0.7, spin: () => 1.4, follow: () => br.pos.clone().add(V(0, 2.4, 0)).addScaledVector(s.fwd, 0.9) });
      s.sfx.shimmer(1.4, 2000);
    });
    s.at(0.75, () => { // the Great Lotus blooms under the target
      D.lotus(O.clone().setY(O.y + 0.1), 6.4, { life: 5.7, layers: [16, 12, 8, 6], open: t => (t < 4.9 ? sm(t, 0, 2.3) : 1 - sm(t, 4.9, 5.6) * 0.55), glow: t => 0.2 + 0.25 * Math.sin(t * 3) + 0.9 * Math.exp(-Math.abs(t - 3.8) * 2.6), spin: t => 0.25 + 0.4 * sm(t, 3.8, 5), c: [0xe8a020, PINK, 0xfff4f0] });
      D.mandala(O.clone().setY(O.y + 0.08), 8.2, { life: 8.6, c: [GOLD, PINK, WHITE], style: 1, open: 1.6, spin: t => 0.45 + 0.2 * Math.sin(t) });
      s.vfx.shock(O.clone().setY(0.1), 13, GOLD, 0.9, { ground: true }); s.vfx.shock(heart(), 6, PINK, 0.6);
      s.vfx.particles({ at: O.clone().setY(0.2), n: full ? 220 : 110, spread: 'up', speed: 8, life: 2.2, colors: [PINK, GOLD], size: 0.2, gravity: 0.8, swirl: 1.2 });
      s.g.fx.light(heart(), GOLD, 14, 1.2, 14); s.flash(0.35); s.sfx.bell(392, 2.2); s.shake(0.3);
    });
    s.span(0.75, 2.8, u => { s.v.pos.y = ease(u) * 1.3; });
    s.at(1.4, () => { // Veda mantra ribbons spiral up and bind the target
      D.veda(() => O, { life: 3.4, strands: 3, radius: t => lerp(4.4, 1.6, ease(cl(t / 2.4, 0, 1))), height: t => lerp(2.2, 5.2, ease(cl(t / 2.4, 0, 1))), turns: 2.4, draw: 1.1, spin: t => 1.0 + t * 0.7, color: GOLD });
      D.veda(() => O, { life: 3.0, strands: 2, radius: t => lerp(3.2, 1.3, ease(cl(t / 2, 0, 1))), height: t => lerp(1.6, 4.4, ease(cl(t / 2, 0, 1))), turns: 2, draw: 1.0, spin: t => -(1.4 + t), color: PINK, delay: 0.1 });
      s.sfx.chord([0, 4, 7, 12], 262, 2.4, 'triangle', 0.05);
    });
    s.span(0.9, 3.2, u => { s.v.root.rotation.y += 0.02 + u * 0.03; });
    s.at(1.0, () => dolly(s, heart, { d: 9, h: 1.0, yaw: 0.6, lh: 1 }, { d: 12.5, h: 6.8, yaw: 1.7, lh: 1.4 }, 1.0, 3.1, 52, 0.35));
    tick(s, 1.6, 3.2, 0.3, 0.03);
    // ------------------------------------------------ ACT II · VISHNU PHÁP TƯỚNG (3.1 – 5.6)
    s.at(3.1, () => {
      s.grade(0x3a6aff, 0.55); s.slow(0.5, 0.35);
      enter(s, vi, s.rel(-9, -5, 1)); s.pose(vi, P.cast);
      D.sky(O.clone(), 46, [0x1a3aff, CYAN, 0x050a30], 4.7, { op: 0.88, fadeIn: 0.8, fadeOut: 1.4, seed: 4 });
      D.floor(O.clone(), 30, [0x1a40e0, CYAN, 0x03061a], 4.6, { op: 0.7, swirl: 1.2, fadeIn: 0.9, fadeOut: 1.2 });
      avatar(s, vi, CYAN, 7.5, 3.4, () => O.clone().addScaledVector(s.fwd, 16), () => O, [CYAN, GOLD, WHITE], 2, 0, 0.9);
      s.sfx.gong(130); s.sfx.chord([0, 5, 7, 12], 330, 2.6, 'sine', 0.06);
      s.wide(() => O.clone().addScaledVector(s.fwd, 7).setY(5.5), 15, 1.6, Math.PI, 58, 0.5);
    });
    s.at(3.8, () => { // Sudarshana leaves Vishnu's hand and arcs into the lotus heart
      s.pose(vi, P.throwFwd); s.sfx.whoosh?.(0.4, 2800, 0.4);
      const from = hand(), mid = heart().add(V(-3, 7, 3)).addScaledVector(s.fwd, -2), to = O.clone().setY(O.y + 1.2);
      D.chakras(1, 0.95, { c: [GOLD, CYAN, WHITE], fire: [0xff9a20, 0xffe090], fireAmt: 0.8, fadeOut: 0.2 }, (_i, t, set) => {
        const u = cl(t / 0.75, 0, 1); bezier(from, mid, to, easeIn(u) * 0.6 + u * 0.4, cpos);
        set(cpos, V(Math.cos(t * 9) * 0.3, 1, Math.sin(t * 9) * 0.3), lerp(0.6, 1.8, u), 0.8);
      });
      s.vfx.ribbon(() => cpos.clone(), CYAN, 0.9, 1.1, { len: 22 });
      s.cam({ pos: () => cpos.clone().add(V(-4, 2.6, 4)).addScaledVector(s.fwd, -3), look: () => heart(), fov: 50, blend: 0.18 });
    });
    s.at(4.55, () => { // the Chakra sinks into the lotus heart
      s.flash(0.5); s.stop(0.08); s.shake(0.6); s.sfx.boom(1.4); s.sfx.bell(659, 2.4);
      s.vfx.shock(heart(), 7, CYAN, 0.7); s.vfx.shock(O.clone().setY(0.1), 16, BLUE, 1.0, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 11, GOLD, 1.2, { ground: true, delay: 0.1 });
      D.chakras(1, 1.35, { c: [GOLD, CYAN, WHITE], fireAmt: 0.5, fadeOut: 0.3 }, (_i, t, set) => set(O.clone().setY(O.y + 0.7 + t * 0.9), V(0, 1, 0), lerp(1.6, 4.2, ease(cl(t / 1.1, 0, 1))), 0.5));
      D.mandala(O.clone().setY(O.y + 0.25), 5.5, { life: 2.9, c: [CYAN, GOLD, WHITE], style: 2, open: 0.8, spin: t => -(2 + t * 4) });
      s.g.fx.light(heart(), CYAN, 20, 0.6, 16); s.g.post.shockAt(heart(), 0.8, 1.1, 0.6);
      s.top(() => O, 15, 52, 0.12);
    });
    tick(s, 3.9, 5.6, 0.2, 0.02);
    // ------------------------------------------------ ACT III · MANDALA MẶT TRỜI (5.6 – 9.8)
    s.at(5.45, () => { s.grade(0xfff0c0, 0.5); s.slow(0.45, 0.45); s.sfx.riser(1.2, 120, 2200, 'sawtooth', 0.14); s.orbit(() => O.clone().setY(O.y + 2.5), 13, 5.5, 0, 1.3, 56, 0.25); });
    s.at(5.8, () => { // lotus + chakra fuse into a five-tier solar mandala, tiers counter-rotating up to supersonic speed
      const tiers = [{ y: 0.12, r: 9.8, st: 0 }, { y: 1.5, r: 8.2, st: 2 }, { y: 3.2, r: 6.4, st: 0 }, { y: 5.0, r: 4.8, st: 2 }, { y: 7.1, r: 3.3, st: 0 }] as const;
      tiers.forEach((t, i) => {
        const dir = i % 2 ? 1 : -1;
        D.mandala(O.clone().setY(O.y + t.y), t.r, { life: 3.9, c: i % 2 ? [CYAN, GOLD, WHITE] : [GOLD, PINK, WHITE], style: t.st as 0 | 2, open: 0.5 + i * 0.12, spin: tt => dir * (2.2 + 17 * sm(tt, 0, 2.3)), fadeOut: 0.8, delay: i * 0.05 });
      });
      D.chakras(full ? 12 : 6, 3.4, { c: [GOLD, CYAN, WHITE], fireAmt: 0.45, fadeOut: 0.6 }, (i, t, set) => {
        const n = full ? 12 : 6, a = i / n * Math.PI * 2 + t * (6 + (i % 3) * 2) * (i % 2 ? 1 : -1), R = (3.2 + (i % 4) * 1.5) * (1 - 0.82 * sm(t, 1.9, 2.1));
        set(O.clone().add(V(Math.cos(a) * R, 1.2 + i * 0.5, Math.sin(a) * R)), V(Math.cos(a), 0.4, Math.sin(a)), 1.1 + (i % 3) * 0.3, 0.5);
      });
      s.vfx.shock(O.clone().setY(0.1), 16, WHITE, 0.8, { ground: true }); s.shake(0.5); s.sfx.boom(1.6);
      s.g.fx.light(heart(), GOLD, 22, 1.4, 18); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.35);
    });
    s.at(5.95, () => { D.blades(heart(), 1000, 1.9, { mode: 0, r: 12, h: 8, spin: 7, len: 1.0, wid: 0.2, stag: 0.3, c: [GOLD, PINK, WHITE] }); s.sfx.shimmer(2.2, 3000); });
    s.at(6.3, () => { D.blades(O.clone(), 1500, 1.7, { mode: 1, r: 9.5, h: 6, spin: 12, len: 1.2, wid: 0.22, stag: 0.4, c: [WHITE, GOLD, PINK] }); s.low(() => O, 9, Math.PI * 0.4, 44, 0.25); });
    s.every(6.2, 7.7, 0.2, i => { // purifying pillars of divine light, ring by ring
      const a = i * 2.39996, r = 4.6 + (i % 3) * 1.6; const at = O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
      D.column(at, 0.9, 38, 1.0, { style: 'light', hot: WHITE, cool: GOLD, dens: 1.1 }); s.sfx.slash(1.2 + (i % 3) * 0.3);
    });
    s.span(5.8, 7.9, () => { s.v.pos.y = 1.3 + Math.sin(s.t * 14) * 0.08; });
    tick(s, 6.3, 7.8, 0.15, 0.025);
    s.at(7.05, () => s.top(() => O.clone().setY(2), 21, 62, 0.25));
    s.at(7.55, () => s.low(() => O, 8, Math.PI * 0.2, 40, 0.1));
    s.at(7.9, () => { // the purification
      s.flash(1); s.stop(0.14); s.shake(0.9); s.sfx.boom(2.4); s.sfx.bell(523, 2.6); s.sfx.crack();
      D.column(O.clone(), 3.6, 70, 1.3, { style: 'light', hot: WHITE, cool: GOLD, dens: 1.4 });
      D.column(O.clone(), 5.2, 40, 1.0, { style: 'fire', hot: 0xfff0c0, cool: PINK, dens: 0.9 });
      s.vfx.shock(heart(), 10, WHITE, 0.6); s.vfx.shock(O.clone().setY(0.1), 26, GOLD, 1.1, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 18, PINK, 1.3, { ground: true, delay: 0.1 });
      s.vfx.shards(heart(), 60, 0xff9ad0, 9, 3.4, { kind: 'petal', emissive: 0xff8ac8 }); s.vfx.shards(heart(), 60, 0xffe08a, 7, 3.4, { kind: 'petal', emissive: 0xffc84a });
      s.g.world.tint(O.x, O.z, 9, 0x6a4a10, 0.9, 0.03); s.g.world.blast(O.clone(), 14, 9); s.g.post.shockAt(heart(), 1.0, 1.1, 0.7); s.g.fx.light(heart(), WHITE, 30, 0.9, 24);
      s.wide(() => O.clone().setY(3), 21, 7.5, Math.PI, 54, 0.2); s.finish({ kb: 11, up: 12 });
    });
    s.at(8.55, () => { s.grade(0xffffff, 0); s.wide(() => O.clone().setY(4), 30, 14, Math.PI + 0.7, 50, 0.9); s.vfx.shards(heart().setY(12), 55, 0xffb0d8, 4, 4.2, { kind: 'petal', emissive: 0xff9acb }); });
  },
};

/* =============================================================== 2 · VISHNU × SHIVA */
const harihara: TeamArtDef = {
  id: 'harihara', name: 'HARIHARA · TRẬT TỰ VÀ HỦY DIỆT · VISHNU × SHIVA', vi: 'Pháp luân phân thân khóa tứ chi · Tandava truyền lửa qua Trishula · Bánh xe lửa & Con Mắt Thứ Ba', style: 'magic',
  desc: 'Vishnu + Shiva: hàng chục vòng Sudarshana khóa mục tiêu, Shiva múa Tandava truyền lửa hủy diệt, bánh xe lửa thu hẹp rồi Con Mắt Thứ Ba hóa trận đồ thành bụi sao.',
  members: [['vishnu'], ['shiva']], trigger: { kind: 'shot', range: 24, speed: 36 }, dmg: 150, dur: 9.4, col: [CYAN, EMBER, 0x100820],
  authoredFinish: true, motif: { notes: [0, 3, 7, 10, 12, 15], base: 164, type: 'sawtooth' },
  script(s) {
    const D = divine(s), O = s.origin, vi = who(s, 'vishnu'), sh = who(s, 'shiva'), full = D.full;
    const heart = () => O.clone().setY(O.y + 1.3), N = full ? 28 : 14;
    const hand = () => vi.pos.clone().add(V(0, 1.7, 0)).addScaledVector(s.fwd, 0.7);
    const tipOf = () => sh.pos.clone().add(V(0, 1.9, 0)).addScaledVector(s.fwd, 1.2);
    const limbs = [s.rel(0, 1.0, 1.55), s.rel(0, -1.0, 1.55), s.rel(0, 0.45, 0.35), s.rel(0, -0.45, 0.35)];
    const slot = (i: number, g: number, o: { p: THREE.Vector3; n: THREE.Vector3; r: number }) => {
      const contract = sm(g, 5.65, 7.05), spinUp = 1 + 3.2 * contract;
      if (i < 8) { // limb locks → contract into a cutting wheel
        const L = limbs[i % 4], off = (Math.floor(i / 4) ? 0.28 : -0.1), side = (i % 4) < 2 ? s.right : s.fwd;
        o.p.copy(L).setY(L.y + off); o.n.copy(side).multiplyScalar(i % 2 ? -1 : 1).setY(0.25);
        const R = (0.85 + 0.15 * Math.sin(g * 6 + i)) * (1 + 1.1 * contract);
        o.r = R; if (contract > 0) { const a = i * 0.8 + g * 5, rr = 2.4 * (1 - contract); o.p.set(O.x + Math.cos(a) * rr, O.y + 1.2 + Math.sin(a * 0.7) * 0.5, O.z + Math.sin(a) * rr); o.n.set(Math.cos(a), 0.5, Math.sin(a)); }
        return;
      }
      const Rg = (2.5 + (i % 6) * 0.85) * (1 - 0.93 * contract), ph = i * 1.31 + g * (1.4 + (i % 3) * 0.5) * (i % 2 ? 1 : -1) * spinUp;
      o.p.set(O.x + Math.cos(ph) * Rg, O.y + 0.5 + (i % 5) * 0.55 + 0.35 * Math.sin(g * 2 + i), O.z + Math.sin(ph) * Rg);
      o.n.set(Math.cos(ph) * 0.5, 0.85, Math.sin(ph) * 0.5); o.r = (1.0 + (i % 3) * 0.28) * (1 + 0.9 * contract);
    };
    // ------------------------------------------------ ACT I · PHÂN THÂN PHÁP LUÂN (0 – 2.9)
    s.at(0, () => {
      hush(s, 0x66a0ff, 0.5); s.pose(s.v, P.bound);
      enter(s, vi, s.rel(-8, 0, 0)); s.pose(vi, P.cast);
      if (sh === s.c) { enter(s, sh, s.rel(-10, 6, 0)); s.pose(sh, P.cross); }
      D.sky(O.clone(), 46, [0x2a40ff, 0xffd24a, 0x050a30], 3.3, { op: 0.8, fadeIn: 0.7, fadeOut: 1.0 });
      s.sfx.gong(110); s.sfx.chord([0, 3, 7, 10], 247, 2.4, 'sawtooth', 0.04);
      s.orbit(() => O.clone().setY(O.y + 1.6), 11, 3.2, Math.PI, 0.55, 54, 0.3);
    });
    s.at(0.25, () => { // one Sudarshana becomes dozens: a living gyroscope of blue-gold wheels
      D.chakras(N, 7.3, { c: [GOLD, CYAN, WHITE], fire: [0xff5a14, 0xffd070], fadeOut: 0.35 }, (i, t, set) => {
        const g = t + 0.25, ti = 0.1 + i * 0.075, u = cl((g - ti) / 0.85, 0, 1); if (u <= 0) return;
        const tmp = { p: V(), n: V(), r: 1 }; slot(i, g, tmp);
        const from = hand(), mid = from.clone().lerp(tmp.p, 0.5).add(V(Math.sin(i) * 3, 5, Math.cos(i) * 3));
        const pos = u < 1 ? bezier(from, mid, tmp.p, easeOut(u)) : tmp.p;
        set(pos, u < 1 ? V(Math.sin(g * 8 + i), 1, Math.cos(g * 8 + i)) : tmp.n, tmp.r * (0.5 + 0.5 * ease(u)), sm(g, 3.7 + (i % 7) * 0.1, 4.7 + (i % 7) * 0.1));
      });
      s.sfx.shimmer(1.8, 2600);
    });
    s.every(0.35, 2.3, 0.14, i => { // space-cutting light lines
      const a = i * 2.4, b = a + 2 + (i % 3), r1 = 14 + (i % 4) * 2;
      const p1 = O.clone().add(V(Math.cos(a) * r1, 1 + (i % 5), Math.sin(a) * r1)), p2 = O.clone().add(V(Math.cos(b) * r1, 3 - (i % 3), Math.sin(b) * r1));
      s.vfx.beam(p1, p2, 0.12, i % 2 ? CYAN : GOLD, WHITE, 0.4, { style: 'light', grow: 0.06 }); s.sfx.slash(1.5 + (i % 3) * 0.2);
    });
    tick(s, 0.9, 2.9, 0.25, 0.02);
    // ------------------------------------------------ ACT II · TANDAVA (2.9 – 5.6)
    s.at(2.8, () => {
      s.grade(0xff5a20, 0.5); s.slow(0.5, 0.3); s.flash(0.35);
      enter(s, sh, s.rel(-4.6, 3.2, 0)); s.pose(sh, P.spin);
      D.sky(O.clone(), 46, [0x8a1208, 0xff7a20, 0x100204], 3.2, { op: 0.82, fadeIn: 0.7, fadeOut: 1.0, seed: 7 });
      D.mandala(O.clone().setY(O.y + 0.08), 6.5, { life: 6.0, c: [EMBER, SAFF, WHITE], style: 3, open: 1.2, spin: () => 1.2 });
      D.mandala(O.clone(), 3.6, { life: 3.1, c: [EMBER, GOLD, WHITE], style: 3, vertical: true, face: s.fwd.clone().negate(), open: 0.6, spin: () => 1.3, follow: () => sh.pos.clone().add(V(0, 2.2, 0)).addScaledVector(s.fwd, -0.4) });
      s.sfx.drum(6, 0.12, 80); s.sfx.thunder(0.8);
    });
    s.span(2.8, 5.6, () => { // Tandava: Shiva circles the wheels with a whirling dance
      const a = s.t * 1.7; s.place(sh, O.clone().add(V(Math.cos(a) * 4.7, 0, Math.sin(a) * 4.7)).setY(0.0)); sh.root.rotation.y += 0.38;
    });
    s.every(2.9, 5.5, 0.34, i => { s.pose(sh, [P.kickHigh, P.spin, P.armsWide, P.castOne][i % 4]); s.sfx.drum(3 + (i % 3), 0.1, 90); s.g.fx.ring(sh.pos, 2.2, EMBER, 0.35); });
    s.at(3.1, () => dolly(s, () => O.clone().setY(O.y + 1.5), { d: 13, h: 3, yaw: 0.4, lh: 1.5 }, { d: 10, h: 2.2, yaw: 2.6, lh: 1.6 }, 3.1, 5.6, 56, 0.3));
    s.at(3.4, () => { // Trishula channels the destroying fire into the wheels
      s.vfx.solid((m, gl) => { const g = buildTrishula(m, gl, 4.4); g.scale.setScalar(1.1); return g; }, 0xc8a040, 0xff6a1a, 2.3, (o) => {
        o.position.copy(sh.pos).add(V(0, 1.7, 0)); o.lookAt(heart()); o.rotateZ(s.t * 2);
      }, 0.5);
      s.sfx.riser(0.9, 110, 1500, 'sawtooth', 0.14);
    });
    s.every(3.8, 5.3, 0.16, i => { // jets of fire from the trident tip into the rings
      const a = i * 1.7, to = O.clone().add(V(Math.cos(a) * (2.6 + (i % 4)), 1 + (i % 3) * 0.6, Math.sin(a) * (2.6 + (i % 4))));
      s.vfx.beam(tipOf(), to, 0.22, WHITE, EMBER, 0.5, { style: 'fire', grow: 0.08 }); s.g.fx.ring(to, 1.2, SAFF, 0.3, to.y, true);
    });
    s.at(3.9, () => { D.column(O.clone(), 2.6, 9, 2.4, { hot: 0xfff0c0, cool: EMBER, dens: 0.8, taper: 0.7 }); s.shake(0.4); });
    tick(s, 3.2, 5.6, 0.25, 0.02);
    // ------------------------------------------------ ACT III · BÁNH XE LỬA & CON MẮT THỨ BA (5.6 – 9.4)
    s.at(5.55, () => {
      s.grade(0xff7a30, 0.55); s.sfx.riser(1.4, 100, 2400, 'sawtooth', 0.15); s.shake(0.4);
      enter(s, sh, s.rel(-9, 0, 0)); s.pose(sh, P.armsWide); sh.root.rotation.y = Math.atan2(s.fwd.x, s.fwd.z);
      D.column(O.clone(), 3.4, 15, 2.0, { hot: WHITE, cool: EMBER, dens: 1.1, taper: 0.4 });
      s.low(() => O, 9.5, Math.PI * 0.45, 46, 0.3);
    });
    s.every(5.7, 7.1, 0.11, i => { // wheels pass through the target: fiery cuts
      const a = i * 1.9; const from = O.clone().add(V(Math.cos(a) * 3.5, 0.5 + (i % 4) * 0.5, Math.sin(a) * 3.5)), to = O.clone().add(V(-Math.cos(a) * 3.5, 2.2 - (i % 3) * 0.6, -Math.sin(a) * 3.5));
      s.vfx.beam(from, to, 0.14, WHITE, EMBER, 0.28, { style: 'light', grow: 0.05 }); s.sfx.slash(1.2 + (i % 4) * 0.2); s.hit(0.03, { sfx: 'light', power: 0.4 });
      if (i % 3 === 0) s.g.fx.ring(heart(), 2.4, SAFF, 0.3);
    });
    s.span(5.6, 7.1, () => { s.v.pos.y = Math.sin(s.t * 20) * 0.06; });
    s.at(6.3, () => { D.thirdEye(() => sh.pos.clone().add(V(0, 1.95, 0)), 0.5, 1.3, { open: t => sm(t, 0, 0.5) }); s.wide(() => sh.pos.clone().setY(2.1), 7, 0.4, 0.4, 42, 0.18); s.sfx.thunder(1); });
    s.at(6.75, () => { // the Third Eye tears open in the sky
      const eye = () => O.clone().add(V(0, 10.5, 0)).addScaledVector(s.fwd, -4);
      D.thirdEye(eye, 5.8, 1.9, { open: t => sm(t, 0, 0.55), hot: WHITE, cool: RED });
      s.sfx.gong(70); s.g.fx.light(eye(), RED, 18, 1.2, 20); s.shake(0.5);
      s.cam({ pos: () => O.clone().addScaledVector(s.fwd, -13).setY(2.2), look: () => O.clone().add(V(0, 8.5, 0)).addScaledVector(s.fwd, -4), fov: 60, blend: 0.3 });
    });
    s.at(7.35, () => { // atomic ray
      const eye = O.clone().add(V(0, 10.5, 0)).addScaledVector(s.fwd, -4);
      s.vfx.beam(eye, heart(), 1.4, WHITE, RED, 1.0, { style: 'plasma', grow: 0.1 }); s.vfx.beam(eye, heart(), 2.5, EMBER, VIO, 1.0, { style: 'fire', grow: 0.1 });
      s.sfx.beam(1.2, 60); s.flash(0.6); s.shake(0.8); s.g.fx.light(heart(), WHITE, 26, 0.8, 22);
      s.wide(() => O.clone().setY(2.4), 16, 6, Math.PI * 0.8, 58, 0.15);
    });
    s.every(7.4, 8.0, 0.1, () => s.hit(0.03, { sfx: 'heavy', power: 0.6 }));
    s.at(8.0, () => { // the formation detonates into stardust
      s.flash(1); s.stop(0.15); s.shake(1); s.sfx.boom(2.5); s.sfx.bell(440, 2.8); s.sfx.crack(); s.grade(0xffffff, 0);
      D.blades(heart(), 1500, 1.7, { mode: 2, r: 17, h: 1.4, spin: 2.5, len: 0.7, wid: 0.12, stag: 0.15, c: [WHITE, GOLD, CYAN] });
      s.vfx.particles({ at: heart(), n: full ? 900 : 400, spread: 'sphere', speed: 20, life: 2.0, colors: [WHITE, CYAN], size: 0.17, drag: 1.1, turb: 1.2 });
      s.vfx.shock(heart(), 12, WHITE, 0.5); s.vfx.shock(heart(), 22, EMBER, 0.9); s.vfx.shock(O.clone().setY(0.1), 30, CYAN, 1.2, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 20, GOLD, 1.3, { ground: true, delay: 0.1 });
      D.column(O.clone(), 4.2, 60, 1.0, { style: 'light', hot: WHITE, cool: CYAN, dens: 1.3 });
      s.vfx.crater(O.clone(), 7, 0x201018); s.g.post.shockAt(heart(), 1.0, 1.2, 0.7);
      s.wide(() => O.clone().setY(3), 24, 8, Math.PI, 58, 0.15); s.finish({ kb: 12, up: 12 });
    });
    s.at(8.7, () => s.wide(() => O.clone().setY(4), 32, 13, Math.PI + 0.6, 52, 0.9));
  },
};

/* =============================================================== 3 · BRAHMA × SHIVA */
const chuky: TeamArtDef = {
  id: 'chuky', name: 'CHU KỲ SINH DIỆT · BRAHMA × SHIVA', vi: 'Tiểu vũ trụ tĩnh lặng · Shiva giương Trishula · Big Bang nghịch đảo', style: 'magic',
  desc: 'Brahma + Shiva: tiểu vũ trụ vàng bọc đối thủ, bầu trời đổi đỏ-tím, đài sen khép thành khối cầu nén, đinh ba xuyên tâm kích nổ Big Bang nghịch đảo.',
  members: [['brahma'], ['shiva']], trigger: { kind: 'field', range: 13, radius: 13, time: 0.6 }, dmg: 150, dur: 9.6, col: [GOLD, RED, 0x100010],
  authoredFinish: true, motif: { notes: [0, 4, 7, 11, 12, 16], base: 155, type: 'triangle' },
  script(s) {
    const D = divine(s), O = s.origin, br = who(s, 'brahma'), sh = who(s, 'shiva'), full = D.full;
    const mid = () => O.clone().setY(O.y + 2.2), heart = () => O.clone().setY(O.y + 1.3);
    const collapse = (t: number) => 1 - 0.72 * sm(t, 5.2, 7.0);
    // ------------------------------------------------ ACT I · TIỂU VŨ TRỤ TĨNH LẶNG (0 – 3.0)
    s.at(0, () => {
      hush(s, 0xffe2a0, 0.45); s.pose(s.v, P.cross); s.slow(0.6, 1.0);
      enter(s, br, s.rel(-6.5, 3, 1)); s.pose(br, P.meditate);
      if (sh === s.c) { enter(s, sh, s.rel(-10, -4, 0)); s.pose(sh, P.cross); }
      s.sfx.gong(87); s.sfx.shimmer(1.8, 1800);
      D.mandala(O.clone(), 2.3, { life: 3.0, c: [GOLD, PINK, WHITE], style: 1, vertical: true, face: s.fwd, open: 0.8, spin: () => 0.8, follow: () => br.pos.clone().add(V(0, 2.6, 0)).addScaledVector(s.fwd, 0.9) });
      dolly(s, mid, { d: 17, h: 5.5, yaw: 0.7, lh: 1.6 }, { d: 11, h: 3.4, yaw: 0.15, lh: 1.8 }, 0, 3.0, 46, 0.4);
    });
    s.at(0.35, () => { // the golden micro-universe forms around the target
      D.sky(mid(), 7.2, [0xffb830, 0xffe9a0, 0x301800], 4.9, { bubble: true, op: 0.8, fadeIn: 1.0, fadeOut: 1.7, seed: 2 });
      D.lotus(O.clone().setY(O.y), 5.6, { life: 7.3, layers: [12, 10, 8, 6], hub: 2.0, curlIn: 6,
        open: t => (t < 2.5 ? -0.28 + 0.14 * sm(t, 0, 2.5) : t < 3.4 ? -0.14 + 1.14 * sm(t, 2.5, 3.3) : t < 5.2 ? 1 : 1 - 1.55 * sm(t, 5.2, 6.2)),
        scale: t => (t < 5.2 ? 1 : lerp(1, 0.58, sm(t, 5.2, 6.4))), glow: t => 0.15 + 0.5 * sm(t, 5.2, 6.4), spin: t => 0.12 + 0.5 * sm(t, 5, 6.5), fadeOut: 0.6 });
      D.mandala(O.clone().setY(O.y + 0.08), 7.6, { life: 4.8, c: [GOLD, PINK, WHITE], style: 1, open: 1.6, spin: () => 0.35 });
      D.veda(() => O, { life: 3.0, strands: 2, radius: t => 3.4 + Math.sin(t) * 0.1, height: () => 4.4, turns: 1.8, draw: 1.4, spin: () => 0.5, color: GOLD, bandW: 0.3 });
      s.vfx.shock(O.clone().setY(0.1), 10, GOLD, 1.0, { ground: true }); s.g.fx.light(mid(), GOLD, 12, 1.5, 12);
      s.vfx.particles({ at: mid(), n: full ? 200 : 100, spread: 'sphere', speed: 1.5, life: 3.0, colors: [WHITE, GOLD], size: 0.14, radius: 6, drag: 0.5 });
    });
    s.span(0.4, 3.0, u => { s.v.pos.y = ease(u) * 0.9; });
    tick(s, 1.5, 3.0, 0.4, 0.02);
    // ------------------------------------------------ ACT II · TĨNH LẶNG BỊ XÉ TOẠC (3.0 – 5.8)
    s.at(3.0, () => {
      s.grade(0xb01848, 0.55); s.flash(0.6); s.shake(0.55); s.stop(0.08); s.sfx.crack(); s.sfx.thunder(1.2); s.slow(0.5, 0.3);
      D.sky(mid(), 6.9, [0xff2a50, 0x8a3aff, 0x180020], 5.3, { bubble: true, op: 0.88, fadeIn: 1.1, fadeOut: 1.0, seed: 6, scale: t => (t < 3.0 ? 1 : lerp(1, 0.36, easeIn(cl((t - 3.0) / 1.7, 0, 1)))) });
      D.sky(O.clone(), 46, [0x60103a, 0x8a3aff, 0x0a0010], 4.2, { op: 0.7, fadeIn: 1.0, fadeOut: 1.2, seed: 9 });
      s.vfx.glyph(O.clone().setY(0.1), 8, RED, 'cut', 2.6); s.wide(() => mid(), 17, 4, Math.PI * 0.8, 56, 0.25);
    });
    s.every(3.1, 5.0, 0.14, i => { const a = i * 2.2, from = O.clone().add(V(Math.cos(a) * 9, 18, Math.sin(a) * 9)), to = mid().add(V(Math.cos(a) * 3.2, Math.sin(i) * 2, Math.sin(a) * 3.2)); s.g.fx.bolt(from, to, i % 2 ? RED : VIO, 0.3, 0.7, 0.07, true); });
    s.at(3.35, () => { // Shiva appears upon a floating lotus seat above the cracked cosmos
      enter(s, sh, O.clone().add(V(0, 8.5, 0))); s.pose(sh, P.slashHigh); s.face(sh, O.clone().addScaledVector(s.fwd, -6));
      D.lotus(O.clone().setY(O.y + 8.1), 2.6, { life: 3.6, layers: [10, 8, 6], open: t => sm(t, 0, 1.0), c: [0x7a1040, RED, 0xffd0a0], glow: () => 0.55, spin: () => 0.8, fadeOut: 0.5 });
      D.mandala(O.clone().setY(O.y + 8.12), 3.6, { life: 3.5, c: [EMBER, RED, WHITE], style: 3, open: 0.8, spin: () => 1.6, fadeOut: 0.5 });
      s.vfx.solid((m, gl) => { const g = buildTrishula(m, gl, 4.4); g.scale.setScalar(1.25); return g; }, 0xc8a040, 0xff3a20, 4.3, (o, a) => {
        const g = 3.35 + a * 4.3; o.position.copy(sh.pos).add(V(0, 1.9, 0)); const down = g > 6.7; o.lookAt(o.position.clone().add(V(0, down ? -1 : 1, 0))); o.rotateZ(g * 3);
      }, 0.5);
      s.sfx.drum(6, 0.12, 70); s.sfx.riser(1.6, 90, 1800, 'sawtooth', 0.12);
      s.cam({ pos: () => O.clone().addScaledVector(s.fwd, -7).setY(0.9), look: () => O.clone().setY(O.y + 8.8), fov: 58, blend: 0.35 });
    });
    s.every(3.8, 6.0, 0.22, () => { // the flames of the age's end gather into the trident
      const tip = sh.pos.clone().add(V(0, 5.6, 0)); s.vfx.particles({ at: tip, n: 70, spread: 'implode', radius: 5.5, life: 0.9, colors: [EMBER, WHITE], size: 0.16 });
    });
    s.at(4.2, () => {
      s.vfx.orb(() => sh.pos.clone().add(V(0, 5.5, 0)), 1.5, WHITE, RED, 2.4, { style: 2, grow: 1.4 });
      D.thirdEye(() => sh.pos.clone().add(V(0, 1.95, 0)), 0.5, 1.5, { open: t => sm(t, 0, 0.5) }); s.sfx.thunder(1);
    });
    s.at(4.8, () => s.wide(() => O.clone().setY(O.y + 5), 22, 3, Math.PI * 0.85, 58, 0.5));
    tick(s, 3.3, 5.7, 0.28, 0.03);
    // ------------------------------------------------ ACT III · KHÉP SEN · ĐINH BA · BIG BANG NGHỊCH ĐẢO (5.8 – 9.6)
    s.at(5.7, () => {
      s.grade(0xffd0a0, 0.5); enter(s, br, s.rel(-6.5, 3, 1)); s.pose(br, P.cast); s.sfx.chord([0, 5, 7, 12], 196, 2.2, 'triangle', 0.06); s.sfx.gong(98);
      s.vfx.orb(() => mid(), 2.5, 0xffe28a, RED, 2.0, { style: 3, grow: 1.0 }); s.g.fx.light(mid(), GOLD, 20, 1.6, 14);
      s.orbit(() => mid(), 12, 3.5, 0.2, 0.8, 52, 0.3);
    });
    s.span(6.65, 7.3, u => { s.place(sh, O.clone().add(V(0, lerp(8.5, 2.4, easeIn(u)), 0))); s.pose(sh, P.dive); });
    s.at(6.65, () => { s.sfx.whoosh?.(0.5, 1200, 0.4); s.cam({ pos: () => sh.pos.clone().add(V(4, 4, 4)).addScaledVector(s.fwd, -2), look: () => mid(), fov: 56, blend: 0.18 }); });
    s.at(7.0, () => { D.singularity(mid(), 0.85, t => 0.15 + 1.5 * sm(t, 0, 0.8), { c: [WHITE, RED, VIO] }); D.blades(mid(), 1500, 0.95, { mode: 3, r: 16, h: 0, spin: 5, len: 0.9, wid: 0.16, stag: 0.2, c: [GOLD, RED, VIO] }); s.slow(0.35, 0.7); s.sfx.riser(0.8, 60, 2600, 'sawtooth', 0.15); });
    s.at(7.3, () => { // trident through the heart of the compressed cosmos
      s.cam({ pos: () => mid().add(V(2.6, 2.0, 3.4)), look: () => mid(), fov: 40, blend: 0.1 });
      s.flash(0.45); s.shake(0.7); s.sfx.crack(); s.vfx.shock(mid(), 5, WHITE, 0.3); s.g.fx.light(mid(), RED, 24, 0.5, 16);
    });
    tick(s, 5.9, 7.4, 0.25, 0.03);
    s.at(7.85, () => { // inverse Big Bang
      s.flash(1); s.stop(0.16); s.shake(1); s.sfx.boom(2.6); s.sfx.bell(330, 3.0); s.grade(0xffffff, 0);
      D.sky(mid(), 44, [WHITE, GOLD, VIO], 1.7, { bubble: true, op: 0.92, fadeIn: 0.12, fadeOut: 1.3, seed: 1, scale: t => 0.04 + 0.96 * easeOut(cl(t / 1.0, 0, 1)) });
      D.blades(mid(), 1600, 1.9, { mode: 2, r: 26, h: 2.2, spin: 3, len: 0.9, wid: 0.15, stag: 0.12, c: [WHITE, GOLD, VIO] });
      D.floor(O.clone(), 38, [GOLD, WHITE, VIO], 1.8, { op: 0.85, swirl: 2, fadeIn: 0.15, fadeOut: 1.3, y: 0.09 });
      for (let i = 0; i < 4; i++) s.vfx.shock(mid(), 14 + i * 9, [WHITE, GOLD, RED, VIO][i], 0.7 + i * 0.25, { delay: i * 0.07 });
      s.vfx.shock(O.clone().setY(0.1), 34, GOLD, 1.3, { ground: true });
      s.vfx.particles({ at: mid(), n: full ? 900 : 400, spread: 'sphere', speed: 22, life: 2.2, colors: [WHITE, GOLD], size: 0.17, drag: 1.0, turb: 1.4 });
      D.column(O.clone(), 4.5, 55, 1.2, { style: 'light', hot: WHITE, cool: VIO, dens: 1.2 });
      s.vfx.crater(O.clone(), 8, 0x180828); s.g.post.shockAt(mid(), 1.1, 1.2, 0.8); s.g.fx.light(mid(), WHITE, 32, 1.0, 26);
      s.wide(() => mid(), 25, 9, Math.PI, 62, 0.1); s.finish({ kb: 14, up: 13 });
    });
    s.at(8.6, () => s.wide(() => O.clone().setY(4), 34, 15, Math.PI + 0.5, 52, 0.9));
  },
};

/* =============================================================== 4 · BRAHMA + VISHNU + SHIVA */
const trimurti: TeamArtDef = {
  id: 'trimurti', name: 'ĐẠI LUÂN HỒI VŨ TRỤ · TRIMURTI', vi: 'Sáng Tạo — Bảo Tồn — Hủy Diệt & Tái Sinh', style: 'magic',
  desc: 'Brahma + Vishnu + Shiva: đại dương ngân hà, Đại Liên Hoa Khai Thiên nâng mục tiêu, hệ mặt trời pháp luân Sudarshana, ba pháp tướng hợp nhất — Con Mắt Thứ Ba kéo vũ trụ vào điểm kỳ dị rồi bùng thành đại hồng thủy ánh sáng.',
  members: [['brahma'], ['vishnu'], ['shiva']], strict: true, trigger: { kind: 'field', range: 14, radius: 14, time: 0.75 }, dmg: 185, dur: 12.6, col: [GOLD, CYAN, 0x080418],
  authoredFinish: true, motif: { notes: [0, 4, 7, 11, 12, 16, 19], base: 146, type: 'triangle' },
  script(s) {
    const D = divine(s), O = s.origin, br = who(s, 'brahma'), vi = who(s, 'vishnu'), sh = who(s, 'shiva'), full = D.full;
    const Y = 5.5, lift = (g: number) => Y * sm(g, 2.0, 4.8), collapse = (g: number) => 1 - 0.995 * sm(g, 10.0, 10.95);
    const C = () => O.clone().setY(O.y + Y + 0.2), heart = () => O.clone().setY(O.y + lift(s.t) + 1.3);
    const sky = () => V(O.x, O.y + 24, O.z);
    const hand = () => vi.pos.clone().add(V(0, 1.7, 0)).addScaledVector(s.fwd, 0.7);
    // ------------------------------------------------ ACT I · SÁNG TẠO (0 – 3.8)
    s.at(0, () => {
      hush(s, 0x8a7aff, 0.3); s.pose(s.v, P.float); s.slow(0.6, 0.8);
      enter(s, br, s.rel(-8, 5, 1)); s.pose(br, P.meditate);
      if (vi === s.c) { enter(s, vi, s.rel(-10, -7, 0)); s.pose(vi, P.cross); }
      if (sh === s.c) { enter(s, sh, s.rel(-11, 0, 0)); s.pose(sh, P.cross); }
      D.floor(O.clone(), 36, [0x2a2ae0, 0x9affff, 0x04041a], 10.5, { op: 0.95, swirl: 1.3, fadeIn: 1.4, fadeOut: 1.0 });
      D.sky(O.clone(), 48, [0x5a2ad8, 0xffc080, 0x06041a], 11.6, { op: 0.88, fadeIn: 1.2, fadeOut: 1.0, seed: 3, scale: t => collapse(t) });
      s.sfx.gong(73); s.sfx.shimmer(2.4, 1600); s.sfx.chord([0, 7, 12, 16], 147, 3, 'sine', 0.07);
      dolly(s, () => O.clone().setY(O.y + 1.6 + lift(s.t)), { d: 15, h: 3.2, yaw: 0.3, lh: 1.6 }, { d: 20, h: 9, yaw: -0.5, lh: 3.5 }, 0, 3.8, 55, 0.4);
    });
    s.at(0.6, () => { // Great Lotus of Creation rises from the galaxy ocean carrying the target
      D.lotus(O.clone().setY(O.y + 0.1), 8.2, { life: 11.2, layers: [18, 14, 10, 8, 6], open: t => sm(t, 0, 2.8), lift: t => lift(t + 0.6), scale: t => collapse(t + 0.6),
        glow: t => 0.2 + 0.7 * sm(t, 3.2, 3.9) - 0.4 * sm(t, 4.5, 6), spin: t => 0.12 + 0.55 * sm(t, 6, 9), fadeOut: 0.3 });
      D.mandala(O.clone().setY(O.y + 0.1), 15, { life: 11.3, c: [GOLD, PINK, WHITE], style: 1, open: 2.4, spin: () => 0.4, scale: t => collapse(t + 0.6), fadeOut: 0.3 });
      D.mandala(O.clone(), 11, { life: 10.9, c: [GOLD, CYAN, WHITE], style: 0, open: 2.2, spin: t => -(0.7 + 1.6 * sm(t, 6, 9)), follow: () => O.clone().setY(O.y + 0.35 + lift(s.t)), scale: t => collapse(t + 0.6), fadeOut: 0.3 });
      s.vfx.shock(O.clone().setY(0.1), 20, GOLD, 1.2, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 13, PINK, 1.4, { ground: true, delay: 0.15 });
      s.vfx.particles({ at: O.clone().setY(0.2), n: full ? 300 : 150, spread: 'up', speed: 11, life: 2.8, colors: [PINK, GOLD], size: 0.22, gravity: 0.5, swirl: 1.0 });
      s.g.fx.light(heart(), GOLD, 16, 1.6, 16); s.flash(0.35); s.sfx.bell(294, 3); s.shake(0.3);
    });
    s.span(0, 11.15, () => { s.v.pos.y = lift(s.t) + 0.12 * Math.sin(s.t * 2); });
    s.at(1.3, () => { // Vedas raise the target into the void
      D.veda(() => O, { life: 4.0, strands: 4, radius: t => lerp(6.2, 2.0, ease(cl(t / 2.6, 0, 1))), height: t => lerp(2.5, 9, sm(t, 0, 3.2)), turns: 2.6, draw: 1.4, spin: t => 1.0 + t * 0.6, color: GOLD });
      D.veda(() => O, { life: 3.6, strands: 3, radius: t => lerp(4.6, 1.6, ease(cl(t / 2.4, 0, 1))), height: t => lerp(2, 8, sm(t, 0, 3)), turns: 2.2, draw: 1.2, spin: t => -(1.5 + t), color: PINK, delay: 0.1 });
      s.sfx.chord([0, 4, 7, 12], 220, 3, 'triangle', 0.05);
    });
    s.at(1.8, () => avatar(s, br, 0xffd060, 9.5, 3.0, () => O.clone().addScaledVector(s.fwd, 22), () => O, [GOLD, PINK, WHITE], 1, 0, 1.0));
    tick(s, 1.4, 3.7, 0.3, 0.02);
    // ------------------------------------------------ ACT II · BẢO TỒN (3.8 – 7.2)
    s.at(3.75, () => {
      s.grade(0x4aa0ff, 0.5); s.flash(0.3); s.slow(0.55, 0.3);
      enter(s, vi, s.rel(-10, -7, 0)); s.pose(vi, P.cast);
      avatar(s, vi, CYAN, 9.5, 3.7, () => O.clone().addScaledVector(s.right, 25).addScaledVector(s.fwd, 4), () => O, [CYAN, GOLD, WHITE], 2, 0, 1.0);
      s.sfx.gong(110); s.sfx.chord([0, 5, 7, 12], 330, 3, 'sine', 0.06);
    });
    s.at(3.95, () => { // a solar system of colossal Sudarshana wheels locks every dimension
      const n = full ? 24 : 12, per = n / 3, TIER = [8.5, 13, 18], RAD = [2.6, 3.4, 4.2], W = [1.5, 0.95, 0.6];
      const q = [new THREE.Quaternion(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0.1)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0, -0.45))];
      const tmpP = V(), tmpN = V(), tmpU = V(0, 1, 0), base = new THREE.Vector3();
      D.chakras(n, 7.0, { c: [GOLD, CYAN, WHITE], fire: [0xff9a20, 0xffe090], teeth: 24, fadeOut: 0.5 }, (i, t, set) => {
        const g = t + 3.95, tier = i % 3, k = Math.floor(i / 3) / per, warp = g + 2.2 * sm(g, 9.4, 10.95) * (g - 9.4);
        const dir = tier % 2 ? -1 : 1, ph = k * Math.PI * 2 + tier * 0.9 + warp * W[tier] * dir, R = TIER[tier] * (1 - 0.97 * sm(g, 10.0, 10.95));
        const grow = sm(t - (i / n) * 0.9, 0, 0.6) * (1 - 0.7 * sm(g, 10.0, 10.95));
        tmpP.set(Math.cos(ph) * R, 0, Math.sin(ph) * R).applyQuaternion(q[tier]); tmpN.set(Math.cos(ph) * 0.55, 0.85, Math.sin(ph) * 0.55).applyQuaternion(q[tier]);
        base.copy(O).setY(O.y + Y + 0.2); set(tmpP.add(base), tmpN, RAD[tier] * grow, 0.25 + 0.4 * sm(g, 9.4, 10.5)); void tmpU;
      });
      D.mandala(C(), 12.5, { life: 6.9, c: [CYAN, GOLD, WHITE], style: 2, vertical: true, face: s.right, open: 1.0, spin: t => 0.8 + t * 0.3, scale: t => 1 - 0.97 * sm(t + 3.95, 10.0, 10.95), fadeOut: 0.3 });
      D.mandala(C(), 12.5, { life: 6.9, c: [GOLD, CYAN, WHITE], style: 1, vertical: true, face: s.fwd, open: 1.2, spin: t => -(0.9 + t * 0.3), scale: t => 1 - 0.97 * sm(t + 3.95, 10.0, 10.95), fadeOut: 0.3, delay: 0.2 });
      s.vfx.beam(hand(), C(), 0.5, CYAN, BLUE, 2.2, { style: 'spiral' }); s.pose(vi, P.throwFwd); s.sfx.shimmer(2.2, 3200); s.sfx.riser(1.2, 150, 2000, 'sine', 0.1);
      s.vfx.shock(C(), 22, CYAN, 1.0); s.vfx.shock(O.clone().setY(0.1), 30, BLUE, 1.4, { ground: true });
      s.orbit(() => C(), 27, 8, Math.PI, 0.32, 56, 0.5);
    });
    tick(s, 4.2, 7.1, 0.25, 0.02);
    // ------------------------------------------------ ACT III · HỦY DIỆT & TÁI SINH (7.2 – 12.6)
    s.at(7.0, () => { s.grade(0xfff0d0, 0.55); s.slow(0.4, 0.55); s.sfx.riser(2.2, 80, 2600, 'sawtooth', 0.14); });
    s.at(7.25, () => { // the three gods rise into the sky and their pháp tướng converge
      enter(s, sh, V(O.x, O.y + 15.2, O.z)); s.pose(sh, P.spin); enter(s, br, V(O.x + s.right.x * -6.5, O.y + 12.6, O.z + s.right.z * -6.5)); s.pose(br, P.cast); enter(s, vi, V(O.x + s.right.x * 6.5, O.y + 12.6, O.z + s.right.z * 6.5)); s.pose(vi, P.cast);
      D.mandala(O.clone().setY(O.y + 14.9), 5.2, { life: 5.0, c: [EMBER, RED, WHITE], style: 3, open: 1.0, spin: () => 1.8, scale: t => 1 - 0.97 * sm(t + 7.25, 10.0, 10.95), fadeOut: 0.3 });
      const ang0 = Math.atan2(s.fwd.x, s.fwd.z), colors = [0xffd060, CYAN, 0xff6a50], halos: C3[] = [[GOLD, PINK, WHITE], [CYAN, GOLD, WHITE], [EMBER, RED, WHITE]], who3 = [br, vi, sh];
      who3.forEach((p, i) => {
        const a = ang0 + i * Math.PI * 2 / 3 + 0.8;
        avatar(s, p, colors[i], 11, 2.0, () => { const u = ease(sm(s.t, 8.0, 9.2)), r = lerp(26, 0.5, u); return V(O.x + Math.sin(a + u * 2.2) * r, O.y + lerp(12, 14, u), O.z + Math.cos(a + u * 2.2) * r); },
          () => V(O.x, O.y + 22, O.z), halos[i], i === 2 ? 3 : i === 1 ? 2 : 1, 0, 0.9);
      });
      s.cam({ pos: () => O.clone().addScaledVector(s.fwd, -19).setY(O.y + 2), look: () => O.clone().setY(O.y + 18), fov: 60, blend: 0.5 });
      s.sfx.gong(65); s.shake(0.4);
    });
    s.every(7.3, 9.1, 0.3, i => { s.pose(sh, [P.kickHigh, P.spin, P.armsWide, P.castOne][i % 4]); s.sfx.drum(4 + (i % 3), 0.12, 70); sh.root.rotation.y += 0.8; });
    s.at(8.9, () => s.orbit(() => V(O.x, O.y + 14, O.z), 23, 4, 0, 0.5, 62, 0.3));
    s.at(9.2, () => { // united form + the sky mandala of the three gods
      D.mandala(V(O.x, O.y + 23, O.z), 26, { life: 2.2, c: [GOLD, CYAN, RED], style: 0, open: 0.8, spin: t => 2 + t * 3, fadeOut: 0.6, scale: t => 1 - 0.97 * sm(t + 9.2, 10.0, 10.95) });
      avatar(s, sh, 0xfff0d0, 12.5, 1.9, () => V(O.x, O.y + 13, O.z), () => O.clone().addScaledVector(s.fwd, -30), [GOLD, CYAN, RED], 0, 0, 0.3);
      s.vfx.shock(sky(), 16, WHITE, 0.9); s.flash(0.5); s.sfx.boom(1.8); s.sfx.bell(262, 3);
    });
    s.at(9.35, () => { // Third Eye
      D.thirdEye(() => sky().addScaledVector(s.fwd, -5), 8, 1.9, { open: t => sm(t, 0, 0.55), hot: WHITE, cool: RED });
      s.cam({ pos: () => O.clone().addScaledVector(s.fwd, -24).setY(O.y + 3), look: () => sky().add(V(0, -1, 0)), fov: 62, blend: 0.25 }); s.sfx.gong(60); s.shake(0.6);
    });
    s.at(9.85, () => { // tri-colour divine power descends on wheel-core and lotus
      const E = sky().addScaledVector(s.fwd, -5), T = C();
      [GOLD, CYAN, RED].forEach((c, i) => { const a = i * Math.PI * 2 / 3, off = V(Math.cos(a) * 3, 0, Math.sin(a) * 3); s.vfx.beam(E.clone().add(off), T, 0.9, c, WHITE, 1.15, { style: 'spiral', grow: 0.15 }); });
      s.vfx.beam(E, T, 2.2, WHITE, GOLD, 0.9, { style: 'plasma', grow: 0.12, delay: 0.25 });
      s.sfx.beam(1.4, 70); s.top(() => C(), 17, 62, 0.15); s.shake(0.7);
    });
    s.at(10.1, () => { s.flash(0.7); s.stop(0.1); s.sfx.boom(2); s.vfx.shock(C(), 14, WHITE, 0.8); s.vfx.shock(O.clone().setY(0.1), 34, GOLD, 1.2, { ground: true }); s.g.fx.light(C(), WHITE, 30, 1.0, 24); s.g.post.shockAt(C(), 1.0, 1.0, 0.8); s.sfx.riser(1.0, 60, 3000, 'sawtooth', 0.16); });
    s.at(10.15, () => { // the structure collapses into one point
      D.blades(C(), 1600, 1.05, { mode: 3, r: 24, h: 0, spin: 4, len: 1.0, wid: 0.18, stag: 0.15, c: [GOLD, CYAN, RED] });
      D.singularity(C(), 1.2, t => 0.2 + 1.6 * sm(t, 0.3, 1.0), { c: [WHITE, EMBER, VIO] });
      dolly(s, C, { d: 22, h: 8, yaw: 0.6, lh: 0 }, { d: 7, h: 2, yaw: 0.2, lh: 0 }, 10.4, 11.15, 52, 0.25);
    });
    s.at(10.7, () => s.slow(0.2, 0.8));
    tick(s, 7.5, 10.9, 0.2, 0.015);
    s.at(11.2, () => { // the flood of light
      s.flash(1); s.stop(0.18); s.shake(1.2); s.sfx.boom(2.8); s.sfx.bell(220, 3.6); s.sfx.crack(); s.sfx.thunder(1.2); s.grade(0xffffff, 0);
      D.sky(C(), 60, [WHITE, GOLD, VIO], 1.9, { bubble: true, op: 0.95, fadeIn: 0.1, fadeOut: 1.4, seed: 5, scale: t => 0.03 + 0.97 * easeOut(cl(t / 1.1, 0, 1)) });
      D.floor(O.clone(), 46, [GOLD, WHITE, CYAN], 2.2, { op: 0.9, swirl: 2.2, fadeIn: 0.12, fadeOut: 1.5, y: 0.1 });
      D.blades(C(), 1600, 2.1, { mode: 2, r: 38, h: 0, spin: 3, len: 1.0, wid: 0.17, stag: 0.1, c: [WHITE, GOLD, CYAN] });
      for (let i = 0; i < 5; i++) s.vfx.shock(C(), 16 + i * 10, [WHITE, GOLD, CYAN, PINK, VIO][i], 0.8 + i * 0.25, { delay: i * 0.06 });
      s.vfx.shock(O.clone().setY(0.1), 44, GOLD, 1.5, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 30, WHITE, 1.7, { ground: true, delay: 0.12 });
      for (let i = 0; i < (full ? 14 : 7); i++) { const a = i / 14 * Math.PI * 2 + 0.3, r = 7 + (i % 3) * 7; D.column(O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), 1.5, 55, 1.4, { style: 'light', hot: WHITE, cool: i % 2 ? CYAN : GOLD, dens: 1.2, delay: i * 0.03 }); }
      D.column(O.clone(), 6.5, 80, 1.5, { style: 'light', hot: WHITE, cool: GOLD, dens: 1.5 });
      s.vfx.particles({ at: C(), n: full ? 1200 : 500, spread: 'sphere', speed: 26, life: 2.6, colors: [WHITE, GOLD], size: 0.2, drag: 0.9, turb: 1.6 });
      s.vfx.crater(O.clone(), 12, 0x1a0a30); s.g.world.blast(O.clone(), 24, 12); s.g.post.shockAt(C(), 1.3, 1.4, 0.9); s.g.fx.light(C(), WHITE, 40, 1.2, 34);
      s.wide(() => C().setY(C().y - 2), 30, 12, Math.PI, 66, 0.1); s.finish({ kb: 16, up: 16 });
    });
    s.at(12.0, () => { s.wide(() => O.clone().setY(5), 44, 18, Math.PI + 0.5, 54, 1.0); s.vfx.shards(O.clone().setY(14), 55, 0xffb0d8, 5, 4.4, { kind: 'petal', emissive: 0xff9acb }); s.vfx.shards(O.clone().setY(16), 55, 0xffe08a, 4, 4.4, { kind: 'petal', emissive: 0xffc84a }); });
  },
};

export const TRIMURTI_ARTS: TeamArtDef[] = [trimurti, khaithien, harihara, chuky];
void SAFF;
