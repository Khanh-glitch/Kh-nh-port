import * as THREE from 'three';
import { THEMES, rnd, randSphere, NOISE, UV_VS, P_EMBER, P_STREAK, type FxTheme } from '../fx';
import { audio } from '../audio';
import type { Game } from '../game';

// =====================================================================================
//  LAVA FX — Cương Nham's visual language: *matter with temperature and weight*.
//  Every effect is built from three materials that behave differently:
//   · molten rock  (slow, viscous, noise-driven crust over white-hot cores; drips and pools)
//   · heat         (haze that bends the whole image, glowing dome, rising ash and smoke)
//   · impact       (heavy ballistic droplets, cracked & scorched terrain, slabs of obsidian)
// =====================================================================================

const N_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;

const POOL_FS = `
uniform float uA; uniform float uTime; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q); float a = atan(q.y, q.x);
  float edge = 0.8 + 0.16 * vnoise(vec2(a * 2.5 + uSeed, uSeed * 1.7));
  if (r > edge) discard;
  float n = vnoise(q * 4.5 + uSeed + uTime * 0.35), n2 = vnoise(q * 10. - uTime * 0.7 + uSeed);
  float f = n * 0.6 + n2 * 0.4;
  float crust = smoothstep(0.52, 0.7, f + r * 0.28);
  vec3 hot = mix(vec3(1., .28, .04), vec3(1., .85, .35), pow(clamp(1. - f, 0., 1.), 2.5)) * (1.5 + 0.5 * sin(uTime * 2.5 + f * 9.));
  vec3 c = mix(hot, vec3(.07, .02, .015), crust * 0.9);
  float rim = smoothstep(edge - 0.14, edge, r);
  c = mix(c, vec3(.05, .015, .01), rim * 0.7);
  c += vec3(1., .35, .08) * smoothstep(edge - 0.3, edge - 0.14, r) * (1. - rim) * (1. - crust) * 0.6;
  gl_FragColor = vec4(c, uA); }`;

const BODY_FS = `
uniform float uHeat; uniform float uTime; uniform float uSeed; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){ float n = vnoise(vUv * vec2(10., 6.) + uSeed + uTime * 0.5); float n2 = vnoise(vUv * vec2(24., 14.) - uTime * 0.8 + uSeed);
  float f = n * 0.6 + n2 * 0.4;
  float crust = smoothstep(0.5, 0.68, f + (1. - uHeat) * 0.4);
  float fres = pow(1. - abs(dot(vN, vV)), 2.);
  vec3 hot = mix(vec3(1., .3, .04), vec3(1., .9, .5), pow(clamp(1. - f, 0., 1.), 3.)) * (1.3 + uHeat * 1.2);
  vec3 c = mix(hot, vec3(.1, .03, .02), crust * 0.92) + vec3(1., .4, .05) * fres * 0.9;
  gl_FragColor = vec4(c, 1.); }`;

const COLUMN_FS = `
uniform float uA; uniform float uTime; uniform float uSeed; varying vec2 vUv;
${NOISE}
void main(){ float n = vnoise(vec2(vUv.x * 8. + uSeed, vUv.y * 3. - uTime * 7.)); float n2 = vnoise(vec2(vUv.x * 20. - uSeed, vUv.y * 8. - uTime * 12.));
  float f = n * 0.6 + n2 * 0.4; float crust = smoothstep(0.55, 0.75, f + vUv.y * 0.3);
  vec3 hot = mix(vec3(1., .3, .05), vec3(1., .9, .5), pow(clamp(1. - f, 0., 1.), 2.)) * 2.;
  vec3 c = mix(hot, vec3(.1, .03, .02), crust * .85);
  float fade = smoothstep(0., .05, vUv.y) * (1. - smoothstep(.75, 1., vUv.y));
  gl_FragColor = vec4(c, fade * uA); }`;

