import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../vfx';

/**
 * KYŪTŌRYŪ · ASURA — the nine Underworld Greatswords.
 *
 * Not boxes: a faceted ōdachi silhouette (kissaki tip, demon-tooth spine, double-bevel edge) is extruded from a
 * 2D outline, flat-shaded for the 3D pixel-art look, with a lobed tsuba, a lozenge-wrapped tsuka and a
 * kashira. One shader paints it: Armament-Haki ink, blood-red bevel light, etched runes and emerald vein-fire.
 * A second, slightly inflated shell burns black-red Haki flame off the blade.
 *
 * Local frame: +Z is the point, +X the edge, Y the thickness. Pivot sits near the balance point.
 */
export const COL = { ink: 0x07040c, blood: 0xd0182a, bloodHot: 0xff4152, emerald: 0x14d98a, violet: 0x5a22a0, violetHi: 0x9a58ff };

export const BLADE_LEN = 7.2, GRIP_LEN = 1.7, PIVOT = 3.0;
/** distance from the pivot to the point / to the pommel */
export const TIP = BLADE_LEN - PIVOT + 0.1, BACK = PIVOT + GRIP_LEN + 0.2;

function bladeOutline() {
  const L = BLADE_LEN, s = new THREE.Shape();
  s.moveTo(-0.36, 0);
  s.lineTo(0.44, 0);
  s.lineTo(0.5, L * 0.12);
  s.lineTo(0.47, L * 0.78);
  s.lineTo(0.06, L + 0.1);            // kissaki
  s.lineTo(-0.3, L * 0.9);
  for (let k = 0; k < 5; k++) {      // demon teeth along the spine
    const y = L * (0.86 - k * 0.13);
    s.lineTo(-0.34, y);
    s.lineTo(-0.66 + k * 0.035, y - L * 0.045);
    s.lineTo(-0.38, y - L * 0.095);
  }
  s.lineTo(-0.36, 0.2);
  s.closePath();
  return s;
}

function guardOutline() {
  const s = new THREE.Shape(), n = 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    // eight sharp lotus lobes, pinched between them
    const r = 0.66 + 0.3 * Math.pow(Math.abs(Math.cos(a * 4)), 2.2) + 0.08 * Math.cos(a * 8);
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.62;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

function tag(g: THREE.BufferGeometry, part: number) {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  out.computeVertexNormals(); // flat facets
  out.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(out.attributes.position.count).fill(part), 1));
  return out;
}

const extrudeBlade = () => new THREE.ExtrudeGeometry(bladeOutline(), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 1, curveSegments: 1, steps: 1 });

let template: { body: THREE.BufferGeometry; flame: THREE.BufferGeometry } | undefined;
/** Keep the immutable CPU template; each execution owns/disposes its GPU clone.
 * Avoids repeating ExtrudeGeometry triangulation/bevels at the first R frame. */
export function buildAsuraGeometry() {
  template ??= createAsuraGeometry();
  return { body: template.body.clone(), flame: template.flame.clone() };
}
function createAsuraGeometry() {
  // blade: outline in XY (Y = length), extruded in Z (thickness) then laid along +Z
  const blade = extrudeBlade();
  blade.translate(0, 0, -0.05); blade.rotateX(Math.PI / 2); blade.translate(0, 0, -PIVOT);
  const guard = new THREE.ExtrudeGeometry(guardOutline(), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 1, curveSegments: 1 });
  guard.translate(0, 0, -0.06); guard.rotateX(Math.PI / 2); guard.translate(0, 0, -PIVOT - 0.02);
  const grip = new THREE.CylinderGeometry(0.15, 0.17, GRIP_LEN, 8, 4, false);
  grip.rotateX(Math.PI / 2); grip.translate(0, 0, -PIVOT - GRIP_LEN / 2 - 0.08);
  const pommel = new THREE.OctahedronGeometry(0.3, 0); pommel.scale(1, 0.8, 1.3); pommel.translate(0, 0, -PIVOT - GRIP_LEN - 0.22);
  const gem = new THREE.OctahedronGeometry(0.15, 0); gem.translate(0, 0, -PIVOT + 0.2);
  const body = mergeGeometries([tag(blade, 0), tag(guard, 1), tag(grip, 2), tag(pommel, 1), tag(gem, 3)], false)!;
  for (const g of [blade, guard, grip, pommel, gem]) g.dispose();
  // The flame shell shares the blade silhouette only
  const fl = extrudeBlade(); fl.translate(0, 0, -0.05); fl.rotateX(Math.PI / 2); fl.translate(0, 0, -PIVOT);
  return { body, flame: tag(fl, 0) };
}

