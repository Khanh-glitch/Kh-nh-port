import * as THREE from 'three';
import { P, type TeamArtDef, type ArtScene } from '../director';
import { joint, stageFloor } from '../blocking';
import { toonGrad } from '../../rig';
import { merge as mergePose, torso } from '../../poses';
import { V, seeded, iceMaterial, mirrorFloor, BeamField } from './gfx';
import { hexPillar, merge, withCells } from './shapes';
import { makeStage, takeover, impactFrame, frostFloorMaterial, type Stage } from './stage';
import { KUZIN, BORSO, who, enter, cam, cut, FINGER_GUN, SNAP, KICK_LIGHT, easeOut, ease, seg, lerp, burst } from './common';

/**
 * LIÊN HỢP ĐÔI 2 — Kuzin + Borsolino · MÊ CUNG BĂNG TINH & MẠNG LƯỚI QUANG TỐC
 * Nhân: Kuzin hóa sàn thành gương băng phẳng + dựng 36 cột lăng kính lục giác.
 * Quả : tia laser của Borsolino phản xạ THẬT (giao tuyến tia–trụ, pháp tuyến mặt lục giác, gương sàn) nhân bản khắp trận đồ, đan thành mái vòm → Trảm Kích Photon.
 */
interface Pil { c: THREE.Vector3; r: number; h: number; m: THREE.Mesh; t0: number }
interface W { st: Stage; pil: Pil[]; mirror: ReturnType<typeof mirrorFloor> | null; mirrorFallback?: THREE.ShaderMaterial; bf: BeamField; debris: THREE.Mesh; dMat: THREE.ShaderMaterial; hit: number; C: THREE.Vector3; shown: boolean }
const T = { palm: .9, reveal: 2.0, whip: 2.4, laser: 3.05, dome: 3.4, lock: 4.7, slash0: 5.7, back: 7.95, snap: 8.7, boom: 9.0, end: 12.6 };
const GOLD = 0xffd23a, WHITE = 0xfff6c8;

function laserTree(src: THREE.Vector3, pils: Pil[], first: number, cap: number) {
  const segs: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [], hitT: number[] = pils.map(() => -1);
  type Ray = { o: THREE.Vector3; d: THREE.Vector3; t: number; depth: number; skip: number };
  const q: Ray[] = [], f = pils[first], tgt = V(f.c.x, f.h * .8, f.c.z);
  q.push({ o: src.clone(), d: tgt.clone().sub(src).normalize(), t: 0, depth: 0, skip: -1 });
  const SPEED = 80;
  while (q.length && segs.length < cap) {
    const r = q.shift()!;
    let best = Infinity, bi = -1;
    for (let i = 0; i < pils.length; i++) {
      if (i === r.skip) continue;
      const p = pils[i], px = r.o.x - p.c.x, pz = r.o.z - p.c.z, A = r.d.x * r.d.x + r.d.z * r.d.z;
      if (A < 1e-6) continue;
      const Bq = px * r.d.x + pz * r.d.z, Cq = px * px + pz * pz - p.r * p.r, disc = Bq * Bq - A * Cq;
      if (disc < 0) continue;
      const t = (-Bq - Math.sqrt(disc)) / A, y = r.o.y + r.d.y * t;
      if (t < .05 || y < .3 || y > p.h) continue;
      if (t < best) { best = t; bi = i; }
    }
    // the mirror floor reflects too
    const tf = r.d.y < -1e-3 ? (r.o.y - .15) / -r.d.y : Infinity;
    if (tf < best && tf > .05 && r.depth < 5) {
      const b = r.o.clone().addScaledVector(r.d, tf); segs.push({ a: r.o, b, t: r.t });
      const d2 = r.d.clone(); d2.y = Math.abs(d2.y); q.push({ o: b.clone().addScaledVector(d2, .02), d: d2, t: r.t + tf / SPEED, depth: r.depth + 1, skip: -1 });
      continue;
    }
    const len = bi < 0 ? 24 : best, b = r.o.clone().addScaledVector(r.d, len);
    segs.push({ a: r.o, b, t: r.t });
    if (bi < 0 || r.depth >= 5) continue;
    const arrive = r.t + len / SPEED; if (hitT[bi] < 0) hitT[bi] = arrive;
    const c = pils[bi].c, step = Math.PI / 3, ang = Math.round(Math.atan2(b.z - c.z, b.x - c.x) / step) * step, n = V(Math.cos(ang), 0, Math.sin(ang));
    const d2 = r.d.clone().addScaledVector(n, -2 * r.d.dot(n)).normalize();
    q.push({ o: b.clone().addScaledVector(d2, .03), d: d2, t: arrive, depth: r.depth + 1, skip: bi });
    if (r.depth < 3) for (const s of [-1, 1]) {            // prism splitting: the crystal duplicates the beam
      const d3 = d2.clone().applyAxisAngle(V(0, 1, 0), s * .42).setY(d2.y * .6 + .05 * s).normalize();
      q.push({ o: b.clone().addScaledVector(d3, .03), d: d3, t: arrive + .02, depth: r.depth + 2, skip: bi });
    }
  }
  // every column must be lit: any untouched pillar is fed by its nearest lit neighbour
  pils.forEach((p, i) => {
    if (hitT[i] >= 0) return;
    let j = -1, dm = Infinity; pils.forEach((o, k) => { if (hitT[k] >= 0) { const d = o.c.distanceTo(p.c); if (d < dm) { dm = d; j = k; } } });
    if (j < 0) return;
    const a = V(pils[j].c.x, pils[j].h * .85, pils[j].c.z), b = V(p.c.x, p.h * .8, p.c.z);
    segs.push({ a, b, t: hitT[j] + .06 }); hitT[i] = hitT[j] + .06 + a.distanceTo(b) / SPEED;
  });
  return { segs, hitT };
}

