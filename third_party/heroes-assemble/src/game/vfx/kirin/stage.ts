import * as THREE from 'three';
import type { ArtScene } from '../../arts/director';
import type { KirinBlocking } from '../../arts/kirinBlocking';
import { KIRIN as K } from '../../arts/kirinScore';
import type { SasukeModel } from '../../sasukeModel';
import { corona, mangekyo } from './accents';
import { DischargeBatch } from '../discharge';
import { KirinCoda } from './coda';
import { KirinEdge } from './edge';
import { KirinImpact } from './impact';
import { fade, flightFrame, HEAD_SCALE, KIRIN_FLOOR, KirinFlight, KIRIN_CONTACT, KIRIN_FORM, KIRIN_LENGTH, KIRIN_RELEASE } from './flight';
import { KirinSculpt, ribGuard } from './shape';
import { stormBanks } from './weather';

const V=()=>new THREE.Vector3();
const TAU=Math.PI*2;
const sideRails: [number,number,number][][] = [
  [[.25,.41,2.12],[.56,.46,1.74],[.51,.49,1.22],[.83,.53,.62],[1.08,.66,.02],[1.22,.65,-.63],[1.35,.47,-1.15]],
  [[.65,.64,-.64],[.84,1.14,-1.08],[1.14,1.51,-1.65],[1.28,1.86,-2.28],[1.09,2.40,-2.98]],
  [[.74,-.13,.70],[1.06,-.22,.20],[1.17,-.20,-.62],[1.53,-.07,-1.70]],
];

export const eyeSocket=(s:ArtScene, out=V()) => (s.c.m as SasukeModel).eyeR.localToWorld(out.set(0,0,.021));
const palm= (s:ArtScene,out=V()) => (s.c.m as SasukeModel).chidoriHand.getWorldPosition(out);
const style = (t: number, lead: number, peak: number, tail: number) => fade(lead,peak,t)*(1-fade(peak,tail,t));

/** Telegraph only: all the opponent sees before the capture gate is a crackle on the left hand
 * and the original dodgeable ground marker. No early strike on a victim that can still escape. */
export function kirinTell(s: ArtScene) {
  if (s.g.headless) return;
  const wire=new DischargeBatch(0x428cff,0xe2f4ff,190);
  const orb=corona(), group=new THREE.Group();
  group.name='kirin-windup'; group.add(wire.mesh,orb);
  const T=.34, light=V(), edge=V();
  s.vfx.attach(group,T,(k)=>{
    const t=(1-k)*T, ramp=style(t,0,.082,.31);
    palm(s,light); orb.position.copy(light);orb.quaternion.copy(s.g.camera.quaternion);orb.scale.setScalar(.48+ramp*.06);
    orb.material.uniforms.uAlpha.value=ramp*.64;
    wire.begin();
    for(let i=0;i<(s.full?5:3);i++){
      const a=t*8.1+i*TAU/5;
      edge.copy(light).addScaledVector(s.right,Math.cos(a)*(.21+.028*i)).addScaledVector(s.fwd,Math.sin(a)*.31);edge.y+=Math.sin(a*2.1)*.20;
      wire.channel(light,edge,{depth:2,width:.032,rough:.37,amp:ramp*.66,heat:.92,seed:113+i});
    }
    wire.end();
  });
}

/** Assets are allocated once per successful R. Phase, pose and RNG for combat stay in ArtDirector. */
export class KirinStage {
  readonly group=new THREE.Group();
  readonly flight: KirinFlight;
  private readonly sky: ReturnType<typeof stormBanks>;
  private readonly dragon: KirinSculpt;
  private readonly guard: ReturnType<typeof ribGuard>;
  readonly impact: KirinImpact;
  readonly coda: KirinCoda;
  readonly edge?: KirinEdge;
  private readonly key = new THREE.PointLight(0xa8cef9,0,10,1.45);
  private readonly rim = new THREE.PointLight(0xa4bfff,0,6.5,1.5);
  private readonly eye=mangekyo();
  private readonly hot=corona();
  private readonly skyArcs=new DischargeBatch(0x527fff,0xb0dcff,320);
  private readonly wire:DischargeBatch;
  private readonly f=flightFrame();
  private readonly points=Array.from({length:33},V);
  private readonly a=V(); private readonly b=V(); private readonly p=V(); private readonly lamp=V();
  private readonly ground:THREE.Vector3;
  private readonly full:boolean;

