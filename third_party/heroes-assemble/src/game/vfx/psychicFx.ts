import * as THREE from 'three';
import { FX, THEMES, hdr, rnd, randSphere, NOISE, UV_VS, P_STREAK, type FxTheme } from '../fx';
import { audio } from '../audio';

// =====================================================================================
//  PSYCHIC FX — Huyền Vân's visual language: *force you can see only through what it moves*.
//  No beams, no lightning. Space itself is bent (screen-space swirl / pinch warps), stone is
//  torn out of the ground and drifts on orbits, slabs break the terrain, translucent
//  iridescent membranes and dashed gyroscopes mark the extent of her will.
// =====================================================================================

const N_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;

const BUBBLE_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; uniform float uHit; uniform vec3 uHitDir; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){
  float fres = pow(1. - abs(dot(vN, vV)), 2.2);
  float cells = vnoise(vUv * vec2(20., 11.) + uTime * 0.5);
  float edge = smoothstep(0.38, 0.5, abs(cells - 0.5));
  float irid = 0.5 + 0.5 * sin(vUv.y * 9. + uTime * 2.2 + fres * 5.);
  vec3 c = mix(uCol, uAcc, irid) * (fres * 2.6 + edge * 0.55 + 0.1);
  float hit = uHit * pow(max(dot(normalize(vN), uHitDir), 0.), 5.);
  c += vec3(1.) * hit * 2.4;
  gl_FragColor = vec4(c * uA, 1.);
}`;

const DASH_RING_FS = `
uniform vec3 uCol; uniform float uA; uniform float uTime; uniform float uN; varying vec2 vUv;
void main(){ vec2 q = vUv - .5; float d = length(q) * 2.; float a = atan(q.y, q.x);
  float rim = smoothstep(0.82, 0.92, d) * (1. - smoothstep(0.96, 1., d));
  float dash = step(0.38, fract(a * uN / 6.2831853 + uTime * 0.6));
  gl_FragColor = vec4(uCol * rim * (0.35 + 0.65 * dash) * 2.3 * uA, 1.); }`;

const WAVE_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; varying vec2 vUv;
void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard;
  float arc = step(-0.1, q.y);
  float rim = smoothstep(0.1, 0., abs(r - 0.82));
  float fill = smoothstep(0.82, 0., r) * (0.5 + 0.5 * sin(r * 44. - uTime * 34.)) * 0.4;
  float spoke = pow(abs(sin(atan(q.y, q.x) * 14.)), 24.) * smoothstep(0.35, 0.82, r) * 0.6;
  vec3 c = uAcc * rim * 2.6 + uCol * (fill + spoke) * 1.4;
  gl_FragColor = vec4(c * arc * uA, 1.); }`;

const CRUSH_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uK; uniform float uA; uniform float uTime; varying vec2 vUv;
void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x);
  float rim = smoothstep(0.9, 0.97, r) * (1. - smoothstep(0.985, 1., r));
  float ph = r * 6. + uTime * (4. + uK * 14.);
  float rings = smoothstep(0.8, 1., abs(sin(ph))) * (0.25 + r);
  float ticks = pow(abs(sin(a * 16.)), 28.) * smoothstep(0.6, 0.95, r);
  vec3 c = uAcc * (rim * 2.8 + ticks * 1.6) + uCol * rings * (0.5 + uK);
  gl_FragColor = vec4(c * uA, 1.); }`;

const SPIRAL_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x);
  float arm = fract(a / 6.2831853 * 3. + log(r + 0.06) * 1.7 - uTime * 1.5);
  float line = smoothstep(0., 0.07, arm) * (1. - smoothstep(0.07, 0.24, arm));
  float n = vnoise(vec2(a * 3. + uTime, r * 8. - uTime * 2.));
  vec3 c = uCol * (line * 1.7 + n * 0.3 * (1. - r)) + uAcc * pow(line, 3.) * 1.4 * (1. - r);
  c *= smoothstep(1., 0.7, r) * uA;
  gl_FragColor = vec4(c, 1.); }`;

