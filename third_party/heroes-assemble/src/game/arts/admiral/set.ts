import * as THREE from 'three';
import { toonGrad } from '../../rig';
import { B, BM, mergeBoxes, glowMat, type VB } from '../../war/voxel';
import { MarinefordField, STONE, STONE_D, SLATE, WOOD, WOOD2, WALL, WALL2, NAVY, TILE_R, IRON, IRON2, RED } from '../../marineford/field';
import { V, seeded, type Clock } from './gfx';

/**
 * Đại cảnh Tổng Bộ Hải Quân Marineford cho Liên Hợp 3.
 * Kế thừa trực tiếp từ MarinefordField: bảng màu (STONE/WALL/NAVY/TILE_R…), bộ dựng voxel B/BM/mergeBoxes, công thức quảng trường lát gạch 2×2,
 * công thức đài hành quyết (khung gỗ + cột + bậc), công thức tàu chiến `mkShip`, vành đá chắn biển và shader mặt biển.
 * Phần nâng cấp: Pháo Đài Chính bán nguyệt ba tầng mái ngói bậc, chữ Chính Nghĩa, hải âu Hải Quân, ghế bành Đô Đốc, áo khoác Chính Nghĩa.
 *
 * Hệ tọa độ cục bộ: +z hướng về mục tiêu/vịnh biển, −z hướng về pháo đài. Nhóm gốc quay theo hướng s.fwd.
 */
export const SET = {
  chairX: [-7.5, 0, 7.5] as const, chairZ: -30, platformY: 1.5, scaffoldZ: -46, fortressCZ: -112, fortressR: 64, victimZ: 6, bayZ: 44,
};

const toonMat = (() => { let m: THREE.MeshToonMaterial | null = null; return () => (m ??= new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGrad(), color: 0xffffff })); })();

