import * as THREE from 'three';
import type { ArtScene } from './director';
import { P } from './director';
import { V, lerp, ease, easeOut, easeIn } from './kit';
import { audio } from '../audio';
import type { LinhHauModel } from '../linhhauModel';
import { KimCoBong, SweepTrail, CloudField, Streaks, eyeFlare, haloMesh, buildCracks, holdWith, shellMat, shellGeo, type CrackSet } from './sonkongRig';

/**
 * SONKONG · R — "NHƯ Ý · TỀ THIÊN PHÁ THIÊN" (3v3 Tuyệt Kỹ)
 *
 *  0.00  Tung người   — squat, spring off the ground, Cân Đẩu Vân blooms under his feet
 *  0.78  Hỏa Nhãn     — golden-fire eyes ignite (face close-up), staff drawn at normal size
 *  0.80  Xoay gậy     — helicopter spin → fire-wheel spin, staff swells, trails paint flaming discs
 *  1.85  Phóng đại    — staff raised vertical and grows to a 38 m Kim Cô Bổng, spring overshoot, Đại Thánh halo
 *  3.05  Khuấy càn khôn — tip sweeps a sky-ring, cloud vortex + wind streaks, inertia bend
 *  3.80  Tụ lực       — pull back over the shoulder
 *  4.15  Giáng đòn    — hands slide down, staff crashes onto the target (tip locked on the anchor)
 *  4.40  Va chạm      — hit-stop, shock column, lava fissures, geysers, camera crane
 *  4.75  Thu côn      — staff shrinks back to hand size, Sonkong rides the cloud down
 */
const UP = V(0, 1, 0);
const D2R = Math.PI / 180;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => ease(clamp01((x - a) / (b - a)));
const backOut = (u: number) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const nlerp = (a: THREE.Vector3, b: THREE.Vector3, k: number, out = new THREE.Vector3()) => out.copy(a).lerp(b, k).normalize();

// ------------------------------------------------------------------ timeline constants
const T = { crouch: 0.3, leap: 0.8, spin2: 1.35, raise: 1.85, grow: 2.3, stir: 3.05, pull: 3.8, down: 4.15, hit: 4.4, hold: 4.75, shrink: 5.85 };
const HC = 9.17;          // cloud height (feet)
const HANDS = 2.3;        // hands above feet while the staff is held overhead
const LEN_F = 36, RAD_BIG = 1.5, END_F = 14, END_ANG = 145 * D2R;

interface St {
  staff: KimCoBong; trailA: SweepTrail; trailB: SweepTrail; cloud: CloudField; streaks: Streaks;
  aura: THREE.Mesh; auraM: THREE.ShaderMaterial; halo: THREE.Mesh; eyes: THREE.Mesh[]; cracks: CrackSet | null;
  column: THREE.Mesh[]; columnM: THREE.ShaderMaterial[]; geysers: THREE.Mesh[]; geyserM: THREE.ShaderMaterial[];
  O: THREE.Vector3; F: THREE.Vector3; R: THREE.Vector3; G0: THREE.Vector3; C0: THREE.Vector3; dEnd: THREE.Vector3; Gend: THREE.Vector3; Gd: THREE.Vector3;
  feet: THREE.Vector3; G: THREE.Vector3; dir: THREE.Vector3; lenF: number; lenB: number; rad: number;
  pG: THREE.Vector3; pDir: THREE.Vector3; pLenF: number; pT: number;
  tipPrev: THREE.Vector3; tipVel: THREE.Vector3; bend: THREE.Vector3; bendV: THREE.Vector3; wob: number;
  phi1: number; phiT: number; impactT: number; hidden: THREE.Object3D | null; geyserN: number; lastPose: string;
  unitStaffVisible: boolean; crackRnd: number; spd: number;
}

/** staff spin angle: helicopter then fire-wheel, integrated analytically so it is frame-rate independent */
function phiAt(t: number) {
  if (t <= T.leap) return 0;
  const a = Math.min(t, T.spin2) - T.leap, w1 = 0.55;
  let phi = 6 * a + 24 * w1 * Math.pow(a / w1, 2.5) / 2.5;
  if (t > T.spin2) { const b = Math.min(t, T.raise) - T.spin2; phi += 30 * b - 4 * b * b / (2 * 0.5); }
  return phi;
}

