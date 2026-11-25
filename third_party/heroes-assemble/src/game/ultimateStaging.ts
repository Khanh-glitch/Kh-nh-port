import * as THREE from 'three';
import type { Player, Target } from './player';
import type { TranSon } from './transon';
import type { ThienCo } from './thienco';
import type { Sasuke } from './sasuke';
import type { HuyenVan } from './huyenvan';
import type { CuongNham } from './cuongnham';
import type { HuVuong } from './hu';
import type { BangVuc } from './bangvuc';
import type { QuangToc } from './quangtoc';
import type { Kagetsu } from './kagetsu';
import type { BaThien } from './bathien';
import type { KimQuang } from './kimquang';
import type { ThietQuyen } from './thietquyen';
import type { LinhHau } from './linhhau';
import type { HoaLuc } from './hoaluc';
import type { ThachHoc } from './thachhoc';
import type { QuanVu } from './quanvu';
import type { MissileFighter } from './missile';
import type { Lubao } from './lubao';
import type { Hancock } from './hancock';
import type { Odin } from './odin';
import type { Shiva } from './shiva';
import type { Brahma } from './brahma';
import { QUAN_VU } from './quanVuUltimate';

export type StageCue = 'face' | 'hands' | 'bladeRing' | 'sword' | 'guard' | 'shield' | 'core' | 'beamLine' | 'swarm' |
  'bow' | 'arrow' | 'fist' | 'grip' | 'quash' | 'rain' | 'magma' | 'rift' | 'collapse' | 'ice' | 'rime' |
  'light' | 'mirrors' | 'armor' | 'rocks' | 'hammer' | 'avatar' | 'clap' | 'palm' | 'fusion' |
  'fissure' | 'staff' | 'flare' | 'muzzle' | 'shells' | 'reactor' | 'silo' | 'dive' | 'lane' |
  'horse' | 'chargeLane' | 'crest' | 'reins' | 'statue' | 'heart' | 'ground' | 'raid' | 'dragonCourse' | 'crossPair' |
  'ironAirspace' | 'lavaAirspace' | 'lavaDrop' | 'missileAirspace' | 'missileDrop' |
  'spearCourt' | 'fateCourt' | 'mirrorCourt' | 'stormCourt' | 'gungnir' | 'tandava' | 'thirdEye' | 'relics' | 'wheelCourt' | 'egg';
export type StageView = 'portrait' | 'duet' | 'contact' | 'field' | 'fall';
export type StageShot = Readonly<{
  view: StageView; cue: StageCue; attention: number; veil: number; live: boolean;
}>;

/** Established at the start of the cast, before the raiders move or the victim is launched. */
export type StageAnchors = { source: THREE.Vector3; landing: THREE.Vector3; fallLanding: THREE.Vector3; fallHeight: number };
// [stage radius, readable sky height, focus bias, maximum useful source height].
const AIRSPACE = {
  ironAirspace: [4.65, 8.1, .51, 6.2], lavaAirspace: [5.15, 11, .65, 2.5], lavaDrop: [4.4, 15.3, 1, 0],
  missileAirspace: [8.6, 10.9, .70, 3.2], missileDrop: [5.3, 13.6, 1, 0],
  spearCourt: [6.4, 4.4, .65, 4.4], fateCourt: [6, 8.6, .73, 5.2], mirrorCourt: [5.35, 2.8, .92, 0],
  stormCourt: [6.6, 9.0, .71, 9.45],
} satisfies Partial<Record<StageCue, readonly number[]>>;
const layout = (cue: StageCue) => AIRSPACE[cue as keyof typeof AIRSPACE];
export const isFixedStage = (cue: StageCue) => layout(cue) !== undefined;

// Match-on-action staging also reads the paired pose at the impact, independent
// of the victim's next knockback frame and the armor's transient raised blade tip.
export function crossSide(a: Player, out: THREE.Vector3) {
  a.facing(out);
  return out.set(out.z, 0, -out.x);
}
export function crossRelease(t: number) { return smooth(ramp(t, ACT.cross.release, ACT.cross.end)); }

