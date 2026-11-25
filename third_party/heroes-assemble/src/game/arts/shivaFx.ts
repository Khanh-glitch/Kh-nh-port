import * as THREE from 'three';
import type { ArtScene } from './director';
import type { Player } from '../player';
import type { ShivaModel } from '../shivaModel';

/**
 * SHIVA · TANDAVA — procedural VFX kit.
 *
 * Every layer is a hand-authored shader in the project's stylised 3D pixel-art language: UV/world quantisation,
 * a 6-step "Agni" heat ramp (cosmic violet → crimson → Agni orange → gold → white-hot), dark ink outlines on the
 * normal-blended layers and HDR cores (> 1.0) that only the hot centre blooms.
 *
 *   Prabhamandala   flame halo behind the god (sacred geometry + S-curved Indian flame tongues)
 *   Trinetra        the third eye opening, with flame lashes
 *   Trishula        three prong-streams converging into an Agni orb
 *   Netra beam      flame-tongue ray with twin Agni serpents (Nāga helix)
 *   Samsara rings   inscribed rings of fire turning around the body
 *   Yantra          Sri-Yantra mandala burning into the ground
 *   Agni vortex     twisting fire tornado that erodes into Vibhuti ash at the crown
 *   Pralaya wave    shock front with real inertia (exponential deceleration shared with the ash particles)
 *   Ash figure      the foe turns to burning stone-ash and is carried away
 *   Virat spectre   giant dance afterimages of the god
 */
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
export const ease = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

export const AGNI = { deep: 0x3a0f6e, red: 0xb0200c, fire: 0xff6a1a, gold: 0xffd060, hot: 0xfff0c8, ash: 0x9fb4ff };

const GL = /* glsl */`
uniform float uT; uniform float uA;
const float PI = 3.14159265; const float TAU = 6.2831853;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.07+11.3; a*=0.5; } return s; }
// 6-step Agni ramp: cosmic violet / crimson / orange / gold / white-hot (flat bands, pixel-art style)
vec3 agni(float h){
  h = floor(clamp(h,0.0,1.0)*5.0+0.5)/5.0;
  vec3 c = mix(vec3(0.10,0.03,0.27), vec3(0.62,0.07,0.06), smoothstep(0.0,0.2,h));
  c = mix(c, vec3(1.00,0.30,0.04), smoothstep(0.2,0.4,h));
  c = mix(c, vec3(1.00,0.56,0.08), smoothstep(0.4,0.6,h));
  c = mix(c, vec3(1.00,0.82,0.30), smoothstep(0.6,0.8,h));
  c = mix(c, vec3(1.00,0.97,0.86), smoothstep(0.8,1.0,h));
  return c;
}
float triLine(vec2 p, float R, float phi){ float d=-1e3; for(int i=0;i<3;i++){ float an=phi+float(i)*2.0943951; d=max(d,dot(p,vec2(cos(an),sin(an)))); } return abs(d-R*0.5); }
`;
const VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;

