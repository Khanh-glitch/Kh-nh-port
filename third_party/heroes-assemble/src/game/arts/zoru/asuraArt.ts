import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from '../director';
import { V } from '../kit';
import { joint } from '../blocking';
import { fade, practical, stageWeather } from '../sceneDetails';
import { merge, torso, L_LUNGE, L_STANCE, A_SHEATH_L, POSE_SHEATHE } from '../../poses';
import type { Pose } from '../../rig';
import { AsuraSword, buildAsuraGeometry, COL, TIP, BACK } from './asuraBlade';
import { makeCross, makeCurtain, makeCutPlane, makeFloor, makeLine, makeShards, makeSky, makeWall } from './asuraFx';

/* =====================================================================================================
 * ZORU · KYŪTŌRYŪ: ASURA — "Đại Trận Đồ Cửu Kiếm Minh Giới"
 *
 * ACT I   0.00–1.25  Vực Thẳm Minh Giới · Pháp Luân Cửu Kiếm: sky dies, the floor turns to black glass, Zoru drops into a
 *                    hunting battō stance, his eye ignites, nine greatswords rise behind him as a turning mandala.
 * ACT II  1.25–2.90  Nhịp Tĩnh Sát Khí (bullet-time): the nine blades leave the wheel, spring-lock their points on the
 *                    target and draw nine blood-red threads that carve the air into a caged polyhedron of cut planes.
 * ACT III 2.90–6.20  Mạng Vong Nhân Hí: Zoru becomes a black-red bolt through the formation while all nine blades cut on the
 *                    same threads. He lands behind the target and sheathes; on "Keng!" the nine planes shear apart and
 *                    detonate in a flood of sword-qi and emerald hell-fire. Control returns to the 3v3 camera.
 *
 * Gameplay contract is the original scene's: trigger (rush 22/44), dmg 100, dur 6.2, ten non-lethal chip hits that sum to
 * 0.55 of the damage, the lethal finish at 3.80 s with the same knock-back, KO echo and clean-up.
 * ===================================================================================================== */

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (u: number) => u * u * (3 - 2 * u);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const sstep = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)));
/** closed-form under-damped spring, e(0)=1 → 0, used for the lock-on overshoot of every blade */
const spring = (tau: number, w = 15, z = 0.3) => { if (tau <= 0) return 1; const wd = w * Math.sqrt(1 - z * z); return Math.exp(-z * w * tau) * (Math.cos(wd * tau) + (z * w / wd) * Math.sin(wd * tau)); };

const T = { MAN: 0.16, EYE: 0.78, ACT2: 1.25, LOCK: 1.3, DASH0: 2.9, DASH1: 3.07, SLASH: 3.0, CLICK: 3.8 };
const N = 9, R = 10.5, RL = 9.5, RP = 7.4;

const BATTO: Pose = merge(torso(0.4, 0.34), L_STANCE, A_SHEATH_L, { armR: [-0.72, 1.05, -0.2], elbowR: [-1.2, 0, 0], handR: [0.2, 0.3, 0], thighL: [-0.78, 0, 0.16], kneeL: [0.95, 0, 0], thighR: [0.42, 0, -0.18], kneeR: [0.5, 0, 0], P: [0, -0.2, 0.06] });
const COIL: Pose = merge(BATTO, torso(0.7, 0.6), { P: [0, -0.3, 0.08], thighL: [-0.95, 0, 0.16], kneeL: [1.15, 0, 0] });
const DASH: Pose = merge(torso(-0.5, 0.75), L_LUNGE, { armR: [-1.45, -0.7, -0.2], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [0.9, 0.2, 0.4], elbowL: [-0.2, 0, 0], handL: [1.2, 0, 0] });
const FOLLOW: Pose = merge(torso(-0.9, 0.5), L_LUNGE, { armR: [-1.4, -1.0, -0.3], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [0.6, 0.4, 0.5], elbowL: [-0.3, 0, 0], handL: [1.2, 0, 0], P: [0, -0.34, 0.1] });
const END: Pose = { ...P.sheathe, head: [-.14, -.42, .05], chest: [.06, -.19, -.12] };

const ELEV = [0.18, 0.62, 1.05, 0.4, 0.88, 0.1, 0.7, 1.2, 0.3];
const DIRS = Array.from({ length: N }, (_, i) => { const az = i * 2.4 + 0.5, el = ELEV[i]; return V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); });

const qFrom = (z: THREE.Vector3, y: THREE.Vector3) => {
  const zz = z.clone().normalize(), x = new THREE.Vector3().crossVectors(y, zz);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const yy = new THREE.Vector3().crossVectors(zz, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, yy, zz));
};

interface Rig {
  frame(s: ArtScene, dt: number): void;
  burst(s: ArtScene): void;
  cross(s: ArtScene, at: THREE.Vector3): void;
}

