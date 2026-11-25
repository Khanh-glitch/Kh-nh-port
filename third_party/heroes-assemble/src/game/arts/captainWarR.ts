import * as THREE from 'three';
import { P, type ArtScene } from './director';
import { V, lerp, easeOut, easeIn, bezier } from './kit';
import { artSfx } from './sfx';
import { CaptainFX, PAL, rnd } from './captainWarFx';

/**
 * NGŨ MANG TINH THUẪN — remastered timeline (same trigger, same 96 damage budget, same finisher).
 *
 *  windup   gồng người, chân trụ nứt đất, xoay hông kéo khiên
 *  travel   khiên thật bay với trail xoáy 3 sợi + vòng sonic boom nối đuôi
 *  0.00     khiên ghim vào ngực địch — clang, chùm tia lửa, sóng âm
 *  0.12     bật khỏi mục tiêu, lao tới đỉnh sao (Captain lao tới, đạp nứt đất)
 *  0.50–2.5 năm đường ricochet vẽ ngôi sao — mỗi đỉnh nảy bật trên tấm chắn chiến thuật / mặt sàn,
 *           giữa mỗi đường là một cú xuyên qua địch (5 × 7% sát thương như bản cũ)
 *  2.5–3.0  khiên xoáy về tay · 3.0–3.2 dồn lực · 3.2–3.5 bật nhảy · 3.5–3.85 đấm khiên từ trên cao
 *  3.85     vụ nổ động năng + kết liễu (finish kb 11 / up 10, như cũ) · còn lại: dư chấn, thu khiên
 */
const T0 = 0.5, LEG = 0.4, T_RET = 2.5, T_CATCH = 3.0, T_LEAP = 3.2, T_APEX = 3.5, T_HIT = 3.85;
const RADIUS = 4.2, CENTER_Y = 4.3, LIFT = 3.2, APEX_Y = 9.6;
const UP = V(0, 1, 0);

type ModelShield = { tm?: { shield?: THREE.Object3D } };
const modelShield = (p: unknown) => (p as ModelShield).tm?.shield;
const kit = (s: ArtScene) => (s.vars.cwFx ??= new CaptainFX(s.g, s.vfx)) as CaptainFX;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

interface St {
  fx: CaptainFX; C: THREE.Vector3; vtx: THREE.Vector3[]; plant: THREE.Vector3; apex: THREE.Vector3; land: THREE.Vector3;
  jolt: THREE.Vector3; vy0: number; sp: THREE.Vector3; sd: THREE.Vector3; shown: boolean;
}

function setup(s: ArtScene): St {
  const fx = kit(s), O = s.origin;
  const C = O.clone().setY(CENTER_Y);
  const vtx: THREE.Vector3[] = [];
  for (let k = 0; k < 5; k++) {
    const th = Math.PI / 2 + k * (4 * Math.PI / 5);
    vtx.push(C.clone().addScaledVector(s.right, Math.cos(th) * RADIUS).add(V(0, Math.sin(th) * RADIUS * 0.92, 0)).addScaledVector(s.fwd, k % 2 ? 0.9 : -0.9));
  }
  const plant = O.clone().addScaledVector(s.fwd, -8.5).setY(0);
  const apex = O.clone().addScaledVector(s.fwd, -3.4).setY(APEX_Y);
  const land = O.clone().addScaledVector(s.fwd, -0.95).setY(0);
  return { fx, C, vtx, plant, apex, land, jolt: V(), vy0: s.v.pos.y, sp: C.clone(), sd: s.fwd.clone(), shown: false };
}

