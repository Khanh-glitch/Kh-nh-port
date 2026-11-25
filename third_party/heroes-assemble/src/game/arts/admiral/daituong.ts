import * as THREE from 'three';
import { P, type TeamArtDef, type ArtScene } from '../director';
import { hand, joint, stageFloor } from '../blocking';
import { V, seeded, iceMaterial, magmaMaterial, cloudLayers, BeamField, hdr } from './gfx';
import { tsunami, meteorFist, iceBird, magatama } from './shapes';
import { buildMarineSet, justiceCoat, SET, type MarineSet } from './set';
import { makeStage, takeover, impactFrame, frostFloorMaterial, type Stage } from './stage';
import { KUZIN, BORSO, AKAI, who, enter, cam, cut, faceShot, SIT_KUZIN, SIT_BORSO, SIT_AKAI, LEAN_FWD, RISE, STAND_ARMS, KICK_LIGHT, FINGER_GUN, FIST_SKY, PUNCH_UP_WIND, glowBasic, additive, easeOut, easeIn, ease, seg, lerp, burst } from './common';

/**
 * LIÊN HỢP 3 — Kuzin + Borsolino + Akaikai · ĐẠI CHIẾN TRƯỜNG MARINEFORD & UY THẾ BA ĐẠI ĐÔ ĐỐC
 * Dựng bằng MarinefordField (palette, voxel, mkShip, plaza, scaffold) + pháo đài bán nguyệt, ghế bành, áo khoác Chính Nghĩa.
 * Hồi 1: ba ghế → Kuzin đứng dậy, khóa chân, dựng hai sóng thần băng.  Hồi 2: Borsolino vẽ Ngôi Sao Ánh Sáng giữa hai vách sóng rồi đá tung mục tiêu.
 * Hồi 3: Akaikai gầm — mưa Ryusei Kazan; Băng Điểu từ dưới lên; Yasakani từ ngang trời → hội tụ, sụp đổ sóng thần + quảng trường.
 */
interface W { st: Stage; set: MarineSet; waves: THREE.Mesh[]; waveMat: THREE.ShaderMaterial; clouds: ReturnType<typeof cloudLayers>; bf: BeamField; coats: { tick: (dt: number, g?: number) => void; g: THREE.Group; on: THREE.Object3D }[];
  fists: THREE.Group[]; bird: ReturnType<typeof iceBird>; birdG: THREE.Group; shackle: THREE.Mesh[]; frost: THREE.ShaderMaterial; beads: THREE.Mesh[]; V0: THREE.Vector3; hit: number; sky: ReturnType<typeof takeover> }
const T = { flash: .5, stand: 3.3, shackle: 4.25, wave: 4.7, waveUp: 6.2, bors: 6.3, star: 6.55, land: 7.9, kick: 8.1, fly: 8.25, eyes: 9.7, akStand: 10.3, red: 10.9, rain: 11.4, bird: 12.7, mag: 13.1, hit: 14.0, collapse: 14.0, hero: 17.0, end: 21.0 };
const WALL_X = 21, VIC = SET.victimZ, SKY_Y = 24;
const STAR = (() => { const c = V(0, 20, 6), R = 14, p = (k: number) => V(Math.sin(k * 1.2566) * R, Math.cos(k * 1.2566) * R, 0).add(c); return [p(0), p(2), p(4), p(1), p(3), p(0)]; })();

