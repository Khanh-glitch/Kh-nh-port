import * as THREE from 'three';
import { P, type ArtScene, type TeamArtDef } from '../director';
import { V, lerp, ease, easeIn, easeOut, hush } from '../kit';
import { stageFloor } from '../blocking';
import { CloudField, holdWith } from '../sonkongRig';
import type { Player } from '../../player';
import type { CharId } from '../../roster';
import type { LinhHauModel } from '../../linhhauModel';
import {
  SeaField, Sky, Mandala, ScriptRing, Lotus, ThienBong, GhostStaffs, Palm, FireDragon, Flood, BeamSet, goldShell,
  clamp01, sstep, type Clock,
} from './parts';

/**
 * LIÊN HỢP · SONKONG × SENGUKO — "THIÊN ĐÌNH PHÁ TOÁI"   (3v3 Hợp Kích, Tề Thiên + Đại Thống Soái)
 *
 *  MỞ ĐẦU — Đài Sen Hoàng Kim & Vạn Bổng Phong Ấn Trận
 *   0.00  Biển mây vàng kim cuộn lên thay mặt đất, Senguko bùng Kim Thân
 *   0.95  Dậm chân: Đại Liên Hoa sóng xung kích + Đại Trận Đồ + hai vòng cổ ngữ nở dưới chân đối thủ
 *   1.90  Sonkong tung người lên Cân Đẩu Vân, xoay Như Ý
 *   3.00  Phân hóa 5 Cột Trụ Thiết Bổng cắm từ trời xuống 5 góc đài sen → lưới điện kim quang khóa mục tiêu
 *  DIỄN BIẾN — Thiên Quân Thần Bổng & Đại Chưởng Ấn
 *   4.80  5 trụ + hàng trăm tàn ảnh bay vút về tay Sonkong, hợp nhất thành Đại Thiết Bổng to ngang ngọn núi
 *   5.40  Senguko phóng Pháp Ấn Song Chưởng Hoàng Kim ép chặt đài sen từ hai phía; rồng vàng cuộn bầu trời
 *  CAO TRÀO — Ngũ Hành Phá Toái & Đại Hồng Thủy Kim Quang
 *   8.20  Sonkong lên chín tầng mây, lật bổng chúc xuống   9.15  Ngưng đọng thời gian
 *   9.95  Giáng bổng — 10.40 bổng đâm tâm liên hoa đúng lúc hai chưởng vỗ sập
 *  10.40  Đài sen, cổ ngữ, mặt đất sụp vào điểm kỳ dị   11.95  Phát nổ: hồng thủy kim quang + bão lửa tiên giới
 */
const DUR = 15.6;
const T = { stomp: 0.95, leap: 1.9, split: 3.0, pillarHit: 3.45, lockEnd: 4.9, gather: 4.9, grow0: 5.6, grow1: 7.3, palm0: 5.4, palm1: 8.0, rise0: 8.2, rise1: 9.1, still0: 9.15, still1: 9.95, impact: 10.4, boom: 11.95 };
const UP = V(0, 1, 0), DOWN = V(0, -1, 0);
const backOut = (u: number) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const seg = (a: number, b: number, t: number) => clamp01((t - a) / (b - a));

const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
const who = (s: ArtScene, ids: CharId[]) => cast(s).find(p => ids.includes(p.char));
function enter(s: ArtScene, p: Player, at: THREE.Vector3, face: THREE.Vector3) {
  s.place(p, at, face);
  if (!p.root.visible) { s.show(p, true, false); s.g.fx.dustPuff(stageFloor(at), s.full ? 6 : 3, 0xf2d58a, .7); }
}

const G_END_FN = (h: number, tipY: number) => tipY + h - 3;
const STAFF_H = 92, STAFF_R = 2.7, PILLAR_L = 38, PILLAR_R = 0.85, HANDS = 2.3, PENT = 16.5, H_FLY = 36, H_GATHER = 42, H_TOP = 134, TIP_Y = -5;
const GOLD = 0xffcf5a, GOLD2 = 0xfff0b0, FLAME = 0xff8a1e;

interface St {
  clk: Clock; sk: Player; sg: Player; O: THREE.Vector3; F: THREE.Vector3; R: THREE.Vector3; M_s: THREE.Vector3; M_g: THREE.Vector3;
  sea: SeaField; sky: Sky; mandala: Mandala; ringA: ScriptRing; ringB: ScriptRing; lotus: Lotus;
  pillars: ThienBong[]; staff: ThienBong; ghosts: GhostStaffs; lattice: BeamSet; palms: [Palm, Palm]; dragons: FireDragon[];
  flood: Flood; aura: THREE.Mesh; auraM: THREE.ShaderMaterial; cloud: CloudField;
  corners: THREE.Vector3[]; G: THREE.Vector3; dir: THREE.Vector3; pivot: THREE.Object3D | null; lastPose: string;
  gap: number; shake: number; lastHit: number; feet: THREE.Vector3; staffOn: boolean;
}

