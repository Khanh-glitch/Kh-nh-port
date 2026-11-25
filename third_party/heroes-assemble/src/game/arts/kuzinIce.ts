import * as THREE from 'three';
import type { ArtScene } from './director';

/**
 * KUZIN · VĨNH ĐÔNG BĂNG LĂNG MỘ — procedural crystal VFX kit.
 *
 *  - Crystals are faceted hex-prism spires (flat normals, pointed caps) drawn as GPU instances. Growth is
 *    evaluated in the vertex shader (start time per instance → an overshooting, snapping "ease-out-back").
 *  - The ice shader fakes refraction: the view ray is refracted through the facet normal and marched into
 *    the crystal's local space, giving fracture planes, a deep-blue dense core, turquoise mid layers, a
 *    fresnel rim and stepped speculars — banded into five tones to stay inside the 3D pixel-art look.
 *  - Ground frost = a capsule (caster → victim) + disc mask carrying voronoi cracks. Frost mist = additive
 *    drifting layers hugging the floor (never an opaque white smoke).
 *  - Shatter debris is fully ballistic on the GPU (gravity, spin, landing) so thousands of shards cost ~nothing.
 * Every object is registered through ArtVFX.track, so K.O., round reset and abort clean it up.
 */

const SUN = new THREE.Vector3(0.45, 0.8, 0.35).normalize();
const Y = new THREE.Vector3(0, 1, 0);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/** Beats of the ultimate on the scene clock (seconds). */
export const KT = {
  arm: 0.0, slam: 0.58, wave: 0.66, waveDur: 0.95, erupt: 1.66, form: 2.15, rain: 2.95, rainGap: 0.065, rainFall: 0.24,
  step: 3.95, shatter: 4.7, melt: 5.0, end: 6.4,
} as const;

// ------------------------------------------------------------------------------------ geometry
function faceted(pos: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals(); // non-indexed → flat facets
  return g;
}
/** Hex(ish) spire: y ∈ [0,1], radius 0.5. Jitter makes every variant read as a different, irregular crystal. */
function spire(sides: number, jitter: number, shoulder: number, flat: number, tipOff: number): THREE.BufferGeometry {
  const ring = (y: number, r: number) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + 0.3, k = r * (1 + (Math.sin(i * 12.9898 + sides * 3.1 + y * 7) * 0.5) * jitter);
    return [Math.cos(a) * k, y, Math.sin(a) * k * flat];
  });
  const base = ring(0, 0.5), mid = ring(shoulder, 0.5 * 0.94), tip = [tipOff * 0.3, 1, tipOff * 0.2];
  const out: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => out.push(...a, ...b, ...c);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    tri(base[i], base[j], mid[j]); tri(base[i], mid[j], mid[i]); // vertical facets
    tri(mid[i], mid[j], tip);                                     // pointed cap
  }
  return faceted(out);
}
/** Double-ended shard (y recentred by the shader) — thin, sharp, bipyramid debris. */
function splinter(sides: number, waist: number): THREE.BufferGeometry {
  const out: number[] = [];
  const eq = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [Math.cos(a) * waist, 0.0, Math.sin(a) * waist * 0.6]; });
  const top = [0.04, 0.5, 0], bot = [-0.03, -0.5, 0.02];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; out.push(...eq[i], ...eq[j], ...top, ...eq[j], ...eq[i], ...bot); }
  return faceted(out);
}
let GEO: { spires: THREE.BufferGeometry[]; shard: THREE.BufferGeometry[] } | null = null;
const geos = () => GEO ??= {
  spires: [spire(6, 0.18, 0.72, 1, 0.3), spire(6, 0.28, 0.62, 0.8, -0.6), spire(4, 0.22, 0.78, 0.55, 0.4)],
  shard: [splinter(4, 0.28), splinter(3, 0.34)],
};

