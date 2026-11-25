import * as THREE from 'three';
import { HAKI_SPACE } from './hakiSpace';
import { HAKI_EMBERS_FRAGMENT, HAKI_EMBERS_VERTEX } from './hakiEmbers';
import { NOISE } from './primitives';

// Moving wakes, not animated masks on standing lobes. The tip samples the
// current phase; every row behind it samples an earlier point on its path.
export const HAKI_FLOW_VERTEX = /* glsl */ `
attribute vec4 aPacket; // seed, cycle offset, lane, kind
uniform vec3 uHead;
uniform float uFlowClock, uFlowStyle, uFlowLight;
varying vec2 vUv;
varying vec4 vLook; // life, seed, age, primitive kind
varying float vDrive; // fire temperature / other styles' travelling accent
${HAKI_SPACE}
${HAKI_EMBERS_VERTEX}

// A low travelling breaker, not an ethereal loop near the head. Cross-sections
// below open outward/upward in real 3D; the beads fling off the crest in arcs.
vec3 breaker(float t, float s, float kind, float split) {
  float q = TAU*t - .69;
  float shoal = .5+.5*cos(q+.51);
  float r = 1.42 + .18*shoal + .10*sin(2.*q+.3) + .14*step(.5,kind)*(1.-s*.5) + .32*split;
  float y = .237 + .17*shoal + .075*sin(q+.3) - .073*step(.5,kind) + .24*split;
  vec2 p = radial(q)*r;
  return fitHaki(vec3(p.x,max(.04,y),p.y));
}

// Only this effect lives over the head. Follow the animated head joint rather
// than estimating it from the radius of the old foot aura.
vec3 diadem(float t, float s, float lane) {
  float outer = 1. - step(.5,lane);
  float q = TAU*t*mix(-1.,1.,outer) + .38;
  float r = mix(.69,1.08,outer) + .025*sin(q*4. + s);
  vec2 p = radial(q)*r*uFit.x;
  float y = uFit.y*(.175 + .065*cos(q+.51) + .043*outer);
  return uHead + vec3(p.x,y,p.y);
}

// Fragments converge on the outer hip, not on a spiral column. Different birth
// angles meet the same pocket. A few wisps feed a quieter pocket across it.
vec3 infall(float t, float s, float lane, float cycle) {
  float a = 2.46 + lane*3.14159;
  vec2 outwards = radial(a), around = vec2(-outwards.y,outwards.x);
  float phi = TAU*hash(s*31. + cycle*1.31) + 1.82*t + .13*sin(7.*t+s*13.);
  float radius = (1. - t*t) * mix(.63,1.02,s);
  vec2 p = outwards * (1.09 + radius*(.47 + .51*sin(phi))) + around * (.81*radius*cos(phi));
  float y = .48 + radius*(.055 + .39*sin(phi+.82));
  return fitHaki(vec3(p.x,max(.055,y),p.y));
}

vec3 path(float t, float s, float lane, float kind, float split, float cycle) {
  if (uFlowStyle < 3.5) return breaker(t,s,kind,split);
  if (uFlowStyle < 4.5) return diadem(t,s,lane);
  return infall(clamp(t,0.,1.),s,lane,cycle);
}

void main() {
  vUv = uv;
  if (uFlowStyle < 1.5) { drawEmbers(); return; }
  float s = aPacket.x, offset = aPacket.y, lane = aPacket.z, kind = aPacket.w, y = uv.y;
  bool water = uFlowStyle < 3.5;
  bool crown = uFlowStyle > 3.5 && uFlowStyle < 4.5;
  bool mote = kind > 1.5, mainWake = kind < .5;
  float head, span, cycle = 0., split = 0., life = 1.;
  if (water) {
    head = uFlowClock*.39 + offset;
    float hop = fract(head * 2. + s*5.);
    if (mote) {
      split = 4.*hop*(1. - hop);
      life = smoothstep(.02,.19,hop)*(1. - smoothstep(.73,.99,hop));
      head += .09*hop;
    }
    span = mainWake ? mix(.371,.310,s) : .253;
  } else if (crown) {
    head = uFlowClock*mix(.39,.27,1. - step(.5,lane)) + offset;
    span = mainWake ? mix(.064,.161,1. - step(.5,lane)) : .063;
  } else {
    float clock = uFlowClock*mix(.79,1.03,s) + offset;
    head = fract(clock); cycle = floor(clock);
    span = .106 + .026*s;
    life = 1. - smoothstep(.77,1.,head);
  }

  bool shard = uFlowStyle > 4.5 && mainWake;
  float t = mote || shard ? head : head - (1. - y)*span;
  vec3 p = path(t,s,lane,kind,split,cycle);
  vec3 tangent = path(t+.009,s,lane,kind,split,cycle) - path(t-.009,s,lane,kind,split,cycle);
  vec4 view = modelViewMatrix * vec4(p,1.);
  vec2 dir = normalize((mat3(modelViewMatrix)*tangent).xy + vec2(.00001,0.));
  vec2 side = vec2(-dir.y,dir.x);
  float radius = uFit.x, scale = length(modelMatrix[0].xyz)*radius;
  float drive = .54+.46*sin(TAU*(t*2.) + 2.1*uFlowClock);
  if (water) {
    if (mote) {
      float size = mix(.021,.057,s);
      view.xy += (side*position.x + dir*position.y*(.85+.69*split))*size*scale;
    } else {
      vec2 outward = normalize(p.xz + vec2(.00001,0.));
      float crest = pow(max(0.,sin(3.14159*pow(y,1.85))),.65);
      float width = (mainWake ? mix(.58,.44,s) : .22)*(.10+.90*crest);
      // Multiple vertices across this cross-section give the crest depth. The
      // top lip curls in and down into the body of the wave.
      float x = position.x, lip = max(0., x);
      float curl = (.74+.31*crest)*lip*lip;
      float push = x*.84 - curl;
      float climb = x*.76 - .55*lip*lip*lip;
      vec3 crossSection = vec3(outward.x*push,climb,outward.y*push);
      view = modelViewMatrix * vec4(p + crossSection*width*radius,1.);
    }
    life *= (mainWake ? 1. : .72) * (1. - .16*hakiFront(p));
  } else if (crown) {
    float outer = 1. - step(.5,lane);
    vec2 outward = normalize((p-uHead).xz);
    if (mote) {
      vec3 star = p + vec3(outward.x*.26,.09,outward.y*.26)*radius;
      view = modelViewMatrix*vec4(star,1.);
      view.xy += position.xy*mix(.018,.050,s)*scale;
    } else if (mainWake) {
      view.xy += side*position.x*(.033 + .029*outer)*scale;
    } else {
      float facet = position.x*.5+.5;
      float ray = (.37 + .16*s) * (.73+.27*drive);
      vec3 flare = vec3(outward.x*.66,.73,outward.y*.66)*ray*facet;
      view = modelViewMatrix*vec4(p + flare*radius,1.);
    }
    life *= (.74 + .26*drive) * mix(.66,1.14,outer);
  } else {
    float crush = 1. - .88*smoothstep(.24,.98,head);
    if (shard) {
      float width = .105+.115*s, length = .17+.35*s;
      view.xy += (side*position.x*width + dir*position.y*length) * crush*scale;
    } else {
      view.xy += side*position.x*(.078*crush*scale);
    }
    life *= smoothstep(.02,.17,t) * (lane < .5 ? 1. : .55);
    drive = head;
  }
  if (uFlowLight > .5 && !mainWake && s < .42) life = 0.;
  vLook = vec4(life,s,t,kind);
  vDrive = drive;
  gl_Position = projectionMatrix * view;
}`;

