import * as THREE from 'three';
import type { Game } from '../game';
import type { ArtVFX } from './vfx';

/**
 * Sukana · Phục Ma Đoạn Giới — private VFX kit.
 *
 * Every layer has one job:
 *   slash()      razor blade: white-hot hairline core → blood-red body → ink-black curse halo (premultiplied, so the
 *                black actually *occludes* the scene instead of just adding light). Pointed ends, cylindrical billboard.
 *                `flat` lays the same blade on the floor as a scar; `ghost` is the unseen cut's telegraph shimmer.
 *   inkPool()    curse tide welling up under the caster (noise-torn edge, ember veins).
 *   flame()      volumetric cursed flame / smoke column: black body, hot rim, eroding tongues (also the Fuga pillars).
 *   Chunks       instanced rigid debris with gravity, floor bounce, spin, settle — floor slabs and cut-through matter.
 *   buildShrine  Malevolent-Shrine-style skull temple built from voxel-ish boxes (3D pixel look).
 */
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;
const col = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function premul(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: NOISE + fs, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// ------------------------------------------------------------------------------------------------ slash blade
const SLASH_VS = /* glsl */`
uniform vec3 uP0, uP1; uniform float uW, uFlat; varying vec2 vUv;
void main(){
  vUv = uv; vec3 ax = uP1 - uP0; float len = max(length(ax), 1e-4); vec3 dir = ax / len;
  vec3 mid = mix(uP0, uP1, uv.x);
  vec3 side = uFlat > 0.5 ? cross(dir, vec3(0.0,1.0,0.0)) : cross(dir, cameraPosition - mid);
  side = normalize(side + vec3(1e-5));
  float prof = pow(max(0.0, 1.0 - abs(uv.x*2.0-1.0)), 0.85);
  float off = (uv.y*2.0-1.0) * uW * (0.12 + prof);
  vec3 w = mid + side * off; if (uFlat > 0.5) w.y += 0.035;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const SLASH_FS = /* glsl */`
uniform float uK, uSeed, uGhost, uFlat; uniform vec3 uHot, uMid; varying vec2 vUv;
void main(){
  float u = vUv.x, v = abs(vUv.y*2.0-1.0);
  float lead = clamp(uK / 0.07, 0.0, 1.0);         // the blade is *there* almost instantly, drawn tip→tip
  if (u > lead) discard;
  float prof = pow(max(0.0, 1.0 - abs(u*2.0-1.0)), 0.85);
  float d = v / max(prof, 0.04);
  float n = fbm(vec2(u*16.0 + uSeed*9.0, uSeed*3.0 + uK*2.0));
  float pix = floor(d*9.0)/9.0;                    // stepped edges: hard, pixel-art, never soft
  float cool = smoothstep(0.0, 0.5, uK);
  float coreW = mix(0.22, 0.07, cool), midW = mix(0.58, 0.22, cool), haloW = mix(1.0, 0.5, smoothstep(0.0, 0.9, uK)) * (0.7 + 0.6*n);
  float fade = 1.0 - smoothstep(0.55, 1.0, uK);
  if (uGhost > 0.5) {                               // the unseen cut: a hairline shimmer, a single heartbeat before it lands
    float g = 1.0 - step(0.06, pix); if (g < 0.5) discard;
    gl_FragColor = vec4(uMid * 1.4 * (0.5 + 0.5*n), 0.5); return;
  }
  if (1.0 - step(haloW, pix) < 0.5) discard;
  float core = 1.0 - step(coreW, pix), mid = 1.0 - step(midW, pix);
  vec3 e = vec3(0.0);
  if (mid > 0.5) e = mix(uMid, uHot, 0.25) * (3.4 - 1.4*uK) * fade;
  if (core > 0.5) e = vec3(1.0, 0.9, 0.82) * (7.0 - 4.0*uK) * fade;
  float a = (mid > 0.5 ? 1.0 : 0.88) * (uFlat > 0.5 ? 1.0 - smoothstep(0.82, 1.0, uK) : 1.0 - smoothstep(0.7, 1.0, uK));
  gl_FragColor = vec4(e * (core > 0.5 || mid > 0.5 ? 1.0 : 0.0), a);
}`;

// ------------------------------------------------------------------------------------------------ cursed flame column
const FLAME_VS = /* glsl */`
uniform float uTaper; varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec3 p = position; p.xz *= mix(1.0, uTaper, p.y); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLAME_FS = /* glsl */`
uniform float uA, uT, uSpeed, uSeed, uDark; uniform vec3 uHot, uMid; varying vec2 vUv; varying vec3 vW;
void main(){
  float y = vUv.y;
  float n = fbm(vec2(vUv.x*7.0 + y*2.0 + uSeed*13.0, y*3.0 - uT*uSpeed)) * 0.65 + fbm(vec2(vUv.x*15.0 - uSeed, y*6.0 - uT*uSpeed*1.7)) * 0.35;
  float body = n * (1.0 - y*0.78) + 0.12;
  float thr = 0.30 + (1.0 - uA) * 0.45;
  float e = floor((body - thr) * 7.0) / 7.0;         // banded: reads as 3D pixel flame, not a smooth smoke sprite
  if (e < 0.0) discard;
  float rim = 1.0 - smoothstep(0.0, 0.22, e);
  vec3 em = mix(uMid, uHot, clamp(1.0 - y*1.6, 0.0, 1.0)) * (0.6 + 2.8 * rim) * (0.4 + 0.6*(1.0 - y));
  float hotCore = smoothstep(0.35, 0.7, e) * (1.0 - y);
  em += uHot * hotCore * 1.4;
  float env = smoothstep(0.0, 0.1, uA) * (1.0 - smoothstep(0.8, 1.0, uA));
  float a = mix(0.96, 0.55, hotCore) * env;
  gl_FragColor = vec4(em * env * (1.0 - uDark * (1.0 - rim)), a);
}`;

// ------------------------------------------------------------------------------------------------ ink pool
const POOL_FS = /* glsl */`
uniform float uA, uT, uR; uniform vec3 uHot, uMid; varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5; float r = length(p) * 2.0, ang = atan(p.y, p.x);
  float n = fbm(vec2(ang*2.6 + uT*0.35, r*4.5 - uT*0.9));
  float shape = r + (n - 0.5) * 0.5;
  if (shape > uR) discard;
  float rim = 1.0 - step(uR - 0.09, shape);
  float vein = step(0.70, fbm(p*10.0 + vec2(uT*0.6, -uT*0.4))) * (1.0 - rim);
  vec3 e = rim * uHot * 2.4 + vein * uMid * 1.5;
  float env = 1.0 - smoothstep(0.8, 1.0, uA);
  gl_FragColor = vec4(e * env, 0.94 * env);
}`;
const POOL_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ------------------------------------------------------------------------------------------------ rigid debris
interface ChunkSet { mesh: THREE.InstancedMesh; data: Float32Array; n: number; next: number }
const STRIDE = 17; // p3 v3 r3 w3 size age life rest

export class SukanaFx {
  private slashGeo = new THREE.PlaneGeometry(1, 1, 28, 1);
  private flameGeo = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true); g.translate(0, 0.5, 0); return g; })();
  private poolGeo = new THREE.PlaneGeometry(2, 2);
  private chunks: { dark: ChunkSet; hot: ChunkSet } | null = null;
  floor: (p: THREE.Vector3) => number = () => 0;
  /** reduced density when the player picked "Nhẹ" */
  full: boolean;
  constructor(private g: Game, private vfx: ArtVFX) {
    this.full = g.post.cinematic;
  }
  dispose() { this.slashGeo.dispose(); this.flameGeo.dispose(); this.poolGeo.dispose(); }

  // ---------------------------------------------------------------------------------------- razor slash
  slash(a: THREE.Vector3, b: THREE.Vector3, o: { life?: number; w?: number; flat?: boolean; ghost?: boolean; hot?: number; mid?: number; delay?: number } = {}) {
    const life = o.life ?? 0.4;
    const m = new THREE.ShaderMaterial({
      vertexShader: SLASH_VS, fragmentShader: NOISE + SLASH_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uP0: { value: a.clone() }, uP1: { value: b.clone() }, uW: { value: (o.w ?? 0.45) * 2.3 }, uFlat: { value: o.flat ? 1 : 0 }, uK: { value: 0 }, uSeed: { value: Math.random() }, uGhost: { value: o.ghost ? 1 : 0 }, uHot: { value: col(o.hot ?? 0xff2a18) }, uMid: { value: col(o.mid ?? 0xff3b22) } },
    });
    const mesh = new THREE.Mesh(this.slashGeo, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
    this.vfx.attach(mesh, life, (k) => { m.uniforms.uK.value = 1 - k; }, o.delay ?? 0, true);
    return mesh;
  }

  // ---------------------------------------------------------------------------------------- cursed flame
  flame(at: THREE.Vector3, r: number, h: number, life: number, o: { hot?: number; mid?: number; dark?: number; taper?: number; speed?: number; grow?: number; delay?: number } = {}) {
    const m = premul(FLAME_VS, FLAME_FS, { uA: { value: 0 }, uT: { value: Math.random() * 20 }, uSpeed: { value: o.speed ?? 2.2 }, uSeed: { value: Math.random() }, uDark: { value: o.dark ?? 0.0 }, uTaper: { value: o.taper ?? 0.55 }, uHot: { value: col(o.hot ?? 0xffb04a) }, uMid: { value: col(o.mid ?? 0xff2a14) } });
    const mesh = new THREE.Mesh(this.flameGeo, m); mesh.position.copy(at); mesh.frustumCulled = false; mesh.renderOrder = 5;
    const grow = o.grow ?? 0.35;
    this.vfx.attach(mesh, life, (k, dt) => {
      const a = 1 - k; m.uniforms.uA.value = a; m.uniforms.uT.value += dt;
      const e = Math.min(1, (a * life) / grow), ee = 1 - Math.pow(1 - e, 3);
      mesh.scale.set(r * (0.4 + 0.6 * ee), Math.max(0.01, h * ee), r * (0.4 + 0.6 * ee)); mesh.rotation.y += dt * 0.7;
    }, o.delay ?? 0, true);
    return mesh;
  }

  inkPool(at: THREE.Vector3, R: number, life: number, o: { hot?: number; mid?: number; delay?: number } = {}) {
    const m = premul(POOL_VS, POOL_FS, { uA: { value: 0 }, uT: { value: 0 }, uR: { value: 0 }, uHot: { value: col(o.hot ?? 0xff2a18) }, uMid: { value: col(o.mid ?? 0xb01020) } });
    const mesh = new THREE.Mesh(this.poolGeo, m); mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, at.y + 0.05, at.z); mesh.scale.setScalar(R); mesh.frustumCulled = false; mesh.renderOrder = 2;
    this.vfx.attach(mesh, life, (k, dt) => { const a = 1 - k; m.uniforms.uA.value = a; m.uniforms.uT.value += dt; m.uniforms.uR.value = 1.15 * (1 - Math.pow(1 - Math.min(1, a * 5), 3)); }, o.delay ?? 0, true);
    return mesh;
  }

  // ---------------------------------------------------------------------------------------- rigid debris
  private ensureChunks() {
    if (this.chunks) return this.chunks;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mk = (mat: THREE.Material, n: number): ChunkSet => {
      const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.castShadow = true;
      const data = new Float32Array(n * STRIDE); for (let i = 0; i < n; i++) data[i * STRIDE + 14] = 0;
      const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, z); mesh.setColorAt(i, new THREE.Color(1, 1, 1)); }
      return { mesh, data, n, next: 0 };
    };
    const N = this.full ? 260 : 110;
    const dark = mk(new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.9, emissive: 0x1a0204, emissiveIntensity: 0.6 }), N);
    const hot = mk(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), Math.round(N * 0.6));
    const group = new THREE.Group(); group.add(dark.mesh, hot.mesh);
    const tmpM = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), P = new THREE.Vector3();
    const step = (set: ChunkSet, dt: number) => {
      const d = set.data; let any = false;
      for (let i = 0; i < set.n; i++) {
        const o = i * STRIDE, life = d[o + 15]; if (life <= 0) continue;
        d[o + 14] += dt; const age = d[o + 14];
        if (age >= life) { d[o + 15] = 0; set.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); any = true; continue; }
        const size = d[o + 13];
        if (d[o + 16] < 0.5) {
          d[o + 4] -= 24 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
          d[o + 6] += d[o + 9] * dt; d[o + 7] += d[o + 10] * dt; d[o + 8] += d[o + 11] * dt;
          P.set(d[o], 0, d[o + 2]); const fl = this.floor(P) + size * 0.35;
          if (d[o + 1] < fl) {
            d[o + 1] = fl;
            if (Math.abs(d[o + 4]) < 2.2) { d[o + 16] = 1; d[o + 3] = d[o + 5] = 0; d[o + 4] = 0; }
            else { d[o + 4] *= -0.34; d[o + 3] *= 0.65; d[o + 5] *= 0.65; d[o + 9] *= 0.5; d[o + 10] *= 0.5; d[o + 11] *= 0.5; }
          }
        }
        const fade = Math.min(1, (life - age) / 0.6);
        pos.set(d[o], d[o + 1], d[o + 2]); e.set(d[o + 6], d[o + 7], d[o + 8]); q.setFromEuler(e); sc.setScalar(size * fade);
        set.mesh.setMatrixAt(i, tmpM.compose(pos, q, sc)); any = true;
      }
      if (any) set.mesh.instanceMatrix.needsUpdate = true;
    };
    const holder = new THREE.Object3D(); holder.add(group);
    this.vfx.attach(holder, 40, (_k, dt) => { step(dark, dt); step(hot, dt); });
    this.chunks = { dark, hot };
    return this.chunks;
  }
  private palette = [0x1c1012, 0x2b1a16, 0x3a2820, 0x120a0c, 0x4a3a30, 0x5a1010];
  /** hurl `n` rigid chunks from `at`; `dir` biases the spray, `up` is the minimum launch speed */
  chunk(at: THREE.Vector3, n: number, o: { speed?: number; up?: number; size?: [number, number]; dir?: THREE.Vector3; spread?: number; hot?: number; life?: number } = {}) {
    const c = this.ensureChunks(), sp = o.speed ?? 9, up = o.up ?? 5, spread = o.spread ?? 1;
    const emit = (set: ChunkSet, hotFrac: number, count: number) => {
      for (let j = 0; j < count; j++) {
        const i = set.next; set.next = (set.next + 1) % set.n; const d = set.data, k = i * STRIDE;
        const size = rnd(o.size?.[0] ?? 0.22, o.size?.[1] ?? 0.6);
        const a = Math.random() * 6.283, s = sp * rnd(0.35, 1);
        d[k] = at.x + rnd(-0.5, 0.5); d[k + 1] = at.y + rnd(0, 0.4); d[k + 2] = at.z + rnd(-0.5, 0.5);
        d[k + 3] = Math.cos(a) * s * spread + (o.dir ? o.dir.x * s * 0.8 : 0); d[k + 4] = up * rnd(0.6, 1.6); d[k + 5] = Math.sin(a) * s * spread + (o.dir ? o.dir.z * s * 0.8 : 0);
        d[k + 6] = rnd(0, 6); d[k + 7] = rnd(0, 6); d[k + 8] = rnd(0, 6);
        d[k + 9] = rnd(-12, 12); d[k + 10] = rnd(-12, 12); d[k + 11] = rnd(-12, 12);
        d[k + 12] = 0; d[k + 13] = size; d[k + 14] = 0; d[k + 15] = (o.life ?? 2.6) * rnd(0.7, 1.2); d[k + 16] = 0;
        set.mesh.setColorAt(i, hotFrac > 0.5 ? new THREE.Color(rnd(2.2, 3.4), rnd(0.25, 0.7), 0.12) : new THREE.Color(this.palette[Math.floor(Math.random() * this.palette.length)]));
      }
      if (set.mesh.instanceColor) set.mesh.instanceColor.needsUpdate = true;
    };
    const hot = Math.round(n * (o.hot ?? 0.25));
    emit(c.dark, 0, n - hot); emit(c.hot, 1, hot);
  }
}