const BODY_VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW; attribute float aPart; varying float vPart; varying vec3 vNo;
void main(){ vP = position; vNo = normal; vPart = aPart; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;

const BODY_FS = /* glsl */`
uniform float uT, uHeat, uDissolve, uSeed; varying vec3 vNo; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vPart;
void main(){
  vec3 q = floor(vP*7.0)/7.0;                       // pixel-art quantisation in object space
  float nz = fbm(q.xz*1.7 + q.y*3.0 + uSeed);
  if (nz < uDissolve - 0.0001 && uDissolve > 0.001) discard;
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  float ndl = dot(n, normalize(vec3(-0.35,0.8,0.5)))*0.5+0.5;
  float lit = band(ndl, 4.0);
  float fres = pow(1.0-abs(dot(n,vV)), 2.4);
  vec3 ink = vec3(0.020,0.014,0.035) + vec3(0.075,0.035,0.11)*lit;
  float bev = 1.0 - smoothstep(0.55, 0.93, abs(normalize(vNo).y)); // bevel facets (object space: flat faces face ±Y)
  float tipK = smoothstep(Z0, Z1, vP.z);
  vec3 col = ink;
  float glow = 0.0;
  if (vPart < 0.5) {
    vec2 cell = floor(vec2(vP.x*9.0, vP.z*5.5));
    float rune = step(0.62, h21(cell+uSeed)) * step(abs(vP.x+0.03), 0.3) * step(0.18, fract(vP.z*5.5)) * step(fract(vP.z*5.5), 0.82);
    float vein = smoothstep(0.07, 0.0, abs(vP.x-0.05+0.05*sin(vP.z*1.3+uT))) * (0.5+0.5*sin(vP.z*2.2-uT*5.0+uSeed));
    float edge = smoothstep(0.30, 0.46, vP.x) + bev*0.9;
    glow = edge*(0.55+0.85*uHeat) + rune*(0.45+0.6*uHeat)*(0.6+0.4*sin(uT*6.0+vP.z*3.0));
    col += vec3(0.85,0.05,0.09)*glow*(0.8+0.4*tipK);
    col += vec3(0.05,0.85,0.5)*vein*(0.35+0.5*uHeat);
    col = mix(col, vec3(1.9,0.95,0.9), smoothstep(0.78,1.0,tipK)*bev*uHeat*0.8);
  } else if (vPart < 1.5) {
    col = mix(vec3(0.03,0.015,0.05), vec3(0.28,0.10,0.5), lit*0.8) + vec3(0.5,0.03,0.09)*bev*0.8;
  } else if (vPart < 2.5) {
    float lz = fract(vP.z*3.2), lx = fract(atan(vP.y, vP.x)*1.27);
    float dia = step(abs(lz-0.5)+abs(lx-0.5), 0.5);
    col = mix(vec3(0.02,0.01,0.02), vec3(0.42,0.04,0.09), dia*(0.6+0.4*lit));
  } else {
    col = vec3(0.05,1.1,0.62)*(0.8+0.5*sin(uT*5.0));
  }
  col += vec3(0.4,0.03,0.09)*fres*(0.3+0.7*uHeat);
  float burn = 1.0 - smoothstep(uDissolve, uDissolve+0.07, nz);
  col += vec3(2.0,0.35,0.25)*burn*step(0.001,uDissolve);
  gl_FragColor = vec4(col, 1.0);
}`.replace('Z0', (-PIVOT + BLADE_LEN * 0.55).toFixed(2)).replace('Z1', (-PIVOT + BLADE_LEN).toFixed(2));

const FLAME_VS = /* glsl */`
uniform float uT, uInflate; varying vec3 vP;
void main(){ vP = position; float k = fbm(position.xz*1.3 + vec2(0.0, -uT*2.6));
  vec3 p = position + normal*(uInflate*(0.35+k)); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`;
const FLAME_FS = /* glsl */`
uniform float uT, uA, uHeat; varying vec3 vP;
void main(){
  vec2 q = vec2(vP.x*2.2, (vP.z + ${PIVOT.toFixed(1)})*0.55 - uT*2.2);
  float f = fbm(q*1.6) * (0.55+0.5*uHeat) + 0.18*sin(vP.z*1.1+uT*3.0);
  float tongue = smoothstep(0.30, 0.52, f);
  if (tongue < 0.02) discard;
  float b = floor(f*5.0)/4.0;
  vec3 dark = vec3(0.03,0.0,0.04), red = vec3(1.0,0.04,0.09);
  vec3 col = mix(dark, red, step(0.74, b));
  gl_FragColor = vec4(col, uA*(0.6+0.35*step(0.74,b))*tongue);
}`;

export function bladeMaterial(seed: number, T: THREE.IUniform) {
  return new THREE.ShaderMaterial({ vertexShader: BODY_VS, fragmentShader: NOISE + BODY_FS, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T, uHeat: { value: 0 }, uDissolve: { value: 1 }, uSeed: { value: seed } } });
}
export function flameMaterial(T: THREE.IUniform) {
  return new THREE.ShaderMaterial({ vertexShader: NOISE + FLAME_VS, fragmentShader: NOISE + FLAME_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: T, uA: { value: 0 }, uHeat: { value: 0 }, uInflate: { value: 0.22 } } });
}

export class AsuraSword {
  readonly group = new THREE.Group();
  readonly body: THREE.Mesh; readonly flame: THREE.Mesh;
  readonly bodyMat: THREE.ShaderMaterial; readonly flameMat: THREE.ShaderMaterial;
  constructor(geo: { body: THREE.BufferGeometry; flame: THREE.BufferGeometry }, seed: number, T: THREE.IUniform) {
    this.bodyMat = bladeMaterial(seed, T); this.flameMat = flameMaterial(T);
    this.body = new THREE.Mesh(geo.body, this.bodyMat);
    this.flame = new THREE.Mesh(geo.flame, this.flameMat); this.flame.renderOrder = 3;
    this.body.frustumCulled = this.flame.frustumCulled = false;
    this.group.add(this.body, this.flame);
    this.group.visible = false;
  }
  /** dissolve 1 → 0 materialises; heat lights the bevel and rune work; flame is the Haki shell. */
  look(dissolve: number, heat: number, flame: number) {
    this.group.visible = dissolve < 0.995;
    this.bodyMat.uniforms.uDissolve.value = dissolve; this.bodyMat.uniforms.uHeat.value = heat;
    this.flameMat.uniforms.uA.value = flame; this.flameMat.uniforms.uHeat.value = heat;
    this.flame.visible = flame > 0.02;
  }
}
