import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, ease, easeOut, lift } from './kit';
import { LightKit, LK } from './lightKit';
import { quangtocAudio as audio, quangtocArtSfx, kizaruReference } from '../kizaruAudioLab';

/**
 * BORSOLINO — BÁT XÍCH QUANG ẤN (Yasakani no Magatama). Rebuilt VFX direction.
 *
 *  0.00  Ung dung      arms crossed, lazy half-smile · one foot lifts, taps the floor (octagram sigil wakes)
 *  0.45  Phân rã       the body peels into photons bottom-up; each limb becomes a laser thread to the sky
 *  0.95  Quang tốc     a razor column fires skyward in 40 ms · ground blast · whip-tilt camera
 *  1.28  Tái tạo       photons converge, Borsolino re-forms in the sky, arms still crossed
 *  1.35  Trận đồ gương 16 prism mirrors unfold in two rings under a spinning sky-sigil, prism fans refract
 *  2.15  Mưa laser     8 volleys (one per mirror) scribe an {8/3} octagram into the floor, cadence accelerating;
 *                      every beam ends in an eight-point flare, dome, heat ring, photon sparks and a tremor
 *  3.55  Khép tay      16 beams converge on the foe: eight-point star at the focus
 *  4.00  Quang Tốc Cước the body becomes a bolt, a lance of light and a flying kick land together — 4 nested domes,
 *                      thermo-optical shock rings, pillar, crater · then eight domes detonate around the octagram
 *  Camera: low hero close-up → whip up → ground-level fisheye of the mirror array → high orbit over the carpet of
 *  lasers → low tight converge → impact → crane pull-back, then the director hands control back to 3v3 gameplay.
 */
const HUB_Y = 21;
const VOL_T = [2.15, 2.40, 2.62, 2.82, 3.0, 3.16, 3.30, 3.42];
const VOL_D = [0.26, 0.22, 0.19, 0.16, 0.14, 0.12, 0.11, 0.10];
const T_BOLT = 4.0, T_HIT = 4.08;

interface Limb { m: THREE.Mesh; rel: number; vis: boolean; box: THREE.Box3 }
interface Ctx {
  kit: LightKit; O: THREE.Vector3; hub: THREE.Vector3; yaw: number; vert: THREE.Vector3[];
  outer: THREE.Vector3[]; inner: THREE.Vector3[]; limbs: Limb[]; plan: { t: number; i: number; to: THREE.Vector3 }[]; planI: number; pump: number;
}

function kitOf(s: ArtScene): LightKit {
  let kit = s.vars.qtKit as LightKit | undefined;
  if (kit) return kit;
  kit = new LightKit(s.g); s.vars.qtKit = kit;
  s.vfx.attach(kit.root, s.def.dur + 4, (_remaining, dt) => kit!.step(dt));
  kit.mirrorTick();
  // compile the batched shaders now, during the wind-up, so the first beam never hitches
  try { const r = (s.g as unknown as { renderer?: THREE.WebGLRenderer }).renderer; if (kit.ready && r) r.compile(s.g.scene, s.g.camera); } catch { /* optional */ }
  return kit;
}