/** where the prop is, how it is oriented and how hot it burns at script time t */
function shieldState(s: ArtScene, st: St, t: number) {
  const { C, vtx } = st, O = s.origin, c = s.c;
  const hand = () => c.pos.clone().add(V(0, 1.35, 0)).addScaledVector(s.fwd, 0.55);
  const embed = C.clone().addScaledVector(s.fwd, -1.25);
  const r = { pos: embed.clone(), dir: s.fwd.clone(), normal: null as THREE.Vector3 | null, spin: 30, glow: 1, scale: 1.55, visible: true };
  if (t < 0.12) { r.pos.copy(embed); r.dir.copy(s.fwd); r.spin = 40; }
  else if (t < T0) { const u = easeOut((t - 0.12) / (T0 - 0.12)); r.pos.lerpVectors(embed, vtx[0], u); r.dir.copy(vtx[0]).sub(embed).normalize(); }
  else if (t < T_RET) { const k = Math.min(4, Math.floor((t - T0) / LEG)), u = (t - T0 - k * LEG) / LEG, a = vtx[k], b = vtx[(k + 1) % 5]; r.pos.lerpVectors(a, b, u); r.dir.copy(b).sub(a).normalize(); r.spin = 34; }
  else if (t < T_CATCH) {
    const u = (t - T_RET) / (T_CATCH - T_RET), e = u * u * (3 - 2 * u), end = hand(), mid = vtx[0].clone().lerp(end, 0.5).add(V(0, 2.6, 0)).addScaledVector(s.right, 2.4);
    bezier(vtx[0], mid, end, e, r.pos); r.dir.copy(end).sub(vtx[0]).normalize(); r.spin = 38; r.scale = lerp(1.55, 1.25, e);
  } else if (t < T_LEAP) { r.pos.copy(hand()); r.dir.copy(s.fwd); r.spin = 8; r.scale = 1.25 + Math.sin((t - T_CATCH) * 40) * 0.06; }
  else if (t < T_APEX) { r.pos.copy(c.pos).add(V(0, 2.1, 0)).addScaledVector(s.fwd, 0.4); r.normal = UP.clone().addScaledVector(s.fwd, 0.35); r.spin = 12; r.scale = 1.35; }
  else if (t < T_HIT) { r.pos.copy(c.pos).add(V(0, 0.1, 0)).addScaledVector(s.fwd, 0.7); r.normal = V(0, -1, 0).addScaledVector(s.fwd, 0.28); r.spin = 46; r.scale = 1.7; r.dir.set(0, -1, 0); }
  else if (t < 5.3) {
    const age = t - T_HIT; r.pos.copy(O).add(V(0, 0.62, 0)).addScaledVector(s.fwd, -0.3); r.normal = UP.clone().addScaledVector(s.fwd, -0.55);
    r.spin = 46 * Math.exp(-age * 2.4); r.glow = age < 0.9 ? 1 : age < 1.2 ? 0.5 : 0; r.scale = 1.7;
  } else if (t < 5.65) {
    const u = easeIn((t - 5.3) / 0.35), from = O.clone().add(V(0, 0.62, 0)), to = hand(); r.pos.lerpVectors(from, to, u); r.dir.copy(to).sub(from).normalize(); r.spin = 40; r.scale = lerp(1.7, 1.2, u);
  } else r.visible = false;
  return r;
}

