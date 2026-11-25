import * as THREE from 'three';
import { HakiAura } from '../vfx/hakiAura';
import type { HakiStyle } from '../vfx/hakiStyles';
import { fxRandom, withFxRandom } from '../vfx/fxRandom';
import type { ArtScene } from './director';

type Pulse = readonly [inAt: number, crestAt: number, releaseAt: number, outAt: number, strength: number];
export type HaloScore = {
  style: Exclude<HakiStyle, 'mantle'>;
  ink: readonly [shade: number, core: number];
  fit: readonly [radius: number, height: number];
  rate: number;
  pulses: readonly Pulse[];
};

const smooth = THREE.MathUtils.smoothstep;
// Even Three's UUIDs must not consume the RNG used by the replay simulation.
const haloIds = fxRandom(0x416792bb);
export const ART_HALO = 'art-haki-halo';

/** One depth-tested, posed draw on the caster. The previous phase keeps the
 * original dodgeable tell; all pulses are sampled from confirmed scene time.
 * Nothing is integrated per rendered frame or sent over the wire. */
export function artHalo(score: HaloScore) {
  const layers = new WeakMap<ArtScene, HakiAura>();
  return (s: ArtScene) => {
    if (s.g.headless) return;
    let alpha = 0, kick = 0;
    for (const [start, crest, release, end, gain] of score.pulses) {
      const env = smooth(s.t, start, crest) * (1 - smooth(s.t, release, end));
      alpha = Math.max(alpha, env * gain);
      kick = Math.max(kick, env * gain * (1 - smooth(s.t, crest, crest + .23)));
    }
    let layer = layers.get(s);
    if (!layer && alpha > .008 && s.c.root.visible) {
      layer = withFxRandom(haloIds, () => {
        const mesh = new THREE.Mesh();
        const aura = new HakiAura(mesh, s.c.rig, { ...score, scene: s.g.scene });
        mesh.name = ART_HALO;
        return aura;
      });
      layers.set(s, layer);
      const owned = layer;
      s.onExit(() => { owned.disposeArt(); layers.delete(s); });
    }
    layer?.paintArt(s.c.root, s.t * score.rate, score.ink, alpha, kick, !s.full);
  };
}
