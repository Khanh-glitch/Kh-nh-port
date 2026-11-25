import * as THREE from 'three';
import type { ArtScene } from '../../arts/director';
import { KIRIN as K } from '../../arts/kirinScore';
import { fxRandom } from '../fxRandom';
import { fade } from './flight';

const hash = /* glsl */ `
float hash(vec2 p){ p=fract(p*vec2(.1031,.1267)); p+=dot(p,p.yx+19.19); return fract(p.x*p.y); }
float noise2(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}`;
const flameVS = /* glsl */ `
attribute vec3 aTongue; // seed, base opacity, crest tint
varying vec2 vUV; varying vec3 vTongue;
void main(){vUV=uv;vTongue=aTongue;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const flameFS = /* glsl */ `
uniform float uT,uHeat;
varying vec2 vUV; varying vec3 vTongue;
${hash}
void main(){
  float seed=vTongue.x, t=uT;
  float y=vUV.y;
  float lift=y/(.86+.10*sin(t*7.+seed*21.));
  float body=pow(max(0.,1.-lift),.60);
  vec2 p=vec2(vUV.x*5.3+seed*71., y*6.1-t*8.65);
  float turb=.64*noise2(p)+.25*noise2(p*2.37+vec2(t*.81,-t*2.))+ .11*noise2(p*5.1);
  float wind=.14*sin(t*4.4+y*6.9+seed*17.)+.31*sin(t*2.25+y*3.8+seed*18.0)+.19;
  float x=vUV.x*2.-1.-wind*y*(.60+y);
  float fork=smoothstep(.29,.82,y)*noise2(vec2(y*7.1-t*7.,seed*26.));
  float edgeRoll=noise2(vec2(y*13.6-t*11.,seed*89.+x*1.08));
  float h=(.64+.10*cos(seed*26.+t*4.))*body-abs(x)+(turb-.43)*(.64+.53*y);
  h+=(edgeRoll-.52)*(.36+.23*y)-fork*exp(-abs(x+.114)*11.)*.45;
  float aa=clamp(fwidth(h)*.61,.014,.071);
  float feather=smoothstep(-aa,aa,h)*(1.-smoothstep(.92,1.045,lift));
  float band=.054+.073*turb+.027*sin(p.y*2.+seed*3.);
  float rim=1.-smoothstep(band,band+.079,h);
  float sheet=pow(max(0.,1.-abs(h-band-.12)*7.8),2.)*smoothstep(.37,.77,turb);
  float ripples=noise2(vec2(x*7.9+seed*21.,y*12.6-t*11.8));
  float teeth=smoothstep(.62,.90,.67*ripples+.33*turb)*(1.-smoothstep(.032,.135,abs(h-.079)));
  float boil=smoothstep(.67,.93,.58*ripples+.42*edgeRoll)*smoothstep(.06,.38,y)*(1.-smoothstep(.53,.93,y));
  float rimHeat=clamp(.85*rim+.39*sheet+.18*boil,0.,1.)*(.46+turb*1.14);
  vec3 cold=mix(vec3(.014,.003,.031),vec3(.062,.006,.119),turb*turb);
  vec3 hot=mix(vec3(1.22,.038,2.92),vec3(3.65,.21,2.47),vTongue.z);
  vec3 col=mix(cold,hot,clamp(rimHeat,0.,1.)*(.57+.43*uHeat));
  col+=vec3(2.67,.56,2.12)*teeth*(.23+.77*uHeat)+vec3(.96,.041,1.48)*exp(-y*8.4)*turb;
  float a=feather*vTongue.y*smoothstep(0.,.066,y)*(.89+.11*max(rim,sheet));
  if(a<.012)discard;
  gl_FragColor=vec4(col,a);
}`;
const floorVS = /* glsl */ `varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const floorFS = /* glsl */ `
uniform float uT,uHeat;varying vec2 vUV;
${hash}
void main(){
  vec2 p=vUV*2.-1.;float r=length(p);
  float m=1.-smoothstep(.35,1.,r+(noise2(p*8.3)-.5)*.16);
  if(m<.008) discard;
  float f=noise2(p*14.6)+.27*noise2(p*37.);
  float fault=exp(-43.*abs(f-.60))*(.35+.65*noise2(p*31.+uT*1.9));
  float seams=fault*smoothstep(.20,.68,noise2(p*12.6-vec2(uT*.8,uT*.3)));
  vec3 soot=vec3(.018,.001,.033);
  vec3 c=soot+vec3(1.91,.084,2.71)*(seams*.71+pow(m,3.)*.23)*uHeat;
  gl_FragColor=vec4(c,m*(.48+.24*seams)*uHeat);
}`;
const emberVS = /* glsl */ `
attribute float aEmber;
varying float vEmber;
void main(){vec4 p=modelViewMatrix*vec4(position,1.);vEmber=aEmber;
  gl_PointSize=clamp(17./max(1.,-p.z)*(.66+aEmber*.82),1.,5.7);
  gl_Position=projectionMatrix*p;
}`;
const emberFS = /* glsl */ `
varying float vEmber;
void main(){
  vec2 p=abs(gl_PointCoord*2.-1.);float edge=1.-smoothstep(.19,.91,p.x+p.y*.7);
  if(vEmber*edge<.03)discard;
  gl_FragColor=vec4(mix(vec3(.76,.065,1.81),vec3(2.63,.88,2.4),vEmber)*edge*vEmber,1.);
}`;

