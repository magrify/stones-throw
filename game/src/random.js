// Stone's Throw — a small seeded random number generator.
//
// mulberry32: one 32-bit state, fast, and good enough that the AI's errors
// and the screenshot scenes come out the same on every run with a seed.

export function makeRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    // A roughly normal draw in [-1, 1], from three averaged uniforms.
    gaussian: () => (next() + next() + next() - 1.5) * 2,
    pick: (items) => items[Math.floor(next() * items.length)],
  };
}
