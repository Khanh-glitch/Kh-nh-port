import * as THREE from 'three';
import type { ArtScene } from '../director';
import type { Player } from '../../player';
import { ComboRun, T, P, vec, easeOut, audio, ramp, sm, QV_STROKE, LB_LAUGH, RIDE_Q, SKY_HOLD, PLUNGE, PLANT, TB } from './combo';
import { JADE, BLOOD } from './shaders';
import type { CharId } from '../../roster';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
type V3 = THREE.Vector3;
const find = (s: ArtScene, id: CharId) => [s.c, ...s.mates].find(p => p.char === id);
const RUSH_A = 0.42, RUSH_R = 22;

/** SONG HÙNG · THANH LONG – HẮC KÍCH: three acts, ~13.6 s. */
export function songHungScript(s: ArtScene) {
  const g = s.g, qv = find(s, 'quanvu') ?? s.c, lb = find(s, 'chienthan') ?? s.c;
  let run = s.vars.combo as ComboRun | undefined;
  if (!run) { if (s.prevT >= 0) return; run = s.vars.combo = new ComboRun(s, qv, lb); s.onExit(() => (s.vars.combo as ComboRun | undefined)?.dispose()); }
  const R = run, O = R.O, fwd = R.fwd, right = R.right, t = s.t, tau = t - T.a2;
  const rel = (f: number, r: number, u = 0) => O.clone().addScaledVector(fwd, f).addScaledVector(right, r).setY(u);
  const callSide = s.c === g.player ? 'p' : 'b';
  const jadeAt = (p: Player) => p === qv;
  void jadeAt;
  // rush lines in (right, fwd) coordinates — an X through the victim
  const ca = Math.cos(RUSH_A) * RUSH_R, sa = Math.sin(RUSH_A) * RUSH_R;
  const qStart = rel(-sa, -ca), qEnd = rel(sa, ca), lStart = rel(-sa, ca), lEnd = rel(sa, -ca);
  const horseY = qv.m.rig.root.scale.x, lbY = lb.m.rig.root.scale.x;
  const saddle = (p: Player, h: number) => 2.2 - 0.95 * (p === lb ? lbY : horseY) + h * 0;

  /* ------------------------------------------------------------ ACT I · open: close-ups, stomp, twin charge */
  s.at(0, () => {
    s.place(qv, rel(0, -9), O); s.place(lb, rel(0, 9), O); if (!qv.root.visible) s.show(qv, true, false); if (!lb.root.visible) s.show(lb, true, false);
    s.face(qv, lb.pos); s.face(lb, qv.pos); s.pose(qv, QV_STROKE, true); s.pose(lb, P.stand, true); s.pose(s.v, P.hurt);
    s.flash(1); s.stop(0.08); s.grade(0xff9a50, 0.38); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.5);
    audio.warHorn(); s.sfx.gong(82); s.sfx.riser(1.2, 90, 700, 'sawtooth', 0.1);
    g.callout('HỒI I · SONG KỴ XUNG PHONG', 'Tiếng thét chiến trường', 'ult', callSide);
    g.say2(qv, 'Thanh Long đã tỉnh. Nghịch tặc chớ múa may.');
    closeUp(qv, 38, 5.6, 3.2, 0, 1.3, 1);
  });
  s.every(0.0, 1.3, 0.1, () => { const h = R.headWorld(qv, vec()); g.fx.light(h.clone().addScaledVector(R.front(qv, vec()), 2.2).add(vec(0, 0.3, 0.4)), JADE.hot, 5, 0.2, 9); R.ember(h, JADE.hot, 2, 0.5, 1.2); });
  s.every(1.3, 2.6, 0.1, () => { const h = R.headWorld(lb, vec()); g.fx.light(h.clone().addScaledVector(R.front(lb, vec()), 2.6).add(vec(0, 0.4, 0.4)), BLOOD.ember, 5, 0.2, 9); });
  s.at(1.3, () => {
    s.pose(lb, LB_LAUGH, true); s.flash(0.5); s.sfx.drum(3, 0.2, 70); s.sfx.thunder(0.6);
    g.say2(lb, 'Ha ha ha! Thiên hạ vô song, ai dám đương đầu Phương Thiên Họa Kích?');
    closeUp(lb, 38, 5.8, 3.4, 1.3, 2.6, -1);
  });
  s.every(1.45, 2.5, 0.28, () => { s.shake(0.14); R.ember(R.headWorld(lb, vec()).add(vec(0, 0.7, 0)), BLOOD.ember, 3, 0.6, 3); });
  s.at(2.6, () => {
    // both stamp the earth: the spectral Xích Thố answer
    s.pose(qv, P.land); s.pose(lb, P.land); s.flash(0.7); s.shake(0.7); s.stop(0.06); s.sfx.boom(1.6); s.sfx.roar(1.3); audio.warHorn();
    for (const [p, c, c2] of [[qv, JADE.mid, JADE.gold], [lb, BLOOD.mid, BLOOD.ember]] as [Player, number, number][]) {
      g.fx.ring(p.pos.clone(), 5, c, 0.7); g.fx.ring(p.pos.clone(), 2.6, c2, 0.5); g.fx.dustPuff(p.pos.clone(), 14, 0xcdb48a, 2.2); g.fx.light(p.pos.clone().setY(2), c, 8, 0.5, 14);
      s.vfx.glyph(p.pos.clone().setY(0.1), 4.6, c, 'flame', 1.6, { spin: 0.4 }); s.vfx.shock(p.pos.clone().setY(0.4), 7, c, 0.5, { ground: true });
      s.afterimage(p, c, 0.5);
    }
    R.hQ.rear = R.hL.rear = 1; R.hQ.group.visible = R.hL.group.visible = true;
    s.wide(() => O.clone().setY(2.4), 17, 1.3, Math.PI, 58, 0);
    g.callout('XÍCH THỐ · ẢO ẢNH CHIẾN MÃ', 'Ngọc bích · Hỏa ngục', 'skill', callSide);
  });
  s.span(2.6, T.charge0, u => { R.hQ.rear = R.hL.rear = 1 - sm(u) * 0.9; });
  // riders + horses (Acts I charge)
  s.span(2.6, T.charge1 + 0.5, () => {
    const uq = clamp((t - T.charge0) / (T.charge1 - T.charge0), 0, 1.25), ul = clamp((t - T.charge0 - 0.04) / (T.charge1 - T.charge0), 0, 1.25);
    const pq = t < T.charge0 ? 0 : Math.pow(uq, 1.35), pl = t < T.charge0 ? 0 : Math.pow(ul, 1.35);
    const aq = qStart.clone().lerp(qEnd, pq), al = lStart.clone().lerp(lEnd, pl);
    const dq = qEnd.clone().sub(qStart).normalize(), dl = lEnd.clone().sub(lStart).normalize();
    const yawQ = t < T.charge0 ? Math.atan2(right.x, right.z) : Math.atan2(dq.x, dq.z), yawL = t < T.charge0 ? Math.atan2(-right.x, -right.z) : Math.atan2(dl.x, dl.z);
    if (t < T.charge0) { aq.copy(rel(0, -9)); al.copy(rel(0, 9)); }
    R.hQ.place(aq.x, 0, aq.z, yawQ); R.hL.place(al.x, 0, al.z, yawL);
    qv.pos.set(aq.x, saddle(qv, 0), aq.z); qv.yaw = yawQ; qv.root.rotation.y = yawQ; lb.pos.set(al.x, saddle(lb, 0), al.z); lb.yaw = yawL; lb.root.rotation.y = yawL;
    if (t > T.charge0 - 0.05 && t < T.charge1) { if (Math.random() < 0.7) { s.afterimage(qv, JADE.mid, 0.3); s.afterimage(lb, BLOOD.mid, 0.3); } }
  });
  s.at(T.charge0 - 0.15, () => { s.pose(qv, P.slashSide); s.pose(lb, P.slashBack); s.sfx.whoosh(0.8, 1400, 0.4); s.sfx.riser(0.5, 200, 1800, 'sawtooth', 0.14); s.wide(() => O.clone().setY(1.6), 16, 10, Math.PI, 56, 0.12);
    s.vfx.ribbon(() => qv.pos.clone().setY(qv.pos.y + 1.2), JADE.hot, 1.4, 1.6, { len: 30 }); s.vfx.ribbon(() => lb.pos.clone().setY(lb.pos.y + 1.4), BLOOD.hot, 1.6, 1.6, { len: 30 }); });
  s.at(T.cross, () => {
    s.stop(0.15); s.flash(1); s.shake(0.9); g.post.impactFrame(0.09, 0xffffff);
    const at = O.clone().setY(1.3), yaw = Math.atan2(fwd.x, fwd.z);
    s.vfx.crescent(at, yaw, 0.62, 6.5, JADE.hot, 0x02180e, 0.55, { pitch: 0, width: 0.09, arc: Math.PI * 1.4 });
    s.vfx.crescent(at, yaw, -0.62, 6.5, BLOOD.hot, 0x1a0208, 0.55, { pitch: 0, width: 0.09, arc: Math.PI * 1.4 });
    s.vfx.shock(at, 8, 0xffffff, 0.45); s.vfx.impact(at, JADE.hot, BLOOD.hot, 1.4);
    s.vfx.particles({ at, n: 220, spread: 'sphere', speed: 18, life: 0.9, colors: [JADE.hot, BLOOD.hot], size: 0.16, drag: 2.2 });
    s.sfx.slash(0.7); s.sfx.slash(1.4); s.sfx.boom(1.4); s.hit(0.12, { sfx: 'huge', power: 1.4 });
    s.wide(() => s.vpos(1.2), 11, 3.2, Math.PI * 0.82, 46, 0.1);
  });
  s.span(T.cross, T.a2, u => { s.v.pos.y = 6 * easeOut(u); s.v.root.rotation.y += 0.35; });
  s.at(T.charge1 + 0.35, () => { s.sfx.whoosh(0.6, 900, 0.3); });

  /* ------------------------------------------------------------ ACT II · Song Long Tranh Châu */
  s.at(T.a2, () => {
    // wielders step back to the twin ends of the line and raise their weapons
    for (const [p, r, c] of [[qv, -8, JADE.mid], [lb, 8, BLOOD.mid]] as [Player, number, number][]) {
      s.place(p, rel(0, r), O); p.pos.y = 0; s.pose(p, P.slashHigh); s.afterimage(p, c, 0.5);
      g.fx.ring(p.pos.clone(), 4, c, 0.6); s.vfx.glyph(p.pos.clone().setY(0.1), 5, c, 'wave', 3.2, { spin: 0.6 });
    }
    R.tipQ.copy(R.tipWorld(qv, vec())); R.tipL.copy(R.tipWorld(lb, vec()));
    s.pose(s.v, P.float); s.grade(0x8a60c0, 0.4);
    s.sfx.roar(1.8); s.sfx.thunder(1.4); s.sfx.riser(1.2, 80, 900, 'sawtooth', 0.16); s.flash(0.55);
    g.callout('HỒI II · SONG LONG TRANH CHÂU', 'Thanh Long xuất thế · Ma Thần hiện thân', 'ult', callSide);
    g.say2(lb, 'Hắc Long, nghe lệnh ta!'); setTimeout(() => g.say2(qv, 'Thanh Long, hiện!'), 0);
    s.cam({ pos: () => O.clone().addScaledVector(fwd, -17).setY(1.0), look: () => O.clone().setY(R.victimY(s.t - T.a2) * 0.6 + 2), fov: 62, blend: 0.35 });
  });
  s.span(T.a2, T.freeze, () => {
    const y = R.victimY(tau);
    if (t < T.freeze - 0.0) { s.place(s.v, O.clone().setY(y)); s.v.root.rotation.y += 0.22; }
  });
  // camera: low-angle wide, slowly orbiting and craning to follow the victim up through the cloud decks
  s.span(T.a2 + 0.6, T.a3 + 0.1, () => {
    s.cam({ pos: () => { const k = clamp((s.t - T.a2) / 4.3, 0, 1), a = Math.atan2(fwd.x, fwd.z) + Math.PI + k * 0.9, d = lerp(14, 17, k); return O.clone().add(vec(Math.sin(a) * d, lerp(0.9, 2.0, k), Math.cos(a) * d)); },
      look: () => O.clone().setY(R.victimY(s.t - T.a2) * 0.8 + 1.5), fov: lerp(64, 74, clamp((s.t - T.a2) / 4.3, 0, 1)), blend: 0.28 });
  });
  const biteHit = (k: number, jade: boolean) => s.at(T.a2 + k, () => {
    const d = jade ? R.jade : R.blood, c = jade ? JADE.hot : BLOOD.hot;
    s.hit(0.04, { sfx: 'heavy', power: 0.8 }); s.stop(0.04); s.shake(0.35); s.flash(0.18);
    s.vfx.shock(s.vpos(1), 4.2, c, 0.35); s.vfx.impact(s.vpos(1), c, jade ? JADE.gold : BLOOD.violet, 0.8); g.fx.sparks(s.vpos(1), 18, c, 12);
    s.sfx.slash(jade ? 1.4 : 0.7); s.sfx.roar(0.5); if (!jade) { for (let i = 0; i < 3; i++) g.fx.bolt(d.headPos.clone(), s.vpos(1).add(vec((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3)), 0xff3a55, 0.2, 0.6, 0.06, false); }
  });
  [1.35, 2.55, 3.75].forEach(k => biteHit(k, true)); [1.95, 3.15, 4.3].forEach(k => biteHit(k, false));
  s.at(6.23, () => { cloudPunch(); }); s.at(7.5, () => { cloudPunch(); });
  function cloudPunch() {
    const at = s.vpos(0); s.flash(0.3); s.vfx.shock(at, 12, 0xcfe8ff, 0.5); s.sfx.thunder(1); s.shake(0.4);
    for (let i = 0; i < 4; i++) g.fx.bolt(at.clone().add(vec(0, 6, 0)).add(vec((Math.random() - 0.5) * 14, 4, (Math.random() - 0.5) * 14)), at.clone(), i % 2 ? 0x4dffb4 : 0xff4a5a, 0.3, 0.8, 0.07, false);
  }

  /* ------------------------------------------------------------ ACT III · Nhất Đao Nhất Kích Định Giang Sơn */
  s.at(T.a3, () => {
    g.callout('HỒI III · NHẤT ĐAO NHẤT KÍCH', 'Định giang sơn', 'ult', callSide);
    s.grade(0xff3030, 0.42); s.sfx.riser(1.0, 120, 2200, 'sawtooth', 0.16); s.sfx.thunder(1.3);
    R.ridePos[0].copy(qv.pos); R.ridePos[1].copy(lb.pos);
    for (const [p, c] of [[qv, JADE.hot], [lb, BLOOD.hot]] as [Player, number][]) { g.fx.ring(p.pos.clone(), 5, c, 0.5); g.fx.dustPuff(p.pos.clone(), 10, 0xe0d0b0, 1.6); s.pose(p, RIDE_Q); }
    g.say2(qv, 'Nhất đao…'); setTimeout(() => g.say2(lb, '…nhất kích!'), 0);
    s.cam({ pos: () => O.clone().addScaledVector(fwd, -17).setY(1.4), look: () => O.clone().setY(lerp(14, 23, clamp((s.t - T.a3) / 0.9, 0, 1))), fov: 74, blend: 0.4 });
  });
  s.span(T.a3, T.freeze, () => {
    // leap onto the dragon heads: "đạp gió"
    const u = clamp((t - T.a3) / (T.ride - T.a3), 0, 1);
    for (const [i, p, d] of [[0, qv, R.jade], [1, lb, R.blood]] as [number, Player, typeof R.jade][]) {
      const head = d.headPos.clone().addScaledVector(d.headUp, 0.9);
      const at = u < 1 ? R.ridePos[i].clone().lerp(head, sm(u)).add(vec(0, Math.sin(Math.PI * u) * 3.5, 0)) : head;
      p.pos.copy(at); s.face(p, O); if (Math.random() < 0.3) R.ember(at, i ? BLOOD.hot : JADE.hot, 2, 0.6, 1);
    }
  });
  s.at(T.ride, () => { s.pose(qv, SKY_HOLD); s.pose(lb, SKY_HOLD); s.sfx.chord([0, 7, 12], 196, 1.5, 'sawtooth', 0.07); });
  // victim hangs between them
  s.span(T.a3, T.freeze, () => { s.place(s.v, O.clone().setY(R.victimY(tau))); s.v.root.rotation.y += 0.15; });
  s.at(T.freeze - 0.25, () => {
    // pushing in on the two silhouettes against the blood moon
    const t0 = g.realTime;
    s.cam({ pos: () => { const c = O.clone().setY(R.victimY(TB) + 2.5), d = lerp(15, 10.5, clamp((g.realTime - t0) / 0.9, 0, 1)); return c.addScaledVector(fwd, -d).addScaledVector(right, 2.5).add(vec(0, -2.5, 0)); }, look: () => O.clone().setY(R.victimY(TB) + 3.2), fov: 44, blend: 0.18 });
  });
  s.at(T.freeze, () => {
    s.stop(0.25); s.flash(0.45); g.post.impactFrame(0.12, 0xff2a2a); s.sfx.boom(1.2); s.sfx.bell(330, 3);
    s.vfx.shock(R.jade.headPos.clone(), 5, JADE.hot, 0.5); s.vfx.shock(R.blood.headPos.clone(), 5, BLOOD.hot, 0.5);
    s.vfx.crescent(s.vpos(1), Math.atan2(fwd.x, fwd.z), 0.9, 9, JADE.hot, 0x02180e, 0.6, { pitch: 0, width: 0.07 });
    s.vfx.crescent(s.vpos(1), Math.atan2(fwd.x, fwd.z), -0.9, 9, BLOOD.hot, 0x1a0208, 0.6, { pitch: 0, width: 0.07 });
  });
  s.at(T.freeze + 0.06, () => {
    s.pose(qv, PLUNGE); s.pose(lb, PLUNGE); s.sfx.whoosh(0.7, 1200, 0.4); s.sfx.roar(1.4);
    s.cam({ pos: () => O.clone().addScaledVector(fwd, -13).add(vec(0, R.victimY(s.t - T.a2) + 4, 0)), look: () => O.clone().setY(R.victimY(s.t - T.a2) * 0.85 + 0.5), fov: 56, blend: 0.14 });
  });
  s.span(T.freeze, T.impact, () => {
    for (const [p, d, c] of [[qv, R.jade, JADE.mid], [lb, R.blood, BLOOD.mid]] as [Player, typeof R.jade, number][]) {
      p.pos.copy(d.headPos).addScaledVector(d.headUp, 0.9); s.face(p, O); if (Math.random() < 0.6) s.afterimage(p, c, 0.25);
    }
    s.place(s.v, O.clone().setY(R.victimY(tau))); s.v.root.rotation.y += 0.3;
  });
  s.at(T.freeze + 0.25, () => { s.hit(0.05, { sfx: 'heavy' }); s.shake(0.4); });
  s.at(T.freeze + 0.5, () => { s.hit(0.06, { sfx: 'heavy' }); s.shake(0.5); s.sfx.riser(0.3, 300, 3000, 'sawtooth', 0.14); });
  s.at(T.impact, () => {
    const at = O.clone().setY(0.08);
    for (const [p, r] of [[qv, -1.9], [lb, 1.9]] as [Player, number][]) { s.place(p, rel(0, r), O); p.pos.y = 0; s.pose(p, PLANT, true); s.face(p, O); }
    s.place(s.v, O.clone().setY(0.4)); s.pose(s.v, P.hurt);
    s.stop(0.22); s.flash(1); s.shake(1.0); g.post.impactFrame(0.1, 0xffffff); s.grade(0xff7a60, 0.2);
    s.sfx.boom(3); s.sfx.crack(); s.sfx.thunder(1.6); s.sfx.roar(2); s.sfx.bell(196, 4);
    R.triggerImpact(at);
    g.world.deform(O.x, O.z, 9, 1.4, 3.6, 'dent'); g.world.deform(O.x, O.z, 24, 0.5, 1.8, 'ring'); g.world.blast(at, 22, 12); g.fx.blast(at, 18, 12);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, rr = 5 + (i % 3) * 5; g.world.tint(O.x + Math.cos(a) * rr, O.z + Math.sin(a) * rr, 5, i % 2 ? 0x0a6a48 : 0x6a0a18, 1, 0.012); }
    g.fx.ring(at, 7, 0xffffff, 0.5); g.fx.ring(at, 16, JADE.mid, 0.9); g.fx.ring(at, 26, BLOOD.mid, 1.2); g.fx.crack(at, 9, JADE.mid); g.fx.crack(at, 7, BLOOD.mid); g.fx.dustPuff(at, 24, 0xb8a080, 3);
    s.vfx.pillar(rel(0, -1.9), 1.1, 55, JADE.hot, 0x02180e, 1.8, 'light'); s.vfx.pillar(rel(0, 1.9), 1.1, 55, BLOOD.hot, 0x1a0208, 1.8, 'void');
    s.vfx.dome(O.clone(), 24, JADE.mid, BLOOD.mid, 1.6, 'moon', { grow: 0.25, opacity: 0.12 });
    s.vfx.particles({ at, n: 420, spread: 'disc', speed: 30, life: 2.2, colors: [JADE.hot, BLOOD.hot], size: 0.2, drag: 1.4, gravity: 3, swirl: 1.2 });
    s.vfx.particles({ at, n: 380, spread: 'up', speed: 24, life: 2.6, colors: [JADE.gold, BLOOD.ember], size: 0.18, drag: 0.9, swirl: 2.5, turb: 1.5 });
    g.post.shockAt(at.clone().setY(0.5), 1, 1.0, 0.7); g.fx.light(at.clone().setY(3), 0xffffff, 8, 0.5, 30);
    s.finish({ kb: 14, up: 15 });
    s.wide(() => O.clone().setY(9), 25, 2.2, 2.5, 64, 0.08);
  });
  s.every(T.impact + 0.1, 12.0, 0.12, i => {
    const a = i * 2.4, rr = 3 + Math.random() * 16, p = O.clone().add(vec(Math.cos(a) * rr, 0.2, Math.sin(a) * rr));
    g.fx.sparks(p, 6, i % 2 ? JADE.hot : BLOOD.hot, 10); if (i % 3 === 0) g.fx.bolt(p.clone().setY(18), p, i % 2 ? 0x4dffb4 : 0xff4a5a, 0.22, 0.8, 0.06, false);
  });
  s.at(T.impact + 0.5, () => { s.shake(0.5); s.sfx.rumble(2, 0.4); });
  s.at(T.impact + 0.9, () => s.wide(() => O.clone().setY(13), 30, 7, 2.2, 60, 0.5));
  s.at(T.impact + 2.2, () => s.top(() => O.clone().setY(8), 48, 60, 0.7));
  s.at(T.end - 1.0, () => { s.pose(qv, P.stand); s.pose(lb, P.stand); s.grade(0xffffff, 0); });

  R.update(s.dt);

  function closeUp(p: Player, fov: number, d0: number, d1: number, t0: number, t1: number, side: number) {
    const sc = p.m.rig.root.scale.x;
    s.cam({
      pos: () => { const h = R.headWorld(p, vec()), f = R.front(p, vec()), rg = vec(f.z, 0, -f.x), k = sm(ramp(s.t, t0, t1)), d = lerp(d0, d1, k);
        return h.add(vec(0, 0.15 * sc, 0)).addScaledVector(f, d * sc * 0.62).addScaledVector(rg, side * 0.3 * d * sc * 0.62); },
      look: () => R.headWorld(p, vec()).add(vec(0, 0.13 * sc, 0)), fov, blend: 0,
    });
  }
}
void (null as unknown as V3);
export const SONGHUNG_V2 = { dur: T.end, trigger: { kind: 'rush' as const, range: 34, speed: 46 }, dmg: 150, name: 'SONG HÙNG · THANH LONG — HẮC KÍCH', vi: 'Song kỵ xung phong · Song long tranh châu · Nhất đao nhất kích định giang sơn', col: [0x2dffb0, 0xff2a3a, 0x0a0206] as [number, number, number] };
