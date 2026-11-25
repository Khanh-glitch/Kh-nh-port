import * as THREE from 'three';
import { FX, THEMES, Trail, ADD, hdr, rnd, randSphere, NOISE, P_STREAK, P_EMBER, UP, type FxTheme } from '../fx';
import { audio } from '../audio';

// =====================================================================================
//  SHIELD FX — kinetic visual language for Trấn Sơn.
//  Everything is about mass and momentum: pressure discs, dust waves, ricochet pings,
//  a honeycomb guard field, and a spinning bronze disc that carves a ribbon through the air.
// =====================================================================================

const HEX_FS = `
uniform vec3 uCol; uniform vec3 uAcc; uniform float uA; uniform float uTime; uniform float uPulse; uniform vec2 uHit; uniform float uHitT;
varying vec2 vUv;
float hexDist(vec2 p){ p = abs(p); float c = dot(p, normalize(vec2(1., 1.7320508))); return max(c, p.x); }
vec4 hexCoords(vec2 uv){ vec2 r = vec2(1., 1.7320508); vec2 h = r*.5; vec2 a = mod(uv, r)-h; vec2 b = mod(uv-h, r)-h;
  vec2 gv = dot(a,a) < dot(b,b) ? a : b; float y = .5 - hexDist(gv); vec2 id = uv - gv; return vec4(gv, y, id.x + id.y*7.); }
${NOISE}
void main(){
  vec2 q = (vUv - .5) * 2.;
  float r = length(q);
  if (r > 1.) discard;
  vec4 hc = hexCoords(vUv * 9.);
  float edge = 1. - smoothstep(0.02, 0.075, hc.z);
  float cell = smoothstep(0.0, 0.5, hc.z);
  float rim = smoothstep(0.78, 0.97, r) * (1. - smoothstep(0.97, 1., r));
  float fall = 1. - r*r;
  float ripple = 0.;
  if (uHitT > 0.) { float d = length(vUv - uHit) * 2.; float w = abs(d - uHitT * 2.2); ripple = (1. - smoothstep(0., 0.18, w)) * (1. - uHitT); }
  float flicker = 0.85 + 0.15 * sin(uTime * 40. + hc.w * 3.);
  float n = vnoise(vec2(hc.w * 0.37, uTime * 2.));
  vec3 c = uCol * (edge * 2.2 * flicker + cell * 0.22 * (0.6 + 0.8*n) + rim * 2.6) + uAcc * (ripple * 4. + uPulse * cell * 1.5);
  gl_FragColor = vec4(c * fall * uA, 1.);
}`;

const SHOCKDISC_FS = `
uniform vec3 uCol; uniform float uA; uniform float uSeed; uniform float uTime; varying vec2 vUv;
${NOISE}
void main(){ vec2 q = vUv - .5; float d = length(q) * 2.; float a = atan(q.y, q.x);
  float band = smoothstep(0.55, 0.86, d) * (1. - smoothstep(0.86, 1.0, d));
  float spokes = pow(abs(sin(a * 9. + uSeed)), 14.) * smoothstep(0.2, 0.8, d) * (1. - smoothstep(0.8, 1., d));
  float n = vnoise(vec2(a * 6. + uSeed, d * 3. - uTime * 6.));
  vec3 c = uCol * (band * (1.6 + n * 1.2) + spokes * 1.6) + vec3(1.) * band * n * 0.8;
  gl_FragColor = vec4(c * uA, 1.); }`;

export class ShieldFX {
  fx: FX;
  th: FxTheme = THEMES.transon;
  constructor(fx: FX) { this.fx = fx; }

  /** spinning-disc ribbon trail */
  makeTrail() { return new Trail(this.fx.scene, this.th.main); }

