import * as THREE from 'three';
import type { Game } from '../game';
import type { Lubao } from '../lubao';
import type { ArtScene } from './director';
import type { ArtVFX } from './vfx';
import { ownProp } from './sceneDetails';
import { buildXichTho } from '../lubaoModel';
import { LB_REAR, LB_RIDE, LBST } from '../lubaoMoves';
import { merge, torso } from '../poses';
import { P_EMBER, P_STREAK, rnd } from '../fx';
import { audio } from '../audio';

/**
 * LUBO · XÍCH THỐ THIÊN LÝ — presentation layer for the 3v3 Ultimate Art.
 *
 * Gameplay is untouched (trigger, damage budget, 8 hits at 0.4 s steps, finish at 3.85 s, 6.4 s length).
 * What changed is everything the player *sees*:
 *   · Xích Thố is a real, galloping war-horse (gait cycle, hoof strikes, flame mane, Mach cone) carrying Lubo
 *   · every pass is a zig-zag chord THROUGH the victim, fastest at the contact frame, with a U-turn skid at the edge
 *   · the halberd leaves a swept ribbon sampled from the real blade, plus fire lines painted on the floor (the "Thiên Lý" star)
 *   · the dismount feeds the horse's flame into the halberd, which grows into a house-sized Phương Thiên Kích
 *   · the finish cleaves the ground along the line of the cut: light wall, lava fissure, debris, dust, dust-ring, embers
 *   · a directed camera: contact · chase · low whoosh · crane · dismount · apex · slam · crane-out · settle
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const ARENA_SAFE = 31;

// ================================================================ shaders
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
`;
const VS = `varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vV;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

function mat(g: Game, fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending) {
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: 'uniform float uT; uniform float uA;\n' + NOISE + fs, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: g.fx.timeU, uA: { value: 1 }, ...uniforms },
  });
}
const col3 = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);

/** crescent / blade-moon in the XY plane: s along the arc, v across (0 = hard outer edge, 1 = soft inner edge); tapers at both tips. */
function crescentGeo(r: number, width: number, a0: number, a1: number, segs = 40, taper = 0.7) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, a = a0 + (a1 - a0) * s, w = width * Math.pow(Math.sin(Math.PI * s), taper);
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * (r - w), Math.sin(a) * (r - w), 0);
    uv.push(s, 0, s, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

const FLAME_FS = /* glsl */`
uniform vec3 uHot; uniform vec3 uMid; uniform float uReveal; uniform float uSeed; varying vec2 vUv;
void main(){
  float s = vUv.x, e = 1.0 - vUv.y;
  float n = fbm(vec2(s*6.0 + uSeed - uT*1.4, vUv.y*3.0 - uT*3.2));
  float lead = uReveal - s; if (lead < 0.0) discard;
  float head = 1.0 - smoothstep(0.0, 0.22, lead);
  float body = smoothstep(0.0, 1.0, e) * (0.45 + 0.9*n);
  float rim = pow(e, 7.0);
  float spark = smoothstep(0.78, 0.95, vn(vec2(s*30.0 - uT*6.0, vUv.y*8.0 + uSeed)));
  vec3 c = uMid*(body*1.9 + spark*e*1.2) + uHot*(rim*3.6 + head*e*2.0);
  gl_FragColor = vec4(c*uA, 1.0);
}`;

// ================================================================ blade ribbon (sampled from the real halberd)
export function bladeTrail(g: Game, vfx: ArtVFX, lb: Lubao, life: number, hot: number, mid: number) {
  const N = 44, B = Array.from({ length: N }, () => V()), T = Array.from({ length: N }, () => V());
  const pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), idx: number[] = [];
  for (let i = 0; i < N; i++) { const s = i / (N - 1); uv.set([s, 0, s, 1], i * 4); if (i < N - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  const m = mat(g, /* glsl */`
    uniform vec3 uHot; uniform vec3 uMid; uniform float uGain; varying vec2 vUv;
    void main(){
      float age = vUv.x, v = vUv.y;
      float fade = pow(1.0 - age, 1.7);
      float n = vn(vec2(age*16.0 - uT*16.0, v*5.0));
      float streak = smoothstep(0.55, 0.92, vn(vec2(age*46.0 - uT*22.0, v*10.0)));
      float tip = pow(v, 3.0);
      vec3 c = uHot*(tip*3.4 + streak*v*2.0) + uMid*((0.3 + 0.9*n)*smoothstep(0.0,1.0,v)*1.7 + 0.25);
      gl_FragColor = vec4(c*fade*uGain*uA, 1.0);
    }`, { uHot: { value: col3(hot) }, uMid: { value: col3(mid) }, uGain: { value: 0 } });
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  const a = V(), b = V();
  let first = true;
  vfx.attach(mesh, life, (k, dt) => {
    if (dt <= 0) return;
    lb.root.updateMatrixWorld(true);
    const h = lb.lm.halberd.group;
    a.set(0, 0, 1.75); h.localToWorld(a); b.set(0, 0, 3.55); h.localToWorld(b);
    if (first || a.distanceTo(B[0]) > 24) { for (let i = 0; i < N; i++) { B[i].copy(a); T[i].copy(b); } first = false; }
    for (let i = N - 1; i > 0; i--) { B[i].copy(B[i - 1]); T[i].copy(T[i - 1]); }
    B[0].copy(a); T[0].copy(b);
    const sp = B[0].distanceTo(B[1]) / dt;
    m.uniforms.uGain.value += (clamp(sp / 26, 0.0, 1.25) - m.uniforms.uGain.value) * Math.min(1, dt * 18);
    m.uniforms.uA.value = Math.min(1, k * 6);
    for (let i = 0; i < N; i++) pos.set([B[i].x, B[i].y, B[i].z, T[i].x, T[i].y, T[i].z], i * 6);
    geo.attributes.position.needsUpdate = true;
  });
  return mesh;
}

// ================================================================ fire line painted on the floor
export function groundStreak(g: Game, vfx: ArtVFX, from: THREE.Vector3, to: THREE.Vector3, hot: number, mid: number, life: number, width = 1.5) {
  const grp = new THREE.Group(), dir = to.clone().sub(from).setY(0), len = dir.length();
  if (len < 0.5) return;
  const yaw = Math.atan2(dir.x, dir.z), seed = Math.random() * 40;
  const m = mat(g, /* glsl */`
    uniform vec3 uHot; uniform vec3 uMid; uniform float uP; uniform float uSeed; varying vec2 vUv;
    void main(){
      float d = abs(vUv.x - 0.5)*2.0, along = vUv.y;
      float reveal = clamp((uP*1.25 - along)*9.0, 0.0, 1.0);
      float n = fbm(vec2(along*34.0 + uSeed, d*3.0 + uT*0.8));
      float core = pow(1.0 - d, 2.6), hot = pow(1.0 - d, 12.0);
      float embers = smoothstep(0.84, 0.97, vn(vec2(along*70.0 + uSeed, d*5.0 - uT*1.5))) * (1.0 - d);
      float tear = smoothstep(0.18, 0.55, n + (1.0-d)*0.55);
      vec3 c = (uMid*core*(0.7 + 1.4*n) + uHot*(hot*2.6 + embers*1.6)) * tear * reveal;
      gl_FragColor = vec4(c*uA, 1.0);
    }`, { uHot: { value: col3(hot) }, uMid: { value: col3(mid, 1.3) }, uP: { value: 0 }, uSeed: { value: seed } });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, len), m);
  plane.rotation.x = -Math.PI / 2; plane.rotation.z = Math.PI; plane.position.y = 0.07;
  const scorchM = new THREE.MeshBasicMaterial({ color: 0x0c0605, transparent: true, opacity: 0, depthWrite: false });
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.35, len), scorchM);
  scorch.rotation.x = -Math.PI / 2; scorch.position.y = 0.045;
  grp.add(scorch, plane);
  grp.position.copy(from).add(to).multiplyScalar(0.5).setY(0); grp.rotation.y = yaw;
  vfx.attach(grp, life, (k) => {
    const age = (1 - k) * life;
    m.uniforms.uP.value = clamp(age / 0.16, 0, 1);
    m.uniforms.uA.value = Math.min(1, k * 2.4) * (age < 0.2 ? 1.6 : 1);
    scorchM.opacity = Math.min(0.55, age * 5) * Math.min(1, k * 1.8);
  });
}

