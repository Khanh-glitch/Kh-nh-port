import * as THREE from 'three';
import { SpatialSlicer } from './spatialSlice';
import { VictimInk } from './victimInk';

/**
 * PostFX — pixel-art friendly cinematic post pipeline.
 *  scene (low-res HDR) ─┬─> bright-pass (½) ─blur─> bloom1
 *                       │                    └─down (¼) ─blur─> bloom2
 *                       └─> composite: shockwave refraction · chromatic aberration · radial zoom blur
 *                                      depth outlines · bloom · white-hot highlight roll-off · bayer quantize
 *                                      speed lines · grading · anime impact frames · letterbox
 * Inspired by dual-filter bloom (ycw/three-dual-bloom) & Unreal soft-knee threshold, rewritten from scratch
 * to stay single-pass-cheap at the game's 1/3 internal resolution.
 */

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const BRIGHT_FS = `
uniform sampler2D tSrc; uniform vec2 texel; uniform float thr; uniform float knee; varying vec2 vUv;
vec3 pre(vec3 c){
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - thr + knee, 0., 2. * knee);
  soft = soft * soft / (4. * knee + 1e-4);
  float w = max(soft, br - thr) / max(br, 1e-4);
  return c * w;
}
void main(){
  vec3 c = pre(texture2D(tSrc, vUv + texel * vec2(-.5, -.5)).rgb);
  c += pre(texture2D(tSrc, vUv + texel * vec2(.5, -.5)).rgb);
  c += pre(texture2D(tSrc, vUv + texel * vec2(-.5, .5)).rgb);
  c += pre(texture2D(tSrc, vUv + texel * vec2(.5, .5)).rgb);
  gl_FragColor = vec4(min(c * .25, vec3(16.)), 1.);
}`;

const DOWN_FS = `
uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv + texel * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., -1.)).rgb
         + texture2D(tSrc, vUv + texel * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., 1.)).rgb;
  gl_FragColor = vec4(c * .25, 1.);
}`;

const BLUR_FS = `
uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * .2270270270;
  vec2 o1 = dir * 1.3846153846, o2 = dir * 3.2307692308;
  c += (texture2D(tSrc, vUv + o1).rgb + texture2D(tSrc, vUv - o1).rgb) * .3162162162;
  c += (texture2D(tSrc, vUv + o2).rgb + texture2D(tSrc, vUv - o2).rgb) * .0702702703;
  gl_FragColor = vec4(c, 1.);
}`;

export const MAX_SHOCKS = 6;
export const MAX_WARPS = 4;
export const MAX_CUTS = 4;

// Composite after bloom, flash and impact ink, with a light/dark contour that
// contrasts on both bright explosions and dark cutaways. No outline on the caster.
const VICTIM_GLSL = `
uniform sampler2D tVictim;
uniform float uVictim; uniform float uClarity;
vec3 victimInk(vec3 c, vec2 uv){
  if (uVictim < .005) return c;
  vec2 px = 1. / res;
  vec2 m = texture2D(tVictim, uv).rg;
  float a = texture2D(tVictim, uv - vec2(px.x, 0.)).r;
  float b = texture2D(tVictim, uv + vec2(px.x, 0.)).r;
  float d = texture2D(tVictim, uv - vec2(0., px.y)).r;
  float e = texture2D(tVictim, uv + vec2(0., px.y)).r;
  float edge = m.r * (1. - min(min(a,b), min(d,e)));
  float halo = (1. - m.r) * max(max(a,b), max(d,e));
  float y = dot(c, vec3(.2126, .7152, .0722));
  float bright = smoothstep(.48, .79, y);
  float lost = max(smoothstep(.72, .95, y), 1. - smoothstep(.02, .2, y));
  vec3 relief = mix(vec3(.16, .28, .36), vec3(.71, .92, .97), clamp(m.g, 0., 1.));
  c = mix(c, relief, m.r * uVictim * (.05 + .27 * lost));
  c = mix(c, vec3(.055, .095, .14), halo * uVictim * (.28 + .25 * bright));
  vec3 rim = mix(vec3(.87, .98, 1.), vec3(.075, .135, .2), bright);
  return mix(c, rim, edge * uVictim * .9);
}`;

// Small world-projected signals use the existing depth buffer in both modes.
// Only authored bridge beats populate these slots; all other frames return early.
const STAGE_GLSL = `
uniform float uStage;
uniform vec4 uStageMarks[2];
uniform vec4 uStageInks[2];
vec3 stageAccent(vec3 c, vec2 uv) {
  if (uStage < .005) return c;
  for (int i = 0; i < 2; i++) {
    vec4 mark = uStageMarks[i];
    if (mark.w <= .001) continue;
    vec4 ink = uStageInks[i];
    vec2 p = uv - mark.xy; p.x *= res.x/res.y;
    float d = length(p) / mark.w;
    if (d >= 1.3 || texture2D(tDepth, uv).r + .0013 < mark.z) continue;
    float rim = 1. - smoothstep(.05, .26, abs(d - .78));
    float fringe = 1. - smoothstep(.04, .19, abs(d - 1.04));
    float center = (1. - smoothstep(.01, .72, d)) * .32;
    c = mix(c, c * .37, fringe * ink.a);
    c = mix(c, ink.rgb, (center + .83 * rim) * ink.a);
  }
  return c;
}`;


