import * as THREE from 'three';
import type { Game } from '../game';
import { buildLubao } from '../lubaoModel';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * HỔ LAO QUAN — the Full-Arena environment that Lubo's R (Xích Thố Thiên Lý) pulls over the whole 3v3 battlefield.
 *
 * Everything here is *environment*, driven purely by the scene clock `t` (plus a few small physics systems):
 *   · blood-moon sky dome (pixel-banded parallax cloud volumes, moon, lightning light, charge vortex, SKY RIFT)
 *   · cracked ancient-battlefield floor (Voronoi fracture, ember veins, horse-drawn lava TRENCH, CHASM, island)
 *   · Hổ Lao walls, towers, chained halberd pillars, broken weapons, burning war banners (all instanced)
 *   · cuttable pillars / towers that really get sliced by the flying slash waves
 *   · anti-gravity rocks / slabs / spears, black-red thunder columns, slash cage, spirit titan + pheasant ribbons
 * One cached asset set per Game; `begin()` swaps it in, `end()` restores the world exactly.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
export const smooth = (a: number, b: number, x: number) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const RING_R = 22;        // radius of Xích Thố's lap
const WALL_R = 41;
export const CHASM_HALF = 8.5;

const GLSL_NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm5(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*vnz(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
float fbm3(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<3;i++){ s+=a*vnz(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
vec3 voro(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0, d2=8.0; float id=0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g), h21(i+g+7.7)); vec2 r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h21(i+g);} else if(d<d2) d2=d; }
  return vec3(sqrt(d1), sqrt(d2), id); }
`;

type Uni = Record<string, THREE.IUniform>;

const WARP = /* glsl */`
uniform float uRise, uSplit, uHalf; uniform vec4 uArc; uniform vec2 uOrg, uFwd, uRight;
float hh2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 realmWarp(vec3 w, vec3 base){
  float k = smoothstep(0.0, 1.0, clamp(uRise*1.8 - hh2(floor(base.xz*0.5))*0.8, 0.0, 1.0));
  w.y -= (1.0-k)*34.0;
  #ifdef KNOCK
    float r = length(base.xz), ang = atan(base.z, base.x);
    float s = mod((ang - uArc.y)*uArc.z + 6.28318, 6.28318);
    float hit = (abs(r-uArc.x) < 6.0 && s < uArc.w) ? clamp((uArc.w - s)*6.0, 0.0, 1.0) : 0.0;
    if (hit > 0.0) {
      vec2 o2 = normalize(base.xz + 0.001);
      float a = hit*(1.15 + hh2(base.xz)*0.45);
      vec3 rel = w - base, axis = vec3(-o2.y, 0.0, o2.x);
      float c = cos(a), sn = sin(a);
      rel = rel*c + cross(axis, rel)*sn + axis*dot(axis, rel)*(1.0-c);
      w = base + rel + vec3(o2.x,0.0,o2.y)*hit*(1.5+hh2(base.xz+3.0)*2.5) + vec3(0.0, hit*(1.0-hit)*4.0, 0.0);
    }
  #endif
  #ifdef FALL
    vec2 q = base.xz - uOrg; float lat = dot(q, uRight), d = abs(lat) - uHalf;
    if (uSplit > 0.0 && d < 4.5) {
      float f = clamp((uSplit*1.5 - 0.15 - max(0.0,d)*0.06)*1.4, 0.0, 1.0);
      vec3 rel = w - base, ax = vec3(uFwd.x, 0.0, uFwd.y); float a = f*0.55*sign(lat), c = cos(a), sn = sin(a);
      rel = rel*c + cross(ax, rel)*sn + ax*dot(ax, rel)*(1.0-c);
      w = base + rel; w.y -= f*f*52.0; w.xz += uRight*sign(lat)*f*3.0;
    }
  #endif
  return w;
}
`;
const PROJ = /* glsl */`
vec4 mvPosition = vec4(transformed, 1.0); vec3 rBase = position;
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition; rBase = instanceMatrix[3].xyz;
#endif
mvPosition.xyz = realmWarp(mvPosition.xyz, rBase);
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;

/** pixel-snapped masonry: 0.25-unit texels, running-bond bricks, per-brick tone, lit top edges, soot above, lava glow in the mortar near the ground */
function patchBrick(sh: { vertexShader: string; fragmentShader: string }, tone = 1.3) {
  sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vWp = (modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz; vWn = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
    #else
      vWp = (modelMatrix*vec4(transformed,1.0)).xyz; vWn = normalize(mat3(modelMatrix)*objectNormal);
    #endif`);
  sh.fragmentShader = 'varying vec3 vWp; varying vec3 vWn; vec3 bE = vec3(0.0);\n' + sh.fragmentShader
    .replace('#include <common>', `#include <common>
      float bh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
      vec3 brickTone(vec3 base){
        vec3 n = normalize(vWn);
        vec2 uv = abs(n.y) > 0.7 ? vWp.xz : vec2(abs(n.x) > abs(n.z) ? vWp.z : vWp.x, vWp.y);
        uv = floor(uv*4.0)/4.0;
        float row = floor(uv.y/0.75), off = mod(row,2.0)*0.9;
        vec2 bc = vec2((uv.x+off)/1.8, uv.y/0.75), f = fract(bc), id = floor(bc);
        float mortar = (f.x < 0.075 || f.y < 0.13) ? 1.0 : 0.0;
        float hv = bh(id), px = bh(floor(uv*4.0)+id*3.1) - 0.5;
        vec3 c = base*${tone.toFixed(2)}*(0.72 + 0.62*hv) * (1.0 + px*0.22);
        c *= (f.y > 0.86 && mortar < 0.5) ? 1.28 : 1.0;
        c *= mix(1.0, 0.42, mortar);
        c *= 1.0 - 0.38*smoothstep(10.0, 34.0, vWp.y);
        float crk = step(0.965, bh(id+7.7)) * (1.0-mortar);
        c *= 1.0 - 0.6*crk;
        bE = vec3(1.0,0.26,0.04)*(mortar*0.9 + crk*1.2)*(1.0 - smoothstep(0.3, 6.0, vWp.y))*0.9;
        return c;
      }`)
    .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = brickTone(diffuseColor.rgb);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += bE;');
}
const hh2 = (x: number, y: number) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };

/** a chunky voxel boulder: a 3×3×3 lattice with the corners knocked off, so floating rock reads as pixel-art stone, not smooth polygons */
function voxelRock(seed: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const d = i * i + j * j + k * k; if (d > 2 || (d === 2 && hash(seed + i * 7 + j * 13 + k * 29) < 0.35)) continue;
    const sz = 0.62 + (hash(seed + i * 3 + j * 5 + k * 11) - 0.5) * 0.12;
    parts.push(new THREE.BoxGeometry(sz, sz, sz).translate(i * 0.56, j * 0.52, k * 0.56));
  }
  return mergeGeometries(parts)!;
}

