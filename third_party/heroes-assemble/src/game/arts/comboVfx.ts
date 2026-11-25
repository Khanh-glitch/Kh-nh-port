import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';
import type { ArtVFX } from './vfx';

/**
 * Garuo × Tatzumaki combo — custom VFX kit.
 *
 * Everything here is owned by ONE take. All scene objects are registered through ArtVFX.timed (so the
 * director expires them when the take ends) and every non-scene side effect (galaxy skin, hair spikes,
 * root rotation order, shared geometry) is registered through ArtVFX.onRelease. `comboStats` mirrors the
 * live counts so the in-game lab can prove that nothing leaks.
 *
 * Draw-call budget (full quality): rocks 1, streak field 1, funnel 1, 3 aura shells, meteor 3,
 * fireball 2, ground devastation 1, trails ≤ 6 — independent of how many rocks / lines are alive.
 */

export const comboStats = {
  live: 0, peakLive: 0, rocks: 0, lines: 0, skins: 0, accessories: 0, runs: 0, cleaned: 0, running: false,
};
const trackObj = (o: THREE.Object3D) => {
  comboStats.live++; comboStats.peakLive = Math.max(comboStats.peakLive, comboStats.live);
  o.addEventListener('removed', () => { comboStats.live = Math.max(0, comboStats.live - 1); });
};

const C = (c: number) => new THREE.Color(c);
const HDR = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (u: number) => u * u * (3 - 2 * u);
type U = Record<string, THREE.IUniform>;

