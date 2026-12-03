import type { Behaviour, RuntimeNode, SimContext } from "../runtime";
import { bool, isOffline, num } from "../runtime";
import type { Packet } from "../types";

interface Delivery {
  message: Packet;
  worker: string;
  child: Packet;
}

interface QueueMem {
  inflight: Map<number, Delivery>;
  processed: number[];
  deadLetters: number;
  /** Topic mode: one backlog per subscriber, plus the retained log for replay. */
  backlogs: Record<string, Packet[]>;
  log: Packet[];
}

const STATS_WINDOW_MS = 10_000;

function mem(node: RuntimeNode): QueueMem {
  return ((node.mem.queue as QueueMem | undefined) ??= {
    inflight: new Map(),
    processed: [],
    deadLetters: 0,
    backlogs: {},
    log: [],
  });
}

function consumers(node: RuntimeNode, ctx: SimContext) {
  return ctx
    .outgoing(node.spec.id)
    .map((id) => ctx.node(id))
    .filter((w) => !bool(w.props, "hidden"));
}

const isTopic = (node: RuntimeNode) => bool(node.props, "fanout");

/** The backlog a consumer pulls from: its own in topic mode, the shared queue otherwise. */
function backlogFor(node: RuntimeNode, consumer: string): Packet[] {
  if (!isTopic(node)) return node.queue;
  return (mem(node).backlogs[consumer] ??= []);
}

function copy(packet: Packet, now: number): Packet {
  return { ...packet, route: [...packet.route], attempts: 0, createdAt: now };
}

/**
 * Queue mode (default): producers get an instant acknowledgement once their message is stored
 * (up to `queueLimit` messages; beyond that they get a 503: backpressure). Messages go to whichever
 * consumer has free capacity. Failed deliveries are retried up to `maxRetries`, then dead-lettered.
 *
 * Topic mode (`fanout`): every subscriber gets its own copy of every message and its own backlog,
 * so a slow subscriber falls behind without holding up the others. The topic keeps the last
 * `retention` messages; a subscriber added later with `replay` on starts by reading that history.
 */
export const queue: Behaviour = {
  onArrive(packet, node, ctx) {
    const limit = num(node.props, "queueLimit", 100);
    if (isOffline(node)) {
      ctx.fail(packet, node);
      return { kind: "held" };
    }
    if (isTopic(node)) {
      const m = mem(node);
      for (const c of consumers(node, ctx)) {
        const backlog = backlogFor(node, c.spec.id);
        if (backlog.length >= limit) {
          backlog.shift(); // the subscriber is too far behind: the oldest message is lost to it
          m.deadLetters++;
        }
        backlog.push(copy(packet, ctx.now));
      }
      m.log.push(copy(packet, ctx.now));
      const retention = num(node.props, "retention", 200);
      if (m.log.length > retention) m.log.splice(0, m.log.length - retention);
      ctx.respond(packet);
      return { kind: "held" };
    }
    if (node.queue.length >= limit) {
      ctx.fail(packet, node);
      return { kind: "held" };
    }
    node.queue.push(copy(packet, ctx.now));
    ctx.respond(packet); // ack: "we've got your order"
    return { kind: "held" };
  },

  tick(node, _dt, ctx) {
    if (isOffline(node)) return;
    const m = mem(node);
    for (const w of consumers(node, ctx)) {
      // A new subscriber in topic mode starts empty, or with the retained history if `replay` is on.
      if (isTopic(node) && !(w.spec.id in m.backlogs)) {
        m.backlogs[w.spec.id] = bool(node.props, "replay")
          ? m.log.map((p) => ({ ...p, attempts: 0 }))
          : [];
      }
      if (isOffline(w)) continue;
      const backlog = backlogFor(node, w.spec.id);
      if (backlog.length === 0) continue;
      // Slots in use: jobs at the worker plus messages still on their way to it.
      let travelling = 0;
      for (const d of m.inflight.values())
        if (d.worker === w.spec.id && d.child.status === "request") travelling++;
      const busy = w.active.length + w.queue.length + travelling;
      // Workers may prefetch up to their own queueLimit, so they never sit idle waiting for the next message.
      let free = num(w.props, "capacity", 1) + num(w.props, "queueLimit", 0) - busy;
      while (free > 0 && backlog.length > 0) {
        const message = backlog.shift()!;
        const child = ctx.send(
          node.spec.id,
          w.spec.id,
          message.attempts ? "retry" : "request",
          message.id,
          {
            key: message.key,
            origin: message.origin,
          },
        );
        m.inflight.set(child.id, { message, worker: w.spec.id, child });
        free--;
      }
    }
    if (isTopic(node)) {
      // Show the slowest subscriber's backlog on the node.
      let longest: Packet[] = [];
      for (const b of Object.values(m.backlogs)) if (b.length > longest.length) longest = b;
      node.queue = longest;
    }
  },

  onResponse(packet, node, ctx) {
    const m = mem(node);
    const d = m.inflight.get(packet.id);
    if (!d) return;
    m.inflight.delete(packet.id);
    if (packet.ok) {
      node.served++;
      m.processed.push(ctx.now);
      return;
    }
    d.message.attempts = (d.message.attempts ?? 0) + 1;
    if (d.message.attempts > num(node.props, "maxRetries", 3)) {
      m.deadLetters++;
      node.dropped++;
    } else {
      backlogFor(node, d.worker).push(d.message);
    }
  },

  describe(node) {
    const limit = num(node.props, "queueLimit", 100);
    const frac = node.queue.length / Math.max(1, limit);
    return {
      badge: isTopic(node)
        ? `slowest: ${node.queue.length} behind`
        : `${node.queue.length} waiting`,
      tone: frac >= 0.9 ? "bad" : frac >= 0.3 ? "warn" : "good",
    };
  },

  extra(node, ctx) {
    const m = mem(node);
    const cutoff = ctx.now - STATS_WINDOW_MS;
    while (m.processed.length && m.processed[0] < cutoff) m.processed.shift();
    const span = Math.max(1, Math.min(ctx.now, STATS_WINDOW_MS)) / 1000;
    const out: Record<string, number> = {
      depth: node.queue.length,
      oldestMs: node.queue.length ? ctx.now - node.queue[0].createdAt : 0,
      processedPerSec: m.processed.length / span,
      deadLetters: m.deadLetters,
    };
    for (const [id, b] of Object.entries(m.backlogs)) {
      out[`lag:${id}`] = b.length;
      out[`oldest:${id}`] = b.length ? ctx.now - b[0].createdAt : 0;
    }
    return out;
  },
};