// ================================================================ ring blast facing a direction (shock disc)
export function discBlast(g: Game, vfx: ArtVFX, at: THREE.Vector3, normal: THREE.Vector3, r1: number, color: number, life: number) {
  const geo = new THREE.RingGeometry(0.62, 1, 56, 1);
  const m = mat(g, /* glsl */`
    uniform vec3 uC; varying vec2 vUv;
    void main(){ vec2 p = vUv - 0.5; float d = length(p)*2.0, a = atan(p.y,p.x);
      float rim = smoothstep(0.6, 1.0, d);
      float tear = smoothstep(0.15 + (1.0-uA)*0.7, 0.9, fbm(vec2(a*3.0, d*4.0 - uT*5.0)) + rim*0.6);
      vec3 c = uC*(rim*rim*2.6 + 0.4)*tear + vec3(1.0)*pow(rim,10.0)*1.8;
      gl_FragColor = vec4(c*uA, 1.0); }`, { uC: { value: col3(color, 1.5) } });
  const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at); mesh.lookAt(at.clone().add(normal));
  vfx.attach(mesh, life, (k) => { const a = 1 - k, e = 1 - Math.pow(1 - a, 3); m.uniforms.uA.value = k; mesh.scale.setScalar(Math.max(0.01, 0.4 + r1 * e)); });
}

// ================================================================ giant halberd made of war-qi, riding the real weapon
export function skyHalberd(g: Game, vfx: ArtVFX, lb: Lubao, hot: number, mid: number, life: number) {
  const root = new THREE.Group(), local = new THREE.Group(); root.add(local);
  const common = { uHot: { value: col3(hot) }, uMid: { value: col3(mid, 1.2) }, uSeed: { value: Math.random() * 9 } };
  const moons: THREE.Mesh[] = [], mats: THREE.ShaderMaterial[] = [];
  // twin moon blades of the Phương Thiên: two crescents flaring from the socket, in the weapon's XZ plane
  for (const s of [-1, 1]) {
    const m = mat(g, FLAME_FS, { ...common, uReveal: { value: 2 } }); mats.push(m);
    const mesh = new THREE.Mesh(crescentGeo(1, 0.34, -1.05, 1.05, 40, 0.8), m);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = s > 0 ? 0 : Math.PI; moons.push(mesh); local.add(mesh);
  }
  const lengthPlane = (w: number) => new THREE.PlaneGeometry(w, 1).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const spikeM = mat(g, /* glsl */`uniform vec3 uHot; uniform vec3 uMid; uniform float uSeed; varying vec2 vUv;
    void main(){ float e = 1.0 - abs(vUv.x-0.5)*2.0; float n = fbm(vec2(vUv.y*5.0 - uT*5.0, vUv.x*3.0+uSeed));
      float f = pow(e, 1.4)*(0.5+0.8*n)*(1.0 - 0.35*vUv.y);
      vec3 c = uMid*f*1.8 + uHot*pow(e,5.0)*3.2; gl_FragColor = vec4(c*uA, 1.0); }`, common);
  const spike = new THREE.Group();
  for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(lengthPlane(0.9), spikeM); q.rotation.z = i * Math.PI / 2; spike.add(q); }
  local.add(spike);
  const shaftM = mat(g, /* glsl */`uniform vec3 uHot; uniform vec3 uMid; uniform float uSeed; varying vec2 vUv;
    void main(){ float e = 1.0 - abs(vUv.x-0.5)*2.0; float n = vn(vec2(vUv.y*20.0 - uT*18.0, vUv.x*2.0+uSeed));
      vec3 c = uMid*pow(e,2.0)*(0.5+n)*1.4 + uHot*pow(e,8.0)*2.4; gl_FragColor = vec4(c*uA, 1.0); }`, common);
  const shaft = new THREE.Group();
  for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(lengthPlane(0.6), shaftM); q.rotation.z = i * Math.PI / 2; shaft.add(q); }
  local.add(shaft);
  let power = 0, burn = 0;
  const ctl = { set power(v: number) { power = v; }, get power() { return power; }, set burn(v: number) { burn = v; } };
  const w = V(), q = new THREE.Quaternion(), sc = V(), mtx = new THREE.Matrix4(), tip = V();
  vfx.attach(root, life, (_k, dt) => {
    root.visible = power > 0.01;
    if (!root.visible) return;
    lb.root.updateMatrixWorld(true);
    lb.lm.halberd.group.matrixWorld.decompose(w, q, sc);
    root.position.copy(w); root.quaternion.copy(q); root.scale.setScalar(1);
    const sk = sc.x, p = power, pulse = 1 + Math.sin((g.fx.timeU.value as number) * 22) * 0.04;
    local.scale.setScalar(sk * pulse);
    // locals are in halberd units: socket at z ≈ 2.2, tip at 3.2
    const Rr = 0.9 + p * 2.9;
    moons.forEach((m, i) => { m.scale.setScalar(Rr); m.position.set(0, 0, 2.2 + p * 0.6); mats[i].uniforms.uReveal.value = 0.2 + p * 1.2; });
    spike.position.z = 3.1; spike.scale.set(1, 1, 1 + p * 8.5);
    spike.children.forEach(ch => { ch.scale.x = 0.6 + p * 2.2; });
    shaft.position.z = -0.9; shaft.scale.set(1 + p * 2, 1, 4.1);
    const a = Math.min(1, p * 2.5) * (1 + burn * 1.4);
    for (const m of [...mats, spikeM, shaftM]) m.uniforms.uA.value = a;
    if (dt > 0 && p > 0.15) {
      tip.set(0, 0, 3.2 + p * 8.5).applyMatrix4(mtx.compose(root.position, root.quaternion, V(sk, sk, sk)));
      for (let i = 0; i < 3; i++) g.fx.glow.spawn(tip.x + rnd(-1.6, 1.6), tip.y + rnd(-1.2, 1.2), tip.z + rnd(-1.6, 1.6), rnd(-2, 2), rnd(1, 5), rnd(-2, 2), rnd(0.5, 0.9), rnd(0.08, 0.16), i % 2 ? hot : mid, -1, 1, { kind: P_EMBER, hdr: 2.8 });
    }
  });
  return ctl;
}