// ------------------------------------------------------------------ GLSL
const NOISE = /* glsl */`
float h31(vec3 p){ p = fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;
const VS_BASIC = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;
void main(){ vUv=uv; vL=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VARY = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vL;';

function mat(vs: string, fs: string, uniforms: U, o: { blending?: THREE.Blending; side?: THREE.Side; depthWrite?: boolean; solid?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: NOISE + fs, uniforms, transparent: !o.solid, depthWrite: o.depthWrite ?? false,
    blending: o.blending ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide, fog: false,
  });
}

// Procedural concrete / stone chunk with psychic-green fracture veins (instanced, one draw call)
const ROCK_VS = /* glsl */`attribute float aGlow; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vGlow;
void main(){ vL=position; mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.0); vW=w.xyz;
  vec3 sc=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz)); vN=normalize(mat3(m)*(normal/(sc*sc))); vGlow=aGlow;
  gl_Position=projectionMatrix*viewMatrix*w; }`;
const ROCK_FS = /* glsl */`uniform float uCrack; uniform vec3 uCol; uniform vec3 uCol2; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vGlow;
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW);
  float n=fbm3(vL*2.2), n2=fbm3(vL*7.0+3.0);
  vec3 stone=mix(vec3(0.27,0.26,0.27), vec3(0.64,0.60,0.55), n)*(0.7+0.55*n2);
  stone+=step(0.80,n2)*0.09;
  float l=dot(N,normalize(vec3(0.4,0.85,0.35)))*0.5+0.5; l=floor(l*4.0+0.5)/4.0;
  vec3 col=stone*(0.32+0.85*l);
  float ridge=1.0-abs(fbm3(vL*3.2+1.7)*2.0-1.0);
  float crack=smoothstep(0.86,0.965,ridge);
  float fres=pow(1.0-max(dot(N,V),0.0),2.6);
  vec3 glowC=mix(uCol,uCol2,fbm3(vW*0.4));
  col+=glowC*(crack*(0.9+uCrack*2.2+vGlow*3.0)+fres*(0.55+vGlow*1.8));
  col+=glowC*vGlow*0.55*(0.5+0.5*N.y);
  gl_FragColor=vec4(col,1.0);
}`;

const AURA_FS = /* glsl */`uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; ${VARY}
void main(){
  float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.5);
  float n=fbm3(vec3(vW.x*1.7, vW.y*1.25-uT*3.4, vW.z*1.7));
  float tongue=smoothstep(0.30,0.74,n+f*0.55-vUv.y*0.22);
  vec3 c=mix(uC2,uC,tongue)+vec3(1.0)*pow(f,4.0)*0.55;
  float a=tongue*(0.22+0.95*f)*uA; if(a<0.035) discard;
  gl_FragColor=vec4(c*(0.8+2.1*tongue)*a,1.0);
}`;

const FUNNEL_FS = /* glsl */`uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; ${VARY}
void main(){
  float ang=vUv.x*6.2831853;
  float band=0.5+0.5*sin(ang*3.0+vUv.y*9.0-uT*5.0+fbm3(vec3(vUv*6.0,uT*0.6))*3.0);
  float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.1);
  float m=smoothstep(0.55,0.92,band)*(0.35+0.65*f);
  float env=smoothstep(0.0,0.12,vUv.y)*(1.0-smoothstep(0.82,1.0,vUv.y));
  float a=m*env*uA; if(a<0.04) discard;
  gl_FragColor=vec4(mix(uC2,uC,band)*(1.0+2.2*m)*a,1.0);
}`;

const SKIN_FS = /* glsl */`uniform float uT; uniform float uFlash; uniform float uLayers; uniform vec3 uAnchor; ${VARY}
vec3 galaxy(vec3 p, vec3 v){
  vec3 col=vec3(0.0);
  for(int l=0;l<3;l++){
    if(float(l)>=uLayers) break;
    float d=0.25+float(l)*0.5;
    vec3 q=p*0.9-v*d*0.85+vec3(0.0,uT*0.12*(float(l)+1.0),0.0);
    float n=fbm3(q*1.6+float(l)*5.3);
    float m=smoothstep(0.34,0.86,n);
    vec3 neb=mix(vec3(0.10,0.45,1.0),vec3(0.95,0.18,0.75),fbm3(q*0.9+9.0)); neb=mix(neb,vec3(0.55,0.30,1.0),0.35);
    col+=neb*m*(0.95-0.2*float(l));
    vec3 sq=floor((p-v*d*0.6)*(20.0+float(l)*13.0));
    float h=h31(sq+float(l)*13.0);
    float tw=0.5+0.5*sin(uT*(3.0+h*6.0)+h*40.0);
    col+=vec3(1.0,0.95,1.0)*step(0.975,h)*(1.2+tw*2.2);
  }
  return col;
}
void main(){
  vec3 N=normalize(vN), V=normalize(vV);
  float fres=pow(1.0-max(dot(N,V),0.0),2.2);
  float l=dot(N,normalize(vec3(0.4,0.8,0.4)))*0.5+0.5;
  vec3 col=galaxy(vW-uAnchor,V)*(0.55+0.5*l);
  col=col*0.95+vec3(0.30,0.80,1.0)*fres*1.8+vec3(1.0,0.20,0.5)*pow(fres,5.0)*1.3;
  col=mix(col,vec3(2.2,2.0,2.4),uFlash);
  gl_FragColor=vec4(col,1.0);
}`;

const TRAIL_FS = /* glsl */`uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; uniform float uSeed; varying vec2 vUv;
void main(){
  float e=1.0-abs(vUv.y-0.5)*2.0, h=vUv.x, core=pow(e,1.5);
  float n=fbm3(vec3(vUv.x*14.0-uT*6.0, vUv.y*3.0, uSeed));
  vec3 c=mix(uC2,uC,h)+vec3(1.0)*pow(core,4.0)*h;
  float a=smoothstep(0.06,0.5,core*h*(0.6+0.8*n));
  float star=step(0.93,n)*h;
  gl_FragColor=vec4((c*(0.8+2.0*core)+star*2.0)*a*(1.0-uA*uA),1.0);
}`;

const STREAK_VS = /* glsl */`attribute float aBirth; attribute float aLife; attribute float aCol; attribute float aW;
uniform float uT; varying vec2 vUv; varying float vAge; varying float vCol;
void main(){
  vec3 c0=instanceMatrix[3].xyz; vec3 ax=instanceMatrix[0].xyz;
  float age=(uT-aBirth)/aLife; vAge=age; vCol=aCol; vUv=vec2(position.x,position.y+0.5);
  float head=clamp(age*2.4,0.0,1.0); float tail=clamp(age*2.4-0.55,0.0,1.0);
  float x=mix(tail,head,position.x);
  vec3 p=c0+ax*x; vec3 side=normalize(cross(ax,cameraPosition-p));
  p+=side*position.y*aW*(1.0-age*0.6);
  if(age<0.0||age>1.0) p=vec3(0.0,-999.0,0.0);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const STREAK_FS = /* glsl */`varying vec2 vUv; varying float vAge; varying float vCol;
void main(){
  vec3 c=vCol<0.5?vec3(0.17,0.91,1.0):vCol<1.5?vec3(1.0,0.18,0.35):vCol<2.5?vec3(0.70,0.36,1.0):vec3(0.35,1.0,0.70);
  float e=1.0-abs(vUv.y-0.5)*2.0;
  float a=pow(e,1.4)*smoothstep(0.0,0.5,vUv.x)*(1.0-smoothstep(0.55,1.0,vAge));
  vec3 col=c*(1.2+2.2*pow(e,3.0))+vec3(1.0)*pow(e,6.0)*vUv.x*1.5;
  gl_FragColor=vec4(col*a,1.0);
}`;

const METEOR_FS = /* glsl */`uniform float uHeat; uniform float uCrack; uniform vec3 uC; uniform vec3 uC2; ${VARY}
void main(){
  vec3 N=normalize(vN), V=normalize(vV);
  float n=fbm3(vL*2.4), n2=fbm3(vL*8.0+4.0);
  vec3 rock=mix(vec3(0.14,0.13,0.15),vec3(0.45,0.42,0.40),n)*(0.7+0.6*n2);
  float l=dot(N,normalize(vec3(0.3,0.9,0.3)))*0.5+0.5; l=floor(l*4.0+0.5)/4.0;
  vec3 col=rock*(0.3+0.9*l);
  float ridge=1.0-abs(fbm3(vL*2.8+2.3)*2.0-1.0);
  float vein=smoothstep(0.80-uCrack*0.18,0.95,ridge);
  float fres=pow(1.0-max(dot(N,V),0.0),2.2);
  vec3 hot=mix(uC,uC2,fbm3(vL*1.6+uHeat));
  col+=hot*(vein*(1.0+uCrack*4.5)+fres*(0.9+uHeat*2.0));
  col=mix(col,vec3(2.6,2.4,2.8),clamp(uHeat*uHeat*0.9,0.0,0.95)*(0.4+0.6*vein));
  gl_FragColor=vec4(col,1.0);
}`;
const FLAME_FS = /* glsl */`uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; ${VARY}
void main(){
  float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),0.9);
  float n=fbm3(vec3(vL.x*2.0, vL.y*1.2+uT*7.0, vL.z*2.0));
  float fade=1.0-vUv.y; float m=smoothstep(0.25,0.8,n*1.25+fade*0.55-0.2);
  float a=m*fade*(0.35+0.65*f)*uA; if(a<0.03) discard;
  gl_FragColor=vec4(mix(uC2,uC,fade)*(1.0+2.4*m)*a,1.0);
}`;
const FIRE_FS = /* glsl */`uniform vec3 uC; uniform vec3 uC2; uniform float uA; uniform float uT; uniform float uHeat; ${VARY}
void main(){
  vec3 N=normalize(vN), V=normalize(vV);
  float f=1.0-abs(dot(N,V));
  float n=fbm3(vL*2.3+vec3(0.0,-uT*1.6,0.0));
  float core=smoothstep(0.0,1.0,(1.0-f)*0.9+n*0.55-uHeat*0.38);
  if(n<0.27+uHeat*0.26) discard;
  vec3 c=mix(uC2,uC,smoothstep(0.2,0.6,core)); c=mix(c,vec3(1.7,1.75,1.6),smoothstep(0.68,0.96,core));
  float b=floor(core*5.0)/4.0; float a=(0.35+0.65*b)*uA;
  gl_FragColor=vec4(c*(0.6+2.3*b)*a,1.0);
}`;
const GROUND_FS = /* glsl */`uniform float uFront; uniform float uA; uniform float uT; uniform vec3 uC; uniform vec3 uC2; varying vec2 vUv;
vec2 hv(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9.0,d2=9.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 r=g+hv(i+g)-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; } }
  return sqrt(d2)-sqrt(d1); }
void main(){
  vec2 p=(vUv-0.5)*2.0; float r=length(p); if(r>1.0) discard;
  float e=vor(p*8.0+fbm3(vec3(p*3.0,1.0))*0.6);
  float line=1.0-smoothstep(0.0,0.11,e);
  float reached=smoothstep(uFront,uFront-0.07,r);
  float front=exp(-pow((r-uFront)*14.0,2.0));
  float cool=0.55+0.45*sin(uT*3.0+r*20.0);
  vec3 ember=mix(uC2,uC,cool);
  vec3 col=mix(vec3(0.015,0.012,0.02),ember*(1.1+front*2.5),line*reached)+uC*front*1.8;
  float a=max(reached*0.62,max(line*reached,front*0.8))*uA;
  gl_FragColor=vec4(col,a);
}`;

// ------------------------------------------------------------------ geometry
const hash3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.76 + 0.44 * hash3(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
function meteorGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.13 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4 + 2) * Math.sin(v.z * 6) + 0.07 * Math.sin(v.x * 13) * Math.sin(v.y * 11 + v.z * 9) + 0.04 * hash3(Math.round(v.x * 18), Math.round(v.y * 18), Math.round(v.z * 18));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ rocks
export const ANCHORS = 10;
const WA = 0.28;            // anchor orbit speed (rad/s)
interface Rock {
  kind: 0 | 1 | 2; on: boolean; free: boolean;
  p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; sp: THREE.Vector3; s: THREE.Vector3; sc: number;
  a: number; w: number; r: number; h: number; t0: number; rise: number; site: THREE.Vector3; glow: number; ph: number;
}
export interface RockCtx { O: THREE.Vector3; radScale: number; lift: number; swirl: number }

export class RockField {
  readonly mesh: THREE.InstancedMesh;
  readonly rocks: Rock[] = [];
  private glowAttr: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4(); private e = new THREE.Euler(); private qd = new THREE.Quaternion(); private sc = new THREE.Vector3();
  readonly uCrack = { value: 0 };
  private _o = new THREE.Vector3();
  constructor(readonly nStorm: number, readonly nFrag: number, phiG: number, O: THREE.Vector3) {
    const cap = ANCHORS + nStorm + nFrag;
    const geo = rockGeometry();
    this.glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.glowAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGlow', this.glowAttr);
    const material = mat(ROCK_VS, ROCK_FS, { uCrack: this.uCrack, uCol: { value: C(0x45ffb0).multiplyScalar(1.5) }, uCol2: { value: C(0xa56bff).multiplyScalar(1.4) } }, { blending: THREE.NormalBlending, depthWrite: true, side: THREE.FrontSide, solid: true });
    this.mesh = new THREE.InstancedMesh(geo, material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const mk = (kind: 0 | 1 | 2): Rock => ({ kind, on: false, free: false, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), sp: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), sc: 0, a: 0, w: 0, r: 0, h: 0, t0: 0, rise: 1, site: new THREE.Vector3(), glow: 0, ph: Math.random() * 6.28 });
    // anchors: the first five form the stair Garuo climbs, the rest close the 360° ring
    const AH = [0.8, 1.95, 3.1, 4.25, 5.4, 2.0, 6.2, 1.2, 4.8, 3.0];
    for (let k = 0; k < ANCHORS; k++) {
      const r = mk(0);
      r.a = k < 5 ? phiG + 0.55 * k : phiG + 2.2 + (k - 4) * (Math.PI * 2 - 2.2) / 6;
      r.r = k < 5 ? 7.4 - 0.2 * k : 7.0; r.h = AH[k];
      r.s.set(k < 5 ? 2.0 : 1.8, 0.5, k < 5 ? 2.0 : 1.8);
      r.t0 = 0.95 + (k < 5 ? 0.11 * k : 0.2 + 0.07 * k); r.rise = 0.55;
      r.site.set(O.x + Math.cos(r.a) * (r.r + 3), 0, O.z + Math.sin(r.a) * (r.r + 3));
      r.q.setFromEuler(this.e.set(0, rnd(0, 6.28), 0));
      this.rocks.push(r);
    }
    for (let i = 0; i < nStorm; i++) {
      const r = mk(1); r.a = rnd(0, 6.283); r.w = rnd(0.9, 1.9) * (i % 9 === 0 ? 0.7 : 1);
      const big = i % 7 === 0; r.r = big ? rnd(9, 13) : rnd(5.0, 12.5); r.h = big ? rnd(2, 9) : rnd(0.7, 10.5);
      const sz = big ? rnd(1.3, 2.1) : 0.3 + Math.pow(Math.random(), 2) * 0.95;
      r.s.set(sz * rnd(0.8, 1.5), sz * rnd(0.5, 1.0), sz * rnd(0.8, 1.5));
      r.t0 = rnd(1.0, 1.7); r.rise = rnd(0.7, 1.15);
      r.site.set(O.x + Math.cos(r.a) * r.r, 0, O.z + Math.sin(r.a) * r.r);
      r.q.setFromEuler(this.e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))); r.sp.set(rnd(-1.2, 1.2), rnd(-1.2, 1.2), rnd(-1.2, 1.2));
      this.rocks.push(r);
    }
    for (let i = 0; i < nFrag; i++) { const r = mk(2); r.q.setFromEuler(this.e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6))); this.rocks.push(r); }
    this.m.makeScale(0, 0, 0); for (let i = 0; i < this.rocks.length; i++) this.mesh.setMatrixAt(i, this.m);
  }
  /** analytic anchor position → deterministic hops that land on the stone where it will actually be */
  anchorPos(k: number, t: number, O: THREE.Vector3, out: THREE.Vector3) {
    const r = this.rocks[k], a = r.a + WA * t;
    return out.set(O.x + Math.cos(a) * r.r, r.h, O.z + Math.sin(a) * r.r);
  }
  anchorTop(k: number, t: number, O: THREE.Vector3, out: THREE.Vector3) { this.anchorPos(k, t, O, out); out.y += this.rocks[k].s.y * 0.9; return out; }
  anchorAngle(k: number) { return this.rocks[k].a; }
  pulse(k: number, amt = 1) { this.rocks[k].glow = Math.max(this.rocks[k].glow, amt); }
  pulseNear(pt: THREE.Vector3, n = 3, amt = 0.8) {
    const ds = this.rocks.map((r, i) => ({ i, d: r.on && r.kind !== 2 ? r.p.distanceToSquared(pt) : 1e9 })).sort((a, b) => a.d - b.d);
    for (let k = 0; k < n; k++) if (ds[k].d < 1e8) this.rocks[ds[k].i].glow = Math.max(this.rocks[ds[k].i].glow, amt);
  }
  /** release everything outward (meteor detonation) and spawn the meteor shards */
  blast(O: THREE.Vector3, meteorAt: THREE.Vector3, meteorR: number) {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    for (const r of this.rocks) {
      if (r.kind === 2) {
        r.on = true; r.free = true; r.sc = 1; r.glow = 1;
        const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize();
        r.p.copy(meteorAt).addScaledVector(d, meteorR * rnd(0.2, 0.85));
        r.v.copy(d).multiplyScalar(rnd(14, 34)); r.v.y += rnd(6, 16);
        const sz = rnd(0.5, 1.7); r.s.set(sz * rnd(0.8, 1.4), sz * rnd(0.6, 1.1), sz * rnd(0.8, 1.4)); r.sp.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6));
      } else if (r.on) {
        r.free = true; r.glow = 0.8;
        const d = this._o.set(r.p.x - O.x, 0, r.p.z - O.z); if (d.lengthSq() < 0.01) d.set(Math.random() - 0.5, 0, Math.random() - 0.5);
        d.normalize(); r.v.copy(d).multiplyScalar(rnd(12, 26)); r.v.y = rnd(8, 18); r.sp.set(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4));
      }
    }
  }
  update(t: number, dt: number, c: RockCtx) {
    const rocks = this.rocks; let active = 0;
    for (let i = 0; i < rocks.length; i++) {
      const r = rocks[i];
      if (r.kind !== 2 && !r.on && t >= r.t0) r.on = true;
      if (!r.on) continue;
      active++;
      if (r.free) {
        if (dt > 0) {
          r.v.y -= 26 * dt; r.p.addScaledVector(r.v, dt);
          const floor = Math.max(0.25, r.s.y * 0.5);
          if (r.p.y < floor) { r.p.y = floor; if (Math.abs(r.v.y) > 4) { r.v.y *= -0.32; r.v.x *= 0.6; r.v.z *= 0.6; } else { r.v.set(0, 0, 0); r.sp.multiplyScalar(0.8); } }
        }
      } else {
        const u = clamp01((t - r.t0) / r.rise), e = ease(u);
        let tx: number, ty: number, tz: number;
        if (r.kind === 0) {
          const a = r.a + WA * t; tx = c.O.x + Math.cos(a) * r.r; ty = r.h; tz = c.O.z + Math.sin(a) * r.r;
        } else {
          if (dt > 0) r.a += r.w * c.swirl * dt;
          const rr = r.r * c.radScale; tx = c.O.x + Math.cos(r.a) * rr; tz = c.O.z + Math.sin(r.a) * rr;
          ty = r.h * (0.85 + 0.15 * c.radScale) + c.lift * (0.35 + 0.65 * (r.h / 10)) + Math.sin(t * 1.6 + r.ph) * 0.35;
        }
        r.p.set(r.site.x + (tx - r.site.x) * e, ty * e + Math.sin(u * Math.PI) * 1.4, r.site.z + (tz - r.site.z) * e);
        if (u < 1) { r.p.x += (Math.random() - 0.5) * 0.12 * (1 - u); r.p.z += (Math.random() - 0.5) * 0.12 * (1 - u); }
        r.sc = 0.3 + 0.7 * e;
      }
      if (dt > 0 && r.kind !== 0 && (r.sp.x || r.sp.y || r.sp.z)) {
        this.qd.setFromEuler(this.e.set(r.sp.x * dt, r.sp.y * dt, r.sp.z * dt)); r.q.premultiply(this.qd);
      }
      const gl = 1 + r.glow * 0.1;
      this.sc.set(r.s.x * r.sc * gl, r.s.y * r.sc * gl, r.s.z * r.sc * gl);
      this.m.compose(r.p, r.q, this.sc); this.mesh.setMatrixAt(i, this.m);
      this.glowAttr.setX(i, r.glow); if (dt > 0) r.glow = Math.max(0, r.glow - dt * 2.4);
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.glowAttr.needsUpdate = true;
    comboStats.rocks = active;
  }
}

