import * as THREE from 'three';
import type { Player } from '../../player';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { V, lerp, ease, easeIn, easeOut, hush } from '../kit';
import { hand, tip } from '../blocking';
import type { GroundLine, SliceCut } from '../../vfx/spatialSlice';
import { aimBlade, smooth, syncRig } from './ik';

/**
 * LIÊN HỢP · SONG KIẾM GIAO PHONG — Zoru (Tam Kiếm Phái) × Leehawk (Hắc Kiếm Yoru)
 *
 *  Hồi 1  ÁP SÁT GIAO PHONG      0.0 – 2.5   silence → both stamp the floor and break the sound barrier into the target;
 *                                            Yoru's wide horizontal arc throws the target onto Zoru's blades; the two
 *                                            edges cross in a flash of lightning on the target's shoulder.
 *  Hồi 2  VŨ ĐIỆU GIAO KIẾM      2.5 – 7.7   Nhịp 1: 360 Pound Phoenix → thrust through the flank onto the flat of Yoru →
 *                                            "KENG!" → Zoru borrows the rebound to vault into Leehawk's place while Leehawk
 *                                            spins and glides a cut across the chest. Nhịp 2: both run a figure-8 around
 *                                            the hovering target; each Yoru cut is caught by Zoru's three blades and thrown back.
 *  Hồi 3  CẮT LỚP KHÔNG GIAN     7.7 – 12.4  both streak past in opposite directions and stop; "Keng!" — the captured
 *                                            frame is cut along the three real blade planes into 7 slabs that slide apart in
 *                                            3D over a glowing void, then slam shut and crack the arena along the same cuts.
 */
export const SONGKIEM_DUR = 12.4;
const T_CAPTURE = 8.9;          // the sheathing "Keng!" and the instant the frame is captured
const SLIDE0 = 0.05, SLIDE1 = 0.55, SLAM0 = 0.72, SLAM1 = 0.8; // seconds after capture
const GREEN = 0x39ffa0, GREEN_HOT = 0xc8ffe4, RED = 0xff2a40, VIOLET = 0xb85cff;

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: string[]) => cast(s).find(p => ids.includes(p.char));
const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const inOut = (u: number) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

interface St {
  Z: Player; M: Player; AX: THREE.Vector3; PR: THREE.Vector3; O: THREE.Vector3;
  cuts: SliceCut[]; ground: GroundLine[]; armed: boolean; sliced: boolean; released: boolean;
  sheathed: boolean; trailsOn: boolean; restoreSwords: (() => void)[];
}

/** Attach the real sword props to their wielding joints for the duration of the take. */
function drawSwords(s: ArtScene, st: St) {
  const grab = (p: Player, i: number, parent: THREE.Object3D) => {
    const o = p.m.swords[i]?.group; if (!o) return;
    const prev = o.parent, pos = o.position.clone(), q = o.quaternion.clone(), vis = o.visible, sc = o.scale.clone();
    const back = () => { prev?.add(o); o.position.copy(pos); o.quaternion.copy(q); o.scale.copy(sc); o.visible = vis; };
    st.restoreSwords.push(back); s.onExit(back);
    parent.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.visible = true;
  };
  grab(st.Z, 0, st.Z.rig.gripR); grab(st.Z, 1, st.Z.rig.gripL); grab(st.Z, 2, st.Z.rig.mouth);
  grab(st.M, 0, st.M.rig.gripR);
}
/** The closing "Keng!": swords return to their saya. */
function sheathe(st: St) { for (const f of st.restoreSwords.splice(0)) f(); st.sheathed = true; }

