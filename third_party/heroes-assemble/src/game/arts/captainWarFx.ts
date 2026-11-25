import * as THREE from 'three';
import type { Game } from '../game';
import type { ArtVFX } from './vfx';

/**
 * Captain War · R — technical-art toolkit.
 * Every primitive is a hard-edged, banded shader (no soft sprites) so the 3D pixel-art look
 * stays crisp: solid colour steps, no additive glow carpets, bloom only comes from small emissive cores.
 *   windArc    tapered comet arc (wind cut / energy halo)           sonicRing  Mach ring with trailing echo
 *   dome       latitude/longitude banded kinetic shell              cone       Mach / eruption cone, scrolling fronts
 *   rays       flat star rays that sweep over the floor             bar        persistent light chord (pentagram)
 *   sparks     CPU-simulated stretched metal sparks that bounce     trail      3 helix ribbons + straight core
 *   shield     the real concentric-ring Thiên Thuẫn prop with halos
 */
export const PAL = { steel: 0xdfe9ee, army: 0x2c6a45, emerald: 0x22e0a6, deep: 0x0e7a5a, white: 0xffffff, gold: 0xffc83a, blue: 0x39a9ff, ink: 0x07161a };
const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

const VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const HEAD = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vW; uniform float uA;\n`;
function sm(fs: string, u: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: HEAD + fs, uniforms: { uA: { value: 0 }, ...u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
}
const C = (c: number, m = 1) => new THREE.Color(c).multiplyScalar(m);
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** ease used for every expanding wave: fast front that decelerates like a real blast front */
const blast = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 2.6);

export class CaptainFX {
  constructor(readonly g: Game, readonly vfx: ArtVFX) {}
  private add(o: THREE.Object3D, life: number, upd: (k: number, dt: number) => void, delay = 0) { this.vfx.attach(o, life, upd, delay); return o; }
  private get tu() { return this.g.fx.timeU; }

  // ------------------------------------------------------------------ wind cut arc
  windArc(at: THREE.Vector3, normal: THREE.Vector3, radius: number, start: number, len: number, life: number, c1 = PAL.emerald, c2 = PAL.white, o: { width?: number; delay?: number; roll?: number } = {}) {
    const m = sm(`uniform vec3 uC1,uC2; uniform float uStart,uLen,uW;
      void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x);
        float head=uStart+uLen*clamp(uA*1.8,0.0,1.0);
        float d=mod(head-ang+12.56637,6.28318); if(d>uLen) discard;
        float t=1.0-d/uLen; float w=uW*pow(t,1.15)*(1.0-smoothstep(0.94,1.0,t));
        float dr=abs(r-0.86); if(dr>w) discard;
        float fade=1.0-smoothstep(0.6,1.0,uA); if(fade<0.1) discard;
        float core=step(dr,w*0.4)*step(0.3,t);
        vec3 c = core>0.5 ? vec3(1.0) : (t>0.55 ? uC1 : uC2);
        gl_FragColor=vec4(c,1.0); }`,
    { uC1: { value: C(c1) }, uC2: { value: C(c2, 0.55) }, uStart: { value: start }, uLen: { value: len }, uW: { value: o.width ?? 0.09 } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(Z, normal.clone().normalize()); mesh.rotateZ(o.roll ?? 0);
    mesh.scale.setScalar(radius / 0.86); mesh.frustumCulled = false;
    return this.add(mesh, life, (k) => { m.uniforms.uA.value = 1 - k; }, o.delay ?? 0);
  }

  // ------------------------------------------------------------------ sonic boom ring
  sonicRing(at: THREE.Vector3, normal: THREE.Vector3, r1: number, life = 0.45, c1 = PAL.white, delay = 0) {
    const m = sm(`uniform vec3 uC1;
      void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p);
        float e=1.0-pow(1.0-clamp(uA,0.0,1.0),2.6); float R=mix(0.12,0.97,e); float th=mix(0.034,0.010,uA);
        float d=abs(r-R); float d2=abs(r-R*0.82);
        float ring=step(d,th); float echo=step(d2,th*0.5)*step(0.12,uA);
        if(max(ring,echo)<0.5) discard;
        float fade=1.0-smoothstep(0.55,1.0,uA); if(fade<0.12) discard;
        vec3 c = step(d,th*0.42)>0.5 ? vec3(1.0) : uC1; gl_FragColor=vec4(c,1.0); }`, { uC1: { value: C(c1) } });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
    mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(Z, normal.clone().normalize()); mesh.scale.setScalar(r1); mesh.frustumCulled = false;
    return this.add(mesh, life, (k) => { m.uniforms.uA.value = 1 - k; }, delay);
  }

  // ------------------------------------------------------------------ kinetic dome (spherical shock)
  dome(at: THREE.Vector3, r1: number, life: number, c1 = PAL.emerald, c2 = PAL.white, delay = 0) {
    const m = sm(`uniform vec3 uC1,uC2,uCen;
      void main(){ float f=1.0-abs(dot(normalize(vN),normalize(vV))); vec3 q=normalize(vW-uCen);
        float rim=step(0.56,f); float lat=step(0.9,fract(q.y*6.0-uA*2.5))*step(0.18,f);
        float mer=step(0.93,fract(atan(q.z,q.x)*0.477465*3.0+uA*0.6))*step(0.3,f);
        float a=max(rim,max(lat,mer*0.8)); float fade=(1.0-uA)*(1.0-uA);
        float alpha = a>0.5 ? clamp(fade*2.0,0.0,1.0) : 0.1*fade; if(alpha<0.04) discard;
        vec3 c = rim>0.5 ? uC1 : (lat>0.5 ? uC2 : uC1*0.7); gl_FragColor=vec4(c,alpha); }`,
    { uC1: { value: C(c1) }, uC2: { value: C(c2) }, uCen: { value: at.clone() } });
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m);
    mesh.position.copy(at); mesh.frustumCulled = false;
    return this.add(mesh, life, (k) => { const u = 1 - k; m.uniforms.uA.value = u; mesh.scale.setScalar(Math.max(0.05, r1 * blast(u))); }, delay);
  }

  // ------------------------------------------------------------------ Mach / eruption cone (apex at `at`, opens opposite to `dir`)
  cone(at: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, life: number, c1 = PAL.white, c2 = PAL.emerald, delay = 0) {
    const m = sm(`uniform vec3 uC1,uC2;
      void main(){ float s=1.0-vUv.y; float bands=step(0.72,fract(s*4.0-uA*3.2)); float rim=step(0.9,s);
        float fade=(1.0-uA); float a=max(bands*0.85,rim); if(a<0.5||fade<0.12) discard;
        vec3 c = rim>0.5 ? uC1 : mix(uC2,uC1,step(0.5,s)); gl_FragColor=vec4(c,1.0); }`, { uC1: { value: C(c1) }, uC2: { value: C(c2) } });
    const geo = new THREE.ConeGeometry(1, 1, 40, 1, true); geo.rotateX(Math.PI / 2); geo.translate(0, 0, -0.5);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(at); mesh.quaternion.setFromUnitVectors(Z, dir.clone().normalize()); mesh.frustumCulled = false;
    return this.add(mesh, life, (k) => { const u = 1 - k; m.uniforms.uA.value = u; const e = Math.max(0.01, blast(u)); mesh.scale.set(r * e, r * e, len * e); }, delay);
  }

  // ------------------------------------------------------------------ flat star rays on the floor
  rays(at: THREE.Vector3, n: number, len: number, life: number, c1 = PAL.emerald, c2 = PAL.white, rot = -Math.PI / 2, delay = 0) {
    const P: number[] = [], U: number[] = [], I: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), px = -dz * 0.55, pz = dx * 0.55, b = P.length / 3;
      P.push(px, 0, pz, -px, 0, -pz, dx * len, 0, dz * len); U.push(0, 0, 0, 1, 1, 0.5); I.push(b, b + 1, b + 2);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, j) => (j % 3 === 1 ? 1 : 0)), 3));
    const m = sm(`uniform vec3 uC1,uC2;
      void main(){ float e=1.0-pow(1.0-clamp(uA*1.6,0.0,1.0),2.4); if(vUv.x>e) discard; float f=1.0-smoothstep(0.55,1.0,uA); if(f<0.1) discard;
        float band=step(0.55,fract(vUv.x*5.0-uA*4.0)); vec3 c = vUv.x<0.18 ? vec3(1.0) : (band>0.5 ? uC2 : uC1); gl_FragColor=vec4(c,1.0); }`,
    { uC1: { value: C(c1) }, uC2: { value: C(c2) } });
    const mesh = new THREE.Mesh(geo, m); mesh.position.copy(at).setY(Math.max(0.1, at.y + 0.1)); mesh.frustumCulled = false;
    return this.add(mesh, life, (k) => { m.uniforms.uA.value = 1 - k; }, delay);
  }

  // ------------------------------------------------------------------ persistent light chord (pentagram edge)
  bar(a: THREE.Vector3, b: THREE.Vector3, r = 0.15) {
    const g = new THREE.Group();
    const geoO = new THREE.CylinderGeometry(r, r, 1, 6, 1, true), geoI = new THREE.CylinderGeometry(r * 0.38, r * 0.38, 1, 4, 1, true);
    const mo = new THREE.MeshBasicMaterial({ color: C(PAL.emerald), transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    const mi = new THREE.MeshBasicMaterial({ color: C(PAL.white), depthWrite: false, fog: false, transparent: true });
    g.add(new THREE.Mesh(geoO, mo), new THREE.Mesh(geoI, mi));
    const dir = b.clone().sub(a), len = dir.length(); dir.normalize();
    g.quaternion.setFromUnitVectors(Y, dir);
    const set = (p: number, op: number) => { const l = Math.max(0.001, len * p); g.scale.set(1, l, 1); g.position.copy(a).addScaledVector(dir, l / 2); mo.opacity = 0.72 * op; mi.opacity = op; g.visible = op > 0.02 && p > 0.01; };
    set(0, 1);
    return { obj: g, set };
  }

  // ------------------------------------------------------------------ stretched metal sparks (bounce on the floor)
  sparks(at: THREE.Vector3, dir: THREE.Vector3 | null, n: number, speed: number, cone = 0.9, o: { size?: number; life?: number; gravity?: number; cold?: boolean; drag?: number } = {}) {
    const life = o.life ?? 0.8, grav = o.gravity ?? 22, drag = o.drag ?? 0.6, size = o.size ?? 0.09;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), lf = new Float32Array(n), mx = new Float32Array(n);
    const d = dir ? dir.clone().normalize() : null;
    const t1 = d ? new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : Y).normalize() : null, t2 = d && t1 ? new THREE.Vector3().crossVectors(d, t1) : null;
    for (let i = 0; i < n; i++) {
      pos[i * 3] = at.x; pos[i * 3 + 1] = at.y; pos[i * 3 + 2] = at.z;
      const v = new THREE.Vector3();
      if (d && t1 && t2) { const c = cone * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2; v.copy(d).multiplyScalar(Math.cos(c)).addScaledVector(t1, Math.sin(c) * Math.cos(a)).addScaledVector(t2, Math.sin(c) * Math.sin(a)); }
      else v.set(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).normalize();
      v.multiplyScalar(speed * rnd(0.35, 1));
      vel[i * 3] = v.x; vel[i * 3 + 1] = v.y; vel[i * 3 + 2] = v.z; mx[i] = lf[i] = life * rnd(0.55, 1);
    }
    const P = new Float32Array(n * 12), AG = new Float32Array(n * 4), SD = new Float32Array(n * 4), IDX = new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) { SD.set([1, -1, 0.28, -0.28], i * 4); IDX.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aAge', new THREE.BufferAttribute(AG, 1)); geo.setAttribute('aSide', new THREE.BufferAttribute(SD, 1)); geo.setIndex(new THREE.BufferAttribute(IDX, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: `attribute float aAge; attribute float aSide; varying float vAge; void main(){ vAge=aAge; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uCold; varying float vAge;
        void main(){ if(vAge>=1.0) discard; vec3 c;
          if(uCold<0.5){ c = vAge<0.14 ? vec3(1.0,1.0,0.9) : vAge<0.45 ? vec3(1.0,0.8,0.28) : vAge<0.75 ? vec3(1.0,0.46,0.14) : vec3(0.5,0.16,0.09); }
          else { c = vAge<0.14 ? vec3(1.0) : vAge<0.45 ? vec3(0.45,1.0,0.85) : vAge<0.75 ? vec3(0.2,0.65,1.0) : vec3(0.1,0.25,0.55); }
          gl_FragColor=vec4(c,1.0); }`,
      uniforms: { uCold: { value: o.cold ? 1 : 0 } }, side: THREE.DoubleSide, depthWrite: false, fog: false,
    });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false;
    const cam = this.g.camera.position, p = new THREE.Vector3(), v = new THREE.Vector3(), tail = new THREE.Vector3(), side = new THREE.Vector3(), toCam = new THREE.Vector3();
    const upd = (_k: number, dt: number) => {
      for (let i = 0; i < n; i++) {
        if (lf[i] <= 0) { P.fill(0, i * 12, i * 12 + 12); AG[i * 4] = AG[i * 4 + 1] = AG[i * 4 + 2] = AG[i * 4 + 3] = 1; continue; }
        lf[i] -= dt; p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); v.set(vel[i * 3], vel[i * 3 + 1], vel[i * 3 + 2]);
        v.y -= grav * dt; v.multiplyScalar(Math.max(0, 1 - drag * dt)); p.addScaledVector(v, dt);
        if (p.y < 0.06 && v.y < 0) { p.y = 0.06; v.y *= -0.4; v.x *= 0.78; v.z *= 0.78; }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; vel[i * 3] = v.x; vel[i * 3 + 1] = v.y; vel[i * 3 + 2] = v.z;
        const age = 1 - Math.max(0, lf[i]) / mx[i], sp = v.length() + 0.001, L = Math.min(1.1, Math.max(0.1, sp * 0.045));
        tail.copy(p).addScaledVector(v, -L / sp); toCam.copy(cam).sub(p); side.crossVectors(v, toCam).normalize().multiplyScalar(size * (1 - age * 0.5));
        P.set([p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z, tail.x + side.x * 0.3, tail.y + side.y * 0.3, tail.z + side.z * 0.3, tail.x - side.x * 0.3, tail.y - side.y * 0.3, tail.z - side.z * 0.3], i * 12);
        AG[i * 4] = AG[i * 4 + 1] = AG[i * 4 + 2] = AG[i * 4 + 3] = age;
      }
      (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; (geo.attributes.aAge as THREE.BufferAttribute).needsUpdate = true;
    };
    upd(1, 0);
    return this.add(mesh, life + 0.15, upd);
  }

  // ------------------------------------------------------------------ the shield prop
  shield(scale: number) {
    const body = new THREE.Group();
    const std = (color: number, emi = 0, ei = 0, metal = 0.55, rough = 0.38) => new THREE.MeshStandardMaterial({ color, emissive: emi, emissiveIntensity: ei, metalness: metal, roughness: rough, flatShading: true });
    const cyl = (r: number, h: number, mat: THREE.Material, z: number, seg = 16) => {
      const gm = new THREE.CylinderGeometry(r, r, h, seg).toNonIndexed(); gm.computeVertexNormals(); gm.rotateX(Math.PI / 2);
      const me = new THREE.Mesh(gm, mat); me.position.z = z; body.add(me); return me;
    };
    cyl(1.0, 0.12, std(0x7f9299, 0, 0, 0.7, 0.45), -0.05);
    cyl(1.0, 0.17, std(PAL.steel, 0xaedbe6, 0.25, 0.85, 0.3), 0);
    cyl(0.86, 0.2, std(PAL.army, 0x0f4a2e, 0.35), 0.03);
    cyl(0.68, 0.24, std(0xf2f7f4, 0xffffff, 0.35, 0.3, 0.4), 0.05);
    cyl(0.57, 0.26, std(0x14b98a, PAL.emerald, 0.65, 0.3), 0.06);
    cyl(0.45, 0.28, std(0x2a86e8, PAL.blue, 0.7, 0.3), 0.07);
    cyl(0.31, 0.3, std(PAL.gold, 0xffa800, 0.55, 0.6), 0.08);
    const sh = new THREE.Shape(), R0 = 0.27, R1 = 0.11;
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R1 : R0; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }), std(0xffffff, 0xffffff, 0.7, 0.2)); star.position.z = 0.2; body.add(star);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, rv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), std(PAL.gold, 0x805000, 0.3, 0.8)); rv.position.set(Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0.1); rv.rotation.z = a; body.add(rv); }
    // tactical halo: three counter-rotating dashed rings (hard-edged)
    const halos: { m: THREE.ShaderMaterial; spd: number }[] = [];
    ([[1.34, PAL.emerald, 10, 1.6], [1.68, PAL.white, 14, -2.3], [2.06, PAL.gold, 6, 1.1]] as const).forEach(([rr, col, nn, spd]) => {
      const mat = sm(`uniform vec3 uC; uniform float uN,uSpin,uG;
        void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p); float ang=atan(p.y,p.x); float d=abs(r-0.9); if(d>0.034||uG<0.05) discard;
          if(step(0.42,fract((ang+uSpin)*uN/6.28318))<0.5) discard; gl_FragColor=vec4(step(d,0.011)>0.5?vec3(1.0):uC,uG); }`,
        { uC: { value: C(col) }, uN: { value: nn }, uSpin: { value: 0 }, uG: { value: 0 } });
      const me = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); me.scale.setScalar(rr / 0.9); me.position.z = 0.16; me.frustumCulled = false; body.add(me);
      halos.push({ m: mat, spd });
    });
    const q = new THREE.Quaternion(), qs = new THREE.Quaternion(), nrm = new THREE.Vector3(), toCam = new THREE.Vector3();
    let spinAcc = 0;
    const finish = (pos: THREE.Vector3, spinRate: number, dt: number, glow: number, sc: number) => {
      body.position.copy(pos); spinAcc += spinRate * dt; qs.setFromAxisAngle(Z, spinAcc); body.quaternion.copy(q).multiply(qs); body.scale.setScalar(sc);
      halos.forEach(h => { h.m.uniforms.uSpin.value = spinAcc * h.spd * 0.35; h.m.uniforms.uG.value = glow > 0.66 ? 1 : glow > 0.25 ? 0.7 : 0; });
    };
    return {
      body,
      /** face tilted toward the lens so the concentric rings always read; spins around the face normal */
      place: (pos: THREE.Vector3, dir: THREE.Vector3, spinRate: number, dt: number, glow: number, sc = scale) => {
        toCam.copy(this.g.camera.position).sub(pos).normalize();
        nrm.copy(dir).normalize().multiplyScalar(0.45).addScaledVector(toCam, 0.95).normalize(); q.setFromUnitVectors(Z, nrm);
        finish(pos, spinRate, dt, glow, sc);
      },
      /** explicit face normal (dive / embedded in the floor) */
      placeN: (pos: THREE.Vector3, normal: THREE.Vector3, spinRate: number, dt: number, glow: number, sc = scale) => {
        q.setFromUnitVectors(Z, normal.clone().normalize()); finish(pos, spinRate, dt, glow, sc);
      },
    };
  }

  // ------------------------------------------------------------------ helix light trail
  trail(root: THREE.Object3D) {
    const N = 42, hist: THREE.Vector3[] = []; let primed = false;
    const cfg = [
      { ph: 0, dir: 1, r: 1.0, w: 0.15, col: PAL.emerald, stripe: 1 }, { ph: 2.094, dir: 1, r: 1.0, w: 0.14, col: PAL.blue, stripe: 1 },
      { ph: 4.188, dir: 1, r: 1.0, w: 0.13, col: PAL.gold, stripe: 1 }, { ph: 0, dir: 0, r: 0, w: 0.13, col: PAL.white, stripe: 0 },
    ];
    const rib = cfg.map(c => {
      const P = new Float32Array(N * 6), U = new Float32Array(N * 4), I: number[] = [];
      for (let i = 0; i < N; i++) { U.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); geo.setIndex(I);
      const m = sm(`uniform vec3 uC; uniform float uStripe; uniform float uT;
        void main(){ float e=abs(vUv.y*2.0-1.0); float w=1.0-vUv.x; if(e>mix(0.25,1.0,w)) discard;
          if(uStripe>0.5 && step(0.2,fract(vUv.x*26.0-uT*9.0))<0.5) discard;
          float b=floor(clamp(vUv.x*3.0,0.0,2.99)); vec3 c = b<1.0 ? mix(uC,vec3(1.0),0.65) : b<2.0 ? uC : uC*0.55;
          if(uStripe<0.5) c = e<0.4 ? vec3(1.0) : mix(vec3(1.0),uC,vUv.x);
          gl_FragColor=vec4(c,1.0); }`, { uC: { value: C(c.col) }, uStripe: { value: c.stripe }, uT: this.tu });
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; root.add(mesh);
      return { geo, P };
    });
    const T = new THREE.Vector3(), N1 = new THREE.Vector3(), N2 = new THREE.Vector3(), pt = new THREE.Vector3(), side = new THREE.Vector3(), toCam = new THREE.Vector3(), lastT = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
    return {
      push: (p: THREE.Vector3) => { if (!primed) { for (let i = 0; i < N; i++) hist.push(p.clone()); primed = true; } else { const l = hist.pop()!; l.copy(p); hist.unshift(l); } },
      update: (time: number, rad: number, wid: number) => {
        if (!primed) return; const cam = this.g.camera.position;
        for (let i = 0; i < N; i++) {
          const a = hist[Math.max(0, i - 1)], b = hist[Math.min(N - 1, i + 1)]; T.copy(b).sub(a); if (T.lengthSq() < 1e-8) T.copy(lastT); else { T.normalize(); lastT.copy(T); }
          N1.crossVectors(T, Math.abs(T.y) > 0.95 ? X : Y).normalize(); N2.crossVectors(T, N1);
          const age = i / (N - 1);
          cfg.forEach((c, j) => {
            const th = c.ph + age * 5.2 * c.dir + time * 15 * c.dir, rr = c.r * rad * Math.pow(1 - age, 0.75);
            pt.copy(hist[i]).addScaledVector(N1, Math.cos(th) * rr).addScaledVector(N2, Math.sin(th) * rr);
            toCam.copy(cam).sub(pt); side.crossVectors(T, toCam).normalize().multiplyScalar(c.w * wid * Math.pow(1 - age, 0.6));
            rib[j].P.set([pt.x + side.x, pt.y + side.y, pt.z + side.z, pt.x - side.x, pt.y - side.y, pt.z - side.z], i * 6);
          });
        }
        rib.forEach(r => { (r.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; });
      },
    };
  }
}
