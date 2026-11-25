import * as THREE from 'three';
import type { Game } from '../game';
import { NOISE, UV_VS, rnd, P_STREAK } from '../fx';

// =====================================================================================
//  BĂNG VỰC VFX — procedural crystallisation tuned for the 3D pixel-art renderer.
//  · CRYSTAL: flat facet normals from screen derivatives, depth tint, fresnel rim, specular
//    glints, internal fracture planes and a sweeping caustic — every ice object uses it.
//  · FIELD: Voronoi frost sheet on the ground with a dendritic growth front that spreads out
//    from the point of contact, crack lines along cell borders and pixel-quantised sparkle.
//  · Physical moments: crystals erupt with overshoot, freeze blocks grow around bodies,
//    shatter into voxel shards + cold mist + sparkles that settle on the ground.
// =====================================================================================

const CRYSTAL_VS = `
varying vec3 vW; varying vec3 vL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const CRYSTAL_FS = `
uniform float uA; uniform float uTime; uniform float uSeed; uniform float uCrack; uniform float uGlow; uniform float uCut; uniform float uLen; uniform float uStage; uniform float uVeil;
varying vec3 vW; varying vec3 vL;
${NOISE}
void main(){
  if (uCut < 1.0 && vL.y > uCut * uLen) discard;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  float fres = pow(1. - abs(dot(N, V)), 2.0);
  vec3 L = normalize(vec3(0.35, 0.9, 0.25));
  float spec = pow(max(0., dot(reflect(-L, N), V)), 28.);
  float facet = fract(sin(dot(floor(N * 3.7 + uSeed), vec3(12.9, 78.2, 37.7))) * 43758.5);
  vec3 deep = vec3(0.06, 0.32, 0.62), mid = vec3(0.42, 0.84, 1.0), rim = vec3(0.92, 0.99, 1.0);
  vec3 c = mix(deep, mid, 0.25 + 0.55 * facet);
  c = mix(c, rim, fres * 0.9);
  c += spec * vec3(2.6, 2.8, 3.0);
  float n = vnoise(vL.xy * 5. + uSeed) + vnoise(vL.zy * 5. - uSeed * 1.3);
  float crack = 1. - smoothstep(0.0, 0.06, abs(n - 1.0));
  c += crack * uCrack * vec3(1.4, 1.8, 2.2);
  float sweep = smoothstep(0.965, 1., sin(vW.y * 2.2 + vW.x * 1.3 + vW.z * 0.7 - uTime * 2.4 + uSeed));
  c += sweep * vec3(1.6, 1.9, 2.2);
  if (uCut < 1.0) c += smoothstep(uCut * uLen - 0.12, uCut * uLen, vL.y) * vec3(2.5, 3.0, 3.2);
  c += uGlow * vec3(0.5, 1.1, 1.6);
  float a = clamp((0.5 + fres * 0.45 + spec * 0.4 + crack * uCrack * 0.3) * uA, 0., 1.);
  gl_FragColor = vec4(c, a * (1. - uStage*uVeil));
}`;

const FIELD_FS = `
uniform float uA; uniform float uGrow; uniform float uTime; uniform float uSeed; uniform float uMelt;
varying vec2 vUv;
${NOISE}
vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
vec3 voro(vec2 x){ vec2 n = floor(x), f = fract(x); float F1 = 8., F2 = 8.; vec2 id = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = h22(n + g + uSeed); vec2 r = g + o - f; float d = dot(r, r);
    if (d < F1) { F2 = F1; F1 = d; id = n + g; } else if (d < F2) F2 = d; }
  return vec3(sqrt(F2) - sqrt(F1), h21(id + uSeed), sqrt(F1)); }
