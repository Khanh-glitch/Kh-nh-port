import * as THREE from 'three';
import type { ArtScene } from './director';
import { P } from './director';

/**
 * GOJATORU · VÔ CỰC · HƯ THỨC TỬ  (3v3 `R`)
 *
 * A layered, fully procedural Hollow Purple. Every layer has one job:
 *   Lục Nhãn flash ─ face close-up, cyan eye flare + finger snap
 *   Thương (Xanh)  ─ attractive orb: inward swirl bands, implode rings, pinch lens
 *   Hách  (Đỏ)     ─ repulsive orb: spiked crimson body, black veins, expanding rings, haze lens
 *   Orbit          ─ both spiral in around the caster's hands, arcs crackle between them
 *   Dung hợp       ─ collision flash, shock shells, hit-stop, birth of the singularity
 *   Tử             ─ opaque void core · boiling plasma shell · accretion disks · corona flare ·
 *                    curse lightning ribbons · screen-space lens warp
 *   Hầm không gian ─ hollowed ground strip + air wake tube + shock hoops left along the path
 *   Kỳ dị          ─ the orb implodes, then erases a dome of space at the end of the corridor
 *
 * All objects are registered through ArtVFX.timed → cleared by round reset, K.O. and director.abort.
 */

const NOISE = /* glsl */`
float h31(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=0.5; } return s; }
float bandq(float x,float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;

const VS_ORB = /* glsl */`uniform float uT; uniform float uSpike; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){ vec3 d=normalize(position); vec3 p=position;
  if(uSpike>0.001){ float n=fbm3(d*2.4+vec3(0.0,uT*1.6,uT*0.9)); p*=1.0+uSpike*(n-0.38); }
  vec4 w=modelMatrix*vec4(p,1.0); vP=d; vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz);
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const VS_UV = /* glsl */`uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VS_SCREEN = /* glsl */`varying vec2 vS; void main(){ vS=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }`;

/** Thương (kind 0, blue, pulls inward) / Hách (kind 1, red, spiked, pushes outward). */
const FS_ELEMENT = /* glsl */`uniform float uKind; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uA; uniform float uT;
varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  float f=clamp(1.0-abs(dot(normalize(vN),normalize(vV))),0.0,1.0);
  float dirn=uKind>0.5?-1.0:1.0;
  float ang=atan(vP.z,vP.x);
  float sw=fbm3(vec3(ang*1.5+vP.y*3.5*dirn-uT*6.0*dirn, vP.y*7.0, uT*0.8));
  float v=pow(f,1.5)*0.85+sw*0.6;
  float b=bandq(v,5.0);
  vec3 col=mix(uC2,uC1,b);
  float hot=smoothstep(0.34,0.0,f);
  col=mix(col,uC3,hot*hot*hot);
  col*=0.5+2.4*b+hot*1.4;
  if(uKind>0.5){ float vein=step(0.62,fbm3(vP*5.0+vec3(0.0,uT*1.1,0.0))); col=mix(col,col*0.06,vein*(1.0-hot*0.8)); }
  else { float rg=step(0.8,fract(ang*0.4775+vP.y*2.0-uT*0.9)); col+=uC1*rg*0.8*f; }
  gl_FragColor=vec4(col*uA,1.0); }`;

/** Tử, layer 1: the void. Opaque so anything inside it is genuinely erased from view. */
const FS_CORE = /* glsl */`uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){ float f=clamp(1.0-abs(dot(normalize(vN),normalize(vV))),0.0,1.0); float r=pow(f,5.0);
  float n=fbm3(vP*3.0+uT*0.35);
  vec3 col=mix(vec3(0.006,0.0,0.016),vec3(0.2,0.0,0.5),r*(0.4+n));
  gl_FragColor=vec4(col,1.0); }`;

/** Tử, layer 2: boiling neon plasma rim with HDR curse filaments. */
const FS_PLASMA = /* glsl */`uniform float uT; uniform float uA; uniform float uHot; varying vec3 vP; varying vec3 vN; varying vec3 vV;
void main(){
  float f=clamp(1.0-abs(dot(normalize(vN),normalize(vV))),0.0,1.0);
  float pl=fbm3(vP*3.2+vec3(uT*1.7,-uT*2.3,uT*1.1));
  float fil=1.0-abs(fbm3(vP*7.0+vec3(0.0,uT*2.6,uT*1.9))*2.0-1.0); fil=pow(fil,9.0);
  float v=pow(f,1.4)*1.15+pl*0.55;
  float b=bandq(v,5.0);
  vec3 deep=vec3(0.22,0.0,0.55), neon=vec3(0.9,0.16,2.0), hot=vec3(1.9,1.2,2.9);
  vec3 col=mix(deep,neon,b); col=mix(col,hot,smoothstep(0.7,1.0,b)); col=mix(col,vec3(3.0,2.6,3.4),uHot);
  col+=vec3(2.4,1.4,3.2)*fil*(0.4+f);
  float a=smoothstep(0.3,0.62,v)+fil*0.8+uHot*0.5;
  gl_FragColor=vec4(col*a*uA,1.0); }`;

/** Camera-facing glow with anamorphic streak (Lục Nhãn, halos, corona). */
const FS_GLOW = /* glsl */`uniform float uA; uniform float uT; uniform float uStreak; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
void main(){ vec2 p=(vUv-0.5)*2.0; float d=length(p);
  float g=pow(max(0.0,1.0-d),2.6); float core=pow(max(0.0,1.0-d),9.0);
  float st=uStreak*exp(-abs(p.y)*20.0)*pow(max(0.0,1.0-abs(p.x)),2.0);
  float st2=uStreak*0.5*exp(-abs(p.x)*26.0)*pow(max(0.0,1.0-abs(p.y)),2.5);
  float fl=0.88+0.12*sin(uT*41.0+d*9.0);
  vec3 col=uC1*g*fl+uC2*core*2.2+uC1*(st*1.6+st2*1.1);
  gl_FragColor=vec4(col*uA,1.0); }`;

/** Accretion disk of the singularity. */
const FS_DISK = /* glsl */`uniform float uT; uniform float uA; uniform float uIn; uniform float uDir; varying vec2 vUv;
void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float a=atan(p.y,p.x);
  float rr=(r-uIn)/(1.0-uIn); if(rr<0.0||rr>1.0) discard;
  float sp=fbm3(vec3(a*2.0+rr*9.0*uDir-uT*7.0*uDir, rr*12.0, uT*0.5));
  float prof=pow(1.0-rr,1.6);
  float v=prof*0.9+sp*0.55-0.2*rr;
  float b=bandq(v,4.0);
  vec3 col=mix(vec3(0.3,0.0,0.7),vec3(1.1,0.3,2.2),b); col=mix(col,vec3(2.6,2.0,3.4),pow(1.0-rr,5.0));
  float al=smoothstep(0.25,0.5,v)*(1.0-smoothstep(0.85,1.0,rr));
  gl_FragColor=vec4(col*al*uA,1.0); }`;

/** Torn shock hoop (billboard or oriented). */
const FS_RING = /* glsl */`uniform float uT; uniform float uA; uniform float uIn; uniform vec3 uC1; uniform vec3 uC2; varying vec2 vUv;
void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float x=clamp((r-uIn)/(1.0-uIn),0.0,1.0);
  float a=pow(sin(x*3.14159),1.4); float ang=atan(p.y,p.x);
  float n=fbm3(vec3(ang*3.0,uT*2.0+x*3.0,(1.0-uA)*4.0)); a*=smoothstep(0.12,0.5,n+uA*0.4);
  gl_FragColor=vec4(mix(uC2,uC1,a)*a*(0.5+uA*1.8),1.0); }`;

const FS_DIM = /* glsl */`uniform float uA; varying vec2 vS; void main(){ float v=smoothstep(0.25,1.3,length(vS)); gl_FragColor=vec4(vec3(0.015,0.0,0.05),uA*(0.55+0.45*v)); }`;

/** Hollowed ground: black bitten strip + glowing torn edge, grows behind the orb. */
const FS_STRIP = /* glsl */`uniform float uT; uniform float uA; uniform float uHead; uniform float uLen; uniform float uGlow; varying vec2 vUv;
void main(){ float x=vUv.x*uLen; float behind=uHead-x; if(behind<0.0||uA<0.01) discard;
  float y=(vUv.y-0.5)*2.0;
  float n=fbm3(vec3(x*1.1,y*2.2,uT*0.3)); float edge=1.0-abs(y)+(n-0.5)*0.55;
  edge-=(1.0-smoothstep(0.0,1.4,behind))*0.45;
  if(edge<0.1) discard;
  if(uGlow<0.5){ gl_FragColor=vec4(0.012,0.0,0.03,0.94*uA*smoothstep(0.1,0.17,edge)); }
  else { float rim=smoothstep(0.1,0.18,edge)*(1.0-smoothstep(0.2,0.45,edge)); float hot=exp(-behind*0.3);
    vec3 c=mix(vec3(0.5,0.05,1.2),vec3(1.9,1.2,2.9),hot*rim);
    float em=step(0.8,fbm3(vec3(x*3.0,y*4.0,uT*2.0)))*step(0.4,edge)*0.5;
    gl_FragColor=vec4(c*(rim*(0.5+hot)+em)*uA,1.0); } }`;

/** Air wake: hollow tapered tunnel trailing the orb. */
const FS_WAKE = /* glsl */`uniform float uT; uniform float uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ float f=clamp(1.0-abs(dot(normalize(vN),normalize(vV))),0.0,1.0); float al=vUv.y;
  float st=fbm3(vec3(vUv.x*26.0,al*5.0+uT*9.0,uT*0.6));
  float a=pow(al,1.5)*(0.18+1.0*pow(f,1.6))*smoothstep(0.32,0.7,st);
  vec3 c=mix(vec3(0.35,0.03,0.9),vec3(1.6,0.9,2.6),pow(al,3.0)*f);
  gl_FragColor=vec4(c*a*uA*1.3,1.0); }`;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = THREE.MathUtils.lerp;
const backOut = (x: number) => { x = clamp01(x); const c1 = 2.2, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type RGB = [number, number, number];
const CYAN: RGB = [0.4, 1.9, 3.0], WHITE: RGB = [3, 3, 3.4], VIOLET: RGB = [0.7, 0.12, 1.6], MAGENTA: RGB = [2.2, 0.3, 2.4], RED: RGB = [3.0, 0.2, 0.25];

/** Pooled camera-facing lightning ribbons: one draw call for every arc of the effect. */
class Arcs {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array; private col: Float32Array; private geo = new THREE.BufferGeometry();
  private n = 0; private pts: THREE.Vector3[];
  constructor(private max: number, private seg = 9) {
    const vc = max * (seg + 1) * 2;
    this.pos = new Float32Array(vc * 3); this.col = new Float32Array(vc * 3);
    const idx = new Uint32Array(max * seg * 6);
    for (let a = 0; a < max; a++) for (let i = 0; i < seg; i++) {
      const b = (a * (seg + 1) + i) * 2, o = (a * seg + i) * 6;
      idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], o);
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.setDrawRange(0, 0);
    this.pts = Array.from({ length: seg + 1 }, () => new THREE.Vector3());
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.mesh.frustumCulled = false;
  }
  clear() { this.n = 0; }
  add(a: THREE.Vector3, b: THREE.Vector3, width: number, c0: RGB, c1: RGB, jag: number, cam: THREE.Vector3) {
    if (this.n >= this.max) return;
    const seg = this.seg, pts = this.pts, dir = _a.subVectors(b, a), len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    const e1 = _b.crossVectors(dir, Y); if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0); e1.normalize();
    const e2 = _c.crossVectors(dir, e1);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, env = Math.pow(Math.sin(Math.PI * t), 0.7) * jag * len;
      pts[i].lerpVectors(a, b, t).addScaledVector(e1, rnd(-1, 1) * env).addScaledVector(e2, rnd(-1, 1) * env);
    }
    const base = this.n * (seg + 1) * 2;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = pts[i], q = pts[Math.min(seg, i + 1)], r = pts[Math.max(0, i - 1)];
      _d.subVectors(q, r);
      const toCam = _a.subVectors(cam, p);
      const side = _d.cross(toCam); if (side.lengthSq() < 1e-8) side.set(0, 1, 0);
      side.normalize().multiplyScalar(width * (1 - t * 0.65) * 0.5);
      const o = (base + i * 2) * 3, fade = 1 - t * t * t;
      this.pos[o] = p.x + side.x; this.pos[o + 1] = p.y + side.y; this.pos[o + 2] = p.z + side.z;
      this.pos[o + 3] = p.x - side.x; this.pos[o + 4] = p.y - side.y; this.pos[o + 5] = p.z - side.z;
      const k = Math.min(1, t * 1.4);
      for (let s2 = 0; s2 < 2; s2++) {
        this.col[o + s2 * 3] = lerp(c0[0], c1[0], k) * fade; this.col[o + s2 * 3 + 1] = lerp(c0[1], c1[1], k) * fade; this.col[o + s2 * 3 + 2] = lerp(c0[2], c1[2], k) * fade;
      }
    }
    this.n++;
  }
  end() {
    this.geo.setDrawRange(0, this.n * this.seg * 6);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}

type Element = { grp: THREE.Group; body: THREE.Mesh; mat: THREE.ShaderMaterial; halo: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }; pos: THREE.Vector3; r: number };

class HollowPurple {
  readonly g; readonly c; readonly v; readonly fwd; readonly right;
  T = { value: 0 };
  // timeline
  readonly T_SPLIT = 0.62; readonly T_XFER = 1.5; readonly T_ORB = 1.95; readonly ORBIT_LEN = 1.2;
  readonly T_FUSE = 3.15; readonly T_LAUNCH = 4.3; readonly TT = 1.7; readonly T_ARR: number; readonly T_BOOM: number;
  C0: THREE.Vector3; S: THREE.Vector3; E: THREE.Vector3; D: number;
  e1: THREE.Vector3; e2: THREE.Vector3;
  // visuals
  blue!: Element; red!: Element;
  pur!: { grp: THREE.Group; core: THREE.Mesh; plasma: THREE.Mesh; plasmaMat: THREE.ShaderMaterial; corona: THREE.Mesh; coronaMat: THREE.ShaderMaterial; dg1: THREE.Group; dg2: THREE.Group; d1m: THREE.ShaderMaterial; d2m: THREE.ShaderMaterial };
  eye!: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial };
  dimMat!: THREE.ShaderMaterial; arcs!: Arcs;
  stripDark!: THREE.Mesh; stripGlow!: THREE.Mesh; stripMats: THREE.ShaderMaterial[] = [];
  wake!: THREE.Mesh; wakeMat!: THREE.ShaderMaterial;
  // state
  orbPos = new THREE.Vector3(); flown = 0; launched = false; contact = false; exploded = false; arrived = false;
  hitAcc = 0; lastCarve = 0; lastRing = 0; lastBlast = 0; fxAcc = 0; lightAcc = 0; pulseAcc = 0;
  dim = 0; boomT = 0; victimPose = false;
  bursts: { at: THREE.Vector3; n: number; r0: number; r1: number; until: number }[] = [];

  constructor(readonly s: ArtScene) {
    this.g = s.g; this.c = s.c; this.v = s.v; this.fwd = s.fwd; this.right = s.right;
    this.T_ARR = this.T_LAUNCH + this.TT; this.T_BOOM = this.T_ARR + 0.5;
    s.place(s.c, s.rel(-7, 0, 0), s.origin);
    this.C0 = s.c.pos.clone().addScaledVector(s.fwd, 1.55).setY(1.8);
    this.S = this.C0.clone().addScaledVector(s.fwd, -0.6);
    // flight length: as far as the arena allows (never past the wall), at least 14
    const lim = s.g.world.limit - 4, sf = this.S.x * s.fwd.x + this.S.z * s.fwd.z, s2 = this.S.x * this.S.x + this.S.z * this.S.z;
    const reach = sf + Math.sqrt(Math.max(0, sf * sf - s2 + lim * lim));
    this.D = Math.max(14, Math.min(31, reach));
    this.E = this.S.clone().addScaledVector(s.fwd, this.D);
    this.e1 = s.right.clone();
    this.e2 = new THREE.Vector3(0, 0.92, 0).addScaledVector(s.fwd, 0.32).normalize();
    this.build();
  }

  // ------------------------------------------------------------------ construction
  private mat(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending, o: { opaque?: boolean; side?: THREE.Side } = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: NOISE + vs, fragmentShader: NOISE + fs, uniforms: { uT: this.T, uA: { value: 1 }, ...uniforms },
      transparent: !o.opaque, depthWrite: !!o.opaque, blending, side: o.side ?? THREE.FrontSide, fog: false,
    });
  }
  private keep<T extends THREE.Object3D>(o: T, life = 14, upd: (k: number, dt: number) => void = () => { /* driven by tick() */ }) {
    o.frustumCulled = false; this.s.vfx.attach(o, life, upd); return o;
  }
  private glow(c1: number, c2: number, streak: number) {
    const mat = this.mat(VS_UV, FS_GLOW, { uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) }, uStreak: { value: streak } }, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.visible = false; mesh.renderOrder = 20;
    return { mesh, mat };
  }
  private makeElement(kind: 0 | 1): Element {
    const col = kind === 0 ? [0x2fb8ff, 0x04206a, 0xe8fcff] : [0xff1e2a, 0x3a0006, 0xffd0b8];
    const mat = this.mat(VS_ORB, FS_ELEMENT, { uKind: { value: kind }, uSpike: { value: kind === 1 ? 0.55 : 0 }, uC1: { value: new THREE.Color(col[0]).multiplyScalar(1.5) }, uC2: { value: new THREE.Color(col[1]) }, uC3: { value: new THREE.Color(col[2]).multiplyScalar(1.6) } });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat); body.renderOrder = 10;
    const halo = this.glow(kind === 0 ? 0x1c9cff : 0xff1020, kind === 0 ? 0xcff6ff : 0xffb0a0, 0.9);
    const grp = new THREE.Group(); grp.add(body); grp.add(halo.mesh); grp.visible = false;
    this.keep(grp);
    return { grp, body, mat, halo, pos: new THREE.Vector3(), r: 0 };
  }
  private build() {
    // screen dim (void mood): drawn after the opaque world, before every additive VFX
    this.dimMat = new THREE.ShaderMaterial({ vertexShader: VS_SCREEN, fragmentShader: FS_DIM, uniforms: { uA: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false });
    const dim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.dimMat); dim.renderOrder = -100; this.keep(dim);

    this.blue = this.makeElement(0); this.red = this.makeElement(1);

    // Lục Nhãn flare
    this.eye = this.glow(0x2ee8ff, 0xffffff, 1.0); this.keep(this.eye.mesh);

    // Tử
    const grp = new THREE.Group(); grp.visible = false;
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), this.mat(VS_ORB, FS_CORE, { uSpike: { value: 0 } }, THREE.NormalBlending, { opaque: true })); core.renderOrder = 5;
    const plasmaMat = this.mat(VS_ORB, FS_PLASMA, { uSpike: { value: 0.3 }, uHot: { value: 0 } });
    const plasma = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), plasmaMat); plasma.renderOrder = 12;
    const corona = this.glow(0xa020ff, 0xffffff, 1.0);
    const mkDisk = (inner: number, dir: number) => {
      const m = this.mat(VS_UV, FS_DISK, { uIn: { value: inner }, uDir: { value: dir } }, THREE.AdditiveBlending, { side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 72, 1), m); mesh.renderOrder = 13; return { mesh, m };
    };
    const d1 = mkDisk(0.5, 1), d2 = mkDisk(0.62, -1);
    const dg1 = new THREE.Group(), dg2 = new THREE.Group(); dg1.add(d1.mesh); dg2.add(d2.mesh);
    d1.mesh.rotation.set(1.25, 0.3, 0); d2.mesh.rotation.set(0.5, 0.2, 1.1);
    grp.add(core, plasma, corona.mesh, dg1, dg2);
    this.keep(grp);
    this.pur = { grp, core, plasma, plasmaMat, corona: corona.mesh, coronaMat: corona.mat, dg1, dg2, d1m: d1.m, d2m: d2.m };

    this.arcs = new Arcs(48, 9); this.arcs.mesh.renderOrder = 25; this.keep(this.arcs.mesh);

    // hollowed corridor along the path
    const mkStrip = (glow: number) => {
      const m = this.mat(VS_UV, FS_STRIP, { uHead: { value: 0 }, uLen: { value: this.D }, uGlow: { value: glow } }, glow ? THREE.AdditiveBlending : THREE.NormalBlending, { side: THREE.DoubleSide });
      this.stripMats.push(m);
      const geo = new THREE.PlaneGeometry(this.D, 4.0, 1, 1); geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, m);
      const mid = this.S.clone().addScaledVector(this.fwd, this.D / 2); mesh.position.set(mid.x, 0.22 + glow * 0.02, mid.z);
      mesh.rotation.y = Math.atan2(-this.fwd.z, this.fwd.x); mesh.visible = false; mesh.renderOrder = 3 + glow;
      this.keep(mesh); return mesh;
    };
    this.stripDark = mkStrip(0); this.stripGlow = mkStrip(1);
    this.wakeMat = this.mat(VS_UV, FS_WAKE, {}, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    this.wake = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.1, 1, 28, 1, true), this.wakeMat);
    this.wake.quaternion.setFromUnitVectors(Y, this.fwd); this.wake.visible = false; this.wake.renderOrder = 11; this.keep(this.wake);
  }

  // ------------------------------------------------------------------ helpers
  private palm(side: 'L' | 'R') {
    const vm = (this.c as unknown as { vm?: { palmL: THREE.Object3D; palmR: THREE.Object3D } }).vm;
    const o = side === 'L' ? vm?.palmL : vm?.palmR;
    if (o) return o.getWorldPosition(new THREE.Vector3());
    return this.s.cpos(1.4).addScaledVector(this.right, side === 'L' ? 1.2 : -1.2);
  }
  private head() {
    const h = (this.c as unknown as { m?: { rig?: { j?: { head?: THREE.Object3D } } } }).m?.rig?.j?.head;
    return h ? h.getWorldPosition(new THREE.Vector3()) : this.s.cpos(1.85);
  }
  private face(m: THREE.Object3D) { m.quaternion.copy(this.g.camera.quaternion); }
  /** hoop that expands (or collapses) around a point; normal = null → faces the camera */
  ring(at: THREE.Vector3, normal: THREE.Vector3 | null, c1: number, c2: number, r0: number, r1: number, life: number, delay = 0) {
    const m = this.mat(VS_UV, FS_RING, { uIn: { value: 0.8 }, uC1: { value: new THREE.Color(c1) }, uC2: { value: new THREE.Color(c2) } }, THREE.AdditiveBlending, { side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 64, 1), m); mesh.position.copy(at); mesh.renderOrder = 22; mesh.frustumCulled = false;
    if (normal) mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    this.s.vfx.attach(mesh, life, (k) => {
      const p = 1 - k, e = 1 - Math.pow(1 - p, 3); m.uniforms.uA.value = 1 - p;
      mesh.scale.setScalar(Math.max(0.01, lerp(r0, r1, e)));
      if (!normal) this.face(mesh);
    }, delay);
    return mesh;
  }
  private warp(key: string, pos: THREE.Vector3, type: number, r: number, str: number) { this.g.post.warpKey(key, pos, type, r, str, 0.14); }
  private cam(pos: () => THREE.Vector3, look: () => THREE.Vector3, fov: number, blend: number) { this.s.cam({ pos, look, fov, blend }); }

  // ------------------------------------------------------------------ timeline
  /** orbit parameters at time t: phase angle, radius, progress 0..1 */
  private orbit(t: number) {
    const tau = Math.max(0, t - this.T_ORB), u = clamp01(tau / this.ORBIT_LEN);
    const R = t < this.T_ORB ? 1.9 : lerp(1.9, 0.4, Math.pow(u, 1.6));
    const ph = 0.6 + 4 * tau + 9.6 * Math.pow(u, 2.5);
    return { R, ph, u };
  }
  private orbitPoint(ph: number, R: number, out: THREE.Vector3) {
    return out.copy(this.C0).addScaledVector(this.e1, Math.cos(ph) * R).addScaledVector(this.e2, Math.sin(ph) * R);
  }

  tick() {
    const s = this.s, g = this.g, t = s.t, dt = s.dt;
    this.T.value = t;
    this.arcs.clear();
    this.schedule(t);
    this.updateElements(t, dt);
    this.updatePurple(t, dt);
    this.updateWorld(t, dt);
    this.updateArcs(t);
    this.dimMat.uniforms.uA.value = this.dim;
    g.post.bloomBoost = Math.max(g.post.bloomBoost, 0.6);
  }

  private schedule(t: number) {
    void t;
    const s = this.s, g = this.g, c = this.c, v = this.v, fwd = this.fwd, right = this.right;
    const at = (time: number, fn: () => void) => s.at(time, fn);
    at(0, () => {
      s.pose(c, P.castOne); s.pose(v, P.bound);
      s.grade(0x7a3cff, 0.28);
      s.sfx.voidHum(3.2);
      this.cam(() => this.head().addScaledVector(fwd, 2.2 - 0.25 * clamp01(s.t / 0.6)).addScaledVector(right, 0.5).add(_d.set(0, -0.05, 0)), () => this.head().add(_d.set(0, -0.02, 0)), 30, 0);
    });
    // ---- Lục Nhãn
    at(0.2, () => {
      const h = this.head();
      this.ring(h.clone().addScaledVector(fwd, 0.3), null, 0x2ee8ff, 0xffffff, 0.15, 1.3, 0.5);
      s.vfx.particles({ at: h.clone().addScaledVector(fwd, 0.25), n: 60, spread: 'sphere', speed: 9, life: 0.5, colors: [0x6af0ff, 0xffffff], size: 0.07, drag: 3 });
      g.post.shockAt(h, 0.7, 1.3, 0.5); s.flash(0.12); s.sfx.shimmer(0.9, 2600); s.sfx.bell(1320, 1.4);
    });
    at(0.42, () => { // finger snap
      const p = this.palm('R'); this.ring(p, null, 0xffffff, 0x9fe8ff, 0.1, 1.3, 0.28);
      s.vfx.particles({ at: p, n: 24, spread: 'sphere', speed: 6, life: 0.35, colors: [0xffffff, 0x6af0ff], size: 0.06, drag: 4 });
      s.sfx.click(); g.shake(0.18);
    });
    // ---- Thương / Hách appear at the hands
    at(this.T_SPLIT, () => {
      s.pose(c, P.armsWide);
      this.cam(() => this.C0.clone().addScaledVector(fwd, 3.6).addScaledVector(right, -1.3).setY(1.25), () => this.C0.clone().setY(1.65), 44, 0.25);
      s.sfx.chord([0, 7, 12], 220, 1.8, 'sine', 0.06);
      s.vfx.glyph(c.pos.clone().setY(0.08), 3.3, 0x2fb8ff, 'rune', 3.0, { spin: 0.8 });
      s.vfx.glyph(c.pos.clone().setY(0.1), 4.4, 0xff2030, 'star', 3.0, { spin: -0.6 });
    });
    at(this.T_XFER, () => {
      s.pose(c, P.cast);
      // Both currents must be legible before the black core takes over the frame.
      this.cam(() => { const u = sm((s.t - this.T_XFER) / 1.6); return this.C0.clone().addScaledVector(fwd, lerp(6.6, 4.4, u)).addScaledVector(right, lerp(3.4, 1.7, u)).setY(lerp(1.5, 1.9, u)); }, () => this.C0.clone().setY(1.78), 40, 0.22);
      s.sfx.riser(1.65, 120, 2800, 'sine', 0.14); s.sfx.drum(6, 0.25, 70);
    });
    at(2.9, () => s.pose(c, P.palm));
    // ---- collision → Tử is born
    at(this.T_FUSE, () => this.fusion());
    at(this.T_FUSE + 0.4, () => {
      this.cam(() => c.pos.clone().addScaledVector(fwd, -2.4).addScaledVector(right, -3.1).setY(1.55), () => this.C0.clone().addScaledVector(fwd, 3.2).setY(1.7), 54, 0.4);
    });
    at(4.05, () => { // the hush before the release
      this.ring(this.C0, null, 0xb040ff, 0xffffff, 7, 1.6, 0.3);
      s.vfx.particles({ at: this.C0, n: 120, spread: 'implode', radius: 6, life: 0.3, colors: [0xc060ff, 0xffffff], size: 0.09 });
      s.sfx.riser(0.3, 300, 3000, 'sine', 0.2);
    });
    at(this.T_LAUNCH - 0.02, () => {
      s.stop(0.17); s.flash(0.55); g.shake(0.8); // one beat of stillness, then release
      s.pose(c, P.throwFwd);
      this.launched = true;
      this.stripDark.visible = this.stripGlow.visible = true;
      s.sfx.beam(1.5, 90); s.sfx.whoosh(1.6, 700, 0.5); s.sfx.rumble(2.2, 0.5); s.sfx.thunder(0.7);
      this.ring(this.S.clone(), fwd, 0xffffff, 0xb040ff, 1.5, 9, 0.5); this.ring(this.S.clone(), null, 0xd090ff, 0x7010d0, 1, 10, 0.6);
      s.vfx.particles({ at: this.S, n: 200, spread: 'cone', dir: fwd, cone: 0.6, speed: 20, life: 0.6, colors: [0xd080ff, 0xffffff], size: 0.12, drag: 2 });
      s.vfx.shock(this.S.clone(), 9, 0xa030ff, 0.5, { r0: 1.6, ground: true });
      this.cam(() => { const pf = this.S.clone().addScaledVector(fwd, clamp01((this.flown + 7) / this.D) * this.D); return pf.addScaledVector(right, 10.5).setY(1.7); },
        () => this.orbPos.clone().addScaledVector(fwd, 2.5).setY(1.7), 54, 0.16);
    });
    at(this.T_ARR, () => {
      this.arrived = true; this.flown = this.D;
      this.cam(() => this.E.clone().addScaledVector(right, 15).addScaledVector(fwd, -9).setY(4.0), () => this.E.clone().setY(1.7), 50, 0.3);
      s.sfx.riser(0.5, 3200, 60, 'sine', 0.22); s.sfx.zap(8);
    });
    at(this.T_BOOM, () => this.detonate());
  }

  private fusion() {
    const s = this.s, g = this.g, C = this.C0, fwd = this.fwd;
    this.blue.grp.visible = this.red.grp.visible = false;
    this.pur.grp.visible = true;
    s.stop(0.12); s.slow(0.14, 0.55); s.flash(1.0); g.shake(1.4);
    g.post.impactFrame(0.1, 0xc080ff); g.post.shockAt(C, 1.3, 1.4, 0.7);
    s.vfx.shock(C.clone(), 8, 0xb050ff, 0.55, { r0: 0.6 });
    s.vfx.shock(C.clone().setY(0.1), 11, 0x8020ff, 0.8, { ground: true });
    this.ring(C, fwd, 0xffffff, 0xa030ff, 0.5, 8.5, 0.55);
    this.ring(C, null, 0xd8a0ff, 0x6a10c0, 0.5, 11, 0.7);
    this.ring(C, this.right, 0x60e8ff, 0xff3040, 0.5, 6.5, 0.5, 0.06);
    s.vfx.particles({ at: C, n: 420, spread: 'sphere', speed: 18, life: 0.9, colors: [0xb040ff, 0xffffff], size: 0.11, drag: 2.2, turb: 1.5 });
    s.vfx.particles({ at: C, n: 140, spread: 'sphere', speed: 12, life: 0.8, colors: [0x2fd0ff, 0xff2030], size: 0.09, drag: 2.5, swirl: 3 });
    this.bursts.push({ at: C.clone(), n: 16, r0: 3.5, r1: 7.5, until: this.s.t + 0.45 });
    s.sfx.boom(0.9); s.sfx.zap(7); s.sfx.gong(110); s.sfx.thunder(0.8); s.sfx.crack();
    this.cam(() => C.clone().addScaledVector(fwd, 5.4).addScaledVector(this.right, 1.6).setY(1.9), () => C.clone().setY(1.78), 38, 0);
    s.pose(this.v, P.float);
  }

  private detonate() {
    const s = this.s, g = this.g, E = this.E, fwd = this.fwd;
    this.exploded = true; this.boomT = 0;
    s.flash(1.0); g.shake(1.9); s.slow(0.2, 0.9); s.stop(0.1);
    g.post.impactFrame(0.14, 0xe0b0ff); g.post.shockAt(E.clone().setY(1.6), 1.6, 1.0, 1.1);
    const mid = E.clone().setY(1.7);
    s.vfx.shock(mid, 17, 0xb050ff, 0.95, { r0: 1.2 });
    s.vfx.shock(mid, 11, 0xffffff, 0.5, { r0: 0.8, delay: 0.04 });
    s.vfx.shock(E.clone().setY(0.1), 21, 0x9030ff, 1.1, { ground: true });
    s.vfx.shock(E.clone().setY(0.12), 13, 0xffffff, 0.7, { ground: true, delay: 0.1 });
    this.ring(mid, null, 0xffffff, 0xa030ff, 1, 22, 0.8);
    this.ring(mid, new THREE.Vector3(0, 1, 0), 0xe0b0ff, 0x6a10c0, 1, 24, 1.0, 0.05);
    this.ring(mid, fwd, 0xd080ff, 0x5a08b0, 1, 18, 0.9, 0.1);
    s.vfx.pillar(E.clone(), 3.2, 26, 0xffffff, 0x9020ff, 1.3, 'void');
    s.vfx.particles({ at: mid, n: 700, spread: 'sphere', speed: 30, life: 1.3, colors: [0xb040ff, 0xffffff], size: 0.13, drag: 2, gravity: -2, turb: 2 });
    s.vfx.particles({ at: E.clone().setY(0.3), n: 260, spread: 'up', speed: 16, life: 1.5, colors: [0x8020ff, 0xe0b0ff], size: 0.12, drag: 1.4, cone: 0.7 });
    s.vfx.crater(E.clone().setY(0), 8, 0x14002a);
    g.world.deform(E.x, E.z, 11, 0.9, 9, 'dent'); g.world.tint(E.x, E.z, 11, 0x0c001c, 1, 0.006); g.world.blast(E, 24, 34);
    this.bursts.push({ at: mid.clone(), n: 28, r0: 6, r1: 15, until: s.t + 0.5 });
    s.sfx.boom(1.7); s.sfx.thunder(1.4); s.sfx.crack(); s.sfx.rumble(2.4, 0.6); s.sfx.beam(0.9, 55);
    this.cam(() => this.E.clone().addScaledVector(this.right, 23).addScaledVector(fwd, -11).setY(10), () => this.E.clone().setY(1.5), 56, 0.45);
    s.finish({ kb: 18, up: 8, dir: fwd });
    s.pose(this.c, P.stand);
  }

  // ------------------------------------------------------------------ per-frame
  private updateElements(t: number, dt: number) {
    const g = this.g, s = this.s;
    // Lục Nhãn flare: a hard flash, then a steady cold glint until the orbs take over
    const eyeA = t < 0.2 ? 0 : t < 0.36 ? sm((t - 0.2) / 0.1) * 1.4 : lerp(0.55, 0, sm((t - 0.9) / 0.8)) + (t < 0.7 ? 0.25 * Math.sin(t * 30) : 0);
    this.eye.mesh.visible = eyeA > 0.01;
    if (this.eye.mesh.visible) {
      this.eye.mesh.position.copy(this.head()).addScaledVector(this.fwd, 0.26); this.face(this.eye.mesh);
      this.eye.mesh.scale.setScalar(0.22 + eyeA * 0.42); this.eye.mat.uniforms.uA.value = Math.max(0, eyeA) * 0.8;
    }
    // dim: mood ramps in, thins during flight, lifts after the blast
    const dimT = t < 0.3 ? 0 : t < 1.4 ? sm((t - 0.3) / 1.1) * 0.5 : t < this.T_LAUNCH ? 0.5 : t < this.T_BOOM ? 0.38 : 0.38 * (1 - sm((t - this.T_BOOM) / 1.1));
    this.dim = t >= this.T_FUSE && t < this.T_FUSE + 0.12 ? 0.05 : dimT;

    if (t < this.T_SPLIT || t >= this.T_FUSE) return;
    const grow = sm((t - this.T_SPLIT) / 0.65);
    const hL = this.palm('L'), hR = this.palm('R');
    const o = this.orbit(t), xf = sm((t - this.T_XFER) / 0.5), pr = this.orbitPoint(o.ph, o.R, new THREE.Vector3()), pb = this.orbitPoint(o.ph + Math.PI, o.R, new THREE.Vector3());
    const tight = t > this.T_ORB ? o.u : 0;
    const bluePos = hL.lerp(pb, xf), redPos = hR.lerp(pr, xf);
    const rad = (0.12 + 0.62 * grow) * (1 + 0.35 * tight) * (1 + Math.sin(t * 38) * 0.04);
    const upd = (E: Element, p: THREE.Vector3) => {
      E.grp.visible = true; E.pos.copy(p); E.r = rad;
      E.grp.position.copy(p); E.body.scale.setScalar(rad); E.body.rotation.y += dt * 3; E.body.rotation.x += dt * 1.3;
      E.halo.mesh.visible = true; E.halo.mesh.scale.setScalar(rad * 2.3); E.halo.mat.uniforms.uA.value = 0.32 + 0.22 * tight; this.face(E.halo.mesh);
    };
    upd(this.blue, bluePos); upd(this.red, redPos);
    // lenses: pinch around Thương, heat haze around Hách
    this.warp('hpb', bluePos, 2, 2.6 + rad * 2, 0.55 * grow);
    this.warp('hpr', redPos, 1, 2.4 + rad * 2, 0.6 * grow);
    // pulses: Thương collapses inward, Hách throws rings outward
    this.pulseAcc += dt;
    const gap = lerp(0.3, 0.1, tight);
    if (this.pulseAcc >= gap && t > this.T_SPLIT + 0.2) {
      this.pulseAcc = 0;
      this.ring(bluePos, null, 0x40c8ff, 0x0a3a9a, rad * 2.8, rad * 0.9, 0.3);
      this.ring(redPos, null, 0xff3040, 0x600010, rad * 1.0, rad * 3.0, 0.32);
      s.vfx.particles({ at: bluePos, n: 18, spread: 'implode', radius: rad * 3.4, life: 0.35, colors: [0x6af0ff, 0xffffff], size: 0.06 });
      s.vfx.particles({ at: redPos, n: 18, spread: 'sphere', speed: 7, life: 0.4, colors: [0xff4040, 0xffc080], size: 0.07, drag: 3 });
    }
    // arcs: blue ↔ red, plus each orb spitting its own
    if (t > this.T_XFER) {
      const cam = g.camera.position, k = 1 + Math.floor(tight * 3);
      for (let i = 0; i < k; i++) this.arcs.add(bluePos, redPos, 0.1 + 0.06 * tight, CYAN, RED, 0.2, cam);
      for (let i = 0; i < 2; i++) {
        this.arcs.add(bluePos, bluePos.clone().add(_d.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rad * rnd(2, 3.4))), 0.08, WHITE, CYAN, 0.25, cam);
        this.arcs.add(redPos, redPos.clone().add(_d.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rad * rnd(2, 3.4))), 0.08, [3, 1.6, 1.2], RED, 0.25, cam);
      }
    }
    // lights
    this.lightAcc += dt;
    if (this.lightAcc > 0.1) { this.lightAcc = 0; g.fx.light(bluePos, 0x30b0ff, 9, 0.16, 10); g.fx.light(redPos, 0xff2030, 9, 0.16, 10); }
    // trails
    if (t > this.T_XFER && Math.random() < dt * 40) {
      s.vfx.particles({ at: bluePos, n: 4, spread: 'sphere', speed: 2, life: 0.4, colors: [0x40c8ff, 0xffffff], size: 0.07, drag: 2 });
      s.vfx.particles({ at: redPos, n: 4, spread: 'sphere', speed: 2, life: 0.4, colors: [0xff3040, 0xffd0a0], size: 0.07, drag: 2 });
    }
    // gravity of Thương: the victim is dragged toward the caster and lifted
    if (t > 2.0) {
      if (!this.victimPose) { this.victimPose = true; s.pose(this.v, P.float); }
      const pull = sm((t - 2.0) / 1.9);
      this.v.pos.copy(this.s.origin).addScaledVector(this.fwd, -1.6 * pull).setY(0.55 * pull + Math.sin(t * 9) * 0.04 * pull);
    }
  }

  private updatePurple(t: number, dt: number) {
    const g = this.g, s = this.s, p = this.pur;
    if (t < this.T_FUSE) return;
    let r: number; const pos = this.orbPos;
    const bt = t - this.T_FUSE;
    if (t < this.T_LAUNCH - 0.02) {
      // birth: overshoot, then breathing; the orb winds back a half step before it fires
      r = 1.75 * backOut(bt / 0.7) * (1 + Math.sin(t * 24) * 0.025);
      const wind = sm((t - 3.85) / 0.43);
      pos.copy(this.C0).addScaledVector(this.fwd, -0.6 * wind);
      if (t > 3.7) pos.add(_a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.03 * (t - 3.7)));
    } else if (!this.arrived) {
      const tp = clamp01((t - (this.T_LAUNCH - 0.02)) / this.TT);
      this.flown = this.D * (0.12 * tp + 0.88 * tp * tp);
      pos.copy(this.S).addScaledVector(this.fwd, this.flown);
      r = 1.75 * (1 + Math.sin(t * 30) * 0.03) * (1 + 0.07 * (1 - tp));
    } else {
      const u = clamp01((t - this.T_ARR) / (this.T_BOOM - this.T_ARR)); // implosion
      pos.copy(this.E);
      r = this.exploded ? 0 : 1.75 * (1 - 0.86 * sm(u)) * (1 + Math.sin(t * 70) * 0.08 * u);
    }
    if (this.exploded) { // erase a dome of space: swell, hold, collapse
      const e = this.boomT; this.boomT += dt;
      r = e < 0.22 ? lerp(0.4, 7.5, sm(e / 0.22)) : 7.5 * (1 - sm((e - 0.35) / 0.55));
      p.plasmaMat.uniforms.uHot.value = 1 - sm(e / 0.35);
      if (r < 0.05 || e > 0.95) { p.grp.visible = false; this.wake.visible = false; }
    } else p.plasmaMat.uniforms.uHot.value = t < this.T_FUSE + 0.35 ? 1 - sm(bt / 0.35) : (this.arrived ? sm((t - this.T_ARR) / 0.5) * 0.9 : 0);
    r = Math.max(0, r);
    if (!p.grp.visible || r <= 0.001) return;
    p.grp.position.copy(pos);
    p.core.scale.setScalar(r * 0.98); p.core.rotation.y += dt * 1.2;
    p.plasma.scale.setScalar(r * 1.1); p.plasma.rotation.y -= dt * 2.1;
    p.corona.scale.setScalar(r * (this.exploded ? 6 : 3.9)); this.face(p.corona);
    p.coronaMat.uniforms.uA.value = this.exploded ? 1.4 * (1 - sm(this.boomT / 0.9)) : 0.95 + Math.sin(t * 33) * 0.1;
    const spin = this.arrived ? 3.2 : 1;
    p.dg1.scale.setScalar(r * 2.7); p.dg2.scale.setScalar(r * 2.1);
    p.dg1.rotation.z += dt * 2.2 * spin; p.dg2.rotation.y += dt * 3.0 * spin;
    p.d1m.uniforms.uA.value = p.d2m.uniforms.uA.value = this.exploded ? 0 : 1;

    // lens: space is pinched into the orb and twisted around it
    this.warp('hp1', pos, 2, r * 3.6 + (this.arrived ? 2 : 0), this.exploded ? 0.5 : 0.95);
    this.warp('hp2', pos, 0, r * 5.2, 0.55 * (this.exploded ? 0.4 : 1));

    // flight: contact, carrying
    if (this.launched && !this.exploded) {
      const vdist = (this.s.origin.x - this.S.x) * this.fwd.x + (this.s.origin.z - this.S.z) * this.fwd.z;
      if (!this.contact && this.flown >= vdist - 1.9) {
        this.contact = true;
        this.ring(pos, this.fwd, 0xffffff, 0xb040ff, 1.2, 7, 0.4); g.post.impactFrame(0.06, 0xb070ff);
        s.vfx.particles({ at: pos.clone().addScaledVector(this.fwd, 1.5), n: 160, spread: 'sphere', speed: 14, life: 0.6, colors: [0xc060ff, 0xffffff], size: 0.1, drag: 2.5 });
        g.shake(0.9); s.sfx.hit(1.6); s.stop(0.06);
      }
      if (this.contact) {
        // the victim is swept up inside the black core — erased from view, carried to the end
        this.v.pos.set(pos.x + this.fwd.x * 0.1, 0.35 + Math.sin(t * 40) * 0.06, pos.z + this.fwd.z * 0.1);
        this.v.hitFlashT = Math.max(this.v.hitFlashT, 0.06);
        this.hitAcc += dt;
        if (this.hitAcc >= 0.09) { this.hitAcc = 0; s.hit(0.025, { sfx: 'light', power: 0.5 }); }
      }
    }
    if (this.arrived && !this.exploded) this.v.pos.set(this.E.x, 0.5, this.E.z);
  }

  private updateWorld(t: number, dt: number) {
    void t;
    const g = this.g, s = this.s;
    const head = this.flown, fade = this.exploded ? 1 - sm(this.boomT / 1.4) : 1;
    for (const m of this.stripMats) { m.uniforms.uHead.value = head; m.uniforms.uA.value = fade; }
    if (!this.launched) return;
    // hollowed corridor: dent + scorch + shove props every couple of metres
    while (this.lastCarve + 1.4 <= head) {
      this.lastCarve += 1.4;
      _a.copy(this.S).addScaledVector(this.fwd, this.lastCarve);
      g.world.deform(_a.x, _a.z, 2.8, 0.45, 8, 'dent'); g.world.tint(_a.x, _a.z, 3.2, 0x14002a, 1, 0.006);
      if (this.lastBlast + 2.8 <= this.lastCarve) {
        this.lastBlast = this.lastCarve; g.world.blast(_a.clone(), 4.8, 8);
        g.fx.debris(_a.clone().setY(0.3), 5, 0x1c0a2c);
        s.vfx.particles({ at: _a.clone().setY(0.4), n: 28, spread: 'up', speed: 6, life: 0.9, colors: [0x9020ff, 0xe0b0ff], size: 0.09, drag: 1.5, cone: 1.0 });
      }
    }
    // shock hoops left standing along the corridor
    while (this.lastRing + 3.2 <= head && head < this.D) {
      this.lastRing += 3.2;
      _a.copy(this.S).addScaledVector(this.fwd, this.lastRing).setY(1.7);
      this.ring(_a.clone(), this.fwd, 0xd090ff, 0x6a10c0, 1.6, 6.2, 0.7);
    }
    // wake tube
    const len = Math.max(0.5, Math.min(head + 1.5, 16));
    this.wake.visible = !this.exploded && head > 0.2;
    if (this.wake.visible) {
      this.wake.scale.set(1.5, len, 1.5);
      this.wake.position.copy(this.orbPos).addScaledVector(this.fwd, -len / 2);
    }
    // light that travels with the orb
    this.fxAcc += dt;
    if (this.fxAcc > 0.08 && !this.exploded) { this.fxAcc = 0; g.fx.light(this.orbPos, 0xa030ff, 16, 0.14, 18); }
    if (!this.arrived && Math.random() < dt * 50) {
      s.vfx.particles({ at: this.orbPos.clone().addScaledVector(this.fwd, -1), n: 6, spread: 'cone', dir: this.fwd.clone().negate(), cone: 0.9, speed: 9, life: 0.55, colors: [0xc060ff, 0xffffff], size: 0.09, drag: 2 });
    }
  }

  private updateArcs(t: number) {
    const g = this.g, pur = this.pur, cam = g.camera.position, r = 1.75;
    // Tử discharge is rebuilt every frame so the crackle reads as a flicker, not a slide
    if (t >= this.T_FUSE && pur.grp.visible && !this.exploded) {
      const n = this.arrived ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const d = _a.set(rnd(-1, 1), rnd(-0.8, 1), rnd(-1, 1)).normalize();
        const a = this.orbPos.clone().addScaledVector(d, r * 0.95);
        let b = this.orbPos.clone().addScaledVector(d, r * rnd(1.8, 3.4));
        if (Math.random() < 0.3) { b = this.orbPos.clone().add(_b.set(rnd(-1, 1), 0, rnd(-1, 1)).multiplyScalar(r * 2.2)); b.y = 0.12; } // strikes the floor
        this.arcs.add(a, b, rnd(0.08, 0.17), WHITE, VIOLET, 0.28, cam);
      }
      // the corridor is wired too: arcs lash back along the wake
      if (this.launched && !this.arrived) for (let i = 0; i < 3; i++) {
        const a = this.orbPos.clone().addScaledVector(this.fwd, -r), b = a.clone().addScaledVector(this.fwd, -rnd(3, 8)).add(_b.set(rnd(-2, 2), rnd(-1.4, 1.4), rnd(-2, 2)));
        b.y = Math.max(0.1, b.y); this.arcs.add(a, b, 0.1, MAGENTA, VIOLET, 0.3, cam);
      }
    }
    this.bursts = this.bursts.filter(b => b.until > t);
    for (const b of this.bursts) for (let i = 0; i < b.n; i++) {
      const d = _a.set(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize();
      this.arcs.add(b.at.clone().addScaledVector(d, 0.7), b.at.clone().addScaledVector(d, rnd(b.r0, b.r1)), 0.16, WHITE, VIOLET, 0.22, cam);
    }
    this.arcs.end();
  }
}

/** ArtDef.script */
export function hollowPurple(s: ArtScene) {
  let h = s.vars.hp as HollowPurple | undefined;
  if (!h) h = s.vars.hp = new HollowPurple(s);
  h.tick();
}
