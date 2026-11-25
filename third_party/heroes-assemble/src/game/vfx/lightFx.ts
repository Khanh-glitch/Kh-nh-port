import * as THREE from 'three';
import type { Game } from '../game';
import { NOISE, UV_VS, rnd, P_STREAK, hdr } from '../fx';

// =====================================================================================
//  QUANG TỐC VFX — three distinct registers of light:
//   · MOVING light: prismatic streaks (white core, gold body, chromatic R/B fringes) whose head
//     races ahead of a shrinking tail, so every high-speed displacement reads as a continuous path.
//   · GATHERING light: converging motes, a pulsing core with fresnel shell, refraction shimmer.
//   · IMPACT light: anamorphic flare (controlled — short, horizontal, not a white-out), Mach-cone
//     rings pushed along the velocity, compressed-air streaks, scorch lines on surfaces.
// =====================================================================================

const STREAK_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const STREAK_FS = `
uniform float uA; uniform float uHead; uniform float uTail; uniform float uTime; uniform vec3 uCol; uniform float uPrism;
varying vec2 vUv;
${NOISE}
void main(){
  float s = vUv.x; float v = floor(vUv.y * 14.) / 14. + 1. / 28.;
  if (s > uHead || s < uTail) discard;
  float d = abs(v - 0.5) * 2.;
  float lead = smoothstep(uHead, uHead - 0.08, s);
  float tailK = smoothstep(uTail, uTail + 0.25, s);
  float core = pow(1. - d, 6.);
  float body = pow(1. - d, 1.6);
  float flick = 0.8 + 0.2 * vnoise(vec2(s * 30. - uTime * 40., v * 3.));
  vec3 c = vec3(1.) * core * 3.2 + uCol * body * 1.8 * flick;
  // prism fringes: red outside, blue inside the edge
  c.r += smoothstep(0.65, 0.95, d) * (1. - smoothstep(0.95, 1.0, d)) * 1.4 * uPrism;
  c.b += smoothstep(0.45, 0.7, d) * (1. - smoothstep(0.7, 0.85, d)) * 1.4 * uPrism;
  float a = (core + body * 0.8) * tailK * (0.4 + 0.6 * lead + 0.6 * (1. - lead)) * uA;
  if (a < 0.02) discard;
  gl_FragColor = vec4(c * a, 1.);
}`;
const FLARE_FS = `
uniform float uA; uniform vec3 uCol; varying vec2 vUv;
void main(){
  vec2 q = vUv - 0.5; q = floor(q * vec2(96., 24.)) / vec2(96., 24.);
  float h = exp(-abs(q.y) * 38.) * exp(-abs(q.x) * 3.4);
  float core = exp(-length(q * vec2(5., 18.)) * 9.);
  vec3 c = uCol * h * 2.6 + vec3(1.) * core * 4.;
  gl_FragColor = vec4(c * uA, 1.);
}`;
const GLYPH_FS = `
uniform float uA; uniform float uTime; varying vec2 vUv;
void main(){
  vec2 px = floor(vUv * 40.) / 40.;
  vec2 q = px - 0.5; float r = length(q) * 2.; float a = atan(q.y, q.x);
  float hex = cos(3.14159 / 6.) / cos(mod(a + uTime * 0.6, 3.14159 / 3.) - 3.14159 / 6.);
  float ring = smoothstep(0.07, 0.0, abs(r * hex - 0.8)) + smoothstep(0.05, 0.0, abs(r - 0.42)) * 0.8;
  float rays = smoothstep(0.08, 0.0, abs(sin(a * 6. - uTime * 2.))) * step(0.45, r) * step(r, 0.78) * 0.6;
  float m = max(ring, rays); if (m < 0.04) discard;
  float pulse = 0.7 + 0.3 * sin(uTime * 5.);
  gl_FragColor = vec4(vec3(1.0, 0.82, 0.3) * m * (1.6 + pulse) * uA, 1.);
}`;
const SHELL_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const SHELL_FS = `
uniform float uA; uniform float uTime; uniform vec3 uCol; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.2); float band = 0.6 + 0.4 * sin(uTime * 14. + vN.y * 10.);
  vec3 c = uCol * (f * 2.6 * band + 0.25) + vec3(1.) * pow(1. - f, 8.) * 1.6;
  gl_FragColor = vec4(c * uA, 1.); }`;

