import * as THREE from 'three';
import { HAKI_SPACE } from './hakiSpace';

const SPANS = 7, FORK_SPANS = 4;

// A discharge has a piecewise-linear 3D channel. Its forks share a vertex
// with the trunk, and the same channel survives the leader and return pulse.
// Only the next discharge resamples the bends. It's not a rippled ribbon.
export const HAKI_LIGHTNING_VERTEX = /* glsl */ `
attribute vec4 aArc; // lane, fork root node (0 = trunk), branch polarity, segment count
uniform float uFlowClock, uFlowLight;
varying vec2 vUv;
varying vec4 vStrike; // life, normalized clock within strike, delay coordinate, taper
${HAKI_SPACE}
const float N = ${SPANS}.;

vec3 trunk(float i, float lane, float cycle) {
  float alt = mod(lane,2.), backwards = 2.*alt-1.;
  float id = cycle*37.31 + lane*7.97;
  float open = step(.5,i)*(1. - step(N-.5,i));
  float t = (i + open*(hash(id+i*.73)-.5)*.88) / N;
  float height = mix(.12, .96, mix(t,1. - t,alt));
  // Seed both the spacing and the lateral amplitude of the hard bends.
  float envelope = sin(3.14159*t);
  float zigs = (2.*mod(i,2.)-1.)*(.094+.37*hash(id+i*1.24))*open;
  float theta = lane*1.281 + .31 + .48*(hash(id+.32)-.5) + backwards*(t-.5)*mix(.87,1.41,hash(id+2.53));
  vec2 outwards = radial(theta);
  vec2 sideways = vec2(-outwards.y,outwards.x);
  float reach = .69 + .63*envelope + .13*hash(id+8.3) + (hash(id+i*4.75)-.5)*.43*open;
  vec2 p = outwards*reach + sideways*zigs;
  height += (hash(id+i*3.6)-.5)*.096*open + .11*(hash(id+30.)-.5);
  return vec3(p.x,max(.05,height),p.y);
}

vec3 node(float i, float cycle) {
  float lane = aArc.x, root = aArc.y, hand = aArc.z;
  if (root < .5) return trunk(i,lane,cycle);
  // fork(0) is exactly trunk(root), including the same pose fit after this.
  vec3 a = trunk(root,lane,cycle);
  float t = i/aArc.w, alt = mod(lane,2.);
  float id = cycle*51.19 + lane*19.9 + root*8.31;
  float jitter = (2.*mod(i,2.)-1.) * (.07+.13*hash(id+i*7.18)) * sin(3.14159*t);
  vec2 outwards = normalize(a.xz);
  vec2 aside = vec2(-outwards.y,outwards.x);
  a.xz += (outwards*mix(.21,.42,hash(id+1.7)) + aside*hand*mix(.50,.79,hash(id+7.1))) * t + aside*jitter;
  a.y += (1.-2.*alt)*t*mix(.115,.30,hash(id+4.3)) + jitter*.30;
  return a;
}

void main() {
  vUv = uv;
  float lane = aArc.x, root = aArc.y, spans = aArc.w;
  bool fork = root > .5;
  float phase = uFlowClock*(1.34 + .10*mod(lane,3.)) + lane*.443;
  float cycle = floor(phase), beat = fract(phase);
  float i = position.y;
  vec3 p = fitHaki(node(i,cycle));
  vec4 view = modelViewMatrix * vec4(p,1.);
  vec2 d0 = (view - modelViewMatrix*vec4(fitHaki(node(max(0.,i-1.),cycle)),1.)).xy;
  vec2 d1 = (modelViewMatrix*vec4(fitHaki(node(min(spans,i+1.),cycle)),1.) - view).xy;
  if (i < .5) d0 = d1;
  if (i > spans-.5) d1 = d0;
  d0 = normalize(d0 + vec2(.00001,0.)); d1 = normalize(d1 + vec2(.00001,0.));
  vec2 edge = vec2(-d1.y,d1.x);
  vec2 normal = normalize(vec2(-d0.y,d0.x) + edge + .001*edge);
  float mitre = 1. / max(.46, abs(dot(normal,edge)));
  float width = (fork ? .035 : .061) * (1. + .14*uKick);
  float taper = fork ? 1. - .78*pow(uv.y,.81) : .68 + .32*sin(3.14159*uv.y);
  view.xy += normal * position.x * width * taper * mitre * length(modelMatrix[0].xyz) * uFit.x;
  float life = (fork ? .81 : 1.) * (1. - .30 * hakiFront(p));
  if (uFlowLight > .5 && fork && root > 3.) life = 0.;
  float distanceAlong = fork ? root/N + .28*uv.y : uv.y;
  vStrike = vec4(life,beat,distanceAlong,fork ? .76 : 1.);
  gl_Position = projectionMatrix * view;
}`;

