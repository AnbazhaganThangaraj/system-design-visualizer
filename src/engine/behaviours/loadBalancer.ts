import type { Behaviour, RuntimeNode, SimContext } from "../runtime";
import { bool, bump, isOffline, num, str } from "../runtime";
import { KEYED, movedFraction, pickTarget, shardFor, type Strategy } from "../routing";
import type { Packet, Tone } from "../types";

interface LbMem {
  lastOk: Record<string, number>;
  nextCheckAt: number;
  recentWrites: Record<number, number>;
  /** Scatter-gather: parent packet id → state. */
  gathers: Map<number, { packet: Packet; pending: number; ok: boolean }>;
  /** Keyed routing: last shard layout and how many keys the last change moved. */
  layout?: string[];
  layoutStrategy?: string;
  movedPct?: number;
  /** Auto-scaling. */
  lastScaleAt: number;
  booting: Record<string, number>;
  draining: Set<string>;
  utilEwma: number;
  /** Failover. */
  primaryDownSince?: number;
  /** Rolling deploys. */
  rollout?: { restarting: string | null; until: number; next: number };
}

function mem(node: RuntimeNode): LbMem {
  return ((node.mem.lb as LbMem | undefined) ??= {
    lastOk: {},
    nextCheckAt: 0,
    recentWrites: {},
    gathers: new Map(),
    lastScaleAt: -Infinity,
    booting: {},
    draining: new Set(),
    utilEwma: 0,
  });
}

/** More than half of the cluster (all non-hidden downstream nodes) is up. */
function hasQuorum(node: RuntimeNode, ctx: SimContext): boolean {
  const cluster = servers(node, ctx);
  const alive = cluster.filter((n) => !isOffline(n)).length;
  return alive * 2 > cluster.length;
}

function servers(node: RuntimeNode, ctx: SimContext) {
  return ctx
    .outgoing(node.spec.id)
    .map((id) => ctx.node(id))
    .filter((n) => !bool(n.props, "hidden"));
}

/**
 * Health checks have two modes:
 * - `healthCheckMs` = 0: the load balancer magically knows which servers are down.
 * - `healthCheckMs` > 0: it pings each server on that interval and only removes one after
 *   `unhealthyAfter` missed pings, so failover takes time, like the real thing.
 */
export function isHealthy(lb: RuntimeNode, server: RuntimeNode, ctx: SimContext): boolean {
  if (!bool(lb.props, "healthChecks")) return true;
  const interval = num(lb.props, "healthCheckMs", 0);
  if (interval <= 0) return !isOffline(server);
  const threshold = num(lb.props, "unhealthyAfter", 2);
  const lastOk = mem(lb).lastOk[server.spec.id] ?? 0;
  const grace = interval * threshold + 2 * ctx.travelMs(lb.spec.id, server.spec.id);
  return ctx.now - lastOk <= grace;
}

function trackLayout(node: RuntimeNode, strategy: Strategy, ids: string[]) {
  const m = mem(node);
  const keys = num(node.props, "keys", 1000);
  const vnodes = num(node.props, "vnodes", 1);
  const sig = `${strategy}|${vnodes}`;
  if (m.layout && m.layoutStrategy === sig && m.layout.join() !== ids.join()) {
    m.movedPct = movedFraction(strategy, m.layout, ids, keys, vnodes);
  }
  if (m.layoutStrategy !== sig) m.movedPct = undefined;
  m.layout = [...ids];
  m.layoutStrategy = sig;
}

/**
 * Routes requests to its downstream servers. Modes, by props:
 * - load strategies: round-robin, least-connections, random
 * - keyed strategies (by request key): sticky (sessions), hash, range, consistent (sharding)
 * - `scatterRatio`: share of reads sent to every shard and answered when all reply
 * - `primary`: database router, writes to the primary and reads to replicas,
 *   with `stickyAfterWriteMs` and `autoFailover` (promote a replica after `failoverMs`)
 * - `writeTo` / `readTo`: send writes / reads to a fixed node
 * - `autoscale`: add hidden servers when busy (after `bootMs`), drain them when idle
 */
