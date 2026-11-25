import * as THREE from 'three';
import { P } from '../director';
import type { ArtScene } from '../director';
import { merge, torso, A_GUARD_R, A_HIGH_R, A_THRUST_R } from '../../poses';
import type { Odin } from '../../odin';
import { artSfx as sfx } from '../sfx';
import { Binding, Rune, Yggdrasil } from './tree';
import { Einherjar, Raven, Sleipnir, makeGungnir, makeKit, type Kit } from './creatures';
import { C, Feathers, NOISE, PAL, Sparks, Thread, V3, bodyMat, clamp, easeIO, easeIn, easeOut, makeCurtain, makeDome, makeMist, makeVoidShell, makeWater, rnd, sstep } from './kit';

/**
 * ODIN · ULTIMATE (R, 3v3) — "CỬU GIỚI SỤP ĐỔ · CUỘC SĂN HOANG DÃ"
 * A three-act mythological cinematic:
 *   I.   Giếng Mimir & Đôi Quạ Tâm Thức   (0.0 – 2.5)   eye of fire, black water, Huginn & Muninn, Yggdrasil's roots, Threads of the Norns
 *   II.  Huyền Tích Treo Mình & Sleipnir   (2.5 – 5.8)   the World Tree rises, Hávamál vision, Odin rides the eight-legged steed and carves 18 runes
 *   III. Cửu Giới Sụp Đổ · The Wild Hunt   (5.8 – 8.9)   Einherjar dive from the boughs, Odin's lunge, the nine worlds collapse into the point of the spear
 */
export const ODIN_R_DUR = 8.9;
const T = { eye: 0.18, ravens: 0.55, roots: 0.85, threads: 1.2, tree: 1.95, horse: 2.4, vision: 2.8, carve0: 3.25, step: 0.135, lock: 5.72, hunt: 5.85, climb: 5.98, apex: 6.82, dive: 6.98, hit: 7.3, fade: 8.35 };
const RING_R = 10, RIDE_R = 13.4, OMEGA = (Math.PI * 2) / (18 * T.step);

const RIDE_LEGS = { thighL: [-1.2, 0, 0.5], kneeL: [1.15, 0, 0], footL: [-0.2, 0, -0.2], thighR: [-1.2, 0, -0.5], kneeR: [1.15, 0, 0], footR: [-0.2, 0, 0.2], P: [0, 0, 0] } as never;
const REINS_L = { armL: [-0.75, 0.1, 0.25], elbowL: [-0.9, 0, 0], handL: [0.3, 0, 0] } as never;
const OP = {
  idle: merge(P.cross),
  sit: merge(torso(0, 0.15), RIDE_LEGS, REINS_L, A_GUARD_R),
  carve: merge(torso(-0.3, 0.18), RIDE_LEGS, REINS_L, { armR: [-0.45, -0.25, -1.4], elbowR: [-0.12, 0, 0], handR: [1.5, 0, 0] } as never),
  raise: merge(torso(0, -0.12), RIDE_LEGS, REINS_L, A_HIGH_R),
  lunge: merge(torso(-0.1, 0.55), RIDE_LEGS, REINS_L, A_THRUST_R),
};

const tmpA = new V3(), tmpB = new V3(), UP = new V3(0, 1, 0);
const bez = (a: V3, b: V3, c: V3, u: number, out = new V3()) => { const i = 1 - u; return out.set(i * i * a.x + 2 * i * u * b.x + u * u * c.x, i * i * a.y + 2 * i * u * b.y + u * u * c.y, i * i * a.z + 2 * i * u * b.z + u * u * c.z); };

class Stage {
  readonly vis: boolean; readonly g: ArtScene['g']; readonly O: V3; readonly F: V3; readonly Rt: V3;
  readonly odin: Odin; shake = 0; hoist = 0;
  private readonly spearVisible: boolean;
  private readonly ravenVisibility: boolean[];
  private readonly eyeInk: THREE.Color;
  private readonly rotationOrder: THREE.EulerOrder;
  readonly root = new THREE.Group(); readonly horseRoot = new THREE.Group(); readonly saddle = new THREE.Object3D();
  // visual parts (only when rendering)
  dome!: ReturnType<typeof makeDome>; water!: ReturnType<typeof makeWater>; curtains: ReturnType<typeof makeCurtain>[] = []; mist!: ReturnType<typeof makeMist>; mist2!: ReturnType<typeof makeMist>;
  tree!: Yggdrasil; binding!: Binding; runes: Rune[] = []; ravens: Raven[] = []; sleip!: Sleipnir; gungnir!: ReturnType<typeof makeGungnir>; hunt!: Einherjar;
  threads: Thread[] = []; sparks!: Sparks; blood!: Sparks; feathers!: Feathers; shell!: ReturnType<typeof makeVoidShell>; shell2!: ReturnType<typeof makeVoidShell>; flame!: THREE.Mesh; flameMat!: THREE.ShaderMaterial;
  shards!: THREE.InstancedMesh; private shardData: { p: V3; v: V3; w: V3; r: V3; s: number; on: boolean }[] = [];
  // state
  theta0 = 0; d0 = 14; startPos = new V3(); hoofIdx = 0; yaw = 0; apex = new V3(); impactPt = new V3(); landing = new V3(); horsePos = new V3(); horseYaw = 0; horsePitch = 0; horseRoll = 0; carved = -1;
  private lights: { hc: THREE.Color; hg: THREE.Color; hi: number; sc: THREE.Color; si: number; fog?: { c: THREE.Color; n: number; f: number }; bg?: THREE.Color } | null = null;
  private fogRef: THREE.Fog | null = null; private bgRef: THREE.Color | null = null; private gallopT = 0; private shardsOn = false; private hit = false; private eye = new V3(); private hPrev = new V3(); private trails = true;

  constructor(readonly s: ArtScene) {
    this.g = s.g; this.O = s.origin.clone().setY(0); this.F = s.fwd.clone(); this.Rt = s.right.clone(); this.odin = s.c as unknown as Odin;
    this.vis = !s.g.headless && !!s.g.fx.camera;
    this.startPos.copy(s.c.pos).setY(0); this.yaw = s.c.yaw;
    const rel = this.startPos.clone().sub(this.O); this.d0 = Math.max(RIDE_R, Math.hypot(rel.x, rel.z)); this.theta0 = Math.atan2(rel.z, rel.x);
    this.apex.copy(this.O).addScaledVector(this.F, -17).setY(27); this.impactPt.copy(this.O).setY(1.5);
    this.landing.copy(this.O).addScaledVector(this.F, -4.5);
    this.horseRoot.rotation.order = 'YXZ'; this.saddle.position.set(0, 2.86, -0.1); this.horseRoot.add(this.saddle); this.horseRoot.scale.setScalar(1.28);
    this.root.add(this.horseRoot);
    this.spearVisible = this.odin.om.spear.group.visible;
    this.ravenVisibility = this.odin.ravens.map(r => r.m.group.visible);
    this.eyeInk = this.odin.om.eyeMat.emissive.clone();
    this.rotationOrder = s.c.root.rotation.order;
    s.onExit(() => this.cleanup());
    s.c.root.rotation.order = 'YXZ';
    if (this.vis) {
      this.root.name = 'art-odin-nine-realms';
      this.build();
      s.vfx.attach(this.root, ODIN_R_DUR + 1, (_k, dt) => this.paint(dt));
    }
  }