function init(s: ArtScene): St {
  const { g, c, vfx } = s, fx = g.fx;
  const O = s.origin.clone(), F = s.fwd.clone(), R = s.right.clone();
  const staff = new KimCoBong(fx);
  const trailA = new SweepTrail(fx, 260, 0.55, 0xfff0b0, 0xffb42a, 0xd8280e, 1.4);
  const trailB = new SweepTrail(fx, 260, 0.38, 0xffffff, 0xffe27a, 0xff9a22, 2.4);
  const cloud = new CloudField(fx), streaks = new Streaks(fx), halo = haloMesh(fx);
  const auraM = shellMat(fx, 3.4, 0.85, 1.0, 3.0), aura = new THREE.Mesh(shellGeo(), auraM); aura.frustumCulled = false;
  const eyes = [eyeFlare(fx), eyeFlare(fx)];
  for (const o of [staff.group, trailA.mesh, trailB.mesh, cloud.mesh, streaks.mesh, halo, aura, ...eyes]) vfx.attach(o, 9);
  const column: THREE.Mesh[] = [], columnM: THREE.ShaderMaterial[] = [], geysers: THREE.Mesh[] = [], geyserM: THREE.ShaderMaterial[] = [];
  const mkCol = (r: number, h: number, spread: number, stream: number) => { const m = shellMat(fx, h, r, spread, stream), me = new THREE.Mesh(shellGeo(), m); me.frustumCulled = false; me.visible = false; vfx.attach(me, 9); return { m, me }; };
  for (const [r, h, sp, st] of [[4.2, 34, 0.9, 6], [2.2, 40, 0.5, 8]] as const) { const k = mkCol(r, h, sp, st); column.push(k.me); columnM.push(k.m); }
  for (let i = 0; i < 9; i++) { const k = mkCol(0.7, 8, 0.6, 7); geysers.push(k.me); geyserM.push(k.m); }
  const G0 = O.clone().addScaledVector(F, -5);
  const dEnd = UP.clone().multiplyScalar(Math.cos(END_ANG)).addScaledVector(F, Math.sin(END_ANG));
  const Gend = O.clone().addScaledVector(dEnd, -END_F);
  const C0 = Gend.clone(); C0.y = HC;
  const Gd = C0.clone().setY(HC + HANDS);
  // hide the real in-hand staff for the duration; restored in cleanup()
  const lm = c.m as unknown as LinhHauModel; const pivot = lm.staff?.pivot ?? null; if (pivot) pivot.visible = false;
  const rigPhi1 = phiAt(T.raise);
  // fire-wheel plane axis = right; the staff rises to vertical after one more sweep
  const dUp = Math.atan2(UP.dot(new THREE.Vector3().crossVectors(R, F)), UP.dot(F));
  const phiT = dUp + Math.PI * 2 * Math.ceil((rigPhi1 + 4.5 - dUp) / (Math.PI * 2));
  const st: St = {
    staff, trailA, trailB, cloud, streaks, aura, auraM, halo, eyes, cracks: null, column, columnM, geysers, geyserM,
    O, F, R, G0, C0, dEnd, Gend, Gd, feet: G0.clone(), G: G0.clone().setY(1.1), dir: F.clone(), lenF: 1.3, lenB: 0.9, rad: 0.05,
    pG: G0.clone(), pDir: F.clone(), pLenF: 1.3, pT: -1, tipPrev: G0.clone(), tipVel: V(), bend: V(), bendV: V(), wob: 0,
    phi1: rigPhi1, phiT, impactT: -1, hidden: pivot, geyserN: 0, lastPose: '', unitStaffVisible: false, crackRnd: 0, spd: 0,
  };
  for (const e of eyes) e.visible = false;
  return st;
}

