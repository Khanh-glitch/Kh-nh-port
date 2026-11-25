import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, lerp, easeOut, hush } from './kit';
import { audio } from '../audio';
import { THEMES } from '../fx';
import { merge, torso } from '../poses';
import type { Pose } from '../rig';
import type { GarouModel } from '../garouModel';
import type { Garou } from '../garou';
import { LimbRibbon } from '../charVfx';
import {
  L_MARTIAL, L_HORSE, L_STEP_IN, L_STEP_IN_R, L_FLY_KNEE_L, L_ROUNDHOUSE_R, L_HOOK_KICK_L, L_LOW_SWEEP,
  GA_WATER_GUARD, GA_PUNCH_R, GA_PUNCH_L, GA_HOOK_L, GA_ELBOW_R, GA_DOUBLE_CHAMBER, GA_DOUBLE_PALM, GA_UPPERCUT_R, GA_REDIRECT_FLOW,
} from '../garouMoves';

/* =====================================================================================
 * GARUO — QUÁI HỌA THẦN SÁT QUYỀN (Monster Calamity God Slayer Fist). 3v3 Ultimate Art · R.
 *
 *   windup  low centre of gravity, open hands, blue airflow curling round arms / shoulders / legs, cracks
 *   travel  hyper-sonic burst with staggered body afterimages
 *   I    0.00–3.40  Lưu Thủy × Toàn Phong — two independent trail systems (cyan rapids / razor wind)
 *   II   3.40–4.60  Bán Quỷ — crimson veins, black-red vortex, eye close-up
 *   III  4.60–6.45  God Slayer Instant Attack — fists, elbows, knees, knife-hands, spiral lattice
 *   IV   6.45–7.30  stillness, weight onto the pivot foot
 *   V    7.30–8.05  God Slayer Ascending Attack — belly → chest → head, launcher
 *   VI   8.05–9.10  low camera, leap, mid-air spin, everything converges on the raised arm
 *   VII  9.10–11.2  giant crescent knife-hand cut, standing scar in space, layered detonation
 * Keeps the grab and 100 damage budget. The new choreography defines the damage fractions and timing.
 * ===================================================================================== */

const D2R = Math.PI / 180;
const CY = 0x2ce8ff, ICE = 0xcff8ff, WHITE = 0xffffff, CRIM = 0xff2e58, DEEP = 0x07303f, VOID = 0x14030c, TEAL = 0x80ffdf;

// ------------------------------------------------------------------ pose vocabulary (Garuo's own rig vocabulary)
const PO: Record<string, Pose> = {
  open: merge(torso(-0.2, 0.55), L_HORSE, {
    armL: [-0.7, -0.55, 0.95], elbowL: [-0.5, 0, 0], handL: [-0.5, 0.3, -0.2],
    armR: [-0.7, 0.55, -0.95], elbowR: [-0.5, 0, 0], handR: [-0.5, -0.3, 0.2], P: [0, -0.34, 0.06],
  }),
  rush: merge(torso(-0.25, 0.95), L_STEP_IN, GA_WATER_GUARD, { P: [0, -0.3, 0.12] }),
  hookL: merge(torso(0.6, 0.2), L_MARTIAL, GA_HOOK_L),
  redirect: merge(torso(0.2, 0.3), L_HORSE, GA_REDIRECT_FLOW),
  punchR: merge(torso(-0.9, 0.4), L_STEP_IN, GA_PUNCH_R),
  punchL: merge(torso(0.8, 0.4), L_STEP_IN_R, GA_PUNCH_L),
  knifeR: merge(torso(-1.0, 0.2), L_STEP_IN, { armR: [-1.4, -0.9, -0.3], elbowR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [0.5, 0.3, 0.4], elbowL: [-1.7, 0, 0] }),
  lowSweep: merge(torso(-0.8, 0.45), L_LOW_SWEEP, { armL: [0.4, 0, 0.6], armR: [-0.8, 0, -0.4] }),
  upperL: merge(torso(0.7, -0.1), L_STEP_IN_R, { armL: [-2.3, -0.3, 0.4], elbowL: [-0.8, 0, 0], armR: [0.5, 0.3, -0.3], elbowR: [-1.8, 0, 0] }),
  upperR: merge(torso(-0.95, -0.28), L_STEP_IN, GA_UPPERCUT_R),
  roundhouse: merge(torso(0.95, -0.28, -0.35), L_ROUNDHOUSE_R, { armL: [0.55, 0, 0.5], armR: [-0.8, 0, -0.5] }),
  hookKick: merge(torso(-0.95, -0.25, 0.38), L_HOOK_KICK_L, { armR: [0.55, 0, -0.5], armL: [-0.7, 0, 0.4] }),
  knee: merge(torso(0.35, -0.22), L_FLY_KNEE_L, GA_PUNCH_R),
  elbowR: merge(torso(-0.9, 0.3), L_STEP_IN, GA_ELBOW_R),
  palms: merge(torso(0, 0.6), L_STEP_IN, GA_DOUBLE_PALM),
  still: merge(torso(-0.75, -0.15, 0.42), L_MARTIAL, GA_DOUBLE_CHAMBER, { P: [0, -0.3, 0], head: [-0.15, 0.1, 0.1] }),
  coil: merge(torso(-0.55, 0.32), L_HORSE, GA_DOUBLE_CHAMBER),
  liverHook: merge(torso(0.9, 0.3), L_STEP_IN, { armL: [-0.9, -0.3, 0.9], elbowL: [-1.7, 0, 0], handL: [0, 0, 1.2], armR: [0.5, 0.3, -0.3], elbowR: [-1.8, 0, 0] }),
  liverHookR: merge(torso(-0.9, 0.3), L_STEP_IN_R, { armR: [-0.9, 0.3, -0.9], elbowR: [-1.7, 0, 0], handR: [0, 0, -1.2], armL: [0.5, -0.3, 0.3], elbowL: [-1.8, 0, 0] }),
  fly: merge(torso(1.2, 0.2), { thighL: [-1.3, 0, 0.3], kneeL: [1.8, 0, 0], thighR: [-0.5, 0, -0.3], kneeR: [1.4, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0] }, GA_REDIRECT_FLOW),
  raised: merge(torso(-0.2, -0.35), { thighL: [-1.2, 0, 0.25], kneeL: [1.7, 0, 0], thighR: [-0.4, 0, -0.25], kneeR: [1.3, 0, 0], footL: [-0.3, 0, 0], footR: [-0.3, 0, 0] }, {
    armR: [-3.05, 0, -0.12], elbowR: [-0.04, 0, 0], handR: [-0.6, 0, 0], armL: [-0.9, -0.3, 0.55], elbowL: [-1.1, 0, 0], handL: [-0.4, 0, 0],
  }),
  chop: merge(torso(-0.5, 1.0), { thighL: [-1.0, 0, 0.2], kneeL: [1.3, 0, 0], thighR: [0.2, 0, -0.2], kneeR: [0.5, 0, 0], footL: [-0.3, 0, 0], footR: [-0.3, 0, 0] }, {
    armR: [-1.45, 0, -0.1], elbowR: [-0.04, 0, 0], handR: [-0.7, 0, 0], armL: [0.5, -0.2, 0.5], elbowL: [-1.5, 0, 0], handL: [-0.3, 0, 0],
  }),
  land: merge(torso(-0.2, 0.7), L_HORSE, GA_DOUBLE_CHAMBER, { armR: [-0.4, 0, -0.5], elbowR: [-0.5, 0, 0] }),
};

type Fx = 'circle' | 'claw' | 'thrust' | 'knee' | 'elbow' | 'blade';
type Hand = 'L' | 'R' | 'FL' | 'FR' | 'LR';
interface Strike { t: number; a: number; r: number; hand: Hand; fx: Fx; pose: Pose; cy: number; vy: number; push: number; spin: number; frac: number; big?: boolean; water: boolean }
const S1 = (t: number, aDeg: number, r: number, hand: Hand, fx: Fx, pose: Pose, cy: number, vy: number, push: number, spin: number, o: { big?: boolean; frac?: number } = {}): Strike =>
  ({ t, a: aDeg * D2R, r, hand, fx, pose, cy, vy, push, spin, frac: o.frac ?? 0.024, big: o.big, water: hand === 'L' || hand === 'FL' });

