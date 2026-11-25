/** Scene (combat) seconds after the dodgeable Mark confirms. Do not slide the
 * HP track apart from the actors' status clock: in particular, curse can expire
 * between any two samples. Slow the confirmed scene around the action instead. */
export const KIRIN = {
  guard: .56, leader: .85, form: .94, sky: 1.13, coil: 1.49, release: 2.48,
  contact: 3, finish: 283 / 60,
  aftermath: 3.83, approach: 4.02, draw: 4.105, set: 4.255, wind: 4.505, cast: 4.545,
  cross: 4.893, portrait: 4.917, koEcho: 5.20, burnClose: 5.52, pulseClose: 5.36,
  releaseVictim: 6.02, return: 6.07, end: 6.36,
} as const;

// The previous 60 Hz build actually sampled these ticks (the crossing, not
// the rounded label "3.2 / 4.7"). Keep modifier expiry on that same side of
// the sample even when today's slower scene step would cross a few ms earlier.
export const KIRIN_EMBER_CUES = [193, 211, 229, 247, 265].map(tick => tick / 60);
const healthCues = [...KIRIN_EMBER_CUES, KIRIN.finish];

const ease = (t: number, a: number, b: number) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** 1× through the original tell and arrival. Breathe through submersion, slow
 * the look/decision, accelerate into the payoff, dwell and hand off at 1×.
 * This is scoped to cine, not stock hitstop/slowmo and not the online timer. */
export function kirinStep(t: number, dt: number) {
  const rate = 1 - .33 * ease(t, 3.04, 3.35) - .33 * ease(t, 3.63, 3.99)
    + .32 * ease(t, 4.52, 4.76) - .13 * ease(t, 5.18, 5.49) + .47 * ease(t, 5.96, KIRIN.end);
  const step = dt * rate;
  // A relay adds its own absolute-time offset. Subtracting that offset can
  // leave a sub-ULP gap below a cue: returning that gap would never advance
  // the outer scene clock. The next ordinary sample still crosses the cue.
  for (const cue of healthCues) if (cue - t > 1e-7 && cue - t < step) return cue - t;
  return step;
}

/** Optional rehearsals are only selected by the offline training client. No wire option. */
export const KIRIN_ENDINGS = {
  crosscut: 'A · Dư lôi',
  seal: 'B · Thiên chiếu',
  return: 'C · Nghịch lôi',
} as const;
export type KirinEnding = keyof typeof KIRIN_ENDINGS;
/** The approved ending for real matches and the initial Training selection. */
export const KIRIN_DEFAULT = 'seal' satisfies KirinEnding;
export function readKirinEnding(value: string | null): KirinEnding | undefined {
  return value === 'crosscut' || value === 'seal' || value === 'return' ? value : undefined;
}
