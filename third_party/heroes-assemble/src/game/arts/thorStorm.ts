import * as THREE from 'three';
import type { ArtScene } from './director';

/**
 * THOR · STORMBREAKER — macro-weather toolkit for the 3v3 Ultimate Art.
 *
 *  • StormSky  : painted storm dome + stacked cloud decks (polar-warped fbm, chunky world-space pixels,
 *                banded shading, ridged lightning veins) that can spiral, compress into the blade and fall.
 *  • BoltBatch : ONE ring-buffered mesh holding every procedural branching lightning bolt (midpoint
 *                displacement + recursive branches). Thousands of segments, one draw call.
 *  • Bifrost   : GPU-driven rainbow ribbons spiralling into the axe + a banded rainbow beam trail.
 *  • RockField : instanced rigid-ish debris (gravity, bounce, friction, spin).
 *  • Grooves   : the two furrows ploughed by Mjölnir.
 * Everything is registered through ArtVFX.attach so a round reset / abort removes it, and
 * `dispose()` restores the fog, background and caster mood.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const ease = (u: number) => u * u * (3 - 2 * u);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=.5; } return s; }
`;

// ------------------------------------------------------------------------------------------------ bolts
const SEG_MAX = 84, SLOTS = 90;
export interface BoltOpts { width?: number; jag?: number; dur?: number; branch?: number; levels?: number }

export class BoltBatch {
  readonly mesh: THREE.Mesh;
  private slot = 0;
  private used = new Int32Array(SLOTS);
  private aA: THREE.BufferAttribute; private aB: THREE.BufferAttribute; private aI: THREE.BufferAttribute; private aT: THREE.BufferAttribute;
  private mat: THREE.ShaderMaterial;
  private n = 0;
  constructor(private now: THREE.IUniform) {
    const verts = SLOTS * SEG_MAX * 4;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(verts * 3);
    this.aA = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aB = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aI = new THREE.BufferAttribute(new Float32Array(verts * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aT = new THREE.BufferAttribute(new Float32Array(verts * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aA', this.aA); geo.setAttribute('aB', this.aB); geo.setAttribute('aI', this.aI); geo.setAttribute('aT', this.aT);
    const idx = new Uint32Array(SLOTS * SEG_MAX * 6);
    for (let q = 0; q < SLOTS * SEG_MAX; q++) { const v = q * 4, i = q * 6; idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i); }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uNow: now },
      vertexShader: `attribute vec3 aA; attribute vec3 aB; attribute vec4 aI; attribute vec2 aT; uniform float uNow;
        varying vec2 vT; varying float vS; varying float vL;
        void main(){
          vec4 a = viewMatrix*vec4(aA,1.0), b = viewMatrix*vec4(aB,1.0);
          vec3 d = b.xyz-a.xyz; float l = length(d); d = l>1e-5 ? d/l : vec3(1,0,0);
          vec3 perp = normalize(cross(d, vec3(0.,0.,1.)) + vec3(1e-5));
          float age = (uNow-aT.x)/max(aT.y,1e-3);
          float w = aI.z * (age<0.0||age>1.0 ? 0.0 : 1.0) * (1.0 + (1.0-clamp(age*4.0,0.,1.))*0.6);
          vec4 p = mix(a,b,aI.x); p.xyz += perp*aI.y*w*0.5;
          vT = vec2(age, aI.w); vS = aI.y; vL = aI.z;
          gl_Position = projectionMatrix*p; }`,
      fragmentShader: `varying vec2 vT; varying float vS; varying float vL;
        void main(){
          float age = vT.x; if(age<0.0||age>1.0) discard;
          float f = age<0.10 ? 1.0 : age<0.17 ? 0.25 : age<0.27 ? 1.0 : 1.0-smoothstep(0.27,1.0,age);
          float s = abs(vS);
          vec3 c;
          if (s < 0.34) c = vec3(2.1,2.2,2.5);
          else if (s < 0.72) c = vec3(0.35,1.05,1.7)*1.5;
          else { if (f < 0.5) discard; c = vec3(0.5,0.28,1.0)*0.9; }
          gl_FragColor = vec4(c*f, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  private put(slot: number, j: number, a: THREE.Vector3, b: THREE.Vector3, width: number, t: number, born: number, dur: number) {
    const base = (slot * SEG_MAX + j) * 4;
    for (let k = 0; k < 4; k++) {
      const end = k >> 1, side = k & 1 ? 1 : -1, v = base + k;
      this.aA.setXYZ(v, a.x, a.y, a.z); this.aB.setXYZ(v, b.x, b.y, b.z);
      this.aI.setXYZW(v, end, side, width, t); this.aT.setXY(v, born, dur);
    }
  }
  private jagged(a: THREE.Vector3, b: THREE.Vector3, depth: number, amp: number, out: THREE.Vector3[]) {
    if (depth === 0) { out.push(b); return; }
    const m = a.clone().lerp(b, 0.5), d = b.clone().sub(a), l = d.length();
    if (l > 1e-4) {
      d.divideScalar(l);
      const r = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); r.addScaledVector(d, -r.dot(d));
      m.addScaledVector(r.normalize(), amp * rnd(0.3, 1));
    }
    this.jagged(a, m, depth - 1, amp * 0.56, out); this.jagged(m, b, depth - 1, amp * 0.56, out);
  }
  /** One bolt = trunk + recursive branches, written into a ring-buffer slot. */
  add(a: THREE.Vector3, b: THREE.Vector3, o: BoltOpts = {}) {
    const slot = this.slot; this.slot = (this.slot + 1) % SLOTS;
    const born = this.now.value as number, dur = o.dur ?? 0.55;
    let count = 0;
    const gen = (p0: THREE.Vector3, p1: THREE.Vector3, w: number, level: number) => {
      const len = p0.distanceTo(p1), depth = len > 36 ? 5 : len > 14 ? 4 : 3;
      const pts = [p0.clone()]; this.jagged(p0, p1, depth, len * (o.jag ?? 0.16), pts);
      const n = pts.length - 1;
      for (let i = 1; i <= n && count < SEG_MAX; i++) this.put(slot, count++, pts[i - 1], pts[i], w * (1 - 0.3 * (i / n)), i / n, born, dur);
      if (level >= (o.levels ?? 2)) return;
      const dir = p1.clone().sub(p0).normalize();
      for (let i = 2; i < n - 1; i++) {
        if (Math.random() > (o.branch ?? 0.2) * (level ? 0.6 : 1)) continue;
        const bd = dir.clone().multiplyScalar(0.7).add(V(rnd(-1, 1), rnd(-0.9, 0.5), rnd(-1, 1)).multiplyScalar(0.9)).normalize();
        gen(pts[i], pts[i].clone().addScaledVector(bd, len * rnd(0.12, 0.3) * (level ? 0.7 : 1)), w * 0.5, level + 1);
      }
    };
    gen(a, b, o.width ?? 0.22, 0);
    const clearTo = Math.max(count, this.used[slot]);
    for (let j = count; j < clearTo; j++) this.put(slot, j, a, a, 0, 0, 0, 0);
    this.used[slot] = count; this.n++;
    const v0 = slot * SEG_MAX * 4, vc = clearTo * 4;
    for (const [att, size] of [[this.aA, 3], [this.aB, 3], [this.aI, 4], [this.aT, 2]] as const) { att.addUpdateRange(v0 * size, vc * size); att.needsUpdate = true; }
  }
  get total() { return this.n; }
}