// I — Water (L / FL: soft circular redirects) and Wind (R / FR: razor twists). Low → high, front → back → flanks.
const PHASE1: Strike[] = [
  S1(0.04, 0, 1.75, 'L', 'circle', PO.hookL, 0, 1.0, 2.2, 3),
  S1(0.30, 55, 1.9, 'R', 'thrust', PO.punchR, 0, 1.0, 3.2, -3),
  S1(0.52, 105, 1.9, 'L', 'circle', PO.redirect, 0, 1.0, 2.0, 4),
  S1(0.74, 150, 2.0, 'R', 'blade', PO.knifeR, 0, 1.1, 3.0, -5),
  S1(0.98, 195, 1.9, 'FR', 'claw', PO.lowSweep, 0, 1.45, 2.4, 6, { big: true }),
  S1(1.22, 240, 2.0, 'L', 'circle', PO.upperL, 0.15, 1.7, 2.2, 4),
  S1(1.44, 290, 2.0, 'FR', 'claw', PO.roundhouse, 0.4, 1.9, 3.8, -6, { big: true }),
  S1(1.68, 335, 2.0, 'LR', 'circle', PO.redirect, 0.3, 1.1, 1.6, 0),
  S1(2.02, 20, 1.9, 'FL', 'claw', PO.hookKick, 0.15, 1.0, 3.4, 5),
  S1(2.24, 70, 1.9, 'R', 'thrust', PO.punchR, 0, 1.0, 3.2, -4),
  S1(2.44, 120, 2.0, 'L', 'circle', PO.hookL, 0, 1.1, 2.4, 4),
  S1(2.64, 165, 1.9, 'R', 'blade', PO.knifeR, 0, 1.3, 3.0, -5),
  S1(2.86, 215, 1.9, 'FL', 'knee', PO.knee, 0.25, 1.8, 2.5, 3),
  S1(3.10, 270, 1.8, 'LR', 'blade', PO.palms, 0, 0.9, 5.0, 0, { big: true, frac: 0.04 }),
];

// III — God Slayer Instant Attack: 16 blows, 0.11 s apart.
const TYPES: { pose: Pose; hand: Hand; fx: Fx }[] = [
  { pose: PO.punchR, hand: 'R', fx: 'thrust' }, { pose: PO.elbowR, hand: 'R', fx: 'elbow' },
  { pose: PO.knee, hand: 'FL', fx: 'knee' }, { pose: PO.knifeR, hand: 'R', fx: 'blade' },
  { pose: PO.punchL, hand: 'L', fx: 'thrust' }, { pose: PO.hookKick, hand: 'FL', fx: 'claw' },
  { pose: PO.upperR, hand: 'R', fx: 'circle' }, { pose: PO.palms, hand: 'LR', fx: 'blade' },
];
const PHASE3: Strike[] = Array.from({ length: 16 }, (_, i) => {
  const ty = TYPES[i % TYPES.length];
  return {
    t: 4.64 + i * 0.11, a: (i * 2.2 + 0.7) % (Math.PI * 2), r: 1.65 + (i % 3) * 0.22, hand: ty.hand, fx: ty.fx, pose: ty.pose,
    cy: i % 4 === 3 ? 0.55 : 0, vy: 1.15 + Math.sin(i * 0.9) * 0.45, push: 3.4 + (i % 3) * 0.6, spin: (i % 2 ? -1 : 1) * 7, frac: 0.02, big: i === 15, water: ty.hand === 'L' || ty.hand === 'FL',
  };
});

// ------------------------------------------------------------------ per-art state
interface GS {
  off: THREE.Vector3; vel: THREE.Vector3; vy: number; ty: number; vyRate: number; spin: number; spinv: number; tx: number; tz: number; yaw0: number;
  hold: boolean; demon: boolean;
  goal: THREE.Vector3 | null; gRate: number; gy: number; gty: number; gyRate: number; cspin: number; cspinv: number; cx: number; faceV: boolean; faceDir: THREE.Vector3 | null;
  ghostT: number; ghostCol: number; fxT: number;
  fz: THREE.Vector3; fr: THREE.Vector3; V0: THREE.Vector3; G: THREE.Vector3; Dn: THREE.Vector3;
}
function S(s: ArtScene): GS {
  let st = s.vars.gs as GS | undefined;
  if (st) return st;
  const o = s.origin;
  // Point the finale toward the side with the most room.
  const a = Math.hypot(o.x + s.fwd.x * 10, o.z + s.fwd.z * 10), b = Math.hypot(o.x - s.fwd.x * 10, o.z - s.fwd.z * 10);
  const fz = (a <= b ? s.fwd : s.fwd.clone().negate()).clone();
  const fr = new THREE.Vector3(fz.z, 0, -fz.x);
  const G = clampXZ(o.clone().addScaledVector(fz, 9).setY(0), s.g.world.limit - 5);
  const V0 = o.clone().setY(9.2);
  const Dn = G.clone().sub(V0).normalize();
  st = {
    off: V(), vel: V(), vy: s.v.pos.y, ty: 1.0, vyRate: 8, spin: 0, spinv: 0, tx: 0, tz: 0, yaw0: s.v.root.rotation.y,
    hold: false, demon: false,
    goal: null, gRate: 40, gy: 0, gty: 0, gyRate: 24, cspin: 0, cspinv: 0, cx: 0, faceV: true, faceDir: null,
    ghostT: 0, ghostCol: 0, fxT: 0, fz, fr, V0, G, Dn,
  } as GS;
  s.vars.gs = st;
  return st;
}

const model = (s: ArtScene) => s.c.m as GarouModel;
const TRAILS = ['fistR', 'fistL', 'heelR', 'heelL'] as const;
function leaseForm(s: ArtScene) {
  if (s.g.headless || s.vars.formLease) return;
  s.vars.formLease = true;
  const garou = s.c as Garou, stage = garou.evoStage;
  const m = model(s), eyes = [m.eyeR, m.eyeL];
  const eyeScale = eyes.map(e => e.scale.clone());
  const mats = [...new Set([...m.hairMeshes, ...eyes].map(mesh => mesh.material as THREE.MeshToonMaterial))];
  const ink = mats.map(mat => [mat.color.clone(), mat.emissive.clone()] as const);
  const armor = m.evoArmor.visible, veins = m.evoVeins.map(v => v.visible);
  s.onExit(() => {
    mats.forEach((mat, i) => { mat.color.copy(ink[i][0]); mat.emissive.copy(ink[i][1]); });
    eyes.forEach((eye, i) => eye.scale.copy(eyeScale[i]));
    m.evoArmor.visible = armor; m.evoVeins.forEach((v, i) => { v.visible = veins[i]; });
    if (garou.evoStage !== stage) garou.syncEvolutionVisuals();
  });
}
function awaken(s: ArtScene) {
  if (s.g.headless) return;
  const m = model(s);
  m.hairMeshes.forEach(mesh => { const mat = mesh.material as THREE.MeshToonMaterial; mat.color.setHex(0x351c2b); mat.emissive.setHex(0x500c21); });
  (m.eyeR.material as THREE.MeshToonMaterial).emissive.setHex(0xe01030);
  m.evoArmor.visible = true; m.evoVeins.forEach(v => { v.visible = true; });
}
type LimbKey = 'fistR' | 'fistL' | 'heelR' | 'heelL';
function limb(s: ArtScene, k: LimbKey): THREE.Vector3 {
  const o = model(s)[k];
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(new THREE.Vector3());
}
function joint(s: ArtScene, k: 'head' | 'chest' | 'hips' | 'armL' | 'armR' | 'elbowL' | 'elbowR' | 'footL' | 'footR'): THREE.Vector3 {
  const o = s.c.rig.j[k];
  o.updateWorldMatrix(true, false);
  return o.getWorldPosition(new THREE.Vector3());
}
function trails(s: ArtScene, R: boolean, L: boolean, FR: boolean, FL: boolean) {
  if (s.g.headless) return;
  s.vars.limbFlags = [R, L, FR, FL];
  if (s.vars.limbInk) return;
  s.vars.limbInk = true;
  const { g, c } = s, axis = V(), point = V();
  TRAILS.forEach((key, i) => {
    const ray = i % 2 === 0;
    const trail = new LimbRibbon(g.scene, ray ? ICE : CY, WHITE, g.fx.timeU, ray ? .19 : .31);
    trail.mesh.name = `art-garou-${key}`;
    s.vfx.attach(trail.mesh, s.def.dur + 2, (_k, dt) => {
      if (dt <= 0) return;
      const demon = !!(s.vars.gs as GS | undefined)?.demon;
      const f = c.facing(); axis.set(-f.z, .32, f.x).normalize();
      const anchor = model(s)[key]; anchor.updateWorldMatrix(true, false); anchor.getWorldPosition(point);
      const active = (s.vars.limbFlags as boolean[])[i];
      if (trail.alpha < .012) for (const p of [...trail.ptsA, ...trail.ptsB]) p.copy(point);
      trail.setStyle(ray ? (demon ? CRIM : ICE) : CY, ray && demon ? 0xffb868 : ICE, ray);
      trail.push(point, axis, active);
    });
  });
}
const handFlags = (h: Hand): [boolean, boolean, boolean, boolean] => [h === 'R' || h === 'LR', h === 'L' || h === 'LR', h === 'FR', h === 'FL'];
const ringPos = (s: ArtScene, a: number, r: number) => s.origin.clone().addScaledVector(s.fwd, -Math.cos(a) * r).addScaledVector(s.right, Math.sin(a) * r);
const yawOf = (d: THREE.Vector3) => Math.atan2(d.x, d.z);
const clampXZ = (p: THREE.Vector3, lim: number) => { const r = Math.hypot(p.x, p.z); if (r > lim) { p.x *= lim / r; p.z *= lim / r; } return p; };

