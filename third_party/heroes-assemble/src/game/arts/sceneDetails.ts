import * as THREE from 'three';
import { DischargeBatch } from '../vfx/discharge';
import type { ArtScene } from './director';

export const fade = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);

/** A local practical light from a prop/impact, never a fullscreen exposure change. */
export function practical(s: ArtScene, color: number, life: number, distance: number,
    sample: (age: number, light: THREE.PointLight) => void) {
  if (s.g.headless) return;
  const light = new THREE.PointLight(color, 0, distance, 2);
  light.name = `art-${s.def.id}-key`;
  s.vfx.attach(light, life, k => sample((1 - k) * life, light));
}

/** Grade the actual backdrop layers; restore even on a reset or an early lethal cut. */
export function stageWeather(s: ArtScene, life: number, envelope: (age: number) => number) {
  const arena = s.g.combatArena;
  if (!arena || s.g.headless) return;
  const sky = arena.stormSky.value, dim = arena.weatherDim, start = s.t;
  const stage = new THREE.Group();
  stage.name = `art-${s.def.id}-weather`;
  const restore = () => { arena.stormSky.value = sky; arena.weatherDim = dim; };
  s.onExit(restore);
  s.vfx.attach(stage, life + .1, () => {
    const age = s.t - start, k = envelope(age);
    if (age >= life) restore();
    else { arena.stormSky.value = sky + (1 - sky) * k; arena.weatherDim = dim + (1 - dim) * k; }
  });
}

/** One owned, bounded mesh for an authored network. The caller chooses the
 * conductors, their lifetime and their different pulses; no random endpoints. */
export function circuit(s: ArtScene, name: string, life: number, corona: number, core: number,
    draw: (b: DischargeBatch, age: number) => void, floor = -10000) {
  if (s.g.headless) return;
  const b = new DischargeBatch(corona, core, s.full ? 1672 : 960, floor);
  b.mesh.name = `art-${s.def.id}-${name}`;
  const start = s.t;
  s.vfx.attach(b.mesh, life, () => { b.begin(); draw(b, s.t - start); b.end(); });
}

/** Faint leader → bright return stroke on the same seeded channel. A faint
 * conductor remains after the front passes. `u` walks source to destination. */
export function stroke(age: number, duration: number, hold = .085) {
  const leader = fade(age, 0, duration);
  const pulse = 1 - fade(age, duration + hold, duration + hold + .3);
  const back = fade(age, duration, duration + .14);
  return (u: number) => {
    const trace = 1 - fade(u, leader, leader + .16);
    const returning = fade(u, 1 - back - .14, 1 - back + .07);
    return trace * (.18 * pulse + .85 * returning * pulse);
  };
}

/** Turn a standalone native prop into a timed FX object. Native builders
 * reuse cached box geometry and toon materials; the FX disposer must never
 * release those rig resources. Material textures remain shared and read-only. */
export function ownProp(root: THREE.Object3D) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
  });
}
