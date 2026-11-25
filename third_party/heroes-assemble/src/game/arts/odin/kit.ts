import * as THREE from 'three';

/**
 * Odin · "Cuộc Săn Hoang Dã" — shared graphics kit.
 * Everything here is procedural: banded / faceted shaders in the game's 3D pixel-art idiom,
 * CPU-integrated particle pools, camera-facing ribbons. No textures, no external assets.
 */
export const PAL = {
  aur: 0x37f5a8, aur2: 0x25d8e8, ice: 0x6fc8ff, deep: 0x0a2a4a,
  ink: 0x080b14, inkB: 0x1a2440, bone: 0xdfe8f0,
  gold: 0xffc23a, blood: 0xd4281c, ember: 0xff7a1e, violet: 0x8a5cff,
};
export const V3 = THREE.Vector3;
export type V3 = THREE.Vector3;
export const clamp = THREE.MathUtils.clamp;
export const sstep = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
export const easeIn = (u: number) => Math.pow(clamp(u, 0, 1), 3);
export const easeIO = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const C = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);

export const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=.5; } return s; }
float band(float x,float n){ return floor(clamp(x,0.,.999)*n)/(n-1.); }
`;

/** Ginnungagap: the primordial gap — Niflheim frost on one horizon, Muspelheim embers on the other, cold stars, aurora ribbons. */
export const SKY = /* glsl */`
vec3 voidSky(vec3 d, float t, float aur){
  float y = d.y;
  vec3 c = mix(vec3(0.006,0.010,0.022), vec3(0.012,0.030,0.075), smoothstep(-0.1,0.9,y));
  vec2 q = d.xz / max(0.25, length(d.xz));
  float side = dot(q, vec2(0.8,0.6));
  vec3 rift = mix(vec3(0.55,0.12,0.03), vec3(0.05,0.34,0.66), smoothstep(-0.35,0.35,side));
  float hor = exp(-abs(y+0.02)*6.0);
  c += rift * hor * (0.30 + 0.5*fbm(q*3.0 + t*0.04));
  vec2 sg = floor(vec2(atan(d.z,d.x)*46.0, y*46.0));
  float sr = h21(sg);
  c += step(0.986,sr) * (0.55+0.45*sin(t*2.6+sr*80.0)) * step(-0.02, y) * vec3(0.75,0.9,1.0) * 1.4;
  float w = fbm(q*2.2 + vec2(t*0.05, 0.0));
  float rib = sin(y*9.0 + w*7.0 - t*0.35 + dot(q,vec2(2.0,1.3))*3.0);
  float m = smoothstep(0.08,0.36,y) * (1.0 - smoothstep(0.62,1.0,y)) * smoothstep(-0.2,0.8,rib);
  float rays = pow(fbm(q*6.0 + vec2(0.0, t*0.25)), 1.6);
  float aI = band(m*(0.4+rays*1.3), 5.0) * aur;
  vec3 aC = mix(vec3(0.12,1.0,0.55), vec3(0.15,0.8,1.0), smoothstep(0.1,0.6,y));
  aC = mix(aC, vec3(0.55,0.3,1.0), smoothstep(0.55,0.95,y)*0.7);
  return c + aC * aI * 1.1;
}`;

type U = Record<string, THREE.IUniform>;
const shader = (vs: string, fs: string, uniforms: U, o: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, transparent: true, depthWrite: false, fog: false, ...o });

const VS_W = `varying vec3 vW; varying vec2 vUv; varying vec3 vD;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vD=normalize(position); gl_Position=projectionMatrix*viewMatrix*w; }`;

// ---------------------------------------------------------------------------------------------
// banded, faceted solid material (ink feathers, bark, bone, spectral warriors)
// ---------------------------------------------------------------------------------------------
export interface BodyOpts {
  base: number; rim?: number; rimPow?: number; alpha?: number; vein?: number; veinFreq?: number;
  tube?: boolean; rise?: boolean; vcol?: boolean; side?: THREE.Side; ghost?: boolean; emis?: number; inst?: boolean;
}
export function bodyMat(time: THREE.IUniform, o: BodyOpts) {
  const defines: Record<string, string> = {};
  if (o.tube) defines.TUBE = '';
  if (o.rise) defines.RISE = '';
  return shader(`varying vec3 vW; varying vec2 vUv; varying vec3 vC; varying float vAge;
    ${o.inst ? 'attribute float aAge;' : ''}
    void main(){ vUv=uv;
      #ifdef USE_INSTANCING
        mat4 im = instanceMatrix;
      #else
        mat4 im = mat4(1.0);
      #endif
      vec4 w = modelMatrix*im*vec4(position,1.0); vW=w.xyz; vC=vec3(1.0);
      #ifdef USE_INSTANCING_COLOR
        vC = instanceColor;
      #endif
      #ifdef USE_COLOR
        vC *= color;
      #endif
      vAge = ${o.inst ? 'aAge' : '1.0'};
      gl_Position = projectionMatrix*viewMatrix*w; }`,
  NOISE + `uniform vec3 uBase, uRim, uVeinC; uniform float uAlpha, uRimPow, uVeinF, uTime, uGrow, uRise, uVeinAmt, uEmis;
    varying vec3 vW; varying vec2 vUv; varying vec3 vC; varying float vAge;
    void main(){
      #ifdef TUBE
        if (vUv.x > uGrow) discard;
      #endif
      float edge = 0.0;
      #ifdef RISE
        float rn = vn(vW.xz*0.25 + vW.y*0.2) * 3.0;
        if (vW.y > uRise + rn) discard;
        edge = 1.0 - smoothstep(0.0, 2.2, uRise + rn - vW.y);
      #endif
      if (vAge <= 0.001) discard;
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
      vec3 V = normalize(cameraPosition - vW);
      if (dot(n,V) < 0.0) n = -n;
      float hot = max(vC.r, max(vC.g, vC.b));
      vec3 L = normalize(vec3(0.35,0.85,0.4));
      float d = dot(n,L)*0.5+0.5;
      float sh = 0.30 + 0.70*band(d, 3.0);
      vec3 col = uBase * min(vC, vec3(1.0)) * sh;
      float rim = pow(1.0 - max(dot(n,V),0.0), uRimPow);
      col += uRim * band(rim, 3.0) * 1.15;
      #ifdef TUBE
        float vp = vUv.x * uVeinF;
      #else
        float vp = vUv.x * uVeinF + vW.y * 0.045;
      #endif
      float vein = step(0.93, fract(vp + vn(vec2(vW.y*0.25, vp*2.0))*0.9 - uTime*0.06)) * uVeinAmt;
      col += uVeinC * vein * (0.7 + 0.5*sin(uTime*3.0 + vp*5.0));
      #ifdef TUBE
        col += uVeinC * 1.2 * smoothstep(uGrow-0.05, uGrow, vUv.x) * step(uGrow, 0.995);
      #endif
      col += uRim * edge * 1.3;
      if (hot > 1.2) col = vC * 0.5 * uEmis;
      gl_FragColor = vec4(col, uAlpha * min(vAge, 1.0)); }`,
  { uBase: { value: C(o.base) }, uRim: { value: C(o.rim ?? PAL.aur, 0.9) }, uVeinC: { value: C(o.vein ?? PAL.aur, 1.5) }, uAlpha: { value: o.alpha ?? 1 },
    uRimPow: { value: o.rimPow ?? 2.6 }, uVeinF: { value: o.veinFreq ?? 6 }, uTime: time, uGrow: { value: 1 }, uRise: { value: 999 }, uVeinAmt: { value: o.vein === undefined ? 0 : 1 }, uEmis: { value: o.emis ?? 1 } },
  { side: o.side ?? THREE.FrontSide, depthWrite: !o.ghost, transparent: !!o.ghost || (o.alpha ?? 1) < 1, vertexColors: !!o.vcol, defines });
}
export const glow = (c: number, k = 2.0, add = false) => new THREE.MeshBasicMaterial({ color: C(c, k), transparent: add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !add, fog: false });

// ---------------------------------------------------------------------------------------------
// Ginnungagap dome
// ---------------------------------------------------------------------------------------------
export function makeDome(time: THREE.IUniform) {
  const m = shader(VS_W, NOISE + SKY + `uniform float uT, uA, uAur, uFlash; uniform vec3 uTint; varying vec3 vD;
    void main(){ vec3 c = voidSky(normalize(vD), uT, uAur); c = mix(c, c*uTint + uTint*0.25*uFlash, uFlash); gl_FragColor = vec4(c, uA); }`,
  { uT: time, uA: { value: 0 }, uAur: { value: 0.25 }, uFlash: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) } }, { side: THREE.BackSide });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(165, 40, 20), m);
  mesh.frustumCulled = false; mesh.renderOrder = -6;
  return { mesh, u: m.uniforms };
}

// ---------------------------------------------------------------------------------------------
// Giếng Mimir: black reflective water with expanding reveal, ripples and light glints
// ---------------------------------------------------------------------------------------------
const MAX_RIP = 14, MAX_GL = 14;
export function makeWater(time: THREE.IUniform) {
  const rip = Array.from({ length: MAX_RIP }, () => new THREE.Vector4(0, 0, -99, 0));
  const lt = Array.from({ length: MAX_GL }, () => new THREE.Vector4(0, 0, 0, 0));
  const lc = Array.from({ length: MAX_GL }, () => new THREE.Vector3(1, 1, 1));
  const m = shader(VS_W, NOISE + SKY + `uniform float uT, uA, uReveal, uAur; uniform vec3 uOrigin; uniform vec4 uRip[${MAX_RIP}]; uniform vec4 uLt[${MAX_GL}]; uniform vec3 uLc[${MAX_GL}];
    varying vec3 vW;
    void main(){
      vec2 p = vW.xz; float dist = length(p - uOrigin.xz);
      float front = uReveal - dist;
      if (front < -0.6) discard;
      vec2 grad = vec2(0.0); float ring = 0.0;
      for (int i=0;i<${MAX_RIP};i++){ vec4 r = uRip[i]; if (r.w <= 0.0) continue;
        float age = uT - r.z; if (age < 0.0 || age > 3.2) continue;
        vec2 dv = p - r.xy; float d = length(dv) + 1e-4; float rad = age*8.5;
        float wv = exp(-pow((d-rad)*0.85, 2.0));
        float amp = r.w * exp(-age*0.95) / (1.0 + d*0.09);
        float ph = sin((d-rad)*3.4);
        grad += dv/d * ph * wv * amp; ring += wv*amp*smoothstep(-0.1,0.9,ph);
      }
      vec2 wv2 = vec2(vn(p*0.32+uT*0.11), vn(p*0.32+17.0-uT*0.09)) - 0.5;
      vec3 n = normalize(vec3(grad.x*1.1 + wv2.x*0.16, 1.0, grad.y*1.1 + wv2.y*0.16));
      vec3 V = normalize(cameraPosition - vW);
      vec3 R = reflect(-V, n); R.y = abs(R.y);
      float fres = 0.14 + 0.86*pow(1.0 - max(dot(n,V),0.0), 3.0);
      vec3 c = mix(vec3(0.003,0.010,0.022), voidSky(normalize(R), uT, uAur), fres*0.92);
      for (int i=0;i<${MAX_GL};i++){ vec4 L = uLt[i]; if (L.w <= 0.0) continue;
        vec2 to = L.xz - cameraPosition.xz; float len = max(0.01, length(to)); vec2 dir = to/len; vec2 perp = vec2(-dir.y, dir.x);
        float h = max(0.1, L.y), ch = max(0.2, cameraPosition.y);
        vec2 Cc = cameraPosition.xz + to * (ch/(ch+h));
        vec2 dq = p - Cc;
        float along = dot(dq,dir), across = dot(dq,perp) + (vn(p*1.6+uT*0.7)-0.5)*0.42 + grad.x*0.4;
        float sa = 0.10 + h*0.012, sl = 0.5 + len*0.035 + h*0.12;
        float g = exp(-across*across/(2.0*sa*sa)) * exp(-along*along/(2.0*sl*sl)) * L.w;
        c += uLc[i] * band(g, 4.0) * 1.35;
      }
      float edge = exp(-pow(front*1.1, 2.0));
      c += vec3(0.10,0.95,0.60) * band(edge, 3.0) * 0.8;
      c += vec3(0.55,0.85,1.0) * band(ring, 3.0) * 0.45;
      c = mix(c, c*0.6, smoothstep(30.0, 120.0, dist));
      gl_FragColor = vec4(c, uA * smoothstep(-0.6, 0.8, front)); }`,
  { uT: time, uA: { value: 0 }, uReveal: { value: 0 }, uAur: { value: 0.3 }, uOrigin: { value: new THREE.Vector3() }, uRip: { value: rip }, uLt: { value: lt }, uLc: { value: lc } },
  { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(150, 64), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.09; mesh.frustumCulled = false; mesh.renderOrder = -5;
  let ri = 0, gi = 0;
  return {
    mesh, u: m.uniforms,
    ripple(x: number, z: number, amp: number, t: number) { rip[ri].set(x, z, t, amp); ri = (ri + 1) % MAX_RIP; },
    beginGlints() { gi = 0; for (const l of lt) l.w = 0; },
    glint(p: V3, col: number, w = 1) { if (gi >= MAX_GL) return; lt[gi].set(p.x, p.y, p.z, w); const c = new THREE.Color(col); lc[gi].set(c.r, c.g, c.b); gi++; },
  };
}

// ---------------------------------------------------------------------------------------------
// Aurora curtains (3D, parallax) and low mist
// ---------------------------------------------------------------------------------------------
export function makeCurtain(time: THREE.IUniform, w: number, h: number, phase: number) {
  const m = shader(`varying vec2 vUv; uniform float uT, uPh;
    void main(){ vUv=uv; vec3 p=position; float s = sin(p.x*0.11 + uT*0.55 + uPh)*3.2 + sin(p.x*0.27 - uT*0.8 + uPh*2.0)*1.2;
      p.z += s*(0.3+uv.y); p.y += sin(p.x*0.2+uT*0.5)*0.8*uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
  NOISE + `varying vec2 vUv; uniform float uT, uPh, uA; uniform vec3 uC1, uC2;
    void main(){ float lo = smoothstep(0.0,0.10,vUv.y), hi = 1.0 - smoothstep(0.25,1.0,vUv.y);
      float rays = pow(fbm(vec2(vUv.x*26.0+uPh*7.0, uT*0.45)), 1.7);
      float k = lo*hi*(0.25+rays*1.5);
      float b = band(k, 4.0); vec3 c = mix(uC1, uC2, smoothstep(0.05,0.8,vUv.y)); c = mix(c, vec3(0.6,0.35,1.0), smoothstep(0.7,1.0,vUv.y)*0.6);
      gl_FragColor = vec4(c*(0.35+1.35*b)*b, 1.0)*uA; }`,
  { uT: time, uPh: { value: phase }, uA: { value: 0 }, uC1: { value: new THREE.Color(0.15, 1.0, 0.55) }, uC2: { value: new THREE.Color(0.1, 0.75, 1.0) } },
  { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 48, 1), m);
  mesh.frustumCulled = false; mesh.renderOrder = -3;
  return { mesh, u: m.uniforms };
}
export function makeMist(time: THREE.IUniform, r: number, h: number, color: number) {
  const m = shader(`varying vec3 vW; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  NOISE + `varying vec3 vW; varying vec2 vUv; uniform float uT, uA; uniform vec3 uC;
    void main(){ float n = fbm(vW.xz*0.16 + vec2(uT*0.05, -uT*0.03) + vW.y*0.1); float k = band(smoothstep(0.35,0.8,n), 4.0);
      float v = (1.0 - smoothstep(0.55,1.0,vUv.y)) * smoothstep(0.0,0.1,vUv.y);
      gl_FragColor = vec4(uC*(0.6+0.8*k), k*v*uA*0.55); }`,
  { uT: time, uA: { value: 0 }, uC: { value: new THREE.Color(color) } }, { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40, 1, true), m);
  mesh.position.y = h / 2; mesh.frustumCulled = false; mesh.renderOrder = -2;
  return { mesh, u: m.uniforms };
}

// ---------------------------------------------------------------------------------------------
// Camera-facing ribbons — Threads of the Norns (additive, pulsing) and raven ink-smoke (opaque ink)
// ---------------------------------------------------------------------------------------------
export class Ribbon {
  mesh: THREE.Mesh; readonly n: number; private pos: Float32Array; private geo: THREE.BufferGeometry;
  constructor(n: number, mat: THREE.Material) {
    this.n = n; this.pos = new Float32Array(n * 6);
    const uv = new Float32Array(n * 4), idx: number[] = [];
    for (let i = 0; i < n; i++) { const u = i / (n - 1); uv.set([u, 0, u, 1], i * 4); if (i < n - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false;
  }
  private d = new THREE.Vector3(); private side = new THREE.Vector3(); private v = new THREE.Vector3();
  set(pts: V3[], width: (u: number) => number, cam: V3) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
      this.d.copy(b).sub(a); this.v.copy(cam).sub(p);
      this.side.crossVectors(this.d, this.v);
      if (this.side.lengthSq() < 1e-8) this.side.set(0, 1, 0);
      this.side.normalize().multiplyScalar(width(i / (n - 1)) * 0.5);
      this.pos.set([p.x + this.side.x, p.y + this.side.y, p.z + this.side.z, p.x - this.side.x, p.y - this.side.y, p.z - this.side.z], i * 6);
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
export const threadMat = (time: THREE.IUniform, c1: number, c2: number) => shader(`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  NOISE + `varying vec2 vUv; uniform float uT, uA, uK; uniform vec3 uC1, uC2;
    void main(){ float e = 1.0 - abs(vUv.y-0.5)*2.0; float pulse = band(fract(vUv.x*4.0 - uT*1.4 + uK*3.0), 3.0);
      float b = band(e, 3.0); vec3 c = mix(uC1, uC2, pulse*0.8);
      gl_FragColor = vec4(c*(0.5+1.6*b)*(0.55+0.7*pulse)*b*uA, 1.0); }`,
  { uT: time, uA: { value: 1 }, uK: { value: Math.random() }, uC1: { value: C(c1) }, uC2: { value: C(c2) } }, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
export const smokeMat = (time: THREE.IUniform, rim: number) => shader(`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  NOISE + `varying vec2 vUv; uniform float uT, uA; uniform vec3 uR;
    void main(){ float across = abs(vUv.y-0.5)*2.0; float n = fbm(vec2(vUv.x*9.0 - uT*2.0, vUv.y*3.0));
      float k = (1.0 - across) * (0.35 + 0.9*n) * smoothstep(0.0, 0.35, vUv.x);
      if (k < 0.28) discard;
      vec3 c = vec3(0.012,0.016,0.03) + uR * band(1.0 - smoothstep(0.28,0.5,k), 2.0) * 0.9;
      gl_FragColor = vec4(c, uA * (0.35 + 0.65*vUv.x)); }`,
  { uT: time, uA: { value: 1 }, uR: { value: C(rim, 0.55) } }, { side: THREE.DoubleSide, depthWrite: false });

/** thread whose path is a sagging, vibrating catenary between two live anchors; can be snapped */
export class Thread {
  rib: Ribbon; pts: V3[]; grow = 0; snapT = -1; w = 0.10; mat: THREE.ShaderMaterial;
  constructor(time: THREE.IUniform, public a: () => V3, public b: () => V3, public sag = 1.2, public amp = 0.25, c1 = PAL.gold, c2 = PAL.aur, public n = 22) {
    this.mat = threadMat(time, c1, c2); this.rib = new Ribbon(n, this.mat); this.pts = Array.from({ length: n }, () => new V3());
  }
  update(t: number, cam: V3, k: number) {
    const A = this.a(), B = this.b(), g = easeOut(this.grow), sn = this.snapT >= 0 ? t - this.snapT : -1;
    const vis = this.snapT >= 0 ? 1 - clamp(sn / 0.45, 0, 1) : 1;
    this.mat.uniforms.uA.value = k * vis * clamp(this.grow * 3, 0, 1);
    this.rib.mesh.visible = vis > 0.01 && this.grow > 0.001;
    if (!this.rib.mesh.visible) return;
    const amp = this.amp * (1 + (sn > 0 ? sn * 9 : 0));
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1), uu = u * g;
      const p = this.pts[i].lerpVectors(A, B, uu);
      p.y -= Math.sin(uu * Math.PI) * this.sag * (sn > 0 ? 1 + sn * 3 : 1);
      const wob = Math.sin(uu * Math.PI) * amp * Math.sin(t * 7 + u * 11 + A.x);
      p.x += wob; p.z += wob * 0.8;
    }
    this.rib.set(this.pts, u => this.w * (0.35 + Math.sin(u * Math.PI) * 0.65), cam);
  }
}

// ---------------------------------------------------------------------------------------------
// Spark pool: blood drips, embers, aurora motes, rune sparks — CPU integrated, GPU points
// ---------------------------------------------------------------------------------------------
export class Sparks {
  readonly points: THREE.Points; private n: number; private pos: Float32Array; private col: Float32Array; private siz: Float32Array;
  private vel: Float32Array; private life: Float32Array; private max: Float32Array; private grav: Float32Array; private drag: Float32Array; private i = 0;
  constructor(n = 420, additive = true) {
    this.n = n; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.siz = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.grav = new Float32Array(n); this.drag = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1));
    const m = shader(`attribute vec4 aCol; attribute float aSize; varying vec4 vC; void main(){ vC=aCol; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize = aCol.a<=0.0 ? 0.0 : aSize*(340.0/max(1.0,-mv.z)); }`,
      `varying vec4 vC; void main(){ vec2 q=gl_PointCoord-0.5; if (max(abs(q.x),abs(q.y))>0.5) discard; gl_FragColor = vec4(vC.rgb*(1.1+(0.5-length(q))), ${additive ? 'vC.a' : '1.0'}); }`,
      {}, { blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false;
  }
  emit(p: V3, v: V3, color: number, size: number, life: number, grav = 0, drag = 0.6) {
    const i = this.i; this.i = (this.i + 1) % this.n; const c = new THREE.Color(color);
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3); this.col.set([c.r, c.g, c.b, 1], i * 4);
    this.siz[i] = size; this.life[i] = this.max[i] = life; this.grav[i] = grav; this.drag[i] = drag;
  }
  burst(p: V3, n: number, speed: number, colors: number[], size: number, life: number, grav = 0, drag = 0.8, up = 0) {
    for (let k = 0; k < n; k++) {
      const v = new V3(rnd(-1, 1), rnd(-1, 1) + up, rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1));
      this.emit(p, v, colors[(Math.random() * colors.length) | 0], size * rnd(0.6, 1.4), life * rnd(0.6, 1.2), grav, drag);
    }
  }
  update(dt: number) {
    if (dt <= 0) return;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.col[i * 4 + 3] = 0; continue; }
      this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.max[i]), d = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.col[i * 4 + 3] = k > 0 ? Math.min(1, k * 2.5) : 0;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.aCol as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------------------------
// Feather pool — physical flutter (drag, side-slip, tumble) for ravens and the final burst
// ---------------------------------------------------------------------------------------------
export class Feathers {
  readonly mesh: THREE.InstancedMesh; private n: number; private p: V3[]; private v: V3[]; private spin: V3[]; private rot: V3[];
  private life: Float32Array; private max: Float32Array; private ph: Float32Array; private i = 0; private size: Float32Array;
  constructor(time: THREE.IUniform, n = 200) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, -0.1, 0, 0, 0.1, 0, 0, 0, 0, -0.55]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    const mat = bodyMat(time, { base: 0x1a2440, rim: PAL.aur2, rimPow: 1.8, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(g, mat, n); this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    const mk = () => Array.from({ length: n }, () => new V3());
    this.p = mk(); this.v = mk(); this.spin = mk(); this.rot = mk();
    this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1); this.ph = new Float32Array(n); this.size = new Float32Array(n).fill(1);
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, z);
  }
  emit(p: V3, v: V3, life = 3, size = 1) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.p[i].copy(p); this.v[i].copy(v); this.spin[i].set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6)); this.rot[i].set(rnd(0, 6), rnd(0, 6), rnd(0, 6));
    this.life[i] = this.max[i] = life * rnd(0.7, 1.2); this.ph[i] = rnd(0, 6.28); this.size[i] = size * rnd(0.7, 1.3);
    this.mesh.setColorAt(i, new THREE.Color().setHSL(0.62, 0.35, rnd(0.55, 1)));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  burst(p: V3, n: number, speed: number, life = 3, size = 1) { for (let k = 0; k < n; k++) this.emit(p, new V3(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).normalize().multiplyScalar(speed * rnd(0.3, 1)), life, size); }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new V3();
  update(dt: number, floor = 0.15) {
    if (dt <= 0) return;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; const k = this.life[i] / this.max[i];
      if (this.life[i] <= 0) { this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue; }
      const v = this.v[i]; v.multiplyScalar(Math.exp(-1.7 * dt)); v.y -= 2.1 * dt; if (v.y < -1.6) v.y = -1.6;
      this.ph[i] += dt * 5; v.x += Math.sin(this.ph[i]) * 2.2 * dt; v.z += Math.cos(this.ph[i] * 0.8) * 2.2 * dt;
      this.p[i].addScaledVector(v, dt);
      if (this.p[i].y < floor) { this.p[i].y = floor; v.set(0, 0, 0); this.spin[i].multiplyScalar(0.2); }
      this.rot[i].addScaledVector(this.spin[i], dt);
      this.e.set(this.rot[i].x, this.rot[i].y, this.rot[i].z); this.q.setFromEuler(this.e);
      const sc = this.size[i] * Math.min(1, k * 4) * 0.8; this.s.set(sc, sc, sc);
      this.mesh.setMatrixAt(i, this.m.compose(this.p[i], this.q, this.s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Dark void shell (inverse blast): normal-blended black body with a torn aurora/gold rim. */
export function makeVoidShell(time: THREE.IUniform) {
  const m = shader(`varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
  NOISE + `varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uA, uK, uT;
    void main(){ float f = 1.0 - abs(dot(vN,vV)); float n = fbm(vW.xz*0.9 + vW.y*0.7 + uT*1.5);
      float tear = step(0.30 + uK*0.55, n + f*0.45);
      float rim = band(pow(f, 2.0)*(0.6+0.8*n), 4.0);
      vec3 c = mix(vec3(0.004,0.006,0.012), mix(vec3(0.2,1.0,0.65), vec3(1.5,0.95,0.25), step(0.5, n)), rim);
      gl_FragColor = vec4(c, tear*uA*(0.45+0.55*rim)); }`,
  { uT: time, uA: { value: 0 }, uK: { value: 0 } }, { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); mesh.frustumCulled = false;
  return { mesh, u: m.uniforms };
}
