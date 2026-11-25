import * as THREE from 'three';
import { fade, flightFrame, HEAD_SCALE, KirinFlight, KIRIN_LENGTH } from '../vfx/kirin/flight';
import { eyeSocket, kirinTell, KirinStage } from '../vfx/kirin/stage';
import { cover, hand, joint } from './blocking';
import { type ArtDef, type ArtScene } from './director';
import { KirinBlocking } from './kirinBlocking';
import { KIRIN as K, KIRIN_DEFAULT, KIRIN_EMBER_CUES, kirinStep } from './kirinScore';

function eyeShot(s: ArtScene) {
  const aim = new THREE.Vector3(), eye = new THREE.Vector3();
  s.cam({
    pos: () => eye.copy(eyeSocket(s, aim)).addScaledVector(s.fwd,.95).addScaledVector(s.right,-.31).setY(aim.y+.012),
    look: () => aim.clone().addScaledVector(s.right,.040).setY(aim.y+.032), fov:30, blend:.07,
  });
}
function skyShot(s: ArtScene, path: KirinFlight) {
  const f=flightFrame(), p=new THREE.Vector3();
  cover(s,()=>{
    const d=path.headDistance(s.t); path.frame(d,f);
    return [path.muzzle(f,p).clone().addScaledVector(f.dir,.46),f.p.clone().addScaledVector(f.up,3.45).addScaledVector(f.dir,-3.26),
      f.p.clone().addScaledVector(f.right,-4.25).addScaledVector(f.dir,-.5),path.point(d-10,new THREE.Vector3()),path.point(d-24,new THREE.Vector3())];
  },{yaw:-1.31,radius:18.8,rise:-5.0,fov:54,blend:.17,margin:.87});
}
function diveShot(s: ArtScene, path: KirinFlight) {
  const f = flightFrame(), p = new THREE.Vector3();
  const horn = (side: number) => f.p.clone().addScaledVector(f.up,2.40*HEAD_SCALE)
    .addScaledVector(f.dir,-3*HEAD_SCALE).addScaledVector(f.right,side*1.2*HEAD_SCALE);
  cover(s,()=>{
    const d=path.headDistance(s.t); path.frame(d,f);
    const ground=path.ground;
    const marks = [s.v, ground, ground.clone().addScaledVector(s.fwd,4.8),ground.clone().addScaledVector(s.fwd,-4.9)];
    if (s.c.distTo(s.v)<9) marks.push(s.c);
    // There is no impact cut. Fit the near-end first, then the whole sinking
    // taper. Ignore submerged marks so the lens does not chase them underground.
    for(const q of [path.muzzle(f,p),horn(-1),horn(1),...([7.5,15,22,KIRIN_LENGTH].map(x=>path.point(d-x,new THREE.Vector3())))]){
      if(q.y > ground.y) marks.push(q);
    }
    return marks;
  },{yaw:-1.44,radius:12.2,rise:3.4,fov:55,blend:.20,margin:.48});
}

function codaShot(s:ArtScene, b:KirinBlocking) {
  if(b.ending==='crosscut') {
    cover(s,()=>[s.c,s.v,b.cut.clone().addScaledVector(s.fwd,-1.1)],{
      yaw:-1.77,radius:4.65,rise:.27,fov:44,blend:0,margin:.24,
    });
  } else if(b.ending==='seal') {
    const portrait = () => s.g.camera.aspect < 1.25;
    // Keep the widescreen cut to the ignition. A tall screen can stack the
    // hand seal and its consequence without losing the fallen actor at K.O.
    cover(s,()=>[s.v,s.vpos(3.5),s.vpos(.45).addScaledVector(s.right,2),s.vpos(.1).addScaledVector(s.right,-1.75),
      ...(portrait() ? [s.c] : [])],{
      yaw:-1.46,radius:5.25,rise:.88,fov:48,blend:0,margin:.23,
      focus:()=>portrait() ? s.vpos(1.57).lerp(s.cpos(1.56),.46) : s.vpos(1.57),
    });
  } else {
    cover(s,()=>[s.c,s.v,hand(s.c,'L'),b.pulseFrom,s.vpos(.12).addScaledVector(s.right,-1.25)],
      {yaw:-1.36,radius:6.85,rise:.77,fov:47,blend:0,margin:.23});
  }
}

