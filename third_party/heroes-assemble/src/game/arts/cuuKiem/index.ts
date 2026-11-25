import * as THREE from 'three';
import type { Player } from '../../player';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { V, lerp, ease, easeIn, easeOut, hush } from '../kit';
import { hand, tip } from '../blocking';
import type { SliceCut } from '../../vfx/spatialSlice';
import { aimBlade, smooth, syncRig } from '../songKiem/ik';
import { spawnRift } from '../lienHop/fx';
import { Flare, Giants, MinhGioi, PAL, SwordRain, ThreadCage } from './parts';

/**
 * LIÊN HỢP · CỬU KIẾM MINH GIỚI — Zoru (Tam Kiếm Lưu) × Saseke (Nhẫn Giả Lục Đạo).  Built from zero.
 *
 *  MỞ ĐẦU   0.0 – 4.6    Lãnh Địa Hắc Hỏa Minh Giới: the floor becomes an obsidian mirror inked with a six-tomoe Rinnegan and the
 *                        nine-sword seal, ringed by Amaterasu black fire and emerald hellfire. Zoru hurls an Enma blade; Saseke
 *                        trades places with it (Amenotejikara). 24 Kusanagi light-blades and Enma haki-blades rain down and pin the
 *                        target, Chidori and red-black Haki lightning knit between them.
 *  DIỄN BIẾN 4.6 – 9.55  Slow-breath stillness. The Đại Pháp Luân Cửu Kiếm — nine colossal blades (Susanoo crystal in black flame ×5,
 *                        Diêm Vương black steel in red/green Haki ×4) — rises as a wheel, swings its points down on the target and
 *                        throws nine razor threads through the space around him: a polyhedral cage.
 *  CAO TRÀO  9.55 – 15.6 Both swordsmen turn to lightning and cross in an X at the exact instant the nine blades hit the floor, stop
 *                        back to back, sheathe — "KENG!" and a cross of light — and the screen itself is cut along nine planes that
 *                        slide apart before the whole arena detonates in Amaterasu, Kirin lightning and a Haki blade-storm.
 */
export const CUUKIEM_DUR = 15.6;
const T = { swap: 1.3, rain0: 1.75, wheel: 4.6, lock: 6.4, face: 8.0, step: 8.95, dash0: 9.7, dash1: 10.9, hit: 10.3, keng: 11.25, cut: 11.45 };
const SL0 = .05, SL1 = .55, SM0 = .92, SM1 = 1.02;
const SLAM = T.cut + SM1;                  // the planes shut, the arena detonates
const HUES = [PAL.green, PAL.violet, PAL.red, 0xe8c8ff];
const Y = new THREE.Vector3(0, 1, 0);

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: string[]) => cast(s).find(p => ids.includes(p.char));
const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

interface St {
  Z: Player; S: Player; AX: THREE.Vector3; PR: THREE.Vector3; O: THREE.Vector3;
  stage: MinhGioi; giants: Giants; rain: SwordRain; cage: ThreadCage | null; flares: Flare[];
  anchors: THREE.Vector3[]; land: number[]; lockHilt: THREE.Vector3[]; lockDir: THREE.Vector3[];
  restoreSwords: (() => void)[]; sheathed: boolean; drawn: boolean; trails: boolean;
  cuts: SliceCut[]; armed: boolean; released: boolean; exploded: boolean; disposed: boolean; ground: { p: THREE.Vector3; d: THREE.Vector3; hue: number }[];
}

function dispose(st: St, s: ArtScene) {
  if (st.disposed) return; st.disposed = true;
  st.stage.dispose(); st.giants.dispose(); st.rain.dispose(); st.cage?.dispose(); st.flares.forEach(f => f.dispose());
  s.g.post.slicer.release();
}

/** Attach real sword props to the wielding joints for the take; `sheathe` returns them to their saya. */
function drawSwords(s: ArtScene, st: St) {
  const grab = (p: Player, i: number, parent: THREE.Object3D) => {
    const o = p.m.swords[i]?.group; if (!o) return;
    const prev = o.parent, pos = o.position.clone(), q = o.quaternion.clone(), vis = o.visible, sc = o.scale.clone();
    const back = () => { prev?.add(o); o.position.copy(pos); o.quaternion.copy(q); o.scale.copy(sc); o.visible = vis; };
    st.restoreSwords.push(back); s.onExit(back);
    parent.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.visible = true;
  };
  grab(st.Z, 0, st.Z.rig.gripR); grab(st.Z, 1, st.Z.rig.gripL); grab(st.Z, 2, st.Z.rig.mouth);
  grab(st.S, 0, st.S.rig.gripR);
  st.drawn = true;
}
function sheathe(st: St) { for (const f of st.restoreSwords.splice(0)) f(); st.sheathed = true; }