// ------------------------------------------------------------------ streak field (hundreds of punches, one draw call)
export class StreakField {
  readonly mesh: THREE.InstancedMesh;
  private head = 0;
  private birth: THREE.InstancedBufferAttribute; private life: THREE.InstancedBufferAttribute; private col: THREE.InstancedBufferAttribute; private wid: THREE.InstancedBufferAttribute;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private sc = new THREE.Vector3(); private dirty = false;
  private ex = new THREE.Vector3(1, 0, 0);
  private born: number[];
  total = 0;
  constructor(readonly cap: number, private time: { value: number }) {
    const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5, 0, 0);
    const att = (fill = 0) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap).fill(fill), 1); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.birth = att(1e6); this.life = att(1); this.col = att(0); this.wid = att(0.1);
    geo.setAttribute('aBirth', this.birth); geo.setAttribute('aLife', this.life); geo.setAttribute('aCol', this.col); geo.setAttribute('aW', this.wid);
    const material = new THREE.ShaderMaterial({ vertexShader: STREAK_VS, fragmentShader: STREAK_FS, uniforms: { uT: time as THREE.IUniform }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    this.mesh = new THREE.InstancedMesh(geo, material, cap); this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.born = new Array(cap).fill(-1e6);
    this.m.makeScale(0, 0, 0); for (let i = 0; i < cap; i++) this.mesh.setMatrixAt(i, this.m);
  }
  spawn(at: THREE.Vector3, dir: THREE.Vector3, len: number, colour: 0 | 1 | 2 | 3, life = 0.3, width = 0.1) {
    const i = this.head; this.head = (this.head + 1) % this.cap; this.total++;
    this.q.setFromUnitVectors(this.ex, dir); this.sc.set(len, 1, 1);
    this.m.compose(at, this.q, this.sc); this.mesh.setMatrixAt(i, this.m);
    const now = this.time.value;
    this.birth.setX(i, now); this.life.setX(i, life); this.col.setX(i, colour); this.wid.setX(i, width); this.born[i] = now + life;
    this.dirty = true;
  }
  /** every line crosses the target from a random direction: a 360° criss-cross */
  burst(centre: THREE.Vector3, n: number, spread = 1.0, lenMin = 3, lenMax = 7, life = 0.3) {
    const d = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      d.set(Math.random() - 0.5, (Math.random() - 0.5) * 1.3, Math.random() - 0.5).normalize();
      const len = lenMin + Math.random() * (lenMax - lenMin);
      o.copy(centre).addScaledVector(d, -len * (0.3 + Math.random() * 0.4)).add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread));
      this.spawn(o, d, len, ((i + (Math.random() * 3 | 0)) % 3) as 0 | 1 | 2, life * (0.7 + Math.random() * 0.6), 0.06 + Math.random() * 0.12);
    }
  }
  update() {
    if (this.dirty) { this.mesh.instanceMatrix.needsUpdate = true; this.birth.needsUpdate = this.life.needsUpdate = this.col.needsUpdate = this.wid.needsUpdate = true; this.dirty = false; }
    const now = this.time.value; let n = 0; for (let i = 0; i < this.cap; i++) if (this.born[i] > now) n++;
    comboStats.lines = n;
  }
}

