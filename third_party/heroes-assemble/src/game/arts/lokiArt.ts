import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, ease, easeOut, bezier } from './kit';
import { merge, torso, L_STAND, L_STANCE, A_OUT } from '../poses';
import type { Pose } from '../rig';
import { LokiFx } from './lokiFx';
import { createTheatre, PAL, type Theatre } from './lokiTheatre';
import { joint, hand } from './blocking';

/**
 * LOKI · HẠ MÀN BI KỊCH (Theatrical Mythological Cinematic) — 3v3 `R`.
 * Trigger / damage budget / grab hitbox are unchanged from the original art (grab r8, 98 HP). Only the staging was rebuilt
 * as a three-act puppet play:
 *
 *   I   0.00  SÂN KHẤU BI KỊCH   Loki bows (hand on chest), snaps — the battlefield collapses into a void; the ground becomes an
 *                                 obsidian mirror chessboard with gold-emerald runes; a giant Marionette Control Cross (gold + Yggdrasil
 *                                 wood) drops from the dark and 14 emerald strings lock every limb and hoist the target.
 *   II  3.35  LĂNG KÍNH ĐA DIỆN   Bullet-time, camera yanks back through the glass: the whole stage is inside a 12-face emerald mirror
 *                                 dodecahedron. Outside, giant Loki lounges on an antlered golden throne, cross in one hand, Misteltein
 *                                 spinning in the other; 12 mirrors show laughing Lokis aiming spears at the centre; masks orbit.
 *   III 5.85  HẠ MÀN              Dagger cuts the strings, a finger flick on the glass ("Keng!") — hundreds of light lances pierce in, the
 *                                 cage bursts from inside into glass shards and a Niflheim fire sea. Loki bows alone under one spotlight.
 *
 * Gameplay clocks are authored on the same ArtScene timeline as before: lift ticks (4×3%), lance ticks (4×4%), finisher remainder.
 */
const T_SNAP = 1.3, T_ROPE = 2.35, T_BULLET = 3.0, T_REV = 3.3, T_TILT = 5.85, T_CUT = 6.0, T_FLICK = 6.75, T_VOLLEY = 7.05, T_BOOM = 7.6, T_RET = 8.05, T_END = 9.55, DUR = 9.8;
const KS = 2.4; // giant Loki / throne scale once the camera has left the cage
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeIn3 = (u: number) => u * u * u;

// ---- poses
const BOW: Pose = merge(torso(0, 1.05), L_STAND, { armR: [-1.25, 0.95, -0.15], elbowR: [-1.15, 0, 0], handR: [0.4, 0, 0.4], armL: [0.55, 0, 0.55], elbowL: [-0.25, 0, 0] });
const SMILE: Pose = merge(torso(0.1, -0.08), L_STAND, { armR: [-1.25, 0.95, -0.15], elbowR: [-1.15, 0, 0], handR: [0.4, 0, 0.4], armL: [0.2, 0, 0.35], head: [-0.25, 0.3, 0.12] });
const SNAP: Pose = merge(torso(-0.25, -0.05), L_STANCE, { armR: [-2.15, 0.1, -0.3], elbowR: [-1.5, 0, 0], handR: [0.2, 0, 0], armL: [0.1, 0, 1.15], elbowL: [-0.25, 0, 0] });
const CONDUCT: Pose = merge(torso(0.2, -0.12), L_STANCE, A_OUT, { armR: [-0.9, 0.2, -1.5], armL: [-0.7, -0.2, 1.5] });
const SIT: Pose = merge(torso(0.12, -0.1), { P: [0, -0.62, 0], thighL: [-1.5, 0.1, 0.12], kneeL: [1.5, 0, 0], footL: [-0.1, 0, 0], thighR: [-1.55, -0.55, -0.12], kneeR: [1.05, 0, 0], footR: [-0.35, 0, 0] },
  { armR: [-1.15, 0.35, -0.3], elbowR: [-1.05, 0, 0], handR: [0.3, 0, 0], armL: [-0.7, -0.4, 0.5], elbowL: [-0.7, 0, 0], handL: [0.4, 0, 0] });
const SIT_TILT: Pose = merge(SIT, { head: [-0.12, -0.5, 0.42], neck: [0, 0.15, 0.1] });
const SIT_CUT: Pose = merge(SIT, { armL: [-1.5, 0.35, 0.3], elbowL: [-0.5, 0, 0], handL: [0.8, 0, 0], head: [0.15, -0.3, 0.1] });
const SIT_FLICK: Pose = merge(SIT, { armL: [-1.7, -0.1, 0.2], elbowL: [-1.3, 0, 0], handL: [0.3, 0, 0], head: [0.05, -0.25, 0.2] });
const PUPPET: Pose[] = [P.float, P.airSpread, merge(P.hurt, { head: [0.5, 0, 0.2] }), P.armsWide, P.air, merge(P.float, { armR: [-2.2, 0, -0.5], armL: [0.4, 0, 1.4], head: [-0.4, 0, -0.3] })];