function init(s: ArtScene, Z: Player, S: Player): St {
  const g = s.g, O = s.origin.clone().setY(0);
  const stage = new MinhGioi(g, O, s.full, 32);
  const giants = new Giants(g), rain = new SwordRain(g, 24);
  const st: St = {
    Z, S, AX: s.right.clone(), PR: s.fwd.clone(), O, stage, giants, rain, cage: null, flares: [new Flare(g, 0xe6d2ff), new Flare(g, PAL.red), new Flare(g, PAL.violet)],
    anchors: [], land: [], lockHilt: [], lockDir: [], restoreSwords: [], sheathed: false, drawn: false, trails: false,
    cuts: [], armed: false, released: false, exploded: false, disposed: false, ground: [],
  };
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2 + (hash(i) - .5) * .14, r = 8.4 + (i % 3) * 1.15;
    st.anchors.push(O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r))); st.land.push(T.rain0 + i * .085);
  }
  stage.hideArena(true);
  // keep the volumetric fires on the far hemisphere (behind the target as seen from the caster) so they frame, never veil, the camera
  stage.fires.forEach((r, i) => { const a = (i / Math.max(1, stage.fires.length - 1) - .5) * 2.5, d = s.fwd.clone().applyAxisAngle(Y, a).multiplyScalar(19 + (i % 2) * 2); r.base.x = O.x + d.x; r.base.z = O.z + d.z; r.f.mesh.position.x = r.base.x; r.f.mesh.position.z = r.base.z; });
  const bigAt = [s.fwd.clone().multiplyScalar(7), s.right.clone().multiplyScalar(9).addScaledVector(s.fwd, 3), s.right.clone().multiplyScalar(-9).addScaledVector(s.fwd, 3)];
  stage.big.forEach((b, i) => { const d = bigAt[i % 3]; b.f.mesh.position.x = O.x + d.x; b.f.mesh.position.z = O.z + d.z; });
  s.onExit(() => dispose(st, s)); s.vfx.onRelease(() => dispose(st, s));
  return st;
}

/** Nine-blade wheel as a pure function of scene time: rise → swing points down → plunge into the floor. */
function giantState(st: St, i: number, t: number) {
  const O = st.O, L = st.giants.L, n = 9;
  const tau = Math.min(Math.max(t - T.wheel, 0), 1.8);
  const rot = .3 + 1.1 * tau - .5 * (.98 / 1.8) * tau * tau;
  const a = i / n * Math.PI * 2 + rot, radial = V(Math.cos(a), 0, Math.sin(a)), tangent = V(-Math.sin(a), 0, Math.cos(a));
  const rise = ease(seg(t, T.wheel, 6.0)), grow = easeOut(seg(t, T.wheel + i * .08, T.wheel + .9 + i * .08));
  const phi = .42 * ease(seg(t, 5.7, T.lock)) + .02 * Math.sin(t * 2 + i) + .012 * Math.sin(t * 41 + i * 2) * seg(t, T.lock, 9.8);
  const sway = .03 * Math.sin(t * 1.7 + i) * (1 - seg(t, T.lock, T.lock + .3));
  const hy = 20 + 10 * rise + .3 * Math.sin(t * 1.3 + i * .7);
  const hiltL = O.clone().addScaledVector(radial, 13).setY(hy);
  const dirL = V(0, -1, 0).multiplyScalar(Math.cos(phi + sway)).addScaledVector(radial, -Math.sin(phi + sway)).normalize();
  const hiltLock = O.clone().addScaledVector(radial, 13).setY(30), dirLock = V(0, -1, 0).multiplyScalar(Math.cos(.42)).addScaledVector(radial, -Math.sin(.42)).normalize();
  const e = easeIn(seg(t, 9.85, T.hit));
  let hilt = hiltL, dir = dirL;
  if (t >= 9.85) {
    const hiltEnd = O.clone().addScaledVector(radial, 4.4).setY(L - .4), tipEnd = O.clone().addScaledVector(radial, 3.4).setY(-.4);
    const tipLock = hiltLock.clone().addScaledVector(dirLock, L);
    hilt = hiltLock.clone().lerp(hiltEnd, e); dir = tipLock.lerp(tipEnd, e).sub(hilt).normalize();
    if (t > T.hit) hilt.addScaledVector(tangent, Math.sin(t * 70) * .12 * Math.exp(-(t - T.hit) * 7));
  }
  return { hilt, dir, tangent, grow, radial };
}