// ------------------------------------------------------------------------------------------------ sky
const DOME_FS = NOISE + `varying vec3 vD; uniform float uCover; uniform float uFlash; uniform float uPh; uniform float uDim;
  void main(){
    vec3 d = normalize(vD); float y = d.y;
    float h = smoothstep(-0.05, 0.55, y);
    vec3 hor = vec3(0.17,0.12,0.36), zen = vec3(0.025,0.02,0.07);
    vec3 c = mix(hor, zen, h);
    vec2 uv = d.xz/(y+0.3); vec2 q = floor(uv*16.)/16.;
    float n = fbm(q*1.5 + vec2(uPh*0.05, -uPh*0.03));
    float b = floor(n*4.)/3.;
    c *= 0.5 + 0.7*b;
    c = pow(c, vec3(2.0));
    c += vec3(0.08,0.12,0.28)*uFlash*(0.3+0.7*b);
    c += vec3(0.1,0.35,0.55)*smoothstep(0.25,0.0,y)*0.5*uCover;
    c *= uDim;
    gl_FragColor = vec4(c, uCover);
  }`;

const DECK_FS = NOISE + `varying vec3 vW; uniform vec2 uC; uniform float uRad, uHole, uCell, uPh, uFlow, uTwist, uSeed, uAlpha, uGlow, uBif, uVein, uFlash, uT;
  void main(){
    vec2 p = vW.xz - uC;
    vec2 qc = (floor(p/uCell)+0.5)*uCell;
    float r = length(qc)/uRad;
    if (r > 1.0) discard;
    float th = atan(qc.y, qc.x);
    float lr = log(r*uRad*0.07 + 0.06);
    float a = th + lr*uTwist + uPh;
    vec2 dom = vec2(cos(a), sin(a))*1.7 + vec2(lr*1.3 + uFlow, lr*0.7) + uSeed;
    float n = fbm(dom), n2 = fbm(dom*2.3 + n*1.6 + uSeed*1.7);
    float dens = n*0.62 + n2*0.5;
    float env = smoothstep(uHole, uHole+0.1, r) * (1.0 - smoothstep(0.74, 1.0, r));
    dens *= env;
    float thr = 0.33;
    if (dens < thr) discard;
    float b = floor(clamp((dens-thr)/(0.58-thr),0.,0.999)*4.0)/3.0;
    vec3 c = mix(vec3(0.02,0.016,0.05), vec3(0.085,0.06,0.2), smoothstep(0.0,0.5,b));
    c = mix(c, vec3(0.13,0.17,0.36), smoothstep(0.5,1.0,b));
    c = pow(c, vec3(2.0));
    float rim = smoothstep(uHole+0.16, uHole+0.02, r);
    c += vec3(0.3,0.8,1.15)*rim*(0.25+0.75*b)*uGlow*0.7;
    float hue = fract(th/6.2832 + uPh*0.1);
    vec3 rb = 0.5+0.5*cos(6.2832*(hue+vec3(0.0,0.33,0.67)));
    c += rb*rim*rim*uBif*0.55;
    float v = 1.0 - abs(2.0*fbm(dom*3.4 + floor(uT*7.0)*0.37) - 1.0);
    float vein = smoothstep(0.955, 0.992, v)*uVein*step(0.36, dens);
    c += vec3(0.75,1.0,1.5)*vein*2.2;
    c += vec3(0.1,0.16,0.36)*uFlash*b;
    gl_FragColor = vec4(c, uAlpha);
  }`;