  // ------------------------------------------------------------------------------- construction
  private build() {
    const s = this.s, g = this.g, time = g.fx.timeU, kit: Kit = makeKit(time), root = this.root, O = this.O, F = this.F;
    this.dome = makeDome(time); this.water = makeWater(time); this.water.u.uOrigin.value.copy(s.c.pos);
    this.mist = makeMist(time, 24, 5, 0x28506a); this.mist.mesh.position.copy(O); this.mist2 = makeMist(time, 15, 3.4, 0x2a6a70); this.mist2.mesh.position.copy(O).addScaledVector(F, 18);
    root.add(this.dome.mesh, this.water.mesh, this.mist.mesh, this.mist2.mesh);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.4, c = makeCurtain(time, 70, 34, i * 1.7); c.mesh.position.set(O.x + Math.cos(a) * 62, 11, O.z + Math.sin(a) * 62); c.mesh.lookAt(O.x, 20, O.z); this.curtains.push(c); root.add(c.mesh); }
    this.tree = new Yggdrasil(time); this.tree.group.position.copy(O).addScaledVector(F, 19); this.tree.group.rotation.y = Math.atan2(F.x, F.z) + 0.3; root.add(this.tree.group); this.tree.setRise(-5);
    this.binding = new Binding(time, O, 8); root.add(this.binding.group);
    for (let i = 0; i < 18; i++) { const r = new Rune(time, i); r.group.visible = false; this.runes.push(r); root.add(r.group); }
    this.sparks = new Sparks(s.full ? 420 : 230, true); this.blood = new Sparks(s.full ? 120 : 62, false); this.feathers = new Feathers(time, s.full ? 164 : 82);
    root.add(this.sparks.points, this.blood.points, this.feathers.mesh);
    for (let i = 0; i < 2; i++) { const r = new Raven(kit, i === 1); r.root.visible = false; this.ravens.push(r); root.add(r.root, r.trail.mesh); r.trail.mesh.visible = false; }
    this.sleip = new Sleipnir(kit, 1); this.horseRoot.add(this.sleip.root); this.sleip.root.scale.setScalar(1); this.horseRoot.visible = false;
    this.gungnir = makeGungnir(kit, 5.4); this.gungnir.group.name = 'art-odin-gungnir'; this.gungnir.group.visible = false; root.add(this.gungnir.group);
    this.hunt = new Einherjar(kit, s.full ? 32 : 16); root.add(this.hunt.group);
    this.shell = makeVoidShell(time); this.shell2 = makeVoidShell(time); this.shell.mesh.visible = this.shell2.mesh.visible = false; root.add(this.shell.mesh, this.shell2.mesh);
    // Eye of Mimir flame
    this.flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uT: time, uA: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: NOISE + `varying vec2 vUv; uniform float uT, uA;
        void main(){ vec2 p = vUv*2.0-1.0; p.y = p.y*0.8 - 0.28; float n = fbm(vec2(p.x*2.4, p.y*1.7 - uT*3.2));
          float shape = 1.05 - length(vec2(p.x*1.25, p.y*(p.y>0.0?0.62:1.25))) - n*0.62; float k = band(clamp(shape*1.8, 0.0, 1.0), 4.0);
          vec3 c = mix(vec3(0.03,0.3,0.9), mix(vec3(0.1,1.0,0.6), vec3(0.85,1.0,1.0), step(0.8,k)), smoothstep(0.1,0.7,k));
          gl_FragColor = vec4(c*k*1.5*uA, 1.0); }` });
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.flameMat); this.flame.frustumCulled = false; this.flame.visible = false; this.flame.renderOrder = 5; root.add(this.flame);
    // reality shards (dark glass edged in gold) for the final collapse
    const sg = new THREE.TetrahedronGeometry(1, 0); this.shards = new THREE.InstancedMesh(sg, bodyMat(time, { base: 0x101a30, rim: PAL.gold, rimPow: 1.3, side: THREE.DoubleSide }), 90); this.shards.frustumCulled = false;
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 90; i++) { this.shards.setMatrixAt(i, z); this.shardData.push({ p: new V3(), v: new V3(), w: new V3(), r: new V3(), s: 1, on: false }); }
    root.add(this.shards);
    // threads of the Norns: nine from the boughs, four from the ravens
    const vp = (k: number) => this.anchor(k);
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, sky = new V3(O.x + Math.cos(a) * 11, 30 + (i % 3) * 3, O.z + Math.sin(a) * 11);
      const th = new Thread(time, () => sky, () => vp(i % 6), 1.4, 0.22, i % 3 === 0 ? PAL.gold : PAL.aur2, PAL.aur); this.threads.push(th); root.add(th.rib.mesh);
    }
    for (let i = 0; i < 4; i++) { const r = this.ravens[i % 2]; const th = new Thread(time, () => r.root.position, () => vp(i + 1), 0.8, 0.18, i % 2 ? PAL.gold : PAL.aur2, PAL.ice, 18); th.w = 0.07; this.threads.push(th); root.add(th.rib.mesh); }
    // lights / fog snapshot
    const w = g.world as unknown as { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; captureLighting(): void; hemiIntensity: number; sunIntensity: number; hemiBase: THREE.Color; sunBase: THREE.Color };
    this.lights = { hc: w.hemiBase.clone(), hg: w.hemi.groundColor.clone(), hi: w.hemiIntensity, sc: w.sunBase.clone(), si: w.sunIntensity };
    const fog = g.scene.fog as THREE.Fog | null; if (fog && fog.isFog) { this.fogRef = fog; this.lights.fog = { c: fog.color.clone(), n: fog.near, f: fog.far }; }
    const bg = g.scene.background; if (bg && (bg as THREE.Color).isColor) { this.bgRef = bg as THREE.Color; this.lights.bg = (bg as THREE.Color).clone(); }
    for (const r of this.odin.ravens ?? []) r.m.group.visible = false;
  }

  /** victim attachment points for threads (head, hands, feet, chest) */
  anchor(k: number) {
    const v = this.s.v.pos, y = v.y;
    switch (k) { case 0: return tmpA.set(v.x, y + 1.95, v.z); case 1: return tmpB.set(v.x + 1.1, y + 1.55, v.z); case 2: return new V3(v.x - 1.1, y + 1.55, v.z); case 3: return new V3(v.x + 0.45, y + 0.15, v.z); case 4: return new V3(v.x - 0.45, y + 0.15, v.z); default: return new V3(v.x, y + 1.2, v.z); }
  }
  eyeWorld(out: V3) { this.s.c.root.updateMatrixWorld(true); return this.odin.om.rig.j.head.localToWorld(out.set(-0.072, 0.2, 0.15)); }

  // ------------------------------------------------------------------------------- per-frame
  /** ride path: where Sleipnir is at time t (ground point, hover height, yaw, pitch, roll) */
  private ride(t: number) {
    const O = this.O;
    if (t < T.climb) {
      const k = easeIO((t - T.horse) / 0.9), rho = THREE.MathUtils.lerp(this.d0, RIDE_R, k), th = this.theta0 + OMEGA * Math.max(0, t - T.horse) * (0.55 + 0.45 * k);
      this.horsePos.set(O.x + Math.cos(th) * rho, 0.7 + Math.sin(t * 5) * 0.12 + (1 - k) * 0, O.z + Math.sin(th) * rho);
      const th2 = th + 0.02; const nx = O.x + Math.cos(th2) * rho, nz = O.z + Math.sin(th2) * rho;
      this.horseYaw = Math.atan2(nx - this.horsePos.x, nz - this.horsePos.z); this.horsePitch = 0; this.horseRoll = 0.2 * k;
      if (t > T.hunt - 0.2) { const r = easeIO((t - (T.hunt - 0.2)) / 0.38); this.horsePitch = -0.5 * r; this.horsePos.y += r * 0.8; } // rears as the Hunt is called
    } else {
      const u = clamp((t - T.climb) / (T.apex - T.climb), 0, 1), e = easeIO(u);
      const th = this.theta0 + OMEGA * (T.climb - T.horse) * 1.0 + OMEGA * 0.0; const s0 = new V3(O.x + Math.cos(th) * RIDE_R, 1.5, O.z + Math.sin(th) * RIDE_R);
      const mid = s0.clone().lerp(this.apex, 0.5).add(new V3(Math.cos(th + 1.2) * 12, 6, Math.sin(th + 1.2) * 12));
      if (t < T.dive) {
        bez(s0, mid, this.apex, e, this.horsePos);
        const nxt = bez(s0, mid, this.apex, Math.min(1, e + 0.03), tmpA); const d = tmpA.clone().sub(this.horsePos);
        if (u < 1) { this.horseYaw = Math.atan2(d.x, d.z); this.horsePitch = -Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.8; } void nxt;
        this.horseRoll = 0.1;
        if (u >= 1) { this.horsePitch = -0.7; this.horsePos.y += Math.sin((t - T.apex) * 9) * 0.25; }
      } else {
        const k = clamp((t - T.dive) / (T.hit - T.dive), 0, 1), e2 = Math.pow(k, 1.6), dir = this.impactPt.clone().sub(this.apex);
        this.horsePos.lerpVectors(this.apex, this.impactPt.clone().setY(0.4), e2); this.horseYaw = Math.atan2(dir.x, dir.z); this.horsePitch = Math.atan2(-dir.y, Math.hypot(dir.x, dir.z)) * 0.9; this.horseRoll = 0;
      }
    }
  }
  private placeOdin(t: number) {
    const c = this.s.c;
    const r = Math.hypot(this.horsePos.x, this.horsePos.z), lim = this.g.world.limit - 2.1;
    if (r > lim) { this.horsePos.x *= lim / r; this.horsePos.z *= lim / r; }
    this.horseRoot.position.copy(this.horsePos); this.horseRoot.rotation.set(this.horsePitch, this.horseYaw, this.horseRoll, 'YXZ');
    this.horseRoot.updateMatrixWorld(true); this.saddle.getWorldPosition(tmpA);
    this.s.place(c, tmpA.setY(tmpA.y - 1.04 + .14 * Math.abs(Math.sin((t - T.horse) * 17.5))));
    c.yaw = this.horseYaw; c.root.rotation.set(this.horsePitch * 0.8, this.horseYaw, this.horseRoll * 0.8, 'YXZ');
  }

  block() {
    const s = this.s, t = s.t, c = s.c, v = s.v, O = this.O;
    // ---- victim: lifted into a cruciform hang by the threads (the Allfather's own ordeal, turned on his foe)
    if (!s.finished && t <= T.hit + s.dt) {
      const h = easeIO((t - 1.7) / 0.9) * 1.7 * (1 - easeIn((t - 6.9) / 0.4) * 0.45);
      this.hoist = h; v.pos.y = Math.max(0, h + Math.sin(t * 2.2) * 0.06 * clamp(h, 0, 1));
      if (t > 1.9 && t < T.hit) s.pose(v, P.armsWide);
      v.pos.x = O.x; v.pos.z = O.z;
    }
    // ---- Odin: standing → mounted → diving → landing
    const mounted = t >= T.horse && t < T.hit;
    if (mounted) {
      this.ride(t); this.placeOdin(t);
      s.pose(c, t < T.carve0 ? OP.sit : t < T.lock ? OP.carve : t < T.climb ? OP.sit : t < T.dive ? OP.raise : OP.lunge);
    } else if (t >= T.hit) {
      const u = clamp((t - T.hit) / 0.6, 0, 1); const from = this.impactPt.clone().setY(0.4);
      const p = from.lerp(this.landing, easeOut(u)); p.y = Math.max(0, 1.4 * Math.sin(Math.min(1, u * 1.6) * Math.PI) + (1 - u) * 1.0);
      s.place(c, p); c.root.rotation.set(0, c.yaw, 0, 'YXZ');
      s.pose(c, u < .58 ? OP.lunge : P.land);
      s.face(c, O);
    } else { c.root.rotation.set(0, c.yaw, 0, 'YXZ'); }
  }

  private paint(dtt: number) {
    const s = this.s, t = s.t, g = this.g, O = this.O, dt = dtt;
    const cam = g.camera.position, k = this.fade(t), time = g.fx.timeU.value as number;
    // ---- atmosphere
    const dark = easeIO(t / 0.55) * (1 - easeIO((t - T.fade) / 0.55)) * (1 - 0.25 * (t > T.hit && t < T.hit + 0.5 ? 1 : 0));
    this.atmos(dark);
    this.dome.mesh.position.copy(cam); this.dome.u.uA.value = 0.97 * dark; this.dome.u.uAur.value = 0.28 + 0.35 * sstep(1.8, 3.2, t) + 0.8 * sstep(T.hit, T.hit + 0.3, t) * (1 - sstep(T.hit + 0.5, T.fade, t) * 0.6);
    const vf = .29 * sstep(2.78, 2.91, t) * (1 - sstep(3.21, 3.52, t)); this.dome.u.uFlash.value = vf * 0.7 + (t > T.hit && t < T.hit + 0.12 ? .45 : 0);
    this.dome.u.uTint.value.set(vf ? 1.6 : 1, vf ? 1.2 : 1, vf ? 0.7 : 1);
    this.water.u.uA.value = k; this.water.u.uT.value = time; this.water.u.uReveal.value = easeOut(t / 1.1) * 180; this.water.u.uAur.value = this.dome.u.uAur.value;
    this.mist.u.uA.value = k * sstep(0.4, 1.3, t) * (1 - sstep(T.hit, T.hit + 0.4, t) * 0.5); this.mist2.u.uA.value = k * sstep(1.6, 2.6, t);
    this.curtains.forEach((cu, i) => { cu.u.uA.value = k * (0.35 + 0.65 * sstep(1.4 + i * 0.1, 2.6, t)) * (1 + 1.4 * sstep(T.hit, T.hit + 0.25, t) * (1 - sstep(T.hit + 0.6, T.fade, t))); });
    this.water.beginGlints();

    // ---- Eye of Mimir
    const eye = this.eyeWorld(this.eye); const fa = sstep(T.eye, T.eye + 0.35, t) * (t < 2.5 ? 1 : 0.45) * k;
    this.flame.visible = fa > 0.01; this.flame.position.copy(eye).addScaledVector(UP, 0.06); this.flame.quaternion.copy(g.camera.quaternion);
    const fs = (0.28 + 0.9 * easeOut((t - T.eye) / 0.5)) * (t < 1.2 ? 1 : 0.55); this.flame.scale.setScalar(fs); this.flameMat.uniforms.uA.value = fa;
    this.odin.om.eyeMat.emissive.setHex(0x37f5a8).multiplyScalar(0.5 + 1.5 * fa);
    if (t > T.eye && t < 2.4 && Math.random() < 0.5) this.sparks.emit(eye, new V3(rnd(-0.4, 0.4), rnd(1, 2.4), rnd(-0.4, 0.4)), Math.random() < 0.5 ? PAL.aur : PAL.aur2, 0.07, rnd(0.6, 1.2), -0.2, 0.8);
    this.water.glint(eye, PAL.aur, 1.1 * fa);

    // ---- roots & threads
    this.binding.grow(sstep(T.roots, T.roots + 1.1, t) * 1.3 + 0.001); this.binding.clench(sstep(5.6, 6.9, t));
    this.binding.group.visible = t > T.roots - 0.05 && !(s.finished && t > T.hit + .15);
    this.threads.forEach((th, i) => { th.grow = clamp((t - T.threads - (i % 9) * 0.05) / 0.8, 0, 1) * (i >= 9 ? clamp((t - 1.5) * 2, 0, 1) : 1); th.update(time, cam, k); });

    // ---- ravens
    this.updateRavens(dtt, t, k, cam);
    // ---- Yggdrasil
    const rise = t < T.hit + 0.15 ? THREE.MathUtils.lerp(-5, 62, easeIO((t - T.tree) / 1.5)) : THREE.MathUtils.lerp(62, -8, easeIn((t - T.hit - 0.15) / 0.9));
    this.tree.group.visible = t > T.tree - 0.05 && rise > -4; this.tree.setRise(rise); this.tree.setGrow(easeOut((t - T.tree - 0.4) / 1.4)); this.tree.setAlpha(k);
    this.tree.leaves.visible = rise > 30;
    this.tree.orbs.forEach((o, i) => {
      const pull = t > T.hunt ? easeIn((t - T.apex) / (T.hit - T.apex)) : 0, appear = easeOut((t - T.tree - 1.0 - i * 0.05) / 0.5);
      o.mesh.position.copy(o.home).lerp(this.impactPt, pull); o.mesh.position.y += Math.sin(time * 1.4 + i) * 0.4 * (1 - pull); o.ring.position.copy(o.mesh.position); o.ring.rotation.set(time * 0.9 + i, time * 0.6, 0);
      const vis = t < T.hit && appear > 0.01; o.mesh.visible = o.ring.visible = vis; o.mesh.scale.setScalar(appear * (1 - pull * 0.6) * (1 + 0.15 * Math.sin(time * 6 + i))); o.ring.scale.setScalar(appear * (1 - pull * 0.5));
    });
    // ---- vision of the sacrifice + horse + runes + hunt
    this.updateHorse(dtt, t, k, cam);
    this.updateRunes(dtt, t, k);
    this.updateHunt(dtt, t);
    this.updateBlast(dtt, t, k, cam);
    this.sparks.update(dtt); this.blood.update(dtt); this.feathers.update(dtt);
    // camera shake amount for shot closures
    this.shake = (t > T.dive ? (t - T.dive) / (T.hit - T.dive) * 0.5 : 0) + (t > T.hit ? Math.max(0, 1.3 - (t - T.hit) * 1.6) : 0) + (t > T.carve0 && t < T.lock ? 0.05 : 0);
    // lights that sell the scene
    if (t > T.eye && t < 2.6 && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) g.fx.light(eye, PAL.aur, 9, 0.35, 8);
    if (t > T.horse && t < T.hit && Math.floor(t * 8) !== Math.floor((t - dt) * 8)) g.fx.light(this.horsePos.clone().setY(this.horsePos.y + 3), PAL.aur2, 12, 0.3, 14);
  }
  fade(t: number) { return 1 - easeIO((t - T.fade) / 0.5); }

  private atmos(k: number) {
    const L = this.lights; if (!L) return;
    const w = this.g.world as unknown as { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; captureLighting(): void };
    w.hemi.color.copy(L.hc).lerp(new THREE.Color(0x3a8aa8), k * 0.9); w.hemi.groundColor.copy(L.hg).lerp(new THREE.Color(0x050a14), k); w.hemi.intensity = THREE.MathUtils.lerp(L.hi, L.hi * 0.62, k);
    w.sun.color.copy(L.sc).lerp(new THREE.Color(0x7fb0ff), k); w.sun.intensity = THREE.MathUtils.lerp(L.si, L.si * 0.5, k);
    w.captureLighting();
    if (this.fogRef && L.fog) { this.fogRef.color.copy(L.fog.c).lerp(new THREE.Color(0x07121e), k); this.fogRef.near = THREE.MathUtils.lerp(L.fog.n, 24, k); this.fogRef.far = THREE.MathUtils.lerp(L.fog.f, 170, k); }
    if (this.bgRef && L.bg) this.bgRef.copy(L.bg).lerp(new THREE.Color(0x07121e), k);
  }

  private updateRavens(dt: number, t: number, k: number, cam: V3) {
    const O = this.O;
    this.ravens.forEach((r, i) => {
      const on = t >= T.ravens && t < T.hit - 0.02; r.root.visible = on; r.trail.mesh.visible = on && this.trails;
      if (!on) { if (t >= T.hit - 0.02 && !r.root.userData.gone) { r.root.userData.gone = 1; this.feathers.burst(r.root.position, 26, 12, 3.2, 1.3); this.sparks.burst(r.root.position, 18, 9, [i ? PAL.gold : PAL.aur2, 0xffffff], 0.12, 0.8); } return; }
      const sgn = i ? 1 : -1, tgt = tmpB.set(0, 0, 0);
      if (!r.root.userData.init) { // burst from Odin's shoulders
        r.root.userData.init = 1; const sh = this.odin.om.rig.j.chest.localToWorld(new V3(sgn * 0.5, 0.25, -0.1)); r.root.position.copy(sh); r.snapTrail(sh);
        r.vel.copy(this.F).multiplyScalar(-2).add(new V3(sgn * 7, 9, 0)).addScaledVector(this.Rt, sgn * 5); sfx.caw(1 + i * 0.25); this.feathers.burst(sh, 10, 5, 3, 1.1);
      }
      if (t < 1.25) { const u = (t - T.ravens) / 0.7, a = Math.atan2(this.startPos.z - O.z, this.startPos.x - O.x) + sgn * 0.6; tgt.set(O.x + Math.cos(a) * 7, 3 + easeOut(u) * 4.5, O.z + Math.sin(a) * 7).lerp(r.root.position.clone().add(new V3(0, 6, 0)), 1 - easeOut(u * 1.2)); }
      else if (t < 2.7) { const a = (t - 1.25) * 2.1 * sgn + i * 3.14, rr = 6.4 + Math.sin(t * 1.7 + i * 3) * 1.1; tgt.set(O.x + Math.cos(a + 0.5 * sgn) * rr, 5.2 + Math.sin(t * 2.1 + i * 2) * 1.4, O.z + Math.sin(a + 0.5 * sgn) * rr); }
      else if (t < T.dive) { const h = new V3(Math.sin(this.horseYaw), 0, Math.cos(this.horseYaw)), rd = new V3(-Math.cos(this.horseYaw), 0, Math.sin(this.horseYaw)); tgt.copy(this.horsePos).addScaledVector(h, 5.5 + Math.sin(t * 3 + i) * 1.3).addScaledVector(rd, sgn * -3.4).add(new V3(0, 5.2 + Math.sin(t * 2.3 + i * 2) * 1.1 + (t > T.climb ? 2 : 0), 0)); }
      else tgt.copy(this.impactPt).add(new V3(0, 0.6, 0)).addScaledVector(this.F, -2 + i * 0.6);
      r.step(dt, tgt, t < T.dive ? 18 : 60, t < T.dive ? 6.5 : 4, t > T.apex - 0.1 && t < T.dive ? 0.85 : 0);
      r.updateTrail(cam, k);
      if (dt > 0 && Math.random() < dt * 5 && t < T.dive) this.feathers.emit(r.root.position, r.vel.clone().multiplyScalar(0.05).add(new V3(rnd(-1, 1), -0.5, rnd(-1, 1))), 3.2, 1);
      this.water.glint(r.root.position.clone().add(new V3(0, 0.2, 0)), i ? PAL.gold : PAL.aur2, 0.6);
    });
  }

  private updateHorse(dt: number, t: number, k: number, cam: V3) {
    const sl = this.sleip, hr = this.horseRoot, c = this.s.c, gun = this.gungnir;
    const on = t >= T.horse && t < T.hit; hr.visible = on; this.root.userData.horse = on;
    // Odin's own spear is replaced by the authored Gungnir while mounted (restored on release)
    const om = this.odin.om; om.spear.group.visible = !on; gun.group.visible = on;
    if (!on) { if (t >= T.hit && !sl.root.userData.gone) { sl.root.userData.gone = 1; this.sparks.burst(this.horsePos.clone().setY(2.5), 60, 14, [PAL.aur, PAL.aur2, PAL.gold], 0.16, 1.1, 0, 0.6); this.feathers.burst(this.horsePos, 16, 10, 3, 1.2); } return; }
    if (!sl.root.userData.born) { sl.root.userData.born = 1; sfx.hoof(0.5); sfx.horn(98, 1.4); this.sparks.burst(this.horsePos.clone().setY(1.5), 50, 9, [PAL.aur, PAL.aur2, 0xffffff], 0.14, 1, 0, 1); this.water.ripple(this.horsePos.x, this.horsePos.z, 1.2, this.water.u.uT.value); this.s.g.fx.light(this.horsePos.clone().setY(3), PAL.aur, 16, 0.6, 16); }
    const born = easeOut((t - T.horse) / 0.35); sl.root.scale.setScalar(0.35 + 0.65 * born);
    const climbing = t > T.climb, hang = t >= T.apex && t < T.dive;
    const rate = hang ? 9 : climbing ? 17 : 17.5, amp = hang ? 0.45 : 1;
    sl.update(dt, rate, amp, p => {
      this.water.ripple(p.x, p.z, 0.55, this.water.u.uT.value); this.sparks.burst(p.clone().setY(0.25), 3, 3.5, [PAL.gold, PAL.aur2], 0.08, 0.5, 6, 1, 1.2);
      if (!climbing && t - this.gallopT > 0.16) { this.gallopT = t; sfx.hoof(0.2); }
    });
    // mane / tail shed aurora motes (the steed is half aurora)
    if (dt > 0 && Math.random() < 0.8) { const m = sl.mane[(Math.random() * 9) | 0].getWorldPosition(tmpA); this.sparks.emit(m, new V3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1)), Math.random() < 0.5 ? PAL.aur : PAL.aur2, 0.09, rnd(0.5, 1.1), -0.3, 1.2); }
    this.water.glint(sl.eyes[0].getWorldPosition(tmpA), PAL.aur2, 0.9);
    // Gungnir in the right hand: points at the carving target, raised at the apex, forward in the dive
    const hand = this.odin.om.rig.j.armR.getWorldPosition(new V3()); hand.y -= 0.9; const aim = tmpB.set(0, 0, 0);
    const carving = t >= T.carve0 && t < T.lock;
    if (carving) {
      const i = clamp(Math.floor((t - T.carve0) / T.step), 0, 17), r = this.runes[i], u = clamp((t - T.carve0 - i * T.step) / (T.step * 0.9), 0, 1);
      r.group.updateMatrixWorld(true); r.group.localToWorld(r.tipLocal(u, aim));
    } else if (t < T.carve0) aim.copy(this.O).add(new V3(0, 4.6, 0)); else if (t < T.apex) aim.copy(this.horsePos).add(new V3(0, 14, 0)).addScaledVector(this.F, 0.01); else aim.copy(this.impactPt);
    const grip = c.root.localToWorld(new V3(-0.7, 1.55, 0.35)); gun.group.position.copy(grip); void hand;
    gun.group.lookAt(aim); if (!carving && t >= T.climb && t < T.dive) gun.group.rotateX(-0.6);
    this.water.glint(gun.tip.getWorldPosition(tmpA), PAL.aur2, 1.2);
    if (carving && dt > 0) { const tip = gun.tip.getWorldPosition(new V3()); for (let n = 0; n < 3; n++) this.sparks.emit(tip, new V3(rnd(-3, 3), rnd(-1, 4), rnd(-3, 3)), n ? PAL.gold : 0xffffff, 0.1, rnd(0.3, 0.7), 9, 1.2); }
    this.root.userData.cam = cam; void k;
  }

  private updateRunes(dt: number, t: number, k: number) {
    const O = this.O, time = this.water.u.uT.value as number;
    const lock = sstep(T.lock - 0.1, T.lock + 0.35, t), shatter = t >= T.hit;
    this.runes.forEach((r, i) => {
      const ti = T.carve0 + i * T.step, u = clamp((t - ti) / (T.step * 0.9), 0, 1);
      if (shatter) {
        if (!r.shattered) { r.shattered = true; const out = r.group.position.clone().sub(O).setY(0).normalize(); r.vel.copy(out).multiplyScalar(rnd(14, 24)).add(new V3(0, rnd(5, 12), 0)); r.spin.set(rnd(-5, 5), rnd(-5, 5), rnd(-8, 8)); this.sparks.burst(r.group.position, 12, 8, [PAL.gold, PAL.blood, PAL.ember], 0.12, 0.8, 7, 1.2); }
        if (dt > 0) { r.vel.y -= 18 * dt; r.group.position.addScaledVector(r.vel, dt); r.group.rotation.x += r.spin.x * dt; r.group.rotation.y += r.spin.y * dt; r.group.rotation.z += r.spin.z * dt; }
        const sc = r.baseScale * Math.max(0, 1 - (t - T.hit) / 0.9); r.group.scale.setScalar(sc); r.group.visible = sc > 0.02; return;
      }
      if (t < ti) { r.group.visible = false; return; }
      if (!r.group.visible) { // appears on the ring where Odin passes
        const th = this.theta0 + OMEGA * (ti - T.horse) * 1.0 + 0.0;
        r.group.visible = true; r.group.position.set(O.x + Math.cos(th) * RING_R, 4.6 + Math.sin(i * 1.7) * 0.45, O.z + Math.sin(th) * RING_R); r.group.lookAt(O.x, r.group.position.y, O.z);
        this.carved = i; sfx.carve(300 + i * 22); this.water.ripple(r.group.position.x, r.group.position.z, 0.5, time);
        r.group.userData.th = th;
      }
      r.setCarve(u); r.core.uniforms.uGlow.value = Math.max(0, 1 - (t - ti) * 2) * 0.5 + lock * (0.5 + 0.5 * Math.sin(time * 9 + i));
      // the ring turns slowly and contracts as the sentence is passed
      const th = (r.group.userData.th as number) + (t - ti) * 0.28 * (t > T.lock ? 0 : 1), rr = THREE.MathUtils.lerp(RING_R, RING_R * 0.78, lock) + Math.sin(time * 1.5 + i) * 0.1;
      r.group.position.x = O.x + Math.cos(th) * rr; r.group.position.z = O.z + Math.sin(th) * rr; r.group.position.y = 4.6 + Math.sin(i * 1.7) * 0.45 + Math.sin(time * 1.3 + i) * 0.18 + lock * 0.6;
      r.group.lookAt(O.x, r.group.position.y, O.z); r.group.scale.setScalar(r.baseScale * (0.7 + 0.3 * easeOut((t - ti) / 0.25)) * k);
      // the grooves bleed
      if (dt > 0 && Math.random() < dt * (u < 1 ? 14 : 2.2)) { const lp = r.tipLocal(Math.random(), tmpA); const w = r.group.localToWorld(lp.multiplyScalar(1)); this.blood.emit(w, new V3(rnd(-0.2, 0.2), -0.3, rnd(-0.2, 0.2)), PAL.blood, 0.085, rnd(1.0, 1.7), 9, 0.15); }
      if (u < 1 && dt > 0) this.water.glint(r.group.position, PAL.gold, 0.7);
    });
  }

  private updateHunt(dt: number, t: number) {
    const h = this.hunt, O = this.O;
    if (!h.w.length && t >= T.hunt - 0.05) { // call the Einherjar down from the nine boughs
      for (let i = 0; i < h.n; i++) {
        const tip = this.tree.tips[i % 9].clone().applyMatrix4(this.tree.group.matrixWorld).add(new V3(rnd(-3, 3), rnd(-2, 3), rnd(-3, 3)));
        const a = Math.random() * Math.PI * 2, rr = rnd(3.5, 9.5), to = new V3(O.x + Math.cos(a) * rr, 0.25, O.z + Math.sin(a) * rr);
        const aim = Math.random() < 0.35 ? this.O.clone().add(new V3(rnd(-0.6, 0.6), rnd(0.2, 2.2), rnd(-0.6, 0.6))) : to.clone().multiplyScalar(0.5).add(O.clone().multiplyScalar(0.5)).setY(0.05);
        h.launch(i, tip, to, aim, T.hunt + i * 0.02 + rnd(0, 0.1), rnd(0.62, 0.86));
      }
      h.center.copy(O); sfx.horn(110, 1.9); sfx.choir(98, 2.6);
      h.onThrow = p => { if (Math.random() < 0.3) sfx.whoosh(0.2, 2800, 0.12); void p; };
      h.onLand = p => { this.water.ripple(p.x, p.z, 0.8, this.water.u.uT.value); this.sparks.burst(p.clone().setY(0.3), 6, 5, [PAL.gold, 0xffffff, PAL.aur], 0.1, 0.6, 8, 1, 1.6); if (Math.random() < 0.25) { this.s.g.shake(0.15); sfx.hit(0.5); } };
    }
    h.collapse = t > T.apex ? clamp((t - T.apex) / (T.hit - T.apex), 0, 1) : 0; h.fade = this.fade(t) * (t > T.hit ? 0 : 1);
    h.update(t, dt);
    // streaks of aurora left by the divers
    if (dt > 0 && t > T.hunt && t < T.dive) for (const w of h.w) { if (w && t > w.t0 && t < w.t0 + w.dur && Math.random() < 0.35) this.sparks.emit(w.pos, new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), Math.random() < 0.6 ? PAL.aur : PAL.aur2, 0.1, 0.6, 0, 1); }
  }

  private updateBlast(dt: number, t: number, k: number, cam: V3) {
    const I = this.impactPt, u = t - T.hit, time = this.water.u.uT.value as number;
    if (!this.hit && t >= T.hit) {
      this.hit = true; this.shardsOn = true;
      this.threads.forEach(th => { th.snapT = time; });
      for (const th of this.threads) this.sparks.burst(th.pts[Math.floor(th.n / 2)].clone(), 6, 9, [PAL.gold, PAL.aur], 0.12, 0.7, 5, 1);
      for (const o of this.tree.orbs) this.sparks.burst(o.mesh.position, 14, 14, [o.col, 0xffffff], 0.18, 1.1, 0, 0.7);
      // reality shards: dark glass with gold edges, flung out from the epicentre
      this.shardData.forEach((d, i) => { const a = Math.random() * 6.283, sp = rnd(8, 30); d.p.copy(I).add(new V3(rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1))); d.v.set(Math.cos(a) * sp, rnd(6, 24), Math.sin(a) * sp); d.w.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); d.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); d.s = rnd(0.25, 1.1) * (i % 9 === 0 ? 2.4 : 1); d.on = true; });
      this.feathers.burst(I, 120, 26, 4.2, 1.5); this.sparks.burst(I, 140, 30, [PAL.aur, PAL.aur2, PAL.gold, PAL.blood, 0xffffff], 0.2, 1.4, 4, 0.8, 0.5);
      for (let n = 0; n < 4; n++) this.water.ripple(I.x, I.z, 2.2 - n * 0.3, time + n * 0.12);
      this.shell.mesh.visible = this.shell2.mesh.visible = true; this.shell.mesh.position.copy(I); this.shell2.mesh.position.copy(I);
    }
    const sh = (m: typeof this.shell, delay: number, R: number, dur: number) => { const x = clamp((u - delay) / dur, 0, 1); m.mesh.visible = this.hit && x > 0 && x < 1; m.mesh.scale.setScalar(Math.max(0.01, R * easeOut(x))); m.u.uA.value = (1 - x) * 0.95 * k; m.u.uK.value = x; };
    sh(this.shell, 0, 36, 0.95); sh(this.shell2, 0.12, 18, 0.7);
    // pre-impact: the nine worlds fall inward — darkening pinch around the spear point
    if (t > T.apex && t < T.hit && dt > 0 && Math.random() < 0.6) { const a = Math.random() * 6.283, r = rnd(5, 16); this.sparks.emit(new V3(I.x + Math.cos(a) * r, rnd(0.5, 10), I.z + Math.sin(a) * r), new V3(-Math.cos(a) * 14, rnd(-1, 2), -Math.sin(a) * 14), Math.random() < 0.5 ? PAL.violet : PAL.aur2, 0.12, 0.5, 0, 0.2); }
    // shards
    if (this.shardsOn && dt > 0) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3();
      this.shardData.forEach((d, i) => {
        if (!d.on) return; d.v.y -= 22 * dt; d.p.addScaledVector(d.v, dt); d.r.addScaledVector(d.w, dt);
        if (d.p.y < 0.2) { d.p.y = 0.2; if (d.v.y < -4) { d.v.y *= -0.28; d.v.x *= 0.5; d.v.z *= 0.5; this.water.ripple(d.p.x, d.p.z, 0.35, time); } else { d.v.set(0, 0, 0); d.w.multiplyScalar(0.3); } }
        const life = clamp(1 - (u - 1.6) / 0.7, 0, 1) * k; e.set(d.r.x, d.r.y, d.r.z); q.setFromEuler(e); sc.set(d.s * 0.7, d.s * 1.4, d.s * 0.3).multiplyScalar(life);
        this.shards.setMatrixAt(i, m.compose(d.p, q, sc));
      });
      this.shards.instanceMatrix.needsUpdate = true;
    }
    void cam;
  }

  cleanup() {
    const g = this.g, L = this.lights;
    if (L) {
      const w = g.world as unknown as { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; captureLighting(): void };
      w.hemi.color.copy(L.hc); w.hemi.groundColor.copy(L.hg); w.hemi.intensity = L.hi; w.sun.color.copy(L.sc); w.sun.intensity = L.si; w.captureLighting();
      if (this.fogRef && L.fog) { this.fogRef.color.copy(L.fog.c); this.fogRef.near = L.fog.n; this.fogRef.far = L.fog.f; }
      if (this.bgRef && L.bg) this.bgRef.copy(L.bg);
    }
    const s = this.s, c = s.c, v = s.v;
    this.odin.om.spear.group.visible = this.spearVisible;
    this.odin.om.eyeMat.emissive.copy(this.eyeInk);
    this.odin.ravens.forEach((r, i) => { r.m.group.visible = this.ravenVisibility[i]; });
    c.root.rotation.set(0, c.yaw, 0, this.rotationOrder);
    if (!s.finished && v.pos.y > 0.05) { v.pos.y = 0; v.grounded = true; }
    if (!s.finished) { v.root.rotation.set(0, v.yaw, 0); }
  }
}

