import * as THREE from 'three';
import { P, type TeamArtDef, type ArtScene } from '../director';
import { hand, joint, stageFloor } from '../blocking';
import { toonGrad } from '../../rig';
import { V, seeded, iceMaterial, magmaMaterial, hdr, SplitScreen } from './gfx';
import { hexPillar, spire, iceCore, voronoiBlock, withCells, mastiffHead } from './shapes';
import { makeStage, takeover, impactFrame, abyssMaterial, frostFloorMaterial, type Stage } from './stage';
import { KUZIN, AKAI, who, enter, cam, cut, faceShot, faceDir, STAND_ARMS, PUNCH_UP_WIND, easeOut, ease, seg, lerp, cl, burst } from './common';

/**
 * LIÊN HỢP ĐÔI 1 — Kuzin + Akaikai · ĐỊA NGỤC BĂNG HỎA (Punk Hazard Cataclysm)
 * Nhân: Kuzin & Akaikai xé đôi mặt đất → mục tiêu bị giam trên cột đá giữa vực.
 * Quả : Kuzin phong cả mục tiêu vào khối tinh thể giòn cực đại → Inugami Guren của Akaikai đâm xuyên → Sốc Nhiệt (Voronoi).
 */
interface W { st: Stage; split?: SplitScreen; block: THREE.Group; blockMat: THREE.ShaderMaterial; mast: THREE.Group; jaw: THREE.Group; bridge: THREE.Mesh; lid: THREE.Mesh;
  abyss: ReturnType<typeof abyssMaterial>; iceFloor: THREE.ShaderMaterial; lavaFloor: THREE.ShaderMaterial; towers: { g: THREE.Object3D; t0: number; h: number }[]; chasm: THREE.Object3D[];
  hit: number; brittle: number; C: THREE.Vector3 }

const T = { stomp: 1.9, open: 2.0, slide0: 3.35, touch: 4.85, brittle: 6.55, orbit: 6.65, punch: 7.5, impact: 8.1, end: 11.8 };

