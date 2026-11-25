/**
 * LIÊN HỢP AVENGERS — shader library (WebGL2 via three ShaderMaterial, GLSL1-style).
 *
 * Research notes (all re-implemented from scratch, no code copied):
 *  - hexagonal tiling distance: Inigo Quilez "Hexagonal Grid" (hexgrid / hexd)
 *  - signed polygon distance + star polygons {n/k} for the Valknut / octagram / reactor marks
 *  - Fresnel-weighted additive shells for layered beams (core / body / halo), scroll-noise flow
 *    along the beam axis
 *  - barycentric wireframe trick for faceted domes (edge = min(bary))
 *  - procedural runes: random strokes on a 3x5 lattice inside a glyph cell
 * Every effect is time-driven by the shared `uT` and a handful of scalar controls so the
 * director can scrub it from confirmed scene time.
 */

export const COMMON = /* glsl */`
#define PI 3.14159265359
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * n2(p); p = p * 2.03 + vec2(7.1, 3.7); a *= .5; } return s; }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float poly(vec2 p, float n, float r){ float a = atan(p.x, p.y) + PI; float s = 2. * PI / n; return cos(floor(.5 + a / s) * s - a) * length(p) - r; }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(fract(h + vec3(0., .6667, .3333)) * 6. - 3.) - 1., 0., 1.); return v * mix(vec3(1.), k, s); }
float ring(float r, float r0, float w){ return smoothstep(w, 0., abs(r - r0)); }
float band(float r, float r0, float w){ return smoothstep(w, w * .6, abs(r - r0)); }
vec4 hexgrid(vec2 uv){ vec2 s = vec2(1., 1.7320508); vec4 hC = floor(vec4(uv, uv - vec2(1., .5)) / s.xyxy) + .5;
  vec4 h = vec4(uv - hC.xy * s, uv - (hC.zw + .5) * s); return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hC.xy) : vec4(h.zw, hC.zw + .5); }
float hexd(vec2 p){ p = abs(p); return max(dot(p, vec2(.5, .8660254)), p.x); }
float rune(vec2 q, float id){
  float d = seg(q, vec2(.5, .08), vec2(.5, .92));
  for (int i = 0; i < 3; i++){ float fi = float(i);
    vec2 A = vec2(floor(h21(vec2(id, fi)) * 3.) / 2., floor(h21(vec2(fi, id + 3.)) * 5.) / 4.) * .76 + .12;
    vec2 B = vec2(floor(h21(vec2(id + 7., fi)) * 3.) / 2., floor(h21(vec2(fi + 5., id)) * 5.) / 4.) * .76 + .12;
    d = min(d, seg(q, A, B)); }
  return smoothstep(.075, .035, d);
}
`;

