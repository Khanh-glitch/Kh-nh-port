import * as THREE from 'three';

/**
 * TRUE SCREEN-SPACE SPATIAL SLICER
 *
 * 1. `arm(cuts)` — the next composed frame is also written into a render target (Render-to-Texture).
 * 2. Every cut is a real world-space plane (eye, A, B): the blade path A→B seen from the match camera.
 *    Projected, each plane is a straight line on screen; on the arena floor it is a crack line.
 * 3. The screen rectangle is split with those lines (convex half-plane clipping) into 5-7 polygons.
 * 4. Each polygon becomes a flat 3D mesh carrying the captured frame in its own UVs, so at rest the
 *    overlay is pixel-identical to the live frame. The pieces then slide, open and parallax in true 3D
 *    in front of a glowing void rift while a separate perspective camera pulls back.
 * 5. `release()` disposes the RT, geometry, materials and camera state; PostFX resumes drawing the world.
 */

export interface SliceCut { a: THREE.Vector3; b: THREE.Vector3; hue: 0 | 1 | 2 | 3 }
export interface GroundLine { p: THREE.Vector3; d: THREE.Vector3; hue: 0 | 1 | 2 | 3 }
export interface SlicePose {
  /** 0 closed → 1 fully slid apart */
  open: number;
  /** camera dolly distance added behind the plane stack */
  pull: number;
  /** camera orbit (rad) for 3D parallax */
  yaw: number;
  pitch: number;
  /** unit-less tremor while the planes hang apart */
  tremor: number;
  time: number;
  /** scales every plane's slide/z-offset; 1 for the 3-cut Song Kiếm, ~0.35 for nine planes */
  spread?: number;
}

interface Pt { x: number; y: number; tag: number }
interface Cell { poly: Pt[]; sign: number[]; cx: number; cy: number }
interface Line { px: number; py: number; dx: number; dy: number; hue: 0 | 1 | 2 | 3 }
interface Piece { group: THREE.Group; sign: number[]; mat: THREE.ShaderMaterial; base: THREE.Vector2 }

const PLANE_D = 10;
const HUE = [new THREE.Color(0.25, 1.0, 0.55), new THREE.Color(0.78, 0.28, 1.0), new THREE.Color(1.0, 0.16, 0.25), new THREE.Color(0.95, 0.78, 1.0)];

