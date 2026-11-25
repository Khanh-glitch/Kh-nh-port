/**
 * GLSL for LIÊN HỢP · HẢI QUÂN HUYỀN THOẠI — "Thiên Địa Nghiền Nát"
 * Garb (Đỏ Huyết · Đen Vũ Trụ) × Senguko (Vàng Kim 24K).
 *
 * Every shader is stateless: motion comes from a few shared uniforms, so the whole cinematic is a
 * handful of draw calls (sky vortex, sigil floor, cloud deck, mandala, palm, star, column, dome, slabs).
 * All noise is analytic (no textures) so nothing has to be uploaded or disposed besides materials.
 */
export const HQ_COMMON = /* glsl */`
#define HQPI 3.14159265
float hq1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2  hq2(vec2 p){ return vec2(hq1(p), hq1(p + vec2(17.3, 9.1))); }
float hqN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(hq1(i), hq1(i + vec2(1., 0.)), f.x), mix(hq1(i + vec2(0., 1.)), hq1(i + vec2(1., 1.)), f.x), f.y); }
float hqF(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*hqN(p); p = p*2.03 + vec2(7.1, 3.3); a *= .5; } return s; }
float hq3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
float hqN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f);
  return mix(mix(mix(hq3(i), hq3(i + vec3(1., 0., 0.)), f.x), mix(hq3(i + vec3(0., 1., 0.)), hq3(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(hq3(i + vec3(0., 0., 1.)), hq3(i + vec3(1., 0., 1.)), f.x), mix(hq3(i + vec3(0., 1., 1.)), hq3(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
float hqSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.); return length(pa - ba*h); }
float hqRing(float r, float R, float w){ return smoothstep(w, w*.3, abs(r - R)); }
vec2  hqRot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }

// regular star polygon {n/k}: distance to the nearest chord (3 neighbours so crossings stay clean)
float hqStar(vec2 p, float n, float k, float R, float w, float rot){
  float sec = 2.*HQPI/n, a = atan(p.y, p.x), off = .5*k*sec + rot;
  float base = floor((a - off)/sec + .5), best = 1e3;
  float cd = R*cos(k*HQPI/n), hl = R*sin(k*HQPI/n);
  for (int i = -1; i <= 1; i++) {
    float am = (base + float(i))*sec + off;
    vec2 nm = vec2(cos(am), sin(am)), pm = vec2(-nm.y, nm.x);
    float d = max(abs(dot(p, nm) - cd), abs(dot(p, pm)) - hl);
    best = min(best, d);
  }
  return smoothstep(w, w*.3, best);
}
// seigaiha — interlocking wave scales of the Navy; returns concentric ring lines
float hqSeig(vec2 p){
  float py = p.y*2., top = floor(py) + 2.;
  for (int k = 0; k < 4; k++) {
    float j = top - float(k), ox = mod(j, 2.)*.5;
    float cx = floor(p.x - ox + .5) + ox;
    float d = length(vec2(p.x - cx, p.y - j*.5));
    if (d <= 1.) return smoothstep(.06, .02, abs(fract(d*4.) - .5)*.5)*(.55 + .45*d) + smoothstep(.86, .96, d)*smoothstep(1., .94, d)*.9;
  }
  return 0.;
}
// brush-stroke script band (pseudo kanji) on an annulus: x = radius, y = angle
float hqGlyph(vec2 pol, float r0, float r1, float cells, float seed){
  float v = (pol.x - r0)/(r1 - r0);
  if (v < 0. || v > 1.) return 0.;
  float u = (pol.y/(2.*HQPI) + .5)*cells, cid = floor(u);
  vec2 f = vec2(fract(u), v);
  float d = 1e3;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec2 a = hq2(vec2(cid, k*7.3 + seed)), b = hq2(vec2(cid + 3.7, k*3.1 + seed));
    a = .16 + .68*floor(a*3.)/2.; b = .16 + .68*floor(b*3.)/2.;
    d = min(d, hqSeg(f, a, b));
  }
  return step(.2, hq1(vec2(cid, seed)))*smoothstep(.075, .035, d)*smoothstep(0., .12, v)*smoothstep(1., .88, v);
}
vec2 hqVor(vec2 x){
  vec2 n = floor(x), f = fract(x); float d1 = 8., d2 = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)); vec2 r = g + hq2(n + g) - f; float d = length(r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(d1, d2);
}
`;