// ------------------------------------------------------------------------------------ shaders
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ return vec2(h21(p), h21(p+17.31)); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float bandf(float x, float n){ return floor(clamp(x,0.0,0.999)*n)/(n-1.0); }
`;

const ICE_VS = /* glsl */`
attribute vec4 aG; attribute vec3 aVel; attribute vec3 aSpin;
uniform float uTime; uniform float uDur;
varying vec3 vN; varying vec3 vV; varying vec3 vL; varying float vH; varying float vSeed; varying float vTip;
vec3 rotA(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.0-c); }
void main(){
  vSeed = aG.w; vL = position; vTip = 0.0;
  vec4 w;
#ifdef GROW
  float g = clamp((uTime - aG.x)/uDur, 0.0, 1.0);
  float e = g > 0.0 ? 1.0 + 2.70158*pow(g-1.0,3.0) + 1.70158*pow(g-1.0,2.0) : 0.0;
  float hh = aG.y*e, ww = aG.z*(0.3+0.7*min(1.0,g*2.2));
  vec3 p = vec3(position.x*ww, position.y*hh, position.z*ww);
  vec3 nl = normalize(vec3(normal.x*max(hh,0.01), normal.y*max(ww,0.01), normal.z*max(hh,0.01)));
  mat4 M = modelMatrix * instanceMatrix;
  w = M*vec4(p,1.0); vN = normalize(mat3(M)*nl);
  vH = clamp(position.y,0.0,1.0); vTip = g;
#else
  float t = uTime - aG.x;
  float sc = (t > 0.0 ? aG.y : 0.0) * (1.0 - smoothstep(aG.z, aG.z+0.7, uTime));
  vec3 org = vec3(instanceMatrix[3]);
  float G = 19.0;
  float disc = aVel.y*aVel.y + 2.0*G*(org.y - 0.1);
  float tl = (aVel.y + sqrt(max(disc,0.0)))/G;
  float te = min(max(t,0.0), tl);
  vec3 axis = normalize(aSpin + vec3(1e-4)); float ang = length(aSpin)*te;
  vec3 pl = rotA(position*sc, axis, ang);
  vec3 nn = rotA(normal, axis, ang);
  vec3 wp = org + vec3(aVel.x*te, aVel.y*te - 0.5*G*te*te, aVel.z*te) + pl;
  w = modelMatrix*vec4(wp,1.0); vN = normalize(mat3(modelMatrix)*nn);
  vH = clamp(position.y+0.5,0.0,1.0);
#endif
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const ICE_FS = /* glsl */`
uniform float uTime; uniform float uFade; uniform vec3 uSun;
varying vec3 vN; varying vec3 vV; varying vec3 vL; varying float vH; varying float vSeed; varying float vTip;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  float ndv = clamp(dot(n,v),0.0,1.0);
  float fres = pow(1.0-ndv, 2.2);
  // fake refraction: bend the eye ray through the facet and read the crystal's local space
  vec3 r = refract(-v, n, 0.72);
  vec3 q = vL*vec3(2.0,1.6,2.0) + r*(0.9+vSeed*0.7) + vSeed*9.0;
  float f1 = abs(fract(dot(q,vec3(1.1,2.3,0.4)))-0.5), f2 = abs(fract(dot(q,vec3(-1.7,1.2,1.5)))-0.5);
  float fr = step(min(f1,f2), 0.034) * (0.35+0.65*ndv);               // internal fracture planes
  float core = smoothstep(0.15,1.0,ndv) * (1.0 - vH*0.7);              // dense dark core, seen face-on, deep at the root
  vec3 L = normalize(uSun);
  float diff = dot(n,L)*0.5+0.5;
  float k = bandf(diff*0.42 + fres*0.5 + vH*0.12 + (1.0-core)*0.15 + fr*0.25, 5.0);
  vec3 c0=vec3(0.012,0.085,0.32), c1=vec3(0.03,0.34,0.70), c2=vec3(0.05,0.72,0.84), c3=vec3(0.55,0.92,1.0), c4=vec3(0.97,1.0,1.0);
  vec3 col = k<0.13 ? c0 : k<0.38 ? c1 : k<0.63 ? c2 : k<0.88 ? c3 : c4;
  col = mix(col, c0*1.5, core*0.42*(1.0-fres));                         // deep sapphire core
  float spec = step(0.55, pow(max(dot(n,normalize(L+v)),0.0), 46.0));
  col += spec*vec3(1.0,1.25,1.4);
  col += fr*vec3(0.35,0.95,1.25)*0.55;                                  // glowing fracture planes
  col += step(0.86,fres)*vec3(0.26,0.48,0.68);                          // frozen rim light
  col += smoothstep(0.86,1.0,vH)*vec3(0.35,0.9,1.1)*0.7;                // lit tips
  float fg = 1.0-clamp(vTip,0.0,1.0); col += fg*fg*vec3(0.8,1.2,1.4)*step(0.001,vTip); // freshly-grown flash
  float a = clamp(mix(0.80,1.0,fres)+spec, 0.0, 1.0) * uFade;
  gl_FragColor = vec4(col, a);
}`;

type Clock = { value: number };
function iceMaterial(clock: Clock, grow: boolean, fade: Clock = { value: 1 }) {
  return new THREE.ShaderMaterial({
    defines: grow ? { GROW: 1 } : {}, vertexShader: ICE_VS, fragmentShader: NOISE + ICE_FS, transparent: true, depthWrite: true, side: THREE.FrontSide, fog: false,
    uniforms: { uTime: clock, uDur: { value: 0.3 }, uFade: fade, uSun: { value: SUN } },
  });
}

/** world-space ground masks shared by the frost decal and the mist layers */
const MASK_GLSL = /* glsl */`
uniform vec2 uA; uniform vec2 uB; uniform float uW0; uniform float uW1; uniform float uPath; uniform float uDisc; uniform float uTime; uniform float uFade;
varying vec3 vW;
float frostEdge(vec2 p){
  vec2 ab = uB-uA; float L = max(length(ab),0.001); vec2 dir = ab/L;
  float t = clamp(dot(p-uA,dir)/L, 0.0, 1.0); float d = length(p-(uA+dir*t*L));
  float jag = fbm(p*0.8)*1.4-0.45;
  float wid = mix(uW0,uW1,t) + jag;
  float front = uPath - t*L;
  float eP = min(wid-d, front*0.55 + jag);
  float eD = uDisc - length(p-uB) + jag*2.0;
  return max(eP, eD);
}`;
const GROUND_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FROST_FS = NOISE + MASK_GLSL + /* glsl */`
void main(){
  vec2 p = vW.xz; float edge = frostEdge(p);
  if(edge < 0.0) discard;
  // voronoi crystal plates; the gap between the two nearest cells = crack lines
  vec2 g = p*0.5; vec2 ip = floor(g), fp = fract(g); float m1=8.0, m2=8.0; vec2 id = vec2(0.0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 rr = o + h22(ip+o) - fp; float dd = dot(rr,rr); if(dd<m1){ m2=m1; m1=dd; id=ip+o; } else if(dd<m2) m2=dd; }
  float crack = sqrt(m2)-sqrt(m1);
  float vein = step(crack, 0.075);
  float fine = step(abs(fract(dot(p,vec2(2.3,1.1))+h21(id)*9.0)-0.5), 0.02) * 0.5;  // hairline fractures inside plates
  float shade = bandf(h21(id)*0.85 + fbm(p*0.35)*0.12 + clamp(edge*0.06,0.0,0.2), 4.0);
  vec3 deep = vec3(0.05,0.30,0.55), mid = vec3(0.20,0.68,0.88), lite = vec3(0.62,0.92,1.0), hi = vec3(0.92,0.99,1.0);
  vec3 col = shade<0.2 ? deep : shade<0.5 ? mid : shade<0.8 ? lite : hi;
  col = mix(col, vec3(1.7,2.0,2.1), max(vein,fine)*0.9);
  float rim = 1.0 - smoothstep(0.0, 0.7, edge);                           // advancing frost front
  col += rim*vec3(0.9,1.5,1.8);
  float tw = step(0.985, h21(floor(p*7.0) + floor(uTime*5.0)));            // glitter
  col += tw*vec3(2.0);
  float a = (0.62 + 0.3*rim + 0.2*vein) * uFade * smoothstep(0.0,0.25,edge);
  gl_FragColor = vec4(col, min(a,1.0));
}`;
const MIST_FS = NOISE + MASK_GLSL + /* glsl */`
uniform float uLayer; uniform float uPulse;
void main(){
  vec2 p = vW.xz; float edge = frostEdge(p) + 2.5;
  float m = smoothstep(0.0, 5.0, edge);
  if(m <= 0.0) discard;
  float n = fbm(p*0.2 + vec2(uTime*0.22, -uTime*0.09) + uLayer*7.3) + 0.35*fbm(p*0.55 - vec2(uTime*0.4, 0.0));
  n += uPulse * 0.08 * sin(length(p-uB)*0.5 - uTime*6.0);
  float b = bandf(n*1.1 - 0.28, 4.0);                                     // banded wisps, cold cyan — additive, never opaque
  if(b <= 0.0) discard;
  vec3 col = mix(vec3(0.03,0.30,0.55), vec3(0.45,0.88,1.0), b);
  gl_FragColor = vec4(col*b*0.17*m*uFade, 1.0);
}`;

const SNOW_VS = /* glsl */`
attribute vec3 aVel; attribute float aSeed; uniform float uT; uniform float uLife; uniform float uSize;
varying float vAge; varying float vSeed;
void main(){
  float t = uT; vAge = t/(uLife*(0.7+0.3*fract(aSeed*7.13))); vSeed = aSeed;
  float f = (1.0-exp(-1.4*t))/1.4;
  vec3 p = position + aVel*f + vec3(sin(t*1.3+aSeed*40.0)*0.7*t, -0.35*t, cos(t*1.1+aSeed*23.0)*0.7*t);
  p.y = max(p.y, 0.12);
  vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
  gl_PointSize = vAge>1.0 ? 0.0 : min(34.0, uSize*(1.0-vAge*0.5)*(320.0/max(1.0,-mv.z))*(0.6+0.8*fract(aSeed*3.7)));
}`;
const SNOW_FS = /* glsl */`
varying float vAge; varying float vSeed; uniform float uT;
void main(){
  vec2 q = (gl_PointCoord-0.5)*2.0; float rad = length(q);
  float a0 = atan(q.y,q.x) + uT*(vSeed-0.5)*5.0;
  float fa = mod(a0+0.5236, 1.0472)-0.5236;                               // fold into one of six arms
  float perp = abs(rad*sin(fa)), along = rad*cos(fa);
  float arm = step(perp,0.11)*step(along,0.95);
  float br = step(abs(perp - max(0.0,(along-0.45))*0.9), 0.09)*step(0.45,along)*step(along,0.8);
  float hex = step(abs(rad-0.28),0.07);
  float s = max(max(arm,br),hex*0.8);
  if(s<0.5 || vAge>1.0) discard;
  float fade = 1.0 - smoothstep(0.7,1.0,vAge);
  gl_FragColor = vec4(vec3(0.55,0.82,1.0)*1.08*fade, 1.0);
}`;

// ------------------------------------------------------------------------------------ builders
export interface Spike { p: THREE.Vector3; up: THREE.Vector3; h: number; w: number; t0: number; v?: number }
type U = Record<string, THREE.IUniform>;

export class KuzinIce {
  readonly clock: Clock = { value: 0 };
  readonly O: THREE.Vector3; readonly A: THREE.Vector3; readonly dir: THREE.Vector3; readonly L: number; readonly right: THREE.Vector3;
  private frostU: U;
  private fade: Clock = { value: 1 };
  private armFade: Clock = { value: 1 };
  private fields: THREE.Object3D[] = [];
  private tombItems: Spike[] = [];
  private lance?: { mesh: THREE.InstancedMesh; hover: THREE.Vector3[]; target: THREE.Vector3[]; land: number[]; landed: boolean[]; h: number };
  private lastStep = -1;
  private shattered = false;
  private tmpM = new THREE.Matrix4(); private tmpQ = new THREE.Quaternion(); private tmpV = new THREE.Vector3(); private tmpS = new THREE.Vector3(1, 1, 1);

  constructor(private s: ArtScene) {
    this.O = s.origin.clone().setY(0);
    this.A = s.start.clone().setY(0);
    const ab = this.O.clone().sub(this.A).setY(0); this.L = Math.max(4, ab.length());
    this.dir = ab.lengthSq() > 1e-4 ? ab.normalize() : s.fwd.clone();
    this.right = new THREE.Vector3(this.dir.z, 0, -this.dir.x);
    this.frostU = {
      uA: { value: new THREE.Vector2(this.A.x, this.A.z) }, uB: { value: new THREE.Vector2(this.O.x, this.O.z) },
      uW0: { value: 0.9 }, uW1: { value: 3.4 }, uPath: { value: 0 }, uDisc: { value: 0 }, uTime: this.clock, uFade: this.fade, uLayer: { value: 0 }, uPulse: { value: 0 },
    };
    this.buildGround();
  }

  /** advance the shared clock; call once per script frame */
  tick() {
    const t = this.s.t, F = this.frostU;
    this.clock.value = t;
    F.uPath.value = clamp01((t - KT.wave) / KT.waveDur) * this.L * 1.02;
    F.uDisc.value = 15.5 * easeOut(clamp01((t - KT.erupt) / 0.75));
    F.uPulse.value = t > KT.shatter ? 1 : 0;
    this.fade.value = t > KT.melt ? 1 - clamp01((t - KT.melt) / 1.2) : 1;
    this.armFade.value = t > KT.shatter + 0.15 ? 1 - clamp01((t - KT.shatter - 0.15) / 0.9) : 1;
    // path wave: footsteps of ice (audio + light) along the sweep
    if (t >= KT.wave && t <= KT.wave + KT.waveDur) {
      const i = Math.floor((t - KT.wave) / 0.11);
      if (i !== this.lastStep) {
        this.lastStep = i;
        const front = this.A.clone().addScaledVector(this.dir, clamp01((t - KT.wave) / KT.waveDur) * this.L);
        this.s.sfx.ice();
        if (i % 2 === 0) this.s.g.fx.light(front.setY(1.2), 0x9eeaff, 10, 0.25, 9);
      }
    }
    this.updateLances();
  }

  // ---------------------------------------------------------------- ground frost + mist
  private buildGround() {
    const size = this.L + 46, mid = this.A.clone().add(this.O).multiplyScalar(0.5);
    const frost = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      vertexShader: GROUND_VS, fragmentShader: FROST_FS, uniforms: this.frostU, transparent: true, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    frost.position.set(mid.x, 0.07, mid.z); frost.frustumCulled = false; frost.renderOrder = 2;
    this.s.vfx.attach(frost, KT.end + 0.5, () => {});
    [0.32, 0.8, 1.5].forEach((y, i) => {
      const u: U = { ...this.frostU, uLayer: { value: i } };
      const mist = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        vertexShader: GROUND_VS, fragmentShader: MIST_FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
      }));
      mist.position.set(mid.x, y, mid.z); mist.frustumCulled = false; mist.renderOrder = 3 + i;
      this.s.vfx.attach(mist, KT.end + 0.5, () => {});
    });
  }

  // ---------------------------------------------------------------- crystal fields
  private makeField(items: Spike[], life: number, mat?: THREE.ShaderMaterial, parent?: THREE.Object3D) {
    const group = new THREE.Group(); const G = geos();
    const material = mat ?? iceMaterial(this.clock, true, this.fade);
    const buckets: Spike[][] = [[], [], []];
    items.forEach((it, i) => buckets[it.v ?? i % 3].push(it));
    const roll = new THREE.Quaternion();
    buckets.forEach((list, vi) => {
      if (!list.length) return;
      const geo = G.spires[vi].clone(); // own copy: removeObj disposes geometry
      const mesh = new THREE.InstancedMesh(geo, material, list.length);
      const aG = new Float32Array(list.length * 4);
      list.forEach((it, i) => {
        this.tmpQ.setFromUnitVectors(Y, it.up).multiply(roll.setFromAxisAngle(Y, rnd(0, 6.28)));
        this.tmpM.compose(it.p, this.tmpQ, this.tmpS); mesh.setMatrixAt(i, this.tmpM);
        aG.set([it.t0, it.h, it.w, Math.random()], i * 4);
      });
      geo.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4));
      mesh.frustumCulled = false; mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    });
    this.s.vfx.attach(group, life, () => {});
    if (parent) parent.add(group); else this.fields.push(group);
    return group;
  }

  /** ground sweep from Kuzin to the victim: spikes erupt in the wake of the frost front, growing as they close in */
  pathWave() {
    const items: Spike[] = [];
    for (let d = 1.2; d < this.L - 6; d += 0.8) {
      const u = d / this.L, n = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const side = (Math.random() < 0.5 ? -1 : 1), lat = rnd(0.2, 1.0 + 2.4 * u) * side;
        const up = this.dir.clone().multiplyScalar(0.35).addScaledVector(this.right, side * rnd(0.15, 0.55)).add(new THREE.Vector3(0, 1, 0)).normalize();
        items.push({ p: this.A.clone().addScaledVector(this.dir, d + rnd(-0.3, 0.3)).addScaledVector(this.right, lat).setY(-0.1), up, h: (0.5 + 2.4 * u) * rnd(0.7, 1.35), w: 0.32 + 0.45 * u, t0: KT.wave + (d / this.L) * KT.waveDur * 0.96 + rnd(0, 0.05) });
      }
    }
    this.makeField(items, KT.end + 0.3);
  }

  /** the colossal glacier: caged inner crystals, giant leaning ring, three diagonal pillars, wave-delayed outer rings */
  tomb() {
    const O = this.O, items: Spike[] = [], t0 = KT.erupt, cd = this.dir.clone().negate();
    const camSide = Math.atan2(cd.x, cd.z);
    const inCorridor = (a: number, r: number) => r < 22 && Math.abs(Math.atan2(Math.sin(a - camSide), Math.cos(a - camSide))) < (r < 4.5 ? 0.34 : 0.62); // keeps a clear lane for Kuzin and the crane camera
    const lean = (a: number, k: number) => new THREE.Vector3(Math.sin(a) * k, 1, Math.cos(a) * k).normalize();
    const clampArena = (p: THREE.Vector3) => { const lim = this.s.g.world.limit - 0.8, r = Math.hypot(p.x, p.z); if (r > lim) { p.x *= lim / r; p.z *= lim / r; } return p; };
    // inner cage — leans over the frozen victim
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + rnd(-0.2, 0.2), r = rnd(1.5, 2.1); items.push({ p: O.clone().add(new THREE.Vector3(Math.sin(a) * r, -0.1, Math.cos(a) * r)), up: lean(a, -0.5), h: rnd(3.2, 4.8), w: rnd(0.8, 1.1), t0: t0 + rnd(0, 0.04) }); }
    // giant ring
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35 + rnd(-0.12, 0.12), r = rnd(2.9, 4.2); if (inCorridor(a, r) && Math.random() < 0.8) continue; items.push({ p: O.clone().add(new THREE.Vector3(Math.sin(a) * r, -0.2, Math.cos(a) * r)), up: lean(a, rnd(0.25, 0.65)), h: rnd(8.5, 14), w: rnd(2.2, 3.4), t0: t0 + 0.07 + i * 0.012 }); }
    // three colossal diagonal pillars — stab across the sky
    [[1.1, 0.62, 19, 3.8], [2.4, 0.7, 17, 3.4], [-1.5, 0.52, 21, 4.1]].forEach(([off, k, h, w], i) => { const a = camSide + off, r = 4.6; items.push({ p: O.clone().add(new THREE.Vector3(Math.sin(a) * r, -0.4, Math.cos(a) * r)), up: lean(a, k), h, w, t0: t0 + 0.14 + i * 0.05, v: 0 }); });
    // mid ring and outer rings: the eruption rolls outward at ~19 u/s
    const ring = (n: number, r0: number, r1: number, h0: number, h1: number, w0: number, w1: number, k0: number, k1: number) => {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.283), r = rnd(r0, r1); if (inCorridor(a, r)) continue;
        items.push({ p: clampArena(O.clone().add(new THREE.Vector3(Math.sin(a) * r, -0.15, Math.cos(a) * r))), up: lean(a, rnd(k0, k1)), h: rnd(h0, h1), w: rnd(w0, w1), t0: t0 + 0.12 + r / 19 + rnd(0, 0.07) });
      }
    };
    ring(22, 5.4, 8.0, 3.2, 7.5, 0.9, 1.6, 0.35, 0.8);
    ring(46, 8.0, 12.5, 1.6, 4.2, 0.55, 1.0, 0.25, 0.7);
    ring(60, 12.5, 17.5, 0.8, 2.4, 0.35, 0.7, 0.2, 0.6);
    this.tombItems = items;
    this.makeField(items, KT.shatter + 0.05);
    this.s.vfx.glyph(O.clone().setY(0.1), 13, 0xbfefff, 'star', 2.2, { spin: 0.25 });
    this.s.vfx.shock(O.clone().setY(0.1), 24, 0xbfefff, 0.9, { ground: true });
    this.s.vfx.shock(O.clone().setY(2), 9, 0xffffff, 0.45, { r0: 0.8 });
    this.s.vfx.impact(O.clone().setY(1.6), 0x9eeaff, 0xffffff, 1.5);
    this.s.g.fx.light(O.clone().setY(3), 0x9eeaff, 26, 0.6, 24);
    this.snow(O.clone().setY(0.4), 700, 11, 3.4);
    this.burst(O.clone().setY(0.5), 380, { speed: [6, 17], up: 0.9, size: [0.12, 0.42], life: 1.7, ring: 3.5 });
  }

  // ---------------------------------------------------------------- arm frost (bone-attached)
  arms() {
    const rig = this.s.c.m.rig;
    const bones: [string, number, number][] = [['armR', 0.3, 7], ['elbowR', 0.27, 7], ['armL', 0.3, 7], ['elbowL', 0.27, 7]];
    const mat = iceMaterial(this.clock, true, this.armFade); mat.uniforms.uDur.value = 0.22;
    let order = 0;
    for (const [name, len, n] of bones) {
      const bone = (rig.j as Record<string, THREE.Object3D>)[name]; if (!bone) continue;
      const items: Spike[] = [];
      const base = name.startsWith('arm') ? 0.0 : 0.18;
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.283), y = -len * (0.1 + 0.85 * (i / n)) - rnd(0, 0.03), r = 0.05;
        const up = new THREE.Vector3(Math.cos(a) * 0.9, -rnd(0.1, 0.55), Math.sin(a) * 0.9).normalize();
        items.push({ p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), up, h: rnd(0.1, 0.25), w: rnd(0.04, 0.075), t0: KT.arm + 0.08 + base + i * 0.07 + order * 0.01 });
        order++;
      }
      this.makeField(items, KT.end + 0.2, mat, bone);
    }
    const hand = rig.j.handR; const fist: Spike[] = [];
    for (let i = 0; i < 4; i++) fist.push({ p: new THREE.Vector3(rnd(-0.03, 0.03), -0.05, rnd(-0.03, 0.03)), up: new THREE.Vector3(rnd(-0.6, 0.6), -1, rnd(-0.4, 0.8)).normalize(), h: rnd(0.14, 0.3), w: 0.07, t0: 0.55 + i * 0.05 });
    this.makeField(fist, KT.end + 0.2, mat, hand);
  }

  // ---------------------------------------------------------------- lances
  lances() {
    const N = 16, h = 6.2, w = 0.62, O = this.O;
    const geo = geos().spires[1].clone();
    const mat = iceMaterial(this.clock, true, this.fade); mat.uniforms.uDur.value = 0.38;
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    const aGarr = new Float32Array(N * 4); const hover: THREE.Vector3[] = [], target: THREE.Vector3[] = [], land: number[] = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * 6.283, r = rnd(0.4, 3.4), ta = i * 2.399;
      target.push(O.clone().add(new THREE.Vector3(Math.cos(ta) * r, 0, Math.sin(ta) * r)));
      hover.push(O.clone().add(new THREE.Vector3(Math.cos(ang) * 8.5, 14.5 + Math.sin(i * 1.7) * 1.4, Math.sin(ang) * 8.5)));
      land.push(KT.rain + i * KT.rainGap + KT.rainFall);
      aGarr.set([KT.form + i * 0.035, h, w, Math.random()], i * 4);
    }
    geo.setAttribute('aG', new THREE.InstancedBufferAttribute(aGarr, 4)); mesh.frustumCulled = false;
    this.s.vfx.attach(mesh, KT.shatter + 0.05, () => {});
    this.lance = { mesh, hover, target, land, landed: Array(N).fill(false), h };
    this.s.vfx.particles({ at: O.clone().setY(14), n: 260, spread: 'implode', radius: 9, life: 0.7, colors: [0xffffff, 0x9eeaff], size: 0.12, shape: 1 });
  }
  private updateLances() {
    const L = this.lance; if (!L) return;
    const t = this.s.t;
    for (let i = 0; i < L.hover.length; i++) {
      const ang = Math.atan2(L.hover[i].z - this.O.z, L.hover[i].x - this.O.x) + t * 0.55;
      const hov = this.O.clone().add(new THREE.Vector3(Math.cos(ang) * 8.5, L.hover[i].y, Math.sin(ang) * 8.5));
      const d = L.target[i].clone().sub(hov).normalize();
      const fall = clamp01((t - (KT.rain + i * KT.rainGap)) / KT.rainFall);
      const stuckBase = L.target[i].clone().addScaledVector(d, -L.h * 0.6);
      const pos = this.tmpV.copy(hov).lerp(stuckBase, fall * fall * fall);
      if (fall < 1) pos.y += Math.sin(t * 3 + i) * 0.15 * (1 - fall);
      this.tmpQ.setFromUnitVectors(Y, d);
      this.tmpM.compose(pos, this.tmpQ, this.tmpS); L.mesh.setMatrixAt(i, this.tmpM);
      if (fall >= 1 && !L.landed[i]) {
        L.landed[i] = true;
        const at = L.target[i];
        this.s.hit(0.035, { sfx: 'light', power: 0.4 }); this.s.sfx.ice();
        this.burst(at.clone().setY(0.3), 70, { speed: [4, 12], up: 1.2, size: [0.1, 0.34], life: 1.2, ring: 0.4 });
        this.s.vfx.shock(at.clone().setY(0.1), 3.2, 0xbfefff, 0.35, { ground: true });
        if (i % 3 === 0) this.s.g.fx.light(at.clone().setY(1.2), 0xbfefff, 12, 0.2, 10);
        if (i % 2 === 0) this.s.shake(0.22);
      }
    }
    L.mesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- debris
  /** GPU-ballistic crystal shards */
  burst(at: THREE.Vector3, n: number, o: { speed: [number, number]; up: number; size: [number, number]; life: number; ring?: number; volume?: Spike[] }) {
    const G = geos().shard; const per = [Math.ceil(n * 0.6), Math.floor(n * 0.4)];
    const clock: Clock = { value: 0 };
    const group = new THREE.Group();
    per.forEach((cnt, gi) => {
      if (!cnt) return;
      const geo = G[gi].clone(), mesh = new THREE.InstancedMesh(geo, iceMaterial(clock, false), cnt);
      const aG = new Float32Array(cnt * 4), aVel = new Float32Array(cnt * 3), aSpin = new Float32Array(cnt * 3);
      const m = new THREE.Matrix4(), v = new THREE.Vector3(), ax = new THREE.Vector3();
      for (let i = 0; i < cnt; i++) {
        const p = at.clone();
        if (o.volume?.length) { // sample a point inside the glacier
          const sp = o.volume[(Math.random() * o.volume.length) | 0], u = Math.random() * 0.9;
          p.copy(sp.p).addScaledVector(sp.up, sp.h * u).add(new THREE.Vector3(rnd(-1, 1) * sp.w * 0.4, 0, rnd(-1, 1) * sp.w * 0.4));
        } else if (o.ring) { const a = rnd(0, 6.283), r = Math.random() * o.ring; p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; }
        p.y = Math.max(0.2, p.y);
        m.makeTranslation(p.x, p.y, p.z); mesh.setMatrixAt(i, m);
        v.set(rnd(-1, 1), rnd(0.25, 1) * o.up, rnd(-1, 1)).normalize().multiplyScalar(rnd(o.speed[0], o.speed[1]));
        if (o.volume) { v.x += (p.x - this.O.x) * 0.9; v.z += (p.z - this.O.z) * 0.9; v.y += p.y * 0.55; }
        aVel.set([v.x, v.y, v.z], i * 3);
        ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(4, 22)); aSpin.set([ax.x, ax.y, ax.z], i * 3);
        const big = Math.random() < 0.06, sz = big ? rnd(o.size[1], o.size[1] * 2.4) : rnd(o.size[0], o.size[1]);
        aG.set([0, sz, o.life * 0.45 + Math.random() * o.life * 0.45, Math.random()], i * 4);
      }
      geo.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4)); geo.setAttribute('aVel', new THREE.InstancedBufferAttribute(aVel, 3)); geo.setAttribute('aSpin', new THREE.InstancedBufferAttribute(aSpin, 3));
      mesh.frustumCulled = false; mesh.instanceMatrix.needsUpdate = true; group.add(mesh);
    });
    const total = o.life + 0.9;
    this.s.vfx.attach(group, total, (k) => { clock.value = (1 - k) * total; });
    return group;
  }

  /** six-armed snowflakes drifting down through the frost */
  snow(at: THREE.Vector3, n: number, radius: number, life: number) {
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * radius;
      pos.set([Math.cos(a) * r, rnd(0, 6), Math.sin(a) * r], i * 3); vel.set([Math.cos(a) * rnd(0.5, 5), rnd(1, 7), Math.sin(a) * rnd(0.5, 5)], i * 3); seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const U = { uT: { value: 0 }, uLife: { value: life }, uSize: { value: 0.28 } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: SNOW_VS, fragmentShader: SNOW_FS, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pts.position.copy(at); pts.frustumCulled = false;
    this.s.vfx.attach(pts, life, (k) => { U.uT.value = (1 - k) * life; });
  }

  // ---------------------------------------------------------------- the clap
  shatterTomb() {
    if (this.shattered) return; this.shattered = true;
    const s = this.s, O = this.O;
    for (const f of this.fields) s.g.fx.expireTimed(f);
    if (this.lance) s.g.fx.expireTimed(this.lance.mesh);
    const c = O.clone().setY(2);
    this.burst(c, 820, { speed: [5, 26], up: 1.1, size: [0.1, 0.4], life: 2.0, volume: this.tombItems });
    this.burst(c, 460, { speed: [4, 20], up: 1.3, size: [0.14, 0.5], life: 2.2, volume: this.tombItems });
    this.snow(O.clone().setY(1), 440, 16, 3.6);
    s.vfx.particles({ at: c, n: 1500, speed: 22, life: 2.0, colors: [0xffffff, 0x9eeaff], size: 0.09, drag: 2, gravity: 1, shape: 1 });
    s.vfx.shock(O.clone().setY(0.1), 26, 0xbfefff, 1.0, { ground: true });
    s.vfx.shock(O.clone().setY(0.1), 17, 0xffffff, 0.65, { ground: true, delay: 0.08 });
    s.vfx.shock(c, 6.5, 0xdff6ff, 0.4, { r0: 1 });
    s.vfx.impact(c, 0x9eeaff, 0xffffff, 2.0);
    s.g.fx.light(c.clone().setY(3), 0x8ecbff, 16, 0.54, 21);
  }
  /** pop of frost where Kuzin lands / departs */
  frostPuff(at: THREE.Vector3) {
    this.burst(at.clone().setY(0.3), 90, { speed: [3, 9], up: 1.0, size: [0.08, 0.26], life: 1.0, ring: 0.8 });
    this.s.vfx.shock(at.clone().setY(0.1), 4.5, 0xbfefff, 0.4, { ground: true });
    this.snow(at.clone().setY(0.5), 120, 3, 1.8);
  }
}