const TELE_FS = `
uniform float uK; uniform float uA; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = (vUv - .5) * 2.; float r = length(q); if (r > 1.) discard; float a = atan(q.y, q.x);
  float rim = smoothstep(.9, .97, r) * (1. - smoothstep(.985, 1., r));
  float inner = 1. - uK * 0.9;
  float ring2 = smoothstep(.04, 0., abs(r - inner));
  float n = vnoise(q * 7. + uTime * 2.);
  float fill = (1. - r) * uK * (0.35 + 0.65 * n);
  vec3 c = vec3(1., .35, .06) * (rim * 2.6 + ring2 * 2. + fill * 1.6) + vec3(1., .8, .3) * pow(abs(sin(a * 12.)), 30.) * smoothstep(.6, .95, r) * .8;
  gl_FragColor = vec4(c * uA, 1.); }`;

const DOME_FS = `
uniform float uA; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){ float fres = pow(1. - abs(dot(vN, vV)), 1.8); float n = vnoise(vUv * vec2(14., 8.) - vec2(0., uTime * 4.));
  vec3 c = vec3(1., .42, .08) * (fres * 2.4 + n * 0.5) + vec3(1., .8, .4) * pow(fres, 4.) * 1.5;
  gl_FragColor = vec4(c * uA, 1.); }`;

export interface LavaPool { x: number; y: number; z: number; r: number; life: number; max: number; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; seed: number }

export class LavaFX {
  th: FxTheme = THEMES.cuongnham;
  pools: LavaPool[] = [];
  private poolGeo: THREE.PlaneGeometry;
  constructor(public g: Game) { this.poolGeo = new THREE.PlaneGeometry(1, 1); }
  get fx() { return this.g.fx; }