/* ------------------------------------------------------------------------------------------ SKY */
export const SKY_VS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize(position); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }
`;
/** The Haki galaxy: a red-black spiral vortex above the arena, drained toward Garb's fist. */
export const SKY_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uK, uPulse, uDrain, uGoldH, uRift;
uniform vec3 uFist;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec2 p = d.xz/(d.y + .42);
  float r = length(p), a = atan(p.y, p.x);
  float sw = a + 2.6*log(r + .12) - uT*.22;
  float arms = pow(.5 + .5*cos(sw*2.), 1.6);
  float n  = hqF(vec2(sw*1.3, log(r + .1)*3.1) + vec2(0., uT*.05));
  float n2 = hqF(vec2(sw*3.1 + 4., r*2.2) - uT*.07);
  float neb = (arms*.8 + .35)*exp(-r*.55)*(.35 + 1.1*n)*smoothstep(0., .25, d.y + .12);
  vec3 col = vec3(.004, 0., .01);
  col += vec3(.34, 0., .035)*neb*.55 + vec3(.95, .03, .06)*pow(neb, 2.4)*.45;
  col *= 1. - smoothstep(.5, .75, n2)*.85;
  col += vec3(1.5, .35, .3)*exp(-r*r*3.2)*(.9 + .4*sin(uT*3.))*.3;
  vec3 sd = d*170.; vec3 id = floor(sd); float h = hq3(id);
  col += vec3(1., .8, .8)*step(.985, h)*smoothstep(.35, 0., length(fract(sd) - .5))*(.6 + .4*sin(uT*3. + h*60.))*1.8*(1. - neb*.4);
  float vein = smoothstep(.022, 0., abs(hqN3(d*vec3(6., 10., 6.) + vec3(0., uT*.25, 0.)) - .5));
  col += vec3(1.6, .08, .12)*vein*smoothstep(.2, .8, d.y)*(.25 + .5*uPulse + .5*uRift);
  float fd = max(dot(d, uFist), 0.);
  col = mix(col, col*.22, uDrain*.8);
  col += vec3(2., .25, .2)*pow(fd, 90.)*uDrain*1.5 + vec3(1., .1, .12)*pow(fd, 12.)*uDrain*.5;
  col += vec3(2.1, 1.3, .34)*exp(-pow(d.y/.11, 2.))*uGoldH*(.7 + .3*hqN(vec2(atan(d.z, d.x)*6., uT*.3)));
  col += vec3(.12, .01, .015)*uPulse*max(d.y, 0.);
  gl_FragColor = vec4(col, uK);
}
`;

/* ----------------------------------------------------------------------------- FLOOR · SIGIL */
/**
 * Đại Trận Đồ Hải Quân Hoàng Kim. Pure sacred geometry: {12/5} star, hexagram, {8/3} octagram, rose-curve lotus,
 * wavy shock rings, seigaiha scales and two script bands, drawn outward from the target by uDraw.
 */