function crescentGeo(r: number, width: number, a0: number, a1: number, segs = 36) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, a = a0 + (a1 - a0) * s, w = width * Math.pow(Math.sin(Math.PI * s), 0.75);
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * (r - w), Math.sin(a) * (r - w), 0);
    uv.push(s, 0, s, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

interface Cut { lower: THREE.Mesh; upper: THREE.Group; base: THREE.Vector3; h1: number; tc: number; dir: THREE.Vector3; flash: THREE.Mesh; burst: boolean; kind: 'pillar' | 'tower' }
interface Floater { mesh: THREE.InstancedMesh; n: number; cap: number; p: THREE.Vector3[]; h: number[]; s: number[]; ts: number[]; spin: THREE.Vector3[]; vb: THREE.Vector3[]; rot: THREE.Euler[]; elong: THREE.Vector3; ps: THREE.Vector3[]; ready: boolean[] }
interface Bolt { t0: number; dur: number; x: number; z: number; seed: number; fired: boolean; big: boolean }

class Assets {
  readonly group = new THREE.Group();
  readonly U: Uni;
  readonly disposables: { dispose(): void }[] = [];
  sky!: THREE.Mesh; skyU!: Uni; storm!: THREE.Mesh; stormU!: Uni;
  floor!: THREE.Mesh; floorU!: Uni;
  lava!: THREE.Mesh; lavaU!: Uni; chasmGroup = new THREE.Group(); cliffs: THREE.Mesh[] = []; mesa!: THREE.Mesh; lipFire: THREE.Mesh[] = []; lipU!: Uni;
  statics: THREE.InstancedMesh[] = []; banners!: THREE.InstancedMesh;
  cuts: Cut[] = [];
  floaters: Floater[] = [];
  bolts: { glow: THREE.Mesh; pos: Float32Array; N: number; SEG: number } | null = null;
  planted = new THREE.Group();
  cage: THREE.Mesh[] = []; cageU: Uni[] = [];
  ribbons: Ribbon[] = [];
  spirit: ReturnType<typeof buildLubao> | null = null; spiritMats: THREE.MeshBasicMaterial[] = [];
  spiritRoot = new THREE.Group();
  slashes: { mesh: THREE.Mesh; u: Uni }[] = [];
  gate!: THREE.Mesh; gateU!: Uni;
  braziers: THREE.Vector3[] = []; flames!: THREE.InstancedMesh;
  constructor(readonly g: Game) {
    this.U = {
      uT: g.fx.timeU, uRise: { value: 0 }, uSplit: { value: 0 }, uHalf: { value: 0 }, uArc: { value: new THREE.Vector4(RING_R, 0, 1, 0) },
      uOrg: { value: new THREE.Vector2() }, uFwd: { value: new THREE.Vector2(0, 1) }, uRight: { value: new THREE.Vector2(1, 0) },
      uWave: { value: 0 }, uDis: { value: 0 }, uHeat: { value: 0.5 }, uA: { value: 0 },
    };
    this.group.name = 'hulao-realm'; this.group.visible = false;
    this.buildSky(); this.buildFloor(); this.buildChasm(); this.buildWalls(); this.buildCuttables(); this.buildFloaters();
    this.buildBolts(); this.buildCage(); this.buildSlashes(); this.buildGate(); this.buildPlanted(); this.buildSpirit(); this.buildScenery();
    g.scene.add(this.group);
  }
  std(color: number, o: { knock?: boolean; fall?: boolean; emissive?: number; brick?: boolean } = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.05, flatShading: true, emissive: o.emissive ?? 0x000000 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.U);
      sh.vertexShader = (o.knock ? '#define KNOCK\n' : '') + (o.fall ? '#define FALL\n' : '') + WARP + '\n' + sh.vertexShader.replace('#include <project_vertex>', PROJ);
      if (o.brick) patchBrick(sh);
    };
    m.customProgramCacheKey = () => `hulao-${o.knock ? 'k' : ''}${o.fall ? 'f' : ''}${o.brick ? 'b' : ''}`;
    this.disposables.push(m);
    return m;
  }
  inst(geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, n: number, fn: (i: number, m: THREE.Matrix4, c: THREE.Color) => void) {
    mat.color.set(0xffffff);
    const mesh = new THREE.InstancedMesh(geo, mat, n), m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { fn(i, m, c); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); }
    mesh.instanceMatrix.needsUpdate = true; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
    this.group.add(mesh); this.statics.push(mesh); return mesh;
  }
  // ------------------------------------------------------------------ sky
  private buildSky() {
    const U = this.skyU = { uT: this.U.uT, uP: { value: 0 }, uSplit: { value: 0 }, uN: { value: V(1, 0, 0) }, uMoon: { value: V(0, 0.5, 0.8) }, uFlash: { value: 0 }, uCharge: { value: 0 } };
    const geo = new THREE.SphereGeometry(405, 56, 28);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, transparent: true, fog: false, uniforms: U,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + /* glsl */`varying vec3 vD; uniform float uT,uP,uSplit,uFlash,uCharge; uniform vec3 uN,uMoon;
      float layer(vec2 uv, float sc, float sp, vec2 mc, float ch){
        vec2 rel = uv - mc; float L = length(rel); float ang = ch*2.6*exp(-L*0.55);
        float ca=cos(ang), sa=sin(ang); rel = mat2(ca,-sa,sa,ca)*rel; uv = mc + rel*(1.0 - ch*0.35*exp(-L*0.4));
        vec2 q = floor(uv*sc*18.0)/(sc*18.0);
        return fbm5(q*sc + vec2(uT*sp, uT*sp*0.37));
      }
      void main(){
        vec3 d = normalize(vD);
        float sd = dot(d, uN), gap = uSplit*0.21, side = sign(sd);
        vec3 dd = normalize(d - uN*(uSplit*0.20*side*(0.6+0.4*(1.0-abs(d.y)))) );
        float y = dd.y;
        vec3 hor = vec3(0.55,0.05,0.03), mid = vec3(0.16,0.015,0.03), zen = vec3(0.012,0.0,0.02);
        vec3 c = mix(hor, mid, smoothstep(-0.05,0.28,y)); c = mix(c, zen, smoothstep(0.2,0.9,y));
        if (y < 0.0) c = hor*0.7;
        float st = h21(floor(dd.xz/(abs(dd.y)+0.2)*140.0 + dd.y*60.0)); c += vec3(1.0,0.5,0.4)*step(0.9978,st)*smoothstep(0.25,0.8,y)*0.8;
        float md = dot(dd, uMoon);
        vec3 mt = normalize(cross(uMoon, vec3(0,1,0))), mb = cross(mt, uMoon);
        float mr = 0.29;
        vec2 mp = vec2(dot(dd,mt), dot(dd,mb))/mr;
        c += vec3(1.0,0.12,0.05)*pow(max(md,0.0), 18.0)*0.9 + vec3(1.0,0.3,0.12)*pow(max(md,0.0),160.0)*1.2;
        if (md > 0.0 && length(mp) < 1.0) {
          vec2 q = floor(mp*40.0)/40.0; float cr = fbm5(q*3.2);
          float limb = sqrt(max(0.0, 1.0 - dot(mp,mp)));
          vec3 moonC = mix(vec3(0.95,0.12,0.07), vec3(0.42,0.03,0.03), smoothstep(0.35,0.75,cr)) * (0.55+0.9*limb);
          moonC += vec3(1.0,0.45,0.2)*pow(1.0-limb, 3.0)*0.8;
          c = moonC*1.6;
        }
        vec2 base = dd.xz/(dd.y + 0.22)*2.0;
        vec2 mc2 = uMoon.xz/(uMoon.y + 0.22)*2.0;
        float vis = smoothstep(-0.02, 0.2, y);
        vec3 cloudCol = vec3(0.0); float alpha = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          vec2 uv = base*(0.9 + fi*0.55) + vec2(fi*3.7, fi*1.3);
          vec2 m2 = mc2*(0.9 + fi*0.55) + vec2(fi*3.7, fi*1.3);
          float sc = 0.55 + fi*0.3;
          float n = layer(uv, sc, 0.010 + fi*0.006, m2, uCharge);
          float nl = layer(uv + normalize(m2-uv+0.0001)*0.12, sc, 0.010 + fi*0.006, m2, uCharge);
          float dens = smoothstep(0.46, 0.66, n);
          float lit = clamp((n - nl)*5.0 + 0.45, 0.0, 1.0); lit = floor(lit*4.0)/4.0;
          vec3 body = mix(vec3(0.015,0.0,0.015), vec3(0.14,0.02,0.04), n);
          vec3 rim = vec3(1.0,0.2,0.08)*lit*(0.35+ pow(max(md,0.0), 6.0)*1.5);
          cloudCol = mix(cloudCol, body + rim, dens*(1.0-alpha*0.5)); alpha = clamp(alpha + dens*(0.7 - 0.12*fi), 0.0, 1.0);
        }
        c = mix(c, cloudCol, alpha*vis*0.96);
        float fl = smoothstep(0.82,1.0,vnz(vec2(floor(uT*7.0), floor(dd.x*6.0+dd.z*5.0)))) * vis;
        c += vec3(0.9,0.12,0.1)*fl*0.45*(0.4+alpha);
        if (uSplit > 0.001) {
          float rift = 1.0 - smoothstep(gap*0.12, gap, abs(sd));
          float edge = 1.0 - smoothstep(gap*0.9, gap*1.7, abs(sd));
          c += vec3(1.0,0.25,0.08)*edge*0.5*smoothstep(-0.05,0.1,d.y);
          vec3 slit = mix(vec3(1.0,0.28,0.1), vec3(3.2,2.3,1.6), pow(rift, 3.0))*(1.0+0.3*vnz(vec2(d.y*40.0, uT*8.0)));
          c = mix(c, slit*1.25, rift*smoothstep(-0.08,0.05,d.y));
        }
        c += vec3(1.0,0.2,0.12)*uFlash;
        gl_FragColor = vec4(c, uP);
        #include <colorspace_fragment>
      }`,
    });
    this.sky = new THREE.Mesh(geo, mat); this.sky.renderOrder = -9; this.sky.frustumCulled = false;
    this.group.add(this.sky); this.disposables.push(geo, mat);
    const su = this.stormU = { uT: this.U.uT, uP: { value: 0 } };
    const sg = new THREE.CylinderGeometry(190, 190, 90, 64, 1, true); sg.translate(0, 38, 0);
    const sm = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: su,
      vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; varying vec3 vP; uniform float uT,uP; void main(){
        float a = atan(vP.z, vP.x);
        float n = fbm5(vec2(a*6.0 + uT*0.05, vP.y*0.05 - uT*0.03));
        float n2 = fbm3(vec2(a*14.0 - uT*0.08, vP.y*0.11));
        float h = vUv.y;
        float dens = smoothstep(0.35, 0.8, n*0.8 + n2*0.5) * (1.0 - smoothstep(0.35, 1.0, h)) * smoothstep(0.0,0.12,h);
        vec3 c = mix(vec3(0.5,0.04,0.02), vec3(0.04,0.0,0.03), smoothstep(0.0,0.7,h) + n2*0.4);
        gl_FragColor = vec4(c, dens*0.85*uP); 
#include <colorspace_fragment>
}`,
    });
    this.storm = new THREE.Mesh(sg, sm); this.storm.renderOrder = -8; this.storm.frustumCulled = false;
    this.group.add(this.storm); this.disposables.push(sg, sm);
  }
  // ------------------------------------------------------------------ floor
  private buildFloor() {
    const geo = new THREE.CircleGeometry(95, 120); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, flatShading: true });
    const U = this.floorU = { ...this.U };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(transformed,1.0)).xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vWP; uniform float uT,uWave,uDis,uHeat,uHalf,uSplit; uniform vec4 uArc; uniform vec2 uOrg,uFwd,uRight;
        vec3 gEm = vec3(0.0);` + GLSL_NOISE)
        .replace('#include <color_fragment>', /* glsl */`
        float rr = length(vWP);
        if (rr > uWave) discard;
        if (uDis > 0.0 && h21(floor(vWP*3.0)+7.0) < uDis*1.05) discard;
        vec2 qo = vWP - uOrg; float lat = dot(qo, uRight);
        float inside = uHalf - abs(lat);
        if (uHalf > 0.01 && inside > 0.0 && length(qo) > 4.9) discard;
        vec2 p = floor(vWP*6.0)/6.0;
        vec3 vo = voro(p*0.30); float edge = vo.y - vo.x;
        float crack = 1.0 - smoothstep(0.0, 0.07, edge);
        vec3 vb = voro(p*0.08+3.1); float big = 1.0 - smoothstep(0.0, 0.035, vb.y - vb.x);
        float n = fbm5(p*0.35);
        vec3 stone = mix(vec3(0.13,0.105,0.1), vec3(0.30,0.24,0.21), n) * (0.72 + 0.5*vo.z);
        stone *= 0.85 + 0.3*h21(floor(vWP*6.0));
        stone *= 0.7 + 0.42*smoothstep(0.02, 0.2, edge);
        stone = mix(stone, vec3(0.22,0.035,0.03), smoothstep(0.6,0.72,fbm5(p*0.05+9.0))*0.6);
        stone += vec3(0.5,0.45,0.38)*step(0.985, h21(floor(vWP*10.0)+3.3))*0.3;
        stone += vec3(0.08,0.055,0.045)*step(0.9, h21(floor(vWP*3.0)+1.7))*(1.0-crack);
        float heat = (crack*0.8 + big*1.3) * (0.35 + 0.65*fbm3(p*0.7 + uT*0.35));
        gEm = vec3(1.0,0.26,0.05)*heat*uHeat*2.3;
        float ang = atan(vWP.y, vWP.x);
        float s = mod((ang - uArc.y)*uArc.z + 6.28318, 6.28318);
        float inArc = (s < uArc.w) ? 1.0 : 0.0;
        float dR = abs(rr - uArc.x);
        float w = 2.9 + 0.9*fbm3(vec2(s*9.0, 2.0));
        float tr = (1.0 - smoothstep(w*0.5, w, dR)) * inArc * smoothstep(0.0, 0.05, uArc.w - s);
        float core = (1.0 - smoothstep(0.0, w*0.42, dR + 0.6*fbm3(p*1.1 - uT*0.5))) * inArc * smoothstep(0.0,0.05,uArc.w - s);
        stone = mix(stone, vec3(0.025,0.015,0.012), tr);
        gEm += vec3(1.0,0.32,0.05)*core*(2.6+1.6*fbm3(p*2.0+uT)) + vec3(1.0,0.12,0.02)*tr*0.35;
        float lip = (uHalf > 0.01 && inside <= 0.0 && length(qo) > 4.9) ? (1.0 - smoothstep(0.0, 2.2, -inside)) : 0.0;
        gEm += vec3(1.0,0.35,0.06)*lip*(2.2 + 1.2*vnz(vec2(dot(qo,uFwd)*1.3, uT*4.0)));
        stone = mix(stone, vec3(0.03,0.01,0.01), lip*0.8);
        float isl = (uHalf > 0.01 && length(qo) > 4.9) ? (1.0 - smoothstep(0.0, 0.5, abs(length(qo) - 4.9))) * step(abs(lat), uHalf) : 0.0;
        gEm += vec3(1.0,0.4,0.1)*isl*2.0;
        float wf = smoothstep(uWave-5.0, uWave, rr);
        gEm += vec3(1.0,0.12,0.05)*wf*2.8 + vec3(0.8,0.7,0.7)*pow(wf,6.0);
        stone *= 1.0 - 0.55*wf;
        diffuseColor = vec4(stone, 1.0);`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm;');
    };
    mat.customProgramCacheKey = () => 'hulao-floor';
    this.floor = new THREE.Mesh(geo, mat); this.floor.position.y = 0.035; this.floor.receiveShadow = true; this.floor.frustumCulled = false;
    this.group.add(this.floor); this.disposables.push(geo, mat);
  }
  // ------------------------------------------------------------------ chasm (group local +x = fwd, local z = lateral)
  private buildChasm() {
    const G = this.chasmGroup; this.group.add(G);
    const lavaU = this.lavaU = { uT: this.U.uT };
    const lavaMat = new THREE.ShaderMaterial({ uniforms: lavaU, fog: false, vertexShader: `varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec3 vP; uniform float uT; void main(){
        vec2 p = floor(vP.xz*2.0)/2.0; float n = fbm5(p*0.12 + vec2(uT*0.06, -uT*0.04)); float cr = 1.0-smoothstep(0.0,0.12, abs(n-0.5));
        float v = fbm3(p*0.4 - uT*0.2);
        vec3 c = mix(vec3(0.5,0.05,0.0), vec3(1.0,0.45,0.05), v) * (1.6 + 1.6*cr) + vec3(1.0,0.8,0.4)*pow(cr,3.0);
        gl_FragColor = vec4(c, 1.0); 
#include <colorspace_fragment>
}` });
    this.lava = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), lavaMat); this.lava.position.y = -26; this.lava.frustumCulled = false;
    G.add(this.lava);
    const cliffMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: false, uniforms: { uT: this.U.uT }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT; void main(){
        vec2 q = floor(vec2(vUv.x*170.0, vUv.y*26.0)*3.0)/3.0;
        float strata = fbm3(vec2(q.x*0.07, q.y*0.9)); float n = fbm5(q*0.25);
        vec3 rock = mix(vec3(0.07,0.04,0.04), vec3(0.30,0.15,0.1), strata*n*1.6);
        float depth = 1.0 - vUv.y;
        float vein = 1.0-smoothstep(0.0,0.08, abs(fbm5(q*0.4+4.0)-0.5));
        vec3 c = rock + vec3(1.0,0.3,0.05)*(vein*0.9*(0.4+depth) + pow(depth,2.2)*1.6);
        gl_FragColor = vec4(c, 1.0); 
#include <colorspace_fragment>
}` });
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(170, 26), cliffMat); m.position.y = -13; m.frustumCulled = false; G.add(m); this.cliffs.push(m); }
    this.mesa = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 3.6, 26, 12), new THREE.MeshStandardMaterial({ color: 0x2a1c16, roughness: 0.95, flatShading: true, emissive: 0x2a0600 }));
    this.mesa.position.y = -13 + 0.03; this.mesa.receiveShadow = true; G.add(this.mesa);
    const lu = this.lipU = { uT: this.U.uT, uA: { value: 0 } };
    const lipMat = new THREE.ShaderMaterial({ uniforms: lu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT,uA; void main(){
        float h = vUv.y; float n = fbm5(vec2(vUv.x*60.0, h*3.0 - uT*6.0));
        float f = pow(1.0-h, 1.4)*smoothstep(0.1,0.7,n+(1.0-h)*0.55);
        vec3 c = vec3(1.0,0.28,0.05)*f*2.0 + vec3(1.0,0.85,0.5)*pow(1.0-h,7.0)*1.4;
        gl_FragColor = vec4(c*uA, 1.0); }` });
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(170, 9).translate(0, 4.5, 0), lipMat); m.frustumCulled = false; m.renderOrder = 4; G.add(m); this.lipFire.push(m); }
    this.disposables.push(lavaMat, cliffMat, lipMat);
    G.visible = false;
  }
  // ------------------------------------------------------------------ walls, towers, pillars, weapons, banners
  private buildWalls() {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const wallM = this.std(0x4a3a36, { fall: true, emissive: 0x120200, brick: true });
    const merlonM = this.std(0x5a443e, { fall: true, emissive: 0x160300, brick: true });
    const towerM = this.std(0x3a2c2c, { fall: true, emissive: 0x140200, brick: true });
    const roofM = this.std(0x1c0b0b, { fall: true, emissive: 0x240400 });
    const ironM = this.std(0x26242a, {});
    const SEG = 72;
    const q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    this.inst(box, wallM, SEG, (i, m, c) => {
      const a = i / SEG * Math.PI * 2, len = Math.PI * 2 * WALL_R / SEG * 1.03;
      q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * WALL_R, 7.5, Math.sin(a) * WALL_R), q, sc.set(len, 15, 4.2));
      c.setHSL(0.03, 0.3, 0.17 + hash(i) * 0.08);
    });
    this.inst(box, merlonM, SEG, (i, m, c) => {
      const a = (i + 0.25) / SEG * Math.PI * 2, len = Math.PI * 2 * WALL_R / SEG * 0.5;
      q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * WALL_R, 16.1, Math.sin(a) * WALL_R), q, sc.set(len, 1.8, 4.6));
      c.setHSL(0.02, 0.28, 0.12 + hash(i + 9) * 0.07);
    });
    // lit arrow-slits and pilasters give the inner wall face scale and life
    const slitM = this.std(0x000000, { fall: true, emissive: 0xff5a14 }), pilM = this.std(0x4a3a36, { fall: true, emissive: 0x120200, brick: true });
    this.inst(box, slitM, 72, (i, m, c) => { const a = (i + 0.5) / 72 * Math.PI * 2, R = WALL_R - 2.18; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * R, 9.5 + (i % 2) * 3.2, Math.sin(a) * R), q, sc.set(0.5, 2.0, 0.3)); c.setHex(i % 5 === 0 ? 0xffd060 : 0xff6a1a); });
    this.inst(box, pilM, 36, (i, m, c) => { const a = i / 36 * Math.PI * 2, R = WALL_R - 2.7; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * R, 8.2, Math.sin(a) * R), q, sc.set(2.4, 16.4, 1.3)); c.setHSL(0.03, 0.3, 0.2 + hash(i + 40) * 0.07); });
    const TN = 12, tAngles = Array.from({ length: TN }, (_, i) => (i + 0.5) / TN * Math.PI * 2);
    const TR = WALL_R + 1.5;
    this.inst(box, towerM, TN, (i, m, c) => { const a = tAngles[i]; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * TR, 12 + (i % 3) * 1.5, Math.sin(a) * TR), q, sc.set(8, 24 + (i % 3) * 3, 8)); c.setHSL(0.02, 0.28, 0.1 + hash(i) * 0.05); });
    this.inst(new THREE.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4), roofM, TN, (i, m, c) => { const a = tAngles[i]; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); const H = 24 + (i % 3) * 3; m.compose(ps.set(Math.cos(a) * TR, H + 3.8, Math.sin(a) * TR), q, sc.set(13, 7.6, 13)); c.setHex(0x2a1010); });
    this.inst(box, ironM, TN * 2, (i, m, c) => { const k = i >> 1, a = tAngles[k]; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); const H = 24 + (k % 3) * 3, R = TR - 4.3; ps.set(Math.cos(a) * R + (i % 2 ? 1 : -1) * Math.sin(a) * 2.6, H - 3, Math.sin(a) * R - (i % 2 ? 1 : -1) * Math.cos(a) * 2.6); m.compose(ps, q, sc.set(0.7, 0.7, 0.7)); c.setHex(0xff7a20); });
    const PN = 18, pillarM = this.std(0x3c3030, { emissive: 0x100200, brick: true });
    this.inst(new THREE.CylinderGeometry(1, 1.25, 1, 8), pillarM, PN, (i, m, c) => { const a = (i + 0.5) / PN * Math.PI * 2 + 0.07, R = 35; q.identity(); m.compose(ps.set(Math.cos(a) * R, 10.5, Math.sin(a) * R), q, sc.set(1.0, 21, 1.0)); c.setHSL(0.03, 0.15, 0.22); });
    this.inst(new THREE.TorusGeometry(1.5, 0.13, 5, 12).rotateX(Math.PI / 2), ironM, PN * 4, (i, m, c) => { const k = i >> 2, a = (k + 0.5) / PN * Math.PI * 2 + 0.07, R = 35; q.setFromEuler(e.set((i % 3) * 0.1, i, 0)); m.compose(ps.set(Math.cos(a) * R, 3 + (i & 3) * 4.6, Math.sin(a) * R), q, sc.set(1, 1, 1)); c.setHex(0x55525c); });
    this.inst(box, ironM, PN * 2, (i, m, c) => { const k = i >> 1, a = (k + 0.5) / PN * Math.PI * 2 + 0.07, R = 35; q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0)); m.compose(ps.set(Math.cos(a) * R, 22.4, Math.sin(a) * R), q, sc.set(i % 2 ? 0.35 : 3.6, i % 2 ? 3.2 : 0.5, 0.5)); c.setHex(0x6d6a74); });
    const wm = this.std(0x4a4650, { knock: true, emissive: 0x1a0200 });
    this.inst(box, wm, 240, (i, m, c) => {
      const a = hash(i) * Math.PI * 2, r = 7 + Math.sqrt(hash(i + 50)) * 31, L = 2.2 + hash(i + 7) * 3.6;
      q.setFromEuler(e.set((hash(i + 3) - 0.5) * 0.5, hash(i + 4) * 6, (hash(i + 5) - 0.5) * 0.5));
      m.compose(ps.set(Math.cos(a) * r, L / 2 - 0.4, Math.sin(a) * r), q, sc.set(0.14 + hash(i + 1) * 0.1, L, 0.14));
      c.setHSL(0.06 * hash(i + 2), 0.15, 0.25 + hash(i + 8) * 0.25);
    });
    const BN = 30, poleM = this.std(0x2a1a14, { knock: true });
    const bpos = Array.from({ length: BN }, (_, i) => ({ a: i / BN * Math.PI * 2 + 0.11 * (i % 2), r: 29 + (i % 3) * 3 }));
    this.inst(box, poleM, BN, (i, m, c) => { const { a, r } = bpos[i]; q.identity(); m.compose(ps.set(Math.cos(a) * r, 4.8, Math.sin(a) * r), q, sc.set(0.22, 9.6, 0.22)); c.setHex(0x3a261a); });
    const clothGeo = new THREE.PlaneGeometry(4.6, 3.0, 10, 4).translate(2.4, 0, 0);
    const clothMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, uniforms: { ...this.U },
      vertexShader: '#define KNOCK\n' + WARP + `
varying vec2 vUv; uniform float uT; void main(){ vUv = uv;
        vec4 p = instanceMatrix*vec4(position,1.0); vec3 base = instanceMatrix[3].xyz - vec3(0.0, 3.2, 0.0); float k = uv.x;
        p.z += sin(uT*5.0 + p.x*0.9 + base.x)*0.5*k + sin(uT*9.0+p.y*2.0)*0.12*k; p.y += sin(uT*6.0+base.z)*0.2*k;
        p.xyz = realmWarp(p.xyz, base); gl_Position = projectionMatrix*viewMatrix*p; }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT; void main(){
        float burn = fbm5(vec2(vUv.x*6.0 - uT*1.5, vUv.y*4.0)); float edge = vUv.x + (burn-0.5)*0.55;
        if (edge > 0.98) discard;
        float flame = smoothstep(0.55, 0.98, edge);
        vec3 cloth = mix(vec3(0.5,0.03,0.04), vec3(0.14,0.01,0.02), vUv.x*0.7) * (0.8 + 0.4*sin(vUv.y*30.0));
        vec3 c = mix(cloth, vec3(1.0,0.45,0.08)*2.4, flame) + vec3(1.0,0.8,0.3)*pow(flame, 4.0);
        gl_FragColor = vec4(c, 1.0); 
#include <colorspace_fragment>
}` });
    this.banners = new THREE.InstancedMesh(clothGeo, clothMat, BN); this.banners.frustumCulled = false;
    const mm = new THREE.Matrix4();
    for (let i = 0; i < BN; i++) { const { a, r } = bpos[i]; q.identity(); mm.compose(ps.set(Math.cos(a) * r, 8.0, Math.sin(a) * r), q, sc.set(1, 1, 1)); this.banners.setMatrixAt(i, mm); }
    this.group.add(this.banners); this.disposables.push(clothGeo, clothMat, box);
  }
  // ------------------------------------------------------------------ cuttables
  private buildCuttables() {
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1.15, 1, 8), cone = new THREE.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4);
    const stone = new THREE.MeshStandardMaterial({ color: 0x6a5048, roughness: 0.95, flatShading: true, emissive: 0x160300 });
    stone.onBeforeCompile = sh => patchBrick(sh, 1.2); stone.customProgramCacheKey = () => 'hulao-cut-brick';
    const roof = new THREE.MeshStandardMaterial({ color: 0x1c0b0b, roughness: 0.9, flatShading: true, emissive: 0x240400 });
    const flashGeo = new THREE.PlaneGeometry(1, 1);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.disposables.push(box, cyl, cone, stone, roof, flashGeo, flashMat);
    const mk = (kind: 'pillar' | 'tower', a: number, R: number, H: number, cutFrac: number) => {
      const base = V(Math.cos(a) * R, 0, Math.sin(a) * R), h1 = H * cutFrac, h2 = H - h1, gw = kind === 'pillar' ? 1.8 : 6.5;
      const lower = new THREE.Mesh(kind === 'pillar' ? cyl : box, stone); lower.scale.set(gw, h1, gw); lower.position.set(base.x, h1 / 2, base.z);
      const upper = new THREE.Group();
      const body = new THREE.Mesh(kind === 'pillar' ? cyl : box, stone); body.scale.set(gw, h2, gw); body.position.y = h2 / 2; upper.add(body);
      if (kind === 'tower') { const r = new THREE.Mesh(cone, roof); r.scale.set(11, 6.5, 11); r.position.y = h2 + 3.2; upper.add(r); }
      else { const t = new THREE.Mesh(box, stone); t.scale.set(4.2, 0.6, 0.6); t.position.y = h2 + 0.3; upper.add(t); }
      upper.position.set(base.x, h1, base.z);
      const flash = new THREE.Mesh(flashGeo, flashMat.clone()); this.disposables.push(flash.material as THREE.Material); flash.visible = false; flash.renderOrder = 6;
      lower.receiveShadow = true; lower.frustumCulled = false; upper.traverse(o => { o.frustumCulled = false; });
      this.group.add(lower, upper, flash);
      this.cuts.push({ lower, upper, base, h1, tc: 1e9, dir: V(), flash, burst: false, kind });
    };
    for (let i = 0; i < 6; i++) mk('pillar', i / 6 * Math.PI * 2 + 0.52, 30, 17, 0.55);
    for (let i = 0; i < 6; i++) mk('tower', i / 6 * Math.PI * 2 + 0.2, 47, 32, 0.5);
  }
  // ------------------------------------------------------------------ anti-gravity floaters
  private buildFloaters() {
    const mkF = (geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, n: number, rMin: number, rMax: number, hMin: number, hMax: number, sMin: number, sMax: number, elong: THREE.Vector3) => {
      mat.color.set(0xffffff);
      const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.count = 0; mesh.castShadow = false;
      const f: Floater = { mesh, n, cap: n, p: [], h: [], s: [], ts: [], spin: [], vb: [], rot: [], elong, ps: [], ready: [] };
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const a = hash(i * 3 + n) * Math.PI * 2, r = rMin + Math.sqrt(hash(i * 5 + 1 + n)) * (rMax - rMin);
        f.p.push(V(Math.cos(a) * r, 0, Math.sin(a) * r)); f.h.push(hMin + hash(i * 7 + 2) * (hMax - hMin)); f.s.push(sMin + hash(i * 11 + 3) * (sMax - sMin));
        f.ts.push(2.0 + hash(i * 13 + 4) * 0.55); f.spin.push(V((hash(i + 91) - 0.5) * 1.6, (hash(i + 92) - 0.5) * 1.6, (hash(i + 93) - 0.5) * 1.6));
        f.vb.push(V(Math.cos(a), 0.0, Math.sin(a))); f.rot.push(new THREE.Euler(hash(i) * 6, hash(i + 1) * 6, hash(i + 2) * 6)); f.ps.push(V()); f.ready.push(false);
        c.setHSL(0.03 * hash(i), 0.2, 0.12 + hash(i + 4) * 0.2); mesh.setColorAt(i, c);
      }
      this.group.add(mesh); this.floaters.push(f); this.disposables.push(geo, mat);
    };
    const rockM = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true, emissive: 0x2a0600 });
    const metalM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.4, flatShading: true, emissive: 0x240400 });
    mkF(voxelRock(3), rockM(), 70, 4, 36, 4, 30, 0.8, 2.6, V(1, 0.8, 1));
    mkF(voxelRock(11), rockM(), 60, 4, 36, 4, 30, 0.7, 2.2, V(1.1, 0.7, 1));
    mkF(new THREE.BoxGeometry(1, 1, 1), rockM(), 60, 8, 40, 6, 32, 1.2, 2.8, V(1.5, 0.45, 1));
    mkF(new THREE.BoxGeometry(1, 1, 1), metalM, 50, 6, 38, 5, 30, 0.9, 1.5, V(0.07, 0.07, 4.2));
  }
  // ------------------------------------------------------------------ black-red thunder columns
  private buildBolts() {
    const N = 26, SEG = 16, pos = new Float32Array(N * SEG * 2 * 3), uv = new Float32Array(N * SEG * 2 * 2), idx: number[] = [];
    for (let b = 0; b < N; b++) for (let i = 0; i < SEG; i++) {
      const o = (b * SEG + i) * 2; uv.set([i / (SEG - 1), 0, i / (SEG - 1), 1], o * 2);
      if (i < SEG - 1) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float e = 1.0-abs(vUv.y-0.5)*2.0;
        float rim = smoothstep(0.0,0.3,e)*(1.0-smoothstep(0.3,0.72,e)); float core = smoothstep(0.55,0.8,e);
        vec3 c = vec3(1.0,0.1,0.04)*rim*3.0*(0.6+0.4*vUv.x) + vec3(0.9,0.5,0.4)*pow(e,40.0)*0.4; gl_FragColor = vec4(c, max(rim*0.35, core*0.95)); }` });
    const glow = new THREE.Mesh(geo, m); glow.frustumCulled = false; glow.renderOrder = 7; glow.userData.w = 1.9;
    this.group.add(glow); this.bolts = { glow, pos, N, SEG }; this.disposables.push(geo, m);
  }
  // ------------------------------------------------------------------ spherical slash cage + slash waves
  private buildCage() {
    const geo = new THREE.RingGeometry(0.965, 1.0, 72, 1);
    for (let i = 0; i < 9; i++) {
      const u = { uT: this.U.uT, uA: { value: 0 }, uS: { value: i * 3.7 } };
      const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: GLSL_NOISE + `varying vec3 vP; uniform float uT,uA,uS; void main(){ float a = atan(vP.y,vP.x); float n = fbm3(vec2(a*3.0+uS, uT*3.0)); vec3 c = mix(vec3(1.0,0.08,0.04), vec3(1.0,0.85,0.7), smoothstep(0.55,0.9,n))*2.6; gl_FragColor = vec4(c*uA*(0.5+n),1.0); }` });
      const mesh = new THREE.Mesh(geo, m); mesh.visible = false; mesh.frustumCulled = false; this.group.add(mesh); this.cage.push(mesh); this.cageU.push(u); this.disposables.push(m);
    }
    this.disposables.push(geo);
  }
  private buildSlashes() {
    const geo = crescentGeo(1, 0.55, -1.25, 1.25, 40);
    for (let i = 0; i < 10; i++) {
      const u = { uT: this.U.uT, uA: { value: 0 } };
      const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT,uA; void main(){ float e = 1.0-vUv.y; float n = fbm3(vec2(vUv.x*8.0 - uT*12.0, vUv.y*3.0));
          vec3 c = vec3(1.0,0.1,0.05)*(0.5+e*1.6)*(0.6+n) + vec3(1.0,0.9,0.8)*pow(e,6.0)*2.4; gl_FragColor = vec4(c*uA,1.0); }` });
      const mesh = new THREE.Mesh(geo, m); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 6; this.group.add(mesh); this.slashes.push({ mesh, u }); this.disposables.push(m);
    }
    this.disposables.push(geo);
  }
  private buildGate() {
    const u = this.gateU = { uT: this.U.uT, uA: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: GLSL_NOISE + `varying vec2 vUv; uniform float uT,uA; void main(){ vec2 p = vUv-0.5; float d = length(p)*2.0, a = atan(p.y,p.x);
        float sw = fbm5(vec2(a*2.0 + uT*3.0 + d*6.0, d*4.0 - uT*5.0));
        float ring = smoothstep(0.78,0.92,d)*(1.0-smoothstep(0.96,1.0,d));
        float inner = (1.0-smoothstep(0.0,0.86,d))*(0.4+sw*1.2);
        vec3 c = vec3(1.0,0.2,0.04)*(inner*1.4 + ring*2.4*(0.6+sw)) + vec3(1.0,0.9,0.6)*pow(ring,3.0)*1.4;
        if (d>1.0) discard; gl_FragColor = vec4(c*uA,1.0); }` });
    this.gate = new THREE.Mesh(new THREE.CircleGeometry(1, 48), m); this.gate.visible = false; this.gate.frustumCulled = false; this.gate.renderOrder = 6;
    this.group.add(this.gate); this.disposables.push(m, this.gate.geometry);
  }
  private buildPlanted() {
    const P = this.planted, iron = new THREE.MeshStandardMaterial({ color: 0x3a3844, roughness: 0.5, metalness: 0.5, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe5b043, roughness: 0.5, metalness: 0.4, flatShading: true, emissive: 0x6a3a00 });
    const hot = new THREE.MeshStandardMaterial({ color: 0xff7a20, emissive: 0xff4a10, emissiveIntensity: 2.2, flatShading: true });
    const lac = new THREE.MeshStandardMaterial({ color: 0x1a0a0c, roughness: 0.8, flatShading: true });
    const b = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rz = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); k.rotation.z = rz; P.add(k); this.disposables.push(k.geometry); return k; };
    b(0.32, 11, 0.32, lac, 0, 5.5, 0); for (let i = 0; i < 6; i++) b(0.4, 0.2, 0.4, gold, 0, 0.8 + i * 1.8, 0);
    b(0.6, 0.9, 0.6, gold, 0, 11.3, 0); b(0.5, 0.5, 0.5, hot, 0, 11.9, 0); b(0.22, 3.2, 0.5, iron, 0, 13.7, 0); b(0.1, 3.0, 0.52, hot, 0, 13.7, 0);
    for (const s of [-1, 1]) { b(0.3, 0.3, 0.5, iron, s * 0.9, 12.2, 0, s * 0.2); b(0.3, 0.3, 0.5, iron, s * 1.7, 12.9, 0, s * 0.7); b(0.3, 0.3, 0.5, iron, s * 2.1, 13.9, 0, s * 1.3); b(0.2, 0.2, 0.52, hot, s * 1.5, 12.7, 0, s * 0.55); b(0.4, 0.4, 0.5, gold, s * 2.2, 14.6, 0, s * 1.6); }
    P.visible = false; this.group.add(P); this.disposables.push(iron, gold, hot, lac);
  }
  // ------------------------------------------------------------------ voxel horizon, fire braziers, battlefield litter
  private buildScenery() {
    const box = new THREE.BoxGeometry(1, 1, 1), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), m4 = new THREE.Matrix4(), col = new THREE.Color();
    // — a pixel-art mountain range ringing the whole realm: stacked tonal bands, blood-moon rim light on the top band, lava glow at the foot
    const COLS = 220, bands = [0x14060a, 0x2a0a10, 0x4a1214, 0x7a2214];
    const mt = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.disposables.push(mt);
    const mm = new THREE.InstancedMesh(box, mt, COLS * 4); let n = 0;
    for (let i = 0; i < COLS; i++) {
      const a = i / COLS * Math.PI * 2, r = 150 + hash(i * 3) * 34, w = (Math.PI * 2 * r / COLS) * 1.12;
      const h = 26 + 46 * Math.pow(0.5 + 0.5 * Math.sin(a * 5 + hash(i) * 2) * Math.sin(a * 2.3 + 1.1), 1.2) + hash(i + 9) * 22, hq = Math.round(h / 3) * 3;
      q.setFromEuler(e.set(0, -(a + Math.PI / 2), 0));
      for (let b = 0; b < 4; b++) { const y0 = hq * (b === 0 ? 0 : [0, 0.3, 0.62, 0.86][b]), y1 = hq * [0.3, 0.62, 0.86, 1][b]; m4.compose(ps.set(Math.cos(a) * r, (y0 + y1) / 2 - 2, Math.sin(a) * r), q, sc.set(w, y1 - y0 + 0.2, 16 + hash(i + b) * 10)); mm.setMatrixAt(n, m4); col.setHex(bands[b]).multiplyScalar(0.8 + hash(i * 5 + b) * 0.5); mm.setColorAt(n, col); n++; }
    }
    mm.count = n; mm.frustumCulled = false; this.group.add(mm); this.disposables.push(mm);
    // — braziers on the inside of the wall, ringed pillars of fire: voxel stone bowl + rising flame cubes
    const bowlM = this.std(0x3a2c2a, { fall: true, emissive: 0x180400, brick: true }), BN = 28, BR = 36.5;
    const bpos: THREE.Vector3[] = []; for (let i = 0; i < BN; i++) { const a = (i + 0.5) / BN * Math.PI * 2 + 0.05; bpos.push(V(Math.cos(a) * BR, 0, Math.sin(a) * BR)); }
    this.braziers = bpos;
    this.inst(box, bowlM, BN, (i, m, c) => { const p = bpos[i]; q.identity(); m.compose(ps.set(p.x, 1.1, p.z), q, sc.set(1.1, 2.2, 1.1)); c.setHSL(0.03, 0.2, 0.2); });
    this.inst(box, bowlM, BN, (i, m, c) => { const p = bpos[i]; q.identity(); m.compose(ps.set(p.x, 2.35, p.z), q, sc.set(2.0, 0.5, 2.0)); c.setHSL(0.04, 0.2, 0.26); });
    const fm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); this.disposables.push(fm);
    this.flames = new THREE.InstancedMesh(box, fm, BN * 6); this.flames.frustumCulled = false; this.flames.count = 0;
    const hot = [0xfff0b0, 0xffd060, 0xffa030, 0xff7a1a, 0xff4a10, 0xff3008];
    for (let i = 0; i < BN * 6; i++) { col.setHex(hot[i % 6]).multiplyScalar(2.2); this.flames.setColorAt(i, col); }
    this.group.add(this.flames); this.disposables.push(this.flames);
    // — litter: bones, splinters, iron scraps, and dented shields that the lap of Xích Thố really kicks over (KNOCK)
    const litM = this.std(0xffffff, { knock: true, emissive: 0x160300 });
    this.inst(box, litM, 520, (i, m, c) => {
      const a = hash(i * 1.7) * Math.PI * 2, r = 5 + Math.sqrt(hash(i + 70)) * 34, L = 0.2 + hash(i + 3) * 0.5, kind = i % 4;
      q.setFromEuler(e.set((hash(i + 5) - 0.5) * 0.6, hash(i + 6) * 6.28, (hash(i + 8) - 0.5) * 0.6));
      m.compose(ps.set(Math.cos(a) * r, L * 0.3, Math.sin(a) * r), q, kind === 0 ? sc.set(0.12, 0.12, L * 2.4) : sc.set(L, L * 0.6, L * (0.5 + hash(i + 2))));
      c.setHex([0xd8cdb2, 0x5a3d28, 0x4a4a54, 0x7a1810][kind]).multiplyScalar(0.55 + hash(i + 4) * 0.5);
    });
    this.inst(box, litM, 90, (i, m, c) => {
      const a = hash(i * 2.3 + 5) * Math.PI * 2, r = 6 + Math.sqrt(hash(i + 20)) * 33;
      q.setFromEuler(e.set(-0.9 + hash(i + 1) * 0.5, hash(i + 2) * 6.28, 0)); m.compose(ps.set(Math.cos(a) * r, 0.5, Math.sin(a) * r), q, sc.set(1.5, 1.5, 0.14));
      c.setHex([0x8a1a14, 0x2a2024, 0xb8902c, 0x5a1010][i % 4]).multiplyScalar(0.7 + hash(i) * 0.4);
    });
  }
  // ------------------------------------------------------------------ pháp tướng: the spirit titan
  private buildSpirit() {
    const sp = this.spirit = buildLubao();
    const root = this.spiritRoot; root.add(sp.rig.root); root.visible = false;
    sp.rig.root.traverse(o => {
      const me = o as THREE.Mesh;
      if (!me.isMesh || !me.material || Array.isArray(me.material)) return;
      const src = me.material as THREE.MeshToonMaterial, em = src.emissive ? src.emissive.getHex() !== 0 : false;
      const nm = new THREE.MeshBasicMaterial({ color: em ? src.color.clone().multiplyScalar(1.5) : src.color.clone().multiply(new THREE.Color(0.34, 0.05, 0.07)), transparent: true, opacity: em ? 0.95 : 0.6, depthWrite: false, fog: false });
      if (em) nm.blending = THREE.AdditiveBlending;
      this.spiritMats.push(nm); me.material = nm; me.castShadow = false; me.renderOrder = 3; me.frustumCulled = false;
    });
    this.group.add(root);
    for (let i = 0; i < 2; i++) this.ribbons.push(new Ribbon(this, 30, 1.15, 3.2));
    for (let i = 0; i < 2; i++) this.ribbons.push(new Ribbon(this, 18, 0.2, 0.34));
  }
}

