import { GARB_GALAXY } from './garbGalaxy';
import { DRIVE_ARTS } from './driveArts';
import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { cover, hand } from './blocking';
import { HL_CHARGE, HL_SLIDE_POSE, HLST } from '../hoalucMoves';
import type { HoaLucModel, Weapon } from '../hoalucModel';
import type { Pose } from '../rig';
import { V, ease, easeIn } from './kit';
import { joint } from './blocking';
import { audio } from '../audio';

import { circuit, fade, practical, stageWeather, stroke } from './sceneDetails';
import { TQ_CHARGE, TQ_ST } from '../thietquyenMoves';

/* GARB — Thiết Quyền. POWER. A thirty-six fist barrage, a cannonball the size of a house,
 * then haki-blackened knuckles send a black-lightning ring across the entire arena. */
const thietquyen: ArtDef = {
  id: 'thietquyen', name: 'THIẾT QUYỀN BÁ KHÍ', vi: 'Thiên thạch liên hoàn — nắm đấm của huyền thoại', style: 'power',
  authoredResolution: true,
  trigger: { kind: 'rush', range: 20, speed: 38 }, dmg: 108, dur: 6.0, col: [0x6fb8ff, 0xff2a2a, 0x080810],
  motif: { notes: [0, 0, 7, 5, 0], base: 165, type: 'square' },
  script(s) {
    const { c, v, col } = s;
    const knuckle = () => hand(c), FIST = 4.25;
    const UNCURL: Pose = { ...TQ_ST[1], armR: [-.24, .25, -.49], elbowR: [-.63, 0, 0], head: [-.07, .21, -.15] };
    s.at(0, () => s.over(() => c.pos.clone().setY(1.5), () => v.pos.clone().setY(1.2), 2.4, 1.2, 0.6, 46, 0));
    s.every(0, 1.8, 0.05, i => { s.pose(c, i % 2 ? P.punchR : P.punchL); const at = s.vpos(1.1).add(V((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0)); if (i % 3 === 0) { s.vfx.shock(at, .68, i % 6 === 0 ? 0xe1f4ff : col[0], .12); s.g.fx.pressureLines(at, s.fwd, 4, 0xffffff, 1); audio.hit('light'); s.hit(0.012, { sfx: 'light', power: 0.2 }); } });
    s.span(0, 1.8, u => { s.place(v, s.origin.clone().addScaledVector(s.fwd, u * 5)); s.place(c, v.pos.clone().addScaledVector(s.fwd, -1.3)); });
    s.at(1.0, () => s.wide(() => v.pos.clone().setY(1), 7, 1.4, Math.PI / 2, 50, 0.3));
    s.at(1.9, () => { s.place(c, v.pos.clone().addScaledVector(s.fwd, -9), v.pos); s.pose(c, P.cast); s.vars.ball = s.vfx.solid((m, gl) => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 2), m)); const band = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.12, 4, 24), gl); g.add(band); return g; }, 0x2a2a30, col[0], 1.6, (o, a) => { const t = a * 1.6; if (t < 0.7) o.position.copy(c.pos).setY(5.2); else o.position.lerpVectors(c.pos.clone().setY(5.2), s.vpos(1.5), easeIn(THREE.MathUtils.clamp((t - 0.7) / 0.45, 0, 1))); o.rotation.x += 0.2; o.visible = t < 1.15; }, 0.15); s.sfx.stone(); s.over(() => c.pos.clone().setY(2), () => v.pos.clone().setY(1.5), 4, 2, 2, 52, 0.4); });
    s.at(2.6, () => s.pose(c, P.throwFwd));
    s.at(3.05, () => { s.flash(.082); s.sfx.boom(1.2); s.vfx.crescent(s.vpos(1.2), c.yaw, .23, 2.9, 0xd1a78e, col[0], .37, { pitch: -.42, width: .119 }); s.vfx.shards(s.vpos(1), 20, 0x2a2a30, 10, 1.6, { kind: 'box' }); s.hit(0.2, { sfx: 'huge', power: 1.2 }); });
    s.at(3.3, () => {
      s.place(c, v.pos.clone().addScaledVector(s.fwd, -2.2), v.pos); s.pose(c, TQ_CHARGE);
      stageWeather(s, 2.34, a => .68 * fade(a, .04, .63) * (1 - fade(a, 1.64, 2.34)));
      s.sfx.riser(.67, 59, 292, 'triangle', .15);
      cover(s, () => [joint(c, 'head'), joint(c, 'elbowR'), knuckle(), v.center()],
        { yaw: .82, radius: 4.6, rise: .27, fov: 43, blend: .23, focus: () => s.cpos(1.2).lerp(v.center(), .24) });
      circuit(s, 'knuckles', 1.16, 0x9c172a, 0xf78370, (b, age) => {
        const from = knuckle(), amp = fade(age, .1, .81) * (1 - fade(age, 1.04, 1.16));
        for (let i = 0; i < (s.full ? 4 : 2); i++) {
          const q = i * 2.1 + age * 4.8;
          const p = from.clone().addScaledVector(s.right, Math.cos(q) * (.67 + i * .14)).add(V(0, Math.sin(q) * .65, 0));
          b.channel(from, p, { seed: 521 + i * 59, rough: .31, width: .052 + i * .017, heat: .59,
            branches: 1, amp: amp * (.37 + .59 * Math.sin(age * 18 - i * 2.2) ** 4) });
        }
      });
      practical(s, 0xff4020, 1.31, 6, (a, l) => {
        l.position.copy(knuckle()).addScaledVector(s.fwd, -.36).y += .25;
        l.intensity = (8 + 4 * Math.sin(a * 26) ** 2) * fade(a, 0, .6) * (1 - fade(a, 1.03, 1.31));
      });
    });
    s.span(3.92, FIST, u => s.animate(c, [[0, TQ_CHARGE], [.55, TQ_CHARGE], [1, P.punchR]], u, true));
    s.at(3.95, () => cover(s, () => [c, v, knuckle()], { yaw: 1.45, radius: 5.76, rise: .86, fov: 47, blend: .15 }));
    s.at(FIST, () => {
      s.pose(c, P.punchR, true); s.pose(v, P.hurt, true); s.stop(.15); s.flash(.082);
      const hit = v.center(), floor = hit.clone().setY(.19);
      s.vfx.crater(s.origin, 6, 0x200008, 0x3e182a); s.sfx.hit(1.36); s.sfx.thunder(.72);
      s.vfx.particles({ at: hit, dir: s.fwd, n: s.full ? 48 : 27, spread: 'cone', cone: .63, life: .61,
        speed: 19, colors: [0xf7be9f, 0x90203b], size: .086, gravity: 6.9, shape: 1 });
      circuit(s, 'rupture-fan', .99, 0xb61326, 0xffb888, (b, a) => {
        b.channel(knuckle(), hit, { seed: 997, width: .15, amp: 1 - fade(a,.09,.26), branches: 2 });
        for (let i = 0; i < (s.full ? 6 : 4); i++) {
          const t = a - .027 * i, angle = (i % 2 ? -1 : 1) * (.22 + .27 * i);
          if (t < 0) continue;
          const reach = 13.2 - i * .87, to = floor.clone().addScaledVector(s.fwd, Math.cos(angle) * reach)
            .addScaledVector(s.right, Math.sin(angle) * reach).setY(.24 + .48 * (i % 3));
          b.channel(floor, to, { seed: 1207 + i * 35, depth: 4, rough: .13, width: .18 - i * .015,
            heat: .56, amp: (1 - fade(a,.57,.99)) * (t < .39 ? 1.28 : .48), branches: s.full ? 3 : 2, light: stroke(t % .39, .11) });
        }
      }, .09);
      s.finish({ kb: 16, up: 5, koEchoUntil: FIST + .41 });
    });
    s.span(4.31, 4.91, u => s.animate(c, [[0, P.punchR], [.55, UNCURL], [1, TQ_ST[0]]], ease(u), true));
    s.at(4.47, () => {
      cover(s, () => [joint(c, 'head'), knuckle(), s.cpos(.53), ...(c.distTo(v) < 5 ? [v.center()] : [])],
        { yaw: .78, radius: 3.96, rise: .19, fov: 44, blend: .18, focus: () => s.cpos(1.13) });
      s.sfx.step(.94);
    });
  },
};

