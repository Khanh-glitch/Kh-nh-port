import * as THREE from 'three';
import { P, type ArtScene } from '../director';
import { V as vec, lerp, easeIn, easeOut } from '../kit';
type V = THREE.Vector3;
import type { Player } from '../../player';
import { P_EMBER, P_STREAK } from '../../fx';
import { audio } from '../../audio';
import { merge, torso, L_WIDE, L_STAND, A_GUARD_L } from '../../poses';
import type { Pose } from '../../rig';
import { SplineDragon } from './dragon';
import { SpectralHorse } from './horse';
import { SkyDome, Banners, CloudLayers, TaijiVortex, QiStorm, Fissure } from './stage';
import { C, JADE, BLOOD } from './shaders';

const clamp = THREE.MathUtils.clamp;
const ramp = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const sm = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const gauss = (x: number, w: number) => Math.exp(-(x / w) * (x / w));

/** Master timeline (game seconds). Hitstops freeze the whole timeline, so they never stretch these numbers. */
export const T = {
  qvClose: 0, lbClose: 1.3, stomp: 2.6, charge0: 3.3, cross: 3.72, charge1: 4.1,
  a2: 4.6, a3: 8.8, ride: 9.4, freeze: 9.7, impact: 10.35, end: 13.6,
};
// dragon-local clock: τ = t − a2
const TB = T.freeze - T.a2, TC = T.impact - T.a2, TA = TB - 0.9;
const BITES_JADE = [1.35, 2.55, 3.75], BITES_BLOOD = [1.95, 3.15, 4.3];

const QV_STROKE: Pose = merge(torso(0, 0.03), L_STAND, { armR: [0.12, 0, -0.14], elbowR: [-0.3, 0, 0], handR: [0.8, 0, 0], armL: [-0.55, -0.3, 0.3], elbowL: [-2.1, 0, 0], handL: [0.3, 0, 0] });
const LB_LAUGH: Pose = merge(torso(0, -0.2), L_WIDE, { armR: [0.35, 0, -0.35], elbowR: [-0.45, 0, 0], handR: [1.1, 0, 0], armL: [-0.1, 0, 0.75], elbowL: [-0.5, 0, 0] }, { head: [-0.6, 0, 0], neck: [-0.15, 0, 0] });
const RIDE_Q: Pose = merge(torso(0, 0.1), L_WIDE, { armR: [-0.9, 0.15, -0.4], elbowR: [-0.7, 0, 0], handR: [0.9, 0, 0] }, A_GUARD_L);
const SKY_HOLD: Pose = merge(torso(0.2, -0.1), L_WIDE, { armR: [-2.9, 0.2, -0.1], elbowR: [-0.2, 0, 0], handR: [1.3, 0, 0], armL: [-2.6, -0.2, 0.1], elbowL: [-0.3, 0, 0], handL: [1.2, 0, 0] });
const PLUNGE: Pose = merge(torso(0, 0.9), { thighL: [-0.4, 0, 0.2], kneeL: [0.5, 0, 0], thighR: [0.3, 0, -0.2], kneeR: [0.5, 0, 0] }, { armR: [-2.6, 0.1, -0.2], elbowR: [-0.5, 0, 0], handR: [1.4, 0, 0], armL: [-2.4, -0.1, 0.2], elbowL: [-0.5, 0, 0], handL: [1.4, 0, 0] });
const PLANT: Pose = merge(torso(0, 0.55), { thighL: [-1.1, 0, 0.25], kneeL: [1.7, 0, 0], footL: [-0.5, 0, 0], thighR: [-0.5, 0, -0.25], kneeR: [1.5, 0, 0], footR: [-0.9, 0, 0], P: [0, -0.45, 0] }, { armR: [-0.35, 0.2, -0.3], elbowR: [-0.2, 0, 0], handR: [1.5, 0, 0], armL: [-0.45, -0.2, 0.3], elbowL: [-0.2, 0, 0], handL: [1.5, 0, 0] });

