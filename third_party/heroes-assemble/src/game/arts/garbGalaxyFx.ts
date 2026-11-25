import * as THREE from 'three';

/**
 * GARB · R — GALAXY IMPACT. Render-only toolkit.
 *
 * Everything here is cosmetic and driven from the confirmed scene clock (`update(T)`),
 * never from gameplay callbacks, so hit timing / damage / KO stay in the Art script.
 *  - cosmic dome      : procedural spiral-galaxy shader that gets twisted into the fist, then cracks / shatters
 *  - mirror floor     : black glass that reflects the galaxy + red/black gravity array
 *  - floor shards     : voronoi-cut 3D prisms, one draw call, ballistic motion evaluated in the vertex shader
 *  - reality glass    : 3D glass shards floating around Garb, blasted away at impact
 *  - lava crater      : lathe bowl with pixelated voronoi lava
 *  - rocks            : instanced meteors, CPU physics (anti-gravity lift → blast → bounce → rest)
 *  - stardust / star  : spiral inflow into the fist, blood-red singularity made of lava core + cube swarm
 *  - shock column     : black sheath + gold core, 3D torus rings, hemispheric shell, ring decal
 */
export const GX = { ink: 0x050008, silver: 0xdfe6ff, blood: 0xc4101c, hot: 0xff3a1c, gold: 0xffc94a, ember: 0xff7a2a };
export const TL = { jump: 0.9, apex: 2.0, pull: 2.1, suck0: 2.3, suck1: 3.8, release: 4.0, hit: 4.35, heal0: 7.25, end: 8.0 };
/** bullet-time curve (scene-clock multiplier). Real seconds ≈ 11. */
export function garbRate(t: number) {
  const sm = THREE.MathUtils.smoothstep;
  let r = 1;
  r = THREE.MathUtils.lerp(r, 0.36, sm(t, 1.95, 2.25));
  r = THREE.MathUtils.lerp(r, 1, sm(t, 3.72, 3.98));
  r = THREE.MathUtils.lerp(r, 0.5, sm(t, 4.3, 4.38) * (1 - sm(t, 4.75, 5.4)));
  return r;
}

const ROCK_N = 190, DUST_N = 1100, CUBE_N = 150, SHARD_N = 46;
const RH = 13.5, DEPTH = 3.3, G = 21;
const rnd = (a: number, b: number, r: () => number) => a + (b - a) * r();
function prng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------------------------------ GLSL
const COMMON = /* glsl */`
uniform float uTime, uSuck, uRed, uCrack, uShatter, uHeal, uArr, uSeam, uHot, uLava;
uniform vec3 uFist; uniform vec2 uO;
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
void healCut(){ if(uHeal>0.001 && h21(floor(gl_FragCoord.xy/4.0)) < uHeal) discard; }
vec3 rotAxis(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
vec3 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float f1=8., f2=8., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=vec2(h21(i+g),h21(i+g+13.7)); vec2 r=g+o-f; float d=dot(r,r);
    if(d<f1){ f2=f1; f1=d; id=h21(i+g+3.1);} else if(d<f2){ f2=d; } }
  return vec3(sqrt(f1),sqrt(f2),id); }
vec3 galaxy(vec3 d){
  float ang = acos(clamp(dot(d,uFist),-1.,1.));
  float fall = exp(-ang*ang*0.9);
  d = rotAxis(d, uFist, uSuck*5.2*fall);
  d = normalize(d + (d-uFist)*uSuck*1.25*fall);
  vec3 gc = normalize(vec3(0.25,0.8,-0.35));
  vec3 e1 = normalize(cross(gc, vec3(0.,0.,1.))); vec3 e2 = cross(gc,e1);
  float rho = acos(clamp(dot(d,gc),-1.,1.));
  float a = atan(dot(d,e2),dot(d,e1));
  float arm = 0.5+0.5*cos(2.*(a - 2.6*log(rho+0.08)) + uTime*0.12);
  float disk = exp(-rho*1.05);
  float n = fbm(vec2(a*1.7+uTime*0.01, rho*5.0) + fbm(d.xy*6.));
  float dust = smoothstep(0.35,0.75,fbm(d.xz*9.+3.));
  float band = exp(-pow(dot(d,normalize(vec3(.3,.9,.2)))*3.2,2.));
  vec3 col = vec3(0.004,0.0,0.012);
  col += vec3(.20,.22,.36)*band*(0.35+0.9*n)*(1.-0.6*dust);
  col += mix(vec3(.55,.20,.34), vec3(.82,.88,1.), arm)*disk*pow(arm,2.)*(0.4+n)*1.5;
  col += vec3(1.,.93,.85)*exp(-rho*7.0)*1.4;
  col = pow(max(col,vec3(0.)), vec3(1.5))*1.1;
  col = mix(col, col*vec3(1.7,.32,.28)+vec3(.04,0.,0.), uRed);
  vec2 uv = vec2(atan(d.z,d.x), asin(clamp(d.y,-1.,1.)))*210.;
  vec2 cell = floor(uv); float hs = h21(cell);
  float star = step(0.9935,hs)*(0.55+0.45*sin(uTime*(2.+hs*9.)+hs*60.));
  col += mix(vec3(.9,.95,1.), vec3(1.,.6,.5), h21(cell+7.))*star*1.3;
  col *= 1.-uSuck*0.35*(1.-fall);
  col += vec3(1.,.12,.04)*fall*fall*uSuck*0.9;
  return floor(col*30.+.5)/30.;
}
vec3 floorLook(vec3 wp, vec3 camPos){
  vec3 V = normalize(camPos - wp);
  float fr = pow(1.-clamp(V.y,0.,1.), 3.);
  vec3 R = reflect(-V, vec3(0.,1.,0.));
  vec3 col = vec3(0.006,0.004,0.012) + galaxy(normalize(R))*(0.12+0.5*fr);
  vec2 q = floor((wp.xz-uO)*5.)/5.; float r = length(q); float a = atan(q.y,q.x);
  float rev = smoothstep(uArr*36., uArr*36.-7., r);
  float rings = 0.;
  for(int i=0;i<6;i++){ float rr = 3.5+float(i)*3.4; rings += smoothstep(.17,.0,abs(r-rr - sin(uTime*.7+float(i))*.25)); }
  float spokes = step(.93, fract(a*12./6.2831853 + uTime*.04 - r*.015)) * step(3.,r) * step(r,24.);
  float wedge = step(0.5, fract(a*8./6.2831853 + r*.08 - uTime*.06));
  float pulse = .55+.45*sin(uTime*3.2 - r*.5);
  col += vec3(.95,.07,.04)*(rings*.9 + spokes*.7)*rev*(1.+uHot);
  col += vec3(.35,.01,.02)*wedge*rev*(.35+.4*pulse)*(1.-smoothstep(18.,27.,r));
  return col;
}
`;