function init(s: ArtScene): St {
  const { g, vfx } = s, full = s.full;
  const clk: Clock = { value: 0 };
  const O = s.origin.clone(), F = s.fwd.clone(), R = s.right.clone();
  const sk = who(s, ['linhhau']) ?? s.c, sg = who(s, ['kimquang']) ?? s.c;
  const M_g = O.clone().addScaledVector(F, -10.5), M_s = O.clone().addScaledVector(F, -8).addScaledVector(R, 8);
  const att = <T extends THREE.Object3D>(o: T) => vfx.attach(o, 99);

  const sea = new SeaField(clk, O, full); att(sea.group);
  const sky = new Sky(clk, O); att(sky.mesh);
  const mandala = new Mandala(clk, 38); mandala.mesh.rotation.x = -Math.PI / 2; mandala.mesh.position.set(O.x, 0.1, O.z); mandala.mesh.renderOrder = 5; att(mandala.mesh);
  const ringA = new ScriptRing(clk, 14, 7, 1), ringB = new ScriptRing(clk, 22.5, 5.2, -1);
  for (const r of [ringA, ringB]) { r.mesh.position.set(O.x, 0.1, O.z); att(r.mesh); }
  const lotus = new Lotus(clk, full); lotus.group.position.set(O.x, 0.05, O.z); att(lotus.group);

  const phi0 = Math.atan2(F.x, F.z) + Math.PI / 5;
  const corners = Array.from({ length: 5 }, (_, i) => { const a = phi0 + i * Math.PI * 2 / 5; return O.clone().add(V(Math.sin(a) * PENT, 0, Math.cos(a) * PENT)); });
  const pillars = corners.map(() => { const p = new ThienBong(clk, 16, 90); p.group.visible = false; return att(p.group), p; });
  const staff = new ThienBong(clk, 20, 200); staff.group.visible = false; att(staff.group);
  const src: THREE.Vector3[] = []; for (const c of corners) { src.push(c.clone().setY(5), c.clone().setY(30)); }
  const ghosts = new GhostStaffs(clk, full ? 130 : 52, src); att(ghosts.mesh);
  const lattice = new BeamSet(clk, 130); att(lattice.mesh);
  const palms: [Palm, Palm] = [new Palm(clk, false), new Palm(clk, true)]; for (const p of palms) att(p.group);
  const dragons = Array.from({ length: full ? 3 : 1 }, () => new FireDragon(clk, 2.7, full ? 64 : 40)); for (const d of dragons) att(d.group);
  const flood = new Flood(clk, full ? 9 : 4); flood.group.position.set(O.x, 0, O.z); att(flood.group);
  const auraM = goldShell(clk, 3.8, 0.95, 1.0, 3.0), aura = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 44, true), auraM); aura.frustumCulled = false; att(aura); aura.visible = false;
  const cloud = new CloudField({ timeU: clk }); att(cloud.mesh);

  const lm = sk.m as unknown as LinhHauModel; const pivot = lm.staff?.pivot ?? null;
  const St: St = {
    clk, sk, sg, O, F, R, M_s, M_g, sea, sky, mandala, ringA, ringB, lotus, pillars, staff, ghosts, lattice, palms, dragons, flood, aura, auraM, cloud,
    corners, G: M_s.clone().setY(HANDS), dir: F.clone(), pivot, lastPose: '', gap: 36, shake: 0, lastHit: -1, feet: M_s.clone(), staffOn: false,
  };
  s.onExit(() => {
    if (pivot) pivot.visible = true;
    for (const p of cast(s)) p.pos.y = 0;
    s.g.post.clearLienHop(); s.g.post.setSingularity(null);
    s.g.post.setGrade(0xffffff, 0);
  });
  return St;
}

// ------------------------------------------------------------------ the choreography of Sonkong as a pure function of time
function sonkongAt(S: St, t: number) {
  const { O, F, R, M_s } = S, G = S.G, dir = S.dir;
  let len = 6, rad = 0.16, heat = 0.25, glow = 0.3, flash = 0, ring = -1, pose = 'cross', show = false, cloud = 0;
  const feetXZ = new THREE.Vector3();
  if (t < T.leap) { feetXZ.copy(M_s); S.feet.set(M_s.x, 0, M_s.z); pose = 'ready'; }
  else {
    show = true; cloud = 1;
    const u = seg(T.leap, 3.0, t);
    feetXZ.copy(M_s).lerp(O, ease(seg(T.leap, 2.9, t)));
    let hy: number;
    if (t < 3.0) hy = H_FLY * easeOut(u) + HANDS;
    else if (t < T.rise0) hy = lerp(H_FLY, H_GATHER, ease(seg(3.0, 4.8, t))) + HANDS + Math.sin(t * 2.4) * 0.25;
    else if (t < T.rise1) hy = lerp(H_GATHER, H_TOP, ease(seg(T.rise0, T.rise1, t))) + HANDS;
    else if (t < T.still1) hy = H_TOP + HANDS + Math.sin(t * 40) * 0.05 * (1 - 0.7 * sstep(T.still0, T.still0 + 0.2, t));
    else if (t < T.impact) hy = lerp(H_TOP + HANDS, G_END_FN(STAFF_H, TIP_Y), Math.pow(seg(T.still1, T.impact, t), 2.4));
    else hy = G_END_FN(STAFF_H, TIP_Y);
    S.feet.set(feetXZ.x, hy - HANDS, feetXZ.z);
    G.set(feetXZ.x, hy, feetXZ.z);
    // staff axis + size
    if (t < T.split) {
      const a = (t - T.leap) * 13 + 0.6 * (1 - Math.exp(-(t - T.leap) * 2)), spinK = 1 - sstep(2.4, 3.0, t) * 0.6;
      dir.copy(F).multiplyScalar(Math.cos(a * spinK)).addScaledVector(UP, Math.sin(a * spinK)).normalize();
      len = lerp(2.4, 7, ease(seg(T.leap, 2.8, t))); rad = 0.09 + 0.06 * seg(T.leap, 3, t); heat = 0.5; glow = 0.5; ring = t * 0.8; pose = 'castOne';
    } else if (t < T.grow0) {
      const a = t * 3.2; dir.copy(UP).multiplyScalar(0.92).addScaledVector(F, Math.cos(a) * 0.3).addScaledVector(R, Math.sin(a) * 0.3).normalize();
      len = 7; rad = 0.16; heat = 0.7; glow = 0.8 + 0.4 * sstep(T.gather, T.grow0, t); ring = t * 1.2; pose = 'cast';
      flash = Math.abs(t - T.split) < 0.12 ? 0.8 : 0;
    } else if (t < T.rise0) {
      const gr = backOut(seg(T.grow0, T.grow1, t));
      dir.copy(UP); len = lerp(7, STAFF_H, gr); rad = lerp(0.16, STAFF_R, backOut(seg(T.grow0, T.grow1 - 0.2, t))); heat = 0.9 + 0.5 * seg(T.grow0, T.grow1, t); glow = 1.1; ring = t * 1.0; pose = 'cast';
    } else if (t < T.rise1) {
      const u2 = ease(seg(T.rise0, T.rise1, t)), phi = Math.PI * u2;
      dir.copy(UP).multiplyScalar(Math.cos(phi)).addScaledVector(F, Math.sin(phi)).normalize();
      len = STAFF_H; rad = STAFF_R; heat = 1.5; glow = 1.4; ring = t * 1.6; pose = 'slashHigh';
    } else if (t < T.impact) {
      dir.copy(DOWN); len = STAFF_H; rad = STAFF_R; heat = t < T.still1 ? 1.1 : 2.0; glow = t < T.still1 ? 1.6 : 2.2; ring = t * 2; pose = t < T.still1 ? 'slashHigh' : 'dive';
      if (t >= T.still1) flash = 0.25;
    } else {
      const u = seg(T.impact, T.boom, t), shrink = sstep(0.35, 1.0, u);
      dir.copy(DOWN); len = Math.max(0.01, STAFF_H * (1 - shrink)); rad = lerp(STAFF_R, 0.3, sstep(0.5, 1, u));
      heat = 2.2; glow = 2.4; flash = t < T.impact + 0.18 ? (1 - (t - T.impact) / 0.18) * 0.9 : 0; ring = t * 3; pose = t < T.boom ? 'slam' : 'float';
      // tip pinned on the singularity; the hands ride the shrinking staff down
      const tipY = lerp(TIP_Y, 3.0, shrink);
      G.set(O.x, G_END_FN(len, tipY), O.z); S.feet.set(O.x, G.y - HANDS, O.z);
      if (t >= T.boom) {
        const k = t - T.boom, y = lerp(tipY + 0, 58, easeOut(clamp01(k / 1.6)));
        G.set(O.x, y + HANDS, O.z); S.feet.set(O.x, y, O.z);
      }
    }
  }
  return { len, rad, heat, glow, flash, ring, pose, show, cloud };
}