const FUNNEL_FS = NOISE + `varying vec2 vUv; uniform float uPh, uAlpha, uGlow;
  void main(){
    float q1 = floor(vUv.x*56.)/56.*9.0 + vUv.y*3.0 - uPh*0.6;
    float q2 = floor(vUv.y*34.)/34.*7.0 - uPh*1.9;
    float n = fbm(vec2(q1, q2));
    float a = n + (1.0 - vUv.y)*0.28;
    if (a < 0.52) discard;
    float b = floor(clamp((a-0.52)/0.3,0.,0.999)*3.0)/2.0;
    vec3 c = pow(mix(vec3(0.05,0.04,0.13), vec3(0.2,0.3,0.6), b), vec3(2.0));
    c += vec3(0.4,0.9,1.3)*pow(1.0-vUv.y, 2.0)*uGlow*(0.4+0.6*b);
    gl_FragColor = vec4(c, uAlpha);
  }`;

const BIF_VS = `attribute float aU; attribute float aSide; attribute float aRib; uniform vec3 uAxe; uniform float uPh, uExt, uScale, uWid, uTurns, uH;
  varying float vU; varying float vSide; varying float vRib;
  vec3 curve(float u, float rib){
    float rad = uScale*pow(1.0-u, 1.55)*(0.55+0.45*fract(rib*3.7));
    float ang = rib*6.2832 + u*uTurns*6.2832 + uPh;
    return uAxe + vec3(cos(ang)*rad, (1.0-u)*uH*(0.6+0.4*fract(rib*5.3)) + 0.3, sin(ang)*rad);
  }
  void main(){
    vU = aU; vSide = aSide; vRib = aRib;
    float u = aU;
    vec3 P0 = curve(u, aRib), P1 = curve(min(1.0,u+0.012), aRib);
    if (u < 1.0-uExt) { P0 = uAxe; P1 = uAxe; }
    vec4 a = viewMatrix*vec4(P0,1.0), b = viewMatrix*vec4(P1,1.0);
    vec3 d = b.xyz-a.xyz; float l = length(d); d = l>1e-5 ? d/l : vec3(1,0,0);
    vec3 perp = normalize(cross(d, vec3(0.,0.,1.)) + vec3(1e-5));
    a.xyz += perp*aSide*uWid*(0.3+0.7*(1.0-u))*0.5;
    gl_Position = projectionMatrix*a; }`;
