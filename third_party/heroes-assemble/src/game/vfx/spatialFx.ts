import * as THREE from 'three';
import { FX, hdr, rnd, randSphere, NOISE, P_STREAK } from '../fx';

// =====================================================================================
//  SPATIAL FX — Visual & physical language of Kūgen Sora (Vô Cực).
//  Built around non-Euclidean spatial distortion:
//   • Asymptotic Horizon Shell (Tĩnh Giới): hex-refractive barrier that bends & halts force
//   • Convergence Node (Điểm Hội Tụ - Cyan/Cobalt): inward gravitational lensing & grid warp
//   • Divergence Pulse (Điểm Phân Kỳ - Crimson/Gold): outward repulsive shock-refraction
//   • Harmonic Singularity (Giao Thoa Hỗn Nguyên - Violet/White): collision of opposing forces
//   • Hyper-Perception (Thiên Nhãn): real-time trajectory prediction lasers & lock reticles
// =====================================================================================

export const COL_CONV = 0x38e8ff;
export const COL_DIV = 0xff2e68;
export const COL_HARM = 0xb85cff;
export const COL_ASTRAL = 0xe8f8ff;

const UV_NRM_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.);
  vW = wp.xyz;
  vec4 mv = viewMatrix * wp;
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

// ---- 1. Asymptotic Horizon Shell (Tĩnh Giới) Shader ----
const HORIZON_SHELL_FS = `
uniform float uTime; uniform float uA; uniform float uHit; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
${NOISE}
void main(){
  float fres = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.75);
  // Warped spatial latitude/longitude grid
  vec2 g = fract(vec2(atan(vN.x, vN.z) * 3.82, vN.y * 6.0 - uTime * 0.8));
  float grid = smoothstep(0.08, 0.015, min(abs(g.x - 0.5), abs(g.y - 0.5)));
  float rip = abs(sin(vW.y * 14. - uTime * 9.));
  float band = smoothstep(0.88, 0.98, rip) * (0.4 + 0.6 * uHit);
  float n = vnoise(vec2(vUv.x * 10. + uTime * 2., vUv.y * 10. - uTime * 3.));
  vec3 c = uCol * (fres * 2.2 + grid * 0.85 + n * 0.35) + uAcc * (band * 2.4 + pow(fres, 3.) * 1.8);
  c += vec3(2.8, 3.0, 3.4) * uHit * (fres + grid * 0.6);
  float alpha = clamp((fres * 0.55 + grid * 0.25 + band * 0.35 + uHit * 0.45) * uA, 0., 0.92);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(c, alpha);
}`;

// ---- 2. Spatial Refraction Floor Grid (Vùng Lệch Quỹ Đạo) Shader ----
const REFRACT_GRID_FS = `
uniform float uTime; uniform float uA; uniform vec3 uCol; uniform vec3 uAcc;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 q = (vUv - 0.5) * 2.;
  float r = length(q);
  if (r > 1.) discard;
  float ang = atan(q.y, q.x);
  // Non-Euclidean hyperbolic warp of the coordinate grid
  float warp = (1. - r * r) * 0.38 * sin(uTime * 3.2 - r * 8.);
  vec2 wq = q * (1. + warp);
  vec2 gv = abs(fract(wq * 5.5) - 0.5);
  float line = smoothstep(0.07, 0.012, min(gv.x, gv.y));
  float ring1 = smoothstep(0.04, 0.006, abs(r - 0.94));
  float ring2 = smoothstep(0.03, 0.005, abs(r - 0.58 + 0.04 * sin(ang * 6. + uTime * 4.)));
  float swirl = vnoise(vec2(ang * 3. + uTime * 1.8, r * 6. - uTime * 2.5));
  vec3 c = uCol * (line * 1.4 + ring1 * 2.4 + swirl * 0.45 * (1. - r))
         + uAcc * (ring2 * 2.0 + line * ring2 * 3.0);
  float edgeFade = 1. - smoothstep(0.92, 1.0, r);
  float alpha = clamp((line * 0.55 + ring1 * 0.85 + ring2 * 0.65 + (1. - r) * 0.18) * edgeFade * uA, 0., 0.9);
  if (alpha < 0.02) discard;
  gl_FragColor = vec4(c, alpha);
}`;

