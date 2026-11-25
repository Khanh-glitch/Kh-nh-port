import * as THREE from 'three';
import type { ArtScene } from '../director';
import { GL_NOISE, V, skyDome, type Clock, type SkyOpt } from './gfx';

/**
 * Sân khấu dùng chung: một nhóm gốc gắn vào hệ FX của ArtDirector (tự dọn khi chiêu kết thúc / bị hủy / reset),
 * một đồng hồ riêng bám theo `s.t`, danh sách tick, và khả năng "tiếp quản" bầu trời – ánh sáng – đấu trường.
 */
export interface Stage {
  s: ArtScene; clock: Clock; root: THREE.Group; yaw: number;
  ticks: ((dt: number, t: number) => void)[];
  add<T extends THREE.Object3D>(o: T): T;
  /** local (x = right, y = up, z = forward) → world */
  at(x: number, y: number, z: number): THREE.Vector3;
}

export function makeStage(s: ArtScene, at?: THREE.Vector3, tail = 2.4): Stage {
  const yaw = Math.atan2(s.fwd.x, s.fwd.z);
  const root = new THREE.Group(); root.name = `admiral-${s.def.id}`;
  if (at) root.position.copy(at);
  root.rotation.y = yaw;
  const clock: Clock = { value: 0 }, ticks: Stage['ticks'] = [];
  let last = -1;
  const st: Stage = {
    s, clock, root, yaw, ticks,
    add(o) { root.add(o); return o; },
    at(x, y, z) { return V(x, y, z).applyAxisAngle(V(0, 1, 0), yaw).add(root.position); },
  };
  s.vfx.attach(root, s.def.dur + tail, (_k, dt) => {
    // follow the confirmed scene clock; keep running through the outro when the script no longer advances
    if (s.t !== last) { clock.value = s.t; last = s.t; } else clock.value += dt;
    for (const f of ticks) f(dt, clock.value);
  });
  return st;
}

export interface TakeoverOpt {
  sky: SkyOpt; fog: number; near?: number; far?: number;
  hemi: number; ground: number; hemiI: number; sun: number; sunI: number; hideArena?: boolean;
}
/** Swap the Thiên Môn Cốc arena for the cinematic world. Everything is restored through ArtScene.onExit. */
export function takeover(st: Stage, o: TakeoverOpt) {
  const s = st.s, g = s.g;
  const sky = skyDome(st.clock, o.sky);
  sky.mesh.position.set(0, 0, 0);
  g.scene.add(sky.mesh);
  const arena = g.combatArena, w = g.world;
  const saved = {
    vis: arena?.group.visible ?? true, fog: g.scene.fog, bg: g.scene.background,
    hemi: w.hemi.color.clone(), hemiG: w.hemi.groundColor.clone(), hemiI: w.hemi.intensity, sun: w.sun.color.clone(), sunI: w.sun.intensity,
  };
  if (arena && o.hideArena !== false) arena.group.visible = false;
  g.scene.fog = new THREE.Fog(o.fog, o.near ?? 90, o.far ?? 380);
  g.scene.background = new THREE.Color(o.fog);
  w.hemi.color.setHex(o.hemi); w.hemi.groundColor.setHex(o.ground); w.hemi.intensity = o.hemiI;
  w.sun.color.setHex(o.sun); w.sun.intensity = o.sunI; w.captureLighting();
  let done = false;
  const restore = () => {
    if (done) return; done = true;
    if (arena) arena.group.visible = saved.vis;
    g.scene.fog = saved.fog; g.scene.background = saved.bg;
    w.hemi.color.copy(saved.hemi); w.hemi.groundColor.copy(saved.hemiG); w.hemi.intensity = saved.hemiI;
    w.sun.color.copy(saved.sun); w.sun.intensity = saved.sunI; w.captureLighting();
    sky.mesh.removeFromParent(); sky.mesh.geometry.dispose(); sky.mat.dispose();
  };
  s.onExit(restore);
  return { sky, restore, fog: g.scene.fog as THREE.Fog, bg: g.scene.background as THREE.Color };
}

