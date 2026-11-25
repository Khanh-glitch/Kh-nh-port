// =====================================================================================
//  Akaikai R · "Đại Phun Hỏa" — shader library.
//  One material language shared by every magma prop so the fist, the droplets, the rocks, the
//  splats and the molten ground read as the *same* matter at different temperatures:
//    · basalt plates  — near-black, banded 4-step lighting, hot red bevel where they meet the glow
//    · magma channels — 3D voronoi borders, ramp  red → orange → yellow → white-hot core
//    · everything snapped to an object-space texel grid (stylised 3D pixel-art), HDR > 1 cores
// =====================================================================================

export const NOISE3 = /* glsl */`
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
// x = F1, y = F2, z = id of the nearest cell
vec3 voro(vec3 p){ vec3 ip = floor(p), fp = fract(p); float f1 = 9., f2 = 9., id = 0.;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k)); vec3 d = g + h33(ip + g) - fp; float dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; id = h13(ip + g + 7.7); } else if (dd < f2) f2 = dd; }
  return vec3(sqrt(f1), sqrt(f2), id); }
vec3 lin(vec3 c){ return pow(max(c, vec3(0.)), vec3(2.2)); }
vec3 magmaRamp(float e){
  if (e < .18) return lin(vec3(.62, .09, .05));
  if (e < .38) return lin(vec3(.95, .22, .05));
  if (e < .58) return lin(vec3(1., .42, .07));
  if (e < .78) return lin(vec3(1., .7, .18));
  return lin(vec3(1., .95, .7));
}
float bandL(float d){ return d < -.1 ? .55 : d < .25 ? .85 : d < .6 ? 1.15 : 1.6; }
/** the material. p: object-space position, N: surface normal, heat: 0 (cold crust) .. 1.3 (white-hot) */
vec3 magmaSurface(vec3 p, vec3 N, float heat, float seed, float t, float scale, out float emit){
  p = floor(p * 26.) / 26.;
  vec3 q = p * scale + seed * 7.31 + vec3(0., -t * .13, 0.);
  q += (vec3(vn3(q * .8 + t * .06), vn3(q * .8 + 19.1), vn3(q * .8 + 7.7)) - .5) * .95;
  vec3 v = voro(q);
  float edge = v.y - v.x, cell = v.z;
  float hh = clamp(heat, 0., 1.4);
  float hs = hh * .62;
  float w = .04 + hs * .26;
  float molten = step(1. - hs * .42, cell) * step(.15, hh);
  float crack = 1. - smoothstep(w * .5, w, edge);
  float core = 1. - smoothstep(0., w * .5, edge);
  float flow = vn3(q * 3.1 + vec3(0., -t * .95, 0.));
  float e = (core * .95 + molten * (.5 + .5 * flow) + crack * .32 * flow) * clamp(hh * 1.25, 0., 1.);
  e = clamp(e + step(1.2, hh) * .15, 0., 1.);
  vec3 L = normalize(vec3(.45, .85, .3));
  vec3 plate = lin(mix(vec3(.07, .06, .07), vec3(.27, .23, .24), fract(cell * 5.3))) * bandL(dot(N, L));
  float rim = 1. - smoothstep(w * 1.0, w * 2.6, edge);
  plate = mix(plate, lin(vec3(.8, .13, .04)) * (.35 + hh), rim * min(1., hh * 1.4) * .7);
  float on = step(.1, e);
  emit = on;
  vec3 hot = magmaRamp(floor(e * 5.) / 4.) * (1.5 + e * 1.6);
  return mix(plate, hot, on);
}
`;