/* ------------------------------------------------------------------------------ Chính Nghĩa glyphs */
let kanjiOk: boolean | null = null;
function cjkAvailable() {
  if (kanjiOk !== null) return kanjiOk;
  try {
    const mk = (ch: string) => { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d')!; g.font = '40px "Noto Serif CJK JP","Noto Sans CJK JP","Yu Mincho","Hiragino Mincho ProN","MS Mincho","SimSun",serif'; g.fillText(ch, 2, 38); return c.toDataURL(); };
    kanjiOk = mk('正') !== mk('義') && mk('義') !== mk('□');
  } catch { kanjiOk = false; }
  return kanjiOk;
}
const STROKES: Record<string, number[][][]> = {
  正: [[[10, 14], [90, 14]], [[50, 14], [50, 84]], [[50, 48], [78, 48]], [[28, 34], [28, 84]], [[8, 86], [92, 86]]],
  義: [[[35, 3], [43, 15]], [[65, 3], [57, 15]], [[20, 23], [80, 23]], [[26, 33], [74, 33]], [[50, 15], [50, 50]], [[16, 46], [84, 46]], [[12, 62], [64, 62]], [[36, 50], [36, 94], [26, 90]], [[22, 76], [8, 94]], [[62, 54], [66, 90], [88, 94]], [[60, 66], [90, 92]], [[78, 58], [88, 66]]],
};
function drawKanji(g: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number) {
  if (cjkAvailable()) { g.font = `900 ${size}px "Noto Serif CJK JP","Noto Sans CJK JP","Yu Mincho","Hiragino Mincho ProN","MS Mincho","SimSun",serif`; g.textBaseline = 'alphabetic'; g.fillText(ch, x, y + size * .86); return; }
  g.lineCap = 'square'; g.lineJoin = 'miter'; g.lineWidth = size * .09;
  for (const st of STROKES[ch] ?? []) { g.beginPath(); st.forEach(([px, py], i) => { const X = x + px / 100 * size, Y = y + py / 100 * size; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
}
const texCache = new Map<string, THREE.CanvasTexture>();
export function justiceTexture(kind: 'banner' | 'roof' | 'flag'): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const hit = texCache.get(kind); if (hit) return hit;
  const W = kind === 'roof' ? 768 : 256, H = kind === 'roof' ? 256 : 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!; g.imageSmoothingEnabled = false;
  g.fillStyle = kind === 'roof' ? '#1a2e66' : '#f2f0ea'; g.fillRect(0, 0, W, H);
  g.fillStyle = kind === 'roof' ? '#f2f0ea' : '#1f3f8a'; g.strokeStyle = g.fillStyle;
  if (kind === 'roof') { g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8); drawKanji(g, '正', 70, 22, 210); drawKanji(g, '義', 470, 22, 210); }
  else if (kind === 'banner') { g.fillRect(0, 0, W, 18); g.fillRect(0, H - 18, W, 18); drawKanji(g, '正', 40, 60, 176); drawKanji(g, '義', 40, 270, 176); }
  else { // Marine seagull emblem
    g.fillStyle = '#1f3f8a'; g.fillRect(0, 0, W, H); g.fillStyle = '#f2f0ea';
    g.beginPath(); g.moveTo(128, 120); g.quadraticCurveTo(80, 60, 10, 90); g.quadraticCurveTo(60, 100, 70, 150); g.lineTo(128, 190); g.lineTo(186, 150); g.quadraticCurveTo(196, 100, 246, 90); g.quadraticCurveTo(176, 60, 128, 120); g.fill();
    g.beginPath(); g.arc(128, 150, 26, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1f3f8a'; g.beginPath(); g.arc(128, 150, 14, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(kind, t); return t;
}
const texMat = (kind: 'banner' | 'roof' | 'flag') => new THREE.MeshBasicMaterial({ map: justiceTexture(kind), side: THREE.DoubleSide, color: kind === 'roof' ? 0xffffff : 0xe8e8e8 });

/* ---------------------------------------------------------------------------------- armchair */
const GOLD = 0xd9a93a, GOLD2 = 0xa87a1c, CUSH = 0x7a1620, EBONY = 0x2a1810, EBONY2 = 0x3a2416;
/** Ghế bành Đô Đốc: chân tiện, lưng cao vòm gỗ mun chạm khảm vàng, tay vịn cuộn, đệm nhung, huy hiệu Chính Nghĩa. Faces +z. */
export function armchair(): THREE.Group {
  const b: VB[] = [], gl: VB[] = [];
  // plinth + legs
  b.push(B(2.5, .16, 2.4, 0, .08, 0, EBONY2), B(2.3, .1, 2.2, 0, .21, 0, GOLD2));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.push(B(.26, .5, .26, sx * 1.0, .45, sz * .95, EBONY), B(.34, .12, .34, sx * 1.0, .24, sz * .95, GOLD), B(.34, .12, .34, sx * 1.0, .72, sz * .95, GOLD));
  // seat frame + velvet cushion
  b.push(B(2.3, .2, 2.2, 0, .8, 0, EBONY), B(2.0, .24, 1.9, 0, 1.0, .05, CUSH), B(2.1, .06, 2.0, 0, .9, .05, GOLD), B(1.9, .1, 1.8, 0, 1.15, .06, 0x8e1c28));
  // back: stepped arch with gold frame and carved panel
  b.push(B(2.2, 2.6, .34, 0, 2.2, -.95, EBONY), B(1.8, 2.2, .1, 0, 2.2, -.76, CUSH), B(1.9, 1.7, .1, 0, 3.05, -.78, 0x8e1c28));
  b.push(B(1.8, .3, .34, 0, 3.65, -.95, EBONY), B(1.3, .3, .34, 0, 3.92, -.95, EBONY), B(.8, .28, .34, 0, 4.18, -.95, EBONY), B(.34, .3, .34, 0, 4.42, -.95, GOLD));
  for (const sx of [-1, 1]) b.push(B(.3, 3.2, .4, sx * 1.15, 2.4, -.95, EBONY2), B(.4, .4, .5, sx * 1.15, 4.1, -.95, GOLD), B(.16, .5, .16, sx * 1.15, 4.5, -.95, GOLD));
  b.push(B(2.3, .12, .42, 0, 1.0, -.95, GOLD), B(1.6, .1, .38, 0, 3.4, -.95, GOLD2), B(2.3, .1, .4, 0, 3.55, -.95, GOLD));
  gl.push(B(.5, .5, .1, 0, 2.7, -.7, 0xffe28a, true), B(.16, .9, .1, 0, 2.7, -.69, 0xffe28a, true), B(.9, .16, .1, 0, 2.7, -.69, 0xffe28a, true));
  // arms: pillars, padded rests, scroll ends
  for (const sx of [-1, 1]) {
    b.push(B(.28, .9, .28, sx * 1.12, 1.3, .55, EBONY), B(.4, .12, .4, sx * 1.12, .98, .55, GOLD), B(.36, .16, 1.9, sx * 1.12, 1.78, -.1, EBONY2), B(.3, .12, 1.8, sx * 1.12, 1.9, -.1, CUSH));
    b.push(B(.44, .44, .44, sx * 1.12, 1.78, .98, GOLD), B(.3, .3, .3, sx * 1.12, 1.78, 1.2, GOLD2));
    for (let i = 0; i < 5; i++) gl.push(B(.1, .1, .1, sx * 1.31, 1.78, -.8 + i * .4, 0xffe28a, true));
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(mergeBoxes(b), toonMat()), glow = new THREE.Mesh(mergeBoxes(gl), glowMat(2.2));
  body.castShadow = true; g.add(body, glow);
  return g;
}

/* ------------------------------------------------------------------------------ Áo khoác Chính Nghĩa */
/** Cape coat draped over the shoulders. Attach to the chest joint; `tick` flutters the hem. */
export function justiceCoat() {
  const g = new THREE.Group();
  const yoke: VB[] = [B(1.0, .18, .55, 0, .43, 0, 0xf2f0ea), B(.3, .4, .5, .56, .36, 0, 0xf2f0ea), B(.3, .4, .5, -.56, .36, 0, 0xf2f0ea), B(.34, .12, .56, .56, .52, 0, NAVY), B(.34, .12, .56, -.56, .52, 0, NAVY), B(1.1, .06, .58, 0, .5, 0, RED)];
  const lapel: VB[] = [B(.12, .6, .1, .14, .15, .3, 0xf2f0ea), B(.12, .6, .1, -.14, .15, .3, 0xf2f0ea), B(.08, .5, .12, .24, .12, .3, NAVY), B(.08, .5, .12, -.24, .12, .3, NAVY)];
  g.add(new THREE.Mesh(mergeBoxes([...yoke, ...lapel]), toonMat()));
  const plane = new THREE.PlaneGeometry(1.0, 1.7, 5, 8); plane.translate(0, -.85, 0);
  const cloth = new THREE.Mesh(plane, justiceTexture('banner') ? texMat('banner') : new THREE.MeshBasicMaterial({ color: 0xf2f0ea, side: THREE.DoubleSide }));
  cloth.position.set(0, .4, -.33); g.add(cloth);
  const base = (plane.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  let t = 0;
  const tick = (dt: number, gust = 1) => {
    t += dt; const p = plane.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = base[i * 3 + 1], k = Math.min(1, -y / 1.7);
      p.setZ(i, Math.sin(t * 5 + base[i * 3] * 3 + y * 2) * .12 * k * gust + k * k * .18 * gust);
    }
    p.needsUpdate = true;
  };
  return { group: g, tick };
}

/* -------------------------------------------------------------------------------------- the set */
export interface MarineSet {
  root: THREE.Group; yaw: number;
  /** local (stage) → world */
  at(x: number, y: number, z: number): THREE.Vector3;
  chairs: THREE.Group[]; tiles: THREE.InstancedMesh; water: THREE.ShaderMaterial; scaffold: THREE.Group; fortress: THREE.Group;
  tick(dt: number): void;
  /** plaza breaks apart around (x,z) local: tiles tilt and fall into the bay */
  collapse(x: number, z: number, radius: number, t0: number): void;
  setFrost(a: number): void; reveal: number;
}

export function buildMarineSet(clock: Clock, yaw: number, quality: 'full' | 'lite'): MarineSet {
  const root = new THREE.Group(); root.rotation.y = yaw;
  const R = seeded(77), full = quality === 'full';
  const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* sea: same pixel-quantised shader as MarinefordField.buildGround */
  const water = new THREE.ShaderMaterial({
    uniforms: { uT: clock, uFrost: { value: 0 } }, fog: false,
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vW; uniform float uT; uniform float uFrost;
      void main(){ vec2 p = floor(vW); float w = sin(p.x*0.21 + uT*1.3)*0.5 + sin(p.y*0.17 - uT*1.1)*0.5 + sin((p.x+p.y)*0.09 + uT*0.7); float s = step(1.15, w);
        vec3 deep = vec3(0.05,0.22,0.36), lite = vec3(0.12,0.42,0.58); vec3 c = mix(deep, lite, clamp(w*0.25+0.5,0.,1.)) + s*vec3(0.5,0.6,0.6);
        c = mix(c, vec3(0.62,0.84,0.95), uFrost*0.75); gl_FragColor = vec4(pow(c, vec3(2.2)), 1.); }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), water); sea.position.set(0, -.7, 0); root.add(sea);

  /* plaza: instanced 2×2 stone tiles (MarinefordField recipe), plaza ring in TILE_R */
  const tiles: { x: number; z: number; c: number; h: number }[] = [];
  for (let x = -66; x <= 66; x += 2) for (let z = -36; z <= SET.bayZ - 2; z += 2) {
    const d = Math.hypot(x, (z - 6) * 1.1); if (d > 68) continue;
    const r = hash(x, z); let c = STONE[Math.floor(r * 4)];
    const plaza = Math.abs(x) < 48;
    if (plaza && ((Math.abs(x) + Math.abs(z - 2)) % 16 < 2)) c = STONE_D;
    if (Math.hypot(x, z - 6) > 7 && Math.hypot(x, z - 6) < 9) c = TILE_R;
    if (Math.abs(x) > 52) c = r < .5 ? WOOD : WOOD2;
    tiles.push({ x, z, c, h: 1.2 + (r < .05 ? .06 : 0) });
  }
  const tg = new THREE.BoxGeometry(2, 1, 2).translate(0, -.5, 0);
  const im = new THREE.InstancedMesh(tg, new THREE.MeshToonMaterial({ gradientMap: toonGrad() }), tiles.length);
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  tiles.forEach((t, i) => { m4.makeScale(.98, t.h, .98).setPosition(t.x, 0, t.z); im.setMatrixAt(i, m4); im.setColorAt(i, col.set(t.c)); });
  im.receiveShadow = true; im.frustumCulled = false; root.add(im);
  // pedestal under the plaza so the collapse reveals depth, plus seawall lip
  const lip: VB[] = [];
  for (let x = -66; x <= 66; x += 4) lip.push(B(4, .9, 1.2, x, -.25, SET.bayZ - .4, x % 8 === 0 ? WALL2 : WALL));
  for (let x = -66; x <= 66; x += 12) lip.push(B(1.4, 3.2, 1.4, x, 1.4, SET.bayZ - .6, WALL2), B(1.8, .5, 1.8, x, 3.2, SET.bayZ - .6, STONE_D));
  root.add(new THREE.Mesh(mergeBoxes(lip), toonMat()));
  const under = new THREE.Mesh(new THREE.BoxGeometry(150, 40, 100).translate(0, -21.5, 6), new THREE.MeshToonMaterial({ color: 0x4a463c, gradientMap: toonGrad() }));
  under.visible = false; root.add(under);

  /* steps + platform under the Execution Scaffold */
  const st: VB[] = [];
  for (let s = 0; s < 4; s++) st.push(B(46 - s * 2, .5, 3.2, 0, .25 + s * .5 - .5 * 0, SET.chairZ + 6.5 - s * 2.4 + 3.2 * (3 - s) * 0 + (3 - s) * 0, s % 2 ? STONE_D : STONE[1]));
  const stepsB: VB[] = [];
  for (let s = 0; s < 3; s++) stepsB.push(B(44 - s * 3, .5, 3, 0, .25 + s * .5, SET.chairZ + 7.5 - s * 3, s % 2 ? STONE_D : STONE[1]));
  stepsB.push(B(36, 1.5, 11, 0, .75, SET.chairZ - 1, STONE[2]), B(37.5, .22, 12, 0, 1.4, SET.chairZ - 1, STONE_D), B(34, .12, 10, 0, 1.56, SET.chairZ - 1, SLATE));
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) stepsB.push(B(.9, 3.4, .9, sx * (16.8 - 0 * k), 3.2, SET.chairZ + 4 - k * 3.2, WALL), B(1.3, .5, 1.3, sx * 16.8, 5.1, SET.chairZ + 4 - k * 3.2, WALL2), B(.3, 1.4, .3, sx * 16.8, 5.8, SET.chairZ + 4 - k * 3.2, IRON2));
  void st;
  const stepMesh = new THREE.Mesh(mergeBoxes(stepsB), toonMat()); stepMesh.castShadow = stepMesh.receiveShadow = true; root.add(stepMesh);

  /* the three chairs */
  const chairs: THREE.Group[] = [];
  SET.chairX.forEach((x, i) => { const c = armchair(); c.position.set(x, SET.platformY, SET.chairZ); c.scale.set(1.25, .56, 1.25); c.rotation.y = (i - 1) * -.1; root.add(c); chairs.push(c); });

  /* Execution Scaffold — MarinefordField.buildDecor recipe, scaled up, with the stair, prisoner post and gallows beam */
  const scaffold = new THREE.Group();
  const sc: VB[] = [B(10, .8, 6, 0, 9, 0, WOOD), ...BM(.8, 9, .8, 4.4, 4.5, 2.4, WOOD2), ...BM(.8, 9, .8, 4.4, 4.5, -2.4, WOOD2), B(10.4, .4, .4, 0, 6, 2.4, WOOD2), B(10.4, .4, .4, 0, 6, -2.4, WOOD2), B(.5, 4, .5, 0, 11.4, -1, WOOD2), B(4, .5, .5, 0, 13.2, -1, WOOD2)];
  for (let s = 0; s < 10; s++) sc.push(B(3, .3, .9, 6.8, .15 + s * .9, 3.6 - s * .8, WOOD2));
  for (let i = -2; i <= 2; i++) sc.push(B(.25, 1.2, .25, i * 2, 10, 2.9, WOOD2), B(.25, 1.2, .25, i * 2, 10, -2.9, WOOD2));
  sc.push(B(10.6, .2, .2, 0, 10.7, 2.9, WOOD2), B(10.6, .2, .2, 0, 10.7, -2.9, WOOD2), ...BM(.3, 3, .3, 5.3, 10.5, 0, IRON2), B(11, .3, .3, 0, 12.2, 0, IRON2));
  for (let i = 0; i < 6; i++) sc.push(B(.5, .5, .5, -4.4 + i * 1.76, 13.0, -1, RED));
  scaffold.add(new THREE.Mesh(mergeBoxes(sc), toonMat()));
  scaffold.scale.setScalar(2); scaffold.position.set(0, 0, SET.scaffoldZ); scaffold.children.forEach(c => { (c as THREE.Mesh).castShadow = true; });
  root.add(scaffold);

  /* Pháo Đài Chính: half-moon keep. Three tiers on concentric arcs, stepped tile roofs, buttresses, windows, battlements, banners, central tower */
  const fortress = new THREE.Group();
  const keep: VB[] = [], lit: VB[] = [];
  const Cz = SET.fortressCZ;
  const arc = (rad: number, a0: number, a1: number, n: number, fn: (x: number, z: number, a: number, len: number, i: number) => void) => {
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n; fn(Math.sin(a) * rad, Cz + Math.cos(a) * rad, a, 2 * rad * Math.sin((a1 - a0) / n / 2) + .5, i); }
  };
  const A0 = -Math.PI * .5, A1 = Math.PI * .5;
  const tiers = [{ r: SET.fortressR, h: 14, y0: 0 }, { r: SET.fortressR - 11, h: 12, y0: 15.4 }, { r: SET.fortressR - 22, h: 10, y0: 29 }];
  tiers.forEach((t, k) => {
    const n = 44 - k * 6;
    arc(t.r, A0, A1, n, (x, z, a, len, i) => {
      keep.push(B(len, t.h, 5, x, t.y0 + t.h / 2, z, i % 2 ? WALL : WALL2, false, 0, a, 0));
      keep.push(B(len + .4, .7, 5.8, x, t.y0 + t.h + .35, z, 0x2a3440, false, 0, a, 0));                          // eave
      for (let c = 0; c < 3; c++) keep.push(B(len + .8 - c * 1.4, .8, 6.6 - c * 1.5, x, t.y0 + t.h + 1.1 + c * .8, z, TILE_R - c * 0x080808, false, 0, a, 0)); // stepped tile roof
      keep.push(B(len * .9, .5, 1.1, x, t.y0 + t.h + 3.7, z, TILE_R, false, 0, a, 0));                              // ridge
      if (i % 3 === 0) { const nx = Math.cos(a), nz = -Math.sin(a); keep.push(B(1.8, t.h + 1, 2.2, x, t.y0 + (t.h + 1) / 2, z, WALL, false, 0, a, 0)); void nx; void nz; }
      if (i % 2 === 0) for (let r = 0; r < Math.floor(t.h / 5); r++) {
        const wz = z + Math.cos(a) * 2.55, wx = x + Math.sin(a) * 2.55;
        keep.push(B(1.5, 2.4, .4, wx, t.y0 + 3.4 + r * 4.6, wz, 0x2a3440, false, 0, a, 0));
        lit.push(B(1.1, .18, .42, wx, t.y0 + 4.5 + r * 4.6, wz, 0xffd27a, true, 0, a, 0));
      }
      if (k === 0 && Math.abs(a) < .2) keep.push(B(11, 7, .6, x, 3.5, z + 2.9, IRON2, false, 0, a, 0), B(13, .8, 1, x, 7.4, z + 2.9, STONE_D, false, 0, a, 0));
    });
    for (let i = 0; i < n; i += 1) { // battlements on the lowest terrace
      if (k !== 0) break;
      const a = A0 + (A1 - A0) * (i + .5) / n, x = Math.sin(a) * (t.r + 2.2), z = Cz + Math.cos(a) * (t.r + 2.2);
      if (i % 2 === 0) keep.push(B(2.6, 1.6, 1.1, x, 1, z, STONE_D, false, 0, a, 0));
    }
  });
  // central tower + flag mast
  keep.push(B(12, 14, 12, 0, 40, Cz + 24, WALL), B(14, 1.2, 14, 0, 47.4, Cz + 24, TILE_R), B(10, 1.2, 10, 0, 48.6, Cz + 24, TILE_R), B(6, 1.4, 6, 0, 49.8, Cz + 24, TILE_R), B(.5, 12, .5, 0, 56, Cz + 24, IRON2));
  for (const sx of [-1, 1]) keep.push(B(3, 18, 3, sx * 8.5, 38, Cz + 30, WALL2), B(3.8, 1, 3.8, sx * 8.5, 47.5, Cz + 30, TILE_R), B(2.8, .8, 2.8, sx * 8.5, 48.4, Cz + 30, TILE_R));
  lit.push(B(3, .8, .3, 0, 44, Cz + 30.2, 0xffd27a, true));
  fortress.add(new THREE.Mesh(mergeBoxes(keep), toonMat()), new THREE.Mesh(mergeBoxes(lit), glowMat(2.6)));
  fortress.children.forEach(c => { (c as THREE.Mesh).castShadow = true; (c as THREE.Mesh).receiveShadow = true; });
  // 正義 roof sign on the central tier + hanging banners + seagull flags (canvas textures; skipped without DOM)
  if (justiceTexture('roof')) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(34, 11.3), texMat('roof')); sign.position.set(0, 25.5, Cz + tiers[1].r + 2.9); fortress.add(sign);
    const frame: VB[] = [B(35.6, .8, .8, 0, 31.4, Cz + tiers[1].r + 2.7, GOLD), B(35.6, .8, .8, 0, 19.8, Cz + tiers[1].r + 2.7, GOLD), B(.8, 12, .8, -17.4, 25.6, Cz + tiers[1].r + 2.7, GOLD), B(.8, 12, .8, 17.4, 25.6, Cz + tiers[1].r + 2.7, GOLD)];
    fortress.add(new THREE.Mesh(mergeBoxes(frame), toonMat()));
    for (const sx of [-1, 1]) for (const fx of [26, 40]) {
      const a = Math.asin(Math.min(.95, fx / SET.fortressR)) * sx, rr = SET.fortressR + 2.7;
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(7, 14), texMat('banner')); ban.position.set(Math.sin(a) * rr, 8.2, Cz + Math.cos(a) * rr); ban.rotation.y = a; fortress.add(ban);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), texMat('flag')); flag.position.set(Math.sin(a) * (rr - 11), 25, Cz + Math.cos(a) * (rr - 11)); flag.rotation.y = a; fortress.add(flag);
    }
    const crest = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), texMat('flag')); crest.position.set(0, 40, Cz + 30.4); fortress.add(crest);
  }
  root.add(fortress);

  /* far cliffs + the bay fleet (mkShip is MarinefordField's own ship recipe) */
  const cliffs: VB[] = [];
  for (let a = -Math.PI * .96; a < -Math.PI * .04; a += .045) {
    const r = 186 + Math.sin(a * 7) * 7, h = 22 + Math.abs(Math.sin(a * 5)) * 28;
    cliffs.push(B(11, h, 10, Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r - 40, R() < .5 ? 0x5a5448 : 0x4a463c));
  }
  root.add(new THREE.Mesh(mergeBoxes(cliffs), toonMat()));
  const mk = (MarinefordField.prototype as unknown as { mkShip(k: string): THREE.Group }).mkShip;
  [[-78, 98, 0.2], [-34, 120, -0.1], [30, 124, 0.15], [76, 98, -0.25], [-118, 56, 0.4], [118, 58, -0.4]].forEach(([x, z, r]) => {
    const ship = mk.call(null, 'gun'); ship.scale.setScalar(2.4); ship.position.set(x, -.3, z); ship.rotation.y = Math.PI / 2 + r; root.add(ship);
  });
  // lamp posts & flags down the plaza (same spacing logic as the campaign)
  const lamps: VB[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, x = Math.cos(a) * 52, z = Math.sin(a) * 40 + 8; if (z > 40 || z < -18) continue;
    lamps.push(B(.3, 6, .3, x, 3, z, IRON2), B(2.2, 1.6, .08, x + 1.1, 5, z, 0xf2f0ea), B(.8, .8, .1, x + 1.1, 5, z, NAVY), B(.5, .5, .5, x, 6.3, z, 0xffd27a, true));
  }
  root.add(new THREE.Mesh(mergeBoxes(lamps.filter(b => !b.g)), toonMat()), new THREE.Mesh(mergeBoxes(lamps.filter(b => b.g)), glowMat(2.4)));

  /* plaza collapse state */
  const fall = new Float32Array(tiles.length), delay = new Float32Array(tiles.length), spin = new Float32Array(tiles.length * 2);
  let collapseT = -1; let collapseAt: [number, number, number] = [0, 0, 0];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc1 = new THREE.Vector3();
  let revealK = 1;
  const set: MarineSet = {
    root, yaw, chairs, tiles: im, water, scaffold, fortress,
    at(x, y, z) { return V(x, y, z).applyAxisAngle(V(0, 1, 0), yaw).add(root.position); },
    get reveal() { return revealK; }, set reveal(v: number) { revealK = v; root.position.y = (1 - v) * -34; root.visible = v > .001; },
    setFrost(a) { water.uniforms.uFrost.value = a; },
    collapse(x, z, radius, t0) {
      collapseT = 0; collapseAt = [x, z, radius]; void t0;
      tiles.forEach((t, i) => { const d = Math.hypot(t.x - x, t.z - z); delay[i] = d < radius ? d / radius * .5 + R() * .25 : 99; spin[i * 2] = (R() - .5) * 1.4; spin[i * 2 + 1] = (R() - .5) * 1.4; fall[i] = 0; });
      under.visible = true;
    },
    tick(dt) {
      if (collapseT < 0) return;
      collapseT += dt;
      tiles.forEach((t, i) => {
        const k = Math.max(0, collapseT - delay[i]);
        if (delay[i] > 90) return;
        fall[i] = k < .12 ? k * .6 : .5 * 26 * (k - .12) * (k - .12) + .07;
        e.set(spin[i * 2] * Math.min(k, .9) * 1.4, 0, spin[i * 2 + 1] * Math.min(k, .9) * 1.4);
        q.setFromEuler(e); p.set(t.x, -fall[i], t.z);
        const lost = fall[i] > 30; sc1.set(lost ? 0.0001 : .98, lost ? 0.0001 : t.h, lost ? 0.0001 : .98);
        m4.compose(p, q, sc1); im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true; void collapseAt;
    },
  };
  void IRON; void full;
  return set;
}