function build(s: ArtScene): W {
  const g = s.g, full = s.full, st = makeStage(s, V(0, 0, 0), 3), clock = st.clock, R = seeded(99);
  const sky = takeover(st, { sky: { top: 0x2a58b0, mid: 0x6aa6e6, hor: 0xf6dcb4, sun: 0xfff0c0 }, fog: 0xd8c8b0, near: 130, far: 520, hemi: 0xe1edff, ground: 0x56516a, hemiI: 1.12, sun: 0xffe7cc, sunI: 2.65 });
  const lim = g.world.limit; g.world.limit = 150; s.onExit(() => { g.world.limit = lim; });
  const set = buildMarineSet(clock, 0, full ? 'full' : 'lite'); set.root.rotation.y = 0; st.add(set.root); set.reveal = 0;
  // two curved ice tsunami (one geometry, mirrored): foam caps, razor spikes, per-plate collapse
  const waveMat = iceMaterial(clock, { foam: true, collapse: true, opacity: .8, deep: 0x0d5a9a }); waveMat.uniforms.uBlast.value = 9; waveMat.uniforms.uUp.value = 5; waveMat.uniforms.uFloor.value = -2;
  const geo = tsunami(84, 26, 5), waves: THREE.Mesh[] = [];
  for (const sx of [1, -1]) { const m = new THREE.Mesh(geo, waveMat); m.frustumCulled = false; m.position.set(sx * WALL_X, -34, 6); m.rotation.y = sx > 0 ? 0 : Math.PI; m.visible = false; st.add(m); waves.push(m); }
  waveMat.uniforms.uOrigin.value.set(0, 22, VIC);
  const clouds = cloudLayers(clock, 44, 200, full ? 3 : 2); st.add(clouds.group);
  const bf = new BeamField(clock, 80); st.add(bf.mesh);
  // Justice coats over the shoulders (chest joint), fluttering
  const coats: W['coats'] = [];
  for (const id of [KUZIN, BORSO, AKAI]) { const p = who(s, id); if (!p) continue; const c = justiceCoat(); c.group.position.set(0, .02, 0); p.rig.j.chest.add(c.group); coats.push({ tick: c.tick, g: c.group, on: p.rig.j.chest }); }
  s.onExit(() => coats.forEach(c => { c.on.remove(c.g); c.g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }));
  // Ryusei Kazan fists (shared geometry), Pheasant Beak, Yasakani beads, frost shackles
  const stone = magmaMaterial(clock, { solid: true, heat: .3, scale: .8 }), lava = magmaMaterial(clock, { heat: 1.25, scale: 1.3, glow: .8 });
  const proto = meteorFist(stone, lava, 14), fists: THREE.Group[] = [];
  for (let i = 0; i < (full ? 14 : 8); i++) { const f = proto.clone(); f.scale.setScalar(1.7 + R() * .5); f.visible = false; st.add(f); fists.push(f); }
  const iceB = iceMaterial(clock, { solid: true, opacity: .92, deep: 0x1a70b8 }), bird = iceBird(iceB, new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 3), toneMapped: false }));
  const birdG = new THREE.Group(); birdG.add(bird.group); bird.group.scale.setScalar(1.7); birdG.visible = false; st.add(birdG);
  const mg = magatama(1), beads = Array.from({ length: 10 }, (_, i) => { const m = new THREE.Mesh(mg, glowBasic(i % 2 ? 0xffd23a : 0xfff0a0, 2.6)); m.visible = false; st.add(m); return m; });
  const shackle = [-1, 1].map(sx => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0).scale(1.1, 1.5, 1.1), iceB); m.position.set(sx * .8, .6, VIC); m.scale.setScalar(.001); st.add(m); return m; });
  const frost = frostFloorMaterial(clock, V(0, 0, VIC)); const fd = new THREE.Mesh(new THREE.CircleGeometry(12, 56).rotateX(-Math.PI / 2), frost); fd.position.set(0, .08, VIC); st.add(fd); frost.uniforms.uReveal.value = 0;
  const W: W = { st, set, waves, waveMat, clouds, bf, coats, fists, bird, birdG, shackle, frost, beads, V0: st.at(0, 0, VIC), hit: -1, sky };
  st.ticks.push((dt, t) => {
    set.tick(dt); set.reveal = easeOut(seg(t, 0, .9)); coats.forEach(c => c.tick(dt, 1 + Math.sin(t) * .2));
    set.water.uniforms.uT.value = t;
    const wu = easeOut(seg(t, T.wave, T.waveUp));
    waves.forEach(m => { m.visible = wu > 0; m.position.y = lerp(-34, 0, wu); m.scale.y = lerp(.35, 1, wu); });
    if (W.hit >= 0) { const k = Math.max(0, t - W.hit - .12); waveMat.uniforms.uCollapse.value = k; waveMat.uniforms.uFade.value = 1 - seg(k, 2.6, 3.6); } else waveMat.uniforms.uCollapse.value = -1;
    frost.uniforms.uReveal.value = easeOut(seg(t, T.shackle, T.shackle + .8)) * 12; fd.visible = t < (W.hit < 0 ? 99 : W.hit + .2);
    shackle.forEach((m, i) => { const u = easeOut(seg(t, T.shackle + i * .06, T.shackle + .5)); m.scale.setScalar(Math.max(.001, u * 1.1)); m.visible = W.hit < 0 || t < W.hit + .1; });
    const red = ease(seg(t, T.red, T.red + 1.2)) * (1 - seg(t, T.collapse + 2.2, T.collapse + 4)); clouds.setRed(red); clouds.mats.forEach(m => { m.uniforms.uCore.value.set(0, 0, VIC); });
    sky.sky.mat.uniforms.uRed.value = red * .85; sky.sky.mat.uniforms.uFlash.value = Math.max(0, 1 - Math.abs(t - T.hit) * 3) * .9;
    if (red > .02) { const f = sky.fog; f.color.setHex(0xd8c8b0).lerp(new THREE.Color(0x8a2a18), red * .75); (sky.bg as THREE.Color).copy(f.color); }
    if (W.bird && birdG.visible) { const fl = Math.sin(t * 22) * .6; bird.wings[0].rotation.z = fl; bird.wings[1].rotation.z = -fl; }
  });
  return W;
}

