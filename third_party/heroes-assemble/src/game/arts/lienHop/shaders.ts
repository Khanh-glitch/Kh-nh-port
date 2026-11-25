/**
 * GLSL for LIÊN HỢP · VÔ LƯỢNG KHÔNG XỨ × PHỤC MA NGỰ TRÙ TỬ.
 * Every shader is stateless: all motion comes from a handful of uniforms, so the whole
 * take is a few draw calls (domain dome, floor, volumetric fire, shards) regardless of length.
 */
export const NOISE3 = /* glsl */`
float lhHash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float lhH1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
vec2 lhH2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
uniform highp sampler3D uNoise;
float lhN3(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return texture(uNoise, (mod(i, 64.) + f + .5)/64.).r;
}

float lhFbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*lhN3(p); p = p*2.03 + vec3(7.1, 3.3, 5.2); a *= .5; } return s; }
float lhFbm2(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 2; i++) { s += a*lhN3(p); p = p*2.03 + vec3(7.1, 3.3, 5.2); a *= .5; } return s; }
// x = distance to the nearest border, y = cell hash, zw = jittered cell centre in cell space
vec4 lhVor(vec2 x){
  vec2 n = floor(x), f = fract(x); vec2 mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+lhH2(n+g)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md = 8.;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec2 r=g+lhH2(n+g)-f; vec2 dd=r-mr; if(dot(dd,dd)>1e-5) md=min(md, dot(.5*(mr+r), normalize(dd))); }
  vec2 cell = n+mg;
  return vec4(md, lhH2(cell+7.3).x, cell+lhH2(cell));
}
`;

/* ------------------------------------------------------------------------------------------ DOME */
export const DOME_VS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }
`;

export const DOME_FS = /* glsl */`
${NOISE3}
uniform float uT; uniform float uBreak; uniform float uPulse; uniform float uDim;
uniform vec2 uAx; uniform vec2 uRev;
varying vec3 vDir;

// one black hole: lens the background around it, then paint horizon, photon ring and a tilted accretion disc
vec3 blackHole(vec3 d, vec3 c, float R, inout vec3 samp, inout float hole){
  float cd = clamp(dot(d, c), -1., 1.); float a = acos(cd);
  vec3 t = normalize(d - c*cd + vec3(1e-5));
  float beta = a - R*R/max(a, .004);
  samp = c*cos(beta) + t*sin(beta);
  hole = max(hole, 1. - smoothstep(R*.52, R*.6, a));
  vec3 ex = normalize(cross(c, vec3(0., 1., .0001))); vec3 ey = cross(ex, c);
  vec2 l = vec2(dot(d, ex), dot(d, ey));
  float tilt = .35; l = vec2(l.x*cos(tilt) - l.y*sin(tilt), l.x*sin(tilt) + l.y*cos(tilt)); l.y *= 3.4;
  float er = length(l)/R; float an = atan(l.y, l.x);
  float sw = .55 + .45*sin(an*6. - uT*5. + er*16.)*sin(an*2. + uT*2.);
  float disc = smoothstep(.62, .85, er)*(1. - smoothstep(1.7, 3., er))*sw*step(dot(d, ey), .035*R);
  float arch = exp(-pow((a - .72*R)/(.12*R), 2.))*smoothstep(0., .4, dot(d, ey)/R);
  float ring = exp(-pow((a - .58*R)/(.035*R), 2.));
  vec3 hot = mix(vec3(.9, .35, 2.4), vec3(2.6, 3.3, 3.8), smoothstep(.65, 1.1, 2.3 - er));
  return hot*(disc*1.9 + arch*.9) + vec3(3., 2.6, 3.8)*ring*1.2;
}

