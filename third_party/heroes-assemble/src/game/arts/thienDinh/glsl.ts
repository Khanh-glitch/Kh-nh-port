/**
 * LIÊN HỢP · SONKONG × SENGUKO — "THIÊN ĐÌNH PHÁ TOÁI"
 * Pure GLSL ES 3.00 sources (no three.js imports) so they can be validated offline by glslang.
 * Every fragment shader is prefixed by NZ (h21 / vn / fbm / band) from sonkongRig at material creation.
 * Look: banded 3–5 step ramps + derivative facet normals = stylised 3D pixel art, HDR cores feed the bloom pass.
 */

export const VS_BASIC = /* glsl */`
varying vec3 vW; varying vec3 vL; varying vec2 vUv;
void main(){ vUv = uv; vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;

export const VS_FLAT = /* glsl */`
varying vec2 vP; varying vec3 vW;
void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;

export const VS_DOME = /* glsl */`
varying vec3 vD;
void main(){ vD = normalize(position); vec4 w = modelMatrix*vec4(position,1.0); gl_Position = projectionMatrix*viewMatrix*w; }`;

export const VS_PETAL = /* glsl */`
attribute float aLayer; attribute float aSeed;
varying vec2 vUv; varying vec3 vW; varying float vLayer; varying float vSeed;
void main(){
  vUv = uv; vLayer = aLayer; vSeed = aSeed;
  vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

export const VS_GHOST = /* glsl */`
attribute float aSeed;
varying vec2 vUv; varying float vSeed;
void main(){
  vUv = uv; vSeed = aSeed;
  vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

export const VS_CLOUD = /* glsl */`
varying vec3 vW; varying float vSeed;
void main(){
  vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); vW = w.xyz;
  vSeed = fract(sin(float(gl_InstanceID)*12.9898)*43758.5453);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

/** Shared procedural Sanskrit-like glyph (headline bar + stem + 3×5 stroke grid). */
export const GLYPH = /* glsl */`
float glyph(vec2 cell, vec2 f){
  vec2 gf = f*vec2(3.0,5.0);
  vec2 g = floor(gf);
  float on = step(0.46, h21(cell*7.31+g));
  vec2 ff = fract(gf);
  float mask = step(0.18,ff.x)*step(ff.x,0.82)*step(0.2,ff.y)*step(ff.y,0.8);
  float head = step(0.88,f.y)*step(0.06,f.x)*step(f.x,0.94)*step(0.25,h21(cell*3.3));
  float stem = step(0.47,f.x)*step(f.x,0.57)*step(f.y,0.9)*step(0.08,f.y)*step(0.4,h21(cell*1.7+2.0));
  return clamp(on*mask + head + stem, 0.0, 1.0);
}
float sdTri(vec2 p, float r){
  p.x = abs(p.x) - r; p.y = p.y + r/1.7320508;
  if (p.x + 1.7320508*p.y > 0.0) p = vec2(p.x - 1.7320508*p.y, -1.7320508*p.x - p.y)/2.0;
  p.x -= clamp(p.x, -2.0*r, 0.0);
  return -length(p)*sign(p.y);
}
`;

// ===================================================================== Biển mây vàng kim (volumetric-looking stacked layers)
export const FS_SEA = /* glsl */`
uniform float uT, uLayer, uReveal, uGlow, uAlpha; uniform vec2 uC;
varying vec3 vW;
void main(){
  vec2 p = vW.xz;
  float d = length(p - uC);
  float front = 1.0 - smoothstep(uReveal - 16.0, uReveal, d);
  if (front < 0.01) discard;
  vec2 q = p*0.042 + vec2(uT*0.045*(1.0+uLayer), -uT*0.028);
  vec2 w = vec2(fbm(q + 3.1), fbm(q + 7.7)) - 0.5;
  float n = fbm(q*1.5 + w*1.8 + uLayer*5.0);
  float dens = smoothstep(0.30 + uLayer*0.09, 0.86, n);
  float b = band(dens, 5.0);
  vec3 deep = vec3(0.62,0.26,0.06), mid = vec3(1.0,0.68,0.2), hi = vec3(1.0,0.93,0.68);
  vec3 c = b < 0.3 ? deep : (b < 0.6 ? mid : hi);
  c *= 0.85 + 0.3*dens;
  float spark = step(0.992, h21(floor(p*1.3) + floor(uT*2.0)));
  c += vec3(1.0,0.9,0.6)*spark*(0.5 + uLayer);
  c += vec3(1.0,0.72,0.3)*uGlow*exp(-d*0.045);
  float far = 1.0 - smoothstep(58.0, 116.0, length(p));
  float a = uLayer < 0.01 ? 1.0 : dens*(0.5 - uLayer*0.07);
  a *= front*far*uAlpha;
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));
}`;

// ===================================================================== Thiên khung rực lửa rồng vàng
export const FS_SKY = /* glsl */`
uniform float uT, uAmt, uStorm, uFlash; varying vec3 vD;
void main(){
  float h = vD.y;
  vec3 hor = vec3(1.0,0.86,0.52), mid = vec3(0.98,0.55,0.14), top = vec3(0.42,0.09,0.04);
  vec3 c = mix(hor, mid, smoothstep(0.0,0.32,h));
  c = mix(c, top, smoothstep(0.28,1.0,h));
  float ang = atan(vD.x, vD.z);
  vec2 uv = vec2(ang*1.4, h*3.2 - uT*0.33);
  float fl = fbm(uv*vec2(1.7,1.0) + vec2(uT*0.08, 0.0));
  float streams = band(fl*smoothstep(0.08,0.5,h)*(0.62 + uStorm), 4.0);
  c = mix(c, vec3(1.0,0.78,0.26)*1.35, streams*0.6);
  float sun = pow(max(dot(vD, normalize(vec3(0.08,0.8,0.6))), 0.0), 26.0);
  c += vec3(1.0,0.86,0.52)*sun*1.3;
  float rays = step(0.55, fract(ang*5.0 + sin(uT*0.2)*0.3))*smoothstep(0.1,0.6,h)*0.12;
  c += vec3(1.0,0.8,0.4)*rays;
  c = mix(c, vec3(1.0,0.95,0.8), uFlash);
  gl_FragColor = vec4(c, uAmt);
}`;

// ===================================================================== Đại Trận Đồ Liên Hoa Xung Kích (procedural mandala)
export const FS_MANDALA = /* glsl */`
uniform float uT, uReveal, uCollapse, uFlash, uSpin, uAlpha;
varying vec2 vP; varying vec3 vW;
void main(){
  vec2 p = vP; float r0 = length(p);
  float cs = clamp(uCollapse, 0.0, 1.0);
  float k = 1.0/max(0.015, 1.0 - cs*0.99);
  vec2 q = p*k;
  float tw = cs*9.0*(1.0 - min(1.0, r0));
  float ca = cos(tw), sa = sin(tw);
  q = mat2(ca,-sa,sa,ca)*q;
  float r = length(q);
  if (r > 1.0 || r0 > uReveal) discard;
  float a = atan(q.y, q.x);
  float TAU = 6.2831853;
  float ink = 0.0; float fill = 0.0;
  // outer ring of Sanskrit-like bīja syllables
  float inRing = step(0.9, r)*step(r, 0.985);
  float cu = fract(a/TAU + uSpin*0.02)*84.0;
  ink += glyph(vec2(floor(cu), 1.0), vec2(fract(cu), (r-0.9)/0.085))*inRing;
  ink += step(abs(r-0.895),0.004) + step(abs(r-0.99),0.005);
  fill += inRing*0.35;
  // 24-petal lotus outline ring
  float pr = step(0.78, r)*step(r, 0.885);
  float ps = fract((a/TAU + uSpin*0.01)*24.0) - 0.5;
  float pt = clamp((r-0.78)/0.105, 0.0, 1.0);
  float pw = 0.5*pow(sin(3.14159265*pt*0.92 + 0.05), 0.7);
  ink += pr*step(abs(abs(ps) - pw), 0.04)*0.9;
  fill += pr*step(abs(ps), pw)*0.25;
  // counter-rotating 12-fold flowers
  float band6 = step(r, 0.77)*step(0.6, r);
  float sr1 = 0.69 + 0.075*cos(12.0*a + uSpin*0.3);
  float sr2 = 0.69 + 0.075*cos(12.0*a - uSpin*0.3 + 0.2618);
  ink += (step(abs(r-sr1),0.007) + step(abs(r-sr2),0.006)*0.8)*band6;
  ink += step(abs(r-0.77),0.004) + step(abs(r-0.6),0.005) + step(abs(r-0.45),0.004);
  // interlocking sacred triangles
  float rot = uSpin*0.12;
  float inner = step(r, 0.6);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float sz = 0.52 - fi*0.09;
    float ang = rot*(1.0 + fi*0.3);
    float cr = cos(ang), sr = sin(ang);
    vec2 tq = mat2(cr,-sr,sr,cr)*q;
    ink += step(abs(sdTri(tq, sz)), 0.006)*inner;
    ink += step(abs(sdTri(vec2(tq.x,-tq.y), sz*0.98)), 0.006)*inner;
    fill += inner*step(sdTri(tq, sz), 0.0)*0.06;
  }
  // dharma wheel at the centre
  float spokes = step(abs(sin(a*4.0 + uSpin*0.05)), 0.08)*step(r,0.22)*step(0.06,r);
  ink += spokes + step(abs(r-0.22),0.006) + step(abs(r-0.14),0.005) + step(r,0.05);
  float pulse = 0.5 + 0.5*sin(r*26.0 - uT*5.0);
  vec3 goldC = vec3(1.0,0.78,0.26);
  float lv = clamp(ink, 0.0, 1.0);
  vec3 col = vec3(0.17,0.03,0.02)*(0.55 + fill);
  col = mix(col, goldC*(1.5 + 0.8*pulse + uFlash*2.2), lv);
  float edge = smoothstep(uReveal - 0.07, uReveal, r0);
  col += vec3(1.0,0.85,0.5)*edge*2.2;
  float core = exp(-r*7.0)*(0.45 + uFlash*2.0)*(0.3 + cs*2.0);
  col += vec3(1.0,0.7,0.3)*core;
  float alpha = (0.64 + 0.36*lv + edge)*uAlpha;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}`;

// ===================================================================== Vòng cổ ngữ hoàng kim (3D glyph band)
export const FS_SCRIPT_RING = /* glsl */`
uniform float uT, uA, uDir, uRise; varying vec2 vUv; varying vec3 vW; varying vec3 vL;
void main(){
  float rows = 3.0, cells = 56.0;
  float cu = (vUv.x + uT*0.03*uDir)*cells;
  float rv = vUv.y*rows;
  vec2 f = vec2(fract(cu), fract(rv));
  float g = glyph(vec2(floor(cu), floor(rv)), f);
  float rail = step(f.y, 0.05) + step(0.95, f.y);
  float sw = smoothstep(0.8, 1.0, sin(vUv.x*18.8496 - uT*3.0*uDir));
  float vis = smoothstep(0.0, 0.12, vUv.y)*(1.0 - smoothstep(0.82, 1.0, vUv.y))*step(vUv.y, uRise);
  vec3 goldC = vec3(1.0,0.78,0.26);
  vec3 col = goldC*(g*(1.7 + 1.3*sw) + rail*1.2 + 0.16);
  gl_FragColor = vec4(col*vis*uA, 1.0);
}`;

// ===================================================================== Cánh sen sóng xung kích
export const FS_PETAL = /* glsl */`
uniform float uT, uOpen, uFlash;
varying vec2 vUv; varying vec3 vW; varying float vLayer; varying float vSeed;
void main(){
  float u = vUv.x*2.0 - 1.0, v = vUv.y;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lit = band(abs(dot(N, normalize(vec3(-0.35,0.85,0.4)))), 4.0);
  vec3 b0 = vec3(1.0,0.97,0.82), b1 = vec3(1.0,0.72,0.2), b2 = vec3(0.95,0.36,0.1);
  vec3 c = mix(b0, b1, smoothstep(0.0,0.7,v));
  c = mix(c, b2, smoothstep(0.75,1.0,v)*0.8);
  c *= 0.42 + 0.78*lit;
  float vein = step(abs(fract(u*3.0 + 0.5) - 0.5), 0.035)*(1.0 - smoothstep(0.8,1.0,v));
  c = mix(c, c*0.5 + vec3(0.25,0.09,0.0), vein);
  float wv = sin(v*9.0 - uT*7.0 + vLayer*2.0 + vSeed*6.0);
  float wband = smoothstep(0.8, 1.0, wv)*(0.35 + 0.65*uOpen);
  c += vec3(1.0,0.85,0.45)*wband*1.7;
  c += vec3(1.0,0.8,0.4)*smoothstep(0.82,1.0,abs(u))*0.7;
  c += vec3(1.0,0.6,0.2)*smoothstep(0.85,1.0,v)*0.8;
  c += vec3(1.0,0.9,0.6)*uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;

// ===================================================================== Cột trụ Thiết Bổng chạm vân vàng
export const VS_PILLAR = /* glsl */`
uniform float uLen, uRad;
varying vec3 vW; varying vec3 vL; varying float vS;
float prof(float L, float total){
  float m = mod(L, 11.0);
  float collar = smoothstep(0.0,0.6,m)*(1.0 - smoothstep(1.6,2.4,m));
  float endR = min(L, total - L);
  float sleeve = 1.0 - smoothstep(2.5, 4.2, endR);
  return 1.0 + 0.17*collar + 0.13*sleeve;
}
void main(){
  float s = position.y + 0.5; vS = s;
  float total = uLen/uRad;
  float r = uRad*prof(s*total, total);
  vec3 p = vec3(position.x*r, s*uLen, position.z*r);
  vL = vec3(position.x, s*uLen, position.z);
  vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

export const FS_PILLAR = /* glsl */`
uniform float uLen, uRad, uHeat, uGlow, uT, uFlash;
varying vec3 vW; varying vec3 vL; varying float vS;
void main(){
  float Lr = vL.y/uRad;
  float u = atan(vL.x, vL.z)/6.2831853 + 0.5;
  float m = mod(Lr, 11.0);
  float endR = min(Lr, uLen/uRad - Lr);
  float collar = clamp(step(m, 2.4) + step(endR, 3.4), 0.0, 1.0);
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.4,0.8,0.45)))*0.5 + 0.5, 4.0);
  // carved cloud-scroll (tường vân) relief
  vec2 suv = vec2(u*9.0, Lr/2.0);
  vec2 cell = floor(suv); vec2 fq = fract(suv) - 0.5;
  float d = length(fq);
  float sp = atan(fq.y, fq.x)/6.2831853;
  float rot = h21(cell) > 0.5 ? 1.0 : -1.0;
  float spiral = abs(fract(sp*rot + d*2.4 + h21(cell + 3.0)) - 0.5);
  float H = smoothstep(0.17, 0.05, spiral)*(1.0 - smoothstep(0.34, 0.48, d));
  float edge = clamp((abs(dFdx(H)) + abs(dFdy(H)))*2.5, 0.0, 1.0);
  vec3 red = mix(vec3(0.26,0.01,0.02), vec3(0.8,0.07,0.05), lb);
  vec3 gold = vec3(1.0,0.76,0.22)*(0.45 + 0.75*lb);
  vec3 c = mix(red, gold, collar);
  c = mix(c, gold*1.05, H*(1.0 - collar));
  c = mix(c, vec3(0.12,0.01,0.0), edge*(1.0 - collar)*0.8);
  float rib = step(0.5, fract(Lr*1.3))*0.25*collar;
  c *= 1.0 - rib;
  float pulse = 0.5 + 0.5*sin(Lr*0.2 - uT*7.0);
  c += vec3(1.0,0.6,0.15)*(H*(1.0 - collar))*uGlow*(0.6 + 0.9*pulse);
  c += gold*collar*uGlow*0.6;
  float fb = fbm(vec2(u*5.0, Lr*0.1 - uT*2.5));
  c += vec3(1.0,0.38,0.05)*step(0.62 - uHeat*0.3, fb)*uHeat*(1.0 - collar*0.5);
  c += vec3(1.0,0.9,0.6)*uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;