// Visual lead-ins end on the authored hit. None of these functions moves a
// simulation actor, deals damage or runs on the authoritative server.
export const ACT = {
  indra: { from: 2.56, to: 1.45 + 6 * .12 + .2 + .38 },
  halberd: { from: 3.65, to: 3.95 },
  kick: { from: 2.97, extend: 3.07, wave: 3.115, to: 3.6 - .35 },
  hammer: { from: 2.875, to: 2.5 + (3.45 - 2.5) * .55 },
  fusion: { from: 1.4, wave: 2.32, to: 2.5 },
  cross: { from: 4.12, contact: 4.20, follow: 4.36, release: 4.49, end: 4.68, shoulder: 2.75, guard: -2.33 },
} as const;
export const ramp = (t: number, from: number, to: number) => THREE.MathUtils.clamp((t - from) / (to - from), 0, 1);
export const smooth = (k: number) => k * k * (3 - 2 * k);

export function riderFall(a: Player) {
  return a.char === 'chienthan' && (a as Lubao).ultimateCrest && a.ultT >= ACT.halberd.from
    ? -Math.max(0, a.pos.y - a.ultBaseY) * ramp(a.ultT, ACT.halberd.from, ACT.halberd.to) ** 1.65 : 0;
}
export function quanVuStepBack(a: QuanVu, out: THREE.Vector3) {
  const t = a.ultT;
  if (!a.ultimateLiftFrom || t < QUAN_VU.lift || t >= QUAN_VU.lift + QUAN_VU.stepBack) return out.set(0, 0, 0);
  return out.copy(a.ultimateLiftFrom).multiplyScalar(1 - smooth(ramp(t, QUAN_VU.lift, QUAN_VU.lift + QUAN_VU.stepBack)));
}
export function heldFall(a: Player, target?: Target | null) {
  if (a.char !== 'bathien' || !target || a.ultT < ACT.hammer.from || a.ultT >= ACT.hammer.to || !target.frozen) return 0;
  const base = (a as BaThien).ultimateHoldHeight(target);
  return base == null ? 0 : Math.min(0, base - target.pos.y) * ramp(a.ultT, ACT.hammer.from, ACT.hammer.to) ** 1.45;
}
export const indraScale = (u: number) => 1 - .28 * u;
export function indraFlight(a: Sasuke, b: Target | null, socket: THREE.Vector3, out: THREE.Vector3, heading: THREE.Vector3) {
  a.ultimateArrow.getWorldPosition(socket);
  if (!b || a.ultT < ACT.indra.from) return out.copy(socket);
  const u = ramp(a.ultT, ACT.indra.from, ACT.indra.to);
  b.rig.j.chest.getWorldPosition(out);
  heading.copy(out).sub(socket);
  const length = heading.length();
  if (length < .02) return out.copy(socket);
  heading.multiplyScalar(1 / length);
  // The tip arrives at the torso, rather than passing through it shaft-first.
  const travel = Math.max(0, length - 3.7 * a.ultimateBow.scale.z * indraScale(u));
  return out.copy(socket).addScaledVector(heading, travel * u ** 1.06);
}
export function fusionCenter(a: Player, out: THREE.Vector3) {
  return a.facing(out).multiplyScalar(2.2).add(a.pos).setY(a.ultBaseY + 1.5);
}
export function fusionSeparation(t: number) {
  return 2.2 * (1 - ramp(t, ACT.fusion.from, ACT.fusion.to));
}

export function stageAxisOrigin(a: Player, cue: StageCue) {
  if (cue === 'armor') return (a as Kagetsu).armor?.pos ?? a.pos;
  return a.pos;
}

export function shellGlint(a: HoaLuc, out: THREE.Vector3) {
  const shell = a.ultimateShell;
  if (!shell) return null;
  const u = ramp(a.ultT, shell.t, shell.t + .445);
  return out.copy(shell.at).setY(shell.at.y + .14 + 11.1 * (1 - u ** 1.25));
}

