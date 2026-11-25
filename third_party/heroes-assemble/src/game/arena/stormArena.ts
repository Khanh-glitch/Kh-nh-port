import * as THREE from 'three';
import type { Game } from '../game';
import type { Player } from '../player';
import type { Collider } from '../world';
import { ArenaSight } from '../arenaSight';

/**
 * THIÊN MÔN CỐC — a large-scale 3v3 battlefield.
 *
 * Scale study (vs. the 16 m duel ring): run speed 10 m/s, chase dash 34 m/s, long-range
 * kits travel 14–22 m, the wide duel camera tops out ~28 m. A 34 m radius (68 m across,
 * ~4.5× the duel area) keeps the average engagement gap at 8–20 m, a full retreat costs
 * ~3 s of running (≈1 s with a chase dash), and Ultimate Arts with 20–30 m reach have room.
 *
 * Combat floor stays at y = 0 (no fighter can be trapped on geometry); elevation lives in
 * the amphitheatre terraces, cliffs, statues and floating rocks surrounding the ring.
 */
export const STORM_R = 34;

const MAX_MARKS = 32, MAX_DENTS = 12;
// river centre-line shared by the GLSL ground and gameplay (splash / dust colour)
export const riverZ = (x: number) => -15 + Math.sin(x * 0.085) * 5.5 + Math.sin(x * 0.21 + 1.3) * 1.4;
export type Zone = 'plaza' | 'water' | 'meadow' | 'clay' | 'rubble' | 'path' | 'terrace';
export function zoneAt(x: number, z: number): Zone {
  const r = Math.hypot(x, z);
  if (r > STORM_R - 1.5) return 'terrace';
  if (Math.abs(z - riverZ(x)) < 3.0) return 'water';
  if (r < 11.5) return 'plaza';
  if (x < -4 && z > -6) return 'meadow';
  if (x > 4 && z < -2) return 'clay';
  if (x > 0 && z > 0) return 'rubble';
  return 'path';
}
export const ZONE_DUST: Record<Zone, number> = { plaza: 0xcfc2a8, water: 0xdff6ff, meadow: 0x9ccf6a, clay: 0xd9a86a, rubble: 0xb8b0a0, path: 0xc9a77c, terrace: 0xc8bca4 };

const NOISE_GLSL = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }
vec3 voro(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8.0, d2=8.0; vec2 id=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(h21(i+g), h21(i+g+7.7));
    vec2 r=g+o-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=i+g; } else if(d<d2) d2=d; }
  return vec3(sqrt(d1), sqrt(d2), h21(id)); }
float bayer4(vec2 p){ vec2 q=mod(floor(p),4.0); int i=int(q.x+q.y*4.0);
  float m[16]; m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for(int k=0;k<16;k++){ if(k==i) return m[k]/16.0; } return 0.0; }
