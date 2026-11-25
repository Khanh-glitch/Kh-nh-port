/**
 * LIÊN HỢP · NGAI VÀNG HƯ KHÔNG — GLSL.
 * Every surface is procedural: ancient-map water, void sky, mandala dials, portals, Mother Flame core,
 * broken-moon rock, compression orb, flood shell, ash, and a screen-space crack/rainbow overlay.
 * Colours are HDR (>1) so the game's own bloom + pixel quantiser carry the glow.
 */
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+11.7; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.02+7.3; a*=.5; } return s; }
float sdSeg(vec2 p, vec2 a, vec2 b, out float t){ vec2 pa=p-a, ba=b-a; t=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*t); }
mat2 rot2(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float sdTri(vec2 p, float R){ float d=-1e5; for(int i=0;i<3;i++){ float a=6.2831853*float(i)/3.0+1.5707963; d=max(d, dot(p, vec2(cos(a),sin(a)))-R*0.5); } return d; }
float ringL(float r, float R, float w, float aa){ return 1.0-smoothstep(w, w+aa, abs(r-R)); }
/* six Infinity Stones: Power, Space, Reality, Soul, Time, Mind */
vec3 stoneAt(int i){
  if(i==0) return vec3(0.706,0.361,1.0); if(i==1) return vec3(0.227,0.706,1.0); if(i==2) return vec3(1.0,0.18,0.243);
  if(i==3) return vec3(1.0,0.549,0.122); if(i==4) return vec3(0.22,0.941,0.549); return vec3(1.0,0.847,0.235);
}
vec3 stoneMix(float x){ x=mod(x,6.0); int i=int(floor(x)); int j=i==5?0:i+1; return mix(stoneAt(i), stoneAt(j), smoothstep(0.35,0.65,fract(x))); }
/* pseudo-runic glyph in a 0..1 cell */
float glyph(vec2 cell, vec2 u, float seed){
  float h=h21(cell+seed), h2=h21(cell*1.7+3.1+seed), h3=h21(cell*2.3+9.2+seed), g=0.0;
  if(h>0.12){
    g=max(g, step(abs(u.x-0.5),0.07)*step(0.12,u.y)*step(u.y,0.88));
    g=max(g, step(abs(u.y-mix(0.25,0.75,h2)),0.07)*step(0.2,u.x)*step(u.x,0.8));
    if(h3>0.5){ float sgn = h3>0.75 ? 1.0 : -1.0; g=max(g, step(abs((u.x-0.5)-(u.y-0.5)*sgn*0.9),0.08)*step(0.15,u.y)*step(u.y,0.85)); }
    if(h2>0.7) g=max(g, step(length(u-vec2(0.5,0.18)),0.1));
  }
  return g;
}
`;

/* ============================================================================================ SKY */
export const SKY_VS = /* glsl */`varying vec3 vD;
void main(){ vD=normalize(position); vec4 w=modelMatrix*vec4(position,1.0); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const SKY_FS = /* glsl */`${NOISE}
uniform float uT,uK,uTint,uFlood,uSeal,uHeat; varying vec3 vD;
void main(){
  vec3 d=normalize(vD); float y=d.y;
  vec3 col=mix(vec3(0.010,0.0,0.026), vec3(0.045,0.0,0.100), smoothstep(-0.25,0.95,y));
  vec3 q=d*2.6+vec3(0.0,uT*0.012,0.0);
  float n=fbm3(q*1.25+fbm3(q*2.1)*1.6);
  vec3 neb=mix(vec3(0.20,0.02,0.42), vec3(0.85,0.04,0.32), n);
  col+=neb*pow(n,2.3)*1.05*smoothstep(-0.15,0.5,y);
  vec3 sp=d*150.0; vec3 ci=floor(sp); float rr=h31(ci); vec3 f=fract(sp)-0.5;
  float star=step(0.982,rr)*smoothstep(0.34,0.0,length(f))*(0.65+0.35*sin(uT*3.0+rr*60.0));
  col+=vec3(0.9,0.85,1.0)*star*1.7;
  float band=exp(-pow(dot(d,normalize(vec3(0.3,0.8,0.5))),2.0)*26.0);
  col+=vec3(0.45,0.25,0.9)*band*(0.35+n)*0.8;
  /* a vast golden seal of rings and ticks hangs over the battlefield */
  float el=asin(clamp(y,-1.0,1.0)), ang=atan(d.z,d.x);
  float ringA=exp(-pow((el-1.08)*90.0,2.0)), ringB=exp(-pow((el-1.26)*90.0,2.0)), ringC=exp(-pow((el-0.86)*120.0,2.0));
  float tick=step(abs(fract((ang+uT*0.02)*72.0/6.2831853)-0.5),0.12)*exp(-pow((el-0.97)*60.0,2.0));
  vec2 gp=vec2(ang*30.0/6.2831853, (el-1.12)*60.0); float gl=glyph(floor(vec2(gp.x,0.0)), vec2(fract(gp.x),clamp(gp.y*0.5+0.5,0.0,1.0)),2.0)*step(abs(gp.y),1.0);
  col+=vec3(1.0,0.72,0.26)*(ringA+ringB*0.7+ringC*0.5+tick*0.8+gl*0.6)*uSeal*1.6;
  col=mix(col, col*vec3(0.55,1.15,0.85)+vec3(0.0,0.04,0.02), uTint);
  col+=vec3(1.0,0.38,0.08)*uHeat*(0.18+0.5*n)*smoothstep(-0.2,0.8,y);
  col+=mix(vec3(0.1,0.9,0.5), vec3(0.8,0.05,0.08), smoothstep(0.4,0.65,n))*uFlood*(0.4+n);
  gl_FragColor=vec4(col, uK);
}`;

/* ========================================================================== ANCIENT-MAP WATER FLOOR */
export const FLOOR_VS = /* glsl */`varying vec3 vW;
void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const FLOOR_FS = /* glsl */`${NOISE}
uniform float uT,uK,uMap,uXK,uPinch,uTint,uHeat,uFlood,uWaveFade,uSeal,uFreeze; uniform vec2 uO,uX; uniform vec3 uWave,uThrone;
uniform vec4 uRip[8]; varying vec3 vW;
float roseR(float a){ float c=pow(abs(cos(a*2.0)),14.0); float dgl=pow(abs(cos(a*2.0+1.5707963)),14.0)*0.0; float k=pow(abs(cos(a*4.0)),16.0);
  return 9.6*(0.16+0.84*c)+ 5.6*k*0.9 + dgl; }
float stroke(vec2 p, vec2 a, vec2 b, float prog, float wScale, out float head){
  float t; float d=sdSeg(p,a,b,t); float vis=step(t,prog);
  float w=wScale*(0.30+0.70*sin(clamp(t,0.0,1.0)*3.14159));
  head=exp(-pow((t-prog)*14.0,2.0))*step(0.001,prog);
  float edge=h21(floor(p*6.0))*0.12;
  float core=smoothstep(w*0.42,0.0,d)*vis, body=smoothstep(w*(1.0+edge),w*0.45,d)*vis;
  float glow=exp(-d*d/(w*w*10.0))*vis;
  return body*1.0+core*1.4+glow*0.35;
}
void main(){
  vec2 p=vW.xz-uO; float r0=length(p);
  vec2 q=p*(1.0+uPinch*smoothstep(52.0,0.0,r0));
  vec2 grad=vec2(0.0);
  for(int i=0;i<8;i++){ vec4 R=uRip[i]; if(R.z>=0.0){ vec2 d=vW.xz-R.xy; float rr=length(d)+1e-3; float w=rr-R.z*9.0;
    float env=exp(-R.z*1.5)*R.w*smoothstep(0.0,2.0,rr)*exp(-w*w*0.3); grad+=d/rr*cos(w*3.2)*3.2*env; } }
  vec2 tw=vW.xz*0.85+vec2(uT*0.18,-uT*0.1);
  vec2 ag=vec2(fbm(tw)-0.5, fbm(tw+vec2(7.3,uT*0.15))-0.5);
  vec2 dist=grad*0.05+ag*0.22;
  vec3 N=normalize(vec3(-dist.x*1.4,1.0,-dist.y*1.4));
  vec3 V=normalize(cameraPosition-vW);
  float fres=pow(1.0-clamp(dot(N,V),0.0,1.0),3.5);
  /* ---------- sunken ancient map ---------- */
  vec2 m=q+dist*7.0; float rm=length(m), ang=atan(m.y,m.x), aa=fwidth(rm)*1.3+0.002;
  float front=uMap*72.0; float reveal=smoothstep(front,front-5.0,rm);
  float line=0.0;
  line=max(line,ringL(rm,6.0,0.07,aa)); line=max(line,ringL(rm,11.0,0.09,aa)); line=max(line,ringL(rm,15.2,0.07,aa));
  line=max(line,ringL(rm,17.0,0.1,aa)); line=max(line,ringL(rm,17.9,0.05,aa)); line=max(line,ringL(rm,24.0,0.08,aa));
  line=max(line,ringL(rm,33.0,0.1,aa)); line=max(line,ringL(rm,46.0,0.12,aa));
  { float x=ang/6.2831853*72.0; float ci=floor(x); vec2 u=vec2(fract(x),(rm-11.4)/3.4);
    if(u.y>0.0&&u.y<1.0) line=max(line,glyph(vec2(ci,3.0),u,0.0)*0.9); }
  { float x=ang/6.2831853*120.0; float f=abs(fract(x)-0.5); float big=abs(fract(ang/6.2831853*12.0)-0.5);
    float t1=step(f,0.1)*step(17.0,rm)*step(rm,17.7); float t2=step(big,0.015)*step(17.0,rm)*step(rm,18.9); line=max(line,max(t1,t2)); }
  { float x=ang/6.2831853*40.0; float ci=floor(x); vec2 u=vec2(fract(x),(rm-24.5)/3.0);
    if(u.y>0.0&&u.y<1.0) line=max(line,glyph(vec2(ci,9.0),u,5.0)*0.8); line=max(line,ringL(rm,27.8,0.06,aa)); }
  line=max(line, 1.0-smoothstep(0.07,0.07+aa,abs(rm-roseR(ang))));
  { float d1=abs(sdTri(m,9.0)), d2=abs(sdTri(rot2(3.14159265)*m,9.0)); line=max(line,1.0-smoothstep(0.07,0.07+aa*1.4,min(d1,d2)));
    d1=abs(sdTri(rot2(0.5236)*m,21.0)); d2=abs(sdTri(rot2(0.5236+3.14159265)*m,21.0)); line=max(line,(1.0-smoothstep(0.06,0.06+aa*1.4,min(d1,d2)))*0.8); }
  { float best=1e3; for(int i=0;i<6;i++){ float a=6.2831853*float(i)/6.0; best=min(best,abs(length(m-vec2(cos(a),sin(a))*3.0)-3.0)); }
    best=min(best,abs(length(m)-3.0)); line=max(line,1.0-smoothstep(0.06,0.06+aa*1.4,best)); }
  { float a=ang*16.0/6.2831853; float rl=abs(fract(a+0.5)-0.5)*rm; line=max(line,(1.0-smoothstep(0.04,0.04+aa*2.0,rl))*step(18.0,rm)*step(rm,44.0)*0.7); }
  float topo=fbm(m*0.055+vec2(3.1,1.7)); float tf=abs(fract(topo*8.0)-0.5);
  float contour=smoothstep(0.465,0.5,tf)*step(26.0,rm); float land=smoothstep(0.5,0.58,topo)*step(26.0,rm)*0.10;
  line=max(line,contour*0.55);
  float sealPulse=0.75+0.25*sin(uT*1.7-rm*0.25);
  vec3 goldC=mix(vec3(1.0,0.70,0.26), vec3(0.45,1.0,0.7), uTint*0.75);
  vec3 mapCol=goldC*(line*1.5*sealPulse+land)*reveal*0.62;
  mapCol+=goldC*front*0.0+vec3(1.0,0.85,0.55)*exp(-pow((rm-front)/1.1,2.0))*step(0.001,uMap)*step(uMap,0.995)*1.6;
  /* ---------- water body & reflection ---------- */
  vec3 col=vec3(0.003,0.005,0.016);
  vec3 refl=vec3(0.22,0.05,0.46)*(0.25+fbm(reflect(-V,N).xz*3.0+uT*0.02))+vec3(0.04,0.0,0.1);
  col+=refl*fres*1.3;
  vec3 L=normalize(vec3(uThrone.x-vW.x,18.0,uThrone.z-vW.z)); vec3 Rf=reflect(-V,N);
  col+=vec3(1.0,0.78,0.4)*pow(max(dot(Rf,L),0.0),70.0)*1.4;
  col+=mapCol*(1.0-0.35*fres);
  /* ---------- Dấu Ấn Xóa Sổ: blood X, drawn in two cuts ---------- */
  vec2 xp=p+dist*1.2; float LL=8.6, s2=0.70710678; float h1,h2;
  float s1=stroke(xp, vec2(-s2,-s2)*LL, vec2(s2,s2)*LL, uX.x, 0.62, h1);
  float s2v=stroke(xp, vec2(s2,-s2)*LL, vec2(-s2,s2)*LL, uX.y, 0.62, h2);
  float flow=0.75+0.5*fbm(xp*0.9-vec2(0.0,uT*1.3));
  vec3 blood=vec3(1.0,0.06,0.10), hot=vec3(1.0,0.78,0.66);
  float sx=max(s1,s2v);
  vec3 xcol=blood*(s1+s2v)*2.5*flow+hot*max(0.0,sx-1.0)*2.2+hot*(h1+h2)*2.2;
  { float xr=length(xp); float xa=atan(xp.y,xp.x)-uT*0.15;
    float seal=ringL(xr,LL*1.28,0.09,aa)+ringL(xr,LL*1.12,0.05,aa)*0.8;
    float cell=xa/6.2831853*36.0; vec2 u=vec2(fract(cell),(xr-LL*1.14)/(LL*0.12));
    float gl=(u.y>0.0&&u.y<1.0)?glyph(vec2(floor(cell),21.0),u,7.0):0.0;
    float tk=step(abs(fract(xa*72.0/6.2831853)-0.5),0.1)*step(LL*1.3,xr)*step(xr,LL*1.36);
    xcol+=blood*(seal*1.3+gl*1.5+tk*1.2)*smoothstep(0.0,0.6,uXK)*0.9;
    xcol+=blood*exp(-xr*xr/(LL*LL*0.9))*0.18*sx; }
  col+=xcol*uXK;
  /* ---------- flood wave ---------- */
  float dw=(r0-uWave.x)/max(uWave.y,0.01); float crest=exp(-dw*dw)*uWave.z;
  float behind=smoothstep(0.0,-3.0,dw)*uWaveFade*step(0.01,uWave.z);
  float wn=fbm(vW.xz*0.22+vec2(uT*0.5,-uT*0.3));
  vec3 marble=mix(vec3(0.02,0.42,0.24), vec3(0.50,0.02,0.05), smoothstep(0.4,0.62,wn));
  marble=mix(marble, vec3(0.005,0.0,0.01), smoothstep(0.62,0.8,wn));
  col+=vec3(0.1,1.0,0.55)*crest*2.6+vec3(1.0)*pow(crest,3.0)*fbm(vW.xz*2.0+uT)*3.0+marble*behind*1.1;
  col*=mix(vec3(1.0), vec3(0.62,1.12,0.9), uTint*0.8);
  col+=vec3(1.0,0.42,0.1)*uHeat*exp(-r0*0.045)*(0.10+fres*0.8);
  col+=mix(vec3(0.1,0.9,0.5),vec3(0.8,0.05,0.08),step(0.5,wn))*uFlood*0.12;
  gl_FragColor=vec4(col, uK);
}`;

/* ============================================================================ MANDALA + PORTAL DIALS */
export const PLANE_VS = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
export const MANDALA_FS = /* glsl */`${NOISE}
uniform float uT,uK,uSeed; uniform vec3 uC1,uC2; varying vec2 vUv;
void main(){
  vec2 p=vUv*2.0-1.0; float r=length(p); if(r>1.0) discard;
  float aa=fwidth(r)*1.2+0.002, t=uT, a0=atan(p.y,p.x), m=0.0;
  m=max(m,ringL(r,0.985,0.012,aa)); m=max(m,ringL(r,0.94,0.006,aa));
  { float a=a0+t*0.12; float f=fract(a*96.0/6.2831853); float tick=step(abs(f-0.5),0.1)*step(0.90,r)*step(r,0.925);
    float big=step(abs(fract(a*12.0/6.2831853)-0.5),0.03)*step(0.88,r)*step(r,0.93); m=max(m,max(tick,big)); }
  { float a=a0-t*0.18; float x=a/6.2831853*48.0; float ci=floor(x); vec2 u=vec2(fract(x),(r-0.70)/0.16);
    if(u.y>0.0&&u.y<1.0) m=max(m,glyph(vec2(ci,0.0),u,uSeed)); m=max(m,ringL(r,0.70,0.007,aa)); m=max(m,ringL(r,0.86,0.007,aa)); }
  { vec2 q=rot2(t*0.22)*p; float d1=abs(sdTri(q,0.62)), d2=abs(sdTri(rot2(3.14159265)*q,0.62));
    m=max(m,1.0-smoothstep(0.006,0.006+aa,min(d1,d2))); }
  { vec2 q=rot2(-t*0.3)*p; float best=1.0; for(int i=0;i<6;i++){ float a=6.2831853*float(i)/6.0; best=min(best,abs(length(q-vec2(cos(a),sin(a))*0.17)-0.17)); }
    m=max(m,1.0-smoothstep(0.005,0.005+aa,best)); m=max(m,ringL(r,0.34,0.006,aa)); }
  { vec2 q=rot2(t*0.9)*p; m=max(m,step(abs(q.x),0.006)*step(0.0,q.y)*step(q.y,0.32)); m=max(m,step(length(p),0.03)); }
  float glow=exp(-pow((r-0.86)*5.0,2.0))*0.25+exp(-r*r*6.0)*0.3;
  vec3 col=mix(uC1,uC2,m*0.6)*(m*2.5*(0.8+0.2*sin(t*3.0))+glow);
  gl_FragColor=vec4(col*uK*smoothstep(1.0,0.97,r),1.0);
}`;
export const PORTAL_FS = /* glsl */`${NOISE}
uniform float uT,uK,uSeed; varying vec2 vUv;
void main(){
  vec2 p=vUv*2.0-1.0; float r=length(p); if(r>1.0) discard; float a=atan(p.y,p.x);
  float sw=a+(1.0-r)*6.0-uT*1.6; float n=fbm(vec2(sw*0.9,r*5.0-uT*0.6));
  vec3 inner=mix(vec3(0.02,0.0,0.06),vec3(0.50,0.12,1.0),pow(n,2.0));
  float st=step(0.985,h21(floor(p*28.0+uSeed)))*(0.5+0.5*sin(uT*4.0+h21(floor(p*28.0))*30.0)); inner+=vec3(0.9,0.8,1.0)*st*1.4;
  float rim=smoothstep(0.80,0.93,r)*smoothstep(1.0,0.95,r), rim2=exp(-pow((r-0.9)*26.0,2.0));
  float teeth=step(0.5,fract(a*18.0/6.2831853+uT*0.2))*smoothstep(0.93,0.97,r)*smoothstep(1.0,0.97,r);
  vec3 col=inner*smoothstep(0.95,0.8,r)+vec3(0.75,0.38,1.0)*(rim2*3.4+rim*0.6+teeth*1.3);
  gl_FragColor=vec4(col*uK,1.0);
}`;

/* ======================================================================== MOTHER FLAME / MOON / ORB */
export const BODY_VS = /* glsl */`varying vec3 vN,vV,vP,vW;
void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const SUN_FS = /* glsl */`${NOISE}
uniform float uT,uI; varying vec3 vN,vV,vP,vW;
void main(){
  vec3 d=normalize(vP); vec3 q=d*2.2+vec3(0.0,-uT*0.35,0.0);
  float w=fbm3(q+fbm3(q*1.7+uT*0.2)*1.4);
  vec3 hot=vec3(1.0,0.95,0.7)*3.0, mid=vec3(1.0,0.45,0.08)*2.2, red=vec3(0.8,0.05,0.02)*1.4;
  vec3 col=mix(red,mid,smoothstep(0.25,0.55,w)); col=mix(col,hot,smoothstep(0.55,0.8,w));
  float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.5);
  col+=vec3(1.0,0.6,0.2)*fr*1.6;
  gl_FragColor=vec4(col*uI,1.0);
}`;
export const FLAME_SHELL_FS = /* glsl */`${NOISE}
uniform float uT,uI; uniform vec3 uC; varying vec3 vN,vV,vP,vW;
void main(){
  vec3 d=normalize(vP); float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.6);
  float n=fbm3(d*3.2+vec3(0.0,-uT*1.6,0.0)+fbm3(d*6.0-uT*0.5)*0.8);
  float a=fr*smoothstep(0.25,0.75,n)*1.4;
  gl_FragColor=vec4(mix(uC,vec3(1.0,0.9,0.5)*2.2,pow(n,2.0))*a*uI,1.0);
}`;
export const MOON_FS = /* glsl */`${NOISE}
uniform float uT,uCrack,uHeat; uniform vec3 uL,uC; varying vec3 vN,vV,vP,vW;
void main(){
  vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(n,vW-uC)<0.0) n=-n;
  float rock=fbm3(vP*0.7+3.0); float strata=floor(rock*5.0)/5.0;
  vec3 base=mix(vec3(0.17,0.14,0.13),vec3(0.66,0.58,0.50),strata);
  float diff=clamp(dot(n,uL)*0.5+0.5,0.0,1.0); diff=floor(diff*4.0)/3.0;
  vec3 col=base*(0.22+0.95*diff);
  float cr=abs(fbm3(vP*0.55+11.0)-0.5); float crack=smoothstep(0.04,0.0,cr)+smoothstep(0.022,0.0,abs(fbm3(vP*1.3+5.0)-0.5))*0.5;
  float flick=0.7+0.3*sin(uT*5.0+rock*20.0);
  vec3 lava=mix(vec3(1.0,0.2,0.03),vec3(1.0,0.85,0.4),smoothstep(0.5,1.0,crack*flick));
  col=mix(col,lava*2.8,clamp(crack*uCrack,0.0,1.0));
  col+=vec3(1.0,0.35,0.08)*pow(1.0-max(dot(n,normalize(vV)),0.0),3.0)*uHeat*1.4;
  gl_FragColor=vec4(col,1.0);
}`;
export const ORB_FS = /* glsl */`${NOISE}
uniform float uT,uK,uSolid; varying vec3 vN,vV,vP,vW;
void main(){
  vec3 d=normalize(vP); float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0); float a=atan(d.z,d.x);
  float sw=fbm3(d*3.0+vec3(0.0,uT*0.4,0.0)+fbm3(d*5.0-uT*0.3)*1.5);
  vec3 stone=stoneMix(a/6.2831853*6.0+sw*3.0+uT*0.8);
  vec3 rb=mix(vec3(0.7,0.02,0.05),vec3(0.01,0.0,0.02),smoothstep(0.35,0.65,sw));
  vec3 col=mix(rb,stone*2.2,smoothstep(0.45,0.7,sw*(0.6+fr)));
  col+=vec3(1.0,0.9,0.8)*pow(1.0-fr,6.0)*2.2*uSolid+stone*fr*2.0;
  float vein=smoothstep(0.03,0.0,abs(fbm3(d*6.0+uT*0.2)-0.5)); col+=vec3(1.0)*vein*1.5;
  gl_FragColor=vec4(col*uK, mix(0.30+fr*0.6,1.0,uSolid));
}`;
export const FLOOD_FS = /* glsl */`${NOISE}
uniform float uT,uK,uCam; varying vec3 vN,vV,vP,vW;
void main(){
  vec3 d=normalize(vP); float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),1.4);
  float n=fbm3(d*3.2+vec3(uT*0.35,-uT*0.5,uT*0.2)+fbm3(d*6.0-uT*0.4)*1.2);
  vec3 em=vec3(0.08,1.0,0.5), red=vec3(1.0,0.06,0.08), blk=vec3(0.0,0.0,0.01);
  vec3 col=mix(em*2.4,red*2.0,smoothstep(0.38,0.58,n)); col=mix(col,blk,smoothstep(0.62,0.80,n));
  col+=vec3(1.0)*pow(fr,3.0)*1.4;
  float a=clamp((0.25+fr*0.9)*uK*uCam,0.0,1.0);
  gl_FragColor=vec4(col,a);
}`;
export const PILLAR_FS = /* glsl */`${NOISE}
uniform float uT,uK; uniform vec3 uC1,uC2; varying vec2 vUv;
void main(){
  float x=abs(vUv.x-0.5)*2.0; float n=fbm(vec2(vUv.x*6.0,vUv.y*2.0-uT*3.0));
  float core=smoothstep(1.0,0.0,x); float a=pow(core,1.5)*(0.5+n);
  vec3 col=mix(uC2,uC1,pow(core,2.5))*a*uK*2.4+vec3(1.0)*pow(core,6.0)*uK*1.4;
  gl_FragColor=vec4(col,1.0);
}`;
export const GLOW_FS = /* glsl */`uniform float uK; uniform vec3 uC; varying vec2 vUv;
void main(){ vec2 p=vUv*2.0-1.0; float r=length(p); float g=pow(max(0.0,1.0-r),2.2); float s=pow(max(0.0,1.0-abs(p.x)*6.0),3.0)*max(0.0,1.0-abs(p.y))+pow(max(0.0,1.0-abs(p.y)*6.0),3.0)*max(0.0,1.0-abs(p.x));
  gl_FragColor=vec4(uC*(g*1.5+s*0.7)*uK,1.0); }`;

/* ================================================================================== ASH (GPU points) */
export const ASH_VS = /* glsl */`attribute vec4 aSeed; attribute vec3 aOrg;
uniform float uAge,uSize,uFade,uScale; uniform vec3 uWind; varying vec3 vC; varying float vA;
void main(){
  float age=max(uAge-aSeed.w*0.5,0.0);
  vec3 dir=normalize(aSeed.xyz*2.0-1.0+vec3(0.0,0.35,0.0));
  float sp=4.0+24.0*aSeed.x*aSeed.y, burst=1.0-exp(-age*2.1);
  vec3 pos=aOrg+dir*sp*burst*0.9+uWind*age*age*0.8*(0.4+aSeed.z);
  pos.y+=sin(age*1.6+aSeed.x*30.0)*0.5*burst+0.5*burst-age*0.12;
  pos.x+=sin(age*2.0+aSeed.y*40.0)*0.4*burst; pos.z+=cos(age*1.7+aSeed.z*40.0)*0.4*burst;
  pos.y=max(pos.y,0.1);
  vec4 mv=viewMatrix*vec4(pos,1.0); gl_Position=projectionMatrix*mv;
  float cool=clamp(age*0.45,0.0,1.0);
  vC=mix(vec3(3.0,1.1,0.25),vec3(0.50,0.46,0.55),cool);
  if(aSeed.z>0.92) vC=mix(vec3(0.3,2.4,1.2),vec3(0.35,0.55,0.48),cool);
  if(aSeed.z<0.05) vC=mix(vec3(2.6,0.15,0.2),vec3(0.35,0.1,0.12),cool);
  vA=step(0.0,uAge-aSeed.w*0.5)*uFade;
  gl_PointSize=clamp(uSize*(0.5+aSeed.w)*uScale/max(0.1,-mv.z),1.0,16.0);
}`;
export const ASH_FS = /* glsl */`varying vec3 vC; varying float vA;
void main(){ vec2 c=gl_PointCoord-0.5; if(max(abs(c.x),abs(c.y))>0.5) discard; gl_FragColor=vec4(vC,vA); }`;

/* ======================================================= SCREEN OVERLAY: 6-stone rainbow + glass cracks */
export const SCREEN_VS = /* glsl */`varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.0,1.0); }`;
export const SCREEN_FS = /* glsl */`${NOISE}
uniform float uRain,uCrack,uWhite,uSpin,uAspect; uniform vec2 uC; varying vec2 vP;
vec2 h22(vec2 p){ return vec2(h21(p),h21(p+17.31)); }
void main(){
  vec2 p=vec2((vP.x-uC.x)*uAspect,vP.y-uC.y); float r=length(p); float a=atan(p.y,p.x)-uSpin;
  vec3 col=vec3(0.0);
  float sec=a/6.2831853*6.0; float sector=floor(mod(sec,6.0)); float f=fract(sec);
  vec3 sc=stoneMix(sector+0.5);
  float wedge=smoothstep(0.0,0.12,f)*smoothstep(1.0,0.88,f);
  float fall=pow(max(0.0,1.0-r/1.9),1.4);
  col+=sc*(wedge*0.7+0.3)*fall*uRain*3.2;
  col+=vec3(1.0)*exp(-r*r*5.0)*uRain*4.0;
  col+=vec3(1.0,0.97,0.9)*uWhite;
  if(uCrack>0.0){
    vec2 g=p*5.0; vec2 ip=floor(g), fp=fract(g); float d1=9.0,d2=9.0;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); vec2 pt=o+h22(ip+o)*0.85; float d=length(pt-fp); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
    float edge=1.0-smoothstep(0.0,0.05,d2-d1);
    float grow=smoothstep(uCrack*2.6,uCrack*2.6-0.5,r)*step(0.001,uCrack);
    float rad=pow(abs(sin(a*7.0+h21(vec2(floor(a*3.0),1.0))*6.0)),30.0)*smoothstep(uCrack*3.0,0.0,r)*0.8;
    col+=vec3(0.85,0.98,1.0)*(edge*grow*1.8+rad*grow*1.5)*(1.0+uWhite);
  }
  gl_FragColor=vec4(col,1.0);
}`;
