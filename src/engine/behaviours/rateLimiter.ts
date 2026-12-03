import type { Behaviour, RuntimeNode } from "../runtime";
import { bool, num } from "../runtime";

interface Bucket {
  tokens: number;
  last: number;
}

function buckets(node: RuntimeNode): Record<string, Bucket> {
  return ((node.mem.buckets as Record<string, Bucket> | undefined) ??= {});
}

/**
 * Token bucket: refills at `limitRps` tokens/s up to `burst`. Each request takes a token;
 * with none left it gets a 429. `perClient` keeps one bucket per caller instead of one shared.
 */
export const rateLimiter: Behaviour = {
  onArrive(packet, node, ctx) {
    const next = ctx.outgoing(node.spec.id)[0];
    if (!bool(node.props, "enabled")) return { kind: "forward", to: next };

    const rate = num(node.props, "limitRps", 10);
    const burst = Math.max(1, num(node.props, "burst", rate));
    const key = bool(node.props, "perClient") ? packet.route[0] : "*";
    const all = buckets(node);
    const b = (all[key] ??= { tokens: burst, last: ctx.now });
    b.tokens = Math.min(burst, b.tokens + ((ctx.now - b.last) / 1000) * rate);
    b.last = ctx.now;

    if (b.tokens >= 1) {
      b.tokens -= 1;
      return { kind: "forward", to: next };
    }
    ctx.fail(packet, node);
    return { kind: "held" };
  },

  onPropChange(node, key) {
    if (key === "perClient" || key === "enabled") node.mem.buckets = {};
  },

  describe(node) {
    if (!bool(node.props, "enabled")) return { badge: "limit off", tone: "neutral" };
    const scope = bool(node.props, "perClient") ? "per client" : "shared";
    return { badge: `${num(node.props, "limitRps", 10)}/s ${scope}`, tone: "good" };
  },
};