`;

const GROUND_FN = /* glsl */`
uniform vec4 uMarks[${MAX_MARKS}];
uniform vec3 uMarkCol[${MAX_MARKS}];
uniform float uGTime, uStorm;
float riverZ(float x){ return -15.0 + sin(x*0.085)*5.5 + sin(x*0.21+1.3)*1.4; }
// returns albedo; out rough/emis
vec3 groundAlbedo(vec2 wp, out float rough, out vec3 emis){
  vec2 p = floor(wp*12.0)/12.0;               // 12 texels / metre: crisp pixel-art grain
  float r = length(p);
  float n = fbm(p*0.35), n2 = vnoise(p*3.1), grain = h21(floor(p*12.0));
  float dith = bayer4(wp*12.0);
  emis = vec3(0.0); rough = 0.92;
  // ---------- base layers ----------
  // packed earth path
  vec3 col = mix(vec3(0.50,0.38,0.26), vec3(0.62,0.49,0.33), n) * (0.9+0.12*grain);
  // meadow
  float meadow = smoothstep(0.0, 6.0, -p.x-4.0+n*6.0) * smoothstep(-8.0, -2.0, p.y+n*5.0);
  vec3 grass = mix(vec3(0.20,0.36,0.14), vec3(0.36,0.52,0.20), n2) * (0.85+0.25*grain);
  grass = mix(grass, vec3(0.55,0.60,0.25), step(0.93, h21(floor(p*4.0))) * 0.6);
  col = mix(col, grass, step(dith, meadow));
  // cracked clay (SE)
  float clay = smoothstep(0.0, 6.0, p.x-4.0+n*5.0) * smoothstep(2.0, -4.0, p.y+n*4.0);
  vec3 cv = voro(p*0.55);
  float crack = 1.0 - smoothstep(0.02, 0.07, cv.y-cv.x);
  vec3 clayC = mix(vec3(0.72,0.52,0.32), vec3(0.82,0.62,0.40), cv.z) * (0.9+0.1*grain);
  clayC = mix(clayC, vec3(0.30,0.20,0.14), crack);
  col = mix(col, clayC, step(dith, clay));
  // mossy rubble (NE)
  float rub = smoothstep(0.0, 6.0, p.x+n*5.0) * smoothstep(0.0, 6.0, p.y+n*5.0) * (1.0-clay);
  vec3 rv = voro(p*1.3);
  vec3 rubC = mix(vec3(0.46,0.44,0.40), vec3(0.58,0.56,0.50), rv.z);
  rubC = mix(rubC, vec3(0.28,0.40,0.18), smoothstep(0.55,0.75,fbm(p*0.9+3.0)));
  rubC *= 1.0 - 0.45*(1.0-smoothstep(0.03,0.09,rv.y-rv.x));
  col = mix(col, rubC, step(dith, rub*0.9));
  // radiating worn paths (4 spokes)
  float ang = atan(p.y, p.x);
  float spoke = abs(sin(ang*2.0 + 0.4));
  float pathM = (1.0 - smoothstep(0.06, 0.16, spoke * (r*0.05+0.4))) * step(11.0, r);
  col = mix(col, mix(vec3(0.55,0.43,0.30), vec3(0.66,0.53,0.38), n2), step(dith, pathM*0.85));
  // ---------- plaza: carved flagstones + sun-wheel inlay ----------
  float plaza = 1.0 - smoothstep(11.0, 11.6, r);
  if (plaza > 0.0) {
    float ring = floor(r / 1.6);
    float seg = max(6.0, floor(ring * 6.3));
    float a01 = fract(ang / 6.28318 + h21(vec2(ring, 3.0)));
    float cell = floor(a01 * seg);
    float id = h21(vec2(ring, cell));
    float edgeR = abs(fract(r/1.6) - 0.5) * 2.0;
    float edgeA = abs(fract(a01*seg) - 0.5) * 2.0;
    float grout = max(step(0.90, edgeR), step(1.0 - 0.11/max(0.4, r*6.28/seg), edgeA));
    vec3 stone = mix(vec3(0.62,0.58,0.52), vec3(0.76,0.72,0.64), id) * (0.88 + 0.14*grain) * (0.92+0.1*n2);
    stone = mix(stone, vec3(0.42,0.46,0.30), smoothstep(0.62,0.8, fbm(p*0.7+id*5.0))*0.5);   // moss in seams
    stone = mix(stone, vec3(0.20,0.18,0.16), grout);
    // sun-wheel inlay: bronze rings + radial rune spokes
    float inl = (1.0 - smoothstep(0.08, 0.16, abs(r-4.0))) + (1.0 - smoothstep(0.08, 0.16, abs(r-8.0)))
              + (1.0 - smoothstep(0.1, 0.2, abs(r-10.6)));
    float runes = step(4.3, r) * step(r, 7.7) * step(0.82, fract(ang*12.0/6.28318)) * step(0.5, h21(floor(vec2(ang*24.0, r*3.0))));
    float core = 1.0 - smoothstep(1.3, 1.45, r);
    float star = step(abs(sin(ang*4.0)) * r, 0.35) * step(r, 3.8);
    vec3 bronze = vec3(0.78,0.56,0.26) * (0.85+0.3*grain);
    stone = mix(stone, bronze, clamp(inl + star + runes*0.8, 0.0, 1.0));
    stone = mix(stone, vec3(0.86,0.80,0.66), core);
    emis += vec3(1.0,0.62,0.22) * (runes*0.35 + star*0.18) * (0.6+0.4*sin(uGTime*1.7+r)) * (1.0-0.94*uStorm);
    col = mix(col, stone, plaza);
    rough = mix(rough, 0.62 + 0.25*id, plaza);
  }
  // ---------- terrace rim ----------
  float rim = smoothstep(${(STORM_R - 1.6).toFixed(1)}, ${(STORM_R - 0.6).toFixed(1)}, r);
  vec3 rimC = mix(vec3(0.52,0.48,0.42), vec3(0.64,0.60,0.52), h21(floor(vec2(ang*30.0, 1.0)))) * (0.9+0.1*grain);
  rimC = mix(rimC, vec3(0.2,0.18,0.16), step(0.93, fract(ang*30.0/6.28318)));
  col = mix(col, rimC, rim);
  // ---------- riverbed (water is a separate surface) ----------
  float rd = abs(p.y - riverZ(p.x));
  float bed = 1.0 - smoothstep(2.6, 3.4, rd + n*0.6);
  vec3 pv = voro(p*2.2);
  vec3 pebble = mix(vec3(0.34,0.34,0.30), vec3(0.62,0.58,0.50), pv.z) * (1.0 - 0.5*(1.0-smoothstep(0.03,0.1,pv.y-pv.x)));
  vec3 bank = vec3(0.40,0.33,0.24);
  col = mix(col, mix(bank, pebble, smoothstep(2.9, 2.2, rd)), step(dith, bed));
  rough = mix(rough, 0.35, bed);
  // ---------- battle marks: scorch, cracks, embers ----------
  for (int i=0;i<${MAX_MARKS};i++){
    vec4 m = uMarks[i]; if (m.w <= 0.003) continue;
    vec2 d = wp - m.xy; float dl = length(d); if (dl > m.z*1.6) continue;
    float k = 1.0 - smoothstep(m.z*0.35, m.z, dl + (vnoise(wp*2.0)-0.5)*m.z*0.35);
    float aa = atan(d.y, d.x);
    float cr = step(0.86, abs(sin(aa*7.0 + vnoise(vec2(aa*3.0, dl*0.8))*3.0))) * (1.0 - smoothstep(m.z*0.5, m.z*1.5, dl)) * step(m.z*0.15, dl);
    float a = clamp(m.w, 0.0, 1.0);
    col = mix(col, col*0.28 + uMarkCol[i]*0.05, k*a*0.85);
    col = mix(col, vec3(0.05,0.04,0.04), cr*a);
    emis += uMarkCol[i] * (cr*0.9 + k*0.25*step(dith, 0.35)) * a * a * max(0.0, m.w - 0.35) * 2.0;
  }
  return col;
}
`;

function pixelTex(w: number, h: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!; draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** carved temple stone: blocks, chisel marks, cracks, moss drips */
function stoneTexture(base: [number, number, number], moss = 0.35, seed = 7) {
  return pixelTex(128, 128, (x, w, h) => {
    const R = rnd(seed);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = 0.82 + R() * 0.16;
      x.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`; x.fillRect(i, j, 1, 1);
    }
    // block courses
    x.fillStyle = 'rgba(25,20,18,0.85)';
    for (let row = 0; row < 4; row++) {
      x.fillRect(0, row * 32, w, 2);
      const off = row % 2 ? 0 : 24;
      for (let k = 0; k < 3; k++) x.fillRect((off + k * 48) % w, row * 32, 2, 32);
    }
    // highlight top edges
    x.fillStyle = 'rgba(255,245,225,0.22)';
    for (let row = 0; row < 4; row++) x.fillRect(0, row * 32 + 2, w, 1);
    // cracks
    x.strokeStyle = 'rgba(20,16,14,0.8)'; x.lineWidth = 1;
    for (let c = 0; c < 6; c++) { let px = R() * w, py = R() * h; x.beginPath(); x.moveTo(px | 0, py | 0); for (let s = 0; s < 6; s++) { px += (R() - 0.5) * 14; py += R() * 9; x.lineTo(px | 0, py | 0); } x.stroke(); }
    // moss drips
    for (let m = 0; m < 70 * moss; m++) {
      const mx = R() * w | 0, my = (R() * 4 | 0) * 32 + 2, len = 2 + R() * 9 | 0;
      x.fillStyle = `rgba(${70 + R() * 30 | 0},${110 + R() * 40 | 0},${40 + R() * 20 | 0},0.85)`; x.fillRect(mx, my, 2, len);
    }
  });
}

type Breakable = { group: THREE.Group; col: Collider; r0: number; hp: number; pos: THREE.Vector3; color: number; broken: boolean };
type Chunk = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; life: number; col: THREE.Color };