function build(s: ArtScene, O: THREE.Vector3): W {
  const st = makeStage(s, O), clock = st.clock, R = seeded(23), full = s.full;
  takeover(st, { sky: { top: 0x040a1e, mid: 0x15385e, hor: 0x86b8d8, sun: 0xd8f2ff }, fog: 0x1a3250, near: 70, far: 330, hemi: 0xa8d0ff, ground: 0x20384e, hemiI: 1.0, sun: 0xdff0ff, sunI: 2.0 });
  const base = new THREE.Mesh(new THREE.CircleGeometry(130, 72).rotateX(-Math.PI / 2), new THREE.MeshToonMaterial({ color: 0x1b2c3e, gradientMap: toonGrad() })); st.add(base);
  const out: W = { st, pil: [], mirror: null, bf: new BeamField(clock, 760), debris: null as never, dMat: null as never, hit: -1, C: O.clone(), shown: false };
  if (full && !s.g.headless && s.g.renderer) { out.mirror = mirrorFloor(clock, O, 27, true); st.root.add(out.mirror.mesh); out.mirror.mesh.position.copy(V(0, .09, 0)); out.mirror.uniforms.uCenter.value.copy(O); }
  else { const m = frostFloorMaterial(clock, O); out.mirrorFallback = m; const f = new THREE.Mesh(new THREE.CircleGeometry(27, 64).rotateX(-Math.PI / 2), m); f.position.y = .06; st.add(f); }
  // prism-lens columns: three concentric rings of hexagonal crystal pillars
  const mat = iceMaterial(clock, { solid: false, opacity: .8, deep: 0x1060a0 });
  const rings = [[5.2, 8, 5.2], [8.4, 12, 7.2], [11.6, 16, 9.4]];
  rings.forEach(([r, n, h], ri) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ri * .3, hh = h + (R() - .5) * 2.6, pr = .8 + ri * .1;
      const m = new THREE.Mesh(hexPillar(pr, hh), mat); const lp = V(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.position.copy(lp); m.rotation.set((R() - .5) * .1, a, (R() - .5) * .1); m.scale.y = .001; m.visible = false; st.add(m);
      out.pil.push({ c: st.at(lp.x, 0, lp.z), r: pr * .95, h: hh, m, t0: 1.15 + ri * .18 + R() * .35 });
    }
  });
  out.bf.mesh.frustumCulled = false; st.root.add(out.bf.mesh);
  out.dMat = iceMaterial(clock, { collapse: true, opacity: .86, deep: 0x1060a0 }); out.dMat.uniforms.uOrigin.value.copy(O.clone().setY(3)); out.dMat.uniforms.uBlast.value = 13; out.dMat.uniforms.uUp.value = 7;
  st.ticks.push((_dt, t) => {
    const k = easeOut(seg(t, T.palm, T.reveal));
    if (out.mirror) out.mirror.uniforms.uR.value = k * 30; if (out.mirrorFallback) out.mirrorFallback.uniforms.uReveal.value = k * 30;
    for (const p of out.pil) { if (out.shown) { p.m.visible = false; continue; } const u = easeOut(seg(t, p.t0, p.t0 + .55)); p.m.visible = u > 0; p.m.scale.y = Math.max(.001, u); }
    if (out.hit >= 0) { out.dMat.uniforms.uCollapse.value = Math.max(0, t - out.hit); out.dMat.uniforms.uFade.value = 1 - seg(t, out.hit + 2.2, out.hit + 3.2); out.bf.mat.uniforms.uFade.value = 1 - seg(t, out.hit - .05, out.hit + .35); }
  });
  s.onExit(() => out.mirror?.dispose());
  return out;
}