/** Trigger the post-process negative impact frame from a timed object (scripts run inside stageScope='art', which suppresses it). */
export function impactFrame(s: ArtScene, delay = 0, dur = .07, col = 0xffffff) {
  let fired = false, wait = delay;
  s.vfx.attach(new THREE.Object3D(), delay + .3, (_k, dt) => {
    if (dt <= 0 || fired) return;
    wait -= dt; if (wait > 0) return;
    fired = true; s.g.post.impactFrame(dur, col);
  });
}

/** shake / flash / hitstop in one beat */
export function slam(s: ArtScene, o: { shake?: number; flash?: number; stop?: number } = {}) {
  s.shake(o.shake ?? .5); s.flash(o.flash ?? .15); s.stop(o.stop ?? .06);
}

/* ------------------------------------------------------------------------- abyss / frost materials */
/** Chasm walls: depth-darkened rock whose cracks glow cyan on the ice side (x<0) and orange on the lava side (x>0). */
export function abyssMaterial(clock: Clock, depth: number, localX: () => THREE.Matrix4) {
  const inv = new THREE.Matrix4();
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uT: clock, uDepth: { value: depth }, uInv: { value: inv }, uOpen: { value: 0 } },
    vertexShader: `varying vec3 vW; varying vec3 vL; uniform mat4 uInv; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vL = (uInv * w).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vL; uniform float uT; uniform float uDepth; uniform float uOpen;
      ${GL_NOISE}
      void main(){
        float d = clamp(-vL.y / uDepth, 0., 1.);
        float side = smoothstep(-1.5, 1.5, vL.x);
        float n = fbm(vec3(vL.x * .5, vL.y * .6, vL.z * .5));
        float crack = smoothstep(.9, .985, 1. - abs(vn(vL * .9 + 3.) * 2. - 1.));
        vec3 ice = vec3(.25, .75, 1.), lav = vec3(1., .32, .04) * (1.2 + .5 * sin(uT * 3. + vL.y));
        vec3 glowC = mix(ice, lav, side);
        vec3 rock = mix(vec3(.05, .06, .09), vec3(.07, .04, .04), side) * (.5 + n);
        vec3 col = rock + glowC * crack * (2. - d) * 1.6 + glowC * pow(d, 3.) * .9;
        col *= 1. - smoothstep(.0, 1., d) * .55;
        gl_FragColor = vec4(col * uOpen, 1.);
      }`,
  });
  void localX;
  return { mat: m, setFrame(root: THREE.Object3D) { root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert(); } };
}

/** Opaque ice-sheet floor with glinting frost, fracture lines and a glowing radial reveal front. */
export function frostFloorMaterial(clock: Clock, center: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uT: clock, uReveal: { value: 0 }, uCenter: { value: center.clone() } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; uniform float uT; uniform float uReveal; uniform vec3 uCenter;
      ${GL_NOISE}
      void main(){
        vec3 P = vW - uCenter; float d = length(P.xz);
        float edge = (fbm(vec3(P.xz * .4, 7.)) - .5) * 5.;
        if (d > uReveal + edge) discard;
        float front = 1. - smoothstep(0., 2.2, uReveal + edge - d);
        vec3 V = normalize(cameraPosition - vW);
        float n = fbm(vec3(P.xz * .22, 1.)), n2 = fbm(vec3(P.xz * .9, 4.));
        vec3 base = mix(vec3(.04, .16, .30), vec3(.45, .78, .95), smoothstep(.35, .8, n));
        float crack = smoothstep(.92, .99, 1. - abs(vn(vec3(P.xz * .8, 3.)) * 2. - 1.));
        float glint = pow(vn(vec3(P.xz * 6., floor(uT * 5.))), 14.) * 2.;
        float fres = pow(1. - max(V.y, 0.), 3.);
        vec3 col = base * (.55 + .5 * n2) + vec3(.8, .96, 1.) * crack * 1.4 + vec3(1.) * glint + vec3(.55, .85, 1.) * fres * .6;
        col += vec3(.7, .95, 1.) * front * 1.6;
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}