export const loadBalancer: Behaviour = {
  onArrive(packet, node, ctx) {
    const m = mem(node);
    const strategy = str(node.props, "strategy", "round-robin") as Strategy;
    const visible = servers(node, ctx).filter(
      (n) => !m.draining.has(n.spec.id) && !(n.spec.id in m.booting),
    );
    // Blue-green: only servers of the active colour take traffic.
    const color = str(node.props, "activeColor", "");
    const healthy = visible
      .filter((n) => isHealthy(node, n, ctx))
      .filter((n) => !color || str(n.props, "color", "") === color);

    // Consensus: writes need a majority of the cluster alive, or they are refused.
    if (packet.op === "write" && bool(node.props, "quorum") && !hasQuorum(node, ctx)) {
      bump(ctx, "noQuorum");
      ctx.fail(packet, node);
      return { kind: "held" };
    }

    const fixed =
      packet.op === "write" ? str(node.props, "writeTo", "") : str(node.props, "readTo", "");
    let pool = fixed ? healthy.filter((n) => n.spec.id === fixed) : healthy;

    const primary = str(node.props, "primary", "");
    if (primary && !fixed) {
      const stickyMs = num(node.props, "stickyAfterWriteMs", 0);
      const toPrimary =
        packet.op === "write" ||
        (stickyMs > 0 &&
          packet.key !== undefined &&
          ctx.now - (m.recentWrites[packet.key] ?? -Infinity) < stickyMs);
      if (packet.op === "write" && packet.key !== undefined) m.recentWrites[packet.key] = ctx.now;
      if (toPrimary) {
        pool = healthy.filter((n) => n.spec.id === primary);
      } else {
        const replicas = healthy.filter((n) => n.spec.id !== primary);
        pool = replicas.length > 0 && !bool(node.props, "readsFromPrimary") ? replicas : healthy;
      }
    }

    // Content-based routing: `routes` maps a client to a target ("retail:rail1,intl:rail2"),
    // and `fallbacks` names a second choice when that target is down ("rail1:rail3").
    const routes = str(node.props, "routes", "");
    if (routes) {
      const table = (value: string) =>
        Object.fromEntries(value.split(",").map((pair) => pair.split(":").map((x) => x.trim())));
      const origin = packet.origin ?? packet.route[0];
      const primaryTarget = table(routes)[origin];
      if (primaryTarget) {
        const usable = (id: string) => pool.some((n) => n.spec.id === id);
        const backup = table(str(node.props, "fallbacks", ""))[primaryTarget];
        const target = usable(primaryTarget)
          ? primaryTarget
          : backup && usable(backup)
            ? backup
            : undefined;
        if (!target) {
          bump(ctx, "noRoute");
          ctx.fail(packet, node);
          return { kind: "held" };
        }
        if (target !== primaryTarget) bump(ctx, "rerouted");
        return { kind: "forward", to: target };
      }
    }

    if (KEYED.has(strategy) && packet.key !== undefined) {
      // Shards hold data, so a key maps over all shards (even dead ones); sticky sessions map over healthy servers.
      const layout = strategy === "sticky" ? pool : visible;
      const ids = layout.map((n) => n.spec.id);
      trackLayout(node, strategy, ids);

      const scatter = num(node.props, "scatterRatio", 0);
      if (
        strategy !== "sticky" &&
        packet.op !== "write" &&
        scatter > 0 &&
        ctx.rng() < scatter &&
        ids.length > 1
      ) {
        const g = { packet, pending: ids.length, ok: true };
        m.gathers.set(packet.id, g);
        for (const id of ids)
          ctx.send(node.spec.id, id, "request", packet.id, { key: packet.key, op: "read" });
        return { kind: "held" };
      }

      const target = shardFor(
        strategy,
        packet.key,
        ids,
        num(node.props, "keys", 1000),
        num(node.props, "vnodes", 1),
      );
      if (!target) {
        ctx.fail(packet, node);
        return { kind: "held" };
      }
      return { kind: "forward", to: target };
    }

    // Canary: send `canaryPercent` of traffic to servers on version 2, the rest to the others.
    const canary = Number(node.props.canaryPercent ?? 0);
    if (canary > 0) {
      const v2 = pool.filter((n) => Number(n.props.version ?? 1) === 2);
      const v1 = pool.filter((n) => Number(n.props.version ?? 1) !== 2);
      pool = v2.length > 0 && (ctx.rng() < canary || v1.length === 0) ? v2 : v1;
    }

    const candidates = pool.map((n) => ({ id: n.spec.id, load: n.active.length + n.queue.length }));
    const target = pickTarget(strategy, candidates, node, ctx.rng);
    if (!target) {
      ctx.fail(packet, node);
      return { kind: "held" };
    }
    return { kind: "forward", to: target };
  },

  tick(node, dt, ctx) {
    const m = mem(node);

    // Health checks
    const interval = num(node.props, "healthCheckMs", 0);
    if (bool(node.props, "healthChecks") && interval > 0 && ctx.now >= m.nextCheckAt) {
      m.nextCheckAt = ctx.now + interval;
      for (const s of servers(node, ctx)) ctx.send(node.spec.id, s.spec.id, "healthCheck");
    }

    // Failover: promote a replica once the primary has been down for `failoverMs`.
    const primaryId = str(node.props, "primary", "");
    if (primaryId) {
      const primary = ctx.node(primaryId);
      if (isOffline(primary)) {
        m.primaryDownSince ??= ctx.now;
        if (
          bool(node.props, "autoFailover") &&
          ctx.now - m.primaryDownSince >= num(node.props, "failoverMs", 3000) &&
          (!bool(node.props, "quorum") || hasQuorum(node, ctx))
        ) {
          const candidate = servers(node, ctx).find(
            (n) => n !== primary && !isOffline(n) && str(n.props, "replicaOf", "") === primaryId,
          );
          if (candidate) {
            candidate.props.replicaOf = "";
            candidate.props.replication = primary.props.replication ?? "async";
            candidate.mem.commits = { ...((primary.mem.commits as object | undefined) ?? {}) };
            for (const n of servers(node, ctx))
              if (str(n.props, "replicaOf", "") === primaryId)
                n.props.replicaOf = candidate.spec.id;
            primary.props.replicaOf = candidate.spec.id; // rejoins as a replica when it comes back
            node.props.primary = candidate.spec.id;
            m.primaryDownSince = undefined;
            bump(ctx, "promotions");
          }
        }
      } else {
        m.primaryDownSince = undefined;
      }
    }

    // Releases: version 2 servers fail with `v2FailRate` (a buggy release), and a rolling
    // deploy restarts one server at a time onto `rolloutTo`, every `rolloutStepMs`.
    if (node.props.v2FailRate !== undefined) {
      const rate = num(node.props, "v2FailRate", 0);
      for (const n of servers(node, ctx))
        n.props.failRate = Number(n.props.version ?? 1) === 2 ? rate : 0;
    }
    const target = Number(node.props.rolloutTo ?? 0);
    if (target) {
      const r = (m.rollout ??= { restarting: null as string | null, until: 0, next: 0 });
      if (r.restarting && ctx.now >= r.until) {
        ctx.node(r.restarting).props.version = target;
        ctx.setProp(`${r.restarting}.down`, false);
        r.restarting = null;
        r.next = ctx.now + num(node.props, "rolloutStepMs", 3000);
      }
      if (!r.restarting && ctx.now >= r.next) {
        const nextServer = servers(node, ctx).find(
          (n) => Number(n.props.version ?? 1) !== target && !isOffline(n),
        );
        if (nextServer) {
          r.restarting = nextServer.spec.id;
          r.until = ctx.now + num(node.props, "restartMs", 3000);
          ctx.setProp(`${nextServer.spec.id}.down`, true);
        }
      }
    }

    // Auto-scaling
    if (bool(node.props, "autoscale")) {
      const all = servers(node, ctx).filter((n) => !isOffline(n));
      const serving = all.filter((n) => !m.draining.has(n.spec.id));
      const util =
        serving.length === 0
          ? 0
          : serving.reduce(
              (s, n) => s + n.active.length / Math.max(1, num(n.props, "capacity", 1)),
              0,
            ) / serving.length;
      m.utilEwma += (util - m.utilEwma) * Math.min(1, dt / 2000);

      for (const [id, readyAt] of Object.entries(m.booting)) {
        if (ctx.now >= readyAt) delete m.booting[id];
      }
      for (const id of [...m.draining]) {
        const n = ctx.node(id);
        if (n.active.length + n.queue.length === 0) {
          n.props.hidden = true;
          m.draining.delete(id);
        }
      }

      const cooldown = num(node.props, "cooldownMs", 5000);
      if (ctx.now - m.lastScaleAt >= cooldown) {
        const pool = ctx.outgoing(node.spec.id).map((id) => ctx.node(id));
        const count = serving.length;
        if (
          m.utilEwma > num(node.props, "scaleUpAt", 0.75) &&
          count < num(node.props, "maxServers", 6)
        ) {
          const next = pool.find((n) => bool(n.props, "hidden") && !(n.spec.id in m.booting));
          if (next) {
            next.props.hidden = false;
            m.booting[next.spec.id] = ctx.now + num(node.props, "bootMs", 4000);
            m.lastScaleAt = ctx.now;
            bump(ctx, "scaleUps");
          }
        } else if (
          m.utilEwma < num(node.props, "scaleDownAt", 0.3) &&
          count > num(node.props, "minServers", 1) &&
          Object.keys(m.booting).length === 0
        ) {
          const last = [...serving].reverse()[0];
          if (last) {
            m.draining.add(last.spec.id);
            m.lastScaleAt = ctx.now;
          }
        }
      }
    }
  },

  onResponse(packet, node, ctx) {
    const m = mem(node);
    if (packet.kind === "healthCheck") {
      m.lastOk[packet.route[1]] = ctx.now;
      return;
    }
    const g = packet.parentId !== undefined ? m.gathers.get(packet.parentId) : undefined;
    if (!g) return;
    g.pending--;
    g.ok &&= packet.ok;
    if (g.pending === 0) {
      m.gathers.delete(g.packet.id);
      g.packet.ok = g.ok;
      ctx.respond(g.packet);
    }
  },

  onPropChange(node, key, value, ctx) {
    const m = mem(node);
    if (key === "healthChecks" && value === true) {
      for (const s of servers(node, ctx)) m.lastOk[s.spec.id] = ctx.now;
      m.nextCheckAt = ctx.now;
    }
    if (key === "autoscale" && value !== true) {
      m.booting = {};
      m.draining.clear();
    }
  },

  describe(node, ctx) {
    const m = mem(node);
    const strategy = str(node.props, "strategy", "round-robin") as Strategy;
    if (bool(node.props, "autoscale")) {
      const serving = servers(node, ctx).filter(
        (n) => !m.draining.has(n.spec.id) && !(n.spec.id in m.booting),
      ).length;
      const booting = Object.keys(m.booting).length;
      return {
        badge: `${serving} serving${booting ? ` · ${booting} booting` : ""}`,
        tone: (booting ? "warn" : "good") as Tone,
      };
    }
    if (KEYED.has(strategy) && strategy !== "sticky" && m.movedPct !== undefined) {
      return {
        badge: `last change moved ${Math.round(m.movedPct * 100)}% of keys`,
        tone: m.movedPct > 0.5 ? "bad" : "good",
      };
    }
    if (!bool(node.props, "healthChecks") || num(node.props, "healthCheckMs", 0) <= 0) return;
    const all = servers(node, ctx);
    const healthy = all.filter((s) => isHealthy(node, s, ctx)).length;
    return {
      badge: `${healthy}/${all.length} in rotation`,
      tone: healthy === all.length ? "good" : healthy === 0 ? "bad" : "warn",
    };
  },

  extra(node, ctx) {
    const m = mem(node);
    const all = servers(node, ctx);
    return {
      movedPct: m.movedPct ?? 0,
      v2: all.filter((n) => Number(n.props.version ?? 1) === 2).length,
      alive: all.filter((n) => !isOffline(n)).length,
      cluster: all.length,
      quorum: hasQuorum(node, ctx) ? 1 : 0,
      serving: servers(node, ctx).filter(
        (n) => !m.draining.has(n.spec.id) && !(n.spec.id in m.booting),
      ).length,
      booting: Object.keys(m.booting).length,
      util: m.utilEwma,
    };
  },
};