// ------------------------------------------------------------------ per-frame simulation + rendering of every part
function frame(s: ArtScene, S: St) {
  const { g } = s, t = s.t, dt = Math.max(1e-4, s.dt || 1 / 60), { O, F, R } = S;
  const freeze = sstep(T.still0, T.still0 + 0.12, t) * (1 - sstep(T.still1 - 0.05, T.still1, t));
  S.clk.value += dt * (1 - 0.97 * freeze); const T_ = S.clk.value;
  const uc = seg(T.impact, T.boom, t), cm = t >= T.impact ? Math.pow(easeIn(uc), 1.15) : 0, kB = t - T.boom;
  const flashImpact = t >= T.impact ? Math.exp(-(t - T.impact) * 5) : 0, flashBoom = kB >= 0 ? Math.exp(-kB * 3.2) : 0;
  const fadeOut = 1 - sstep(13.7, 15.3, t);

  // ---- ground → golden cloud sea, heaven sky
  const reveal = (t < 2.4 ? 125 * easeOut(t / 2.4) : 125) * (1 - 0.0) + (kB >= 0 ? 20 : 0) - 70 * sstep(T.impact, T.boom, t) * (1 - sstep(T.boom, T.boom + 0.25, t));
  const seaGlow = 0.12 + 0.3 * sstep(5.4, 8, t) + 0.5 * flashImpact + 1.1 * flashBoom;
  const mist = (1 - 0.72 * sstep(2.6, 4.0, t)) + 0.55 * flashBoom;   // thin the cloud sea once the stage is read
  S.sea.update(T_, Math.max(1, reveal), seaGlow, fadeOut, Math.min(1, mist));
  S.sky.set(sstep(0, 2.0, t) * fadeOut, 0.25 + 0.75 * sstep(4.6, 8, t) + 0.8 * sstep(T.impact, T.boom, t), 0.9 * flashBoom);

  // ---- Đại Trận Đồ + cổ ngữ + Liên Hoa
  S.mandala.set(1.06 * sstep(T.stomp, 2.3, t), cm, 0.1 * sstep(5.4, 8, t) + flashImpact * 1.0, T_ * 1.1, fadeOut);
  // a glyph wall must never swallow the lens: fade each band as the camera crosses its radius
  const cd = Math.hypot(g.camera.position.x - O.x, g.camera.position.z - O.z), near = (R0: number) => clamp01(Math.abs(cd - R0) / 6);
  S.ringA.set(sstep(1.0, 2.3, t), 0.85 * fadeOut * near(14), cm); S.ringB.set(sstep(1.3, 2.7, t), 0.8 * fadeOut * near(22.5), cm);
  const squeeze = clamp01((30 - S.gap) / 24);
  S.lotus.update([sstep(1.05, 2.3, t), sstep(1.3, 2.55, t), sstep(1.55, 2.8, t)], squeeze, cm, T_ * 0.3, flashImpact * 0.8 + (Math.abs(t - T.stomp) < 0.1 ? 0.5 : 0));
  S.lotus.group.visible = fadeOut > 0.01;

  // ---- 5 Cột Trụ Thiết Bổng
  const sonk = sonkongAt(S, t);
  for (let i = 0; i < 5; i++) {
    const p = S.pillars[i], c = S.corners[i], t0 = T.split + 0.05 + i * 0.07, uIn = seg(t0, t0 + 0.4, t), tg = T.gather + i * 0.1, uOut = seg(tg, tg + 1.25, t);
    const vis = t >= t0 && uOut < 1;
    p.group.visible = vis; if (!vis) continue;
    const tipEnd = V(c.x, TIP_Y + 3.5, c.z);
    const B = new THREE.Vector3(), Tp = new THREE.Vector3(), d = new THREE.Vector3();
    if (uOut <= 0) {
      const hands = S.G.clone(), travel = tipEnd.clone().sub(hands).normalize();
      const e = easeIn(uIn);
      Tp.copy(hands).lerp(tipEnd, e); d.copy(travel).lerp(DOWN, sstep(0, 0.65, uIn)).normalize();
      B.copy(Tp).addScaledVector(d, -PILLAR_L);
    } else {
      const mid0 = tipEnd.clone().addScaledVector(UP, PILLAR_L * 0.5), e = easeIn(uOut), mid = mid0.clone().lerp(S.G, e);
      const out = V(c.x - O.x, 0, c.z - O.z).normalize(); mid.addScaledVector(out, Math.sin(Math.PI * uOut) * 9);
      const toG = S.G.clone().sub(mid).normalize(); d.copy(DOWN).lerp(toG, sstep(0, 0.4, uOut)).normalize();
      const L = PILLAR_L * (1 - 0.8 * sstep(0.7, 1, uOut));
      B.copy(mid).addScaledVector(d, -L * 0.5); Tp.copy(mid).addScaledVector(d, L * 0.5);
    }
    const rad = PILLAR_R * (uOut > 0 ? 1 - 0.7 * sstep(0.7, 1, uOut) : 1), dirv = Tp.clone().sub(B), Lt = dirv.length(), cap = 3.5 * rad;
    dirv.normalize(); p.set(B.clone().addScaledVector(dirv, cap), dirv, Math.max(0.02, Lt - 2 * cap), rad, 0.5, 0.6 + 1.1 * sstep(3.6, 4.8, t) + (uOut > 0 ? 1 : 0), 0, uOut > 0 ? T_ : -1);
  }

  // ---- lưới điện kim quang
  const latA = sstep(T.pillarHit, T.pillarHit + 0.25, t) * (1 - sstep(4.8, 5.4, t));
  S.lattice.begin();
  if (latA > 0.01) {
    for (const y of [1.1, 13, 28]) for (let i = 0; i < 5; i++) { const a = S.corners[i], b = S.corners[(i + 2) % 5]; S.lattice.add(V(a.x, y, a.z), V(b.x, y, b.z), 0.14 + y * 0.002, 0.7); }
    for (let i = 0; i < 5; i++) { const a = S.corners[i], b = S.corners[(i + 1) % 5]; S.lattice.add(V(a.x, 33, a.z), V(b.x, 33, b.z), 0.2, 0.9); S.lattice.add(V(a.x, 31, a.z), O.clone().setY(2 + s.v.pos.y), 0.12, 1.2); }
  }
  S.lattice.end(latA * (0.8 + 0.2 * Math.sin(T_ * 30)));

  // ---- Sonkong: body, cloud, Đại Thiết Bổng
  const sk = S.sk, show = sonk.show;
  if (S.pivot) S.pivot.visible = !show;
  S.staff.group.visible = show && t < T.boom + 0.05;
  if (show) {
    const hy = S.G.y, dirv = S.dir, len = sonk.len, rad = sonk.rad;
    const cap = 3.5 * rad, Bt = S.G.clone().addScaledVector(dirv, -3 - (rad > 1 ? 0 : 0.6));  // true butt end incl. pommel
    const Tp = Bt.clone().addScaledVector(dirv, len + (rad > 1 ? 0 : 0.6));
    const dd = Tp.clone().sub(Bt).normalize();
    S.staff.set(Bt.clone().addScaledVector(dd, cap), dd, Math.max(0.02, Tp.distanceTo(Bt) - 2 * cap), rad, sonk.heat, sonk.glow, sonk.flash, sonk.ring >= 0 ? sonk.ring : -1);
    sk.pos.copy(S.feet); sk.yaw = Math.atan2(F.x, F.z); sk.root.rotation.y = sk.yaw; sk.vel.set(0, 0, 0);
    if (sonk.pose !== S.lastPose) { S.lastPose = sonk.pose; s.pose(sk, P[sonk.pose], true); }
    sk.root.updateMatrixWorld(true);
    if (t < T.boom) { holdWith(sk, 'R', S.G.clone().addScaledVector(R, -0.16)); holdWith(sk, 'L', S.G.clone().addScaledVector(R, 0.16)); }
    const plat = sonk.cloud * (1 - sstep(T.boom, T.boom + 0.5, t)) * (hy > 0 ? 1 : 0);
    S.cloud.update(T_, dt, S.feet.clone().setY(S.feet.y - 0.28), plat, 0, 0.3 + 0.6 * sstep(T.grow0, T.grow1, t), S.feet);
  } else { S.cloud.update(T_, dt, S.feet.clone().setY(-5), 0, 0, 0, S.feet); sk.pos.set(S.M_s.x, 0, S.M_s.z); }

  // ghost staffs flow into his hands
  S.ghosts.update(t, T.gather, S.G, 0.55 * sstep(T.gather - 0.1, T.gather + 0.3, t) * (1 - sstep(7.0, 7.6, t)));

  // ---- Senguko: Kim Thân + Pháp Ấn Song Chưởng
  const sg = S.sg, kimThan = sstep(0, 0.9, t) * (1 - 0 * sstep(T.boom, T.boom + 1, t));
  S.aura.visible = kimThan > 0.01 && fadeOut > 0.01;
  S.aura.position.copy(sg.pos);
  S.auraM.uniforms.uHeat.value = kimThan * (0.55 + 0.6 * sstep(T.palm0, T.palm1, t) + 0.6 * flashImpact + (kB >= 0 ? 1.1 * flashBoom : 0));
  let gap = 36;
  if (t >= T.palm0) {
    if (t < T.palm1) gap = lerp(36, 9, ease(seg(T.palm0, T.palm1, t)));
    else if (t < T.still1) gap = 9 - 0.12 * Math.sin(t * 22) * (1 - freeze);
    else if (t < T.impact) gap = lerp(9, 1.55, easeIn(seg(T.still1, T.impact, t)));
    else gap = 1.55;
  }
  S.gap = gap;
  const palmShow = t > T.palm0 - 0.2 && t < T.boom + 0.02;
  const pSize = 13 * sstep(T.palm0 - 0.2, T.palm0 + 0.8, t) * (1 - 0.92 * sstep(T.impact + 0.35, T.boom - 0.05, t));
  const pAt = (side: number) => V(O.x + R.x * gap * side * (1 - 0.7 * sstep(T.impact, T.boom, t)) * 1, 5.6 * (pSize / 13) + 0.0 + 3 * sstep(T.impact + 0.3, T.boom, t), O.z + R.z * gap * side * (1 - 0.7 * sstep(T.impact, T.boom, t)));
  const pGlow = 0.25 + 0.45 * sstep(T.palm0, T.palm1, t) + 0.3 * freeze + 0.9 * flashImpact;
  S.palms[0].set(pAt(1), R.clone().negate(), Math.max(0.01, pSize), pGlow, flashImpact * 0.5, palmShow && pSize > 0.05);
  S.palms[1].set(pAt(-1), R.clone(), Math.max(0.01, pSize), pGlow, flashImpact * 0.5, palmShow && pSize > 0.05);
  for (const p of S.palms) p.halo.set(sstep(T.palm0 + 0.2, T.palm0 + 1.2, t), 0, flashImpact, T_ * 1.4, 0.75);

  // ---- rồng vàng quanh trời
  S.dragons.forEach((d, i) => {
    const th0 = i * 2.1, spd = 0.34 + i * 0.05, span = 3.2 - i * 0.2, y0 = 52 + i * 26, R0 = lerp(190, 52 + i * 8, ease(seg(4.4, 5.6, t)));
    const pull = sstep(T.impact, T.boom - 0.2, t);
    d.update((sN, out) => {
      const th = th0 + t * spd - sN * span, r = (R0 + 5 * Math.sin(sN * 9 + t * 1.3)) * (1 - 0.8 * pull);
      return out.set(O.x + Math.cos(th) * r, (y0 + 18 * Math.sin(th * 1.0 + i) + sN * 10) * (1 - 0.7 * pull), O.z + Math.sin(th) * r);
    }, t > 4.4 && t < T.boom);
  });

  // ---- Đại Hồng Thủy
  S.flood.update(kB, kB >= 0 ? 1 - sstep(2.4, 3.5, kB) : 0, flashBoom);
  S.flood.group.visible = kB >= 0 && fadeOut > 0.01;

  // ---- time-stop grade
  if (freeze > 0.01) s.grade(0xffd88a, 0.12 * freeze);
  else if (t > T.boom) s.grade(0xffe9b0, 0.35 * flashBoom);
}

