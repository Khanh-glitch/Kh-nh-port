import * as THREE from 'three';
import { P, type TeamArtDef, type ArtScene } from '../director';
import { hand, joint, stageFloor } from '../blocking';
import { toonGrad } from '../../rig';
import { V, seeded, magmaMaterial, obsidianMaterial, PhotonRain, BeamField } from './gfx';
import { spire, craterWall, magatama, meteorFist } from './shapes';
import { makeStage, takeover, impactFrame, type Stage } from './stage';
import { AKAI, BORSO, who, enter, cam, cut, CROSS_WRIST, STAND_ARMS, plasmaMaterial, additive, glowBasic, easeOut, easeIn, ease, seg, lerp, burst } from './common';

/**
 * LIÊN HỢP ĐÔI 3 — Akaikai + Borsolino · LÒ PHẢN ỨNG NHAM QUANG & MẶT TRỜI NHÂN TẠO
 * Nhân: Akaikai đấm sụp sàn thành miệng núi lửa obsidian xoáy magma, hút mục tiêu vào tâm.
 * Quả : Yasakani no Magatama của Borsolino bơm photon (shader đổi màu Đỏ thẫm → Cam → Trắng-Vàng) → gọng kìm Siêu Tân Tinh.
 */
interface Slab { m: THREE.Mesh; d: number; tilt: THREE.Vector3; r: number }
interface W { st: Stage; slabs: Slab[]; pool: THREE.ShaderMaterial; poolMesh: THREE.Mesh; crater: THREE.Group; sun: THREE.Mesh; sunMat: THREE.ShaderMaterial; geyser: THREE.Mesh; geyserMat: THREE.ShaderMaterial;
  rain: PhotonRain; bf: BeamField; nova: THREE.Mesh; novaMat: THREE.ShaderMaterial; rings: THREE.Mesh[]; beads: THREE.Mesh[]; fists: THREE.Group[]; C: THREE.Vector3; novaT: number }
const T = { rise: .2, p1: 1.0, p2: 1.42, fall: 1.5, cut: 3.1, seal: 3.45, rain0: 3.8, rain1: 6.5, hold: 6.6, dive: 7.0, erupt: 7.3, hit: 8.05, end: 13.2 };

function slabGeo(r0: number, r1: number, a0: number, a1: number) {
  const sh = new THREE.Shape(), g = 0.012;
  sh.moveTo(Math.cos(a0 + g) * r0, Math.sin(a0 + g) * r0); sh.absarc(0, 0, r1, a0 + g, a1 - g, false); sh.lineTo(Math.cos(a1 - g) * r0, Math.sin(a1 - g) * r0);
  if (r0 > .01) sh.absarc(0, 0, r0, a1 - g, a0 + g, true); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.8, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -1.8, 0); return geo;
}