const PIECE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const PIECE_FS = `uniform sampler2D tMap; uniform float uDim; uniform float uFlash; varying vec2 vUv;
void main(){ vec3 c = texture2D(tMap, vUv).rgb; c *= (1. - uDim); c += uFlash; gl_FragColor = vec4(c, 1.); }`;
const EDGE_VS = `attribute vec3 hue; attribute vec2 glow; varying vec3 vH; varying vec2 vG; void main(){ vH = hue; vG = glow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const EDGE_FS = `uniform float uOpen; uniform float uTime; varying vec3 vH; varying vec2 vG;
void main(){ float a = vG.x; float flick = .85 + .15 * sin(uTime * 38. + vG.y * 20.);
  vec3 c = vH * (a * a * 2.4) * flick + vec3(1.) * vG.y * 1.6; gl_FragColor = vec4(c * smoothstep(0., .08, uOpen), 1.); }`;
const VOID_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const VOID_FS = `uniform float uT; uniform float uOpen; uniform float uAspect; uniform vec4 uL[9]; uniform vec3 uC[9]; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
void main(){
  vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.);
  vec3 col = vec3(.004, 0., .012);
  float fog = n(p * 2.2 + vec2(uT * .25, 0.)) * .6 + n(p * 5. + vec2(-uT * .4, uT * .2)) * .4;
  col += vec3(.05, .0, .13) * fog * uOpen;
  for (int i = 0; i < 9; i++) {
    vec2 d = uL[i].zw; if (dot(d, d) < .1) continue;
    vec2 q = p - uL[i].xy; float dist = abs(d.x * q.y - d.y * q.x); float along = dot(q, d);
    float w = .06 + .05 * n(vec2(along * 5. + uT * 3., float(i) * 7.));
    float g = exp(-dist / w) * (.55 + .45 * n(vec2(along * 11. - uT * 6., float(i))));
    col += uC[i] * (g * 1.35 + exp(-dist * 52.) * 3.2) * uOpen;
  }
  float st = step(.9965, h(floor(p * 90.) + floor(uT * 6.))); col += vec3(.7, .5, 1.) * st * uOpen;
  gl_FragColor = vec4(col, 1.);
}`;

export class SpatialSlicer {
  armed = false;
  live = false;
  /** world-space crack lines for the arena floor, valid after capture */
  ground: GroundLine[] = [];
  pieceCount = 0;
  private cuts: SliceCut[] = [];
  private rt: THREE.WebGLRenderTarget | null = null;
  private scene: THREE.Scene | null = null;
  private cam: THREE.PerspectiveCamera | null = null;
  private pieces: Piece[] = [];
  private lines: Line[] = [];
  private voidMat: THREE.ShaderMaterial | null = null;
  private edgeMats: THREE.ShaderMaterial[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private halfH = 1; private aspect = 1;

  arm(cuts: SliceCut[]) { this.release(); this.cuts = cuts; this.armed = true; }

  /** called by PostFX right before the final composite pass of the armed frame */
  captureTarget(w: number, h: number): THREE.WebGLRenderTarget {
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
      this.rt.texture.colorSpace = THREE.NoColorSpace;
    }
    return this.rt;
  }

  /** called after the capture pass; the match camera matrices are current */
  build(camera: THREE.PerspectiveCamera) {
    this.armed = false;
    if (!this.rt) return;
    const cuts = this.cuts; this.cuts = [];
    const aspect = this.aspect = this.rt.width / this.rt.height;
    this.halfH = PLANE_D * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    camera.updateMatrixWorld(true);
    const eye = camera.getWorldPosition(new THREE.Vector3());
    // ---- cuts → screen lines (aspect-corrected NDC) + floor lines
    this.lines = []; this.ground = [];
    for (const c of cuts) {
      const pa = c.a.clone().project(camera), pb = c.b.clone().project(camera);
      const ax = pa.x * aspect, ay = pa.y, bx = pb.x * aspect, by = pb.y;
      const len = Math.hypot(bx - ax, by - ay);
      if (len < 1e-4) continue;
      this.lines.push({ px: ax, py: ay, dx: (bx - ax) / len, dy: (by - ay) / len, hue: c.hue });
      const n = new THREE.Vector3().crossVectors(c.a.clone().sub(eye), c.b.clone().sub(eye)).normalize();
      const q = n.x * n.x + n.z * n.z;
      if (q > 1e-5) {
        const k = n.dot(eye) / q;
        this.ground.push({ p: new THREE.Vector3(n.x * k, 0.08, n.z * k), d: new THREE.Vector3(n.z, 0, -n.x).normalize(), hue: c.hue });
      }
    }
    // ---- BSP-style split of the screen rectangle
    let cells: Cell[] = [{ poly: [{ x: -aspect, y: -1, tag: -1 }, { x: aspect, y: -1, tag: -1 }, { x: aspect, y: 1, tag: -1 }, { x: -aspect, y: 1, tag: -1 }], sign: [], cx: 0, cy: 0 }];
    this.lines.forEach((L, k) => {
      const next: Cell[] = [];
      for (const cell of cells) {
        for (const side of [1, -1]) {
          const poly = clip(cell.poly, L, side, k);
          if (poly && area(poly) > 0.004) next.push({ poly, sign: [...cell.sign, side], cx: 0, cy: 0 });
        }
      }
      cells = next;
    });
    for (const c of cells) {
      let sx = 0, sy = 0; for (const p of c.poly) { sx += p.x; sy += p.y; }
      c.cx = sx / c.poly.length; c.cy = sy / c.poly.length;
    }
    this.pieceCount = cells.length;
    // ---- 3D scene
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(camera.fov, aspect, 0.1, 120);
    this.cam.position.set(0, 0, PLANE_D);
    const map = this.rt.texture, H = this.halfH;
    this.pieces = [];
    for (const cell of cells) {
      // Sutherland–Hodgman keeps the rectangle's CCW winding, so edge i→i+1 owns tag[i].
      const pts = cell.poly.map(p => ({ x: p.x - cell.cx, y: p.y - cell.cy, tag: p.tag }));
      const pos: number[] = [], uv: number[] = [];
      for (const p of pts) { pos.push(p.x * H, p.y * H, 0); uv.push((p.x + cell.cx) / aspect * 0.5 + 0.5, (p.y + cell.cy) * 0.5 + 0.5); }
      const idx: number[] = []; for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({ vertexShader: PIECE_VS, fragmentShader: PIECE_FS, uniforms: { tMap: { value: map }, uDim: { value: 0 }, uFlash: { value: 0 } }, side: THREE.DoubleSide });
      const group = new THREE.Group(); group.add(new THREE.Mesh(geo, mat));
      this.geos.push(geo);
      // glowing cut edges (inset ribbons, hot core)
      const ep: number[] = [], eh: number[] = [], eg: number[] = [], ei: number[] = [];
      const quad = (a: Pt, b: Pt, nx: number, ny: number, w: number, a0: number, a1: number, core: number, col: THREE.Color) => {
        const o = ep.length / 3;
        for (const [x, y, al] of [[a.x, a.y, a0], [b.x, b.y, a0], [b.x + nx * w, b.y + ny * w, a1], [a.x + nx * w, a.y + ny * w, a1]] as number[][]) {
          ep.push(x * H, y * H, 0.012); eh.push(col.r, col.g, col.b); eg.push(al, core);
        }
        ei.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length], tag = a.tag;
        if (tag < 0) continue;
        const ex = b.x - a.x, ey = b.y - a.y, el = Math.hypot(ex, ey) || 1, nx = -ey / el, ny = ex / el; // inward for CCW
        const col = HUE[this.lines[tag]?.hue ?? 0];
        quad(a, b, nx, ny, 0.075, 1, 0, 0, col);
        quad(a, b, nx, ny, 0.007, 1, 1, 1, col);
      }
      if (ei.length) {
        const eGeo = new THREE.BufferGeometry();
        eGeo.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); eGeo.setAttribute('hue', new THREE.Float32BufferAttribute(eh, 3)); eGeo.setAttribute('glow', new THREE.Float32BufferAttribute(eg, 2)); eGeo.setIndex(ei);
        const eMat = new THREE.ShaderMaterial({ vertexShader: EDGE_VS, fragmentShader: EDGE_FS, uniforms: { uOpen: { value: 0 }, uTime: { value: 0 } }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide });
        group.add(new THREE.Mesh(eGeo, eMat)); this.geos.push(eGeo); this.edgeMats.push(eMat);
      }
      group.position.set(cell.cx * H, cell.cy * H, 0);
      this.scene.add(group);
      this.pieces.push({ group, sign: cell.sign, mat, base: new THREE.Vector2(cell.cx * H, cell.cy * H) });
    }
    // ---- the void behind the planes
    const back = 4, sc = (PLANE_D + back) / PLANE_D;
    const vGeo = new THREE.PlaneGeometry(2 * aspect * H * sc, 2 * H * sc); this.geos.push(vGeo);
    const uL = Array.from({ length: 9 }, (_, i) => { const L = this.lines[i]; return new THREE.Vector4(L ? L.px : 0, L ? L.py : 0, L ? L.dx : 0, L ? L.dy : 0); });
    const uC = Array.from({ length: 9 }, (_, i) => { const L = this.lines[i]; const c = HUE[L ? L.hue : 0]; return new THREE.Vector3(c.r, c.g, c.b); });
    this.voidMat = new THREE.ShaderMaterial({ vertexShader: VOID_VS, fragmentShader: VOID_FS, uniforms: { uT: { value: 0 }, uOpen: { value: 0 }, uAspect: { value: aspect }, uL: { value: uL }, uC: { value: uC } } });
    const v = new THREE.Mesh(vGeo, this.voidMat); v.position.z = -back; this.scene.add(v);
    this.live = true;
  }

  /** drive the planes: open 0→1 slides them along their cuts and pulls the camera back */
  pose(p: SlicePose) {
    if (!this.live || !this.cam) return;
    const H = this.halfH, nL = this.lines.length;
    const e = p.open, sp = p.spread ?? 1;
    this.pieces.forEach((pc, i) => {
      let ox = 0, oy = 0, oz = 0, rot = 0, tx = 0, ty = 0;
      for (let k = 0; k < nL; k++) {
        const L = this.lines[k], s = pc.sign[k] ?? 0, nx = -L.dy, ny = L.dx, par = k % 2 ? -1 : 1;
        ox += s * (L.dx * 0.34 * par + nx * 0.05) * e * sp; oy += s * (L.dy * 0.34 * par + ny * 0.05) * e * sp;
        oz += s * par * 1.05 * e * sp; rot += s * par * 0.018 * e * sp;
        tx += s * L.dx * 0.05; ty += s * L.dy * 0.05;
      }
      const tr = p.tremor, ph = p.time * 47 + i * 3.1;
      pc.group.position.set(pc.base.x + (ox + Math.sin(ph) * 0.004 * tr) * H, pc.base.y + (oy + Math.cos(ph * 1.3) * 0.004 * tr) * H, oz);
      pc.group.rotation.set(-ty * e * 0.9 + Math.sin(ph) * 0.0015 * tr, tx * e * 0.9, rot);
      pc.mat.uniforms.uDim.value = Math.min(0.5, Math.abs(oz) * 0.03 + e * 0.05);
    });
    const dist = PLANE_D + p.pull;
    this.cam.position.set(Math.sin(p.yaw) * Math.cos(p.pitch) * dist, Math.sin(p.pitch) * dist, Math.cos(p.yaw) * Math.cos(p.pitch) * dist);
    this.cam.lookAt(0, 0, 0);
    const vm = this.voidMat!.uniforms; vm.uT.value = p.time; vm.uOpen.value = Math.min(1, e * 1.6);
    for (const m of this.edgeMats) { m.uniforms.uOpen.value = Math.min(1, e * 4); m.uniforms.uTime.value = p.time; }
  }

  flash(a: number) { for (const p of this.pieces) p.mat.uniforms.uFlash.value = a; }

  /** replaces the world pass while the planes are alive */
  draw(r: THREE.WebGLRenderer) {
    if (!this.live || !this.scene || !this.cam) return;
    const prev = r.getRenderTarget();
    r.setRenderTarget(null); r.clear(); r.render(this.scene, this.cam);
    r.setRenderTarget(prev);
  }

  release() {
    this.armed = false; this.live = false; this.cuts = [];
    this.scene?.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.material) (m.material as THREE.Material).dispose(); });
    for (const g of this.geos) g.dispose();
    this.geos = []; this.pieces = []; this.edgeMats = []; this.lines = []; this.ground = [];
    this.voidMat?.dispose(); this.voidMat = null;
    this.scene?.clear(); this.scene = null; this.cam = null;
    this.rt?.dispose(); this.rt = null; this.pieceCount = 0;
  }
}

// ---------------------------------------------------------------- polygon helpers
function area(poly: { x: number; y: number }[]) {
  let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p.x * q.y - q.x * p.y; }
  return Math.abs(a / 2);
}
/** Sutherland–Hodgman against one infinite line; the new edge is tagged with the cut index */
function clip(poly: Pt[], L: Line, side: number, tag: number): Pt[] | null {
  const sd = (p: Pt) => (L.dx * (p.y - L.py) - L.dy * (p.x - L.px)) * side;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = sd(a), sb = sd(b), ina = sa >= 0, inb = sb >= 0;
    if (ina) out.push({ x: a.x, y: a.y, tag: a.tag });
    if (ina !== inb) {
      const t = sa / (sa - sb), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      out.push({ x, y, tag: ina ? tag : a.tag });
    }
  }
  return out.length >= 3 ? out : null;
}
