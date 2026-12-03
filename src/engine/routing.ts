export type Strategy =
  "round-robin" | "least-connections" | "random" | "sticky" | "hash" | "range" | "consistent";

export interface Candidate {
  id: string;
  /** Requests currently being processed or waiting. */
  load: number;
}

export interface RouterState {
  rrIndex: number;
}

/** Strategies that pick a server from the request's key rather than from load. */
export const KEYED: ReadonlySet<Strategy> = new Set(["sticky", "hash", "range", "consistent"]);

/** Pick the next target by load. Returns null when there are no candidates. */
export function pickTarget(
  strategy: Strategy,
  candidates: Candidate[],
  state: RouterState,
  rng: () => number,
): string | null {
  if (candidates.length === 0) return null;
  switch (strategy) {
    case "least-connections": {
      let best = candidates[0];
      for (const c of candidates) if (c.load < best.load) best = c;
      return best.id;
    }
    case "random":
      return candidates[Math.floor(rng() * candidates.length)].id;
    case "round-robin":
    default: {
      const pick = candidates[state.rrIndex % candidates.length];
      state.rrIndex = (state.rrIndex + 1) % Number.MAX_SAFE_INTEGER;
      return pick.id;
    }
  }
}

/** 32-bit integer hash (FNV-1a over the string form), stable across runs. */
export function hash32(input: string | number): number {
  const s = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h >>> 0;
}

const rings = new Map<string, { point: number; id: string }[]>();

function ring(ids: string[], vnodes: number) {
  const sig = `${ids.join(",")}|${vnodes}`;
  let r = rings.get(sig);
  if (!r) {
    r = [];
    for (const id of ids)
      for (let v = 0; v < vnodes; v++) r.push({ point: hash32(`${id}#${v}`), id });
    r.sort((a, b) => a.point - b.point);
    rings.set(sig, r);
  }
  return r;
}

/**
 * Which shard owns a key.
 * - hash / sticky: hash(key) mod N. Simple, but changing N moves most keys.
 * - range: contiguous key ranges of the keyspace. Neighbouring keys stay together, hot ranges overload one shard.
 * - consistent: a hash ring with `vnodes` points per shard. Changing N moves only about 1/N of keys.
 */
export function shardFor(
  strategy: Strategy,
  key: number,
  ids: string[],
  keys: number,
  vnodes: number,
): string | null {
  const n = ids.length;
  if (n === 0) return null;
  if (strategy === "range") {
    const size = Math.ceil(Math.max(1, keys) / n);
    return ids[Math.min(n - 1, Math.floor(key / size))];
  }
  if (strategy === "consistent") {
    const r = ring(ids, Math.max(1, vnodes));
    const h = hash32(`k${key}`);
    let lo = 0;
    let hi = r.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (r[mid].point < h) lo = mid + 1;
      else hi = mid;
    }
    return r[lo % r.length].id;
  }
  return ids[hash32(`k${key}`) % n];
}

/** Share of keys 0…keys-1 whose owner differs between two shard layouts. */
export function movedFraction(
  strategy: Strategy,
  before: string[],
  after: string[],
  keys: number,
  vnodes: number,
): number {
  const sample = Math.min(keys, 4000);
  let moved = 0;
  for (let i = 0; i < sample; i++) {
    const k = Math.floor((i * keys) / sample);
    if (shardFor(strategy, k, before, keys, vnodes) !== shardFor(strategy, k, after, keys, vnodes))
      moved++;
  }
  return sample === 0 ? 0 : moved / sample;
}