function script(s: ArtScene) {
  const g = s.g, t = s.t, post = g.post, full = s.full;
  const Zr = who(s, ['kaito']), Sr = who(s, ['sasuke']);
  if (!Zr || !Sr || Zr === Sr) return; // needs both swordsmen
  let st = s.vars.ck as St | undefined;
  if (!st) { st = init(s, Zr, Sr); s.vars.ck = st; }
  const { Z, S, AX, PR, O, stage, giants, rain } = st;
  const P3 = (a: number, u: number, p: number) => O.clone().addScaledVector(AX, a).addScaledVector(PR, p).setY(u);
  const ring = (a: number, d: number, h: number) => O.clone().addScaledVector(PR.clone().negate().applyAxisAngle(Y, a), d).setY(h);
  const lookO = (y: number) => () => O.clone().setY(y);
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend = 0) => s.cam({ pos, look, fov, blend });
  const chest = () => s.v.pos.clone().setY(s.v.pos.y + 1.15);
  const side = s.c === g.player ? 'p' : 'b';
  const sfx = s.sfx, vfx = s.vfx;
  const ZP = P3(-5.8, 0, 3.2), SP = P3(5.8, 0, 3.2), KP = P3(3.4, 0, 6.2);
  const ZD0 = P3(-11, 0, -8), ZD1 = P3(11, 0, 8), SD0 = P3(11, 0, -8), SD1 = P3(-11, 0, 8);
  const faceYaw = (p: Player, to: THREE.Vector3, add = 0) => { s.face(p, to); p.root.rotation.y += add; };

  // ======================================================================= one-shot cues
  s.at(0, () => {
    for (const p of [Z, S]) if (!p.root.visible) s.show(p, true, false);
    s.place(Z, P3(-6.5, 0, -2), O); s.place(S, P3(6.5, 0, -2), O);
    s.pose(Z, P.stand, true); s.pose(S, P.stand, true); s.pose(s.v, P.bound, true);
    hush(s, 0x4a2a80, .5); s.flash(.7); s.shake(.5);
    g.callout('LÃNH ĐỊA HẮC HỎA MINH GIỚI', 'Mặt đất hóa gương hắc ngọc · Rinnegan × Cửu Kiếm', 'ult', side);
    sfx.drum(3, .22, 70); sfx.riser(1.6, 70, 420, 'sawtooth', .1);
    cam(() => ring(0, 25 - 1.1 * s.t, 21 - 3.4 * s.t), lookO(1), 52, 0);
  });
  s.at(.35, () => { sfx.boom(1.6); s.vfx.shock(O.clone().setY(.1), 44, PAL.violet, 1.6, { ground: true, r0: 1 }); s.vfx.shock(O.clone().setY(.12), 30, PAL.green, 1.3, { ground: true, r0: 1, delay: .15 });
    s.vfx.particles({ at: O.clone().setY(.2), n: full ? 160 : 70, life: 2.2, speed: 6, spread: 'disc', colors: [0x1a0030, PAL.violet], gravity: -2, size: 1.1, radius: 14 }); });
  s.at(1.0, () => { drawSwords(s, st!); sfx.click(); s.pose(Z, P.slashSide, true); s.pose(S, P.castOne, true);
    st!.trails = true;
    vfx.edge(() => hand(Z, 'R'), () => tip(Z, 'handR', 0), PAL.red, 9); vfx.edge(() => hand(Z, 'L'), () => tip(Z, 'handL', 1), PAL.green, 9);
    vfx.edge(() => hand(S, 'R'), () => tip(S, 'handR', 0), PAL.violet, 9); });
  // Zoru hurls an Enma blade; Saseke trades places with it — Amenotejikara
  s.at(.95, () => { sfx.whoosh(.4, 2600, .3); vfx.beam(() => hand(Z, 'R'), () => KP.clone().setY(1.2), .09, PAL.redHot, PAL.red, .35, { style: 'light' }); });
  s.at(T.swap, () => {
    sfx.zap(3); sfx.whoosh(.3, 3000, .3);
    spawnRift(g, S.pos.clone().setY(1.2), AX.clone(), 3.4, PAL.violet, .6); S.setVisible(false);
    spawnRift(g, KP.clone().setY(1.2), V(0, 1, 0).applyAxisAngle(PR, .6), 3.4, PAL.violet, .6); vfx.shock(KP.clone().setY(.1), 6, PAL.violet, .5, { ground: true });
    cam(() => ring(-.9, 13, 3.2), () => P3(3, 1.8, 3), 50, .1);
  });
  s.at(1.42, () => { S.setVisible(true); g.fx.sparks(KP.clone().setY(1), 24, PAL.violetHot, 10); sfx.sonic(.8); g.fx.sparks(KP.clone().setY(1), 18, PAL.red, 9); });
  s.at(2.0, () => { cam(() => ring(.9, 22, 3.4), lookO(3.5), 62, .5); sfx.riser(2.2, 120, 900, 'sawtooth', .09); });
  s.at(3.0, () => cam(() => ring(.9 - (s.t - 3) * .25, 21, 3.4 + (s.t - 3) * .6), lookO(3.8), 60, .3));
  s.every(T.rain0, 3.9, .085, i => { if (i % 3 === 0) sfx.whoosh(.2, 2400 - i * 20, .12); });
  for (let i = 0; i < 24; i++) s.at(st.land[i], () => {
    const a = st!.anchors[i]; sfx.clang(900 + i * 37, .3 + (i % 2) * .15);
    g.fx.sparks(a.clone().setY(.2), 6, i % 2 ? PAL.redHot : PAL.violetHot, 6); g.fx.dustPuff(a.clone().setY(.1), 3, 0x2a1840, .7);
    if (i % 4 === 0) { vfx.shock(a.clone().setY(.1), 3.4, i % 2 ? PAL.red : PAL.violet, .35, { ground: true }); s.shake(.18); }
    if (i % 6 === 0) s.hit(.012, { sfx: 'light', power: .35 });
  });
  // Chidori + Haki Bá Vương lightning knit between the planted blades
  s.every(2.4, 4.5, full ? .08 : .15, i => {
    const k = (i * 5) % 24, a = st!.anchors[k].clone().setY(3.2), b = st!.anchors[(k + 1 + i % 3) % 24].clone().setY(2.6);
    const red = i % 2 === 0;
    g.fx.bolt(a, b, red ? PAL.red : 0xa8c8ff, .22, .7, .05, false);
    if (i % 3 === 0) g.fx.bolt(a, chest(), red ? 0x180004 : 0xe0d8ff, .18, .6, .045, false);
    if (i % 4 === 0) sfx.zap(2);
  });
  s.at(3.9, () => { sfx.thunder(1); s.hit(.04, { sfx: 'heavy', power: .8 }); s.shake(.5); g.fx.sparks(chest(), 20, 0xe0d8ff, 10); g.fx.sparks(chest(), 14, PAL.red, 9); });

  // ---- DIỄN BIẾN
  s.at(T.wheel, () => {
    s.slow(.5, 1.5); sfx.riser(1.8, 55, 260, 'sine', .12); sfx.bell(220, 1);
    g.callout('ĐẠI PHÁP LUÂN CỬU KIẾM', 'Chín thanh cự kiếm Susanoo × Diêm Vương hiện thế', 'ult', side);
    hush(s, 0x2a1060, .62);
    cam(() => ring(0, 14 - .6 * (s.t - T.wheel), 1.0), () => O.clone().setY(15 + 11 * ease(seg(s.t, T.wheel, 6.2))), 58, .35);
  });
  s.every(T.wheel + .2, T.lock, .45, i => { sfx.clang(160 + i * 30, .5); g.fx.sparks(O.clone().setY(24 + i), 4, i % 2 ? PAL.red : PAL.violet, 6); });
  s.at(T.lock - .25, () => { sfx.riser(.6, 200, 2200, 'sawtooth', .12); });
  s.at(T.lock, () => {
    // all nine points lock on the target; the cage of threads is drawn from the real blade tips
    for (let i = 0; i < 9; i++) { const gs = giantState(st!, i, T.lock); st!.lockHilt.push(gs.hilt); st!.lockDir.push(gs.dir); }
    const th: { a: THREE.Vector3; b: THREE.Vector3; col: number; w: number }[] = [];
    const knot = (i: number, r: number, y: number) => { const a = i / 9 * Math.PI * 2 + .3; return O.clone().add(V(Math.cos(a) * r, y, Math.sin(a) * r)); };
    for (let i = 0; i < 9; i++) { const tipP = st!.lockHilt[i].clone().addScaledVector(st!.lockDir[i], giants.L); th.push({ a: tipP, b: knot((i + 4) % 9, 3.6, .1), col: i % 2 === 0 ? PAL.violet : PAL.red, w: .075 }); }
    for (let i = 0; i < 9; i++) th.push({ a: knot(i, 3.4, 2.5), b: knot((i + 3) % 9, 3.4, .4), col: i % 2 === 0 ? PAL.green : 0xc8a0ff, w: .04 });
    st!.cage = new ThreadCage(g, th);
    sfx.crack(); sfx.clang(1400, 1); sfx.thunder(1.4); s.stop(.1); s.flash(.6); s.shake(.8);
    s.hit(.05, { sfx: 'heavy', power: 1 });
    cam(() => ring(1.3 + .12 * (s.t - T.lock), 15.5, 5.5), lookO(7), 50, .15);
  });
  s.every(T.lock + .15, 7.9, .13, i => {
    if (!st!.cage) return;
    const k = i % 9, th = st!.cage.threads[k];
    g.fx.sparks(th.a, 2, k % 2 ? PAL.redHot : PAL.violetHot, 5);
    if (i % 2 === 0) g.fx.bolt(th.b.clone().setY(.2), th.b.clone().setY(2.4), k % 2 ? PAL.green : 0xc8a0ff, .16, .4, .04, false);
  });
  s.at(7.2, () => { cam(() => ring(2.2, 8.6, 2.4), lookO(1.7), 40, .4); sfx.riser(.7, 300, 1800, 'square', .08); s.hit(.05, { sfx: 'heavy', power: .9 }); g.fx.sparks(chest(), 20, PAL.violetHot, 11); });
  s.at(T.face, () => {
    sfx.drum(2, .25, 60); st!.cage?.set(1, 1);
    cam(() => Z.pos.clone().add(O.clone().sub(Z.pos).setY(0).normalize().multiplyScalar(3.1)).addScaledVector(PR, .8).setY(1.35), () => Z.pos.clone().setY(1.5), 30, 0);
  });
  s.at(8.42, () => cam(() => S.pos.clone().add(O.clone().sub(S.pos).setY(0).normalize().multiplyScalar(3.1)).addScaledVector(PR, .8).setY(1.35 + S.pos.y), () => S.pos.clone().setY(S.pos.y + 1.5), 30, 0));
  s.at(8.85, () => { cam(() => ring(0, 19, 1.2), lookO(5), 55, .2); sfx.whoosh(.6, 700, .2); });
  s.at(T.step, () => { sfx.sonic(.7); s.shake(.3); });
  s.every(T.step, 9.3, .04, i => { s.afterimage(Z, i % 2 ? PAL.red : PAL.green, .18); s.afterimage(S, i % 2 ? 0x6a30c0 : 0x1a0030, .18); });

  // ---- CAO TRÀO
  s.at(9.35, () => { sfx.riser(.55, 90, 3200, 'sawtooth', .13); cam(() => ring(0 + .6 * seg(s.t, 9.35, 10.1), 15, 1.9), lookO(1.4), 44, .2); });
  s.at(T.dash0, () => { sfx.whoosh(1.0, 3600, .4); sfx.sonic(1.2); s.flash(.35); });
  s.at(10.0, () => cam(() => ring(.5, 8.6, 1.5), lookO(1.4), 34, .08));
  s.every(T.dash0, T.dash1, .028, i => { s.afterimage(Z, i % 2 ? PAL.red : PAL.green, .22); s.afterimage(S, i % 2 ? 0x8a50ff : 0x1a0030, .22); });
  s.at(T.hit - .2, () => { stage.floor({ pulse: 2 }); });
  s.at(T.hit, () => {
    // the nine blades strike the floor at the exact instant the two swordsmen cross
    s.stop(.14); s.flash(1); s.shake(1.4); sfx.boom(3); sfx.crack(); sfx.clang(700, 1.4); sfx.thunder(2); sfx.slash(1);
    const C0 = O.clone().setY(1.2);
    s.vfx.crescent(C0, Math.atan2(PR.x, PR.z) + Math.PI / 4, Math.PI / 2, 7, PAL.red, PAL.black, .5, { pitch: 0, width: .12 });
    s.vfx.crescent(C0, Math.atan2(PR.x, PR.z) - Math.PI / 4, Math.PI / 2, 7, PAL.violet, PAL.black, .5, { pitch: 0, width: .12 });
    s.vfx.shock(O.clone().setY(.1), 26, 0xffffff, .7, { ground: true }); s.vfx.shock(O.clone().setY(.12), 18, PAL.violet, 1, { ground: true, delay: .06 }); s.vfx.shock(O.clone().setY(.14), 14, PAL.red, 1, { ground: true, delay: .12 });
    s.vfx.crater(O, 5.5, 0x080010); g.fx.sparks(C0, 70, 0xffffff, 22); g.fx.sparks(C0, 40, PAL.red, 18); g.fx.sparks(C0, 40, PAL.green, 18);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; s.vfx.beam(O.clone().setY(.15), O.clone().add(V(Math.cos(a) * 12, .15, Math.sin(a) * 12)), .08, 0xffffff, i % 2 ? PAL.red : PAL.violet, .6, { style: 'light', grow: .05 }); }
    st!.cage?.set(1, 0);
    s.hit(.25, { sfx: 'huge', power: 1.5 }); s.hit(.15, { sfx: 'huge', power: 1.2 });
    cam(() => ring(.5, 8.6, 1.5), lookO(1.4), 33, 0);
  });
  s.at(10.55, () => { cam(() => ring(0, 26, 2.6), lookO(2.2), 46, .3); sfx.whoosh(.8, 900, .25); });
  s.at(T.dash1, () => { st!.trails = false; g.fx.dustPuff(Z.pos.clone().setY(.1), 8, 0x2a1840, 1.2); g.fx.dustPuff(S.pos.clone().setY(.1), 8, 0x2a1840, 1.2); sfx.step(.9); });
  s.at(T.keng - .1, () => { sfx.riser(.25, 400, 3000, 'sine', .06); });
  s.at(T.keng, () => {
    sheathe(st!); sfx.click(); sfx.clang(2600, .9); sfx.bell(1480, .8); s.flash(.8); s.stop(.1);
    g.callout('KENG!', 'Tra kiếm tuyệt mạng', 'ult', side);
    cam(() => O.clone().addScaledVector(PR, 27 - 3.5 * (s.t - T.keng)).setY(1.15), lookO(2.2), 44, 0);   // two-shot: both swordsmen in the foreground, backs to each other, the flare and the nine planted blades behind
  });
  s.at(T.cut, () => {
    sfx.crack(); sfx.whoosh(.5, 600, .2);
    // nine planes through the captured frame — a fan of lines that cross around the target
    const m = g.camera.matrixWorld, right = V().setFromMatrixColumn(m, 0), up = V().setFromMatrixColumn(m, 1), C0 = O.clone().setY(1.5);
    st!.cuts = [];
    for (let i = 0; i < 9; i++) {
      const th = i * Math.PI / 9 + .17, d = right.clone().multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th));
      const n = right.clone().multiplyScalar(-Math.sin(th)).addScaledVector(up, Math.cos(th)), c = C0.clone().addScaledVector(n, (i - 4) * .3);
      st!.cuts.push({ a: c.clone().addScaledVector(d, -15), b: c.clone().addScaledVector(d, 15), hue: ([2, 0, 1, 3, 2, 0, 1, 3, 2][i]) as 0 | 1 | 2 | 3 });
    }
    post.slicer.arm(st!.cuts); st!.armed = true;
  });
  s.at(T.cut + SL0, () => { sfx.slash(1); sfx.boom(1.4); g.callout('THỰC TẠI BỊ CẮT', 'Chín mặt phẳng trượt lệch', 'ult', side); });

  // ---- the detonation
  s.at(SLAM, () => {
    st!.exploded = true;
    const keep = post.slicer.ground.map(l => ({ p: l.p.clone(), d: l.d.clone(), hue: l.hue })); post.slicer.release(); st!.released = true; st!.ground = keep;
    s.flash(1); s.stop(.22); s.shake(1.6); sfx.boom(3); sfx.crack(); sfx.thunder(2.4); sfx.clang(480, 1.5); sfx.sonic(1.5);
    s.grade(0x7a40ff, .3); s.slow(.32, .7);
    g.callout('ĐẠI HỒNG THỦY HẮC HỎA', 'Amaterasu · Kirin · Bão kiếm khí Haki Bá Vương', 'ult', side);
    crack(s, st!);
    s.finish({ kb: 24, up: 16, dir: AX.clone().multiplyScalar(side === 'p' ? 1 : -1) });
    const C0 = O.clone().setY(1.2);
    vfx.shock(O.clone().setY(.1), 70, 0xffffff, .9, { ground: true }); vfx.shock(O.clone().setY(.12), 50, PAL.violet, 1.3, { ground: true, delay: .1 });
    vfx.shock(O.clone().setY(.14), 40, PAL.red, 1.3, { ground: true, delay: .2 }); vfx.shock(O.clone().setY(.16), 32, PAL.green, 1.3, { ground: true, delay: .3 });
    vfx.pillar(O.clone().setY(0), 3.2, 46, 0x2a0a50, PAL.violet, 1.6, 'void'); vfx.pillar(O.clone().setY(0), 1.6, 40, 0xffffff, PAL.violetHot, 1.0, 'light');
    vfx.particles({ at: C0, n: full ? 260 : 110, life: 2.6, speed: 20, spread: 'sphere', colors: [0x12001f, 0x9a60ff], gravity: -1, size: 1.6, turb: 2 });
    vfx.particles({ at: C0, n: full ? 160 : 70, life: 2.0, speed: 24, spread: 'cone', dir: V(0, 1, 0), cone: 1.2, colors: [PAL.red, PAL.green], gravity: 8, size: 1 });
    for (const [c, n] of [[PAL.violet, 26], [PAL.red, 22], [PAL.green, 22]] as [number, number][]) vfx.shards(C0, full ? n : n / 2, c, 22, 2.0, { kind: 'crystal', emissive: 1, size: .9, up: 8 });
    for (let i = 0; i < 6; i++) vfx.crescent(C0, i * 1.05, Math.PI / 2 + i * .2, 12 + i * 3, i % 3 === 0 ? PAL.red : i % 3 === 1 ? PAL.green : PAL.violet, PAL.black, .7, { pitch: Math.sin(i) * .5, width: .1, delay: i * .05 });
    g.world.blast(O, 26, 16); post.shockAt(C0, 1, 1.2, .8); g.fx.sparks(C0, 80, 0xffffff, 26);
    cam(() => ring(.4, 20, 2.2), lookO(4), 60, 0);
  });
  s.at(SLAM + .85, () => { sfx.whoosh(1.4, 700, .3); cam(() => ring(.4 + (s.t - SLAM - .85) * .3, 24 + (s.t - SLAM - .85) * 3, 6 + (s.t - SLAM - .85) * 2.6), lookO(5), 56, .6); });
  s.every(SLAM + .1, CUUKIEM_DUR - 1.1, full ? .05 : .1, i => {
    const a = hash(i) * 6.283, r = 3 + hash(i + 40) * 15, at = O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
    g.fx.bolt(at.clone().add(V((hash(i + 9) - .5) * 5, 40, (hash(i + 3) - .5) * 5)), at, i % 3 === 0 ? PAL.red : 0xd8c8ff, .3, .8, .07, true);
    if (i % 5 === 0) { sfx.thunder(.8); s.shake(.25); }
    if (i % 4 === 0) g.fx.sparks(at.clone().setY(.4), 5, i % 2 ? PAL.green : PAL.violet, 9);
  });

  // ======================================================================= per-frame state (pure function of time)
  choreo(s, st, { P3, ZP, SP, KP, ZD0, ZD1, SD0, SD1, faceYaw });
  frame(s, st);
}