interface Landmark { p: THREE.Vector3; x: number; y: number; sight: number }
/** A small reusable set of world-space landmarks, not an AABB of particles. */
export class StageFrame {
  points: Landmark[] = Array.from({ length: 28 }, () => ({ p: new THREE.Vector3(), x: 0, y: 0, sight: 0 }));
  count = 0;
  aim = new THREE.Vector3();
  private accents = new THREE.Vector3();
  private nAccents = 0;
  private tmp = new THREE.Vector3();
  private to = new THREE.Vector3();
  private fw = new THREE.Vector3();
  private floor = new THREE.Vector3();
  private front = new THREE.Vector3();
  private origin = new THREE.Vector3();
  private heading = new THREE.Vector3();
  private motion = new THREE.Vector3();

  private add(p: THREE.Vector3, x: number, y: number, interest = false, sight = 0) {
    if (this.count >= this.points.length) return;
    const m = this.points[this.count++]; m.p.copy(p); m.x = x; m.y = y; m.sight = sight;
    if (interest) { this.accents.add(p); this.nAccents++; }
  }
  private mark(o: THREE.Object3D | undefined | null, x: number, y = x, dy = 0, sight = 0, offset?: THREE.Vector3) {
    if (!o) return;
    o.getWorldPosition(this.tmp); this.tmp.y += dy; if (offset) this.tmp.add(offset);
    this.add(this.tmp, x, y, true, sight);
  }
  private rig(a: Target, dy: number, detail: boolean, offset?: THREE.Vector3) {
    const j = a.rig.j;
    const p = j.chest.getWorldPosition(this.tmp); p.y += dy; if (offset) p.add(offset);
    this.add(p, detail ? .45 : Math.max(.57, a.radius * .72), .35, false, 1);
    const h = j.head.getWorldPosition(this.tmp); h.y += dy + .10; if (offset) h.add(offset); this.add(h, .38, .48, false, .65);
    if (detail) return;
    for (const foot of [j.footL, j.footR]) {
      foot.getWorldPosition(this.tmp); this.tmp.y += dy; if (offset) this.tmp.add(offset); this.add(this.tmp, .28, .27);
    }
  }
  fill(stage: StageShot, a: Player, b: Target | null, targetMix: number, anchors?: StageAnchors) {
    this.count = this.nAccents = 0;
    this.accents.set(0, 0, 0);
    const { view, cue } = stage, t = a.ultT;
    const solo = view === 'portrait', detail = solo || view === 'contact';
    const wide = view === 'field' || view === 'fall';
    const air = layout(cue);
    if (air && anchors) {
      const [radius, nominal, bias, casterHeight] = air;
      const falling = view === 'fall' && anchors.fallHeight > 0;
      const source = anchors.source, landing = falling ? anchors.fallLanding : anchors.landing;
      const height = falling ? Math.max(nominal, anchors.fallHeight) : nominal;
      this.aim.copy(source).lerp(landing, bias).setY(landing.y + height * .44);
      // Fit a readable envelope, not the bounding box of the newest missile.
      // A high projectile can enter from above while the landing stays put.
      for (let k = 0; k < 8; k++) {
        const theta = k * Math.PI / 4;
        this.add(this.tmp.set(landing.x + radius * Math.cos(theta), landing.y + .4, landing.z + radius * Math.sin(theta)), .4, .42);
      }
      this.add(this.tmp.copy(landing).setY(landing.y + height), falling ? 1.4 : .52, falling ? 1.2 : .47);
      this.add(this.tmp.copy(landing).setY(landing.y + 1.15), .54, 1.05, false, 1);
      if (casterHeight) {
        this.add(this.tmp.copy(source).setY(source.y + 1.15), .64, 1.04, false, .85);
        this.add(this.tmp.copy(source).setY(source.y + casterHeight), .90, .53);
      }
      return;
    }
    if (cue === 'crossPair') {
      const armor = (a as Kagetsu).armor;
      if (armor?.alive) {
        const weight = 1 - crossRelease(t);
        const side = crossSide(a, this.heading);
        const shift = this.origin.copy(side).multiplyScalar(ACT.cross.shoulder * weight);
        const center = a.rig.j.chest.getWorldPosition(this.front).add(shift);
        const guard = this.motion.copy(side).multiplyScalar(ACT.cross.guard * weight);
        const face = armor.rig.j.head.getWorldPosition(this.to).add(guard);
        this.aim.copy(center).lerp(face, .42).addScaledVector(a.facing(this.fw), .56);
        this.rig(a, 0, false, shift);
        this.add(face, .76, .94, false, 1);
        armor.rig.j.chest.getWorldPosition(this.tmp); this.add(this.tmp.add(guard), 1.03, .56, false, 1);
        // Reserve a band through the two cutting arcs rather than zooming out
        // on each individual tip as it whips through the shot.
        this.add(this.tmp.copy(this.aim).addScaledVector(this.fw, .75).setY(a.ultBaseY + 2.75), 2.35, 2.45);
        return;
      }
    }
    if (cue === 'beamLine' && anchors) {
      const nozzle = ((a as ThienCo).beam?.grp ?? a.rig.j.chest).getWorldPosition(this.front);
      if (b) b.rig.j.chest.getWorldPosition(this.floor);
      else this.floor.copy(nozzle).addScaledVector(a.facing(this.fw), 3.5);
      this.aim.copy(nozzle).lerp(this.floor, .27).add(this.tmp.set(0, .16, 0));
      this.rig(a, 0, false);
      this.add(nozzle, .42, .42, false, 1);
      if (b) this.rig(b, 0, true);
      else this.add(this.floor, .45, .72, false, .75);
      return;
    }
    const motion = a.char === 'quanvu' ? quanVuStepBack(a as QuanVu, this.motion) : undefined;
    if (cue === 'chargeLane') {
      const rider = a as Lubao;
      // All four charges cross the same centre. Cover that part of the lane,
      // rather than panning after the horse's instantaneous jump to each entry.
      this.aim.copy(rider.ultimateRideCenter ?? b?.pos ?? a.pos).setY(a.ultBaseY + 1.8);
      const r = (rider.ultimateRideRadius ?? 9) * .77;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        this.tmp.copy(this.aim);
        this.tmp.x += r * Math.cos(angle); this.tmp.z += r * Math.sin(angle);
        this.add(this.tmp, .40, 1.48);
      }
      if (b) this.rig(b, 0, false);
      else this.add(this.aim, .4, .5, false, 1);
      return;
    }
    const da = riderFall(a), db = heldFall(a, b);
    const ja = a.rig.j, bChest = b?.rig.j.chest.getWorldPosition(this.to) ?? this.to.copy(a.pos).addScaledVector(a.facing(this.fw), 4).setY(a.ultBaseY + 1.3);
    bChest.y += db;
    a.facing(this.fw);
    this.floor.copy(b?.pos ?? bChest);
    this.floor.y = (a.floorAt?.(this.floor) ?? a.ultBaseY) + .12;
    ja.chest.getWorldPosition(this.front); this.front.y += da;
    ja.head.getWorldPosition(this.tmp); this.tmp.y += da;
    this.aim.copy(this.front).lerp(this.tmp, solo ? .48 : .12);
    if (motion) this.aim.add(motion);
    if (!solo && b) this.aim.lerp(bChest, wide ? 1 : targetMix);
    if ((!wide || !b) && a.root.visible) this.rig(a, da, detail, motion);
    if (!solo && b) this.rig(b, db, detail);