const BIF_FS = `varying float vU; varying float vSide; varying float vRib; uniform float uPh, uAlpha;
  vec3 band(float i){
    if(i<0.5) return vec3(1.0,0.12,0.12); if(i<1.5) return vec3(1.0,0.5,0.1); if(i<2.5) return vec3(1.0,0.95,0.2);
    if(i<3.5) return vec3(0.2,1.0,0.35); if(i<4.5) return vec3(0.15,0.85,1.0); if(i<5.5) return vec3(0.25,0.35,1.0); return vec3(0.7,0.3,1.0); }
  void main(){
    float k = floor((vSide*0.5+0.5)*6.999);
    float pulse = 0.7 + 0.3*step(0.5, fract(vU*18.0 - uPh*1.4 + vRib*3.0));
    float fade = smoothstep(0.0,0.12,vU) * (0.5 + 0.5*vU);
    gl_FragColor = vec4(band(k)*1.0*pulse*fade*uAlpha, 1.0); }`;

const BEAM_FS = `varying vec2 vUv; uniform float uAlpha, uPh, uLen;
  vec3 band(float i){
    if(i<0.5) return vec3(1.0,0.12,0.12); if(i<1.5) return vec3(1.0,0.5,0.1); if(i<2.5) return vec3(1.0,0.95,0.2);
    if(i<3.5) return vec3(0.2,1.0,0.35); if(i<4.5) return vec3(0.15,0.85,1.0); if(i<5.5) return vec3(0.25,0.35,1.0); return vec3(0.7,0.3,1.0); }
  void main(){
    float ring = floor(vUv.x*7.0);
    float sc = 0.75 + 0.25*step(0.5, fract(vUv.y*uLen*0.5 - uPh*3.0));
    vec3 c = band(mod(ring + floor(vUv.y*uLen*0.25 - uPh*2.0), 7.0))*1.35*sc;
    gl_FragColor = vec4(c*uAlpha, 1.0); }`;

type Tw = { from: number; to: number; t0: number; dur: number; fn: (u: number) => number };