// ------------------------------------------------------------------------------------------------ the shrine
export interface Shrine { group: THREE.Group; ink: THREE.MeshStandardMaterial; bone: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial }
export function buildShrine(): Shrine {
  const ink = new THREE.MeshStandardMaterial({ color: 0x0c0607, roughness: 0.92, flatShading: true, emissive: 0x2a0204, emissiveIntensity: 0.8, transparent: true });
  const bone = new THREE.MeshStandardMaterial({ color: 0xd9ccb4, roughness: 0.8, flatShading: true, emissive: 0x4a1210, emissiveIntensity: 0.55, transparent: true });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.3, 0.14), transparent: true, toneMapped: false });
  const group = new THREE.Group();
  group.name = 'art-sukana-shrine';
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d); const b = new THREE.Mesh(g, m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); group.add(b); return b;
  };
  const cone = (r: number, h: number, m: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => {
    const g = new THREE.ConeGeometry(r, h, 5); const c = new THREE.Mesh(g, m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); group.add(c); return c;
  };
  // plinth
  box(18, 0.7, 11, ink, 0, 0.35, 0); box(15, 0.7, 9, ink, 0, 1.05, 0); box(12.5, 0.4, 7.6, ink, 0, 1.6, 0.2);
  box(15.2, 0.12, 9.2, glow, 0, 1.43, 0);
  // pillars with bone rings
  for (const x of [-5.6, -2.0, 2.0, 5.6]) { box(0.95, 5.4, 0.95, ink, x, 4.5, 3.2); box(1.25, 0.28, 1.25, bone, x, 2.2, 3.2); box(1.25, 0.28, 1.25, bone, x, 6.9, 3.2); box(0.18, 4.6, 1.0, glow, x, 4.5, 3.2); }
  // hall
  box(13, 5.2, 4.2, ink, 0, 4.3, -1.2); box(11, 3.2, 0.3, glow, 0, 4.1, 0.95);
  // three roof tiers, eaves flicked upward
  const tier = (w: number, d: number, y: number, t: number) => {
    box(w, 0.55, d, ink, 0, y, 0); box(w + 0.4, 0.14, d + 0.4, glow, 0, y - 0.3, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(2.6, 0.38, 0.9, ink, sx * (w / 2 + 0.7), y + 0.45 + t, sz * (d / 2 - 0.2), 0, 0, sx * -0.5); cone(0.28, 1.4, bone, sx * (w / 2 + 1.5), y + 1.1 + t, sz * (d / 2 - 0.2), sx * -0.7); }
  };
  tier(17.4, 10.6, 7.7, 0); tier(13.4, 8.0, 9.6, 0.1); tier(8.4, 5.4, 11.4, 0.2);
  box(0.6, 1.6, 0.6, ink, 0, 12.5, 0); cone(0.6, 2.2, bone, 0, 13.8, 0);
  // the skull over the entrance
  box(4.2, 3.0, 2.6, bone, 0, 4.6, 4.6); box(3.4, 0.7, 2.7, bone, 0, 6.2, 4.5); box(4.6, 0.5, 2.0, bone, 0, 3.4, 4.5);
  for (const x of [-1.1, 1.1]) { box(1.15, 1.15, 0.5, ink, x, 4.6, 5.9); box(0.7, 0.7, 0.3, glow, x, 4.6, 6.05); }
  box(0.55, 0.85, 0.4, ink, 0, 3.8, 6.0);
  for (let i = 0; i < 9; i++) box(0.38, 0.62, 0.34, bone, -1.6 + i * 0.4, 3.0, 5.7);
  box(3.4, 0.55, 1.8, bone, 0, 2.5, 5.0); for (let i = 0; i < 8; i++) box(0.34, 0.5, 0.3, bone, -1.4 + i * 0.4, 2.85, 5.75);
  for (const s of [-1, 1]) { cone(0.55, 3.4, bone, s * 2.7, 6.9, 4.4, s * -0.9); cone(0.4, 2.4, bone, s * 4.2, 8.0, 4.2, s * -1.1); }
  // ribs curving over both flanks
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const g = new THREE.TorusGeometry(2.2 + i * 0.12, 0.2, 4, 9, Math.PI);
    const r = new THREE.Mesh(g, bone); r.position.set(s * (8.6 + (i % 2) * 0.3), 1.6, -3 + i * 1.8); r.rotation.set(0, Math.PI / 2, s > 0 ? 0 : 0); r.scale.set(1, 1.5, 1); group.add(r);
  }
  // small skull lanterns along the front eave
  for (let i = 0; i < 7; i++) { const x = -7.2 + i * 2.4; box(0.62, 0.62, 0.6, bone, x, 7.0, 5.2); box(0.16, 0.16, 0.1, glow, x - 0.14, 7.05, 5.52); box(0.16, 0.16, 0.1, glow, x + 0.14, 7.05, 5.52); }
  return { group, ink, bone, glow };
}