const up = new THREE.Vector3(0,1,0);
interface Flame { side: number; front: number; h: number; width: number; lag: number; seed: number; accent: number }

/** Victim-anchored amaterasu: a tall rear crown, torn opposing side tongues
 * and a scorched floor. The front is intentionally low so the acting survives.
 * All layered tongues are one draw; nothing calls the native burn/status hook. */
export class KirinBlackFire {
  readonly root = new THREE.Group();
  private readonly bank: THREE.InstancedMesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry,THREE.ShaderMaterial>;
  private readonly embers: THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private readonly strands: Flame[];
  private readonly a: Float32Array;
  private readonly sparks: { a: number; r: number; lag:number; time: number }[];
  private readonly at=new THREE.Vector3(); private readonly v=new THREE.Vector3(); private readonly scale=new THREE.Vector3();
  private readonly matrix=new THREE.Matrix4(); private readonly rotation=new THREE.Quaternion();

  constructor(full: boolean) {
    this.root.name='kirin-seal-fire';
    const R=fxRandom(0x6413d), count=full?32:20;
    this.strands=Array.from({length:count},(_,i)=>{
      const a=i*2.399963+R()*.42, r=(i%3===2?.69:1.24)+R()*.89, side=Math.cos(a)*r;
      const h=(.94+R()*1.2)*(side>.27?1.44:side>-.46?1.14:.70);
      return { side,front:Math.sin(a)*r,h,width:.36+R()*.34,lag:R()*.22,seed:R(),accent:R() };
    }).sort((a,b)=>b.side-a.side);
    const geo=new THREE.PlaneGeometry(2,1).translate(0,.5,0);
    this.a=new Float32Array(count*3);
    geo.setAttribute('aTongue',new THREE.InstancedBufferAttribute(this.a,3).setUsage(THREE.DynamicDrawUsage));
    this.bank=new THREE.InstancedMesh(geo,new THREE.ShaderMaterial({
      vertexShader:flameVS,fragmentShader:flameFS,uniforms:{uT:{value:0},uHeat:{value:0}},
      transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,fog:false,
    }),count);
    this.bank.name='kirin-kagutsuchi'; this.bank.renderOrder=13; this.bank.frustumCulled=false;
    this.bank.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.floor=new THREE.Mesh(new THREE.PlaneGeometry(6.5,6.5),new THREE.ShaderMaterial({
      vertexShader:floorVS, fragmentShader:floorFS, uniforms:{uT:{value:0},uHeat:{value:0}},
      transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    }));
    this.floor.rotation.x=-Math.PI/2;
    this.floor.renderOrder=11; this.floor.name='kirin-charred-roots';
    this.sparks=Array.from({length:full?61:34},(_,i)=>({ a:i*2.39996,r:.53+R()*1.72,lag:R()*.42,time:R()*.49 }));
    const emberGeo=new THREE.BufferGeometry();
    emberGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.sparks.length*3),3).setUsage(THREE.DynamicDrawUsage));
    emberGeo.setAttribute('aEmber',new THREE.BufferAttribute(new Float32Array(this.sparks.length),1).setUsage(THREE.DynamicDrawUsage));
    this.embers=new THREE.Points(emberGeo,new THREE.ShaderMaterial({vertexShader:emberVS,fragmentShader:emberFS,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.embers.frustumCulled=false;this.embers.renderOrder=14;
    this.root.add(this.floor,this.bank,this.embers);this.root.visible=false;
  }

  update(s: ArtScene, t: number) {
    const age=t-K.finish, dying=1-fade(.63,1.18,age);
    const full=s.finished ? (.64+.36*fade(0,.18,age))*dying : 0;
    const warm=.11*fade(K.wind,K.finish,t)*(1-fade(0,.06,age));
    this.root.visible=full+warm>.012;
    if(!this.root.visible)return 0;
    const dst=this.v.copy(s.v.pos).setY(.093);
    this.floor.position.copy(dst);
    this.floor.material.uniforms.uT.value=t;
    this.floor.material.uniforms.uHeat.value=.85*full+warm;
    const yaw=Math.atan2(s.fwd.x,s.fwd.z)-Math.PI*.5;
    for(let i=0;i<this.strands.length;i++) {
      const f=this.strands[i];
      const bloom=fade(-.026,.19,age-f.lag*.73);
      const spill=fade(.14,.59,age-f.lag);
      const phase=t*7.3+f.seed*27.;
      // From the flame camera, front centre is a window. Its current falls
      // sideways into the two crests; the far pocket can climb above the head.
      const window=f.side<.31 && Math.abs(f.front)<1.02;
      this.at.copy(dst).addScaledVector(s.right,f.side*(.72+spill*.41)+(window?.29:0))
        .addScaledVector(s.fwd,f.front*(.71+spill*.45)+(window?(f.front<0?-.70:.70):0));
      this.at.y+=f.side>.46 ? Math.min(.64,s.v.pos.y+.24)*(i%3===0?1:0) : 0;
      const breath=.89+.10*Math.sin(phase)+.061*Math.cos(phase*1.91);
      this.scale.set(f.width*(.72+.42*bloom+spill*.18),f.h*(.33+.99*bloom)*breath*(window?.64:1),.95);
      this.rotation.setFromAxisAngle(up,yaw+(f.seed-.5)*1.56);
      this.matrix.compose(this.at,this.rotation,this.scale);
      this.bank.setMatrixAt(i,this.matrix);
      this.a.set([f.seed,(.23+.63*bloom)*full*(window?.72:1)+warm*(.2+f.seed*.28),f.accent],i*3);
    }
    this.bank.instanceMatrix.needsUpdate=true;
    this.bank.geometry.getAttribute('aTongue').needsUpdate=true;
    this.bank.material.uniforms.uT.value=t;
    this.bank.material.uniforms.uHeat.value=full*.73+(1-fade(.09,.27,age))*.26;
    const p=this.embers.geometry.getAttribute('position'), w=this.embers.geometry.getAttribute('aEmber');
    for(let i=0;i<this.sparks.length;i++) {
      const f=this.sparks[i], u=Math.max(0,(age-f.lag+.014)%(f.time+.28)), rate=1.55+f.time*8.5;
      this.at.copy(dst).addScaledVector(s.right, Math.cos(f.a+u*1.4)*(f.r+u*2.5)).addScaledVector(s.fwd,Math.sin(f.a+u*1.4)*(f.r+u*2.5));
      this.at.y+=u*rate+.18;
      p.setXYZ(i,this.at.x,this.at.y,this.at.z);
      w.setX(i,(age>f.lag ? full : 0)*fade(0,.10,u)*(1-fade(f.time*.33+.10,f.time+.25,u)));
    }
    p.needsUpdate=w.needsUpdate=true;
    return full+warm*.4;
  }
}