// ================================================================ Xích Thố — a galloping war-horse with real hoof strikes
export class RedHare {
  readonly m = buildXichTho();
  readonly pos = V(); readonly prev = V();
  yawT = 0; lag = 0; rear = 0; speed = 0; hidden = false; scaleK = 1; lean = 0;
  private rearV = 0; private phase = 0; private has = false; age = 0; private down = [false, false, false, false]; private ghostT = 0;
  private readonly cone: THREE.Mesh; private readonly coneM: THREE.ShaderMaterial;
  private tmp = V(); private tmp2 = V();
  constructor(private g: Game, vfx: ArtVFX, private flame: number, private spark: number, life: number) {
    ownProp(this.m.group);
    this.m.group.scale.setScalar(0.01);
    // Mach cone: a banded, torn shell trailing from the chest at speed
    const geo = new THREE.CylinderGeometry(0.02, 1, 1, 28, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(-Math.PI / 2);
    this.coneM = mat(g, /* glsl */`uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float along = 1.0 - vUv.y; float st = vn(vec2(vUv.x*22.0, along*2.5 - uT*26.0)); float st2 = vn(vec2(vUv.x*60.0, along*6.0 - uT*40.0));
        float f = pow(1.0-abs(dot(vN,vV)), 1.6);
        float a = pow(1.0-along, 0.7)*smoothstep(0.35,0.85,st)*(0.35+f) + smoothstep(0.8,0.95,st2)*0.6*(1.0-along);
        gl_FragColor = vec4(uC*a*uA*2.2, 1.0); }`, { uC: { value: col3(spark, 1.2) } });
    this.cone = new THREE.Mesh(geo, this.coneM); this.cone.frustumCulled = false; this.cone.renderOrder = 5; this.cone.visible = false;
    vfx.attach(this.m.group, life, (_k, dt) => this.tick(dt));
    vfx.attach(this.cone, life, () => { /* placed by the horse */ });
  }
  reveal() { this.hidden = false; this.m.group.visible = true; this.age = 0.0; this.has = false; this.speed = 0; }
  hide() { this.hidden = true; this.m.group.visible = false; this.cone.visible = false; }
  private tick(dt: number) {
    const g = this.g, M = this.m;
    if (this.hidden || dt <= 0) return;
    this.age += dt;
    if (this.has) this.speed += (this.pos.distanceTo(this.prev) / dt - this.speed) * Math.min(1, dt * 22);
    this.prev.copy(this.pos); this.has = true;
    const sp = Math.min(this.speed, 30), kk = Math.min(1, sp / 14);
    let d = this.yawT - this.lag; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
    this.lag += d * Math.min(1, dt * 15);
    M.group.position.copy(this.pos); M.group.rotation.set(0, this.lag, clamp(-d * 0.5, -0.38, 0.38) + this.lean);
    const pop = smooth(0, 0.18, this.age);
    M.group.scale.setScalar(Math.max(0.01, 1.36 * this.scaleK * (0.6 + 0.4 * pop) * pop));
    this.rearV += (this.rear - this.rearV) * Math.min(1, dt * 11); const r = this.rearV;
    this.phase += dt * (2.5 + sp * 0.62); const ph = this.phase;
    for (const L of M.legs) {
      const off = (L.front ? 0 : Math.PI * 0.85) + (L.side > 0 ? 0.55 : 0), sw = Math.sin(ph + off), cs = Math.cos(ph + off);
      let hipX = sw * (0.25 + kk * 0.78), kneeX = Math.max(0, L.front ? -cs : cs) * (0.4 + kk * 1.2) + 0.12;
      if (L.front) { hipX = hipX * (1 - r) - 1.25 * r; kneeX = kneeX * (1 - r) + 1.55 * r; }
      L.hip.rotation.x = hipX; L.knee.rotation.x = kneeX;
    }
    M.body.rotation.x = -0.62 * r - kk * 0.05 + Math.sin(ph * 2) * 0.03 * kk; M.body.position.y = 0.52 * r + Math.abs(Math.sin(ph)) * 0.1 * kk;
    M.neck.rotation.x = -0.65 - 0.25 * r - kk * 0.18 + Math.sin(ph * 2 + 1) * 0.06 * kk; M.head.rotation.x = 1.0 - 0.3 * r;
    M.tail.rotation.x = 0.35 + kk * 1.0 + Math.sin(g.time * 5) * 0.12;
    M.manes.forEach((mn, i) => { mn.rotation.x = 0.15 + kk * 0.65 + Math.sin(g.time * 9 + i) * 0.16; });
    for (const mt of M.mats) mt.emissiveIntensity = 1.1 + kk * 1.6 + Math.sin(g.time * 8) * 0.25;
    // nested flames (tail curls, forelock, caparison tassels): a travelling wave, harder at speed
    M.flames.forEach((f, i) => {
      if (M.manes.includes(f)) return;
      if (f.userData.b === undefined) f.userData.b = f.rotation.x;
      f.rotation.x = f.userData.b + kk * 0.45 * (f.parent === M.body ? 1 : 0.35) + Math.sin(g.time * (9 + (i % 5)) - i * 0.8) * (0.14 + kk * 0.2);
    });
    M.group.updateMatrixWorld(true);
    // hooves: dust, embers and a scorched print each time one lands
    M.hooves.forEach((hv, i) => {
      hv.getWorldPosition(this.tmp);
      const low = this.tmp.y < 0.32;
      if (low && !this.down[i] && sp > 5) {
        g.fx.dustPuff(this.tmp, 2, 0xc9a77c, 0.7);
        for (let n = 0; n < 4; n++) g.fx.glow.spawn(this.tmp.x, 0.15, this.tmp.z, rnd(-3, 3), rnd(2, 6), rnd(-3, 3), rnd(0.3, 0.6), rnd(0.07, 0.13), n % 2 ? this.flame : this.spark, 12, 1, { kind: P_EMBER, hdr: 2.8 });
        g.world.tint(this.tmp.x, this.tmp.z, 0.8, 0xff4010, 1, 0.03);
      }
      this.down[i] = low;
    });
    // flame mane + tail streaming backwards, wind-lines off the flanks
    const back = this.tmp2.set(-Math.sin(this.lag), 0, -Math.cos(this.lag));
    if (sp > 3) {
      M.manes[2].getWorldPosition(this.tmp);
      for (let n = 0; n < 2 + Math.round(kk * 3); n++) g.fx.glow.spawn(this.tmp.x + rnd(-0.3, 0.3), this.tmp.y + rnd(-0.2, 0.4), this.tmp.z + rnd(-0.3, 0.3), back.x * sp * 0.22 + rnd(-1, 1), rnd(0.5, 2.5), back.z * sp * 0.22 + rnd(-1, 1), rnd(0.3, 0.6), rnd(0.1, 0.18), n % 2 ? this.flame : this.spark, 0, 1, { kind: P_EMBER, hdr: 2.9 });
      M.tail.getWorldPosition(this.tmp);
      for (let n = 0; n < 2; n++) g.fx.glow.spawn(this.tmp.x, this.tmp.y - 0.4, this.tmp.z, back.x * sp * 0.3 + rnd(-1, 1), rnd(-0.5, 1.5), back.z * sp * 0.3 + rnd(-1, 1), rnd(0.35, 0.7), rnd(0.1, 0.2), this.flame, 0, 1, { kind: P_EMBER, hdr: 2.9 });
    }
    // eyes burn like comets: a bright streak torn off each eye, a snort of embers from the nostrils
    if (sp > 3 && !this.hidden) {
      for (const eye of M.eyes) { eye.getWorldPosition(this.tmp); g.fx.glow.spawn(this.tmp.x, this.tmp.y, this.tmp.z, back.x * (6 + sp * 0.35), rnd(-0.2, 0.5), back.z * (6 + sp * 0.35), 0.28 + kk * 0.2, 0.07, 0xffe08a, 0, 0, { kind: P_STREAK, hdr: 3.4 }); }
      if (Math.random() < 0.5) { M.nostrils[Math.random() < 0.5 ? 0 : 1].getWorldPosition(this.tmp); g.fx.glow.spawn(this.tmp.x, this.tmp.y, this.tmp.z, -back.x * 3 + rnd(-1, 1), rnd(0, 1.5), -back.z * 3 + rnd(-1, 1), rnd(0.25, 0.5), rnd(0.07, 0.12), this.flame, 0, 1, { kind: P_EMBER, hdr: 2.6 }); }
    }
    if (this.speed > 40) {
      for (let n = 0; n < 4; n++) g.fx.glow.spawn(this.pos.x + rnd(-1.4, 1.4), this.pos.y + rnd(0.3, 3.2), this.pos.z + rnd(-1.4, 1.4), back.x * 14, rnd(-0.2, 0.6), back.z * 14, rnd(0.18, 0.32), rnd(0.07, 0.11), this.spark, 0, 2, { kind: P_STREAK, hdr: 2.6 });
      this.ghostT -= dt;
      if (this.ghostT <= 0) { this.ghostT = 0.14; g.fx.ghost(M.group, this.flame, 0.24, 0.1); }
    }
    // Mach cone
    const cv = smooth(28, 80, this.speed);
    this.cone.visible = cv > 0.02;
    if (this.cone.visible) {
      this.cone.position.set(this.pos.x + Math.sin(this.lag) * 2.3, this.pos.y + 1.9 + r, this.pos.z + Math.cos(this.lag) * 2.3);
      this.cone.rotation.set(0, this.lag, 0);
      const len = 3 + cv * 9, rad = 0.9 + cv * 2.0; this.cone.scale.set(rad, rad, len);
      this.coneM.uniforms.uA.value = cv * 0.45;
    }
  }
}

// ================================================================ the script
interface Leg { A: THREE.Vector3; B: THREE.Vector3; C: THREE.Vector3; ta: number; tb: number; dir: THREE.Vector3 }
interface State {
  hare: RedHare; legs: Leg[]; legIdx: number; sky: ReturnType<typeof skyHalberd>;
  jolt: THREE.Vector3; bump: number; spin: number; embersT: number;
}

const RIDE_THRUST = merge(LB_RIDE, torso(0.25, 0.45), { armR: [-1.52, 0.1, -0.15], elbowR: [-0.05, 0, 0], armL: [-1.4, -0.4, 0.2], elbowL: [-0.2, 0, 0] });
const RIDE_SWEEP = merge(LB_RIDE, torso(-0.85, 0.3), { armR: [-0.35, 0.15, -1.5], elbowR: [-0.15, 0, 0], armL: [-0.7, -0.4, 0.8], elbowL: [-0.4, 0, 0] });
const OVERHEAD = merge(LB_REAR, { armR: [-2.9, 0.2, -0.3], armL: [-2.9, -0.2, 0.3] });
const DIVE = merge(torso(-0.5, 0.7), LBST[3], { armR: [-1.35, 0.25, -0.3], armL: [-1.2, -0.35, 0.25], P: [0, -0.15, 0] });
const SLAM = merge(torso(-0.35, 0.55), LBST[3], { armR: [-0.95, 0.2, -0.3], elbowR: [-0.1, 0, 0], armL: [-1.1, -0.3, 0.25], P: [0, -0.32, 0] });

/** intersection of the line org + dir*t with the arena circle — keeps long FX inside the arena */
function chord(org: THREE.Vector3, dir: THREE.Vector3, R: number) {
  const b = org.x * dir.x + org.z * dir.z, c = org.x * org.x + org.z * org.z - R * R, r = Math.sqrt(Math.max(0, b * b - c));
  return [-b - r, -b + r] as const;
}

export function luboRScriptLegacy(s: ArtScene) {
  const { c, v, col, g } = s, lb = c as Lubao;
  const FIRE = col[0], GOLD = col[1];
  const fwd = s.fwd, org = s.origin, vfx = s.vfx;
  const yawF = Math.atan2(fwd.x, fwd.z);

  s.at(0, () => {
    const a0 = Math.atan2(fwd.z, fwd.x), RAD = 16, pts: THREE.Vector3[] = [];
    const edge = (ang: number, side: number) => {
      const p = V(org.x + Math.cos(ang) * RAD * side, 0, org.z + Math.sin(ang) * RAD * side), r = Math.hypot(p.x, p.z);
      if (r > ARENA_SAFE) { p.x *= ARENA_SAFE / r; p.z *= ARENA_SAFE / r; }
      return p;
    };
    for (let i = 0; i < 6; i++) pts.push(edge(a0 + i * 0.45 * (i % 2 ? 1 : -1), i % 2 ? -1 : 1));
    pts.push(edge(a0 + 0.35, 1));                          // 6: comes in from the +fwd flank
    pts.push(s.rel(-5, 0, 0).setY(0));                     // 7: runs through the foe and pulls up behind him — where the leap begins
    const legs: Leg[] = [];
    for (let i = 0; i < 8; i++) {
      const A = i === 0 ? c.pos.clone().setY(0) : pts[i - 1].clone(), B = pts[i].clone();
      const dir = B.clone().sub(A).setY(0).normalize();
      const lat = V(dir.z, 0, -dir.x).multiplyScalar((i % 2 ? 1 : -1) * 1.7);
      const M = org.clone().add(lat).setY(0), C = M.clone().multiplyScalar(2).sub(A.clone().add(B).multiplyScalar(0.5));
      legs.push({ A, B, C, dir, ta: i === 0 ? 0 : i * 0.4 - 0.2, tb: i === 0 ? 0.2 : i * 0.4 + 0.2 });
    }
    const hare = new RedHare(g, vfx, FIRE, GOLD, 6.4);
    hare.pos.copy(c.pos).setY(0); hare.yawT = hare.lag = yawF;
    bladeTrail(g, vfx, lb, 6.2, 0xfff2c8, FIRE);
    const sky = skyHalberd(g, vfx, lb, 0xfff0c0, FIRE, 6.2);
    s.vars.R = { hare, legs, legIdx: -1, sky, jolt: V(), bump: 0, spin: 0, embersT: 0 } satisfies State;
    audio.warHorn(); s.sfx.drum(6, 0.09, 78);
    g.fx.light(c.pos.clone().setY(2), FIRE, 40, 0.5, 16);
  });
  const R = s.vars.R as State | undefined;
  if (!R) return;
  const { hare } = R, t = s.t, dt = s.dt;

  // ---------------------------------------------------------------- the eight passes (same hit clock as ever: t = 0, 0.4 … 2.8)
  s.every(0, 2.8, 0.4, i => {
    const leg = R.legs[i], dir = leg.dir.clone();
    s.hit(0.06, { power: 0.8 }); s.sfx.slash(0.7); s.sfx.whoosh(0.4, 1200, 0.4); s.sfx.drum(2, 0.07, 70 + i * 4);
    const hit = v.center(), yaw = Math.atan2(dir.x, dir.z);
    R.jolt.addScaledVector(dir, 1.5); R.bump = 1; R.spin += (i % 2 ? 1 : -1) * 9;
    // the cut itself: a wide slash plane across the victim, a sonic disc on the line of travel, a blast of streaks along it
    g.fx.slash(v.pos, yaw + Math.PI / 2, { roll: (i % 2 ? 0.65 : -0.65) + i * 0.16, a0: -150, a1: 135, r: 3.1, w: 2.0, col: i % 2 ? GOLD : FIRE }, 1.35, 1.1, { power: 0.95, theme: lb.theme });
    vfx.crescent(hit, yaw, 0, 5.6, i % 2 ? GOLD : FIRE, col[2], 0.3, { pitch: -Math.PI / 2, width: 0.22 });
    discBlast(g, vfx, hit, dir, 5.0, GOLD, 0.3);
    g.fx.star(hit, 0xfff0c0, 4.5, 0.16, 4);
    g.fx.sparks(hit, 14, GOLD, 13, 0.08);
    for (let n = 0; n < 30; n++) {
      const sp = rnd(14, 34);
      g.fx.glow.spawn(hit.x + rnd(-0.4, 0.4), hit.y + rnd(-0.8, 0.8), hit.z + rnd(-0.4, 0.4), dir.x * sp + rnd(-3, 3), rnd(-1, 4), dir.z * sp + rnd(-3, 3), rnd(0.25, 0.5), rnd(0.07, 0.13), n % 3 ? FIRE : 0xfff0c0, 6, 3, { kind: P_STREAK, hdr: 2.8 });
    }
    g.fx.dustPuff(v.pos, 6, 0xc9a77c, 1.6);
    g.fx.light(hit, FIRE, 36, 0.22, 15);
    g.post.shockAt(hit.clone(), 1.0, 1.6, 0.5);
    s.shake(0.38);
    groundStreak(g, vfx, leg.A, leg.B, 0xfff0c8, FIRE, 2.6 + (7 - i) * 0.25, 2.3);
  });

  // a new leg begins: fresh pose (couched thrust / outward sweep alternate); skid-turn FX at the edge we just left
  const legNow = R.legs.findIndex(l => t >= l.ta && t < l.tb);
  if (t < 3.0 && legNow >= 0 && legNow !== R.legIdx) {
    if (R.legIdx >= 0) {
      const e = R.legs[R.legIdx].B;
      g.fx.dustPuff(e, 10, 0xc9a77c, 2.2); g.fx.ring(e, 4, FIRE, 0.35, 0.1);
      for (let n = 0; n < 24; n++) g.fx.glow.spawn(e.x, 0.3, e.z, rnd(-8, 8), rnd(2, 8), rnd(-8, 8), rnd(0.4, 0.8), rnd(0.08, 0.15), n % 2 ? FIRE : GOLD, 14, 1, { kind: P_EMBER, hdr: 2.8 });
      s.sfx.whoosh(0.3, 800, 0.3);
    }
    R.legIdx = legNow;
    if (legNow < 7) s.pose(c, legNow % 2 ? RIDE_SWEEP : RIDE_THRUST);
  }

  if (t < 3.0) {
    const leg = R.legs[Math.max(0, Math.min(7, legNow < 0 ? R.legIdx : legNow))];
    const u = clamp((t - leg.ta) / (leg.tb - leg.ta), 0, 1), e = u * u * (3 - 2 * u), i1 = 1 - e;
    const p = V(i1 * i1 * leg.A.x + 2 * i1 * e * leg.C.x + e * e * leg.B.x, 0, i1 * i1 * leg.A.z + 2 * i1 * e * leg.C.z + e * e * leg.B.z);
    const d = V(2 * i1 * (leg.C.x - leg.A.x) + 2 * e * (leg.B.x - leg.C.x), 0, 2 * i1 * (leg.C.z - leg.A.z) + 2 * e * (leg.B.z - leg.C.z));
    c.pos.copy(p); c.pos.y = 0;
    hare.pos.copy(p);
    if (d.lengthSq() > 0.01) hare.yawT = Math.atan2(d.x, d.z);
    c.yaw = hare.lag; c.root.rotation.y = hare.lag;
    hare.rear = smooth(2.78, 3.0, t);                       // the last run ends in a rear-up
    if (t > 2.88) s.pose(c, OVERHEAD);
    if (dt > 0 && hare.speed > 30) {                        // scorched wake
      g.world.tint(c.pos.x, c.pos.z, 1.0, 0xff4010, 1, 0.03);
      for (let n = 0; n < 2; n++) g.fx.dust.spawn(c.pos.x + rnd(-1, 1), 0.2, c.pos.z + rnd(-1, 1), rnd(-3, 3), rnd(1, 4), rnd(-3, 3), rnd(0.4, 0.8), rnd(0.25, 0.5), 0x5a4a3a, 4, 1.2);
    }
  }

  // ---------------------------------------------------------------- the victim: juggled in the air by qi
  if (t < 3.85) {
    R.jolt.multiplyScalar(Math.exp(-8 * dt)); R.bump *= Math.exp(-7 * dt); R.spin *= Math.exp(-2.2 * dt);
    const lift = smooth(0, 2.8, t);
    v.pos.set(org.x + R.jolt.x, 1.05 + lift * 1.0 + R.bump * 0.55, org.z + R.jolt.z); v.vel.set(0, 0, 0);
    v.root.rotation.y += (R.spin + (t < 3.0 ? 4 : 2)) * dt;
    if (t > 3.0 && dt > 0 && Math.random() < 0.6) g.fx.chargeIn(v.pos.clone().setY(v.pos.y + 0.8), Math.random() < 0.5 ? FIRE : GOLD, 1, 3.4);
  }

  // ---------------------------------------------------------------- dismount: Xích Thố rears, neighs and pours its flame into the halberd
  s.at(2.85, () => { s.sfx.roar(1); s.sfx.riser(0.9, 150, 900, 'sawtooth', 0.12); g.fx.ring(hare.pos, 5, FIRE, 0.5, 0.1); g.fx.pillar(hare.pos.clone(), FIRE, 0.7, 1.2, 9); });
  s.at(3.0, () => { s.shake(0.4); g.fx.dustPuff(hare.pos, 14, 0xc9a77c, 3); g.fx.ring(hare.pos, 6, GOLD, 0.45, 0.1); audio.charge(); s.slow(0.5, 0.35); });
  s.at(3.25, () => {
    hare.hide();
    g.fx.burst(hare.pos.clone().setY(2), [FIRE, GOLD, 0xffffff], 50); g.fx.sphereBurst(hare.pos.clone().setY(2.2), 3.6, FIRE, 0.35);
    s.sfx.boom(0.9);
  });
  s.at(3.62, () => { s.slow(0.32, 0.38); audio.gong(); });
  if (t >= 3.0 && t < 3.85) {
    const u = Math.min(1, (t - 3.0) / 0.8);
    if (dt > 0) {                                           // the horse is drawn into the blade
      const tip = V(0, 0, 3.2); lb.lm.halberd.group.localToWorld(tip);
      if (t < 3.45) for (let n = 0; n < 4; n++) {
        const from = hare.pos.clone().add(V(rnd(-1, 1), rnd(0.4, 3), rnd(-1.4, 1.4))), dd = tip.clone().sub(from), L = Math.max(0.1, dd.length());
        g.fx.glow.spawn(from.x, from.y, from.z, dd.x / L * 18, dd.y / L * 18, dd.z / L * 18, L / 18, rnd(0.1, 0.2), n % 2 ? FIRE : GOLD, 0, 0, { kind: P_EMBER, hdr: 3 });
      }
      g.fx.chargeIn(tip, Math.random() < 0.5 ? FIRE : GOLD, 3, 5);
    }
    R.sky.power = smooth(3.0, 3.72, t);
    // the leap (same arc as before: from 5 behind the foe to 0.8 in front, 10 high at the apex)
    s.place(c, org.clone().addScaledVector(fwd, THREE.MathUtils.lerp(-5, -0.8, u)));
    c.pos.y = 1 + Math.sin(u * Math.PI) * 10; s.face(c, org);
    if (u < 0.66) s.pose(c, OVERHEAD); else s.pose(c, DIVE);
    if (dt > 0 && Math.random() < 0.3) g.fx.ghost(c.root, GOLD, 0.2, 0.25);
  }

  // ---------------------------------------------------------------- the slam (damage + finish identical to before)
  s.at(3.85, () => {
    s.flash(1); s.stop(0.14); s.sfx.boom(2); s.vfx.crater(s.origin, 7, 0x401000);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      for (let k = 1; k <= 4; k++) {
        const p = s.origin.clone().add(V(Math.cos(a) * k * 3.5, 0, Math.sin(a) * k * 3.5));
        g.world.tint(p.x, p.z, 1, 0x200400, 1, 0.01); vfx.pillar(p, 0.6, 6, col[1], col[0], 0.6, 'fire', k * 0.06);
      }
    }
    vfx.shock(org.clone().setY(0.1), 20, FIRE, 1.0, { ground: true });
    s.finish({ kb: 12, up: 10 });
    // — presentation on top —
    c.pos.set(org.x - fwd.x * 0.8, 0, org.z - fwd.z * 0.8); s.pose(c, SLAM); R.sky.burn = 1;
    const ch = chord(org, fwd, 33.5), narrow = g.camera.aspect < 1.25;
    fireCurtain(g, vfx, org, fwd, ch, FIRE, 0xfff0c0, narrow ? .55 : .66);
    lavaFissure(g, vfx, org, fwd, ch, FIRE, GOLD);
    vfx.shock(org.clone().setY(0.12), 32, GOLD, 1.3, { ground: true, delay: 0.1 });
    discBlast(g, vfx, org.clone().setY(2.2), fwd, 15, FIRE, 0.55);
    discBlast(g, vfx, org.clone().setY(0.5), UP, 20, GOLD, 0.7);
    const shardSize = narrow ? .72 : .98;
    vfx.shards(org.clone().setY(0.6), 26, 0x5a4538, 16, 2.6, { kind: 'box', size: shardSize, up: 1.5 });
    vfx.shards(org.clone().setY(0.6), 14, 0x2a1c14, 11, 2.2, { kind: 'tetra', size: shardSize, up: 1.9, emissive: 0x7a2208 });
    for (let n = 0; n < 110; n++) {
      const a = rnd(0, 6.283), sp = rnd(6, 20);
      g.fx.dust.spawn(org.x + Math.cos(a) * 1.5, 0.3, org.z + Math.sin(a) * 1.5, Math.cos(a) * sp, rnd(1, 5), Math.sin(a) * sp, rnd(1.0, 2.2), rnd(0.4, 0.9), n % 3 ? 0x6a5040 : 0x3a2a22, 5, 1.3);
      if (n % 2) g.fx.glow.spawn(org.x, 0.8, org.z, Math.cos(a) * sp * 0.8, rnd(5, 16), Math.sin(a) * sp * 0.8, rnd(0.8, 1.6), rnd(0.1, 0.22), n % 4 ? FIRE : GOLD, 9, 0.4, { kind: P_EMBER, hdr: 3 });
    }
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + yawF; g.fx.crack(org.clone().add(V(Math.cos(a) * 3, 0, Math.sin(a) * 3)), 7, FIRE); }
    g.post.impactFrame(0.05, GOLD); g.post.punch(1.2, 1.0, org.clone().setY(1.2), g.camera);
    g.post.shockAt(org.clone().setY(1.2), 1.2, 1.8, 0.8); g.post.shockAt(org.clone().setY(0.4), 1.0, 2.4, 1.0);
    g.fx.light(org.clone().setY(3), 0xffc070, 45, 0.7, 26);
    s.shake(1.2); s.sfx.crack(); s.sfx.thunder(1); s.sfx.gong(80);
    g.fx.landing(c.pos, 1);
  });
  if (t >= 3.85) {
    R.sky.power = Math.max(0, R.sky.power - dt * 1.9);
    if (t > 4.4) s.pose(c, LBST[3]);
    if (t > 5.3) s.pose(c, LBST[0]);
    R.embersT -= dt;                                        // dying embers fall over the crater; the cut line keeps burning
    if (t < 6.1 && R.embersT <= 0 && dt > 0) {
      R.embersT = 0.03;
      for (let n = 0; n < 3; n++) { const a = rnd(0, 6.283), r = rnd(0, 13); g.fx.glow.spawn(org.x + Math.cos(a) * r, rnd(3, 9), org.z + Math.sin(a) * r, rnd(-1.5, 1.5), rnd(-3.5, -1), rnd(-1.5, 1.5), rnd(1.0, 1.8), rnd(0.07, 0.13), n % 2 ? FIRE : GOLD, 0, 0.6, { kind: P_EMBER, hdr: 2.6 }); }
      const along = rnd(-12, 12); g.fx.glow.spawn(org.x + fwd.x * along, 0.2, org.z + fwd.z * along, rnd(-1, 1), rnd(3, 8), rnd(-1, 1), rnd(0.6, 1.2), rnd(0.1, 0.2), FIRE, -1, 1, { kind: P_EMBER, hdr: 2.8 });
    }
  }

  cinematography(s, hare);
}