  /** honeycomb guard field floating in front of the fighter; returns a controller */
  barrier(getPos: () => THREE.Vector3, getYaw: () => number) {
    const fx = this.fx;
    const mat = fx.mkMat(HEX_FS, { uCol: { value: hdr(this.th.main, 1) }, uAcc: { value: hdr(this.th.accent, 1) }, uA: { value: 0 }, uPulse: { value: 0 }, uHit: { value: new THREE.Vector2(0.5, 0.5) }, uHitT: { value: 0 } });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.renderOrder = 5;
    mesh.scale.setScalar(2.1);
    fx.scene.add(mesh);
    let alive = true;
    const ctl = {
      a: 0, pulse: 0,
      hit(dirWorld: THREE.Vector3) {
        // project the blow onto the plane to ripple the cells from where it landed
        const yaw = getYaw();
        const rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const x = THREE.MathUtils.clamp(0.5 - dirWorld.dot(rt) * 0.4, 0.1, 0.9);
        const y = THREE.MathUtils.clamp(0.5 + dirWorld.y * 0.4, 0.1, 0.9);
        mat.uniforms.uHit.value.set(x, y); mat.uniforms.uHitT.value = 0.001; ctl.pulse = 1;
      },
      update(dt: number, want: number) {
        if (!alive) return;
        ctl.a += (want - ctl.a) * Math.min(1, dt * 18);
        ctl.pulse = Math.max(0, ctl.pulse - dt * 4);
        if (mat.uniforms.uHitT.value > 0) { mat.uniforms.uHitT.value += dt * 2.2; if (mat.uniforms.uHitT.value > 1) mat.uniforms.uHitT.value = 0; }
        mat.uniforms.uA.value = ctl.a; mat.uniforms.uPulse.value = ctl.pulse;
        mesh.visible = ctl.a > 0.02;
        const p = getPos(), yaw = getYaw();
        mesh.position.set(p.x + Math.sin(yaw) * 0.85, p.y + 1.15, p.z + Math.cos(yaw) * 0.85);
        mesh.rotation.set(0, yaw, 0);
        const s = 2.0 + ctl.pulse * 0.25; mesh.scale.setScalar(s);
      },
      dispose() { alive = false; fx.scene.remove(mesh); mat.dispose(); },
    };
    return ctl;
  }

  /** horizontal pressure disc + spokes: signature of a shield blow */
  shockDisc(pos: THREE.Vector3, r: number, col = this.th.main, life = 0.3, y = 0.1, vertical = false) {
    const fx = this.fx;
    const mat = fx.mkMat(SHOCKDISC_FS, { uCol: { value: hdr(col, 1) }, uA: { value: 1 }, uSeed: { value: Math.random() * 9 } });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.position.set(pos.x, pos.y + y, pos.z);
    if (!vertical) mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 4;
    fx.addTimed(mesh, life, (k) => { const s = r * (1 - k * k * k) + 0.3; mesh.scale.set(s, s, s); mat.uniforms.uA.value = Math.pow(k, 1.1); }, 0, vertical);
  }

  /** the shield leaves the arm */
  throwLaunch(pos: THREE.Vector3, dir: THREE.Vector3) {
    const fx = this.fx;
    fx.star(pos, this.th.accent, 2.2, 0.12, 4, 0xffffff);
    this.shockDisc(pos, 1.6, this.th.main, 0.22, 0, true);
    for (let i = 0; i < 14; i++) { const sp = rnd(6, 14); fx.glow.spawn(pos.x, pos.y, pos.z, dir.x * sp + rnd(-2, 2), rnd(-1, 2), dir.z * sp + rnd(-2, 2), rnd(0.15, 0.3), rnd(0.05, 0.08), i % 2 ? this.th.main : this.th.spark, 2, 4, { kind: P_STREAK, hdr: 2.4 }); }
    fx.dustPuff(new THREE.Vector3(pos.x, pos.y, pos.z), 6, 0xd8c8a8, 1.2);
    fx.light(pos, this.th.main, 16, 0.2, 7);
    audio.swing(1.3); audio.shieldWhirr(0.5);
  }

  /** per-frame emission while the disc flies */
  flightTrail(pos: THREE.Vector3, dir: THREE.Vector3) {
    const fx = this.fx;
    if (Math.random() < 0.7) fx.glow.spawn(pos.x + rnd(-0.2, 0.2), pos.y + rnd(-0.25, 0.25), pos.z + rnd(-0.2, 0.2), -dir.x * rnd(2, 5), rnd(-0.3, 0.3), -dir.z * rnd(2, 5), rnd(0.15, 0.3), rnd(0.04, 0.07), Math.random() < 0.6 ? this.th.main : this.th.spark, 0, 2, { kind: P_STREAK, hdr: 2 });
    if (pos.y < 1.2 && Math.random() < 0.35) fx.dust.spawn(pos.x, pos.y + 0.08, pos.z, rnd(-1, 1), rnd(0.5, 1.5), rnd(-1, 1), rnd(0.3, 0.5), rnd(0.08, 0.14), 0xcbb89a, 1, 2);
  }