void main(){
  vec2 px = floor(vUv * 88.) / 88.;
  vec2 q = px - 0.5; float r = length(q) * 2.; float a = atan(q.y, q.x);
  float jag = 0.82 + 0.12 * vnoise(vec2(a * 4.5 + uSeed, uSeed)) + 0.06 * abs(sin(a * 9. + uSeed));
  float front = uGrow * jag;
  if (r > front || r > 1.0) discard;
  vec3 v = voro(px * 8.5);
  float edge = 1. - smoothstep(0.0, 0.07, v.x);
  float nearFront = smoothstep(front - 0.14, front, r);
  float outer = smoothstep(0.78, 1.0, r / max(0.001, jag));
  vec3 deep = vec3(0.30, 0.66, 0.92), pale = vec3(0.78, 0.94, 1.0);
  vec3 c = mix(deep, pale, 0.25 + 0.5 * v.y);
  c = mix(c, vec3(0.95, 1.0, 1.0), edge * 0.85);
  float sheen = smoothstep(0.92, 1.0, sin((px.x + px.y) * 7. - uTime * 0.9 + uSeed));
  c += sheen * vec3(0.7, 0.9, 1.1);
  float tw = step(0.993, h21(floor(px * 88.) + floor(uTime * 5. + uSeed)));
  c += tw * vec3(2.6, 3.0, 3.4);
  c += nearFront * vec3(1.6, 2.0, 2.3) * (1. - uMelt);
  c = mix(c, vec3(1.), outer * 0.55);
  float alpha = (0.42 + edge * 0.38 + nearFront * 0.3 + outer * 0.25 + tw * 0.4) * uA;
  alpha *= 1. - uMelt * smoothstep(0.2, 1.0, vnoise(px * 14. + uSeed) + r * 0.6);
  gl_FragColor = vec4(c, clamp(alpha, 0., 0.92));
}`;

const GLYPH_FS = `
uniform float uA; uniform float uTime; uniform float uArm;
varying vec2 vUv;
void main(){
  vec2 px = floor(vUv * 48.) / 48.;
  vec2 q = px - 0.5; float r = length(q) * 2.; float a = atan(q.y, q.x);
  float ring = smoothstep(0.08, 0.0, abs(r - 0.86)) + smoothstep(0.05, 0.0, abs(r - 0.62)) * 0.7;
  float arms = smoothstep(0.06, 0.0, abs(sin(a * 3.))) * step(r, 0.82) * step(0.12, r);
  float twig = smoothstep(0.05, 0.0, abs(sin(a * 6. + 0.5))) * step(0.45, r) * step(r, 0.62);
  float m = max(ring, max(arms, twig * 0.8));
  if (m < 0.05) discard;
  float pulse = 0.6 + 0.4 * sin(uTime * (uArm > 0.5 ? 6. : 2.));
  vec3 c = vec3(0.5, 0.95, 1.4) * (1.2 + pulse * 1.4 * uArm);
  gl_FragColor = vec4(c * m * uA, 1.);
}`;

const WAVE_FS = `
uniform float uA; uniform float uK; uniform float uTime; uniform float uSeed;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 px = floor(vUv * 96.) / 96.;
  vec2 q = px - 0.5; float r = length(q) * 2.; float a = atan(q.y, q.x);
  float fr = uK * (0.92 + 0.08 * vnoise(vec2(a * 6. + uSeed, uTime)));
  float band = smoothstep(0.16, 0.0, abs(r - fr));
  float inner = step(r, fr) * (1. - uK) * 0.4;
  if (band + inner < 0.02) discard;
  vec3 c = vec3(0.6, 1.0, 1.5) * band * 2.4 + vec3(0.8, 0.95, 1.1) * inner;
  gl_FragColor = vec4(c * uA, 1.);
}`;

export interface IceField { x: number; y: number; z: number; r: number; life: number; max: number; grow: number; growT: number; mesh: THREE.Mesh; mat: THREE.ShaderMaterial }
export interface IceWall { c: THREE.Vector3; along: THREE.Vector3; half: number; thick: number; height: number; life: number; max: number; grp: THREE.Group; mats: THREE.ShaderMaterial[]; rise: number; dead: boolean }
export interface IceTrap { p: THREE.Vector3; armT: number; life: number; grp: THREE.Group; mat: THREE.ShaderMaterial; crystals: THREE.ShaderMaterial; dead: boolean }
interface Timed { obj: THREE.Object3D; t: number; life: number; upd: (t: number, dt: number) => void; end?: () => void }

const SHARD_COLS = [0xdff7ff, 0xa8e6ff, 0x7fd4ff, 0xf4fdff, 0x5fc3f0];

export class IceFX {
  fields: IceField[] = [];
  walls: IceWall[] = [];
  traps: IceTrap[] = [];
  private timed: Timed[] = [];
  private plane = new THREE.PlaneGeometry(1, 1);
  private cone = new THREE.ConeGeometry(0.5, 1, 5, 1);
  private hex = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1);
  private oct = new THREE.OctahedronGeometry(0.5, 0);
  constructor(public g: Game) {
    this.cone.translate(0, 0.5, 0); this.hex.translate(0, 0.5, 0);
  }
  get fx() { return this.g.fx; }

  // ---------------------------------------------------------------- materials
  crystalMat(opts: { a?: number; crack?: number; glow?: number; len?: number; veil?: number } = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_VS, fragmentShader: CRYSTAL_FS, transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { uA: { value: opts.a ?? 1 }, uTime: this.fx.timeU, uSeed: { value: Math.random() * 30 }, uCrack: { value: opts.crack ?? 0.35 }, uGlow: { value: opts.glow ?? 0 }, uCut: { value: 1 }, uLen: { value: opts.len ?? 1 }, uStage: this.fx.stageClarity, uVeil: { value: opts.veil ?? 0 } },
    });
  }
  private add(obj: THREE.Object3D, life: number, upd: Timed['upd'], end?: () => void) { this.g.scene.add(obj); this.timed.push({ obj, t: 0, life, upd, end }); }
  private kill(obj: THREE.Object3D) {
    this.g.scene.remove(obj);
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) (m.material as THREE.Material).dispose(); });
  }

  // ---------------------------------------------------------------- particles
  /** voxel ice shards + sparkles flying out of a point */
  shards(p: THREE.Vector3, n = 14, power = 1, up = 1) {
    const fx = this.fx;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), s = rnd(2, 7) * power;
      fx.dust.spawn(p.x + rnd(-0.2, 0.2), p.y + rnd(-0.1, 0.3), p.z + rnd(-0.2, 0.2), Math.cos(a) * s, rnd(2, 7) * power * up, Math.sin(a) * s, rnd(0.5, 1.1), rnd(0.06, 0.2) * Math.min(1.6, power), SHARD_COLS[i % 5], 18, 0.6);
    }
    for (let i = 0; i < n * 0.8; i++) {
      const a = rnd(0, 6.28), s = rnd(3, 10) * power;
      fx.glow.spawn(p.x, p.y + 0.2, p.z, Math.cos(a) * s, rnd(1, 6) * power, Math.sin(a) * s, rnd(0.25, 0.6), rnd(0.04, 0.08), i % 2 ? 0xbff2ff : 0xffffff, 10, 1.5, { kind: P_STREAK, hdr: 2.6 });
    }
  }
  /** low-temperature mist: heavy voxel fog that rolls along the ground */
  mist(p: THREE.Vector3, n = 6, R = 1, up = 0.4) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.28), rr = rnd(0, R);
      this.fx.dust.spawn(p.x + Math.cos(a) * rr, p.y + rnd(0, 0.4), p.z + Math.sin(a) * rr, Math.cos(a) * rnd(0.3, 1.4), rnd(0.05, up), Math.sin(a) * rnd(0.3, 1.4), rnd(0.9, 1.7), rnd(0.22, 0.5), i % 3 ? 0xe6f7ff : 0xc4e9ff, -0.15, 1.6);
    }
  }
  /** glittering diamond dust that hangs in the air */
  sparkle(p: THREE.Vector3, n = 6, R = 1.2) {
    for (let i = 0; i < n; i++) this.fx.glow.spawn(p.x + rnd(-R, R), p.y + rnd(0, R * 1.4), p.z + rnd(-R, R), rnd(-0.3, 0.3), rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(0.6, 1.3), rnd(0.03, 0.06), Math.random() < 0.5 ? 0xffffff : 0xa8ecff, -0.3, 1.2, { hdr: 2.8 });
  }
  /** a breath of freezing air pushed along `dir` */
  breath(p: THREE.Vector3, dir: THREE.Vector3, n = 10, speed = 6) {
    for (let i = 0; i < n; i++) {
      const s = speed * rnd(0.5, 1.2);
      this.fx.dust.spawn(p.x, p.y, p.z, dir.x * s + rnd(-1, 1), rnd(-0.3, 0.6), dir.z * s + rnd(-1, 1), rnd(0.5, 1.0), rnd(0.12, 0.32), i % 2 ? 0xeaf8ff : 0xbfe7ff, -0.2, 2.6);
      if (i % 2 === 0) this.fx.glow.spawn(p.x, p.y, p.z, dir.x * s * 1.3, rnd(-0.5, 0.8), dir.z * s * 1.3, rnd(0.3, 0.6), 0.05, 0xd8f8ff, 0, 2, { kind: P_STREAK, hdr: 2.4 });
    }
  }

  // ---------------------------------------------------------------- frozen ground
  addField(x: number, z: number, r: number, life = 9, y = 0, growT = 0.35) {
    // merge into an existing sheet covering the same spot instead of stacking
    for (const f of this.fields) if (Math.hypot(f.x - x, f.z - z) < f.r * 0.35 && r <= f.r * 1.1 && Math.abs(f.y - y) < 0.5) { f.life = Math.max(f.life, life); f.max = Math.max(f.max, f.life); return f; }
    if (this.fields.length >= 14) this.removeField(this.fields[0]);
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: FIELD_FS, transparent: true, depthWrite: false,
      uniforms: { uA: { value: 1 }, uGrow: { value: 0 }, uTime: this.fx.timeU, uSeed: { value: Math.random() * 40 }, uMelt: { value: 0 } } });
    const mesh = new THREE.Mesh(this.plane, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.random() * 6;
    mesh.position.set(x, y + 0.05 + (this.fields.length % 6) * 0.005, z); mesh.scale.setScalar(r * 2); mesh.renderOrder = 3;
    this.g.scene.add(mesh);
    const f: IceField = { x, y, z, r, life, max: life, grow: 0, growT, mesh, mat };
    this.fields.push(f);
    if (!this.g.tower) { this.g.world.tint(x, z, r * 1.35, 0xcfeeff, 0.75, 0.018); this.g.world.tint(x, z, r * 0.8, 0xeaf9ff, 0.9, 0.022); }
    this.mist(new THREE.Vector3(x, y, z), Math.min(14, 3 + Math.round(r * 2)), r * 0.8, 0.3);
    return f;
  }
  removeField(f: IceField) { this.g.scene.remove(f.mesh); f.mat.dispose(); const k = this.fields.indexOf(f); if (k >= 0) this.fields.splice(k, 1); }
  /** the live ice sheet under a point (grown to cover it), if any */
  fieldAt(p: THREE.Vector3, pad = 0): IceField | null {
    for (const f of this.fields) if (f.life > 0.3 && Math.abs(p.y - f.y) < 0.7 && Math.hypot(p.x - f.x, p.z - f.z) < f.r * f.grow * 0.88 + pad) return f;
    return null;
  }
  iceCover(p: THREE.Vector3, R: number) { let n = 0; for (const f of this.fields) if (Math.hypot(p.x - f.x, p.z - f.z) < R + f.r) n += f.r; return n; }

  // ---------------------------------------------------------------- crystal formations
  /** a cluster of crystal spikes erupting out of the ground (overshoot, hold, shatter) */
  spikes(p: THREE.Vector3, h = 2.2, n = 5, life = 1.1, spread = 0.7, delay = 0, veil = 0) {
    const grp = new THREE.Group(); grp.position.copy(p);
    const mat = this.crystalMat({ crack: 0.5, glow: 0.25, veil });
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i === 0 ? this.cone : (i % 2 ? this.cone : this.oct), mat);
      const a = (i / n) * 6.28 + rnd(-0.4, 0.4), rr = i === 0 ? 0 : rnd(0.2, spread);
      const hh = i === 0 ? h : h * rnd(0.35, 0.75), w = (i === 0 ? 0.55 : rnd(0.25, 0.45)) * Math.max(0.6, h / 2.2);
      m.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      m.rotation.set(Math.sin(a) * rr * 0.6, rnd(0, 6), -Math.cos(a) * rr * 0.6);
      m.scale.set(w, hh, w); m.userData.h = hh;
      grp.add(m);
    }
    grp.scale.set(1, 0.001, 1);
    let burst = false;
    this.add(grp, life + delay, (t) => {
      const k = t - delay;
      if (k < 0) { grp.visible = false; return; }
      grp.visible = true;
      if (!burst) { burst = true; this.shards(p.clone().setY(p.y + 0.2), 8, 0.7); this.mist(p, 3, 0.6); this.fx.light(p.clone().setY(p.y + 1), 0x9feaff, 10, 0.2, 7); }
      const e = Math.min(1, k / 0.09);
      grp.scale.y = k < 0.09 ? e * 1.18 : 1 + 0.18 * Math.max(0, 1 - (k - 0.09) / 0.1);
      mat.uniforms.uGlow.value = Math.max(0, 0.9 - k * 3);
      if (k > life - 0.18) mat.uniforms.uA.value = Math.max(0, (life - k) / 0.18);
    }, () => { this.shards(p.clone().setY(p.y + h * 0.4), 6, 0.5); });
    return grp;
  }
  /** a slanted row of crystals growing out of the body or a fist — generic "freeze spreading" accent */
  creep(from: THREE.Vector3, dir: THREE.Vector3, len: number, n = 6, h = 0.9, life = 1.0) {
    for (let i = 0; i < n; i++) {
      const s = (i + 1) / n, p = from.clone().addScaledVector(dir, len * s);
      p.x += rnd(-0.3, 0.3); p.z += rnd(-0.3, 0.3);
      this.spikes(p, h * (1.2 - s * 0.5) * rnd(0.7, 1.1), 3, life, 0.35, s * 0.12);
    }
  }
  /** a wall of hexagonal ice columns that rises out of the ground — blocks movement */
  wall(c: THREE.Vector3, along: THREE.Vector3, len = 6, h = 2.8, life = 6.5) {
    if (this.walls.length >= 3) this.shatterWall(this.walls[0]);
    const grp = new THREE.Group(); grp.position.copy(c); grp.rotation.y = Math.atan2(along.x, along.z) + Math.PI / 2;
    const mats: THREE.ShaderMaterial[] = [];
    const cols = Math.max(4, Math.round(len / 0.75));
    for (let i = 0; i < cols; i++) {
      const mat = this.crystalMat({ crack: 0.6, glow: 0.6 }); mats.push(mat);
      const m = new THREE.Mesh(this.hex, mat);
      const s = (i / (cols - 1) - 0.5) * len;
      const hh = h * (0.75 + 0.25 * Math.cos((i / (cols - 1) - 0.5) * 2.4)) * rnd(0.85, 1.1);
      m.position.set(s, -0.1, rnd(-0.12, 0.12)); m.scale.set(rnd(0.7, 0.95), hh, rnd(0.7, 0.95)); m.rotation.set(rnd(-0.1, 0.1), rnd(0, 1), rnd(-0.12, 0.12));
      m.userData.h = hh; m.userData.d = Math.abs(s) / len;
      grp.add(m);
      if (i % 2 === 0) { const sp = new THREE.Mesh(this.cone, mat); sp.position.set(s + rnd(-0.2, 0.2), hh * 0.85, rnd(-0.1, 0.1)); sp.scale.set(0.4, hh * 0.45, 0.4); sp.rotation.z = rnd(-0.3, 0.3); grp.add(sp); }
    }
    this.g.scene.add(grp);
    const w: IceWall = { c: c.clone(), along: along.clone().setY(0).normalize(), half: len / 2, thick: 0.55, height: h, life, max: life, grp, mats, rise: 0, dead: false };
    this.walls.push(w);
    this.addField(c.x, c.z, len * 0.55, life, c.y, 0.25);
    for (let i = 0; i < 6; i++) this.shards(c.clone().addScaledVector(w.along, (i / 5 - 0.5) * len), 4, 0.8);
    this.g.shake(0.4); this.fx.light(c.clone().setY(c.y + 1.5), 0x9feaff, 22, 0.3, 10);
    return w;
  }
  shatterWall(w: IceWall) {
    if (w.dead) return; w.dead = true;
    for (let i = 0; i < 7; i++) { const p = w.c.clone().addScaledVector(w.along, (i / 6 - 0.5) * w.half * 2).setY(w.c.y + rnd(0.4, 2.2)); this.shards(p, 9, 1.2); }
    this.mist(w.c, 10, w.half, 0.6); this.sparkle(w.c.clone().setY(w.c.y + 1), 14, w.half);
    this.kill(w.grp); this.walls.splice(this.walls.indexOf(w), 1);
  }
  /** Clip the projectile segment in wall-local coordinates, so fast shots cannot tunnel through. */
  projectileImpact(from: THREE.Vector3, to: THREE.Vector3, hit: THREE.Vector3) {
    for (const w of this.walls) {
      if (w.rise < 0.5) continue;
      let lo = 0, hi = 1;
      const clip = (a: number, b: number, min: number, max: number) => {
        const d = b - a;
        if (Math.abs(d) < 1e-6) return a >= min && a <= max;
        const t0 = (min - a) / d, t1 = (max - a) / d;
        lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
        return lo <= hi;
      };
      const ax = w.along.x, az = w.along.z, x = from.x - w.c.x, z = from.z - w.c.z;
      const tx = to.x - w.c.x, tz = to.z - w.c.z, half = w.half + 0.3, width = w.thick + 0.3;
      if (clip(x * ax + z * az, tx * ax + tz * az, -half, half) &&
          clip(-x * az + z * ax, -tx * az + tz * ax, -width, width) &&
          clip(from.y - w.c.y, to.y - w.c.y, -0.25, w.height * w.rise + 0.3)) {
        hit.lerpVectors(from, to, lo);
        return true;
      }
    }
    return false;
  }
  /** Push a body out of every standing wall; returns true if it touched one. */
  collideWalls(p: THREE.Vector3, r: number, vel?: THREE.Vector3) {
    let hit = false;
    for (const w of this.walls) {
      if (w.rise < 0.5) continue;
      const rx = p.x - w.c.x, rz = p.z - w.c.z;
      const a = rx * w.along.x + rz * w.along.z;
      if (Math.abs(a) > w.half + r) continue;
      const nx = -w.along.z, nz = w.along.x;
      const d = rx * nx + rz * nz, lim = w.thick + r;
      if (Math.abs(d) < lim && Math.abs(p.y - w.c.y) < 2.6) {
        const s = d >= 0 ? 1 : -1, push = lim - Math.abs(d);
        p.x += nx * push * s; p.z += nz * push * s; hit = true;
        if (vel) { const vn = vel.x * nx + vel.z * nz; if (vn * s < 0) { vel.x -= nx * vn; vel.z -= nz * vn; } }
      }
    }
    return hit;
  }
  wallNear(p: THREE.Vector3, R: number) {
    for (const w of this.walls) { const rx = p.x - w.c.x, rz = p.z - w.c.z, a = rx * w.along.x + rz * w.along.z; if (Math.abs(a) < w.half + R && Math.abs(rx * -w.along.z + rz * w.along.x) < R) return w; }
    return null;
  }

  // ---------------------------------------------------------------- traps
  trap(p: THREE.Vector3, life = 12) {
    if (this.traps.length >= 3) this.removeTrap(this.traps[0]);
    const grp = new THREE.Group(); grp.position.copy(p);
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: GLYPH_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uTime: this.fx.timeU, uArm: { value: 0 } } });
    const glyph = new THREE.Mesh(this.plane, mat); glyph.rotation.x = -Math.PI / 2; glyph.position.y = 0.07; glyph.scale.setScalar(2.6); glyph.renderOrder = 4;
    grp.add(glyph);
    const crystals = this.crystalMat({ crack: 0.4, glow: 0.5 });
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(this.oct, crystals); const a = (i / 3) * 6.28; m.position.set(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95); m.scale.set(0.18, 0.35, 0.18); grp.add(m); }
    this.g.scene.add(grp);
    const t: IceTrap = { p: p.clone(), armT: 0.55, life, grp, mat, crystals, dead: false };
    this.traps.push(t);
    this.mist(p, 4, 0.8); this.sparkle(p, 6, 0.8);
    return t;
  }
  removeTrap(t: IceTrap) { if (t.dead) return; t.dead = true; this.kill(t.grp); this.traps.splice(this.traps.indexOf(t), 1); }

  // ---------------------------------------------------------------- bodies
  /** a block of ice encasing a body; caller moves it / shatters it */
  block(h = 2.2, R = 0.85) {
    const grp = new THREE.Group();
    const mat = this.crystalMat({ crack: 0.55, glow: 0.8, a: 0.92 });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(i < 4 ? this.hex : this.cone, mat);
      const a = (i / 7) * 6.28, rr = i === 0 ? 0 : R * rnd(0.45, 0.75);
      const hh = (i === 0 ? h : h * rnd(0.55, 0.95));
      m.position.set(Math.cos(a) * rr, -0.05, Math.sin(a) * rr); m.scale.set(R * rnd(0.9, 1.3), hh, R * rnd(0.9, 1.3)); m.rotation.set(rnd(-0.15, 0.15), rnd(0, 6), rnd(-0.15, 0.15));
      grp.add(m);
    }
    grp.userData.mat = mat;
    this.g.scene.add(grp);
    return grp;
  }
  removeBlock(grp: THREE.Group, shatter: boolean) {
    const p = grp.position.clone();
    if (shatter) { this.shards(p.clone().setY(p.y + 1), 26, 1.5); this.shards(p.clone().setY(p.y + 0.4), 14, 1); this.mist(p, 10, 1.4, 0.7); this.sparkle(p, 16, 1.2); this.fx.light(p.clone().setY(p.y + 1.2), 0xbff2ff, 36, 0.3, 10); }
    else { this.shards(p.clone().setY(p.y + 1), 10, 0.6); this.mist(p, 5, 1); }
    this.kill(grp);
  }

  // ---------------------------------------------------------------- weapons / projectiles
  /** an ice weapon grown in the hand. Local +Y runs from the grip to the tip. */
  weapon(kind: 'lance' | 'saber' | 'axe' | 'claw') {
    const len = kind === 'lance' ? 3.4 : kind === 'saber' ? 2.2 : kind === 'axe' ? 2.0 : 0.6;
    const mat = this.crystalMat({ crack: 0.6, glow: 0.3, len }); mat.uniforms.uCut.value = 0;
    const grp = new THREE.Group();
    const piece = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz; grp.add(m); return m; };
    if (kind === 'lance') { piece(this.hex, 0, -0.4, 0, 0.12, 2.9, 0.12); piece(this.cone, 0, 2.45, 0, 0.3, 0.95, 0.3); piece(this.oct, 0, 0.1, 0, 0.3, 0.3, 0.3); }
    else if (kind === 'saber') { piece(this.hex, 0, -0.15, 0, 0.1, 0.4, 0.1); piece(this.oct, 0, 0.25, 0, 0.42, 0.12, 0.2); piece(this.hex, 0, 0.3, 0, 0.16, 1.55, 0.04); piece(this.cone, 0, 1.85, 0, 0.16, 0.4, 0.05); }
    else if (kind === 'axe') { piece(this.hex, 0, -0.3, 0, 0.11, 2.1, 0.11); piece(this.cone, 0.35, 1.45, 0, 0.55, 0.8, 0.12, -1.57); piece(this.cone, -0.25, 1.45, 0, 0.35, 0.45, 0.12, 1.57); piece(this.cone, 0, 1.8, 0, 0.18, 0.4, 0.18); }
    else { for (let i = 0; i < 3; i++) piece(this.cone, (i - 1) * 0.09, 0.0, 0.05, 0.08, 0.55, 0.08, (i - 1) * 0.15); }
    grp.userData.mat = mat; grp.userData.len = len;
    return grp;
  }
  icicle(size = 1) {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(this.cone, this.crystalMat({ crack: 0.3, glow: 0.4 }));
    m.rotation.x = Math.PI / 2; m.position.z = -0.6 * size; m.scale.set(0.22 * size, 1.3 * size, 0.22 * size);
    grp.add(m); this.g.scene.add(grp);
    return grp;
  }
  disposeObj(o: THREE.Object3D) { this.kill(o); }

  // ---------------------------------------------------------------- waves
  /** a ground-level freezing shockwave with a crystalline frontier */
  frostWave(c: THREE.Vector3, R: number, life = 0.55) {
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: WAVE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uK: { value: 0 }, uTime: this.fx.timeU, uSeed: { value: Math.random() * 20 } } });
    const m = new THREE.Mesh(this.plane, mat); m.rotation.x = -Math.PI / 2; m.position.copy(c).setY(c.y + 0.12); m.scale.setScalar(R * 2.1); m.renderOrder = 5;
    this.add(m, life, (t) => { const k = t / life; mat.uniforms.uK.value = 1 - Math.pow(1 - k, 3); mat.uniforms.uA.value = 1 - k * k; });
    this.g.post.shockAt(c.clone().setY(c.y + 0.4), 0.6, 1.1, 0.5);
  }
  /** cold flash at the instant of contact — white crystal star, rings, breath */
  contact(p: THREE.Vector3, dir: THREE.Vector3, power = 1) {
    const fx = this.fx;
    fx.star(p, 0xbff2ff, 1.4 + power * 1.6, 0.14, 6, 0xffffff);
    fx.sparks(p, Math.round(6 + power * 8), 0xd8f8ff, 7 + power * 4, 0.07);
    this.breath(p, dir, Math.round(4 + power * 6), 4 + power * 5);
    this.shards(p, Math.round(4 + power * 8), 0.5 + power * 0.6);
    fx.light(p, 0x9feaff, 10 + power * 22, 0.22, 8);
    if (power > 0.7) this.g.post.shockAt(p, 0.4 * power, 1.1, 0.4);
  }

  // ---------------------------------------------------------------- lifecycle
  update(dt: number) {
    for (const f of [...this.fields]) {
      if (dt > 0) f.life -= dt;
      f.grow = Math.min(1, f.grow + dt / Math.max(0.05, f.growT));
      f.mat.uniforms.uGrow.value = 1 - Math.pow(1 - f.grow, 2.4);
      f.mat.uniforms.uMelt.value = Math.max(0, 1 - f.life / 1.4);
      if (f.life <= 0) { this.removeField(f); continue; }
      if (dt > 0 && Math.random() < dt * 1.2 * f.r) this.sparkle(new THREE.Vector3(f.x + rnd(-f.r, f.r) * 0.7, f.y, f.z + rnd(-f.r, f.r) * 0.7), 1, 0.2);
      if (dt > 0 && Math.random() < dt * 0.35 * f.r) this.mist(new THREE.Vector3(f.x + rnd(-f.r, f.r) * 0.6, f.y, f.z + rnd(-f.r, f.r) * 0.6), 1, 0.3, 0.15);
    }
    for (const w of [...this.walls]) {
      if (dt > 0) w.life -= dt;
      w.rise = Math.min(1, w.rise + dt / 0.22);
      w.grp.children.forEach((m) => { const d = (m.userData.d ?? 0) as number; const k = THREE.MathUtils.clamp((w.rise - d * 0.4) / 0.6, 0, 1); m.scale.y = Math.max(0.001, ((m.userData.h as number) ?? 1) * (k < 1 ? k * 1.12 : 1)); });
      for (const mt of w.mats) mt.uniforms.uGlow.value = Math.max(0, 0.7 - (w.max - w.life) * 2) + (w.life < 1 ? (1 - w.life) * 0.5 : 0);
      if (w.life <= 0) this.shatterWall(w);
    }
    for (const t of this.traps) {
      if (dt > 0) { t.life -= dt; t.armT -= dt; }
      t.mat.uniforms.uA.value = Math.min(1, t.mat.uniforms.uA.value + dt * 3) * Math.min(1, t.life / 0.6);
      t.mat.uniforms.uArm.value = t.armT <= 0 ? 1 : 0;
      t.grp.rotation.y += dt * 0.6;
      if (t.life <= 0) this.removeTrap(t);
    }
    for (let i = this.timed.length - 1; i >= 0; i--) {
      const it = this.timed[i];
      it.t += dt; it.upd(it.t, dt);
      if (it.t >= it.life) { it.end?.(); this.kill(it.obj); this.timed.splice(i, 1); }
    }
  }
  clear() {
    for (const f of [...this.fields]) this.removeField(f);
    for (const w of [...this.walls]) { w.dead = true; this.kill(w.grp); }
    this.walls = [];
    for (const t of [...this.traps]) this.removeTrap(t);
    for (const it of this.timed) this.kill(it.obj);
    this.timed = [];
  }
}
