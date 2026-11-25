import * as THREE from 'three';
import type { FX } from '../fx';
import { rnd, P_STREAK, P_EMBER } from '../fx';

// =====================================================================================
//  CUT FX — visual language of Trảm Vương (precision-cutting fighter).
//  The blade itself is never drawn. What the player reads is the *evidence* of a cut:
//    1. a nearly invisible telegraph (air shimmer + dust dragged along the future line),
//    2. the instant of severance — a razor slit with hot edges that tears the screen (PostFX.cutLine),
//    3. a persistent scar on the ground (ember-rimmed fissure) and sheared debris that drifts apart.
//  The domain ("Đoạn Giới") is a shell of crossing great-circle cuts plus a lattice floor.
// =====================================================================================

const VS = `varying vec2 vUv; varying vec3 vObj; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vObj = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;

const CUT_FS = `
uniform vec3 uCol; uniform float uTime; uniform float uPhase; uniform float uK; uniform float uSeed; uniform float uScar;
varying vec2 vUv;
float h1(float n){ return fract(sin(n * 91.345 + uSeed) * 43758.5453); }
float vn(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.), f * f * (3. - 2. * f)); }
void main(){
  float u = vUv.x, v = (vUv.y - .5) * 2.;
  float jag = (vn(u * 38.) - .5) * 0.22 + (vn(u * 9. + 3.) - .5) * 0.18;
  float vv = v - jag * uPhase;
  float ends = smoothstep(0., .05, u) * smoothstep(1., .94, u);
  if (uPhase < 0.5) {
    // telegraph: only a thin shimmer of dashes — easy to miss, but readable when you look for it
    float dash = step(.5, fract(u * 26. - uTime * 2.5));
    float core = 1. - smoothstep(0., .12, abs(v));
    float edge = (1. - smoothstep(0., .05, abs(abs(v) - .92))) * 0.55;
    float a = (core + edge) * dash * ends * uK;
    gl_FragColor = vec4(uCol * 1.7 * a, a * 0.8);
  } else if (uScar < 0.5) {
    // severance flash: dark rift, white-hot rim, ember halo
    float w = mix(0.55, 0.05, 1. - uK);
    float slit = 1. - smoothstep(0., w * .5, abs(vv));
    float rim = (1. - smoothstep(0., w, abs(abs(vv) - w * .55))) * (1. - slit);
    float halo = exp(-abs(vv) * 5.) * .55;
    vec3 c = vec3(1.0, 0.95, 0.9) * rim * 4.2 + uCol * halo * 2.2;
    float a = clamp((slit * .95 + rim + halo * .6) * ends * uK, 0., 1.);
    c = mix(c, vec3(0.), slit * .9);
    gl_FragColor = vec4(c, a);
  } else {
    // ground scar: dark fissure with cooling ember rim
    float slit = 1. - smoothstep(0., .22, abs(vv));
    float rim = (1. - smoothstep(0., .3, abs(abs(vv) - .38))) * (1. - slit);
    float pulse = .6 + .4 * sin(uTime * 3. + u * 20.);
    vec3 c = uCol * rim * 2.6 * uK * pulse;
    float a = clamp((slit * .85 + rim * .8) * ends, 0., 1.) * min(1., uK * 2.);
    gl_FragColor = vec4(c, a);
  }
}`;

const DOME_FS = `
uniform vec3 uCol; uniform vec3 uHot; uniform float uTime; uniform float uK; uniform vec3 uN[6];
varying vec2 vUv; varying vec3 vObj; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 d = normalize(vObj);
  float lines = 0.; float flick = 0.;
  for (int i = 0; i < 6; i++) {
    float s = abs(dot(d, normalize(uN[i])));
    float ph = fract(uTime * (0.35 + float(i) * 0.07) + float(i) * 0.37);
    float w = 0.006 + 0.01 * (1. - ph);
    float l = 1. - smoothstep(0., w, s);
    lines += l; flick += l * (1. - ph);
  }
  float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
  vec3 c = uCol * (0.25 + fr * 0.8) + vec3(1., .9, .85) * lines * 1.8 + uHot * flick * 2.;
  float a = (0.22 + fr * 0.4 + lines * 0.7) * uK;
  gl_FragColor = vec4(c, clamp(a, 0., 0.9));
}`;

const FLOOR_FS = `
uniform vec3 uCol; uniform float uTime; uniform float uK;
varying vec2 vUv;
void main(){
  vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard;
  float a = atan(q.y, q.x);
  float spokes = pow(abs(sin(a * 7. + uTime * 0.6)), 24.) + pow(abs(sin(a * 5. - uTime * 0.45 + r * 6.)), 30.);
  float rim = smoothstep(.93, .985, r) * (1. - smoothstep(.985, 1., r));
  float rings = pow(abs(sin(r * 14. - uTime * 1.2)), 40.) * .5;
  vec3 c = uCol * (spokes * 1.1 + rim * 3. + rings) * (1.1 - r * .4);
  gl_FragColor = vec4(c * uK, clamp((spokes + rim + rings) * .8, 0., 1.) * uK);
}`;

interface Pending { a: THREE.Vector3; b: THREE.Vector3; t: number; tele: number; width: number; col: number; fn: (() => void) | null; flat: boolean; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; scar: boolean; flash: number; struck: boolean; ttl: number }

export class CutFx {
  fx: FX; scene: THREE.Scene;
  list: Pending[] = [];
  geo = new THREE.PlaneGeometry(1, 1);
  sphere = new THREE.SphereGeometry(1, 24, 16);
  dome: THREE.Mesh; domeMat: THREE.ShaderMaterial; domeK = 0; domeTarget = 0;
  floor: THREE.Mesh; floorMat: THREE.ShaderMaterial;
  scars: Pending[] = [];
  private _x = new THREE.Vector3(); private _y = new THREE.Vector3(); private _z = new THREE.Vector3(); private _m = new THREE.Matrix4();

  constructor(fx: FX, private floorAt: (point: THREE.Vector3) => number) {
    this.fx = fx; this.scene = fx.scene;
    const normals = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.sin(i * 2.1 + 0.4), Math.cos(i * 1.3 + 1.1), Math.sin(i * 0.7 + 2.3)).normalize());
    this.domeMat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: DOME_FS, transparent: true, depthWrite: false, side: THREE.BackSide,
      uniforms: { uTime: fx.timeU, uCol: { value: new THREE.Color(0.28, 0.02, 0.04) }, uHot: { value: new THREE.Color(1.6, 0.35, 0.12) }, uK: { value: 0 }, uN: { value: normals } } });
    this.dome = new THREE.Mesh(this.sphere, this.domeMat); this.dome.visible = false; this.dome.frustumCulled = false; this.dome.userData.noGhost = true; this.scene.add(this.dome);
    this.floorMat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FLOOR_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: fx.timeU, uCol: { value: new THREE.Color(1.5, 0.28, 0.12) }, uK: { value: 0 } } });
    this.floor = new THREE.Mesh(this.geo, this.floorMat); this.floor.rotation.x = -Math.PI / 2; this.floor.visible = false; this.floor.frustumCulled = false; this.floor.userData.noGhost = true; this.scene.add(this.floor);
  }

  private orient(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, flat: boolean, width: number) {
    const L = Math.max(0.01, a.distanceTo(b));
    this._x.subVectors(b, a).normalize();
    if (flat) this._z.set(0, 1, 0); else { const cam = this.fx.camera; if (cam) cam.getWorldDirection(this._z).negate(); else this._z.set(0, 0, 1); }
    this._z.addScaledVector(this._x, -this._z.dot(this._x));
    if (this._z.lengthSq() < 1e-4) {
      if (Math.abs(this._x.y) < 0.9) this._z.set(0, 1, 0); else this._z.set(1, 0, 0);
      this._z.addScaledVector(this._x, -this._z.dot(this._x));
    }
    this._z.normalize(); this._y.crossVectors(this._z, this._x).normalize();
    this._m.makeBasis(this._x, this._y, this._z);
    m.quaternion.setFromRotationMatrix(this._m);
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.set(L, width, 1);
  }

  /**
   * Schedule an (almost) invisible cut. `tele` seconds of faint shimmer, then `fn` fires at the instant of severance
   * and the evidence (screen tear, rift flash, scar, sheared debris) is spawned here.
   */
  cut(a: THREE.Vector3, b: THREE.Vector3, o: { tele?: number; width?: number; col?: number; fn?: () => void; flat?: boolean; scar?: boolean } = {}) {
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: CUT_FS, transparent: true, depthWrite: false, depthTest: !!o.flat, side: THREE.DoubleSide,
      uniforms: { uTime: this.fx.timeU, uCol: { value: new THREE.Color(o.col ?? 0xff3b22) }, uPhase: { value: 0 }, uK: { value: 1 }, uSeed: { value: Math.random() * 50 }, uScar: { value: 0 } } });
    const mesh = new THREE.Mesh(this.geo, mat); mesh.frustumCulled = false; mesh.userData.noGhost = true;
    const p: Pending = { a: a.clone(), b: b.clone(), t: 0, tele: o.tele ?? 0.35, width: o.width ?? 0.5, col: o.col ?? 0xff3b22, fn: o.fn ?? null, flat: !!o.flat, mesh, mat, scar: o.scar !== false, flash: 0, struck: false, ttl: 0 };
    this.orient(mesh, p.a, p.b, p.flat, p.width * (p.flat ? 2 : 1.6)); mesh.visible = true; this.scene.add(mesh);
    this.list.push(p);
    return p;
  }

  /** the "evidence of a cut" burst at the moment of severance */
  sever(p: Pending, big = 1) {
    const g = this.fx;
    const mid = p.a.clone().add(p.b).multiplyScalar(0.5), dir = this._x.subVectors(p.b, p.a).normalize().clone();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
    g.post?.cutLine(p.a, p.b, 0.42 * big, 0.022 + 0.02 * big);
    const L = p.a.distanceTo(p.b), n = Math.min(26, 6 + Math.floor(L * 1.4));
    for (let i = 0; i < n; i++) {
      const t = Math.random(), x = p.a.x + (p.b.x - p.a.x) * t, y = p.a.y + (p.b.y - p.a.y) * t, z = p.a.z + (p.b.z - p.a.z) * t, s = Math.random() < 0.5 ? 1 : -1;
      // matter is pushed apart perpendicular to the cut: the line is "read" through what it did to the surroundings
      g.dust.spawn(x, y, z, perp.x * s * rnd(2, 6), rnd(0.5, 3), perp.z * s * rnd(2, 6), rnd(0.4, 0.8), rnd(0.05, 0.12), 0x6a5a52, 5, 1.5);
      if (i % 2) g.glow.spawn(x, y, z, perp.x * s * rnd(3, 8), rnd(0, 2), perp.z * s * rnd(3, 8), rnd(0.18, 0.35), 0.06, i % 4 ? 0xffd2a0 : p.col, 0, 1, { kind: P_EMBER, hdr: 2.6 });
    }
    g.sparks(mid, 6, 0xffe0c0, 9, 0.05);
    if (p.scar && Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z) > 0.8) this.scar(p.a, p.b, p.col);
  }
  scar(a: THREE.Vector3, b: THREE.Vector3, col: number, life = 8) {
    const A = a.clone().setY(this.floorAt(a) + 0.05), B = b.clone().setY(this.floorAt(b) + 0.05);
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: CUT_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uTime: this.fx.timeU, uCol: { value: new THREE.Color(col) }, uPhase: { value: 1 }, uK: { value: 1 }, uSeed: { value: Math.random() * 50 }, uScar: { value: 1 } } });
    const mesh = new THREE.Mesh(this.geo, mat); mesh.frustumCulled = false; mesh.userData.noGhost = true;
    this.orient(mesh, A, B, true, 0.7); this.scene.add(mesh);
    const s: Pending = { a: A, b: B, t: 0, tele: 0, width: 0.7, col, fn: null, flat: true, mesh, mat, scar: false, flash: 0, struck: true, ttl: life };
    this.scars.push(s); if (this.scars.length > 22) this.drop(this.scars.shift()!);
  }
  private drop(p: Pending) { this.scene.remove(p.mesh); p.mat.dispose(); }

  setDomain(on: boolean, center?: THREE.Vector3, R = 10) {
    this.domeTarget = on ? 1 : 0;
    if (center) { this.dome.position.copy(center); this.dome.position.y = center.y - 0.3; this.dome.scale.setScalar(R); this.floor.position.set(center.x, center.y + 0.07, center.z); this.floor.scale.setScalar(R * 2); }
  }

  update(dt: number) {
    for (const p of this.list) {
      p.t += dt;
      if (!p.struck) {
        p.mat.uniforms.uPhase.value = 0; p.mat.uniforms.uK.value = Math.min(1, p.t / (p.tele * 0.5));
        if (p.t >= p.tele) { p.struck = true; p.flash = 0; p.mat.uniforms.uPhase.value = 1; p.fn?.(); p.fn = null; this.sever(p, 1); }
      } else {
        p.flash += dt; const k = 1 - p.flash / 0.22; p.mat.uniforms.uK.value = Math.max(0, k);
        if (k <= 0) p.ttl = -1;
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].ttl < 0) { this.drop(this.list[i]); this.list.splice(i, 1); }
    for (let i = this.scars.length - 1; i >= 0; i--) {
      const s = this.scars[i]; s.t += dt; s.mat.uniforms.uK.value = Math.max(0, 1 - s.t / s.ttl);
      if (s.t >= s.ttl) { this.drop(s); this.scars.splice(i, 1); }
    }
    this.domeK += (this.domeTarget - this.domeK) * Math.min(1, dt * (this.domeTarget ? 4 : 2.5));
    this.dome.visible = this.floor.visible = this.domeK > 0.02;
    this.domeMat.uniforms.uK.value = this.domeK; this.floorMat.uniforms.uK.value = this.domeK;
    this.dome.rotation.y += dt * 0.05;
  }
  clear() {
    this.list.forEach((p) => this.drop(p)); this.list = []; this.scars.forEach((p) => this.drop(p)); this.scars = [];
    this.domeTarget = 0; this.domeK = 0; this.dome.visible = this.floor.visible = false;
  }
  /** a long forward fissure — drawn as several staggered cuts so the ground reads as split, not as a projectile */
  fissure(from: THREE.Vector3, dir: THREE.Vector3, len: number) {
    const e = from.clone().addScaledVector(dir, len);
    this.scar(from, e, 0xff6a2a, 10);
    for (let i = 1; i < 6; i++) { const p = from.clone().addScaledVector(dir, (len * i) / 6); this.fx.glow.spawn(p.x, this.floorAt(p) + 0.1, p.z, rnd(-1, 1), rnd(4, 9), rnd(-1, 1), rnd(0.3, 0.6), 0.08, 0xff7a30, 6, 0, { kind: P_STREAK, hdr: 2.4 }); }
  }
}