/** All the transient 3-D content of one Song Hùng cast. Everything is created in the first frame and disposed in `dispose()`. */
export class ComboRun {
  t = 0; time = 0; readonly uT: THREE.IUniform = { value: 0 };
  readonly O: V; readonly fwd: V; readonly right: V;
  sky!: SkyDome; banners!: Banners; clouds!: CloudLayers; vortex!: TaijiVortex; qi!: QiStorm; fissure!: Fissure;
  jade!: SplineDragon; blood!: SplineDragon; hQ!: SpectralHorse; hL!: SpectralHorse;
  private extra: THREE.Object3D[] = []; private disposers: (() => void)[] = [];
  private savedFog: THREE.Fog | THREE.FogExp2 | null; private fogCol = new THREE.Color(0xd8c8b0); private fogBase: THREE.Color;
  tipQ = new THREE.Vector3(); tipL = new THREE.Vector3(); ridePos = [new THREE.Vector3(), new THREE.Vector3()];
  private qiT = -1; private impactAt = new THREE.Vector3(); private eyeGlow: { m: THREE.Mesh; p: Player }[] = []; private plumeFlames: THREE.Mesh[] = [];
  private eyeScale: { m: THREE.Mesh; y: number }[] = [];
  private tmp = new THREE.Vector3(); private tmp2 = new THREE.Vector3();
  disposed = false;
  constructor(public s: ArtScene, public qv: Player, public lb: Player) {
    const g = s.g;
    this.O = s.origin.clone(); this.fwd = s.fwd.clone(); this.right = s.right.clone();
    const side = new THREE.Vector2(-this.right.x, -this.right.z).normalize();
    this.sky = new SkyDome(this.uT, side);
    // sun low on the far horizon, blood moon over the victim's far side
    this.sky.mat.uniforms.uSun.value.copy(this.fwd).multiplyScalar(0.95).addScaledVector(this.right, 0.3).setY(0.07).normalize();
    this.sky.mat.uniforms.uMoon.value.copy(this.fwd).multiplyScalar(0.88).addScaledVector(this.right, 0.18).setY(0.44).normalize();
    this.banners = new Banners(this.uT, this.O, this.fwd, this.right);
    this.clouds = new CloudLayers(this.uT, this.O, new THREE.Vector3(-this.right.x, 0, -this.right.z));
    this.vortex = new TaijiVortex(this.uT, this.O); this.qi = new QiStorm(2400);
    this.fissure = new Fissure(this.uT, this.O, this.fwd); this.fissure.attach(g.scene);
    this.jade = new SplineDragon({ kind: 'jade', lag: 1.3, radius: 1.65, rings: 72 });
    this.blood = new SplineDragon({ kind: 'crimson', lag: 1.3, radius: 1.65, rings: 72 }); this.blood.waveSpeed = -8;
    this.hQ = new SpectralHorse('jade', qv.m.rig.root.scale.x > 1.2 ? 1.5 : 1.2); this.hL = new SpectralHorse('crimson', 1.5);
    for (const o of [this.sky.mesh, this.banners.group, this.clouds.group, this.vortex.group, this.qi.mesh, this.jade.group, this.blood.group, this.hQ.group, this.hL.group]) g.scene.add(o);
    this.savedFog = g.scene.fog; this.fogBase = (g.scene.fog as THREE.Fog | null)?.color?.clone() ?? new THREE.Color(0xd8c8b0);
    g.scene.fog = new THREE.Fog(this.fogBase.getHex(), 70, 360);
    // eye glow (Quan Vũ: jade phoenix eyes) and burning plumes (Lubo)
    const glowM = (c: number, k: number) => new THREE.MeshBasicMaterial({ color: C(c, k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const eg = new THREE.BoxGeometry(0.085, 0.034, 0.03); const gm = glowM(JADE.hot, 3), gr = glowM(BLOOD.hot, 3);
    this.disposers.push(() => { eg.dispose(); gm.dispose(); gr.dispose(); });
    for (const sx of [-1, 1]) {
      const a = new THREE.Mesh(eg, gm); a.position.set(sx * 0.075, 0.17, 0.168); a.visible = false; qv.m.rig.j.head.add(a); this.eyeGlow.push({ m: a, p: qv });
      const b = new THREE.Mesh(eg, gr); b.position.set(sx * 0.075, 0.2, 0.168); b.visible = false; lb.m.rig.j.head.add(b); this.eyeGlow.push({ m: b, p: lb });
    }
    const fireGeo = new THREE.ConeGeometry(0.1, 0.9, 6), fireMat = glowM(BLOOD.ember, 2.2), fire2 = glowM(BLOOD.violet, 2.6);
    this.disposers.push(() => { fireGeo.dispose(); fireMat.dispose(); fire2.dispose(); });
    const plumes = (lb.m as unknown as { plumes?: THREE.Group }).plumes;
    if (plumes) for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
      const f = new THREE.Mesh(fireGeo, k ? fire2 : fireMat); f.position.set(sx * 0.12, 0.55 + k * 0.05, -0.18); f.rotation.x = -0.5; f.scale.setScalar(k ? 1.5 : 1); f.visible = false; plumes.add(f); this.plumeFlames.push(f);
    }
    for (const e of (qv.m as unknown as { eyes?: THREE.Mesh[] }).eyes ?? []) this.eyeScale.push({ m: e, y: e.scale.y });
  }

  /* ---------------------------------------------------------------- dragon trajectories */
  /** analytic head path; τ is dragon-local time (seconds since Act 2) */
  headPath(tau: number, jade: boolean, out: V, tip: V) {
    const ph0 = jade ? Math.PI : 0, bites = jade ? BITES_JADE : BITES_BLOOD;
    const O = this.O;
    let r: number, y: number, phi: number;
    const vy = (x: number) => 6 + 17 * sm(x / TB);
    const lift = (x: number) => sm((x - 3.4) / (TB - 3.4));
    const Phi = (x: number) => { const w = 3.6; if (x <= TA) return w * x; const u = Math.min(1, (x - TA) / (TB - TA)); return w * (TA + (TB - TA) * (u - u * u / 2)); };
    const tc = Math.max(0, tau);
    if (tc <= TB) {
      r = lerp(8.5, 3.5, sm(tc / 2.2)) + 4 * lift(tc);
      let b = 0; for (const k of bites) b += gauss(tc - k, 0.14);
      r *= 1 - 0.7 * Math.min(1, b);
      y = vy(tc) + 1.5 * Math.sin(tc * 2.6 + (jade ? 0 : Math.PI)) * (1 - lift(tc)) + 4 * lift(tc);
      phi = ph0 + Phi(tc);
    } else if (tc <= TC) {
      const up = (tc - TB) / (TC - TB), apex = ph0 + Phi(TB), TWO = Math.PI * 2;
      const Om = ((((ph0 - apex) % TWO) + TWO) % TWO) + TWO;
      phi = ph0 - (1 - sm(up)) * Om; r = lerp(7.5, 1.7, sm(up)); y = lerp(27, 1.2, Math.pow(up, 1.7));
    } else {
      const u = tc - TC; phi = ph0 + 9 * u; r = 1.7 + 1.6 * sm(u / 1.2); y = 1.2 + 34 * (1 - Math.exp(-2.2 * u));
    }
    out.set(O.x + (this.right.x * Math.cos(phi) + this.fwd.x * Math.sin(phi)) * r, y, O.z + (this.right.z * Math.cos(phi) + this.fwd.z * Math.sin(phi)) * r);
    // emergence: coil out of the weapon tip, then blend into the helix
    if (tau < 1.0) {
      const w = sm(tc / 1.0), k = tc * 14;
      const sw = this.tmp2.set(tip.x + Math.cos(k) * 1.2 * (1 - w), tip.y + 3.2 * tc, tip.z + Math.sin(k) * 1.2 * (1 - w));
      out.lerpVectors(sw, out, w);
    }
  }
  victimY(tau: number) {
    const tc = Math.max(0, tau);
    if (tc <= TB) return 6 + 17 * sm(tc / TB);
    if (tc <= TC) return lerp(23, 0, Math.pow((tc - TB) / (TC - TB), 1.7));
    return 0;
  }

  /* ---------------------------------------------------------------- helpers */
  headWorld(p: Player, out: V) { return p.m.rig.j.head.getWorldPosition(out); }
  tipWorld(p: Player, out: V) { return p.m.swords[0].tip.getWorldPosition(out); }
  front(p: Player, out: V) { return out.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); }
  ember(at: V, col: number, n = 1, spread = 1, up = 2) {
    const fx = this.s.g.fx;
    for (let i = 0; i < n; i++) fx.glow.spawn(at.x + (Math.random() - 0.5) * spread, at.y + (Math.random() - 0.5) * spread, at.z + (Math.random() - 0.5) * spread, (Math.random() - 0.5) * 3, up * (0.5 + Math.random()), (Math.random() - 0.5) * 3, 0.5 + Math.random() * 0.6, 0.07 + Math.random() * 0.08, col, -0.5, 1.2, { kind: P_EMBER, hdr: 2.4 });
  }

  /* ---------------------------------------------------------------- per-frame driver */
  update(dt: number) {
    const s = this.s, g = s.g, t = this.t = s.t; this.time += dt; this.uT.value = this.time;
    // sky, stage mood, fog
    const storm = ramp(t, 4.4, 5.4), moon = ramp(t, 8.6, 9.6), fade = 1 - ramp(t, 12.4, 13.4);
    const skyA = ramp(t, 0, 0.4) * fade;
    this.sky.mat.uniforms.uA.value = skyA; this.sky.mat.uniforms.uPhase.value = storm + moon;
    this.sky.mesh.position.copy(g.camera?.position ?? this.O);
    const tint = this.tmp2; void tint;
    const mood = g.world.mood;
    const dusk = new THREE.Color(0xff7a38), stormC = new THREE.Color(0x6a46b0), bloodC = new THREE.Color(0xff3028);
    mood.tint.copy(dusk).lerp(stormC, storm).lerp(bloodC, moon); mood.amt = 0.38 * skyA; mood.dim = (0.1 + 0.2 * storm + 0.08 * moon) * skyA;
    const fog = g.scene.fog as THREE.Fog | null;
    if (fog) { this.fogCol.setHex(0xff8040).lerp(new THREE.Color(0x2a1646), storm).lerp(new THREE.Color(0x4a0a12), moon); fog.color.copy(this.fogBase).lerp(this.fogCol, skyA); fog.near = lerp(70, 48, skyA); fog.far = lerp(360, 250, skyA); }
    // banners & clouds
    this.banners.set(ramp(t, 0.1, 1.7) * fade); this.banners.wind.value = 1 + storm * 1.2;
    this.clouds.set(ramp(t, 4.8, 5.8) * (1 - ramp(t, 9.0, 10.0)), 0);
    // eyes
    const eyes = t < T.stomp ? 1 : Math.max(0, 1 - (t - T.stomp) / 0.7);
    for (const e of this.eyeGlow) { e.m.visible = eyes > 0.02 && t > 0.2; e.m.scale.set(1 + Math.sin(this.time * 12) * 0.1, 1, 1); }
    const squint = t < T.lbClose ? sm(ramp(t, 0.15, 0.7)) : 1 - sm(ramp(t, T.lbClose, T.lbClose + 0.5));
    for (const e of this.eyeScale) e.m.scale.y = lerp(e.y, e.y * 0.45, squint);
    const fl = t > T.lbClose && t < T.charge1 + 1;
    this.plumeFlames.forEach((f, i) => { f.visible = fl; f.scale.y = (i % 2 ? 1.5 : 1) * (1.2 + Math.sin(this.time * 18 + i * 2) * 0.35); });
    if (fl) { const pl = (this.lb.m as unknown as { plumes: THREE.Group }).plumes; pl.getWorldPosition(this.tmp); this.tmp.y += 0.8; this.ember(this.tmp, Math.random() < 0.5 ? BLOOD.ember : BLOOD.hot, 2, 0.6, 3); }
    // spectral horses
    const hOn = t >= T.stomp && t < T.charge1 + 0.5;
    this.hQ.animate(dt, this.time, t > T.charge0 ? 1.5 : 0.1); this.hL.animate(dt, this.time, t > T.charge0 ? 1.5 : 0.1);
    const hf = ramp(t, T.stomp, T.stomp + 0.55) * (1 - ramp(t, T.charge1 + 0.05, T.charge1 + 0.5));
    for (const h of [this.hQ, this.hL]) { h.setState(Math.max(0.01, hf), 1 - hf); h.group.visible = hOn && hf > 0.01; }
    if (hOn && t > T.charge0) for (const [h, c1, c2] of [[this.hQ, JADE.hot, JADE.gold], [this.hL, BLOOD.ember, BLOOD.hot]] as [SpectralHorse, number, number][]) {
      for (const hv of h.model.hooves) { if (Math.random() < 0.5) { hv.getWorldPosition(this.tmp); this.ember(this.tmp, Math.random() < 0.5 ? c1 : c2, 1, 0.3, 1.4); } }
    }
    // dragons
    const tau = t - T.a2;
    if (tau > -0.05) {
      this.tipQ.copy(this.tipQ); // captured at Act 2 start by the script
      const dj = this.jade, db = this.blood;
      dj.emerge = clamp(tau / 1.1, 0, 1.05); db.emerge = clamp((tau - 0.12) / 1.1, 0, 1.05);
      const dis = ramp(t, 11.5, 13.0); dj.dissolve = db.dissolve = dis;
      dj.power = db.power = 1 + 0.6 * ramp(t, T.impact, T.impact + 0.3);
      let bj = 0, bb = 0; for (const k of BITES_JADE) bj += gauss(tau - k, 0.2); for (const k of BITES_BLOOD) bb += gauss(tau - k, 0.2);
      dj.jaw = Math.min(1, bj) + 0.15 * Math.sin(this.time * 6); db.jaw = Math.min(1, bb) + 0.15 * Math.sin(this.time * 6.5);
      dj.update(tau, (x, o) => this.headPath(x, true, o, this.tipQ), this.time); db.update(tau - 0.12, (x, o) => this.headPath(x, false, o, this.tipL), this.time);
      if (dj.visible) { this.ember(dj.headPos, JADE.hot, 1, 1.2, 1); this.ember(dj.bodyPoint(Math.random(), this.tmp), Math.random() < 0.5 ? JADE.gold : JADE.cloud, 2, 1.4, 1.5); }
      if (db.visible) { this.ember(db.headPos, BLOOD.hot, 1, 1.2, 1); this.ember(db.bodyPoint(Math.random(), this.tmp), Math.random() < 0.5 ? BLOOD.ember : BLOOD.violet, 2, 1.4, 1.5); }
      if (db.visible && Math.random() < 0.12) { db.bodyPoint(Math.random(), this.tmp); g.fx.bolt(this.tmp.clone(), this.tmp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 7)), 0xff3a55, 0.16, 0.5, 0.05, false); }
    }
    // taiji column, fissure, qi
    if (this.qiT >= 0) {
      const u = this.time - this.qiT;
      this.vortex.set(sm(u / 0.9), ramp(u, 0, 0.25) * (1 - ramp(t, 11.8, 13.0)));
      this.fissure.set(sm(u / 1.1), 1 - ramp(t, 12.2, 13.5));
      this.qi.set(u, 3.4);
    }
    // victim runs on the same scripted vertical profile in Acts 2–3
    this.sky.mesh.rotation.y = 0;
  }
  triggerImpact(at: V) { this.qiT = this.time; this.impactAt.copy(at); this.qi.burst(at); this.vortex.group.position.copy(this.O); }

  dispose() {
    if (this.disposed) return; this.disposed = true;
    const g = this.s.g;
    g.scene.fog = this.savedFog; g.world.mood.dim = 0; g.world.mood.amt = 0; g.world.applyMood(1);
    for (const e of this.eyeGlow) e.m.removeFromParent();
    for (const e of this.eyeScale) e.m.scale.y = e.y;
    for (const f of this.plumeFlames) f.removeFromParent();
    this.hQ.rear = this.hL.rear = 0;
    this.sky.dispose(); this.banners.dispose(); this.clouds.dispose(); this.vortex.dispose(); this.qi.dispose(); this.fissure.dispose();
    this.jade.dispose(); this.blood.dispose(); this.hQ.dispose(); this.hL.dispose();
    for (const d of this.disposers) d();
    for (const o of this.extra) o.removeFromParent();
  }
}
export { P, vec, easeIn, easeOut, audio, ramp, sm, gauss, QV_STROKE, LB_LAUGH, RIDE_Q, SKY_HOLD, PLUNGE, PLANT, TB, TC };