export const HAKI_FLOW_FRAGMENT = /* glsl */ `
uniform vec3 uColor, uCrest;
uniform float uAlpha, uHeat, uKick, uFlowStyle;
varying vec2 vUv;
varying vec4 vLook;
varying float vDrive;
${NOISE}
${HAKI_EMBERS_FRAGMENT}
void main() {
  float a = vLook.x*uAlpha;
  if (a < .002) discard;
  float seed = vLook.y, age = vLook.z, kind = vLook.w;
  float x = vUv.x*2.-1., y = vUv.y;
  if (uFlowStyle < 1.5) {
    gl_FragColor = shadeEmbers(a,seed,age,kind,x,y);
    return;
  }
  bool water = uFlowStyle < 3.5;
  bool crown = uFlowStyle > 3.5 && uFlowStyle < 4.5;
  if (kind > 1.5) {
    float r = water ? length(vec2(x,y*2.-1.)) : abs(x)+abs(y*2.-1.)*.79;
    float shape = 1.-smoothstep(.60,1.,r);
    float gleam = 1.-smoothstep(.11,.53,length(vec2(x+.25,y*2.-1.21)));
    vec3 hue = water ? uColor*.70 + uCrest*gleam*1.9 : mix(uColor,uCrest,.71)*1.91;
    a *= shape;
    gl_FragColor = vec4(hue*a, a*.82);
    return;
  }
  if (water) {
    float foam = vnoise(vec2(fract(age)*125.+seed*8.,x*4.1));
    float edge = .94 + (foam-.5)*.20 * (1. - y);
    float shape = smoothstep(-1.,-.74,x) * (1.-smoothstep(edge-.086,edge,x));
    float lip = (1.-smoothstep(.034,.156,abs(x-edge*.89))) * (.59+.41*smoothstep(.24,.70,foam));
    float reflection = .41+.14*sin(y*15. + age*39.);
    float sheen = (1.-smoothstep(.023,.144,abs(x-reflection))) * (.45+.55*vDrive);
    float pocket = smoothstep(-.55,.66,x) * (1. - smoothstep(.40,.88,x));
    float density = .49+.34*pocket;
    float end = smoothstep(.0,.28,y)*(1.-smoothstep(.86,1.,y));
    a *= shape*end * (kind < .5 ? 1.05 : .62);
    vec3 color = uColor*(.45 + .66*pocket) + uCrest*(lip*1.96 + sheen*.75);
    gl_FragColor = vec4(color*a, a*(density+.19*lip));
  } else if (crown) {
    float tail = smoothstep(.0,.18,y)*(1.-smoothstep(.78,1.,y));
    if (kind < .5) {
      float line = 1.-smoothstep(.29,.82,abs(x));
      float knot = exp(-29.*(y-.65)*(y-.65));
      a *= line*tail;
      gl_FragColor = vec4(mix(uColor*1.45,uCrest*2.6,knot*.75)*a, a*.81);
    } else {
      float height = x*.5+.5;
      // Plane with a clipped diamond silhouette and two unequal facets.
      float axis = mix(.40,.62,height);
      float cut = abs(y-axis) / max(.04,.40*(1. - height));
      float shape = (1.-smoothstep(.86,1.,cut))*smoothstep(.0,.15,height) * (1.-smoothstep(.94,1.,height));
      vec3 hue = mix(uColor*.99,uCrest*2.13,step(axis,y)*(.67+.33*vDrive));
      a *= shape;
      gl_FragColor = vec4(hue*a, a*.90);
    }
  } else {
    // Opaque dark faces edged on ONE side, not luminous smoke. The geometry
    // contracts as it approaches the hip and the last bit extinguishes there.
    float body = .86 * min(clamp(y*4.6,0.,1.), clamp((1.-y)*1.35,0.,1.)) + .007;
    float lean = .67*y - .39;
    float d = (x - lean) / body;
    float mask = 1.-smoothstep(.91,1.,abs(d));
    float rim = smoothstep(.68,.86,d)*mask * (.66 + .34*smoothstep(.21,.58,y));
    float facet = step(0., d) * (1. - rim);
    vec3 ink = mix(vec3(.018,.008,.025),uColor,.035 + .085*facet);
    vec3 glint = mix(uColor,uCrest,.49) * 1.56;
    a *= (1. - .34*vDrive) * (kind < .5 ? 1.82 : .76);
    gl_FragColor = vec4((ink*mask + glint*rim)*a, min(.97,a*mask*1.24));
  }
}`;

