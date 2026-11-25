import * as THREE from 'three';
import type { ArtScene } from '../../arts/director';
import type { KirinBlocking } from '../../arts/kirinBlocking';
import { KIRIN as K } from '../../arts/kirinScore';
import type { SasukeModel } from '../../sasukeModel';
import { corona } from './accents';
import { KirinBlackFire } from './blackFire';
import { DischargeBatch } from '../discharge';
import { fade } from './flight';

const V = () => new THREE.Vector3();
const burst = (a: number, b: number, c: number, t: number) => fade(a,b,t)*(1-fade(b,c,t));

/** The finish materials are intentionally not interchangeable: a conducting
 * blade + interference behind it, living black fire, and a travelling return.
 * These layers follow the poses; HP only changes in the shared Art score. */
export class KirinCoda {
  readonly root = new THREE.Group();
  readonly lamp = new THREE.PointLight(0xa2c5ff,0,9.3,1.55);
  private readonly arcs: DischargeBatch;
  private readonly seal?: KirinBlackFire;
  private readonly palm?: ReturnType<typeof corona>;
  private readonly points = Array.from({length:25},V);
  private readonly a=V(); private readonly b=V(); private readonly c=V(); private readonly goal=V();
  private readonly grip=V(); private readonly base=V(); private readonly tip=V();
  private readonly full:boolean;

  constructor(private readonly s: ArtScene, private readonly block: KirinBlocking, private readonly scorch: THREE.Vector3) {
    const kind=block.ending;
    this.full=s.full;
    this.root.name='kirin-coda';
    this.arcs=new DischargeBatch(kind==='seal'?0x8967e9:kind==='return'?0x28a9ff:0x658cff,0xf5ffff,this.full?2110:1260,.065);
    this.arcs.mesh.name='kirin-aftercurrent';
    if(kind==='seal') {
      this.seal=new KirinBlackFire(this.full); this.root.add(this.seal.root);
    } else if(kind==='return') {
      this.palm=corona(); this.palm.name='kirin-palm-condensate'; this.palm.visible=false; this.root.add(this.palm);
    }
    this.root.add(this.arcs.mesh,this.lamp);
  }

  update(t:number) {
    const {s,block,arcs,lamp}=this, kind=block.ending, age=t-K.finish;
    const target=this.goal.copy(s.v.pos).setY(.172);
    lamp.intensity=0;
    arcs.begin();
    if(t>=K.aftermath && t<K.return) {
      const ground=burst(K.aftermath-.05,K.aftermath+.14,K.set+.13,t)*.58;
      if(ground>.025) this.scar(t,ground);
      if(kind==='crosscut') this.blade(t);
      if(kind==='return') this.returnStroke(t,target);
      const echo = burst(.016,.12,.25,age)*.96 + burst(.194,.259,.37,age)*1.20
        + burst(.292,.348,.47,age)*.72 + burst(.43,.53,.80,age)*.48;
      const charge=.18*burst(K.aftermath,K.approach+.18,K.finish,t);
      const p=kind==='seal'?charge*.81:echo+charge;
      if(p>.016) this.onVictim(t,p, target);
    }
    if(this.seal) {
      const burn=this.seal.update(s,t);
      lamp.color.setHex(0xe95bff);
      lamp.position.copy(s.v.pos).addScaledVector(s.right,-.78);
      lamp.position.y+=1.27;
      lamp.intensity+=burn*(20.8+9.8*burst(.02,.16,.39,age)+3.7*Math.sin(age*17));
    }
    arcs.end();
  }

  private scar(t:number,amp:number) {
    for(let i=0;i<(this.full?8:5);i++) {
      const w=i*2.39996, e=.67+.33*Math.cos(t*18.6+i*3.2), r=.79+.56*i;
      this.a.copy(this.scorch).add(this.b.set(Math.cos(w)*r,.11+(i%3)*.061,Math.sin(w)*r));
      this.arcs.channel(this.scorch,this.a,{depth:3,width:.051,amp:amp*e,rough:.25,heat:.71,branches:i%3===0?1:0,seed:562+i*79+Math.floor(t*12)*17});
    }
  }