function heroLines(s: ArtScene, S: St, t: number) {
  const g = s.g, side = s.c === g.player ? 'p' : 'b';
  s.at(0, () => g.callout('LIÊN HỢP · THIÊN ĐÌNH PHÁ TOÁI', 'Mở đầu — Đài Sen Hoàng Kim & Vạn Bổng Phong Ấn Trận', 'ult', side));
  s.at(T.gather, () => g.callout('THIÊN QUÂN THẦN BỔNG × ĐẠI CHƯỞNG ẤN', 'Diễn biến — vạn bổng quy nhất, song chưởng hoàng kim', 'ult', side));
  s.at(T.rise0, () => g.callout('NGŨ HÀNH PHÁ TOÁI', 'Cao trào — chín tầng mây giáng bổng', 'ult', side));
  s.at(T.boom, () => g.callout('ĐẠI HỒNG THỦY KIM QUANG', 'Đài sen sụp vào điểm kỳ dị — chiến trường bị xóa sổ', 'ult', side));
  void S; void t;
}

function script(s: ArtScene) {
  const g = s.g, first = !s.vars.thienDinh;
  const S = (s.vars.thienDinh ??= init(s)) as St;
  const { O, F, R, sk, sg } = S, t = s.t;
  const full = s.full;
  const yawF = Math.atan2(F.x, F.z);
  const around = (r: number, a: number, h: number, c: THREE.Vector3) => V(c.x + Math.sin(yawF + a) * r, c.y + h, c.z + Math.cos(yawF + a) * r);

  if (first) {
    enter(s, sg, S.M_g, O); enter(s, sk, S.M_s, O);
    s.pose(sg, P.meditate, true); s.pose(sk, P.cross, true); s.pose(s.v, P.bound, true);
    hush(s, 0xffd27a, 0.2);
    s.sfx.gong(82); s.sfx.riser(1.2, 90, 700, 'triangle', 0.12);
    g.say2(sg, 'Kim Thân hiển hiện — Liên Hoa khai!');
    s.cam({ pos: () => S.M_g.clone().addScaledVector(F, 4.6).addScaledVector(R, 1.9).setY(1.15), look: () => S.M_g.clone().setY(1.65), fov: 40, blend: 0 });
    s.vfx.replica(sg, GOLD, 1.1, { opacity: 0.4, solid: true, upd: (r, a) => { r.scale.setScalar(lerp(1.0, 1.12, ease(clamp01(a * 2))) * sg.root.scale.x); } });
  }
  heroLines(s, S, t);

  // =============================================================== MỞ ĐẦU
  s.every(0.1, T.stomp, 0.1, i => { g.fx.chargeIn(S.M_g.clone().setY(1.2), GOLD, 2, 3.2); if (i % 3 === 0) g.fx.light(S.M_g.clone().setY(1.6), GOLD, 4, .3, 12); });
  s.at(0.9 - 0.55, () => s.sfx.choir(98, 2.4));
  s.at(T.stomp, () => {
    s.pose(sg, P.slam, true); s.stop(0.1); s.flash(0.7); s.shake(0.7); s.sfx.boom(1.4); s.sfx.bell(520, 2.2); s.sfx.crack();
    s.vfx.shock(stageFloor(S.M_g), 20, GOLD, 0.9, { ground: true }); s.vfx.shock(stageFloor(O), 34, GOLD2, 1.4, { ground: true, delay: 0.15 });
    s.vfx.shock(stageFloor(O), 18, FLAME, 1.0, { ground: true, delay: 0.3 });
    s.vfx.particles({ at: O.clone().setY(0.4), n: 260, spread: 'ring', radius: 6, speed: 20, life: 1.6, colors: [GOLD2, GOLD], gravity: -3, size: 0.2, swirl: 1.2 });
    g.post.shockAt(O.clone().setY(1), 0.8, 1.0, 0.9);
    s.hit(0.03, { sfx: 'huge', power: 1.2 }); s.pose(s.v, P.hurt, true);
    g.say2(sg, 'Đại Liên Hoa — khai!');
    s.cam({ pos: () => around(25 - (s.t - T.stomp) * 1.2, 2.45 + (s.t - T.stomp) * 0.33, 3 + (s.t - T.stomp) * 8, O), look: () => O.clone().setY(2.5), fov: 55, blend: 0.05 });
  });
  s.at(T.stomp + 0.9, () => { s.pose(sg, P.palm); s.pose(s.v, P.bound); s.sfx.shimmer(1.8, 1900); });
  s.every(T.stomp + 0.1, 2.9, 0.16, i => {
    const a = i * 2.399, r = 4 + (i % 5) * 3;
    s.vfx.particles({ at: O.clone().add(V(Math.cos(a) * r, 0.3, Math.sin(a) * r)), n: 24, spread: 'up', speed: 8, life: 1.2, colors: [GOLD2, GOLD], gravity: -1, size: 0.16 });
  });
  // Sonkong leaps
  s.at(T.leap - 0.05, () => {
    s.sfx.whoosh(.5, 2200, .3); s.sfx.riser(1.1, 160, 1500, 'sawtooth', 0.1); g.say2(sk, 'Tề Thiên Đại Thánh — Vạn Bổng trận khai!');
    g.fx.dustPuff(stageFloor(S.M_s), 8, 0xf2d58a, 1.1); g.fx.ring(S.M_s, 3, GOLD, 0.5);
    s.cam({ pos: () => S.M_g.clone().addScaledVector(F, -3.5).addScaledVector(R, 2.8).setY(1.5), look: () => S.G.y > 3 ? S.G.clone() : sk.pos.clone().setY(3), fov: 62, blend: 0.3 });
  });
  s.every(T.leap, 3.0, 0.08, () => { g.fx.sparks(S.G.clone(), 3, GOLD2, 9); });
  // split → five pillars
  s.at(T.split, () => {
    s.stop(0.06); s.flash(0.5); s.sfx.riser(0.5, 200, 2400, 'square', 0.1); s.sfx.zap(5); g.say2(sk, 'Phân!');
    s.vfx.shock(S.G.clone(), 7, GOLD2, 0.5, { flat: false });
    s.vfx.particles({ at: S.G.clone(), n: 200, spread: 'sphere', speed: 20, life: 1.0, colors: [0xffffff, GOLD], drag: 2, size: 0.18 });
    s.cam({ pos: () => around(40 + (s.t - T.split) * 1.5, 2.6 + (s.t - T.split) * 0.12, 24 + (s.t - T.split) * 1.5, O), look: () => O.clone().setY(13), fov: 60, blend: 0.3 });
  });
  for (let i = 0; i < 5; i++) {
    const hitT = T.split + 0.05 + i * 0.07 + 0.4;
    s.at(hitT, () => {
      const c = S.corners[i];
      s.stop(0.04); s.shake(0.45); s.sfx.crack(); s.sfx.boom(0.5);
      s.vfx.shock(stageFloor(c), 8, GOLD, 0.6, { ground: true }); g.fx.dustPuff(stageFloor(c), 8, 0xf2d58a, 1.2);
      s.vfx.particles({ at: c.clone().setY(0.4), n: 80, spread: 'up', speed: 16, life: 1.0, colors: [0xffffff, FLAME], gravity: 10, size: 0.2 });
      g.fx.bolt(c.clone().setY(40), c.clone().setY(0.5), GOLD2, 0.4, 1.4, 0.2, false);
      g.post.shockAt(c.clone().setY(1), 0.35, 1.1, 0.5);
      s.hit(0.02, { sfx: 'heavy', power: 0.6 });
    });
  }
  s.at(T.pillarHit + 0.2, () => { s.sfx.zap(8); s.sfx.chord([0, 7, 12, 19], 196, 2.2, 'triangle', 0.07); s.pose(s.v, P.bound); g.say2(sk, 'Phong ấn — khóa!'); });
  s.every(T.pillarHit + 0.3, 4.7, 0.3, () => { s.hit(0.015, { sfx: 'light', power: 0.35 }); s.sfx.zap(2); g.fx.bolt(V(O.x, 24, O.z), O.clone().setY(1.5), GOLD2, 0.2, 1.0, 0.1, false); });

  // =============================================================== DIỄN BIẾN
  s.at(T.gather - 0.05, () => {
    s.sfx.horn(98, 2.4); s.sfx.riser(2.0, 100, 1600, 'sawtooth', 0.12); g.say2(sk, 'Vạn bổng — quy nhất!'); s.flash(0.35);
    s.cam({ pos: () => O.clone().addScaledVector(F, -26).addScaledVector(R, 14).setY(2.0), look: () => S.G.clone().add(V(0, 8 + 20 * sstep(T.grow0, T.grow1, s.t), 0)), fov: 66, blend: 0.4 });
  });
  s.every(T.gather, T.grow1, 0.2, () => { g.fx.light(S.G.clone(), FLAME, 6, .3, 22); });
  s.at(T.grow0, () => {
    s.sfx.rumble(2.0, 0.5); s.sfx.boom(1.6); s.shake(0.5);
    s.vfx.shock(S.G.clone(), 14, FLAME, 1.0, { flat: false }); g.post.shockAt(S.G.clone(), 0.5, 1.0, 0.8);
    g.say2(sk, 'Biến!');
  });
  s.at(T.grow1, () => { s.sfx.gong(65); s.flash(0.4); s.shake(0.5); g.post.shockAt(S.G.clone().add(V(0, 40, 0)), 0.5, 1.0, 0.8); });
  s.at(T.palm0, () => {
    s.sfx.choir(110, 2.6); s.sfx.bell(440, 2.4); s.pose(sg, P.palm, true); g.say2(sg, 'Pháp Ấn Song Chưởng!'); s.flash(0.6);
    s.vfx.shock(stageFloor(S.M_g), 12, GOLD2, 0.8, { ground: true });
    s.vfx.particles({ at: sg.pos.clone().setY(1.6), n: 200, spread: 'sphere', speed: 12, life: 1.3, colors: [0xffffff, GOLD], drag: 2, size: 0.2 });
  });
  s.at(5.9, () => {
    s.cam({ pos: () => O.clone().addScaledVector(F, -(36 - 3 * seg(5.9, T.rise0, s.t))).setY(8 + 4 * seg(5.9, T.rise0, s.t)), look: () => O.clone().setY(8), fov: 54, blend: 0.45 });
  });
  s.every(T.palm0, T.still1, 0.5, () => { s.hit(0.011, { sfx: 'light', power: 0.3 }); g.fx.light(O.clone().setY(3), GOLD, 4, .25, 14); });
  s.every(T.palm0 + 0.3, T.palm1, 0.28, i => { const side = i % 2 ? 1 : -1; g.fx.sparks(O.clone().add(V(R.x * side * S.gap, 5 + (i % 4) * 2, R.z * side * S.gap)), 6, GOLD2, 7); });
  s.at(T.palm1, () => { s.sfx.rumble(1.2, .4); s.sfx.crack(); s.shake(0.4); });

  // =============================================================== CAO TRÀO
  s.at(T.rise0, () => {
    s.sfx.whoosh(0.9, 1400, 0.3); s.sfx.riser(0.9, 90, 1300, 'sawtooth', 0.1); g.say2(sk, 'Lên chín tầng mây!');
    s.cam({ pos: () => O.clone().addScaledVector(R, -26).addScaledVector(F, -12).setY(3), look: () => S.G.clone().add(V(0, -6, 0)), fov: 64, blend: 0.3 });
  });
  s.at(T.still0, () => {
    s.sfx.silence(); s.sfx.voidHum(1.2); s.flash(0.2);
    const t0 = s.t;
    s.cam({ pos: () => O.clone().addScaledVector(F, -(26 - 12 * seg(t0, T.still1, s.t))).setY(7.5 - 3 * seg(t0, T.still1, s.t)), look: () => O.clone().setY(5.5), fov: 54, blend: 0.4, roll: () => 0.03 * Math.sin(s.t * 0.7) });
  });
  s.at(T.still1 - 0.12, () => { s.sfx.riser(0.5, 60, 2600, 'sawtooth', 0.14); });
  s.at(T.still1, () => {
    s.sfx.whoosh(0.5, 2600, 0.4); s.pose(sk, P.dive, true); g.say2(sk, 'Phá Toái!');
    s.cam({ pos: () => O.clone().addScaledVector(F, -17).setY(2.4), look: () => O.clone().setY(THREE.MathUtils.lerp(8, 1.5, seg(T.still1, T.impact, s.t))), fov: 62, blend: 0.12 });
  });
  s.at(T.impact, () => {
    s.stop(0.2); s.flash(1); s.shake(1.2); s.sfx.boom(2.6); s.sfx.thunder(1.5); s.sfx.gong(55); s.sfx.crack();
    s.vfx.shock(stageFloor(O), 40, GOLD2, 1.0, { ground: true }); s.vfx.shock(O.clone().setY(2), 22, 0xffffff, 0.6, { flat: false });
    s.vfx.particles({ at: O.clone().setY(1), n: 420, spread: 'sphere', speed: 26, life: 1.4, colors: [0xffffff, GOLD], drag: 1.4, size: 0.22 });
    g.post.shockAt(O.clone().setY(1.5), 1.2, 1.3, 0.9); g.post.impactFrame(0.08, 0xfff2c0);
    s.hit(0.18, { sfx: 'huge', power: 2.0 }); s.pose(s.v, P.hurt, true);
    s.cam({ pos: () => around(30 - 10 * seg(T.impact, T.boom, s.t), 0.55 + 0.4 * seg(T.impact, T.boom, s.t), 9 - 4 * seg(T.impact, T.boom, s.t), O), look: () => O.clone().setY(3), fov: 52 - 10 * seg(T.impact + 0.5, T.boom, s.t), blend: 0.08 });
  });
  s.every(T.impact + 0.1, T.boom - 0.1, 0.18, i => {
    const u = seg(T.impact, T.boom, s.t);
    s.vfx.particles({ at: O.clone().setY(2.5), n: full ? 120 : 50, spread: 'implode', radius: 12 + 14 * (1 - u), life: 0.7, colors: [0xffffff, GOLD], size: 0.2, swirl: 3 });
    if (i % 2 === 0) s.shake(0.25 + 0.5 * u);
  });
  s.at(T.impact + 0.12, () => {
    s.sfx.voidHum(1.5); s.sfx.riser(1.4, 70, 2400, 'sawtooth', 0.14);
    s.vfx.orb(O.clone().setY(2.5), 1.4, 0xffffff, GOLD, 1.5, { style: 1, grow: 2.0 });
  });
  for (const [dt0, f] of [[0.35, 0.05], [0.8, 0.05], [1.2, 0.05]] as const) s.at(T.impact + dt0, () => { s.hit(f, { sfx: 'heavy', power: 1.0 }); s.sfx.crack(); });
  s.span(T.impact + 0.2, T.boom, u => {
    const lift = Math.sin(u * Math.PI * 0.5) * 3.8;
    s.v.pos.y = lift; if (s.v.alive) s.v.root.rotation.y += 0.25 * u;
    g.post.setSingularity(O.clone().setY(2.5 + lift * 0.3), 3 + 5 * u, 0.35 + 0.65 * u);
  });
  s.at(T.boom - 0.12, () => { s.stop(0.12); });
  s.at(T.boom, () => {
    g.post.setSingularity(null); s.v.pos.y = 0.5;
    s.flash(1); s.stop(0.12); s.shake(1.5); s.sfx.boom(3); s.sfx.thunder(2); s.sfx.rend(1.6); s.sfx.choir(98, 3.0); s.sfx.horn(82, 2.6);
    s.sfx.chord([0, 7, 12, 16, 19, 24], 196, 3.4, 'triangle', 0.09);
    g.post.shockAt(O.clone().setY(2), 1.8, 1.2, 1.4); g.post.impactFrame(0.07, 0xffffff);
    s.vfx.shock(stageFloor(O), 80, GOLD2, 1.9, { ground: true }); s.vfx.shock(stageFloor(O), 55, FLAME, 1.4, { ground: true, delay: 0.12 });
    s.vfx.shock(O.clone().setY(2), 50, 0xffffff, 0.9, { flat: false });
    for (let i = 0; i < 3; i++) s.vfx.particles({ at: O.clone().setY(1 + i), n: 520, spread: i === 0 ? 'sphere' : i === 1 ? 'disc' : 'up', speed: 38 - i * 6, life: 2.4, colors: [0xffffff, i === 2 ? FLAME : GOLD], drag: 0.9, size: 0.26, gravity: i === 2 ? 4 : 0, turb: 6 });
    s.finish({ kb: 22, up: 16 });
    g.say2(sk, 'Hồng thủy kim quang — xóa sổ!');
    s.cam({ pos: () => around(22 + 33 * easeOut(seg(T.boom, T.boom + 2.6, s.t)), 0.55 + 0.9 * seg(T.boom, T.boom + 3.5, s.t), 6 + 28 * easeOut(seg(T.boom, T.boom + 2.2, s.t)) - 22 * seg(T.boom + 2.6, DUR, s.t), O), look: () => O.clone().setY(8 + 4 * seg(T.boom, DUR, s.t)), fov: 58 + 8 * seg(T.boom, T.boom + 2, s.t), blend: 0.06 });
  });
  s.every(T.boom + 0.1, T.boom + 2.6, 0.22, i => {
    s.shake(0.55 * Math.exp(-(s.t - T.boom) * 0.9));
    const a = i * 2.399, r = 8 + (i % 6) * 6;
    g.fx.lightning(O.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)), 24, GOLD2);
    s.vfx.particles({ at: O.clone().add(V(Math.cos(a) * r, 1, Math.sin(a) * r)), n: 60, spread: 'up', speed: 24, life: 1.4, colors: [GOLD2, FLAME], gravity: -2, size: 0.24 });
  });
  s.at(T.boom + 2.0, () => { s.pose(sg, P.stand); s.sfx.shimmer(2.4, 1700); });

  // =============================================================== the whole machine
  frame(s, S);
}

export const thienDinhArt: TeamArtDef = {
  id: 'thiendinh', name: 'LIÊN HỢP · THIÊN ĐÌNH PHÁ TOÁI', vi: 'Đài Sen Hoàng Kim · Vạn Bổng Phong Ấn · Thiên Quân Thần Bổng × Đại Chưởng Ấn · Ngũ Hành Phá Toái',
  style: 'power',
  desc: 'Sonkong + Senguko: biển mây vàng kim, Đại Liên Hoa & 5 Cột Trụ Thiết Bổng → Đại Thiết Bổng to bằng núi × Pháp Ấn Song Chưởng → điểm kỳ dị và Đại Hồng Thủy Kim Quang.',
  members: [['linhhau'], ['kimquang']],
  trigger: { kind: 'field', range: 15, radius: 15, time: 0.8 }, dmg: 190, dur: DUR, col: [0xffc93a, 0xff5a1a, 0x1a0a00], authoredFinish: true,
  motif: { notes: [0, 7, 12, 16, 19, 24, 19, 12], base: 196, type: 'triangle' },
  script,
};
