import { NOISE } from '../primitives';

/**
 * Remaster "glyph" shader — one procedural billboard that renders ten different combat shapes.
 * Everything is intensity-banded (uQ) so it keeps the stepped, dithered 3D pixel-art look of the project
 * while writing HDR energy for the existing bloom/roll-off.
 */
export const G = { RAYS: 0, RING: 1, SPIRAL: 2, LINE: 3, SHARDS: 4, HEX: 5, HEART: 6, CRACKLE: 7, FLARE: 8, PETALS: 9 } as const;

export const GLYPH_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform vec3 uCore;
uniform float uMode; uniform float uAge; uniform float uA; uniform float uSeed; uniform float uN;
uniform float uSpin; uniform float uJag; uniform float uInk; uniform float uQ;
uniform float uTime; uniform float uStage; uniform float uVeil;
varying vec2 vUv;
${NOISE}
float ease(float x){ return 1. - (1.-x)*(1.-x)*(1.-x); }
float hash1(float n){ return fract(sin(n*91.345 + uSeed*7.13)*43758.5453); }
void main(){
  vec2 p = (vUv - .5) * 2.;
  float r = length(p);
  float ang = atan(p.y, p.x);
  float age = clamp(uAge, 0., 1.);
  float I = 0., hot = 0., tint = 0.;
  int mode = int(uMode + .5);
  if (mode == 0) {                       // RAYS: radial blades of light, uneven lengths
    float sector = (ang/6.2831853 + .5) * uN; float id = floor(sector); float f = fract(sector) - .5;
    float len = mix(.4, 1., hash1(id));
    float d = abs(f) * r * 6.2831853 / uN;
    float head = ease(min(1., age*1.6)) * len;
    float tail = max(0., (age - .12) * 1.25) * len;
    float vis = smoothstep(tail - .02, tail + .12, r) * (1. - smoothstep(head - .12, head, r));
    float ray = smoothstep(.05*(1. - r*.7) + .004, 0., d) * vis;
    I = ray + exp(-r*r*16.) * (1.-age) * .4;
    hot = ray * smoothstep(.6, 0., r) + exp(-r*r*30.) * (1.-age);
    tint = hash1(id + 9.);
  } else if (mode == 1) {                // RING: noisy / toothed shock ring with refractive inner fill
    float R = .12 + .86 * ease(age);
    R += (vnoise(vec2(ang*2.5 + uSeed, age*5.)) - .5) * .09 * uJag;
    if (uN > .5) R += step(.55, fract(ang*uN/6.2831853 + age*uSpin*.35)) * .06;
    float t = .16*(1.-age) + .018, dd = abs(r - R);
    I = smoothstep(t, 0., dd) + (1. - smoothstep(R-.1, R, r)) * (1.-age) * .1;
    hot = smoothstep(t*.35, 0., dd);
    tint = smoothstep(R-.2, R, r);
  } else if (mode == 2) {                // SPIRAL: arms swept by twist
    float arms = max(1., uN);
    float s = fract(ang/6.2831853*arms + r*2.4*sign(uSpin) - age*abs(uSpin));
    float arm = smoothstep(.13, .01, abs(s - .5));
    float reach = .25 + .75*ease(age);
    float vis = (1. - smoothstep(reach-.15, reach, r)) * smoothstep(0., .08, r);
    I = arm * vis * (1.-age);
    hot = I * smoothstep(.5, 0., r);
    tint = r;
  } else if (mode == 3) {                // LINE: tapered blade cut that draws itself, then thins out
    float rev = clamp(age*5., 0., 1.);
    float reveal = step(p.x, -1. + 2.*rev*1.02);
    float taper = pow(max(0., 1. - abs(p.x)), 1.35);
    float th = (.16 + .04*sin(uSeed)) * taper * pow(1.-age, .8) + .006;
    float d = abs(p.y);
    float core = smoothstep(th, 0., d);
    float halo = smoothstep(th*5., 0., d) * .32 * taper;
    I = (core + halo) * reveal * (1. - smoothstep(.55, 1., age));
    hot = core * reveal * (1.-age);
    I += exp(-pow((p.x + 1. - 2.*rev)*7., 2.)) * (1.-age) * .8 * smoothstep(th*7., 0., d);
    tint = d*3.;
  } else if (mode == 4) {                // SHARDS: diamond fragments thrown outward
    float sector = (ang/6.2831853 + .5) * uN; float id = floor(sector); float f = fract(sector) - .5;
    float len = mix(.55, 1., hash1(id));
    float c = (.18 + .75*ease(age)) * len;
    float u = r - c;
    float d = abs(f) * r * 6.2831853 / uN;
    float L = .1 + .1*hash1(id + 3.);
    float tri = smoothstep(.055*(1. - abs(u)/L) + .002, 0., d) * step(abs(u), L);
    float alive = 1. - smoothstep(.55, 1., age);
    I = tri*alive + (1. - smoothstep(0., .5, r)) * (1.-age) * .12;
    hot = tri*alive*step(0., u)*.9;
    tint = hash1(id + 5.);
  } else if (mode == 5) {                // HEX: expanding hexagonal lattice ripple
    float R = .15 + .85*ease(age);
    vec2 hp = p * uN; vec2 rr = vec2(1., 1.7320508); vec2 h = rr*.5;
    vec2 a = mod(hp, rr) - h; vec2 b = mod(hp - h, rr) - h;
    vec2 gv = dot(a,a) < dot(b,b) ? a : b;
    vec2 cell = hp - gv;
    float hd = max(dot(abs(gv), normalize(vec2(1., 1.7320508))), abs(gv.x));
    float edge = smoothstep(.40, .48, hd);
    float cr = length(cell)/uN;
    float band = smoothstep(.22, 0., abs(cr - R)) * (1.-age) * step(r, 1.);
    float flick = step(.62, h21(cell + floor(age*8.) + uSeed));
    I = edge*band*1.4 + flick*band*.35;
    hot = edge*band*.5; tint = cr;
  } else if (mode == 6) {                // HEART
    vec2 q = p * 1.25; q.y = q.y*1.1 - .1;
    float a1 = q.x*q.x + q.y*q.y - 1.;
    float F = a1*a1*a1 - q.x*q.x*q.y*q.y*q.y;
    I = (smoothstep(.14, 0., abs(F))*1.5 + smoothstep(0., -.5, F)*.14) * (1. - smoothstep(.45, 1., age));
    hot = smoothstep(.06, 0., abs(F)) * (1.-age); tint = (q.y + 1.) * .5;
  } else if (mode == 7) {                // CRACKLE: forked electric web
    float sector = (ang/6.2831853 + .5) * uN; float id = floor(sector);
    float jit = (vnoise(vec2(r*8. + id*13., uSeed + floor(uTime*28.))) - .5) * .9;
    float f = fract(sector + jit*.5) - .5;
    float d = abs(f) * r * 6.2831853 / uN;
    float reach = (.2 + .8*ease(min(1., age*2.2))) * mix(.5, 1., hash1(id));
    float l = smoothstep(.022*(1. - r*.5) + .003, 0., d) * (1. - smoothstep(reach-.1, reach, r));
    I = l * (1. - smoothstep(.5, 1., age)) + exp(-r*r*26.) * (1.-age) * .28;
    hot = l * (1.-age); tint = hash1(id);
  } else if (mode == 8) {                // FLARE: anamorphic cross flare
    float s = 1. - age;
    float hz = exp(-abs(p.y)*(34. + 60.*age)) * exp(-abs(p.x)*2.2);
    float vt = exp(-abs(p.x)*60.) * exp(-abs(p.y)*4.) * .5;
    float core = exp(-r*r*40.);
    I = (hz + vt + core*1.2) * s; hot = (core + hz*.4) * s; tint = abs(p.x);
  } else {                               // PETALS: layered lotus bloom
    float N = max(3., uN);
    float lobe = pow(abs(cos(ang*N*.5)), 1.6);
    float R = (.2 + .8*ease(age)) * (.5 + .5*lobe);
    float edge = smoothstep(.07, 0., abs(r - R));
    float fill = (1. - smoothstep(R-.05, R, r)) * (.25 + .5*smoothstep(R*.3, R, r));
    I = (edge*1.3 + fill*.55) * (1. - age*.9); hot = edge * (1.-age); tint = r / max(R, .05);
  }
  I = max(I, 0.);
  I = mix(I, floor(I*6. + .5)/6., uQ);
  float veil = 1. - uStage*uVeil;
  if (uInk > .5) {
    float m = clamp(I, 0., 1.);
    if (m < .05) discard;
    vec3 c = mix(vec3(.02, .008, .035), uCol*1.7, smoothstep(.5, .95, hot + I*.3));
    gl_FragColor = vec4(c, min(1., m*.94) * uA * veil);
    return;
  }
  if (I < .03) discard;
  vec3 c = mix(uCol, uAcc, clamp(tint, 0., 1.)) * (.55 + I*1.5) + uCore * pow(clamp(hot, 0., 1.5), 1.5) * 1.6;
  gl_FragColor = vec4(c * uA * veil, 1.);
}`;