export const VS_CAP = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
export const FS_CAP = /* glsl */`
uniform float uGlow, uFlash; varying vec3 vW;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.4,0.8,0.45)))*0.5 + 0.5, 4.0);
  vec3 c = vec3(1.0,0.78,0.24)*(0.4 + 0.85*lb) + vec3(1.0,0.5,0.1)*uGlow*0.5 + vec3(1.0,0.9,0.6)*uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;

// ===================================================================== Tàn ảnh gậy phát sáng
export const FS_GHOST = /* glsl */`
uniform float uA; varying vec2 vUv; varying float vSeed;
void main(){
  float e = 1.0 - abs(vUv.x - 0.5)*2.0;
  float g = band(e, 4.0);
  vec3 c = mix(vec3(1.0,0.45,0.08), vec3(1.0,0.9,0.55), step(0.6, g));
  gl_FragColor = vec4(c*(0.7 + 1.6*g)*uA, 1.0);
}`;

// ===================================================================== Pháp Ấn Song Chưởng Hoàng Kim
export const VS_PALM = /* glsl */`
uniform float uCup, uCurl;
varying vec3 vW; varying vec3 vP;
void main(){
  vP = position; vec3 p = position;
  p.z += uCup*p.x*p.x*0.6 + uCurl*pow(max(0.0, p.y - 0.75), 2.0)*1.5;
  vec4 w = modelMatrix*vec4(p,1.0); vW = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
export const FS_PALM = /* glsl */`
uniform float uT, uGlow, uFlash;
varying vec3 vW; varying vec3 vP;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(abs(dot(N, normalize(vec3(-0.35,0.7,0.5)))), 4.0);
  vec3 gold = vec3(1.0,0.78,0.26);
  vec3 c = gold*(0.38 + 0.9*lb);
  vec2 w = vec2(vP.x, vP.y - 0.4);
  float r = length(w); float a = atan(w.y, w.x);
  float front = step(0.15, vP.z);
  float sp = step(abs(sin(a*4.0 + uT*0.4)), 0.09)*step(r,0.26)*step(0.07,r);
  float em = front*(step(abs(r-0.30),0.012) + step(abs(r-0.26),0.01) + sp + step(r,0.06) + step(abs(r-0.12),0.01));
  c = mix(c, vec3(0.3,0.04,0.0)*(0.5 + lb), front*step(r,0.31)*0.55);
  c = mix(c, vec3(1.0,0.95,0.7)*(1.8 + uGlow*2.0), clamp(em, 0.0, 1.0));
  c *= 1.0 - 0.18*step(abs(fract(vP.y*9.0) - 0.5), 0.04)*step(0.7, vP.y)*front;
  c += vec3(1.0,0.8,0.3)*step(0.7, fbm(vP.xy*5.0 + vec2(0.0,-uT*1.4)))*0.35*uGlow;
  c += gold*uGlow*0.35 + vec3(1.0,0.9,0.6)*uFlash;
  gl_FragColor = vec4(c, 1.0);
}`;

// ===================================================================== Rồng vàng (swept tube)
export const VS_DRAGON = /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
export const FS_DRAGON = /* glsl */`
uniform float uT, uA; varying vec2 vUv; varying vec3 vW;
void main(){
  float s = vUv.x, a = vUv.y;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.3,0.85,0.4)))*0.5 + 0.5, 4.0);
  vec2 sc = vec2(s*90.0, a*10.0 + floor(s*90.0)*0.5);
  vec2 f = fract(sc) - 0.5;
  float scale = smoothstep(0.5, 0.2, length(f*vec2(1.0,1.1)));
  vec3 gold = vec3(1.0,0.74,0.2);
  vec3 c = gold*(0.35 + 0.85*lb)*(0.62 + 0.38*scale);
  float fire = fbm(vec2(s*14.0 - uT*5.0, a*4.0));
  c += vec3(1.0,0.45,0.05)*step(0.58, fire)*0.9*(0.3 + 0.7*s);
  float eye = step(s, 0.05)*(step(abs(a-0.2),0.05) + step(abs(a-0.8),0.05));
  c = mix(c, vec3(3.0,3.0,2.6), clamp(eye, 0.0, 1.0));
  gl_FragColor = vec4(c*uA, 1.0);
}`;

// ===================================================================== Mây tụ (instanced puffs)
export const FS_CLOUD = /* glsl */`
uniform float uT, uTone; varying vec3 vW; varying float vSeed;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  float lb = band(dot(N, normalize(vec3(-0.3,0.85,0.4)))*0.5 + 0.5, 4.0);
  vec3 cream = vec3(1.0,0.95,0.78), mid = vec3(0.98,0.66,0.3), deep = vec3(0.55,0.2,0.08);
  vec3 c = lb > 0.8 ? cream : (lb > 0.5 ? mix(cream, mid, 0.55) : (lb > 0.2 ? mid : deep));
  float fb = fbm(vW.xz*0.2 + vW.y*0.3 - uT*vec2(0.3,0.5) + vSeed*9.0);
  c += vec3(1.0,0.6,0.15)*step(0.62, fb)*0.35*uTone;
  gl_FragColor = vec4(c, 1.0);
}`;

// ===================================================================== Đại Hồng Thủy Kim Quang
export const FS_FLOOD_WALL = /* glsl */`
uniform float uT, uA; varying vec3 vW; varying vec3 vL; varying vec2 vUv;
void main(){
  float v = vUv.y;
  float ang = atan(vL.x, vL.z);
  float n = fbm(vec2(ang*5.0, v*3.0 - uT*5.0));
  float edge = v + (n - 0.5)*0.6;
  float m = 1.0 - smoothstep(0.5, 1.0, edge);
  float b = band(m, 5.0);
  if (b < 0.1) discard;
  vec3 c = b < 0.35 ? vec3(1.0,0.42,0.06) : (b < 0.65 ? vec3(1.0,0.72,0.2) : (b < 0.9 ? vec3(1.0,0.9,0.55) : vec3(1.0,1.0,0.92)));
  gl_FragColor = vec4(c*(0.8 + b*1.9)*uA, 1.0);
}`;

export const VS_SPHERE = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  vL = position; vec4 w = modelMatrix*vec4(position,1.0);
  vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
export const FS_FLOOD_DOME = /* glsl */`
uniform float uT, uA, uWhite; varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
  float fb = fbm(vec2(atan(vL.x, vL.z)*3.0 + vL.y*2.0, vL.y*3.5 - uT*2.0));
  float v = band(f*0.9 + fb*0.7 - 0.2, 5.0);
  if (v < 0.1) discard;
  vec3 c = v < 0.35 ? vec3(1.0,0.5,0.1) : (v < 0.65 ? vec3(1.0,0.76,0.25) : (v < 0.9 ? vec3(1.0,0.92,0.6) : vec3(1.0,1.0,0.95)));
  c = mix(c, vec3(1.0), uWhite*0.6);
  gl_FragColor = vec4(c*(0.7 + v*1.7)*uA, 1.0);
}`;

export const FS_FLOOD_DISC = /* glsl */`
uniform float uT, uA, uR; varying vec2 vP; varying vec3 vW;
void main(){
  float r = length(vP);
  if (r > 1.0) discard;
  float rings = 0.5 + 0.5*sin(r*uR*0.55 - uT*14.0);
  float n = fbm(vP*6.0 + uT*0.8);
  float v = band(clamp((1.0 - r)*0.9 + rings*0.45 + n*0.5 - 0.15, 0.0, 1.0), 5.0);
  vec3 c = v < 0.35 ? vec3(1.0,0.45,0.08) : (v < 0.65 ? vec3(1.0,0.74,0.22) : (v < 0.9 ? vec3(1.0,0.92,0.6) : vec3(1.0)));
  float edge = smoothstep(0.78, 1.0, r);
  gl_FragColor = vec4(c*(0.5 + v*1.5)*uA*(1.0 - edge*0.9), 1.0);
}`;

// Gold shell variant of the Kim Thân aura (same vertex stage as SHELL_VS in sonkongRig).
export const FS_GOLD_SHELL = /* glsl */`
uniform float uLen, uRad, uHeat, uT, uStream;
varying vec3 vN, vV, vW; varying float vS, vA;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.25);
  float fb = fbm(vec2(vA*1.6, vS*uLen/uRad*0.09 - uT*uStream));
  float v = band(f*0.95 + fb*0.75 - 0.28, 5.0)*uHeat;
  if (v < 0.12) discard;
  vec3 c = v < 0.34 ? vec3(1.0,0.5,0.06) : (v < 0.6 ? vec3(1.0,0.76,0.2) : (v < 0.85 ? vec3(1.0,0.92,0.55) : vec3(1.0,1.0,0.88)));
  gl_FragColor = vec4(c*(0.45 + v*1.05)*smoothstep(0.0,0.05,vS)*(1.0 - smoothstep(0.93,1.0,vS)*0.8), 1.0);
}`;