/* ================================================================= FLOOR (3 blueprints in one) */
export const FLOOR_VS = /* glsl */`varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const FLOOR_FS = COMMON + /* glsl */`
uniform float uT, uMode, uK, uPulse, uR, uBreak, uSpin, uFlash, uAlpha;
varying vec2 vP;
void main(){
  vec2 p = vP; float r = length(p), a = atan(p.y, p.x), T = uT;
  float front = uK * uR;
  float reveal = uK > .001 ? smoothstep(front, front - 2.5, r) : 0.;
  float edgeFront = (uK > .001 && uK < .999) ? ring(r, front, .6) : 0.;
  float fade = smoothstep(uR, uR * .8, r);
  vec3 col = vec3(0.); float I = 0.; vec3 bg = vec3(0.); float base = 0.;
  if (uMode < .5){
    // ---------- ARC REACTOR BLUEPRINT (Stark hologram)
    vec3 cy = vec3(.10, .72, 1.), wh = vec3(.85, .97, 1.);
    vec2 gq = abs(fract(p / 2.5) - .5); float grid = smoothstep(.455, .5, max(gq.x, gq.y)) * (1. - smoothstep(8., uR, r)) * .45;
    float rings = 0.;
    for (int i = 0; i < 7; i++){ float fi = float(i); float rr = 4.2 + fi * fi * .95 + fi * 2.2;
      float dir = mod(fi, 2.) < .5 ? 1. : -1.; float tick = step(.5, fract((a + uSpin * dir * (.3 + fi * .07)) * (18. + fi * 6.) / (2. * PI)));
      rings += ring(r, rr, .10) + band(r, rr + .55, .22) * tick * .8; }
    float coil = step(.35, fract(a * 10. / (2. * PI) + uSpin * .1)) * step(4.4, r) * step(r, 7.1);
    float tri = smoothstep(.12, .0, abs(poly(rot(p, uSpin * .5), 3., 5.4)));
    float tri2 = smoothstep(.12, .0, abs(poly(rot(p, -uSpin * .5 + PI), 3., 5.4)));
    float hex = smoothstep(.14, .0, abs(poly(rot(p, -uSpin * .3), 6., 13.)));
    float hex2 = smoothstep(.14, .0, abs(poly(rot(p, uSpin * .2), 6., 22.)));
    float spoke = smoothstep(.04, 0., abs(sin(a * 6.))) * step(9., r) * step(r, 24.) * step(.5, fract(r * 1.1 - T * .6));
    float core = exp(-r * .33) * (.9 + .35 * sin(T * 6.)) + ring(r, 2.2 + sin(T * 3.) * .25, .22);
    float sweep = ring(r, mod(T * 9., uR), .9) * .6;
    float nodes = 0.; for (int k = 0; k < 6; k++){ float ang = float(k) * PI / 3. - uSpin * .3; nodes += smoothstep(.55, .2, length(p - 13. * vec2(sin(ang), cos(ang)))); }
    I = grid + rings * .8 + coil * .7 + tri + tri2 + hex * .9 + hex2 * .7 + spoke * .45 + core * 1.3 + sweep + nodes * 1.4;
    col = mix(cy, wh, clamp(I - .8, 0., 1.)); bg = vec3(.01, .05, .13); base = .62;
  } else if (uMode < 1.5){
    // ---------- BIFROST SEAL: rainbow arcs, Asgardian runes, lightning cracks, Valknut centre
    vec3 gold = vec3(1., .82, .38);
    vec3 rb = hsv(fract(r * .045 - T * .12), .85, 1.);
    float arcs = smoothstep(.55, .98, .5 + .5 * sin(r * 1.25 - T * 2.2)) * smoothstep(34., 4., r);
    float runeOuter = 0., runeInner = 0.;
    float rr = (r - 17.) / 4.; if (rr > 0. && rr < 1.){ float cell = a / (2. * PI) * 28.; runeOuter = rune(vec2(fract(cell), rr), floor(cell)); }
    float r2 = (r - 9.5) / 3.2; if (r2 > 0. && r2 < 1.){ float cell = a / (2. * PI) * 16. - T * .06; runeInner = rune(vec2(fract(cell), r2), floor(cell) + 40.); }
    float rails = ring(r, 17., .12) + ring(r, 21.2, .12) + ring(r, 9.5, .12) + ring(r, 12.8, .1) + ring(r, 26., .16) + ring(r, 29., .08);
    float val = 0.; for (int k = 0; k < 3; k++) val += smoothstep(.14, 0., abs(poly(rot(p, uSpin * .35 + float(k) * 2. * PI / 9.), 3., 4.6)));
    float valRing = ring(r, 7.4, .12) + ring(r, 2.4, .12);
    float ridge = 1. - abs(fbm(p * .33 + vec2(floor(T * 3.) * .7, 0.)) * 2. - 1.); float crack = pow(ridge, 22.) * smoothstep(34., 12., r) * (.4 + uPulse);
    float nine = smoothstep(.05, 0., abs(sin(a * 4.5 + uSpin * .2))) * step(3., r) * step(r, 9.2);
    I = arcs * .55 + rails * .8 + (runeOuter + runeInner) * 1.4 + val * 1.3 + valRing * .8 + crack * 2. + nine * .5 + exp(-r * .28) * .8;
    col = mix(rb, gold, clamp(runeOuter + runeInner + val + crack, 0., 1.)); col = mix(col, vec3(1.), clamp(I - 1.5, 0., 1.));
    bg = vec3(.02, .012, .07); base = .66;
  } else {
    // ---------- ENDGAME CONVERGENCE: red-gold hologram matrix x Asgard nebula
    vec3 red = vec3(1., .16, .1), gold = vec3(1., .74, .22), vio = vec3(.38, .12, .85);
    vec4 hg = hexgrid(p / 2.6); float hd = hexd(hg.xy); float hexLine = smoothstep(.42, .49, hd);
    float lit = step(.84, h21(hg.zw + floor(T * 2.5))) * (1. - hexLine);
    float neb = fbm(p * .07 + vec2(T * .03, -T * .02)); float neb2 = fbm(p * .15 - vec2(T * .05, 0.) + 4.);
    float star8 = pow(abs(cos(a * 4. + uSpin * .25)), 46.) * exp(-r * .045) * step(2., r);
    float tri = smoothstep(.16, .0, abs(poly(rot(p, uSpin * .15), 3., 17.)));
    float tri2 = smoothstep(.16, .0, abs(poly(rot(p, uSpin * .15 + PI), 3., 17.)));
    float rings = ring(r, 8., .12) + ring(r, 17., .16) + ring(r, 25.5, .14) + ring(r, 31., .1) + band(r, 12., .26) * step(.5, fract(a * 30. / (2. * PI) + uSpin * .2));
    float rr = (r - 19.) / 3.; float runes = 0.; if (rr > 0. && rr < 1.){ float cell = a / (2. * PI) * 36.; runes = rune(vec2(fract(cell), rr), floor(cell) + 90.); }
    float crack = pow(1. - abs(fbm(p * .3 + floor(T * 4.)) * 2. - 1.), 24.) * smoothstep(33., 8., r) * (.3 + uPulse);
    I = hexLine * .55 * smoothstep(34., 4., r) + lit * .9 + star8 * 1.6 + (tri + tri2) * .9 + rings * .75 + runes * 1.1 + crack * 1.8 + exp(-r * .3) * 1.1 + neb * .35;
    col = mix(mix(red, gold, clamp(neb2 * 1.4 + hexLine * .3, 0., 1.)), vio, clamp((neb - .45) * 3. * (1. - lit), 0., .8));
    col = mix(col, vec3(1., .96, .85), clamp(I - 1.5, 0., 1.));
    bg = vec3(.05, .01, .04) + vio * neb * .08; base = .68;
  }
  float imp = uPulse * ring(r, mod(T * 14., uR), 1.2) * .7;
  vec3 rgb = bg * base + col * (I + imp) * 1.9 + col * edgeFront * 2.8 + vec3(1.) * uFlash * .35;
  float al = clamp(base + (I + imp) * .55 + edgeFront, 0., 1.);
  float keep = 1.; float edge = 0.;
  if (uBreak > .001){ float n = fbm(p * .22 + 3.) * .8 + .1 * sin(r * .4); keep = step(uBreak, n); edge = smoothstep(.07, 0., abs(n - uBreak)); }
  float m = reveal * fade * uAlpha * keep;
  rgb = rgb * m + col * edge * 3. * reveal * fade * uAlpha; al = max(al * m, edge * reveal * fade * uAlpha);
  gl_FragColor = vec4(rgb, al);
}`;

/* ==================================================================================== DOME */
export const DOME_VS = /* glsl */`varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
export const DOME_FS = COMMON + /* glsl */`
uniform float uT, uMode, uK, uFlash, uWhite, uPull;
varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float T = uT; vec3 c = vec3(0.);
  vec2 sp = d.xz / (abs(d.y) + .38);
  if (uMode < .5){
    float ang = atan(d.x, d.z) / (2. * PI);
    float lat = smoothstep(.97, 1., abs(sin(d.y * 14. - T * .2)));
    float lon = smoothstep(.97, 1., abs(sin(ang * 2. * PI * 18.)));
    c = mix(vec3(.004, .012, .035), vec3(.01, .06, .13), pow(1. - abs(d.y), 3.)) + vec3(.1, .6, 1.) * (lat + lon) * .1 * smoothstep(-.1, .5, d.y) + vec3(.1, .7, 1.) * pow(1. - abs(d.y), 8.) * .5;
  } else if (uMode < 1.5){
    float cl = fbm(sp * 1.3 + vec2(T * .05, T * .03)); cl = smoothstep(.3, .85, cl + .28 * fbm(sp * 3.1 - T * .08));
    c = mix(vec3(.008, .012, .045), vec3(.09, .1, .2), cl);
    float fl = uFlash * (.35 + .65 * fbm(sp * 2. + floor(T * 12.)));
    float ridge = 1. - abs(fbm(sp * 2.6 + floor(T * 9.) * .37) * 2. - 1.); c += vec3(.75, .85, 1.) * (pow(ridge, 34.) * 2.4 + fl * .5) * smoothstep(-.05, .45, d.y);
    c += hsv(fract(d.y * 2.8 - T * .08), .75, 1.) * smoothstep(.2, .0, abs(d.y - .1)) * .45 * (.4 + uPull);
  } else {
    vec2 q = d.xy * 2.6 + d.zy * 1.1; q = rot(q, uPull * 1.6 * length(q));
    float n1 = fbm(q + vec2(T * .02, 0.)), n2b = fbm(q * 1.8 + 5. - T * .03);
    c = mix(vec3(.03, .005, .06), vec3(.45, .1, .75), smoothstep(.35, .8, n1)); c = mix(c, vec3(1., .22, .12), smoothstep(.5, .9, n2b) * .7); c += vec3(1., .75, .25) * pow(n1 * n2b, 3.) * 2.;
    float st = step(.9965, h21(floor(d.xy * 260.) + floor(d.zy * 90.))); c += vec3(1., .95, .85) * st * (.6 + .4 * sin(T * 4. + d.x * 80.));
    float fl = uFlash * (.35 + .65 * fbm(sp * 2. + floor(T * 12.))); c += vec3(.9, .85, 1.) * fl * .3;
  }
  c = mix(c, vec3(1., .96, .88), uWhite);
  gl_FragColor = vec4(c * uK, uK);
}`;