// ------------------------------------------------------------------ camera vocabulary
type Vf = THREE.Vector3 | (() => THREE.Vector3);
function cam(s: ArtScene, pos: Vf, look: Vf, fov: number, blend: number) { s.cam({ pos, look, fov, blend }); }
const mid = (s: ArtScene, y = 1.15) => s.c.pos.clone().add(s.v.pos).multiplyScalar(0.5).setY(y + (s.c.pos.y + s.v.pos.y) * 0.25);
/** over-the-shoulder tracking: sits behind Garuo, always looking through him at the foe */
function trackBehind(s: ArtScene, back = 2.7, side = 1.2, up = 1.15, fov = 42, blend = 0.1) {
  cam(s, () => { const d = s.c.pos.clone().sub(s.v.pos).setY(0); if (d.lengthSq() < 1e-4) d.copy(s.fwd).negate(); d.normalize(); const r = new THREE.Vector3(d.z, 0, -d.x); return s.c.pos.clone().addScaledVector(d, back).addScaledVector(r, side).setY(s.c.pos.y + up); },
    () => s.v.pos.clone().setY(s.v.pos.y + 1.15), fov, blend);
}
/** world-fixed side tracking that follows the pair */
function trackSide(s: ArtScene, yawOff: number, dist: number, h: number, fov = 46, blend = 0.1) {
  cam(s, () => { const m = mid(s), yaw = yawOf(s.fwd) + yawOff; return new THREE.Vector3(m.x + Math.sin(yaw) * dist, h + m.y * 0.4, m.z + Math.cos(yaw) * dist); }, () => mid(s), fov, blend);
}
function lowUp(s: ArtScene, yawOff: number, dist: number, fov = 52, blend = 0.1, focus: () => THREE.Vector3 = () => mid(s)) {
  cam(s, () => { const m = focus(), yaw = yawOf(s.fwd) + yawOff; return new THREE.Vector3(m.x + Math.sin(yaw) * dist, 0.35, m.z + Math.cos(yaw) * dist); }, () => focus().clone().add(V(0, 0.6, 0)), fov, blend);
}
function headPos(s: ArtScene) { return joint(s, 'head').add(V(0, 0.03, 0)); }
/** face close-up: lens a hand's breadth from Garuo's eyes */
function eyeShot(s: ArtScene, side: number, dist: number, fov: number, blend = 0.05) {
  cam(s, () => { const f = s.c.facing(new THREE.Vector3()).setY(0).normalize(), r = new THREE.Vector3(f.z, 0, -f.x); return headPos(s).addScaledVector(f, dist).addScaledVector(r, side); }, () => headPos(s), fov, blend);
}

// ------------------------------------------------------------------ procedural geometry
const hdr = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k);
const BLADE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BLADE_FS = `uniform vec3 uC1; uniform vec3 uC2; uniform float uA; varying vec2 vUv;
  void main(){ float v = vUv.y; float b = floor(pow(v, 1.5) * 4.0) / 3.0; vec3 c = mix(uC2, uC1, b); float core = step(0.8, v); c = mix(c, vec3(3.4), core);
    float e = 1.0 - smoothstep(0.82, 1.0, abs(vUv.x * 2.0 - 1.0));
    gl_FragColor = vec4(c * (0.3 + 1.5 * b + core) * uA * (0.45 + 0.55 * e), 1.0); }`;
/** swept-back crescent sheet with razor tips; local +Z is the direction of travel, tips point +Y */
function crescentSheet(R: number, T: number, arc: number, sweep: number, c1: number, c2: number) {
  const N = 44, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N * 2 - 1, ph = u * arc, px = R * Math.sin(ph), py = R * (1 - Math.cos(ph)), rx = Math.sin(ph), ry = -Math.cos(ph);
    const t = T * Math.pow(Math.max(0, 1 - Math.abs(u)), 0.75), pz = -Math.pow(Math.abs(u), 1.4) * sweep;
    pos.push(px + rx * t * 0.6, py + ry * t * 0.6, pz, px - rx * t * 0.4, py - ry * t * 0.4, pz);
    uv.push(i / N, 1, i / N, 0);
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ vertexShader: BLADE_VS, fragmentShader: BLADE_FS, uniforms: { uC1: { value: hdr(c1, 1.7) }, uC2: { value: new THREE.Color(c2) }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  return { mesh, mat };
}
function lensShape(L: number, W: number) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(L * 0.5, W, L, 0); sh.quadraticCurveTo(L * 0.5, -W, 0, 0);
  return new THREE.ShapeGeometry(sh, 28);
}
/** a tube helix; many of these crossing at different tilts form the spiral lattice around the foe */
function helixTube(s: ArtScene, center: THREE.Vector3, r0: number, r1: number, h: number, turns: number, phase: number, col: number, thick: number, life: number, tx: number, tz: number, k = 2.2) {
  if (s.g.headless) return;
  const N = s.full ? 44 : 27, pts: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) { const u = i / N, a = phase + u * turns * Math.PI * 2, r = lerp(r0, r1, Math.sin(u * Math.PI) * 0.6 + u * 0.4); pts.push(V(Math.cos(a) * r, (u - 0.5) * h, Math.sin(a) * r)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), s.full ? 58 : 36, thick, 4, false);
  const mat = new THREE.MeshBasicMaterial({ color: hdr(col, k), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat)); g.position.copy(center); g.rotation.set(tx, 0, tz);
  s.vfx.attach(g, life, (kk) => {
    const a = 1 - kk, gr = Math.min(1, a * life / 0.16);
    g.scale.set(gr * (1 + a * 0.4), 0.6 + 0.4 * gr, gr * (1 + a * 0.4)); g.rotation.y = phase + a * 3.4; mat.opacity = Math.min(1, kk * 2.4) * Math.min(1, a * 16);
  });
}

// ------------------------------------------------------------------ frame tick (runs once per script frame)
function tick(s: ArtScene) {
  const st = S(s), dt = s.dt, c = s.c, v = s.v;
  // the shared frozen-caster rig rate is slow; martial poses need to snap
  c.m.rig.update(dt, 26); v.m.rig.update(dt, 14);
  if (!s.finished && !st.hold) {
    st.vel.multiplyScalar(Math.exp(-7 * dt)); st.off.addScaledVector(st.vel, dt); st.off.multiplyScalar(Math.exp(-2.4 * dt));
    st.spin += st.spinv * dt; st.spinv *= Math.exp(-2.0 * dt);
    st.vy += (st.ty - st.vy) * (1 - Math.exp(-st.vyRate * dt));
    s.place(v, s.rel(0, 0, st.vy).add(st.off));
    v.root.rotation.set(st.tx, st.yaw0 + st.spin, st.tz);
  }
  if (st.goal) { const k = 1 - Math.exp(-st.gRate * dt); c.pos.x = lerp(c.pos.x, st.goal.x, k); c.pos.z = lerp(c.pos.z, st.goal.z, k); }
  st.gy += (st.gty - st.gy) * (1 - Math.exp(-st.gyRate * dt));
  c.pos.y = Math.max(0, st.gy);
  if (st.faceDir) s.face(c, c.pos.clone().add(st.faceDir)); else if (st.faceV) s.face(c, v.pos);
  st.cspin += st.cspinv * dt;
  c.root.rotation.set(st.cx, c.yaw + st.cspin, 0);
}
/** body afterimages: several layers with different lag so the limbs read as separately delayed */
function ghosts(s: ArtScene, gap: number, cols: number[]) {
  if (s.g.headless) return;
  const st = S(s); st.ghostT -= s.dt;
  if (st.ghostT > 0) return;
  st.ghostT = gap * (s.full ? 1.75 : 3.2); st.ghostCol++;
  s.g.fx.ghost(s.c.root, cols[st.ghostCol % cols.length], 0.16 + (st.ghostCol % 3) * 0.13, 0.5);
}
function glide(s: ArtScene, to: THREE.Vector3, rate = 40, cy = 0) { const st = S(s); st.goal = clampXZ(to.clone(), s.g.world.limit - 0.8); st.gRate = rate; st.gty = cy; }