/** The whole choreography as a pure function of time → rig state. */
function solve(S: St, t: number) {
  const { O, F, R, G0, C0, Gd, Gend, dEnd } = S;
  const tmp = V(), a = V(), n = V();
  let lenF = 1.3, lenB = 0.9, rad = 0.05;
  const dir = S.dir;
  // ---- feet / hand anchor
  const handsOff = V();
  if (t < T.stir) {
    if (t < T.crouch) S.feet.copy(G0);
    else if (t < T.leap) { const u = (t - T.crouch) / (T.leap - T.crouch); S.feet.lerpVectors(G0, C0, ease(u)); S.feet.y = HC * (1 - Math.pow(1 - u, 2.4)); }
    else S.feet.copy(C0).setY(HC + 0.22 * Math.sin((t - T.leap) * 3.1) * smooth(T.leap, 1.3, t) * (1 - smooth(2.5, T.stir, t)));
    // hands: guard → overhead (helicopter) → chest (fire wheel) → overhead (raise)
    if (t < T.leap) handsOff.set(0, 1.05, 0).addScaledVector(F, 0.5).lerp(a.set(0, 2.45, 0), smooth(T.crouch, T.leap, t));
    else if (t < T.spin2) handsOff.set(0, 2.45, 0);
    else if (t < T.raise) handsOff.set(0, 2.45, 0).lerp(tmp.set(0, 1.7, 0).addScaledVector(F, 0.8), smooth(T.spin2, T.raise, t));
    else handsOff.set(0, 1.7, 0).addScaledVector(F, 0.8).lerp(tmp.set(0, HANDS, 0), smooth(T.raise, 2.6, t));
    S.G.copy(S.feet).add(handsOff);
  }
  // ---- staff axis + size
  if (t < T.leap) {
    const k = smooth(T.crouch, T.leap, t);
    nlerp(a.copy(F).multiplyScalar(0.8).addScaledVector(UP, 0.6), F, k, dir);
    lenF = 1.3; lenB = 0.9; rad = 0.05;
  } else if (t < T.raise) {
    const u2 = smooth(T.spin2, T.raise, t);
    n.copy(UP).lerp(R, u2).normalize();
    a.copy(F).addScaledVector(n, -F.dot(n)).normalize();
    const phi = phiAt(t); const side = tmp.crossVectors(n, a);
    dir.copy(a).multiplyScalar(Math.cos(phi)).addScaledVector(side, Math.sin(phi)).normalize();
    const L = t < T.spin2 ? lerp(2.2, 6.4, easeOut(clamp01((t - T.leap) / 0.55))) : lerp(6.4, 16, ease(u2));
    lenF = L / 2; lenB = L / 2; rad = lerp(0.05, 0.2, ease(clamp01((t - 1.0) / 0.85)));
  } else if (t < T.stir) {
    const u = clamp01((t - T.raise) / 0.8);
    n.copy(R); a.copy(F); const side = tmp.crossVectors(n, a);
    const phi = S.phi1 + (S.phiT - S.phi1) * easeOut(u);
    dir.copy(a).multiplyScalar(Math.cos(phi)).addScaledVector(side, Math.sin(phi)).normalize();
    const gr = backOut(clamp01((t - T.grow) / 0.7));
    lenF = lerp(8, LEN_F, gr); lenB = lerp(8, 1.6, ease(u)); rad = lerp(0.2, RAD_BIG, backOut(clamp01((t - T.grow) / 0.7)));
    if (t >= T.grow) { lenF = Math.max(lenF, 8); }
  } else if (t < T.hit) {
    S.G.copy(Gd);
    lenF = LEN_F; lenB = 1.6; rad = RAD_BIG;
    if (t < T.pull) {
      const u = (t - T.stir) / (T.pull - T.stir), th = lerp(0, 38 * D2R, ease(clamp01(u * 2.5)));
      const phi = Math.PI - 2.4 * Math.PI * (1 - Math.pow(u, 1.6));
      dir.copy(UP).multiplyScalar(Math.cos(th)); tmp.copy(F).multiplyScalar(Math.cos(phi)).addScaledVector(R, Math.sin(phi)); dir.addScaledVector(tmp, Math.sin(th)).normalize();
    } else if (t < T.down) {
      const th = -lerp(38, 55, ease((t - T.pull) / (T.down - T.pull))) * D2R;
      dir.copy(UP).multiplyScalar(Math.cos(th)).addScaledVector(F, Math.sin(th)).normalize();
    } else {
      const w = (t - T.down) / (T.hit - T.down), th = lerp(-55 * D2R, END_ANG, w * w);
      dir.copy(UP).multiplyScalar(Math.cos(th)).addScaledVector(F, Math.sin(th)).normalize();
      const k = Math.pow(w, 1.4); lenF = lerp(LEN_F, END_F, k); lenB = lerp(1.6, LEN_F + 1.6 - END_F, k);
      S.G.lerpVectors(Gd, Gend, ease(w));
      S.G.y -= Math.sin(w * Math.PI) * 0.6;
    }
    S.feet.copy(S.G).addScaledVector(UP, -HANDS);
  } else {
    // impact → hold → shrink; tip pinned on the anchor
    rad = RAD_BIG; lenF = END_F; lenB = LEN_F + 1.6 - END_F; dir.copy(dEnd);
    if (t >= T.hold) {
      const u = ease(clamp01((t - T.hold) / (T.shrink - T.hold)));
      const fin = tmp.copy(F).multiplyScalar(0.25).addScaledVector(UP, -0.97).normalize();
      nlerp(dEnd, fin, u, dir);
      lenF = lerp(END_F, 1.5, u); lenB = lerp(LEN_F + 1.6 - END_F, 0.8, u); rad = lerp(RAD_BIG, 0.05, Math.pow(u, 0.8));
      S.G.copy(O).addScaledVector(dir, -lenF);
      S.feet.copy(S.G).addScaledVector(UP, -lerp(HANDS, 1.45, u));
    } else {
      S.G.copy(Gend);
      S.feet.copy(S.G).addScaledVector(UP, -HANDS);
    }
  }
  S.lenF = lenF; S.lenB = lenB; S.rad = rad;
}