export const daituong: TeamArtDef = {
  id: 'daituong', name: 'TAM ĐẠI TƯỚNG · MARINEFORD', vi: 'Ba ghế Đô Đốc · Sóng thần băng · Ngôi sao quang tốc · Mưa thiên thạch · Phán quyết tam nguyên tố', style: 'power',
  desc: 'Kuzin + Borsolino + Akaikai (đủ ba người): đại cảnh Marineford, sóng thần băng, ngôi sao ánh sáng, mưa Ryusei Kazan và hội tụ tam nguyên tố.',
  members: [['bangvuc'], ['quangtoc'], ['cuongnham']], strict: true,
  trigger: { kind: 'field', range: 14, radius: 14, time: .8 }, dmg: 235, dur: T.end, col: [0x8fe3ff, 0xffd23a, 0xff5a1a], authoredFinish: true,
  motif: { notes: [0, 7, 12, 19, 12, 7, 0, -5], base: 130, type: 'sawtooth' },
  script(s) {
    const kz = who(s, KUZIN)!, lx = who(s, BORSO)!, ak = who(s, AKAI)!;
    const hold = s.vars as unknown as { w?: W };
    const w = () => hold.w!;
    const at = (x: number, y: number, z: number) => w().st.at(x, y, z);
    const seat = (i: number) => at(SET.chairX[i], SET.platformY + .12, SET.chairZ + .1);
    const vic = () => at(0, 0, VIC);
    const star = (p: THREE.Vector3, col: number, sz: number, life = .2) => s.g.fx.star(p, col, sz, life, 8);

    s.at(0, () => {
      const W = hold.w = build(s);
      enter(s, kz, seat(0), at(0, 0, 40)); enter(s, ak, seat(1), at(0, 0, 40)); enter(s, lx, seat(2), at(0, 0, 40));
      s.place(s.v, vic(), seat(1)); s.pose(s.v, P.bound, true); s.face(s.v, at(0, 0, SET.chairZ));
      s.animate(kz, [[0, SIT_KUZIN]], 0, true); s.animate(lx, [[0, SIT_BORSO]], 0, true); s.animate(ak, [[0, SIT_AKAI]], 0, true);
      s.flash(.24); s.sfx.gong?.(70); s.sfx.riser(1.2, 55, 500, 'sawtooth', .1); s.sfx.boom(1);
      cut(s, () => at(0, 1.1, 17), () => at(0, 6, -32), 52);
      void W;
    });
    // ---- HỒI 1a: low-angle dolly up the steps to three seated Admirals
    s.span(.2, T.stand, u => cam(s, () => at(lerp(1.5, -1, ease(u)), lerp(1.0, 1.9, ease(u)), lerp(17, 3, ease(u))), () => at(0, lerp(5.5, 4.2, u), -29), lerp(52, 44, u), .4, 0));
    s.every(.3, T.stand, .06, () => { for (const p of [kz, ak, lx]) s.animate(p, [[0, p === kz ? SIT_KUZIN : p === ak ? SIT_AKAI : SIT_BORSO]], 0, true); });
    s.every(.4, T.stand, .5, i => { const p = [kz, lx, ak][i % 3]; const col = [0x9fe8ff, 0xffe27a, 0xff6a20][i % 3]; s.vfx.particles({ at: joint(p, 'chest').setY(joint(p, 'chest').y - .3), n: 12, spread: 'up', speed: 1.4, life: 1.6, colors: [col, 0xffffff], gravity: -.6, size: .3, turb: 1 }); });
    // ---- HỒI 1b: close on Kuzin, who rises first; frost shackles; the bay stands up as two ice tsunamis
    s.at(T.stand - .05, () => { const f = faceShot(kz, 3.0, -.9, .2); cut(s, f.pos, f.look, 34); s.sfx.ice(); });
    s.span(T.stand, T.stand + 1.2, u => { s.animate(kz, [[0, SIT_KUZIN], [.4, LEAN_FWD], [.75, RISE], [1, STAND_ARMS]], u, true); kz.pos.copy(seat(0)).setY(lerp(SET.platformY + .12, SET.platformY, ease(u))); });
    s.span(T.stand + 1.0, T.shackle, u => { const p = at(lerp(SET.chairX[0], -4, ease(u)), 0, lerp(SET.chairZ + .1, SET.chairZ + 5, ease(u))).setY(SET.platformY); kz.pos.copy(p); s.face(kz, vic()); s.animate(kz, [[0, STAND_ARMS], [1, P.palm]], u, true); });
    s.at(T.stand + 1.0, () => cam(s, () => at(-10, 2.2, -19), () => at(-2, 3.2, -25), 40, .3));
    s.at(T.shackle, () => {
      s.pose(kz, P.palm, true); s.vfx.beam(hand(kz), vic().setY(.4), .2, 0xdff8ff, 0x6ac8ff, .5, { style: 'spiral' }); s.vfx.shock(stageFloor(vic()), 12, 0xbfeaff, .8, { ground: true }); s.sfx.ice(); s.shake(.4); s.hit(.03, { power: .6 });
      burst(s, vic().setY(.3), 40, [0xffffff, 0x7fd8ff], 7, 1.4, .25, 'disc', 2);
      cam(s, () => at(5, 1.0, VIC - 7), () => at(0, 1.1, VIC), 42, .15);
    });
    s.at(T.wave - .1, () => cam(s, () => at(0, 11, 38), () => at(0, 11, -6), 66, .45));
    s.at(T.wave, () => { s.sfx.boom(1.8); s.sfx.riser(1.4, 50, 700, 'sawtooth', .13); s.shake(.9); s.vfx.shock(stageFloor(at(WALL_X, 0, 10)), 20, 0xbfeaff, 1.2, { ground: true }); s.vfx.shock(stageFloor(at(-WALL_X, 0, 10)), 20, 0xbfeaff, 1.2, { ground: true }); });
    s.every(T.wave, T.waveUp, .12, () => { s.shake(.35); for (const sx of [-1, 1]) s.g.fx.sparks(at(sx * (WALL_X - 2), 2 + Math.random() * 8, Math.random() * 40 - 14), 4, 0xdff8ff, 6); });
    s.at(T.waveUp - .6, () => cam(s, () => at(0, 4, 40), () => at(0, 15, -4), 62, .3));
    s.span(T.wave, T.bors, u => { s.animate(kz, [[0, P.palm], [1, P.palm]], u, true); });
    // ---- HỒI 2: Borsolino smirks, becomes lightning, and bounces between the two ice walls drawing a star
    s.at(T.bors - .05, () => { const f = faceShot(lx, 2.6, .8, .1); cut(s, f.pos, f.look, 32); });
    s.span(T.bors - .4, T.bors + .25, u => s.animate(lx, [[0, SIT_BORSO], [.6, LEAN_FWD], [1, RISE]], u, true));
    s.at(T.star - .1, () => { star(lx.pos.clone().setY(1.6), 0xffffff, 6, .35); s.sfx.whoosh(.3, 3200, .2); s.sfx.thunder(.5); lx.setVisible(false); lx.pos.copy(STAR[0].clone().setY(0)); cam(s, () => at(0, 15, 52), () => at(0, 20, 6), 62, .35); });
    const hopT = .21, orb = { p: STAR[0].clone() };
    s.at(T.star, () => { s.vfx.orb(() => orb.p, 1.1, 0xfff6c8, 0xffc040, 1.5, { style: 3 }); });
    s.span(T.star, T.star + hopT * 5, u => {
      const k = u * 5, i = Math.min(4, Math.floor(k)), f = k - i, a = STAR[i], b = STAR[i + 1];
      orb.p.copy(a).lerp(b, ease(f)); lx.pos.copy(orb.p).setY(orb.p.y - 1);
      if (Math.floor(k * 4) !== Math.floor((k - .03) * 4)) s.afterimage(lx, 0xffe27a, .4);
    });
    for (let i = 0; i < 5; i++) s.at(T.star + hopT * i, () => {
      const a = STAR[i], b = STAR[i + 1], W = w();
      W.bf.add(W.st.root.worldToLocal(a.clone()), W.st.root.worldToLocal(b.clone()), .32, W.st.clock.value, { grow: hopT, color: 0xffd23a, pulse: .8 });
      const wallHit = Math.abs(a.x) > 10 ? a : b; star(wallHit.clone(), 0xffffff, 7, .3); s.g.fx.light(wallHit.clone(), 0xffe27a, 10, .3, 24); s.sfx.bell(1400 + i * 180, .4); s.sfx.whoosh(.15, 3000, .1);
      s.shake(.25); s.stop(.02);
    });
    s.span(T.star, T.land, u => cam(s, () => at(Math.sin(u * 2) * 5, lerp(10, 18, u), lerp(54, 40, u)), () => at(0, 19, 6), lerp(64, 56, u), .22));
    s.at(T.land - .1, () => { lx.setVisible(true); s.show(lx, true, false); s.place(lx, at(0, 0, VIC + 2.6), vic()); s.animate(lx, [[0, KICK_LIGHT]], 0, true); star(lx.pos.clone().setY(1.5), 0xffffff, 8, .3); cut(s, () => at(8.5, 1.4, VIC + 8), () => at(0, 1.4, VIC + .5), 40); });
    s.at(T.kick, () => {
      s.animate(lx, [[0, KICK_LIGHT]], 0, true); s.slow(.28, 4.4); impactFrame(s, 0, .07, 0xffe8a0); s.stop(.1); s.shake(.9); s.flash(.2); s.sfx.crack(); s.sfx.boom(1.3);
      s.vfx.shards(vic().setY(.5), 28, 0xdff8ff, 11, 2.2, { kind: 'crystal', emissive: 0xffd060 }); s.vfx.shock(stageFloor(vic()), 14, 0xfff0a0, .6, { ground: true }); s.vfx.crescent(vic().setY(1), s.fwd.x, .4, 3.4, 0xffffff, 0xffd23a, .3, { width: .6 });
      w().shackle.forEach(m => { m.visible = false; }); s.hit(.12, { sfx: 'huge', power: 1.4 }); s.g.fx.light(vic().setY(1.2), 0xffe27a, 14, .5, 18);
    });
    s.span(T.fly, T.fly + 1.6, u => {                                                        // slow, silent ascent between the crests
      const e = easeOut(u); s.v.pos.copy(vic()).setY(lerp(.4, SKY_Y, e)); s.v.root.rotation.y += .04; s.pose(s.v, P.hurt);
      if (Math.floor(u * 14) !== Math.floor((u - .03) * 14)) s.g.fx.sparks(s.v.pos.clone(), 3, 0xfff0a0, 3);
    });
    s.span(T.fly, T.fly + 1.6, u => cam(s, () => at(Math.sin(u * 3) * 4, lerp(2, 12, u), lerp(24, 34, u)), () => s.v.pos.clone().setY(s.v.pos.y + 1), lerp(46, 52, u), .3));
    s.at(T.eyes - .3, () => { s.pose(lx, P.stand, true); });
    // ---- HỒI 3: Akaikai's eyes, the red sky, Ryusei Kazan
    s.at(T.eyes, () => { s.animate(ak, [[0, SIT_AKAI]], 0, true); const f = faceShot(ak, 1.5, 0, .06); cut(s, f.pos, f.look, 22); s.sfx.riser(.8, 80, 400, 'sawtooth', .12); s.sfx.roar(.4); s.g.fx.light(ak.pos.clone().setY(2.6), 0xff3a10, 8, .6, 8); });
    s.span(T.eyes, T.akStand, () => { s.animate(ak, [[0, SIT_AKAI]], 0, true); s.shake(.12); });
    s.span(T.akStand, T.akStand + 1.1, u => { s.animate(ak, [[0, SIT_AKAI], [.4, LEAN_FWD], [.75, RISE], [1, FIST_SKY]], u, true); ak.pos.copy(seat(1)).setY(lerp(SET.platformY + .12, SET.platformY, ease(u))); });
    s.at(T.akStand + .5, () => cam(s, () => at(0, 1.8, -17), () => at(0, 26, 0), 56, .3));
    s.at(T.red - .1, () => { s.sfx.roar(1); s.sfx.thunder(1); s.flash(.2); s.shake(.9); s.g.fx.sparks(hand(ak), 20, 0xff6a20, 12); impactFrame(s, 0, .06, 0xff4a20); });
    s.span(T.red, T.rain, () => { s.animate(ak, [[0, FIST_SKY]], 0, true); s.shake(.14); });
    s.at(T.rain - .2, () => cam(s, () => at(0, 14, 44), () => at(0, 24, 4), 60, .35));
    const nF = () => w().fists.length;
    for (let i = 0; i < 14; i++) s.at(T.rain + i * .17, () => {
      if (i >= nF()) return;
      const W = w(), f = W.fists[i], v = () => s.v.pos.clone().setY(s.v.pos.y + 1), a0 = i * 2.4, from = at(Math.cos(a0) * 16, 70 + (i % 3) * 6, VIC + Math.sin(a0) * 10);
      f.visible = true; const t0 = W.st.clock.value, dur = .55;
      s.vfx.attach(new THREE.Object3D(), dur + .15, (_k, dt) => {
        if (dt <= 0) return; const u = Math.min(1, (W.st.clock.value - t0) / dur), to = v();
        f.position.copy(from).lerp(to, easeIn(u) * .85 + u * .15); f.lookAt(to);
        if (u < 1) { s.g.fx.smoke(f.position.clone(), 2, 0x1a1210, 2, 1.1); s.g.fx.sparks(f.position.clone(), 2, 0xff7a20, 6); }
        else if (f.visible) { f.visible = false; }
      });
      s.vfx.ribbon(() => f.position.clone(), 0xff6a20, 1.6, dur + .2, { len: 14 });
    });
    for (let i = 0; i < 14; i++) s.at(T.rain + i * .17 + .55, () => {
      const p = s.v.pos.clone().setY(s.v.pos.y + 1);
      s.hit(.03, { sfx: i % 3 === 0 ? 'heavy' : 'light', power: .8 }); s.stop(.025); s.shake(.3); s.g.fx.sparks(p, 12, 0xffa040, 10); s.g.fx.light(p, 0xff6a20, 9, .2, 16);
      s.g.fx.ring(p, 3.4, 0xff9a40, .25, p.y, false); if (i % 2 === 0) s.sfx.boom(.6);
    });
    s.span(T.rain, T.bird, u => cam(s, () => at(Math.sin(u * 2.4) * 9, lerp(22, 28, u), lerp(46, 34, u)), () => s.v.pos.clone().setY(s.v.pos.y + 1), lerp(52, 46, u), .35, Math.sin(u * 6) * .02));
    s.span(T.rain, T.rain + 2.4, u => { s.v.pos.setY(SKY_Y + Math.sin(u * 10) * .3); s.pose(s.v, P.hurt); });
    // Kuzin: Pheasant Beak from the ice up; Borsolino: Yasakani no Magatama from mid-air
    s.at(T.bird - .25, () => { s.animate(kz, [[0, P.upper]], 0, true); s.sfx.ice(); s.sfx.riser(.6, 200, 1400, 'triangle', .1); });
    s.at(T.bird, () => {
      const W = w(), from = at(-5, .2, -8), t0 = W.st.clock.value, dur = .95; W.birdG.visible = true; s.pose(kz, P.upper, true);
      s.vfx.shock(stageFloor(from), 10, 0xbfeaff, .6, { ground: true }); s.sfx.crack();
      s.vfx.attach(new THREE.Object3D(), dur + .2, (_k, dt) => {
        if (dt <= 0) return; const u = Math.min(1, (W.st.clock.value - t0) / dur), to = s.v.pos.clone().setY(s.v.pos.y + .5), c = V((from.x + to.x) / 2 - 6, lerp(from.y, to.y, .35), (from.z + to.z) / 2 - 8);
        const p = from.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(to, u * u);
        const prev = W.birdG.position.clone(); W.birdG.position.copy(p); const dir = p.clone().sub(prev); if (dir.lengthSq() > 1e-6) W.birdG.lookAt(p.clone().add(dir));
        W.birdG.scale.setScalar(lerp(.7, 1.4, u));
        s.g.fx.sparks(p.clone(), 3, 0xcfefff, 5); if (u >= 1) W.birdG.visible = false;
      });
      s.vfx.ribbon(() => W.birdG.position.clone(), 0xbfeaff, 1.1, dur + .2, { len: 22 });
    });
    s.at(T.mag - .3, () => { lx.setVisible(true); s.show(lx, true, false); lx.pos.copy(at(-17, 17, 2)); s.face(lx, s.v.pos); s.animate(lx, [[0, FINGER_GUN]], 0, true); star(lx.pos.clone().setY(18.5), 0xffffff, 6, .3); s.sfx.whoosh(.2, 2800, .15); });
    s.span(T.mag - .3, T.hit, () => { const b = w().beads, c = lx.pos.clone().setY(lx.pos.y + 1.5), t = w().st.clock.value; b.forEach((m, i) => { const a = t * 6 + i / b.length * 6.283; m.visible = true; m.position.copy(w().st.root.worldToLocal(c.clone())).add(V(Math.cos(a) * 3, Math.sin(a) * 3, 0)); m.rotation.z = a + 1.57; m.scale.setScalar(.9); }); });
    s.at(T.mag, () => {
      const W = w(), a = W.st.root.worldToLocal(joint(lx, 'handL')), b = W.st.root.worldToLocal(s.v.pos.clone().setY(s.v.pos.y + 1));
      W.bf.add(a, b, 1.1, W.st.clock.value, { grow: .55, life: 1.4, color: 0xfff0a0, pulse: 1.4 }); W.bf.add(a, b, 2.8, W.st.clock.value, { grow: .55, life: 1.4, color: 0xffb030 });
      s.sfx.beam(1.4, 260); s.shake(.4); s.sfx.thunder(.8); s.g.fx.light(lx.pos.clone().setY(18), 0xffe27a, 12, .5, 28);
    });
    s.span(T.bird - .1, T.hit - .15, u => cam(s, () => at(lerp(-14, 12, ease(u)), lerp(14, 22, u), 26), () => s.v.pos.clone().setY(s.v.pos.y + 1), lerp(58, 50, u), .25, 0));
    // ---- CONVERGENCE: lava from above, ice from below, light from the side
    s.at(T.hit - .18, () => cut(s, () => at(0, SKY_Y + 3, VIC + 15), () => s.v.pos.clone().setY(s.v.pos.y + 1), 36));
    s.at(T.hit, () => {
      const W = w(), c = s.v.pos.clone().setY(s.v.pos.y + 1); W.hit = W.st.clock.value; W.set.collapse(0, VIC, 38, 0); W.fists.forEach(f => { f.visible = false; });
      impactFrame(s, 0, .1, 0xfff0d0); s.flash(.26); s.stop(.16); s.shake(1.8); s.sfx.boom(3); s.sfx.thunder(1); s.sfx.crack(); s.sfx.roar(.8); s.grade(0xffe0b0, .25);
      s.vfx.shock(c, 30, 0xfff0d0, 1.2, {}); s.vfx.shock(c, 18, 0xff6a20, 1, {}); s.vfx.shock(c, 22, 0x9fe8ff, 1.1, {}); s.g.fx.ring(c, 16, 0xffffff, .8, c.y, true); s.g.fx.ring(c, 28, 0xffb050, 1, c.y);
      burst(s, c.clone(), 420, [0xfff0c0, 0xffa030], 24, 3, .42, 'sphere', 6); burst(s, c.clone(), 300, [0xffffff, 0x7fd8ff], 20, 3, .3, 'sphere', 8); burst(s, c.clone(), 260, [0xff5a1a, 0x401008], 16, 3.4, .6, 'sphere', 9);
      s.vfx.shards(c, 36, 0xdff8ff, 18, 2.8, { kind: 'crystal', emissive: 0xff7a30 }); s.g.fx.light(c, 0xffe0a0, 22, 1, 70);
      s.pose(s.v, P.hurt, true); s.hit(.3, { sfx: 'huge', power: 2 }); s.finish({ kb: 16, up: 4 });
      for (const [col, k] of [[0xff6a20, 0], [0x9fe8ff, 1], [0xffe27a, 2]] as const) { const R = 7 + k * 2; for (let i = 0; i < 10; i++) { const th = i / 10 * 6.283 + k; W.bf.add(W.st.root.worldToLocal(c.clone()), W.st.root.worldToLocal(c.clone().add(V(Math.cos(th) * R * 3, (k - 1) * 8, Math.sin(th) * R * 3))), .25, W.st.clock.value, { grow: .2, life: 1, color: col }); } }
      cam(s, () => at(0, SKY_Y + 8, VIC + 28), () => c, 62, .1);
    });
    s.every(T.hit + .1, T.hit + 2.6, .22, () => { s.shake(.5); s.sfx.crack(); const p = at((Math.random() - .5) * 60, Math.random() * 20, VIC + (Math.random() - .5) * 40); s.g.fx.sparks(p, 8, Math.random() < .5 ? 0xdff8ff : 0xff8a30, 9); });
    s.at(T.hit + 1.0, () => cam(s, () => at(0, 20, 60), () => at(0, 5, -8), 62, 1.0));
    // ---- Epilogue: dust parts; three Admirals stand arms-crossed before the fortress
    s.at(T.hit + 2.2, () => {
      const W = w(); for (const [p, i] of [[kz, 0], [ak, 1], [lx, 2]] as const) { p.setVisible(true); enter(s, p, at(SET.chairX[i] * 1.1, SET.platformY, SET.chairZ + 3.4), at(0, 0, 60)); s.animate(p, [[0, STAND_ARMS]], 0, true); }
      W.set.chairs.forEach(c => { c.visible = false; }); cut(s, () => at(0, 1.2, 10), () => at(0, 8, -30), 54);
    });
    s.span(T.hit + 2.2, T.end, u => { for (const p of [kz, ak, lx]) s.animate(p, [[0, STAND_ARMS]], 0, true); cam(s, () => at(0, lerp(1.2, 2.6, ease(u)), lerp(10, -6, ease(u))), () => at(0, lerp(8, 6, u), -30), lerp(54, 48, u), 0); });
    s.every(T.hit + 2.4, T.end - .5, .5, () => { s.g.fx.smoke(at((Math.random() - .5) * 40, 1, VIC + (Math.random() - .5) * 20), 3, 0x8a8478, 2, 2); });
  },
};
void iceMaterial; void additive; void PUNCH_UP_WIND; void cam;