// ---- 3. Harmonic Singularity (Giao Thoa Hỗn Nguyên) Shader ----
const HARMONIC_FS = `
uniform float uTime; uniform float uA;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
${NOISE}
void main(){
  float fres = 1. - abs(dot(normalize(vN), normalize(vV)));
  float n1 = vnoise(vec2(vUv.x * 8. + uTime * 6., vUv.y * 6. - uTime * 8.));
  float n2 = vnoise(vec2(vUv.x * 14. - uTime * 9., vUv.y * 12. + uTime * 5.));
  vec3 convCol = vec3(0.22, 0.92, 1.0);
  vec3 divCol  = vec3(1.0, 0.18, 0.42);
  vec3 harmCol = vec3(0.78, 0.36, 1.0);
  // Dual helix interference bands between Cyan Attraction & Crimson Repulsion
  float helix = sin(vUv.y * 18. + vUv.x * 12. - uTime * 16.) * 0.5 + 0.5;
  vec3 rim = mix(convCol, divCol, helix) * 2.2 + harmCol * (n1 * 2.4);
  // Event horizon dark core with blinding white-violet corona
  float coreMask = smoothstep(0.58, 0.22, fres + (n2 - 0.5) * 0.22);
  vec3 col = mix(rim + vec3(2.8, 2.2, 3.5) * pow(fres, 2.2), vec3(0.02, 0.0, 0.06), coreMask * 0.88);
  gl_FragColor = vec4(col * uA, 1.);
}`;

// ---- 4. Astral Perception Domain Wall (Vô Cực Nhận Thức Giới) Shader ----
const PERCEPTION_WALL_FS = `
uniform float uTime; uniform float uA;
varying vec2 vUv;
${NOISE}
void main(){
  float v = vUv.y;
  float u = vUv.x * 48.;
  float stream = smoothstep(0.68, 0.95, vnoise(vec2(floor(u), v * 5. - uTime * 4.5)));
  float horiz = smoothstep(0.92, 0.99, abs(sin(v * 28. + uTime * 6.)));
  float fade = pow(1. - v, 1.35) * smoothstep(0., 0.08, v);
  vec3 c = mix(vec3(0.01, 0.03, 0.09), vec3(0.3, 0.92, 1.0) * 2.2, stream * 0.75 + horiz * 0.45);
  c += vec3(0.85, 0.5, 1.0) * pow(stream, 2.) * 1.4;
  gl_FragColor = vec4(c, fade * (0.42 + 0.58 * stream) * uA);
}`;

export class SpatialFX {
  fx: FX;
  scene: THREE.Scene;
  private sphGeo = new THREE.IcosahedronGeometry(1, 2);
  private torusGeo = new THREE.TorusGeometry(1, 0.035, 8, 36);
  private octGeo = new THREE.OctahedronGeometry(1, 0);
  private _v = new THREE.Vector3();

  constructor(fx: FX) {
    this.fx = fx;
    this.scene = fx.scene;
    [this.sphGeo, this.torusGeo, this.octGeo].forEach((g) => fx.shared.add(g));
  }

  /** Persistent Asymptotic Horizon Shell (Tĩnh Giới) attached to Sora */
  makeHorizonShell() {
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_NRM_VS,
      fragmentShader: HORIZON_SHELL_FS,
      uniforms: {
        uTime: this.fx.timeU,
        uA: { value: 0 },
        uHit: { value: 0 },
        uCol: { value: hdr(COL_CONV, 1.1) },
        uAcc: { value: hdr(COL_HARM, 1.2) },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.sphGeo, mat);
    mesh.scale.set(1.35, 1.55, 1.35);
    mesh.visible = false;
    mesh.renderOrder = 4;
    mesh.userData.noGhost = true;
    this.scene.add(mesh);

    // Outer Mobius astrolabe ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: hdr(COL_CONV, 2.0),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.torusGeo, ringMat);
    ring.scale.setScalar(1.65);
    ring.rotation.x = Math.PI / 2.4;
    ring.visible = false;
    ring.userData.noGhost = true;
    this.scene.add(ring);

    let hitPulse = 0;
    return {
      mesh,
      ring,
      pulseHit(col = COL_CONV) {
        hitPulse = 1.0;
        (mat.uniforms.uAcc.value as THREE.Color).copy(hdr(col, 1.8));
      },
      update(pos: THREE.Vector3, alpha: number, dt: number, harmonic = false) {
        hitPulse = Math.max(0, hitPulse - dt * 3.8);
        const a = Math.max(0, Math.min(1, alpha));
        mesh.visible = a > 0.02 || hitPulse > 0.02;
        ring.visible = mesh.visible;
        if (!mesh.visible) return;
        mesh.position.set(pos.x, pos.y + 1.08, pos.z);
        ring.position.set(pos.x, pos.y + 1.05, pos.z);
        mesh.rotation.y += dt * 1.4;
        ring.rotation.z += dt * 2.6;
        ring.rotation.x = Math.PI / 2.3 + Math.sin(this.fxRef.timeU.value * 2.2) * 0.18;
        mat.uniforms.uA.value = Math.max(a, hitPulse * 0.85);
        mat.uniforms.uHit.value = hitPulse;
        (mat.uniforms.uCol.value as THREE.Color).copy(hdr(harmonic ? COL_HARM : COL_CONV, 1.15));
        ringMat.opacity = a * 0.55 + hitPulse * 0.4;
        ringMat.color.copy(hdr(harmonic ? COL_HARM : COL_CONV, 2.0));
      },
      fxRef: this.fx,
      dispose: () => {
        this.scene.remove(mesh);
        this.scene.remove(ring);
        mat.dispose();
        ringMat.dispose();
      },
    };
  }

