import * as THREE from 'three';
import type { Player, Target } from './player';
import type { Lubao } from './lubao';
import type { QuanVu } from './quanvu';
import type { Hancock } from './hancock';
import type { Sasuke } from './sasuke';
import type { ThienCo } from './thienco';
import type { ThachHoc } from './thachhoc';
import type { HoaLuc } from './hoaluc';
import type { Kagetsu } from './kagetsu';
import type { FX, StageVeil } from './fx';
import type { Shiva } from './shiva';
import type { Vishnu } from './vishnu';
import type { Brahma } from './brahma';
import { eulerQ, type Rig, type V3 } from './rig';
import { HU_POSES } from './hancockMoves';
import { ACT, crossRelease, crossSide, fusionCenter, fusionSeparation, heldFall, indraFlight, indraScale, quanVuStepBack, ramp, riderFall, shellGlint, smooth } from './ultimateStaging';

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const KICK = HU_POSES.FRONT;
const lerp = THREE.MathUtils.lerp;
type Emission = { material: THREE.MeshToonMaterial | null; intensity: number };
type Transform = { o: THREE.Object3D | null; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 };

/** Draw-time corrections to existing actors and props. There are no new scene
 * objects (and no random samples or Three UUIDs). Game.render restores the
 * original transforms even if either the color or outline draw throws. */
export class UltimateMotion {
  private transforms: Transform[] = Array.from({ length: 24 }, () => ({
    o: null, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(),
  }));
  private count = 0;
  private beamAlpha: { value: number }[] = [];
  private beamAlphaBefore: number[] = [];
  private opacities: { material: THREE.Material | null; opacity: number }[] = [];
  private toned = 0;
  private emission: Emission[] = [];
  private nEmission = 0;
  private socket = new THREE.Vector3();
  private point = new THREE.Vector3();
  private end = new THREE.Vector3();
  private side = new THREE.Vector3();
  private fwd = new THREE.Vector3();
  private projected = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private parent = new THREE.Quaternion();

  // Two small, depth-tested highlights sampled by both compositors; w=0
  // disables the slot. They're display accents, not particles or hit volumes.
  readonly marks = [new THREE.Vector4(), new THREE.Vector4()];
  readonly inks = [new THREE.Vector4(), new THREE.Vector4()];

  private save(o: THREE.Object3D) {
    const s = this.transforms[this.count++];
    s.o = o; s.p.copy(o.position); s.q.copy(o.quaternion); s.s.copy(o.scale);
    return o;
  }

