import * as THREE from 'three';
import type { Rig } from '../rig';
import { NOISE } from './primitives';
import { HAKI_FLOW_VERTEX, HAKI_FLOW_FRAGMENT, hakiFlowGeometry } from './hakiFlow';
import { HAKI_LIGHTNING_VERTEX, HAKI_LIGHTNING_FRAGMENT, hakiLightningGeometry } from './hakiLightning';
import { hakiFlowIndex, MATCH_HAKI_STYLE, type HakiStyle } from './hakiStyles';

// An open mantle, not a shell: detached tongues at different heights, a few
// short live sparks, and irregular spill at the feet. All share one draw.
// Shader motion is in fighter space; nothing accumulates in the scene or FX pool.
const VERTEX = /* glsl */ `
attribute vec4 aLobe;    // azimuth, start height, length, half width
attribute vec3 aStream;  // phase, reach, primitive kind
uniform vec2 uFit, uDrift;
uniform vec3 uTorso;
uniform float uTime, uHeat, uLift, uKick;
varying vec2 vUv;
varying vec4 vInfo; // phase, kind, facing fade, arc life
void main() {
  vUv = uv;
  float kind = aStream.z, seed = aStream.x;
  vInfo = vec4(seed, kind, 1., 1.);
  float R = uFit.x, H = uFit.y;
  vec3 p;
  if (kind > 1.5) {
    // Detached chips rise with the flow. Face the camera, but their paths are 3D.
    float k = fract(uTime * (.88 + seed * .13) + seed * .731);
    float a = aLobe.x + k * mix(1.65, .45, uHeat);
    float reach = R * (aStream.y + .28 * k);
    p = vec3(cos(a) * reach, H * (.045 + k * (.47 + .37 * uLift)), sin(a) * reach);
    p.xz += (uDrift * .44 + uTorso.xz * .54) * k;
    vec4 vp = modelViewMatrix * vec4(p, 1.);
    float size = R * (.024 + .026 * fract(seed * 3.77)) * (1. + .33 * uKick);
    float worldScale = length(modelMatrix[0].xyz);
    vec2 q = position.xy;
    vp.xy += vec2(q.x + q.y * .19, q.y * mix(2.7, 1.7, uHeat)) * size * worldScale;
    vInfo.w = smoothstep(.04, .21, k) * (1. - smoothstep(.48, .91, k));
    gl_Position = projectionMatrix * vp;
    return;
  }
  if (kind > .5) {
    p = vec3(position.x * R * 1.55, .028, position.y * R * 1.4);
  } else {
    float k = uv.y;
    float tm = uTime * mix(4.0, 3.15, uHeat) + seed * 7.;
    float signTurn = mix(-.65, 1., step(.29, fract(seed * 2.71)));
    float a = aLobe.x + signTurn * k * mix(1.55, .56, uHeat)
      + k * sin(tm - k * 7.) * mix(.19, .31, uHeat);
    vec2 n = vec2(cos(a), sin(a));
    vec2 tangent = vec2(-n.y, n.x);
    float breath = sin(tm * .82 - k * 4.8) * .10 + sin(tm * 1.64 - k * 9.) * .06;
    float flare = mix(.23, .38, uHeat) * sin(k * 2.6);
    float reach = aStream.y * (1. + flare + breath) - .13 * k * k;
    float width = aLobe.w * mix(.59, 1.16, uHeat)
      * (.66 + .46 * sin(3.14 * k)) * (1. - .94 * pow(k, 1.55));
    float sided = position.x * width;
    // Tilt each blade a little out of the tangent plane so the mantle does not
    // collapse into edge-on lines as the camera circles it.
    vec2 plane = tangent * .84 + n * (fract(seed * 2.13) - .50) * mix(1., 1.5, uHeat);
    p.xz = (n * reach + plane * sided) * R;
    float arc = aLobe.y + k * aLobe.z * mix(.58, 1.08, uLift) * (1. + breath * 1.2 + .10 * uKick);
    p.y = H * arc + (uTorso.y - H * .62) * min(.74, arc * .75);
    p.xz += uTorso.xz * min(.72, arc * .66) + uDrift * k * k;
    // Keep the front center transparent. The tips at the sides stay bright;
    // the real fighter depth occludes every rear tongue independently.
    vec3 world = (modelMatrix * vec4(p, 1.)).xyz;
    vec3 normalOut = normalize(mat3(modelMatrix) * vec3(n.x, 0., n.y));
    float front = max(0., dot(normalOut, normalize(cameraPosition - world)));
    vInfo.z = 1. - smoothstep(.24, .94, front) * mix(.62, .89, smoothstep(.18, .74, arc));
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor, uCrest;
uniform float uTime, uHeat, uAlpha, uKick, uGround;
varying vec2 vUv;
varying vec4 vInfo;
${NOISE}
void main() {
  float seed = vInfo.x, kind = vInfo.y;
  if (kind > 1.5) {
    vec2 d = abs(vUv * 2. - 1.);
    float chip = 1. - smoothstep(.68, 1., d.x + d.y * .88);
    float a = chip * uAlpha * vInfo.w * .78;
    gl_FragColor = vec4(mix(uColor, uCrest, .68) * 1.68 * a, a * .23);
    return;
  }
  if (kind > .5) {
    vec2 p = vUv * 2. - 1.;
    float r = length(p), a = atan(p.y, p.x);
    float edge = .61 + .07 * sin(a * 9. - uTime * 4.) + .05 * sin(a * 5. + uTime * 6.);
    float pulse = .46 + .54 * smoothstep(-.15, .65, sin(4. * a + uTime * 5.));
    float lick = 1. - smoothstep(.03, .17, abs(r - edge));
    float spill = 1. - smoothstep(.05, .76, r);
    float heat = (.15 * spill + .25 * lick * pulse) * uGround * uAlpha;
    gl_FragColor = vec4(uColor * heat, heat * .28);
    return;
  }
  float y = vUv.y, x = vUv.x * 2. - 1.;
  float drift = y * mix(4.4, 3.2, uHeat) - uTime * mix(4.0, 3.2, uHeat);
  float wind = vnoise(vec2(x * 1.3 + seed * 19., drift));
  float wash = vnoise(vec2(seed * 9.3 + x * 2.1, drift * 1.64 + 6.));
  float s = x + (wind - .5) * (.34 + .25 * y);
  float d = abs(s + .10 * sin(y * 13. - uTime * 5. + 8. * seed));
  float cut = d + .28 * wash;
  float edge = 1. - smoothstep(mix(.57, .71, uHeat), mix(.97, .86, uHeat), cut);
  float lift = smoothstep(.0, .065, y) * (1. - smoothstep(.77, 1., y));
  float holes = mix(smoothstep(.29, .65, wind), smoothstep(.21, .57, wind), uHeat);
  // Plasma has a narrow, torn filament. Flame has a broader inner tongue with
  // separate saturated and hot bands instead of a white gradient over the body.
  float streak = (1. - smoothstep(.04, mix(.23, .53, uHeat), d)) * smoothstep(.31, .69, wash);
  float a = uAlpha * vInfo.z * edge * lift * (.28 + .54 * holes + .34 * streak);
  vec3 hue = uColor * mix(.70, 1.35, smoothstep(.28, .62, holes));
  hue = mix(hue, uCrest * 1.64, streak * (.76 + .16 * uKick));
  // Premultiplied emissive: unlike straight additive, warm silhouettes retain
  // orange/red over a bright sky, and the center still reveals clothing detail.
  gl_FragColor = vec4(hue * a, a * mix(.28, .70, uHeat));
}`;

