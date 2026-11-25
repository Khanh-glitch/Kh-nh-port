import { Vector3 } from 'three';

// Simulation cues for the last exchange. The director starts pulling back
// after the fifth cut and before the fighter moves to his launch mark.
export const QUAN_VU = {
  handoff: 3.25,
  lift: 3.55,
  plunge: 5.25,
  contact: 5.57,
  stepBack: .26,
} as const;

/** Draw the rising coil and the dive as one trajectory. The blend starts on
 * the moving orbit with its current tangent, not at a second spawn point. */
export function risingDragon(base: Vector3, target: Vector3, facing: number) {
  const start = facing + Math.PI / 3;
  const landing = target.clone().add(new Vector3(0, .4, 0));
  const dive = 1.56, contact = QUAN_VU.contact - QUAN_VU.lift;
  return (age: number, out: Vector3) => {
    const rise = Math.min(1, age / 1.05);
    const height = rise * rise * (3 - 2 * rise);
    const angle = start + 4.6 * age + 3.3 * (1 - Math.exp(-age * 2.9));
    const radius = 3.05 - height * .95;
    const u = Math.min(1, Math.max(0, (age - dive) / (contact - dive)));
    const drop = u * u * (3 - 2 * u);
    return out.set(base.x + Math.cos(angle) * radius, base.y + .5 + height * 9.2,
      base.z + Math.sin(angle) * radius).lerp(landing, drop);
  };
}
