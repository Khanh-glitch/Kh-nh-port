import * as THREE from 'three';
import type { ArtScene } from '../../arts/director';
import type { KirinBlocking } from '../../arts/kirinBlocking';
import { KIRIN as K } from '../../arts/kirinScore';
import { fade } from './flight';

const ribbonVert = /* glsl */ `
attribute float aLife;
varying vec2 vUV;
varying float vLife;
void main(){vUV=uv;vLife=aLife;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const ribbonFrag = /* glsl */ `
varying vec2 vUV;
varying float vLife;
void main(){
  float v=vUV.y, u=vUV.x;
  float grain=sin(floor(u*38.)*7.83+floor(v*23.)*12.87);
  float outer=smoothstep(.03,.29,v)*smoothstep(-.02,.10,u*(1.-.3*grain));
  float edge=exp(-abs(v-.956)*28.5)*(.83+.17*grain);
  float steel=exp(-24.*abs(v-.72+.064*sin(13.*u+5.*v)))*smoothstep(.06,.53,u);
  float wake=exp(-18.*abs(v-.47-.12*sin(u*8.)))*smoothstep(-.3,.93,grain);
  vec3 c=mix(vec3(.012,.002,.023),vec3(.77,.22,1.28),smoothstep(.54,.93,v));
  c+=edge*vec3(2.21,1.81,2.6)+steel*vec3(.66,1.08,1.77)+wake*vec3(.48,.099,.76);
  float a=outer*vLife*(.56+.36*edge+.11*steel);
  if(a<.008) discard;
  gl_FragColor=vec4(c,a);
}`;
const seamVert = /* glsl */ `
varying vec2 vUV;
void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const seamFrag = /* glsl */ `
varying vec2 vUV;
uniform float uAge;
void main(){
  vec2 p=vUV*2.-1.;
  float t=uAge, x=abs(p.x), y=p.y;
  float teeth=sin(p.x*33.+sin(p.x*9.)*2.57-t*4.5)*.085 + sin(p.x*88.+t*9.)*.024;
  float split=smoothstep(.027,.21,t)*.65;
  float f=(1.-smoothstep(.65,1.,x));
  float spread=(.16+.26*f)*smoothstep(.016,.18,t);
  float lint=sin(p.x*43.-23.*y+t*21.)*sin(y*23.+p.x*15.7);
  float lip0=abs(y-teeth-split*f*.94);
  float lip1=abs(y-teeth+split*f*.81);
  float rims=exp(-22.*min(lip0,lip1));
  float black=1.-smoothstep(spread,spread+.12,abs(y-teeth)+.077*lint);
  float flakes = smoothstep(.63,.94,lint)*(exp(-6.*lip0)+exp(-6.*lip1))*.36;
  float line=exp(-abs(y-teeth*.16)*17.)*(1.-smoothstep(.040,.111,t));
  vec3 c=mix(vec3(.011,.002,.022),vec3(.52,.089,.75),rims*(.76+.23*lint));
  c+=line*vec3(3.14,2.91,3.94)+flakes*vec3(.42,.071,.51);
  float a=f*(1.-smoothstep(.205,.53,t))*max(black*.93,max(rims*.74,max(line,flakes)));
  if(a<.015) discard;
  gl_FragColor=vec4(c,a);
}`;

/** Ribbon sampled from the real blade transforms, plus the scorched cut left
 * behind in world space. Kept as geometry so the same lens and Nhẹ render it. */
export class KirinEdge {
  readonly root = new THREE.Group();
  private readonly trail: THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private readonly seam = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    vertexShader:seamVert,fragmentShader:seamFrag,uniforms:{uAge:{value:0}},transparent:true,depthWrite:false,
    side:THREE.DoubleSide,forceSinglePass:true,fog:false,
  }));
  private readonly samples = Array.from({length:29},()=>({ time:-1, grip:new THREE.Vector3(), tip:new THREE.Vector3() }));
  private readonly cap = this.samples.length;
  private readonly pos = new Float32Array(this.cap*6);
  private readonly age = new Float32Array(this.cap*2);
  private readonly axis = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly face = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private count = 0;
  private next = 0;
  private marked = false;
  private last = -1;

  constructor(private readonly s: ArtScene, private readonly b: KirinBlocking) {
    const g = new THREE.BufferGeometry(), uv = new Float32Array(this.cap*4), indices: number[] = [];
    for(let i=0;i<this.cap;i++) {
      uv.set([1-i/(this.cap-1),0,1-i/(this.cap-1),1],i*4);
      if(i) {const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
    }
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLife',new THREE.BufferAttribute(this.age,1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(indices);
    g.setDrawRange(0,0);
    this.trail=new THREE.Mesh(g,new THREE.ShaderMaterial({
      vertexShader:ribbonVert,fragmentShader:ribbonFrag,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,fog:false,
    }));
    this.trail.name='kirin-steel-ribbon';this.trail.frustumCulled=false;this.trail.renderOrder=17;
    this.seam.name='kirin-black-seam';this.seam.renderOrder=18;
    this.root.name='kirin-edge';
    this.root.add(this.trail,this.seam);
    this.trail.visible = this.seam.visible = false;
  }

  mark() {
    const {s,seam}=this;
    this.marked=true; seam.position.copy(this.b.cut).addScaledVector(s.right,-.30);
    this.axis.copy(s.fwd).addScaledVector(s.right,-.15).setY(.035).normalize();
    this.face.crossVectors(this.axis,this.up.set(0,1,0)).normalize();
    this.up.crossVectors(this.face,this.axis);
    seam.quaternion.setFromRotationMatrix(this.matrix.makeBasis(this.axis,this.up,this.face));
  }

  update(t: number) {
    const { next, samples, cap, trail, seam } = this;
    const hitAge = t - K.finish;
    if (t >= K.draw && t < K.cross+.048 && (t-this.last >= .009 || (this.last<K.finish && t>=K.finish))) {
      this.last=t;
      const sample = samples[next];
      sample.time=t;
      this.b.blade.base.getWorldPosition(sample.grip);
      this.b.blade.tip.getWorldPosition(sample.tip);
      const extension = .09*fade(K.wind,K.finish,t);
      sample.tip.addScaledVector(this.axis.copy(sample.tip).sub(sample.grip),extension);
      this.next=(next+1)%cap;this.count=Math.min(cap,this.count+1);
    }
    const n=this.count;
    trail.visible=n>1 && hitAge<.49;
    if(trail.visible){
      for(let i=0;i<n;i++){
        const p=samples[(this.next-1-i+cap)%cap];
        p.grip.toArray(this.pos,i*6);p.tip.toArray(this.pos,i*6+3);
        const a=(1-fade(.023,.30,t-p.time))*(.24+.76*fade(K.wind-.045,K.finish-.035,p.time));
        this.age[i*2]=this.age[i*2+1]=a;
      }
      trail.geometry.getAttribute('position').needsUpdate=true; trail.geometry.getAttribute('aLife').needsUpdate=true;
      trail.geometry.setDrawRange(0,(n-1)*6);
    }
    seam.visible=this.marked && hitAge>=0 && hitAge<.34;
    if(seam.visible){
      seam.material.uniforms.uAge.value=hitAge;
      seam.scale.set(2.81+1.73*fade(0,.16,hitAge),.127+.14*fade(.012,.18,hitAge),1);
    }
  }
}