/* CASTEL — Tận Diệt. The report, recoil and tracer share one muzzle.
 * Existing hit ticks: rifle → shotgun → frag → rolling airstrike. */
const CASTEL_BRACE: Pose = { ...HL_CHARGE, P: [0, -.18, .04], spine: [.085, .04, 0], chest: [.10, -.08, 0] };
const CASTEL_KICK: Pose = { ...CASTEL_BRACE, P: [0, -.19, -.08], spine: [-.08, -.12, 0], chest: [-.18, -.2, -.065] };
const CASTEL_RADIO: Pose = { ...HLST[2], armL: [-1.84, -.35, .37], elbowL: [-1.66, 0, 0], head: [.11, .17, 0] };
const CASTEL_STOW: Pose = { ...HLST[2], armR: [.10, .55, -.50], elbowR: [-1.15, 0, 0] };
const CASTEL_MOVE: [number, Pose][] = [[0, CASTEL_STOW], [.16, HL_SLIDE_POSE], [.4, CASTEL_BRACE]];
function stageCastel(s: ArtScene) {
  const hm = s.c.m as HoaLucModel, pivot = hm.aimR;
  const nodes = [...Object.values(hm.hand).map(gun => gun.group), ...Object.values(hm.stow), hm.offPistol.group];
  const visibility = nodes.map(node => node.visible), pos = pivot.position.clone(), q = pivot.quaternion.clone();
  const pump = hm.hand.shotgun.pump!, pumpZ = pump.position.z;
  s.onExit(() => { nodes.forEach((node, i) => { node.visible = visibility[i]; }); pivot.position.copy(pos); pivot.quaternion.copy(q); pump.position.z = pumpZ; });
  return {
    select(w?: Weapon) {
      for (const id of Object.keys(hm.hand) as Weapon[]) { hm.hand[id].group.visible = id === w; hm.stow[id].visible = id !== w; }
      hm.offPistol.group.visible = false;
    },
    aim(at: THREE.Vector3, recoil: number) {
      pivot.position.copy(pos);
      pivot.lookAt(at);
      pivot.translateZ(-.12 * recoil);
      pivot.rotateX(-.22 * recoil);
      pump.position.z = pumpZ - .2 * Math.sin(Math.PI * recoil);
    },
    muzzle(w: Weapon) { return hm.hand[w].muzzle.getWorldPosition(V()); },
    brass(w: Weapon) { return hm.hand[w].eject.getWorldPosition(V()); },
    radio() { return hm.radio.getWorldPosition(V()); },
  };
}

export const ARTS_2: ArtDef[] = [DRIVE_ARTS.quangtoc, DRIVE_ARTS.kagetsu, DRIVE_ARTS.bathien, GARB_GALAXY, DRIVE_ARTS.kimquang, DRIVE_ARTS.vocuc, DRIVE_ARTS.tramvuong, DRIVE_ARTS.linhhau, DRIVE_ARTS.hoaluc, DRIVE_ARTS.thachhoc, DRIVE_ARTS.quanvu];
