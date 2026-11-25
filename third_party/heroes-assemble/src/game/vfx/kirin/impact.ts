import * as THREE from 'three';
import { fxRandom } from '../fxRandom';
import { fade, KIRIN_FLOOR } from './flight';
import { DischargeBatch } from '../discharge';
import { pressureWave } from './accents';

const V = () => new THREE.Vector3();
const G = 2.399963;
const strike = (age: number, peak: number, end: number) => fade(0, peak, age) * (1 - fade(peak, end, age));

interface Rock { angle: number; radius: number; rise: number; speed: number; size: number; spin: number; lag: number }

/** No opaque plasma envelope. A short contact snap feeds a tree of white-hot
 * channels at ground entry; two expansions have gaps so the sinking body reads
 * THROUGH the discharge. Only the electrical tree lights the ground. */
export class KirinImpact {
  readonly root = new THREE.Group();
  private readonly rim = pressureWave();
  private readonly arcs: DischargeBatch;
  private readonly chunks: THREE.InstancedMesh;
  private readonly rocks: Rock[];
  private readonly a=V(); private readonly b=V(); private readonly p=V(); private readonly sc=V();
  private readonly spin=new THREE.Quaternion();
  private readonly euler=new THREE.Euler();
  private readonly transform=new THREE.Matrix4();
  span=0;