  /** bounce off a target / wall */
  ricochet(pos: THREE.Vector3, inDir: THREE.Vector3, outDir: THREE.Vector3, power = 0.8) {
    const fx = this.fx;
    fx.star(pos, this.th.accent, 1.6 + power * 1.6, 0.12, 6, 0xffffff);
    fx.star(pos, 0xffffff, 1 + power, 0.08, 2, 0xffffff, fx.screenAngle(pos, outDir));
    fx.pressureLines(pos, outDir, 8, this.th.accent, 0.5 + power * 0.6);
    fx.sparks(pos, Math.round(8 + power * 14), this.th.spark, 11, 0.07);
    for (let i = 0; i < 6; i++) { const sp = rnd(8, 15); fx.glow.spawn(pos.x, pos.y, pos.z, outDir.x * sp + rnd(-2, 2), rnd(0, 3), outDir.z * sp + rnd(-2, 2), rnd(0.12, 0.25), 0.06, this.th.main, 3, 4, { kind: P_STREAK, hdr: 2.6 }); }
    this.shockDisc(pos, 1.2 + power, this.th.main, 0.2, 0, true);
    fx.light(pos, this.th.accent, 14 + power * 10, 0.15, 7);
    audio.ping(); audio.shieldHit(0.5 + power * 0.4);
    fx.post?.shockAt(pos, 0.35 + power * 0.4, 0.9, 0.3);
    void inDir;
  }

  /** disc snaps back onto the forearm */
  catchFlash(pos: THREE.Vector3) {
    const fx = this.fx;
    fx.star(pos, this.th.accent, 1.5, 0.1, 4, 0xffffff);
    fx.ring(pos, 1.2, this.th.main, 0.2, 0, true);
    fx.sparks(pos, 8, this.th.spark, 6, 0.06);
    audio.shieldCatch();
  }

  /** a heavy shield blow landed (called by hitFx for bash/slam swings) */
  bashArc(pos: THREE.Vector3, yaw: number, roll: number, a0: number, a1: number, r: number, power: number) {
    this.fx.slash(pos, yaw, { roll, a0, a1, r, w: 1.5, pitch: 0.05, col: this.th.main }, 1.2, 1, { power: Math.min(0.75, power), theme: this.th });
    audio.swing(0.8 + power * 0.5);
  }

  /** ground slam: concentric pressure discs, fracture, debris, big dust wave */
  groundSlam(pos: THREE.Vector3, power: number) {
    const fx = this.fx;
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    this.shockDisc(p0, 3 + power * 4, this.th.main, 0.4, 0.08);
    fx.ring(p0, 4 + power * 4, 0xffffff, 0.45); fx.ring(p0, 2.5 + power * 2.5, this.th.accent, 0.35);
    fx.crack(p0, 2.2 + power * 2, this.th.accent);
    fx.debris(p0, Math.round(12 + power * 12));
    fx.dustPuff(p0, Math.round(10 + power * 14), 0xd8c8a8, 1.8 + power);
    fx.pressureLines(p0.clone().setY(p0.y + 0.6), new THREE.Vector3(0, 1, 0), 12, this.th.accent, 1 + power);
    fx.star(p0.clone().setY(p0.y + 0.5), this.th.accent, 3 + power * 2, 0.16, 6);
    fx.light(p0.clone().setY(p0.y + 1), this.th.main, 30 + power * 20, 0.3, 12);
    fx.blast(p0, 8 + power * 4, 8 + power * 6);
    fx.post?.shockAt(p0.clone().setY(p0.y + 0.5), 0.8 + power * 0.5, 1.2, 0.55);
    fx.post?.punch(0.6 + power * 0.5, power > 0.8 ? 0.6 : 0, p0, fx.camera ?? undefined);
    audio.stomp(); audio.shieldHit(1 + power * 0.5);
    if (power >= 1) { audio.boom(); fx.post?.impactFrame(0.07, this.th.impact); }
  }