function script(s: ArtScene) {
  const g = s.g, t = s.t, post = g.post;
  const Z = who(s, ['kaito']) ?? s.c, M = who(s, ['mihawk']) ?? s.c;
  if (Z === M) return; // needs both swordsmen
  let st = s.vars.sk as St | undefined;

  if (!st) {
    st = { Z, M, AX: s.right.clone(), PR: s.fwd.clone(), O: s.origin.clone(), cuts: [], ground: [], armed: false, sliced: false, released: false, sheathed: false, trailsOn: false, restoreSwords: [] };
    s.vars.sk = st;
    s.onExit(() => post.slicer.release());
  }
  const { AX, PR, O } = st;
  const P3 = (a: number, u: number, p: number) => O.clone().addScaledVector(AX, a).addScaledVector(PR, p).setY(u);
  const dirAt = (phi: number) => AX.clone().multiplyScalar(Math.cos(phi)).addScaledVector(PR, Math.sin(phi));
  const faceV = (p: Player, at: THREE.Vector3, add = 0) => { s.face(p, at); p.root.rotation.y += add; };
  const VC = () => s.v.pos.clone().setY(s.v.pos.y + 1.0);               // victim's chest
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend = 0) => s.cam({ pos, look, fov, blend });
  const CP = (d: number, h: number) => O.clone().addScaledVector(PR, d).setY(h);
  const lookV = (u = 1.35) => () => s.v.pos.clone().setY(s.v.pos.y + u);

  // ------------------------------------------------------------------ timeline of one-shot cues
  s.at(0, () => {
    for (const p of [Z, M]) { if (!p.root.visible) s.show(p, true, false); }
    s.place(Z, P3(-11, 0, 0), O); s.place(M, P3(11, 0, 0), O);
    s.pose(Z, P.stand, true); s.pose(M, P.stand, true); s.pose(s.v, P.bound, true);
    hush(s, 0x9fb4c8, 0.34); g.darkA = Math.max(g.darkA ?? 0, 0.2);
    cam(() => CP(19 - 0.6 * s.t, 1.35 + 0.15 * s.t), lookV(1.25), 46);
  });
  s.at(1.15, () => { drawSwords(s, st!); s.sfx.click(); s.pose(Z, P.slashSide, true); s.pose(M, P.slashSide, true);
    g.fx.sparks(tip(Z, 'handR', 0), 6, GREEN_HOT, 4); g.fx.sparks(tip(M, 'handR', 0), 6, 0x9a8cff, 4);
    s.vfx.edge(() => hand(Z, 'R'), () => tip(Z, 'handR', 0), GREEN, 5.5); s.vfx.edge(() => hand(Z, 'L'), () => tip(Z, 'handL', 1), RED, 5.5);
    s.vfx.edge(() => hand(M, 'R'), () => tip(M, 'handR', 0), VIOLET, 5.5); st!.trailsOn = true; });
  // the stamp, and the sound barrier
  s.at(1.3, () => {
    for (const p of [Z, M]) {
      s.vfx.shock(p.pos.clone().setY(0.1), 7, 0xffffff, 0.5, { ground: true }); s.vfx.crater(p.pos, 1.6, 0x14200e);
      g.fx.dustPuff(p.pos.clone().setY(0.1), 8, 0xb9a98d, 1.0); g.fx.sparks(p.pos.clone().setY(0.2), 14, p === Z ? GREEN : VIOLET, 9);
    }
    s.sfx.sonic(1.3); s.sfx.crack(); s.shake(0.5); s.sfx.whoosh(0.4, 3200, 0.3);
    s.cam({ pos: () => Z.pos.clone().addScaledVector(AX, -2.2).addScaledVector(PR, 0.9).setY(Z.pos.y + 1.75), look: () => O.clone().setY(1.4), fov: 52, blend: 0 });
  });
  s.at(1.52, () => { s.sfx.sonic(0.9); s.cam({ pos: () => M.pos.clone().addScaledVector(AX, 2.2).addScaledVector(PR, -0.9).setY(M.pos.y + 1.75), look: () => O.clone().setY(1.4), fov: 52, blend: 0 }); });
  s.every(1.3, 1.72, 0.045, i => { s.afterimage(Z, i % 2 ? GREEN : GREEN_HOT, 0.18); s.afterimage(M, i % 2 ? VIOLET : 0xe0d4ff, 0.18); });
  s.at(1.74, () => {
    s.sfx.whoosh(0.3, 1800, 0.4); s.sfx.slash(0.9);
    cam(() => CP(5.9, 1.6 + 0.0 * s.t), lookV(1.3), 42);
    s.vfx.crescent(s.vpos(1.3), Math.atan2(PR.x, PR.z), 0, 3.4, VIOLET, 0x0c0218, 0.34, { pitch: 0, width: 0.06 });
  });
  s.at(1.8, () => { s.hit(0.06, { sfx: 'heavy', power: 1.1 }); s.sfx.hit(1.2); g.fx.sparks(VC(), 12, 0xc8b8ff, 12); });
  // the crossing of the blades on the shoulder
  s.at(1.9, () => {
    const S = s.v.pos.clone().setY(s.v.pos.y + 1.75);
    s.stop(0.14); s.flash(0.9); s.shake(0.8); s.sfx.clang(1800, 1.1); s.sfx.zap(4);
    g.fx.sparks(S, 30, 0xffffff, 16); g.fx.sparks(S, 16, GREEN, 12); g.fx.sparks(S, 16, RED, 12);
    for (let i = 0; i < 5; i++) g.fx.bolt(S.clone(), S.clone().add(V((Math.random() - 0.5) * 3.4, Math.random() * 1.8, (Math.random() - 0.5) * 3.4)), i % 2 ? 0xff2a40 : 0x59ffb0, 0.08, 0.5, 0.05, false);
    s.vfx.shock(S, 3.2, 0xffffff, 0.28, { r0: 0.2 }); s.vfx.shock(s.v.pos.clone().setY(0.1), 9, GREEN, 0.5, { ground: true });
    s.hit(0.05, { sfx: 'huge', power: 1.3 });
    cam(() => S.clone().addScaledVector(PR, 3.1).addScaledVector(AX, 0.7).setY(S.y + 0.15), () => S, 36, 0);
  });
  s.at(2.2, () => cam(() => CP(7.5, 1.35), lookV(1.4), 48, 0.25));

  // Hồi 2 · Nhịp 1
  const C = () => P3(1.3, 1.95, 0.4);                                   // where Zoru's tip meets the flat of Yoru
  s.at(2.5, () => { s.sfx.drum(3, 0.2, 80);
    cam(() => { const a = 0.7 + (s.t - 2.5) * 1.1; return O.clone().addScaledVector(dirAt(a), 6.3).setY(1.7); }, lookV(1.2), 46, 0.2); });
  s.every(2.55, 3.4, 0.12, i => {
    const c = s.vpos(1.1), a = i * 1.7;
    s.vfx.crescent(c, a, i * 0.9, 2.3, i % 2 ? GREEN : RED, 0x04120a, 0.22, { pitch: Math.sin(i) * 0.8, width: 0.06 });
    s.hit(0.012, { sfx: 'light', power: 0.5 }); s.sfx.slash(1 + (i % 3) * 0.1);
    g.fx.sparks(c, 5, i % 2 ? GREEN_HOT : 0xff8a70, 7);
  });
  s.at(3.4, () => { s.sfx.whoosh(0.3, 2400, 0.35); cam(() => CP(5.4, 1.9), () => P3(0.5, 1.9, 0), 38, 0.12); });
  s.at(3.75, () => {
    const c = C();
    s.stop(0.13); s.flash(1); s.shake(1); s.sfx.clang(1100, 1.5); s.sfx.crack(); s.slow(0.22, 0.55);
    g.callout('KENG!', 'Mũi kiếm Tam Kiếm chạm mặt phẳng Hắc Kiếm Yoru', 'ult', s.c === g.player ? 'p' : 'b');
    g.fx.sparks(c, 40, 0xffffff, 18); g.fx.sparks(c, 24, GREEN, 14); g.fx.sparks(c, 24, RED, 13);
    for (let i = 0; i < 7; i++) g.fx.bolt(c.clone(), c.clone().add(V((Math.random() - 0.3) * 3, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 3)), i % 2 ? RED : 0x59ffb0, 0.1, 0.6, 0.06, false);
    s.vfx.shock(c, 3.8, 0xffffff, 0.4, { r0: 0.1 }); s.vfx.shock(c, 3.0, GREEN, 0.5, { r0: 0.1, delay: 0.05 });
    s.hit(0.04, { sfx: 'huge', power: 1.4 });
    cam(() => C().addScaledVector(PR, 2.3).setY(C().y - 0.05), () => C(), 33, 0);
  });
  s.at(4.0, () => { s.sfx.whoosh(0.5, 1500, 0.3); cam(() => CP(7.2, 2.2), () => P3(0, 2.2, 0), 46, 0.2); });
  s.at(4.2, () => { s.hit(0.05, { sfx: 'heavy', power: 1.2 }); g.fx.sparks(VC(), 14, 0xc8b8ff, 10);
    s.vfx.crescent(s.vpos(1.1), Math.atan2(PR.x, PR.z) + Math.PI / 2, 0.15, 3.6, VIOLET, 0x0c0218, 0.3, { pitch: 0, width: 0.06 }); s.sfx.slash(0.8); });

  // Hồi 2 · Nhịp 2 — figure-8 and the catch-and-return rhythm
  const T2 = 4.45, STEP = 0.34, N2 = 9;
  s.at(T2, () => { cam(() => { const a = 0.4 + 1.9 * (s.t - T2); return O.clone().addScaledVector(dirAt(a), 6.1 - 0.4 * Math.sin((s.t - T2) * 2)).setY(1.55 + 0.25 * Math.sin((s.t - T2) * 1.7)); }, lookV(1.3), 46, 0.0); });
  s.every(T2 + 0.03, T2 + STEP * N2, STEP, k => {
    const byM = k % 2 === 0, p = byM ? M : Z;
    s.hit(0.03, { sfx: byM ? 'heavy' : 'light', power: 0.8 });
    const c = VC(); s.sfx.slash(byM ? 0.8 : 1.3);
    s.vfx.crescent(c, Math.atan2(PR.x, PR.z) + (byM ? 0 : Math.PI) + k * 0.4, byM ? 0.1 : -0.4, byM ? 3.4 : 2.2, byM ? VIOLET : GREEN, 0x050010, 0.2, { pitch: byM ? 0 : 0.4, width: 0.06 });
    g.fx.sparks(c, 6, byM ? 0xc8b8ff : GREEN_HOT, 8);
    s.afterimage(p, byM ? VIOLET : GREEN, 0.2);
    if (k % 3 === 2) { s.slow(0.3, 0.2); s.stop(0.05); }
  });
  s.every(T2 + 0.19, T2 + STEP * N2, STEP, k => {                       // blades meet mid-air: sparks + Haki clash
    const a = tip(Z, 'handR', 0), b = tip(M, 'handR', 0), mid = a.clone().lerp(b, 0.5);
    s.sfx.clang(1300 + (k % 3) * 220, 0.7); g.fx.sparks(mid, 14, 0xffffff, 12); g.fx.sparks(mid, 8, k % 2 ? RED : GREEN, 9);
    g.fx.bolt(mid, mid.clone().add(V((Math.random() - 0.5) * 2.4, Math.random() * 1.4, (Math.random() - 0.5) * 2.4)), k % 2 ? 0xff2a40 : 0x59ffb0, 0.07, 0.4, 0.05, false);
  });

  // Hồi 3
  const T3 = 7.75;
  s.at(T3 - 0.05, () => { cam(() => CP(13.5, 1.65), () => O.clone().setY(1.5), 44, 0.18); hush(s, 0xaab4c8, 0.3); s.sfx.sonic(1.1); });
  s.every(T3, T3 + 0.5, 0.04, i => { s.afterimage(Z, i % 2 ? GREEN : GREEN_HOT, 0.16); s.afterimage(M, i % 2 ? VIOLET : 0xe0d4ff, 0.16); });
  s.at(T3 + 0.18, () => { s.sfx.slash(0.7); s.sfx.slash(1.4); const c = VC();
    g.fx.sparks(c, 14, 0xffffff, 14); g.fx.bolt(c, c.clone().add(V(2, 1, 0)), GREEN, 0.07, 0.4, 0.04, false); g.fx.bolt(c, c.clone().add(V(-2, 0.6, 0)), RED, 0.07, 0.4, 0.04, false); });
  s.at(T3 + 0.55, () => {
    cam(() => CP(12.2 - 0.25 * (s.t - T3 - 0.55), 1.9), () => O.clone().setY(1.55), 42, 0.12);
    // the real blade strokes become world-space cut lines: two diagonal Tam Kiếm cuts and Yoru's wide cut
    st!.cuts = [
      { a: P3(3.0, 0.2, 0.2), b: P3(-2.6, 3.1, -0.2), hue: 0 },
      { a: P3(3.0, 2.9, -0.1), b: P3(-2.6, 0.3, 0.2), hue: 0 },
      { a: P3(-3.4, 0.8, 0.0), b: P3(3.4, 1.35, 0.0), hue: 1 },
    ];
    for (const c of st!.cuts) s.vfx.beam(c.a.clone().lerp(c.b, -0.15), c.b.clone().lerp(c.a, -0.15), 0.035, c.hue ? 0xe0d0ff : GREEN_HOT, c.hue ? VIOLET : GREEN, 1.5, { style: 'light' });
  });
  s.at(T_CAPTURE - 0.3, () => { s.sfx.whoosh(0.3, 900, 0.1); });
  s.at(T_CAPTURE, () => {                                                  // "Keng!" — then the screen itself is cut
    sheathe(st!); s.sfx.click(); s.sfx.clang(2400, 0.5);
    post.slicer.arm(st!.cuts); st!.armed = true;
  });

  // ------------------------------------------------------------------ per-frame choreography
  if (t < T_CAPTURE + SLAM1 + 0.01 || !st.released) choreo(s, st, { P3, dirAt, faceV, VC });
  slicing(s, st);

  // ---------------------------------------------------------------- slam: damage + cracked arena
  s.at(T_CAPTURE + SLAM1, () => {
    const keep = post.slicer.ground.map(l => ({ p: l.p.clone(), d: l.d.clone(), hue: l.hue }));
    post.slicer.release(); st!.released = true; st!.ground = keep;
    s.flash(1); s.stop(0.2); s.shake(1);
    s.sfx.boom(3); s.sfx.crack(); s.sfx.thunder(2); s.sfx.clang(500, 1.4);
    g.callout('KHÔNG GIAN VỠ', 'Ba nhát kiếm cắt rời đấu trường thành bảy mặt phẳng', 'ult', s.c === g.player ? 'p' : 'b');
    crackArena(s, st!);
    s.finish({ kb: 22, up: 15, dir: AX.clone().multiplyScalar(-1) });
    s.slow(0.3, 0.7); s.grade(0x9a5cff, 0.2);
    s.wide(() => O.clone().setY(3), 24, 9, 1.0, 58, 0.1);
  });
  s.at(T_CAPTURE + SLAM1 + 0.9, () => { s.sfx.whoosh(1.2, 800, 0.3); s.cam({ pos: () => CP(23 + (s.t - T_CAPTURE - SLAM1 - 0.9) * 2, 8.5), look: () => O.clone().setY(1.5), fov: 56, blend: 0.5 }); });
  s.every(T_CAPTURE + SLAM1 + 0.2, SONGKIEM_DUR, 0.1, () => {
    const a = Math.random() * 6.28, r = 2 + Math.random() * 18, p = O.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r));
    g.fx.sparks(p, 3, Math.random() < 0.5 ? 0x59ffb0 : 0xc890ff, 9);
  });
}