// ================================================================ ground split along the line of the cut
function lavaFissure(g: Game, vfx: ArtVFX, org: THREE.Vector3, fwd: THREE.Vector3, ch: readonly [number, number], hot: number, mid: number) {
  const len = ch[1] - ch[0], midT = (ch[0] + ch[1]) / 2, life = 4.2;
  const m = mat(g, /* glsl */`
    uniform vec3 uHot; uniform vec3 uMid; uniform float uP; uniform float uCool; varying vec2 vUv;
    void main(){
      float d = abs(vUv.x - 0.5)*2.0, along = abs(vUv.y - 0.5)*2.0;       // along: 0 at the impact, 1 at the tips
      float spread = smoothstep(along - 0.05, along + 0.02, uP);
      float jag = (fbm(vec2(vUv.y*26.0, 1.7)) - 0.5) * 0.35;
      float crack = 1.0 - smoothstep(0.02, 0.16 + 0.12*(1.0-along), abs(d + jag));
      float branch = smoothstep(0.82, 0.95, vn(vec2(vUv.y*34.0, d*9.0 + 3.0))) * (1.0 - d);
      float lava = (crack + branch*0.8) * spread;
      float flick = 0.7 + 0.5*vn(vec2(vUv.y*30.0 - uT*3.0, d*6.0));
      vec3 c = (uHot*pow(crack,3.0)*2.4*spread + uMid*lava*1.6) * flick * (1.0 - uCool*0.85);
      gl_FragColor = vec4(c*uA, 1.0);
    }`, { uHot: { value: col3(0xfff0c0) }, uMid: { value: col3(mid, 1.2) }, uP: { value: 0 }, uCool: { value: 0 } });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(7.5, len), m);
  plane.rotation.x = -Math.PI / 2; plane.rotation.z = Math.PI; plane.position.y = 0.09;
  const bedM = new THREE.MeshBasicMaterial({ color: 0x0a0504, transparent: true, opacity: 0, depthWrite: false });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(6.4, len), bedM);
  bed.rotation.x = -Math.PI / 2; bed.position.y = 0.06;
  const grp = new THREE.Group(); grp.add(bed, plane);
  grp.position.set(org.x + fwd.x * midT, 0, org.z + fwd.z * midT); grp.rotation.y = Math.atan2(fwd.x, fwd.z);
  let jets = 0;
  vfx.attach(grp, life, (k, dt) => {
    const age = (1 - k) * life;
    m.uniforms.uP.value = clamp(age / 0.45, 0, 1.1);
    m.uniforms.uCool.value = smooth(1.8, 4.2, age);
    m.uniforms.uA.value = Math.min(1, k * 3);
    bedM.opacity = Math.min(0.7, age * 4) * Math.min(1, k * 2);
    if (dt > 0 && age < 2.2) {
      jets -= dt;
      if (jets <= 0) {
        jets = 0.06;
        const side = Math.random() < 0.5 ? -1 : 1, off = rnd(0.02, 1) * (len / 2) * Math.min(1, age / 0.4) * side;
        const x = org.x + fwd.x * (midT + off), z = org.z + fwd.z * (midT + off);
        g.fx.glow.spawn(x, 0.1, z, rnd(-1.2, 1.2), rnd(6, 14), rnd(-1.2, 1.2), rnd(0.5, 1.0), rnd(0.12, 0.22), Math.random() < 0.6 ? hot : 0xfff0c0, 12, 0.6, { kind: P_EMBER, hdr: 3 });
        if (Math.random() < 0.18) g.fx.pillar(V(x, 0, z), hot, 0.5, 0.5, 4.5);
      }
    }
  });
}