type CH = { P3: (a: number, u: number, p: number) => THREE.Vector3; ZP: THREE.Vector3; SP: THREE.Vector3; KP: THREE.Vector3; ZD0: THREE.Vector3; ZD1: THREE.Vector3; SD0: THREE.Vector3; SD1: THREE.Vector3; faceYaw: (p: Player, to: THREE.Vector3, add?: number) => void };

function choreo(s: ArtScene, st: St, h: CH) {
  const t = s.t, { Z, S, AX, PR, O } = st, { P3, ZP, SP, KP, ZD0, ZD1, SD0, SD1, faceYaw } = h;
  const afterSlam = t >= SLAM;
  // ---- the victim: pinned at the heart of the seal, lifted by the cage
  if (!afterSlam) {
    const lift = ease(seg(t, T.lock, T.lock + .6)) * .9 + (t > T.lock ? Math.sin(t * 2.4) * .06 : 0);
    s.v.pos.copy(O).setY(lift); s.face(s.v, Z.pos);
    s.pose(s.v, t < 1 ? P.hurt : t > T.lock ? P.float : P.bound);
  }
  // ---- Zoru
  let zp: THREE.Vector3, zPose = P.stand, sp: THREE.Vector3, sPose = P.stand, zy = 0;
  const dashR = seg(t, T.dash0, T.dash1), f = dashR * dashR * (3 - 2 * dashR);
  if (t < 1.45) { zp = P3(-6.5, 0, -2); zPose = t < .6 ? P.stand : P.guard; if (t > 1.0) zPose = P.slashSide; }
  else if (t < 2.0) { zp = P3(-6.5, 0, -2).lerp(ZP, easeOut(seg(t, 1.45, 1.9))); zPose = P.slashSide; }
  else if (t < T.step) { zp = ZP.clone(); zPose = t < 4.5 ? (Math.floor((t - 2) / .5) % 2 ? P.slashDown : P.slashHigh) : t < T.face ? P.guard : P.slashHigh; zp.y = t > T.wheel ? .05 * Math.sin(t * 1.5) : 0; }
  else if (t < 9.35) { zp = ZP.clone().lerp(ZD0, easeOut(seg(t, T.step, 9.3))); zPose = P.slashSide; }
  else if (t < T.dash0) { zp = ZD0.clone(); zPose = P.prepR; }
  else if (t < T.dash1) { zp = ZD0.clone().lerp(ZD1, f); zPose = dashR < .4 ? P.slashSide : dashR < .6 ? P.slashHigh : P.slashBack; }
  else { zp = ZD1.clone(); zPose = t < 11.05 ? P.land : t < T.keng ? P.slashSide : P.sheathe; }
  // ---- Saseke
  if (t < T.swap) { sp = P3(6.5, 0, -2); sPose = t < 1.0 ? P.stand : P.castOne; }
  else if (t < 1.42) { sp = KP.clone(); }
  else if (t < 2.0) { sp = KP.clone().lerp(SP, easeOut(seg(t, 1.42, 2.0))); sPose = P.castOne; }
  else if (t < T.step) {
    sp = SP.clone(); sPose = t < 4.5 ? (Math.floor((t - 2) / .5) % 2 ? P.castOne : P.cast) : P.cast;
    sp.y = ease(seg(t, T.wheel, 6.0)) * .35 + (t > T.wheel ? Math.sin(t * 1.9) * .05 : 0);   // Saseke hangs in the air under the wheel
  } else if (t < 9.35) { sp = SP.clone().lerp(SD0, easeOut(seg(t, T.step, 9.3))); sp.y = .35 * (1 - easeOut(seg(t, T.step, 9.3))); sPose = P.slashSide; }
  else if (t < T.dash0) { sp = SD0.clone(); sPose = P.prepR; }
  else if (t < T.dash1) { sp = SD0.clone().lerp(SD1, f); sPose = dashR < .4 ? P.slashSide : dashR < .6 ? P.slashDown : P.slashBack; }
  else { sp = SD1.clone(); sPose = t < 11.05 ? P.land : t < T.keng ? P.slashSide : P.sheathe; }
  s.place(Z, zp, O); s.place(S, sp, O); Z.pos.y = zp.y; S.pos.y = sp.y;
  // facing
  if (t < 9.35 || t < T.dash0) { faceYaw(Z, O); faceYaw(S, O); }
  else if (t < T.dash1) { faceYaw(Z, ZD1); faceYaw(S, SD1); }
  else { faceYaw(Z, O.clone().addScaledVector(AX, 40)); faceYaw(S, O.clone().addScaledVector(AX, -40)); zy = 0; }
  // Zoru levels his stance as he thrusts the wheel into motion; Saseke leans into the cast: small body-roll secondary motion
  if (t > 4.6 && t < 8.9) { Z.root.rotation.y += Math.sin(t * 1.3) * .05; S.root.rotation.y -= Math.sin(t * 1.1) * .06; }
  void zy;
  s.pose(Z, zPose); s.pose(S, sPose);
  syncRig(Z); syncRig(S);
  // the mouth blade rides the head
  const sw3 = Z.m.swords[2]?.group; if (sw3 && st.drawn && !st.sheathed) sw3.quaternion.setFromEuler(new THREE.Euler(.12, 0, 0));
  if (st.sheathed) return;
  // ---- IK: the X cut through the target (both blades hit the same point at the same instant)
  if (t >= T.dash0 + .4 && t < T.dash1 - .1) {
    const u = seg(dashR, .4, .62), e = easeOut(u), w = smooth(.36, .42, dashR) * (1 - smooth(.63, .7, dashR));
    const zt = O.clone().addScaledVector(AX, lerp(-2.4, 2.4, e)).addScaledVector(PR, lerp(-1.7, 1.7, e)).setY(lerp(.3, 2.1, e));
    const stt = O.clone().addScaledVector(AX, lerp(2.4, -2.4, e)).addScaledVector(PR, lerp(-1.7, 1.7, e)).setY(lerp(2.1, .3, e));
    aimBlade(Z, 0, 'R', zt, { w }); aimBlade(Z, 1, 'L', zt.clone().addScaledVector(PR, -.25).setY(zt.y - .3), { w: w * .85 });
    aimBlade(S, 0, 'R', stt, { w });
  }
  // the throw at 0.95 and the drawing flourish before the rain: blade held out over the target
  if (t >= .95 && t < 1.3) aimBlade(Z, 0, 'R', KP.clone().setY(1.4), { w: smooth(.95, 1.05, t) * (1 - smooth(1.22, 1.3, t)) });
  // Saseke's Kusanagi points at the sky while the wheel is born
  if (t >= T.wheel && t < T.face) aimBlade(S, 0, 'R', O.clone().setY(26), { w: .75 * smooth(T.wheel, T.wheel + .5, t) * (1 - smooth(7.7, T.face, t)), dir: V(0, 1, 0) });
}