/** all renderer-only objects live under one root owned by the ArtVFX (released on hit, miss, KO, reset, rematch). */
function build(s: ArtScene, A: THREE.Vector3, B: THREE.Vector3): Rig {
  const { g, c, v } = s;
  const T0 = g.fx.timeU;
  const light = !s.full;
  const root = new THREE.Group(); root.name = 'art-kaito-asura';
  const up = V(0, 1, 0), axis = s.fwd.clone(), right = s.right.clone();
  const cen = () => s.vpos(0.95);
  const geo = buildAsuraGeometry();
  const swords = Array.from({ length: N }, (_, i) => new AsuraSword(geo, i * 7.31, T0));
  swords.forEach(sw => root.add(sw.group));
  const floor = makeFloor(T0), sky = makeSky(T0);
  const curtA = makeCurtain(T0, 21.5, 5.5, { hot: 0x14c47a, mid: 0x07503a, smoke: 0x0c0618, speed: 1.1, scale: 1 });
  const curtB = makeCurtain(T0, 17.5, 2.6, { hot: 0x4a22a0, mid: 0x1e0f40, smoke: 0x08030f, speed: 0.7, scale: 1.6 });
  const wall = makeWall(T0), cross = makeCross(T0);
  const shards = makeShards(light ? 90 : 190);
  root.add(sky.mesh, floor.mesh, curtA.mesh, light ? new THREE.Object3D() : curtB.mesh, wall.mesh, cross.mesh, shards.mesh);
  floor.mat.uniforms.uMoon.value.copy(axis).multiplyScalar(0.9).addScaledVector(up, 0.5).normalize();
  sky.mat.uniforms.uMoon.value.copy(floor.mat.uniforms.uMoon.value);

  // thread lines (+ black under-stroke), slash streaks, cage edges, cut planes
  const threads = DIRS.map((_, i) => makeLine(T0, { col: COL.blood, core: 0xffd0c8, width: 0.16, jag: 0.03, seed: i * 3.7, pulse: 11 }));
  const slashes = DIRS.map((_, i) => ({ ink: makeLine(T0, { col: 0, core: 0, width: 2.6, mode: 1, black: true }), hot: makeLine(T0, { col: COL.bloodHot, core: 0xfff0ea, width: 1.25, mode: 1, seed: i }) }));
  const dash = { ink: makeLine(T0, { col: 0, core: 0, width: 2.2, mode: 2, black: true, jag: 0.5 }), red: makeLine(T0, { col: COL.blood, core: 0xffd8d0, width: 1.0, mode: 2, jag: 0.65, seed: 4.1, pulse: 30 }), vio: makeLine(T0, { col: COL.violetHi, core: 0xffffff, width: 0.45, mode: 2, jag: 0.9, seed: 9.3, pulse: 40 }) };
  const planes = DIRS.map((_, i) => makeCutPlane(T0, i * 5.17 + 1));
  for (const l of threads) root.add(l.mesh);
  for (const l of slashes) root.add(l.ink.mesh, l.hot.mesh);
  root.add(dash.ink.mesh, dash.red.mesh, dash.vio.mesh);
  for (const p of planes) root.add(p.group);

  // geometry of the net, all derived from the target so nothing is random per frame
  const P_ = planes.map((_, i) => {
    const d = DIRS[i], k = V(Math.sin(i * 1.7 + 0.3), Math.cos(i * 2.3 + 0.1), Math.sin(i * 3.1 + 0.9));
    const n = new THREE.Vector3().crossVectors(d, k).normalize(), p = new THREE.Vector3().crossVectors(n, d).normalize();
    return { n, p, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, p, n)) };
  });
  const tipR = R - TIP;
  const pairs: [number, number][] = [];
  { const seen = new Set<string>();
    for (let i = 0; i < N; i++) {
      const near = DIRS.map((d, j) => ({ j, a: d.angleTo(DIRS[i]) })).filter(o => o.j !== i).sort((a, b) => a.a - b.a).slice(0, 3);
      for (const o of near) { const key = Math.min(i, o.j) + '-' + Math.max(i, o.j); if (!seen.has(key)) { seen.add(key); pairs.push([i, o.j]); } }
    } }
  const edges = pairs.map(([a, b], k) => ({ a, b, line: makeLine(T0, { col: 0x8a0f22, core: 0xff7a86, width: 0.09, seed: k, pulse: 7 }) }));
  for (const e of edges) root.add(e.line.mesh);

  // per blade schedule
  const spawn = (i: number) => T.MAN + i * 0.035;
  const launch = (i: number) => T.LOCK + i * 0.035;
  const arrive = (i: number) => launch(i) + 0.5;
  const slashAt = (i: number) => T.SLASH + i * 0.022;
  const wheelAngle = (t: number) => { const tau = Math.max(0, t - T.MAN), tc = Math.min(tau, 1); return 0.5 + 0.9 * tc + 0.7 * tc * tc + (tau - tc) * 2.3; };
  const M = A.clone().addScaledVector(axis, -1.9).setY(4.5);
  const slot = (i: number, ang: number, r: number, out = new THREE.Vector3()) => {
    const a = ang + i * TAU / N;
    return out.copy(M).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
  };
  const slotDir = (i: number, ang: number) => { const a = ang + i * TAU / N; return right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); };

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), segCol = new THREE.Vector3();
  const bez = (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, u: number, out: THREE.Vector3) => {
    const i = 1 - u; return out.set(i * i * p0.x + 2 * i * u * p1.x + u * u * p2.x, i * i * p0.y + 2 * i * u * p1.y + u * u * p2.y, i * i * p0.z + 2 * i * u * p1.z + u * u * p2.z);
  };
  const setMirror = (idx: number, a: THREE.Vector3, b: THREE.Vector3, rad: number, col: THREE.Vector3) => {
    floor.setSeg(idx, tmp.set(a.x, 0.17 - a.y, a.z), tmp2.set(b.x, 0.17 - b.y, b.z), rad, col);
  };

  let shardIdx = 0, burstT = -1;
  const rig: Rig = {
    frame(s_, dt) {
      const t = s_.t, C = cen();
      floor.mat.uniforms.uC.value.copy(C); sky.mat.uniforms.uC.value.copy(C);
      // --- the realm
      const dark = sstep(t, 0, 0.7) * (1 - sstep(t, 4.6, 5.7));
      sky.mat.uniforms.uA.value = sstep(t, 0, 0.55) * (1 - sstep(t, 4.7, 5.6));
      floor.mat.uniforms.uA.value = sstep(t, 0.05, 0.8) * (1 - sstep(t, 4.2, 5.0));
      floor.mat.uniforms.uHeat.value = sstep(t, 1.9, 2.7) * (1 - sstep(t, 3.9, 4.6));
      const curt = sstep(t, 0.25, 1.3) * (1 - sstep(t, 4.2, 5.0));
      curtA.mat.uniforms.uA.value = curt; curtB.mat.uniforms.uA.value = curt * 0.9;
      // --- Zoru's eye line is handled by the script; here: blades
      const ang = wheelAngle(t);
      for (let i = 0; i < N; i++) {
        const sw = swords[i], d = DIRS[i], S = C.clone().addScaledVector(d, R), E = C.clone().addScaledVector(d, -R);
        const pos = sw.group.position, ts = spawn(i), tl = launch(i), ta = arrive(i), sl = slashAt(i);
        let dissolve = 1, heat = 0, flame = 0;
        const lockQ = qFrom(d.clone().negate(), axis);
        if (t < tl) {
          const u = clamp01((t - ts) / 0.62), r = 2.4 + 3.6 * easeOut(u);
          slot(i, ang, r, pos);
          sw.group.quaternion.copy(qFrom(slotDir(i, ang), axis));
          dissolve = 1 - ease(clamp01((t - ts) / 0.55)); heat = 0.25 + 0.25 * Math.sin(t * 7 + i); flame = sstep(t, ts + 0.15, ts + 0.6) * 0.9;
          if (t < ts) { dissolve = 1; flame = 0; }
        } else if (t < ta) {
          const u = ease(clamp01((t - tl) / 0.5)), a0 = wheelAngle(tl);
          const P0 = slot(i, a0, 6, new THREE.Vector3()), mid = P0.clone().lerp(S, 0.5), ctrl = mid.addScaledVector(up, 6).addScaledVector(slotDir(i, a0), 3);
          bez(P0, ctrl, S, u, pos);
          const f0 = bez(P0, ctrl, S, Math.max(0, u - 0.03), new THREE.Vector3()), f1 = bez(P0, ctrl, S, Math.min(1, u + 0.03), new THREE.Vector3());
          sw.group.quaternion.copy(qFrom(f1.sub(f0), axis));
          dissolve = 0; heat = 0.4 + 0.3 * u; flame = 1;
        } else if (t < sl) {
          const tau = t - ta, P0 = slot(i, wheelAngle(tl), 6, new THREE.Vector3()), ctrl = P0.clone().lerp(S, 0.5).addScaledVector(up, 6).addScaledVector(slotDir(i, wheelAngle(tl)), 3);
          const f0 = bez(P0, ctrl, S, 0.97, new THREE.Vector3()), f1 = bez(P0, ctrl, S, 1, new THREE.Vector3());
          const qEnd = qFrom(f1.sub(f0), axis);
          sw.group.quaternion.copy(qEnd).slerp(lockQ, 1 - spring(tau));        // overshoot past the lock, then settle
          const rec = easeOut(clamp01((t - (sl - 0.14)) / 0.14));              // wind-up: the blade pulls back from the target
          pos.copy(S).addScaledVector(d, 1.9 * rec + 0.12 * Math.sin(t * 9 + i) * (1 - rec));
          dissolve = 0; heat = Math.min(1.4, sstep(tau, 0, 0.5) + rec * 0.4); flame = 1;
        } else {
          const u = clamp01((t - sl) / 0.12), rec = S.clone().addScaledVector(d, 1.9);
          pos.lerpVectors(rec, E, easeIn(u)); if (t > sl + 0.12) pos.addScaledVector(d, -(t - sl - 0.12) * 4);
          sw.group.quaternion.copy(lockQ);
          dissolve = sstep(t, sl + 0.28, sl + 0.7); heat = 1.5; flame = 1 - sstep(t, sl + 0.3, sl + 0.6);
        }
        sw.look(dissolve, heat, flame);
        // mirrored copy lives in the obsidian
        const dir = tmp.set(0, 0, 1).applyQuaternion(sw.group.quaternion).clone();
        const a = pos.clone().addScaledVector(dir, -BACK), b = pos.clone().addScaledVector(dir, TIP);
        const vis = sw.group.visible ? Math.min(1, (1 - dissolve) * 1.5) : 0;
        setMirror(i, a, b, vis > 0.02 ? 0.85 : 0, segCol.set(1.0, 0.07, 0.13).multiplyScalar(0.8 * vis * (0.5 + 0.4 * heat)));

        // --- lock thread through the target
        const tt = 1.62 + i * 0.09, draw = easeOut(clamp01((t - tt) / 0.32));
        const tipPt = C.clone().addScaledVector(d, tipR), far = C.clone().addScaledVector(d, -RL);
        const tf = 1 - sstep(t, sl + 0.05, sl + 0.5);
        const flash = 1 + 2.2 * Math.exp(-Math.max(0, t - sl) * 14) * (t >= sl ? 1 : 0);
        threads[i].set(tipPt, far, draw, 0, tf * flash);
        if (draw > 0.01 && tf > 0.01) setMirror(N + i, tipPt, far, 0.16, segCol.set(1.2, 0.1, 0.15).multiplyScalar(tf * Math.min(1, draw * 2) * 0.8)); else floor.setSeg(N + i, tmp, tmp, 0, segCol);
        // --- slash streak along the blade's travel
        const su = clamp01((t - sl) / 0.13), sh = slashes[i];
        const sf = 1 - sstep(t, sl + 0.3, sl + 0.62);
        if (t >= sl) {
          const head = easeIn(su) * 0.9 + 0.1 * su, tail = Math.max(0, head - 0.55) + Math.max(0, (t - sl - 0.14)) * 2.2;
          sh.ink.set(S, E, Math.min(1, head + 0.02), Math.min(0.98, tail), sf);
          sh.hot.set(S, E, Math.min(1, head + 0.02), Math.min(0.98, tail), sf);
        } else { sh.ink.set(S, E, 0, 0, 0); sh.hot.set(S, E, 0, 0, 0); }
        // --- cut plane
        const pl = P_[i], cp = planes[i], t2 = t - T.CLICK;
        cp.group.position.copy(C); cp.group.quaternion.copy(pl.q); cp.group.scale.setScalar(RP);
        const alpha = sstep(t, 2.0 + i * 0.05, 2.7 + i * 0.05);
        const cut = sstep(t, sl, sl + 0.1);
        const slide = 0.3 * easeOut(clamp01(t2 / 0.13)), crumble = sstep(t2, 0.11, 0.42);
        cp.set(alpha, cut, slide, crumble);
      }
      // cage edges (polyhedron wire) between neighbouring locked points
      for (let k = 0; k < edges.length; k++) {
        const e = edges[k], pa = C.clone().addScaledVector(DIRS[e.a], tipR), pb = C.clone().addScaledVector(DIRS[e.b], tipR);
        const on = Math.max(arrive(e.a), arrive(e.b)) + 0.1, draw = easeOut(clamp01((t - on) / 0.3));
        const gone = 1 - sstep(t, T.CLICK - 0.08, T.CLICK + 0.3);
        e.line.set(pa, pb, draw, 0, gone * (0.7 + 0.5 * Math.sin(t * 6 + k)));
      }
      // --- Zoru's black-red bolt
      const du = clamp01((t - T.DASH0) / (T.DASH1 - T.DASH0));
      const dFade = 1 - sstep(t, T.DASH1 + 0.1, T.DASH1 + 0.5);
      if (t >= T.DASH0 && dFade > 0.01) {
        const a = A.clone().setY(1.2), b = B.clone().setY(1.2), m = C.clone();
        const a2 = a.clone().lerp(m, 0), head = Math.min(1, du * 1.15), tail = Math.max(0, (t - T.DASH1) * 1.6);
        dash.ink.set(a2, b, head, tail, dFade); dash.red.set(a2, b, head, tail, dFade); dash.vio.set(a2.clone().add(V(0, 0.3, 0)), b.clone().add(V(0, -0.2, 0)), head, tail, dFade);
        setMirror(18, a2, b, 0.5, segCol.set(1.5, 0.1, 0.18).multiplyScalar(dFade));
      } else { dash.ink.set(A, B, 0, 0, 0); dash.red.set(A, B, 0, 0, 0); dash.vio.set(A, B, 0, 0, 0); floor.setSeg(18, tmp, tmp, 0, segCol); }
      floor.setSeg(19, tmp, tmp, 0, segCol);
      // --- flood
      const w = t - burstT;
      if (burstT >= 0 && w >= 0) {
        const u = clamp01(w / 0.8), r = 2.5 + 33 * easeOut(u);
        wall.mesh.visible = u < 1; wall.mesh.position.set(C.x, 0.1, C.z); wall.mesh.scale.set(r, 4.2 * (1 - u * 0.6), r);
        wall.mat.uniforms.uA.value = 1 - sstep(w, 0.5, 0.8); wall.mat.uniforms.uK.value = 1 - u * 0.5;
        floor.mat.uniforms.uWaveR.value = r; floor.mat.uniforms.uWaveA.value = 1 - sstep(w, 0.4, 1.0);
      } else { wall.mesh.visible = false; floor.mat.uniforms.uWaveA.value = 0; }
      shards.step(dt);
      void dark;
    },
    burst(s_) {
      const C = cen(); burstT = s_.t;
      const per = Math.floor((light ? 90 : 190) / N);
      for (let i = 0; i < N; i++) for (let k = 0; k < per; k++) {
        const pl = P_[i], a = Math.random() * 2 - 1, b = (Math.random() * 2 - 1) * Math.sqrt(1 - a * a);
        const at = C.clone().addScaledVector(DIRS[i], a * RP * 0.9).addScaledVector(pl.p, b * RP * 0.9);
        const out = at.clone().sub(C); if (out.lengthSq() < 1e-3) out.copy(pl.p); out.normalize();
        const side = pl.p.clone().multiplyScalar(k % 2 ? 1 : -1);
        const vel = out.multiplyScalar(14 + Math.random() * 20).addScaledVector(side, 6 + Math.random() * 6).add(V(0, 3 + Math.random() * 9, 0));
        shards.emit(shardIdx++ % (light ? 90 : 190), at, vel, 0.55 + Math.random() * 0.9, 1.6 + Math.random() * 1.6);
      }
    },
    cross(s_, at) {
      const m = cross.mesh, mat = cross.mat, t0 = s_.t;
      m.visible = true; m.position.copy(at);
      const upd = () => {
        const a = clamp01((s_.t - t0) / 0.5); mat.uniforms.uA.value = (1 - a) * (1 - a) * 1.6; m.scale.setScalar(1.6 + 3.6 * easeOut(a));
        m.quaternion.copy(g.camera.quaternion); if (a >= 1) m.visible = false;
      };
      root.userData.crossUpd = upd;
    },
  };
  // frame driver + cross driver in one owned update
  s.vfx.attach(root, 6.7, (_k, dt) => { rig.frame(s, dt); (root.userData.crossUpd as (() => void) | undefined)?.(); });
  return rig;
}