export const SIGIL_FN = /* glsl */`
uniform float uT, uDraw, uCrack, uLock, uGrav, uPulse, uHeat, uSpin, uGold, uAlpha;
uniform vec2 uO; uniform vec3 uShadow[3];
vec3 hqFloor(vec2 xz){
  vec2 q = xz - uO; float r = length(q), a = atan(q.y, q.x);
  vec3 col = vec3(.016, .012, .02) + vec3(.035, .022, .03)*hqF(q*.33);
  col += vec3(.7, .42, .08)*hqSeig(q/2.4)*.1*(.35 + .65*smoothstep(8., 34., r));
  float front = uDraw*37., vis = 1. - smoothstep(front - 1.6, front, r);
  float edge = exp(-pow((r - front)/1.1, 2.))*step(.001, uDraw)*step(uDraw, .999);
  vec2 qs = hqRot(q, uSpin);
  float L = 0.;
  L += hqRing(r, 31., .32) + hqRing(r, 30.2, .09) + hqRing(r, 25., .14) + hqRing(r, 23., .3);
  L += hqRing(r, 15.5, .16) + hqRing(r, 9.6, .28) + hqRing(r, 8.8, .08) + hqRing(r, 4.6, .2);
  L += hqRing(r + .38*sin(a*18. - uT*2.2), 17.8, .13);
  L += step(.62, fract(a*120./(2.*HQPI)))*smoothstep(.3, .0, abs(r - 30.7) - .3);
  L += hqGlyph(vec2(r, a + uSpin*.4), 25.5, 29.8, 96., 1.7)*.9 + hqGlyph(vec2(r, a - uSpin*.7), 18.4, 22.5, 60., 4.1)*.8;
  L += hqStar(qs, 12., 5., 22.8, .17, 0.)*1.1;
  L += hqStar(hqRot(q, -uSpin*1.3), 6., 2., 15.2, .2, .26)*1.1;
  L += hqStar(hqRot(q, uSpin*2.1), 8., 3., 9.4, .16, 0.);
  float lot = abs(r - 3.9*abs(cos(4.*(a + uSpin*1.5))));
  L += smoothstep(.15, .04, lot)*step(r, 4.4);
  L += smoothstep(.1, .02, min(abs(q.x), abs(q.y)))*step(r, 8.6)*step(1.5, r)*.6;
  vec3 gold = vec3(2.7, 1.75, .5), hotc = vec3(3., 2.6, 1.6);
  col += gold*L*vis*(.8 + .25*uPulse);
  col += hotc*edge*.8*(.4 + .6*hqN(vec2(a*14., uT*3.)));
  float pr = fract(uT*.33)*36.;
  col += vec3(2.2, 1.2, .3)*exp(-pow((r - pr)/.9, 2.))*(1. - pr/36.)*uPulse*vis;
  col += vec3(1.1, .6, .12)*uGrav*(.5 + .5*sin(r*1.1 + uT*7.))*exp(-r/17.)*vis*.55;
  vec2 vq = hqVor(q*.9);
  col += (gold*1.3*exp(-r*r/6.) + hotc*smoothstep(.25, .0, vq.y - vq.x)*exp(-r*r/20.)*.6)*uLock;
  vec2 w = q + (vec2(hqN(q*.45), hqN(q*.45 + 9.)) - .5)*2.2;
  vec2 v1 = hqVor(w/8.5), v2 = hqVor(w/3.1 + 4.);
  float cf = uCrack*60.;
  float crack = smoothstep(.07, .0, v1.y - v1.x) + smoothstep(.06, .0, v2.y - v2.x)*.7*smoothstep(0., 20., cf - r);
  float cm = 1. - smoothstep(cf - 3., cf, r);
  vec3 cc = mix(vec3(3., .55, .12), vec3(3., 2.3, 1.1), clamp(uGold, 0., 1.));
  cc = mix(cc, vec3(3., .12, .1), uHeat*.6);
  col += cc*crack*cm*(.65 + .35*hqN(q*.8 + uT))*mix(.55, 1., uHeat);
  for (int i = 0; i < 3; i++) { vec3 s = uShadow[i]; col *= 1. - s.z*.5*exp(-dot(xz - s.xy, xz - s.xy)/2.2); }
  col *= exp(-max(r - 40., 0.)/55.);
  return col;
}
`;
export const FLOOR_VS = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
export const FLOOR_FS = /* glsl */`
${HQ_COMMON}
${SIGIL_FN}
varying vec3 vW;
void main(){ gl_FragColor = vec4(hqFloor(vW.xz), uAlpha); }
`;

/* ---------------------------------------------------------------------------- SLABS (GPU rigid fall) */
export const SLAB_VS = /* glsl */`
attribute vec3 aCenter; attribute vec3 aVel; attribute vec3 aAxis; attribute vec4 aMisc; // x spin, y delay, z side, w height 0..1
uniform float uBT, uG;
varying vec2 vRest; varying float vSide, vY, vTau, vDepth;
void main(){
  float tau = max(0., uBT - aMisc.y);
  float ang = aMisc.x*tau;
  vec3 k = aAxis, lp = position;
  float c = cos(ang), s = sin(ang);
  lp = lp*c + cross(k, lp)*s + k*dot(k, lp)*(1. - c);
  vec3 wp = aCenter + lp + aVel*tau + vec3(0., -.5*uG*tau*tau, 0.);
  vRest = aCenter.xz + position.xz; vSide = aMisc.z; vY = aMisc.w; vTau = tau; vDepth = wp.y;
  gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.);
}
`;
export const SLAB_FS = /* glsl */`
${HQ_COMMON}
${SIGIL_FN}
varying vec2 vRest; varying float vSide, vY, vTau, vDepth;
void main(){
  vec3 col;
  if (vSide < .5) col = hqFloor(vRest);
  else if (vSide < 1.5) col = mix(vec3(2.4, .32, .06), vec3(.035, .026, .03), smoothstep(.0, .6, vY)) + vec3(2.7, 1.75, .5)*smoothstep(.9, 1., vY)*.9;
  else col = vec3(1.1, .12, .04)*(.6 + .4*hqN(vRest*.7));
  col += vec3(2.8, .6, .12)*smoothstep(0., .2, vTau)*(1. - smoothstep(.3, 1.6, vTau))*(vSide > .5 ? 1. : .35);
  col *= smoothstep(-34., -6., vDepth);
  gl_FragColor = vec4(col, 1.);
}
`;