function frame(s: ArtScene, st: St) {
  const t = s.t, { stage, giants, rain, O } = st, full = s.full;
  const evt = [T.swap, T.lock, T.hit, SLAM].map(e => (t >= e ? Math.exp(-(t - e) * 3.6) : 0));
  const afterSlam = t >= SLAM, brk = afterSlam ? seg(t, SLAM, SLAM + .9) : 0;
  // ---- stage
  stage.sky(ease(seg(t, 0, .9)) * (1 - .2 * brk));
  stage.floor({ reveal: 46 * ease(seg(t, .05, 1.8)), wheel: ease(seg(t, T.wheel, 6.2)) * (1 - seg(t, T.hit, T.hit + .5)), pulse: Math.max(...evt), spin: t * .25, flood: afterSlam ? (t - SLAM) * 30 : 0, fade: 1 - seg(t, CUUKIEM_DUR - 1.0, CUUKIEM_DUR) });
  stage.halo(ease(seg(t, T.wheel + .1, 5.6)) * (1 - seg(t, 9.9, T.hit + .1)), t * .35);
  stage.rimFire(ease(seg(t, .5, 2.1)) * (1 - seg(t, SLAM, SLAM + .8)) * (full ? 1 : .8), t);
  stage.flood(afterSlam ? ease(seg(t, SLAM, SLAM + 1.3)) * (1 - .55 * seg(t, SLAM + 2.0, CUUKIEM_DUR - .3)) * (1 - seg(t, CUUKIEM_DUR - .5, CUUKIEM_DUR)) : 0);
  // ---- sword rain
  for (let i = 0; i < 24; i++) {
    const a = st.anchors[i], tau = t - st.land[i], m = rain.meshes[i];
    if (tau < -.36) { m.visible = false; continue; }
    const inward = O.clone().sub(a).setY(0).normalize();
    if (tau < 0) { const u = (tau + .36) / .36; rain.place(i, a, inward, .2, 26 * (1 - easeIn(u))); }
    else rain.place(i, a, inward, .22 + .12 * Math.exp(-tau * 5) * Math.sin(tau * 30), -.3 + .08 * Math.exp(-tau * 6));
  }
  rain.setBreak(brk);
  // ---- nine giants + threads
  const live = t >= T.wheel && !(afterSlam && brk >= 1);
  for (let i = 0; i < 9; i++) {
    if (!live) { giants.meshes[i].visible = false; continue; }
    const gs = giantState(st, i, t); giants.pose(i, gs.hilt, gs.dir, gs.tangent, gs.grow);
  }
  giants.setFx({ glow: .3 + .9 * seg(t, 5.7, T.lock) + (t >= 9.85 ? 1.2 : 0), flame: ease(seg(t, T.wheel + .3, 6.0)) * (1 - seg(t, T.hit, T.hit + .6) * .4), brk, appear: 1 });
  if (st.cage) { const grow = ease(seg(t, T.lock + .05, 7.7)); st.cage.set(t >= 9.85 ? 1 : grow, t >= T.hit - .2 ? 0 : 1 - .15 * Math.sin(t * 30)); }
  // ---- cross-flare at "Keng!"
  const k = t - T.keng;
  if (k >= 0 && k < 1.3) {
    const u = k / 1.3;
    st.flares[0].show(O.clone().setY(1.8), 4 + 10 * easeOut(u), 1.4 * (1 - u), easeOut(u));
    st.flares[1].show(st.Z.pos.clone().setY(st.Z.pos.y + 1.1), 1.6 + 2 * easeOut(u), 1.1 * (1 - u * u), u); st.flares[2].show(st.S.pos.clone().setY(st.S.pos.y + 1.1), 1.6 + 2 * easeOut(u), 1.1 * (1 - u * u), u);
  } else st.flares.forEach(f => f.show(O, 1, 0, 0));
  // ---- slicer: slide → silent hang → slam
  const sl = s.g.post.slicer;
  if (st.armed && !st.released && sl.live) {
    const tau = t - T.cut, slide = easeOut(seg(tau, SL0, SL1)), slam = easeIn(seg(tau, SM0, SM1)), open = slide * (1 - slam), hang = ease(seg(tau, SL0, SM0)) * (1 - slam);
    sl.pose({ open, pull: 3.6 * hang, yaw: .12 * hang, pitch: .04 * hang, tremor: seg(tau, SL1, SM0) * (1 - slam), time: t, spread: .33 });
    sl.flash(tau > SM0 + .05 ? .35 * slam : 0);
  }
}

