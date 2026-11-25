import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fade, flightFrame, HEAD_SCALE, KIRIN_FLOOR, KIRIN_LENGTH, type KirinFlight } from './flight';

type XYZ = [number, number, number];
const v = (p: XYZ) => new THREE.Vector3(...p);
const TAU = Math.PI * 2;
const at = (name: string, mat: THREE.Material, ...parts: THREE.BufferGeometry[]) => {
  const g = parts.length === 1 ? parts[0] : mergeGeometries(parts);
  if (parts.length > 1) for (const p of parts) p.dispose();
  const mesh = new THREE.Mesh(g, mat); mesh.name = name; return mesh;
};

export const energyVertex = /* glsl */ `
varying vec2 vUV;
varying vec3 vN,vV;
varying float vHeight;
void main() {
  vec4 eye=modelViewMatrix*vec4(position,1.);
  vHeight=(modelMatrix*vec4(position,1.)).y;
  vUV=uv; vN=normalMatrix*normal; vV=-eye.xyz;
  gl_Position=projectionMatrix*eye;
}`;
const energyFragment = /* glsl */ `
varying vec2 vUV;
varying vec3 vN,vV;
varying float vHeight;
uniform float uT,uAlpha,uPulse,uBuild,uDetail,uFloor;
uniform vec3 uShadow,uBody,uEdge;
void main(){
  float rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.25);
  float u=vUV.x, v=vUV.y;
  // Offset each longitudinal filament by the travelling fields, not static stripes.
  float bend=.048*sin(v*44.+u*12.+uT*5.4)+.031*sin(v*97.-uT*7.);
  float filament=pow(.5+.5*cos((u+bend)*25.1327),12.);
  float breaks=smoothstep(.1,.8,.49+.33*sin(v*61.+u*22.+uT*17.)+.18*sin(v*197.-u*13.-uT*11.));
  float pulse=.5+.5*sin(v*25.+uT*8.9+2.0*sin(u*6.283));
  float veins=filament*breaks*(.18+.60*uDetail);
  float growth=smoothstep(-.075,.05,uBuild-v);
  float shade=max(0.,dot(normalize(vN),normalize(vec3(-.31,.72,.76))));
  vec3 c=mix(uShadow,uBody,.28+.53*shade+.15*pulse);
  c+=uEdge*(rim*(.43+.25*pulse)+veins*(.75+.85*uPulse));
  c+=uBody*uPulse*(.32+.42*filament);
  float trailing=.87+.13*sin(v*47.+uT*7.);
  float a=clamp(uAlpha*growth*trailing*(.59+.30*rim+.26*veins),0.,.96);
  if(a < .008 || vHeight < uFloor) discard;
  gl_FragColor=vec4(c,a);
}`;
export const energySurface = (shadow: number, body: number, edge: number, detail = 1) => new THREE.ShaderMaterial({
  vertexShader: energyVertex, fragmentShader: energyFragment,
  uniforms: { uT: { value: 0 }, uAlpha: { value: 1 }, uPulse: { value: 0 }, uBuild: { value: 1.1 }, uDetail: { value: detail }, uFloor: { value: -10000 },
    uShadow: { value: new THREE.Color(shadow) }, uBody: { value: new THREE.Color(body) }, uEdge: { value: new THREE.Color(edge) } },
  transparent: true, depthWrite: false, fog: false,
});

function rings(steps: number, sides: number, reverse = false, dynamic = false) {
  const stride = sides + 1, length = (steps + 1) * stride;
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(length * 3), 3);
  const norm = new THREE.BufferAttribute(new Float32Array(length * 3), 3);
  const uv = new Float32Array(length * 2), idx: number[] = [];
  for (let i = 0; i <= steps; i++) for (let j = 0; j <= sides; j++) {
    const k = i * stride + j;
    uv[k * 2] = j / sides; uv[k * 2 + 1] = i / steps;
    if (i < steps && j < sides) {
      if (reverse) idx.push(k, k + stride, k + 1, k + 1, k + stride, k + stride + 1);
      else idx.push(k, k + 1, k + stride, k + 1, k + stride + 1, k + stride);
    }
  }
  if (dynamic) { pos.setUsage(THREE.DynamicDrawUsage); norm.setUsage(THREE.DynamicDrawUsage); }
  g.setAttribute('position', pos); g.setAttribute('normal', norm);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  return { g, pos, norm };
}

