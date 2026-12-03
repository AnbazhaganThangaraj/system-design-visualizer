import type { Behaviour, RuntimeNode, SimContext } from "../runtime";
import { bool, isOffline, num, str } from "../runtime";

interface Entry {
  expires: number;
  filledAt: number;
}

interface CacheMem {
  /** Map order doubles as eviction order (oldest first). */
  entries: Map<number, Entry>;
  hits: number[];
  misses: number[];
}

const STATS_WINDOW_MS = 10_000;

function mem(node: RuntimeNode): CacheMem {
  return ((node.mem.cache as CacheMem | undefined) ??= {
    entries: new Map(),
    hits: [],
    misses: [],
  });
}

function active(node: RuntimeNode): boolean {
  return bool(node.props, "enabled") && !isOffline(node);
}

function prune(m: CacheMem, now: number) {
  const cutoff = now - STATS_WINDOW_MS;
  while (m.hits.length && m.hits[0] < cutoff) m.hits.shift();
  while (m.misses.length && m.misses[0] < cutoff) m.misses.shift();
}

export function hitRate(node: RuntimeNode, ctx: SimContext): number | undefined {
  const m = mem(node);
  prune(m, ctx.now);
  const total = m.hits.length + m.misses.length;
  return total === 0 ? undefined : m.hits.length / total;
}

/**
 * Read-through cache in front of the next node (a database or an origin server).
 * Holds up to `size` keys, each for `ttlMs`, evicting the least recently used.
 * Reads that hit are answered here; misses go downstream and fill the cache on the way back.
 * Writes pass through and invalidate the key. When `enabled` is off or the cache is down,
 * every request goes downstream.
 */
export const cache: Behaviour = {
  onArrive(packet, node, ctx) {
    const next = ctx.outgoing(node.spec.id)[0];
    if (!active(node) || packet.key === undefined) return { kind: "forward", to: next };
    const m = mem(node);
    if (packet.op === "write") {
      if (str(node.props, "invalidation", "delete") === "delete") m.entries.delete(packet.key);
      return { kind: "forward", to: next };
    }
    const entry = m.entries.get(packet.key);
    if (entry && entry.expires > ctx.now) {
      m.hits.push(ctx.now);
      if (str(node.props, "eviction", "lru") === "lru") {
        m.entries.delete(packet.key);
        m.entries.set(packet.key, entry); // mark as recently used
      }
      // Stale if the database committed a newer write after this entry was filled.
      const commits = ctx.node(next).mem.commits as Record<number, number> | undefined;
      if ((commits?.[packet.key] ?? -Infinity) > entry.filledAt) packet.stale = true;
      packet.hit = true;
      ctx.respond(packet);
      return { kind: "held" };
    }
    if (entry) m.entries.delete(packet.key);
    m.misses.push(ctx.now);
    return { kind: "forward", to: next };
  },

  onPassBack(packet, node, ctx) {
    if (!active(node) || packet.key === undefined || !packet.ok || packet.hit) return;
    // Writes refill the cache only in write-through mode ("update").
    if (packet.op === "write" && str(node.props, "invalidation", "delete") !== "update") return;
    const m = mem(node);
    m.entries.delete(packet.key);
    m.entries.set(packet.key, {
      expires: ctx.now + num(node.props, "ttlMs", 10_000),
      filledAt: ctx.now,
    });
    const size = Math.max(0, num(node.props, "size", 100));
    while (m.entries.size > size) m.entries.delete(m.entries.keys().next().value!);
  },

  onPropChange(node, key, _value, ctx) {
    const m = mem(node);
    // A shorter TTL applies to entries already cached, too.
    if (key === "ttlMs") {
      const latest = ctx.now + num(node.props, "ttlMs", 10_000);
      for (const e of m.entries.values()) if (e.expires > latest) e.expires = latest;
    }
    // A restarted or disabled cache comes back empty ("cold").
    if ((key === "down" || key === "enabled") && !active(node)) m.entries.clear();
    if (key === "size") {
      const size = Math.max(0, num(node.props, "size", 100));
      while (m.entries.size > size) m.entries.delete(m.entries.keys().next().value!);
    }
  },

  describe(node, ctx) {
    if (isOffline(node) || bool(node.props, "decorative")) return undefined;
    if (!bool(node.props, "enabled")) return { badge: "cache off", tone: "neutral" };
    const rate = hitRate(node, ctx);
    if (rate === undefined) return { badge: "hit rate —", tone: "neutral" };
    return {
      badge: `hit rate ${Math.round(rate * 100)}%`,
      tone: rate >= 0.7 ? "good" : "warn",
    };
  },

  extra(node, ctx) {
    return { hitRate: hitRate(node, ctx) ?? 0, entries: mem(node).entries.size };
  },
};