export class ThorStorm {
  readonly bolts: BoltBatch;
  private readonly g: ArtScene['g'];
  private readonly full: boolean;
  private v: Record<string, number> = { cover: 0, pull: 0, spin: 0.8, compress: 0, collapse: 0, fade: 1, vein: 0, glow: 0.2, bif: 0, ext: 0, funnel: 0, flash: 0, dim: 1, spreadK: 1 };
  private tw = new Map<string, Tw>();
  private ph = 0; private flow = 0;
  readonly axe = V(0, 26, 0);
  private dome: THREE.Mesh; private decks: THREE.Mesh[] = []; private funnel: THREE.Mesh; private spiral: THREE.Mesh; private trail: THREE.Mesh;
  private deckMats: THREE.ShaderMaterial[] = [];
  private domeMat: THREE.ShaderMaterial; private funnelMat: THREE.ShaderMaterial; private bifMat: THREE.ShaderMaterial; private trailMat: THREE.ShaderMaterial;
  private saved: { fog: THREE.Color | null; bg: THREE.Color | null } = { fog: null, bg: null };
  private dark = new THREE.Color(0x120d2a);
  private mood: [number, number, number];
  private tmp = new THREE.Color();
  rocks: RockField; grooves: Groove[] = [];
  disposed = false;

  constructor(private s: ArtScene) {
    const g = this.g = s.g;
    this.mood = [s.c.moodDim, s.c.moodCol, s.c.moodAmt];
    this.full = g.post.cinematic;
    const fx = g.fx, vfx = s.vfx, life = s.def.dur + 4;
    this.bolts = new BoltBatch(fx.timeU);
    this.bolts.mesh.name = 'art-thor-storm-bolts';
    vfx.attach(this.bolts.mesh, life);

    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uCover: { value: 0 }, uFlash: { value: 0 }, uPh: { value: 0 }, uDim: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: DOME_FS,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(340, 32, 16), this.domeMat);
    this.dome.renderOrder = -6; this.dome.frustumCulled = false; this.dome.visible = false;
    vfx.attach(this.dome, life);