/** Posed energy tubes taper all the way to the tip instead of stacking primitives. */
function sweep(points: XYZ[], radius: (u: number) => number, steps = 14, sides = 7, oval = 1) {
  const { g, pos, norm } = rings(steps, sides);
  const curve = new THREE.CatmullRomCurve3(points.map(v));
  const { normals, binormals } = curve.computeFrenetFrames(steps, false);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, r = radius(u); curve.getPointAt(u, p);
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * TAU, b = Math.cos(a), c = Math.sin(a), k = i * (sides + 1) + j;
      n.copy(normals[i]).multiplyScalar(b).addScaledVector(binormals[i], c / oval).normalize();
      norm.setXYZ(k, n.x, n.y, n.z);
      const dx = normals[i], dy = binormals[i], x = b * r, y = c * r * oval;
      pos.setXYZ(k, p.x + dx.x * x + dy.x * y, p.y + dx.y * x + dy.y * y, p.z + dx.z * x + dy.z * y);
    }
  }
  return g;
}
const taper = (r: number, e = 1) => (u: number) => .006 + r * Math.pow(1 - u, e);

// Sections are [z, centre height, half breadth, half height]. The sculpt has a broad
// temple, cheekbones, a narrowed muzzle and an upturned nose, not a box as the skull.
function loft(sections: [number, number, number, number][], sides = 14, squareness = .82) {
  const { g, pos, norm } = rings(sections.length - 1, sides);
  for (let i = 0; i < sections.length; i++) {
    const [z, y, w, h] = sections[i];
    const [z0, y0, w0, h0] = sections[Math.max(0, i - 1)];
    const [z1, y1, w1, h1] = sections[Math.min(sections.length - 1, i + 1)];
    for (let j = 0; j <= sides; j++) {
      const a = j / sides * TAU, cx = Math.cos(a), cy = Math.sin(a), k = i * (sides + 1) + j;
      const x = Math.sign(cx) * Math.pow(Math.abs(cx), squareness), q = Math.sign(cy) * Math.pow(Math.abs(cy), squareness);
      pos.setXYZ(k, x * w, y + q * h, z);
      const nx = Math.sign(x) * Math.pow(Math.abs(x), 2 / squareness - 1) / w, ny = Math.sign(q) * Math.pow(Math.abs(q), 2 / squareness - 1) / h;
      const nz = -(nx * x * (w1 - w0) + ny * (y1 - y0 + q * (h1 - h0))) / (z1 - z0);
      const l = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(k, nx / l, ny / l, nz / l);
    }
  }
  return g;
}