/** Vertex: viscous breathing + sag. `uWobble` / `uSag` are in object units. Works for Mesh and InstancedMesh. */
export const MAGMA_VS = /* glsl */`
uniform float uTime; uniform float uWobble; uniform float uSag; uniform float uSeed; uniform float uHeat;
#ifdef MAG_INST
attribute vec2 aMag;
#endif
varying vec3 vP; varying vec3 vW; varying float vHeat; varying float vSeed;
${NOISE3}
void main(){
  float seed = uSeed; float heat = uHeat;
  #ifdef MAG_INST
    seed = aMag.y; heat = aMag.x;
  #endif
  vec3 p = position;
  float n = vn3(p * 1.6 + vec3(0., -uTime * .8, 0.) + seed * 3.) - .5;
  p += normal * n * uWobble * (.4 + heat);
  float low = smoothstep(.1, -.9, position.y);
  p.y -= low * uSag * (.35 + vn3(p * 2.7 + seed));
  vP = position; vHeat = heat; vSeed = seed;
  vec4 w = vec4(p, 1.);
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
  w = modelMatrix * w; vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const MAGMA_FS = /* glsl */`
uniform float uTime; uniform float uScale; uniform float uClimb; uniform float uClimbLen; uniform float uFade;
varying vec3 vP; varying vec3 vW; varying float vHeat; varying float vSeed;
${NOISE3}
void main(){
  #ifdef MAG_CLIMB
    float along = -vP.z;
    float lim = uClimb * uClimbLen;
    if (along > lim) discard;
    float front = 1. - smoothstep(0., .45, lim - along);
  #endif
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  if (dot(N, normalize(cameraPosition - vW)) < 0.) N = -N;
  float emit;
  #ifdef MAG_LIQUID
    vec3 qp = floor(vP * 14.) / 14. * uScale + vSeed * 3.1;
    float fl = vn3(qp * 2.1 + vec3(0., -uTime * 1.2, 0.));
    float cr = vn3(qp * 3.7 + 11.);
    float hh = clamp(vHeat, 0., 1.4);
    float e = clamp(hh * (.55 + .5 * fl), 0., 1.);
    vec3 c = magmaRamp(floor(e * 5.) / 4.) * (1.5 + e * 1.8);
    if (cr > hh * .95 + .12) c = lin(mix(vec3(.06, .05, .06), vec3(.22, .18, .18), fl)) * bandL(dot(N, normalize(vec3(.45, .85, .3)))) + lin(vec3(.7, .12, .03)) * hh * .4;
  #else
  vec3 c = magmaSurface(vP, N, vHeat, vSeed, uTime, uScale, emit);
  #endif
  float fres = pow(1. - clamp(dot(N, normalize(cameraPosition - vW)), 0., 1.), 2.);
  c += lin(vec3(1., .3, .05)) * fres * clamp(vHeat, 0., 1.) * 1.1;
  #ifdef MAG_CLIMB
    c += vec3(1., .85, .45) * front * 1.6;
  #endif
  gl_FragColor = vec4(c * uFade, 1.);
}`;

/** Flat molten ground: bubbling pool in the core, floating crust islands, glowing fissures radiating outward. */
export const GROUND_FS = /* glsl */`
uniform float uTime; uniform float uR; uniform float uInner; uniform float uSize; uniform float uSeed; uniform float uA; uniform float uHeat;
varying vec2 vUv;
${NOISE3}
void main(){
  vec2 w = (vUv - .5) * uSize; float r = length(w); float a = atan(w.y, w.x);
  float rim = uR * (.88 + .14 * vn3(vec3(cos(a) * 1.7, sin(a) * 1.7, uSeed)) + .06 * vn3(vec3(a * 5., uSeed, 3.)));
  if (r > rim) discard;
  vec2 pw = floor(w * 5.) / 5.;
  vec3 q = vec3(pw * .55, uSeed);
  q.xy += (vec2(vn3(q * 1.3 + uTime * .05), vn3(q * 1.3 + 9.1)) - .5) * .8;
  vec3 v = voro(q);
  float edge = v.y - v.x;
  float fall = 1. - smoothstep(uInner * .6, rim, r);
  float inner = uInner * (.8 + .25 * vn3(vec3(cos(a) * 2.3, sin(a) * 2.3, uSeed + 4.)));
  float pool = 1. - smoothstep(inner * .88, inner, r);
  float flow = vn3(vec3(pw * .9 + vec2(uTime * .25, -uTime * .2), uTime * .6));
  float crustIsland = step(.58, v.z) * smoothstep(.06, .2, edge);
  float crack = (1. - smoothstep(.03, .10 + .1 * fall, edge)) * (.35 + .65 * fall);
  float bub = step(.86, vn3(vec3(pw * 1.7, floor(uTime * 2.4) + v.z)));
  float eP = pool * (.55 + .45 * flow) * (1. - crustIsland * .92);
  eP = max(eP, pool * bub);
  float e = clamp(max(eP, crack * (.6 + .4 * flow) * uHeat), 0., 1.) * clamp(uHeat * 1.3, 0., 1.);
  float edgeGlow = (1. - smoothstep(.0, .12, edge)) * pool * crustIsland;
  e = clamp(e + edgeGlow * .8, 0., 1.);
  vec3 col = lin(vec3(.06, .045, .05));
  col = mix(col, lin(vec3(.14, .1, .1)), step(.5, v.z) * .6);
  col = mix(col, lin(vec3(.8, .12, .03)) * uHeat, (1. - smoothstep(0., .5, edge)) * .4 * fall);
  float on = step(.12, e);
  vec3 hot = magmaRamp(floor(e * 5.) / 4.) * (1.4 + e * 1.5);
  col = mix(col, hot, on);
  float alpha = on > .5 ? 1. : mix(.55, .9, 1. - smoothstep(rim * .7, rim, r));
  alpha *= smoothstep(rim, rim - .5, r) * uA;
  gl_FragColor = vec4(col, alpha);
}`;

export const GROUND_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

/** Opaque cut-out smoke: noise-eroded billboards, banded fake-sphere lighting, magma under-glow. No blending → proper depth. */
export const SMOKE_VS = /* glsl */`
attribute vec4 aS; attribute float aG;
varying vec2 vQ; varying float vAge; varying float vSeed; varying float vG; varying vec3 vC;
void main(){
  vec4 c = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); vC = c.xyz;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float cs = cos(aS.w), sn = sin(aS.w);
  vec2 q = position.xy; vec2 qr = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
  vec3 w = c.xyz + (R * qr.x + U * qr.y) * aS.z;
  vQ = position.xy * 2.; vAge = aS.x; vSeed = aS.y; vG = aG;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