interface St { th: Theatre; fx: LokiFx; O: THREE.Vector3; F: THREE.Vector3; R: THREE.Vector3; C: THREE.Vector3; Th: THREE.Vector3; cross0: THREE.Vector3; shifted: boolean;
  p0: THREE.Vector3; l0: THREE.Vector3; pFar: THREE.Vector3; M: THREE.Vector3; saved: { hidden: [THREE.Object3D, boolean][]; bg: unknown; fog: [THREE.Color, number, number] | null }; seat: number; scaleOn: boolean; hitFace: number; scale0: number }

const Z = V(0, 0, 1), UP = V(0, 1, 0);
function aim(o: THREE.Object3D, dir: THREE.Vector3, roll = 0) { o.quaternion.setFromUnitVectors(Z, dir.clone().normalize()); o.rotateZ(roll); }

/** Build + shader-warm the whole theatre during the 0.45 s windup, at world origin (the fight is relocated there at the snap). */
function build(s: ArtScene): St {
  const { c } = s;
  const fx = new LokiFx(s.g, s.vfx), q = s.full ? 1 : 0.55;
  const O = V(0, 0, 0), F = s.fwd.clone(), R = s.right.clone();
  const th = createTheatre(s, O, q);
  s.vfx.attach(th.root, 999, () => {}, 0, true);
  th.warm(s.g.renderer, s.g.camera);
  const C = th.cage.C.clone(), Th = C.clone().addScaledVector(F, -34).setY(2.2);
  th.throne.position.copy(Th); th.throne.rotation.y = Math.atan2(F.x, F.z); th.throne.scale.setScalar(KS);
  const pFar = C.clone().addScaledVector(R, 44).addScaledVector(F, -6).setY(15);
  const st: St = { th, fx, O, F, R, C, Th, cross0: V(0, 13, 0), shifted: false, p0: V(), l0: V(), pFar, M: C.clone().addScaledVector(F, -16).setY(8),
    saved: { hidden: [], bg: null, fog: null }, seat: 0, scaleOn: false, hitFace: 0, scale0: 1 };
  const g = s.g, scale0 = c.root.scale.clone();
  st.saved.bg = g.scene.background; { const f = g.scene.fog as THREE.Fog | null; if (f) st.saved.fog = [f.color.clone(), f.near, f.far]; }
  st.scale0 = scale0.x;
  s.onExit(() => {
    // curtain down: every prop, light, fog and the arena itself come back exactly as they were
    for (const [o, v] of st.saved.hidden) o.visible = v;
    if (st.saved.bg !== null) g.scene.background = st.saved.bg as THREE.Color | null;
    const fog = g.scene.fog as THREE.Fog | null, f0 = st.saved.fog; if (fog && f0) { fog.color.copy(f0[0]); fog.near = f0[1]; fog.far = f0[2]; }
    g.world.mood.dim = 0; g.world.mood.amt = 0;
    c.root.scale.copy(scale0); c.pos.y = Math.max(0, c.pos.y);
    // an early exit (K.O. hold, interrupt) must never leave Loki stranded on the throne
    if (st.shifted && Math.hypot(c.pos.x - s.start.x, c.pos.z - s.start.z) > 6) { c.pos.x = s.start.x; c.pos.z = s.start.z; } s.v.root.rotation.x = s.v.root.rotation.z = 0;
    th.dispose(); fx.dispose();
  });
  return st;
}