// ---------------------------------------------------------------------------------------------
// director: cameras + one-shot beats (damage, sound, hit-stop, finisher); Stage.block drives the actors; Stage.paint only presents them
// ---------------------------------------------------------------------------------------------
export function odinUltimate(s: ArtScene) {
  let st = s.vars.odinStage as Stage | undefined;
  if (!st) {
    st = new Stage(s); s.vars.odinStage = st;
  }
  st.block();
  const S = st, c = s.c, O = S.O, F = S.F, Rt = S.Rt;
  const jit = (k = 1) => new V3(Math.sin(s.t * 71) + Math.sin(s.t * 33) * 0.6, Math.sin(s.t * 59 + 1) + Math.sin(s.t * 27) * 0.5, Math.sin(s.t * 47 + 2)).multiplyScalar(S.shake * 0.28 * k);
  const eye = () => S.eyeWorld(new V3());
  const fwdO = () => new V3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
  const view = (pos: () => V3, look: () => V3, fov: number, blend: number) => s.cam({ pos: () => pos().add(jit()), look, fov, blend });

  // ── ACT I · Giếng Mimir & Đôi Quạ Tâm Thức ───────────────────────────────────────────
  s.at(0, () => {
    s.pose(c, OP.idle, true); s.pose(s.v, P.hurt);
    s.grade(0x1f6a86, 0.5); s.g.post.bloomBoost = Math.max(s.g.post.bloomBoost, 0.12); s.g.post.barsTarget = 1;
    sfx.voidHum(2.6); sfx.heart(); sfx.drum(3, 0.26, 70);
    let t0 = s.t; view(() => { const k = easeOut((s.t - t0) / 0.9), f = fwdO(); return eye().addScaledVector(f, 1.25 - 0.5 * k).addScaledVector(Rt, 0.1).addScaledVector(UP, 0.05); }, () => eye(), 26, 0);
    void t0;
  });
  s.at(T.eye, () => { sfx.riser(0.5, 90, 900, 'triangle', 0.1); sfx.bell(330, 2); s.g.post.punch(0.4, 0.04); s.flash(0.25); });
  s.at(T.ravens, () => {
    sfx.caw(1); sfx.caw(1.3); sfx.whoosh(0.5, 2200, 0.3); s.g.post.punch(0.2, 0);
    view(() => c.pos.clone().addScaledVector(fwdO(), -3.7).addScaledVector(UP, 2.9 + (s.t - T.ravens) * 0.7).addScaledVector(Rt, -1.5), () => c.pos.clone().addScaledVector(fwdO(), 2.5).setY(c.pos.y + 3.3), 50, 0.14);
  });
  s.at(T.roots - 0.1, () => { sfx.rumble(1.4, 0.35); });
  s.at(T.roots, () => { s.g.shake(0.35); s.hit(0.04, { sfx: 'heavy', power: 0.5 }); sfx.crack(); S.vis && S.water.ripple(O.x, O.z, 1.4, S.water.u.uT.value); });
  s.at(1.22, () => {
    view(() => { const a = 2.2 + (s.t - 1.22) * 0.3; return new V3(O.x + Math.sin(a) * 15, 8.2 + (s.t - 1.22) * 1.5, O.z + Math.cos(a) * 15); }, () => O.clone().setY(2.6 + S.hoist * 0.6), 50, 0.4);
    sfx.shimmer(1.3, 1500); sfx.motif([0, 7, 3, 10, 7], 196, 'triangle', 0.14, 0.08);
  });
  s.at(T.threads + 0.5, () => { s.hit(0.04, { sfx: 'light', power: 0.4 }); sfx.bell(554, 1.4); });

  // ── ACT II · Huyền Tích Treo Mình & Sleipnir ─────────────────────────────────────────
  s.at(T.tree, () => { sfx.rumble(2.2, 0.45); sfx.gong(73); s.g.shake(0.4); });
  s.at(2.3, () => {
    view(() => new V3(O.x - F.x * 10.5 + Rt.x * 2.2, 0.55, O.z - F.z * 10.5 + Rt.z * 2.2), () => O.clone().addScaledVector(F, 14).setY(14 + (s.t - 2.3) * 3.5), 64, 0.55);
  });
  s.at(T.horse, () => { s.hit(0.02, { sfx: 'light', power: 0.3 }); });
  s.at(T.vision - 0.05, () => {
    // Hávamál: "Veit ek at ek hekk vindga meiði á nætr allar níu" — the nine nights, flashed across the sky; Odin hangs, spear in his side
    sfx.choir(82, 1.4); sfx.heart(); sfx.rend(0.4);
    S.s.vfx.replica(c, PAL.gold, 1.0, { opacity: 0.55, upd: (r, a) => { r.position.copy(O).addScaledVector(F, 9.5).setY(8.4 + Math.sin(a * 20) * 0.1); r.rotation.set(0.08, Math.atan2(-F.x, -F.z) + 0.3, 0.12); r.scale.setScalar(1.15); } });
    s.flash(0.18);
  });
  s.every(T.vision, T.vision + 0.9, 0.1, i => { sfx.bell(220 + i * 40, 0.6); });
  s.at(T.carve0 - 0.12, () => {
    sfx.riser(0.5, 140, 700, 'sawtooth', 0.1);
    view(() => { const hp = S.horsePos, h = new V3(Math.sin(S.horseYaw), 0, Math.cos(S.horseYaw)); return hp.clone().addScaledVector(h, -6.2).addScaledVector(h.clone().cross(UP), -3.2).setY(hp.y + 5.2); }, () => { const tip = S.gungnir?.tip; return tip ? tip.getWorldPosition(new V3()).add(new V3(0, 0.2, 0)) : O.clone().setY(4.6); }, 46, 0.2);
  });
  s.every(T.carve0, T.lock - .05, T.step * 3, () => sfx.gallop(2));
  // The six rune contacts used to run inside an FX object's update in the donor.
  for (let i = 1; i < 18; i += 3) s.at(T.carve0 + i * T.step, () => s.hit(.035, { sfx: 'heavy', power: .45 }));
  s.at(3.95, () => { view(() => { const a = (s.t - 3.95) * -0.55 + 1.0; return new V3(O.x + Math.sin(a) * 24, 14, O.z + Math.cos(a) * 24); }, () => O.clone().setY(4.2), 55, 0.5); });
  s.at(4.75, () => { view(() => { const a = (s.t - 4.75) * 0.5; return new V3(O.x + Math.sin(a) * 3.2, 0.45, O.z + Math.cos(a) * 3.2); }, () => O.clone().setY(8 + (s.t - 4.75) * 6), 68, 0.45); });
  s.every(3.4, 5.6, 0.45, i => { s.hit(0.03, { sfx: 'light', power: 0.3 }); void i; });

  // ── ACT III · Cửu Giới Sụp Đổ · The Wild Hunt ────────────────────────────────────────
  s.at(T.lock, () => {
    s.flash(0.4); sfx.gong(110); sfx.crack(); s.g.post.punch(0.5, 0.05); s.g.shake(0.5);
    s.grade(0x6a3a14, 0.28);
    view(() => new V3(O.x + Rt.x * 4.5, 0.5, O.z + Rt.z * 4.5), () => S.vis ? S.tree.group.position.clone().setY(30 + (s.t - T.lock) * 3) : O.clone().setY(30), 74, 0.12);
  });
  s.at(T.hunt, () => { s.g.shake(0.4); s.grade(0x1f6a86, 0.5); });
  s.every(T.hunt, T.dive, 0.16, i => { if (i % 2 === 0) sfx.whoosh(0.3, 2600, 0.14); });
  s.at(T.climb + 0.1, () => {
    sfx.riser(0.85, 120, 1800, 'sawtooth', 0.15); sfx.hoof(0.5);
    view(() => O.clone().addScaledVector(F, 6).addScaledVector(Rt, 5).setY(0.9), () => S.horsePos.clone().add(new V3(0, 1.5, 0)), 60, 0.2);
  });
  s.at(T.apex, () => {
    s.slow(0.5, 0.2); sfx.horn(147, 0.9); sfx.choir(147, 1.4);
    view(() => S.horsePos.clone().add(new V3(0, -4, 0)).addScaledVector(F, 11).addScaledVector(Rt, 3), () => S.horsePos.clone().add(new V3(0, 1.2, 0)), 52, 0.1);
  });
  s.at(T.dive, () => {
    s.slow(1, 0.01); sfx.whoosh(0.5, 4200, 0.4); sfx.riser(0.34, 200, 3000, 'sawtooth', 0.18); s.g.post.punch(0.6, 0.08);
    const t0 = s.t;
    view(() => { const h = new V3(Math.sin(S.horseYaw), 0, Math.cos(S.horseYaw)); const k = clamp((s.t - t0) / (T.hit - T.dive), 0, 1); return S.horsePos.clone().addScaledVector(F, -2).addScaledVector(h, -6.5 - k * 3).add(new V3(0, 2.4 + k * 3, 0)).addScaledVector(Rt, 1.6 * (1 - k)); }, () => S.impactPt.clone().lerp(S.horsePos, 0.12), 52 + 0, 0.05);
  });
  s.every(T.dive, T.hit, 0.05, () => { s.g.shake(0.22); });
  s.at(T.hit - 0.04, () => { s.vfx.particles({ at: S.impactPt.clone(), n: 160, spread: 'implode', radius: 9, life: 0.34, colors: [PAL.aur, 0xffffff], size: 0.16 }); });
  s.at(T.hit, () => {
    // the spear meets the foe: ink-frame, hit-stop, everything collapses into the point of the lance
    s.stop(0.13); s.g.post.impactFrame(0.1, PAL.aur); s.flash(0.85); s.shake(1);
    s.g.post.shockAt(S.impactPt, 1.8, 1.1, 0.8); s.g.post.punch(1, 0.12);
    for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283; s.g.post.cutLine(S.impactPt.clone(), S.impactPt.clone().add(new V3(Math.cos(a) * 22, rnd(-4, 20), Math.sin(a) * 22)), 0.5, 0.04); }
    sfx.rend(1.4); sfx.boom(1.7); sfx.gong(55); sfx.crack(); sfx.horn(73, 1.6); sfx.choir(55, 2.4);
    s.vfx.shock(S.impactPt.clone().setY(0.2), 30, PAL.aur, 0.9, { ground: true }); s.vfx.shock(S.impactPt.clone(), 14, PAL.gold, 0.5);
    s.vfx.crater(O, 7, 0x0a2a2a);
    s.g.fx.light(S.impactPt.clone().setY(3), PAL.aur, 40, 0.9, 40);
    s.slow(.55, .52);
    s.finish({ kb: 11, up: 9, dir: F, koEchoUntil: T.hit + .42 });
    view(() => new V3(O.x - F.x * 13 + Rt.x * 8, 1.6 + (s.t - T.hit) * 1.3, O.z - F.z * 13 + Rt.z * 8), () => O.clone().setY(3.8 + (s.t - T.hit) * 1.2), 58, 0.06);

  });
  s.at(T.hit + 0.9, () => { view(() => new V3(O.x - F.x * 17 - Rt.x * 10, 9 + (s.t - T.hit - 0.9) * 2.4, O.z - F.z * 17 - Rt.z * 10), () => O.clone().setY(2.5), 50, 0.6); sfx.shimmer(1.5, 1100); });
  s.at(T.hit + 0.35, () => { sfx.rumble(1.8, 0.4); });
  void easeIn; void C; void sstep;
}

