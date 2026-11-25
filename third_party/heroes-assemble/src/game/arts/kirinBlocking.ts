import * as THREE from 'three';
import { A_BACK_L, A_GUARD_L, A_GUARD_R, A_HIGH_L, L_CROUCH, L_LUNGE, L_STAND, L_STANCE, L_TUCK, L_WIDE, POSE_DOWN, merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { SasukeModel } from '../sasukeModel';
import { fade } from '../vfx/kirin/flight';
import { P, type ArtScene } from './director';
import { KIRIN as K, type KirinEnding } from './kirinScore';

const seal = merge(torso(-.15,.15), L_STANCE, A_GUARD_R, {
  armL:[-.76,-.22,.52], elbowL:[-1.17,0,0], handL:[.82,.11,0], head:[-.06,0,-.02],
});
const gather = merge(torso(.10,-.08), L_WIDE, A_HIGH_L, {
  armR:[.22,.10,-.31], elbowR:[-.33,0,0], handR:[1.19,0,0], head:[-.42,.08,.04],
});
const command = merge(torso(-.22,.60,-.12), L_LUNGE, A_GUARD_R, {
  armL:[-1.57,-.13,.30], elbowL:[-.10,0,0], handL:[.94,0,.16], head:[-.35,0,-.09],
});
const brace = merge(torso(.28,.46,-.22), L_CROUCH, A_GUARD_R, {
  armL:[-1.68,-.85,.68], elbowL:[-.94,0,0], head:[.18,0,.07],
});
const shocked = merge(torso(-.44,-.66,.19), L_TUCK, {
  armL:[-.24,-.22,1.21], armR:[-.50,.22,-1.26], elbowL:[-.31,0,0], elbowR:[-.24,0,0], head:[-.39,.22,-.12],
});
const buckle = merge(torso(.10,.58,.12), L_CROUCH, A_GUARD_L, A_GUARD_R, { head:[.36,0,.21] });
const grab = merge(torso(.48,.31,-.20), L_STANCE, A_GUARD_L, {
  armR:[.68,.82,-.45], elbowR:[-1.51,0,0], handR:[.31,-.10,-.50], head:[-.08,-.06,0],
});
const rush = merge(torso(.13,.81,.16), L_LUNGE, A_BACK_L, {
  armR:[.83,.05,-.43], elbowR:[-.33,0,0], handR:[1.18,0,.10],
});
const ready = merge(torso(.7,.28,.12), L_WIDE, A_BACK_L, {
  armR:[-.41,.62,-.86], elbowR:[-1.14,0,0], handR:[.74,0,-.30],
});
const slice = merge(torso(-.79,.34,-.18), L_LUNGE, A_BACK_L, {
  armR:[-1.25,-.10,-.64], elbowR:[-.12,0,0], handR:[1.10,.20,-.51],
});
const follow = merge(torso(-1.04,.48,-.22), L_LUNGE, A_GUARD_L, {
  armR:[-.82,-.14,-1.24], elbowR:[-.16,0,0], handR:[1.24,.19,-.41],
});
// The flourish is an exhale, not another attack. Distinct actors occupy the
// foreground and rear planes after the horizontal passing cut.
const portrait = merge(torso(-.41,.06,-.13), L_STAND, {
  thighL:[-.18,0,.13], kneeL:[.30,0,0],footL:[-.13,0,-.1],
  thighR:[.14,-.13,-.1],kneeR:[.13,0,0],footR:[-.26,0,.08],P:[0,-.045,.03],
  armR:[.18,.1,-.33], elbowR:[-.25,0,0], handR:[1.12,0,0],
  armL:[-.19,-.14,.19], elbowL:[-.45,0,0], head:[.045,-.27,-.04],
});
const lookBack = merge(portrait,{ head:[.087,-.42,-.085], armL:[-.32,-.34,.16], elbowL:[-.63,0,0] });
const catchStep = merge(torso(-.14,.45),L_LUNGE,A_GUARD_R,{
  armL:[-.73,-.38,.4], elbowL:[-1.23,0,0], head:[.11,0,.05],
});
const palmDown = merge(torso(.27,1.02,.25),L_CROUCH,{
  P:[0,-.58,.19],armL:[-.15,-.11,.27],elbowL:[-.16,0,0],handL:[-.31,.16,0],
  armR:[.40,.21,-.63],elbowR:[-.31,0,0],head:[-.40,-.14,.04],
});
const palmLift = merge(torso(.21,.42,.08),L_CROUCH,A_GUARD_R,{
  armL:[-.79,-.40,.16],elbowL:[-.90,0,0],handL:[.71,0,0],head:[.18,0,.06],
});
const handSeal = merge(torso(.04,.10),L_STANCE, {
  armL:[-.60,-.19,.25], elbowL:[-1.66,0,0], handL:[.30,0,.1],
  armR:[-.26,.17,-.37],elbowR:[-1.10,0,0],head:[.015,-.045,.0],
});
const eyeSeal = merge(handSeal,{ P:[0,-.10,.02], head:[.115,.06,-.07], armL:[-.72,-.44,.38], elbowL:[-1.78,0,0] });
const reach = merge(torso(.33,.48,-.09),L_CROUCH,A_GUARD_L,{
  armR:[-1.17,.30,-.52],elbowR:[-.45,0,0],head:[.11,-.07,.14],
});
const reel = merge(torso(-.63,-.48,.25),L_STANCE,{
  armL:[-.26,-.13,1.19], armR:[-.54,.24,-1.04], elbowL:[-.78,0,0], elbowR:[-.66,0,0],
  head:[-.13,.29,-.28], P:[0,-.29,.02],
});
const failKnee = merge(L_CROUCH,torso(-.24,.93,.29),A_GUARD_R,{
  armL:[.08,-.11,.28],elbowL:[-.29,0,0],head:[.34,.18,-.11], P:[0,-.58,.19],
});
const loadKeys: [number,Pose][] = [[0,seal],[1,gather]];
const dropKeys: [number,Pose][] = [[0,gather],[.24,gather],[1,command]];
const braceKeys: [number,Pose][] = [[0,command],[.30,brace],[.81,brace],[1,grab]];
const victimKeys: [number,Pose][] = [[0,P.bound],[.13,shocked],[.28,shocked],[.49,buckle],[.59,shocked],[1,buckle]];
const dashKeys: [number,Pose][] = [[0,grab],[.29,rush],[.60,merge(rush,L_LUNGE)],[1,ready]];
const strainKeys: [number,Pose][] = [[0,buckle],[.45,reach],[.80,reach],[1,reel]];
const heroKeys: [number,Pose][] = [[0,slice],[.15,follow],[.34,portrait],[.69,portrait],[.83,lookBack],[1,portrait]];
const catcherKeys: [number,Pose][] = [[0,brace],[.27,catchStep],[.49,palmLift],[.71,palmLift],[.86,catchStep],[1,palmDown]];
const sealKeys: [number,Pose][] = [[0,brace],[.34,handSeal],[.58,handSeal],[.82,eyeSeal],[1,eyeSeal]];
const sealOut: [number,Pose][] = [[0,eyeSeal],[.47,eyeSeal],[.7,handSeal],[1,portrait]];
const returnOut: [number,Pose][] = [[0,palmDown],[.28,palmDown],[.55,palmLift],[.85,portrait],[1,portrait]];
// A second wave finds the same frozen victim after the primary blow. Separate
// arm silhouettes read electricity, burning and bodily lift differently.
const survivor: [number,Pose][] = [[0,reel],[.14,shocked],[.28,reel],[.42,shocked],[.63,reel],[.78,failKnee],[1,failKnee]];
const contort = merge(reel,{armL:[-1.54,-.28,.72],elbowL:[-.93,0,0],armR:[-.96,.23,-.91],head:[.18,.21,-.22]});
const smother = merge(buckle,{armR:[-.86,.58,-.29],elbowR:[-1.34,0,0],armL:[-.95,-.39,.42],elbowL:[-1.56,0,0]});
const burning: [number,Pose][] = [[0,reel],[.17,contort],[.38,smother],[.50,contort],[.71,smother],[.90,failKnee],[1,failKnee]];
const pulsed: [number,Pose][] = [[0,reel],[.15,shocked],[.35,contort],[.57,reel],[.76,failKnee],[1,failKnee]];
const recoverStep: [number,Pose][] = [[0,failKnee],[.43,failKnee],[.78,buckle],[1,P.hurt]];
const fallen: [number,Pose][] = [[0,reel],[.26,shocked],[.54,failKnee],[1,POSE_DOWN]];
const cutKeys: [number,Pose][] = [[0,ready],[.53,ready],[1,slice]];
const Z = new THREE.Vector3(0,0,1);
const STRIKE_F = -.77;

/** Stage marks are simulated on both authority and playback. The sword group is
 * a prop: its attachment changes, not the moveset, grip style, or hit volumes. */
export class KirinBlocking {
  readonly muzzle: THREE.Vector3;
  readonly land: THREE.Vector3;
  readonly blade = this.s.c.m.swords[0];
  private readonly bladeGlow=(this.s.c.m as SasukeModel).bladeLightning;
  readonly cut = new THREE.Vector3();
  readonly pulseFrom = new THREE.Vector3();
  private readonly lastVictim = new THREE.Vector3();
  private held = false;
  readonly lane: number;
  private readonly p = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly along = new THREE.Vector3();
  private readonly sweep = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();

  constructor(private readonly s: ArtScene, readonly ending: KirinEnding) {
    const { c, v } = s;
    this.muzzle = s.vpos(v.height * .51);
    this.land = v.pos.clone().addScaledVector(s.fwd,1.65).addScaledVector(s.right,.46).setY(0);
    this.cut.copy(this.muzzle);
    this.lane = Math.max(.87,v.radius+.39);
    this.pulseFrom.copy(s.origin).addScaledVector(s.fwd,-Math.min(3.1, s.start.distanceTo(s.origin)*.52))
      .addScaledVector(s.right, -.62).setY(.158);
    const prop = this.blade.group, parent = prop.parent!, local = prop.position.clone(), rotation = prop.quaternion.clone();
    s.onExit(() => {
      // A rematch may have already reset the actor and reattached its prop.
      if (c.frozen) { parent.add(prop); prop.position.copy(local); prop.quaternion.copy(rotation); }
    });
    const glow=this.bladeGlow.visible;
    s.onExit(() => { this.bladeGlow.visible=glow; this.releaseVictim(); });
    this.sheathe();
    s.pose(c,seal,true);
    s.pose(v,P.bound);
  }

  private sheathe() {
    const { c } = this.s;
    c.m.sheathAnchors[0].add(this.blade.group);
    this.blade.group.position.set(0,0,0);
    this.blade.group.quaternion.identity();
    this.bladeGlow.visible=false;
  }
  handOff() {
    this.s.c.rig.gripR.add(this.blade.group);
    this.blade.group.position.set(0,0,0);
    this.blade.group.quaternion.identity();
    this.bladeGlow.visible=true;
  }
  holdReaction() {
    this.lastVictim.copy(this.s.v.pos);
    this.s.v.frozen = this.held = true;
  }
  private releaseVictim() {
    if (!this.held) return;
    const {v}=this.s;
    this.held=false; v.frozen=false;
    v.vel.set(0,0,0); v.grounded=v.pos.y<.08;
  }
  private mark(f: number, r: number, y: number) {
    return this.p.copy(this.land).addScaledVector(this.s.fwd,f).addScaledVector(this.s.right,r).setY(y);
  }

  update() {
    const { s } = this, { c, v, t } = s;
    s.span(.26,K.leader,u=>s.animate(c,loadKeys,u));
    s.span(K.release-.16,K.contact-.05,u=>s.animate(c,dropKeys,u,true));
    s.span(K.contact+.031,K.approach,u=>s.animate(c,braceKeys,u));
    s.span(K.contact+.025,K.aftermath,u=>{
      const launch = fade(.035,.81,u);
      this.p.copy(s.origin).lerp(this.land,launch);
      this.p.y=(this.muzzle.y-v.height*.51)*(1-launch)+Math.sin(u*Math.PI)*1.03;
      s.place(v,this.p);
      s.animate(v,victimKeys,u,true);
    });
    // A held, bowed survivor gives the eye a quiet shape to find after the blast.
    if (t >= K.aftermath && !s.finished) {
      s.animate(v,strainKeys,fade(K.aftermath,K.finish,t)* (this.ending === 'crosscut' ? .78 : .96),true);
      v.rig.j.chest.getWorldPosition(this.cut);
    }
    if (this.ending === 'crosscut') this.crosscut(t);
    else if (this.ending === 'seal') {
      s.span(K.approach,K.finish,u=>s.animate(c,sealKeys,u,true));
      s.span(K.finish,K.burnClose+.32,u=>s.animate(c,sealOut,u,true));
    } else {
      s.span(K.approach,K.finish,u=>{
        this.p.copy(s.start).lerp(this.pulseFrom,fade(0,.7,u)).addScaledVector(s.fwd,-.44*fade(0,.7,u)).setY(.20*Math.sin(fade(0,.68,u)*Math.PI));
        s.place(c,this.p,this.at.copy(this.pulseFrom).addScaledVector(s.fwd,2.1));
        s.animate(c,catcherKeys,u,true);
      });
      s.span(K.finish,K.pulseClose+.42,u=>s.animate(c,returnOut,u,true));
    }
    if (this.held) {
      const echo = fade(K.finish,K.finish+.46,t), age = t-K.finish;
      const fall = Math.min(1,age/(v.alive ? this.ending==='seal'?.81:this.ending==='crosscut'?.64:.69 : .465));
      const travel = this.ending === 'return' ? 1.35 : this.ending === 'crosscut' ? .51 : .26;
      this.p.copy(this.lastVictim).addScaledVector(s.fwd,travel*echo).addScaledVector(s.right,-.48*echo);
      this.p.y=(this.ending === 'return' ? .85 : .14)*Math.sin(Math.PI*echo);
      s.place(v,this.p);
      const reaction = this.ending==='seal' ? burning : this.ending==='return' ? pulsed : survivor;
      if(v.alive && t>K.return-.43) s.animate(v,recoverStep,fade(K.return-.43,K.releaseVictim,t),true);
      else s.animate(v,v.alive ? reaction : fallen,fall,true);
      if(t>=K.releaseVictim) this.releaseVictim();
    }
  }

  private crosscut(t: number) {
    const {s}=this, {c}=s;
    s.span(K.approach,K.set,u=>{
      const h = fade(0,1,u);
      this.mark(-1.91,this.lane+.21,.17*Math.sin(u*Math.PI)).lerp(s.start,1-h);
      this.at.copy(this.land).addScaledVector(s.fwd,.18);
      s.place(c,this.p,this.at);
      s.animate(c,dashKeys,u,true);
    });
    s.span(K.set,K.finish,u=>{
      const h=fade(.55,1,u);
      this.mark(THREE.MathUtils.lerp(-1.91,STRIKE_F,h),this.lane+.21*(1-h),.06*h);
      this.at.copy(this.land).addScaledVector(s.fwd,.26).addScaledVector(s.right,this.lane*.18);
      s.place(c,this.p,this.at);
      s.animate(c,cutKeys,u,true);
    });
    s.span(K.finish,K.return,()=>{
      const h = s.finished ? 1-Math.pow(1-fade(K.finish,K.cross,t),1.64) : 0;
      this.mark(STRIKE_F+3.16*h,this.lane+.39*h,.06*(1-h));
      this.at.copy(this.p).add(s.fwd).addScaledVector(s.right,-1.31+.98*h);
      s.place(c,this.p,this.at);
      s.animate(c,heroKeys,THREE.MathUtils.clamp((t-K.finish)/.95,0,1),true);
    });
    if (t >= K.draw && t <= K.return && this.blade.group.parent === c.rig.gripR) this.aimStroke(t);
  }

  private aimStroke(t: number) {
    const { s, blade, sweep, along } = this;
    const grip = s.c.rig.gripR;
    grip.getWorldPosition(this.at);
    along.copy(this.cut).sub(this.at).normalize();
    // Lead (blade trails the hip), edge reaches the victim, then overtravel.
    sweep.copy(s.fwd).multiplyScalar(-.8).addScaledVector(s.right,.65).setY(.17).normalize();
    if (!s.finished) sweep.lerp(along,fade(K.wind,K.finish,t)).normalize();
    else {
      sweep.copy(s.fwd).multiplyScalar(-.15).addScaledVector(s.right,-.61).setY(-.88).normalize();
      const through=fade(K.finish,K.cross,t);
      // Level follow-through, then let the blade settle. The sampled tip, not
      // a free-floating FX arc, draws the slash across the two silhouettes.
      if(through<.62) sweep.copy(s.fwd).multiplyScalar(.28).addScaledVector(s.right,-1).setY(-.075).normalize();
      else sweep.lerp(this.at.copy(s.fwd).multiplyScalar(.28).addScaledVector(s.right,-1).setY(-.075).normalize(),1-fade(.62,1,through)).normalize();
      sweep.lerp(along,1-fade(K.finish,K.finish+.068,t)).normalize();
    }
    grip.getWorldQuaternion(this.q).invert();
    blade.group.quaternion.setFromUnitVectors(Z,sweep.applyQuaternion(this.q));
  }
}