  constructor(private readonly contact: THREE.Vector3, private readonly floor: THREE.Vector3, private readonly full: boolean) {
    this.root.name = 'kirin-impact';
    this.rim.position.copy(floor).add(new THREE.Vector3(0,.023,0));
    this.rim.scale.setScalar(19.8);
    this.arcs = new DischargeBatch(0x2692ff,0xf4ffff,full ? 3860 : 2340,KIRIN_FLOOR-.047);
    this.arcs.mesh.name='kirin-impact-forks';
    const random=fxRandom(0x912bec1), n=full ? 46 : 27;
    this.rocks = Array.from({length:n},(_,i)=>({
      angle:i*G+random()*.3, radius:.25+random()*1.63,
      rise:3.0+random()*(i<9?13:7), speed:5.0+random()*12.5,
      size:.13+random()*(i<5?.29:.14),spin:2.0+random()*8.7,lag:random()*.083,
    }));
    this.chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({
      roughness:.97,color:0x8b8a91,emissive:0x111018,emissiveIntensity:.27,flatShading:true,
    }),n);
    this.chunks.name='kirin-ballistic-stone'; this.chunks.frustumCulled=false;
    this.chunks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<n;i++) this.chunks.setColorAt(i,new THREE.Color().setRGB(.36+random()*.15,.37+random()*.19,.41+random()*.23));
    this.root.add(this.rim,this.arcs.mesh,this.chunks);
    this.root.visible=false;
  }

  update(age: number, groundAge: number) {
    const {root,contact,floor,arcs,rim,chunks,full}=this;
    root.visible=age>=0 && groundAge<1.07;
    this.span=0;
    if (!root.visible) return 0;
    arcs.begin();
    const touch = (1-fade(.026,.095,age)) * (groundAge < .05 ? 1 : 0);
    for(let i=0;i<5 && touch>.018;i++) {
      const a=i*G, r=1.5+fade(0,.07,age)*2.8;
      this.b.copy(contact).add(this.p.set(Math.cos(a)*r,.26+1.8*(i%3),Math.sin(a)*r));
      arcs.channel(contact,this.b,{depth:3,width:.21,rough:.28,amp:1.25*touch,heat:1,seed:791+i*37,branches:1});
    }
    // First bright fracture out along the floor, then a delayed, taller restrike
    // through the original anchor. A channel lives for more than one frame.
    const a = groundAge;
    const pulse0 = strike(a+.012,.061,.30);
    const pulse1 = strike(a-.105,.083,.39);
    const pulse2 = strike(a-.276,.098,.34);
    const grit = fade(.13,.28,a)*(1-fade(.39,.79,a));
    // The near white channels sell the blast before it reaches maximum span.
    // Dark gaps between their tips keep the action electrical, not a solid shell.
    for(let i=0;i<(full?11:7) && a>=0;i++) {
      const delay=i*.006, u=a-delay, surge= strike(u+.018,.061,.195)+.68*strike(u-.10,.060,.275);
      if(surge<.016) continue;
      const az=i*G+.19, f=fade(-.015,.152,u), r=.6+f*(1.65+.64*(i%4));
      this.a.copy(floor).add(this.p.set(-.09*Math.cos(az),.16+i*.051,-.095*Math.sin(az)));
      this.b.copy(floor).add(this.p.set(Math.cos(az)*r,.68+f*(1.10+(i%3)*1.0),Math.sin(az)*r));
      arcs.channel(this.a,this.b,{depth:3,rough:.38,width:.19+(i%3)*.084,amp:surge*(1.61+.30*Math.cos(i*2.4+u*42)),heat:1,
        seed:1701+i*79+Math.floor(Math.max(0,u)*16+i*.11)*619,branches:2});
    }
    const banks = full ? 19 : 12;
    for(let i=0;i<banks && a>=0;i++) {
      const high=i%3===1, lag=(i%4)*.017, u=a-lag;
      const lobe = strike(u+.012,.052,.295)*(high?.74:1) + strike(u-.12,.074,.305)*(high?1.18:.48) + strike(u-.239,.089,.32)*(high?.72:.28);
      const channel = Math.max(0, lobe) * (.76+.24*Math.cos(u*37+i*1.93));
      const carry = (i%3!==0 ? grit*.31 : grit*.10);
      if(channel+carry<.028) continue;
      const front=fade(-.014,.186,u), radius=(1.5+front*(high?5.4:10.4))*(.86+(i%5)*.067);
      const angle=i*G+.07*Math.floor(Math.max(0,u)*15);
      this.a.copy(floor).setY(floor.y+.115+(i%4)*.14);
      this.b.copy(floor).add(this.p.set(Math.cos(angle)*radius,high ? .78+front*(3.6+(i%5)*1.1) : .055+Math.sin(i*7)**2*.67,Math.sin(angle)*radius));
      const cycle = Math.floor(Math.max(0,u)*13 + (i%7)*.13);
      arcs.channel(this.a,this.b,{depth:high?4:3,rough:high?.26:.19,width:(high?.41:.34)-.036*(i%3),amp:1.99*channel+carry,heat:.99,
        seed:411+i*37+cycle*517,branches:full ? 3 : 2,light:x=>.43+.57*fade(-.18,.16,front*1.98-x)});
      this.span=Math.max(this.span,radius*2);
    }
    // Under the big leaders sit fast, thin root veins and a second vertical
    // fan following the last coil. The ground never becomes a filled disc.
    for(let i=0;i<(full?12:7) && a>=.045 && a<.85;i++) {
      const ang=i*G+.42, reach=(1.8+.59*(i%6))*fade(.02,.28,a);
      const charge=(.35*pulse0+.45*pulse1+.61*pulse2+.38*grit)*(.74+.26*Math.cos(a*49+i*2.4));
      this.a.copy(floor).add(this.p.set(Math.cos(ang)*.21,.11,Math.sin(ang)*.21));
      this.b.copy(floor).add(this.p.set(Math.cos(ang)*reach,.13+.101*(i%3),Math.sin(ang)*reach));
      arcs.channel(this.a,this.b,{depth:3,width:.102,amp:charge*1.34,rough:.14,seed:913+i*43+Math.floor(a*18)*181,heat:.9,branches:2});
    }
    for(let i=0;i<(full?5:3) && pulse2>.025;i++) {
      const ang=i*G+.6, lift=fade(.263,.443,a), r=(2.58+i*.63)*lift;
      this.a.copy(floor).setY(.4);
      this.b.copy(floor).add(this.p.set(Math.cos(ang)*r,1.8+lift*(3.5+.94*i),Math.sin(ang)*r));
      arcs.channel(this.a,this.b,{depth:4,width:.22+.042*(i%3),amp:pulse2*(1.10+.32*Math.cos(a*40+i)),rough:.23,
        seed:871+i*19+Math.floor(a*13)*121,heat:1,branches:full?3:2});
    }
    arcs.end();
    rim.visible=a>=0 && a<.64;
    rim.material.uniforms.uT.value=THREE.MathUtils.clamp(a/.60,0,1);
    rim.material.uniforms.uAlpha.value=.40*pulse0+.18*pulse1+.11*pulse2;
    chunks.visible=a>=0 && a<.77;
    if(chunks.visible) for(let i=0;i<this.rocks.length;i++) {
      const d=this.rocks[i], t=a-d.lag;
      const r=d.radius+Math.max(0,t)*d.speed, h=.14+d.rise*t-17*t*t;
      this.p.copy(floor).add(this.a.set(Math.cos(d.angle)*r,Math.max(.06,h),Math.sin(d.angle)*r));
      this.spin.setFromEuler(this.euler.set(t*d.spin,d.angle+t*2.1,t*3.61));
      const k=t<0 ? 0 : d.size*(1-fade(.35,.77,a));
      this.transform.compose(this.p,this.spin,this.sc.set(k,k*.63,k*.81));
      chunks.setMatrixAt(i,this.transform);
    }
    if(chunks.visible) chunks.instanceMatrix.needsUpdate=true;
    return .49*touch + pulse0*.83 + pulse1*.72 + pulse2*.45 + grit*.14;
  }
}