vec3 cosmos(vec3 d, vec3 ax3){
  vec3 per = vec3(-ax3.z, 0., ax3.x);
  vec3 b0 = normalize(-ax3*.78 + per*.5 + vec3(0., .36, 0.));
  vec3 b1 = normalize(-ax3*.82 - per*.55 + vec3(0., .2, 0.));
  float hole = 0.; vec3 add = vec3(0.);
  vec3 s0 = d, s1 = d;
  add += blackHole(d, b0, .105, s0, hole);
  add += blackHole(d, b1, .062, s1, hole);
  float w0 = smoothstep(.34, .0, acos(clamp(dot(d, b0), -1., 1.)));
  float w1 = smoothstep(.2, .0, acos(clamp(dot(d, b1), -1., 1.)));
  vec3 sd = normalize(mix(mix(d, s0, w0), s1, w1));
  vec3 q = sd*2.3 + vec3(0., 0., uT*.015);
  float n1 = lhFbm(q + lhFbm(q*1.6)); float n2 = lhFbm(q*3.1 + 9.);
  vec3 col = vec3(.004, .01, .03) + vec3(.02, .05, .16)*smoothstep(.3, .8, n1);
  col += vec3(.08, .85, 1.)*smoothstep(.5, .86, n1)*.8;
  col += vec3(.58, .2, 1.)*smoothstep(.45, .9, n2)*.9;
  float bandM = exp(-pow(dot(sd, normalize(vec3(.35, .75, .3)))*5., 2.));
  col += vec3(.5, .55, 1.)*bandM*lhFbm(sd*7.)*.9;
  vec3 sp = sd*72.; vec3 ip = floor(sp); vec3 fp = fract(sp) - .5; float h = lhHash(ip);
  float star = step(.962, h)*smoothstep(.24, .0, length(fp - (vec3(lhHash(ip+3.1), lhHash(ip+7.7), lhHash(ip+1.9)) - .5)*.55));
  col += mix(vec3(.7, .92, 1.), vec3(1., .78, 1.), lhHash(ip+9.))*star*(.55 + .45*sin(uT*3. + h*60.))*2.8;
  col = mix(col, vec3(0.), hole);
  return col + add;
}

vec3 bloodSky(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 col = mix(vec3(.62, .025, .035), vec3(.045, 0., .012), pow(h, .45));
  vec3 q = d*2.5; q.xz += vec2(lhFbm(q*1.3 + uT*.03), lhFbm(q*1.3 + 4. + uT*.03))*1.15;
  float cl = lhFbm(q + vec3(0., uT*.05, 0.));
  float ink = smoothstep(.47, .72, cl);
  col = mix(col, vec3(0., 0., .004), ink*.92);
  col += vec3(1.1, .09, .04)*pow(1. - ink, 3.)*smoothstep(.34, .5, cl)*.55*(1. - h);
  vec3 mc = normalize(vec3(uAx.x*.62, .36, uAx.y*.62)); float md = acos(clamp(dot(d, mc), -1., 1.));
  float disc = 1. - smoothstep(.158, .17, md); float crat = lhFbm(d*20.)*.7 + .35;
  col = mix(col, vec3(2.1, .16, .1)*crat, disc*(1. - ink*.4));
  col += vec3(1., .09, .05)*exp(-md*6.5)*.6;
  float rain = step(.992, lhH1(floor(vec2(atan(d.z, d.x)*70., d.y*10. + floor(uT*1.5)))))*smoothstep(.1, .5, h);
  col += vec3(.9, .1, .08)*rain*.7;
  return col;
}