  constructor(private readonly s: ArtScene, flight: KirinFlight, private readonly blocking: KirinBlocking) {
    this.full=s.full; this.ground=flight.ground; this.flight=flight;
    this.sky=stormBanks(s.origin,s.fwd,s.right,s.full);
    this.dragon=new KirinSculpt(s.full); this.guard=ribGuard(s.full); 
    this.wire=new DischargeBatch(0x479fff,0xe7f8ff,s.full?1900:1120,KIRIN_FLOOR-.026);
    this.skyArcs.mesh.name='kirin-storm-flashes';
    this.skyArcs.mesh.renderOrder=4;
    this.impact=new KirinImpact(flight.contact,this.ground,s.full);
    this.coda=new KirinCoda(s,blocking,this.ground);
    if(blocking.ending==='crosscut') this.edge=new KirinEdge(s,blocking);
    this.group.name='kirin-stage';
    this.group.add(this.sky.root,this.skyArcs.mesh,this.dragon.group,this.guard.group,this.impact.root,this.coda.root,this.eye,this.hot,this.wire.mesh,this.key,this.rim);
    if(this.edge) this.group.add(this.edge.root);
    s.vfx.attach(this.group,s.def.dur+.38,()=>{});
    // FX releases meshes (including instanced buffers), geometry and materials.
    // The cloud's shader texture is not owned by the material.
    s.onExit(()=>this.sky.dispose());
  }

  get floor() { return this.ground; }

  update(t: number) {
    const s=this.s, distance=this.flight.headDistance(t);
    const storm=fade(.09,K.sky,t)*(1-fade(K.return,K.end-.05,t));
    const charge=style(t,.76,2.31,3.12);
    const groundAge=t-this.flight.touchdown, tail=t-K.contact;
    const burst=this.impact.update(tail,groundAge);
    this.flight.frame(distance,this.f);
    this.lamp.copy(this.f.p);
    if(t>=K.contact) this.lamp.copy(this.ground).setY(1);
    const skyPulse=style(t,.86,1.13,1.64)*.44+style(t,1.82,2.12,2.55)*.58;
    this.sky.update(t,storm,this.lamp,.1*storm+charge*.53+skyPulse+burst*.43);
    // Nothing fades at the muzzle hit. The last ring is already underground
    // when the sculpt is hidden; floor depth trims the travelling geometry.
    const opacity=t<this.flight.submerged ? fade(KIRIN_FORM,1.26,t) : 0;
    this.dragon.update(this.flight,t,distance,opacity,charge);
    const guardian=fade(.34,1.02,t)*(1-fade(K.contact+.15,K.aftermath-.02,t));
    const g=this.guard;
    g.group.visible=guardian>.006;
    if(g.group.visible){
      g.group.position.copy(s.c.pos).addScaledVector(s.fwd,-.38);
      g.group.rotation.y=s.c.root.rotation.y;
      g.group.scale.setScalar(1.04+.04*Math.sin(t*3.1)+.16*style(t,K.release-.19,K.release-.04,K.contact));
      g.group.rotation.z=.16*style(t,K.contact+.07,K.contact+.22,K.aftermath);
      for (const m of g.mats) {
        m.uniforms.uT.value=t;
        m.uniforms.uBuild.value=1.15*fade(.42,1.11,t);
        m.uniforms.uAlpha.value=guardian*1.07;
        m.uniforms.uPulse.value=.24+burst*.69;
      }
    }
    const ending=this.blocking.ending;
    const eyeEnd=ending==='seal' ? style(t,K.wind-.090,K.wind+.101,K.finish+.043) : ending==='crosscut' ? style(t,K.portrait-.02,K.portrait+.195,K.return-.15)*.81 : 0;
    const sight=fade(.055,.21,t)*(1-fade(K.guard-.06,K.guard+.14,t))+eyeEnd;
    this.eye.visible=sight>.006;
    if(this.eye.visible){
      eyeSocket(s,this.eye.position);(s.c.m as SasukeModel).eyeR.getWorldQuaternion(this.eye.quaternion);
      this.eye.scale.setScalar(eyeEnd>0 ? .127 : .154+.014*fade(.26,.55,t));
      this.eye.material.uniforms.uT.value=t;this.eye.material.uniforms.uAlpha.value=sight;
    }
    this.edge?.update(t);
    this.coda.update(t);
    const isStrike=t>=K.contact && t<K.aftermath, isCoda=t>=K.aftermath;
    const hero=ending==='crosscut' && t>=K.portrait;
    this.key.color.setHex(hero ? 0xd7e2ff : ending==='seal' && isCoda ? 0xb9a2fa : isStrike ? 0xb5e2ff : 0xb0c8ff);
    this.key.position.copy(isStrike ? this.ground : s.c.pos);
    if(!isStrike) this.key.position.addScaledVector(s.right,-1.84).addScaledVector(s.fwd,1.95);
    this.key.position.y+=isStrike ? 1.85 : 2.38;
    this.key.distance=isStrike ? 23.2 : 9.85;
    this.key.intensity=t<K.contact ? storm*(3.7+3.6*charge)
      : isStrike ? 4.0+44*burst
      : (hero ? 18.0 : ending==='seal' ? 16 : 13.8)*(1-fade(K.return,K.end,t));
    this.rim.position.copy(s.c.pos).addScaledVector(s.right,1.45).addScaledVector(s.fwd,-1.13).setY(2.25);
    this.rim.intensity=hero ? 13*(1-fade(K.return,K.end,t)) : 0;
    const zap=fade(.37,.74,t)*(1-fade(.86,1.19,t));
    this.hot.visible=zap>.007;
    if(this.hot.visible){
      palm(s,this.hot.position);this.hot.scale.setScalar(.52+zap*.19);
      this.hot.quaternion.copy(s.g.camera.quaternion);
      this.hot.material.uniforms.uAlpha.value=zap*.78;
      this.hot.material.uniforms.uHot.value=charge;
    }
    this.skyArcs.begin();
    if(skyPulse>.018){
      const f=s.origin, a=this.a.copy(f).addScaledVector(s.fwd,-17).addScaledVector(s.right,10.4).setY(25.5);
      const b=this.b.copy(f).addScaledVector(s.fwd, 4).addScaledVector(s.right,9.7).setY(24.15);
      const phase=t<1.77?1:2;
      this.skyArcs.channel(a,b,{depth:4,rough:.15,width:.15,amp:skyPulse*1.02,heat:.85,branches:this.full?5:3,seed:918+phase*72,light:u=>.15+.85*fade(u-.1,u+.1,skyPulse*3.2)});
    }
    this.skyArcs.end();

    this.wire.begin();
    if(zap>.01)this.palmCharge(t,zap);
    if(t>K.leader-.03&&t<K.leader+.42){
      const leader=fade(K.leader-.03,K.leader+.21,t), linger=1-fade(K.leader+.19,K.leader+.42,t);
      palm(s,this.a); this.flight.point(this.flight.headDistance(1.04)-3.8,this.b);
      this.wire.channel(this.a,this.b,{depth:5,rough:.10,width:.095,amp:linger*.72,heat:.75,branches:this.full?4:2,seed:9436,
        light:u=>fade(-.08,.065,leader-u)*(.32+.68*style(leader-u,-.10,0,.35))});
    }
    if(opacity>.005) this.dragonCharge(t,distance,opacity,charge);
    this.wire.end();
  }