function ctxOf(s: ArtScene): Ctx {
  const have = s.vars.qtCtx as Ctx | undefined; if (have) return have;
  const kit = kitOf(s), O = s.origin.clone(), yaw = Math.atan2(s.fwd.x, s.fwd.z);
  const ring = (r: number, a: number, y = 0) => V(O.x + Math.sin(yaw + a) * r, y, O.z + Math.cos(yaw + a) * r);
  const k8 = (i: number) => (i * Math.PI) / 4;
  const vert = Array.from({ length: 8 }, (_, i) => ring(8, k8(i), 0.1));
  const outer = Array.from({ length: 8 }, (_, i) => ring(13, k8(i) + Math.PI / 8, 16.5 + (i % 2) * 2.2));
  const inner = Array.from({ length: 8 }, (_, i) => ring(6, k8(i), 11.5 + (i % 2) * 1.2));
  const c: Ctx = { kit, O, hub: V(O.x, HUB_Y, O.z), yaw, vert, outer, inner, limbs: [], plan: [], planI: 0, pump: 0 };
  // laser-rain schedule: volley i sweeps vert(i) → vert(i+3); strikes land exactly on the scribed head
  for (let i = 0; i < 8; i++) {
    const A = vert[i], B = vert[(i + 3) % 8];
    for (let j = 0; j < 6; j++) {
      const x = (j + 0.5) / 6, f = 1 - (1 - x) * (1 - x);
      c.plan.push({ t: VOL_T[i] + VOL_D[i] * x, i, to: A.clone().lerp(B, f).setY(0) });
    }
  }
  c.plan.sort((a, b) => a.t - b.t);
  s.vars.qtCtx = c;
  const cc = s.c as unknown as { lightBody?: number; applyLightBody?: (k: number, f?: boolean) => void };
  s.onExit(() => {
    for (const l of c.limbs) l.m.visible = l.vis;
    cc.lightBody = 0; cc.applyLightBody?.(0, true);
  });
  return c;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const inBox = (b: THREE.Box3) => V(rnd(b.min.x, b.max.x), rnd(b.min.y, b.max.y), rnd(b.min.z, b.max.z));

const quangtoc: ArtDef = {
  id: 'quangtoc', name: 'BÁT XÍCH QUANG ẤN', vi: 'Yasakani no Magatama — mưa laser bát giác', style: 'speed',
  trigger: { kind: 'rush', range: 30, speed: 62 }, dmg: 98, dur: 5.8, col: [0xffd94a, 0xffffff, 0x2a2000],
  motif: { notes: [0, 12, 24, 19], base: 784, type: 'sine' },
  startup(s) { kitOf(s); },
  script(s) {
    const { c, col } = s;
    const sfx = quangtocArtSfx(s.sfx);
    if (!s.vars.kizaruAudioCleanup) { s.vars.kizaruAudioCleanup = true; s.onExit(() => kizaruReference.stopGroup(s)); }
    const X = ctxOf(s), { kit, O, hub } = X;
    const t = s.t;
    // Audio-only event crossings: unchanged authored camera, poses and damage.
    const cue = (phase: number, gain = .6, duration?: number, group?: string) => kizaruReference.cue(s, `art_r:${phase}`, { gain, duration, group });
    s.at(0, () => { kizaruReference.speak(s); cue(0, .45, .45, 'charge'); });
    s.at(2.1, () => kizaruReference.stopVoice(s));
    s.at(.95, () => { kizaruReference.stopGroup(s, 'charge'); cue(1, .5); kizaruReference.cue(s, 'locomotion:2', { duration: .31, gain: .3 }); });
    s.at(1.26, () => cue(2, .45));
    // Sustained bed is stopped by game-time phase exit, never a wall-clock cutoff.
    // 91523 runs once (loops only if hitstop makes the phase outlast the source).
    s.at(2.15, () => kizaruReference.cue(s, 'art_r:3', { gain: .58, group: 'barrage', loop: true }));
    s.at(.2, () => kizaruReference.cue(s, 'lux_snap:0', { gain: .28, duration: .16 }));
    s.at(.42, () => kizaruReference.cue(s, 'lux_jab:1', { gain: .32, duration: .18 }));
    s.every(.45, .93, .12, () => kizaruReference.cue(s, 'lux_clones:3', { gain: .12, duration: .1, group: 'peel' }));
    s.every(1.35, 2.1, .18, i => kizaruReference.cue(s, 'art_r:2', {
      gain: [.18, .23, .2, .29][i % 4], duration: [.24, .32, .27][i % 3],
      layers: i % 3 === 2 ? [0, 1] : [i % 2], group: `mirror-${i % 3}`, pan: i % 2 ? .25 : -.25, stagger: .014,
    }));
    s.at(3.55, () => { kizaruReference.stopGroup(s, 'barrage'); for (let i = 0; i < 3; i++) { kizaruReference.stopGroup(s, `volley-${i}`); kizaruReference.stopGroup(s, `contact-${i}`); } kizaruReference.stopGroup(s, 'contact-edge'); kizaruReference.stopGroup(s, 'contact-body'); cue(4, .58, .22, 'charge'); });
    s.at(3.77, () => cue(5, .7, .23, 'charge'));
    s.at(T_BOLT, () => { kizaruReference.stopGroup(s, 'charge'); cue(6, .75); });
    s.at(T_HIT, () => {
      cue(7, .83); // explosive body
      kizaruReference.cue(s, 'lux_flash:2', { gain: .54, duration: .26 }); // approved dry contact
      kizaruReference.cue(s, 'lux_blade:2', { gain: .27, duration: .38, pan: .16 }); // bright edge
    });
    s.at(4.22, () => cue(8, .32));
    s.at(4.3, () => cue(9, .22));

    const body = c as unknown as { lightBody?: number; applyLightBody?: (k: number, f?: boolean) => void };
    const chest = () => s.vpos(1.1);
    const aim = (a: number, r: number, y: number) => V(O.x + Math.sin(X.yaw + a) * r, y, O.z + Math.cos(X.yaw + a) * r);
    const glow = (k: number) => { body.lightBody = k; body.applyLightBody?.(k, true); };

    // ------------------------------------------------------------------ 0.00  UNG DUNG (the lazy opening)
    s.at(0, () => {
      s.grade(0xffd27a, 0.22); s.pose(c, P.cross); s.face(c, O);
      s.cam({ pos: () => c.pos.clone().add(V(Math.sin(X.yaw + 1.3) * 4.3, 0.7, Math.cos(X.yaw + 1.3) * 4.3)).setY(c.pos.y + 0.9), look: () => c.pos.clone().setY(c.pos.y + 1.45), fov: 38, blend: 0.1 });
      audio.lightCharge(0.9); kit.ring(c.pos, 3.2, 0.7); s.vfx.glyph(c.pos.clone().setY(0.08), 5, col[0], 'star', 4.4, { spin: 0.5 });
    });
    s.at(0.2, () => { s.pose(c, P.kickR); kit.star(c.pos.clone().setY(c.pos.y + 0.15), 1.6, 0.3, { kind: 1 }); });
    s.at(0.42, () => {
      s.pose(c, P.cross); kit.ring(c.pos, 5, 0.6); kit.star(c.pos.clone().setY(0.2), 2.4, 0.3);
      s.g.shake(0.2); audio.photon(); s.g.fx.light(c.pos.clone().setY(0.5), LK.gold, 14, 0.25, 8);
    });
    s.span(0.1, 0.6, () => glow(Math.min(0.6, (t - 0.1) * 1.2)));
    s.span(0.1, 1.2, () => lift(s, 1.3, Math.min(1, s.dt * 4)));

    // ------------------------------------------------------------------ 0.45  PHÂN RÃ — bottom-up photon peel
    s.at(0.45, () => {
      c.root.updateMatrixWorld(true);
      c.root.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
        const box = new THREE.Box3().setFromObject(m); if (!isFinite(box.min.x)) return;
        X.limbs.push({ m, box, rel: (box.min.y + box.max.y) / 2 - c.pos.y, vis: m.visible });
      });
      X.limbs.sort((a, b) => a.rel - b.rel);
      kit.star(c.pos.clone().setY(c.pos.y + 1.45), 3.2, 0.45, { kind: 2 });   // monocle glint
      kit.prism(c.pos.clone().setY(c.pos.y + 1.5), V(Math.sin(X.yaw), 0.2, Math.cos(X.yaw)), 5, 6, 0.4);
      s.vars.peel = 0;
    });
    s.span(0.45, 0.93, u => {
      const H = 2.2, thr = u * H * 1.05;
      for (const l of X.limbs) {
        if (!l.m.visible || l.rel > thr) continue;
        l.m.visible = false;
        for (let i = 0; i < 7; i++) kit.photon(inBox(l.box), hub.clone().add(V(rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(-0.5, 0.5))), rnd(0.55, 0.9), 0.1, i % 3 === 0);
        s.vars.peel = (s.vars.peel as number) + 1;
        if ((s.vars.peel as number) % 3 === 0) kit.beam(inBox(l.box), hub.clone().add(V(rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4))), { w: 0.05, life: 0.3, grow: 0.07, kind: 3 });
        if ((s.vars.peel as number) % 4 === 0) kit.star(inBox(l.box), 1.1, 0.2, { kind: 1 });
      }
      glow(0.8);
    });
    s.every(0.45, 0.93, 0.06, () => audio.photon());

    // ------------------------------------------------------------------ 0.95  QUANG TỐC — the razor column
    s.at(0.95, () => {
      for (const l of X.limbs) l.m.visible = false;
      const foot = c.pos.clone();
      kit.beam(foot, hub, { w: 0.2, life: 0.5, grow: 0.045 });
      kit.beam(foot, hub, { w: 0.07, life: 0.6, grow: 0.03, kind: 3 });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3; kit.beam(foot.clone().add(V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6)), hub.clone().add(V(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2)), { w: 0.035, life: 0.35, grow: 0.05, kind: 1 }); }
      kit.dome(foot, 5.5, 0.55); kit.ring(foot, 9, 0.7); kit.ring(foot, 5, 0.5, { delay: 0.05 }); kit.star(foot.clone().setY(1.2), 5, 0.4, { kind: 2 });
      kit.sparks(foot.clone().setY(0.4), 40, { speed: [8, 22], up: 1.4, grav: 6, life: [0.3, 0.8] });
      s.g.fx.crack(foot, 3, 0xffc030); s.g.world.tint(foot.x, foot.z, 4.5, 0x2a1706, 0.8, 0.03);
      s.g.post?.shockAt(foot.clone().setY(1), 0.9, 1.4, 0.5);
      s.flash(0.4); s.g.shake(0.5); audio.lightBurst(1.1); sfx.whoosh(0.5, 4200, 0.35);
      s.cam({ pos: () => V(O.x - s.fwd.x * 4.2 + s.right.x * 3.0, 0.5, O.z - s.fwd.z * 4.2 + s.right.z * 3.0), look: () => V(O.x, lerp(2, HUB_Y, ease(Math.min(1, (s.t - 0.95) / 0.45))), O.z), fov: 54, blend: 0.07 });
    });
    s.at(0.95, () => { c.pos.set(O.x, HUB_Y - 1.1, O.z); });                    // body is already in the sky
    s.span(0.95, 1.4, () => { s.g.post?.warpKey('qt-launch', V(O.x, 1.5, O.z), 1, 6, 0.4 * (1.4 - t)); });

    // ------------------------------------------------------------------ 1.28  TÁI TẠO — re-formation in the sky
    s.at(1.26, () => {
      s.face(c, O); s.pose(c, P.cross);
      kit.star(hub, 6, 0.5, { kind: 2 }); kit.prism(hub, V(0, -1, 0), 7, 9, 0.5);
      kit.sparks(hub, 34, { speed: [4, 14], up: 0, grav: 0, life: [0.3, 0.7] });
      s.g.fx.light(hub, LK.gold, 20, 0.5, 14); sfx.shimmer(0.8, 2200);
    });
    s.span(1.26, 1.52, u => { for (const l of X.limbs) if (l.rel <= u * 2.3 && !l.m.visible) l.m.visible = true; glow(1); });
    s.span(1.26, T_BOLT - 0.15, () => { c.pos.set(O.x, HUB_Y - 1.1 + Math.sin(t * 2.1) * 0.22, O.z); s.face(c, O); });
    s.span(1.5, 3.6, () => glow(0.55));
    s.at(1.15, () => {
      s.cam({ pos: () => V(O.x + Math.sin(X.yaw + 2.5) * 21, 1.6, O.z + Math.cos(X.yaw + 2.5) * 21), look: () => V(O.x, 15.5, O.z), fov: 66, blend: 0.22 });
      sfx.riser(1.0, 220, 2600, 'sawtooth', 0.07);
    });

    // ------------------------------------------------------------------ 1.35  TRẬN ĐỒ GƯƠNG
    s.at(1.35, () => {
      s.vfx.glyph(V(O.x, 17.5, O.z), 17, col[0], 'star', 3.7, { spin: 0.4 });
      s.vfx.glyph(V(O.x, 12.2, O.z), 9, col[1], 'hex', 3.0, { spin: -0.7 });
      s.vfx.glyph(O.clone().setY(0.09), 9.5, col[0], 'star', 3.9, { spin: 0.2 });
      X.outer.forEach((p, i) => {
        kit.mirror(p, hub, O, 1.15, i * 0.06);
        const d = i * 0.06;
        kit.beam(hub, p, { w: 0.05, life: 0.4, grow: 0.05, delay: d, kind: 0 });
        kit.star(p, 2.8, 0.38, { delay: d + 0.04, kind: 2 });
        kit.prism(p, O.clone().sub(p).normalize(), 4, 8, 0.42, d + 0.05);
      });
      X.inner.forEach((p, i) => {
        const d = 0.5 + i * 0.045;
        kit.mirror(p, hub, O, 0.72, d);
        kit.beam(hub, p, { w: 0.035, life: 0.35, grow: 0.05, delay: d, kind: 0 });
        kit.star(p, 2, 0.3, { delay: d + 0.03, kind: 2 });
      });
      sfx.chord([0, 7, 12, 16], 523, 1.4, 'sine', 0.05);
    });
    s.every(1.35, 2.1, 0.09, i => { if (i % 2 === 0) audio.photon(); });
    s.every(1.4, 3.9, 0.3, () => { kit.star(hub, 5.5, 0.5, { kind: 1 }); s.g.fx.light(hub, LK.gold, 9, 0.3, 14); });
    // frame the foe: ground reticle octagon + lock ticks
    s.at(1.7, () => { for (let i = 0; i < 8; i++) kit.beam(X.vert[i], X.vert[(i + 1) % 8], { w: 0.05, life: 3.8, grow: 0.25, kind: 2 }); });

    // ------------------------------------------------------------------ 2.15  MƯA LASER — camera overview
    s.at(2.1, () => {
      s.grade(0xffc96a, 0.3); audio.lightCharge(0.7);
      // Diagram cut, biased down toward each inscribed point of the star.
      s.orbit(V(O.x, 5, O.z), 31, 19, 2.35, 0.3, 58, 0.45);
    });
    for (let i = 0; i < 8; i++) {
      s.at(VOL_T[i] - 0.02, () => {
        const A = X.vert[i], B = X.vert[(i + 3) % 8];
        kit.beam(A, B, { w: 0.2, life: 5.7 - VOL_T[i], grow: VOL_D[i], kind: 2 });   // scribed octagram line
        const m = kit.mirrors[i]; if (m) m.kick = kit.now.value;
        // Phrases, not a stamped two-layer trigger on every front: light → body → double accent.
        kizaruReference.cue(s, 'art_r:6', {
          layers: i % 4 === 3 ? [0, 1] : [i % 2], gain: [.31, .39, .34, .55][i % 4],
          duration: [.27, .38, .31, .46][i % 4], group: `volley-${i % 3}`,
          pan: i % 2 ? .34 : -.34, stagger: .018,
        });
        kit.star(X.outer[i], 3.4, 0.28, { kind: 2 }); audio.lightBurst(0.35);
      });
    }
    // strikes land exactly on the scribing head
    while (X.planI < X.plan.length && X.plan[X.planI].t <= t) {
      const e = X.plan[X.planI++]; const from = X.outer[e.i];
      kit.strike(from, e.to, { w: 0.085, power: 1 + (e.i / 8) * 0.35, shake: 0.045 });
      if (X.planI % 2 === 0) audio.photon();
    }
    // inner mirrors track the foe at a faster, tighter cadence — this is what the damage ticks hang on
    s.every(2.35, 3.5, 0.085, i => {
      const a = i * 2.399, r = 0.9 + ((i * 7) % 5) * 0.5, m = kit.mirrors[8 + (i % 8)];
      kit.strike(X.inner[i % 8], aim(a, r, 0), { w: 0.085, power: 0.75, shake: 0.04 });
      if (m) m.kick = kit.now.value;
    });
    s.every(2.4, 3.5, 0.1, i => {
      const accent = i % 4;
      // Contact stays on the exact damage tick, while body and sparkle have different tails.
      kizaruReference.cue(s, 'lux_jab:1', { gain: [.25, .35, .29, .48][accent], duration: [.13, .19, .15, .24][accent], group: `contact-${i % 3}`, pan: i % 2 ? -.12 : .12 });
      if (accent === 1 || accent === 3) kizaruReference.cue(s, 'lux_blade:2', { gain: accent === 3 ? .24 : .15, duration: .24, group: 'contact-edge', pan: i % 2 ? .28 : -.28 });
      if (accent === 3) kizaruReference.cue(s, 'lux_nova:2', { gain: .24, duration: .34, group: 'contact-body' });
      s.hit(0.028, { sfx: 'light', power: 0.35 }); s.pose(s.v, P.hurt);
    });
    s.span(2.2, 3.55, () => { s.g.post?.warpKey('qt-heat', O.clone().setY(1), 1, 8, 0.18, 0.12); });

    // camera: low tight on the foe while volleys accelerate
    s.at(2.92, () => s.cam({ pos: () => V(O.x + Math.sin(X.yaw + 1.35) * lerp(9, 6, Math.min(1, (s.t - 2.92) / 0.55)), 0.6, O.z + Math.cos(X.yaw + 1.35) * lerp(9, 6, Math.min(1, (s.t - 2.92) / 0.55))), look: () => V(O.x, s.v.pos.y + 3.4, O.z), fov: 46, blend: 0.14 }));

    // ------------------------------------------------------------------ 3.55  KHÉP TAY — 16 beams, eight-point star at the focus
    const converge = (list: THREE.Vector3[], k: number, dmg: number, big: boolean) => {
      const f = chest();
      list.forEach((p, i) => { kit.beam(p, f, { w: big ? 0.2 : 0.14, life: 0.34, grow: 0.03 }); const m = kit.mirrors[(list === X.outer ? 0 : 8) + i]; if (m) m.kick = kit.now.value; });
      kit.star(f, big ? 8 : 5.5, 0.5, { kind: 2 }); kit.star(f, big ? 6 : 4, 0.4, { kind: 1, rot: 0 });
      kit.dome(O, big ? 5 : 3.2, 0.45); kit.ring(O, big ? 11 : 7, 0.55, { thick: 0.05 });
      kit.sparks(f, 30, { speed: [6, 18], up: 0.2, grav: 8 });
      s.g.shake(k); s.hit(dmg, { sfx: 'heavy', power: 1 }); s.stop(0.05); audio.lightBurst(0.7); sfx.hit(1.1);
      s.g.post?.shockAt(f, 0.8, 1.3, 0.5);
    };
    s.at(3.55, () => { converge(X.outer, 0.22, 0.05, false); s.cam({ pos: () => V(O.x + Math.sin(X.yaw + 0.9) * 5.2, 0.8, O.z + Math.cos(X.yaw + 0.9) * 5.2), look: () => chest(), fov: 36, blend: 0.1 }); });
    s.at(3.77, () => { converge([...X.outer, ...X.inner], 0.4, 0.07, true); });
    s.span(3.55, 3.9, () => glow(0.75));

    // ------------------------------------------------------------------ 3.85  hush → 4.00 QUANG TỐC CƯỚC
    s.at(3.9, () => {
      s.grade(0xffe6a0, 0.12);
      s.cam({ pos: () => V(O.x - s.fwd.x * 13 + s.right.x * 3, 1.4, O.z - s.fwd.z * 13 + s.right.z * 3), look: () => V(O.x, 9, O.z), fov: 56, blend: 0.1 });
      kit.star(hub, 9, 0.45, { kind: 2 }); sfx.riser(0.2, 600, 5200, 'sawtooth', 0.1);
    });
    s.at(T_BOLT, () => {
      for (const l of X.limbs) l.m.visible = false;
      const f = chest();
      kit.beam(hub, f, { w: 0.32, life: 0.55, grow: 0.05 });                       // the lance
      kit.beam(hub, f, { w: 0.14, life: 0.7, grow: 0.04, kind: 3 });
      kit.prism(hub, f.clone().sub(hub).normalize(), 5, 22, 0.35);
      for (let i = 0; i < 46; i++) kit.photon(hub.clone().add(V(rnd(-0.7, 0.7), rnd(-1, 1), rnd(-0.7, 0.7))), f.clone().add(V(rnd(-0.8, 0.8), rnd(-1, 1), rnd(-0.8, 0.8))), rnd(0.1, 0.17), 0.12);
      s.g.post?.cutLine(hub, V(O.x, 0.3, O.z), 0.4, 0.03);
      audio.photon(); sfx.whoosh(0.2, 6000, 0.5);
    });
    s.at(T_HIT, () => {
      const at = O.clone().add(s.fwd.clone().multiplyScalar(-1.55));
      c.pos.set(at.x, 0.9, at.z); s.face(c, O); s.pose(c, P.kickR);
      for (const l of X.limbs) l.m.visible = true; glow(0.8);
      const f = V(O.x, 1.4, O.z);
      s.cam({ pos: () => V(O.x + s.right.x * 7.5 - s.fwd.x * 4.5, 1.5, O.z + s.right.z * 7.5 - s.fwd.z * 4.5), look: () => V(O.x, 2.4, O.z), fov: 48, blend: 0 });
      s.afterimage(c, col[0], 0.3); s.flash(0.4); s.stop(0.14); audio.lightBurst(1.8); sfx.boom(1.4);
      // eight-point focus + nested golden domes + thermo-optical shock rings
      kit.star(f, 7.5, 0.46, { kind: 2 }); kit.star(f, 4.5, 0.35, { kind: 1, rot: 0 });
      kit.dome(O, 4.6, 0.38); kit.dome(O, 9, 0.48, 0.14);
      kit.ring(O, 10, 0.8, { thick: 0.05 }); kit.ring(O, 17, 1.0, { delay: 0.1, thick: 0.04 }); kit.ring(O, 26, 1.2, { delay: 0.22, thick: 0.035 }); kit.ring(O, 37, 1.4, { delay: 0.36, thick: 0.03 });
      kit.beam(O, O.clone().setY(40), { w: 0.8, life: 0.8, grow: 0.06 });         // razor pillar
      kit.beam(O, O.clone().setY(40), { w: 0.35, life: 1.0, grow: 0.05, kind: 3 });
      for (let i = 0; i < 8; i++) kit.beam(X.vert[i], X.vert[(i + 3) % 8], { w: 0.12, life: 0.5, grow: 0.15 });   // the octagram flares
      kit.prism(f, V(0, 1, 0), 7, 14, 0.5);
      kit.sparks(f, 70, { speed: [8, 30], up: 1.3, grav: 10, life: [0.4, 1.1] });
      kit.sparks(f, 40, { speed: [10, 26], up: 0.1, grav: 8, life: [0.3, 0.8], dir: s.fwd, spread: 0.6 });
      s.vfx.shards(V(O.x, 0.6, O.z), 28, 0xffe9a0, 15, 1.9, { kind: 'tetra', emissive: 0.9, size: 0.34, up: 0.8 });
      s.vfx.crater(O, 5.6, 0xc0a020); s.g.fx.crack(O, 5, 0xffb020);
      s.g.world.tint(O.x, O.z, 10, 0x1a0e04, 0.95, 0.025);
      s.g.post?.shockAt(f, 1.3, 1.2, 0.85); s.g.post?.impactFrame(0.07, col[0]);
      s.g.fx.light(f, LK.gold, 18, 0.45, 18); s.g.shake(1.0); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.12);
      s.finish({ kb: 10, up: 8 });
      s.vars.struck = 1;
    });
    s.span(T_HIT, 5.0, () => { s.g.post?.warpKey('qt-haze', O.clone().setY(1.2), 1, 9, 0.32 * Math.max(0, 1 - (t - T_HIT) / 0.9), 0.12); });
    s.span(T_HIT + 0.1, 4.45, u => { c.pos.y = lerp(0.9, 0, easeOut(u)); });
    s.at(4.45, () => s.pose(c, P.land));
    s.at(4.85, () => { s.pose(c, P.cross); glow(0); });

    // camera: crane out over the shock rings
    s.at(4.5, () => s.cam({ pos: () => V(O.x + Math.sin(X.yaw + 2.2) * 27, 12.5, O.z + Math.cos(X.yaw + 2.2) * 27), look: () => V(O.x, 2.2, O.z), fov: 56, blend: 0.55 }));

    // ------------------------------------------------------------------ 4.20  eight domes detonate around the octagram, one by one
    s.at(4.3, () => { kit.shatterMirrors(); });
    s.every(4.22, 5.05, 0.095, i => {
      const p = X.vert[(i * 3) % 8].clone().setY(0);
      kit.dome(p, 3.4, 0.5); kit.ring(p, 6, 0.5); kit.star(p.clone().setY(0.6), 3.2, 0.3, { kind: 2 });
      kit.beam(p, p.clone().setY(15), { w: 0.28, life: 0.3, grow: 0.04 });
      kit.sparks(p.clone().setY(0.4), 12, { speed: [5, 14], up: 1, grav: 10 });
      kizaruReference.cue(s, 'lux_nova:2', { gain: [.23, .17, .29, .2][i % 4], duration: [.23, .32, .27][i % 3], group: `afterblast-${i % 3}`, pan: Math.sin(i * 2.4) * .38 });
      if (i % 3 === 2) kizaruReference.cue(s, 'art_r:8', { gain: .15, duration: .42, group: 'afterblast-tail', pan: -.2 });
      s.g.shake(0.16); audio.photon(); s.g.fx.light(p.clone().setY(1), LK.gold, 14, 0.2, 10);
    });
  },
};

export default quangtoc;
