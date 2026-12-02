// Deterministic RNG (mulberry32) so tracks, decorations and replays are
// reproducible from a seed. Pure functions — safe to import in Node.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Integer in [min, max) from the seeded stream — used for grid slots
// and decoration counts so a seed fully determines a scene.
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}