/* ===================================================================== BEAM (instanced, layered) */
export const BEAM_VS = /* glsl */`
varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC;
void main(){
  mat4 im = mat4(1.); vec3 ic = vec3(1.);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    ic = instanceColor;
  #endif
  vec4 wp = modelMatrix * im * vec4(position, 1.);
  vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
  vV = cameraPosition - wp.xyz; vY = position.z; vC = ic;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
export const BEAM_FS = /* glsl */`
uniform float uT, uAlpha, uWhite, uPow, uFlow, uGain;
varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC;
void main(){
  float f = abs(dot(normalize(vN), normalize(vV))); float e = pow(f, uPow);
  float flow = 1. - uFlow + uFlow * (.5 + .5 * sin(vY * 38. - uT * 42. + vC.r * 9.));
  vec3 c = mix(vC, vec3(1.), uWhite * e) * uGain;
  float a = e * flow * uAlpha * smoothstep(0., .015, vY);
  gl_FragColor = vec4(c, a);
}`;

/* ================================================================================= COLUMN (open cylinder) */
export const COL_VS = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
export const COL_FS = COMMON + /* glsl */`
uniform float uT, uAlpha, uMode, uGrow; uniform vec3 uC1, uC2; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  float f = abs(dot(normalize(vN), normalize(vV))); float core = pow(f, 1.4);
  float streak = fbm(vec2(vUv.x * 14., vUv.y * 5. - uT * 3.2)); float streak2 = fbm(vec2(vUv.x * 30. + 4., vUv.y * 9. - uT * 6.));
  vec3 c;
  if (uMode < .5) c = hsv(fract(vUv.y * 1.1 - uT * .35 + vUv.x * .12 + streak * .2), .78, 1.);
  else if (uMode < 1.5) c = mix(uC1, uC2, streak2) + vec3(1.) * pow(streak, 3.) * 1.3;
  else c = mix(uC1, uC2, vUv.y) + vec3(.9, .95, 1.) * pow(streak2, 2.) * .9;
  float a = (core * .85 + .3 * streak) * (.55 + .45 * streak2) * uAlpha * smoothstep(0., .03, vUv.y);
  a *= step(vUv.y, uGrow);
  gl_FragColor = vec4(c * (1. + core * 1.2), a);
}`;

/* ============================================================================ SHIELD / PORTAL / PANEL discs */
export const DISC_VS = /* glsl */`varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const DISC_FS = COMMON + /* glsl */`
uniform float uT, uMode, uAlpha, uHit, uSpin, uOpen; uniform vec3 uC1, uC2; varying vec2 vU;
void main(){
  vec2 p = vU; float r = length(p), a = atan(p.y, p.x), T = uT; vec3 col = vec3(0.); float al = 0., I = 0.;
  if (uMode < .5){
    // VIBRANIUM SHIELD: kinetic purple rings, five-point star, ripples driven by hits
    float rg = ring(r, .96, .035) + ring(r, .78, .05) + ring(r, .6, .05) + ring(r, .42, .05) * .9;
    float star = 0.; for (int k = 0; k < 5; k++){ float an = float(k) * 2. * PI / 5. + uSpin * .2; star += smoothstep(.05, 0., seg(p, .38 * vec2(sin(an), cos(an)), .38 * vec2(sin(an + 4. * PI / 5.), cos(an + 4. * PI / 5.)))); }
    float kin = .5 + .5 * sin(r * 26. - T * 10. - uHit * 20.); float flow = fbm(vec2(a * 3., r * 7. - T * 1.5));
    float rip = ring(r, mod(T * 1.4, 1.), .06) * uHit;
    I = rg * .9 + star * 1.1 + kin * .12 * smoothstep(1., .3, r) * (.3 + uHit) + pow(flow, 2.) * .35 + rip * 2. + exp(-r * 4.) * (.6 + uHit * 2.);
    col = mix(uC1, uC2, clamp(I * .5, 0., 1.)); col = mix(col, vec3(1.), clamp(I - 1.3, 0., 1.));
    al = step(r, 1.) * (.35 + clamp(I, 0., 1.) * .6);
  } else if (uMode < 1.5){
    // MAGNETIC ACCELERATOR GATE: swirling event horizon inside a toothed rim
    float sw = fbm(rot(p, r * 4. - T * 3.) * 3. + T * .3);
    float rim = ring(r, .93, .06) + band(r, .84, .05) * step(.5, fract((a + uSpin) * 24. / (2. * PI)));
    I = rim * 1.2 + pow(sw, 2.) * 1.4 * step(r, .9) + exp(-r * 3.) * .9 + ring(r, mod(T * 1.2, .9), .05) * uOpen;
    col = mix(uC1, uC2, sw); col = mix(col, vec3(1.), clamp(I - 1.2, 0., 1.));
    al = step(r, 1.) * clamp(.25 + I * .55, 0., 1.) * uOpen;
  } else {
    // HEX ENERGY PANEL (field lock)
    vec4 hg = hexgrid(p * 5.); float hd = hexd(hg.xy); float line = smoothstep(.4, .49, hd);
    float lit = step(.78, h21(hg.zw + floor(T * 3.))) * (1. - line);
    I = line * .9 + lit * .8 + pow(r, 3.) * .8 + ring(r, .97, .04) + uHit * .6;
    col = mix(uC1, uC2, r); col = mix(col, vec3(1.), clamp(I - 1.2, 0., 1.));
    al = step(r, 1.) * clamp(.12 + I * .55, 0., .95) * uOpen;
  }
  gl_FragColor = vec4(col * (.8 + I) * 1.5, al * uAlpha);
}`;

