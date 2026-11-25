import * as THREE from 'three';
import { fxRandom } from './fxRandom';

const VS = /* glsl */ `
attribute vec3 aPrev, aNext;
attribute vec4 aArc; // width, light, heat, point along channel
varying vec2 vStrip;
varying vec3 vArc;
varying float vHeight;
vec2 unit(vec2 p) { return p * inversesqrt(max(dot(p,p),.00000001)); }
void main() {
  vec4 p=modelViewMatrix*vec4(position,1.);
  vec2 l=(p-modelViewMatrix*vec4(aPrev,1.)).xy;
  vec2 r=(modelViewMatrix*vec4(aNext,1.)-p).xy;
  if(dot(l,l)<.00000001) l=r;
  if(dot(r,r)<.00000001) r=l;
  l=unit(l); r=unit(r);
  vec2 edge=vec2(-r.y,r.x), normal=unit(vec2(-l.y,l.x)+edge+.004*edge);
  float miter=1./max(.54,abs(dot(normal,edge)));
  // A tiny view-space floor keeps the corona continuous in a wide shot. The core stays thin.
  float width=max(aArc.x,clamp(-p.z*.0032,.008,.126));
  p.xy+=normal*(uv.x*2.-1.)*width*miter;
  vHeight=(modelMatrix*vec4(position,1.)).y;
  vStrip=uv;
  vArc=aArc.yzw;
  gl_Position=projectionMatrix*p;
}`;
const FS = /* glsl */ `
uniform vec3 uCorona, uCore;
uniform float uFloor;
varying vec2 vStrip;
varying vec3 vArc;
varying float vHeight;
void main(){
  if(vArc.x < .004 || vHeight < uFloor) discard;
  float x=abs(vStrip.x*2.-1.);
  float aa=min(.19,max(.016,fwidth(x)*.46));
  float core=1.-smoothstep(.16-aa,.19+aa,x);
  float inner=1.-smoothstep(.22,.57,x);
  float corona=(1.-smoothstep(.33,1.,x))*.26;
  float tip=(1.-smoothstep(.90,1.001,vStrip.y));
  float amp=vArc.x*tip;
  vec3 color=uCorona*(corona+inner*.47) + mix(uCorona,uCore,vArc.y)*(core*(.60+1.12*vArc.y));
  gl_FragColor=vec4(color*amp,1.);
}`;

/** Reuses one indexed ribbon buffer for the entire conducting tree. All buffers are bounded
 * and strips meet in world space, so a bend/fork doesn't separate when the camera moves. */
export class DischargeBatch {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pos: Float32Array;
  private readonly back: Float32Array;
  private readonly next: Float32Array;
  private readonly arc: Float32Array;
  private readonly uv: Float32Array;
  private readonly index: Uint16Array;
  private vertex = 0;
  private faces = 0;
  private readonly nodes = Array.from({ length: 33 }, () => new THREE.Vector3());
  private readonly fork = Array.from({ length: 9 }, () => new THREE.Vector3());
  private readonly direction = new THREE.Vector3();
  private readonly horizontal = new THREE.Vector3();
  private readonly vertical = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();