function build(s: ArtScene, O: THREE.Vector3): W {
  const st = makeStage(s, O), clock = st.clock, R = seeded(41), full = s.full;
  takeover(st, { sky: { top: 0x0a1030, mid: 0x4a2a62, hor: 0xe07a4c, sun: 0xff9a60 }, fog: 0x3a2438, near: 70, far: 320, hemi: 0x9db4ff, ground: 0x6a2a20, hemiI: 1.0, sun: 0xffd2b0, sunI: 2.1 });
  const stone = new THREE.MeshToonMaterial({ color: 0x3c3844, gradientMap: toonGrad() });
  const base = new THREE.Mesh(new THREE.RingGeometry(8.4, 120, 72, 1).rotateX(-Math.PI / 2), stone); st.add(base);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48).rotateX(-Math.PI / 2), stone); lid.position.y = .02; st.add(lid);
  const island = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 12, 28, 1, false).translate(0, -6, 0), stone); island.position.y = -.01; st.add(island);

  // chasm: depth-darkened walls whose cracks glow cyan (ice side) / orange (lava side) + a glowing bed
  const abyss = abyssMaterial(clock, 11, () => new THREE.Matrix4());
  const wallOut = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 12, 56, 1, true).translate(0, -6, 0), abyss.mat);
  const wallIn = new THREE.Mesh(new THREE.CylinderGeometry(4.42, 4.92, 12, 36, 1, true).translate(0, -6, 0), abyss.mat);
  const bed = new THREE.Mesh(new THREE.RingGeometry(4.9, 8.4, 40, 1).rotateX(-Math.PI / 2).translate(0, -11.4, 0), abyss.mat);
  const chasm = [wallOut, wallIn, bed]; chasm.forEach(o => { o.visible = false; st.add(o); });
  abyss.mat.uniforms.uOpen.value = 0;

  // two territories (radial reveal from the chasm rim)
  const iceFloor = frostFloorMaterial(clock, O);
  const half = (sx: number) => new THREE.RingGeometry(8.4, 120, 64, 1, sx > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
  const iceMesh = new THREE.Mesh(half(-1).rotateX(-Math.PI / 2), iceFloor); iceMesh.position.y = .03; st.add(iceMesh);
  const lavaFloor = magmaMaterial(clock, { floor: true, heat: .55, scale: .2, flow: .25, radius: 120, glow: .3 });
  lavaFloor.uniforms.uCenter.value.copy(O); lavaFloor.uniforms.uReveal.value = 0; iceFloor.uniforms.uReveal.value = 0;
  const lavaMesh = new THREE.Mesh(new THREE.RingGeometry(8.4, 120, 64, 12, -Math.PI / 2, Math.PI), lavaFloor); lavaMesh.rotation.x = -Math.PI / 2; lavaMesh.position.y = .03; st.add(lavaMesh);

  // polygonal crystal towers leaning outward (left) and basalt/lava spires (right)
  const towers: W['towers'] = [];
  const iceMat = iceMaterial(clock, { solid: true, opacity: .88 });
  const lavaRock = magmaMaterial(clock, { solid: true, heat: .28, scale: .8 });
  const nT = full ? 28 : 14, nL = full ? 18 : 9;
  for (let i = 0; i < nT; i++) {
    const x = -(15 + R() * 52), z = (R() - .5) * 74, h = 5 + R() * 14, r = .9 + R() * 1.5;
    const g = new THREE.Group(), m = new THREE.Mesh(hexPillar(r, h), iceMat); m.rotation.y = R() * 3; g.add(m);
    g.position.set(x, 0, z); g.rotation.z = .14 + R() * .4; g.scale.y = 0; st.add(g);
    towers.push({ g, t0: T.open + .1 + Math.hypot(x, z) * .011 + R() * .2, h });
    if (R() < .5) { const sg = new THREE.Group(), sm = new THREE.Mesh(spire(6, R).scale(r * .9, h * .55, r * .9), iceMat); sg.add(sm); sg.position.set(x + (R() - .5) * 3, 0, z + (R() - .5) * 3); sg.rotation.z = .5 + R() * .4; sg.scale.y = 0; st.add(sg); towers.push({ g: sg, t0: T.open + .3 + Math.hypot(x, z) * .011, h: 1 }); }
  }
  for (let i = 0; i < nL; i++) {
    const x = 14 + R() * 52, z = (R() - .5) * 74, h = 4 + R() * 11, r = 1 + R() * 1.6;
    const g = new THREE.Group(), m = new THREE.Mesh(spire(5, R, .65, R() - .5).scale(r * 1.8, h, r * 1.8), lavaRock); m.rotation.y = R() * 3; g.add(m);
    g.position.set(x, 0, z); g.rotation.z = -(.1 + R() * .3); g.scale.y = 0; st.add(g); towers.push({ g, t0: T.open + .15 + Math.hypot(x, z) * .011 + R() * .2, h: 1 });
  }
  // ice bridge Kuzin slides over to reach the island
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.6, .5, 3.2), iceMaterial(clock, { solid: true, opacity: .9 })); bridge.position.set(-6.4, -.1, 0); bridge.scale.x = 0; bridge.visible = false; st.add(bridge);

  // the entombing crystal: a real Voronoi block + budding crystals; every cell shares the COLLAPSE shader
  const blockMat = iceMaterial(clock, { collapse: true, opacity: .84 });
  const block = new THREE.Group();
  block.add(new THREE.Mesh(voronoiBlock([2.7, 3.7, 2.7], full ? 56 : 28, 11), blockMat), new THREE.Mesh(withCells(iceCore(R, 2.3, 3.0), 1, R), blockMat));
  block.position.set(0, 3.6, 0); block.scale.setScalar(.001); block.visible = false; st.add(block);
  blockMat.uniforms.uOrigin.value.copy(st.at(0, 3.6, 0)); blockMat.uniforms.uBlast.value = 17; blockMat.uniforms.uUp.value = 9;

  // Inugami Guren: mastiff head of molten stone
  const stoneM = magmaMaterial(clock, { solid: true, heat: .3, scale: .9 }), lavaM = magmaMaterial(clock, { heat: 1.2, scale: 1.3, glow: .7 });
  const glow = new THREE.MeshBasicMaterial({ color: hdr(0xffe39a, 3), toneMapped: false }), fang = magmaMaterial(clock, { solid: true, heat: .22, scale: 2 });
  const { group: mast, jaw } = mastiffHead(stoneM, lavaM, glow, fang); mast.scale.setScalar(1.6); mast.visible = false; st.root.add(mast);

  const W: W = { st, block, blockMat, mast, jaw, bridge, lid, abyss, iceFloor, lavaFloor, towers, chasm, hit: -1, brittle: 0, C: st.at(0, 3.4, 0) };
  if (!s.g.headless && s.g.renderer) { W.split = new SplitScreen(s, clock, full ? 640 : 384); s.g.scene.add(W.split.quad); }

  st.ticks.push((dt, t) => {
    abyss.setFrame(st.root);
    const k = easeOut(seg(t, T.open, T.open + 1.25));
    iceFloor.uniforms.uReveal.value = k * 110; lavaFloor.uniforms.uReveal.value = k * 110;
    abyss.mat.uniforms.uOpen.value = seg(t, T.open, T.open + .5);
    lid.visible = t < T.open; chasm.forEach(o => { o.visible = t >= T.open; });
    for (const w of towers) { const u = easeOut(seg(t, w.t0, w.t0 + .55)); w.g.scale.y = u || .0001; w.g.visible = u > 0; }
    // block: grows when frozen, creaks, then cooks and bursts apart
    if (t >= T.touch) {
      const g = easeOut(seg(t, T.touch, T.touch + .38)); block.visible = true; block.scale.setScalar(Math.max(.001, g * (1 + Math.sin(t * 40) * .004 * g)));
      blockMat.uniforms.uCrack.value = ease(seg(t, T.touch + .5, T.brittle));
    }
    if (W.hit >= 0) { blockMat.uniforms.uCollapse.value = Math.max(0, t - W.hit); blockMat.uniforms.uHeat.value = Math.min(1, (t - W.hit) * 2.2); blockMat.uniforms.uFade.value = 1 - seg(t, W.hit + 2.4, W.hit + 3.4); }
    // breath + embers
    if (t < T.stomp && Math.floor(t * 9) !== Math.floor((t - dt) * 9)) {
      const kz = who(s, KUZIN), ak = who(s, AKAI);
      if (kz) s.vfx.particles({ at: kz.rig.mouth.getWorldPosition(V()), n: 12, spread: 'cone', dir: faceDir(kz), speed: 2.4, life: 1.3, colors: [0xdff8ff, 0x6ac8ff], gravity: -.6, size: .26, turb: 1 });
      if (ak) s.vfx.particles({ at: joint(ak, 'chest').setY(joint(ak, 'chest').y + .5), n: 12, spread: 'up', speed: 2.6, life: 1.6, colors: [0xff5a1a, 0x401008], gravity: -3, size: .34, turb: 1.2 });
    }
    if (t > T.open + 1 && t < T.end && Math.floor(t * 3) !== Math.floor((t - dt) * 3)) {
      const p = st.at(14 + Math.random() * 40, 0, (Math.random() - .5) * 50); s.vfx.pillar(p, .7, 5 + Math.random() * 7, 0xffb050, 0xff3a00, .8, 'fire');
      const q = st.at(-(14 + Math.random() * 40), 0, (Math.random() - .5) * 50); s.vfx.particles({ at: q.setY(.5), n: 14, spread: 'up', speed: 3, life: 2, colors: [0xffffff, 0x9fe8ff], gravity: 1.2, size: .22 });
    }
    // split-screen live feeds: Kuzin's frosted breath (left) and Akaikai's heat-warped glare (right)
    const sp = W.split;
    if (sp) {
      sp.on = t < 1.62; sp.amount = t < .12 ? t / .12 : 1 - seg(t, 1.5, 1.62);
      const kz = who(s, KUZIN), ak = who(s, AKAI);
      if (sp.on && kz && ak) { const a = faceShot(kz, 1.9, .55, .05), b = faceShot(ak, 2.1, -.5, .08); sp.update({ from: a.pos(), at: a.look(), fov: 30 }, { from: b.pos(), at: b.look(), fov: 30 }); }
      else sp.quad.visible = false;
    }
  });
  s.onExit(() => W.split?.dispose());
  return W;
}