// ---- Liên Hợp · Vô Cực × Đoạn Giới: singularity lens, mirror-shard shatter, ink mono frame ----
const LH_GLSL = `
uniform vec4 uSing; uniform vec4 uShat; uniform vec2 uMono;
vec2 lhH2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
// x = distance to the nearest cell border, y = cell hash, zw = jittered cell centre (cell space)
vec4 lhVor(vec2 x){
  vec2 n = floor(x), f = fract(x); vec2 mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+lhH2(n+g)-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md = 8.;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec2 r=g+lhH2(n+g)-f; vec2 dd=r-mr; if(dot(dd,dd)>1e-5) md=min(md, dot(.5*(mr+r), normalize(dd))); }
  vec2 cell = n+mg;
  return vec4(md, lhH2(cell+7.3).x, cell+lhH2(cell));
}`;

const COMP_FS = `
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tBloom1; uniform sampler2D tBloom2;
uniform vec2 res; uniform float cNear; uniform float cFar;
uniform float uOutline; uniform float uFlash; uniform float uDark; uniform float uTime; uniform float uSpeed; uniform float uTintAmt; uniform vec3 uTint; uniform float uHurt; uniform float uRed;
uniform float uBloom; uniform float uChroma; uniform float uZoom; uniform vec2 uZoomC;
uniform vec4 uShock[${MAX_SHOCKS}];
uniform vec4 uWarp[${MAX_WARPS}]; uniform float uWarpT[${MAX_WARPS}];
uniform vec4 uCut[${MAX_CUTS}]; uniform vec2 uCutP[${MAX_CUTS}]; uniform vec3 uCutCol;
uniform float uImpact; uniform vec3 uImpactCol; uniform float uBars; uniform vec3 uGrade; uniform float uGradeAmt;
varying vec2 vUv;
${VICTIM_GLSL}
${STAGE_GLSL}
${LH_GLSL}
float lin(vec2 uv){ float z = texture2D(tDepth, uv).x; float n = z*2.-1.; return 2.*cNear*cFar/(cFar+cNear-n*(cFar-cNear)); }
float bayer(vec2 p){ vec2 q = mod(p, 4.); int i = int(q.x) + int(q.y)*4;
  float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  float r = 0.; for(int k=0;k<16;k++){ if(k==i) r = m[k]; } return r/16.-0.5; }
float hash(float n){ return fract(sin(n)*43758.5453); }
void main(){
  vec2 px = 1./res;
  float asp = res.x/res.y;
  // ---- screen-space spatial warps: 0 = psychic swirl, 1 = heat haze, 2 = gravity pinch ----
  vec2 suv = vUv;
  for (int i = 0; i < ${MAX_WARPS}; i++) {
    vec4 w = uWarp[i];
    if (w.w <= 0.001) continue;
    vec2 d = suv - w.xy; d.x *= asp;
    float dist = length(d);
    if (dist >= w.z) continue;
    float f = 1. - dist / w.z;
    float ty = uWarpT[i];
    if (ty < 0.5) {
      float ang = f * f * w.w * 3.6;
      float cs = cos(ang), sn = sin(ang);
      d = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
    } else if (ty < 1.5) {
      float wob = sin(d.y * 70. + uTime * 11.) * 0.006 + sin(d.x * 45. - uTime * 8. + d.y * 30.) * 0.004;
      d += vec2(wob, abs(wob) * 0.8 + sin(d.x * 60. + uTime * 13.) * 0.003) * f * w.w;
    } else {
      d *= 1. - f * f * w.w * 0.5;
    }
    d.x /= asp;
    suv = w.xy + d;
  }
  // ---- spatial cuts: the picture itself is sheared along the line, leaving a dark rift with a hot edge ----
  float cutDark = 0.; float cutGlow = 0.;
  for (int i = 0; i < ${MAX_CUTS}; i++) {
    vec4 cv = uCut[i]; float ck = uCutP[i].x;
    if (ck <= 0.001) continue;
    vec2 a = cv.xy; vec2 b = cv.zw; a.x *= asp; b.x *= asp;
    vec2 p = suv; p.x *= asp;
    vec2 ab = b - a; float L = max(length(ab), 1e-4); vec2 dr = ab / L; vec2 nr = vec2(-dr.y, dr.x);
    float t = dot(p - a, dr) / L; float sd = dot(p - a, nr);
    float inside = smoothstep(-0.02, 0.04, t) * (1. - smoothstep(0.96, 1.02, t));
    float gap = uCutP[i].y * ck;
    float fall = (1. - smoothstep(0., 0.28, abs(sd))) * inside;
    float sh = gap * fall;
    p -= nr * sign(sd) * sh * 1.6;
    cutDark = max(cutDark, step(abs(sd), gap * 0.55) * inside);
    cutGlow += (1. - smoothstep(0., gap * 0.5 + 0.0025, abs(sd))) * inside * ck;
    p.x /= asp; suv = p;
  }
  float ringGlow = 0.;
  for (int i = 0; i < ${MAX_SHOCKS}; i++) {
    vec4 s = uShock[i];
    if (s.w <= 0.001) continue;
    vec2 d = suv - s.xy; d.x *= asp;
    float dist = length(d);
    float band = dist - s.z;
    float th = 0.03 + s.z * 0.18;
    float k = 1. - smoothstep(0., th, abs(band));
    vec2 n = dist > 1e-4 ? d / dist : vec2(0.);
    n.x /= asp;
    suv -= n * k * (band / th) * s.w * 0.045;
    ringGlow += k * k * s.w;
  }
  suv = mix(suv, vUv, uClarity * (.65 + .16*uStage));
  // ---- Liên Hợp: black-hole gravitational lens (point-lens equation) ----
  float sgHole = 0.; float sgRing = 0.; float sgDisc = 0.; float sgArch = 0.;
  if (uSing.w > .001) {
    vec2 d = suv - uSing.xy; d.x *= asp;
    float dist = length(d); float R = max(uSing.z, .01);
    float bend = min(uSing.w * R*R / (dist*dist + R*R*.06), 6.);
    vec2 dd = d * (1. - bend); dd.x /= asp; suv = uSing.xy + dd;
    sgHole = 1. - smoothstep(.40*R, .46*R, dist);
    sgRing = exp(-pow((dist - .49*R) / (.03*R), 2.)) * min(1., uSing.w * 1.4);
    sgArch = exp(-pow((dist - .64*R) / (.09*R), 2.)) * smoothstep(0., .35, d.y / R) * min(1., uSing.w);
    float tilt = .32; float ct = cos(tilt), st = sin(tilt);
    vec2 e = vec2(ct*d.x - st*d.y, st*d.x + ct*d.y); e.y *= 3.6;
    float er = length(e) / R; float ang = atan(e.y, e.x);
    float swirl = .55 + .45 * sin(ang * 5. - uTime * 9. + er * 14.) * sin(ang * 3. + uTime * 4.);
    sgDisc = smoothstep(.5, .72, er) * (1. - smoothstep(1.15, 2.1, er)) * swirl * step(d.y, .02*R) * min(1., uSing.w * 1.4);
  }
  // ---- Liên Hợp: mirror-shard shatter of the rendered frame ----
  float shEdge = 0.; float shSheen = 0.;
  if (uShat.x > .001) {
    float sc = 12.; vec2 qv = suv * vec2(asp, 1.) * sc;
    vec4 vr = lhVor(qv);
    vec2 cc = vr.zw / sc; cc.x /= asp;
    float dC = length((cc - uShat.zw) * vec2(asp, 1.));
    float pr = clamp((uShat.x * 1.75 - dC * 1.15 - vr.y * .22) / .5, 0., 1.);
    float rot = (vr.y - .5) * 2.6 * pr; float cs = cos(rot), sn = sin(rot);
    vec2 rel = (suv - cc) * vec2(asp, 1.);
    rel = mat2(cs, -sn, sn, cs) * rel;
    vec2 od = (cc - uShat.zw) * vec2(asp, 1.); od = od / max(length(od), 1e-3);
    rel += od * pr * .07 * (.4 + vr.y);
    rel /= (1. + pr * .3);
    float vis = 1. - smoothstep(.6, 1., pr);
    vec2 pane = cc + rel * vec2(1. / asp, 1.);
    suv = mix(suv, pane, step(.001, pr) * vis);
    float reach = 1. - smoothstep(uShat.x * 1.9 - .22, uShat.x * 1.9, dC);
    float fade = 1. - smoothstep(.82, 1., uShat.x);
    shEdge = (1. - smoothstep(0., .03 + .05 * pr, vr.x)) * reach * max(vis, .0) * fade;
    shSheen = (vr.y - .5) * pr * vis * 1.3 * fade;
  }
  vec2 uv = (floor(suv*res)+0.5)/res;
  // ---- chromatic aberration ----
  vec2 cd = uv - 0.5;
  float ca = uChroma * (1. - .63*uClarity) * (0.25 + dot(cd, cd) * 2.5) * 0.035;
  vec3 c;
  c.r = texture2D(tColor, uv + cd * ca).r;
  c.g = texture2D(tColor, uv).g;
  c.b = texture2D(tColor, uv - cd * ca).b;
  // ---- radial zoom blur (impact punch) ----
  float zoom = uZoom * (1. - .79*uClarity);
  if (zoom > 0.002) {
    vec3 acc = c; vec2 dz = uv - uZoomC;
    for (int i = 1; i < 8; i++) { float f = 1. - float(i) * zoom * 0.022; acc += texture2D(tColor, uZoomC + dz * f).rgb; }
    c = acc / 8.;
  }
  // ---- depth outlines ----
  float d = lin(uv);
  float dl = lin(uv-vec2(px.x,0.)), dr = lin(uv+vec2(px.x,0.)), du = lin(uv+vec2(0.,px.y)), dd = lin(uv-vec2(0.,px.y));
  // Reject a planar depth gradient (grazing ground) while keeping silhouettes.
  float slopeBias = min(abs(dl-d), abs(dr-d)) + min(abs(du-d),abs(dd-d));
  float thr = 0.18 + d*.032 + 1.65*slopeBias;
  float e = max(max(step(thr, dl-d), step(thr, dr-d)), max(step(thr, du-d), step(thr, dd-d)));
  e *= step(d, 120.);
  c = mix(c, c*0.28, e*0.85*uOutline);
  // ---- bloom ----
  vec3 b = texture2D(tBloom1, uv).rgb * 0.75 + texture2D(tBloom2, uv).rgb * 1.0;
  c += b * uBloom * (1. - .38*uClarity) * (1. - .36*uStage);
  c += vec3(0.9, 0.95, 1.0) * ringGlow * 0.06;
  c = mix(c, vec3(0.012, 0.0, 0.004), clamp(cutDark, 0., 1.) * 0.94);
  c += uCutCol * cutGlow * 2.2;
  // ---- Liên Hợp: horizon, photon ring, accretion disc and shard glints ----
  if (uSing.w > .001) {
    c = mix(c, vec3(0.), sgHole);
    vec3 hot = mix(vec3(1.3, .5, 2.6), vec3(2.8, 3.4, 3.8), clamp(sgDisc * 1.5, 0., 1.));
    c += hot * (sgDisc * 1.5 + sgArch * .9) + vec3(3.2, 2.6, 3.8) * sgRing * 1.1;
  }
  c += vec3(1.5, 1.5, 1.7) * shEdge * 1.15;
  c *= 1. + shSheen * .55;
  // ---- white-hot roll-off: over-exposed energy desaturates to white instead of clipping hue ----
  float mx = max(c.r, max(c.g, c.b));
  if (mx > 1.) {
    float hot = clamp((mx - 1.) * .32, 0., 1.);
    // Compress the fire/light core instead of bleaching it into flat white.
    c = mix(c / mx, vec3(1.), hot * (1. - .82*uClarity) * (1. - .64*uStage));
    c *= 1. - .08*hot*uClarity;
  }
  c = pow(max(c, 0.), vec3(1./2.2));
  vec2 lp = floor(vUv*res);
  float L = 20.;
  c = floor(c*L + bayer(lp)*0.9 + 0.5)/L;
  vec2 q = vUv-0.5; q.x *= asp; float r = length(q);
  // speed lines
  float a = atan(q.y, q.x);
  float n = fract(sin(floor(a*38.)*91.7 + floor(uTime*24.)*13.1)*4375.5);
  c = mix(c, vec3(1.), step(0.8, n)*smoothstep(0.3, 0.8, r)*uSpeed*0.75*(1. - .38*uClarity));
  float gray = dot(c, vec3(0.3,0.59,0.11));
  c = mix(c, mix(vec3(gray), c, 0.4)*uTint*1.25, uTintAmt);
  // character grading (ultimates)
  c = mix(c, mix(vec3(gray), c, 0.55) * uGrade * 1.3, uGradeAmt);
  c = mix(c, c*vec3(0.35,0.4,0.55)*(1.2-r), uDark);
  c = mix(c, vec3(gray*1.2, gray*0.25, gray*0.2), uRed);
  c = mix(c, vec3(0.8,0.05,0.05), smoothstep(0.35, 0.85, r)*uHurt);
  c *= 1. - smoothstep(0.55, 1.05, r)*0.35;
  c = mix(c, vec3(1.), uFlash * (1. - .66*uClarity) * (1. - .48*uStage));
  // ---- anime impact frame: inverted ink silhouette + radial burst lines ----
  if (uImpact > 0.001) {
    float l = dot(c, vec3(0.299, 0.587, 0.114));
    float inv = step(l, 0.5);
    float rays = step(0.86, hash(floor(a * 60.) + floor(uTime * 30.))) * smoothstep(0.15, 0.7, r);
    vec3 paper = mix(vec3(1.), uImpactCol, 0.35);
    vec3 imp = mix(vec3(0.02, 0.01, 0.03), paper, inv);
    imp = mix(imp, vec3(0.02, 0.01, 0.03), rays * inv);
    c = mix(c, imp, uImpact * (1. - .72*uClarity) * (1. - .51*uStage));
  }
  c = stageAccent(c, vUv);
  c = victimInk(c, suv);
  // ---- Liên Hợp: razor black / white impact frame ----
  if (uMono.x > .001) {
    float ml = max(c.r, max(c.g, c.b)) * .55 + dot(c, vec3(.2126, .7152, .0722)) * .6;
    vec2 mq = vUv - .5; mq.x *= asp;
    float ma = atan(mq.y, mq.x); float mr2 = length(mq);
    float mray = step(.9, hash(floor(ma * 90.) + floor(uTime * 40.))) * smoothstep(.12, .6, mr2);
    float slash = max(1. - smoothstep(0., .006, abs(dot(mq, normalize(vec2(1., .8))))), 1. - smoothstep(0., .006, abs(dot(mq, normalize(vec2(1., -.62))))));
    float ink = step(.16, ml);
    ink = max(ink, slash * step(mr2, .5));
    ink = mix(ink, 0., mray * ink);
    ink = mix(ink, 1. - ink, uMono.y);
    c = mix(c, vec3(ink), uMono.x);
  }
  // ---- cinematic letterbox ----
  float bar = uBars * mix(.105, .068, uClarity);
  c *= step(bar, vUv.y) * step(vUv.y, 1. - bar);
  gl_FragColor = vec4(c, 1.);
}`;

