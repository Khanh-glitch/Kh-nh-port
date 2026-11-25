import * as THREE from 'three';
import { AzureDragon } from '../vfx/azureDragon';
import { P, type ArtScene } from './director';
import { lerp, ease, easeIn, easeOut } from './kit';

/**
 * THANH LONG YỂN NGUYỆT — directed R for Quan Vũ (3v3).
 *
 * Gameplay clock is unchanged from the original art: first cut 0.08 · launch hits every 0.3 s from 0.9 · crescent
 * 2.8 · down-slash hit 3.6 · landing + finish 3.95 · total 6.6 s. Only presentation was rebuilt:
 *   0.00  the blade's own cut gives birth to the dragon at the glaive tip (long ảnh forms out of the đao khí)
 *   0.60  it uncoils into a rising helix around the lifted foe, head leading, body trailing on inertia
 *   2.60  Quan Vũ leaps; the dragon coils above and rears under the crescent moon
 *   3.55  head dives first, blade and rider fall on the same line
 *   3.95  impact: the dragon crashes in, shatters to scale-shards and its body sweeps the ground outward
 */
const TAU = Math.PI * 2, T0 = 0.05, JADE = 0x2dffb0, CYAN = 0x16c8f0, MIST = 0xd8fff0, DEEP = 0x02180e;

/** angular speed (rad/s) of the coil — fast coiling, settling as the dragon rears */
const omega = (T: number) => T < 0.9 ? 6.4 : T < 2.6 ? lerp(6.4, 4.0, (T - 0.9) / 1.7) : lerp(4.0, 2.0, Math.min(1, (T - 2.6) / 0.9));
const phi = (T: number) => { let a = 0; for (let t = T0; t < T; t += 0.04) a += omega(t) * Math.min(0.04, T - t); return a; };

