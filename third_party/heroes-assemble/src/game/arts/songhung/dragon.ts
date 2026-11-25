import * as THREE from 'three';
import { GLSL_NOISE, C, JADE, BLOOD } from './shaders';

export type DragonKind = 'jade' | 'crimson';
type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;

const BODY_VS = /* glsl */`
attribute float aS; uniform float uShell;
varying vec2 vUv; varying vec3 vWN; varying vec3 vW; varying vec3 vV; varying float vS;
void main(){ vUv = uv; vS = aS; vec3 p = position + normal*uShell; vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz;
  vWN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;

/** Custom skin shader: jade scales with golden belly plates / crimson-black hide with lightning veins. */
const SKIN_FS = GLSL_NOISE + /* glsl */`
uniform float uT, uKind, uHead, uFade, uPow; uniform vec3 uA, uB, uC, uD;
varying vec2 vUv; varying vec3 vWN; varying vec3 vW; varying vec3 vV; varying float vS;
void main(){
  vec3 N = normalize(vWN), V = normalize(vV);
  float fr = pow(1.0 - abs(dot(N,V)), 2.2);
  vec2 c = uHead > 0.5 ? vec2(dot(vW,vec3(1.3,0.7,0.9)), dot(vW,vec3(0.4,1.2,-0.8)))*4.5 : vec2(vS*48.0, vUv.y*14.0);
  c.x += mod(floor(c.y), 2.0)*0.5;
  vec2 f = fract(c) - 0.5; float d = length(f*vec2(1.0,1.15) + vec2(0.0,0.12));
  float edge = smoothstep(0.34, 0.5, d), lit = 1.0 - d;
  float n = fbm(c*0.35 + uT*0.05);
  vec3 col;
  lit = lit*0.85;
  if (uKind < 0.5) {
    col = mix(uA, uB, clamp(lit*0.95 + n*0.35, 0.0, 1.0));
    col = mix(col, uC*1.15, edge*0.62);
    float belly = smoothstep(0.05, -0.5, vWN.y);
    float plate = step(0.5, fract(vS*70.0));
    col = mix(col, uC*(0.5 + 0.35*plate), belly*(uHead > 0.5 ? 0.3 : 0.55));
    col += uD*smoothstep(0.82, 1.0, vWN.y)*0.7*uPow;
    float pulse = pow(max(0.0, sin(vS*26.0 - uT*8.0)), 14.0);
    col += uC*pulse*1.3*uPow;
    col += uB*fr*1.4*uPow + uC*pow(fr,3.0)*0.8*uPow;
  } else {
    col = mix(uA, uA*2.6 + vec3(0.02,0.0,0.05), lit);
    float g = fbm(vec2(vS*36.0, vUv.y*7.0) + vec2(-uT*0.6, uT*0.25));
    float vein = smoothstep(0.045, 0.0, abs(g - 0.5));
    col += uB*edge*0.75*uPow + uD*vein*2.2*uPow;
    float bolt = step(0.94, h21(floor(vec2(vS*60.0, uT*16.0 + vUv.y*3.0))));
    col += uC*bolt*2.4*uPow;
    col += mix(uB, uD, 0.4)*fr*1.7*uPow;
  }
  float a = uFade * (1.0 - smoothstep(0.9, 1.0, vS));
  gl_FragColor = vec4(col, a);
}`;

const SHELL_FS = GLSL_NOISE + /* glsl */`
uniform float uT, uFade; uniform vec3 uB;
varying vec2 vUv; varying vec3 vWN; varying vec3 vW; varying vec3 vV; varying float vS;
void main(){ vec3 N = normalize(vWN), V = normalize(vV); float fr = pow(1.0 - abs(dot(N,V)), 1.5);
  float fl = 0.55 + 0.45*vn(vec2(vS*34.0 - uT*7.0, vUv.y*6.0));
  vec3 col = uB*fr*fl*2.1*(1.0 - smoothstep(0.82, 1.0, vS));
  gl_FragColor = vec4(col*uFade, 1.0); }`;

function skinMat(kind: DragonKind, head: boolean, uT: THREE.IUniform) {
  const jade = kind === 'jade';
  return new THREE.ShaderMaterial({
    vertexShader: BODY_VS, fragmentShader: SKIN_FS, transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uT, uShell: { value: 0 }, uKind: { value: jade ? 0 : 1 }, uHead: { value: head ? 1 : 0 }, uFade: { value: 1 }, uPow: { value: 1 },
      uA: { value: C(jade ? JADE.deep : BLOOD.deep) }, uB: { value: C(jade ? JADE.mid : BLOOD.mid, jade ? 1 : 1.2) },
      uC: { value: C(jade ? JADE.gold : BLOOD.hot, jade ? 1 : 1.1) }, uD: { value: C(jade ? JADE.hot : BLOOD.violet, jade ? 1 : 2.2) },
    },
  });
}
function shellMat(kind: DragonKind, uT: THREE.IUniform) {
  const jade = kind === 'jade';
  return new THREE.ShaderMaterial({
    vertexShader: BODY_VS, fragmentShader: SHELL_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false,
    uniforms: { uT, uShell: { value: 0.2 }, uFade: { value: 1 }, uB: { value: C(jade ? JADE.mid : BLOOD.mid, jade ? 1.2 : 1.6) } },
  });
}

/** Tapered cylinder oriented from a to b. */
function seg(mat: THREE.Material, a: V, b: V, r0: number, r1: number, sides = 6) {
  const d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, sides, 1), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  return m;
}
const cone = (mat: THREE.Material, r: number, h: number, sides = 5) => new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat);

export interface DragonOpts { kind: DragonKind; rings?: number; radius?: number; lag: number; segs?: number }
/**
 * Procedural spline dragon. Body samples follow `head(τ)` at τ = t − s·lag (follow-the-leader on an analytic path),
 * so every ring lies on a single smooth curve; a travelling serpentine wave is added in the local frame. One tube mesh
 * (positions rewritten per frame) + an additive fresnel shell + instanced dorsal fins + an articulated head.
 */
export class SplineDragon {
  readonly group = new THREE.Group();
  readonly headPos = v3(); readonly headFwd = v3(0, 0, 1); readonly headUp = v3(0, 1, 0);
  readonly uT: THREE.IUniform = { value: 0 };
  jaw = 0; fade = 1; power = 1;
  /** how much of the body has been drawn out of the weapon (0..1) and how much has dissolved from the tail (0..1) */
  emerge = 1; dissolve = 0; headScale = 1; amp = 0.55; waves = 2.4; waveSpeed = 7;
  private readonly N: number; private readonly M = 12; private readonly R: number; private readonly lag: number;
  private P: V[]; private T: V[]; private Nn: V[]; private Bn: V[]; private prevN = v3(0, 1, 0);
  private geo: THREE.BufferGeometry; private pos: Float32Array; private nor: Float32Array;
  private body: THREE.Mesh; private shell: THREE.Mesh; private fins: THREE.InstancedMesh;
  private headG = new THREE.Group(); private jawG = new THREE.Group(); private whiskers: THREE.Group[] = []; private mane: THREE.Mesh[] = [];
  private limbs: { g: THREE.Group; s: number; side: number; ph: number }[] = [];
  private mats: THREE.ShaderMaterial[] = []; private disposables: { dispose(): void }[] = [];
  private tailTuft = new THREE.Group();
  private glowMat: THREE.MeshBasicMaterial;
  private _m = new THREE.Matrix4(); private _x = v3(); private _y = v3(); private _z = v3(); private _q = new THREE.Quaternion();
  readonly kind: DragonKind;

  constructor(opts: DragonOpts) {
    this.kind = opts.kind; this.N = opts.rings ?? 64; this.R = opts.radius ?? 1; this.lag = opts.lag;
    const N = this.N, M = this.M, jade = opts.kind === 'jade';
    this.P = Array.from({ length: N }, v3); this.T = Array.from({ length: N }, v3); this.Nn = Array.from({ length: N }, v3); this.Bn = Array.from({ length: N }, v3);
    // ---- tube
    const verts = N * (M + 1);
    this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2), aS = new Float32Array(verts), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; uv[k * 2] = i / (N - 1); uv[k * 2 + 1] = j / M; aS[k] = i / (N - 1); }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = this.geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); geo.setIndex(idx);
    const skin = skinMat(opts.kind, false, this.uT), headSkin = skinMat(opts.kind, true, this.uT), sh = shellMat(opts.kind, this.uT);
    this.mats.push(skin, headSkin, sh);
    this.body = new THREE.Mesh(geo, skin); this.body.frustumCulled = false; this.body.renderOrder = 4;
    this.shell = new THREE.Mesh(geo, sh); this.shell.frustumCulled = false; this.shell.renderOrder = 5;
    this.group.add(this.body, this.shell);
    this.glowMat = new THREE.MeshBasicMaterial({ color: C(jade ? JADE.gold : BLOOD.hot, 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const finMat = new THREE.MeshBasicMaterial({ color: C(jade ? JADE.gold : BLOOD.violet, jade ? 1.7 : 2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.disposables.push(geo, this.glowMat, finMat);
    // ---- dorsal fins / spikes
    const finGeo = new THREE.ConeGeometry(0.5, 1, 4); this.disposables.push(finGeo);
    this.fins = new THREE.InstancedMesh(finGeo, finMat, 30); this.fins.frustumCulled = false; this.fins.renderOrder = 6; this.group.add(this.fins);
    // ---- head
    this.buildHead(headSkin, jade);
    this.group.add(this.headG);
    // ---- limbs
    for (const [s, side, ph] of [[0.17, 1, 0], [0.17, -1, 1.6], [0.5, 1, 3.1], [0.5, -1, 4.7]] as [number, number, number][]) {
      const g = this.buildLimb(skin, jade); g.scale.x = side; this.group.add(g); this.limbs.push({ g, s, side, ph });
    }
    // ---- tail tuft
    for (let i = 0; i < 4; i++) { const c = cone(finMat, 0.28, 2.4 + i * 0.4, 4); c.rotation.set(Math.PI / 2 + (i - 1.5) * 0.28, 0, (i - 1.5) * 0.25); c.position.z = -1.0; this.tailTuft.add(c); }
    this.group.add(this.tailTuft);
    this.group.visible = false;
  }

  private buildHead(skin: THREE.ShaderMaterial, jade: boolean) {
    const H = this.headG, s = this.R;
    const add = (m: THREE.Mesh | THREE.Group, p: [number, number, number], parent: THREE.Object3D = H) => { m.position.set(...p); parent.add(m); return m; };
    const sph = (r: number, sx: number, sy: number, sz: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), skin); m.scale.set(sx, sy, sz); this.disposables.push(m.geometry); return m; };
    const box = (w: number, h: number, d: number, mat: THREE.Material = skin) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); this.disposables.push(m.geometry); return m; };
    add(sph(0.62 * s, 1.0, 0.85, 1.15), [0, 0, 0]);
    const snout = box(0.5 * s, 0.34 * s, 1.0 * s); add(snout, [0, -0.05 * s, 0.95 * s]); snout.rotation.x = 0.06;
    add(sph(0.3 * s, 1.2, 0.8, 0.9), [0, 0.0, 1.5 * s]);
    for (const sx of [-1, 1]) { add(sph(0.07 * s, 1, 1, 1), [sx * 0.12 * s, 0.07 * s, 1.72 * s]); }
    // teeth
    const tooth = new THREE.ConeGeometry(0.05 * s, 0.24 * s, 4); this.disposables.push(tooth);
    const toothMat = new THREE.MeshBasicMaterial({ color: C(0xfff6e0, 1.6) }); this.disposables.push(toothMat);
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) { const t = new THREE.Mesh(tooth, toothMat); t.rotation.x = Math.PI; t.position.set(sx * 0.22 * s, -0.27 * s, (0.55 + i * 0.17) * s); H.add(t); }
    // lower jaw (hinged)
    this.jawG.position.set(0, -0.24 * s, 0.25 * s); H.add(this.jawG);
    const jaw = box(0.46 * s, 0.16 * s, 1.2 * s); jaw.position.set(0, -0.06 * s, 0.6 * s); this.jawG.add(jaw);
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) { const t = new THREE.Mesh(tooth, toothMat); t.position.set(sx * 0.2 * s, 0.07 * s, (0.35 + i * 0.17) * s); this.jawG.add(t); }
    // eyes + brow
    const eyeMat = new THREE.MeshBasicMaterial({ color: C(jade ? 0xfff2a0 : 0xff2a3a, 3) }); this.disposables.push(eyeMat);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 8, 6), eyeMat); this.disposables.push(e.geometry); add(e, [sx * 0.34 * s, 0.17 * s, 0.5 * s]);
      const br = box(0.3 * s, 0.07 * s, 0.22 * s); br.rotation.set(0, sx * 0.3, -sx * 0.4); add(br, [sx * 0.33 * s, 0.3 * s, 0.5 * s]);
    }
    // horns (branching antlers)
    const hornMat = new THREE.MeshBasicMaterial({ color: C(jade ? JADE.gold : 0x2a0a3a, jade ? 1.3 : 1.0) }); this.disposables.push(hornMat);
    const tip = new THREE.MeshBasicMaterial({ color: C(jade ? 0xffffff : BLOOD.hot, 2.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); this.disposables.push(tip);
    for (const sx of [-1, 1]) {
      const crv = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 0.25 * s, 0.4 * s, -0.1 * s), new THREE.Vector3(sx * 0.45 * s, 0.9 * s, -0.5 * s), new THREE.Vector3(sx * 0.6 * s, 1.35 * s, -1.2 * s), new THREE.Vector3(sx * 0.55 * s, 1.5 * s, -1.9 * s)]);
      const hg = new THREE.TubeGeometry(crv, 14, 0.07 * s, 5, false); this.disposables.push(hg);
      H.add(new THREE.Mesh(hg, hornMat));
      const sp = cone(tip, 0.07 * s, 0.9 * s, 4); sp.position.set(sx * 0.55 * s, 1.5 * s, -1.9 * s); sp.rotation.x = -Math.PI / 2 - 0.3; this.disposables.push(sp.geometry); H.add(sp);
      const br = cone(hornMat, 0.05 * s, 0.7 * s, 4); br.position.set(sx * 0.52 * s, 1.15 * s, -0.85 * s); br.rotation.set(-0.6, 0, -sx * 0.9); this.disposables.push(br.geometry); H.add(br);
    }
    // whiskers: long swaying tubes
    for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
      const g = new THREE.Group(); g.position.set(sx * 0.2 * s, -0.04 * s, 1.55 * s);
      const pts = [0, 1, 2, 3, 4, 5].map(i => new THREE.Vector3(sx * (0.2 + i * 0.4 + k * 0.1) * s, Math.sin(i * 0.9) * 0.25 * s - i * 0.08 * s, -i * 0.4 * s));
      const wg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.026 * s, 4, false); this.disposables.push(wg);
      g.add(new THREE.Mesh(wg, tip)); H.add(g); this.whiskers.push(g);
    }
    // mane: flame blades down the back of the skull
    for (let i = 0; i < 9; i++) {
      const m = cone(tip, 0.16 * s, (1.3 - i * 0.07) * s, 4); this.disposables.push(m.geometry);
      m.position.set((i % 2 ? 0.14 : -0.14) * s, (0.5 - i * 0.02) * s, (-0.2 - i * 0.28) * s); m.rotation.x = -Math.PI / 2 - 0.35 + (i % 3) * 0.1; H.add(m); this.mane.push(m);
    }
  }
  private buildLimb(skin: THREE.Material, jade: boolean) {
    const g = new THREE.Group();
    const a = v3(), b = new THREE.Vector3(0.55, -0.45, 0.35), c = new THREE.Vector3(0.78, -1.05, 0.15);
    const l1 = seg(skin, a, b, 0.2, 0.15), l2 = seg(skin, b, c, 0.15, 0.1); this.disposables.push(l1.geometry, l2.geometry);
    const claw = new THREE.MeshBasicMaterial({ color: C(jade ? 0xfff0b0 : BLOOD.hot, 1.8) }); this.disposables.push(claw);
    g.add(l1, l2);
    for (let i = -1; i <= 1; i++) { const cl = cone(claw, 0.05, 0.42, 4); cl.position.set(c.x + i * 0.1, c.y - 0.12, c.z + 0.18); cl.rotation.x = Math.PI + 0.5; this.disposables.push(cl.geometry); g.add(cl); }
    return g;
  }

  private radius(i: number) {
    const s = i / (this.N - 1);
    const prof = (0.6 + 0.4 * smooth(s, 0, 0.14)) * Math.pow(1 - s, 0.62) + 0.035;
    const born = clamp((this.emerge - s) / 0.1, 0, 1), gone = clamp(((1 - this.dissolve) - s) / 0.1, 0, 1);
    return this.R * prof * born * gone;
  }

  /** Advance the dragon. `head(τ,out)` is the analytic head trajectory. */
  update(t: number, head: (tau: number, out: V) => void, time: number) {
    const N = this.N, M = this.M, P = this.P, T = this.T, Nn = this.Nn, Bn = this.Bn;
    this.uT.value = time;
    if (this.emerge <= 0.001 || this.dissolve >= 0.999) { this.group.visible = false; return; }
    this.group.visible = true;
    for (let i = 0; i < N; i++) head(t - (i / (N - 1)) * this.lag, P[i]);
    // tangents (pointing toward the head)
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)];
      T[i].copy(a).sub(b); if (T[i].lengthSq() < 1e-8) T[i].copy(T[Math.max(0, i - 1)]); if (T[i].lengthSq() < 1e-8) T[i].set(0, 0, 1);
      T[i].normalize();
    }
    // frames: world-up referenced near the head (continuous in time), transported along the body
    const t0 = T[0];
    if (Math.abs(t0.y) < 0.92) this.prevN.copy(UP).addScaledVector(t0, -UP.dot(t0)).normalize();
    else this.prevN.addScaledVector(t0, -this.prevN.dot(t0)).normalize();
    Nn[0].copy(this.prevN);
    for (let i = 1; i < N; i++) { Nn[i].copy(Nn[i - 1]).addScaledVector(T[i], -Nn[i - 1].dot(T[i])); if (Nn[i].lengthSq() < 1e-8) Nn[i].copy(Nn[i - 1]); Nn[i].normalize(); }
    for (let i = 0; i < N; i++) Bn[i].crossVectors(T[i], Nn[i]).normalize();
    // serpentine wave (locally perpendicular), strongest mid-body
    for (let i = 1; i < N; i++) {
      const s = i / (N - 1), env = Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.15)), 0.8) * this.amp * this.R;
      const ph = s * this.waves * Math.PI * 2 - t * this.waveSpeed;
      P[i].addScaledVector(Bn[i], Math.sin(ph) * env).addScaledVector(Nn[i], Math.cos(ph * 0.8) * env * 0.5);
    }
    // tube
    const pos = this.pos, nor = this.nor, S = this.headScale;
    for (let i = 0; i < N; i++) {
      const r = this.radius(i) * (i < 6 ? 1 : 1);
      for (let j = 0; j <= M; j++) {
        const th = (j / M) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        const nx = Nn[i].x * c + Bn[i].x * s, ny = Nn[i].y * c + Bn[i].y * s, nz = Nn[i].z * c + Bn[i].z * s;
        const k = (i * (M + 1) + j) * 3;
        pos[k] = P[i].x + nx * r; pos[k + 1] = P[i].y + ny * r; pos[k + 2] = P[i].z + nz * r;
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
      }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.normal as THREE.BufferAttribute).needsUpdate = true;
    const mats = this.mats; for (const m of mats) { if (m.uniforms.uFade) m.uniforms.uFade.value = this.fade; if (m.uniforms.uPow) m.uniforms.uPow.value = this.power; }
    // head
    const hs = Math.min(1, this.emerge * 10) * (1 - smooth(this.dissolve, 0.88, 1)) * S;
    this.headPos.copy(P[0]); this.headFwd.copy(T[0]); this.headUp.copy(Nn[0]);
    this._x.copy(Bn[0]); this._y.copy(Nn[0]); this._z.copy(T[0]);
    this._m.makeBasis(this._x, this._y, this._z); this.headG.quaternion.setFromRotationMatrix(this._m);
    this.headG.position.copy(P[0]); this.headG.scale.setScalar(Math.max(0.001, hs));
    this.jawG.rotation.x = this.jaw * 0.75;
    this.whiskers.forEach((w, i) => { w.rotation.y = Math.sin(time * 4 + i) * 0.22; w.rotation.x = Math.cos(time * 3 + i * 1.7) * 0.15; });
    this.mane.forEach((m, i) => { m.rotation.z = Math.sin(time * 9 + i * 0.9) * 0.16; });
    // fins
    const nf = 30;
    for (let f = 0; f < nf; f++) {
      const i = Math.min(N - 2, 3 + Math.floor((f / (nf - 1)) * (N - 8))), r = this.radius(i), s = i / (N - 1);
      const sz = r * (1.0 + 0.5 * Math.sin(f * 1.3 + time * 6)) * 1.2 + 0.001;
      this._y.copy(Nn[i]).addScaledVector(T[i], -0.75).normalize(); this._x.copy(Bn[i]); this._z.crossVectors(this._x, this._y);
      this._m.makeBasis(this._x.multiplyScalar(sz * 0.7), this._y.multiplyScalar(sz * 1.1), this._z.multiplyScalar(sz * 0.7));
      this._m.setPosition(P[i].x + Nn[i].x * r * 0.9, P[i].y + Nn[i].y * r * 0.9, P[i].z + Nn[i].z * r * 0.9);
      this.fins.setMatrixAt(f, s > 0.93 ? this._m.makeScale(0, 0, 0) : this._m);
    }
    this.fins.instanceMatrix.needsUpdate = true;
    // limbs
    for (const L of this.limbs) {
      const i = Math.round(L.s * (N - 1)), r = this.radius(i); L.g.visible = r > 0.05;
      if (!L.g.visible) continue;
      this._x.copy(Bn[i]); this._y.copy(Nn[i]); this._z.copy(T[i]);
      this._m.makeBasis(this._x, this._y, this._z); L.g.quaternion.setFromRotationMatrix(this._m);
      L.g.position.set(P[i].x + Bn[i].x * L.side * r * 0.85 - Nn[i].x * r * 0.35, P[i].y + Bn[i].y * L.side * r * 0.85 - Nn[i].y * r * 0.35, P[i].z + Bn[i].z * L.side * r * 0.85 - Nn[i].z * r * 0.35);
      const sc = r * 1.5; L.g.scale.set(sc * L.side, sc, sc);
      L.g.rotation.order = 'XYZ'; L.g.quaternion.multiply(this._q.setFromAxisAngle(this._x.set(1, 0, 0), Math.sin(time * 5 + L.ph) * 0.4));
    }
    // tail tuft
    const tl = N - 1, rr = this.R * clamp(((1 - this.dissolve) - 0.999) / 0.1 + 1, 0, 1) * clamp((this.emerge - 0.99) / 0.01, 0, 1);
    this._x.copy(Bn[tl]); this._y.copy(Nn[tl]); this._z.copy(T[tl]).multiplyScalar(-1);
    this._m.makeBasis(this._x, this._y, this._z); this.tailTuft.quaternion.setFromRotationMatrix(this._m);
    this.tailTuft.position.copy(P[tl]); this.tailTuft.scale.setScalar(Math.max(0.001, rr));
    this.tailTuft.visible = rr > 0.05;
  }
  /** a point along the body (for particles) */
  bodyPoint(s: number, out: V) { return out.copy(this.P[Math.round(clamp(s, 0, 1) * (this.N - 1))]); }
  get visible() { return this.group.visible; }
  dispose() {
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
    for (const m of this.mats) m.dispose();
    this.fins.dispose();
  }
}
