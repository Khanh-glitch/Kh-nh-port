import * as THREE from 'three';
import { GLSL_NOISE, C, JADE, BLOOD } from './shaders';

const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
type V = THREE.Vector3;

/* ------------------------------------------------------------------------------------------------ sky */
/** Battlefield sky overlay: dusk fire → storm (jade left / crimson right) → blood moon over jade clouds. */
export class SkyDome {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial;
  constructor(uT: THREE.IUniform, side: THREE.Vector2) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { uT, uA: { value: 0 }, uPhase: { value: 0 }, uSide: { value: side }, uSun: { value: new THREE.Vector3(0.3, 0.07, -0.95).normalize() }, uMoon: { value: new THREE.Vector3(-0.2, 0.42, -0.88).normalize() } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + /* glsl */`varying vec3 vD; uniform float uT, uA, uPhase; uniform vec2 uSide; uniform vec3 uSun, uMoon;
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 hor = vec3(1.0,0.38,0.08), mid = vec3(0.66,0.1,0.2), zen = vec3(0.07,0.03,0.17);
          vec3 dusk = mix(hor, mid, smoothstep(0.0,0.28,y)); dusk = mix(dusk, zen, smoothstep(0.22,0.85,y));
          float s = max(0.0, dot(d, uSun)); dusk += vec3(1.0,0.5,0.14)*(pow(s,5.0)*0.55 + pow(s,100.0)*3.0);
          float side = dot(normalize(d.xz + 1e-4), uSide);
          vec3 tint = mix(vec3(0.95,0.08,0.2), vec3(0.08,0.85,0.55), smoothstep(-0.4,0.4,side));
          vec2 uv = d.xz/max(0.1, y+0.22);
          float cl = fbm(uv*1.15 + vec2(uT*0.05, uT*0.03)), cl2 = fbm(uv*2.4 - vec2(uT*0.08, 0.0));
          float storm = clamp(uPhase, 0.0, 1.0);
          vec3 sk = mix(dusk, mix(vec3(0.02,0.01,0.06), tint*0.42, smoothstep(0.35,0.8,cl)), storm*0.9);
          float vein = smoothstep(0.03, 0.0, abs(cl2-0.5))*storm*step(0.2,y);
          sk += tint*vein*2.2*(0.6+0.4*sin(uT*9.0+cl*20.0));
          float cm = smoothstep(0.5,0.7,cl)*smoothstep(0.0,0.2,y);
          sk = mix(sk, mix(vec3(0.24,0.05,0.1), vec3(0.05,0.3,0.24), smoothstep(-0.3,0.3,side))*(0.7+cl2), cm*0.55*clamp(uPhase,0.0,2.0)*0.5);
          float mo = smoothstep(1.2, 2.0, uPhase), md = dot(d, uMoon);
          float disc = smoothstep(0.9845, 0.9865, md);
          vec3 moonc = vec3(1.0,0.12,0.08)*(2.3 + fbm(d.xz*60.0+d.y*40.0)*1.4);
          sk += vec3(1.0,0.14,0.1)*(pow(max(md,0.0),30.0)*0.9 + pow(max(md,0.0),300.0)*2.0)*mo;
          sk = mix(sk, moonc, disc*mo);
          sk *= mix(1.0, 0.75, mo*0.4);
          gl_FragColor = vec4(sk, uA);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 20), this.mat); this.mesh.renderOrder = -9; this.mesh.frustumCulled = false;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mat.dispose(); }
}

/* ------------------------------------------------------------------------------------------------ banners */
function bannerTexture(kind: 'jade' | 'crimson'): THREE.Texture {
  // The online worker has no DOM; this cosmetic texture never drives choreography.
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array(kind === 'jade' ? [18, 165, 119, 255] : [196, 22, 46, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; return tex;
  }
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const g = cv.getContext('2d')!;
  const jade = kind === 'jade';
  const grd = g.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, jade ? '#0b5a44' : '#7a0d1c'); grd.addColorStop(1, jade ? '#12a577' : '#c4162e');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 160);
  g.strokeStyle = jade ? '#ffd45a' : '#ffb04a'; g.lineWidth = 9; g.strokeRect(5, 5, 246, 150);
  g.lineWidth = 3; g.strokeRect(16, 16, 224, 128);
  g.fillStyle = jade ? '#ffd45a' : '#ffb04a'; g.strokeStyle = g.fillStyle;
  if (jade) { // Yển Nguyệt crescent blade + dragon-eye disc
    g.beginPath(); g.arc(112, 80, 46, Math.PI * 0.55, Math.PI * 1.75, false); g.arc(128, 82, 40, Math.PI * 1.75, Math.PI * 0.55, true); g.fill();
    g.beginPath(); g.arc(150, 80, 14, 0, 7); g.fill(); g.fillStyle = '#0b5a44'; g.beginPath(); g.arc(150, 80, 6, 0, 7); g.fill();
    g.fillStyle = '#ffd45a'; g.fillRect(40, 77, 52, 7);
  } else { // Phương Thiên Họa Kích: spear with twin crescents
    g.fillRect(40, 77, 150, 7); g.beginPath(); g.moveTo(190, 62); g.lineTo(226, 80.5); g.lineTo(190, 99); g.closePath(); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(150, 80.5); g.quadraticCurveTo(168, 80.5 + s * 52, 198, 80.5 + s * 38); g.quadraticCurveTo(172, 80.5 + s * 30, 150, 80.5); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export class Banners {
  readonly group = new THREE.Group();
  private poles: THREE.InstancedMesh; private tops: THREE.InstancedMesh; private cloth: THREE.InstancedMesh[] = [];
  private spec: { p: V; yaw: number; kind: 0 | 1; delay: number }[] = [];
  private mats: THREE.Material[] = []; private geos: THREE.BufferGeometry[] = []; private texs: THREE.Texture[] = [];
  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _s = new THREE.Vector3(); private _p = new THREE.Vector3();
  readonly wind: THREE.IUniform = { value: 1 };
  constructor(uT: THREE.IUniform, origin: V, fwd: V, right: V, count = 18) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.2, 6), topGeo = new THREE.ConeGeometry(0.22, 0.7, 5), clothGeo = new THREE.PlaneGeometry(2.9, 1.8, 12, 6);
    clothGeo.translate(1.55, 0, 0); this.geos.push(poleGeo, topGeo, clothGeo);
    const woodMat = new THREE.MeshBasicMaterial({ color: 0x3a2412 }), goldMat = new THREE.MeshBasicMaterial({ color: C(0xffd45a, 1.4) }); this.mats.push(woodMat, goldMat);
    this.poles = new THREE.InstancedMesh(poleGeo, woodMat, count); this.tops = new THREE.InstancedMesh(topGeo, goldMat, count);
    for (const o of [this.poles, this.tops]) { o.frustumCulled = false; this.group.add(o); }
    for (const kind of ['jade', 'crimson'] as const) {
      const tex = bannerTexture(kind); this.texs.push(tex);
      const mat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, fog: false, uniforms: { uT, uTex: { value: tex }, uWind: this.wind, uGlow: { value: kind === 'jade' ? C(JADE.mid, 0.25) : C(BLOOD.mid, 0.3) } },
        vertexShader: `uniform float uT, uWind; varying vec2 vUv; varying float vW;
          void main(){ vUv = uv; vec3 p = position; float w = clamp(p.x/3.1, 0.0, 1.0); float ph = instanceMatrix[3].x*0.7 + instanceMatrix[3].z*0.9;
            p.y += sin(p.x*3.0 - uT*8.0 + ph)*0.14*w*uWind; p.z += (sin(p.x*2.4 - uT*7.0 + ph + 0.6) + 0.5*sin(p.x*5.0 - uT*13.0))*0.34*w*uWind; vW = w;
            gl_Position = projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.0); }`,
        fragmentShader: `uniform sampler2D uTex; uniform vec3 uGlow; varying vec2 vUv; varying float vW;
          void main(){ if (vUv.x > 0.8 && abs(vUv.y-0.5) < (vUv.x-0.8)*1.2) discard; vec4 c = texture2D(uTex, vUv); vec3 col = c.rgb*(0.8+0.5*sin(vUv.x*22.0 + vW*5.0)*0.2) + uGlow; gl_FragColor = vec4(col, 1.0); }`,
      });
      this.mats.push(mat);
      const half = Math.ceil(count / 2); const im = new THREE.InstancedMesh(clothGeo, mat, half); im.frustumCulled = false; this.cloth.push(im); this.group.add(im);
    }
    // two arcs of standards: jade on Quan Vũ's flank (−right), crimson on Lubo's (+right); wind swirls around the field
    const counts = [0, 0];
    for (let i = 0; i < count; i++) {
      const phi = (i / count) * Math.PI * 2 + 0.15, R = 23 + (i % 3) * 3.4;
      const kind = Math.cos(phi) < 0 ? 0 : 1;
      const p = origin.clone().addScaledVector(right, Math.cos(phi) * R).addScaledVector(fwd, Math.sin(phi) * R); p.y = 0;
      const tw = right.clone().multiplyScalar(-Math.sin(phi)).addScaledVector(fwd, Math.cos(phi));
      this.spec.push({ p, yaw: Math.atan2(-tw.z, tw.x), kind: kind as 0 | 1, delay: (i % 6) * 0.07 + Math.random() * 0.1 }); counts[kind]++;
    }
    this.cloth[0].count = counts[0]; this.cloth[1].count = counts[1];
    this.set(0);
  }
  /** rise ∈ [0,1] planted height; time drives per-flag stagger */
  set(rise: number) {
    const idx = [0, 0];
    this.spec.forEach((f, i) => {
      const k = clamp((rise - f.delay) / 0.55, 0, 1), e = 1 - Math.pow(1 - k, 3), h = 5.2 * e;
      this._q.setFromEuler(new THREE.Euler(0, f.yaw, 0));
      this._m.compose(this._p.set(f.p.x, h * 0.5 - 0.05, f.p.z), this._q.identity(), this._s.set(1, Math.max(e, 0.001), 1)); this.poles.setMatrixAt(i, this._m);
      this._m.compose(this._p.set(f.p.x, h + 0.2, f.p.z), this._q.identity(), this._s.set(1, 1, 1).multiplyScalar(Math.max(e, 0.001))); this.tops.setMatrixAt(i, this._m);
      this._q.setFromEuler(new THREE.Euler(0, f.yaw, 0));
      this._m.compose(this._p.set(f.p.x, h - 0.65, f.p.z), this._q, this._s.set(1, 1, 1).multiplyScalar(Math.max(e, 0.001)));
      this.cloth[f.kind].setMatrixAt(idx[f.kind]++, this._m);
    });
    for (const o of [this.poles, this.tops, ...this.cloth]) o.instanceMatrix.needsUpdate = true;
    this.group.visible = rise > 0.001;
  }
  dispose() { this.group.removeFromParent(); for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); for (const t of this.texs) t.dispose(); [this.poles, this.tops, ...this.cloth].forEach(o => o.dispose()); }
}

/* ------------------------------------------------------------------------------------------------ storm cloud layers */
export class CloudLayers {
  readonly group = new THREE.Group(); private mats: THREE.ShaderMaterial[] = [];
  readonly layers: THREE.Mesh[] = [];
  constructor(uT: THREE.IUniform, origin: V, right: V, heights = [10.5, 16.5, 23]) {
    const side = new THREE.Vector2(right.x, right.z).normalize();
    heights.forEach((h, li) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
        uniforms: { uT, uA: { value: 0 }, uHole: { value: 0 }, uSeed: { value: li * 7.3 }, uSide: { value: side }, uC: { value: new THREE.Vector2(origin.x, origin.z) } },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: GLSL_NOISE + `varying vec3 vW; uniform float uT, uA, uHole, uSeed; uniform vec2 uSide, uC;
          void main(){ vec2 q = vW.xz - uC; float r = length(q); float a = atan(q.y, q.x);
            float sw = a*0.0 + r*0.0; vec2 sq = vec2(cos(uT*0.25 + r*0.03)*q.x - sin(uT*0.25 + r*0.03)*q.y, sin(uT*0.25 + r*0.03)*q.x + cos(uT*0.25 + r*0.03)*q.y);
            float n = fbm(sq*0.07 + uSeed), n2 = fbm(sq*0.16 - uSeed + uT*0.1);
            float side = dot(normalize(q + 1e-4), uSide);
            vec3 jade = vec3(0.1,0.75,0.55), blood = vec3(0.85,0.08,0.18), tint = mix(blood, jade, smoothstep(-0.3,0.3,side));
            float dens = smoothstep(0.42, 0.72, n)*smoothstep(52.0, 22.0, r);
            vec3 col = mix(vec3(0.03,0.02,0.07), tint*0.5, n2) + tint*smoothstep(0.03,0.0,abs(n2-0.5))*1.8;
            float hole = smoothstep(uHole*14.0, uHole*14.0 + 6.0, r) ;
            gl_FragColor = vec4(col, dens*0.85*uA*mix(1.0, hole, step(0.001,uHole))); }`,
      });
      this.mats.push(mat);
      const m = new THREE.Mesh(new THREE.CircleGeometry(60, 40), mat); m.rotation.x = -Math.PI / 2; m.position.set(origin.x, h, origin.z); m.renderOrder = -2;
      this.layers.push(m); this.group.add(m);
    });
  }
  set(alpha: number, hole: number) { for (const m of this.mats) { m.uniforms.uA.value = alpha; m.uniforms.uHole.value = hole; } this.group.visible = alpha > 0.002; }
  dispose() { this.group.removeFromParent(); this.layers.forEach(m => m.geometry.dispose()); this.mats.forEach(m => m.dispose()); }
}

/* ------------------------------------------------------------------------------------------------ Thái Cực vortex */
export class TaijiVortex {
  readonly group = new THREE.Group(); private mats: THREE.ShaderMaterial[] = []; private meshes: THREE.Mesh[] = [];
  constructor(uT: THREE.IUniform, at: V) {
    const mk = (rt: number, rb: number, h: number, speed: number, a0: number) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        uniforms: { uT, uA: { value: 0 }, uSpeed: { value: speed }, uH: { value: h }, uAmp: { value: a0 } },
        vertexShader: `varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vP = position; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }`,
        fragmentShader: GLSL_NOISE + `varying vec2 vUv; varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform float uT, uA, uSpeed, uH, uAmp;
          void main(){ float a = atan(vP.z, vP.x); float y = vP.y/uH + 0.5;
            float tw = a*2.0 + y*7.0*uAmp - uT*uSpeed; float band = sin(tw);
            float edge = smoothstep(0.16, 0.0, abs(band));
            vec3 jade = vec3(0.1,1.0,0.65), blood = vec3(1.0,0.12,0.2);
            vec3 col = band > 0.0 ? jade : blood;
            float n = fbm(vec2(tw*1.3, y*9.0 - uT*2.5));
            float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
            float alpha = (0.35 + 0.65*n)*(0.35 + fr)*smoothstep(0.0, 0.08, y)*smoothstep(1.0, 0.55, y);
            vec3 c = col*(0.9 + 2.2*edge) + vec3(1.0)*edge*0.9;
            gl_FragColor = vec4(c*alpha*uA*0.45, 1.0); }`,
      });
      const g = new THREE.CylinderGeometry(rt, rb, h, 56, 1, true); const m = new THREE.Mesh(g, mat); m.position.y = h / 2; m.renderOrder = 6; m.frustumCulled = false;
      this.mats.push(mat); this.meshes.push(m); this.group.add(m); return m;
    };
    mk(11, 6, 70, 7.5, 1); mk(6.5, 3.2, 62, -11, 1.4); mk(3.4, 1.4, 55, 15, 0.9);
    this.group.position.copy(at); this.group.visible = false;
  }
  /** grow ∈ [0,1] column height/width, alpha overall */
  set(grow: number, alpha: number) {
    this.group.visible = alpha > 0.002 && grow > 0.001;
    this.meshes.forEach((m, i) => { m.scale.set(0.3 + grow * (1 - i * 0.12), Math.max(0.001, grow), 0.3 + grow * (1 - i * 0.12)); m.position.y = (m.geometry as THREE.CylinderGeometry).parameters.height * 0.5 * Math.max(0.001, grow); });
    this.mats.forEach(m => { m.uniforms.uA.value = alpha; });
  }
  dispose() { this.group.removeFromParent(); this.meshes.forEach(m => m.geometry.dispose()); this.mats.forEach(m => m.dispose()); }
}

/* ------------------------------------------------------------------------------------------------ blade-qi storm (GPU) */
export class QiStorm {
  readonly mesh: THREE.InstancedMesh; private mat: THREE.ShaderMaterial; private geo: THREE.BufferGeometry; private base: THREE.OctahedronGeometry;
  constructor(count = 2400) {
    this.base = new THREE.OctahedronGeometry(1, 0);
    const geo = this.geo = new THREE.InstancedBufferGeometry(); geo.index = this.base.index; geo.setAttribute('position', this.base.getAttribute('position'));
    const dir = new Float32Array(count * 3), rnd = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, up = Math.random() < 0.55 ? 0.25 + Math.random() * 0.75 : -0.05 + Math.random() * 0.35, hr = Math.sqrt(1 - up * up);
      dir.set([Math.cos(a) * hr, up, Math.sin(a) * hr], i * 3); rnd.set([Math.random(), Math.random(), Math.random(), i % 2 ? 1 : 0], i * 4);
    }
    geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3)); geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uLife: { value: 3.2 }, uO: { value: new THREE.Vector3() } },
      vertexShader: `attribute vec3 aDir; attribute vec4 aRnd; uniform float uT, uLife; uniform vec3 uO; varying float vF; varying float vK;
        void main(){ float t = max(0.0, uT - aRnd.z*0.25); float sp = 10.0 + aRnd.y*34.0; float f = (1.0 - exp(-1.5*t))/1.5;
          vec3 vel = aDir*sp; vec3 g = vec3(0.0, -2.2*t*t*(0.4+aRnd.x), 0.0);
          float sw = t*(0.6 + aRnd.x*1.6); float cs = cos(sw), sn = sin(sw);
          vec3 c = vel*f + g; c.xz = mat2(cs,-sn,sn,cs)*c.xz; c += uO + vec3(0.0, 0.3, 0.0);
          vec3 vd = vel*exp(-1.5*t) + vec3(0.0, -4.4*t*(0.4+aRnd.x), 0.0); vd.xz = mat2(cs,-sn,sn,cs)*vd.xz; vec3 z = normalize(vd + vec3(0.0,1e-3,0.0));
          vec3 x = normalize(cross(vec3(0.0,1.0,0.0), z) + vec3(1e-4)); vec3 y = cross(z, x);
          float len = (0.6 + aRnd.x*1.8) * (0.6 + 0.8*exp(-t*0.8)); float age = t/uLife; float sz = 0.045 + aRnd.y*0.05;
          vec3 l = position; vec3 wp = c + x*l.x*sz + y*l.y*sz*2.4 + z*l.z*len;
          vF = (1.0 - smoothstep(0.55, 1.0, age)) * step(0.0001, uT - aRnd.z*0.25); vK = aRnd.w;
          gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
      fragmentShader: `varying float vF; varying float vK; void main(){ vec3 col = vK > 0.5 ? vec3(0.25,1.0,0.7) : vec3(1.0,0.2,0.3); gl_FragColor = vec4(mix(col, vec3(1.0), 0.3)*0.95*vF, 1.0); }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, count); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
    (this.mesh as unknown as { count: number }).count = count; (this.geo as THREE.InstancedBufferGeometry).instanceCount = count;
  }
  burst(at: V) { this.mat.uniforms.uO.value.copy(at); this.mesh.visible = true; }
  set(t: number, life = 3.2) { this.mat.uniforms.uT.value = t; this.mat.uniforms.uLife.value = life; if (t > life + 0.3) this.mesh.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.base.dispose(); this.mat.dispose(); }
}

/* ------------------------------------------------------------------------------------------------ ground fissure */
export class Fissure {
  readonly mesh: THREE.Mesh; private mat: THREE.ShaderMaterial; private chasm: THREE.Mesh; private cmat: THREE.ShaderMaterial;
  constructor(uT: THREE.IUniform, at: V, axis: V) {
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uT, uK: { value: 0 }, uA: { value: 1 }, uR: { value: 30 } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec3 vP; uniform float uT, uK, uA, uR;
        void main(){ vec2 q = vP.xy; float r = length(q), a = atan(q.y,q.x);
          float reveal = uK*uR; float jag = (fbm(q*0.35) - 0.5)*7.0;
          float front = smoothstep(reveal + 0.5, reveal - 2.5, r + jag);
          vec2 g = q*0.34; vec2 id = floor(g), fd = fract(g); float d1 = 9.0, d2 = 9.0;
          for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 o = vec2(float(i),float(j)); vec2 pt = vec2(h21(id+o), h21(id+o+17.3)); float dd = length(o + pt - fd); if (dd<d1){ d2=d1; d1=dd; } else if (dd<d2) d2=dd; }
          float edge = d2 - d1; float w = 0.07 + 0.09*(1.0 - r/uR) + 0.05*uK;
          float crack = smoothstep(w, 0.0, edge) * front;
          float split = sin(a + r*0.13 - uT*0.7);
          vec3 jade = vec3(0.1,1.0,0.62), blood = vec3(1.0,0.12,0.2); vec3 hot = split > 0.0 ? jade : blood;
          float scorch = smoothstep(reveal*0.9, reveal*0.1, r) * front * 0.55;
          vec3 col = hot*(1.3 + 1.7*fbm(q*1.2 + uT)) * crack + vec3(0.0);
          float alpha = max(crack, scorch) * uA;
          gl_FragColor = vec4(mix(vec3(0.0,0.0,0.01), col, step(0.01,crack)), alpha); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(30, 72), this.mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.set(at.x, 0.14, at.z); this.mesh.renderOrder = 2; this.mesh.visible = false;
    // the great chasm: a long ribbon cleaved along the fight axis
    this.cmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { uT, uK: { value: 0 }, uA: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT, uK, uA;
        void main(){ float x = vUv.x*2.0 - 1.0; float y = vUv.y*2.0 - 1.0;
          float wob = (fbm(vec2(x*5.0, 3.0)) - 0.5)*0.5;
          float hw = (1.0 - pow(abs(x), 2.6)) * (0.18 + 0.12*sin(x*9.0)) ;
          float reach = smoothstep(uK, uK - 0.25, abs(x));
          float d = abs(y + wob) / max(hw, 0.001);
          float core = smoothstep(1.0, 0.82, d); float rim = smoothstep(1.0, 0.9, d) - smoothstep(0.86, 0.6, d);
          float left = step(0.0, x);
          vec3 hot = mix(vec3(1.0,0.12,0.2), vec3(0.1,1.0,0.62), left);
          vec3 col = vec3(0.0) + hot*rim*3.0 + hot*0.4*core*(0.5 + 0.5*fbm(vec2(x*8.0 - uT*3.0, y*3.0)));
          gl_FragColor = vec4(col, core*reach*uA); }`,
    });
    this.chasm = new THREE.Mesh(new THREE.PlaneGeometry(62, 9), this.cmat); this.chasm.rotation.x = -Math.PI / 2; this.chasm.rotation.z = Math.atan2(axis.z, axis.x) * -1 + Math.PI;
    this.chasm.rotation.order = 'YXZ'; this.chasm.rotation.set(-Math.PI / 2, 0, 0); this.chasm.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.atan2(-axis.z, axis.x));
    this.chasm.position.set(at.x, 0.17, at.z); this.chasm.renderOrder = 3; this.chasm.visible = false;
    this.mesh.add(new THREE.Object3D());
  }
  attach(parent: THREE.Object3D) { parent.add(this.mesh, this.chasm); }
  set(k: number, alpha: number) { this.mat.uniforms.uK.value = k; this.mat.uniforms.uA.value = alpha; this.cmat.uniforms.uK.value = clamp(k * 1.4, 0, 1); this.cmat.uniforms.uA.value = alpha; this.mesh.visible = this.chasm.visible = k > 0.001 && alpha > 0.002; }
  dispose() { this.mesh.removeFromParent(); this.chasm.removeFromParent(); this.mesh.geometry.dispose(); this.chasm.geometry.dispose(); this.mat.dispose(); this.cmat.dispose(); }
}
void smooth;
