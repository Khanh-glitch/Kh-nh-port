import * as THREE from 'three';
import { hand } from '../blocking';
import { P, type ArtScene } from '../director';
import { hush, V } from '../kit';
import { PAL } from './shaders';
import { Susanoo } from './susanoo';
import { meteor, type Meteor } from './meteor';
import { mangekyo, pillar, fissure, rift, chunks } from './ground';

/**
 * NGUYỆT THẦN · SONG TINH LẠC — remastered 3v3 Ultimate of Madora.
 * Same trigger (mark, 30 range, 3.8 radius, 1.2 s), same 110 damage, same hit/finish contract as the original;
 * only the staging changed. Shot list (t in seconds of the cinematic):
 *   0.00  KẾT ẤN        eye-seal blooms under Madora, moonlight chains bind the foe            (low cam behind Madora)
 *   0.60  TRIỆU HỒI     chakra column splits the sky, Susanoo's bones climb out of the earth   (very low cam, tilts up)
 *   1.50  KHOÁC GIÁP    armour condenses over the skeleton, eyes ignite                       (same cam, rises)
 *   2.40  RÚT KIẾM      the planted sword rips out of the ground, face close-up                 (low front cam)
 *   3.05  TRẢM          overhead cut; blade crosses the ground exactly at the foe             (wide side cam, hit-stop)
 *   3.95  THIÊN NGẠI    sword to the sky, first star falls                                      (low cam looks up)
 *   4.75  CHẤN TINH     the second, larger star                                                 (Susanoo's-eye wide cam)
 *   6.45  TẬN THẾ       impact, dome, craters, finisher                                         (pull-back crane)
 */
export const MADORA_DUR = 7.6;

interface St { su?: Susanoo; m1?: Meteor; m2?: Meteor; M: THREE.Vector3; S: THREE.Vector3; lite: boolean }