export const bangho: TeamArtDef = {
  id: 'bangho', name: 'ĐỊA NGỤC BĂNG HỎA · PUNK HAZARD', vi: 'Băng khóa lõi tinh thể · Chó ngao dung nham · Sốc nhiệt', style: 'power',
  desc: 'Kuzin + Akaikai: chia đôi địa chất, đóng băng giòn cực đại rồi Inugami Guren gây sốc nhiệt.', members: [['bangvuc'], ['cuongnham']],
  trigger: { kind: 'field', range: 13, radius: 13, time: .6 }, dmg: 168, dur: T.end, col: [0x8fe3ff, 0xff5a1a, 0x08060c], authoredFinish: true,
  motif: { notes: [0, 3, 7, 12, 6, 13], base: 174, type: 'sawtooth' },
  script(s) {
    const kz = who(s, KUZIN)!, ak = who(s, AKAI)!, O = s.origin.clone().setY(0);
    const hold = s.vars as unknown as { w?: W };
    const w = () => hold.w!;
    const KZ = (x = -10, z = -3) => hold.w!.st.at(x, 0, z), AK = (x = 10, z = -3) => hold.w!.st.at(x, 0, z);
    const star = (p: THREE.Vector3, col: number, sz: number, life = .18) => s.g.fx.star(p, col, sz, life, 6);

    s.at(0, () => {
      hold.w = build(s, O);
      enter(s, kz, KZ(), O); enter(s, ak, AK(), O);
      s.place(s.v, O, kz.pos); s.pose(s.v, P.bound, true);
      s.animate(kz, [[0, STAND_ARMS]], 0, true); s.animate(ak, [[0, STAND_ARMS]], 0, true);
      cut(s, () => w().st.at(0, 5, -26), () => w().st.at(0, 1.6, 0), 52);        // under the split-screen
      s.sfx.riser(.9, 70, 500, 'sawtooth', .1);
    });
    // ---- HỒI 1a: split-screen face-off (0 → 1.55); the feed pose breathes
    s.span(0, T.stomp - .3, u => { const k = Math.sin(u * 6) * .02; s.animate(kz, [[0, { ...STAND_ARMS, head: [.1 + k, 0, 0] }]], 0, true); s.animate(ak, [[0, { ...STAND_ARMS, head: [-.05 + k, 0, 0] }]], 0, true); });
    s.at(1.45, () => cut(s, () => w().st.at(0, .35, -3), () => w().st.at(0, .6, 3), 96));   // hard cut to the floor, then…
    s.at(1.56, () => cam(s, () => w().st.at(0, 44, -24), () => w().st.at(0, 0, 0), 56, .1));   // …zoom-out whip to the aerial overview
    // anticipation → stomp (Kuzin first, Akaikai a beat later)
    s.span(1.55, 2.0, u => s.animate(kz, [[0, STAND_ARMS], [.5, P.kickR], [.78, P.kickR], [1, P.slam]], u, true));
    s.span(1.6, 2.1, u => s.animate(ak, [[0, STAND_ARMS], [.5, P.kickR], [.78, P.kickR], [1, P.slam]], u, true));
    s.at(T.stomp, () => { const p = stageFloor(kz.pos); s.vfx.shock(p, 16, 0xbfeaff, .7, { ground: true }); burst(s, p, 50, [0xffffff, 0x7fd8ff], 12, 1.6, .3, 'ring'); s.sfx.ice(); s.shake(.5); s.g.fx.light(p.clone().setY(1), 0x8fe3ff, 10, .4, 16); });
    s.at(T.open, () => {
      const p = stageFloor(ak.pos); s.vfx.shock(p, 18, 0xff8a40, .8, { ground: true }); burst(s, p, 60, [0xffd070, 0xff3a00], 14, 1.8, .34, 'ring');
      s.shake(.9); s.flash(.2); s.stop(.07); s.sfx.boom(1.5); s.sfx.crack();
      s.vfx.shards(O.clone().setY(.5), 30, 0x4c4854, 11, 2.2, { kind: 'box', size: .5 });
      s.pose(s.v, P.hurt, true); s.hit(.03, { power: .8 });
      cam(s, () => w().st.at(14, 22, -30), () => w().st.at(0, 0, 0), 54, .35);
    });
    s.every(T.open, T.open + 1.2, .12, () => s.g.fx.sparks(O.clone().setY(.3).add(V((Math.random() - .5) * 8, 0, (Math.random() - .5) * 8)), 4, Math.random() < .5 ? 0xffb050 : 0xbfeaff, 7));

    // ---- HỒI 2: Kuzin slides across a growing ice bridge (low tracking), freezes the target
    s.at(T.slide0 - .15, () => { const b = w().bridge; b.visible = true; s.sfx.whoosh(.3, 900, .2); });
    s.span(T.slide0, T.touch, u => {
      const e = ease(u), x = lerp(-10, -3.4, e), p = KZ(x, lerp(-3, -.2, e)); kz.pos.copy(p); s.face(kz, O);
      w().bridge.scale.x = Math.min(1, e * 1.7 + .05);
      s.animate(kz, [[0, P.lean], [.45, P.punchR], [1, P.palm]], u, true);
      if (Math.floor(u * 22) !== Math.floor((u - .02) * 22)) { s.g.fx.sparks(p.clone().setY(.1), 3, 0xcfefff, 4); s.vfx.particles({ at: p.clone().setY(.2), n: 8, spread: 'disc', speed: 2.5, life: 1, colors: [0xffffff, 0x8fe3ff], gravity: -.4, size: .2 }); }
    });
    s.at(T.slide0, () => cam(s, () => kz.pos.clone().addScaledVector(s.fwd, -2.3).addScaledVector(s.right, -2.1).setY(.5), () => kz.pos.clone().addScaledVector(s.right, 3.2).setY(1.15), 70, .18));
    s.at(T.touch - .5, () => cam(s, () => w().st.at(-6.5, 1.2, -5), () => w().st.at(0, 1.4, 0), 44, .12));
    s.at(T.touch, () => {
      s.pose(s.v, P.bound, true); s.vfx.shock(stageFloor(O), 9, 0xc5f1ff, .5, { ground: true }); s.vfx.shards(O.clone().setY(1), 28, 0xdff6ff, 10, 1.6, { kind: 'crystal', emissive: 0x4ab0e0 });
      s.sfx.ice(); s.shake(.45); s.flash(.16); s.hit(.12, { power: 1, sfx: 'heavy' }); s.g.fx.light(O.clone().setY(3), 0x9fe8ff, 12, .5, 14);
    });
    s.every(T.touch + .4, T.brittle, .22, i => { s.hit(.012, { sfx: 'light', power: .25, flash: 0 }); if (i % 2 === 0) s.sfx.ice(); });
    s.span(T.touch + .4, T.brittle, u => { const c = w().C; cam(s, () => c.clone().add(V(Math.cos(2.4 - u * .4) * lerp(15, 11.5, u), 1.8 + u, Math.sin(2.4 - u * .4) * lerp(15, 11.5, u))), () => c, lerp(46, 38, u), 0); });
    // maximal brittleness → bullet time + inverted impact frame, camera swings 180° to the lava side
    s.at(T.brittle, () => { impactFrame(s, 0, .08); s.slow(.28, 3.6); s.sfx.bell(1100, 1.2); s.flash(.2); s.pose(ak, PUNCH_UP_WIND, true); });
    s.span(T.orbit, T.punch, u => {
      const c = w().C, a = Math.PI - ease(u) * Math.PI, R0 = lerp(14, 20, u);
      const cx = s.right.clone().multiplyScalar(Math.cos(a) * R0).addScaledVector(s.fwd, Math.sin(a) * R0 * .45);
      s.cam({ pos: () => c.clone().add(cx).setY(2.6 + Math.sin(u * Math.PI) * 1.8), look: () => c.clone().setY(2.8), fov: lerp(40, 48, u), blend: 0, roll: Math.sin(u * Math.PI) * .05 });
      s.animate(ak, [[0, PUNCH_UP_WIND], [1, PUNCH_UP_WIND]], u, true);
      if (Math.floor(u * 18) !== Math.floor((u - .03) * 18)) s.g.fx.sparks(hand(ak), 3, 0xff8a30, 5);
    });
    s.at(T.punch, () => {
      s.pose(ak, P.punchR, true); s.sfx.roar(.9);
      const m = w().mast, from = hand(ak), to = w().C.clone(); m.visible = true; m.position.copy(from); m.scale.setScalar(.6);
      const t0 = s.t;
      s.vfx.attach(new THREE.Object3D(), T.impact - T.punch + .1, (_k, dt) => {
        if (dt <= 0) return;
        const u = cl((w().st.clock.value - t0) / (T.impact - T.punch)), e = easeOut(u);
        m.position.copy(from).lerp(to, e * e * (3 - 2 * e)).y += Math.sin(u * Math.PI) * 1.4;
        m.scale.setScalar(lerp(.6, 1.7, easeOut(u))); m.lookAt(to); w().jaw.rotation.x = lerp(.15, .85, easeOut(seg(u, 0, .7)));
        if (u < 1) { s.g.fx.smoke(m.position.clone(), 2, 0x2a1008, 2, 1); s.g.fx.sparks(m.position.clone(), 3, 0xff8a30, 7); }
      });
      s.vfx.ribbon(() => w().mast.position.clone(), 0xff7a20, 1.5, .55, { len: 20 });
      cam(s, () => w().st.at(15.5, 3.0, -3.6), () => w().C.clone().setY(2.6), 50, .2);
    });
    // ---- HỒI 3: THERMAL SHOCK
    s.at(T.impact, () => {
      const W = w(), c = W.C.clone(); W.hit = W.st.clock.value; W.mast.visible = false;
      impactFrame(s, 0, .09, 0xffe0c0); s.flash(.26); s.stop(.12); s.shake(1.4); s.sfx.boom(2.4); s.sfx.crack(); s.sfx.thunder(1);
      s.vfx.shock(stageFloor(O), 34, 0xffa060, 1.1, { ground: true }); s.vfx.shock(c, 20, 0xffffff, .7, { flat: false });
      s.g.fx.ring(c, 11, 0xfff0d0, .6, .1, true); s.g.fx.ring(stageFloor(O), 26, 0xff7a30, .9);
      s.vfx.particles({ at: c.clone(), n: 280, spread: 'sphere', speed: 10, life: 3.4, colors: [0xffffff, 0x9aa4b0], gravity: -2.5, size: 1.5, turb: 1.5 });
      s.vfx.particles({ at: c.clone(), n: 160, spread: 'sphere', speed: 18, life: 2, colors: [0xffd070, 0xff3300], gravity: 6, size: .4 });
      s.vfx.shards(c, 40, 0xcfeaff, 17, 2.6, { kind: 'crystal', emissive: 0xff5010 });
      s.g.fx.light(c, 0xff7a30, 16, .9, 28);
      s.pose(s.v, P.hurt, true); s.hit(.36, { sfx: 'huge', power: 1.6 });
      s.finish({ kb: 14, up: 9 });
      cam(s, () => W.st.at(8, 6, -17), () => W.C.clone().setY(3), 56, .12);
    });
    s.every(T.impact + .05, T.impact + 1.5, .06, i => { const c = w().C, a = Math.random() * 6.28, b = c.clone().add(V(Math.cos(a) * (6 + Math.random() * 5), (Math.random() - .3) * 5, Math.sin(a) * (6 + Math.random() * 5))); s.g.fx.bolt(c.clone().add(V(0, Math.random() * 2, 0)), b, i % 2 ? 0xff2a08 : 0x4a0008, .22, .8, .09, true); });
    s.every(T.impact + .2, T.impact + 2.2, .35, () => { const c = w().C; s.g.fx.sparks(c.clone().add(V((Math.random() - .5) * 8, Math.random() * 4, (Math.random() - .5) * 8)), 6, 0xff7a30, 6); });
    s.at(T.impact + 1.6, () => cam(s, () => w().st.at(12, 11, -22), () => w().st.at(0, 3, 0), 60, .8));
    s.at(T.impact + 2.3, () => { s.sfx.whoosh(.2, 400, .4); });
  },
};
void iceMaterial;