  restore() {
    while (this.count > 0) {
      const { o, p, q, s } = this.transforms[--this.count];
      if (o) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); o.updateWorldMatrix(false, true); }
      this.transforms[this.count].o = null;
    }
    for (let i = 0; i < this.beamAlpha.length; i++) this.beamAlpha[i].value = this.beamAlphaBefore[i];
    this.beamAlpha.length = 0;
    while (this.nEmission > 0) {
      const slot = this.emission[--this.nEmission];
      if (slot.material) slot.material.emissiveIntensity = slot.intensity;
      slot.material = null;
    }
    while (this.nLights > 0) {
      const slot = this.lights[--this.nLights];
      if (slot.light) slot.light.intensity = slot.intensity;
      slot.light = null;
    }
    while (this.toned > 0) {
      const slot = this.opacities[--this.toned];
      if (slot.material) slot.material.opacity = slot.opacity;
      slot.material = null;
    }
  }
  private lights: { light: THREE.PointLight | null; intensity: number }[] = [];
  private nLights = 0;

  private tone(material: THREE.Material, factor: number) {
    const i = this.toned++;
    const slot = this.opacities[i] ?? (this.opacities[i] = { material: null, opacity: 0 });
    slot.material = material; slot.opacity = material.opacity;
    material.opacity *= factor;
  }

  toneForeground(a: Player, fx: FX, strength: number) {
    const aura = a.m.aura.material as THREE.Material;
    this.tone(aura, 1 - .87 * strength);
    const tone = (effects: Iterable<{ obj: THREE.Object3D; veil?: readonly StageVeil[] }>) => {
      for (const effect of effects) {
        if (!effect.obj.visible || !effect.veil) continue;
        for (const [material, reduction] of effect.veil) this.tone(material, 1 - reduction * strength);
      }
    };
    tone(fx.items);
    for (const { l, stageVeil } of fx.lights) {
      if (!stageVeil || l.intensity <= 0) continue;
      const i = this.nLights++;
      const slot = this.lights[i] ?? (this.lights[i] = { light: null, intensity: 0 });
      slot.light = l; slot.intensity = l.intensity;
      l.intensity *= 1 - stageVeil * strength;
    }
    // The X resolves before the original, much larger wall becomes a ground scar.
    if (a.char === 'kagetsu') {
      const tail = smooth(ramp(a.ultT, ACT.cross.follow + .06, ACT.cross.end));
      if (tail > 0) for (const wall of (a as Kagetsu).ultimateCrossWalls ?? []) {
        for (const ribbon of wall.ribbons) this.tone(ribbon.material, 1 - .93 * tail * strength);
      }
    }
    if (a.char === 'shiva' || a.char === 'vishnu' || a.char === 'brahma') tone((a as Shiva | Vishnu | Brahma).layer.items);
  }

  clearMarks() { this.marks[0].w = this.marks[1].w = 0; }

  private highlight(index: number, at: THREE.Vector3, size: number, color: [number, number, number], opacity: number, cam: THREE.PerspectiveCamera) {
    const v = this.projected.copy(at).project(cam);
    if (v.z < -1 || v.z >= 1) return;
    const depth = -this.end.copy(at).applyMatrix4(cam.matrixWorldInverse).z;
    if (depth <= cam.near) return;
    this.marks[index].set(v.x * .5 + .5, v.y * .5 + .5, v.z * .5 + .5,
      Math.min(.20, size * .5 / (depth * Math.tan(cam.fov * Math.PI / 360))));
    this.inks[index].set(...color, opacity);
  }

  private slashArm(rig: Rig, sign: number, progress: number, weight: number, inside: THREE.Vector3, forward: THREE.Vector3) {
    const j = rig.j, armor = sign < 0;
    const arm: V3 = armor
      ? [lerp(-.61, -1.84, progress), lerp(.2, .76, progress), lerp(-.63, -.18, progress)]
      : [lerp(-2.34, -1.16, progress), lerp(-.25, -.88, progress), lerp(-.46, -.30, progress)];
    this.save(j.chest).quaternion.slerp(eulerQ([lerp(-.08, .24, progress), sign * lerp(-.31, .28, progress), 0], this.q), weight);
    this.save(j.armR).quaternion.slerp(eulerQ(arm, this.q), weight);
    this.save(j.elbowR).quaternion.slerp(eulerQ([lerp(-.70, -.09, progress), 0, 0], this.q), weight);
    // Sweep in opposite diagonals. Orient the wrist so you can follow the
    // existing 3D weapons, not just see two camera-space slashes on a card.
    const angle = armor ? lerp(-.41, .22, progress) : lerp(.83, -.46, progress);
    const direction = this.end.copy(inside).multiplyScalar(-sign * Math.cos(angle))
      .addScaledVector(UP, Math.sin(angle)).addScaledVector(forward, armor ? .17 : .26).normalize();
    const wrist = this.q.setFromUnitVectors(FORWARD, direction);
    j.elbowR.getWorldQuaternion(this.parent).invert();
    this.save(j.handR).quaternion.slerp(wrist.premultiply(this.parent), weight);
  }

  pose(a: Player, b: Target | null, cam: THREE.PerspectiveCamera, strength: number) {
    const t = a.ultT, j = a.rig.j;
    switch (a.char) {
      case 'vishnu':
      case 'brahma': {
        // Closed petals in the close-up are several metres tall. Let them
        // unfold below the face, then return to full scale on the wide shot.
        const lotus = (a as Vishnu | Brahma).ultimateLotus;
        const opening = 1 - smooth(ramp(t, .65, 1.85));
        if (lotus?.parent && opening > 0) this.save(lotus).scale.y *= 1 - .80 * opening * strength;
        break;
      }
      case 'kagetsu': {
        const kg = a as Kagetsu, armor = kg.armor;
        const { from, contact, follow, end, shoulder, guard } = ACT.cross;
        if (!armor?.alive || t < from || t >= end) break;
        const release = crossRelease(t);
        const weight = smooth(ramp(t, from, contact - .012)) * (1 - release);
        const sweep = smooth(ramp(t, contact - .025, follow));
        const side = crossSide(a, this.side), forward = a.facing(this.fwd);
        if (a.fired.has('fin')) {
          // Offsets are relative to the rigs, never the Player.pos reference.
          this.end.copy(side).applyQuaternion(this.q.copy(a.root.quaternion).invert());
          this.save(a.rig.body).position.addScaledVector(this.end, shoulder * (1 - release) / a.root.scale.x);
          this.end.copy(side).applyQuaternion(this.q.copy(armor.rig.root.quaternion).invert());
          this.save(armor.rig.body).position.addScaledVector(this.end, guard * (1 - release) / armor.rig.root.scale.x);
        }
        this.slashArm(a.rig, 1, sweep, weight, side, forward);
        this.slashArm(armor.rig, -1, sweep, weight, side, forward);
        const walls = kg.ultimateCrossWalls;
        if (!walls) break;
        const aChest = a.rig.j.chest.getWorldPosition(this.point);
        const bChest = armor.rig.j.chest.getWorldPosition(this.socket);
        const x = aChest.lerp(bChest, .53).addScaledVector(forward, 1.3);
        x.y -= .10;
        for (let i = 0; i < walls.length; i++) {
          const w = walls[i];
          if (!w.group.parent || !w.group.visible) continue;
          const cut = w.group.worldToLocal(this.end.copy(x));
          const axis = this.projected.copy(side).addScaledVector(UP, i === 0 ? -.78 : .62).normalize();
          w.group.getWorldQuaternion(this.parent).invert();
          const slope = this.q.setFromUnitVectors(FORWARD, axis.applyQuaternion(this.parent));
          // Keep the X at blade height. Only the ground fissures retain the
          // length of the original world cut during this close-up.
          for (let k = 0; k < w.ribbons.length; k++) {
            const ribbon = this.save(w.ribbons[k]);
            const blend = 1 - release;
            ribbon.position.lerp(cut, blend);
            ribbon.quaternion.slerp(slope, blend);
            ribbon.scale.x *= lerp(1, .28 - (3 - k) * .05, blend);
            ribbon.scale.y *= lerp(1, .015 + (3 - k) * .011, blend);
            ribbon.scale.z *= lerp(1, i ? .142 : .116, blend);
            const fade = smooth(ramp(t, contact + .08, end));
            this.tone(w.ribbons[k].material, 1 - (.58 + .34 * fade) * blend);
          }
        }
        break;
      }
      case 'chienthan': {
        const crest = (a as Lubao).ultimateCrest;
        const d = riderFall(a);
        if (!crest || d >= 0) break;
        const u = smooth(ramp(t, ACT.halberd.from, ACT.halberd.to));
        this.save(a.root).position.y += d;
        this.save(j.chest).rotateX(.58 * u);
        this.save(j.armR).rotateX(2.2 * u);
        this.save(j.armL).rotateX(1.64 * u);
        this.save(crest).position.y += d * 1.23;
        crest.rotateX(1.38 * u);
        break;
      }
      case 'bathien': {
        const d = heldFall(a, b);
        if (b && d < 0) {
          this.save(b.root).position.y += d;
          const u = smooth(ramp(t, ACT.hammer.from, ACT.hammer.to));
          this.save(j.chest).rotateX(.55 * u);
          this.save(j.armR).rotateX(2.05 * u);
          this.save(j.armL).rotateX(1.72 * u);
        }
        break;
      }
      case 'quanvu': {
        const offset = quanVuStepBack(a as QuanVu, this.point);
        if (offset.lengthSq() > 0) this.save(a.root).position.add(offset);
        break;
      }
      case 'sasuke': {
        const s = a as Sasuke, arrow = s.ultimateArrow, parent = arrow.parent;
        if (!b?.root.visible || !s.ultimateBow.visible || !arrow.visible || !parent || t < ACT.indra.from || t > ACT.indra.to) break;
        const u = ramp(t, ACT.indra.from, ACT.indra.to);
        indraFlight(s, b, this.socket, this.point, this.fwd);
        this.save(arrow).position.copy(parent.worldToLocal(this.point));
        if (this.fwd.lengthSq() > .5) {
          this.parent.copy(parent.getWorldQuaternion(this.q)).invert();
          this.q.setFromUnitVectors(FORWARD, this.fwd).premultiply(this.parent);
          arrow.quaternion.slerp(this.q, smooth(Math.min(1, u * 4)));
        }
        arrow.scale.z *= indraScale(u);
        break;
      }
      case 'nuvuong': {
        const heart = (a as Hancock).ultimateHeart;
        if (t < ACT.kick.from || t >= ACT.kick.to + .115) break;
        const tuck = smooth(ramp(t, ACT.kick.from, ACT.kick.extend));
        const extend = smooth(ramp(t, ACT.kick.extend, ACT.kick.to - .02));
        const hold = 1 - smooth(ramp(t, ACT.kick.to + .035, ACT.kick.to + .115));
        this.save(j.thighR).quaternion.slerp(eulerQ(KICK.thighR, this.q), tuck * lerp(.62, 1, extend) * hold);
        this.save(j.kneeR).quaternion.slerp(eulerQ(KICK.kneeR, this.q), extend * hold);
        j.kneeR.rotateX(.97 * tuck * (1 - extend));
        this.save(j.footR).quaternion.slerp(eulerQ(KICK.footR, this.q), extend * hold);
        if (heart && b?.root.visible && t >= ACT.kick.wave) {
          const u = ramp(t, ACT.kick.wave, ACT.kick.to);
          heart.getWorldPosition(this.point);
          b.rig.j.chest.getWorldPosition(this.socket);
          this.point.lerp(this.socket, u ** 1.5);
          this.highlight(0, this.point, .54 - .17 * u, [.98, .25, .52], strength * Math.sin(Math.PI * (u * .86 + .04)), cam);
        }
        break;
      }
      case 'vocuc': {
        if (t < ACT.fusion.from || t >= ACT.fusion.to) break;
        const k = smooth(ramp(t, ACT.fusion.from, ACT.fusion.from + .12));
        const u = ramp(t, ACT.fusion.wave, ACT.fusion.to);
        fusionCenter(a, this.socket);
        if (t < ACT.fusion.wave || !b?.root.visible) {
          a.facing(this.fwd); this.side.set(this.fwd.z, 0, -this.fwd.x);
          const sep = fusionSeparation(t);
          this.highlight(0, this.point.copy(this.socket).addScaledVector(this.side, sep), .51, [.22, .73, 1], .78 * k * strength, cam);
          this.highlight(1, this.point.copy(this.socket).addScaledVector(this.side, -sep), .51, [1, .23, .38], .78 * k * strength, cam);
        } else {
          // A fast annular pinch connects the two powers to the existing
          // victim-centred burst. No projectile or extra explosion is spawned.
          b.rig.j.chest.getWorldPosition(this.point);
          this.point.lerp(this.socket, 1 - smooth(u));
          this.highlight(0, this.point, lerp(.49, 1.14, u), [.77, .45, 1], .99 * strength, cam);
        }
        break;
      }
      case 'quangtoc': {
        // Keep the finger snap distinguishable before the intentional light-body transition.
        const exposure = 1 - .93 * strength * (1 - smooth(ramp(t, .98, 1.30)));
        if (exposure >= .999) break;
        for (const material of a.flashMats) {
          const i = this.nEmission++;
          const slot = this.emission[i] ?? (this.emission[i] = { material: null, intensity: 0 });
          slot.material = material; slot.intensity = material.emissiveIntensity;
          material.emissiveIntensity *= exposure;
        }
        break;
      }
      case 'hoaluc': {
        const p = shellGlint(a as HoaLuc, this.point);
        if (p) this.highlight(0, p, .31, [1, .79, .48], .94 * strength, cam);
        break;
      }
      case 'thienco': {
        const beam = (a as ThienCo).beam;
        if (!beam || t < 3.29) break;
        // The nozzle, thin white core and a cyan edge read as distinct
        // shapes rather than one screen-filling white volume.
        for (const [mat, reduction] of [[beam.mc, .59], [beam.mg, .88]] as const) {
          const alpha = mat.uniforms.uA;
          this.beamAlphaBefore[this.beamAlpha.length] = alpha.value;
          this.beamAlpha.push(alpha);
          alpha.value *= 1 - reduction * strength;
        }
        for (const [mesh, scale] of [[beam.core, .67], [beam.glow, .63]] as const) {
          const w = 1 - (1 - scale) * strength;
          this.save(mesh).scale.x *= w; mesh.scale.y *= w;
        }
        this.save(beam.muzzle).scale.multiplyScalar(1 - .47 * strength);
        this.tone(beam.mm, 1 - .42 * strength);
        break;
      }
      case 'thachhoc': {
        const beam = (a as ThachHoc).ultimateReactor?.beam;
        if (!beam?.visible) break;
        this.tone(beam.material as THREE.Material, 1 - .36 * strength);
        break;
      }
    }
  }
}