export class StormArena {
  readonly group = new THREE.Group();
  readonly colliders: Collider[] = [];
  readonly sight = new ArenaSight();
  /** Scoped overcast, including the emissive rays and pollen that ignore arena lights. */
  readonly stormSky = { value: 0 };
  weatherDim = 0;
  private fogWeather = false;
  readonly weatherTint = new THREE.Color(0xffffff);
  private readonly stormFog = new THREE.Color(0x152644);
  dentHeat: number | null = null;
  private groundMat!: THREE.MeshStandardMaterial;
  private marks: THREE.Vector4[] = Array.from({ length: MAX_MARKS }, () => new THREE.Vector4(0, 0, 1, 0));
  private markCol: THREE.Color[] = Array.from({ length: MAX_MARKS }, () => new THREE.Color(0xff5a20));
  private markRate: number[] = new Array(MAX_MARKS).fill(0.05);
  private markIdx = 0;
  private dents: THREE.Vector4[] = Array.from({ length: MAX_DENTS }, () => new THREE.Vector4(0, 0, 1, 0));
  private dentLife: { t: number; life: number; amp: number; mode: number }[] = Array.from({ length: MAX_DENTS }, () => ({ t: 1, life: 1, amp: 0, mode: 0 }));
  private dentIdx = 0;
  private timeU = { value: 0 };
  private push = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0));
  private blastU = new THREE.Vector4(0, 0, 0, 0);
  private breakables: Breakable[] = [];
  private chunks: Chunk[] = [];
  private chunkMesh!: THREE.InstancedMesh;
  private motes!: THREE.Points;
  private water!: THREE.Mesh;
  private floaters: { o: THREE.Object3D; y: number; ph: number }[] = [];
  private flames: { o: THREE.Mesh; ph: number }[] = [];
  private saved: { fog: THREE.Fog | THREE.FogExp2 | null; bg: THREE.Color | THREE.Texture | null; hemi: THREE.Color; hemiG: THREE.Color; hemiI: number; sun: THREE.Color; sunI: number; visible: boolean[];
    limit: number; colliders: Collider[]; onBlast: Game['world']['onBlast']; onDeform: Game['world']['onDeform']; onTint: Game['world']['onTint']; } | null = null;
  private dustT = new Map<Player, number>();
  private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _s = new THREE.Vector3(); private _c = new THREE.Color();

  constructor(private g: Game) {
    this.group.name = 'storm-arena';
    this.group.visible = false;
    g.scene.add(this.group);
    if (g.headless) { this.buildArenaProps(); return; }
    this.buildSky();
    this.buildGround();
    this.buildWater();
    this.buildTerraces();
    this.buildCliffs();
    this.buildLandmarks();
    this.buildArenaProps();
    this.buildGrass();
    this.buildAtmosphere();
    this.buildDebris();
  }

  // =============================================================== construction
  private stdMat(color: number, rough = 0.9, opts: THREE.MeshStandardMaterialParameters = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, flatShading: true, ...opts });
  }

  private buildSky() {
    const geo = new THREE.SphereGeometry(420, 48, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uT: this.timeU, uStorm: this.stormSky, uSun: { value: new THREE.Vector3(-0.55, 0.32, -0.77).normalize() } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: NOISE_GLSL + `varying vec3 vD; uniform float uT,uStorm; uniform vec3 uSun;
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 zen = vec3(0.22,0.38,0.66), mid = vec3(0.56,0.70,0.88), hor = vec3(1.0,0.80,0.58);
          vec3 c = mix(hor, mid, smoothstep(0.0, 0.25, y)); c = mix(c, zen, smoothstep(0.25, 0.85, y));
          c = mix(c, vec3(0.76,0.62,0.52), smoothstep(0.0,-0.2,y));
          float s = max(0.0, dot(d, uSun));
          c += vec3(1.0,0.78,0.45) * (pow(s, 6.0)*0.35 + pow(s, 64.0)*0.8);
          c = mix(c, vec3(1.0,0.97,0.86)*2.2, step(0.9975, s));
          // pixel clouds: quantised direction + fbm, banded shading
          vec2 uv = d.xz / max(0.12, d.y + 0.18);
          vec2 q = floor(uv * 26.0) / 26.0;
          float cl = fbm(q*1.3 + vec2(uT*0.006, uT*0.002));
          float m = smoothstep(0.52, 0.6, cl) * smoothstep(0.02, 0.22, y);
          float shade = floor(clamp((cl-0.5)*4.0, 0.0, 1.0) * 3.0) / 3.0;
          vec3 cc = mix(vec3(1.0,0.86,0.74), vec3(1.0,0.98,0.95), shade);
          c = mix(c, cc, m * 0.92);
          if (uStorm > .002) {
            // Distance haze stays above the horizon. The foreground shelves are real local volumes.
            float moving=fbm(uv * .70 + vec2(-uT * .022, uT * .007));
            vec3 dusk=mix(vec3(.195,.232,.33),vec3(.039,.053,.103),smoothstep(-.08,.48,y));
            dusk*=.68+moving*.57;
            c=mix(c,dusk,uStorm);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(geo, mat); sky.renderOrder = -10; sky.frustumCulled = false;
    this.group.add(sky);
    // far mountain silhouettes (3 layered rings, fogged)
    for (let layer = 0; layer < 3; layer++) {
      const R = 190 + layer * 60, H = 55 + layer * 30, seg = 160;
      const pos: number[] = [], idx: number[] = [];
      const rr = rnd(91 + layer);
      let hh = 0.5;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        hh = THREE.MathUtils.clamp(hh + (rr() - 0.5) * 0.35, 0.2, 1);
        const top = H * (0.45 + hh * 0.55) * (0.8 + 0.2 * Math.sin(a * 3 + layer));
        pos.push(Math.cos(a) * R, -6, Math.sin(a) * R, Math.cos(a) * R, top, Math.sin(a) * R);
        if (i < seg) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx);
      const col = [0x8a8fa8, 0x9aa2bc, 0xaab4cc][layer];
      const m = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: true }));
      this.group.add(m);
    }
  }

  private buildGround() {
    const geo = new THREE.PlaneGeometry(96, 96, 240, 240); geo.rotateX(-Math.PI / 2);
    const mat = this.groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
    mat.customProgramCacheKey = () => 'storm-ground-v1';
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uMarks = { value: this.marks }; sh.uniforms.uMarkCol = { value: this.markCol };
      sh.uniforms.uDents = { value: this.dents }; sh.uniforms.uGTime = this.timeU; sh.uniforms.uStorm = this.stormSky;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nuniform vec4 uDents[${MAX_DENTS}];\nvarying vec3 vWP;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 wp0 = (modelMatrix * vec4(transformed,1.0)).xyz;
          for(int i=0;i<${MAX_DENTS};i++){ vec4 d=uDents[i]; if(abs(d.w)<0.001) continue; float dl=length(wp0.xz-d.xy);
            if(d.z>0.0){ float s=max(0.0,1.0-dl/d.z); transformed.y -= d.w*s*s*(3.0-2.0*s); }
            else { float front=-d.z; float w=0.9+front*0.08; transformed.y += d.w*exp(-pow((dl-front)/w,2.0)); } }
          float rr = length(wp0.xz); transformed.y += smoothstep(${(STORM_R + 1).toFixed(1)}, 48.0, rr) * (rr-${(STORM_R + 1).toFixed(1)}) * 0.55;
          vWP = (modelMatrix * vec4(transformed,1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${NOISE_GLSL}\n${GROUND_FN}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nfloat gRough; vec3 gEmis; diffuseColor.rgb *= groundAlbedo(vWP.xz, gRough, gEmis);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = gRough;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEmis;`);
    };
    const ground = new THREE.Mesh(geo, mat); ground.receiveShadow = true; ground.name = 'storm-ground';
    this.group.add(ground);
  }

  private buildWater() {
    // river ribbon following riverZ(), extending past the terraces into the cliffs
    const seg = 200, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const x = -60 + (i / seg) * 120, z = riverZ(x);
      const dz = (riverZ(x + 0.5) - riverZ(x - 0.5)), nl = Math.hypot(1, dz);
      const nx = -dz / nl, nz = 1 / nl, w = 2.95;
      const r = Math.hypot(x, z), y = 0.04 + (r > STORM_R + 1 ? (r - STORM_R - 1) * 0.55 : 0) - 0.12;
      pos.push(x + nx * w, y, z + nz * w, x - nx * w, y, z - nz * w);
      uv.push(i / seg * 30, 0, i / seg * 30, 1);
      if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsLib.fog, uT: this.timeU, uStorm: this.stormSky, uPush: { value: this.push } },
      vertexShader: `varying vec2 vUv; varying vec3 vW; #include <fog_pars_vertex>
        void main(){ vUv=uv; vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex> }`.replace(/#include <fog_pars_vertex>/, '\n#include <fog_pars_vertex>\n').replace(/#include <fog_vertex>/, '\n#include <fog_vertex>\n'),
      fragmentShader: NOISE_GLSL + `varying vec2 vUv; varying vec3 vW; uniform float uT,uStorm; uniform vec4 uPush[6];
        #include <fog_pars_fragment>
        void main(){
          vec2 p = floor(vW.xz*10.0)/10.0;
          float edge = min(vUv.y, 1.0-vUv.y);
          float flow = fbm(vec2(p.x*0.6 - uT*0.9, p.y*1.4)) ;
          float rip = 0.0;
          for(int i=0;i<6;i++){ vec4 q=uPush[i]; if(q.w<=0.0) continue; float d=length(vW.xz-q.xy); rip += q.w*0.5*(0.5+0.5*sin(d*7.0-uT*14.0))*exp(-d*0.8); }
          float band = floor((flow + rip*0.4)*5.0)/5.0;
          vec3 deep = vec3(0.10,0.34,0.44), shallow = vec3(0.32,0.62,0.66);
          vec3 c = mix(deep, shallow, band);
          float foam = step(0.78, flow + rip*0.6) + step(edge, 0.06 + 0.04*vnoise(p*3.0 + uT));
          float spark = step(0.985, h21(floor(p*4.0) + floor(uT*3.0)));
          c = mix(c, vec3(0.92,0.98,1.0), clamp(foam,0.0,1.0)*0.85);
          c += vec3(1.0,0.9,0.7)*spark*0.6;
          float a = mix(0.55, 0.85, band) * smoothstep(0.0, 0.05, edge);
          c *= mix(vec3(1.0), vec3(0.048,0.072,0.137), uStorm);
          gl_FragColor = vec4(c, max(a, clamp(foam,0.0,1.0)*0.9));
          #include <fog_fragment>
        }`.replace(/#include <fog_pars_fragment>/, '\n#include <fog_pars_fragment>\n').replace(/#include <fog_fragment>/, '\n#include <fog_fragment>\n'),
    });
    this.water = new THREE.Mesh(geo, mat); this.water.renderOrder = 2;
    this.group.add(this.water);
    // stepping stones across the ford (flush with the floor, purely visual)
    const stoneM = this.stdMat(0x8b8578, 0.7);
    for (const x0 of [-20, 3, 19]) for (let k = -2; k <= 2; k++) {
      const z = riverZ(x0) + k * 1.25, s = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.1, 7), stoneM);
      s.position.set(x0 + Math.sin(k * 2.1) * 0.4, 0.0, z); s.rotation.y = k; s.receiveShadow = true; this.group.add(s);
    }
  }

  private buildTerraces() {
    // amphitheatre steps rising outside the combat ring
    const stone = stoneTexture([150, 140, 124], 0.5, 11); stone.repeat.set(40, 1);
    const mat = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.88 });
    for (let i = 0; i < 6; i++) {
      const r0 = STORM_R + 0.6 + i * 1.6, h = 0.55 + i * 0.75;
      const geo = new THREE.CylinderGeometry(r0 + 1.6, r0 + 1.6, h, 120, 1, true);
      const step = new THREE.Mesh(geo, mat); step.position.y = h / 2 - 0.05; step.receiveShadow = true;
      const top = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 1.6, 120, 1), mat); top.rotation.x = -Math.PI / 2; top.position.y = h - 0.05; top.receiveShadow = true;
      // the river cuts through the terraces: skip arcs near its exits
      this.group.add(step, top);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, h, 120, 1, true), mat); inner.position.y = h / 2 - 0.05; inner.receiveShadow = true; inner.castShadow = false;
      this.group.add(inner);
    }
    // ring of stone posts marking the combat limit
    const postM = new THREE.MeshStandardMaterial({ map: stoneTexture([170, 160, 140], 0.3, 5), roughness: 0.8 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, x = Math.cos(a) * (STORM_R + 0.25), z = Math.sin(a) * (STORM_R + 0.25);
      if (Math.abs(z - riverZ(x)) < 3.4) continue;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), postM); post.position.set(x, 0.55, z); post.rotation.y = -a; post.castShadow = true; post.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.18, 0.7), postM); cap.position.set(x, 1.15, z); cap.rotation.y = -a; cap.castShadow = true;
      this.group.add(post, cap);
    }
  }

  private buildCliffs() {
    // canyon wall: displaced open cylinder, strata vertex colours, flat shaded facets
    const seg = 160, rows = 26, R = 62, H = 64;
    const geo = new THREE.CylinderGeometry(R, R + 10, H, seg, rows, true);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const strata = [0xb08a66, 0xc49a6c, 0x9c7656, 0xd4ae80, 0x8f6c50, 0xbf9670];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const n = Math.sin(a * 7) * 3 + Math.sin(a * 17 + y * 0.2) * 1.6 + Math.sin(a * 41 + y * 0.5) * 0.7 + Math.sin(y * 0.4 + a * 3) * 1.4;
      const terr = Math.round((y + H / 2) / 7) * 7 - (y + H / 2); // stepped ledges
      const k = 1 + (n + terr * 0.25) / R;
      // gap for the river canyon on both sides
      const gx = Math.cos(a) * R, gz = Math.sin(a) * R, gap = Math.abs(gz - riverZ(gx)) < 9 ? 1.18 : 1;
      p.setXYZ(i, x * k * gap, y, z * k * gap);
      const band = strata[Math.abs(Math.floor((y + H / 2 + Math.sin(a * 5) * 2) / 3.2)) % strata.length];
      this._c.setHex(band).multiplyScalar(0.85 + Math.random() * 0.15);
      if (y > H / 2 - 4) this._c.lerp(new THREE.Color(0x5f8a3a), 0.65);
      colors.push(this._c.r, this._c.g, this._c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const cliff = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide }));
    cliff.position.y = H / 2 - 4; cliff.receiveShadow = true;
    this.group.add(cliff);
    // rock spires and boulders on the rim between terraces and cliffs
    const rockM = new THREE.MeshStandardMaterial({ color: 0xa88664, flatShading: true, roughness: 0.95 });
    const rr = rnd(42);
    for (let i = 0; i < 26; i++) {
      const a = rr() * Math.PI * 2, d = 46 + rr() * 10, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - riverZ(x)) < 8) continue;
      const h = 6 + rr() * 22, geo2 = new THREE.CylinderGeometry(0.6 + rr() * 1.4, 2.2 + rr() * 2.5, h, 6, 4);
      const q = geo2.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < q.count; j++) q.setXYZ(j, q.getX(j) * (0.8 + rr() * 0.4), q.getY(j), q.getZ(j) * (0.8 + rr() * 0.4));
      geo2.computeVertexNormals();
      const s = new THREE.Mesh(geo2, rockM); s.position.set(x, h / 2 + 2, z); s.rotation.set((rr() - 0.5) * 0.15, rr() * 6, (rr() - 0.5) * 0.15); s.castShadow = true; s.receiveShadow = true;
      this.group.add(s);
    }
    // waterfalls feeding the river (east and west canyon mouths)
    for (const side of [-1, 1]) {
      const x = side * 58, z = riverZ(x);
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(9, 40, 1, 1), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: this.timeU, uStorm: this.stormSky },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: NOISE_GLSL + `varying vec2 vUv; uniform float uT,uStorm; void main(){ vec2 q=floor(vUv*vec2(24.0,90.0))/vec2(24.0,90.0);
          float f = fbm(vec2(q.x*8.0, q.y*3.0 + uT*2.4)); float b=floor(f*4.0)/4.0;
          vec3 c=mix(vec3(0.5,0.78,0.86), vec3(0.95,1.0,1.0), b); float a=(0.55+0.4*b)*smoothstep(0.0,0.12,vUv.x)*smoothstep(1.0,0.88,vUv.x);
          gl_FragColor=vec4(c*mix(vec3(1.0),vec3(0.021,0.037,0.075),uStorm),a); }`,
      }));
      wf.position.set(x, 22, z); wf.rotation.y = side * Math.PI / 2; this.group.add(wf);
    }
  }

  private buildLandmarks() {
    const stoneA = new THREE.MeshStandardMaterial({ map: stoneTexture([176, 164, 142], 0.45, 3), roughness: 0.82 });
    const stoneB = new THREE.MeshStandardMaterial({ map: stoneTexture([132, 126, 118], 0.6, 9), roughness: 0.9 });
    const bronze = new THREE.MeshStandardMaterial({ color: 0x9a6a32, roughness: 0.45, metalness: 0.65, flatShading: true });
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb04a).multiplyScalar(2.2) });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D, ry = 0, rz = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(0, ry, rz); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b;
    };
    // ---- THIÊN MÔN: colossal gate on the north rim ----
    const gate = new THREE.Group(); gate.position.set(0, 4.4, 50);
    for (const sx of [-1, 1]) {
      box(4.2, 34, 4.2, stoneA, sx * 11, 17, 0, gate); box(5.6, 2.2, 5.6, stoneB, sx * 11, 1.1, 0, gate); box(5.2, 1.6, 5.2, stoneB, sx * 11, 33, 0, gate);
      for (let k = 0; k < 5; k++) box(4.4, 0.35, 4.4, bronze, sx * 11, 6 + k * 5.6, 0, gate);
    }
    box(30, 3, 5, stoneA, 0, 35.5, 0, gate); box(34, 1.6, 6, stoneB, 0, 37.8, 0, gate, 0, 0);
    box(26, 1.4, 3.6, stoneB, 0, 30.5, 0, gate);
    const plaque = box(6, 4, 0.6, bronze, 0, 33, -2.6, gate); void plaque;
    const sigil = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.6, 6), glow); sigil.position.set(0, 33, -2.95); sigil.rotation.y = Math.PI; gate.add(sigil);
    this.group.add(gate); this.sight.add(gate);
    // ---- twin kneeling guardian colossi holding broken blades (east / west) ----
    for (const sx of [-1, 1]) {
      const st = new THREE.Group(); st.position.set(sx * 50, 4.4, 16); st.rotation.y = sx > 0 ? -Math.PI / 2 - 0.4 : Math.PI / 2 + 0.4;
      box(9, 3, 7, stoneB, 0, 1.5, 0, st);                                    // pedestal
      box(5.2, 3.2, 6.5, stoneA, 0, 4.6, 0.6, st);                            // folded legs
      box(5.8, 7.5, 3.6, stoneA, 0, 9.6, -0.4, st, 0, 0);                     // torso
      box(7.6, 2.2, 4.2, stoneA, 0, 13.2, -0.4, st);                          // shoulders / pauldrons
      box(2.6, 3.0, 2.8, stoneA, 0, 15.6, -0.2, st);                          // head
      box(3.4, 0.6, 3.4, bronze, 0, 17.3, -0.2, st);                          // crown
      box(1.6, 6.5, 1.6, stoneA, -3.4, 10, 1.2, st, 0, 0.25); box(1.6, 6.5, 1.6, stoneA, 3.4, 10, 1.2, st, 0, -0.25);
      const blade = box(1.1, 16, 0.3, stoneB, 0, 9, 3.4, st, 0, 0.08);        // planted greatsword
      box(4.6, 0.7, 0.8, bronze, 0, 15.2, 3.4, st); void blade;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 0.1), glow); eye.position.set(0, 15.9, 1.25); st.add(eye);
      this.group.add(st); this.sight.add(st);
    }
    // ---- broken sky-bridge arch over the south canyon ----
    const arch = new THREE.Group(); arch.position.set(-6, 4, -52);
    for (let i = 0; i < 14; i++) {
      if (i === 8 || i === 9) continue; // collapsed span
      const a = (i / 13) * Math.PI, x = Math.cos(a) * 26, y = Math.sin(a) * 18;
      box(4.2, 2.4, 6, stoneA, x, y + 6, 0, arch, 0, a - Math.PI / 2);
    }
    box(5, 12, 7, stoneB, -26, 0, 0, arch); box(5, 12, 7, stoneB, 26, 0, 0, arch);
    this.group.add(arch); this.sight.add(arch);
    // ---- floating rock islets with grass caps ----
    const isl = new THREE.MeshStandardMaterial({ color: 0x9a7a5a, flatShading: true, roughness: 0.95 });
    const cap = new THREE.MeshStandardMaterial({ color: 0x5f9a3c, flatShading: true, roughness: 0.9 });
    const rr = rnd(77);
    for (let i = 0; i < 7; i++) {
      const o = new THREE.Group(), s = 2 + rr() * 4;
      const rock = new THREE.Mesh(new THREE.ConeGeometry(s, s * 2.4, 7, 2), isl); rock.rotation.x = Math.PI; rock.castShadow = true;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(s * 1.02, s * 0.95, s * 0.35, 7), cap); top.position.y = s * 1.3; top.castShadow = true;
      o.add(rock, top);
      const a = rr() * Math.PI * 2, d = 44 + rr() * 26;
      o.position.set(Math.cos(a) * d, 26 + rr() * 22, Math.sin(a) * d);
      this.group.add(o); this.floaters.push({ o, y: o.position.y, ph: rr() * 6 });
    }
  }

  private buildArenaProps() {
    const render = !this.g.headless;
    const stoneA = new THREE.MeshStandardMaterial({ map: render ? stoneTexture([168, 158, 140], 0.55, 21) : null, roughness: 0.85 });
    // ---- Thạch Lâm (NE): broken pillar stumps — permanent low cover, camera never blocked (<2.6 m) ----
    const stumps: [number, number, number, number][] = [[15, 14, 1.15, 2.4], [21, 9, 0.95, 1.4], [11, 21, 1.0, 1.9], [24, 17, 1.2, 2.6], [18, 24, 0.9, 1.2]];
    for (const [x, z, r, h] of stumps) {
      this.colliders.push({ x, z, r: r + 0.15 }, { x: x + r * 1.8, z: z + 0.4, r: r * 0.85 });
      if (!render) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r, h, 10, 3), stoneA); col.position.y = h / 2; col.castShadow = col.receiveShadow = true;
      // fluting via displaced vertices + broken top
      const pa = col.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) { const yy = pa.getY(i); if (yy > h / 2 - 0.01) pa.setY(i, yy - Math.random() * 0.45); }
      col.geometry.computeVertexNormals();
      const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.4, 0.35, r * 2.4), stoneA); base.position.y = 0.17; base.castShadow = base.receiveShadow = true;
      g.add(col, base);
      // fallen drum lying beside
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 1.2, 10), stoneA); drum.rotation.z = Math.PI / 2; drum.rotation.y = Math.random() * 3; drum.position.set(r * 1.8, r * 0.9 - 0.25, 0.4); drum.castShadow = drum.receiveShadow = true;
      g.add(drum);
      this.group.add(g);
    }
    // ---- breakable stone lanterns ring + glowing crystal clusters (SE) ----
    const lanternM = new THREE.MeshStandardMaterial({ map: render ? stoneTexture([186, 178, 160], 0.4, 31) : null, roughness: 0.8 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.31, d = 26.5, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - riverZ(x)) < 4) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const parts: [number, number, number, number][] = [[0.9, 0.3, 0.9, 0.15], [0.4, 1.0, 0.4, 0.8], [0.8, 0.5, 0.8, 1.55], [1.1, 0.18, 1.1, 1.9], [0.5, 0.3, 0.5, 2.1]];
      if (render) {
      for (const [w, h, dd, y] of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), lanternM); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); }
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2.4) }));
      fl.position.y = 1.55; g.add(fl); this.flames.push({ o: fl, ph: i * 1.7 });
      }
      this.group.add(g);
      const col = { x, z, r: 0.6 };
      this.colliders.push(col);
      this.breakables.push({ group: g, col, r0: 0.6, hp: 1, pos: new THREE.Vector3(x, 1, z), color: 0xbab09c, broken: false });
    }
    const crystM = new THREE.MeshStandardMaterial({ color: 0x7fe0ff, emissive: 0x2a90c0, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 });
    const spots: [number, number][] = [[14, -22], [22, -15], [8, -27], [26, -6]];
    for (const [x, z] of spots) {
      if (Math.abs(z - riverZ(x)) < 4) continue;
      const g = new THREE.Group(); g.position.set(x, 0, z);
      for (let k = 0; render && k < 6; k++) {
        const h = 0.8 + Math.random() * 1.6, c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), crystM);
        c.scale.set(1, h * 1.6, 1); c.position.set((Math.random() - 0.5) * 1.1, h * 0.45, (Math.random() - 0.5) * 1.1); c.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * 3, (Math.random() - 0.5) * 0.6); c.castShadow = true;
        g.add(c);
      }
      this.group.add(g);
      const col = { x, z, r: 0.8 };
      this.colliders.push(col);
      this.breakables.push({ group: g, col, r0: 0.8, hp: 1, pos: new THREE.Vector3(x, 0.8, z), color: 0x9fe8ff, broken: false });
    }
    if (!render) { stoneA.dispose(); lanternM.dispose(); crystM.dispose(); }
  }

  private buildGrass() {
    // instanced pixel-grass blades in the meadow; wind + fighter push + blast impulse in the vertex shader
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, 0, 0.5, 0], 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const N = 14000;
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'storm-grass-v1';
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.timeU; sh.uniforms.uPush = { value: this.push }; sh.uniforms.uBlast = { value: this.blastU };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; uniform vec4 uPush[6]; uniform vec4 uBlast;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
          float tip = position.y * 2.0;
          vec2 bend = vec2(sin(uT*1.6 + ip.x*0.35 + ip.z*0.2), cos(uT*1.2 + ip.z*0.4)) * 0.12;
          for(int i=0;i<6;i++){ vec4 q=uPush[i]; if(q.w<=0.0) continue; vec2 d=ip.xz-q.xy; float l=length(d); bend += normalize(d+0.001)*q.w*0.5*max(0.0,1.0-l/1.6); }
          if(uBlast.w>0.0){ vec2 d=ip.xz-uBlast.xy; float l=length(d); bend += normalize(d+0.001)*uBlast.w*max(0.0,1.0-l/uBlast.z)*0.8; }
          // blades shrink away near the lens so low cinematic shots never look through a wall of grass
          float camK = smoothstep(1.2, 4.5, length(ip.xz - cameraPosition.xz)); transformed.y *= camK;
          transformed.x += bend.x * tip * tip; transformed.z += bend.y * tip * tip; transformed.y *= 1.0 - min(0.5, length(bend)*0.4*tip);`);
    };
    const mesh = new THREE.InstancedMesh(blade, mat, N);
    const rr = rnd(5), col = new THREE.Color();
    let n = 0;
    for (let tries = 0; tries < N * 4 && n < N; tries++) {
      const x = -STORM_R + rr() * STORM_R, z = -8 + rr() * (STORM_R + 8);
      if (zoneAt(x, z) !== 'meadow' || Math.hypot(x, z) < 12.5) continue;
      const s = 0.7 + rr() * 0.9;
      this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr() * Math.PI);
      this._m.compose(new THREE.Vector3(x, 0, z), this._q, this._s.set(s, s * (0.7 + rr() * 0.8), s));
      mesh.setMatrixAt(n, this._m);
      col.setHSL(0.24 + rr() * 0.06, 0.55, 0.3 + rr() * 0.18);
      if (rr() < 0.03) col.setHex([0xffe066, 0xff8ab0, 0xffffff][rr() * 3 | 0]);
      mesh.setColorAt(n, col);
      n++;
    }
    mesh.count = n; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  private buildAtmosphere() {
    // volumetric god rays: additive cones with drifting noise, aligned to the sun
    const rayMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: this.timeU, uStorm: this.stormSky },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: NOISE_GLSL + `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uT,uStorm; void main(){
        float f = pow(abs(dot(vN, vV)), 1.5); float n = fbm(vec2(vUv.x*14.0, vUv.y*2.0 - uT*0.05));
        float a = f * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.55, vUv.y) * (0.5+0.5*n) * 0.11;
        gl_FragColor = vec4(vec3(1.0,0.86,0.6)*a*pow(1.0-uStorm,2.0), 1.0); }`,
    });
    const dir = new THREE.Vector3(0.55, -0.32, 0.77).normalize();
    for (let i = 0; i < 5; i++) {
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(2.5 + i, 7 + i * 1.5, 90, 16, 1, true), rayMat);
      const at = new THREE.Vector3(-20 + i * 11, 10, -10 + (i % 2) * 18);
      ray.position.copy(at); ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); ray.renderOrder = 5;
      this.group.add(ray);
    }
    // GPU drifting motes / pollen: positions advected entirely in the vertex shader
    const N = 650, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 42; pos[i * 3] = Math.cos(a) * d; pos[i * 3 + 1] = Math.random() * 14; pos[i * 3 + 2] = Math.sin(a) * d; seed[i] = Math.random(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.motes = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.timeU, uStorm: this.stormSky },
      vertexShader: `attribute float seed; uniform float uT; varying float vA; void main(){ vec3 p = position;
        p.x += sin(uT*0.3 + seed*30.0)*2.0 + uT*0.4*(seed-0.3); p.z += cos(uT*0.25 + seed*20.0)*2.0; p.y = mod(p.y + uT*(0.2+seed*0.4), 14.0);
        p.x = mod(p.x + 42.0, 84.0) - 42.0;
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp((1.2 + seed*1.25) * (20.0 / max(4.0,-mv.z)), 1.0, 4.0);
        vA = (0.4 + 0.6*sin(uT*2.0 + seed*40.0)) * smoothstep(0.0, 2.0, p.y) * smoothstep(14.0, 10.0, p.y); }`,
      fragmentShader: `varying float vA; uniform float uStorm; void main(){ vec2 q = abs(gl_PointCoord-0.5); if(max(q.x,q.y)>0.5) discard; gl_FragColor = vec4(vec3(1.0,0.92,0.7)*vA*0.9*pow(1.0-uStorm,2.0), 1.0); }`,
    }));
    this.motes.frustumCulled = false;
    this.group.add(this.motes);
  }

  private buildDebris() {
    const geo = new THREE.DodecahedronGeometry(0.22, 0);
    this.chunkMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.9 }), 120);
    this.chunkMesh.castShadow = true; this.chunkMesh.count = 0; this.chunkMesh.frustumCulled = false;
    this.chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.chunkMesh);
  }

  // =============================================================== mode switching
  enter(islandArt: THREE.Object3D[]) {
    const g = this.g, w = g.world;
    if (!this.saved) {
      this.saved = { fog: g.scene.fog as THREE.Fog | null, bg: g.scene.background as THREE.Color | null, hemi: w.hemi.color.clone(), hemiG: w.hemi.groundColor.clone(), hemiI: w.hemi.intensity, sun: w.sun.color.clone(), sunI: w.sun.intensity, visible: islandArt.map(o => o.visible), limit: w.limit, colliders: w.colliders, onBlast: w.onBlast, onDeform: w.onDeform, onTint: w.onTint };
    }
    islandArt.forEach(o => { o.visible = false; });
    this.group.visible = true;
    g.scene.fog = new THREE.Fog(0xd8c8b0, 70, 360);
    g.scene.background = new THREE.Color(0xd8c8b0);
    w.hemi.color.setHex(0xe1edff); w.hemi.groundColor.setHex(0x56516a); w.hemi.intensity = 1.12;
    w.sun.color.setHex(0xffe7cc); w.sun.intensity = 2.65;
    w.captureLighting();
    w.colliders = this.colliders; w.limit = STORM_R;
    w.onBlast = (pos, range, power) => this.blast(pos, range, power);
    w.onDeform = (x, z, r, amp, life, mode) => this.deform(x, z, r, amp, life, mode);
    w.onTint = (x, z, r, col, amt, rec) => this.tint(x, z, r, col, amt, rec);
    this.reset();
  }
  exit(islandArt: THREE.Object3D[]) {
    const g = this.g, w = g.world, s = this.saved;
    this.group.visible = false;
    if (s) {
      islandArt.forEach((o, i) => { o.visible = s.visible[i] ?? true; });
      g.scene.fog = s.fog; g.scene.background = s.bg;
      w.hemi.color.copy(s.hemi); w.hemi.groundColor.copy(s.hemiG); w.hemi.intensity = s.hemiI;
      w.sun.color.copy(s.sun); w.sun.intensity = s.sunI; w.captureLighting();
      w.limit = s.limit; w.colliders = s.colliders;
      w.onBlast = s.onBlast; w.onDeform = s.onDeform; w.onTint = s.onTint;
    }
    this.saved = null;
  }
  reset() {
    this.stormSky.value = this.weatherDim = 0;
    this.dentHeat = null;
    this.dustT.clear(); this.blastU.set(0, 0, 0, 0);
    for (const d of this.dentLife) d.t = d.life;
    for (const m of this.marks) m.w = 0;
    for (const d of this.dents) d.w = 0;
    for (const b of this.breakables) { b.broken = false; b.group.visible = true; b.col.r = b.r0; b.hp = 1; b.group.rotation.set(0, 0, 0); }
    this.chunks.length = 0; if (this.chunkMesh) this.chunkMesh.count = 0;
  }
  dispose() {
    this.g.scene.remove(this.group);
    this.chunkMesh?.dispose();
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) { m.geometry?.dispose(); const mt = m.material as THREE.Material | THREE.Material[]; (Array.isArray(mt) ? mt : [mt]).forEach(x => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); } });
  }

  // =============================================================== combat interaction
  /** permanent-ish battle scar: scorch disc + radial cracks + cooling embers */
  mark(x: number, z: number, r: number, col: number, amt = 1, recover = 0.02) {
    const i = this.markIdx = (this.markIdx + 1) % MAX_MARKS;
    this.marks[i].set(x, z, r, Math.min(1.4, amt)); this.markCol[i].setHex(col); this.markRate[i] = recover;
  }
  deform(x: number, z: number, r: number, amp: number, life: number, mode: 'dent' | 'ring') {
    const i = this.dentIdx = (this.dentIdx + 1) % MAX_DENTS;
    this.dents[i].set(x, z, mode === 'dent' ? r : -0.01, 0);
    this.dentLife[i] = { t: 0, life, amp: mode === 'dent' ? amp * 0.6 : amp * 0.5, mode: mode === 'dent' ? 0 : 1 };
    (this.dentLife[i] as unknown as { r: number }).r = r;
    if (mode === 'dent' && amp > 0.25) this.mark(x, z, r * 0.8, this.dentHeat ?? 0xff6a2a, Math.min(1, amp * 0.9), 0.03);
  }
  tint(x: number, z: number, r: number, col: number, amt: number, recover: number) {
    this.mark(x, z, r, col, amt * 0.75, Math.max(0.01, recover));
  }
  blast(pos: THREE.Vector3, range: number, power: number) {
    const g = this.g;
    this.blastU.set(pos.x, pos.z, Math.max(3, range), Math.min(3, power * 0.25));
    // New R finales already stage their own foreground debris. Keep the
    // arena impulse and breakable colliders, but let stock chunks fall behind it.
    const director = g.team?.director;
    const staged = director?.cinematic === true && director.scene?.def.authoredResolution === true;
    const zone = zoneAt(pos.x, pos.z);
    if (!g.headless && pos.y < 3 && power > 3) {
      const n = Math.min(staged ? (g.post.cinematic ? 7 : 4) : 14, 3 + power * .6 | 0);
      for (let i = 0; i < n; i++) this.chunk(pos, Math.min(staged ? 6 : 12, 3 + power * .5), zone === 'water' ? 0xcfefff : ZONE_DUST[zone], undefined, staged);
      if (zone === 'water') { g.fx.burst(pos.clone().setY(0.3), [0xffffff, 0xbfeaff, 0x7fd0ff], 24); g.fx.ring(pos, range * 0.4, 0xdff6ff, 0.6); }
      else g.fx.smoke(pos.clone().setY(.4), staged ? 2 : 4, ZONE_DUST[zone], staged ? 1.3 : 2.2, range * .15);
    }
    // breakables shatter when caught inside the blast radius
    for (const b of this.breakables) {
      if (b.broken) continue;
      const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
      if (d < range * 0.75 + 0.6 && power > 2.5) this.shatter(b, pos, staged);
      else if (d < range * 1.3 && !b.broken) { b.group.rotation.z = (Math.random() - 0.5) * 0.08; b.group.rotation.x = (Math.random() - 0.5) * 0.08; }
    }
  }
  private shatter(b: Breakable, from: THREE.Vector3, staged: boolean) {
    const g = this.g;
    b.broken = true; b.group.visible = false; b.col.r = 0;
    if (g.headless) return; // Collider state is still authoritative.
    const dir = b.pos.clone().sub(from).setY(0).normalize();
    for (let i = 0; i < (staged ? 5 : 12); i++) this.chunk(b.pos, staged ? 6 : 9, b.color, dir, staged);
    g.fx.dustPuff(b.pos.clone().setY(0.3), 10, 0xcfc2a8, 1.4);
    g.fx.sparks(b.pos, 10, b.color === 0x9fe8ff ? 0xbff4ff : 0xffc070, 8);
    if (b.color === 0x9fe8ff) g.fx.light(b.pos, 0x7fe0ff, 10, 0.4, 8);
    this.mark(b.pos.x, b.pos.z, 1.4, 0x403020, 0.6, 0.01);
  }
  private chunk(at: THREE.Vector3, speed: number, col: number, bias?: THREE.Vector3, staged = false) {
    if (this.chunks.length >= 120) this.chunks.shift();
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
    const v = new THREE.Vector3(Math.cos(a) * s * 0.6, s * (0.6 + Math.random() * 0.6), Math.sin(a) * s * 0.6);
    if (bias) v.addScaledVector(bias, s * 0.6);
    this.chunks.push({ p: at.clone().setY(Math.max(0.3, at.y * 0.5)), v, r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5), s: (.6 + Math.random() * 1.4) * (staged ? .36 : 1), life: (4 + Math.random() * 3) * (staged ? .31 : 1), col: new THREE.Color(col).multiplyScalar(0.75 + Math.random() * 0.3) });
  }

  /** Called after World.applyMood resets the lights, not accumulated per frame.
   * Fade the air with the roof. On the first clear frame restore the exact fog. */
  setWeatherPalette(tint: number, fog: number) {
    const previousTint = this.weatherTint.clone(), previousFog = this.stormFog.clone();
    this.weatherTint.setHex(tint); this.stormFog.setHex(fog);
    return () => { this.weatherTint.copy(previousTint); this.stormFog.copy(previousFog); };
  }
  applyWeather() {
    if (!this.group.visible) return;
    const k = this.weatherDim, w = this.g.world;
    w.sun.color.lerp(this.weatherTint, k);
    w.sun.intensity *= 1 - .92 * k;
    w.hemi.intensity *= 1 - .66 * k;
    if (!k && !this.fogWeather) return;
    const fog = this.g.scene.fog;
    if (fog instanceof THREE.Fog) {
      fog.color.setHex(0xd8c8b0).lerp(this.stormFog, k);
      fog.near = THREE.MathUtils.lerp(70, 17, k);
      fog.far = THREE.MathUtils.lerp(360, 80, k);
    }
    this.fogWeather = k > 0;
  }

  // =============================================================== per-frame
  update(dt: number, t: number, actors: Player[]) {
    if (this.g.headless || !this.group.visible) return;
    this.timeU.value = t;
    // marks fade, dents animate
    for (let i = 0; i < MAX_MARKS; i++) { const m = this.marks[i]; if (m.w > 0) m.w = Math.max(0, m.w - dt * this.markRate[i]); }
    for (let i = 0; i < MAX_DENTS; i++) {
      const L = this.dentLife[i], d = this.dents[i]; if (L.t >= L.life) { d.w = 0; continue; }
      L.t += dt; const k = Math.min(1, L.t / L.life), r = (L as unknown as { r: number }).r ?? 4;
      if (L.mode === 0) { const env = k < 0.08 ? k / 0.08 : 1 - (k - 0.08) / 0.92; d.w = L.amp * env; }
      else { d.z = -(r * Math.min(1, k * 1.5)); d.w = L.amp * (1 - k); }
    }
    this.blastU.w = Math.max(0, this.blastU.w - dt * 3);
    // fighters push grass/water and kick up zone-coloured dust when dashing
    let pi = 0;
    for (const p of actors) {
      if (!p.root.visible || pi >= 6) continue;
      const sp = Math.hypot(p.vel.x, p.vel.z), grounded = p.pos.y < 0.25;
      this.push[pi++].set(p.pos.x, p.pos.z, 0, grounded ? 1 + Math.min(1, sp / 12) : 0);
      if (!grounded || sp < 11) continue;
      const k = (this.dustT.get(p) ?? 0) - dt; this.dustT.set(p, k);
      if (k > 0) continue;
      this.dustT.set(p, 0.05);
      const zone = zoneAt(p.pos.x, p.pos.z), at = p.pos.clone().setY(0.1);
      if (zone === 'water') { this.g.fx.burst(at.setY(0.25), [0xffffff, 0xcff2ff], 5); if (Math.random() < 0.3) this.g.fx.ring(at, 0.9, 0xe8fbff, 0.35, 0.06); }
      else { this.g.fx.dustPuff(at, sp > 20 ? 4 : 2, ZONE_DUST[zone], 0.6); if (sp > 20 && zone !== 'plaza' && zone !== 'terrace') this.mark(p.pos.x, p.pos.z, 0.45, 0x2a1e14, 0.35, 0.12); }
    }
    for (; pi < 6; pi++) this.push[pi].w = 0;
    // debris physics with ground bounce
    const cm = this.chunkMesh;
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]; c.life -= dt;
      if (c.life <= 0) { this.chunks.splice(i, 1); continue; }
      c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.1 * c.s) { c.p.y = 0.1 * c.s; if (Math.abs(c.v.y) > 2) { c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; } else { c.v.set(0, 0, 0); c.w.multiplyScalar(0.9); } }
      c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i], s = c.s * Math.min(1, c.life * 1.5);
      this._q.setFromEuler(c.r); this._m.compose(c.p, this._q, this._s.setScalar(s)); cm.setMatrixAt(i, this._m); cm.setColorAt(i, c.col);
    }
    cm.count = this.chunks.length; cm.instanceMatrix.needsUpdate = true; if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
    // breakables settle, lantern flames flicker, islets bob
    for (const b of this.breakables) if (!b.broken) { b.group.rotation.x *= 0.9; b.group.rotation.z *= 0.9; }
    for (const f of this.flames) { const k = 0.8 + Math.sin(t * 9 + f.ph) * 0.15 + Math.sin(t * 23 + f.ph) * 0.08; f.o.scale.set(1, k, 1); }
    for (const f of this.floaters) { f.o.position.y = f.y + Math.sin(t * 0.4 + f.ph) * 1.2; f.o.rotation.y += dt * 0.03; }
  }
}
