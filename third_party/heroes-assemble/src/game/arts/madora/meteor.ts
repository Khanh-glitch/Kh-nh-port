import * as THREE from 'three';
import type { ArtVFX } from '../vfx';
import type { Game } from '../../game';
import { lavaMaterial, plumeMaterial, PAL } from './shaders';

/**
 * THIÊN NGẠI CHẤN TINH — a burning star. Layers (inside out):
 *  1 jagged basalt body, flat-shaded, glowing cracks that burn hottest on the leading face
 *  2 satellites: broken pieces orbiting the body (mass + scale)
 *  3 atmosphere shell: fresnel-lit plasma that wraps the front
 *  4 inner plume (white → orange → red bands) and outer chakra plume (lilac): the tail is a *shape*, not haze
 *  5 shed embers / tumbling fiery shards and a travelling point light that lights the arena orange
 */
function jagged(r: number, detail: number, seed: number) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.3) * Math.sin(v.z * 3.4 + seed * 0.7);
    const n2 = Math.sin(v.x * 7.3 + v.z * 5.1 + seed) * Math.sin(v.y * 6.1 - seed);
    v.multiplyScalar(r * (1 + n * 0.3 + n2 * 0.09));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.computeVertexNormals();
  if (flat !== geo) geo.dispose();
  return flat;
}

export interface Meteor { root: THREE.Group; pos: THREE.Vector3; u: () => number; landed: () => boolean; hide: () => void }

export function meteor(vfx: ArtVFX, g: Game, time: THREE.IUniform<number>, o: { r: number; from: THREE.Vector3; to: THREE.Vector3; dur: number; light: boolean; life: number; tint?: number }): Meteor {
  const { r } = o, dir = o.to.clone().sub(o.from).normalize();
  const root = new THREE.Group(); root.position.copy(o.from);
  const body = new THREE.Group(); root.add(body);
  const seed = Math.random() * 10;
  const lava = lavaMaterial({ time, dir, radius: r });
  const rock = new THREE.Mesh(jagged(r, 2, seed), lava); rock.frustumCulled = false; body.add(rock);
  const sats: { m: THREE.Mesh; a: number; rad: number; sp: number; y: number }[] = [];
  const nSat = o.light ? 3 : 7;
  for (let i = 0; i < nSat; i++) {
    const s = new THREE.Mesh(jagged(r * (0.1 + Math.random() * 0.13), 0, seed + i * 3), lava); s.frustumCulled = false; body.add(s);
    sats.push({ m: s, a: Math.random() * 6.28, rad: r * (1.35 + Math.random() * 0.5), sp: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random()), y: (Math.random() - 0.5) * r * 0.9 });
  }
  // flame layers: +Y of this group points down the tail
  const tail = new THREE.Group(); tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate()); root.add(tail);
  const mk = (rad: number, len: number, mat: THREE.Material) => { const geo = new THREE.CylinderGeometry(rad * 0.08, rad, len, 18, 1, true); geo.translate(0, len / 2, 0); const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; tail.add(m); return m; };
  const inner = plumeMaterial(time, PAL.ice, PAL.magma, PAL.lava, 4.2, 0.8);
  const outer = plumeMaterial(time, PAL.violet, PAL.lilac, PAL.indigo, 2.6, 0.7);
  mk(r * 1.15, r * 7.5, inner); mk(r * 1.75, r * 10, outer);
  const shellGeo = new THREE.IcosahedronGeometry(r * 1.2, 3); const shell = new THREE.Mesh(shellGeo, plumeMaterial(time, PAL.magma, PAL.lava, PAL.violet, 2.4, 1.6)); shell.frustumCulled = false; tail.add(shell);
  shell.scale.set(1, 1.18, 1); shell.position.y = r * 0.35;

  let el = 0, tEmber = 0, tLight = 0, tShed = 0, hidden = false;
  const speedCurve = (u: number) => Math.pow(u, 1.55);
  const pos = root.position;
  vfx.attach(root, o.life, (_k, dt) => {
    if (hidden) return;
    el += dt; const u = Math.min(1, el / o.dur);
    pos.lerpVectors(o.from, o.to, speedCurve(u));
    rock.rotation.y += dt * 0.55; rock.rotation.x += dt * 0.31;
    for (const s of sats) { s.a += dt * s.sp; s.m.position.set(Math.cos(s.a) * s.rad, s.y + Math.sin(s.a * 1.7) * r * 0.2, Math.sin(s.a) * s.rad); s.m.rotation.x += dt * 2; s.m.rotation.z += dt * 1.4; }
    lava.uniforms.uHeat.value = 0.55 + 0.9 * u;
    const sc = 0.55 + 0.45 * Math.min(1, u * 3);            // the plume lengthens as the star bites the air
    tail.scale.set(1, sc, 1);
    if (dt > 0) {
      tEmber += dt; tLight += dt; tShed += dt;
      if (tEmber > 0.045) { tEmber = 0; vfx.particles({ at: pos.clone().addScaledVector(dir, -r * 0.4), n: o.light ? 14 : 34, spread: 'cone', dir: dir.clone().negate(), cone: 0.9, speed: 9 + r, life: 0.9, colors: [PAL.magma, PAL.lava], size: 0.34 + r * 0.03, drag: 1.6, gravity: 2, radius: r * 1.1 }); }
      if (tLight > 0.09) { tLight = 0; g.fx.light(pos.clone(), 0xff7a30, 26 + r * 4, 0.2, 40 + r * 4); }
      if (tShed > (o.light ? 0.35 : 0.16)) { tShed = 0; vfx.shards(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * r, (Math.random() - 0.5) * r, (Math.random() - 0.5) * r)), 3, 0x2a1a2a, 5, 1.6, { kind: 'tetra', emissive: PAL.lava, size: r * 0.28, up: 0.2, dir: dir.clone().negate() }); }
    }
  });
  return { root, pos, u: () => Math.min(1, el / o.dur), landed: () => el >= o.dur, hide: () => { hidden = true; root.visible = false; } };
}
