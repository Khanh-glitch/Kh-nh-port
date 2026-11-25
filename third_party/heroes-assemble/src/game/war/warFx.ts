import * as THREE from 'three';
import { Pool, P_EMBER, P_STREAK, rnd, hdr, type FX } from '../fx';
import { toonGrad } from '../rig';
import { removeWarObject } from './voxel';

/** Persistent / large-scale battlefield effects layered on top of the core FX system. */
interface Fire { pos: THREE.Vector3; size: number; until: number; smoke: boolean; acc: number }
interface Chunk { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; life: number; rest: number; active: boolean; hot: number }
export interface Tele { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; t: number; dur: number; done: boolean }
interface Tracer { mesh: THREE.Mesh; from: THREE.Vector3; dir: THREE.Vector3; len: number; t: number; life: number; active: boolean }
interface Beam { mesh: THREE.Mesh; core: THREE.Mesh; t: number; life: number; w: number; upd?: (b: Beam, k: number) => void }

const TELE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const TELE_FS = `varying vec2 vUv; uniform float uP; uniform float uTime; uniform vec3 uCol; uniform float uLine;
void main(){
  vec2 q = vUv*2.-1.;
  float d = uLine > 0.5 ? abs(q.x) : length(q);
  float along = uLine > 0.5 ? (vUv.y) : d;
  if (uLine < 0.5 && d > 1.) discard;
  float edge = uLine > 0.5 ? step(0.86, d) : step(0.9, d);
  float fill = uLine > 0.5 ? step(along, uP) : step(d, uP);
  float stripes = step(0.5, fract((q.x+q.y)*4. - uTime*3.));
  float a = edge*0.95 + fill*(0.35+0.15*stripes) + 0.12;
  float blink = 0.75 + 0.25*sin(uTime*30.);
  gl_FragColor = vec4(uCol*(1.4+fill*0.8)*blink, a*0.85);
}`;

const LAVA_FS = `varying vec2 vUv; uniform float uTime; uniform float uA;
void main(){
  float x = abs(vUv.x*2.-1.);
  float n = fract(sin(floor(vUv.y*40.)*12.9898)*43758.5);
  float w = 0.55 + 0.35*n;
  if (x > w) discard;
  float core = 1.-smoothstep(0., w, x);
  float pulse = 0.7+0.3*sin(uTime*3.+vUv.y*30.);
  vec3 c = mix(vec3(0.9,0.15,0.02), vec3(1.6,0.9,0.3), core*pulse);
  c = floor(c*8.)/8.;
  gl_FragColor = vec4(c*1.8, uA);
}`;