// ------------------------------------------------------------------ Prabhamandala
const HALO_FS = /* glsl */`varying vec2 vUv; uniform float uOpen, uSpin, uBright;
float flame(float r, float th, float N, float r0, float r1, float seed, float curl, out float heat){
  float y=(r-r0)/(r1-r0);
  float u=(th+y*curl)/TAU*N+seed; float i=floor(u), x=fract(u)-0.5; float mi=mod(i,N);
  float hh=0.5+0.5*h21(vec2(mi,seed*7.0+1.0)); hh*=0.86+0.14*sin(uT*6.5+mi*1.9+seed*3.0);
  float xc=0.22*sin(y*5.0+mi*1.3+uT*2.2)*y; float w=0.5*pow(max(0.0,1.0-y/hh),0.7);
  float m=min(w-abs(x-xc),(hh-y)*0.6);
  heat=clamp((1.0-y/hh)*0.95+(w-abs(x-xc))*0.9-0.05,0.0,1.0);
  return y<-0.02?-1.0:m;
}
void main(){
  vec2 p=(vUv-0.5)*2.0; p=floor(p*72.0+0.5)/72.0; p/=max(uOpen,0.001);
  float r=length(p); if(r>1.14) discard;
  float th=atan(p.y,p.x);
  vec3 col=vec3(0.0); float a=0.0;
  // cosmic sky disc inside the halo (frames the silhouette) with twinkling stars
  if(r<0.5){ a=0.34; col=mix(vec3(0.05,0.02,0.16),vec3(0.14,0.06,0.34),r*2.0);
    float sid=h21(floor(p*54.0)); float st=step(0.986,sid)*(0.5+0.5*sin(uT*5.0+sid*30.0)); col+=vec3(0.7,0.8,1.0)*st*2.2; a=max(a,st*0.9); }
  // shatkona (two interlocked triangles) — sacred geometry, slowly counter-rotating
  if(r<0.49){ float l=min(triLine(p,0.44,uSpin*0.2+1.5708),triLine(p,0.44,uSpin*0.2-1.5708)); if(l<0.009){ col=agni(0.9)*1.7; a=0.95; }
    if(abs(r-0.22)<0.006){ col=agni(0.7)*1.3; a=0.8; } }
  float glow=exp(-pow((r-0.82)*3.2,2.0)); if(a<0.01){ col=vec3(0.50,0.16,0.36); a=glow*0.32; }
  // back flames (deep crimson / violet), then front flames (gold-orange), each with an ink outline
  float hb; float mb=flame(r,th-uSpin*0.35,28.0,0.70,1.05,0.5,-0.9,hb);
  if(mb>-0.07 && r>0.69){ if(mb>0.0){ col=agni(hb*0.55)*(0.7+1.2*hb); a=0.95; } else { col=vec3(0.04,0.01,0.10); a=0.78; } }
  float hf; float mf=flame(r,th+uSpin*0.25,24.0,0.70,0.99,0.0,0.9,hf);
  if(mf>-0.06 && r>0.69){ if(mf>0.0){ col=agni(hf)*(0.55+1.55*hf); a=1.0; } else { col=vec3(0.05,0.01,0.10); a=0.9; } }
  // bead ring
  if(r>0.52&&r<0.58){ col=vec3(0.06,0.02,0.10); a=0.92; vec2 cell=vec2(fract((th+uSpin*0.6)/TAU*44.0)-0.5,(r-0.55)/0.03); if(length(cell*vec2(1.0,0.8))<0.38) col=agni(0.85)*1.7; }
  // lotus petal ring
  if(r>=0.58&&r<0.70){ col=vec3(0.07,0.02,0.12); a=0.96; float ph=fract((th-uSpin*0.3)/TAU*16.0)-0.5; float t=(r-0.58)/0.12; float pw=0.46*sin(PI*pow(clamp(t,0.0,1.0),0.8));
    if(abs(ph)<pw){ col=mix(agni(0.5),agni(0.8),t)*(0.9+0.6*t); a=1.0; if(abs(ph)>pw-0.07) col=agni(1.0)*2.0; } }
  float rl=min(min(abs(r-0.5),abs(r-0.58)),abs(r-0.70)); if(rl<0.008&&r>0.45&&r<0.72){ col=agni(1.0)*2.2; a=1.0; }
  a*=uA*smoothstep(1.14,0.98,r); if(a<0.02) discard;
  gl_FragColor=vec4(col*uBright,a);
}`;

// ------------------------------------------------------------------ Trinetra
const EYE_FS = /* glsl */`varying vec2 vUv; uniform float uOpen, uBright;
void main(){
  vec2 p=(vUv-0.5)*2.0; p=floor(p*64.0+0.5)/64.0;
  vec2 e=vec2(p.x*1.7,p.y*0.9); float er=length(e); float ang=atan(e.x,e.y);
  float n=fbm(vec2(cos(ang)*2.0+er*3.0-uT*6.5, sin(ang)*2.0+uT*1.3));
  float heat=((1.0-er)*1.5+n*0.6-0.55)*(0.25+0.75*uOpen);
  vec3 col=vec3(0.0); float a=0.0;
  if(heat>0.0){ col=agni(heat*0.95)*(0.55+1.55*heat); a=1.0; }
  float ray=pow(abs(sin(ang*7.0+n*2.5)),8.0)*smoothstep(1.0,0.15,er)*uOpen; col+=agni(0.85)*ray*1.3; a=max(a,ray);
  float yy=p.y/0.66; float w=uOpen*0.32*pow(max(0.0,1.0-yy*yy),0.8);
  if(abs(yy)<1.0 && w>0.004){
    if(abs(p.x)<w){ float k=1.0-abs(p.x)/w; col=mix(vec3(1.0,0.32,0.05),vec3(1.0,0.9,0.6),k)*2.1; if(abs(p.x)<w*0.26) col=vec3(3.2,3.0,2.6); a=1.0; }
    else if(abs(p.x)<w+0.03){ col=agni(1.0)*2.6; a=1.0; }
  }
  gl_FragColor=vec4(col*a*uA*uBright,1.0);
}`;

// ------------------------------------------------------------------ flame glow (prong tips)
const SPRITE_FS = /* glsl */`varying vec2 vUv; uniform float uBright;
void main(){ vec2 p=(vUv-0.5)*2.0; p=floor(p*40.0+0.5)/40.0; vec2 q=vec2(p.x*1.5,p.y*0.8-0.12); float d=length(q);
  float n=fbm(vec2(p.x*2.5,p.y*2.0-uT*7.5)); float heat=(1.0-d)*1.45+n*0.55-0.42-max(0.0,-p.y)*0.45; if(heat<=0.0) discard;
  gl_FragColor=vec4(agni(heat)*(0.55+1.55*heat)*uA*uBright,1.0); }`;