const DOME_VS = /* glsl */`varying vec3 vP; void main(){ vP=position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const DOME_FS = /* glsl */`${COMMON} varying vec3 vP;
void main(){
  healCut();
  vec3 d = normalize(vP);
  vec3 col = galaxy(d);
  float th = acos(clamp(d.y,-1.,1.));
  vec3 v = vor(vec2(atan(d.z,d.x)*5.5, th*9.));
  float line = 1.-smoothstep(0.02,0.10,v.y-v.x);
  float reveal = step(th, uCrack*3.4);
  float broken = step(v.z, uShatter*1.15 - th*0.28);
  if (uShatter>0.001 && broken>.5 && reveal>.5) {
    float g = fbm(d.xz*14.+uTime*.3);
    gl_FragColor = vec4(vec3(.16,.012,.02)*(.6+g)+vec3(.5,.06,.02)*smoothstep(.7,.95,g),1.); return; }
  col += mix(vec3(1.,.15,.05),vec3(1.,.8,.35),h21(vec2(v.z,3.)))*line*reveal*(1.+uShatter*1.5);
  gl_FragColor = vec4(col,1.);
}`;

const FLOOR_VS = /* glsl */`varying vec3 vWP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vWP=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FLOOR_FS = /* glsl */`${COMMON} varying vec3 vWP;
void main(){ healCut();
  float hole = step(${RH.toFixed(2)}, length(vWP.xz-uO));
  if (hole<.5) discard;
  vec3 c = floorLook(vWP, cameraPosition);
  float edge = 1.-smoothstep(52.,86.,length(vWP.xz-uO));
  gl_FragColor = vec4(c, edge); }`;

const CHUNK_VS = /* glsl */`
attribute vec3 aC; attribute vec4 aV; attribute vec4 aS; attribute vec4 aO; attribute vec3 aA; attribute float aE; attribute float aSide;
uniform float uT, uHit, uMode, uDepth; uniform vec3 uOrg;
varying vec3 vWP, vN; varying float vE, vSide, vHeat, vSeed;
vec3 rot(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
void main(){
  vec3 p = position, n = normal;
  if (aO.w != 0.) { p = rot(p, aO.xyz, aO.w); n = rot(n, aO.xyz, aO.w); }
  vec3 c = aC; float ang = 0.; float scale = 1.; float heat = 0.;
  if (uMode < .5) {
    float delay = length(aC.xz - uOrg.xz) * 0.011;
    float th = max(0., uT - uHit - delay);
    if (aS.w < .5 && th > 0.) {
      float k = 1.15; vec2 dir = aC.xz - uOrg.xz; float r = length(dir)+.001; dir /= r;
      float hx = (1.-exp(-k*th))/k;
      c.xz += dir*aV.x*hx + aV.zw*hx;
      float y = aV.y*th - 0.5*${G.toFixed(1)}*th*th;
      float r2 = length(c.xz-uOrg.xz);
      float rest = -uDepth*pow(max(0.,1.-r2*r2/(${(RH * RH).toFixed(1)})),1.2) + aS.z*0.5;
      c.y = max(y + aC.y, rest);
      ang = aS.y*(1.-exp(-1.4*th))/1.4;
      heat = .25 + .75*exp(-th*.45);
    } else if (aS.w > .5) { heat = .12; if (uT>uHit) { float q = uT-uHit; c.y -= .05*sin(q*40.)*exp(-q*3.); } }
    float pre = smoothstep(uHit-.9, uHit, uT) * (1.-step(uHit, uT));
    c.y += pre*.06*sin(uT*50.+aS.x*30.)*step(aS.w,.5);
  } else {
    float ap = smoothstep(aS.z, aS.z+.4, uT);
    scale = ap;
    c += .3*vec3(sin(uT*.7+aS.x*40.), cos(uT*.9+aS.x*31.), sin(uT*.5+aS.x*17.));
    ang = aS.y*uT*.35;
    float th = max(0., uT-uHit);
    if (uT > uHit) { vec3 dir = normalize(aC - uOrg + vec3(0.,2.,0.)); c += dir*aV.x*(1.-exp(-1.6*th))/1.6; c.y -= .5*5.*th*th; ang += aS.y*th*2.; scale *= 1.-smoothstep(1.0,2.3,th); heat = 1.; }
  }
  p = rot(p*scale, aA, ang); n = rot(n, aA, ang);
  vec4 w = vec4(c + p, 1.);
  vWP = w.xyz; vN = n; vE = aE; vSide = aSide; vHeat = heat; vSeed = aS.x;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FLOOR_CHUNK_FS = /* glsl */`${COMMON} varying vec3 vWP, vN; varying float vE, vSide, vHeat, vSeed;