    switch (cue) {
      case 'face': break;
      case 'hands': this.mark(ja.handR, .28); this.mark(ja.handL, .28); break;
      case 'bladeRing': {
        // The arc above the stance, not the entire radius of all eight sparks.
        this.mark(ja.handR, .3); this.mark(ja.handL, .3);
        for (const blade of a.ultBlades) this.mark(blade, .12, .40);
        break;
      }
      case 'raid': {
        if (b) this.aim.copy(bChest).lerp(this.aim, 1 - .76 * smooth(ramp(t, 1.42, 1.77)));
        const count = Math.min(4, a.ultBlades.length);
        for (let i = 0; i < count; i++) {
          const blade = a.ultBlades[i];
          if (blade.position.distanceTo(this.floor) < 8.5) this.mark(blade, .27, .65);
        }
        break;
      }
      case 'sword': this.mark(a.m?.swords[0]?.tip, .35); break;
      case 'guard': this.mark((a as TranSon).tm?.shield ?? ja.handL, .66, .58); break;
      case 'shield': {
        const ts = a as TranSon;
        if (ts.flight) this.mark(ts.flight.mesh, .6, .57, 0, .75);
        else this.mark(ja.handL, .6, .55);
        break;
      }
      case 'core': this.mark((a as ThienCo).tcm?.coreMeshes[0] ?? ja.chest, .26); break;
      case 'swarm': {
        this.mark(ja.chest, .55);
        let sample = 0;
        for (const s of (a as ThienCo).shots ?? []) {
          if (s.kind !== 'missile' || s.done || ++sample > 4 || s.pos.distanceTo(this.front) > 11) continue;
          this.add(s.pos, .39, .4, true);
        }
        break;
      }
      case 'bow': case 'arrow': {
        const s = a as Sasuke;
        if (!s.ultimateBow?.visible) break;
        s.ultimateBow.getWorldPosition(this.tmp); this.tmp.y += 4.3 * s.ultimateBow.scale.y;
        this.add(this.tmp, 1.82, 1.68, true);
        if (s.ultimateArrow?.visible) {
          indraFlight(s, cue === 'arrow' ? b : null, this.origin, this.tmp, this.heading);
          this.add(this.tmp, .65, .47, true);
        }
        break;
      }
      case 'fist': this.mark(a.char === 'thietquyen' ? (a as ThietQuyen).tm?.fistR ?? ja.handR : ja.handR, .44); break;
      case 'grip': this.mark(ja.handR, .4); this.mark(ja.handL, .4); if (b) this.add(bChest, 1.15, 1.2, true); break;
      case 'quash': {
        this.mark(ja.handR, .38); this.mark(ja.handL, .38);
        if (b) this.add(bChest, .86, .85, true);
        const slam = (a as HuyenVan).slamTo;
        this.add(t >= 3.1 && slam ? slam : this.floor, .82, .55, true);
        break;
      }
      case 'rain': {
        this.add(this.floor, 3.2, .66, true);
        const f = (a as CuongNham).fists?.find(m => m.sky && m.pos.y < a.ultBaseY + 9 && !m.big);
        if (f) this.mark(f.mesh, 1.25, 2.25);
        break;
      }
      case 'magma': {
        const f = (a as CuongNham).fists?.find(m => m.big && m.sky);
        this.add(f?.tgt ?? this.floor, 2.6, .62, true);
        if (f) {
          // Fit the lead face and a portion of the wrist; keep the impact ring.
          this.tmp.copy(f.pos); this.tmp.y = Math.min(f.pos.y + 1.6, this.floor.y + 25.8);
          this.add(this.tmp, 3.1, 2.15, true, 1);
        } else if (t < 3.2) {
          this.tmp.copy(this.floor).y += 12 + 14 * smooth(ramp(t, 2.79, 3.03));
          this.add(this.tmp, 2.1, 1.3, true);
        }
        break;
      }
      case 'rift': this.mark(ja.handR, .37); this.add(this.tmp.copy(this.floor).setY(a.ultBaseY + 3.3), 2.7, 1.3, true); break;
      case 'collapse': if ((a as HuVuong).ultSing) this.add(this.tmp.copy(bChest).setY(bChest.y - 1.6), 2.2, 1.8, true); break;
      case 'ice': this.add(this.floor, 1.25, .55, true); this.mark((a as BangVuc).ultBlock, .82, .55, .75); break;
      case 'rime': this.add(this.floor, 3.2, .55, true); this.add(this.tmp.copy(this.floor).setY(a.ultBaseY + 3.2), 2.1, .95, true); break;
      case 'light': {
        this.add(this.floor, 1.4, .55);
        const p = (a as QuangToc).ultPts;
        for (let i = 1; p && i < p.length; i++) this.add(p[i], .32, .38, true);
        break;
      }
      case 'mirrors': for (const c of (a as Kagetsu).clones ?? []) if (c.alive) this.mark(c.rig.j.chest, .66, .85); break;
      case 'armor': {
        const ar = (a as Kagetsu).armor;
        if (ar?.alive) {
          this.mark(ar.rig.j.head, 1.4, 1.18);
          if (t < 3.58) this.mark(ar.model.edge, .68);
          this.mark(ar.rig.j.handR, .87);
        }
        break;
      }
      case 'rocks': {
        let n = 0;
        for (const r of (a as BaThien).ultRocks ?? []) if (r.alive && n++ < 8) this.add(r.pos, .45, .45, true);
        break;
      }
      case 'hammer': this.add(this.floor, .86, .48, true); this.mark(ja.handR, .45); this.mark(ja.handL, .37); break;
      case 'avatar': case 'clap': case 'palm': {
        const av = (a as KimQuang).av;
        if (!av?.m.rig.root.visible) break;
        this.mark(av.m.rig.j.head, 1.45, 1.32);
        this.add(av.palm('R', this.tmp), 1.10, 1.15, true);
        if (cue !== 'palm') this.add(av.palm('L', this.tmp), 1.10, 1.15, true);
        if (cue === 'palm' && b) this.add(this.floor, 1.4, .55, true);
        break;
      }
      case 'fusion': {
        fusionCenter(a, this.origin);
        const sep = fusionSeparation(t);
        this.heading.set(this.fw.z, 0, -this.fw.x);
        this.add(this.tmp.copy(this.origin).addScaledVector(this.heading, sep), .61, .56, true);
        this.add(this.tmp.copy(this.origin).addScaledVector(this.heading, -sep), .61, .56, true);
        break;
      }
      case 'fissure': this.add(this.tmp.copy(this.floor).addScaledVector(this.fw, -4), .42, .45, true);
        this.add(this.tmp.copy(this.floor).addScaledVector(this.fw, 7), .42, .45, true); break;
      case 'staff': {
        const staff = (a as LinhHau).lm?.staff;
        this.mark(staff?.tipA, .61, .51, 0, .85); this.mark(staff?.tipB, .61, .51, 0, .85);
        this.add(this.floor, .92, .48, true);
        break;
      }
      case 'flare':
        this.mark((a as HoaLuc).activeMuzzle ?? ja.handR, .29);
        this.add(this.tmp.copy(a.pos).setY(a.pos.y + 1.85 + 3.3 * smooth(ramp(t, .24, .52))), .46, .54, true); break;
      case 'muzzle': this.mark((a as HoaLuc).activeMuzzle ?? ja.handR, .34); break;
      case 'shells': {
        const caster = a as HoaLuc;
        this.add(caster.ultimateShell?.at ?? this.floor, 2.7, .57, true);
        const glint = shellGlint(caster, this.tmp);
        this.add(glint ?? this.tmp.copy(this.floor).setY(this.floor.y + 8), .34, .51, true);
        break;
      }
      case 'reactor': {
        const r = (a as ThachHoc).ultimateReactor;
        if (r) {
          this.mark(r.frame, 2.25, .85);
          for (const tower of r.towers) this.mark(tower.root, .71, .54, .5);
          this.add(this.floor, .85, .48, true);
        } else this.add(this.tmp.copy(this.floor).setY(this.floor.y + 2.8), 3, .65, true);
        break;
      }
      case 'dragonCourse': {
        // Aim down the flight corridor. Fit the actual head, but don't pan
        // after it while it coils around the blade. This also gives the body
        // a little space to follow the head across the frame.
        const head = (a as QuanVu).ultimateDragonHead;
        if (head) this.add(head, 1.3, 1.12);
        const lift = smooth(ramp(t, QUAN_VU.lift - .15, QUAN_VU.lift + .38));
        for (const x of [-1, 1]) {
          this.tmp.copy(a.pos).addScaledVector(this.fw, x * 2.4 * lift);
          if (motion) this.tmp.add(motion);
          this.tmp.y = Math.max(this.tmp.y + 1.38, a.ultBaseY + lift * 8.6 * (1 - smooth(ramp(t, QUAN_VU.plunge, QUAN_VU.contact))));
          this.add(this.tmp, .7, .72, true);
        }
        this.mark(a.m?.swords[0]?.tip, .52, .52, 0, 0, motion);
        this.add(this.floor, 1.0, .51, true, .65);
        break;
      }
      case 'silo': {
        this.add(this.floor, 2.55, .6, true);
        const shells = (a as MissileFighter).sys?.list ?? [];
        let n = 0;
        for (let i = shells.length - 1; i >= 0 && n < 3; i--) {
          const s = shells[i];
          if (s.done || s.pos.y > a.ultBaseY + 11 || s.pos.distanceTo(this.floor) > 14) continue;
          this.add(s.pos, .35, .55, true); n++;
        }
        break;
      }
      case 'dive': {
        const m = (a as MissileFighter).sys?.list.find(x => !x.done && x.kind === 'sky' && x.size >= 4);
        const land = m?.land ?? this.floor;
        this.add(land, 3.6, .70, true);
        this.tmp.copy(m?.pos ?? land);
        this.tmp.y = m ? Math.min(m.pos.y + 1.5, land.y + 25) : land.y + 8 + 16 * smooth(ramp(t, 7.66, 8));
        if (m || t < 8.65) this.add(this.tmp, 1.05, 1.58, true, m ? 1 : 0);
        break;
      }
      case 'lane': this.add(this.tmp.set(this.fw.z, 0, -this.fw.x).multiplyScalar(8).add(this.floor), 1.3, .75, true);
        this.add(this.tmp.multiplyScalar(-1).addScaledVector(this.floor, 2), 1.3, .75, true); break;
      case 'reins': {
        const h = (a as Lubao).horse;
        if (h?.m.group.visible) this.mark(h.m.head, .52, .48, 0, .85);
        this.mark(ja.handL, .28);
        break;
      }
      case 'horse': {
        const lb = a as Lubao;
        if (lb.horse?.m.group.visible) this.mark(lb.horse.m.group, 1.38, .68, .75);
        this.mark(a.m?.swords[0]?.tip, .52);
        break;
      }
      case 'crest': {
        const blade = (a as Lubao).ultimateCrest;
        if (blade) this.mark(blade, 2.2, .8, da * 1.23, .8);
        this.mark(a.m?.swords[0]?.tip, .45, .45, da);
        this.add(this.floor, .89, .52, true);
        break;
      }
      case 'statue': if (b) this.add(this.floor, .64, .40, true); break;
      case 'heart': this.mark((a as Hancock).ultimateHeart, .82, .77); this.mark(ja.footR, .42); break;
      case 'gungnir': this.mark((a as Odin).ultimateLance, 1.25, .84, 0, .8); break;
      case 'tandava': {
        this.mark(a.m?.swords[0]?.tip, .26, .36);
        a.rig.j.chest.getWorldPosition(this.tmp);
        this.add(this.tmp, 3.65, 3.25);
        break;
      }
      case 'thirdEye': {
        this.mark((a as Shiva).ultimateBrow ?? ja.head, .62, .62, .15, .75);
        this.add(this.floor, 1.9, .53, true);
        break;
      }
      case 'relics': {
        // Fit the space around the four instruments, not their rapid paths.
        a.rig.j.chest.getWorldPosition(this.tmp);
        this.add(this.tmp, 3.2, 2.0);
        this.add(this.floor, 1.7, .5, true);
        break;
      }
      case 'wheelCourt': this.add(this.tmp.copy(this.floor).setY(this.floor.y + 2.8), 3.2, 1.65, true); break;
      case 'egg': {
        this.mark((a as Brahma).ultimateSeed, 1.34, 1.50, 0, .8);
        if (t >= 1.9) this.add(this.tmp.copy(this.floor).setY(this.floor.y + 2.7), 2.9, 1.7, true);
        break;
      }
      case 'ground': this.add(this.floor, 1.45, .49, true); break;
    }
    if (this.nAccents) this.aim.lerp(this.accents.multiplyScalar(1 / this.nAccents), stage.attention);
  }
}