function closingShot(s:ArtScene, b:KirinBlocking) {
  if(b.ending==='crosscut') {
    // A character-first lens, with enough parallax for the enemy in the rear
    // plane. Keep the face and shoulders, not the midpoint of the two feet.
    const narrow=s.g.camera.aspect<1.18;
    cover(s,()=>[joint(s.c,'head').add(new THREE.Vector3(0,.19,0)),s.cpos(.88),joint(s.v,'head'),
      joint(s.v,'chest'),joint(s.v,'elbowL'),joint(s.v,'elbowR'),s.vpos(.45).addScaledVector(s.right,-.54),
      ...(narrow ? [s.cpos(.95).addScaledVector(s.right,.43)] : [])],{
      yaw:narrow?-.25:-.38,radius:2.60,rise:narrow?-.78:-.72,fov:43,blend:0,margin:.13,
      focus:()=>s.cpos(narrow?1.27:1.39).addScaledVector(s.right,narrow?-.82:-.63),
    });
  } else if(b.ending==='seal') {
    // Quiet profile/hand seal after the spectacle, still on the lit side.
    cover(s,()=>[joint(s.c,'head').add(new THREE.Vector3(0,.20,0)),hand(s.c,'L'),s.cpos(1.05)],{
      yaw:-.68,radius:2.35,rise:-.35,fov:42,blend:0,margin:.17,
      focus:()=>s.cpos(1.48),
    });
  } else {
    cover(s,()=>[joint(s.c,'head'),hand(s.c,'L'),s.cpos(.32),s.v,s.vpos(.15).addScaledVector(s.right,-1.3)],{
      yaw:-1.01,radius:5.3,rise:-.37,fov:48,blend:.16,margin:.24,
      focus:()=>s.cpos(.93).lerp(s.vpos(.87),.36),
    });
  }
}

/** R only. The old mark and damage pipeline are the rules of engagement;
 * the storm, blocking and shot timing only begin after confirmed contact. */