export function madoraScript(s: ArtScene) {
  const { c, v, col } = s, g = s.g, vfx = s.vfx, time = g.fx.timeU, F = s.fwd, O = s.origin;
  const st = s.vars as unknown as St;
  const at = (base: THREE.Vector3, f: number, r: number, y: number) => base.clone().addScaledVector(F, f).addScaledVector(s.right, r).setY(y);
  const yaw = Math.atan2(F.x, F.z);
  const n = (x: number) => st.lite ? Math.max(1, Math.ceil(x / 2)) : x;
  const lerp = THREE.MathUtils.lerp, cl = THREE.MathUtils.clamp;

  // ======================================================================= 0.00 KẾT ẤN
  s.at(0, () => {
    st.lite = !g.post.cinematic;
    st.M = at(O, -9.5, 0, 0);
    hush(s, PAL.indigo, 0.62); g.darkA = 0.5; g.post.barsTarget = 1;
    s.pose(v, P.bound); s.place(c, st.M, O); s.pose(c, P.charge);
    // the seal under Madora, the binding seal under the foe, four moonlight chains
    mangekyo(vfx, st.M.clone().setY(0), 8.5, 5.4, time, PAL.cyan, PAL.lilac);
    mangekyo(vfx, O.clone().setY(0), 5.4, 3.5, time, PAL.violet, PAL.indigo);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.6, p = O.clone().add(V(Math.cos(a) * 5, 0.1, Math.sin(a) * 5));
      vfx.beam(p, s.vpos(1.2), 0.09, PAL.ice, PAL.violet, 3.0, { style: 'light' });
    }
    s.cam({ pos: () => at(st.M, -4.8, 2.6, 1.1), look: () => at(st.M, 5, 0, 2.5), fov: 54, blend: 0.3 });
    s.sfx.bell(330, 2.6); s.sfx.riser(0.9, 120, 900, 'sawtooth', 0.1);
  });
  // Madora's eyes flare as the pose opens: Mangekyō ignition
  s.at(0.45, () => {
    s.pose(c, P.cast);
    const head = () => c.pos.clone().setY(c.pos.y + 1.75).addScaledVector(F, 0.3);
    vfx.orb(head, 0.55, PAL.ice, PAL.violet, 0.8, { style: 0, grow: 0.2 });
    vfx.particles({ at: head(), n: n(80), spread: 'implode', radius: 3, life: 0.5, colors: [PAL.ice, PAL.lilac], size: 0.12 });
    g.fx.light(head(), PAL.violet, 18, 0.6, 14); s.flash(0.35);
  });

  // ======================================================================= 0.60 TRIỆU HỒI
  s.at(0.6, () => {
    pillar(vfx, st.M.clone().setY(0), 2.2, 80, 2.2, time, PAL.cyan, PAL.lilac);
    pillar(vfx, st.M.clone().setY(0), 4.2, 46, 1.7, time, PAL.violet, PAL.indigo);
    vfx.shock(st.M.clone().setY(0.1), 16, PAL.cyan, 0.9, { ground: true });
    vfx.shock(st.M.clone().setY(0.1), 24, PAL.lilac, 1.3, { ground: true });
    g.world.deform(st.M.x, st.M.z, 20, 0.5, 1.6, 'ring');
    vfx.particles({ at: st.M.clone().setY(0.3), n: n(160), spread: 'ring', radius: 5, speed: 7, life: 1.3, colors: [PAL.ice, PAL.lilac], size: 0.2, gravity: -3, swirl: 1.8 });
    vfx.shards(st.M.clone().setY(0.4), 46, 0x4a3a7a, 11, 2.4, { kind: 'crystal', emissive: PAL.lilac, size: 1.8, up: 1.1 });
    s.shake(0.8); s.flash(0.5); s.sfx.rumble(2.4, 0.5);
    // Susanoo, planted behind Madora so the final cut crosses the ground at the foe
    const su = st.su = new Susanoo(time, { light: st.lite, yaw });
    const cut = su.measure('slash').cross.clone(); cut.applyAxisAngle(V(0, 1, 0), yaw);
    st.S = O.clone().sub(cut).setY(0);
    su.place(st.S.x, 0, st.S.z);
    vfx.attach(su.root, MADORA_DUR + 1, (_k, dt) => su.update(dt, time.value));
    // Keep the human-scale silhouette at the foot of the rising figure.
    s.cam({
      pos: () => at(st.S, -15, 15, 3 + cl((s.t - 0.9) / 1.6, 0, 1) * 3),
      look: () => at(st.S, 2, 0, 4 + cl((s.t - 0.9) / 1.5, 0, 1) * 8),
      fov: 64, blend: 0.45,
    });
  });
  s.span(0.9, 2.1, u => { const su = st.su; if (!su) return; su.rise(u); su.setForm(Math.min(1, u * 1.15), 0); });
  s.span(1.5, 2.5, u => { const su = st.su; if (!su) return; su.setForm(1, u); });
  s.at(0.95, () => {
    vfx.shock(st.S.clone().setY(0.1), 22, PAL.cyan, 1.0, { ground: true });
    fissure(vfx, st.S, 17, 2.6, PAL.ice, PAL.cyan, 11);
    chunks(vfx, st.S.clone().setY(0.4), { n: n(16), speed: 13, size: 1.3, life: 3.2, spread: 3 });
    g.world.deform(st.S.x, st.S.z, 12, 0.9, 2.4, 'dent'); s.shake(0.7); s.sfx.stone();
  });
  s.every(1.0, 2.2, 0.16, () => {   // earth and chakra spilling off the rising frame
    const p = st.S.clone().add(V((Math.random() - 0.5) * 9, 0.3, (Math.random() - 0.5) * 9));
    vfx.particles({ at: p, n: n(26), spread: 'up', speed: 9, life: 1.0, colors: [PAL.ice, PAL.lilac], size: 0.22, gravity: -2 });
  });
  s.at(1.35, () => { s.pose(c, P.cross); });
  s.at(2.25, () => { st.su?.eyeGlow(1); st.su?.flash(0.7); s.flash(0.55); s.sfx.roar(1.2); g.fx.light(st.su!.eye(), PAL.cyan, 40, 0.6, 40); });
  s.span(2.25, 2.6, u => st.su?.flash(0.7 * (1 - u)));

  // ======================================================================= 2.40 RÚT KIẾM
  s.at(2.4, () => {
    const su = st.su!; su.go('ready');
    const p = su.hand().setY(0.2);
    fissure(vfx, p, 11, 2.0, PAL.ice, PAL.cyan, 9);
    chunks(vfx, p, { n: n(12), speed: 11, size: 1.1, life: 2.6, spread: 2 });
    vfx.shock(p, 12, PAL.cyan, 0.6, { ground: true });
    s.shake(0.55); s.sfx.whoosh(0.6, 500, 0.5); s.sfx.gong(58);
    s.cam({ pos: () => su.eye().addScaledVector(F, 7).addScaledVector(s.right, 12).setY(su.eye().y - 6), look: () => su.eye().setY(su.eye().y - 1.5), fov: 48, blend: 0.18 });
  });

  // ======================================================================= 3.05 TRẢM
  s.at(2.95, () => {
    s.pose(c, P.slashHigh);
    const su = st.su!;
    vfx.ribbon(() => su.tip(), PAL.cyan, 2.6, 1.0, { len: 30, up: V(0, 0, 1) });
    vfx.ribbon(() => su.bladeMid(), PAL.ice, 1.4, 0.8, { len: 22, up: V(0, 0, 1) });
    s.sfx.riser(0.45, 80, 700, 'sawtooth', 0.14);
  });
  s.at(3.0, () => {
    const su = st.su!; su.go('slash');
    s.cam({ pos: () => at(O, -12, 34, 10), look: () => at(O, -11, 0, 8), fov: 60, blend: 0.14 });
  });
  s.at(3.08, () => s.pose(c, P.slashDown));
  s.at(3.42, () => {
    const su = st.su!;
    s.flash(0.9); s.stop(0.13); s.shake(1.1); su.kick(1); su.flash(0.8);
    s.hit(0.22, { sfx: 'huge', power: 1.5 });
    vfx.crater(O.clone(), 7, 0x120c28);
    vfx.crescent(O.clone().setY(0.4), yaw, Math.PI / 2, 19, PAL.ice, PAL.cyan, 0.75, { width: 0.2, arc: Math.PI * 0.95, pitch: 0 });
    vfx.crescent(O.clone().setY(0.4), yaw, Math.PI / 2, 13, PAL.cyan, PAL.lilac, 0.55, { width: 0.3, arc: Math.PI * 0.8, pitch: 0, delay: 0.05 });
    vfx.shock(O.clone().setY(1), 11, PAL.cyan, 0.5);
    vfx.shock(O.clone().setY(0.1), 26, PAL.ice, 0.9, { ground: true });
    vfx.shock(O.clone().setY(0.1), 36, PAL.lilac, 1.3, { ground: true, delay: 0.1 });
    fissure(vfx, O, 30, 3.4, PAL.ice, PAL.cyan, 12);
    rift(vfx, at(O, -22, 0, 0), at(O, 30, 0, 0), 7, 3.0);
    chunks(vfx, O.clone().setY(0.5), { n: n(18), speed: 17, size: 1.5, life: 3.4, up: 1.0, spread: 2.5 });
    vfx.particles({ at: O.clone().setY(1), n: n(150), speed: 24, life: 0.8, spread: 'cone', dir: V(0, 1, 0), cone: 1.1, colors: [PAL.ice, PAL.cyan], size: 0.22, drag: 2.4 });
    g.world.deform(O.x, O.z, 9, 1.1, 2.6, 'dent'); g.world.deform(O.x, O.z, 26, 0.5, 1.6, 'ring'); g.world.tint(O.x, O.z, 8, 0x100c22, 1, 0.02);
    g.fx.light(O.clone().setY(3), PAL.cyan, 46, 0.6, 36); g.post.shockAt(O.clone().setY(1.5), 1.2, 1.2, 0.6);
    s.sfx.boom(1.7); s.sfx.crack();
  });

  // ======================================================================= 3.95 THIÊN NGẠI CHẤN TINH
  s.at(3.65, () => { st.su?.go('hold'); s.pose(c, P.stand); });
  s.at(3.9, () => {
    const su = st.su!; su.go('raise'); s.pose(c, P.cast); su.eyeGlow(1);
    g.darkA = 0.62; hush(s, 0x3a1c6a, 0.42); s.say('Thiên Ngại Chấn Tinh!');
    st.m1 = meteor(vfx, g, time, { r: 6.6, from: at(O, 26, -20, 58), to: O.clone().setY(3.4), dur: 1.2, light: st.lite, life: 3 });
    s.cam({ pos: () => at(O, -3, 22, 1.8), look: () => st.m1!.pos.clone().lerp(O.clone().setY(1.5), cl(st.m1!.u() * 0.9, 0, 0.9)), fov: 58, blend: 0.3 });
    s.sfx.rumble(1.8, 0.55); s.sfx.riser(1.0, 60, 500, 'sawtooth', 0.12);
  });
  s.at(4.45, () => {   // the raised blade calls down a thin column of light to the sky
    const tip = st.su!.tip();
    pillar(vfx, tip.clone().setY(Math.max(0, tip.y - 6)), 0.9, 90, 2.4, time, PAL.ice, PAL.cyan);
    vfx.particles({ at: tip, n: n(90), spread: 'sphere', speed: 10, life: 0.8, colors: [PAL.ice, PAL.cyan], size: 0.2, drag: 2.5 });
    g.fx.light(tip, PAL.cyan, 30, 0.6, 30);
  });
  s.at(5.1, () => {   // first star lands
    const m = st.m1!; m.hide();
    const p = O.clone();
    s.flash(0.95); s.stop(0.11); s.shake(1.0); st.su?.kick(0.8);
    s.hit(0.25, { sfx: 'huge', power: 1.4 });
    vfx.crater(p, 6.5, 0x1a0c18);
    vfx.shock(p.clone().setY(1.4), 11, PAL.ember, 0.55);
    vfx.shock(p.clone().setY(0.1), 24, PAL.lava, 1.0, { ground: true });
    vfx.shock(p.clone().setY(0.1), 32, PAL.violet, 1.2, { ground: true, delay: 0.08 });
    fissure(vfx, p, 24, 3.2, PAL.magma, PAL.lava, 13);
    chunks(vfx, p.clone().setY(0.5), { n: n(18), speed: 19, size: 1.6, life: 3.4, lava: true, spread: 2 });
    vfx.particles({ at: p.clone().setY(1), n: n(200), speed: 26, life: 1.0, spread: 'cone', dir: V(0, 1, 0), cone: 1.0, colors: [PAL.magma, PAL.lava], size: 0.3, drag: 1.8, gravity: 10 });
    g.world.deform(p.x, p.z, 10, 1.2, 2.8, 'dent'); g.world.deform(p.x, p.z, 28, 0.55, 1.6, 'ring'); g.world.tint(p.x, p.z, 9, 0x2a0a06, 1, 0.02);
    g.fx.light(p.clone().setY(3), 0xff7a30, 50, 0.7, 40); g.post.shockAt(p.clone().setY(1.5), 1.3, 1.2, 0.6);
    s.sfx.boom(1.9);
  });

  // ======================================================================= 4.75 THE SECOND, LARGER STAR → 6.45 TẬN THẾ
  s.at(4.75, () => {
    st.m2 = meteor(vfx, g, time, { r: 11.5, from: at(O, 30, 6, 88), to: O.clone().setY(4.6), dur: 1.7, light: st.lite, life: 3.4 });
    s.sfx.rumble(2.4, 0.7); s.sfx.riser(1.6, 50, 420, 'sawtooth', 0.14);
    s.cam({ pos: () => at(O, 4, 40, 9), look: () => st.m2!.pos.clone().lerp(O.clone().setY(3), cl(st.m2!.u() * 0.75, 0, 0.75)), fov: 64, blend: 0.4 });
  });
  s.span(4.9, 6.4, u => { s.shake(0.12 + u * 0.35); g.darkA = lerp(0.62, 0.45, u); });
  s.at(5.6, () => hush(s, 0xff5a1a, 0.16));
  s.every(5.2, 6.4, 0.2, () => g.world.deform(O.x + (Math.random() - 0.5) * 6, O.z + (Math.random() - 0.5) * 6, 5, 0.25, 0.8, 'ring'));
  s.at(6.45, () => {
    const m = st.m2!; m.hide(); const p = O.clone();
    s.flash(1); s.stop(0.17); s.shake(1.6); st.su?.kick(1); st.su?.flash(0.9);
    g.post.impactFrame(0.09, PAL.ember);
    vfx.crater(p, 12, 0x1a0810);
    vfx.shock(p.clone().setY(1.5), 22, PAL.magma, 0.7);
    vfx.shock(p.clone().setY(2), 40, PAL.lava, 1.2, { delay: 0.04 });
    vfx.shock(p.clone().setY(0.1), 34, PAL.ember, 1.0, { ground: true });
    vfx.shock(p.clone().setY(0.1), 48, PAL.violet, 1.5, { ground: true, delay: 0.08 });
    vfx.shock(p.clone().setY(0.1), 60, PAL.cyan, 2.0, { ground: true, delay: 0.2 });
    fissure(vfx, p, 40, 4.2, PAL.magma, PAL.lava, 14);
    fissure(vfx, p, 28, 4.2, PAL.ice, PAL.cyan, 9);
    pillar(vfx, p.clone().setY(0), 4.2, 60, 1.6, time, PAL.ember, PAL.lava);
    chunks(vfx, p.clone().setY(0.6), { n: n(28), speed: 26, size: 2.2, life: 4.2, lava: true, up: 1.1, spread: 4 });
    chunks(vfx, p.clone().setY(0.6), { n: n(16), speed: 15, size: 1.2, life: 4.2, up: 0.8, spread: 6 });
    vfx.shards(p.clone().setY(2), 60, 0x4a3a5a, 22, 2.6, { kind: 'tetra', emissive: PAL.lava, size: 2.6 });
    vfx.particles({ at: p.clone().setY(1), n: n(380), speed: 34, life: 1.4, spread: 'cone', dir: V(0, 1, 0), cone: 1.2, colors: [PAL.magma, PAL.lava], size: 0.4, drag: 1.6, gravity: 12 });
    vfx.particles({ at: p.clone().setY(0.6), n: n(260), speed: 30, life: 1.4, spread: 'disc', colors: [PAL.violet, PAL.cyan], size: 0.26, drag: 1.8 });
    g.world.deform(p.x, p.z, 14, 1.2, 3.4, 'dent'); g.world.deform(p.x, p.z, 38, 0.7, 2.0, 'ring'); g.world.tint(p.x, p.z, 14, 0x1a0508, 1, 0.015);
    g.fx.light(p.clone().setY(4), 0xff8a40, 70, 1.0, 60); g.post.shockAt(p.clone().setY(2), 1.8, 1.3, 0.8);
    s.sfx.boom(2.3); s.sfx.gong(50);
    s.cam({ pos: () => at(O, -34, 20, 26 + cl((s.t - 6.45) * 3, 0, 8)), look: () => at(O, 0, 0, 3), fov: 58, blend: 0.22 });
    s.finish({ kb: 11, up: 12 });
  });
  s.span(6.5, 7.5, u => { st.su?.setFade(Math.pow(u, 1.2)); });
  s.at(6.9, () => s.pose(c, P.cross));
}