    const n = this.full ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const m = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
        uniforms: {
          uC: { value: new THREE.Vector2() }, uRad: { value: 100 }, uHole: { value: 0.1 }, uCell: { value: 1.7 + i * 0.12 }, uPh: { value: 0 }, uFlow: { value: 0 },
          uTwist: { value: 1.6 + i * 0.25 }, uSeed: { value: i * 7.31 }, uAlpha: { value: 0 }, uGlow: { value: 0.3 }, uBif: { value: 0 }, uVein: { value: 0 }, uFlash: { value: 0 }, uT: fx.timeU,
        },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
        fragmentShader: DECK_FS,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
      mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = -5 + i * 0.1; mesh.frustumCulled = false; mesh.visible = false;
      this.decks.push(mesh); this.deckMats.push(m);
      vfx.attach(mesh, life);
    }
    this.funnelMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uPh: { value: 0 }, uAlpha: { value: 0 }, uGlow: { value: 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: FUNNEL_FS,
    });
    const fg = new THREE.CylinderGeometry(1, 0.07, 1, 28, 1, true); fg.translate(0, 0.5, 0);
    this.funnel = new THREE.Mesh(fg, this.funnelMat); this.funnel.visible = false; this.funnel.renderOrder = 1; this.funnel.frustumCulled = false;
    vfx.attach(this.funnel, life);

    const RIB = this.full ? 6 : 4, SEG = 72;
    const aU: number[] = [], aS: number[] = [], aR: number[] = [], idx: number[] = [];
    for (let r = 0; r < RIB; r++) for (let i = 0; i <= SEG; i++) for (const sd of [-1, 1]) { aU.push(i / SEG); aS.push(sd); aR.push(r / RIB); }
    for (let r = 0; r < RIB; r++) for (let i = 0; i < SEG; i++) { const b = (r * (SEG + 1) + i) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(aU.length * 3), 3));
    bg.setAttribute('aU', new THREE.Float32BufferAttribute(aU, 1)); bg.setAttribute('aSide', new THREE.Float32BufferAttribute(aS, 1)); bg.setAttribute('aRib', new THREE.Float32BufferAttribute(aR, 1));
    bg.setIndex(idx);
    this.bifMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uAxe: { value: this.axe }, uPh: { value: 0 }, uExt: { value: 0 }, uScale: { value: 30 }, uWid: { value: 2.2 }, uTurns: { value: 1.6 }, uH: { value: 30 }, uAlpha: { value: 1 } },
      vertexShader: BIF_VS, fragmentShader: BIF_FS,
    });
    this.spiral = new THREE.Mesh(bg, this.bifMat); this.spiral.frustumCulled = false; this.spiral.visible = false; this.spiral.renderOrder = 7;
    vfx.attach(this.spiral, life);

    const tg = new THREE.CylinderGeometry(1, 1, 1, 21, 1, true); tg.translate(0, 0.5, 0);
    this.trailMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uAlpha: { value: 0 }, uPh: { value: 0 }, uLen: { value: 10 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: BEAM_FS,
    });
    this.trail = new THREE.Mesh(tg, this.trailMat); this.trail.visible = false; this.trail.frustumCulled = false; this.trail.renderOrder = 7;
    vfx.attach(this.trail, life);

    this.rocks = new RockField(s, this.full ? 150 : 70);

    const f = g.scene.fog as THREE.Fog | null, bgc = g.scene.background as THREE.Color | null;
    this.saved.fog = f?.color ? f.color.clone() : null;
    this.saved.bg = bgc && (bgc as THREE.Color).isColor ? bgc.clone() : null;
  }

  to(key: string, value: number, dur = 0.5, fn: (u: number) => number = ease) {
    this.tw.set(key, { from: this.v[key], to: value, t0: this.s.t, dur: Math.max(1e-3, dur), fn });
  }
  set(key: string, value: number) { this.tw.delete(key); this.v[key] = value; }
  get(key: string) { return this.v[key]; }
  strike(a = 1) { this.v.flash = Math.max(this.v.flash, a); }

  trailTo(a: THREE.Vector3, b: THREE.Vector3, radius: number, alpha: number) {
    const d = b.clone().sub(a), len = d.length();
    this.trail.visible = alpha > 0.01 && len > 0.1;
    this.trail.position.copy(a); this.trail.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    this.trail.scale.set(radius, len, radius);
    this.trailMat.uniforms.uAlpha.value = alpha; this.trailMat.uniforms.uLen.value = len;
  }

  tick() {
    if (this.disposed) return;
    const s = this.s, dt = s.dt, g = this.g;
    for (const [k, t] of this.tw) {
      const u = clamp01((s.t - t.t0) / t.dur);
      this.v[k] = t.from + (t.to - t.from) * t.fn(u);
      if (u >= 1) this.tw.delete(k);
    }
    const W = this.v;
    this.ph += dt * W.spin; this.flow += dt * (0.25 + W.pull * 1.4) * (W.spin > 0.05 ? 1 : 0);
    W.flash = Math.max(0, W.flash - dt * 5.5);
    const ax = this.axe, comp = W.compress * W.compress, col = W.collapse;
    const visible = W.cover > 0.002;
    this.dome.visible = visible; this.dome.position.set(0, 0, 0);
    const du = this.domeMat.uniforms; du.uCover.value = W.cover * W.fade; du.uFlash.value = W.flash; du.uPh.value = this.ph; du.uDim.value = W.dim;
    const n = this.decks.length;
    for (let i = 0; i < n; i++) {
      const m = this.deckMats[i], mesh = this.decks[i], u = m.uniforms;
      const Rfree = 78 + i * 15;
      const yFree = ax.y + 7 + i * 5.2;
      let y = THREE.MathUtils.lerp(yFree, ax.y + 1.6 + i * 0.4, comp);
      y = THREE.MathUtils.lerp(y, 0.9 + i * 1.1, col);
      const R = Rfree * (1 - 0.93 * comp) * THREE.MathUtils.lerp(1, 1.5 * W.spreadK, col);
      mesh.visible = visible && W.fade > 0.01;
      mesh.position.set(ax.x, y, ax.z); mesh.scale.set(R, R, 1);
      u.uC.value.set(ax.x, ax.z); u.uRad.value = R;
      u.uHole.value = THREE.MathUtils.lerp(0.1 + 0.12 * (1 - W.pull), 0.04, comp);
      u.uPh.value = this.ph * (1 + i * 0.12) * (i % 2 ? -0.8 : 1); u.uFlow.value = this.flow * (1 + i * 0.1);
      u.uAlpha.value = W.cover * W.fade * (1 - i * 0.07);
      u.uGlow.value = W.glow * (1 + comp * 1.2); u.uBif.value = W.bif; u.uVein.value = W.vein; u.uFlash.value = W.flash;
    }
    const fh = 24 * (1 - 0.6 * comp), fr = (13 - 3 * W.pull) * (1 - 0.85 * comp) * (1 - col);
    this.funnel.visible = W.funnel > 0.02 && fr > 0.2;
    this.funnel.position.set(ax.x, ax.y + 0.8, ax.z); this.funnel.scale.set(fr, fh, fr);
    this.funnelMat.uniforms.uPh.value = this.ph; this.funnelMat.uniforms.uAlpha.value = W.funnel * W.fade; this.funnelMat.uniforms.uGlow.value = W.glow * 1.5;
    this.spiral.visible = W.ext > 0.01;
    const bu = this.bifMat.uniforms;
    bu.uExt.value = W.ext; bu.uPh.value = this.ph * 1.3; bu.uScale.value = 34 * (1 - 0.75 * comp) * (1 - col); bu.uH.value = 30 * (1 - 0.5 * comp); bu.uAlpha.value = W.fade;
    this.trailMat.uniforms.uPh.value = this.ph;
    const k = clamp01(W.cover) * 0.88 * W.fade;
    const fog = g.scene.fog as THREE.Fog | null, bgc = g.scene.background as THREE.Color | null;
    if (fog?.color && this.saved.fog) fog.color.copy(this.saved.fog).lerp(this.tmp.copy(this.dark), k);
    if (bgc && (bgc as THREE.Color).isColor && this.saved.bg) bgc.copy(this.saved.bg).lerp(this.tmp.copy(this.dark), k);
    const caster = s.c;
    caster.moodDim = Math.max(this.mood[0], .52 * clamp01(W.cover) * W.fade); caster.moodCol = 0x3a5cd8; caster.moodAmt = 0.45;
    if (W.cover > 0.3 && W.fade > 0.3) g.fx.light(ax.clone().add(V(0, 4, 0)), 0x9fe8ff, 7 + 9 * comp, 0.12, 40);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const g = this.g, fog = g.scene.fog as THREE.Fog | null, bgc = g.scene.background as THREE.Color | null;
    if (fog?.color && this.saved.fog) fog.color.copy(this.saved.fog);
    if (bgc && (bgc as THREE.Color).isColor && this.saved.bg) bgc.copy(this.saved.bg);
    [this.s.c.moodDim, this.s.c.moodCol, this.s.c.moodAmt] = this.mood;
  }
}