function mantleGeometry() {
  const points: number[] = [], uv: number[] = [], lobes: number[] = [], streams: number[] = [], faces: number[] = [];
  function sheet(k: number, a: number, start: number, len: number, width: number, seed: number, reach: number, rows: number) {
    const n = points.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < 2; i++) {
      points.push(i * 2 - 1, j / rows * 2 - 1, 0); uv.push(i, j / rows);
      lobes.push(a, start, len, width); streams.push(seed, reach, k);
    }
    for (let j = 0; j < rows; j++) {
      const a = n + 2 * j;
      faces.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  // Stagger the sources. Some rise from the ankles, others curl off the ribs.
  // The short ones close the base without creating the top edge of a tube.
  const lengths = [.93, .52, 1.00, .69, .86, .37, 1.03, .65, .89, .42, .63, .78, .50, .73, .38, .61];
  for (const [i, len] of lengths.entries()) {
    const seed = ((i * 37 + 11) % 71) / 71;
    const a = i * 2.399963 + seed * .38;
    const start = i < 10 ? .025 + seed * .12 : .26 + seed * .30;
    sheet(0, a, start, len, .29 + seed * .34, seed, .71 + .24 * seed, 9);
  }
  sheet(1, 0, 0, 0, 0, 0, 0, 1);
  for (let i = 0; i < 13; i++) sheet(2, 1.9 + i * 2.399963, 0, 0, 0, i + .56, .71 + (i % 4) * .13, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aLobe', new THREE.Float32BufferAttribute(lobes, 4));
  g.setAttribute('aStream', new THREE.Float32BufferAttribute(streams, 3));
  g.setIndex(faces);
  // Positions are generated in the shader with per-fighter dimensions.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.45, 0), 3.8);
  return g;
}

const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
function warmth(hex: number) {
  const r = (hex >>> 16) / 255, g = ((hex >>> 8) & 255) / 255, b = (hex & 255) / 255;
  return THREE.MathUtils.smoothstep(r - b, .09, .55) * THREE.MathUtils.smoothstep(r - g * .67, .18, .49);
}

const FLOW_PROGRAMS = {
  mantle: [VERTEX, FRAGMENT],
  arc: [HAKI_LIGHTNING_VERTEX, HAKI_LIGHTNING_FRAGMENT],
  wake: [HAKI_FLOW_VERTEX, HAKI_FLOW_FRAGMENT],
} as const;
const flowProgram = (mode: number) => mode === 0 ? 'mantle' : mode === 2 ? 'arc' : 'wake';
const flowGeometry = (mode: number) => mode === 0 ? mantleGeometry() : mode === 2 ? hakiLightningGeometry() : hakiFlowGeometry(mode);

/** The model's existing aura mesh supplies its proportions and is reused as
 * the render node. One original texture-free effect, with no external assets. */
export class HakiAura {
  private base = new THREE.Color();
  private charged = new THREE.Color();
  private color = new THREE.Color();
  private crest = new THREE.Color();
  private torso = new THREE.Vector3();
  private head = new THREE.Vector3();
  private emberHips = new THREE.Vector3();
  private emberFeet = new THREE.Vector4();
  private emberShoulders = new THREE.Vector4();
  private jointA = new THREE.Vector3();
  private jointB = new THREE.Vector3();
  private local = new THREE.Matrix4();
  private drift = new THREE.Vector2();
  private ready = false;
  private kick = 0;
  private light = 0;
  private lift = 0;
  private material: THREE.ShaderMaterial;
  private readonly uniforms: Record<string, THREE.IUniform>;

  constructor(private mesh: THREE.Mesh, rig: Rig, options?: { style: HakiStyle; fit: readonly [radius: number, height: number]; scene: THREE.Scene }) {
    const mode = hakiFlowIndex(options?.style ?? MATCH_HAKI_STYLE);
    const old = mesh.geometry as THREE.BufferGeometry & {
      parameters?: { radiusBottom?: number; radius?: number; outerRadius?: number; height?: number };
    };
    const fit = old.parameters ?? {};
    const radius = clamp((fit.radiusBottom ?? fit.radius ?? fit.outerRadius ?? .8) * .93, .58, 1.0);
    // Use the old measured height where available, with a shallower cradle for
    // the former sphere / ground ring kits. Flame tips can pass it briefly.
    const height = clamp((fit.height ?? (fit.radius != null ? fit.radius * 2.44 : 1.92)) * .91, 1.65, 2.46);
    const [fitRadius, fitHeight] = options?.fit ?? [radius, height];
    this.uniforms = {
      uFit: { value: new THREE.Vector2(fitRadius, fitHeight) }, uDrift: { value: this.drift }, uTorso: { value: this.torso },
      uColor: { value: this.color }, uCrest: { value: this.crest }, uTime: { value: 0 },
      uHeat: { value: 0 }, uLift: { value: 0 }, uAlpha: { value: 0 }, uKick: { value: 0 }, uGround: { value: 0 },
      uFlowClock: { value: 0 }, uFlowStyle: { value: mode }, uFlowLight: { value: 0 }, uHead: { value: this.head },
      uEmberHips: { value: this.emberHips }, uEmberFeet: { value: this.emberFeet }, uEmberShoulders: { value: this.emberShoulders },
      uEmberFull: { value: 0 },
    };
    const mat = this.material = this.makeMaterial(flowProgram(mode), 0);
    old.dispose();
    if (!Array.isArray(mesh.material)) mesh.material.dispose();
    mesh.geometry = flowGeometry(mode); mesh.material = mat;
    mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0);
    mesh.visible = false; mesh.userData.noGhost = true;
    mesh.name = mode > 0 ? 'haki-flow' : 'haki-mantle';
    // An Art layer is a world-space sibling: pose FX may traverse/clone the
    // combat rig, and must never see a renderer-only mesh or consume its UUID.
    if (options) { mesh.matrixAutoUpdate = false; options.scene.add(mesh); }
    else rig.root.add(mesh);
    mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
      if (material !== this.material) return;
      this.local.copy(rig.root.matrixWorld).invert();
      this.torso.setFromMatrixPosition(rig.j.chest.matrixWorld).applyMatrix4(this.local);
      const style = this.uniforms.uFlowStyle.value;
      if (style === 1 || style === 4) this.head.setFromMatrixPosition(rig.j.head.matrixWorld).applyMatrix4(this.local);
      if (style === 1) this.fitEmbers(rig);
      // The director can temporarily tone material.opacity; read it at draw time.
      this.uniforms.uAlpha.value = material.opacity;
      this.material.uniformsNeedUpdate = true;
    };
  }

  private fitEmbers(rig: Rig) {
    const { hips, footL, footR, armL, armR } = rig.j;
    const m = this.local, a = this.jointA, b = this.jointB;
    this.emberHips.setFromMatrixPosition(hips.matrixWorld).applyMatrix4(m);
    a.setFromMatrixPosition(footL.matrixWorld).applyMatrix4(m);
    b.setFromMatrixPosition(footR.matrixWorld).applyMatrix4(m);
    this.emberFeet.set((a.x+b.x)*.5, Math.min(a.y,b.y), (a.z+b.z)*.5, Math.min(.6, Math.hypot(a.x-b.x,a.z-b.z)*.5));
    a.setFromMatrixPosition(armL.matrixWorld).applyMatrix4(m);
    b.setFromMatrixPosition(armR.matrixWorld).applyMatrix4(m);
    this.emberShoulders.set((a.x+b.x)*.5, (a.y+b.y)*.5, (a.z+b.z)*.5, a.distanceTo(b)*.5);
  }

  private makeMaterial(program: keyof typeof FLOW_PROGRAMS, opacity: number) {
    const [vertexShader, fragmentShader] = FLOW_PROGRAMS[program];
    return new THREE.ShaderMaterial({
      name: `Haki • ${program}`, vertexShader, fragmentShader,
      transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      depthTest: true, depthWrite: false, toneMapped: false, opacity, uniforms: this.uniforms,
    });
  }

  /** Sample a separate Art layer from scene time. Never reads or simulates charge. */
  paintArt(root: THREE.Object3D, time: number, ink: readonly [number, number], alpha: number, flare: number, light: boolean) {
    const u = this.uniforms;
    this.mesh.visible = root.visible && alpha > .008;
    if (!this.mesh.visible) return;
    root.updateWorldMatrix(true, false);
    this.mesh.matrix.copy(root.matrixWorld);
    this.mesh.matrixWorldNeedsUpdate = true;
    this.material.opacity = alpha * (light ? .82 : 1);
    this.color.setHex(ink[0]); this.crest.setHex(ink[1]);
    u.uTime.value = u.uFlowClock.value = time;
    u.uHeat.value = warmth(ink[0]);
    u.uKick.value = flare;
    u.uLift.value = .88;
    u.uEmberFull.value = .3 + flare * .55;
    u.uFlowLight.value = light ? 1 : 0;
  }

  disposeArt() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }

  /** Presentation switch. Keep the same fighter, pose, charge and flow clock. */
  setStyle(style: HakiStyle) {
    const next = hakiFlowIndex(style), before = this.uniforms.uFlowStyle.value as number;
    if (before === next) return;
    const program = flowProgram(next);
    if (program !== flowProgram(before)) {
      const previous = this.material;
      this.material = this.makeMaterial(program, previous.opacity);
      this.mesh.material = this.material;
      previous.dispose();
    }
    const previousGeometry = this.mesh.geometry;
    this.mesh.geometry = flowGeometry(next);
    this.mesh.name = next > 0 ? 'haki-flow' : 'haki-mantle';
    this.uniforms.uFlowStyle.value = next;
    previousGeometry.dispose();
  }

  reset() {
    this.ready = false; this.kick = this.light = this.lift = 0;
    this.mesh.visible = false; this.material.opacity = 0;
    this.drift.set(0, 0);
    const u = this.material.uniforms;
    u.uAlpha.value = u.uKick.value = u.uLift.value = u.uGround.value = u.uFlowClock.value = u.uEmberFull.value = 0;
  }

  paint(time: number, dt: number, energy: readonly [number, number], full: boolean, charge: number, charged: boolean,
    cast: boolean, enabled: boolean, boost: number, grounded: boolean, vel: THREE.Vector3, yaw: number, lightMode: boolean) {
    if (full && !this.ready && enabled) this.kick = 1;
    this.ready = full;
    const lerp = 1 - Math.exp(-dt * 12);
    this.kick *= Math.exp(-dt * 6.5);
    const target = !enabled ? 0 : cast ? .57 : charge > 0 ? .42 + .40 * charge : full ? .58 + .20 * this.kick : boost;
    const height = cast ? .93 : charge > 0 ? .68 + .30 * charge : full ? .81 + .14 * this.kick : boost;
    this.light = mix(this.light, Math.max(target, enabled ? boost : 0), lerp);
    this.lift = mix(this.lift, height, lerp);
    this.mesh.visible = this.light > .014;
    this.material.opacity = this.mesh.visible ? this.light * (lightMode ? .95 : .89) : 0;
    const u = this.uniforms;
    // Integrate speed rather than multiplying global time by charge. Changing
    // charge must accelerate the ongoing packets, not jump them to new ages.
    u.uFlowClock.value += dt * (1 + .56 * charge + .22 * boost + .18 * this.kick);
    u.uFlowLight.value = lightMode ? 1 : 0;
    // Keep the full-Haki envelope current on every style so even a frozen
    // Lab comparison can switch material without changing the charge.
    u.uEmberFull.value = mix(u.uEmberFull.value, enabled && full ? 1 : 0, lerp);
    if (!this.mesh.visible) return;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.drift.set(clamp(-(c * vel.x - s * vel.z) * .043, -.42, .42), clamp(-(s * vel.x + c * vel.z) * .043, -.42, .42));
    const [base, accent] = energy;
    const warm = warmth(base), hot = warmth(accent);
    const live = charged || full;
    const palette = !live ? .06 : warm > .52 ? .24 : Math.abs(warm - hot) < .4 ? .68 : .18;
    this.base.setHex(base); this.charged.setHex(accent);
    this.color.copy(this.base).lerp(this.charged, palette);
    this.crest.copy(this.color).lerp(this.charged, live ? .47 : .29).lerp(WHITE, .10 + .08 * this.kick);
    u.uHeat.value = mix(warm, hot, palette * .70);
    u.uTime.value = time;
    u.uLift.value = this.lift;
    u.uKick.value = this.kick;
    u.uGround.value = grounded && !cast ? 1 : 0;
  }
}

const WHITE = new THREE.Color(0xffffff);
