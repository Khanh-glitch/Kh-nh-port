/** Independent stream for synchronous presentation. No draws from simulation. */
export function fxRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Some inherited emitters and Three's UUID allocator call Math.random directly.
 * Scope only synchronous work. A replay that includes combat must supply its
 * own independent RNG for every gameplay decision. */
export function withFxRandom<T>(random: () => number, draw: () => T): T {
  const previous = Math.random;
  Math.random = random;
  try { return draw(); }
  finally { Math.random = previous; }
}