export const HAKI_LIGHTNING_FRAGMENT = /* glsl */ `
uniform vec3 uColor, uCrest;
uniform float uAlpha, uKick;
varying vec2 vUv;
varying vec4 vStrike;
void main() {
  float life = vStrike.x, beat = vStrike.y, t = vStrike.z;
  if (life < .001 || beat > .81) discard;
  float leader = smoothstep(.015,.24,beat);
  float reach = 1. + .13*smoothstep(.12,.26,beat);
  float reveal = smoothstep(-.06,.045,leader*reach-t);
  float runner = 1.12 - 1.25*smoothstep(.16,.53,beat);
  float d = abs(t - runner);
  float pulse = (1.-smoothstep(.035,.285,d)) * (1.-smoothstep(.48,.68,beat));
  // Restrike travels along the same channel; a quiet interval precedes rebirth.
  float echoP = clamp((beat-.41)/.27,0.,1.);
  float echo = (1.-smoothstep(.01,.18,abs(echoP-t))) * smoothstep(.44,.50,beat) * (1.-smoothstep(.62,.76,beat));
  float leaderHead = (1.-smoothstep(.022,.13,abs(t-leader))) * (1.-smoothstep(.17,.28,beat));
  float conduct = (.53*smoothstep(.026,.14,beat) + .67*pulse + .28*echo + .22*leaderHead) * (1.-smoothstep(.55,.81,beat));
  float x = abs(vUv.x*2.-1.);
  float core = 1.-smoothstep(.20,.45,x);
  float corona = 1.-smoothstep(.40,1.,x);
  float root = smoothstep(.0,.02,vUv.y) * (1.-smoothstep(.94,1.,vUv.y));
  if (vStrike.w < .9) root = 1.-smoothstep(.93,1.,vUv.y);
  float a = uAlpha * (1.15 + .15*uKick) * life * root * reveal * conduct;
  vec3 hot = mix(uCrest,vec3(1.),.78) * (1.44 + .58*pulse);
  gl_FragColor = vec4((uColor * (.29+.38*pulse)*corona + hot*core)*a, min(.98,a*(.67*core+.24*corona)));
}`;

export function hakiLightningGeometry() {
  const points: number[] = [], uv: number[] = [], arcs: number[] = [], faces: number[] = [];
  function channel(lane: number, root: number, hand: number, spans: number) {
    const start = points.length / 3;
    for (let j=0; j<=spans; j++) for (let side=0; side<2; side++) {
      points.push(side*2-1,j,0); uv.push(side,j/spans);
      arcs.push(lane,root,hand,spans);
    }
    for (let j=0; j<spans; j++) {
      const v=start+j*2;
      faces.push(v,v+1,v+2,v+1,v+3,v+2);
    }
  }
  for (let lane=0; lane<5; lane++) {
    channel(lane,0,0,SPANS);
    channel(lane,2,lane%2 ? -1 : 1,FORK_SPANS);
    channel(lane,4,lane%2 ? 1 : -1,FORK_SPANS);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geometry.setAttribute('aArc', new THREE.Float32BufferAttribute(arcs,4));
  geometry.setIndex(faces);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,1.5,0),3.9);
  return geometry;
}