export const sasuke: ArtDef = {
  id:'sasuke',name:'KỲ LÂN · LÔI LONG',vi:'Lôi long xuyên đất, kết ấn Thiên chiếu',style:'magic',
  trigger:{kind:'mark',range:30,radius:3.4,time:1.2},dmg:106,dur:K.end,col:[0x9fc7ff,0xf1fbff,0x100f2f],
  motif:{notes:[0,1,7,6],base:247,type:'triangle'},
  authoredFinish:true,authoredHitFx:true,tellAnchor:'left',sceneStep:kirinStep,
  startup(s,k) {
    if(k>=.15 && !s.vars.kirinTell) { s.vars.kirinTell=true; kirinTell(s); }
  },
  script(s) {
    const {c,v,g,t}=s, arena=g.combatArena;
    s.at(0,()=>{
      const block=new KirinBlocking(s,g.kirinRehearsal ?? KIRIN_DEFAULT);
      s.vars.block=block;
      s.sfx.kirin('eye');
      const path=new KirinFlight(s.origin,s.fwd,s.right,block.muzzle);
      s.vars.kirinFlight=path;
      if(g.headless) return;
      s.vars.kirin=new KirinStage(s,path,block);
      const outline=g.post.comp.uniforms.uOutline, ink=outline.value;
      if(arena) {
        const sky=arena.stormSky.value, dim=arena.weatherDim;
        s.onExit(()=>{ arena.stormSky.value=sky; arena.weatherDim=dim; });
      }
      s.onExit(()=>{ outline.value=ink; });
      eyeShot(s);
    });
    const block=s.vars.block as KirinBlocking, stage=s.vars.kirin as KirinStage|undefined;
    const path=s.vars.kirinFlight as KirinFlight, kind=block.ending;
    block.update();
    s.at(K.guard,()=>{
      s.sfx.kirin('guard');
      if(stage) cover(s,()=>[c,hand(c,'L'),s.cpos(3.05),s.cpos(.9).addScaledVector(s.right,-1.7)],
        {yaw:-.84,radius:5.25,rise:.15,fov:49,blend:.09});
    });
    s.at(K.leader,()=>s.sfx.kirin('leader'));
    s.at(K.sky,()=>{ if(stage) skyShot(s,stage.flight); });
    s.at(K.coil,()=>s.sfx.kirin('coil'));
    s.at(K.release,()=>{ s.sfx.kirin('drop'); if(stage) diveShot(s,path); });
    s.at(K.contact,()=>{
      // A short snap on the mouth's contact, not a held shot on the ground.
      s.stop(.049);
      s.shake(.40);
      s.sfx.kirin('strike');
      s.hit(.45,{sfx:'huge',power:1.6,flash:.063});
    });
    s.at(path.touchdown,()=>{
      s.sfx.kirin('ground'); s.shake(.88);
      if(arena){
        const heat=arena.dentHeat;arena.dentHeat=0x42598f;
        const {x,z}=path.ground;
        // The impact already has short-lived ballistic fragments. Do not also
        // blast the arena props or leave large rubble between the two faces.
        try {
          g.world.deform(x,z,6.8,.87,2.4,'dent');
          g.world.deform(x,z,12.4,.24,.85,'ring');
          g.world.tint(x,z,6.6,0x18213c,1,.030);
        } finally { arena.dentHeat=heat; }
      } else s.vfx.crater(path.ground,7.2,0x151c3c);
      if(stage) s.vfx.particles({at:stage.floor.clone().setY(.36),n:s.full?100:54,spread:'sphere',speed:25,life:.56,
        colors:[0xe6ffff,0x90c8ff],size:.088,drag:2.8,gravity:9.8,shape:1});
    });
    s.at(path.submerged-.025,()=>s.sfx.kirin('drain'));
    // Fixed pilot fractions and scene times, independent of the FX and take.
    for (const at of KIRIN_EMBER_CUES) s.at(at,()=>s.hit(.04,{sfx:'light',power:0,stop:0,flash:0}));
    s.at(K.aftermath,()=>{
      s.sfx.kirin('embers');
      if(stage) cover(s,()=>[v,s.vpos(1.9),path.ground,block.land.clone().addScaledVector(s.fwd,1).setY(.26)],
        {yaw:-1.22,radius:4.85,rise:.63,fov:45,blend:.11,margin:.27});
    });
    s.at(K.approach,()=>{
      if(kind==='crosscut') {
        if(stage) cover(s,()=>[joint(c,'head'),hand(c),s.cpos(.34),s.cpos(.75).addScaledVector(s.right,-.91)],
          {yaw:-1.96,radius:3.35,rise:.03,fov:44,blend:0,margin:.21,
            focus:()=>s.cpos(1.19).addScaledVector(s.right,-.16)});
      } else if(kind==='seal') {
        if(stage) cover(s,()=>[joint(c,'head'),hand(c,'L'),hand(c),s.cpos(.95)],
          {yaw:-.55,radius:2.08,rise:-.07,fov:38,blend:0,margin:.18,focus:()=>s.cpos(1.46)});
      } else if(stage) cover(s,()=>[joint(c,'head'),hand(c,'L'),s.cpos(.24),block.pulseFrom,
        path.ground.clone().lerp(block.pulseFrom,.58)],{yaw:-1.41,radius:3.06,rise:.04,fov:46,blend:0,margin:.27,
          focus:()=>s.cpos(.84).lerp(path.ground,.19)});
    });
    s.at(K.draw,()=>{ if(kind==='crosscut') { block.handOff(); s.sfx.kirin('draw'); } });
    s.at(K.approach+.15,()=>{ if(kind==='crosscut' || kind==='return') s.sfx.step(.64); });
    s.at(K.set,()=>{
      if(kind==='crosscut') { s.sfx.step(.74); if(stage) codaShot(s,block); }
      if(kind==='seal') s.sfx.kirin('seal');
      if(kind==='return') s.sfx.kirin('gather');
    });
    s.at(K.wind,()=>{
      if(kind==='crosscut') s.sfx.kirin('precut');
      if(kind==='seal' && stage) eyeShot(s);
    });
    s.at(K.cast,()=>{ if(kind==='return') { if(stage) codaShot(s,block); s.sfx.kirin('send'); } });
    s.at(K.finish,()=>{
      if(kind==='crosscut') {
        stage?.edge?.mark();
        if(stage) s.vfx.particles({at:block.cut.clone(),dir:s.fwd.clone().addScaledVector(s.right,-.2).setY(.14),
          n:s.full?68:39,spread:'cone',cone:.64,life:.57,speed:15,colors:[0xe6f6ff,0x805ade],size:.051,drag:3.3,gravity:3.3,shape:1});
        s.sfx.kirin('cleave');
      } else if(kind==='seal') {
        if(stage) codaShot(s,block);
        s.sfx.kirin('ignite');
      } else s.sfx.kirin('return');
      s.stop(.087); s.shake(kind==='crosscut'?.54:.65);
      s.finish({kb:0,up:0,dir:s.fwd,koEchoUntil:K.koEcho});
      block.holdReaction();
      v.hitFlashT=.041;
    });
    s.at(K.portrait,()=>{
      if(kind==='crosscut') { if(stage) closingShot(s,block); s.sfx.kirin('land'); }
      if(kind==='seal') s.sfx.kirin('burn');
    });
    s.at(K.finish+.326,()=>{
      if(kind!=='seal') s.sfx.kirin('restrike');
    });
    s.at(kind==='seal' ? K.burnClose : K.pulseClose,()=>{
      if(kind!=='crosscut' && v.alive && stage) closingShot(s,block);
    });
    s.at(K.return-.18,()=>s.sfx.kirin('settle'));
    s.at(K.return,()=>{
      if(stage) cover(s,()=>c.distTo(v)<12.5?[c,v]:[c],{yaw:-1.28,radius:7.3,rise:2.1,fov:50,blend:.24});
    });
    if(stage){
      stage.update(t);
      const roof=fade(.10,1.05,t)*(1-fade(K.return-.07,K.end-.03,t));
      if(arena){ arena.stormSky.value=roof; arena.weatherDim=roof*.979; }
      s.grade(t<K.aftermath || kind!=='seal' ? 0x9cb9f1 : 0xdbbdf4,(.18+.24*roof)*(1-fade(K.return,K.end,t)));
      g.post.comp.uniforms.uOutline.value=1-(.27+.50*fade(.56,K.sky,t)*(1-fade(K.release,K.contact,t)))*roof;
    }
  },
};