void main(){
  healCut();
  vec3 col;
  if (vSide < .5) {
    col = floorLook(vWP, cameraPosition);
    float edge = smoothstep(.78,1.,vE);
    col += mix(vec3(.9,.12,.03), vec3(1.,.75,.2), vHeat) * edge * (uSeam*.6 + vHeat*1.3);
    col += vec3(.5,.05,.02)*vHeat*.22;
  } else {
    float g = smoothstep(0.,1.,vE) * step(vSide,1.5);
    vec3 n = normalize(vN); float l = clamp(dot(n, normalize(vec3(.4,.8,.3)))*.5+.5,0.,1.); l = floor(l*3.+.5)/3.;
    col = vec3(.035,.02,.035)*(.4+l) + vec3(1.,.22,.04)*(g*(.2+.95*vHeat) + uSeam*.14*g) + vec3(.9,.1,.02)*vHeat*.2*step(1.5,vSide);
  }
  gl_FragColor = vec4(floor(col*16.+.5)/16.,1.);
}`;
const GLASS_FS = /* glsl */`${COMMON} varying vec3 vWP, vN; varying float vE, vSide, vHeat, vSeed;
void main(){
  healCut();
  vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vWP);
  float fres = pow(1.-abs(dot(n,V)),2.);
  vec3 refl = galaxy(reflect(-V,n));
  float edge = vSide<.5 ? smoothstep(.76,1.,vE) : 1.;
  float vein = smoothstep(.55,.8,fbm(vWP.xy*.8+vWP.z*.5+uTime*.1));
  vec3 col = vec3(.02,0.,.025) + refl*.35 + vec3(.8,.05,.06)*(vein*.25 + fres*.35);
  col += mix(vec3(1.,.15,.05),vec3(1.,.85,.4),edge*.5)*edge*(1.1+.8*sin(uTime*6.+vSeed*30.)+vHeat*1.2);
  float a = vSide<.5 ? (.55 + .35*fres + edge*.4) : 1.;
  gl_FragColor = vec4(floor(col*14.+.5)/14., min(1.,a));
}`;

const LAVA_VS = FLOOR_VS;
const LAVA_FS = /* glsl */`${COMMON} varying vec3 vWP;
void main(){
  healCut();
  vec2 p = floor(vWP.xz*7.)/7.;
  vec3 v1 = vor(p*.55 + vec2(uTime*.02)); vec3 v2 = vor(p*1.4 - vec2(uTime*.05, 0.));
  float crack = max(1.-smoothstep(0.,.07,v1.y-v1.x), (1.-smoothstep(0.,.06,v2.y-v2.x))*.4);
  float r = length(vWP.xz-uO);
  float core = exp(-r*.16);
  float flick = .75+.25*sin(uTime*3.+v1.z*20.);
  vec3 crust = vec3(.05,.022,.03)*(.6+vn(p*2.));
  vec3 lava = mix(vec3(.55,.03,.01), vec3(1.,.5,.08), crack*flick);
  vec3 col = mix(crust, lava, clamp(crack*uLava + core*uLava*.18,0.,1.));
  col += vec3(1.,.45,.08)*core*core*uLava*.3;
  gl_FragColor = vec4(floor(col*14.+.5)/14.,1.);
}`;

const ROCK_VS = /* glsl */`attribute float aHeat; attribute vec3 aCol; varying vec3 vWP, vCol; varying float vHeat;
void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vWP=w.xyz; vCol=aCol; vHeat=aHeat; gl_Position = projectionMatrix*viewMatrix*w; }`;
const ROCK_FS = /* glsl */`${COMMON} varying vec3 vWP, vCol; varying float vHeat;
void main(){
  healCut();
  vec3 n = normalize(cross(dFdx(vWP), dFdy(vWP)));
  float l = clamp(dot(n, normalize(vec3(.35,.85,.4)))*.5+.5,0.,1.); l = floor(l*3.+.5)/3.;
  float rim = pow(1.-abs(dot(n, normalize(cameraPosition-vWP))),2.);
  vec3 col = vCol*(.3+.8*l) + vec3(.55,.05,.1)*rim*.5;
  col = mix(col, vec3(1.,.28,.05), clamp(vHeat,0.,1.)*.75) + vec3(1.,.35,.06)*vHeat*(.5+.5*rim);
  gl_FragColor = vec4(floor(col*14.+.5)/14.,1.);
}`;

const POINT_VS = /* glsl */`attribute float aSize; attribute vec3 aCol; varying vec3 vCol; uniform float uPx;
void main(){ vCol=aCol; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = clamp(aSize*uPx/max(.5,-mv.z), 1.5, 5.0); gl_Position = projectionMatrix*mv; }`;
const POINT_FS = /* glsl */`${COMMON} varying vec3 vCol; void main(){ healCut(); gl_FragColor = vec4(vCol,1.); }`;

const CORE_VS = /* glsl */`varying vec3 vP, vN; void main(){ vP=position; vN=normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const CORE_FS = /* glsl */`${COMMON} varying vec3 vP, vN;
void main(){
  float n = fbm(vP.xy*3.+uTime*1.5)*.6 + fbm(vP.yz*5.-uTime*2.)*.4;
  float fres = pow(1.-abs(normalize(vN).z),2.);
  vec3 col = mix(vec3(.02,0.,.01), vec3(.85,.04,.03), smoothstep(.35,.75,n));
  col += vec3(1.,.55,.15)*smoothstep(.72,.9,n)*1.2;
  col += vec3(1.,.12,.04)*fres*1.6 + vec3(1.,.8,.5)*pow(fres,5.);
  gl_FragColor = vec4(floor(col*5.+.5)/5.,1.);
}`;
const DISK_VS = /* glsl */`varying vec2 vU; void main(){ vU=position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const DISK_FS = /* glsl */`${COMMON} varying vec2 vU; uniform float uK;
void main(){ float r=length(vU), a=atan(vU.y,vU.x);
  float s = sin(a*3.+r*4.5-uTime*7.); float m = step(.2,s)*smoothstep(3.1,1.2,r)*smoothstep(1.1,1.5,r);
  vec3 col = mix(vec3(.9,.05,.03), vec3(1.,.78,.3), step(.75,s)); if (m<.5) discard;
  gl_FragColor = vec4(col*uK,1.); }`;

const COLUMN_VS = /* glsl */`varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const COLUMN_FS = /* glsl */`${COMMON} varying vec2 vUv; varying vec3 vN, vW; uniform float uK, uMode;
void main(){ healCut();
  float f = abs(dot(normalize(vN), normalize(cameraPosition-vW)));
  float st = fbm(vec2(vUv.x*26., vUv.y*5. - uTime*9.)); st = floor(st*5.)/5.;
  float top = 1.-smoothstep(.55,1.,vUv.y);
  if (uMode > .5) {
    vec3 c = mix(vec3(1.,.14,.04), vec3(1.,.74,.3), pow(f,1.8)) * (.6+st);
    gl_FragColor = vec4(c*top*uK, 1.);
  } else {
    float a = (1.-f*.35) * top * uK;
    vec3 c = vec3(.01,0.,.015) + vec3(1.,.18,.04)*step(.68,st)*(1.-f);
    gl_FragColor = vec4(c, clamp(a*.92,0.,1.));
  } }`;
const SHELL_FS = /* glsl */`varying vec2 vUv; varying vec3 vN, vW; uniform float uK;
void main(){ float f = pow(1.-abs(dot(normalize(vN), normalize(cameraPosition-vW))),1.6);
  vec3 c = mix(vec3(1.,.15,.04), vec3(1.,.8,.35), f); gl_FragColor = vec4(c*f*uK, 1.); }`;
const GROUND_VS = /* glsl */`varying vec2 vU; void main(){ vU=position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const GROUND_FS = /* glsl */`uniform float uTh, uHeal; varying vec2 vU;
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
void main(){
  if(uHeal>0.001 && h21(floor(gl_FragCoord.xy/4.0)) < uHeal) discard;
  float d = length(vU); vec3 add = vec3(0.); float dark = 0.;
  if (d < 13.2) discard;
  for(int i=0;i<16;i++){
    float fi=float(i); float ti = fi*0.045; float tt = uTh - ti; if(tt<=0.) continue;
    float r = tt*(30.+fi*2.2)*(1.-.35*smoothstep(0.,2.,tt));
    float w = .8 + fi*.12;
    float band = smoothstep(r-w, r, d) * (1.-smoothstep(r, r+.25, d));
    band = floor(band*4.)/4.;
    float life = (1.-smoothstep(36.,56.,r)) * (1.-smoothstep(1.4,2.6,tt));
    int k = int(mod(fi,3.));
    if(k==0) add += vec3(1.,.78,.25)*band*life*1.3;
    else if(k==1) add += vec3(1.,.14,.05)*band*life*1.2;
    else dark = max(dark, band*life);
  }
  gl_FragColor = vec4(add, dark);
}`;

// ------------------------------------------------------------------------------------------ geometry
type P2 = [number, number];
function clip(poly: P2[], nx: number, nz: number, d: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = nx * a[0] + nz * a[1] - d, db = nx * b[0] + nz * b[1] - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

interface Piece { poly: P2[]; c: THREE.Vector3; thick: number; aV: number[]; aS: number[]; aO: number[]; aA: number[] }
/** One non-indexed prism per piece; all motion lives in the vertex shader. */
function buildPrisms(pieces: Piece[]) {
  let verts = 0; for (const p of pieces) verts += p.poly.length * 12;
  const pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), aC = new Float32Array(verts * 3), aV = new Float32Array(verts * 4),
    aS = new Float32Array(verts * 4), aO = new Float32Array(verts * 4), aA = new Float32Array(verts * 3), aE = new Float32Array(verts), aSide = new Float32Array(verts);
  let i = 0;
  const put = (p: Piece, x: number, y: number, z: number, nx: number, ny: number, nz: number, e: number, side: number) => {
    pos.set([x, y, z], i * 3); nor.set([nx, ny, nz], i * 3); aC.set([p.c.x, p.c.y, p.c.z], i * 3); aV.set(p.aV, i * 4); aS.set(p.aS, i * 4); aO.set(p.aO, i * 4); aA.set(p.aA, i * 3); aE[i] = e; aSide[i] = side; i++;
  };
  for (const p of pieces) {
    const n = p.poly.length, th = p.thick;
    for (let k = 0; k < n; k++) {
      const a = p.poly[k], b = p.poly[(k + 1) % n];
      put(p, 0, 0, 0, 0, 1, 0, 0, 0); put(p, a[0], 0, a[1], 0, 1, 0, 1, 0); put(p, b[0], 0, b[1], 0, 1, 0, 1, 0);
      put(p, 0, -th, 0, 0, -1, 0, .6, 2); put(p, a[0], -th, a[1], 0, -1, 0, .9, 2); put(p, b[0], -th, b[1], 0, -1, 0, .9, 2);
      const ex = b[1] - a[1], ez = -(b[0] - a[0]), el = Math.hypot(ex, ez) || 1, nx = ex / el, nz = ez / el;
      put(p, a[0], 0, a[1], nx, 0, nz, 0, 1); put(p, a[0], -th, a[1], nx, 0, nz, 1, 1); put(p, b[0], 0, b[1], nx, 0, nz, 0, 1);
      put(p, b[0], 0, b[1], nx, 0, nz, 0, 1); put(p, a[0], -th, a[1], nx, 0, nz, 1, 1); put(p, b[0], -th, b[1], nx, 0, nz, 1, 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(aC, 3)); g.setAttribute('aV', new THREE.BufferAttribute(aV, 4)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 4));
  g.setAttribute('aO', new THREE.BufferAttribute(aO, 4)); g.setAttribute('aA', new THREE.BufferAttribute(aA, 3)); g.setAttribute('aE', new THREE.BufferAttribute(aE, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(aSide, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 400);
  return g;
}

export interface StageOpts { O: THREE.Vector3; G: THREE.Vector3; apex: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; seed?: number }

// ------------------------------------------------------------------------------------------ stage
export class GalaxyStage {
  readonly root = new THREE.Group();
  readonly U: Record<string, THREE.IUniform>;
  readonly fist = new THREE.Vector3(0, 8, 0);
  starR = 0; starVis = 0; heal = 0;
  hit = false;
  private lastT = -1;
  private chunkMat!: THREE.ShaderMaterial; private glassMat!: THREE.ShaderMaterial;
  private rocks!: THREE.InstancedMesh; private rp: Float32Array; private rv: Float32Array; private ra: Float32Array; private rw: Float32Array; private rs: Float32Array; private rl: Float32Array; private rh: Float32Array; private rested: Uint8Array;
  private heatAttr!: THREE.InstancedBufferAttribute;
  private dust!: THREE.Points; private dp = new Float32Array(DUST_N * 3); private d0 = new Float32Array(DUST_N * 3); private dc = new Float32Array(DUST_N * 3); private dz = new Float32Array(DUST_N * 3); private dsz = new Float32Array(DUST_N); private dm = new Float32Array(DUST_N * 4); private dszOut = new Float32Array(DUST_N);
  private core!: THREE.Mesh; private cubes!: THREE.InstancedMesh; private cubeHeat!: THREE.InstancedBufferAttribute; private cubeP = new Float32Array(CUBE_N * 4); private disks: THREE.Mesh[] = [];
  private column: THREE.Mesh[] = []; private rings: THREE.Mesh[] = []; private shell!: THREE.Mesh; private ground!: THREE.Mesh; private bowl!: THREE.Mesh; private dome!: THREE.Mesh; private floor!: THREE.Mesh;
  private groundU!: Record<string, THREE.IUniform>; private shellU!: Record<string, THREE.IUniform>; private colU: Record<string, THREE.IUniform>[] = [];
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private sc = new THREE.Vector3(); private v3 = new THREE.Vector3();
  private rnd: () => number;
  hitFx?: () => void;

  constructor(private o: StageOpts) {
    const r = this.rnd = prng(o.seed ?? 20240611);
    const { O } = o;
    this.U = {
      uTime: { value: 0 }, uSuck: { value: 0 }, uRed: { value: 0 }, uCrack: { value: 0 }, uShatter: { value: 0 }, uHeal: { value: 0 }, uArr: { value: 0 },
      uSeam: { value: 0 }, uHot: { value: 0 }, uLava: { value: .35 }, uFist: { value: new THREE.Vector3(0, 1, 0) }, uO: { value: new THREE.Vector2(O.x, O.z) },
    };
    this.root.name = 'garb-galaxy-stage';
    const mk = (vs: string, fs: string, extra: Record<string, THREE.IUniform> = {}, opt: Partial<THREE.ShaderMaterialParameters> = {}) =>
      new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...this.U, ...extra }, fog: false, ...opt });

    // ---- dome + mirror floor
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(130, 48, 28), mk(DOME_VS, DOME_FS, {}, { side: THREE.BackSide, depthWrite: false, depthTest: false }));
    this.dome.renderOrder = -100; this.dome.frustumCulled = false; this.dome.position.copy(O);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mk(FLOOR_VS, FLOOR_FS, {}, { transparent: true, depthWrite: true, side: THREE.DoubleSide }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.set(O.x, 0, O.z); this.floor.renderOrder = -50; this.floor.frustumCulled = false;

    // ---- voronoi floor shards (hole of the mirror) + island under Garb
    const seeds: P2[] = []; const minD = (rr: number) => 0.85 + rr * 0.085;
    for (let tries = 0; tries < 6000 && seeds.length < 210; tries++) {
      const rad = RH * Math.pow(r(), 0.72), a = r() * Math.PI * 2, s: P2 = [Math.cos(a) * rad, Math.sin(a) * rad];
      if (seeds.every(q => Math.hypot(q[0] - s[0], q[1] - s[1]) > minD(rad))) seeds.push(s);
    }
    const IC = new THREE.Vector3().copy(o.G).addScaledVector(o.fwd, -2.2); IC.sub(O);
    const pieces: Piece[] = [];
    const base: P2[] = Array.from({ length: 30 }, (_, k) => [Math.cos(k / 30 * Math.PI * 2) * RH, Math.sin(k / 30 * Math.PI * 2) * RH]);
    for (const s of seeds) {
      let poly = base.map(p => [p[0], p[1]] as P2);
      const near = seeds.filter(q => q !== s).sort((a, b) => Math.hypot(a[0] - s[0], a[1] - s[1]) - Math.hypot(b[0] - s[0], b[1] - s[1])).slice(0, 16);
      for (const q of near) { const dx = q[0] - s[0], dz = q[1] - s[1], L = Math.hypot(dx, dz); poly = clip(poly, dx / L, dz / L, (L / 2) + (dx * s[0] + dz * s[1]) / L); if (poly.length < 3) break; }
      if (poly.length < 3) continue;
      let cx = 0, cz = 0; for (const p of poly) { cx += p[0]; cz += p[1]; } cx /= poly.length; cz /= poly.length;
      const local = poly.map(p => [p[0] - cx, p[1] - cz] as P2);
      const rad = Math.hypot(cx, cz), kind = Math.hypot(cx - IC.x, cz - IC.z) < 2.1 ? 1 : 0;
      const ang = r() * Math.PI * 2, sp = (kind ? 0 : rnd(5, 17, r) * (1 - rad / RH * .35) + 2), vy = kind ? 0 : rnd(5, 17, r) * (1 - Math.min(1, rad / RH) * .55) + (rad < 4 ? 8 : 0);
      const ax = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize();
      pieces.push({ poly: local, c: new THREE.Vector3(O.x + cx, 0, O.z + cz), thick: kind ? 4.6 : .5 + r() * .3,
        aV: [sp, vy, Math.cos(ang) * 2, Math.sin(ang) * 2], aS: [r(), (r() - .5) * 2.6, r() * .5, kind], aO: [0, 1, 0, 0], aA: [ax.x, ax.y, ax.z] });
    }
    this.chunkMat = mk(CHUNK_VS, FLOOR_CHUNK_FS, { uT: { value: 0 }, uHit: { value: 99 }, uMode: { value: 0 }, uDepth: { value: DEPTH }, uOrg: { value: O.clone() } }, { side: THREE.DoubleSide });
    const chunks = new THREE.Mesh(buildPrisms(pieces), this.chunkMat); chunks.frustumCulled = false; chunks.renderOrder = -40;

    // ---- reality glass (floating around Garb, blasted at impact)
    const glass: Piece[] = [];
    for (let k = 0; k < SHARD_N; k++) {
      const n = 5 + Math.floor(r() * 3), R = rnd(.8, 2.3, r), sx = rnd(.45, 1, r), poly: P2[] = [];
      const offs = r() * 6; for (let j = 0; j < n; j++) { const a = offs + (j / n) * Math.PI * 2 + (r() - .5) * .5, rr = R * rnd(.55, 1, r); poly.push([Math.cos(a) * rr * sx, Math.sin(a) * rr]); }
      const d = new THREE.Vector3(r() - .5, (r() - .35) * .9, r() - .5).normalize(), dist = rnd(3.2, 9.5, r), cc = o.apex.clone().addScaledVector(d, dist);
      cc.y = Math.max(1.2, cc.y);
      const ori = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), ax = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize();
      glass.push({ poly, c: cc, thick: rnd(.08, .22, r), aV: [rnd(16, 34, r), 0, 0, 0], aS: [r(), (r() - .5) * 1.8, TL.suck0 + .6 + r() * 1.5, 0], aO: [ori.x, ori.y, ori.z, r() * 6.28], aA: [ax.x, ax.y, ax.z] });
    }
    this.glassMat = mk(CHUNK_VS, GLASS_FS, { uT: { value: 0 }, uHit: { value: 99 }, uMode: { value: 1 }, uDepth: { value: DEPTH }, uOrg: { value: O.clone() } }, { side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const shards = new THREE.Mesh(buildPrisms(glass), this.glassMat); shards.frustumCulled = false; shards.renderOrder = 6;

    // ---- crater bowl
    const prof: THREE.Vector2[] = []; for (let k = 0; k <= 26; k++) { const rr = RH * k / 26; prof.push(new THREE.Vector2(rr, -DEPTH * Math.pow(Math.max(0, 1 - (rr / RH) ** 2), 1.2))); }
    prof.push(new THREE.Vector2(RH + 3, -.03));
    this.bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), mk(LAVA_VS, LAVA_FS, {}, { side: THREE.DoubleSide }));
    this.bowl.position.set(O.x, 0, O.z); this.bowl.scale.y = .28; this.bowl.renderOrder = -45; this.bowl.frustumCulled = false;

    // ---- rocks (instanced)
    const rg = new THREE.DodecahedronGeometry(.5, 0);
    this.rocks = new THREE.InstancedMesh(rg, mk(ROCK_VS, ROCK_FS), ROCK_N); this.rocks.frustumCulled = false; this.rocks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rp = new Float32Array(ROCK_N * 3); this.rv = new Float32Array(ROCK_N * 3); this.ra = new Float32Array(ROCK_N * 3); this.rw = new Float32Array(ROCK_N * 3);
    this.rs = new Float32Array(ROCK_N * 3); this.rl = new Float32Array(ROCK_N); this.rh = new Float32Array(ROCK_N); this.rested = new Uint8Array(ROCK_N);
    const col = new Float32Array(ROCK_N * 3);
    for (let k = 0; k < ROCK_N; k++) {
      let x = 0, z = 0; for (let t = 0; t < 20; t++) { const a = r() * 6.28, d = 2.5 + 30 * Math.pow(r(), .8); x = O.x + Math.cos(a) * d; z = O.z + Math.sin(a) * d; if (Math.hypot(x - o.G.x, z - o.G.z) > 3.2) break; }
      const sz = rnd(.35, 1.5, r) * (r() < .12 ? 2 : 1);
      this.rp.set([x, .2, z], k * 3); this.rs.set([sz * rnd(.8, 1.4, r), sz * rnd(.6, 1.1, r), sz * rnd(.8, 1.4, r)], k * 3);
      this.rw.set([(r() - .5) * 2.2, (r() - .5) * 2.2, (r() - .5) * 2.2], k * 3); this.rl[k] = rnd(.15, 1.7, r);
      const g = rnd(.08, .22, r); col.set([g * 1.1, g * .8, g * 1.3], k * 3);
    }
    this.heatAttr = new THREE.InstancedBufferAttribute(this.rh, 1); this.heatAttr.setUsage(THREE.DynamicDrawUsage);
    rg.setAttribute('aHeat', this.heatAttr); rg.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));

    // ---- stardust
    for (let k = 0; k < DUST_N; k++) {
      const sky = k >= 320;
      let x, y, z;
      if (sky) { const a = r() * 6.28, el = .08 + r() * 1.3, d = rnd(11, 40, r); x = o.apex.x + Math.cos(a) * Math.cos(el) * d; y = o.apex.y + Math.sin(el) * d * .9 - 2; z = o.apex.z + Math.sin(a) * Math.cos(el) * d; }
      else { const a = r() * 6.28, d = 2 + 26 * Math.sqrt(r()); x = O.x + Math.cos(a) * d; y = r() * 14; z = O.z + Math.sin(a) * d; }
      this.d0.set([x, y, z], k * 3); this.dp.set([x, y, z], k * 3);
      const wht = .75 + r() * .25; this.dc.set([wht, wht, 1], k * 3); this.dsz[k] = rnd(.1, .26, r) * (sky ? 1.5 : 1);
      const ax = new THREE.Vector3(r() - .5, 1 + r(), r() - .5).normalize(); this.dz.set([ax.x, ax.y, ax.z], k * 3);
      this.dm.set([rnd(TL.suck0 + .05, TL.suck1 - 1.1, r), rnd(.9, 1.7, r), 3 + 2.4 * r(), r()], k * 4);
    }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(this.dp, 3).setUsage(THREE.DynamicDrawUsage));
    dg.setAttribute('aCol', new THREE.BufferAttribute(this.dc, 3).setUsage(THREE.DynamicDrawUsage)); dg.setAttribute('aSize', new THREE.BufferAttribute(this.dszOut, 1).setUsage(THREE.DynamicDrawUsage));
    dg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    this.dust = new THREE.Points(dg, mk(POINT_VS, POINT_FS, { uPx: { value: 520 } })); this.dust.frustumCulled = false; this.dust.renderOrder = -30;

    // ---- haki star: lava core + cube swarm + accretion disks
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), mk(CORE_VS, CORE_FS)); this.core.frustumCulled = false;
    const cg = new THREE.BoxGeometry(.13, .13, .13); this.cubeHeat = new THREE.InstancedBufferAttribute(new Float32Array(CUBE_N).fill(.28), 1);
    const ccol = new Float32Array(CUBE_N * 3); for (let k = 0; k < CUBE_N; k++) { const t = k % 3; ccol.set(t === 0 ? [.02, 0, .02] : t === 1 ? [.55, .02, .04] : [.9, .6, .2], k * 3); }
    cg.setAttribute('aHeat', this.cubeHeat); cg.setAttribute('aCol', new THREE.InstancedBufferAttribute(ccol, 3));
    this.cubes = new THREE.InstancedMesh(cg, mk(ROCK_VS, ROCK_FS), CUBE_N); this.cubes.frustumCulled = false; this.cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let k = 0; k < CUBE_N; k++) this.cubeP.set([r() * 6.28, (r() - .5) * 2, rnd(1.25, 2.4, r), rnd(1.5, 4, r) * (r() < .5 ? -1 : 1)], k * 4);
    for (const [tx, tz] of [[.5, 0], [-.4, .35]]) {
      const d = new THREE.Mesh(new THREE.RingGeometry(1.1, 3.1, 64, 1), mk(DISK_VS, DISK_FS, { uK: { value: 1 } }, { side: THREE.DoubleSide }));
      d.rotation.set(Math.PI / 2 + tx, 0, tz); d.frustumCulled = false; this.disks.push(d);
    }

    // ---- impact set
    for (const mode of [0, 1]) {
      const cu = { uK: { value: 0 }, uMode: { value: mode } }; this.colU.push(cu);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 90, 28, 1, true), mk(COLUMN_VS, COLUMN_FS, cu, mode ? { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide } : { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(O.x, 45, O.z); m.visible = false; m.frustumCulled = false; m.renderOrder = mode ? 9 : 8; this.column.push(m);
    }
    const tc = [GX.gold, GX.hot, 0x0a0306, GX.gold, GX.hot, 0x0a0306];
    for (let k = 0; k < 6; k++) {
      const dark = tc[k] === 0x0a0306;
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, .05, 6, 80), new THREE.MeshStandardMaterial({ color: dark ? 0x0a0306 : 0x222222, emissive: tc[k], emissiveIntensity: dark ? .35 : 1.6, transparent: true, roughness: .6, flatShading: true }));
      m.rotation.x = Math.PI / 2; m.position.set(O.x, .4 + k * .15, O.z); m.visible = false; m.frustumCulled = false; this.rings.push(m);
    }
    this.shellU = { uK: { value: 0 } };
    this.shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), mk(COLUMN_VS, SHELL_FS, this.shellU, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shell.position.set(O.x, 0, O.z); this.shell.visible = false; this.shell.frustumCulled = false;
    this.groundU = { uTh: { value: 0 }, uHeal: this.U.uHeal };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShaderMaterial({ vertexShader: GROUND_VS, fragmentShader: GROUND_FS, uniforms: this.groundU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.set(O.x, .22, O.z); this.ground.visible = false; this.ground.renderOrder = 4; this.ground.frustumCulled = false;

    this.root.add(this.dome, this.floor, chunks, this.bowl, this.rocks, this.dust, shards, this.core, this.cubes, ...this.disks, ...this.column, ...this.rings, this.shell, this.ground);
    this.core.visible = this.cubes.visible = false; this.disks.forEach(d => { d.visible = false; });
    this.writeRocks(0, true);
  }

  private groundY(x: number, z: number) {
    const dx = x - this.o.O.x, dz = z - this.o.O.z, rr2 = dx * dx + dz * dz;
    if (this.hit && Math.hypot(x - this.o.G.x + this.o.fwd.x * 2.2, z - this.o.G.z + this.o.fwd.z * 2.2) < 2.1) return 0;
    return this.hit && rr2 < RH * RH ? -DEPTH * Math.pow(1 - rr2 / (RH * RH), 1.2) : 0;
  }

  private writeRocks(dt: number, init = false) {
    const m = this.m4, e = this.e, q = this.q, sc = this.sc, { O } = this.o, T = this.U.uTime.value as number;
    for (let k = 0; k < ROCK_N; k++) {
      const i3 = k * 3; let x = this.rp[i3], y = this.rp[i3 + 1], z = this.rp[i3 + 2];
      if (!init && dt > 0) {
        let vx = this.rv[i3], vy = this.rv[i3 + 1], vz = this.rv[i3 + 2];
        const spin = this.hit && this.rested[k] ? 0 : (this.hit ? 1 : .35);
        if (!this.hit) {
          if (T > this.rl[k]) { const lift = .42 * (1 - THREE.MathUtils.smoothstep(y, 6, 15)); vy += (lift + (this.rl[k] % .3)) * dt * 2.2; const dr = Math.exp(-.35 * dt); vx *= dr; vy *= dr; vz *= dr; }
          const rx = x - O.x, rz = z - O.z, sw = .018 * dt * Math.min(1, y / 4); vx += -rz * sw; vz += rx * sw;
          x += vx * dt; y = Math.max(.2, y + vy * dt); z += vz * dt;
        } else if (!this.rested[k]) {
          vy -= G * dt; x += vx * dt; y += vy * dt; z += vz * dt;
          const g2 = this.groundY(x, z) + this.rs[i3 + 1] * .4;
          if (y < g2) { y = g2; if (Math.abs(vy) > 2.2) { vy = -vy * .33; vx *= .72; vz *= .72; this.rh[k] = Math.max(this.rh[k], .7); } else { vy = 0; vx *= .5; vz *= .5; } if (Math.hypot(vx, vz) < .5 && Math.abs(vy) < .1) this.rested[k] = 1; }
          this.rh[k] = Math.max(.12, this.rh[k] - dt * .3);
        }
        this.rv[i3] = vx; this.rv[i3 + 1] = vy; this.rv[i3 + 2] = vz;
        this.ra[i3] += this.rw[i3] * dt * spin; this.ra[i3 + 1] += this.rw[i3 + 1] * dt * spin; this.ra[i3 + 2] += this.rw[i3 + 2] * dt * spin;
        this.rp[i3] = x; this.rp[i3 + 1] = y; this.rp[i3 + 2] = z;
      }
      e.set(this.ra[i3], this.ra[i3 + 1], this.ra[i3 + 2]); q.setFromEuler(e); sc.set(this.rs[i3], this.rs[i3 + 1], this.rs[i3 + 2]);
      m.compose(this.v3.set(x, y, z), q, sc); this.rocks.setMatrixAt(k, m);
    }
    this.rocks.instanceMatrix.needsUpdate = true; this.heatAttr.needsUpdate = true;
  }

  private blast() {
    this.hit = true; const { O } = this.o, r = this.rnd;
    for (let k = 0; k < ROCK_N; k++) {
      const i3 = k * 3, dx = this.rp[i3] - O.x, dz = this.rp[i3 + 2] - O.z, d = Math.hypot(dx, dz) + .01;
      const sp = (30 / (1 + d * .16)) * (.6 + r() * .8), near = d < 17 ? 1 : .35;
      this.rv[i3] = dx / d * sp; this.rv[i3 + 2] = dz / d * sp; this.rv[i3 + 1] = (9 + r() * 16) * near + (d < 4 ? 14 : 0);
      this.rh[k] = 1; this.rested[k] = 0;
      this.rw[i3] *= 2.2; this.rw[i3 + 1] *= 2.2; this.rw[i3 + 2] *= 2.2;
    }
    this.column.forEach(c => { c.visible = true; }); this.rings.forEach(c => { c.visible = true; }); this.shell.visible = true; this.ground.visible = true;
    this.hitFx?.();
  }

  /** Called every frame with confirmed scene time. */
  update(T: number, camera: THREE.Camera) {
    const U = this.U, S = THREE.MathUtils.smoothstep, dt = this.lastT < 0 ? 0 : Math.max(0, T - this.lastT); this.lastT = T;
    const { O } = this.o;
    U.uTime.value = T;
    U.uArr.value = S(T, .15, 1.9);
    U.uSeam.value = S(T, TL.suck0 + .6, TL.hit) * .85 * (1 - S(T, TL.hit + .2, TL.hit + 1.6) * .35);
    U.uHot.value = S(T, TL.hit - .05, TL.hit + .15) * (1 - S(T, TL.hit + .8, TL.hit + 3));
    U.uLava.value = T < TL.hit ? .3 + .35 * S(T, TL.suck0, TL.hit) : 1;
    U.uSuck.value = S(T, TL.suck0 + .1, TL.suck1) * (1 - S(T, TL.release, TL.release + .45));
    U.uRed.value = Math.max(S(T, TL.suck0, TL.suck1 + .2) * .55, S(T, TL.hit, TL.hit + .4) * .8) * (1 - S(T, TL.heal0, TL.end) * .6);
    U.uCrack.value = S(T, TL.hit - .02, TL.hit + .55);
    U.uShatter.value = S(T, TL.hit + .08, TL.hit + 1.3);
    this.heal = S(T, TL.heal0, TL.end - .05); U.uHeal.value = this.heal * 1.05;
    (U.uFist.value as THREE.Vector3).copy(this.fist).sub(O).normalize();
    this.chunkMat.uniforms.uT.value = T; this.glassMat.uniforms.uT.value = T;
    if (!this.hit && T >= TL.hit) { this.blast(); this.chunkMat.uniforms.uHit.value = TL.hit; this.glassMat.uniforms.uHit.value = TL.hit; }
    this.bowl.scale.y = T < TL.hit ? .28 : THREE.MathUtils.lerp(.28, 1, 1 - Math.pow(1 - S(T, TL.hit, TL.hit + .35), 2));

    // ---- stardust
    const pc = camera as THREE.PerspectiveCamera;
    const pxScale = pc.isPerspectiveCamera ? 1 / Math.tan(THREE.MathUtils.degToRad(pc.fov) / 2) : 1;
    (this.dust.material as THREE.ShaderMaterial).uniforms.uPx.value = 420 * pxScale;
    const F = this.fist;
    for (let k = 0; k < DUST_N; k++) {
      const i3 = k * 3, i4 = k * 4; const sky = k >= 320;
      let x = this.d0[i3], y = this.d0[i3 + 1], z = this.d0[i3 + 2], sz = this.dsz[k], cr = this.dc[i3], cg = this.dc[i3 + 1], cb = this.dc[i3 + 2];
      if (!sky) {
        const tt = this.hit ? Math.min(T, TL.hit) : T;
        y = (this.d0[i3 + 1] + tt * (.5 + this.dm[i4 + 3] * 1.4)) % 16; x += Math.sin(tt * .5 + k) * .35; z += Math.cos(tt * .45 + k * 1.3) * .35;
        const fade = this.hit ? 1 - S(T, TL.hit, TL.hit + .4) : 1; sz *= fade * (.5 + .5 * Math.sin(T * 3 + k));
        cr = .85; cg = .9; cb = 1;
      } else {
        const pr = Math.min(1, Math.max(0, (T - this.dm[i4]) / this.dm[i4 + 1]));
        if (pr > 0) {
          const ox = x - F.x, oy = y - F.y, oz = z - F.z, len = Math.hypot(ox, oy, oz) * Math.pow(1 - pr, 1.7);
          const axx = this.dz[i3], axy = this.dz[i3 + 1], axz = this.dz[i3 + 2], a = pr * pr * this.dm[i4 + 2];
          const c = Math.cos(a), s = Math.sin(a), dt0 = axx * ox + axy * oy + axz * oz;
          const rx = ox * c + (axy * oz - axz * oy) * s + axx * dt0 * (1 - c), ry = oy * c + (axz * ox - axx * oz) * s + axy * dt0 * (1 - c), rz = oz * c + (axx * oy - axy * ox) * s + axz * dt0 * (1 - c);
          const rl = Math.hypot(rx, ry, rz) || 1;
          x = F.x + rx / rl * len; y = F.y + ry / rl * len; z = F.z + rz / rl * len;
          cr = 1; cg = THREE.MathUtils.lerp(.8, .08, pr); cb = THREE.MathUtils.lerp(.85, .04, pr);
          sz *= (1 + pr) * (pr > .97 ? 0 : 1);
        }
        if (T > TL.release + .05) sz = 0;
        sz *= .7 + .3 * Math.sin(T * 4 + k);
      }
      this.dp[i3] = x; this.dp[i3 + 1] = y; this.dp[i3 + 2] = z;
      this.dc[i3] = cr; this.dc[i3 + 1] = cg; this.dc[i3 + 2] = cb; this.dszOut[k] = sz;
    }
    const da = this.dust.geometry.attributes; (da.position as THREE.BufferAttribute).needsUpdate = true; (da.aCol as THREE.BufferAttribute).needsUpdate = true; (da.aSize as THREE.BufferAttribute).needsUpdate = true;

    this.writeRocks(dt);

    // ---- star
    const vis = this.starVis > 0.01 && T < TL.hit + .02; this.core.visible = this.cubes.visible = vis; this.disks.forEach(d => { d.visible = vis; });
    if (vis) {
      const R = this.starR; this.core.position.copy(F); this.core.scale.setScalar(Math.max(.001, R * (1 + .04 * Math.sin(T * 30))));
      this.core.rotation.y = T * 1.5;
      this.cubes.position.copy(F);
      const m = this.m4, q = this.q, e = this.e, sc = this.sc;
      for (let k = 0; k < CUBE_N; k++) {
        const i4 = k * 4, a = this.cubeP[i4] + T * this.cubeP[i4 + 3], rr = this.cubeP[i4 + 2] * (.35 + .65 * R / 1.2), y = this.cubeP[i4 + 1] * rr * .9;
        e.set(T * 2 + k, T * 1.3, k); q.setFromEuler(e); const s = ((.5 + .5 * Math.sin(k * 3.1 + T * 5)) * .9 + .3) * (R > .2 ? 1 : 0); sc.set(s, s, s);
        m.compose(this.v3.set(Math.cos(a) * rr * Math.cos(y * .35), y, Math.sin(a) * rr * Math.cos(y * .35)), q, sc); this.cubes.setMatrixAt(k, m);
      }
      this.cubes.instanceMatrix.needsUpdate = true;
      this.disks.forEach((d, i) => { d.position.copy(F); d.scale.setScalar(Math.max(.001, R * .62)); d.rotation.z += (i ? -1 : 1) * .02; (d.material as THREE.ShaderMaterial).uniforms.uK.value = this.starVis; });
    }

    // ---- impact set
    if (this.hit) {
      const th = T - TL.hit;
      const sheath = th < .1 ? th / .1 : 1 - S(th, .1, 1.9), rad = 2.6 * Math.max(.001, sheath) * (1 + th * .25);
      this.column[0].scale.set(rad * 1.35, 1, rad * 1.35); this.column[1].scale.set(rad * .8, 1, rad * .8);
      this.colU[0].uK.value = Math.min(1, sheath * 1.4); this.colU[1].uK.value = Math.min(1, sheath * 1.2);
      this.rings.forEach((m, k) => { const tt = th - k * .07; const on = tt > 0; m.visible = on && tt < 3; if (!on) return; const r = Math.max(.5, tt * (24 + k * 3.4) * (1 - .3 * S(tt, 0, 2.2))); m.scale.set(r, r, k % 3 === 2 ? 1.3 : .8 + (k % 3) * .25); m.position.y = .4 + k * .12 + tt * .5; (m.material as THREE.MeshStandardMaterial).opacity = 1 - S(tt, 1.2, 2.6); });
      const sr = Math.max(.01, th * 38 * (1 - .4 * S(th, 0, 1.2))); this.shell.scale.setScalar(sr); this.shellU.uK.value = (1 - S(th, .15, .9)) * 1.4;
      this.shell.visible = th < 1.1; this.groundU.uTh.value = th; this.ground.visible = th < 3;
    }
  }

  dispose() { this.root.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach(x => x.dispose()); }); }
}