/* ==================================================================== GEODESIC SOUND DOME */
export const GEO_VS = /* glsl */`attribute vec3 aBary; attribute float aFace; varying vec3 vB; varying float vF; varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){ vB = aBary; vF = aFace; vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
export const GEO_FS = COMMON + /* glsl */`
uniform float uT, uAlpha, uWave, uHeat; uniform vec3 uC1, uC2; varying vec3 vB; varying float vF; varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  if (vL.y < -.06) discard;
  float e = min(vB.x, min(vB.y, vB.z)); float edge = smoothstep(.075, .0, e);
  float fh = h21(vec2(vF, 3.7)); float fres = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float front = smoothstep(.2, .0, abs((1. - vL.y) - uWave));
  float flick = step(.86, h21(vec2(vF, floor(uT * 6.)))) * .7;
  float ping = .5 + .5 * sin(uT * 10. - length(vL.xz) * 14. + fh * 6.);
  vec3 c = mix(uC1, uC2, fh) * (.2 + front * 1.6 + flick + ping * .15 * uHeat) + mix(uC2, vec3(1.), .5) * edge * (1.2 + front * 2.);
  float al = (.1 + fres * .55 + edge * .8 + front * .5 + flick * .3) * uAlpha;
  gl_FragColor = vec4(c * 1.6, al);
}`;

/* ============================================================================== NANO FEATHER */
export const FEATHER_VS = /* glsl */`varying vec2 vUv; varying vec3 vC;
void main(){ mat4 im = mat4(1.); vec3 ic = vec3(1.);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
    ic = instanceColor;
  #endif
  vUv = uv; vC = ic; gl_Position = projectionMatrix * viewMatrix * modelMatrix * im * vec4(position, 1.); }`;
export const FEATHER_FS = COMMON + /* glsl */`
uniform float uT, uAlpha, uHeat; uniform vec3 uC1, uC2; varying vec2 vUv; varying vec3 vC;
void main(){
  float u = vUv.x - .5, v = vUv.y;
  float hw = v < .28 ? mix(.1, .5, v / .28) : mix(.5, .0, (v - .28) / .72);
  if (abs(u) > hw) discard;
  float edge = smoothstep(.05, .0, hw - abs(u)); float circ = step(.6, sin(v * 70. - uT * 16. * (1. + uHeat) + vC.r * 10.)) * step(abs(u), hw * .55);
  float spine = smoothstep(.03, .0, abs(u)) * .9;
  vec3 c = mix(uC1, uC2, v) * (.45 + uHeat * .7) + vec3(1.) * (edge * 1.4 + circ * .8 + spine);
  c = mix(c, vec3(1.), clamp(uHeat - .6, 0., 1.) * .5);
  gl_FragColor = vec4(c * 1.5, (.35 + edge * .5 + circ * .3 + spine * .3) * uAlpha);
}`;

/* ===================================================================== STAR / BLACK HOLE */
export const STAR_VS = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec3 vL; void main(){ vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.); vV = cameraPosition - wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
export const STAR_FS = COMMON + /* glsl */`
uniform float uT, uMode, uAlpha, uWhite; uniform vec3 uC1, uC2; varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float t1 = fbm(vL.xy * 3. + uT * .9) + fbm(vL.zy * 3. - uT * 1.1 + 3.);
  if (uMode < .5){
    float heat = clamp(t1 * .8 + f * .6, 0., 1.4);
    vec3 c = mix(uC2, uC1, clamp(heat, 0., 1.)); c = mix(c, vec3(1., .97, .9), clamp(heat - .55, 0., 1.) + uWhite);
    gl_FragColor = vec4(c * (1.4 + f * 2.), uAlpha);
  } else {
    vec3 rim = mix(uC2, uC1, t1 * .5) * f * 4. + vec3(1.) * pow(f, 5.) * 3.;
    gl_FragColor = vec4(rim, uAlpha);
  }
}`;
