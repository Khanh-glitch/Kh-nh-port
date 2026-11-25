import * as T from 'three';
import type { Game } from './game';
import type { Box } from './tower';

/** Intersect an entire camera boom with an oriented, sloping prism expanded by
 * the near-plane footprint. Unlike point marching this cannot skip thin walls. */
export function prismEntry(a:T.Vector3,dir:T.Vector3,length:number,b:Box,r:number):number {
  const ox=a.x-b.x, oz=a.z-b.z;
  const x=b.c*ox-b.s*oz, z=b.s*ox+b.c*oz, vx=b.c*dir.x-b.s*dir.z, vz=b.s*dir.x+b.c*dir.z;
  let enter=0, leave=length;
  const plane=(numer:number,denom:number)=>{if(Math.abs(denom)<1e-9)return numer>=0; const t=numer/denom;if(denom>0)leave=Math.min(leave,t);else enter=Math.max(enter,t);return enter<=leave;};
  if(!plane(b.hx+r-x,vx)||!plane(b.hx+r+x,-vx)||!plane(b.hz+r-z,vz)||!plane(b.hz+r+z,-vz))return Infinity;
  const low=b.y-Math.abs(b.slope)*b.hz-b.h;
  if(!plane(b.y+b.slope*z+r*Math.hypot(1,b.slope)-a.y,dir.y-b.slope*vz)||!plane(a.y-low+r,-dir.y))return Infinity;
  return leave<0||enter>length?Infinity:Math.max(0,enter);
}
export type CameraOptions={sensitivity:number;invertY:boolean;partyFrame:boolean};
export type RenderPreset='auto'|'detail'|'balanced';
export class ExpeditionOrbit {
  options:CameraOptions={sensitivity:1,invertY:false,partyFrame:true};
  private head=new T.Vector3(); private target=new T.Vector3(); private direction=new T.Vector3(); private position=new T.Vector3();
  private yawVelocity=0; private pitchVelocity=0; private boom=8; private first=true;
  reset(){this.first=true;this.yawVelocity=0;this.pitchVelocity=0;}
  update(g:Game,dt:number){const t=g.tower!;const p=g.player,b=t.companion,input=g.input;
    if(g.mode==='play'){
      this.yawVelocity-=input.mouseDX*.0031*this.options.sensitivity;
      this.pitchVelocity+=input.mouseDY*.0028*this.options.sensitivity*(this.options.invertY?-1:1);
      const k=1-Math.exp(-34*dt);g.camYaw+=this.yawVelocity*k-input.camAxis()*dt*2.3;g.camPitch=T.MathUtils.clamp(g.camPitch+this.pitchVelocity*k+(Number(input.keys.has('ArrowUp'))-Number(input.keys.has('ArrowDown')))*dt*1.5,-1.18,1.40);
      this.yawVelocity*=1-k;this.pitchVelocity*=1-k;
      const dz=input.zoomDelta;if(dz)t.camDist=T.MathUtils.clamp(t.camDist*Math.exp(dz*.0014),3.1,25);
    }
    // Player is primary. The companion influences framing, never the user's yaw.
    const separation=p.pos.distanceTo(b.pos),mix=this.options.partyFrame?Math.min(.20,separation*.024):0;
    this.head.copy(p.pos);this.head.y+=1.38;this.target.copy(this.head);
    this.target.x+=T.MathUtils.clamp((b.pos.x-p.pos.x)*mix,-1.35,1.35);
    this.target.z+=T.MathUtils.clamp((b.pos.z-p.pos.z)*mix,-1.35,1.35);
    this.target.y+=T.MathUtils.clamp((b.pos.y-p.pos.y)*mix,-.8,.8)+T.MathUtils.clamp(p.vel.y*.022,-.5,.22);
    const follow=1-Math.exp(-dt*(p.vel.y<-8?19:11));
    if(this.first||g.camFocus.distanceToSquared(this.target)>144)g.camFocus.copy(this.target);else g.camFocus.lerp(this.target,follow);
    // The focus itself must stay on the character's side of a wall.
    this.direction.copy(g.camFocus).sub(this.head);const offset=this.direction.length();if(offset>.001){this.direction.divideScalar(offset);const safe=t.cameraLimit(this.head,this.direction,offset,.13);if(safe<offset)g.camFocus.copy(this.head).addScaledVector(this.direction,safe);}
    const cp=Math.cos(g.camPitch);this.direction.set(-Math.sin(g.camYaw)*cp,Math.sin(g.camPitch),-Math.cos(g.camYaw)*cp);
    const requested=t.camDist+(this.options.partyFrame?Math.max(0,separation-3)*.36:0)+Math.min(1.4,Math.max(0,-p.vel.y-6)*.055);
    const near=.15;const footprint=near*Math.tan(T.MathUtils.degToRad(g.camera.fov*.5))*Math.hypot(g.camera.aspect,1)+.11;
    const safe=t.cameraLimit(g.camFocus,this.direction,requested,footprint);
    // Pull in immediately, ease out after clearing the obstacle; no oscillating snap-back.
    this.boom=this.first?safe:Math.min(safe,this.boom+(safe-this.boom)*(1-Math.exp(-6*dt)));
    this.first=false;g.camDist=this.boom;
    this.position.copy(g.camFocus).addScaledVector(this.direction,Math.max(.025,this.boom));
    g.camera.position.copy(this.position);g.camera.lookAt(g.camFocus);
    const fov=51+Math.min(3.5,Math.max(0,-p.vel.y-8)*.12)+Math.min(2,g.fovKick*.15);
    if(Math.abs(g.camera.fov-fov)>.004||g.camera.near!==near){g.camera.near=near;g.camera.fov+=(fov-g.camera.fov)*(1-Math.exp(-5*dt));g.camera.updateProjectionMatrix();}
    g.camera.updateMatrixWorld();
  }
}

/** Stable directional shadow projection in light space, not world X/Z. */
const lightDir=new T.Vector3(-30,58,-22).normalize(),right=new T.Vector3(0,1,0).cross(lightDir).normalize(),up=lightDir.clone().cross(right).normalize();
const snapped=new T.Vector3();
export function trackSun(l:T.DirectionalLight,p:T.Vector3){const cam=l.shadow.camera,texel=(cam.right-cam.left)/l.shadow.mapSize.x;
  const x=Math.round(p.dot(right)/texel)*texel,y=Math.round(p.dot(up)/texel)*texel,z=Math.round(p.dot(lightDir)/texel)*texel;
  snapped.copy(right).multiplyScalar(x).addScaledVector(up,y).addScaledVector(lightDir,z);l.target.position.copy(snapped);l.position.copy(snapped).addScaledVector(lightDir,69);l.target.updateMatrixWorld();
}