const FUNNEL_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){ float arm = fract(vUv.x * 4. + vUv.y * 1.6 - uTime * 1.3);
  float line = smoothstep(0., 0.1, arm) * (1. - smoothstep(0.1, 0.3, arm));
  float n = vnoise(vec2(vUv.x * 18., vUv.y * 5. - uTime * 3.));
  float fade = smoothstep(0., 0.08, vUv.y) * (1. - smoothstep(0.6, 1., vUv.y));
  vec3 c = uCol * (line * 1.4 + n * 0.3) + uAcc * pow(line, 3.) * 1.2;
  gl_FragColor = vec4(c * fade * uA, 1.); }`;

// ---------------------------------------------------------------- shared scratch
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3();
const STONE_COLS = [0x7a6a7c, 0x65566a, 0x8d7c8f, 0x53465e, 0x9b8aa6];

// ---------------------------------------------------------------- drifting stones
export type RockMode = 'rise' | 'orbit' | 'hold' | 'fly' | 'fall' | 'dead';
export interface Rock {
  i: number; mode: RockMode; alive: boolean;
  pos: THREE.Vector3; vel: THREE.Vector3; sc: THREE.Vector3; rot: THREE.Euler; spin: THREE.Vector3;
  t: number; slot: number; speed: number; turn: number; dmg: number; tag: number;
  homing: (() => THREE.Vector3 | null) | null;
  from: THREE.Vector3; to: THREE.Vector3; rise: number;
}

export class Rocks {
  mesh: THREE.InstancedMesh; cage: THREE.InstancedMesh;
  list: Rock[] = []; private pool: number[] = [];
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(private fx: FX, private readonly random: () => number, n = 56) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    this.cage = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: hdr(0xff62b8, 1.8), wireframe: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    for (const m of [this.mesh, this.cage]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.zero); this.cage.setMatrixAt(i, this.zero); this.mesh.setColorAt(i, c.set(STONE_COLS[i % STONE_COLS.length])); this.pool.push(i); }
    this.mesh.castShadow = true;
    fx.scene.add(this.mesh, this.cage);
    this.cage.renderOrder = 4;
  }
  get live() { return this.list.length; }
  add(pos: THREE.Vector3, size = 0.34 + this.random() * 0.26): Rock | null {
    const i = this.pool.pop();
    if (i === undefined) return null;
    const r: Rock = {
      i, mode: 'hold', alive: true, pos: pos.clone(), vel: new THREE.Vector3(),
      sc: new THREE.Vector3(size * rnd(0.8, 1.3), size * (0.7 + this.random() * 0.4), size * rnd(0.8, 1.3)),
      rot: new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6)), spin: new THREE.Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)),
      t: 0, slot: 0, speed: 20, turn: 6, dmg: 5, tag: 0, homing: null, from: pos.clone(), to: pos.clone(), rise: 0.5,
    };
    this.list.push(r);
    return r;
  }
  kill(r: Rock, burst = true) {
    if (!r.alive) return;
    r.alive = false; r.mode = 'dead';
    this.mesh.setMatrixAt(r.i, this.zero); this.cage.setMatrixAt(r.i, this.zero);
    this.pool.push(r.i);
    const k = this.list.indexOf(r); if (k >= 0) this.list.splice(k, 1);
    if (burst) this.shatter(r.pos, r.sc.x * 2);
  }
  killAll() { for (const r of [...this.list]) this.kill(r, false); this.mesh.instanceMatrix.needsUpdate = true; this.cage.instanceMatrix.needsUpdate = true; }
  shatter(pos: THREE.Vector3, size = 1) {
    const fx = this.fx;
    for (let i = 0; i < 5 + size * 5; i++) { randSphere(_d); fx.dust.spawn(pos.x, pos.y, pos.z, _d.x * 5, Math.abs(_d.y) * 5 + 1.5, _d.z * 5, rnd(0.45, 0.9), rnd(0.06, 0.13) * (0.7 + size * 0.4), STONE_COLS[i % STONE_COLS.length], 18, 1.0); }
    for (let i = 0; i < 4; i++) { randSphere(_d); fx.glow.spawn(pos.x, pos.y, pos.z, _d.x * 5, _d.y * 5 + 1, _d.z * 5, rnd(0.15, 0.3), 0.05, i % 2 ? 0xff62b8 : 0x8ffff0, 0, 3, { kind: P_STREAK, hdr: 2.4 }); }
    fx.star(pos, 0xff62b8, 0.8 + size * 0.5, 0.08, 4);
  }
  /** advance flying / falling stones. hit() returns true when the stone was consumed */
  update(dt: number, hit?: (r: Rock) => boolean) {
    const fx = this.fx;
    for (const r of [...this.list]) {
      if (!r.alive) continue;
      if (dt > 0) {
        r.t += dt;
        if (r.mode === 'fly') {
          if (r.homing) { const tp = r.homing(); if (tp) { _d.copy(tp).sub(r.pos).normalize().multiplyScalar(r.speed); r.vel.lerp(_d, Math.min(1, r.turn * dt)); } }
          r.pos.addScaledVector(r.vel, dt);
          // visible orbit path: a streak behind every thrown stone
          fx.glow.spawn(r.pos.x, r.pos.y, r.pos.z, -r.vel.x * 0.08, -r.vel.y * 0.08, -r.vel.z * 0.08, 0.2, 0.05, Math.random() < 0.5 ? 0xff62b8 : 0xffffff, 0, 2, { kind: P_STREAK, hdr: 2.2 });
          if (hit && hit(r)) continue;
          if (r.pos.y < 0.15 || r.t > 3) { this.kill(r, true); continue; }
        } else if (r.mode === 'fall') {
          r.vel.y -= 26 * dt; r.pos.addScaledVector(r.vel, dt);
          if (hit && hit(r)) continue;
          if (r.pos.y <= r.sc.y * 0.5) { this.kill(r, true); continue; }
        }
        r.rot.x += r.spin.x * dt; r.rot.y += r.spin.y * dt; r.rot.z += r.spin.z * dt;
      }
      _q.setFromEuler(r.rot);
      _m.compose(r.pos, _q, r.sc);
      this.mesh.setMatrixAt(r.i, _m);
      _m.compose(r.pos, _q, _s.copy(r.sc).multiplyScalar(1.28));
      this.cage.setMatrixAt(r.i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.cage.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.fx.scene.remove(this.mesh, this.cage); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); (this.cage.material as THREE.Material).dispose(); }
}

// ---------------------------------------------------------------- ground slabs (broken terrain)
interface Slab { on: boolean; x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; tilt: number; tx: number; t: number; rise: number; life: number }
export class Slabs {
  mesh: THREE.InstancedMesh; list: Slab[] = []; n: number; i = 0;
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(private fx: FX, n = 120) {
    this.n = n;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, this.zero); this.mesh.setColorAt(i, c.set(STONE_COLS[i % 5])); this.list.push({ on: false, x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, yaw: 0, tilt: 0, tx: 0, t: 0, rise: 0.2, life: 2 }); }
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    fx.scene.add(this.mesh);
  }
  spawn(x: number, z: number, w: number, h: number, d: number, yaw: number, rise = 0.18, life = 2.6, tilt = rnd(-0.25, 0.25), delay = 0, y = 0) {
    const s = this.list[this.i]; this.i = (this.i + 1) % this.n;
    Object.assign(s, { on: true, x, y, z, w, h, d, yaw, tilt, tx: rnd(-0.2, 0.2), t: -delay, rise, life });
  }
  clear() { for (let i = 0; i < this.n; i++) { this.list[i].on = false; this.mesh.setMatrixAt(i, this.zero); } this.mesh.instanceMatrix.needsUpdate = true; }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      const s = this.list[i];
      if (!s.on) continue;
      s.t += dt;
      if (s.t < 0) { this.mesh.setMatrixAt(i, this.zero); continue; }
      let e: number;
      if (s.t < s.rise) { const k = s.t / s.rise; e = 1 - Math.pow(1 - k, 3); }
      else if (s.t < s.life) e = 1;
      else { const k = (s.t - s.life) / 0.5; if (k >= 1) { s.on = false; this.mesh.setMatrixAt(i, this.zero); continue; } e = 1 - k * k; }
      _e.set(s.tx * e, s.yaw, s.tilt * e);
      _q.setFromEuler(_e);
      _p.set(s.x, s.y - s.h * (1 - e), s.z);
      _m.compose(_p, _q, _s.set(s.w, s.h, s.d));
      this.mesh.setMatrixAt(i, _m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.fx.scene.remove(this.mesh); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

// ---------------------------------------------------------------- gyroscope (dashed orbit rings)
export class Gyro {
  grp = new THREE.Group(); rings: THREE.Mesh[] = []; mats: THREE.ShaderMaterial[] = [];
  spin = 1;
  constructor(private fx: FX, th: FxTheme, public R = 1.6, n = 3) {
    const geo = new THREE.RingGeometry(0.86, 1, 56, 1);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: DASH_RING_FS, uniforms: { uCol: { value: hdr(i % 2 ? th.accent : th.main, 1) }, uA: { value: 0 }, uTime: fx.timeU, uN: { value: 10 + i * 4 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 4; m.frustumCulled = false;
      m.rotation.set(i * 1.05, i * 0.7, i * 0.4); m.userData.ax = [rnd(0.6, 1.6) * (i % 2 ? -1 : 1), rnd(0.4, 1.3), rnd(0.3, 1)];
      this.grp.add(m); this.rings.push(m); this.mats.push(mat);
    }
    this.grp.userData.noGhost = true;
    fx.scene.add(this.grp);
  }
  update(dt: number, center: THREE.Vector3, want: number, scale = 1) {
    this.grp.position.copy(center); this.grp.scale.setScalar(this.R * scale);
    this.grp.visible = want > 0.02 || this.mats[0].uniforms.uA.value > 0.02;
    this.rings.forEach((m, i) => {
      const ax = m.userData.ax as number[];
      m.rotation.x += dt * ax[0] * this.spin; m.rotation.y += dt * ax[1] * this.spin; m.rotation.z += dt * ax[2] * this.spin;
      const u = this.mats[i].uniforms.uA; u.value += (want - u.value) * Math.min(1, dt * 8 + 0.001);
    });
  }
  clear() {
    this.grp.visible = false;
    this.spin = 1;
    this.mats.forEach(mat => { mat.uniforms.uA.value = 0; });
  }
  dispose() { this.fx.scene.remove(this.grp); this.mats.forEach((m) => m.dispose()); this.rings[0]?.geometry.dispose(); }
}

// ---------------------------------------------------------------- iridescent barrier membrane
export class Bubble {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial; hitV = 0; hitDir = new THREE.Vector3(0, 0, 1); a = 0;
  constructor(private fx: FX, th: FxTheme, R = 1.9) {
    this.mat = new THREE.ShaderMaterial({ vertexShader: N_VS, fragmentShader: BUBBLE_FS, uniforms: { uCol: { value: hdr(th.main, 1) }, uAcc: { value: hdr(th.accent, 1) }, uA: { value: 0 }, uTime: fx.timeU, uHit: { value: 0 }, uHitDir: { value: new THREE.Vector3(0, 0, 1) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 3), this.mat);
    this.mesh.renderOrder = 5; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.userData.noGhost = true;
    fx.scene.add(this.mesh);
  }
  hit(dirWorld: THREE.Vector3) { this.hitV = 1; this.hitDir.copy(dirWorld); }
  update(dt: number, center: THREE.Vector3, want: number, cam: THREE.Camera, pop = 1) {
    this.a += (want - this.a) * Math.min(1, dt * 14 + 0.001);
    this.hitV = Math.max(0, this.hitV - dt * 3.2);
    this.mesh.visible = this.a > 0.02;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(center).setY(center.y + 1.0);
    this.mesh.scale.setScalar((0.55 + 0.45 * Math.min(1, this.a)) * pop);
    this.mat.uniforms.uA.value = this.a;
    this.mat.uniforms.uHit.value = this.hitV;
    (this.mat.uniforms.uHitDir.value as THREE.Vector3).copy(this.hitDir).transformDirection(cam.matrixWorldInverse).normalize();
  }
  dispose() { this.fx.scene.remove(this.mesh); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

// ---------------------------------------------------------------- taut psychic threads
export class Thread {
  grp = new THREE.Group(); lines: THREE.Line[] = []; pts = 14;
  constructor(private fx: FX, th: FxTheme, n = 3) {
    for (let i = 0; i < n; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(this.pts * 3), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: hdr(i === 0 ? 0xffffff : i === 1 ? th.main : th.accent, 2.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      l.frustumCulled = false; l.renderOrder = 5; this.grp.add(l); this.lines.push(l);
    }
    this.grp.visible = false; this.grp.userData.noGhost = true;
    fx.scene.add(this.grp);
  }
  set(a: THREE.Vector3 | null, b: THREE.Vector3 | null, t: number, amp = 0.12) {
    this.grp.visible = !!a && !!b;
    if (!a || !b) return;
    _d.copy(b).sub(a);
    const len = _d.length();
    this.lines.forEach((l, i) => {
      const pos = (l.geometry.getAttribute('position') as THREE.BufferAttribute);
      for (let k = 0; k < this.pts; k++) {
        const s = k / (this.pts - 1), env = Math.sin(s * Math.PI) * amp * Math.min(1, len * 0.2);
        pos.setXYZ(k, a.x + _d.x * s + Math.sin(t * 9 + s * 11 + i * 2) * env, a.y + _d.y * s + Math.cos(t * 7 + s * 9 + i) * env, a.z + _d.z * s + Math.sin(t * 8 + s * 7 + i * 3) * env);
      }
      pos.needsUpdate = true;
    });
  }
  dispose() { this.fx.scene.remove(this.grp); this.lines.forEach((l) => { l.geometry.dispose(); (l.material as THREE.Material).dispose(); }); }
}

// ---------------------------------------------------------------- the FX facade
export class PsychicFX {
  th: FxTheme = THEMES.huyenvan;
  rocks: Rocks; slabs: Slabs;
  constructor(public fx: FX, private readonly random: () => number = Math.random) { this.rocks = new Rocks(fx, random); this.slabs = new Slabs(fx); }

  update(dt: number, hit?: (r: Rock) => boolean) { this.rocks.update(dt, hit); this.slabs.update(dt); }
  clear() { this.rocks.killAll(); this.slabs.clear(); }

  /** hover ripple under the caster */
  hoverRipple(pos: THREE.Vector3, power = 0.6) {
    const fx = this.fx;
    fx.ring(new THREE.Vector3(pos.x, pos.y, pos.z), 0.9 + power * 0.7, this.th.accent, 0.5, 0.06);
    for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28); fx.dust.spawn(pos.x + Math.cos(a) * 0.6, pos.y + 0.06, pos.z + Math.sin(a) * 0.6, Math.cos(a) * 1.2, 0.4, Math.sin(a) * 1.2, 0.5, 0.07, 0x9b8aa6, 0, 2); }
  }

  /** invisible shockwave, made visible: a travelling translucent crescent + a moving space warp + dust parted along the ground */
  pressWave(from: THREE.Vector3, dir: THREE.Vector3, o: { size?: number; speed?: number; life?: number; key?: string } = {}) {
    const fx = this.fx, size = o.size ?? 1.6, speed = o.speed ?? 22, life = o.life ?? 0.5;
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: WAVE_FS, uniforms: { uCol: { value: hdr(this.th.main, 1) }, uAcc: { value: hdr(this.th.accent, 1) }, uA: { value: 1 }, uTime: fx.timeU }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.renderOrder = 5; mesh.userData.noGhost = true;
    const d = dir.clone().setY(0).normalize();
    mesh.rotation.set(0, Math.atan2(d.x, d.z), 0);
    const pos = from.clone();
    const key = o.key ?? 'wave' + Math.floor(Math.random() * 1000);
    fx.addTimed(mesh, life, (k, dt) => {
      const age = 1 - k;
      pos.addScaledVector(d, speed * dt);
      mesh.position.copy(pos);
      const s = size * (0.7 + age * 1.4);
      mesh.scale.set(s * 2, s * 1.3, 1);
      mat.uniforms.uA.value = Math.min(1, k * 2.6);
      if (dt > 0) {
        fx.post?.warpKey(key, pos, 2, s * 1.4, 0.55 * k, 0.1);
        if (Math.random() < 0.8) fx.dust.spawn(pos.x + rnd(-s, s) * 0.6, pos.y - 0.9, pos.z + rnd(-s, s) * 0.6, d.x * 1.5 + rnd(-2, 2), rnd(0.4, 1.6), d.z * 1.5 + rnd(-2, 2), 0.5, rnd(0.06, 0.1), 0xbfae9a, 1, 2);
      }
    });
  }

  /** space-twisting ground vortex + funnel; lives `life` seconds and follows getPos */
  vortex(getPos: () => THREE.Vector3, R: number, life: number) {
    const fx = this.fx, th = this.th;
    const uni = () => ({ uCol: { value: hdr(th.main, 1) }, uAcc: { value: hdr(th.accent, 1) }, uA: { value: 0 }, uTime: fx.timeU });
    const gm = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: SPIRAL_FS, uniforms: uni(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const fm = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: FUNNEL_FS, uniforms: uni(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const grp = new THREE.Group();
    const disc = new THREE.Mesh(fx.planeGeo, gm); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.08; disc.scale.setScalar(R * 2.2);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.05, R * 0.18, R * 2.6, 20, 1, true), fm); funnel.position.y = R * 1.3;
    disc.renderOrder = 4; funnel.renderOrder = 4;
    grp.add(disc, funnel);
    grp.userData.noGhost = true;
    fx.addTimed(grp, life, (k, dt) => {
      const p = getPos(); grp.position.copy(p);
      const a = Math.min(1, k * 4) * Math.min(1, (1 - k) * life * 5);
      gm.uniforms.uA.value = a; fm.uniforms.uA.value = a * 0.8;
      funnel.rotation.y += dt * 4;
      if (dt > 0) {
        fx.post?.warpKey('vortex', new THREE.Vector3(p.x, p.y + 1.2, p.z), 0, R * 1.9, 0.95 * a, 0.1);
        const ang = rnd(0, 6.28), rr = R * rnd(0.5, 1.0);
        fx.glow.spawn(p.x + Math.cos(ang) * rr, p.y + rnd(0.2, 2.6), p.z + Math.sin(ang) * rr, -Math.sin(ang) * 9, rnd(0, 2), Math.cos(ang) * 9, 0.35, 0.05, Math.random() < 0.5 ? th.main : 0xffffff, 0, 1.2, { kind: P_STREAK, hdr: 2 });
        if (Math.random() < 0.5) fx.dust.spawn(p.x + Math.cos(ang) * rr, p.y + 0.2, p.z + Math.sin(ang) * rr, -Math.sin(ang) * 6, rnd(1, 4), Math.cos(ang) * 6, 0.7, rnd(0.06, 0.1), STONE_COLS[Math.floor(Math.random() * 5)], 0, 0.6);
      }
    });
    audio.wind(Math.min(1.5, life));
  }

  /** ground telegraph for a crush / strike; optional tracking during the first half */
  crushTelegraph(pos: THREE.Vector3, R: number, dur: number, track?: () => THREE.Vector3 | null) {
    const fx = this.fx, th = this.th;
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: CRUSH_FS, uniforms: { uCol: { value: hdr(th.main, 1) }, uAcc: { value: hdr(th.accent, 1) }, uK: { value: 0 }, uA: { value: 0 }, uTime: fx.timeU }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(fx.planeGeo, mat); disc.rotation.x = -Math.PI / 2; disc.scale.setScalar(R * 2); disc.renderOrder = 4;
    const voidM = new THREE.Mesh(fx.planeGeo, new THREE.MeshBasicMaterial({ color: 0x1a0830, transparent: true, opacity: 0, depthWrite: false })); voidM.rotation.x = -Math.PI / 2; voidM.scale.setScalar(R * 1.9); voidM.position.y = -0.03;
    const grp = new THREE.Group(); grp.add(voidM, disc); grp.position.set(pos.x, pos.y + 0.09, pos.z);
    const c = pos.clone();
    fx.addTimed(grp, dur, (k, dt) => {
      const age = 1 - k;
      if (track && age < 0.55 && dt > 0) { const t = track(); if (t) { c.lerp(t, Math.min(1, dt * 8)); grp.position.set(c.x, c.y + 0.09, c.z); } }
      mat.uniforms.uK.value = age; mat.uniforms.uA.value = Math.min(1, age * 5) * 0.9;
      (voidM.material as THREE.MeshBasicMaterial).opacity = age * age * 0.55;
      if (dt > 0) {
        fx.post?.warpKey('crush', new THREE.Vector3(grp.position.x, grp.position.y + 0.5, grp.position.z), 2, R * 1.1, 0.25 + age * 0.55, 0.1);
        for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28), rr = R * rnd(0.7, 1.0); fx.glow.spawn(grp.position.x + Math.cos(a) * rr, grp.position.y + 0.1, grp.position.z + Math.sin(a) * rr, -Math.cos(a) * R * 2.2, rnd(0.2, 1), -Math.sin(a) * R * 2.2, 0.3, 0.05, th.main, 0, 1, { kind: P_STREAK, hdr: 2.1 }); }
      }
    });
    return { pos: c };
  }

  /** heavy gravitational slam: crater, rim slabs, pinch, dust */
  crushImpact(pos: THREE.Vector3, R: number, power = 1) {
    const fx = this.fx, th = this.th;
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    fx.ring(p0, R * 1.4, 0xffffff, 0.5); fx.ring(p0, R, th.main, 0.45); fx.ring(p0, R * 0.6, th.accent, 0.35);
    fx.crack(p0, R * 0.9, th.accent); fx.crack(p0, R * 0.6, th.main);
    fx.scorch(p0, R * 0.7, 0x2a0a3a);
    const n = Math.round(8 + R * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.1, 0.1), rr = R * rnd(0.75, 1.05);
      this.slabs.spawn(p0.x + Math.cos(a) * rr, p0.z + Math.sin(a) * rr, rnd(0.5, 0.9), rnd(0.5, 1.3) * (0.7 + power * 0.5), rnd(0.4, 0.8), -a + Math.PI / 2, 0.14, 1.8, rnd(0.15, 0.5) * (Math.random() < 0.5 ? 1 : -1), i * 0.008, p0.y);
    }
    for (let i = 0; i < 14 * power; i++) { randSphere(_d); fx.dust.spawn(p0.x, p0.y + 0.2, p0.z, _d.x * R * 1.6, Math.abs(_d.y) * 6 + 2, _d.z * R * 1.6, rnd(0.6, 1.1), rnd(0.1, 0.2), STONE_COLS[i % 5], 16, 1.2); }
    fx.dustPuff(p0, 14, 0xbfae9a, R * 0.5);
    fx.light(p0.clone().setY(p0.y + 1), th.main, 26, 0.25, 12);
    fx.post?.shockAt(p0.clone().setY(p0.y + 0.5), 0.9, 1.3, 0.55);
    fx.post?.punch(0.7, 0.35, p0, fx.camera ?? undefined);
    fx.blast(p0, R * 3, 10);
    audio.boom(); audio.stomp();
  }

  /** rip a row of slabs out of the ground between two points (a wall / fault line) */
  riftLine(a: THREE.Vector3, b: THREE.Vector3, o: { step?: number; sweepT?: number; life?: number; hMin?: number } = {}) {
    const step = o.step ?? 0.9, sweepT = o.sweepT ?? 0.28;
    const d = b.clone().sub(a).setY(0), L = d.length(); d.divideScalar(Math.max(0.001, L));
    const yaw = Math.atan2(d.x, d.z);
    const n = Math.max(2, Math.floor(L / step));
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, x = a.x + d.x * L * s, z = a.z + d.z * L * s;
      for (const off of [-0.45, 0.45]) {
        const px = x - d.z * off, pz = z + d.x * off;
        this.slabs.spawn(px, pz, rnd(0.55, 0.85), rnd(1.2, 2.4) * (o.hMin ?? 1), rnd(0.5, 0.8), yaw + rnd(-0.2, 0.2), 0.16, o.life ?? 3.0, rnd(-0.3, 0.3), s * sweepT, THREE.MathUtils.lerp(a.y, b.y, s));
      }
    }
  }

  /** pull a handful of loose stones out of the ground around a point; caller drives their flight */
  tear(at: THREE.Vector3, n = 2, R = 1.8) {
    const out: Rock[] = [];
    for (let i = 0; i < n; i++) {
      const a = this.random() * 6.28, rr = 0.6 + this.random() * (R - 0.6);
      const p = new THREE.Vector3(at.x + Math.cos(a) * rr, at.y + 0.2, at.z + Math.sin(a) * rr);
      const r = this.rocks.add(p);
      if (!r) continue;
      r.mode = 'rise'; r.from.copy(p); r.t = -i * 0.05;
      out.push(r);
      this.fx.dust.spawn(p.x, at.y + 0.1, p.z, rnd(-1, 1), rnd(1, 3), rnd(-1, 1), 0.5, 0.09, 0x8a7a68, 2, 1.5);
      this.fx.ring(new THREE.Vector3(p.x, at.y, p.z), 0.8, this.th.accent, 0.3, 0.07);
    }
    audio.servo();
    return out;
  }
}