export const bangquang: TeamArtDef = {
  id: 'bangquang', name: 'MÊ CUNG BĂNG TINH · QUANG TỐC', vi: 'Gương băng · Khúc xạ laser · Trảm kích photon · Bụi kim cương', style: 'magic',
  desc: 'Kuzin + Borsolino: lăng kính băng khúc xạ tia laser thành mái vòm, rồi nổ thành bụi kim cương.', members: [['bangvuc'], ['quangtoc']],
  trigger: { kind: 'field', range: 13, radius: 13, time: .6 }, dmg: 160, dur: T.end, col: [0x9fe8ff, 0xffd23a, 0x040a1e], authoredFinish: true,
  motif: { notes: [0, 4, 7, 11, 14, 19, 12], base: 262, type: 'triangle' },
  script(s) {
    const kz = who(s, KUZIN)!, lx = who(s, BORSO)!, O = s.origin.clone().setY(0), full = s.full;
    const hold = s.vars as unknown as { w?: W; hop?: number };
    const w = () => hold.w!;
    const KNEEL = mergePose(P.kneel, torso(0, .5), { armR: [-1.2, 0, -.1], elbowR: [-.35, 0, 0], handR: [1.3, 0, 0] });

    s.at(0, () => {
      const W = hold.w = build(s, O);
      enter(s, kz, W.st.at(0, 0, -8), O); enter(s, lx, W.st.at(0, 22, -4), O);
      lx.setVisible(false);
      s.place(s.v, O, kz.pos); s.pose(s.v, P.bound, true);
      s.animate(kz, [[0, P.stand]], 0, true);
      cut(s, () => w().st.at(1.2, .22, -13), () => w().st.at(0, 1.1, 0), 58);       // ground-hugging lens
      s.sfx.riser(.8, 60, 400, 'sine', .1);
    });
    // ---- HỒI 1: Kuzin kneels, palm on the floor; the floor turns to a black-blue mirror; columns rise around the target
    s.span(.15, T.palm, u => s.animate(kz, [[0, P.stand], [.55, P.charge], [1, KNEEL]], u, true));
    s.at(T.palm, () => {
      s.vfx.shock(stageFloor(kz.pos), 28, 0x9fe8ff, 1.3, { ground: true }); s.sfx.ice(); s.shake(.4); s.g.fx.light(kz.pos.clone().setY(.6), 0x9fe8ff, 10, .5, 14);
      burst(s, kz.pos.clone().setY(.2), 50, [0xffffff, 0x7fd8ff], 7, 1.6, .22, 'disc', 3);
    });
    s.span(T.palm + .1, T.whip, u => {                                              // the target loses its footing
      const wob = Math.sin(u * 9) * (1 - u * .4);
      s.v.pos.set(O.x + s.right.x * wob * 1.4 + s.fwd.x * Math.cos(u * 7) * 1.1, 0, O.z + s.right.z * wob * 1.4 + s.fwd.z * Math.cos(u * 7) * 1.1);
      s.v.root.rotation.y += .22; s.pose(s.v, P.hurt);
      if (Math.floor(u * 14) !== Math.floor((u - .02) * 14)) s.g.fx.sparks(s.v.pos.clone().setY(.1), 3, 0xcfefff, 5);
    });
    s.every(1.15, 2.4, .13, i => { const p = w().pil[(i * 5) % w().pil.length]; s.g.fx.sparks(p.c.clone().setY(.2), 4, 0xbfeaff, 5); if (i % 3 === 0) s.sfx.ice(); });
    s.at(1.4, () => cam(s, () => w().st.at(-2.5, .35, -12.5), () => w().st.at(0, 2.5, 0), 62, .5));
    // ---- HỒI 2: whip-pan to the sky; one golden beam enters the first column
    s.at(T.whip - .05, () => { lx.setVisible(true); s.show(lx, true, false); s.g.fx.star(w().st.at(0, 22, -4), 0xfff0a0, 6, .3, 8); s.g.fx.light(w().st.at(0, 22, -4), 0xffe27a, 10, .5, 30); s.sfx.whoosh(.3, 2400, .15); });
    s.at(T.whip, () => cam(s, () => w().st.at(-3, 1.6, -13), () => w().st.at(0, 22, -4), 54, .06));
    s.span(T.whip, T.laser, u => { lx.pos.copy(w().st.at(0, 22 + Math.sin(u * 6) * .35, -4)); s.face(lx, O); s.animate(lx, [[0, FINGER_GUN]], 0, true); });
    s.at(T.laser - .35, () => cam(s, () => w().st.at(13, 20, -17), () => w().st.at(0, 12, -2), 46, .3));
    s.at(T.laser, () => {
      const W = w(); const src = joint(lx, 'handL').add(V(0, 0, 0)); const t0 = W.st.clock.value;
      const { segs } = laserTree(src, W.pil, 0, 150);
      segs.forEach(sg => { const L = sg.a.distanceTo(sg.b); const a = W.st.root.worldToLocal(sg.a.clone()), b = W.st.root.worldToLocal(sg.b.clone()); W.bf.add(a, b, .09, t0 + sg.t, { grow: Math.max(.04, L / 80), color: sg.t < .05 ? WHITE : GOLD, pulse: .9 }); });
      // geodesic dome of gold-lattice: meridians and parallels woven in staggered order
      const Rd = 13.4, M = full ? 22 : 12, J = 7;
      for (let k = 0; k < M; k++) for (let j = 0; j < J; j++) {
        const th = (k / M) * Math.PI * 2, e0 = (j / J) * Math.PI / 2, e1 = ((j + 1) / J) * Math.PI / 2;
        const p0 = V(Math.cos(th) * Math.cos(e0) * Rd, Math.sin(e0) * Rd * .95, Math.sin(th) * Math.cos(e0) * Rd), p1 = V(Math.cos(th) * Math.cos(e1) * Rd, Math.sin(e1) * Rd * .95, Math.sin(th) * Math.cos(e1) * Rd);
        W.bf.add(p0, p1, .055, t0 + (T.dome - T.laser) + e0 * .9 + k / M * .45, { grow: .1, color: GOLD, pulse: .5 });
      }
      for (let j = 1; j < 5; j++) { const e = (j / 5) * Math.PI / 2, rr = Math.cos(e) * Rd, N = full ? 44 : 24;
        for (let k = 0; k < N; k++) { const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
          W.bf.add(V(Math.cos(a0) * rr, Math.sin(e) * Rd * .95, Math.sin(a0) * rr), V(Math.cos(a1) * rr, Math.sin(e) * Rd * .95, Math.sin(a1) * rr), .05, t0 + (T.dome - T.laser) + e * .9 + (k / N) * .3, { grow: .08, color: WHITE, pulse: .3 }); } }
      s.vfx.beam(src, W.pil[0].c.clone().setY(W.pil[0].h * .8), .12, 0xfff6c8, 0xffc040, .5, { style: 'light' });
      s.pose(lx, FINGER_GUN, true); s.slow(.4, 3.4); s.sfx.beam(1.2, 300); s.shake(.2);
    });
    s.every(T.laser + .05, T.dome + 1.4, .08, i => { const p = w().pil[(i * 7) % w().pil.length]; s.g.fx.star(p.c.clone().setY(p.h * (.3 + Math.random() * .6)), i % 2 ? 0xfff0a0 : 0xffffff, 1.6 + Math.random(), .14, 4); if (i % 2 === 0) s.g.fx.light(p.c.clone().setY(p.h * .6), 0xffd23a, 5, .2, 8); });
    s.every(T.laser + .4, T.lock, .35, () => { s.hit(.012, { sfx: 'light', power: .2, flash: 0 }); s.sfx.crack(); });
    s.span(T.laser, T.lock, u => { s.v.pos.copy(O).setY(1.4 * ease(u)); s.v.root.rotation.y += .05; });
    s.at(T.dome + .3, () => { cam(s, () => w().st.at(0, 2.2, -8), () => w().st.at(0, 11, 0), 74, .5); s.hit(.05, { sfx: 'heavy' }); });
    s.at(T.lock, () => { s.pose(s.v, P.bound, true); s.sfx.bell(880, 1); s.g.fx.light(O.clone().setY(8), 0xffd23a, 14, .6, 30); });
    // ---- HỒI 3: photon slashes along the lines of the web
    const hops = 8, gap = .24;
    s.every(T.slash0, T.slash0 + hops * gap, gap, i => {
      const a = i * 2.4 + .6, vc = s.v.center(), dir = V(Math.cos(a), 0, Math.sin(a)), from = lx.pos.clone().setY(lx.pos.y + 1.2);
      const A = vc.clone().addScaledVector(dir, 4.2).add(V(0, (i % 3 - 1) * 1.6, 0)), B = vc.clone().addScaledVector(dir, -4.2).add(V(0, (i % 2 ? 1 : -1) * 1.4, 0));
      s.afterimage(lx, 0xffe27a, .5);
      lx.pos.copy(B).setY(Math.max(0, B.y - 1)); s.face(lx, vc); s.pose(lx, i % 2 ? P.slashSide : KICK_LIGHT, true);
      const W = w(), t0 = W.st.clock.value;
      W.bf.add(W.st.root.worldToLocal(A.clone()), W.st.root.worldToLocal(B.clone()), .13, t0, { grow: .06, life: .45, color: WHITE }); W.bf.add(W.st.root.worldToLocal(from.clone()), W.st.root.worldToLocal(A.clone()), .08, t0, { grow: .05, life: .35, color: GOLD });
      s.vfx.crescent(vc, Math.atan2(dir.x, dir.z) + Math.PI / 2, (i % 4 - 1.5) * .6, 2.8, 0xffffff, 0xffd23a, .3, { width: .5 });
      s.hit(.05, { sfx: i % 3 === 0 ? 'heavy' : 'light', power: .7 }); s.g.fx.sparks(vc, 8, 0xfff0a0, 8); s.stop(.03); s.g.fx.star(vc, 0xffffff, 3.2, .12, 8);
      if (i % 2 === 0) s.sfx.whoosh(.2, 2800, .1);
      const pos = B.clone(), ax = i % 2 ? 7 : -7;
      cam(s, () => vc.clone().add(V(Math.cos(a + 1.9) * (5.5 + ax * .1), 1.2 + (i % 3) * 1.4, Math.sin(a + 1.9) * 5.5)), () => s.v.center(), 50 + (i % 3) * 8, .05, (i % 2 ? .05 : -.05)); void pos;
    });
    s.at(T.back - .1, () => { s.g.fx.star(lx.pos.clone().setY(1.6), 0xffffff, 5, .3, 8); s.sfx.whoosh(.3, 3200, .2); });
    s.at(T.back, () => {
      const k = kz.pos; enter(s, lx, k.clone().addScaledVector(s.right, 2.8), O); lx.pos.y = 0; s.face(lx, O); s.face(kz, O); s.animate(lx, [[0, P.cross]], 0, true); s.animate(kz, [[0, P.cross]], 0, true);
      cam(s, () => w().st.at(0, 2.0, -17), () => w().st.at(0, 4.5, -4), 46, .22); s.pose(s.v, P.bound, true);
    });
    s.at(T.snap, () => { s.animate(lx, [[0, SNAP]], 0, true); s.animate(kz, [[0, P.punchR]], 0, true); s.sfx.bell(1900, .5); s.stop(.08); s.g.fx.sparks(lx.pos.clone().setY(1.8), 14, 0xfff0a0, 6); cam(s, () => w().st.at(4, 3, -9), () => w().st.at(0, 3.8, 0), 42, .18); });
    s.at(T.boom, () => {
      const W = w(), c = W.C.clone().setY(4);
      // swap the grown columns for one fracturing mesh and detonate
      const parts: THREE.BufferGeometry[] = [];
      W.pil.forEach(p => { const g = p.m.geometry.clone(); p.m.updateMatrix(); g.applyMatrix4(p.m.matrix); parts.push(g); });
      const dg = withCells(merge(parts), 2, seeded(5)); W.debris = new THREE.Mesh(dg, W.dMat); W.debris.frustumCulled = false; W.st.add(W.debris);
      W.shown = true; W.hit = W.st.clock.value;
      impactFrame(s, 0, .08, 0xdff6ff); s.flash(.26); s.stop(.1); s.shake(1.1); s.sfx.boom(2); s.sfx.crack(); s.sfx.thunder(.8); s.grade(0xdff6ff, .2);
      // diamond dust sea + photon fireworks
      for (const [col, n, sp] of [[[0xffffff, 0x9fe8ff], 520, 11], [[0xfff0a0, 0xffffff], 420, 16], [[0xbfefff, 0xffd23a], 360, 8]] as [[number, number], number, number][]) s.vfx.particles({ at: c.clone(), n, spread: 'sphere', speed: sp, life: 3.8, colors: col, gravity: 1.4, size: .17, turb: 1.4 });
      s.vfx.shock(stageFloor(O), 32, 0xcff4ff, 1, { ground: true }); s.vfx.shock(c, 18, 0xffe27a, .8, {}); s.g.fx.ring(c, 14, 0xffffff, .7, .1, true);
      for (let f = 0; f < 5; f++) {
        const fc = W.st.at((f - 2) * 7, 12 + (f % 2) * 6, 2 + (f % 3) * 3), t0 = W.st.clock.value + f * .09;
        for (let i = 0; i < 18; i++) { const th = i / 18 * Math.PI * 2, ph = (i % 3) * .5 - .3, d = V(Math.cos(th) * Math.cos(ph), Math.sin(ph) + .1, Math.sin(th) * Math.cos(ph));
          W.bf.add(W.st.root.worldToLocal(fc.clone()), W.st.root.worldToLocal(fc.clone().addScaledVector(d, 9 + (i % 2) * 4)), .1, t0, { grow: .25, life: 1.1, color: i % 2 ? GOLD : WHITE }); }
        s.g.fx.star(fc, 0xffffff, 7, .4, 8); s.g.fx.light(fc, 0xffe27a, 10, .6, 30);
      }
      s.pose(s.v, P.hurt, true); s.hit(.3, { sfx: 'huge', power: 1.5 }); s.finish({ kb: 13, up: 10 });
      cam(s, () => W.st.at(9, 5, -15), () => W.C.clone().setY(4), 58, .1);
    });
    s.at(T.boom + 1.7, () => cam(s, () => w().st.at(-12, 14, -22), () => w().st.at(0, 5, 0), 62, .9));
  },
};
void ease; void lerp; void cam;
