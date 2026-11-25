import { zoruAsura } from './zoru/asuraArt';
import { DRIVE_ARTS } from './driveArts';
import * as THREE from 'three';
import { P, type ArtDef, type ArtScene } from './director';
import { V, ease, hush, lift } from './kit';
import { cover, hand, joint } from './blocking';

import { sasuke } from './kirin';
import { circuit, fade, practical, stageWeather, stroke } from './sceneDetails';
import type { Pose } from '../rig';

import { garouArt } from './garouArt';

/* =====================================================================================
 * ZORU — Tam Kiếm Lưu. SPEED / WEAPON. Nine flash-steps carve a nine-pointed star around the
 * airborne foe; nothing seems to happen until the third blade clicks home in its sheath.
 * ===================================================================================== */
const kaito: ArtDef = {
  id: 'kaito', name: 'CỬU LONG TAM KIẾM', vi: 'Thiên Lôi Bát Hoang — chín nhát, một tiếng tra kiếm', style: 'speed',
  authoredResolution: true,
  trigger: { kind: 'rush', range: 22, speed: 44 }, dmg: 100, dur: 6.2, col: [0x58d8ff, 0xffe066, 0x0a1838],
  motif: { notes: [0, 7, 12, 14, 19], base: 330, type: 'triangle' },
  script(s) {
    const { c, v, col } = s;
    const CLICK = 3.8;
    const sheath = () => c.m.sheathAnchors[0].localToWorld(V(0, 0, .15));
    const END: Pose = { ...P.sheathe, head: [-.14, -.42, .05], chest: [.06, -.19, -.12] };
    const blade = (i: number, parent: THREE.Object3D) => {
      const o = c.m.swords[i].group;
      parent.add(o); o.position.set(0, 0, 0); o.quaternion.identity();
    };
    s.at(0, () => {
      if (!s.g.headless) for (let i = 0; i < 2; i++) {
        const o = c.m.swords[i].group, parent = o.parent!, pos = o.position.clone(), q = o.quaternion.clone();
        s.onExit(() => { parent.add(o); o.position.copy(pos); o.quaternion.copy(q); });
        blade(i, i ? c.rig.gripL : c.rig.gripR);
      }
      s.pose(c, P.slashSide); s.vfx.crescent(s.vpos(1.2), Math.atan2(s.fwd.x, s.fwd.z), 0.3, 2.6, col[0], col[2], 0.3, { pitch: 0 }); s.sfx.slash(1.2); s.hit(0.05); });
    s.span(0, 0.6, u => lift(s, 2.4, u * 0.3));
    s.at(0.3, () => s.orbit(() => s.origin.clone().setY(2.2), 13, 3.5, 0.6, 0.9, 54, 0.35));
    const pts = s.vars.pts as THREE.Vector3[] | undefined ?? (s.vars.pts = Array.from({ length: 9 }, (_, i) => { const a = i * 2.79 + 0.3; return s.origin.clone().add(V(Math.cos(a) * 9, 1.2 + (i % 3) * 1.3, Math.sin(a) * 9)); })) as THREE.Vector3[];
    s.every(0.3, 2.98, 0.3, i => {
      const from = c.pos.clone().setY(c.pos.y + 1), to = pts[i];
      s.afterimage(c, i % 2 ? col[1] : col[0]);
      s.place(c, to.clone().setY(Math.max(0, to.y - 1)), s.v.pos);
      c.pos.y = Math.max(0, to.y - 1);
      s.pose(c, [P.slashSide, P.slashBack, P.slashHigh][i % 3]);
      s.vfx.beam(from, to, 0.055, col[i % 2], col[2], 2.9 - i * 0.3 + .68, { style: 'light', grow: 0.04 });
      const toChest = s.vpos(1), apex = from.clone().lerp(to, .52);
      circuit(s, 'cut-leader', .28, i % 3 === 1 ? 0xbd7c3b : 0x497ac4, 0xe8ffff, (b, a) => {
        b.channel(apex, toChest, { depth: 3, width: .064, branches: 1, amp: .69, seed: 763 + i * 19,
          light: stroke(a, .057, .054) });
      });
      s.vfx.crescent(s.vpos(1), Math.random() * 6, Math.random() * 6, 2.2, col[i % 2], col[2], 0.25, { pitch: Math.random() * 2 - 1 });
      s.sfx.slash(1 + i * 0.05); s.hit(0.05, { sfx: 'light', power: 0.6 });
      v.root.rotation.y += 1.3;
    });
    s.span(0.3, 3.0, u => { v.pos.y = 2.4 + Math.sin(u * 20) * 0.25; });
    s.at(3.1, () => {
      s.place(c, s.rel(7, 0, 0), s.origin.clone().add(s.fwd.clone().multiplyScalar(20)));
      s.pose(c, P.sheathe); s.slow(.3, .9); hush(s, 0xb4ccdf, .42);
      stageWeather(s, 2.97, a => .61 * fade(a, 0, .51) * (1 - fade(a, 1.85, 2.91)));
      cover(s, () => [joint(c, 'head'), sheath(), hand(c), s.cpos(.48)],
        { yaw: 1.0, radius: 3.90, rise: .12, fov: 44, blend: .23 });
    });
    s.at(3.57, () => cover(s, () => [c, v, sheath()], { yaw: .68, radius: 7.2, rise: 1.08, fov: 47, blend: .15 }));
    s.at(CLICK, () => {
      if (!s.g.headless) for (let i = 0; i < 2; i++) blade(i, c.m.sheathAnchors[i]);
      s.sfx.click(); s.stop(.12); s.flash(.080);
      const heart = s.vpos(.77), axis = Math.atan2(s.fwd.x, s.fwd.z);
      for (let i = 0; i < 3; i++) {
        const yaw = axis + i * 2.094;
        s.vfx.crescent(heart, yaw, .65 * i, 3.7 + i * .4, i % 2 ? col[1] : col[0], col[2],
          .48 + .09 * i, { pitch: (i - 1) * .56, width: .085, delay: .048 * i });
      }
      circuit(s, 'three-wakes', 1.52, 0x5394d7, 0xe5fbff, (b, a) => {
        for (let i = 0; i < 3; i++) {
          const age = a - i * .093;
          if (age < 0) continue;
          // Each wake retraces its own three crossings; the last leg rolls up and dissolves.
          const points = [pts[i * 3].clone(), pts[i * 3 + 1].clone(), heart,
            pts[i * 3 + 2].clone().lerp(heart, .3).add(V(0, 1.65 + age * 3.2, 0))];
          for (let j = 0; j < 3; j++) {
            const pulse = a - i * .093 - j * .046;
            if (pulse < 0) continue;
            b.channel(points[j], points[j + 1], { depth: 4, seed: 1513 + i * 321 + j * 39,
              width: .135 - .023 * j, rough: .09, branches: s.full ? 2 : 1, heat: .7 + .08 * j,
              amp: 1.04 * (1 - fade(a, .62, 1.47)), light: stroke(pulse % .57, .101 + .025 * j, .085) });
          }
        }
      });
      practical(s, 0x95c8ff, .85, 14, (a, l) => {
        l.position.copy(heart); l.intensity = (29 + 10 * Math.sin(25 * a) ** 4) * (1 - fade(a, .03, .61));
      });
      s.vfx.crater(s.origin, 4.5, 0x314f71, 0x35495a);
      s.sfx.slash(.88); s.sfx.thunder(.69);
      s.finish({ kb: 10, up: 11, koEchoUntil: CLICK + .43 });
    });
    s.span(3.88, 4.41, u => s.animate(c, [[0, P.sheathe], [.58, END], [1, END]], u, true));
    s.at(4.04, () => {
      cover(s, () => [joint(c, 'head'), joint(c, 'chest'), sheath(), heartMark()],
        { yaw: .69, radius: 4.74, rise: .21, fov: 44, blend: .16, focus: () => s.cpos(1.08).lerp(s.origin, .26) });
      practical(s, 0xadbcff, .88, 6.4, (a,l) => { l.position.copy(sheath()).addScaledVector(s.fwd,-.8).y += .9; l.intensity = 11 * (1 - fade(a,.2,.88)); });
      s.sfx.bell(408, .71);
    });
    function heartMark() { return s.origin.clone().setY(2.3); }
  },
};
function merge2(p: typeof P.stand) { return { ...p, thighL: [-0.4, 0, 0.06] as [number, number, number], kneeL: [0.5, 0, 0] as [number, number, number] }; }

/* =====================================================================================
 * IRONOTIC — Mk.Ø. TECH. Uppercut into the sky, HUD lock-ons, a 24-missile swarm on bezier
 * paths, a sustained chest beam, then an orbital lance. Pure firepower choreography.
 * ===================================================================================== */
const PACKETS = 18, FIRST_PASS = .90, INTERVAL = .04;

export const ARTS_1: ArtDef[] = [zoruAsura, DRIVE_ARTS.mihawk, DRIVE_ARTS.transon, DRIVE_ARTS.thienco, sasuke, garouArt, DRIVE_ARTS.huyenvan, DRIVE_ARTS.cuongnham, DRIVE_ARTS.imu, DRIVE_ARTS.naruto, DRIVE_ARTS.bangvuc];
export type { ArtScene };