const glint = (c: number, intensity = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(intensity), depthWrite: false, transparent: true, fog: false, toneMapped: false });
function iris() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aSide;
      varying vec3 vEye,vSide,vN;
      varying float vHeight;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vHeight=(modelMatrix*vec4(position,1.)).y;
        vEye=-p.xyz; vSide=aSide*normalize(modelViewMatrix[0].xyz); vN=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying vec3 vEye,vSide,vN;
      varying float vHeight;
      void main(){
        vec3 v=normalize(vEye);
        float exposed=smoothstep(-.13,.30,dot(v,normalize(vSide)));
        float crest=clamp(dot(normalize(vN),v),0.,1.);
        if(exposed<.015 || vHeight<.10) discard;
        gl_FragColor=vec4(mix(vec3(.29,.55,.91),vec3(.91,1.10,1.28),pow(crest,1.7)),uAlpha*exposed);
      }`,
    uniforms:{uAlpha:{value:0}},transparent:true,depthWrite:false,fog:false,
  });
}
const tooth = (base: XYZ, tip: XYZ, width: number) => sweep([base, [(base[0] + tip[0]) * .5, (base[1] + tip[1]) * .49, base[2] * .31 + tip[2] * .69], tip], taper(width, .7), 6, 6);

function dragonHead(full: boolean) {
  const sculpt = new THREE.Group(), jaw = new THREE.Group();
  sculpt.scale.setScalar(HEAD_SCALE); sculpt.name = 'kirin-dragon-head';
  const main = energySurface(0x102753, 0x498fd2, 0xa6e3ff, full ? .76 : .60);
  const crest = energySurface(0x161b44, 0x777bbe, 0xb4e6ff, full ? .71 : .53);
  const teethM = glint(0xa3dcff, 1.22), gleam = iris(), socket = glint(0x080f30);
  const face: THREE.BufferGeometry[] = [loft([
    [-1.48,.06,.23,.23],[-1.16,.07,.68,.54],[-.75,.11,1.06,.73],[-.35,.14,1.14,.78],
    [.02,.14,1.04,.73],[.34,.16,.92,.54],[.73,.13,.70,.40],[1.16,.12,.59,.33],
    [1.58,.16,.65,.35],[1.89,.20,.62,.29],[2.11,.22,.43,.20],[2.19,.21,.08,.06],
  ])];
  const antlers: THREE.BufferGeometry[] = [], eyes: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], teeth: THREE.BufferGeometry[] = [], lower: THREE.BufferGeometry[] = [];
  const whiskers: XYZ[][] = [];
  for (const s of [-1, 1]) {
    const m = (x: number, y: number, z: number): XYZ => [x*s, y, z];
    face.push(sweep([m(.89,.31,.55),m(1.06,.57,.10),m(1.16,.70,-.44),m(1.26,.55,-1.03)], taper(.22,.45), 13, 8));
    face.push(sweep([m(.72,-.04,.61),m(1.04,-.22,.14),m(1.16,-.24,-.67),m(1.56,-.07,-1.77)], taper(.30,.66), 14, 8));
    antlers.push(sweep([m(.67,.62,-.65),m(.83,1.16,-1.07),m(1.13,1.48,-1.63),m(1.27,1.84,-2.29),m(1.09,2.40,-2.98)], taper(.27,.72), 24, 9));
    antlers.push(sweep([m(1.12,1.47,-1.63),m(1.49,1.80,-1.80),m(1.78,2.10,-2.12),m(1.85,2.43,-2.27)], taper(.16,.7), 13, 7));
    antlers.push(sweep([m(.96,.19,-.23),m(1.33,.33,-.98),m(1.67,.67,-1.78),m(1.89,.83,-2.46)], taper(.25,.64), 18, 8));
    antlers.push(sweep([m(1.03,-.04,-.53),m(1.33,-.06,-1.28),m(1.82,.10,-2.17),m(2.04,-.14,-2.88)], taper(.22,.68), 16, 8));
    if (full) antlers.push(sweep([m(.84,-.28,-.58),m(1.14,-.50,-1.30),m(1.42,-.42,-2.10)], taper(.22,.68), 12, 7));
    // Eye is a knife-shaped aperture cut between brow and cheek; the recess stays dark at peak charge.
    dark.push(sweep([m(.91,.34,.52),m(1.11,.355,.16),m(1.181,.42,-.38),m(1.081,.48,-.64)], u => .025 + .141 * Math.sin(Math.PI * u), 14, 8, .75));
    const eye=sweep([m(.98,.339,.48),m(1.22,.37,.116),m(1.26,.425,-.27),m(1.19,.48,-.52)],u=>.008+.081*Math.sin(Math.PI*u),16,8,.71);
    eye.setAttribute('aSide',new THREE.BufferAttribute(new Float32Array(eye.getAttribute('position').count).fill(s),1));
    eyes.push(eye);
    dark.push(sweep([m(.63,.36,1.63),m(.58,.398,1.92),m(.40,.373,2.08)], u => .012 + .064 * Math.sin(Math.PI*u), 9, 6, .67));
    for (let j=0;j<4;j++) {
      const z=.58+j*.34, x= j === 0 ? .68 : .53, fang=j===1||j===3;
      teeth.push(tooth(m(x,-.10,z),m(x*.88,fang ? -.46 : -.27,z-.09),fang ? .108 : .067));
      lower.push(tooth(m(x*.85,.073,z-.19),m(x*.74,j===2 ? .36 : .23,z-.25),j===2 ? .076 : .052));
    }
    whiskers.push([m(.56,.10,1.83),m(1.01,.06,2.02),m(1.49,.095,1.72),m(2.00,.40,.95),m(2.68,.76,.33),m(3.34,.69,-.36),m(4.06,.98,-1.18)]);
  }
  for (const [name, mat, polys, order] of [
    ['skull', main, face, 8], ['antlers-mane', crest, antlers, 8], ['apertures', socket, dark, 9], ['upper-fangs', teethM, teeth, 9], ['eyes', gleam, eyes, 11],
  ] as const) {
    const part = at(name, mat, ...polys); part.renderOrder = order; sculpt.add(part);
  }
  jaw.position.set(0,-.35,.15);
  const jawMesh = at('hinged-jaw', main, loft([[-.69,.12,.21,.09],[-.18,.076,.65,.22],[.41,-.02,.64,.18],[.92,-.07,.55,.14],[1.46,-.005,.61,.125],[1.93,.04,.44,.11],[2.02,.04,.085,.042]]));
  const jawTeeth = at('lower-fangs', teethM, ...lower);
  jawMesh.renderOrder = 8; jawTeeth.renderOrder = 9; jaw.add(jawMesh,jawTeeth); sculpt.add(jaw);
  return { sculpt, jaw, main, crest, teethM, gleam, socket, whiskers };
}

function frontClaws(full: boolean, material: THREE.ShaderMaterial, tipMat: THREE.Material) {
  return [-1,1].map(s => {
    const m = (x:number,y:number,z:number): XYZ => [x*s,y,z];
    const limb = sweep([m(.40,-.18,.42),m(.90,-.63,.33),m(1.38,-1.12,-.38),m(1.77,-1.66,-.13),m(1.95,-1.80,.44)], taper(.44,.58), 22, full ? 10 : 7);
    const digits = [-1,0,1].map((x,j) => tooth(m(1.87+x*.13,-1.78,.31),m(2.14+x*.35,-2.14+Math.abs(x)*.15,.82+.2*(j===1 ? 1 : 0)),.126));
    const group = new THREE.Group(); const leg = at('forepaw',material,limb), nails = at('talons',tipMat,...digits);
    leg.renderOrder = 7; nails.renderOrder = 8; group.add(leg,nails); return { group, s };
  });
}

/** Sculpt + skinned energy membrane. Strike streaks are added separately; the underlying
 * shape stays recognisable even with the brightness turned down. */
export class KirinSculpt {
  readonly group = new THREE.Group();
  readonly head: ReturnType<typeof dragonHead>;
  private readonly claws: ReturnType<typeof frontClaws>;
  private readonly membrane: ReturnType<typeof rings>;
  private readonly mat: THREE.ShaderMaterial;
  private readonly body: THREE.Mesh;
  private readonly frame = flightFrame();
  private readonly q = new THREE.Quaternion();
  private readonly seg: number;
  private readonly sides: number;
  private readonly cos: number[];
  private readonly sin: number[];
  constructor(full: boolean) {
    this.seg=full?66:46; this.sides=full?16:12;
    this.cos=Array.from({length:this.sides+1},(_,j)=>Math.cos(j/this.sides*TAU));
    this.sin=Array.from({length:this.sides+1},(_,j)=>Math.sin(j/this.sides*TAU));
    this.head=dragonHead(full);
    this.head.main.uniforms.uFloor.value = this.head.crest.uniforms.uFloor.value = KIRIN_FLOOR - .025;
    this.membrane=rings(this.seg,this.sides,true,true);
    this.mat=energySurface(0x0d2555,0x3180ce,0x9cddff, full ? 1 : .81);
    this.mat.uniforms.uFloor.value = KIRIN_FLOOR - .025;
    this.body=at('kirin-continuous-body',this.mat,this.membrane.g); this.body.frustumCulled=false; this.body.renderOrder=6;
    this.claws=frontClaws(full,this.head.main,this.head.teethM);
    this.group.name='kirin-dragon'; this.group.add(this.body,this.head.sculpt,...this.claws.map(k=>k.group));
  }
  update(path: KirinFlight, t: number, d: number, opacity: number, charge: number) {
    this.group.visible=opacity > .006;
    if (!this.group.visible) return;
    const { head, frame }=this;
    path.frame(d,frame);
    head.sculpt.visible=frame.p.y > KIRIN_FLOOR - 4.9;
    head.sculpt.position.copy(frame.p); path.orient(frame,head.sculpt.quaternion);
    head.jaw.rotation.x=.11 + .15*fade(1.05,1.43,t) + .37*fade(1.95,2.34,t) - .22*fade(2.74,3,t);
    for (const m of [head.main, head.crest, this.mat]) {
      m.uniforms.uT.value=t;
      m.uniforms.uPulse.value=charge;
      m.uniforms.uAlpha.value=opacity * (m === this.mat ? 1.0 : m === head.crest ? 1.19 : 1.43);
      m.uniforms.uBuild.value=m === this.mat ? .08 + 1.04*fade(.90,1.75,t) : 1.1;
    }
    head.gleam.uniforms.uAlpha.value=.96*opacity; head.teethM.opacity=.74*opacity; head.socket.opacity=opacity;
    const { pos,norm }=this.membrane;
    for(let i=0;i<=this.seg;i++) {
      const u=i/this.seg;
      path.frame(d-1.02-KIRIN_LENGTH*u,frame);
      const swell=.91+.09*Math.sin(u*16-t*4.1);
      const r=.026+1.06*Math.pow(1-u,.87)*(.86+.18*fade(0,.2,u))*swell;
      for(let j=0;j<=this.sides;j++) {
        const c=this.cos[j], s=this.sin[j], k=i*(this.sides+1)+j;
        const crest=Math.pow(Math.max(s,0),8)*(.27+.25*Math.pow(.5+.5*Math.cos(u*121),3));
        const w=r*(1+.08*Math.cos(j/this.sides*TAU*3+u*14))*c,h=r*(.88+crest)*s;
        const {p,right,up}=frame;
        pos.setXYZ(k,p.x+right.x*w+up.x*h,p.y+right.y*w+up.y*h,p.z+right.z*w+up.z*h);
        norm.setXYZ(k,right.x*c+up.x*s,right.y*c+up.y*s,right.z*c+up.z*s);
      }
    }
    pos.needsUpdate=norm.needsUpdate=true;
    path.frame(d-4.75,frame); path.orient(frame,this.q);
    for (const { group,s } of this.claws) {
      group.visible=frame.p.y > KIRIN_FLOOR - 2.7;
      group.position.copy(frame.p); group.quaternion.copy(this.q);
      group.rotateZ(s*(.10+.19*Math.sin(t*4.3+s*.71)));
      group.rotateX(-.27+ .47*fade(2.3,2.98,t));
      group.scale.setScalar(.84+.18*fade(1,1.54,t));
    }
  }
}

/** Guard form of Susanoo: hollow articulated rib sweeps, segmented luminous spine and
 * split shoulder frame. No combat guard, no modification of the fighter's persistent rig. */
export function ribGuard(full: boolean) {
  const group = new THREE.Group(); group.name='kirin-susanoo';
  const mauve=energySurface(0x231443,0x8861cd,0xdfb0ff,.72), edge=energySurface(0x2c154a,0x946bce,0xe6c3ff,full ? .93 : .71);
  const bones: THREE.BufferGeometry[] = [], dorsal: THREE.BufferGeometry[] = [];
  for (const s of [-1,1]) {
    const m=(x:number,y:number,z:number): XYZ=>[s*x,y,z];
    for (let i=0;i<4;i++) {
      const y=.67+i*.40,w=[1.32,1.55,1.61,1.48][i];
      bones.push(sweep([m(.17,y+.09,-.64),m(w*.63,y+.13,-.62),m(w*.96,y+.055,-.14),m(w*.98,y-.15,.45),m(w*.69,y-.18,.78),m(w*.31,y-.25,.88)],
        u=>.013+(.17+.016*i)*Math.pow(Math.sin(Math.PI*(.10+.90*u)),.74),full?22:15,8,.7));
    }
    dorsal.push(sweep([m(.21,.48,-.56),m(.22,1.15,-.72),m(.24,1.84,-.68),m(.35,2.32,-.61),m(.55,2.56,-.55)],u=>.01+.13*Math.pow(Math.sin(Math.PI*u),.5),16,8));
    dorsal.push(sweep([m(.27,1.87,-.51),m(.71,2.18,-.59),m(1.27,2.37,-.38),m(1.61,2.33,-.09),m(1.88,2.05,.12)],taper(.25,.55),19,9));
    if(full) dorsal.push(sweep([m(.39,2.12,-.55),m(.91,2.48,-.61),m(1.51,2.65,-.49),m(1.96,2.77,-.61)],taper(.145,.65),11,7));
  }
  const ribs=at('chakra-ribs',mauve,...bones), spine=at('chakra-spine',edge,...dorsal);
  ribs.renderOrder=5; spine.renderOrder=5; group.add(ribs,spine);
  return { group, mats:[mauve,edge] };
}