  private blade(t:number) {
    const {s,arcs,block}=this;
    const charge=fade(K.draw,K.draw+.12,t)*(1-fade(K.finish+.012,K.finish+.181,t));
    if(charge<.016)return;
    block.blade.base.getWorldPosition(this.base); block.blade.tip.getWorldPosition(this.tip);
    const amp=charge*(.51+.29*Math.cos(31*t))+.78*burst(K.wind,K.finish,K.finish+.145,t);
    arcs.channel(this.base,this.tip,{depth:4,width:.108,amp,rough:.123,heat:1,branches:3,seed:291+Math.floor(t*25)});
    for(let i=0;i<(this.full?4:2);i++) {
      const u=(i+.45)/4.45;
      this.a.lerpVectors(this.base,this.tip,u);
      this.b.lerpVectors(this.base,this.tip,Math.min(1,u+.36)).addScaledVector(s.right,(i%2===0?-1:1)*(.17+.13*(i%3)));
      this.b.y+=.22*Math.sin(t*19+i*1.3);
      arcs.channel(this.a,this.b,{depth:3,width:.071,amp:amp*(.45+.15*Math.sin(i*4.5+t*36)),rough:.19,heat:.85,branches:1,seed:650+i*63});
    }
    if(t<K.set+.10) {
      this.c.copy(this.scorch).lerp(this.base,.18).setY(.16);
      arcs.channel(this.c,this.base,{depth:3,width:.086,amp:charge*(1-fade(K.set,K.set+.10,t))*1.03,rough:.24,heat:.92,branches:2,seed:522});
    }
  }

  private returnStroke(t:number,target:THREE.Vector3) {
    const {s,arcs,points}=this, age=t-K.finish;
    const palm=this.palm!, hand=(s.c.m as SasukeModel).chidoriHand.getWorldPosition(this.grip);
    const base=this.base.copy(hand).setY(.178);
    const collect=fade(K.approach+.070,K.set+.21,t)*(1-fade(K.wind+.06,K.finish+.11,t));
    const hold=burst(K.set+.022,K.cast,K.finish+.18,t);
    const pop=collect*.95+hold*.40;
    palm.visible=pop>.025;
    if(palm.visible) {
      palm.position.copy(hand); palm.quaternion.copy(s.g.camera.quaternion); palm.scale.setScalar(.78+.73*pop);
      palm.material.uniforms.uAlpha.value=pop*.90; palm.material.uniforms.uHot.value=.76;
    }
    if(collect>.018) {
      // Inflow curls towards the palm against the later outgoing direction.
      const head=fade(K.approach+.045,K.set+.12,t);
      for(let i=0;i<(this.full?5:3);i++) {
        this.a.copy(this.scorch).addScaledVector(s.right,(i-2)*.69).addScaledVector(s.fwd,.22*i).setY(.16+.075*(i%3));
        this.b.copy(hand).addScaledVector(s.right,(i%2?1:-1)*.08);
        arcs.channel(this.a,this.b,{depth:4,width:.089+(i%2)*.045,amp:collect*(i===0?.99:.66),rough:.22,heat:.99,branches:i>0?1:2,
          seed:817+i*231+Math.floor(t*13)*43,light:u=>.15+.85*fade(u-.26,u+.033,head)*(.47+.53*burst(u-.26,u,u+.52,head))});
      }
      for(let i=0;i<(this.full?12:7);i++) {
        const a=t*13.6+i*2.39996, r=.39+.62*hold+(i%3)*.13;
        this.a.copy(hand).addScaledVector(s.right,Math.cos(a)*r).addScaledVector(s.fwd,Math.sin(a)*r);
        this.a.y+=Math.sin(i*1.52+t*9.6)*r*.76;
        arcs.channel(hand,this.a,{depth:2,width:.078,amp:pop*(.5+.49*Math.cos(a*1.71)),rough:.40,
          heat:.98,branches:i%3===0?1:0,seed:771+i*29+Math.floor(t*22)*81});
      }
    }
    const front=fade(K.cast-.003,K.finish,t), tail=1-fade(.096,.43,age);
    if(t>=K.cast && tail>.018) {
      // Hot leading channel and cooler split paths, all clipping against the
      // same moving front. End of the leader and the damage cue coincide.
      arcs.channel(hand,base,{depth:3,width:.176,amp:1.48*front*tail,rough:.36,heat:1,branches:3,seed:229+Math.floor(t*15)});
      for(let j=0;j<(this.full?5:3);j++) {
        const lane=(j===0?0:j%2===1?1:-1)*(j<=2?.54:1.18);
        const head=Math.max(0,front-(j===0?0:(j%3+1)*.061)*(1-fade(0,.13,age)));
        const tread=Math.sin(t*21.1+j)*.15;
        for(let i=0;i<points.length;i++) {
          const u=i/(points.length-1);
          points[i].lerpVectors(base,target,u).addScaledVector(s.right,
            (lane+.267*Math.sin(u*(18.3+2*j)+j*1.83)+(.09+tread)*Math.cos(u*39.2))*Math.sin(Math.PI*u));
          points[i].y+=.031*Math.sin(u*54.1+j);
        }
        arcs.strip(points,points.length,.22-.030*j,1.49*tail*(j===0?1:.67),j===0?1:.79,.20,
          u=>fade(-.13,.012,head-u)*(.32+.67*burst(u-.23,u+.06,u+.98,head)));
        if(j>1)continue;
        for(let i=1;i<points.length-1;i+=this.full?2:4) {
          const u=i/(points.length-1), lag=(i%3)*.043, wave=burst(u-.18,u+.046,u+.50,head)*tail;
          this.a.copy(points[i]).addScaledVector(s.right,(j%2?1:-1)*(1.12+(i%5)*.24)).addScaledVector(s.fwd,.9+u*.57);
          this.a.y+=.19+(i%4)*.26;
          arcs.channel(points[i],this.a,{depth:2,width:.102,rough:.29,amp:wave*(.58+.56*Math.cos(t*30.1+i*lag)),heat:.92,branches:i%3===1?1:0,
            seed:411+i*29+j*313+Math.floor(t*16)*17});
        }
      }
    }
    this.lamp.color.setHex(0x62c4ff);
    this.lamp.position.copy(hand); this.lamp.intensity=14.8*pop+10.0*front*tail;
  }