  constructor(corona: number, core: number, private capacity = 2200, floor = -10000) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(capacity * 3);
    this.back = new Float32Array(capacity * 3);
    this.next = new Float32Array(capacity * 3);
    this.arc = new Float32Array(capacity * 4);
    this.uv = new Float32Array(capacity * 2);
    this.index = new Uint16Array(capacity * 3);
    const attribute = (name: string, array: Float32Array, n: number) =>
      g.setAttribute(name, new THREE.BufferAttribute(array, n).setUsage(THREE.DynamicDrawUsage));
    attribute('position', this.pos, 3); attribute('aPrev', this.back, 3); attribute('aNext', this.next, 3);
    attribute('aArc', this.arc, 4); attribute('uv', this.uv, 2);
    g.setIndex(new THREE.BufferAttribute(this.index, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS,
      uniforms: { uCorona: { value: new THREE.Color(corona) }, uCore: { value: new THREE.Color(core) }, uFloor: { value: floor } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      side: THREE.DoubleSide, forceSinglePass: true,
    }));
    this.mesh.name = 'kirin-connected-discharges';
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 16;
  }

  begin() { this.vertex = this.faces = 0; }
  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.faces);
    this.mesh.visible = this.faces > 0;
    if (!this.faces) return;
    for (const attr of [g.index!, ...Object.values(g.attributes) as THREE.BufferAttribute[]]) {
      attr.clearUpdateRanges(); attr.addUpdateRange(0, attr === g.index ? this.faces : this.vertex * attr.itemSize); attr.needsUpdate = true;
    }
  }

  /** `light` can put a moving charge envelope on the very same geometry. */
  strip(p: readonly THREE.Vector3[], count: number, width: number, amp: number, heat: number, taper = .64, light?: (u: number) => number) {
    if (count < 2 || amp < .007 || this.vertex + count * 2 > this.capacity) return;
    const first = this.vertex;
    for (let i = 0; i < count; ++i) {
      const u = i / (count - 1), w = width * (1 - taper * u), a = amp * (light?.(u) ?? 1);
      for (let j = 0; j < 2; j++) {
        const n = this.vertex++;
        p[i].toArray(this.pos, n * 3); p[Math.max(0, i - 1)].toArray(this.back, n * 3); p[Math.min(i + 1, count - 1)].toArray(this.next, n * 3);
        this.uv[n * 2] = j; this.uv[n * 2 + 1] = u;
        this.arc[n * 4] = w; this.arc[n * 4 + 1] = a; this.arc[n * 4 + 2] = heat; this.arc[n * 4 + 3] = u;
      }
      if (!i) continue;
      const k = first + 2 * (i - 1), n = this.faces;
      this.index[n] = k; this.index[n + 1] = k + 1; this.index[n + 2] = k + 2;
      this.index[n + 3] = k + 1; this.index[n + 4] = k + 3; this.index[n + 5] = k + 2;
      this.faces += 6;
    }
  }

  /** Seeded midpoint subdivision. Child zero is exactly a vertex on the parent trunk. */
  channel(a: THREE.Vector3, b: THREE.Vector3, { depth = 3, rough = .2, seed = 1, width = .073, amp = 1, heat = .83, branches = 0, light }: {
    depth?: 2 | 3 | 4 | 5; rough?: number; seed?: number; width?: number; amp?: number; heat?: number; branches?: number; light?: (u: number) => number;
  } = {}) {
    if (amp < .007 || a.distanceToSquared(b) < 1e-6) return;
    const n = 1 << depth, R = fxRandom(seed);
    this.fill(this.nodes, n, a, b, rough, R);
    this.strip(this.nodes, n + 1, width, amp, heat, .49, light);
    for (let j = 0; j < branches; j++) {
      const u = (j + .95) / (branches + 1.05), k = Math.max(1, Math.min(n - 1, Math.round(u * n)));
      const root = this.nodes[k], dir = this.direction.copy(this.nodes[k + 1]).sub(this.nodes[k - 1]).normalize();
      this.orient(dir);
      const reach = a.distanceTo(b) * (.16 + .18 * R()) * (1 - u * .56);
      const turn = (R() < .5 ? -1 : 1) * (.55 + R() * .69);
      this.tip.copy(root).addScaledVector(dir, reach * .63).addScaledVector(this.horizontal, reach * turn).addScaledVector(this.vertical, reach * (R() - .5));
      this.fill(this.fork, 8, root, this.tip, rough * 1.28, R);
      const start = k / n;
      this.strip(this.fork, 9, width * .58, amp * (.4 + .25 * R()), heat * .65, .9, light ? p => light(start + (1 - start) * p * .3) : undefined);
    }
  }

  private orient(dir: THREE.Vector3) {
    this.horizontal.set(Math.abs(dir.y) > .87 ? 1 : 0, Math.abs(dir.y) > .87 ? 0 : 1, 0).cross(dir).normalize();
    this.vertical.crossVectors(dir, this.horizontal);
  }
  private fill(p: THREE.Vector3[], n: number, a: THREE.Vector3, b: THREE.Vector3, rough: number, R: () => number) {
    p[0].copy(a); p[n].copy(b);
    const length = this.direction.copy(b).sub(a).length();
    this.direction.divideScalar(length);
    this.orient(this.direction);
    for (let span = n; span >= 2; span >>= 1) for (let i = 0; i < n; i += span) {
      const h = span >> 1, scale = rough * length * Math.pow(span / n, .72), r = R() - .5;
      p[i + h].lerpVectors(p[i], p[i + span], .5 + .26 * r)
        .addScaledVector(this.horizontal, scale * (R() * 2 - 1)).addScaledVector(this.vertical, scale * (R() - .5));
    }
  }
}