export function quanvuScript(s: ArtScene) {
  const { c, v, col } = s, O = s.origin, st = s.vars as { dragon?: AzureDragon; tip?: () => THREE.Vector3; head?: THREE.Vector3 };
  const yawF = Math.atan2(s.fwd.x, s.fwd.z);
  const tip = () => {
    const out = new THREE.Vector3(), sw = (c as unknown as { m?: { swords?: { tip?: THREE.Object3D }[] } }).m?.swords?.[0];
    if (sw?.tip) { c.root.updateMatrixWorld(true); sw.tip.getWorldPosition(out); } else out.copy(c.pos).setY(c.pos.y + 1.6);
    return out;
  };
  const headAt = () => st.dragon?.alive ? st.dragon.head : O.clone().setY(9);
  const polar = (T: number, out: THREE.Vector3) => {
    const k0 = easeOut(THREE.MathUtils.clamp((T - T0) / 0.55, 0, 1)), a = phi(T);
    const rho = T < 0.6 ? lerp(1.7, 3.1, k0) : T < 2.6 ? lerp(3.1, 2.5, (T - 0.6) / 2) + Math.sin(T * 3.1) * 0.18 : lerp(2.5, 3.3, ease(Math.min(1, (T - 2.6) / 0.9)));
    const rise = easeOut(THREE.MathUtils.clamp((T - 0.8) / 1.8, 0, 1)), top = ease(THREE.MathUtils.clamp((T - 2.6) / 0.85, 0, 1));
    const h = 1.4 + (T - T0) * 0.8 * Math.min(1, (0.8 - T0) / Math.max(0.01, T - T0)) + 6.0 * rise + 5.3 * top + Math.sin(T * 5) * 0.22;
    return out.set(O.x - s.fwd.x * Math.cos(a) * rho + s.right.x * Math.sin(a) * rho, O.y + h, O.z - s.fwd.z * Math.cos(a) * rho + s.right.z * Math.sin(a) * rho);
  };
  const headPath = (age: number, out: THREE.Vector3) => {
    const T = T0 + age;
    if (T < 3.95) {
      polar(Math.min(T, 4.4), out);
      if (T > 3.5) {
        const u = THREE.MathUtils.clamp((T - 3.55) / 0.4, 0, 1), target = s.vpos(1.1), e = Math.pow(u, 1.9);
        out.lerp(target, e);
      }
      return out;
    }
    // after the crash the head tears forward along the floor and the body follows it through the contact point
    const u = T - 3.95, run = 17 * (1 - Math.exp(-u * 2.6));
    return out.copy(O).addScaledVector(s.fwd, run).setY(0.5 + 1.1 * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - Math.min(1, u * 0.7)));
  };
  const victimMid = () => s.vpos(1.2);

  // ------------------------------------------------------------ 0.00 — the cut that births the dragon
  s.at(0, () => {
    s.pose(c, P.slashSide);
    s.vfx.crescent(s.vpos(1.2), yawF, 0, 3.4, col[0], col[2], 0.35, { pitch: -Math.PI / 2 });
    s.vfx.crescent(s.vpos(1.35), yawF, 0.12, 3.9, MIST, CYAN, 0.3, { pitch: -Math.PI / 2, width: 0.08, delay: 0.03 });
    s.sfx.slash(0.8); s.hit(0.08);
    s.vfx.ribbon(tip, MIST, 1.1, 0.8, { len: 22 });
    s.cam({ pos: () => O.clone().addScaledVector(s.right, 9).setY(1.6), look: () => O.clone().setY(1.5), fov: 50, blend: 0 });
  });
  s.span(0, 0.5, u => s.glide(c, s.rel(4, 0, 0), 10 + u * 20));
  s.at(T0, () => {
    const d = new AzureDragon(s.g, { life: 5.3, head: headPath, scale: 1.25, length: 22, form: 0.75, undulate: 1.0 });
    s.onExit(() => s.g.fx.expireTimed(d.group));
    st.dragon = d; d.roar(0.5);
    s.vfx.particles({ at: tip(), n: 46, spread: 'sphere', speed: 7, life: 0.5, colors: [MIST, JADE], size: 0.12, drag: 3 });
  });

  s.at(0.5, () => {
    const t0 = s.t;
    s.cam({
      pos: () => { const a = yawF + Math.PI / 2 + (s.t - t0) * 0.3, cy = v.pos.y * 0.55; return new THREE.Vector3(O.x + Math.sin(a) * 10.5, 3.0 + cy, O.z + Math.cos(a) * 10.5); },
      look: () => O.clone().setY(1.5 + v.pos.y * 0.6).lerp(headAt(), 0.28), fov: 55, blend: 0.45,
    });
  });
  // ------------------------------------------------------------ 0.60 — uncoil, lift, strike
  s.at(0.6, () => {
    s.face(c, O); s.pose(c, P.castOne); s.sfx.roar(1.6); st.dragon?.roar(0.8); st.dragon?.surge(0.5);
    s.vfx.glyph(O.clone().setY(0.08), 4.8, col[0], 'wave', 2.4, { spin: 1.2 });
    s.vfx.shock(O.clone().setY(0.1), 7, MIST, 0.55, { ground: true });
    s.orbit(() => O.clone().setY(3), 12, 2, 0, 0.6, 56, 0.4);
    s.cam({ pos: () => { const a = yawF + Math.PI / 2 + (s.t - 0.5) * 0.3, cy = v.pos.y * 0.55; return new THREE.Vector3(O.x + Math.sin(a) * 10.5, 3.0 + cy, O.z + Math.cos(a) * 10.5); }, look: () => O.clone().setY(1.5 + v.pos.y * 0.6).lerp(headAt(), 0.28), fov: 55, blend: 0.6 });
  });
  s.at(1.5, () => s.pose(c, P.cast));
  s.span(0.8, 2.6, u => { v.pos.y = easeOut(u) * 5.5; v.root.rotation.y += 0.15; });
  s.every(0.9, 2.6, 0.3, i => {
    s.hit(0.05, { sfx: 'light', power: 0.4 });
    const m = victimMid(), h = headAt();
    s.g.fx.sparks(m, 8, col[0], 8);
    // each pass of the head leaves a đao khí crescent across the foe, tilted to the line the dragon came on
    s.vfx.crescent(m, yawF + i * 1.3, (i % 3 - 1) * 0.8, 2.3 + (i % 2) * 0.6, i % 2 ? MIST : col[0], col[2], 0.3, { pitch: i % 2 ? -0.6 : 0.4, width: 0.12, arc: Math.PI * 0.9 });
    s.vfx.particles({ at: m, n: 18, spread: 'cone', dir: m.clone().sub(h).normalize(), cone: 0.9, speed: 9, life: 0.4, colors: [MIST, JADE], size: 0.1, drag: 3 });
  });

  // ------------------------------------------------------------ 2.60 — leap, coil, rear under the crescent moon
  s.span(2.6, 3.4, u => { s.place(c, s.origin.clone().addScaledVector(s.fwd, 3)); c.pos.y = easeOut(u) * 6.5; s.face(c, s.v.pos); s.pose(c, P.slashHigh); });
  s.at(2.62, () => {
    s.afterimage(c, col[0], 0.5);
    s.vfx.glyph(c.pos.clone().setY(c.pos.y + 1.6), 2.6, MIST, 'moon', 1.4, { vertical: true, face: s.right, follow: () => c.pos.clone().setY(c.pos.y + 1.7).addScaledVector(s.fwd, -0.7), spin: 0.3 });
    // Match the crest of the dragon to the raised blade against the crescent.
    s.cam({
      pos: () => new THREE.Vector3(O.x + s.right.x * 12 - s.fwd.x * 4, O.y + 6.2, O.z + s.right.z * 12 - s.fwd.z * 4),
      look: () => headAt().clone().multiplyScalar(0.45).add(O.clone().setY(7.2).multiplyScalar(0.35)).add(c.pos.clone().multiplyScalar(0.2)), fov: 57, blend: 0.5,
    });
  });
  s.at(2.8, () => {
    s.vfx.crescent(O.clone().addScaledVector(s.fwd, 3).setY(11), yawF + Math.PI / 2, -Math.PI / 2, 4, MIST, col[0], 1.0, { pitch: 0, width: 0.3, arc: Math.PI * 1.2 });
    s.sfx.riser(0.8, 200, 1200, 'sawtooth', 0.1);
  });
  s.at(3.3, () => {
    st.dragon?.roar(0.55); st.dragon?.surge(1);
    s.vfx.particles({ at: headAt(), n: 70, spread: 'implode', radius: 3.4, life: 0.5, colors: [MIST, JADE], size: 0.12 });
    s.vfx.shock(headAt(), 3.2, CYAN, 0.5);
    s.sfx.roar(1.1);
    // the camera drops in beside the falling line
    s.cam({
      pos: () => { const k = ease(THREE.MathUtils.clamp((s.t - 3.5) / 0.4, 0, 1)), d = lerp(16, 9.5, k); return new THREE.Vector3(O.x + s.right.x * d - s.fwd.x * 2.5, lerp(5.6, 3.0, k), O.z + s.right.z * d - s.fwd.z * 2.5); },
      look: () => headAt().clone().lerp(victimMid(), s.t > 3.55 ? 0.55 : 0.5), fov: 56, blend: 0.22,
    });
  });

  // ------------------------------------------------------------ 3.60 — the fall
  s.at(3.6, () => {
    s.pose(c, P.slashDown); s.stop(0.1);
    s.vfx.crescent(s.vpos(1), yawF + Math.PI / 2, Math.PI / 2, 8, col[0], col[2], 0.5, { pitch: 0, width: 0.1, arc: Math.PI });
    s.vfx.ribbon(tip, MIST, 1.6, 0.6, { len: 14 });
    s.sfx.slash(0.7); s.hit(0.2, { sfx: 'huge', power: 1.2 });
  });
  s.span(3.6, 3.95, u => { c.pos.y = lerp(6.5, 0, easeIn(u)); v.pos.y = lerp(5.5, 0, easeIn(u)); });
  s.at(3.78, () => {
    // low, close and on the same side: the camera meets the impact point as the head arrives
    s.cam({ pos: () => new THREE.Vector3(O.x + s.right.x * 8.2 - s.fwd.x * 1.2, 1.1, O.z + s.right.z * 8.2 - s.fwd.z * 1.2), look: () => O.clone().setY(2.0).lerp(headAt(), 0.25), fov: 48, blend: 0.1 });
  });

  // ------------------------------------------------------------ 3.95 — impact
  s.at(3.95, () => {
    s.flash(1); s.sfx.boom(1.8); s.sfx.roar(1);
    s.vfx.crater(O, 6, 0x0a4028, 0x1fd6a8);
    const at = O.clone().setY(0.1);
    s.vfx.shock(at, 20, JADE, 0.9, { ground: true });
    s.vfx.shock(at.clone().setY(0.14), 11, MIST, 0.6, { ground: true });
    for (let i = 0; i < 5; i++) s.vfx.shock(O.clone().addScaledVector(s.fwd, 2.5 + i * 3.2).setY(0.1), 3.2 + i * 0.7, i % 2 ? CYAN : JADE, 0.5, { ground: true, delay: i * 0.065 });
    s.vfx.pillar(O.clone(), 0.5, 16, MIST, col[0], 0.55, 'spiral');
    s.vfx.particles({ at: O.clone().setY(0.4), n: 120, spread: 'disc', speed: 14, life: 0.8, colors: [MIST, CYAN], size: 0.14, drag: 2.4, gravity: 6 });
    s.vfx.shards(O.clone().setY(0.8), 22, JADE, 11, 1.4, { kind: 'crystal', emissive: 0.8, size: 0.35, up: 7 });
    st.dragon?.burst(90, 9); st.dragon?.roar(0.5);
    s.finish({ kb: 10, up: 9 });
    s.cam({ pos: () => new THREE.Vector3(O.x + s.right.x * 9.5 + s.fwd.x * 1.5, 1.7, O.z + s.right.z * 9.5 + s.fwd.z * 1.5), look: () => O.clone().addScaledVector(s.fwd, 3).setY(2.0), fov: 50, blend: 0.08 });
  });
  s.at(4.12, () => { st.dragon?.shatter(1.15); st.dragon?.burst(60, 6); });
  s.at(4.5, () => s.wide(() => O.clone().addScaledVector(s.fwd, 3).setY(2), 19, 5.5, 1.8, 56, 0.9));
}