export const SMOKE_FS = /* glsl */`
uniform vec3 uGlowPos; uniform float uGlowK; uniform float uTime;
varying vec2 vQ; varying float vAge; varying float vSeed; varying float vG; varying vec3 vC;
${NOISE3}
void main(){
  vec2 q = floor(vQ * 14.) / 14.;
  float d = length(q);
  float n = vn3(vec3(q * 2.3 + vSeed * 17., uTime * .25 + vSeed)) * .6 + vn3(vec3(q * 5.1 - vSeed * 5., uTime * .4)) * .4;
  float body = 1. - d + (n - .5) * .75 - vAge * vAge * .85;
  if (body < .12) discard;
  vec3 N = vec3(q, sqrt(max(0., 1. - d * d)));
  float l = dot(normalize(N), normalize(vec3(-.35, .75, .55)));
  l += (n - .5) * .5;
  float bl = l < -.15 ? 0. : l < .2 ? 1. : l < .5 ? 2. : 3.;
  vec3 dark = lin(vec3(.05, .045, .05)), mid = lin(vec3(.12, .105, .11)), lite = lin(vec3(.22, .19, .19)), top = lin(vec3(.36, .31, .3));
  vec3 col = bl < .5 ? dark : bl < 1.5 ? mid : bl < 2.5 ? lite : top;
  col = mix(col, col * 1.6 + .01, smoothstep(.2, .9, vAge) * .5);
  float below = smoothstep(.2, -.8, q.y);
  float glow = clamp(vG * (.15 + .6 * below) * .8 + uGlowK * exp(-length(vC - uGlowPos) * .17) * (.25 + .75 * below) * .75, 0., 1.);
  glow *= 1. - vAge * .75;
  float gb = floor(glow * 4. + n * .6) / 4.;
  col += lin(vec3(1., .3, .05)) * gb * 1.7 + lin(vec3(1., .62, .2)) * step(.8, gb) * .8;
  float edgeDark = smoothstep(.12, .3, body);
  col *= .55 + .45 * edgeDark;
  gl_FragColor = vec4(col, 1.);
}`;