// Online light mode keeps the readable silhouettes and cues without blur,
// bloom passes or refraction. Draw once at the arena's pixel resolution.
const LIGHT_FS = `
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 res; uniform float cNear; uniform float cFar;
uniform float uOutline; uniform float uFlash; uniform float uDark; uniform float uHurt; uniform float uBars;
varying vec2 vUv;
${VICTIM_GLSL}
${STAGE_GLSL}
float depthAt(vec2 uv) {
  float z = texture2D(tDepth, uv).x;
  return cNear*cFar / (cFar - z*(cFar-cNear));
}
void main() {
  vec2 px = 1./res;
  float d = depthAt(vUv);
  float l = depthAt(vUv-vec2(px.x,0.)), r = depthAt(vUv+vec2(px.x,0.));
  float b = depthAt(vUv-vec2(0.,px.y)), t = depthAt(vUv+vec2(0.,px.y));
  float slope = min(abs(l-d),abs(r-d)) + min(abs(t-d),abs(b-d));
  float ink = step(.18 + d*.032 + 1.65*slope, max(max(l,r),max(t,b))-d) * step(d,120.);
  vec3 c = texture2D(tColor, vUv).rgb * (1.-.58*ink*uOutline);
  c = pow(max(c, 0.), vec3(1./2.2));
  vec2 q = vUv-.5; q.x *= res.x/res.y;
  c = mix(c, c*vec3(.4,.48,.6), uDark);
  c = mix(c, vec3(.8,.05,.05), smoothstep(.35,.85,length(q))*uHurt);
  c = mix(c, vec3(1.), uFlash * (1. - .66*uClarity) * (1. - .48*uStage));
  c = stageAccent(c, vUv);
  c = victimInk(c, vUv);
  float bar = uBars * mix(.105, .068, uClarity);
  gl_FragColor = vec4(c*step(bar,vUv.y)*step(bar,1.-vUv.y), 1.);
}`;