type Helpers = { P3: (a: number, u: number, p: number) => THREE.Vector3; dirAt: (a: number) => THREE.Vector3; faceV: (p: Player, at: THREE.Vector3, add?: number) => void; VC: () => THREE.Vector3 };

/** Positions, poses, IK strokes and the victim's trajectory — pure functions of scene time. */
function choreo(s: ArtScene, st: St, h: Helpers) {
  const t = s.t, { Z, M, AX, PR, O } = st, { P3, dirAt, faceV } = h, V3 = THREE.Vector3;
  const Tc = T_CAPTURE;
  const hv = lerp(0, 0.95, ease(seg(t, 1.95, 2.5))) + (t > 2.5 ? Math.sin(t * 2.6) * 0.05 : 0) + (t > 7.85 ? 0.4 * ease(seg(t, 7.85, 8.15)) : 0);

  // ---------------- the victim
  const knock = seg(t, 1.8, 2.05), back = seg(t, 2.05, 2.5);
  let vx = -0.95 * easeOut(knock) * (1 - ease(back)), vy = Math.sin(Math.PI * knock) * 0.45 * (t < 2.05 ? 1 : 0) + hv;
  if (t >= T2_START && t < T2_END) {
    const k = Math.floor((t - T2_START) / STEP2), u = (t - T2_START - STEP2 * k) / STEP2;
    const side = (i: number) => (i < 0 ? 0 : i % 2 === 0 ? -1 : 1);
    vx = lerp(side(k - 1), side(k), easeOut(Math.min(1, u * 3.2))) * 0.9;
  } else if (t >= T2_END) vx = lerp(vx, 0, ease(seg(t, T2_END, T2_END + 0.2)));
  if (t < Tc + SLAM1 + 0.001) {
    s.v.pos.copy(O).addScaledVector(AX, vx).setY(vy);
    s.face(s.v, M.pos);
    s.pose(s.v, t < 2.5 ? P.hurt : t > 7.7 ? P.float : (Math.floor(t * 6) % 2 ? P.hurt : P.float));
  }
  const Vc = () => s.v.pos.clone().setY(s.v.pos.y + 1.0);

  // ---------------- Zoru
  let zp: THREE.Vector3, zYaw = 0, zPose: typeof P.stand = P.slashSide;
  const dashU = easeOut(seg(t, 1.3, 1.72));
  if (t < 1.3) { zp = P3(-11, 0, 0); zPose = P.stand; }
  else if (t < 2.5) {
    const settle = ease(seg(t, 2.1, 2.5));
    zp = P3(lerp(-11, -2.3, dashU) + 0 * settle, 0, 0); if (t >= 2.1) zp = dirAt(Math.PI).multiplyScalar(lerp(2.3, 1.75, settle)).add(O).setY(0);
    zPose = t < 1.78 ? P.slashSide : t < 2.0 ? P.slashHigh : P.guard;
  } else if (t < 3.4) {                                                    // 360 Pound Phoenix
    const u = seg(t, 2.5, 3.4), phi = Math.PI + 4 * Math.PI * inOut(u);
    zp = O.clone().addScaledVector(dirAt(phi), 1.75).setY(0); zYaw = 0; zPose = Math.floor(u * 8) % 2 ? P.slashBack : P.spin;
  } else if (t < 3.85) {                                                   // lunge through the flank
    const u = seg(t, 3.4, 3.75); zp = P3(lerp(-1.75, -0.35, easeOut(u)), 0, lerp(0, 0.6, u)); zPose = P.thrust;
  } else if (t < 4.45) {                                                   // borrowed rebound: vault over the target into Leehawk's place
    const u = seg(t, 3.9, 4.45); zp = P3(lerp(-0.35, 2.1, ease(u)), Math.sin(Math.PI * u) * 3.0, lerp(0.6, 0.4, u)); zYaw = u * Math.PI * 4; zPose = P.air;
  } else if (t < T2_END) {
    const th = (t - T2_START) * Math.PI * 2 / 3.3, A = 2.6, B = 2.0, ph = 0.9;
    zp = P3(A * Math.cos(th), 0, B * Math.sin(2 * th + ph) * 0.9); zPose = Math.floor((t - T2_START) / STEP2) % 2 ? P.slashSide : P.slashBack;
  } else if (t < 7.75) { zp = P3(2.6 * Math.cos((T2_END - T2_START) * 1.903), 0, 0); zPose = P.guard; }
  else {                                                                    // final streak +AX → −AX, then the flourish
    const u = seg(t, 7.75, 8.2);
    zp = P3(lerp(4.8, -4.4, easeOut(u)), 0, lerp(-1.0, 0.7, u)); zPose = u < 1 ? P.slashSide : P.sheathe;
  }
  // ---------------- Leehawk
  let mp: THREE.Vector3, mYaw = 0, mPose: typeof P.stand = P.slashSide;
  const mDash = easeOut(seg(t, 1.3, 1.72));
  if (t < 1.3) { mp = P3(11, 0, 0); mPose = P.stand; }
  else if (t < 2.5) {
    const arc = seg(t, 1.72, 1.9), rest = ease(seg(t, 1.95, 2.5));
    mp = P3(t < 1.72 ? lerp(11, 1.9, mDash) : lerp(lerp(1.9, 1.2, ease(arc)), 2.0, rest), 0, 0); mPose = t < 1.72 ? P.slashSide : P.slashDown;
  } else if (t < 4.1) { mp = P3(2.0, 0, 0.4); mPose = P.guard; }
  else if (t < 4.5) {                                                       // spin and glide a cut across the chest
    const u = seg(t, 4.1, 4.5); mp = P3(lerp(2.0, -2.0, ease(u)), 0, lerp(0.4, 1.0, Math.sin(Math.PI * u))); mYaw = u * Math.PI * 2; mPose = P.slashSide;
  } else if (t < T2_END) {
    const th = (t - T2_START) * Math.PI * 2 / 3.3, A = 2.6, B = 2.0, ph = 0.9;
    mp = P3(-A * Math.cos(th), 0, -B * Math.sin(2 * th - ph) * 0.9); mPose = Math.floor((t - T2_START) / STEP2) % 2 ? P.slashBack : P.slashSide;
  } else if (t < 7.75) { mp = P3(-2.6 * Math.cos((T2_END - T2_START) * 1.903), 0, 0); mPose = P.guard; }
  else {
    const u = seg(t, 7.75, 8.2);
    mp = P3(lerp(-4.8, 4.4, easeOut(u)), 0, lerp(1.0, -0.7, u)); mPose = P.slashSide;
  }

  const vposNow = s.v.pos;
  s.place(Z, zp, vposNow); s.place(M, mp, vposNow);
  if (t < 3.85 || t >= 4.45) faceV(Z, t >= 7.75 ? O.clone().addScaledVector(AX, -20) : vposNow); else Z.root.rotation.y += zYaw;
  if (t >= 3.85 && t < 4.45) { s.face(Z, vposNow); Z.root.rotation.y += zYaw; }
  s.face(M, vposNow); M.root.rotation.y += mYaw;
  if (t >= 7.75) { s.face(M, O.clone().addScaledVector(AX, 20)); }
  if (t >= 7.75 && t < 8.2) s.face(Z, O.clone().addScaledVector(AX, -20));
  Z.pos.y = zp.y; M.pos.y = mp.y;
  if (t < 8.9 || !st.sheathed) { s.pose(Z, zPose, true); s.pose(M, mPose, true); }
  syncRig(Z); syncRig(M);
  s.pose(Z, zPose, true);
  // mouth blade rides the head: aim it along the facing direction, canted down-forward
  const sw3 = Z.m.swords[2]?.group; if (sw3 && !st.sheathed && t > 1.15) { sw3.quaternion.setFromEuler(new THREE.Euler(0.12, 0, 0.0)); }

  // ---------------- IK blade work (weights are 0 outside a stroke, so poses carry the rest)
  if (st.sheathed) return;
  const shoulderM = new V3(), ik = aimBlade;
  void shoulderM;
  // Hồi 1 · Yoru's horizontal arc, Zoru's rising cross
  if (t >= 1.72 && t < 2.0) {
    const u = seg(t, 1.72, 1.9), phi = lerp(0.12, Math.PI, easeOut(u)), vp = O;
    const ptM = vp.clone().addScaledVector(dirAt(phi), 1.4).setY(lerp(1.15, 1.75, ease(u)));
    const S = s.v.pos.clone().setY(s.v.pos.y + 1.75), b = smooth(0.68, 1, u);
    ik(M, 0, 'R', ptM.lerp(S, b), { w: smooth(0, 0.15, u) });
    const uz = seg(t, 1.76, 1.9), vpn = s.v.pos;
    const lowR = vpn.clone().addScaledVector(AX, -1.1).addScaledVector(PR, 0.4).setY(0.15), lowL = vpn.clone().addScaledVector(AX, -1.1).addScaledVector(PR, -0.4).setY(0.15);
    ik(Z, 0, 'R', lowR.lerp(S, easeOut(uz)), { w: smooth(0, 0.12, uz) });
    ik(Z, 1, 'L', lowL.lerp(S, easeOut(uz)), { w: smooth(0, 0.12, uz) });
  }
  // Nhịp 1 · phoenix: the three blades fan around the target
  if (t >= 2.5 && t < 3.4) {
    const u = seg(t, 2.5, 3.4), phi = Math.PI + 4 * Math.PI * inOut(u), c = Vc();
    ik(Z, 0, 'R', c.clone().addScaledVector(dirAt(phi + 0.9), 1.15).setY(c.y + 0.35 * Math.sin(phi * 3)), { w: 0.9 });
    ik(Z, 1, 'L', c.clone().addScaledVector(dirAt(phi - 0.9), 1.15).setY(c.y - 0.3 * Math.cos(phi * 2)), { w: 0.9 });
    // Yoru waits, flat toward the target
    ik(M, 0, 'R', P3(1.2, 2.55, 0.4), { dir: V(-0.42, 0.86, 0).normalize(), w: 1 });
  }
  // thrust onto the flat of Yoru
  if (t >= 3.4 && t < 4.1) {
    const c = P3(1.3, 1.95, 0.4), u = seg(t, 3.4, 3.75), from = P3(-1.2, 1.95, 0.5);
    ik(Z, 0, 'R', from.clone().lerp(c, easeOut(u)), { dir: AX.clone(), w: smooth(0, 0.15, u) * (1 - smooth(3.9, 4.0, t)) });
    ik(Z, 1, 'L', from.clone().lerp(c, easeOut(u)).setY(1.55).addScaledVector(PR, -0.3), { dir: AX.clone(), w: 0.8 * smooth(0, 0.15, u) * (1 - smooth(3.9, 4.0, t)) });
    const tilt = smooth(3.8, 4.1, t) * 0.5;                                  // Leehawk tips the wrist: Yoru is the fulcrum
    ik(M, 0, 'R', c.clone().addScaledVector(AX, 0.6).setY(c.y + 0.75), { dir: V(-0.42 + tilt, 0.86 - tilt * 0.4, 0.0).normalize(), w: 1, roll: tilt });
  }
  // vault: Zoru's blades slash down over the target
  if (t >= 4.0 && t < 4.45) {
    const u = seg(t, 4.0, 4.45), c = Vc();
    ik(Z, 0, 'R', c.clone().addScaledVector(AX, lerp(0.8, -0.5, u)).setY(c.y + lerp(0.9, 0.0, u)), { w: 0.9 });
    ik(Z, 1, 'L', c.clone().addScaledVector(AX, lerp(0.5, -0.8, u)).addScaledVector(PR, -0.5).setY(c.y + lerp(0.7, -0.1, u)), { w: 0.9 });
  }
  // Leehawk: spin and glide, one cut across the chest
  if (t >= 4.1 && t < 4.5) {
    const u = seg(t, 4.1, 4.5), c = Vc();
    ik(M, 0, 'R', c.clone().addScaledVector(AX, lerp(1.6, -1.6, ease(u))).addScaledVector(PR, 0.95).setY(c.y + 0.1), { w: smooth(0.25, 0.45, u) });
  }
  // Nhịp 2 · each stroke runs across the target on its own path tangent
  if (t >= T2_START && t < T2_END) {
    const k = Math.floor((t - T2_START - 0.03) / STEP2), u = (t - T2_START - 0.03 - STEP2 * k) / STEP2;
    if (k >= 0 && k < 9) {
      const byM = k % 2 === 0, c = Vc(), win = smooth(0, 0.12, u) * (1 - smooth(0.55, 0.8, u)), sw = (u / 0.6) * 2 - 1;
      const fighter = byM ? M : Z, from = fighter.pos.clone().sub(c).setY(0).normalize(), lat = new V3(-from.z, 0, from.x);
      const mk = (off: number, hgt: number) => c.clone().addScaledVector(from, 0.2).addScaledVector(lat, Math.max(-1, Math.min(1, sw)) * 1.35 * off).setY(c.y + hgt);
      if (byM) ik(M, 0, 'R', mk(1, 0.15 + 0.25 * sw), { w: win });
      else { ik(Z, 0, 'R', mk(1, 0.3), { w: win }); ik(Z, 1, 'L', mk(-1, -0.25), { w: win * 0.9 }); }
      // the other swordsman keeps the counter-stroke ready
      const other = byM ? Z : M;
      if (u > 0.5) { const o2 = other.pos.clone().sub(c).setY(0).normalize(), l2 = new V3(-o2.z, 0, o2.x), w2 = smooth(0.5, 0.75, u) * (1 - smooth(0.9, 1, u));
        const q = c.clone().addScaledVector(o2, 0.2).addScaledVector(l2, (byM ? 1 : -1) * 1.2 * (1 - (u - 0.5) * 2)).setY(c.y);
        if (byM) ik(Z, 0, 'R', q, { w: w2 }); else ik(M, 0, 'R', q, { w: w2 }); }
    }
  }
  // Hồi 3 · the three real strokes, then the closing flourish
  if (t >= 7.75 && t < T_CAPTURE) {
    const u = seg(t, 7.8, 8.2), cs = st.cuts.length ? st.cuts : fallbackCuts(P3), e = easeOut(u);
    ik(Z, 0, 'R', cs[0].a.clone().lerp(cs[0].b, e), { w: smooth(7.75, 7.88, t) });
    ik(Z, 1, 'L', cs[1].a.clone().lerp(cs[1].b, e), { w: smooth(7.75, 7.88, t) });
    const bow = Math.sin(Math.PI * e) * 0.9;
    ik(M, 0, 'R', cs[2].a.clone().lerp(cs[2].b, e).addScaledVector(PR, bow), { w: smooth(7.75, 7.88, t) });
    if (t >= 8.2) {                                                          // Zoru spins the three blades, Yoru stops at the hip
      const sp = (t - 8.2) * 14, base = Z.pos.clone().setY(1.2);
      ik(Z, 0, 'R', base.clone().add(V(Math.cos(sp) * 0.75, 0.2 + Math.sin(sp * 0.5) * 0.15, Math.sin(sp) * 0.75)), { w: 1 - smooth(8.75, 8.9, t) * 0.0 });
      ik(Z, 1, 'L', base.clone().add(V(Math.cos(sp + Math.PI) * 0.75, 0.15, Math.sin(sp + Math.PI) * 0.75)), { w: 1 });
      ik(M, 0, 'R', M.pos.clone().add(V(0, 1.05, 0)).addScaledVector(AX, -1.35), { dir: AX.clone().negate().add(V(0, -0.05, 0.15)).normalize(), w: 1 });
    }
  }
}
const T2_START = 4.45, STEP2 = 0.34, T2_END = 4.45 + 0.34 * 9;
function fallbackCuts(P3: Helpers['P3']): SliceCut[] { return [{ a: P3(3, 0.2, 0.2), b: P3(-2.6, 3.1, -0.2), hue: 0 }, { a: P3(3, 2.9, -0.1), b: P3(-2.6, 0.3, 0.2), hue: 0 }, { a: P3(-3.4, 0.8, 0), b: P3(3.4, 1.35, 0), hue: 1 }]; }