function streakGeo() {
  // two crossed quads running along +Z from 0 to 1 (uv.x = along, uv.y = across)
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (ax: [number, number, number]) => {
    const b = pos.length / 3;
    for (const [s, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { pos.push(ax[0] * (v - 0.5), ax[1] * (v - 0.5), s); uv.push(s, v); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  quad([1, 0, 0]); quad([0, 1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export interface Marker { p: THREE.Vector3; life: number; grp: THREE.Group; glyph: THREE.ShaderMaterial; gem: THREE.Mesh; dead: boolean }
interface Timed { obj: THREE.Object3D; t: number; life: number; upd: (t: number, dt: number) => void }

export class LightFX {
  markers: Marker[] = [];
  private timed: Timed[] = [];
  private sGeo = streakGeo();
  private plane = new THREE.PlaneGeometry(1, 1);
  private ringGeo = new THREE.RingGeometry(0.82, 1, 24, 1);
  private oct = new THREE.OctahedronGeometry(0.5, 0);
  private sphere = new THREE.IcosahedronGeometry(1, 2);
  constructor(public g: Game) {}
  get fx() { return this.g.fx; }
  private add(obj: THREE.Object3D, life: number, upd: Timed['upd']) { this.g.scene.add(obj); this.timed.push({ obj, t: 0, life, upd }); upd(0, 0); }
  private kill(obj: THREE.Object3D) { this.g.scene.remove(obj); obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) (m.material as THREE.Material).dispose(); }); }

  private streakMat(col: number, prism = 1) {
    return new THREE.ShaderMaterial({ vertexShader: STREAK_VS, fragmentShader: STREAK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: 1 }, uHead: { value: 1 }, uTail: { value: 0 }, uTime: this.fx.timeU, uCol: { value: hdr(col, 1) }, uPrism: { value: prism } } });
  }
  /** a light path: the head races from a to b in `travel` s, then the tail chases it for `life` s */
  streak(a: THREE.Vector3, b: THREE.Vector3, w = 0.35, life = 0.35, col = 0xffd23a, travel = 0.05, prism = 1) {
    const len = a.distanceTo(b); if (len < 0.05) return null;
    const mat = this.streakMat(col, prism);
    const m = new THREE.Mesh(this.sGeo, mat); m.position.copy(a); m.lookAt(b); m.scale.set(w, w, len); m.renderOrder = 6;
    this.add(m, travel + life, (t) => {
      mat.uniforms.uHead.value = travel > 0 ? Math.min(1, t / travel) : 1;
      const k = Math.max(0, (t - travel) / life);
      mat.uniforms.uTail.value = Math.pow(k, 0.7);
      mat.uniforms.uA.value = 1 - k * 0.6;
      m.scale.x = m.scale.y = w * (1 - k * 0.5);
    });
    return m;
  }
  /** a persistent light filament (for the Ōgi lattice) — returns a handle to brighten/detonate */
  filament(a: THREE.Vector3, b: THREE.Vector3, w = 0.18, life = 3, col = 0xffd23a) {
    const len = a.distanceTo(b);
    const mat = this.streakMat(col, 0.8);
    const m = new THREE.Mesh(this.sGeo, mat); m.position.copy(a); m.lookAt(b); m.scale.set(w, w, len); m.renderOrder = 6;
    this.add(m, life, (t) => { mat.uniforms.uHead.value = Math.min(1, t / 0.05); mat.uniforms.uA.value = (0.65 + 0.35 * Math.sin(t * 30)) * Math.min(1, (life - t) / 0.15); });
    return m;
  }
  /** a focused laser: thick core streak + scorch + impact */
  beam(a: THREE.Vector3, b: THREE.Vector3, w = 0.5) {
    this.streak(a, b, w * 2.2, 0.22, 0xffc020, 0.03, 1.2);
    this.streak(a, b, w, 0.32, 0xfff3c0, 0.03, 0.4);
    const dir = b.clone().sub(a).normalize();
    for (let i = 0; i < 10; i++) { const p = a.clone().lerp(b, Math.random()); this.fx.glow.spawn(p.x, p.y, p.z, dir.x * rnd(2, 8) + rnd(-1, 1), rnd(-1, 2), dir.z * rnd(2, 8) + rnd(-1, 1), rnd(0.2, 0.45), rnd(0.04, 0.07), Math.random() < 0.5 ? 0xffe066 : 0xffffff, 0, 2, { kind: P_STREAK, hdr: 2.8 }); }
    this.fx.light(a, 0xffd23a, 16, 0.15, 7);
  }
  /** scorch a burnt line on the ground under a light path */
  scorchLine(a: THREE.Vector3, b: THREE.Vector3, y: number) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.floor(L / 1.3));
    for (let i = 0; i <= n; i++) {
      const p = new THREE.Vector3(a.x + (b.x - a.x) * (i / n), y, a.z + (b.z - a.z) * (i / n));
      this.fx.scorch(p, 0.7, 0xffa020);
      if (i % 2 === 0) this.fx.glow.spawn(p.x, y + 0.1, p.z, rnd(-0.5, 0.5), rnd(1, 2.5), rnd(-0.5, 0.5), rnd(0.4, 0.8), 0.05, 0xffb030, 3, 1, { hdr: 2.4, heat: 0.7 });
      if (!this.g.tower && i % 2 === 0) this.g.world.tint(p.x, p.z, 0.7, 0x2a1a0a, 0.7, 0.04);
    }
  }
  /** controlled lens flare: short anamorphic streak + star */
  flare(p: THREE.Vector3, size = 1, life = 0.18, col = 0xffd23a) {
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: FLARE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uCol: { value: hdr(col, 1) } } });
    const m = new THREE.Mesh(this.plane, mat); m.position.copy(p); m.scale.set(6 * size, 1.4 * size, 1); m.renderOrder = 7;
    this.add(m, life, (t) => { if (this.fx.camera) m.quaternion.copy(this.fx.camera.quaternion); const k = t / life; mat.uniforms.uA.value = (1 - k) * (1 - k); m.scale.x = 6 * size * (0.6 + k * 0.6); });
    this.fx.star(p, col, 1.6 * size, 0.12, 4, 0xffffff);
    this.fx.light(p, col, 26 * size, 0.2, 10);
  }
  /** rings of compressed air pushed along a velocity (Mach cone) */
  machCone(p: THREE.Vector3, dir: THREE.Vector3, n = 4, power = 1, col = 0xfff0c0) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: hdr(col, 1.8), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(this.ringGeo, mat); m.quaternion.copy(q);
      const base = p.clone().addScaledVector(dir, i * 0.9 * power);
      const r0 = (0.4 + i * 0.35) * power, life = 0.22 + i * 0.05;
      this.add(m, life, (t) => { const k = t / life; m.position.copy(base).addScaledVector(dir, k * 2.4 * power); m.scale.setScalar(r0 + k * (1.6 + i * 0.5) * power); mat.opacity = 0.9 * (1 - k) * (1 - k); });
    }
    for (let i = 0; i < 12 * power; i++) { const s = rnd(8, 18); this.fx.glow.spawn(p.x, p.y, p.z, dir.x * s + rnd(-2, 2), dir.y * s + rnd(-1.5, 1.5), dir.z * s + rnd(-2, 2), rnd(0.15, 0.35), rnd(0.03, 0.06), 0xffffff, 0, 3, { kind: P_STREAK, hdr: 2.6 }); }
    this.g.post.shockAt(p, 0.5 * power, 1.4, 0.35);
  }
  /** light gathering into a point: converging motes and a growing core */
  gather(p: THREE.Vector3, n = 3, R = 2.4, col = 0xffd23a) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), e = rnd(-0.8, 0.8), r = R * rnd(0.6, 1);
      const o = new THREE.Vector3(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
      this.fx.glow.spawn(p.x + o.x, p.y + o.y, p.z + o.z, -o.x * 3.2, -o.y * 3.2, -o.z * 3.2, 0.3, rnd(0.04, 0.07), Math.random() < 0.4 ? 0xffffff : col, 0, 0, { kind: P_STREAK, hdr: 2.8 });
    }
  }
  /** fresnel energy shell (charging core or nova) — caller drives scale/alpha via the returned object */
  shell(col = 0xffd23a) {
    const mat = new THREE.ShaderMaterial({ vertexShader: SHELL_VS, fragmentShader: SHELL_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uTime: this.fx.timeU, uCol: { value: hdr(col, 1) } } });
    const m = new THREE.Mesh(this.sphere, mat); m.renderOrder = 6;
    this.g.scene.add(m);
    return m;
  }
  disposeObj(o: THREE.Object3D) { this.kill(o); }
  /** a blade of condensed light held in the hand (runs along local +Z); caller owns it */
  bladeMesh(len = 1.7, w = 0.32) {
    const mat = this.streakMat(0xffd23a, 1);
    const m = new THREE.Mesh(this.sGeo, mat); m.scale.set(w, w, len); m.position.z = 0.1; m.renderOrder = 6;
    m.userData.mat = mat;
    return m;
  }
  /** a sphere of light that swells and bursts */
  burst(c: THREE.Vector3, R: number, life = 0.45) {
    const m = this.shell(0xffd23a);
    m.position.copy(c);
    const mat = m.material as THREE.ShaderMaterial;
    this.g.scene.remove(m);
    this.add(m, life, (t) => { const k = t / life; m.scale.setScalar(R * (0.2 + 0.8 * Math.pow(k, 0.4))); mat.uniforms.uA.value = (1 - k) * 1.4; });
    this.fx.sphereBurst(c, R * 0.8, 0xfff2b8, 0.3, 2.4);
    this.fx.ring(c.clone().setY(c.y - 0.9), R * 1.6, 0xffd23a, 0.45);
    this.flare(c, 1.4 + R * 0.25, 0.25);
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), e = rnd(-0.3, 1.2), s = rnd(6, 16); this.fx.glow.spawn(c.x, c.y, c.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rnd(0.3, 0.6), rnd(0.04, 0.08), Math.random() < 0.5 ? 0xffe066 : 0xffffff, 6, 2, { kind: P_STREAK, hdr: 3 }); }
    this.g.post.shockAt(c, 0.9, 1.3, 0.5);
  }

  // ---------------------------------------------------------------- markers (Quang Ấn)
  addMarker(p: THREE.Vector3, life = 10) {
    if (this.markers.length >= 4) this.removeMarker(this.markers[0], false);
    const grp = new THREE.Group(); grp.position.copy(p);
    const glyph = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: GLYPH_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uTime: this.fx.timeU } });
    const gm = new THREE.Mesh(this.plane, glyph); gm.rotation.x = -Math.PI / 2; gm.position.y = 0.06; gm.scale.setScalar(1.8); gm.renderOrder = 4; grp.add(gm);
    const gem = new THREE.Mesh(this.oct, new THREE.MeshBasicMaterial({ color: hdr(0xffe066, 2.2), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    gem.scale.set(0.35, 0.6, 0.35); gem.position.y = 1.0; grp.add(gem);
    const core = new THREE.Mesh(this.oct, new THREE.MeshBasicMaterial({ color: hdr(0xffffff, 3), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    core.scale.setScalar(0.4); gem.add(core);
    const pillar = new THREE.Mesh(this.sGeo, this.streakMat(0xffd23a, 0.5)); pillar.position.y = 0.05; pillar.rotation.x = -Math.PI / 2; pillar.scale.set(0.12, 0.12, 2.2);
    grp.add(pillar);
    this.g.scene.add(grp);
    const mk: Marker = { p: p.clone(), life, grp, glyph, gem, dead: false };
    this.markers.push(mk);
    this.flare(p.clone().setY(p.y + 1), 0.5, 0.15);
    return mk;
  }
  removeMarker(m: Marker, flash = true) {
    if (m.dead) return; m.dead = true;
    if (flash) { this.flare(m.p.clone().setY(m.p.y + 1), 0.6, 0.15); this.fx.sparks(m.p.clone().setY(m.p.y + 1), 10, 0xffe066, 8); }
    this.kill(m.grp); this.markers.splice(this.markers.indexOf(m), 1);
  }

  update(dt: number) {
    for (const m of [...this.markers]) {
      m.life -= dt;
      m.glyph.uniforms.uA.value = Math.min(1, m.glyph.uniforms.uA.value + dt * 4) * Math.min(1, m.life / 0.8);
      m.gem.rotation.y += dt * 2.4; m.gem.position.y = 1.0 + Math.sin(this.g.time * 3 + m.p.x) * 0.1;
      if (dt > 0 && Math.random() < dt * 6) this.fx.glow.spawn(m.p.x + rnd(-0.4, 0.4), m.p.y + rnd(0.2, 1.6), m.p.z + rnd(-0.4, 0.4), 0, rnd(0.5, 1.4), 0, 0.6, 0.04, 0xffe8a0, 0, 1, { hdr: 2.4 });
      if (m.life <= 0) this.removeMarker(m, false);
    }
    for (let i = this.timed.length - 1; i >= 0; i--) { const it = this.timed[i]; it.t += dt; it.upd(it.t, dt); if (it.t >= it.life) { this.kill(it.obj); this.timed.splice(i, 1); } }
  }
  clear() {
    for (const m of [...this.markers]) this.removeMarker(m, false);
    for (const it of this.timed) this.kill(it.obj);
    this.timed = [];
  }
}

/** an optical clone: the fighter's own rig rendered as pure light, animated independently */
export class LightClone {
  root: THREE.Group; rig: import('../rig').Rig; mat: THREE.MeshBasicMaterial;
  t = 0; life = 0; active = false; fired = false;
  pos = new THREE.Vector3(); yaw = 0;
  constructor(scene: THREE.Scene, build: () => { rig: import('../rig').Rig; aura: THREE.Mesh }) {
    const m = build();
    m.aura.visible = false;
    this.rig = m.rig; this.root = m.rig.root;
    this.mat = new THREE.MeshBasicMaterial({ color: hdr(0xffe9a0, 1.6), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    this.root.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh && mesh !== m.aura) { mesh.material = this.mat; mesh.castShadow = false; mesh.receiveShadow = false; } });
    this.root.visible = false;
    scene.add(this.root);
  }
  dispose(scene: THREE.Scene) { scene.remove(this.root); this.mat.dispose(); }
}