  /** traveling ground shock ring (Mountain Roar): expands to R over dur, kicking dust along its rim */
  stompWave(getPos: () => THREE.Vector3, R: number, dur: number) {
    const fx = this.fx;
    const start = getPos().clone();
    const mat = fx.mkMat(SHOCKDISC_FS, { uCol: { value: hdr(this.th.main, 1) }, uA: { value: 1 }, uSeed: { value: Math.random() * 9 } });
    const mesh = new THREE.Mesh(fx.planeGeo, mat);
    mesh.position.set(start.x, start.y + 0.1, start.z); mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 4;
    let lastR = 0;
    fx.addTimed(mesh, dur + 0.25, (k, dt) => {
      const age = (1 - k) * (dur + 0.25);
      const r = Math.min(R, 0.6 + (R - 0.6) * Math.min(1, age / dur));
      mesh.scale.setScalar(r * 2);
      mat.uniforms.uA.value = Math.min(1, k * 4) * (0.6 + 0.4 * (1 - age / dur));
      if (dt > 0 && r - lastR > 0.35) {
        lastR = r;
        const n = Math.round(8 + r * 2);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + rnd(-0.1, 0.1);
          fx.dust.spawn(start.x + Math.cos(a) * r, start.y + 0.1, start.z + Math.sin(a) * r, Math.cos(a) * rnd(2, 4), rnd(2, 5), Math.sin(a) * rnd(2, 4), rnd(0.4, 0.7), rnd(0.1, 0.2), i % 3 ? 0xd8c8a8 : 0x8a7a64, 10, 1.5);
          if (i % 2) fx.glow.spawn(start.x + Math.cos(a) * r, start.y + 0.2, start.z + Math.sin(a) * r, Math.cos(a) * 3, rnd(1, 4), Math.sin(a) * 3, rnd(0.2, 0.4), 0.06, this.th.main, 4, 2, { kind: P_STREAK, hdr: 2.2 });
        }
      }
    });
    fx.crack(start, 3, this.th.accent);
    audio.stomp(); audio.boom();
  }

  /** opponent driven into the arena wall */
  wallSlam(pos: THREE.Vector3, nrm: THREE.Vector3) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 1.1);
    fx.star(c, this.th.accent, 4, 0.18, 6, 0xffffff);
    fx.pressureLines(c, nrm, 14, this.th.accent, 1.6);
    fx.crack(new THREE.Vector3(pos.x, pos.y, pos.z), 3.2, this.th.accent);
    fx.debris(new THREE.Vector3(pos.x, pos.y, pos.z), 18, 0x6b5a48);
    fx.ring(c, 5, 0xffffff, 0.4, 0, true);
    fx.dustPuff(new THREE.Vector3(pos.x, pos.y, pos.z), 16, 0xd8c8a8, 2.2);
    const sv = new THREE.Vector3();
    for (let i = 0; i < 24; i++) { randSphere(sv).add(nrm).normalize(); const s = rnd(5, 12); fx.glow.spawn(c.x, c.y, c.z, sv.x * s, Math.abs(sv.y) * s, sv.z * s, rnd(0.2, 0.4), 0.08, i % 2 ? this.th.spark : this.th.main, 12, 2, { kind: P_STREAK, hdr: 2.5 }); }
    fx.light(c, this.th.accent, 40, 0.3, 12);
    fx.post?.impactFrame(0.08, this.th.impact);
    fx.post?.shockAt(c, 1.1, 1.4, 0.6);
    fx.post?.punch(1.0, 0.8, c, fx.camera ?? undefined);
    audio.shieldHit(1.5); audio.boom();
  }

  /** perfect block moment */
  perfectGuard(pos: THREE.Vector3, yaw: number) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 1.15).add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(0.9));
    fx.star(c, 0xffffff, 4.5, 0.2, 6, 0xffffff);
    fx.star(c, this.th.accent, 6, 0.16, 2, 0xffffff, 0.3);
    this.shockDisc(c, 4, this.th.main, 0.35, 0, true);
    fx.ring(pos, 5, this.th.accent, 0.5, 0.1);
    fx.pressureLines(c, new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 16, this.th.main, 1.8);
    fx.sparks(c, 26, this.th.spark, 13, 0.08);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; fx.glow.spawn(c.x, c.y, c.z, Math.cos(a) * 6, 0, Math.sin(a) * 6, 0.3, 0.05, i % 2 ? this.th.main : 0xffffff, 0, 3, { kind: P_STREAK, hdr: 2.2 }); }
    fx.light(c, this.th.main, 36, 0.3, 12);
    fx.post?.shockAt(c, 1.0, 1.5, 0.6); fx.post?.punch(0.9, 0.7, c, fx.camera ?? undefined); fx.post?.impactFrame(0.07, this.th.impact);
    audio.guardPerfect(); audio.shieldHit(1.2);
  }
  /** normal block chip */
  blockSpark(pos: THREE.Vector3, yaw: number) {
    const fx = this.fx;
    const c = pos.clone().setY(pos.y + 1.15).add(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(0.9));
    fx.star(c, this.th.accent, 1.6, 0.1, 4);
    fx.sparks(c, 10, this.th.spark, 9, 0.06);
    fx.light(c, this.th.main, 12, 0.12, 6);
    audio.shieldHit(0.6);
  }
  /** bronze stomp dust when planting the feet */
  plant(pos: THREE.Vector3, n = 5) { this.fx.dustPuff(new THREE.Vector3(pos.x, pos.y, pos.z), n, 0xd8c8a8, 0.9); }

  /** ult: bronze-and-jade rune circle + rising embers */
  ultCharge(pos: THREE.Vector3) {
    const fx = this.fx;
    fx.aura(pos, Math.random() < 0.5 ? this.th.main : this.th.accent, 3, 2.2);
    fx.chargeIn(pos, Math.random() < 0.5 ? this.th.accent : this.th.main, 3, 3.4);
    if (Math.random() < 0.4) fx.dust.spawn(pos.x + rnd(-1.2, 1.2), 0.1, pos.z + rnd(-1.2, 1.2), 0, rnd(1.5, 3), 0, 0.7, rnd(0.08, 0.16), 0xcbb89a, -1, 1);
    if (Math.random() < 0.3) { const sv = randSphere(new THREE.Vector3()); fx.glow.spawn(pos.x + sv.x * 2, 0.2, pos.z + sv.z * 2, 0, rnd(2, 5), 0, rnd(0.5, 1), 0.06, this.th.accent, -1, 1, { kind: P_EMBER, hdr: 2.3 }); }
  }
  /** meteor-style landing with the shield: the biggest kinetic moment */
  finale(pos: THREE.Vector3) {
    const fx = this.fx;
    const p0 = new THREE.Vector3(pos.x, pos.y, pos.z);
    this.groundSlam(p0, 1.4);
    fx.pillar(p0.clone(), this.th.accent, 1.2, 1.5, 16);
    fx.pillar(p0.clone(), this.th.main, 0.9, 0.8, 12);
    this.shockDisc(p0, 12, this.th.accent, 0.6, 0.12);
    fx.ring(p0, 16, 0xffffff, 0.8);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const p = p0.clone().add(new THREE.Vector3(Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5)); fx.crack(p, 2.4, this.th.accent); fx.debris(p, 5); }
    fx.lightning(p0.clone(), 12, this.th.accent);
    fx.post?.impactFrame(0.12, this.th.impact);
    fx.post?.shockAt(p0.clone().setY(p0.y + 1), 1.4, 2, 0.8);
    fx.post?.punch(1.3, 1.2, p0.clone().setY(p0.y + 1), fx.camera ?? undefined);
    fx.blast(p0, 22, 16);
    audio.boom(); audio.thunder(); audio.shieldHit(2);
  }
  /** ghost of a spinning disc (used for the ult's multi-ricochet blur) */
  discGhost(from: THREE.Vector3, to: THREE.Vector3) {
    const fx = this.fx;
    const grp = new THREE.Group();
    const core = ADD(this.th.core, 1, 2.4), glowM = ADD(this.th.main, 0.5, 1.8);
    const pts = [from.clone(), from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 0.3, 0)), to.clone()];
    grp.add(new THREE.Mesh(fx.ribbon(pts, 0.32), glowM), new THREE.Mesh(fx.ribbon(pts, 0.07), core));
    grp.children.forEach((c) => { c.renderOrder = 5; c.frustumCulled = false; });
    fx.addTimed(grp, 0.28, (k) => { core.opacity = k * k; glowM.opacity = 0.5 * k; });
  }
  get up() { return UP; }
}
