import * as THREE from 'three';
import type { ArtScene } from './director';

/**
 * DIVINE FX — VFX kit for the Trimurti combo ultimates (Brahma · Vishnu · Shiva).
 *
 * Everything here is procedural (no textures):
 *  - mandala()      polar-coordinate Mandala shader: rim, lotus-petal rings, serrated rays, Sri-Yantra triangles,
 *                   counter-rotating layers, pixel-snapped to the 3D-pixel-art look, radial "bloom" reveal.
 *  - lotus()        instanced 3D lotus: curved, faceted petals hinged on a hub; opens / closes into a bud or sphere.
 *  - chakras()      one-draw-call swarm of Sudarshana discs (serrated rim, spokes, hub, optional fire rim).
 *  - column()       volumetric fire / light column: 3 nested shells sampling 3D domain-warped fbm in world space.
 *  - sky()/floor()  galaxy skydome / micro-universe bubble and a galaxy-ocean ground disc.
 *  - veda()         helical ribbons of pseudo-Devanagari mantra glyphs (shirorekha + strokes).
 *  - blades()       GPU-driven storm of thousands of petal-blades (4 motion modes, no per-frame CPU cost).
 *  - singularity()  black core with accretion disc and lensing ring.
 *  - thirdEye()     billboard vertical eye that tears open, with radial rays.
 *  - trishula()     faceted trident prop.
 */
