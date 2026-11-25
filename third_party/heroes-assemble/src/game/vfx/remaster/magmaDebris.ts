import * as THREE from 'three';
import { fxRandom } from '../fxRandom';

// High's BodyField idea, narrowed to one material and one authored event.
// Two instanced passes: heavy lit crust, and heat confined to the cracks.
const CAPACITY = 96;
const CRUST = [0x44261d, 0x2a1917, 0x583020, 0x34201a];
const VS = /* glsl */ `
attribute float aHeat;
varying float vHeat;
varying vec3 vFace;
void main() {
  vHeat = aHeat; vFace = position;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
}`;
const FS = /* glsl */ `
varying float vHeat;
varying vec3 vFace;
void main() {
  if (vHeat < .015) discard;
  vec3 p = vFace;
  float fault = abs(p.y+.47*p.x-.34*p.z+.08*sin(11.*p.z+4.*p.x));
  float crack = 1.-smoothstep(.028,.11,fault);
  // Dark rock stays readable, with an ember seam cooling from gold to red.
  vec3 ember = mix(vec3(1.28,.12,.017),vec3(2.3,.79,.093),vHeat);
  gl_FragColor = vec4(ember*crack*vHeat, 1.);
}`;

interface Chip {
  p: THREE.Vector3; v: THREE.Vector3; spin: THREE.Vector3; angle: THREE.Euler;
  size: number; floor: number; age: number; life: number; settled: boolean; col: number; shape: number;
}

export class MagmaDebris {
  readonly crust: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  readonly glow: THREE.InstancedMesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private readonly heat = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1).setUsage(THREE.DynamicDrawUsage);
  private readonly chips: Chip[] = [];
  private readonly rng = fxRandom(0x51a67dbb);
  private readonly matrix = new THREE.Matrix4();
  private readonly rotation = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();
  private readonly color = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.crust = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), CAPACITY);
    this.crust.setColorAt(0, this.color.set(0xffffff));
    const shell = new THREE.BoxGeometry();
    shell.setAttribute('aHeat', this.heat);
    this.glow = new THREE.InstancedMesh(shell, new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }), CAPACITY);
    this.crust.name = 'magma-orb-crust'; this.glow.name = 'magma-orb-heat';
    this.glow.renderOrder = 5;
    for (const mesh of [this.crust, this.glow]) {
      mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    this.crust.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  }

  spawn(at: THREE.Vector3, dir: THREE.Vector3, size: number, count: number) {
    const r = this.rng, len = Math.hypot(dir.x, dir.z);
    const dx = len > .001 ? dir.x / len : 0, dz = len > .001 ? dir.z / len : 0;
    if (this.chips.length + count > CAPACITY) this.chips.splice(0, this.chips.length + count - CAPACITY);
    for (let i = 0; i < count; i++) {
      const theta = (i + r() * .8) / count * Math.PI * 2, x = Math.cos(theta), z = Math.sin(theta);
      const s = (.17 + r() * .21) * size, speed = 1.8 + r() * 3.5;
      this.chips.push({
        p: new THREE.Vector3(at.x + x * .29, at.y + .18 + r() * .29, at.z + z * .29),
        v: new THREE.Vector3(x * speed + dx * 1.08, 2.6 + r() * 3.5, z * speed + dz * 1.08),
        angle: new THREE.Euler(r() * 6, r() * 6, r() * 6),
        spin: new THREE.Vector3((r() - .5) * 16, (r() - .5) * 12, (r() - .5) * 16),
        size: s, floor: at.y, age: 0, life: 1.26 + r() * .64, settled: false, col: CRUST[i % CRUST.length], shape: .73 + r() * .50,
      });
    }
  }

  private integrate(c: Chip, dt: number) {
    if (c.settled) {
      const half = Math.PI / 2, ease = 1 - Math.exp(-dt * 14);
      c.angle.x += (Math.round(c.angle.x / half) * half - c.angle.x) * ease;
      c.angle.z += (Math.round(c.angle.z / half) * half - c.angle.z) * ease;
      return;
    }
    c.v.y -= 24 * dt; c.p.addScaledVector(c.v, dt);
    c.angle.x += c.spin.x * dt; c.angle.y += c.spin.y * dt; c.angle.z += c.spin.z * dt;
    const floor = c.floor + c.size * .34;
    if (c.p.y >= floor) return;
    c.p.y = floor;
    if (c.v.y < -1.55) {
      c.v.y *= -.32; c.v.x *= .65; c.v.z *= .65; c.spin.multiplyScalar(.48);
    } else {
      c.v.y = 0; c.v.x *= Math.exp(-dt * 15); c.v.z *= Math.exp(-dt * 15); c.spin.multiplyScalar(.82);
      if (Math.hypot(c.v.x, c.v.z) < .44) c.settled = true;
    }
  }

  update(dt: number) {
    let solid = 0, hot = 0;
    const steps = Math.max(1, Math.ceil(dt * 60)), delta = dt / steps;
    for (const c of this.chips) {
      c.age += dt;
      if (c.age >= c.life) continue;
      if (dt > 0) for (let j = 0; j < steps; j++) this.integrate(c, delta);
      this.chips[solid] = c;
      const s = c.size * Math.min(1, (c.life - c.age) / .30);
      this.rotation.setFromEuler(c.angle);
      this.scale.set(s * c.shape, s * .70, s * .95);
      this.matrix.compose(c.p, this.rotation, this.scale);
      this.crust.setMatrixAt(solid, this.matrix); this.crust.setColorAt(solid++, this.color.setHex(c.col));
      const I = Math.max(0, 1 - c.age / (c.life * .70)) ** 1.45;
      if (I < .015) continue;
      this.matrix.compose(c.p, this.rotation, this.scale.multiplyScalar(1.035));
      this.glow.setMatrixAt(hot, this.matrix); this.heat.setX(hot++, I);
    }
    this.chips.length = solid;
    this.crust.count = solid; this.crust.visible = solid > 0;
    this.glow.count = hot; this.glow.visible = hot > 0;
    const upload = (attr: THREE.InstancedBufferAttribute, count: number) => {
      if (!count) return;
      attr.clearUpdateRanges(); attr.addUpdateRange(0, count * attr.itemSize); attr.needsUpdate = true;
    };
    upload(this.crust.instanceMatrix, solid); upload(this.crust.instanceColor!, solid);
    upload(this.glow.instanceMatrix, hot); upload(this.heat, hot);
  }

  clear() {
    this.chips.length = 0;
    for (const mesh of [this.crust, this.glow]) { mesh.count = 0; mesh.visible = false; }
  }
  dispose() {
    this.clear();
    for (const mesh of [this.crust, this.glow]) {
      mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose();
    }
  }
}