  private palmCharge(t:number,k:number){
    palm(this.s,this.a);
    const count=this.full?7:5;
    for(let i=0;i<count;i++){
      const a=t*(5.0+i*.19)+i*TAU/count,r=.22+(.31+.12*Math.sin(i*2.61))*k;
      this.b.copy(this.a).addScaledVector(this.s.right,Math.cos(a)*r).addScaledVector(this.s.fwd,Math.sin(a)*r);this.b.y+=Math.sin(a*2.18)*r;
      this.wire.channel(this.a,this.b,{depth:2,rough:.40,width:.047,amp:k*(.65+.29*Math.sin(t*18.1+i*3)),heat:.91,branches:i%3===0?1:0,seed:651+i*8});
    }
  }

  private dragonCharge(t:number,d:number,k:number,power:number){
    const {points,flight,f,wire}=this;
    const head=this.dragon.head.sculpt;
    const toWorld=(x:number,y:number,z:number,out:THREE.Vector3)=>out.set(x,y,z).multiplyScalar(HEAD_SCALE).applyQuaternion(head.quaternion).add(head.position);
    // Plasma filaments hug the tapered surface, with lightning trees rooted in those filaments.
    const lanes=this.full?5:4,count=this.full?30:23;
    const extent=.11+.89*fade(1.01,1.65,t);
    const lumen=k*(.75+power*.34);
    // A conducting core overtakes the body surface at charge peaks. The bright head and
    // weak tail share a flow, but seeing through the dark outer membrane is still important.
    for(let j=0;j<count;j++){
      const u=j/(count-1)*extent;
      flight.frame(d-1.64-u*(KIRIN_LENGTH-1.82),f);
      const a=.42*Math.sin(j*1.55+t*7.4), b=.30*Math.sin(j*2.62-t*6.2);
      points[j].copy(f.p).addScaledVector(f.right,a*(1-u)).addScaledVector(f.up,.20+b*(1-u));
    }
    wire.strip(points,count,.35,lumen*.99,.94,.85,u=>{
      const flow=.5+.5*Math.cos(t*12.3+u*25.2+2.1*Math.sin(u*14.));
      return (.15+.84*flow*flow)*(1-fade(.79,1,u));
    });
    for(let i=0;i<lanes;i++){
      const phase=i*TAU/lanes;
      for(let j=0;j<count;j++){
        const u=j/(count-1)*extent;
        flight.frame(d-.89-u*KIRIN_LENGTH,f);
        const a=phase+1.60*u+.30*Math.sin(u*13-t*4.28+i)+((j+i)%3-1)*.13;
        const r=(.105+1.07*Math.pow(1-u,.87))*(.93+.11*Math.sin(u*24+t*9.5+phase)+((j+i)%2)*.14);
        points[j].copy(f.p).addScaledVector(f.right,Math.cos(a)*r).addScaledVector(f.up,Math.sin(a)*r);
      }
      wire.strip(points,count,.080+(i%2)*.019,lumen,.79,.75,u=>.2+.72*Math.pow(.5+.5*Math.sin(u*28+t*12.3+phase*1.5),2));
      for(let j=0;j<(this.full?4:3);j++){
        const pulse=t*(5.1+j*.45)+i*.212+j*.299, cycle=Math.floor(pulse), beat=pulse-cycle;
        const amp=style(beat,.035,.20,.85)*lumen;
        const n=2+Math.floor((count-3)*((.15*i+.27*j+.07*cycle)%1));
        if(amp<.02 || n>=count-1)continue;
        const u=n/(count-1)*extent, a=phase+.92*u, r=(1-u)*(.92+1.35*power)+.20;
        flight.frame(d-1-u*KIRIN_LENGTH,f);
        this.a.copy(points[n]).addScaledVector(f.right,Math.cos(a)*r).addScaledVector(f.up,Math.sin(a)*r).addScaledVector(f.dir,-r*(.30+.58*(j%2)));
        wire.channel(points[n],this.a,{depth:3,rough:.29,amp:amp*.91,width:.097,heat:.90,branches:j<2?1:0,seed:8213+i*17+j*29+cycle*37});
      }
    }
    if (this.dragon.head.sculpt.visible) for(let j=0;j<2;j++){
      const s=2*j-1,line=this.dragon.head.whiskers[j];
      for(let i=0;i<line.length;i++){
        const [x,y,z]=line[i], w=i/(line.length-1);
        toWorld(x,y+Math.sin(.96*i-t*10.6+j)*w*.29,z+Math.sin(i*1.8-t*8.9)*w*.46,points[i]);
      }
      wire.strip(points,line.length,.112,lumen*(.88+(j?.10:0)),.85,.91,u=>.42+.58*fade(-.73,.55,Math.sin(u*5.5-t*8+j)));
      for(let i=0;i<sideRails.length;i++){
        const mark=sideRails[i];
        for(let n=0;n<mark.length;n++)toWorld(mark[n][0]*s,mark[n][1],mark[n][2],points[n]);
        wire.strip(points,mark.length,i===1?.093:.087,lumen*(.68+i*.06),.87,.84,u=>.44+.55*Math.pow(.5+.5*Math.cos(t*10.9-u*5+j+i),2));
      }
      toWorld(.95*s,.56,-.3,this.a);toWorld(2.0*s,1.65,-1.88,this.b);
      wire.channel(this.a,this.b,{depth:3,width:.06,rough:.24,amp:lumen*(.33+.60*style((t*6.7+j*.52)%1,.07,.28,.85)),heat:.85,branches:1,seed:2556+j+Math.floor(t*5)*7});
    }
    // Longer side branches burst outward in three authored beats. Their narrower twigs
    // share the same world-space tree; the trunk stays still through its return pulse.
    const beats=[[1.22,1.43,1.66],[1.91,2.12,2.37],[2.34,2.51,2.73]];
    for(let i=0;i<(this.full?3:2);i++){
      const [start,peak,end]=beats[i], a=style(t,start,peak,end)*lumen;
      if(a<.02)continue;
      flight.frame(d-(i===1?6.7:2.7+i*4.9),f);
      this.a.copy(f.p).addScaledVector(f.up,.92).addScaledVector(f.right,i===1?-.46:.57);
      this.b.copy(this.a).addScaledVector(this.s.right,i%2===0?3.6:-3.1).addScaledVector(this.s.fwd,i===1?-9.6:-6.6);
      this.b.y+=(i===1?5.6:4.3);
      const front=fade(start,peak,t);
      wire.channel(this.a,this.b,{depth:4,rough:.167,seed:8771+i*317,width:.165,amp:a*1.23,heat:.99,branches:this.full?3:2,
        light:u=>fade(-.125,.045,front-u)*(.52+.48*style(front-u,-.10,.10,.73))});
    }
    if(t>KIRIN_RELEASE && t<KIRIN_CONTACT){ // faint leaders ahead of the descending muzzle
      flight.frame(d,f);flight.muzzle(f,this.a);
      for(let i=0;i<3;i++){
        this.b.copy(this.a).lerp(flight.contact,.27+i*.20).addScaledVector(f.right,(i-1)*1.1);
        wire.channel(this.a,this.b,{depth:3,amp:.55*fade(K.release+.10,K.contact-.11,t),heat:.51,width:.056,rough:.19,branches:i===0?2:1,seed:821+i*28});
      }
    }
  }
}