// ------------------------------------------------------------------ strikes
function strikeBegin(s: ArtScene, k: Strike, demon: boolean) {
  const st = S(s), c = s.c;
  const from = c.pos.clone();
  s.afterimage(c, k.water ? CY : demon ? CRIM : ICE, 0.3);
  const dest = ringPos(s, k.a, k.r);
  glide(s, dest, 46, k.cy);
  st.faceV = true; st.faceDir = null;
  s.pose(c, k.pose);
  const [R, L, FR, FL] = handFlags(k.hand); trails(s, R || demon, L || demon, FR, FL);
  s.g.fx.dashLine(from.setY(from.y + 0.1), dest.setY(c.pos.y + 0.1), THEMES.garou, 1.0);
  audio.martialSwing(k.big ? 1.1 : 0.8);
}
function strikeContact(s: ArtScene, k: Strike, demon: boolean, index: number) {
  const st = S(s), c = s.c, v = s.v;
  const dir = v.pos.clone().sub(c.pos).setY(0); if (dir.lengthSq() < 1e-4) dir.copy(s.fwd); dir.normalize();
  const hand: LimbKey = k.hand === 'L' ? 'fistL' : k.hand === 'FR' ? 'heelR' : k.hand === 'FL' ? 'heelL' : 'fistR';
  const at = s.vpos(0.95 + (k.cy > 0.2 ? 0.2 : 0) + (index % 3) * 0.12);
  const hp = limb(s, hand); if (hp.distanceTo(at) < 2.4) at.lerp(hp, 0.35);
  const col = demon ? (index % 2 ? CRIM : CY) : k.water ? CY : ICE;
  const col2 = demon ? (index % 2 ? 0x300612 : DEEP) : DEEP;
  const yaw = yawOf(dir);
  const sgn = index % 2 ? 1 : -1;
  switch (k.fx) {
    case 'circle': // soft arcs that wrap round the foe, redirecting like a current
      s.vfx.crescent(at, yaw + Math.PI / 2, sgn * 0.5 + index * 0.4, 1.9, col, col2, 0.34, { width: 0.3, arc: Math.PI * 1.45, pitch: sgn * 0.45 });
      s.vfx.crescent(at.clone().add(V(0, 0.1, 0)), yaw + Math.PI / 2, sgn * 0.5 + index * 0.4 + 0.5, 1.3, WHITE, col, 0.26, { width: 0.1, arc: Math.PI * 1.1, pitch: sgn * 0.45 });
      break;
    case 'claw': // three parallel razor strands (claw marks)
      for (let j = -1; j <= 1; j++) s.vfx.crescent(at.clone().add(V(0, j * 0.24, 0)), yaw + Math.PI / 2, 0.9 * sgn + j * 0.08, 2.6, j === 0 ? WHITE : col, col2, 0.3, { width: 0.07, arc: Math.PI * 0.85, pitch: 0.2 });
      break;
    case 'blade': // knife-hand: one long wind blade with a tail
      s.vfx.crescent(at, yaw + Math.PI / 2, sgn * 0.25, 3.1, WHITE, col, 0.36, { width: 0.1, arc: Math.PI * 1.0, pitch: 0.05 });
      s.vfx.crescent(at.clone().add(V(0, -0.12, 0)), yaw + Math.PI / 2, sgn * 0.25, 2.5, col, col2, 0.3, { width: 0.2, arc: Math.PI * 0.9, pitch: 0.05 });
      break;
    case 'elbow':
      s.vfx.crescent(at, yaw + Math.PI / 2, sgn * 1.1, 1.5, col, col2, 0.26, { width: 0.26, arc: Math.PI * 0.8, pitch: -0.3 });
      s.g.fx.cvfx.machStrike(at, dir, 0.55, col, WHITE);
      break;
    case 'knee':
      s.g.fx.cvfx.machStrike(at, V(dir.x * 0.4, 0.9, dir.z * 0.4), 0.8, col, WHITE);
      s.vfx.crescent(at, yaw + Math.PI / 2, Math.PI / 2, 1.9, col, col2, 0.3, { width: 0.2, arc: Math.PI * 0.9, pitch: 0 });
      break;
    default: // thrust: mach cone along the line of force
      s.g.fx.cvfx.machStrike(at.clone().addScaledVector(dir, -0.3), dir, k.big ? 1.1 : 0.7, col, WHITE);
  }
  // each blow owns one pressure shell + sparks, sized by its weight
  s.vfx.shock(at, (k.big ? 3.2 : 1.7) + (index % 3) * 0.2, col, k.big ? 0.4 : 0.26);
  s.vfx.particles({ at, n: k.big ? 40 : 18, speed: k.big ? 12 : 8, life: 0.4, colors: [WHITE, col], size: 0.09, drag: 3.2, spread: 'sphere' });
  s.g.fx.light(at, col, k.big ? 16 : 10, 0.2, 9);
  if (k.big) { s.vfx.shock(at.clone().setY(0.08), 4.5, col, 0.5, { ground: true }); s.g.post.shockAt(at, 0.55, 1.2, 0.4); }
  audio.martialHit(k.big ? 'heavy' : 'light');
  s.hit(k.frac, { sfx: k.big ? 'heavy' : 'light', power: k.big ? 0.7 : 0.35 });
  s.stop(k.big ? 0.045 : 0.022); s.shake(k.big ? 0.4 : 0.18);
  // the foe is bumped, spun and drawn back by the real direction of the blow
  st.vel.addScaledVector(dir, k.push * 1.7); st.spinv += k.spin; st.ty = k.vy; st.vyRate = 10;
  st.tx = THREE.MathUtils.clamp(st.tx + dir.z * 0.12 * sgn, -0.5, 0.5); st.tz = THREE.MathUtils.clamp(st.tz - dir.x * 0.12 * sgn, -0.5, 0.5);
  s.pose(v, index % 2 ? P.hurt : P.airSpread);
}

