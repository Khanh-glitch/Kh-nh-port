import * as THREE from 'three';
import { P, type ArtDef } from './director';
import { V, lerp, easeOut, hush } from './kit';
import { KuzinIce, KT } from './kuzinIce';
import { audio } from '../audio';

export const bangvuc: ArtDef = {
  id: 'bangvuc', name: 'VĨNH ĐÔNG · BĂNG LĂNG MỘ', vi: 'Lăng mộ băng tinh vĩnh cửu', style: 'magic',
  trigger: { kind: 'shot', range: 26, speed: 28 }, dmg: 100, dur: 6.4, col: [0x8fe3ff, 0xffffff, 0x0a1a2a],
  motif: { notes: [0, 7, 14, 19, 26], base: 659, type: 'sine' },
  script(s) {
    const { c } = s;
    const ice = (s.vars.ice ??= new KuzinIce(s)) as KuzinIce;
    ice.tick();
    const O = ice.O, up = (y: number) => O.clone().setY(y);
    // 0 — Kuzin gathers absolute zero; frost crystallises up both arms (three-quarter front, slow push-in)
    s.at(0, () => {
      s.pose(c, P.charge); s.sfx.ice(); s.g.world.tint(s.origin.x, s.origin.z, 7, 0xdff6ff, 1, 0.02);
      ice.arms();
      s.vfx.particles({ at: s.cpos(1.2), n: 160, spread: 'implode', radius: 2.6, life: 0.6, colors: [0xffffff, 0x9eeaff], size: 0.09, shape: 1 });
      s.cam({ pos: () => c.pos.clone().addScaledVector(ice.dir, 2.5 - s.t * 0.7).addScaledVector(ice.right, 2.3 - s.t * 0.5).setY(1.45 + s.t * 0.15), look: () => c.pos.clone().setY(1.25), fov: 40, blend: 0.18 });
    });
    s.at(0.32, () => { s.sfx.shimmer(1.1, 2600); s.vfx.particles({ at: s.cpos(1.0), n: 120, spread: 'implode', radius: 2.0, life: 0.4, colors: [0xffffff, 0xbfefff], size: 0.08, shape: 1 }); });
    // slam — palm presses the ground; the freeze runs along the floor toward the foe
    s.at(KT.slam, () => {
      s.pose(c, P.slam); s.sfx.crack(); s.shake(0.35); ice.frostPuff(c.pos.clone()); ice.pathWave();
      s.g.fx.light(c.pos.clone().setY(0.6), 0x9eeaff, 14, 0.4, 10);
    });
    s.at(KT.wave, () => {
      s.cam({ pos: () => { const k = Math.min(1, Math.max(0, (s.t - KT.wave) / KT.waveDur)); return ice.A.clone().addScaledVector(ice.dir, ice.L * k - 7.5).addScaledVector(ice.right, 3.4).setY(1.5 + k * 1.1); },
        look: () => { const k = Math.min(1, Math.max(0, (s.t - KT.wave) / KT.waveDur)); return ice.A.clone().addScaledVector(ice.dir, ice.L * k + 5).setY(1.3); }, fov: 54, blend: 0.12 });
      s.sfx.riser(0.9, 300, 3200, 'sawtooth', 0.05);
    });
    // eruption — the glacier tomb bursts upward in rolling rings; camera drops low, then cranes to reveal the scale
    s.at(KT.erupt, () => {
      s.pose(c, P.castOne); ice.tomb(); s.stop(0.09); s.flash(0.7); s.shake(0.95);
      s.sfx.crack(); s.sfx.ice(); s.sfx.shimmer(1.4, 2400); s.grade(0xaee8ff, 0.3);
      s.g.world.tint(s.origin.x, s.origin.z, 14, 0xdff6ff, 1, 0.02);
      const cd = ice.dir.clone().negate(), base = Math.atan2(cd.x, cd.z) + 0.2, t0 = s.t;
      s.cam({ pos: () => { const u = Math.min(1, Math.max(0, (s.t - t0) / 2.1)), e = u * u * (3 - 2 * u), a = base + e * 0.3, r = 13.5 + 6 * e; return new THREE.Vector3(O.x + Math.sin(a) * r, 1.0 + 7.5 * e, O.z + Math.cos(a) * r); },
        look: () => { const u = Math.min(1, Math.max(0, (s.t - t0) / 2.1)); return up(3.8 + 2.4 * u); }, fov: 62, blend: 0.16 });
    });
    // lance crown forms in the sky
    s.at(KT.form, () => { s.pose(c, P.cast); ice.lances(); s.sfx.shimmer(1.4, 2400); });
    s.at(KT.rain - 0.35, () => { s.sfx.riser(0.5, 1200, 4000, 'sine', 0.06); const cd = ice.dir.clone().negate(), a0 = Math.atan2(cd.x, cd.z) + 0.22, t0 = s.t;
      s.cam({ pos: () => { const a = a0 + (s.t - t0) * 0.1; return new THREE.Vector3(O.x + Math.sin(a) * 16, 5.2 + (s.t - t0) * 0.6, O.z + Math.cos(a) * 16); }, look: () => up(5.2), fov: 58, blend: 0.3 }); });
    // Kuzin glides to the tomb on a skid of frost, crossing his arms
    s.at(KT.step, () => {
      ice.frostPuff(c.pos.clone()); s.place(c, s.rel(-7.2, 0, 0), s.origin); ice.frostPuff(c.pos.clone()); s.pose(c, P.cross);
      s.over(() => c.pos.clone().setY(1.5), () => up(2.5), 3, 1.3, 0.5, 46, 0.25);
      s.sfx.riser(0.7, 1200, 4000, 'sine', 0.06);
    });
    // the clap — absolute-zero fracture
    s.at(KT.shatter, () => {
      s.pose(c, P.armsWide); s.stop(0.12); s.flash(1); audio.shatter(2); s.sfx.crack(); s.sfx.ice(); s.slow(0.45, 0.4); s.grade(0xaee8ff, 0.12);
      ice.shatterTomb(); s.g.world.tint(s.origin.x, s.origin.z, 14, 0xdff6ff, 1, 0.01);
      s.finish({ kb: 9, up: 9 });
      s.low(() => up(1.6), 9, 2.4, 54, 0.08);
    });
    s.at(KT.shatter + 0.4, () => s.wide(() => up(2), 16, 5, 2.0, 56, 0.45));
  },
};