  /** Visualizes an incoming attack/projectile vector read by Sora's Thiên Nhãn */
  drawTrajectoryRead(from: THREE.Vector3, to: THREE.Vector3, col = COL_CONV, life = 0.22) {
    const fx = this.fx;
    const mid = from.clone().add(to).multiplyScalar(0.5);
    const dir = to.clone().sub(from);
    const len = dir.length();
    if (len < 0.2) return;
    const grp = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: hdr(col, 2.6),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, len), beamMat);
    grp.add(beam);
    grp.position.copy(mid);
    grp.lookAt(to);
    fx.addTimed(grp, life, (k) => {
      beamMat.opacity = k * 0.85;
      beam.scale.set(k, k, 1);
    });
    // Target reticle at predicted impact point
    this.reticle(to, 0.85, life, col);
  }

  /** Geometric ocular lock-on reticle in 3D space */
  reticle(pos: THREE.Vector3, r = 1.1, life = 0.35, col = COL_CONV) {
    const fx = this.fx;
    const mat = new THREE.MeshBasicMaterial({
      map: fx.rune,
      color: hdr(col, 2.4),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 5;
    let rot = Math.random() * 6.28;
    fx.addTimed(mesh, life, (k, dt) => {
      rot += dt * 5.5;
      const s = r * (0.75 + 0.35 * (1 - k));
      mesh.scale.set(s, s, 1);
      mesh.rotation.z = rot;
      mat.opacity = Math.min(1, k * 2.5);
    }, 0, true);
  }

  /** Spawn a Convergence Singularity Visual (Điểm Hội Tụ - Cyan/Cobalt) */
  convergenceNode(getPos: () => THREE.Vector3, radius: number, life: number) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const core = new THREE.Mesh(
      this.sphGeo,
      new THREE.MeshBasicMaterial({ color: 0x031022 }),
    );
    const rim = new THREE.Mesh(
      this.sphGeo,
      new THREE.MeshBasicMaterial({
        color: hdr(COL_CONV, 2.8),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.BackSide,
      }),
    );
    rim.scale.setScalar(1.26);
    const ring1 = new THREE.Mesh(
      this.torusGeo,
      new THREE.MeshBasicMaterial({
        color: hdr(COL_CONV, 2.4),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const ring2 = new THREE.Mesh(
      this.torusGeo,
      new THREE.MeshBasicMaterial({
        color: hdr(COL_ASTRAL, 2.2),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring1.scale.setScalar(2.4);
    ring2.scale.setScalar(3.1);
    ring2.rotation.x = Math.PI / 2;
    grp.add(core, rim, ring1, ring2);

    // Orbiting spatial prism shards
    const shards: THREE.Mesh[] = [];
    const shardMat = new THREE.MeshBasicMaterial({ color: hdr(COL_CONV, 2.2) });
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Mesh(this.octGeo, shardMat);
      sh.scale.set(0.12, 0.28, 0.12);
      grp.add(sh);
      shards.push(sh);
    }

    fx.addTimed(grp, life, (k, dt) => {
      const p = getPos();
      grp.position.set(p.x, p.y + 1.25, p.z);
      const env = Math.min(1, (1 - k) * 7) * Math.min(1, k * 5);
      const s = 0.48 * env;
      core.scale.setScalar(s);
      rim.scale.setScalar(s * 1.32);
      ring1.rotation.z += dt * 5.5;
      ring1.rotation.x += dt * 3.2;
      ring2.rotation.y -= dt * 4.8;
      shards.forEach((sh, i) => {
        const a = fx.timeU.value * 4.2 + (i / shards.length) * Math.PI * 2;
        const rr = (1.1 + 0.6 * Math.sin(fx.timeU.value * 3 + i)) * env;
        sh.position.set(Math.cos(a) * rr, Math.sin(a * 1.5) * 0.45, Math.sin(a) * rr);
        sh.rotation.y = -a;
      });
      if (dt > 0 && Math.random() < dt * 45) {
        randSphere(this._v);
        const R = rnd(radius * 0.45, radius * 0.95);
        const sp = R * 3.4;
        fx.glow.spawn(
          grp.position.x + this._v.x * R,
          grp.position.y + this._v.y * R * 0.6,
          grp.position.z + this._v.z * R,
          -this._v.x * sp,
          -this._v.y * sp * 0.6,
          -this._v.z * sp,
          0.28,
          0.06,
          Math.random() < 0.35 ? COL_ASTRAL : COL_CONV,
          0,
          0,
          { kind: P_STREAK, hdr: 2.6 },
        );
      }
    });
    return grp;
  }

  /** Divergence Repulsion Burst (Xung Phân Kỳ - Crimson/Gold) */
  divergenceBurst(pos: THREE.Vector3, dir: THREE.Vector3, power = 1) {
    const fx = this.fx;
    const c = pos.clone();
    fx.star(c, COL_DIV, 3.2 * power, 0.22, 6, 0xffffff);
    fx.sphereBurst(c, 1.8 * power, COL_DIV, 0.28);
    fx.ring(c, 3.8 * power, COL_DIV, 0.35, 0, true);
    fx.ring(c, 2.4 * power, 0xffffff, 0.26, 0, true);
    fx.pressureLines(c, dir, Math.round(16 * power), COL_DIV, 1.8 * power);
    fx.light(c, COL_DIV, 38 * power, 0.32, 12);
    fx.post?.shockAt(c, 1.05 * power, 1.45, 0.52);
    for (let i = 0; i < Math.round(22 * power); i++) {
      randSphere(this._v);
      const sp = rnd(8, 20) * power;
      fx.glow.spawn(
        c.x, c.y, c.z,
        (this._v.x * 0.6 + dir.x * 0.8) * sp,
        this._v.y * sp * 0.5 + 1.5,
        (this._v.z * 0.6 + dir.z * 0.8) * sp,
        rnd(0.24, 0.45),
        rnd(0.06, 0.1),
        i % 3 === 0 ? 0xffffff : COL_DIV,
        0,
        2.0,
        { kind: P_STREAK, hdr: 2.8 },
      );
    }
  }

  /** Harmonic Interference Collision (Giao Thoa Sụp Đổ — Attraction + Repulsion Annihilation) */
  harmonicCollision(pos: THREE.Vector3, radius = 5.5) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 1.25);
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_NRM_VS,
      fragmentShader: HARMONIC_FS,
      uniforms: { uTime: fx.timeU, uA: { value: 1 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sph = new THREE.Mesh(this.sphGeo, mat);
    sph.position.copy(c);
    sph.renderOrder = 5;
    fx.addTimed(sph, 0.65, (k) => {
      const age = 1 - k;
      const s = age < 0.16 ? (age / 0.16) * (radius * 0.55) : (radius * 0.55) * (0.85 + 0.35 * age);
      sph.scale.setScalar(s);
      mat.uniforms.uA.value = Math.pow(k, 0.7);
    });

    fx.star(c, COL_HARM, radius * 1.45, 0.34, 8, 0xffffff);
    fx.star(c, COL_CONV, radius * 1.15, 0.28, 4, COL_DIV, Math.PI / 4);
    fx.ring(pos, radius * 1.5, COL_HARM, 0.55);
    fx.ring(pos, radius * 1.1, COL_CONV, 0.42);
    fx.ring(c, radius * 1.2, COL_DIV, 0.45, 0, true);
    fx.pillar(pos.clone(), COL_HARM, 0.85, 1.5, 16);
    fx.lightning(pos.clone(), 12, COL_HARM);
    fx.light(c, COL_HARM, 65, 0.55, 18);
    fx.post?.shockAt(c, 1.5, 1.7, 0.75);
    fx.post?.impactFrame(0.09, COL_HARM);

    for (let i = 0; i < 36; i++) {
      randSphere(this._v);
      const sp = rnd(9, 24);
      const col = i % 3 === 0 ? COL_CONV : i % 3 === 1 ? COL_DIV : COL_HARM;
      fx.glow.spawn(
        c.x, c.y, c.z,
        this._v.x * sp, this._v.y * sp, this._v.z * sp,
        rnd(0.32, 0.65), rnd(0.07, 0.12), col, 0, 2.2,
        { kind: P_STREAK, hdr: 3.0 },
      );
    }
  }

  /** Create a travelling Harmonic Singularity Orb (Hỗn Nguyên Cầu) mesh */
  makeHarmonicOrb(scale = 1.15) {
    const grp = new THREE.Group();
    const mat = new THREE.ShaderMaterial({
      vertexShader: UV_NRM_VS,
      fragmentShader: HARMONIC_FS,
      uniforms: { uTime: this.fx.timeU, uA: { value: 1 } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(this.sphGeo, mat);
    core.scale.setScalar(scale);
    const r1 = new THREE.Mesh(
      this.torusGeo,
      new THREE.MeshBasicMaterial({ color: hdr(COL_CONV, 2.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const r2 = new THREE.Mesh(
      this.torusGeo,
      new THREE.MeshBasicMaterial({ color: hdr(COL_DIV, 2.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    r1.scale.setScalar(scale * 1.45);
    r2.scale.setScalar(scale * 1.45);
    r2.rotation.x = Math.PI / 2;
    grp.add(core, r1, r2);
    this.scene.add(grp);
    return {
      group: grp,
      mat,
      r1,
      r2,
      dispose: () => {
        this.scene.remove(grp);
        mat.dispose();
        (r1.material as THREE.Material).dispose();
        (r2.material as THREE.Material).dispose();
      },
    };
  }

  /** Spawn a Non-Euclidean Spatial Refraction Zone on the floor */
  spawnRefractionZone(getPos: () => THREE.Vector3, radius: number, life: number) {
    const fx = this.fx;
    const mat = fx.mkMat(REFRACT_GRID_FS, {
      uA: { value: 1 },
      uCol: { value: hdr(COL_CONV, 1.3) },
      uAcc: { value: hdr(COL_HARM, 1.4) },
    });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 2;
    fx.addTimed(mesh, life, (k) => {
      const p = getPos();
      mesh.position.set(p.x, p.y + 0.08, p.z);
      const env = Math.min(1, (1 - k) * 6) * Math.min(1, k * 4);
      mesh.scale.set(radius * 2 * env, radius * 2 * env, 1);
      mat.uniforms.uA.value = env;
    });
    return mesh;
  }

  /** Persistent Astral Perception Domain (Vô Cực Nhận Thức Giới) */
  makePerceptionDomain() {
    const fx = this.fx;
    const grp = new THREE.Group();
    const floorMat = fx.mkMat(REFRACT_GRID_FS, {
      uA: { value: 0 },
      uCol: { value: hdr(COL_CONV, 1.4) },
      uAcc: { value: hdr(COL_HARM, 1.6) },
    });
    const floor = new THREE.Mesh(fx.planeGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.07;
    floor.renderOrder = 2;

    const wallGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true);
    wallGeo.translate(0, 0.5, 0);
    const wallMat = fx.mkMat(PERCEPTION_WALL_FS, { uA: { value: 0 } }, THREE.NormalBlending);
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.renderOrder = 2;

    const runeMat = new THREE.MeshBasicMaterial({
      map: fx.rune,
      color: hdr(COL_ASTRAL, 2.0),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rune = new THREE.Mesh(fx.planeGeo, runeMat);
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.1;
    rune.renderOrder = 3;

    const light = new THREE.PointLight(COL_CONV, 0, 18, 2);
    light.position.y = 3.5;
    grp.add(floor, wall, rune, light);
    grp.visible = false;
    this.scene.add(grp);

    let rot = 0;
    return {
      group: grp,
      set(pos: THREE.Vector3, r: number, k: number, dt: number) {
        grp.visible = k > 0.01;
        if (!grp.visible) {
          light.intensity = 0;
          return;
        }
        grp.position.set(pos.x, pos.y, pos.z);
        rot += dt * 0.65;
        const e = 1 - Math.pow(1 - Math.min(1, k), 3);
        floor.scale.set(r * 2 * e, r * 2 * e, 1);
        rune.scale.set(r * 1.92 * e, r * 1.92 * e, 1);
        rune.rotation.z = rot;
        wall.scale.set(r * e, 7.5 * Math.min(1, k * 1.4), r * e);
        floorMat.uniforms.uA.value = Math.min(1, k * 2.2);
        wallMat.uniforms.uA.value = Math.min(1, k * 1.7);
        runeMat.opacity = Math.min(1, k * 2.0);
        light.intensity = 16 * Math.min(1, k);
      },
      dispose: () => {
        this.scene.remove(grp);
        floorMat.dispose();
        wallMat.dispose();
        runeMat.dispose();
        wallGeo.dispose();
      },
    };
  }
}