/** Verlet feather ribbon: distance-constrained chain with drag + wind, rendered as a camera-facing strip */
class Ribbon {
  P: THREE.Vector3[]; Q: THREE.Vector3[]; mesh: THREE.Mesh; pos: Float32Array; started = false;
  private readonly N: number; private tmp = V(); private tan = V(); private side = V();
  constructor(a: Assets, N: number, readonly seg: number, width: number) {
    this.N = N; this.P = Array.from({ length: N }, () => V()); this.Q = this.P.map(() => V());
    this.pos = new Float32Array(N * 6); const uv = new Float32Array(N * 4), idx: number[] = [];
    for (let i = 0; i < N; i++) { uv.set([i / (N - 1), 0, i / (N - 1), 1], i * 4); if (i < N - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, uniforms: { uA: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uA; void main(){ float s=vUv.x, e=abs(vUv.y-0.5)*2.0;
        float barb = 0.55+0.45*sin(s*90.0 + e*6.0);
        vec3 c = mix(vec3(0.95,0.08,0.06), vec3(0.45,0.0,0.05), s)*barb + vec3(1.0,0.8,0.35)*pow(e,5.0)*0.9 + vec3(1.0,0.55,0.2)*pow(1.0-s,6.0)*0.6;
        float al = (1.0-smoothstep(0.7,1.0,s))*(1.0-smoothstep(0.85,1.0,e)); gl_FragColor = vec4(c*1.15, al*uA); }` });
    this.mesh = new THREE.Mesh(geo, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; this.mesh.userData.width = width;
    a.group.add(this.mesh); a.disposables.push(geo, m);
  }
  update(anchor: THREE.Vector3, outward: THREE.Vector3, dt: number, wind: THREE.Vector3, cam: THREE.Camera, alpha: number) {
    const N = this.N, P = this.P, Q = this.Q;
    if (!this.started || P[0].distanceTo(anchor) > 40 * this.seg) { for (let i = 0; i < N; i++) { P[i].copy(anchor).addScaledVector(outward, i * this.seg * 0.3); Q[i].copy(P[i]); } this.started = true; }
    P[0].copy(anchor);
    const d = Math.min(dt, 1 / 30);
    if (d > 0) for (let i = 1; i < N; i++) {
      const v = this.tmp.copy(P[i]).sub(Q[i]).multiplyScalar(0.965); Q[i].copy(P[i]);
      P[i].add(v).addScaledVector(wind, d * d * 14 * (0.4 + i / N)); P[i].y += d * d * 6;
      P[i].addScaledVector(outward, d * d * 18 * (1 - i / N));
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < N; i++) {
      const dl = this.tmp.copy(P[i]).sub(P[i - 1]), L = dl.length() || 1e-4; P[i].copy(P[i - 1]).addScaledVector(dl, this.seg / L);
    }
    const w = this.mesh.userData.width as number;
    for (let i = 0; i < N; i++) {
      const prev = P[Math.max(0, i - 1)], next = P[Math.min(N - 1, i + 1)];
      this.tan.copy(next).sub(prev).normalize(); this.side.copy(cam.position).sub(P[i]).cross(this.tan).normalize();
      const k = w * Math.sin(Math.PI * Math.min(1, 0.12 + (i / (N - 1)) * 0.95)) * (1 - 0.25 * (i / N));
      this.pos.set([P[i].x - this.side.x * k, P[i].y - this.side.y * k, P[i].z - this.side.z * k, P[i].x + this.side.x * k, P[i].y + this.side.y * k, P[i].z + this.side.z * k], i * 6);
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.uA.value = alpha; this.mesh.visible = alpha > 0.01;
  }
}

// =====================================================================================================
const cache = new WeakMap<Game, Assets>();
export interface RealmOpts { org: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; lite: boolean }
type Rigged = { m: { rig: { j: Record<string, THREE.Object3D>; body: THREE.Object3D } }; yaw: number };

export class HuLaoRealm {
  readonly A: Assets; active = false; private o!: RealmOpts;
  private saved: { fog: [number, number, number]; bg: number; dim: number; amt: number; tint: THREE.Color; arena: boolean } | null = null;
  private bolts: Bolt[] = [];
  private moonDir = V();
  private slashInfo: ({ t0: number; from: THREE.Vector3; to: THREE.Vector3; life: number; roll: number } | undefined)[] = [];
  private cageT: number[] = Array(9).fill(1e9);
  private tmpM = new THREE.Matrix4(); private tmpQ = new THREE.Quaternion(); private tmpE = new THREE.Euler(); private tmpS = new THREE.Vector3(); private tmpP = new THREE.Vector3();
  readonly slamT = 3.85;
  onBoltStrike?: (x: number, z: number, big: boolean) => void;
  onCut?: (c: { base: THREE.Vector3; h: number; kind: string }) => void;
  center = V(0, 15, 0);
  /** 0..1: dusk creeping over the arena before the wave arrives (prologue) */
  pre = 0;

  constructor(private g: Game) { this.A = cache.get(g) ?? new Assets(g); cache.set(g, this.A); }

  static prewarm(g: Game) {
    if (g.headless || !g.renderer) return;
    const had = cache.has(g), r = new HuLaoRealm(g);
    if (had) return;
    const A = r.A, set = (on: boolean) => {
      A.group.visible = on; A.chasmGroup.visible = on; A.planted.visible = on; A.spiritRoot.visible = on; A.gate.visible = on;
      A.cage.forEach(c => { c.visible = on; }); A.slashes.forEach(c => { c.mesh.visible = on; });
      A.U.uWave.value = on ? 1000 : 0; A.U.uHalf.value = on ? 3 : 0; A.floaters.forEach(f => { f.mesh.count = on ? 1 : 0; }); A.ribbons.forEach(x => { x.mesh.visible = on; });
    };
    set(true);
    try { g.renderer.compile(g.scene, g.camera); } catch { /* the compile is only a warm-up */ }
    set(false);
  }

  begin(o: RealmOpts, seed: number) {
    const g = this.g, A = this.A, U = A.U; this.o = o; this.active = true;
    const fog = g.scene.fog as THREE.Fog | null, w = g.world;
    this.saved = { fog: fog ? [fog.color.getHex(), fog.near, fog.far] : [0, 70, 360], bg: g.scene.background instanceof THREE.Color ? g.scene.background.getHex() : 0, dim: w.mood.dim, amt: w.mood.amt, tint: w.mood.tint.clone(), arena: g.combatArena?.group.visible ?? false };
    U.uOrg.value.set(o.org.x, o.org.z); U.uFwd.value.set(o.fwd.x, o.fwd.z); U.uRight.value.set(o.right.x, o.right.z);
    U.uRise.value = 0; U.uSplit.value = 0; U.uHalf.value = 0; U.uWave.value = 0; U.uDis.value = 0; U.uHeat.value = 0.4; (U.uArc.value as THREE.Vector4).set(RING_R, 0, 1, 0);
    A.skyU.uN.value.set(o.right.x, 0, o.right.z).normalize();
    const el = 0.62; this.moonDir.set(o.fwd.x * Math.cos(el), Math.sin(el), o.fwd.z * Math.cos(el)).normalize(); A.skyU.uMoon.value.copy(this.moonDir);
    A.skyU.uP.value = 0; A.skyU.uSplit.value = 0; A.skyU.uFlash.value = 0; A.skyU.uCharge.value = 0; A.stormU.uP.value = 0; A.lipU.uA.value = 0;
    const yaw = Math.atan2(o.fwd.x, o.fwd.z);
    A.chasmGroup.position.set(o.org.x, 0, o.org.z); A.chasmGroup.rotation.y = yaw - Math.PI / 2; A.chasmGroup.visible = false;
    A.floaters.forEach(f => { f.ready.fill(false); f.mesh.count = 0; f.cap = o.lite ? Math.floor(f.n * 0.45) : f.n; });
    this.bolts = []; const rs = (n: number) => hash(seed * 0.37 + n * 1.91);
    let n = 0; const add = (t0: number, big: boolean, x?: number, z?: number) => { const a = rs(n) * Math.PI * 2, r = 4 + Math.sqrt(rs(n + 100)) * 40; this.bolts.push({ t0, dur: big ? 0.45 : 0.3, x: x ?? Math.cos(a) * r, z: z ?? Math.sin(a) * r, seed: rs(n + 200) * 50, fired: false, big }); n++; };
    for (let i = 0; i < 9; i++) add(0.12 + i * 0.07, true, Math.cos(i * 0.7) * (8 + i * 4), Math.sin(i * 0.7) * (8 + i * 4));
    const N2 = o.lite ? 12 : 22; for (let i = 0; i < N2; i++) add(2.05 + i * (1.5 / N2), i % 4 === 0);
    for (let i = 0; i < 5; i++) add(3.3 + i * 0.07, true);
    for (let i = 0; i < 6; i++) add(3.9 + i * 0.12, true);
    A.group.visible = true; A.statics.forEach(m => { m.visible = true; });
    for (const c of A.cuts) { c.tc = 1e9; c.burst = false; c.upper.position.set(c.base.x, c.h1, c.base.z); c.upper.rotation.set(0, 0, 0); c.flash.visible = false; }
    this.slashInfo = []; this.cageT.fill(1e9);
  }

  /** aim slash k (born at the victim anchor) at cuttable `target`; returns its arrival time */
  slash(k: number, t0: number, target: number, life = 0.42) {
    const A = this.A, c = A.cuts[target % A.cuts.length], from = this.center.clone();
    const to = c.base.clone().setY(c.h1 + 0.5), ang = Math.atan2(to.x - from.x, to.z - from.z);
    c.tc = t0 + life; c.dir.set(Math.sin(ang), 0, Math.cos(ang)).multiplyScalar(0.8);
    this.slashInfo[k % 10] = { t0, from, to, life, roll: (k % 2 ? 1 : -1) * (0.3 + hash(k) * 0.55) };
    return t0 + life;
  }
  /** a slash that does not cut anything: it just flies outward */
  slashFree(k: number, t0: number, ang: number, life = 0.45) {
    const from = this.center.clone(), to = from.clone().add(V(Math.sin(ang) * 46, (hash(k) - 0.5) * 18, Math.cos(ang) * 46));
    this.slashInfo[k % 10] = { t0, from, to, life, roll: (k % 2 ? 1 : -1) * (0.4 + hash(k + 3) * 0.6) };
  }
  cageRing(k: number, t0: number) { this.cageT[k % 9] = t0; }
  setArc(angle0: number, dir: number, swept: number) { (this.A.U.uArc.value as THREE.Vector4).set(RING_R, angle0, dir, Math.max(0, swept)); }

  update(t: number, dt: number) {
    if (!this.active) return;
    const g = this.g, A = this.A, U = A.U, o = this.o, w = g.world, S = this.saved!;
    const out = smooth(5.45, 6.3, t);
    const wave = smooth(0.1, 0.72, t) * 125, sky = smooth(0.12, 0.62, t) * (1 - out), env = Math.max(0, smooth(0.12, 0.6, t) - out);
    U.uWave.value = out > 0 ? 125 : wave; U.uDis.value = out;
    U.uRise.value = smooth(0.2, 1.35, t) * (1 - smooth(5.6, 6.3, t));
    const split = smooth(this.slamT, this.slamT + 0.55, t) * (1 - smooth(5.5, 6.25, t));
    U.uSplit.value = split; U.uHalf.value = CHASM_HALF * split; A.skyU.uSplit.value = split;
    U.uHeat.value = 0.35 + 0.55 * smooth(0.3, 2.0, t) + 0.5 * smooth(this.slamT, this.slamT + 1, t);
    A.skyU.uP.value = sky; A.stormU.uP.value = sky;
    A.skyU.uCharge.value = smooth(3.0, 3.62, t) * (t < this.slamT ? 1 : Math.max(0, 1 - (t - this.slamT) * 3));
    A.skyU.uFlash.value = t >= this.slamT ? Math.max(0, 0.38 - (t - this.slamT) * 1.1) : (t > 0.1 && t < 0.3 ? 0.5 * (1 - (t - 0.1) / 0.2) : 0);
    A.skyU.uMoon.value.copy(this.moonDir);
    A.chasmGroup.visible = split > 0.002; A.mesa.visible = split > 0.01;
    A.cliffs[0].position.z = -CHASM_HALF * split; A.cliffs[1].position.z = CHASM_HALF * split;
    A.lipFire[0].position.z = -CHASM_HALF * split; A.lipFire[1].position.z = CHASM_HALF * split;
    A.lipU.uA.value = Math.min(1, split * 1.6) * 0.5 * (1 - smooth(4.4, 5.3, t));
    const arena = g.combatArena;
    if (arena) arena.group.visible = sky < 0.985 || out > 0 ? S.arena : false;
    const fog = g.scene.fog as THREE.Fog | null;
    if (fog) { const ev = Math.max(env, this.pre); fog.color.setHex(S.fog[0]).lerp(this.tmpFog.set(0x2a0507), ev); fog.near = THREE.MathUtils.lerp(S.fog[1], 34, ev); fog.far = THREE.MathUtils.lerp(S.fog[2], 250, ev); }
    if (g.scene.background instanceof THREE.Color && fog) g.scene.background.copy(fog.color);
    w.mood.tint.set(0xff2410); w.mood.amt = Math.max(S.amt, 0.62 * Math.max(env, this.pre)); w.mood.dim = Math.max(S.dim, (0.5 + 0.15 * smooth(2, 3.5, t)) * Math.max(env, this.pre));
    this.updateCuts(t); this.updateFloaters(t); this.updateBolts(t); this.updateSlashes(t); this.updateBraziers();
    A.planted.visible = t >= this.slamT + 0.02 && out < 0.9;
    if (A.planted.visible) {
      const k = smooth(this.slamT, this.slamT + 0.12, t), p = A.planted;
      p.position.set(o.org.x + o.right.x * 2.6, 0.03 - (1 - k) * 22, o.org.z + o.right.z * 2.6); p.rotation.set(0.05, Math.atan2(o.fwd.x, o.fwd.z), -0.07); p.scale.setScalar(1 - out * 0.5);
    }
    for (let i = 0; i < 9; i++) {
      const m = A.cage[i], age = t - this.cageT[i], u = A.cageU[i], live = age >= 0 && t < this.slamT + 0.02 && out < 0.5;
      m.visible = live;
      if (live) {
        const k = smooth(0, 0.18, age), fadeOut = 1 - smooth(this.slamT - 0.3, this.slamT, t);
        m.scale.setScalar(4.2 + (i % 5) * 0.9 + (1 - k) * 6); m.position.copy(this.center); m.position.y += Math.sin(t * 2 + i) * 0.1;
        m.rotation.set(i * 0.62 + t * 0.5 * (i % 2 ? 1 : -1), i * 1.07 + t * 0.35, i * 0.4); u.uA.value = k * fadeOut * 0.85;
      }
    }
    void dt;
  }
  private tmpFog = new THREE.Color();
  private updateBraziers() {
    const A = this.A, rise = A.U.uRise.value as number, tm = this.g.time, m = this.tmpM, q = this.tmpQ, s = this.tmpS; let n = 0;
    q.identity();
    A.braziers.forEach((b, i) => {
      const k = smooth(0, 1, clamp(rise * 1.8 - hh2(Math.floor(b.x * 0.5), Math.floor(b.z * 0.5)) * 0.8, 0, 1)); if (k < 0.05) return;
      const drop = (1 - k) * 34;
      for (let j = 0; j < 6; j++) {
        const ph = (tm * (1.1 + hash(i + j) * 0.5) + j / 6 + hash(i * 3 + j)) % 1, sz = (0.95 - j * 0.07) * (1 - ph * 0.85) * (0.8 + 0.4 * hash(i + j * 9));
        m.compose(this.tmpP.set(b.x + Math.sin(tm * 6 + i + j * 2) * 0.35 * ph, 2.7 + ph * 3.6 - drop, b.z + Math.cos(tm * 5 + i * 2 + j) * 0.35 * ph), q, s.set(sz, sz, sz));
        A.flames.setMatrixAt(n++, m);
      }
    });
    A.flames.count = n; A.flames.instanceMatrix.needsUpdate = true;
  }

  private updateCuts(t: number) {
    for (const c of this.A.cuts) {
      const stag = hash(c.base.x * 3.1 + c.base.z) * 0.4, k = smooth(0.2 + stag, 1.35 + stag * 0.5, t) * (1 - smooth(5.6, 6.3, t)), drop = (1 - k) * 36, tau = t - c.tc;
      c.lower.position.set(c.base.x, c.h1 / 2 - drop, c.base.z);
      if (tau < 0) { c.upper.position.set(c.base.x, c.h1 - drop, c.base.z); c.upper.rotation.set(0, 0, 0); c.flash.visible = false; continue; }
      if (!c.burst) { c.burst = true; this.onCut?.({ base: c.base, h: c.h1, kind: c.kind }); }
      const y = Math.max(-drop, c.h1 - drop - 0.5 * 18 * tau * tau);
      c.upper.position.set(c.base.x + c.dir.x * tau * 9, y, c.base.z + c.dir.z * tau * 9);
      const tilt = Math.min(1, tau * 1.1) * 0.7; c.upper.rotation.set(c.dir.z * tilt, 0, -c.dir.x * tilt);
      const f = c.flash; f.visible = tau < 0.35; f.position.set(c.base.x, c.h1 - drop, c.base.z); f.scale.set(c.kind === 'tower' ? 18 : 9, 0.5 + tau * 2, 1); f.lookAt(this.g.camera.position);
      (f.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - tau / 0.35);
    }
  }

  private updateFloaters(t: number) {
    const A = this.A, slam = this.slamT, out = smooth(5.45, 6.3, t), m = this.tmpM, q = this.tmpQ, s = this.tmpS, P = this.tmpP;
    for (const f of A.floaters) {
      let n = 0;
      for (let i = 0; i < f.cap; i++) {
        if (t < f.ts[i]) continue;
        const k = smooth(f.ts[i], f.ts[i] + 0.9, t), tw = t * 0.7 + i;
        let sc = f.s[i] * Math.min(1, k * 2.5);
        P.set(f.p[i].x + Math.sin(tw * 0.8) * 0.4 * k, f.h[i] * k * (2 - k) + Math.sin(tw) * 0.5 * k, f.p[i].z + Math.cos(tw * 0.6) * 0.4 * k);
        if (t >= slam) {
          if (!f.ready[i]) { f.ready[i] = true; f.ps[i].copy(P); }
          const tau = t - slam, sp = 10 + hash(i + 17) * 22, v = f.vb[i];
          P.set(f.ps[i].x + v.x * sp * tau, f.ps[i].y + (8 + hash(i) * 20) * tau - 0.5 * 28 * tau * tau, f.ps[i].z + v.z * sp * tau);
          if (P.y < -40) continue;
        }
        sc *= 1 - out;
        if (sc < 0.02) continue;
        const spin = f.spin[i], ts = t >= slam ? 1.0 + (t - slam) * 2 : 1.0;
        q.setFromEuler(this.tmpE.set(f.rot[i].x + spin.x * t * ts, f.rot[i].y + spin.y * t * ts, f.rot[i].z + spin.z * t * ts));
        m.compose(P, q, s.set(sc * f.elong.x, sc * f.elong.y, sc * f.elong.z)); f.mesh.setMatrixAt(n, m);
        if (f.mesh.instanceColor) { /* colours were baked per instance index */ }
        n++;
      }
      f.mesh.count = n; f.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateBolts(t: number) {
    const B = this.A.bolts!, pos = B.pos, cam = this.g.camera; let slot = 0;
    const side = V(), dirv = V(), p = V(), p0 = V(), toCam = V(), out = smooth(5.2, 5.6, t);
    for (const b of this.bolts) {
      const age = t - b.t0;
      if (age < 0 || age > b.dur || out > 0.99 || slot >= B.N) continue;
      if (!b.fired) { b.fired = true; this.onBoltStrike?.(b.x, b.z, b.big); }
      const flick = Math.floor(t * 28 + b.seed), life = 1 - age / b.dur, topY = 95;
      p0.set(b.x + (hash(b.seed) - 0.5) * 16, topY, b.z + (hash(b.seed + 1) - 0.5) * 16);
      dirv.set(b.x - p0.x, -topY, b.z - p0.z);
      for (let i = 0; i < B.SEG; i++) {
        const u = i / (B.SEG - 1), jitter = (i === 0 || i === B.SEG - 1 ? 0 : 1) * (b.big ? 5.5 : 3.5) * life;
        p.copy(p0).addScaledVector(dirv, u);
        p.x += (hash(flick * 13.1 + i * 3.7 + b.seed) - 0.5) * jitter * 2; p.z += (hash(flick * 7.3 + i * 5.1 + b.seed) - 0.5) * jitter * 2;
        toCam.copy(cam.position).sub(p); side.copy(dirv).cross(toCam).normalize();
        const gw = (B.glow.userData.w as number) * (b.big ? 1.3 : 0.8) * (0.4 + life * 0.6) * (i === 0 ? 0.3 : 1);
        const o = (slot * B.SEG + i) * 6;
        pos[o] = p.x - side.x * gw; pos[o + 1] = p.y - side.y * gw; pos[o + 2] = p.z - side.z * gw; pos[o + 3] = p.x + side.x * gw; pos[o + 4] = p.y + side.y * gw; pos[o + 5] = p.z + side.z * gw;
      }
      slot++;
    }
    (B.glow.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    B.glow.geometry.setDrawRange(0, slot * B.SEG * 6); B.glow.visible = slot > 0;
  }

  private updateSlashes(t: number) {
    const A = this.A;
    for (let i = 0; i < A.slashes.length; i++) {
      const si = this.slashInfo[i], S = A.slashes[i];
      if (!si) { S.mesh.visible = false; continue; }
      const age = t - si.t0, u = age / si.life;
      if (age < 0 || u > 1.25) { S.mesh.visible = false; continue; }
      S.mesh.visible = true;
      const e = Math.min(1, u);
      S.mesh.position.copy(si.from).lerp(si.to, e * e * 0.35 + e * 0.65);
      const yaw = Math.atan2(si.to.x - si.from.x, si.to.z - si.from.z);
      S.mesh.rotation.set(si.roll, yaw - Math.PI / 2, 0, 'YXZ');
      const grow = 3.5 + e * 9 + (u > 1 ? (u - 1) * 14 : 0);
      S.mesh.scale.set(grow, grow, grow);
      S.u.uA.value = (1 - smooth(0.9, 1.25, u)) * smooth(0, 0.08, u);
    }
  }

  /** Spirit titan: pose copied from Lubo's live rig; the titan's crown carries two long physical pheasant ribbons */
  spirit(lb: Rigged, at: THREE.Vector3, yaw: number, scale: number, alpha: number, dt: number) {
    const A = this.A, sp = A.spirit!, root = A.spiritRoot, cam = this.g.camera;
    root.visible = alpha > 0.01 && scale > 0.02;
    if (!root.visible) { for (let i = 0; i < 2; i++) A.ribbons[i].update(at, V(0, 1, 0), 0, V(), cam, 0); return; }
    root.position.copy(at); root.rotation.y = yaw; root.scale.setScalar(scale);
    const src = lb.m.rig, dst = sp.rig;
    for (const k of Object.keys(dst.j)) { const a = dst.j[k as keyof typeof dst.j], b = src.j[k]; if (a && b) { a.quaternion.copy(b.quaternion); if (k === 'hips') a.position.copy(b.position); } }
    dst.body.position.copy(src.body.position); dst.body.quaternion.copy(src.body.quaternion);
    for (const m of A.spiritMats) m.opacity = (m.blending === THREE.AdditiveBlending ? 0.95 : 0.6) * alpha;
    root.updateMatrixWorld(true);
    const head = dst.j.head, w = this.tmpP, outward = V(-Math.sin(yaw), 0.35, -Math.cos(yaw));
    for (let i = 0; i < 2; i++) {
      const R = A.ribbons[i]; w.set((i === 0 ? -1 : 1) * 0.12, 0.62, -0.02); head.localToWorld(w);
      R.update(w, outward, dt, V(-Math.sin(yaw) * 5 + Math.sin(this.g.time * 0.8) * 2, 1.4, -Math.cos(yaw) * 5), cam, alpha);
    }
  }
  /** Lubo's own twin plumes get real chain physics too */
  lubo(lb: Rigged, alpha: number, dt: number) {
    const A = this.A, head = lb.m.rig.j.head, w = this.tmpP, cam = this.g.camera;
    head.updateWorldMatrix(true, false);
    const yaw = lb.yaw, outward = V(-Math.sin(yaw), 0.3, -Math.cos(yaw));
    for (let i = 0; i < 2; i++) {
      const R = A.ribbons[2 + i]; w.set((i === 0 ? -1 : 1) * 0.12, 0.82, -0.02); head.localToWorld(w);
      R.update(w, outward, dt, V(-Math.sin(yaw) * 6, 1.2, -Math.cos(yaw) * 6), cam, alpha);
    }
  }
  gate(at: THREE.Vector3, yaw: number, scale: number, a: number) {
    const G = this.A.gate; G.visible = a > 0.01; if (!G.visible) return;
    G.position.copy(at); G.rotation.set(0, yaw, 0); G.scale.setScalar(Math.max(0.01, scale)); this.A.gateU.uA.value = a;
  }

  end() {
    if (!this.active) return;
    this.active = false;
    const g = this.g, A = this.A, S = this.saved;
    A.group.visible = false; A.chasmGroup.visible = false; A.planted.visible = false; A.spiritRoot.visible = false; A.gate.visible = false;
    A.cage.forEach(c => { c.visible = false; }); A.slashes.forEach(c => { c.mesh.visible = false; }); A.ribbons.forEach(r => { r.mesh.visible = false; r.started = false; });
    A.floaters.forEach(f => { f.mesh.count = 0; });
    A.U.uWave.value = 0; A.U.uSplit.value = 0; A.U.uHalf.value = 0; A.skyU.uP.value = 0;
    if (S) {
      const fog = g.scene.fog as THREE.Fog | null;
      if (fog) { fog.color.setHex(S.fog[0]); fog.near = S.fog[1]; fog.far = S.fog[2]; }
      if (g.scene.background instanceof THREE.Color) g.scene.background.setHex(S.bg);
      g.world.mood.dim = S.dim; g.world.mood.amt = S.amt; g.world.mood.tint.copy(S.tint);
      const arena = g.combatArena; if (arena) arena.group.visible = S.arena;
    }
    this.saved = null;
  }
}