// ------------------------------------------------------------------ the art
export const garouArt: ArtDef = {
  id: 'garou', name: 'QUÁI HỌA THẦN SÁT QUYỀN', vi: 'Lưu Thủy × Toàn Phong — võ thuật tối thượng của Garuo', style: 'speed',
  trigger: { kind: 'grab', range: 9, speed: 34 }, dmg: 100, dur: 11.2, col: [0x5ae6ff, 0xffffff, 0x07303f], authoredResolution: true, authoredHitFx: true,
  motif: { notes: [0, 3, 5, 7, 10], base: 294, type: 'triangle' },

  // ---- windup (0.45 s): low centre of gravity, open hands, forward lean; blue airflow round arms / shoulders / legs
  startup(s, k) {
    const c = s.c, g = s.g, u = Math.min(1, k / 0.3);
    s.pose(c, PO.open);
    c.rig.update(1 / 60, 22);
    if (g.headless) return;
    const spots = [limb(s, 'fistL'), limb(s, 'fistR'), joint(s, 'armL'), joint(s, 'armR'), limb(s, 'heelL'), limb(s, 'heelR')];
    for (const p of spots) {
      if (Math.random() > 0.55 + u * 0.4) continue;
      const a = Math.random() * Math.PI * 2;
      g.fx.glow.spawn(p.x + Math.cos(a) * 0.3, p.y + (Math.random() - 0.3) * 0.3, p.z + Math.sin(a) * 0.3, -Math.sin(a) * 4.5, 1.2 + Math.random() * 1.5, Math.cos(a) * 4.5, 0.4, 0.07, Math.random() < 0.3 ? WHITE : CY, -0.4, 1.4);
    }
    const n = (s.vars.wc as number) ?? 0;
    if (n < 2 && u > 0.25 + n * 0.5) { s.vars.wc = n + 1; g.fx.crack(c.pos.clone(), 1.7 + n * 0.9, CY); g.fx.ring(c.pos, 2.2 + n, ICE, 0.35); audio.martialSwing(0.6); g.shake(0.15 + n * 0.1); }
    if (Math.random() < 0.6) g.fx.chargeIn(c.pos.clone().setY(c.pos.y + 0.9), Math.random() < 0.5 ? CY : ICE, 2, 2.2);
  },

  // ---- travel: vanish from the start spot in a hyper-sonic burst, leaving body afterimages with different lag
  travelFx(s, dt) {
    const c = s.c, g = s.g;
    s.pose(c, PO.rush);
    if (g.headless) return;
    const t = ((s.vars.tf as number) ?? 0) + dt;
    if (!s.vars.tf) {
      for (const [life, col, a] of [[0.28, CY, 0.55], [0.5, ICE, 0.42], [0.8, CY, 0.3]] as [number, number, number][]) g.fx.ghost(c.root, col, life, a);
      g.fx.ring(c.pos, 3.2, ICE, 0.3); g.fx.crack(c.pos.clone(), 2.3, CY); g.fx.dustPuff(c.pos, 10, 0xd8e4ec, 1.4); g.shake(0.25);
      audio.martialSwing(1.2);
    }
    s.vars.tf = t;
    const last = (s.vars.tg as number) ?? -1;
    if (t - last > (s.full ? .045 : .083)) { s.vars.tg = t; g.fx.ghost(c.root, (Math.floor(t / 0.022) % 2) ? CY : WHITE, 0.2 + Math.random() * 0.3, 0.45); }
    trails(s, true, true, false, false);
    if (Math.random() < 0.6) g.fx.ring(c.pos.clone().setY(c.pos.y + 1.0), 1.1, ICE, 0.18, 0, true);
  },

  script(s) {
    const { c } = s, st = S(s), g = s.g, fz = st.fz, fr = st.fr;
    tick(s);

    // ============================================================ I · Lưu Thủy × Toàn Phong (0 – 3.4)
    s.at(0, () => {
      leaseForm(s);
      const [co, vo] = [c.root.rotation.order, s.v.root.rotation.order];
      s.onExit(() => { c.root.rotation.set(0, c.yaw, 0, co); s.v.root.rotation.set(0, s.v.yaw, 0, vo); });
      s.pose(s.v, P.hurt); st.ty = 1.0;
      trails(s, true, true, false, false);
      trackBehind(s, 2.5, 1.1, 1.0, 40, 0.06);
      s.sfx.drum(3, 0.12, 110);
      s.vfx.glyph(s.origin.clone().setY(0.07), 3.6, CY, 'wave', 3.4, { spin: 1.4 });
    });
    PHASE1.forEach((k, i) => {
      s.at(k.t, () => strikeBegin(s, k, false));
      s.at(k.t + 0.055, () => strikeContact(s, k, false, i));
    });
    s.span(0, 3.4, () => { ghosts(s, 0.045, [CY, ICE, TEAL]); });
    // two-school rhythm: cameras follow each blow, cutting at the turns
    s.at(0.62, () => trackSide(s, Math.PI / 2, 5.4, 1.3, 46, 0.07));
    s.at(1.18, () => lowUp(s, 2.3, 4.6, 56, 0.07));
    s.at(1.92, () => trackBehind(s, 3.0, -1.5, 1.2, 38, 0.05));
    s.at(2.5, () => cam(s, () => { const m = mid(s), a = yawOf(s.fwd) + s.t * 2.6; return new THREE.Vector3(m.x + Math.sin(a) * 4.3, 1.7, m.z + Math.cos(a) * 4.3); }, () => mid(s), 44, 0.08));
    s.at(3.02, () => trackBehind(s, 2.0, 0.9, 1.0, 34, 0.05));
    // slow motion only on the pivots of the exchange
    s.at(1.64, () => s.slow(0.32, 0.16));
    s.at(3.08, () => s.slow(0.26, 0.2));
    s.at(3.12, () => { // the crossing finish of the first school: water arc × wind cut
      const at = s.vpos(1.1);
      s.vfx.crescent(at, yawOf(s.right), 0.8, 3.0, CY, DEEP, 0.4, { width: 0.3, arc: Math.PI * 1.3, pitch: 0 });
      s.vfx.crescent(at, yawOf(s.right), -0.8, 3.4, WHITE, ICE, 0.42, { width: 0.09, arc: Math.PI * 1.1, pitch: 0 });
      g.post.impactFrame(0.05, CY);
    });

    // ============================================================ II · Bán Quỷ (3.4 – 4.6)
    s.at(3.4, () => {
      st.hold = false; st.ty = 1.25; st.vyRate = 6; st.vel.set(0, 0, 0);
      st.faceV = true; glide(s, ringPos(s, 200 * D2R, 2.0), 30, 0);
      s.pose(c, PO.coil); trails(s, false, false, false, false);
      s.slow(0.3, 0.55);
      eyeShot(s, 0.22, 0.8, 30, 0.05);
      hush(s, 0x14040c, 0.35);
      audio.waterStream(); audio.gong();
      s.say('Chưa đủ... ta còn chưa dùng hết sức!');
    });
    s.span(3.4, 3.95, (u) => { // furious squeeze of the eyes + a trembling head
      if (!g.headless) {
        const m = model(s), k = Math.sin(Math.PI * u);
        m.eyeR.scale.set(1 + .3 * k, 1 - .45 * k, 1); m.eyeL.scale.copy(m.eyeR.scale);
      }
      s.pose(c, merge(PO.coil, { head: [-0.28 + Math.sin(s.t * 46) * 0.035, Math.sin(s.t * 33) * 0.06, 0.14], neck: [-0.1, 0, 0] }));
      if (Math.random() < 0.7) g.fx.chargeIn(headPos(s), Math.random() < 0.5 ? CRIM : CY, 2, 1.4);
    });
    s.at(3.55, () => { // the monster surfaces
      awaken(s); st.demon = true;
      audio.evolve(); audio.boom(); s.flash(0.55); s.shake(0.7);
      s.vfx.shock(s.cpos(1.2), 5, CRIM, 0.6); s.vfx.shock(c.pos.clone().setY(0.08), 7, CRIM, 0.7, { ground: true });
      g.fx.crack(c.pos.clone(), 4.2, CRIM); g.fx.crack(c.pos.clone().addScaledVector(fz, 1.5), 3.2, CRIM);
      s.vfx.particles({ at: s.cpos(1.2), n: 160, speed: 9, life: 0.7, colors: [CRIM, VOID], size: 0.12, drag: 2.2, spread: 'sphere', swirl: 6 });
      g.post.impactFrame(0.06, CRIM);
      s.vfx.glyph(c.pos.clone().setY(0.08), 3.2, CRIM, 'void', 1.4, { spin: -2 });
    });
    s.span(3.55, 4.6, () => { // veins of kình lực jump along shoulders and spine; blue air is sucked into a black-red vortex round both arms
      st.fxT -= s.dt;
      if (st.fxT <= 0) {
        st.fxT = 0.07;
        const sh = joint(s, 'armL'), sh2 = joint(s, 'armR'), ch = joint(s, 'chest'), hp = joint(s, 'hips');
        g.fx.bolt(sh, ch.clone().add(V((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3)), CRIM, 0.12, 0.5, 0.04);
        g.fx.bolt(sh2, hp, CRIM, 0.12, 0.5, 0.04);
        g.fx.bolt(ch, hp.clone().add(V(0, -0.1, 0)), 0xff8aa0, 0.1, 0.4, 0.03, false);
        for (const [f, e] of [['fistL', 'elbowL'], ['fistR', 'elbowR']] as ['fistL' | 'fistR', 'elbowL' | 'elbowR'][]) {
          const hnd = limb(s, f), el = joint(s, e), ax = hnd.clone().sub(el).normalize();
          const u1 = new THREE.Vector3().crossVectors(ax, V(0, 1, 0)).normalize(), u2 = new THREE.Vector3().crossVectors(ax, u1);
          const th = s.t * 16;
          for (let q = 0; q < 2; q++) {
            const a = th + q * Math.PI, p = el.clone().lerp(hnd, 0.55 + 0.35 * Math.sin(th * 0.5 + q)).addScaledVector(u1, Math.cos(a) * 0.38).addScaledVector(u2, Math.sin(a) * 0.38);
            g.fx.smoke(p, 1, 0x1a0510, 0.8, 0.12);
            g.fx.glow.spawn(p.x, p.y, p.z, ax.x * 2 + u2.x * Math.cos(a) * 3, ax.y * 2 + 1, ax.z * 2 + u2.z * Math.cos(a) * 3, 0.3, 0.07, q ? CRIM : CY, 0, 1.2);
          }
        }
        g.fx.aura(c.pos, CRIM, 1, 2.0);
      }
    });
    s.at(3.75, () => { // wide-eyed → reveal the whole frame
      cam(s, () => { const f = c.facing(new THREE.Vector3()).setY(0).normalize(), r = new THREE.Vector3(f.z, 0, -f.x); return c.pos.clone().addScaledVector(f, 2.0).addScaledVector(r, 0.9).add(V(0, 1.15, 0)); },
        () => c.pos.clone().add(V(0, 1.25, 0)), 40, 0.07);
    });
    s.at(4.12, () => lowUp(s, 0.55, 3.6, 54, 0.18, () => c.pos.clone().add(V(0, 0.5, 0))));
    s.at(4.2, () => { s.vfx.ribbon(() => limb(s, 'fistL'), CRIM, 0.4, 0.8, { len: 24 }); s.vfx.ribbon(() => limb(s, 'fistR'), CRIM, 0.4, 0.8, { len: 24 }); });
    s.at(4.5, () => { s.grade(0x3a0612, 0.16); g.world.swirl(c.pos, 9, 12, 0.3); });

    // ============================================================ III · God Slayer Instant Attack (4.6 – 6.45)
    s.at(4.58, () => {
      s.slow(0.3, 0.2); st.faceV = true; trails(s, true, true, true, true);
      audio.gong(); s.vfx.glyph(s.origin.clone().setY(0.07), 4.8, CRIM, 'cut', 2.0, { spin: -2.6 });
      trackBehind(s, 2.2, 0.9, 0.9, 38, 0.05);
    });
    PHASE3.forEach((k, i) => {
      s.at(k.t, () => strikeBegin(s, { ...k }, true));
      s.at(k.t + 0.04, () => {
        strikeContact(s, k, true, i);
        const lat = s.origin.clone().setY(s.v.pos.y + 0.1);
        if (i % 4 === 3) { // the lattice grows: crossing spirals every four blows
          const r0 = 1.1 + i * 0.12;
          helixTube(s, lat, r0, r0 + 0.9, 3.4, 2.4, i, CY, 0.05, 0.9 + i * 0.03, 0.5, 0.2);
          helixTube(s, lat, r0, r0 + 0.9, 3.4, -2.2, i + 2, CRIM, 0.05, 0.9 + i * 0.03, -0.5, -0.3);
          helixTube(s, lat, r0 * 0.8, r0 + 1.2, 3.8, 1.8, i + 4, WHITE, 0.035, 0.7, 0.1, 0.8);
          g.post.impactFrame(0.045, i === 15 ? WHITE : i % 8 === 3 ? CRIM : CY);
        }
        // each blow also leaves a spiral kick of air behind the foe (exit pressure) along the real force line
        if (i % 2 === 0) g.fx.cvfx.exitBlowout(s.v.center(), s.v.pos.clone().sub(c.pos).setY(0.05), 0.55, i % 4 ? CRIM : CY);
      });
    });
    s.span(4.6, 6.45, () => { ghosts(s, 0.04, [CRIM, CY, WHITE]); g.fx.aura(c.pos, CRIM, 1, 1.9); });
    // camera: one cut per ~0.22 s, never the same angle twice in a row
    const cuts: [number, () => void][] = [
      [4.82, () => trackSide(s, 1.25, 3.4, 1.0, 40, 0.04)],
      [5.04, () => lowUp(s, 3.6, 3.2, 54, 0.04)],
      [5.26, () => trackBehind(s, 2.0, -1.1, 1.0, 36, 0.04)],
      [5.48, () => cam(s, () => { const m = mid(s); return new THREE.Vector3(m.x + fz.x * -1.5, 6.5, m.z + fz.z * -1.5); }, () => s.v.pos.clone().setY(1), 54, 0.05)],
      [5.70, () => trackSide(s, -1.4, 3.8, 1.5, 42, 0.04)],
      [5.92, () => trackBehind(s, 1.7, 1.1, 0.8, 34, 0.04)],
      [6.14, () => lowUp(s, -0.9, 3.4, 56, 0.04)],
      [6.30, () => trackSide(s, 0.3, 6.0, 1.4, 48, 0.05)],
    ];
    cuts.forEach(([t, f]) => s.at(t, f));
    s.at(6.4, () => { // closing blow: giant coil of air wraps the whole figure
      const lat = s.origin.clone().setY(s.v.pos.y + 0.1);
      for (let q = 0; q < 6; q++) helixTube(s, lat, 1.4 + q * 0.25, 2.6 + q * 0.3, 4.2, (q % 2 ? -2.6 : 2.6), q * 1.0, q % 3 === 0 ? WHITE : q % 2 ? CRIM : CY, 0.06, 1.3, (q - 2.5) * 0.28, (q % 3 - 1) * 0.35);
      s.vfx.shock(lat, 7, CRIM, 0.7); s.vfx.shock(lat, 5, CY, 0.55); g.post.shockAt(lat, 1.0, 1.4, 0.7);
      audio.martialHit('huge'); s.flash(0.6);
    });

    // ============================================================ IV · stillness (6.45 – 7.30)
    s.at(6.47, () => {
      st.faceV = true; st.vel.set(0, 0, 0); st.spinv = 0; st.ty = 1.3; st.vyRate = 3; st.tx = st.tz = 0;
      glide(s, ringPos(s, 35 * D2R, 2.6), 14, 0);
      s.pose(c, PO.still); trails(s, false, false, false, false);
      hush(s, 0x04081a, 0.75); s.slow(0.45, 0.8);
      s.sfx.silence();
      eyeShot(s, -0.32, 0.7, 26, 0.12);
      audio.martialSwing(0.3);
    });
    s.span(6.5, 7.28, () => {
      st.fxT -= s.dt;
      if (st.fxT <= 0) {
        st.fxT = 0.09;
        const foot = limb(s, 'heelL').clone().setY(0.2);
        g.fx.chargeIn(foot, Math.random() < 0.5 ? CY : CRIM, 2, 3.0);
        s.vfx.particles({ at: foot, n: 14, spread: 'implode', radius: 2.2, life: 0.55, colors: [WHITE, Math.random() < 0.5 ? CY : CRIM], size: 0.07 });
      }
    });
    s.at(6.9, () => { lowUp(s, 1.5, 2.4, 48, 0.1, () => c.pos.clone().add(V(0, 0.3, 0))); g.fx.crack(c.pos.clone(), 3.0, CY); audio.martialSwing(0.5); s.sfx.crack(); g.shake(0.3); });
    s.at(7.12, () => eyeShot(s, 0.16, 0.55, 22, 0.06));

    // ============================================================ V · God Slayer Ascending Attack (7.3 – 8.05)
    s.at(7.3, () => {
      s.grade(0xffffff, 0); st.faceV = true; st.ty = 1.0; st.vyRate = 18;
      glide(s, ringPos(s, 20 * D2R, 1.65), 80, 0);
      lowUp(s, 0.7, 4.8, 56, 0.05, () => s.v.pos.clone().setY(1.1));
      s.slow(0.35, 0.12);
      trails(s, true, true, true, true);
    });
    const ASC: { t: number; y: number; vy: number; pose: Pose; hy: number }[] = [
      { t: 7.36, y: 0.0, vy: 1.0, pose: PO.liverHook, hy: 0.7 },
      { t: 7.46, y: 0.15, vy: 1.2, pose: PO.liverHookR, hy: 0.8 },
      { t: 7.56, y: 0.3, vy: 1.45, pose: PO.upperL, hy: 1.1 },
      { t: 7.66, y: 0.45, vy: 1.7, pose: PO.upperR, hy: 1.3 },
      { t: 7.76, y: 0.65, vy: 2.0, pose: PO.upperL, hy: 1.7 },
    ];
    ASC.forEach((k, i) => {
      s.at(k.t, () => { s.pose(c, k.pose); st.gty = k.y; st.ty = k.vy; s.afterimage(c, i % 2 ? CY : WHITE, 0.25); audio.martialSwing(0.9); });
      s.at(k.t + 0.045, () => {
        const at = s.vpos(0.55 + k.hy * 0.5);
        s.vfx.crescent(at, yawOf(s.fwd) + Math.PI / 2 + (i % 2 ? 0.2 : -0.2), (i % 2 ? 1 : -1) * 0.12, 1.8 + i * 0.15, i % 2 ? WHITE : CY, DEEP, 0.3, { width: i % 2 ? 0.1 : 0.26, arc: Math.PI * 1.0, pitch: 0 });
        g.fx.cvfx.machStrike(at, V(0, 1, 0).addScaledVector(s.fwd, 0.15), 0.65 + i * 0.08, i % 2 ? WHITE : CY, WHITE);
        s.vfx.shock(at, 1.7 + i * 0.25, i % 2 ? WHITE : CY, 0.26);
        s.vfx.particles({ at, n: 20, speed: 8, life: 0.4, colors: [WHITE, CY], size: 0.09, drag: 3, spread: 'sphere' });
        g.post.shockAt(at, 0.45, 1.2, 0.35); g.fx.light(at, CY, 12, 0.2, 9);
        audio.martialHit('heavy'); s.hit(0.02, { sfx: 'heavy', power: 0.5 }); s.stop(0.03); s.shake(0.25);
        s.pose(s.v, P.airSpread); st.spinv += (i % 2 ? 4 : -4);
      });
    });
    // the launcher
    s.at(7.9, () => { s.pose(c, PO.upperR); st.gty = 0.9; st.gyRate = 30; audio.martialSwing(1.4); s.afterimage(c, WHITE, 0.4); });
    s.at(7.95, () => {
      const at = s.vpos(1.5);
      st.ty = 9.2; st.vyRate = 6.2; st.spinv = 16; st.vel.addScaledVector(fz, 0.5);
      s.pose(s.v, P.airSpread);
      s.vfx.pillar(s.v.pos.clone().setY(0), 1.0, 17, WHITE, CY, 0.8, 'light');
      s.vfx.crescent(at, yawOf(s.fwd) + Math.PI / 2, 0, 3.6, WHITE, CY, 0.45, { width: 0.16, arc: Math.PI * 1.1, pitch: 0 });
      s.vfx.crescent(at.clone().add(V(0, -0.3, 0)), yawOf(s.fwd) + Math.PI / 2, 0, 3.0, CY, DEEP, 0.4, { width: 0.34, arc: Math.PI * 1.0, pitch: 0 });
      s.vfx.shock(s.origin.clone().setY(0.1), 9, CY, 0.7, { ground: true }); s.vfx.shock(at, 4.5, WHITE, 0.45);
      s.vfx.crater(s.origin, 3.0, 0x305070);
      s.vfx.particles({ at, n: 220, speed: 18, life: 0.9, colors: [WHITE, CY], size: 0.1, drag: 2, spread: 'cone', dir: V(0, 1, 0), cone: 0.5 });
      g.fx.cvfx.exitBlowout(s.v.center(), V(0, 1, 0), 1.3, CY);
      audio.martialHit('huge'); audio.boom(); s.flash(0.9); s.stop(0.1); s.slow(0.2, 0.22); s.shake(0.9);
      g.post.impactFrame(0.07, WHITE);
      s.hit(0.03, { sfx: 'huge', power: 1.0 });
      lowUp(s, 0.9, 5.2, 58, 0.07, () => mid(s, 1.2));
    });

    // ============================================================ VI · leap, spin, everything converges on the raised arm (8.0 – 9.1)
    s.at(8.0, () => {
      st.faceV = false; st.faceDir = fz.clone(); st.gyRate = 9; st.gty = 10.6; st.goal = null; st.cspinv = 15;
      s.pose(c, PO.fly); trails(s, false, false, true, true);
      s.vfx.shock(c.pos.clone().setY(0.1), 6, ICE, 0.5, { ground: true }); g.fx.dustPuff(c.pos, 14, 0xd8e4ec, 1.6); audio.wind(1.2);
      cam(s, () => new THREE.Vector3(s.origin.x - fr.x * 4.5 - fz.x * 3.5, 0.45, s.origin.z - fr.z * 4.5 - fz.z * 3.5), () => c.pos.clone().add(V(0, -0.6, 0)), 62, 0.09);
    });
    s.span(8.0, 8.55, () => { ghosts(s, 0.035, [CY, CRIM, WHITE]); s.vfx.particles({ at: s.cpos(0.5), n: 4, speed: 3, life: 0.5, colors: [CY, CRIM], size: 0.08 }); });
    s.at(8.4, () => { // convergence: the spin dies, the right arm rises, blue stream and black-red killing intent are drawn into it
      st.cspinv = 0; st.cspin = 0; s.pose(c, PO.raised);
      cam(s, () => new THREE.Vector3(s.origin.x - fr.x * 6.2 - fz.x * 2.0, 1.2, s.origin.z - fr.z * 6.2 - fz.z * 2.0), () => c.pos.clone().add(V(0, 0.2, 0)), 56, 0.08);
      audio.waterStream();
      s.vfx.orb(() => limb(s, 'fistR'), 1.0, CY, CRIM, 1.2, { style: 2, grow: 0.8 });
      s.vfx.ribbon(() => { const h = limb(s, 'fistR'), a = s.t * 20; return h.clone().add(V(Math.cos(a) * 0.5, -1.2 + ((s.t * 5) % 1) * 1.2, Math.sin(a) * 0.5)); }, CY, 0.4, 1.0, { len: 22 });
      s.vfx.ribbon(() => { const h = limb(s, 'fistR'), a = -s.t * 20 + 2; return h.clone().add(V(Math.cos(a) * 0.55, -1.2 + ((s.t * 5 + 0.5) % 1) * 1.2, Math.sin(a) * 0.55)); }, CRIM, 0.4, 1.0, { len: 22 });
    });
    s.span(8.4, 9.1, (u) => {
      const h = limb(s, 'fistR');
      s.vfx.particles({ at: h, n: 14, spread: 'implode', radius: 3.4 - u * 1.6, life: 0.4, colors: [Math.random() < 0.5 ? CY : CRIM, WHITE], size: 0.09 });
      if (Math.random() < 0.5) g.fx.bolt(h.clone().add(V(Math.random() * 2 - 1, Math.random() * 1.5, Math.random() * 2 - 1)), h, Math.random() < 0.5 ? CRIM : ICE, 0.1, 0.4, 0.035, false);
      g.fx.aura(c.pos, Math.random() < 0.5 ? CY : CRIM, 1, 1.8);
      st.fxT -= s.dt; if (st.fxT <= 0) { st.fxT = 0.12; g.fx.ring(h, 2.4 - u, Math.random() < 0.5 ? CY : CRIM, 0.3, 0, true); }
    });
    s.at(8.85, () => s.slow(0.3, 0.4));

    // ============================================================ VII · giant crescent knife-hand (9.1 – 11.2)
    s.at(9.1, () => { // frame the cut from the side so the whole diagonal reads
      cam(s, () => st.V0.clone().addScaledVector(fr, 12).add(V(0, -2.5, 0)).addScaledVector(fz, -3), () => st.V0.clone().addScaledVector(fz, 3), 52, 0.12);
      hush(s, 0x04081a, 0.3);
    });
    s.at(9.2, () => { // the chop: dive along the line of the blade
      st.faceDir = st.Dn.clone().setY(0).normalize(); st.faceV = false;
      s.pose(c, PO.chop); trails(s, true, false, true, false);
      st.goal = null; c.pos.copy(st.V0).addScaledVector(fz, -2.3).addScaledVector(fr, 0.2); st.gy = 10.9; st.gty = 9.6; st.gyRate = 22;
      audio.martialSwing(1.6); s.sfx.whoosh(0.4, 3000, 0.5);
    });
    s.at(9.26, () => { // contact in the sky → everything stops for a heartbeat, then the cut opens
      s.stop(0.15); s.slow(0.15, 0.3); s.flash(1); g.post.impactFrame(0.11, WHITE);
      audio.martialHit('huge'); audio.thunder(); audio.boom(); s.shake(1.4);
      s.hit(0.05, { sfx: 'huge', power: 1.2 });
      const at = st.V0.clone();
      s.vfx.shock(at, 8, WHITE, 0.5); s.vfx.shock(at, 12, CY, 0.7); s.vfx.shock(at, 5, CRIM, 0.5);
      s.vfx.particles({ at, n: 400, speed: 24, life: 1.0, colors: [WHITE, CY], size: 0.1, drag: 2, spread: 'sphere' });
      g.fx.cvfx.exitBlowout(at, st.Dn, 1.6, CRIM);
      st.hold = true; // the foe now follows the cut
      s.pose(s.v, P.airSpread);

      if (g.headless) return;
      // --- crescent blade body: three layers (void-crimson / ice-cyan / white edge), travelling along the cut
      const D = st.Dn.clone(), xAx = new THREE.Vector3().crossVectors(V(0, 1, 0), D).normalize(), yAx = new THREE.Vector3().crossVectors(D, xAx);
      const basis = new THREE.Matrix4().makeBasis(xAx, yAx, D);
      const layers = [crescentSheet(7.4, 2.6, 1.2, 4.2, CRIM, 0x1a0208), crescentSheet(7.0, 1.9, 1.2, 4.0, CY, DEEP), crescentSheet(6.9, 0.55, 1.2, 3.9, WHITE, ICE)];
      const blade = new THREE.Group(); blade.name = 'art-garou-crescent'; layers.forEach((l) => blade.add(l.mesh));
      blade.quaternion.setFromRotationMatrix(basis); blade.position.copy(at);
      const life = 0.8, len = st.G.distanceTo(at) + 16;
      s.vfx.attach(blade, life, (k) => {
        const a = 1 - k, u = Math.min(1, a * life / 0.5), p = easeOut(u);
        blade.position.copy(at).addScaledVector(D, len * p);
        const sc = 0.45 + 1.0 * p; blade.scale.set(sc, sc, sc);
        const fade = a < 0.65 ? 1 : 1 - (a - 0.65) / 0.35;
        layers.forEach((l, i) => { l.mat.uniforms.uA.value = fade * (1 + Math.sin(a * 60 + i) * 0.06); });
      });

      // --- the standing cut: a dark lens with a white-hot edge that stays in space after the blade has passed
      const L = at.distanceTo(st.G) + 18, Wd = 1.5;
      const startP = at.clone().addScaledVector(D, -7);
      const lx = D.clone(), ly = V(0, 1, 0).addScaledVector(lx, -lx.y).normalize(), lz = new THREE.Vector3().crossVectors(lx, ly);
      const lb = new THREE.Matrix4().makeBasis(lx, ly, lz);
      const mkLens = (w: number, mat: THREE.Material, order: number) => { const m = new THREE.Mesh(lensShape(L, w), mat); m.renderOrder = order; return m; };
      const matOuter = new THREE.MeshBasicMaterial({ color: hdr(CY, 1.6), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const matGlowR = new THREE.MeshBasicMaterial({ color: hdr(CRIM, 1.4), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const matDark = new THREE.MeshBasicMaterial({ color: 0x010206, transparent: true, opacity: 0.96, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const matCore = new THREE.MeshBasicMaterial({ color: hdr(WHITE, 3), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const scar = new THREE.Group(); scar.name = 'art-garou-standing-cut';
      scar.add(mkLens(Wd * 1.55, matGlowR, 1), mkLens(Wd * 1.18, matOuter, 2), mkLens(Wd * 0.9, matDark, 3), mkLens(Wd * 0.08, matCore, 4));
      scar.quaternion.setFromRotationMatrix(lb); scar.position.copy(startP);
      const scarLife = 2.7;
      s.vfx.attach(scar, scarLife, (k) => {
        const a = 1 - k, tt = a * scarLife;
        const open = Math.min(1, tt / 0.16), close = a > 0.72 ? 1 - (a - 0.72) / 0.28 : 1; // opens fast, seals slowly
        scar.scale.set(open, Math.max(0.001, close) * (1 + Math.sin(tt * 55) * 0.025), 1);
        const fade = a > 0.82 ? 1 - (a - 0.82) / 0.18 : 1;
        matOuter.opacity = 0.8 * fade; matGlowR.opacity = 0.55 * fade; matDark.opacity = 0.96 * fade; matCore.opacity = fade;
      });
      s.vfx.glyph(s.origin.clone().setY(0.08), 6, CRIM, 'cut', 2.2, { spin: -3 });
    });
    // the foe rides the cut down to the ground
    s.span(9.3, 9.6, (u) => {
      if (s.finished) return;
      const e = u * u;
      st.vy = lerp(9.2, 0, e);
      s.v.pos.set(lerp(st.V0.x, st.G.x, e), Math.max(0, st.vy), lerp(st.V0.z, st.G.z, e));
      s.v.root.rotation.set(0.6 + u * 3.0, st.yaw0 + st.spin + u * 8, 0.3);
      const gp = s.v.pos.clone().addScaledVector(fz, -2.0).addScaledVector(fr, 0.4); gp.y = s.v.pos.y + 1.2;
      c.pos.lerp(gp, 0.55); st.gy = c.pos.y; st.gty = c.pos.y;
      st.faceDir = st.Dn.clone().setY(0).normalize(); st.faceV = false;
      if (Math.random() < 0.8) g.fx.bolt(s.v.pos.clone().add(V(0, 0.6, 0)), s.v.pos.clone().addScaledVector(fz, -4).add(V(0, 3, 0)), Math.random() < 0.5 ? WHITE : CRIM, 0.1, 0.5, 0.04, false);
    });
    s.at(9.28, () => cam(s, () => st.V0.clone().addScaledVector(fr, 14).add(V(0, -1.5, 0)).addScaledVector(fz, 4), () => s.v.pos.clone().add(V(0, 0.5, 0)).addScaledVector(fz, 1), 56, 0.07));
    // trench along the ground path of the blade
    s.every(9.5, 9.95, 0.045, (i) => {
      const p = clampXZ(st.G.clone().addScaledVector(fz, i * 2.6 - 3), g.world.limit - 1);
      g.fx.crack(p, 3.2, i % 2 ? CY : CRIM); g.fx.dustPuff(p, 4, 0xcfc2a8, 1.2);
      g.world.deform(p.x, p.z, 1.8, 0.5, 1.6, 'dent');
    });

    // ---- the whole zone detonates in stacked rings
    s.at(9.6, () => {
      const G = st.G.clone();
      s.stop(0.12); s.slow(0.2, 0.45); s.flash(1); s.shake(1.8);
      g.post.impactFrame(0.1, WHITE); g.post.shockAt(G.clone().setY(1), 1.5, 1.5, 1.0);
      audio.boom(); audio.thunder(); audio.martialHit('huge'); s.sfx.boom(1.5); s.sfx.shimmer(1.1, 2200);
      [5, 9, 14, 19, 25].forEach((r, i) => s.vfx.shock(G.clone().setY(0.1), r, i % 3 === 0 ? WHITE : i % 3 === 1 ? CY : CRIM, 0.5 + i * 0.13, { ground: true, delay: i * 0.07 }));
      s.vfx.shock(G.clone().setY(1.5), 8, WHITE, 0.55); s.vfx.shock(G.clone().setY(1.5), 12, CY, 0.8, { delay: 0.1 }); s.vfx.shock(G.clone().setY(1.5), 16, CRIM, 1.0, { delay: 0.2 });
      s.vfx.pillar(G.clone(), 2.2, 22, WHITE, CY, 1.0, 'light'); s.vfx.pillar(G.clone(), 3.4, 14, CRIM, VOID, 1.1, 'void', 0.1);
      s.vfx.dome(G.clone(), 13, CY, 0x03121a, 1.3, 'cut', { grow: 0.35, opacity: 0.8 });
      s.vfx.crater(G, 6, 0x182838);
      s.vfx.shards(G.clone().setY(0.8), 46, 0x6b6156, 15, 2.2, { kind: 'box', size: 1.4, up: 6 });
      s.vfx.particles({ at: G.clone().setY(1), n: 800, speed: 28, life: 1.5, colors: [WHITE, CY], size: 0.1, drag: 1.6, spread: 'sphere' });
      s.vfx.particles({ at: G.clone().setY(0.5), n: 300, speed: 20, life: 1.3, colors: [CRIM, VOID], size: 0.13, drag: 1.4, spread: 'disc' });
      g.fx.cvfx.tectonicSlam(G, 7, CY);
      s.v.pos.set(G.x, 0, G.z);
      s.finish({ kb: 16, up: 9, dir: fz, koEchoUntil: 10.03 });
      s.v.root.rotation.set(0, st.yaw0, 0);
      cam(s, () => G.clone().addScaledVector(fr, 24).add(V(0, 9, 0)).addScaledVector(fz, -9), () => G.clone().add(V(0, 3.5, 0)), 62, 0.14);
    });
    s.at(9.8, () => { // return Garuo to the ground at the end of the cut
      st.faceDir = st.fz.clone(); s.pose(c, PO.land);
      c.pos.copy(clampXZ(st.G.clone().addScaledVector(fz, -4.5).addScaledVector(fr, 1.6), g.world.limit - 1)); st.gy = 0; st.gty = 0;
      g.fx.landing(c.pos, 0.9); trails(s, false, false, false, false);
      g.fx.ring(c.pos, 5, ICE, 0.5);

    });
    s.span(9.9, 11.2, (u) => { // slow pull-back and rise to show the scale of the field
      const G = st.G;
      cam(s, () => G.clone().addScaledVector(fr, 24 + u * 7).add(V(0, 9 + u * 4, 0)).addScaledVector(fz, -9 - u * 2), () => G.clone().add(V(0, 3.5, 0)), 62 - u * 4, 0.3);
    });
    s.at(10.4, () => { s.grade(0xffffff, 0); });
    s.at(10.9, () => { s.say('Đây mới là võ thuật của ta.'); });
  },

};