/** red slit eyes on the head joint; removed (and disposed) on exit. */
function igniteEyes(s: ArtScene) {
  const head = s.c.rig.j.head, meshes: THREE.Mesh[] = [];
  const geo = new THREE.BoxGeometry(0.062, 0.042, 0.03), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 0.06, 0.12), toneMapped: false });
  for (const sx of [-1, 1]) { const m = new THREE.Mesh(geo, mat); m.position.set(sx * 0.06, 0.165, 0.152); m.rotation.z = -sx * 0.18; head.add(m); meshes.push(m); }
  const dispose = () => { for (const m of meshes) m.removeFromParent(); geo.dispose(); mat.dispose(); };
  s.onExit(dispose);
  return { meshes, mat, dispose, world: () => head.localToWorld(V(0, 0.165, 0.15)) };
}

export const zoruAsura: ArtDef = {
  id: 'kaito', name: 'KYŪTŌRYŪ: ASURA', vi: 'Đại Trận Đồ Cửu Kiếm Minh Giới — chín nhát cắt đứt chiều không gian, một tiếng tra kiếm', style: 'speed',
  authoredResolution: true,
  trigger: { kind: 'rush', range: 22, speed: 44 }, dmg: 100, dur: 6.2, col: [0xd0182a, 0x14d98a, 0x07040c],
  motif: { notes: [0, 3, 7, 10, 12], base: 220, type: 'sawtooth' },
  script(s) {
    const { c, v, col } = s;
    const CLICK = T.CLICK, headless = s.g.headless;
    const A = s.rel(-7.2, 0, 0).setY(0), B = s.rel(7.5, 0, 0).setY(0);
    const C = () => s.vpos(0.95), eye = s.vars.eye as ReturnType<typeof igniteEyes> | undefined;
    const sheath = () => c.m.sheathAnchors[0].localToWorld(V(0, 0, 0.15));
    const faceAway = B.clone().addScaledVector(s.fwd, 6);
    const draw = (i: number, parent: THREE.Object3D) => { const o = c.m.swords[i].group; parent.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); };

    // ------------------------------------------------------------------ ACT I · Vực Thẳm & Pháp Luân
    s.at(0, () => {
      s.place(c, A, v.pos); s.pose(c, BATTO, true);
      s.afterimage(c, col[0]); s.g.fx.dustPuff(A.clone().setY(0.1), s.full ? 10 : 5, 0x1a0f26, 1.2);
      s.sfx.slash(0.7); s.hit(0.05);
      if (headless) return;
      s.vars.rig = build(s, A, B);
      // the spirit blade Hyōga is cyan — it would break the Minh Giới palette for the length of the scene
      const spirit = c.m.spirit; if (spirit.visible) { spirit.visible = false; s.onExit(() => { spirit.visible = true; }); }
      s.vars.eye = igniteEyes(s); (s.vars.eye as ReturnType<typeof igniteEyes>).mat.color.setRGB(0, 0, 0);
      // lights: sky and sun die, the arena is lit by blood and hell-fire only
      const arena = s.g.combatArena;
      if (arena) {
        s.onExit(arena.setWeatherPalette(0x7a2f86, 0x0b0414));
      }
      stageWeather(s, 5.8, a => 0.93 * fade(a, 0, 0.6) * (1 - fade(a, 4.5, 5.7)));
      s.onExit(() => s.g.post.setGrade(0xffffff, 0));
      practical(s, 0xff2438, 4.4, 17, (a, l) => { l.position.copy(c.pos).setY(3.2).addScaledVector(s.fwd, -2.4); l.intensity = 10 * fade(a, 0, 0.5) * (1 - fade(a, 3.9, 4.4)) + 20 * Math.exp(-Math.abs(a - 3.02) * 6); });
      practical(s, 0x14d98a, 5.2, 20, (a, l) => { l.position.copy(C()).setY(1.2); l.intensity = 26 * fade(a, 0.3, 1.2) * (1 - fade(a, 4.4, 5.2)) + 40 * Math.exp(-Math.max(0, a - 3.8) * 3.5) * (a >= 3.8 ? 1 : 0); });
      s.vfx.glyph(A.clone().setY(0.1), 4.6, col[1], 'flame', 1.4, { spin: -0.3 });
      s.vfx.glyph(C().setY(0.1), 9.5, col[0], 'rune', 3.8, { spin: 0.18 });
    });
    s.span(0, 3.79, () => { s.grade(0x6a4a9a, 0.24 * fade(s.t, 0, 0.7) * (1 - fade(s.t, 3.2, 3.8))); });
    s.span(0, 0.7, u => { s.v.pos.y = THREE.MathUtils.lerp(s.v.pos.y, 2.4, Math.min(1, u * 0.35 + 0.05)); });
    s.span(0.7, CLICK - 0.01, () => { v.pos.y = 2.4 + Math.sin(s.t * (s.t < 2.9 ? 3.5 : 0)) * (s.t < 1.3 ? 0.16 : 0.03); });
    s.at(0.35, () => { s.pose(v, P.float); s.sfx.whoosh?.(0.5, 380, 0.3); });
    s.span(0, 2.88, () => { s.place(c, A, v.pos); c.pos.y = 0; });
    s.at(T.MAN, () => { s.sfx.riser?.(0.9, 70, 520, 'sawtooth', 0.08); s.shake(0.25); });
    s.every(0.3, 4.6, 0.3, i => {
      if (headless) return;
      const at = s.origin.clone().add(V((Math.random() - 0.5) * 34, 0.2, (Math.random() - 0.5) * 34));
      s.vfx.particles({ at, n: 36, life: 2.6, speed: 1.2, spread: 'up', gravity: -2.2, drag: 0.6, size: 0.17, colors: i % 2 ? [0x14d98a, 0x9a58ff] : [0xff3040, 0x6a1a8a] });
    });
    s.span(0, 2.7, () => {
      if (headless || Math.random() > 0.35) return;
      s.vfx.particles({ at: A.clone().setY(0.2), n: 10, life: 1.1, speed: 2.2, spread: 'up', gravity: -3, size: 0.14, colors: [0xff2a3a, 0x16041c] });
    });
    s.at(T.EYE, () => {
      if (headless) return;
      const e = s.vars.eye as ReturnType<typeof igniteEyes>; e.mat.color.setRGB(1.7, 0.05, 0.1);
      s.sfx.bell?.(196, 0.9);
      s.g.fx.light(e.world(), 0xff2030, 6, 0.5, 6);
    });
    s.span(T.EYE, 4.3, () => { const e = s.vars.eye as ReturnType<typeof igniteEyes> | undefined; if (e) { const k = (1 - fade(s.t, 3.9, 4.3)); e.mat.color.setRGB(1.7 * k + (Math.sin(s.t * 40) > 0.6 ? 1 : 0) * 0.4 * k, 0.05, 0.1); if (s.t >= 4.3) e.dispose(); } });

    // ------------------------------------------------------------------ ACT II · Nhịp Tĩnh Sát Khí (bullet-time)
    s.at(T.ACT2 - 0.04, () => { s.slow(0.6, 1.2); s.sfx.thunder?.(0.35); s.pose(c, COIL); });
    s.at(T.LOCK + 0.5, () => { s.sfx.slash(0.5); });
    s.every(1.82, 2.5, 0.09, i => { s.sfx.click(); void i; if (!headless) s.g.fx.light(C(), 0xff2438, 4, 0.2, 8); });
    s.at(2.55, () => { s.pose(c, COIL); s.sfx.riser?.(0.35, 90, 700, 'sawtooth', 0.1); });
    s.at(2.62, () => { s.pose(c, COIL, true); });

    // ------------------------------------------------------------------ ACT III · Mạng Vong Nhân Hí
    s.at(T.DASH0, () => {
      if (!headless) for (let i = 0; i < 2; i++) {
        const o = c.m.swords[i].group, parent = o.parent!, pos = o.position.clone(), q = o.quaternion.clone();
        s.onExit(() => { parent.add(o); o.position.copy(pos); o.quaternion.copy(q); });
        draw(i, i ? c.rig.gripL : c.rig.gripR);
      }
      s.pose(c, DASH, true); s.afterimage(c, col[0], 0.5); s.sfx.slash(1.2); s.sfx.whoosh?.(0.3, 2600, 0.25);
      s.g.fx.dustPuff(A.clone().setY(0.1), s.full ? 12 : 6, 0x1a0f26, 1);
      s.flash(0.1); s.shake(0.45);
    });
    s.span(T.DASH0, T.DASH1, u => {
      const e = THREE.MathUtils.clamp(u, 0, 1), p = A.clone().lerp(B, e);
      const arc = Math.max(0, v.pos.y - 1.0) * 4 * e * (1 - e);
      s.place(c, p.setY(arc), faceAway); c.pos.y = arc;
      if (Math.random() < 0.7 && !headless) s.afterimage(c, Math.random() < 0.5 ? col[0] : 0x2a0a40, 0.3);
    });
    s.at(T.DASH1, () => {
      s.place(c, B, faceAway); c.pos.y = 0; s.pose(c, FOLLOW, true);
      s.g.fx.dustPuff(B.clone().setY(0.1), s.full ? 14 : 7, 0x2a1838, 1.3); s.vfx.shock(B.clone().setY(0.1), 4.5, col[0], 0.5, { ground: true, r0: 0.5 });
      s.sfx.thunder?.(0.5);
    });
    s.span(T.DASH1, 6.3, () => { if (s.t < CLICK + 0.7) { s.place(c, B, faceAway); c.pos.y = 0; } else { c.pos.x = B.x; c.pos.z = B.z; } });
    // nine blades cut on nine threads — nearly together, with chip damage and a dimension tear each
    const post = s.g.post;
    for (let i = 0; i < N; i++) {
      const sl = T.SLASH + i * 0.022;
      s.at(sl, () => {
        const d = DIRS[i], Cc = C();
        s.hit(0.05, { sfx: 'light', power: 0.8, stop: 0.012, flash: 0.1 });
        if (!headless) {
          if (i % 2 === 0) post.cutLine(Cc.clone().addScaledVector(d, R * 0.8), Cc.clone().addScaledVector(d, -R * 0.8), 0.45, 0.035);
          s.vfx.crescent(Cc, Math.atan2(d.x, d.z), i * 0.6, 3.2 + (i % 3) * 0.5, i % 2 ? col[1] : col[0], col[2], 0.35, { pitch: Math.asin(d.y) * 0.9, width: 0.07 });
          if (i % 3 === 0) s.vfx.particles({ at: Cc, n: 40, life: 0.8, speed: 9, spread: 'sphere', drag: 2.4, size: 0.13, colors: [0xffffff, 0xff2438] });
        }
        if (i === 0) { s.pose(v, P.hurt, true); s.sfx.slash(1.1); s.sfx.thunder?.(0.4); s.shake(0.6); s.slow(0.35, 0.35); }
        if (i === 4) { s.sfx.slash(1.25); s.flash(0.12); }
        v.root.rotation.y += 0.35;
      });
    }
    // the long breath: Zoru lowers the blades toward the mouth of the scabbard
    s.span(3.3, 4.35, () => { /* tail held by END pose below */ });
    s.span(3.2, 3.78, u => s.animate(c, [[0, FOLLOW], [0.45, POSE_SHEATHE], [1, merge(POSE_SHEATHE, { handR: [0.1, 0.4, 0] })]], u, false));
    s.span(CLICK + 0.0, CLICK + 0.58, u => s.animate(c, [[0, POSE_SHEATHE], [0.58, END], [1, END]], u, true));
    s.span(CLICK + 0.58, 6.3, () => s.animate(c, [[0, END], [1, END]], 0, true));
    s.at(3.4, () => { s.sfx.bell?.(262, 0.5); });

    // ------------------------------------------------------------------ "Keng!" — sheathing, cross flare, plane shear, flood
    s.at(CLICK, () => {
      if (!headless) for (let i = 0; i < 2; i++) draw(i, c.m.sheathAnchors[i]);
      s.sfx.click(); s.sfx.bell?.(1046, 0.9); s.flash(0.12); s.shake(0.7); s.slow(0.45, 0.45);
      const at = sheath(); at.addScaledVector(s.fwd, 0.15);
      if (!headless) { (s.vars.rig as Rig | undefined)?.cross(s, at); s.g.fx.light(at, 0xff6a70, 4, 0.25, 6); }
      s.finish({ kb: 10, up: 11, koEchoUntil: CLICK + 0.5 });
    });
    s.at(CLICK + 0.1, () => {
      s.sfx.thunder?.(1); s.sfx.slash(0.9); s.shake(1);
      if (headless) return;
      const Cc = C(), floorC = s.origin.clone().setY(0.1);
      (s.vars.rig as Rig | undefined)?.burst(s);
      s.vfx.shock(floorC, 27, col[0], 0.9, { ground: true, r0: 1.5 });
      s.vfx.shock(floorC, 22, col[1], 0.8, { ground: true, r0: 1, delay: 0.06 });
      s.vfx.shock(Cc, 9, 0xffffff, 0.35, {});
      s.vfx.particles({ at: Cc, n: 300, life: 1.7, speed: 24, spread: 'sphere', drag: 1.4, gravity: 12, size: 0.13, colors: [0xb81020, 0x0a9a60] });
      s.vfx.particles({ at: floorC, n: 240, life: 1.6, speed: 28, spread: 'disc', drag: 1.1, gravity: 4, size: 0.14, colors: [0xc01428, 0x12b070] });
      s.vfx.particles({ at: Cc, n: 160, life: 2.2, speed: 8, spread: 'up', gravity: -1.5, size: 0.2, colors: [0x5a22a0, 0x0f9a5e] });
      for (let i = 0; i < 6; i++) s.vfx.crescent(floorC.clone().setY(1.2), i * 1.047 + 0.3, 0, 6.5, i % 2 ? col[1] : col[0], col[2], 0.55, { pitch: 0, width: 0.1, delay: i * 0.03 });
      s.g.fx.light(Cc, 0xff3040, 10, 0.5, 20);
      s.vfx.crater(s.origin, 6, 0x120a1c, 0x0b6b48);
    });

    // ------------------------------------------------------------------ cameras (cinematic; handed back by the director at dur)
    const eyeW = () => eye ? eye.world() : (s.vars.eye ? (s.vars.eye as ReturnType<typeof igniteEyes>).world() : joint(c, 'head'));
    s.at(0, () => s.cam({
      pos: () => A.clone().addScaledVector(s.fwd, -6.6).addScaledVector(s.right, 2.6).setY(1.6 + 0.8 * fade(s.t, 0, 0.7)),
      look: () => A.clone().addScaledVector(s.fwd, 2.0).setY(2.9 + 0.5 * fade(s.t, 0, 0.7)), fov: 56, blend: 0.1,
    }));
    s.at(T.EYE, () => { const t0 = s.t; s.cam({
      pos: () => { const u = clamp01((s.t - t0) / 0.7); return eyeW().addScaledVector(s.fwd, 2.3 + 0.8 * u).addScaledVector(s.right, 0.5 - 0.35 * u).add(V(0, -0.1 + 0.1 * u, 0)); },
      look: () => eyeW().addScaledVector(s.fwd, -0.1).add(V(0, -0.1, 0)), fov: 34, blend: 0.07, roll: -0.04 });
    });
    s.at(T.ACT2 - 0.02, () => { const t0 = s.t; s.cam({
      pos: () => { const u = clamp01((s.t - t0) / 1.3), ang = Math.atan2(s.right.x, s.right.z) + 0.12 * (s.t - t0), rad = 9 - 3.2 * ease(u);
        const k = C(); return V(k.x + Math.sin(ang) * rad - s.fwd.x * 2, 2.4 + 1.0 * ease(u), k.z + Math.cos(ang) * rad - s.fwd.z * 2); },
      look: () => C().add(V(0, 0.2, 0)), fov: 46 - 10 * ease(clamp01((s.t - t0) / 1.3)), roll: 0.1 - 0.06 * ease(clamp01((s.t - t0) / 1.3)), blend: 0.12 });
    });
    s.at(2.62, () => s.cam({
      pos: () => A.clone().addScaledVector(s.fwd, -1.9).addScaledVector(s.right, -0.95).setY(0.6),
      look: () => C().add(V(0, -0.5, 0)), fov: 38, blend: 0.05, roll: 0.03 }));
    s.at(T.DASH0 - 0.02, () => { const t0 = s.t; s.cam({
      pos: () => { const k = C(), u = clamp01((s.t - t0) / 0.5); return V(k.x - s.fwd.x * 0.5, 0, k.z - s.fwd.z * 0.5).addScaledVector(s.right, 17 - 2.5 * u).setY(2.9); },
      look: () => C().add(V(0, -0.35, 0)), fov: 46, blend: 0 });
    });
    s.at(3.26, () => { const t0 = s.t; s.cam({
      pos: () => { const u = clamp01((s.t - t0) / 0.7); return B.clone().addScaledVector(s.fwd, 3.7 - 0.55 * u).addScaledVector(s.right, 1.15).setY(1.05); },
      look: () => B.clone().addScaledVector(s.fwd, -0.1).setY(1.12), fov: 36, blend: 0 });
    });
    s.at(CLICK + 0.16, () => { const t0 = s.t; s.cam({
      pos: () => { const u = clamp01((s.t - t0) / 1.5); return s.origin.clone().addScaledVector(s.right, 21 + 3 * u).addScaledVector(s.fwd, -8 + 3 * u).setY(7.5 + 3.5 * u); },
      look: () => s.origin.clone().setY(1.8), fov: 52 + 6 * clamp01((s.t - t0) / 1.5), blend: 0.14 });
    });
  },
};