const _q = new THREE.Quaternion();

export function sonkongScript(s: ArtScene) {
  const { c, g, vfx } = s;
  const first = !s.vars.sk;
  const S = (s.vars.sk ??= init(s)) as St;
  const t = s.t, dt = Math.max(1e-4, s.dt || 1 / 60), { O, F, R } = S;
  const cam = g.camera;
  const inward = (p: THREE.Vector3) => { const d = V(-p.x, 0, -p.z); return d.length() < 10 ? R.clone() : d.normalize(); };
  const perp = (d: THREE.Vector3) => V(-d.z, 0, d.x);
  const inO = inward(O), pO = perp(inO);

  if (first) {
    s.onExit(() => sonkongCleanup(s));
    s.pose(c, P.land, true);
    s.cam({ pos: () => O.clone().addScaledVector(F, -5).addScaledVector(R, 5.2).setY(0.8), look: () => S.feet.clone().setY(S.feet.y + 1.6), fov: 56, blend: 0 });
    s.say('Tề Thiên Đại Thánh tại đây!');
    audio.gong();
  }

  // ------------------------------------------------------------------ solve + secondary motion
  solve(S, t);
  const tip = S.G.clone().addScaledVector(S.dir, S.lenF);
  if (S.pT >= 0) {
    const v = tip.clone().sub(S.tipPrev).divideScalar(dt);
    S.tipVel.lerp(v, 1 - Math.exp(-dt * 30));
  }
  S.tipPrev.copy(tip);
  // heavy staff: tip lags its own velocity → spring-damped bow; overshoot ripples after each stop
  const lat = S.tipVel.clone(); lat.addScaledVector(S.dir, -lat.dot(S.dir));
  const maxBend = S.lenF * 0.14;
  const want = lat.multiplyScalar(-0.0085 * Math.min(1, S.rad * 3.2 + 0.15)); if (want.length() > maxBend) want.setLength(maxBend);
  const k = 90, d = 11;
  S.bendV.addScaledVector(want.clone().sub(S.bend), k * dt).multiplyScalar(Math.exp(-d * dt)); S.bend.addScaledVector(S.bendV, dt);
  const growKick = t > T.grow && t < T.stir ? Math.sin((t - T.grow) * 11) * Math.exp(-(t - T.grow) * 2.2) * S.lenF * 0.035 : 0;
  const side = V().crossVectors(S.dir, UP); if (side.lengthSq() < 1e-4) side.copy(R); side.normalize();
  const bendNow = S.bend.clone().addScaledVector(side, growKick);

  // angular speed → trail strength
  const dirDot = THREE.MathUtils.clamp(S.pDir.dot(S.dir), -1, 1), angSpd = S.pT >= 0 ? Math.acos(dirDot) / dt : 0;
  S.spd += (angSpd - S.spd) * Math.min(1, dt * 20);
  const w = clamp01((S.spd - 3) / 7) * (t < T.hold ? 1 : 0.0);

  // heat / glow envelopes
  const sinceHit = t - T.hit;
  const heat = THREE.MathUtils.clamp(0.28 + S.spd * 0.03 + smooth(T.raise, T.grow + 0.5, t) * 0.55 + (sinceHit > 0 ? Math.exp(-sinceHit * 1.3) * 0.5 : 0), 0, 1.4) * (t > T.hold ? 1 - smooth(T.hold, T.shrink, t) * 0.7 : 1);
  const glow = clamp01(0.25 + smooth(T.raise, T.grow + 0.4, t) * 0.75 + (sinceHit > 0 && sinceHit < 1.2 ? 0.6 : 0));
  const flash = sinceHit > 0 && sinceHit < 0.16 ? (1 - sinceHit / 0.16) * 0.75 : 0;
  const ringT = t > T.grow - 0.1 && t < T.hit + 0.9 ? t * 0.9 : -1;

  const butt = S.G.clone().addScaledVector(S.dir, -S.lenB);
  S.staff.set(butt, S.dir, S.lenF + S.lenB, S.rad, heat, glow, flash, bendNow, ringT);

  // trails: sub-sample prev→cur so fast spins stay round
  if (S.pT >= 0 && w > 0.02) {
    for (let i = 1; i <= 4; i++) {
      const f = i / 4, dd = nlerp(S.pDir, S.dir, f), gg = S.pG.clone().lerp(S.G, f), lf = lerp(S.pLenF, S.lenF, f), tt = S.pT + (t - S.pT) * f;
      S.trailA.push(gg.clone().addScaledVector(dd, lf * 0.42), gg.clone().addScaledVector(dd, lf), tt, w);
      S.trailB.push(gg.clone().addScaledVector(dd, lf * 0.82), gg.clone().addScaledVector(dd, lf * 1.0), tt, w);
    }
  }
  S.trailA.life = t >= T.stir && t < T.hit ? 0.8 : 0.5; // the sky-ring lingers long enough to close
  S.trailA.update(t); S.trailB.update(t);
  S.pG.copy(S.G); S.pDir.copy(S.dir); S.pLenF = S.lenF; S.pT = t;

  // ------------------------------------------------------------------ Sonkong's body
  const pose = t < T.crouch ? 'land' : t < T.leap ? 'air' : t < T.raise ? 'cast' : t < T.pull ? 'slashHigh' : t < T.down ? 'lean' : t < T.hit ? 'slam' : t < T.hold ? 'slam' : t < T.shrink ? 'land' : 'stand';
  if (pose !== S.lastPose) { S.lastPose = pose; s.pose(c, P[pose]); }
  c.pos.copy(S.feet);
  const yaw = Math.atan2(F.x, F.z); c.yaw = yaw; c.root.rotation.y = yaw; c.vel.set(0, 0, 0);
  c.root.updateMatrixWorld(true);
  const gripSide = R.clone();
  holdWith(c, 'R', S.G.clone().addScaledVector(gripSide, -0.16));
  holdWith(c, 'L', S.G.clone().addScaledVector(gripSide, 0.16));

  // ------------------------------------------------------------------ Cân Đẩu Vân + vortex + streaks
  const cloudC = S.feet.clone().setY(S.feet.y - 0.28);
  const plat = t < 0.72 ? 0 : backOut(clamp01((t - 0.72) / 0.35)) * (1 - smooth(5.5, 5.95, t));
  const vort = Math.min(smooth(1.2, 1.8, t) * 0.45 + smooth(T.raise, T.stir - 0.1, t) * 0.55, 1) * (1 - smooth(T.hit, 5.2, t));
  // At impact the cloud would sit between the lens and both actors.
  // Compress it under the staff without changing its flight path.
  const cloudRead = 1 - .8 * smooth(T.down, T.hit, t);
  S.cloud.update(t, dt, cloudC, plat * cloudRead, vort * cloudRead, 0.25 + 0.6 * smooth(T.raise, T.stir, t) + (sinceHit > 0 ? 0.3 : 0), S.feet.clone());
  const sAmt = clamp01(smooth(0.9, 1.5, t) * 0.5 + smooth(T.raise, T.stir, t) * 0.5) * (1 - smooth(T.hit, T.hit + 0.5, t));
  S.streaks.update(t, S.feet.clone(), sAmt, 12 + S.lenF * 0.5, cam.position);

  // body flame aura (yêu khí / thánh khí rising around the torso)
  S.aura.position.copy(S.feet); S.auraM.uniforms.uHeat.value = smooth(0.9, 1.4, t) * clamp01(0.12 + smooth(1.2, T.raise, t) * 0.4 + smooth(T.raise, T.stir, t) * 0.4 + (sinceHit > 0 ? Math.exp(-sinceHit * 1.5) * 0.5 : 0)) * (1 - smooth(T.hold, T.shrink, t));

  // Hỏa Nhãn Kim Tinh + Đại Thánh halo (billboards)
  const lm = c.m as unknown as LinhHauModel;
  const eyeA = (t > 0.74 ? 0.55 + 0.45 * Math.exp(-(t - 0.78) * 2.2) : 0) * (1 - smooth(T.hold, T.shrink, t)) + (Math.abs(t - T.down) < 0.12 ? 0.8 : 0) + (sinceHit > 0 ? Math.exp(-sinceHit * 4) : 0);
  for (let i = 0; i < 2; i++) {
    const e = S.eyes[i], m = lm.eyes?.[i]; e.visible = eyeA > 0.01 && !!m;
    if (!e.visible) continue;
    m.getWorldPosition(e.position); e.quaternion.copy(cam.quaternion);
    const dist = cam.position.distanceTo(e.position), sc = THREE.MathUtils.clamp(dist * 0.02, 0.1, 1.1) * (0.8 + 0.5 * eyeA);
    e.scale.set(sc * 1.6, sc, 1); (e.material as THREE.ShaderMaterial).uniforms.uA.value = eyeA;
  }
  const haloA = smooth(2.2, 2.9, t) * (1 - smooth(T.hold, T.shrink, t)) + (sinceHit > 0 ? Math.exp(-sinceHit * 3) * 0.6 : 0);
  S.halo.visible = haloA > 0.01;
  if (S.halo.visible) {
    const chest = c.m.rig.j.chest.getWorldPosition(V()), toCam = cam.position.clone().sub(chest).normalize();
    S.halo.position.copy(chest).addScaledVector(toCam, -1.1).addScaledVector(UP, 0.35); S.halo.quaternion.copy(cam.quaternion);
    const sc = 3.4 + 1.2 * Math.sin(t * 5) * 0.1 + smooth(T.raise, T.stir, t) * 2.4; S.halo.scale.setScalar(sc);
    (S.halo.material as THREE.ShaderMaterial).uniforms.uA.value = haloA * 1.1;
  }

  // victim: pinned under the Đại Thánh pressure, trembling harder as the pole falls
  if (t < T.hit && s.v.alive) { s.v.pos.set(O.x, 0.35 + 0.25 * smooth(T.stir, T.down, t) + 0.05 * Math.sin(t * 40) * smooth(1, T.down, t), O.z); }

  // ------------------------------------------------------------------ beats: camera / audio / sky / damage / ground
  // ---- 0.00 launch
  s.at(T.crouch, () => {
    g.fx.dustPuff(S.G0.clone(), 16, 0xd8c08a, 2); g.fx.ring(S.G0, 3.2, 0xffcb3b, 0.5); vfx.glyph(S.G0.clone().setY(0.08), 3.4, 0xffcb3b, 'star', 0.9);
    s.sfx.whoosh(0.5, 900, 0.5); s.shake(0.3);
    s.cam({ pos: () => O.clone().addScaledVector(F, -3).addScaledVector(R, 6.5).setY(0.6), look: () => S.feet.clone().setY(S.feet.y + 2.2), fov: 62, blend: 0.18 });
  });
  s.at(0.72, () => { g.fx.smoke(cloudC.clone(), 14, 0xfff0c0, 1.5, 1.4); g.fx.ring(cloudC, 2.8, 0xffe9a8, 0.45); s.sfx.riser(0.6, 200, 800, 'square', 0.08); });
  // ---- 0.78 Hỏa Nhãn close-up
  s.at(0.78, () => {
    s.flash(0.55); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.9); s.sfx.hit(1.2); s.vfx.impact(S.feet.clone().setY(S.feet.y + 1.7), 0xffcb3b, 0xffffff, 0.6);
    s.cam({ pos: () => c.m.rig.j.head.getWorldPosition(V()).addScaledVector(F, 2.7).addScaledVector(R, 0.9).add(V(0, 0.05, 0)), look: () => c.m.rig.j.head.getWorldPosition(V()).add(V(0, -0.05, 0)), fov: 30, blend: 0.1 });
  });
  // Ride the cloud around the staff instead of orbiting a fixed world compass.
  s.at(1.18, () => s.cam({ pos: () => { const a = 0.7 + (s.t - 1.18) * 1.15, p = S.feet; return V(p.x + Math.sin(a) * 12 + F.x * 3, p.y + 4.2 + (s.t - 1.18) * 2.2, p.z + Math.cos(a) * 12 + F.z * 3); }, look: () => S.feet.clone().setY(S.feet.y + 2.3), fov: 52, blend: 0.22 }));
  s.at(1.3, () => { s.hit(0.04, { sfx: 'light', power: 0.6 }); s.sfx.whoosh(0.4, 2400, 0.4); });
  s.every(0.95, 1.85, 0.16, i => { if (i % 2 === 0) s.sfx.whoosh(0.18, 1800 + i * 150, 0.2); });
  // ---- 1.85 raise + enlarge
  s.at(T.raise, () => {
    s.grade(0xffb060, 0.14); s.sfx.riser(1.1, 90, 900, 'square', 0.1);
    const yaw = Math.atan2(inO.x, inO.z) - Math.atan2(F.x, F.z);
    s.cam({ pos: () => V(S.feet.x + inO.x * 32 + pO.x * 6, 2.4, S.feet.z + inO.z * 32 + pO.z * 6), look: () => V(S.feet.x, S.feet.y + 2 + Math.min(S.lenF, 36) * 0.5, S.feet.z), fov: 60, blend: 0.3 });
  });
  s.at(T.grow, () => {
    s.say('Như Ý — lớn lên!'); s.sfx.boom(1.2); s.shake(0.55); s.flash(0.35); audio.gong();
    g.fx.ring(S.feet, 6, 0xffcb3b, 0.6, S.feet.y - 0.3); vfx.shock(S.feet.clone().setY(S.feet.y), 9, 0xffcb3b, 0.6, { flat: true });
    for (const sd of [-1, 1]) vfx.replica(c, 0xffcb3b, 1.1, { opacity: 0.32, upd: r => { r.position.copy(S.feet).addScaledVector(R, sd * 3.4).addScaledVector(F, -0.6); r.rotation.y = c.yaw; } });
  });
  s.at(2.55, () => { s.hit(0.04, { sfx: 'heavy', power: 0.8 }); s.sfx.rumble(1.4, 0.4); });
  // ---- 3.05 khuấy đảo càn khôn
  s.at(T.stir, () => {
    s.say('Khuấy đảo càn khôn!'); s.sfx.whoosh(0.9, 700, 0.6); s.grade(0xff9a4a, 0.18); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.6);
    s.cam({ pos: () => { const a = -0.5 + (s.t - T.stir) * 0.6, ca = Math.cos(a), sa = Math.sin(a); return V(S.Gd.x + (inO.x * ca + pO.x * sa) * 40, S.Gd.y + 6, S.Gd.z + (inO.z * ca + pO.z * sa) * 40); }, look: () => V(S.Gd.x, S.Gd.y + 14, S.Gd.z), fov: 64, blend: 0.4 });
    for (const sd of [-1, 1]) vfx.replica(c, 0xff6a2a, 0.9, { opacity: 0.3, upd: r => { r.position.copy(S.feet).addScaledVector(R, sd * 4.4).addScaledVector(F, 0.5); r.rotation.y = c.yaw; } });
  });
  s.every(3.2, 3.9, 0.17, i => { s.hit(0.045, { sfx: i % 2 ? 'heavy' : 'light', power: 0.9 }); s.sfx.whoosh(0.22, 500 + i * 60, 0.35); });
  // ---- 3.80 tụ lực: low heroic angle on the reared-back staff
  s.at(T.pull, () => {
    s.sfx.riser(0.4, 180, 1400, 'square', 0.12); s.slow(0.55, 0.28);
    s.cam({ pos: () => S.G.clone().addScaledVector(inO, 30).addScaledVector(pO, 9).setY(S.G.y + 1), look: () => S.G.clone().add(V(0, 4, 0)), fov: 50, blend: 0.16 });
  });
  // ---- 4.15 downswing: ground-level view of the falling pillar
  s.at(T.down, () => {
    s.say('Đập nát!'); s.sfx.whoosh(0.5, 300, 0.8);
    s.cam({ pos: () => O.clone().addScaledVector(inO, 20).addScaledVector(pO, 7).setY(2.5), look: () => O.clone().lerp(S.G, 0.4).setY(8), fov: 58, blend: 0.05 });
  });
  // ---- 4.40 impact
  s.at(T.hit, () => {
    S.impactT = t; const ground = O.clone();
    s.flash(0.8); s.stop(0.15); s.shake(1); s.sfx.boom(2.4); s.sfx.fire(2); audio.gong(); audio.hit('huge');
    g.post.shockAt(ground.clone().setY(1.5), 1.6, 2.0, 0.95); g.post.impactFrame(0.09, 0xffcb3b); g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.55); s.grade(0xffd080, 0.08);
    vfx.crater(ground, 9.5, 0x2a0e04); vfx.impact(ground.clone().setY(1.2), 0xffcb3b, 0xffffff, 1.7);
    vfx.shock(ground.clone().setY(0.1), 30, 0xffcb3b, 1.1, { ground: true }); vfx.shock(ground.clone().setY(0.12), 20, 0xff4a1a, 0.9, { ground: true, delay: 0.1 });
    vfx.dome(ground, 15, 0xffe08a, 0xff4a1a, 1.2, 'flame', { grow: 0.3, opacity: 0.18 });
    vfx.shards(ground.clone().setY(1), 46, 0x7a6448, 17, 2.2, { kind: 'box', size: g.camera.aspect < 1.25 ? .84 : 1.5 });
    vfx.shards(ground.clone().setY(1), 30, 0xffb02e, 22, 1.5, { kind: 'tetra', emissive: 1.4, size: 0.5 });
    g.fx.dustPuff(ground, 34, 0xd8b078, 4); g.fx.light(ground.clone().setY(3), 0xffcb3b, 10, 0.7, 24);
    S.cracks = buildCracks(g.fx, O, Math.atan2(F.x, F.z) + 0.2, 11); vfx.attach(S.cracks.scar, 9); vfx.attach(S.cracks.glow, 9);
    S.column.forEach(m => { m.visible = true; m.position.copy(ground); });
    s.finish({ kb: 8, up: 10 });
    const yaw = Math.atan2(inO.x * 17 + pO.x * 8, inO.z * 17 + pO.z * 8) - Math.atan2(F.x, F.z);
    s.cam({ pos: () => V(O.x + inO.x * 17 + pO.x * 8, 3, O.z + inO.z * 17 + pO.z * 8), look: () => V(O.x, 6, O.z), fov: 54, blend: 0 });
  });
  s.at(4.62, () => {
    if (g.camera.aspect < 1.25) return;
    s.cam({ pos: () => { const u = ease(clamp01((s.t - 4.62) / 1.0)); return V(O.x + inO.x * lerp(17, 36, u) + pO.x * lerp(8, 18, u), lerp(3, 15, u), O.z + inO.z * lerp(17, 36, u) + pO.z * lerp(8, 18, u)); }, look: () => V(O.x, 7 + (s.t - 4.62) * 3, O.z), fov: 56, blend: 0.4 });
  });
  s.at(5.55, () => s.cam({ pos: () => S.feet.clone().addScaledVector(F, -9).addScaledVector(R, 5).add(V(0, 3.4, 0)), look: () => O.clone().lerp(S.feet, 0.35).add(V(0, 1.6, 0)), fov: 48, blend: 0.55 }));
  s.at(T.hold + 0.2, () => { s.sfx.whoosh(0.9, 500, 0.4); g.fx.ring(O, 6, 0xffcb3b, 0.8); });
  s.at(T.shrink, () => { g.fx.smoke(S.feet.clone().setY(0.4), 12, 0xfff0c0, 1.2, 0.6); S.staff.group.visible = false; });

  // ---- post-impact ground logic (cracks spreading, column, geysers)
  if (S.impactT >= 0) {
    const a = t - S.impactT;
    if (S.cracks) {
      (S.cracks.glow.material as THREE.ShaderMaterial).uniforms.uProg.value = Math.min(1.05, a / 0.55 * 1.05);
      (S.cracks.scar.material as THREE.ShaderMaterial).uniforms.uProg.value = Math.min(1.05, a / 0.55 * 1.05);
      const fade = 1 - smooth(1.5, 1.95, a);
      (S.cracks.glow.material as THREE.ShaderMaterial).uniforms.uFade.value = fade * (0.85 + 0.15 * Math.sin(a * 14));
      (S.cracks.scar.material as THREE.ShaderMaterial).uniforms.uFade.value = 1 - smooth(1.7, 1.95, a);
    }
    const colE = [clamp01(1 - a / 1.3), clamp01(1 - a / 0.9)];
    S.column.forEach((m, i) => {
      const gr = easeOut(clamp01(a / 0.28)), M = S.columnM[i];
      M.uniforms.uHeat.value = colE[i] * (0.6 - i * 0.15); M.uniforms.uLen.value = [30, 38][i] * gr; M.uniforms.uRad.value = [3.4, 1.5][i] * (0.6 + 0.9 * gr);
      m.visible = colE[i] > 0.02;
    });
    // lava geysers erupt along the fissures
    s.every(T.hit + 0.1, T.hit + 0.9, 0.09, () => {
      if (!S.cracks || S.geyserN >= S.geysers.length) return;
      const pts = S.cracks.points; S.crackRnd = (S.crackRnd * 9301 + 49297) % 233280; const p = pts[Math.floor((S.crackRnd / 233280) * pts.length)];
      const i = S.geyserN++; S.geysers[i].visible = true; S.geysers[i].position.set(p.x, 0.1, p.z); (S.geysers[i] as THREE.Mesh & { born?: number }).born = t;
      vfx.particles({ at: p.clone().setY(0.3), n: 46, spread: 'cone', dir: UP, cone: 0.28, speed: 15 + (i % 3) * 3, life: 1.2, gravity: 22, colors: [0xffd860, 0xff7a1a], size: 0.3 });
      g.fx.light(p.clone().setY(1.5), 0xffa020, 10, 0.5, 14); s.sfx.fire(0.4);
    });
    S.geysers.forEach((m, i) => {
      const born = (m as THREE.Mesh & { born?: number }).born; if (born === undefined) { m.visible = false; return; }
      const ag = t - born, M = S.geyserM[i], k = clamp01(ag / 0.6);
      M.uniforms.uHeat.value = (1 - k) * 1.2; M.uniforms.uLen.value = 9 * easeOut(clamp01(ag / 0.14)); M.uniforms.uRad.value = 0.5 + 0.5 * k; m.visible = k < 1;
    });
    if (a > 0.3 && a < 1.4) g.shake(0.12 * (1 - a / 1.4));
  }
  void easeIn; void _q;
}

function sonkongCleanup(s: ArtScene) {
  const S = s.vars.sk as St | undefined;
  if (!S) return;
  if (S.hidden) S.hidden.visible = true;
  for (const e of S.eyes) e.visible = false;
  S.halo.visible = false; S.staff.group.visible = false; S.cloud.mesh.visible = false;
  s.g.post.setGrade(0xffffff, 0);
  // clear the hand IK overrides so gameplay locomotion owns the arms again
  const c = s.c; for (const j of ['armR', 'armL', 'elbowR', 'elbowL'] as const) c.m.rig.j[j].quaternion.identity();
}