/** Drive the captured planes: slide → silent hang → slam. Pure function of scene time. */
function slicing(s: ArtScene, st: St) {
  const post = s.g.post, sl = post.slicer;
  if (!st.armed || st.released || !sl.live) return;
  const tau = s.t - T_CAPTURE;
  const slide = easeOut(seg(tau, SLIDE0, SLIDE1)), slam = easeIn(seg(tau, SLAM0, SLAM1));
  const open = slide * (1 - slam);
  const hang = ease(seg(tau, SLIDE0, SLAM0)) * (1 - slam);
  sl.pose({ open, pull: 3.4 * hang, yaw: 0.11 * hang, pitch: 0.035 * hang, tremor: seg(tau, SLIDE1, SLAM0) * (1 - slam), time: s.t });
  sl.flash(tau > SLAM0 + 0.05 ? 0.3 * slam : 0);
}

/** Crack the arena floor along the exact planes that cut the screen. */
function crackArena(s: ArtScene, st: St) {
  const g = s.g, O = st.O, lim = g.world.limit - 1.2;
  const full = s.full;
  st.ground.forEach((gl, li) => {
    const d = gl.d, p0 = gl.p.clone().addScaledVector(d, O.clone().sub(gl.p).dot(d));
    const col = gl.hue ? 0x1a0830 : 0x06260f, c1 = gl.hue ? VIOLET : GREEN, c2 = gl.hue ? 0x1a0430 : 0x03140a;
    const R = 20, a = p0.clone().addScaledVector(d, -R), b = p0.clone().addScaledVector(d, R);
    s.vfx.beam(a.setY(0.12), b.setY(0.12), 0.16, gl.hue ? 0xe8d8ff : GREEN_HOT, c1, 1.7, { style: 'void', grow: 0.05 });
    for (let k = -R; k <= R; k += 1.5) {
      const q = p0.clone().addScaledVector(d, k);
      if (Math.hypot(q.x, q.z) > lim) continue;
      const delay = Math.abs(k) * 0.006;
      g.world.deform(q.x, q.z, 1.0, 0.8, 1.5, 'dent'); g.world.tint(q.x, q.z, 1.5, col, 1, 0.008);
      if (Math.round(k / 1.5) % 3 === 0 && (full || Math.round(k / 1.5) % 6 === 0)) s.vfx.pillar(q.clone().setY(0), 0.28, 3.2 + (li % 2) * 1.5, c1, c2, 0.8, gl.hue ? 'void' : 'light', delay);
      if (Math.round(k / 1.5) % 4 === 0) g.fx.debris(q.clone().setY(0.2), full ? 4 : 2, 0x3a3a46);
    }
  });
  s.vfx.crater(O, 7, 0x120818); s.vfx.shock(O.clone().setY(0.1), 60, 0xffffff, 0.9, { ground: true }); s.vfx.shock(O.clone().setY(0.12), 40, VIOLET, 1.2, { ground: true, delay: 0.1 });
  g.world.blast(O, 26, 16); g.post.shockAt(O.clone().setY(1.3), 1, 1.2, 0.8);
  g.fx.sparks(O.clone().setY(1.3), 50, 0xffffff, 22);
}

export const SONGKIEM_V2: TeamArtDef = {
  id: 'songkiem', name: 'LIÊN HỢP · SONG KIẾM GIAO PHONG', vi: 'Tam Kiếm Phái × Hắc Kiếm Yoru — Cắt lớp không gian', style: 'weapon',
  desc: 'Zoru + Leehawk: áp sát giao phong, vũ điệu giao kiếm đổi vị trí, rồi cắt rời không gian màn hình.', members: [['kaito'], ['mihawk']],
  trigger: { kind: 'field', range: 17, radius: 17, time: 0.55 }, dmg: 165, dur: SONGKIEM_DUR, col: [0x39ffa0, 0xb85cff, 0x07020e], authoredFinish: true,
  motif: { notes: [0, 7, 12, -5, 3, 10], base: 196, type: 'sawtooth' },
  script,
};