export function hakiFlowGeometry(mode: number) {
  const points: number[] = [], uv: number[] = [], packets: number[] = [], faces: number[] = [];
  function stroke(kind: number, seed: number, phase: number, lane: number, rows: number, columns = 1) {
    const start = points.length / 3, stride = columns + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const x = i/columns, t = j/rows;
      points.push(x*2-1,t*2-1,0); uv.push(x,t);
      packets.push(seed,phase,lane,kind);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      const v = start + j*stride + i;
      faces.push(v,v+1,v+stride,v+1,v+stride+1,v+stride);
    }
  }
  const seed = (i: number) => ((i*61+23)%137) / 137;
  if (mode === 1) {
    // Open, overlapping sheets around the ribcage, not a closed cylinder.
    for (const [i, lane] of [.04, 1.63, 2.83, 4.19, 5.45].entries()) {
      stroke(0, seed(i+3), .06+i*.217, lane, 16, 3);
    }
    for (const [i, at] of [.12, .62].entries()) {
      const side = i ? 2.55 : -.66;
      stroke(3, seed(i), at, side, 13, 2);
      stroke(1, seed(i+1), at, side, 19, 3);
      stroke(4, seed(i+9), .18-i*.048, side+.09, 12, 2); // 100% Haki entry, no new effect mesh
      for (let j = 0; j < 8; j++) stroke(2, seed(i*37+j), at, side + (seed(j+4)-.5)*.7, 1);
    }
  } else if (mode === 3) {
    for (const [i, at] of [.082,.59].entries()) {
      stroke(0, seed(i), at, 0, 23, 5);
      stroke(1, seed(i+4), at-.103, 0, 18, 3);
      for (let j = 0; j < 10; j++) stroke(2, seed(i*12+j), at-.025*j-.041, 0, 1);
    }
  } else if (mode === 4) {
    for (let i = 0; i < 5; i++) {
      stroke(0, seed(i), i/5, 0, 9);
      stroke(1, seed(i+17), i/5-.019, 0, 5);
      stroke(2, seed(i+5), i/5-.056, 0, 1);
    }
    for (let i = 0; i < 7; i++) stroke(0, seed(i+6), i/7+.041, 1, 5);
  } else {
    for (let i=0; i<27; i++) stroke(i<21 ? 0 : 1, seed(i), (i*.619+.071)%1, i%5===4 ? 1 : 0, i<21 ? 1 : 7);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('aPacket', new THREE.Float32BufferAttribute(packets, 4));
  geometry.setIndex(faces);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 4);
  return geometry;
}