const NOISE3 = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
float h31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm3(vec3 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;
const VS_BASIC = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

const col = (c: number) => new THREE.Color(c);
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
type V = THREE.Vector3;
type Add = (obj: THREE.Object3D, life: number, upd: (k: number, dt: number) => void, delay?: number) => void;

/* ------------------------------------------------------------------ mandala shader */
const MANDALA_FS = /* glsl */`
uniform vec3 uC0, uC1, uC2; uniform float uOpen, uFade, uRot, uStyle, uOp, uT, uN0, uN1, uN2, uN3, uTri;
varying vec2 vUv;
const float PI = 3.14159265; const float TAU = 6.2831853;
mat2 R(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float ln(float d, float w){ return 1.0 - smoothstep(w, w+0.011, abs(d)); }
float sdTri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r/k;
  if (p.x + k*p.y > 0.0) p = vec2(p.x - k*p.y, -k*p.x - p.y)/2.0; p.x -= clamp(p.x, -2.0*r, 0.0); return -length(p)*sign(p.y); }
float petals(vec2 p, float r0, float r1, float n, float off){
  float r = length(p); float t = (r-r0)/(r1-r0); if (t < 0.0 || t > 1.0) return 0.0;
  float a = atan(p.y,p.x); float s = fract(a/TAU*n + off) - 0.5;
  float w = 0.47*pow(max(sin(PI*pow(t,0.78)),0.0), 0.8);
  float d = abs(s) - w; float outline = ln(d, 0.02); float fill = step(d, 0.0);
  float mid = step(abs(s), 0.028) * step(0.12, t) * fill;
  float inner = ln(abs(s) - w*0.55, 0.015) * step(0.18, t) * step(t, 0.86);
  return clamp(outline + fill*(0.12 + 0.22*t) + mid*0.7 + inner*0.6, 0.0, 1.0);
}
float teeth(vec2 p, float r0, float r1, float n, float off, float flick){
  float r = length(p); float t = (r-r0)/(r1-r0); if (t < 0.0 || t > 1.0) return 0.0;
  float a = atan(p.y,p.x); float s = fract(a/TAU*n + off) - 0.5;
  float h = (1.0 - t) * flick; float body = step(abs(s)*1.6, h);
  float edge = ln(abs(s)*1.6 - h, 0.045);
  return clamp(body*0.5 + edge, 0.0, 1.0);
}
float dots(vec2 p, float rr, float n, float size){
  float r = length(p); float a = atan(p.y,p.x); float s = fract(a/TAU*n) - 0.5;
  vec2 q = vec2(r - rr, s*TAU*rr/n); return step(length(q), size);
}
void main(){
  vec2 p = (floor(vUv*128.0)+0.5)/128.0*2.0 - 1.0; float r = length(p);
  if (r > 1.0) discard;
  float front = uOpen*1.1;
  float reveal = 1.0 - smoothstep(front-0.07, front, r);
  float lead = smoothstep(front-0.2, front-0.04, r) * reveal;
  if (reveal < 0.01) discard;
  float rotA = uRot, rotB = -uRot*1.35, rotC = uRot*0.62;
  vec2 pA = R(rotA)*p, pB = R(rotB)*p, pC = R(rotC)*p;
  float flick = uStyle > 2.5 ? 0.65 + 0.7*vn(vec2(atan(p.y,p.x)*6.0 + uT*5.0, r*9.0 - uT*4.0)) : 1.0;
  // A: rim
  float rim = ln(r-0.985,0.013) + ln(r-0.95,0.006) + dots(pC, 0.905, uN0, 0.012);
  // B: ring lines
  float rings = ln(r-0.745,0.006) + ln(r-0.40,0.006) + ln(r-0.125,0.006) + ln(r-0.86, 0.004);
  // C: serrated rays / teeth
  float tee = teeth(pC, 0.745, 0.945, uN1, 0.0, flick);
  // D: big petals ring
  float big = petals(pA, 0.40, 0.745, uN2, 0.0);
  // E: yantra triangles (interlocking up/down)
  float yan = 0.0;
  for (int k = 0; k < 6; k++){ if (float(k) >= uTri) break;
    float rr = 0.36 - float(k)*0.045;
    yan += ln(sdTri(pB, rr), 0.0085) + ln(sdTri(vec2(pB.x, -pB.y), rr*1.02), 0.0085); }
  yan *= step(r, 0.40);
  // F: inner petals, opposite spin
  float inn = petals(R(-rotA*1.8)*p, 0.125, 0.40, uN3, 0.0);
  // G: bindu + star rays
  float a = atan(p.y,p.x);
  float core = smoothstep(0.11, 0.0, r);
  float rays = pow(abs(cos((a+rotC)*4.0)), 22.0) * smoothstep(0.34, 0.0, r);
  vec3 c = uC2*(rim*1.5 + rings*0.9 + yan*1.3) + uC1*(tee*1.4 + inn*1.5) + uC0*(big*1.5);
  c += mix(uC1, vec3(1.0), 0.65)*(core*2.0 + rays*1.2);
  c += uC2*lead*1.6;
  float vig = 0.55 + 0.45*smoothstep(1.0, 0.7, r);
  c = floor(c*5.0)/5.0 * vig;
  gl_FragColor = vec4(c*uFade*uOp, 1.0);
}`;

/* ------------------------------------------------------------------ petals (3D lotus) */
function petalGeometry(): THREE.BufferGeometry {
  const SL = 8, SW = 4, curl = 1.0, W = 0.3;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let x = 0, y = 0, z = 0; const prof: [number, number][] = [];
  for (let i = 0; i <= SL; i++) { const t = i / SL; prof.push([y, z]); const th = curl * t * t; const dl = 1 / SL; y += Math.sin(th) * dl; z += Math.cos(th) * dl; }
  for (let i = 0; i <= SL; i++) {
    const t = i / SL; const w = W * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(t, 0.72)), 0), 0.85) + 0.012;
    for (let j = 0; j <= SW; j++) {
      const s = j / SW * 2 - 1; x = s * w;
      pos.push(x, prof[i][0] + s * s * w * 0.55, prof[i][1]); uv.push(j / SW, t);
    }
  }
  for (let i = 0; i < SL; i++) for (let j = 0; j < SW; j++) { const a = i * (SW + 1) + j, b = a + SW + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g = g.toNonIndexed(); g.computeVertexNormals(); return g; // faceted shading
}
const PETAL_VS = `attribute float aLayer; attribute float aShade; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vL; varying float vS;
void main(){ vUv=uv; vL=aLayer; vS=aShade; mat4 m = modelMatrix*instanceMatrix; vec4 w = m*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const PETAL_FS = /* glsl */`
uniform vec3 uBase, uMid, uTip; uniform float uFade, uGlow, uT; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vL; varying float vS;
void main(){
  vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  float lam = clamp(dot(n, normalize(vec3(0.3,0.9,0.2)))*0.5+0.5, 0.0, 1.0); lam = floor(lam*4.0)/3.0;
  vec2 q = floor(vUv*vec2(10.0,22.0))/vec2(10.0,22.0); float t = vUv.y;
  vec3 c = t < 0.45 ? mix(uBase, uMid, t/0.45) : mix(uMid, uTip, (t-0.45)/0.55);
  float vein = step(0.5, abs(sin((q.x-0.5)*30.0)));
  c *= 0.74 + 0.26*vein + vS*0.12;
  float rim = pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.0);
  c = c*(0.32 + 0.9*lam) + uTip*rim*0.9 + uMid*uGlow*(0.55 + 0.9*(1.0-t)) + uTip*uGlow*smoothstep(0.7,1.0,t)*0.8;
  float d = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453);
  if (d > uFade) discard;
  gl_FragColor = vec4(c, 1.0);
}`;

/* ------------------------------------------------------------------ chakra swarm */
const CHAKRA_VS = `attribute float aFire; attribute float aPh; varying vec2 vUv; varying float vFire; varying float vPh;
void main(){ vUv=uv; vFire=aFire; vPh=aPh; vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); gl_Position=projectionMatrix*viewMatrix*w; }`;
const CHAKRA_FS = /* glsl */`
uniform vec3 uC0, uC1, uC2, uF0, uF1; uniform float uT, uFade, uTeeth; varying vec2 vUv; varying float vFire; varying float vPh;
const float TAU = 6.2831853;
void main(){
  vec2 p = (floor(vUv*96.0)+0.5)/96.0*2.0 - 1.0; float r = length(p); float a = atan(p.y,p.x) + uT*(2.0+vPh*3.0)*(mod(vPh*7.0,2.0)<1.0?1.0:-1.0);
  float s = fract(a/TAU*uTeeth) - 0.5;
  float edge = 0.80 + 0.13*(1.0 - abs(s)*2.0);
  float body = step(r, edge);
  float flame = 0.0;
  if (vFire > 0.01) { float fn = fbm(vec2(a*2.2 + uT*3.0 + vPh*9.0, r*6.0 - uT*5.0)); flame = vFire * step(r, 1.0) * step(edge, r) * step(0.52, fn + (1.0-r)*1.1 - 0.15); }
  float ringBand = step(0.62, r) * step(r, edge);
  float inner = step(0.34, r) * step(r, 0.62);
  float spokes = step(0.9, abs(cos(a*6.0))) * inner;
  float hub = step(r, 0.17);
  float hubRing = step(0.22, r)*step(r, 0.28)*body;
  float v = ringBand + spokes + hub + hubRing*0.8;
  if (v + flame < 0.5) discard;
  vec3 c = ringBand > 0.5 ? mix(uC1, uC0, smoothstep(0.62, edge, r)) : uC0;
  c = spokes > 0.5 ? uC1 : c; c = hub > 0.5 ? mix(uC2, vec3(1.0), 0.7) : c;
  c = mix(c, mix(uF0, uF1, smoothstep(0.62, edge, r)), vFire*0.7*step(0.0001, vFire));
  c *= 1.0 + 0.9*step(edge-0.05, r)*body; // bright cutting edge
  if (flame > 0.5) c = mix(uF0, uF1, smoothstep(0.8, 1.0, r) );
  c = floor(c*4.0)/4.0;
  gl_FragColor = vec4(c*(1.0+0.5*vFire)*uFade, 1.0);
}`;

/* ------------------------------------------------------------------ fire / light column */
const COLUMN_FS = /* glsl */`
uniform vec3 uHot, uCool; uniform float uA, uT, uStyle, uSeed, uDens; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float f = abs(dot(vN, vV)); float h = vUv.y;
  vec3 q = vec3(vW.x*0.8, vW.y*0.42 - (uStyle > 0.5 ? 0.0 : uT*3.6), vW.z*0.8) + uSeed*9.0;
  float d = fbm3(q + fbm3(q*1.7 + uT*0.35)*1.15);
  float env = smoothstep(0.0, 0.07, uA) * (1.0 - smoothstep(0.72, 1.0, uA));
  if (uStyle > 0.5) {
    float st = 0.55 + 0.45*sin(vUv.x*80.0 + uSeed*20.0 + uT*1.5) * sin(vUv.x*23.0 - uT*0.8);
    float a = pow(f, 1.5) * (0.4 + 0.6*st) * (1.0 - h*0.55);
    float b = floor(a*4.0)/3.0;
    gl_FragColor = vec4(mix(uCool, uHot, b)*(0.4 + 2.4*b)*env*uDens, 1.0); return;
  }
  float dens = d * (0.32 + 1.0*f*f) * (1.0 - pow(h, 3.0)*0.55);
  if (dens < 0.3) discard;
  float heat = floor(clamp(dens*1.9 + (1.0-h)*0.22, 0.0, 1.0)*5.0)/4.0;
  vec3 c = heat < 0.3 ? uCool*0.35 : heat < 0.55 ? uCool : heat < 0.8 ? mix(uCool, uHot, 0.6) : uHot*1.7;
  gl_FragColor = vec4(c*(0.7 + 1.5*heat)*env*uDens, 1.0);
}`;

/* ------------------------------------------------------------------ galaxy sky / floor */
const SKY_FS = /* glsl */`
uniform vec3 uC0, uC1, uC2, uCen; uniform float uOp, uT, uSeed, uRim; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 d = normalize(vW - uCen); d = normalize(floor(d*140.0)/140.0);
  float n1 = fbm3(d*2.3 + vec3(0.0, uT*0.015, 0.0) + uSeed); float n2 = fbm3(d*5.2 - uSeed + uT*0.02);
  float band = exp(-pow(d.y*2.4 + 0.3*sin(d.x*3.0 + uSeed), 2.0));
  vec3 c = mix(uC2*0.14, uC0*0.9, smoothstep(0.30, 0.9, n1));
  c += uC1 * smoothstep(0.45, 1.0, n2) * (0.25 + band*1.3);
  float h = h31(floor(d*75.0)); float tw = 0.6 + 0.4*sin(uT*3.0 + h*40.0);
  c += vec3(1.0)*step(0.986, h)*tw*2.4 + uC1*step(0.9965, h31(floor(d*31.0)+3.0))*3.5;
  float fr = pow(1.0 - abs(dot(vN, vV)), 2.0);
  float a = uOp * mix(1.0, 0.18 + 0.82*fr, uRim);
  c += uC1 * fr * uRim * 1.4;
  gl_FragColor = vec4(c, a);
}`;
const FLOOR_FS = /* glsl */`
uniform vec3 uC0, uC1, uC2; uniform float uOp, uT, uSeed, uSwirl; varying vec2 vUv;
void main(){
  vec2 p = (floor(vUv*160.0)+0.5)/160.0*2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float a = atan(p.y,p.x); float sp = a + r*6.0*uSwirl - uT*0.22;
  float arms = pow(0.5 + 0.5*cos(sp*2.0), 3.0);
  float n = fbm(p*4.5 + uT*0.04 + uSeed);
  vec3 c = mix(uC2*0.2, uC0*0.85, n);
  c += uC1 * arms * (1.0 - r*0.8) * (0.4 + n) * 1.3;
  c += uC1 * step(0.965, sin(r*70.0 - uT*3.2 + n*3.0)) * 0.3 * (1.0 - r);
  float h = h21(floor(p*110.0) + uSeed); c += vec3(1.0)*step(0.987, h)*(0.5 + 0.5*sin(uT*4.0 + h*30.0))*2.2;
  c += mix(uC1, vec3(1.0), 0.5) * smoothstep(0.14, 0.0, r) * 1.2;
  gl_FragColor = vec4(c, uOp * (1.0 - smoothstep(0.78, 1.0, r)));
}`;

/* ------------------------------------------------------------------ veda ribbons */
const VEDA_FS = /* glsl */`
uniform vec3 uC; uniform float uT, uP, uFade, uSeed, uCells; varying vec2 vUv;
void main(){
  float u = vUv.x, ly = floor(vUv.y*9.0)/9.0 + 0.055;
  float cell = floor(u*uCells); float lx = floor(fract(u*uCells)*6.0)/6.0 + 0.08;
  float h = h21(vec2(cell, uSeed));
  float g = step(0.84, ly)*step(ly, 0.93);
  g += step(abs(lx-0.5), 0.08)*step(ly,0.84)*step(0.1,ly)*step(0.3,h);
  g += step(abs(lx-0.22), 0.07)*step(0.3,ly)*step(ly,0.8)*step(0.5, fract(h*7.0));
  g += step(abs(lx-0.78), 0.07)*step(0.08,ly)*step(ly,0.6)*step(0.4, fract(h*13.0));
  g += step(abs(ly-0.45), 0.06)*step(abs(lx-0.5), 0.32)*step(0.55, fract(h*3.7));
  g = clamp(g, 0.0, 1.0) * step(fract(u*uCells), 0.88);
  float edge = step(0.06, vUv.y)*step(vUv.y, 0.94);
  float grow = step(u, uP) ; float tail = smoothstep(uP-0.35, uP, u);
  float bg = 0.12*edge;
  vec3 c = uC*(g*2.3*(0.5+0.5*tail) + bg) * grow;
  c += uC*step(abs(vUv.y-0.5), 0.5)*(1.0-edge)*0.9*grow;
  float endFade = smoothstep(0.0,0.04,u)*(1.0-smoothstep(0.96,1.0,u));
  gl_FragColor = vec4(c*uFade*endFade, 1.0);
}`;

/* ------------------------------------------------------------------ blade storm (GPU) */
const BLADE_VS = /* glsl */`
attribute vec4 aSeed; uniform float uP, uStag, uR, uH, uSpin, uLen, uWid, uMode; varying float vTip; varying float vEnv; varying float vSeed;
const float TAU = 6.2831853;
vec3 posAt(float t){
  float ang = aSeed.x*TAU + t*uSpin*(0.55 + aSeed.w);
  float rad, y;
  if (uMode < 0.5) { rad = uR*(0.10 + 1.15*pow(t,0.6))*(0.3+0.7*aSeed.y); y = uH*(0.04 + t*aSeed.z*1.3); }
  else if (uMode < 1.5) { float c = smoothstep(0.5,1.0,t); rad = uR*mix(1.0, 0.04, c)*(0.35+0.65*aSeed.y); y = uH*aSeed.z*(1.0 - 0.85*c) + 0.3; }
  else if (uMode < 2.5) { float cs = aSeed.z*2.0-1.0; float sn = sqrt(max(0.0,1.0-cs*cs)); rad = uR*pow(t,0.55)*(0.25+0.75*aSeed.y)*sn; y = uH + uR*pow(t,0.55)*(0.25+0.75*aSeed.y)*cs; }
  else { float c = pow(t,1.4); float cs = aSeed.z*2.0-1.0; float sn = sqrt(max(0.0,1.0-cs*cs)); rad = uR*(1.0-c)*(0.3+0.7*aSeed.y)*sn; y = uH + uR*(1.0-c)*(0.3+0.7*aSeed.y)*cs; ang += c*4.0; }
  return vec3(cos(ang)*rad, y, sin(ang)*rad);
}
void main(){
  float t = clamp((uP - aSeed.z*uStag)/max(0.05,1.0-uStag), 0.0, 1.0);
  vec3 c0 = posAt(t); vec3 c1 = posAt(min(1.0, t+0.012)); vec3 tang = c1 - c0; if (dot(tang,tang) < 1e-8) tang = vec3(0.0,1.0,0.0); tang = normalize(tang);
  vec3 wc = (modelMatrix*vec4(c0,1.0)).xyz; vec3 wt = normalize(mat3(modelMatrix)*tang);
  vec3 toCam = normalize(cameraPosition - wc); vec3 side = cross(wt, toCam); side = length(side) < 1e-4 ? vec3(0.0,1.0,0.0) : normalize(side);
  float len = uLen*(0.55 + aSeed.w*0.9); float wid = uWid*(0.7+aSeed.y*0.6);
  float ax = position.x; float taper = 1.0 - abs(ax);
  vec3 w = wc + wt*ax*len + side*position.y*wid*taper;
  vTip = abs(ax); vSeed = aSeed.w;
  vEnv = (uP < aSeed.z*uStag) ? 0.0 : smoothstep(0.0,0.1,t)*(1.0-smoothstep(0.88,1.0,t));
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0);
}`;
const BLADE_FS = /* glsl */`
uniform vec3 uC0, uC1, uC2; uniform float uFade; varying float vTip; varying float vEnv; varying float vSeed;
void main(){ if (vEnv < 0.01) discard; vec3 c = vSeed < 0.33 ? uC0 : vSeed < 0.66 ? uC1 : uC2; c = mix(c, vec3(1.0), (1.0 - vTip)*0.55);
  gl_FragColor = vec4(floor(c*4.0)/4.0*1.05*vEnv*uFade, 1.0); }`;

export interface LotusOpts {
  life: number; open: (t: number) => number; layers?: number[]; spin?: (t: number) => number; lift?: (t: number) => number;
  c?: [number, number, number]; glow?: (t: number) => number; fadeOut?: number; delay?: number; scale?: (t: number) => number; curlIn?: number; hub?: number;
}
export interface MandalaOpts {
  life: number; c: [number, number, number]; style?: 0 | 1 | 2 | 3; vertical?: boolean; face?: V; open?: number; spin?: (t: number) => number;
  rot0?: number; delay?: number; follow?: () => V; fadeOut?: number; opacity?: number; scale?: (t: number) => number; n?: [number, number, number, number, number, number];
}

/** Per-scene facade. */
export class Divine {
  private add: Add;
  constructor(private s: ArtScene) {
    this.add = (o, l, u, d = 0) => s.vfx.attach(o, l, u, d);
  }
  get full() { return this.s.g.post.cinematic; }
  private get time() { return this.s.g.fx.timeU; }

  // ------------------------------------------------------------ mandala
  mandala(at: V, r: number, o: MandalaOpts) {
    const style = o.style ?? 0;
    const N = o.n ?? (style === 0 ? [56, 24, 16, 8, 4, 0] : style === 1 ? [48, 12, 12, 8, 3, 0] : style === 2 ? [72, 36, 12, 6, 2, 0] : [48, 16, 8, 8, 5, 0]);
    const m = new THREE.ShaderMaterial({
      vertexShader: VS_BASIC, fragmentShader: NOISE3 + MANDALA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC0: { value: hdr(o.c[0], 1.1) }, uC1: { value: hdr(o.c[1], 1.1) }, uC2: { value: hdr(o.c[2], 1.2) }, uOpen: { value: 0 }, uFade: { value: 1 }, uRot: { value: o.rot0 ?? 0 }, uStyle: { value: style }, uOp: { value: o.opacity ?? 0.7 }, uT: this.time, uN0: { value: N[0] }, uN1: { value: N[1] }, uN2: { value: N[2] }, uN3: { value: N[3] }, uTri: { value: N[4] } },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.position.copy(at); mesh.frustumCulled = false;
    if (o.vertical && o.face) mesh.lookAt(at.clone().add(o.face)); else if (!o.vertical) mesh.rotation.x = -Math.PI / 2;
    const open = o.open ?? 0.9, fade = o.fadeOut ?? 0.6; let rot = o.rot0 ?? 0;
    this.add(mesh, o.life, (k, dt) => {
      const t = (1 - k) * o.life; if (o.follow) mesh.position.copy(o.follow());
      rot += (o.spin ? o.spin(t) : 0.6) * dt; m.uniforms.uRot.value = rot;
      m.uniforms.uOpen.value = smooth(t, 0, open) ; m.uniforms.uFade.value = 1 - smooth(t, o.life - fade, o.life);
      mesh.scale.setScalar(Math.max(0.01, r * (o.scale ? o.scale(t) : 1)));
    }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------ 3D lotus
  lotus(at: V, r: number, o: LotusOpts) {
    const layers = o.layers ?? [16, 12, 8, 6]; const nL = layers.length; const total = layers.reduce((a, b) => a + b, 0);
    const geo = petalGeometry(); const layer = new Float32Array(total), shade = new Float32Array(total);
    const meta: { L: number; k: number; n: number }[] = []; let q = 0;
    layers.forEach((n, L) => { for (let k = 0; k < n; k++) { layer[q] = L; shade[q] = Math.random(); meta.push({ L, k, n }); q++; } });
    geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(layer, 1)); geo.setAttribute('aShade', new THREE.InstancedBufferAttribute(shade, 1));
    const c = o.c ?? [0xe8a020, 0xff7ab8, 0xfff0f8];
    const m = new THREE.ShaderMaterial({ vertexShader: PETAL_VS, fragmentShader: PETAL_FS, side: THREE.DoubleSide, uniforms: { uBase: { value: col(c[0]) }, uMid: { value: col(c[1]) }, uTip: { value: col(c[2]) }, uFade: { value: 1 }, uGlow: { value: 0 }, uT: this.time } });
    const mesh = new THREE.InstancedMesh(geo, m, total); mesh.frustumCulled = false; mesh.position.copy(at);
    const dummy = new THREE.Object3D(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
    const D = Math.PI / 180; let rot = 0; const curlIn = o.curlIn ?? 0;
    this.add(mesh, o.life, (k, dt) => {
      const t = (1 - k) * o.life, u = o.open(t); rot += (o.spin ? o.spin(t) : 0.15) * dt;
      m.uniforms.uFade.value = 1 - smooth(t, o.life - (o.fadeOut ?? 0.8), o.life); m.uniforms.uGlow.value = o.glow ? o.glow(t) : 0;
      mesh.position.y = at.y + (o.lift ? o.lift(t) : 0); const sc = (o.scale ? o.scale(t) : 1);
      for (let i = 0; i < total; i++) {
        const { L, k: kk, n } = meta[i]; const th = (kk / n) * Math.PI * 2 + (L % 2) * Math.PI / n + rot * (L % 2 ? -0.6 : 1);
        const ul = clamp(u * 1.3 - L * 0.17, -0.5, 1), e = ul <= 0 ? ul * 0.5 : ul * ul * (3 - 2 * ul);
        const closed = (82 + L * 5 + curlIn) * D, open = (6 + (nL > 1 ? L * 34 / (nL - 1) : 0)) * D;
        const tilt = lerp(closed, open, e);
        const len = r * sc * (1 - L * 0.15) * (0.55 + 0.45 * clamp(ul * 1.5 + 0.5, 0, 1)), hub = r * sc * (0.07 + 0.02 * (nL - 1 - L)) * (o.hub ?? 1);
        dummy.position.set(Math.sin(th) * hub, 0, Math.cos(th) * hub);
        qy.setFromAxisAngle(AY, th); qx.setFromAxisAngle(AX, -tilt); dummy.quaternion.copy(qy).multiply(qx);
        dummy.scale.setScalar(Math.max(0.001, len)); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------ Sudarshana swarm
  chakras(n: number, life: number, o: { c?: [number, number, number]; fire?: [number, number]; teeth?: number; fireAmt?: number; fadeOut?: number } , upd: (i: number, t: number, set: (pos: V, normal: V, radius: number, fire?: number) => void) => void, delay = 0) {
    const geo = new THREE.PlaneGeometry(2, 2); const fire = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) ph[i] = Math.random();
    geo.setAttribute('aFire', new THREE.InstancedBufferAttribute(fire, 1)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    const c = o.c ?? [0xffd24a, 0x3aa8ff, 0xffffff], f = o.fire ?? [0xff5a14, 0xffd070];
    const m = new THREE.ShaderMaterial({ vertexShader: CHAKRA_VS, fragmentShader: NOISE3 + CHAKRA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC0: { value: col(c[0]) }, uC1: { value: col(c[1]) }, uC2: { value: col(c[2]) }, uF0: { value: col(f[0]) }, uF1: { value: col(f[1]) }, uT: this.time, uFade: { value: 1 }, uTeeth: { value: o.teeth ?? 24 } } });
    const mesh = new THREE.InstancedMesh(geo, m, n); mesh.frustumCulled = false;
    const dummy = new THREE.Object3D(), Z = new THREE.Vector3(0, 0, 1), qq = new THREE.Quaternion();
    const fa = geo.getAttribute('aFire') as THREE.InstancedBufferAttribute;
    this.add(mesh, life, (k) => {
      const t = (1 - k) * life; m.uniforms.uFade.value = 1 - smooth(t, life - (o.fadeOut ?? 0.5), life);
      for (let i = 0; i < n; i++) {
        let vis = false;
        upd(i, t, (pos, normal, radius, fr = o.fireAmt ?? 0) => {
          dummy.position.copy(pos); qq.setFromUnitVectors(Z, normal.clone().normalize()); dummy.quaternion.copy(qq);
          dummy.scale.setScalar(Math.max(0.0001, radius)); fire[i] = fr; vis = true;
        });
        if (!vis) dummy.scale.setScalar(0.0001);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      fa.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true;
    }, delay);
    return mesh;
  }

  // ------------------------------------------------------------ volumetric fire / light column
  column(at: V, r: number, h: number, life: number, o: { hot?: number; cool?: number; style?: 'fire' | 'light'; delay?: number; taper?: number; width?: (a: number) => number; dir?: V; dens?: number; grow?: number } = {}) {
    const grp = new THREE.Group(); grp.position.copy(at); grp.frustumCulled = false;
    const geo = new THREE.CylinderGeometry(o.taper ?? 0.55, 1, 1, 28, 6, true); geo.translate(0, 0.5, 0);
    const mats: THREE.ShaderMaterial[] = [];
    const scales = [1, 0.62, 0.34];
    scales.forEach((sc, i) => {
      const m = new THREE.ShaderMaterial({ vertexShader: VS_BASIC, fragmentShader: NOISE3 + COLUMN_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uHot: { value: hdr(o.hot ?? 0xfff0c0, 1.6) }, uCool: { value: hdr(o.cool ?? 0xff4a10, 1.3) }, uA: { value: 0 }, uT: this.time, uStyle: { value: o.style === 'light' ? 1 : 0 }, uSeed: { value: Math.random() + i }, uDens: { value: (o.dens ?? 1) * 0.7 * (i === 0 ? 0.8 : 1) } } });
      mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.scale.set(sc, 1, sc); mesh.frustumCulled = false; grp.add(mesh);
    });
    if (o.dir) grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), o.dir.clone().normalize());
    const grow = o.grow ?? 0.25;
    this.add(grp, life, (k) => {
      const a = 1 - k, t = a * life; for (const m of mats) m.uniforms.uA.value = a;
      const w = r * (o.width ? o.width(t) : 1) * (1 + Math.sin(t * 40) * 0.03);
      grp.scale.set(Math.max(0.01, w), Math.max(0.01, h * Math.min(1, t / grow)), Math.max(0.01, w));
    }, o.delay ?? 0);
    return grp;
  }

  // ------------------------------------------------------------ galaxy sky / bubble / floor
  sky(at: V, r: number, c: [number, number, number], life: number, o: { op?: number; bubble?: boolean; scale?: (t: number) => number; fadeIn?: number; fadeOut?: number; delay?: number; seed?: number } = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: VS_BASIC, fragmentShader: NOISE3 + SKY_FS, transparent: true, depthWrite: false, side: o.bubble ? THREE.DoubleSide : THREE.BackSide, fog: false,
      uniforms: { uC0: { value: col(c[0]) }, uC1: { value: col(c[1]) }, uC2: { value: col(c[2]) }, uCen: { value: at.clone() }, uOp: { value: 0 }, uT: this.time, uSeed: { value: o.seed ?? Math.random() * 10 }, uRim: { value: o.bubble ? 1 : 0 } } });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); mesh.position.copy(at); mesh.renderOrder = -2; mesh.frustumCulled = false;
    this.add(mesh, life, (k) => {
      const t = (1 - k) * life; const fi = o.fadeIn ?? 0.8, fo = o.fadeOut ?? 0.9;
      m.uniforms.uOp.value = (o.op ?? 0.9) * smooth(t, 0, fi) * (1 - smooth(t, life - fo, life));
      mesh.scale.setScalar(Math.max(0.01, r * (o.scale ? o.scale(t) : 1)));
    }, o.delay ?? 0);
    return mesh;
  }
  floor(at: V, r: number, c: [number, number, number], life: number, o: { op?: number; swirl?: number; y?: number; fadeIn?: number; fadeOut?: number; delay?: number } = {}) {
    const m = new THREE.ShaderMaterial({ vertexShader: VS_BASIC, fragmentShader: NOISE3 + FLOOR_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uC0: { value: col(c[0]) }, uC1: { value: col(c[1]) }, uC2: { value: col(c[2]) }, uOp: { value: 0 }, uT: this.time, uSeed: { value: Math.random() * 10 }, uSwirl: { value: o.swirl ?? 1 } } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, o.y ?? 0.07, at.z); mesh.renderOrder = -1; mesh.frustumCulled = false;
    this.add(mesh, life, (k) => {
      const t = (1 - k) * life; m.uniforms.uOp.value = (o.op ?? 0.92) * smooth(t, 0, o.fadeIn ?? 0.9) * (1 - smooth(t, life - (o.fadeOut ?? 0.9), life));
      mesh.scale.setScalar(r * (0.2 + 0.8 * smooth(t, 0, (o.fadeIn ?? 0.9) * 1.6)));
    }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------ Veda mantra helix
  veda(center: () => V, o: { life: number; strands?: number; radius: (t: number) => number; height: (t: number) => number; turns?: number; color?: number; spin?: (t: number) => number; draw?: number; delay?: number; bandW?: number; y0?: (t: number) => number }) {
    const strands = o.strands ?? 3, turns = o.turns ?? 2.2, seg = 96; const grp = new THREE.Group(); grp.frustumCulled = false;
    const mats: THREE.ShaderMaterial[] = [];
    for (let sI = 0; sI < strands; sI++) {
      const pos: number[] = [], uv: number[] = [], idx: number[] = []; const ph = sI / strands * Math.PI * 2;
      for (let i = 0; i <= seg; i++) { const u = i / seg, a = ph + u * turns * Math.PI * 2; for (const sd of [-1, 1]) { pos.push(Math.cos(a), u + sd * 0.0, Math.sin(a)); uv.push(u, sd < 0 ? 0 : 1); } }
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      // vertical band thickness stored as an attribute so scaling in Y does not distort it
      const bw = new Float32Array((seg + 1) * 2); for (let i = 0; i <= seg; i++) { bw[i * 2] = -1; bw[i * 2 + 1] = 1; } g.setAttribute('aSide', new THREE.BufferAttribute(bw, 1));
      const m = new THREE.ShaderMaterial({ vertexShader: `attribute float aSide; uniform float uBand; uniform vec2 uHR; varying vec2 vUv;
          void main(){ vUv=uv; vec3 p = vec3(position.x*uHR.x, position.y*uHR.y + aSide*uBand, position.z*uHR.x); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0); }`,
        fragmentShader: NOISE3 + VEDA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uC: { value: hdr(o.color ?? 0xffc84a, 1.4) }, uT: this.time, uP: { value: 0 }, uFade: { value: 1 }, uSeed: { value: Math.random() * 20 }, uCells: { value: 46 }, uBand: { value: o.bandW ?? 0.42 }, uHR: { value: new THREE.Vector2(1, 1) } } });
      mats.push(m); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; grp.add(mesh);
    }
    let rot = 0;
    this.add(grp, o.life, (k, dt) => {
      const t = (1 - k) * o.life; grp.position.copy(center()); rot += (o.spin ? o.spin(t) : 1.2) * dt; grp.rotation.y = rot;
      if (o.y0) grp.position.y += o.y0(t);
      const R = o.radius(t), H = o.height(t);
      for (const m of mats) { m.uniforms.uHR.value.set(R, H); m.uniforms.uP.value = clamp(t / (o.draw ?? 0.8), 0, 1.02); m.uniforms.uFade.value = 1 - smooth(t, o.life - 0.5, o.life); }
    }, o.delay ?? 0);
    return grp;
  }

  // ------------------------------------------------------------ blade storm
  blades(at: V, n: number, life: number, o: { mode: 0 | 1 | 2 | 3; r: number; h?: number; spin?: number; len?: number; wid?: number; stag?: number; c?: [number, number, number]; delay?: number; start?: number }) {
    const cnt = Math.min(n, this.full ? 1600 : 700);
    const base = new THREE.PlaneGeometry(2, 2); const geo = new THREE.InstancedBufferGeometry(); geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
    const seed = new Float32Array(cnt * 4); for (let i = 0; i < cnt * 4; i++) seed[i] = Math.random();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = cnt;
    const c = o.c ?? [0xffd24a, 0xff7ab8, 0xffffff];
    const m = new THREE.ShaderMaterial({ vertexShader: BLADE_VS, fragmentShader: BLADE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uP: { value: 0 }, uStag: { value: o.stag ?? 0.35 }, uR: { value: o.r }, uH: { value: o.h ?? 6 }, uSpin: { value: o.spin ?? 9 }, uLen: { value: o.len ?? 0.9 }, uWid: { value: o.wid ?? 0.16 }, uMode: { value: o.mode }, uC0: { value: col(c[0]) }, uC1: { value: col(c[1]) }, uC2: { value: col(c[2]) }, uFade: { value: 0.7 } } });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at); mesh.frustumCulled = false;
    this.add(mesh, life, (k) => { m.uniforms.uP.value = 1 - k; }, o.delay ?? 0);
    return mesh;
  }

  // ------------------------------------------------------------ singularity
  singularity(at: V | (() => V), life: number, size: (t: number) => number, o: { c?: [number, number, number]; delay?: number } = {}) {
    const get = typeof at === 'function' ? at : () => at; const c = o.c ?? [0xffb040, 0xff3a90, 0x7a3aff];
    const grp = new THREE.Group(); grp.frustumCulled = false;
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); grp.add(core);
    const mk = (inner: number, outer: number, tilt: number, spd: number) => {
      const m = new THREE.ShaderMaterial({ vertexShader: VS_BASIC, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        fragmentShader: NOISE3 + `uniform vec3 uA, uB, uC; uniform float uT, uIn, uSpd; varying vec2 vUv; varying vec3 vW;
          void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); float a = atan(p.y,p.x); if (r>1.0 || r<uIn) discard; float t=(r-uIn)/(1.0-uIn);
            float swirl = fbm(vec2(a*2.0 + t*6.0 - uT*uSpd, t*5.0)); float dop = 0.55+0.45*cos(a-uT*0.4);
            float hot = pow(1.0-t, 1.7); vec3 c = mix(uC, uB, smoothstep(0.0,0.7,hot)); c = mix(c, uA, smoothstep(0.55,1.0,hot));
            c = floor(c*(0.4+swirl*1.2)*dop*5.0)/5.0; c += vec3(1.0)*smoothstep(0.85,1.0,hot)*1.6;
            gl_FragColor = vec4(c*(1.0-smoothstep(0.82,1.0,t)), 1.0); }`,
        uniforms: { uA: { value: hdr(c[0], 1.8) }, uB: { value: hdr(c[1], 1.5) }, uC: { value: hdr(c[2], 1.2) }, uT: this.time, uIn: { value: inner }, uSpd: { value: spd } } });
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2 * outer, 2 * outer), m); d.rotation.x = -Math.PI / 2 + tilt; return d;
    };
    grp.add(mk(0.42, 2.6, 0.18, 3.0), mk(0.7, 1.6, Math.PI / 2 - 0.25, -2.0));
    this.add(grp, life, (k) => { const t = (1 - k) * life; grp.position.copy(get()); grp.scale.setScalar(Math.max(0.001, size(t))); grp.rotation.y = t * 0.8; }, o.delay ?? 0);
    return grp;
  }

  // ------------------------------------------------------------ Third Eye (billboard)
  thirdEye(at: V | (() => V), size: number, life: number, o: { open?: (t: number) => number; hot?: number; cool?: number; delay?: number } = {}) {
    const get = typeof at === 'function' ? at : () => at;
    const m = new THREE.ShaderMaterial({ vertexShader: VS_BASIC, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uHot: { value: hdr(o.hot ?? 0xfff0d0, 1.8) }, uCool: { value: hdr(o.cool ?? 0xff2a10, 1.6) }, uOpen: { value: 0 }, uT: this.time, uFade: { value: 1 } },
      fragmentShader: `uniform vec3 uHot,uCool; uniform float uOpen,uT,uFade; varying vec2 vUv;
        void main(){ vec2 p = (floor(vUv*96.0)+0.5)/96.0*2.0-1.0; float y=p.y, r=length(p); float a=atan(p.y,p.x);
          float w = 0.46*pow(max(0.0,1.0-y*y),0.85)*uOpen; float ins = step(abs(p.x), w)*step(abs(y),1.0);
          float lid = step(w, abs(p.x))*step(abs(p.x), w+0.07+0.04*(1.0-uOpen))*step(abs(y),1.0)*step(0.01,uOpen);
          float iris = step(r, 0.30*uOpen)*ins; float pupil = step(abs(p.x),0.045)*step(abs(y),0.26*uOpen)*ins;
          float rays = pow(abs(cos(a*9.0 + uT*1.2)), 36.0)*smoothstep(1.0,0.25,r)*uOpen;
          vec3 c = lid*uCool*1.6 + ins*mix(uCool*0.55, uHot, clamp(1.0-r*1.3,0.0,1.0)) + iris*uHot*0.9 + rays*uCool*1.4;
          c *= 1.0 - pupil*0.9; c += uHot*step(r,0.06)*uOpen*2.0; c = floor(c*5.0)/5.0;
          gl_FragColor = vec4(c*uFade, 1.0); }` });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false; mesh.renderOrder = 10;
    const cam = this.s.g.camera;
    this.add(mesh, life, (k) => {
      const t = (1 - k) * life; mesh.position.copy(get()); mesh.quaternion.copy(cam.quaternion);
      m.uniforms.uOpen.value = o.open ? o.open(t) : smooth(t, 0, 0.6); m.uniforms.uFade.value = 1 - smooth(t, life - 0.35, life);
      mesh.scale.set(size * 0.7, size, 1);
    }, o.delay ?? 0);
    return mesh;
  }
}

export function divine(s: ArtScene): Divine {
  const v = s.vars as Record<string, unknown>;
  return (v.__divine as Divine) ?? (v.__divine = new Divine(s));
}

/** faceted trishula prop (points along +Z) */
export function buildTrishula(m: THREE.Material, glow: THREE.Material, len = 4.2): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len, 6), m); shaft.rotation.x = Math.PI / 2; g.add(shaft);
  const head = len / 2;
  const mid = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.15, 4), glow); mid.rotation.x = Math.PI / 2; mid.position.z = head + 0.55; g.add(mid);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 4, 12, Math.PI), m); arch.rotation.x = -Math.PI / 2; arch.position.set(0, 0, head - 0.05); g.add(arch);
  for (const sx of [-1, 1]) { const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.85, 4), glow); tip.rotation.x = Math.PI / 2; tip.position.set(sx * 0.46, 0, head + 0.45); g.add(tip); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 4, 8), glow); ring.position.z = head - 0.25; g.add(ring);
  const damaru = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glow); damaru.position.z = head - 0.6; damaru.scale.set(1, 1, 1.6); g.add(damaru);
  return g;
}