// ------------------------------------------------------------------ Agni orb
const ORB_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uBright;
void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float n=fbm(vN.xz*3.0+vec2(vN.y*2.0+uT*3.0,-uT*2.2));
  float heat=f*0.9+n*0.45-0.1; vec3 c=agni(heat)*(0.55+1.55*heat); gl_FragColor=vec4(c*uA*uBright,1.0); }`;

// ------------------------------------------------------------------ flame beam (vertex-wobbled silhouette)
const BEAM_VS = /* glsl */`uniform float uT,uLen,uW,uProg,uWob; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY; varying float vAng;
void main(){ vUv=uv; float y=position.y; vY=y*uLen*uProg; vAng=atan(position.z,position.x);
  float taper=smoothstep(0.0,0.025,y)*(0.7+0.3*smoothstep(1.0,0.6,y));
  float wob=1.0+uWob*(0.30*sin(vY*1.15-uT*17.0+vAng*2.0)+0.15*sin(vY*2.7-uT*26.0-vAng*3.0));
  vec3 p=vec3(position.x*uW*wob*taper, y*uLen*uProg, position.z*uW*wob*taper);
  vec4 w=modelMatrix*vec4(p,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const BEAM_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY; varying float vAng; uniform float uBright,uEdge,uMode; uniform vec3 uTint;
void main(){ float f=abs(dot(normalize(vN),normalize(vV)));
  float n=fbm(vec2(cos(vAng)*1.6+vY*0.35-uT*8.0, sin(vAng)*1.6-vY*0.2+uT*1.7));
  float lick=fbm(vec2(vY*0.55-uT*11.0, n*3.0));
  float heat=f*0.9+n*0.45+lick*0.25-0.2; if(n<uEdge-f*0.55) discard;
  vec3 c=agni(heat)*(0.55+1.55*heat); c=mix(c,c*uTint,uMode);
  gl_FragColor=vec4(c*uBright*uA*smoothstep(0.0,2.0,vY+0.4),1.0); }`;

// ------------------------------------------------------------------ flame tube (serpents / prong streams)
const TUBE_VS = /* glsl */`uniform float uT,uRad,uProg; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv=uv; float u=uv.x; vec3 cen=position-normal*uRad; float k=pow(sin(PI*clamp(u,0.0,1.0)),0.55)*step(u,uProg)*(1.0+0.22*sin(u*38.0-uT*22.0));
  vec3 p=cen+normal*uRad*k; vec4 w=modelMatrix*vec4(p,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`.replace('PI*clamp', '3.14159265*clamp');
const TUBE_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uBright,uSpd,uLen;
void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float n=fbm(vec2(vUv.x*uLen*0.8-uT*uSpd, vUv.y*6.0));
  float heat=f*0.8+n*0.5-0.05; if(n+f*0.3<0.36) discard; gl_FragColor=vec4(agni(heat)*(0.55+1.55*heat)*uBright*uA,1.0); }`;

// ------------------------------------------------------------------ Samsara ring (inscribed band + flame crown)
const RING_FS = /* glsl */`varying vec2 vUv; uniform float uSpin,uBright,uN,uH;
void main(){ vec2 uv=vec2(fract(vUv.x+uSpin),vUv.y); float u=uv.x*uN; float i=floor(u), x=fract(u)-0.5; float mi=mod(i,uN); float y=uv.y;
  vec3 c=vec3(0.0); float a=0.0;
  float hh=0.45+0.55*h21(vec2(mi,3.0)); hh*=0.9+0.1*sin(uT*7.0+mi*2.0);
  float yy=(y-0.36)/0.64; float xc=0.2*sin(yy*5.0+mi+uT*2.0)*yy; float w=0.5*pow(max(0.0,1.0-yy/hh),0.7); float d=abs(x-xc);
  if(yy>-0.03 && yy<hh+0.03 && d<w+0.07){ if(yy>0.0&&yy<hh&&d<w){ float heat=clamp((1.0-yy/hh)*0.9+(w-d)*0.9,0.0,1.0); c=agni(heat)*(0.9+2.2*heat); a=1.0; } else { c=vec3(0.05,0.01,0.1); a=0.85; } }
  if(y<0.36 && y>0.05){ c=vec3(0.05,0.02,0.10); a=0.88; vec2 g=vec2(uv.x*uN*3.0,y*10.0); float b=step(0.55,h21(floor(g)));
    if(b>0.5&&fract(g.y)>0.2&&fract(g.y)<0.8&&fract(g.x)>0.15&&fract(g.x)<0.85) c=agni(0.85)*1.7; }
  if(abs(y-0.06)<0.016||abs(y-0.36)<0.016){ c=agni(1.0)*2.2; a=1.0; }
  a*=uA; if(a<0.02) discard; gl_FragColor=vec4(c*uBright,a); }`;

// ------------------------------------------------------------------ Sri-Yantra on the ground
const YANTRA_FS = /* glsl */`varying vec2 vUv; uniform float uReveal,uBright,uSpin;
void main(){ vec2 p=(vUv-0.5)*2.0; p=floor(p*96.0+0.5)/96.0; float r=length(p); if(r>1.0||r>uReveal) discard;
  float th=atan(p.y,p.x); float front=smoothstep(uReveal-0.14,uReveal,r);
  vec3 c=vec3(0.0); float a=0.0;
  float f0=fbm(p*3.0+uT*0.3); c=agni(0.2+f0*0.35)*0.5; a=0.35*(1.0-r);
  // petals: 8 inner, 16 outer
  for(int L=0;L<2;L++){ float n=L==0?8.0:16.0; float r0=L==0?0.64:0.78; float r1=L==0?0.78:0.91; if(r>r0&&r<r1){ float ph=fract((th+uSpin*(L==0?0.15:-0.15))/TAU*n)-0.5; float t=(r-r0)/(r1-r0); float pw=0.5*sin(PI*t); if(abs(abs(ph)-pw)<0.06&&abs(ph)<pw+0.06){ c=agni(0.75)*1.5; a=1.0; } } }
  float rl=min(min(abs(r-0.98),abs(r-0.92)),abs(r-0.63)); if(rl<0.011){ c=agni(0.85)*1.6; a=1.0; }
  for(int k=0;k<9;k++){ float R=0.60-float(k)*0.055; float up=mod(float(k),2.0)<0.5?1.0:-1.0; if(triLine(p,R,up*1.5708+uSpin*0.08*up)<0.0085){ c=agni(0.9)*1.9; a=1.0; } }
  if(r<0.035){ c=vec3(3.2,2.8,2.0); a=1.0; }
  float cr=abs(fbm(p*4.5+vec2(0.0,uT*0.2))-0.5); if(cr<0.016+0.02*front&&r>0.1){ c=agni(0.55+0.45*h21(floor(p*40.0)))*1.6; a=1.0; }
  gl_FragColor=vec4(c*a*uA*uBright*(1.0+front*0.9),1.0); }`;

// ------------------------------------------------------------------ pralaya heat disc (front + trailing heat)
const HEAT_FS = /* glsl */`varying vec2 vUv; uniform float uThick,uBright;
void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); if(r>0.97) discard; float th=atan(p.y,p.x); float d=0.94-r; if(d<0.0) discard;
  float n=fbm(vec2(cos(th)*3.0+r*8.0, sin(th)*3.0-uT*2.0)); float tail=1.0-d/uThick; if(tail<0.0) discard; if(tail-n*0.55<0.0) discard;
  float heat=tail*0.7+n*0.3+step(d,0.014)*0.6; gl_FragColor=vec4(agni(heat)*(0.55+1.55*heat)*uA*uBright,1.0); }`;

// ------------------------------------------------------------------ Agni vortex
const VORTEX_VS = /* glsl */`uniform float uT,uH,uR0,uR1,uTwist,uProg,uDir; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vUv=uv; float y=uv.y; vY=y; float rad=mix(uR0,uR1,pow(y,1.5))*(1.0+0.12*sin(y*9.0-uT*5.0*uDir));
  float ang=atan(position.z,position.x)+uDir*(y*uTwist+uT*2.5);
  vec3 p=vec3(cos(ang)*rad,y*uH*uProg,sin(ang)*rad); vec4 w=modelMatrix*vec4(p,1.0);
  vN=normalize(mat3(modelMatrix)*vec3(cos(ang),0.3,sin(ang))); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const VORTEX_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY; uniform float uBright,uArms,uDir,uErode;
void main(){ float a=vUv.x*TAU; float arm=0.5+0.5*sin(a*uArms+vY*8.0*uDir-uT*6.0*uDir);
  float n=fbm(vec2(cos(a)*2.0, sin(a)*2.0+vY*3.0-uT*5.0)); float body=arm*0.6+n*0.6; float thr=uErode+vY*0.5; if(body<thr) discard;
  float f=abs(dot(normalize(vN),normalize(vV))); float heat=(1.0-vY)*0.5+n*0.3+arm*0.15+f*0.05;
  vec3 c=agni(heat)*(0.55+1.55*heat); c=mix(c,vec3(0.55,0.68,1.1)*(0.9+0.8*n),smoothstep(0.5,1.0,vY)*0.7);
  c*=smoothstep(0.0,0.05,vY)*0.9+0.1; gl_FragColor=vec4(c*uBright*uA,1.0); }`;

// ------------------------------------------------------------------ ash figure (the foe dissolving)
const ASH_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uDis,uBase;
void main(){ float h=clamp((vW.y-uBase)/2.4,0.0,1.0); float n=fbm(vW.xz*2.6+vW.y*3.4); float d=(1.0-h)*0.5+n*0.5; if(d<uDis) discard;
  float edge=smoothstep(uDis+0.09,uDis,d); vec3 L=normalize(vec3(0.4,0.8,0.5)); float lam=floor(max(dot(normalize(vN),L),0.0)*3.0+0.5)/3.0;
  vec3 base=mix(vec3(0.10,0.07,0.07),vec3(0.55,0.60,0.78),n)*(0.45+0.7*lam);
  float crack=step(abs(fbm(vW.xz*5.0+vW.y*4.0)-0.5),0.03); vec3 c=base+agni(0.55+crack*0.3)*crack*1.5;
  c=mix(c,agni(0.7+0.3*h21(floor(vW.xz*8.0+vW.y*8.0)))*2.4,edge); gl_FragColor=vec4(c,1.0); }`;

// ------------------------------------------------------------------ virat spectre (giant dance afterimage)
const SPECTRE_FS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uOp;
void main(){ float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.3); float n=fbm(vec2(vW.x*0.5+vW.z*0.5, vW.y*0.45-uT*3.5));
  float heat=f*0.8+n*0.55-0.22; if(heat<0.12) discard; gl_FragColor=vec4(agni(heat)*(0.5+1.8*heat)*uA*uOp,1.0); }`;

export interface BeamHandle { end(): void }

export class ShivaFx {
  readonly sm: ShivaModel;
  private tmp = new THREE.Vector3();
  constructor(private s: ArtScene) { this.sm = (s.c as unknown as { sm: ShivaModel }).sm; }
  private get c(): Player { return this.s.c; }
  private get cam() { return this.s.g.camera; }

  private mat(vs: string, fs: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.AdditiveBlending) {
    return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: GL + fs, uniforms: { uT: this.s.g.fx.timeU, uA: { value: 1 }, uBright: { value: 1 }, ...uniforms }, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, fog: false });
  }
  /** world position of the third eye (the brow gem on the head). */
  eyePos(out = new THREE.Vector3()) { return this.sm.thirdEye.getWorldPosition(out); }
  tipPos(out = new THREE.Vector3()) { return this.sm.trishula.tip.getWorldPosition(out); }
  /** the three prong tips + the apex they converge to, in world space. */
  prongWorld(i: number, out = new THREE.Vector3()) {
    const l = [[-0.1, 0, 2.13], [0, 0, 2.3], [0.1, 0, 2.13]][i];
    this.sm.prongs.updateWorldMatrix(true, false); return this.sm.prongs.localToWorld(out.set(l[0], l[1], l[2]));
  }
  apexWorld(len = 1.1, out = new THREE.Vector3()) { this.sm.prongs.updateWorldMatrix(true, false); return this.sm.prongs.localToWorld(out.set(0, 0, 2.3 + len)); }

  // ------------------------------------------------------------ Prabhamandala
  /** Flame halo. Always turns its face toward the lens while staying *behind* the god, so every cinematic angle reads. */
  halo(life: number, R = 3.7, delay = 0) {
    const s = this.s, c = this.c;
    const m = this.mat(VS, HALO_FS, { uOpen: { value: 0.01 }, uSpin: { value: 0 } }, THREE.NormalBlending);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.frustumCulled = false;
    let pulse = 0;
    s.vfx.attach(mesh, life, (k) => {
      const t = (1 - k) * life, cam = this.cam.position;
      const dx = cam.x - c.pos.x, dz = cam.z - c.pos.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l;
      const out = clamp((life - t) / 1.0, 0, 1), open = ease(t / 1.0);
      m.uniforms.uOpen.value = Math.max(0.01, open * (0.88 + 0.12 * out) + pulse * 0.04);
      m.uniforms.uA.value = ease(out); m.uniforms.uSpin.value = t * 0.85; m.uniforms.uBright.value = 1.1 + pulse * 0.5;
      pulse *= 0.9;
      mesh.position.set(c.pos.x - nx * 0.8, c.pos.y + 1.62, c.pos.z - nz * 0.8);
      mesh.rotation.set(0, Math.atan2(nx, nz), 0); mesh.scale.setScalar(R);
    }, delay);
    return { beat: () => { pulse = 1; } };
  }

  // ------------------------------------------------------------ Trinetra
  eye(life: number, openAt: number, size = 1.5) {
    const s = this.s;
    const m = this.mat(VS, EYE_FS, { uOpen: { value: 0 } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    let flare = 0;
    s.vfx.attach(mesh, life, (k) => {
      const t = (1 - k) * life, out = clamp((life - t) / 0.5, 0, 1);
      const o = ease((t - openAt) / 0.55);
      m.uniforms.uOpen.value = o; m.uniforms.uA.value = out * (t >= openAt * 0.6 ? 1 : 0); m.uniforms.uBright.value = 1.0 + flare;
      flare *= 0.92;
      this.eyePos(mesh.position); this.tmp.copy(this.cam.position).sub(mesh.position).normalize(); mesh.position.addScaledVector(this.tmp, 0.12);
      mesh.quaternion.copy(this.cam.quaternion); mesh.scale.setScalar(size * (0.35 + 0.65 * o + flare * 0.3));
    });
    return { flare: () => { flare = 1; } };
  }

  // ------------------------------------------------------------ Trishula: three prong streams → Agni orb
  /** Streams track the trident's real transform. `launch(to, dur, now)` fires the converged orb. One root group owns
   * every part, so an abort / K.O. / round reset removes all of it in one go. */
  trident(t0: number, life: number) {
    const s = this.s, sm = this.sm;
    const root = new THREE.Group(); root.frustumCulled = false;
    const grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.frustumCulled = false; root.add(grp);
    const tips = [new THREE.Vector3(-0.1, 0, 2.13), new THREE.Vector3(0, 0, 2.3), new THREE.Vector3(0.1, 0, 2.13)];
    const apexL = new THREE.Vector3(0, 0, 3.4);
    const mats: THREE.ShaderMaterial[] = [];
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 16; j++) {
        const u = j / 16, p = tips[k].clone().lerp(apexL, Math.pow(u, 1.15));
        const an = k * TAU / 3 + u * TAU * 1.6, rad = 0.4 * Math.sin(Math.PI * u) * (0.35 + 0.65 * (1 - u));
        p.x += Math.cos(an) * rad; p.y += Math.sin(an) * rad; pts.push(p);
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.07, 6, false);
      const m = this.mat(TUBE_VS, TUBE_FS, { uRad: { value: 0.07 }, uProg: { value: 0 }, uSpd: { value: 7 }, uLen: { value: 3 } });
      mats.push(m); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; grp.add(mesh);
    }
    const orbM = this.mat(VS, ORB_FS, {});
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), orbM); orb.frustumCulled = false; root.add(orb);
    const sprM: THREE.ShaderMaterial[] = []; const sprites: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) { const m = this.mat(VS, SPRITE_FS, {}); sprM.push(m); const sp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); sp.frustumCulled = false; sprites.push(sp); root.add(sp); }
    const dest = new THREE.Vector3(), from = new THREE.Vector3(); let launched = -1, launchDur = 0.3;
    s.vfx.attach(root, life, (k) => {
      const tl = (1 - k) * life, t = tl - t0;
      sm.prongs.updateWorldMatrix(true, false); grp.matrix.copy(sm.prongs.matrixWorld); grp.matrixWorld.copy(sm.prongs.matrixWorld);
      const prog = ease(t / 0.8);
      const off = launched >= 0 ? clamp(1 - (tl - launched) / 0.25, 0, 1) : 1;
      for (const m of mats) { m.uniforms.uProg.value = prog; m.uniforms.uA.value = off * (t > 0 ? 1 : 0); }
      if (launched < 0) {
        this.apexWorld(1.1, orb.position); orb.scale.setScalar(0.12 + 0.95 * ease((t - 0.35) / 1.0) + Math.sin(t * 30) * 0.03); from.copy(orb.position);
        orbM.uniforms.uA.value = t > 0.3 ? 1 : 0;
      } else {
        const u = clamp((tl - launched) / launchDur, 0, 1); orb.position.lerpVectors(from, dest, u * u);
        orb.scale.setScalar(1.05 + u * 0.5); orbM.uniforms.uA.value = u < 1 ? 1 : 0;
      }
      for (let i = 0; i < 3; i++) {
        const sp = sprites[i];
        this.prongWorld(i, sp.position); sp.position.y += 0.1; sp.quaternion.copy(this.cam.quaternion);
        sp.scale.setScalar((0.5 + 0.25 * Math.sin(tl * 20 + i * 2)) * (t > -0.3 ? ease((t + 0.3) / 0.5) : 0)); sprM[i].uniforms.uA.value = off;
      }
    });
    return {
      launch: (to: THREE.Vector3, dur: number, now: number) => { dest.copy(to); launched = now; launchDur = dur; },
      orbPos: () => orb.position,
    };
  }

  // ------------------------------------------------------------ the fate beam
  /** Flame-tongue ray from the third eye to `target`, with a blue Vibhuti sleeve, a white core and two Nāga serpents. */
  beam(life: number, target: () => THREE.Vector3, W = 0.55) {
    const s = this.s;
    const grp = new THREE.Group(); grp.frustumCulled = false;
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 28, 40, true); cyl.translate(0, 0.5, 0);
    const sleeve = this.mat(BEAM_VS, BEAM_FS, { uLen: { value: 1 }, uW: { value: W * 1.9 }, uProg: { value: 0 }, uWob: { value: 1.3 }, uEdge: { value: 0.72 }, uMode: { value: 1 }, uTint: { value: new THREE.Color(0.45, 0.62, 1.25) } });
    const main = this.mat(BEAM_VS, BEAM_FS, { uLen: { value: 1 }, uW: { value: W }, uProg: { value: 0 }, uWob: { value: 1 }, uEdge: { value: 0.5 }, uMode: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } });
    const core = this.mat(BEAM_VS, BEAM_FS, { uLen: { value: 1 }, uW: { value: W * 0.42 }, uProg: { value: 0 }, uWob: { value: 0.5 }, uEdge: { value: 0.0 }, uMode: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, }); core.uniforms.uBright.value = 1.8;
    for (const m of [sleeve, main, core]) { const mesh = new THREE.Mesh(cyl, m); mesh.frustumCulled = false; grp.add(mesh); }
    // twin serpents (helix) — built along local +Y, scaled to the beam length
    const serp: THREE.ShaderMaterial[] = []; const serpMeshes: THREE.Mesh[] = [];
    const L0 = 10;
    for (let k = 0; k < 2; k++) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 80; j++) { const u = j / 80, a = k * Math.PI + u * TAU * 5.5, r = W * (1.15 + 0.3 * Math.sin(u * 14)); pts.push(new THREE.Vector3(Math.cos(a) * r, u * L0, Math.sin(a) * r)); }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.11, 6, false);
      const m = this.mat(TUBE_VS, TUBE_FS, { uRad: { value: 0.11 }, uProg: { value: 0 }, uSpd: { value: 9 }, uLen: { value: 10 } });
      serp.push(m); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; serpMeshes.push(mesh); grp.add(mesh);
    }
    const from = new THREE.Vector3(), to = new THREE.Vector3(), dir = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    let grow = 0;
    s.vfx.attach(grp, life, (k) => {
      const t = (1 - k) * life; this.eyePos(from); to.copy(target()); dir.copy(to).sub(from); const len = dir.length() + 3; dir.normalize();
      grp.position.copy(from); grp.quaternion.setFromUnitVectors(Y, dir);
      grow = ease(t / 0.16); const fade = clamp((life - t) / 0.45, 0, 1);
      const swell = (0.55 + 0.45 * ease(t / 0.5)) * (0.4 + 0.6 * fade) * (1 + 0.06 * Math.sin(t * 60));
      for (const m of [sleeve, main, core]) { m.uniforms.uLen.value = len; m.uniforms.uProg.value = grow; m.uniforms.uA.value = fade; }
      sleeve.uniforms.uW.value = W * 1.9 * swell; main.uniforms.uW.value = W * swell; core.uniforms.uW.value = W * 0.42 * swell;
      serp.forEach((m, i) => { m.uniforms.uProg.value = grow; m.uniforms.uA.value = fade; serpMeshes[i].rotation.y = t * (i ? -9 : 9); serpMeshes[i].scale.set(swell, len / L0, swell); });
    });
  }

  // ------------------------------------------------------------ Samsara rings
  rings(life: number, t0: number, releaseAt: number) {
    const s = this.s, c = this.c;
    const cfg = [{ R: 2.7, n: 20, tx: 0.0, tz: 0.0, spd: 1.0 }, { R: 3.3, n: 26, tx: 1.05, tz: 0.4, spd: -1.3 }, { R: 3.9, n: 32, tx: -0.8, tz: 1.0, spd: 1.7 }];
    cfg.forEach((r, i) => {
      const m = this.mat(VS, RING_FS, { uSpin: { value: 0 }, uN: { value: r.n }, uH: { value: 1 } }, THREE.NormalBlending);
      const geo = new THREE.CylinderGeometry(1, 1, 1, 80, 1, true);
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; const g = new THREE.Group(); g.add(mesh);
      s.vfx.attach(g, life, (k) => {
        const t = (1 - k) * life - t0 - i * 0.18, rel = (1 - k) * life - releaseAt;
        const open = ease(t / 0.7), out = clamp(1 - rel / 0.8, 0, 1), grow = 1 + (rel > 0 ? 2.2 * easeOut(rel / 0.8) : 0);
        m.uniforms.uSpin.value = (t + 4) * r.spd * 0.18; m.uniforms.uA.value = open > 0 ? out : 0;
        const hgt = 0.7 + i * 0.08;
        mesh.scale.set(r.R * open * grow, hgt * open, r.R * open * grow);
        g.position.set(c.pos.x, c.pos.y + 1.15, c.pos.z);
        g.rotation.set(r.tx * Math.sin(t * 0.9 + i) * 0.55, 0, r.tz * Math.cos(t * 0.8 + i * 1.7) * 0.5);
        g.visible = t > 0;
      });
    });
  }

  // ------------------------------------------------------------ Sri-Yantra
  yantra(at: THREE.Vector3, R: number, life: number, revealTime = 0.8, delay = 0) {
    const s = this.s;
    const m = this.mat(VS, YANTRA_FS, { uReveal: { value: 0 }, uSpin: { value: 0 } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, 0.09, at.z); mesh.scale.setScalar(R); mesh.frustumCulled = false;
    s.vfx.attach(mesh, life, (k) => {
      const t = (1 - k) * life; m.uniforms.uReveal.value = Math.max(0.001, easeOut(t / revealTime)); m.uniforms.uSpin.value = t * 0.9;
      m.uniforms.uA.value = clamp((life - t) / 0.9, 0, 1) * (0.85 + 0.15 * Math.sin(t * 8));
    }, delay);
    return mesh;
  }

  // ------------------------------------------------------------ Agni vortex
  vortex(at: THREE.Vector3, H: number, R0: number, R1: number, life: number, delay = 0) {
    const s = this.s;
    const grp = new THREE.Group(); grp.position.set(at.x, 0, at.z);
    const mats: THREE.ShaderMaterial[] = [];
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 56, 56, true);
    [{ r: 1, dir: 1, arms: 3, er: 0.36, tw: 6 }, { r: 0.55, dir: -1, arms: 2, er: 0.3, tw: 5 }, { r: 1.45, dir: 1, arms: 5, er: 0.62, tw: 7 }].slice(0, s.g.post.cinematic ? 3 : 2).forEach((v) => {
      const m = this.mat(VORTEX_VS, VORTEX_FS, { uH: { value: H }, uR0: { value: R0 * v.r }, uR1: { value: R1 * v.r }, uTwist: { value: v.tw }, uProg: { value: 0 }, uDir: { value: v.dir }, uArms: { value: v.arms }, uErode: { value: v.er } });
      mats.push(m); const mesh = new THREE.Mesh(cyl, m); mesh.frustumCulled = false; grp.add(mesh);
    });
    s.vfx.attach(grp, life, (k) => {
      const t = (1 - k) * life; const prog = easeOut(t / 0.9), out = clamp((life - t) / 1.1, 0, 1);
      mats.forEach((m, i) => { m.uniforms.uProg.value = prog * (i === 2 ? 0.75 : 1); m.uniforms.uA.value = out; m.uniforms.uBright.value = i === 2 ? 0.55 : 0.8; m.uniforms.uErode.value = (i === 0 ? 0.36 : i === 1 ? 0.3 : 0.62) + (1 - out) * 0.5; });
    }, delay);
  }

  // ------------------------------------------------------------ Pralaya shock front with inertia
  /** radius(t) = R·(1−e^(−d·t)) — the same drag law as the GPU ash. Returns the drag and the launch speed for particles. */
  pralaya(at: THREE.Vector3, R: number, life: number, o: { delay?: number; wall?: number; thick?: number } = {}) {
    const s = this.s, d = 4.2 / life, norm = 1 - Math.exp(-4.2);
    const heat = this.mat(VS, HEAT_FS, { uThick: { value: o.thick ?? 0.5 } });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), heat); disc.rotation.x = -Math.PI / 2; disc.position.set(at.x, 0.1, at.z); disc.frustumCulled = false;
    const wallM = this.mat(VS, RING_FS, { uSpin: { value: 0 }, uN: { value: 56 }, uH: { value: 1 } }, THREE.NormalBlending);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), wallM); wall.position.set(at.x, 0, at.z); wall.frustumCulled = false;
    const grp = new THREE.Group(); grp.add(disc, wall);
    const wallH = o.wall ?? 2.2;
    s.vfx.attach(grp, life, (k) => {
      const t = (1 - k) * life, r = R * (1 - Math.exp(-d * t)) / norm, a = 1 - Math.pow(1 - clamp(t / life, 0, 1), 2);
      disc.scale.setScalar(Math.max(0.01, r / 0.94)); heat.uniforms.uThick.value = (o.thick ?? 0.5) * (1 - 0.55 * a); heat.uniforms.uA.value = 1 - Math.pow(t / life, 3);
      const speed = Math.exp(-d * t); const h = wallH * (0.25 + 0.75 * speed) * (1 - a * 0.6);
      wall.scale.set(Math.max(0.01, r), Math.max(0.01, h), Math.max(0.01, r)); wall.position.y = h * 0.5 - 0.05;
      wallM.uniforms.uSpin.value = t * 0.5; wallM.uniforms.uA.value = clamp(1 - t / life * 1.15, 0, 1);
    }, o.delay ?? 0);
    return { drag: d, v0: R * d / norm };
  }

  // ------------------------------------------------------------ giant dance afterimage
  spectre(scale: number, at: THREE.Vector3, face: number, life: number, op = 0.8) {
    const s = this.s, c = this.c;
    if (!s.g.post.cinematic) return; // lite preset: no giant afterimages
    c.root.updateMatrixWorld(true);
    const r = c.root.clone(true);
    const m = this.mat(VS, SPECTRE_FS, { uOp: { value: op } });
    const kill: THREE.Object3D[] = [];
    r.traverse((o) => { if (o.userData.noGhost) kill.push(o); const mm = o as THREE.Mesh; if (mm.isMesh) { mm.material = m; mm.castShadow = false; } });
    kill.forEach((o) => o.parent?.remove(o));
    r.position.copy(at); r.rotation.set(0, face, 0); r.scale.setScalar(scale * 0.4);
    s.vfx.attach(r, life, (k) => {
      const t = (1 - k) * life; const e = easeOut(t / 0.5); r.scale.setScalar(scale * (0.4 + 0.6 * e) * (1 + 0.06 * t));
      m.uniforms.uA.value = clamp(Math.min(t / 0.3, (life - t) / 0.9), 0, 1);
    }, 0, true); // shares geometry with the live fighter
  }

  // ------------------------------------------------------------ the foe turns to ash
  ashFigure(p: Player, life: number, baseY: number, delay = 0) {
    const s = this.s;
    p.root.updateMatrixWorld(true);
    const r = p.root.clone(true);
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: GL + ASH_FS, uniforms: { uT: s.g.fx.timeU, uA: { value: 1 }, uDis: { value: -0.05 }, uBase: { value: baseY } }, side: THREE.DoubleSide, fog: false });
    const kill: THREE.Object3D[] = [];
    r.traverse((o) => { if (o.userData.noGhost) kill.push(o); const mm = o as THREE.Mesh; if (mm.isMesh) { mm.material = m; mm.castShadow = false; } });
    kill.forEach((o) => o.parent?.remove(o));
    r.position.copy(p.root.position); r.quaternion.copy(p.root.quaternion); r.scale.copy(p.root.scale);
    s.vfx.attach(r, life, (k) => {
      const t = (1 - k) * life; m.uniforms.uDis.value = -0.05 + 1.1 * ease((t - 0.25) / (life - 0.35));
      r.position.y = p.root.position.y; r.position.x += Math.sin(t * 40) * 0.004;
    }, delay, true); // shares geometry with the live fighter
    return r;
  }
}