function build(s: ArtScene, O: THREE.Vector3): W {
  const st = makeStage(s, O), clock = st.clock, R = seeded(61), full = s.full;
  takeover(st, { sky: { top: 0x12060a, mid: 0x5a1a12, hor: 0xf08844, sun: 0xffc080, red: .5 }, fog: 0x4a2216, near: 80, far: 340, hemi: 0xffc8a0, ground: 0x5a1c10, hemiI: 1.05, sun: 0xffc890, sunI: 2.3 });
  const stoneMats = [0x4a4650, 0x3c3844, 0x544e58].map(c => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad() }));
  const floor = new THREE.Mesh(new THREE.RingGeometry(21, 140, 72, 1).rotateX(-Math.PI / 2), stoneMats[1]); st.add(floor);
  // floor slabs: concentric bands of annular sectors, each a prism that will break and drop into the vortex
  const bands = [[0, 5, 6], [5, 10, 10], [10, 16, 14], [16, 22, 18]], slabs: Slab[] = [];
  bands.forEach(([r0, r1, n], bi) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2, rm = (r0 + r1) / 2;
      const geo = slabGeo(r0, r1, a0, a1), cx = Math.cos(am) * rm, cz = -Math.sin(am) * rm;
      geo.translate(-cx, 0, -cz);
      const m = new THREE.Mesh(geo, stoneMats[(i + bi) % 3]); m.position.set(cx, 0, cz); m.receiveShadow = true; st.add(m);
      slabs.push({ m, d: T.fall + (22 - rm) * .0 + rm / 22 * .55 + R() * .25, tilt: V(-cz, 0, cx).normalize().multiplyScalar(.5 + R() * .5), r: rm });
    }
  });
  // vortex pool: boiling magma, swirling around the centre, heated by the photon rain
  const pool = magmaMaterial(clock, { floor: true, swirl: true, heat: .25, scale: .17, flow: .2, radius: 44, glow: 0 }); pool.uniforms.uCenter.value.copy(O); pool.uniforms.uSwirl.value = 1.1;
  const poolMesh = new THREE.Mesh(new THREE.RingGeometry(.01, 44, 72, 26), pool); poolMesh.rotation.x = -Math.PI / 2; poolMesh.position.y = -3.4; st.add(poolMesh);
  // obsidian crater: sharp, glossy walls + a ring of glassy fangs
  const obs = obsidianMaterial(clock, 1.2), crater = new THREE.Group();
  crater.add(new THREE.Mesh(craterWall(26.5, 46, 15, 31), obs));
  const high = new THREE.Mesh(new THREE.RingGeometry(46, 150, 64, 1).rotateX(-Math.PI / 2), stoneMats[1]); high.position.y = 14.4; crater.add(high);
  for (let i = 0; i < (full ? 44 : 22); i++) {
    const a = (i / 44) * Math.PI * 2 + R() * .1, rr = 27 + R() * 5, h = 4 + R() * 9;
    const m = new THREE.Mesh(spire(5, R, .62, R() - .5).scale(1.3 + R(), h, 1.3 + R()), obs);
    m.position.set(Math.cos(a) * rr, h * .0 + 1.2 + (rr - 27) * .9, Math.sin(a) * rr); m.rotation.set(Math.sin(a) * .5, R() * 3, -Math.cos(a) * .5); crater.add(m);
  }
  crater.scale.y = .001; st.add(crater);
  // artificial sun + magma geyser + supernova
  const sunMat = plasmaMaterial(clock, 1.1), sun = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), sunMat); sun.position.set(0, 3, 0); sun.scale.setScalar(.001); st.add(sun);
  const geyserMat = magmaMaterial(clock, { wobble: true, heat: 1.35, scale: .35, flow: 1.2, glow: 1 }); geyserMat.uniforms.uWob.value = .5;
  const geyser = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.6, 52, 20, 12, true).translate(0, 26, 0), geyserMat); geyser.position.y = -3.4; geyser.scale.set(1, .001, 1); geyser.visible = false; st.add(geyser);
  const novaMat = plasmaMaterial(clock, 1.4), nova = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), novaMat); nova.visible = false; st.add(nova);
  const rings = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .035 + i * .01, 10, 96), additive(i % 2 ? 0xffd070 : 0xfff6d0, 2.2, .9)); m.visible = false; m.rotation.set(i * .55, i * .8, i * .3); st.add(m); return m; });
  const rain = new PhotonRain(clock, V(0, 0, 0), full ? 900 : 320, 14, T.rain0, T.rain1, 17); rain.mat.uniforms.uY.value = -3; st.root.add(rain.mesh);
  rain.mesh.position.set(0, 0, 0); rain.mesh.rotation.y = 0;
  // the PhotonRain is authored in world xz; keep it unrotated under the root by counter-transform
  rain.mesh.matrixAutoUpdate = true;
  const bf = new BeamField(clock, 24); st.root.add(bf.mesh);
  // Yasakani no Magatama: gold comma-beads orbiting the seal
  const mg = magatama(1), beads = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(mg, glowBasic(i % 2 ? 0xffd23a : 0xfff0a0, 2.6)); m.scale.setScalar(.9); m.visible = false; st.add(m); return m; });
  // Akaikai's forearms become magma
  const fists: THREE.Group[] = [];
  const ak = who(s, AKAI);
  if (ak) for (const [side, joint_] of [['R', 'handR'], ['L', 'handL']] as const) {
    const stone = magmaMaterial(clock, { solid: true, heat: .3, scale: .9 }), lava = magmaMaterial(clock, { heat: 1.3, scale: 1.4, glow: .8 });
    const f = meteorFist(stone, lava, side === 'R' ? 9 : 10); f.rotation.x = Math.PI / 2; f.position.y = -.2; f.scale.setScalar(.001); ak.rig.j[joint_].add(f); fists.push(f);
  }
  s.onExit(() => { fists.forEach(f => { f.removeFromParent(); f.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }); });
  const out: W = { st, slabs, pool, poolMesh, crater, sun, sunMat, geyser, geyserMat, rain, bf, nova, novaMat, rings, beads, fists, C: st.at(0, 3, 0), novaT: -1 };
  st.ticks.push((_dt, t) => {
    // slabs shear, tilt toward the vortex and sink below the magma line
    for (const sl of slabs) {
      const k = Math.max(0, t - sl.d), y = k < .1 ? -k * 1.5 : -.15 - 9 * (k - .1) * (k - .1) * 1.4;
      sl.m.position.y = Math.max(-10, y); const tt = Math.min(1, k * 1.3);
      sl.m.rotation.set(sl.tilt.z * tt * -.9, 0, sl.tilt.x * tt * .9);
      sl.m.visible = y > -9.5;
    }
    crater.scale.y = Math.max(.001, easeOut(seg(t, T.fall + .05, T.fall + 1.5)));
    // blackbody shift: dark red → orange → white-yellow plasma while the photons pour in
    const heat = lerp(.25, 1.4, ease(seg(t, T.rain0, T.rain1 + .2)));
    pool.uniforms.uHeat.value = heat; pool.uniforms.uGlow.value = Math.max(0, heat - .9) * 1.6; pool.uniforms.uWob.value = .35 + heat * .5;
    obs.uniforms.uGlow.value = .8 + heat * 1.6;
    const su = easeOut(seg(t, T.rain0 + 1.2, T.hold)); sun.scale.setScalar(Math.max(.001, su * 4.6 * (1 + Math.sin(t * 9) * .02))); sunMat.uniforms.uHeat.value = heat;
    sun.position.y = out.C.y;
    // geyser rising from the crater floor
    if (t >= T.erupt) { geyser.visible = true; geyser.scale.set(1 + Math.sin(t * 25) * .04, Math.max(.001, easeOut(seg(t, T.erupt, T.erupt + .62))), 1 + Math.cos(t * 23) * .04); }
    // orbiting magatama
    const bu = seg(t, T.seal, T.seal + .35) * (1 - seg(t, T.rain0 + 1.4, T.rain0 + 1.9));
    beads.forEach((b, i) => { const a = t * 1.8 + i / beads.length * Math.PI * 2; b.visible = bu > .01; b.position.copy(st.root.worldToLocal(s.vars.sealAt ? (s.vars.sealAt as THREE.Vector3).clone() : V(0, 30, 0))).add(V(Math.cos(a) * 6 * bu, Math.sin(a) * 6 * bu, 0).applyAxisAngle(V(0, 1, 0), 0)); b.rotation.set(0, 0, a + 1.57); b.scale.setScalar(.9 * bu); });
    if (out.novaT >= 0) {
      const u = (t - out.novaT) / 2.6, e = easeOut(Math.min(1, u));
      nova.visible = u < 1.15; nova.scale.setScalar(Math.max(.001, e * 48)); novaMat.uniforms.uFade.value = 1 - seg(u, .5, 1.1);
      rings.forEach((r, i) => { const ur = Math.max(0, u - i * .06); r.visible = ur > 0 && ur < 1.1; r.position.copy(out.C); r.scale.setScalar(Math.max(.001, easeOut(Math.min(1, ur)) * (44 + i * 8))); (r.material as THREE.MeshBasicMaterial).opacity = (1 - seg(ur, .45, 1.1)) * .9; });
    }
  });
  return out;
}