/* ---------------------------------------------------------------------------- ABYSS under the floor */
export const ABYSS_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uK, uHeat;
varying vec3 vW;
void main(){
  vec2 q = vW.xz; float r = length(q);
  float n = hqF(q*.12 + vec2(uT*.1, -uT*.08)), n2 = hqF(q*.31 - uT*.15);
  float vein = smoothstep(.06, .0, abs(n - .5)) + smoothstep(.05, .0, abs(n2 - .52))*.7;
  vec3 col = vec3(.02, 0., .01) + vec3(3., .55, .1)*vein*(.7 + uHeat) + vec3(1.4, .1, .12)*smoothstep(.55, .85, n)*.6;
  col += vec3(3., 1.8, .8)*exp(-r*r/60.)*uHeat*1.2;
  col *= exp(-r/60.);
  gl_FragColor = vec4(col, uK);
}
`;

/* -------------------------------------------------------------------------------- CLOUD DECK + MANDALA */
export const CLOUD_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uK, uHole, uPulse, uGold;
varying vec3 vW;
void main(){
  vec2 p = vW.xz; float r = length(p);
  float c = hqF(p*.045 + vec2(uT*.02, 0.))*.9 + hqF(p*.11 - uT*.03)*.35;
  float dens = smoothstep(.38, .9, c);
  float hole = smoothstep(uHole*.82, uHole, r);
  float a = dens*hole*uK*(1. - smoothstep(55., 78., r));
  vec3 col = mix(vec3(.05, .012, .03), vec3(.2, .05, .06), c);
  col += vec3(2.4, 1.5, .4)*exp(-pow((r - uHole)/3.4, 2.))*uGold*(.5 + .5*c);
  col += vec3(2.6, .12, .15)*smoothstep(.62, .5, abs(hqN3(vec3(p*.09, uT*.8)) - .5)*2.)*uPulse*.6;
  gl_FragColor = vec4(col*a, a);
}
`;
export const MANDALA_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uK, uA;
varying vec2 vUv;
void main(){
  vec2 q = (vUv - .5)*2.; float r = length(q), a = atan(q.y, q.x);
  float sp = uT*.18, rv = smoothstep(uK*1.05, uK*1.05 - .12, r);
  float L = hqRing(r, .985, .012) + hqRing(r, .93, .008) + hqRing(r, .2, .01) + hqRing(r, .12, .014);
  L += hqRing(r + .014*sin(a*24. - uT*3.), .79, .007) + hqRing(r + .011*sin(a*16. + uT*2.4), .72, .006);
  L += smoothstep(.014, .0, abs(r - .62*(.55 + .45*abs(cos(8.*(a + sp))))))*step(r, .7);
  L += smoothstep(.012, .0, abs(r - .42*(.5 + .5*abs(cos(4.*(a - sp*1.4))))))*step(r, .46);
  L += hqGlyph(vec2(r*30., a + sp), 25.6, 28.1, 120., 7.7)*.8;
  L += smoothstep(.12, .0, abs(fract(a*24./(2.*HQPI) + sp*1.3) - .5))*step(.21, r)*step(r, .7)*.25;
  vec3 col = vec3(2.4, 1.5, .4)*L + vec3(1.3, .75, .15)*smoothstep(.8, 0., r)*.07 + vec3(3., 2.4, 1.4)*exp(-r*r*30.)*.45;
  col += vec3(3., 2.6, 1.8)*exp(-pow((r - uK)/.04, 2.))*step(uK, .99);
  gl_FragColor = vec4(col*rv*uA, 1.);
}
`;

/* ------------------------------------------------------------------------------ PALM (24K gold) */
export const GOLD_VS = /* glsl */`
varying vec3 vW; varying vec3 vL;
void main(){ vL = position; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`;
export const GOLD_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uGlow, uA;
varying vec3 vW; varying vec3 vL;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  vec3 R = reflect(-V, N);
  vec3 env = mix(vec3(.2, .08, .012), vec3(1.3, .74, .15), smoothstep(-.5, .1, R.y));
  env = mix(env, vec3(2., 1.5, .68), smoothstep(.1, .9, R.y));
  env += vec3(2.6, 2.2, 1.4)*pow(max(dot(R, normalize(vec3(.4, .8, .3))), 0.), 40.);
  env += vec3(1.8, .2, .2)*pow(max(dot(R, normalize(vec3(-.6, .5, -.4))), 0.), 20.)*.55;
  float fr = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 col = env*.82 + vec3(1.3, .85, .22)*fr*.8;
  col *= .93 + .07*sin(vL.x*34. + vL.y*22.);
  col += uGlow*vec3(1.2, .7, .14)*(.45 + .55*hqN(vL.xy*5. + uT*1.5));
  gl_FragColor = vec4(col*uA, 1.);
}
`;

/* ---------------------------------------------------------------- AURA SHELL (gold 24K / haki black) */
export const SHELL_VS = /* glsl */`
uniform float uInfl;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 p = position + normal*uInfl;
  vec4 mv = modelViewMatrix*vec4(p, 1.);
  vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vW = (modelMatrix*vec4(p, 1.)).xyz;
  gl_Position = projectionMatrix*mv;
}
`;
export const SHELL_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uI, uMode;
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.7);
  float bands = .6 + .4*sin(vW.y*7. - uT*5.);
  if (uMode < .5) {
    vec3 g = vec3(2.8, 1.8, .45)*(fr*1.5 + .55)*bands;
    gl_FragColor = vec4(g*uI, 0.);
  } else {
    float vein = smoothstep(.07, .0, abs(hqN3(vW*2.6 + vec3(0., uT*1.4, 0.)) - .5)) + smoothstep(.04, .0, abs(hqN3(vW*7. - uT*2.) - .5))*.6;
    vec3 red = vec3(3., .18, .2)*(vein*1.4 + fr*1.1);
    gl_FragColor = vec4(red*uI, .55*uI);
  }
}
`;

/* ------------------------------------------------------------------ HAKI STAR (core / flare / nebula) */
export const STAR_VS = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){ vL = position; vec4 mv = modelViewMatrix*vec4(position, 1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }
`;
export const STAR_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uI;
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  float fr = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 2.4);
  float v = smoothstep(.09, .0, abs(hqN3(vL*2.2 + vec3(0., uT*.9, 0.)) - .5)) + smoothstep(.05, .0, abs(hqN3(vL*5. + uT) - .5))*.6;
  vec3 col = vec3(.012, 0., .012) + vec3(3., .25, .2)*v*(.6 + uI) + vec3(2.5, .2, .25)*fr*(.8 + uI) + vec3(3., 1.8, 1.5)*pow(fr, 6.)*uI;
  gl_FragColor = vec4(col, 1.);
}
`;
export const FLARE_VS = /* glsl */`
uniform float uScale; varying vec2 vUv;
void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0., 0., 0., 1.); mv.xy += position.xy*uScale; gl_Position = projectionMatrix*mv; }
`;
export const FLARE_FS = /* glsl */`
uniform float uI, uT; uniform vec3 uC; varying vec2 vUv;
void main(){
  vec2 p = (vUv - .5)*2.; float r = length(p);
  float glow = 1./(1. + r*r*14.), s1 = exp(-abs(p.x)*38.)*exp(-abs(p.y)*2.2) + exp(-abs(p.y)*38.)*exp(-abs(p.x)*2.2);
  vec2 d = vec2(p.x + p.y, p.x - p.y)*.7071; float s2 = (exp(-abs(d.x)*55.)*exp(-abs(d.y)*3.5) + exp(-abs(d.y)*55.)*exp(-abs(d.x)*3.5))*.55;
  float f = (glow*.9 + s1 + s2)*smoothstep(1., .55, r)*uI;
  gl_FragColor = vec4(uC*f*(1. + .08*sin(uT*30.)), 1.);
}
`;
export const NEB_VS = /* glsl */`
attribute vec4 aR;
uniform float uK, uT, uR, uSize; uniform vec3 uC;
varying vec3 vCol; varying float vA;
void main(){
  float u = clamp((uK - aR.x*.55)/.45, 0., 1.);
  float ph = aR.y*6.2832, el = .22 + aR.z*1.1;
  float e = pow(u, 1.7), R0 = uR*(.45 + aR.w*.9);
  float sw = ph + e*6. + uT*.35, ce = el*(1. - e*.55);
  vec3 dir = vec3(cos(sw)*cos(ce), sin(el)*(1. - e), sin(sw)*cos(ce));
  vec4 mv = modelViewMatrix*vec4(uC + dir*R0*(1. - e), 1.);
  gl_Position = projectionMatrix*mv;
  vA = step(.001, u)*(1. - smoothstep(.94, 1., u));
  gl_PointSize = clamp(uSize*(.45 + aR.w)*(26./max(1., -mv.z)), 1., 30.);
  vCol = mix(vec3(.9, .03, .1), vec3(3., .7, .55), e);
}
`;
export const NEB_FS = /* glsl */`
varying vec3 vCol; varying float vA;
void main(){ vec2 c = gl_PointCoord - .5; float d = length(c); if (d > .5) discard; gl_FragColor = vec4(vCol*(1. - d*2.)*vA*1.4, 1.); }
`;

/* -------------------------------------------------------------------- GALAXY COLUMN + BLAST DOME */
export const COLUMN_VS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position, 1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }
`;
/** Galaxy Impact: swirling red-black nebula around a white-hot core, premultiplied so the dark body occludes. */
export const COLUMN_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uLen, uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  float fr = max(dot(normalize(vN), normalize(vV)), 0.), core = pow(fr, 1.5);
  float ang = vUv.x*6.2832;
  float sp = hqF(vec2(ang*1.2 + vUv.y*uLen*.05, vUv.y*uLen*.12 - uT*9.));
  float sw = .5 + .5*sin(ang*3. + vUv.y*uLen*.25 - uT*16.);
  vec3 c = mix(vec3(.9, .02, .05), vec3(3., 1.1, .9), core*core)*(.35 + .9*sp) + vec3(2., .1, .2)*sw*.3*(1. - core);
  c += vec3(3., 2.6, 2.4)*step(.985, hq1(floor(vec2(ang*10., vUv.y*uLen*.8 + uT*30.))))*1.5;
  float end = smoothstep(0., .04, vUv.y)*smoothstep(1., .93, vUv.y);
  float dark = (.55*(1. - core)*(.4 + sp))*end*uA;
  gl_FragColor = vec4(c*core*end*uA, dark);
}
`;
export const BLAST_VS = /* glsl */`
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vD;
void main(){ vUv = uv; vD = position; vec4 mv = modelViewMatrix*vec4(position, 1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }
`;
export const BLAST_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float a = atan(d.z, d.x), e = asin(clamp(d.y, 0., 1.));
  float g1 = .5 + .5*sin(a*14. + e*22. - uT*6.), g2 = .5 + .5*sin(-a*9. + e*30. + uT*9.);
  float inter = smoothstep(.8, 1., g1*g2*1.7);
  vec2 v = hqVor(vec2(a*5., e*8.) + uT*.2); float cell = smoothstep(.06, .0, v.y - v.x);
  float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
  vec3 gold = vec3(3., 2., .55), red = vec3(2.4, .12, .16);
  vec3 c = gold*smoothstep(.5, 1., g1)*.5 + red*smoothstep(.5, 1., g2)*.6 + vec3(3.)*inter*1.4 + mix(gold, red, clamp(e/1.4, 0., 1.))*fr*1.5 + vec3(3., 2.4, 1.6)*cell*.8;
  float dark = (1. - fr)*.4*g2;
  gl_FragColor = vec4(c*uA*.55, dark*uA);
}
`;
/** Volumetric god-rays: a cone of gold light from the palm with drifting dust streaks. */
export const RAY_FS = /* glsl */`
${HQ_COMMON}
uniform float uT, uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  float fr = pow(max(dot(normalize(vN), normalize(vV)), 0.), 1.2);
  float st = .55 + .45*hqN(vec2(vUv.x*26., vUv.y*3. - uT*1.6));
  float a = fr*st*smoothstep(0., .12, vUv.y)*(1. - smoothstep(.55, 1., vUv.y))*uA;
  gl_FragColor = vec4(vec3(2.6, 1.75, .55)*a, 1.);
}
`;