interface Shock { pos: THREE.Vector3; t: number; life: number; str: number; speed: number; remaster?: boolean }
interface Cut { a: THREE.Vector3; b: THREE.Vector3; t: number; life: number; gap: number; remaster?: boolean }
interface Warp { key: string; pos: THREE.Vector3; type: number; r: number; str: number; ttl: number; remaster?: boolean }

export class PostFX {
  rt!: THREE.WebGLRenderTarget;
  b1!: THREE.WebGLRenderTarget; b1t!: THREE.WebGLRenderTarget;
  b2!: THREE.WebGLRenderTarget; b2t!: THREE.WebGLRenderTarget;
  comp: THREE.ShaderMaterial;
  private lightComp?: THREE.ShaderMaterial;
  private victimInk?: VictimInk;
  bright: THREE.ShaderMaterial; down: THREE.ShaderMaterial; blur: THREE.ShaderMaterial;
  scene = new THREE.Scene();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad: THREE.Mesh;
  shocks: Shock[] = [];
  warps: Warp[] = [];
  private cuts: Cut[] = [];
  chroma = 0; zoom = 0; zoomC = new THREE.Vector2(0.5, 0.5);
  private remasterScope = false;
  private remasterExposure = { life: 0, cd: 0, color: new THREE.Color(0xffffff) };
  private zoomSerial = 0;
  private baseZoomAt = 0;
  private remasterPunch = { chroma: 0, zoom: 0, center: new THREE.Vector2(0.5, 0.5), at: -1 };
  impact = 0; impactCol = new THREE.Color(0xffffff); impactCd = 0;
  bars = 0; barsTarget = 0;
  grade = new THREE.Color(1, 1, 1); gradeAmt = 0; gradeTarget = 0;
  bloomBase = 0.85; bloomBoost = 0;
  /** Liên Hợp screen-space state (singularity lens, mirror shatter, ink mono frame). */
  readonly lh = { sing: new THREE.Vector3(), singR: 3, singS: 0, shat: 0, shatAt: new THREE.Vector3(), mono: 0, monoInv: 0 };
  /** false = reduced mode: no impact frames / chroma / zoom-blur, softer bloom */
  cinematic = true;
  hdr = true;
  private _v = new THREE.Vector3();
  private _r = new THREE.Vector3();

