/**
 * Zipf-distributed record keys: a few keys are very popular, most are rarely touched.
 * That skew is why small caches work so well.
 */
const cache = new Map<string, Float64Array>();

function cdf(n: number, s: number): Float64Array {
  const id = `${n}:${s}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const out = new Float64Array(n);
  let total = 0;
  for (let k = 1; k <= n; k++) total += 1 / k ** s;
  let acc = 0;
  for (let k = 1; k <= n; k++) {
    acc += 1 / k ** s / total;
    out[k - 1] = acc;
  }
  cache.set(id, out);
  return out;
}

/** A key in 0…n-1, where key 0 is the most popular. */
export function sampleKey(rng: () => number, n: number, s: number): number {
  if (n <= 1) return 0;
  if (s <= 0) return Math.floor(rng() * n);
  const c = cdf(n, s);
  const u = rng();
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (c[mid] < u) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