// ================================================================ curtain of fire standing on the line of the cut (replaces a solid light wall: shape stays readable)
function fireCurtain(g: Game, vfx: ArtVFX, org: THREE.Vector3, fwd: THREE.Vector3, ch: readonly [number, number], mid: number, hot: number, intensity: number) {
  const len = ch[1] - ch[0], midT = (ch[0] + ch[1]) / 2, life = 1.5;
  const m = mat(g, /* glsl */`
    uniform vec3 uHot; uniform vec3 uMid; uniform float uP; varying vec2 vUv;
    void main(){
      float along = abs(vUv.x - 0.5)*2.0, h = vUv.y;
      float spread = smoothstep(along - 0.04, along + 0.01, uP);
      float n = fbm(vec2(vUv.x*46.0, h*3.2 - uT*7.0));
      float flame = pow(1.0 - h, 1.5) * smoothstep(0.12, 0.7, n + (1.0-h)*0.5);
      float tongues = smoothstep(0.55, 0.85, vn(vec2(vUv.x*70.0, h*2.0 - uT*9.0))) * (1.0 - h);
      vec3 c = uMid*flame*1.5 + uHot*(pow(1.0-h, 6.0)*1.4 + tongues*0.9);
      gl_FragColor = vec4(c*spread*uA, 1.0);
    }`, { uHot: { value: col3(hot) }, uMid: { value: col3(mid, 1.1) }, uP: { value: 0 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(len, 15).translate(0, 7.5, 0), m);
  const grp = new THREE.Group(); grp.add(quad);
  grp.position.set(org.x + fwd.x * midT, 0.05, org.z + fwd.z * midT); grp.rotation.y = Math.atan2(fwd.x, fwd.z) - Math.PI / 2;
  vfx.attach(grp, life, (k) => { const age = (1 - k) * life; m.uniforms.uP.value = clamp(age / 0.3, 0, 1.1); m.uniforms.uA.value = Math.min(1, k * 2.2) * (age < 0.12 ? 1.5 : 0.75) * intensity; });
}

// ================================================================ camera
function cinematography(s: ArtScene, hare: RedHare) {
  const yawF = Math.atan2(s.fwd.x, s.fwd.z);
  const { c } = s, org = s.origin, fwd = s.fwd, right = s.right;
  const P = (x = 0, y = 0, z = 0) => V(x, y, z);
  const keep = (p: THREE.Vector3) => { const r = Math.hypot(p.x, p.z); if (r > 32) { p.x *= 32 / r; p.z *= 32 / r; } return p; };   // the lens never leaves the bowl
  const cam = (pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend: number) => s.cam({ pos: () => keep(pos()), look, fov, blend });
  const eye = () => org.clone().setY(1.4);
  const side = (r: number, f: number, y: number) => () => org.clone().addScaledVector(right, r).addScaledVector(fwd, f).add(P(0, y));
  const lubo = (y: number) => () => c.pos.clone().add(P(0, y));
  s.at(0, () => cam(side(7.5, -2.5, 1.9), eye, 40, 0));                                       // contact: horse and halberd flash across a tight side frame
  s.at(0.22, () => cam(side(15, -10, 8), eye, 56, 0.28));                                      // chase: wide, to read the zig-zag
  s.at(0.84, () => { const a = yawF + 0.9; cam(() => org.clone().add(P(Math.sin(a) * 7, 0.8, Math.cos(a) * 7)), () => org.clone().setY(1.5), 48, 0); });   // low whoosh-by
  const t0 = 1.52;
  s.at(t0, () => cam(() => org.clone().addScaledVector(fwd, -3).add(P(0, 17 + (s.t - t0) * 5.5, 0)), () => org.clone().setY(0), 54, 0.3));   // crane: the star of fire lines
  s.at(2.12, () => { const t1 = s.t; cam(() => { const a = yawF + 1.05 + (s.t - t1) * 1.0; return org.clone().add(P(Math.sin(a) * 13, 5.2, Math.cos(a) * 13)); }, eye, 52, 0.35); });
  s.at(2.74, () => cam(side(7.5, -3.5, 0.9), lubo(2.3), 42, 0.14));                            // pull-up and rear
  s.at(3.05, () => cam(side(9, -6, 1.2), lubo(1.5), 54, 0.3));                                // the leap, followed upward
  s.at(3.45, () => cam(side(13, -2.5, 5.5), lubo(0.6), 50, 0.4));                             // the giant halberd at the apex, in profile
  s.at(3.74, () => cam(side(3.5, -2.5, 0.6), lubo(1.2), 60, 0));                              // low, looking up at the descent
  s.at(3.85, () => cam(() => org.clone().addScaledVector(fwd, -9).addScaledVector(right, 2.6).add(P(0, 1.7)), () => org.clone().addScaledVector(fwd, 3).setY(2.2), 46, 0));   // down the line of the cut: the light wall is a thin white seam
  s.at(4.3, () => cam(side(13, -10, 15), () => org.clone().addScaledVector(fwd, 1).setY(0.8), 54, 0.8));   // crane-out: the fissure, dust ring and debris
  s.at(5.25, () => cam(() => c.pos.clone().addScaledVector(fwd, -5.5).addScaledVector(right, 2.2).add(P(0, 1.8)), () => org.clone().addScaledVector(fwd, 1).setY(2.0), 44, 0.7));   // settle behind Lubo
}