export class WarFX {
  fx: FX;
  smoke: Pool; fire: Pool;
  fires: Fire[] = [];
  chunks: Chunk[] = [];
  chunkMesh: THREE.InstancedMesh;
  teles: Tele[] = [];
  tracers: Tracer[] = [];
  beams: Beam[] = [];
  scorches: THREE.Mesh[] = []; scorchI = 0;
  ash: THREE.InstancedMesh; ashData: { p: THREE.Vector3; v: THREE.Vector3; r: number; hot: boolean }[] = [];
  private fissures = new THREE.Group();
  private lavaMats: THREE.ShaderMaterial[] = [];
  private initialFires: Fire[] = [];
  group = new THREE.Group();
  time = 0;
  cam = new THREE.Vector3();
  quality = 1;
  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _c = new THREE.Color(); private _v = new THREE.Vector3();
  private tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 1);
  private teleGeo = new THREE.PlaneGeometry(2, 2);

  constructor(scene: THREE.Scene, fx: FX) {
    this.fx = fx;
    scene.add(this.group);
    this.group.add(this.fissures);
    this.smoke = new Pool(this.group, 1600, false);
    this.fire = new Pool(this.group, 1600, true);
    // physics debris
    const cg = new THREE.BoxGeometry(1, 1, 1);
    this.chunkMesh = new THREE.InstancedMesh(cg, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonGrad() }), 700);
    this.chunkMesh.frustumCulled = false; this.chunkMesh.castShadow = true;
    this.chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 700; i++) {
      this.chunkMesh.setMatrixAt(i, zero); this.chunkMesh.setColorAt(i, this._c.set(0x777777));
      this.chunks.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), life: 0, rest: 0, active: false, hot: 0 });
    }
    this.group.add(this.chunkMesh);
    // scorch decal pool
    const sg = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 70; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x0e0a0c, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.021 + i * 0.0004; m.visible = false; m.renderOrder = 1;
      this.group.add(m); this.scorches.push(m);
    }
    // tracers
    for (let i = 0; i < 90; i++) {
      const mesh = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color: hdr(0xffd27a, 2.6), toneMapped: false }));
      mesh.visible = false; this.group.add(mesh);
      this.tracers.push({ mesh, from: new THREE.Vector3(), dir: new THREE.Vector3(), len: 0, t: 0, life: 0, active: false });
    }
    // drifting ash & embers
    const N = 520;
    this.ash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
    this.ash.frustumCulled = false;
    for (let i = 0; i < N; i++) {
      const hot = i % 4 === 0;
      this.ashData.push({ p: new THREE.Vector3(rnd(-40, 40), rnd(0, 18), rnd(-40, 40)), v: new THREE.Vector3(rnd(0.3, 1.2), hot ? rnd(0.4, 1.4) : rnd(-0.9, -0.3), rnd(-0.4, 0.4)), r: Math.random() * 6, hot });
      this.ash.setColorAt(i, this._c.set(hot ? 0xff7a2a : 0x8a8288).multiplyScalar(hot ? 2.4 : 0.8));
    }
    this.group.add(this.ash);
  }

  rememberInitialFires() { this.initialFires = this.fires.map(f => ({ ...f })); }

  clearCombat() {
    for (const t of this.teles) { t.mesh.removeFromParent(); t.mat.dispose(); }
    this.teles.length = 0;
    for (const beam of this.beams) this.removeBeam(beam);
    this.beams.length = 0;
    for (const t of this.tracers) { t.active = false; t.mesh.visible = false; }
  }

  private removeBeam(b: Beam) {
    // Both beam meshes use the same cylinder geometry.
    b.core.removeFromParent(); (b.core.material as THREE.Material).dispose();
    removeWarObject(b.mesh);
  }

  reset() {
    this.clearCombat();
    this.smoke.clear(); this.fire.clear();
    this.fires = this.initialFires.map(f => ({ ...f }));
    this.time = 0;
    for (const c of this.chunks) c.active = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.chunks.length; i++) this.chunkMesh.setMatrixAt(i, zero);
    this.chunkMesh.instanceMatrix.needsUpdate = true;
    for (const s of this.scorches) s.visible = false;
    removeWarObject(this.fissures);
    this.fissures.clear(); this.group.add(this.fissures);
    this.lavaMats.length = 0;
  }

  dispose() {
    this.clearCombat();
    this.teleGeo.dispose();
    removeWarObject(this.group);
  }

  // ------------------------------------------------------------------ fire & smoke
  addFire(pos: THREE.Vector3, size = 1, dur = Infinity, smoke = true) { this.fires.push({ pos: pos.clone(), size, until: this.time + dur, smoke, acc: Math.random() }); }
  smokePuff(pos: THREE.Vector3, n: number, size = 1, col = 0x2a2428, up = 2.2) {
    for (let i = 0; i < n; i++) this.smoke.spawn(pos.x + rnd(-0.6, 0.6) * size, pos.y + rnd(0, 0.6) * size, pos.z + rnd(-0.6, 0.6) * size, rnd(-0.7, 0.7) * size, up * rnd(0.6, 1.3), rnd(-0.7, 0.7) * size, rnd(1.6, 3.2), rnd(0.5, 1.1) * size, col, -0.25, 0.6);
  }
  flame(pos: THREE.Vector3, n: number, size = 1) {
    for (let i = 0; i < n; i++) this.fire.spawn(pos.x + rnd(-0.5, 0.5) * size, pos.y + rnd(0, 0.3), pos.z + rnd(-0.5, 0.5) * size, rnd(-0.3, 0.3), rnd(1.5, 3.4) * Math.sqrt(size), rnd(-0.3, 0.3), rnd(0.35, 0.8), rnd(0.18, 0.4) * size, Math.random() < 0.3 ? 0xffd04a : 0xff5a1a, -1.2, 1.2, { kind: P_EMBER, hdr: 2.2, heat: 0.9 });
  }

  // ------------------------------------------------------------------ explosions
  explosion(pos: THREE.Vector3, size = 1, col = 0xff7a2a, opts: { scorch?: boolean; debris?: boolean; fire?: number } = {}) {
    const fx = this.fx;
    const p = pos.clone(); if (p.y < 0.2) p.y = 0.2;
    fx.sphereBurst(p, 2.6 * size, col, 0.34, 2.4);
    fx.sphereBurst(p, 1.6 * size, 0xffe6a0, 0.2, 3);
    fx.ring(p, 4 * size, 0xffd8a0, 0.5);
    fx.ring(p, 2.4 * size, col, 0.35, 0.1, true);
    fx.light(p.clone().setY(p.y + 1), col, 30 * size, 0.35, 14 * size);
    fx.sparks(p, Math.round(18 * size), 0xffc070, 12 * size);
    for (let i = 0; i < 26 * size; i++) {
      const a = Math.random() * 6.283, s = rnd(1, 6) * size;
      this.fire.spawn(p.x, p.y + rnd(0, 0.8), p.z, Math.cos(a) * s, rnd(2, 8) * Math.sqrt(size), Math.sin(a) * s, rnd(0.3, 0.75), rnd(0.25, 0.6) * size, Math.random() < 0.4 ? 0xffe070 : col, -1, 2.2, { kind: P_EMBER, hdr: 2.6, heat: 1 });
    }
    this.smokePuff(p, Math.round(10 * size), size * 1.2, 0x2a2224, 2.6);
    if (opts.debris !== false) fx.debris(p, Math.round(10 * size), 0x5a4a40);
    if (opts.scorch !== false) this.scorch(p, 2.4 * size);
    if (opts.fire) this.addFire(p.clone().setY(0.1), size * 0.8, opts.fire, true);
    if (size >= 1.6 && fx.post) fx.post.shockAt(p, 0.6 + size * 0.15, 1.1 + size * 0.2, 0.5);
  }
  scorch(pos: THREE.Vector3, size: number) {
    const m = this.scorches[this.scorchI]; this.scorchI = (this.scorchI + 1) % this.scorches.length;
    m.visible = true; m.position.x = pos.x; m.position.z = pos.z; m.scale.setScalar(size); m.rotation.z = Math.random() * 6;
    (m.material as THREE.MeshBasicMaterial).opacity = 0.72;
  }

  // ------------------------------------------------------------------ debris physics
  chunk(p: THREE.Vector3, v: THREE.Vector3, s: THREE.Vector3, col: number, life = 6, hot = 0) {
    let c = this.chunks.find((x) => !x.active);
    if (!c) { c = this.chunks[Math.floor(Math.random() * this.chunks.length)]; }
    const i = this.chunks.indexOf(c);
    c.active = true; c.p.copy(p); c.v.copy(v); c.s.copy(s); c.life = life; c.rest = 0; c.hot = hot;
    c.r.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    c.w.set(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8));
    this.chunkMesh.setColorAt(i, this._c.set(col));
    if (this.chunkMesh.instanceColor) this.chunkMesh.instanceColor.needsUpdate = true;
  }
  /** spray voxel chunks out of a volume */
  shatter(center: THREE.Vector3, ext: THREE.Vector3, cols: number[], n: number, power = 7, up = 6) {
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(center.x + rnd(-0.5, 0.5) * ext.x, center.y + rnd(-0.5, 0.5) * ext.y, center.z + rnd(-0.5, 0.5) * ext.z);
      const d = p.clone().sub(center).setY(0); if (d.lengthSq() < 0.01) d.set(rnd(-1, 1), 0, rnd(-1, 1)); d.normalize();
      const sz = rnd(0.25, 0.75) * Math.min(1.6, 0.6 + ext.length() * 0.08);
      this.chunk(p, d.multiplyScalar(rnd(0.3, 1) * power).setY(rnd(0.4, 1) * up), new THREE.Vector3(sz, sz * rnd(0.5, 1.2), sz * rnd(0.6, 1.2)), cols[i % cols.length], rnd(4, 8));
    }
  }

  // ------------------------------------------------------------------ telegraphs
  telegraph(pos: THREE.Vector3, r: number, dur: number, col = 0xff3a2a): Tele {
    const mat = new THREE.ShaderMaterial({ vertexShader: TELE_VS, fragmentShader: TELE_FS, uniforms: { uP: { value: 0 }, uTime: { value: 0 }, uCol: { value: new THREE.Color(col) }, uLine: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(this.teleGeo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(pos.x, 0.06, pos.z); mesh.scale.setScalar(r); mesh.renderOrder = 3;
    this.group.add(mesh);
    const t: Tele = { mesh, mat, t: 0, dur, done: false };
    this.teles.push(t);
    return t;
  }
  lineTele(from: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, dur: number, col = 0xff3a2a): Tele {
    const t = this.telegraph(from, 1, dur, col);
    t.mat.uniforms.uLine.value = 1;
    t.mesh.scale.set(w / 2, len / 2, 1);
    t.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(dir.x, dir.z) + Math.PI);
    t.mesh.position.set(from.x + dir.x * len / 2, 0.06, from.z + dir.z * len / 2);
    return t;
  }

  // ------------------------------------------------------------------ beams / tracers / portals
  beam(from: THREE.Vector3, to: THREE.Vector3, w: number, col: number, life = 0.5, upd?: (b: Beam, k: number) => void) {
    const len = from.distanceTo(to);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(col, 2.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const core = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    for (const m of [mesh, core]) { m.position.copy(from).lerp(to, 0.5); m.lookAt(to); this.group.add(m); }
    mesh.scale.set(w, w, len); core.scale.set(w * 0.4, w * 0.4, len);
    const b: Beam = { mesh, core, t: 0, life, w, upd };
    this.beams.push(b);
    return b;
  }
  setBeam(b: Beam, from: THREE.Vector3, to: THREE.Vector3) {
    const len = from.distanceTo(to);
    for (const m of [b.mesh, b.core]) { m.position.copy(from).lerp(to, 0.5); m.lookAt(to); }
    b.mesh.scale.z = len; b.core.scale.z = len;
  }
  tracer(from: THREE.Vector3, to: THREE.Vector3, col = 0xffd27a) {
    const t = this.tracers.find((x) => !x.active) ?? this.tracers[0];
    t.active = true; t.from.copy(from); t.dir.copy(to).sub(from); t.len = t.dir.length(); t.dir.divideScalar(Math.max(0.001, t.len)); t.t = 0; t.life = Math.max(0.06, t.len / 90);
    (t.mesh.material as THREE.MeshBasicMaterial).color.copy(hdr(col, 2.6));
    t.mesh.visible = true;
  }
  portal(pos: THREE.Vector3, yaw: number, r = 2.2, life = 3.2, col = 0x7fe6ff) {
    const grp = new THREE.Group();
    const segs: THREE.Mesh[] = [];
    const N = 28;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshBasicMaterial({ color: hdr(i % 3 ? col : 0xffffff, 2.6), toneMapped: false }));
      m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      grp.add(m); segs.push(m);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 24), new THREE.MeshBasicMaterial({ color: hdr(col, 1.2), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    grp.add(disc);
    grp.position.copy(pos).setY(pos.y + r + 0.1);
    grp.rotation.y = yaw;
    this.fx.addTimed(grp, life, (k) => {
      const age = life * (1 - k);
      const open = Math.min(1, age / 0.5) * Math.min(1, (life - age) / 0.45);
      grp.scale.setScalar(Math.max(0.01, open));
      grp.rotation.z += 0.05;
      (disc.material as THREE.MeshBasicMaterial).opacity = 0.35 * open + Math.sin(age * 20) * 0.05;
      if (Math.random() < 0.8) {
        const a = Math.random() * 6.283;
        const wp = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyEuler(grp.rotation).multiplyScalar(open).add(grp.position);
        this.fire.spawn(wp.x, wp.y, wp.z, rnd(-1, 1), rnd(-2, 1), rnd(-1, 1), rnd(0.2, 0.5), rnd(0.06, 0.14), Math.random() < 0.5 ? col : 0xffffff, 3, 2, { kind: P_STREAK, hdr: 2.6 });
      }
    });
    this.fx.light(grp.position.clone(), col, 30, life * 0.8, 14);
  }
  /** expanding vertical dome (shield bubble / shockwave) */
  dome(pos: THREE.Vector3, r: number, col: number, life = 0.6) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr(col, 1.6), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, wireframe: true }));
    m.position.copy(pos).setY(0);
    this.fx.addTimed(m, life, (k) => { m.scale.setScalar(Math.max(0.01, r * (1 - k * k))); (m.material as THREE.MeshBasicMaterial).opacity = 0.5 * k; });
  }
  /** glowing lava fissure between two ground points (terrain change) */
  fissure(a: THREE.Vector3, b: THREE.Vector3, w: number) {
    const mat = new THREE.ShaderMaterial({ vertexShader: TELE_VS, fragmentShader: LAVA_FS, uniforms: { uTime: { value: 0 }, uA: { value: 0 } }, transparent: true, depthWrite: false });
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(b.x - a.x, b.z - a.z);
    m.position.set((a.x + b.x) / 2, 0.035, (a.z + b.z) / 2); m.renderOrder = 2;
    this.fissures.add(m);
    this.lavaMats.push(mat);
    // jagged dark rim
    const rimM = new THREE.MeshBasicMaterial({ color: 0x140c0a });
    const dir = b.clone().sub(a).normalize();
    for (let s = 0; s < len; s += 1.1) {
      const p = a.clone().addScaledVector(dir, s);
      const r = new THREE.Mesh(new THREE.BoxGeometry(w * rnd(1.3, 1.9), 0.06, 1.2), rimM);
      r.position.set(p.x, 0.03, p.z); r.rotation.y = Math.atan2(dir.x, dir.z) + rnd(-0.25, 0.25);
      this.fissures.add(r);
    }
    return m;
  }

  // ------------------------------------------------------------------ update
  update(dt: number, cam: THREE.Vector3) {
    this.time += dt;
    this.cam.copy(cam);
    this.smoke.update(dt, this.time);
    this.fire.update(dt, this.time);
    // persistent fires (LOD by distance to camera focus)
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      if (this.time > f.until) { this.fires.splice(i, 1); continue; }
      const d = Math.hypot(f.pos.x - cam.x, f.pos.z - cam.z);
      const lod = d < 30 ? 1 : d < 60 ? 0.45 : 0.15;
      f.acc += dt * lod * this.quality * (6 + f.size * 6);
      while (f.acc > 1) {
        f.acc -= 1;
        this.flame(f.pos, 1, f.size);
        if (f.smoke && Math.random() < 0.35) this.smoke.spawn(f.pos.x + rnd(-0.4, 0.4), f.pos.y + 1.2 * f.size, f.pos.z + rnd(-0.4, 0.4), rnd(0.2, 0.9), rnd(1.6, 3), rnd(-0.3, 0.3), rnd(2.5, 4.5), rnd(0.6, 1.2) * f.size, Math.random() < 0.5 ? 0x231d22 : 0x3a3036, -0.2, 0.3);
      }
    }
    // debris chunks
    const cm = this.chunkMesh;
    let dirty = false;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      if (!c.active) continue;
      dirty = true;
      c.life -= dt;
      if (c.life <= 0) { c.active = false; cm.setMatrixAt(i, this._m.makeScale(0, 0, 0)); continue; }
      const half = c.s.y * 0.5;
      if (c.rest < 1) {
        c.v.y -= 26 * dt;
        c.p.addScaledVector(c.v, dt);
        c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
        if (c.p.y < half) {
          c.p.y = half;
          if (Math.abs(c.v.y) > 2.5) { c.v.y *= -0.32; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); if (Math.random() < 0.3) this.fx.dustPuff(c.p, 2, 0x8a7a6a, 0.5); }
          else { c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.rest = 1; c.r.x = Math.round(c.r.x / 1.5708) * 1.5708; c.r.z = Math.round(c.r.z / 1.5708) * 1.5708; }
        }
      }
      if (c.hot > 0 && Math.random() < 0.3) this.flame(c.p, 1, 0.5);
      const sink = c.life < 1.2 ? (1.2 - c.life) * c.s.y : 0;
      this._v.set(c.p.x, c.p.y - sink, c.p.z);
      this._q.setFromEuler(c.r);
      this._m.compose(this._v, this._q, c.s);
      cm.setMatrixAt(i, this._m);
    }
    if (dirty) cm.instanceMatrix.needsUpdate = true;
    // telegraphs
    for (let i = this.teles.length - 1; i >= 0; i--) {
      const t = this.teles[i];
      t.t += dt;
      t.mat.uniforms.uP.value = Math.min(1, t.t / t.dur);
      t.mat.uniforms.uTime.value = this.time;
      if (t.done || t.t > t.dur + 0.05) { this.group.remove(t.mesh); t.mat.dispose(); this.teles.splice(i, 1); }
    }
    // beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      const k = 1 - b.t / b.life;
      if (k <= 0) { this.removeBeam(b); this.beams.splice(i, 1); continue; }
      const pulse = 1 + Math.sin(this.time * 50) * 0.12;
      const wk = Math.min(1, b.t / 0.06) * Math.min(1, k * 4);
      b.mesh.scale.x = b.mesh.scale.y = b.w * wk * pulse;
      b.core.scale.x = b.core.scale.y = b.w * 0.4 * wk;
      b.upd?.(b, k);
    }
    // tracers
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.t += dt;
      const k = t.t / t.life;
      if (k >= 1) { t.active = false; t.mesh.visible = false; continue; }
      const head = Math.min(t.len, t.len * k * 1.3);
      const segL = Math.min(3.5, head);
      t.mesh.position.copy(t.from).addScaledVector(t.dir, head - segL / 2);
      t.mesh.lookAt(this._v.copy(t.from).addScaledVector(t.dir, head));
      t.mesh.scale.set(1, 1, segL);
    }
    // ash
    for (let i = 0; i < this.ashData.length; i++) {
      const a = this.ashData[i];
      a.p.addScaledVector(a.v, dt);
      a.p.x += Math.sin(this.time * 1.4 + i) * dt * 0.5;
      a.r += dt * 2;
      const rx = a.p.x - cam.x, rz = a.p.z - cam.z;
      if (a.p.y < 0 || a.p.y > 20 || Math.abs(rx) > 40 || Math.abs(rz) > 40) a.p.set(cam.x + rnd(-38, 38), a.hot ? rnd(0, 3) : rnd(8, 18), cam.z + rnd(-38, 38));
      this._q.setFromEuler(new THREE.Euler(a.r, a.r * 0.7, 0));
      this._m.compose(a.p, this._q, this._v.setScalar(a.hot ? 0.8 : 1.2));
      this.ash.setMatrixAt(i, this._m);
    }
    this.ash.instanceMatrix.needsUpdate = true;
    for (const m of this.lavaMats) { m.uniforms.uTime.value = this.time; m.uniforms.uA.value = Math.min(1, m.uniforms.uA.value + dt * 0.8); }
  }
}
