import * as THREE from 'three';
import type { ArtScene } from '../director';
import type { Player } from '../../player';
import type { Pose } from '../../rig';
import { merge, torso, A_CROSS, A_CROSSED_IDLE } from '../../poses';
import { joint } from '../blocking';
import { GL_NOISE, V, type Clock } from './gfx';

export const KUZIN = 'bangvuc', BORSO = 'quangtoc', AKAI = 'cuongnham';
export const cast = (s: ArtScene): Player[] => [s.c, ...s.mates];
export const who = (s: ArtScene, id: string) => cast(s).find(p => p.char === id);
export const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
export const easeIn = (u: number) => u * u * u;
export const ease = (u: number) => u * u * (3 - 2 * u);
export const cl = (u: number) => Math.min(1, Math.max(0, u));
export const lerp = THREE.MathUtils.lerp;
export const seg = (t: number, a: number, b: number) => cl((t - a) / (b - a));

/** bring a real participant onto a mark, facing a point, revealing it there */
export function enter(s: ArtScene, p: Player | undefined, at: THREE.Vector3, face?: THREE.Vector3) {
  if (!p) return;
  p.pos.copy(at); p.vel.set(0, 0, 0);
  if (face) s.face(p, face);
  if (!p.root.visible) s.show(p, true, false);
}
/** the Player root keeps its own yaw; keep it synced after manual placement */
export const aim = (s: ArtScene, p: Player, at: THREE.Vector3) => s.face(p, at);

export const cam = (s: ArtScene, pos: () => THREE.Vector3, look: () => THREE.Vector3, fov = 50, blend = .25, roll = 0) => s.cam({ pos, look, fov, blend, roll });
export const cut = (s: ArtScene, pos: () => THREE.Vector3, look: () => THREE.Vector3, fov = 50) => s.cam({ pos, look, fov, blend: 0 });
export const faceDir = (p: Player) => V(Math.sin(p.yaw), 0, Math.cos(p.yaw));
export const headOf = (p: Player) => joint(p, 'head');
/** a close-up in front of a fighter's face */
export function faceShot(p: Player, dist = 2.2, side = .5, up = .1) {
  const d = faceDir(p), r = V(d.z, 0, -d.x);
  return { pos: () => headOf(p).addScaledVector(faceDir(p), dist).addScaledVector(r, side).setY(headOf(p).y + up), look: () => headOf(p).setY(headOf(p).y - .03) };
}

/* ---------------------------------------------------------------------------------- seated poses */
const SIT_BASE: Pose = { thighL: [-1.5, 0, .05], kneeL: [1.5, 0, 0], footL: [-.05, 0, 0], thighR: [-1.5, 0, -.05], kneeR: [1.5, 0, 0], footR: [-.05, 0, 0], P: [0, -.5, -.2] };
/** left ankle resting on right knee, right leg planted */
const CROSS_R: Pose = { thighR: [-1.78, .0, .5], kneeR: [1.25, 0, 0], footR: [.2, 0, 0], thighL: [-1.5, 0, -.04], kneeL: [1.52, 0, 0] };
const CROSS_L: Pose = { thighL: [-1.78, 0, -.5], kneeL: [1.25, 0, 0], footL: [.2, 0, 0], thighR: [-1.5, 0, .04], kneeR: [1.52, 0, 0] };
/** Kuzin: right leg crossed, back against the chair, arms folded, head lowered under the visor */
export const SIT_KUZIN: Pose = merge(torso(0, -.18), SIT_BASE, CROSS_R, A_CROSSED_IDLE, { head: [.12, 0, 0] });
/** Borsolino: lounging, left leg over right, one hand dropped, smirk (head tilt) */
export const SIT_BORSO: Pose = merge(torso(.12, -.22, .12), SIT_BASE, CROSS_L, A_CROSS, { head: [-.04, -.22, .1] });
/** Akaikai: rigid, both boots planted wide, fists on the chest */
export const SIT_AKAI: Pose = merge(torso(0, -.08), SIT_BASE, { thighL: [-1.5, 0, .22], thighR: [-1.5, 0, -.22], P: [0, -.5, -.2] }, A_CROSSED_IDLE);
export const LEAN_FWD: Pose = merge(torso(0, .55), { thighL: [-1.25, 0, .12], kneeL: [1.35, 0, 0], thighR: [-1.2, 0, -.12], kneeR: [1.3, 0, 0], footL: [-.2, 0, 0], footR: [-.2, 0, 0], P: [0, -.32, .0] }, { armR: [-.5, .3, -.5], elbowR: [-.5, 0, 0], armL: [-.5, -.3, .5], elbowL: [-.5, 0, 0] });
export const RISE: Pose = merge(torso(0, .2), { thighL: [-.35, 0, .08], kneeL: [.55, 0, 0], thighR: [-.2, 0, -.08], kneeR: [.45, 0, 0], footL: [-.2, 0, 0], footR: [-.2, 0, 0], P: [0, -.1, .0] }, { armR: [-.2, .2, -.4], elbowR: [-.4, 0, 0], armL: [-.2, -.2, .4], elbowL: [-.4, 0, 0] });
export const STAND_ARMS: Pose = merge(torso(0, .02), { thighL: [0, 0, .06], kneeL: [.06, 0, 0], thighR: [.02, 0, -.06], kneeR: [.06, 0, 0], footL: [-.06, 0, -.06], footR: [-.08, 0, .06], P: [0, -.01, 0] }, A_CROSSED_IDLE);
export const KICK_LIGHT: Pose = merge(torso(.3, -.5), { thighR: [-2.3, 0, -.15], kneeR: [.12, 0, 0], footR: [.5, 0, 0], thighL: [.12, 0, .06], kneeL: [.3, 0, 0], P: [0, -.2, 0] }, { armR: [-.5, .3, -.9], elbowR: [-.3, 0, 0], armL: [.6, 0, .9], elbowL: [-.3, 0, 0] });
export const FINGER_GUN: Pose = merge(torso(-.1, -.1), { thighL: [-.1, 0, .07], kneeL: [.1, 0, 0], thighR: [-.1, 0, -.07], kneeR: [.1, 0, 0], P: [0, -.02, 0] },
  { armR: [.5, .35, -.25], elbowR: [-1.05, 0, 0], handR: [.4, 0, 0], armL: [-1.45, -.15, .22], elbowL: [-.04, 0, 0], handL: [1.55, 0, 0] });
