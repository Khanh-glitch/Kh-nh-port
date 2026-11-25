import * as THREE from 'three';
import { buildXichTho, type HorseModel } from '../../lubaoModel';
import { GLSL_NOISE, C, JADE, BLOOD } from './shaders';

const VS = /* glsl */`varying vec3 vWN; varying vec3 vW; varying vec3 vV;
void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`;
const FS = GLSL_NOISE + /* glsl */`uniform float uT, uFade, uDissolve, uAccent; uniform vec3 uA, uB, uC;
varying vec3 vWN; varying vec3 vW; varying vec3 vV;
void main(){ vec3 N = normalize(vWN), V = normalize(vV);
  float fr = pow(1.0 - abs(dot(N,V)), 2.0), lamb = 0.45 + 0.55*dot(N, normalize(vec3(0.3,0.8,0.5)));
  vec3 col = mix(uA, uB, clamp(lamb,0.0,1.0));
  if (uAccent > 0.5) col = uC*1.7 + uB*0.3;
  col *= 0.86 + 0.14*sin(vW.y*38.0 - uT*10.0);
  col += uC*fr*1.5;
  float n = fbm(vW.xz*2.4 + vec2(0.0, -uT*3.0) + vW.y*2.0);
  col += uB*smoothstep(0.55, 0.9, n)*1.1;
  float dis = fbm(vW.xy*2.0 + vW.z*1.3);
  if (dis < uDissolve) discard;
  float edge = smoothstep(uDissolve + 0.08, uDissolve, dis);
  col += uC*edge*3.0;
  gl_FragColor = vec4(col, uFade); }`;

/** Xích Thố as a spectral war-horse: the real voxel model re-skinned by a jade-gold or black-fire shader and given a gallop cycle. */
export class SpectralHorse {
  readonly model: HorseModel; readonly group: THREE.Group;
  readonly uT: THREE.IUniform = { value: 0 };
  fade = 1; dissolve = 1; phase = Math.random() * 6; rear = 0; air = 0;
  private mats: THREE.ShaderMaterial[] = [];
  constructor(readonly kind: 'jade' | 'crimson', readonly scale = 1.45) {
    this.model = buildXichTho(); this.group = this.model.group; this.group.visible = false;
    const jade = kind === 'jade';
    const mk = (accent: boolean) => new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: false,
      uniforms: { uT: this.uT, uFade: { value: 1 }, uDissolve: { value: 1 }, uAccent: { value: accent ? 1 : 0 },
        uA: { value: C(jade ? JADE.deep : BLOOD.deep, 1.0) }, uB: { value: C(jade ? JADE.mid : BLOOD.mid, jade ? 1.0 : 1.3) }, uC: { value: C(jade ? JADE.gold : BLOOD.ember, 1.0) } },
    });
    const body = mk(false), accent = mk(true); this.mats.push(body, accent);
    const hsl = { h: 0, s: 0, l: 0 };
    this.group.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const orig = m.material as THREE.MeshToonMaterial; orig.color.getHSL(hsl);
      m.material = hsl.l > 0.52 ? accent : body; m.castShadow = false; m.receiveShadow = false;
    });
  }
  setState(fade: number, dissolve: number) { this.fade = fade; this.dissolve = dissolve; for (const m of this.mats) { m.uniforms.uFade.value = fade; m.uniforms.uDissolve.value = dissolve; } }
  /** gallop animation; speed ∈ [0,1.6] */
  animate(dt: number, time: number, speed: number) {
    const M = this.model, k = Math.min(1, speed), ph = this.phase += dt * (3 + speed * 10);
    this.uT.value = time;
    for (const L of M.legs) {
      const off = (L.front ? 0 : Math.PI * 0.85) + (L.side > 0 ? 0.55 : 0);
      const sw = Math.sin(ph + off), cs = Math.cos(ph + off);
      let hipX = sw * (0.25 + k * 0.75), kneeX = Math.max(0, L.front ? -cs : cs) * (0.4 + k * 1.1) + 0.12;
      if (L.front) { hipX = hipX * (1 - this.rear) - 1.2 * this.rear; kneeX = kneeX * (1 - this.rear) + 1.5 * this.rear; }
      L.hip.rotation.x = hipX; L.knee.rotation.x = kneeX;
    }
    M.body.rotation.x = -0.62 * this.rear + Math.sin(ph * 2) * 0.03 * k; M.body.position.y = 0.52 * this.rear + Math.abs(Math.sin(ph)) * 0.1 * k;
    M.neck.rotation.x = -0.65 - 0.25 * this.rear + Math.sin(ph * 2 + 1) * 0.06 * k; M.head.rotation.x = 1.0 - 0.3 * this.rear;
    M.tail.rotation.x = 0.35 + k * 0.9 + Math.sin(time * 5) * 0.12;
    M.manes.forEach((mn, i) => { mn.rotation.x = 0.15 + k * 0.55 + Math.sin(time * 9 + i) * 0.16; });
  }
  place(x: number, y: number, z: number, yaw: number) { this.group.position.set(x, y, z); this.group.rotation.y = yaw; this.group.scale.setScalar(this.scale); this.group.visible = this.fade > 0.01 && this.dissolve < 0.995; }
  dispose() {
    this.group.removeFromParent();
    for (const m of this.mats) m.dispose();
  }
}