  private onVictim(t:number,intensity:number,ground:THREE.Vector3) {
    const {s,arcs}=this, {j}=s.v.rig, kind=this.block.ending;
    const age=t-K.finish, strong=kind==='return' ? 1.43 : kind==='crosscut' ? 1.16 : .71;
    const pulse=intensity*strong, cells=[j.elbowL,j.elbowR,j.head,j.kneeL,j.handR,j.kneeR,j.handL,j.hips];
    j.chest.getWorldPosition(this.c);
    for(let i=0;i<(this.full?8:5);i++) {
      cells[i].getWorldPosition(this.b);
      this.b.y+=(i%2===0?.06:.24)*(1+intensity);
      const co=.67+.33*Math.cos(t*38+i*1.88);
      arcs.channel(this.c,this.b,{depth:3,width:.055+(i%3)*.019,amp:pulse*co*(kind==='return'?.87:1),rough:.34,heat:.97,
        branches:i%3===0?2:1,seed:243+i*13+Math.floor(t*22+i*.13)*171});
    }
    const jolt=(kind==='return'?burst(-.018,.081,.34,age)*1.28:0)+burst(.16,.244,.377,age)*.72;
    for(let i=0;i<(this.full?9:6) && jolt>.04;i++) {
      const a=i*2.39996, r=(.6+(i%5)*.25)*(kind==='return'?1.63:1);
      this.a.copy(ground).addScaledVector(s.right,Math.cos(a)*r).addScaledVector(s.fwd,Math.sin(a)*r);
      if(i%3===1)this.a.y+=1.1;
      const amp=jolt*(.66+.32*Math.sin(t*27+i*3.4));
      arcs.channel(i%3===0 ? ground : this.c,this.a,{depth:3,width:.107,rough:.32,amp,heat:.95,branches:2,seed:559+i*29+Math.floor(t*15)*133});
    }
    if(kind!=='seal' && (pulse>.24||kind==='crosscut')) {
      this.lamp.color.setHex(kind==='return'?0x7dd8ff:0x9ab1ff);
      this.lamp.position.copy(this.c).addScaledVector(s.right,-.14);
      this.lamp.intensity+=9.2*pulse+11.5*jolt;
    }
  }
}
