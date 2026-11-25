import * as THREE from 'three';
import type { ArtScene } from './director';

/**
 * THONOS · INFINITY GAUNTLET — procedural VFX building blocks for the 3v3 Art "TINH HÀ SỤP ĐỔ".
 * Every layer has a single job so the shot stays readable:
 *   Gauntlet + six glows ........ the hero prop (identity of the move)
 *   Stone streams (Points) ....... six distinct spiral light flows feeding the glove
 *   Arm lightning (Instanced) .... braided six-colour bolts along shoulder → elbow → glove, plus discharge arcs
 *   Nebula veil (shader sphere) .. darkens the arena and replaces the sky with a domain-warped cosmic nebula
 *   Singularity .................. opaque black core + Doppler accretion disk + Einstein ring (+ screen-space pinch)
 *   Fractures .................... voronoi "shattered glass" panes of broken space, hot edges, void cells
 *   Wave discs / sigil ........... multi-colour galactic shockwave with a trailing wake; six-arc ground sigil
 *   Rock field ................... small N-body simulation: lifted, captured, orbiting, then blasted outward
 * All shaders use HDR cores so the game's own pixel-art quantiser + bloom pipeline does the rest.
 */
export const STONE_COLORS = [0xb45cff, 0x3ab4ff, 0xff2e3e, 0xff8c1f, 0x38f08c, 0xffd83c] as const;
export const STONE_NAMES = ['Sức Mạnh', 'Không Gian', 'Thực Tại', 'Linh Hồn', 'Thời Gian', 'Tâm Trí'] as const;
const hdr = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (u: number) => u * u * (3 - 2 * u);
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

