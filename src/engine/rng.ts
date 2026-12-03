/** Small seeded PRNG (mulberry32) so a scenario plays the same way every run. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Exponential inter-arrival time (ms) for a Poisson process at `ratePerSec`. */
export function nextArrivalMs(rng: () => number, ratePerSec: number): number {
  if (ratePerSec <= 0) return Infinity;
  return (-Math.log(1 - rng()) / ratePerSec) * 1000;
}