// ------------------------------------------------------------------------------------------------ debris physics
export class RockField {
  private mesh: THREE.InstancedMesh;
  private p: { pos: THREE.Vector3; vel: THREE.Vector3; ax: THREE.Vector3; ang: number; spin: number; size: number; life: number; max: number; alive: boolean; rest: number }[] = [];
  private next = 0; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private sc = V(); private col = new THREE.Color();
  constructor(s: ArtScene, n: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.95 }), n);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    for (let i = 0; i < n; i++) { this.p.push({ pos: V(), vel: V(), ax: V(0, 1, 0), ang: 0, spin: 0, size: 0.3, life: 0, max: 1, alive: false, rest: 0 }); this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, this.col.setHex(0x6b5a48)); }
    s.vfx.attach(this.mesh, s.def.dur + 4, (_k, dt) => this.update(dt));
  }
  spawn(at: THREE.Vector3, vel: THREE.Vector3, size: number, color: number, life = 3.2) {
    const i = this.next; this.next = (this.next + 1) % this.p.length;
    const r = this.p[i];
    r.pos.copy(at); r.vel.copy(vel); r.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); r.ang = rnd(0, 6); r.spin = rnd(-9, 9);
    r.size = size; r.life = r.max = life * rnd(0.7, 1.2); r.alive = true; r.rest = 0;
    this.col.setHex(color).multiplyScalar(rnd(0.7, 1.15)); this.mesh.setColorAt(i, this.col);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  burst(at: THREE.Vector3, n: number, speed: number, up: number, dir?: THREE.Vector3, spread = 1, color = 0x6b5a48) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(0.2, 1) * spread;
      const v = V(Math.cos(a) * r, 0, Math.sin(a) * r).multiplyScalar(speed);
      if (dir) v.addScaledVector(dir, speed * rnd(0.4, 1));
      v.y = up * rnd(0.4, 1.2);
      this.spawn(at.clone().add(V(rnd(-0.4, 0.4), 0.2, rnd(-0.4, 0.4))), v, rnd(0.18, 0.62), Math.random() < 0.2 ? 0x2a2f45 : color);
    }
  }
  update(dt: number) {
    if (dt <= 0) return;
    for (let i = 0; i < this.p.length; i++) {
      const r = this.p[i];
      if (!r.alive) continue;
      r.life -= dt;
      if (r.life <= 0) { r.alive = false; this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; }
      const floor = r.size * 0.5;
      if (r.rest < 1) {
        r.vel.y -= 30 * dt; r.pos.addScaledVector(r.vel, dt);
        if (r.pos.y < floor) {
          r.pos.y = floor;
          if (Math.abs(r.vel.y) > 2.2) { r.vel.y *= -0.34; r.vel.x *= 0.72; r.vel.z *= 0.72; r.spin *= 0.6; }
          else { r.vel.y = 0; r.vel.x *= 0.86; r.vel.z *= 0.86; r.spin *= 0.85; if (Math.hypot(r.vel.x, r.vel.z) < 0.4) r.rest = 1; }
        }
        r.ang += r.spin * dt;
      }
      const sz = r.size * Math.min(1, r.life / 0.6);
      this.q.setFromAxisAngle(r.ax, r.ang); this.sc.set(sz, sz * 0.8, sz);
      this.m.compose(r.pos, this.q, this.sc); this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------------ grooves
export class Groove {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial;
  constructor(s: ArtScene, from: THREE.Vector3, dir: THREE.Vector3, side: THREE.Vector3, life: number) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uLen: { value: 0.1 }, uHeat: { value: 1 }, uT: s.g.fx.timeU },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: NOISE + `varying vec2 vUv; uniform float uLen, uHeat, uT;
        void main(){
          float e = abs(vUv.x-0.5)*2.0;
          vec2 q = floor(vec2(vUv.x*7.0, vUv.y*uLen*2.2));
          float n = h21(q);
          vec3 c = mix(vec3(0.045,0.03,0.025), vec3(0.16,0.11,0.08), step(0.62,n));
          float arc = step(0.68, e) * step(0.45, h21(q+floor(uT*9.0)));
          c += vec3(0.4,1.0,1.6)*arc*uHeat*1.6;
          if (e > 0.96) discard;
          gl_FragColor = vec4(c, 0.96); }`,
    });
    const geo = new THREE.BoxGeometry(0.8, 0.02, 1); geo.translate(0, 0, 0.5);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.copy(from).add(side).setY(0.05); this.mesh.rotation.y = Math.atan2(dir.x, dir.z); this.mesh.scale.z = 0.05; this.mesh.renderOrder = 2;
    s.vfx.attach(this.mesh, life, (k) => { this.mat.uniforms.uHeat.value = Math.max(0, Math.min(1, (k - 0.55) / 0.3)); });
  }
  setLength(l: number) { this.mesh.scale.z = Math.max(0.05, l); this.mat.uniforms.uLen.value = l; }
}