// ------------------------------------------------------------------ the kit
export interface KitOpts { full: boolean; origin: THREE.Vector3; phiG: number; life: number }

export class ComboKit {
  readonly full: boolean; readonly O: THREE.Vector3; readonly life: number;
  readonly rocks: RockField; readonly streaks: StreakField;
  readonly time: { value: number };
  // live parameters driven by the script
  radScale = 1; lift = 0; swirl = 1;
  funnel: THREE.Mesh; funnelU: U; funnelA = 0; funnelH = 16;
  auraT: { mesh: THREE.Mesh; outer: THREE.Mesh; u: U; u2: U };
  auraG: { mesh: THREE.Mesh; u: U };
  auraOn = { t: 0, g: 0 };
  meteor: { core: THREE.Mesh; tail: THREE.Mesh; shell: THREE.Mesh; uM: U; uF: U; uT: U; on: boolean; r: number };
  fire: { ball: THREE.Mesh; cap: THREE.Mesh; u: U; u2: U; t0: number; on: boolean };
  ground: { mesh: THREE.Mesh; u: U; t0: number; on: boolean };
  skin: { mat: THREE.ShaderMaterial; swapped: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> } | null = null;
  private hair: { group: THREE.Group; head: THREE.Object3D } | null = null;
  private rootFix: Array<[Player, THREE.EulerOrder]> = [];
  private sharedGeo: THREE.BufferGeometry[] = [];
  tatz: Player | null = null; garou: Player | null = null;
  private tmp = new THREE.Vector3();
  disposed = false;