export const captainWarR = {
  // ------------------------------------------------------------------ windup (every frame, k ∈ [0, .3])
  startup(s: ArtScene, k: number) {
    const c = s.c, fx = kit(s), dir = s.v.pos.clone().sub(c.pos).setY(0).normalize();
    s.pose(c, P.throwBack); s.face(c, s.v.pos);
    if (!s.vars.wu) {
      s.vars.wu = 1;
      const g = s.g, foot = c.pos.clone().setY(0);
      g.fx.crack(foot, 2.6, PAL.emerald); g.world.deform(foot.x, foot.z, 1.6, 0.45, 2, 'dent');
      g.fx.dustPuff(foot, 12, 0xcfc2a8, 1.3); fx.sonicRing(foot.clone().setY(0.1), UP, 4.8, 0.45, PAL.white);
      fx.sparks(foot.clone().setY(0.2), UP, 22, 9, 1.0, { life: 0.6 });
      artSfx.crack(); artSfx.riser(0.5, 140, 1000, 'square', 0.07); g.shake(0.25);
    }
    if (Math.random() < 0.5) fx.windArc(c.pos.clone().setY(c.pos.y + 1.15), dir, 1.2 + k * 4.5, rnd(0, 6.28), 2.6, 0.24, Math.random() < 0.5 ? PAL.emerald : PAL.blue, PAL.white, { roll: rnd(0, 6) });
  },

  // ------------------------------------------------------------------ flight to the target
  travel(s: ArtScene, tp: () => THREE.Vector3, tv: () => THREE.Vector3) {
    const fx = kit(s), c = s.c, g = s.g;
    const ms = modelShield(c);
    if (ms) { const was = ms.visible; s.onExit(() => { ms.visible = was; }); ms.visible = false; }
    const root = new THREE.Group();
    const sh = fx.shield(1.15); root.add(sh.body);
    const tr = fx.trail(root);
    const p0 = tp().clone(), d0 = tv().clone();
    fx.sonicRing(p0, d0, 4.6, 0.42, PAL.white); fx.sonicRing(p0.clone().addScaledVector(d0, 1), d0, 3.2, 0.34, PAL.emerald, 0.05);
    fx.cone(p0, d0, 6.5, 2.3, 0.38); fx.sparks(p0, d0, 20, 13, 0.5);
    g.fx.dustPuff(c.pos.clone().setY(0.1), 10, 0xcfc2a8, 1.2); artSfx.sonic(0.9);
    const prev = p0.clone(); let spd = 0, ring = 0;
    fx.vfx.attach(root, 4, (_k, dt) => {
      const p = tp(), d = tv();
      if (dt > 0) { spd = lerp(spd, p.distanceTo(prev) / dt, 0.35); prev.copy(p); tr.push(p); ring += dt; if (ring > 0.17 && spd > 12) { ring = 0; fx.sonicRing(p, d, 2.1, 0.26, PAL.white); } }
      sh.place(p, d, 30, dt, 1, 1.15);
      tr.update(g.fx.timeU.value, 0.95 * clamp01(spd / 24), 1);
    });
    return root;
  },

  // ------------------------------------------------------------------ the cinematic
  script(s: ArtScene) {
    const { c, v, g } = s, col = s.col;
    let S = (s.vars.cw as St | undefined) ?? null;
    const chest = () => v.pos.clone().setY(v.pos.y + 1.1);
    // ----------------------------------------------------------- 0.00 · the shield pins the target
    s.at(0, () => {
      S = setup(s); s.vars.cw = S;
      const fxk = S.fx, ms = modelShield(c); if (ms) ms.visible = false;
      s.face(c, s.origin); s.face(v, c.pos);
      // the prop (+ its helix trail) lives for the whole take; its pose is a pure function of script time
      const root = new THREE.Group(), sh = fxk.shield(1.55); root.add(sh.body);
      const tr = fxk.trail(root);
      const prev = S.C.clone().addScaledVector(s.fwd, -1.25); let spd = 0, ring = 0; const sc = S;
      fxk.vfx.attach(root, 6.2, (_k, dt) => {
        const q = shieldState(s, sc, s.t); sh.body.visible = q.visible;
        if (dt > 0) { spd = lerp(spd, q.pos.distanceTo(prev) / dt, 0.4); sc.sd.lerp(q.dir, 0.3).normalize(); prev.copy(q.pos); sc.sp.copy(q.pos); tr.push(q.pos); ring += dt; if (ring > 0.2 && spd > 26 && s.t > T0) { ring = 0; fxk.sonicRing(q.pos, q.dir, 2.4, 0.26, PAL.white); } }
        if (q.normal) sh.placeN(q.pos, q.normal, q.spin, dt, q.glow, q.scale); else sh.place(q.pos, q.dir, q.spin, dt, q.glow, q.scale);
        tr.update(g.fx.timeU.value, q.scale * 0.62 * clamp01(spd / 22), 1);
      });
      // pentagram light chords, drawn by the shield and held until the shield is recalled
      S.vtx.forEach((a, k) => {
        const b = fxk.bar(a, S!.vtx[(k + 1) % 5]);
        fxk.vfx.attach(b.obj, 3.4, () => { const p = clamp01((s.t - (T0 + LEG * k)) / LEG), op = s.t < T_RET + 0.05 ? 1 : clamp01(1 - (s.t - T_RET - 0.05) / 0.45); b.set(p, op); });
      });
      // impact on the chest
      const at = S.C.clone().addScaledVector(s.fwd, -0.7);
      fxk.sparks(at, s.fwd.clone().negate().add(V(0, 0.2, 0)), 46, 20, 1.0, { size: 0.1 });
      fxk.sparks(at, null, 18, 12, 1, { cold: true });
      fxk.sonicRing(at, s.fwd, 3.8, 0.4, PAL.white); fxk.sonicRing(at, s.fwd, 2.4, 0.3, PAL.emerald, 0.04);
      fxk.dome(at, 3.4, 0.4, PAL.emerald, PAL.white);
      fxk.cone(at, s.fwd, 4.2, 2.0, 0.3);
      s.vfx.glyph(at.clone().addScaledVector(s.fwd, -0.2), 2.4, PAL.emerald, 'hex', 0.5, { vertical: true, face: s.fwd.clone().negate() });
      artSfx.clang(1250, 1.25); artSfx.sonic(1); artSfx.hit(1.2);
      s.cam({ pos: () => v.pos.clone().setY(v.pos.y + 1.0).addScaledVector(s.fwd, -3.7).addScaledVector(s.right, 2.4), look: () => chest(), fov: 40, blend: 0 });
      s.vfx.glyph(s.origin.clone().setY(0.08), 7.4, PAL.emerald, 'star', 3.4);
    });
    if (!S) return;
    const Sx = S, { C, vtx, plant, apex, land } = Sx;
    const hpMark = () => s.origin.clone().setY(.25);

    // ----------------------------------------------------------- shot list (all cuts are hard or fast blends)
    s.at(0.25, () => s.wide(() => C, 13, 2.4, 0.7, 56, 0.1));
    s.at(0.95, () => s.cam({
      pos: () => Sx.sp.clone().addScaledVector(Sx.sd, -8.6).add(V(0, 1.6, 0)).addScaledVector(s.right, 1.2),
      look: () => Sx.sp.clone().addScaledVector(Sx.sd, 3.5).lerp(C, 0.25), fov: 62, blend: 0.13,
    }));
    // Reveal the actual star, not just the shield trail. The returning shield
    // takes us out of the overhead and back to the Captain on the same side.
    s.at(1.55, () => s.orbit(() => C, 11.5, 1.2, 0.7, 0.95, 54, 0.1));

    // ----------------------------------------------------------- target: lifted, jolted per strike, dropped for the finale
    s.span(0, T_HIT, u => {
      void u; const t = s.t; let y = v.pos.y;
      if (t < 0.35) y = lerp(Sx.vy0, LIFT, easeOut(t / 0.35));
      else if (t < T_APEX) y = LIFT + Math.sin(t * 7) * 0.1;
      else y = LIFT * (1 - easeIn((t - T_APEX) / (T_HIT - T_APEX)));
      Sx.jolt.multiplyScalar(Math.exp(-s.dt * 9));
      v.pos.set(s.origin.x + Sx.jolt.x, y + Sx.jolt.y, s.origin.z + Sx.jolt.z);
      s.pose(v, P.hurt);
    });

    // ----------------------------------------------------------- Captain dashes in, plants, conducts the ricochets
    s.span(0.12, 0.45, u => { const e = easeOut(u); s.place(c, Sx.plant.clone().lerp(s.start, 1 - e).setY(0)); s.face(c, s.origin); s.pose(c, P.lean); });
    s.every(0.12, 0.45, 0.045, () => s.afterimage(c, PAL.emerald, 0.3));
    s.at(0.12, () => {
      const d = plant.clone().sub(s.start).setY(0).normalize(), p = c.pos.clone().setY(1.3);
      Sx.fx.sonicRing(p, d, 4.6, 0.4, PAL.white); Sx.fx.cone(p, d, 8, 2.6, 0.4); g.fx.pressureLines(p, d, 14, PAL.white, 1.6); artSfx.whoosh(0.35, 2600, 0.4);
    });
    s.at(0.45, () => {
      s.pose(c, P.land); const f = plant.clone();
      g.fx.crack(f, 3.4, PAL.emerald); g.world.deform(f.x, f.z, 2.2, 0.55, 2.4, 'dent'); g.fx.dustPuff(f, 16, 0xcfc2a8, 1.8);
      Sx.fx.sonicRing(f.clone().setY(0.1), UP, 6, 0.5, PAL.white); Sx.fx.sonicRing(f.clone().setY(0.1), UP, 4, 0.4, PAL.emerald, 0.06);
      s.vfx.shards(f.clone().setY(0.2), 12, 0x6b5a48, 6, 1.3, { kind: 'box', size: 0.5, up: 3.5 });
      Sx.fx.sparks(f.clone().setY(0.2), UP, 26, 11, 1.1, { life: 0.7 });
      artSfx.crack(); artSfx.hit(1); s.shake(0.45);
    });
    s.every(0.5, T_RET, 0.07, () => g.fx.aura(c.pos, PAL.emerald, 2, 2.4));
    s.every(0.5, T_RET, 0.2, () => { c.pos.y = 0; s.vfx.particles({ at: c.pos.clone().setY(0.15), n: 14, spread: 'up', speed: 6, gravity: 8, life: 0.7, size: 0.13, colors: [PAL.white, PAL.emerald], shape: 0 }); });

    // ----------------------------------------------------------- vertices (bounce) + passes (damage ticks)
    for (let k = 0; k <= 5; k++) {
      s.at(T0 + LEG * k, () => {
        const p = vtx[k % 5], prevV = k === 0 ? C.clone().addScaledVector(s.fwd, -1.25) : vtx[(k + 4) % 5], next = vtx[(k + 1) % 5];
        const n = C.clone().sub(p).normalize(), din = p.clone().sub(prevV).normalize(), dout = next.clone().sub(p).normalize();
        const plane = din.clone().cross(dout); if (plane.lengthSq() < 1e-4) plane.copy(s.fwd);
        Sx.fx.sparks(p, n, 36, 17, 0.95); Sx.fx.sparks(p, n, 10, 10, 1.2, { size: 0.15, life: 1 }); Sx.fx.sparks(p, null, 8, 8, 1, { cold: true });
        Sx.fx.sonicRing(p, din, 3.0, 0.32, PAL.white); Sx.fx.windArc(p, plane, 2.7, rnd(0, 6), 3.6, 0.32, PAL.emerald, PAL.white, { width: 0.1 });
        Sx.fx.windArc(p, plane, 2.0, rnd(0, 6), 2.8, 0.28, PAL.gold, PAL.white, { width: 0.08, delay: 0.03 });
        s.vfx.glyph(p.clone(), 1.9, k % 2 ? PAL.gold : PAL.emerald, 'hex', 0.45, { vertical: true, face: g.camera.position.clone().sub(p) });
        if (p.y < 2.3) { const fl = V(p.x, 0, p.z); g.fx.crack(fl, 1.9, PAL.emerald); g.world.deform(p.x, p.z, 1.3, 0.35, 1.8, 'dent'); g.fx.dustPuff(fl, 8, 0xcfc2a8, 1); }
        artSfx.clang(1050 + k * 150, 1); s.stop(0.03); s.shake(0.25);
        if (k < 5) { s.pose(c, P.throwBack); }
      });
      if (k < 5) {
        s.at(T0 + LEG * k + 0.07, () => s.pose(c, P.throwFwd));
        s.at(T0 + LEG * k + LEG / 2, () => {
          const a = vtx[k], b = vtx[(k + 1) % 5], d = b.clone().sub(a).normalize(), mid = a.clone().lerp(b, 0.5);
          s.hit(0.07, { sfx: 'heavy', power: 0.7, at: mid });
          Sx.jolt.copy(C).sub(mid).setY(0.1).normalize().multiplyScalar(0.7);
          const hp = chest();
          Sx.fx.sparks(hp, d, 28, 16, 0.55); Sx.fx.sparks(hp, d.clone().negate(), 12, 10, 0.6, { cold: true });
          Sx.fx.cone(mid, d, 5.4, 1.9, 0.3); Sx.fx.sonicRing(mid, d, 3.4, 0.34, PAL.white);
          Sx.fx.windArc(mid, d, 1.9, rnd(0, 6), 3.4, 0.26, PAL.white, PAL.emerald, { width: 0.1, roll: rnd(0, 6) });
          artSfx.hit(0.9); artSfx.slash(1.4); s.stop(0.035); g.post.punch(0.35, 0.18, hp, g.camera);
        });
      }
    }

    // ----------------------------------------------------------- star complete → shield returns, Captain loads the shield
    s.at(T_RET, () => {
      Sx.fx.dome(C, 7.5, 0.5, PAL.gold, PAL.white); Sx.fx.sonicRing(C, s.fwd, 9, 0.5, PAL.gold); Sx.fx.sonicRing(C, s.fwd, 6, 0.4, PAL.white, 0.06);
      artSfx.sonic(1); artSfx.bell(660, 1.4); s.flash(0.4);
      s.cam({ pos: () => c.pos.clone().setY(1.5).addScaledVector(s.fwd, 4.3).addScaledVector(s.right, 2.6), look: () => c.pos.clone().setY(1.7), fov: 44, blend: 0.05 });
    });
    s.span(T_RET, T_CATCH, () => { c.pos.y = 0; s.face(c, s.origin); s.pose(c, P.guard); });
    s.at(T_CATCH, () => {
      const h = c.pos.clone().add(V(0, 1.35, 0)).addScaledVector(s.fwd, 0.55);
      Sx.fx.sparks(h, s.fwd, 30, 12, 1.2); Sx.fx.sonicRing(h, s.fwd, 4.4, 0.4, PAL.white); Sx.fx.windArc(h, s.right, 2.6, 0, 5, 0.3, PAL.gold, PAL.white);
      artSfx.clang(900, 1.3); artSfx.riser(0.7, 120, 1200, 'square', 0.1); s.pose(c, P.land); s.shake(0.4);
    });
    s.every(T_CATCH, T_LEAP, 0.04, () => { g.fx.chargeIn(c.pos.clone().setY(1.2), PAL.gold, 3, 3.4); });
    s.at(T_CATCH + 0.02, () => s.vfx.particles({ at: c.pos.clone().setY(1.5), n: 90, spread: 'implode', radius: 3.4, life: 0.5, size: 0.17, colors: [PAL.gold, PAL.white], shape: 0 }));

    // ----------------------------------------------------------- leap
    s.at(T_LEAP, () => {
      const f = plant.clone();
      g.fx.crack(f, 3.8, PAL.gold); g.world.deform(f.x, f.z, 2.6, 0.6, 2.6, 'dent'); g.fx.dustPuff(f, 18, 0xcfc2a8, 2);
      Sx.fx.sonicRing(f.clone().setY(0.1), UP, 7, 0.5, PAL.white); Sx.fx.dome(f.clone().setY(0.4), 4.2, 0.4, PAL.gold, PAL.white);
      s.vfx.shards(f.clone().setY(0.2), 14, 0x6b5a48, 7, 1.3, { kind: 'box', size: 0.55, up: 5 }); Sx.fx.sparks(f.clone().setY(0.3), UP, 30, 14, 0.9);
      artSfx.boom(0.7); artSfx.crack(); s.shake(0.55);
      s.cam({ pos: () => c.pos.clone().setY(0.7).addScaledVector(s.fwd, 5.2).addScaledVector(s.right, 2.4), look: () => c.pos.clone().setY(c.pos.y + 1.6), fov: 52, blend: 0.05 });
    });
    s.span(T_LEAP, T_APEX, u => { const e = easeOut(u); c.pos.copy(plant).lerp(apex, e); c.pos.y = APEX_Y * Math.sin(u * Math.PI / 2); s.face(c, s.origin); s.pose(c, u < 0.6 ? P.air : P.airSpread); });
    s.every(T_LEAP, T_APEX, 0.05, () => s.afterimage(c, PAL.gold, 0.25));

    // ----------------------------------------------------------- dive: shield punch from above
    s.at(T_APEX, () => {
      Sx.fx.sonicRing(c.pos.clone(), s.fwd, 5, 0.3, PAL.white); artSfx.riser(0.35, 300, 2600, 'square', 0.12); artSfx.whoosh(0.35, 3200, 0.45);
      s.cam({ pos: () => c.pos.clone().add(V(0, 3.4, 0)).addScaledVector(s.fwd, -5.2).addScaledVector(s.right, 2.6), look: () => V(s.origin.x, 0.6, s.origin.z).lerp(c.pos, 0.18), fov: 64, blend: 0.05 });
    });
    s.span(T_APEX, T_HIT, u => { const e = easeIn(u); c.pos.copy(apex).lerp(land, e); c.pos.y = lerp(APEX_Y, 0, e); s.face(c, s.origin); s.pose(c, P.dive); });
    for (const dt of [0.02, 0.13, 0.24]) s.at(T_APEX + dt, () => { const p = c.pos.clone().add(V(0, -0.3, 0)); Sx.fx.cone(p, p.clone().sub(s.origin).multiplyScalar(-1).normalize(), 6.5, 2.3, 0.3, PAL.white, PAL.gold); Sx.fx.sonicRing(p, V(0, -1, 0), 3.4, 0.3, PAL.white); });
    s.every(T_APEX, T_HIT, 0.03, () => g.fx.pressureLines(c.pos.clone(), V(0, -1, 0), 8, PAL.white, 2));

    // ----------------------------------------------------------- 3.85 · kinetic detonation
    s.at(T_HIT, () => {
      const O = s.origin.clone().setY(0), hp = O.clone().setY(0.8);
      s.pose(c, P.land); c.pos.copy(land);
      s.stop(0.14); s.slow(0.32, 0.55); s.flash(0.85); s.shake(1.0);
      g.post.impactFrame(0.1, 0xffffff); g.post.punch(1.0, 0.65, hp, g.camera); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.12);
      const fxk = Sx.fx;
      fxk.dome(hp, 12.5, 0.8, PAL.emerald, PAL.white); fxk.dome(hp.clone().setY(0.5), 7.6, 0.55, PAL.gold, PAL.white, 0.05);
      fxk.sonicRing(O.clone().setY(0.35), UP, 18, 0.85, PAL.white); fxk.sonicRing(O.clone().setY(0.35), UP, 13.5, 0.72, PAL.emerald, 0.07); fxk.sonicRing(O.clone().setY(0.35), UP, 9.5, 0.6, PAL.gold, 0.14);
      fxk.sonicRing(O.clone().setY(1.4), s.fwd, 9.5, 0.5, PAL.white); fxk.sonicRing(O.clone().setY(1.4), s.right, 7, 0.45, PAL.emerald, 0.05);
      fxk.cone(O.clone().setY(0.1), V(0, -1, 0), 10, 4.4, 0.65, PAL.white, PAL.emerald); fxk.cone(O.clone().setY(0.1), V(0, -1, 0), 6.5, 2.6, 0.5, PAL.white, PAL.gold, 0.06);
      fxk.rays(O, 5, 17, 1.0, PAL.emerald, PAL.white, -Math.PI / 2); fxk.rays(O, 5, 11, 0.8, PAL.gold, PAL.white, -Math.PI / 2 + Math.PI / 5, 0.04);
      fxk.sparks(hp, null, 96, 25, 1, { size: 0.12, life: 1.2 }); fxk.sparks(hp, UP, 44, 21, 0.7, { size: 0.13, life: 1.2 }); fxk.sparks(hp, null, 40, 18, 1, { cold: true, life: 1 });
      s.vfx.crater(O, 5.6, 0x123a2e); g.world.deform(O.x, O.z, 4.2, 1.3, 3.2, 'dent'); g.world.deform(O.x, O.z, 8, 0.5, 2, 'ring');
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; g.fx.crack(O.clone().add(V(Math.cos(a) * 3.4, 0, Math.sin(a) * 3.4)), 3.4, PAL.emerald); g.world.tint(O.x + Math.cos(a) * 5, O.z + Math.sin(a) * 5, 1.8, 0x22e0a6, 0.8, 0.03); }
      s.vfx.shards(O.clone().setY(0.4), 28, 0x6b5a48, 10, 1.9, { kind: 'box', size: 1.1, up: 7 }); s.vfx.shards(O.clone().setY(0.4), 16, PAL.emerald, 11, 1.7, { kind: 'crystal', emissive: 0.7, size: 0.6, up: 8 });
      g.fx.landing(O, 1); g.fx.dustPuff(O, 26, 0xd8c8a8, 3.2); g.world.blast(O, 13, 11);
      artSfx.boom(1.4); artSfx.sonic(1.3); artSfx.clang(680, 1.5); artSfx.bell(330, 1.8); artSfx.crack();
      s.finish({ kb: 11, up: 10 });
      s.low(() => V(s.origin.x, 0.8, s.origin.z), 9, Math.PI * 0.42, 50, 0);
    });
    s.at(3.95, () => {
      const O = s.origin;
      s.vfx.particles({ at: O.clone().setY(0.8), n: 90, spread: 'cone', dir: UP, cone: 0.95, speed: 15, gravity: 20, life: 1.5, size: 0.16, colors: [PAL.gold, PAL.emerald], shape: 0 });
      s.vfx.shards(O.clone().setY(0.6), 14, 0x6b5a48, 8, 1.8, { kind: 'box', size: 0.8, up: 9 });
    });
    s.at(4.15, () => { Sx.fx.sonicRing(s.origin.clone().setY(0.3), UP, 22, 0.9, PAL.emerald); artSfx.rumble(1.2, 0.3); });
    s.at(4.35, () => s.wide(() => s.origin.clone().setY(1), 15.5, 5.5, 2.2, 56, 0.55));
    s.at(4.5, () => s.pose(c, P.guard));
    s.at(5.0, () => s.pose(c, P.stand));
    s.at(5.3, () => { const O = s.origin; Sx.fx.sparks(O.clone().setY(0.7), UP, 24, 12, 1.1); Sx.fx.sonicRing(O.clone().setY(0.6), UP, 5, 0.4, PAL.white); artSfx.whoosh(0.35, 2600, 0.35); });
    s.at(5.65, () => {
      const ms = modelShield(c); if (ms) ms.visible = true;
      const h = c.pos.clone().add(V(0, 1.35, 0)).addScaledVector(s.fwd, 0.55);
      Sx.fx.sparks(h, null, 18, 8, 1); Sx.fx.sonicRing(h, s.fwd, 3.2, 0.3, PAL.white); artSfx.clang(1300, 0.8);
    });
    void col;
  },
};