export const SNAP: Pose = merge(torso(.1, 0), { thighL: [-.1, 0, .07], kneeL: [.1, 0, 0], thighR: [-.1, 0, -.07], kneeR: [.1, 0, 0] }, { armR: [-1.3, .3, -.5], elbowR: [-1.9, 0, 0], handR: [.5, 0, 0], armL: [.1, 0, .2], elbowL: [-.2, 0, 0] });
export const CROSS_WRIST: Pose = merge(torso(0, -.1), { thighL: [-.1, 0, .09], kneeL: [.1, 0, 0], thighR: [-.1, 0, -.09], kneeR: [.1, 0, 0], P: [0, -.02, 0] },
  { armR: [-2.2, .9, -.2], elbowR: [-.9, 0, 0], handR: [.6, 0, 0], armL: [-2.2, -.9, .2], elbowL: [-.9, 0, 0], handL: [.6, 0, 0] });
export const FIST_SKY: Pose = merge(torso(0, -.3), { thighL: [-.5, 0, .22], kneeL: [.7, 0, 0], thighR: [.25, 0, -.2], kneeR: [.35, 0, 0], P: [0, -.2, 0] },
  { armR: [-2.95, .1, -.2], elbowR: [-.1, 0, 0], handR: [1.5, 0, 0], armL: [-.2, 0, .6], elbowL: [-.5, 0, 0] });
export const PUNCH_UP_WIND: Pose = merge(torso(-.5, .2), { thighL: [-.9, 0, .15], kneeL: [1.0, 0, 0], thighR: [.5, 0, -.12], kneeR: [.2, 0, 0], P: [0, -.2, .05] }, { armR: [.8, 0, -.4], elbowR: [-.4, 0, 0], handR: [1.4, 0, 0], armL: [-.6, .3, .5], elbowL: [-.7, 0, 0] });

/** sample a pose sequence into the rig every frame (anticipation → impact → follow-through) */
export function play(s: ArtScene, p: Player, keys: [number, Pose][], u: number, snap = true) { s.animate(p, keys, u, snap); }

/* ----------------------------------------------------------------------------------- plasma sphere */
export function plasmaMaterial(clock: Clock, heat = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uT: clock, uHeat: { value: heat }, uFade: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vW; varying vec3 vO; void main(){ vN = normalize(mat3(modelMatrix) * normal); vO = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vW; varying vec3 vO; uniform float uT; uniform float uHeat; uniform float uFade;
      ${GL_NOISE}
      void main(){
        vec3 V = normalize(cameraPosition - vW); float f = 1. - abs(dot(normalize(vN), V));
        float g = fbm(vO * 3.2 + vec3(0., uT * .9, uT * .4)) , g2 = fbm(vO * 7. - uT * .8);
        float cell = smoothstep(.35, .75, g) * .8 + g2 * .5;
        vec3 hot = mix(vec3(1., .42, .05), vec3(1., .98, .8), clamp(cell * uHeat, 0., 1.));
        vec3 col = hot * (1.2 + cell * 1.8) + vec3(1., .7, .3) * pow(f, 2.) * 2.2;
        gl_FragColor = vec4(col, clamp(.32 + f * .7 + cell * .3, 0., 1.) * uFade);
      }`,
  });
}
export const glowBasic = (c: number, k = 2.4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
export const additive = (c: number, k = 1.6, o = .9) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

/** a cheap pose-driven falling-shard burst whose pieces start as a tight blob at `at` */
export function burst(s: ArtScene, at: THREE.Vector3, n: number, colors: [number, number], speed = 14, life = 1.8, size = .3, spread: 'sphere' | 'up' | 'disc' | 'cone' | 'ring' | 'line' | 'implode' = 'sphere', gravity = 14) {
  s.vfx.particles({ at, n, life, speed, spread, colors, gravity, size });
}