  // ---------------------------------------------------------------- materials & bodies
  bodyMat(heat = 1) { return new THREE.ShaderMaterial({ vertexShader: N_VS, fragmentShader: BODY_FS, uniforms: { uHeat: { value: heat }, uTime: this.fx.timeU, uSeed: { value: Math.random() * 20 } } }); }
  blobMesh(size = 0.7, heat = 1) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), this.bodyMat(heat));
    m.scale.set(size, size * 0.9, size);
    const g = new THREE.Group(); g.add(m); this.g.scene.add(g);
    return g;
  }
  /** the giant magma fist: palm, four knuckles, thumb and a molten forearm trailing behind (forward = +Z) */
  fistMesh() {
    const g = new THREE.Group();
    const mat = this.bodyMat(1.0);
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const lump = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
    lump(0, 0, 0, 0.95, 0.8, 1.05);
    for (let i = 0; i < 4; i++) lump(-0.58 + i * 0.39, 0.12 - Math.abs(i - 1.5) * 0.05, 0.92, 0.3, 0.3, 0.34);
    lump(0.78, -0.05, 0.38, 0.28, 0.24, 0.42);
    lump(0, 0.05, -1.2, 0.8, 0.7, 0.9); lump(0, 0.1, -2.0, 0.62, 0.56, 0.8); lump(0.05, 0.2, -2.7, 0.44, 0.4, 0.6);
    this.g.scene.add(g);
    return g;
  }
  /** obsidian shell: dark crust plates with glowing fissures */
  shellMesh(R = 1.3) {
    const mat = this.bodyMat(0.12);
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 1), mat);
    m.visible = false; m.userData.noGhost = true;
    this.g.scene.add(m);
    return m;
  }

  // ---------------------------------------------------------------- pools (terrain-changing lava)
  addPool(x: number, z: number, r: number, life = 6, scorch = true, y = 0) {
    if (this.pools.length >= 16) this.removePool(this.pools[0]);
    const seed = Math.random() * 40;
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: POOL_FS, uniforms: { uA: { value: 0 }, uTime: this.fx.timeU, uSeed: { value: seed } }, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(this.poolGeo, mat);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.random() * 6; mesh.position.set(x, y + 0.045 + (this.pools.length % 5) * 0.004, z); mesh.scale.setScalar(r * 2.1); mesh.renderOrder = 2;
    this.g.scene.add(mesh);
    const p: LavaPool = { x, y, z, r, life, max: life, mesh, mat, seed };
    this.pools.push(p);
    if (scorch && !this.g.tower) {
      this.g.world.tint(x, z, r * 1.5, 0x1a0c08, 0.9, 0.035);
      this.g.world.tint(x, z, r * 0.9, 0x5a1608, 1.0, 0.045);
      this.g.world.deform(x, z, r * 1.1, 0.16, life + 1, 'dent');
    }
    return p;
  }
  removePool(p: LavaPool) { this.g.scene.remove(p.mesh); p.mat.dispose(); const k = this.pools.indexOf(p); if (k >= 0) this.pools.splice(k, 1); }
  clear() { for (const p of [...this.pools]) this.removePool(p); }
  /** the live pool covering (x,z), if any */
  poolAt(pos: THREE.Vector3, pad = 0): LavaPool | null { for (const p of this.pools) if (Math.abs(pos.y - p.y) < 0.6 && Math.hypot(pos.x - p.x, pos.z - p.z) < p.r + pad && p.life > 0.4) return p; return null; }
  update(dt: number) {
    const fx = this.fx;
    let big: LavaPool | null = null;
    for (const p of [...this.pools]) {
      if (dt > 0) p.life -= dt;
      const a = Math.min(1, (p.max - p.life) / 0.25) * Math.min(1, p.life / 1.2);
      if (p.life <= 0) { this.removePool(p); continue; }
      p.mat.uniforms.uA.value = a;
      if (!big || p.r * a > big.r) big = p;
      if (dt > 0) {
        const area = p.r * p.r;
        if (Math.random() < dt * (1.2 + area * 1.4)) { const a2 = rnd(0, 6.28), rr = p.r * Math.sqrt(Math.random()) * 0.8; fx.glow.spawn(p.x + Math.cos(a2) * rr, p.y + 0.1, p.z + Math.sin(a2) * rr, rnd(-0.6, 0.6), rnd(1.5, 3.2), rnd(-0.6, 0.6), rnd(0.7, 1.3), rnd(0.04, 0.07), Math.random() < 0.5 ? 0xff6a1a : 0xffc23a, 0, 0.6, { kind: P_EMBER, hdr: 2.4, heat: 0.6 }); }
        if (Math.random() < dt * (0.5 + area * 0.5)) { const a2 = rnd(0, 6.28), rr = p.r * Math.sqrt(Math.random()) * 0.7; fx.dust.spawn(p.x + Math.cos(a2) * rr, p.y + 0.2, p.z + Math.sin(a2) * rr, rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3), rnd(1.2, 2.0), rnd(0.14, 0.26), Math.random() < 0.5 ? 0x2a2224 : 0x4a3a34, -0.4, 0.8); }
        if (Math.random() < dt * 0.9) fx.light(new THREE.Vector3(p.x, p.y + 0.6, p.z), 0xff6a1a, 4 + p.r * 2, 0.3, 5 + p.r * 2);
      }
    }
    if (big && dt > 0) fx.post?.warpKey('lavahaze', new THREE.Vector3(big.x, big.y + 0.7, big.z), 1, big.r * 1.7, 0.8);
  }

  // ---------------------------------------------------------------- one-shot effects
  /** heavy molten splash: droplets on ballistic arcs, flat ring, scorch, smoke */
  splash(pos: THREE.Vector3, size = 1) {
    const fx = this.fx, th = this.th, p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    const sv = new THREE.Vector3();
    for (let i = 0; i < 8 + size * 10; i++) { randSphere(sv); const s = rnd(3, 7 + size * 2); fx.glow.spawn(pos.x, Math.max(0.15, pos.y), pos.z, sv.x * s, Math.abs(sv.y) * s + 3, sv.z * s, rnd(0.6, 1.2), rnd(0.07, 0.14), i % 3 ? th.main : th.accent, 16, 0.4, { kind: P_EMBER, hdr: 2.5, heat: 0.7 }); }
    for (let i = 0; i < 3 + size * 4; i++) fx.dust.spawn(pos.x + rnd(-0.4, 0.4), 0.3, pos.z + rnd(-0.4, 0.4), rnd(-1.2, 1.2), rnd(1.5, 3.2), rnd(-1.2, 1.2), rnd(0.9, 1.6), rnd(0.18, 0.3) * (0.7 + size * 0.3), i % 2 ? 0x2a2224 : 0x4a3a34, -0.5, 1);
    fx.ring(p0, 1.6 + size * 1.4, th.main, 0.35); fx.ring(p0, 1 + size, 0xffffff, 0.22);
    fx.star(pos, th.accent, 1.5 + size * 1.5, 0.12, 4, 0xffffff);
    fx.scorch(p0, 0.9 + size * 0.7, th.main);
    fx.light(pos.clone().setY(pos.y + 0.8), th.main, 14 + size * 14, 0.28, 9);
    fx.post?.shockAt(pos.clone().setY(pos.y + 0.5), 0.35 + size * 0.3, 0.9, 0.4);
    audio.explode(0.6 + size * 0.5);
  }
  /** a rising column of molten rock with falling droplets */
  column(pos: THREE.Vector3, R: number, H: number, life: number) {
    const fx = this.fx, th = this.th;
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: COLUMN_FS, uniforms: { uA: { value: 1 }, uTime: fx.timeU, uSeed: { value: Math.random() * 9 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const geo = new THREE.CylinderGeometry(R * 0.7, R, H, 14, 1, true); geo.translate(0, H / 2, 0);
    const m = new THREE.Mesh(geo, mat); m.position.set(pos.x, pos.y, pos.z); m.renderOrder = 3;
    m.userData.noGhost = true;
    fx.addTimed(m, life, (k, dt) => {
      const age = 1 - k;
      const rise = Math.min(1, age * 6);
      m.scale.set(1 + age * 0.6, Math.max(0.01, rise * (1 - age * 0.25)), 1 + age * 0.6);
      mat.uniforms.uA.value = Math.min(1, k * 2.5);
      if (dt > 0) {
        fx.post?.warpKey('column', new THREE.Vector3(pos.x, H * 0.4, pos.z), 1, R * 3, 0.9 * k);
        for (let i = 0; i < 2; i++) { const a = rnd(0, 6.28), rr = R * Math.random(); fx.glow.spawn(pos.x + Math.cos(a) * rr, rnd(0.2, H * 0.6), pos.z + Math.sin(a) * rr, Math.cos(a) * 2, rnd(4, 10), Math.sin(a) * 2, rnd(0.6, 1.1), rnd(0.07, 0.13), Math.random() < 0.5 ? th.main : th.accent, 14, 0.4, { kind: P_EMBER, hdr: 2.5, heat: 0.6 }); }
        if (Math.random() < 0.7) fx.dust.spawn(pos.x + rnd(-R, R) * 0.7, rnd(1, H), pos.z + rnd(-R, R) * 0.7, rnd(-1, 1), rnd(1.5, 4), rnd(-1, 1), rnd(1.2, 2), rnd(0.25, 0.45), Math.random() < 0.5 ? 0x2a2224 : 0x4a3a34, -0.6, 0.6);
      }
    });
    fx.light(pos.clone().setY(pos.y + 2), th.main, 40, life, 16);
  }
  /** ground warning ring that contracts as impact approaches */
  telegraph(pos: THREE.Vector3, R: number, dur: number, track?: () => THREE.Vector3 | null) {
    const fx = this.fx;
    const mat = new THREE.ShaderMaterial({ vertexShader: UV_VS, fragmentShader: TELE_FS, uniforms: { uK: { value: 0 }, uA: { value: 0 }, uTime: fx.timeU }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(fx.planeGeo, mat); mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(R * 2); mesh.position.set(pos.x, pos.y + 0.1, pos.z); mesh.renderOrder = 4;
    const c = pos.clone();
    fx.addTimed(mesh, dur, (k, dt) => {
      const age = 1 - k;
      if (track && age < 0.5 && dt > 0) { const t = track(); if (t) { c.lerp(t, Math.min(1, dt * 7)); mesh.position.set(c.x, c.y + 0.1, c.z); } }
      mat.uniforms.uK.value = age; mat.uniforms.uA.value = Math.min(1, age * 6);
      if (dt > 0 && Math.random() < 0.6) fx.glow.spawn(mesh.position.x + rnd(-R, R) * 0.8, 0.1, mesh.position.z + rnd(-R, R) * 0.8, 0, rnd(1, 3), 0, 0.6, 0.05, 0xff6a1a, 0, 0.5, { kind: P_EMBER, hdr: 2.2 });
    });
    return c;
  }
  /** expanding thermal dome + haze + ring: the "burst of heat" */
  heatDome(pos: THREE.Vector3, R: number, life = 0.55) {
    const fx = this.fx, th = this.th;
    const mat = new THREE.ShaderMaterial({ vertexShader: N_VS, fragmentShader: DOME_FS, uniforms: { uA: { value: 1 }, uTime: fx.timeU }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    m.position.set(pos.x, pos.y, pos.z); m.renderOrder = 5; m.userData.noGhost = true;
    fx.addTimed(m, life, (k, dt) => {
      const age = 1 - k, s = R * (0.2 + 0.8 * (1 - Math.pow(1 - age, 3)));
      m.scale.set(s, s * 0.7, s); mat.uniforms.uA.value = k * k * 1.2;
      if (dt > 0) fx.post?.warpKey('dome', new THREE.Vector3(pos.x, pos.y + 1, pos.z), 1, s * 1.5, 1.2 * k, 0.1);
    });
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    fx.ring(p0, R * 1.3, 0xffffff, 0.4); fx.ring(p0, R, th.main, 0.5); fx.ring(p0, R * 0.7, th.accent, 0.35);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; fx.glow.spawn(p0.x, p0.y + 0.3, p0.z, Math.cos(a) * R * 3.5, rnd(0.5, 2), Math.sin(a) * R * 3.5, 0.45, 0.07, i % 2 ? th.main : th.accent, 0, 2.5, { kind: P_STREAK, hdr: 2.6 }); }
    fx.light(pos.clone().setY(pos.y + 1), th.main, 40, 0.35, 14);
    fx.post?.shockAt(pos.clone().setY(pos.y + 0.6), 1.0, 1.4, 0.6);
    fx.blast(p0, R * 2.5, 9);
  }
  /** molten strike point for punches */
  fistHit(pos: THREE.Vector3, dir: THREE.Vector3, power = 1) {
    const fx = this.fx, th = this.th;
    fx.star(pos, th.accent, 2 + power * 2.2, 0.12, 4, 0xffffff);
    fx.ring(pos, 1.4 + power * 1.8, th.main, 0.3, 0, true);
    const d = dir.clone().setY(0).normalize();
    for (let i = 0; i < 10 + power * 12; i++) { const a = rnd(-0.9, 0.9); const s = rnd(4, 11); fx.glow.spawn(pos.x, pos.y, pos.z, (d.x * Math.cos(a) - d.z * Math.sin(a)) * s, rnd(0, 5) + 1, (d.z * Math.cos(a) + d.x * Math.sin(a)) * s, rnd(0.5, 1.0), rnd(0.07, 0.13), i % 3 ? th.main : th.accent, 14, 0.5, { kind: P_EMBER, hdr: 2.5, heat: 0.7 }); }
    fx.light(pos, th.main, 24 + power * 14, 0.22, 10);
  }
  dispose() { this.clear(); this.poolGeo.dispose(); }
}