  constructor() {
    const hf = THREE.HalfFloatType;
    void hf;
    this.comp = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: COMP_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: null }, tDepth: { value: null }, tVictim: { value: null }, uVictim: { value: 0 }, uClarity: { value: 0 }, uStage: { value: 0 },
        uStageMarks: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uStageInks: { value: [new THREE.Vector4(), new THREE.Vector4()] }, tBloom1: { value: null }, tBloom2: { value: null },
        res: { value: new THREE.Vector2() }, cNear: { value: 0.3 }, cFar: { value: 500 },
        uOutline: { value: 1 }, uFlash: { value: 0 }, uDark: { value: 0 }, uTime: { value: 0 }, uSpeed: { value: 0 }, uTintAmt: { value: 0 }, uTint: { value: new THREE.Color(0.7, 0.9, 1.3) }, uHurt: { value: 0 }, uRed: { value: 0 },
        uBloom: { value: 0.85 }, uChroma: { value: 0 }, uZoom: { value: 0 }, uZoomC: { value: new THREE.Vector2(0.5, 0.5) },
        uShock: { value: Array.from({ length: MAX_SHOCKS }, () => new THREE.Vector4()) },
        uWarp: { value: Array.from({ length: MAX_WARPS }, () => new THREE.Vector4()) }, uWarpT: { value: [0, 0, 0, 0] },
        uCut: { value: Array.from({ length: MAX_CUTS }, () => new THREE.Vector4()) }, uCutP: { value: Array.from({ length: MAX_CUTS }, () => new THREE.Vector2()) }, uCutCol: { value: new THREE.Color(0xffd2b0) },
        uSing: { value: new THREE.Vector4() }, uShat: { value: new THREE.Vector4() }, uMono: { value: new THREE.Vector2() },
        uImpact: { value: 0 }, uImpactCol: { value: new THREE.Color(1, 1, 1) }, uBars: { value: 0 },
        uGrade: { value: new THREE.Color(1, 1, 1) }, uGradeAmt: { value: 0 },
      },
    });
    this.bright = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: BRIGHT_FS, depthTest: false, depthWrite: false, uniforms: { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, thr: { value: 1.1 }, knee: { value: 0.3 } } });
    this.down = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: DOWN_FS, depthTest: false, depthWrite: false, uniforms: { tSrc: { value: null }, texel: { value: new THREE.Vector2() } } });
    this.blur = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false, uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2() } } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private targetHdr?: boolean;
  setSize(lw: number, lh: number, bloomW = lw, bloomH = lh, rebuild = false) {
    const reset = rebuild || this.hdr !== this.targetHdr;
    const u = this.comp.uniforms;
    if (reset || this.rt?.width !== lw || this.rt?.height !== lh) {
      this.rt?.dispose();
      const dt = new THREE.DepthTexture(lw,lh,THREE.UnsignedIntType);
      dt.format=THREE.DepthFormat;dt.minFilter=THREE.NearestFilter;dt.magFilter=THREE.NearestFilter;dt.generateMipmaps=false;
      this.rt = new THREE.WebGLRenderTarget(lw, lh, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: dt, type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType });
      u.tColor.value = this.rt.texture; u.tDepth.value = dt; u.res.value.set(lw, lh);
    }
    const w2 = Math.ceil(bloomW / 2), h2 = Math.ceil(bloomH / 2), w4 = Math.ceil(bloomW / 4), h4 = Math.ceil(bloomH / 4);
    if (reset || this.b1?.width !== w2 || this.b1?.height !== h2 || this.b2?.width !== w4 || this.b2?.height !== h4) {
      [this.b1, this.b1t, this.b2, this.b2t].forEach(r => r?.dispose());
      const mk = (w: number, h: number) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false });
      this.b1 = mk(w2, h2); this.b1t = mk(w2, h2);
      this.b2 = mk(w4, h4); this.b2t = mk(w4, h4);
      u.tBloom1.value = this.b1.texture; u.tBloom2.value = this.b2.texture;
    }
    this.targetHdr = this.hdr;
  }

  restoreTargets() {
    this.setSize(this.rt.width, this.rt.height, this.rt.width, this.rt.height, true);
  }

  emitRemaster<T>(emit: () => T): T {
    const previous = this.remasterScope;
    this.remasterScope = true;
    try { return emit(); }
    finally { this.remasterScope = previous; }
  }

  /** Drop only effects started by the optional layer. Camera, grade and
   * authored post cues still belong to the base take. */
  clearRemaster() {
    this.shocks = this.shocks.filter(s => !s.remaster);
    this.cuts = this.cuts.filter(s => !s.remaster);
    this.warps = this.warps.filter(s => !s.remaster);
    this.remasterPunch.chroma = this.remasterPunch.zoom = 0;
    this.remasterPunch.at = -1;
    this.remasterExposure.life = this.remasterExposure.cd = 0;
  }

  /** Keep the original shader budgets. Prefer base cues over newer garnish. */
  private addCue<T extends { remaster?: boolean }>(items: T[], max: number, cue: T) {
    if (items.length >= max) {
      const overlay = items.findIndex(it => it.remaster);
      if (overlay >= 0) items.splice(overlay, 1);
      else if (cue.remaster) return;
      else items.shift();
    }
    items.push(cue);
  }

  /** screen-space refraction ring at a world position */
  shockAt(pos: THREE.Vector3, str = 1, speed = 1.1, life = 0.55) {
    this.addCue(this.shocks, MAX_SHOCKS, { pos: pos.clone(), t: 0, life, str, speed, remaster: this.remasterScope });
  }
  /**
   * Keyed spatial warp (refresh every frame while active; it expires ~0.12s after the last refresh).
   * type 0 = swirl (psychic space-twist), 1 = heat haze (rising shimmer), 2 = pinch (gravity crush).
   * r is a world-space radius, str ~0..1.
   */
  warpKey(key: string, pos: THREE.Vector3, type: number, r: number, str: number, hold = 0.12) {
    let w = this.warps.find(x => x.key === key && !!x.remaster === this.remasterScope);
    if (!w) {
      w = { key, pos: new THREE.Vector3(), type, r, str, ttl: hold, remaster: this.remasterScope };
      this.addCue(this.warps, MAX_WARPS, w);
    }
    w.pos.copy(pos); w.type = type; w.r = r; w.str = str; w.ttl = hold;
  }
  /** Screen-space slice between two world points: the rendered image is torn along the line (procedural slicing). */
  cutLine(a: THREE.Vector3, b: THREE.Vector3, life = 0.45, gap = 0.03) {
    if (!this.cinematic) return;
    this.addCue(this.cuts, MAX_CUTS, { a: a.clone(), b: b.clone(), t: 0, life, gap, remaster: this.remasterScope });
  }
  clearCuts() { this.cuts.length = 0; }
  stageScope: 'art' | 'assist' | null = null;
  impactFrame(dur = 0.07, col = 0xffffff) {
    if (this.stageScope || this.impactCd > 0 || !this.cinematic) return;
    const rm = this.remasterExposure;
    if (this.remasterScope) {
      if (rm.cd > 0) return;
      rm.life = dur; rm.cd = dur + .45; rm.color.set(col);
      return;
    }
    rm.life = 0;
    this.impact = Math.max(this.impact, dur);
    this.impactCol.set(col);
    this.impactCd = dur + 0.45;
  }
  punch(chroma: number, zoom = 0, at?: THREE.Vector3, cam?: THREE.Camera) {
    if (!this.cinematic || this.stageScope) return;
    const rm = this.remasterScope ? this.remasterPunch : null;
    if (rm) rm.chroma = Math.max(rm.chroma, chroma);
    else this.chroma = Math.max(this.chroma, chroma);
    if (zoom > 0) {
      if (rm) rm.zoom = Math.max(rm.zoom, zoom);
      else this.zoom = Math.max(this.zoom, zoom);
      if (at && cam) {
        this._v.copy(at).project(cam);
        (rm?.center ?? this.zoomC).set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5);
        if (rm) rm.at = ++this.zoomSerial;
        else this.baseZoomAt = ++this.zoomSerial;
      }
    }
  }
  /** Gravitational lens at a world point; strength 0 / null switches it off. */
  setSingularity(pos: THREE.Vector3 | null, radius = 3, strength = 1) {
    if (!pos || !this.cinematic) { this.lh.singS = 0; return; }
    this.lh.sing.copy(pos); this.lh.singR = radius; this.lh.singS = strength;
  }
  /** Mirror-shard shatter of the final frame, 0..1, radiating from `at`. */
  setShatter(k: number, at?: THREE.Vector3) {
    this.lh.shat = this.cinematic ? k : 0;
    if (at) this.lh.shatAt.copy(at);
  }
  /** Razor black/white frame (k 0..1, inv flips ink and paper). */
  setMono(k: number, inv = 0) { this.lh.mono = this.cinematic ? k : 0; this.lh.monoInv = inv; }
  clearLienHop() { this.lh.singS = 0; this.lh.shat = 0; this.lh.mono = 0; this.lh.monoInv = 0; }
  setGrade(col: number, amt: number) { this.grade.set(col); this.gradeTarget = amt; }

  update(rd: number, cam: THREE.Camera) {
    const u = this.comp.uniforms;
    this.chroma = Math.max(0, this.chroma - rd * 3.2);
    this.zoom = Math.max(0, this.zoom - rd * 4.5);
    this.impactCd -= rd;
    if (this.impact > 0) this.impact -= rd;
    this.bars += (this.barsTarget - this.bars) * Math.min(1, rd * 7);
    this.gradeAmt += (this.gradeTarget - this.gradeAmt) * Math.min(1, rd * 5);
    this.bloomBoost = Math.max(0, this.bloomBoost - rd * 2);
    const rm = this.remasterPunch;
    rm.chroma = Math.max(0, rm.chroma - rd * 3.2);
    rm.zoom = Math.max(0, rm.zoom - rd * 4.5);
    u.uChroma.value = Math.max(this.chroma, rm.chroma);
    u.uZoom.value = Math.max(this.zoom, rm.zoom);
    u.uZoomC.value.copy(rm.zoom > 0 && rm.at > this.baseZoomAt ? rm.center : this.zoomC);
    const exposure = this.remasterExposure;
    exposure.life = Math.max(0, exposure.life - rd);
    exposure.cd = Math.max(0, exposure.cd - rd);
    u.uImpact.value = this.impact > 0 || exposure.life > 0 ? 1 : 0;
    u.uImpactCol.value.copy(exposure.life > 0 ? exposure.color : this.impactCol);
    u.uBars.value = this.bars;
    u.uGrade.value.copy(this.grade);
    u.uGradeAmt.value = this.gradeAmt;
    u.uBloom.value = this.bloomBase + this.bloomBoost;
    const wa = u.uWarp.value as THREE.Vector4[], wt = u.uWarpT.value as number[];
    for (let i = this.warps.length - 1; i >= 0; i--) { this.warps[i].ttl -= rd; if (this.warps[i].ttl <= 0) this.warps.splice(i, 1); }
    for (let i = 0; i < MAX_WARPS; i++) {
      const w = this.warps[i];
      if (!w) { wa[i].set(0, 0, 0, 0); wt[i] = 0; continue; }
      this._v.copy(w.pos).project(cam);
      const asp = (cam as THREE.PerspectiveCamera).aspect || 1.6;
      // screen radius of a world radius: project a point offset along the camera's right axis
      this._r.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(w.r).add(w.pos).project(cam);
      const rr = Math.hypot((this._r.x - this._v.x) * 0.5 * asp, (this._r.y - this._v.y) * 0.5);
      const fade = Math.min(1, w.ttl / 0.06);
      wa[i].set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5, Math.min(0.9, rr), this._v.z > 1 ? 0 : w.str * fade);
      wt[i] = w.type;
    }
    const LH = this.lh;
    if (LH.singS > 0.001) {
      this._v.copy(LH.sing).project(cam);
      const asp2 = (cam as THREE.PerspectiveCamera).aspect || 1.6;
      this._r.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(LH.singR).add(LH.sing).project(cam);
      const rr2 = Math.hypot((this._r.x - this._v.x) * 0.5 * asp2, (this._r.y - this._v.y) * 0.5);
      u.uSing.value.set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5, Math.min(0.6, rr2), this._v.z > 1 ? 0 : LH.singS);
    } else u.uSing.value.w = 0;
    if (LH.shat > 0.001) {
      this._v.copy(LH.shatAt).project(cam);
      u.uShat.value.set(LH.shat, 0, this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5);
    } else u.uShat.value.x = 0;
    u.uMono.value.set(LH.mono, LH.monoInv);
    const ca = u.uCut.value as THREE.Vector4[], cp = u.uCutP.value as THREE.Vector2[];
    for (let i = this.cuts.length - 1; i >= 0; i--) { this.cuts[i].t += rd; if (this.cuts[i].t >= this.cuts[i].life) this.cuts.splice(i, 1); }
    for (let i = 0; i < MAX_CUTS; i++) {
      const c = this.cuts[i];
      if (!c) { ca[i].set(0, 0, 0, 0); cp[i].set(0, 0); continue; }
      this._v.copy(c.a).project(cam); this._r.copy(c.b).project(cam);
      const k = c.t / c.life, open = Math.min(1, k / 0.12) * (1 - Math.pow(k, 1.6));
      ca[i].set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5, this._r.x * 0.5 + 0.5, this._r.y * 0.5 + 0.5);
      const visible = Math.abs(this._v.z) <= 1 && Math.abs(this._r.z) <= 1;
      cp[i].set(visible ? open : 0, c.gap);
    }
    const arr = u.uShock.value as THREE.Vector4[];
    for (let i = this.shocks.length - 1; i >= 0; i--) { this.shocks[i].t += rd; if (this.shocks[i].t >= this.shocks[i].life) this.shocks.splice(i, 1); }
    for (let i = 0; i < MAX_SHOCKS; i++) {
      const s = this.shocks[i];
      if (!s) { arr[i].set(0, 0, 0, 0); continue; }
      this._v.copy(s.pos).project(cam);
      const k = s.t / s.life;
      const behind = this._v.z > 1 ? 0 : 1;
      const radius = (1 - Math.pow(1 - k, 2.2)) * 0.42 * s.speed;
      arr[i].set(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5, radius, s.str * (1 - k) * behind);
    }
  }

  private pass(r: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    r.setRenderTarget(target);
    if (!target && this.panelOutput) {
      r.setViewport(this.panelOutput.viewport); r.setScissor(this.panelOutput.scissor); r.setScissorTest(true);
    }
    r.render(this.scene, this.cam);
  }

  prepareVictimInk(root: THREE.Object3D) {
    (this.victimInk ??= new VictimInk()).reserve(root);
  }

  /** Screen-space plane slicer (Liên Hợp · Song Kiếm). Lazily created, released by the art on exit. */
  slicer = new SpatialSlicer();
  /** Final composite. When the slicer is armed this same frame is also written to its render target. */
  private finalPass(r: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, camera: THREE.Camera) {
    const sl = this.slicer;
    if (sl.armed) {
      this.pass(r, mat, sl.captureTarget(this.rt.width, this.rt.height));
      sl.build(camera as THREE.PerspectiveCamera);
    }
    this.pass(r, mat, null);
  }

  private panelOutput?: { viewport: THREE.Vector4; scissor: THREE.Vector4 };
  /** Same full post chain as the Main shot, composited into one live panel.
   * Reuses full-size targets: no quality, bloom or grading downgrade. */
  renderPanel(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, viewport: THREE.Vector4, scissor: THREE.Vector4, light = false, clarity = 0) {
    const previous = this.panelOutput, auto = r.autoClear;
    const bars = this.comp.uniforms.uBars.value;
    this.panelOutput = { viewport, scissor }; r.autoClear = true;
    // The shared HUD frames the film; avoid three independent letterboxes.
    // Colour/darkness/bloom/outline all remain exactly the scene's own values.
    this.comp.uniforms.uBars.value = 0;
    try { this.render(r, scene, camera, light, clarity); }
    finally { this.panelOutput = previous; r.autoClear = auto; this.comp.uniforms.uBars.value = bars; }
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, light = false, clarity = 0, victim?: THREE.Object3D, ink = 1) {
    // While the frozen planes are alive they own the whole screen; the world pass is skipped (cheaper too).
    if (this.slicer.live) { this.slicer.draw(r); return; }
    const cam=camera as THREE.PerspectiveCamera;
    this.comp.uniforms.cNear.value=cam.near;this.comp.uniforms.cFar.value=cam.far;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    const u = this.comp.uniforms;
    u.uClarity.value = clarity;
    u.uVictim.value = 0;
    if (victim && clarity * ink > .005 && this.victimInk) {
      u.tVictim.value = this.victimInk.render(r, camera, victim, this.rt.width, this.rt.height);
      u.uVictim.value = clarity * ink;
    }
    if (light) {
      this.lightComp ??= new THREE.ShaderMaterial({
        vertexShader: VS, fragmentShader: LIGHT_FS, depthTest: false, depthWrite: false, uniforms: this.comp.uniforms,
      });
      this.finalPass(r, this.lightComp, camera);
      return;
    }
    // bloom chain
    const br = this.bright.uniforms, bl = this.blur.uniforms, dn = this.down.uniforms;
    br.tSrc.value = this.rt.texture; br.texel.value.set(1 / this.rt.width, 1 / this.rt.height);
    this.pass(r, this.bright, this.b1);
    bl.tSrc.value = this.b1.texture; bl.dir.value.set(1 / this.b1.width, 0); this.pass(r, this.blur, this.b1t);
    bl.tSrc.value = this.b1t.texture; bl.dir.value.set(0, 1 / this.b1.height); this.pass(r, this.blur, this.b1);
    dn.tSrc.value = this.b1.texture; dn.texel.value.set(1 / this.b1.width, 1 / this.b1.height); this.pass(r, this.down, this.b2);
    bl.tSrc.value = this.b2.texture; bl.dir.value.set(1.4 / this.b2.width, 0); this.pass(r, this.blur, this.b2t);
    bl.tSrc.value = this.b2t.texture; bl.dir.value.set(0, 1.4 / this.b2.height); this.pass(r, this.blur, this.b2);
    this.finalPass(r, this.comp, camera);
  }

  dispose() { this.slicer.release(); this.victimInk?.dispose(); this.comp.uniforms.tVictim.value = null; [this.rt, this.b1, this.b1t, this.b2, this.b2t].forEach(x=>x?.dispose()); this.quad.geometry.dispose(); this.lightComp?.dispose(); [this.comp,this.bright,this.down,this.blur].forEach(m=>m.dispose()); }
}