// ------------------------------------------------------------------------------------------ GLSL
const COMMON = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ return vec2(h21(p), h21(p+17.31)); }
float h31(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn2(p); p=p*2.07+11.3; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<3;i++){ s+=a*vn3(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 stoneAt(int i){
  if(i==0) return vec3(0.706,0.361,1.0);   // Power   · purple
  if(i==1) return vec3(0.227,0.706,1.0);   // Space   · blue
  if(i==2) return vec3(1.0,0.180,0.243);   // Reality · red
  if(i==3) return vec3(1.0,0.549,0.122);   // Soul    · orange
  if(i==4) return vec3(0.220,0.941,0.549); // Time    · green
  return vec3(1.0,0.847,0.235);            // Mind    · yellow
}
vec3 stoneMix(float x){ x=mod(x,6.0); int i=int(floor(x)); int j=i==5?0:i+1; return mix(stoneAt(i), stoneAt(j), smoothstep(0.35,0.65,fract(x))); }
`;
const VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP;
void main(){ vUv=uv; vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VARY = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vP;\n';

interface MatOpts { blending?: THREE.Blending; side?: THREE.Side; depthTest?: boolean; depthWrite?: boolean; transparent?: boolean; premultipliedAlpha?: boolean }
function mat(s: ArtScene, fs: string, uniforms: Record<string, THREE.IUniform> = {}, o: MatOpts = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: COMMON + VARY + 'uniform float uTime;\n' + fs,
    uniforms: { uTime: s.g.fx.timeU, uA: { value: 1 }, uK: { value: 0 }, ...uniforms },
    transparent: o.transparent ?? true, depthWrite: o.depthWrite ?? false, depthTest: o.depthTest ?? true,
    blending: o.blending ?? THREE.AdditiveBlending, side: o.side ?? THREE.DoubleSide, premultipliedAlpha: o.premultipliedAlpha ?? false, fog: false,
  });
}
const track = (s: ArtScene, obj: THREE.Object3D, life: number, upd: (k: number, dt: number) => void = () => undefined, delay = 0) => { s.vfx.attach(obj, life, upd, delay); return obj; };

// ------------------------------------------------------------------------------------------ shaders
const NEBULA_FS = /* glsl */`
uniform float uA;
void main(){
  vec3 d = normalize(vP);
  float t = uTime*0.04;
  vec3 q = d*2.4;
  float a = fbm3(q + vec3(t,0.,-t));
  float b = fbm3(q*1.9 + a*1.8 + vec3(-t*1.6,t,0.));
  float neb = smoothstep(0.36, 0.82, b);
  float hue = fbm3(d*1.15 + 3.7)*7.0 + a*1.4 + uTime*0.05;
  vec3 sc = stoneMix(hue);
  float up = smoothstep(-0.2,0.9,d.y);
  vec3 base = vec3(0.030,0.010,0.085);
  vec3 purple = vec3(0.24,0.075,0.48);
  vec3 col = base + purple*(0.30+0.70*neb)*0.55 + sc*neb*neb*(0.50+0.55*up);
  float band = exp(-pow(d.y*2.1 + sin(d.x*2.0+d.z)*0.35, 2.0));
  col += vec3(0.62,0.46,0.95)*band*fbm3(d*5.0)*0.42;
  vec3 gp = floor(d*130.0);
  float s = h31(gp); float tw = 0.6+0.4*sin(uTime*2.5+s*60.0);
  col += vec3(1.0,0.95,1.0)*step(0.9962,s)*tw*1.7;
  float alpha = uA*clamp(0.60+0.30*neb, 0.0, 0.93);
  gl_FragColor = vec4(col*alpha, alpha);
}`;

const CORE_FS = /* glsl */`
void main(){ float f = 1.0-abs(dot(normalize(vN),normalize(vV))); float rim = pow(f,5.0);
  gl_FragColor = vec4(vec3(0.95,0.78,1.0)*rim*3.4 + vec3(0.0,0.0,0.012), 1.0); }`;

const DISK_FS = /* glsl */`
uniform float uA;
void main(){
  float r = length(vP.xy); float rn = clamp((r-1.35)/(3.6-1.35), 0.0, 1.0);
  float ang = atan(vP.y, vP.x);
  float spin = uTime*(2.4/(0.4+rn*1.6));
  float st = fbm2(vec2((ang+spin)*2.2, rn*10.0));
  float st2 = fbm2(vec2((ang*2.0+spin*1.7)*1.3, rn*22.0+4.0));
  float I = pow(1.0-rn,1.05)*(0.4+1.3*st) + st2*0.25*(1.0-rn);
  I = floor(clamp(I,0.0,1.2)*5.0+0.5)/5.0; I = max(I, 0.16*(1.0-rn));
  float dop = 0.55+0.45*cos(ang-0.9);
  vec3 col = stoneMix((ang/6.2832)*6.0 + uTime*0.35 + rn*1.2);
  col = mix(col, vec3(1.0,0.95,0.9), pow(1.0-rn,3.0)*0.7);
  float edge = smoothstep(0.0,0.07,rn)*(1.0-smoothstep(0.78,1.0,rn));
  gl_FragColor = vec4(col*I*dop*3.4*edge*uA, 1.0);
}`;

const EINSTEIN_FS = /* glsl */`
uniform float uA;
void main(){
  float r = length(vP.xy); float ang = atan(vP.y,vP.x);
  float soft = exp(-pow((r-0.52)*17.0,2.0)); float hard = exp(-pow((r-0.52)*58.0,2.0));
  float m = 0.45+0.55*fbm2(vec2(ang*3.0+uTime*1.5, r*4.0));
  vec3 col = mix(vec3(0.95,0.5,1.0), vec3(1.0), hard)*(soft*0.9*m + hard*2.4);
  gl_FragColor = vec4(col*uA*step(r,1.0), 1.0);
}`;

const HALO_FS = /* glsl */`
uniform float uA; uniform vec3 uC;
void main(){ vec2 q=(vUv-0.5)*2.0; float d=length(q); float g=exp(-d*d*5.0)*smoothstep(1.0,0.6,d);
  gl_FragColor = vec4(uC*g*0.55*uA, 1.0); }`;

const GLOW_FS = /* glsl */`
uniform vec3 uC; uniform float uI;
void main(){ vec2 q=(vUv-0.5)*2.0; float d=length(q);
  float core=exp(-d*d*14.0); float halo=exp(-d*3.2)*0.35;
  float fl=exp(-abs(q.x)*9.0)*exp(-abs(q.y)*70.0)+exp(-abs(q.y)*9.0)*exp(-abs(q.x)*70.0);
  float m=smoothstep(1.0,0.75,d);
  vec3 c=uC*(core*2.4+halo+fl*1.5)+vec3(1.0)*core*core*1.3;
  gl_FragColor=vec4(c*uI*m,1.0); }`;

const FRACTURE_FS = /* glsl */`
uniform float uA, uK; uniform float uSeed; uniform float uHue;
void main(){
  vec2 p = (vUv-0.5)*2.0; float r = length(p);
  if (r > 1.0) discard;
  float jag = vn2(p*6.0+uSeed)*0.28;
  float reach = uK*1.12;
  if (r + jag*0.7 > reach) discard;
  vec2 g = p*5.4 + uSeed; vec2 id=floor(g), f=fract(g);
  float d1=9.0, d2=9.0; vec2 cid=vec2(0.0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 o=vec2(float(x),float(y)); vec2 h=h22(id+o+uSeed);
    float d=length(o+h-f);
    if(d<d1){ d2=d1; d1=d; cid=id+o; } else if(d<d2){ d2=d; }
  }
  float edge = d2-d1;
  float line = 1.0-smoothstep(0.0,0.075,edge);
  float hairline = 1.0-smoothstep(0.0,0.022,edge);
  float ang = atan(p.y,p.x);
  float rad = (1.0-smoothstep(0.0,0.014+0.03*r,abs(fract(ang*1.4324+vn2(vec2(ang*3.0,uSeed))*0.35)-0.5)))*(1.0-smoothstep(0.25,0.95,r));
  float cell = h21(cid+uSeed);
  float hole = step(0.70,cell)*(1.0-smoothstep(0.35,1.0,r*0.9));
  vec3 sc = stoneMix(cell*6.0+uHue);
  float front = smoothstep(reach-0.22, reach, r+jag*0.7);
  vec3 col = sc*(line*1.5+rad*1.6) + vec3(1.0,0.96,1.0)*(hairline*2.6+rad*1.2) + vec3(1.0)*front*line*2.0;
  col += vec3(0.02,0.0,0.07)*hole*0.4;
  float a = clamp(line*0.9+rad*0.9+hole*0.78+hairline,0.0,1.0)*(1.0-smoothstep(0.82,1.0,r))*uA;
  gl_FragColor = vec4(col*a, a);
}`;

const WAVE_FS = /* glsl */`
uniform float uA, uK;
float easeOutK(float u){ float a=1.0-u; return 1.0-a*a*a; }
void main(){
  vec2 p = vP.xy; float r = length(p);
  if (r > 1.0) discard;
  float ang = atan(p.y,p.x);
  float front = easeOutK(uK);
  float d = front - r;
  float lead = smoothstep(0.0,0.012,d)*(1.0-smoothstep(0.012,0.05,d));
  float wake = d>0.0 ? exp(-d*5.2) : 0.0;
  float n = vn2(vec2(ang*15.0, r*22.0 - uTime*3.0));
  wake *= smoothstep(0.12,0.62,n+wake*0.55);
  float bandIdx = floor(d*16.0);
  vec3 sc = stoneMix(bandIdx);
  float bandLvl = 1.0 - fract(d*16.0)*0.55;
  vec3 col = vec3(2.8,2.6,3.0)*lead + sc*wake*bandLvl*1.7;
  float edgeFade = 1.0-smoothstep(0.92,1.0,r);
  gl_FragColor = vec4(col*uA*edgeFade, 1.0);
}`;

const SIGIL_FS = /* glsl */`
uniform float uA;
void main(){
  vec2 p = vP.xy; float r = length(p); if (r>1.0) discard;
  float ang = atan(p.y,p.x);
  float sect = (ang+uTime*0.7)/6.2832*6.0;
  vec3 sc = stoneMix(sect);
  float ring = smoothstep(0.045,0.0,abs(r-0.90)) + smoothstep(0.02,0.0,abs(r-0.80))*0.7;
  float arcs = smoothstep(0.075,0.0,abs(r-0.9));
  float ticks = step(0.5, fract((ang+uTime*0.15)*24.0/6.2832))*smoothstep(0.03,0.0,abs(r-0.96));
  float lines = 0.0;
  for(int k=0;k<6;k++){ float a=float(k)*1.0472+uTime*0.12; vec2 n=vec2(cos(a),sin(a)); lines=max(lines, smoothstep(0.014,0.0,abs(dot(p,n)-0.45))*step(r,0.9)); }
  float inner = smoothstep(0.02,0.0,abs(r-0.18))+smoothstep(0.02,0.0,abs(r-0.45))*0.6;
  float haze = (1.0-smoothstep(0.0,0.8,r))*0.14;
  vec3 col = sc*(arcs*1.8+haze*1.5) + vec3(1.0,0.92,0.7)*(lines*1.5+inner*1.0+ring*0.6) + sc*ticks*2.0;
  float a = uA*(1.0-smoothstep(0.9,1.0,r));
  gl_FragColor = vec4(col*a, 1.0);
}`;

const POINTS_VS = /* glsl */`attribute float aSize; attribute vec3 aCol; varying vec3 vCol;
void main(){ vCol=aCol; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*(330.0/max(1.0,-mv.z)); }`;
const POINTS_FS = /* glsl */`varying vec3 vCol;
void main(){ vec2 q=gl_PointCoord-0.5; float d=max(abs(q.x),abs(q.y)); if(d>0.5) discard; gl_FragColor=vec4(vCol*(1.5+(0.5-d)*2.5),1.0); }`;

// ------------------------------------------------------------------------------------------ helpers
function plane(s: ArtScene, fs: string, uniforms: Record<string, THREE.IUniform>, o?: MatOpts) {
  const m = mat(s, fs, uniforms, o);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), m };
}

/** Cosmic nebula veil: inside-out sphere that darkens the arena and paints the sky. */
export function createNebula(s: ArtScene, radius = 46) {
  const m = mat(s, NEBULA_FS, { uA: { value: 0 } }, { side: THREE.BackSide, premultipliedAlpha: true, blending: THREE.NormalBlending });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 22), m);
  mesh.frustumCulled = false; mesh.renderOrder = -5; mesh.visible = false;
  track(s, mesh, 99);
  return { set: (a: number) => { m.uniforms.uA.value = a; mesh.visible = a > 0.004; mesh.rotation.y += 0.0006; } };
}

/** Black hole with accretion disk, Einstein ring and halo. R is its event-horizon radius in world units. */
export function createSingularity(s: ArtScene) {
  const group = new THREE.Group(); group.visible = false;
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), mat(s, CORE_FS, {}, { transparent: false, depthWrite: true, blending: THREE.NormalBlending }));
  const diskM = mat(s, DISK_FS);
  const disk = new THREE.Mesh(new THREE.RingGeometry(1.35, 3.6, 96, 4), diskM);
  disk.rotation.set(-Math.PI / 2 + 0.95, 0, 0.25);
  const ringP = plane(s, EINSTEIN_FS, {}); ringP.mesh.scale.setScalar(2.5);
  const haloP = plane(s, HALO_FS, { uC: { value: hdr(0x8a4cff, 1.0) } }); haloP.mesh.scale.setScalar(9);
  group.add(haloP.mesh, core, disk, ringP.mesh);
  group.frustumCulled = false;
  track(s, group, 99);
  return {
    group,
    set(pos: THREE.Vector3, R: number, a: number) {
      group.visible = a > 0.01 && R > 0.02;
      group.position.copy(pos); group.scale.setScalar(Math.max(0.001, R));
      diskM.uniforms.uA.value = a; ringP.m.uniforms.uA.value = a; haloP.m.uniforms.uA.value = a;
      ringP.mesh.quaternion.copy(s.g.camera.quaternion); haloP.mesh.quaternion.copy(s.g.camera.quaternion);
    },
  };
}

/** Shattered pane of space: voronoi shards with white-hot edges, coloured per cell, some cells missing (void). */
export function createFracture(s: ArtScene, at: THREE.Vector3, normal: THREE.Vector3 | 'ground', size: number, life: number, delay = 0, hue = 0) {
  const { mesh, m } = plane(s, FRACTURE_FS, { uSeed: { value: Math.random() * 50 }, uHue: { value: hue } }, { blending: THREE.NormalBlending, premultipliedAlpha: true });
  mesh.scale.setScalar(size); mesh.position.copy(at);
  if (normal === 'ground') { mesh.rotation.x = -Math.PI / 2; mesh.position.y = Math.max(0.1, at.y); }
  else mesh.lookAt(at.clone().add(normal));
  mesh.renderOrder = 3;
  track(s, mesh, life, k => {
    const a = 1 - k, t = a * life;
    m.uniforms.uK.value = easeOut(clamp01(t / 0.42));
    m.uniforms.uA.value = (1 - ease(clamp01((a - 0.66) / 0.34))) * ease(clamp01(t / 0.08));
  }, delay);
}

/** Six-colour galactic shock disc with a bright leading edge and a banded, torn wake. */
export function createWaveDisc(s: ArtScene, at: THREE.Vector3, r1: number, life: number, delay = 0) {
  const { mesh, m } = plane(s, WAVE_FS, {});
  mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(Math.max(0.12, at.y)); mesh.scale.setScalar(r1); mesh.renderOrder = 4;
  track(s, mesh, life, k => { const a = 1 - k; m.uniforms.uK.value = a; m.uniforms.uA.value = 1 - ease(clamp01((a - 0.55) / 0.45)); }, delay);
}

export function createSigil(s: ArtScene, at: THREE.Vector3, r: number, life: number, delay = 0) {
  const { mesh, m } = plane(s, SIGIL_FS, {});
  mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(0.1); mesh.scale.setScalar(r); mesh.renderOrder = 2;
  track(s, mesh, life, k => { const a = 1 - k, t = a * life; m.uniforms.uA.value = ease(clamp01(t / 0.5)) * (1 - ease(clamp01((a - 0.8) / 0.2))); }, delay);
}

// ------------------------------------------------------------------------------------------ Gauntlet + streams + lightning
export const IGNITE_AT = (i: number) => 0.18 + i * 0.17;
const STREAM_N = 56, NB = 12, SEG = 9;
const Z = new THREE.Vector3(0, 0, 1), UPV = new THREE.Vector3(0, 1, 0);

export class InfinityRig {
  readonly gems: THREE.Mesh[] = []; private gemMats: THREE.MeshBasicMaterial[] = [];
  readonly gauntlet = new THREE.Group();
  private root = new THREE.Group();
  private glows: { mesh: THREE.Mesh; m: THREE.ShaderMaterial }[] = [];
  private pts: THREE.Points; private pPos: Float32Array; private pSize: Float32Array; private pCol: Float32Array;
  private bolts: THREE.InstancedMesh; private noise: THREE.Vector3[][] = []; private rerolled = -1; private targets: THREE.Vector3[] = [];
  private hand: THREE.Object3D; private j: Record<string, THREE.Object3D>;
  /** 0..1 braided arm lightning; discharge 0..1 arcs; overload 0..1+ white flare; stream 0..1 flow intensity */
  dim = 1; bolt = 0; discharge = 0; overload = 0; stream = 0; streamPull = 0; level = [0, 0, 0, 0, 0, 0];
  private tmp = new THREE.Vector3();
  private q = new THREE.Quaternion(); private mtx = new THREE.Matrix4(); private sv = new THREE.Vector3();
  private ignited = [false, false, false, false, false, false];
  onIgnite?: (i: number, pos: THREE.Vector3) => void;
  private far: THREE.Vector3[] = [];

  constructor(private s: ArtScene) {
    this.j = s.c.m.rig.j as unknown as Record<string, THREE.Object3D>; this.hand = this.j.handL;
    // ---- the gauntlet (hand-local space; the rig hangs the hand along −Y)
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0ab2c, emissive: 0x4a2c00, emissiveIntensity: 0.7, metalness: 0.55, roughness: 0.38, flatShading: true });
    const goldD = new THREE.MeshStandardMaterial({ color: 0x9a6a14, emissive: 0x2a1600, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.5, flatShading: true });
    const blue = new THREE.MeshStandardMaterial({ color: 0x1d3a8a, emissive: 0x0a1a50, emissiveIntensity: 0.8, flatShading: true });
    const bx = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); this.gauntlet.add(b); return b; };
    bx(0.4, 0.30, 0.4, gold, 0, 0.10, 0);
    bx(0.44, 0.07, 0.44, goldD, 0, 0.26, 0);
    bx(0.46, 0.05, 0.46, blue, 0, 0.0, 0);
    bx(0.37, 0.30, 0.37, gold, 0, -0.14, 0);
    bx(0.39, 0.05, 0.39, goldD, 0, -0.30, 0);
    for (let i = 0; i < 4; i++) bx(0.075, 0.1, 0.1, goldD, -0.12 + i * 0.08, -0.04, 0.2);
    bx(0.1, 0.09, 0.2, goldD, 0.2, -0.1, 0.06);
    bx(0.12, 0.12, 0.1, goldD, 0.0, -0.14, -0.2);
    const mk = (i: number, x: number, y: number, z: number, sc: number) => {
      const mt = new THREE.MeshBasicMaterial({ color: hdr(STONE_COLORS[i], 0.2) });
      const g = new THREE.Mesh(new THREE.OctahedronGeometry(0.052 * sc, 0), mt); g.position.set(x, y, z); this.gauntlet.add(g);
      this.gems[i] = g; this.gemMats[i] = mt;
    };
    mk(0, -0.12, -0.04, 0.235, 1); mk(1, -0.04, -0.04, 0.235, 1); mk(2, 0.04, -0.04, 0.235, 1); mk(3, 0.12, -0.04, 0.235, 1);
    mk(4, 0.0, -0.14, -0.245, 1.35); mk(5, 0.245, -0.1, 0.06, 1.2);
    this.hand.add(this.gauntlet);

    // ---- glows (world-space billboards)
    for (let i = 0; i < 6; i++) {
      const p = plane(s, GLOW_FS, { uC: { value: hdr(STONE_COLORS[i], 1) }, uI: { value: 0 } });
      p.mesh.renderOrder = 8; p.mesh.frustumCulled = false; this.root.add(p.mesh); this.glows.push({ mesh: p.mesh, m: p.m });
    }
    // ---- six spiral streams
    const n = STREAM_N * 6; this.pPos = new Float32Array(n * 3); this.pSize = new Float32Array(n); this.pCol = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.pSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aCol', new THREE.BufferAttribute(this.pCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.pts = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: POINTS_VS, fragmentShader: POINTS_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 9; this.root.add(this.pts);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.5;
      this.far.push(new THREE.Vector3(Math.cos(a) * 14, 7 + 3.5 * Math.sin(a * 1.7 + 0.6), Math.sin(a) * 14));
    }
    // ---- bolts
    this.bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), NB * SEG * 2);
    this.bolts.frustumCulled = false; this.bolts.renderOrder = 10;
    const col = new THREE.Color();
    for (let b = 0; b < NB; b++) {
      for (let k = 0; k < SEG; k++) {
        this.bolts.setColorAt(b * SEG + k, col.copy(hdr(STONE_COLORS[b % 6], 2.6)));
        this.bolts.setColorAt(NB * SEG + b * SEG + k, col.setRGB(3.4, 3.2, 3.6));
        this.bolts.setMatrixAt(b * SEG + k, this.mtx.makeScale(0, 0, 0));
        this.bolts.setMatrixAt(NB * SEG + b * SEG + k, this.mtx.makeScale(0, 0, 0));
      }
      this.noise.push(Array.from({ length: SEG + 1 }, () => new THREE.Vector3())); this.targets.push(new THREE.Vector3());
    }
    this.bolts.instanceColor!.needsUpdate = true;
    this.root.add(this.bolts);
    this.root.frustumCulled = false;
    s.vfx.attach(this.root, 99, () => undefined);
  }

  gemWorld(i: number, out = new THREE.Vector3()) { return this.gems[i].getWorldPosition(out); }
  handWorld(out = new THREE.Vector3()) { return this.hand.getWorldPosition(out); }
  detach() {
    this.hand.remove(this.gauntlet);
    this.gauntlet.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }

  update(t: number) {
    const cam = this.s.g.camera, org = this.s.origin;
    this.s.c.root.updateMatrixWorld(true);
    // ---- gems & glows
    for (let i = 0; i < 6; i++) {
      const lv = this.level[i] = ease(clamp01((t - IGNITE_AT(i)) / 0.38));
      const gp = this.gemWorld(i, this.tmp);
      if (lv > 0.02 && !this.ignited[i]) { this.ignited[i] = true; this.onIgnite?.(i, gp.clone()); }
      const pulse = 0.82 + 0.28 * Math.sin(t * (7 + i) + i * 1.3);
      const bright = (lv * pulse + this.overload * 1.5) * this.dim;
      this.gemMats[i].color.copy(hdr(STONE_COLORS[i], 0.15 + 2.6 * bright));
      if (this.overload > 0.5) this.gemMats[i].color.lerp(hdr(0xffffff, 3.5), clamp01(this.overload - 0.5));
      const g = this.glows[i];
      g.mesh.position.copy(gp); g.mesh.quaternion.copy(cam.quaternion);
      g.mesh.scale.setScalar(0.1 + 0.2 * bright + 0.22 * this.overload);
      g.m.uniforms.uI.value = (lv * (0.45 + 0.8 * pulse) + this.overload * 1.1) * this.dim;
      this.gems[i].scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(clamp01((t - IGNITE_AT(i)) / 0.38) * Math.PI)) + this.overload * 0.4);
    }
    // ---- streams
    let pi = 0;
    const farP = new THREE.Vector3(), gem = new THREE.Vector3(), dir = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3();
    for (let i = 0; i < 6; i++) {
      this.gemWorld(i, gem); farP.copy(this.far[i]).add(org); farP.x += (gem.x - org.x) * 0.0;
      dir.copy(gem).sub(farP); const len = dir.length(); dir.divideScalar(len);
      b1.crossVectors(dir, UPV).normalize(); b2.crossVectors(dir, b1);
      const intensity = this.stream * this.level[i];
      const col = hdr(STONE_COLORS[i], 1);
      for (let j = 0; j < STREAM_N; j++, pi++) {
        const u = (t * (0.42 + 0.35 * this.streamPull) + j / STREAM_N + i * 0.17) % 1;
        const e = Math.pow(u, 1.9 + this.streamPull);
        const rho = 1.25 * Math.pow(1 - e, 1.35) * (0.5 + 0.5 * Math.sin(i + j));
        const th = u * 13 + i * 1.05 + t * 1.2, ct = Math.cos(th) * rho, st = Math.sin(th) * rho;
        this.pPos[pi * 3] = farP.x + dir.x * len * e + b1.x * ct + b2.x * st;
        this.pPos[pi * 3 + 1] = farP.y + dir.y * len * e + b1.y * ct + b2.y * st;
        this.pPos[pi * 3 + 2] = farP.z + dir.z * len * e + b1.z * ct + b2.z * st;
        const fade = ease(clamp01(u / 0.1)) * ease(clamp01((1 - u) / 0.06));
        this.pSize[pi] = (0.05 + 0.22 * e * e + (j % 7 === 0 ? 0.08 : 0)) * intensity * fade;
        const k = 0.5 + 1.4 * e; this.pCol[pi * 3] = col.r * k; this.pCol[pi * 3 + 1] = col.g * k; this.pCol[pi * 3 + 2] = col.b * k;
      }
    }
    (this.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.pts.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.pts.geometry.attributes.aCol as THREE.BufferAttribute).needsUpdate = true;
    // ---- bolts (braided along the arm, discharge arcs off the stones)
    const frame = Math.floor(t * 22);
    if (frame !== this.rerolled) {
      this.rerolled = frame;
      for (let b = 0; b < NB; b++) {
        for (const v of this.noise[b]) v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1));
        if (b >= 6) this.targets[b].set(rnd(-1, 1), rnd(-0.55, 0.9), rnd(-1, 1)).normalize().multiplyScalar(rnd(3, 8));
      }
    }
    const P0 = this.j.armL.getWorldPosition(new THREE.Vector3()), P1 = this.j.elbowL.getWorldPosition(new THREE.Vector3());
    const P2 = new THREE.Vector3(), start = new THREE.Vector3(), end = new THREE.Vector3(), axis = new THREE.Vector3();
    const u1 = new THREE.Vector3(), u2 = new THREE.Vector3(), prev = new THREE.Vector3(), cur = new THREE.Vector3(), dv = new THREE.Vector3(), mid = new THREE.Vector3();
    for (let b = 0; b < NB; b++) {
      const arm = b < 6, i = b % 6;
      const amt = arm ? this.bolt : this.discharge * (0.55 + 0.45 * this.level[i]);
      this.gemWorld(i, P2);
      if (arm) { start.copy(P0); end.copy(P2); } else { start.copy(P2); end.copy(P2).addScaledVector(this.targets[b], amt); }
      axis.copy(end).sub(start); const L = Math.max(1e-4, axis.length()); axis.divideScalar(L);
      u1.crossVectors(axis, this.sv.set(0.3, 1, 0.2)).normalize(); u2.crossVectors(axis, u1);
      for (let k = 0; k <= SEG; k++) {
        const sN = k / SEG;
        if (arm) { if (sN < 0.5) cur.lerpVectors(P0, P1, sN * 2); else cur.lerpVectors(P1, P2, (sN - 0.5) * 2); } else cur.lerpVectors(start, end, sN);
        const amp = (arm ? 0.14 + 0.1 * this.level[i] : 0.45) * Math.pow(Math.sin(Math.PI * sN), 0.6);
        const n = this.noise[b][k], br = arm ? 0.11 : 0;
        cur.addScaledVector(u1, n.x * amp + Math.cos(i * 1.0472 + sN * 5) * br).addScaledVector(u2, n.y * amp + Math.sin(i * 1.0472 + sN * 5) * br).addScaledVector(axis, n.z * amp * 0.25);
        if (k > 0) {
          dv.copy(cur).sub(prev); const l = dv.length(); const vis = amt > 0.02 && l > 1e-4;
          const w = vis ? (arm ? 0.05 + 0.03 * this.level[i] : 0.07) * (0.6 + 0.6 * Math.min(1.2, amt)) : 0;
          this.q.setFromUnitVectors(Z, vis ? dv.divideScalar(l) : Z);
          mid.copy(prev).add(cur).multiplyScalar(0.5);
          this.mtx.compose(mid, this.q, this.sv.set(w, w, vis ? l * 1.02 : 0)); this.bolts.setMatrixAt(b * SEG + k - 1, this.mtx);
          this.mtx.compose(mid, this.q, this.sv.set(w * 0.38, w * 0.38, vis ? l * 1.02 : 0)); this.bolts.setMatrixAt(NB * SEG + b * SEG + k - 1, this.mtx);
        }
        prev.copy(cur);
      }
    }
    this.bolts.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------------------------ rock field (tiny N-body)
export class RockField {
  private mesh: THREE.InstancedMesh; private n = 84;
  private pos: THREE.Vector3[] = []; private vel: THREE.Vector3[] = []; private q: THREE.Quaternion[] = []; private spin: THREE.Vector3[] = [];
  private sc: number[] = []; private lift: number[] = []; private lifted: boolean[] = []; private blasted: boolean[] = [];
  private m = new THREE.Matrix4(); private tmp = new THREE.Vector3(); private qq = new THREE.Quaternion(); private sv = new THREE.Vector3();
  constructor(private s: ArtScene) {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x6a6078, emissive: 0x1a0c34, emissiveIntensity: 0.8, flatShading: true, roughness: 0.85 }), this.n);
    this.mesh.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      const r = 2.5 + Math.pow(Math.random(), 0.8) * 21, a = Math.random() * Math.PI * 2;
      const p = new THREE.Vector3(s.origin.x + Math.cos(a) * r, 0.25, s.origin.z + Math.sin(a) * r);
      const lim = s.g.world.limit - 2, rr = Math.hypot(p.x, p.z); if (rr > lim) { p.x *= lim / rr; p.z *= lim / rr; }
      this.pos.push(p); this.vel.push(new THREE.Vector3()); this.q.push(new THREE.Quaternion().random());
      this.spin.push(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(rnd(1, 4)));
      this.sc.push(rnd(0.22, 0.85)); this.lift.push(1.5 + r * 0.045 + Math.random() * 0.4); this.lifted.push(false); this.blasted.push(false);
      const g = rnd(0.7, 1.25); this.mesh.setColorAt(i, col.setRGB(g, g * 0.95, g * 1.08));
    }
    track(s, this.mesh, 99);
  }
  /** pull: gravitational strength (0 = off); every rock turns ballistic at boomAt and shrinks away after endAt */
  update(t: number, dt: number, hole: THREE.Vector3, pull: number, boomAt: number, endAt: number) {
    const sub = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / sub, orig = this.s.origin;
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i], v = this.vel[i];
      for (let k = 0; k < sub; k++) {
        if (t >= boomAt) {
          if (!this.blasted[i]) {
            this.blasted[i] = true;
            this.tmp.copy(p).sub(orig).setY(0); if (this.tmp.lengthSq() < 0.01) this.tmp.set(rnd(-1, 1), 0, rnd(-1, 1)); this.tmp.normalize();
            v.copy(this.tmp).multiplyScalar(rnd(16, 40)); v.x += rnd(-3, 3); v.y = rnd(6, 16); v.z += rnd(-3, 3);
            this.spin[i].multiplyScalar(2.5);
          }
          v.y -= 26 * h; p.addScaledVector(v, h);
          const floor = this.sc[i] * 0.55;
          if (p.y < floor) { p.y = floor; v.y = Math.abs(v.y) * 0.3; v.x *= 0.72; v.z *= 0.72; this.spin[i].multiplyScalar(0.8); }
        } else if (t >= this.lift[i]) {
          if (!this.lifted[i]) { this.lifted[i] = true; v.set(rnd(-0.8, 0.8), rnd(4, 8), rnd(-0.8, 0.8)); }
          this.tmp.copy(hole).sub(p); const r2 = this.tmp.lengthSq(), r = Math.sqrt(r2);
          this.tmp.divideScalar(Math.max(r, 0.001));
          v.addScaledVector(this.tmp, ((60 * pull) / (r2 + 9)) * h);
          const sw = 7.5 * pull * h * Math.min(1, r / 6);
          v.x += -this.tmp.z * sw; v.z += this.tmp.x * sw;
          v.multiplyScalar(Math.exp(-0.5 * h));
          const sp = v.length(); if (sp > 26) v.multiplyScalar(26 / sp);
          p.addScaledVector(v, h);
        } else {
          p.y = 0.25 + Math.max(0, Math.sin(t * 38 + i) * 0.03) * Math.min(1, Math.max(0, (t - 0.8) * 0.8));
        }
      }
      this.qq.set(this.spin[i].x * dt * 0.5, this.spin[i].y * dt * 0.5, this.spin[i].z * dt * 0.5, 1).normalize();
      this.q[i].multiply(this.qq);
      const sc = this.sc[i] * (t > endAt ? clamp01(1 - (t - endAt) / 0.5) : 1);
      this.m.compose(p, this.q[i], this.sv.set(sc, sc, sc));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