  constructor(g: Game, private vfx: ArtVFX, o: KitOpts) {
    this.full = o.full; this.O = o.origin.clone().setY(0); this.life = o.life; this.time = g.fx.timeU as { value: number };
    comboStats.runs++; comboStats.running = true;
    this.rocks = new RockField(o.full ? 36 : 20, o.full ? 56 : 28, o.phiG, this.O);
    this.add(this.rocks.mesh);
    this.streaks = new StreakField(o.full ? 760 : 340, this.time); this.add(this.streaks.mesh);

    // tornado funnel
    const cyl = new THREE.CylinderGeometry(1, 0.14, 1, 56, 14, true); cyl.translate(0, 0.5, 0);
    this.funnelU = { uC: { value: HDR(0x7dffcf, 1.6) }, uC2: { value: HDR(0x1b9c78, 0.8) }, uA: { value: 0 }, uT: this.time as THREE.IUniform };
    this.funnel = new THREE.Mesh(cyl, mat(VS_BASIC, FUNNEL_FS, this.funnelU)); this.funnel.visible = false; this.funnel.frustumCulled = false; this.add(this.funnel);

    // Tatzumaki telekinetic aura: two nested fresnel shells with rising flame tongues
    const sph = new THREE.SphereGeometry(1, 28, 20); this.sharedGeo.push(sph);
    const T = this.time as THREE.IUniform;
    const u1: U = { uC: { value: HDR(0x6dffc4, 1.5) }, uC2: { value: HDR(0x0f8a62, 0.9) }, uA: { value: 0 }, uT: T };
    const u2: U = { uC: { value: HDR(0xb5ffe6, 1.3) }, uC2: { value: HDR(0x25c08c, 0.8) }, uA: { value: 0 }, uT: T };
    const a1 = new THREE.Mesh(sph, mat(VS_BASIC, AURA_FS, u1)), a2 = new THREE.Mesh(sph, mat(VS_BASIC, AURA_FS, u2));
    a1.visible = a2.visible = false; a1.frustumCulled = a2.frustumCulled = false;
    this.auraT = { mesh: a1, outer: a2, u: u1, u2 }; this.add(a1, true); this.add(a2, true);
    const ug: U = { uC: { value: HDR(0xb86bff, 1.5) }, uC2: { value: HDR(0x2c6bff, 1.0) }, uA: { value: 0 }, uT: T };
    const ag = new THREE.Mesh(sph, mat(VS_BASIC, AURA_FS, ug)); ag.visible = false; ag.frustumCulled = false;
    this.auraG = { mesh: ag, u: ug }; this.add(ag, true);

    // meteor
    const R = 7;
    const uM: U = { uHeat: { value: 0 }, uCrack: { value: 0 }, uC: { value: HDR(0x40ffb0, 1.5) }, uC2: { value: HDR(0xb060ff, 1.5) } };
    const core = new THREE.Mesh(meteorGeometry(), mat(VS_BASIC, METEOR_FS, uM, { blending: THREE.NormalBlending, depthWrite: true, side: THREE.FrontSide, solid: true }));
    core.scale.setScalar(R); core.visible = false; core.frustumCulled = false; this.add(core);
    const cone = new THREE.ConeGeometry(1, 1, 36, 8, true); cone.translate(0, 0.5, 0);
    const uF: U = { uC: { value: HDR(0x7dffcf, 1.6) }, uC2: { value: HDR(0x9a4dff, 1.3) }, uA: { value: 0 }, uT: T };
    const tail = new THREE.Mesh(cone, mat(VS_BASIC, FLAME_FS, uF)); tail.visible = false; tail.frustumCulled = false; this.add(tail);
    const uT2: U = { uC: { value: HDR(0x7dffcf, 1.8) }, uC2: { value: HDR(0x2bd09a, 1.0) }, uA: { value: 0 }, uT: T };
    const shell = new THREE.Mesh(sph, mat(VS_BASIC, AURA_FS, uT2)); shell.visible = false; shell.frustumCulled = false; this.add(shell, true);
    this.meteor = { core, tail, shell, uM, uF, uT: uT2, on: false, r: R };

    // thermonuclear fireball + mushroom cap
    const fu: U = { uC: { value: HDR(0x58ffb4, 1.5) }, uC2: { value: HDR(0x8a3dff, 1.3) }, uA: { value: 1 }, uT: T, uHeat: { value: 0 } };
    const fu2: U = { uC: { value: HDR(0xa56bff, 1.4) }, uC2: { value: HDR(0x2dd8a0, 1.2) }, uA: { value: 1 }, uT: T, uHeat: { value: 0 } };
    const fg = new THREE.IcosahedronGeometry(1, 3); this.sharedGeo.push(fg);
    const ball = new THREE.Mesh(fg, mat(VS_BASIC, FIRE_FS, fu)), cap = new THREE.Mesh(fg, mat(VS_BASIC, FIRE_FS, fu2));
    ball.visible = cap.visible = false; ball.frustumCulled = cap.frustumCulled = false; this.add(ball, true); this.add(cap, true);
    this.fire = { ball, cap, u: fu, u2: fu2, t0: 0, on: false };

    // ground devastation disc
    const gu: U = { uFront: { value: 0 }, uA: { value: 1 }, uT: T, uC: { value: HDR(0x58ffb4, 1.6) }, uC2: { value: HDR(0xa24dff, 1.6) } };
    const gm = mat(VS_BASIC, GROUND_FS, gu, { blending: THREE.NormalBlending, side: THREE.DoubleSide });
    gm.polygonOffset = true; gm.polygonOffsetFactor = -2; gm.polygonOffsetUnits = -2;
    const gmesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm); gmesh.rotation.x = -Math.PI / 2; gmesh.position.set(this.O.x, 0.1, this.O.z); gmesh.scale.setScalar(40);
    gmesh.visible = false; gmesh.frustumCulled = false; this.add(gmesh);
    this.ground = { mesh: gmesh, u: gu, t0: 0, on: false };