void main(){
  vec3 d = normalize(vDir);
  vec3 ax3 = normalize(vec3(uAx.x, 0., uAx.y));
  float jag = (lhFbm(d*9. + uT*.2) - .5)*.1;
  float s = dot(d, ax3) + jag;
  float side = smoothstep(-.014, .014, s);
  vec3 col = mix(cosmos(d, ax3), bloodSky(d), side);
  // domain-expansion fronts sweep from each pole to the seam
  float ac = acos(clamp(-dot(d, ax3), -1., 1.)), ab = acos(clamp(dot(d, ax3), -1., 1.));
  float en = lhFbm(d*6.)*.4;
  float frontC = uRev.x*2.3 - en, frontB = uRev.y*2.3 - en;
  float cov = mix(1. - smoothstep(frontC - .08, frontC, ac), 1. - smoothstep(frontB - .08, frontB, ab), side);
  float revS = mix(uRev.x, uRev.y, side);
  float rim = mix(exp(-pow((ac - frontC + .04)/.05, 2.)), exp(-pow((ab - frontB + .04)/.05, 2.)), side)*step(.001, revS)*(1. - step(.995, revS));
  col += mix(vec3(.4, 1.6, 2.4), vec3(2.4, .35, .25), side)*rim*1.4;
  // the curse-line seam: black crevice, hot lips, rune ticks
  float as = abs(s);
  float core = exp(-pow(as/.007, 2.)); float lip = exp(-pow((as - .017)/.011, 2.));
  float tick = step(.55, fract(d.y*38.))*exp(-pow(as/.05, 2.))*.5;
  vec3 hotSeam = mix(vec3(2.6, 1.3, 3.2), vec3(3.4, 3.0, 3.6), uPulse);
  float seamOn = step(.001, uRev.x*uRev.y);
  col = mix(col, vec3(0.), core*.92*seamOn);
  col += hotSeam*(lip*1.3 + tick*.8)*(.65 + .35*uPulse)*seamOn;
  // shell shatter: mirror cells drop away and expose the real arena behind
  float alpha = cov;
  if (uBreak > .001) {
    vec2 uv = vec2(atan(d.z, d.x)*3.4, asin(clamp(d.y, -1., 1.))*7.);
    vec4 vr = lhVor(uv*1.9);
    float cs = abs(dot(d, ax3));
    float pr = clamp((uBreak*1.7 - cs*1.35 - vr.y*.25)/.5, 0., 1.);
    float reach = 1. - smoothstep(uBreak*1.9 - .2, uBreak*1.9, cs*1.35);
    float edge = (1. - smoothstep(0., .055, vr.x))*reach*(1. - smoothstep(.7, 1., pr));
    col *= mix(1., .55 + vr.y*.9, pr);
    col += vec3(2.4, 2.2, 2.6)*edge*1.2;
    alpha *= 1. - smoothstep(.45, 1., pr);
  }
  alpha *= uDim;
  if (alpha < .004) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

/* ------------------------------------------------------------------------------------------ FLOOR */
export const FLOOR_VS = /* glsl */`
varying vec3 vP;
void main(){ vec4 w = modelMatrix*vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;

export const FLOOR_FS = /* glsl */`
${NOISE3}
uniform float uT; uniform float uBreak; uniform float uPulse; uniform float uDim;
uniform vec2 uO; uniform vec2 uAx; uniform vec2 uGoj; uniform vec2 uSuk; uniform vec2 uRev;
uniform vec3 uShadow[3];
varying vec3 vP;

vec3 cosFloor(vec2 p, vec3 V){
  float neb = lhFbm(vec3(p*.055, uT*.03));
  vec3 col = vec3(.004, .011, .034) + mix(vec3(.02, .1, .3), vec3(.38, .12, .8), neb)*smoothstep(.35, .8, neb)*.85;
  vec2 sp = p*.85; vec2 ip = floor(sp); float h = lhH1(ip); vec2 fp = fract(sp) - .5;
  float st = step(.93, h)*smoothstep(.2, .0, length(fp + (vec2(lhH1(ip + 3.), lhH1(ip + 8.)) - .5)*.5));
  col += vec3(.7, .92, 1.)*st*(.7 + .5*sin(uT*2. + h*50.))*1.7;
  vec2 g = abs(fract(p*.16) - .5); float ln = min(g.x, g.y);
  col += vec3(.1, .8, 1.)*(1. - smoothstep(0., .014, ln))*.3*(.4 + .6*lhFbm2(vec3(p*.1, uT*.1)));
  float rr = length(p - (uGoj - uO));
  col += vec3(.2, .7, 1.)*pow(.5 + .5*sin(rr*1.3 - uT*2.2), 8.)*exp(-rr*.045)*.35;
  col += vec3(.08, .22, .5)*pow(1. - clamp(V.y, 0., 1.), 3.);
  return col;
}

vec3 bloodFloor(vec2 p, vec3 V){
  float t = uT; float e = .07;
  vec3 a = vec3(p*.34, t*.24), b = vec3(p*1.2 + 3., t*.5);
  float h = lhFbm2(a) + .35*lhFbm2(b);
  float hx = lhFbm2(a + vec3(e*.34, 0., 0.)) + .35*lhFbm2(b + vec3(e*1.2, 0., 0.));
  float hz = lhFbm2(a + vec3(0., e*.34, 0.)) + .35*lhFbm2(b + vec3(0., e*1.2, 0.));
  vec3 n = normalize(vec3(-(hx - h)/e*.45, 1., -(hz - h)/e*.45));
  vec3 L = normalize(vec3(uAx.x*.62, .45, uAx.y*.62));
  float spec = pow(max(dot(reflect(-L, n), V), 0.), 36.)*2.6;
  float fres = pow(1. - max(dot(n, V), 0.), 3.);
  vec3 col = mix(vec3(.09, 0., .01), vec3(.58, .02, .045), clamp(h*.75 + fres*.55, 0., 1.));
  col += vec3(1.1, .16, .1)*spec;
  float ink = smoothstep(.56, .7, lhFbm2(vec3(p*.12 + vec2(lhFbm2(vec3(p*.1, t*.1)), 0.)*3., t*.05)));
  col = mix(col, vec3(0., 0., .005), ink*.88);
  col += vec3(.95, .2, .14)*smoothstep(.98, 1.25, h)*.45;
  return col;
}

void main(){
  vec2 p = vP.xz - uO;
  vec3 V = normalize(cameraPosition - vP);
  vec2 per = vec2(-uAx.y, uAx.x);
  float s = dot(p, uAx);
  float jag = (lhFbm2(vec3(p*.33, uT*.2)) - .5)*1.5 + sin(dot(p, per)*.9 + uT*3.)*.1;
  s += jag;
  float side = smoothstep(-.1, .1, s);
  vec3 col = mix(cosFloor(p, V), bloodFloor(p, V), side);
  float dist = length(p);
  // distance haze into each sky's horizon colour
  float fog = smoothstep(26., 120., dist);
  col = mix(col, mix(vec3(.03, .045, .16), vec3(.34, .014, .03), side), fog*.8);
  // domain fronts: each side floods outward from its own caster
  float dg = length(vP.xz - uGoj), ds = length(vP.xz - uSuk);
  float en = (lhFbm2(vec3(p*.12, 1.)) - .5)*7.;
  float frontC = uRev.x*150., frontB = uRev.y*150.;
  float cov = mix(1. - smoothstep(frontC - 1.6, frontC, dg + en), 1. - smoothstep(frontB - 1.6, frontB, ds + en), side);
  float revS = mix(uRev.x, uRev.y, side);
  float rim = mix(exp(-pow((dg + en - frontC + .8)/.8, 2.)), exp(-pow((ds + en - frontB + .8)/.8, 2.)), side);
  rim *= step(.001, revS)*(1. - step(.995, revS));
  col += mix(vec3(.4, 1.6, 2.6), vec3(2.8, .3, .2), side)*rim*1.8;
  // seam: a black crevice with white-violet lips and rune ticks, plus fractures
  float as = abs(s);
  float core = exp(-pow(as/.1, 2.)); float lip = exp(-pow((as - .2)/.09, 2.));
  float ticks = step(.55, fract(dot(p, per)*1.3))*exp(-pow(as/.9, 2.))*.6;
  float fr = (1. - smoothstep(0., .05, abs(lhFbm2(vec3(p*.45, 3.)) - .5)))*exp(-as*.14)*.7;
  vec3 hotSeam = mix(vec3(2.6, 1.3, 3.2), vec3(3.4, 3.0, 3.6), uPulse);
  float seamOn = step(.001, uRev.x*uRev.y);
  col = mix(col, vec3(0.), core*.9*seamOn);
  col += hotSeam*(lip*1.4 + ticks*.7 + fr*.6)*(.6 + .4*uPulse)*seamOn;
  // fighter contact shadows
  float sh = 0.;
  for (int i = 0; i < 3; i++) { vec3 q = uShadow[i]; sh += smoothstep(q.z, q.z*.25, length(vP.xz - q.xy))*step(.01, q.z); }
  col *= 1. - .6*clamp(sh, 0., 1.);
  float alpha = cov*(1. - smoothstep(98., 128., dist));
  if (uBreak > .001) {
    vec4 vr = lhVor(p*.2);
    vec2 cc = vr.zw/.2;
    float pr = clamp((uBreak*1.7 - length(cc)/48. - vr.y*.25)/.5, 0., 1.);
    float reach = 1. - smoothstep(uBreak*1.9*48. - 10., uBreak*1.9*48., length(cc));
    float edge = (1. - smoothstep(0., .06, vr.x))*reach*(1. - smoothstep(.7, 1., pr));
    col *= mix(1., .5 + vr.y, pr);
    col += vec3(2.4, 2.2, 2.6)*edge*1.3;
    alpha *= 1. - smoothstep(.45, 1., pr);
  }
  alpha *= uDim;
  if (alpha < .004) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

/* ------------------------------------------------------------------------------------------ FIRE */
/**
 * Volumetric fire. A unit box is the proxy volume; the fragment shader marches the view ray through it,
 * sampling animated 3-D fbm density, integrating blackbody emission and soot absorption.
 * uMode 0 = column (rises along +Y), 1 = arrow (streams backwards along -Z with a bright head at +Z).
 * Output is premultiplied, so hot cores are additive while soot genuinely darkens what is behind it.
 */
export const FIRE_VS = /* glsl */`
varying vec3 vObj; varying vec3 vCam;
void main(){
  vObj = position;
  vCam = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.);
}
`;

export const FIRE_FS = /* glsl */`
${NOISE3}
uniform float uT; uniform float uI; uniform float uMode; uniform vec3 uScale; uniform float uSeed;
uniform vec3 uHot; uniform vec3 uMid; uniform float uSoot;
varying vec3 vObj; varying vec3 vCam;

float density(vec3 p, out float heat){
  float u, r;
  vec3 q;
  float prof;
  if (uMode < .5) {
    u = clamp(p.y + .5, 0., 1.); r = length(p.xz)*2.;
    q = vec3(p.x*uScale.x, p.y*uScale.y - uT*5.2, p.z*uScale.z)*.34 + uSeed;
    float base = 1. - smoothstep(.0, 1., r*(.7 + .65*u));
    float n = lhFbm(q); n = n*1.35 - .05;
    prof = base*(1. - smoothstep(.35, 1., u + (n - .5)*.5))*smoothstep(0., .04, u);
    heat = clamp(prof*1.6*(1.1 - u*.9), 0., 1.);
    return clamp(prof*(n + .15)*2.1, 0., 1.6)*uI;
  }
  u = clamp(p.z + .5, 0., 1.); r = length(p.xy)*2.;
  q = vec3(p.x*uScale.x, p.y*uScale.y, p.z*uScale.z + uT*9.)*.42 + uSeed;
  float tail = 1. - u;
  float head = smoothstep(.72, .96, u);
  float rad = mix(.25 + .75*smoothstep(0., .6, tail), .8, head)*(1. - smoothstep(.94, 1., u));
  float n = lhFbm(q)*1.3;
  prof = (1. - smoothstep(0., 1., r/max(rad, .05) + (n - .5)*.55))*smoothstep(0., .1, tail*1.2 + .05);
  heat = clamp(prof*1.5*(.55 + .8*u), 0., 1.);
  return clamp(prof*(n + .25)*2.2, 0., 1.8)*uI;
}

void main(){
  if (uI < .005) discard;
  vec3 ro = vCam; vec3 rd = normalize(vObj - ro);
  vec3 inv = 1./rd; vec3 t0 = (-.5 - ro)*inv, t1 = (.5 - ro)*inv;
  vec3 tmin = min(t0, t1), tmax = max(t0, t1);
  float ta = max(max(tmin.x, tmin.y), max(tmin.z, 0.)), tb = min(min(tmax.x, tmax.y), tmax.z);
  if (tb <= ta) discard;
  const int N = 26;
  float dt = (tb - ta)/float(N);
  float jit = lhH1(gl_FragCoord.xy + uT)*dt;
  vec3 acc = vec3(0.); float T = 1.;
  float wl = length(rd*uScale);
  for (int i = 0; i < N; i++) {
    vec3 p = ro + rd*(ta + jit + dt*float(i));
    float heat; float d = density(p, heat);
    if (d > .01) {
      float stp = dt*wl;
      vec3 em = heat > .66 ? mix(uMid*2.4, uHot*3.4, (heat - .66)/.34) : mix(uMid*.35, uMid*2.4, heat/.66);
      acc += T*em*d*stp*1.15;
      T *= exp(-d*stp*(.85 + uSoot*(1. - heat)*2.2));
      if (T < .03) break;
    }
  }
  float a = 1. - T;
  if (a < .01 && dot(acc, acc) < .0004) discard;
  gl_FragColor = vec4(acc, a);
}
`;

/* ------------------------------------------------------------------------------------------ SINGULARITY */
export const DISC_VS = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }
`;
export const DISC_FS = /* glsl */`
${NOISE3}
uniform float uT; uniform float uA; uniform vec3 uC1; uniform vec3 uC2;
varying vec2 vUv;
void main(){
  vec2 p = vUv*2. - 1.; float r = length(p); float an = atan(p.y, p.x);
  float rad = smoothstep(.22, .4, r)*(1. - smoothstep(.72, 1., r));
  float sw = .5 + .5*sin(an*7. - uT*7. + r*22.)*(.5 + .5*sin(an*3. + uT*3.));
  float n = lhFbm2(vec3(cos(an)*r*3., sin(an)*r*3., uT*.8 + r*4.));
  float k = rad*(sw*.7 + n*.7);
  vec3 col = mix(uC2, uC1, smoothstep(.3, .75, 1. - r + n*.3));
  gl_FragColor = vec4(col*(1. + 3.*k)*k*uA, 1.);
}
`;
export const HALO_VS = /* glsl */`
varying vec3 vN; varying vec3 vV;
void main(){ vec4 w = modelMatrix*vec4(position, 1.); vN = normalize(mat3(modelMatrix)*normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
export const HALO_FS = /* glsl */`
uniform vec3 uC; uniform float uA;
varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uC*f*3.*uA, 1.); }
`;

/* ------------------------------------------------------------------------------------------ RIFT */
export const RIFT_VS = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }
`;
export const RIFT_FS = /* glsl */`
${NOISE3}
uniform float uK; uniform vec3 uC; uniform float uSeed;
varying vec2 vUv;
void main(){
  float u = vUv.x; float v = vUv.y - .5;
  float open = sin(3.14159*u);
  float wob = (lhFbm2(vec3(u*9., uSeed, 0.)) - .5)*.1;
  float w = (.02 + .17*uK)*open;
  float dd = abs(v + wob*open);
  float inside = 1. - smoothstep(w*.6, w, dd);
  float lip = exp(-pow((dd - w)/(.012 + .02*open), 2.));
  float fade = 1. - smoothstep(.55, 1., uK);
  vec3 col = uC*3.2*lip*fade;
  float a = inside*(1. - smoothstep(.6, 1., uK));
  gl_FragColor = vec4(col, clamp(a*.96, 0., 1.));
}
`;

/* ------------------------------------------------------------------------------------------ MIRROR SHARDS */
export const SHARD_VS = /* glsl */`
attribute vec3 aBary; attribute vec4 aDir; attribute vec4 aRnd;
uniform float uK; uniform vec3 uAx3;
varying vec3 vB; varying float vHeat; varying float vSide; varying vec3 vNrm; varying vec3 vV;
mat3 rotAxis(vec3 a, float ang){ float c = cos(ang), s = sin(ang), t = 1. - c; return mat3(
  t*a.x*a.x + c, t*a.x*a.y + s*a.z, t*a.x*a.z - s*a.y,
  t*a.x*a.y - s*a.z, t*a.y*a.y + c, t*a.y*a.z + s*a.x,
  t*a.x*a.z + s*a.y, t*a.y*a.z - s*a.x, t*a.z*a.z + c); }
void main(){
  vec3 dir = aDir.xyz; float size = aDir.w;
  vec3 up = abs(dir.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
  vec3 tx = normalize(cross(up, dir)); vec3 ty = cross(dir, tx);
  vec3 local = (position.x*tx + position.y*ty)*size;
  float delay = aRnd.x*.35 + (1. - abs(dot(dir, uAx3)))*.0 + abs(dot(dir, uAx3))*.25;
  float q = clamp((uK*1.45 - delay)/.9, 0., 1.);
  vec3 axis = normalize(vec3(aRnd.y - .5, aRnd.z - .5, aRnd.w - .5) + vec3(1e-3));
  local = rotAxis(axis, q*q*(4. + aRnd.w*9.))*local;
  vec3 center = dir*(96. + aRnd.y*6.);
  center += dir*q*q*(70. + aRnd.z*120.) + axis*q*(10. + aRnd.w*25.);
  center.y -= q*q*q*30.;
  vec3 wp = (modelMatrix*vec4(center + local, 1.)).xyz;
  vHeat = 1. - q; vB = aBary; vSide = step(0., dot(dir, uAx3));
  vNrm = normalize(mat3(modelMatrix)*dir);
  vV = cameraPosition - wp;
  gl_Position = uK < .001 ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*vec4(wp, 1.);
}
`;
export const SHARD_FS = /* glsl */`
varying vec3 vB; varying float vHeat; varying float vSide; varying vec3 vNrm; varying vec3 vV;
void main(){
  float e = min(min(vB.x, vB.y), vB.z);
  float edge = 1. - smoothstep(0., .07, e);
  float f = abs(dot(normalize(vNrm), normalize(vV)));
  vec3 cosm = mix(vec3(.12, .5, 1.1), vec3(.7, .3, 1.3), vB.y);
  vec3 blood = mix(vec3(.9, .05, .04), vec3(.25, .0, .02), vB.z);
  vec3 col = mix(cosm, blood, vSide)*(.25 + 1.3*pow(f, 2.)*(.6 + .5*vB.x));
  col += vec3(2.6, 2.4, 2.8)*edge*(.4 + .8*vHeat);
  float a = (.2 + .5*edge)*(.4 + .6*vHeat);
  gl_FragColor = vec4(col*a*1.6, 1.);
}
`;