/** Crack the arena floor along the exact nine planes that cut the screen. */
function crack(s: ArtScene, st: St) {
  const g = s.g, O = st.O, lim = g.world.limit - 1.2, full = s.full;
  st.ground.forEach((gl, li) => {
    const d = gl.d, p0 = gl.p.clone().addScaledVector(d, O.clone().sub(gl.p).dot(d)), R = 22;
    const c1 = HUES[gl.hue] ?? PAL.violet, a = p0.clone().addScaledVector(d, -R), b = p0.clone().addScaledVector(d, R);
    s.vfx.beam(a.setY(.12), b.setY(.12), .15, 0xffffff, c1, 1.9, { style: 'void', grow: .05 });
    for (let k = -R; k <= R; k += 1.6) {
      const q = p0.clone().addScaledVector(d, k); if (Math.hypot(q.x, q.z) > lim) continue;
      const delay = Math.abs(k) * .006;
      g.world.deform(q.x, q.z, 1.0, .8, 1.5, 'dent'); g.world.tint(q.x, q.z, 1.5, 0x12041f, 1, .008);
      if (Math.round(k / 1.6) % 3 === 0 && (full || Math.round(k / 1.6) % 6 === 0)) s.vfx.pillar(q.clone().setY(0), .28, 3.4 + (li % 3) * 1.4, c1, 0x10041c, .9, gl.hue === 2 || gl.hue === 0 ? 'light' : 'void', delay);
    }
  });
  s.vfx.crater(O, 8, 0x0c0418);
}

export const CUUKIEM_V1: TeamArtDef = {
  id: 'cuukiem', name: 'LIÊN HỢP · CỬU KIẾM MINH GIỚI', vi: 'Zoru × Saseke — Đại Pháp Luân Cửu Kiếm · Song Kiếm Trảm Thực Tại', style: 'weapon',
  desc: 'Zoru + Saseke: Lãnh Địa Hắc Hỏa Minh Giới, mưa kiếm Kusanagi–Enma, Đại Pháp Luân 9 cự kiếm, lướt chém chữ X, tra kiếm và cắt đứt không gian theo 9 mặt phẳng.',
  members: [['kaito'], ['sasuke']],
  trigger: { kind: 'field', range: 17, radius: 17, time: .55 }, dmg: 210, dur: CUUKIEM_DUR, col: [PAL.violet, PAL.red, PAL.black], authoredFinish: true, koEcho: .4,
  motif: { notes: [0, 3, 7, 10, 12, 15], base: 174, type: 'sawtooth' },
  script,
};