    vfx.onRelease(() => this.dispose());
  }

  /** put an object in the scene through the timed list so the director reclaims it */
  private add(obj: THREE.Object3D, sharesGeometry = false) {
    trackObj(obj); this.vfx.attach(obj, this.life, () => { /* driven by tick() */ }, 0, sharesGeometry);
    return obj;
  }

  // ---- Tatzumaki: hair standing on end
  raiseHair(p: Player) {
    const head = p.m.rig.j.head; if (!head || this.hair) return;
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: HDR(0x7dffd0, 1.8) }), geo = new THREE.ConeGeometry(0.045, 0.62, 5);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, c = new THREE.Mesh(geo, m);
      c.position.set(Math.cos(a) * 0.11, 0.36 + (i % 3) * 0.04, Math.sin(a) * 0.11 - 0.02);
      c.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42 + (Math.random() - 0.5) * 0.15);
      g.add(c);
    }
    head.add(g); this.hair = { group: g, head }; comboStats.accessories++;
  }
  private hairSway(t: number) {
    if (!this.hair) return;
    this.hair.group.children.forEach((c, i) => { c.scale.y = 1 + Math.sin(t * 9 + i * 1.7) * 0.18; });
  }

  // ---- Garuo: cosmic galaxy skin
  igniteGalaxy(p: Player) {
    if (this.skin) return;
    const material = new THREE.ShaderMaterial({
      vertexShader: VS_BASIC, fragmentShader: NOISE + SKIN_FS, fog: false,
      uniforms: { uT: this.time as THREE.IUniform, uFlash: { value: 1 }, uLayers: { value: this.full ? 3 : 2 }, uAnchor: { value: new THREE.Vector3() } },
    });
    const swapped: Array<[THREE.Mesh, THREE.Material | THREE.Material[]]> = [];
    p.root.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
      const mm = m.material as THREE.Material;
      if (Array.isArray(mm) || mm.transparent || mm.blending === THREE.AdditiveBlending || (mm as THREE.ShaderMaterial).isShaderMaterial) return;
      swapped.push([m, m.material]); m.material = material;
    });
    this.skin = { mat: material, swapped };
    comboStats.skins = swapped.length;
  }
  skinFlash(v: number) { if (this.skin) this.skin.mat.uniforms.uFlash.value = v; }

  /** lean a fighter's whole body into the flight direction without fighting Player.update */
  tilt(p: Player, pitch: number, roll = 0) {
    if (!this.rootFix.some(r => r[0] === p)) { this.rootFix.push([p, p.root.rotation.order]); p.root.rotation.order = 'YXZ'; }
    p.root.rotation.x = pitch; p.root.rotation.z = roll;
  }

  // ---- multi-layer martial arts trail: colours twisting round the flight line
  trail(get: () => THREE.Vector3, c1: number, c2: number, width: number, life: number, len = 34, helix?: { r: number; phase: number; speed: number }) {
    const N = len, pts = Array.from({ length: N }, () => get().clone());
    const pos = new Float32Array(N * 6), uv = new Float32Array(N * 4), idx: number[] = [];
    for (let i = 0; i < N; i++) { const x = i / (N - 1); uv.set([x, 0, x, 1], i * 4); if (i < N - 1) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const u: U = { uC: { value: HDR(c1, 1.7) }, uC2: { value: HDR(c2, 1.0) }, uA: { value: 0 }, uT: this.time as THREE.IUniform, uSeed: { value: Math.random() * 20 } };
    const mesh = new THREE.Mesh(geo, mat('varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', TRAIL_FS, u));
    mesh.frustumCulled = false; trackObj(mesh);
    const side = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), prev = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, 1);
    let ph = helix?.phase ?? 0; prev.copy(get());
    this.vfx.attach(mesh, life, (k, dt) => {
      u.uA.value = 1 - k;
      if (dt > 0) {
        const c = get(); d.copy(c).sub(prev); if (d.lengthSq() > 1e-6) dir.copy(d).normalize(); prev.copy(c);
        if (helix) {
          ph += helix.speed * dt; a1.crossVectors(dir, up); if (a1.lengthSq() < 1e-4) a1.set(1, 0, 0); a1.normalize(); a2.crossVectors(dir, a1);
          c.addScaledVector(a1, Math.cos(ph) * helix.r).addScaledVector(a2, Math.sin(ph) * helix.r);
        }
        for (let i = 0; i < N - 1; i++) pts[i].copy(pts[i + 1]); pts[N - 1].copy(c);
        for (let i = 0; i < N; i++) {
          d.copy(pts[Math.min(N - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]); side.crossVectors(d, up).normalize().multiplyScalar(width * 0.5 * Math.pow(i / (N - 1), 0.8));
          if (!isFinite(side.x)) side.set(0, width * 0.5, 0);
          pos.set([pts[i].x + side.x, pts[i].y + side.y + width * 0.12, pts[i].z + side.z, pts[i].x - side.x, pts[i].y - side.y - width * 0.12, pts[i].z - side.z], i * 6);
        }
        geo.attributes.position.needsUpdate = true;
      }
    });
    return mesh;
  }

  // ---- meteor helpers
  showMeteor(on: boolean) { const m = this.meteor; m.on = on; m.core.visible = m.tail.visible = m.shell.visible = on; }
  placeMeteor(at: THREE.Vector3, heat: number, crack: number, shake = 0) {
    const m = this.meteor, r = m.r;
    m.core.position.copy(at); if (shake) m.core.position.add(this.tmp.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake));
    m.core.rotation.y += 0.01; m.core.rotation.x += 0.004;
    m.shell.position.copy(m.core.position); m.shell.scale.setScalar(r * 1.13);
    m.tail.position.copy(m.core.position); m.tail.scale.set(r * 1.2, r * 7.5, r * 1.2);
    m.uM.uHeat.value = heat; m.uM.uCrack.value = crack; this.rocks.uCrack.value = crack * 0.6;
    m.uF.uA.value = 1 - heat * 0.4; m.uT.uA.value = 0.9;
  }
  /** nuclear detonation: fireball, mushroom, ground devastation */
  detonate(at: THREE.Vector3, t: number) {
    this.showMeteor(false);
    this.fire.on = true; this.fire.t0 = t; this.fire.ball.visible = this.fire.cap.visible = true; this.fire.ball.position.copy(at); this.fire.cap.position.copy(at);
    this.ground.on = true; this.ground.t0 = t; this.ground.mesh.visible = true;
    this.rocks.blast(this.O, at, this.meteor.r);
  }

  // ---- per-frame
  tick(t: number, dt: number) {
    if (this.disposed) return;
    this.rocks.update(t, dt, { O: this.O, radScale: this.radScale, lift: this.lift, swirl: this.swirl });
    this.streaks.update();
    const f = this.funnel; f.visible = this.funnelA > 0.01;
    if (f.visible) { f.position.copy(this.O); const w = this.funnelH * 0.7 * this.radScale + 1.5; f.scale.set(w, this.funnelH, w); f.rotation.y += dt * 0.8; this.funnelU.uA.value = this.funnelA; }
    const T = this.tatz;
    if (T) {
      const on = this.auraOn.t, vis = on > 0.01 && T.root.visible;
      this.auraT.mesh.visible = this.auraT.outer.visible = vis;
      if (vis) {
        const pulse = 1 + Math.sin(t * 7) * 0.05;
        this.auraT.mesh.position.set(T.pos.x, T.pos.y + 1.05, T.pos.z); this.auraT.mesh.scale.set(0.82 * pulse, 1.45 * pulse, 0.82 * pulse);
        this.auraT.outer.position.copy(this.auraT.mesh.position); this.auraT.outer.scale.set(1.18 * pulse, 2.0 * pulse, 1.18 * pulse);
        this.auraT.u.uA.value = on; this.auraT.u2.uA.value = on * 0.55;
      }
    }
    const G = this.garou;
    if (G && this.skin) {
      this.skin.mat.uniforms.uAnchor.value.set(G.pos.x, G.pos.y, G.pos.z);
      const on = this.auraOn.g; this.auraG.mesh.visible = on > 0.01;
      if (on > 0.01) { this.auraG.mesh.position.set(G.pos.x, G.pos.y + 1.0, G.pos.z); const k = 1 + Math.sin(t * 9) * 0.06; this.auraG.mesh.scale.set(0.85 * k, 1.35 * k, 0.85 * k); this.auraG.u.uA.value = on; }
    }
    if (this.fire.on) {
      const a = t - this.fire.t0, k = clamp01(a / 1.9), e = 1 - Math.pow(1 - k, 3);
      const base = this.fire.ball.position;
      this.fire.ball.scale.setScalar(2 + e * 24); this.fire.u.uHeat.value = k; this.fire.u.uA.value = 1 - clamp01((a - 1.1) / 1.0);
      const capK = clamp01(a / 2.2), ce = 1 - Math.pow(1 - capK, 2);
      this.fire.cap.position.set(base.x, base.y + 3 + ce * 26, base.z); this.fire.cap.scale.set(3 + ce * 17, 2 + ce * 7, 3 + ce * 17);
      this.fire.u2.uHeat.value = capK; this.fire.u2.uA.value = 1 - clamp01((a - 1.5) / 1.1);
      this.fire.ball.rotation.y += dt * 0.5; this.fire.cap.rotation.y -= dt * 0.7;
    }
    if (this.ground.on) {
      const a = t - this.ground.t0;
      this.ground.u.uFront.value = clamp01(a / 1.3) * 1.08; this.ground.u.uA.value = 1 - clamp01((a - 1.6) / 0.5) * 0.15;
    }
    this.hairSway(t);
  }

  dispose() {
    if (this.disposed) return; this.disposed = true;
    if (this.skin) { for (const [m, orig] of this.skin.swapped) m.material = orig as THREE.Material; this.skin.mat.dispose(); this.skin = null; }
    if (this.hair) {
      this.hair.head.remove(this.hair.group);
      this.hair.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      this.hair = null;
    }
    for (const [p, order] of this.rootFix) { p.root.rotation.x = 0; p.root.rotation.z = 0; p.root.rotation.order = order; }
    this.rootFix.length = 0;
    for (const geo of this.sharedGeo) geo.dispose();
    this.sharedGeo.length = 0;
    this.rocks.mesh.dispose(); this.streaks.mesh.dispose();
    comboStats.skins = 0; comboStats.accessories = 0; comboStats.rocks = 0; comboStats.lines = 0; comboStats.running = false; comboStats.cleaned++;
  }
}