export const lokiArt: ArtDef = {
  id: 'loki', name: 'HẠ MÀN BI KỊCH', vi: 'Mọi vị thần đều là diễn viên — chỉ ta cầm dây', style: 'magic',
  trigger: { kind: 'grab', range: 8, speed: 30 }, dmg: 98, dur: DUR, col: [0x2ef296, 0xffd060, 0x021a0e],
  motif: { notes: [0, 3, 7, 10, 7, 3], base: 311, type: 'triangle' },
  startup(s, k) {
    if (!s.vars.st) s.vars.st = build(s);
    // telegraph while the grab travels: gold + emerald motes gather at the heart, like a conductor raising a baton
    if (Math.random() < 0.6) s.g.fx.chargeIn(s.c.pos, k > 0.15 ? 0xffd060 : 0x2ef296, 2, 2.4);
  },
  script(s) {
    const { c, v, col } = s, g = s.g, t = s.t;
    if (!s.vars.st) s.vars.st = build(s);
    const st = s.vars.st as St, { th, fx, C, Th, F, R } = st, O = st.O;
    const vc = () => s.vpos(1.1);
    const arena = g.combatArena;

    // =================================================================== continuous state (pure function of scene time)
    th.update(t, s.dt);
    const stageOn = t >= T_SNAP && t < T_END;
    const cl = clamp01;
    if (stageOn) {
      th.skyU.uA.value = cl((t - T_SNAP) / 0.5); th.skyU.uWarm.value = cl((t - T_BOOM) / 0.4) * (1 - cl((t - T_RET) / 1.2));
      th.floorU.uReveal.value = cl((t - T_SNAP - 0.12) / 1.0); th.floorU.uGold.value = cl((t - T_ROPE) / 1.0);
      g.world.mood.dim = 0.62; g.world.mood.amt = 0.5; g.world.mood.tint.set(0x0b3d2a);
      g.scene.background = new THREE.Color(0x010204);
    }
    // victim: lifted by the marionette, hoisted to the heart of the cage, kept aloft by Seiðr after the strings are cut
    const lift = t < T_ROPE ? 0 : t < T_REV ? easeOut(cl((t - T_ROPE) / 0.9)) * 2.4 : t < T_CUT ? lerp(2.4, 7.0, ease(cl((t - T_REV) / 2.2))) : t < T_BOOM ? 7.0 + Math.sin(t * 2.3) * 0.18 : v.pos.y;
    if (t >= T_ROPE && t < T_BOOM) { v.pos.y = lift + (t < T_REV ? Math.sin(t * 9) * 0.05 : 0); v.vel.set(0, 0, 0); }

    // strings
    const sr = th.strings;
    for (let i = 0; i < sr.count; i++) {
      sr.head[i] = cl((t - (T_ROPE + 0.1 + i * 0.04)) / 0.36);
      sr.cut[i] = cl((t - (T_CUT + 0.05 + i * 0.035)) / 0.5);
    }
    sr.tension = t < T_ROPE + 0.8 ? 0.35 : t < T_CUT ? lerp(0.78, 0.96, cl((t - T_ROPE - 0.8) / 3)) : 0;
    sr.flash = Math.max(0, 1 - ((t - T_BULLET) % 0.6) * 5) * (t > T_BULLET && t < T_CUT ? 0.4 : 0) + (t >= T_CUT && t < T_CUT + 0.3 ? 1 : 0);
    sr.amp = t < T_BULLET ? 1 : 0.6;

    // cross: giant above the victim, then shrinks into Loki's hand as the camera leaves the cage (forced-perspective reveal)
    const cross = th.cross;
    if (stageOn && t >= T_ROPE - 0.6) {
      cross.visible = t < T_BOOM;
      const drop = easeOut(cl((t - (T_ROPE - 0.6)) / 0.9)), giant = V(O.x, lerp(30, 13.2, drop) + (t >= T_BULLET ? (t - T_BULLET) * 0.5 : 0) + (t > T_ROPE ? Math.sin(t * 2.6) * 0.18 : 0), O.z);
      const u = ease(cl((t - T_REV - 0.12) / 0.55));
      const hp = hand(c, 'R').add(V(0, 0.6 * KS * 0.5, 0)).addScaledVector(F, 0.9);
      if (t < T_REV + 0.12) cross.position.copy(giant); else cross.position.lerpVectors(giant, st.scaleOn ? hp : giant, u);
      cross.scale.setScalar(lerp(1, 0.46, u));
      const yaw = Math.atan2(F.x, F.z) + (t < T_REV ? Math.sin(t * 1.7) * 0.22 : Math.sin(t * 1.3) * 0.12);
      cross.rotation.set(Math.sin(t * 2.3) * 0.14 * (1 - u * .6), yaw, Math.sin(t * 1.9 + 1) * 0.1);
      cross.updateMatrixWorld(true);
    }
    // victim puppet jerk cadence (stop-motion marionette)
    if (t >= T_ROPE + 0.4 && t < T_CUT) s.every(T_ROPE + 0.4, T_CUT, t < T_BULLET ? 0.2 : 0.34, i => s.pose(v, PUPPET[(i * 5 + 1) % PUPPET.length]));
    if (t >= T_ROPE && t < T_CUT) { v.root.rotation.z = Math.sin(t * 2.2) * 0.14; v.root.rotation.x = Math.sin(t * 1.6 + 1) * 0.08; } else if (t >= T_CUT && t < T_BOOM) { v.root.rotation.z *= 0.9; v.root.rotation.x *= 0.9; }
    sr.update(t, cross, v);

    // cage faces: assemble, laugh, charge, ripple
    const Fv = th.cage.F, cu = th.cage.u;
    th.cage.group.visible = t >= T_REV + 0.05 && t < T_BOOM + 2.2;
    for (let i = 0; i < 12; i++) {
      const build = cl((t - (T_REV + 0.1 + i * 0.035)) / 0.5);
      const lk = cl((t - (4.15 + i * 0.09)) / 0.22), laugh = 0.94 + 0.06 * Math.sin(t * 17 + i * 1.9);
      const base = cl((t - 4.1) / 1.7), pulse = Math.max(0, 1 - ((t - 4.3 - i * 0.11) % 0.9) * 3) * 0.5;
      const ripple = t > T_FLICK + 0.1 ? Math.max(0, 1 - Math.abs((t - T_FLICK - 0.1) * 11 - th.cage.faceNormal(i).distanceTo(th.cage.faceNormal(st.hitFace)) * 5)) : 0;
      Fv[i].set(build, Math.min(1, base * (0.45 + 0.55 * cl((t - 4.1 - i * 0.05) / 1.2)) + pulse + (t > T_FLICK ? 0.4 : 0) + cl((t - T_VOLLEY) / 0.3) * 0.4), lk * (lk < 1 ? 1 : laugh), ripple * 0.9 + (t >= T_BOOM && t < T_BOOM + 0.12 ? 1 : 0));
    }
    cu.uCrack.value = cl((t - T_TILT) / 1.4) * (t < T_BOOM ? 1 : 0.5);
    cu.uExp.value = t >= T_BOOM ? easeOut(cl((t - T_BOOM) / 1.9)) * 1.0 : 0;
    cu.uBoom.value = t >= T_BOOM ? Math.max(0, 1 - (t - T_BOOM) * 4) : 0;
    th.cage.frame.visible = t < T_BOOM;
    th.masks.show = t >= 4.0 && t < T_BOOM + 1.0 ? cl((t - 4.0) / 0.9) * (1 - cl((t - T_BOOM) / 0.6)) : 0;
    th.faceSpears.out = t >= 4.4 && t < T_BOOM ? cl((t - 4.4) / 0.6) : 0;
    th.faceSpears.charge = cl((t - 5.0) / 1.5) * (t < T_VOLLEY ? 1 : 0);
    th.faceSpears.thrust = t >= T_VOLLEY ? cl((t - T_VOLLEY) / 0.28) : 0;
    // spotlights
    const spA = th.spots[0], spB = th.spots[1], spC = th.spots[2];
    spA.pos.set(O.x, 0, O.z); spA.k = stageOn ? cl((t - T_SNAP - 0.5) / 0.6) * (t < T_REV ? 1 : 1 - cl((t - T_REV) / 0.4)) : 0;
    spB.pos.copy(c.pos).setY(0); spB.k = stageOn && t < T_REV + 0.1 ? cl((t - T_SNAP - 0.3) / 0.5) * 0.9 : 0;
    spC.pos.copy(st.shifted ? c.pos : O).setY(0); spC.k = t > T_RET ? cl((t - T_RET - 0.35) / 0.6) : 0;
    th.fire.alpha = t >= T_BOOM ? cl((t - T_BOOM) / 0.15) * (1 - cl((t - T_RET - 0.9) / 0.9)) : 0;
    th.fire.front = easeOut(cl((t - T_BOOM - 0.05) / 1.1)) * 26; th.fire.tongues = cl((t - T_BOOM - 0.2) / 0.5) * (1 - cl((t - (T_RET - 0.3)) / 0.5)); th.fire.inner = cl((t - T_RET) / 1.6) * 0.5;

    // Loki on the throne: seat him by measuring the posed hips, then spin Misteltein with the other hand
    const seated = t >= T_REV && t < T_BOOM + 0.3;
    if (seated) {
      c.pos.set(Th.x + F.x * 0.1 * KS, c.pos.y, Th.z + F.z * 0.1 * KS); s.face(c, C);
      if (!st.scaleOn) { st.scaleOn = true; c.root.scale.setScalar(KS); }
      const hipY = joint(c, 'hips').y, want = Th.y + 1.62 * KS; c.pos.y += (want - hipY) * 0.7;
      th.throne.visible = true; th.throne.position.y = Th.y + Math.sin(t * 1.5) * 0.25;
      const spear = th.spear; spear.visible = true; spear.scale.setScalar(KS * 0.82);
      const held = t < T_CUT - 0.45;
      if (held) { spear.position.copy(hand(c, 'L')); const prec = t * 1.1; aim(spear, V(Math.cos(prec) * 0.4, 1, Math.sin(prec) * 0.4).add(F.clone().multiplyScalar(0.35)), t * 7); }
      else { const hv = Th.clone().add(V(0, 3.4 * KS, 0)).addScaledVector(R, -2.4 * KS).addScaledVector(F, 0.2 * KS); spear.position.lerp(hv, 0.12); aim(spear, UP, t * 11); }
      const dg = th.dagger; dg.visible = t >= T_CUT - 0.45 && t < T_FLICK - 0.05;
      if (dg.visible) {
        dg.scale.setScalar(KS * 0.75); dg.position.copy(hand(c, 'L'));
        const sw = cl((t - (T_CUT - 0.1)) / 0.4); aim(dg, V(lerp(0.9, -0.8, sw), lerp(0.7, -0.9, sw), 0.5).addScaledVector(F, 0.4), 0);
      }
    }
    if (t >= T_REV && t < T_BOOM + 0.3 && !th.throne.parent) { /* attached via root */ }

    // =================================================================== ACT I · SÂN KHẤU BI KỊCH
    s.at(0, () => {
      s.grade(0x9dffd0, 0.1); s.pose(v, P.bound); s.pose(c, SMILE);
      s.say('Quý vị… xin an tọa. Vở kịch sắp bắt đầu.');
      s.sfx.motif([0, 7, 12, 7], 311, 'triangle', 0.1, 0.08); s.sfx.bell(660, 1.8); s.sfx.riser(1.2, 120, 900, 'triangle', 0.07);
      s.cam({ pos: () => c.pos.clone().addScaledVector(F, 3.4).addScaledVector(R, 5.2).setY(1.9), look: () => s.cpos(1.35), fov: 36, blend: 0 });
    });
    s.span(0, T_SNAP, () => { if (s.dt > 0 && Math.random() < 0.35) s.g.fx.chargeIn(s.cpos(1.2), Math.random() < .5 ? col[1] : col[0], 1, 1.6); });
    s.at(0.5, () => { s.pose(c, BOW); s.sfx.whoosh(0.3, 900, 0.15); s.g.fx.light(s.cpos(1.6), col[1], 6, 0.5, 6); s.sfx.shimmer(0.6, 1800); });
    s.at(0.62, () => s.cam({ pos: () => c.pos.clone().addScaledVector(F, 2.6).addScaledVector(R, 3.7).setY(1.5), look: () => s.cpos(1.55), fov: 32, blend: 0.55 }));
    s.at(1.0, () => { s.pose(c, SNAP); s.cam({ pos: () => c.pos.clone().addScaledVector(F, 2.0).addScaledVector(R, 3.0).setY(1.9), look: () => joint(c, 'handR').add(V(0, -0.2, 0)), fov: 30, blend: 0.18 }); s.sfx.whoosh(0.2, 2600, 0.2); });

    s.at(T_SNAP, () => {
      // KENG! the snap — the battlefield falls out of existence
      s.sfx.bell(1760, 0.9); s.sfx.crack(); s.sfx.zap(2); s.sfx.voidHum(2.0); s.sfx.boom(0.7);
      const hide: THREE.Object3D[] = arena ? [arena.group] : ((g as unknown as { islandArt?: THREE.Object3D[] }).islandArt ?? []);
      st.saved.hidden = hide.map(o => [o, o.visible] as [THREE.Object3D, boolean]); hide.forEach(o => { o.visible = false; });
      { const fog = g.scene.fog as THREE.Fog | null; if (fog) { fog.color.set(0x010204); fog.near = 400; fog.far = 900; } }
      // relocate the duel to the stage centre so every camera stays inside the arena bowl
      const dl = s.origin.clone().setY(0); c.pos.sub(dl).setY(0); v.pos.sub(dl); v.pos.y = 0; s.start.sub(dl); s.origin.set(0, 0, 0); st.shifted = true;
      s.face(c, v.pos); s.face(v, c.pos); s.pose(c, CONDUCT); s.pose(v, P.bound, true);
      s.flash(0.9); s.stop(0.1); g.post.punch(1.4, 0.5, s.cpos(1.2), g.camera); s.shake(0.45);
      s.vfx.shock(s.cpos(0.2), 10, col[1], 0.7, { ground: true }); s.vfx.shock(V(0, 0.1, 0), 16, col[0], 1.0, { ground: true });
      s.say('Sụp đổ. Chỉ còn sân khấu.');
      s.cam({ pos: () => O.clone().addScaledVector(R, 9.5).addScaledVector(F, -5.5).setY(2.6 - (s.t - T_SNAP) * 0.35), look: () => O.clone().setY(1.5), fov: 52, blend: 0 });
    });
    s.span(T_SNAP, T_SNAP + 0.35, u => { g.darkA = Math.max(g.darkA, 1 - u); });
    s.at(T_SNAP + 0.5, () => { s.sfx.shimmer(1.0, 1500); s.sfx.riser(0.9, 90, 1200, 'sawtooth', 0.08); });
    s.at(T_ROPE - 0.65, () => {
      s.sfx.rumble(1.2, 0.5); s.sfx.whoosh(0.7, 500, 0.35);
      s.cam({ pos: () => O.clone().addScaledVector(R, 3.4).addScaledVector(F, 2.0).setY(0.45), look: () => O.clone().setY(lerp(3.2, 9.5, cl((s.t - T_ROPE + 0.65) / 1.6))), fov: 64, blend: 0.3 });
    });
    s.at(T_ROPE - 0.1, () => { s.sfx.gong(110); g.post.punch(0.9, 0.4, V(0, 12, 0), g.camera); s.shake(0.35); });
    s.at(T_ROPE + 0.1, () => { s.sfx.zap(3); s.say('Mỗi sợi dây… một số phận.'); });
    // each string biting a joint: a ring + gold spark, and a jerk of the marionette
    for (let i = 0; i < 14; i++) s.at(T_ROPE + 0.1 + i * 0.04 + 0.36, () => { const j = joint(v, (['head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR', 'hips', 'kneeL', 'kneeR', 'footL', 'footR', 'handL', 'handR'] as const)[i]); g.fx.sparks(j, 4, col[1], 3); if (i % 3 === 0) s.vfx.shock(j, 0.9, col[0], 0.25); if (i % 4 === 0) s.sfx.zap(1); });
    [2.2, 2.55, 2.85, 3.1].forEach((tt, i) => s.at(T_ROPE + (tt - 2.2) + 0.45, () => { s.hit(0.03, { sfx: 'light', power: 0.4 }); s.shake(0.12 + i * 0.03); s.sfx.crack(); }));
    s.at(T_ROPE + 0.9, () => s.cam({ pos: () => O.clone().addScaledVector(R, -4.6).addScaledVector(F, -4.8).setY(v.pos.y + 0.8), look: () => O.clone().setY(v.pos.y + 3.0), fov: 56, blend: 0.4 }));

    // =================================================================== bullet-time → ACT II · LĂNG KÍNH ĐA DIỆN
    s.at(T_BULLET - 0.12, () => { s.slow(0.2, 0.7); s.sfx.riser(0.7, 200, 3000, 'sawtooth', 0.07); });
    s.at(T_BULLET, () => {
      g.post.punch(1.1, 0.3, vc(), g.camera); s.sfx.voidHum(1.0);
      s.cam({ pos: () => joint(v, 'head').addScaledVector(F, -2.5).addScaledVector(R, 0.9).add(V(0, 0.2, 0)), look: () => joint(v, 'head'), fov: 34, blend: 0.1 });
    });
    s.at(T_REV, () => {
      // dimension flip: the lens yanks back through the glass
      st.p0.copy(g.camera.position); st.l0.copy(joint(v, 'head'));
      const mid = st.p0.clone().lerp(st.pFar, 0.5).add(V(0, 9, 0)).addScaledVector(R, 10);
      const p = V();
      s.cam({ pos: () => { const u = easeIn3(cl((s.t - T_REV) / 0.75)); return bezier(st.p0, mid, st.pFar, u, p); }, look: () => st.l0.clone().lerp(st.M, ease(cl((s.t - T_REV) / 0.75))), fov: () => lerp(34, 50, ease(cl((s.t - T_REV) / 0.75))), blend: 0 });
      s.sfx.whoosh(0.8, 300, 0.5); s.sfx.crack(); s.sfx.shimmer(1.2, 2400); s.flash(0.5); g.post.impactFrame(0.1, col[0]); s.shake(0.5);
      // the real Loki is revealed on his throne, giant, cross-legged
      s.show(c, true, false); c.root.scale.setScalar(KS); st.scaleOn = true;
      c.pos.set(Th.x, 0, Th.z); s.face(c, C); s.pose(c, SIT, true); s.pose(v, P.float);
      s.say('Ngươi tưởng đây là sân khấu? Đây là chiếc lồng của ta.');
      st.hitFace = (() => { let b = 0, d = -9; for (let i = 0; i < 12; i++) { const k = th.cage.faceNormal(i).dot(F.clone().negate()); if (k > d) { d = k; b = i; } } return b; })();
    });
    s.at(T_REV + 0.25, () => { s.sfx.chord([0, 3, 7, 12], 311, 1.6, 'triangle', 0.06); s.sfx.bell(520, 2.4); });
    s.at(T_REV + 0.75, () => {
      const off = st.pFar.clone().sub(st.M), t0 = s.t;
      s.cam({ pos: () => { const a = (s.t - t0) * 0.1; const o = off.clone(); const cs = Math.cos(a), sn = Math.sin(a); const x = o.x * cs - o.z * sn, z = o.x * sn + o.z * cs; return st.M.clone().add(V(x, o.y - (s.t - t0) * 0.5, z)); }, look: () => st.M, fov: 50, blend: 0 });
    });
    // giant Loki close-up: smug, spear twirling, cross in hand, strings running down into the glass
    s.at(4.55, () => {
      s.cam({ pos: () => joint(c, 'head').addScaledVector(F, 7.0).addScaledVector(R, 3.4).add(V(0, -0.8, 0)), look: () => joint(c, 'head').add(V(0, -0.5, 0)), fov: 32, blend: 0 });
      s.pose(c, SIT_TILT); s.sfx.shimmer(0.7, 2200); s.say('Thật hay giả? Ngươi đoán thử xem.');
    });
    s.at(4.2, () => { s.sfx.motif([0, 12, 7, 15], 311, 'triangle', 0.08, 0.06); });
    // the twelve mirrors: laughing reflections, spears aimed at the heart
    s.at(4.95, () => {
      s.sfx.riser(1.0, 160, 2000, 'sawtooth', 0.08);
      s.cam({ pos: () => { const a = 0.4 + (s.t - 4.95) * 0.32; return C.clone().add(V(Math.cos(a) * 27, 6 + (s.t - 4.95) * 2.4, Math.sin(a) * 27)); }, look: () => C.clone().setY(C.y - 1), fov: 50, blend: 0 });
    });
    for (let i = 0; i < 12; i++) s.at(4.15 + i * 0.09, () => { if (i % 3 === 0) s.sfx.shimmer(0.25, 2800 + i * 90); });
    s.at(5.3, () => { s.sfx.voidHum(1.2); g.post.punch(0.8, 0.5, C, g.camera); s.cam({ pos: () => C.clone().add(V(0, 3, 0)).addScaledVector(F, 0.3 - 2.2), look: () => vc(), fov: 74, blend: 0.15 }); });

    // =================================================================== ACT III · HẠ MÀN
    s.at(T_TILT, () => { s.pose(c, SIT_TILT); s.say('Hạ màn nhé?'); s.sfx.whoosh(0.4, 1400, 0.2); });
    s.at(T_CUT - 0.45, () => {
      s.pose(c, SIT_CUT); s.sfx.slash(1.1);
      s.cam({ pos: () => hand(c, 'L').addScaledVector(F, 7.0).addScaledVector(R, 4.0).add(V(0, 1.4, 0)), look: () => hand(c, 'L').addScaledVector(F, 0.8).add(V(0, 0.3, 0)), fov: 34, blend: 0 });
    });
    s.at(T_CUT, () => {
      // the dagger severs the strings
      const hp = hand(c, 'L').addScaledVector(F, 1.2);
      s.vfx.crescent(hp, Math.atan2(F.x, F.z), 0.6, 3.2 * KS * 0.5, col[1], col[2], 0.3, { width: 0.2, pitch: 0.4 });
      s.vfx.crescent(hp, Math.atan2(F.x, F.z) + 0.4, -0.5, 2.4 * KS * 0.5, col[0], col[2], 0.28, { width: 0.12 });
      s.sfx.slash(1.4); s.sfx.zap(3); s.sfx.crack(); fx.shardBurst(hp, 24, { speed: 7, size: 0.8, palette: [col[1], col[0]] }); s.shake(0.4);
      s.pose(v, merge(P.hurt, { head: [0.4, 0, 0] }));
    });
    s.at(T_CUT + 0.45, () => {
      s.cam({ pos: () => C.clone().addScaledVector(R, 33).addScaledVector(F, -14).setY(16), look: () => C.clone().addScaledVector(F, -8).setY(9), fov: 52, blend: 0.1 });
      s.sfx.whoosh(0.5, 700, 0.3);
    });
    s.at(T_TILT + 0.55, () => s.say('Ngươi đã hết vai.'));
    // finger flick
    s.at(T_FLICK - 0.25, () => { s.pose(c, SIT_FLICK); s.sfx.riser(0.4, 400, 3600, 'square', 0.05); });
    s.at(T_FLICK - 0.18, () => s.cam({ pos: () => hand(c, 'L').addScaledVector(F, 6.5).addScaledVector(R, 3.2).add(V(0, 1.0, 0)), look: () => hand(c, 'L').addScaledVector(F, 0.5), fov: 24, blend: 0 }));
    s.at(T_FLICK, () => {
      // "Keng!" — a thumb flick against the glass, felt across all twelve mirrors
      s.sfx.bell(2093, 1.2); s.sfx.bell(1568, 1.6); s.sfx.crack(); s.sfx.hit(0.6); s.stop(0.12); s.flash(0.4);
      const p = hand(c, 'L').addScaledVector(F, 1.0); g.fx.sparks(p, 12, col[1], 6); s.vfx.shock(p, 3.0, col[1], 0.3);
      s.vfx.beam(p, th.cage.facePoint(st.hitFace), 0.16, 0xffffff, col[0], 0.28, { style: 'light', grow: 0.05 });
    });
    s.at(T_FLICK + 0.18, () => {
      const fp = th.cage.facePoint(st.hitFace), n = th.cage.faceNormal(st.hitFace);
      s.sfx.bell(1320, 2.4); s.sfx.shimmer(1.2, 3200); g.post.punch(1.2, 0.5, fp, g.camera); s.shake(0.35);
      s.vfx.shock(fp, 8, col[1], 0.55, { flat: true }); s.vfx.shock(fp, 4, col[0], 0.4, { flat: true });
      fx.shardBurst(fp, 22, { speed: 6, size: 0.8, dir: n, palette: [col[0], 0xffffff] });
      s.cam({ pos: () => fp.clone().addScaledVector(n, 12).addScaledVector(R, 4).add(V(0, 1.5, 0)), look: () => fp.clone().lerp(C, 0.3), fov: 46, blend: 0 });
    });
    s.at(T_VOLLEY - 0.1, () => s.sfx.riser(0.5, 200, 3200, 'sawtooth', 0.1));
    s.at(T_VOLLEY, () => {
      // from every mirror: the lance storm
      th.launchLances(Math.round(250 * (s.full ? 1 : 0.55)), () => vc(), { dur: 0.5, spread: 0.9 });
      s.sfx.whoosh(0.6, 3600, 0.35); s.sfx.zap(4); s.say('Hãy cúi chào.');
      s.cam({ pos: () => C.clone().add(V(0, -1.5, 0)).addScaledVector(R, 1.8).addScaledVector(F, -4.8), look: () => vc(), fov: 78, blend: 0 });
    });
    for (let i = 0; i < 4; i++) s.at(T_VOLLEY + 0.2 + i * 0.1, () => {
      s.hit(0.04, { sfx: 'heavy', power: 0.5 }); const at = vc().add(V((i - 1.5) * .3, 0, 0)); g.fx.sparks(at, 10, i % 2 ? col[1] : col[0], 7); s.vfx.shock(at, 1.6, col[1], 0.25); s.sfx.slash(1.3 - i * 0.05); s.shake(0.2 + i * 0.05); g.post.punch(0.9, 0.2, at, g.camera);
    });
    s.span(T_VOLLEY + 0.15, T_BOOM, () => { if (s.dt > 0 && Math.random() < 0.7) g.fx.sparks(vc().add(V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(1.6)), 3, Math.random() < .5 ? col[1] : col[0], 5); });

    s.at(T_BOOM - 0.05, () => { s.stop(0.14); g.post.impactFrame(0.14, col[1]); s.sfx.riser(0.2, 300, 5000, 'square', 0.1); });
    s.at(T_BOOM, () => {
      // the cage detonates from the inside
      const ctr = th.cage.C.clone();
      th.burstShards(Math.round(900 * (s.full ? 1 : 0.55)));
      fx.polyShell('dodeca', ctr, 9.5, 1.1, { explode: 1.2, spin: 0.8, c: col[0], g: col[1], edge: 0.05 });
      fx.polyShell('ico', ctr, 5.6, 0.9, { explode: 1.0, spin: -1.2, c: col[1], g: 0xffffff, edge: 0.05 });
      s.vfx.shock(ctr, 28, col[0], 0.9); s.vfx.shock(ctr, 18, col[1], 0.7); s.vfx.shock(V(0, 0.12, 0), 34, col[0], 1.2, { ground: true }); s.vfx.shock(V(0, 0.14, 0), 22, 0x1fd0c0, 1.0, { ground: true });
      s.vfx.particles({ at: ctr, n: Math.round(300 * (s.full ? 1 : 0.5)), speed: 20, life: 2.0, colors: [col[1], col[0]], gravity: 5, size: 0.17, drag: 0.5 });
      s.vfx.particles({ at: V(0, 0.2, 0), n: Math.round(220 * (s.full ? 1 : 0.5)), speed: 10, life: 2.4, colors: [0x1fd0c0, col[0]], spread: 'up', gravity: -3, size: 0.2 });
      g.fx.light(ctr, 0xffffff, 60, 0.5, 30); g.fx.light(ctr, col[0], 40, 1.2, 36);
      s.sfx.boom(1.8); s.sfx.thunder(1.4); s.sfx.crack(); s.sfx.chord([0, 4, 7, 12], 330, 2.0, 'triangle', 0.08); s.sfx.bell(660, 2.8);
      s.flash(1); s.shake(1.0); g.post.punch(1.6, 1.0, ctr, g.camera); s.grade(0xd8ffe8, 0.16); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.5);
      s.finish({ kb: 12, up: 9, dir: F.clone() });
      s.slow(0.35, 0.55);
      s.cam({ pos: () => C.clone().addScaledVector(R, 36 - (s.t - T_BOOM) * 4).addScaledVector(F, 12).setY(15 - (s.t - T_BOOM) * 1.2), look: () => C.clone().setY(C.y - 1), fov: 56, blend: 0 });
    });
    s.span(T_BOOM, T_BOOM + 0.7, () => { g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.45); });

    // =================================================================== curtain call
    s.at(T_RET, () => {
      // back on his own mark: normal size, alone, one spotlight
      s.show(c, true, false); c.root.scale.setScalar(st.scale0); st.scaleOn = false; th.throne.visible = false; th.spear.visible = false; th.dagger.visible = false; cross.visible = false;
      c.pos.set(s.start.x, 0, s.start.z); s.face(c, v.pos); s.pose(c, SMILE, true); s.grade(0x9dffd0, 0.1);
      fx.shardBurst(c.pos.clone().setY(1), 16, { speed: 4, size: 0.6, palette: [col[0], col[1]] }); s.vfx.shock(c.pos.clone().setY(0.1), 4.5, col[1], 0.6, { ground: true });
      s.sfx.shimmer(0.9, 1800); s.sfx.bell(880, 2.4);
      s.cam({ pos: () => c.pos.clone().addScaledVector(R, 4.6).addScaledVector(F, 3.4).setY(1.3 + (s.t - T_RET) * 0.07), look: () => s.cpos(1.4), fov: 40, blend: 0 });
    });
    s.at(T_RET + 0.55, () => { s.pose(c, BOW); s.sfx.whoosh(0.3, 800, 0.12); s.say('Cảm ơn quý vị. Hạ màn.'); });
    s.at(T_END - 0.55, () => s.sfx.riser(0.5, 500, 100, 'sine', 0.05));
    s.span(T_END - 0.3, T_END, u => { g.darkA = Math.max(g.darkA, u); });
    s.at(T_END, () => {
      // curtain: restore the arena at full black, then the lights come back
      for (const [o, vis] of st.saved.hidden) o.visible = vis;
      if (st.saved.bg !== null) g.scene.background = st.saved.bg as THREE.Color | null;
      th.root.visible = false; g.world.mood.dim = 0; g.world.mood.amt = 0; g.post.setGrade(0xffffff, 0);
      const fog = g.scene.fog as THREE.Fog | null, f0 = st.saved.fog; if (fog && f0) { fog.color.copy(f0[0]); fog.near = f0[1]; fog.far = f0[2]; }
      c.pos.y = 0; v.root.rotation.x = v.root.rotation.z = 0;
    });
    s.span(T_END, DUR, u => { g.darkA = Math.max(g.darkA, 1 - u); });
    void PAL;
  },
};