export const nhamquang: TeamArtDef = {
  id: 'nhamquang', name: 'LÒ PHẢN ỨNG NHAM QUANG · MẶT TRỜI NHÂN TẠO', vi: 'Miệng núi lửa obsidian · Mưa photon · Siêu tân tinh Quang-Nham', style: 'power',
  desc: 'Akaikai + Borsolino: hố magma xoáy được bơm photon thành mặt trời, kẹp trên-dưới kích nổ siêu tân tinh.', members: [['cuongnham'], ['quangtoc']],
  trigger: { kind: 'field', range: 13, radius: 13, time: .6 }, dmg: 170, dur: T.end, col: [0xff5a1a, 0xffe27a, 0x12060a], authoredFinish: true,
  motif: { notes: [0, 7, 12, 3, 10, 15, 19], base: 147, type: 'sawtooth' },
  script(s) {
    const ak = who(s, AKAI)!, lx = who(s, BORSO)!, O = s.origin.clone().setY(0);
    const hold = s.vars as unknown as { w?: W; sealAt?: THREE.Vector3 };
    const w = () => hold.w!;

    s.at(0, () => {
      const W = hold.w = build(s, O);
      enter(s, ak, W.st.at(0, 0, -24.4), O); enter(s, lx, W.st.at(0, 26, -6), O); lx.setVisible(false);
      s.place(s.v, O, ak.pos); s.pose(s.v, P.hurt, true);
      s.animate(ak, [[0, STAND_ARMS]], 0, true);
      cut(s, () => w().st.at(4.5, .55, -15.5), () => w().st.at(0, 1.2, -6), 56);
      s.sfx.riser(1.2, 50, 300, 'sawtooth', .12);
    });
    // ---- HỒI 1: shaking low camera; Akaikai's arms turn to magma; two crushing blows
    s.span(0, T.p1, u => { s.animate(ak, [[0, STAND_ARMS], [.55, P.cast], [1, P.cast]], u, true); w().fists.forEach(f => f.scale.setScalar(Math.max(.001, easeOut(seg(u, .05, .6)) * .3))); });
    s.every(.1, 1.45, .09, () => s.shake(.28));
    s.every(.1, 1.4, .12, i => s.g.fx.sparks(hand(ak, i % 2 ? 'R' : 'L'), 3, 0xff7a20, 5));
    s.at(T.p1 - .05, () => cam(s, () => w().st.at(5.5, .5, -19), () => ak.pos.clone().setY(1.6), 48, .1));
    s.span(T.p1, T.p1 + .3, u => s.animate(ak, [[0, P.cast], [.4, P.slam], [1, P.slam]], u, true));
    s.at(T.p1 + .12, () => { s.shake(.9); s.stop(.07); s.sfx.crack(); s.vfx.shock(stageFloor(ak.pos), 14, 0xff8a40, .6, { ground: true }); s.vfx.shards(ak.pos.clone().setY(.4), 20, 0x3c3844, 10, 2, { kind: 'box', size: .5 }); s.hit(.04, { power: .9 }); s.g.fx.light(ak.pos.clone().setY(1), 0xff5a1a, 10, .4, 16); });
    s.span(T.p2 - .35, T.p2, u => s.animate(ak, [[0, P.slam], [1, P.cast]], u, true));
    s.at(T.p2, () => { s.animate(ak, [[0, P.slam]], 0, true); impactFrame(s, 0, .06, 0xffd0a0); s.stop(.1); s.shake(1.4); s.flash(.22); s.sfx.boom(2.2); s.sfx.crack(); s.sfx.roar(.9);
      s.vfx.shock(stageFloor(ak.pos), 30, 0xff6a20, .9, { ground: true }); s.vfx.shock(O.clone().setY(.2), 24, 0xffb060, .9, { ground: true }); burst(s, ak.pos.clone().setY(.3), 120, [0xffd070, 0xff3a00], 15, 2.2, .4, 'disc', 12); s.hit(.06, { sfx: 'huge', power: 1.2 });
      cam(s, () => w().st.at(14, 7, -3), () => w().st.at(0, 1.2, 0), 62, .16); });
    s.every(T.fall, T.fall + 1.6, .1, () => { const a = Math.random() * 6.28, r = 3 + Math.random() * 18; s.g.fx.sparks(w().st.at(Math.cos(a) * r, -.5, Math.sin(a) * r), 4, 0xff7a20, 8); if (Math.random() < .35) s.sfx.crack(); });
    s.span(T.fall, T.cut, u => {                                                       // the vortex pulls the target to the centre
      const k = ease(u), a = u * 11, r = lerp(5.5, 0, k);
      s.v.pos.copy(w().st.at(Math.cos(a) * r, 0, Math.sin(a) * r)).setY(lerp(.3, 2.6, k)); s.v.root.rotation.y += .28; s.pose(s.v, P.hurt);
    });
    s.at(T.fall + .5, () => cam(s, () => w().st.at(-15, 6.5, -6), () => w().st.at(0, -.5, 0), 66, .3));
    s.at(T.fall + 1.55, () => cam(s, () => w().st.at(0, 34, 6), () => w().st.at(0, -2, 0), 62, .5));
    s.every(T.fall + .3, T.cut, .22, () => { s.vfx.particles({ at: w().st.at(0, 0, 0), n: 40, spread: 'implode', speed: 14, life: 1.2, colors: [0xffb050, 0xff3a00], gravity: -2, size: .35, radius: 20 }); });
    // ---- HỒI 2: Borsolino at the roof of the sky weaves the Yasakani seal; a thousand photon pillars pour in
    s.at(T.cut, () => {
      hold.sealAt = w().st.at(0, 26, -6); lx.setVisible(true); s.show(lx, true, false); s.g.fx.star(hold.sealAt.clone(), 0xfff0a0, 6, .3, 8);
      cut(s, () => w().st.at(6, 17, 14), () => w().st.at(0, 25, -6), 54); s.sfx.whoosh(.3, 3000, .2);
    });
    s.span(T.cut, T.rain0, u => { lx.pos.copy(w().st.at(0, 26 + Math.sin(u * 5) * .3, -6)); s.face(lx, O); s.animate(lx, [[0, CROSS_WRIST]], 0, true); });
    s.at(T.seal, () => {
      const at = hold.sealAt!; s.vfx.glyph(at.clone().setY(at.y + .3), 7.5, 0xffd23a, 'star', 3.2, { vertical: true, face: s.fwd.clone().multiplyScalar(-1), spin: .5 });
      s.vfx.glyph(at.clone().addScaledVector(s.fwd, 1), 5, 0xfff0a0, 'rune', 3, { vertical: true, face: s.fwd.clone().multiplyScalar(-1), spin: -.7 }); s.sfx.bell(660, 1.2); s.g.fx.light(at, 0xffe27a, 14, .8, 30);
      cam(s, () => w().st.at(2, 20, 10), () => w().st.at(0, 25.5, -6), 48, .25);
    });
    s.at(T.rain0, () => { s.sfx.beam(2, 220); s.shake(.3); cam(s, () => w().st.at(20, 21, 16), () => w().st.at(0, 3, 0), 56, .4); });
    s.every(T.rain0, T.rain1, .12, i => {
      s.hit(.011, { sfx: 'light', power: .25, flash: 0 }); const a = i * 2.39996, r = Math.sqrt((i * 7) % 100) * 1.3;
      const at = w().st.at(Math.cos(a) * r, -3, Math.sin(a) * r); s.g.fx.sparks(at.clone().setY(-2.7), 5, 0xfff0a0, 8); if (i % 3 === 0) { s.g.fx.light(at.setY(1), 0xffd070, 6, .2, 10); s.sfx.crack(); }
    });
    s.span(T.rain0, T.hold, u => { cam(s, () => { const a = .6 + u * 1.6, R0 = lerp(26, 20, u); return w().st.at(Math.cos(a) * R0, lerp(21, 12, u), Math.sin(a) * R0); }, () => w().st.at(0, 2.4, 0), lerp(56, 62, u), .6); });
    s.span(T.rain0, T.hold, u => { s.v.pos.copy(w().st.at(0, 2.6 + Math.sin(u * 14) * .12, 0)); s.v.root.rotation.y += .35; });
    s.at(T.hold, () => { s.pose(s.v, P.bound, true); s.sfx.riser(.9, 120, 1600, 'sawtooth', .12); s.grade(0xffd080, .2); });
    // ---- HỒI 3: the pincer — Borsolino as a lightning column from the sky, Akaikai's magma geyser from below
    s.at(T.dive - .35, () => cam(s, () => w().st.at(-18, 5, 15), () => w().st.at(0, 12, 0), 60, .12));
    s.at(T.dive, () => {
      lx.setVisible(false); const W = w(), t0 = W.st.clock.value, top = V(0, 66, 0), to = V(0, 3, 0);
      W.bf.add(top, to, 1.0, t0, { grow: .6, life: 2.2, color: 0xffe27a, pulse: 1.5 }); W.bf.add(top, to, 2.6, t0, { grow: .6, life: 2.2, color: 0xffb030 });
      s.sfx.thunder(1); s.sfx.beam(1.6, 400); s.shake(.5); s.g.fx.star(W.st.at(0, 40, 0), 0xffffff, 9, .3, 8);
    });
    s.at(T.erupt - .1, () => { s.animate(ak, [[0, P.slam]], 0, true); cam(s, () => w().st.at(8, 1.2, -19), () => ak.pos.clone().setY(1.5), 44, .1); s.sfx.roar(1); });
    s.every(T.erupt - .1, T.erupt + .5, .08, () => { s.shake(.4); s.g.fx.sparks(hand(ak), 4, 0xff6a20, 7); });
    s.at(T.erupt, () => { s.sfx.boom(1.5); s.vfx.shock(stageFloor(O), 22, 0xff7a20, .6, { ground: true }); s.hit(.09, { sfx: 'huge', power: 1.1 }); cam(s, () => w().st.at(-13, 4, -6), () => w().st.at(0, 14, 0), 66, .1); });
    s.at(T.hit - .2, () => cam(s, () => w().st.at(0, 3.5, 11), () => w().st.at(0, 3, 0), 38, 0));
    s.at(T.hit, () => {
      const W = w(), c = W.C.clone(); W.novaT = W.st.clock.value; W.sun.visible = false;
      impactFrame(s, 0, .1, 0xfff0c0); s.flash(.26); s.stop(.14); s.shake(1.6); s.sfx.boom(2.8); s.sfx.thunder(1); s.sfx.crack();
      W.nova.visible = true; W.rings.forEach(r => { r.visible = true; r.scale.setScalar(.01); });
      s.vfx.shock(stageFloor(O), 60, 0xffe0a0, 1.6, { ground: true }); s.g.fx.ring(c, 18, 0xffffff, .9, .1, true); s.g.fx.ring(c, 34, 0xffb050, 1.2, .1);
      burst(s, c.clone(), 520, [0xfff0c0, 0xffa030], 28, 3.2, .45, 'sphere', 4); burst(s, c.clone(), 300, [0xff5a1a, 0x401008], 18, 3, .6, 'sphere', 8);
      s.g.fx.light(c, 0xffe0a0, 20, 1, 60); s.pose(s.v, P.hurt, true); s.hit(.3, { sfx: 'huge', power: 1.8 }); s.finish({ kb: 16, up: 12 });
      cam(s, () => W.st.at(10, 7, -20), () => W.C.clone().setY(3), 60, .08);
    });
    s.at(T.hit + 1.0, () => cam(s, () => w().st.at(-18, 18, -36), () => w().st.at(0, 6, 0), 66, .9));
    s.every(T.hit + .1, T.hit + 2, .1, () => { const c = w().C, a = Math.random() * 6.28; s.g.fx.bolt(c.clone(), c.clone().add(V(Math.cos(a) * 16, Math.random() * 10 - 3, Math.sin(a) * 16)), 0xffd070, .2, .8, .1, true); });
  },
};
void joint; void easeIn; void ease; void cut;
